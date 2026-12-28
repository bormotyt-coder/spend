// ═══════════════════════════════════════════════════════════════
// Storage. Signed out: this device only (localStorage).
// Signed in: your Supabase project (see config.js).
// ═══════════════════════════════════════════════════════════════
(function () {
  'use strict';

  const config = window.SPEND_CONFIG || {};
  const URL_ = String(config.supabaseUrl || '').replace(/\/+$/, '');
  const KEY_ = config.supabaseKey || '';

  const configured = !!(URL_ && KEY_);
  const sb = configured && window.supabase ? window.supabase.createClient(URL_, KEY_) : null;
  let user = null;

  const L_ENTRIES = 'spend_entries';
  const L_SETTINGS = 'spend_settings';
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  const uuid = () => (crypto.randomUUID ? crypto.randomUUID()
    : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c =>
      (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));

  function check({ data, error }) {
    if (!error) return data;
    if (error.code === 'PGRST205' || error.code === '42P01') {
      throw new Error('The database is not set up yet. Run setup.sql in the Supabase SQL Editor.');
    }
    throw new Error(error.message);
  }

  async function list() {
    if (!user) return read(L_ENTRIES, []);
    const all = [];
    for (let from = 0; ; from += 1000) {          // Supabase caps one reply at 1000 rows
      const page = check(await sb.from('spend_entries').select('*')
        .order('received_at', { ascending: false }).order('id').range(from, from + 999));
      all.push(...page);
      if (page.length < 1000) return all;
    }
  }

  const filled = (entry) => Object.assign({ id: uuid(), raw_text: null, edits: {}, received_at: new Date().toISOString() }, entry);
  async function add(entry) {
    const row = filled(entry);
    if (!user) write(L_ENTRIES, [row, ...read(L_ENTRIES, [])]);
    else check(await sb.from('spend_entries').insert(row));
    return row.id;
  }

  async function update(id, patch) {
    if (!user) { write(L_ENTRIES, read(L_ENTRIES, []).map(e => e.id === id ? Object.assign(e, patch) : e)); return; }
    check(await sb.from('spend_entries').update(patch).eq('id', id));
  }

  async function remove(id) {
    if (!user) { write(L_ENTRIES, read(L_ENTRIES, []).filter(e => e.id !== id)); return; }
    check(await sb.from('spend_entries').delete().eq('id', id));
  }

  const DEFAULTS = {
    currency: 'AED', payday: 20, cardDay: 21, salary: null, savings: null, fixed: {}, rules: {}, debts: [], subs: [], goals: [],
    // How you like the app
    name: '', theme: 'lagoon', mode: 'auto', tone: 'blunt', watch: ['delivery', 'fun'], limits: {}, cats: [], notSubs: [],
    home: ['recent', 'money', 'upcoming'], homeV: 0,
    pattern: 'auto',
    // What's in your accounts, and the check that sets this period's money.
    accounts: {}, calib: null, defaultAccount: 'debit', dismissedMoney: false,
    // Bank texts: when you made the key, and the newest one you've looked over.
    keyMade: null, reviewedTo: '', dismissedAuto: false, dismissed: [], recapSeen: '',
    // Things on ice (see habits.js), and when you last judged your purchases.
    wishes: [], worthOn: '',
    // Bank transfers don't say who they're to: amount → category, or 'own'.
    transfers: {},
    // The game: who lives in the app and what's been won. See game.js.
    game: { on: true, who: null },
  };

  // Last seen account data, so the app opens instantly and works offline.
  const L_CACHE = 'spend_cache';
  const cached = () => { const c = read(L_CACHE, null); return c && user && c.user === user.id ? c : null; };
  function remember(rows, settings) {
    if (!user) return;
    try { write(L_CACHE, { user: user.id, rows, settings }); } catch { localStorage.removeItem(L_CACHE); }
  }

  async function saved() {
    if (!user) return read(L_SETTINGS, {});
    const row = check(await sb.from('spend_settings').select('data').maybeSingle());
    return row ? row.data : {};
  }
  async function getSettings() { return Object.assign({}, DEFAULTS, await saved()); }

  async function saveSettings(data) {
    if (!user) { write(L_SETTINGS, data); return; }
    check(await sb.from('spend_settings').upsert({ user_id: user.id, data }, { onConflict: 'user_id' }));
  }

  // Move anything entered while signed out into the account.
  async function uploadLocal() {
    if (!user) return 0;
    const rows = read(L_ENTRIES, []);
    if (rows.length) {
      check(await sb.from('spend_entries').upsert(rows, { onConflict: 'id', ignoreDuplicates: true }));
      localStorage.removeItem(L_ENTRIES);
    }
    const local = read(L_SETTINGS, null);
    if (local) {
      const cloud = await saved();                 // the account's values win
      const both = (key) => {                      // lists keep entries from both sides
        const have = new Set((cloud[key] || []).map(x => x.id));
        return [...(cloud[key] || []), ...(local[key] || []).filter(x => !have.has(x.id))];
      };
      await saveSettings(Object.assign({}, local, cloud, {
        rules: Object.assign({}, local.rules, cloud.rules),
        debts: both('debts'), subs: both('subs'), goals: both('goals'), cats: both('cats'), wishes: both('wishes'),
        accounts: Object.assign({}, local.accounts, cloud.accounts), calib: cloud.calib || local.calib || null,
      }));
      localStorage.removeItem(L_SETTINGS);
    }
    return rows.length;
  }

  // Deletes everything you've entered: in your account if signed in, and on this
  // phone. Your sign-in and Shortcut key stay. The account goes first, so a
  // failure leaves this phone's copy alone.
  async function reset() {
    if (user) {
      check(await sb.from('spend_entries').delete().eq('user_id', user.id));
      check(await sb.from('spend_settings').delete().eq('user_id', user.id));
    }
    for (const key of [L_ENTRIES, L_SETTINGS, L_CACHE, 'spend_setup', 'spend_hide', 'spend_talk', 'spend_sound', 'spend_skits']) localStorage.removeItem(key);
  }

  // New Shortcut key. Only its hash is stored, so it can be shown just once.
  async function newKey() {
    const token = Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join('');
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
    const token_hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    check(await sb.from('spend_tokens').upsert(
      { user_id: user.id, token_hash, created_at: new Date().toISOString() }, { onConflict: 'user_id' }));
    return token;
  }

  // Sends an empty message: proves the key works without adding anything.
  async function testKey(token) {
    return check(await sb.rpc('ingest_sms', { p_token: token, p_body: '' }));
  }

  // When the newest forwarded text arrived, straight from the account. Null if none has.
  async function latestText() {
    if (!user) return null;
    const rows = check(await sb.from('spend_entries').select('received_at').eq('source', 'sms')
      .order('received_at', { ascending: false }).limit(1));
    return rows.length ? rows[0].received_at : null;
  }

  // ── The character's brain (companion.ts, in your Supabase project) ──
  const BRAIN = `${URL_}/functions/v1/companion`;
  const problem = (code) => Object.assign(new Error(code), { code });
  // What's set up so far. Sent without headers, so even a missing function can answer.
  async function brainStatus() {
    const res = await fetch(BRAIN, { cache: 'no-store' });
    if (res.status === 404) return { deployed: false };
    if (res.status === 401) return { deployed: true, locked: true };
    if (!res.ok) throw problem('down');
    return Object.assign({ deployed: true }, await res.json());
  }
  // One exchange. Throws an error with a `code` that talk.js puts into words.
  async function ask(body) {
    const { data } = await sb.auth.getSession();
    if (!data.session) throw problem('signed_out');
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 140000);
    try {
      const res = await fetch(BRAIN, { method: 'POST', signal: stop.signal, body: JSON.stringify(body),
        headers: { authorization: `Bearer ${data.session.access_token}`, apikey: KEY_, 'content-type': 'application/json' } });
      const answer = await res.json().catch(() => ({}));
      if (!res.ok) throw problem(typeof answer.error === 'string' ? answer.error : 'down');
      return answer;
    } catch (e) {
      throw e.code && typeof e.code === 'string' ? e : problem(e.name === 'AbortError' ? 'slow' : navigator.onLine === false ? 'offline' : 'down');
    } finally { clearTimeout(timer); }
  }

  async function init(onAuthChange) {
    if (!sb) return;
    const { data } = await sb.auth.getSession();
    user = data.session ? data.session.user : null;
    sb.auth.onAuthStateChange((_event, session) => {
      const next = session ? session.user : null;
      const changed = (next && next.id) !== (user && user.id);
      user = next;
      // Deferred: calling Supabase inside this callback can deadlock it.
      if (changed) setTimeout(onAuthChange, 0);
    });
  }

  window.SpendStore = {
    init, cached, remember, DEFAULTS, list, add, reset, update, remove, getSettings, saveSettings, uploadLocal, newKey, testKey, latestText, ask, brainStatus,
    signIn: async (email, password) => check(await sb.auth.signInWithPassword({ email, password })),
    signUp: async (email, password) => check(await sb.auth.signUp({ email, password })),
    signOut: async () => { localStorage.removeItem(L_CACHE); await sb.auth.signOut({ scope: 'local' }); },
    get user() { return user; },
    get cloudAvailable() { return !!sb; },
    configured,
    dashboard: `https://supabase.com/dashboard/project/${(URL_.match(/^https:\/\/([a-z0-9]+)\.supabase\.co$/) || [])[1] || '_'}`,
    // What the Shortcut posts to. The publishable key travels in the link, so the
    // Shortcut needs no header.
    endpoint: `${URL_}/rest/v1/rpc/ingest_sms?apikey=${encodeURIComponent(KEY_)}`,
  };
})();
