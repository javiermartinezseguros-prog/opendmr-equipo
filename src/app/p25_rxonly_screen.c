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
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDER AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES,
 * INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
 * SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY,
 * WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

/*
 * OWN: the P25 "Rx only" list (p25_rxonly.h, lockouts.c's pick list pattern). Every saved entry is a row, picked to
 * remove it; a last row adds the call now active instead (its talk group, or the other unit's ID on a unit to unit
 * call) -- no number entry needed for what "comes up" while listening, only for CPS-side bulk editing.
 */

#include <stdio.h>
#include "p25_rxonly_screen.h"
#include "p25_rxonly.h"
#include "p25_radio.h"
#include "text.h"
#include "ui.h"
#include "sound.h"

static int count(void)
{
    return p25_rxonly_count() + 1; // and "add what I'm hearing"
}

static void name(int index, char *buffer, size_t size)
{
    p25_rxonly_entry_t e;

    if (p25_rxonly_get(index, &e)) {
        snprintf(buffer, size, e.is_unit ? "ID %lu" : "TG %lu", (unsigned long)e.value);
    } else {
        snprintf(buffer, size, "%s", text(TEXT_P25_RXONLY_ADD_NOW));
    }
}

// What the add row would add right now: false, nothing active to add
static bool active_entry(bool *is_unit, uint32_t *value)
{
    p25_call_t c;

    if (!p25_radio_call(&c) || !c.active) {
        return false;
    }
    if (c.lco == 3) { // unit to unit
        if ((c.dst == 0) || (c.dst == P25_UNIT_ALL)) {
            return false;
        }
        *is_unit = true;
        *value = c.dst;
    } else { // group call
        if (c.tgid == 0) {
            return false;
        }
        *is_unit = false;
        *value = c.tgid;
    }
    return true;
}

static void value(int index, char *buffer, size_t size)
{
    bool is_unit;
    uint32_t v;

    buffer[0] = '\0';
    if ((index >= p25_rxonly_count()) && active_entry(&is_unit, &v)) {
        snprintf(buffer, size, is_unit ? "ID %lu" : "TG %lu", (unsigned long)v);
    }
}

static void pick(int index)
{
    bool is_unit;
    uint32_t v;
    bool done;

    if (index < p25_rxonly_count()) {
        done = p25_rxonly_remove(index);
        ui_key_beep(done ? SOUND_KEY : SOUND_ERROR);
    } else if (active_entry(&is_unit, &v)) {
        done = p25_rxonly_add(is_unit, v);
        ui_key_beep(done ? SOUND_ACK : SOUND_ERROR); // false: the list is full (P25_RXONLY_MAX)
    } else {
        ui_key_beep(SOUND_ERROR); // no call active: nothing to add
        return;
    }
    ui_redraw(); // the list stays, a row more or less
}

const ui_pick_list_t p25_rxonly_list = {
    .title = TEXT_P25_RXONLY_LIST,
    .icon = ICONS_COUNT,
    .count = count,
    .name = name,
    .value = value,
    .pick = pick,
    .action = 0, // "Select": removes an entry, or adds the one now active, row depending
};
