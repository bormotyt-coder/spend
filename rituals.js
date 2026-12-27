// ═══════════════════════════════════════════════════════════════
// Three habits worth having, each a page of its own:
//   worth   swipe through what you bought: worth it, or not?
//   wishes  things you want, on ice until you've slept on it
//   road    what your account will hold each day until payday
// The sums are in habits.js.
// ═══════════════════════════════════════════════════════════════
(function (A) {
  'use strict';
  const { L, T, S, state, h, svg, icon, today, shortDate, dayName, money, whole, wholeUp, amount, amountFrom, category, badge, logo, heading, segmented, field, input, moneyInput, toast } = A;
  const { row, txRow, list, calm, plural, mark, dueMark, more, empty, counting } = A.kit;
  const H = window.SpendHabits;
  const disc = (ic, hue) => h('span.badge', { style: { '--ch': String(hue) } }, icon(ic));
  const top = (name, right) => h('div.title-row.page-title', null, h('button.round', { id: 'back', 'aria-label': 'Back', onclick: () => A.back() }, icon('left')), h('h1', null, name), right);
  const big = (label, value, note) => h('div.hero-main', null, h('p.hero-label', null, label), h('p.hero-number.small', { id: 'page-total' }, value), note && h('p.hero-message.private', null, note));
  const card = (id, ic, name, ...body) => h('section.card.stack', { id }, heading(ic, name), body);
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
  const today_ = (d) => dayName(d).replace(/^(Today|Tomorrow|Yesterday)$/, (w) => w.toLowerCase());

  // "1.3 days of work, or 4 days of your daily amount", as far as either is known.
  function heft(n) {
    const start = A.periodOf(today()), st = L.today(A.transactions().filter((t) => A.periodOf(t.date) === start), state.settings, today()), days = H.workdays(n, state.settings.salary), daily = st && st.daily > 0 ? n / st.daily : null;
    const say = (x) => x < 1 ? null : x < 10 ? String(Math.round(x * 10) / 10) : String(Math.round(x)), of = (x, unit) => say(x) && `${say(x)} ${say(x) === '1' ? 'day' : 'days'} of ${unit}`;
    const parts = [daily && of(daily, 'your daily amount'), days && of(days, 'work')].filter(Boolean);
    return parts.length ? `That’s ${parts.join(', or ')}.` : '';
  }

  // ── Was it worth it? ───────────────────────────────────────
  // Saved on the purchase itself, so it follows it everywhere.
  async function judge(t, worth) {
    const at = state.rows.findIndex((r) => r.id === t.row.id);
    if (at < 0) return;
    const old = state.rows[at], edits = Object.assign({}, old.edits);
    if (worth === null) delete edits.worth; else edits.worth = worth;
    state.rows = state.rows.map((r, i) => i === at ? Object.assign({}, old, { edits }) : r);
    try { await S.update(t.row.id, { edits }); S.remember(state.rows, state.settings); }
    catch (e) { state.rows = state.rows.map((r) => r.id === old.id ? old : r); toast(e.message); }
  }

  function deck(waiting) {
    const pile = waiting.slice(0, 20), stack = h('div.deck', { id: 'deck' }), count = h('p.sub.center', { id: 'deck-count', 'aria-live': 'polite' }), done = [];
    const undo = h('button.round', { id: 'deck-undo', 'aria-label': 'Go back one', hidden: true, onclick() { const t = done.pop(); if (!t) return; judge(t, null); pile.unshift(t); draw(); } }, icon('refresh'));
    const face = (t, k) => h(`div.deck-card${k ? '' : '.first'}`, { style: { '--k': String(k) }, 'aria-hidden': k ? 'true' : null },
      h('span.stamp.no', { 'aria-hidden': 'true' }, 'Nope'), h('span.stamp.yes', { 'aria-hidden': 'true' }, 'Worth it'),
      mark(t.merchant, t.category), h('b', null, calm(t.merchant) || category(t.category).name), h('span.deck-price.private', null, amount(t.amount, { currency: t.currency })),
      h('span.sub', null, `${dayName(t.date)}${t.note ? `, ${t.note}` : ''}`));
    function answer(worth) {
      const t = pile.shift(), n = stack.querySelector('.first');
      if (!t || !n) return;
      done.push(t);
      A.feel.tick();
      A.sound.play(worth ? 'yes' : 'no');
      judge(t, worth);
      if (A.calm()) { draw(); return; }
      n.classList.remove('first', 'held'); n.classList.add('gone');
      const x = (n.dataset.x || 0) / 1;
      n.animate([{ translate: `${x}px 0`, rotate: `${x / 18}deg`, opacity: 1 }, { translate: `${worth ? 420 : -420}px 30px`, rotate: `${worth ? 24 : -24}deg`, opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.3, 0, .8, .6)', fill: 'both' }).finished.then(() => n.remove(), () => n.remove());
      draw(n);
    }
    function hold(n) {
      let from = null, x = 0, at = 0, speed = 0;
      const put = () => { n.dataset.x = String(x); n.style.translate = `${x}px 0`; n.style.rotate = `${x / 18}deg`; n.style.setProperty('--yes', String(Math.max(0, Math.min(1, x / 90)))); n.style.setProperty('--no', String(Math.max(0, Math.min(1, -x / 90)))); };
      n.addEventListener('pointerdown', (ev) => { from = ev.clientX; at = ev.timeStamp; speed = 0; n.classList.add('held'); n.setPointerCapture(ev.pointerId); });
      n.addEventListener('pointermove', (ev) => { if (from === null) return; const was = x; x = ev.clientX - from; if (ev.timeStamp > at) speed = (x - was) / (ev.timeStamp - at); at = ev.timeStamp; put(); });
      const drop = () => {
        if (from === null) return;
        from = null; n.classList.remove('held');
        if (Math.abs(x) > 95 || (Math.abs(x) > 35 && Math.abs(speed) > .5 && Math.sign(speed) === Math.sign(x))) answer(x > 0);
        else { x = 0; put(); }
      };
      n.addEventListener('pointerup', drop);
      n.addEventListener('pointercancel', () => { from = null; x = 0; n.classList.remove('held'); put(); });
    }
    function draw(leaving) {
      undo.hidden = !done.length;
      count.textContent = pile.length ? `${pile.length} to go` : '';
      if (!pile.length) { setTimeout(() => { A.save({ worthOn: today() }).catch(() => {}); if (done.length > 2) A.confetti(); }, leaving ? 320 : 0); stack.replaceChildren(...(leaving ? [leaving] : [])); return; }
      const cards = pile.slice(0, 3).map(face);
      hold(cards[0]);
      stack.replaceChildren(...cards.reverse(), ...(leaving ? [leaving] : []));
    }
    draw();
    return h('section.card.deck-box', { id: 'judge', 'aria-label': 'Was it worth it?' }, stack, count, h('div.deck-acts', null,
      h('button.judge.no', { id: 'worth-no', onclick: () => answer(false) }, icon('thumbdown'), 'Not worth it'), undo, h('button.judge.yes', { id: 'worth-yes', onclick: () => answer(true) }, icon('thumbup'), 'Worth it')));
  }
  A.pages.worth = () => {
    const all = A.transactions(), waiting = H.unasked(all, today()), v = H.verdict(all.filter((t) => T.daysBetween(t.date, today()) <= 90)), worst = v.no.shops[0];
    const share = v.count ? Math.round(v.no.total / Math.max(1, v.no.total + v.yes.total) * 100) : 0;
    return {
      bar: v.count ? { names: { judge: 'Cards', shops: 'Shops', list: 'All of them' } } : false,
      head: [top('Was it worth it?'), v.count ? big('You’d take back', counting('regret', Math.round(v.no.total)), v.no.count ? `${share}% of what you’ve judged in the last 90 days` : 'Nothing so far. Good taste.')
        : h('p.hero-message', null, 'Swipe right if you’d buy it again, left if you wouldn’t. I’ll remember which shops let you down.')],
      body: [
        waiting.length > 0 ? deck(waiting) : !v.count ? empty('thumbup', 'Nothing to judge yet', 'Come back once you’ve bought a few things.') : null,
        worst && worst.count > 1 && A.play.says(`${plural(worst.count, 'regret')} at ${calm(worst.name)}, ${money(worst.total)} in all. Next time you add something from there, I’ll remind you.`, 'worried'),
        v.no.shops.length > 0 && card('shops', 'thumbdown', 'What let you down', list(v.no.shops.slice(0, 6).map((x) => row({ lead: mark(x.name, x.category), title: calm(x.name), sub: plural(x.count, 'regret'), end: amount(x.total), onclick: () => A.open('shop', x.key) })))),
        v.no.list.length > 0 && card('list', 'receipt', 'You said no to these', h('p.sub', null, 'Changed your mind? Tap one.'), list(v.no.list.slice(0, 25).map(txRow))),
        v.yes.count > 0 && h('p.sub.center.private', null, `${plural(v.yes.count, 'purchase')} worth it, ${money(v.yes.total)}.`),
      ],
    };
  };
  // Asked for on Home once a week, when there's enough to make it worth your time.
  function worthCard() {
    const n = H.unasked(A.transactions(), today()).length, last = state.settings.worthOn;
    if (n < 5 || (last && T.daysBetween(last, today()) < 7)) return null;
    return h('section.card', { id: 'worth-card' }, h('button.recap-play', { id: 'worth-start', onclick: () => A.open('worth') }, disc('thumbup', 155),
      h('span.row-main', null, h('b', null, 'Was it worth it?'), h('span.sub', null, `${plural(n, 'purchase')} to swipe through`)), icon('right')),
    h('button.quiet', { id: 'worth-later', onclick: () => A.save({ worthOn: today() }).catch((e) => toast(e.message)) }, 'Not this week'));
  }

  // ── Sleep on it ────────────────────────────────────────────
  const put = (w) => { const all = state.settings.wishes || []; return A.save({ wishes: all.some((x) => x.id === w.id) ? all.map((x) => x.id === w.id ? w : x) : [...all, w] }); };
  const act = (run) => async () => { try { await run(); } catch (e) { toast(e.message); } };
  const patch = (w, changes) => put(Object.assign({}, (state.settings.wishes || []).find((x) => x.id === w.id) || w, changes));
  // Frozen things sit in a block of ice that melts as the day gets closer.
  function ice(w) {
    const all = Math.max(1, T.daysBetween(w.on, w.until)), left = Math.max(0, Math.min(1, T.daysBetween(today(), w.until) / all));
    return h('span.ice', { style: { '--ice': String(left) } }, logo(w.name, disc('gift', 215)));
  }
  function wishSheet(w, preset = {}) {
    const s = state.settings, x = w || preset, payday = L.shiftPeriod(A.periodOf(today()), 1);
    let wait = '3';
    const price = moneyInput('amount', x.amount, { 'aria-label': 'Price', class: 'big-input', oninput: () => weigh() }), note = h('p.sub.center.private', { id: 'wish-heft', 'aria-live': 'polite' });
    const weigh = () => { const n = amountFrom(price.value, s.currency); note.textContent = n ? heft(n) : ''; };
    weigh();
    const waits = [['1', '1 day'], ['3', '3 days'], ['7', 'A week'], T.daysBetween(today(), payday) > 1 && ['payday', 'Payday']].filter(Boolean);
    A.sheet({
      id: 'wish', title: w ? 'On ice' : 'Sleep on it',
      body: [h('div.big-amount', null, h('span.cur', null, s.currency), price), note,
        field('What is it?', input('name', { value: x.name || '', maxlength: 40, placeholder: 'Shoes, headphones…' })),
        h('div.field', null, h('span', null, w ? 'Ask me again in' : 'Ask me in'), segmented(waits, wait, (v) => { wait = v; }, 'How long to wait'))],
      submit: w ? 'Save' : 'Freeze it',
      async onSubmit(e) {
        const n = amountFrom(price.value, s.currency), name = e.name.value.trim();
        if (n === null) return 'Enter a price above zero.';
        if (!name) return 'What do you want to buy?';
        const until = wait === 'payday' ? payday : L.addDays(today(), Number(wait));
        await put(Object.assign({ id: newId(), state: 'waiting' }, w, { name, amount: n, on: today(), until }));
        A.burst('snow');
        toast(`Frozen. I’ll ask you again ${/^\d/.test(dayName(until)) ? 'on ' : ''}${today_(until)}.`);
      },
      remove: w && (async () => {
        const before = state.settings.wishes;
        await A.save({ wishes: before.filter((y) => y.id !== w.id) });
        setTimeout(() => toast('Deleted', { label: 'Undo', run: act(() => A.save({ wishes: before })) }), 0);
      }),
    });
  }
  // The question itself, once it has thawed.
  function thawed(w) {
    const skip = act(async () => { await patch(w, { state: 'skipped', done: today() }); A.confetti(); toast(`${money(w.amount)} still yours.`, { label: 'Undo', run: act(() => patch(w, { state: 'waiting', done: undefined })) }); });
    return h('section.card.thawed', { 'data-wish': w.id }, h('div.way-top', null, ice(w), h('span.row-main', null, h('b', null, `Still want ${w.name}?`), h('span.sub.private', null, `${money(w.amount)}. You wanted it ${today_(w.on)}.`))),
      heft(w.amount) && h('p.sub.private', null, heft(w.amount)),
      h('div.pair', null, h('button.primary', { 'data-act': 'skip', onclick: skip }, 'No, skip it'),
        h('button', { 'data-act': 'buy', onclick: () => A.sheets.entry(null, { amount: w.amount, merchant: w.name, after: () => patch(w, { state: 'bought', done: today() }) }) }, 'I bought it')),
      h('button.link', { 'data-act': 'wait', onclick: act(async () => { await patch(w, { until: L.addDays(today(), 3) }); toast('Back on ice for 3 days.'); }) }, 'Ask me again in 3 days'));
  }
  const wishCard = () => H.ready(state.settings, today()).slice(0, 1).map(thawed);
  A.pages.wishes = () => {
    const s = state.settings, on = H.waiting(s), hot = H.ready(s, today()), cold = on.filter((w) => !hot.includes(w)), past = (s.wishes || []).filter((w) => w.state !== 'waiting').sort((a, b) => (b.done || '').localeCompare(a.done || '')), skipped = past.filter((w) => w.state === 'skipped').length;
    return {
      bar: past.length || on.length > 3 ? {} : false,
      head: [top('Sleep on it', h('button.round', { id: 'add-wish', 'aria-label': 'Freeze something', onclick: () => wishSheet() }, icon('plus'))),
        past.length ? big('Kept by waiting', counting('kept', Math.round(H.kept(s))), `You skipped ${skipped} of ${plural(past.length, 'thing')}`) : h('p.hero-message', null, 'Want something? Put it on ice first. Most of it stops mattering in three days.')],
      body: [
        hot.map(thawed),
        cold.length > 0 && card('frozen', 'snow', 'On ice', list(cold.map((w) => row({ lead: ice(w), title: w.name, sub: `Thaws ${today_(w.until)}`, end: amount(w.amount), onclick: () => wishSheet(w) })))),
        !on.length && empty('snow', 'Nothing on ice', 'Next time you’re about to buy something you hadn’t planned, freeze it here instead.'),
        h('button.wide.primary', { id: 'freeze', onclick: () => wishSheet() }, icon('snow'), 'Freeze something'),
        past.length > 0 && card('decided', 'check', 'Decided', list(past.slice(0, 20).map((w) => row({ lead: disc(w.state === 'skipped' ? 'piggy' : 'receipt', w.state === 'skipped' ? 155 : 25), title: w.name, sub: `${w.state === 'skipped' ? 'Skipped' : 'Bought'} ${today_(w.done || w.until)}`, end: amount(w.amount, { cls: w.state === 'skipped' ? 'in' : '' }) })))),
      ],
    };
  };

  // ── Road to payday ─────────────────────────────────────────
  const MODES = [['plan', 'On plan'], ['usual', 'As usual'], ['none', 'Buy nothing']];
  const EVENT = { salary: ['salary', 150], savings: ['piggy', 155], card: ['card', 15] };
  const eventMark = (e) => EVENT[e.kind] ? disc(...EVENT[e.kind]) : dueMark(e);
  const eventGo = (e) => ({ card: () => A.open('account', 'card'), salary: () => A.show('plan', { planTab: 'money' }), savings: () => A.open('savings') })[e.kind] || (() => A.open(e.kind, e.id));
  function roadChart(r) {
    const days = r.days.filter((d) => d.date < r.payday);
    if (days.length < 3) return null;
    const W = 320, HT = 150, n = days.length, values = [r.from, ...days.map((d) => d.balance)], hi = Math.max(1, ...values), lo = Math.min(0, ...values), span = hi - lo;
    const px = (i) => i / n * W, py = (v) => 10 + (hi - v) / span * (HT - 16);
    // Bills are cliffs; the days between them slope.
    let d = `M0 ${py(r.from).toFixed(1)}`;
    days.forEach((x, i) => { for (const e of x.events) d += ` V${py(e.after).toFixed(1)}`; d += ` L${px(i + 1).toFixed(1)} ${py(x.balance).toFixed(1)}`; });
    const low = days.reduce((a, x) => x.balance < a.balance ? x : a), li = days.indexOf(low), under = lo < 0;
    const cursor = svg('line', { class: 'cursor', y1: 0, y2: HT, x1: -9, x2: -9 }), dot = svg('circle', { class: 'dot', r: 4.5, cx: 0, cy: py(r.from) });
    const chart = svg('svg', { viewBox: `0 0 ${W} ${HT}`, class: `line-chart road${under ? ' under' : ''}`, role: 'img', 'aria-label': `From ${money(r.from)} today to ${money(r.eve)} the day before payday. Lowest: ${money(low.balance)} on ${shortDate(low.date)}.` },
      svg('path', { class: 'fall', d: `${d} V${py(0).toFixed(1)} H0 Z` }), svg('line', { class: 'axis', x1: 0, x2: W, y1: py(0), y2: py(0) }), svg('path', { class: 'mine', d }),
      ...days.flatMap((x, i) => x.events.length ? [svg('rect', { class: 'post', x: px(i) - 2.5, y: HT - 7, width: 5, height: 7 })] : []), cursor, dot);
    const caption = h('p.chart-caption.private', { id: 'road-caption' });
    const at = (i) => { const x = days[i]; dot.setAttribute('cx', px(i + 1)); dot.setAttribute('cy', py(x.balance)); caption.textContent = `${dayName(x.date)}: ${money(Math.round(x.balance))}${x.events.length ? `, after ${x.events.map((e) => e.name).join(' and ')}` : ''}`; };
    const rest = () => { cursor.style.opacity = 0; at(li); };
    let was = -1;
    const read = (ev) => { const b = chart.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.floor((ev.clientX - b.left) / b.width * n))); if (i !== was) { was = i; A.feel.tick(); } cursor.style.opacity = 1; cursor.setAttribute('x1', px(i + 1)); cursor.setAttribute('x2', px(i + 1)); at(i); };
    chart.addEventListener('pointerdown', (ev) => { chart.setPointerCapture(ev.pointerId); read(ev); });
    chart.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse' || ev.buttons) read(ev); });
    for (const e of ['pointerup', 'pointercancel', 'pointerleave']) chart.addEventListener(e, rest);
    rest();
    return h('section.card', { id: 'road-chart' }, heading('flag', 'Between now and payday'), caption, chart, h('div.ends', null, h('span', null, 'Today'), h('span.goal-post', null, icon('flag'), `Payday, ${shortDate(r.payday)}`)));
  }
  A.pages.road = (mode = 'plan') => {
    const s = state.settings, all = A.transactions(), r = H.road(all, s, today(), mode, 4);
    const pick = segmented(MODES, mode, (v) => { state.page = { name: 'road', id: v }; A.render(); }, 'If I spend');
    if (!r) return { bar: false, head: [top('Road to payday')], body: [empty('bank', 'I need your debit balance first', 'Then I can show what it does each day until payday.', h('button', { onclick: () => A.sheets.money() }, 'Add it'))] };
    const before = r.days.filter((d) => d.date < r.payday), after = r.days.filter((d) => d.date >= r.payday), due = before.flatMap((d) => d.events), then = after.flatMap((d) => d.events);
    const low = before.length ? before.reduce((a, d) => d.balance < a.balance ? d : a) : r.low, bad = low.balance < 0, small = r.eve !== null ? Math.round((r.end - r.eve - then.reduce((a, e) => a + e.amount, 0)) * 100) / 100 : 0;
    const bal = L.balances(all, s).debit, out = -due.reduce((a, e) => a + e.amount, 0), rowOf = (e) => row({ lead: eventMark(e), title: e.name, sub: dayName(e.date), end: h('span.end', null, amount(e.amount), h(`span.sub.private${e.after < 0 ? '.worse' : ''}`, null, `${whole(e.after)} left`)), onclick: eventGo(e) });
    const line = (text, n, cls = '') => h(`div.sum-row${cls}`, null, h('span', null, text), amount(Math.round(n * 100) / 100));
    const tail = after[after.length - 1];
    return {
      bar: { label: 'Lowest before payday', value: amount(Math.round(low.balance)), bad, names: { 'road-chart': 'The road', due: 'Bills', then: 'After payday' } },
      head: [top('Road to payday'), big('Your account’s lowest point', counting('road-low', Math.round(low.balance)), `${dayName(low.date)}. Payday is ${today_(r.payday)}.`), pick],
      body: [
        A.play.says(bad ? `Your account runs out on ${shortDate(before.find((d) => d.balance < 0).date)}, and it’s ${wholeUp(-low.balance)} short at its worst. ${mode === 'none' ? 'That’s without buying anything. Move money in, or move a bill.' : `Buy nothing you don’t need until ${shortDate(r.payday)}.`}`
          : mode === 'none' ? `Buy nothing and you’d still have ${whole(r.eve ?? r.from)} when your salary lands.`
            : mode === 'usual' ? `You’ve been spending about ${whole(r.usual)} a day. Keep that up and you reach payday with ${whole(r.eve ?? r.from)}.`
              : low.balance < 50 ? 'Stick to your daily amount and you’ll just make it. There’s no slack.' : `Stick to your daily amount and you’ll reach payday with ${whole(r.eve ?? r.from)} in the account.`, bad ? 'sad' : low.balance < 50 ? 'worried' : 'happy'),
        roadChart(r),
        due.length > 0 && card('due', 'calendar', 'Leaving before payday', h('p.sub.private', null, `${money(out)} in ${plural(due.length, 'payment')}.`), list(due.map(rowOf))),
        card('then', 'salary', 'When your salary lands', then.some((e) => e.kind === 'salary') ? h('div.sum', null, line('Left the day before', r.eve ?? r.from), then.map((e) => line(e.name, e.amount)), Math.abs(small) >= 1 && line('Day-to-day spending', small), line(`Left on ${shortDate(tail.date)}`, tail.balance, '.total'))
          : [h('p.sub', null, 'Add your salary and I can show what’s left once everything is paid.'), h('button.wide', { onclick: () => A.sheets.income() }, 'Add my salary')]),
        h('p.sub.center', { id: 'road-note' }, `A forecast, from ${bal.exact ? 'your bank’s last text' : 'your estimated balance'}. ${r.onCard > .02 ? 'What you put on your credit card leaves with the card bill. ' : ''}Rent, transfers and anything else not in your plan aren’t in it.`),
      ],
    };
  };

  A.rituals = { heft, judge, worthCard, wishCard, wish: wishSheet };
})(window.App);
