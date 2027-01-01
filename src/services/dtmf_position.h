/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 *
 * Service: sharing a GPS position by DTMF, over a plain analog FM channel, without APRS (Javier's colleagues have
 * the same DM-32UV but no amateur licence, so they can't use APRS/AX.25 on it). See dtmf_position.c for the wire
 * format, the decoder, and the open points of a design never run on real hardware.
 */

#ifndef DM32_DTMF_POSITION_H
#define DM32_DTMF_POSITION_H

#include <stdbool.h>
#include <stdint.h>

#define DTMF_POSITION_CODE_LENGTH 16 // tx_screen.h's CODEPLUG_DTMF_CODE_LENGTH

// Our own position (position_own()) as a 16 digit DTMF code (tx_screen.h's alphabet: 0-9, 10 'A' .. 13 'D', 14 '*',
// 15 '#'); false: no GPS fix to send. sender_id (0-99): a short way for callsign-less colleagues to tell each other
// apart on the "Last heard"-like notification the decoder end shows.
bool dtmf_position_encode(uint8_t sender_id, uint8_t code[DTMF_POSITION_CODE_LENGTH]);

// Encodes and sends it over the channel or VFO in use (tx_screen_send_dtmf()); false: no fix, or not on FM.
bool dtmf_position_send(uint8_t sender_id);

// Whether the FM channel in use should also listen for one (the Radio Options toggle, settings.h
// SETTINGS_BIT_DTMF_POSITION); radio_rx.c's dtmf_rx_update() is the only caller besides the options screen.
bool dtmf_position_listen_enabled(void);

// Starts or stops the decoder (afrx.h, like aprs_radio.c); want: is_fm() && !transmitting && !scanning && the
// setting above && the APRS receiver isn't already using the shared afrx slot. Returns the new running state.
bool dtmf_position_rx_start(void);
void dtmf_position_rx_stop(void);

// Drains what the decoder found since the last call and shows it (ui_notify_banner()): called from the input task,
// like aprs_heard_tick() (input.c) — never from the radio task itself.
void dtmf_position_tick(void);

// The name of a colleague: the private contact whose number is the colleague number (or the DMR ID); false: none
bool dtmf_position_contact_name(uint32_t id, char out[14]);

// How it sends on its own, besides the manual "Send position" action (channel_actions.c, team_screen.c): never,
// right before the voice (tx_screen.c, same PTT press) or right after letting go of it, or by the clock. Kept in
// its own custom_data block (CUSTOM_DATA_TYPE_DTMF_POSITION_AUTO), not settings.h: the radio itself changes this
// too, from Radio Options, like dtmf_position_listen_enabled()'s bit but needing more than one value.
#define DTMF_POSITION_AUTO_OFF    0
#define DTMF_POSITION_AUTO_BEFORE 1 // tx_screen.c: a preamble, then the voice, same press
#define DTMF_POSITION_AUTO_AFTER  2 // tx_screen.c: right after the PTT is let go
#define DTMF_POSITION_AUTO_MODES  8 // Off, Before, After, and 5 interval choices (dtmf_position_auto_minutes[])

uint8_t dtmf_position_auto_mode(void);        // clamped to a valid DTMF_POSITION_AUTO_* / interval index
void dtmf_position_set_auto_mode(uint8_t mode); // ignored outside 0 .. DTMF_POSITION_AUTO_MODES - 1

// The minutes of interval mode 3 .. DTMF_POSITION_AUTO_MODES - 1: dtmf_position_auto_minutes[mode - 3]
extern const uint16_t dtmf_position_auto_minutes[DTMF_POSITION_AUTO_MODES - 3];

// DTMF_POSITION_AUTO_AFTER: tx_screen.c calls this the moment the PTT is let go (aprs_after_ptt()'s own pattern),
// never dtmf_position_send() itself — that screen is still on its way down and still, as far as the radio is
// concerned, transmitting; dtmf_position_auto_tick() below sends it for real once radio_is_transmitting() clears.
void dtmf_position_after_ptt(void);

// Called once a second (input.c, like dtmf_position_tick()): an interval mode due to send, sends it, and a pending
// dtmf_position_after_ptt() once the radio is off the air. DTMF_POSITION_AUTO_BEFORE never reaches here — tx_screen.c
// sends that one itself, as part of the same PTT press, before this tick could ever run again.
void dtmf_position_auto_tick(void);

#endif
