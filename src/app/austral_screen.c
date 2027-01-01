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

/*
 * OpenDMR, screen: Austral's brand splash (austral_screen.h). A Southern Cross, the "AUSTRAL" wordmark and the
 * version line (austral_version.h), drawn with theme colours so it reads in whichever theme the radio is set to.
 * Shown first at every power-on, for AUSTRAL_SPLASH_MS or until a key is pressed; main.c gives it, before
 * ui_start(), the screen it would otherwise have put on top (the PIN screen, the lock screen, the FM radio, the
 * user's own custom boot image...) so that one takes over once the splash is done.
 */

#include <stddef.h>
#include <stdio.h>
#include "framebuffer.h"
#include "draw.h"
#include "fonts.h"
#include "theme.h"
#include "display.h"
#include "ui.h"
#include "austral_version.h"
#include "austral_screen.h"

#define AUSTRAL_SPLASH_MS (1800)
#define CROSS_CX          (FB_WIDTH / 2)
#define CROSS_CY          (72)
#define CROSS_STAR_Q      (12) // 3 px, in quarter pixels (draw_fill_circle())
#define CROSS_POINTER_Q   (6)  // 1.5 px: the small pointer star beside the cross

static const ui_screen_t *next_screen; // shown once the splash ends; NULL: the home screen (austral_screen_set_next())

void austral_screen_set_next(const ui_screen_t *next)
{
    next_screen = next;
}

static void enter(void *arg)
{
    (void)arg;
    ui_timer_start(AUSTRAL_SPLASH_MS);
}

static void leave(void)
{
    ui_timer_stop();
    theme_set(theme_current()); // a day/night change held back (screen_hooks(), main.c) while the splash was up
    display_theme_apply();
}

static bool handle(const ui_event_t *ev)
{
    if ((ev->type == UI_EVENT_TIMER) || (ev->type == UI_EVENT_KEY_PRESS)) {
        if (next_screen) {
            ui_replace(next_screen, NULL);
        } else {
            ui_pop();
        }
        return true;
    }
    return false;
}

// The Southern Cross (Cruz del Sur): its four stars and the small pointer star beside them, the two crossing lines
static void draw_cross(void)
{
    static const struct {
        int32_t dx, dy, r_q;
    } stars[] = {
        {0, -34, CROSS_STAR_Q},      // top
        {0, 30, CROSS_STAR_Q},       // bottom
        {-24, -2, CROSS_STAR_Q},     // left
        {20, 6, CROSS_STAR_Q},       // right
        {-36, 22, CROSS_POINTER_Q},  // pointer star
    };

    draw_line(CROSS_CX, CROSS_CY - 34, CROSS_CX, CROSS_CY + 30, THEME_COLOUR_LINE, false);
    draw_line(CROSS_CX - 24, CROSS_CY - 2, CROSS_CX + 20, CROSS_CY + 6, THEME_COLOUR_LINE, false);
    for (size_t i = 0; i < (sizeof(stars) / sizeof(stars[0])); i++) {
        draw_fill_circle(CROSS_CX + stars[i].dx, CROSS_CY + stars[i].dy, stars[i].r_q, THEME_COLOUR_ACCENT);
    }
}

static void draw(void)
{
    char version[32];

    draw_cross();
    draw_text(FB_WIDTH / 2, 132, AUSTRAL_NAME, &font_roboto44_bold, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT);
    draw_hline((FB_WIDTH / 2) - 70, 172, 140, THEME_COLOUR_ACCENT);
    draw_text(FB_WIDTH / 2, 182, "FRAMEWORK DE RADIO", &font_roboto14, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT_LABEL);
    snprintf(version, sizeof(version), "v%d.%d \xc2\xb7 %s", AUSTRAL_VERSION_MAJOR, AUSTRAL_VERSION_MINOR,
             AUSTRAL_CODENAME);
    draw_text(FB_WIDTH / 2, 205, version, &font_roboto24_bold, FONT_ALIGN_CENTER, THEME_COLOUR_TEXT_SECOND);
}

const ui_screen_t austral_screen = {
    .enter = enter,
    .leave = leave,
    .handle = handle,
    .draw = draw,
    .channel = NULL,
};
