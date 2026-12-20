/* Practical 2.8: deploying a simple NLP application with Gradio.
   Model part (no DOM): softmax over two logits, the threshold rule of the notebook's decide(),
   five example reviews with illustrative logits and what a person would say, who can open the app
   (the same sentences as the notebook's who_can_open), and the latency summary of Task 8.
   The verifier calls window.P28. */
(function () {
  'use strict';

  /* =================== the model =================== */
  function softmax(z) {
    const m = Math.max.apply(null, z);
    const e = z.map(v => Math.exp(v - m));
    const s = e.reduce((a, b) => a + b, 0);
    return e.map(v => v / s);
  }
  const ADVICE = {
    complaint: 'Complaint: reply within one working day',
    happy: 'Happy customer: say thank you',
    unsure: 'Not sure: a person should read it'
  };
  /* the notebook's decide(): NEGATIVE first, then POSITIVE, else a person reads it */
  function decide(neg, pos, th) {
    if (neg >= th - 1e-12) return 'complaint';
    if (pos >= th - 1e-12) return 'happy';
    return 'unsure';
  }
  /* compare the app's decision with what a person would say: ok, bad, or '' (sent to a person) */
  function judge(decision, human) {
    if (!human) return '';
    if (decision === human) return 'ok';
    if (decision === 'unsure') return '';
    return 'bad';
  }
  /* illustrative logits [NEGATIVE, POSITIVE], written for this page (not from a run) */
  const REVIEWS = [
    { id: 'happy', text: 'Beautiful Banarasi saree, colour exactly as shown.', z: [-2.3, 2.6], human: 'happy' },
    { id: 'faded', text: 'Colour faded after one wash. Very disappointed.', z: [2.9, -2.4], human: 'complaint' },
    { id: 'mixed', text: 'Delivery was late but the dupatta is lovely.', z: [0.3, 0.1], human: 'unsure' },
    { id: 'hing', text: 'Saree bahut accha hai, thank you!', z: [0.9, -0.4], human: 'happy' },
    { id: 'plain', text: 'Parcel came on Tuesday.', z: [1.2, -0.9], human: 'unsure' }
  ];
  function check(z, th, human) {
    const p = softmax(z);
    const d = decide(p[0], p[1], th);
    return { neg: p[0], pos: p[1], diff: z[0] - z[1], decision: d, advice: ADVICE[d], verdict: judge(d, human) };
  }

  const LOCAL = {
    colab: 'you, in the notebook output, while the Colab session runs',
    codespaces: 'you, through the private forwarded port of your codespace',
    laptop: 'this computer, at http://127.0.0.1:7860'
  };
  function whoCanOpen(place, share) {
    return share ? LOCAL[place] + ', and anyone who has the public gradio.live link until it expires or the app stops'
      : LOCAL[place] + ' (nobody else)';
  }

  /* Task 8: mean, median and the 95th percentile as the notebook computes it */
  function latency(times) {
    const t = times.slice().sort((a, b) => a - b), n = t.length;
    const mean = t.reduce((a, b) => a + b, 0) / n;
    const median = n % 2 ? t[(n - 1) / 2] : (t[n / 2 - 1] + t[n / 2]) / 2;
    const p95 = t[Math.min(n - 1, Math.ceil(0.95 * n) - 1)];
    return { mean: mean, median: median, p95: p95, perSecond: 1000 / mean };
  }

  const WALK = [
    { n: 'Task 1', t: 'Install', out: ['%pip install -q -U gradio', '  transformers', 'gradio ... | transformers ...', 'GPU: False (CPU is enough)'] },
    { n: 'Task 2', t: 'CONFIG', out: ['THRESHOLD = 0.70', 'MAX_CHARS = 1000', 'SHARE = False', 'Codespaces: False | share: False'] },
    { n: 'Task 3', t: 'Load model', out: ['Model: distilbert/...sst-2...', "{'POSITIVE': 0.999, ...}", "{'NEGATIVE': 0.999, ...}", 'neutral text: either way'] },
    { n: 'Task 4', t: 'By hand', out: ['[2.1, -1.3] -> NEG 0.9677', '[0.4, -0.2] -> NEG 0.6457', '[-1.0, 1.5] -> NEG 0.0759', '(exact: arithmetic only)'] },
    { n: 'Task 5', t: 'App function', out: ["'' -> Please paste a review", 'Wrong size sent ... ->', '  Complaint: reply within ...', 'Thank you ... -> Happy ...'] },
    { n: 'Task 6', t: 'gr.Interface', out: ['Running on local URL:', '  http://127.0.0.1:7860', 'textbox -> bars + advice', 'examples become buttons'] },
    { n: 'Task 7', t: 'Guess first', out: ['demo.launch(share=True)', 'link posted in a group', 'who can use the app? ?'] },
    { n: 'Task 7', t: 'Who can open', out: ['colab share=False', '  -> you (nobody else)', 'colab share=True', '  -> you + anyone with link', '(exact: six lines)'] },
    { n: 'Task 8', t: 'Latency', out: ['warm-up call not timed', 'runs: 10 | mean: tens of ms', 'p95 a little above the mean', '(CPU; a T4 is faster)'] },
    { n: 'Task 9', t: 'gr.Blocks', out: ['tab 1: One review', 'tab 2: Many reviews', '  one row per line', 'Check -> check()'] },
    { n: 'Task 10', t: 'Edge cases', out: ["'ok' len=2 -> a label", "'Bad. ' x 400 -> cut", 'Hinglish: confident,', '  but not reliable'] },
    { n: 'Task 11', t: 'Space files', out: ['wrote [README.md, app.py,', '  requirements.txt]', 'PUSH_TO_SPACE is False:', '  nothing was uploaded'] },
    { n: 'Task 12', t: 'Stop the app', out: ['demo.close()', 'App closed.', 'port 7860 is free again'] }
  ];

  const core = { softmax: softmax, ADVICE: ADVICE, decide: decide, judge: judge, REVIEWS: REVIEWS, check: check, LOCAL: LOCAL, whoCanOpen: whoCanOpen, latency: latency, WALK: WALK };
  window.P28 = core;
  if (typeof document === 'undefined' || !window.Cls) return;

  /* =================== shared page parts (copied into each practical's page.js) =================== */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function copyText(t, done) {
    const fall = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        const ok = document.execCommand && document.execCommand('copy');
        document.body.removeChild(ta);
        done(!!ok);
      } catch (e) { done(false); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => done(true), fall);
    else fall();
  }

  function wireCommon() {
    const { $, $$ } = window.Cls;
    $$('[data-copy]').forEach(b => b.addEventListener('click', () => {
      const src = document.getElementById(b.dataset.copy);
      if (!src) return;
      copyText(src.textContent, ok => {
        b.classList.toggle('done', ok);
        b.textContent = ok ? 'Copied' : 'Select and copy';
        setTimeout(() => { b.classList.remove('done'); b.textContent = 'Copy'; }, 1800);
      });
    }));
    $$('.anno').forEach(a => {
      const note = $('.anote', a);
      const lines = $$('.al', a);
      const pick = l => {
        lines.forEach(x => x.classList.toggle('on', x === l));
        note.innerHTML = '<b>' + esc(l.textContent.trim()).slice(0, 60) + '</b><br>' + l.dataset.note;
      };
      lines.forEach(l => {
        l.addEventListener('click', () => pick(l));
        l.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(l); } });
      });
    });
    $$('ol.proc .tick input').forEach(c => c.addEventListener('change', () => {
      const li = c.closest('li');
      li.classList.toggle('ticked', c.checked);
      const ol = c.closest('ol.proc');
      const out = ol && ol.dataset.count && document.getElementById(ol.dataset.count);
      if (out) {
        const all = $$('.tick input', ol), n = all.filter(x => x.checked).length;
        out.textContent = n + ' of ' + all.length + ' steps done';
        out.className = 'msg' + (n === all.length ? ' ok' : '');
      }
    }));
    $$('.pmap').forEach(m => {
      const card = $('.ucard', m);
      const ns = $$('.unode', m);
      const show = n => {
        ns.forEach(x => x.setAttribute('aria-pressed', x === n ? 'true' : 'false'));
        card.innerHTML = '<span class="tag">Practical ' + n.dataset.n + (n.classList.contains('here') ? ' · this practical' : '') + '</span><br><b>' +
          n.dataset.story + '</b><br>' + (n.classList.contains('here') ? '<span class="dim">You are on this page.</span>' : '<a href="' + n.dataset.href + '">Open practical ' + n.dataset.n + '</a>');
      };
      ns.forEach(n => n.addEventListener('click', () => show(n)));
      show($('.unode.here', m) || ns[0]);
    });
  }

  /* cell-by-cell scene: a column of notebook tasks and the output panel of the current one.
     data[i] = { n: 'Task 4' (label), t: short title, out: [lines], key: [[cssVar, text], ...] } */
  function drawNb(svgEl, keyEl, countEl, data, i) {
    const svg = window.Cls.svg;
    while (svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);
    const n = data.length, gap = 3, h = Math.min(19, (214 - (n - 1) * gap) / n);
    data.forEach((d, j) => {
      const y = 8 + j * (h + gap);
      svg('rect', { x: 6, y: y, width: 112, height: h, rx: 4, class: 'nbcell' + (j === i ? ' now' : j < i ? ' done' : '') }, svgEl);
      const t = svg('text', { x: 12, y: y + h / 2 + 3, class: 'nbt' }, svgEl);
      t.textContent = (d.n ? d.n.replace(/^\D+/, '') : j + 1) + ' ' + d.t;
    });
    svg('rect', { x: 128, y: 8, width: 226, height: 214, rx: 8, class: 'nbo' }, svgEl);
    const head = svg('text', { x: 138, y: 28, class: 'nbot', 'font-weight': '700' }, svgEl);
    const lab = data[i].n || 'Task ' + (i + 1);
    head.textContent = lab + ' prints (approximate):';
    data[i].out.forEach((line, k) => {
      const t = svg('text', { x: 138, y: 50 + k * 17, class: 'nbot' }, svgEl);
      t.textContent = line;
    });
    const items = [['var(--signal)', 'Blue: the cell you run now'], ['var(--ok)', 'Green: cells already run without error'], ['var(--wbase)', 'Grey: cells still to run']]
      .concat(data[i].key || []);
    keyEl.innerHTML = items.map(k => '<span><i style="--c:' + k[0] + '"></i>' + k[1] + '</span>').join('');
    if (countEl) countEl.textContent = lab + ' · ' + data[i].t + ' (' + (i + 1) + ' of ' + n + ')';
  }

  /* =================== page wiring =================== */
  const NAME = { complaint: 'Complaint', happy: 'Happy customer', unsure: 'Not sure' };
  document.addEventListener('DOMContentLoaded', () => {
    const { $, $$, seg, svg } = window.Cls;
    wireCommon();
    const sc = $('#walk-scrolly');
    if (sc && window.Path) window.Path.scrolly(sc, i => drawNb($('#walk-svg'), $('#walk-key'), $('#walk-count'), WALK, i));

    /* Lab 1: the app's decision */
    const zn = $('#ma-zn'), zp = $('#ma-zp'), th = $('#ma-th');
    const st = { review: REVIEWS[0] };
    function drawApp() {
      const z = [+zn.value, +zp.value], t = +th.value;
      const r = check(z, t, st.review ? st.review.human : null);
      $('#ma-znv').textContent = z[0].toFixed(1);
      $('#ma-zpv').textContent = z[1].toFixed(1);
      $('#ma-thv').textContent = t.toFixed(2);
      $('#ma-text').textContent = st.review ? '"' + st.review.text + '"' : 'Your own logits (no review text)';
      $('#ma-neg').textContent = r.neg.toFixed(4);
      $('#ma-pos').textContent = r.pos.toFixed(4);
      $('#ma-dec').textContent = NAME[r.decision];
      $('#ma-advice').textContent = r.advice;
      $('#ma-advice').className = 'advice ' + r.decision;
      const box = $('#ma-svg');
      while (box.firstChild) box.removeChild(box.firstChild);
      [['NEGATIVE', r.neg, 'bneg', 30], ['POSITIVE', r.pos, 'bpos', 80]].forEach(b => {
        svg('rect', { x: 110, y: b[3], width: 230, height: 28, rx: 5, class: 'btrack' }, box);
        svg('rect', { x: 110, y: b[3], width: Math.max(1, 230 * b[1]), height: 28, rx: 5, class: b[2] }, box);
        const l = svg('text', { x: 8, y: b[3] + 19 }, box); l.textContent = b[0];
        const v = svg('text', { x: 116, y: b[3] + 19, class: 'bval' }, box); v.textContent = b[1].toFixed(4);
      });
      const tx = 110 + 230 * t;
      svg('line', { x1: tx, y1: 20, x2: tx, y2: 118, class: 'thline' }, box);
      const tl = svg('text', { x: Math.min(tx, 300), y: 134, 'text-anchor': 'middle' }, box); tl.textContent = 'threshold ' + t.toFixed(2);
      const msg = $('#ma-msg');
      if (!st.review) { msg.className = 'msg'; msg.textContent = 'Your own logits: there is no person\'s answer to compare with.'; }
      else if (r.verdict === 'ok') { msg.className = 'msg ok'; msg.textContent = 'Right: a person would say the same (' + NAME[st.review.human] + ').'; }
      else if (r.verdict === 'bad') { msg.className = 'msg bad'; msg.textContent = 'Wrong: a person would say ' + NAME[st.review.human] + ', but the app says ' + NAME[r.decision] + '.'; }
      else { msg.className = 'msg'; msg.textContent = 'Sent to a person: safe, but someone must read it (a person would say ' + NAME[st.review.human] + ').'; }
      $('#ma-insight').innerHTML = 'Only the difference matters: z(NEG) − z(POS) = ' + r.diff.toFixed(1) + ', so p(NEGATIVE) = 1 ÷ (1 + e^−(' + r.diff.toFixed(1) + ')) = <b>' + r.neg.toFixed(4) + '</b>. With threshold ' + t.toFixed(2) + ' the app says <b>' + esc(r.advice) + '</b>.';
    }
    const pickReview = seg($('#ma-rev'), v => {
      st.review = REVIEWS.find(x => x.id === v) || null;
      if (st.review) { zn.value = st.review.z[0]; zp.value = st.review.z[1]; }
      drawApp();
    });
    [zn, zp].forEach(el => el.addEventListener('input', () => {
      st.review = null;
      $$('#ma-rev button').forEach(b => b.setAttribute('aria-pressed', 'false'));
      drawApp();
    }));
    th.addEventListener('input', drawApp);
    pickReview('happy');

    /* Lab 2: who can open the app */
    const wo = { place: 'colab', share: false };
    function drawWho() {
      const box = $('#wo-svg');
      while (box.firstChild) box.removeChild(box.firstChild);
      const placeName = { colab: 'Colab runtime', codespaces: 'Codespace', laptop: 'Your laptop' }[wo.place];
      svg('rect', { x: 130, y: 40, width: 100, height: 60, rx: 10, class: 'n-body' }, box);
      const a = svg('text', { x: 180, y: 66, 'text-anchor': 'middle', class: 'n-label' }, box); a.textContent = placeName;
      const b = svg('text', { x: 180, y: 84, 'text-anchor': 'middle', class: 'n-small' }, box); b.textContent = 'app on port 7860';
      svg('line', { x1: 62, y1: 70, x2: 130, y2: 70, class: 'link w1' }, box);
      svg('circle', { cx: 40, cy: 70, r: 22, class: 'n-body' }, box);
      const y = svg('text', { x: 40, y: 74, 'text-anchor': 'middle', class: 'n-label' }, box); y.textContent = 'You';
      svg('line', { x1: 230, y1: 70, x2: 298, y2: 70, class: 'link ' + (wo.share ? 'cut' : 'off') }, box);
      svg('circle', { cx: 320, cy: 70, r: 22, class: 'n-body' + (wo.share ? '' : ' n-dim') }, box);
      const o = svg('text', { x: 320, y: 74, 'text-anchor': 'middle', class: 'n-label' }, box); o.textContent = 'Anyone';
      const c = svg('text', { x: 264, y: 60, 'text-anchor': 'middle', class: 'n-small' }, box); c.textContent = wo.share ? 'gradio.live link' : 'no public link';
      $('#wo-out').textContent = whoCanOpen(wo.place, wo.share);
      const msg = $('#wo-msg');
      msg.className = 'msg ' + (wo.share ? 'bad' : 'ok');
      msg.textContent = wo.share ? 'Public: anyone who gets the link can send text to your model and see its answers. Use only made-up reviews.'
        : 'Private: only you can open it. This is the default in this course.';
      $('#wo-key').innerHTML = '<span><i style="--c:var(--w1)"></i>Blue: your own connection</span>' +
        (wo.share ? '<span><i class="dash" style="--c:var(--bad)"></i>Red dashed: the public link, open to anyone</span>' : '<span><i class="dash" style="--c:var(--wbase)"></i>Grey dashed: no public link exists</span>') +
        (wo.share ? '<span><i style="--c:var(--muted)"></i>Right circle: anyone who has the link</span>' : '<span><i style="--c:var(--muted)"></i>Faded circle: nobody else can reach the app</span>');
    }
    seg($('#wo-place'), v => { wo.place = v; drawWho(); })('colab');
    seg($('#wo-share'), v => { wo.share = v === 'true'; drawWho(); })('false');
    window.P28.ui = { drawApp: drawApp, drawWho: drawWho };
  });
})();
