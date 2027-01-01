// OWN: ACARS, VDL2 and POCSAG, receive only: the decoder (data_rx.h, MIT) on the modem's recording (afrx.c)
#ifndef DM32_DATA_RADIO_H
#define DM32_DATA_RADIO_H

#include <stdbool.h>
#include <stdint.h>

enum { DATA_RADIO_OFF, DATA_RADIO_ACARS, DATA_RADIO_VDL2, DATA_RADIO_POCSAG }; // data_rx.h's order

#define DATA_RADIO_MESSAGES 4
#define DATA_RADIO_TEXT 241

bool data_radio_start(uint8_t mode); // the radio task; false: the modem is another's
void data_radio_stop(void);
bool data_radio_running(void);
uint32_t data_radio_count(void);                      // messages since it started
bool data_radio_message(unsigned back, char out[DATA_RADIO_TEXT]); // 0: the latest; false: there is none

#endif
