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

// OWN, not upstream's: P25 ADP (ALGID 0xAA, "RC4") voice privacy, Phase 1 (p25_radio.c) and Phase 2
// (privado/p2_radio.c). One key, stored by the CPS (custom_data CUSTOM_DATA_TYPE_P25_ADP_KEY).
//
// The keystream matches OP25's op25_crypt_adp.cc (lib/op25_crypt_adp.cc, GPL-3.0, read from its GitHub source):
// a 13 byte RC4 key, the 5 key bytes then the ESS's first 8 MI bytes (of its 9), standard KSA over S[0..255],
// then PRGA from scratch (i = j = 0, nothing discarded). Phase 1's LDU1 (bytes 267-367: 9 IMBE codewords of 11
// bytes, with a 2 byte gap after the 8th, for the LSD) and LDU2 (368-468, same layout) and Phase 2's 18 AMBE+2
// half rate codewords of a superframe (256 + 7 * subframe, 7 bytes each, only the top bit of the 7th used: 49
// bits) are all offsets into that same, one-MI, keystream: p25_adp_xor() below takes the offset and re-derives
// only the bytes asked for, not a cached 469 byte run of it (its caller is one codeword, 11 or 7 bytes, at a time).
#ifndef DM32_P25_ADP_H
#define DM32_P25_ADP_H

#include <stdbool.h>
#include <stdint.h>

#define P25_ALGID_ADP       0xAA
#define P25_ADP_KEY_BYTES   5

void p25_adp_load(void); // at power on: the key the CPS wrote, if any

// false: no key stored (never decrypt; every caller leaves the call muted, as without this file)
bool p25_adp_key_stored(uint16_t *keyid, uint8_t key[P25_ADP_KEY_BYTES]);

// OWN: runs the keystream of a key and an ESS's message indicator (9 bytes; only the first 8 go into the RC4 key,
// as OP25) up to byte "at" + ceil(nbits / 8), keeping none of it (no 469 byte buffer: the whole call's worth, Phase
// 1's LDU1 + LDU2 or Phase 2's superframe, was a lot of RAM for one codeword at a time), and XORs its last
// ceil(nbits / 8) bytes (packed, MSB first) into a bit-per-byte array (d49/u88 style: one bit a byte, the top nbits
// bits of it). Re-runs the RC4 KSA each call: slower than keeping the keystream, but this is only for a call the
// CPS gave the key to, never the common DMR / clear P25 path
void p25_adp_xor(const uint8_t key[P25_ADP_KEY_BYTES], const uint8_t mi[9], int at, uint8_t *bits, int nbits);

#endif
