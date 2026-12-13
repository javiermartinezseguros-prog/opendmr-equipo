/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 */

#ifndef DM32_DIAG_SCREEN_H
#define DM32_DIAG_SCREEN_H

#include "ui.h"

// "Channel diagnosis": what the receiver sees on the channel it is on (every mode: analog FM/AM/SSB, DMR, P25,
// NXDN; M17/YSF/D-STAR with a basic signal-only check) and one line saying why it stays silent, with a fix (SK1)
// for the two or three cases where the radio can tell exactly what to change. Read only otherwise: changes nothing.
extern const ui_screen_t diag_screen;

#endif
