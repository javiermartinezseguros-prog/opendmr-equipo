/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 */

#ifndef DM32_SEEK_SCREEN_H
#define DM32_SEEK_SCREEN_H

#include "ui.h"

// "Signal search": where a transmission on the channel in use comes from, by its strength: beeps faster as it rises,
// the last half minute, the peak and the GPS place of the peak.
extern const ui_screen_t seek_screen;

#endif
