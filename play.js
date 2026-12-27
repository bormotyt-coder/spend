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
  const game = () => G.gameOf(state.settings);
  const playing = () => { const g = game(); return g.on && !!g.who; };
  const nameOf = (g = game()) => g.name || (G.CHARACTERS.find(c => c.id === g.who) || G.CHARACTERS[0]).name;
  const put = (changes) => A.save({ game: Object.assign(game(), changes) }).catch(e => toast(e.message));
  let memo = null;
  // Reading the whole history is only needed when something has changed.
  function read() {
    if (!memo || memo.rows !== state.rows || memo.settings !== state.settings || memo.day !== today()) {
      memo = { rows: state.rows, settings: state.settings, day: today(), value: G.read(A.transactions(), state.settings, today()) };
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
      if (canvas.isConnected) current = X.scene(canvas, { who: r.who, mood: m, sky: sky(m), items: r.room, trophies: r.wins.debt, step: kept ? kept.step : 0, frame: kept ? kept.frame : 0 });
    });
    return box;
  }
  const hearts = (n) => h('span.hearts', { role: 'img', 'aria-label': `${n} of ${G.FULL} hearts` }, Array.from({ length: G.FULL }, (_, i) => X.heart(i < n)));
  const xpBar = (r) => h('span.xp', { role: 'img', 'aria-label': `${r.into} of ${r.step} XP to level ${r.level + 1}` }, h('i', { style: { width: `${Math.min(1, r.into / r.step) * 100}%` } }));

  // Sits between the greeting and the number.
  function hud() {
    const r = read();
    return h('button.hud', { id: 'open-den', 'aria-label': `${nameOf(r)}: level ${r.level}, ${r.left} of ${G.FULL} hearts. Open`, onclick: () => A.show('den') },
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
    const done = s.done || !!r.log[`quest:${q.start}`], next = dayName(L.addDays(q.start, 7));
    const left = s.daysLeft === 1 ? 'Last day' : `${s.daysLeft} days left`;
    return h('section.card.quest', { id: 'quest' }, h('div.quest-top', null, X.badge('scroll', done ? 1 : 0),
      h('div.row-main', null, h('span.pixel', null, 'Weekly quest'), h('strong.private', null, questText(q))), h('span.pixel.reward', null, done ? 'Done' : `+${G.XP.quest} XP`)),
    q.kind === 'cap' ? h('span.xp.long', { 'aria-hidden': 'true' }, h(`i${s.broken ? '.broken' : ''}`, { style: { width: `${Math.min(1, s.now / s.of) * 100}%` } }))
      : h('span.pips', { 'aria-hidden': 'true' }, Array.from({ length: s.of }, (_, i) => h(`i${i < (done ? s.of : s.now) ? '.on' : ''}`))),
    h('p.sub.private', null, done ? `Nice work. The next one starts ${next.replace(/^T/, 't')}.`
      : s.broken ? `${wholeUp(s.now - s.of)} over. A new one starts ${next.replace(/^T/, 't')}.`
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

  // ── The character's page ───────────────────────────────────
  function den() {
    const s = state.settings, r = read(), g = game(), now = A.periodOf(today());
    const st = L.today(A.transactions().filter(t => A.periodOf(t.date) === now), s, today());
    const name = h('input', { id: 'pet-name', value: g.name, maxlength: 14, placeholder: nameOf(Object.assign({}, g, { name: '' })), 'aria-label': 'Name', onchange: () => put({ name: name.value.trim() }) });
    const scene = room(st, 'button.scene', { id: 'poke', 'aria-label': `Poke ${nameOf()}`, onclick: () => { if (current) current.hop(); } });
    const tile = (art, title, text, on) => h(`div.prize${on ? '' : '.locked'}`, null, art, h('b', null, title), h('small', null, text));
    const wins = Object.keys(g.badges).length;
    return {
      cls: 'game', head: [h('div.title-row', null, h('button.round', { id: 'back', 'aria-label': 'Back', onclick: () => A.show('home') }, icon('left')), h('h1.pixel', { id: 'den-title' }, `${nameOf()}’s room`)), scene],
      body: [
        h('section.card.stats-game', { id: 'health' },
          h('div.stat-line', null, hearts(r.left), h('p.sub', null, !r.left ? 'Fainted. Two days in a row within budget will wake them.'
            : r.left === G.FULL ? 'Full health. A day over your amount costs a heart.' : 'A day over costs a heart. Two good days in a row win one back.')),
          h('div.stat-line', null, h('b.pixel.big', null, `Level ${r.level}`), xpBar(r)),
          h('p.sub', null, `${r.step - r.into} XP to level ${r.level + 1}. Every day within budget is worth ${G.XP.day}.`),
          h('dl.trio', null, [['Streak', r.streak], ['Best streak', r.best], ['Good days', r.good]].map(([k, n]) => h('div', null, h('dt', null, k), h('dd.pixel', null, String(n)))))),
        questCard(),
        h('section.card', { id: 'badges' }, heading('star', `Badges, ${wins} of ${G.BADGES.length}`),
          h('div.prizes', null, G.BADGES.map(b => tile(X.badge(b.art, b.tint), b.name, b.how, g.badges[b.id])))),
        h('section.card', { id: 'furniture' }, heading('home', `The room, ${r.room.length} of ${G.ITEMS.length}`),
          h('div.prizes', null, G.ITEMS.map(i => tile(X.piece(i.id), i.name, i.how || `Level ${i.level}`, r.room.includes(i.id))))),
        h('section.card', { id: 'cast' }, heading('family', 'Who lives here'), picker(g.who, r.level, (c) => put({ who: c.id, name: '' })), h('label.field', null, h('span', null, 'Name'), name)),
        h('section.card', { id: 'worth' }, heading('sparkles', 'What earns XP'), list([
          ['A day within budget', G.XP.day], ['A new badge', G.XP.badge], ['A weekly quest', G.XP.quest], ['A quarter of a savings goal', `${G.XP.goal[25]}+`], ['Reaching payday in budget', G.XP.payday], ['Clearing a debt', G.XP.debt],
        ].map(([text, n]) => h('li', null, h('div.row.slim', null, h('span.row-main', null, text), h('span.pixel', null, `+${n}`)))))),
        h('button.quiet', { id: 'game-off', onclick: () => put({ on: false }).then(() => { A.show('home'); toast('Game off. Turn it back on under You.'); }) }, 'Turn the game off'),
      ],
    };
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

  A.play = { playing, game, room, hud, questCard, pickCard, setupStep, check, put, nameOf, portrait: () => X.portrait(game().who, 'happy') };
  A.screens.den = den;
})(window.App);
