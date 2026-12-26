# Spend

A spending tracker for iPhone, fed by bank text messages.

## What it shows

- **Safe to spend today:** salary minus everything reserved, divided by the days
  left to payday (the 20th by default). Unspent money spreads over the rest of
  the period.
- **Plan tab:** salary and bills, loans and instalment plans (what's left, when
  each ends), subscriptions with renewal dates, and savings goals.
- **Reserved money** (savings, debt payments, subscriptions, utilities, money
  home, goals) doesn't touch the daily number unless a charge exceeds it.
- **Coming up:** payments due in the next 30 days.
- Debt payments are assumed paid once their date passes.
- **Watch list:** food delivery and nights out, against the last pay period.
- Credit card purchases count when made; paying the card bill is ignored.
- Default currency AED. USD is converted at the peg (3.6725).

## Setup (once)

1. **Database:** create a Supabase project for this app. In its SQL Editor,
   paste all of `setup.sql` and run it. Put the project URL and publishable key
   in `config.js`.
2. **Publish:** repository Settings → Pages → Deploy from a branch → `main`,
   `/ (root)`. It is then served at `https://bormotyt-coder.github.io/spend/`.
   On GitHub's free plan the repository has to be public for this.
3. **Install:** open that address in Safari → Share → Add to Home Screen.
4. **Sign in** inside the installed app (⚙︎), creating your account, and
   enter your salary, debts and subscriptions on the **Plan** tab. To make the
   first daily number accurate, paste the bank texts since your last payday.
5. **Automate:** ⚙︎ → Create Shortcut key, then follow the steps shown there.

Without signing in, the app still works, but data stays on that device and
texts can't arrive automatically.

## How it works

An iPhone Shortcuts automation POSTs each matching text to the `ingest_sms`
database function. The app stores the raw text and parses it when it loads
(`parser.js`), so improving the parser also fixes old entries. Your manual
corrections are stored separately and always win.

The Shortcut key can only add messages, never read them. Texts containing a
one-time passcode are dropped, not stored. Create a new key to revoke the old one.

## Tests

`node tests/parser.test.js` and `node tests/plan.test.js`

Never commit a real bank message.
