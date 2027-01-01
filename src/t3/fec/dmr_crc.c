// CRC of a 12 byte DMR PDU (from RadioFoundry core/dmr/call/dmr_lc.c, MIT)
#include "dmr/call/dmr_lc.h"

void dmr_crc16_append(uint8_t buf[12], uint16_t mask)
{
	uint16_t crc = fec_crc_ccitt(buf, 10) ^ mask;

	buf[10] = (uint8_t)(crc >> 8);
	buf[11] = (uint8_t)crc;
}

bool dmr_crc16_ok(const uint8_t buf[12], uint16_t mask)
{
	uint16_t crc = fec_crc_ccitt(buf, 10) ^ mask;

	return buf[10] == (uint8_t)(crc >> 8) && buf[11] == (uint8_t)crc;
}
