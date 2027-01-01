/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 */

#ifndef DM32_TETRIS_SCREEN_H
#define DM32_TETRIS_SCREEN_H

#include "ui.h"

// "Tetris": the classic falling-block game, in the games menu (src/Makefile TETRIS=1, inside JUEGOS=1). The 7
// pieces and their rotations, a next-piece preview and a ghost (shadow) piece; no wall kicks, a rotation that
// would collide is just rejected.
extern const ui_screen_t tetris_screen;

#endif
