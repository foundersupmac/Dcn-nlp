/*
 * serial_xfer.c : byte transfer between two PCs over a serial port
 * DCN practical 3.12 (PG-C-DSC-422), Linux, POSIX termios.
 *
 * One program, two modes:
 *   ./serial_xfer send <device> "<message>" [baud]
 *   ./serial_xfer recv <device> [baud]
 *
 * Examples (two PCs joined by a null-modem cable):
 *   PC B:  ./serial_xfer recv /dev/ttyS0 9600
 *   PC A:  ./serial_xfer send /dev/ttyS0 "HELLO MEERA" 9600
 * With USB-to-serial adapters the device is usually /dev/ttyUSB0.
 *
 * Line settings: 8 data bits, no parity, 1 stop bit (8N1), no flow control.
 * The sender ends the message with an EOT byte (0x04) and then sends a
 * one-byte checksum (sum of all message bytes, modulo 256). The receiver
 * prints every byte it gets and compares the checksums.
 *
 * Compile: gcc -Wall -Wextra -std=c99 serial_xfer.c -o serial_xfer
 */
#define _POSIX_C_SOURCE 200809L

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <errno.h>
#include <fcntl.h>
#include <unistd.h>
#include <termios.h>

#define EOT 0x04          /* end of transmission marker */

/* Print one byte as character, hex and binary (bit 7 first). */
static void show_byte(const char *tag, int index, unsigned char b)
{
    char bits[9];
    int i;
    for (i = 0; i < 8; i++)
        bits[i] = (char)(((b >> (7 - i)) & 1) ? '1' : '0');
    bits[8] = '\0';
    printf("%s byte %2d : '%c'  0x%02X  %s\n", tag, index,
           (b >= 32 && b < 127) ? b : '.', b, bits);
}

/* Turn a number such as 9600 into the termios constant B9600. */
static speed_t baud_constant(long baud)
{
    switch (baud) {
    case 1200:  return B1200;
    case 2400:  return B2400;
    case 4800:  return B4800;
    case 9600:  return B9600;
    case 19200: return B19200;
    case 38400: return B38400;
    default:    return (speed_t)0;
    }
}

/* Open the port and set raw 8N1 mode at the given speed. */
static int open_port(const char *dev, long baud)
{
    struct termios t;
    speed_t sp = baud_constant(baud);
    int fd;

    if (sp == (speed_t)0) {
        fprintf(stderr, "Unsupported baud rate %ld. Use 1200, 2400, 4800, 9600, 19200 or 38400.\n", baud);
        return -1;
    }
    fd = open(dev, O_RDWR | O_NOCTTY);
    if (fd < 0) {
        fprintf(stderr, "Cannot open %s: %s\n", dev, strerror(errno));
        return -1;
    }
    if (tcgetattr(fd, &t) != 0) {
        fprintf(stderr, "tcgetattr failed: %s\n", strerror(errno));
        close(fd);
        return -1;
    }
    /* raw input: no line editing, no echo, no signals */
    t.c_lflag &= ~(tcflag_t)(ICANON | ECHO | ECHOE | ECHONL | ISIG | IEXTEN);
    /* no software flow control, no CR/LF translation */
    t.c_iflag &= ~(tcflag_t)(IXON | IXOFF | IXANY | ICRNL | INLCR | IGNCR |
                             ISTRIP | BRKINT | PARMRK | INPCK);
    /* raw output */
    t.c_oflag &= ~(tcflag_t)OPOST;
    /* 8 data bits, no parity, 1 stop bit, receiver on, ignore modem lines */
    t.c_cflag &= ~(tcflag_t)(CSIZE | PARENB | CSTOPB);
    t.c_cflag |= (tcflag_t)(CS8 | CREAD | CLOCAL);
    /* read() returns after 1 byte, or after 5 s (50 tenths) with no data */
    t.c_cc[VMIN] = 1;
    t.c_cc[VTIME] = 50;
    cfsetispeed(&t, sp);
    cfsetospeed(&t, sp);
    if (tcsetattr(fd, TCSANOW, &t) != 0) {
        fprintf(stderr, "tcsetattr failed: %s\n", strerror(errno));
        close(fd);
        return -1;
    }
    tcflush(fd, TCIOFLUSH);   /* throw away anything old in the buffers */
    return fd;
}

static int send_mode(const char *dev, const char *msg, long baud)
{
    int fd = open_port(dev, baud);
    size_t i, n = strlen(msg);
    unsigned int sum = 0;
    unsigned char b;

    if (fd < 0)
        return 1;
    printf("Port %s open at %ld baud, 8N1\n", dev, baud);
    printf("Sending %lu bytes\n", (unsigned long)n);
    for (i = 0; i < n; i++) {
        b = (unsigned char)msg[i];
        if (write(fd, &b, 1) != 1) {
            fprintf(stderr, "write failed: %s\n", strerror(errno));
            close(fd);
            return 1;
        }
        sum = (sum + b) % 256;
        show_byte("Sent", (int)i + 1, b);
    }
    b = EOT;
    if (write(fd, &b, 1) != 1) { close(fd); return 1; }
    b = (unsigned char)sum;
    if (write(fd, &b, 1) != 1) { close(fd); return 1; }
    tcdrain(fd);              /* wait until every byte has left the UART */
    printf("Sent EOT (0x04) and checksum 0x%02X\n", sum);
    printf("Line time at %ld baud: %lu frames x 10 bits = %lu bits = %.2f ms\n",
           baud, (unsigned long)(n + 2), (unsigned long)((n + 2) * 10),
           (double)((n + 2) * 10) * 1000.0 / (double)baud);
    close(fd);
    return 0;
}

static int recv_mode(const char *dev, long baud)
{
    int fd = open_port(dev, baud);
    unsigned char b, theirs;
    unsigned int sum = 0;
    int count = 0;
    ssize_t r;
    char text[1024];

    if (fd < 0)
        return 1;
    printf("Port %s open at %ld baud, 8N1. Waiting for data...\n", dev, baud);
    for (;;) {
        r = read(fd, &b, 1);
        if (r < 0) {
            fprintf(stderr, "read failed: %s\n", strerror(errno));
            close(fd);
            return 1;
        }
        if (r == 0) {
            printf("No data for 5 seconds. Check the cable, the port name and the baud rate.\n");
            close(fd);
            return 1;
        }
        if (b == EOT)
            break;
        if (count < (int)sizeof text - 1)
            text[count] = (char)b;
        count++;
        sum = (sum + b) % 256;
        show_byte("Got ", count, b);
    }
    text[count < (int)sizeof text ? count : (int)sizeof text - 1] = '\0';
    r = read(fd, &theirs, 1);
    if (r != 1) {
        printf("EOT received but no checksum byte.\n");
        close(fd);
        return 1;
    }
    printf("Received %d bytes: \"%s\"\n", count, text);
    printf("Checksum sent 0x%02X, computed 0x%02X : %s\n", theirs, sum,
           theirs == sum ? "MATCH, transfer correct" : "MISMATCH, bytes were damaged");
    close(fd);
    return theirs == sum ? 0 : 2;
}

int main(int argc, char *argv[])
{
    long baud = 9600;

    if (argc >= 4 && strcmp(argv[1], "send") == 0) {
        if (argc >= 5)
            baud = strtol(argv[4], NULL, 10);
        return send_mode(argv[2], argv[3], baud);
    }
    if (argc >= 3 && strcmp(argv[1], "recv") == 0) {
        if (argc >= 4)
            baud = strtol(argv[3], NULL, 10);
        return recv_mode(argv[2], baud);
    }
    fprintf(stderr, "Usage:\n  %s send <device> \"<message>\" [baud]\n  %s recv <device> [baud]\n",
            argv[0], argv[0]);
    return 1;
}
