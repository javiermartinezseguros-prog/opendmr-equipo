/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 */

#ifndef DM32_TRACK_H
#define DM32_TRACK_H

#include <stdbool.h>
#include <stdint.h>

// The route walked: GPS points appended to the data flash (kept at power off), the top 64 KB of the map area
// (map_view.h; the CPS "Mapas" page leaves it free).
#define TRACK_FLASH_ADDRESS 0xBF0000u
#define TRACK_FLASH_SIZE    0x10000u
#define TRACK_BREAK         0x7FFFFFFF // as a latitude: the next point starts a new stretch

void track_tick(void); // the input task: a point every few seconds while recording and moving
bool track_recording(void);
void track_record(bool on);
void track_erase(void);
uint32_t track_points(void);
uint32_t track_metres(void);
bool track_full(void);
// the i-th record (0 ..), latitude TRACK_BREAK: a gap; false: past the end
bool track_get(uint32_t i, int32_t *latitude_e5, int32_t *longitude_e5);

#endif
