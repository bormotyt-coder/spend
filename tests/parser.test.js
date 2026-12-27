// Run with:  node tests/parser.test.js
// All messages here are invented. Never add a real bank text.
'use strict';
const assert = require('assert');
const P = require('../parser.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { console.error('  ✗ ' + name + '\n    ' + (e.stack || e).split('\n').slice(0, 4).join('\n    ')); process.exitCode = 1; }
}

function is(text, expected) {
  const got = P.parse(text);
  for (const k of Object.keys(expected)) {
    assert.strictEqual(got[k], expected[k], `${k}: ${JSON.stringify(got[k])} != ${JSON.stringify(expected[k])} for "${text}"`);
  }
}

test('card purchase, ignores the balance', () => {
  is('Purchase of AED 45.50 with Debit Card ending 1234 at CARREFOUR MALL, DUBAI. Avl Balance is AED 1,200.00',
    { kind: 'expense', amount: 45.5, currency: 'AED', merchant: 'CARREFOUR MALL' });
});

test('balance listed first is still skipped', () => {
  is('Available balance: $900.00. You spent $12.99 at Netflix.',
    { kind: 'expense', amount: 12.99, currency: 'USD', merchant: 'Netflix' });
});

test('amount before the currency, merchant after time', () => {
  is('Your card was charged 1,234.00 SAR at 14:32 at Jarir Bookstore on 12/12/2026',
    { kind: 'expense', amount: 1234, currency: 'SAR', merchant: 'Jarir Bookstore' });
});

test('debited to account then merchant', () => {
  is('INR 2,499 debited from a/c XX8890 to Amazon Pay on 01-12-26. Bal INR 10,000',
    { kind: 'expense', amount: 2499, currency: 'INR', merchant: 'Amazon Pay' });
});

test('european decimals and symbols', () => {
  is('Payment of €1.234,56 to Booking.com was made with your card',
    { kind: 'expense', amount: 1234.56, currency: 'EUR', merchant: 'Booking.com' });
});

test('russian purchase', () => {
  is('Покупка 1 250,50 ₽ Пятерочка. Остаток 10 000 ₽',
    { kind: 'expense', amount: 1250.5, currency: 'RUB' });
});

test('three-decimal currencies', () => {
  is('Purchase of KWD 12.500 at Sultan Center', { amount: 12.5, currency: 'KWD' });
  is('Purchase of AED 12,500 at Gold Souk', { amount: 12500 });
});

test('cash withdrawal', () => {
  is('AED 500.00 withdrawn from ATM using card ending 1111', { kind: 'expense', amount: 500 });
  assert.strictEqual(P.categorize('', {}, 'AED 500.00 withdrawn from ATM'), 'cash');
});

test('salary is money in, refunds are their own kind', () => {
  is('Salary of AED 10,000.00 has been credited to your account', { kind: 'income', amount: 10000 });
  is('Refund of AED 30.00 for your purchase at Noon.com', { kind: 'refund', amount: 30 });
  is('Refund of AED 30.00 credited to your Credit Card', { kind: 'refund' });
});

test('credit card bill payments are not spending', () => {
  for (const t of [
    'Credit card payment of AED 3,200.50 was successful',
    'AED 3,200.50 has been debited from your account towards your Credit Card ending 1111',
    'Your payment of AED 3,200.50 has been received on your Credit Card',
    'We have received your payment of AED 3,200.50 for Credit Card ending 1111',
  ]) is(t, { kind: 'ignored', reason: 'Card bill payment', amount: 3200.5 });
});

test('instalment notices and savings transfers are not spending', () => {
  is('Your purchase of AED 3,000.00 has been converted into 6 monthly instalments', { kind: 'ignored', reason: 'Instalment plan notice' });
  is('AED 1,000.00 transferred to your Savings account ending 2222', { kind: 'ignored', reason: 'Moved to savings' });
  is('AED 1,000.00 transferred to Sam', { kind: 'expense' });
});

test('instalment providers count as debts', () => {
  for (const m of ['TABBY', 'Tamara', 'Postpay']) assert.strictEqual(P.categorize(m, {}), 'loans', m);
});

test('purchases made with a credit card still count', () => {
  is('Payment of AED 45.00 to Talabat using your Credit Card', { kind: 'expense', amount: 45 });
  is('AED 45.00 debited for Credit Card purchase at Zara', { kind: 'expense' });
  is('Purchase of AED 45.00 with Credit Card ending 1111 at Zara. Available limit AED 9,000', { kind: 'expense' });
});

test('"credit card" is not money in', () => {
  is('AED 80.00 spent on your Credit Card at Shell', { kind: 'expense', merchant: 'Shell' });
});

test('one-time codes are ignored', () => {
  is('123456 is your OTP for a purchase of AED 50.00 at Shop', { kind: 'ignored', amount: null });
  is('Your verification code is 9921. Do not share it.', { kind: 'ignored' });
  is('Use 445566 as your OTP to pay AED 10', { kind: 'ignored' });
});

test('a "never share your OTP" footer does not hide a purchase', () => {
  is('AED 20.00 spent at Costa Coffee. Never share your OTP or password.',
    { kind: 'expense', amount: 20, merchant: 'Costa Coffee' });
});

test('declined payments are ignored', () => {
  is('Your transaction of AED 90.00 at Zara was declined due to insufficient funds', { kind: 'ignored' });
});

test('marketing is ignored, unclear messages go to review', () => {
  is('Enjoy our new app today!', { kind: 'ignored' });
  is('AED 75.00 - Ref 99812', { kind: 'review', amount: 75 });
  is('A purchase was made on your card', { kind: 'review', amount: null });
});

test('delivery, nights out and fixed bills get their own categories', () => {
  const is = (m, c) => assert.strictEqual(P.categorize(m, {}), c, m);
  is('TALABAT', 'delivery'); is('Careem Food', 'delivery'); is('Noon Food', 'delivery');
  is('Careem', 'transport'); is('Noon.com', 'shopping');
  is('Sky Lounge', 'fun'); is('VOX Cinemas', 'fun');
  is('Netflix', 'subs'); is('Gym Nation Fitness', 'subs');
  is('DEWA', 'bills'); is('Lulu Exchange', 'family'); is('Lulu Hypermarket', 'groceries');
});

test('a utility named without "at" or "to" is still a bill', () => {
  const text = 'AED 500 debited for DEWA';
  assert.strictEqual(P.categorize(P.parse(text).merchant, {}, text), 'bills');
});

test('dates written in a text, day first', () => {
  const on = (t) => P.dateOf(t, '2027-01-10');
  assert.strictEqual(on('spent on 05/01/2027 at Shop'), '2027-01-05');
  assert.strictEqual(on('on 23-DEC-26 14:02'), '2026-12-23');
  assert.strictEqual(on('2026-12-21 09:00'), '2026-12-21');
  assert.strictEqual(on('on 12/31/2026'), null);
  assert.strictEqual(on('valid until 05/02/2027'), null);
  assert.strictEqual(on('AED 20.50 at Shop'), null);
});

test('categories: keywords, then learned rules win', () => {
  assert.strictEqual(P.categorize('CARREFOUR MALL', {}), 'groceries');
  assert.strictEqual(P.categorize('Uber Eats', {}), 'delivery');
  assert.strictEqual(P.categorize('UBER *TRIP', {}), 'transport');
  assert.strictEqual(P.categorize('Corner Place', {}), 'other');
  assert.strictEqual(P.categorize('CORNER PLACE 0042', { 'corner place': 'dining' }), 'dining');
  assert.strictEqual(P.categorize('constructor', {}), 'other');
});

test('which account a text is about', () => {
  assert.strictEqual(P.parse('AED 20 spent with your Credit Card at SHOP').account, 'card');
  assert.strictEqual(P.parse('AED 20 debited from your account for DEWA').account, 'debit');
  assert.strictEqual(P.parse('AED 20 spent at SHOP').account, '');
  assert.strictEqual(P.parse('AED 500 debited towards your Credit Card').account, 'cardpay');
});

test('Apple Pay automation lines', () => {
  const p = (t) => { const r = P.parse(t); return [r.kind, r.amount, r.currency, r.merchant, r.account]; };
  assert.deepStrictEqual(p('Apple Pay: AED 45.00 at Talabat with Visa'), ['expense', 45, 'AED', 'Talabat', '']);
  assert.deepStrictEqual(p('Apple Pay: AED1,245.50 at Zara, Dubai Mall with My Credit Card'), ['expense', 1245.5, 'AED', 'Zara, Dubai Mall', 'card']);
  assert.deepStrictEqual(p('Apple Pay: د.إ.‏ 45.00 at Costa Coffee with Debit'), ['expense', 45, null, 'Costa Coffee', 'debit']);
  assert.deepStrictEqual(p('Apple Pay: 18 at Costa'), ['expense', 18, null, 'Costa', '']);
  assert.deepStrictEqual(p('Apple Pay:  at Costa with Visa').slice(0, 2), ['review', null]);
});

test('Dhs with a full stop', () => {
  assert.deepStrictEqual([P.parse('Purchase of Dhs. 1,245.00 at Zara').amount, P.parse('Purchase of Dhs. 1,245.00 at Zara').currency], [1245, 'AED']);
  const r = P.parse('Purchase of AED 45.00 with Credit Card ending 1234 at TALABAT, DUBAI. Avl Cr. Limit is AED 5,000.00');
  assert.deepStrictEqual([r.kind, r.amount, r.merchant, r.account], ['expense', 45, 'TALABAT', 'card']);
});

test('reads what is left: a balance for debit, a limit for credit', () => {
  is('Purchase of AED 20.00 with Debit Card ending 1111 at BLUE DOOR, DUBAI. Avl Balance is AED 980.00.', { kind: 'expense', account: 'debit', balance: 980, limit: undefined });
  is('Purchase of AED 20.00 with Credit Card ending 2222 at THE BLUE DOOR, DUBAI. Avl Cr. Limit is AED 9,980.00', { account: 'card', merchant: 'THE BLUE DOOR', limit: 9980, balance: undefined });
  is('AED 70.00 has been credited to your account 111XXX towards instant transfer. The available balance is AED 1,050.00.', { kind: 'income', balance: 1050 });
  is('Purchase of AED 50.00 with Debit Card ending 1111 at BLUE DOOR, LONDON. Avl Balance is AED 900.00. Pls refer stmt for exact amt.', { kind: 'expense', approx: true, balance: 900 });
});

test('Tabby and Tamara paid by card transfer are spending', () => {
  is('Funds Transfer of AED 120.50 has been made using your Debit Card ending 1111 at Tamara. Your current balance is AED 800.00.', { kind: 'expense', amount: 120.5, merchant: 'Tamara', account: 'debit', balance: 800 });
});

test('both reports of a card payment are the card payment', () => {
  is('AED 1,234.56 has been deducted from your account 111XXX towards payment of your Credit Card ending 2222.', { kind: 'ignored', account: 'cardpay', amount: 1234.56 });
  is('Payment of AED 1234.56 towards your Credit Card ending 2222 on 21/12/2026 was received through Online Banking. Your available limit is AED 9,000.00.', { kind: 'ignored', account: 'cardpay', limit: 9000 });
});

test('a bank transfer asks who it was for', () => {
  is('AED 900.00 has been deducted from your account 111XXX for issuance of Telegraphic Transfer. The available balance is AED 100.00.', { kind: 'review', transfer: true, amount: 900, balance: 100 });
  is('Purchase of AED 9.00 with Debit Card ending 1111 at WIRE TRANSFER CAFE, DUBAI', { kind: 'expense', transfer: undefined });
});

test('reminders, statements, approvals and adverts move no money', () => {
  const due = P.parse('Your installment of AED 700.00 for your AUTO LOAN No. 1XXX1 is due on 24/12/2026. Please ensure sufficient funds are available.');
  assert.deepStrictEqual([due.kind, due.amount, due.due], ['ignored', 700, { name: 'auto loan', date: '2026-12-24' }]);
  const st = P.parse('Credit Card Mini Stmt for Card ending 2222: Statement date 20/12/26. Total Amt Due AED 1234.56, Due Date 14/01/27. Min Amt Due AED .00');
  assert.deepStrictEqual([st.kind, st.statement], ['ignored', { total: 1234.56, date: '2026-12-20', due: '2027-01-14' }]);
  is('A payment on your card needs your confirmation. Please log in to your app.', { kind: 'ignored' });
  is('Win up to AED 500 cashback when you shop now. T&Cs apply.', { kind: 'ignored' });
  is('Please disregard the SMS you received between 19 and 20 December.', { kind: 'ignored' });
  is('AED 20 cashback has been credited to your account 111XXX', { kind: 'refund', amount: 20 });
});

test('salary is marked, subscriptions beat the shop they belong to', () => {
  is('Salary of AED 9,000.00 has been credited into your account 111XXX.', { kind: 'income', salary: true });
  assert.strictEqual(P.categorize('TALABAT PRO', {}), 'subs');
  assert.strictEqual(P.categorize('noon one', {}), 'subs');
  assert.strictEqual(P.categorize('TALABAT', {}), 'delivery');
});

console.log(`\n${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
