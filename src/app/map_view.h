/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 */

#ifndef DM32_MAP_VIEW_H
#define DM32_MAP_VIEW_H

#include <stdbool.h>
#include <stdint.h>

// The maps the CPS "Mapas" page writes to the data flash (streets, water, rail, contour lines): the format is
// described there (mapas.js).
#define MAP_FLASH_ADDRESS 0x800000u // to
#define MAP_FLASH_END     0xC00000u // 4 MB (the zones up to TRACK_FLASH_ADDRESS, track.h)

// true: one of the stored zones holds that place (1/100000 degree)
bool map_view_has(int32_t latitude_e5, int32_t longitude_e5);
// The map around that place in the rectangle x .. x + w, y .. y + h: radius metres from the centre to the left and
// right edges, turn: the heading at the top (0: north up). Draws nothing when no zone holds the place.
void map_view_draw(int32_t latitude_e5, int32_t longitude_e5, uint32_t radius, int turn, int x, int y, int w, int h);
// The route walked (track.h), the same way, with or without a map
void map_view_track(int32_t latitude_e5, int32_t longitude_e5, uint32_t radius, int turn, int x, int y, int w, int h);

#endif
