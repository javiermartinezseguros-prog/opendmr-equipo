/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 *
 * Screen: channel diagnosis. Started as a P25-only screen (one line saying why a P25 channel stayed silent); the author
 * asked for it to work on every mode, mainly to tell apart "wrong frequency" from "right frequency, wrong setting"
 * while hunting for one. What each mode shows:
 *   FM       carrier (the noise squelch, before any tone) against audio (squelch AND tone): carrier with no audio
 *            points at the CTCSS/DCS tone; SK1 toggles Monitor (radio.h) so it can be heard anyway.
 *   P25      as before: signal, NAC set/heard, units, encryption, trunking; SK1 locks onto the NAC actually heard,
 *            or turns P25 trunking on for a control channel. See the long comment this file had for the reasons
 *            (p25_radio_diag(), p25_radio.c): the physical layer always decodes any NAC, the channel's own filter
 *            runs later in unit(), so "NAC heard" is always the true one on air.
 *   NXDN     the same idea as P25, one notch simpler: RAN set/heard; SK1 locks onto the RAN actually heard
 *            (nxdn_radio_diag(), nxdn_radio.c — added for this, same pattern as P25's hook).
 *   DMR      DMR sync (the burst timing, found independently of our colour code: dmr_has_sync(), dmr.h) against a
 *            call decoded (dmr_channel_busy() / dmr_call(): colour code AND destination filters applied). Sync
 *            with no call: likely the wrong colour code, or a talkgroup not in our RX group — no SK1 fix here: DMR
 *            has no "any colour code" receive mode to fall back to (unlike P25's NAC or NXDN's RAN, see
 *            codeplug_colour_code(), codeplug.h), and the real one on air isn't exposed anywhere yet to lock onto.
 *   AM/USB/LSB, M17/YSF/D-STAR   signal only: whether there is something on the frequency at all. No decoding to
 *            judge AM/SSB by (no squelch concept exposed for them either); M17/YSF/D-STAR because this fork hasn't
 *            looked at their receivers closely enough yet to add anything honest beyond the signal reading.
 * Sync/call/carrier/audio seen are latched since the screen opened (or Zero): a live-only flag would blink past
 * between redraws. Left or right key: back. Star: the latches and the P25/NXDN counters back to zero.
 *
 * On purpose, no fix for "encrypted" (P25): the firmware has no decryption of any kind (p25/ never checks ALGID
 * against anything but clear), so there is nothing a button here could set correctly. It would need the network's
 * own key, which the air interface never carries; decoding somebody else's encrypted traffic without their
 * permission is against the law regardless (a police or any other encrypted system).
 *
 * Every string shown here (not the protocol abbreviations: NAC, RAN, CC, HDU, LDU1, LDU2, TSDU, TG) goes through
 * text(), with its own TEXT_DIAG_x id in tools/text/languages/en.json and es.json.
 *
 * DRAFT: written without a compiler; the first build has to be checked (see ../../NOTAS-PROPIAS.md).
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
#include "p25_radio.h"
#include "nxdn_radio.h"
#include "dmr.h"
#include "diag_screen.h"
#include "systime.h"
#include "channel_details.h"
#include "channel_screen.h"
#include "vfo_screen.h"

#define REFRESH_MS 250
#define ROW_Y      65  // first row's top, inside the data card
#define APPLIED_MS 3000 // how long what a fix did stays
#define WEAK_DBM   (-105) // below this nothing can be expected to decode
#define SIGNAL_DBM (-95)  // at or above this a signal should be enough, if it is the kind the radio can get

// What fix_screen() can do about the verdict shown, if anything
typedef enum {
    FIX_NONE,
    FIX_LOCK_NAC,        // P25: another NAC is on the air than the one set: lock onto the one actually heard
    FIX_ENABLE_TRUNKING, // P25: a control channel heard, P25 trunking off on this channel: turn it on
    FIX_LOCK_RAN,        // NXDN: as FIX_LOCK_NAC, for the RAN
    FIX_TOGGLE_MONITOR,  // FM: carrier but no audio: Monitor on (or off, if already on) to hear past the tone
} fix_t;

typedef struct {
    uint8_t mode;
    int16_t dbm;
    // FM
    bool carrier_seen, audio_seen;
    uint16_t tone_set;
    bool monitoring;
    // P25
    bool trunk;
    uint16_t nac_set;
    uint32_t units, other, ldus, lc_bad;
    uint32_t grants_seen, grants_followed, grants_encrypted; // OWN: tsdu()'s grants, whether followed or not
    bool control;
    bool call_active;
    p25_diag_t p25;
    // NXDN
    uint8_t ran_set;
    bool nxdn_call_seen;
    nxdn_diag_t nxdn;
    // DMR
    uint8_t cc_set;
    bool dmr_sync_seen, dmr_call_seen;
    bool dmr_call_now;
    uint32_t dmr_tg, dmr_src;
} view_t;

static view_t shown;
static p25_radio_stats_t p25_base;   // p25_radio_stats when the screen was opened (or star pressed)
static uint32_t nxdn_frames_base, nxdn_other_ran_base;
static bool carrier_latch, audio_latch;      // FM: since opened / star
static bool dmr_sync_latch, dmr_call_latch;  // DMR: since opened / star
static codeplug_channel_t current_channel;   // the last one radio_get_channel() gave (fix_screen() edits a copy)
static bool have_channel;
static bool monitor_ours; // Monitor was turned on by this screen's SK1 (not the user, elsewhere): leave() turns it off
static char applied_text[48]; // set by fix_screen(), shown instead of the usual hint for a few redraws
static bool applied_shown;    // applied_text instead of the verdict (OWN: by time, not counted in draw())
static uint32_t applied_ms;
static int row_h = 20;        // the rows' pitch: less with many of them

// handle() (below) needs this before its per-mode implementations (further down) are in scope
static bool verdict(const view_t *v, char *line1, char *line2, size_t size, fix_t *fix);

static void reset_counters(void)
{
    p25_base = p25_radio_stats;
    p25_radio_diag_clear();
    nxdn_frames_base = nxdn_radio_stats.frames;
    nxdn_other_ran_base = nxdn_radio_stats.other_ran;
    nxdn_radio_diag_clear();
    carrier_latch = audio_latch = false;
    dmr_sync_latch = dmr_call_latch = false;
}

static void read_view(view_t *v)
{
    p25_call_t p25_call;
    p25_radio_stats_t p25_now;
    dmr_call_t call; // not "dmr_call": that shadows the dmr_call() function (dmr.h) below

    memset(v, 0, sizeof(*v));
    v->dbm = (int16_t)radio_signal_dbm();
    have_channel = radio_get_channel(&current_channel);
    if (!have_channel) {
        return;
    }
    v->mode = current_channel.mode;
    switch (v->mode) {
    case CODEPLUG_MODE_FM:
        carrier_latch = carrier_latch || radio_has_carrier();
        audio_latch = audio_latch || radio_audio_heard();
        v->carrier_seen = carrier_latch;
        v->audio_seen = audio_latch;
        v->tone_set = current_channel.rx_tone;
        v->monitoring = radio_monitoring_channel(&current_channel);
        break;
    case CODEPLUG_MODE_P25:
        v->trunk = codeplug_channel_p25_trunk(&current_channel);
        v->nac_set = codeplug_p25_nac(&current_channel);
        p25_now = p25_radio_stats; // volatile read: a copy is enough for a screen
        v->units = p25_now.units - p25_base.units;
        v->other = p25_now.nac_other - p25_base.nac_other;
        v->ldus = p25_now.ldus - p25_base.ldus;
        v->lc_bad = p25_now.lc_bad - p25_base.lc_bad;
        v->grants_seen = p25_now.grants_seen - p25_base.grants_seen;
        v->grants_followed = p25_now.grants_followed - p25_base.grants_followed;
        v->grants_encrypted = p25_now.grants_encrypted - p25_base.grants_encrypted;
        v->control = p25_radio_control_heard();
        v->call_active = p25_radio_call(&p25_call);
        (void)p25_radio_diag(&v->p25);
        v->p25.age_ms = (v->p25.age_ms / 1000u) * 1000u; // whole seconds: fewer redraws for nothing
        break;
    case CODEPLUG_MODE_NXDN: {
        nxdn_call_t nxdn_call;

        v->ran_set = codeplug_nxdn_ran(&current_channel);
        v->units = nxdn_radio_stats.frames - nxdn_frames_base;
        v->other = nxdn_radio_stats.other_ran - nxdn_other_ran_base;
        v->nxdn_call_seen = nxdn_radio_call(&nxdn_call);
        (void)nxdn_radio_diag(&v->nxdn);
        v->nxdn.age_ms = (v->nxdn.age_ms / 1000u) * 1000u;
        break;
    }
    case CODEPLUG_MODE_DMR:
        v->cc_set = codeplug_colour_code(&current_channel);
        dmr_sync_latch = dmr_sync_latch || dmr_has_sync();
        v->dmr_call_now = dmr_channel_busy() && dmr_call(&call);
        dmr_call_latch = dmr_call_latch || v->dmr_call_now;
        v->dmr_sync_seen = dmr_sync_latch;
        v->dmr_call_seen = dmr_call_latch;
        if (v->dmr_call_now) {
            v->dmr_tg = call.tg_or_pc & 0xFFFFFFu;
            v->dmr_src = call.source;
        }
        break;
    default: // AM, USB, LSB, M17, YSF, D-STAR: signal only (see the file comment)
        break;
    }
}

static void enter(void *arg)
{
    (void)arg;
    reset_counters();
    applied_shown = false;
    monitor_ours = false;
    read_view(&shown);
    ui_timer_start(REFRESH_MS);
}

static void leave(void)
{
    if (monitor_ours) {
        radio_monitor(NULL);
        monitor_ours = false;
    }
}

// Applies the fix the last verdict offered, if any. Most fixes touch the running channel only
// (radio_set_channel(), or radio_monitor(): not written to the codeplug); FIX_ENABLE_TRUNKING is the one exception
// (see its own comment below) and is saved like Channel Details does. Does nothing, silently, if there is nothing
// to fix.
static void fix_screen(fix_t fix)
{
    codeplug_channel_t edit;
    p25_diag_t p25_fresh;   // read again here, not the (up to REFRESH_MS old) one in `shown`: as fresh as possible
    nxdn_diag_t nxdn_fresh;

    if ((fix == FIX_NONE) || !have_channel) {
        return;
    }
    if (fix == FIX_TOGGLE_MONITOR) {
        bool on = !radio_monitoring_channel(&current_channel);

        radio_monitor(on ? &current_channel : NULL);
        monitor_ours = on;
        snprintf(applied_text, sizeof(applied_text), "%s", text(on ? TEXT_DIAG_FM_MONITOR_ON : TEXT_DIAG_FM_MONITOR_OFF));
        applied_shown = true;
        applied_ms = systime_get_ms();
        return;
    }
    edit = current_channel;
    switch (fix) {
    case FIX_LOCK_NAC:
        if (!p25_radio_diag(&p25_fresh)) {
            return; // nothing decoded since the last Zero: nothing to lock onto
        }
        codeplug_set_p25_nac(&edit, p25_fresh.nac);
        snprintf(applied_text, sizeof(applied_text), text(TEXT_DIAG_P25_APPLIED_NAC_FMT), p25_fresh.nac);
        break;
    case FIX_ENABLE_TRUNKING: {
        // Saved to the codeplug too (10/12/2026): a live-only edit here was found, on real P25 traffic, to be
        // reverted a couple of seconds later by something that rebuilds the active channel from the saved
        // codeplug; Channel Details (channel_details_current_ref()) already saves this same bit and was
        // confirmed, on the air, to hold. So this fix now goes through that same path instead of radio_set_channel()
        // alone.
        int ref = channel_details_current_ref();
        codeplug_channel_t *target = (ref < 0)   ? vfo_screen_vfo(-1 - ref)
                                      : (ref > 0) ? channel_screen_edit()
                                                  : NULL;

        if (target == NULL) {
            return; // no channel/VFO slot behind what's running: nothing to save
        }
        target->flag3 |= CODEPLUG_FLAG3_P25_TRUNK;
        radio_set_channel(target);
        if (ref < 0) {
            vfo_screen_save(-1 - ref);
        } else {
            codeplug_write_channel(ref, target);
        }
        snprintf(applied_text, sizeof(applied_text), "%s", text(TEXT_DIAG_P25_APPLIED_TRUNK));
        applied_shown = true;
    applied_ms = systime_get_ms();
        return;
    }
    case FIX_LOCK_RAN:
        if (!nxdn_radio_diag(&nxdn_fresh)) {
            return;
        }
        codeplug_set_nxdn_ran(&edit, nxdn_fresh.ran);
        snprintf(applied_text, sizeof(applied_text), text(TEXT_DIAG_NXDN_APPLIED_RAN_FMT), nxdn_fresh.ran);
        break;
    default:
        return;
    }
    radio_set_channel(&edit);
    applied_shown = true;
    applied_ms = systime_get_ms();
}

static bool handle(const ui_event_t *ev)
{
    if (ev->type == UI_EVENT_TIMER) {
        view_t now;
        bool changed;

        read_view(&now);
        changed = (memcmp(&now, &shown, sizeof(now)) != 0);
        shown = now;
        ui_timer_start(REFRESH_MS);
        if (applied_shown && ((systime_get_ms() - applied_ms) >= APPLIED_MS)) {
            applied_shown = false;
            changed = true;
        }
        return changed;
    }
    if (ev->type == UI_EVENT_DATA) {
        return true;
    }
    if (ev->type == UI_EVENT_KEY_PRESS) {
        if (ev->key == UI_KEY_GREEN) {
            ui_pop();
            return false;
        }
        if (ev->key == UI_KEY_STAR) {
            reset_counters();
            return true;
        }
        if (ev->key == UI_KEY_SK1) {
            char l1[48], l2[48];
            fix_t fix = FIX_NONE;

            (void)verdict(&shown, l1, l2, sizeof(l1), &fix);
            fix_screen(fix); // does nothing if fix is FIX_NONE
            return true;
        }
    }
    list_handle_back(ev);
    return false;
}

static const char *duid_name(uint8_t duid)
{
    switch (duid) {
    case 0x0: return "HDU";
    case 0x3: return "TDU";
    case 0x5: return "LDU1";
    case 0x7: return "TSDU";
    case 0xA: return "LDU2";
    case 0xC: return "PDU";
    case 0xF: return "TDULC";
    default: return "?";
    }
}

static bool algid_clear(uint8_t algid)
{
    return (algid == 0x80) || (algid == 0x00); // P25_ALGID_CLEAR, or none
}

// Generic signal-only verdict (AM/USB/LSB/M17/YSF/D-STAR, and the base case before a mode's own checks)
static bool generic_verdict(const view_t *v, char *line1, char *line2, size_t size)
{
    if (v->dbm < WEAK_DBM) {
        snprintf(line1, size, "%s", text(TEXT_DIAG_NO_SIGNAL));
        snprintf(line2, size, "%s", text(TEXT_DIAG_WAIT_ANTENNA));
    } else if (v->dbm >= SIGNAL_DBM) {
        snprintf(line1, size, "%s", text(TEXT_DIAG_SIGNAL_PRESENT));
        snprintf(line2, size, "%s",
                 text(codeplug_mode_is_analog(v->mode) ? TEXT_DIAG_LISTEN : TEXT_DIAG_NO_DETAIL));
    } else {
        snprintf(line1, size, "%s", text(TEXT_DIAG_WEAK_SIGNAL));
        snprintf(line2, size, "%s", text(TEXT_DIAG_WAIT_ANTENNA));
    }
    return true;
}

// generic_verdict(), but for a digital mode (P25/NXDN) that decoded nothing of its own (v->units == 0): a decent
// signal there is worth a more specific line than generic_verdict()'s "there is a signal here", since the mode set
// on the channel plainly isn't what is on the air (wrong digital mode, or an analog signal on a digital channel).
static bool digital_no_decode_verdict(const view_t *v, char *line1, char *line2, size_t size)
{
    if ((v->dbm >= WEAK_DBM) && (v->dbm < SIGNAL_DBM)) {
        return generic_verdict(v, line1, line2, size); // too weak to tell apart from "nothing decoded yet"
    }
    if (v->dbm >= SIGNAL_DBM) {
        snprintf(line1, size, "%s", text(TEXT_DIAG_NOTHING_DECODED));
        line2[0] = '\0';
        return true;
    }
    return generic_verdict(v, line1, line2, size);
}

static bool fm_verdict(const view_t *v, char *line1, char *line2, size_t size, fix_t *fix)
{
    if (!v->carrier_seen) {
        return generic_verdict(v, line1, line2, size);
    }
    if (!v->audio_seen) {
        snprintf(line1, size, "%s", text(TEXT_DIAG_FM_CARRIER_NO_AUDIO));
        snprintf(line2, size, "%s", text(TEXT_DIAG_FM_CHECK_TONE));
        *fix = FIX_TOGGLE_MONITOR;
        return true;
    }
    snprintf(line1, size, "%s", text(TEXT_DIAG_OK));
    return false;
}

static bool p25_verdict(const view_t *v, char *line1, char *line2, size_t size, fix_t *fix)
{
    if (v->units == 0) {
        return digital_no_decode_verdict(v, line1, line2, size);
    }
    if ((v->p25.seen) && (v->nac_set != CODEPLUG_P25_NAC_RX_ANY) && (v->nac_set != 0xF7F) &&
        (v->p25.nac != v->nac_set) && (v->ldus == 0)) {
        snprintf(line1, size, text(TEXT_DIAG_P25_OTHER_NAC_FMT), v->p25.nac);
        snprintf(line2, size, text(TEXT_DIAG_P25_FIX_LOCK_NAC_FMT), v->p25.nac);
        *fix = FIX_LOCK_NAC;
        return true;
    }
    if (v->p25.algid_known && !algid_clear(v->p25.algid)) {
        // No fix: the firmware has no decryption at all (see the file comment at the top)
        snprintf(line1, size, text(TEXT_DIAG_P25_ENC_ALG_FMT), v->p25.algid);
        snprintf(line2, size, "%s", text(TEXT_DIAG_P25_ENC_NO_DECODER));
        return true;
    }
    if ((v->ldus == 0) && v->p25.seen && (v->p25.duid == 0x7)) {
        snprintf(line1, size, "%s", text(TEXT_DIAG_P25_CONTROL_CHANNEL));
        if (v->trunk) {
            snprintf(line2, size, "%s", text(TEXT_DIAG_P25_WAITING_CALL));
        } else {
            snprintf(line2, size, "%s", text(TEXT_DIAG_P25_FIX_TRUNKING));
            *fix = FIX_ENABLE_TRUNKING;
        }
        return !v->trunk;
    }
    if ((v->ldus > 0) && (v->lc_bad > (v->ldus / 2))) {
        snprintf(line1, size, "%s", text(TEXT_DIAG_MANY_ERRORS));
        snprintf(line2, size, "%s", text(TEXT_DIAG_WEAK_NOISY));
        return true;
    }
    snprintf(line1, size, "%s", text(TEXT_DIAG_OK));
    return false;
}

static bool nxdn_verdict(const view_t *v, char *line1, char *line2, size_t size, fix_t *fix)
{
    if (v->units == 0) {
        return digital_no_decode_verdict(v, line1, line2, size);
    }
    if (v->nxdn.seen && (v->ran_set != 0) && (v->nxdn.ran != v->ran_set) && !v->nxdn_call_seen) {
        snprintf(line1, size, text(TEXT_DIAG_NXDN_OTHER_RAN_FMT), v->nxdn.ran);
        snprintf(line2, size, text(TEXT_DIAG_NXDN_FIX_LOCK_RAN_FMT), v->nxdn.ran);
        *fix = FIX_LOCK_RAN;
        return true;
    }
    if (!v->nxdn_call_seen && (v->other > (v->units / 2))) {
        snprintf(line1, size, "%s", text(TEXT_DIAG_MANY_ERRORS));
        snprintf(line2, size, "%s", text(TEXT_DIAG_WEAK_NOISY));
        return true;
    }
    snprintf(line1, size, "%s", text(TEXT_DIAG_OK));
    return false;
}

static bool dmr_verdict(const view_t *v, char *line1, char *line2, size_t size, fix_t *fix)
{
    (void)fix;
    if (!v->dmr_sync_seen) {
        return generic_verdict(v, line1, line2, size);
    }
    if (!v->dmr_call_seen) {
        snprintf(line1, size, "%s", text(TEXT_DIAG_DMR_SYNC_NO_CALL));
        snprintf(line2, size, "%s", text(TEXT_DIAG_DMR_CHECK_CC)); // no fix offered: see the file comment at the top
        return true;
    }
    snprintf(line1, size, "%s", text(TEXT_DIAG_OK));
    return false;
}

// The one line that says what is going on, and the fix for it if there is one (*fix: FIX_NONE if not).
// Returns true if it is a problem (warning colour).
static bool verdict(const view_t *v, char *line1, char *line2, size_t size, fix_t *fix)
{
    *fix = FIX_NONE;
    line2[0] = '\0';
    switch (v->mode) {
    case CODEPLUG_MODE_FM: return fm_verdict(v, line1, line2, size, fix);
    case CODEPLUG_MODE_P25: return p25_verdict(v, line1, line2, size, fix);
    case CODEPLUG_MODE_NXDN: return nxdn_verdict(v, line1, line2, size, fix);
    case CODEPLUG_MODE_DMR: return dmr_verdict(v, line1, line2, size, fix);
    default: return generic_verdict(v, line1, line2, size);
    }
}

static void row(int index, const char *label, const char *value, theme_colour_t colour)
{
    int32_t y = ROW_Y + (index * row_h);
    int32_t label_w = font_text_width(&font_roboto14, label);

    if (index > 0) {
        separator_draw(18, y - 2, FB_WIDTH - 36);
    }
    draw_text(18, y + 1, label, &font_roboto14, FONT_ALIGN_LEFT, THEME_COLOUR_TEXT_DIM);
    // a long value in the smaller font rather than over its label
    draw_text(222, y, value,
              (font_text_width(&font_roboto17, value) <= (196 - label_w)) ? &font_roboto17 : &font_roboto14,
              FONT_ALIGN_RIGHT, colour);
}

// Draws this mode's rows (after row 0, "Signal", already drawn); returns how many it drew in total (1 ..)
static int rows_fm(const view_t *v)
{
    char value[40];

    tones_format(v->tone_set, value, sizeof(value));
    row(1, text(TEXT_DIAG_FM_TONE), (value[0] != '\0') ? value : "--", THEME_COLOUR_TEXT);
    row(2, text(TEXT_DIAG_FM_CARRIER), v->carrier_seen ? text(TEXT_DIAG_SEEN) : text(TEXT_DIAG_NONE_SEEN),
        v->carrier_seen ? THEME_COLOUR_RX : THEME_COLOUR_TEXT_DIM);
    row(3, text(TEXT_DIAG_FM_AUDIO), v->audio_seen ? text(TEXT_DIAG_SEEN) : text(TEXT_DIAG_NONE_SEEN),
        v->audio_seen ? THEME_COLOUR_RX : THEME_COLOUR_TEXT_DIM);
    row(4, text(TEXT_DIAG_FM_MONITOR), text(v->monitoring ? TEXT_ON : TEXT_OFF), THEME_COLOUR_TEXT);
    return 5;
}

static int rows_p25(const view_t *v)
{
    char value[40];

    if ((v->nac_set == CODEPLUG_P25_NAC_RX_ANY) || (v->nac_set == 0xF7F)) {
        snprintf(value, sizeof(value), text(TEXT_DIAG_P25_NAC_ANY_FMT), v->nac_set);
    } else {
        snprintf(value, sizeof(value), text(TEXT_DIAG_P25_NAC_ONLY_FMT), v->nac_set);
    }
    row(1, text(TEXT_DIAG_P25_NAC_SET), value, THEME_COLOUR_TEXT);

    if (v->p25.seen) {
        snprintf(value, sizeof(value), text(TEXT_DIAG_P25_NAC_HEARD_FMT), v->p25.nac, duid_name(v->p25.duid),
                 (unsigned)(v->p25.age_ms / 1000u));
    } else {
        snprintf(value, sizeof(value), "%s", text(TEXT_DIAG_NONE_DECODED));
    }
    row(2, text(TEXT_DIAG_P25_NAC_HEARD), value, v->p25.seen ? THEME_COLOUR_RX : THEME_COLOUR_TEXT_DIM);

    snprintf(value, sizeof(value), text(TEXT_DIAG_P25_UNITS_FMT), (unsigned)v->units, (unsigned)v->other);
    row(3, text(TEXT_DIAG_P25_UNITS), value, THEME_COLOUR_TEXT);

    snprintf(value, sizeof(value), text(TEXT_DIAG_P25_VOICE_FMT), (unsigned)v->ldus, (unsigned)v->lc_bad);
    row(4, text(TEXT_DIAG_P25_VOICE), value, THEME_COLOUR_TEXT);

    if (!v->p25.algid_known) {
        snprintf(value, sizeof(value), "%s", text(TEXT_DIAG_NOT_SEEN_YET));
    } else if (algid_clear(v->p25.algid)) {
        snprintf(value, sizeof(value), "%s", text(TEXT_DIAG_CLEAR));
    } else {
        snprintf(value, sizeof(value), text(TEXT_DIAG_P25_ENCRYPTED_FMT), v->p25.algid);
    }
    row(5, text(TEXT_DIAG_P25_ENCRYPTION), value,
        (v->p25.algid_known && !algid_clear(v->p25.algid)) ? THEME_COLOUR_WARNING : THEME_COLOUR_TEXT);

    // OWN: a control channel's grants, whether we took them or not (dropped a call to filter/lockout/cipher
    // never shows otherwise: this tells "no call happened" from "a call happened but we didn't take it")
    snprintf(value, sizeof(value), text(TEXT_DIAG_P25_GRANTS_FMT), (unsigned)v->grants_seen,
             (unsigned)v->grants_followed, (unsigned)v->grants_encrypted);
    row(6, text(TEXT_DIAG_P25_GRANTS), value, v->grants_seen ? THEME_COLOUR_RX : THEME_COLOUR_TEXT_DIM);

    snprintf(value, sizeof(value), "%s",
             v->trunk ? (v->control ? text(TEXT_DIAG_P25_TRUNK_HEARD) : text(TEXT_DIAG_P25_TRUNK_NOT_HEARD))
                      : text(TEXT_OFF));
    row(7, text(TEXT_DIAG_P25_TRUNKING), value, v->control ? THEME_COLOUR_RX : THEME_COLOUR_TEXT);
    return 8;
}

static int rows_nxdn(const view_t *v)
{
    char value[40];

    if (v->ran_set == 0) {
        snprintf(value, sizeof(value), text(TEXT_DIAG_NXDN_RAN_ANY_FMT), (unsigned)v->ran_set);
    } else {
        snprintf(value, sizeof(value), text(TEXT_DIAG_NXDN_RAN_ONLY_FMT), (unsigned)v->ran_set);
    }
    row(1, text(TEXT_DIAG_NXDN_RAN_SET), value, THEME_COLOUR_TEXT);

    if (v->nxdn.seen) {
        snprintf(value, sizeof(value), text(TEXT_DIAG_NXDN_RAN_HEARD_FMT), (unsigned)v->nxdn.ran,
                 (unsigned)(v->nxdn.age_ms / 1000u));
    } else {
        snprintf(value, sizeof(value), "%s", text(TEXT_DIAG_NONE_DECODED));
    }
    row(2, text(TEXT_DIAG_NXDN_RAN_HEARD), value, v->nxdn.seen ? THEME_COLOUR_RX : THEME_COLOUR_TEXT_DIM);

    snprintf(value, sizeof(value), text(TEXT_DIAG_P25_UNITS_FMT), (unsigned)v->units, (unsigned)v->other);
    row(3, text(TEXT_DIAG_P25_UNITS), value, THEME_COLOUR_TEXT); // same label/format as P25: "units (other x y)"
    return 4;
}

static int rows_dmr(const view_t *v)
{
    char value[40];

    snprintf(value, sizeof(value), "%u", (unsigned)v->cc_set);
    row(1, text(TEXT_DIAG_DMR_CC_SET), value, THEME_COLOUR_TEXT);

    row(2, text(TEXT_DIAG_DMR_SYNC), v->dmr_sync_seen ? text(TEXT_DIAG_SEEN) : text(TEXT_DIAG_NONE_SEEN),
        v->dmr_sync_seen ? THEME_COLOUR_RX : THEME_COLOUR_TEXT_DIM);

    if (v->dmr_call_now) {
        snprintf(value, sizeof(value), text(TEXT_DIAG_DMR_CALL_FMT), (unsigned)v->dmr_tg, (unsigned)v->dmr_src);
    } else {
        snprintf(value, sizeof(value), "%s",
                 v->dmr_call_seen ? text(TEXT_DIAG_SEEN) : text(TEXT_DIAG_NONE_SEEN));
    }
    row(3, text(TEXT_DIAG_DMR_CALL), value, v->dmr_call_seen ? THEME_COLOUR_RX : THEME_COLOUR_TEXT_DIM);
    return 4;
}

// up to two lines, so a long sentence is not cut at the screen's edge
static void sentence(const char *string, int32_t y, int32_t h, theme_colour_t colour)
{
    static const font_t *const fonts[] = {&font_roboto17, &font_roboto14};

    layout_text(string, fonts, 2, 24, y, 202, h, colour);
}

static void draw(void)
{
    bars_status_t bar = {0};
    char value[40];
    char line1[48];
    char line2[48];
    const view_t *v = &shown;
    bool problem = false;
    fix_t fix = FIX_NONE;
    int rows;
    int32_t y, h;
    theme_colour_t edge;

    bar.state = (v->call_active || v->dmr_call_now || (codeplug_mode_is_analog(v->mode) && v->audio_seen))
                    ? BARS_RECEIVING
                    : BARS_IDLE;
    bars_draw_status(&bar);
    header_line_draw(HEADER_LINE_Y, text(TEXT_DIAG), NULL);
    if (have_channel) {
        const char *mode = codeplug_mode_name(v->mode);

        draw_chip(FB_WIDTH - WIDGET_SAFE - 12 - font_text_width(&font_roboto14, mode), 37, 22, mode, &font_roboto14,
                  THEME_COLOUR_ON_ACCENT, THEME_COLOUR_ACCENT);
    }

    switch (v->mode) { // known before drawing: the card goes under the rows
    case CODEPLUG_MODE_FM: rows = 5; break;
    case CODEPLUG_MODE_P25: rows = 8; break;
    case CODEPLUG_MODE_NXDN:
    case CODEPLUG_MODE_DMR: rows = 4; break;
    default: rows = 1; break;
    }
    row_h = (rows > 5) ? 18 : 22;
    y = ROW_Y + (rows * row_h);
    card_draw(62, y + 1, CARD_RADIUS, false, 0);

    snprintf(value, sizeof(value), "%d dBm", v->dbm);
    row(0, text(TEXT_DIAG_SIGNAL), value, THEME_COLOUR_TEXT);
    switch (v->mode) {
    case CODEPLUG_MODE_FM: (void)rows_fm(v); break;
    case CODEPLUG_MODE_P25: (void)rows_p25(v); break;
    case CODEPLUG_MODE_NXDN: (void)rows_nxdn(v); break;
    case CODEPLUG_MODE_DMR: (void)rows_dmr(v); break;
    default: break;
    }

    // the verdict (or what a fix just did) in a card of its own, down to the soft keys
    y += 4;
    h = 280 - y;
    if (h > 90) {
        h = 90;
    }
    if (applied_shown) {
        line2[0] = '\0';
        snprintf(line1, sizeof(line1), "%s", applied_text);
    } else {
        problem = verdict(v, line1, line2, sizeof(line1), &fix);
    }
    edge = problem ? THEME_COLOUR_WARNING : THEME_COLOUR_RX;
    card_draw(y, y + h, CARD_RADIUS, true, theme_colour(edge));
    if (line2[0] == '\0') {
        sentence(line1, y + 2, h - 4, edge);
    } else {
        sentence(line1, y + 1, (h - 2) / 2, edge);
        sentence(line2, y + 1 + ((h - 2) / 2), (h - 2) / 2,
                 (fix != FIX_NONE) ? THEME_COLOUR_ACCENT : THEME_COLOUR_TEXT_LABEL);
    }

    bars_draw_keys((fix != FIX_NONE) ? text(TEXT_DIAG_KEY_FIX) : text(TEXT_DIAG_KEY_ZERO), text(TEXT_UI_BACK));
}
const ui_screen_t diag_screen = {
    .enter = enter,
    .leave = leave,
    .handle = handle,
    .draw = draw,
};
