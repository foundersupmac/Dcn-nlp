/*
 * Practical 3.2 (Unit 3): Bit stuffing and destuffing
 * Course: PG-C-DSC-422 Data Communication and Networking
 * (The syllabus lists character stuffing twice, as 3.1 and 3.2.
 *  We use 3.2 for bit stuffing so both framing methods are covered.)
 *
 * Flag    : 01111110 (as in HDLC and PPP)
 * Sender  : after every five 1s in a row in the data, insert a 0.
 *           Then put a flag before and after the stuffed data.
 * Receiver: check the opening flag, find the closing flag, then remove
 *           the 0 that follows every five 1s in a row.
 *
 * Compile : gcc -Wall -Wextra -std=c99 bit_stuffing.c -o bit_stuffing
 * Run     : ./bit_stuffing                       (asks for the data)
 *           ./bit_stuffing 0111111111110         (sender and receiver)
 *           ./bit_stuffing -r 0111111001111101001111110
 *                                                (receiver only)
 */
#include <stdio.h>
#include <string.h>

#define MAX  256
#define FLAG "01111110"

/* Receiver results */
#define OK        0
#define NO_OPEN   1   /* frame does not start with the flag      */
#define NO_CLOSE  2   /* no closing flag found                   */
#define SIX_ONES  3   /* six 1s in a row inside the frame        */

/* Returns 1 if s is a string of only '0' and '1' (empty is allowed). */
int is_binary(const char *s)
{
    for (; *s; s++)
        if (*s != '0' && *s != '1')
            return 0;
    return 1;
}

/* Sender: data -> stuffed bits. Returns how many 0s were inserted. */
int stuff(const char *data, char *out)
{
    int i, j = 0, ones = 0, added = 0;

    for (i = 0; data[i] != '\0'; i++) {
        out[j++] = data[i];
        if (data[i] == '1') {
            ones++;
            if (ones == 5) {
                out[j++] = '0';              /* the stuffed bit */
                added++;
                printf("  bit %2d: fifth 1 in a row, insert a 0\n", i + 1);
                ones = 0;
            }
        } else {
            ones = 0;
        }
    }
    out[j] = '\0';
    return added;
}

/* Receiver: frame -> data. Returns OK, NO_OPEN, NO_CLOSE or SIX_ONES.
   *removed gets how many stuffed 0s were taken out. */
int destuff(const char *frame, char *data, int *removed)
{
    int n = (int)strlen(frame);
    const char *end;
    int inner, i, j = 0, ones = 0;

    data[0] = '\0';
    *removed = 0;
    if (n < 8 || strncmp(frame, FLAG, 8) != 0) {
        printf("  The frame does not start with the flag %s.\n", FLAG);
        return NO_OPEN;
    }
    end = strstr(frame + 8, FLAG);           /* first flag after the opening one */
    if (end == NULL) {
        printf("  No closing flag found.\n");
        return NO_CLOSE;
    }
    inner = (int)(end - (frame + 8));
    printf("  Opening flag found. Closing flag found after %d bits.\n", inner);
    for (i = 0; i < inner; i++) {
        char b = frame[8 + i];
        if (ones == 5) {
            if (b == '0') {
                (*removed)++;
                printf("  bit %2d: 0 after five 1s, remove it\n", i + 1);
                ones = 0;
                continue;
            }
            printf("  bit %2d: a sixth 1 in a row inside the frame\n", i + 1);
            return SIX_ONES;
        }
        data[j++] = b;
        data[j] = '\0';
        ones = (b == '1') ? ones + 1 : 0;
    }
    return OK;
}

int main(int argc, char *argv[])
{
    char data[MAX], stuffed[2 * MAX], frame[2 * MAX + 20], back[2 * MAX + 20];
    int receiver_only = 0, first = 1, added, removed, status;

    if (argc >= 2 && strcmp(argv[1], "-r") == 0) {
        receiver_only = 1;
        first = 2;
    }
    if (argc > first) {
        strncpy(data, argv[first], MAX - 1);
        data[MAX - 1] = '\0';
    } else {
        printf("Enter the bits (0 and 1 only, up to %d): ", MAX - 1);
        if (scanf("%255s", data) != 1)
            return 1;
    }
    if (!is_binary(data)) {
        printf("Invalid input: use only 0 and 1.\n");
        return 1;
    }

    if (receiver_only) {
        printf("--- RECEIVER ---\n");
        printf("Frame received : %s\n", data);
        status = destuff(data, back, &removed);
        if (status == OK)
            printf("Data delivered : %s  (stuffed 0s removed: %d)\n", back, removed);
        else
            printf("Result         : Bad frame (%s). Frame discarded.\n",
                   status == NO_OPEN ? "no opening flag" :
                   status == NO_CLOSE ? "no closing flag" : "six 1s in a row");
        return 0;
    }

    printf("--- SENDER ---\n");
    printf("Data           : %s  (%d bits)\n", data, (int)strlen(data));
    added = stuff(data, stuffed);
    printf("Stuffed data   : %s  (%d bits, stuffed 0s added: %d)\n", stuffed, (int)strlen(stuffed), added);
    strcpy(frame, FLAG);
    strcat(frame, stuffed);
    strcat(frame, FLAG);
    printf("Frame sent     : %s %s %s\n", FLAG, stuffed, FLAG);

    printf("\n--- RECEIVER ---\n");
    status = destuff(frame, back, &removed);
    if (status == OK)
        printf("Data delivered : %s  (stuffed 0s removed: %d)\n", back, removed);
    if (status == OK && strcmp(back, data) == 0)
        printf("Result         : Delivered data matches the sent data.\n");
    else
        printf("Result         : MISMATCH.\n");
    return 0;
}
