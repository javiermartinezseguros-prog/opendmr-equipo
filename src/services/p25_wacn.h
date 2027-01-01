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

// OWN, not upstream's: this radio's P25 WACN (20 bits), identity data only, as nxdn_id.h / p25_unit_id.h. The CPS may
// set it (custom_data CUSTOM_DATA_TYPE_P25_WACN), and so can the radio itself, "SISTEMA" -> "Registrarse". Unlike
// p25_unit_id, there is no fallback value: unset is unset (p25_unit_id_get() has the DMR ID to fall back on; a WACN
// has nothing of the sort). Never read by the P25 phase 2 receiver: p2_sys_update() (privado/p2_radio.c) learns the
// network's own WACN from its control channel broadcast, on its own, whether or not this is set
#ifndef DM32_P25_WACN_H
#define DM32_P25_WACN_H

#include <stdint.h>

#define P25_WACN_MIN 1
#define P25_WACN_MAX 0xFFFFE // one under all ones (reserved)

uint32_t p25_wacn_get(void); // 0: not set
void p25_wacn_set(uint32_t wacn); // 0: not set

#endif
