# Data Communication and Networking (PG-C-DSC-422): lecture and practical plan

4 credits: Units 1 and 2 theory (8 lectures each), Units 3 and 4 practical (17 + 13). Exam is theory only.

Books: Forouzan, Data Communications and Networking, 5e (F); Tanenbaum, Computer Networks, 4e (T); Trivedi, Computer Networks (Oxford).

## Unit 1 · Communication and networking: TCP/IP and OSI model

Story: Meera's saree shop in Surat. One shop, a few computers, then a busy shop that needs a real network. Each lecture adds one problem she must solve.

### L1. Why connect computers at all?

- **Syllabus topics:** Uses of computer network; network hardware: LAN, MAN, WAN (with topologies)
- **Story beat:** Three billing PCs and one printer; bills are carried on a pen drive. Then a second shop opens across the city.
- **Key words:** network, node, link, LAN, MAN, WAN, topology, mesh, star, bus, ring, internetwork
- **Main interactive visual:** Topology builder: tap devices, pick mesh, star, bus or ring, cut a cable and see who loses the network. Cable race slider (built in the sample).
- **Worked example or numerical:** Full mesh of 15 devices: 15 × 14 / 2 = 105 links, 14 ports per device, 210 ports in all.
- **Linked practical:** 4.1 Network components, 4.2 Wiring diagram for a 10-system lab, 4.5 Establishing a LAN
- **Read with:** T ch 1 (uses, hardware); F ch 1
- **Exam questions:**
  - [1] Define a LAN.
  - [3] Differentiate LAN, MAN and WAN on size, ownership and speed.
  - [3 num] Links and ports for a mesh of n devices.
  - [7] Compare the four topologies with diagrams and recommend one for a 20-device shop.

### L2. How do machines agree? Network software

- **Syllabus topics:** Network software: protocol hierarchies, design issues for the layers, connection-oriented and connectionless services
- **Story beat:** Meera, who writes in Gujarati, orders silk from a supplier in Varanasi who reads Hindi. A translator and a courier sit between them. Each pair only talks to its own peer.
- **Key words:** protocol, layer, peer, interface, service, protocol stack, header, encapsulation, connection-oriented, connectionless, service primitive
- **Main interactive visual:** Layer stack: tap Send and watch each layer wrap the message in its own header, then unwrap it at the other side. Toggle connection-oriented and connectionless to see the call set-up step appear and disappear.
- **Worked example or numerical:** A 1000-byte message passes 4 layers that each add a 20-byte header. Sent bytes = 1080, efficiency = 1000 / 1080 = 92.6%.
- **Linked practical:** 3.13 Network commands (ping shows a connectionless service at work)
- **Read with:** T ch 1 (network software); F ch 2
- **Exam questions:**
  - [1] What is a protocol?
  - [2] Define peer entities.
  - [3] Compare connection-oriented and connectionless services with one example each.
  - [5] Explain the design issues for the layers (addressing, error control, flow control, multiplexing, routing).

### L3. Seven floors or four? OSI and TCP/IP

- **Syllabus topics:** OSI model, TCP/IP model, comparison of OSI and TCP/IP model
- **Story beat:** Meera's order now goes by email. We follow it down seven floors of a building in Surat and up seven floors in Varanasi.
- **Key words:** OSI, physical, data link, network, transport, session, presentation, application, PDU, segment, packet, frame, TCP/IP
- **Main interactive visual:** Clickable layer tower: tap a floor to see its job, its data unit and a device that works there. A second tower for TCP/IP sits beside it, with lines showing which layers merge.
- **Worked example or numerical:** 200 bytes of data + TCP header 20 + IP header 20 + Ethernet header and trailer 18 = 258-byte frame. Efficiency = 200 / 258 = 77.5%.
- **Linked practical:** 3.16 Wireshark (see each layer in a real packet), 4.13 Traffic monitoring
- **Read with:** T ch 1 (reference models); F ch 2
- **Exam questions:**
  - [1] Name the data unit at the network layer.
  - [2] Give two functions of the transport layer.
  - [3 num] Frame size and efficiency after encapsulation.
  - [7] Explain the OSI model with a diagram and compare it with TCP/IP.

### L4. Physical layer: data and signals

- **Syllabus topics:** Physical layer: data and signals, periodic analog signals, digital signals
- **Story beat:** A phone call to a customer (analog voice) and a photo of a new saree on WhatsApp (digital bits). Both travel on the same wire.
- **Key words:** analog, digital, periodic, amplitude, frequency, period, phase, wavelength, time domain, frequency domain, composite signal, bandwidth, bit rate, bit length, baseband, broadband
- **Main interactive visual:** Sine wave lab: sliders for amplitude, frequency and phase, with the frequency-domain spike drawn next to it. A digital signal builder where students type bits and choose 2, 4 or 8 levels.
- **Worked example or numerical:** Period 1 ms gives f = 1 kHz. A 1 MHz signal in air has λ = 3×10⁸ / 10⁶ = 300 m. A signal with 8 levels carries log₂8 = 3 bits per level. A composite signal from 1000 to 5000 Hz has bandwidth 4000 Hz.
- **Linked practical:** None directly. Theory for 4.4 (why cable type matters).
- **Read with:** F ch 3 (3.1 to 3.3)
- **Exam questions:**
  - [1] Define bandwidth of a composite signal.
  - [2] Relation between frequency and period.
  - [3 num] Bits per level, bit rate or wavelength.
  - [5] Compare analog and digital signals, with baseband and broadband transmission.

### L5. Why signals get worse, and how fast we can go

- **Syllabus topics:** Transmission impairment, data rate limits, performance
- **Story beat:** Bills from the far counter arrive garbled on the long cable. Meera asks: why, and how fast can this cable go at most?
- **Key words:** attenuation, decibel, distortion, noise, SNR, Nyquist bit rate, Shannon capacity, throughput, latency, propagation time, transmission time, bandwidth-delay product, jitter
- **Main interactive visual:** Noisy channel: drag the noise slider and watch the eye of the signal close. Capacity calculator that compares Nyquist and Shannon side by side.
- **Worked example or numerical:** Power falls from 10 mW to 5 mW: 10 log₁₀(5/10) = −3 dB. Nyquist: B = 3000 Hz, L = 2 gives 6000 bps. Shannon: B = 3000 Hz, SNR = 3162 gives 3000 × log₂3163 ≈ 34,881 bps. A 2.5 KB email over 12,000 km at 2.4×10⁸ m/s on 1 Gbps: propagation 50 ms, transmission 0.02 ms.
- **Linked practical:** None directly (theory-heavy lecture; numericals for the exam).
- **Read with:** F ch 3 (3.4 to 3.6)
- **Exam questions:**
  - [1] Define attenuation.
  - [2] State Shannon's capacity formula.
  - [3 num] Nyquist or Shannon capacity; dB loss; latency.
  - [7] Explain the three causes of impairment and the four parts of latency, with a numerical.

### L6. Sharing one line, and choosing the cable

- **Syllabus topics:** Multiplexing, spread spectrum, guided media
- **Story beat:** The building gives Meera one cable from the ISP for all floors. On sale day everyone shares it.
- **Key words:** multiplexing, FDM, guard band, WDM, synchronous TDM, statistical TDM, framing bit, spread spectrum, FHSS, DSSS, chip, twisted pair, UTP, STP, coaxial, optical fibre, critical angle
- **Main interactive visual:** Multiplexer: toggle FDM and TDM and see the same four streams packed by frequency or by time slot. Fibre slider: change the angle and see refraction turn into total internal reflection.
- **Worked example or numerical:** FDM: 5 channels of 100 kHz with 10 kHz guard bands need 5 × 100 + 4 × 10 = 540 kHz. TDM: 4 sources of 250 kbps, 1 bit per slot, 1 framing bit per frame: 5-bit frames at 250,000 frames/s = 1.25 Mbps link.
- **Linked practical:** 4.1 Network components (cables), 4.4 Preparing network cables
- **Read with:** F ch 6 and ch 7
- **Exam questions:**
  - [1] What is a guard band?
  - [2] Synchronous vs statistical TDM.
  - [3 num] FDM bandwidth or TDM link rate.
  - [5] Compare twisted pair, coaxial and fibre cables.

### L7. Switching, and the data link layer begins

- **Syllabus topics:** Switching: circuit switched, datagram and virtual circuit networks. Data link layer: introduction, data link control services
- **Story beat:** A phone call to the supplier holds a line (circuit). Parcels by courier each find their own way (datagram). A fixed courier route for repeat orders (virtual circuit).
- **Key words:** circuit switching, setup phase, datagram, virtual circuit, VCI, framing, flag, byte stuffing, escape character, bit stuffing, flow control, error control
- **Main interactive visual:** Three-way race: the same message sent by circuit, datagram and virtual circuit. Stuffing machine: type data and watch the sender add escape bytes or 0 bits and the receiver remove them.
- **Worked example or numerical:** Bit stuffing: 0111111111110 becomes 011111011111010 (a 0 after every five 1s).
- **Linked practical:** 3.1 Character stuffing, 3.2 Bit stuffing
- **Read with:** F ch 8, ch 11 (DLC services)
- **Exam questions:**
  - [1] Define bit stuffing.
  - [2] Datagram vs virtual circuit.
  - [3 num] Stuff a given bit string, or stuff a byte string with ESC and FLAG.
  - [5] Explain the three phases of circuit switching with delay.

### L8. Catching and fixing errors; data link protocols

- **Syllabus topics:** Error detection and correction, data link layer protocols
- **Story beat:** A bill for ₹1,250 arrives as ₹9,250. Meera wants the network to notice, and fix it if it can.
- **Key words:** single-bit error, burst error, redundancy, block code, Hamming distance, dmin, parity, CRC, generator, syndrome, checksum, Hamming code, Stop-and-Wait, HDLC, PPP
- **Main interactive visual:** Error lab: flip any bit and watch parity, CRC and checksum each catch it or miss it. Stop-and-Wait timeline with a lost frame and a timeout.
- **Worked example or numerical:** Hamming(7,4) for data 1011 gives 0110011. CRC of 1101011011 with generator 10011 gives remainder 1110. 8-bit checksum of 10110011, 10101011, 01011010 is 01000110. dmin = 2t + 1 corrects t errors. Stop-and-Wait on 1 Mbps with 20 ms round trip and 1000-bit frames: utilisation 1000 / 20,000 = 5%.
- **Linked practical:** 3.3 Parity checker, 3.4 CRC (built), 3.5 Checksum
- **Read with:** F ch 10, ch 11
- **Exam questions:**
  - [1] Define Hamming distance.
  - [2] dmin needed to detect 3 errors and to correct 2.
  - [3 num] CRC, checksum or Hamming code by hand.
  - [7] Explain CRC at sender and receiver, with a worked division, and why it catches burst errors.

## Unit 2 · OSI layers

Story: Meera's business goes online: shop Wi-Fi, three branches in Surat, Ahmedabad and Mumbai, an order app and a website. Each lecture follows one order further up the stack.

### L9. Who talks next? Random access

- **Syllabus topics:** MAC: random access
- **Story beat:** Ten staff phones on the shop Wi-Fi all try to send at once on sale day.
- **Key words:** MAC, collision, ALOHA, slotted ALOHA, vulnerable time, throughput, CSMA, persistence, CSMA/CD, jamming, backoff, CSMA/CA, IFS
- **Main interactive visual:** ALOHA simulator: set the load G and watch frames collide on a timeline, with the throughput curve drawn live. CSMA/CD scene showing why a frame must be long enough.
- **Worked example or numerical:** 200 kbps channel, 200-bit frames, 1000 frames/s gives G = 1. Pure ALOHA: S = G e^(−2G) = 0.135, so about 135 frames/s get through. Slotted: S = G e^(−G) = 0.368, about 368 frames/s. Maxima: 18.4% and 36.8%. CSMA/CD at 10 Mbps with 25.6 µs maximum propagation: minimum frame 2 × 25.6 µs × 10 Mbps = 512 bits = 64 bytes.
- **Linked practical:** 3.6 Pure and slotted ALOHA
- **Read with:** F ch 12 (random access)
- **Exam questions:**
  - [1] Define vulnerable time.
  - [2] Why does CSMA/CD not work for wireless?
  - [3 num] ALOHA throughput or minimum frame size.
  - [7] Explain pure and slotted ALOHA with throughput derivation.

### L10. Taking turns, splitting the channel, joining networks

- **Syllabus topics:** MAC: controlled access, channelization, connecting devices
- **Story beat:** Meera's staff take turns with a talking stick (token), the manager calls on each one (polling), and the three branches each get their own share of the link.
- **Key words:** reservation, bitmap protocol, polling, token passing, binary countdown, FDMA, TDMA, CDMA, chip sequence, Walsh code, repeater, hub, bridge, switch, router, gateway
- **Main interactive visual:** CDMA mixer: four stations send bits, the channel adds them, and the receiver recovers one station with its code. Device ladder: tap a device to see which layer it works at and what it filters.
- **Worked example or numerical:** CDMA with Walsh codes A [+1 +1 +1 +1], B [+1 −1 +1 −1], C [+1 +1 −1 −1], D [+1 −1 −1 +1]. A sends 0, B sends 1, C is silent, D sends 1: channel [1, −3, −1, −1]. Decoding gives −1, +1, 0, +1. Binary countdown among 0010, 0100, 1001, 1010: station 1010 (10) wins.
- **Linked practical:** 3.7 Bitmap protocol, 3.8 Binary countdown, 4.1 Network components (hub, switch)
- **Read with:** F ch 12 (controlled access, channelization), ch 17; T ch 4 (collision-free protocols)
- **Exam questions:**
  - [1] What is a token?
  - [2] Difference between a hub and a switch.
  - [3 num] CDMA decode, or binary countdown winner.
  - [5] Explain controlled access methods with diagrams.

### L11. The network layer

- **Syllabus topics:** Network layer: introduction, network layer services, packet switching, network layer performance
- **Story beat:** An order leaves the Surat shop for the Mumbai branch, crossing routers it has never seen.
- **Key words:** packetizing, routing, forwarding, forwarding table, datagram approach, virtual-circuit approach, delay, throughput, packet loss, congestion
- **Main interactive visual:** Router hop map: a packet moves hop by hop, with each delay (transmission, propagation, processing, queuing) added on a bar.
- **Worked example or numerical:** Path of three links at 200 kbps, 100 kbps and 150 kbps: throughput is the minimum, 100 kbps. Total delay for n hops = n × (transmission + propagation + processing).
- **Linked practical:** 3.13 Network commands (traceroute shows the hops)
- **Read with:** F ch 18 (18.1 to 18.3)
- **Exam questions:**
  - [1] Routing vs forwarding.
  - [2] Two services of the network layer.
  - [3 num] Throughput or end-to-end delay of a path.
  - [5] Explain network layer performance measures.

### L12. An address for every device

- **Syllabus topics:** IPv4 addressing, forwarding of IP packet
- **Story beat:** Each branch needs its own block of addresses, and the Mumbai router must decide where each packet goes.
- **Key words:** IPv4 address, dotted decimal, classful, class A/B/C, netid, hostid, mask, CIDR, prefix, block, subnetting, network address, broadcast address, NAT, longest prefix match
- **Main interactive visual:** Address dissector: type an address and prefix, see the binary split into network and host parts, with first, last and count. Forwarding table game: pick the interface by longest prefix.
- **Worked example or numerical:** 205.16.37.39/28: first address 205.16.37.32, last 205.16.37.47, 16 addresses. 192.168.10.0/24 split into 4 subnets gives /26 blocks starting at .0, .64, .128 and .192.
- **Linked practical:** 3.14 Network details from an IP address (C program)
- **Read with:** F ch 18 (18.4 to 18.5)
- **Exam questions:**
  - [1] What is a network mask?
  - [2] Classful vs classless addressing.
  - [3 num] First address, last address and count for a CIDR block.
  - [7] Subnet a given block for given branch sizes and write the forwarding table.

### L13. Finding the path: routing

- **Syllabus topics:** Introduction of unicast routing, unicast routing algorithms, introduction of multicast routing
- **Story beat:** The truck that carries sarees between branches needs the cheapest route; later, Meera sends one sale message to all branches at once.
- **Key words:** least-cost path, distance vector, Bellman-Ford, count to infinity, split horizon, link state, Dijkstra, path vector, multicast, source-based tree, group-shared tree
- **Main interactive visual:** Dijkstra stepper: nodes light up as they are fixed, with the table filled step by step. Distance vector exchange shown round by round.
- **Worked example or numerical:** Graph A–B 2, A–C 5, B–C 1, B–D 4, C–D 1, C–E 3, D–E 1. Dijkstra from A: B 2, C 3 (via B), D 4 (via C), E 5 (via D).
- **Linked practical:** 3.9 Shortest path protocol
- **Read with:** F ch 20, ch 21 (multicast intro)
- **Exam questions:**
  - [1] What is the count-to-infinity problem?
  - [2] Distance vector vs link state.
  - [3 num] Distance vector update for one router.
  - [7] Run Dijkstra on a given graph and draw the shortest path tree.

### L14. The transport layer

- **Syllabus topics:** The transport service: services provided to the upper layers, transport service primitives; elements of transport protocol: addressing, connection establishment, connection release
- **Story beat:** Meera's order app must make sure an order reaches the branch server once, in full, even if the network loses packets.
- **Key words:** transport entity, TPDU, segment, LISTEN, CONNECT, SEND, RECEIVE, DISCONNECT, TSAP, port, three-way handshake, sequence number, delayed duplicate, symmetric and asymmetric release, two-army problem
- **Main interactive visual:** Handshake timeline: tap to send SYN, SYN+ACK and ACK, with sequence numbers filled in. A delayed duplicate arrives, and the student sees why three steps are needed.
- **Worked example or numerical:** Client starts at sequence 8000, server at 15000: SYN seq 8000; SYN+ACK seq 15000, ack 8001; ACK seq 8001, ack 15001.
- **Linked practical:** 3.16 Wireshark (capture a real handshake)
- **Read with:** T ch 6 (6.1 to 6.2)
- **Exam questions:**
  - [1] What is a TSAP?
  - [2] List the transport service primitives.
  - [3] Explain the two-army problem.
  - [7] Explain connection establishment with the three-way handshake, including delayed duplicates.

### L15. Not too fast, and many at once

- **Syllabus topics:** Flow control, multiplexing (with buffering)
- **Story beat:** The Mumbai server is slow on sale day; the app must not drown it. Ten customers use the app at the same time on one connection to the internet.
- **Key words:** flow control, buffer, sliding window, sender window, receiver window, Go-Back-N, Selective Repeat, upward multiplexing, downward multiplexing
- **Main interactive visual:** Sliding window: send frames, lose one, and watch Go-Back-N resend from the gap while Selective Repeat resends only the lost one.
- **Worked example or numerical:** With 3-bit sequence numbers: Go-Back-N window at most 2³ − 1 = 7, Selective Repeat at most 2² = 4. On 1 Mbps with 20 ms round trip and 1000-bit frames, about 20 frames are in flight, so a window near 20 keeps the line busy.
- **Linked practical:** None directly (theory and numericals).
- **Read with:** T ch 6 (6.2.4 to 6.2.5); F ch 23 (sliding window protocols)
- **Exam questions:**
  - [1] Define flow control.
  - [2] Upward vs downward multiplexing.
  - [3 num] Maximum window size for m-bit sequence numbers.
  - [5] Compare Go-Back-N and Selective Repeat with diagrams.

### L16. The application layer: email and the web

- **Syllabus topics:** Introduction of electronic mail, World Wide Web: architectural, HTTP, FTP, SMTP
- **Story beat:** Customers email orders, visit Meera's website, and her designer uploads new catalogue files by FTP.
- **Key words:** user agent, mail transfer agent, SMTP, POP3, IMAP, MIME, URL, client, server, browser, HTTP request, response, status code, persistent and non-persistent connection, cookie, FTP control and data connections
- **Main interactive visual:** Email journey: follow one mail from user agent to server to server to mailbox. HTTP inspector: tap parts of a request and response to see what each line means.
- **Worked example or numerical:** A page with 10 images over non-persistent HTTP needs 2 round trips per object: 11 objects × 2 = 22 RTT. Persistent without pipelining: 2 + 10 = 12 RTT (transfer time ignored).
- **Linked practical:** 3.13 Network commands (nslookup), 3.16 Wireshark (see HTTP), 4.10 Proxy server
- **Read with:** T ch 7 (7.2, 7.3); F ch 26
- **Exam questions:**
  - [1] Which port does FTP use for control?
  - [2] Persistent vs non-persistent HTTP.
  - [3] Explain the role of MIME.
  - [7] Explain the architecture of email with SMTP, POP3 and IMAP.

## Practicals

### Unit 3 · Practical list (17)

| # | Practical | Form | Theory from | Plan |
|---|---|---|---|---|
| 3.1 | Character stuffing and destuffing | Simulator + C program | L7 | Sender adds ESC before FLAG and ESC bytes; receiver removes them. Students type data and watch both sides. |
| 3.2 | Character stuffing and destuffing (listed twice) | Simulator + C program | L7 | The syllabus repeats 3.1. We use this slot for bit stuffing so both framing methods are covered. Please confirm. |
| 3.3 | Parity checker | Simulator + C program | L8 | Even and odd parity, then a two-dimensional parity grid that locates a single error. |
| 3.4 | CRC | Simulator + C program (built) | L8 | Done in phase 1. Step-by-step division at sender and receiver. |
| 3.5 | Checksum | Simulator + C program | L8 | One's complement sum with wrap-around, sender and receiver. |
| 3.6 | Pure and slotted ALOHA | Simulator + C program | L9 | Random frame times; count successes for a chosen G and compare with the formulas. |
| 3.7 | Bitmap protocol | Simulator + C program | L10 | Contention slots, then transmissions in order. |
| 3.8 | Binary countdown | Simulator + C program | L10 | Bit-by-bit arbitration; the highest address wins. |
| 3.9 | Shortest path protocol | Simulator + C program | L13 | Dijkstra on a graph the student draws, with the table filled step by step. |
| 3.10 | String encryption and decryption | Simulator + C program | L16 (supporting) | Caesar and a simple substitution cipher, plus XOR with a key. Shows why plain ciphers are weak. |
| 3.11 | Introduction to RS-232C and UART | Guide with interactive frame | L4 | Start bit, data bits, parity, stop bit drawn on a timeline; pin diagram of the DB-9 connector. |
| 3.12 | Byte transfer between 2 PCs using serial port (C) | Guide + C program | L4, L7 | Most new PCs have no serial port. The guide uses a USB-to-serial adapter, or a virtual null-modem pair (socat on Linux, com0com on Windows). |
| 3.13 | Network commands | Guide with sample outputs | L2, L11, L16 | ping, ipconfig/ifconfig, ip, tracert/traceroute, nslookup, netstat, arp, with real outputs explained line by line. |
| 3.14 | Network details from IP addressing scheme (C) | Simulator + C program | L12 | Input IP and prefix; output class, network address, broadcast, first and last host, host count. |
| 3.15 | Demonstration of Linux OS installation | Guide | L3 (supporting) | Install Ubuntu in VirtualBox step by step, with screenshots described in words. |
| 3.16 | Ethereal / Wireshark | Guide with annotated capture | L3, L14, L16 | Open a capture, filter, and read Ethernet, IP, TCP and HTTP headers layer by layer. |
| 3.17 | CISCO Packet Tracer | Guide | L1, L10 | Tour of the tool: place devices, connect them, use simulation mode. |

### Unit 4 · Practical list (13)

| # | Practical | Form | Theory from | Plan |
|---|---|---|---|---|
| 4.1 | Identification of network components | Guide with tap-to-identify pictures | L1, L6, L10 | Connectors (BNC, RJ-45, I/O box), cables (coaxial, twisted pair, UTP), NIC, switch and hub. |
| 4.2 | Wiring diagram for a lab of 10 systems | Guide with drawing exercise | L1 | Star layout to one switch, cable lengths and labels; students draw their own lab. |
| 4.3 | Interfacing with the network card (Ethernet) | Guide | L7 | Find the NIC, its MAC address and link status on Windows and Linux. |
| 4.4 | Preparation of network cables | Guide with colour-order game | L6 | T568A and T568B orders, straight and crossover cables, crimping and testing. |
| 4.5 | Establishment of a LAN | Guide | L1, L12 | Connect PCs to a switch, set IP addresses, test with ping. |
| 4.6 | Use of protocols in establishing a LAN | Guide | L3, L12 | Static IP vs DHCP, file sharing, checking with commands. |
| 4.7 | Troubleshooting of networks | Guide with fault-finding scenarios | L3 | Layer-by-layer checklist: cable, link light, IP, gateway, DNS. |
| 4.8 | Installation of network device drivers | Guide | L3 | Find and install a NIC driver on Windows and Linux. |
| 4.9 | Peer-to-peer and client-server installation | Guide | L1, L16 | Set up a shared folder (peer-to-peer) and a simple server that clients reach. |
| 4.10 | Use and installation of proxy server | Guide | L16 | Install Squid on Linux, point a browser at it, watch the access log. |
| 4.11 | Configuration of network devices in Packet Tracer | Guide | L10, L12 | Configure a switch and a router: hostname, interfaces, IP addresses. |
| 4.12 | Communication between devices in Packet Tracer | Guide | L11, L13 | Two LANs joined by a router; ping across; follow the packet in simulation mode. |
| 4.13 | Network traffic monitoring with Wireshark | Guide with annotated capture | L3, L9, L14 | Capture, filter by protocol and address, read statistics. |

## Points to check

- Syllabus check: every topic phrase in both syllabi is placed in a lecture or a practical above. Nothing is dropped.
- Credits differ between documents. The DCN syllabus page says PG-C-DSC-422, 4 credits, and you confirmed this. The programme scheme page in the NLP file lists Advanced NLP as CC-414 (4) and CC-415 P (4), and DCN as DSC-M-DTSC-244 T and P (2 + 2). I have followed what you told me: DCN 4 credits; NLP 2 theory + 2 practical.
- DCN practical 3.2 repeats 3.1 in the syllabus. I plan bit stuffing there. Please confirm or tell me the intended practical.
- The NLP theory syllabus cites SLP3 chapters 7, 8 and 10. The current SLP3 draft (Aug 2026) has renumbered chapters: 7 is Transformers and pretraining, 8 is Post-training, 10 is Interpretability. I cite chapters by title so the reference stays right if the numbering changes again.
- Emergent abilities are debated: Wei et al. 2022 report them; Schaeffer et al. 2023 argue some are an effect of the metric. Lecture 10 teaches both sides.
- Book section numbers for Forouzan and Tanenbaum are chapter-level from memory, not checked against the printed books.
- Story names (Meera, Riya) and story beats are new and can be changed.
- Every number in the worked examples was rechecked in Python today.
