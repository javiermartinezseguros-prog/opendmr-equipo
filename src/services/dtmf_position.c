/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 *
 * Service: sharing a GPS position by DTMF, over a plain analog FM channel, no APRS/AX.25 involved (Javier's
 * colleagues have the same DM-32UV but no amateur licence, which APRS on this firmware would need). Two halves:
 *
 * Encoding (TX side, tx_screen_send_dtmf() already does the sending): our own position (position_own(), 1/100000
 * degree) rounded to 1/1000 degree (~100 m; chosen to fit the 16 digit DTMF code tx_screen.h allows, not because
 * finer isn't wanted) into 16 digits:
 *   [0]      'A' (marker: distinguishes this from a colleague's own manually dialled DTMF code)
 *   [1-2]    sender id, 00-99 (no callsign to tell colleagues apart by, so a short number instead)
 *   [3-8]    latitude  (1/1000 deg) + 90000, 6 digits (0 .. 180000)
 *   [9-14]   longitude (1/1000 deg) + 180000, 6 digits (0 .. 360000)
 *   [15]     checksum: the sum of digits [1..14], mod 10
 *
 * Decoding (RX side, the new part): a Goertzel tone detector over the FM receive audio (afrx.h, the same framework
 * NXDN/APRS/DMR-soft share; this one needs no overlay RAM — OVERLAY_NONE — its state is a few bytes of accumulators,
 * nothing like a vocoder or AFSK demod buffer). Runs in the radio task (samples(), afrx.c); only pushes a decoded
 * message into a small ring buffer there (dtmf_position_heard[]), same pattern as aprs_radio.c's own heard() — the
 * UI-facing bits (ui_notify_banner(), sound_play()) happen later, from dtmf_position_tick(), called from the input
 * task (input.c, beside aprs_heard_tick()): never from the radio task itself.
 *
 * DRAFT: written without a compiler and never run against a real DTMF signal. Open points for the first test:
 *   - the Goertzel coefficients (row_coeff_q14[] / col_coeff_q14[], 2*cos(2*pi*f/8000) in Q14) were computed by
 *     hand, not measured against real samples: worth a sanity check against a known tone generator before trusting
 *     a decode;
 *   - ROW_COL_RATIO_MIN_Q7 / SILENCE_FLOOR_SQ / CONFIRM_BLOCKS / MAX_GAP_MS: picked by reasoning about standard
 *     DTMF timing (ITU-T Q.24: >= 40 ms a tone), not measured on this radio's actual receive audio level or noise
 *     floor;
 *   - whether the FM audio path afrx taps is already de-emphasised/filtered enough for 8 tones 697-1633 Hz to come
 *     through cleanly, same open question any DTMF-over-FM design has;
 *   - this and the APRS receiver both want the shared afrx slot on an FM channel; dtmf_rx_update() below simply
 *     yields to APRS if it is already running — fine for Javier's case (his colleagues' channels don't run APRS
 *     anyway), but a channel that wants both at once only gets APRS today.
 */

#include <stdio.h>
#include <string.h>
#include "FreeRTOS.h"
#include "task.h"
#include "afrx.h"
#include "p25_phy.h" // OWN: AFREC_BW_FLAT (despite the name, shared by every non-NXDN receiver, not P25-specific)
#include "vocoder.h"
#include "position.h"
#include "tx_screen.h"
#include "settings.h"
#include "sound.h"
#include "text.h"
#include "ui.h"
#include "widgets.h"
#include "last_heard.h"
#include "codeplug.h"
#include "custom_data.h"
#include "extra_options.h"
#include "systime.h"
#include "radio.h"
#include "dtmf_position.h"

#define DTMF_POSITION_BANNER_MS 10000 // APRS_HEARD_BANNER_MS (aprs_heard.c): the same length seems reasonable here

#define MARKER_DIGIT 11 // 'B': the format of 1/10000 degree ('A', before 13/12/2026, was 1/1000)

#define LAT_BIAS  900000 // +90.0000 deg, 1/10000 deg units (about 11 m), sent in base 16
#define LON_BIAS  1800000 // +180.0000 deg
#define LAT_DIGITS 6
#define LON_DIGITS 6
#define SENDER_DIGITS 2

/* ---- Encoding ---- */

static void put_digits(uint8_t *code, int start, int count, uint32_t value)
{
    for (int i = count - 1; i >= 0; i--) {
        code[start + i] = (uint8_t)(value % 16);
        value /= 16;
    }
}

static uint32_t get_digits(const uint8_t *code, int start, int count)
{
    uint32_t value = 0;

    for (int i = 0; i < count; i++) {
        value = (value * 16) + code[start + i];
    }
    return value;
}

// 1/100000 deg to 1/10000 deg, rounded to the nearest
static int32_t to_e4(int32_t e5)
{
    return (e5 >= 0) ? ((e5 + 5) / 10) : -(((-e5) + 5) / 10);
}

bool dtmf_position_encode(uint8_t sender_id, uint8_t code[DTMF_POSITION_CODE_LENGTH])
{
    int32_t latitude_e5, longitude_e5;
    uint32_t biased_lat, biased_lon;
    uint32_t checksum = 0;

    if (!position_own(&latitude_e5, &longitude_e5)) {
        return false;
    }
    biased_lat = (uint32_t)(to_e4(latitude_e5) + LAT_BIAS);
    biased_lon = (uint32_t)(to_e4(longitude_e5) + LON_BIAS);

    code[0] = MARKER_DIGIT;
    put_digits(code, 1, SENDER_DIGITS, sender_id % 100);
    put_digits(code, 1 + SENDER_DIGITS, LAT_DIGITS, biased_lat);
    put_digits(code, 1 + SENDER_DIGITS + LAT_DIGITS, LON_DIGITS, biased_lon);
    for (int i = 1; i < (DTMF_POSITION_CODE_LENGTH - 1); i++) {
        checksum += code[i];
    }
    code[DTMF_POSITION_CODE_LENGTH - 1] = (uint8_t)(checksum % 16);
    return true;
}

bool dtmf_position_send(uint8_t sender_id)
{
    uint8_t code[DTMF_POSITION_CODE_LENGTH];

    if (!dtmf_position_encode(sender_id, code)) {
        return false;
    }
    return tx_screen_send_dtmf(code);
}

/* ---- How it sends on its own: never, before/after the PTT, or every so many minutes ---- */

const uint16_t dtmf_position_auto_minutes[DTMF_POSITION_AUTO_MODES - 3] = {1, 2, 5, 10, 30};

uint8_t dtmf_position_auto_mode(void)
{
    uint8_t mode = DTMF_POSITION_AUTO_OFF;

    if (!custom_data_read(CUSTOM_DATA_TYPE_DTMF_POSITION_AUTO, &mode, sizeof(mode)) || (mode >= DTMF_POSITION_AUTO_MODES)) {
        return DTMF_POSITION_AUTO_OFF;
    }
    return mode;
}

void dtmf_position_set_auto_mode(uint8_t mode)
{
    if (mode < DTMF_POSITION_AUTO_MODES) {
        (void)custom_data_write(CUSTOM_DATA_TYPE_DTMF_POSITION_AUTO, &mode, sizeof(mode));
    }
}

static uint32_t auto_last_ms; // the last interval send; Before/After never read this, tx_screen.c sends those itself
static volatile bool after_ptt_asked; // DTMF_POSITION_AUTO_AFTER, set by tx_screen.c the moment the PTT is let go

void dtmf_position_after_ptt(void)
{
    after_ptt_asked = true;
}

void dtmf_position_auto_tick(void)
{
    uint8_t mode = dtmf_position_auto_mode();
    uint32_t interval_ms;

    if (after_ptt_asked && !radio_is_transmitting()) {
        after_ptt_asked = false;
        (void)dtmf_position_send(extra_options_dtmf_sender_id());
    }
    if ((mode < 3) || radio_is_transmitting()) {
        return; // Off, Before or After: nothing more to do here (After was handled just above, if it was due)
    }
    interval_ms = (uint32_t)dtmf_position_auto_minutes[mode - 3] * 60000UL;
    if ((systime_get_ms() - auto_last_ms) < interval_ms) {
        return;
    }
    if (dtmf_position_send(extra_options_dtmf_sender_id())) {
        auto_last_ms = systime_get_ms();
    }
}

/* ---- Decoding: the Goertzel tone detector ---- */

// DTMF matrix (ITU-T Q.23/Q.24): rows 697/770/852/941 Hz, columns 1209/1336/1477/1633 Hz, in afrx.c's 8 kHz halves.
// 2 * cos(2*pi*f/8000), Q14 (x16384), same order as the Hz above; computed by hand (see the DRAFT note), not from a
// table or libm
static const int32_t row_coeff_q14[4] = {27981, 26958, 25694, 24227};
static const int32_t col_coeff_q14[4] = {19070, 16311, 13077, 9299};

// code value 0-15 for each (row, col) pair of the matrix above, "0123456789ABCD*#" order
static const uint8_t digit_of[4][4] = {
    {1, 2, 3, 10},  // 'A'
    {4, 5, 6, 11},  // 'B'
    {7, 8, 9, 12},  // 'C'
    {14, 0, 15, 13}, // '*', 0, '#', 'D'
};

#define CONFIRM_BLOCKS 2    // 32 ms halves: 64 ms of a steady tone before a digit is accepted (Q.24: >= 40 ms)
#define MAX_GAP_MS     2000 // a capture older than this without a new digit is dropped, not kept waiting forever
#define ROW_COL_RATIO_MIN_Q7 (192) // the winner must be >= 1.5x (192/128) the runner-up's power in its own group: needs tuning
#define SILENCE_FLOOR_SQ     (10000) // mean x[i]^2 below this (~100 RMS of a 16 bit sample): too quiet to be a tone; needs tuning

#define DTMF_POSITION_HEARD 8 // the ring buffer dtmf_position_tick() drains

typedef struct {
    uint8_t sender_id;
    int32_t latitude_e5;
    int32_t longitude_e5;
} dtmf_position_t;

static dtmf_position_t heard[DTMF_POSITION_HEARD];
static volatile uint32_t heard_n;     // written by the radio task, read by the input task
static uint32_t heard_drained;        // the input task's own copy of how far it has read

static int last_digit = -1;      // the digit the last few blocks agreed on, -1: none
static int confirm_count;
static bool accepted_this_press;
static uint8_t pending[DTMF_POSITION_CODE_LENGTH];
static int pending_len;
static TickType_t last_digit_tick;

static int64_t goertzel_power(const int16_t *x, int n, int32_t coeff_q14)
{
    int64_t s0;
    int64_t s1 = 0;
    int64_t s2 = 0;
    int64_t power;

    for (int i = 0; i < n; i++) {
        s0 = (int64_t)x[i] + (((int64_t)coeff_q14 * s1) >> 14) - s2;
        s2 = s1;
        s1 = s0;
    }
    power = (s1 * s1) + (s2 * s2) - (((int64_t)coeff_q14 * s1 * s2) >> 14);
    return (power < 0) ? 0 : power;
}

// -1: no tone clear enough to call a digit (silence, voice, noise, or two tones at once)
static int classify_block(const int16_t *x, int n)
{
    int64_t rows[4], cols[4];
    int64_t total = 0;
    int best_row = 0, best_col = 0;
    int second_row, second_col;

    for (int i = 0; i < n; i++) {
        total += (int64_t)x[i] * x[i];
    }
    for (int r = 0; r < 4; r++) {
        rows[r] = goertzel_power(x, n, row_coeff_q14[r]);
        if (rows[r] > rows[best_row]) {
            best_row = r;
        }
    }
    for (int c = 0; c < 4; c++) {
        cols[c] = goertzel_power(x, n, col_coeff_q14[c]);
        if (cols[c] > cols[best_col]) {
            best_col = c;
        }
    }
    // Starts away from best_row/best_col: index 0 is not a safe "no second candidate yet" start when best_row/
    // best_col is itself 0 (it would then compare the winner against itself and never find a true runner-up)
    second_row = (best_row == 0) ? 1 : 0;
    second_col = (best_col == 0) ? 1 : 0;
    for (int r = 0; r < 4; r++) {
        if ((r != best_row) && (rows[r] > rows[second_row])) {
            second_row = r;
        }
    }
    for (int c = 0; c < 4; c++) {
        if ((c != best_col) && (cols[c] > cols[second_col])) {
            second_col = c;
        }
    }
    if ((rows[best_row] <= 0) || (cols[best_col] <= 0)) {
        return -1;
    }
    // Too quiet overall to be a deliberate tone (silence, or a very weak signal)
    if ((total / n) < SILENCE_FLOOR_SQ) {
        return -1;
    }
    // The winner must clearly beat the runner-up in its own group (twist / single-tone rejection), Q7 (x128)
    if ((rows[second_row] * ROW_COL_RATIO_MIN_Q7) > (rows[best_row] * 128)) {
        return -1;
    }
    if ((cols[second_col] * ROW_COL_RATIO_MIN_Q7) > (cols[best_col] * 128)) {
        return -1;
    }
    return digit_of[best_row][best_col];
}

static bool decode_message(const uint8_t *code, dtmf_position_t *out)
{
    uint32_t checksum = 0;
    uint32_t biased_lat, biased_lon;

    if (code[0] != MARKER_DIGIT) {
        return false;
    }
    for (int i = 1; i < (DTMF_POSITION_CODE_LENGTH - 1); i++) {
        checksum += code[i];
    }
    if (code[DTMF_POSITION_CODE_LENGTH - 1] != (checksum % 16)) {
        return false;
    }
    out->sender_id = (uint8_t)get_digits(code, 1, SENDER_DIGITS);
    biased_lat = get_digits(code, 1 + SENDER_DIGITS, LAT_DIGITS);
    biased_lon = get_digits(code, 1 + SENDER_DIGITS + LAT_DIGITS, LON_DIGITS);
    out->latitude_e5 = ((int32_t)biased_lat - LAT_BIAS) * 10;
    out->longitude_e5 = ((int32_t)biased_lon - LON_BIAS) * 10;
    return true;
}

static void push_heard(const dtmf_position_t *p)
{
    heard[heard_n % DTMF_POSITION_HEARD] = *p;
    heard_n++;
}

static void accept_digit(int digit)
{
    TickType_t now = xTaskGetTickCount();

    if ((pending_len > 0) && ((now - last_digit_tick) > pdMS_TO_TICKS(MAX_GAP_MS))) {
        pending_len = 0; // gave up on the message in progress: too long a gap
    }
    last_digit_tick = now;
    if (pending_len == 0) {
        if (digit != MARKER_DIGIT) {
            return; // not a marker: not the start of a message, ignore (could be a colleague dialling by hand)
        }
        pending[0] = (uint8_t)digit;
        pending_len = 1;
        return;
    }
    pending[pending_len++] = (uint8_t)digit;
    if (pending_len < DTMF_POSITION_CODE_LENGTH) {
        return;
    }
    dtmf_position_t decoded;

    if (decode_message(pending, &decoded)) {
        push_heard(&decoded);
    }
    pending_len = 0; // whether it decoded or not: wait for the next marker
}

static void rx_init(void)
{
    last_digit = -1;
    confirm_count = 0;
    accepted_this_press = false;
    pending_len = 0;
}

static void samples(int16_t *x, int n)
{
    int digit = classify_block(x, n);

    if (digit == last_digit) {
        if (digit >= 0) {
            confirm_count++;
        }
    } else {
        last_digit = digit;
        confirm_count = (digit >= 0) ? 1 : 0;
    }
    if (digit < 0) {
        accepted_this_press = false; // the tone let go: the next press (even of the same digit) may be accepted
        return;
    }
    if (!accepted_this_press && (confirm_count >= CONFIRM_BLOCKS)) {
        accepted_this_press = true;
        accept_digit(digit);
    }
}

static const afrx_ops_t ops = {
    .bw = AFREC_BW_FLAT,
    .overlay = OVERLAY_NONE, // small accumulators only: no need for the shared overlay RAM APRS/NXDN use
    .rx_init = rx_init,
    .samples = samples,
};

bool dtmf_position_rx_start(void)
{
    return afrx_start(&ops);
}

void dtmf_position_rx_stop(void)
{
    if (afrx_running(&ops)) {
        afrx_stop();
    }
}

bool dtmf_position_listen_enabled(void)
{
    return (settings.bitfield_options & SETTINGS_BIT_DTMF_POSITION) != 0;
}

bool dtmf_position_contact_name(uint32_t id, char out[14])
{
    codeplug_contact_t contact;
    int index = (id == 0) ? 0 : codeplug_contact_find(id, CODEPLUG_CALL_PRIVATE, 0);

    if ((index == 0) || !codeplug_get_contact(index, &contact)) {
        return false;
    }
    codeplug_name_to_string(contact.name, out, 13);
    return out[0] != 0;
}

void dtmf_position_tick(void)
{
    while (heard_drained != heard_n) {
        const dtmf_position_t *p = &heard[heard_drained % DTMF_POSITION_HEARD];
        char title[32];
        char right[32];

        char who[14];

        if (dtmf_position_contact_name(p->sender_id, who)) { // OWN: the name, when there is a contact
            snprintf(title, sizeof(title), "%s %s", text(TEXT_DTMF_POSITION_TITLE), who);
        } else {
            snprintf(title, sizeof(title), "%s %02u", text(TEXT_DTMF_POSITION_TITLE), (unsigned)p->sender_id);
        }
        position_format(right, sizeof(right), p->latitude_e5, p->longitude_e5); // "12.3 km NE", or coordinates
        char name[8];

        snprintf(name, sizeof(name), "#%02u", (unsigned)p->sender_id); // OWN: kept for the team screen
        (void)last_heard_add_aprs(name, true, p->latitude_e5, p->longitude_e5, "");
        ui_notify_banner(title, right, NULL, DTMF_POSITION_BANNER_MS);
        sound_play(SOUND_ACK);
        heard_drained++;
    }
}
