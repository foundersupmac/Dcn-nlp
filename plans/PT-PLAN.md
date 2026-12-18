# Packet Tracer plan for the DCN practicals (draft for review)

Status: **plan only, nothing built yet.** Waiting on your answers and your go.

Goal: wherever a DCN practical can be done in Cisco Packet Tracer (PT), give students the exact in-software steps: which devices to drag in, which cable, what to type, what to test, and what they should see. The story stays Meera's saree shop in Surat, so every lab builds a piece of the same shop network.

## How each Packet Tracer section will look

Every PT section on a practical page gets the same parts:

1. **Build:** devices to drag in, with the model name (for example 2960-24TT switch, PC-PT, Server-PT, 1941 router) and a drawn diagram with a colour key for each cable type.
2. **Cable table:** which port goes to which port, and which cable. Students are told not to use the lightning-bolt "automatic" cable, so they learn to choose.
3. **Configure:** step-by-step clicks (Desktop > IP Configuration) and the CLI commands in copyable boxes.
4. **Test:** what to type, then the expected output, then what it means.
5. **Simulation mode:** which event filters to switch on (ARP, ICMP, DHCP, DNS, HTTP and so on), what to click, and what the PDU details show at each OSI layer.
6. **Break it:** one planned fault and how to spot it (red link light, failed ping, wrong route).
7. **Record book:** what to write and which screenshots to paste.
8. **Viva:** questions about what they just saw.

Link lights follow your colour rule: green means up and forwarding, red means down or the wrong cable. Amber means the switch is holding the port back (STP blocking or still starting).

## The 30 practicals sorted

**A. Packet Tracer is the main tool (10, plus a new lab)**
3.11, 3.13, 3.17, 4.2, 4.5, 4.6, 4.7, 4.9, 4.11, 4.12, plus one **new topology lab** (bus, star, ring, mesh, tree). 3.17, 4.11 and 4.12 already have full PT steps; they get a check and more depth.

**B. Packet Tracer as a second part (9)**
The practical keeps its main work (C program, real hardware or Wireshark) and gets a short PT part that shows the same idea on a working network: 3.6, 3.9, 3.12, 3.14, 3.16, 4.1, 4.3, 4.4, 4.13.

**C. Packet Tracer does not fit (11)**
3.1, 3.2, 3.3, 3.4, 3.5, 3.7, 3.8, 3.10 (C programs on bits and bytes; PT has no place to run C code), 3.15 (installing Linux in VirtualBox), 4.8 (installing drivers), 4.10 (Squid proxy). These keep their current simulator, C program or guide.

So 19 of the 30 practicals get Packet Tracer work. The C-program practicals can't move into PT, because PT works with whole networks, not with the code that builds frames.

## New: Topology lab (links to Lecture 1 and practical 3.17)

Build each topology side by side in one PT file, as the shop grows.

| Topology | Build in PT | What students see |
|---|---|---|
| Bus | 4 PCs on one Hub-PT (PT has no real bus cable, so a hub stands in for the shared wire) | In simulation mode, two pings sent at once collide on the hub |
| Star | 4 PCs on one 2960 switch | Each ping goes only to its target; no collisions |
| Ring | 4 switches joined in a loop, one PC on each | One link turns amber: the switches block it so frames don't loop forever. `show spanning-tree` shows the port in BLK state |
| Ring, broken | Shut one ring link (`interface fa0/2`, `shutdown`) | After a short wait the amber link turns green and pings work again: the ring heals |
| Mesh | 4 switches, every switch joined to every other | Several links turn amber; only a tree of links forwards |
| Tree | One core switch, three access switches, PCs below | Traffic between branches passes the core |

Cables: copper straight-through from PC to switch; copper cross-over between switches (newer switches correct a wrong cable by themselves, so we teach the classic rule and say so).

## Group A: in-software steps

**3.11 RS-232C and UART:** Connect a PC's RS-232 port to a router's Console port with the Console cable. PC > Desktop > Terminal: 9600 bits per second, 8 data bits, parity None, 1 stop bit, flow control None. Press Enter and the router's prompt appears. Students match each setting to the start bit, data bits, parity and stop bit on the existing frame drawing, then change parity to Even and see what happens.

**3.13 Network commands:** Open a ready two-LAN shop network. From a PC's Command Prompt run `ipconfig`, `ipconfig /all`, `ping`, `tracert`, `arp -a`, `nslookup` (against a Server-PT running DNS) and `netstat`. Each output is explained line by line, next to the real Windows and Linux outputs already on the page.

**3.17 Packet Tracer tour:** Already built (install, screen, cables, two PCs and a switch, ARP and ping in simulation mode). Add: logical and physical views, the device list, saving and opening .pkt files, and a link to the new topology lab.

**4.2 Wiring diagram for 10 systems:** Ten PC-PT and one printer on a 2960-24TT switch, each labelled (Counter1, Counter2 and so on). Fill a port table (PC to switch port). Use the Physical view to place the switch in a rack and the PCs in rooms. Ping sweep from one PC to all others.

**4.5 Establishment of a LAN:** Four PCs and a switch. Set static IPs 192.168.10.11 to .14 with mask 255.255.255.0. Ping each pair. Then pull one cable and watch the red light and the failed ping.

**4.6 Protocols in a LAN:** Same LAN plus a Server-PT. Turn on the server's DHCP service (pool, gateway, DNS), set the PCs to DHCP, and watch DISCOVER, OFFER, REQUEST and ACK in simulation mode. Then turn on DNS (add a record for billing.shop), HTTP (open the page in the PC's web browser) and FTP (`ftp 192.168.10.20` from the Command Prompt). Same steps with DHCP on the router (`ip dhcp pool`) for comparison.

**4.7 Troubleshooting:** Five broken shop networks, one fault each: wrong cable, interface shut down, wrong mask, wrong gateway, DNS record missing. Students use the existing layer-by-layer checklist inside PT and fill the troubleshooting log.

**4.9 Peer-to-peer and client-server:** Peer-to-peer: two PCs ping and talk directly, no server. Client-server: a Server-PT with HTTP, DNS, FTP and Email services; three PCs use them through the web browser, FTP and the email client. Simulation mode shows the client's request and the server's reply. (PT has no Windows-style shared folders, so the real peer-to-peer folder sharing stays on the hardware guide.)

**4.11 Configuring a router and a switch:** Already built (CLI modes, hostname, passwords, interfaces, show commands, saving). Add: `show running-config` walk-through and one fault (forgot `no shutdown`).

**4.12 Communication between devices:** Already built (two LANs, a router, ARP hop by hop, static routes for a third network). Add a third router and RIP so students compare static and dynamic routes.

## Group B: the short PT part

**3.6 ALOHA:** The hub bus from the topology lab: send pings from several PCs at once and see collisions on the shared hub. Then the same on a switch with no collisions. This shows why the formulas matter.

**3.9 Shortest path (Dijkstra):** Four routers in a square with a diagonal, OSPF on all (`router ospf 1`, `network ... area 0`). Set link costs with `ip ospf cost` to match the graph in the C program. `show ip route` and `tracert` show the path Dijkstra picked. Change one cost and see the path move. (OSPF runs Dijkstra inside each router.)

**3.12 Serial byte transfer:** The console link from 3.11 as a picture of a serial line: same settings, same frame. The C program stays the main work.

**3.14 IP details:** Run the C program for an address and prefix, then build that network in PT: put PCs on the first and last host addresses, ping, then try to give a PC the network or broadcast address and see PT refuse it.

**3.16 Wireshark:** Before the real capture, follow one web request in PT simulation mode and open the PDU details: Ethernet, IP, TCP and HTTP layers, the same headers students then find in Wireshark.

**4.1 Network components:** Find each part in PT: hub, switch, router, NIC modules, and the cable types (straight-through, cross-over, coaxial, fibre, console, serial). The hands-on identification stays the main work.

**4.3 Ethernet card:** PC > Physical tab: power off, take out the network module, put in a different one (Fast Ethernet, Gigabit, wireless), power on. Read the MAC address in Config and in `ipconfig /all`.

**4.4 Cables:** Join two PCs with a straight-through cable (red, no link), then with a cross-over (green, link up). Crimping stays hands-on.

**4.13 Traffic monitoring:** PT simulation mode with event filters as a warm-up for the real Wireshark capture: filter by protocol, follow one conversation, count the events.

## What I can and can't make

- I can write every step, every command and its expected output, draw each network diagram with a colour key, and add viva questions.
- I can't run Packet Tracer here. So I can't make .pkt files or take real screenshots. The commands and outputs will come from Cisco IOS and PT documentation and are not tested in PT itself; please try one lab before class.
- If you build the .pkt files once from the steps, I can add them to the repo and link them from each page.

## Questions before building

1. Which Packet Tracer version does your lab use (for example 8.2), and do students already have Cisco Networking Academy accounts to download it?
2. Should the C-program practicals keep C as the main work, with PT as a second part where it fits (my suggestion), or do you want more of them moved to PT?
3. Should the topology lab be a new page of its own, or part of 3.17?
4. Router and switch setup: CLI commands as the main way (closer to real jobs), with the Config tab shown once? That is my suggestion.
5. Written steps with drawn diagrams, plus a space on each page for your own screenshots or .pkt files later: is that fine?
