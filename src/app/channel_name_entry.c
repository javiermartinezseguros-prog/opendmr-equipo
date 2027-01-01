// OWN: naming a new channel from the VFO ("New channel?" in channel_actions.c vfo_to_new_channel(), or the
// KEYMAP_VFO_TO_NEW_CHANNEL shortcut), instead of always "New channel N". Modelled on aprs_callsign.c.

#include <string.h>
#include "util.h"
#include "widgets.h"
#include "text.h"
#include "list_screen.h"
#include "text_entry.h"
#include "codeplug.h"
#include "channel_screen.h"
#include "vfo_screen.h"
#include "sound.h"
#include "channel_name_entry.h"

static codeplug_channel_t pending;
static int pending_zone; // < 0: not added to a zone
static char name[CODEPLUG_NAME_LENGTH + 1], default_name[CODEPLUG_NAME_LENGTH + 1];
static text_entry_t entry;

void channel_name_entry_open(const codeplug_channel_t *pending_in, int zone)
{
    pending = *pending_in;
    pending_zone = zone;
    ui_push(&channel_name_entry_screen, NULL);
}

static void enter(void *arg)
{
    (void)arg;
    codeplug_name_to_string(pending.name, default_name, CODEPLUG_NAME_LENGTH);
    strcpy(name, default_name);
    text_entry_start(&entry, name, CODEPLUG_NAME_LENGTH, false);
}

static void leave(void)
{
    ui_timer_stop();
}

// Writes the channel (name[0], else the default it was offered), adds it to the zone and leaves the VFO, as
// vfo_to_new_channel() used to do straight away
static void write_and_leave(void)
{
    const char *chosen = (name[0] != 0) ? name : default_name;

    memset(pending.name, 0xFF, CODEPLUG_NAME_LENGTH);
    memcpy(pending.name, chosen, MIN(strlen(chosen), (size_t)CODEPLUG_NAME_LENGTH));

    int number = codeplug_write_new_channel(&pending);

    ui_pop();
    if (number > 0) {
        if (pending_zone >= 0) {
            if (codeplug_add_channel_to_zone(pending_zone, number)) {
                channel_screen_zone_changed();
            } else {
                ui_key_beep(SOUND_ERROR);
            }
        }
        vfo_screen_leave();
    }
}

static bool handle(const ui_event_t *ev)
{
    // Short RED: delete the character before the cursor while there is text (as the APRS callsign), else back,
    // cancelling: the channel this was for is never written
    if ((ev->type == UI_EVENT_KEY_RELEASE) && (ev->key == UI_KEY_RED) && !ev->long_press && (name[0] != 0)) {
        ui_event_t del = {.type = UI_EVENT_KEY_PRESS, .key = UI_KEY_LEFT, .modifiers = UI_MODIFIER_SK2};

        text_entry_commit(&entry);
        text_entry_handle(&entry, &del);
        return true;
    }
    if (text_entry_handle(&entry, ev)) {
        return true;
    }
    if ((ev->type == UI_EVENT_KEY_PRESS) && (ev->key == UI_KEY_GREEN) && !(ev->modifiers & UI_MODIFIER_SK2)) {
        text_entry_commit(&entry);
        write_and_leave();
        return false;
    }
    list_handle_back(ev);
    return false;
}

static void draw(void)
{
    list_view_row_t row = {
        .icon = ICONS_COUNT,
        .name = "",
        .value = name,
        .selected = true,
        .cursor = text_entry_cursor(&entry, 0),
    };

    bars_draw_title(text(TEXT_CHANNEL_NAME_PROMPT), NULL);
    list_view_draw_row_shown(0, &row);
    for (int r = 1; r < list_view_rows_shown(); r++) {
        list_view_row_t empty = {.icon = ICONS_COUNT, .name = ""};

        list_view_draw_row_shown(r, &empty);
    }
    bars_draw_keys(text(TEXT_UI_OK), text((name[0] != 0) ? TEXT_UI_DELETE : TEXT_UI_BACK));
}

const ui_screen_t channel_name_entry_screen = {
    .enter = enter,
    .leave = leave,
    .handle = handle,
    .draw = draw,
};
