# Spend

A spending tracker for iPhone, fed by bank text messages.

## Screens

- **Home:** what is safe to spend today, a bar for each day of the pay period,
  "Can I afford it?", your watch list, streak and pace, and payments coming up.
  Cards can be hidden and reordered.
- **Activity:** every transaction by day, with search and category filters.
- **Insights:** running total against the last period, categories, a calendar,
  top shops and the last six pay periods.
- **Plan:** salary and bills, debts and instalments, subscriptions, savings
  goals and category limits. Suggests subscriptions it spots in your spending.
- **You:** name, six themes (light and dark), tone of voice, own categories,
  account, Shortcut key and CSV export.

## How it counts

- Safe to spend = salary minus everything reserved, divided by the days left to
  payday (the 20th by default). Unspent money spreads over the rest.
- Reserved money (savings, debts, subscriptions, utilities, money home, goals)
  doesn't touch the daily number unless a charge exceeds it.
- Debt payments are assumed paid once their date passes.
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
4. **Sign in** inside the installed app (round button, top right), create your account, and
   enter your salary, debts and subscriptions on the **Plan** tab. To make the
   first daily number accurate, paste the bank texts since your last payday.
5. **Automate:** You → Automatic bank texts → Create Shortcut key, then follow the steps shown there.

Without signing in, the app still works, but data stays on that device and
texts can't arrive automatically.

## How it works

An iPhone Shortcuts automation POSTs each matching text to the `ingest_sms`
database function. The app stores the raw text and parses it when it loads
(`parser.js`), so improving the parser also fixes old entries. Your manual
corrections are stored separately and always win.

The Shortcut key can only add messages, never read them. Texts containing a
one-time passcode are dropped, not stored. Create a new key to revoke the old one.

## Code

Plain JavaScript, no build step. `parser.js`, `plan.js` and `stats.js` are the
rules; `store.js` is storage; `ui.js`, `sheets.js`, `screens.js` and `setup.js`
are the interface; `sw.js` lets the app open offline. Icons are from Lucide
(ISC licence); the typeface is Onest (OFL, `fonts/LICENSE`).

## Tests

`for t in tests/*.test.js; do node $t; done`

Never commit a real bank message.
