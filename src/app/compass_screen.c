/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 *
 * Screen: compass. The heading is the GPS course: the radio has no magnetic sensor, so it is only known while moving
 * (the last one is kept when standing still). Keys: left key: mark this place (GPS off: switch it on); left / right:
 * north up or heading up; *: forget the mark; right key: back. The mark is kept in RAM (lost at power off).
 */

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include "util.h"
#include "widgets.h"
#include "draw.h"
#include "fonts.h"
#include "settings.h"
#include "gps.h"
#include "position.h"
#include "list_screen.h"
#include "compass_screen.h"

#define CX          120
#define CY          126
#define R           70
#define REFRESH_MS  1000
#define MOVING_CKN  150 // 1.5 knots (2.8 km/h): below it the GPS course is noise
#define RAD         0.017453292519943295

static gps_data_t gps; // about 210 bytes: not on the UI task stack
static int heading = -1; // degrees; -1: never moved yet
static bool north_up;
static bool marked;
static int32_t mark_lat, mark_lon; // 1/100000 degree

static bool gps_is_on(void)
{
    return settings.gps >= GPS_MODE_ON;
}

// "N", "NE" ... with the letters of the language (TEXT_SYMBOLS: N S E W, or N S E O)
const char *compass_direction(int degrees)
{
    static const uint8_t first[8] = {0, 0, 2, 1, 1, 1, 3, 0};
    static const uint8_t second[8] = {4, 2, 4, 2, 4, 3, 4, 3}; // 4: none
    static char out[3];
    const char *symbols = text(TEXT_SYMBOLS);
    int i = ((degrees + 22) % 360) / 45;

    out[0] = symbols[first[i]];
    out[1] = (second[i] < 4) ? symbols[second[i]] : 0;
    out[2] = 0;
    return out;
}

static void update(void)
{
    gps_read(&gps);
    if (gps.fix && gps.has_speed && (gps.speed_ckn >= MOVING_CKN)) {
        heading = gps.course_cdeg / 100;
    }
}

// the point at this angle (0: up, clockwise) and radius from the centre of the rose
static void at(int degrees, int radius, int32_t *x, int32_t *y)
{
    double a = (double)degrees * RAD;

    *x = CX + (int32_t)lround(sin(a) * radius);
    *y = CY - (int32_t)lround(cos(a) * radius);
}

// the arrow, drawn as lines from its tip to its base: no triangle fill in draw.h
static void arrow(int degrees, theme_colour_t colour)
{
    int32_t tx, ty, lx, ly, rx, ry;

    at(degrees, R - 24, &tx, &ty);
    at(degrees + 148, R - 36, &lx, &ly);
    at(degrees - 148, R - 36, &rx, &ry);
    for (int i = 0; i <= 24; i++) {
        int32_t bx = lx + (((rx - lx) * i) / 24);
        int32_t by = ly + (((ry - ly) * i) / 24);
        int steps = 1 + MAX(abs((int)(bx - tx)), abs((int)(by - ty)));

        for (int s = 0; s <= steps; s++) {
            draw_fill_rect(tx + (((bx - tx) * s) / steps), ty + (((by - ty) * s) / steps), 2, 2, colour);
        }
    }
}

static void enter(void *arg)
{
    (void)arg;
    update();
    ui_timer_start(REFRESH_MS);
}

static bool handle(const ui_event_t *ev)
{
    if (ev->type == UI_EVENT_TIMER) {
        update();
        ui_timer_start(REFRESH_MS);
        return true;
    }
    if (ev->type == UI_EVENT_KEY_PRESS) {
        switch (ev->key) {
        case UI_KEY_GREEN:
            if (!gps_is_on()) {
                settings.gps = GPS_MODE_ON;
                settings_changed();
                settings_save_if_changed();
                gps_set_enabled(true);
            } else if (gps.fix && gps.has_position) {
                mark_lat = gps.latitude * 10;
                mark_lon = gps.longitude * 10;
                marked = true;
            }
            return true;
        case UI_KEY_STAR:
            marked = false;
            return true;
        case UI_KEY_LEFT:
        case UI_KEY_RIGHT:
            north_up = !north_up;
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
    const char *symbols = text(TEXT_SYMBOLS); // N S E W, one byte each
    static const int angles[4] = {0, 180, 90, 270};
    bars_status_t bar = {0};
    bool position = gps.fix && gps.has_position;
    int turn = (north_up || (heading < 0)) ? 0 : heading; // what is at the top of the rose
    char buffer[48];
    char distance[16];
    uint32_t metres = 0;
    uint16_t bearing = 0;
    int32_t x, y;

    bar.state = (gps.fix ? BARS_RECEIVING : BARS_IDLE);
    bar.item1 = "GPS";
    bar.item1_bold = true;
    bar.item2 = (!gps_is_on() ? text(TEXT_OFF) : (gps.fix ? (gps.fix_3d ? "3D" : "2D") : text(TEXT_UI_NO_FIX)));
    bars_draw_status(&bar);
    header_line_draw(HEADER_LINE_Y, text(TEXT_COMPASS),
                     text(north_up ? TEXT_COMPASS_NORTH_UP : TEXT_COMPASS_HEADING_UP));

    draw_ring(CX, CY, 4 * R, 4 * 2, THEME_COLOUR_TEXT_DIM);
    for (int a = 30; a < 360; a += 30) {
        if (a % 90) {
            at(a - turn, R - 7, &x, &y);
            draw_fill_circle(x, y, 4 * 2, THEME_COLOUR_TEXT_DIM);
        }
    }
    for (int i = 0; i < 4; i++) {
        char letter[2] = {symbols[i], 0};

        at(angles[i] - turn, R - 13, &x, &y);
        draw_text(x, y - 9, letter, &font_roboto17, FONT_ALIGN_CENTER,
                  (i == 0) ? THEME_COLOUR_ACCENT : THEME_COLOUR_TEXT);
    }
    if (heading >= 0) {
        arrow(heading - turn, THEME_COLOUR_RX);
    }
    if (marked && position) {
        position_range(gps.latitude * 10, gps.longitude * 10, mark_lat, mark_lon, &metres, &bearing);
        at((int)bearing - turn, R, &x, &y);
        draw_fill_circle(x, y, 4 * 6, THEME_COLOUR_WARNING);
    }

    // the heading, big
    if (heading >= 0) {
        snprintf(buffer, sizeof(buffer), "%d\xC2\xB0 %s", heading, compass_direction(heading));
        draw_text(CX, 202, buffer, &font_roboto20, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT);
    } else {
        draw_text(CX, 204, text(TEXT_COMPASS_WALK), &font_roboto17, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT_SECOND);
    }
    // speed and height
    if (gps.fix && gps.has_speed) {
        snprintf(buffer, sizeof(buffer), "%u km/h", (unsigned)((gps.speed_ckn * 1852u + 50000u) / 100000u));
        draw_text(WIDGET_SAFE, 230, buffer, &font_roboto17, FONT_ALIGN_LEFT, THEME_COLOUR_TEXT_SECOND);
    }
    if (gps.fix && gps.has_height) {
        snprintf(buffer, sizeof(buffer), "%s %d m", text(TEXT_ALTITUDE), gps.height_m);
        draw_text(FB_WIDTH - WIDGET_SAFE, 230, buffer, &font_roboto17, FONT_ALIGN_RIGHT, THEME_COLOUR_TEXT_SECOND);
    }
    // the marked point
    separator_draw(WIDGET_SAFE, 252, FB_WIDTH - (2 * WIDGET_SAFE));
    if (marked && position) {
        position_format_metres(distance, sizeof(distance), metres, false);
        snprintf(buffer, sizeof(buffer), text(TEXT_COMPASS_POINT_FMT), distance, compass_direction(bearing));
        draw_text(CX, 260, buffer, &font_roboto17, FONT_ALIGN_CENTER, THEME_COLOUR_WARNING);
    } else if (!marked) {
        draw_text(CX, 260, text(TEXT_COMPASS_NO_POINT), &font_roboto14, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT_DIM);
    }

    if (gps_is_on()) {
        bars_draw_keys(text(TEXT_COMPASS_MARK), text(TEXT_UI_BACK));
    } else {
        snprintf(buffer, sizeof(buffer), "GPS %s", text(TEXT_ON));
        bars_draw_keys(buffer, text(TEXT_UI_BACK));
    }
}

const ui_screen_t compass_screen = {
    .enter = enter,
    .handle = handle,
    .draw = draw,
};
