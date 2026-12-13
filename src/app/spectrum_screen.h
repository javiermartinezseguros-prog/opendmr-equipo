/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 */

#ifndef DM32_SPECTRUM_SCREEN_H
#define DM32_SPECTRUM_SCREEN_H

#include "ui.h"

// "Spectrum": a band scope made by stepping the receiver over the frequencies around the one it was on and drawing the
// signal strength of each (the radio listens to one frequency at a time: it is not an SDR). Receive only.
extern const ui_screen_t spectrum_screen;

#endif
