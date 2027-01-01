// OWN: see waterfall.h. Levels over the sweep's own noise floor, two bins a byte (880 bytes for the history).

#include <string.h>
#include "waterfall.h"

#define FLOOR_RANK (WATERFALL_BINS / 4) // the floor: the reading a quarter of the bins are at or under

static uint8_t rows[WATERFALL_ROWS][WATERFALL_BINS / 2];
static int newest;
static int count;

void waterfall_clear(void)
{
    memset(rows, 0, sizeof(rows));
    newest = 0;
    count = 0;
}

static int floor_of(const uint8_t *raw)
{
    int low = 0;
    int high = 255;

    while (low < high) { // the smallest value with more than FLOOR_RANK readings at or under it
        int middle = (low + high) / 2;
        int under = 0;

        for (int i = 0; i < WATERFALL_BINS; i++) {
            under += (raw[i] <= middle) ? 1 : 0;
        }
        if (under > FLOOR_RANK) {
            high = middle;
        } else {
            low = middle + 1;
        }
    }
    return low;
}

// dB over the floor (a raw step is about 1 dB)
static uint8_t level_of(uint8_t raw, int floor)
{
    int over = (int)raw - floor;

    if ((raw == 0) || (over < 5)) {
        return 0;
    }
    if (over < 12) {
        return 1;
    }
    if (over < 22) {
        return 2;
    }
    return (over < 34) ? 3 : 4;
}

void waterfall_push(const uint8_t raw[WATERFALL_BINS])
{
    int floor = floor_of(raw);

    newest = (newest + WATERFALL_ROWS - 1) % WATERFALL_ROWS;
    if (count < WATERFALL_ROWS) {
        count++;
    }
    for (int i = 0; i < WATERFALL_BINS; i += 2) {
        rows[newest][i / 2] = (uint8_t)(level_of(raw[i], floor) | (level_of(raw[i + 1], floor) << 4));
    }
}

uint8_t waterfall_level(int row, int bin)
{
    if ((row < 0) || (row >= count) || (bin < 0) || (bin >= WATERFALL_BINS)) {
        return 0;
    }
    uint8_t pair = rows[(newest + row) % WATERFALL_ROWS][bin / 2];

    return (bin & 1) ? (uint8_t)(pair >> 4) : (uint8_t)(pair & 0x0F);
}
