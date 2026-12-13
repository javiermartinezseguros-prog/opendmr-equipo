/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 *
 * Screen: band + subtone finder, "Copiar frecuencia" (TEXT_FREQ_SCAN) on the radio — Baofeng's own name (Frequency
 * Copy) for the same idea, on clones with real wideband hardware. the author's request: a button to find what
 * frequency (VHF or UHF, analog FM) another radio is transmitting with, whether it uses a CTCSS/DCS subtone and
 * which, then save that into a new channel or load it straight into the VFO to answer on it.
 *
 * The two sweeps reuse the radio's own existing ones, not new DSP:
 *   - the carrier sweep steps the receive frequency across the whole VHF or UHF range of the radio (codeplug.c
 *     "bands": 137.0-180.0 / 280.0-520.0 MHz, 10 Hz units) with no tone set, SETTLE_MS a step (spectrum_screen.c's
 *     pattern, radio_signal_raw() replaced here by radio_audio_heard(): the plain noise squelch, no tone to gate it);
 *   - the tone sweep is the exact same idea as the VFO quick menu's "Tone Scan" (vfo_screen.c tone_scan_set() /
 *     tone_scan_step(), TONE_SCAN_MS a tone): each tone of tones.c in turn as the receive tone, radio_audio_heard()
 *     now also needs it to match (settings.analog_filter_level = 1, as there).
 * channel() hands the UI task the frequency/tone being tried (ui.h, ui_tune()): this screen never tunes the radio
 * itself. A key press during either sweep stops it where it is (as the VFO's tone scan does); SK1/SK2 move to the
 * next step. Saving mirrors quick_menu.c's "VFO --> New Chan" (codeplug_write_new_channel(), a free channel number,
 * named "Nuevo canal N") and "Channel --> VFO" (a straight copy into vfo_screen_vfo(), kept out of the name field,
 * then vfo_screen_save() + vfo_screen_show()) — except the new channel here is never added to a zone: the author can do
 * that afterwards from "Add to Zone" like any other channel, to avoid duplicating that logic here.
 *
 * DRAFT: written without a compiler and never run on the radio. Open points for the first test (shared with
 * spectrum_screen.c, which this one copies the sweep timing from):
 *   - SETTLE_MS / TONE_SCAN_MS: whether the synthesizer + squelch are really settled by then;
 *   - whether the speaker should be muted while the carrier sweep runs (it may play noise bursts, like scan.c's
 *     own channel scan already does today — not a new problem, but worth checking once there is real hardware);
 *   - a transmitter sitting mid-band with no subtone at all looks the same to the tone sweep as "never caught the
 *     right one": there is no explicit "no subtone, stop trying" key here beyond pressing a key to stop it, same
 *     limitation the existing VFO quick menu's tone scan already has.
 *
 * OWN (10/12/2026): narrowing the sweep. the author's complaint, after using this for real: covering the whole VHF
 * (137-180 MHz) or, worse, the whole UHF (280-520 MHz, far wider than any one radio actually uses) 25 kHz at a time
 * takes minutes, like a "Baofeng V17 Pro"-style frequency copy never would. Typing a frequency at ST_PICK_BAND
 * (set_center(), same digit_entry_t the VFO screen uses for its own frequency entry) now sets a center the sweep
 * is built around instead of the full band; UP/DOWN there cycle how far from it (SPAN_10HZ). Doing nothing (no
 * digits typed) keeps today's behaviour exactly, full band, no regression. Applies to both sweeps (FM carrier and
 * the P25 control-channel one, SK2): same bounds helper (sweep_low()/sweep_high()), same reason to be slow.
 */

#include <stdio.h>
#include <string.h>
#include "util.h"
#include "widgets.h"
#include "draw.h"
#include "fonts.h"
#include "codeplug.h"
#include "list_screen.h"
#include "radio.h"
#include "tones.h"
#include "vfo_screen.h"
#include "sound.h"
#include "settings.h"
#include "p25_radio.h"
#include "freq_scan_screen.h"
#include "paint.h"

// The hardware's own VHF / UHF ranges (codeplug.c "bands", RADIO_HARDWARE_FREQUENCY_BANDS), 10 Hz units
#define VHF_LOW  13700000
#define VHF_HIGH 18000000
#define UHF_LOW  28000000
#define UHF_HIGH 52000000

#define STEP_10HZ     2500 // 25 kHz a step
#define SETTLE_MS     60   // spectrum_screen.c SETTLE_MS
#define TONE_SCAN_MS  200  // vfo_screen.c TONE_SCAN_MS
#define SAVED_MS      3000 // how long "saved as channel N" stays

// OWN (10/12/2026): SK2 at ST_PICK_BAND, a second kind of sweep that looks for a P25 control channel instead of
// an FM carrier, so finding one doesn't need internet searches or hand-tuning every candidate frequency and
// checking diag_screen.c one by one, as happened the day this was added.
#define P25_STEP_10HZ 1250 // 12.5 kHz: P25 Phase 1's usual channel spacing, finer than the FM sweep's 25 kHz
#define P25_SETTLE_MS 300  // DRAFT, untested on real hardware: control channels resend TSDU often (seen every
                            // tick in the field), but this hasn't been timed against a real sweep yet

// OWN (10/12/2026): a typed center frequency narrows either sweep to +/- one of these, instead of the whole band.
// Same units as rx_freq (10 Hz): 50000 = 0.5 MHz, 200000 = 2 MHz, 500000 = 5 MHz
#define FREQ_DIGITS    8 // xxx.xxxxx MHz, as vfo_screen.c's own frequency entry (FREQ_DIGITS there)
#define FREQ_DOT_AFTER 3
static const uint32_t SPAN_10HZ[] = {50000, 200000, 500000};
#define SPAN_COUNT ((int)(sizeof(SPAN_10HZ) / sizeof(SPAN_10HZ[0])))
#define SPAN_DEFAULT 1 // +/- 2 MHz

typedef enum {
    ST_PICK_BAND,  // LEFT/RIGHT choose VHF or UHF; SK1 starts the carrier sweep, SK2 the P25 control-channel sweep
    ST_BAND_SCAN,  // sweeping; a key stops it
    ST_FOUND,      // stopped on a frequency; SK1 looks for the subtone, SK2 skips it
    ST_TONE_SCAN,  // sweeping tones; a key, or a match, stops it
    ST_P25_SCAN,   // OWN: sweeping for a P25 TSDU (control channel); a key, or a match, stops it
    ST_CAPTURED,   // SK1 saves a new channel, SK2 loads it into the VFO in use
} state_t;

static state_t state;
static codeplug_channel_t channel; // what channel() hands the UI task; not on the UI task stack
static int band;                   // 0 VHF, 1 UHF
static int tone_first, tone_last;  // positions of tones.c covered by the sweep (all of them)
static char saved_text[48];
static bool saved_shown;  // saved_text instead of the usual status line, until its timer (OWN: not counted in draw())
static bool p25_found;    // OWN: ST_CAPTURED came from the P25 sweep, not the FM one (draw(), the save keys)
static uint16_t p25_found_nac;

// OWN (10/12/2026): the narrowed sweep range, typed at ST_PICK_BAND
static digit_entry_t center_entry = {
    .max = FREQ_DIGITS, .dot_after = FREQ_DOT_AFTER, .zero_fill = true, .ok_on_release = true};
static bool narrowed;        // a center frequency was typed and taken: sweep +/- SPAN_10HZ[span_index] around it
static uint32_t center_freq;
static int span_index = SPAN_DEFAULT;

static uint32_t band_low(void)
{
    return (band == 0) ? VHF_LOW : UHF_LOW;
}

static uint32_t band_high(void)
{
    return (band == 0) ? VHF_HIGH : UHF_HIGH;
}

// OWN: the actual sweep bounds — the whole band, unless narrowed around a typed center
static uint32_t sweep_low(void)
{
    uint32_t span;

    if (!narrowed) {
        return band_low();
    }
    span = SPAN_10HZ[span_index];
    return (center_freq > (band_low() + span)) ? (center_freq - span) : band_low();
}

static uint32_t sweep_high(void)
{
    uint32_t high;

    if (!narrowed) {
        return band_high();
    }
    high = center_freq + SPAN_10HZ[span_index];
    return (high > band_high()) ? band_high() : high;
}

// digit_entry_set_t for center_entry: refused (false) outside the band picked with LEFT/RIGHT, same as any other
// digit_entry_handle() refusal — the last digit is offered again instead of losing what was typed
static bool set_center(uint32_t value)
{
    if ((value < band_low()) || (value > band_high())) {
        return false;
    }
    center_freq = value;
    narrowed = true;
    channel.rx_freq = value;
    channel.tx_freq = value;
    return true;
}

static const codeplug_channel_t *current_channel(void)
{
    return &channel;
}

static void base_channel(void)
{
    memset(&channel, 0, sizeof(channel));
    channel.mode = CODEPLUG_MODE_FM;
    channel.rx_tone = CODEPLUG_CSS_NONE;
    channel.tx_tone = CODEPLUG_CSS_NONE;
}

static void start_band_scan(void)
{
    base_channel();
    channel.rx_freq = sweep_low();
    channel.tx_freq = channel.rx_freq;
    settings.analog_filter_level = 0; // any carrier opens the squelch, no tone needed yet
    state = ST_BAND_SCAN;
    radio_set_scanning(true);
    ui_timer_start(SETTLE_MS);
}

// One SETTLE_MS tick of the carrier sweep; true: found (the squelch opened)
static bool band_scan_step(void)
{
    if (radio_audio_heard()) {
        state = ST_FOUND;
        radio_set_scanning(false);
        sound_play(SOUND_ACK);
        return true;
    }
    channel.rx_freq += STEP_10HZ;
    if (channel.rx_freq > sweep_high()) {
        channel.rx_freq = sweep_low();
    }
    channel.tx_freq = channel.rx_freq;
    ui_timer_start(SETTLE_MS);
    return true;
}

static void start_tone_scan(void)
{
    tone_first = 0;
    tone_last = 0;
    for (int p = 1; p < tones_count(); p++) {
        tone_first = (tone_first == 0) ? p : tone_first;
        tone_last = p;
    }
    if (tone_first == 0) { // no tones at all in tones.c: shouldn't happen, skip straight to captured
        channel.rx_tone = CODEPLUG_CSS_NONE;
        channel.tx_tone = CODEPLUG_CSS_NONE;
        state = ST_CAPTURED;
        return;
    }
    channel.rx_tone = tones_at(tone_first);
    settings.analog_filter_level = 1; // the tone now gates the squelch too
    state = ST_TONE_SCAN;
    radio_set_scanning(true);
    ui_timer_start(TONE_SCAN_MS);
}

static bool tone_scan_step(void)
{
    int position;

    if (radio_audio_heard()) {
        channel.tx_tone = channel.rx_tone;
        state = ST_CAPTURED;
        radio_set_scanning(false);
        sound_play(SOUND_ACK);
        return true;
    }
    position = tones_position(channel.rx_tone);
    position = (position >= tone_last) ? tone_first : (position + 1);
    channel.rx_tone = tones_at(position);
    ui_timer_start(TONE_SCAN_MS);
    return true;
}

static void start_p25_scan(void)
{
    base_channel();
    channel.mode = CODEPLUG_MODE_P25;
    codeplug_set_p25_nac(&channel, CODEPLUG_P25_NAC_RX_ANY);
    channel.rx_freq = sweep_low();
    channel.tx_freq = channel.rx_freq;
    p25_found = false;
    p25_radio_diag_clear();
    state = ST_P25_SCAN;
    radio_set_scanning(true);
    ui_timer_start(P25_SETTLE_MS);
}

// One P25_SETTLE_MS tick of the P25 sweep; true: found a control channel (a TSDU decoded here)
static bool p25_scan_step(void)
{
    p25_diag_t diag;

    if (p25_radio_diag(&diag) && (diag.duid == 0x7 /* P25_DUID_TSDU: control-channel signalling */)) {
        codeplug_set_p25_nac(&channel, diag.nac); // lock onto what was actually heard, not "any"
        channel.flag3 |= CODEPLUG_FLAG3_P25_TRUNK;
        p25_found = true;
        p25_found_nac = diag.nac;
        state = ST_CAPTURED;
        radio_set_scanning(false);
        sound_play(SOUND_ACK);
        return true;
    }
    channel.rx_freq += P25_STEP_10HZ;
    if (channel.rx_freq > sweep_high()) {
        channel.rx_freq = sweep_low();
    }
    channel.tx_freq = channel.rx_freq;
    p25_radio_diag_clear();
    ui_timer_start(P25_SETTLE_MS);
    return true;
}

// Mirrors quick_menu.c vfo_to_new_channel(), without adding it to the zone in use
static void save_new_channel(void)
{
    codeplug_channel_t edit = channel;
    char name[CODEPLUG_NAME_LENGTH + 8];
    int number = CODEPLUG_CHANNELS_MIN;

    while ((number <= CODEPLUG_CHANNELS_MAX) && codeplug_channel_in_use(number)) {
        number++;
    }
    edit.libre_dmr_power = (uint8_t)(settings.tx_power_level + 1);
    snprintf(name, sizeof(name), "%s %d", text(TEXT_NEW_CHANNEL), number);
    memset(edit.name, 0xFF, CODEPLUG_NAME_LENGTH);
    memcpy(edit.name, name, MIN(strlen(name), (size_t)CODEPLUG_NAME_LENGTH));
    number = codeplug_write_new_channel(&edit);
    if (number > 0) {
        snprintf(saved_text, sizeof(saved_text), text(TEXT_FREQ_SCAN_SAVED_FMT), number);
    } else {
        snprintf(saved_text, sizeof(saved_text), "%s", text(TEXT_FREQ_SCAN_SAVE_FAILED));
    }
    saved_shown = true;
    ui_timer_start(SAVED_MS);
}

// Mirrors quick_menu.c vfo_to_channel() / channel_to_vfo(): everything but the name (the first 16 bytes)
static void save_to_vfo(void)
{
    int number = vfo_screen_current();
    codeplug_channel_t *v = vfo_screen_vfo(number);

    memcpy((uint8_t *)v + CODEPLUG_NAME_LENGTH, (uint8_t *)&channel + CODEPLUG_NAME_LENGTH,
           sizeof(channel) - CODEPLUG_NAME_LENGTH);
    vfo_screen_save(number);
    vfo_screen_show();
}

static void enter(void *arg)
{
    (void)arg;
    band = 0;
    state = ST_PICK_BAND;
    saved_shown = false;
    p25_found = false;
    narrowed = false;
    span_index = SPAN_DEFAULT;
    digit_entry_stop(&center_entry);
    base_channel();
    channel.rx_freq = band_low();
    channel.tx_freq = channel.rx_freq;
    channel.flag4 |= CODEPLUG_FLAG4_RX_ONLY; // never transmits while picking a band or sweeping
}

static void leave(void)
{
    radio_set_scanning(false);
    digit_entry_stop(&center_entry);
}

static bool handle(const ui_event_t *ev)
{
    if (ev->type == UI_EVENT_TIMER) {
        switch (state) {
        case ST_BAND_SCAN: return band_scan_step();
        case ST_TONE_SCAN: return tone_scan_step();
        case ST_P25_SCAN: return p25_scan_step();
        default:
            if (!saved_shown) {
                return false;
            }
            saved_shown = false;
            return true;
        }
    }
    // OWN: a frequency typed here (press + release, like vfo_screen.c's own entry) narrows the sweep; only offered
    // while picking a band, so it can't swallow the key that stops a sweep in progress
    if ((state == ST_PICK_BAND) && digit_entry_handle(&center_entry, ev, set_center)) {
        return true;
    }
    if (ev->type == UI_EVENT_KEY_PRESS) {
        // A key during a sweep stops it where it is, as the VFO's own tone scan does
        if (state == ST_BAND_SCAN) {
            state = ST_FOUND;
            radio_set_scanning(false);
            return true;
        }
        if (state == ST_TONE_SCAN) {
            state = ST_CAPTURED;
            radio_set_scanning(false);
            return true;
        }
        if (state == ST_P25_SCAN) {
            state = ST_PICK_BAND; // nothing found yet: no frequency worth offering to save
            radio_set_scanning(false);
            base_channel(); // back to FM: ST_PICK_BAND's own invariant, same as a fresh enter()
            channel.rx_freq = band_low();
            channel.tx_freq = channel.rx_freq;
            return true;
        }
        switch (ev->key) {
        case UI_KEY_LEFT:
        case UI_KEY_RIGHT:
            if (state == ST_PICK_BAND) {
                band = 1 - band;
                narrowed = false; // a center typed for the other band wouldn't mean anything here
                channel.rx_freq = band_low();
                channel.tx_freq = channel.rx_freq;
                return true;
            }
            break;
        case UI_KEY_UP:
        case UI_KEY_DOWN:
            // OWN: how far +/- the typed center to sweep; harmless before one is typed, just picks what will apply
            if (state == ST_PICK_BAND) {
                span_index = (span_index + (ev->key == UI_KEY_UP ? 1 : SPAN_COUNT - 1)) % SPAN_COUNT;
                return true;
            }
            break;
        case UI_KEY_RED:
            // OWN: back to the whole band (digit_entry_handle() above already owns RED while typing: entry.count
            // is 0 here)
            if ((state == ST_PICK_BAND) && narrowed) {
                narrowed = false;
                channel.rx_freq = band_low();
                channel.tx_freq = channel.rx_freq;
                return true;
            }
            break;
        case UI_KEY_SK1:
            if (state == ST_PICK_BAND) {
                start_band_scan();
            } else if (state == ST_FOUND) {
                start_tone_scan();
            } else if (state == ST_CAPTURED) {
                // A found P25 control channel keeps RX_ONLY: nothing here transmits on someone else's trunked
                // system (channel_details.c still lets the author turn that off by hand, on purpose)
                if (!p25_found) {
                    channel.flag4 &= (uint8_t)~CODEPLUG_FLAG4_RX_ONLY;
                }
                save_new_channel();
            }
            return true;
        case UI_KEY_SK2:
            if (state == ST_PICK_BAND) {
                start_p25_scan();
                return true;
            }
            if (state == ST_FOUND) {
                channel.rx_tone = CODEPLUG_CSS_NONE;
                channel.tx_tone = CODEPLUG_CSS_NONE;
                state = ST_CAPTURED;
                return true;
            }
            if (state == ST_CAPTURED) {
                if (!p25_found) {
                    channel.flag4 &= (uint8_t)~CODEPLUG_FLAG4_RX_ONLY;
                }
                save_to_vfo();
            }
            return true;
        case UI_KEY_GREEN:
            if (state == ST_PICK_BAND) {
                ui_pop();
            } else {
                enter(NULL); // discards the capture, back to choosing a band
            }
            return true;
        default:
            break;
        }
    }
    list_handle_back(ev);
    return false;
}

// a side key and what it does here
static void side_button(int32_t x, const char *key, text_id_t action, bool main_one)
{
    if (main_one) {
        paint_round_rect(x, 236, 108, 42, CARD_RADIUS, theme_colour(THEME_COLOUR_ACCENT), FB_ALPHA_OPAQUE);
    } else {
        card_box_draw(x, 236, 108, 42, CARD_RADIUS, false, 0);
    }
    draw_text(x + 54, 239, key, &font_roboto12_bold, FONT_ALIGN_CENTER,
              main_one ? THEME_COLOUR_ON_ACCENT : THEME_COLOUR_TEXT_DIM);
    draw_text(x + 54, 254, text(action), &font_roboto17_bold, FONT_ALIGN_CENTER,
              main_one ? THEME_COLOUR_ON_ACCENT : THEME_COLOUR_TEXT);
}

// up to two lines in rows y .. y + h - 1, so a long message is not cut at the screen's edge
static void message(const char *string, int32_t y, int32_t h, theme_colour_t colour)
{
    static const font_t *const fonts[] = {&font_roboto17, &font_roboto14};

    layout_text(string, fonts, 2, WIDGET_SAFE, y, FB_WIDTH - (2 * WIDGET_SAFE), h, colour);
}

static void label_value_card(int32_t y, int32_t h, const char *label, const char *value)
{
    card_draw(y, y + h, CARD_RADIUS, false, 0);
    draw_text(20, y + ((h - font_roboto14.line_height) / 2), label, &font_roboto14, FONT_ALIGN_LEFT,
              THEME_COLOUR_TEXT_DIM);
    draw_text(222, y + ((h - font_roboto20.line_height) / 2), value, &font_roboto20, FONT_ALIGN_RIGHT,
              THEME_COLOUR_TEXT);
}

// VHF / UHF, the frequency the sweep starts from, how much of the band
static void draw_pick_band(void)
{
    static const text_id_t span_label[SPAN_COUNT] = {TEXT_FREQ_SCAN_SPAN_05, TEXT_FREQ_SCAN_SPAN_2,
                                                     TEXT_FREQ_SCAN_SPAN_5};
    char freq_text[32];

    for (int i = 0; i < 2; i++) {
        int32_t x = (i == 0) ? WIDGET_SAFE : 122;

        if (band == i) {
            paint_round_rect(x, 62, 108, 32, CARD_RADIUS, theme_colour(THEME_COLOUR_ACCENT), FB_ALPHA_OPAQUE);
        } else {
            card_box_draw(x, 62, 108, 32, CARD_RADIUS, false, 0);
        }
        draw_text(x + 54, 68, (i == 0) ? "VHF" : "UHF", &font_roboto17_bold, FONT_ALIGN_CENTER,
                  (band == i) ? THEME_COLOUR_ON_ACCENT : THEME_COLOUR_TEXT_DIM);
    }
    card_draw(98, 152, CARD_RADIUS, false, 0);
    draw_text(20, 101, text((narrowed || digit_entry_active(&center_entry)) ? TEXT_FREQ_SCAN_CENTER
                                                                            : TEXT_FREQ_SCAN_FREQ),
              &font_roboto12, FONT_ALIGN_LEFT, THEME_COLOUR_TEXT_DIM);
    draw_text(222, 101, "MHz", &font_roboto12, FONT_ALIGN_RIGHT, THEME_COLOUR_TEXT_DIM);
    if (digit_entry_active(&center_entry)) {
        int32_t width = font_text_width(&font_roboto32_bold, "888.88888");

        digit_entry_draw_font(&center_entry, (FB_WIDTH - width) / 2, 114, &font_roboto32_bold);
    } else {
        digit_entry_format_frequency(channel.rx_freq, freq_text, sizeof(freq_text));
        draw_text(FB_WIDTH / 2, 114, freq_text, &font_roboto32_bold, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT);
    }
    label_value_card(156, 30, text(TEXT_FREQ_SCAN_RANGE),
                     text(narrowed ? span_label[span_index] : TEXT_FREQ_SCAN_FULL_BAND));
    if (saved_shown) {
        message(saved_text, 190, 42, THEME_COLOUR_RX);
    } else {
        message(text(TEXT_FREQ_SCAN_HINT), 190, 42, THEME_COLOUR_TEXT_LABEL);
    }
    side_button(WIDGET_SAFE, "SK1", TEXT_FREQ_SCAN_SK1_SCAN, true);
    side_button(122, "SK2", TEXT_FREQ_SCAN_SK2_P25, false);
}

// sweeping, found or captured: the frequency large, its tone or NAC, what to do
static void draw_result(bool sweeping)
{
    char freq_text[32];
    char tone_text[40];
    theme_colour_t edge = sweeping ? THEME_COLOUR_WARNING : THEME_COLOUR_RX;
    text_id_t status;
    int32_t width;

    card_draw(62, 148, CARD_RADIUS, true, theme_colour(edge));
    draw_text(26, 68, text(TEXT_FREQ_SCAN_FREQ), &font_roboto12, FONT_ALIGN_LEFT, THEME_COLOUR_TEXT_DIM);
    draw_text(222, 68, (channel.rx_freq < UHF_LOW) ? "VHF  MHz" : "UHF  MHz", &font_roboto12, FONT_ALIGN_RIGHT,
              THEME_COLOUR_TEXT_DIM);
    digit_entry_format_frequency(channel.rx_freq, freq_text, sizeof(freq_text));
    width = freq_text_width(&FREQ_STYLE_VFO, freq_text, strlen(freq_text));
    freq_text_draw((FB_WIDTH - width) / 2 + 4, 92, freq_text, &FREQ_STYLE_VFO, THEME_COLOUR_TEXT);

    if (channel.mode == CODEPLUG_MODE_P25) {
        char nac_text[16];
        uint16_t nac = codeplug_p25_nac(&channel);

        if ((nac == CODEPLUG_P25_NAC_RX_ANY) || (nac == 0xF7F)) {
            snprintf(nac_text, sizeof(nac_text), "---");
        } else {
            snprintf(nac_text, sizeof(nac_text), "%03X", nac);
        }
        label_value_card(152, 40, text(TEXT_FREQ_SCAN_NAC), nac_text);
    } else {
        tones_format(channel.rx_tone, tone_text, sizeof(tone_text));
        label_value_card(152, 40, text(TEXT_FREQ_SCAN_TONE),
                         (tone_text[0] != '\0') ? tone_text : text(TEXT_FREQ_SCAN_NO_TONE));
    }

    switch (state) {
    case ST_BAND_SCAN: status = TEXT_FREQ_SCAN_SCANNING; break;
    case ST_FOUND: status = TEXT_FREQ_SCAN_FOUND; break;
    case ST_TONE_SCAN: status = TEXT_FREQ_SCAN_TONE_SCANNING; break;
    case ST_P25_SCAN: status = TEXT_FREQ_SCAN_P25_SCANNING; break;
    default: status = p25_found ? TEXT_FREQ_SCAN_P25_FOUND : TEXT_FREQ_SCAN_CAPTURED; break;
    }
    if (saved_shown) {
        message(saved_text, 195, 40, THEME_COLOUR_RX);
    } else {
        message(text(status), 195, 40, THEME_COLOUR_TEXT_LABEL);
    }

    if (state == ST_FOUND) {
        side_button(WIDGET_SAFE, "SK1", TEXT_FREQ_SCAN_SK1_TONE, true);
        side_button(122, "SK2", TEXT_FREQ_SCAN_SK2_NO_TONE, false);
    } else if (state == ST_CAPTURED) {
        side_button(WIDGET_SAFE, "SK1", TEXT_FREQ_SCAN_SK1_CHANNEL, true);
        side_button(122, "SK2", TEXT_FREQ_SCAN_SK2_VFO, false);
    }
}

static void draw(void)
{
    bars_status_t bar = {0};
    bool sweeping = (state == ST_BAND_SCAN) || (state == ST_TONE_SCAN) || (state == ST_P25_SCAN);

    bar.state = radio_audio_heard() ? BARS_RECEIVING : BARS_IDLE;
    bars_draw_status(&bar);
    header_line_draw(HEADER_LINE_Y, text(TEXT_FREQ_SCAN), NULL);
    if (state == ST_CAPTURED) {
        const char *chip = text(TEXT_FREQ_SCAN_CHIP);

        draw_chip(FB_WIDTH - WIDGET_SAFE - 12 - font_text_width(&font_roboto14, chip), 37, 22, chip, &font_roboto14,
                  THEME_COLOUR_BACKGROUND, THEME_COLOUR_RX);
    }

    if (state == ST_PICK_BAND) {
        draw_pick_band();
        bars_draw_keys(NULL, text(TEXT_UI_BACK));
    } else {
        draw_result(sweeping);
        bars_draw_keys(text(sweeping ? TEXT_TRACK_STOP : TEXT_FREQ_SCAN_AGAIN), text(TEXT_UI_BACK));
    }
}

const ui_screen_t freq_scan_screen = {
    .enter = enter,
    .leave = leave,
    .handle = handle,
    .draw = draw,
    .channel = current_channel,
};
