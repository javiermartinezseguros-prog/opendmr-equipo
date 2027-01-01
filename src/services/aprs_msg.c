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

// APRS messages received and sent (aprs_msg.h). Inbound ring with dedup (30 s same from+msgno, only if msgno
// present), auto-ACK for messages addressed to us (no ack/rej, has msgno, not ours, not dup). Single outbound
// slot with retries at 30/60/120 s (3 tries), seq msgno %999+1. Busy deferral: 1 s, stall cap 10 ticks.

#include <string.h>
#include <stdio.h>
#include "systime.h"
#include "aprs.h"
#include "aprs_msg.h"
#include "aprs_parse.h"
#include "aprs_path.h"
#include "radio.h"
#include "sms.h"

static aprs_msg_in_t inbound[APRS_MESSAGES];
static int inbound_count = 0;          // 0 .. APRS_MESSAGES
static int inbound_unread = 0;         // number of unread in the ring

static aprs_ack_pending_t ack_queue[APRS_ACK_PENDING];
static int ack_count = 0;

static aprs_msg_out_t outbound = {0};

// OWN: nothing goes out later or elsewhere: a reply only on the frequency it was asked on, and soon after
#define ACK_EXPIRE_MS 20000
static uint32_t ack_at;   // the latest reply queued
static uint32_t ack_freq; // the channel then
static uint32_t out_freq; // the channel the message was written on

static uint32_t channel_freq(void)
{
    codeplug_channel_t channel;

    return radio_get_channel(&channel) ? channel.rx_freq : 0;
}

aprs_msg_status_t aprs_msg_last_out_status = APRS_MSG_STATUS_PENDING;

static uint16_t next_msgno = 1; // 1 .. 999

// A call addressed to us (exact or base call): aprs_is_addressed_to_me (aprs.c)
static bool call_matches_ours(const char *call)
{
    return aprs_is_addressed_to_me(call);
}

// OWN: the same station, its SSID and the letters' case aside
static bool same_station(const char *a, const char *b)
{
    for (;; a++, b++) {
        char x = ((*a == '-') || (*a == '\0')) ? '\0' : (char)(((*a >= 'a') && (*a <= 'z')) ? (*a - 'a' + 'A') : *a);
        char y = ((*b == '-') || (*b == '\0')) ? '\0' : (char)(((*b >= 'a') && (*b <= 'z')) ? (*b - 'a' + 'A') : *b);

        if (x != y) {
            return false;
        }
        if (x == '\0') {
            return true;
        }
    }
}

// Check if a packet is a duplicate (same from + msgno within 30 s). Only applies if msgno is not empty.
static bool is_dup(const char *from, const char *msgno)
{
    if ((msgno == NULL) || (msgno[0] == 0)) {
        return false;
    }
    uint32_t now = systime_get_ms();
    for (int i = 0; i < inbound_count; i++) {
        if ((inbound[i].msgno[0] != 0) && (strcmp(inbound[i].from, from) == 0) &&
            (strcmp(inbound[i].msgno, msgno) == 0)) {
            if ((now - inbound[i].ms) < APRS_MSG_DUP_MS) {
                return true;
            }
        }
    }
    return false;
}

// Shift the ring to make room for a new oldest (or drop oldest if full).
static void inbound_push(aprs_msg_in_t *msg)
{
    if (inbound_count < APRS_MESSAGES) {
        inbound[inbound_count++] = *msg;
        if (!msg->read) {
            inbound_unread++;
        }
    } else {
        // Full: drop oldest (index 0), shift down
        if (!inbound[0].read) {
            inbound_unread--;
        }
        memmove(&inbound[0], &inbound[1], sizeof(aprs_msg_in_t) * (APRS_MESSAGES - 1));
        inbound[APRS_MESSAGES - 1] = *msg;
        if (!msg->read) {
            inbound_unread++;
        }
    }
}

// Enqueue an ACK/rej to send back.
static void ack_enqueue(const char *to, const char *msgno, bool reject)
{
    if (ack_count >= APRS_ACK_PENDING) {
        return; // queue full, drop
    }
    strncpy(ack_queue[ack_count].to, to, APRS_CALL_MAX - 1);
    ack_queue[ack_count].to[APRS_CALL_MAX - 1] = 0;
    strncpy(ack_queue[ack_count].msgno, msgno, APRS_MSGNO_MAX);
    ack_queue[ack_count].msgno[APRS_MSGNO_MAX] = 0;
    ack_queue[ack_count].reject = reject;
    ack_count++;
    ack_at = systime_get_ms();
    ack_freq = channel_freq();
}

// Try to send a single pending ACK. Returns true if sent (or rejected by radio busy deferral logic handled below).
static bool ack_send_one(void)
{
    if (ack_count == 0) {
        return false;
    }
    if ((systime_get_ms() - ack_at) >= ACK_EXPIRE_MS) { // OWN: too late: the sender retries, and is answered then
        ack_count = 0;
        return false;
    }
    if (channel_freq() != ack_freq) {
        return false;
    }
    char info[APRS_TEXT_MAX];
    size_t len = aprs_build_ack(ack_queue[0].to, ack_queue[0].msgno, ack_queue[0].reject, info, sizeof(info));
    if (len == 0) {
        // Malformed, drop this ACK
        memmove(&ack_queue[0], &ack_queue[1], sizeof(aprs_ack_pending_t) * (ack_count - 1));
        ack_count--;
        return false;
    }
    // Send via aprs_send_info (waiting_auto = false so we get a tone if it fails)
    if (!aprs_send_info(info)) {
        // radio busy: we don't count as sent, leave it in queue to retry next tick
        return false;
    }
    // Sent OK, dequeue
    memmove(&ack_queue[0], &ack_queue[1], sizeof(aprs_ack_pending_t) * (ack_count - 1));
    ack_count--;
    return true;
}

// Generate our next msgno (1..999).
static void gen_msgno(char *out)
{
    snprintf(out, APRS_MSGNO_MAX + 1, "%u", (unsigned)next_msgno);
    next_msgno++;
    if (next_msgno > 999) {
        next_msgno = 1;
    }
}

// Compute next retry delay (30, 60, 120 s for try 1, 2, 3).
static uint32_t retry_delay_ms(uint8_t try)
{
    if (try == 1) return 30000;
    if (try == 2) return 60000;
    return 120000;
}

// Try to send the outbound message (first time or retry).
static bool outbound_send(void)
{
    if (!outbound.active) {
        return false;
    }
    char info[APRS_TEXT_MAX];
    size_t len = aprs_build_message(outbound.to, outbound.text, outbound.msgno, info, sizeof(info));
    if (len == 0) {
        // Malformed (should not happen if aprs_msg_send validated), fail
        outbound.active = false;
        aprs_msg_last_out_status = APRS_MSG_STATUS_FAILED;
        return false;
    }
    // Send via aprs_send_info (waiting_auto = false: tone on failure)
    if ((channel_freq() != out_freq) || !aprs_send_info(info)) {
        // Radio busy (or on another channel): defer 1 s, don't count as a try, but track stall
        outbound.next_ms = systime_get_ms() + 1000;
        // We track stall via a static counter in aprs_msg_tick
        return false;
    }
    return true;
}

void aprs_msg_init(void)
{
    memset(inbound, 0, sizeof(inbound));
    inbound_count = 0;
    inbound_unread = 0;
    memset(ack_queue, 0, sizeof(ack_queue));
    ack_count = 0;
    memset(&outbound, 0, sizeof(outbound));
    aprs_msg_last_out_status = APRS_MSG_STATUS_PENDING;
    next_msgno = 1;
}

bool aprs_msg_on_packet(const aprs_packet_t *p)
{
    // We only care about MESSAGE and THIRD_PARTY that contain a message (type MESSAGE after parse)
    if ((p->type != APRS_T_MESSAGE) && (p->type != APRS_T_THIRD_PARTY)) {
        return false;
    }
    // ACK/REJ packets are handled separately: they clear outbound if msgno matches
    if (p->ack || p->rej) {
        // OWN: only the one we wrote to, answering us: another station's ack of the same number is not ours
        if (outbound.active && (outbound.msgno[0] != 0) && (strcmp(outbound.msgno, p->msgno) == 0) &&
            call_matches_ours(p->addressee) && same_station(p->call, outbound.to)) {
            outbound.active = false;
            aprs_msg_last_out_status = p->ack ? APRS_MSG_STATUS_ACKED : APRS_MSG_STATUS_REJECTED;
        }
        return false; // don't store ack/rej in inbound ring
    }
    // Telemetry definitions (PARM./UNIT./EQNS./BITS.) are type TELEMETRY, not kept as messages
    if (p->type == APRS_T_TELEMETRY) {
        return false;
    }
    // Only text messages for us (or for us in a third party): the ring and the SMS inbox are the station's own
    if ((p->addressee[0] == 0) || !call_matches_ours(p->addressee)) {
        return false;
    }
    // Dedup: same from + msgno within 30 s (only if msgno present)
    if (is_dup(p->call, p->msgno)) {
        return false;
    }
    // Auto-ACK: if it's a message directed to us (addressee matches our call), has msgno, not our own,
    // not an ack/rej, not a dup -> enqueue ACK
    if ((p->type == APRS_T_MESSAGE) && (p->addressee[0] != 0) && call_matches_ours(p->addressee) &&
        (p->msgno[0] != 0) && !aprs_is_own(p->call) && aprs_is_active()) { // OWN: APRS off: no reply by itself
        ack_enqueue(p->call, p->msgno, false);
    }
    // Store in inbound ring (newest at end)
    aprs_msg_in_t msg = {0};
    strncpy(msg.from, p->call, APRS_CALL_MAX - 1);
    msg.from[APRS_CALL_MAX - 1] = 0;
    strncpy(msg.text, p->text, APRS_TEXT_MAX - 1);
    msg.text[APRS_TEXT_MAX - 1] = 0;
    strncpy(msg.msgno, p->msgno, APRS_MSGNO_MAX);
    msg.msgno[APRS_MSGNO_MAX] = 0;
    msg.ms = systime_get_ms();
    msg.read = false;
    inbound_push(&msg);
    sms_aprs_text(p->call, p->text); // also into the Messages inbox (sms.c), as an SMS_MODE_APRS record
    return true;
}

int aprs_msg_count(void)
{
    return inbound_count;
}

int aprs_msg_unread(void)
{
    return inbound_unread;
}

bool aprs_msg_get(int index, aprs_msg_in_t *out)
{
    if ((index < 0) || (index >= inbound_count)) {
        return false;
    }
    *out = inbound[index];
    return true;
}

void aprs_msg_delete(int index)
{
    if ((index < 0) || (index >= inbound_count)) {
        return;
    }
    if (!inbound[index].read) {
        inbound_unread--;
    }
    if (index < (inbound_count - 1)) {
        memmove(&inbound[index], &inbound[index + 1], sizeof(aprs_msg_in_t) * (inbound_count - index - 1));
    }
    inbound_count--;
    // Clear the last slot
    memset(&inbound[inbound_count], 0, sizeof(aprs_msg_in_t));
}

void aprs_msg_mark_read(int index)
{
    if ((index < 0) || (index >= inbound_count)) {
        return;
    }
    if (!inbound[index].read) {
        inbound[index].read = true;
        if (inbound_unread > 0) {
            inbound_unread--;
        }
    }
}

void aprs_msg_seen(void)
{
    for (int i = 0; i < inbound_count; i++) {
        inbound[i].read = true;
    }
    inbound_unread = 0;
}

bool aprs_msg_send(const char *addressee, const char *text, const char *msgno)
{
    if ((addressee == NULL) || (addressee[0] == 0) || (text == NULL) || (text[0] == 0)) {
        return false;
    }
    if (outbound.active) {
        // One slot only: reject new send if one is active (UI should disable send while pending)
        return false;
    }
    strncpy(outbound.to, addressee, APRS_CALL_MAX - 1);
    outbound.to[APRS_CALL_MAX - 1] = 0;
    // Sanitize text (| ~ { -> space) as per APRS spec ch. 14, but aprs_build_message does it.
    strncpy(outbound.text, text, APRS_MSG_TEXT_MAX);
    outbound.text[APRS_MSG_TEXT_MAX] = 0;
    if ((msgno != NULL) && (msgno[0] != 0)) {
        strncpy(outbound.msgno, msgno, APRS_MSGNO_MAX);
        outbound.msgno[APRS_MSGNO_MAX] = 0;
        outbound.want_ack = true;
    } else {
        gen_msgno(outbound.msgno); // seq 1..999 (RadioFoundry's %999+1): an ACK is always wanted
        outbound.want_ack = true;
    }
    out_freq = channel_freq();
    outbound.tries = 0;
    outbound.acked = false;
    outbound.active = true;
    outbound.next_ms = systime_get_ms(); // the input task sends it at its next tick (aprs_msg_tick)
    aprs_msg_last_out_status = APRS_MSG_STATUS_PENDING;
    return true;
}

void aprs_msg_tick(void)
{
    static int busy_stall = 0;

    uint32_t now = systime_get_ms();

    // Drain ACK queue (one per tick max to not hog radio)
    if (ack_count > 0) {
        ack_send_one();
    }

    // Outbound retries
    if (outbound.active) {
        if (outbound.acked) {
            // ACK came back (handled in aprs_msg_on_packet)
            outbound.active = false;
            aprs_msg_last_out_status = APRS_MSG_STATUS_ACKED;
            return;
        }
        if (aprs_msg_last_out_status == APRS_MSG_STATUS_REJECTED) {
            outbound.active = false;
            return;
        }
        if (aprs_msg_last_out_status == APRS_MSG_STATUS_FAILED) {
            outbound.active = false;
            return;
        }
        // Check if it's time to send/retry
        if ((int32_t)(now - outbound.next_ms) >= 0) {
            if (outbound.tries >= APRS_MSG_TRIES) {
                // The last frame went out and its ACK window is over: no ACK came
                outbound.active = false;
                aprs_msg_last_out_status = APRS_MSG_STATUS_FAILED;
                busy_stall = 0;
            } else if (outbound_send()) {
                busy_stall = 0;
                outbound.tries++;
                outbound.next_ms = now + retry_delay_ms(outbound.tries); // 30 s, 60 s, then the last window
            } else if (!outbound.active) {
                // outbound_send() failed on its own (a malformed info): it already set FAILED
                busy_stall = 0;
            } else {
                // Busy: outbound_send() deferred 1 s; count the stall
                busy_stall++;
                if (busy_stall >= 10) {
                    // Stall cap exceeded: fail
                    outbound.active = false;
                    aprs_msg_last_out_status = APRS_MSG_STATUS_FAILED;
                    busy_stall = 0;
                }
            }
        }
    } else {
        busy_stall = 0;
    }
}

bool aprs_msg_out_get(aprs_msg_out_t *out)
{
    if (!outbound.active) {
        return false;
    }
    *out = outbound;
    return true;
}