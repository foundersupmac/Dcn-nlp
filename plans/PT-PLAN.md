# Packet Tracer plan for the DCN practicals (revised draft)

Status: **plan only, nothing built yet.** Revised twice on Dec 18 after your answers. Waiting on your go.

## Your answers, as I understood them

- Students will download the free Cisco Packet Tracer themselves. They have no software yet.
- Main tools: **C programming** and **Cisco Packet Tracer**. Wireshark, Linux install, drivers, proxy and serial transfer stay hands-on with free software.
- No Packet Tracer screenshots or .pkt files. Every step for every practical written so that someone who knows nothing about computers can install the software and finish the practical, with pictures for each step.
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
| **Packet Tracer main (11)** | 3.11, 3.13, 3.17 (with topology lab), 4.2, 4.3, 4.5, 4.6, 4.7, 4.9, 4.11, 4.12 | Full click-by-click Packet Tracer lab |
| **Free software hands-on (4)** | 3.15, 3.16, 4.10, 4.13 | VirtualBox with Ubuntu, Wireshark, Squid; 4.8 and 3.12 also use them |
| **Hands-on hardware or system (3)** | 4.1, 4.4, 4.8 | Real cables, parts and drivers, then a Packet Tracer part (4.1, 4.4) or the VirtualBox practice (4.8) |

## Hands-on with free software (revised Dec 18)

You asked that these stay real practicals that students do themselves, with free software, and every step shown on the site:

| Practical | Free software | What students do |
|---|---|---|
| 3.15 Linux installation | VirtualBox and Ubuntu Desktop (both free) | Install VirtualBox on Windows, download Ubuntu, make a virtual machine, install Ubuntu inside it. Includes turning on virtualisation in the computer's setup screen (BIOS) if VirtualBox asks for it |
| 3.16 and 4.13 Wireshark | Wireshark (free; the Windows installer adds Npcap, the capture driver) | Install, pick the network card, capture while opening a web page, filter, read each layer, read the statistics |
| 4.8 Network drivers | Built-in Device Manager (Windows), the Ubuntu machine from 3.15 | Find the network card and its driver, update it, and practise safely by switching the virtual machine's network card type in VirtualBox and watching Ubuntu pick the right driver |
| 4.10 Squid proxy | Squid on the Ubuntu machine from 3.15 | Install Squid, change one setting so the lab network may use it, point the browser at it (port 3128), watch the access log |
| 3.12 Serial transfer in C | C compiler, plus socat in Ubuntu (free) to make two linked virtual serial ports | Run the sender and receiver on the two ports. A built-in test mode in the C program works with no serial ports at all, as a backup |

3.15 comes first because 4.8, 4.10 and 3.12 reuse its Ubuntu machine, so students install Linux once.

**C practicals:** students install Code::Blocks (free, with the C compiler included) on Windows. The steps cover download, install, a first project, typing or pasting the program, build and run, and reading errors. Ubuntu users install gcc with one command.

**Packet Tracer:** stays as planned, with the download and install steps in 3.17.

## Steps for someone who has never used a computer

Every install and every practical will be written at this level:

- One action per step, naming exactly what to click or type and where it is on screen.
- After each step: "You should see..." so students know they are on track, and "If you see this instead..." for the common problems.
- A shared **Start here** page, linked from every practical, covering the basics once: downloading a file, finding the Downloads folder, running an installer and saying Yes to the security prompt, opening the Command Prompt or Terminal, typing a command and pressing Enter, copying and pasting, saving and finding a file, and checking whether Windows is 64-bit.
- Windows steps first (most lab PCs), Ubuntu steps where the practical runs there.

## Pictures

- **Stock images:** for hardware (cables, connectors, network cards, switches) and for screens of free software (Wireshark, Ubuntu, VirtualBox), I'd use freely licensed images from Wikimedia Commons, with credit under each picture.
- **No stock images exist** for Windows screens or Packet Tracer screens, because those belong to Microsoft and Cisco. For those, the site uses drawn step pictures in its own style.
- **Access:** Wikimedia Commons and the stock photo sites are blocked from my workspace right now, so I can't fetch or check images yet. If you allow commons.wikimedia.org and upload.wikimedia.org for this project, I'll add real pictures. If not, every step gets a drawn picture instead, and the pages still work.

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
- **3.17 Packet Tracer tour:** download, install, the screen, cables, the first network, simulation mode, then the topology lab.
- **4.2 Lab of 10 systems:** ten PCs and a printer on one switch, each labelled, with a port table; ping all.
- **4.3 Network card:** power the PC off, swap its network card module, power on, read the MAC address.
- **4.5 LAN:** four PCs on a switch with fixed addresses; ping; pull a cable and watch it go red.
- **4.6 Protocols:** a server hands out addresses (DHCP); add DNS, a web page and FTP; watch each in simulation mode.
- **4.7 Troubleshooting:** five broken networks to fix, one fault each, with the layer-by-layer checklist.
- **4.9 Peer-to-peer and client-server:** two PCs talking directly, then a server giving web, DNS, FTP and email to three PCs.
- **4.11 Router and switch setup:** already built; add a full walk through the saved settings and one fault.
- **4.12 Communication between networks:** already built; add a third router and dynamic routing (RIP).
- **3.16 and 4.13:** Wireshark is the main work; a short Packet Tracer simulation-mode part comes first as a warm-up.

## Router setup

Typed commands in the CLI tab are the main way, with the Config tab shown once for comparison, unless you say otherwise.

## What I can't test here

I can't run Packet Tracer, VirtualBox, Wireshark or Squid in my workspace, so installer screens and outputs are written from each tool's documentation and may differ a little by version. Please try one practical of each kind before class.
