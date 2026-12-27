const assert = require('assert');
const S = require('../statements.js');
const P = require('../parser.js');

let passed = 0;
const test = (name, fn) => {
  try { fn(); passed++; } catch (e) { process.exitCode = 1; console.log(`✗ ${name}\n${e.message}`); }
};
const today = '2027-01-10';
// Builds PDF-like pieces: each row is [y, [x, text], …]
const lines = (rows) => S.linesFrom(rows.flatMap(([y, ...cells]) => cells.map(([x, str]) => ({ x, y, str, w: str.length * 5, page: 1 }))));
const brief = (r) => r.txs.map(t => [t.date, t.dir, t.amount, t.merchant]);

test('card statement: CR marks payments and refunds', () => {
  const r = S.fromPdf(lines([
    [700, [40, 'Previous balance'], [500, '1,000.00']],
    [680, [40, '02/12/2026'], [110, '03/12/2026'], [180, 'CARREFOUR HYPERMARKET DUBAI AE'], [500, '240.00']],
    [660, [40, '05/12/2026'], [180, 'PAYMENT RECEIVED - THANK YOU'], [500, '1,000.00 CR']],
    [640, [40, '07/12/2026'], [180, 'NETFLIX.COM SINGAPORE SG'], [360, 'USD 12.00'], [500, '44.07']],
    [620, [40, 'New balance'], [500, '284.07']],
  ]), { account: 'card', today });
  assert.deepStrictEqual(brief(r).map(x => x.slice(0, 3)), [['2026-12-02', 'out', 240], ['2026-12-05', 'in', 1000], ['2026-12-07', 'out', 44.07]]);
  assert.strictEqual(r.txs[0].merchant, 'Carrefour Hypermarket');
  assert.strictEqual(r.difference, 0);
});

test('account statement: debit and credit columns, with a balance', () => {
  const r = S.fromPdf(lines([
    [720, [40, 'Date'], [110, 'Description'], [330, 'Debit'], [420, 'Credit'], [510, 'Balance']],
    [700, [40, 'Opening balance'], [510, '2,000.00']],
    [680, [40, '20-Dec-2026'], [110, 'SALARY WPS'], [420, '15,000.00'], [510, '17,000.00']],
    [660, [40, '22-Dec-2026'], [110, 'POS 4111XXXXXXXX1111 TALABAT DUBAI'], [330, '95.50'], [510, '16,904.50']],
    [640, [40, '23-Dec-2026'], [110, 'ATM CASH WITHDRAWAL MARINA'], [330, '500.00'], [510, '16,404.50']],
    [620, [40, 'Closing balance'], [510, '16,404.50']],
    [600, [40, 'Total debits'], [330, '595.50']],
  ]), { account: 'debit', today });
  assert.deepStrictEqual(brief(r).map(x => x.slice(0, 3)), [['2026-12-20', 'in', 15000], ['2026-12-22', 'out', 95.5], ['2026-12-23', 'out', 500]]);
  assert.strictEqual(r.difference, 0);
  assert.strictEqual(r.txs[1].merchant, 'Talabat');
});

test('account statement without column headings reads direction from the balance', () => {
  const r = S.fromPdf(lines([
    [720, [40, 'Balance brought forward'], [500, '1,000.00']],
    [700, [40, '21 Dec'], [110, 'SOMETHING IN'], [400, '100.00'], [500, '1,100.00']],
    [680, [40, '22 Dec'], [110, 'SOMETHING OUT'], [400, '40.00'], [500, '1,060.00']],
    [660, [40, '23 Dec'], [110, 'ANOTHER OUT'], [400, '60.00'], [500, '1,000.00']],
    [640, [40, 'Statement date 31/12/2026']],
  ]), { account: 'debit', today });
  assert.deepStrictEqual(brief(r).map(x => x.slice(0, 3)), [['2026-12-21', 'in', 100], ['2026-12-22', 'out', 40], ['2026-12-23', 'out', 60]]);
});

test('CSV with a signed amount column', () => {
  const r = S.fromCsv('Transaction Date,Description,Amount\n01/12/2026,"SPOTIFY P1, STOCKHOLM",-21.99\n02/12/2026,TRANSFER FROM SAM,500\n03/12/2026,CAREEM RIDE,-30', { account: 'debit', today });
  assert.deepStrictEqual(brief(r).map(x => x.slice(0, 3)), [['2026-12-01', 'out', 21.99], ['2026-12-02', 'in', 500], ['2026-12-03', 'out', 30]]);
});

test('CSV with debit and credit columns, semicolons and month-name dates', () => {
  const r = S.fromCsv('﻿Account 123\nDate;Narration;Debit;Credit;Balance\n24 Dec 2026;PLAYSTATION NETWORK;69.00;;931.00\n25 Dec 2026;REFUND NOON;;20.00;951.00', { account: 'debit', today });
  assert.deepStrictEqual(brief(r), [['2026-12-24', 'out', 69, 'Playstation Network'], ['2026-12-25', 'in', 20, 'Refund Noon']]);
});

test('what each line becomes', () => {
  const c = (description, dir, account) => S.classify({ description, dir, merchant: S.cleanName(description), amount: 1 }, account);
  assert.strictEqual(c('PAYMENT RECEIVED THANK YOU', 'in', 'card').account, 'cardpay');
  assert.strictEqual(c('REFUND AMAZON', 'in', 'card').kind, 'refund');
  assert.strictEqual(c('CREDIT CARD PAYMENT 5241', 'out', 'debit').account, 'cardpay');
  assert.strictEqual(c('SALARY DEC', 'in', 'debit').kind, 'income');
  assert.strictEqual(c('ATM WDL CASH WITHDRAWAL', 'out', 'debit').category, 'cash');
  assert.strictEqual(c('ANNUAL FEE', 'out', 'card').kind, 'expense');
  assert.strictEqual(P.categorize('Annual Fee', {}), 'fees');
});

test('checking typed entries against the statement', () => {
  const tx = (date, description, amount, dir = 'out') => ({ date, description, merchant: S.cleanName(description), amount, dir });
  const entry = (date, merchant, value, extra) => ({ date, merchant, value, amount: value, currency: 'AED', kind: 'expense', account: '', note: '', row: {}, ...extra });
  const entries = [
    entry('2026-12-02', 'Carrefour', 240),
    entry('2026-12-04', 'Talabat', 45),
    entry('2026-12-09', 'Cash coffee', 18),
    entry('2026-12-07', 'Netflix', 44, { amount: 12, currency: 'USD' }),
  ];
  const r = S.reconcile([
    tx('2026-12-03', 'CARREFOUR HYPERMARKET', 240), tx('2026-12-04', 'TALABAT DUBAI', 54),
    tx('2026-12-07', 'NETFLIX.COM', 44.9), tx('2026-12-10', 'ADNOC 123', 150),
  ], entries, { account: 'card', currency: 'AED' });
  assert.deepStrictEqual(r.matched.map(m => m.entry.merchant).sort(), ['Carrefour', 'Netflix']);
  assert.deepStrictEqual(r.differs.map(m => [m.entry.value, m.tx.amount]), [[45, 54]]);
  assert.deepStrictEqual(r.missing.map(t => t.amount), [150]);
  assert.deepStrictEqual(r.extra.map(e => e.merchant), ['Cash coffee']);
});

test('the same file twice adds nothing', () => {
  const txs = S.fromCsv('Date,Description,Amount\n01/12/2026,LULU,100\n01/12/2026,LULU,100', { account: 'card', today }).txs;
  const entry = { date: '2026-12-01', merchant: 'Lulu', value: 100, currency: 'AED', kind: 'expense', account: 'card', note: '', row: {} };
  assert.strictEqual(S.reconcile(txs, [entry, { ...entry }], { account: 'card', currency: 'AED' }).missing.length, 0);
});

test('instalment plans on a card statement', () => {
  assert.deepStrictEqual(S.instalments([
    { date: '2026-11-05', dir: 'out', amount: 300, description: 'EPP SHARAF DG 2/12' },
    { date: '2026-12-05', dir: 'out', amount: 300, description: 'EPP SHARAF DG 3/12' },
    { date: '2026-12-09', dir: 'out', amount: 50, description: 'LUNCH 1/2' },
  ]), [{ name: 'Sharaf Dg', amount: 300, left: 9, date: '2026-12-05' }]);
});

console.log(`${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
