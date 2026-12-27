// ═══════════════════════════════════════════════════════════════
// The Statements screen: read a statement on the phone, compare it with
// what's in the app, and add what's missing. Nothing is added until you say.
// ═══════════════════════════════════════════════════════════════
(function (A) {
  'use strict';
  const { L, S, T, P, state, h, icon, today, shortDate, atNoon, money, amount, category, badge, logo, heading, segmented, toast } = A;
  const R = window.SpendStatements;
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const st = () => state.statement;
  const WHERE = { card: 'Credit card', debit: 'Debit account' };

  async function pdfPieces(file, password) {
    // Only downloaded the first time you upload a PDF.
    const pdfjs = await import('./vendor/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.mjs';
    const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), password: password || undefined, isEvalSupported: false });
    try {
      const doc = await task.promise;
      const pieces = [];
      for (let page = 1; page <= Math.min(doc.numPages, 60); page++) {
        const content = await (await doc.getPage(page)).getTextContent();
        for (const it of content.items) if (it.str) pieces.push({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width, page });
      }
      return pieces;
    } finally { await task.destroy(); }
  }

  async function read() {
    const { file, account, password } = st();
    Object.assign(st(), { busy: true, error: '', result: null, done: null });
    A.render();
    try {
      let result;
      if (/\.(xlsx?|numbers)$/i.test(file.name)) throw new Error('Spreadsheets can’t be read yet. Export the statement as PDF or CSV.');
      if (file.size > 15e6) throw new Error('That file is over 15 MB. Upload one statement at a time.');
      if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
        const pieces = await pdfPieces(file, password);
        if (!pieces.length) throw new Error('This PDF has no text in it, so it’s probably a scan. Download the e-statement from your bank’s app or website.');
        result = R.fromPdf(R.linesFrom(pieces), { account, today: today() });
      } else result = R.fromCsv(await file.text(), { account, today: today() });
      if (!result.txs.length) throw new Error('I couldn’t find any transactions in that file. If it is a statement, its layout is new to me.');
      st().result = result;
      st().locked = false;
      compare();
    } catch (e) {
      if (e && e.name === 'PasswordException') Object.assign(st(), { locked: true, error: password ? 'That password didn’t open it.' : '' });
      else st().error = (e && e.message) || 'That file could not be read.';
    }
    st().busy = false;
    A.render();
  }

  function compare() {
    const { result, account } = st();
    const entries = A.transactions().map(t => Object.assign({}, t, { account: t.side }));
    const found = R.reconcile(result.txs, entries, { account, currency: state.settings.currency, assume: state.settings.defaultAccount });
    st().found = found;
    st().add = new Set(found.missing.map((_, i) => i));
    st().fix = new Set(found.differs.map((_, i) => i));
  }

  async function apply() {
    const { found, result, account, add, fix } = st();
    const currency = state.settings.currency;
    st().busy = true;
    A.render();
    try {
      const rows = found.missing.filter((_, i) => add.has(i)).map(t => {
        const edits = { amount: t.amount, currency, merchant: t.as.merchant, kind: t.as.kind, account: t.as.account, src: 'statement' };
        if (t.as.category) edits.category = t.as.category;
        return { source: 'manual', edits, received_at: atNoon(t.date) };
      });
      if (rows.length) for (const id of await S.addMany(rows)) state.fresh.add(id);
      let fixed = 0;
      for (const [i, m] of found.differs.entries()) {
        if (!fix.has(i)) continue;
        await S.update(m.entry.row.id, { edits: Object.assign({}, m.entry.row.edits, { amount: m.tx.amount, currency, account }) });
        fixed++;
      }
      const log = [...(state.settings.statements || []), { account, from: result.from, to: result.to, added: rows.length, on: today() }].slice(-24);
      await A.save({ statements: log });
      await A.refresh();
      Object.assign(st(), { result: null, found: null, file: null, password: '', done: { added: rows.length, fixed, txs: result.txs, account } });
      A.burst('filecheck');
    } catch (e) {
      toast(e.message);
      await A.refresh();
      if (st().result) compare();                 // what did get in won't be offered again
    }
    st().busy = false;
    A.render();
  }

  // ── Pieces ─────────────────────────────────────────────────
  const line = (lead, title, sub, end) => h('div.row', null, lead, h('span.row-main', null, h('span.row-title', null, title), h('span.sub', null, sub)), end);
  const mark = (tx) => logo(tx.merchant || tx.as.merchant, badge(category(tx.as.kind === 'income' || tx.as.kind === 'ignored' ? 'transfer'
    : tx.as.category || P.categorize(tx.as.merchant, state.settings.rules))));
  const txAmount = (tx) => amount(tx.amount, { plus: tx.dir === 'in', cls: tx.dir === 'in' ? 'in' : '' });
  function picker(set, i, row) {
    const box = h('input', { type: 'checkbox', onchange() { if (box.checked) set.add(i); else set.delete(i); count(); } });
    box.checked = set.has(i);
    return h('li', null, h('label.pick', null, box, row));
  }
  function buttonText() {
    const n = st().add.size, f = st().fix.size;
    if (!n && !f) return 'Done, nothing to change';
    return [n && `Add ${n}`, f && `correct ${f}`].filter(Boolean).join(', ').replace(/^c/, 'C');
  }
  function count() {
    const b = document.getElementById('apply');
    if (b) b.textContent = buttonText();
  }

  function review() {
    const { result, found, account } = st();
    const sums = result.difference === null
      ? h('p.verdict-line', null, icon('alert'), 'No opening and closing balance to check against, so compare these totals with your statement.')
      : result.difference === 0 ? h('p.verdict-line.good', null, icon('checkcircle'), 'It adds up to the statement’s closing balance.')
        : h('p.verdict-line.bad', null, icon('alert'), `It’s off by ${money(Math.abs(result.difference))} from the closing balance, so some lines may be missing or wrong.`);
    const all = found.missing.length > 1 && h('button.link', { id: 'pick-none', onclick() {
      st().add = st().add.size ? new Set() : new Set(found.missing.map((_, i) => i));
      A.render();
    } }, st().add.size ? 'Untick all' : 'Tick all');
    return [
      h('section.card', { id: 'read-summary' }, heading('filecheck', `${plural(result.txs.length, 'transaction')} found`),
        h('p.sub', null, `${WHERE[account]}, ${shortDate(result.from)} to ${shortDate(result.to)}`),
        h('dl.stats.flat', null, h('div', null, h('dt', null, 'Money out'), h('dd', null, amount(result.out))), h('div', null, h('dt', null, 'Money in'), h('dd', null, amount(result.in)))),
        sums),
      found.differs.length > 0 && h('section.card', { id: 'differs' }, heading('alert', 'Amounts that don’t match'),
        h('p.sub', null, 'Ticked ones take the statement’s amount.'),
        h('ul.rows', null, found.differs.map((m, i) => picker(st().fix, i, line(mark(m.tx), m.entry.merchant || m.tx.merchant,
          `${shortDate(m.tx.date)} · you have ${money(m.entry.value)}`, txAmount(m.tx)))))),
      found.missing.length > 0 && h('section.card', { id: 'missing' }, heading('plus', `Not in Spend yet (${found.missing.length})`),
        h('ul.rows', null, found.missing.map((t, i) => picker(st().add, i, line(mark(t), t.as.merchant,
          `${shortDate(t.date)}${t.as.kind === 'ignored' ? ' · not spending' : t.as.kind === 'refund' ? ' · refund' : t.as.kind === 'income' ? ' · money in' : ''}`, txAmount(t))))), all),
      found.matched.length > 0 && h('details.card', { id: 'matched' }, h('summary', null, `${found.matched.length} already in Spend and matching`),
        h('ul.rows', null, found.matched.map(m => h('li', null, line(mark(m.tx), m.entry.merchant || m.tx.merchant, shortDate(m.tx.date), txAmount(m.tx)))))),
      found.extra.length > 0 && h('section.card', { id: 'extra' }, heading('search', `In Spend, not on this statement (${found.extra.length})`),
        h('p.sub', null, 'Cash, another account, not posted yet, or a mistake. Tap to check.'),
        h('ul.rows', null, found.extra.map(e => h('li', null, h('button.row', { onclick: () => A.sheets.entry(e) }, logo(e.merchant, badge(category(e.category))),
          h('span.row-main', null, h('span.row-title', null, e.merchant || category(e.category).name), h('span.sub', null, shortDate(e.date))), amount(e.value)))))),
      h('div.sticky-actions', null,
        h('button.quiet', { onclick() { Object.assign(st(), { result: null, found: null, file: null, password: '' }); A.render(); } }, 'Cancel'),
        h('button.primary', { id: 'apply', disabled: st().busy, onclick: apply }, buttonText())),
    ];
  }

  // What the statement says beyond the list.
  function noticed() {
    const { done } = st();
    const s = state.settings;
    const planned = new Set((s.debts || []).map(d => `${d.name}`.toLowerCase()));
    const plans = R.instalments(done.txs).filter(p => !planned.has(p.name.toLowerCase())
      && !(s.debts || []).some(d => Math.abs(d.amount - p.amount) < 0.011));
    const subs = T.repeating(A.transactions(), s);
    const out = done.txs.filter(t => t.dir === 'out').map(t => Object.assign({ as: R.classify(t, done.account) }, t)).filter(t => t.as.kind === 'expense');
    const by = new Map();
    let fees = 0;
    for (const t of out) {
      const id = t.as.category || P.categorize(t.as.merchant, s.rules);
      by.set(id, (by.get(id) || 0) + t.amount);
      if (id === 'fees') fees += t.amount;
    }
    const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 4);
    return [
      h('section.card.success', { id: 'added' }, heading('checkcircle', done.added ? `Added ${plural(done.added, 'transaction')}` : 'Nothing new to add'),
        h('p.sub', null, done.fixed ? `Corrected ${plural(done.fixed, 'amount')}.` : 'Your history and Insights are up to date.')),
      subs.length > 0 && h('section.card', { id: 'found-subs' }, heading('subs', 'Looks like subscriptions'),
        subs.map(f => h('div.suggest', null, h('p', null, logo(f.name, null), h('b', null, R.cleanName(f.name)), ' charges about ', amount(f.amount), ' a month.'),
          h('button.chip', { onclick: () => A.sheets.item('sub', null, { name: R.cleanName(f.name).slice(0, 40), match: f.name.slice(0, 40), amount: f.amount, next: f.last, every: 'month' }) }, 'Add it'),
          h('button.chip', { async onclick() { try { await A.save({ notSubs: [...(state.settings.notSubs || []), f.key] }); } catch (e) { toast(e.message); } } }, 'No')))),
      plans.length > 0 && h('section.card', { id: 'found-plans' }, heading('card', 'Instalment plans on your card'),
        plans.map(p => h('div.suggest', null, h('p', null, h('b', null, p.name), ': ', amount(p.amount), ` a month, ${plural(p.left, 'payment')} left.`),
          h('button.chip', { onclick: () => A.sheets.item('debt', null, { type: 'card', name: p.name.slice(0, 40), amount: p.amount, count: p.left, next: nextMonth(p.date), every: 'month' }) }, 'Add it')))),
      top.length > 0 && h('section.card', { id: 'found-top' }, heading('chart', 'Where this statement went'),
        h('ul.rows', null, top.map(([id, n]) => h('li', null, line(badge(category(id)), category(id).name, `${Math.round(n / out.reduce((a, t) => a + t.amount, 0) * 100)}% of spending`, amount(Math.round(n)))))),
        fees > 0 && h('p.verdict-line.bad', null, icon('alert'), `${money(fees)} of this went on bank fees and interest.`),
        h('button.wide', { onclick: () => A.show('insights') }, icon('chart'), 'See Insights')),
    ];
  }
  function nextMonth(date) {
    let next = L.shiftPeriod(date.slice(0, 8) + String(Math.min(28, Number(date.slice(8)))).padStart(2, '0'), 1);
    while (next < today()) next = L.shiftPeriod(next, 1);
    return next;
  }

  function submitButton() {
    const b = h('button.primary', { id: 'unlock' }, icon('lock'), 'Open');
    b.type = 'submit';
    return b;
  }

  function statements() {
    const x = st();
    x.account = x.account || 'card';
    const pick = h('input', { type: 'file', id: 'file', accept: '.pdf,.csv,application/pdf,text/csv', onchange() {
      if (!pick.files.length) return;
      Object.assign(x, { file: pick.files[0], password: '', locked: false });
      read();
    } });
    const password = h('input', { type: 'password', id: 'pdf-password', autocomplete: 'off', placeholder: 'Statement password', 'aria-label': 'Statement password' });
    const past = (state.settings.statements || []).slice(-4).reverse();
    return {
      head: [h('div.title-row', null, h('button.round', { id: 'back', 'aria-label': 'Back', onclick: () => A.show('home') }, icon('left')), h('h1', null, 'Statements')),
        h('p.hero-label', null, 'Check your entries, fill gaps and spot what repeats.')],
      body: [
        !x.result && h('section.card', { id: 'upload' }, heading('upload', 'Add a statement'),
          segmented([['card', 'Credit card'], ['debit', 'Debit account']], x.account, (v) => { x.account = v; }, 'Which account'),
          x.busy ? h('div.busy', { role: 'status' }, h('span.spinner'), 'Reading your statement…') : h('label.drop', null, icon('file'), h('b', null, 'Choose a PDF or CSV'), h('span.sub', null, x.file ? x.file.name : 'From your bank’s app or website'), pick),
          x.locked && h('form.unlock', { onsubmit(ev) { ev.preventDefault(); x.password = password.value; read(); } },
            h('p.sub', null, 'This PDF is locked. Banks often say the password in the email it came with.'), password, submitButton()),
          x.error && h('p.err', { role: 'alert' }, x.error),
          h('p.fine', null, icon('lock'), 'The file is read on your phone and never uploaded. Transactions you add are saved like your other entries.')),
        x.result && x.found ? review() : null,
        !x.result && x.done ? noticed() : null,
        !x.result && past.length > 0 && h('section.card', { id: 'past' }, heading('clock', 'Uploaded before'),
          h('ul.rows', null, past.map(p => h('li', null, line(h('span.badge', { style: { '--ch': '215' } }, icon(p.account === 'card' ? 'card' : 'bank')),
            `${shortDate(p.from)} to ${shortDate(p.to)}`, `${WHERE[p.account]} · ${p.added} added`, null))))),
      ],
    };
  }

  A.screens.statements = statements;
})(window.App);
