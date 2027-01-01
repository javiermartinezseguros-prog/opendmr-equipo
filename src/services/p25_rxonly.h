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

// OWN, not upstream's: P25 talk groups and unit IDs the user marked receive only (Pablo: "los TG y los ID que me
// saltan"), from a heard call's qso_panel.c / last_heard.c, kept so tx_target.c refuses to transmit to them (a
// lockout, the opposite sense of p25_lockouts.h: that one mutes a talk group's receive; this one blocks its
// transmit). Unlike p25_lockouts.h, one list only, always saved (custom_data CUSTOM_DATA_TYPE_P25_RX_ONLY):
// nothing asked for a session-only one, and it would cost RAM this firmware doesn't have to spare
#ifndef DM32_P25_RXONLY_H
#define DM32_P25_RXONLY_H

#include <stdbool.h>
#include <stdint.h>

#define P25_RXONLY_MAX 8 // OWN: kept small; RX_CAPTURE=1's build (check-configs) has very little RAM to spare

typedef struct {
    bool is_unit;    // false: a talk group (tgid, 16 bits); true: a unit ID (24 bits)
    uint32_t value;
} p25_rxonly_entry_t;

void p25_rxonly_load(void); // at power on: the saved ones
bool p25_rxonly_has(bool is_unit, uint32_t value);
bool p25_rxonly_add(bool is_unit, uint32_t value); // false: full, or a write failed
int p25_rxonly_count(void);
bool p25_rxonly_get(int index, p25_rxonly_entry_t *out); // false: index out of range
bool p25_rxonly_remove(int index);                       // false: a write failed
bool p25_rxonly_clear(void);                              // false: a write failed

#endif
