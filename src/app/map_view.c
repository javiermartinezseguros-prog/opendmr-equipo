/*
 * OWN CODE (not from the upstream OpenDMR project). Built on OpenDMR (Copyright (C) 2026 Junqiang Shi,
 * VA3BPF / BG8AM) and used under its licence: non-commercial use only, see LICENSE.
 *
 * Offline map drawing. A zone: "OMP1", length, south and west (1/100000 degree), columns, rows, cell size, name, an
 * index of cell offsets and the cells; a cell: records of type, points and (x, y) bytes over the cell. The zones are
 * sector aligned from MAP_FLASH_ADDRESS. Nothing is kept in RAM but a small read buffer.
 */

#include <math.h>
#include <string.h>
#include "util.h"
#include "draw.h"
#include "flash.h"
#include "track.h"
#include "map_view.h"

#define METRES_E5    1.11320 // of 1/100000 degree of latitude
#define RAD          0.017453292519943295
#define HEADER_SIZE  40u
#define FAR_RADIUS   2000u   // beyond it only the main roads, water, rail and main contours (types 0 .. 3)
#define FAR_TYPES    3
#define SECTOR       0x1000u

typedef struct {
    uint32_t address;
    int32_t south, west; // 1/100000 degree
    uint16_t cols, rows, cell;
} zone_t;

static uint8_t buffer[256];
static uint32_t buffer_at = 0xFFFFFFFFu;

static uint32_t le32(const uint8_t *p)
{
    return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}

static bool find_zone(int32_t latitude, int32_t longitude, zone_t *zone)
{
    uint8_t h[HEADER_SIZE];
    uint32_t address = MAP_FLASH_ADDRESS;

    while ((address + HEADER_SIZE) <= MAP_FLASH_END) {
        uint32_t length;

        if (!flash_read_raw(address, h, sizeof(h)) || (memcmp(h, "OMP1", 4) != 0)) {
            break;
        }
        length = le32(h + 4);
        if ((length < HEADER_SIZE) || (length > (MAP_FLASH_END - address))) {
            break;
        }
        zone->address = address;
        zone->south = (int32_t)le32(h + 8);
        zone->west = (int32_t)le32(h + 12);
        zone->cols = (uint16_t)(h[16] | (h[17] << 8));
        zone->rows = (uint16_t)(h[18] | (h[19] << 8));
        zone->cell = (uint16_t)(h[20] | (h[21] << 8));
        if ((latitude >= zone->south) && (longitude >= zone->west) &&
            (latitude < zone->south + (int32_t)zone->rows * zone->cell) &&
            (longitude < zone->west + (int32_t)zone->cols * zone->cell)) {
            return true;
        }
        address += (length + SECTOR - 1u) & ~(SECTOR - 1u);
    }
    return false;
}

bool map_view_has(int32_t latitude_e5, int32_t longitude_e5)
{
    zone_t zone;

    return find_zone(latitude_e5, longitude_e5, &zone);
}

// a byte of the flash through the small buffer (the records are read in order)
static uint8_t byte_at(uint32_t address)
{
    if ((address < buffer_at) || (address >= buffer_at + sizeof(buffer))) {
        buffer_at = address;
        if ((address >= MAP_FLASH_END) || !flash_read_raw(address, buffer, sizeof(buffer))) {
            memset(buffer, 0, sizeof(buffer));
        }
    }
    return buffer[address - buffer_at];
}

// Cohen-Sutherland: the line cut to the rectangle, then drawn
static void line(int32_t x0, int32_t y0, int32_t x1, int32_t y1, const int32_t *box, theme_colour_t colour,
                 bool thick)
{
    for (int i = 0; i < 8; i++) {
        int c0 = (x0 < box[0] ? 1 : 0) | (x0 > box[2] ? 2 : 0) | (y0 < box[1] ? 4 : 0) | (y0 > box[3] ? 8 : 0);
        int c1 = (x1 < box[0] ? 1 : 0) | (x1 > box[2] ? 2 : 0) | (y1 < box[1] ? 4 : 0) | (y1 > box[3] ? 8 : 0);
        int c;
        int32_t x, y;

        if ((c0 | c1) == 0) {
            draw_line(x0, y0, x1, y1, colour, thick);
            return;
        }
        if ((c0 & c1) != 0) {
            return;
        }
        c = c0 ? c0 : c1;
        if (c & 12) {
            y = (c & 4) ? box[1] : box[3];
            x = x0 + (int32_t)(((int64_t)(x1 - x0) * (y - y0)) / (y1 - y0));
        } else {
            x = (c & 1) ? box[0] : box[2];
            y = y0 + (int32_t)(((int64_t)(y1 - y0) * (x - x0)) / (x1 - x0));
        }
        if (c == c0) {
            x0 = x;
            y0 = y;
        } else {
            x1 = x;
            y1 = y;
        }
    }
}

void map_view_draw(int32_t latitude_e5, int32_t longitude_e5, uint32_t radius, int turn, int x, int y, int w, int h)
{
    static const theme_colour_t colours[7] = {
        THEME_COLOUR_TEXT, THEME_COLOUR_ACCENT, THEME_COLOUR_TEXT_SECOND, THEME_COLOUR_TEXT_LABEL,
        THEME_COLOUR_TEXT_DIM, THEME_COLOUR_OFF, THEME_COLOUR_LINE,
    };
    const int32_t box[4] = {x, y, x + w - 2, y + h - 2};
    int32_t cx = x + w / 2;
    int32_t cy = y + h / 2;
    int last_type = (radius > FAR_RADIUS) ? FAR_TYPES : 6;
    zone_t zone;
    double ky, kx, ppm, c, s, cell_w, cell_h, reach;

    if ((radius == 0) || !find_zone(latitude_e5, longitude_e5, &zone)) {
        return;
    }
    ky = METRES_E5;
    kx = METRES_E5 * cos((double)latitude_e5 * 1E-5 * RAD);
    ppm = (double)(w / 2) / (double)radius; // pixels per metre
    c = cos((double)turn * RAD);
    s = sin((double)turn * RAD);
    cell_w = zone.cell * kx;
    cell_h = zone.cell * ky;
    // metres from the centre to a corner of the rectangle, plus a cell
    reach = sqrt((double)(w * w + h * h)) / 2.0 / ppm + cell_w + cell_h;
    // one byte of x (east) and of y (north) as screen pixels, Q16
    {
        int32_t xx = (int32_t)(cell_w / 255.0 * ppm * c * 65536.0);
        int32_t xy = (int32_t)(cell_h / 255.0 * ppm * s * 65536.0);
        int32_t yx = (int32_t)(cell_w / 255.0 * ppm * s * 65536.0);
        int32_t yy = (int32_t)(cell_h / 255.0 * ppm * c * 65536.0);
        int rows_reach = (int)(reach / cell_h) + 1;
        int cols_reach = (int)(reach / cell_w) + 1;
        int row0 = (latitude_e5 - zone.south) / zone.cell;
        int col0 = (longitude_e5 - zone.west) / zone.cell;

        buffer_at = 0xFFFFFFFFu;
        for (int row = MAX(row0 - rows_reach, 0); row <= MIN(row0 + rows_reach, zone.rows - 1); row++) {
            for (int col = MAX(col0 - cols_reach, 0); col <= MIN(col0 + cols_reach, zone.cols - 1); col++) {
                double mx = (double)(zone.west + col * zone.cell - longitude_e5) * kx; // the cell's south west
                double my = (double)(zone.south + row * zone.cell - latitude_e5) * ky; // corner, metres
                int32_t ox = (int32_t)(((double)cx + (mx * c - my * s) * ppm) * 65536.0);
                int32_t oy = (int32_t)(((double)cy - (mx * s + my * c) * ppm) * 65536.0);
                uint8_t range[8];
                uint32_t at, end;

                if (!flash_read_raw(zone.address + HEADER_SIZE + 4u * (uint32_t)(row * zone.cols + col), range,
                                    sizeof(range))) {
                    return;
                }
                at = zone.address + le32(range);
                end = zone.address + le32(range + 4);
                if ((end > MAP_FLASH_END) || (end < at)) {
                    return;
                }
                while (at + 2u <= end) {
                    int type = byte_at(at);
                    int points = byte_at(at + 1u);
                    int32_t px = 0, py = 0;

                    if (type > last_type) {
                        break; // the records of a cell are in type order
                    }
                    at += 2u;
                    for (int i = 0; i < points; i++) {
                        int32_t u = byte_at(at);
                        int32_t v = byte_at(at + 1u);
                        int32_t qx = (ox + u * xx - v * xy) >> 16;
                        int32_t qy = (oy - u * yx - v * yy) >> 16;

                        at += 2u;
                        if (i > 0) {
                            line(px, py, qx, qy, box, colours[type], type == 0);
                        }
                        px = qx;
                        py = qy;
                    }
                }
            }
        }
    }
}

void map_view_track(int32_t latitude_e5, int32_t longitude_e5, uint32_t radius, int turn, int x, int y, int w, int h)
{
    const int32_t box[4] = {x, y, x + w - 2, y + h - 2};
    double kx, ppm, c, s;
    int32_t lat, lon, px = 0, py = 0;
    bool previous = false;

    if (radius == 0) {
        return;
    }
    kx = METRES_E5 * cos((double)latitude_e5 * 1E-5 * RAD);
    ppm = (double)(w / 2) / (double)radius;
    c = cos((double)turn * RAD);
    s = sin((double)turn * RAD);
    for (uint32_t i = 0; track_get(i, &lat, &lon); i++) {
        double mx, my;
        int32_t qx, qy;

        if (lat == TRACK_BREAK) {
            previous = false;
            continue;
        }
        mx = (double)(lon - longitude_e5) * kx;
        my = (double)(lat - latitude_e5) * METRES_E5;
        qx = x + w / 2 + (int32_t)((mx * c - my * s) * ppm);
        qy = y + h / 2 - (int32_t)((mx * s + my * c) * ppm);
        if (previous) {
            line(px, py, qx, qy, box, THEME_COLOUR_TX, true);
        }
        px = qx;
        py = qy;
        previous = true;
    }
}