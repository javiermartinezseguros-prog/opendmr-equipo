/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 *
 * Screen: band + subtone finder (the author's request: a button to find what frequency and CTCSS/DCS tone another
 * radio is transmitting with, then save it). See freq_scan_screen.c for how.
 *
 * DRAFT: written without a compiler; the first build has to be checked (see ../../NOTAS-PROPIAS.md).
 */

#ifndef DM32_FREQ_SCAN_SCREEN_H
#define DM32_FREQ_SCAN_SCREEN_H

#include "ui.h"

extern const ui_screen_t freq_scan_screen;

#endif
