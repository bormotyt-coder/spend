// ═══════════════════════════════════════════════════════════════
// Bank and card statements: PDF text or CSV → transactions, then compare
// them with what's already in the app. Pure functions, no DOM. The file is
// read on your phone and never uploaded.
// ═══════════════════════════════════════════════════════════════
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./parser.js'));
  else root.SpendStatements = factory(root.SpendParser);
})(typeof self !== 'undefined' ? self : this, function (P) {
  'use strict';

  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const DATE = String.raw`(?:\d{4}-\d{2}-\d{2}|\d{1,2}[\/.-]\d{1,2}[\/.-](?:20\d\d|\d\d)|\d{1,2}[ -]?(?:${MONTHS.join('|')})[a-z]*(?:[ ,-]{1,2}(?:20\d\d|\d\d)(?![\d.,]))?)`;
  const LEADING_DATE = new RegExp(`^\\s*(${DATE})(?![\\d\\/])`, 'i');
  const MONEY = String.raw`\(?-?\s?(?:(?:AED|Dhs?)\s?)?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}\)?-?(?:\s?(?:CR|DR)\b)?`;
  const TRAILING_MONEY = new RegExp(`(?:^|\\s)(${MONEY})\\s*$`, 'i');
  const WHOLE_MONEY = new RegExp(`^\\s*(${MONEY})\\s*$`, 'i');

  const OPENING = /\b(opening\s+balance|previous\s+(statement\s+)?balance|balance\s+brought\s+forward|brought\s+forward)\b/i;
  const CLOSING = /\b(closing\s+balance|new\s+balance|total\s+outstanding|balance\s+carried\s+forward|carried\s+forward|statement\s+balance|current\s+balance)\b/i;
  const NOT_A_TRANSACTION = /\b(total\s+(debits?|credits?|withdrawals?|deposits?|purchases|amount)|credit\s+limit|available\s+(credit|balance|limit)|minimum\s+(amount\s+|payment\s+)?(due|payment)|payment\s+due\s+date|statement\s+(date|period))\b/i;
  const IN_WORDS = /\b(salary|payroll|wps|payment\s+(received|thank)|thank\s+you|refund|reversal|cash\s?back|profit\s+(paid|credit)|interest\s+(paid|credit)|transfer\s+from|inward|credit\s+transfer\s+from)\b/i;

  function money(token) {
    const text = String(token).trim();
    const crdr = /(CR|DR)$/i.exec(text);
    const negative = /^\(|^-|-\s*(CR|DR)?$|^\(?\s?-/i.test(text);
    const digits = text.replace(/(CR|DR)$/i, '').replace(/[^\d.]/g, '');
    const value = Number(digits);
    return digits && Number.isFinite(value) ? { value, negative, mark: crdr ? crdr[1].toUpperCase() : '' } : null;
  }

  // → { y (null if not written), m, d, numeric }
  function dateParts(token) {
    const t = String(token).trim().toLowerCase();
    let x;
    if ((x = /^(\d{4})-(\d\d)-(\d\d)/.exec(t))) return { y: +x[1], m: +x[2], d: +x[3] };
    if ((x = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/.exec(t))) return { y: +x[3] < 100 ? 2000 + +x[3] : +x[3], m: +x[2], d: +x[1], numeric: true };
    if ((x = new RegExp(`^(\\d{1,2})[ -]?(${MONTHS.join('|')})[a-z]*(?:[ ,-]{1,2}(\\d{2,4}))?`).exec(t))) {
      return { y: x[3] ? (+x[3] < 100 ? 2000 + +x[3] : +x[3]) : null, m: MONTHS.indexOf(x[2]) + 1, d: +x[1] };
    }
    return null;
  }
  function isoDate(y, m, d) {
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date.toISOString().slice(0, 10) : null;
  }
  // Turns the raw dates of every row into ISO dates. Day first, unless the file
  // proves otherwise. A date without a year takes the latest year that keeps it
  // on or before the newest date in the file.
  function settleDates(rows, today) {
    const monthFirst = rows.some(r => r.when.numeric && r.when.m > 12) && !rows.some(r => r.when.numeric && r.when.d > 12);
    for (const r of rows) if (monthFirst && r.when.numeric) [r.when.m, r.when.d] = [r.when.d, r.when.m];
    const full = rows.filter(r => r.when.y).map(r => isoDate(r.when.y, r.when.m, r.when.d)).filter(Boolean).sort();
    const newest = full.pop() || today;
    for (const r of rows) {
      let { y, m, d } = r.when;
      if (!y) {
        y = +newest.slice(0, 4);
        if (isoDate(y, m, d) > newest) y--;
      }
      r.date = isoDate(y, m, d);
      delete r.when;
    }
    return rows.filter(r => r.date && r.date <= today);
  }

  // "POS PURCHASE 4567XXXXXXXX1234 CARREFOUR HYPERMARKET DUBAI AE" → "Carrefour Hypermarket"
  function cleanName(description) {
    let s = ` ${description} `
      .replace(/\b(USD|EUR|GBP|SAR|INR|AED)\s?[\d,]+\.\d{2}\b/gi, ' ')
      .replace(new RegExp(`\\b${DATE}(?![\\d])`, 'gi'), ' ')
      .replace(/\b[\dX*]{6,}\b/gi, ' ')
      .replace(/\b(pos|ecom|e-commerce|online|purchase|transaction|card\s*(no\.?|number|ending)?|visa|mastercard|debit|apple\s*pay|contactless|ref\.?\s*(no\.?)?|auth(\s*code)?|value\s+date)\b[:\- ]*/gi, ' ')
      .replace(/\s+/g, ' ').trim()
      .replace(/(\s+(AE|ARE|US|USA|GB|GBR|IE|IRL|NL|SG|LU))+$/i, '')
      .replace(/\s+(DUBAI|ABU\s?DHABI|SHARJAH|AJMAN|AL\s?AIN|SINGAPORE|LONDON|LUXEMBOURG|AMSTERDAM|DUBLIN|STOCKHOLM)$/i, '')
      .replace(/^[\s\-:*.\/]+|[\s\-:*.\/]+$/g, '');
    if (s && s === s.toUpperCase()) s = s.toLowerCase().replace(/(^|[\s\-&*(])\p{L}/gu, (x) => x.toUpperCase());
    return (s || String(description).trim()).slice(0, 60);
  }

  // ── PDF: text pieces with positions → lines ────────────────
  // pieces: [{ str, x, y, w, page }], y growing upwards as PDFs have it.
  function linesFrom(pieces) {
    const sorted = pieces.filter(p => p.str.trim()).sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);
    const lines = [];
    for (const p of sorted) {
      const line = lines[lines.length - 1];
      if (line && line.page === p.page && Math.abs(line.y - p.y) <= 2.5) line.cells.push(p);
      else lines.push({ page: p.page, y: p.y, cells: [p] });
    }
    for (const line of lines) {
      line.cells.sort((a, b) => a.x - b.x);
      line.text = line.cells.map(c => c.str.trim()).join(' ').replace(/\s+/g, ' ');
    }
    return lines;
  }

  const centre = (c) => c.x + (c.w || 0) / 2;
  function columnsOf(line) {
    const find = (re) => line.cells.find(c => re.test(c.str.trim()));
    const out = find(/^(debits?|withdrawals?|paid\s*out|money\s*out)(\s*\(.*\))?$|^debit\s+amount/i);
    const into = find(/^(credits?|deposits?|paid\s*in|money\s*in)(\s*\(.*\))?$|^credit\s+amount/i);
    const balance = find(/^(running\s+)?balance(\s*\(.*\))?$/i);
    if (out && into) return { out: centre(out), into: centre(into), balance: balance ? centre(balance) : null };
    return balance && find(/^(transaction\s+)?date$/i) ? { out: null, into: null, balance: centre(balance) } : null;
  }

  // Where on the page an amount sat: the cell that ends with it.
  function placeOf(line, token) {
    for (let i = line.cells.length - 1; i >= 0; i--) {
      const c = line.cells[i];
      if (c.str.includes(token.trim()) && !c.used) { c.used = true; return centre(c); }
    }
    return null;
  }

  function fromPdf(lines, { account, today }) {
    const rows = [];
    let cols = null, opening = null, closing = null;
    for (const line of lines) {
      cols = columnsOf(line) || cols;
      let text = line.text;
      const last = TRAILING_MONEY.exec(text);
      if (last && OPENING.test(text) && opening === null) { opening = money(last[1]); continue; }
      if (last && CLOSING.test(text)) { closing = money(last[1]); continue; }
      const dated = LEADING_DATE.exec(text);
      if (!dated) continue;
      text = text.slice(dated[0].length);
      const second = LEADING_DATE.exec(text);             // posting or value date
      if (second) text = text.slice(second[0].length);
      const amounts = [];
      for (let x; amounts.length < 3 && (x = TRAILING_MONEY.exec(text));) {
        amounts.unshift({ ...money(x[1]), token: x[1] });
        text = text.slice(0, x.index);
      }
      if (!amounts.length || NOT_A_TRANSACTION.test(text) || OPENING.test(text) || CLOSING.test(text)) continue;
      for (let i = amounts.length - 1; i >= 0; i--) amounts[i].place = placeOf(line, amounts[i].token);
      const description = text.replace(/\s+/g, ' ').trim();
      if (!description) continue;
      rows.push({ when: dateParts(dated[1]), description, amounts, cols });
    }
    return finish(rows, { account, today, opening: opening && signed(opening), closing: closing && signed(closing) });
  }
  const signed = (m) => m.negative ? -m.value : m.value;

  // ── CSV ────────────────────────────────────────────────────
  function csvRows(text) {
    const clean = String(text).replace(/^\ufeff/, '');
    const head = clean.split(/\r?\n/, 30).join('\n');
    const delimiter = [',', ';', '\t'].sort((a, b) => head.split(b).length - head.split(a).length)[0];
    const rows = [];
    let row = [], cell = '', quoted = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (quoted) {
        if (ch !== '"') cell += ch;
        else if (clean[i + 1] === '"') { cell += '"'; i++; }
        else quoted = false;
      } else if (ch === '"') quoted = true;
      else if (ch === delimiter) { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && clean[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  function fromCsv(text, { account, today }) {
    const table = csvRows(text);
    const headAt = table.slice(0, 40).findIndex(r => r.some(c => /date/i.test(c)) && r.some(c => /amount|debit|credit|withdrawal|deposit/i.test(c)));
    if (headAt < 0) return finish([], { account, today });
    const head = table[headAt].map(c => c.trim().toLowerCase());
    const col = (...res) => { for (const re of res) { const i = head.findIndex(h => re.test(h)); if (i >= 0) return i; } return -1; };
    const at = {
      date: col(/^trans(action)?\.?\s*date/, /^date/, /date/),
      description: col(/desc|narration|particular|merchant|detail|remark/, /^transaction$/, /reference/),
      out: col(/^(debit|withdrawal|paid\s*out|money\s*out)(?!.*credit)/),
      into: col(/^(credit|deposit|paid\s*in|money\s*in)(?!.*(debit|card))/),
      amount: col(/^(billing\s+|transaction\s+)?amount.*(aed)?/, /amount/),
      balance: col(/balance/),
      mark: col(/^(dr\s*\/\s*cr|cr\s*\/\s*dr|type|indicator)$/),
    };
    const rows = [];
    for (const r of table.slice(headAt + 1)) {
      const when = at.date >= 0 && dateParts(r[at.date] || '');
      if (!when) continue;
      const read = (i) => { const c = i >= 0 ? String(r[i] || '').trim().replace(/^(-?)\s*(\d[\d,]*)$/, '$1$2.00').replace(/(\.\d)(?!\d)/, '$10') : ''; const x = WHOLE_MONEY.exec(c); return x ? money(x[1]) : null; };
      const out = read(at.out), into = read(at.into), one = read(at.amount), balance = read(at.balance);
      let amount = null, column = '';
      if (out && out.value) { amount = out; column = 'out'; }
      else if (into && into.value) { amount = into; column = 'into'; }
      else if (one && one.value) amount = one;
      if (!amount) continue;
      const mark = at.mark >= 0 ? /^\s*(cr|c|credit)\s*$/i.test(r[at.mark]) ? 'CR' : /^\s*(dr|d|debit)\s*$/i.test(r[at.mark]) ? 'DR' : '' : '';
      rows.push({
        when, description: String(r[at.description] || '').replace(/\s+/g, ' ').trim() || 'Transaction',
        amounts: [{ ...amount, mark: amount.mark || mark }], column, balanceValue: balance ? signed(balance) : null,
      });
    }
    return finish(rows, { account, today });
  }

  // ── Decide which way the money went ────────────────────────
  function finish(rows, { account, today, opening = null, closing = null }) {
    // Which of a line's amounts is the running balance?
    const balanceLast = rows.filter(r => r.amounts.length > 1).filter((r, i, many) => {
      const n = (x) => signed(x.amounts[x.amounts.length - 1]);
      const near = (a, b) => Math.abs(Math.abs(a - b) - r.amounts[r.amounts.length - 2].value) < 0.011;
      return (i > 0 && near(n(r), n(many[i - 1]))) || (i + 1 < many.length && near(n(r), n(many[i + 1])));
    }).length >= Math.max(1, rows.filter(r => r.amounts.length > 1).length * 0.6);

    for (const r of rows) {
      const list = r.amounts;
      const hasBalance = list.length > 1 && (balanceLast || (r.cols && r.cols.balance !== null && r.cols.balance !== undefined
        && list[list.length - 1].place !== null && Math.abs(list[list.length - 1].place - r.cols.balance) < 40));
      if (hasBalance) r.balanceValue = signed(list.pop());
      // With Debit and Credit columns one of them may read 0.00.
      const real = list.filter(a => a.value);
      r.money = real[real.length - 1] || null;
    }
    const found = rows.filter(r => r.money);

    const negatives = found.filter(r => r.money.negative).length;
    // In a single signed column, the common sign is spending.
    const outIsNegative = negatives > found.length / 2;
    // Is the file oldest first or newest first? Whichever makes the running balance work.
    const has = (r) => r && r.balanceValue !== undefined && r.balanceValue !== null;
    const fitsStep = (r, other) => has(r) && has(other) && Math.abs(Math.abs(r.balanceValue - other.balanceValue) - r.money.value) < 0.011;
    const newestFirst = found.filter((r, i) => fitsStep(r, found[i + 1])).length > found.filter((r, i) => fitsStep(r, found[i - 1])).length;
    found.forEach((r, i) => {
      const m = r.money;
      if (m.mark) r.dir = m.mark === 'CR' ? 'in' : 'out';
      else if (r.column) r.dir = r.column === 'out' ? 'out' : 'in';
      else if (r.cols && r.cols.out !== null && m.place !== null) r.dir = Math.abs(m.place - r.cols.out) <= Math.abs(m.place - r.cols.into) ? 'out' : 'in';
      else {
        const earlier = found[newestFirst ? i + 1 : i - 1];
        const prior = has(earlier) ? earlier.balanceValue : !earlier && opening !== null ? opening : null;
        const step = has(r) && prior !== null && Math.abs(Math.abs(r.balanceValue - prior) - m.value) < 0.011 ? r.balanceValue - prior : undefined;
        if (step !== undefined) r.dir = (step > 0) === (account === 'debit') ? 'in' : 'out';
        else if (negatives) r.dir = m.negative === outIsNegative ? 'out' : 'in';
        else r.dir = IN_WORDS.test(r.description) ? 'in' : 'out';
      }
    });

    const txs = settleDates(found.map(r => ({
      when: r.when, description: r.description, merchant: cleanName(r.description), amount: r.money.value, dir: r.dir,
    })), today);

    // Does it add up? A card's balance grows with spending; an account's shrinks.
    let difference = null;
    if (opening !== null && closing !== null && txs.length) {
      const net = txs.reduce((a, t) => a + (t.dir === 'out' ? t.amount : -t.amount), 0);
      difference = Math.round((closing - (account === 'card' ? opening + net : opening - net)) * 100) / 100 || 0;
    }
    const dates = txs.map(t => t.date).sort();
    const total = (dir) => Math.round(txs.filter(t => t.dir === dir).reduce((a, t) => a + t.amount, 0) * 100) / 100;
    return { txs, from: dates[0] || null, to: dates[dates.length - 1] || null, out: total('out'), in: total('in'), difference };
  }

  // What a statement line is, in the app's terms.
  function classify(tx, account) {
    const d = tx.description;
    const done = (kind, extra) => Object.assign({ kind, account, merchant: tx.merchant }, extra);
    if (tx.dir === 'in') {
      if (account === 'card') return /payment|thank\s*you|auto\s*pay|direct\s+debit|transfer/i.test(d) && !/refund|reversal/i.test(d)
        ? done('ignored', { account: 'cardpay', merchant: 'Card payment' }) : done('refund');
      return /refund|reversal/i.test(d) ? done('refund') : done('income', { merchant: /salary|payroll|wps/i.test(d) ? 'Salary' : tx.merchant });
    }
    if (account === 'debit') {
      if (/credit\s*card|\bcc\s*(payment|pymt)|card\s*(bill|payment)/i.test(d)) return done('ignored', { account: 'cardpay', merchant: 'Card payment' });
      if (/\b(to|into)\s+(my\s+|your\s+)?sav(ings?|er)\b|savings\s+transfer/i.test(d)) return done('ignored', { merchant: 'To savings' });
    }
    if (/\batm\b|cash\s+withdrawal|cwdl/i.test(d) && !/fee|charge/i.test(d)) return done('expense', { category: 'cash', merchant: 'Cash withdrawal' });
    const category = P.categorize(tx.merchant, {}, null) === 'other' ? P.categorize(d, {}, null) : null;
    return done('expense', category && category !== 'other' ? { category } : null);
  }

  // ── Compare with what's in the app ─────────────────────────
  const day = (s) => Date.parse(`${s}T00:00:00Z`) / 864e5;
  const words = (s) => new Set(String(s || '').toLowerCase().match(/\p{L}{4,}/gu) || []);
  const sameName = (a, b) => { const x = words(a); return [...words(b)].some(w => x.has(w)); };

  // entries: the app's transactions { date, kind, amount, value, currency,
  // merchant, account (may be ''), note, row: { raw_text } }.
  function reconcile(txs, entries, { account, currency, assume }) {
    const fits = (e, t) => {
      if (e.account && e.account !== account && !(e.account === 'cardpay' && t.as.account === 'cardpay')) return false;
      if (e.kind === 'ignored') return t.as.kind === 'ignored';
      return t.dir === 'out' ? e.kind === 'expense' || (e.kind === 'ignored') : e.kind === 'income' || e.kind === 'refund';
    };
    const list = txs.map(t => ({ ...t, as: classify(t, account) }));
    const usable = entries.filter(e => e.value !== null && e.value !== undefined);
    const used = new Set(), done = new Set(), matched = [], differs = [];
    const pair = (into, close, passes) => {
      for (const t of list) {
        if (done.has(t)) continue;
        let best = null, score = Infinity;
        for (const e of usable) {
          if (used.has(e) || !fits(e, t) || !close(e, t)) continue;
          const gap = Math.abs(day(e.date) - day(t.date));
          if (gap > passes) continue;
          const s = gap - (sameName(`${e.merchant} ${e.row.raw_text || ''}`, t.description) ? 0.5 : 0);
          if (s < score) { best = e; score = s; }
        }
        if (best) { used.add(best); done.add(t); into.push({ tx: t, entry: best }); }
      }
    };
    pair(matched, (e, t) => Math.abs(e.value - t.amount) < 0.011, 0);
    pair(matched, (e, t) => Math.abs(e.value - t.amount) < 0.011, 4);
    // Foreign purchases: the bank's rate and fees move the total a little.
    pair(matched, (e, t) => e.currency !== currency && Math.abs(e.value - t.amount) <= t.amount * 0.04, 4);
    // Same shop, same days, different amount: probably a typo or a tip.
    pair(differs, (e, t) => sameName(`${e.merchant} ${e.note || ''}`, t.merchant), 3);

    const from = list.reduce((a, t) => !a || t.date < a ? t.date : a, '');
    const to = list.reduce((a, t) => t.date > a ? t.date : a, '');
    return {
      matched, differs,
      missing: list.filter(t => !done.has(t)),
      extra: entries.filter(e => !used.has(e) && e.kind !== 'ignored' && e.kind !== 'review'
        && (e.account || assume || account) === account && e.date >= from && e.date <= to),
    };
  }

  // Instalment lines like "EPP 3/12" → plans with payments still to come.
  function instalments(txs) {
    const plans = new Map();
    for (const t of [...txs].sort((a, b) => a.date.localeCompare(b.date))) {
      if (t.dir !== 'out' || !/epp|easy\s*pay|instal{1,2}ment|\bemi\b|\bipp\b|smart\s*pay|flexi/i.test(t.description)) continue;
      const x = /\b(\d{1,2})\s*(?:\/|of)\s*(\d{1,2})\b/i.exec(t.description);
      if (!x || +x[2] < 2 || +x[1] > +x[2]) continue;
      const name = cleanName(t.description.replace(x[0], ' ')).replace(/\b(epp|easy\s*payment\s*plan|instal{1,2}ment|emi|ipp)\b/gi, ' ').replace(/[\s\-:]+/g, ' ').trim() || 'Card instalment';
      plans.set(`${name}|${t.amount}`, { name, amount: t.amount, left: +x[2] - +x[1], date: t.date });
    }
    return [...plans.values()].filter(p => p.left > 0);
  }

  return { linesFrom, fromPdf, fromCsv, classify, reconcile, instalments, cleanName, csvRows };
});
