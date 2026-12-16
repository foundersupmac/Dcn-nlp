# Data Communication and Networking (PG-C-DSC-422): 16-lecture plan

4 credits. Units 1–2 are theory (8 lectures each). Units 3–4 are practical lists
(17 + 13 practicals). The exam is fully theory, so practical pages also teach the
theory behind each experiment.

Reference books (from the syllabus): Forouzan, *Data Communications and Networking*, 5e;
Tanenbaum, *Computer Networks*, 4e; Trivedi, *Computer Networks*.

## Unit 1 · Communication & Networking: TCP/IP & OSI Model

| # | Lecture | Syllabus topics | Main reading |
|---|---------|-----------------|--------------|
| 1 | Why connect computers at all? | Uses of computer networks; network hardware: LAN, MAN, WAN (plus transmission technology, topologies, internetworks) | Tanenbaum 1.1–1.2; Forouzan 1.2 |
| 2 | How do machines agree? | Network software: protocol hierarchies, design issues for the layers, connection-oriented and connectionless services (service primitives, services vs protocols) | Tanenbaum 1.3 |
| 3 | Seven floors or four? | OSI model, TCP/IP model, comparison of OSI and TCP/IP | Tanenbaum 1.4; Forouzan 2.2–2.3 |
| 4 | Physical layer: data and signals | Data and signals, periodic analog signals (amplitude, frequency, phase, wavelength, bandwidth), digital signals (bit rate, bit length, baseband/broadband) | Forouzan 3.1–3.3 |
| 5 | Why signals get worse, and how fast we can go | Transmission impairment (attenuation, distortion, noise, SNR, dB), data rate limits (Nyquist, Shannon), performance (bandwidth, throughput, latency, bandwidth-delay product, jitter) | Forouzan 3.4–3.6 |
| 6 | Sharing a line and choosing the cable | Multiplexing (FDM, WDM, synchronous and statistical TDM), spread spectrum (FHSS, DSSS), guided media (twisted pair, coaxial, fibre) | Forouzan 6.1–6.2, 7.1 |
| 7 | Switching, and the data link layer begins | Switching: circuit-switched, datagram and virtual-circuit networks. Data link layer: introduction, DLC services (framing, character and bit stuffing, flow and error control) | Forouzan 8.1–8.3, 9.1, 11.1 |
| 8 | Catching and fixing errors | Error detection and correction (block coding, Hamming distance, parity, CRC, checksum, Hamming code); data link layer protocols (Simple, Stop-and-Wait, HDLC, PPP) | Forouzan 10.1–10.5, 11.2–11.4 |

## Unit 2 · OSI Layers

| # | Lecture | Syllabus topics | Main reading |
|---|---------|-----------------|--------------|
| 9 | Who talks next? Random access | MAC: random access (pure and slotted ALOHA, CSMA, CSMA/CD, CSMA/CA) | Forouzan 12.1 |
| 10 | Taking turns, splitting the channel, joining networks | MAC: controlled access (reservation and bitmap, polling, token passing, binary countdown), channelization (FDMA, TDMA, CDMA); connecting devices (repeaters, hubs, bridges, switches, routers) | Forouzan 12.2–12.3, 17.1; Tanenbaum 4.2.3 |
| 11 | The network layer | Introduction, network layer services (packetizing, routing, forwarding), packet switching, network layer performance (delay, throughput, packet loss, congestion) | Forouzan 18.1–18.3 |
| 12 | Addresses for every device | IPv4 addressing (classful, classless, subnetting, special addresses, NAT), forwarding of IP packets | Forouzan 18.4–18.5 |
| 13 | Finding the path | Introduction to unicast routing; unicast routing algorithms (distance vector, link state with Dijkstra, path vector); introduction to multicast routing | Forouzan 20.1–20.2, 21.1 |
| 14 | The transport layer | The transport service: services provided to the upper layers, transport service primitives; elements of transport protocols: addressing, connection establishment (three-way handshake), connection release | Tanenbaum 6.1–6.2.3 |
| 15 | Not too fast, and many at once | Flow control and buffering (sliding window), multiplexing | Tanenbaum 6.2.4–6.2.5 |
| 16 | The application layer | Introduction to electronic mail (architecture, SMTP), World Wide Web: architectural overview, HTTP, FTP | Tanenbaum 7.2–7.3; Forouzan 26.1–26.4 |

Every lecture page follows the same shell: one running story (Meera's saree
business in Surat for Unit 1), step-through visuals with Next/Back, a
definition box with two check questions for every term, think-first questions,
an exam corner (1–3 mark and 5–7 mark answers, no MCQs), and an automatic
glossary. Teacher mode shows the lecture flow and talking points.
