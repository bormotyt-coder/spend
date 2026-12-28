// ═══════════════════════════════════════════════════════════════
// The game on screen: the room in Home's header, hearts and level, the weekly
// quest, the character's own page, and what happens when you win something.
// ═══════════════════════════════════════════════════════════════
(function (A) {
  'use strict';
  const { L, T, state, h, icon, segmented, today, dayName, money, whole, wholeUp, category, heading, toast } = A;
  const G = window.SpendGame, X = window.SpendPixel, N = window.SpendAntics;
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
  // They're drawn a moment after the page is, so hold the space they had last time:
  // otherwise everything below jumps when you come back to a page.
  const tall = {};
  const hold = (canvas, k) => { canvas.style.height = `${tall[k + innerWidth] || (k === 'room' ? 156 : 46)}px`; };
  const held = (canvas, k) => { tall[k + innerWidth] = parseFloat(canvas.style.height); };
  let current = null;

  // ── What they're up to when you open the app ───────────────
  // A different one each time, to suit the hour, the date and your spending
  // (antics.js). Which ones you've had lately is remembered on this phone.
  const SEEN = 'spend_skits', AWAY_FOR = 2 * 60e3;
  let arrived = 0, due = true, showing = null, left = 0;
  const seen = () => { try { const x = JSON.parse(localStorage.getItem(SEEN) || '[]'); return Array.isArray(x) ? x : []; } catch { return []; } };
  const keep = (ids) => { try { localStorage.setItem(SEEN, JSON.stringify(ids.slice(-N.KEEP))); } catch { /* storage off */ } };
  function moment(st, r, m) {
    const at = new Date(), start = A.periodOf(today()), day = Number(today().slice(8)), month = Number(today().slice(5, 7)), hour = at.getHours();
    const mine = A.transactions().filter(t => t.kind === 'expense' && (t.date === today() || t.date === L.addDays(today(), -1) && t.category === 'fun'));
    const { ramadan, eid } = N.hijri(at), since = T.daysBetween(start, today());
    return { hour, date: day, month, weekday: at.getDay(), sincePayday: since, toPayday: since ? T.daysBetween(today(), L.shiftPeriod(start, 1)) : 0,
      mood: m, good: !!st && m === 'happy' && st.leftToday >= st.daily * .5, none: !!st && !st.spentToday, streak: r.streak, place: placeOf(r),
      hot: month > 4 && month < 11, ramadan, eid, fasting: ramadan && hour >= 5 && hour < 18,
      has: (id) => mine.some(t => t.category === id), big: mine.some(t => t.value >= Math.max(300, st ? st.daily * 1.5 : 0)) };
  }
  function pickSkit(m) {
    const ids = seen(), id = N.choose(m, ids);
    if (id) keep([...ids.filter(x => x !== id), id]);
    return id;
  }
  // Called once the room is on the page.
  function arrive(st, r, m) {
    if (m === 'faint' || !current) return;
    const c = moment(st, r, m), key = [m, c.toPayday, c.good].join();
    current.options.pickSkit = () => pickSkit(c);
    // What was saved here shows first. If the latest purchases change the picture
    // right after, so does what they're doing.
    const stale = showing && Date.now() - arrived < 5000 && key !== showing.key && current.skit === showing.id && !current.options.pokes;
    if (!due && !stale) return;
    if (stale) keep(seen().filter(x => x !== showing.id)); else arrived = Date.now();
    due = false;
    showing = { id: pickSkit(c), key };
    if (showing.id) current.perform(showing.id);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) left = Date.now(); else if (left && Date.now() - left > AWAY_FOR) due = true;
  });
  // Tapped in the middle of it. Counts as a pat, too.
  function poke() {
    const line = current.poke();
    A.sound.play('tap');
    if (game().daily?.on !== today() || game().daily.pets < 5) spend('pet');
    return line;
  }
  // On Home they borrow the speech bubble, then hand it back.
  let mutter = 0, muttered = null;                  // { text, until }
  function aside(text) {
    muttered = { text, until: Date.now() + Math.max(3400, text.length * 85) };
    borrow(true);
  }
  // Again after Home is redrawn, which saving the pat does.
  function borrow(fresh) {
    const bubble = $('message'), words = bubble?.querySelector('span');
    clearTimeout(mutter);
    if (!words || !muttered || muttered.until <= Date.now()) return;
    if (bubble.back) bubble.back();
    const was = words.textContent, blur = bubble.classList.contains('private'), bad = bubble.classList.contains('bad');
    bubble.style.minHeight = `${bubble.offsetHeight}px`;
    bubble.classList.remove('private', 'bad'); bubble.classList.add('aside');
    if (fresh) bubble.classList.add('pop');
    words.textContent = muttered.text;
    bubble.back = () => { words.textContent = was; bubble.classList.toggle('private', blur); bubble.classList.toggle('bad', bad); bubble.classList.remove('aside', 'pop'); bubble.style.minHeight = ''; bubble.back = null; };
    mutter = setTimeout(() => bubble.back && bubble.back(), muttered.until - Date.now());
  }

  function room(st, tag = 'button.scene', props = {}) {
    const r = read(), m = mood(st, r), canvas = h('canvas.px', { 'aria-hidden': 'true' });
    const box = h(tag, props, canvas);
    const kept = current && current.options;
    hold(canvas, 'room');
    // It has to be on the page before it can be measured.
    queueMicrotask(() => {
      if (canvas.isConnected) current = X.scene(canvas, Object.assign({}, kept && kept.who === r.who && kept.place === placeOf(r) ? kept : null, { held: null, who: r.who, mood: m, sky: sky(m), items: r.room, trophies: r.wins.debt,
        theme: theme(), wear: r.wear, wall: r.wall, floor: r.floor, layout: r.layout, place: placeOf(r) }));
      if (canvas.isConnected) { held(canvas, 'room'); arrive(st, r, m); borrow(); }
    });
    return box;
  }
  const theme = () => document.documentElement.dataset.theme;
  const placeOf = (r) => r.places.includes(r.place) ? r.place : 'home';
  // The landscape along the foot of the other tabs. Tap it and they jump.
  function strip(kind) {
    if (!playing()) return null;
    const canvas = h('canvas.px', { 'aria-hidden': 'true' });
    let v = null;
    hold(canvas, 'vista');
    const box = h('button.vista', { 'aria-label': `Say hi to ${nameOf()}`, onclick: () => v && v.hop() }, canvas);
    queueMicrotask(() => { if (canvas.isConnected) { const r = read(); v = X.vista(canvas, { kind, who: r.who, wear: r.wear, theme: theme(), mood: r.left ? 'happy' : 'sad' }); held(canvas, 'vista'); } });
    return box;
  }
  const coins = (n) => h('span.coins.pixel', { role: 'img', 'aria-label': plural(n, 'coin') }, X.badge('coin'), String(n));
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
  // The same, for the things in each of the other places.
  const AWAY = {
    rooftop: { lights: () => 'Party!', sofa: () => 'Best seat in the city. Free, too.', planter: () => 'It likes the view.', scope: () => { setTimeout(scope, 900); return 'Hold still. I see something…'; } },
    beach: { palm: () => 'Mind your head.', castle: () => 'Rent: zero. Service charge: also zero.', chair: () => 'Do nothing. It costs nothing.', crab: () => 'He pinches. So do I, but only pennies.' },
    camp: { sky: () => 'Make a wish. Wishes are free.', tent: () => 'Five stars. Well, five thousand.', rug: () => 'Come, sit. Tell me everything.', fire: () => pick(['Golden, not burnt. That’s the trick.', 'One for me. One for you. Both for me.'], said && said.text), kettle: () => 'Coffee. Homemade. AED 1, not 28.' },
    arcade: { sign: () => 'Lights!', claw: () => 'It’s rigged. It’s always rigged.', racer: () => 'Second place. Again.', prizes: () => { setTimeout(() => { state.denTab = 'shop'; if (state.tab === 'den') A.render(); }, 700); return 'Spend some coins? These ones don’t count.'; } },
  };
  // Through the telescope.
  let sighted = -1;
  function scope() {
    if (document.querySelector('dialog[open]') || state.tab !== 'den') return;
    sighted = (sighted + 1) % 5;
    A.sheet({ id: 'scope', title: ['A ringed planet', 'The moon', 'A shooting star', 'The city', 'Oh. Hello.'][sighted], submit: 'Lovely', onSubmit: () => null, body: [X.sight(sighted),
      h('p.center', null, ['It has rings and no shops. Paradise.', 'Three days away. No delivery fee, no delivery.', 'Quick. Wish for a debt-free year.', 'All those lights. All those bills.', 'Someone’s having a cheaper weekend than us.'][sighted])] });
  }
  const LINKED = { medal: ['Every payday in budget goes up there.', ['Pay periods', 'periods']], trophy: ['One for each debt you’ve beaten.', ['Your debts', 'debts']], piggy: ['Heavy. In a good way.', ['Your savings', 'savings']] };
  // Taps in their own room: on them, on something, or on the floor.
  function touch(ev) {
    if (!current) return;
    const { id, x } = current.hit(ev);
    if (id === 'who') { if (current.options.mood === 'faint') { current.act('pet'); say(FAINTED); return; } if (current.skit) { say(poke()); return; } pet(); say(pick(VOICE[game().who].pet, said && said.text)); return; }
    if (id === 'floor') { current.go(x); return; }
    if (id === 'wall') return;
    if (current.options.place === 'arcade' && id === 'coin') { arcade(); return; }
    current.use(id);
    const away = AWAY[current.options.place];
    if (away) { if (away[id]) say(away[id]()); return; }
    if (LINKED[id]) say(...LINKED[id]); else if (TOUCH[id]) say(TOUCH[id]());
  }
  // On Home, a tap on them is a pat, or a surprise if they're busy. Anywhere else goes in.
  function tapRoom(ev) {
    if (!current || !ev.detail || current.hit(ev).id !== 'who' || current.options.mood === 'faint') { A.open('den'); return; }
    if (current.skit) aside(poke()); else pet();
  }
  function feed() {
    if (!read().treats || !current) return;
    if (!current.act('eat')) { say(FAINTED); return; }
    spend('feed'); say(VOICE[game().who].eat);
  }
  function arcade() {
    flush();
    A.arcade({ who: game().who, wear: game().wear, best: game().top || 0, onEnd(score) {
      const before = G.friendship(game()).points;
      spend('play', score);
      const up = G.friendship(game()).points - before;
      A.render();
      return up ? `Friendship +${up}.` : game().daily.play >= 10 ? 'That’s all the friendship for today.' : 'Catch 4 or more to grow your friendship.';
    } });
  }

  // ── The shop ───────────────────────────────────────────────
  // Outfits, wallpaper and floors, paid for with coins from good days.
  function shop(r) {
    const get = (kind, x) => {
      const g = game();
      if (G.owns(g, kind, x.id)) { put(G.use(g, kind, x.id, kind !== 'outfit' || g.wear[x.slot] !== x.id)); return; }
      const have = read().coins;
      if (x.price > have) { toast(`${x.price - have} more coins to go. A day within budget earns ${G.COINS.day}.`); return; }
      A.sheet({ id: 'buy', title: x.name, submit: `Get it for ${x.price} coins`, body: [h('div.hurrah', null, kind === 'outfit' ? X.portrait(g.who, 'happy', undefined, Object.assign({}, g.wear, { [x.slot]: x.id })) : X.swatch(kind, x.id, theme())), h('p.sub.center', null, `You’ll have ${plural(have - x.price, 'coin')} left. These are game coins, not money.`)],
        async onSubmit() {
          const changes = G.purchase(game(), kind, x.id, read().coins);
          if (!changes) return 'Not enough coins.';
          await A.save({ game: Object.assign(game(), changes) });
          A.confetti(); if (current) current.act('spin', 'star', 3); say(kind === 'outfit' ? pick(['How do I look?', 'Finally, some style.', 'I’m never taking this off.'], said && said.text) : 'It’s like a new place.');
        } });
    };
    const card = (kind, x) => {
      const owned = G.owns(r, kind, x.id), on = kind === 'outfit' ? r.wear[x.slot] === x.id : r[kind] === x.id;
      return h(`button.good${kind === 'outfit' ? '' : '.flat'}${owned ? '.owned' : x.price > r.coins ? '.dear' : ''}`, { 'data-id': `${kind}:${x.id}`, 'aria-pressed': String(on), 'aria-label': `${x.name}, ${on ? 'on' : owned ? 'yours' : plural(x.price, 'coin')}`, onclick: () => get(kind, x) },
        kind === 'outfit' ? X.portrait(r.who, 'calm', undefined, { [x.slot]: x.id }) : X.swatch(kind, x.id, theme()), h('span', null, x.name), h('span.price', null, on ? kind === 'outfit' ? 'Wearing' : 'Up now' : owned ? 'Yours' : [X.badge('coin'), String(x.price)]));
    };
    const goods = (kind, items) => h('div.goods', null, items.map(x => card(kind, x)));
    return [
      h('section.card', { id: 'wardrobe' }, heading('hanger', 'Outfits'), h('p.sub', null, 'Mix a hat, something on the face, a scarf and something on the back. Tap again to take it off.'),
        [...new Set(G.OUTFITS.map(x => x.set))].map(set => [h('h3.shop-set', null, set), goods('outfit', G.OUTFITS.filter(x => x.set === set))])),
      h('section.card', { id: 'walls' }, heading('image', 'Wallpaper'), goods('wall', G.WALLS)),
      h('section.card', { id: 'floors' }, heading('layers', 'Floors'), goods('floor', G.FLOORS)),
      h('section.card', { id: 'earn' }, heading('star', 'Earning coins'), list([['A day within budget', G.COINS.day], ['A weekly quest', G.COINS.quest], ['Reaching payday in budget', G.COINS.payday], ['Finishing a savings goal', G.COINS.goal], ['Clearing a debt', G.COINS.debt]]
        .map(([text, n]) => h('li', null, h('div.row.slim', null, h('span.row-main', null, text), h('span.pixel', null, `+${n}`)))))),
    ];
  }

  // ── Moving the furniture ───────────────────────────────────
  // While arranging, changes stay in `layout` until you press Done.
  let layout = null;
  function drag(box) {
    let id = null, x0 = 0, from = 0;
    box.addEventListener('pointerdown', (ev) => {
      if (!layout || !current) return;
      const hit = current.hit(ev, true).id;
      if (!X.movable(hit)) return;
      id = hit; x0 = ev.clientX; from = layout[id] || 0;
      box.setPointerCapture(ev.pointerId); current.hold(id);
    });
    box.addEventListener('pointermove', (ev) => { if (id) layout = current.slide(id, from + (ev.clientX - x0) / current.scale); });
    const drop = () => { if (id && current) current.hold(null); id = null; };
    box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop);
  }
  const nudge = (id, by) => { if (current) layout = current.slide(id, (layout[id] || 0) + by); };
  function rooms(r) {
    const here = placeOf(r), movable = r.room.filter(X.movable);
    const name = h('input', { id: 'pet-name', value: r.name, maxlength: 14, placeholder: nameOf(Object.assign({}, r, { name: '' })), 'aria-label': 'Name', onchange: () => put({ name: name.value.trim() }) });
    if (layout) return [h('section.card', { id: 'arrange' }, heading('sliders', 'Moving things'), h('p.sub', null, 'Drag furniture along the wall, or use the arrows.'),
      movable.map(id => h('div.mover', null, h('span.art', null, X.piece(id)), h('span.row-main', null, G.ITEMS.find(i => i.id === id).name),
        h('button.round', { 'aria-label': `Move ${id} left`, onclick: () => nudge(id, -6) }, icon('left')), h('button.round', { 'aria-label': `Move ${id} right`, onclick: () => nudge(id, 6) }, icon('right')))),
      h('div.pair', null, h('button', { id: 'arrange-reset', onclick() { layout = {}; if (current) { current.options.layout = {}; current.hold(null); } } }, 'Put it all back'), h('button.primary', { id: 'arrange-done', onclick() { const next = layout; layout = null; put({ layout: next }); } }, 'Done')))];
    return [
      h('section.card', { id: 'places' }, heading('map', 'Places'), h('div.places', null, G.PLACES.map(p => { const open = r.places.includes(p.id); return h(`button.place${open ? '' : '.locked'}`, { 'data-id': p.id, disabled: !open, 'aria-pressed': String(p.id === here), onclick: () => { put({ place: p.id }).then(upTop); } },
        X.scenery(p.id, theme()), h('span', null, h('b', null, p.name), h('span.sub', null, p.id === here ? 'You’re here' : open ? 'Tap to go' : p.how))); }))),
      h('section.card', { id: 'furniture' }, heading('home', `The room, ${r.room.length} of ${G.ITEMS.length}`),
        here === 'home' && movable.length > 0 && h('button.wide', { id: 'arrange-start', onclick() { layout = Object.assign({}, r.layout); A.render(); upTop(); } }, 'Move things around'),
        h('div.prizes', null, G.ITEMS.map(i => tile(X.piece(i.id), i.name, i.how || `Level ${i.level}`, r.room.includes(i.id), r.room.includes(i.id) && here === 'home' ? () => { upTop(); if (!current) return; current.use(i.id); if (LINKED[i.id]) say(...LINKED[i.id]); else if (TOUCH[i.id]) say(TOUCH[i.id]()); } : null)))),
      h('section.card', { id: 'cast' }, heading('family', 'Who lives here'), picker(r.who, r.level, (c) => { flush(); put({ who: c.id, name: '' }).then(upTop); }), h('p.sub', null, 'Each one has their own friendship, and it waits for you if you switch.'), h('label.field', null, h('span', null, 'Name'), name)),
      h('button.quiet', { id: 'game-off', onclick: () => put({ on: false }).then(() => { A.show('home'); toast('Game off. Turn it back on under You.'); }) }, 'Turn the game off'),
    ];
  }
  const upTop = () => $('screen').scrollTo({ top: 0, behavior: A.calm() ? 'auto' : 'smooth' });
  const tile = (art, title, text, on, onclick) => h(`${onclick ? 'button' : 'div'}.prize${on ? '' : '.locked'}`, { onclick }, art, h('b', null, title), h('small', null, text));

  // ── The character's page ───────────────────────────────────
  function den() {
    const s = state.settings, r = read(), g = game(), start = A.periodOf(today()), me = nameOf(), at = placeOf(r);
    const st = L.today(A.transactions().filter(t => A.periodOf(t.date) === start), s, today());
    if (state.denTab !== 'room' || at !== 'home') layout = null;
    if (!said || said.who !== g.who) said = { who: g.who, text: !r.left ? FAINTED : pick(VOICE[g.who].hello) };
    const scene = room(st, `button.scene${layout ? '.arranging' : ''}`, { id: 'poke', 'aria-label': `Pet ${me}`, onclick: (ev) => { if (!layout) touch(ev); } });
    if (layout) { drag(scene); const l = layout; queueMicrotask(() => { if (current) { current.options.layout = l; current.hold(null); } }); }
    const wins = Object.keys(g.badges).length, f = r.friend, awake = r.left > 0;
    const chip = (text, onclick, more) => h('button.chip', Object.assign({ onclick }, more), text);
    const place = G.PLACES.find(p => p.id === at);
    const bodies = {
      play: () => [
        h('div.quick', null, h('button', { id: 'feed', disabled: !r.treats, onclick: feed }, X.treat(g.who), r.treats ? `Treat (${r.treats})` : 'No treats'),
          h('button', { id: 'play', onclick: arcade }, X.badge('coin'), 'Coin catch'), h('button', { id: 'pet', onclick: () => { pet(); say(awake ? pick(VOICE[g.who].pet, said && said.text) : FAINTED); } }, X.heart(true), 'Pet')),
        h('button.primary.wide', { id: 'open-talk', onclick: () => A.open('talk') }, icon('message'), `Talk to ${me}`),
        h('section.card', { id: 'ask' }, heading('sparkles', 'Quick answers'), h('div.wrap.two', null, ASK.map(([q, answer]) => chip(q, () => { const [text, link, act] = answer(); if (current) current.act(act || 'talk'); say(text, link); upTop(); })))),
        h('section.card', { id: 'friend' }, heading('health', f.name), h('div.stat-line', null, h('b.pixel.big', null, `${f.level} of ${G.FRIEND.length}`), xpBar(f)),
          h('p.sub', null, f.top ? 'You two are inseparable.' : 'Pet, feed and play with them to learn the next trick. You earn a treat for every day in budget.'),
          h('div.wrap', null, G.TRICKS.map(t => t.at <= f.level ? chip(t.name, () => { if (current) current.act(t.id, 'star', 3); if (!awake) say(FAINTED); upTop(); }, { 'data-trick': t.id }) : h('button.chip', { disabled: true, 'data-trick': t.id }, icon('lock'), t.name)))),
      ],
      shop: () => shop(r),
      room: () => rooms(r),
      wins: () => [
        questCard(),
        h('section.card.stats-game', { id: 'health' }, heading('flame', 'Health and level'),
          h('div.stat-line', null, hearts(r.left), h('p.sub', null, !r.left ? 'Fainted. Two days in a row within budget will wake them.'
            : r.left === G.FULL ? 'Full health. A day over your amount costs a heart.' : 'A day over costs a heart. Two good days in a row win one back.')),
          h('div.stat-line', null, h('b.pixel.big', null, `Level ${r.level}`), xpBar(r)),
          h('p.sub', null, `${r.step - r.into} XP to level ${r.level + 1}. Every day within budget is worth ${G.XP.day}.`),
          h('dl.trio', null, [['Streak', r.streak], ['Best streak', r.best], ['Good days', r.good]].map(([k, n]) => h('div', null, h('dt', null, k), h('dd.pixel', null, String(n)))))),
        h('section.card', { id: 'badges' }, heading('star', `Badges, ${wins} of ${G.BADGES.length}`),
          h('div.prizes', null, G.BADGES.map(b => tile(X.badge(b.art, b.tint), b.name, g.badges[b.id] ? A.shortDate(g.badges[b.id]) : b.how, g.badges[b.id], () => aboutBadge(b))))),
        h('section.card', { id: 'worth' }, heading('sparkles', 'What earns XP'), list([
          ['A day within budget', G.XP.day], ['A new badge', G.XP.badge], ['A weekly quest', G.XP.quest], ['A quarter of a savings goal', `${G.XP.goal[25]}+`], ['Reaching payday in budget', G.XP.payday], ['Clearing a debt', G.XP.debt],
        ].map(([text, n]) => h('li', null, h('div.row.slim', null, h('span.row-main', null, text), h('span.pixel', null, `+${n}`)))))),
      ],
    };
    return {
      cls: 'game', head: [h('div.title-row', null, h('button.round', { id: 'back', 'aria-label': 'Back', onclick: () => A.back() }, icon('left')), h('h1.pixel', { id: 'den-title' }, at === 'home' ? `${me}’s room` : place.name), coins(r.coins)),
        h('div.hero-message.chat.private', { id: 'chat', role: 'status' }, h('span', null, said.text), said.link && chip(said.link[0], () => A.open(said.link[1], said.link[2]), { id: 'chat-link' })), scene],
      body: [segmented([['play', 'Play'], ['shop', 'Shop'], ['room', 'Room'], ['wins', 'Wins']], bodies[state.denTab] ? state.denTab : 'play', (v) => { state.denTab = v; A.render(); }, `${me}’s page`), ...(bodies[state.denTab] || bodies.play)()],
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
    return h('section.says', { id: 'says' }, on ? h('button.says-face', { 'aria-label': `${nameOf()}’s room`, onclick: () => A.open('den') }, X.bust(game().who, how, game().wear)) : icon('sparkles'), h('p.private', null, text));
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
      else if (step.yesterday === 'good') toast(`+${G.XP.day} XP and ${G.COINS.day} coins. Yesterday stayed within budget.`);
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
      const earned = wins.reduce((a, n) => a + (n.type !== 'goal' ? G.COINS[n.type] || 0 : n.xp === G.XP.goal[100] ? G.COINS.goal : 0), 0), place = news.find(n => n.type === 'place');
      const title = level ? `Level ${level.level}!` : wins.length ? wins[0].text : badges.length === 1 ? 'New badge!' : badges.length ? `${badges.length} new badges!` : place ? 'Somewhere new!' : 'New for the room!';
      const line = (art, text, sub, end) => h('li', null, h('div.row', null, h('span.art', null, art), h('span.row-main', null, h('span.row-title', null, text), sub && h('span.sub', null, sub)), end && h('span.pixel', null, end)));
      const ART = { debt: ['chain', 1], payday: ['calendar', 0], goal: ['piggy', 1], quest: ['scroll', 1] };
      const won = A.sheet({ id: 'won', title, submit: 'Nice', onSubmit: () => null, body: [
        h('div.hurrah', null, X.portrait(r.who, 'happy', undefined, r.wear)),
        xp > 0 && h('p.pixel.xp-won', null, `+${xp} XP${earned ? ` · +${earned} coins` : ''}`),
        list([
          ...wins.map(n => line(X.badge(...ART[n.type]), n.text, null, `+${n.xp}`)),
          ...badges.map(n => line(X.badge(n.art, n.tint), n.text, n.sub, `+${n.xp}`)),
          ...news.filter(n => n.type === 'place').map(n => line(X.scenery(n.id, theme()), n.text, 'New place. Go there from Room.')),
          ...news.filter(n => n.type === 'item').map(n => line(X.piece(n.id), n.text, 'New in the room')),
          ...news.filter(n => n.type === 'character').map(n => line(X.portrait(n.id, 'happy'), n.text, 'Can move in any time')),
        ])] });
      won.dlg.querySelector('h2').classList.add('pixel');
      A.confetti();
    }, 700);
  }

  A.play = { act: (...a) => current && current.act(...a), face: (how) => X.bust(game().who, how, game().wear), tapRoom, says, playing, game, room, hud, questCard, pickCard, setupStep, check, put, nameOf, wearing: () => game().wear, strip, faceNow: (st) => X.bust(game().who, mood(st, read()), game().wear), portrait: () => X.portrait(game().who, 'happy', undefined, game().wear) };
  A.screens.den = den;
})(window.App);
