/*
 * OpenDMR, screen: the APRS callsign (aprs_path.c block): the base callsign the APRS frames use, edited here instead
 * of the radio name in the CPS. Empty (or the radio name's start when none is set): follows the CPS's radio name.
 */

#include <string.h>
#include "widgets.h"
#include "list_screen.h"
#include "text_entry.h"
#include "codeplug.h"
#include "aprs_path.h"
#include "aprs_callsign.h"

static char callsign[APRS_CALL_BASE_MAX + 1];
static text_entry_t entry;

static void from_cps(void)
{
    char name[16];
    size_t n = 0;

    codeplug_get_radio_name(name);
    while ((n < APRS_CALL_BASE_MAX) && (name[n] != 0) && ((uint8_t)name[n] != 0xFF) && (name[n] != ' ')) {
        callsign[n] = name[n];
        n++;
    }
    callsign[n] = 0;
}

static void enter(void *arg)
{
    (void)arg;
    if (!aprs_path_callsign(callsign, sizeof(callsign))) {
        from_cps();
    }
    text_entry_start(&entry, callsign, APRS_CALL_BASE_MAX, false);
}

static void leave(void)
{
    ui_timer_stop();
}

static bool handle(const ui_event_t *ev)
{
    // Short RED: delete the character before the cursor while there is text (as the YSF search), else back
    if ((ev->type == UI_EVENT_KEY_RELEASE) && (ev->key == UI_KEY_RED) && !ev->long_press && (callsign[0] != 0)) {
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
        aprs_path_set_callsign(callsign); // sanitized upper case; empty: follow the CPS radio name
        ui_pop();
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
        .value = callsign,
        .selected = true,
        .cursor = text_entry_cursor(&entry, 0),
    };

    bars_draw_title(text(TEXT_APRS_CALL), NULL);
    list_view_draw_row_shown(0, &row);
    for (int r = 1; r < list_view_rows_shown(); r++) {
        list_view_row_t empty = {.icon = ICONS_COUNT, .name = ""};

        list_view_draw_row_shown(r, &empty);
    }
    bars_draw_keys(text(TEXT_UI_OK), text((callsign[0] != 0) ? TEXT_UI_DELETE : TEXT_UI_BACK));
}

const ui_screen_t aprs_callsign_screen = {
    .enter = enter,
    .leave = leave,
    .handle = handle,
    .draw = draw,
};
