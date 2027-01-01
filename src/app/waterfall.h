// OWN: the spectrum screen's waterfall: the last sweeps as rows of levels, the newest first
#ifndef DM32_WATERFALL_H
#define DM32_WATERFALL_H

#include <stdint.h>

#define WATERFALL_BINS 110
#define WATERFALL_ROWS 16
#define WATERFALL_LEVELS 5 // 0: noise (not drawn) .. 4: the strongest

void waterfall_clear(void);
// A finished sweep: the raw reading of each bin (0: not measured)
void waterfall_push(const uint8_t raw[WATERFALL_BINS]);
// The level of a bin, row 0 the newest; 0 outside what has been pushed
uint8_t waterfall_level(int row, int bin);

#endif
