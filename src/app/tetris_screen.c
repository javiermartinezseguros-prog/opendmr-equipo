/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 *
 * Screen: Tetris. 10 x 20 board, the 7 standard pieces (I O T S Z J L), each as a 4 x 4 mask for its 4 rotations
 * (no wall kicks: a rotation that would collide is just rejected). Left/right move, down soft-drops one row, up
 * (or 8 or green) rotates, 5 hard-drops and locks right away, red leaves. Scoring is the classic
 * 40/100/300/1200 x level for 1/2/3/4 lines, level = 1 + lines / 10.
 */

#include <stdio.h>
#include <string.h>
#include "FreeRTOS.h"
#include "task.h"
#include "tetris_screen.h"
#include "text.h"
#include "theme.h"
#include "draw.h"
#include "widgets.h"
#include "framebuffer.h"
#include "fonts.h"

#define BCOLS 10
#define BROWS 20
#define CELL  11
#define BOARD_X 10
#define BOARD_Y 50
#define NEXT_CELL 10
#define PANEL_X (BOARD_X + (BCOLS * CELL) + 16)
#define TICK_MS_BASE 600
#define TICK_MS_MIN  120
#define TICK_MS_STEP 40

typedef uint16_t shape_t[4]; // one per rotation, bit (row * 4 + col), row 0 top

static const shape_t SHAPES[7] = {
    {0x00F0, 0x4444, 0x00F0, 0x4444}, // I
    {0x0660, 0x0660, 0x0660, 0x0660}, // O
    {0x0270, 0x0232, 0x0720, 0x0262}, // T
    {0x0360, 0x0462, 0x0360, 0x0462}, // S
    {0x0630, 0x0264, 0x0630, 0x0264}, // Z
    {0x0710, 0x0226, 0x0470, 0x0322}, // J
    {0x0740, 0x0622, 0x0170, 0x0223}, // L
};

static const theme_colour_t PIECE_COLOUR[7] = {
    THEME_COLOUR_RX, THEME_COLOUR_TX, THEME_COLOUR_WARNING, THEME_COLOUR_ACCENT,
    THEME_COLOUR_TEXT_SECOND, THEME_COLOUR_TEXT, THEME_COLOUR_TEXT_LABEL,
};

static uint8_t board[BROWS][BCOLS]; // 0 empty, else piece type + 1

static int cur_type, cur_rot, cur_x, cur_y;
static int next_type;

static uint32_t score;
static uint32_t lines_total;
static int level;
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

static bool fits(int type, int rot, int x, int y)
{
    uint16_t mask = SHAPES[type][rot];

    for (int row = 0; row < 4; row++) {
        for (int col = 0; col < 4; col++) {
            if (!(mask & (1u << ((row * 4) + col)))) {
                continue;
            }
            int bx = x + col;
            int by = y + row;

            if ((bx < 0) || (bx >= BCOLS) || (by >= BROWS)) {
                return false;
            }
            if ((by >= 0) && board[by][bx]) {
                return false;
            }
        }
    }
    return true;
}

static void spawn_piece(void)
{
    cur_type = next_type;
    next_type = (int)(rng_next() % 7);
    cur_rot = 0;
    cur_x = (BCOLS - 4) / 2;
    cur_y = 0;
    if (!fits(cur_type, cur_rot, cur_x, cur_y)) {
        over = true;
    }
}

static void clear_lines(void)
{
    int write_row = BROWS - 1;
    int cleared = 0;

    for (int y = BROWS - 1; y >= 0; y--) {
        bool full = true;

        for (int x = 0; x < BCOLS; x++) {
            if (!board[y][x]) {
                full = false;
                break;
            }
        }
        if (full) {
            cleared++;
            continue;
        }
        if (write_row != y) {
            memcpy(board[write_row], board[y], sizeof(board[y]));
        }
        write_row--;
    }
    for (; write_row >= 0; write_row--) {
        memset(board[write_row], 0, sizeof(board[write_row]));
    }
    if (cleared > 0) {
        static const uint32_t POINTS[5] = {0, 40, 100, 300, 1200};

        score += POINTS[cleared] * (uint32_t)level;
        lines_total += (uint32_t)cleared;
        level = 1 + (int)(lines_total / 10);
        tick_ms = TICK_MS_BASE - ((level - 1) * TICK_MS_STEP);
        if (tick_ms < TICK_MS_MIN) {
            tick_ms = TICK_MS_MIN;
        }
    }
}

static void lock_piece(void)
{
    uint16_t mask = SHAPES[cur_type][cur_rot];

    for (int row = 0; row < 4; row++) {
        for (int col = 0; col < 4; col++) {
            if (!(mask & (1u << ((row * 4) + col)))) {
                continue;
            }
            int by = cur_y + row;

            if (by >= 0) {
                board[by][cur_x + col] = (uint8_t)(cur_type + 1);
            }
        }
    }
    clear_lines();
    spawn_piece();
}

static int ghost_y(void)
{
    int y = cur_y;

    while (fits(cur_type, cur_rot, cur_x, y + 1)) {
        y++;
    }
    return y;
}

static void reset_game(void)
{
    memset(board, 0, sizeof(board));
    score = 0;
    lines_total = 0;
    level = 1;
    tick_ms = TICK_MS_BASE;
    over = false;
    started = false;
    rng_state = (uint32_t)xTaskGetTickCount() | 1;
    next_type = (int)(rng_next() % 7);
    spawn_piece();
}

static void enter(void *arg)
{
    (void)arg;
    reset_game();
}

static bool handle(const ui_event_t *ev)
{
    if (ev->type != UI_EVENT_KEY_PRESS && ev->type != UI_EVENT_TIMER) {
        return false;
    }
    if (ev->type == UI_EVENT_TIMER) {
        if (started && !over) {
            if (fits(cur_type, cur_rot, cur_x, cur_y + 1)) {
                cur_y++;
            } else {
                lock_piece();
            }
            ui_timer_start(tick_ms);
            return true;
        }
        return false;
    }
    if (ev->key == UI_KEY_RED) {
        ui_pop();
        return false;
    }
    if (over) {
        if (ev->key == UI_KEY_GREEN) {
            reset_game();
            started = true;
            ui_timer_start(tick_ms);
            return true;
        }
        return false;
    }
    if (!started) {
        if ((ev->key != UI_KEY_LEFT) && (ev->key != UI_KEY_RIGHT) && (ev->key != UI_KEY_UP) &&
            (ev->key != UI_KEY_8) && (ev->key != UI_KEY_DOWN) && (ev->key != UI_KEY_2) &&
            (ev->key != UI_KEY_5) && (ev->key != UI_KEY_GREEN)) {
            return false;
        }
        started = true;
        ui_timer_start(tick_ms);
    }
    switch (ev->key) {
    case UI_KEY_LEFT:
        if (fits(cur_type, cur_rot, cur_x - 1, cur_y)) {
            cur_x--;
            return true;
        }
        return false;
    case UI_KEY_RIGHT:
        if (fits(cur_type, cur_rot, cur_x + 1, cur_y)) {
            cur_x++;
            return true;
        }
        return false;
    case UI_KEY_DOWN:
    case UI_KEY_2:
        if (fits(cur_type, cur_rot, cur_x, cur_y + 1)) {
            cur_y++;
            score++;
            return true;
        }
        return false;
    case UI_KEY_UP:
    case UI_KEY_8:
    case UI_KEY_GREEN: {
        int rot = (cur_rot + 1) % 4;

        if (fits(cur_type, rot, cur_x, cur_y)) {
            cur_rot = rot;
            return true;
        }
        return false;
    }
    case UI_KEY_5:
        while (fits(cur_type, cur_rot, cur_x, cur_y + 1)) {
            cur_y++;
            score += 2;
        }
        lock_piece();
        return true;
    default:
        return false;
    }
}

static void draw_shape(int type, int rot, int32_t x0, int32_t y0, int32_t cell)
{
    uint16_t mask = SHAPES[type][rot];

    for (int row = 0; row < 4; row++) {
        for (int col = 0; col < 4; col++) {
            if (mask & (1u << ((row * 4) + col))) {
                draw_fill_rect(x0 + (col * cell) + 1, y0 + (row * cell) + 1, cell - 2, cell - 2,
                                PIECE_COLOUR[type]);
            }
        }
    }
}

static void draw(void)
{
    bars_status_t bar = {0};
    char line[48];

    bars_draw_status(&bar);
    snprintf(line, sizeof(line), text(TEXT_TETRIS_STATUS_FMT), (unsigned)score, (unsigned)level,
             (unsigned)lines_total);
    draw_text(FB_WIDTH / 2, 40, line, &font_roboto14, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT);

    draw_fill_rect(BOARD_X - 1, BOARD_Y - 1, (BCOLS * CELL) + 2, (BROWS * CELL) + 2, THEME_COLOUR_LINE);
    for (int y = 0; y < BROWS; y++) {
        for (int x = 0; x < BCOLS; x++) {
            theme_colour_t c = board[y][x] ? PIECE_COLOUR[board[y][x] - 1] : THEME_COLOUR_BACKGROUND;

            draw_fill_rect(BOARD_X + (x * CELL) + 1, BOARD_Y + (y * CELL) + 1, CELL - 2, CELL - 2, c);
        }
    }
    if (!over) {
        int gy = ghost_y();
        uint16_t mask = SHAPES[cur_type][cur_rot];

        for (int row = 0; row < 4; row++) {
            for (int col = 0; col < 4; col++) {
                if (mask & (1u << ((row * 4) + col))) {
                    draw_fill_rect(BOARD_X + ((cur_x + col) * CELL) + 1, BOARD_Y + ((gy + row) * CELL) + 1,
                                    CELL - 2, CELL - 2, THEME_COLOUR_OFF);
                }
            }
        }
        draw_shape(cur_type, cur_rot, BOARD_X + (cur_x * CELL), BOARD_Y + (cur_y * CELL), CELL);
    }
    draw_text(PANEL_X, 50, text(TEXT_TETRIS_NEXT), &font_roboto14, FONT_ALIGN_LEFT, THEME_COLOUR_TEXT_LABEL);
    draw_fill_rect(PANEL_X, 64, NEXT_CELL * 4, NEXT_CELL * 4, THEME_COLOUR_LINE);
    draw_shape(next_type, 0, PANEL_X, 64, NEXT_CELL);
    if (!started && !over) {
        draw_text(FB_WIDTH / 2, BOARD_Y + ((BROWS * CELL) / 2) - 8, text(TEXT_GAME_START), &font_roboto14,
                   FONT_ALIGN_CENTER, THEME_COLOUR_TEXT_LABEL);
    }
    if (over) {
        int32_t y0 = BOARD_Y + ((BROWS * CELL) / 2) - 36;

        card_draw(y0, y0 + 72, CARD_RADIUS, false, 0);
        draw_text(FB_WIDTH / 2, y0 + 16, text(TEXT_GAME_OVER), &font_roboto17_bold, FONT_ALIGN_CENTER,
                   THEME_COLOUR_TEXT);
        draw_text(FB_WIDTH / 2, y0 + 44, text(TEXT_GAME_RESTART), &font_roboto14, FONT_ALIGN_CENTER,
                   THEME_COLOUR_TEXT_LABEL);
    }
    bars_draw_keys(NULL, text(TEXT_UI_BACK));
}

const ui_screen_t tetris_screen = {
    .enter = enter,
    .handle = handle,
    .draw = draw,
};
