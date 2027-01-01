/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 */

#ifndef DM32_PACMAN_SCREEN_H
#define DM32_PACMAN_SCREEN_H

#include "ui.h"

// "Pac-Man": the classic chase game, in the games menu (src/Makefile PACMAN=1, inside JUEGOS=1). Our own maze (not
// the original arcade one): a comb pattern with bypass lanes, so there is more than one way around for the ghosts
// to fail to catch you.
extern const ui_screen_t pacman_screen;

#endif
