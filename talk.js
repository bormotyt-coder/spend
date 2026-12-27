// ═══════════════════════════════════════════════════════════════
// Talking to your character. brain.js decides what it knows and may do,
// companion.ts (in your Supabase project) passes it to Claude, and this file runs
// the chat: it shows each change before it's made, and can undo it.
//
// The conversation lives in memory only, and is gone when the app closes.
// ═══════════════════════════════════════════════════════════════
(function (A) {
  'use strict';
  const { L, S, state, h, icon, heading, today, toast, category, categories, money } = A;
  const B = window.SpendBrain;
  const $ = (id) => document.getElementById(id);
  const ROUNDS = 8;                                 // most trips to Claude for one message
  const LONG = 90000;                               // characters before it starts a fresh page

  // `messages` is only ever added to: Claude checks that its own earlier replies
  // come back unchanged. `log` is what's on screen.
  const blank = () => ({ key: '', system: '', messages: [], log: [], notes: [], held: null, pending: null, sent: '', busy: false, draft: '', failed: false });
  let chat = blank(), setup = null, checking = false;

  const me = () => A.play.playing() ? A.play.nameOf() : 'Spend';
  const who = () => A.play.playing() ? A.play.game().who : '';
  const face = (how) => A.play.playing() ? A.play.face(how) : icon('sparkles');
  const context = () => ({
    items: A.transactions(), settings: state.settings, today: today(), categories: categories(), money, atNoon: A.atNoon,
    day: (d) => A.dayName(d).replace(/^(Today|Yesterday|Tomorrow)$/, (w) => w.toLowerCase()) + (d.slice(0, 4) === today().slice(0, 4) ? '' : ` ${d.slice(0, 4)}`),
    newId: () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''),
  });

  // ── What it has cost, on this phone, this month ────────────
  const purse = () => { try { const p = JSON.parse(localStorage.getItem('spend_talk')) || {}; return { ready: p.ready || '', month: today().slice(0, 7), usd: p.month === today().slice(0, 7) ? p.usd || 0 : 0 }; } catch { return { ready: '', month: '', usd: 0 }; } };
  const store = (changes) => { try { localStorage.setItem('spend_talk', JSON.stringify(Object.assign(purse(), changes))); } catch { /* storage off */ } };
  const ready = () => !!S.user && purse().ready === S.user.id;

  // ── The conversation ───────────────────────────────────────
  const say = (entry) => { chat.log.push(entry); return entry; };
  // Starts a new conversation with Claude, carrying the last few lines over.
  function begin() {
    const recap = chat.log.filter(x => x.text && x.by !== 'error').slice(-8).map(x => `${x.by === 'me' ? 'Them' : 'You'}: ${x.text}`).join('\n');
    Object.assign(chat, { key: identity(), system: B.system({ who: who(), name: me(), tone: state.settings.tone }), messages: [], sent: '', held: null });
    if (recap) chat.notes.unshift(`(Earlier in this chat:\n${recap})`);
  }
  const identity = () => [who(), me(), state.settings.tone].join('|');
  // The app's figures, when they've changed since the last time they were sent.
  function news() {
    const now = JSON.stringify(B.snapshot(context()));
    if (now === chat.sent) return [];
    chat.sent = now;
    return [{ type: 'text', text: `<app_data>${now.replace(/</g, '‹')}</app_data>` }];
  }
  const result = (id, value) => ({ type: 'tool_result', tool_use_id: id, content: typeof value === 'string' ? value : JSON.stringify(value), is_error: !!(value && value.error) });

  async function send(text) {
    text = text.trim();
    if (!text || chat.busy) return;
    if (chat.pending) refuse();
    if (chat.failed) { chat.failed = false; chat.log = chat.log.filter(x => x.by !== 'error'); }
    if (!chat.key || chat.key !== identity() || JSON.stringify(chat.messages).length > LONG) begin();
    const held = chat.held || [], notes = chat.notes.join('\n');
    say({ by: 'me', text });
    chat.start = held.length ? null : chat.messages.length;
    chat.messages.push({ role: 'user', content: [...held, ...news(), { type: 'text', text: notes ? `${notes}\n\n${text}` : text }] });
    Object.assign(chat, { held: null, notes: [], draft: '' });
    A.play.act('think');
    await run();
  }

  // Trips to Claude until it has nothing left to do, or needs an answer from you.
  async function run() {
    const mine = chat;                              // cleared or signed out meanwhile: stop
    mine.busy = true;
    draw();
    try {
      for (let i = 0; ; i++) {
        if (i === ROUNDS) throw Object.assign(new Error(), { code: 'lost' });
        const answer = await S.ask({ system: mine.system, tools: B.TOOLS, messages: mine.messages });
        if (chat !== mine) return;
        store({ usd: purse().usd + B.cost(answer.usage) });
        const content = answer.content || [], calls = content.filter(x => x.type === 'tool_use');
        const words = content.filter(x => x.type === 'text').map(x => x.text).join('').replace(/\*\*/g, '').trim();
        if (answer.stop === 'refusal') {
          // It would only refuse again, so forget the question.
          if (mine.start !== null) mine.messages.length = mine.start;
          mine.key = '';
          say({ by: 'error', text: 'It wouldn’t answer that one. Try asking in another way.' });
          break;
        }
        // Cut short: a half-written change must never run.
        if (!['end_turn', 'tool_use', 'stop_sequence'].includes(answer.stop) && !(answer.stop === 'max_tokens' && words && !calls.length)) throw Object.assign(new Error(), { code: 'cut' });
        if (content.length) mine.messages.push({ role: 'assistant', content });
        if (words) { say({ by: 'you', text: words }); A.play.act('talk'); }
        if (answer.stop !== 'tool_use' || !calls.length) {
          if (!words) say({ by: 'you', text: 'Done.' });
          break;
        }
        const results = [], ask = [];
        for (const call of calls) {
          const done = await handle(call);
          if (chat !== mine) return;
          if (done.propose) ask.push({ call, lines: done.propose });
          else results.push(result(call.id, done));
        }
        if (ask.length) {
          mine.pending = { ask, results, card: say({ by: 'card', groups: ask.map(x => x.lines), status: 'open' }) };
          break;
        }
        mine.messages.push({ role: 'user', content: [...results, ...news()] });
        draw();
      }
    } catch (e) {
      if (chat !== mine) return;
      mine.failed = true;
      if (['no_key', 'bad_key', 'not_owner'].includes(e.code)) store({ ready: '' });
      say({ by: 'error', text: SORRY[e.code] || SORRY.down, code: e.code });
      A.play.act('think');
    }
    mine.busy = false;
    draw();
  }
  const SORRY = {
    offline: 'You’re offline. I need a connection to think.', slow: 'That took too long.', busy: 'Claude is busy right now. Give it a minute.', down: 'I couldn’t get through just now.',
    no_credit: 'Your Anthropic account is out of credit. Add some under Billing at platform.claude.com.', limit: 'You’ve reached the spending limit you set with Anthropic.',
    bad_key: 'Anthropic didn’t accept your key. Check it in Supabase, under Edge Functions, Secrets.', no_key: 'Your Anthropic key is missing in Supabase.', not_owner: 'The code in Supabase belongs to a different account. Copy it again and deploy it.',
    signed_out: 'Your sign-in has run out. Sign in again under You.', too_long: 'This chat got too long. Start a new one.', cut: 'I lost my train of thought.', lost: 'I went round in circles on that one. Try asking for one thing at a time.', rejected: 'Something about that didn’t go through. Start a new chat if it keeps happening.', broken: 'Something broke on the way.',
  };

  // One thing it wants to do: a result, or lines to show you first.
  async function handle({ name, input }) {
    const tool = B.TOOLS.find(t => t.name === name);
    if (!tool) return { error: 'There’s no such tool.' };
    const bad = B.wrong(input, tool.input_schema);
    if (bad) return { error: bad };
    try {
      if (B.READS.includes(name)) return B.look(name, input, context());
      if (name === 'open_page') return offer(input);
      const plan = B.prepare(name, input, context());
      if (plan.error) return plan;
      if (!plan.instant) return { propose: plan.lines };
      const undo = await apply(plan);
      say({ by: 'card', groups: [plan.lines], status: 'done', undo });
      return plan.done;
    } catch (e) { return { error: `It didn’t work: ${e.message}` }; }
  }

  // ── Making a change, and taking it back ────────────────────
  // Returns the undo. If something fails halfway, what was done is taken back.
  async function apply(plan) {
    const undone = [];
    const undo = async () => { while (undone.length) { await undone[undone.length - 1](); undone.pop(); } };
    try {
      if (plan.settings) {
        const before = {}, after = plan.settings;
        for (const key of Object.keys(after)) before[key] = state.settings[key];
        await A.save(after);
        undone.push(() => A.save(Object.fromEntries(Object.keys(after).map(key => [key, B.revert(state.settings[key], before[key], after[key])]))));
      }
      for (const row of plan.rows || []) {
        if (row.add) {
          const id = await S.add(row.add);
          state.fresh.add(id);
          undone.push(() => S.remove(id));
        } else {
          const old = state.rows.find(r => r.id === row.id), was = {};
          for (const key of Object.keys(row.patch)) was[key] = old[key] ?? (key === 'edits' ? {} : null);
          await S.update(row.id, row.patch);
          undone.push(() => S.update(row.id, was));
        }
      }
    } catch (e) {
      try { await undo(); } catch { /* offline: the refresh below shows what's true */ }
      await A.refresh();
      throw e;
    }
    await A.refresh();
    return async () => { await undo(); await A.refresh(); };
  }

  async function agree() {
    const mine = chat, { ask, results, card } = mine.pending;
    if (mine.busy) return;
    mine.pending = null;
    mine.busy = true;
    draw();
    const undos = [];
    let problem = '';
    for (const { call } of ask) {
      // Worked out again: earlier changes, or a new text, may have moved things.
      try {
        const plan = problem ? { error: 'Not done, because the change before it failed.' } : B.prepare(call.name, call.input, context());
        if (plan.error) { problem = problem || plan.error; results.push(result(call.id, plan)); continue; }
        undos.push(await apply(plan));
        results.push(result(call.id, `They agreed. ${plan.done}`));
      } catch (e) { problem = e.message; results.push(result(call.id, { error: `It didn’t save: ${e.message}` })); }
    }
    if (chat !== mine) return;
    Object.assign(card, { status: undos.length ? 'done' : 'failed', problem });
    if (undos.length) { card.undo = async () => { while (undos.length) { await undos[undos.length - 1](); undos.pop(); } }; A.burst(); }
    mine.start = null;
    mine.messages.push({ role: 'user', content: [...results, ...news()] });
    await run();
  }
  // Nothing is sent for a no. Claude hears about it with your next message.
  function refuse() {
    const { ask, results, card } = chat.pending;
    card.status = 'refused';
    chat.held = [...results, ...ask.map(({ call }) => result(call.id, 'They said no to this. Nothing was changed.'))];
    chat.pending = null;
  }
  async function takeBack(card) {
    const undo = card.undo;
    if (!undo || chat.busy) return;
    card.undo = null;
    draw();
    try {
      await undo();
      card.status = 'undone';
      chat.notes.push(`(I tapped undo on this change: ${card.groups.map(g => g.join(', ')).join('; ')})`);
    } catch (e) { card.undo = undo; toast(`Couldn’t undo it: ${e.message}`); }
    draw();
  }

  // ── Pages it can point to ──────────────────────────────────
  const PAGES = {
    home: ['Home', () => A.show('home')], purchases: ['Every purchase', () => A.show('activity')], insights: ['Insights', () => A.show('insights')], plan: ['Your plan', () => A.show('plan')],
    daily_amount: ['Your daily amount', () => A.open('daily')], day_by_day: ['Day by day', () => A.open('days')], pay_periods: ['All pay periods', () => A.open('periods')], biggest: ['Biggest purchases', () => A.open('biggest')],
    debts: ['Debts & instalments', () => A.open('debts')], subscriptions: ['Subscriptions', () => A.open('subs')], goals: ['Savings goals', () => A.open('savings')], what_if: ['What if', () => A.open('whatif', 'buy')], road_to_payday: ['Road to payday', () => A.open('road')], on_ice: ['Sleep on it', () => A.open('wishes')], worth_it: ['Was it worth it?', () => A.open('worth')],
    credit_card: ['Credit card', () => A.open('account', 'card')], debit_account: ['Debit account', () => A.open('account', 'debit')], correct_balances: ['Correct the balances', () => A.sheets.money()],
    bank_text_setup: ['Automatic purchases', () => A.sheets.shortcut()], settings: ['Settings', () => A.open('you')],
  };
  const ONE = { one_debt: ['debt', 'debts'], one_subscription: ['sub', 'subs'], one_goal: ['goal', 'goals'] };
  function offer({ page, id }) {
    if (PAGES[page]) say({ by: 'link', text: PAGES[page][0], go: PAGES[page][1] });
    else if (page === 'one_category') {
      if (!categories().some(c => c.id === id)) return { error: 'Give a category id.' };
      say({ by: 'link', text: category(id).name, go: () => A.open('category', id) });
    } else {
      const [name, key] = ONE[page], x = (state.settings[key] || []).find(y => y.id === id);
      if (!x) return { error: 'Give an id from app_data.' };
      say({ by: 'link', text: x.name, go: () => A.open(name, id) });
    }
    return 'The button is in the chat. They haven’t tapped it yet.';
  }

  // ── On screen ──────────────────────────────────────────────
  const bubble = (x, i, all) => {
    if (x.by === 'me') return h('div.msg.mine.private', null, h('p', null, x.text));
    if (x.by === 'link') return h('div.msg.jump', null, h('button.chip', { onclick: () => x.go() }, x.text, icon('right')));
    if (x.by === 'error') return h('div.msg.oops', { role: 'alert' }, h('p', null, x.text), chat.failed && !chat.busy && i === all.length - 1 && h('div.wrap', null,
      ['no_key', 'bad_key', 'not_owner'].includes(x.code) ? h('button.chip', { onclick() { setup = null; A.render(); } }, 'Check the set-up')
        : h('button.chip', { id: 'again', onclick: retry }, 'Try again')));
    if (x.by === 'card') return h(`section.card.change.${x.status}`, { 'data-status': x.status }, h('div.private', null, x.groups.map(([title, ...rest]) => h('div.change-item', null, h('strong', null, title), rest.map(t => h('p.sub', null, t))))),
      x.problem && h('p.err', null, x.problem),
      x.status === 'open' ? h('div.pair', null, h('button', { id: 'no', onclick() { refuse(); draw(); } }, 'No'), h('button.primary', { id: 'do-it', onclick: agree }, 'Do it'))
        : h('p.change-state', null, icon({ done: 'check', undone: 'refresh' }[x.status] || 'x'), h('span', null, { done: 'Done', undone: 'Undone', refused: 'Not changed', failed: 'Didn’t save' }[x.status]),
          x.status === 'done' && x.undo && h('button.link', { 'data-undo': '', disabled: chat.busy, onclick: () => takeBack(x) }, 'Undo')));
    const first = !all[i - 1] || all[i - 1].by === 'me';
    return h('div.msg.theirs', null, first ? h('span.msg-face', null, face('happy')) : h('span.msg-face'), h('p.private', null, x.text));
  };
  function retry() {
    chat.failed = false;
    chat.log = chat.log.filter(x => x.by !== 'error');
    run();
  }
  const STARTERS = ['Why is my daily amount what it is?', 'Can I afford something for 500?', 'What did I spend the most on this month?', 'Add 35 for lunch today'];
  function lines() {
    const all = chat.log;
    return [
      !all.length && h('div.msg.theirs', null, h('span.msg-face', null, face('happy')), h('p', null, 'Ask me anything about your money, or tell me what to change. I’ll show you first.')),
      !all.length && h('div.wrap.starters', null, STARTERS.map(q => h('button.chip', { onclick: () => send(q) }, q))),
      ...all.map(bubble),
      chat.busy && h('div.msg.theirs', { id: 'thinking', role: 'status', 'aria-label': `${me()} is thinking` }, h('span.msg-face', null, face('calm')), h('p.dots', null, h('i'), h('i'), h('i'))),
    ].filter(Boolean);
  }
  // Redraws the messages only, so the keyboard stays up.
  function draw() {
    const box = $('talk-log');
    if (!box) return;
    box.replaceChildren(...lines());
    const go = $('talk-send'), usd = purse().usd;
    go.disabled = chat.busy;
    $('talk-cost').textContent = usd ? `About ${usd * 3.6725 < .01 ? 'AED 0.01' : `AED ${(usd * 3.6725).toFixed(2)}`} this month on this phone` : '';
    const text = $('talk-text');
    if (text && text.value !== chat.draft && !chat.draft) { text.value = ''; grow(text); }
    if (chat.log.length) requestAnimationFrame(() => { $('screen').scrollTop = $('screen').scrollHeight; });
  }
  const grow = (n) => { n.style.height = 'auto'; n.style.height = `${Math.min(140, n.scrollHeight)}px`; };
  const typing = () => { const n = $('talk-text'); return !!n && document.activeElement === n; };

  function composer() {
    const text = h('textarea', { id: 'talk-text', rows: 1, maxlength: 1000, enterkeyhint: 'send', autocomplete: 'off', placeholder: `Message ${me()}`, 'aria-label': `Message ${me()}`,
      oninput() { chat.draft = text.value; grow(text); }, onkeydown(ev) { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); go(); } } });
    text.value = chat.draft;
    const go = () => send(text.value);
    return h('form.composer', { id: 'talk-form', onsubmit(ev) { ev.preventDefault(); go(); } }, text, h('button.round.primary', { type: 'submit', id: 'talk-send', 'aria-label': 'Send', disabled: chat.busy }, icon('up')));
  }

  // ── Setting it up, once ────────────────────────────────────
  let code = '';
  async function check(loud) {
    if (checking) return;
    checking = true;
    try {
      if (!code) code = await (await fetch('companion.ts', { cache: 'no-cache' })).text();
      setup = await S.brainStatus();
      if (setup.deployed && !setup.locked && setup.key && setup.owner) { store({ ready: S.user.id }); if (loud) { toast(`${me()} can talk now`); A.confetti(); } }
      else if (loud) toast(!setup.deployed ? 'Supabase has no function called companion yet.' : setup.locked ? 'Nearly. Verify JWT is still on.' : !setup.owner ? 'Nearly. Copy the code from here again and deploy it.' : 'Nearly. The key isn’t there yet.');
    } catch { setup = setup || { unknown: true }; if (loud) toast('Couldn’t reach Supabase. Try again in a moment.'); }
    checking = false;
    if (state.tab === 'talk') A.render();
  }
  function guide() {
    if (!S.user) return [h('section.card', { id: 'talk-sign-in' }, heading('shield', 'Sign in first'), h('p', null, `${me()} only talks to you, so you need to be signed in.`),
      S.cloudAvailable && h('button.primary.wide', { onclick: () => A.sheets.account() }, 'Sign in'))];
    if (!setup) { check(); return [h('p.sub.center', null, 'Checking…')]; }
    const link = (text, href) => h('a.link', { href, target: '_blank', rel: 'noopener' }, text, icon('right'));
    const step = (done, title, ...body) => h('section.card.todo', { 'data-done': String(!!done) }, h('h2', null, h('span.step-mark', null, done ? icon('check') : ''), h('span', null, title)), !done && body);
    const copy = async () => { try { await navigator.clipboard.writeText(code.replace("'YOUR_USER_ID'", `'${S.user.id}'`)); toast('Copied'); } catch { toast('Copying didn’t work. Try again, or use a computer.'); } };
    return [
      h('section.card', { id: 'talk-guide' }, heading('sparkles', `Teach ${me()} to talk`),
        h('p', null, 'This connects the app to Claude, an AI made by Anthropic. You need your own Anthropic key, and you pay them for what you use, roughly 10 fils a message or less.'),
        h('p.sub', null, 'When you chat, your question and the figures needed to answer it go to Anthropic: amounts, shop names, notes, bills, debts and balances. Your bank texts themselves don’t. It’s easiest on a computer: open this app there, sign in and come to this page.')),
      step(setup.deployed && setup.key, '1. Get a key', h('p', null, 'Sign up at platform.claude.com. Under Billing, add a small amount of credit and leave auto-reload off, so it can never cost more than that. Then, under API keys, create a key and keep it for step 4.'), link('Open platform.claude.com', 'https://platform.claude.com/settings/keys')),
      step(setup.deployed && setup.owner !== false, '2. Add the code to Supabase', h('p', null, 'Open Edge Functions, choose Deploy a new function, then Via Editor. Delete what’s in the box and paste this code. Name the function companion, in small letters, and deploy it.'),
        h('button.primary.wide', { id: 'copy-code', onclick: copy }, 'Copy the code'), link('Open Edge Functions', `${S.dashboard}/functions`)),
      step(setup.deployed && !setup.locked, '3. Turn off Verify JWT', h('p', null, 'Open the companion function and find Verify JWT in its settings. Turn it off and save. The code checks that it’s you by itself, and answers nobody else.'), link('Open the function', `${S.dashboard}/functions/companion/details`)),
      step(setup.key, '4. Save your key', h('p', null, 'In Edge Functions, open Secrets. Name it ANTHROPIC_API_KEY and paste your key as the value. Never paste the key into this app or a chat.'), link('Open Secrets', `${S.dashboard}/functions/secrets`)),
      h('button.primary.wide', { id: 'talk-check', onclick: () => check(true) }, 'Check it'),
    ];
  }

  A.screens.talk = () => {
    const on = ready(), game = A.play.playing(), start = A.periodOf(today());
    const st = L.today(A.transactions().filter(t => A.periodOf(t.date) === start), state.settings, today());
    if (on) queueMicrotask(draw);
    return {
      cls: game && 'game',
      head: [h('div.title-row.page-title', null, h('button.round', { id: 'back', 'aria-label': 'Back', onclick: () => A.back() }, icon('left')), h(game ? 'h1.pixel' : 'h1', null, game ? `Talk to ${me()}` : 'Ask Spend'),
        on && chat.log.length > 0 && h('button.round', { id: 'talk-new', 'aria-label': 'New chat', onclick() { if (!chat.busy) { chat = blank(); A.render(); } } }, icon('refresh'))),
      game && A.play.room(st, 'button.scene', { 'aria-label': `Pet ${me()}`, onclick: () => A.play.act('pet', 'heart', 3) })],
      bar: false,
      body: on ? [h('div.chat-log', { id: 'talk-log', role: 'log' }, lines()), composer(), h('p.sub.center', { id: 'talk-cost' })] : guide(),
    };
  };
  A.talk = { draw, typing, clear() { chat = blank(); setup = null; }, get chat() { return chat; } };
})(window.App);
