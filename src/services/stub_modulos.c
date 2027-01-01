// OWN: módulos opcionales, cada uno con su bandera de compilación (src/Makefile), para ahorrar memoria. Apagado,
// el resto del firmware sigue llamando estas funciones: no hacen nada. Prender un módulo (p.ej. make M17=1) saca
// sus funciones de acá (Makefile SIN_MODOS) y compila el archivo real en su lugar.
#include <string.h>

#ifdef OPENDMR_SIN_M17
#include "m17_radio.h"
void m17_radio_start(void) {}
void m17_radio_stop(void) {}
bool m17_radio_call(m17_call_t *out) { (void)out; return false; }
void m17_radio_set_can(uint8_t can) { (void)can; }
bool m17_radio_send_sms(const char *dst, const char *text) { (void)dst; (void)text; return false; }
bool m17_radio_sms_busy(void) { return false; }
bool m17_radio_sms_failed(void) { return true; }
void m17_radio_transmit(bool on) { (void)on; }
bool m17_radio_transmitting(void) { return false; }
#endif

#ifdef OPENDMR_SIN_DSTAR
#include "dstar_radio.h"
void dstar_radio_start(void) {}
void dstar_radio_stop(void) {}
bool dstar_radio_call(dstar_call_t *out) { (void)out; return false; }
void dstar_radio_set_channel(bool via_repeater) { (void)via_repeater; }
void dstar_radio_repeater(char *out, int size) { if (size > 1) { strcpy(out, "-"); } }
void dstar_radio_transmit(bool on) { (void)on; }
bool dstar_radio_transmitting(void) { return false; }
#endif

#ifdef OPENDMR_SIN_DATOS
#include "data_radio.h"
bool data_radio_start(uint8_t new_mode) { (void)new_mode; return false; }
void data_radio_stop(void) {}
bool data_radio_running(void) { return false; }
uint32_t data_radio_count(void) { return 0; }
bool data_radio_message(unsigned back, char out[DATA_RADIO_TEXT]) { (void)back; (void)out; return false; }
#endif

#ifdef OPENDMR_SIN_TIER3
#include "t3_listen.h"
#include "t3_zone.h"
void t3_listen_set(const t3_listen_system_t *system) { (void)system; }
void t3_listen_restart(void) {}
bool t3_listen_active(void) { return false; }
uint8_t t3_listen_slot(void) { return 0; }
void t3_listen_burst(uint8_t slot, uint8_t dt, uint8_t cc, const uint8_t *info) { (void)slot; (void)dt; (void)cc; (void)info; }
bool t3_listen_run(uint32_t now_ms, bool here, t3_listen_tune_t *out) { (void)now_ms; (void)here; (void)out; return false; }
uint32_t t3_listen_home_hz(void) { return 0; }
t3_listen_state_t t3_listen_state(void) { return T3_LISTEN_OFF; }
void t3_zone_apply(const codeplug_zone_t *zone, codeplug_channel_t *radio) { (void)zone; (void)radio; }
#endif

#ifdef OPENDMR_SIN_MAPAS
#include "map_view.h"
bool map_view_has(int32_t latitude_e5, int32_t longitude_e5) { (void)latitude_e5; (void)longitude_e5; return false; }
void map_view_draw(int32_t latitude_e5, int32_t longitude_e5, uint32_t radius, int turn, int x, int y, int w, int h)
{ (void)latitude_e5; (void)longitude_e5; (void)radius; (void)turn; (void)x; (void)y; (void)w; (void)h; }
void map_view_track(int32_t latitude_e5, int32_t longitude_e5, uint32_t radius, int turn, int x, int y, int w, int h)
{ (void)latitude_e5; (void)longitude_e5; (void)radius; (void)turn; (void)x; (void)y; (void)w; (void)h; }
#endif

// OWN: P25 fase 1 (lectura convencional). p25_demod.c/p25_phy.c (y p25_tsbk.c de ../p25/c) siguen siempre: son del
// modem en general, los usa M17/NXDN/YSF/DMR también, y Capacity Plus (privado/) aparte. p25_ev_log es el registro
// de retardo de voz, también usado por todos los modos: acá no hace nada.
#ifdef OPENDMR_SIN_P25
#include "p25_radio.h"
#include "p25_lockouts.h"
#include "p25_adp.h"
#include "p25_rxonly.h"
#include "p25_unit_id.h"
#include "p25_wacn.h"
volatile uint32_t p25_tx_source;
volatile p25_radio_stats_t p25_radio_stats;
void p25_radio_start(void) {}
void p25_radio_stop(void) {}
void p25_radio_rx_retuned(void) {}
bool p25_radio_control_heard(void) { return false; }
bool p25_radio_call(p25_call_t *out) { (void)out; return false; }
uint32_t p25_call_tg_or_pc(const p25_call_t *c) { (void)c; return 0; }
void p25_radio_transmit(bool on) { (void)on; }
void p25_radio_set_target(uint16_t nac, uint16_t tgid) { (void)nac; (void)tgid; }
uint16_t p25_radio_tx_target(void) { return 1; }
void p25_ev_log(uint16_t event, uint16_t arg) { (void)event; (void)arg; }
bool p25_radio_transmitting(void) { return false; }
uint16_t p25_radio_shown_nac(uint16_t channel_nac) { return channel_nac; }
bool p25_radio_heard_within(uint32_t ms) { (void)ms; return false; }
uint16_t p25_radio_followed_group(void) { return 0; }
bool p25_radio_following(void) { return false; }
void p25_radio_drop_group(uint16_t tg) { (void)tg; }
void p25_radio_hold(uint16_t tg) { (void)tg; }
uint16_t p25_radio_held_group(void) { return 0; }
bool p25_radio_diag(p25_diag_t *out) { (void)out; return false; }
void p25_radio_diag_clear(void) {}
void p25_lockouts_load(void) {}
bool p25_lockouts_has(uint16_t tg) { (void)tg; return false; }
bool p25_lockouts_add(uint16_t tg, bool saved) { (void)tg; (void)saved; return false; }
int p25_lockouts_count(bool saved) { (void)saved; return 0; }
uint16_t p25_lockouts_get(bool saved, int index) { (void)saved; (void)index; return 0; }
bool p25_lockouts_remove(bool saved, int index) { (void)saved; (void)index; return false; }
bool p25_lockouts_clear(void) { return true; }
void p25_adp_load(void) {}
bool p25_adp_key_stored(uint16_t *keyid, uint8_t key[P25_ADP_KEY_BYTES]) { (void)keyid; (void)key; return false; }
void p25_rxonly_load(void) {}
bool p25_rxonly_has(bool is_unit, uint32_t value) { (void)is_unit; (void)value; return false; }
bool p25_rxonly_add(bool is_unit, uint32_t value) { (void)is_unit; (void)value; return false; }
int p25_rxonly_count(void) { return 0; }
bool p25_rxonly_get(int index, p25_rxonly_entry_t *out) { (void)index; (void)out; return false; }
bool p25_rxonly_remove(int index) { (void)index; return false; }
bool p25_rxonly_clear(void) { return true; }
uint32_t p25_unit_id_stored(void) { return 0; }
uint32_t p25_unit_id_get(void) { return 0; }
void p25_unit_id_set(uint32_t id) { (void)id; }
uint32_t p25_wacn_get(void) { return 0; }
void p25_wacn_set(uint32_t wacn) { (void)wacn; }
#endif

#ifdef OPENDMR_SIN_NXDN
#include "nxdn_radio.h"
#include "nxdn_id.h"
volatile nxdn_radio_stats_t nxdn_radio_stats;
void nxdn_radio_start(bool nxdn96) { (void)nxdn96; }
void nxdn_radio_stop(void) {}
bool nxdn_radio_call(nxdn_call_t *out) { (void)out; return false; }
bool nxdn_radio_heard_within(uint32_t ms) { (void)ms; return false; }
uint32_t nxdn_call_tg_or_pc(const nxdn_call_t *c) { (void)c; return 0; }
void nxdn_radio_set_target(uint8_t ran, uint16_t src, uint16_t dst, bool individual) { (void)ran; (void)src; (void)dst; (void)individual; }
void nxdn_radio_transmit(bool on) { (void)on; }
bool nxdn_radio_transmitting(void) { return false; }
bool nxdn_radio_diag(nxdn_diag_t *out) { (void)out; return false; }
void nxdn_radio_diag_clear(void) {}
uint16_t nxdn_id_stored(void) { return 0; }
uint16_t nxdn_id_get(void) { return 0; }
void nxdn_id_set(uint16_t id) { (void)id; }
#endif

#ifdef OPENDMR_SIN_YSF
#include "ysf_radio.h"
void ysf_radio_start(void) {}
void ysf_radio_stop(void) {}
bool ysf_radio_call(ysf_call_t *out) { (void)out; return false; }
bool ysf_radio_heard_within(uint32_t ms) { (void)ms; return false; }
void ysf_radio_set_dgid(uint8_t dgid) { (void)dgid; }
void ysf_radio_set_gps(bool on) { (void)on; }
void ysf_radio_transmit(bool on) { (void)on; }
bool ysf_radio_transmitting(void) { return false; }
bool ysf_radio_send_dtmf(const uint8_t *code) { (void)code; return false; }
bool ysf_radio_send_gps_position(int32_t latitude_e5, int32_t longitude_e5) { (void)latitude_e5; (void)longitude_e5; return false; }
bool ysf_radio_gps_busy(void) { return false; }
bool ysf_radio_gps_ok(void) { return false; }
#endif

// OWN: el receptor GPS (NMEA por UART1). ysf_gps.c (su propia bandera, YSF) es otra cosa: codifica la posición
// sobre System Fusion, no el receptor en sí. Sin arreglo, el resto sigue andando como con el handy sin señal.
#ifdef OPENDMR_SIN_GPS
#include "gps.h"
void gps_start(void) {}
void gps_set_enabled(bool on) { (void)on; }
void gps_read(gps_data_t *data) { memset(data, 0, sizeof(*data)); }
bool gps_has_fix(void) { return false; }
bool gps_position(int32_t *latitude, int32_t *longitude) { (void)latitude; (void)longitude; return false; }
#endif

#ifdef OPENDMR_SIN_SATELITES
#include "satellite.h"
int satellite_load(void) { return 0; }
int satellite_count(void) { return 0; }
const char *satellite_name(int sat) { (void)sat; return ""; }
const satellite_freq_t *satellite_freq(int sat, satellite_freq_kind_t kind) { (void)sat; (void)kind; return NULL; }
bool satellite_set_observer_from_settings(void) { return false; }
void satellite_look(int sat, uint32_t utc, satellite_look_t *out) { (void)sat; (void)utc; memset(out, 0, sizeof(*out)); }
void satellite_predict_start(uint32_t now) { (void)now; }
bool satellite_predict_step(uint32_t now, int budget) { (void)now; (void)budget; return true; }
int satellite_predicted_count(void) { return 0; }
int satellite_pass_count(int sat) { (void)sat; return 0; }
const satellite_pass_t *satellite_pass(int sat, int n) { (void)sat; (void)n; return NULL; }
int satellite_max_elevation(int sat, int n) { (void)sat; (void)n; return 0; }
#endif

// OWN: SSTV (#662, upstream). Apagado de fábrica (SSTV=0): sus pantallas y comandos del cable siguen llamando estas
// funciones, que no hacen nada; la pantalla propia (sstv_screen.c) y el menú que la muestra tampoco se compilan
// (Makefile, menus.c, satellite_screen.c)
#ifdef OPENDMR_SIN_SSTV
#include "sstv_rx.h"
#include "sstv_tx.h"
#include "sstv_store.h"
void sstv_rx_init(void) {}
void sstv_rx_want(uint8_t who, bool on) { (void)who; (void)on; }
bool sstv_rx_wanted(void) { return false; }
void sstv_rx_status(sstv_rx_status_t *s) { memset(s, 0, sizeof(*s)); }
void sstv_rx_start(void) {}
void sstv_rx_samples(const int16_t *x, int n) { (void)x; (void)n; }
void sstv_rx_stop(void) {}
void sstv_tx_init(void) {}
bool sstv_tx_send(int slot) { (void)slot; return false; }
void sstv_tx_cancel(void) {}
bool sstv_tx_running(void) { return false; }
void sstv_tx_status(sstv_tx_status_t *s) { memset(s, 0, sizeof(*s)); }
bool sstv_store_info(int slot, sstv_slot_info *info) { (void)slot; memset(info, 0, sizeof(*info)); return false; }
#endif
