// OWN: see data_screen.h. LEFT / RIGHT: the decoder; UP / DOWN: earlier messages; GREEN / RED: back.

#include <stdio.h>
#include <string.h>
#include "widgets.h"
#include "draw.h"
#include "fonts.h"
#include "codeplug.h"
#include "radio.h"
#include "data_radio.h"
#include "data_screen.h"

#define POLL_MS 250
#define LINE_CHARS 24
#define LINES 9

static codeplug_channel_t probe;
static uint32_t frequency;
static uint8_t mode = DATA_RADIO_POCSAG;
static unsigned back;
static uint32_t shown;
static char message[DATA_RADIO_TEXT];

// data_rx.h's dr_acars_byte() lays the raw frame out as 7 chars of address, a space, 2 chars of label, a space,
// then the free text (its own CRC/sync bytes already stripped) - split those apart here for display only, OWN.
typedef struct {
    char tail[8];
    char label[3];
    const char *text;
} acars_fields_t;

static bool acars_parse(const char *msg, size_t length, acars_fields_t *out)
{
    size_t n = 0;

    if (length < 11) {
        return false;
    }
    for (size_t i = 0; (i < 7) && (msg[i] != ' '); i++) {
        out->tail[n++] = msg[i];
    }
    out->tail[n] = 0;
    out->label[0] = msg[8];
    out->label[1] = msg[9];
    out->label[2] = 0;
    out->text = &msg[11];
    return true;
}

// Only the labels we can name with confidence (ARINC 620/618); an unlisted one just shows its code, OWN.
static const char *acars_label_name(const char *label)
{
    static const struct {
        char code[3];
        text_id_t id;
    } table[] = {
        {"H1", TEXT_DATA_ACARS_H1}, {"Q0", TEXT_DATA_ACARS_Q0}, {"SA", TEXT_DATA_ACARS_SA},
        {"B9", TEXT_DATA_ACARS_B9}, {"5Z", TEXT_DATA_ACARS_5Z},
    };

    for (size_t i = 0; i < sizeof(table) / sizeof(table[0]); i++) {
        if ((label[0] == table[i].code[0]) && (label[1] == table[i].code[1])) {
            return text(table[i].id);
        }
    }
    return NULL;
}

static void aim(void)
{
    probe.mode = (mode == DATA_RADIO_ACARS) ? CODEPLUG_MODE_AM : CODEPLUG_MODE_FM;
    probe.flag4 |= CODEPLUG_FLAG4_RX_ONLY; // never transmits
    back = 0;
    shown = 0;
    radio_data_rx(mode);
}

static const codeplug_channel_t *channel(void)
{
    return &probe;
}

static void enter(void *arg)
{
    (void)arg;
    if (!radio_get_channel(&probe)) {
        memset(&probe, 0, sizeof(probe));
        probe.rx_freq = 13155000; // 131.550 MHz: nothing was tuned
    }
    frequency = probe.rx_freq;
    probe.tx_freq = frequency;
    probe.rx_tone = CODEPLUG_CSS_NONE;
    probe.tx_tone = CODEPLUG_CSS_NONE;
    probe.aprs_config_index = 0;
    probe.sql = 21; // the speaker stays quiet
    aim();
    ui_timer_start(POLL_MS);
}

static void leave(void)
{
    radio_data_rx(DATA_RADIO_OFF);
}

static bool handle(const ui_event_t *ev)
{
    if (ev->type == UI_EVENT_TIMER) {
        uint32_t now = data_radio_count();
        bool redraw = (now != shown);

        shown = now;
        ui_timer_start(POLL_MS);
        return redraw;
    }
    if (ev->type != UI_EVENT_KEY_PRESS) {
        return false;
    }
    switch (ev->key) {
    case UI_KEY_LEFT:
        mode = (mode == DATA_RADIO_ACARS) ? DATA_RADIO_POCSAG : (uint8_t)(mode - 1);
        aim();
        return true;
    case UI_KEY_RIGHT:
        mode = (mode == DATA_RADIO_POCSAG) ? DATA_RADIO_ACARS : (uint8_t)(mode + 1);
        aim();
        return true;
    case UI_KEY_UP:
        if ((back + 1 < DATA_RADIO_MESSAGES) && (back + 1 < shown)) {
            back++;
        }
        return true;
    case UI_KEY_DOWN:
        if (back > 0) {
            back--;
        }
        return true;
    case UI_KEY_GREEN:
    case UI_KEY_RED:
        ui_pop();
        return false;
    default:
        return false;
    }
}

static void draw(void)
{
    static const char *const names[] = {"ACARS (AM)", "VDL2", "POCSAG"};
    bars_status_t bar = {0};
    char line[48];
    char number[24];

    bars_draw_status(&bar);
    header_line_draw(HEADER_LINE_Y, text(TEXT_DATA_RX), NULL);
    card_draw(62, 108, CARD_RADIUS, false, 0);
    draw_text(FB_WIDTH / 2, 66, names[mode - 1], &font_roboto17_bold, FONT_ALIGN_CENTER, THEME_COLOUR_ACCENT);
    digit_entry_format_frequency(frequency, number, sizeof(number));
    draw_text(FB_WIDTH / 2, 87, number, &font_roboto14, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT);
    card_draw(112, 280, CARD_RADIUS, false, 0);
    if (!data_radio_message(back, message)) {
        draw_text(FB_WIDTH / 2, 180, text(TEXT_DATA_WAITING), &font_roboto17, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT_DIM);
    } else {
        size_t length = strlen(message);
        acars_fields_t fields;
        bool acars = (mode == DATA_RADIO_ACARS) && acars_parse(message, length, &fields);
        const char *body = acars ? fields.text : message;
        int body_lines = LINES - (acars ? 1 : 0);

        snprintf(line, sizeof(line), "%lu / %lu", (unsigned long)(shown - back), (unsigned long)shown);
        draw_text(222, 116, line, &font_roboto12, FONT_ALIGN_RIGHT, THEME_COLOUR_TEXT_DIM);
        if (acars) {
            const char *name = acars_label_name(fields.label);

            if (name) {
                snprintf(line, sizeof(line), "%s  %s %s", fields.tail, fields.label, name);
            } else {
                snprintf(line, sizeof(line), "%s  %s", fields.tail, fields.label);
            }
            draw_text_fitted(16, 132, line, &font_roboto14, 208, THEME_COLOUR_ACCENT);
        }
        length = strlen(body);
        for (int i = 0; (i < body_lines) && ((size_t)i * LINE_CHARS < length); i++) {
            snprintf(line, sizeof(line), "%.*s", LINE_CHARS, &body[i * LINE_CHARS]);
            draw_text_fitted(16, 132 + ((i + (acars ? 1 : 0)) * 16), line, &font_roboto14, 208, THEME_COLOUR_TEXT);
        }
    }
    bars_draw_keys(text(TEXT_UI_OK), text(TEXT_UI_BACK));
}

const ui_screen_t data_screen = {
    .enter = enter,
    .leave = leave,
    .handle = handle,
    .draw = draw,
    .channel = channel,
};
