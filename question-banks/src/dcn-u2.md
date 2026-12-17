# DCN · Unit 2 · OSI layers: MAC, network, transport and application

*PG-C-DSC-422 · Lectures 9 to 16 · Exam is theory only. Every question below has a model answer written the way a student could write it in the exam.*

## Conventions used in this unit

| Item | Convention |
|---|---|
| Units | 1 kbps = 1000 bit/s, 1 Mbps = 10⁶ bit/s, 1 Gbps = 10⁹ bit/s. 1 byte = 8 bits. 1 KB = 1000 bytes and 1 MB = 10⁶ bytes unless the question says otherwise. |
| Signal speed | 2 × 10⁸ m/s in copper or fibre unless the question gives another value. |
| ALOHA load and throughput | G and S are counted per frame time, not per second. Good frames per second = S × (1 ÷ Tfr), that is S × the number of frame times in one second (the channel's capacity in frames per second). The same value is frames offered per second × e^(−2G) for pure ALOHA or × e^(−G) for slotted ALOHA. Some textbook examples multiply S by the frames offered per second instead; that shortcut is right only when G = 1 and is not used in this bank (it would give 92 instead of 184 frames/s at 500 frames/s on a 1000 frames/s channel). |
| Rounding | Keep full precision in the working and round only the final answer: S to 3 decimal places, frames per second to the nearest whole frame, percentages to one decimal place. |
| CSMA/CD | Tp is the worst-case one-way propagation time between the two stations farthest apart. Minimum frame time = 2 × Tp. |
| CDMA | Bit 1 is sent as +1, bit 0 as −1, a silent station as 0. Codes A, B, C, D are the rows of the Walsh table W₄ in order: A [+1 +1 +1 +1], B [+1 −1 +1 −1], C [+1 +1 −1 −1], D [+1 −1 −1 +1]. A decoded value of 0 means silent, not bit 0. |
| Binary countdown | Addresses are sent highest bit first and the channel ORs the bits. The highest address wins. |
| Network delay | With n routers there are n + 1 links: transmission, propagation and processing happen n + 1 times (processing at every receiving node), queuing only at the n routers. A delay that is not given is taken as 0. |
| IPv4 header units | HLEN counts 4-byte words, total length counts bytes, fragmentation offset counts 8-byte units. Data in every fragment except the last is a multiple of 8 bytes. |
| Addresses and hosts | "Addresses" means every address in a block (N = 2³²⁻ⁿ). "Hosts" means usable host addresses, N − 2, because the first (network) and last (broadcast) addresses are not given to hosts. When a need is given in hosts, add 2 before rounding up to a power of 2. Subnets of different sizes are assigned largest first. |
| Routing | Dijkstra ties are broken alphabetically by node name. RIP's infinity is 16. In distance vector questions a router uses the neighbours' latest vectors and its own link costs. |
| Sliding window | m-bit sequence numbers run from 0 to 2ᵐ − 1. a = one-way propagation time ÷ frame transmission time. Go-Back-N: W ≤ 2ᵐ − 1. Selective Repeat: W ≤ 2ᵐ⁻¹. Counting transmissions uses the burst model of Lecture 15 (each burst sends a whole window). |
| TCP numbering | A SYN and a FIN each use one sequence number; a pure ACK uses none. The acknowledgement number is the next byte expected. |
| HTTP timing | Transmission time is ignored. Opening a TCP connection costs 1 RTT and each request and response costs 1 RTT. The base HTML file counts as one object. |
| Port numbers | FTP 20 (data, active mode) and 21 (control), SSH 22, SMTP 25 (587 for submission), DNS 53, HTTP 80, POP3 110, IMAP 143, HTTPS 443. |

## Contents of this unit

| Section | Marks each | Questions | Marks |
|---|---|---|---|
| A · Very short answers | 1 | 25 | 25 |
| B · Short answers | 2 | 20 | 40 |
| C · Short answers | 3 | 15 | 45 |
| D · Numericals (16 direct, 4 multi-step) | 3 | 20 | 60 |
| E · Long answers | 5 | 10 | 50 |
| F · Long answers | 6 | 8 | 48 |
| G · Long answers | 7 | 8 | 56 |
| Total | | 106 | 324 |

| Lecture | Topic | Questions |
|---|---|---|
| L9 | Random access | A1, A2, A3, B1, B2, B3, C1, C2, D1, D2, D3, D4, D5, E1, E2, G1, G2 |
| L10 | Controlled access, channelization, connecting devices | A4, A5, A6, A7, B4, B5, B6, C3, C4, C5, D6, D7, E3, F1, G3 |
| L11 | Network layer: services, packet switching, performance | A8, A9, B7, B8, B9, C6, C7, D8, D9, D10, E4, F2, G4 |
| L12 | IPv4 addressing and forwarding | A10, A11, A12, A13, B10, B11, C8, C9, D11, D12, D13, D14, E5, F3, G5 |
| L13 | Unicast and multicast routing | A14, A15, A16, A17, B12, B13, B14, C10, C11, D15, E6, E7, F4, G6 |
| L14 | Transport service, addressing, connection set-up and release | A18, A19, A20, B15, B16, C12, C13, D16, E8, F5, G7 |
| L15 | Flow control, multiplexing and buffering | A21, A22, B17, B18, C14, D17, D18, D19, E9, F6 |
| L16 | Email, WWW, HTTP, FTP, SMTP | A23, A24, A25, B19, B20, C15, D20, E10, F7, F8, G8 |

## Formula sheet

| Quantity | Formula | Symbols |
|---|---|---|
| Frame time | Tfr = frame size ÷ bit rate | |
| ALOHA load | G = frames offered per second × Tfr | G frames per frame time |
| Pure ALOHA | vulnerable time 2 × Tfr; S = G × e^(−2G); maximum 0.184 at G = 0.5 | S good frames per frame time |
| Slotted ALOHA | vulnerable time Tfr; S = G × e^(−G); maximum 0.368 at G = 1 | |
| Good frames per second | S ÷ Tfr = frames offered per second × P(success) | P = e^(−2G) pure, e^(−G) slotted |
| Propagation time | Tp = distance ÷ signal speed | |
| CSMA/CD minimum frame | Tfr ≥ 2 × Tp; minimum frame = 2 × Tp × bit rate | bits |
| Backoff range | R from 0 to 2ᴷ − 1; TB = R × slot time | K collisions so far |
| CDMA channel | sum of dᵢ × cᵢ | dᵢ = +1, −1 or 0 |
| CDMA decoding | (channel · cₓ) ÷ N | · inner product, N chips |
| Binary countdown | overhead log₂N bits; efficiency d ÷ (d + log₂N) | d frame bits, N stations |
| Bit-map efficiency | low load d ÷ (d + N); high load d ÷ (d + 1) | |
| Transmission delay | tr = L ÷ R | L bits, R bit/s |
| Propagation delay | pg = d ÷ s | d metres, s m/s |
| End-to-end delay | (n + 1)(tr + pg + pr) + n × qu | n routers |
| Path throughput | min{TR₁, TR₂, …, TRₙ} | |
| Transfer time | file bits ÷ throughput | |
| IPv4 header and data | header = HLEN × 4; data = total length − HLEN × 4 | bytes |
| Fragment data | (MTU − header) rounded down to a multiple of 8 | bytes |
| Fragment offset | first data byte ÷ 8 | |
| Addresses in a block | N = 2³²⁻ⁿ; usable hosts N − 2 | n prefix length |
| First and last address | first = address AND mask; last = address OR (NOT mask) = first + N − 1 | |
| Equal subnets | 2ˢ subnets, prefix n + s | s borrowed bits |
| Longest prefix match | use the matching row with the longest mask | |
| Bellman-Ford | Dₓ(y) = min over neighbours v of { c(x, v) + Dᵥ(y) } | |
| Hierarchical routing | own-region routers + (regions − 1) | two levels |
| TCP handshake | SYN seq x; SYN+ACK seq y, ack x + 1; ACK seq x + 1, ack y + 1 | x, y initial sequence numbers |
| TCP data | last byte = seq + length − 1; ack = seq + length | |
| UDP | data = length − 8 | bytes |
| Window limits | Go-Back-N W ≤ 2ᵐ − 1; Selective Repeat W ≤ 2ᵐ⁻¹ | m sequence bits |
| Utilisation | a = Tp ÷ Tt; U = W ÷ (1 + 2a), at most 1 | Tt frame transmission time |
| TCP window | rwnd = buffer − unread bytes; throughput limit = window ÷ RTT | |
| HTTP round trips | non-persistent 2(n + 1); persistent n + 2; pipelined 3; k parallel non-persistent 2 + 2⌈n ÷ k⌉ | n referenced objects |
| base64 | 4 × ⌈bytes ÷ 3⌉ characters (about 4/3 of the input) | |
| FTP port in PORT or PASV | p1 × 256 + p2 | last two numbers |

## Section A · Very short answers (1 mark)

**A1.** [L9] Define vulnerable time.

::: answer
The length of time during which another transmission would collide with a given frame. It is 2Tfr for pure ALOHA, Tfr for slotted ALOHA and Tp for CSMA.
:::

**A2.** [L9] What is the maximum throughput of pure ALOHA, and at what load is it reached?

::: answer
S = 1/(2e) ≈ 0.184, so 18.4% of the frame times carry a good frame. It is reached at G = 0.5 frames per frame time.
:::

**A3.** [L9] What is a jamming signal in CSMA/CD?

::: answer
A short signal that a station sends as soon as it detects a collision, so that every other station on the medium also learns that a collision has happened.
:::

**A4.** [L10] What is a token in controlled access?

::: answer
A special frame that circulates among the stations of a logical ring; only the station that holds the token has the right to send.
:::

**A5.** [L10] What is a chip sequence?

::: answer
The code of a station in CDMA: a sequence of N values of +1 and −1 (a row of the Walsh table) that is orthogonal to the codes of all the other stations.
:::

**A6.** [L10] Define channelization.

::: answer
A multiple access method in which the available bandwidth of a link is shared among stations in frequency (FDMA), in time (TDMA) or through codes (CDMA).
:::

**A7.** [L10] What is a gateway?

::: answer
A connecting device that works at all layers (in the traditional sense) and joins networks that use different protocols, translating messages from one protocol stack to the other.
:::

**A8.** [L11] Distinguish routing and forwarding.

::: answer
Routing finds the best path to each destination and builds the forwarding tables, ahead of time. Forwarding is the per-packet action of looking up the table and sending the packet out of the right interface.
:::

**A9.** [L11] What is MTU?

::: answer
Maximum transfer unit: the largest payload, in bytes, that a frame of a given link-layer network can carry (1500 bytes for Ethernet).
:::

**A10.** [L12] What is a network mask?

::: answer
A 32-bit number with 1s in the n prefix (network) positions and 0s in the suffix (host) positions; ANDing it with any address of the block gives the network address.
:::

**A11.** [L12] Name the three private IPv4 address blocks.

::: answer
10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16 (RFC 1918).
:::

**A12.** [L12] What is longest prefix match?

::: answer
The forwarding rule by which, when several rows of a forwarding table match a destination address, the router uses the row with the longest mask (the most specific block).
:::

**A13.** [L12] Give the range of the first byte of a class C address and its default mask.

::: answer
192 to 223 (first bits 110); default mask 255.255.255.0.
:::

**A14.** [L13] State the optimality principle.

::: answer
If router J is on the optimal path from router I to router K, then the optimal path from J to K also falls along the same route.
:::

**A15.** [L13] What is the count-to-infinity problem?

::: answer
In distance vector routing, after a link or router fails, routers keep believing each other's stale routes, so the costs rise slowly, step by step, until they reach the value used for infinity (16 in RIP); packets loop meanwhile.
:::

**A16.** [L13] What is a sink tree?

::: answer
The tree formed by the optimal paths from all routers to one destination, with the destination as the root. Forouzan calls it a least-cost tree.
:::

**A17.** [L13] Which IPv4 address block is used for multicast groups?

::: answer
Class D, 224.0.0.0 to 239.255.255.255, that is 224.0.0.0/4.
:::

**A18.** [L14] What is a TSAP?

::: answer
A transport service access point: the transport-layer address (a port in the Internet) at which a process attaches to be reached by the transport layer.
:::

**A19.** [L14] What is a socket?

::: answer
The combination of an IP address and a port number, such as 14.24.74.1:443. A TCP connection is identified by a pair of sockets (source IP, source port, destination IP, destination port).
:::

**A20.** [L14] What is a delayed duplicate?

::: answer
An old copy of a packet that was held up in the network and arrives late, after the sender has already retried, so that it could be mistaken for a new packet.
:::

**A21.** [L15] Define flow control.

::: answer
A set of procedures that stops a fast sender from sending more data than a slow receiver can accept and process, by letting the receiver regulate the sender (acknowledgements, window or credit).
:::

**A22.** [L15] What is the bandwidth-delay product?

::: answer
Bandwidth × round-trip time: the number of bits that can be in transit on a link, which is the window needed to keep the line busy. For 1 Mbps and 20 ms it is 20,000 bits.
:::

**A23.** [L16] Which port does the FTP control connection use?

::: answer
TCP port 21. (In active mode the server's data connection uses port 20.)
:::

**A24.** [L16] What is a URL? Give an example.

::: answer
A Uniform Resource Locator, the address of one web object, in the form protocol://host:port/path, for example http://meera.example.com:8080/sarees/silk.html.
:::

**A25.** [L16] Why is SMTP called a push protocol?

::: answer
Because the sending side opens the connection and pushes the message to the receiving server (TCP port 25); SMTP has no commands to pull mail out of a mailbox, so the reader uses POP3 or IMAP for that.
:::

## Section B · Short answers (2 marks)

**B1.** [L9] Why does CSMA/CD not work for wireless networks?

::: answer
- A radio cannot listen while it sends: its own strong signal drowns the weak incoming signal, so it cannot sense a collision.
- Hidden stations: two stations out of range of each other cannot hear each other, so their collision at the access point goes unnoticed.
- Signal strength falls with distance, so a collision may add too little energy to detect. Hence wireless LANs use CSMA/CA.
:::

**B2.** [L9] Differentiate 1-persistent and nonpersistent CSMA.

::: answer
- 1-persistent: if the line is idle, send at once (probability 1); if busy, keep sensing and send the moment it becomes idle. No idle time is wasted, but two waiting stations send together and collide. Classic Ethernet uses it.
- Nonpersistent: if the line is idle, send; if busy, wait a random time and then sense again. Fewer collisions, but the line can stay idle while stations wait, so efficiency falls.
:::

**B3.** [L9] Name the three families of multiple access protocols with examples of each.

::: answer
- Random access (no station in charge, collisions possible): ALOHA, CSMA, CSMA/CD, CSMA/CA.
- Controlled access (stations agree who sends next): reservation, polling, token passing.
- Channelization (the channel is split): FDMA, TDMA, CDMA.
:::

**B4.** [L10] Differentiate a hub and a switch.

::: answer
- Hub: physical layer device, a multiport repeater; sends every frame out of every port; reads no addresses; all ports form one collision domain; half duplex.
- Switch: physical and data link layer device; reads MAC addresses and forwards a frame only to the destination's port using a learned table; each port is its own collision domain; supports full duplex.
:::

**B5.** [L10] Differentiate FDMA and TDMA.

::: answer
- FDMA: the bandwidth is divided into frequency bands; each station keeps its own band all the time; guard bands separate the bands.
- TDMA: every station uses the whole bandwidth, but only in its own time slot; stations must be synchronised and guard times are added between slots.
- Both are data link layer access methods; FDM and TDM are the matching physical layer multiplexing techniques.
:::

**B6.** [L10] Differentiate a repeater and an amplifier.

::: answer
- An amplifier boosts the whole signal, so the noise on it is boosted too.
- A repeater regenerates the original bit pattern from the weakened signal and sends a fresh copy, so the noise is removed. It must be placed before the signal becomes too weak to read.
:::

**B7.** [L11] Explain any two services of the network layer.

::: answer
- Packetizing: the source encapsulates the upper-layer payload in a packet with a header holding the source and destination addresses; the destination decapsulates it; routers on the way do not change the payload.
- Routing and forwarding: routing protocols find the best paths and fill forwarding tables ahead of time; each router forwards every arriving packet to the output interface the table gives for its destination.
:::

**B8.** [L11] Differentiate the datagram and virtual-circuit approaches to packet switching.

::: answer
- Datagram: connectionless; no set-up; each packet is routed independently by its full destination address; packets may take different paths and arrive out of order; routers keep no connection state. The Internet (IP) works this way.
- Virtual circuit: connection-oriented; set-up, data transfer and teardown phases; packets carry a short label (VCI) that is swapped at each router; all packets follow one path and arrive in order; routers keep a table row per circuit (ATM, frame relay, MPLS).
:::

**B9.** [L11] Name the four kinds of delay a packet meets at each hop.

::: answer
- Transmission delay: putting all the bits on the line, L ÷ R.
- Propagation delay: a bit travelling along the link, d ÷ s.
- Processing delay: receiving the packet, checking the header and looking up the table.
- Queuing delay: waiting in the router's output queue; it depends on the load.
:::

**B10.** [L12] Differentiate classful and classless addressing.

::: answer
- Classful: the address space is split into fixed classes A to E; the class, read from the first bits, fixes the netid length (8, 16 or 24 bits); blocks come in only three sizes, so many addresses are wasted.
- Classless (CIDR): blocks of any power-of-2 size; the prefix length n is written with the address as a.b.c.d/n; the mask has n ones; less waste, and blocks can be aggregated.
:::

**B11.** [L12] What are the network address and the broadcast address of a block? Why does a block of N addresses have only N − 2 usable host addresses?

::: answer
- The network address is the first address of the block (suffix all 0s); it names the network in routing tables.
- The broadcast address is the last address (suffix all 1s); a packet sent to it goes to every host of that network.
- Neither is given to a host, so N − 2 addresses are left for hosts. A /30 block has only 2 usable addresses, just enough for a link between two routers.
:::

**B12.** [L13] Differentiate distance vector and link state routing.

::: answer
- Distance vector: each router sends its whole table (cost to every destination) to its neighbours only; uses Bellman-Ford; converges slowly and can count to infinity; little memory and CPU; example RIP.
- Link state: each router floods only the costs of its own links to every router; each router builds the full map and runs Dijkstra; converges fast with no count to infinity; needs more memory and CPU; examples OSPF and IS-IS.
:::

**B13.** [L13] What is flooding? Give two ways to limit its duplicates.

::: answer
Flooding sends every incoming packet out on every line except the one it arrived on. Ways to limit duplicates (any two):

- a hop counter, set to the network diameter and decremented at each hop, with the packet dropped at zero;
- sequence numbers, so each router forwards a given packet only once;
- selective flooding, only on lines going roughly in the right direction.
:::

**B14.** [L13] Why is multicasting better than multiple unicast or broadcast for sending one message to a group?

::: answer
- Multiple unicast sends one copy per receiver, so links near the source carry the same bytes many times.
- Broadcast sends to every router and host, including those that did not ask for it.
- Multicast sends one copy on each link of a tree and duplicates it only where the tree branches towards members, so it uses the fewest transmissions and reaches only the group.
:::

**B15.** [L14] List the transport service primitives and the TPDU each sends.

::: answer
LISTEN (none; block until a process tries to connect), CONNECT (CONNECTION REQUEST), SEND (DATA), RECEIVE (none; block until a DATA TPDU arrives), DISCONNECT (DISCONNECTION REQUEST).
:::

**B16.** [L14] Differentiate asymmetric and symmetric connection release.

::: answer
- Asymmetric: either side ends the whole connection at once, like hanging up a telephone; data still in flight towards the side that released may be lost.
- Symmetric: the connection is treated as two one-way connections and each direction is released separately by its own sender; a side that has finished sending can still receive until the other side also releases.
:::

**B17.** [L15] Differentiate upward and downward multiplexing.

::: answer
- Upward: several transport connections share one network connection, to save cost when the carrier charges for each open network connection.
- Downward: one transport connection is spread over several network connections (TPDUs sent round robin), to get more bandwidth than one connection's window allows; with k connections, up to k times the bandwidth.
:::

**B18.** [L15] Differentiate flow control and congestion control.

::: answer
- Flow control is end to end between one sender and one receiver and protects the receiver's buffer (TCP's receiver window, rwnd).
- Congestion control protects the routers and links of the network from too much total traffic (TCP's congestion window, cwnd).
- TCP sends at most min(rwnd, cwnd).
:::

**B19.** [L16] Differentiate persistent and non-persistent HTTP.

::: answer
- Non-persistent (default in HTTP/1.0): a new TCP connection for each object, closed after one request and response; 2 RTT per object.
- Persistent (default in HTTP/1.1): one connection carries many requests and responses, saving the set-up RTT and server load; with pipelining, requests are sent without waiting for replies.
:::

**B20.** [L16] Differentiate POP3 and IMAP.

::: answer
- POP3 (TCP port 110) downloads mail to one device and usually deletes it from the server (delete mode) or keeps it (keep mode); simple; mail can be read offline.
- IMAP (TCP port 143) keeps mail on the server with folders, search and download of only headers or parts; suits several devices, such as a phone and a laptop.
:::

## Section C · Short answers (3 marks)

**C1.** [L9] Explain the jamming signal and binary exponential backoff in CSMA/CD.

::: answer
- On detecting a collision, a station stops sending its frame and sends a short jamming signal so that every station knows of the collision.
- It increases its attempt count K by 1. If K exceeds Kmax (often 15) it aborts the frame.
- Otherwise it waits TB = R × slot time, with R chosen at random from 0 to 2ᴷ − 1. The range doubles after each collision (binary exponential backoff), so stations that collided are spread apart and are unlikely to collide again.
:::

**C2.** [L9] What is the hidden station problem? How do RTS, CTS and the NAV solve it in CSMA/CA?

::: answer
- Hidden stations: stations A and C are both in range of the access point B but out of range of each other, so neither hears the other and their frames collide at B unnoticed.
- Before sending data, A sends a short request to send (RTS). B answers with clear to send (CTS), which C also hears, though it could not hear A.
- Each RTS and CTS carries the time the exchange will take. Every station that hears either one sets its network allocation vector (NAV) to that time and stays silent, so C does not send while A's frame is on the air.
:::

**C3.** [L10] Explain the poll and select functions of polling.

::: answer
- One device is the primary station and the others are secondaries; all data passes through the primary.
- Select (primary has data for a secondary): the primary sends SEL; the secondary replies ACK if it is ready; the primary sends the data; the secondary acknowledges it.
- Poll (primary wants data): the primary asks each secondary in turn; a secondary with nothing to send replies NAK; one with data sends it, and the primary replies ACK. Drawback: if the primary fails, the whole system stops.
:::

**C4.** [L10] Explain token passing and token management.

::: answer
- The stations form a logical ring: each knows its predecessor and its successor. A special frame, the token, circulates; only the station holding it may send, and when it has finished it passes the token to its successor.
- Token management: a holding time limits how long a station keeps the token; a monitor checks that the token is not lost or duplicated and makes a new one if needed; priorities can be given to stations or kinds of data.
- The logical ring can run on a physical ring, a dual ring (the second ring is a spare), a bus (token bus) or a star (star ring).
:::

**C5.** [L10] How does a transparent (learning) switch build its table and forward frames?

::: answer
- The table starts empty. When a frame arrives, the switch records "source address is on this port", so it learns from the source address.
- It then looks up the destination address: if known, it forwards the frame only to that port; if unknown, it floods the frame to every other port.
- If switches are joined in a loop, frames could circulate for ever, so switches run the spanning tree algorithm to block the extra links.
:::

**C6.** [L11] Explain the effect of congestion on delay and throughput.

::: answer
- Congestion is the state in which the load on the network is greater than its capacity.
- Delay: as the load approaches capacity, queues grow and the queuing delay rises without limit.
- Throughput: it rises with load up to capacity, then falls instead of levelling off, because routers spend their time on packets that are later dropped and sent again. Draw both graphs against load, with capacity marked.
:::

**C7.** [L11] Explain the role of the identification, flags and fragmentation offset fields of the IPv4 header.

::: answer
- Identification (16 bits): every fragment of one datagram carries the same value, so the destination knows which fragments belong together.
- Flags (3 bits): reserved, D (do not fragment; if set and the datagram is too big, it is dropped and an ICMP error is sent) and M (more fragments; 1 on every fragment except the last).
- Fragmentation offset (13 bits): the position of the fragment's data in the original datagram, in 8-byte units, so the destination can put the fragments back in order.
:::

**C8.** [L12] What is address aggregation? Why does it need longest prefix match?

::: answer
- An ISP that hands out many small blocks from one large block can advertise just the one large block; routers outside need only one row for it. This is address aggregation, and it keeps routing tables small.
- If one customer's small block is reached another way, a router keeps a more specific row for it as well as the aggregate row; the destination then matches both rows.
- Longest prefix match picks the longer (more specific) mask, so the exception wins over the aggregate. Tables are sorted from the longest mask to the shortest, with the default 0.0.0.0/0 last.
:::

**C9.** [L12] Explain the special addresses 0.0.0.0, 255.255.255.255 and 127.0.0.1.

::: answer
- 0.0.0.0/32: "this host", used as a source address by a host that does not yet know its own address (for example while asking for one).
- 255.255.255.255/32: limited broadcast on the local network; routers do not forward it.
- 127.0.0.1 (block 127.0.0.0/8): loopback; a packet sent to it never leaves the host, so it is used to test software on the same machine.
:::

**C10.** [L13] Compare source-based trees and group-shared trees in multicast routing.

::: answer
- Source-based tree: one shortest-path tree per (source, group), rooted at the source; every member gets a shortest path, but routers keep many trees. Used by DVMRP, MOSPF and PIM-DM.
- Group-shared tree: one tree per group, rooted at a core or rendezvous point router; senders send to the core first; fewer trees, but some paths are longer and the core can become a bottleneck. Used by CBT and PIM-SM.
- Both avoid loops with reverse path forwarding and remove branches without members by pruning.
:::

**C11.** [L13] Explain split horizon and poison reverse.

::: answer
- Count to infinity happens because a router can learn back from a neighbour the route it gave to that neighbour.
- Split horizon: a router never tells a neighbour about a route it learned from that neighbour. Poison reverse: it does tell, but advertises that route with cost ∞ (16 in RIP).
- In the line A-B-C-D-E, after the A-B link fails, the bad news then moves one hop per exchange and all routers show 16 after 4 exchanges instead of 15. Split horizon can still fail when three routers form a loop.
:::

**C12.** [L14] Explain the two-army problem.

::: answer
- Two blue armies on two hills must attack together to beat the white army in the valley between them; their messengers cross the valley and may be captured.
- However many acknowledgements are exchanged, the sender of the last message never knows whether it arrived. If the protocol is safe without that last message, the message was not needed: drop it and repeat the argument, until nothing is left.
- So no protocol over an unreliable channel can make both sides certain. Real connection release uses a three-way exchange with timers and accepts a small risk.
:::

**C13.** [L14] A client knows a server's IP address but not its port. Describe two ways it can find the right TSAP.

::: answer
- Well-known ports: common services listen on fixed ports (HTTP 80, SMTP 25, DNS 53), so no lookup is needed for them.
- Portmapper (directory server): a special process listens on a well-known TSAP; the client sends it the service name and gets back the TSAP, then connects there.
- Initial connection protocol: one process server (like inetd) listens on many ports at once; when a request arrives it starts the right server and hands over the connection.
:::

**C14.** [L15] Explain dynamic buffer allocation with credits. How can a lost credit cause deadlock?

::: answer
- The sender asks for buffers; the receiver grants as many as it can spare. Acknowledgements and buffer grants are separate: "ack = k, buf = b" means everything up to k has arrived and TPDUs k + 1 to k + b may be sent.
- Example: B grants buf = 4; A sends 0 to 3 and stops; B sends ack = 3, buf = 2; A sends 4 and 5; B sends ack = 5, buf = 0, so A must wait.
- If B's later grant (ack = 5, buf = 3) is lost, A waits for credit and B waits for data: deadlock. The fix is for each side to send control TPDUs periodically, so a lost credit is repeated (TCP uses window probes).
:::

**C15.** [L16] What is the role of MIME in electronic mail?

::: answer
- Classic mail (RFC 5322 over SMTP) carries only 7-bit ASCII text. MIME lets mail carry other languages, images, audio, video and files by converting them to ASCII at the sender and back at the receiver.
- It adds five headers: MIME-Version, Content-Type (type/subtype such as image/jpeg or multipart/mixed), Content-Transfer-Encoding (7bit, 8bit, binary, base64, quoted-printable), Content-Id and Content-Description.
- base64 turns every 3 bytes into 4 characters, so encoded data is about 4/3 of the original size.
:::

## Section D · Numericals (3 marks)

Each numerical is tagged [direct] (one substitution into the formula sheet) or [multi-step] (two or three linked steps). Sixteen of the twenty are [direct].

**D1.** [L9] [direct] A shared radio channel runs at 100 kbps and carries 500-bit frames. Find the frame time and the vulnerable time for pure and for slotted ALOHA. If all stations together offer 100 frames per second, what is the load G?

::: answer
1. Tfr = 500 ÷ 100,000 = 0.005 s = 5 ms.
2. Pure ALOHA vulnerable time = 2 × Tfr = 10 ms.
3. Slotted ALOHA vulnerable time = Tfr = 5 ms.
4. G = 100 × 0.005 = 0.5 frames per frame time.

**Answer: Tfr = 5 ms; vulnerable time 10 ms (pure) and 5 ms (slotted); G = 0.5.**
:::

**D2.** [L9] [direct] A pure ALOHA network sends 200-bit frames on a 200 kbps channel. All stations together offer 500 frames per second. Find G, the throughput S and the number of good frames per second.

::: answer
1. Tfr = 200 ÷ 200,000 = 1 ms, so the channel has 1000 frame times per second.
2. G = 500 × 0.001 = 0.5.
3. S = G × e^(−2G) = 0.5 × e^(−1) = 0.5 × 0.3679 = 0.184 good frames per frame time. This is the pure ALOHA maximum.
4. Good frames per second = S ÷ Tfr = 0.1839 × 1000 ≈ 184. Check: 500 × e^(−1) = 500 × 0.3679 ≈ 184.

**Answer: G = 0.5, S = 0.184, about 184 frames/s get through.** (Multiplying S by the 500 offered frames would give 92, which is wrong, because S is per frame time.)
:::

**D3.** [L9] [direct] A slotted ALOHA channel runs at 2 Mbps with 1000-bit frames. All stations together offer 1000 frames per second. Find G, S and the good frames per second.

::: answer
1. Tfr = 1000 ÷ (2 × 10⁶) = 0.5 ms, so there are 2000 slots per second.
2. G = 1000 × 0.0005 = 0.5.
3. S = G × e^(−G) = 0.5 × e^(−0.5) = 0.5 × 0.60653 = 0.30327, that is 0.303.
4. Good frames per second = S ÷ Tfr = 0.30327 × 2000 = 606.5. Check: 1000 × e^(−0.5) = 606.5.

**Answer: G = 0.5, S = 0.303, about 607 frames/s.**
:::

**D4.** [L9] [direct] A CSMA/CD network has a bit rate of 10 Mbps and a maximum propagation time of 25.6 µs. What is the minimum frame size?

::: answer
1. Condition: Tfr ≥ 2 × Tp = 2 × 25.6 = 51.2 µs.
2. Minimum frame = 51.2 × 10⁻⁶ s × 10 × 10⁶ bit/s = 512 bits.
3. 512 ÷ 8 = 64 bytes. This is the minimum frame of standard Ethernet; shorter data is padded.

**Answer: minimum frame 512 bits = 64 bytes.**
:::

**D5.** [L9] [multi-step] A CSMA/CD network runs at 1 Gbps. The longest cable is 400 m and signals travel at 2 × 10⁸ m/s. Find the propagation time, the minimum frame size in bits and bytes, and the range of R after the 4th collision.

::: answer
1. Tp = 400 ÷ (2 × 10⁸) = 2 × 10⁻⁶ s = 2 µs.
2. Tfr ≥ 2 × Tp = 4 µs.
3. Minimum frame = 4 × 10⁻⁶ × 10⁹ = 4000 bits = 4000 ÷ 8 = 500 bytes.
4. After the 4th collision K = 4, so R is chosen from 0 to 2⁴ − 1 = 15.

**Answer: Tp = 2 µs; minimum frame 4000 bits = 500 bytes; R from 0 to 15.**
:::

**D6.** [L10] [direct] Four stations use CDMA with the Walsh codes A [+1 +1 +1 +1], B [+1 −1 +1 −1], C [+1 +1 −1 −1] and D [+1 −1 −1 +1]. The receiver sees the channel signal [1, 3, −1, 1]. Decode what each station sent.

::: answer
Decoded value = (channel · code) ÷ 4.

1. A: (1)(1) + (3)(1) + (−1)(1) + (1)(1) = 4; 4 ÷ 4 = +1, bit 1.
2. B: 1 − 3 − 1 − 1 = −4; −4 ÷ 4 = −1, bit 0.
3. C: 1 + 3 + 1 − 1 = 4; +1, bit 1.
4. D: 1 − 3 + 1 + 1 = 0; 0, silent.

**Answer: A sent 1, B sent 0, C sent 1, D was silent.**
:::

**D7.** [L10] [direct] A LAN has 64 stations and frames of 500 bits. Find the overhead and efficiency of binary countdown, and the efficiency of the basic bit-map protocol at low load and at high load.

::: answer
1. Binary countdown overhead = log₂64 = 6 bits per frame.
2. Binary countdown efficiency = 500 ÷ (500 + 6) = 0.988, that is 98.8%.
3. Bit-map, low load (one frame pays all 64 bits): 500 ÷ (500 + 64) = 0.887, that is 88.7%.
4. Bit-map, high load (64 frames share 64 bits): 500 ÷ (500 + 1) = 0.998, that is 99.8%.

**Answer: binary countdown 6 bits, 98.8%; bit-map 88.7% at low load and 99.8% at high load.**
:::

**D8.** [L11] [direct] A path has three links of 10 Mbps, 4 Mbps and 8 Mbps. Find the throughput of the path and the time to send a 5 MB file. What is the time if the 4 Mbps link is upgraded to 12 Mbps?

::: answer
1. Throughput = min(10, 4, 8) = 4 Mbps (the bottleneck).
2. File = 5 × 10⁶ × 8 = 40,000,000 bits.
3. Time = 40,000,000 ÷ 4,000,000 = 10 s.
4. After the upgrade the bottleneck is min(10, 12, 8) = 8 Mbps: 40,000,000 ÷ 8,000,000 = 5 s.

**Answer: throughput 4 Mbps; 10 s; 5 s after the upgrade.**
:::

**D9.** [L11] [multi-step] An 8000-bit packet crosses 4 links of 2 Mbps, each 1000 km long (2 × 10⁸ m/s), through 3 routers. Processing is 0.5 ms at each receiving node and queuing is 1 ms at each router. Find the end-to-end delay.

::: answer
1. tr = 8000 ÷ (2 × 10⁶) = 0.004 s = 4 ms.
2. pg = 1,000,000 ÷ (2 × 10⁸) = 0.005 s = 5 ms.
3. n = 3 routers, so n + 1 = 4 links and 4 receiving nodes: 4 × (4 + 5 + 0.5) = 38 ms.
4. Queuing at 3 routers: 3 × 1 = 3 ms.
5. Total = 38 + 3 = 41 ms.

**Answer: end-to-end delay = 41 ms.**
:::

**D10.** [L11] [multi-step] A 3000-byte IPv4 datagram with a 20-byte header must cross a network with MTU 1000 bytes. Give the total length, offset and M flag of every fragment.

::: answer
1. Data = 3000 − 20 = 2980 bytes.
2. Most data per fragment = 1000 − 20 = 980, rounded down to a multiple of 8 = 976 bytes.
3. Split: 976 + 976 + 976 + 52 = 2980. First data bytes: 0, 976, 1952, 2928.
4. Offsets: 0 ÷ 8 = 0; 976 ÷ 8 = 122; 1952 ÷ 8 = 244; 2928 ÷ 8 = 366.
5. Total lengths: 976 + 20 = 996 for the first three, 52 + 20 = 72 for the last. M = 1 except on the last. All four keep the same identification.

**Answer: four fragments: (996 bytes, offset 0, M = 1), (996 bytes, offset 122, M = 1), (996 bytes, offset 244, M = 1), (72 bytes, offset 366, M = 0).**
:::

**D11.** [L12] [direct] An address in a block is 190.87.140.202/29. Find the mask, the first address, the last address, the number of addresses and the number of usable hosts.

::: answer
1. N = 2³²⁻²⁹ = 2³ = 8. Mask 255.255.255.248.
2. 202 = 11001010. AND 11111000 = 11001000 = 200. First: 190.87.140.200.
3. 11001010 OR 00000111 = 11001111 = 207. Last: 190.87.140.207. Check: 200 + 8 − 1 = 207.
4. Usable hosts = 8 − 2 = 6.

**Answer: mask 255.255.255.248; first 190.87.140.200; last 190.87.140.207; 8 addresses; 6 hosts.**
:::

**D12.** [L12] [direct] An address in a block is 172.16.45.14/20. Find the mask, the first address, the last address and the number of addresses.

::: answer
1. N = 2³²⁻²⁰ = 2¹² = 4096. Mask 255.255.240.0: the third byte is cut.
2. Third byte 45 = 00101101. AND 11110000 = 00100000 = 32; the fourth byte becomes 0. First: 172.16.32.0.
3. 00101101 OR 00001111 = 00101111 = 47; the fourth byte becomes 255. Last: 172.16.47.255.
4. Check: 4096 addresses = 16 values of the third byte (32 to 47) × 256.

**Answer: mask 255.255.240.0; first 172.16.32.0; last 172.16.47.255; 4096 addresses.**
:::

**D13.** [L12] [direct] Divide 200.10.20.0/24 into 8 equal subnets. Give the prefix, the mask, the addresses and usable hosts per subnet, and the range of the first, second and last subnet.

::: answer
1. 8 = 2³, so borrow 3 bits: prefix /27, mask 255.255.255.224.
2. Addresses per subnet = 2³²⁻²⁷ = 32; usable hosts = 30.
3. Subnet 1: 200.10.20.0 to 200.10.20.31. Subnet 2: 200.10.20.32 to 200.10.20.63. Subnet 8: 200.10.20.224 to 200.10.20.255.

**Answer: /27, mask 255.255.255.224, 32 addresses (30 hosts) each; 200.10.20.0 to 200.10.20.31, 200.10.20.32 to 200.10.20.63, and 200.10.20.224 to 200.10.20.255.**
:::

**D14.** [L12] [multi-step] A router's forwarding table has these rows: 60.20.10.64/26 → m2; 60.20.10.0/24 → m1; 60.20.8.0/22 → m0; 0.0.0.0/0 → m3. Forward packets for 60.20.10.70, 60.20.10.5, 60.20.9.200 and 60.20.12.1.

::: answer
The table is already sorted by mask length; the first match is the longest.

1. 60.20.10.70: AND /26 (255.255.255.192) gives 60.20.10.64, a match, so m2. (It also matches /24 and /22, but /26 is longest.)
2. 60.20.10.5: /26 gives 60.20.10.0, not .64; /24 gives 60.20.10.0, a match, so m1.
3. 60.20.9.200: /26 gives 60.20.9.192 and /24 gives 60.20.9.0, no; /22 (255.255.252.0) gives third byte 9 AND 252 = 8, so 60.20.8.0, a match, so m0.
4. 60.20.12.1: /22 gives 60.20.12.0, not 60.20.8.0; only the default matches, so m3.

**Answer: 60.20.10.70 → m2; 60.20.10.5 → m1; 60.20.9.200 → m0; 60.20.12.1 → m3.**
:::

**D15.** [L13] [direct] Router R has neighbours A (link cost 3), B (link cost 6) and C (link cost 2). For destination T, A reports 7, B reports 2 and C reports 9. Find R's cost to T and the next hop. In the next exchange the R-B link cost rises to 10. What changes?

::: answer
Dᵣ(T) = min over neighbours of (link cost + reported cost).

1. Via A: 3 + 7 = 10. Via B: 6 + 2 = 8. Via C: 2 + 9 = 11. Minimum 8, via B.
2. With the R-B cost at 10: via B = 10 + 2 = 12. Via A = 10 is now the smallest.

**Answer: cost 8 via B; after the change, cost 10 via A.**
:::

**D16.** [L14] [direct] A TCP client chooses initial sequence number 5200 and the server chooses 9000. Write the three handshake segments. The client then sends 300 bytes. Give the sequence number of that segment, its byte range and the server's acknowledgement.

::: answer
1. SYN: seq 5200.
2. SYN+ACK: seq 9000, ack 5201.
3. ACK: seq 5201, ack 9001 (it carries no data and uses no number).
4. Data: seq 5201, bytes 5201 to 5201 + 300 − 1 = 5500.
5. Server's acknowledgement = 5201 + 300 = 5501.

**Answer: SYN seq 5200; SYN+ACK seq 9000, ack 5201; ACK seq 5201, ack 9001; data seq 5201, bytes 5201 to 5500; server ack 5501.**
:::

**D17.** [L15] [direct] Find the maximum sender window for Go-Back-N and for Selective Repeat with (a) 4-bit, (b) 5-bit and (c) 7-bit sequence numbers.

::: answer
Go-Back-N W ≤ 2ᵐ − 1; Selective Repeat W ≤ 2ᵐ⁻¹.

1. m = 4: GBN 2⁴ − 1 = 15; SR 2³ = 8.
2. m = 5: GBN 31; SR 16.
3. m = 7: GBN 127; SR 64.

**Answer: (a) GBN 15, SR 8; (b) GBN 31, SR 16; (c) GBN 127, SR 64.**
:::

**D18.** [L15] [direct] A 4 Mbps link has a one-way propagation delay of 5 ms and carries 2000-bit frames. Find a, the window needed for full utilisation, and the utilisation with stop-and-wait and with a window of 5.

::: answer
1. Tt = 2000 ÷ (4 × 10⁶) = 0.5 ms.
2. a = 5 ÷ 0.5 = 10; 1 + 2a = 21. A window of 21 or more gives 100%.
3. Stop-and-wait: U = 1 ÷ 21 = 4.8%.
4. W = 5: U = 5 ÷ 21 = 0.238, that is 23.8%.

**Answer: a = 10; window 21 for 100%; stop-and-wait 4.8%; W = 5 gives 23.8%.**
:::

**D19.** [L15] [direct] A TCP receiver has a buffer of 16,000 bytes, of which 6000 bytes have been received but not yet read by the application. What window does it advertise? With a round trip of 50 ms, what is the most throughput this window allows?

::: answer
1. rwnd = buffer − unread = 16,000 − 6000 = 10,000 bytes.
2. Bits per round trip = 10,000 × 8 = 80,000 bits.
3. Throughput limit = window ÷ RTT = 80,000 ÷ 0.05 = 1,600,000 bit/s.

**Answer: rwnd = 10,000 bytes; at most 1.6 Mbps.**
:::

**D20.** [L16] [direct] A web page has a base HTML file and 6 images on the same server. RTT = 30 ms. Ignoring transmission time, find the time to load the page with (a) non-persistent HTTP, (b) persistent HTTP without pipelining and (c) persistent HTTP with pipelining.

::: answer
Objects = 1 + 6 = 7.

1. Non-persistent: 2 × 7 = 14 RTT = 14 × 30 = 420 ms.
2. Persistent, no pipelining: 6 + 2 = 8 RTT = 240 ms.
3. Persistent, pipelined: 3 RTT = 90 ms.

**Answer: (a) 14 RTT = 420 ms; (b) 8 RTT = 240 ms; (c) 3 RTT = 90 ms.**
:::

## Section E · Long answers (5 marks)

**E1.** [L9] Explain the three persistence methods of CSMA with flow diagrams. Compare them.

::: answer
**Why persistence.** CSMA senses the line before sending. The persistence method says what a station does when it finds the line busy or idle.

**1-persistent.** Sense; if busy, keep sensing continuously; the moment the line is idle, send with probability 1. Flow diagram: "Channel busy?" with a yes-loop back to itself and a no-arrow to "Transmit". Classic Ethernet uses it.

**Nonpersistent.** Sense; if idle, send at once; if busy, wait a random time, then sense again. Flow diagram: "Channel busy?" yes-arrow to "Wait random time" and back to sensing; no-arrow to "Transmit".

**p-persistent (slotted channel).** Sense until idle. Then draw a random number r: if r ≤ p, send; otherwise (probability q = 1 − p) wait for the next slot and sense again. If the line is busy at that point, act as if a collision happened and use the backoff procedure. Flow diagram: idle, then "r ≤ p?" with yes to "Transmit" and no to "Wait a slot", then "Channel busy?" leading to backoff or back to the r test.

**Comparison.**

| Method | Collision chance | Idle line wasted |
|---|---|---|
| 1-persistent | High (waiting stations all send together) | None |
| Nonpersistent | Low | High |
| p-persistent | Medium | Low |

p-persistent balances the other two. In every case collisions are reduced, not removed, because of propagation delay.
:::

**E2.** [L9] Explain CSMA/CA as used in wireless LANs: interframe space, contention window, acknowledgment, and RTS/CTS with the NAV.

::: answer
**Why avoid, not detect.** A radio cannot hear a collision while sending, hidden stations cannot hear each other, and a collision may add little energy, so IEEE 802.11 avoids collisions instead of detecting them.

**Interframe space (IFS).** When the channel becomes idle, a station does not send at once. It waits an IFS first, because a distant station may already have started. A shorter IFS gives higher priority (SIFS for replies such as CTS and ACK, DIFS before new data).

**Contention window.** After the IFS the station waits a random number of slots chosen from the contention window, which doubles after each failure (binary exponential backoff). It senses after each slot; if the channel becomes busy, the timer pauses and later continues, it does not restart.

**Acknowledgment.** The receiver acknowledges each frame, since the sender cannot tell otherwise whether it arrived. A missing ACK plus a time-out means a retry.

**RTS/CTS and NAV.** For the hidden station problem the sender first sends a short request to send (RTS); the receiver answers clear to send (CTS). Both carry the duration of the exchange. Every station that hears either sets its network allocation vector (NAV) and stays quiet for that time.

**Diagram to draw.** A time line: DIFS, RTS, SIFS, CTS, SIFS, data, SIFS, ACK, with a bar under it for the NAV of other stations covering the exchange.
:::

**E3.** [L10] [num] Explain the basic bit-map protocol and binary countdown. Stations 0110, 0011, 0101 and 0100 use binary countdown. Show the bit times and find the winner of the first round and of the second round.

::: answer
**Basic bit-map.** Each contention period has N one-bit slots. Station j puts a 1 in slot j if it has a frame. After the N slots every station knows who is ready, and they send in numerical order. Overhead: N bits per contention period. Efficiency d ÷ (d + N) at low load and d ÷ (d + 1) at high load.

**Binary countdown.** Every ready station broadcasts its binary address, highest bit first. The channel ORs the bits. A station that sent 0 but sees 1 gives up for this round. The highest address wins. Overhead log₂N bits per frame; efficiency d ÷ (d + log₂N). Lower addresses lose more often; a variant changes addresses after each round to be fair.

**Round 1 (0110, 0011, 0101, 0100).**

1. Bit 1: all send 0; OR = 0; nobody drops.
2. Bit 2: 0110 sends 1, 0011 sends 0, 0101 sends 1, 0100 sends 1; OR = 1; 0011 drops.
3. Bit 3: 0110 sends 1, 0101 sends 0, 0100 sends 0; OR = 1; 0101 and 0100 drop.
4. Bit 4: only 0110 is left.

**Round 2 (0011, 0101, 0100).**

1. Bit 1: OR = 0. Bit 2: 0101 and 0100 send 1, so 0011 drops.
2. Bit 3: both send 0; OR = 0.
3. Bit 4: 0101 sends 1, 0100 sends 0; 0100 drops.

**Diagram to draw.** A table with one row per station and one column per bit time, an OR row at the bottom, and a cross where each station drops out.

**Answer: round 1 winner 0110 (station 6); round 2 winner 0101 (station 5).**
:::

**E4.** [L11] Explain the measures of network-layer performance.

::: answer
**Delay.** Four parts at each hop: transmission tr = L ÷ R, propagation pg = d ÷ s, processing (checking the header and looking up the table) and queuing (waiting in the output queue, which varies with load). With n routers: total = (n + 1)(tr + pg + pr) + n × qu. Example: 10,000 bits, 3 links of 1 Mbps and 2000 km, 1 ms processing, 2 ms queuing: 3 × (10 + 10 + 1) + 2 × 2 = 67 ms.

**Throughput.** The number of bits passing a point in one second; on a path it is the rate of the slowest link, min{TR₁, …, TRₙ}. Draw three pipes of different widths in series with the narrowest marked as the bottleneck. Making any other link faster changes nothing.

**Packet loss.** Router buffers are finite; a packet that arrives at a full buffer is dropped and must be sent again, which adds more load.

**Effect of congestion.** When load exceeds capacity, queuing delay grows without limit and throughput falls instead of levelling off, because routers spend effort on packets that are later dropped. Draw delay against load (rising steeply near capacity) and throughput against load (rising, then falling after capacity). Congestion control tries to keep the load below capacity.
:::

**E5.** [L12] Explain network address translation (NAT) with a diagram and a translation table.

::: answer
**Why.** IPv4 addresses ran short. A home or shop uses private addresses (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16) inside and one or a few global addresses outside. Private addresses are not routed on the Internet.

**Diagram to draw.** A private LAN 192.168.1.0/24 with two hosts, 192.168.1.5 and 192.168.1.6; the NAT router with global address 14.24.74.1; the Internet; a web server outside.

**Outgoing packet.** The router replaces the private source address and port with its global address and a new port, and writes the pair in its translation table.

**Incoming packet.** The router looks up the destination port in the table and puts back the private address and port.

**Translation table.**

| Private address | Private port | Global port |
|---|---|---|
| 192.168.1.5 | 3345 | 5001 |
| 192.168.1.6 | 4100 | 5002 |

A reply to 14.24.74.1:5001 goes to 192.168.1.5:3345. Using ports lets many hosts share one global address; a pool of global addresses is another option.

**Limits.** An outside host cannot easily start a connection to an inside host, because there is no table entry until the inside host sends first.
:::

**E6.** [L13] Explain link state routing in five steps.

::: answer
Each router does the following (Tanenbaum's five steps):

1. **Discover neighbours.** Send a HELLO packet on each line; neighbours reply with their names.
2. **Measure the cost.** Send ECHO packets and time the replies, so the delay to each neighbour (or another metric) becomes the link cost.
3. **Build a link state packet (LSP).** It holds the sender's identity, a sequence number, an age, and the list of neighbours with the cost to each.
4. **Distribute the LSP.** Flood it to every router. Sequence numbers let routers discard old or duplicate copies; the age field removes LSPs of crashed routers.
5. **Compute new routes.** With the LSPs of all routers, each router has the whole map and runs Dijkstra's algorithm to find the least-cost path to every destination, then fills its forwarding table.

**Diagram to draw.** A small network and the LSP of one router as a box: name, seq, age, then neighbour and cost rows.

OSPF and IS-IS are link state protocols. Because every router computes from the full map, there is no count-to-infinity problem, but more memory and CPU are needed.
:::

**E7.** [L13] Give an introduction to multicast routing: group addresses, IGMP, source-based and group-shared trees, and reverse path forwarding.

::: answer
**Idea.** Multicast sends one packet from a source to a group of receivers, with copies made only where the delivery tree branches. It beats multiple unicast (one copy per receiver) and broadcast (every router gets it).

**Group addresses.** A group has a class D address, 224.0.0.0 to 239.255.255.255 (224.0.0.0/4).

**IGMP.** Hosts tell their local router which groups they want to join or leave; the router then knows whether to forward a group's packets onto its LAN.

**Source-based trees.** One shortest-path tree per (source, group), rooted at the source (DVMRP, MOSPF, PIM-DM).

**Group-shared trees.** One tree per group, rooted at a core or rendezvous point; senders send to the core first (CBT, PIM-SM).

**Reverse path forwarding.** A router forwards a multicast packet only if it arrived on the interface it would use to send unicast packets back to the source; other copies are dropped, so loops cannot form. Pruning removes branches with no members; grafting adds them back.

**Diagram to draw.** A source at the top, a tree of routers, member branches circled, and the number of copies on each link for unicast, broadcast and multicast.
:::

**E8.** [L14] [num] Explain addressing in the transport layer: NSAP, TSAP, ports, sockets and port ranges. A UDP header in hex is C350 0035 0024 6B1A. Find the source port, destination port, total length and data length, and say who sent it.

::: answer
**Two levels of address.** The IP address (Tanenbaum's NSAP, network service access point) brings a packet to the right host. The port (the TSAP, transport service access point) brings it to the right process inside that host.

**Socket.** IP address plus port. A TCP connection is named by four numbers: source IP, source port, destination IP, destination port. That is why one server port 443 can serve many customers at once.

**Port ranges (IANA).** Well-known 0 to 1023 (HTTP 80, SMTP 25, FTP 20 and 21, DNS 53, POP3 110, IMAP 143); registered 1024 to 49151; dynamic or ephemeral 49152 to 65535, picked by the client's operating system.

**Finding a server's TSAP.** Well-known ports, a portmapper (directory server) or an initial connection protocol (one process server like inetd).

**Decoding the UDP header (four 16-bit fields).**

1. Source port C350 = 12 × 4096 + 3 × 256 + 5 × 16 + 0 = 50000.
2. Destination port 0035 = 3 × 16 + 5 = 53 (DNS).
3. Total length 0024 = 2 × 16 + 4 = 36 bytes; data = 36 − 8 = 28 bytes.
4. The source port is in the dynamic (ephemeral) range 49152 to 65535 and the destination is a well-known port, so a client sent it to a DNS server.

**Answer: source port 50000, destination port 53, length 36 bytes, data 28 bytes; from a client to a DNS server.**
:::

**E9.** [L15] [num] Compare Go-Back-N and Selective Repeat with diagrams. A sender with window 5 sends frames 0 to 4; frame 1 is lost and all the others arrive. How many frames are resent and how many transmissions are made in all under each protocol?

::: answer
**Comparison.**

| Point | Go-Back-N | Selective Repeat |
|---|---|---|
| Receiver window | 1 | 2ᵐ⁻¹ |
| Sender window | ≤ 2ᵐ − 1 | ≤ 2ᵐ⁻¹ |
| Frames after a loss | Discarded | Buffered |
| What is resent | The lost frame and all later frames | Only the lost frame |
| Acknowledgements | Cumulative | Individual, with NAK |
| Memory and logic | Simple, little memory | More memory, timer per frame |
| Best use | Few errors, simple receiver | Many errors or long delays |

**Why the limits.** GBN with m = 3 and W = 8: frames 0 to 7 all arrive but every ack is lost; the sender resends old frame 0 and the receiver, now expecting a new 0, accepts a duplicate. So W ≤ 7. In SR, a window larger than half the space lets the receiver's new window overlap the old one.

**Diagrams to draw.** Two sender and receiver time lines with frames 0 to 4 and frame 1 crossed out. GBN: frames 2 to 4 marked "discarded", a time-out, then 1, 2, 3, 4 sent again. SR: frames 2 to 4 marked "buffered", NAK 1, only frame 1 sent again, then 1 to 4 delivered in order.

**Numerical.**

1. GBN: frames 2, 3, 4 are discarded, so 1, 2, 3, 4 are resent: 4 frames; total 5 + 4 = 9 transmissions.
2. SR: only frame 1 is resent: 1 frame; total 5 + 1 = 6 transmissions.

**Answer: Go-Back-N resends 4 frames (9 transmissions); Selective Repeat resends 1 frame (6 transmissions).**
:::

**E10.** [L16] Explain the format of HTTP request and response messages with an example.

::: answer
**Request message.** A request line (method, path, version), header lines (name: value), a blank line, and a body for some methods.

    GET /sarees/silk.html HTTP/1.1
    Host: meera.example.com
    User-Agent: Mozilla/5.0
    Accept: text/html

Methods: GET (fetch), HEAD (headers only), POST (send form data in the body), PUT (upload), DELETE (remove). HTTP/1.1 requires the Host header, so one server can host many websites. Other headers: Cookie, If-Modified-Since.

**Response message.** A status line (version, code, phrase), header lines, a blank line and the body.

    HTTP/1.1 200 OK
    Content-Type: text/html; charset=UTF-8
    Content-Length: 5120

Other headers: Date, Server, Last-Modified, Set-Cookie.

**Status code classes.** 1xx information; 2xx success (200 OK); 3xx redirection (301 Moved Permanently, 304 Not Modified); 4xx client error (400 Bad Request, 403 Forbidden, 404 Not Found); 5xx server error (500 Internal Server Error, 503 Service Unavailable).

**Diagram to draw.** Two labelled boxes: request (request line, headers, blank line, body) and response (status line, headers, blank line, body).

HTTP runs over TCP port 80 and is stateless; cookies add state on top.
:::

## Section F · Long answers (6 marks)

**F1.** [L10] [num] Explain CDMA. Show how Walsh codes are generated and why they work. Stations A, B, C and D use the rows of W₄ as their codes; A sends 1, B sends 1, C sends 0 and D sends 0. Find the channel signal and decode every station.

::: answer
**Idea.** In CDMA one channel carries all stations at the same time on the same frequencies; they are kept apart by codes, as people speaking different languages in one room can each follow their own conversation.

**Walsh table.** W₁ = [+1]; W₂ₙ has the blocks Wₙ, Wₙ on top and Wₙ, −Wₙ below. So W₂ has rows [+1 +1] and [+1 −1], and W₄ has rows A [+1 +1 +1 +1], B [+1 −1 +1 −1], C [+1 +1 −1 −1], D [+1 −1 −1 +1]. N must be a power of 2.

**Orthogonality.** The inner product of two different codes is 0 and of a code with itself is N. So when the receiver multiplies the channel by one code, every other station's part adds to 0.

**Encoding and decoding.** Bit 1 → +1, bit 0 → −1, silent → 0. Each station sends its data value × its code; the channel adds the signals; the receiver takes (channel · code) ÷ N.

**Numerical.**

1. Data values: A +1, B +1, C −1, D −1.
2. Products: A [+1 +1 +1 +1], B [+1 −1 +1 −1], C [−1 −1 +1 +1], D [−1 +1 +1 −1].
3. Channel = [0, 0, 4, 0].
4. A: (0 + 0 + 4 + 0) ÷ 4 = +1, bit 1. B: (0 − 0 + 4 − 0) ÷ 4 = +1, bit 1. C: (0 + 0 − 4 − 0) ÷ 4 = −1, bit 0. D: (0 − 0 − 4 + 0) ÷ 4 = −1, bit 0.

**Diagram to draw.** Four stations, each multiplying its data by its code, an adder for the channel, and a receiver taking the inner product with one code.

**Answer: channel [0, 0, 4, 0]; A 1, B 1, C 0, D 0.**
:::

**F2.** [L11] Explain packet switching at the network layer: the datagram approach and the virtual-circuit approach, with diagrams and tables.

::: answer
**Router as a packet switch.** A router takes a packet in on one interface and sends it out on another. There are two ways to decide.

**Datagram approach (connectionless).** Each packet is routed independently using only its destination address and the forwarding table (destination address → output interface). Packets of one message may take different paths, arrive out of order (1, 3, 2), be lost or be duplicated; the upper layer fixes order. Routers keep no connection state. The Internet uses this approach.

*Diagram:* a source, four routers and a destination; packets 1, 2, 3 on different paths, arriving as 1, 3, 2; a forwarding table beside one router.

**Virtual-circuit approach (connection-oriented).**

- Set-up: a request packet travels to the destination; each router chooses an outgoing interface and a label and writes a row; an acknowledgment comes back.
- Data transfer: each packet carries a virtual-circuit identifier (VCI), which has meaning only on one link. Each router looks up (incoming interface, incoming VCI) and writes the outgoing VCI: label swapping.
- Teardown: a teardown packet removes the rows.

*Example:* on Surat → R1 → R3 → R4 → Mumbai the labels are 14 → 66 → 22 → 41. R1: (in 1, 14) → (out 3, 66); R3: (in 1, 66) → (out 2, 22); R4: (in 2, 22) → (out 3, 41).

**Comparison.**

| | Datagram | Virtual circuit |
|---|---|---|
| Connection | None | Set up first |
| Packet carries | Full destination address | Short VCI label |
| Path and order | Each packet chooses; may reorder | One path; in order |
| Router state | Forwarding table only | One row per circuit |
| Router failure | Other packets go round it | The circuit breaks |
| Example | Internet (IP) | ATM, frame relay, MPLS |
:::

**F3.** [L12] [num] Explain classful addressing and why it was replaced by classless addressing. (a) A company needs 2000 addresses and receives a class B block: how many addresses are unused? (b) For the address 167.199.170.82/27, find the number of addresses, the first address and the last address.

::: answer
**Classful addressing.** The 32-bit space was divided into five classes by the first bits:

| Class | First bits | First byte | Netid / hostid | Default mask |
|---|---|---|---|---|
| A | 0 | 0 to 127 | 8 / 24 | 255.0.0.0 |
| B | 10 | 128 to 191 | 16 / 16 | 255.255.0.0 |
| C | 110 | 192 to 223 | 24 / 8 | 255.255.255.0 |
| D | 1110 | 224 to 239 | multicast | |
| E | 1111 | 240 to 255 | reserved | |

**Problem.** Blocks came in only three sizes (16,777,216, 65,536 and 256 addresses). An organisation too big for class C got a class B block and wasted most of it; class A and B blocks ran out while most of their addresses sat idle. This is address depletion.

**Classless addressing (CIDR).** Blocks of any power-of-2 size, written a.b.c.d/n; N = 2³²⁻ⁿ; first address = address AND mask; last = address OR (NOT mask). The first address must be divisible by N. Blocks can be aggregated in routing tables.

**Numerical.**

1. (a) Class B block = 65,536 addresses; unused = 65,536 − 2000 = 63,536 (about 96.9%).
2. (b) N = 2³²⁻²⁷ = 32; mask 255.255.255.224. 82 rounded down to a multiple of 32 is 64. First 167.199.170.64; last 64 + 31 = 95, so 167.199.170.95.

**Answer: (a) 63,536 addresses unused; (b) 32 addresses, 167.199.170.64 to 167.199.170.95.**
:::

**F4.** [L13] [num] Explain distance vector routing. Five routers A-B-C-D-E stand in a line with unit link costs, so B, C, D and E have costs 1, 2, 3 and 4 to A. The A-B link fails. Show the costs to A after each of the first four exchanges, give the number of exchanges until all show 16, and show how split horizon changes this.

::: answer
**Distance vector routing.** Each router keeps a vector of its best known cost to every destination and the next hop for each. It sends the vector only to its neighbours, periodically. On receiving vectors it applies Bellman-Ford: Dₓ(y) = min over neighbours v of { c(x, v) + Dᵥ(y) }. RIP uses it with infinity = 16. Good news (a new or cheaper route) spreads one hop per exchange.

**Count to infinity.** After A-B fails, B no longer has a direct route, but C still advertises cost 2 to A (a path that really goes through B). B believes it, and the costs climb by small steps.

| Exchange | B | C | D | E |
|---|---|---|---|---|
| Before | 1 | 2 | 3 | 4 |
| 1 | 3 | 2 | 3 | 4 |
| 2 | 3 | 4 | 3 | 4 |
| 3 | 5 | 4 | 5 | 4 |
| 4 | 5 | 6 | 5 | 6 |

The values keep rising two at a time until every router shows 16, which takes 15 exchanges; meanwhile packets loop between B and C.

**Split horizon (with poison reverse).** A router does not advertise a route back to the neighbour it learned it from (or advertises it as 16). C learned its route to A from B, so it tells B "16". Then the bad news moves one hop per exchange: (16, 2, 3, 4), (16, 16, 3, 4), (16, 16, 16, 4), (16, 16, 16, 16), so 4 exchanges. Split horizon can still fail when three routers form a loop.

**Diagram to draw.** The line of routers with A-B crossed out and a column of rising numbers under each router.

**Answer: after exchanges 1 to 4 the costs (B, C, D, E) are (3, 2, 3, 4), (3, 4, 3, 4), (5, 4, 5, 4), (5, 6, 5, 6); 15 exchanges until all show 16; with split horizon only 4 exchanges.**
:::

**F5.** [L14] What services does the transport layer provide to the upper layers? Explain the transport service primitives with a diagram.

::: answer
**Services to the upper layers.**

- An efficient, reliable, cost-effective end-to-end service from one process to another, on top of an unreliable network.
- The transport entity (in the kernel, a library or the network card) runs only on the hosts, so users control it; the network layer runs in routers owned by carriers. If the network loses packets or a router crashes, the transport entity detects and repairs it (retransmission, new connection).
- It hides the differences between networks behind one standard set of primitives, so programs run on any network.
- Two kinds of service: connection-oriented (TCP: set-up, data transfer, release; reliable and ordered) and connectionless (UDP: each message alone, no guarantee).
- Layers 1 to 4 form the transport service provider; the application is the transport service user. A TPDU travels inside a packet, inside a frame.

**Primitives.**

| Primitive | TPDU sent | Meaning |
|---|---|---|
| LISTEN | none | Block until a process tries to connect |
| CONNECT | CONNECTION REQUEST | Actively try to set up a connection |
| SEND | DATA | Send information |
| RECEIVE | none | Block until a DATA TPDU arrives |
| DISCONNECT | DISCONNECTION REQUEST | Release the connection |

**Sequence.** The server calls LISTEN; the client calls CONNECT, which sends CONNECTION REQUEST; the server's entity replies CONNECTION ACCEPTED and the server unblocks; data flows with SEND and RECEIVE; each side calls DISCONNECT.

**Diagram to draw.** Two vertical time lines (client and server) with the arrows CONNECTION REQUEST, CONNECTION ACCEPTED, DATA, DISCONNECTION REQUEST, and the primitive names beside the lines. Mention that Berkeley sockets (SOCKET, BIND, LISTEN, ACCEPT, CONNECT, SEND, RECEIVE, CLOSE) are the real-world version.
:::

**F6.** [L15] Explain flow control and buffering in the transport layer, including dynamic buffer allocation and multiplexing.

::: answer
**Why it is harder than at the data link layer.** A host may have hundreds of connections, and network delay is large and varies, so buffers must be shared among many connections.

**Where to buffer.** The sender keeps every TPDU until it is acknowledged, because the network may lose it. The receiver buffers TPDUs until the application reads them. For low-bandwidth bursty traffic (a terminal) buffer at the sender; for bulk traffic (a file transfer) give the receiver a full window of buffers.

**Buffer organisation.** (a) A chain of fixed-size buffers: simple, but wasteful for short TPDUs and awkward for long ones. (b) Variable-size buffers: no waste, harder to manage. (c) One large circular buffer per connection: good when every connection is busy.

**Dynamic buffer allocation.** The receiver grants buffers (credits) separately from acknowledgements: "ack = k, buf = b". Trace: B grants buf = 4; A sends 0 to 3 and stops; ack = 3, buf = 2; A sends 4 and 5; ack = 5, buf = 0, A waits. If the next grant is lost, both sides wait for ever (deadlock), so control TPDUs are sent periodically.

**Network limit.** The window should also fit what the network can carry, about c × r (c TPDUs per second, r round trip); this is congestion control. TCP sends at most min(rwnd, cwnd), where rwnd = buffer − unread bytes.

**Multiplexing.** Upward: several transport connections share one network connection (saves cost). Downward: one transport connection uses several network connections (more bandwidth). Within a host, ports multiplex many processes onto one network layer.

**Diagram to draw.** Two time lines A and B with the credit trace, and the lost "ack = 5, buf = 3" marked as causing deadlock.
:::

**F7.** [L16] [num] Explain the architecture of the World Wide Web: clients, servers, URLs, kinds of document, cookies and caching. A page has a base file and 4 images on one server, with RTT = 20 ms. Find the load time with non-persistent HTTP, with 2 parallel non-persistent connections, with persistent HTTP and with pipelining.

::: answer
**Client-server service.** A browser (client) fetches web pages from web servers. A page is a base HTML file plus objects it refers to (images, style sheets, scripts), possibly from several servers, joined to other pages by hyperlinks.

**Browser.** A controller (takes keyboard and mouse input), client protocols (HTTP, FTP and others) and interpreters (HTML, JavaScript).

**URL.** protocol://host:port/path, for example http://meera.example.com:8080/sarees/silk.html. HTTP uses port 80 and HTTPS 443 by default. The browser asks DNS for the host's address, then opens a TCP connection.

**Kinds of document.** Static (a fixed file), dynamic (built by the server for each request, such as an order status page) and active (a program sent to the browser and run there, such as JavaScript).

**Cookies.** HTTP is stateless. The server sends Set-Cookie: cart=8051; the browser returns Cookie: cart=8051 on later requests; the server finds the cart in its database.

**Caching.** A proxy server keeps copies near users and checks freshness with a conditional GET (If-Modified-Since); the server answers 304 Not Modified with no body if nothing changed.

**Diagram to draw.** A browser box with controller, client protocols and interpreters, two servers, and arrows for HTTP requests and responses.

**Numerical (n = 4 images, 5 objects).**

1. Non-persistent: 2 × 5 = 10 RTT = 200 ms.
2. 2 parallel non-persistent: 2 + 2 × ⌈4 ÷ 2⌉ = 6 RTT = 120 ms.
3. Persistent, no pipelining: 4 + 2 = 6 RTT = 120 ms.
4. Pipelined: 3 RTT = 60 ms.

**Answer: non-persistent 200 ms; 2 parallel 120 ms; persistent 120 ms; pipelined 60 ms.**
:::

**F8.** [L16] [num] Explain FTP with its two connections and compare it with HTTP. A client sends PORT 192,168,1,20,78,32 in active mode; another server replies 227 (203,0,113,9,195,80) to PASV. Find both port numbers. How many TCP connections does a session use that lists a folder twice, downloads 3 files and uploads 1 file?

::: answer
**Two connections.**

- Control connection: client to server port 21, open for the whole session, carrying commands and replies.
- Data connection: opened for each file or directory listing and closed after it. In active mode the client sends PORT with its address and port, and the server connects from port 20. Behind NAT or a firewall, passive mode is used: the client sends PASV, the server replies 227 with a port, and the client opens the data connection.

**Commands and replies.** USER, PASS, LIST, RETR (download), STOR (upload), CWD, PORT, PASV, QUIT. Replies: 331 password required, 230 logged in, 150 opening data connection, 226 transfer complete, 227 entering passive mode, 425 cannot open data connection.

**Diagram to draw.** Client (user interface, control process, data transfer process) and server (control process, data transfer process), with the control connection to port 21 and the data connection from port 20.

**FTP versus HTTP.** FTP is out-of-band (separate control and data connections) and stateful (logged-in user, current directory); HTTP is in-band and stateless. Both run over TCP. FTP sends user names and passwords in plain text, so SFTP or FTPS should be used.

**Numerical.**

1. PORT: port = 78 × 256 + 32 = 19,968 + 32 = 20000.
2. 227 reply: port = 195 × 256 + 80 = 49,920 + 80 = 50000.
3. Connections: 1 control + (2 listings + 3 downloads + 1 upload) data = 1 + 6 = 7.

**Answer: PORT gives port 20000; the 227 reply gives port 50000; the session uses 7 TCP connections.**
:::

## Section G · Long answers (7 marks)

**G1.** [L9] [num] Explain pure and slotted ALOHA. Derive the throughput of each and find the maximum. A channel of 200 kbps carries 200-bit frames and all stations together offer 250 frames per second: find the good frames per second for each.

::: answer
**Pure ALOHA procedure.** A station sends a frame whenever it has one and waits for an acknowledgment. If none arrives within a time-out (normally 2 × Tp), it assumes a collision, waits a random backoff TB = R × Tp (or R × Tfr) with R from 0 to 2ᴷ − 1, and tries again; after Kmax tries (often 15) it gives up.

**Vulnerable time.** Any frame that starts within one frame time before or after our frame overlaps it, so the vulnerable time is 2 × Tfr. Diagram: our frame from t to t + Tfr, a frame starting just after t − Tfr and one starting just before t + Tfr; bracket from t − Tfr to t + Tfr marked 2Tfr.

**Throughput derivation.** Let G be the frames offered per frame time, with Poisson arrivals: P(k frames in t frame times) = (Gt)ᵏ e^(−Gt) ÷ k!. Our frame succeeds only if no other frame starts in its 2-frame-time window: P = e^(−2G). So S = G × e^(−2G). dS/dG = e^(−2G)(1 − 2G) = 0 gives G = 1/2, S = 1/(2e) ≈ 0.184.

**Slotted ALOHA.** Time is cut into slots of one frame time; stations start only at a slot boundary, so the vulnerable time is Tfr. S = G × e^(−G); dS/dG = e^(−G)(1 − G) = 0 gives G = 1 and S = 1/e ≈ 0.368. The cost is a shared clock.

**Diagram to draw.** S against G on one graph: pure peaking at 0.184 when G = 0.5, slotted at 0.368 when G = 1.

**Numerical.**

1. Tfr = 200 ÷ 200,000 = 1 ms, so 1000 frame times per second; G = 250 × 0.001 = 0.25.
2. Pure: S = 0.25 × e^(−0.5) = 0.152; good frames per second = 0.1516 × 1000 ≈ 152.
3. Slotted: S = 0.25 × e^(−0.25) = 0.195; good frames per second = 0.1947 × 1000 ≈ 195.

**Answer: pure ALOHA about 152 frames/s (S = 0.152); slotted ALOHA about 195 frames/s (S = 0.195).**
:::

**G2.** [L9] [num] Explain CSMA/CD with a flow diagram, energy levels and the minimum frame size condition. Find the minimum frame for a 100 Mbps network whose longest cable is 2 km (2 × 10⁸ m/s). How does CSMA/CA differ?

::: answer
**Procedure (flow diagram).** K = 0 → apply the persistence method (1-persistent in Ethernet) → send and monitor the line at the same time → collision detected? If no and the frame ends, success. If yes: stop, send a jamming signal, K = K + 1; if K > Kmax abort; else wait TB = R × slot time, R random from 0 to 2ᴷ − 1, and go back to the persistence step.

**Energy levels.** Zero (idle), normal (one station sending), abnormal (two or more: a collision). A station decides from the level what is happening.

**Minimum frame.** A station learns of a collision only while still sending. Worst case: the two stations are at the two ends; the first bit takes Tp to reach the far end and the collision news takes Tp to come back. So Tfr ≥ 2 × Tp and minimum frame = 2 × Tp × bit rate.

**Diagram to draw.** A space-time diagram: stations A and D at the two ends of a horizontal cable, time going down; A's signal as a slanting band; D starts just before it arrives; the collision news returns to A at 2Tp while A is still sending.

**Numerical.**

1. Tp = 2000 ÷ (2 × 10⁸) = 10 µs.
2. Minimum frame = 2 × 10 × 10⁻⁶ × 100 × 10⁶ = 2000 bits.
3. 2000 ÷ 8 = 250 bytes.

**CSMA/CA (wireless).** Used where collisions cannot be detected: no jamming; it uses IFS, a random contention window whose timer pauses while the channel is busy, and an acknowledgment for every frame, with optional RTS/CTS and NAV for hidden stations.

| | CSMA/CD | CSMA/CA |
|---|---|---|
| Medium | Wired (classic Ethernet) | Wireless (IEEE 802.11) |
| Collisions | Detected while sending | Avoided before sending |
| After a problem | Jam and back off | No ACK, so back off and retry |

**Answer: Tp = 10 µs; minimum frame 2000 bits = 250 bytes.**
:::

**G3.** [L10] Explain the connecting devices repeater, hub, bridge, switch, router and gateway, with the layers at which each works.

::: answer
**Diagram to draw.** A five-layer ladder (physical, data link, network, transport, application) with each device drawn beside the layers it uses: repeater and hub at layer 1, bridge and switch at layers 1 and 2, router at layers 1 to 3, gateway across all layers.

**Repeater (physical).** Regenerates a weakened signal into the original bit pattern before it becomes too weak; joins segments of one LAN; no filtering. Unlike an amplifier it removes noise.

**Hub (physical).** A passive hub is only a connector; an active hub is a multiport repeater. It sends every frame out of every port, reads no addresses, and all its ports form one collision domain (half duplex).

**Bridge (physical and data link).** Reads MAC addresses and filters: forwards a frame only to the segment of its destination, using a table.

**Link-layer switch (physical and data link).** A bridge with many ports. It learns from source addresses, forwards by destination address, floods unknown destinations, and runs the spanning tree algorithm to avoid loops. Each port is its own collision domain; full duplex.

**Router (physical, data link and network).** Joins independent networks, routes packets using IP addresses, has an address on each interface, separates broadcast domains, and rewrites the link-layer addresses of each frame it forwards.

**Gateway (all layers, traditional sense).** Joins networks that use different protocols and translates between them.

**Summary table.**

| Device | Layers | Address read | Filters? | Collision domains |
|---|---|---|---|---|
| Repeater, hub | 1 | None | No | One for all ports |
| Bridge, switch | 1 to 2 | MAC | Yes | One per port |
| Router | 1 to 3 | IP | Yes | One per port; also splits broadcast domains |
| Gateway | All | Whole message | Translates | Not applicable |
:::

**G4.** [L11] [num] Draw and explain the IPv4 datagram format. A 4000-byte datagram with a 20-byte header crosses a network with MTU 1420: give every fragment's total length, offset and M flag. A datagram has HLEN = 5 and total length 0x0054: how many data bytes does it carry?

::: answer
**Diagram to draw.** A box 32 bits wide. Row 1: VER (4), HLEN (4), service type (8), total length (16). Row 2: identification (16), flags (3), fragmentation offset (13). Row 3: TTL (8), protocol (8), header checksum (16). Row 4: source address (32). Row 5: destination address (32). Then options (0 to 40 bytes). The header is 20 to 60 bytes.

**Fields.** VER = 4. HLEN in 4-byte words (5 means 20 bytes, 15 means 60). Service type for priority (DiffServ). Total length = header + data in bytes, at most 65,535. Identification, flags (D, M) and offset for fragmentation. TTL: each router subtracts 1 and drops the packet at 0. Protocol: 1 ICMP, 6 TCP, 17 UDP. Header checksum covers the header only and is recomputed at each router because TTL changes. Source and destination addresses.

**Fragmentation rules.** A datagram bigger than the next network's MTU is split; each fragment gets its own header with the same identification; data in every fragment except the last is a multiple of 8 bytes; M = 1 except on the last; offset = first data byte ÷ 8; if D = 1 the datagram is dropped and an ICMP error sent; reassembly happens only at the destination.

**Numerical.**

1. Data = 4000 − 20 = 3980 bytes. Most data per fragment = 1420 − 20 = 1400, already a multiple of 8.
2. Split: 1400 + 1400 + 1180 = 3980; first data bytes 0, 1400, 2800; offsets 0, 175, 350.
3. Total lengths 1420, 1420 and 1180 + 20 = 1200; M = 1, 1, 0.
4. Second datagram: header = 5 × 4 = 20 bytes; total length 0x0054 = 5 × 16 + 4 = 84 bytes; data = 84 − 20 = 64 bytes.

**Answer: fragments (1420 bytes, offset 0, M = 1), (1420 bytes, offset 175, M = 1), (1200 bytes, offset 350, M = 0); the second datagram carries 64 bytes of data.**
:::

**G5.** [L12] [num] An organisation is granted 210.45.88.0/24. It needs subnets for 100 hosts (head office), 50 hosts (branch 1) and 25 hosts (branch 2). Design the subnets with mask, first and last address of each, and list the free part. Write the forwarding table of the ISP router that reaches the whole block through the head office on m0, branch 1 on m1, branch 2 on m2 and the Internet on m3, and forward packets for 210.45.88.200, 210.45.88.150 and 210.45.88.230.

::: answer
**Method.** Add 2 to each host count (network and broadcast addresses), round up to a power of 2, assign the largest first so every subnet starts at a multiple of its size.

**Sizes.**

1. Head office: 100 + 2 = 102 → 128 addresses, /25.
2. Branch 1: 50 + 2 = 52 → 64 addresses, /26.
3. Branch 2: 25 + 2 = 27 → 32 addresses, /27.

**Subnets.**

| Subnet | Block | Mask | First | Last |
|---|---|---|---|---|
| Head office | 210.45.88.0/25 | 255.255.255.128 | 210.45.88.0 | 210.45.88.127 |
| Branch 1 | 210.45.88.128/26 | 255.255.255.192 | 210.45.88.128 | 210.45.88.191 |
| Branch 2 | 210.45.88.192/27 | 255.255.255.224 | 210.45.88.192 | 210.45.88.223 |
| Free | 210.45.88.224/27 | 255.255.255.224 | 210.45.88.224 | 210.45.88.255 |

**ISP forwarding table (longest mask first).**

| Network | Mask | Interface |
|---|---|---|
| 210.45.88.192 | /27 | m2 |
| 210.45.88.128 | /26 | m1 |
| 210.45.88.0 | /24 | m0 |
| 0.0.0.0 | /0 | m3 |

**Forwarding.**

1. 210.45.88.200: AND /27 (224) gives .192, a match, so m2 (it also matches /24, but /27 is longer).
2. 210.45.88.150: /27 gives .128, not .192; /26 (192) gives .128, a match, so m1.
3. 210.45.88.230: /27 gives .224, not .192; /26 gives .192, not .128; /24 gives .0, a match, so m0 (the head office holds the rest of the block).

**Diagram to draw.** The ISP router with interfaces m0 to m3 to the head office, the two branches and the Internet, the table beside it, and a bar from .0 to .255 cut at .128, .192 and .224. The single /24 row for the whole block, overridden by the longer rows, is address aggregation.

**Answer: 210.45.88.0/25 (.0 to .127), 210.45.88.128/26 (.128 to .191), 210.45.88.192/27 (.192 to .223), free .224 to .255; 210.45.88.200 → m2, 210.45.88.150 → m1, 210.45.88.230 → m0.**
:::

**G6.** [L13] [num] Explain Dijkstra's algorithm. Find the least-cost paths from A in the network with links A-B 4, A-C 2, B-C 1, B-D 5, C-D 8, C-E 10, D-E 2, D-F 6 and E-F 2. Show the table round by round, draw the shortest path tree and write A's forwarding table.

::: answer
**Algorithm.** Keep a tentative cost for every node (0 for the source, ∞ for the others) and a set of fixed nodes. Each round, fix the unfixed node with the smallest tentative cost, then relax its links: if d(u) + c(u, v) < d(v), set d(v) = d(u) + c(u, v) and remember "via u". Stop when all nodes are fixed. Link state routers (OSPF) run it on the full map.

**Rounds (cost, via).**

| Round | Fixed | B | C | D | E | F |
|---|---|---|---|---|---|---|
| 1 | A (0) | 4 A | 2 A | ∞ | ∞ | ∞ |
| 2 | C (2) | 3 C | fixed | 10 C | 12 C | ∞ |
| 3 | B (3) | fixed | | 8 B | 12 C | ∞ |
| 4 | D (8) | | | fixed | 10 D | 14 D |
| 5 | E (10) | | | | fixed | 12 E |
| 6 | F (12) | | | | | fixed |

Working: from C, B = min(4, 2 + 1) = 3, D = 2 + 8 = 10, E = 2 + 10 = 12. From B, D = min(10, 3 + 5) = 8. From D, E = min(12, 8 + 2) = 10, F = 8 + 6 = 14. From E, F = min(14, 10 + 2) = 12.

**Shortest path tree.** Edges A-C, C-B, B-D, D-E, E-F (a chain), each node labelled with its final cost.

**A's forwarding table.**

| Destination | Cost | Next hop |
|---|---|---|
| B | 3 | C |
| C | 2 | C |
| D | 8 | C |
| E | 10 | C |
| F | 12 | C |

**Answer: B 3 (via C), C 2 (via A), D 8 (via B), E 10 (via D), F 12 (via E); A's next hop for every destination is C.**
:::

**G7.** [L14] [num] Explain connection establishment with the three-way handshake, including how delayed duplicates are handled. Then write the TCP handshake for client ISN 8000 and server ISN 15000, and the acknowledgement for a 200-byte order sent by the client afterwards.

::: answer
**The problem.** The network can lose, delay and duplicate packets. A delayed duplicate of a connection request (or of data, such as a bank transfer) can arrive after the sender has retried and look like a new request.

**Ideas that fail.** Throwaway TSAPs (clients could not find servers); remembering every old connection (lost when a host crashes).

**What works.**

1. Limit packet lifetime to T (hop counter, timestamp or network design), so old packets die out.
2. Number every TPDU (TCP numbers every byte) and take each connection's initial sequence number from a clock that keeps ticking through crashes, so new numbers never overlap live old ones.
3. Use a three-way handshake so each side confirms the other's starting number.

**Three cases (draw three time diagrams).**

- Normal: host 1 sends CR (seq = x); host 2 replies ACK (seq = y, ACK = x); host 1 sends DATA (seq = x, ACK = y).
- Old duplicate CR: host 2 replies ACK (seq = y, ACK = x); host 1 knows it never asked and sends REJECT (ACK = y); no false connection.
- Old CR and old DATA: host 2 replies with a fresh y; the old DATA carries an old acknowledgement z, not y, so host 2 rejects it.

**TCP version.**

1. SYN: seq 8000.
2. SYN+ACK: seq 15000, ack 8001.
3. ACK: seq 8001, ack 15001.
4. The 200-byte order: seq 8001, bytes 8001 to 8200; the server acknowledges 8001 + 200 = 8201.

A SYN uses one sequence number; a pure ACK uses none. SYN flooding (many SYNs, no final ACK) is an attack on this handshake; SYN cookies are one defence.

**Answer: SYN seq 8000; SYN+ACK seq 15000, ack 8001; ACK seq 8001, ack 15001; the order is acknowledged with ack 8201.**
:::

**G8.** [L16] Explain the architecture of electronic mail. Describe the roles of SMTP, POP3 and IMAP, and the format of a mail message.

::: answer
**Why mail servers.** The receiver's phone or PC may be off, so mail is held on mail servers that are always on.

**Diagram to draw.** Four boxes in a row: sender's user agent, sender's mail server (with a queue), receiver's mail server (with a mailbox), receiver's user agent. Arrows labelled SMTP (UA to server), SMTP (server to server, push) and POP3 or IMAP (mailbox to the reader's UA, pull).

**Components.** User agents (mail apps) compose, read, reply, forward and file mail. Message transfer agents (mail servers) move mail between systems with SMTP. Message access agents let the reader pull mail with POP3 or IMAP.

**Journey of one mail.** The user agent submits the message to its own server (SMTP, usually port 587 with a password). The server queues it, finds the receiver's mail server from the MX record in DNS, connects to TCP port 25 and pushes it with SMTP, retrying for days if needed. The message lands in the receiver's mailbox. The receiver's user agent pulls it with POP3 or IMAP (or a browser uses web mail over HTTP).

**SMTP.** A push protocol over TCP port 25, in plain ASCII: commands HELO or EHLO, MAIL FROM, RCPT TO, DATA, a line with only "." to end the message, QUIT; replies 220 service ready, 250 OK, 354 start mail input, 221 closing; codes starting with 4 or 5 are errors.

**POP3 and IMAP.** POP3 (port 110) downloads mail and usually deletes it from the server (delete or keep mode); suits one device. IMAP (port 143) keeps mail on the server with folders, search and partial download; suits several devices.

**Message format.** RFC 5322: a header (From, To, Cc, Subject, Date), a blank line, and a body. The SMTP MAIL FROM and RCPT TO commands form the envelope used for delivery; the header is for people (they can differ, for example with Bcc). MIME headers let the body carry non-ASCII data such as photos, encoded with base64.
:::
