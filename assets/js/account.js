/* Accounts: optional sign-in with Google or an emailed code (Supabase Auth).
   Guests never load the sign-in library. A signed-in reader's ticks are kept in their own
   store on the device and synced to the account. Runs before progress.js, so the ticks
   on screen are the account's from the first paint. */
(function () {
  'use strict';
  const LIB = window.LIB || {};
  const cfg = LIB.supabase || {};
  const enabled = !!(cfg.url && cfg.key);
  const home = (document.body && document.body.dataset.home) || '';
  const SESSION_KEY = 'lib-auth';
  const VENDOR = 'assets/vendor/supabase-2.120.1.js';
  const PULL_EVERY = 30 * 60 * 1000; // read the account's ticks from the server at most every 30 minutes
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- who is signed in, read straight from the saved session ---------- */
  let uid = null, email = null;
  if (enabled) {
    try {
      const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (s && s.user && s.user.id) { uid = s.user.id; email = s.user.email || null; }
    } catch (e) { /* no session */ }
  }

  /* ---------- the sign-in library, loaded only when needed ---------- */
  let clientP = null;
  function client() {
    if (!enabled) return Promise.reject(new Error('Sign-in is not set up yet.'));
    if (clientP) return clientP;
    clientP = new Promise((ok, fail) => {
      const go = () => ok(window.supabase.createClient(cfg.url, cfg.key, {
        auth: { storageKey: SESSION_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
      }));
      if (window.supabase && window.supabase.createClient) return go();
      const s = document.createElement('script');
      s.src = home + VENDOR;
      s.onload = go;
      s.onerror = () => fail(new Error('Could not load the sign-in code. Check your connection.'));
      document.head.appendChild(s);
    });
    return clientP;
  }

  /* ---------- ticks waiting to reach the server ---------- */
  const pendKey = () => 'lib-pending:' + uid;
  const pending = () => { try { return JSON.parse(localStorage.getItem(pendKey()) || '[]'); } catch (e) { return []; } };
  const setPending = a => { try { localStorage.setItem(pendKey(), JSON.stringify(a)); } catch (e) { /* full */ } };
  let flushTimer = null;
  function push(page, part, when) {
    if (!uid) return;
    const a = pending().filter(x => !(x[0] === page && x[1] === part));
    a.push([page, part, when || 0]);
    setPending(a);
    clearTimeout(flushTimer);
    flushTimer = setTimeout(flush, 800);
  }
  async function flush() {
    if (!uid) return;
    const a = pending();
    if (!a.length) return;
    const c = await client();
    const ups = a.filter(x => x[2]).map(x => ({ page: x[0], part: x[1], done_at: new Date(x[2]).toISOString() }));
    const dels = a.filter(x => !x[2]);
    if (ups.length) {
      const { error } = await c.from('progress').upsert(ups, { onConflict: 'user_id,page,part' });
      if (error) return;
    }
    for (const d of dels) {
      const { error } = await c.from('progress').delete().match({ page: d[0], part: d[1] });
      if (error) return;
    }
    // keep anything ticked while we were sending
    const sent = new Set(a.map(x => x[0] + '\u0000' + x[1] + '\u0000' + x[2]));
    setPending(pending().filter(x => !sent.has(x[0] + '\u0000' + x[1] + '\u0000' + x[2])));
  }

  /* ---------- the account's ticks from the server ---------- */
  async function pull(force) {
    if (!uid || !window.LibProgress) return;
    const stampKey = 'lib-pulled:' + uid;
    const last = +(localStorage.getItem(stampKey) || 0);
    if (!force && Date.now() - last < PULL_EVERY) return;
    const c = await client();
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await c.from('progress').select('page,part,done_at').range(from, from + 999);
      if (error) return;
      rows.push(...data);
      if (data.length < 1000) break;
    }
    const P = window.LibProgress, k = P.keyFor(uid);
    const store = { v: 1, pages: {} };
    rows.forEach(r => { (store.pages[r.page] = store.pages[r.page] || {})[r.part] = Date.parse(r.done_at) || Date.now(); });
    pending().forEach(([page, part, when]) => {   // changes not yet sent win
      const t = store.pages[page] = store.pages[page] || {};
      if (when) t[part] = when; else delete t[part];
      if (!Object.keys(t).length) delete store.pages[page];
    });
    const before = JSON.stringify(P.read(k));
    P.write(k, store);
    try { localStorage.setItem(stampKey, String(Date.now())); } catch (e) { /* full */ }
    if (JSON.stringify(store) !== before) P.redraw();
  }

  function forget(id) {
    ['lib-pending:', 'lib-pulled:'].forEach(p => localStorage.removeItem(p + id));
    if (window.LibProgress) localStorage.removeItem(window.LibProgress.keyFor(id));
  }

  /* ---------- top bar: Sign in or Account ---------- */
  function topbar() {
    if (!enabled) return;
    const bar = $('.topbar-in');
    if (!bar || $('#btnAcct', bar)) return;
    const a = document.createElement('a');
    a.id = 'btnAcct';
    a.className = 'tbtn';
    a.href = home + 'account.html';
    a.textContent = uid ? 'Account' : 'Sign in';
    const theme = $('#btnTheme', bar);
    bar.insertBefore(a, theme);
  }

  /* ---------- on every page: check the session, send and fetch ticks ---------- */
  async function background() {
    if (!uid) return;
    try {
      const c = await client();
      const { data } = await c.auth.getSession();
      if (!data || !data.session) { forget(uid); uid = null; window.LibAuth.uid = null; if (window.LibProgress) window.LibProgress.redraw(); return; }
      await flush();
      await pull(false);
    } catch (e) { /* offline: try again on the next page */ }
  }

  function setUser(id, em) {
    uid = id || null; email = em || null;
    window.LibAuth.uid = uid; window.LibAuth.email = email;
    const b = document.getElementById('btnAcct');
    if (b) b.textContent = uid ? 'Account' : 'Sign in';
  }

  window.LibAuth = { enabled, uid, email, push, client, pull, flush, forget, esc, setUser };

  function start() {
    topbar();
    if (document.getElementById('acct')) return; // the account page runs its own flow (account-page.js)
    background();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
