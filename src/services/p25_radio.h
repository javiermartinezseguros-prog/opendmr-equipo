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

#ifndef P25_RADIO_H
#define P25_RADIO_H

#include <stdbool.h>
#include <stdint.h>

// The P25 Phase 1 receiver (docs/p25.md): the HR_C7000's physical layer receive (p25_phy.c) into p25-core's receiver
// and IMBE decoder (the p25/ submodule; the decoder in the overlay RAM), the voice to the speaker. Started by radio.c
// on a P25 channel, once the RF and the modem are set up as for DMR.

#define P25_UNIT_ALL 0xFFFFFF // the all-units address: a destination, never a real source

typedef struct {
    bool active;     // a call is being received
    bool encrypted;  // its ALGID isn't clear: muted
    bool adp_ok;     // OWN: encrypted, and our stored ADP key's ID matches this call's - it is being decrypted, not muted
    bool adp_kid_known; // OWN (#812): the last ESS decoded gave a key ID (ALGID ADP), matching or not - for the
                         // padlock's label, so the user can read off the ID to set in the CPS even while muted
    uint16_t adp_kid;    // valid when adp_kid_known: the call's ADP key ID (the CPS's "ID de la clave")
    uint16_t nac;
    uint16_t tgid;   // group call (lco 0)
    uint32_t src;    // valid once src_known (0 before: not known yet)
    bool src_known;  // an LDU1's link control (or the grant) gave src: then 0 or P25_UNIT_ALL means no identity (#324)
    uint32_t dst;    // unit to unit (lco 3)
    uint8_t lco;
    uint32_t voice_freq; // trunk following (p25_radio.c): the voice channel's frequency (10 Hz); 0: none
} p25_call_t;

void p25_radio_start(void);
void p25_radio_stop(void);
void p25_radio_rx_retuned(void);
// Trunk following on (the option, an RX-only channel) and the control channel heard: a TSDU within the last second,
// or following a call from it (the screens show "CC" by the NAC)
bool p25_radio_control_heard(void);
bool p25_radio_call(p25_call_t *out); // the call now (false: none)
#define P25_LCO_UNIT 3 // the link control of a unit to unit call
// Its talk group, or LAST_HEARD_PC_FLAG << 24 | the called unit (a unit to unit call), as dmr_call_t.tg_or_pc
uint32_t p25_call_tg_or_pc(const p25_call_t *call);
// The PTT on a P25 channel: a transmission while on (the mic, IMBE, HDU / LDUs / TDU on the physical layer), back to
// receive after it is released and the last data unit is out
void p25_radio_transmit(bool on);
// The channel's NAC (transmitted; received: only calls with it, CODEPLUG_P25_NAC_RX_ANY / 0xF7F any) and the talk
// group transmitted to (tx_target.c; 0: none, 1 then); trunk following takes grants by the DMR filter (p25_radio.c
// grant_wanted())
void p25_radio_set_target(uint16_t nac, uint16_t tgid);
uint16_t p25_radio_tx_target(void); // OWN: the group talked to if the PTT is pressed now (p25_rxonly.h)
void p25_ev_log(uint16_t event, uint16_t arg); // the delay log (p25_radio.c), also for DMR to compare
bool p25_radio_transmitting(void); // asked, or still sending
// The NAC to show for a channel: its own, or set to any NAC (F7E, F7F) the one heard since the channel started (#454)
uint16_t p25_radio_shown_nac(uint16_t channel_nac);
bool p25_radio_heard_within(uint32_t ms); // a data unit with the channel's NAC decoded in the last ms (the scan)
// Trunk following: the talk group of the call followed (0: none); a call of tg followed ended (locked out), back to
// the control channel
uint16_t p25_radio_followed_group(void);
bool p25_radio_following(void); // gone to a voice channel: waiting for the voice (0.4 s at most), or the call
void p25_radio_drop_group(uint16_t tg);
// Talk group hold (#402): only tg's calls followed, the other talk groups' grants ignored (0: the hold off). Ends when
// the channel changes; the held talk group, 0 when none (or no trunk following)
void p25_radio_hold(uint16_t tg);
uint16_t p25_radio_held_group(void);
extern volatile uint32_t p25_tx_source; // 0 the mic, 1 test frames (p25_phy_tx_frame())
extern volatile uint32_t p25_tx_stats[4]; // calls, LDUs, encoder frames, mic buffers

// OWN (not upstream): what the receiver last decoded, whatever its NAC (the channel diagnosis screen, diag_screen.c).
// A data unit counts once its NID decoded; nac is the NAC it carried, wanted or not.
typedef struct {
    bool seen;         // a data unit decoded since p25_radio_diag_clear()
    uint16_t nac;      // its NAC
    uint8_t duid;      // P25_DUID_x (p25_frame.h)
    bool algid_known;  // an HDU / LDU2 told the encryption algorithm
    uint8_t algid;     // 0x80 (P25_ALGID_CLEAR) or 0: clear; anything else: encrypted
    uint32_t age_ms;   // how long ago that unit was
} p25_diag_t;
bool p25_radio_diag(p25_diag_t *out); // false: no data unit decoded yet
void p25_radio_diag_clear(void);

// counters, read over the cable
typedef struct {
    uint32_t blocks, stale, overruns, units, ldus, lc_bad, imbe_frames, imbe_repeat, pcm_drops, underruns;
    uint32_t rearms; // the receive armed again after blocks without a data unit
    uint32_t overlaps, gaps; // blocks placed back on the air by their time (p25_radio.c place())
    uint32_t nac_other;      // data units with another NAC than the channel's: not received
    // OWN: a control channel's grants, seen whether or not followed (tsdu()/follow_grant()), so the diagnostic
    // screen can tell "no call happened" from "a call happened but we didn't take it"
    uint32_t grants_seen, grants_followed, grants_encrypted;
} p25_radio_stats_t;
extern volatile p25_radio_stats_t p25_radio_stats;

// for tools/debug/p25_monitor.py: the blocks as received (the modem's order) and the calls, read over the cable
#ifdef OPENDMR_DEBUG_P25
#define P25_TAP_BLOCKS 128 // 3.8 s
#else
#define P25_TAP_BLOCKS 1 // the last block only (Makefile DEBUG=p25)
#endif
typedef struct {
    uint32_t ms;   // when it came (the interrupt, ms)
    uint32_t type; // RX_TYPE_INFO
    uint8_t data[36];
} p25_tap_block_t;
extern p25_tap_block_t p25_tap[P25_TAP_BLOCKS];
extern volatile uint32_t p25_tap_head;

#define P25_CALL_LOG 16
typedef struct {
    uint32_t start_ms, end_ms;
    uint16_t nac, tgid;
    uint32_t src, dst;
    uint8_t lco, encrypted, pad[2];
    uint32_t ldus, lc_bad, imbe_frames, imbe_repeat; // during the call
} p25_call_log_t;
extern p25_call_log_t p25_call_log[P25_CALL_LOG];
extern volatile uint32_t p25_call_log_head;

#endif
