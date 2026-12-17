# DCN · Unit 1 · Communication and networking: TCP/IP and OSI model

*PG-C-DSC-422 · Lectures 1 to 8 · Exam is theory only. Every question below has a model answer written the way a student could write it in the exam.*

## Conventions used in this unit

| Item | Convention |
|---|---|
| Units | 1 kbps = 1000 bit/s, 1 Mbps = 10⁶ bit/s, 1 Gbps = 10⁹ bit/s. 1 byte = 8 bits. 1 KB = 1000 bytes and 1 MB = 10⁶ bytes (Forouzan's convention) unless the question says otherwise. |
| Signal speed | 3 × 10⁸ m/s in air or vacuum; 2 × 10⁸ m/s in copper and fibre unless the question gives another value. |
| Logarithms | log₂ x = log₁₀ x ÷ log₁₀ 2 = log₁₀ x ÷ 0.30103. |
| Decibels | dB = 10 log₁₀(P₂ ÷ P₁), with P₁ the power at the start and P₂ at the end. A loss is negative. The dB values of the parts of a path add. |
| SNR | In Shannon's formula SNR is a plain power ratio. Convert from decibels first: SNR = 10^(SNR_dB ÷ 10). |
| Signal levels | If Nyquist gives a number of levels that is not a power of 2, round up to the next power of 2. |
| Topologies | Mesh links are duplex: one link joins one pair of devices. A bus is counted as one backbone cable plus one drop line per device. |
| Encapsulation | TCP header 20 bytes, IP header 20 bytes, Ethernet header and trailer together 18 bytes (no options, preamble not counted). Efficiency = data bytes ÷ bytes sent. |
| Bandwidth of a digital signal | Forouzan's rough rule for a baseband signal of n bit/s: first harmonic only, B = n/2; up to the third harmonic, B = 3n/2; up to the fifth harmonic, B = 5n/2. |
| TCP/IP layers | Tanenbaum's model has four layers (host-to-network, internet, transport, application). Forouzan splits the lowest one into physical and data link, giving five. Either is accepted if named. |
| TDM | A frame holds one slot for each input plus any framing bits. Frame rate = input rate ÷ bits per slot. |
| Switching delay | k hops means k links and k − 1 switches. Each switch stores a whole packet before forwarding it. No queuing delay unless one is given. |
| Framing | Bit stuffing: a 0 after every five consecutive 1s, and the count restarts after the stuffed 0. Byte stuffing: an ESC before every FLAG and every ESC in the data. A character count includes the count byte itself (Tanenbaum). |
| Error detection | CRC: append r zeros, where r = number of generator bits − 1; divide modulo 2 (XOR, no borrows). Checksum: 8-bit words, one's complement addition with the carry wrapped round, then the complement. Hamming code: Tanenbaum's layout, check bits at positions 1, 2 and 4 counted from the left, even parity. |
| Stop-and-Wait | Exact utilisation U = Tf ÷ (Tf + RTT). Forouzan's quick estimate, frame size ÷ (bandwidth × RTT), is given beside it. |
| Rounding | Keep full precision in the working. Round bit rates to the nearest bit/s, decibels and angles to one decimal place, percentages to one decimal place. |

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
| L1 | Uses of networks; LAN, MAN, WAN; topologies | A1, A2, A3, A4, B1, B2, B3, C1, C2, D1, D2, E1, F1, G1 |
| L2 | Network software: protocol hierarchies, design issues, services | A5, A6, A7, B4, B5, C3, C4, D3, E2, E3, F2 |
| L3 | OSI model, TCP/IP model and their comparison | A8, A9, A10, B6, B7, B8, C5, C6, D4, D5, E4, F3, G2 |
| L4 | Data and signals: periodic analog and digital signals | A11, A12, A13, B9, B10, C7, C8, D6, D7, D8, D9, E5, F4, G3 |
| L5 | Transmission impairment, data rate limits, performance | A14, A15, A16, B11, B12, C9, C10, D10, D11, D12, E6, F5, G4 |
| L6 | Multiplexing, spread spectrum, guided media | A17, A18, A19, B13, B14, B15, C11, C12, D13, D14, D15, E7, F6, G5 |
| L7 | Switching; data link layer introduction and DLC services | A20, A21, A22, B16, B17, C13, D16, D17, E8, E9, F7, G6 |
| L8 | Error detection and correction; data link layer protocols | A23, A24, A25, B18, B19, B20, C14, C15, D18, D19, D20, E10, F8, G7, G8 |

## Formula sheet

| Quantity | Formula | Symbols |
|---|---|---|
| Mesh links | n(n − 1) ÷ 2 | n devices |
| Mesh ports | n − 1 per device; n(n − 1) in all | |
| Star, ring, bus cables | star n links to the hub; ring n links; bus 1 backbone + n drop lines | |
| Encapsulation | bytes sent = data + all headers and trailers; efficiency = data ÷ bytes sent | |
| Frequency and period | f = 1 ÷ T | f in Hz, T in s |
| Wavelength | λ = propagation speed ÷ f = propagation speed × T | |
| Phase | phase = (shift ÷ T) × 360° | |
| Bandwidth of a composite signal | B = f(highest) − f(lowest) | |
| Bits per level | log₂ L | L signal levels |
| Bit rate | signal elements per second × log₂ L | |
| Bit duration and bit length | bit duration = 1 ÷ bit rate; bit length = propagation speed × bit duration | |
| Baseband bandwidth | B ≈ n/2 (first harmonic), 3n/2 (up to third), 5n/2 (up to fifth) | n bit/s |
| Gain or loss | dB = 10 log₁₀(P₂ ÷ P₁) | P₁ start, P₂ end |
| SNR | SNR = signal power ÷ noise power; SNR_dB = 10 log₁₀ SNR; SNR = 10^(SNR_dB ÷ 10) | |
| Nyquist bit rate | 2 × B × log₂ L | noiseless channel, B in Hz |
| Shannon capacity | C = B × log₂(1 + SNR); at high SNR C ≈ B × SNR_dB ÷ 3 | noisy channel |
| Levels that reach Shannon | L = √(1 + SNR) | |
| Throughput | bits delivered ÷ time | |
| Propagation time | distance ÷ propagation speed | |
| Transmission time | message bits ÷ bandwidth | |
| Latency | propagation + transmission + queuing + processing | |
| Bandwidth-delay product | bandwidth × delay | bits |
| FDM link bandwidth | n × B + (n − 1) × G | n channels, G guard band |
| Synchronous TDM | frame = n × k + f bits; frame rate = R ÷ k; link rate = frame × frame rate; frame duration = 1 ÷ frame rate | n inputs, k bits per slot, f framing bits, R input rate |
| Statistical TDM address | ⌈log₂ n⌉ bits per slot | n inputs |
| FHSS | M = 2ᵏ frequencies; B_ss = M × B | k bits of PN code |
| DSSS | chip rate = n × bit rate | n chips per bit |
| Critical angle | sin θc = n₂ ÷ n₁ | n₁ core (denser), n₂ cladding |
| Circuit-switched delay | s + x/b + k·d | s setup, x message bits, b bit/s, k hops, d propagation per hop |
| Datagram delay | x/b + (k − 1)·p/b + k·d | p packet bits |
| Virtual-circuit delay | s + x/b + (k − 1)·p/b + k·d | |
| Block code | n = k + r; 2ᵏ valid codewords of 2ⁿ | k data bits, r redundant bits |
| Detect and correct | detect s errors: dmin ≥ s + 1; correct t errors: dmin ≥ 2t + 1 | |
| Hamming check bits | smallest r with 2ʳ ≥ m + r + 1 | m data bits |
| CRC | remainder of (data with r zeros) ÷ generator, modulo 2 | r = generator bits − 1 |
| Checksum | complement of the one's complement sum | receiver's sum = all 1s |
| Stop-and-Wait utilisation | U = Tf ÷ (Tf + RTT); estimate frame ÷ (bandwidth × RTT) | Tf = frame ÷ bandwidth |
| Window limits | Go-Back-N W ≤ 2ᵐ − 1; Selective Repeat W ≤ 2ᵐ⁻¹ | m sequence bits |

## Section A · Very short answers (1 mark)

**A1.** [L1] Define a computer network.

::: answer
A collection of autonomous computers (and other devices) interconnected by a single technology, so that they can exchange information and share resources.
:::

**A2.** [L1] Define a local area network.

::: answer
A privately owned network inside a single building or campus of up to a few kilometres, used to connect PCs, printers and servers so that they can share resources, for example the Ethernet in Meera's shop.
:::

**A3.** [L1] What is a broadcast network?

::: answer
A network with one communication channel shared by all the machines; a packet sent by any machine is received by all of them, and an address field in the packet says which machine it is for.
:::

**A4.** [L1] What is a mesh topology?

::: answer
A topology in which every device has a dedicated point-to-point link to every other device, so n devices need n(n − 1)/2 links.
:::

**A5.** [L2] What is a protocol?

::: answer
An agreement between communicating parties on how communication is to proceed: the format, meaning and order of the messages that peer entities exchange, and the actions they take.
:::

**A6.** [L2] What is an interface between two adjacent layers?

::: answer
The boundary between two layers that defines which primitive operations and services the lower layer makes available to the upper one.
:::

**A7.** [L2] What is a service primitive?

::: answer
An operation that a user process or a higher layer invokes to use a service, such as LISTEN, CONNECT, SEND, RECEIVE or DISCONNECT.
:::

**A8.** [L3] Name the data unit at the network layer.

::: answer
The packet (called a datagram in the Internet). The data link layer uses frames, the transport layer segments and the physical layer bits.
:::

**A9.** [L3] Which OSI layer handles dialogue control and synchronisation?

::: answer
The session layer (layer 5). It sets up sessions, controls whose turn it is to send and inserts checkpoints so that a long transfer can resume after a crash.
:::

**A10.** [L3] Name the layers of the TCP/IP reference model.

::: answer
Host-to-network (link), internet, transport and application (Tanenbaum's four layers). Forouzan splits the lowest layer into physical and data link, giving five.
:::

**A11.** [L4] Define the bandwidth of a composite signal.

::: answer
The difference between the highest and the lowest frequencies contained in the signal. A signal from 1000 Hz to 5000 Hz has a bandwidth of 4000 Hz.
:::

**A12.** [L4] What is the phase of a signal?

::: answer
The position of the waveform relative to time 0, measured in degrees or radians. A sine wave that starts at zero and rises has phase 0°; one that starts at its peak has phase 90°.
:::

**A13.** [L4] What is bit length?

::: answer
The distance one bit occupies on the transmission medium: bit length = propagation speed × bit duration.
:::

**A14.** [L5] Define attenuation.

::: answer
The loss of energy of a signal as it travels through a medium, so that the signal becomes weaker with distance. It is measured in decibels and made up by amplifiers or repeaters.
:::

**A15.** [L5] What is jitter?

::: answer
The variation in delay among the packets of the same stream, so that they arrive at uneven gaps. It harms real-time audio and video.
:::

**A16.** [L5] Define signal-to-noise ratio.

::: answer
SNR = average signal power ÷ average noise power. In decibels, SNR_dB = 10 log₁₀ SNR. A high SNR means a clean signal.
:::

**A17.** [L6] What is a guard band?

::: answer
An unused strip of frequencies between two neighbouring channels in FDM, which keeps the channels from overlapping.
:::

**A18.** [L6] What is WDM?

::: answer
Wavelength-division multiplexing: combining several light signals of different wavelengths in one optical fibre, using a prism or grating at each end. It is FDM for light.
:::

**A19.** [L6] What is the critical angle?

::: answer
The angle of incidence at which a ray going from a denser to a less dense medium is refracted along the boundary; beyond it all the light is reflected (total internal reflection). sin θc = n₂ ÷ n₁.
:::

**A20.** [L7] Define bit stuffing.

::: answer
Adding an extra 0 after every five consecutive 1s in the data, so that the flag 01111110 never appears inside the data. The receiver removes the stuffed 0s.
:::

**A21.** [L7] What is a VCI?

::: answer
A virtual-circuit identifier: a small number in each packet of a virtual-circuit network that identifies the connection on one link. It has only local meaning and is changed at each switch.
:::

**A22.** [L7] What kind of delivery is the data link layer responsible for?

::: answer
Node-to-node (hop-to-hop) delivery: moving a frame across one link between two directly connected nodes. Host-to-host delivery is the network layer's job.
:::

**A23.** [L8] Define Hamming distance.

::: answer
The number of positions in which two words of the same length differ; found by XOR-ing the words and counting the 1s. d(000, 011) = 2.
:::

**A24.** [L8] What is a burst error?

::: answer
An error in which two or more bits of a data unit are changed. Its length is counted from the first corrupted bit to the last, whether or not the bits in between are corrupted.
:::

**A25.** [L8] What is piggybacking?

::: answer
Carrying an acknowledgement inside a data frame that is going in the opposite direction, instead of sending a separate acknowledgement frame.
:::

## Section B · Short answers (2 marks)

**B1.** [L1] Give two uses of computer networks for businesses and two for home users.

::: answer
- Business: resource sharing (printers, files and one central database used by many clients: the client-server model); communication among employees (email, video calls); e-commerce with suppliers and customers.
- Home: access to remote information (web, online banking, UPI); person-to-person communication (WhatsApp, video calls); interactive entertainment (streaming, games); online shopping.
:::

**B2.** [L1] Differentiate point-to-point and broadcast links.

::: answer
- Point-to-point: a dedicated link between exactly two devices; its whole capacity is reserved for them; a packet may have to pass through several intermediate machines; typical of large networks (WANs).
- Broadcast (multipoint): one channel shared by many devices; a frame sent by one reaches all, and the address field picks the receiver; typical of small networks (LANs, Wi-Fi).
:::

**B3.** [L1] Give two advantages and two disadvantages of the star topology.

::: answer
- Advantages: cheaper than a mesh (one link and one port per device); easy to install, add or move a device; a broken cable affects only its own device, so faults are easy to find.
- Disadvantages: the central hub or switch is a single point of failure; it needs more cable than a bus or a ring.
:::

**B4.** [L2] Define peer entities.

::: answer
- Peers are the entities (processes) in the same layer on different machines, such as the two translators between Meera and her supplier.
- They communicate using that layer's protocol. Logically they talk directly; in fact each passes its data down to the layer below, and only the physical layer carries bits across.
:::

**B5.** [L2] Differentiate a service and a protocol.

::: answer
- A service is the set of primitives (operations) a layer offers to the layer above it. It says what the layer does, not how. It is vertical, between layers.
- A protocol is the set of rules on the format and meaning of the messages that peer entities in the same layer exchange. It is horizontal, between machines. A layer may change its protocol without changing the service its users see.
:::

**B6.** [L3] Give two functions of the transport layer.

::: answer
Any two: process-to-process delivery using port numbers; segmentation of the message and reassembly with sequence numbers; connection set-up and release; end-to-end flow control; end-to-end error control (retransmission of lost or damaged segments).
:::

**B7.** [L3] What are the functions of the presentation layer?

::: answer
- It deals with the syntax and meaning of the information exchanged: translation between the different codes used by the two systems (such as ASCII and Unicode).
- Encryption and decryption for privacy, and compression to reduce the number of bits sent.
:::

**B8.** [L3] Name the four kinds of address used in the TCP/IP suite and the layer that uses each.

::: answer
- Physical (link, MAC) address: data link layer, for example a 48-bit Ethernet address.
- Logical (IP) address: network layer, for example a 32-bit IPv4 address.
- Port address: transport layer, a 16-bit number that names a process.
- Specific (application) address: application layer, such as an email address or a URL.
:::

**B9.** [L4] State the relation between frequency and period, with an example.

::: answer
- Frequency and period are inverses: f = 1 ÷ T and T = 1 ÷ f, with f in hertz and T in seconds.
- Example: the 50 Hz mains supply has a period of 1 ÷ 50 = 0.02 s = 20 ms; a period of 1 ms gives 1 kHz.
:::

**B10.** [L4] Differentiate baseband and broadband transmission.

::: answer
- Baseband: the digital signal is sent as it is, without changing it to analog. It needs a low-pass channel (bandwidth starting at 0) that is dedicated to it, such as a LAN cable.
- Broadband (using modulation): the digital signal modulates a carrier and becomes analog. It uses a band-pass channel, so one medium can carry several channels, as with a DSL or cable modem.
:::

**B11.** [L5] State Shannon's capacity formula and explain each symbol.

::: answer
- C = B × log₂(1 + SNR).
- C is the capacity in bits per second, B the bandwidth of the channel in hertz, and SNR the signal-to-noise power ratio as a plain number (convert from dB first). No method can send faster than C with few errors.
:::

**B12.** [L5] Differentiate bandwidth and throughput.

::: answer
- Bandwidth is the potential: the range of frequencies a channel passes (Hz) or the most bits per second a link can carry (bps).
- Throughput is the actual measured rate at which data gets through. Throughput ≤ bandwidth; a 10 Mbps link may deliver only 2 Mbps.
:::

**B13.** [L6] Differentiate synchronous and statistical TDM.

::: answer
- Synchronous: each input owns a fixed slot in every frame; the slot travels empty when the input is idle; no address is needed; the link rate equals the sum of the input rates (plus framing).
- Statistical: slots are given only to inputs that have data; each slot carries an address; there are no empty slots, so the link can be slower than the sum of the inputs; buffers are needed.
:::

**B14.** [L6] Why are the wires in a twisted-pair cable twisted?

::: answer
- The receiver uses the difference between the two wires.
- Because of the twists, each wire is nearer to an outside noise source for half the length and farther for the other half, so noise and crosstalk affect both wires almost equally and cancel in the difference.
:::

**B15.** [L6] Differentiate UTP and STP cables.

::: answer
- UTP (unshielded twisted pair): pairs of twisted wires in a plastic jacket; cheap, thin and flexible; the usual LAN cable with RJ-45 connectors.
- STP (shielded twisted pair): adds a metal foil or braided mesh around the pairs, which blocks more noise and crosstalk, but it is bulkier and costlier.
:::

**B16.** [L7] Differentiate datagram and virtual-circuit networks.

::: answer
- Datagram: no set-up; each packet carries the full destination address and is routed independently; packets may take different paths and arrive out of order; no resources reserved.
- Virtual circuit: set-up and teardown phases; packets carry a short VCI with local meaning; all packets follow one path and arrive in order; resources can be reserved.
:::

**B17.** [L7] Name the three kinds of service the data link layer can offer to the network layer.

::: answer
- Unacknowledged connectionless service: frames sent without acknowledgement (Ethernet); fine when errors are rare.
- Acknowledged connectionless service: each frame acknowledged, no connection (wireless links).
- Acknowledged connection-oriented service: a connection is set up, frames are numbered and each is delivered exactly once and in order.
:::

**B18.** [L8] What minimum Hamming distance is needed to detect up to 3 errors? To correct up to 2 errors?

::: answer
- Detect s errors: dmin = s + 1 = 3 + 1 = 4.
- Correct t errors: dmin = 2t + 1 = 2 × 2 + 1 = 5.
:::

**B19.** [L8] How many check bits does a single-error-correcting Hamming code need for 7 data bits?

::: answer
- Find the smallest r with 2ʳ ≥ m + r + 1. With r = 3: 8 ≥ 11 fails. With r = 4: 16 ≥ 12 holds.
- So r = 4 check bits, and the codeword has 7 + 4 = 11 bits.
:::

**B20.** [L8] Name the three kinds of HDLC frame and the purpose of each.

::: answer
- I-frames (information): carry user data, with a sequence number and a piggybacked acknowledgement.
- S-frames (supervisory): flow and error control: RR, RNR, REJ and SREJ.
- U-frames (unnumbered): link management, such as setting the mode and disconnecting.
:::

## Section C · Short answers (3 marks)

**C1.** [L1] Differentiate LAN, MAN and WAN on size, ownership and speed.

::: answer
| Point | LAN | MAN | WAN |
|---|---|---|---|
| Size | One building or campus, up to a few km | A city, tens of km | A country or continent |
| Ownership | Private (the shop or college) | A company or public body, such as a cable TV operator | Telecom carriers; lines leased or shared |
| Speed and delay | High (100 Mbps to 10 Gbps), low delay, few errors | Medium to high | Lower per user, longer delay |
| Example | Shop Ethernet, Wi-Fi | Cable TV network, city fibre ring | Network joining Meera's branches; the Internet |
:::

**C2.** [L1] Compare the bus and ring topologies.

::: answer
- Bus: one backbone cable with a drop line and tap for each device; easy to install and needs little cable; but a break in the backbone stops all traffic, the signal weakens at each tap so the number of devices is limited, and faults are hard to find.
- Ring: each device has a dedicated link to its two neighbours; the signal travels round in one direction and each device repeats it; access is orderly (token passing); a break in the ring stops the whole network unless a second (dual) ring is used.
- Both are cheaper than a mesh, but both share one path, so one fault affects everyone.
:::

**C3.** [L2] Compare connection-oriented and connectionless services with one example each.

::: answer
- Connection-oriented service is modelled on the telephone system: the user sets up a connection, uses it and releases it. It works like a tube: data comes out in the order it went in. Example: TCP, used for file transfer and web pages.
- Connectionless service is modelled on the postal system: each message carries the full destination address and is routed on its own, so two messages may arrive out of order. Example: UDP or IP, used for DNS queries and live video.
- Connection-oriented services are usually reliable (acknowledged); connectionless services may be unreliable (datagram) or acknowledged.
:::

**C4.** [L2] Explain the five service primitives of a simple connection-oriented service.

::: answer
- LISTEN: the server blocks, waiting for an incoming connection. CONNECT: the client asks for a connection with a waiting peer.
- RECEIVE: block, waiting for an incoming message. SEND: send a message to the peer.
- DISCONNECT: end the connection.
- Sequence: server LISTEN; client CONNECT (connect request sent, server accepts); server RECEIVE; client SEND (request); server SEND (reply); DISCONNECT from each side.
:::

**C5.** [L3] Explain the functions of the physical, data link and network layers of the OSI model.

::: answer
- Physical layer: moves raw bits over the medium; defines voltages, bit duration, connectors and whether the link is simplex or duplex.
- Data link layer: node-to-node delivery; framing, physical (MAC) addressing, flow control, error control and access control for shared links.
- Network layer: host-to-host delivery across many networks; logical (IP) addressing, routing and congestion control.
:::

**C6.** [L3] Why did the OSI model not become the standard? Give three reasons.

::: answer
- Bad timing: by the time the OSI protocols appeared, TCP/IP was already widely used in universities, so vendors did not want to build a second stack.
- Bad technology: the seven layers were partly a political choice; the session and presentation layers are almost empty while data link and network are overfull, and functions such as addressing, flow control and error control are repeated in many layers.
- Bad implementations and politics: the first implementations were huge and slow, and OSI was seen as pushed by governments, while TCP/IP came free with Berkeley UNIX.
:::

**C7.** [L4] Explain the time-domain and frequency-domain plots of a signal.

::: answer
- Time domain: amplitude plotted against time; it shows how the signal changes from instant to instant.
- Frequency domain: peak amplitude plotted against frequency. A sine wave of peak 5 V and frequency 6 Hz is one vertical line of height 5 at 6 Hz.
- The frequency domain is more compact and shows at once which frequencies a composite signal contains, and so its bandwidth.
:::

**C8.** [L4] Why does a digital signal need a wide bandwidth?

::: answer
- By Fourier analysis, a digital signal is a composite analog signal. A nonperiodic digital signal contains infinitely many frequencies, so in theory it needs infinite bandwidth.
- In practice we send only the most important harmonics: for a bit rate n, the first harmonic needs B = n/2; adding the third and fifth harmonics (3n/2, 5n/2) gives a better shape.
- So baseband transmission needs a low-pass channel with a wide bandwidth, and a faster bit rate needs more bandwidth.
:::

**C9.** [L5] Explain the three causes of transmission impairment.

::: answer
- Attenuation: loss of energy with distance (part turns to heat); the signal gets weaker; fixed with amplifiers or repeaters.
- Distortion: change of shape, because each frequency component of a composite signal travels at its own speed and arrives out of phase; an equaliser reduces it.
- Noise: unwanted energy added to the signal: thermal, induced (motors), crosstalk (neighbouring wires) and impulse (spikes from lightning or power lines).
:::

**C10.** [L5] Explain the four components of latency.

::: answer
- Latency = propagation time + transmission time + queuing time + processing delay.
- Propagation time = distance ÷ propagation speed (depends on distance). Transmission time = message size ÷ bandwidth (depends on size and link speed).
- Queuing time is the wait in a router's queue and changes with load; processing delay is the time to read the header and decide where to send the packet.
:::

**C11.** [L6] Compare FHSS and DSSS.

::: answer
- FHSS: the carrier hops among M = 2ᵏ frequencies in an order set by a pseudorandom code; a jammer on one frequency spoils only about 1/M of the hops; used by Bluetooth.
- DSSS: each data bit is replaced by n chips of a spreading code (for example the 11-chip Barker code); the chip rate is n times the bit rate; used by early Wi-Fi.
- Both spread the signal (B_ss much larger than B) for privacy and resistance to jamming.
:::

**C12.** [L6] Explain the three propagation modes of optical fibre.

::: answer
- Multimode step-index: a thick core with a sharp change of index at the cladding; rays zig-zag at many angles along paths of different lengths, so a pulse spreads the most.
- Multimode graded-index: the index falls gradually from the centre outwards; rays curve smoothly and the pulse spreads less.
- Single-mode: a very thin core and a small index difference; light travels almost straight; the least spreading, used for long-distance links.
:::

**C13.** [L7] Explain the character count method of framing and its problem, with an example.

::: answer
- A field in the header gives the number of bytes in the frame, counting the count byte itself. Example: 4 1 2 3 | 3 7 8 | 5 6 6 6 6 is three frames of 4, 3 and 5 bytes.
- Problem: if a count is damaged, say the first 4 becomes 5, the receiver takes 5 1 2 3 3 as the first frame and then reads 7 as the next count.
- It loses synchronisation: even if the checksum shows the frame is bad, the receiver cannot find where the next frame starts, so the method is rarely used alone.
:::

**C14.** [L8] How does two-dimensional parity detect and correct errors?

::: answer
- The data is arranged as a table; a parity bit is added to every row and every column (and a corner bit for the parity row).
- A single error makes exactly one row and one column fail; the bad bit is where they cross, so it can be flipped back (corrected).
- It detects all 1-, 2- and 3-bit errors and most bursts, but misses errors at the four corners of a rectangle, because every row and column then still has even parity.
:::

**C15.** [L8] Describe PPP: its frame, what it provides, and its phases.

::: answer
- Byte-oriented protocol for point-to-point links. Frame: Flag 0x7E, Address 0xFF, Control 0x03, Protocol, Payload, FCS, Flag; byte stuffing with escape byte 0x7D.
- It provides framing and error detection, but no flow control and no retransmission: a damaged frame is dropped.
- Phases: dead, establish (LCP), authenticate (PAP or CHAP), network (NCP, such as IPCP), open (data), terminate.
:::

## Section D · Numericals (3 marks)

Each numerical is tagged [direct] (one substitution into the formula sheet) or [multi-step] (two or three linked steps). Sixteen of the twenty are [direct].

**D1.** [L1] [direct] Meera's office has 12 devices joined in a full mesh. Find the number of links, the ports on each device and the total ports. How many cables would a star need?

::: answer
1. Links = n(n − 1) ÷ 2 = 12 × 11 ÷ 2 = 66.
2. Ports per device = n − 1 = 11.
3. Total ports = 12 × 11 = 132 (two per link).
4. Star: one cable from each device to the hub, 12 cables.

**Answer: 66 links, 11 ports per device, 132 ports in all; a star needs 12 cables.**
:::

**D2.** [L1] [direct] Eight devices are to be connected. How many cables are needed for a mesh, a star, a ring and a bus?

::: answer
1. Mesh: 8 × 7 ÷ 2 = 28 links.
2. Star: 8 links to the hub.
3. Ring: 8 links (each device to its next neighbour, the last back to the first).
4. Bus: 1 backbone cable and 8 drop lines.

**Answer: mesh 28, star 8, ring 8, bus 1 backbone + 8 drop lines.**
:::

**D3.** [L2] [direct] A 1200-byte message passes down 4 layers, and each layer adds a 25-byte header. Find the bytes sent, the efficiency and the overhead.

::: answer
1. Headers = 4 × 25 = 100 bytes.
2. Bytes sent = 1200 + 100 = 1300.
3. Efficiency = 1200 ÷ 1300 = 0.923, that is 92.3%; overhead = 100 ÷ 1300 = 7.7%.

**Answer: 1300 bytes sent; efficiency 92.3%; overhead 7.7%.**
:::

**D4.** [L3] [direct] An application sends 500 bytes of data over TCP/IP on Ethernet. Find the frame size and the efficiency.

::: answer
1. Add the TCP header (20), the IP header (20) and the Ethernet header and trailer (18).
2. Frame = 500 + 20 + 20 + 18 = 558 bytes.
3. Efficiency = 500 ÷ 558 = 0.896, that is 89.6%.

**Answer: 558-byte frame; efficiency 89.6%.**
:::

**D5.** [L3] [multi-step] A 3000-byte message gets a 20-byte TCP header. The network can carry at most 1000 bytes of data per packet, so the segment is split; each piece gets a 20-byte IP header and 18 bytes of Ethernet header and trailer. Find the number of frames, the total bytes sent and the efficiency.

::: answer
1. Segment = 3000 + 20 = 3020 bytes.
2. Pieces of at most 1000 bytes: 1000 + 1000 + 1000 + 20, so 4 packets and 4 frames.
3. Each frame adds 20 + 18 = 38 bytes: 4 × 38 = 152.
4. Total = 3020 + 152 = 3172 bytes; efficiency = 3000 ÷ 3172 = 0.946, that is 94.6%.

**Answer: 4 frames; 3172 bytes sent; efficiency 94.6%.**
:::

**D6.** [L4] [direct] A signal has a period of 0.5 ms. Find its frequency. A radio signal of 2 MHz travels in air: find its wavelength. What is its wavelength in a cable where signals travel at 2 × 10⁸ m/s?

::: answer
1. f = 1 ÷ T = 1 ÷ 0.0005 = 2000 Hz = 2 kHz.
2. In air: λ = 3 × 10⁸ ÷ (2 × 10⁶) = 150 m.
3. In cable: λ = 2 × 10⁸ ÷ (2 × 10⁶) = 100 m.

**Answer: 2 kHz; 150 m in air; 100 m in the cable.**
:::

**D7.** [L4] [direct] A periodic composite signal contains frequencies of 1, 3, 5 and 7 kHz. Find its bandwidth. Another signal has a bandwidth of 30 kHz and its highest frequency is 100 kHz: find its lowest frequency.

::: answer
1. B = 7 − 1 = 6 kHz.
2. f(lowest) = f(highest) − B = 100 − 30 = 70 kHz.

**Answer: bandwidth 6 kHz; lowest frequency 70 kHz.**
:::

**D8.** [L4] [direct] A digital signal has 16 levels and sends 1000 signal elements per second. Find the bits per level, the bit rate and the bit duration. How many levels are needed to carry 5 bits per level?

::: answer
1. Bits per level = log₂ 16 = 4.
2. Bit rate = 1000 × 4 = 4000 bps.
3. Bit duration = 1 ÷ 4000 = 0.25 ms.
4. 5 bits per level need 2⁵ = 32 levels.

**Answer: 4 bits per level; 4000 bps; bit duration 0.25 ms; 32 levels.**
:::

**D9.** [L4] [multi-step] A printer receives 120 pages per minute. Each page has 30 lines of 80 characters, and each character is 8 bits. Find the bit rate, the bit duration and the bandwidth needed using only the first harmonic.

::: answer
1. Bits per minute = 120 × 30 × 80 × 8 = 2,304,000.
2. Bit rate = 2,304,000 ÷ 60 = 38,400 bps.
3. Bit duration = 1 ÷ 38,400 = 26.04 µs.
4. First harmonic: B = n ÷ 2 = 38,400 ÷ 2 = 19,200 Hz.

**Answer: 38,400 bps; bit duration 26.04 µs; bandwidth 19.2 kHz.**
:::

**D10.** [L5] [direct] The power of a signal falls from 20 mW to 5 mW along a cable. Find the loss in dB. Another signal has a power of 2 mW and a noise power of 1 µW: find the SNR and SNR_dB.

::: answer
1. dB = 10 log₁₀(5 ÷ 20) = 10 log₁₀ 0.25 = −6.0 dB.
2. SNR = 2 × 10⁻³ ÷ 10⁻⁶ = 2000.
3. SNR_dB = 10 log₁₀ 2000 = 33.0 dB.

**Answer: loss −6.0 dB; SNR = 2000, that is 33.0 dB.**
:::

**D11.** [L5] [direct] A channel has a bandwidth of 4000 Hz and an SNR of 30 dB. Find its Shannon capacity.

::: answer
1. SNR = 10^(30 ÷ 10) = 1000.
2. C = 4000 × log₂(1 + 1000) = 4000 × log₂ 1001.
3. log₂ 1001 = log₁₀ 1001 ÷ 0.30103 = 9.9672; C = 4000 × 9.9672 = 39,869 bps.
4. Check with the high-SNR shortcut: B × SNR_dB ÷ 3 = 4000 × 10 = 40,000 bps.

**Answer: C ≈ 39,869 bps (about 40 kbps).**
:::

**D12.** [L5] [multi-step] A channel has a bandwidth of 2 MHz and an SNR of 255. Find the Shannon limit. If we work at 12 Mbps, how many signal levels are needed?

::: answer
1. Shannon: C = 2 × 10⁶ × log₂(1 + 255) = 2 × 10⁶ × 8 = 16 Mbps. This is the ceiling.
2. 12 Mbps is below it, so it is a safe working rate.
3. Nyquist: 12 × 10⁶ = 2 × 2 × 10⁶ × log₂ L, so log₂ L = 3 and L = 8.

**Answer: limit 16 Mbps; 8 levels for 12 Mbps.**
:::

**D13.** [L6] [direct] Six channels, each 200 kHz wide, are multiplexed with FDM, with a 20 kHz guard band between neighbouring channels. Find the minimum link bandwidth.

::: answer
1. Six channels have five guard bands.
2. B = 6 × 200 + 5 × 20 = 1200 + 100 = 1300 kHz.

**Answer: minimum bandwidth 1300 kHz = 1.3 MHz.**
:::

**D14.** [L6] [direct] Five sources of 100 kbps are multiplexed by synchronous TDM with 2 bits per slot and 1 framing bit per frame. Find the frame size, frame rate, link rate and frame duration.

::: answer
1. Frame size = 5 × 2 + 1 = 11 bits.
2. Frame rate = 100,000 ÷ 2 = 50,000 frames/s.
3. Link rate = 11 × 50,000 = 550,000 bps = 550 kbps.
4. Frame duration = 1 ÷ 50,000 = 20 µs.

**Answer: 11-bit frames; 50,000 frames/s; 550 kbps; frame duration 20 µs.**
:::

**D15.** [L6] [direct] An FHSS system uses a 5-bit pseudorandom code and each hop channel is 100 kHz wide. Find the number of hop frequencies and the spread bandwidth. A DSSS system sends 1 Mbps with the 11-chip Barker code: find the chip rate.

::: answer
1. M = 2⁵ = 32 frequencies.
2. B_ss = M × B = 32 × 100 kHz = 3.2 MHz.
3. Chip rate = 11 × 1 Mbps = 11 Mcps (11 million chips per second).

**Answer: 32 frequencies; B_ss = 3.2 MHz; 11 Mcps.**
:::

**D16.** [L7] [direct] Stuff the bit string 0111111011111110 and show the frame with HDLC flags. How many bits are stuffed?

::: answer
1. Insert a 0 after each run of five 1s: 0 11111 [0] 1 0 11111 [0] 1 1 0.
2. Stuffed data: 011111010111110110 (18 bits).
3. Frame: 01111110 011111010111110110 01111110.

**Answer: 011111010111110110, with 2 bits stuffed; frame 01111110 011111010111110110 01111110.**
:::

**D17.** [L7] [multi-step] A 40,000-bit message crosses 5 hops at 2 Mbps with 1 ms propagation per hop. Circuit set-up takes 15 ms and packets are 2000 bits. Find the delay with circuit switching, datagram switching and a virtual circuit (set-up also 15 ms). Which is fastest?

::: answer
1. x/b = 40,000 ÷ (2 × 10⁶) = 20 ms; k·d = 5 × 1 = 5 ms; (k − 1)·p/b = 4 × (2000 ÷ 2 × 10⁶) = 4 ms.
2. Circuit: 15 + 20 + 5 = 40 ms.
3. Datagram: 20 + 4 + 5 = 29 ms.
4. Virtual circuit: 15 + 20 + 4 + 5 = 44 ms.
5. Datagram wins because s = 15 ms > (k − 1)·p/b = 4 ms.

**Answer: circuit 40 ms; datagram 29 ms; virtual circuit 44 ms; datagram is fastest.**
:::

**D18.** [L8] [direct] Find the Hamming distance between 1011010 and 1101011. A code has the codewords 00000, 01011, 10101 and 11110: find dmin and how many errors it can detect and correct.

::: answer
1. 1011010 XOR 1101011 = 0110001, which has three 1s, so d = 3.
2. Pairs: d(00000, 01011) = 3, d(00000, 10101) = 3, d(00000, 11110) = 4, d(01011, 10101) = 4, d(01011, 11110) = 3, d(10101, 11110) = 3. So dmin = 3.
3. Detect: dmin − 1 = 2 errors. Correct: (dmin − 1) ÷ 2 = 1 error.

**Answer: d = 3; dmin = 3; detects up to 2 errors and corrects 1.**
:::

**D19.** [L8] [direct] Find the CRC for the data 1011001 with the generator 1101 (x³ + x² + 1), and the transmitted codeword.

::: answer
1. r = 3, so append three zeros: 1011001000.
2. Divide by 1101 (XOR): 1011 ⊕ 1101 = 0110 → 1100 ⊕ 1101 = 0001 → 0010 → 0101 → 1010 ⊕ 1101 = 0111 → 1110 ⊕ 1101 = 0011 → 0110.
3. Remainder 110. Replace the zeros: codeword 1011001110. The receiver's division of it leaves 000.

**Answer: CRC = 110; codeword 1011001110.**
:::

**D20.** [L8] [direct] Find the 8-bit checksum of the words 11010101, 01101110 and 10001111.

::: answer
1. Sum: 213 + 110 + 143 = 466 = 1 11010010 in binary.
2. Wrap the carry: 11010010 + 1 = 11010011.
3. Checksum = complement = 00101100.
4. Receiver: 11010011 + 00101100 = 11111111; complement 00000000, so accept.

**Answer: checksum 00101100.**
:::

## Section E · Long answers (5 marks)

**E1.** [L1] Explain the uses of computer networks.

::: answer
**Business applications.** Resource sharing: programs, printers and data are available to anyone on the network, wherever they sit. A company keeps one database on a server that many clients use (the client-server model: the client sends a request, the server does the work and sends a reply). Communication: email, video calls and shared documents among employees. E-commerce: orders to suppliers and sales to customers online.

**Home applications.** Access to remote information (the web, news, online banking, UPI payments). Person-to-person communication (WhatsApp, email, video calls, social media). Interactive entertainment (streaming video, online games). Electronic commerce (online shopping, booking train tickets). Peer-to-peer sharing, where there is no fixed server.

**Mobile users.** Phones and laptops on Wi-Fi or mobile data let a delivery agent or a salesperson take orders, pay and navigate from anywhere.

**Social issues.** Networks also raise problems: privacy (who reads our data), unwanted or harmful content, fraud and the need for security.

**Diagram to draw.** A client and a server joined by a network, with a request arrow one way and a reply arrow back.
:::

**E2.** [L2] Explain the design issues for the layers of a network.

::: answer
Several problems come up in more than one layer, so every layer designer must face them:

1. **Addressing.** A network has many computers and each computer many processes, so every layer needs a way to say who the sender and the receiver are.
2. **Rules for data transfer.** Whether data travels in one direction only (simplex), in either direction but one at a time (half duplex), or both ways at once (full duplex); how many logical channels and what priorities.
3. **Error control.** Links are not perfect, so error-detecting or error-correcting codes are needed, and both ends must agree which one; the receiver must tell the sender what arrived correctly.
4. **Sequencing.** Pieces may arrive out of order, so they are numbered and put back in order.
5. **Flow control.** A fast sender must not swamp a slow receiver: the receiver gives feedback, or the sending rate is limited.
6. **Message length.** Some processes cannot accept very long messages, so messages are cut up, sent and put back together.
7. **Multiplexing and demultiplexing.** When setting up a separate connection for each pair of processes is too costly, one connection is shared by several unrelated conversations.
8. **Routing.** When there are several paths between source and destination, one must be chosen.

**Diagram to draw.** A five-layer stack with each design issue written beside the layers where it appears (addressing and error control at several levels).
:::

**E3.** [L2] Explain connection-oriented and connectionless services and the six types of service a layer can offer.

::: answer
**Connection-oriented service.** Modelled on the telephone: set up a connection, use it, release it. Data arrives in the order it was sent. Sometimes the two sides negotiate parameters (such as message size or quality) at set-up.

**Connectionless service.** Modelled on the postal system: each message carries the full destination address and is routed on its own. Two messages to the same place may arrive out of order.

**Reliability.** A reliable service never loses data; the receiver acknowledges each message, which adds delay. Not every application wants that.

**Six types of service.**

| Kind | Service | Example |
|---|---|---|
| Connection-oriented | Reliable message stream | Sequence of pages of a book |
| Connection-oriented | Reliable byte stream | Remote login |
| Connection-oriented | Unreliable connection | Digitised voice |
| Connectionless | Unreliable datagram | Junk mail |
| Connectionless | Acknowledged datagram | Registered post |
| Connectionless | Request-reply | Database query |

A message stream keeps message boundaries; a byte stream does not. Voice prefers a little noise to the delay of retransmission, so it uses an unreliable connection.

**Diagram to draw.** Two hosts with a tube between them for connection-oriented service, and separate envelopes on different paths for connectionless service.
:::

**E4.** [L3] Explain the TCP/IP reference model with the main protocols at each layer.

::: answer
**Diagram to draw.** A four-layer stack: application (HTTP, SMTP, FTP, DNS, TELNET), transport (TCP, UDP), internet (IP, with ICMP), host-to-network (Ethernet, Wi-Fi, DSL, PPP).

**Host-to-network (link) layer.** Tanenbaum's model says only that the host must connect to the network with some protocol that can carry IP packets. Forouzan splits it into the physical and data link layers.

**Internet layer.** A connectionless packet-switching layer. It defines the IP packet format and lets hosts inject packets into any network; each packet travels independently to the destination, possibly out of order. Its main jobs are routing and avoiding congestion.

**Transport layer.** Lets peer processes on the source and destination hosts talk. TCP is a reliable connection-oriented byte stream with flow control; it cuts the stream into segments and reassembles them. UDP is unreliable and connectionless, for one-shot queries (DNS) and where speed matters more than accuracy (voice, video).

**Application layer.** The higher-level protocols: TELNET (remote login), FTP (file transfer), SMTP (email), DNS (names to addresses), HTTP (web pages). There are no session and presentation layers; applications do that work themselves.
:::

**E5.** [L4] Compare analog and digital signals. Explain baseband and broadband transmission.

::: answer
**Data and signals.** Data can be analog (continuous, such as a voice) or digital (discrete, such as bits in a computer). Either must be changed to a signal to travel.

| Point | Analog signal | Digital signal |
|---|---|---|
| Values | Infinitely many in a range | A limited number of levels (such as 0 and 1) |
| Shape | Smooth, such as a sine wave | Sudden jumps between levels |
| Described by | Amplitude, frequency, phase | Bit rate, bit length, levels |
| Noise | Hard to remove; amplifiers boost noise too | Repeaters regenerate the bits |
| Example | Telephone voice | Computer data |

In data communication we usually use periodic analog signals and nonperiodic digital signals.

**Baseband transmission.** The digital signal is sent without changing it to analog. It needs a low-pass channel whose bandwidth starts at 0, wide enough for the bit rate (about n/2 or more), and the channel is dedicated to it (a LAN cable).

**Broadband transmission (modulation).** The digital signal modulates a high-frequency carrier, so it becomes analog. It uses a band-pass channel, so one medium can carry many channels side by side (cable TV, DSL, radio).

**Diagram to draw.** A sine wave beside a square wave; then a low-pass channel from 0 to f₁ and a band-pass channel from f₁ to f₂.
:::

**E6.** [L5] [num] Compare the Nyquist bit rate and the Shannon capacity and explain how they are used together. A noiseless channel of 20 kHz must carry 160 kbps: how many levels are needed? What SNR does the same channel need for Shannon to allow 160 kbps?

::: answer
**Nyquist bit rate.** For a noiseless channel: bit rate = 2 × B × log₂ L. It depends on the bandwidth and the number of signal levels. More levels give more bits, but the levels sit closer together, so a real (noisy) receiver may confuse them.

**Shannon capacity.** For a noisy channel: C = B × log₂(1 + SNR). It is a property of the channel; it says nothing about levels, and no method can beat it.

**Using both.** Shannon gives the upper limit. We choose a working rate safely below it, then use Nyquist to find how many levels we need.

| Point | Nyquist | Shannon |
|---|---|---|
| Channel | Noiseless | Noisy |
| Depends on | B and L | B and SNR |
| Gives | Bit rate for L levels | Highest possible rate |

**Numerical.**

1. Nyquist: 160,000 = 2 × 20,000 × log₂ L, so log₂ L = 4 and L = 16 levels.
2. Shannon: 160,000 = 20,000 × log₂(1 + SNR), so log₂(1 + SNR) = 8 and SNR = 2⁸ − 1 = 255.
3. SNR_dB = 10 log₁₀ 255 = 24.1 dB. (Check: L = √(1 + SNR) = √256 = 16.)

**Answer: 16 levels; SNR of at least 255 (24.1 dB).**
:::

**E7.** [L6] [num] Compare twisted-pair, coaxial and fibre-optic cables. Find the critical angle of a fibre whose core index is 1.50 and cladding index is 1.45.

::: answer
**Comparison.**

| Point | Twisted pair | Coaxial | Optical fibre |
|---|---|---|---|
| Structure | Pairs of insulated copper wires twisted together (UTP or STP) | Central conductor, insulation, outer braid or foil, cover | Glass or plastic core, cladding, jacket |
| Signal | Electric current | Electric current | Light |
| Bandwidth | Lowest (Cat 5e 100 MHz, Cat 6 250 MHz) | Higher | Highest |
| Noise | Twisting cancels some; STP blocks more | Shield blocks most | Immune to electromagnetic noise |
| Attenuation | High; repeaters every 100 m in LANs | High at high frequency | Very low |
| Connector | RJ-45 | BNC | SC, ST, LC |
| Uses | LANs, telephone lines | Cable TV, old Ethernet | Backbones, long-distance links |

Fibre is also light and hard to tap, but costs more, needs skill to join, carries light one way only (two fibres for two-way traffic) and is fragile.

**Total internal reflection.** Light going from the denser core to the less dense cladding bends away from the normal. Beyond the critical angle all of it is reflected, so it stays in the core.

**Numerical.** sin θc = n₂ ÷ n₁ = 1.45 ÷ 1.50 = 0.9667, so θc = sin⁻¹ 0.9667 = 75.2°. Only rays meeting the boundary at more than 75.2° from the normal (nearly parallel to the axis) stay in the core.

**Diagram to draw.** Cross-sections of the three cables, labelled layer by layer.

**Answer: θc ≈ 75.2°.**
:::

**E8.** [L7] Explain the three phases of circuit switching with a delay diagram.

::: answer
**Circuit switching.** A dedicated path, one channel (a TDM slot or an FDM band) on each link, is set up between the two ends before any data moves. Forouzan places it in the physical layer; the traditional telephone network is the example.

**1. Set-up phase.** The caller's request travels hop by hop; each switch reserves a channel on its outgoing link and passes the request on. When the far end accepts, an acknowledgement comes back. No data moves yet.

**2. Data transfer phase.** Data flows as a continuous stream on the reserved path, with no packet headers, no queuing and a steady delay.

**3. Teardown phase.** When one side hangs up, a release signal frees the channels on every link.

**Efficiency.** The channels are held for the whole call, used or not, so a silent call wastes capacity.

**Delay.** Total delay = set-up time + transmission time + propagation time (+ teardown). Once the call is up, delay is low and constant, which suits voice.

**Diagram to draw.** Four vertical time lines (caller, switch 1, switch 2, callee), time going down: slanting arrows for the set-up request going across and the acknowledgement coming back, then a wide band for the data, then the teardown arrow. Mark set-up delay, transmission time and propagation delay on the side.
:::

**E9.** [L7] [num] Explain the framing methods character count, byte stuffing and bit stuffing, with an example of each: split 4 1 2 3 3 7 8 5 6 6 6 6 by character count, byte-stuff A ESC B FLAG, and bit-stuff 11111111.

::: answer
**Why framing.** The physical layer only moves bits; the data link layer must mark where each frame starts and ends.

**Character count.** A header field gives the number of bytes in the frame, including itself. Problem: one damaged count makes the receiver lose synchronisation, and it cannot find the start of the next frame.

**Byte stuffing.** Each frame starts and ends with a FLAG byte. If a FLAG appears in the data, the sender puts an ESC before it; an ESC in the data also gets an ESC. The receiver removes each ESC and keeps the next byte as data. PPP uses it (FLAG 0x7E, ESC 0x7D).

**Bit stuffing.** Each frame starts and ends with 01111110. After five consecutive 1s in the data the sender inserts a 0; the receiver removes a 0 that follows five 1s. HDLC uses it. It works for any number of bits.

**Examples.**

1. Character count: (4 1 2 3), (3 7 8), (5 6 6 6 6): 3 frames, carrying 3, 2 and 4 data bytes.
2. Byte stuffing: A ESC ESC B ESC FLAG (6 bytes); frame FLAG A ESC ESC B ESC FLAG FLAG.
3. Bit stuffing: 11111 [0] 111 gives 111110111 (9 bits); frame 01111110 111110111 01111110.

**Diagram to draw.** For each method, the data on one line and the framed data under it, with the added bytes or bits circled.

**Answer: 3 frames by count; byte-stuffed A ESC ESC B ESC FLAG; bit-stuffed 111110111.**
:::

**E10.** [L8] [num] Explain Stop-and-Wait ARQ with diagrams for normal operation, a lost frame and a lost acknowledgement. Find its utilisation on a 2 Mbps link with a round trip of 20 ms and 1000-bit frames.

::: answer
**Procedure.** The sender sends one frame, keeps a copy and starts a timer. The receiver checks the frame and returns an acknowledgement (ACK) naming the next frame it expects. When the ACK arrives the sender sends the next frame.

**Lost or damaged frame.** No ACK arrives; the timer expires; the sender resends the copy.

**Lost ACK.** The timer expires and the sender resends; the receiver sees a duplicate (same sequence number), discards it and sends the ACK again. This is why frames need sequence numbers; with one frame outstanding, 0 and 1 are enough.

**Diagrams to draw.** Three pairs of vertical time lines: (a) frame 0, ACK 1, frame 1, ACK 0; (b) frame 1 crossed out, timeout, frame 1 resent; (c) ACK crossed out, timeout, duplicate frame discarded, ACK resent.

**Numerical.**

1. Tf = 1000 ÷ (2 × 10⁶) = 0.5 ms.
2. U = Tf ÷ (Tf + RTT) = 0.5 ÷ 20.5 = 0.0244, that is 2.4%.
3. Forouzan's estimate: bandwidth × RTT = 2 × 10⁶ × 0.02 = 40,000 bits; 1000 ÷ 40,000 = 2.5%.

The link is idle almost all the time, which is why sliding window protocols are used.

**Answer: utilisation 2.4% (about 2.5% by the quick estimate).**
:::

## Section F · Long answers (6 marks)

**F1.** [L1] Explain network hardware: classification by transmission technology and by scale, with LANs, MANs, WANs and internetworks.

::: answer
**By transmission technology.**

- Broadcast links: one channel shared by all machines; a packet with an address field is received by all and kept only by the one it is for. Sending to all is broadcasting; to a group, multicasting.
- Point-to-point links: connect pairs of machines; a packet may pass several intermediate machines; one sender and one receiver is unicasting.

**By scale (Tanenbaum).**

| Distance | Located in | Example |
|---|---|---|
| 1 m | Square metre | Personal area network |
| 10 m to 1 km | Room, building, campus | LAN |
| 10 km | City | MAN |
| 100 to 1000 km | Country, continent | WAN |
| 10,000 km | Planet | The Internet |

**LAN.** Privately owned, within a building or campus; high speed and few errors; broadcast (Ethernet, Wi-Fi) or ring designs; a switch or hub at the centre in a star.

**MAN.** Covers a city; example the cable TV network that also carries Internet service.

**WAN.** Covers a country or continent. Hosts are joined by a subnet made of transmission lines and switching elements (routers). Packets are stored at each router and forwarded (store-and-forward). Meera's branches in Surat, Ahmedabad and Mumbai are joined by a WAN.

**Wireless networks and internetworks.** Wireless links serve mobile users. An internetwork joins separate networks, often of different kinds, through routers or gateways; the Internet is the largest.

**Diagram to draw.** A LAN of PCs on a switch, a WAN cloud of routers joining three such LANs, labelled hosts, routers and subnet.
:::

**F2.** [L2] Explain protocol hierarchies with a diagram: layers, peers, interfaces, services and how a message moves down and up the stack.

::: answer
**Layers.** To reduce design complexity, networks are organised as a stack of layers, each built on the one below. Each layer offers services to the layer above and hides the details of how they are done.

**Protocols and peers.** Layer n on one machine converses with layer n on the other; the rules of that conversation are the layer n protocol. Entities in the same layer on different machines are peers. No data passes directly from layer n to layer n on the other machine (except at layer 1); each layer hands data to the one below.

**Interfaces.** Between each pair of adjacent layers is an interface, which defines the operations and services the lower layer offers. Clean interfaces let one layer's implementation be replaced without changing the others.

**Network architecture and protocol stack.** The set of layers and protocols is the network architecture; the list of protocols used by a system, one per layer, is its protocol stack.

**Analogy.** Meera writes in Gujarati to her supplier, who reads Hindi. Her translator turns the letter into English, the supplier's translator turns it into Hindi; a courier carries it. Each translator talks only to the other translator (peers), and could switch to another common language without Meera noticing.

**Message flow.** A message M from layer 5 goes to layer 4, which adds header H4. Layer 3 may split it into M1 and M2 and adds H3 to each. Layer 2 adds a header H2 and a trailer T2 and passes the frames to layer 1, which sends bits. At the receiver each layer removes its own header and passes the rest up.

**Diagram to draw.** Two five-layer stacks side by side; dotted horizontal arrows labelled "layer n protocol" between peers; solid arrows down one stack and up the other; the message growing as H4, H3, H2 and T2 are added.
:::

**F3.** [L3] Explain the OSI reference model with a neat diagram, giving the functions of each layer.

::: answer
**Diagram to draw.** Two seven-layer stacks (application, presentation, session, transport, network, data link, physical) joined at the bottom by the physical medium, with routers in the middle using only the lowest three layers; data units marked beside the layers: message, segment, packet, frame, bits.

**1. Physical layer.** Transmits raw bits over the medium: voltages for 0 and 1, bit duration, connectors and pins, simplex or duplex.

**2. Data link layer.** Turns the raw line into a line free of undetected errors for the layer above: framing, physical addressing, flow control, error control, and access control on shared channels (MAC sublayer). Node-to-node delivery.

**3. Network layer.** Delivers packets from the source host to the destination host: logical addressing, routing, congestion control, joining different networks.

**4. Transport layer.** True end-to-end, process-to-process delivery: port addressing, segmentation and reassembly, connection control, end-to-end flow and error control.

**5. Session layer.** Sets up sessions; dialogue control (whose turn), token management and synchronisation (checkpoints so a long transfer can resume).

**6. Presentation layer.** Syntax and meaning of the information: translation between codes, encryption, compression.

**7. Application layer.** Services for users: email, file transfer, web access, directory services.

**Principles behind it.** A layer for each different level of abstraction; each layer a well-defined function; boundaries chosen to keep information flow across interfaces small; enough layers to separate functions but not so many that the design becomes clumsy.
:::

**F4.** [L4] [num] Explain periodic analog signals: amplitude, frequency, period, phase, wavelength, time and frequency domains, composite signals and bandwidth. A sine wave has a peak amplitude of 10 V and a frequency of 250 kHz and starts at its peak at t = 0. Find its period, its phase and its wavelength in a cable where signals travel at 2 × 10⁸ m/s. A composite signal contains 20, 50, 100 and 200 kHz: find its bandwidth.

::: answer
**Sine wave.** The basic periodic analog signal, described by three values.

- Peak amplitude: the largest absolute value (volts).
- Frequency f: cycles per second (hertz); period T: time of one cycle; f = 1 ÷ T.
- Phase: position of the wave relative to time 0, in degrees (0°, 90°, 180°).

**Wavelength.** Distance travelled in one period: λ = propagation speed ÷ f.

**Time and frequency domains.** The time domain plots amplitude against time; the frequency domain plots peak amplitude against frequency, so a sine wave is one vertical line.

**Composite signals.** By Fourier analysis, any periodic composite signal is a sum of sine waves at the fundamental frequency and its harmonics (discrete lines in the frequency domain); a nonperiodic one contains a continuous range of frequencies.

**Bandwidth.** The highest minus the lowest frequency in a composite signal.

**Diagram to draw.** Three sine waves with the same frequency but phases 0°, 90° and 180°; and a time-domain plot beside its frequency-domain line.

**Numerical.**

1. T = 1 ÷ 250,000 = 4 µs.
2. Starting at its peak means a quarter-cycle shift: phase = 90°.
3. λ = 2 × 10⁸ ÷ 250,000 = 800 m.
4. B = 200 − 20 = 180 kHz.

**Answer: period 4 µs; phase 90°; wavelength 800 m; bandwidth 180 kHz.**
:::

**F5.** [L5] [num] Explain the measures of network performance: bandwidth, throughput, latency, bandwidth-delay product and jitter. A 20 Mbps link carries 15,000 frames per minute of 8000 bits each: find the throughput. Find the bandwidth-delay product of the same link if its delay is 5 ms.

::: answer
**Bandwidth.** Two meanings: the range of frequencies a channel passes (Hz), or the most bits per second a link can carry (bps). They are related: more hertz allows more bits per second.

**Throughput.** How fast data actually gets through, measured in bps. It is never more than the bandwidth; congestion, errors and protocol waits reduce it.

**Latency.** Time for a whole message to arrive from the moment the first bit is sent: propagation + transmission + queuing + processing. For a short message on a long fast link propagation dominates; for a large file on a slow link transmission dominates.

**Bandwidth-delay product.** Bandwidth × delay: the number of bits that fill the link at one time. A sender should send this many bits before stopping to wait, or the link is partly empty.

**Jitter.** Variation in delay between packets of one stream. It harms voice and video, so players keep a small buffer.

**Diagram to draw.** The link as a pipe: its cross-section labelled bandwidth, its length labelled delay, filled with bits.

**Numerical.**

1. Bits per second = 15,000 × 8000 ÷ 60 = 2,000,000 bps.
2. Throughput = 2 Mbps, one tenth of the 20 Mbps bandwidth.
3. Bandwidth-delay product = 20 × 10⁶ × 0.005 = 100,000 bits.

**Answer: throughput 2 Mbps; bandwidth-delay product 100,000 bits.**
:::

**F6.** [L6] [num] Explain spread spectrum: its goals, FHSS and DSSS, with diagrams. With the Barker code 10110111000, give the chips for data bit 0 and data bit 1, and decode the received chips 01001100111.

::: answer
**Goals.** Spread spectrum spreads a signal of bandwidth B over a much wider band B_ss, using a code independent of the data. It began in military use, for privacy (hard to eavesdrop) and resistance to jamming; Wi-Fi and Bluetooth use it today.

**FHSS.** A pseudorandom code generator picks one of M = 2ᵏ carrier frequencies for each hop period. The sender and receiver hop together. A jammer on one frequency spoils only about 1/M of the hops, and several stations can share the band with different codes. Bluetooth classic hops among 79 channels about 1600 times a second.

**Diagram to draw (FHSS).** A grid with hop periods across and frequencies up, one shaded cell per column.

**DSSS.** Each data bit is replaced by n chips of a spreading code, so the chip rate (and the bandwidth) is n times the bit rate. Early Wi-Fi used the 11-chip Barker code. In binary terms chips sent = data bit XOR code. The receiver XORs with the same code and takes the majority, so a few wrong chips do not change the bit.

**Diagram to draw (DSSS).** Three rows: the data bit, the 11-chip code, and the chips sent.

**Numerical.**

1. Bit 0: 0 XOR code = 10110111000.
2. Bit 1: 1 XOR code = the complement, 01001000111.
3. Received 01001100111 XOR 10110111000 = 11111011111: ten 1s and one 0. The majority is 1, so the bit is 1 (one chip was hit by noise).

**Answer: bit 0 → 10110111000; bit 1 → 01001000111; the received chips decode to bit 1.**
:::

**F7.** [L7] Explain the data link layer: its place, its sublayers and the data link control services of framing, flow control and error control.

::: answer
**Place in the model.** The data link layer takes packets from the network layer and moves them as frames across one link, node to node. A message crossing four links is handled by four data link exchanges. Each frame carries the link-layer addresses of the two nodes.

**Sublayers (Forouzan).** Data link control (DLC) deals with every link, point-to-point or broadcast. Media access control (MAC) deals only with shared (broadcast) links, deciding who may send (Unit 2).

**Services to the network layer (Tanenbaum).** Unacknowledged connectionless (Ethernet), acknowledged connectionless (wireless links) and acknowledged connection-oriented (numbered frames, each delivered once and in order).

**Framing.** Bits are packed into frames: header (addresses, control), data, trailer (error check). Fixed-size frames need no marks; variable-size frames use a character count, flag bytes with byte stuffing or flag bits with bit stuffing.

**Flow control.** Procedures that limit how much the sender may send before waiting for an acknowledgement, so a slow receiver's buffer does not overflow.

**Error control.** Detect damaged or lost frames and have them resent (automatic repeat request, ARQ), using acknowledgements, timers and sequence numbers. Flow and error control are usually combined in one protocol (Stop-and-Wait, Go-Back-N, Selective Repeat).

**Congestion control.** Some wide-area data link protocols also limit traffic when the network is overloaded.

**Diagram to draw.** Two nodes joined by a link: the network layer packet dropping into a frame (header, data, trailer) at the sender and coming out at the receiver; beside the layer, two boxes for the DLC and MAC sublayers.
:::

**F8.** [L8] [num] Explain the Hamming code for single-error correction. Find the codeword for the data 1101 (Hamming (7, 4)). If bit 5 is received in error, show how the receiver finds and corrects it.

::: answer
**Idea.** With m data bits, choose r check bits so that 2ʳ ≥ m + r + 1; then the r check results can name any of the m + r positions, or "no error". For m = 4, r = 3 and the code is (7, 4) with dmin = 3: it corrects one error.

**Layout (Tanenbaum).** Positions 1, 2 and 4 hold check bits; positions 3, 5, 6 and 7 hold data. Check bit p covers every position whose binary number has bit p set:

| Check bit | Covers positions |
|---|---|
| p1 | 1, 3, 5, 7 |
| p2 | 2, 3, 6, 7 |
| p4 | 4, 5, 6, 7 |

Each check bit makes its group even.

**Encoding 1101.** Data in positions 3, 5, 6, 7 = 1, 1, 0, 1.

1. p1 (3, 5, 7) = 1 + 1 + 1, odd, so p1 = 1.
2. p2 (3, 6, 7) = 1 + 0 + 1, even, so p2 = 0.
3. p4 (5, 6, 7) = 1 + 0 + 1, even, so p4 = 0.
4. Codeword (positions 1 to 7): 1 0 1 0 1 0 1 = 1010101.

**Decoding with bit 5 wrong.** Received 1010001.

1. Group p1 (1, 3, 5, 7): 1, 1, 0, 1, odd, so 1.
2. Group p2 (2, 3, 6, 7): 0, 1, 0, 1, even, so 0.
3. Group p4 (4, 5, 6, 7): 0, 0, 0, 1, odd, so 1.
4. Syndrome p4 p2 p1 = 101 = 5. Flip bit 5: 1010101, data 1101.

**Limit.** Two errors give a syndrome that points to a third, innocent bit, so the code corrects only one error.

**Answer: codeword 1010101; syndrome 101 points to bit 5, which is flipped back to give 1010101.**
:::

## Section G · Long answers (7 marks)

**G1.** [L1] [num] Compare the mesh, star, bus and ring topologies with diagrams. Recommend one for a shop with 20 devices. For 20 devices, find the links and ports a full mesh needs and the cables a star needs.

::: answer
**Mesh.** Every device has a dedicated link to every other. Diagram: devices on a circle, each joined to all others.

- Advantages: no sharing of links, so no traffic problems; robust (one broken link does not stop the rest); privacy; faults easy to find.
- Disadvantages: very many cables and ports; costly and bulky. Used for backbones joining a few main routers.

**Star.** Each device has one link to a central hub or switch. Diagram: a box in the middle with spokes.

- Advantages: cheap, one port per device; easy to install and change; a broken cable affects one device.
- Disadvantages: the hub is a single point of failure; more cable than a bus.

**Bus.** One backbone cable with drop lines and taps. Diagram: a long line with short drops to each device and terminators at the ends.

- Advantages: easy to install, little cable.
- Disadvantages: a break in the backbone stops everything; limited number of taps; faults hard to find; collisions.

**Ring.** Each device linked to its two neighbours; signals go round one way through repeaters. Diagram: devices on a circle joined to neighbours only.

- Advantages: orderly access (token); easy fault isolation with an alarm when a signal does not come round.
- Disadvantages: a break stops the whole ring unless a dual ring is used.

**Recommendation.** For 20 devices in a shop, a star around a switch: cheap, easy to extend when a new counter opens, and one faulty cable affects only one counter. Keep a spare switch for the single point of failure.

**Numerical.**

1. Mesh links = 20 × 19 ÷ 2 = 190.
2. Ports per device = 19; total ports = 20 × 19 = 380.
3. Star: 20 cables and one 20-port switch.

**Answer: full mesh 190 links, 19 ports per device, 380 ports; star 20 cables.**
:::

**G2.** [L3] Explain the OSI and TCP/IP reference models with a diagram and compare them. Give a critique of each.

::: answer
**Diagram to draw.** The OSI stack of seven layers beside the TCP/IP stack of four, with lines showing that OSI application, presentation and session map to TCP/IP application; transport to transport; network to internet; data link and physical to host-to-network. Write example protocols beside the TCP/IP layers (HTTP, SMTP, DNS; TCP, UDP; IP; Ethernet).

**OSI in brief.** Seven layers: physical (bits), data link (frames), network (routing), transport (end-to-end), session (dialogue), presentation (syntax, encryption), application (user services).

**TCP/IP in brief.** Host-to-network, internet (connectionless IP), transport (TCP, UDP) and application. Forouzan shows five layers by splitting the lowest.

**Comparison.**

| Point | OSI | TCP/IP |
|---|---|---|
| Layers | 7 | 4 (5 in Forouzan) |
| Services, interfaces, protocols | Clearly separated | Not clearly separated |
| Model or protocols first | Model first, so it is general | Protocols first; the model describes them and fits nothing else |
| Network layer | Connection-oriented and connectionless | Connectionless only (IP) |
| Transport layer | Connection-oriented only | Both (TCP and UDP) |
| Session, presentation | Separate layers | Inside the applications |
| Use today | A teaching model | The Internet |

**Critique of OSI.** Bad timing (TCP/IP was already in use), bad technology (unequal layers; session and presentation nearly empty; addressing, flow control and error control repeated), bad implementations (slow and huge), bad politics.

**Critique of TCP/IP.** It does not separate service, interface and protocol; it is not general; the host-to-network layer is an interface rather than a layer; it does not distinguish the physical and data link layers; some protocols were ad hoc but became hard to replace.

**Conclusion.** The OSI model is useful for discussing networks; the TCP/IP protocols are what is used. Courses therefore teach a hybrid five-layer model.
:::

**G3.** [L4] [num] Explain digital signals: levels, bit rate, bit length, the digital signal as a composite analog signal, and baseband and broadband transmission. A digital signal has 8 levels; a baseband link sends 1 Mbps over a cable where signals travel at 2 × 10⁸ m/s. Find the bits per level, the bit duration, the bit length and the bandwidth needed with the first harmonic and up to the fifth harmonic.

::: answer
**Levels.** A digital signal can have more than two levels; with L levels each level carries log₂ L bits.

**Bit rate and bit interval.** Bit rate is the number of bits sent per second (bps); bit duration (interval) = 1 ÷ bit rate.

**Bit length.** The distance one bit occupies on the medium: propagation speed × bit duration.

**Digital signal as composite analog signal.** By Fourier analysis, a digital signal is made of many sine waves. A nonperiodic digital signal has a continuous spectrum of infinite width; in practice we keep the most important harmonics. For bit rate n, the first harmonic needs about n/2, the third 3n/2 and the fifth 5n/2.

**Baseband transmission.** The digital signal is sent unchanged over a dedicated low-pass channel that starts at 0 Hz. A wide-bandwidth channel keeps the shape; a narrow one keeps only the first harmonic, which still lets the receiver read the bits in the worst case (alternating 0 and 1).

**Broadband transmission.** The digital signal modulates a carrier and becomes analog, so it can use a band-pass channel shared with other signals (modems, cable TV, radio).

**Diagram to draw.** A two-level and a four-level digital signal with the bits written over each level; a low-pass and a band-pass channel on a frequency axis.

**Numerical.**

1. Bits per level = log₂ 8 = 3.
2. Bit duration = 1 ÷ 10⁶ = 1 µs.
3. Bit length = 2 × 10⁸ × 10⁻⁶ = 200 m.
4. First harmonic: B = n ÷ 2 = 500 kHz.
5. Up to the fifth harmonic: B = 5n ÷ 2 = 2.5 MHz.

**Answer: 3 bits per level; 1 µs; 200 m; 500 kHz with the first harmonic and 2.5 MHz up to the fifth.**
:::

**G4.** [L5] [num] Explain the three causes of transmission impairment and the four components of latency. A 5 MB file is sent over 6000 km of fibre (2 × 10⁸ m/s) on a 100 Mbps link; queuing takes 2 ms and processing 1 ms. Find the latency and say which part dominates.

::: answer
**Attenuation.** Loss of energy with distance: the signal gets weaker. Measured in decibels, dB = 10 log₁₀(P₂ ÷ P₁); a loss is negative; dB values along a path add. Amplifiers (analog) and repeaters (digital) make up for it.

**Distortion.** Change of shape. A composite signal's frequency components travel at different speeds, so they arrive out of phase. An equaliser reduces it.

**Noise.** Unwanted energy: thermal (random electron motion), induced (motors, appliances), crosstalk (neighbouring wires) and impulse (spikes from lightning or power lines, a cause of burst errors). It is measured by SNR.

**Diagram to draw.** Three sketches: a tall pulse becoming short (attenuation), a square pulse becoming rounded (distortion), a clean pulse plus a jagged line becoming jagged (noise).

**Latency.** Latency = propagation time + transmission time + queuing time + processing delay. Propagation depends on distance, transmission on message size and bandwidth, queuing on load, processing on the router.

**Numerical.**

1. Propagation = 6 × 10⁶ ÷ (2 × 10⁸) = 0.03 s = 30 ms.
2. File = 5 × 10⁶ × 8 = 4 × 10⁷ bits; transmission = 4 × 10⁷ ÷ 10⁸ = 0.4 s = 400 ms.
3. Latency = 30 + 400 + 2 + 1 = 433 ms.
4. Transmission dominates, because the file is large.

**Answer: latency = 433 ms; transmission time (400 ms) dominates.**
:::

**G5.** [L6] [num] Explain FDM, WDM and TDM (synchronous and statistical) with neat diagrams. (a) Twelve voice channels of 4 kHz are multiplexed with FDM with 1 kHz guard bands: find the link bandwidth. (b) Three 1 kbps inputs use synchronous TDM with 1 bit per slot and no framing bits: find the link rate, the slot duration and the frame duration. (c) How many address bits does each slot need if statistical TDM serves 10 inputs?

::: answer
**Multiplexing.** Sharing one link among several signals. A multiplexer (MUX) combines n inputs onto the link; a demultiplexer (DEMUX) separates them. Diagram: n lines into a MUX, one link, a DEMUX, n lines out.

**FDM.** Analog. Each signal modulates its own carrier; the bands sit side by side, separated by guard bands. The DEMUX uses band-pass filters. Uses: radio, TV. Diagram: a frequency axis with channel bands and hatched guard bands.

**WDM.** FDM for light: beams of different wavelengths share one fibre; a prism or grating combines and splits them. Dense WDM packs many channels. Diagram: coloured beams into a prism, one fibre, a second prism.

**Synchronous TDM.** Digital. Each input owns a fixed slot in every frame and sends empty slots when idle; framing bits keep the DEMUX in step. Diagram: frames on a time axis with one slot per input and an empty slot marked.

**Statistical TDM.** Slots only for inputs with data; each slot carries an address; no empty slots, so the link can be slower than the sum of the inputs; buffers needed. Diagram: slots with an address field and data.

**Numerical.**

1. (a) B = 12 × 4 + 11 × 1 = 48 + 11 = 59 kHz.
2. (b) Link rate = 3 × 1 kbps = 3 kbps; each input bit lasts 1 ms, so the frame duration is 1 ms; slot duration = 1 ÷ 3 ms = 0.333 ms.
3. (c) Address bits = ⌈log₂ 10⌉ = 4 (2⁴ = 16 ≥ 10).

**Answer: (a) 59 kHz; (b) 3 kbps, slot 0.333 ms, frame 1 ms; (c) 4 address bits.**
:::

**G6.** [L7] [num] Compare circuit switching, datagram switching and virtual-circuit switching with diagrams and a virtual-circuit switching table. Which suits voice calls and which suits web browsing? A 12,000-bit packet crosses 3 links of 10 Mbps, each 1000 km long (2 × 10⁸ m/s): find the delay as a datagram, by circuit switching with 10 ms set-up, and by a virtual circuit with 10 ms set-up.

::: answer
**Circuit switching.** Set-up, data transfer and teardown; one channel reserved on each link for the whole call; a continuous stream with no headers; steady delay; idle capacity wasted. Telephone network.

**Datagram switching.** No set-up; each packet carries the full destination address and is routed on its own using the routing table (destination → output port); packets may arrive out of order or be dropped; capacity shared on demand; survives a switch failure. Internet (IP).

**Virtual-circuit switching.** Set-up chooses one route and writes switching-table rows; each packet carries a short VCI with local meaning, swapped at each switch; packets arrive in order; teardown removes the rows. Frame Relay, ATM.

**Switching table to draw.** For a switch on the path: (incoming port 1, VCI 14) → (outgoing port 3, VCI 22). The next switch maps (port 1, VCI 22) → (port 2, VCI 77).

**Comparison.**

| Point | Circuit | Datagram | Virtual circuit |
|---|---|---|---|
| Set-up | Yes | No | Yes |
| Address in each unit | None | Full address | VCI |
| Path | Fixed | Per packet | Fixed |
| Order | In order | May reorder | In order |
| Resources | Reserved | Shared | Can be reserved |
| A switch fails | Call lost | Packets go round it | Connection lost |

**Choice.** Voice calls need steady low delay for a long stream: circuit switching. Web browsing is bursty and short: datagram switching shares the capacity best.

**Diagrams to draw.** The same four-switch network three times: a highlighted circuit path; packets 1, 2, 3 on different paths; a virtual circuit with VCIs written on each link.

**Numerical.**

1. Transmission time p/b = 12,000 ÷ 10⁷ = 1.2 ms; propagation per link = 10⁶ ÷ (2 × 10⁸) = 5 ms.
2. Datagram: 3 × 1.2 + 3 × 5 = 3.6 + 15 = 18.6 ms (the packet is sent again by each of the 2 switches).
3. Circuit: 10 + 1.2 + 15 = 26.2 ms.
4. Virtual circuit: 10 + 1.2 + 2 × 1.2 + 15 = 28.6 ms.

**Answer: datagram 18.6 ms; circuit 26.2 ms; virtual circuit 28.6 ms.**
:::

**G7.** [L8] [num] Explain CRC at the sender and the receiver. Find the CRC for the data 100100 with the generator 1101, showing the full division. Show that the receiver rejects the codeword if its fourth bit from the left is flipped. Why does CRC catch burst errors?

::: answer
**Sender.** Sender and receiver agree on a generator G(x) of degree r (r + 1 bits). The sender appends r zeros to the data, divides by G in modulo-2 arithmetic (subtraction is XOR, no borrows) and replaces the zeros by the r-bit remainder. The codeword is exactly divisible by G.

**Receiver.** It divides the received word by G. A zero remainder (syndrome) means accept; a non-zero one means reject.

**Diagram to draw.** Encoder: dataword and zeros into a divider box with the generator, remainder out, appended. Decoder: codeword into a divider box, syndrome out, a decision box "all 0s?".

**Division of 100100000 by 1101.**

1. 1001 ⊕ 1101 = 0100; bring down 0: 1000.
2. 1000 ⊕ 1101 = 0101; bring down 0: 1010.
3. 1010 ⊕ 1101 = 0111; bring down 0: 1110.
4. 1110 ⊕ 1101 = 0011; bring down 0: 0110.
5. Leading bit 0, so XOR with 0000: 0110; bring down 0: 1100.
6. 1100 ⊕ 1101 = 0001. Remainder 001. Quotient 111101.

Codeword = 100100 followed by 001 = 100100001.

**Receiver check.** 100100001 ÷ 1101 leaves 000: accept. If the fourth bit is flipped, 100000001 ÷ 1101 leaves 011, not zero: reject.

**Why bursts are caught.** In polynomial form the received word is T(x) + E(x), and the remainder depends only on E(x). An error is missed only if G(x) divides E(x). A burst of length L ≤ r has E(x) = xⁱ(x^(L−1) + … + 1), whose degree is below r once xⁱ is removed, so G (with a constant term 1) cannot divide it: every burst of length ≤ r is caught. Longer bursts slip through only with probability 1/2ʳ⁻¹ (length r + 1) or 1/2ʳ (longer). A G with more than one term catches all single-bit errors, and a factor (x + 1) catches all odd numbers of errors.

**Answer: CRC = 001; codeword 100100001; with the fourth bit flipped the syndrome is 011, so the frame is rejected.**
:::

**G8.** [L8] [num] Explain the data link layer protocols Go-Back-N and Selective Repeat ARQ, with piggybacking, and why the windows are limited. With 3-bit sequence numbers, find the largest windows. A sender transmits frames 0 to 6 and frame 2 is lost while all the others arrive: how many frames does each protocol resend and how many transmissions are made in all?

::: answer
**Why sliding windows.** Stop-and-Wait leaves a long or fast link idle. Sliding window protocols let the sender have W frames outstanding before an acknowledgement.

**Go-Back-N.** Send window W ≤ 2ᵐ − 1; receive window 1. The receiver accepts only the next in-order frame and discards the others; acknowledgements are cumulative. On a timeout the sender resends the lost frame and every frame after it. Simple receiver, but wasteful when errors are frequent.

**Selective Repeat.** Send and receive windows W ≤ 2ᵐ⁻¹. The receiver buffers out-of-order frames and acknowledges each (or sends a NAK); only lost or damaged frames are resent. Fewer resends, but more memory and a timer per frame.

**Why the limits.** With m = 3 and a Go-Back-N window of 8, frames 0 to 7 may all arrive while all their ACKs are lost; the sender resends old frame 0, and the receiver, now expecting a new frame 0, accepts a duplicate. With W ≤ 7 this cannot happen. In Selective Repeat a window larger than half the number space lets the receiver's new window overlap the old one, with the same problem.

**Piggybacking.** When data flows both ways, the acknowledgement rides in the next data frame going the other way; each frame carries a sequence number for its own data and an acknowledgement number for the other direction. It saves bandwidth. HDLC I-frames carry piggybacked acknowledgements, and its REJ and SREJ frames match Go-Back-N and Selective Repeat.

**Diagrams to draw.** Two sender and receiver time lines with frames 0 to 6 and frame 2 crossed out. Go-Back-N: frames 3 to 6 marked "discarded", a timeout, then 2 to 6 sent again. Selective Repeat: frames 3 to 6 marked "buffered", NAK 2, only frame 2 sent again.

**Numerical.**

1. m = 3: Go-Back-N window 2³ − 1 = 7; Selective Repeat window 2² = 4.
2. Go-Back-N (window 7, frames 0 to 6 in one window): frames 2, 3, 4, 5, 6 are resent: 5 frames; total 7 + 5 = 12 transmissions.
3. Selective Repeat: only frame 2 is resent: 1 frame; total 7 + 1 = 8 transmissions. (With a window of 4, Selective Repeat would send frames 0 to 6 in two windows, but the count of resent frames is the same.)

**Answer: windows 7 (Go-Back-N) and 4 (Selective Repeat); Go-Back-N resends 5 frames (12 transmissions); Selective Repeat resends 1 frame (8 transmissions).**
:::
