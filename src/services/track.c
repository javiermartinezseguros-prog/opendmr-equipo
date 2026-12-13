/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 *
 * The route walked. Records of 8 bytes (latitude, longitude, 1/100000 degree) appended to erased flash, no sector
 * rewritten while recording; all 0xFF: the end. A new stretch (after power on, a stop or a jump) is marked with a
 * TRACK_BREAK record.
 */

#include <string.h>
#include "extra_options.h"
#include "flash.h"
#include "gps.h"
#include "position.h"
#include "systime.h"
#include "track.h"

#define RECORD     8u
#define RECORDS    (TRACK_FLASH_SIZE / RECORD)
#define PERIOD_MS  5000u
#define STEP_M     15u  // moving: a point every so far
#define STILL_M    40u  // standing: GPS noise wanders, only a clear move counts
#define JUMP_M     500u // farther than this from the last point: a new stretch
#define SECTOR     0x1000u

static bool loaded;
static uint32_t count;
static uint32_t metres;
static bool have_last;
static int32_t last_lat, last_lon;
static uint32_t tick_ms;
static gps_data_t gps; // about 210 bytes: not on the input task's stack

bool track_get(uint32_t i, int32_t *latitude_e5, int32_t *longitude_e5)
{
    int32_t record[2];

    if ((i >= RECORDS) || !flash_read_raw(TRACK_FLASH_ADDRESS + i * RECORD, (uint8_t *)record, sizeof(record)) ||
        (record[0] == -1)) {
        return false;
    }
    *latitude_e5 = record[0];
    *longitude_e5 = record[1];
    return true;
}

// the records already there: how many and how long
static void load(void)
{
    int32_t lat, lon, previous_lat = 0, previous_lon = 0;
    bool previous = false;

    if (loaded) {
        return;
    }
    count = 0;
    metres = 0;
    while (track_get(count, &lat, &lon)) {
        if (lat == TRACK_BREAK) {
            previous = false;
        } else {
            if (previous) {
                uint32_t m;
                uint16_t bearing;

                position_range(previous_lat, previous_lon, lat, lon, &m, &bearing);
                metres += m;
            }
            previous_lat = lat;
            previous_lon = lon;
            previous = true;
        }
        count++;
    }
    loaded = true;
}

static void append(int32_t latitude, int32_t longitude)
{
    int32_t record[2] = {latitude, longitude};

    if ((count < RECORDS) &&
        flash_program_raw(TRACK_FLASH_ADDRESS + count * RECORD, (const uint8_t *)record, sizeof(record))) {
        count++;
    }
}

bool track_recording(void)
{
    return extra_option(EXTRA_OPTION_TRACK);
}

void track_record(bool on)
{
    extra_option_set(EXTRA_OPTION_TRACK, on);
    have_last = false; // the next point starts a stretch
}

void track_erase(void)
{
    for (uint32_t at = 0; at < TRACK_FLASH_SIZE; at += SECTOR) {
        (void)flash_erase_sector_raw(TRACK_FLASH_ADDRESS + at);
    }
    count = 0;
    metres = 0;
    have_last = false;
    loaded = true;
}

uint32_t track_points(void)
{
    load();
    return count;
}

uint32_t track_metres(void)
{
    load();
    return metres;
}

bool track_full(void)
{
    load();
    return count >= RECORDS;
}

void track_tick(void)
{
    uint32_t now = systime_get_ms();
    uint32_t m = 0;
    uint16_t bearing;
    int32_t lat, lon;

    if ((now - tick_ms) < PERIOD_MS) {
        return;
    }
    tick_ms = now;
    if (!track_recording()) {
        return;
    }
    gps_read(&gps);
    if (!gps.fix || !gps.has_position) {
        return;
    }
    load();
    lat = gps.latitude * 10;
    lon = gps.longitude * 10;
    if (have_last) {
        position_range(last_lat, last_lon, lat, lon, &m, &bearing);
        if (m < ((gps.has_speed && (gps.speed_ckn >= 150u)) ? STEP_M : STILL_M)) {
            return;
        }
    }
    if ((!have_last || (m > JUMP_M)) && (count > 0)) {
        append(TRACK_BREAK, 0);
    } else if (have_last) {
        metres += m;
    }
    append(lat, lon);
    last_lat = lat;
    last_lon = lon;
    have_last = true;
}
