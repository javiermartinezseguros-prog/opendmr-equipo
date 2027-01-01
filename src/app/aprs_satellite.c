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
 * OpenDMR, menu: the APRS satellite options (aprs_path.c): the ISS frequency (145.825 MHz classic VHF / 437.825 MHz
 * UHF while the VHF packet system is serviced; ARISS status), the alias (ARISS for the ISS, APRSAT for other APRS
 * satellites) and a manual position beacon through it, one hop, on that frequency. No periodic auto-beacon to a
 * satellite: aprs.c (send_beacon) refuses it, and the iGate downlink is never retransmitted on RF here.
 */

#include <stdio.h>
#include "text.h"
#include "list_screen.h"
#include "icons.h"
#include "aprs.h"
#include "aprs_path.h"

// ISS frequency: 145.825 (VHF, classic) or 437.825 (UHF, while serviced). LEFT/RIGHT toggles.
static void sat_freq_format(char *buffer, size_t size)
{
    uint32_t frequency = aprs_path_sat_freq();

    snprintf(buffer, size, "%lu.%03lu MHz", (unsigned long)(frequency / 100000UL),
             (unsigned long)((frequency / 100UL) % 1000UL));
}

static void sat_freq_change(int direction, uint8_t modifiers)
{
    (void)direction;
    (void)modifiers;
    aprs_path_set_sat_uhf(aprs_path_sat_freq() == APRS_FREQ_ISS_VHF);
}

static const ui_custom_t sat_freq = {
    .format = sat_freq_format,
    .change = sat_freq_change,
};

// Satellite alias: ARISS (ISS) or APRSAT (other satellites). LEFT/RIGHT toggles.
static void sat_alias_format(char *buffer, size_t size)
{
    snprintf(buffer, size, "%s", aprs_path_preset_text(aprs_path_sat_via_preset()));
}

static void sat_alias_change(int direction, uint8_t modifiers)
{
    (void)direction;
    (void)modifiers;
    aprs_path_set_sat_via((aprs_path_sat_via_preset() == APRS_PATH_ARISS) ? APRS_PATH_APRSAT : APRS_PATH_ARISS);
}

static const ui_custom_t sat_alias = {
    .format = sat_alias_format,
    .change = sat_alias_change,
};

// Send a manual position beacon through the alias on the chosen frequency.
static void sat_send_format(char *buffer, size_t size)
{
    snprintf(buffer, size, "%s %s", text(TEXT_APRS_SAT_SEND), aprs_path_preset_text(aprs_path_sat_via_preset()));
}

static void sat_send_select(void)
{
    aprs_send_satellite_manual(); // one hop, the config's position (aprs.c): error tone if it can't go out
}

static const ui_custom_t sat_send = {
    .format = sat_send_format,
    .select = sat_send_select,
};

static const ui_item_t aprs_satellite_items[] = {
    {TEXT_APRS_SAT_FREQ, ICONS_COUNT, UI_ITEM_CUSTOM, &sat_freq, NULL},
    {TEXT_APRS_SAT_ALIAS, ICONS_COUNT, UI_ITEM_CUSTOM, &sat_alias, NULL},
    {TEXT_APRS_SAT_SEND, ICONS_LOCATION, UI_ITEM_CUSTOM, &sat_send, NULL},
};

const ui_list_t aprs_satellite_options = {
    .title = TEXT_APRS_SATELLITE,
    .items = aprs_satellite_items,
    .count = sizeof(aprs_satellite_items) / sizeof(aprs_satellite_items[0]),
};
