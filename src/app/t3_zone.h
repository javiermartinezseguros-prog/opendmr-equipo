// OWN: a zone named "T3 ..." is a DMR Tier III system, listened to (services/t3_listen.c)
#ifndef DM32_T3_ZONE_H
#define DM32_T3_ZONE_H

#include "codeplug.h"

// The channel screen, for the channel it hands the radio (changed: receive only); zone NULL or not a T3 one: off
void t3_zone_apply(const codeplug_zone_t *zone, codeplug_channel_t *radio);

#endif
