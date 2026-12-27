// ═══════════════════════════════════════════════════════════════
// The game on screen: the room in Home's header, hearts and level, the weekly
// quest, the character's own page, and what happens when you win something.
// ═══════════════════════════════════════════════════════════════
(function (A) {
  'use strict';
  const { L, T, state, h, icon, today, dayName, money, whole, wholeUp, category, heading, toast } = A;
  const G = window.SpendGame, X = window.SpendPixel;
  const list = (items) => h('ul.rows', null, items);
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  // Petting and playing change the game many times a minute, so those changes
  // wait here and are saved together.
  let draft = null, saving = 0;
  const game = () => Object.assign(G.gameOf(state.settings), draft);
  const playing = () => { const g = game(); return g.on && !!g.who; };
  const nameOf = (g = game()) => g.name || (G.CHARACTERS.find(c => c.id === g.who) || G.CHARACTERS[0]).name;
  const put = (changes) => A.save({ game: Object.assign(game(), changes) }).catch(e => toast(e.message));
  async function flush() {
    clearTimeout(saving);
    const sent = draft;
    if (!sent) return;
    // Saving redraws the screen, so not while you're typing on it.
    if (!document.hidden && document.activeElement?.closest('main input')) { saving = setTimeout(flush, 1500); return; }
    try { await A.save({ game: game() }); if (draft === sent) draft = null; } catch { /* kept, and tried again next time */ }
  }
  function spend(kind, score) {
    draft = Object.assign({}, draft, G.interact(game(), kind, today(), score));
    clearTimeout(saving);
    saving = setTimeout(flush, 1500);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  let memo = null;
  // Reading the whole history is only needed when something has changed.
  function read() {
    if (!memo || memo.rows !== state.rows || memo.settings !== state.settings || memo.day !== today() || memo.draft !== draft) {
      memo = { rows: state.rows, settings: state.settings, day: today(), draft, value: G.read(A.transactions(), Object.assign({}, state.settings, { game: game() }), today()) };
    }
    return memo.value;
  }

  // ── Mood and weather ───────────────────────────────────────
  function mood(st, r) {
    const hour = new Date().getHours();
    if (!r.left) return 'faint';
    if (st && (st.pot <= 0 || st.leftInPeriod < 0 || st.leftToday < -0.005)) return 'sad';
    if (hour >= 22 || hour < 6) return 'sleep';
    if (st && st.spentToday > 0 && st.leftToday < st.daily * .25) return 'worried';
    return r.left >= 3 ? 'happy' : 'calm';
  }
  function sky(m) {
    const hour = new Date().getHours();
    return m === 'sad' || m === 'faint' ? 'rain' : hour >= 19 || hour < 6 ? 'night' : hour >= 17 ? 'dusk' : 'day';
  }
  let current = null;
  function room(st, tag = 'button.scene', props = {}) {
    const r = read(), m = mood(st, r), canvas = h('canvas.px', { 'aria-hidden': 'true' });
    const box = h(tag, props, canvas);
    const kept = current && current.options;
    // It has to be on the page before it can be measured.
    queueMicrotask(() => {
      if (canvas.isConnected) current = X.scene(canvas, Object.assign({}, kept && kept.who === r.who ? kept : null, { who: r.who, mood: m, sky: sky(m), items: r.room, trophies: r.wins.debt }));
    });
    return box;
  }
  const hearts = (n) => h('span.hearts', { role: 'img', 'aria-label': `${n} of ${G.FULL} hearts` }, Array.from({ length: G.FULL }, (_, i) => X.heart(i < n)));
  const xpBar = (r) => h('span.xp', { role: 'img', 'aria-label': `${r.into} of ${r.step} XP to level ${r.level + 1}` }, h('i', { style: { width: `${Math.min(1, r.into / r.step) * 100}%` } }));

  // Sits between the greeting and the number.
  function hud() {
    const r = read();
    return h('button.hud', { id: 'open-den', 'aria-label': `${nameOf(r)}: level ${r.level}, ${r.left} of ${G.FULL} hearts. Open`, onclick: () => A.open('den') },
      hearts(r.left), h('b.pixel', null, `Lv ${r.level}`), xpBar(r), icon('right'));
  }

  // ── Weekly quest ───────────────────────────────────────────
  function questText(q) {
    const name = q.category ? category(q.category).name : '';
    const low = name.charAt(0).toLowerCase() + name.slice(1);
    return q.kind === 'good' ? `Stay within your daily amount on ${plural(q.target, 'day')}`
      : q.kind === 'skip' ? `No ${low} for ${plural(q.target, 'day')} in a row` : `Keep ${low} under ${money(q.target)} this week`;
  }
  function questCard() {
    const r = read(), q = r.quest, s = r.questNow;
    if (!q || !s) return null;
    const done = s.done || !!r.log[`quest:${q.start}`], next = dayName(L.addDays(q.start, 7)).replace(/^(Today|Tomorrow)$/, (w) => w.toLowerCase());
    const left = s.daysLeft === 1 ? 'Last day' : `${s.daysLeft} days left`;
    return h('section.card.quest', { id: 'quest' }, h('div.quest-top', null, X.badge('scroll', done ? 1 : 0),
      h('div.row-main', null, h('span.pixel', null, 'Weekly quest'), h('strong.private', null, questText(q))), h('span.pixel.reward', null, done ? 'Done' : `+${G.XP.quest} XP`)),
    q.kind === 'cap' ? h('span.xp.long', { 'aria-hidden': 'true' }, h(`i${s.broken ? '.broken' : ''}`, { style: { width: `${Math.min(1, s.now / s.of) * 100}%` } }))
      : h('span.pips', { 'aria-hidden': 'true' }, Array.from({ length: s.of }, (_, i) => h(`i${i < (done ? s.of : s.now) ? '.on' : ''}`))),
    h('p.sub.private', null, done ? `Nice work. The next one starts ${next}.`
      : s.broken ? `${wholeUp(s.now - s.of)} over. A new one starts ${next}.`
        : q.kind === 'cap' ? `${whole(s.of - s.now)} to spare · ${left}` : `${s.now} of ${s.of} · ${left}`));
  }

  // ── Choosing a character ───────────────────────────────────
  function picker(chosen, level, onPick) {
    const box = h('div.cast', { role: 'group', 'aria-label': 'Character' });
    for (const c of G.CHARACTERS) {
      const open = c.level <= level;
      box.append(h(`button.pick${open ? '' : '.locked'}`, { 'data-id': c.id, disabled: !open, 'aria-pressed': String(c.id === chosen), onclick(ev) {
        for (const b of box.children) b.setAttribute('aria-pressed', String(b === ev.currentTarget));
        onPick(c);
      } }, X.portrait(c.id, c.id === chosen ? 'happy' : 'calm'), h('b', null, c.kind), h('small', null, open ? c.name : `Level ${c.level}`)));
    }
    return box;
  }
  const start = (c, name) => Object.assign(game(), { on: true, who: c.id, name: name || '', since: game().since || today() });
  function pickCard() {
    const g = game();
    if (!g.on || g.who) return null;
    return h('section.card.prompt', { id: 'pick' }, heading('sparkles', 'Pick a flatmate'),
      h('p', null, 'They live in your app, react to your spending, and their room fills up as you do well.'),
      picker(null, 1, (c) => A.save({ game: start(c) }).then(() => { document.getElementById('screen').scrollTo({ top: 0, behavior: A.calm() ? 'auto' : 'smooth' }); A.burst(); toast(`${c.name} moved in`); }, e => toast(e.message))),
      h('button.quiet', { id: 'pick-none', onclick: () => put({ on: false }) }, 'No game, thanks'));
  }
  // The setup step. Leaving it untouched changes nothing.
  function setupStep() {
    const g = game();
    let who = g.on ? G.CHARACTERS.find(c => c.id === g.who) || null : null, touched = false;
    const name = A.input('petname', { value: g.name, maxlength: 14, placeholder: who ? who.name : 'Pick one first' });
    return {
      title: 'Who’s moving in?',
      body: [h('p', null, 'They react to your spending. Stay in budget and their room fills up. Overspend and they lose hearts.'),
        picker(who && who.id, g.level, (c) => { who = c; touched = true; name.placeholder = c.name; }), A.field('Give them a name', name)],
      read: () => who && (touched || name.value.trim() !== g.name) ? { game: start(who, name.value.trim()) } : {},
    };
  }

  // ── Talking to them ────────────────────────────────────────
  const VOICE = {
    fox: { hello: ['Oh good, you’re here.', 'I counted the coins. Twice.'], pet: ['Behind the ears. Yes.', 'Hehe.', 'Don’t stop.'], eat: 'A date! My favourite.', joke: ['Why did the wallet go to therapy? It felt empty inside.', 'I buried some savings in the garden. Now I can’t find the garden.'] },
    falcon: { hello: ['I saw everything you bought.', 'Report.'], pet: ['…Acceptable.', 'Mind the feathers.', 'Once more.'], eat: 'A skewer. You may stay.', joke: ['I dropped 300 in one dive. Kilometres an hour. You did it in dirhams.', 'I can spot a bad deal from two kilometres up.'] },
    coin: { hello: ['Keep me close!', 'Shiny day, isn’t it?'], pet: ['Ooh, polish me!', 'That tickles my edges.', 'I’m blushing gold.'], eat: 'So sparkly. Yum.', joke: ['I’d tell you a joke about money, but it makes no cents.', 'I have two sides to every story.'] },
    cat: { hello: ['You may sit.', 'I was here first.'], pet: ['Purr.', 'Three strokes. No more.', 'Fine. One more.'], eat: 'Fish. Finally, some respect.', joke: ['I knocked your budget off the table. Just to see.', 'I don’t chase deals. Deals chase me.'] },
    camel: { hello: ['No rush. Never a rush.', 'Hydrated?'], pet: ['Mmmm. Nice.', 'Left hump, please.', 'Aaah.'], eat: 'Crunchy. Spiky. Perfect.', joke: ['I save for a dry month. It’s all in the hump.', 'I once walked past forty shops. Didn’t buy a thing.'] },
    robot: { hello: ['Hello, human. Balance loaded.', 'Beep. All systems fine.'], pet: ['Warmth detected.', 'Happiness up 4%.', 'Boop received.'], eat: 'Battery at 100%.', joke: ['There are 10 kinds of people: those who budget, and those who don’t.', 'Error 402: payment required. Just kidding.'] },
  };
  const TIPS = ['Wait a day before buying anything you didn’t plan. Most wants fade.', 'Delete saved cards from shopping apps. Typing 16 digits is a good pause.', 'Unsubscribe from sale emails. You can’t miss what you never saw.', 'Eat before you open a delivery app.', 'Go through your subscriptions twice a year.', 'Compare the price per use, not just the price.'];
  const pick = (list, not) => { const left = list.filter(x => x !== not); return left[Math.floor(Math.random() * left.length)]; };
  let said = null;                                  // { who, text, link: [label, page, id] }
  const say = (text, link) => { said = { who: game().who, text, link }; if (state.tab === 'den') A.render(); };

  // Questions, answered from your own numbers.
  const now = () => { const start = A.periodOf(today()), all = A.transactions(); return { start, all, items: all.filter(t => A.periodOf(t.date) === start), s: state.settings }; };
  const ASK = [
    ['How am I doing?', () => {
      const { items, s } = now(), st = L.today(items, s, today());
      if (!st) return ['Tell me your salary first, then I can judge you properly.'];
      const link = ['Show the sums', 'daily'];
      return st.leftInPeriod < 0 ? [`You’re ${wholeUp(-st.leftInPeriod)} over until payday. Only essentials now.`, link, 'cry']
        : st.leftToday < 0 ? [`Over by ${wholeUp(-st.leftToday)} today. Stop now and tomorrow is ${whole(Math.max(0, st.tomorrow || 0))}.`, link, 'think']
          : [`${whole(st.leftToday)} left today, and ${whole(st.leftInPeriod)} for ${plural(st.daysLeft, 'day')}.`, link, 'cheer'];
    }],
    ['Where’s it going?', () => {
      const { items } = now(), fixed = L.FIXED.map(([id]) => id), by = {};
      for (const t of items) if (t.kind === 'expense' && t.value !== null && !fixed.includes(t.category)) by[t.category] = (by[t.category] || 0) + t.value;
      const [id, n] = Object.entries(by).sort((a, b) => b[1] - a[1])[0] || [];
      return id ? [`Mostly ${category(id).name.toLowerCase()}: ${whole(n)} since payday.`, ['Look closer', 'category', id], 'think'] : ['Nowhere yet. Not one purchase since payday.', null, 'cheer'];
    }],
    ['What’s due next?', () => {
      const u = L.upcoming(state.settings, today(), 40)[0];
      return u ? [`${u.name}, ${money(u.amount)}, ${dayName(u.date).replace(/^(Today|Tomorrow)$/, (w) => w.toLowerCase())}. It’s already set aside.`, ['Open it', u.kind, u.id], 'talk'] : ['Nothing in the next 40 days.', null, 'cheer'];
    }],
    ['Debt-free when?', () => {
      const open = (state.settings.debts || []).filter(d => d.type !== 'cardbill').map(d => ({ d, x: L.debtStatus(d, today()) })).filter(({ x }) => x.left).sort((a, b) => b.x.end.localeCompare(a.x.end));
      return open.length ? [`${A.monthYear(open[0].x.end)}, when ${open[0].d.name} ends. ${money(open.reduce((a, { x }) => a + x.remaining, 0))} to go.`, ['See the countdown', 'debts'], 'talk'] : ['You already are.', null, 'dance'];
    }],
    ['Cut back where?', () => {
      const { all, start } = now(), from = L.shiftPeriod(start, -3), fixed = L.FIXED.map(([id]) => id), by = {}, seen = new Set();
      for (const t of all) if (t.date >= from && t.date < start && t.kind === 'expense' && t.value !== null) { seen.add(A.periodOf(t.date)); if (![...fixed, 'groceries', 'health', 'rent'].includes(t.category)) by[t.category] = (by[t.category] || 0) + t.value; }
      const [id, n] = Object.entries(by).sort((a, b) => b[1] - a[1])[0] || [];
      if (!id) return ['Ask me after your first full pay period. I need something to go on.', null, 'think'];
      return [`${category(id).name}. A fifth less of it would keep ${whole(n / seen.size * .2 * 12)} a year in your pocket.`, ['Take a look', 'category', id], 'think'];
    }],
    ['Tell me a joke', () => [pick(VOICE[game().who].joke, said && said.text), null, 'talk']],
  ];
  function pet() {
    if (!current) return;
    if (!current.act('pet', 'heart', 3)) return;
    if (game().daily?.on !== today() || game().daily.pets < 5) spend('pet');
  }
  const FAINTED = 'They’ve fainted. Two days in a row within budget will wake them.';
  const TOUCH = {
    lamp: () => current.options.off ? 'Cosy.' : 'Let there be light.', lights: () => 'Party!', plant: () => 'There. All watered.', tank: () => 'Lunch time, you two.', console: () => 'Just one more level.', bed: () => 'Five minutes. Maybe ten.', box: () => 'It’s not a box. It’s a castle.', poster: () => 'One day we’ll go.',
    books: () => pick(TIPS, said && said.text),
    window: () => { const k = current.options.sky; return k === 'rain' ? 'It’s raining because we’re over budget. It’ll pass.' : k === 'night' ? 'Quiet out there. Shops are closed. Good.' : 'Sunny. That’s you staying in budget.'; },
  };
  const LINKED = { medal: ['Every payday in budget goes up there.', ['Pay periods', 'periods']], trophy: ['One for each debt you’ve beaten.', ['Your debts', 'debts']], piggy: ['Heavy. In a good way.', ['Your savings', 'savings']] };
  // Taps in their own room: on them, on something, or on the floor.
  function touch(ev) {
    if (!current) return;
    const { id, x } = current.hit(ev);
    if (id === 'who') { if (current.options.mood === 'faint') { current.act('pet'); say(FAINTED); return; } pet(); say(pick(VOICE[game().who].pet, said && said.text)); return; }
    if (id === 'floor') { current.go(x); return; }
    if (id === 'wall') return;
    current.use(id);
    if (LINKED[id]) say(...LINKED[id]); else if (TOUCH[id]) say(TOUCH[id]());
  }
  // On Home, a tap on them is a pat. Anywhere else goes in.
  function tapRoom(ev) { if (current && ev.detail && current.hit(ev).id === 'who' && current.options.mood !== 'faint') pet(); else A.open('den'); }
  function feed() {
    if (!read().treats || !current) return;
    if (!current.act('eat')) { say(FAINTED); return; }
    spend('feed'); say(VOICE[game().who].eat);
  }
  function arcade() {
    flush();
    A.arcade({ who: game().who, best: game().top || 0, onEnd(score) {
      const before = G.friendship(game()).points;
      spend('play', score);
      const up = G.friendship(game()).points - before;
      A.render();
      return up ? `Friendship +${up}.` : game().daily.play >= 10 ? 'That’s all the friendship for today.' : 'Catch 4 or more to grow your friendship.';
    } });
  }

  // ── The character's page ───────────────────────────────────
  function den() {
    const s = state.settings, r = read(), g = game(), start = A.periodOf(today()), me = nameOf();
    const st = L.today(A.transactions().filter(t => A.periodOf(t.date) === start), s, today());
    const name = h('input', { id: 'pet-name', value: g.name, maxlength: 14, placeholder: nameOf(Object.assign({}, g, { name: '' })), 'aria-label': 'Name', onchange: () => put({ name: name.value.trim() }) });
    if (!said || said.who !== g.who) said = { who: g.who, text: !r.left ? FAINTED : pick(VOICE[g.who].hello) };
    const scene = room(st, 'button.scene', { id: 'poke', 'aria-label': `Pet ${me}`, onclick: touch });
    const tile = (art, title, text, on, onclick) => h(`${onclick ? 'button' : 'div'}.prize${on ? '' : '.locked'}`, { onclick }, art, h('b', null, title), h('small', null, text));
    const wins = Object.keys(g.badges).length, f = r.friend, awake = r.left > 0;
    const upTop = () => $('screen').scrollTo({ top: 0, behavior: A.calm() ? 'auto' : 'smooth' });
    const chip = (text, onclick, more) => h('button.chip', Object.assign({ onclick }, more), text);
    return {
      cls: 'game', head: [h('div.title-row', null, h('button.round', { id: 'back', 'aria-label': 'Back', onclick: () => A.back() }, icon('left')), h('h1.pixel', { id: 'den-title' }, `${me}’s room`)),
        h('div.hero-message.chat.private', { id: 'chat', role: 'status' }, h('span', null, said.text), said.link && chip(said.link[0], () => A.open(said.link[1], said.link[2]), { id: 'chat-link' })), scene],
      body: [
        h('div.quick', null, h('button', { id: 'feed', disabled: !r.treats, onclick: feed }, X.treat(g.who), r.treats ? `Treat (${r.treats})` : 'No treats'),
          h('button', { id: 'play', onclick: arcade }, X.badge('coin'), 'Coin catch'), h('button', { id: 'pet', onclick: () => { pet(); say(awake ? pick(VOICE[g.who].pet, said && said.text) : FAINTED); } }, X.heart(true), 'Pet')),
        h('section.card', { id: 'ask' }, heading('message', `Ask ${me}`), h('div.wrap.two', null, ASK.map(([q, answer]) => chip(q, () => { const [text, link, act] = answer(); if (current) current.act(act || 'talk'); say(text, link); upTop(); })))),
        h('section.card', { id: 'friend' }, heading('health', f.name), h('div.stat-line', null, h('b.pixel.big', null, `${f.level} of ${G.FRIEND.length}`), xpBar(f)),
          h('p.sub', null, f.top ? 'You two are inseparable.' : 'Pet, feed and play with them to learn the next trick. You earn a treat for every day in budget.'),
          h('div.wrap', null, G.TRICKS.map(t => t.at <= f.level ? chip(t.name, () => { if (current) current.act(t.id, 'star', 3); if (!awake) say(FAINTED); upTop(); }, { 'data-trick': t.id }) : h('button.chip', { disabled: true, 'data-trick': t.id }, icon('lock'), t.name)))),
        h('section.card.stats-game', { id: 'health' }, heading('flame', 'Health and level'),
          h('div.stat-line', null, hearts(r.left), h('p.sub', null, !r.left ? 'Fainted. Two days in a row within budget will wake them.'
            : r.left === G.FULL ? 'Full health. A day over your amount costs a heart.' : 'A day over costs a heart. Two good days in a row win one back.')),
          h('div.stat-line', null, h('b.pixel.big', null, `Level ${r.level}`), xpBar(r)),
          h('p.sub', null, `${r.step - r.into} XP to level ${r.level + 1}. Every day within budget is worth ${G.XP.day}.`),
          h('dl.trio', null, [['Streak', r.streak], ['Best streak', r.best], ['Good days', r.good]].map(([k, n]) => h('div', null, h('dt', null, k), h('dd.pixel', null, String(n)))))),
        questCard(),
        h('section.card', { id: 'badges' }, heading('star', `Badges, ${wins} of ${G.BADGES.length}`),
          h('div.prizes', null, G.BADGES.map(b => tile(X.badge(b.art, b.tint), b.name, g.badges[b.id] ? A.shortDate(g.badges[b.id]) : b.how, g.badges[b.id], () => aboutBadge(b))))),
        h('section.card', { id: 'furniture' }, heading('home', `The room, ${r.room.length} of ${G.ITEMS.length}`), h('p.sub', null, 'Tap something they have and watch.'),
          h('div.prizes', null, G.ITEMS.map(i => tile(X.piece(i.id), i.name, i.how || `Level ${i.level}`, r.room.includes(i.id), r.room.includes(i.id) ? () => { upTop(); if (!current) return; current.use(i.id); if (LINKED[i.id]) say(...LINKED[i.id]); else if (TOUCH[i.id]) say(TOUCH[i.id]()); } : null)))),
        h('section.card', { id: 'cast' }, heading('family', 'Who lives here'), picker(g.who, r.level, (c) => { flush(); put({ who: c.id, name: '' }).then(upTop); }), h('p.sub', null, 'Each one has their own friendship, and it waits for you if you switch.'), h('label.field', null, h('span', null, 'Name'), name)),
        h('section.card', { id: 'worth' }, heading('sparkles', 'What earns XP'), list([
          ['A day within budget', G.XP.day], ['A new badge', G.XP.badge], ['A weekly quest', G.XP.quest], ['A quarter of a savings goal', `${G.XP.goal[25]}+`], ['Reaching payday in budget', G.XP.payday], ['Clearing a debt', G.XP.debt],
        ].map(([text, n]) => h('li', null, h('div.row.slim', null, h('span.row-main', null, text), h('span.pixel', null, `+${n}`)))))),
        h('button.quiet', { id: 'game-off', onclick: () => put({ on: false }).then(() => { A.show('home'); toast('Game off. Turn it back on under You.'); }) }, 'Turn the game off'),
      ],
    };
  }
  const $ = (id) => document.getElementById(id);
  // How far along a badge is, where that can be counted.
  function progress(b) {
    const r = read(), g = game();
    return { streak3: [r.best, 3], streak7: [r.best, 7], streak30: [r.best, 30], payday1: [r.wins.payday, 1], payday3: [r.wins.payday, 3], debt1: [r.wins.debt, 1], debt3: [r.wins.debt, 3], quest1: [r.wins.quest, 1], quest5: [r.wins.quest, 5],
      friend: [Math.min(r.friend.points, G.FRIEND[4]), G.FRIEND[4]], catch: [g.top || 0, 25], chef: [g.fed || 0, 10] }[b.id];
  }
  function aboutBadge(b) {
    const on = game().badges[b.id], p = progress(b);
    const art = X.badge(b.art, b.tint);
    A.sheet({ id: 'badge', title: b.name, body: [h(`div.hurrah${on ? '' : '.locked'}`, null, art), h('p.center', null, b.how), on ? h('p.sub.center', null, `Earned ${A.shortDate(on)}, for ${G.XP.badge} XP.`)
      : p ? [h('span.xp.long', { role: 'img', 'aria-label': `${p[0]} of ${p[1]}` }, h('i', { style: { width: `${Math.min(1, p[0] / p[1]) * 100}%` } })), h('p.sub.center', null, `${Math.min(p[0], p[1])} of ${p[1]}`)] : h('p.sub.center', null, `Worth ${G.XP.badge} XP.`)] });
  }

  // A remark on a page, from your character if you have one.
  function says(text, how = 'calm') {
    const on = playing();
    return h('section.says', { id: 'says' }, on ? h('button.says-face', { 'aria-label': `${nameOf()}’s room`, onclick: () => A.open('den') }, X.bust(game().who, how)) : icon('sparkles'), h('p.private', null, text));
  }

  // ── Winning things ─────────────────────────────────────────
  let busy = false, queue = [], waiting = 0;
  // Hands out whatever has been earned, then celebrates it.
  async function check() {
    if (busy || !state.ready || !playing()) return;
    const step = G.advance(A.transactions(), state.settings, today());
    if (!step) return;
    busy = true;
    try {
      await A.save({ game: step.game });
      queue.push(...step.news);
      if (step.news.length) celebrate();
      else if (step.yesterday === 'good') toast(`+${G.XP.day} XP. Yesterday stayed within budget.`);
      else if (step.yesterday === 'over') toast('Yesterday went over. That cost a heart.');
    } catch { /* offline: the same things are found again next time */ }
    busy = false;
  }
  // Never on top of something you're in the middle of.
  function celebrate() {
    clearTimeout(waiting);
    waiting = setTimeout(() => {
      if (!queue.length) return;
      if (document.querySelector('dialog[open]')) { celebrate(); return; }
      const news = queue, r = read();
      queue = [];
      const level = news.filter(n => n.type === 'level').pop(), wins = news.filter(n => n.xp && n.type !== 'badge'), badges = news.filter(n => n.type === 'badge');
      const xp = news.reduce((a, n) => a + (n.xp || 0), 0);
      const title = level ? `Level ${level.level}!` : wins.length ? wins[0].text : badges.length === 1 ? 'New badge!' : badges.length ? `${badges.length} new badges!` : 'New for the room!';
      const line = (art, text, sub, end) => h('li', null, h('div.row', null, h('span.art', null, art), h('span.row-main', null, h('span.row-title', null, text), sub && h('span.sub', null, sub)), end && h('span.pixel', null, end)));
      const ART = { debt: ['chain', 1], payday: ['calendar', 0], goal: ['piggy', 1], quest: ['scroll', 1] };
      const won = A.sheet({ id: 'won', title, submit: 'Nice', onSubmit: () => null, body: [
        h('div.hurrah', null, X.portrait(r.who, 'happy')),
        xp > 0 && h('p.pixel.xp-won', null, `+${xp} XP`),
        list([
          ...wins.map(n => line(X.badge(...ART[n.type]), n.text, null, `+${n.xp}`)),
          ...badges.map(n => line(X.badge(n.art, n.tint), n.text, n.sub, `+${n.xp}`)),
          ...news.filter(n => n.type === 'item').map(n => line(X.piece(n.id), n.text, 'New in the room')),
          ...news.filter(n => n.type === 'character').map(n => line(X.portrait(n.id, 'happy'), n.text, 'Can move in any time')),
        ])] });
      won.dlg.querySelector('h2').classList.add('pixel');
      A.confetti();
    }, 700);
  }

  A.play = { tapRoom, says, playing, game, room, hud, questCard, pickCard, setupStep, check, put, nameOf, portrait: () => X.portrait(game().who, 'happy') };
  A.screens.den = den;
})(window.App);
