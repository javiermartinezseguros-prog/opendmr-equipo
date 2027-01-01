/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 */

#ifndef DM32_GAMES_MENU_H
#define DM32_GAMES_MENU_H

#include "list_screen.h"

// "Games": the submenu listing the games this build has (each one's own flag, src/Makefile JUEGOS=1, SNAKE=1 ...).
extern const ui_list_t games_menu;

#endif
