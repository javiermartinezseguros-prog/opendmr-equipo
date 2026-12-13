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
#define GRAPH_Y     146
#define GRAPH_H     56
#define BAR_Y       126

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

    bar.state = (radio_has_carrier() ? BARS_RECEIVING : BARS_IDLE);
    bars_draw_status(&bar);
    header_line_draw(HEADER_LINE_Y, text(TEXT_SEEK), NULL);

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
    snprintf(buffer, sizeof(buffer), "%d dBm", now_dbm);
    draw_text(FB_WIDTH / 2, 50, buffer, &font_roboto32_bold, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT);
    draw_text(FB_WIDTH / 2, 96, text((now_dbm > -60) ? TEXT_SEEK_CLOSE : trend), &font_roboto20, FONT_ALIGN_CENTER,
              colour);

    // the level, the peak marked
    draw_fill_rect(WIDGET_SAFE, BAR_Y, full, 10, THEME_COLOUR_OFF);
    draw_fill_rect(WIDGET_SAFE, BAR_Y, width_of(now_dbm, full), 10, colour == THEME_COLOUR_TEXT ? THEME_COLOUR_ACCENT : colour);
    draw_fill_rect(WIDGET_SAFE + MIN(width_of(peak_dbm, full), full - 2), BAR_Y - 3, 2, 16, THEME_COLOUR_TEXT);

    for (int i = SAMPLES - filled; i < SAMPLES; i++) {
        int h = MAX(width_of(history[i], GRAPH_H), 1);

        draw_fill_rect(WIDGET_SAFE + i * 2, GRAPH_Y + GRAPH_H - h, 2, h, THEME_COLOUR_RX);
    }
    draw_hline(WIDGET_SAFE, GRAPH_Y + GRAPH_H, full, THEME_COLOUR_LINE);

    snprintf(buffer, sizeof(buffer), text(TEXT_SEEK_PEAK_FMT), peak_dbm,
             (unsigned)((systime_get_ms() - peak_ms) / 1000u));
    draw_text(FB_WIDTH / 2, 210, buffer, &font_roboto17, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT_SECOND);

    if (spot_known && gps.fix && gps.has_position) {
        uint32_t metres = 0;
        uint16_t bearing = 0;

        position_range(gps.latitude * 10, gps.longitude * 10, spot_lat, spot_lon, &metres, &bearing);
        position_format_metres(distance, sizeof(distance), metres, false);
        snprintf(buffer, sizeof(buffer), text(TEXT_SEEK_SPOT_FMT), distance, compass_direction(bearing));
        draw_text(FB_WIDTH / 2, 234, buffer, &font_roboto17, FONT_ALIGN_CENTER, THEME_COLOUR_WARNING);
    }
    snprintf(buffer, sizeof(buffer), text(TEXT_SEEK_SOUND_FMT), text(muted ? TEXT_OFF : TEXT_ON));
    draw_text(FB_WIDTH / 2, 264, buffer, &font_roboto14, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT_DIM);

    bars_draw_keys(text(TEXT_SEEK_RESET), text(TEXT_UI_BACK));
}

const ui_screen_t seek_screen = {
    .enter = enter,
    .handle = handle,
    .draw = draw,
};
