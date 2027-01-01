// OWN: see data_radio.h. The state lives in the YSF receiver's overlay RAM (ckcpu.ld .ysf_rx: that receiver never runs
// meanwhile, one modem), so it costs no RAM of its own and is only there while running.

#include <string.h>
#include "FreeRTOS.h"
#include "task.h"
#include "afrx.h"
#include "p25_phy.h"
#include "vocoder.h"
#include "data_rx.h"
#include "data_radio.h"

#define OVERLAY_BSS __attribute__((section(".ysf_bss")))

static data_rx_t rx OVERLAY_BSS;
static char ring[DATA_RADIO_MESSAGES][DATA_RADIO_TEXT] OVERLAY_BSS;
static volatile uint32_t count;
static uint8_t mode;
static uint8_t seen; // the decoder's sequence

static void rx_init(void)
{
    memset(&rx, 0, sizeof(rx));
    data_reset(&rx, mode);
    seen = 0;
}

static void samples(int16_t *x, int n)
{
    data_feed(&rx, x, (unsigned)n);
    if (rx.last.sequence != seen) {
        seen = rx.last.sequence;
        taskENTER_CRITICAL();
        memcpy(ring[count % DATA_RADIO_MESSAGES], rx.last.s, DATA_RADIO_TEXT);
        count++;
        taskEXIT_CRITICAL();
    }
}

// VDL2 records at 32 kHz (a half every 8 ms): watched every 1 ms (precise_clock)
static const afrx_ops_t ops_8k = {
    .bw = AFREC_BW_FLAT, .overlay = OVERLAY_AMBE, .rx_init = rx_init, .samples = samples};
static const afrx_ops_t ops_32k = {
    .bw = AFREC_BW_FLAT, .overlay = OVERLAY_AMBE, .rx_init = rx_init, .samples = samples, .precise_clock = true};
static const afrx_ops_t *running;

bool data_radio_start(uint8_t new_mode)
{
    const afrx_ops_t *ops = (new_mode == DATA_RADIO_VDL2) ? &ops_32k : &ops_8k;

    mode = new_mode;
    count = 0;
    if (!afrx_start(ops)) {
        return false;
    }
    running = ops;
    return true;
}

void data_radio_stop(void)
{
    if (running && afrx_running(running)) {
        afrx_stop();
    }
    running = NULL;
}

bool data_radio_running(void)
{
    return running && afrx_running(running);
}

uint32_t data_radio_count(void)
{
    return data_radio_running() ? count : 0;
}

bool data_radio_message(unsigned back, char out[DATA_RADIO_TEXT])
{
    bool there;

    taskENTER_CRITICAL();
    there = data_radio_running() && (back < DATA_RADIO_MESSAGES) && (back < count);
    if (there) {
        memcpy(out, ring[(count - 1 - back) % DATA_RADIO_MESSAGES], DATA_RADIO_TEXT);
        out[DATA_RADIO_TEXT - 1] = '\0';
    }
    taskEXIT_CRITICAL();
    return there;
}
