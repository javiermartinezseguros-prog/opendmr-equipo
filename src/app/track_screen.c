/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 *
 * Screen: route. Keys: left key: start / stop recording; left / right: zoom; *: erase (twice); right key: back.
 * Recording goes on with the screen closed (track.c) as long as the GPS is on.
 */

#include <stdio.h>
#include "util.h"
#include "widgets.h"
#include "draw.h"
#include "fonts.h"
#include "settings.h"
#include "gps.h"
#include "position.h"
#include "track.h"
#include "map_view.h"
#include "list_screen.h"
#include "track_screen.h"

#define REFRESH_MS 2000
#define MAP_Y      64
#define MAP_H      162

static const uint16_t zooms[] = {100, 200, 500, 1000, 2000, 5000}; // metres to the side edge
static uint8_t zoom_step = 2;
static bool confirm_erase;
static gps_data_t gps;

static void enter(void *arg)
{
    (void)arg;
    confirm_erase = false;
    gps_read(&gps);
    ui_timer_start(REFRESH_MS);
}

static bool handle(const ui_event_t *ev)
{
    int steps = (int)(sizeof(zooms) / sizeof(zooms[0]));

    if (ev->type == UI_EVENT_TIMER) {
        ui_timer_start(REFRESH_MS);
        gps_read(&gps);
        return true;
    }
    if (ev->type == UI_EVENT_KEY_PRESS) {
        bool erasing = confirm_erase;

        confirm_erase = false;
        switch (ev->key) {
        case UI_KEY_GREEN:
            if (!track_recording() && (settings.gps < GPS_MODE_ON)) {
                settings.gps = GPS_MODE_ON;
                settings_changed();
                settings_save_if_changed();
                gps_set_enabled(true);
            }
            track_record(!track_recording());
            return true;
        case UI_KEY_LEFT:
            zoom_step = (uint8_t)((zoom_step + steps - 1) % steps);
            return true;
        case UI_KEY_RIGHT:
            zoom_step = (uint8_t)((zoom_step + 1) % steps);
            return true;
        case UI_KEY_STAR:
            if (erasing) {
                track_erase();
            } else {
                confirm_erase = true;
            }
            return true;
        default:
            break;
        }
    }
    list_handle_back(ev);
    return false;
}

static void draw(void)
{
    bars_status_t bar = {0};
    char buffer[48];
    char distance[16];
    bool position = gps.fix && gps.has_position;
    bool recording = track_recording();
    const int x = WIDGET_SAFE + 2, w = FB_WIDTH - (2 * WIDGET_SAFE) - 4;
    text_id_t state = track_full() ? TEXT_TRACK_FULL : (recording ? TEXT_TRACK_ON : TEXT_TRACK_OFF);
    theme_colour_t box = track_full() ? THEME_COLOUR_WARNING : (recording ? THEME_COLOUR_TX : THEME_COLOUR_OFF);

    bar.state = (gps.fix ? BARS_RECEIVING : BARS_IDLE);
    bar.item1 = "GPS";
    bar.item1_bold = true;
    bar.item2 = (gps.fix ? (gps.fix_3d ? "3D" : "2D") : text(TEXT_UI_NO_FIX));
    bars_draw_status(&bar);
    header_line_draw(HEADER_LINE_Y, text(TEXT_TRACK), NULL);
    position_format_metres(distance, sizeof(distance), zooms[zoom_step], false);
    chip_draw(FB_WIDTH - WIDGET_SAFE - chip_width(ICONS_COUNT, distance, &font_roboto14), 36, distance, &font_roboto14,
              THEME_COLOUR_ACCENT, false);

    // the map, the route and us, the recording state over its corner
    card_draw(62, 228, CARD_RADIUS, false, 0);
    if (position) {
        int32_t lat = gps.latitude * 10, lon = gps.longitude * 10;

        map_view_draw(lat, lon, zooms[zoom_step], 0, x, MAP_Y, w, MAP_H);
        map_view_track(lat, lon, zooms[zoom_step], 0, x, MAP_Y, w, MAP_H);
        draw_fill_circle(x + w / 2, MAP_Y + MAP_H / 2, 4 * 5, THEME_COLOUR_WARNING);
    } else {
        draw_text(FB_WIDTH / 2, 136, text(TEXT_UI_NO_FIX), &font_roboto17, FONT_ALIGN_CENTER,
                  THEME_COLOUR_TEXT_SECOND);
    }
    draw_chip(16, 68, 22, text(state), &font_roboto14,
              (box == THEME_COLOUR_OFF) ? THEME_COLOUR_TEXT : THEME_COLOUR_WHITE, box);

    if (confirm_erase) {
        card_draw(232, 278, CARD_RADIUS, true, theme_colour(THEME_COLOUR_WARNING));
        draw_text(FB_WIDTH / 2, 247, text(TEXT_TRACK_CONFIRM), &font_roboto14, FONT_ALIGN_CENTER,
                  THEME_COLOUR_WARNING);
    } else {
        card_box_draw(WIDGET_SAFE, 232, 106, 46, CARD_RADIUS, recording, theme_colour(THEME_COLOUR_RX));
        draw_text(26, 236, text(TEXT_TRACK_DISTANCE), &font_roboto12, FONT_ALIGN_LEFT, THEME_COLOUR_TEXT_DIM);
        position_format_metres(distance, sizeof(distance), track_metres(), false);
        draw_text(26, 252, distance, &font_roboto20, FONT_ALIGN_LEFT, THEME_COLOUR_TEXT);
        card_box_draw(122, 232, 108, 46, CARD_RADIUS, false, 0);
        draw_text(134, 236, text(TEXT_TRACK_POINTS), &font_roboto12, FONT_ALIGN_LEFT, THEME_COLOUR_TEXT_DIM);
        snprintf(buffer, sizeof(buffer), "%u", (unsigned)track_points());
        draw_text(134, 252, buffer, &font_roboto20, FONT_ALIGN_LEFT, THEME_COLOUR_TEXT);
        draw_text(222, 236, text(TEXT_TRACK_ERASE), &font_roboto12, FONT_ALIGN_RIGHT, THEME_COLOUR_TEXT_DIM);
    }

    bars_draw_keys(text(recording ? TEXT_TRACK_STOP : TEXT_TRACK_RECORD), text(TEXT_UI_BACK));
}

const ui_screen_t track_screen = {
    .enter = enter,
    .handle = handle,
    .draw = draw,
};
