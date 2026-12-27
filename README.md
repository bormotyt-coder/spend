# Spend

A spending tracker for iPhone, fed by bank text messages.

## Screens

- **Home:** what is safe to spend today, a bar for each day of the pay period,
  "Can I afford it?", your balances, watch list, streak and pace, and payments
  coming up. Cards can be hidden and reordered.
- **Statements:** reads a card or account statement (PDF or CSV), compares it
  with what you've logged and adds what's missing.
- **Activity:** every transaction by day, with search and category filters.
- **Insights:** running total against the last period, categories, a calendar,
  top shops and the last six pay periods.
- **Plan:** salary and bills, debts and instalments, subscriptions, savings
  goals and category limits. Suggests subscriptions it spots in your spending.
- **You:** name, six themes (light and dark), backgrounds, tone of voice, own
  categories, balances, account, Shortcut key and CSV export.

## How it counts

- Safe to spend = salary minus everything reserved, divided by the days left to
  payday (the 20th by default). Unspent money spreads over the rest.
- Reserved money (savings, debts, subscriptions, utilities, money home, goals)
  doesn't touch the daily number unless a charge exceeds it.
- Debt payments are assumed paid once their date passes.
- Credit card purchases count when made; paying the card bill is ignored.
- Default currency AED. USD is converted at the peg (3.6725).

## Balances

Give your debit balance, what you owe on the card and its due date (setup, or
Plan → Accounts).

- For that pay period, the daily number uses the **lower** of your salary plan
  and what the account can actually cover.
- The card bill is set aside by its due date. Card purchases already logged are
  not set aside a second time.
- The balances shown afterwards are estimates from your texts and entries. Type
  them in again to correct them.

## Statements

The file is read on the phone and is not uploaded. Nothing is added until you
confirm, and anything added is saved like any other transaction.

- Lines are matched to your entries by amount and date (within 4 days).
- A same-shop, different-amount line is shown so you can take the statement's
  amount.
- Card instalment lines such as "EPP 3/12" are offered as plans.
- Scanned (image-only) PDFs and Excel files can't be read.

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
are the interface; `statements.js` reads and compares statements and
`importer.js` is its screen; `sw.js` lets the app open offline.

## Credits

- Icons: [Lucide](https://lucide.dev) (ISC).
- Shop logos (`brands.js`, built by `tools/make-brands.js`):
  [Simple Icons](https://simpleicons.org) (CC0),
  [SVG Logos](https://github.com/gilbarbara/logos) (CC0) and
  [Arcticons](https://github.com/Arcticons-Team/Arcticons)
  ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); colours and
  stroke width adjusted). Shops without an available mark show a lettered tile.
  Logos belong to their owners.
- PDF reading: [pdf.js](https://mozilla.github.io/pdf.js/) (Apache 2.0,
  `vendor/LICENSE-pdfjs`).
- Typeface: Onest (OFL, `fonts/LICENSE`).

## Tests

`for t in tests/*.test.js; do node $t; done`

Never commit a real bank message or statement.
