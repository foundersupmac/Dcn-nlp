# Packet Tracer plan for the DCN practicals (revised draft)

Status: **plan only, nothing built yet.** Revised on Dec 18 after your answers. Waiting on your go.

## Your answers, as I understood them

- Students will download the free Cisco Packet Tracer themselves. They have no software yet.
- Only two tools in the lab: **C programming** and **Cisco Packet Tracer**.
- No Packet Tracer screenshots or .pkt files on the site. Instead: very detailed, click-by-click written steps ("spoon feeding") with drawn diagrams and visuals.
- C practicals keep C as the main work, and each one gets Packet Tracer steps as a second part where Packet Tracer can show the idea.
- The topology lab has no page of its own. It goes inside practical 3.17, with all its visuals.

## How every Packet Tracer part will look

1. **Before you start:** what you will build, drawn as a diagram with a colour key for each cable type.
2. **Click-by-click steps:** every click named. For example: "At the bottom left, click Network Devices, then Switches, then drag the 2960 onto the white workspace." One action per step, tap to go to the next step.
3. **Cable table:** which port goes to which port and which cable. Students never use the lightning-bolt "automatic" cable, so they learn to choose.
4. **Type this:** commands in copyable boxes, each line explained.
5. **You should see:** the expected output, written out, and what it means.
6. **Simulation mode:** which event filters to tick, what to press, and what each layer of the packet shows.
7. **Break it and fix it:** one planned fault and how to find it.
8. **Record book and viva questions.**

The visuals are drawn in the site's own style, not copied from Cisco's screens. They cover topology diagrams, a labelled sketch of the Packet Tracer window parts, step cards, and link lights that follow your colour rule. Green means the link is up, red means down or the wrong cable, and amber means the switch is holding the port back.

Getting the software: practical 3.17 starts with the free download and installation on Windows or Linux. Students make a free Cisco Networking Academy account first. Steps are written for Packet Tracer 8.2, and other versions may have small menu differences.

## The 30 practicals, sorted

| Group | Practicals | What students do |
|---|---|---|
| **C main, Packet Tracer second (10)** | 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.9, 3.10, 3.12, 3.14 | Write and run the C program, then a short Packet Tracer part showing the same idea in a working network |
| **C only (2)** | 3.7, 3.8 | No honest Packet Tracer match (see below) |
| **Packet Tracer main (13)** | 3.11, 3.13, 3.16, 3.17 (with topology lab), 4.2, 4.3, 4.5, 4.6, 4.7, 4.9, 4.11, 4.12, 4.13 | Full click-by-click Packet Tracer lab |
| **Hands-on hardware plus Packet Tracer (2)** | 4.1, 4.4 | Handle real cables and parts if the lab has them, then the Packet Tracer part |
| **Concept walkthrough (3)** | 3.15, 4.8, 4.10 | Neither C nor Packet Tracer can do these, so they become illustrated read-through steps |

## Real changes, because only C and Packet Tracer are used

These practicals used other software before. Please check each one.

1. **3.13 Network commands:** students now type ping, ipconfig, tracert, arp, nslookup and netstat in a Packet Tracer PC's Command Prompt, not on Windows or Linux. Small change; the outputs look much the same.
2. **3.16 and 4.13 Wireshark:** replaced by Packet Tracer's simulation mode, which shows each packet's layers and lets students filter by protocol. **Real change:** the syllabus names Wireshark (Ethereal), and this is a simulated capture, not live traffic.
3. **3.15 Linux installation:** Packet Tracer can't install an operating system. It becomes an illustrated walkthrough of the steps. **Real change:** students read the steps but don't install.
4. **4.8 Installing drivers:** becomes a walkthrough, plus the network-card swap in Packet Tracer from 4.3. **Real change.**
5. **4.10 Squid proxy:** Packet Tracer has no proxy server, so it becomes a walkthrough of how a proxy works and how Squid is set up. **Real change.**
6. **3.12 Serial byte transfer in C:** the C program needed a serial port or an extra tool. I'll add a mode to the program that copies the serial line inside the program, so only a C compiler is needed. The Packet Tracer part uses the console cable.
7. **4.5, 4.6, 4.9 LAN labs:** Packet Tracer becomes the main way. Steps on real PCs stay as an optional box if your lab has the hardware.

## New topology lab, inside 3.17

Built side by side in one Packet Tracer file, with a drawn diagram and colour key for each:

| Topology | Build | What students see |
|---|---|---|
| Bus | 4 PCs on one hub (Packet Tracer has no bus cable, so the hub stands in for the shared wire) | Two pings sent at once collide on the hub in simulation mode |
| Star | 4 PCs on one switch | Each ping goes only to its target |
| Ring | 4 switches joined in a loop, one PC on each | One link turns amber: the switches block it so frames don't loop forever. `show spanning-tree` shows that port blocked |
| Ring, broken | Shut one ring link with a command | After a short wait the amber link turns green and pings work again |
| Mesh | 4 switches, each joined to every other | Several links turn amber; only a tree of links carries traffic |
| Tree | One main switch, three branch switches, PCs below | Traffic between branches passes the main switch |

## The Packet Tracer part of each C practical

- **3.1 and 3.2 Stuffing:** open a ping in simulation mode and find where the frame starts and ends in the Ethernet layer. Shows why framing is needed.
- **3.3, 3.4, 3.5 Parity, CRC, checksum:** in the same packet, find the frame's error-check field (FCS, a CRC) and the IP header checksum. Shows where each method is used in real networks.
- **3.6 ALOHA:** pings from several PCs at once on a hub collide; on a switch they don't.
- **3.9 Shortest path:** four routers running OSPF, with link costs set to match the graph in the C program. The route table and tracert show the same path Dijkstra found. Change one cost and the path moves.
- **3.10 Encryption:** log in to a router with Telnet, then with SSH. In simulation mode the Telnet password shows in plain text; the SSH one is scrambled.
- **3.12 Serial transfer:** the console cable from a PC to a router, with the same serial settings as the C program.
- **3.14 IP details:** build the network the C program describes, put PCs on the first and last host addresses, and ping. Then try the network and broadcast addresses as PC addresses and see Packet Tracer refuse them.
- **3.7 Bitmap and 3.8 Binary countdown:** Packet Tracer has no way to show these turn-taking methods, so they stay C only, with the drawn simulator already on the page.

## Packet Tracer main labs, in short

- **3.11 RS-232C:** console cable from a PC to a router; Terminal at 9600 bits per second, 8 data bits, no parity, 1 stop bit; match each setting to the drawn frame.
- **3.13 Network commands:** each command run on a ready shop network, with the output explained line by line.
- **3.16 Packet capture:** follow one web page request in simulation mode; read the Ethernet, IP, TCP and HTTP layers.
- **3.17 Packet Tracer tour:** download, install, the screen, cables, the first network, simulation mode, then the topology lab.
- **4.2 Lab of 10 systems:** ten PCs and a printer on one switch, each labelled, with a port table; ping all.
- **4.3 Network card:** power the PC off, swap its network card module, power on, read the MAC address.
- **4.5 LAN:** four PCs on a switch with fixed addresses; ping; pull a cable and watch it go red.
- **4.6 Protocols:** a server hands out addresses (DHCP); add DNS, a web page and FTP; watch each in simulation mode.
- **4.7 Troubleshooting:** five broken networks to fix, one fault each, with the layer-by-layer checklist.
- **4.9 Peer-to-peer and client-server:** two PCs talking directly, then a server giving web, DNS, FTP and email to three PCs.
- **4.11 Router and switch setup:** already built; add a full walk through the saved settings and one fault.
- **4.12 Communication between networks:** already built; add a third router and dynamic routing (RIP).
- **4.13 Traffic monitoring:** simulation-mode filters, following one conversation, counting events.

## What I can and can't make

- I can write every click, command and expected output, and draw every diagram and step card.
- I can't run Packet Tracer here, so the steps come from Cisco's documentation and are not tested in Packet Tracer itself. Please try one lab before class.

## One open choice

**Router setup:** in Packet Tracer you can set up a router in two ways. You can type commands in its CLI tab, as on a real router, or fill in boxes in its Config tab. My suggestion: typed commands as the main way, because that is what real jobs and exams use, with the Config tab shown once for comparison.
