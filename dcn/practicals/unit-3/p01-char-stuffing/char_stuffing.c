/*
 * Practical 3.1 (Unit 3): Character (byte) stuffing and destuffing
 * Course: PG-C-DSC-422 Data Communication and Networking
 *
 * Sender  : puts an ESC byte in front of every FLAG byte and every ESC
 *           byte found in the data, then adds one FLAG at the start and
 *           one FLAG at the end of the frame.
 * Receiver: checks the opening FLAG, then reads the frame byte by byte.
 *           ESC means "the next byte is data, keep it". A FLAG that has
 *           no ESC in front of it ends the frame.
 *
 * Compile : gcc -Wall -Wextra -std=c99 char_stuffing.c -o char_stuffing
 * Run     : ./char_stuffing                      (asks for the data)
 *           ./char_stuffing "Silk~Red}5"         (FLAG is ~, ESC is })
 *           ./char_stuffing "A#B/C" "#" "/"      (choose FLAG and ESC)
 *           ./char_stuffing -r "~Silk~Red~"      (receiver only: destuff
 *                                                 a frame you type)
 */
#include <stdio.h>
#include <string.h>

#define MAX 256

/* Receiver results */
#define OK        0
#define NO_OPEN   1   /* frame does not start with FLAG          */
#define NO_CLOSE  2   /* no closing FLAG before the frame ended  */
#define BAD_ESC   3   /* frame ended straight after an ESC byte  */

/* Sender: data -> frame. Returns the number of ESC bytes added. */
int stuff(const char *data, char flag, char esc, char *frame)
{
    int i, j = 0, added = 0;

    frame[j++] = flag;                       /* opening flag */
    printf("  Add opening FLAG        frame: %c\n", flag);
    for (i = 0; data[i] != '\0'; i++) {
        if (data[i] == flag || data[i] == esc) {
            frame[j++] = esc;                /* stuff an ESC first */
            added++;
            printf("  '%c' is %s: add ESC   ", data[i], data[i] == flag ? "FLAG" : "ESC ");
        } else {
            printf("  '%c' is data: copy      ", data[i]);
        }
        frame[j++] = data[i];
        frame[j] = '\0';
        printf("frame: %s\n", frame);
    }
    frame[j++] = flag;                       /* closing flag */
    frame[j] = '\0';
    printf("  Add closing FLAG        frame: %s\n", frame);
    return added;
}

/* Receiver: frame -> data. Returns OK, NO_OPEN, NO_CLOSE or BAD_ESC.
   *left gets the number of bytes found after the closing FLAG. */
int destuff(const char *frame, char flag, char esc, char *data, int *left)
{
    int n = (int)strlen(frame);
    int i = 1, j = 0;

    data[0] = '\0';
    *left = 0;
    if (n == 0 || frame[0] != flag) {
        printf("  First byte is not FLAG: no frame starts here.\n");
        return NO_OPEN;
    }
    printf("  '%c' opening FLAG: frame starts\n", flag);
    while (i < n) {
        char c = frame[i];
        if (c == esc) {
            if (i + 1 >= n) {
                printf("  '%c' ESC, but the frame ends here.\n", c);
                return BAD_ESC;
            }
            data[j++] = frame[i + 1];
            data[j] = '\0';
            printf("  '%c' ESC: drop it, keep '%c'   data: %s\n", c, frame[i + 1], data);
            i += 2;
        } else if (c == flag) {
            *left = n - i - 1;
            printf("  '%c' FLAG: frame ends\n", c);
            return OK;
        } else {
            data[j++] = c;
            data[j] = '\0';
            printf("  '%c' data: keep it            data: %s\n", c, data);
            i++;
        }
    }
    printf("  Frame ended with no closing FLAG.\n");
    return NO_CLOSE;
}

/* Remove the newline that fgets keeps. */
void chomp(char *s)
{
    size_t n = strlen(s);
    while (n > 0 && (s[n - 1] == '\n' || s[n - 1] == '\r'))
        s[--n] = '\0';
}

int main(int argc, char *argv[])
{
    char data[MAX], frame[2 * MAX + 3], back[2 * MAX + 3];
    char flag = '~', esc = '}';
    int receiver_only = 0, first = 1, added, status, left;

    if (argc >= 2 && strcmp(argv[1], "-r") == 0) {
        receiver_only = 1;
        first = 2;
    }
    if (argc > first) {
        strncpy(data, argv[first], MAX - 1);
        data[MAX - 1] = '\0';
        if (argc > first + 1) flag = argv[first + 1][0];
        if (argc > first + 2) esc = argv[first + 2][0];
    } else {
        printf("Enter the data (one line, up to %d characters): ", MAX - 1);
        if (fgets(data, MAX, stdin) == NULL)
            return 1;
        chomp(data);
    }
    if (flag == esc || flag == '\0' || esc == '\0') {
        printf("FLAG and ESC must be two different characters.\n");
        return 1;
    }
    printf("FLAG = '%c'   ESC = '%c'\n", flag, esc);

    if (receiver_only) {
        printf("\n--- RECEIVER ---\n");
        printf("Frame received : %s\n", data);
        status = destuff(data, flag, esc, back, &left);
        if (status == OK) {
            printf("Data delivered : %s\n", back);
            if (left > 0)
                printf("Warning        : %d byte(s) after the closing FLAG are left over.\n", left);
        } else {
            printf("Result         : Bad frame (%s). Frame discarded.\n",
                   status == NO_OPEN ? "no opening FLAG" :
                   status == NO_CLOSE ? "no closing FLAG" : "ends after ESC");
        }
        return 0;
    }

    printf("\n--- SENDER ---\n");
    printf("Data           : %s  (%d bytes)\n", data, (int)strlen(data));
    added = stuff(data, flag, esc, frame);
    printf("Frame sent     : %s  (%d bytes: %d data + %d ESC + 2 FLAG)\n",
           frame, (int)strlen(frame), (int)strlen(data), added);

    printf("\n--- RECEIVER ---\n");
    status = destuff(frame, flag, esc, back, &left);
    if (status == OK)
        printf("Data delivered : %s\n", back);
    if (status == OK && strcmp(back, data) == 0)
        printf("Result         : Delivered data matches the sent data.\n");
    else
        printf("Result         : MISMATCH.\n");
    return 0;
}
