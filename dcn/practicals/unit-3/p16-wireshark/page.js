/* Practical 3.16: Wireshark. Annotated capture (bytes generated and checksummed by the build script),
   display-filter evaluator, handshake scene, sample capture file download. */
(function () {
  'use strict';

  /* Nine frames: DNS lookup, TCP handshake, HTTP GET and response. Documentation addresses only. */
  const CAP = [{"no":1,"t":"0.000000","src":"192.168.1.10","dst":"192.168.1.1","proto":"DNS","len":71,"info":"Standard query 0x3a7c A example.com","hex":"00005e00530100005e00530a0800450000399c21000040115b37c0a8010ac0a80101c82200350025aa063a7c01000001000000000000076578616d706c6503636f6d0000010001","fields":[["eth",0,6,"Destination MAC","00:00:5e:00:53:01","Who gets this frame on the local link. It is the router (gateway), because the final IP destination is on another network."],["eth",6,6,"Source MAC","00:00:5e:00:53:0a","The network card that sent the frame on this link. MAC addresses change at every hop; IP addresses do not."],["eth",12,2,"EtherType","0x0800 (IPv4)","Which protocol is inside the frame. 0x0800 means an IPv4 packet; 0x0806 would be ARP, 0x86DD IPv6."],["ip",14,1,"Version and header length","0x45: version 4, IHL 5 (5 x 4 = 20 bytes)","High 4 bits: IP version 4. Low 4 bits: header length in 4-byte words. 5 words = 20 bytes, so no IP options."],["ip",15,1,"DSCP / ECN","0x00","Differentiated services (priority) and explicit congestion notification. 0 means ordinary best-effort traffic."],["ip",16,2,"Total length","57 bytes","Length of the whole IP packet: 20-byte IP header + 37 bytes of UDP."],["ip",18,2,"Identification","0x9c21 (39969)","A number the sender gives each packet, used to put fragments back together if the packet is ever split."],["ip",20,2,"Flags and fragment offset","0x0000: may fragment","DF is clear, so a router may split this packet if a link is too small. Fragment offset 0: this is the start of the data."],["ip",22,1,"Time to live (TTL)","64","Each router lowers TTL by 1 and drops the packet at 0. 64 is a common starting value on Linux."],["ip",23,1,"Protocol","17 (UDP)","Which transport protocol is inside: 6 = TCP, 17 = UDP, 1 = ICMP."],["ip",24,2,"Header checksum","0x5b37 (correct)","One's complement checksum of the 20-byte IP header only. Every router checks it and recomputes it, because TTL changes at every hop."],["ip",26,4,"Source IP","192.168.1.10","The original sender of the packet. It stays the same end to end (unless NAT changes it)."],["ip",30,4,"Destination IP","192.168.1.1","The final destination of the packet."],["udp",34,2,"Source port","51234","Port of the sending program. A temporary (ephemeral) port chosen by the client."],["udp",36,2,"Destination port","53","Port of the receiving program. 53 is DNS."],["udp",38,2,"Length","37 bytes","UDP header (8 bytes) + DNS message (29 bytes)."],["udp",40,2,"Checksum","0xaa06 (correct)","Covers a pseudo-header (source and destination IP, protocol, length), the UDP header and the data."],["dns",42,2,"Transaction ID","0x3a7c","Chosen by the client. The answer carries the same ID so the client can match question and answer."],["dns",44,2,"Flags","0x0100: standard query, recursion desired","QR bit says query (0) or response (1). RD asks the server to do the full lookup for us. RA says the server can. The last 4 bits are the error code (0 = no error)."],["dns",46,8,"Counts","Questions 1, Answers 0, Authority 0, Additional 0","How many records follow in each section."],["dns",54,13,"Query name","example.com","Written as length-prefixed labels: 7 \"example\" 3 \"com\" 0. Dots are not sent."],["dns",67,4,"Query type and class","Type A (1), class IN (1)","Type A asks for an IPv4 address. Class IN means Internet."]],"pf":{"frame.number":1,"frame.len":71,"eth.dst":"00:00:5e:00:53:01","eth.src":"00:00:5e:00:53:0a","eth.addr":["00:00:5e:00:53:0a","00:00:5e:00:53:01"],"eth.type":2048,"ip.src":"192.168.1.10","ip.dst":"192.168.1.1","ip.addr":["192.168.1.10","192.168.1.1"],"ip.ttl":64,"ip.proto":17,"ip.len":57,"ip.id":39969,"ip.flags.df":0,"udp.srcport":51234,"udp.dstport":53,"udp.port":[51234,53],"udp.length":37,"dns.id":14972,"dns.flags.response":0,"dns.qry.name":"example.com"},"protos":["frame","eth","ip","udp","dns"]},{"no":2,"t":"0.021408","src":"192.168.1.1","dst":"192.168.1.10","proto":"DNS","len":87,"info":"Standard query response 0x3a7c A example.com A 203.0.113.10","hex":"00005e00530a00005e005301080045000049000040004011b748c0a80101c0a8010a0035c8220035fb5a3a7c81800001000100000000076578616d706c6503636f6d0000010001c00c0001000100000e100004cb00710a","fields":[["eth",0,6,"Destination MAC","00:00:5e:00:53:0a","Who gets this frame on the local link. It is our own PC, 192.168.1.10."],["eth",6,6,"Source MAC","00:00:5e:00:53:01","The network card that sent the frame on this link. MAC addresses change at every hop; IP addresses do not."],["eth",12,2,"EtherType","0x0800 (IPv4)","Which protocol is inside the frame. 0x0800 means an IPv4 packet; 0x0806 would be ARP, 0x86DD IPv6."],["ip",14,1,"Version and header length","0x45: version 4, IHL 5 (5 x 4 = 20 bytes)","High 4 bits: IP version 4. Low 4 bits: header length in 4-byte words. 5 words = 20 bytes, so no IP options."],["ip",15,1,"DSCP / ECN","0x00","Differentiated services (priority) and explicit congestion notification. 0 means ordinary best-effort traffic."],["ip",16,2,"Total length","73 bytes","Length of the whole IP packet: 20-byte IP header + 53 bytes of UDP."],["ip",18,2,"Identification","0x0000 (0)","A number the sender gives each packet, used to put fragments back together if the packet is ever split."],["ip",20,2,"Flags and fragment offset","0x4000: Don't Fragment","DF (Don't Fragment) is set, so routers must not split this packet. Fragment offset 0: this is the start of the data."],["ip",22,1,"Time to live (TTL)","64","Each router lowers TTL by 1 and drops the packet at 0. 64 is a common starting value on Linux."],["ip",23,1,"Protocol","17 (UDP)","Which transport protocol is inside: 6 = TCP, 17 = UDP, 1 = ICMP."],["ip",24,2,"Header checksum","0xb748 (correct)","One's complement checksum of the 20-byte IP header only. Every router checks it and recomputes it, because TTL changes at every hop."],["ip",26,4,"Source IP","192.168.1.1","The original sender of the packet. It stays the same end to end (unless NAT changes it)."],["ip",30,4,"Destination IP","192.168.1.10","The final destination of the packet."],["udp",34,2,"Source port","53","Port of the sending program. 53 is the DNS server."],["udp",36,2,"Destination port","51234","Port of the receiving program. The client's temporary port, so the answer reaches the right program."],["udp",38,2,"Length","53 bytes","UDP header (8 bytes) + DNS message (45 bytes)."],["udp",40,2,"Checksum","0xfb5a (correct)","Covers a pseudo-header (source and destination IP, protocol, length), the UDP header and the data."],["dns",42,2,"Transaction ID","0x3a7c","Chosen by the client. The answer carries the same ID so the client can match question and answer."],["dns",44,2,"Flags","0x8180: response, recursion desired and available, no error","QR bit says query (0) or response (1). RD asks the server to do the full lookup for us. RA says the server can. The last 4 bits are the error code (0 = no error)."],["dns",46,8,"Counts","Questions 1, Answers 1, Authority 0, Additional 0","How many records follow in each section."],["dns",54,13,"Query name","example.com","Written as length-prefixed labels: 7 \"example\" 3 \"com\" 0. Dots are not sent."],["dns",67,4,"Query type and class","Type A (1), class IN (1)","Type A asks for an IPv4 address. Class IN means Internet."],["dns",71,2,"Answer name","0xc00c: pointer to offset 12","Compression: instead of repeating \"example.com\", point back to where it first appeared in the message."],["dns",73,4,"Answer type and class","Type A (1), class IN (1)","This answer is an IPv4 address record."],["dns",77,4,"TTL","3600 seconds","The client may cache (remember) this answer for one hour."],["dns",81,2,"Data length","4 bytes","An IPv4 address is 4 bytes."],["dns",83,4,"Address","203.0.113.10","The answer: example.com is at 203.0.113.10."]],"pf":{"frame.number":2,"frame.len":87,"eth.dst":"00:00:5e:00:53:0a","eth.src":"00:00:5e:00:53:01","eth.addr":["00:00:5e:00:53:01","00:00:5e:00:53:0a"],"eth.type":2048,"ip.src":"192.168.1.1","ip.dst":"192.168.1.10","ip.addr":["192.168.1.1","192.168.1.10"],"ip.ttl":64,"ip.proto":17,"ip.len":73,"ip.id":0,"ip.flags.df":1,"udp.srcport":53,"udp.dstport":51234,"udp.port":[53,51234],"udp.length":53,"dns.id":14972,"dns.flags.response":1,"dns.qry.name":"example.com","dns.a":"203.0.113.10"},"protos":["frame","eth","ip","udp","dns"]},{"no":3,"t":"0.023115","src":"192.168.1.10","dst":"203.0.113.10","proto":"TCP","len":66,"info":"50512 → 80 [SYN] Seq=0 Win=64240 Len=0 MSS=1460 SACK_PERM WS=128","hex":"00005e00530100005e00530a0800450000344a1040004006f2f6c0a8010acb00710ac55000501a2b3c4d000000008002faf05a4a0000020405b40103030701010402","fields":[["eth",0,6,"Destination MAC","00:00:5e:00:53:01","Who gets this frame on the local link. It is the router (gateway), because the final IP destination is on another network."],["eth",6,6,"Source MAC","00:00:5e:00:53:0a","The network card that sent the frame on this link. MAC addresses change at every hop; IP addresses do not."],["eth",12,2,"EtherType","0x0800 (IPv4)","Which protocol is inside the frame. 0x0800 means an IPv4 packet; 0x0806 would be ARP, 0x86DD IPv6."],["ip",14,1,"Version and header length","0x45: version 4, IHL 5 (5 x 4 = 20 bytes)","High 4 bits: IP version 4. Low 4 bits: header length in 4-byte words. 5 words = 20 bytes, so no IP options."],["ip",15,1,"DSCP / ECN","0x00","Differentiated services (priority) and explicit congestion notification. 0 means ordinary best-effort traffic."],["ip",16,2,"Total length","52 bytes","Length of the whole IP packet: 20-byte IP header + 32 bytes of TCP."],["ip",18,2,"Identification","0x4a10 (18960)","A number the sender gives each packet, used to put fragments back together if the packet is ever split."],["ip",20,2,"Flags and fragment offset","0x4000: Don't Fragment","DF (Don't Fragment) is set, so routers must not split this packet. Fragment offset 0: this is the start of the data."],["ip",22,1,"Time to live (TTL)","64","Each router lowers TTL by 1 and drops the packet at 0. 64 is a common starting value on Linux."],["ip",23,1,"Protocol","6 (TCP)","Which transport protocol is inside: 6 = TCP, 17 = UDP, 1 = ICMP."],["ip",24,2,"Header checksum","0xf2f6 (correct)","One's complement checksum of the 20-byte IP header only. Every router checks it and recomputes it, because TTL changes at every hop."],["ip",26,4,"Source IP","192.168.1.10","The original sender of the packet. It stays the same end to end (unless NAT changes it)."],["ip",30,4,"Destination IP","203.0.113.10","The final destination of the packet."],["tcp",34,2,"Source port","50512","A temporary (ephemeral) port the browser picked for this connection."],["tcp",36,2,"Destination port","80","Port 80 is the web server (HTTP)."],["tcp",38,4,"Sequence number","439041101 (relative 0)","Number of the first data byte in this segment. Wireshark shows it relative to the first sequence number (ISN), so it starts at 0. A SYN uses up one number."],["tcp",42,4,"Acknowledgement number","0 (not used)","The next byte this side expects from the other side. Valid only when the ACK flag is set."],["tcp",46,2,"Header length and flags","32 bytes; flags SYN","High 4 bits: header length in 4-byte words (8 x 4 = 32 bytes, so 12 bytes of options). Low bits: flags. SYN alone: \"I want to open a connection\" (handshake step 1)."],["tcp",48,2,"Window","64240","How many more bytes the sender of this segment is ready to receive (flow control). In a SYN the window is never scaled."],["tcp",50,2,"Checksum","0x5a4a (correct)","Covers a pseudo-header (source and destination IP, protocol 6, TCP length), the TCP header and the data."],["tcp",52,2,"Urgent pointer","0","Used only when the URG flag is set. Almost always 0."],["tcp",54,12,"Options","MSS 1460, SACK permitted, window scale 7 (x 128)","Agreed only in SYN segments. MSS = largest data block this side accepts (1460 = 1500 - 20 - 20). SACK permitted = selective acknowledgements allowed. Window scale multiplies later window values. NOP bytes (0x01) are padding."]],"pf":{"frame.number":3,"frame.len":66,"eth.dst":"00:00:5e:00:53:01","eth.src":"00:00:5e:00:53:0a","eth.addr":["00:00:5e:00:53:0a","00:00:5e:00:53:01"],"eth.type":2048,"ip.src":"192.168.1.10","ip.dst":"203.0.113.10","ip.addr":["192.168.1.10","203.0.113.10"],"ip.ttl":64,"ip.proto":6,"ip.len":52,"ip.id":18960,"ip.flags.df":1,"tcp.srcport":50512,"tcp.dstport":80,"tcp.port":[50512,80],"tcp.seq":0,"tcp.ack":0,"tcp.len":0,"tcp.flags.syn":1,"tcp.flags.ack":0,"tcp.flags.push":0,"tcp.flags.fin":0,"tcp.flags.reset":0,"tcp.window_size":64240,"tcp.options.mss_val":1460},"protos":["frame","eth","ip","tcp"]},{"no":4,"t":"0.047302","src":"203.0.113.10","dst":"192.168.1.10","proto":"TCP","len":66,"info":"80 → 50512 [SYN, ACK] Seq=0 Ack=1 Win=65535 Len=0 MSS=1460 SACK_PERM WS=64","hex":"00005e00530a00005e0053010800450000340000400038064507cb00710ac0a8010a0050c5505e6f70811a2b3c4e8012ffff863a0000020405b40101040201030306","fields":[["eth",0,6,"Destination MAC","00:00:5e:00:53:0a","Who gets this frame on the local link. It is our own PC, 192.168.1.10."],["eth",6,6,"Source MAC","00:00:5e:00:53:01","The network card that sent the frame on this link. MAC addresses change at every hop; IP addresses do not."],["eth",12,2,"EtherType","0x0800 (IPv4)","Which protocol is inside the frame. 0x0800 means an IPv4 packet; 0x0806 would be ARP, 0x86DD IPv6."],["ip",14,1,"Version and header length","0x45: version 4, IHL 5 (5 x 4 = 20 bytes)","High 4 bits: IP version 4. Low 4 bits: header length in 4-byte words. 5 words = 20 bytes, so no IP options."],["ip",15,1,"DSCP / ECN","0x00","Differentiated services (priority) and explicit congestion notification. 0 means ordinary best-effort traffic."],["ip",16,2,"Total length","52 bytes","Length of the whole IP packet: 20-byte IP header + 32 bytes of TCP."],["ip",18,2,"Identification","0x0000 (0)","A number the sender gives each packet, used to put fragments back together if the packet is ever split."],["ip",20,2,"Flags and fragment offset","0x4000: Don't Fragment","DF (Don't Fragment) is set, so routers must not split this packet. Fragment offset 0: this is the start of the data."],["ip",22,1,"Time to live (TTL)","56","Each router lowers TTL by 1 and drops the packet at 0. The server started at 64; it arrives with 56, so it crossed 8 routers."],["ip",23,1,"Protocol","6 (TCP)","Which transport protocol is inside: 6 = TCP, 17 = UDP, 1 = ICMP."],["ip",24,2,"Header checksum","0x4507 (correct)","One's complement checksum of the 20-byte IP header only. Every router checks it and recomputes it, because TTL changes at every hop."],["ip",26,4,"Source IP","203.0.113.10","The original sender of the packet. It stays the same end to end (unless NAT changes it)."],["ip",30,4,"Destination IP","192.168.1.10","The final destination of the packet."],["tcp",34,2,"Source port","80","Port 80 is the web server (HTTP)."],["tcp",36,2,"Destination port","50512","The browser's temporary port."],["tcp",38,4,"Sequence number","1584361601 (relative 0)","Number of the first data byte in this segment. Wireshark shows it relative to the first sequence number (ISN), so it starts at 0. A SYN uses up one number."],["tcp",42,4,"Acknowledgement number","439041102 (relative 1)","The next byte this side expects from the other side. Valid only when the ACK flag is set."],["tcp",46,2,"Header length and flags","32 bytes; flags SYN, ACK","High 4 bits: header length in 4-byte words (8 x 4 = 32 bytes, so 12 bytes of options). Low bits: flags. SYN + ACK: \"I agree, and I got your SYN\" (handshake step 2)."],["tcp",48,2,"Window","65535","How many more bytes the sender of this segment is ready to receive (flow control). In a SYN the window is never scaled."],["tcp",50,2,"Checksum","0x863a (correct)","Covers a pseudo-header (source and destination IP, protocol 6, TCP length), the TCP header and the data."],["tcp",52,2,"Urgent pointer","0","Used only when the URG flag is set. Almost always 0."],["tcp",54,12,"Options","MSS 1460, SACK permitted, window scale 6 (x 64)","Agreed only in SYN segments. MSS = largest data block this side accepts (1460 = 1500 - 20 - 20). SACK permitted = selective acknowledgements allowed. Window scale multiplies later window values. NOP bytes (0x01) are padding."]],"pf":{"frame.number":4,"frame.len":66,"eth.dst":"00:00:5e:00:53:0a","eth.src":"00:00:5e:00:53:01","eth.addr":["00:00:5e:00:53:01","00:00:5e:00:53:0a"],"eth.type":2048,"ip.src":"203.0.113.10","ip.dst":"192.168.1.10","ip.addr":["203.0.113.10","192.168.1.10"],"ip.ttl":56,"ip.proto":6,"ip.len":52,"ip.id":0,"ip.flags.df":1,"tcp.srcport":80,"tcp.dstport":50512,"tcp.port":[80,50512],"tcp.seq":0,"tcp.ack":1,"tcp.len":0,"tcp.flags.syn":1,"tcp.flags.ack":1,"tcp.flags.push":0,"tcp.flags.fin":0,"tcp.flags.reset":0,"tcp.window_size":65535,"tcp.options.mss_val":1460},"protos":["frame","eth","ip","tcp"]},{"no":5,"t":"0.047391","src":"192.168.1.10","dst":"203.0.113.10","proto":"TCP","len":54,"info":"50512 → 80 [ACK] Seq=1 Ack=1 Win=64256 Len=0","hex":"00005e00530100005e00530a0800450000284a1140004006f301c0a8010acb00710ac55000501a2b3c4e5e6f7082501001f6c5150000","fields":[["eth",0,6,"Destination MAC","00:00:5e:00:53:01","Who gets this frame on the local link. It is the router (gateway), because the final IP destination is on another network."],["eth",6,6,"Source MAC","00:00:5e:00:53:0a","The network card that sent the frame on this link. MAC addresses change at every hop; IP addresses do not."],["eth",12,2,"EtherType","0x0800 (IPv4)","Which protocol is inside the frame. 0x0800 means an IPv4 packet; 0x0806 would be ARP, 0x86DD IPv6."],["ip",14,1,"Version and header length","0x45: version 4, IHL 5 (5 x 4 = 20 bytes)","High 4 bits: IP version 4. Low 4 bits: header length in 4-byte words. 5 words = 20 bytes, so no IP options."],["ip",15,1,"DSCP / ECN","0x00","Differentiated services (priority) and explicit congestion notification. 0 means ordinary best-effort traffic."],["ip",16,2,"Total length","40 bytes","Length of the whole IP packet: 20-byte IP header + 20 bytes of TCP."],["ip",18,2,"Identification","0x4a11 (18961)","A number the sender gives each packet, used to put fragments back together if the packet is ever split."],["ip",20,2,"Flags and fragment offset","0x4000: Don't Fragment","DF (Don't Fragment) is set, so routers must not split this packet. Fragment offset 0: this is the start of the data."],["ip",22,1,"Time to live (TTL)","64","Each router lowers TTL by 1 and drops the packet at 0. 64 is a common starting value on Linux."],["ip",23,1,"Protocol","6 (TCP)","Which transport protocol is inside: 6 = TCP, 17 = UDP, 1 = ICMP."],["ip",24,2,"Header checksum","0xf301 (correct)","One's complement checksum of the 20-byte IP header only. Every router checks it and recomputes it, because TTL changes at every hop."],["ip",26,4,"Source IP","192.168.1.10","The original sender of the packet. It stays the same end to end (unless NAT changes it)."],["ip",30,4,"Destination IP","203.0.113.10","The final destination of the packet."],["tcp",34,2,"Source port","50512","A temporary (ephemeral) port the browser picked for this connection."],["tcp",36,2,"Destination port","80","Port 80 is the web server (HTTP)."],["tcp",38,4,"Sequence number","439041102 (relative 1)","Number of the first data byte in this segment. Wireshark shows it relative to the first sequence number (ISN), so it starts at 0. A SYN uses up one number."],["tcp",42,4,"Acknowledgement number","1584361602 (relative 1)","The next byte this side expects from the other side. Valid only when the ACK flag is set."],["tcp",46,2,"Header length and flags","20 bytes; flags ACK","High 4 bits: header length in 4-byte words (5 x 4 = 20 bytes). Low bits: flags. ACK alone: acknowledges data or completes the handshake."],["tcp",48,2,"Window","502 (x 128 = 64256 bytes)","How many more bytes the sender of this segment is ready to receive (flow control). After the handshake it is multiplied by the window scale agreed in the SYN options."],["tcp",50,2,"Checksum","0xc515 (correct)","Covers a pseudo-header (source and destination IP, protocol 6, TCP length), the TCP header and the data."],["tcp",52,2,"Urgent pointer","0","Used only when the URG flag is set. Almost always 0."]],"pf":{"frame.number":5,"frame.len":54,"eth.dst":"00:00:5e:00:53:01","eth.src":"00:00:5e:00:53:0a","eth.addr":["00:00:5e:00:53:0a","00:00:5e:00:53:01"],"eth.type":2048,"ip.src":"192.168.1.10","ip.dst":"203.0.113.10","ip.addr":["192.168.1.10","203.0.113.10"],"ip.ttl":64,"ip.proto":6,"ip.len":40,"ip.id":18961,"ip.flags.df":1,"tcp.srcport":50512,"tcp.dstport":80,"tcp.port":[50512,80],"tcp.seq":1,"tcp.ack":1,"tcp.len":0,"tcp.flags.syn":0,"tcp.flags.ack":1,"tcp.flags.push":0,"tcp.flags.fin":0,"tcp.flags.reset":0,"tcp.window_size":64256},"protos":["frame","eth","ip","tcp"]},{"no":6,"t":"0.047655","src":"192.168.1.10","dst":"203.0.113.10","proto":"HTTP","len":163,"info":"GET / HTTP/1.1","hex":"00005e00530100005e00530a0800450000954a1240004006f293c0a8010acb00710ac55000501a2b3c4e5e6f7082501801f672d40000474554202f20485454502f312e310d0a486f73743a206578616d706c652e636f6d0d0a557365722d4167656e743a206c61622d62726f777365722f312e300d0a4163636570743a20746578742f68746d6c0d0a436f6e6e656374696f6e3a206b6565702d616c6976650d0a0d0a","fields":[["eth",0,6,"Destination MAC","00:00:5e:00:53:01","Who gets this frame on the local link. It is the router (gateway), because the final IP destination is on another network."],["eth",6,6,"Source MAC","00:00:5e:00:53:0a","The network card that sent the frame on this link. MAC addresses change at every hop; IP addresses do not."],["eth",12,2,"EtherType","0x0800 (IPv4)","Which protocol is inside the frame. 0x0800 means an IPv4 packet; 0x0806 would be ARP, 0x86DD IPv6."],["ip",14,1,"Version and header length","0x45: version 4, IHL 5 (5 x 4 = 20 bytes)","High 4 bits: IP version 4. Low 4 bits: header length in 4-byte words. 5 words = 20 bytes, so no IP options."],["ip",15,1,"DSCP / ECN","0x00","Differentiated services (priority) and explicit congestion notification. 0 means ordinary best-effort traffic."],["ip",16,2,"Total length","149 bytes","Length of the whole IP packet: 20-byte IP header + 129 bytes of TCP."],["ip",18,2,"Identification","0x4a12 (18962)","A number the sender gives each packet, used to put fragments back together if the packet is ever split."],["ip",20,2,"Flags and fragment offset","0x4000: Don't Fragment","DF (Don't Fragment) is set, so routers must not split this packet. Fragment offset 0: this is the start of the data."],["ip",22,1,"Time to live (TTL)","64","Each router lowers TTL by 1 and drops the packet at 0. 64 is a common starting value on Linux."],["ip",23,1,"Protocol","6 (TCP)","Which transport protocol is inside: 6 = TCP, 17 = UDP, 1 = ICMP."],["ip",24,2,"Header checksum","0xf293 (correct)","One's complement checksum of the 20-byte IP header only. Every router checks it and recomputes it, because TTL changes at every hop."],["ip",26,4,"Source IP","192.168.1.10","The original sender of the packet. It stays the same end to end (unless NAT changes it)."],["ip",30,4,"Destination IP","203.0.113.10","The final destination of the packet."],["tcp",34,2,"Source port","50512","A temporary (ephemeral) port the browser picked for this connection."],["tcp",36,2,"Destination port","80","Port 80 is the web server (HTTP)."],["tcp",38,4,"Sequence number","439041102 (relative 1)","Number of the first data byte in this segment. Wireshark shows it relative to the first sequence number (ISN), so it starts at 0. A SYN uses up one number."],["tcp",42,4,"Acknowledgement number","1584361602 (relative 1)","The next byte this side expects from the other side. Valid only when the ACK flag is set."],["tcp",46,2,"Header length and flags","20 bytes; flags PSH, ACK","High 4 bits: header length in 4-byte words (5 x 4 = 20 bytes). Low bits: flags. PSH + ACK: carries data; PSH asks the receiver to pass it to the application now."],["tcp",48,2,"Window","502 (x 128 = 64256 bytes)","How many more bytes the sender of this segment is ready to receive (flow control). After the handshake it is multiplied by the window scale agreed in the SYN options."],["tcp",50,2,"Checksum","0x72d4 (correct)","Covers a pseudo-header (source and destination IP, protocol 6, TCP length), the TCP header and the data."],["tcp",52,2,"Urgent pointer","0","Used only when the URG flag is set. Almost always 0."],["http",54,16,"Request line","GET / HTTP/1.1","Request line: method GET, path / (the home page), protocol version HTTP/1.1. Each line ends with CR LF (0x0d 0x0a)."],["http",70,19,"Host header","Host: example.com","Required in HTTP/1.1: which website on this server we want. One server can host many sites. Each line ends with CR LF (0x0d 0x0a)."],["http",89,29,"User-Agent header","User-Agent: lab-browser/1.0","Names the client program. Servers use it for statistics or to adjust the page. Each line ends with CR LF (0x0d 0x0a)."],["http",118,19,"Accept header","Accept: text/html","The kinds of content the client can handle. Each line ends with CR LF (0x0d 0x0a)."],["http",137,24,"Connection header","Connection: keep-alive","keep-alive asks for a persistent connection: more requests can reuse this TCP connection. Each line ends with CR LF (0x0d 0x0a)."],["http",161,2,"Blank line","CR LF","An empty line (0x0d 0x0a) ends the headers. Anything after it is the body."]],"pf":{"frame.number":6,"frame.len":163,"eth.dst":"00:00:5e:00:53:01","eth.src":"00:00:5e:00:53:0a","eth.addr":["00:00:5e:00:53:0a","00:00:5e:00:53:01"],"eth.type":2048,"ip.src":"192.168.1.10","ip.dst":"203.0.113.10","ip.addr":["192.168.1.10","203.0.113.10"],"ip.ttl":64,"ip.proto":6,"ip.len":149,"ip.id":18962,"ip.flags.df":1,"tcp.srcport":50512,"tcp.dstport":80,"tcp.port":[50512,80],"tcp.seq":1,"tcp.ack":1,"tcp.len":109,"tcp.flags.syn":0,"tcp.flags.ack":1,"tcp.flags.push":1,"tcp.flags.fin":0,"tcp.flags.reset":0,"tcp.window_size":64256,"http.request":1,"http.request.method":"GET","http.request.uri":"/","http.host":"example.com","http.user_agent":"lab-browser/1.0"},"protos":["frame","eth","ip","tcp","http"]},{"no":7,"t":"0.071820","src":"203.0.113.10","dst":"192.168.1.10","proto":"TCP","len":60,"info":"80 → 50512 [ACK] Seq=1 Ack=110 Win=65536 Len=0","hex":"00005e00530a00005e0053010800450000289f3140003806a5e1cb00710ac0a8010a0050c5505e6f70821a2b3cbb50100400c29e0000000000000000","fields":[["eth",0,6,"Destination MAC","00:00:5e:00:53:0a","Who gets this frame on the local link. It is our own PC, 192.168.1.10."],["eth",6,6,"Source MAC","00:00:5e:00:53:01","The network card that sent the frame on this link. MAC addresses change at every hop; IP addresses do not."],["eth",12,2,"EtherType","0x0800 (IPv4)","Which protocol is inside the frame. 0x0800 means an IPv4 packet; 0x0806 would be ARP, 0x86DD IPv6."],["ip",14,1,"Version and header length","0x45: version 4, IHL 5 (5 x 4 = 20 bytes)","High 4 bits: IP version 4. Low 4 bits: header length in 4-byte words. 5 words = 20 bytes, so no IP options."],["ip",15,1,"DSCP / ECN","0x00","Differentiated services (priority) and explicit congestion notification. 0 means ordinary best-effort traffic."],["ip",16,2,"Total length","40 bytes","Length of the whole IP packet: 20-byte IP header + 20 bytes of TCP."],["ip",18,2,"Identification","0x9f31 (40753)","A number the sender gives each packet, used to put fragments back together if the packet is ever split."],["ip",20,2,"Flags and fragment offset","0x4000: Don't Fragment","DF (Don't Fragment) is set, so routers must not split this packet. Fragment offset 0: this is the start of the data."],["ip",22,1,"Time to live (TTL)","56","Each router lowers TTL by 1 and drops the packet at 0. The server started at 64; it arrives with 56, so it crossed 8 routers."],["ip",23,1,"Protocol","6 (TCP)","Which transport protocol is inside: 6 = TCP, 17 = UDP, 1 = ICMP."],["ip",24,2,"Header checksum","0xa5e1 (correct)","One's complement checksum of the 20-byte IP header only. Every router checks it and recomputes it, because TTL changes at every hop."],["ip",26,4,"Source IP","203.0.113.10","The original sender of the packet. It stays the same end to end (unless NAT changes it)."],["ip",30,4,"Destination IP","192.168.1.10","The final destination of the packet."],["tcp",34,2,"Source port","80","Port 80 is the web server (HTTP)."],["tcp",36,2,"Destination port","50512","The browser's temporary port."],["tcp",38,4,"Sequence number","1584361602 (relative 1)","Number of the first data byte in this segment. Wireshark shows it relative to the first sequence number (ISN), so it starts at 0. A SYN uses up one number."],["tcp",42,4,"Acknowledgement number","439041211 (relative 110)","The next byte this side expects from the other side. Valid only when the ACK flag is set."],["tcp",46,2,"Header length and flags","20 bytes; flags ACK","High 4 bits: header length in 4-byte words (5 x 4 = 20 bytes). Low bits: flags. ACK alone: acknowledges data or completes the handshake."],["tcp",48,2,"Window","1024 (x 64 = 65536 bytes)","How many more bytes the sender of this segment is ready to receive (flow control). After the handshake it is multiplied by the window scale agreed in the SYN options."],["tcp",50,2,"Checksum","0xc29e (correct)","Covers a pseudo-header (source and destination IP, protocol 6, TCP length), the TCP header and the data."],["tcp",52,2,"Urgent pointer","0","Used only when the URG flag is set. Almost always 0."],["pad",54,6,"Ethernet padding","6 zero bytes","Ethernet frames must be at least 64 bytes with the 4-byte FCS, so 60 bytes without it. This frame had only 54, so the sender added zeros. They are not part of the IP packet."]],"pf":{"frame.number":7,"frame.len":60,"eth.dst":"00:00:5e:00:53:0a","eth.src":"00:00:5e:00:53:01","eth.addr":["00:00:5e:00:53:01","00:00:5e:00:53:0a"],"eth.type":2048,"ip.src":"203.0.113.10","ip.dst":"192.168.1.10","ip.addr":["203.0.113.10","192.168.1.10"],"ip.ttl":56,"ip.proto":6,"ip.len":40,"ip.id":40753,"ip.flags.df":1,"tcp.srcport":80,"tcp.dstport":50512,"tcp.port":[80,50512],"tcp.seq":1,"tcp.ack":110,"tcp.len":0,"tcp.flags.syn":0,"tcp.flags.ack":1,"tcp.flags.push":0,"tcp.flags.fin":0,"tcp.flags.reset":0,"tcp.window_size":65536},"protos":["frame","eth","ip","tcp"]},{"no":8,"t":"0.072540","src":"203.0.113.10","dst":"192.168.1.10","proto":"HTTP","len":200,"info":"HTTP/1.1 200 OK  (text/html)","hex":"00005e00530a00005e0053010800450000ba9f3240003806a54ecb00710ac0a8010a0050c5505e6f70821a2b3cbb501804003d290000485454502f312e3120323030204f4b0d0a436f6e74656e742d547970653a20746578742f68746d6c3b20636861727365743d5554462d380d0a436f6e74656e742d4c656e6774683a2036370d0a0d0a3c21646f63747970652068746d6c3e3c7469746c653e4578616d706c653c2f7469746c653e3c703e48656c6c6f2066726f6d20746865207365727665722e3c2f703e0a","fields":[["eth",0,6,"Destination MAC","00:00:5e:00:53:0a","Who gets this frame on the local link. It is our own PC, 192.168.1.10."],["eth",6,6,"Source MAC","00:00:5e:00:53:01","The network card that sent the frame on this link. MAC addresses change at every hop; IP addresses do not."],["eth",12,2,"EtherType","0x0800 (IPv4)","Which protocol is inside the frame. 0x0800 means an IPv4 packet; 0x0806 would be ARP, 0x86DD IPv6."],["ip",14,1,"Version and header length","0x45: version 4, IHL 5 (5 x 4 = 20 bytes)","High 4 bits: IP version 4. Low 4 bits: header length in 4-byte words. 5 words = 20 bytes, so no IP options."],["ip",15,1,"DSCP / ECN","0x00","Differentiated services (priority) and explicit congestion notification. 0 means ordinary best-effort traffic."],["ip",16,2,"Total length","186 bytes","Length of the whole IP packet: 20-byte IP header + 166 bytes of TCP."],["ip",18,2,"Identification","0x9f32 (40754)","A number the sender gives each packet, used to put fragments back together if the packet is ever split."],["ip",20,2,"Flags and fragment offset","0x4000: Don't Fragment","DF (Don't Fragment) is set, so routers must not split this packet. Fragment offset 0: this is the start of the data."],["ip",22,1,"Time to live (TTL)","56","Each router lowers TTL by 1 and drops the packet at 0. The server started at 64; it arrives with 56, so it crossed 8 routers."],["ip",23,1,"Protocol","6 (TCP)","Which transport protocol is inside: 6 = TCP, 17 = UDP, 1 = ICMP."],["ip",24,2,"Header checksum","0xa54e (correct)","One's complement checksum of the 20-byte IP header only. Every router checks it and recomputes it, because TTL changes at every hop."],["ip",26,4,"Source IP","203.0.113.10","The original sender of the packet. It stays the same end to end (unless NAT changes it)."],["ip",30,4,"Destination IP","192.168.1.10","The final destination of the packet."],["tcp",34,2,"Source port","80","Port 80 is the web server (HTTP)."],["tcp",36,2,"Destination port","50512","The browser's temporary port."],["tcp",38,4,"Sequence number","1584361602 (relative 1)","Number of the first data byte in this segment. Wireshark shows it relative to the first sequence number (ISN), so it starts at 0. A SYN uses up one number."],["tcp",42,4,"Acknowledgement number","439041211 (relative 110)","The next byte this side expects from the other side. Valid only when the ACK flag is set."],["tcp",46,2,"Header length and flags","20 bytes; flags PSH, ACK","High 4 bits: header length in 4-byte words (5 x 4 = 20 bytes). Low bits: flags. PSH + ACK: carries data; PSH asks the receiver to pass it to the application now."],["tcp",48,2,"Window","1024 (x 64 = 65536 bytes)","How many more bytes the sender of this segment is ready to receive (flow control). After the handshake it is multiplied by the window scale agreed in the SYN options."],["tcp",50,2,"Checksum","0x3d29 (correct)","Covers a pseudo-header (source and destination IP, protocol 6, TCP length), the TCP header and the data."],["tcp",52,2,"Urgent pointer","0","Used only when the URG flag is set. Almost always 0."],["http",54,17,"Status line","HTTP/1.1 200 OK","Status line: version HTTP/1.1, status code 200, reason OK. 2xx means success. Each line ends with CR LF (0x0d 0x0a)."],["http",71,40,"Content-Type header","Content-Type: text/html; charset=UTF-8","What the body is: an HTML page in UTF-8 text. Each line ends with CR LF (0x0d 0x0a)."],["http",111,20,"Content-Length header","Content-Length: 67","Size of the body in bytes, so the client knows where the response ends. Each line ends with CR LF (0x0d 0x0a)."],["http",131,2,"Blank line","CR LF","An empty line (0x0d 0x0a) ends the headers. Anything after it is the body."],["http",133,67,"Body","67 bytes of HTML","The page itself. Its length matches Content-Length."]],"pf":{"frame.number":8,"frame.len":200,"eth.dst":"00:00:5e:00:53:0a","eth.src":"00:00:5e:00:53:01","eth.addr":["00:00:5e:00:53:01","00:00:5e:00:53:0a"],"eth.type":2048,"ip.src":"203.0.113.10","ip.dst":"192.168.1.10","ip.addr":["203.0.113.10","192.168.1.10"],"ip.ttl":56,"ip.proto":6,"ip.len":186,"ip.id":40754,"ip.flags.df":1,"tcp.srcport":80,"tcp.dstport":50512,"tcp.port":[80,50512],"tcp.seq":1,"tcp.ack":110,"tcp.len":146,"tcp.flags.syn":0,"tcp.flags.ack":1,"tcp.flags.push":1,"tcp.flags.fin":0,"tcp.flags.reset":0,"tcp.window_size":65536,"http.response":1,"http.response.code":200,"http.content_type":"text/html; charset=UTF-8"},"protos":["frame","eth","ip","tcp","http"]},{"no":9,"t":"0.072611","src":"192.168.1.10","dst":"203.0.113.10","proto":"TCP","len":54,"info":"50512 → 80 [ACK] Seq=110 Ack=147 Win=64128 Len=0","hex":"00005e00530100005e00530a0800450000284a1340004006f2ffc0a8010acb00710ac55000501a2b3cbb5e6f7114501001f5c4170000","fields":[["eth",0,6,"Destination MAC","00:00:5e:00:53:01","Who gets this frame on the local link. It is the router (gateway), because the final IP destination is on another network."],["eth",6,6,"Source MAC","00:00:5e:00:53:0a","The network card that sent the frame on this link. MAC addresses change at every hop; IP addresses do not."],["eth",12,2,"EtherType","0x0800 (IPv4)","Which protocol is inside the frame. 0x0800 means an IPv4 packet; 0x0806 would be ARP, 0x86DD IPv6."],["ip",14,1,"Version and header length","0x45: version 4, IHL 5 (5 x 4 = 20 bytes)","High 4 bits: IP version 4. Low 4 bits: header length in 4-byte words. 5 words = 20 bytes, so no IP options."],["ip",15,1,"DSCP / ECN","0x00","Differentiated services (priority) and explicit congestion notification. 0 means ordinary best-effort traffic."],["ip",16,2,"Total length","40 bytes","Length of the whole IP packet: 20-byte IP header + 20 bytes of TCP."],["ip",18,2,"Identification","0x4a13 (18963)","A number the sender gives each packet, used to put fragments back together if the packet is ever split."],["ip",20,2,"Flags and fragment offset","0x4000: Don't Fragment","DF (Don't Fragment) is set, so routers must not split this packet. Fragment offset 0: this is the start of the data."],["ip",22,1,"Time to live (TTL)","64","Each router lowers TTL by 1 and drops the packet at 0. 64 is a common starting value on Linux."],["ip",23,1,"Protocol","6 (TCP)","Which transport protocol is inside: 6 = TCP, 17 = UDP, 1 = ICMP."],["ip",24,2,"Header checksum","0xf2ff (correct)","One's complement checksum of the 20-byte IP header only. Every router checks it and recomputes it, because TTL changes at every hop."],["ip",26,4,"Source IP","192.168.1.10","The original sender of the packet. It stays the same end to end (unless NAT changes it)."],["ip",30,4,"Destination IP","203.0.113.10","The final destination of the packet."],["tcp",34,2,"Source port","50512","A temporary (ephemeral) port the browser picked for this connection."],["tcp",36,2,"Destination port","80","Port 80 is the web server (HTTP)."],["tcp",38,4,"Sequence number","439041211 (relative 110)","Number of the first data byte in this segment. Wireshark shows it relative to the first sequence number (ISN), so it starts at 0. A SYN uses up one number."],["tcp",42,4,"Acknowledgement number","1584361748 (relative 147)","The next byte this side expects from the other side. Valid only when the ACK flag is set."],["tcp",46,2,"Header length and flags","20 bytes; flags ACK","High 4 bits: header length in 4-byte words (5 x 4 = 20 bytes). Low bits: flags. ACK alone: acknowledges data or completes the handshake."],["tcp",48,2,"Window","501 (x 128 = 64128 bytes)","How many more bytes the sender of this segment is ready to receive (flow control). After the handshake it is multiplied by the window scale agreed in the SYN options."],["tcp",50,2,"Checksum","0xc417 (correct)","Covers a pseudo-header (source and destination IP, protocol 6, TCP length), the TCP header and the data."],["tcp",52,2,"Urgent pointer","0","Used only when the URG flag is set. Almost always 0."]],"pf":{"frame.number":9,"frame.len":54,"eth.dst":"00:00:5e:00:53:01","eth.src":"00:00:5e:00:53:0a","eth.addr":["00:00:5e:00:53:0a","00:00:5e:00:53:01"],"eth.type":2048,"ip.src":"192.168.1.10","ip.dst":"203.0.113.10","ip.addr":["192.168.1.10","203.0.113.10"],"ip.ttl":64,"ip.proto":6,"ip.len":40,"ip.id":18963,"ip.flags.df":1,"tcp.srcport":50512,"tcp.dstport":80,"tcp.port":[50512,80],"tcp.seq":110,"tcp.ack":147,"tcp.len":0,"tcp.flags.syn":0,"tcp.flags.ack":1,"tcp.flags.push":0,"tcp.flags.fin":0,"tcp.flags.reset":0,"tcp.window_size":64128},"protos":["frame","eth","ip","tcp"]}];

  const LAYER = { eth: ['w1', 'Ethernet II'], ip: ['w2', 'Internet Protocol v4'], udp: ['w3', 'UDP'], tcp: ['w3', 'TCP'], dns: ['w4', 'DNS'], http: ['w4', 'HTTP'], pad: ['wbase', 'Ethernet padding'] };

  /* ---------- display filters: a small subset of Wireshark's language ---------- */
  const FIELDS = new Set(['frame.number', 'frame.len', 'eth.src', 'eth.dst', 'eth.addr', 'eth.type', 'ip.src', 'ip.dst', 'ip.addr', 'ip.ttl', 'ip.proto', 'ip.len', 'ip.id', 'ip.flags.df',
    'udp.srcport', 'udp.dstport', 'udp.port', 'udp.length', 'tcp.srcport', 'tcp.dstport', 'tcp.port', 'tcp.seq', 'tcp.ack', 'tcp.len', 'tcp.window_size',
    'tcp.flags.syn', 'tcp.flags.ack', 'tcp.flags.push', 'tcp.flags.fin', 'tcp.flags.reset', 'tcp.options.mss_val',
    'dns.qry.name', 'dns.flags.response', 'dns.a', 'dns.id', 'http.request', 'http.response', 'http.request.method', 'http.request.uri', 'http.host', 'http.response.code', 'http.content_type', 'http.user_agent']);
  const PROTOS = new Set(['frame', 'eth', 'ip', 'udp', 'tcp', 'dns', 'http', 'arp', 'icmp', 'ipv6', 'tls']);
  const NUM = new Set(['frame.number', 'frame.len', 'eth.type', 'ip.ttl', 'ip.proto', 'ip.len', 'ip.id', 'ip.flags.df', 'udp.srcport', 'udp.dstport', 'udp.port', 'udp.length',
    'tcp.srcport', 'tcp.dstport', 'tcp.port', 'tcp.seq', 'tcp.ack', 'tcp.len', 'tcp.window_size', 'tcp.flags.syn', 'tcp.flags.ack', 'tcp.flags.push', 'tcp.flags.fin', 'tcp.flags.reset',
    'tcp.options.mss_val', 'dns.flags.response', 'dns.id', 'http.request', 'http.response', 'http.response.code']);
  const IPF = new Set(['ip.src', 'ip.dst', 'ip.addr', 'dns.a']);
  const MACF = new Set(['eth.src', 'eth.dst', 'eth.addr']);
  const OPS = { '==': 'eq', 'eq': 'eq', '!=': 'ne', 'ne': 'ne', '>': 'gt', 'gt': 'gt', '<': 'lt', 'lt': 'lt', '>=': 'ge', 'ge': 'ge', '<=': 'le', 'le': 'le', 'contains': 'contains' };

  const ip2n = s => { const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(s); return m && m.slice(1).every(x => +x < 256) ? m.slice(1).reduce((a, x) => a * 256 + +x, 0) : null; };

  function tokenize(s) {
    const T = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '(' || c === ')') { T.push({ t: c }); i++; continue; }
      const two = s.slice(i, i + 2);
      if (['==', '!=', '>=', '<=', '&&', '||'].includes(two)) { T.push({ t: 'op', v: two }); i += 2; continue; }
      if (c === '>' || c === '<') { T.push({ t: 'op', v: c }); i++; continue; }
      if (c === '!') { T.push({ t: 'not' }); i++; continue; }
      if (c === '"') {
        const j = s.indexOf('"', i + 1);
        if (j < 0) throw new Error('A string is missing its closing quote.');
        T.push({ t: 'str', v: s.slice(i + 1, j) }); i = j + 1; continue;
      }
      const m = /^[A-Za-z0-9_.:\/-]+/.exec(s.slice(i));
      if (!m) throw new Error('"' + c + '" was unexpected in this context.');
      const w = m[0];
      const lw = w.toLowerCase();
      if (lw === 'and') T.push({ t: 'op', v: '&&' });
      else if (lw === 'or') T.push({ t: 'op', v: '||' });
      else if (lw === 'not') T.push({ t: 'not' });
      else if (OPS[lw] && /^[a-z]+$/.test(lw)) T.push({ t: 'op', v: lw });
      else T.push({ t: 'word', v: w });
      i += w.length;
    }
    return T;
  }

  function parse(s) {
    const T = tokenize(s);
    let p = 0;
    const peek = () => T[p];
    const isLogic = (tok, v) => tok && tok.t === 'op' && tok.v === v;
    function orE() { let l = andE(); while (isLogic(peek(), '||')) { p++; l = { k: 'or', l, r: andE() }; } return l; }
    function andE() { let l = notE(); while (isLogic(peek(), '&&')) { p++; l = { k: 'and', l, r: notE() }; } return l; }
    function notE() { if (peek() && peek().t === 'not') { p++; return { k: 'not', e: notE() }; } return prim(); }
    function prim() {
      const tok = peek();
      if (!tok) throw new Error('The filter ends too early.');
      if (tok.t === '(') { p++; const e = orE(); if (!peek() || peek().t !== ')') throw new Error('A closing bracket is missing.'); p++; return e; }
      if (tok.t !== 'word') throw new Error('Expected a field or protocol name.');
      p++;
      const name = tok.v.toLowerCase();
      if (!FIELDS.has(name) && !PROTOS.has(name)) throw new Error('"' + tok.v + '" is neither a field nor a protocol name (in this teaching subset).');
      const o = peek();
      if (o && o.t === 'op' && OPS[o.v]) {
        p++;
        const v = peek();
        if (!v || (v.t !== 'word' && v.t !== 'str')) throw new Error('A value is missing after "' + o.v + '".');
        if (PROTOS.has(name) && !FIELDS.has(name)) throw new Error('"' + name + '" is a protocol; compare a field such as ' + name + '.port instead.');
        p++;
        const op = OPS[o.v], val = v.v;
        if (NUM.has(name)) {
          if (v.t === 'str' || !/^(\d+|0x[0-9a-f]+)$/i.test(val)) throw new Error('"' + val + '" is not a valid number for ' + name + '.');
          if (op === 'contains') throw new Error('"contains" works on text fields, not on the number ' + name + '.');
        } else if (IPF.has(name)) {
          const m = /^(\d+\.\d+\.\d+\.\d+)(\/(\d+))?$/.exec(val);
          if (!m || ip2n(m[1]) === null || (m[3] && +m[3] > 32)) throw new Error('"' + val + '" is not a valid IPv4 address or network.');
          if (op === 'contains') throw new Error('"contains" works on text fields, not on addresses.');
        } else if (MACF.has(name)) {
          if (!/^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(val)) throw new Error('"' + val + '" is not a valid MAC address.');
        }
        return { k: 'cmp', f: name, op, v: val, str: v.t === 'str' };
      }
      return { k: 'has', f: name };
    }
    if (!T.length) return null;
    const e = orE();
    if (p < T.length) throw new Error('"' + (T[p].v || T[p].t) + '" was unexpected here.');
    return e;
  }

  function cmpOne(have, op, want, isStr) {
    if (op === 'contains') return typeof have === 'string' && have.toLowerCase().includes(String(want).toLowerCase());
    let a = have, b = want;
    if (typeof have === 'number') {
      if (isStr) throw new Error('This field is a number; write it without quotes.');
      b = /^0x[0-9a-f]+$/i.test(want) ? parseInt(want, 16) : Number(want);
      if (!Number.isFinite(b)) throw new Error('"' + want + '" is not a number.');
    } else if (ip2n(have) !== null) {
      const cidr = /^(.+)\/(\d+)$/.exec(want);
      const base = ip2n(cidr ? cidr[1] : want);
      if (base === null) throw new Error('"' + want + '" is not a valid IPv4 address.');
      if (cidr) {
        const bits = +cidr[2]; if (bits > 32) throw new Error('Prefix must be 0 to 32.');
        const div = 2 ** (32 - bits);
        a = Math.floor(ip2n(have) / div); b = Math.floor(base / div);
      } else { a = ip2n(have); b = base; }
    } else { a = String(have).toLowerCase().replace(/-/g, ':'); b = String(want).toLowerCase().replace(/-/g, ':'); }
    switch (op) {
      case 'eq': return a === b; case 'ne': return a !== b;
      case 'gt': return a > b; case 'lt': return a < b; case 'ge': return a >= b; case 'le': return a <= b;
    }
    return false;
  }
  function evalE(e, pk) {
    switch (e.k) {
      case 'or': return evalE(e.l, pk) || evalE(e.r, pk);
      case 'and': return evalE(e.l, pk) && evalE(e.r, pk);
      case 'not': return !evalE(e.e, pk);
      case 'has': return PROTOS.has(e.f) && !FIELDS.has(e.f) ? pk.protos.includes(e.f) : pk.pf[e.f] !== undefined;
      case 'cmp': {
        const v = pk.pf[e.f];
        if (v === undefined) return false;
        const vals = Array.isArray(v) ? v : [v];
        if (e.op === 'ne') return !vals.some(x => cmpOne(x, 'eq', e.v, e.str));
        return vals.some(x => cmpOne(x, e.op, e.v, e.str));
      }
    }
    return false;
  }
  function filter(expr) {
    const tree = parse(expr);
    if (!tree) return CAP.map(r => r.no);
    /* check the values once against every packet so that type errors surface even when no packet has the field */
    return CAP.filter(r => evalE(tree, r)).map(r => r.no);
  }

  const core = { CAP, tokenize, parse, filter };
  if (typeof module !== 'undefined') module.exports = core;
  if (typeof document === 'undefined') return;
  window.P316 = core;

  const { svg, $, $$ } = window.Cls;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  /* ---------- scene: ladder diagram ---------- */
  const SV = $('#ladder');
  if (SV) {
    const X = { c: 46, r: 176, s: 314 };
    const MSG = [
      [0, 'c', 'r', 'DNS: A? example.com', 'w4'], [1, 'r', 'c', 'DNS: A 203.0.113.10', 'w4'],
      [2, 'c', 's', 'SYN Seq=0', 'w3'], [3, 's', 'c', 'SYN, ACK Seq=0 Ack=1', 'w3'], [4, 'c', 's', 'ACK Seq=1 Ack=1', 'w3'],
      [5, 'c', 's', 'GET / (109 bytes) Seq=1', 'w4'], [6, 's', 'c', 'ACK Ack=110', 'w3'],
      [7, 's', 'c', '200 OK (146 bytes) Seq=1', 'w4'], [8, 'c', 's', 'ACK Ack=147', 'w3']];
    const STEPS = [
      { n: 0, count: 'Frames so far: <b>0</b>' },
      { n: 1, count: 'Frame 1: <b>DNS query</b>' },
      { n: 2, count: 'Frame 2: <b>DNS answer</b>' },
      { n: 3, count: 'Frame 3: <b>SYN</b>' },
      { n: 3, q: [3, 'Server answers with which flags?'], count: 'Frame 4: <b>?</b>' },
      { n: 4, count: 'Frame 4: <b>SYN, ACK</b>' },
      { n: 5, count: 'Frame 5: <b>ACK</b>, connection open' },
      { n: 6, count: 'Frame 6: <b>HTTP GET</b>' },
      { n: 6, q: [6, 'Ack = ?'], count: 'Frame 7: Ack = <b>?</b>' },
      { n: 8, count: 'Frames 7 and 8: <b>ACK, 200 OK</b>' },
      { n: 9, count: 'Frame 9: <b>ACK</b>. All 9 frames.' }];
    const key = $('#ladder-key');
    const draw = i => {
      const st = STEPS[i] || STEPS[0];
      SV.innerHTML = '';
      [['c', 'PC', '192.168.1.10'], ['r', 'Router (DNS)', '192.168.1.1'], ['s', 'Server', '203.0.113.10']].forEach(([k, t, a]) => {
        svg('text', { class: 'n-small', x: X[k], y: 10, 'text-anchor': 'middle' }, SV).textContent = t;
        svg('text', { class: 'tlab', x: X[k], y: 21, 'text-anchor': 'middle' }, SV).textContent = a;
        svg('line', { class: 'link wb', x1: X[k], y1: 25, x2: X[k], y2: 200, 'stroke-width': 2 }, SV);
      });
      for (let j = 0; j < st.n; j++) {
        const [, a, b, lab, w] = MSG[j];
        const y = 36 + j * 18;
        const cur = j === st.n - 1 && !st.q;
        svg('line', { class: 'link ' + w, x1: X[a], y1: y, x2: X[b], y2: y + 10, 'stroke-width': cur ? 3.4 : 1.8, opacity: cur ? 1 : 0.6 }, SV);
        const tx = svg('text', { class: cur ? 'tval' : 'tlab', x: (X[a] + X[b]) / 2, y: y - 1, 'text-anchor': 'middle' }, SV);
        tx.textContent = lab;
      }
      if (st.q) {
        const y = 36 + st.q[0] * 18;
        svg('line', { class: 'link dead', x1: X.s, y1: y, x2: X.c, y2: y + 10 }, SV);
        svg('text', { class: 'tval', x: 180, y: y - 1, 'text-anchor': 'middle' }, SV).textContent = st.q[1];
      }
      /* encapsulation bar of the newest frame */
      const fr = st.n && !st.q ? CAP[st.n - 1] : null;
      if (fr) {
        const segs = [];
        let last = null;
        fr.fields.forEach(f => {
          const L = f[0] === 'udp' || f[0] === 'tcp' ? 'l4' : f[0] === 'dns' || f[0] === 'http' ? 'app' : f[0];
          if (last && last.L === L) last.len = f[1] + f[2] - last.off; else { last = { L, off: f[1], len: f[2], name: f[0] }; segs.push(last); }
        });
        const sc = 340 / 200;
        segs.forEach(s => {
          const w = LAYER[s.name][0];
          svg('rect', { x: 10 + s.off * sc, y: 214, width: Math.max(s.len * sc, 1), height: 18, rx: 2, style: 'fill:var(--' + w + ');opacity:.85' }, SV);
          if (s.len * sc > 22) svg('text', { class: 'tlab', x: 10 + (s.off + s.len / 2) * sc, y: 244, 'text-anchor': 'middle' }, SV).textContent = s.len + ' B';
        });
        svg('text', { class: 'tlab', x: 10, y: 208 }, SV).textContent = 'Frame ' + fr.no + ': ' + fr.len + ' bytes on the wire';
      }
      $('#ladder-count').innerHTML = st.count;
      key.innerHTML = '<span><i style="--c:var(--w4)"></i>Application (DNS, HTTP)</span><span><i style="--c:var(--w3)"></i>TCP only</span>' +
        (fr ? '<span><i style="--c:var(--w1)"></i>Ethernet</span><span><i style="--c:var(--w2)"></i>IP</span>' + (fr.fields.some(f => f[0] === 'pad') ? '<span><i style="--c:var(--wbase)"></i>Padding</span>' : '') : '') +
        (st.q ? '<span><i class="dash" style="--c:var(--bad)"></i>Your guess first</span>' : '');
    };
    draw(0);
    Path.scrolly($('#ladder-scrolly'), draw);
  }

  /* ---------- the annotated capture ---------- */
  const W = $('#ws');
  let pick = null;
  if (W) {
    let cur = CAP[0], selField = null;
    const list = $('#ws-list'), tree = $('#ws-tree'), hex = $('#ws-hex'), info = $('#ws-info');
    const showList = shown => {
      list.innerHTML = '<thead><tr><th>No.</th><th>Time</th><th>Source</th><th>Destination</th><th>Protocol</th><th>Length</th><th>Info</th></tr></thead><tbody>' +
        CAP.filter(r => !shown || shown.includes(r.no)).map(r => '<tr data-no="' + r.no + '" tabindex="0"' + (r === cur ? ' class="sel"' : '') + '><td>' + r.no + '</td><td>' + r.t + '</td><td>' + r.src + '</td><td>' + r.dst + '</td><td>' + r.proto + '</td><td>' + r.len + '</td><td>' + esc(r.info) + '</td></tr>').join('') + '</tbody>';
      $$('tr[data-no]', list).forEach(tr => {
        const go = () => pick(+tr.dataset.no);
        tr.addEventListener('click', go);
        tr.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      });
    };
    const selectField = idx => {
      selField = idx;
      $$('button.fld', tree).forEach(b => b.classList.toggle('on', +b.dataset.i === idx));
      const f = idx === null ? null : cur.fields[idx];
      $$('span[data-o]', hex).forEach(s => {
        const o = +s.dataset.o;
        s.classList.toggle('on', !!f && o >= f[1] && o < f[1] + f[2]);
      });
      info.innerHTML = f ? '<b>' + esc(f[3]) + '</b> · bytes ' + f[1] + ' to ' + (f[1] + f[2] - 1) + ' (' + f[2] + (f[2] === 1 ? ' byte' : ' bytes') + ')<br><code>' + esc(f[4]) + '</code><br>' + esc(f[5]) : 'Tap a field in the middle pane, or a byte in the bottom pane.';
    };
    const fieldAt = o => cur.fields.findIndex(f => o >= f[1] && o < f[1] + f[2]);
    pick = no => {
      cur = CAP.find(r => r.no === no) || CAP[0];
      $$('tr[data-no]', list).forEach(tr => tr.classList.toggle('sel', +tr.dataset.no === cur.no));
      /* details tree grouped by layer */
      const groups = [];
      cur.fields.forEach((f, i) => { const g = groups[groups.length - 1]; if (g && g.l === f[0]) g.items.push(i); else groups.push({ l: f[0], items: [i] }); });
      const head = l => {
        const F = n => { const f = cur.fields.find(x => x[0] === l && x[3] === n); return f ? f[4] : ''; };
        if (l === 'eth') return 'Ethernet II, Src: ' + F('Source MAC') + ', Dst: ' + F('Destination MAC');
        if (l === 'ip') return 'Internet Protocol Version 4, Src: ' + cur.src + ', Dst: ' + cur.dst;
        if (l === 'udp') return 'User Datagram Protocol, Src Port: ' + F('Source port') + ', Dst Port: ' + F('Destination port');
        if (l === 'tcp') return 'Transmission Control Protocol, Src Port: ' + F('Source port') + ', Dst Port: ' + F('Destination port');
        if (l === 'dns') return 'Domain Name System (' + (/response/.test(cur.info) ? 'response' : 'query') + ')';
        if (l === 'http') return 'Hypertext Transfer Protocol';
        return LAYER[l][1];
      };
      tree.innerHTML = '<div class="lyr" style="--c:var(--wbase)"><b>Frame ' + cur.no + ': ' + cur.len + ' bytes on wire (' + cur.len * 8 + ' bits)</b></div>' +
        groups.map(g => '<div class="lyr" style="--c:var(--' + LAYER[g.l][0] + ')"><b>' + esc(head(g.l)) + '</b>' +
          g.items.map(i => '<button type="button" class="fld" data-i="' + i + '">' + esc(cur.fields[i][3]) + ': ' + esc(cur.fields[i][4]) + '</button>').join('') + '</div>').join('');
      $$('button.fld', tree).forEach(b => b.addEventListener('click', () => selectField(+b.dataset.i)));
      /* hex dump */
      const bytes = cur.hex.match(/../g);
      let h = '';
      for (let row = 0; row < bytes.length; row += 16) {
        h += '<div class="hxr"><span class="off">' + row.toString(16).padStart(4, '0') + '</span>';
        let asc = '';
        for (let k = row; k < Math.min(row + 16, bytes.length); k++) {
          const fi = fieldAt(k);
          const L = fi < 0 ? 'eth' : cur.fields[fi][0];
          h += '<span data-o="' + k + '" class="hx ' + LAYER[L][0] + '">' + bytes[k] + '</span>';
          const c = parseInt(bytes[k], 16);
          asc += c >= 32 && c < 127 ? esc(String.fromCharCode(c)) : '.';
        }
        h += '<span class="asc">' + asc + '</span></div>';
      }
      hex.innerHTML = h;
      $$('span[data-o]', hex).forEach(s => s.addEventListener('click', () => selectField(fieldAt(+s.dataset.o))));
      selectField(null);
    };
    showList(null);
    pick(1);
    W.showList = showList;
  }

  /* ---------- display filter bar ---------- */
  const FB = $('#df-in');
  if (FB) {
    const run = () => {
      const v = FB.value;
      const out = $('#df-out');
      try {
        const shown = filter(v);
        FB.classList.remove('df-bad'); FB.classList.toggle('df-ok', v.trim() !== '');
        out.className = 'msg ok';
        out.textContent = v.trim() === '' ? 'No filter: all 9 frames shown.' : 'Valid filter. Displayed: ' + shown.length + ' of 9 (frames ' + (shown.join(', ') || 'none') + ').';
        if (W) { W.showList(shown); const first = shown[0]; if (first) pick(first); }
        $('#df-list').innerHTML = '<thead><tr><th>No.</th><th>Protocol</th><th>Info</th></tr></thead><tbody>' +
          CAP.filter(r => shown.includes(r.no)).map(r => '<tr><td>' + r.no + '</td><td>' + r.proto + '</td><td>' + esc(r.info) + '</td></tr>').join('') + '</tbody>';
      } catch (e) {
        FB.classList.add('df-bad'); FB.classList.remove('df-ok');
        out.className = 'msg bad';
        out.textContent = 'Invalid filter: ' + e.message;
        $('#df-list').innerHTML = '';
      }
    };
    FB.addEventListener('input', run);
    $$('#df-ex button').forEach(b => b.addEventListener('click', () => { FB.value = b.dataset.f; run(); }));
    run();
  }

  /* ---------- sample capture download (pcap, built in the browser) ---------- */
  const dl = $('#pcap-dl');
  if (dl) {
    dl.addEventListener('click', () => {
      const parts = [];
      const g = new DataView(new ArrayBuffer(24));
      g.setUint32(0, 0xA1B2C3D4, true); g.setUint16(4, 2, true); g.setUint16(6, 4, true);
      g.setInt32(8, 0, true); g.setUint32(12, 0, true); g.setUint32(16, 65535, true); g.setUint32(20, 1, true);
      parts.push(g.buffer);
      CAP.forEach(r => {
        const b = new Uint8Array(r.hex.match(/../g).map(x => parseInt(x, 16)));
        const t = parseFloat(r.t);
        const h = new DataView(new ArrayBuffer(16));
        h.setUint32(0, 1765000000 + Math.floor(t), true); h.setUint32(4, Math.round((t - Math.floor(t)) * 1e6), true);
        h.setUint32(8, b.length, true); h.setUint32(12, b.length, true);
        parts.push(h.buffer, b.buffer);
      });
      const blob = new Blob(parts, { type: 'application/vnd.tcpdump.pcap' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'dcn-3.16-sample.pcap';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      $('#pcap-msg').textContent = 'Saved dcn-3.16-sample.pcap (' + blob.size + ' bytes). Open it with File, Open in Wireshark.';
    });
  }

  /* ---------- copy buttons ---------- */
  $$('[data-copy]').forEach(b => {
    const label = b.textContent;
    b.addEventListener('click', () => {
      const el = document.getElementById(b.dataset.copy);
      const txt = el ? el.textContent : '';
      const done = t => { b.textContent = t; setTimeout(() => { b.textContent = label; }, 1800); };
      const fallback = () => {
        const r = document.createRange(); r.selectNodeContents(el);
        const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        let ok = false;
        try { ok = document.execCommand && document.execCommand('copy'); } catch (e) { ok = false; }
        done(ok ? 'Copied' : 'Selected: press Ctrl+C');
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => done('Copied'), fallback);
      else fallback();
    });
  });
})();
