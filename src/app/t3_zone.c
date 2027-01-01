// OWN: see t3_zone.h. The zone's channels are the system's: those whose name starts with "CC" are control channels
// (none: the first), the number at the end of a name is the channel's logical number (none: its place in the zone).
// Talk groups followed: the selected channel's contact and RX group list (none: all of them).

#include <string.h>
#include "t3_zone.h"
#include "t3_listen.h"
#include "dmr_compat.h"

static t3_listen_system_t system_;
static uint32_t built_for; // a hash of what the system was built from; 0: none

// "T3 ..." Tier III; "CAP ..." Capacity Plus (only with make PRIVADO=1)
static bool is_cap(const char *name)
{
#ifdef OPENDMR_PRIVADO
    return ((name[0] == 'C') || (name[0] == 'c')) && ((name[1] == 'A') || (name[1] == 'a')) &&
           ((name[2] == 'P') || (name[2] == 'p')) && (name[3] == ' ');
#else
    (void)name;
    return false;
#endif
}

static bool is_t3(const char *name)
{
    return ((name[0] == 'T') || (name[0] == 't')) && (name[1] == '3') && (name[2] == ' ');
}

static uint16_t lcn_of(const char *name, int place)
{
    int end = 0;
    uint32_t value = 0;
    uint32_t scale = 1;

    while ((end < CODEPLUG_NAME_LENGTH) && (name[end] != '\0') && ((uint8_t)name[end] != 0xFF)) {
        end++;
    }
    while ((end > 0) && (name[end - 1] == ' ')) {
        end--;
    }
    while ((end > 0) && (name[end - 1] >= '0') && (name[end - 1] <= '9') && (scale <= 1000)) {
        value += (uint32_t)(name[--end] - '0') * scale;
        scale *= 10;
    }
    return ((scale > 1) && (value > 0) && (value <= 4095)) ? (uint16_t)value : (uint16_t)(place + 1);
}

static void add_talkgroup(int contact_number)
{
    codeplug_contact_t contact;

    if ((contact_number <= 0) || (system_.ntg >= T3_LISTEN_TGS) || !codeplug_get_contact(contact_number, &contact) ||
        (contact.call_type != CODEPLUG_CALL_GROUP)) {
        return;
    }
    for (int i = 0; i < system_.ntg; i++) {
        if (system_.tg[i] == contact.id) {
            return;
        }
    }
    system_.tg[system_.ntg++] = contact.id;
}

static void build(const codeplug_zone_t *zone, const codeplug_channel_t *selected)
{
    codeplug_channel_t channel;
    codeplug_rx_group_t group;

    memset(&system_, 0, sizeof(system_));
    system_.own_id = trxDMRID;
    system_.capplus = is_cap(zone->name) ? 1 : 0;
    for (int i = 0; (i < zone->channel_count) && (system_.nchans < T3_LISTEN_CHANS); i++) {
        if (!codeplug_get_channel(zone->channels[i], &channel) || (channel.mode != CODEPLUG_MODE_DMR)) {
            continue;
        }
        t3_listen_chan_t *c = &system_.chans[system_.nchans++];

        c->lcn = lcn_of(channel.name, i);
        c->cc = codeplug_colour_code(&channel);
        c->control = ((channel.name[0] == 'C') || (channel.name[0] == 'c')) &&
                     ((channel.name[1] == 'C') || (channel.name[1] == 'c'));
        c->rx_hz = channel.rx_freq * 10U;
    }
    add_talkgroup(selected->contact);
    if ((selected->rx_group_list != 0) && codeplug_get_rx_group(selected->rx_group_list, &group)) {
        for (unsigned i = 0; i < sizeof(group.contacts) / sizeof(group.contacts[0]); i++) {
            add_talkgroup(group.contacts[i]);
        }
    }
}

void t3_zone_apply(const codeplug_zone_t *zone, codeplug_channel_t *radio)
{
    if ((zone == NULL) || (radio == NULL) || (zone->index < 0) || (!is_t3(zone->name) && !is_cap(zone->name)) ||
        (radio->mode != CODEPLUG_MODE_DMR)) {
        built_for = 0;
        t3_listen_set(NULL);
        return;
    }
    radio->flag4 |= CODEPLUG_FLAG4_RX_ONLY; // listening only: the PTT refused

    uint32_t key = 2166136261u;
    const uint8_t *bytes = (const uint8_t *)radio;

    for (unsigned i = 0; i < sizeof(*radio); i++) {
        key = (key ^ bytes[i]) * 16777619u;
    }
    key = ((key ^ (uint32_t)zone->index) * 16777619u) | 1u;
    if (key != built_for) { // the flash read only when the channel or the zone changed
        built_for = key;
        build(zone, radio);
        system_.home_hz = radio->rx_freq * 10U;
    }
    t3_listen_set(&system_);
}
