/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 *
 * Screen: signal search. The strength of the channel in use, ten times a second: a beep that comes faster and higher
 * as it rises, rising / falling against a few seconds ago, a graph of the last 33 s, the peak and, with a GPS fix, the
 * way back to the place where the peak was heard. Keys: left key: start again; #: sound on / off; right key: back.
 */

#include <stdio.h>
#include <string.h>
#include "util.h"
#include "widgets.h"
#include "draw.h"
#include "fonts.h"
#include "gps.h"
#include "position.h"
#include "radio.h"
#include "sound.h"
#include "systime.h"
#include "list_screen.h"
#include "compass_screen.h"
#include "seek_screen.h"

#define TICK_MS     100
#define SAMPLES     110 // 2 pixels each
#define PER_SAMPLE  3   // ticks: 0.3 s a sample, 33 s across
#define DBM_LOW     (-130)
#define DBM_HIGH    (-50)
#define GRAPH_Y     148
#define GRAPH_H     56

static int16_t history[SAMPLES];
static int filled;
static int tick;
static int sum, sum_count;
static int now_dbm = DBM_LOW;
static int peak_dbm = DBM_LOW;
static uint32_t peak_ms;
static uint32_t beep_ms;
static bool muted;
static bool spot_known;
static int32_t spot_lat, spot_lon; // 1/100000 degree
static gps_data_t gps;
static int16_t beep[4] = {1000, 35, -1, -1}; // sound.h: (Hz, ms) pairs, ended by -1, -1

static void restart(void)
{
    memset(history, 0, sizeof(history));
    filled = 0;
    tick = 0;
    sum = 0;
    sum_count = 0;
    peak_dbm = DBM_LOW;
    peak_ms = systime_get_ms();
    spot_known = false;
}

static void measure(void)
{
    uint32_t now = systime_get_ms();
    uint32_t wait;

    now_dbm = CLAMP(radio_signal_dbm(), DBM_LOW, DBM_HIGH);
    sum += now_dbm;
    sum_count++;
    if (++tick >= PER_SAMPLE) {
        memmove(history, history + 1, sizeof(history) - sizeof(history[0]));
        history[SAMPLES - 1] = (int16_t)(sum / sum_count);
        filled = MIN(filled + 1, SAMPLES);
        tick = 0;
        sum = 0;
        sum_count = 0;
        gps_read(&gps);
    }
    if (now_dbm > peak_dbm) {
        peak_dbm = now_dbm;
        peak_ms = now;
        if (gps.fix && gps.has_position) {
            spot_lat = gps.latitude * 10;
            spot_lon = gps.longitude * 10;
            spot_known = true;
        }
    }
    // the beep: every 1.2 s at -120 dBm down to every 0.12 s at -60, higher as stronger; silent below -120
    if (!muted && (now_dbm > -120)) {
        wait = 1200u - (uint32_t)(MIN(now_dbm + 120, 60)) * 18u;
        if ((now - beep_ms) >= wait) {
            beep[0] = (int16_t)(600 + MIN(now_dbm + 120, 60) * 17);
            sound_play(beep);
            beep_ms = now;
        }
    }
}

static int mean(int from, int count)
{
    int total = 0;

    for (int i = from; i < from + count; i++) {
        total += history[i];
    }
    return total / count;
}

static void enter(void *arg)
{
    (void)arg;
    restart();
    gps_read(&gps);
    ui_timer_start(TICK_MS);
}

static bool handle(const ui_event_t *ev)
{
    if (ev->type == UI_EVENT_TIMER) {
        ui_timer_start(TICK_MS);
        measure();
        return (tick % PER_SAMPLE) == 0; // redraw three times a second
    }
    if (ev->type == UI_EVENT_KEY_PRESS) {
        if (ev->key == UI_KEY_GREEN) {
            restart();
            return true;
        }
        if (ev->key == UI_KEY_HASH) {
            muted = !muted;
            return true;
        }
    }
    list_handle_back(ev);
    return false;
}

static int width_of(int dbm, int full)
{
    return ((dbm - DBM_LOW) * full) / (DBM_HIGH - DBM_LOW);
}

static void draw(void)
{
    bars_status_t bar = {0};
    char buffer[48];
    char distance[16];
    const int full = FB_WIDTH - (2 * WIDGET_SAFE);
    text_id_t trend = TEXT_SEEK_SAME;
    theme_colour_t colour = THEME_COLOUR_TEXT;
    theme_colour_t lit_colour;
    bool spot;
    int lit, peak;

    bar.state = (radio_has_carrier() ? BARS_RECEIVING : BARS_IDLE);
    bars_draw_status(&bar);
    header_line_draw(HEADER_LINE_Y, text(TEXT_SEEK), NULL);
    draw_chip(FB_WIDTH - WIDGET_SAFE - 12 - font_text_width(&font_roboto14, text(TEXT_SEEK_SOUND)), 37, 22,
              text(TEXT_SEEK_SOUND), &font_roboto14, muted ? THEME_COLOUR_TEXT : THEME_COLOUR_BACKGROUND,
              muted ? THEME_COLOUR_OFF : THEME_COLOUR_RX);

    // the last second against the three before it
    if (filled >= 12) {
        int recent = mean(SAMPLES - 3, 3);
        int before = mean(SAMPLES - 12, 9);

        if (recent >= before + 3) {
            trend = TEXT_SEEK_UP;
            colour = THEME_COLOUR_RX;
        } else if (recent <= before - 3) {
            trend = TEXT_SEEK_DOWN;
            colour = THEME_COLOUR_WARNING;
        }
    }
    lit_colour = (colour == THEME_COLOUR_TEXT) ? THEME_COLOUR_ACCENT : colour;

    // the reading: trend, level, the bar in segments with the peak marked
    card_draw(64, 138, CARD_RADIUS, true, theme_colour(lit_colour));
    draw_text(222, 68, text((now_dbm > -60) ? TEXT_SEEK_CLOSE : trend), &font_roboto14, FONT_ALIGN_RIGHT, colour);
    snprintf(buffer, sizeof(buffer), "%d dBm", now_dbm);
    draw_text(FB_WIDTH / 2, 84, buffer, &font_roboto32_bold, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT);
    lit = width_of(now_dbm, 22);
    for (int i = 0; i < 22; i++) {
        draw_fill_rect(22 + i * 9, 123, 7, 9, (i < lit) ? lit_colour : THEME_COLOUR_OFF);
    }
    peak = MIN(width_of(peak_dbm, 22 * 9), (22 * 9) - 2);
    draw_fill_rect(22 + peak, 120, 2, 15, THEME_COLOUR_TEXT);

    // the last 33 s
    card_draw(142, 208, CARD_RADIUS, false, 0);
    for (int i = SAMPLES - filled; i < SAMPLES; i++) {
        int h = MAX(width_of(history[i], GRAPH_H), 1);

        draw_fill_rect(WIDGET_SAFE + i * 2, GRAPH_Y + GRAPH_H - h, 2, h, THEME_COLOUR_RX);
    }

    // the peak and the way back to where it was heard
    card_box_draw(WIDGET_SAFE, 212, 106, 46, CARD_RADIUS, false, 0);
    draw_text(20, 216, text(TEXT_SEEK_PEAK), &font_roboto12, FONT_ALIGN_LEFT, THEME_COLOUR_TEXT_DIM);
    snprintf(buffer, sizeof(buffer), "%d dBm", peak_dbm);
    draw_text(20, 233, buffer, &font_roboto17_bold, FONT_ALIGN_LEFT, THEME_COLOUR_TEXT);
    spot = spot_known && gps.fix && gps.has_position;
    card_box_draw(122, 212, full - 112, 46, CARD_RADIUS, spot, theme_colour(THEME_COLOUR_WARNING));
    draw_text(136, 216, text(TEXT_SEEK_SPOT), &font_roboto12, FONT_ALIGN_LEFT, THEME_COLOUR_TEXT_DIM);
    if (spot) {
        uint32_t metres = 0;
        uint16_t bearing = 0;

        position_range(gps.latitude * 10, gps.longitude * 10, spot_lat, spot_lon, &metres, &bearing);
        position_format_metres(distance, sizeof(distance), metres, false);
        snprintf(buffer, sizeof(buffer), "%s %s", distance, compass_direction(bearing));
    } else {
        snprintf(buffer, sizeof(buffer), "--");
    }
    draw_text(136, 233, buffer, &font_roboto17_bold, FONT_ALIGN_LEFT,
              spot ? THEME_COLOUR_WARNING : THEME_COLOUR_TEXT_DIM);
    snprintf(buffer, sizeof(buffer), text(TEXT_SEEK_WHEN_FMT), (unsigned)((systime_get_ms() - peak_ms) / 1000u));
    draw_text(FB_WIDTH / 2, 262, buffer, &font_roboto14, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT_DIM);

    bars_draw_keys(text(TEXT_SEEK_RESET), text(TEXT_UI_BACK));
}

const ui_screen_t seek_screen = {
    .enter = enter,
    .handle = handle,
    .draw = draw,
};
