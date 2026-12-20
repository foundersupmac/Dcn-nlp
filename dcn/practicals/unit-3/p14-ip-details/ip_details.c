/*
 * ip_details.c : network details from an IPv4 address
 * DCN practical 3.14 (PG-C-DSC-422)
 *
 * Input, as a command-line argument or typed when asked:
 *   205.16.37.39/28            address with a prefix length (CIDR)
 *   192.168.10.77 255.255.255.192   address and a subnet mask
 *   10.1.2.3                   address alone: the classful default mask is used
 *
 * Output: class, subnet mask, prefix, network address, broadcast address,
 *         first and last usable host, and the number of usable hosts.
 *
 * Compile: gcc -Wall -Wextra -std=c99 ip_details.c -o ip_details
 * Run:     ./ip_details 205.16.37.39/28
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>

/* Read "a.b.c.d" into a 32-bit number. Returns 1 if valid, 0 if not. */
static int parse_dotted(const char *s, uint32_t *out)
{
    unsigned int o[4];
    int used = 0, i;
    if (sscanf(s, "%3u.%3u.%3u.%3u%n", &o[0], &o[1], &o[2], &o[3], &used) != 4)
        return 0;
    if (s[used] != '\0')
        return 0;
    for (i = 0; i < 4; i++)
        if (o[i] > 255)
            return 0;
    *out = ((uint32_t)o[0] << 24) | ((uint32_t)o[1] << 16) |
           ((uint32_t)o[2] << 8) | (uint32_t)o[3];
    return 1;
}

static void to_dotted(uint32_t a, char *buf)
{
    sprintf(buf, "%u.%u.%u.%u", (unsigned)(a >> 24), (unsigned)((a >> 16) & 255),
            (unsigned)((a >> 8) & 255), (unsigned)(a & 255));
}

static void to_binary(uint32_t a, int prefix, char *buf)
{
    int i, k = 0;
    for (i = 31; i >= 0; i--) {
        buf[k++] = (char)(((a >> i) & 1) ? '1' : '0');
        if (31 - i + 1 == prefix && i != 0)
            buf[k++] = '|';            /* network part | host part */
        else if (i % 8 == 0 && i != 0)
            buf[k++] = '.';
    }
    buf[k] = '\0';
}

static uint32_t mask_of(int prefix)
{
    return prefix == 0 ? 0u : (uint32_t)(0xFFFFFFFFu << (32 - prefix));
}

/* A mask is valid only if its 1 bits are all on the left. */
static int prefix_of_mask(uint32_t m)
{
    int p = 0;
    while (p < 32 && (m & (0x80000000u >> p)))
        p++;
    return mask_of(p) == m ? p : -1;
}

static char class_of(uint32_t a)
{
    unsigned first = (unsigned)(a >> 24);
    if (first < 128) return 'A';
    if (first < 192) return 'B';
    if (first < 224) return 'C';
    if (first < 240) return 'D';
    return 'E';
}

static const char *kind_of(uint32_t a)
{
    unsigned f = (unsigned)(a >> 24), s = (unsigned)((a >> 16) & 255);
    if (f == 10 || (f == 172 && s >= 16 && s <= 31) || (f == 192 && s == 168))
        return "private (RFC 1918)";
    if (f == 0) return "\"this network\" (reserved)";
    if (f == 127) return "loopback";
    if (f == 169 && s == 254) return "link-local";
    if (f >= 224 && f <= 239) return "multicast";
    if (f >= 240) return "reserved";
    return "public";
}

int main(int argc, char *argv[])
{
    char line[128] = "", addr_s[64] = "", extra[64] = "";
    char buf[64], bin[48];
    uint32_t addr, mask, net, bcast;
    int prefix = -1, classful = 0;
    char cls, *slash;
    double hosts;

    if (argc >= 2) {
        strncpy(addr_s, argv[1], sizeof addr_s - 1);
        if (argc >= 3)
            strncpy(extra, argv[2], sizeof extra - 1);
    } else {
        printf("Enter IPv4 address (a.b.c.d, a.b.c.d/prefix, or a.b.c.d mask): ");
        if (!fgets(line, sizeof line, stdin))
            return 1;
        if (sscanf(line, "%63s %63s", addr_s, extra) < 1) {
            printf("Error: nothing typed.\n");
            return 1;
        }
    }

    slash = strchr(addr_s, '/');
    if (slash) {
        char *end;
        long p;
        *slash = '\0';
        p = strtol(slash + 1, &end, 10);
        if (*(slash + 1) == '\0' || *end != '\0' || p < 0 || p > 32) {
            printf("Error: prefix must be a number from 0 to 32.\n");
            return 1;
        }
        prefix = (int)p;
    }
    if (!parse_dotted(addr_s, &addr)) {
        printf("Error: \"%s\" is not a valid IPv4 address (four numbers 0 to 255).\n", addr_s);
        return 1;
    }
    cls = class_of(addr);
    if (prefix < 0 && extra[0] != '\0') {
        uint32_t m;
        if (!parse_dotted(extra, &m) || (prefix = prefix_of_mask(m)) < 0) {
            printf("Error: \"%s\" is not a valid subnet mask.\n", extra);
            return 1;
        }
    }
    if (prefix < 0) {                       /* classful default */
        classful = 1;
        if (cls == 'A') prefix = 8;
        else if (cls == 'B') prefix = 16;
        else if (cls == 'C') prefix = 24;
        else {
            to_dotted(addr, buf);
            printf("Address        : %s\n", buf);
            printf("Class          : %c (%s)\n", cls,
                   cls == 'D' ? "multicast group address" : "reserved for future use");
            printf("Class %c has no network and host parts, so there is no default mask.\n", cls);
            printf("Give a prefix, for example %s/32, to see the other details.\n", buf);
            return 0;
        }
    }

    mask = mask_of(prefix);
    net = addr & mask;
    bcast = net | ~mask;

    to_dotted(addr, buf);
    printf("Address        : %s\n", buf);
    to_binary(addr, prefix, bin);
    printf("Binary         : %s\n", bin);
    printf("Class          : %c%s\n", cls, cls == 'D' ? " (multicast)" : cls == 'E' ? " (reserved)" : "");
    printf("Type           : %s\n", kind_of(addr));
    to_dotted(mask, buf);
    printf("Subnet mask    : %s  (/%d%s)\n", buf, prefix, classful ? ", classful default" : "");
    to_dotted(net, buf);
    printf("Network address: %s\n", buf);
    to_dotted(bcast, buf);
    printf("Broadcast      : %s%s\n", buf,
           prefix == 32 ? " (not used on a /32)" : prefix == 31 ? " (not used on a /31)" : "");
    hosts = (double)((prefix == 0) ? 4294967296.0 : (double)(1u << (32 - prefix)));
    printf("Block size     : %.0f address%s\n", hosts, prefix == 32 ? "" : "es");

    if (prefix == 32) {
        to_dotted(addr, buf);
        printf("First host     : %s\n", buf);
        printf("Last host      : %s\n", buf);
        printf("Usable hosts   : 1 (a /32 names a single host)\n");
    } else if (prefix == 31) {
        to_dotted(net, buf);
        printf("First host     : %s\n", buf);
        to_dotted(bcast, buf);
        printf("Last host      : %s\n", buf);
        printf("Usable hosts   : 2 (a /31 is a point-to-point link, RFC 3021)\n");
    } else {
        to_dotted(net + 1, buf);
        printf("First host     : %s\n", buf);
        to_dotted(bcast - 1, buf);
        printf("Last host      : %s\n", buf);
        printf("Usable hosts   : %.0f (2^%d - 2)\n", hosts - 2, 32 - prefix);
    }
    return 0;
}
