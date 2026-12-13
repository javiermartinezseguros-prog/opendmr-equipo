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
#define CY          131
#define R           68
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

// a filled triangle, row by row (draw.h has none)
static void triangle(const int32_t *x, const int32_t *y, theme_colour_t colour)
{
    int32_t top = MIN(y[0], MIN(y[1], y[2]));
    int32_t bottom = MAX(y[0], MAX(y[1], y[2]));

    for (int32_t row = top; row <= bottom; row++) {
        int32_t from = FB_WIDTH, to = -1;

        for (int i = 0; i < 3; i++) {
            int j = (i + 1) % 3;

            if ((row < MIN(y[i], y[j])) || (row > MAX(y[i], y[j]))) {
                continue;
            }
            if (y[i] == y[j]) {
                from = MIN(from, MIN(x[i], x[j]));
                to = MAX(to, MAX(x[i], x[j]));
            } else {
                int32_t at_row = x[i] + (((x[j] - x[i]) * (row - y[i])) / (y[j] - y[i]));

                from = MIN(from, at_row);
                to = MAX(to, at_row);
            }
        }
        if (to >= from) {
            draw_fill_rect(from, row, to - from + 1, 1, colour);
        }
    }
}

// half of the needle: its tip toward degrees, its base across the centre
static void needle(int degrees, theme_colour_t colour)
{
    int32_t x[3], y[3];

    at(degrees, R - 20, &x[0], &y[0]);
    at(degrees + 90, 14, &x[1], &y[1]);
    at(degrees - 90, 14, &x[2], &y[2]);
    triangle(x, y, colour);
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
    int32_t x, y, x2, y2;

    bar.state = (gps.fix ? BARS_RECEIVING : BARS_IDLE);
    bar.item1 = "GPS";
    bar.item1_bold = true;
    bar.item2 = (!gps_is_on() ? text(TEXT_OFF) : (gps.fix ? (gps.fix_3d ? "3D" : "2D") : text(TEXT_UI_NO_FIX)));
    bars_draw_status(&bar);
    header_line_draw(HEADER_LINE_Y, text(TEXT_COMPASS),
                     text(north_up ? TEXT_COMPASS_NORTH_UP : TEXT_COMPASS_HEADING_UP));

    // the rose: a ring, a mark every 15 degrees, the four letters
    draw_ring(CX, CY, 4 * R, 4 * 2, THEME_COLOUR_OFF);
    for (int a = 0; a < 360; a += 15) {
        if (a % 90) {
            at(a - turn, R - 2, &x, &y);
            at(a - turn, R - ((a % 45) ? 6 : 10), &x2, &y2);
            draw_line(x, y, x2, y2, THEME_COLOUR_TEXT_DIM, (a % 45) == 0);
        }
    }
    for (int i = 0; i < 4; i++) {
        char letter[2] = {symbols[i], 0};

        at(angles[i] - turn, R - 12, &x, &y);
        draw_text(x, y - 9, letter, &font_roboto17_bold, FONT_ALIGN_CENTER,
                  (i == 0) ? THEME_COLOUR_ACCENT : THEME_COLOUR_TEXT_LABEL);
    }
    if (heading >= 0) {
        needle(heading - turn, THEME_COLOUR_RX);
        needle(heading - turn + 180, THEME_COLOUR_OFF);
        draw_fill_circle(CX, CY, 4 * 5, THEME_COLOUR_TEXT);
    }
    if (marked && position) {
        position_range(gps.latitude * 10, gps.longitude * 10, mark_lat, mark_lon, &metres, &bearing);
        at((int)bearing - turn, R, &x, &y);
        draw_fill_circle(x, y, 4 * 7, THEME_COLOUR_WARNING);
    }

    // the heading, speed and height
    if (heading >= 0) {
        card_box_draw(WIDGET_SAFE, 205, 106, 40, CARD_RADIUS, false, 0);
        snprintf(buffer, sizeof(buffer), "%d\xC2\xB0 %s", heading, compass_direction(heading));
        draw_text(63, 212, buffer, &font_roboto24_bold, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT);
        card_box_draw(122, 205, 108, 40, CARD_RADIUS, false, 0);
        draw_text(130, 209, "km/h", &font_roboto12, FONT_ALIGN_LEFT, THEME_COLOUR_TEXT_DIM);
        draw_text(222, 209, text(TEXT_COMPASS_HEIGHT), &font_roboto12, FONT_ALIGN_RIGHT, THEME_COLOUR_TEXT_DIM);
        if (gps.fix && gps.has_speed) {
            snprintf(buffer, sizeof(buffer), "%u", (unsigned)((gps.speed_ckn * 1852u + 50000u) / 100000u));
        } else {
            snprintf(buffer, sizeof(buffer), "--");
        }
        draw_text(130, 223, buffer, &font_roboto17_bold, FONT_ALIGN_LEFT, THEME_COLOUR_TEXT);
        if (gps.fix && gps.has_height) {
            snprintf(buffer, sizeof(buffer), "%d m", gps.height_m);
        } else {
            snprintf(buffer, sizeof(buffer), "--");
        }
        draw_text(222, 223, buffer, &font_roboto17_bold, FONT_ALIGN_RIGHT, THEME_COLOUR_TEXT);
    } else {
        card_draw(205, 245, CARD_RADIUS, false, 0);
        draw_text(CX, 215, text(TEXT_COMPASS_WALK), &font_roboto17, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT_SECOND);
    }
    // the marked point
    card_draw(249, 277, CARD_RADIUS, marked, theme_colour(THEME_COLOUR_WARNING));
    if (marked) {
        draw_text(26, 255, text(TEXT_COMPASS_POINT), &font_roboto14, FONT_ALIGN_LEFT, THEME_COLOUR_TEXT_DIM);
        if (position) {
            position_format_metres(distance, sizeof(distance), metres, false);
            snprintf(buffer, sizeof(buffer), "%s  %s", distance, compass_direction(bearing));
        } else {
            snprintf(buffer, sizeof(buffer), "--");
        }
        draw_text(222, 254, buffer, &font_roboto17_bold, FONT_ALIGN_RIGHT, THEME_COLOUR_WARNING);
    } else {
        draw_text(CX, 255, text(TEXT_COMPASS_NO_POINT), &font_roboto14, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT_DIM);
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
