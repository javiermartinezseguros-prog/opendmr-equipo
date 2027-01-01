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
 * OWN: unlike p25_lockouts.c, one list only, always saved: nothing here asked for a "for now" (session only) one,
 * and RAM is tight (ckcpu.ld's RX_CAPTURE build leaves well under one list's worth of margin already)
 */

#include <string.h>
#include "FreeRTOS.h"
#include "task.h"
#include "custom_data.h"
#include "p25_rxonly.h"

#define FLAG_UNIT 0x80000000u // OWN: packed into the entry's own uint32_t, not a separate bool: half the RAM

typedef struct {
    uint32_t count;
    uint32_t entry[P25_RXONLY_MAX]; // pack()ed, stored as it is
} list_t;

static list_t list;

static uint32_t pack(bool is_unit, uint32_t value)
{
    return (value & ~FLAG_UNIT) | (is_unit ? FLAG_UNIT : 0);
}

static int find(bool is_unit, uint32_t value)
{
    uint32_t want = pack(is_unit, value);

    for (uint32_t i = 0; i < list.count; i++) {
        if (list.entry[i] == want) {
            return (int)i;
        }
    }
    return -1;
}

static bool save(void)
{
    return custom_data_write(CUSTOM_DATA_TYPE_P25_RX_ONLY, (const uint8_t *)&list, sizeof(list));
}

void p25_rxonly_load(void)
{
    uint32_t length = 0;

    memset(&list, 0, sizeof(list));
    if (!custom_data_find(CUSTOM_DATA_TYPE_P25_RX_ONLY, &length) || (length != sizeof(list)) ||
        !custom_data_read(CUSTOM_DATA_TYPE_P25_RX_ONLY, (uint8_t *)&list, sizeof(list)) ||
        (list.count > P25_RXONLY_MAX)) {
        memset(&list, 0, sizeof(list)); // none saved, or not readable: none
    }
}

bool p25_rxonly_has(bool is_unit, uint32_t value)
{
    bool has;

    taskENTER_CRITICAL();
    has = find(is_unit, value) >= 0;
    taskEXIT_CRITICAL();
    return has;
}

bool p25_rxonly_add(bool is_unit, uint32_t value)
{
    if (find(is_unit, value) >= 0) {
        return true;
    }
    if (list.count >= P25_RXONLY_MAX) {
        return false;
    }
    taskENTER_CRITICAL();
    list.entry[list.count++] = pack(is_unit, value);
    taskEXIT_CRITICAL();
    if (!save()) {
        taskENTER_CRITICAL();
        list.count--;
        taskEXIT_CRITICAL();
        return false;
    }
    return true;
}

int p25_rxonly_count(void)
{
    return (int)list.count;
}

bool p25_rxonly_get(int index, p25_rxonly_entry_t *out)
{
    if ((index < 0) || ((uint32_t)index >= list.count)) {
        return false;
    }
    out->is_unit = (list.entry[index] & FLAG_UNIT) != 0;
    out->value = list.entry[index] & ~FLAG_UNIT;
    return true;
}

bool p25_rxonly_remove(int index)
{
    list_t before = list;

    if ((index < 0) || ((uint32_t)index >= list.count)) {
        return true;
    }
    taskENTER_CRITICAL();
    memmove(&list.entry[index], &list.entry[index + 1], (list.count - (uint32_t)index - 1) * sizeof(list.entry[0]));
    list.entry[--list.count] = 0;
    taskEXIT_CRITICAL();
    if (!save()) {
        taskENTER_CRITICAL();
        list = before;
        taskEXIT_CRITICAL();
        return false;
    }
    return true;
}

bool p25_rxonly_clear(void)
{
    list_t before = list;

    taskENTER_CRITICAL();
    memset(&list, 0, sizeof(list));
    taskEXIT_CRITICAL();
    if (!save()) {
        taskENTER_CRITICAL();
        list = before;
        taskEXIT_CRITICAL();
        return false;
    }
    return true;
}
