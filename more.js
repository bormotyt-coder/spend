// ═══════════════════════════════════════════════════════════════
// Find anything, What if, and the story of a pay period.
// ═══════════════════════════════════════════════════════════════
(function (A) {
  'use strict';
  const { L, T, P, state, h, icon, today, shortDate, monthYear, periodName, dayName, money, whole, wholeUp, amount, amountFrom, sum, category, badge, logo, heading, segmented, moneyInput, toast, MONTHS } = A;
  const { view, row, txRow, list, calm, plural, spentOnly, mark, empty } = A.kit;
  const W = window.SpendWhatIf, X = window.SpendPixel, U = window.SpendPuppet;
  const disc = (ic, hue) => h('span.badge', { style: { '--ch': String(hue) } }, icon(ic));
  const top = (name, right) => h('div.title-row.page-title', null, h('button.round', { id: 'back', 'aria-label': 'Back', onclick: () => A.back() }, icon('left')), h('h1', null, name), right);
  const save = (changes) => A.save(changes).catch(e => toast(e.message));

  // ── Find ───────────────────────────────────────────────────
  // Everything the app can do, by what you'd call it. [name, icon, hue, other words, go]
  const go = { open: (...a) => () => A.open(...a), show: (...a) => () => A.show(...a), plan: (planTab) => () => A.show('plan', { planTab }), den: (denTab) => () => { state.denTab = denTab; A.open('den'); } };
  function places() {
    const game = A.play.playing();
    return [
      ['Right now', 'clock', [
        ['Your daily amount', 'calc', 155, 'safe to spend today how number worked out sums', go.open('daily')],
        ['Day by day', 'calendar', 45, 'streak over within no-spend average', go.open('days')],
        ['Balances', 'wallet', 225, 'debit credit card account owed money', go.plan('money')],
        ['What’s coming up', 'clock', 265, 'due bills payments renewals next', go.plan('bills')],
      ]],
      ['Ask', 'message', [
        [game ? `Talk to ${A.play.nameOf()}` : 'Ask about your money', 'message', 280, 'chat ai assistant question help afford change add', go.open('talk')],
      ]],
      ['Look back', 'chart', [
        ['Every purchase', 'list', 215, 'activity transactions history search calendar', go.show('activity')],
        ['Where the money goes', 'layers', 330, 'insights money flow categories trends shops', go.show('insights')],
        ['Pay period story', 'star', 45, 'recap summary highlights last month', () => A.story()],
        ['All pay periods', 'chart', 200, 'months compare average history', go.open('periods')],
        ['Was it worth it?', 'thumbup', 155, 'regret swipe judge good bad waste', go.open('worth')],
        ['Biggest purchases', 'trendup', 20, 'largest expensive', go.open('biggest')],
      ]],
      ['Plan ahead', 'target', [
        ['Road to payday', 'flag', 265, 'forecast balance last run out short future account predict', go.open('road')],
        ['Sleep on it', 'snow', 215, 'freeze wish want wait impulse later ice cool off', go.open('wishes')],
        ['What if I buy something?', 'calc', 145, 'afford tabby tamara save up price', go.open('whatif', 'buy')],
        ['What if I cut back?', 'trenddown', 95, 'save less cancel spend year', go.open('whatif', 'cut')],
        ['Debts & instalments', 'loans', 265, 'loan tabby tamara card car debt-free', go.open('debts')],
        ['Subscriptions', 'subs', 285, 'netflix renew cancel monthly', go.open('subs')],
        ['Savings goals', 'piggy', 155, 'target trip emergency fund', go.open('savings')],
        ['Limits', 'gauge', 70, 'cap budget category too fast', go.plan('goals')],
        ['Salary & bills', 'salary', 150, 'payday income utilities money home currency', () => A.sheets.income()],
      ]],
      ['Add', 'plus', [
        ['A purchase', 'receipt', 25, 'add expense spent type refund received', () => A.sheets.entry(null)],
        ['Paste bank texts', 'paste', 185, 'sms message copy', () => A.sheets.paste()],
        ['Automatic purchases', 'phone', 45, 'shortcut iphone automation connect bank texts apple pay key', () => A.sheets.shortcut()],
      ]],
      game && [A.play.nameOf(), 'sparkles', [
        ['Play together', 'game', 310, 'room pet feed treat tricks ask coin catch', go.den('play')],
        ['Shop', 'hanger', 45, 'coins outfits hats clothes wallpaper floor', go.den('shop')],
        ['Room & places', 'home', 25, 'furniture move decorate beach rooftop camp arcade character switch', go.den('room')],
        ['Quest & badges', 'star', 95, 'xp level hearts achievements health', go.den('wins')],
      ]],
      ['Settings', 'sliders', [
        ['Theme & background', 'palette', 330, 'colour dark light look neon sakura pattern', go.open('you')],
        ['Sounds', 'volume', 285, 'sound effects beep 8-bit music mute', go.open('you')],
        ['Your home screen', 'home', 230, 'cards order change layout', () => A.sheets.homeLayout()],
        ['Watch list', 'target', 15, 'keep an eye category', () => A.sheets.watchList()],
        ['How it talks to you', 'message', 200, 'tone blunt gentle voice', go.open('you')],
        ['Your categories', 'tag', 60, 'own custom new', go.open('you')],
        ['Account, export and reset', 'shield', 150, 'sign in out csv spreadsheet backup delete start over setup', go.open('you')],
      ]],
    ].filter(Boolean);
  }
  function found(q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean), hit = (...text) => { const all = text.join(' ').toLowerCase(); return words.every(w => all.includes(w)); };
    const s = state.settings, all = A.transactions(), right = icon('right');
    const chevron = () => right.cloneNode(true);
    const out = [];
    const screens = places().flatMap(([, , items]) => items).filter(([name, , , more]) => hit(name, more));
    if (screens.length) out.push(['Screens & settings', 'home', screens.slice(0, 6).map(([name, ic, hue, , run]) => row({ lead: disc(ic, hue), title: name, end: chevron(), onclick: run }))]);
    const plan = [
      ...(s.debts || []).filter(d => d.type !== 'cardbill' && hit(d.name, d.match || '', 'debt loan instalment')).map(d => row({ lead: logo(`${d.match || ''} ${d.name}`, badge(category('loans'))), title: d.name, sub: 'Debt or instalment', end: chevron(), onclick: go.open('debt', d.id) })),
      ...(s.subs || []).filter(x => hit(x.name, x.match || '', 'subscription')).map(x => row({ lead: mark(`${x.name} ${x.match || ''}`, 'subs'), title: x.name, sub: 'Subscription', end: amount(x.amount), onclick: go.open('sub', x.id) })),
      ...(s.goals || []).filter(g => hit(g.name, 'goal savings')).map(g => row({ lead: disc('target', 155), title: g.name, sub: 'Savings goal', end: chevron(), onclick: go.open('goal', g.id) })),
    ];
    if (plan.length) out.push(['In your plan', 'wallet', plan.slice(0, 8)]);
    const cats = A.categories().filter(c => hit(c.name));
    if (cats.length) out.push(['Categories', 'tag', cats.slice(0, 6).map(c => row({ lead: badge(c), title: c.name, end: chevron(), onclick: go.open('category', c.id) }))]);
    const shops = T.shops(all).filter(x => hit(x.name));
    if (shops.length) out.push(['Shops', 'shopping', shops.slice(0, 6).map(x => row({ lead: mark(x.name, x.category), title: calm(x.name), sub: plural(x.count, 'visit'), end: amount(x.total), onclick: go.open('shop', x.key) }))]);
    const txs = all.filter(t => t.kind !== 'ignored' && hit(t.merchant, t.note, t.amount, category(t.category).name));
    if (txs.length) out.push([plural(txs.length, 'transaction'), 'receipt', [...txs.slice(0, 6).map(txRow), txs.length > 6 && h('li', null, h('button.link', { onclick: () => A.show('activity', { query: q }) }, `See all ${txs.length}`))].filter(Boolean)]);
    return out;
  }
  A.screens.find = () => {
    const box = h('div.stack', { id: 'found' });
    const group = ([name, ic, rows]) => h('section.card.find-card', null, heading(ic, name), list(rows));
    const draw = () => {
      const q = state.find.trim(), got = q && found(q);
      box.replaceChildren(...(!q ? places().map(([name, ic, items]) => group([name, ic, items.map(([label, i, hue, , run]) => row({ lead: disc(i, hue), title: label, end: icon('right'), onclick: run }))]))
        : got.length ? got.map(group) : [empty('search', 'Nothing by that name', 'Try a shop, an amount, or what you want to do.')]));
    };
    const field = h('input', { type: 'search', id: 'find-box', placeholder: 'A shop, a setting, an amount…', 'aria-label': 'Find anything', value: state.find, autocomplete: 'off', oninput() { state.find = field.value; draw(); } });
    draw();
    return { head: [top('Find anything'), h('label.search', null, icon('search'), field)], body: [box] };
  };

  // ── What if ────────────────────────────────────────────────
  // Up to six pay periods: how tall each daily amount was, and is.
  function bars(before, after) {
    const most = Math.max(1, ...before.map(p => p.daily));
    return h('div.ahead-bars', { role: 'img', 'aria-label': before.slice(0, 6).map((p, k) => `${shortDate(p.start)}: ${whole(Math.max(0, p.daily))} a day becomes ${whole(Math.max(0, after[k]))}`).join('. ') },
      before.slice(0, 6).map((p, k) => { const hit = p.daily - after[k] > 0.5; return h(`span${after[k] < 0 ? '.none' : hit ? '.hit' : ''}`, null, h('span.box', { style: { '--was': `${Math.max(0, p.daily) / most * 100}%`, '--is': `${Math.max(after[k] < 0 ? .04 : 0, after[k] / most) * 100}%` } }, h('i')), MONTHS[Number(p.start.slice(5, 7)) - 1]); }));
  }
  const shift = (was, now) => h('div.shift.private', null, h('span.was', null, String(whole(Math.max(0, was))).replace(/^\D+/, '')), icon('right'), h(`span${now < 0 ? '.worse' : ''}`, null, amount(Math.max(0, Math.floor(now)))));

  function buying() {
    const s = state.settings, w = state.whatif, start = A.periodOf(today());
    const before = W.outlook(A.transactions().filter(t => A.periodOf(t.date) === start), s, today(), 13);
    if (!before) return [empty('calc', 'I need your salary first', 'Then I can show what any purchase does to your daily amount.', h('button', { onclick: () => A.sheets.income() }, 'Add it'))];
    const box = h('div.stack', { id: 'ways' });
    const price = moneyInput('price', w.price, { id: 'whatif-price', class: 'big-input', 'aria-label': 'Price', oninput() { w.price = price.value; draw(); } });
    function draw() {
      const n = amountFrom(price.value, s.currency);
      if (n === null) { box.replaceChildren(h('p.sub.center', null, 'Type a price to compare paying now, splitting it, and saving up.')); return; }
      const opts = { today: today(), payday: s.payday, cardDay: s.cardDay || 21, parts: Number(w.parts), months: Number(w.months) };
      const r = W.buy(before, n, opts), only = before.length < 2;
      const left = before[0].money, end = shortDate(L.shiftPeriod(start, 1));
      const [now, split, wait] = r.ways, best = only ? (now.fits ? 'now' : null) : r.best;
      const when = (way) => way.low.k === 0 ? `a day until ${end}` : `a day from ${shortDate(before[way.low.k].start)}`;
      const pick = (id, options, value) => segmented(options.map(x => [String(x), String(x)]), value, (v) => { w[id] = v; draw(); }, id === 'parts' ? 'Payments' : 'Paydays');
      const way = (x, ic, hue, title, line, control, ...acts) => h(`section.card.way${best === x.id ? '.best' : ''}`, { 'data-id': x.id }, h('div.way-top', null, disc(ic, hue), h('span.row-main', null, h('b', null, title), h('span.sub.private', null, line)), best === x.id && h('span.best-tag', null, 'Best fit')),
        control, shift(before[x.low.k].daily, x.low.d), h('p.sub', null, x.fits ? `${when(x)}${x.id === 'now' && n <= left ? `. That’s ${Math.round(n / Math.max(1, left) * 100)}% of what you have left.` : ', at the tightest point.'}` : x.id === 'now' ? `Not possible: it’s ${wholeUp(n - left)} more than you have until ${end}.` : 'Not possible: a payment would be more than you have that period.'),
        !only && bars(before, x.daily), h('div.pair', null, acts));
      const act = (text, run, id) => h('button.wide', { id, onclick: run }, text);
      box.replaceChildren(...[
        A.play.says(best === 'now' ? 'Easy. Just pay for it.' : best === 'split' ? 'Splitting it hurts least. But you’re still paying it next month.' : best === 'save' ? 'Wait for it. Future you will be smug about it.' : 'None of these work right now. Try a longer wait, or a smaller price.', best === 'now' ? 'happy' : best ? 'calm' : 'worried'),
        way(now, 'cash', 145, 'Pay now', `${money(n)} today`, null, act('I bought it', () => A.sheets.entry(null, { amount: n }), 'buy-now')),
        !only && way(split, 'layers', 285, 'Tabby or Tamara', `${money(split.first)} today, then ${money(split.each)} a month`, pick('parts', [3, 4, 6, 12], w.parts), act('I split it', () => A.sheets.entry(null, { amount: n, account: 'tabby', parts: Number(w.parts) }), 'buy-split')),
        !only && way(wait, 'piggy', 155, 'Save up first', `${money(wait.each)} from each of the next ${plural(Number(w.months), 'payday')}`, pick('months', [2, 3, 6, 12], w.months), act('Make it a goal', () => A.sheets.item('goal', null, { target: n, by: wait.by }), 'buy-save')),
      ].filter(Boolean));
    }
    draw();
    return [h('section.card', null, h('div.big-amount', null, h('span.cur', null, s.currency), price), h('button.link', { id: 'wish-this', onclick: () => A.rituals.wish(null, { amount: amountFrom(price.value, s.currency) }) }, icon('snow'), 'Not sure? Sleep on it')), box];
  }

  function cutting() {
    const s = state.settings, w = state.whatif, usual = W.usual(A.transactions(), s, today()).slice(0, 7), subs = [...(s.subs || [])].sort((a, b) => b.amount / (b.every === 'year' ? 12 : 1) - a.amount / (a.every === 'year' ? 12 : 1));
    if (!usual.length && !subs.length) return [empty('trenddown', 'Nothing to cut yet', 'Come back once you have a week or two of spending in here.', h('button', { onclick: () => A.sheets.paste() }, 'Paste bank texts'))];
    const total = h('div.hero-number.small.private', { id: 'cut-year' }), line = h('p.sub.private', { id: 'cut-line', 'aria-live': 'polite' });
    const apply = h('button.wide.primary', { id: 'cut-apply', async onclick() {
      const limits = Object.assign({}, state.settings.limits);
      for (const u of usual) if (w.cuts[u.category]) limits[u.category] = Math.max(10, Math.round(u.each * (1 - w.cuts[u.category]) / 10) * 10);
      try { await A.save({ limits }); A.burst('gauge'); toast('Limits set. I’ll tell you when you’re close.'); } catch (e) { toast(e.message); }
    } }, 'Turn these into limits');
    const draw = () => {
      const c = W.cut(usual, subs, w.cuts, w.dropped), goal = (s.goals || []).filter(g => L.goalSaved(g) < g.target)[0], left = goal && goal.target - L.goalSaved(goal);
      total.replaceChildren(amount(Math.round(c.year)));
      line.textContent = !c.year ? 'Slide something down to see what a year of it is worth.' : `${whole(c.month)} a month, or ${money(Math.round(c.day * 10) / 10)} more every day.${goal && c.month ? ` It would finish ${goal.name} in ${plural(Math.ceil(left / c.month), 'month')}.` : ''}`;
      apply.hidden = !Object.values(w.cuts).some(Boolean);
    };
    draw();
    return [
      h('section.card', { id: 'cut-total' }, heading('piggy', 'You’d keep, a year'), total, line, apply),
      usual.length > 0 && h('section.card', { id: 'cut-cats' }, heading('trenddown', 'Spend less on'), usual.map(u => {
        const c = category(u.category), out = h('span.end', null), at = Math.round((w.cuts[u.category] || 0) * 100);
        const say = (v) => out.replaceChildren(h('b', null, v ? `−${v}%` : 'As is'), h('span.sub.private', null, v ? `keeps ${whole(u.each * v / 100)}` : ''));
        const range = h('input', { type: 'range', min: 0, max: 100, step: 10, value: String(at), 'aria-label': `Cut ${c.name} by`, 'data-id': u.category, style: { '--at': `${at}%` }, oninput() { const v = Number(range.value); w.cuts[u.category] = v / 100; range.style.setProperty('--at', `${v}%`); say(v); draw(); } });
        say(at);
        return h('div.cut', null, h('div.cut-top', null, badge(c), h('span.row-main', null, h('span.row-title', null, c.name), h('span.sub.private', null, `Usually ${whole(u.each)}`)), out), range);
      })),
      subs.length > 0 && h('section.card', { id: 'cut-subs' }, heading('subs', 'Cancel'), list(subs.map(x => {
        const box = h('input', { type: 'checkbox', 'aria-label': `Cancel ${x.name}`, onchange() { w.dropped = box.checked ? [...w.dropped, x.id] : w.dropped.filter(id => id !== x.id); draw(); } });
        box.checked = w.dropped.includes(x.id);
        return h('li', null, h('label.row', null, mark(`${x.name} ${x.match || ''}`, 'subs'), h('span.row-main', null, h('span.row-title', null, x.name), h('span.sub.private', null, `${money(Math.round(x.amount * (x.every === 'year' ? 1 : 12)))} a year`)), box));
      }))),
    ];
  }
  A.pages.whatif = (id = 'buy') => ({
    head: [top('What if…'), segmented([['buy', 'I buy something'], ['cut', 'I cut back']], id, (v) => { state.page = { name: 'whatif', id: v }; A.render(true); }, 'What to try'), h('p.hero-message', null, id === 'buy' ? 'Nothing changes until you say so.' : 'Slide things down and see what you’d keep.')],
    body: id === 'buy' ? buying() : cutting(),
  });

  // ── The story of a pay period ──────────────────────────────
  const ENDING = {
    blunt: (left) => left === null ? 'That’s the lot.' : left >= 0 ? 'Do it again.' : 'Fix that this time.',
    gentle: (left) => left === null ? 'That’s the whole story.' : left >= 0 ? 'Lovely work. Really.' : 'It happens. This one’s a fresh start.',
    numbers: () => 'End of report.',
  };
  // Your character, moving, while they tell it.
  function teller(pose, mood) {
    const { who } = A.play.game(), wear = A.play.wearing(), c = h('canvas.px', { width: 40, height: 50, 'aria-hidden': 'true' }), ctx = c.getContext('2d');
    let f = 0;
    const draw = () => { ctx.clearRect(0, 0, 40, 50); ctx.drawImage(U.draw(who, pose, f, mood, wear), 0, 0); };
    draw();
    if (!A.calm()) { const timer = setInterval(() => { if (f > 2 && !c.isConnected) { clearInterval(timer); return; } f++; draw(); }, 110); }
    return c;
  }
  function slides(s) {
    const st = state.settings, out = [], add = (pose, mood, ...parts) => out.push({ pose, mood, parts });
    const more = s.before === null ? null : s.spent - s.before, big = s.biggest, top3 = s.cats.slice(0, 3), c = top3[0] && category(top3[0].category);
    add('wave', 'happy', h('p.sub', null, periodName(s.start)), h('h2', null, st.name ? `${st.name}, here’s ${s.running ? 'your pay period so far' : 'how it went'}.` : s.running ? 'Your pay period so far.' : 'Here’s how it went.'), h('p', null, `${plural(s.count, 'purchase')}, ${plural(s.days.length, 'day')}. Tap to go on.`));
    add(more > 0 ? 'think' : 'cheer', more > 0 ? 'worried' : 'happy', h('h2', null, 'You spent'), h('div.huge.private', null, amount(Math.round(s.spent))), h('p.private', null, more === null ? 'My first full look at you. I’ll have something to compare it with next time.' : Math.abs(more) < 1 ? 'Exactly the same as the one before. Suspicious.' : `${whole(Math.abs(more))} ${more > 0 ? 'more' : 'less'} than the one before.`));
    if (top3.length > 1) add('talk', 'calm', h('h2', null, `Most of it went on ${c.name.toLowerCase()}`), h('div.story-bars', null, top3.map((x, k) => h('div', { style: { '--k': String(k) } }, h('span.line', null, h('span', null, category(x.category).name), h('span.private', null, amount(Math.round(x.value)))), h('span.bar', { style: { '--w': String(Math.max(4, x.value / top3[0].value * 100)), '--k': String(k) } })))), h('p.sub', null, 'Bills and debts left out.'));
    if (s.shop) add('dance', 'happy', h('p.sub', null, 'Your usual'), mark(s.shop.name, s.shop.category), h('h2', null, calm(s.shop.name)), h('p.private', null, `${plural(s.shop.count, 'visit')}, ${money(s.shop.total)}. ${s.shop.count >= 8 ? 'They should name a table after you.' : s.shop.count >= 4 ? 'You two are getting close.' : 'Just the start of something.'}`));
    add('look', 'calm', h('h2', null, 'The big one'), h('div.huge.private', null, amount(Math.round(big.value))), h('p.private', null, `${calm(big.merchant) || category(big.category).name}, ${shortDate(big.date)}. ${Math.round(big.value / s.spent * 100)}% of everything.`));
    if (s.judged > 1) add(s.inside * 2 >= s.judged ? 'cheer' : 'sad', s.inside * 2 >= s.judged ? 'happy' : 'worried', h('h2', null, `${s.inside} of ${plural(s.judged, 'day')} within your amount`), h('div.story-days', { 'aria-hidden': 'true' }, s.days.map((d, k) => h(`i${!d.judged ? '' : d.over ? '.out' : '.in'}`, { style: { '--k': String(k) } }, String(Number(d.date.slice(8)))))), h('p', null, `${s.best > 1 ? `Best run: ${plural(s.best, 'day')}. ` : ''}${s.none ? `${plural(s.none, 'day')} without spending anything.` : 'Not one day without spending.'}`));
    if (s.change) { const down = s.change.diff < 0, k = category(s.change.category); add(down ? 'dance' : 'think', down ? 'happy' : 'worried', h('p.sub', null, 'The biggest change'), badge(k), h('h2', null, `${k.name} went ${down ? 'down' : 'up'}`), h('p.private', null, `${whole(Math.abs(s.change.diff))} ${down ? 'less' : 'more'} than the period before.`)); }
    const good = s.left === null || s.left >= 0;
    add(good ? 'cheer' : 'cry', good ? 'happy' : 'sad', h('h2', null, s.left === null ? 'And that’s it' : good ? s.running ? 'Still to spend' : 'You kept' : 'You went over by'), s.left !== null && h('div.huge.private', null, amount(good ? Math.floor(s.left) : Math.ceil(-s.left))), h('p', null, s.running ? 'It isn’t over yet.' : (ENDING[st.tone] || ENDING.blunt)(s.left)));
    return out;
  }
  // start: which pay period. Left out, it's the last one, or this one if that's all there is.
  A.story = (start) => {
    const now = A.periodOf(today()), all = A.transactions(), at = (p) => T.story(all, state.settings, p, today());
    const s = start ? at(start) : at(L.shiftPeriod(now, -1)) || at(now);
    if (!s) { toast('Not enough to tell yet. Come back after a few more purchases.'); return; }
    const all_ = slides(s), playing = A.play.playing();
    let i = 0, x0 = null;
    const bar = h('div.story-bar', { role: 'img' }), slide = h('div.story-slide', { 'aria-live': 'polite' }), who = h('div.story-who'), nav = h('div.story-nav');
    const seen = () => { if (!s.running && s.end === now && state.settings.recapSeen !== now) save({ recapSeen: now }); };
    const dlg = h('dialog.story', { id: 'story', 'aria-label': 'Pay period story', onclose() { if (dlg.querySelector('#toast')) document.body.append(document.getElementById('toast')); dlg.remove(); seen(); } },
      bar, h('div.story-top', null, h('b.pixel', null, playing ? A.play.nameOf() : 'Your story'), h('button.round', { id: 'story-close', 'aria-label': 'Close', onclick: () => dlg.close() }, icon('x'))), slide, playing && who, nav);
    const go = (n) => { const next = Math.max(0, Math.min(all_.length - 1, i + n)); if (next !== i) { i = next; draw(); } };
    function draw() {
      const one = all_[i], last = i === all_.length - 1;
      bar.replaceChildren(...all_.map((_, k) => h(`i${k <= i ? '.on' : ''}`))); bar.setAttribute('aria-label', `${i + 1} of ${all_.length}`);
      const parts = one.parts.filter(Boolean);
      parts.forEach((p, k) => p.style.setProperty('--k', String(k)));
      slide.replaceChildren(...parts);
      if (playing) who.replaceChildren(teller(one.pose, one.mood));
      nav.replaceChildren(...[i > 0 && h('button', { id: 'story-back', onclick: () => go(-1) }, 'Back'), last ? h('button', { id: 'story-more', onclick() { dlg.close(); A.show('insights', { period: s.start }); } }, 'Details') : null,
        h('button.primary', { id: 'story-next', onclick: () => last ? dlg.close() : go(1) }, last ? 'Done' : 'Next')].filter(Boolean));
      if (last && one.mood === 'happy') A.confetti();
    }
    slide.addEventListener('pointerdown', (ev) => { x0 = ev.clientX; });
    slide.addEventListener('pointerup', (ev) => { if (x0 === null) return; const d = ev.clientX - x0; x0 = null; if (Math.abs(d) > 40) go(d < 0 ? 1 : -1); else if (Math.abs(d) < 10) go(ev.clientX < innerWidth * .3 ? -1 : 1); });
    dlg.addEventListener('keydown', (ev) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (d) go(d); });
    document.body.append(dlg);
    dlg.showModal();
    draw();
  };
})(window.App);
