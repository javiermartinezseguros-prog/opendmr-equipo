// OWN: DMR Tier III, listening only (never transmits). The engine is RadioFoundry's (src/t3, MIT).
#ifndef DM32_T3_LISTEN_H
#define DM32_T3_LISTEN_H

#include <stdbool.h>
#include <stdint.h>

#define T3_LISTEN_CHANS 16
#define T3_LISTEN_TGS 16

typedef struct {
    uint16_t lcn;    // the system's logical channel number
    uint8_t cc;      // colour code
    uint8_t control; // 1: a control channel
    uint32_t rx_hz;
} t3_listen_chan_t;

typedef struct {
    uint32_t own_id;
    uint32_t home_hz; // the frequency of the channel selected: the engine works while the radio is asked for it
    uint8_t nchans;
    uint8_t ntg; // 0: every talk group followed
    uint8_t capplus; // 1: single site Capacity Plus (only with make PRIVADO=1)
    t3_listen_chan_t chans[T3_LISTEN_CHANS];
    uint32_t tg[T3_LISTEN_TGS];
} t3_listen_system_t;

typedef struct {
    uint32_t rx_hz;
    uint8_t cc;
    uint8_t slot; // 0: a control channel (both), 1 / 2: the call's
} t3_listen_tune_t;

typedef enum { T3_LISTEN_OFF, T3_LISTEN_SEARCHING, T3_LISTEN_CONTROL, T3_LISTEN_CALL } t3_listen_state_t;

void t3_listen_set(const t3_listen_system_t *system); // the UI task; NULL: off. The same system again: nothing
void t3_listen_restart(void);                         // radio task: the receiver was put somewhere else
bool t3_listen_active(void);
uint8_t t3_listen_slot(void); // the followed call's timeslot; 0: both

// The DMR receiver's task. dt: the slot type's data type; 0xFF: a voice burst
void t3_listen_burst(uint8_t slot, uint8_t dt, uint8_t cc, const uint8_t *info);

// The radio task, each pass (here: the radio still asked for home_hz, on DMR, not scanning); true: tune as out says
bool t3_listen_run(uint32_t now_ms, bool here, t3_listen_tune_t *out);
uint32_t t3_listen_home_hz(void);

t3_listen_state_t t3_listen_state(void);

#endif
