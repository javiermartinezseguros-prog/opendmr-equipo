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

#include <string.h>
#include "custom_data.h"
#include "p25_adp.h"

typedef struct {
    uint8_t version; // 1
    uint8_t keyid_lo, keyid_hi;
    uint8_t key[P25_ADP_KEY_BYTES];
} stored_t;

static bool have;
static uint16_t stored_keyid;
static uint8_t stored_key[P25_ADP_KEY_BYTES];

void p25_adp_load(void)
{
    stored_t s;
    uint32_t length = 0;

    have = false;
    if (custom_data_find(CUSTOM_DATA_TYPE_P25_ADP_KEY, &length) && (length == sizeof(s)) &&
        custom_data_read(CUSTOM_DATA_TYPE_P25_ADP_KEY, (uint8_t *)&s, sizeof(s)) && (s.version == 1)) {
        stored_keyid = (uint16_t)(s.keyid_lo | (s.keyid_hi << 8));
        memcpy(stored_key, s.key, sizeof(stored_key));
        have = true;
    }
}

bool p25_adp_key_stored(uint16_t *keyid, uint8_t key[P25_ADP_KEY_BYTES])
{
    if (!have) {
        return false;
    }
    if (keyid) {
        *keyid = stored_keyid;
    }
    if (key) {
        memcpy(key, stored_key, P25_ADP_KEY_BYTES);
    }
    return true;
}

#define WINDOW_MAX 11 // bytes: Phase 1's 88 bits (11 bytes); Phase 2 only ever asks for 49 bits (7)

void p25_adp_xor(const uint8_t key[P25_ADP_KEY_BYTES], const uint8_t mi[9], int at, uint8_t *bits, int nbits)
{
    uint8_t rc4_key[13], s[256];
    uint32_t i, j;
    int nbytes = (nbits + 7) / 8;
    uint8_t window[WINDOW_MAX];

    memcpy(rc4_key, key, P25_ADP_KEY_BYTES);
    memcpy(rc4_key + P25_ADP_KEY_BYTES, mi, 8); // the MI's first 8 bytes (of its 9), as OP25

    for (i = 0; i < 256; i++) {
        s[i] = (uint8_t)i;
    }
    for (i = 0, j = 0; i < 256; i++) {
        uint8_t t;
        j = (j + s[i] + rc4_key[i % 13]) & 0xFF;
        t = s[i];
        s[i] = s[j];
        s[j] = t;
    }
    // PRGA, i = j = 0 at its own start (not the KSA's i, j); every byte up to "at" is generated and thrown away,
    // only the window this call wants kept (OP25 itself never discards any of it either: see p25_adp.h)
    {
        uint32_t pi = 0, pj = 0;

        for (int k = 0; k < at + nbytes; k++) {
            uint8_t t, byte;

            pi = (pi + 1) & 0xFF;
            pj = (pj + s[pi]) & 0xFF;
            t = s[pi];
            s[pi] = s[pj];
            s[pj] = t;
            byte = s[(s[pi] + s[pj]) & 0xFF];
            if (k >= at) {
                window[k - at] = byte;
            }
        }
    }
    for (int k = 0; k < nbits; k++) {
        uint8_t byte = window[k / 8];
        uint8_t bit = (byte >> (7 - (k % 8))) & 1u;
        bits[k] ^= bit;
    }
}
