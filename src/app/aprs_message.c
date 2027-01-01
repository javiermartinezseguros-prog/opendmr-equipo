/*
 * Copyright (C) 2026 Junqiang Shi, VA3BPF / BG8AM
 *
 * Redistribution and use in source and binary forms, with or without modification, are permitted provided that the
 * following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following
 *    disclaimer.
 *
 * 2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the
 *    following disclaimer in the documentation and/or other materials provided with the distribution.
 *
 * 3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote
 *    products derived from this software without specific prior written permission.
 *
 * 4. Use of this source code or binary releases for commercial purposes is strictly forbidden without the written
 *    permission of the copyright holder. This includes, without limitation, incorporation in a commercial product or
 *    incorporation into a product or project which allows commercial use.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDER AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES,
 * INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
 * SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY,
 * WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
/*
 * OpenDMR, screen: the APRS station message (aprs_path.c block): the comment the beacon sends after the position,
 * edited here instead of the CPS configuration's. When none is set on the radio it starts from the configuration's
 * comment of the channel the radio is on; OK saves it (empty: back to the configuration's), the right key goes back
 * unchanged.
 */

#include <string.h>
#include "widgets.h"
#include "list_screen.h"
#include "text_entry.h"
#include "codeplug.h"
#include "radio.h"
#include "aprs_path.h"
#include "aprs_message.h"

#define MESSAGE_MAX APRS_STATION_MESSAGE_MAX

static char message[MESSAGE_MAX + 1];
static text_entry_t entry;

// The configuration's comment (0xFF padded) of the channel the radio is on, into message
static void from_configuration(void)
{
    codeplug_channel_t channel;
    codeplug_aprs_config_t config;
    size_t n = 0;

    message[0] = 0;
    if (radio_get_channel(&channel) && (channel.aprs_config_index != 0) &&
        codeplug_get_aprs_config(channel.aprs_config_index, &config)) {
        while ((n < MESSAGE_MAX) && (n < sizeof(config.comment)) && ((uint8_t)config.comment[n] != 0xFF) &&
               (config.comment[n] != 0)) {
            message[n] = config.comment[n];
            n++;
        }
        message[n] = 0;
    }
}

static void enter(void *arg)
{
    (void)arg;
    if (!aprs_path_station_message(message, sizeof(message))) {
        from_configuration(); // the CPS comment as a start (editing it makes it the station's message)
    }
    text_entry_start(&entry, message, MESSAGE_MAX, false);
}

static void leave(void)
{
    ui_timer_stop();
}

static bool handle(const ui_event_t *ev)
{
    // Short RED: delete the character before the cursor while there is text (as the YSF search), else back
    if ((ev->type == UI_EVENT_KEY_RELEASE) && (ev->key == UI_KEY_RED) && !ev->long_press && (message[0] != 0)) {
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
        aprs_path_set_station_message(message); // empty: follow the configuration again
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
        .value = message,
        .selected = true,
        .cursor = text_entry_cursor(&entry, 0),
    };

    bars_draw_title(text(TEXT_APRS_MESSAGE), NULL);
    list_view_draw_row(0, &row);
    for (int r = 1; r < LIST_VIEW_ROWS; r++) {
        list_view_row_t empty = {.icon = ICONS_COUNT, .name = ""};

        list_view_draw_row(r, &empty);
    }
    bars_draw_keys(text(TEXT_UI_OK), text((message[0] != 0) ? TEXT_UI_DELETE : TEXT_UI_BACK));
}

const ui_screen_t aprs_message_screen = {
    .enter = enter,
    .leave = leave,
    .handle = handle,
    .draw = draw,
};
