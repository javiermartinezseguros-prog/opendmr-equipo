// OWN: see t3_listen.h. The engine is only touched by t3_listen_run() (the radio task): the receiver's bursts come in
// through a ring (one writer, one reader), the system through a copy the UI task leaves.

#include <string.h>
#include "t3_listen.h"
#include "dmr/trunk/t3_ms.h"
#ifdef OPENDMR_PRIVADO
#include "capplus.h"
static bool cap_on;
#endif

#ifdef T3_LISTEN_HOST
#define LOCK()
#define UNLOCK()
#else
#include "FreeRTOS.h"
#include "task.h"
#define LOCK() taskENTER_CRITICAL()
#define UNLOCK() taskEXIT_CRITICAL()
#endif

#define RING 8 // a power of two: 240 ms of bursts

typedef struct {
    uint8_t slot;
    uint8_t dt;
    uint8_t cc;
    uint8_t info[T3_CSBK_BYTES];
} event_t;

static t3_ms_t engine;
static t3_cfg_t cfg;
static t3_chan_t table[T3_LISTEN_CHANS];

static t3_listen_system_t wanted; // the UI task's
static volatile bool wanted_on;
static volatile bool changed;
static volatile bool running;
static volatile uint8_t follow_slot;
static volatile t3_listen_state_t state;

static event_t ring[RING];
static volatile uint8_t head; // written by the receiver's task
static volatile uint8_t tail; // by the radio task

void t3_listen_set(const t3_listen_system_t *system)
{
    bool on = (system != NULL) && (system->nchans > 0);

    LOCK();
    if ((on != wanted_on) || (on && (memcmp(system, &wanted, sizeof(wanted)) != 0))) {
        if (on) {
            memcpy(&wanted, system, sizeof(wanted));
        }
        wanted_on = on;
        changed = true;
    }
    UNLOCK();
}

void t3_listen_restart(void)
{
    LOCK();
    changed = true;
    UNLOCK();
}

uint32_t t3_listen_home_hz(void)
{
    return wanted_on ? wanted.home_hz : 0;
}

bool t3_listen_active(void)
{
    return running;
}

uint8_t t3_listen_slot(void)
{
    return follow_slot;
}

t3_listen_state_t t3_listen_state(void)
{
    return state;
}

void t3_listen_burst(uint8_t slot, uint8_t dt, uint8_t cc, const uint8_t *info)
{
    uint8_t next = (uint8_t)((head + 1) & (RING - 1));

    if (!running || (next == tail)) { // full: dropped, the system repeats what matters
        return;
    }
    event_t *e = &ring[head];

    e->slot = slot;
    e->dt = dt;
    e->cc = cc;
    if (info != NULL) {
        memcpy(e->info, info, sizeof(e->info));
    } else {
        memset(e->info, 0, sizeof(e->info));
    }
    __asm__ volatile("" ::: "memory");
    head = next;
}

// The engine started again on what the UI task asked
static void start(uint32_t now)
{
    bool on;
    uint32_t own_id;
    uint8_t n;

    LOCK();
    changed = false;
    on = wanted_on;
    memset(&cfg, 0, sizeof(cfg));
    n = wanted.nchans;
    own_id = wanted.own_id;
    for (int i = 0; i < n; i++) {
        table[i].lcn = wanted.chans[i].lcn;
        table[i].cc = wanted.chans[i].cc;
        table[i].rx_hz = wanted.chans[i].rx_hz;
        table[i].tx_hz = wanted.chans[i].rx_hz;
        if (wanted.chans[i].control && (cfg.nctrl < T3_CTRL_MAX)) {
            cfg.ctrl[cfg.nctrl++] = table[i];
        }
    }
    for (int i = 0; (i < wanted.ntg) && (i < T3_TG_MAX); i++) {
        cfg.tg[cfg.ntg].id = wanted.tg[i];
        cfg.tg[cfg.ntg++].flags = T3_TG_LISTEN;
    }
    UNLOCK();

    t3_ms_stop(&engine);
    tail = head;
#ifdef OPENDMR_PRIVADO
    cap_on = false;
#endif
    follow_slot = 0;
    state = T3_LISTEN_OFF;
    running = false;
    if (!on) {
        return;
    }
#ifdef OPENDMR_PRIVADO
    if (wanted.capplus) { // wanted: only the UI task writes it, and then asks for a new start
        cap_start(&wanted, now);
        cap_on = true;
        running = true;
        state = T3_LISTEN_SEARCHING;
        return;
    }
#endif
    if (cfg.nctrl == 0) {
        cfg.ctrl[cfg.nctrl++] = table[0];
    }
    cfg.own_id = own_id;
    cfg.auth.sites = cfg.sites;
    cfg.auth.category = T3_PAR_A;
    cfg.plan.table = table;
    cfg.plan.ntable = n;
    cfg.plan.learn = true;
    // listen only: never transmits, never registers; the first system heard is taken as ours
    cfg.opts = T3_OPT_LISTEN_ONLY | T3_OPT_LEARN_SYSCODE | T3_OPT_PRIVATE | (cfg.ntg == 0 ? T3_OPT_MONITOR : 0);
    t3_ms_start(&engine, &cfg, now);
    running = true;
    state = T3_LISTEN_SEARCHING;
}

bool t3_listen_run(uint32_t now, bool here, t3_listen_tune_t *out)
{
    t3_act_t act;
    bool tune = false;

    if (!here) { // another screen or channel: nothing of this may filter or move it; started again when back
        if (running) {
            t3_ms_stop(&engine);
            running = false;
            follow_slot = 0;
            state = T3_LISTEN_OFF;
            changed = true;
        }
        return false;
    }
    if (changed) {
        start(now);
    }
    if (!running) {
        return false;
    }
#ifdef OPENDMR_PRIVADO
    if (cap_on) {
        while (tail != head) {
            const event_t *e = &ring[tail];

            if (e->dt == T3_DT_CSBK) {
                cap_csbk(now, e->cc, e->info);
            } else if ((e->dt == 0xFF) || (e->dt == 1)) {
                cap_voice(now, e->slot);
            }
            tail = (uint8_t)((tail + 1) & (RING - 1));
        }
        tune = cap_run(now, out);
        if (tune) {
            follow_slot = out->slot;
        }
        state = cap_state();
        return tune;
    }
#endif
    while (tail != head) {
        const event_t *e = &ring[tail];

        if ((e->dt == T3_DT_CSBK) || (e->dt == T3_DT_MBC_HDR) || (e->dt == T3_DT_MBC_CONT)) {
            t3_ms_rx(&engine, now, e->slot, e->dt, e->cc, e->info);
        } else if ((e->dt == 0xFF) || (e->dt == 1) || (e->dt == 2)) { // voice, its LC header, its terminator
            t3_ms_call_burst(&engine, now, e->slot, e->cc);
        }
        t3_ms_activity(&engine, now, e->slot);
        tail = (uint8_t)((tail + 1) & (RING - 1));
    }
    while (t3_ms_poll(&engine, now, &act)) {
        if (act.type == T3_ACT_TUNE) { // T3_ACT_SEND never comes: listen only, built without the transmit side
            out->rx_hz = act.chan.rx_hz;
            out->cc = act.chan.cc;
            out->slot = act.slot;
            follow_slot = act.slot;
            tune = true;
        }
    }
    state = (engine.state == T3_CAMPED)   ? T3_LISTEN_CONTROL
            : (engine.state == T3_FOLLOW) ? T3_LISTEN_CALL
                                          : T3_LISTEN_SEARCHING;
    return tune;
}
