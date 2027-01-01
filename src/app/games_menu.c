/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 *
 * "Games": one item per game this build has. This file is only compiled when JUEGOS=1 (src/Makefile); each item is
 * only in the list when that game's own flag is 1, so a build with some games off just shows a shorter list.
 */

#include <stddef.h>
#include "games_menu.h"
#include "text.h"
#include "icons.h"
#ifndef OPENDMR_SIN_SNAKE
#include "snake_screen.h"
#endif
#ifndef OPENDMR_SIN_PACMAN
#include "pacman_screen.h"
#endif
#ifndef OPENDMR_SIN_TETRIS
#include "tetris_screen.h"
#endif

static const ui_item_t games_items[] = {
#ifndef OPENDMR_SIN_SNAKE
    {TEXT_SNAKE, ICONS_GAMES, UI_ITEM_SCREEN, &snake_screen, NULL},
#endif
#ifndef OPENDMR_SIN_PACMAN
    {TEXT_PACMAN, ICONS_GAMES, UI_ITEM_SCREEN, &pacman_screen, NULL},
#endif
#ifndef OPENDMR_SIN_TETRIS
    {TEXT_TETRIS, ICONS_GAMES, UI_ITEM_SCREEN, &tetris_screen, NULL},
#endif
};

const ui_list_t games_menu = {
    .title = TEXT_GAMES,
    .items = games_items,
    .count = sizeof(games_items) / sizeof(games_items[0]),
};
