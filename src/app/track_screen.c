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
#define MAP_Y      46
#define MAP_H      184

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
    const int x = WIDGET_SAFE, w = FB_WIDTH - (2 * WIDGET_SAFE);

    bar.state = (gps.fix ? BARS_RECEIVING : BARS_IDLE);
    bar.item1 = "GPS";
    bar.item1_bold = true;
    bar.item2 = (gps.fix ? (gps.fix_3d ? "3D" : "2D") : text(TEXT_UI_NO_FIX));
    bars_draw_status(&bar);
    position_format_metres(distance, sizeof(distance), zooms[zoom_step], false);
    header_line_draw(HEADER_LINE_Y, text(TEXT_TRACK), distance);

    if (position) {
        int32_t lat = gps.latitude * 10, lon = gps.longitude * 10;

        map_view_draw(lat, lon, zooms[zoom_step], 0, x, MAP_Y, w, MAP_H);
        map_view_track(lat, lon, zooms[zoom_step], 0, x, MAP_Y, w, MAP_H);
        draw_fill_circle(x + w / 2, MAP_Y + MAP_H / 2, 4 * 5, THEME_COLOUR_WARNING);
    } else {
        draw_text(FB_WIDTH / 2, 130, text(TEXT_UI_NO_FIX), &font_roboto17, FONT_ALIGN_CENTER,
                  THEME_COLOUR_TEXT_SECOND);
    }

    position_format_metres(distance, sizeof(distance), track_metres(), false);
    snprintf(buffer, sizeof(buffer), "%s  %u pts", distance, (unsigned)track_points());
    draw_text(FB_WIDTH / 2, 236, buffer, &font_roboto17, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT);
    draw_text(FB_WIDTH / 2, 258,
              text(track_full() ? TEXT_TRACK_FULL : (track_recording() ? TEXT_TRACK_ON : TEXT_TRACK_OFF)),
              &font_roboto14, FONT_ALIGN_CENTER,
              (track_recording() ? THEME_COLOUR_RX : THEME_COLOUR_TEXT_DIM));
    draw_text(FB_WIDTH / 2, 276, text(confirm_erase ? TEXT_TRACK_CONFIRM : TEXT_TRACK_ERASE), &font_roboto12,
              FONT_ALIGN_CENTER, confirm_erase ? THEME_COLOUR_WARNING : THEME_COLOUR_TEXT_DIM);

    bars_draw_keys(text(track_recording() ? TEXT_TRACK_STOP : TEXT_TRACK_RECORD), text(TEXT_UI_BACK));
}

const ui_screen_t track_screen = {
    .enter = enter,
    .handle = handle,
    .draw = draw,
};
