/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 *
 * Screen: Snake. A 14 x 14 board, arrow keys (or 2/4/6/8) to turn, red to leave. Waits for the first direction key
 * before moving; after game over, a direction key restarts and starts moving in the same press.
 */

#include <stdio.h>
#include "FreeRTOS.h"
#include "task.h"
#include "snake_screen.h"
#include "text.h"
#include "theme.h"
#include "draw.h"
#include "widgets.h"
#include "framebuffer.h"
#include "fonts.h"

#define CELL     16
#define COLS     14
#define ROWS     14
#define GRID_X   ((FB_WIDTH - (COLS * CELL)) / 2)
#define GRID_Y   50
#define MAX_LEN  (COLS * ROWS)
#define TICK_MS  150

typedef struct {
    int8_t x, y;
} cell_t;

static cell_t body[MAX_LEN];
static int length;
static int8_t dir_x, dir_y, next_x, next_y;
static cell_t food;
static uint32_t score, best;
static bool started, over;
static uint32_t rng_state;

static uint32_t rng_next(void)
{
    rng_state ^= rng_state << 13;
    rng_state ^= rng_state >> 17;
    rng_state ^= rng_state << 5;
    return rng_state;
}

static bool occupies(int x, int y)
{
    for (int i = 0; i < length; i++) {
        if ((body[i].x == x) && (body[i].y == y)) {
            return true;
        }
    }
    return false;
}

static void place_food(void)
{
    for (int tries = 0; tries < 1000; tries++) {
        int x = (int)(rng_next() % COLS);
        int y = (int)(rng_next() % ROWS);

        if (!occupies(x, y)) {
            food.x = (int8_t)x;
            food.y = (int8_t)y;
            return;
        }
    }
    food.x = -1; // the board is full: no room left (practically unreachable, game over happens first)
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

static void reset_game(void)
{
    length = 3;
    body[0] = (cell_t){COLS / 2, ROWS / 2};
    body[1] = (cell_t){COLS / 2 - 1, ROWS / 2};
    body[2] = (cell_t){COLS / 2 - 2, ROWS / 2};
    dir_x = 1;
    dir_y = 0;
    next_x = 1;
    next_y = 0;
    score = 0;
    started = false;
    over = false;
    rng_state = (uint32_t)xTaskGetTickCount() | 1;
    place_food();
}

static void step(void)
{
    cell_t head;
    bool eating;
    int check_len;

    dir_x = next_x;
    dir_y = next_y;
    head.x = (int8_t)(body[0].x + dir_x);
    head.y = (int8_t)(body[0].y + dir_y);
    if ((head.x < 0) || (head.x >= COLS) || (head.y < 0) || (head.y >= ROWS)) {
        over = true;
        return;
    }
    eating = (head.x == food.x) && (head.y == food.y);
    check_len = eating ? length : (length - 1); // the tail cell is about to move away if not eating: not a collision
    for (int i = 0; i < check_len; i++) {
        if ((body[i].x == head.x) && (body[i].y == head.y)) {
            over = true;
            return;
        }
    }
    if (eating && (length < MAX_LEN)) {
        length++;
    }
    for (int i = length - 1; i > 0; i--) {
        body[i] = body[i - 1];
    }
    body[0] = head;
    if (eating) {
        score++;
        if (score > best) {
            best = score;
        }
        place_food();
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
            ui_timer_start(TICK_MS);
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
        dir_x = dx;
        dir_y = dy;
        next_x = dx;
        next_y = dy;
        started = true;
        ui_timer_start(TICK_MS);
        return true;
    }
    if (!started) {
        dir_x = dx;
        dir_y = dy;
        next_x = dx;
        next_y = dy;
        started = true;
        ui_timer_start(TICK_MS);
        return true;
    }
    if ((dx != -dir_x) || (dy != -dir_y)) { // no turning back on the body
        next_x = dx;
        next_y = dy;
    }
    return false;
}

static void draw(void)
{
    bars_status_t bar = {0};
    char line[32];

    bars_draw_status(&bar);
    snprintf(line, sizeof(line), text(TEXT_GAME_SCORE_FMT), (unsigned)score, (unsigned)best);
    draw_text(FB_WIDTH / 2, 38, line, &font_roboto17_bold, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT);
    for (int i = 0; i < length; i++) {
        draw_fill_rect(GRID_X + (body[i].x * CELL) + 1, GRID_Y + (body[i].y * CELL) + 1, CELL - 2, CELL - 2,
                        (i == 0) ? THEME_COLOUR_ACCENT : THEME_COLOUR_RX);
    }
    if (food.x >= 0) {
        draw_fill_rect(GRID_X + (food.x * CELL) + 3, GRID_Y + (food.y * CELL) + 3, CELL - 6, CELL - 6,
                        THEME_COLOUR_WARNING);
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

const ui_screen_t snake_screen = {
    .enter = enter,
    .handle = handle,
    .draw = draw,
};
