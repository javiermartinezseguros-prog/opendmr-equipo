// OWN: see channel_name_entry.c
#ifndef DM32_CHANNEL_NAME_ENTRY_H
#define DM32_CHANNEL_NAME_ENTRY_H

#include <stdbool.h>
#include "ui.h"
#include "codeplug.h"

// A new channel about to be written (channel_actions.c vfo_to_new_channel()), with its default name ready to
// edit: GREEN writes it (with whatever name is left, the default if emptied) and goes back to the VFO; RED while
// empty cancels, nothing written. zone < 0: not added to a zone (in_all_channels()).
void channel_name_entry_open(const codeplug_channel_t *pending, int zone);
extern const ui_screen_t channel_name_entry_screen;

#endif
