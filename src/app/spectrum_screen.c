/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 *
 * Screen: spectrum (band scope). The receiver is stepped over BINS frequencies around the one the radio was on
 * (the screen under this one), SETTLE_MS on each, and the signal strength read at each is drawn as a bar. The screen
 * does not tune the radio itself: channel() hands the UI task the frequency of the bin being measured (ui.h, ui_tune()).
 * Keys: left / right move the marker, up / down change the step (6.25 / 12.5 / 25 kHz), red or green: back. The
 * marker's frequency and level, and the strongest bin, are written under the plot: to tune a peak, type it in the VFO.
 *
 * DRAFT: written without a compiler and never run on the radio. Open points for the first test:
 *   - SETTLE_MS: how long the synthesizer + RSSI need after a retune (25 ms is the radio task's reading period);
 *   - the speaker may play noise while it sweeps (to check; a mute may be needed);
 *   - radio_signal_raw() scale: assumed the same as radio_signal() (dBm = value - 177 VHF, - 167 UHF; radio.h).
 *
 * The title and "Peak" text go through text() (TEXT_SPECTRUM, TEXT_SPECTRUM_PEAK_FMT in en.json / es.json); the
 * step names and "< >" key hint are numbers/units/symbols and are not, same as frequencies elsewhere in the UI.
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
#include "spectrum_screen.h"
#include "waterfall.h"

#define BINS       WATERFALL_BINS
#define BIN_W      2   // pixels per bin: 220 wide
#define PLOT_X     10
#define PLOT_Y     66
#define PLOT_H     70
#define FALL_Y     147  // the waterfall: a row a sweep, the newest on top
#define FALL_ROW_H 4
#define DBM_TOP    (-50)
#define DBM_BOTTOM (-130)
#define SETTLE_MS  60
#define REDRAW_EVERY 6 // bins between redraws: a screen redraw costs more than a measurement

static const uint16_t steps_x10hz[] = {625, 1250, 2500}; // 6.25, 12.5, 25 kHz in 10 Hz units
static const char *const step_names[] = {"6.25 kHz", "12.5 kHz", "25 kHz"};

static codeplug_channel_t spectrum_home;    // the channel the radio was on when the screen opened
static codeplug_channel_t spectrum_probe;   // what channel() hands the UI task: FM, receive only, at the bin being measured
static uint32_t center;            // 10 Hz units
static uint8_t step_index = 1;
static int bin;                    // the bin being measured now
static int marker = BINS / 2;
static uint8_t level[BINS];        // raw readings (0 = not measured yet)
static uint32_t sweeps;

static uint32_t bin_frequency(int index)
{
    int32_t offset = (int32_t)(index - (BINS / 2)) * (int32_t)steps_x10hz[step_index];

    return (uint32_t)((int32_t)center + offset);
}

static int dbm_of(uint8_t raw, uint32_t frequency)
{
    // radio.h: dBm = value - 177 on VHF, - 167 on UHF
    return (int)raw - ((radio_band_of(frequency) == 2) ? 167 : 177);
}

static void aim(int index)
{
    spectrum_probe.rx_freq = bin_frequency(index);
    spectrum_probe.tx_freq = spectrum_probe.rx_freq;
}

static const codeplug_channel_t *channel(void)
{
    return &spectrum_probe;
}

static void restart(void)
{
    memset(level, 0, sizeof(level));
    bin = 0;
    sweeps = 0;
    waterfall_clear();
    aim(bin);
}

static void enter(void *arg)
{
    (void)arg;
    if (!radio_get_channel(&spectrum_home)) {
        memset(&spectrum_home, 0, sizeof(spectrum_home));
        spectrum_home.rx_freq = 43000000; // 430.000 MHz: nothing was tuned
    }
    center = spectrum_home.rx_freq;
    spectrum_probe = spectrum_home;
    spectrum_probe.mode = CODEPLUG_MODE_FM;
    spectrum_probe.rx_tone = CODEPLUG_CSS_NONE;
    spectrum_probe.tx_tone = CODEPLUG_CSS_NONE;
    spectrum_probe.flag4 |= CODEPLUG_FLAG4_RX_ONLY; // never transmits
    marker = BINS / 2;
    restart();
    radio_set_scanning(true);
    ui_timer_start(SETTLE_MS);
}

static void leave(void)
{
    radio_set_scanning(false); // the screen under this one sets its own timer; a stray tick of this one is ignored
}

static bool handle(const ui_event_t *ev)
{
    if (ev->type == UI_EVENT_TIMER) {
        bool redraw;

        level[bin] = radio_signal_raw(); // the reading of the bin tuned during the last SETTLE_MS
        bin++;
        if (bin >= BINS) {
            bin = 0;
            sweeps++;
            waterfall_push(level);
        }
        aim(bin);
        ui_timer_start(SETTLE_MS);
        redraw = ((bin % REDRAW_EVERY) == 0);
        return redraw;
    }
    if (ev->type == UI_EVENT_KEY_PRESS) {
        switch (ev->key) {
        case UI_KEY_LEFT:
            if (marker > 0) {
                marker--;
            }
            return true;
        case UI_KEY_RIGHT:
            if (marker < BINS - 1) {
                marker++;
            }
            return true;
        case UI_KEY_UP:
            if (step_index < (sizeof(steps_x10hz) / sizeof(steps_x10hz[0])) - 1) {
                step_index++;
                restart();
            }
            return true;
        case UI_KEY_DOWN:
            if (step_index > 0) {
                step_index--;
                restart();
            }
            return true;
        case UI_KEY_GREEN:
        case UI_KEY_RED:
            ui_pop();
            return false;
        default:
            break;
        }
    }
    return false;
}

static int y_of_dbm(int dbm)
{
    int clamped = dbm;

    if (clamped > DBM_TOP) {
        clamped = DBM_TOP;
    }
    if (clamped < DBM_BOTTOM) {
        clamped = DBM_BOTTOM;
    }
    return PLOT_Y + (((DBM_TOP - clamped) * PLOT_H) / (DBM_TOP - DBM_BOTTOM));
}

// The last sweeps (waterfall.c): runs of one level filled at once; the noise is left as the card
static void draw_waterfall(void)
{
    static const theme_colour_t colours[WATERFALL_LEVELS] = {
        THEME_COLOUR_TEXT_DIM, THEME_COLOUR_TEXT_DIM, THEME_COLOUR_RX, THEME_COLOUR_WARNING, THEME_COLOUR_ACCENT};

    for (int row = 0; row < WATERFALL_ROWS; row++) {
        int start = 0;

        for (int i = 1; i <= BINS; i++) {
            if ((i == BINS) || (waterfall_level(row, i) != waterfall_level(row, start))) {
                uint8_t value = waterfall_level(row, start);

                if (value != 0) {
                    draw_fill_rect(PLOT_X + (start * BIN_W), FALL_Y + (row * FALL_ROW_H), (i - start) * BIN_W,
                                   FALL_ROW_H, colours[value]);
                }
                start = i;
            }
        }
    }
}

static void draw(void)
{
    static const int16_t grid[] = {-70, -90, -110};
    bars_status_t bar = {0};
    char text_line[48];
    int strongest = -1;
    int i;
    uint32_t frequency;
    int32_t marker_x = PLOT_X + (marker * BIN_W);
    const char *step = step_names[step_index];

    bars_draw_status(&bar);
    header_line_draw(HEADER_LINE_Y, text(TEXT_SPECTRUM), NULL);
    chip_draw(FB_WIDTH - WIDGET_SAFE - chip_width(ICONS_COUNT, step, &font_roboto14), 36, step, &font_roboto14,
              THEME_COLOUR_ACCENT, false);

    // the plot: the level lines, where the marker is, the bars, the marker's one in the accent colour; bins not
    // measured yet stay empty
    card_draw(62, 141, CARD_RADIUS, false, 0);
    card_draw(144, 213, CARD_RADIUS, false, 0);
    for (i = 0; i < 3; i++) {
        int y = y_of_dbm(grid[i]);

        for (int x = PLOT_X + 2; x < (PLOT_X + (BINS * BIN_W) - 2); x += 6) {
            draw_hline(x, y, 3, THEME_COLOUR_LINE);
        }
        snprintf(text_line, sizeof(text_line), "%d", grid[i]);
        draw_text(226, y - 13, text_line, &font_roboto12, FONT_ALIGN_RIGHT, THEME_COLOUR_TEXT_DIM);
    }
    for (int y = PLOT_Y; y < (PLOT_Y + PLOT_H); y += 6) {
        draw_fill_rect(marker_x, y, 1, 3, THEME_COLOUR_ACCENT);
    }
    for (i = 0; i < BINS; i++) {
        int top;

        if (level[i] == 0) {
            continue;
        }
        top = y_of_dbm(dbm_of(level[i], bin_frequency(i)));
        draw_fill_rect(PLOT_X + (i * BIN_W), top, BIN_W, (PLOT_Y + PLOT_H) - top,
                       (i == marker) ? THEME_COLOUR_ACCENT : THEME_COLOUR_RX);
        if ((strongest < 0) || (level[i] > level[strongest])) {
            strongest = i;
        }
    }
    // The sweep position
    draw_fill_rect(PLOT_X + (bin * BIN_W), PLOT_Y + PLOT_H + 1, BIN_W, 2, THEME_COLOUR_WARNING);
    draw_waterfall();
    draw_fill_rect(marker_x, FALL_Y - 2, BIN_W, 2, THEME_COLOUR_ACCENT); // where the marker is, on the waterfall

    // The marker's frequency and level
    frequency = bin_frequency(marker);
    card_draw(215, 256, CARD_RADIUS, true, theme_colour(THEME_COLOUR_ACCENT));
    digit_entry_format_frequency(frequency, text_line, sizeof(text_line));
    draw_text(26, 223, text_line, &font_roboto24_bold, FONT_ALIGN_LEFT, THEME_COLOUR_TEXT);
    if (level[marker] != 0) {
        snprintf(text_line, sizeof(text_line), "%d dBm", dbm_of(level[marker], frequency));
        draw_text(222, 227, text_line, &font_roboto17_bold, FONT_ALIGN_RIGHT, THEME_COLOUR_TEXT_LABEL);
    }
    // The strongest bin of the sweep
    card_draw(259, 280, CARD_RADIUS, false, 0);
    if (strongest >= 0) {
        char freq_text[32];

        digit_entry_format_frequency(bin_frequency(strongest), freq_text, sizeof(freq_text));
        snprintf(text_line, sizeof(text_line), text(TEXT_SPECTRUM_PEAK_FMT), freq_text,
                 dbm_of(level[strongest], bin_frequency(strongest)));
        draw_text(FB_WIDTH / 2, 261, text_line, &font_roboto14, FONT_ALIGN_CENTER, THEME_COLOUR_RX);
    }
    bars_draw_keys(text(TEXT_SPECTRUM_MOVE), text(TEXT_UI_BACK));
}

const ui_screen_t spectrum_screen = {
    .enter = enter,
    .leave = leave,
    .handle = handle,
    .draw = draw,
    .channel = channel,
};
