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
 * OpenDMR, service: the APRS unproto path per channel (aprs_path.h), our own flash block after extra_options
 * (0x6140, 16 bytes): header + a preset per channel number (1 .. 1024) and per VFO, 0xFF = follow the codeplug.
 * A CPS sector write keeps it (aprs_path_keep_block(), cable_link.c). The satellite menu's ISS frequency / alias
 * live in the same block (spare bytes), so one write saves everything and the CPS never sees it.
 */

#include <string.h>
#include "flash.h"
#include "aprs_path.h"
#include "channel_screen.h"
#include "vfo_screen.h"

#define ADDRESS 0x6160
#define MAGIC   0x31505241u // "ARP1"

typedef struct {
    uint32_t magic;
    uint32_t reserved;
    uint8_t table[1024]; // by channel number - 1: APRS_PATH_x or 0xFF
    uint8_t vfo[2];      // A, B
    uint8_t sat_uhf;     // the satellite menu's frequency: 0 = 145.825 MHz, 1 = 437.825 MHz
    uint8_t sat_via;     // the satellite menu's alias: APRS_PATH_ARISS / APRS_PATH_APRSAT
    uint8_t spare[4];
    uint8_t msg_set;     // 1: message[] is the station's comment; else follow the configuration's
    char message[APRS_STATION_MESSAGE_MAX + 1]; // NUL terminated when msg_set is 1
    char callsign[APRS_CALL_BASE_MAX + 1]; // APRS base callsign; 0 / 0xFF: follow the radio name
    uint8_t ssid;        // 0 .. 15; 0xFF: follow the APRS configuration's sender_ssid
    uint8_t menu_preset; // APRS_PATH_FOLLOW (CPS) or a preset from APRS options
} block_t;

_Static_assert(sizeof(block_t) <= (0x7000 - 0x6160), "the block after extra_options, free to the sector's end (0x7000)");

static block_t block;
static bool loaded;

static uint8_t effective_preset(int ref);

static bool preset_valid(uint8_t preset)
{
    return (preset == APRS_PATH_FOLLOW) || (preset <= APRS_PATH_PRESET_MAX);
}

static void save(void)
{
    block.magic = MAGIC;
    (void)flash_write(ADDRESS, (const uint8_t *)&block, sizeof(block));
}

static bool callsign_ok(const char *call)
{
    for (int i = 0; i < APRS_CALL_BASE_MAX; i++) {
        char c = call[i];

        if (c == 0) {
            return i > 0; // empty: follow the radio name
        }
        if (!((c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9'))) {
            return false;
        }
    }
    return call[APRS_CALL_BASE_MAX] == 0; // a full six character base call
}

void aprs_path_load(void)
{
    if (!flash_read(ADDRESS, (uint8_t *)&block, sizeof(block)) || (block.magic != MAGIC)) {
        memset(&block, 0xFF, sizeof(block));
        block.magic = MAGIC;
        block.reserved = 1; // block format version (0: before the APRS identity/path menu)
        block.sat_uhf = 1; // the ISS packet system is on UHF while serviced (ARISS status, Dec 2026)
        block.sat_via = APRS_PATH_ARISS;
        memset(block.spare, 0, sizeof(block.spare)); // no APRS listening frequency yet
        block.callsign[0] = 0;
        block.ssid = 0xFF;
        block.menu_preset = APRS_PATH_FOLLOW;
    } else if (block.reserved != 1) {
        // Block written before the APRS identity/path menu: the bytes after the old block are not ours
        block.reserved = 1;
        block.callsign[0] = 0;
        block.ssid = 0xFF;
        block.menu_preset = APRS_PATH_FOLLOW;
        save();
    } else {
        if (!callsign_ok(block.callsign)) {
            block.callsign[0] = 0;
        }
        if (block.ssid > 15) {
            block.ssid = 0xFF;
        }
        if (!preset_valid(block.menu_preset)) {
            block.menu_preset = APRS_PATH_FOLLOW;
        }
    }
    loaded = true;
}

static void ensure_loaded(void)
{
    if (!loaded) {
        aprs_path_load();
    }
}

void aprs_path_keep_block(uint32_t sector_address, uint8_t *sector)
{
    if ((ADDRESS >= sector_address) && ((ADDRESS + sizeof(block)) <= (sector_address + FLASH_SECTOR_SIZE))) {
        block_t stored;

        if (flash_read(ADDRESS, (uint8_t *)&stored, sizeof(stored))) {
            memcpy(&sector[ADDRESS - sector_address], &stored, sizeof(stored));
        }
    }
}

uint8_t aprs_path_get(int ref)
{
    uint8_t preset;

    ensure_loaded();
    if ((ref >= 1) && (ref <= 1024)) {
        preset = block.table[ref - 1];
    } else if (ref == -1) {
        preset = block.vfo[0];
    } else if (ref == -2) {
        preset = block.vfo[1];
    } else {
        return APRS_PATH_FOLLOW;
    }
    return preset_valid(preset) ? preset : APRS_PATH_FOLLOW;
}

void aprs_path_set(int ref, uint8_t preset)
{
    uint8_t *slot;

    if (!preset_valid(preset)) {
        return;
    }
    ensure_loaded();
    if ((ref >= 1) && (ref <= 1024)) {
        slot = &block.table[ref - 1];
    } else if (ref == -1) {
        slot = &block.vfo[0];
    } else if (ref == -2) {
        slot = &block.vfo[1];
    } else {
        return;
    }
    if (*slot != preset) {
        *slot = preset;
        save();
    }
}

int aprs_path_current_ref(void)
{
    if (vfo_screen_is_home()) {
        return -1 - vfo_screen_current();
    }
    return channel_screen_channel;
}

static const char *const preset_texts[APRS_PATH_PRESET_MAX + 1] = {
    "", "WIDE1-1", "WIDE1-1,WIDE2-1", "WIDE2-1", "WIDE2-2", "ARISS", "APRSAT",
};

const char *aprs_path_preset_text(uint8_t preset)
{
    return (preset <= APRS_PATH_PRESET_MAX) ? preset_texts[preset] : "";
}

bool aprs_path_is_satellite_preset(uint8_t preset)
{
    return (preset == APRS_PATH_ARISS) || (preset == APRS_PATH_APRSAT);
}

bool aprs_path_is_satellite_freq(uint32_t frequency)
{
    if (frequency == 0) {
        return false;
    }
    // 145.825 MHz +/- 10 kHz (VHF Doppler) and 437.825 MHz +/- 25 kHz (UHF Doppler): the ISS packet system moves
    // between them with maintenance, so both count, and a Doppler-shifted satellite channel counts too
    if ((frequency >= (APRS_FREQ_ISS_VHF - 1000u)) && (frequency <= (APRS_FREQ_ISS_VHF + 1000u))) {
        return true;
    }
    return (frequency >= (APRS_FREQ_ISS_UHF - 2500u)) && (frequency <= (APRS_FREQ_ISS_UHF + 2500u));
}

bool aprs_path_is_satellite_tx(int ref, uint32_t frequency)
{
    return aprs_path_is_satellite_preset(effective_preset(ref)) || aprs_path_is_satellite_freq(frequency);
}

uint32_t aprs_path_sat_freq(void)
{
    ensure_loaded();
    return (block.sat_uhf == 0) ? APRS_FREQ_ISS_VHF : APRS_FREQ_ISS_UHF;
}

void aprs_path_set_sat_uhf(bool uhf)
{
    uint8_t value = uhf ? 1 : 0;

    ensure_loaded();
    if (block.sat_uhf != value) {
        block.sat_uhf = value;
        save();
    }
}

uint8_t aprs_path_sat_via_preset(void)
{
    ensure_loaded();
    return (block.sat_via == APRS_PATH_APRSAT) ? APRS_PATH_APRSAT : APRS_PATH_ARISS;
}

void aprs_path_set_sat_via(uint8_t preset)
{
    uint8_t value = (preset == APRS_PATH_APRSAT) ? APRS_PATH_APRSAT : APRS_PATH_ARISS;

    ensure_loaded();
    if (block.sat_via != value) {
        block.sat_via = value;
        save();
    }
}

bool aprs_path_station_message(char *out, size_t size)
{
    size_t n = 0;
    bool terminated = false;

    ensure_loaded();
    if (size == 0) {
        return false;
    }
    out[0] = 0;
    if (block.msg_set != 1) {
        return false; // follow the configuration's comment
    }
    // A stored message is NUL terminated (set_station_message()). None within the field is a block from before it (or
    // damage): follow the configuration rather than send garbage
    for (size_t i = 0; i <= APRS_STATION_MESSAGE_MAX; i++) {
        if (block.message[i] == 0) {
            terminated = true;
            break;
        }
    }
    if (!terminated) {
        return false;
    }
    while ((n + 1 < size) && (n < APRS_STATION_MESSAGE_MAX) && (block.message[n] != 0)) {
        out[n] = block.message[n];
        n++;
    }
    out[n] = 0;
    return true;
}

void aprs_path_set_station_message(const char *text)
{
    size_t n = 0;

    ensure_loaded();
    memset(block.message, 0xFF, sizeof(block.message));
    if ((text != NULL) && (text[0] != 0)) {
        while ((n < APRS_STATION_MESSAGE_MAX) && (text[n] != 0)) {
            block.message[n] = text[n];
            n++;
        }
        block.message[n] = 0;
        block.msg_set = 1;
    } else {
        block.msg_set = 0; // follow the configuration again
    }
    save();
}

bool aprs_path_callsign(char *out, size_t size)
{
    size_t n = 0;

    ensure_loaded();
    if ((out == NULL) || (size == 0)) {
        return false;
    }
    out[0] = 0;
    if (!callsign_ok(block.callsign)) {
        return false;
    }
    while ((n + 1 < size) && (n < APRS_CALL_BASE_MAX) && (block.callsign[n] != 0) &&
           ((uint8_t)block.callsign[n] != 0xFF)) {
        out[n] = block.callsign[n];
        n++;
    }
    out[n] = 0;
    return true;
}

void aprs_path_set_callsign(const char *call)
{
    size_t n = 0;

    ensure_loaded();
    memset(block.callsign, 0xFF, sizeof(block.callsign));
    if (call != NULL) {
        while ((n < APRS_CALL_BASE_MAX) && (call[n] != 0)) {
            char c = call[n];

            if (c == ' ' || c == '-') {
                break;
            }
            if (c >= 'a' && c <= 'z') {
                c = (char)(c - 'a' + 'A');
            }
            if (!(((c >= 'A') && (c <= 'Z')) || ((c >= '0') && (c <= '9')))) {
                break;
            }
            block.callsign[n++] = c;
        }
    }
    block.callsign[n] = 0;
    if (n == 0) {
        block.callsign[0] = 0;
    }
    save();
}

int aprs_path_ssid(void)
{
    ensure_loaded();
    return (block.ssid <= 15) ? (int)block.ssid : -1;
}

void aprs_path_set_ssid(int ssid)
{
    uint8_t value = ((ssid >= 0) && (ssid <= 15)) ? (uint8_t)ssid : 0xFF;

    ensure_loaded();
    if (block.ssid != value) {
        block.ssid = value;
        save();
    }
}

uint8_t aprs_path_menu_preset(void)
{
    ensure_loaded();
    return preset_valid(block.menu_preset) ? block.menu_preset : APRS_PATH_FOLLOW;
}

void aprs_path_set_menu_preset(uint8_t preset)
{
    if (!preset_valid(preset)) {
        return;
    }
    ensure_loaded();
    if (block.menu_preset != preset) {
        block.menu_preset = preset;
        save();
    }
}

static uint8_t effective_preset(int ref)
{
    uint8_t menu = aprs_path_menu_preset();

    if (menu != APRS_PATH_FOLLOW) {
        return menu;
    }
    return aprs_path_get(ref);
}

// One path entry ("WIDE1-1", "ARISS") into digis (at most 2)
static void put_digi_text(aprs_digi_t digis[2], int *count, const char *s, size_t len)
{
    int n = 0;
    unsigned ssid = 0;
    size_t i = 0;

    if (*count >= 2) {
        return;
    }
    while ((i < len) && (s[i] != '-') && (s[i] != ',')) {
        if (n < 6) {
            digis[*count].name[n++] = s[i];
        }
        i++;
    }
    digis[*count].name[n] = '\0';
    if ((i < len) && (s[i] == '-')) {
        i++;
        while ((i < len) && (s[i] >= '0') && (s[i] <= '9')) {
            ssid = (ssid * 10u) + (unsigned)(s[i] - '0');
            i++;
        }
    }
    digis[*count].ssid = (uint8_t)((ssid <= 15u) ? ssid : 0);
    if (n > 0) {
        (*count)++;
    }
}

static int preset_digis(uint8_t preset, aprs_digi_t digis[2])
{
    const char *text = aprs_path_preset_text(preset);
    int count = 0;
    size_t start = 0;

    if (text[0] == '\0') {
        return 0;
    }
    for (size_t i = 0;; i++) {
        if ((text[i] == ',') || (text[i] == '\0')) {
            put_digi_text(digis, &count, text + start, i - start);
            start = i + 1;
            if (text[i] == '\0') {
                break;
            }
        }
    }
    return count;
}

static int config_digis(const codeplug_aprs_config_t *config, aprs_digi_t digis[2])
{
    int count = 0;

    if (config == NULL) {
        return 0;
    }
    for (int p = 0; p < 2; p++) {
        const codeplug_aprs_path_t *path = &config->paths[p];
        int n = 0;

        if ((path->name[0] == 0) || ((uint8_t)path->name[0] == 0xFF)) {
            continue;
        }
        while ((n < 6) && (path->name[n] != 0) && ((uint8_t)path->name[n] != 0xFF)) {
            digis[count].name[n] = path->name[n];
            n++;
        }
        digis[count].name[n] = '\0';
        digis[count].ssid = path->ssid;
        count++;
    }
    return count;
}

static bool wide_name(const char *name)
{
    return (memcmp(name, "WIDE", 4) == 0);
}

int aprs_path_resolve(int ref, const codeplug_aprs_config_t *config, uint32_t frequency, bool trust_config,
                      aprs_digi_t digis[2])
{
    uint8_t preset;

    if (trust_config) { // the satellite screen's configuration, swapped in for one frame: as it is
        return config_digis(config, digis);
    }
    preset = effective_preset(ref);
    if (aprs_path_is_satellite_preset(preset)) { // an explicit satellite alias, on any frequency (the ISS moves)
        return preset_digis(preset, digis);
    }
    if (aprs_path_is_satellite_freq(frequency)) {
        if ((preset >= APRS_PATH_WIDE1_1) && (preset <= APRS_PATH_WIDE2_2)) {
            return preset_digis(APRS_PATH_ARISS, digis); // no terrestrial path to a satellite: one ARISS hop
        }
        {
            aprs_digi_t cfg[2];
            int count = config_digis(config, cfg);

            if ((count == 1) && !wide_name(cfg[0].name)) { // a satellite configuration's own alias: keep it
                digis[0] = cfg[0];
                return 1;
            }
        }
        return preset_digis(APRS_PATH_ARISS, digis);
    }
    if (preset_valid(preset) && (preset != APRS_PATH_FOLLOW)) {
        return preset_digis(preset, digis);
    }
    return config_digis(config, digis);
}
