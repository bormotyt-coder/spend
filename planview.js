// ═══════════════════════════════════════════════════════════════
// The Plan tab: income and bills, debts and instalments,
// subscriptions and savings goals. All amounts are in your currency.
// ═══════════════════════════════════════════════════════════════
window.SpendPlanView = function (ctx) {
  'use strict';

  const { L, el, money, whole, amountFrom, today, toast } = ctx;
  const $ = (id) => document.getElementById(id);
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const TYPES = { loan: 'Bank loan', bnpl: 'Buy now, pay later', card: 'Card instalment' };
  const LIST = { debt: 'debts', sub: 'subs', goal: 'goals' };
  const NOUN = { debt: 'debt or instalment', sub: 'subscription', goal: 'savings goal' };

  const day = (d) => `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
  const monthYear = (d) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
  const cash = (n) => money(n, ctx.settings().currency);
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16)).join('');

  async function save(changes, errorBox) {
    try {
      await ctx.save(Object.assign({}, ctx.settings(), changes));
      return true;
    } catch (e) {
      $(errorBox).textContent = e.message;
      return false;
    }
  }

  // ── Income and bills ───────────────────────────────────────
  const prefs = $('prefs-form');
  let dirty = false;                              // don't overwrite half-typed figures

  // Blank counts as zero; anything that isn't a number is an error (null).
  function optionalAmount(input, currency) {
    const raw = input.value.trim();
    if (!raw || /^0+([.,]0+)?$/.test(raw)) return 0;
    return amountFrom(raw, currency);
  }

  function readPrefs() {
    const currency = prefs.currency.value.trim().toUpperCase() || 'AED';
    const payday = Number(prefs.payday.value);
    const [salary, savings, bills, family] = ['salary', 'savings', 'bills', 'family']
      .map(n => optionalAmount(prefs[n], currency));
    if (!/^[A-Z]{3}$/.test(currency)) return { error: 'Currency is a 3-letter code, like AED.' };
    if (!Number.isInteger(payday) || payday < 1 || payday > 28) return { error: 'Payday is a day from 1 to 28.' };
    if ([salary, savings, bills, family].includes(null)) return { error: 'Amounts must be numbers.' };
    return { currency, payday, salary: salary || null, savings, fixed: { bills, family } };
  }

  function fillPrefs() {
    const s = ctx.settings();
    prefs.salary.value = s.salary || '';
    prefs.savings.value = s.savings || '';
    prefs.bills.value = (s.fixed || {}).bills || '';
    prefs.family.value = (s.fixed || {}).family || '';
    prefs.payday.value = s.payday;
    prefs.currency.value = s.currency;
  }

  prefs.addEventListener('input', () => { dirty = true; $('plan-err').textContent = ''; });
  prefs.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const next = readPrefs();
    if (next.error) { $('plan-err').textContent = next.error; return; }
    dirty = false;
    if (await save(next, 'plan-err')) toast('Saved');
    else dirty = true;
  });

  // ── Where the salary goes ──────────────────────────────────
  function renderBreakdown() {
    const s = ctx.settings();
    const start = L.periodStart(today(), s.payday);
    const pot = L.pot(s, start);
    if (pot === null) {
      $('breakdown').replaceChildren(el('p', 'muted', 'Enter your salary to get a daily number.'));
      return;
    }
    const a = L.asides(s, start);
    const lines = [['Salary', s.salary], ['Savings', -(s.savings || 0)], ['Debts & instalments', -a.loans],
      ['Subscriptions', -a.subs], ['Utilities & phone', -a.bills], ['Money home', -a.family], ['Savings goals', -a.goals]]
      .filter(([, n], i) => i === 0 || n);
    const list = el('dl', 'sums');
    for (const [name, n] of lines) list.append(el('dt', '', name), el('dd', '', `${n < 0 ? '− ' : ''}${cash(Math.abs(n))}`));
    list.append(el('dt', 'sum-total', 'To spend'), el('dd', 'sum-total' + (pot > 0 ? '' : ' bad'), cash(pot)));
    $('breakdown').replaceChildren(list);
  }

  // ── Lists ──────────────────────────────────────────────────
  function row(title, detail, amount, onClick) {
    const b = el('button', 'row');
    b.type = 'button';
    const left = el('span', 'row-main');
    left.append(el('span', 'row-title', title), el('span', 'muted', detail));
    b.append(left, el('span', 'row-amt', amount));
    b.addEventListener('click', onClick);
    const li = el('li');
    li.append(b);
    return li;
  }

  function renderDebts() {
    const debts = (ctx.settings().debts || []).map(d => ({ d, s: L.debtStatus(d, today()) }))
      .sort((a, b) => (a.s.nextDue || '9').localeCompare(b.s.nextDue || '9'));
    const owed = debts.reduce((a, x) => a + x.s.remaining, 0);
    const lastEnd = debts.filter(x => x.s.left).map(x => x.s.end).sort().pop();
    $('debt-summary').textContent = !debts.length ? 'Loans, Tabby or Tamara, and card instalment plans.'
      : owed ? `${cash(owed)} left to pay · debt-free after ${monthYear(lastEnd)}` : 'Everything is paid off.';
    $('debts').replaceChildren(...debts.map(({ d, s }) => row(
      d.name,
      s.left
        ? `${cash(d.amount)} ${d.every === '2weeks' ? 'every 2 weeks' : 'a month'} · next ${day(s.nextDue)} · ${s.left} left · ends ${monthYear(s.end)}`
        : `${TYPES[d.type] || 'Debt'} · paid off ✓`,
      s.left ? cash(s.remaining) : '',
      () => open('debt', d))));
  }

  function renderSubs() {
    const s = ctx.settings();
    const subs = (s.subs || []).map(x => ({ x, next: L.occurrences(x, today(), L.addDays(today(), 400))[0] }))
      .sort((a, b) => (a.next || '9').localeCompare(b.next || '9'));
    const monthly = subs.reduce((a, { x }) => a + x.amount / (x.every === 'year' ? 12 : 1), 0);
    $('sub-summary').textContent = subs.length
      ? `About ${cash(monthly)} a month, ${cash(monthly * 12)} a year.` : 'Netflix, gym, phone apps and the like.';
    $('subs').replaceChildren(...subs.map(({ x, next }) => row(
      x.name,
      `${x.every === 'year' ? 'Yearly' : 'Monthly'}${next ? ` · renews ${day(next)}` : ''}`,
      cash(x.amount),
      () => open('sub', x))));
  }

  function renderGoals() {
    const s = ctx.settings();
    const start = L.periodStart(today(), s.payday);
    const end = L.shiftPeriod(start, 1);
    const goals = s.goals || [];
    $('goal-summary').textContent = goals.length ? '' : 'A trip, an emergency fund, anything with a target and a date.';
    $('goals').replaceChildren(...goals.map(goal => {
      const saved = L.goalSaved(goal);
      const aside = L.goalAside(goal, start);
      const here = (goal.deposits || []).filter(d => d.date >= start && d.date < end).reduce((a, d) => a + d.amount, 0);
      const done = saved >= goal.target;
      const li = row(goal.name,
        done ? 'Reached ✓' : goal.by < today() ? 'Date passed. Set a new one.' : `by ${monthYear(goal.by)}`,
        `${whole(saved)} of ${whole(goal.target)}`,
        () => open('goal', goal));
      const meter = el('div', 'meter');
      const fill = el('div', 'meter-fill');
      fill.style.width = `${Math.min(100, saved / goal.target * 100)}%`;
      meter.append(fill);
      li.append(meter);
      if (aside > 0) {
        const line = el('div', 'goal-line');
        line.append(el('span', 'muted', here >= aside ? `${cash(here)} saved this period ✓` : `${cash(aside - here)} reserved this period`));
        if (here < aside) {
          const b = el('button', 'chip', 'I saved it');
          b.type = 'button';
          b.addEventListener('click', async () => {
            const deposits = [...(goal.deposits || []), { date: today(), amount: aside - here }];
            const next = ctx.settings().goals.map(g => g.id === goal.id ? Object.assign({}, g, { deposits }) : g);
            if (await save({ goals: next }, 'plan-err')) toast('Saved');
          });
          line.append(b);
        }
        li.append(line);
      }
      return li;
    }));
  }

  // ── Add / edit one item ────────────────────────────────────
  const dlg = $('item-dlg');
  const form = $('item-form');
  let kind = 'debt';
  let item = null;
  let shown = null;                               // schedule as first displayed

  function open(nextKind, existing) {
    kind = nextKind;
    item = existing;
    form.reset();
    $('item-title').textContent = `${existing ? 'Edit' : 'Add'} ${NOUN[kind]}`;
    $('item-err').textContent = '';
    for (const node of form.querySelectorAll('[data-for]')) {
      const visible = node.dataset.for.split(' ').includes(kind) && (!node.dataset.edit || !!existing);
      node.hidden = !visible;
      for (const input of node.querySelectorAll('input, select')) input.disabled = !visible;
    }
    form.every.replaceChildren(...(kind === 'sub' ? [['month', 'Monthly'], ['year', 'Yearly']]
      : [['month', 'Monthly'], ['2weeks', 'Every 2 weeks']]).map(([v, t]) => new Option(t, v)));
    $('next-label').textContent = kind === 'sub' ? 'A renewal date' : 'Next payment date';
    $('item-delete').hidden = !existing;

    if (existing) {
      form.name.value = existing.name;
      if (kind === 'goal') {
        form.target.value = existing.target;
        form.saved.value = existing.saved || '';
        form.by.value = existing.by;
      } else {
        form.amount.value = existing.amount;
        form.every.value = existing.every;
        form.match.value = existing.match || '';
        form.next.value = existing.next;
      }
      if (kind === 'debt') {
        form.type.value = existing.type;
        // Show the schedule from this pay period on, not from the day it was entered.
        const from = L.periodStart(today(), ctx.settings().payday);
        const left = L.occurrences(existing, from, '9999-12-31');
        form.next.value = left[0] || existing.next;
        form.count.value = left.length || existing.count;
      }
    }
    shown = { next: form.next.value, count: form.count.value };
    dlg.showModal();
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const s = ctx.settings();
    const fail = (text) => { $('item-err').textContent = text; };
    const name = form.name.value.trim();
    if (!name) return fail('Give it a name.');
    const value = Object.assign({ id: newId() }, item, { name });

    if (kind === 'goal') {
      const target = amountFrom(form.target.value, s.currency);
      const savedRaw = form.saved.value.trim();
      const saved = !savedRaw || Number(savedRaw) === 0 ? 0 : amountFrom(savedRaw, s.currency);
      const addRaw = item ? form.add.value.trim() : '';
      const add = addRaw ? amountFrom(addRaw, s.currency) : 0;
      if (target === null) return fail('Enter a target above zero.');
      if (saved === null || add === null) return fail('Amounts must be numbers.');
      if (!form.by.value || (!item && form.by.value < today())) return fail('Pick a date in the future.');
      Object.assign(value, { target, saved, by: form.by.value, deposits: [...(value.deposits || [])] });
      if (add) value.deposits.push({ date: today(), amount: add });
    } else {
      const amount = amountFrom(form.amount.value, s.currency);
      if (amount === null) return fail('Enter an amount above zero.');
      if (!form.next.value) return fail('Pick a date.');
      Object.assign(value, { amount, every: form.every.value, match: form.match.value.trim() });
      if (kind === 'debt') {
        value.type = form.type.value;
        const count = Number(form.count.value);
        if (!Number.isInteger(count) || count < 1 || count > 480) return fail('Payments left is a whole number, 1 to 480.');
        // Keep the original schedule, and its history, unless you changed it.
        if (!item || form.next.value !== shown.next || form.count.value !== shown.count) {
          Object.assign(value, { next: form.next.value, count });
        }
      } else {
        value.next = form.next.value;
      }
    }
    if (!item && kind !== 'debt') value.since = L.periodStart(today(), s.payday);

    const list = s[LIST[kind]] || [];
    const next = item ? list.map(x => x.id === item.id ? value : x) : [...list, value];
    if (await save({ [LIST[kind]]: next }, 'item-err')) { dlg.close(); toast('Saved'); }
  });

  $('item-delete').addEventListener('click', async () => {
    if (!confirm(`Delete ${item.name}?`)) return;
    const next = ctx.settings()[LIST[kind]].filter(x => x.id !== item.id);
    if (await save({ [LIST[kind]]: next }, 'item-err')) dlg.close();
  });

  for (const b of document.querySelectorAll('[data-add]')) b.addEventListener('click', () => open(b.dataset.add, null));

  return {
    render() {
      if (!dirty) fillPrefs();
      // Until there is a salary, that form is the first thing to fill in.
      const card = $('salary-card');
      if (!ctx.settings().salary) { if ($('period-card').nextElementSibling !== card) $('period-card').after(card); }
      else if (card.nextElementSibling) $('plan-view').append(card);
      renderBreakdown();
      renderDebts();
      renderSubs();
      renderGoals();
    },
  };
};
