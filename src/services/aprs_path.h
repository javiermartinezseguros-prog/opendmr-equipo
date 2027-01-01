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

// The APRS unproto path per channel, on the radio (aprs_path.c): a preset stored in our own flash block, editable
// from the channel details and the APRS satellite menu without the CPS. Satellite traffic goes one hop through
// ARISS / APRSAT; terrestrial traffic uses the New-N paradigm (WIDE1-1, WIDE2-1).
#ifndef DM32_APRS_PATH_H
#define DM32_APRS_PATH_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include "codeplug.h"

#define APRS_PATH_FOLLOW 0xFFu // no preset on the radio: the codeplug configuration's paths
#define APRS_PATH_NONE   0u    // direct, no digipeater
#define APRS_PATH_WIDE1_1       1u
#define APRS_PATH_WIDE1_1_WIDE2_1 2u
#define APRS_PATH_WIDE2_1       3u
#define APRS_PATH_WIDE2_2       4u
#define APRS_PATH_ARISS         5u // the ISS digipeater alias (one hop)
#define APRS_PATH_APRSAT        6u // other APRS satellites' alias (one hop)
#define APRS_PATH_PRESET_MAX    6u

// The satellite APRS frequencies (10 Hz units): the ISS moves between them with maintenance (145.825 MHz classic
// VHF, 437.825 MHz UHF while the VHF packet radio is serviced), so both are recognised, with Doppler margin
#define APRS_FREQ_ISS_VHF 14582500u // 145.825 MHz
#define APRS_FREQ_ISS_UHF 43782500u // 437.825 MHz

typedef struct {
    char name[7]; // up to 6 characters (APRSAT) and its 0
    uint8_t ssid;
} aprs_digi_t;

void aprs_path_load(void); // after flash_init()
void aprs_path_keep_block(uint32_t sector_address, uint8_t *sector); // a CPS sector write keeps the block

// The preset of a reference (channel_details_current_ref(): 1 .. 1024 a channel, -1 / -2 the VFOs, 0 none)
uint8_t aprs_path_get(int ref);
void aprs_path_set(int ref, uint8_t preset); // APRS_PATH_FOLLOW or 0 .. APRS_PATH_PRESET_MAX; saved at once
int aprs_path_current_ref(void);             // the home reference, as channel_details_current_ref() reads it
const char *aprs_path_preset_text(uint8_t preset); // "", "WIDE1-1", ... ("" for none / follow)
bool aprs_path_is_satellite_preset(uint8_t preset); // ARISS / APRSAT
bool aprs_path_is_satellite_freq(uint32_t frequency); // 10 Hz units, Doppler window included
// True when a transmission is satellite traffic by preset or by frequency (no periodic auto-beacon there)
bool aprs_path_is_satellite_tx(int ref, uint32_t frequency);

// The satellite menu's choices (aprs_path.c block): which ISS frequency and which alias its manual send uses
uint32_t aprs_path_sat_freq(void);    // APRS_FREQ_ISS_VHF / APRS_FREQ_ISS_UHF
void aprs_path_set_sat_uhf(bool uhf); // saved at once
uint8_t aprs_path_sat_via_preset(void); // APRS_PATH_ARISS / APRS_PATH_APRSAT
void aprs_path_set_sat_via(uint8_t preset); // ARISS / APRSAT only; saved at once

// The station message: the comment after the position in a beacon ("Station message"), edited on the radio instead of
// the CPS configuration. The same flash block, kept across CPS writes. Empty: follows the configuration's comment.
#define APRS_STATION_MESSAGE_MAX 24
bool aprs_path_station_message(char *out, size_t size); // true: a message is set (copied); false: follow the config
void aprs_path_set_station_message(const char *text);   // empty: follow the configuration again; saved at once

// Radio-side APRS identity overrides (the same flash block, in APRS options): base callsign, SSID and a global path.
// Empty callsign / SSID 0xFF / path FOLLOW keep following the radio name, the channel's APRS configuration and its
// path preset / configuration paths (CPS).
#define APRS_CALL_BASE_MAX 6
bool aprs_path_callsign(char *out, size_t size); // true: a base callsign is set (copied); false: radio name
void aprs_path_set_callsign(const char *call);   // empty: follow the radio name again; saved at once
int aprs_path_ssid(void);                         // 0 .. 15; -1: follow the configuration's SSID
void aprs_path_set_ssid(int ssid);                // -1: follow the configuration; saved at once
uint8_t aprs_path_menu_preset(void);              // APRS_PATH_FOLLOW (CPS) or APRS_PATH_x from the APRS menu
void aprs_path_set_menu_preset(uint8_t preset);   // APRS_PATH_FOLLOW or 0 .. APRS_PATH_PRESET_MAX; saved at once

// The digipeaters a transmission goes through: trust_config (the satellite screen's swapped configuration) uses the
// configuration as it is; otherwise a satellite preset wins anywhere, a satellite frequency forbids terrestrial paths
// (one ARISS hop unless the configuration already is one alias), and on land an explicit preset overrides the
// configuration. Returns the count (0 .. 2)
int aprs_path_resolve(int ref, const codeplug_aprs_config_t *config, uint32_t frequency, bool trust_config,
                      aprs_digi_t digis[2]);

#endif
