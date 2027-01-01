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

// APRS packets (APRS 1.0.1) in a received AX.25 UI frame: who sent it, the position (uncompressed, compressed, Mic-E)
// and its text (the comment, a status, a message). No OS, no hardware; also built on the PC (tools/aprs/c).
#ifndef APRS_PARSE_H
#define APRS_PARSE_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#define APRS_CALL_MAX      10 // "BG8AM-15" and its 0
#define APRS_TEXT_MAX      68 // the text kept (UTF-8, cut on a character), and its 0
#define APRS_MSG_TEXT_MAX  67 // a message's text (APRS 1.0.1 ch. 14)
#define APRS_MSGNO_MAX     5  // a message number's characters, without the 0
#define APRS_ADDRESSEE_LEN 9  // the addressee field's characters, padded with spaces
#define APRS_NAME_MAX      9  // an object / item name's characters, without the 0

// The kind of packet (RadioFoundry's aprs_fmt.h): what the info field starts with
typedef enum {
    APRS_T_UNKNOWN = 0,
    APRS_T_POSITION,
    APRS_T_MICE,
    APRS_T_OBJECT,
    APRS_T_ITEM,
    APRS_T_STATUS,
    APRS_T_MESSAGE,
    APRS_T_THIRD_PARTY,
    APRS_T_QUERY,
    APRS_T_WEATHER,
    APRS_T_TELEMETRY,
    APRS_T_OTHER,
} aprs_type_t;

typedef struct {
    char call[APRS_CALL_MAX];
    bool has_position;
    int32_t lat_e6;  // micro degrees, north +
    int32_t lon_e6;  // east +
    char symbol[2];  // the symbol table and code ('/', '>': a car)
    char text[APRS_TEXT_MAX];
    aprs_type_t type;               // the kind of packet
    bool messaging;                 // the station takes messages ('=' / '@' position)
    bool killed;                    // an object / item killed ('_')
    char name[APRS_NAME_MAX + 1];   // object / item name, trailing spaces removed
    char addressee[APRS_CALL_MAX];  // message: who it is for, trailing spaces removed
    char msgno[APRS_MSGNO_MAX + 1]; // message: its number, "" if none
    bool ack;                       // the message is an acknowledgement of msgno
    bool rej;                       // ... a rejection of msgno
    bool repeated;                  // a digipeater in the path has repeated it (its H bit)
    bool sat_repeated;              // ... the ISS / a satellite alias or callsign (ARISS, APRSAT, RS0ISS...): heard
                                    // by satellite, the closest to a delivery note an unconnected UI frame gets
} aprs_packet_t;

// false: not an APRS packet of a kind kept (unknown / other, or broken)
bool aprs_parse(const uint8_t *frame, int length, aprs_packet_t *out);

// The information fields we send (RadioFoundry's aprs_fmt.c): lengths written, 0 if it doesn't fit max (with its 0)
size_t aprs_build_status(const char *text, char *out, size_t max); // ">text"
size_t aprs_build_message(const char *addressee, const char *text, const char *msgno, char *out,
                          size_t max); // ":ADDRESSEE:text{msgno" (msgno NULL / "": none)
size_t aprs_build_ack(const char *addressee, const char *msgno, bool reject, char *out,
                      size_t max); // ":ADDRESSEE:ack12345" / "rej..."

#endif
