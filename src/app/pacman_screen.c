/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 *
 * Screen: Pac-Man. Our own 22 x 24 maze (a comb: vertical "teeth" from a lattice of columns, with three bypass
 * lanes across the whole width, so there is always more than one way around) - not the original arcade layout.
 * 3 ghosts, all chasing (minimise distance to Pac-Man) outside the house, random while frightened. Arrow keys (or
 * 2/4/6/8) to move, red to leave. Waits for the first direction key before moving, same as after losing a life or
 * clearing a level (the pause doubles as "Ready!").
 */

#include <stdio.h>
#include "FreeRTOS.h"
#include "task.h"
#include "pacman_screen.h"
#include "text.h"
#include "theme.h"
#include "draw.h"
#include "widgets.h"
#include "framebuffer.h"
#include "fonts.h"

#define CELL     9
#define COLS     22
#define ROWS     24
#define GRID_X   ((FB_WIDTH - (COLS * CELL)) / 2)
#define GRID_Y   54
#define TUNNEL_ROW 1
#define N_GHOSTS 3
#define START_LIVES 3
#define FRIGHT_TICKS 35
#define TICK_MS_BASE 180
#define TICK_MS_MIN  100

#define GH_X0 9
#define GH_X1 13 // exclusive
#define GH_Y0 11
#define GH_Y1 15 // exclusive
#define GATE_X0 10
#define GATE_X1 12 // exclusive

typedef struct {
    int8_t x, y;
} cell_t;

typedef struct {
    cell_t pos;
    int8_t dir_x, dir_y;
    cell_t home; // where it respawns, inside the house
} ghost_t;

static uint8_t wall_at[ROWS][COLS];
static uint8_t dot_at[ROWS][COLS]; // 0 none, 1 dot, 2 power pellet
static int dots_left;

static cell_t pac, pac_start;
static int8_t pac_dir_x, pac_dir_y, pac_next_x, pac_next_y;
static bool pac_open_mouth;

static ghost_t ghosts[N_GHOSTS];

static uint32_t score, best;
static int lives, level;
static int fright_ticks;
static int tick_ms;
static bool started, over;
static uint32_t rng_state;

static uint32_t rng_next(void)
{
    rng_state ^= rng_state << 13;
    rng_state ^= rng_state >> 17;
    rng_state ^= rng_state << 5;
    return rng_state;
}

static bool in_house(int x, int y)
{
    return (x >= GH_X0) && (x < GH_X1) && (y >= GH_Y0) && (y < GH_Y1);
}

static bool house_perimeter(int x, int y)
{
    return (x == GH_X0) || (x == GH_X1 - 1) || (y == GH_Y0) || (y == GH_Y1 - 1);
}

static bool is_wall(int x, int y)
{
    if (in_house(x, y)) {
        if (!house_perimeter(x, y)) {
            return false; // inside: open floor
        }
        if ((y == GH_Y0) && (x >= GATE_X0) && (x < GATE_X1)) {
            return false; // the gate
        }
        return true;
    }
    if ((x == 0) || (x == COLS - 1) || (y == 0) || (y == ROWS - 1)) {
        return (y != TUNNEL_ROW); // the border, except the tunnel's mouths
    }
    if ((y == TUNNEL_ROW) || (y == ROWS - 2) || ((y >= GH_Y0) && (y < GH_Y1))) {
        return false; // the three bypass lanes: always clear
    }
    static const int8_t teeth[] = {3, 6, 9, 12, 15, 18};
    for (size_t i = 0; i < sizeof(teeth) / sizeof(teeth[0]); i++) {
        if (x == teeth[i]) {
            if ((y >= 2) && (y <= 10)) {
                return true;
            }
            if ((y >= GH_Y1) && (y <= ROWS - 3)) {
                return true;
            }
        }
    }
    return false;
}

static void maze_build(void)
{
    for (int y = 0; y < ROWS; y++) {
        for (int x = 0; x < COLS; x++) {
            wall_at[y][x] = is_wall(x, y) ? 1 : 0;
        }
    }
}

static bool is_power(int x, int y)
{
    return ((x == 2) && (y == 2)) || ((x == COLS - 3) && (y == 2)) || ((x == 2) && (y == ROWS - 3)) ||
           ((x == COLS - 3) && (y == ROWS - 3));
}

static void refill_dots(void)
{
    dots_left = 0;
    for (int y = 0; y < ROWS; y++) {
        for (int x = 0; x < COLS; x++) {
            if (wall_at[y][x] || in_house(x, y)) {
                dot_at[y][x] = 0;
                continue;
            }
            dot_at[y][x] = is_power(x, y) ? 2 : 1;
            dots_left++;
        }
    }
}

static void reset_actors(void)
{
    pac = pac_start;
    pac_dir_x = -1;
    pac_dir_y = 0;
    pac_next_x = -1;
    pac_next_y = 0;
    fright_ticks = 0;
    for (int i = 0; i < N_GHOSTS; i++) {
        ghosts[i].pos = ghosts[i].home;
        ghosts[i].dir_x = 0;
        ghosts[i].dir_y = -1;
    }
    started = false;
}

static void reset_game(void)
{
    pac_start.x = COLS / 2;
    pac_start.y = ROWS - 2;
    ghosts[0].home = (cell_t){10, 12};
    ghosts[1].home = (cell_t){11, 12};
    ghosts[2].home = (cell_t){10, 13};
    maze_build();
    refill_dots();
    score = 0;
    lives = START_LIVES;
    level = 1;
    tick_ms = TICK_MS_BASE;
    over = false;
    rng_state = (uint32_t)xTaskGetTickCount() | 1;
    reset_actors();
}

static void level_up(void)
{
    level++;
    tick_ms = TICK_MS_BASE - ((level - 1) * 10);
    if (tick_ms < TICK_MS_MIN) {
        tick_ms = TICK_MS_MIN;
    }
    refill_dots();
    reset_actors();
}

static bool key_dir(uint8_t key, int8_t *dx, int8_t *dy)
{
    switch (key) {
    case UI_KEY_UP:
    case UI_KEY_8:
        *dx = 0;
        *dy = -1;
        return true;
    case UI_KEY_DOWN:
    case UI_KEY_2:
        *dx = 0;
        *dy = 1;
        return true;
    case UI_KEY_LEFT:
    case UI_KEY_4:
        *dx = -1;
        *dy = 0;
        return true;
    case UI_KEY_RIGHT:
    case UI_KEY_6:
        *dx = 1;
        *dy = 0;
        return true;
    default:
        return false;
    }
}

// A step in a direction from (x, y); wraps at the tunnel row. ok: false if that is a wall (no move).
static cell_t step_cell(cell_t from, int8_t dx, int8_t dy, bool *ok)
{
    int nx = from.x + dx;
    int ny = from.y + dy;

    if (ny == TUNNEL_ROW) {
        if (nx < 0) {
            nx = COLS - 1;
        } else if (nx >= COLS) {
            nx = 0;
        }
    }
    if ((nx < 0) || (nx >= COLS) || (ny < 0) || (ny >= ROWS) || wall_at[ny][nx]) {
        *ok = false;
        return from;
    }
    *ok = true;
    return (cell_t){(int8_t)nx, (int8_t)ny};
}

static void move_pacman(void)
{
    bool ok;
    cell_t next = step_cell(pac, pac_next_x, pac_next_y, &ok);

    if (ok) {
        pac_dir_x = pac_next_x;
        pac_dir_y = pac_next_y;
    } else {
        next = step_cell(pac, pac_dir_x, pac_dir_y, &ok);
    }
    if (ok) {
        pac = next;
    }
    pac_open_mouth = !pac_open_mouth;
    if (dot_at[pac.y][pac.x]) {
        if (dot_at[pac.y][pac.x] == 2) {
            score += 50;
            fright_ticks = FRIGHT_TICKS;
        } else {
            score += 10;
        }
        dot_at[pac.y][pac.x] = 0;
        dots_left--;
    }
    if (score > best) {
        best = score;
    }
}

static void move_ghost(ghost_t *g)
{
    int8_t dx = 0, dy = 0;

    if (in_house(g->pos.x, g->pos.y)) {
        if (g->pos.x < 10) {
            dx = 1;
        } else if (g->pos.x > 11) {
            dx = -1;
        } else {
            dy = -1; // lined up under the gate: head out
        }
    } else {
        static const int8_t dirs[4][2] = {{0, -1}, {0, 1}, {-1, 0}, {1, 0}};
        int best_i = -1;
        int32_t best_d = 0;
        int count = 0;
        int candidates[4];

        for (int i = 0; i < 4; i++) {
            if ((dirs[i][0] == -g->dir_x) && (dirs[i][1] == -g->dir_y)) {
                continue; // no turning back, unless it is the only way (handled below)
            }
            bool ok;
            step_cell(g->pos, dirs[i][0], dirs[i][1], &ok);
            if (ok) {
                candidates[count++] = i;
            }
        }
        if (count == 0) {
            for (int i = 0; i < 4; i++) {
                bool ok;
                step_cell(g->pos, dirs[i][0], dirs[i][1], &ok);
                if (ok) {
                    candidates[count++] = i;
                }
            }
        }
        if (count > 0) {
            if (fright_ticks > 0) {
                best_i = candidates[rng_next() % (uint32_t)count];
            } else {
                for (int c = 0; c < count; c++) {
                    int i = candidates[c];
                    bool ok;
                    cell_t cand = step_cell(g->pos, dirs[i][0], dirs[i][1], &ok);
                    int32_t ddx = cand.x - pac.x;
                    int32_t ddy = cand.y - pac.y;
                    int32_t d = (ddx * ddx) + (ddy * ddy);

                    if ((best_i < 0) || (d < best_d)) {
                        best_i = i;
                        best_d = d;
                    }
                }
            }
            dx = dirs[best_i][0];
            dy = dirs[best_i][1];
        }
    }
    bool ok;
    cell_t next = step_cell(g->pos, dx, dy, &ok);

    if (ok) {
        g->pos = next;
        g->dir_x = dx;
        g->dir_y = dy;
    }
}

static void lose_life(void)
{
    lives--;
    if (lives <= 0) {
        over = true;
    } else {
        reset_actors();
    }
}

static void check_collisions(void)
{
    for (int i = 0; i < N_GHOSTS; i++) {
        if ((ghosts[i].pos.x == pac.x) && (ghosts[i].pos.y == pac.y)) {
            if (fright_ticks > 0) {
                score += 200;
                if (score > best) {
                    best = score;
                }
                ghosts[i].pos = ghosts[i].home;
                ghosts[i].dir_x = 0;
                ghosts[i].dir_y = -1;
            } else {
                lose_life();
                return;
            }
        }
    }
}

static void step(void)
{
    move_pacman();
    for (int i = 0; i < N_GHOSTS; i++) {
        move_ghost(&ghosts[i]);
    }
    check_collisions();
    if (fright_ticks > 0) {
        fright_ticks--;
    }
    if (!over && (dots_left == 0)) {
        level_up();
    }
}

static void enter(void *arg)
{
    (void)arg;
    reset_game();
}

static bool handle(const ui_event_t *ev)
{
    int8_t dx, dy;

    if (ev->type != UI_EVENT_KEY_PRESS && ev->type != UI_EVENT_TIMER) {
        return false;
    }
    if (ev->type == UI_EVENT_TIMER) {
        if (started && !over) {
            step();
            ui_timer_start(tick_ms);
            return true;
        }
        return false;
    }
    if (ev->key == UI_KEY_RED) {
        ui_pop();
        return false;
    }
    if (!key_dir(ev->key, &dx, &dy)) {
        return false;
    }
    if (over) {
        reset_game();
        pac_next_x = dx;
        pac_next_y = dy;
        pac_dir_x = dx;
        pac_dir_y = dy;
        started = true;
        ui_timer_start(tick_ms);
        return true;
    }
    pac_next_x = dx;
    pac_next_y = dy;
    if (!started) {
        pac_dir_x = dx;
        pac_dir_y = dy;
        started = true;
        ui_timer_start(tick_ms);
        return true;
    }
    return false;
}

static void draw(void)
{
    bars_status_t bar = {0};
    char line[48];

    bars_draw_status(&bar);
    snprintf(line, sizeof(line), text(TEXT_PACMAN_STATUS_FMT), (unsigned)score, (unsigned)best, (unsigned)level,
             (unsigned)lives);
    draw_text(FB_WIDTH / 2, 40, line, &font_roboto14, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT);

    for (int y = 0; y < ROWS; y++) {
        for (int x = 0; x < COLS; x++) {
            int32_t px = GRID_X + (x * CELL);
            int32_t py = GRID_Y + (y * CELL);

            if (wall_at[y][x]) {
                draw_fill_rect(px, py, CELL, CELL, THEME_COLOUR_LINE);
            } else if (dot_at[y][x] == 1) {
                draw_fill_rect(px + (CELL / 2) - 1, py + (CELL / 2) - 1, 2, 2, THEME_COLOUR_TEXT_LABEL);
            } else if (dot_at[y][x] == 2) {
                draw_fill_circle(px + (CELL / 2), py + (CELL / 2), (CELL / 2) * 4, THEME_COLOUR_TEXT_LABEL);
            }
        }
    }
    draw_fill_circle(GRID_X + (pac.x * CELL) + (CELL / 2), GRID_Y + (pac.y * CELL) + (CELL / 2),
                      (CELL / 2) * 4, pac_open_mouth ? THEME_COLOUR_RX : THEME_COLOUR_ACCENT);
    for (int i = 0; i < N_GHOSTS; i++) {
        static const theme_colour_t ghost_colour[N_GHOSTS] = {THEME_COLOUR_TX, THEME_COLOUR_WARNING,
                                                                THEME_COLOUR_ACCENT};
        theme_colour_t c = (fright_ticks > 0) ? THEME_COLOUR_TEXT_DIM : ghost_colour[i];

        draw_fill_rect(GRID_X + (ghosts[i].pos.x * CELL) + 1, GRID_Y + (ghosts[i].pos.y * CELL) + 1, CELL - 2,
                        CELL - 2, c);
    }
    if (!started && !over) {
        draw_text(FB_WIDTH / 2, GRID_Y + ((ROWS * CELL) / 2) - 8, text(TEXT_GAME_START), &font_roboto14,
                   FONT_ALIGN_CENTER, THEME_COLOUR_TEXT_LABEL);
    }
    if (over) {
        int32_t y0 = GRID_Y + ((ROWS * CELL) / 2) - 36;

        card_draw(y0, y0 + 72, CARD_RADIUS, false, 0);
        draw_text(FB_WIDTH / 2, y0 + 16, text(TEXT_GAME_OVER), &font_roboto17_bold, FONT_ALIGN_CENTER,
                   THEME_COLOUR_TEXT);
        draw_text(FB_WIDTH / 2, y0 + 44, text(TEXT_GAME_RESTART), &font_roboto14, FONT_ALIGN_CENTER,
                   THEME_COLOUR_TEXT_LABEL);
    }
    bars_draw_keys(NULL, text(TEXT_UI_BACK));
}

const ui_screen_t pacman_screen = {
    .enter = enter,
    .handle = handle,
    .draw = draw,
};
