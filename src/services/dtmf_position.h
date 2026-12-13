/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 *
 * Service: sharing a GPS position by DTMF, over a plain analog FM channel, without APRS (the author's colleagues have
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

#endif
