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
 * OpenDMR, service: the radio's P25 unit ID (p25_unit_id.h), read from the codeplug's custom data each time (the
 * CPS, or "SISTEMA" -> "Registrarse" on the radio itself, may write it while the radio runs).
 */

#include "codeplug.h"
#include "custom_data.h"
#include "p25_unit_id.h"

#define P25_UNIT_ID_VERSION 1

typedef struct {
    uint8_t version;
    uint8_t id[3]; // little endian, 24 bits
} stored_t;

uint32_t p25_unit_id_stored(void)
{
    stored_t s;

    if (!custom_data_read(CUSTOM_DATA_TYPE_P25_UNIT_ID, (uint8_t *)&s, sizeof(s)) || (s.version != P25_UNIT_ID_VERSION)) {
        return 0;
    }
    return (uint32_t)(s.id[0] | (s.id[1] << 8) | (s.id[2] << 16));
}

uint32_t p25_unit_id_get(void)
{
    uint32_t id = p25_unit_id_stored();

    return (id != 0) ? id : (codeplug_get_dmr_id() & P25_UNIT_ID_MAX);
}

void p25_unit_id_set(uint32_t id)
{
    stored_t s = {.version = P25_UNIT_ID_VERSION, .id = {(uint8_t)id, (uint8_t)(id >> 8), (uint8_t)(id >> 16)}};

    (void)custom_data_write(CUSTOM_DATA_TYPE_P25_UNIT_ID, (const uint8_t *)&s, sizeof(s));
}
