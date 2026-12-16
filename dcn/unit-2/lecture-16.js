/* L16 Application layer: email scene, web and HTTP scene, FTP scene,
   HTTP inspector, page-load round trip calculator, base64 encoder */
(function () {
  const { svg, $, seg } = window.Cls;
  const keyHTML = list => (list || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const halo = 'paint-order:stroke;stroke:var(--panel);stroke-width:3px';
  const txt = (parent, cls, x, y, t, anchor, style) => {
    const e = svg('text', { class: cls, x, y, 'text-anchor': anchor || 'middle' }, parent);
    if (style) e.setAttribute('style', style);
    e.textContent = t; return e;
  };
  function box(g, x, y, w, h, t, cls, sub) {
    svg('rect', { class: 'box' + (cls ? ' ' + cls : ''), x, y, width: w, height: h, rx: 8 }, g);
    txt(g, 'n-label', x + w / 2, y + (sub ? h / 2 - 2 : h / 2 + 4), t, 'middle', 'font-weight:700');
    if (sub) txt(g, 'n-small', x + w / 2, y + h / 2 + 11, sub);
  }
  function arrow(g, x1, y1, x2, y2, c, label, opts) {
    opts = opts || {};
    svg('line', { class: 'link ' + (c === 'wbase' ? 'wb' : c), x1, y1, x2, y2, style: opts.dash ? 'stroke-dasharray:6 4' : '' }, g);
    const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L;
    const p = [[x2, y2], [x2 - 9 * ux - 4 * uy, y2 - 9 * uy + 4 * ux], [x2 - 9 * ux + 4 * uy, y2 - 9 * uy - 4 * ux]];
    svg('polygon', { class: 'ah ' + c, points: p.map(q => q.join(',')).join(' ') }, g);
    if (label) txt(g, 'mlab', (x1 + x2) / 2 + (opts.dx || 0), (y1 + y2) / 2 - 4 + (opts.dy || 0), label, 'middle', halo);
  }
  /* code panel: lines of [cls, text] */
  function code(g, x, y, lines, lh) {
    lines.forEach(([c, t], i) => txt(g, 'code' + (c ? ' ' + c : ''), x, y + i * (lh || 12), t, 'start', c === 'bad' ? 'fill:var(--bad);font-weight:700' : ''));
  }

  /* ---------- pure helpers (also used by the tests) ---------- */
  function utf8(str) {
    const out = [];
    for (const ch of str) {
      let cp = ch.codePointAt(0);
      if (cp < 0x80) out.push(cp);
      else if (cp < 0x800) out.push(0xC0 | (cp >> 6), 0x80 | (cp & 63));
      else if (cp < 0x10000) out.push(0xE0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
      else out.push(0xF0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
    }
    return out;
  }
  const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 3) {
      const n = bytes.length - i;
      const v = (bytes[i] << 16) | ((n > 1 ? bytes[i + 1] : 0) << 8) | (n > 2 ? bytes[i + 2] : 0);
      s += ALPHA[(v >> 18) & 63] + ALPHA[(v >> 12) & 63] + (n > 1 ? ALPHA[(v >> 6) & 63] : '=') + (n > 2 ? ALPHA[v & 63] : '=');
    }
    return s;
  }
  function rtts(n, k) {
    return { np: 2 * (n + 1), par: 2 + 2 * Math.ceil(n / Math.max(1, k)), p: 2 + n, pp: n > 0 ? 3 : 2 };
  }

  /* ================= Scene 1: email ================= */
  const SV1 = $('#mail');
  const dyn1 = svg('g', {}, SV1);
  const BX = [6, 96, 186, 276], BW = 78, cxm = i => BX[i] + BW / 2;
  function mailBase(g, st) {
    const T = [['Ravi\'s phone', 'user agent'], ['Ravi\'s server', 'MTA · queue'], ['Meera\'s server', 'MTA · mailbox'], ['Meera\'s phone', st.web ? 'browser' : 'user agent']];
    T.forEach(([t, s], i) => box(g, BX[i], 8, BW, 44, t, (st.hi || []).includes(i) ? 'on' : '', s));
    const A = st.arr || [];
    if (A.includes(1)) arrow(g, cxm(0), 70, cxm(1) - 4, 70, 'w1', 'SMTP 587');
    if (A.includes(2)) arrow(g, cxm(1), 70, cxm(2) - 4, 70, 'w1', 'SMTP 25');
    if (A.includes(3)) arrow(g, cxm(2), 70, cxm(3) - 4, 70, st.a3c || 'w2', st.a3 || 'POP3 / IMAP', { dash: st.a3d });
    if (A.length) svg('line', { class: 'link wb', x1: 6, y1: 82, x2: 354, y2: 82, style: 'stroke-width:1;opacity:.5' }, g);
  }
  const DIALOG = [
    ['c2', 'S: 220 mail.meera.example.com ready'], ['c1', 'C: EHLO mail.example.net'], ['c2', 'S: 250 OK'],
    ['c1', 'C: MAIL FROM:<ravi@example.net>'], ['c2', 'S: 250 OK'], ['c1', 'C: RCPT TO:<meera@meera.example.com>'],
    ['c2', 'S: 250 OK'], ['c1', 'C: DATA'], ['c2', 'S: 354 Start mail input'], ['c1', 'C: (header, blank line, body)'],
    ['c1', 'C: .'], ['c2', 'S: 250 OK, queued'], ['c1', 'C: QUIT'], ['c2', 'S: 221 closing']];
  const MKEY = [['w1', 'Blue: SMTP push'], ['w2', 'Orange: pull by the reader']];
  const S1 = [
    { hi: [2], panel: g => { txt(g, 'note', 180, 110, 'Phones may be off. The mail server is always on.'); txt(g, 'note', 180, 128, 'Meera\'s mailbox lives on her mail server.'); txt(g, 'note b', 180, 160, 'User agents: Ravi\'s and Meera\'s phones'); txt(g, 'note b', 180, 178, 'Message transfer agents: the two servers'); },
      key: [['signal', 'Blue box: where the mailbox is']], count: '<b>4</b> boxes' },
    { hi: [0], arr: [1], panel: g => { txt(g, 'note b', 180, 110, 'User agent jobs'); ['Compose and attach', 'Read, reply, forward', 'Keep folders and an address book', 'Hand the mail to the server (SMTP)'].forEach((t, i) => txt(g, 'note', 180, 130 + i * 18, t)); },
      key: [MKEY[0]], count: 'Hop 1: <b>SMTP</b>' },
    { hi: [1], arr: [1, 2], panel: g => {
        txt(g, 'note b', 180, 108, 'Queue, then find the next server');
        code(g, 20, 132, [['', 'DNS query: MX record of meera.example.com'], ['c3', 'answer:   mail.meera.example.com'], ['', 'TCP connect to mail.meera.example.com:25'], ['dim', 'if it is down: keep in the queue, retry later']], 16);
      }, key: [MKEY[0], ['w3', 'Purple: DNS answer']], count: 'Hop 2: <b>SMTP</b>, port 25' },
    { arr: [1, 2], panel: g => code(g, 14, 100, DIALOG, 11.4), key: [['w1', 'Blue: client command'], ['w2', 'Orange: server reply code']], count: 'SMTP <b>dialogue</b>' },
    { hi: [3], arr: [1, 2, 3], a3: 'SMTP ?', a3c: 'wbase', a3d: 1, panel: g => { txt(g, 'note', 180, 120, 'The mail is in Meera\'s mailbox.'); txt(g, 'note b', 180, 140, 'How does her phone get it?'); },
      key: [MKEY[0], ['wbase', 'Grey dashed: the hop in question', 1]], count: 'Hop 3: <b>?</b>' },
    { hi: [3], arr: [1, 2, 3], panel: g => {
        txt(g, 'n-label', 90, 104, 'POP3 · port 110', 'middle', 'font-weight:700;fill:var(--w2)');
        txt(g, 'n-label', 270, 104, 'IMAP · port 143', 'middle', 'font-weight:700;fill:var(--w2)');
        ['Downloads mail', 'Usually deletes it', 'Read offline', 'Best for one device'].forEach((t, i) => txt(g, 'note', 90, 124 + i * 17, t));
        ['Mail stays on server', 'Folders and search', 'Fetch headers first', 'Phone and laptop'].forEach((t, i) => txt(g, 'note', 270, 124 + i * 17, t));
        svg('line', { class: 'link wb', x1: 180, y1: 96, x2: 180, y2: 190, style: 'stroke-width:1' }, g);
        txt(g, 'note b', 180, 220, 'SMTP pushes; POP3 and IMAP pull.');
      }, key: MKEY, count: 'Hop 3: <b>pull</b>' },
    { arr: [1, 2, 3], panel: g => {
        code(g, 18, 102, [['c3', 'Envelope (for servers):'], ['c3', '  MAIL FROM:<ravi@example.net>'], ['c3', '  RCPT TO:<meera@meera.example.com>'],
          ['c1', 'Header (for people):'], ['c1', '  From: Ravi <ravi@example.net>'], ['c1', '  To: meera@meera.example.com'], ['c1', '  Subject: Order: 2 silk sarees'], ['c1', '  Date: Mon, 14 Dec 2026 09:12:00 +0530'],
          ['dim', '(blank line)'], ['', 'Body: Please send two sarees, colour as in the photo.']], 13.4);
      }, key: [['w3', 'Purple: envelope'], ['w1', 'Blue: header lines']], count: 'Envelope, header, <b>body</b>' },
    { arr: [1, 2, 3], panel: g => {
        code(g, 18, 100, [['c1', 'MIME-Version: 1.0'], ['c1', 'Content-Type: multipart/mixed; boundary="b1"'], ['dim', '--b1'], ['c1', 'Content-Type: text/plain; charset=UTF-8'],
          ['', 'Please send two sarees, colour as in the photo.'], ['dim', '--b1'], ['c1', 'Content-Type: image/jpeg'], ['c1', 'Content-Transfer-Encoding: base64'],
          ['c3', '/9j/4AAQSkZJRgABAQ ...'], ['dim', '--b1--']], 14);
      }, key: [['w1', 'Blue: MIME headers'], ['w3', 'Purple: the photo, base64 encoded']], count: '<b>MIME</b> parts' },
    { arr: [1, 2, 3], panel: g => bars(g, [['Photo', 3, 'w1', '3 MB'], ['On the wire', null, 'wbase', '?']]), key: [['w1', 'Blue: original photo']], count: 'base64 size: <b>?</b>' },
    { arr: [1, 2, 3], panel: g => {
        code(g, 18, 98, [['', 'text:  M        e        e'], ['', 'byte:  77       101      101'], ['c1', 'bits:  01001101 01100101 01100101'], ['c2', '6-bit: 010011 010110 010101 100101'], ['c2', 'value: 19     22     21     37'], ['c3', 'char:  T      W      V      l']], 13.5);
        bars(g, [['Photo', 3, 'w1', '3 MB'], ['base64', 4, 'w3', '4 MB (+33%)']], 186);
      }, key: [['w1', 'Blue: 8-bit bytes'], ['w2', 'Orange: 6-bit groups'], ['w3', 'Purple: base64 characters']], count: '3 bytes → <b>4</b> chars' },
    { hi: [3], arr: [1, 2, 3], web: 1, a3: 'HTTP (web mail)', a3c: 'w3', panel: g => { txt(g, 'note', 180, 120, 'Browser to mail server: HTTP or HTTPS.'); txt(g, 'note', 180, 140, 'Server to server: still SMTP.'); },
      key: [MKEY[0], ['w3', 'Purple: HTTP from a browser']], count: '<b>Web</b> mail' }
  ];
  function bars(g, list, y0) {
    y0 = y0 || 110;
    list.forEach(([t, v, c, lab], i) => {
      const y = y0 + i * 30;
      txt(g, 'n-label', 14, y + 13, t, 'start');
      if (v) svg('rect', { x: 100, y, width: v * 40, height: 18, rx: 4, style: 'fill:var(--panel-2);stroke:var(--' + c + ');stroke-width:2' }, g);
      txt(g, 'n-small', v ? 106 + v * 40 : 104, y + 13, lab, 'start');
    });
  }
  Path.scrolly($('#mail-scrolly'), i => {
    const s = S1[i] || S1[0];
    clear(dyn1); mailBase(dyn1, s); if (s.panel) s.panel(dyn1);
    $('#mail-key').innerHTML = keyHTML(s.key);
    $('#mail-count').innerHTML = s.count;
  });

  /* ================= Scene 2: the web and HTTP ================= */
  const SV2 = $('#web');
  const dyn2 = svg('g', {}, SV2);
  const xC = 70, xS = 290;
  function tl(g, L, R) {
    svg('line', { class: 'link wb', x1: xC, y1: 24, x2: xC, y2: 252 }, g);
    svg('line', { class: 'link wb', x1: xS, y1: 24, x2: xS, y2: 252 }, g);
    txt(g, 'n-label', xC, 16, L || 'Browser', 'middle', 'font-weight:700');
    txt(g, 'n-label', xS, 16, R || 'Web server', 'middle', 'font-weight:700');
  }
  const msg = (g, f, y, t, c) => arrow(g, f === 'C' ? xC : xS, y, f === 'C' ? xS - 2 : xC + 2, y + 13, c || (f === 'C' ? 'w1' : 'w2'), t);
  const rtt = (g, y1, y2, t) => { svg('line', { class: 'link wb', x1: 30, y1, x2: 30, y2, style: 'stroke-width:1.5' }, g); txt(g, 'side', 26, (y1 + y2) / 2 + 3, t, 'end'); };
  const REQ = [['c1', 'GET /sarees/silk.html HTTP/1.1'], ['', 'Host: meera.example.com'], ['', 'User-Agent: Mozilla/5.0'], ['', 'Accept: text/html'], ['', 'Accept-Language: en-IN'], ['dim', '(blank line)']];
  const RES = [['c2', 'HTTP/1.1 200 OK'], ['', 'Date: Mon, 14 Dec 2026 09:20:00 GMT'], ['', 'Content-Type: text/html; charset=UTF-8'], ['', 'Content-Length: 5120'], ['', 'Last-Modified: Fri, 11 Dec 2026 18:00:00 GMT'], ['dim', '(blank line)'], ['', '<html> ... the sarees page ... </html>']];
  const WK = [['w1', 'Blue: from the browser'], ['w2', 'Orange: from the server']];
  const S2 = [
    { f: g => {
        box(g, 10, 80, 110, 90, 'Browser', 'on', 'Priya\'s phone');
        box(g, 236, 30, 116, 60, 'Web server', '', 'meera.example.com');
        box(g, 236, 160, 116, 60, 'Image server', '', 'img.example.net');
        arrow(g, 120, 110, 236, 66, 'w1', 'page (HTML)');
        arrow(g, 120, 140, 236, 186, 'w1', 'images');
        txt(g, 'note', 180, 248, 'One page = base HTML + objects, maybe from several servers');
      }, key: [['w1', 'Blue: browser requests']], count: '<b>Client-server</b>, linked pages' },
    { f: g => {
        svg('rect', { class: 'box', x: 20, y: 24, width: 320, height: 200, rx: 12 }, g);
        txt(g, 'n-label', 180, 44, 'Browser', 'middle', 'font-weight:700');
        box(g, 40, 60, 280, 36, 'Controller', 'on', 'keyboard, mouse, tabs');
        box(g, 40, 116, 130, 90, 'Client protocols', 'st', 'HTTP, FTP, ...');
        box(g, 190, 116, 130, 90, 'Interpreters', 'st', 'HTML, JavaScript');
        svg('line', { class: 'link w1', x1: 105, y1: 96, x2: 105, y2: 116 }, g);
        svg('line', { class: 'link w1', x1: 255, y1: 96, x2: 255, y2: 116 }, g);
        txt(g, 'note', 180, 246, 'Fetch with a protocol, show with an interpreter');
      }, key: [['signal', 'Blue: the controller'], ['story', 'Orange outline: its helpers']], count: 'Inside the <b>browser</b>' },
    { f: g => {
        const P = [['http://', 'protocol', 'w1'], ['meera.example.com', 'host', 'w2'], [':8080', 'port', 'w3'], ['/sarees/silk.html', 'path', 'wbase']];
        let x = 12;
        P.forEach(([t, lab, c]) => {
          const w = t.length * 7.3;
          txt(g, 'code', x, 110, t, 'start', 'font-size:12px;font-weight:700;fill:var(--' + c + ')');
          svg('line', { class: 'link ' + (c === 'wbase' ? 'wb' : c), x1: x, y1: 120, x2: x + w, y2: 120 }, g);
          txt(g, 'n-small', x + w / 2, 138, lab, 'middle', 'fill:var(--' + c + ');font-weight:700');
          x += w;
        });
        txt(g, 'note', 180, 180, 'No port given: HTTP uses 80, HTTPS uses 443.');
        txt(g, 'note', 180, 200, 'DNS turns the host into an IP address.');
      }, key: [['w1', 'Blue: protocol'], ['w2', 'Orange: host'], ['w3', 'Purple: port'], ['wbase', 'Grey: path']], count: 'The <b>URL</b>' },
    { f: g => {
        [['Static', 'fixed file', 'About page'], ['Dynamic', 'built per request', 'Order status'], ['Active', 'runs in browser', 'Size chart (JS)']].forEach(([t, s, e], i) => {
          box(g, 10 + i * 118, 60, 104, 70, t, i === 0 ? '' : (i === 1 ? 'on' : 'st'), s);
          txt(g, 'note', 62 + i * 118, 160, e);
        });
        txt(g, 'note', 180, 210, 'Dynamic: server runs a program. Active: browser runs it.');
      }, key: [['signal', 'Blue: made by the server'], ['story', 'Orange: run by the browser']], count: '<b>3</b> kinds of document' },
    { f: g => { txt(g, 'n-label', 14, 30, 'Request from Priya\'s browser', 'start', 'font-weight:700'); code(g, 14, 56, REQ, 17); txt(g, 'note', 180, 176, 'Request line, then header lines, then a blank line.'); txt(g, 'note', 180, 194, 'A POST would add a body after the blank line.'); },
      key: [['w1', 'Blue: request line (method, path, version)']], count: 'HTTP <b>request</b>' },
    { f: g => { txt(g, 'n-label', 14, 30, 'Response from the server', 'start', 'font-weight:700'); code(g, 14, 56, RES, 17); txt(g, 'note', 180, 196, 'Status line, headers, blank line, body.'); },
      key: [['w2', 'Orange: status line (version, code, phrase)']], count: 'HTTP <b>response</b>' },
    { f: g => { tl(g); msg(g, 'C', 34, 'SYN'); msg(g, 'S', 52, 'SYN + ACK'); msg(g, 'C', 72, 'GET page'); msg(g, 'S', 90, '200 OK + page'); txt(g, 'note b', 180, 150, 'Then 10 images. How many RTT in all?'); },
      key: WK, count: 'Round trips: <b>?</b>' },
    { f: g => {
        tl(g);
        msg(g, 'C', 30, 'SYN'); msg(g, 'S', 46, 'SYN + ACK'); msg(g, 'C', 64, 'GET page'); msg(g, 'S', 80, '200 OK');
        rtt(g, 30, 59, 'RTT 1'); rtt(g, 64, 93, 'RTT 2');
        txt(g, 'side', 180, 106, 'connection closed', 'middle');
        msg(g, 'C', 116, 'SYN'); msg(g, 'S', 132, 'SYN + ACK'); msg(g, 'C', 150, 'GET image 1'); msg(g, 'S', 166, '200 OK');
        rtt(g, 116, 145, 'RTT 3'); rtt(g, 150, 179, 'RTT 4');
        txt(g, 'note', 180, 208, '... 9 more images, 2 RTT each');
        txt(g, 'note b', 180, 230, '11 objects × 2 RTT = 22 RTT');
      }, key: WK, count: 'Non-persistent: <b>22 RTT</b>' },
    { f: g => {
        tl(g);
        msg(g, 'C', 28, 'SYN'); msg(g, 'S', 44, 'SYN + ACK'); msg(g, 'C', 62, 'GET page'); msg(g, 'S', 78, '200 OK');
        msg(g, 'C', 96, 'GET image 1'); msg(g, 'S', 112, '200 OK');
        rtt(g, 28, 57, '1'); rtt(g, 62, 91, '2'); rtt(g, 96, 125, '3');
        txt(g, 'note', 180, 146, '... one RTT per image: 2 + 10 = 12 RTT');
        txt(g, 'note b', 180, 170, 'Pipelined: send all 10 GETs at once');
        [0, 1, 2].forEach(k => arrow(g, xC, 182 + k * 6, xS - 2, 196 + k * 6, 'w1'));
        [0, 1, 2].forEach(k => arrow(g, xS, 210 + k * 6, xC + 2, 224 + k * 6, 'w2'));
        txt(g, 'note b', 180, 252, '2 + 1 = 3 RTT', 'middle', halo);
      }, key: WK, count: 'Persistent <b>12</b>, pipelined <b>3</b>' },
    { f: g => {
        tl(g, 'Priya\'s browser', 'Shop server');
        msg(g, 'C', 34, 'GET /cart');
        msg(g, 'S', 58, 'Set-Cookie: cart=8051');
        txt(g, 'side on', xC - 4, 98, 'stores cart=8051', 'end');
        txt(g, 'side', 180, 120, 'a week later', 'middle');
        msg(g, 'C', 136, 'GET /cart  Cookie: cart=8051');
        txt(g, 'side on', xS + 4, 176, 'looks up 8051', 'start');
        msg(g, 'S', 186, '200 OK: your dupatta is still here');
      }, key: WK, count: '<b>Cookies</b> add state' },
    { f: g => {
        box(g, 6, 40, 80, 44, 'Browser');
        box(g, 140, 40, 80, 44, 'Proxy', 'on', 'web cache');
        box(g, 274, 40, 80, 44, 'Server');
        arrow(g, 86, 56, 140, 56, 'w1', 'GET');
        arrow(g, 220, 56, 274, 56, 'w1', '');
        arrow(g, 274, 72, 220, 72, 'w2', '');
        arrow(g, 140, 72, 86, 72, 'w2', 'copy');
        code(g, 14, 122, [['c1', 'GET /sarees/silk.html HTTP/1.1'], ['c1', 'If-Modified-Since: Fri, 11 Dec 2026 18:00:00 GMT'], ['dim', ' '], ['c2', 'HTTP/1.1 304 Not Modified'], ['dim', '(no body: the proxy\'s copy is still good)']], 16);
      }, key: [['w1', 'Blue: conditional GET'], ['w2', 'Orange: 304 reply']], count: '<b>304</b> Not Modified' }
  ];
  Path.scrolly($('#web-scrolly'), i => {
    const s = S2[i] || S2[0];
    clear(dyn2); s.f(dyn2);
    $('#web-key').innerHTML = keyHTML(s.key);
    $('#web-count').innerHTML = s.count;
  });

  /* ================= Scene 3: FTP ================= */
  const SV3 = $('#ftp');
  const dyn3 = svg('g', {}, SV3);
  function ftpBase(g, st) {
    box(g, 6, 20, 100, 120, 'Arjun\'s PC', st.nat ? 'st' : '', st.nat ? 'behind NAT' : 'FTP client');
    box(g, 254, 20, 100, 120, 'Shop server', '', 'FTP server');
    if (st.ctl) {
      svg('line', { class: 'link w1', x1: 106, y1: 48, x2: 254, y2: 48, style: 'stroke-width:4' }, g);
      txt(g, 'mlab', 180, 42, 'control · port 21', 'middle', halo);
    }
    (st.data || []).forEach((d, k) => {
      const y = 92 + k * 9;
      if (d === 'in') arrow(g, 106, y, 252, y, 'w2', k === 0 ? (st.dlab || '') : '');
      else arrow(g, 254, y, 108, y, 'w2', k === 0 ? (st.dlab || '') : '');
    });
  }
  const FK = [['w1', 'Blue: control connection'], ['w2', 'Orange: data connection']];
  const S3 = [
    { ctl: 1, data: ['in'], dlab: 'data (a file)', code: [['c1', 'Control: commands and replies, whole session'], ['c2', 'Data: one file or listing, then closed']], key: FK, count: '<b>2</b> connections' },
    { ctl: 1, code: [['c1', 'C: USER arjun'], ['c2', 'S: 331 Password required'], ['c1', 'C: PASS ********'], ['c2', 'S: 230 Logged in']], key: [FK[0], ['w1', 'Blue text: client command'], ['w2', 'Orange text: server reply']], count: 'Control: <b>port 21</b>' },
    { ctl: 1, code: [['c1', 'LIST   list the folder'], ['c1', 'RETR   download a file'], ['c1', 'STOR   upload a file'], ['c1', 'CWD    change folder'], ['c1', 'PORT / PASV   set up data'], ['c1', 'QUIT   end the session']], key: [FK[0]], count: '<b>Commands</b>' },
    { ctl: 1, data: ['out'], dlab: 'port 20 → port 50000', code: [['c1', 'C: PORT 192,168,1,5,195,80   (195×256+80 = 50000)'], ['c2', 'S: 200 OK'], ['c1', 'C: STOR catalogue.pdf'], ['c2', 'S: 150 Opening data connection'], ['dim', '   ... file flows on the data connection ...'], ['c2', 'S: 226 Transfer complete (data closed)']], key: FK, count: 'Active mode: <b>server</b> connects' },
    { ctl: 1, data: ['out', 'out', 'out', 'out', 'out'], dlab: '? data connections', code: [['', '5 files uploaded in one session'], ['', 'How many of each kind?']], key: FK, count: '5 files: <b>?</b>' },
    { ctl: 1, nat: 1, data: ['in'], dlab: 'client → port 10000', code: [['c1', 'C: PASV'], ['c2', 'S: 227 Entering Passive Mode (203,0,113,5,39,16)'], ['dim', '   port = 39×256 + 16 = 10000'], ['c1', 'C: STOR catalogue.pdf  (client opens the data connection)']], key: [FK[0], FK[1], ['story', 'Orange box: home router blocks incoming']], count: '<b>Passive</b> mode' },
    { ctl: 1, code: [['c1', 'C: USER arjun'], ['bad', 'C: PASS saree@123'], ['', 'Anyone capturing packets can read this line.'], ['', 'Use SFTP (over SSH) or FTPS (over TLS).']], key: [FK[0], ['bad', 'Red: password in plain text']], count: 'Plain text: <b>danger</b>' }
  ];
  Path.scrolly($('#ftp-scrolly'), i => {
    const s = S3[i] || S3[0];
    clear(dyn3); ftpBase(dyn3, s);
    if (s.data && s.data.length === 5) txt(dyn3, 'note b', 180, 152, '1 control and 5 data connections?', 'middle', 'fill:var(--muted)');
    code(dyn3, 10, 172, s.code || [], 14);
    $('#ftp-key').innerHTML = keyHTML(s.key);
    $('#ftp-count').innerHTML = s.count;
  });

  /* ================= Lab A: HTTP inspector ================= */
  const INSP = {
    req: [
      ['GET /sarees/silk.html HTTP/1.1', 'Request line: method GET (fetch), the path on the server, and the HTTP version.'],
      ['Host: meera.example.com', 'Host header: required in HTTP/1.1. It lets one server (one IP address) host many websites.'],
      ['User-Agent: Mozilla/5.0 (Android)', 'Which browser is asking. Servers may send a mobile layout.'],
      ['Accept: text/html,image/webp', 'Formats the browser can show.'],
      ['Accept-Language: en-IN, hi', 'Preferred languages: Indian English, then Hindi.'],
      ['Cookie: cart=8051', 'The cookie the shop set earlier. This is how a stateless protocol remembers Priya\'s cart.'],
      ['', 'Blank line: marks the end of the headers. A GET has no body.']
    ],
    res: [
      ['HTTP/1.1 200 OK', 'Status line: version, status code 200 and phrase OK. 2xx means success.'],
      ['Date: Mon, 14 Dec 2026 09:20:00 GMT', 'When the response was made.'],
      ['Server: nginx', 'The web server software.'],
      ['Content-Type: text/html; charset=UTF-8', 'What the body is, so the browser picks the right interpreter (HTML here).'],
      ['Content-Length: 5120', 'Body size in bytes. On a persistent connection this tells the browser where this response ends.'],
      ['Last-Modified: Fri, 11 Dec 2026 18:00:00 GMT', 'When the page last changed. A cache uses it for a later conditional GET.'],
      ['Connection: keep-alive', 'Keep the TCP connection open for more requests (persistent connection).'],
      ['', 'Blank line: end of headers.'],
      ['<html> ... </html>', 'Body: the page itself. Images in it will be fetched by more requests.']
    ],
    cond: [
      ['GET /sarees/silk.html HTTP/1.1', 'The proxy asks for the page again.'],
      ['Host: meera.example.com', 'The same website as before.'],
      ['If-Modified-Since: Fri, 11 Dec 2026 18:00:00 GMT', 'Conditional GET: send the page only if it changed after this time.'],
      ['', 'Blank line: end of request headers.'],
      ['HTTP/1.1 304 Not Modified', 'Reply: 304 means the cached copy is still current. 3xx is the redirection class.'],
      ['Date: Mon, 14 Dec 2026 09:40:00 GMT', 'When the server answered.'],
      ['', 'No body follows: the proxy serves its own copy, saving the download.']
    ]
  };
  let insMode = 'req';
  function drawInsp(v) {
    insMode = v;
    const host = $('#insp-lines');
    host.innerHTML = '';
    INSP[v].forEach(([t, e], i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-pressed', 'false');
      b.textContent = t || '(blank line)';
      if (!t) b.className = 'blank';
      b.addEventListener('click', () => {
        host.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', 'false'));
        b.setAttribute('aria-pressed', 'true');
        $('#insp-exp').textContent = e;
      });
      host.appendChild(b);
    });
    $('#insp-exp').textContent = 'Tap a line above.';
  }
  seg($('#insp-pick'), drawInsp)('req');

  /* ================= Lab B: page-load round trips ================= */
  function rtLab() {
    const n = +$('#rt-n').value, R = +$('#rt-r').value, k = +$('#rt-k').value;
    $('#rt-nv').textContent = n; $('#rt-rv').textContent = R; $('#rt-kv').textContent = k;
    const r = rtts(n, k), max = r.np;
    [['np', 'np'], ['par', 'par'], ['p', 'p'], ['pp', 'pp']].forEach(([id, key]) => {
      $('#rb-' + id).style.width = (100 * r[key] / max) + '%';
      $('#rv-' + id).textContent = r[key] + ' RTT';
    });
    $('#rt-insight').innerHTML = (n + 1) + (n ? ' objects' : ' object') + '. Non-persistent: 2 × ' + (n + 1) + ' = <b>' + r.np + ' RTT</b> (' + (r.np * R) + ' ms). ' +
      k + ' parallel non-persistent connections: 2 + 2 × ' + Math.ceil(n / k) + ' = <b>' + r.par + ' RTT</b> (' + (r.par * R) + ' ms). ' +
      'Persistent: 2 + ' + n + ' = <b>' + r.p + ' RTT</b> (' + (r.p * R) + ' ms). Pipelined: <b>' + r.pp + ' RTT</b> (' + (r.pp * R) + ' ms).';
  }
  ['#rt-n', '#rt-r', '#rt-k'].forEach(id => $(id).addEventListener('input', rtLab));
  rtLab();

  /* ================= Lab C: base64 ================= */
  const bin = (v, w) => v.toString(2).padStart(w, '0');
  function b64Lab() {
    const s = $('#b64-in').value;
    const by = utf8(s), out = b64(by);
    $('#b64-out').textContent = out || '(type some text)';
    $('#b64-nin').textContent = by.length;
    $('#b64-nout').textContent = out.length;
    $('#b64-grow').textContent = by.length ? Math.round(100 * (out.length - by.length) / by.length) + '%' : 'none';
    const first = by.slice(0, 3);
    if (!first.length) { $('#b64-bits').innerHTML = ''; $('#b64-insight').textContent = ''; return; }
    const v = (first[0] << 16) | ((first[1] || 0) << 8) | (first[2] || 0);
    const nOut = first.length + 1;
    const groups = [0, 1, 2, 3].map(j => (v >> (18 - 6 * j)) & 63);
    $('#b64-bits').innerHTML = '<table><tr><th>Bytes</th>' + first.map(b => '<td>' + b + '</td>').join('') + '</tr>' +
      '<tr><th>Bits</th>' + first.map(b => '<td class="g1">' + bin(b, 8) + '</td>').join('') + '</tr></table>' +
      '<table style="margin-top:6px"><tr><th>6-bit groups</th>' + groups.map((g, j) => '<td class="' + (j < nOut ? 'g2' : 'pad') + '">' + (j < nOut ? bin(g, 6) : 'pad') + '</td>').join('') + '</tr>' +
      '<tr><th>Value</th>' + groups.map((g, j) => '<td>' + (j < nOut ? g : '') + '</td>').join('') + '</tr>' +
      '<tr><th>Character</th>' + groups.map((g, j) => '<td><b>' + (j < nOut ? ALPHA[g] : '=') + '</b></td>').join('') + '</tr></table>';
    $('#b64-insight').innerHTML = 'Every 3 bytes become 4 characters, so long inputs grow by about 33%. ' +
      (by.length > s.length ? 'Your text has non-ASCII letters: each one takes 2 to 4 bytes in UTF-8 before encoding. ' : '') +
      (by.length % 3 ? 'The last group is short, so <b>' + (3 - by.length % 3) + '</b> "=" padding character' + (by.length % 3 === 1 ? 's are' : ' is') + ' added.' : 'The length is a multiple of 3, so no padding is needed.') +
      '';
  }
  $('#b64-in').addEventListener('input', b64Lab);
  b64Lab();

  window.L16 = { b64, utf8, rtts };
})();
