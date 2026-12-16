/*
 * DCN Practical 3.6 : Pure ALOHA and slotted ALOHA
 * ------------------------------------------------
 * K = G x T frames arrive at random times during T frame times.
 * Each frame belongs to one of 5 stations (A to E).
 * Pure ALOHA   : a frame is sent the moment it arrives. It succeeds only if
 *                no other frame starts less than one frame time before or
 *                after it (vulnerable time = 2 frame times).
 * Slotted ALOHA: a frame waits for the start of the next slot. It succeeds
 *                only if no other frame is sent in the same slot
 *                (vulnerable time = 1 frame time).
 * The same random arrivals are used for both, so the two can be compared.
 * Throughput S = successful frames per frame time.
 *
 * Compile : gcc -Wall -Wextra -std=c99 aloha.c -o aloha -lm
 * Run     : ./aloha        then type G, T and the seed when asked
 */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>

#define FT 100          /* one frame time = 100 ticks                   */
#define MAXF 20000      /* most frames we can hold                      */
#define STATIONS 5      /* stations A, B, C, D, E                       */

struct frame {
    long start;         /* arrival time in ticks                        */
    int station;        /* 0 = A ... 4 = E                              */
    int id;             /* order in which the frame was made            */
    long slot;          /* slot it is sent in (slotted ALOHA)           */
    int okPure, okSlot; /* 1 = got through, 0 = collided                */
};

static struct frame f[MAXF];
static unsigned long long state = 1;

/* Park-Miller "minimal standard" random numbers: the web simulator uses the
   same formula, so the same seed gives the same run in both. */
static long nextRandom(void)
{
    state = (state * 16807ULL) % 2147483647ULL;
    return (long)state;
}

static int byStart(const void *a, const void *b)
{
    const struct frame *x = a, *y = b;
    if (x->start != y->start) return x->start < y->start ? -1 : 1;
    return x->id - y->id;
}

int main(void)
{
    double G;
    int T, k, i, succPure = 0, succSlot = 0;
    long seed;

    printf("Offered load G (frames per frame time, 0 to 6): ");
    if (scanf("%lf", &G) != 1 || G < 0 || G > 6) { printf("Bad G\n"); return 1; }
    printf("Frame times to simulate T (1 to 2000): ");
    if (scanf("%d", &T) != 1 || T < 1 || T > 2000) { printf("Bad T\n"); return 1; }
    printf("Seed (any whole number 1 to 2147483646): ");
    if (scanf("%ld", &seed) != 1) { printf("Bad seed\n"); return 1; }
    if (seed <= 0 || seed >= 2147483647L) seed = 1;
    state = (unsigned long long)seed;

    k = (int)floor(G * T + 0.5);            /* number of frames to send */
    if (k > MAXF) k = MAXF;

    for (i = 0; i < k; i++) {               /* random arrival + station */
        f[i].start = nextRandom() % ((long)T * FT);
        f[i].station = (int)(nextRandom() % STATIONS);
        f[i].id = i;
    }
    qsort(f, (size_t)k, sizeof f[0], byStart);

    for (i = 0; i < k; i++)                 /* sent at next slot start  */
        f[i].slot = f[i].start / FT + 1;

    for (i = 0; i < k; i++) {
        /* pure: neighbours in time must be at least one frame time away */
        int clashBefore = (i > 0) && (f[i].start - f[i - 1].start < FT);
        int clashAfter = (i < k - 1) && (f[i + 1].start - f[i].start < FT);
        f[i].okPure = !(clashBefore || clashAfter);
        /* slotted: nobody else in the same slot */
        f[i].okSlot = !((i > 0 && f[i - 1].slot == f[i].slot) ||
                        (i < k - 1 && f[i + 1].slot == f[i].slot));
        succPure += f[i].okPure;
        succSlot += f[i].okSlot;
    }

    printf("\nG = %.2f, T = %d frame times, seed = %ld: %d frames sent\n", G, T, seed, k);
    if (k <= 40) {
        printf("\n  #  Stn  Arrives   Pure ALOHA   Slot  Slotted ALOHA\n");
        for (i = 0; i < k; i++)
            printf("%3d   %c   %3ld.%02ld   %-11s  %4ld  %s\n", i + 1,
                   'A' + f[i].station, f[i].start / FT, f[i].start % FT,
                   f[i].okPure ? "success" : "COLLISION", f[i].slot,
                   f[i].okSlot ? "success" : "COLLISION");
    }
    printf("\n                 Successes   Measured S   Formula S\n");
    printf("Pure ALOHA    : %8d     %8.4f     %8.4f  (G e^-2G)\n",
           succPure, (double)succPure / T, G * exp(-2 * G));
    printf("Slotted ALOHA : %8d     %8.4f     %8.4f  (G e^-G)\n",
           succSlot, (double)succSlot / T, G * exp(-G));
    return 0;
}
