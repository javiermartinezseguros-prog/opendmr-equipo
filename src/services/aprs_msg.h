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
 *    following disclaimer in the documentation and/or materials provided with the distribution.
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

// APRS messages received and sent (aprs_msg.c): an inbound ring (8), deduplicated, with auto-ACK, and a single
// outbound slot with retries (30/60/120 s, 3 tries). The input task (aprs_heard_tick -> aprs_msg_on_packet) feeds
// it, aprs_msg_tick() drains the ACK pending queue and drives retries. The UI iterates newest-first.
#ifndef APRS_MSG_H
#define APRS_MSG_H

#include <stdbool.h>
#include <stdint.h>
#include "aprs_parse.h"

#define APRS_MESSAGES     8 // inbound ring size (RadioFoundry uses 4, we use 8)
#define APRS_ACK_PENDING  4 // ACKs waiting to be sent
#define APRS_MSG_TRIES    3 // retries for an outbound message
#define APRS_MSG_DUP_MS   (30u * 1000u) // duplicate window (RadioFoundry 30 s)

typedef enum {
    APRS_MSG_STATUS_PENDING = 0, // not sent yet
    APRS_MSG_STATUS_ACKED,
    APRS_MSG_STATUS_REJECTED,
    APRS_MSG_STATUS_FAILED,      // retries exhausted
} aprs_msg_status_t;

// One inbound message (from RF). The text is already sanitized (| ~ { -> space by parser).
typedef struct {
    char from[APRS_CALL_MAX];
    char text[APRS_TEXT_MAX];
    char msgno[APRS_MSGNO_MAX + 1];
    uint32_t ms;           // when received (systime_get_ms())
    bool read;
} aprs_msg_in_t;

// One pending ACK to send (for a message directed to us, not a dup, not our own, with msgno, no ack/rej in it).
typedef struct {
    char to[APRS_CALL_MAX];    // the original sender (we ACK back to them)
    char msgno[APRS_MSGNO_MAX + 1];
    bool reject;               // false = ack, true = rej
} aprs_ack_pending_t;

// The single outbound message slot (mirrors RadioFoundry's aprs_msg.c out).
typedef struct {
    bool active;               // a message is being sent / retried
    char to[APRS_CALL_MAX];
    char text[APRS_MSG_TEXT_MAX + 1];
    char msgno[APRS_MSGNO_MAX + 1];
    uint8_t tries;             // transmissions made, 0 .. APRS_MSG_TRIES
    uint32_t next_ms;          // when to send/retry
    bool acked;                // an ACK for our msgno came back
    bool want_ack;             // we requested an ACK (msgno != "")
} aprs_msg_out_t;

// The last status of our outbound message (for the UI).
extern aprs_msg_status_t aprs_msg_last_out_status;

// Initialise (load block if any, clear state).
void aprs_msg_init(void);

// Called from aprs_heard_tick() for each parsed packet. Returns true if the packet was a message we kept.
bool aprs_msg_on_packet(const aprs_packet_t *p);

// Number of messages in the ring.
int aprs_msg_count(void);

// Number of unread messages.
int aprs_msg_unread(void);

// Get message by index (0 = oldest, count-1 = newest). Returns false if index out of range.
bool aprs_msg_get(int index, aprs_msg_in_t *out);

// Delete a message by index (shifts older ones down).
void aprs_msg_delete(int index);

// Mark a message as read.
void aprs_msg_mark_read(int index);

// Called when the "Messages" screen is opened: all unread become read.
void aprs_msg_seen(void);

// Send a message (UI calls this). Returns true if accepted (slot was free or we replaced it? we keep one slot).
// The addressee must not be empty. msgno NULL or "" -> no ACK requested, else we'll wait for it.
bool aprs_msg_send(const char *addressee, const char *text, const char *msgno);

// The tick for the input task (aprs_tick): drives retries and drains the ACK queue.
void aprs_msg_tick(void);

// Get the current outbound message (for the UI: what we're sending, its status, retries left).
bool aprs_msg_out_get(aprs_msg_out_t *out);

#endif