/* The account page: sign in with Google or an emailed code, bring this device's ticks
   into the account, change the display name, share a progress card, download or
   delete your data, sign out. Every text from the account is escaped before it is shown. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const host = () => document.getElementById('acct');
  const waitFor = (test, ms) => new Promise((ok, fail) => {
    const t0 = Date.now();
    (function tick() {
      if (test()) return ok();
      if (Date.now() - t0 > (ms || 15000)) return fail(new Error('The page did not finish loading. Please reload it.'));
      setTimeout(tick, 50);
    })();
  });
  const plain = msg => {
    const m = String(msg || '');
    if (/rate limit|too many|security purposes/i.test(m)) return 'Too many tries for now. Please wait a minute and try again.';
    if (/expired|invalid/i.test(m) && /otp|token|code/i.test(m)) return 'That code is wrong or has expired. Ask for a new code.';
    if (/fetch|network/i.test(m)) return 'No connection. Check your internet and try again.';
    return m || 'Something went wrong. Please try again.';
  };

  let A, P, c, profile = null;
  const E = s => A.esc(s);

  /* ---------- guest: the two ways to sign in ---------- */
  function guest(note) {
    host().innerHTML =
      '<div class="plain">' +
      (note ? '<p class="acct-note">' + E(note) + '</p>' : '') +
      '<p>Sign in to keep your ticks and progress bars on every phone and computer you use. Everything still works without signing in.</p>' +
      '<p><button class="btn" id="aGoogle" type="button">Continue with Google</button></p>' +
      '<p class="acct-or">or with your email</p>' +
      '<div class="field"><label for="aEmail">Your email</label><input type="email" id="aEmail" autocomplete="email" inputmode="email" placeholder="name@example.com"></div>' +
      '<p><button class="btn alt" id="aSend" type="button">Email me a code</button></p>' +
      '<div id="aCodeBox" hidden><div class="field"><label for="aCode">The code from the email</label><input type="text" id="aCode" inputmode="numeric" autocomplete="one-time-code" maxlength="10"></div>' +
      '<p><button class="btn" id="aVerify" type="button">Sign in</button></p></div>' +
      '<p class="acct-msg" id="aMsg" role="status" aria-live="polite"></p>' +
      '<p><small>We keep only your email, a display name and your ticks. See the <a href="privacy.html">privacy page</a>.</small></p>' +
      '</div>';
    const msg = t => { $('#aMsg').textContent = t || ''; };
    $('#aGoogle').onclick = async () => {
      msg('Opening Google…');
      const { error } = await c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
      if (error) msg(plain(error.message));
    };
    $('#aSend').onclick = async () => {
      const em = $('#aEmail').value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return msg('Please type a full email address.');
      $('#aSend').disabled = true; msg('Sending…');
      const { error } = await c.auth.signInWithOtp({ email: em, options: { shouldCreateUser: true } });
      $('#aSend').disabled = false;
      if (error) return msg(plain(error.message));
      $('#aCodeBox').hidden = false; $('#aCode').focus();
      msg('We sent a code to ' + em + '. It can take a minute; check spam too.');
    };
    $('#aVerify').onclick = async () => {
      const em = $('#aEmail').value.trim(), code = $('#aCode').value.replace(/\D/g, '');
      if (code.length < 6) return msg('Type the code from the email.');
      $('#aVerify').disabled = true; msg('Checking…');
      const { data, error } = await c.auth.verifyOtp({ email: em, token: code, type: 'email' });
      $('#aVerify').disabled = false;
      if (error) return msg(plain(error.message));
      if (data && data.session) signedIn(data.session);
    };
  }

  /* ---------- signed in ---------- */
  function guestTickCount() {
    const g = P.read(P.KEY);
    let n = 0;
    Object.keys(g.pages).forEach(p => { if (window.LIB.pages[p]) n += Object.keys(g.pages[p]).length; });
    return n;
  }

  async function signedIn(session) {
    const u = session.user;
    A.setUser(u.id, u.email);
    host().innerHTML = '<div class="plain"><p>Signing you in…</p></div>';
    try { await A.flush(); await A.pull(true); } catch (e) { /* show the page anyway */ }
    const r = await c.from('profiles').select('display_name, role').eq('id', u.id).maybeSingle();
    profile = r.data || { display_name: '', role: 'student' };
    draw();
  }

  function draw(note) {
    const subs = (window.LIB.subjects || []).map(sub => {
      const s = P.groupStat(P.subjectPages(sub.slug));
      if (!s.total) return '';
      return '<div class="acct-sub"><b>' + E(sub.name) + '</b>' +
        '<span class="lib-bar"><i style="width:' + P.pct(s) + '%"></i></span>' +
        '<small>' + P.pct(s) + '% of all parts, ' + s.full + ' of ' + s.pages + ' pages finished</small> ' +
        '<button class="tbtn" type="button" data-share="' + E(sub.slug) + '">Share my progress</button></div>';
    }).join('');
    const g = guestTickCount();
    host().innerHTML =
      (note ? '<p class="acct-note">' + E(note) + '</p>' : '') +
      (g ? '<div class="plain acct-bring"><p><b>This device has ' + g + ' tick' + (g === 1 ? '' : 's') + ' from before you signed in.</b> Add them to your account?</p>' +
        '<p><button class="btn" id="aBring" type="button">Add them</button> <button class="btn alt" id="aSkip" type="button">Not now</button></p></div>' : '') +
      '<div class="plain"><p>You are signed in as <b>' + E(A.email || '') + '</b>.</p>' +
      '<div class="field"><label for="aName">Name on your progress card</label><input type="text" id="aName" maxlength="60" value="' + E(profile.display_name) + '"></div>' +
      '<p><button class="btn alt" id="aSaveName" type="button">Save name</button> <span id="aNameMsg" role="status"></span></p></div>' +
      '<h2>Your progress</h2>' + (subs || '<p class="plain">No ticks yet. Open a lecture and tap Mark done at the end of each part.</p>') +
      '<div id="aCard"></div>' +
      '<h2>Your data</h2><div class="plain">' +
      '<p><button class="btn alt" id="aDownload" type="button">Download my data</button> <button class="btn alt" id="aOut" type="button">Sign out</button></p>' +
      '<p><small>Signing out keeps your progress in your account and removes it from this device.</small></p>' +
      '<p><button class="btn danger" id="aDelete" type="button">Delete my account</button></p>' +
      '<p><small>This removes your account and all your ticks for good.</small></p>' +
      '<p class="acct-msg" id="aMsg" role="status" aria-live="polite"></p></div>';

    const msg = t => { $('#aMsg').textContent = t || ''; };
    if ($('#aBring')) {
      $('#aBring').onclick = async () => {
        const gst = P.read(P.KEY), mine = P.read(P.keyFor(A.uid));
        Object.keys(gst.pages).forEach(p => {
          if (!window.LIB.pages[p]) return;
          Object.keys(gst.pages[p]).forEach(id => {
            const t = (mine.pages[p] = mine.pages[p] || {});
            if (!t[id]) { t[id] = gst.pages[p][id]; A.push(p, id, gst.pages[p][id]); }
          });
        });
        P.write(P.keyFor(A.uid), mine);
        P.write(P.KEY, { v: 1, pages: {} });
        await A.flush();
        draw('Added to your account.');
      };
      $('#aSkip').onclick = () => { $('.acct-bring').remove(); };
    }
    $('#aSaveName').onclick = async () => {
      const v = $('#aName').value.trim().slice(0, 60);
      const { error } = await c.from('profiles').update({ display_name: v }).eq('id', A.uid);
      $('#aNameMsg').textContent = error ? plain(error.message) : 'Saved.';
      if (!error) profile.display_name = v;
    };
    document.querySelectorAll('[data-share]').forEach(b => { b.onclick = () => shareCard(b.dataset.share).catch(() => msg('Could not make the picture on this browser.')); });
    $('#aDownload').onclick = async () => {
      msg('Getting your data…');
      const prog = await c.from('progress').select('page,part,done_at').order('page');
      const prof = await c.from('profiles').select('display_name, role, created_at').eq('id', A.uid).maybeSingle();
      if (prog.error || prof.error) return msg(plain((prog.error || prof.error).message));
      const blob = new Blob([JSON.stringify({ email: A.email, profile: prof.data, ticks: prog.data, downloaded_at: new Date().toISOString() }, null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'my-study-library-data.json';
      document.body.appendChild(a); a.click(); a.remove();
      msg('Downloaded.');
    };
    $('#aOut').onclick = async () => {
      try { await A.flush(); } catch (e) { /* offline */ }
      const id = A.uid;
      await c.auth.signOut({ scope: 'local' });
      A.forget(id); A.setUser(null, null);
      guest('You are signed out.');
    };
    $('#aDelete').onclick = async () => {
      const t = prompt('This deletes your account and all your ticks for good. Type DELETE to confirm.');
      if (t !== 'DELETE') return msg('Not deleted.');
      msg('Deleting…');
      const { error } = await c.rpc('delete_my_account');
      if (error) return msg(plain(error.message));
      const id = A.uid;
      await c.auth.signOut({ scope: 'local' });
      A.forget(id); A.setUser(null, null);
      guest('Your account and all its ticks are deleted.');
    };
  }

  /* ---------- the progress card: a picture to share ---------- */
  async function shareCard(slug) {
    const sub = (window.LIB.subjects || []).find(x => x.slug === slug);
    const pages = P.subjectPages(slug);
    const s = P.groupStat(pages);
    const pr = pages.filter(r => window.LIB.pages[r].k === 'practical');
    const prDone = pr.filter(r => { const x = P.pageStat(r); return x && x.total && x.done === x.total; }).length;
    const name = (profile && profile.display_name) || '';
    const site = new URL(P.home || './', location.href).href;
    const W = 1080, H = 1350, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    const light = { bg: '#f7f7f4', grid: '#e7e7e2', ink: '#1c1c1e', muted: '#5f6368', blue: css('--signal') || '#1f5fbf', green: '#2e7d4f', track: '#e2e2dc' };
    try { await document.fonts.load('800 80px "Bricolage Grotesque"'); await document.fonts.load('500 40px "Public Sans"'); } catch (e) { /* system font */ }
    const D = '"Bricolage Grotesque", system-ui, sans-serif', B = '"Public Sans", system-ui, sans-serif';
    g.fillStyle = light.bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = light.grid; g.lineWidth = 2;
    for (let x = 0; x <= W; x += 54) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y <= H; y += 54) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    const wrap = (text, x, y, maxW, lh) => {
      const words = text.split(' '); let line = '';
      words.forEach(w => { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = t; });
      g.fillText(line, x, y); return y + lh;
    };
    g.fillStyle = light.blue; g.font = '700 38px ' + B; g.fillText((window.LIB.name || 'Study Library').toUpperCase(), 90, 150);
    g.fillStyle = light.muted; g.font = '500 44px ' + B; g.fillText(name ? name + ' is learning' : 'I am learning', 90, 250);
    g.fillStyle = light.ink; g.font = '800 76px ' + D;
    let y = wrap(sub ? sub.name : slug, 90, 350, W - 180, 88);
    g.fillStyle = light.green; g.font = '800 260px ' + D; g.fillText(P.pct(s) + '%', 80, y + 230);
    y += 300;
    g.fillStyle = light.track; g.fillRect(90, y, W - 180, 36);
    g.fillStyle = light.green; g.fillRect(90, y, (W - 180) * P.pct(s) / 100, 36);
    g.fillStyle = light.ink; g.font = '600 44px ' + B;
    g.fillText(s.full + ' of ' + s.pages + ' lectures and practicals finished', 90, y + 120);
    if (pr.length) g.fillText(prDone + ' of ' + pr.length + ' practicals done', 90, y + 190);
    g.fillStyle = light.muted; g.font = '500 34px ' + B;
    g.fillText('Free to learn at ' + site.replace(/^https?:\/\//, ''), 90, H - 110);
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
    const file = new File([blob], 'my-progress.png', { type: 'image/png' });
    const text = (name ? name + ' has' : 'I have') + ' finished ' + P.pct(s) + '% of ' + (sub ? sub.name : slug) + ' on the ' + (window.LIB.name || 'Study Library') + '. ' + site;
    const url = URL.createObjectURL(blob);
    $('#aCard').innerHTML = '<div class="plain acct-card"><p><b>Your progress card</b></p><img alt="Your progress card" src="' + url + '">' +
      '<p><a class="btn alt" download="my-progress.png" href="' + url + '">Save the picture</a></p>' +
      '<p><small>To post it, share it from your phone\'s share menu, or save the picture and add it to a post.</small></p></div>';
    $('#aCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text }); } catch (e) { /* closed the share menu */ }
    }
  }

  /* ---------- start ---------- */
  async function main() {
    try {
      await waitFor(() => window.LibAuth && window.LibProgress && window.LIB);
      A = window.LibAuth; P = window.LibProgress;
      if (!A.enabled) {
        host().innerHTML = '<div class="plain"><p>Sign-in is being set up. You can use every page without signing in, and your ticks stay on this device.</p></div>';
        return;
      }
      host().innerHTML = '<div class="plain"><p>Loading…</p></div>';
      c = await A.client();
      const q = new URLSearchParams(location.search + '&' + location.hash.slice(1));
      const urlError = q.get('error_description');
      const { data } = await c.auth.getSession();
      if (location.search || location.hash) history.replaceState(null, '', location.pathname);
      if (data && data.session) signedIn(data.session);
      else guest(urlError ? 'Google sign-in did not finish: ' + urlError : '');
    } catch (e) {
      host().innerHTML = '<div class="plain"><p></p></div>';
      host().querySelector('p').textContent = (e && e.message) ? e.message : 'Something went wrong.';
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', main); else main();
})();
