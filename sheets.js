// ═══════════════════════════════════════════════════════════════
// Everything you type into: entries, pasted texts, plan items, choices.
// ═══════════════════════════════════════════════════════════════
(function (A) {
  'use strict';
  const { P, L, S, T, state, h, icon, today, dayName, atNoon, money, whole, amountFrom, optionalAmount, category, categories, badge,
    field, input, moneyInput, segmented, sheet, toast } = A;
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
  const currencyOk = (c) => /^[A-Z]{3}$/.test(c);

  // A grid of category buttons. value() is the current pick.
  // Given the ones you use most, it shows just those until you ask for all.
  function categoryPicker(initial, onPick, most) {
    let value = initial;
    const box = h(`div.cat-grid${most ? '.compact' : ''}`, { role: 'group', 'aria-label': 'Category' });
    const mark = () => { for (const b of box.children) b.dataset.id && b.setAttribute('aria-pressed', String(b.dataset.id === value)); if (most) show(); };
    // Seven at a time, always with the one that's picked.
    const show = () => { const top = most.includes(value) ? most : [value, ...most].slice(0, 7); for (const b of box.children) if (b.dataset.id) b.classList.toggle('extra', !top.includes(b.dataset.id)); };
    for (const c of categories()) {
      box.append(h('button', { 'data-id': c.id, onclick() { value = c.id; mark(); onPick(); } }, badge(c), h('span', null, c.name)));
    }
    if (most) box.append(h('button.more-cats', { onclick: () => box.classList.add('all') }, h('span.badge.off', null, icon('plus')), h('span', null, 'All')));
    mark();
    return { box, value: () => value, set(v) { value = v; mark(); } };
  }

  // ── Add or edit a transaction ──────────────────────────────
  const LATER = { tabby: 'Tabby', tamara: 'Tamara' };
  const ABOUT = {
    refund: 'A shop gave you money back. It comes off your spending.',
    income: 'Salary, or someone paid you. It’s added to your account balance, not to your daily amount.',
    ignored: 'Keeps the text but leaves it out of every number. Use it for money moved between your own accounts.',
  };
  const and = (list) => list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0];

  // Deletes a purchase, and any later payments that belong to it. Can be undone.
  async function drop(t) {
    const line = document.querySelector(`main [data-row="${CSS.escape(t.row.id)}"]`);
    if (line && !A.calm()) { line.classList.add('leaving'); await new Promise(done => setTimeout(done, 240)); }
    const later = t.split && (state.settings.debts || []).find(d => d.id === t.split.id);
    try {
      if (later) await A.save({ debts: state.settings.debts.filter(d => d !== later) });
      await S.remove(t.row.id);
    } catch (e) { if (line) line.classList.remove('leaving'); throw e; }
    await A.refresh();
    setTimeout(() => toast('Deleted', { label: 'Undo', async run() {
      try { if (later) await A.save({ debts: [...(state.settings.debts || []).filter(d => d.id !== later.id), later] }); await S.add(t.row); await A.refresh(); } catch (e) { toast(`Could not restore: ${e.message}`); }
    } }), 0);
  }

  function entry(t, preset = {}) {
    const s = state.settings;
    const raw = t && t.row.raw_text;
    let kind = t && t.kind !== 'review' ? t.kind : 'expense';
    let picked = false;
    const guess = (m) => P.categorize(m, s.rules, raw);
    const startCat = t ? t.category : guess(preset.merchant || '');

    const was = t && t.split;                      // already a Tabby or Tamara purchase
    const amt = moneyInput('amount', was ? was.total : t ? t.amount : preset.amount, { 'aria-label': 'Amount', class: 'big-input' });
    const cur = input('currency', { value: t ? t.currency : s.currency, maxlength: 3, autocapitalize: 'characters', 'aria-label': 'Currency' });
    const where = input('merchant', { value: t ? t.merchant : preset.merchant || '', maxlength: 60, placeholder: 'Shop or person', list: 'known-shops' });
    const date = input('date', { type: 'date', value: t ? t.date : preset.date || today() });
    const note = input('note', { value: t ? t.note : '', maxlength: 200, placeholder: 'Optional' });
    const always = input('remember', { type: 'checkbox' });
    always.checked = true;
    const alwaysText = h('span');
    const alwaysRow = h('label.check', { id: 'remember-row' }, always, alwaysText);
    const past = t ? [] : A.transactions().filter(x => x.kind === 'expense' && x.value !== null && T.daysBetween(x.date, today()) <= 120);
    const often = {};
    for (const x of past) often[x.category] = (often[x.category] || 0) + 1;
    const picker = categoryPicker(startCat, () => { picked = true; update(); }, [...new Set([...Object.entries(often).sort((a, b) => b[1] - a[1]).map(([id]) => id), 'dining', 'groceries', 'transport', 'shopping', 'delivery', 'fun', 'other'])].slice(0, 7));
    const changed = () => picked && picker.value() !== (t ? t.category : guess(where.value.trim()));
    const account = t ? t.account : s.defaultAccount;    // what a split purchase's first part comes out of
    let side = was ? was.by : preset.side ? preset.side : t ? t.account : preset.account || s.defaultAccount;
    let count = was ? was.parts : preset.parts || 4;
    const splitId = was ? was.id : newId();
    // A text about Tabby only shows the first payment, so work out the full price from it.
    const firstOnly = !was && raw && t.amount !== null && /tabby|tamara/i.test(raw);
    let guessed = false;
    const fullPrice = () => {
      const typed = amountFrom(amt.value, s.currency);
      if (firstOnly && LATER[side] && (guessed || typed === t.amount)) { guessed = true; amt.value = String(Math.round(t.amount * count * 100) / 100); }
      else if (guessed && !LATER[side]) { guessed = false; amt.value = String(t.amount); }
    };
    // Shops you go to a lot: one tap fills in the rest.
    const visits = new Map();
    for (const x of past) { const key = P.merchantKey(x.merchant); if (key) visits.set(key, [...(visits.get(key) || []), x]); }
    const usual = h('div.usual', { id: 'usual', role: 'group', 'aria-label': 'Your usual places' }, [...visits.values()].sort((a, b) => b.length - a.length).slice(0, 8).map(([x, y]) => h('button', { 'data-shop': x.merchant, 'aria-pressed': 'false', onclick(ev) {
      for (const b of usual.children) b.setAttribute('aria-pressed', String(b === ev.currentTarget));
      where.value = x.merchant;
      if (!picked) picker.set(guess(x.merchant) === 'other' ? x.category : guess(x.merchant));
      if (!amt.value && y && y.amount === x.amount && x.currency === cur.value) amt.value = String(x.amount);   // always the same price
      update();
      if (!amt.value) amt.focus();
    } }, A.logo(x.merchant, badge(category(x.category))), x.merchant.length > 18 ? `${x.merchant.slice(0, 17)}…` : x.merchant)));
    // Your bank may have told me already.
    const texted = t ? [] : past.filter(x => x.row.raw_text);
    const already = h('p.heads-up', { id: 'already', role: 'status' }), alreadyText = h('span.private');
    already.append(icon('phone'), alreadyText);
    amt.addEventListener('input', () => { guessed = false; update(); });
    date.addEventListener('input', () => update());
    cur.addEventListener('input', () => update());
    const paidWith = segmented([['debit', 'Debit'], ['card', 'Credit'], ['tabby', 'Tabby'], ['tamara', 'Tamara']], side, (v) => {
      side = v;
      fullPrice();
      if (LATER[v] && !picked && picker.value() === 'loans') picker.set('shopping');   // what you bought, not how
      update();
    }, 'Paid with');
    const parts = segmented([['3', '3'], ['4', '4'], ['6', '6'], ['8', '8'], ['12', '12']], String(count), (v) => { count = Number(v); fullPrice(); update(); }, 'Number of payments');
    const splitNote = h('p.private', { id: 'split-note', 'aria-live': 'polite' });
    const splitBox = h('div.split-box', { id: 'split' }, h('span.sub', null, 'Enter the full price above. Split into how many payments?'), parts, splitNote);
    const about = h('p.sub.center', { id: 'about-type' });
    const plan = (total) => L.split(total, count, date.value || today(), s.cardDay || 21, s.payday);
    const mark = h('span.mark');
    // What a price really means, and what you thought of this shop last time.
    const heft = h('p.sub.center.private', { id: 'heft', 'aria-live': 'polite' }), sorry = h('p.heads-up', { id: 'sorry', role: 'status', hidden: true }), sorryText = h('span');
    sorry.append(icon('thumbdown'), sorryText);
    let worth = t ? t.worth : null;
    const asks = t && t.kind === 'expense' && window.SpendHabits.chosen(t);
    let marked;
    function update() {
      const found = window.SpendBrands.find(where.value);
      if (found !== marked) { marked = found; mark.replaceChildren(found ? A.logo(where.value) : ''); }
      paidWith.hidden = kind === 'income' || kind === 'ignored';
      for (const b of paidWith.children) b.hidden = kind !== 'expense' && !!LATER[b.dataset.value];
      if (kind === 'refund' && LATER[side]) {
        side = account;
        fullPrice();
        for (const b of paidWith.children) b.setAttribute('aria-pressed', String(b.dataset.value === side));
      }
      about.hidden = !ABOUT[kind];
      about.textContent = ABOUT[kind] || '';
      splitBox.hidden = !(kind === 'expense' && LATER[side]);
      const total = amountFrom(amt.value, s.currency);
      heft.textContent = !t && kind === 'expense' && total !== null && cur.value.trim().toUpperCase() === s.currency ? A.rituals.heft(total) : '';
      const again = !t && kind === 'expense' && window.SpendHabits.regrets(A.transactions(), where.value);
      sorry.hidden = !again;
      if (again) sorryText.textContent = `You said “not worth it” to ${again.no} of your last ${again.of} here.`;
      const same = kind === 'expense' && total !== null && texted.find(x => x.amount === total && x.currency === cur.value.trim().toUpperCase() && Math.abs(T.daysBetween(x.date, date.value || today())) <= 1);
      already.hidden = !same;
      if (same) alreadyText.textContent = `Your bank already sent ${money(same.amount, same.currency)}${same.merchant ? ` at ${same.merchant}` : ''} (${dayName(same.date).toLowerCase()}). If it’s the same purchase, there’s no need to add it.`;
      if (total === null) splitNote.textContent = '';
      else {
        const p = plan(total), days = L.occurrences(Object.assign({ every: 'month' }, p), p.next, '9999-12-31');
        const when = !date.value || date.value === today() ? 'today' : `on ${A.shortDate(date.value)}`;
        splitNote.textContent = `${money(p.first)} ${when}, then ${money(p.each)} ${days.length <= 3 ? `on ${and(days.map(A.shortDate))}` : `a month until ${A.monthYear(days[days.length - 1])}`}. Only the first counts now. The rest is set aside from those salaries.`;
      }
      alwaysRow.hidden = !(P.merchantKey(where.value) && changed());
      alwaysText.textContent = `Always use ${category(picker.value()).name} for ${where.value.trim()}`;
      picker.box.hidden = kind === 'income' || kind === 'ignored';
    }
    if (preset.side) { fullPrice(); if (picker.value() === 'loans') picker.set('shopping'); }
    where.addEventListener('input', () => {
      if (!picked && !(t && t.row.edits && t.row.edits.category)) picker.set(guess(where.value));
      update();
    });
    update();
    const known = T.shops(A.transactions()).slice(0, 40).map(x => h('option', { value: x.name }));

    const more = h('details.extra-fields', { id: 'more-fields' }, h('summary', null, 'Date and note'), h('div.pair', null, field('Date', date), field('Note', note)));
    more.open = !!t || !!preset.date;
    const made = sheet({
      id: 'entry', title: t ? 'Edit' : 'Add',
      body: [
        segmented([['expense', 'Spent'], ['refund', 'Refund'], ['income', 'Received'], t && ['ignored', 'Don’t count']].filter(Boolean), kind, (k) => { kind = k; update(); }, 'Type'),
        about,
        h('div.big-amount', null, cur, amt), heft, already,
        raw && h('blockquote.private', null, raw),
        t && t.parsed.pair && h('div.split-box', { id: 'paired' }, h('p', null, 'Your bank texted this one too, so it counts once.'),
          h('button', { id: 'count-both', async onclick(ev) { const dlg = ev.currentTarget.closest('dialog'); try { await A.save({ dismissed: [...(s.dismissed || []).slice(-200), t.parsed.pair] }); dlg.close(); toast('Both count now'); } catch (e) { toast(e.message); } } }, 'They’re separate. Count both')),
        !t && !preset.merchant && usual.childElementCount > 0 && usual,
        h('div.where', null, field('Where', where), mark), sorry, h('datalist', { id: 'known-shops' }, known),
        h('div.paid', null, paidWith, splitBox),
        picker.box, alwaysRow,
        asks && h('div.field', { id: 'worth' }, h('span', null, 'Was it worth it?'), segmented([['yes', 'Yes'], ['no', 'No'], ['', 'Can’t say']], worth === null ? '' : worth ? 'yes' : 'no', (v) => { worth = v === '' ? null : v === 'yes'; }, 'Was it worth it?')),
        more,
        !t && h('button.link', { id: 'entry-paste', onclick(ev) { ev.currentTarget.closest('dialog').close(); paste(); } }, icon('paste'), 'Paste a bank text instead'),
      ],
      submit: 'Save',
      async onSubmit() {
        const currency = cur.value.trim().toUpperCase();
        if (!currencyOk(currency)) return 'Currency is a 3-letter code, like AED.';
        let amount = amountFrom(amt.value, currency);
        if (amount === null && kind !== 'ignored') return 'Enter an amount above zero.';
        if (!date.value) { more.open = true; return 'Pick a date.'; }
        const merchant = where.value.trim();
        const key = P.merchantKey(merchant);
        const splitting = kind === 'expense' && LATER[side];
        if (splitting && currency !== s.currency) return `Enter the full price in ${s.currency}, so I can set aside the later payments.`;
        const cat = picker.value();
        const remember = !!key && changed() && always.checked;
        const rules = remember ? Object.assign({}, s.rules, { [key]: cat }) : s.rules;

        // For bank texts keep only what differs from the parser, so parser
        // improvements still reach the untouched fields.
        const parsed = t ? t.parsed : {};
        const edits = Object.assign({}, t ? t.row.edits : {});
        // The later payments live in your plan, tied to this purchase by id.
        const all = state.settings.debts || [];
        let debts = null;
        if (splitting) {
          const bnpl = { id: splitId, by: side, total: amount, parts: count }, p = plan(amount);
          const same = was && JSON.stringify(was) === JSON.stringify(bnpl) && merchant === t.merchant && date.value === t.date;
          if (!same) {
            debts = [...all.filter(d => d.id !== splitId), { id: splitId, type: 'bnpl', split: true, name: merchant || LATER[side], amount: p.each, every: 'month', next: p.next, count: p.count, match: side }];
          }
          edits.bnpl = bnpl;
          amount = p.first;
        } else if (was) {
          delete edits.bnpl;
          debts = all.filter(d => d.id !== was.id);
        }
        const paidFrom = LATER[side] ? account : side;
        const keep = (name, value, fallback) => { if (value === fallback || value === null) delete edits[name]; else edits[name] = value; };
        keep('amount', amount, parsed.amount);
        keep('currency', currency, parsed.currency);
        keep('merchant', merchant, parsed.merchant ?? '');
        keep('kind', kind, parsed.kind ?? 'expense');
        keep('note', note.value.trim(), '');
        keep('worth', worth, null);
        if (paidFrom === (parsed.account || (raw ? s.defaultAccount : null))) delete edits.account;
        else if (parsed.account !== 'cardpay') edits.account = paidFrom;
        if (raw) keep('date', date.value, A.localDate(new Date(t.row.received_at)));
        else delete edits.date;
        if (splitting) edits.category = cat;
        else if (remember) delete edits.category;
        else if (changed()) keep('category', cat, P.categorize(merchant, rules, raw));

        // The plan first: trying again after a failure replaces it, never doubles it.
        if (remember || debts) await A.save(Object.assign({}, remember && { rules }, debts && { debts }));
        let id = t && t.row.id;
        if (!t) state.fresh.add(id = await S.add({ source: 'manual', edits, received_at: atNoon(date.value) }));
        else {
          state.fresh.add(t.row.id);
          const patch = { edits };
          if (!raw && date.value !== t.date) patch.received_at = atNoon(date.value);
          await S.update(t.row.id, patch);
        }
        state.period = A.periodOf(date.value);
        await A.refresh();
        if (preset.after) await preset.after();
        if (!t) A.burst();
        const twin = !t && A.transactions().find(x => x.row.id === id && x.kind === 'ignored');
        toast(twin ? 'Your bank sent this one too. It counts once.' : splitting ? `Saved. ${plan(1).count} more payments are in your plan.` : 'Saved');
      },
      remove: t && (() => drop(t)),
    });
    if (!t && !preset.amount) amt.focus({ preventScroll: true });   // straight to the number
    return made;
  }

  // ── Paste one or many bank texts ───────────────────────────
  function paste() {
    const box = h('textarea', { name: 'text', rows: 5, placeholder: 'Paste one text, or several with an empty line between them.' });
    const list = h('ul.rows', { id: 'paste-preview' });
    let found = [];
    // Texts are pasted oldest first, so a date you change carries on down the list.
    const carry = (from) => { for (const f of found.slice(from + 1)) { if (f.set) break; f.date.value = found[from].date.value; } };
    const WHAT = { expense: 'Spent', income: 'Received', refund: 'Refund', review: 'Needs a look', ignored: 'Not counted' };
    box.addEventListener('input', () => {
      found = box.value.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean).slice(0, 100).map(text => {
        const r = P.parse(text);
        const own = P.dateOf(text, today());
        return { text: text.slice(0, 2000), r, set: false, date: input('date', { type: 'date', value: own || today(), max: today(), 'aria-label': 'Date' }) };
      });
      found.forEach((f, i) => f.date.addEventListener('change', () => { f.set = true; carry(i); }));
      list.replaceChildren(...found.map(({ r, date }) => h('li.paste-row', null,
        h('span.row-main', null, h('span.row-title', null, r.merchant || WHAT[r.kind]),
          h('span.sub', null, [r.merchant && WHAT[r.kind], r.reason].filter(Boolean).join(' · ') || ' ')),
        r.amount !== null && A.amount(r.amount, { currency: r.currency }), date)));
    });
    sheet({
      id: 'paste', title: 'Paste bank texts', body: [h('p.sub', null, 'Oldest first. Set the date where the day changes and the ones below follow. Any that are already here count once.'), box, list], submit: 'Add',
      async onSubmit() {
        const good = found.filter(f => f.r.reason !== 'One-time code' && f.date.value);
        if (!found.length) return 'Paste a text first.';
        if (!good.length) return 'That is a one-time code, so it was not saved.';
        const added = new Set();
        for (const [n, f] of good.entries()) {
          const id = await S.add({ source: 'paste', raw_text: f.text, received_at: atNoon(f.date.value, n - good.length) });
          added.add(id); state.fresh.add(id);
          found = found.filter(x => x !== f);       // a retry after an error won't add it twice
        }
        state.period = A.periodOf(good.map(f => f.date.value).sort().pop());
        await A.refresh();
        A.burst();
        const again = A.transactions().filter(t => added.has(t.row.id) && t.parsed.copy).length;
        toast(again ? `Added ${good.length}. ${again} ${again === 1 ? 'was' : 'were'} already here, so ${again === 1 ? 'it counts' : 'they count'} once.` : good.length === 1 ? 'Added' : `Added ${good.length}`);
      },
    });
  }

  // ── Salary and bills ───────────────────────────────────────
  function income() {
    const s = state.settings, f = s.fixed || {};
    sheet({
      id: 'income', title: 'Salary & bills',
      body: [
        field('Monthly salary', moneyInput('salary', s.salary)),
        field('Save each month', moneyInput('savings', s.savings), 'On top of your savings goals.'),
        h('div.pair', null, field('Utilities & phone', moneyInput('bills', f.bills)), field('Money home', moneyInput('family', f.family))),
        h('div.pair', null, field('Payday', input('payday', { type: 'number', inputmode: 'numeric', min: 1, max: 28, value: String(s.payday) })),
          field('Currency', input('currency', { maxlength: 3, autocapitalize: 'characters', value: s.currency }))),
      ],
      submit: 'Save',
      async onSubmit(e) {
        const next = readIncome(e);
        if (typeof next === 'string') return next;
        await A.save(next);
        toast('Saved');
      },
    });
  }
  function readIncome(e) {
    const currency = e.currency.value.trim().toUpperCase() || 'AED';
    const payday = Number(e.payday.value);
    if (!currencyOk(currency)) return 'Currency is a 3-letter code, like AED.';
    if (!Number.isInteger(payday) || payday < 1 || payday > 28) return 'Payday is a day from 1 to 28.';
    // Setup doesn't ask for the two monthly bills; what's stored stays.
    const fixed = state.settings.fixed || {};
    const read = (name, keep) => e.namedItem(name) ? optionalAmount(e.namedItem(name).value, currency) : keep;
    const [salary, savings, bills, family] = [read('salary'), read('savings'), read('bills', fixed.bills || 0), read('family', fixed.family || 0)];
    if ([salary, savings, bills, family].includes(null)) return 'Amounts must be numbers.';
    return { currency, payday, salary: salary || null, savings, fixed: { bills, family } };
  }

  // ── Debts, subscriptions, goals ────────────────────────────
  const LIST = { debt: 'debts', sub: 'subs', goal: 'goals' };
  const NOUN = { debt: 'debt or instalment', sub: 'subscription', goal: 'savings goal' };
  const select = (name, options, value) => {
    const n = h('select', { name }, options.map(([v, t]) => h('option', { value: v }, t)));
    if (value) n.value = value;
    return n;
  };

  function item(kind, existing, preset = {}) {
    const s = state.settings;
    const x = existing || preset;
    let body, shown = null, picked = null;
    if (kind === 'goal') {
      body = [
        field('Name', input('name', { value: x.name || '', maxlength: 40, placeholder: 'Trip, emergency fund…' })),
        field('Target', moneyInput('target', x.target)),
        h('div.pair', null, field('Already saved', moneyInput('saved', x.saved)), field('Needed by', input('by', { type: 'date', value: x.by || '' }))),
        existing && field('Put in more now', moneyInput('add', null)),
      ];
    } else {
      const debt = kind === 'debt';
      // Instalments need no date: they're all paid on statement day.
      const left = debt && existing ? L.occurrences(existing, today(), '9999-12-31').length : '';
      shown = { count: String(left) };
      body = [
        !debt && !existing && picker((common, ev) => {
          const f = ev.currentTarget.closest('form').elements;
          f.namedItem('name').value = common[0];
          f.namedItem('match').value = common[1];
          picked = common;
        }),
        field('Name', input('name', { value: x.name || '', maxlength: 40, placeholder: debt ? 'Car loan, Tabby…' : 'Netflix, gym…' })),
        debt && field('Type', select('type', [['loan', 'Bank loan'], ['bnpl', 'Buy now, pay later'], ['card', 'Card instalment']], x.type)),
        h('div.pair', null, field(debt ? 'Each month' : 'Price', moneyInput('amount', x.amount)),
          debt ? field('Months left', input('count', { type: 'number', inputmode: 'numeric', min: 1, max: 480, value: shown.count }))
            : field('How often', select('every', [['month', 'Monthly'], ['year', 'Yearly']], x.every))),
        !debt && field('A renewal date', input('next', { type: 'date', value: x.next || '' })),
        debt && h('p.sub', null, `Months still to pay. Each is counted on the ${L.ordinal(dayOf(x) || s.cardDay || 21)}.`),
        debt && h('p.sub', null, "For a card instalment, set the original purchase to Don’t count if it's in your activity, so it isn't counted twice."),
        field('Word in the bank text', input('match', { value: x.match || '', maxlength: 40, placeholder: 'Uses the name if empty' })),
      ];
    }
    sheet({
      id: 'item', title: `${existing ? 'Edit' : 'Add'} ${NOUN[kind]}`, body, submit: 'Save',
      async onSubmit(e) {
        const name = e.namedItem('name').value.trim();
        if (!name) return 'Give it a name.';
        const value = Object.assign({ id: newId() }, existing, { name });
        if (kind === 'goal') {
          const target = amountFrom(e.target.value, s.currency);
          const saved = optionalAmount(e.saved.value, s.currency);
          const add = existing ? optionalAmount(e.add.value, s.currency) : 0;
          if (target === null) return 'Enter a target above zero.';
          if (saved === null || add === null) return 'Amounts must be numbers.';
          if (!e.by.value || (!existing && e.by.value < today())) return 'Pick a date in the future.';
          Object.assign(value, { target, saved, by: e.by.value, deposits: [...(value.deposits || [])] });
          if (add) value.deposits.push({ date: today(), amount: add });
        } else {
          const amount = amountFrom(e.amount.value, s.currency);
          if (amount === null) return 'Enter an amount above zero.';
          if (kind === 'sub' && !e.next.value) return 'Pick a date.';
          Object.assign(value, { amount, every: kind === 'debt' ? 'month' : e.every.value, match: e.match.value.trim() });
          if (picked && picked[1] === value.match) value.varies = !!picked[2];
          if (kind === 'debt') {
            value.type = e.type.value;
            const count = Number(e.count.value);
            if (!Number.isInteger(count) || count < 1 || count > 480) return 'Months left is a whole number, 1 to 480.';
            // Keep the original schedule, and its history, unless you changed it.
            if (!existing || existing.every !== 'month' || e.count.value !== shown.count) Object.assign(value, reschedule(existing || preset, count));
          } else value.next = e.next.value;
        }
        if (!existing && kind !== 'debt') value.since = A.periodOf(today());
        const list = state.settings[LIST[kind]] || [];
        await A.save({ [LIST[kind]]: existing ? list.map(y => y.id === existing.id ? value : y) : [...list, value] });
        if (!existing) A.burst(kind === 'goal' ? 'target' : 'check');
        toast('Saved');
      },
      remove: existing && (async () => {
        const before = state.settings[LIST[kind]];
        await A.save({ [LIST[kind]]: before.filter(y => y.id !== existing.id) });
        setTimeout(() => toast('Deleted', { label: 'Undo', run: () => A.save({ [LIST[kind]]: before }).catch(e => toast(e.message)) }), 0);
      }),
    });
  }

  // ── Category limits ────────────────────────────────────────
  function limit(id) {
    const s = state.settings;
    const taken = s.limits || {};
    const picker = categoryPicker(id || categories().find(c => !taken[c.id]).id, () => {});
    sheet({
      id: 'limit', title: id ? `${category(id).name} limit` : 'Add a limit',
      body: [!id && picker.box, field('Most to spend each pay period', moneyInput('amount', id && taken[id]))], submit: 'Save',
      async onSubmit(e) {
        const amount = amountFrom(e.amount.value, s.currency);
        if (amount === null) return 'Enter an amount above zero.';
        await A.save({ limits: Object.assign({}, taken, { [id || picker.value()]: amount }) });
        toast('Saved');
      },
      remove: id && (() => { const rest = Object.assign({}, taken); delete rest[id]; return A.save({ limits: rest }); }),
    });
  }

  // ── What's in your accounts ────────────────────────────────
  // Used by setup and by the "Your money" sheet.
  function moneyForm() {
    const s = state.settings, start = A.periodOf(today());
    const items = A.transactions(), live = L.balances(items, s), split = L.cardBill(items, s, today()), whole = L.unsplit(items, s, today());
    const plans = (s.debts || []).some(d => d.type === 'card');
    const check = s.calib && A.periodOf(s.calib.date) === start ? s.calib : null;
    const balance = (name, v) => input(name, { inputmode: 'decimal', placeholder: 'Skip', value: v ? String(Math.round(v.value * 100) / 100) : '' });
    const done = (name, label, on) => {
      const box = input(name, { type: 'checkbox' });
      box.checked = !!on;
      return h('label.check', null, box, h('span', null, label));
    };
    const fixed = s.fixed || {};
    const paid = [
      s.savings && done('savingsMoved', 'This month’s savings are moved out', check && check.savingsMoved),
      fixed.bills && done('billsPaid', 'Utilities and phone are paid', check && check.billsPaid),
      fixed.family && done('familySent', 'Money home is sent', check && check.familySent),
    ].filter(Boolean);
    let other = s.defaultAccount;

    const nodes = [
      field('In your debit account now', balance('debit', live.debit), 'Your daily number won’t promise more than this can cover.'),
      h('div.pair', null, field('Owed on credit card', balance('owed', split ? { value: split.total } : live.card)),
        field('Statement day', input('cardDay', { type: 'number', inputmode: 'numeric', min: 1, max: 31, value: String(s.cardDay || 21) }))),
      plans ? field('Of that, instalments not billed yet', balance('unbilled', split ? { value: split.plans } : whole && whole.guess ? { value: whole.guess } : null),
        'On your last statement, add up “Remaining principal balance” for each plan. Leave it empty if the amount above has no instalments in it.')
        : h('p.sub', null, 'You pay the card off when the statement arrives. If this includes card instalments, add them next and I’ll split them out.'),
      paid.length > 0 && h('fieldset.ticks', null, h('legend', null, 'Since payday'), paid),
      h('div.field', null, h('span', null, 'If a text doesn’t say which card, count it as'),
        segmented([['debit', 'Debit account'], ['card', 'Credit card']], other, (v) => { other = v; }, 'Default account')),
    ];
    // Returns the settings to save, or a sentence saying what's wrong.
    function read(e) {
      const value = (name) => {
        const raw = e.namedItem(name).value.trim().replace(/^−/, '-');
        if (!raw) return null;
        const n = optionalAmount(raw.replace(/^-/, ''), s.currency);
        return n === null ? NaN : raw.startsWith('-') ? -n : n;
      };
      const debit = value('debit'), all = value('owed'), later = plans ? value('unbilled') : null;
      const cardDay = Number(e.namedItem('cardDay').value || 21);
      if (Number.isNaN(debit) || Number.isNaN(all) || Number.isNaN(later)) return 'Balances must be numbers.';
      if (later && (all === null || later > all)) return 'The instalments can’t be more than what you owe on the card.';
      const rate = later ? L.planRate(items, s, later, today()) : null;
      if (later && rate === null) return 'That’s more than the instalments in your plan add up to. Check their monthly amounts and months left under Bills & debts.';
      const owed = later ? Math.round((all - later) * 100) / 100 : all;
      if (!Number.isInteger(cardDay) || cardDay < 1 || cardDay > 31) return 'The statement day is 1 to 31.';
      const at = new Date().toISOString(), date = today(), due = L.nextDay(cardDay, date);
      const ticked = (name) => !!(e.namedItem(name) && e.namedItem(name).checked);
      // `since`: when balances were first given, so later updates know which
      // card purchases have already come out of a pay period's money.
      const accounts = { since: (s.accounts || {}).since || date };
      if (debit !== null) accounts.debit = { balance: debit, at, date };
      if (owed !== null) accounts.card = Object.assign({ balance: owed, at, date }, later ? { rate } : null);
      const debts = (s.debts || []).filter(d => d.id !== 'card-bill');
      if (owed > 0) debts.push({ id: 'card-bill', type: 'cardbill', name: later ? 'Card purchases' : 'Credit card bill', amount: owed, every: 'month', next: due, count: 1, match: '' });
      return {
        accounts, debts, cardDay, defaultAccount: other,
        calib: debit === null ? null : { period: start, at, date, balance: debit, savingsMoved: ticked('savingsMoved'), billsPaid: ticked('billsPaid'), familySent: ticked('familySent') },
      };
    }
    return { nodes, read };
  }

  function balancesSheet() {
    const form = moneyForm();
    sheet({ id: 'money', title: 'Your money', body: form.nodes, submit: 'Save', async onSubmit(e) {
      const changes = form.read(e);
      if (typeof changes === 'string') return changes;
      // Keep plans added since this sheet opened.
      await A.save(changes);
      A.burst();
      toast('Balances saved');
    } });
  }

  // ── Several at once (setup) ────────────────────────────────
  const schedule = (left, day) => L.monthly(left, day || state.settings.cardDay || 21, today(), state.settings.payday);
  // A purchase split this pay period has already paid its share of it.
  const reschedule = (x, left) => x && x.split && x.next > today() ? { next: x.next, count: left } : schedule(left, dayOf(x));
  // A bank loan can have its own day, learned from your bank's reminder.
  function dayOf(x) { return x && x.day ? x.day : x && x.type === 'loan' && x.next ? Number(x.next.slice(8)) : null; }

  const PLANS = {
    loan: { legend: 'Bank loan', each: 'Each month', left: 'Months left', hint: 'Car, personal…', add: 'Add a loan' },
    card: { legend: 'Card instalment', each: 'Each month', left: 'Months left', hint: 'Laptop, phone…', add: 'Add a card instalment' },
    bnpl: { legend: 'Buy now, pay later', each: 'Each payment', left: 'Payments left', hint: 'Shoes, TV…', add: 'Add a Tabby or Tamara plan' },
  };

  // kind: 'loan', 'card' (card instalments) or 'bnpl' (Tabby, Tamara…).
  function planRows(kind) {
    const words = PLANS[kind];
    const box = h('div.repeat');
    const rows = [];
    const unpaid = (x) => L.occurrences(x, today(), '9999-12-31').length;
    // Saved with a date picked by hand, so nothing falls in this pay period.
    const skipsNow = (x) => !x.split && !L.occurrences(x, A.periodOf(today()), L.shiftPeriod(A.periodOf(today()), 1)).length;
    function add(x) {
      const left = x ? unpaid(x) : '';
      const who = x && /tamara/i.test(`${x.match} ${x.name}`) ? 'tamara' : x && !/tabby/i.test(`${x.match} ${x.name}`) ? 'other' : 'tabby';
      const inputs = {
        provider: kind === 'bnpl' ? select('provider', [['tabby', 'Tabby'], ['tamara', 'Tamara'], ['other', 'Other']], who) : null,
        name: input('name', { value: x ? x.name : '', maxlength: 40, placeholder: words.hint }),
        amount: moneyInput('amount', x && x.amount),
        count: input('count', { type: 'number', inputmode: 'numeric', min: 1, max: 480, value: String(left || '') }),
      };
      const entry = { x, inputs, shown: String(left || '') };
      entry.node = h('fieldset.plan-row', null,
        h('legend', null, words.legend),
        kind === 'bnpl' ? h('div.pair', null, field('With', inputs.provider), field('For', inputs.name)) : field('For', inputs.name),
        h('div.pair', null, field(words.each, inputs.amount), field(words.left, inputs.count)),
        h('button.quiet.danger', { onclick() { rows.splice(rows.indexOf(entry), 1); entry.node.remove(); } }, icon('trash'), 'Remove'));
      rows.push(entry);
      box.append(entry.node);
    }
    (state.settings.debts || []).filter(d => d.type === kind && unpaid(d)).forEach(add);
    const more = h('button.wide.add-row', { onclick: () => add(null) }, icon('plus'), words.add);

    // → { debts } with this kind replaced, or a sentence saying what's wrong.
    function read() {
      // Plans with nothing left to pay aren't listed, and are kept as they are.
      const mine = (state.settings.debts || []).filter(d => d.type === kind && !unpaid(d));
      for (const { x, inputs, shown } of rows) {
        const provider = inputs.provider ? inputs.provider.value : '';
        const label = { tabby: 'Tabby', tamara: 'Tamara' }[provider] || '';
        const name = inputs.name.value.trim() || label;
        if (!x && !inputs.name.value.trim() && !inputs.amount.value.trim() && !inputs.count.value) continue;
        const amount = amountFrom(inputs.amount.value, state.settings.currency);
        const count = Number(inputs.count.value);
        if (!name) return `Give each ${words.legend.toLowerCase()} a name.`;
        if (amount === null) return `Enter the payment amount for ${name}.`;
        if (!Number.isInteger(count) || count < 1 || count > 480) return `How many payments are left on ${name}?`;
        const value = Object.assign({ id: newId(), type: kind }, x, {
          name, amount, every: 'month',
          match: x && x.match ? x.match : label.toLowerCase(),
        });
        // Keep a plan's own dates unless how many are left has changed.
        if (!x || x.every !== 'month' || skipsNow(x) || inputs.count.value !== shown) Object.assign(value, reschedule(x, count));
        mine.push(value);
      }
      return { debts: [...(state.settings.debts || []).filter(d => d.type !== kind), ...mine] };
    }
    return { nodes: [box, more], read };
  }

  // ── Subscriptions ──────────────────────────────────────────
  // [name, word in the bank text, whether the amount moves from month to month]
  const COMMON = [
    ['Amazon Prime', 'amazon prime'], ['Apple', 'apple.com'], ['Card insurance', 'credit shield', true], ['ChatGPT', 'openai'],
    ['Claude', 'anthropic'], ['du', 'du', true], ['Etisalat', 'etisalat', true], ['Fitness First', 'fitness first'],
    ['Netflix', 'netflix'], ['noon One', 'noon one'], ['PlayStation Plus', 'playstation'], ['Shahid', 'shahid'],
    ['Spotify', 'spotify'], ['Talabat Pro', 'talabat pro'], ['Tesla', 'tesla'], ['YouTube Premium', 'youtube'],
  ];
  const picker = (onPick) => h('div.picks', { role: 'group', 'aria-label': 'Common subscriptions' }, COMMON.map((common) =>
    h('button', { 'data-id': common[1], onclick: (ev) => onPick(common, ev) },
      A.logo(common[0], A.letter(common[0])), common[0])));

  function subRows() {
    const box = h('div.repeat');
    const rows = [];
    const picks = picker((common) => {
      const have = rows.find(r => r.common === common);
      // One of each, except Apple, which bills each subscription on its own.
      if (have && common[0] !== 'Apple') { have.inputs.amount.focus(); return; }
      add(null, common);
    });
    const mark = () => { for (const b of picks.children) b.setAttribute('aria-pressed', String(rows.some(r => r.common && r.common[1] === b.dataset.id))); };

    function add(x, common) {
      const day = x ? String(Number(x.next.slice(8))) : '';
      const inputs = {
        name: common ? null : input('name', { value: x ? x.name : '', maxlength: 40, placeholder: 'Gym, app, service…' }),
        amount: moneyInput('amount', x && x.amount),
        day: input('day', { type: 'number', inputmode: 'numeric', min: 1, max: 31, value: day, placeholder: 'Optional' }),
      };
      const entry = { x, common, inputs, day };
      entry.node = h('fieldset.plan-row', null,
        h('legend', null, common ? (x ? x.name : common[0]) : 'Subscription'),
        inputs.name && field('Name', inputs.name),
        h('div.pair', null, field('Each month', inputs.amount), field('Charged on day', inputs.day)),
        h('button.quiet.danger', { onclick() { rows.splice(rows.indexOf(entry), 1); entry.node.remove(); mark(); } }, icon('trash'), 'Remove'));
      rows.push(entry);
      box.append(entry.node);
      mark();
    }
    const yearly = (x) => x.every === 'year';
    for (const x of (state.settings.subs || []).filter(x => !yearly(x))) {
      add(x, COMMON.find(c => c[1] === x.match || c[0].toLowerCase() === x.name.toLowerCase()));
    }
    mark();
    const more = h('button.wide.add-row', { onclick: () => add(null) }, icon('plus'), 'Something else');

    // → { subs } with the monthly ones replaced, or a sentence saying what's wrong.
    function read() {
      const mine = [];
      for (const { x, common, inputs, day } of rows) {
        const name = inputs.name ? inputs.name.value.trim() : x ? x.name : common[0];
        const price = inputs.amount.value.trim(), on = inputs.day.value.trim();
        if (!common && !x && !name && !price && !on) continue;
        if (!name) return 'Give each subscription a name.';
        const amount = amountFrom(price, state.settings.currency);
        if (amount === null) return `How much is ${name} a month? Remove it if you don’t pay for it.`;
        const number = Number(on);
        if (on && !(Number.isInteger(number) && number >= 1 && number <= 31)) return `The day for ${name} is 1 to 31.`;
        const value = Object.assign({ id: newId(), since: A.periodOf(today()), every: 'month', match: common ? common[1] : '' },
          common && common[2] && { varies: true }, x, { name, amount });
        // Counted in this pay period too. No day given: statement day.
        if (!x || on !== day) value.next = L.nextDay(number || state.settings.cardDay || 21, A.periodOf(today()));
        mine.push(value);
      }
      return { subs: [...(state.settings.subs || []).filter(yearly), ...mine] };
    }
    return { nodes: [picks, box, more], read };
  }

  // ── Make it yours ──────────────────────────────────────────
  const CARDS = { recent: 'Latest purchases', money: 'Balances', upcoming: 'Coming up', watch: 'Watch list', limits: 'Limits', quest: 'Weekly quest', days: 'Day by day', pace: 'Streak and pace', goals: 'Savings goals' };
  function homeLayout() {
    let on = A.homeCards().filter(id => CARDS[id]);
    const list = h('ul.rows');
    function draw() {
      const all = [...on, ...Object.keys(CARDS).filter(id => !on.includes(id))];
      list.replaceChildren(...all.map(id => {
        const i = on.indexOf(id);
        const box = input('card', { type: 'checkbox', onchange() { on = i >= 0 ? on.filter(x => x !== id) : [...on, id]; draw(); } });
        box.checked = i >= 0;
        const move = (by) => { [on[i], on[i + by]] = [on[i + by], on[i]]; draw(); };
        return h('li.layout-row', { 'data-id': id }, h('label.check', null, box, h('span', null, CARDS[id])),
          i >= 0 && h('button.round', { 'aria-label': `Move ${CARDS[id]} up`, disabled: i === 0, onclick: () => move(-1) }, icon('up')),
          i >= 0 && h('button.round', { 'aria-label': `Move ${CARDS[id]} down`, disabled: i === on.length - 1, onclick: () => move(1) }, icon('down')));
      }));
    }
    draw();
    sheet({ id: 'layout', title: 'Your home screen', body: [h('p.sub', null, 'Your daily number always stays on top.'), list], submit: 'Save', onSubmit: () => A.save({ home: on, homeV: 3 }) });
  }

  function watchList() {
    const chosen = new Set(state.settings.watch);
    const box = h('div.cat-grid', { role: 'group', 'aria-label': 'Categories to watch' }, categories().map(c => h('button', {
      'data-id': c.id, 'aria-pressed': String(chosen.has(c.id)),
      onclick(ev) { if (!chosen.delete(c.id)) chosen.add(c.id); ev.currentTarget.setAttribute('aria-pressed', String(chosen.has(c.id))); },
    }, badge(c), h('span', null, c.name))));
    sheet({ id: 'watch-list', title: 'Watch list', body: [h('p.sub', null, 'Each gets a tile on your home screen, compared with last pay period.'), box], submit: 'Save',
      onSubmit: () => A.save({ watch: categories().map(c => c.id).filter(id => chosen.has(id)) }) });
  }

  const ICONS = ['paw', 'baby', 'gift', 'study', 'gym', 'game', 'clothes', 'beauty', 'book', 'music', 'camera', 'repair', 'flower', 'coffee', 'fuel', 'tag'];
  function ownCategory(existing) {
    let pick = existing ? existing.icon : ICONS[0];
    const box = h('div.icon-grid', { role: 'group', 'aria-label': 'Icon' }, ICONS.map(i => h('button', {
      'aria-label': i, 'aria-pressed': String(i === pick),
      onclick(ev) { pick = i; for (const b of box.children) b.setAttribute('aria-pressed', String(b === ev.currentTarget)); },
    }, icon(i))));
    sheet({
      id: 'own-category', title: existing ? 'Edit category' : 'New category',
      body: [field('Name', input('name', { value: existing ? existing.name : '', maxlength: 24, placeholder: 'Pets, gifts, Mum…' })), box], submit: 'Save',
      async onSubmit(e) {
        const name = e.namedItem('name').value.trim();
        if (!name) return 'Give it a name.';
        const cats = state.settings.cats || [];
        const value = { id: existing ? existing.id : `own-${newId()}`, name, icon: pick, hue: existing ? existing.hue : (cats.length * 67 + 350) % 360 };
        await A.save({ cats: existing ? cats.map(c => c.id === existing.id ? value : c) : [...cats, value] });
      },
      // Its transactions fall back to Other; watch list and limits forget it.
      remove: existing && (() => {
        const s = state.settings, limits = Object.assign({}, s.limits);
        delete limits[existing.id];
        return A.save({ cats: s.cats.filter(c => c.id !== existing.id), watch: s.watch.filter(id => id !== existing.id), limits });
      }),
    });
  }

  // ── Account and Shortcut ───────────────────────────────────
  function account(creating, { email: known = '', note = '' } = {}) {
    sheet({
      id: 'account', title: creating ? 'Create account' : 'Sign in',
      body: [
        note && h('p', { id: 'account-note' }, note),
        field('Email', input('email', { type: 'email', autocomplete: 'username', value: known })),
        field('Password', input('password', { type: 'password', autocomplete: creating ? 'new-password' : 'current-password' }), creating && 'At least 6 characters.'),
        h('button.link', { onclick(ev) { ev.currentTarget.closest('dialog').close(); account(!creating); } }, creating ? 'I already have an account' : 'Create an account instead'),
      ],
      submit: creating ? 'Create account' : 'Sign in',
      async onSubmit(e) {
        const email = e.email.value.trim();
        if (!email || !e.password.value) return 'Enter your email and password.';
        if (!creating) { await S.signIn(email, e.password.value); return; }
        const data = await S.signUp(email, e.password.value);
        // Supabase answers like this, without an error, for an email it already has.
        if (data.user && data.user.identities && !data.user.identities.length) return 'That email already has an account. Sign in instead.';
        if (!data.session) account(false, { email, note: 'Check your email and tap the confirmation link, then sign in here.' });
      },
    });
  }

  // Automatic purchases, step by step: get a key, build the automation, see the
  // first one arrive. `way` is 'sms' or 'pay' (Apple Pay).
  function shortcut(way = 'sms') {
    const err = h('p.err', { role: 'alert' });
    if (!S.user) {
      sheet({ id: 'shortcut', title: 'Automatic purchases', body: [
        h('p', null, 'Your iPhone can send each bank text to Spend the moment it arrives, so you never type a purchase in.'),
        S.cloudAvailable ? [h('p.sub', null, 'First sign in, so there is somewhere to send them.'),
          h('button.primary', { id: 'auto-sign-in', onclick(ev) { ev.currentTarget.closest('dialog').close(); account(); } }, 'Sign in or create an account')]
          : h('p.sub', null, 'Sync isn’t available right now. Check your connection and reopen the app.')] });
      return;
    }
    const b = (t) => h('b', null, t);
    const copy = (label, value) => h('div.copy', null, h('span', null, label), h('code', null, value), h('button.chip', { async onclick() {
      try { await navigator.clipboard.writeText(value); toast('Copied'); } catch { toast('Copy failed. Press and hold the text.'); }
    } }, 'Copy'));

    // 1. The link and key.
    const keys = h('div', { id: 'key-box' });
    const had = state.settings.keyMade || A.lastText();
    const make = h('button.primary', { id: 'new-key', async onclick() {
      if (had && !confirm('Create a new key? Automations using the old one stop working until you paste in the new one.')) return;
      make.disabled = true;
      try {
        const token = await S.newKey();
        err.textContent = '';
        keys.replaceChildren(copy('Link', S.endpoint), copy('Key', token),
          h('p.sub', null, 'The key is shown only once. Keep this page open while you do step 2.'),
          h('button.wide', { id: 'test-key', async onclick() {
            try { await S.testKey(token); err.textContent = ''; toast('Connection works'); } catch (e) { err.textContent = e.message; }
          } }, 'Check the link and key'));
        make.hidden = true;
        await A.save({ keyMade: today() });
      } catch (e) { err.textContent = e.message; }
      make.disabled = false;
    } }, icon('key'), had ? 'Create a new key' : 'Create my key');

    // 2. What to tap.
    const word = state.settings.currency;
    const post = (body, old = true) => [
      h('li', null, old && ['Tap ', b('New Blank Automation'), '. '], 'Search for ', b('Get Contents of URL'), ' and add it.'),
      h('li', null, 'Tap ', b('URL'), ' and paste the ', b('Link'), '. Then open the action’s options with its small arrow.'),
      h('li', null, 'Set ', b('Method'), ' to ', b('POST'), ' and ', b('Request Body'), ' to ', b('JSON'), '.'),
      h('li', null, b('Add new field'), ', ', b('Text'), '. Name it ', h('code', null, 'p_token'), ' and paste the ', b('Key'), ' as its value.'),
      h('li', null, b('Add new field'), ', ', b('Text'), '. Name it ', h('code', null, 'p_body'), '. ', body),
      h('li', null, 'Tap the tick or ', b('Done'), '.'),
    ];
    const HOW = {
      sms: () => [h('ol.steps', null,
        h('li', null, 'Open the ', b('Shortcuts'), ' app, then ', b('Library'), ', ', b('Automation'), ', ', b('+'), ', and pick the one for receiving a message.'),
        h('li', null, 'In the rule, tap the blue ', b('Sender'), ' on the left and change it to ', b('Message'), '. Make it contain ', h('code', null, word), ', which your bank’s texts include.'),
        h('li', null, 'Tap the ', b('›'), ' beside “When I receive a message where”. Turn ', b('Automation'), ' on and ', b('Confirm Before Run'), ' off, or it will ask you every time.'),
        h('li', null, 'Tap ', b('ⓘ'), ', then ', b('Privacy'), ', and turn on ', b('Allow Running When Locked'), '.'),
        post(['For its value, pick ', b('Shortcut Input'), ' from the variables. Don’t type the words.'], false)),
      h('details.trouble', { id: 'older' }, h('summary', null, 'iOS 26 or older'), h('ol.steps', null,
        h('li', null, 'Open the ', b('Shortcuts'), ' app, then ', b('Automation'), ', ', b('+'), ', ', b('Message'), '.'),
        h('li', null, 'Leave the sender empty. In ', b('Message Contains'), ' type ', h('code', null, word), ', which your bank’s texts include.'),
        h('li', null, 'Choose ', b('Run Immediately'), ', turn off ', b('Notify When Run'), ', then tap ', b('Next'), '.'),
        post(['For its value, tap the field and pick ', b('Shortcut Input'), ' above the keyboard.']))),
      h('p.sub', null, `Any text with ${word} in it gets sent, not only your bank’s. One-time codes the app recognises are never stored.`)],
      pay: () => [h('p', null, 'For when your bank sends app notifications instead of texts. iPhones can’t read those, but they do notice when you tap to pay.'),
        h('ol.steps', null,
          h('li', null, 'Open the ', b('Shortcuts'), ' app, then ', b('Automation'), ', ', b('+'), ', ', b('Wallet'), ' (', b('Transaction'), ' on some versions).'),
          h('li', null, 'Pick your cards, choose ', b('Run Immediately'), ', turn off ', b('Notify When Run'), ', then tap ', b('Next'), '.'),
          post(['For its value, write this line, putting in ', b('Shortcut Input'), ' three times and tapping each one to choose which part it shows:',
            h('span.recipe', null, 'Apple Pay: ', h('i', null, 'Amount'), ' at ', h('i', null, 'Merchant'), ' with ', h('i', null, 'Card or Pass'))])),
        h('p.sub', null, 'It only sees taps in shops, not online or in-app payments. iPhones sometimes miss one, and a declined tap may show up too. Using both is fine: if the bank text arrives as well, the purchase counts once.')],
    };
    const how = h('div.how', { id: 'how' });
    const show = (id) => how.replaceChildren(...HOW[id]());
    show(way);

    // 3. Did it work? Looks every few seconds while this is open.
    const status = h('div.waiting', { id: 'auto-status', role: 'status' });
    const opened = A.lastText();
    let seen = opened;
    const tell = () => {
      const fresh = seen && seen !== opened;
      status.classList.toggle('good', !!seen);
      status.replaceChildren(h('span.badge', { style: { '--ch': seen ? '155' : '45' } }, icon(seen ? 'check' : 'clock')),
        h('p', null, fresh ? 'It works. A purchase just arrived.' : seen ? `Connected. The last one came ${A.ago(seen)}.` : 'Waiting for your first one…'));
    };
    tell();
    const box = sheet({ id: 'shortcut', title: 'Automatic purchases', body: [
      status,
      h('p', null, 'A one-time setup of about five minutes, done in Apple’s Shortcuts app. After that, purchases add themselves.'),
      h('h3.step', null, h('i', null, '1'), 'Get your link and key'), h('p.sub', null, 'The key can only add purchases. It can’t read anything.'), make, keys, err,
      h('h3.step', null, h('i', null, '2'), 'Build the automation'),
      segmented([['sms', 'From bank texts'], ['pay', 'From Apple Pay']], way, show, 'Where from'), how,
      h('h3.step', null, h('i', null, '3'), 'Try it'),
      h('p', null, 'Unlock your iPhone and make a small purchase, or ask a friend to text you:'),
      h('blockquote', null, `Purchase of ${word} 1.00 at Test Shop`),
      h('p.sub', null, 'If iOS asks whether the automation may connect, allow it. Then come back here: the box at the top turns green when it arrives. Delete the test purchase afterwards.'),
      h('details.trouble', { id: 'trouble' }, h('summary', null, 'Nothing arriving?'), h('ul', null, [
        ['Run it by hand. ', 'In Shortcuts, open the automation and press play. If it shows an error, the link or key is the problem.'],
        ['Check the two field names. ', 'They must be exactly p_token and p_body, all lower case.'],
        ['Method and body. ', 'Method is POST and Request Body is JSON.'],
        ['It asks every time? ', 'Open the automation, tap Edit, then the › at the end of its first line, and turn off Confirm Before Run. On iOS 26 or older, choose Run Immediately instead.'],
        ['Made a new key? ', 'The old one stops working at once. Paste the new one into the automation.'],
        [`No ${word} in the text? `, 'Use a word that is always in your bank’s texts, such as Purchase or your card’s last four digits.'],
      ].map(([a, c]) => h('li', null, b(a), c)))),
    ] });
    const look = async () => {
      if (document.hidden) return;
      try {
        const at = await S.latestText();
        if (at && at !== seen) { seen = at; tell(); A.burst(); A.refresh(); }
      } catch { /* offline: try again on the next round */ }
    };
    const timer = setInterval(look, 5000);
    box.dlg.addEventListener('close', () => clearInterval(timer));
    look();
  }

  // ── Start over ─────────────────────────────────────────────
  function reset() {
    const unreachable = S.configured && !S.cloudAvailable;
    const sure = h('input', { type: 'checkbox', name: 'sure' });
    const box = sheet({
      id: 'reset', title: 'Start over?',
      body: [
        h('p', null, `This deletes every transaction, your salary, balances, instalments, subscriptions, goals and settings from this phone${S.user ? ' and your account' : ''}. It can’t be undone.`),
        h('p.sub', null, S.user ? 'Your sign-in and iPhone Shortcut stay as they are.' : 'Already made an account? Sign in first, so it is cleared too.'),
        h('button.wide', { onclick: () => A.exportCsv() }, icon('download'), 'Save a copy of my transactions'),
        h('label.check', null, sure, h('span', null, 'Yes, delete everything')),
      ],
      submit: 'Delete and start over',
      async onSubmit() {
        if (unreachable) return 'Your account can’t be reached right now. Connect to the internet and reopen the app.';
        if (!sure.checked) return 'Tick the box to confirm.';
        try { await S.reset(); } catch (e) { return `The reset didn’t finish. Check your connection and try again. (${e.message})`; }
        location.reload();                          // a clean start opens setup
      },
    });
    box.form.querySelector('[type=submit]').classList.add('destroy');
  }

  A.sheets = { reset, entry, drop, paste, income, readIncome, item, limit, homeLayout, watchList, ownCategory, account, shortcut, categoryPicker, money: balancesSheet, moneyForm, planRows, subRows };
})(window.App);
