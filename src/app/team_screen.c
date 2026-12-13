/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 *
 * Screen: team. The stations of the last heard list that sent a position (DTMF "#07", APRS, DMR), the 8 heard last,
 * as dots around our position (heading up while moving, else north up) and the distance, direction and age of the
 * selected one. Keys: up / down select; left key: send our position by DTMF (FM); #: send it by itself every 1 / 2 /
 * 5 min while this screen is open (off at first; skipped while someone else is on the channel); *: DTMF listening
 * on / off; left / right: zoom (automatic first); right key: back. With a stored map of the place (map_view.h) it is
 * drawn under the dots.
 */

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "util.h"
#include "widgets.h"
#include "draw.h"
#include "fonts.h"
#include "settings.h"
#include "gps.h"
#include "position.h"
#include "radio.h"
#include "systime.h"
#include "last_heard.h"
#include "extra_options.h"
#include "dtmf_position.h"
#include "list_screen.h"
#include "compass_screen.h"
#include "map_view.h"
#include "team_screen.h"

#define MATES      8
#define CX         120
#define CY         118
#define R          62
#define REFRESH_MS 1000
#define MOVING_CKN 150 // below 2.8 km/h the GPS course is noise
#define RAD        0.017453292519943295

typedef struct {
    char name[14];
    uint32_t metres;
    uint16_t bearing;
    uint32_t age_s;
} mate_t;

static gps_data_t gps;
static mate_t mates[MATES];
static last_heard_entry_t entry; // not on the UI task stack
static int count;
static int selected;
static char selected_name[14];
static int heading = -1;
static bool own_known;
static const uint16_t auto_minutes[] = {0, 1, 2, 5};
static uint8_t auto_step;
static uint32_t sent_ms, left_ms;
static bool send_failed;
static const uint16_t zooms[] = {0, 200, 500, 1000, 2000, 5000}; // metres to the side edge; 0: fit the mates
static uint8_t zoom_step;
static int32_t own_latitude, own_longitude;
static bool has_map;

static void collect(void)
{
    int32_t latitude = 0, longitude = 0;
    int total = last_heard_count();
    uint32_t now = systime_get_ms();

    gps_read(&gps);
    if (gps.fix && gps.has_speed && (gps.speed_ckn >= MOVING_CKN)) {
        heading = gps.course_cdeg / 100;
    }
    if (gps.fix && gps.has_position) {
        latitude = gps.latitude * 10;
        longitude = gps.longitude * 10;
        own_known = true;
    } else {
        own_known = position_own(&latitude, &longitude);
    }
    own_latitude = latitude;
    own_longitude = longitude;
    has_map = own_known && map_view_has(latitude, longitude);
    count = 0;
    for (int i = 0; (i < total) && (count < MATES) && own_known; i++) {
        mate_t *m = &mates[count];
        const char *name;

        if (!last_heard_get(i, &entry) || !entry.has_location) {
            continue;
        }
        name = entry.talker_alias[0] ? entry.talker_alias : entry.text;
        if (entry.timeslot == LAST_HEARD_TS_APRS) {
            name = entry.text; // the callsign; its "talker alias" is the station's comment
        }
        if (name[0]) {
            snprintf(m->name, sizeof(m->name), "%.13s", name);
        } else {
            snprintf(m->name, sizeof(m->name), "%lu", (unsigned long)entry.id);
        }
        { // the contact's name instead: "#07" by its colleague number, a DMR station by its ID
            uint32_t id = (name[0] == '#') ? (uint32_t)atoi(name + 1) : entry.id;
            char who[14];

            if (dtmf_position_contact_name(id, who)) {
                strcpy(m->name, who);
            }
        }
        position_range(latitude, longitude, entry.latitude_e5, entry.longitude_e5, &m->metres, &m->bearing);
        m->age_s = (now - entry.time_ms) / 1000u;
        count++;
    }
    // the same station stays selected when the list reorders
    for (int i = 0; i < count; i++) {
        if (strcmp(mates[i].name, selected_name) == 0) {
            selected = i;
        }
    }
    if (selected >= count) {
        selected = 0;
    }
    if (count > 0) {
        strcpy(selected_name, mates[selected].name);
    }
}

static bool channel_is_fm(void)
{
    codeplug_channel_t active;

    return radio_get_channel(&active) && (active.mode == CODEPLUG_MODE_FM);
}

static void send_now(void)
{
    sent_ms = systime_get_ms();
    send_failed = !(channel_is_fm() && dtmf_position_send(extra_options_dtmf_sender_id()));
}

static void enter(void *arg)
{
    (void)arg;
    // back after a while: the automatic sending does not come on by itself
    if ((systime_get_ms() - left_ms) > 30000u) {
        auto_step = 0;
    }
    collect();
    ui_timer_start(REFRESH_MS);
}

static void leave(void)
{
    left_ms = systime_get_ms();
}

static bool handle(const ui_event_t *ev)
{
    if (ev->type == UI_EVENT_TIMER) {
        ui_timer_start(REFRESH_MS);
        collect();
        if ((auto_step != 0) && gps.fix && !radio_has_carrier() &&
            ((systime_get_ms() - sent_ms) >= (auto_minutes[auto_step] * 60000u))) {
            send_now();
        }
        return true;
    }
    if (ev->type == UI_EVENT_DATA) {
        collect();
        return true;
    }
    if (ev->type == UI_EVENT_KEY_PRESS) {
        switch (ev->key) {
        case UI_KEY_UP:
        case UI_KEY_DOWN:
            if (count > 0) {
                selected = (selected + ((ev->key == UI_KEY_DOWN) ? 1 : count - 1)) % count;
                strcpy(selected_name, mates[selected].name);
            }
            return true;
        case UI_KEY_LEFT:
        case UI_KEY_RIGHT: {
            int steps = (int)(sizeof(zooms) / sizeof(zooms[0]));

            zoom_step = (uint8_t)((zoom_step + ((ev->key == UI_KEY_RIGHT) ? 1 : steps - 1)) % steps);
            return true;
        }
        case UI_KEY_GREEN:
            send_now();
            return true;
        case UI_KEY_HASH:
            auto_step = (uint8_t)((auto_step + 1u) % (sizeof(auto_minutes) / sizeof(auto_minutes[0])));
            sent_ms = systime_get_ms(); // the first one after a whole interval, not on the key
            return true;
        case UI_KEY_STAR:
            settings.bitfield_options ^= SETTINGS_BIT_DTMF_POSITION;
            settings_changed();
            settings_save_if_changed();
            return true;
        case UI_KEY_RED:
            auto_step = 0;
            break;
        default:
            break;
        }
    }
    list_handle_back(ev);
    return false;
}

static void at(int degrees, int radius, int32_t *x, int32_t *y)
{
    double a = (double)degrees * RAD;

    *x = CX + (int32_t)lround(sin(a) * radius);
    *y = CY - (int32_t)lround(cos(a) * radius);
}

// the distance at the rim: the first step that holds the farthest mate
static uint32_t scale_metres(void)
{
    static const uint32_t steps[] = {100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000};
    uint32_t farthest = 0;

    for (int i = 0; i < count; i++) {
        farthest = MAX(farthest, mates[i].metres);
    }
    for (unsigned i = 0; i < (sizeof(steps) / sizeof(steps[0])); i++) {
        if (farthest <= steps[i]) {
            return steps[i];
        }
    }
    return farthest;
}

// the first letters of the name beside its dot, on the side with room
static void dot_label(int32_t x, int32_t y, const char *name, bool chosen)
{
    char label[8];
    bool left = x > (FB_WIDTH - 62);

    snprintf(label, sizeof(label), "%.7s", name);
    draw_text(x + (left ? -10 : 10), y - 7, label, &font_roboto12_bold, left ? FONT_ALIGN_RIGHT : FONT_ALIGN_LEFT,
              chosen ? THEME_COLOUR_WARNING : THEME_COLOUR_TEXT);
}

static void draw_radar(uint32_t scale, int turn)
{
    const char *symbols = text(TEXT_SYMBOLS);
    char north[2] = {symbols[0], 0};
    char number[2] = {0, 0};
    int32_t x, y;

    draw_ring(CX, CY, 4 * R, 4 * 2, THEME_COLOUR_TEXT_DIM);
    draw_ring(CX, CY, 4 * (R / 2), 4, THEME_COLOUR_TEXT_DIM);
    at(-turn, R + 9, &x, &y);
    draw_text(x, y - 7, north, &font_roboto12_bold, FONT_ALIGN_CENTER, THEME_COLOUR_ACCENT);
    draw_fill_circle(CX, CY, 4 * 4, THEME_COLOUR_TEXT); // us
    // the selected one last, so it is on top
    for (int k = 1; k <= count; k++) {
        int i = (selected + k) % count;
        int radius = (int)(((uint64_t)mates[i].metres * (R - 8)) / scale);
        bool chosen = (i == selected);

        at((int)mates[i].bearing - turn, MIN(radius, R - 8), &x, &y);
        if (chosen) {
            int steps = 1 + radius / 3;

            for (int s = 0; s < steps; s++) { // the way to it
                draw_fill_rect(CX + (((x - CX) * s) / steps), CY + (((y - CY) * s) / steps), 2, 2,
                               THEME_COLOUR_WARNING);
            }
        }
        draw_fill_circle(x, y, 4 * 8, chosen ? THEME_COLOUR_WARNING : THEME_COLOUR_RX);
        number[0] = (char)('1' + i);
        draw_text(x, y - 8, number, &font_roboto12_bold, FONT_ALIGN_CENTER, THEME_COLOUR_BACKGROUND);
        dot_label(x, y, mates[i].name, chosen);
    }
}

// the map with the mates on it; those outside are shown on its edge
static void draw_map(uint32_t radius, int turn)
{
    const int x = WIDGET_SAFE, y = 46, w = FB_WIDTH - (2 * WIDGET_SAFE), h = 168;
    const int32_t cx = x + w / 2, cy = y + h / 2;
    char number[2] = {0, 0};

    map_view_draw(own_latitude, own_longitude, radius, turn, x, y, w, h);
    map_view_track(own_latitude, own_longitude, radius, turn, x, y, w, h);
    for (int k = 1; k <= count; k++) {
        int i = (selected + k) % count;
        double a = (double)((int)mates[i].bearing - turn) * RAD;
        double p = (double)mates[i].metres * (double)(w / 2) / (double)radius;
        double dx = sin(a) * p, dy = -cos(a) * p;
        double fit = 1.0;
        bool chosen = (i == selected);
        int32_t px, py;

        if (fabs(dx) > (w / 2) - 9) {
            fit = ((w / 2) - 9) / fabs(dx);
        }
        if ((fabs(dy) * fit) > (h / 2) - 9) {
            fit = ((h / 2) - 9) / fabs(dy);
        }
        px = cx + (int32_t)(dx * fit);
        py = cy + (int32_t)(dy * fit);
        if (chosen) {
            draw_line(cx, cy, px, py, THEME_COLOUR_WARNING, true);
        }
        draw_fill_circle(px, py, 4 * 8, chosen ? THEME_COLOUR_WARNING : THEME_COLOUR_RX);
        number[0] = (char)('1' + i);
        draw_text(px, py - 8, number, &font_roboto12_bold, FONT_ALIGN_CENTER, THEME_COLOUR_BACKGROUND);
        dot_label(px, py, mates[i].name, chosen);
    }
    draw_fill_circle(cx, cy, 4 * 5, THEME_COLOUR_TX); // us
}

static const char *relative(int bearing)
{
    int r = ((bearing - heading) + 360 + 45) % 360;
    static const text_id_t where[4] = {TEXT_TEAM_AHEAD, TEXT_TEAM_RIGHT, TEXT_TEAM_BEHIND, TEXT_TEAM_LEFT};

    return text(where[r / 90]);
}

static void draw(void)
{
    bars_status_t bar = {0};
    char buffer[64];
    char distance[16];
    uint32_t scale = zoom_step ? zooms[zoom_step] : scale_metres();
    int turn = (heading < 0) ? 0 : heading;
    bool listening = dtmf_position_listen_enabled();

    if (has_map && !zoom_step) { // the automatic zoom on a map: never closer than 300 m, nor wider than 5 km
        scale = (scale < 300u) ? 300u : MIN(scale, 5000u);
    }

    bar.state = (gps.fix ? BARS_RECEIVING : BARS_IDLE);
    bar.item1 = "GPS";
    bar.item1_bold = true;
    bar.item2 = (gps.fix ? (gps.fix_3d ? "3D" : "2D") : text(TEXT_UI_NO_FIX));
    bars_draw_status(&bar);
    position_format_metres(distance, sizeof(distance), scale, false);
    header_line_draw(HEADER_LINE_Y, text(TEXT_TEAM), distance);

    if (has_map) {
        draw_map(scale, turn);
    } else {
        draw_radar(scale, turn);
    }

    if ((count > 0) && has_map) {
        const mate_t *m = &mates[selected];

        position_format_metres(distance, sizeof(distance), m->metres, false);
        snprintf(buffer, sizeof(buffer), "%d %s  %s %s", selected + 1, m->name, distance,
                 compass_direction(m->bearing));
        draw_text(CX, 217, buffer, &font_roboto17, FONT_ALIGN_CENTER, THEME_COLOUR_WARNING);
        if (heading >= 0) {
            draw_text(CX, 236, relative(m->bearing), &font_roboto17, FONT_ALIGN_CENTER, THEME_COLOUR_RX);
        }
        if (m->age_s < 60u) {
            snprintf(buffer, sizeof(buffer), text(TEXT_TEAM_AGO_FMT), (unsigned)m->age_s, "s");
        } else {
            snprintf(buffer, sizeof(buffer), text(TEXT_TEAM_AGO_FMT), (unsigned)(m->age_s / 60u), "min");
        }
        draw_text(CX, 254, buffer, &font_roboto14, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT_SECOND);
    } else if (count > 0) {
        const mate_t *m = &mates[selected];

        position_format_metres(distance, sizeof(distance), m->metres, false);
        snprintf(buffer, sizeof(buffer), "%d  %s", selected + 1, m->name);
        draw_text(CX, 190, buffer, &font_roboto17, FONT_ALIGN_CENTER, THEME_COLOUR_WARNING);
        snprintf(buffer, sizeof(buffer), "%s %s", distance, compass_direction(m->bearing));
        draw_text(CX, 208, buffer, &font_roboto20, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT);
        if (heading >= 0) {
            draw_text(CX, 232, relative(m->bearing), &font_roboto17, FONT_ALIGN_CENTER, THEME_COLOUR_RX);
        }
        if (m->age_s < 60u) {
            snprintf(buffer, sizeof(buffer), text(TEXT_TEAM_AGO_FMT), (unsigned)m->age_s, "s");
        } else {
            snprintf(buffer, sizeof(buffer), text(TEXT_TEAM_AGO_FMT), (unsigned)(m->age_s / 60u), "min");
        }
        draw_text(CX, 252, buffer, &font_roboto14, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT_SECOND);
    } else {
        draw_text(CX, has_map ? 228 : 204, text(own_known ? TEXT_TEAM_NOBODY : TEXT_UI_NO_FIX), &font_roboto17, FONT_ALIGN_CENTER,
                  THEME_COLOUR_TEXT_SECOND);
    }

    if (send_failed) {
        draw_text(CX, 270, text(TEXT_TEAM_NOT_SENT), &font_roboto14, FONT_ALIGN_CENTER, THEME_COLOUR_WARNING);
    } else if (!listening) {
        draw_text(CX, 270, text(TEXT_TEAM_LISTEN_OFF), &font_roboto14, FONT_ALIGN_CENTER, THEME_COLOUR_WARNING);
    } else {
        char every[12];

        if (auto_step == 0) {
            snprintf(every, sizeof(every), "%s", text(TEXT_OFF));
        } else {
            snprintf(every, sizeof(every), "%u min", (unsigned)auto_minutes[auto_step]);
        }
        snprintf(buffer, sizeof(buffer), text(TEXT_TEAM_AUTO_FMT), every, (unsigned)extra_options_dtmf_sender_id());
        draw_text(CX, 270, buffer, &font_roboto14, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT_DIM);
    }
    bars_draw_keys(text(TEXT_TEAM_SEND), text(TEXT_UI_BACK));
}

const ui_screen_t team_screen = {
    .enter = enter,
    .leave = leave,
    .handle = handle,
    .draw = draw,
};
