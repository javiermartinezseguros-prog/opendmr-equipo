/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 */

#ifndef DM32_COMPASS_SCREEN_H
#define DM32_COMPASS_SCREEN_H

#include "ui.h"

// "Compass": the heading from the GPS course (the radio has no magnetic sensor: it only knows it while moving) and
// the way back to a marked point.
extern const ui_screen_t compass_screen;
const char *compass_direction(int degrees); // "N" .. "NW" with the language's letters

#endif
