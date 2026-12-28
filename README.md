# Spend

A spending tracker for iPhone, fed by bank text messages.

## Screens

- **Home:** what is safe to spend today, latest purchases (new ones from your
  bank first), balances, and payments coming up. Things worth a look (counted
  twice, a price rise, texts that stopped) show only when there are any. Other
  cards can be added and reordered.
- **Find** (the magnifier on every tab): every screen, setting, shop, category,
  debt, subscription, goal and transaction, by name or by what you'd call it.
- **What if:** what a purchase does to your daily amount if you pay now, split it
  or save up, and what cutting back is worth over a year (`whatif.js`).
- **Road to payday:** what your debit account will hold each day until payday,
  and what's left once the salary lands and the bills go. Three versions: on
  plan, as usual, and buying nothing.
- **Sleep on it:** freeze something you want. The app asks again when the wait is
  over and adds up what you skipped.
- **Was it worth it?** Swipe through recent purchases. Shops you keep regretting
  are flagged the next time you add one. Offered on Home once a week.
- **Pay period story:** a swipeable recap, offered in the week after payday and
  always there under Insights.
- **Activity:** every transaction by day, with search and category filters, or a
  calendar with each day's total and what's due.
- **Insights:** where your salary goes (money flow), running total against the
  last period, categories, top shops and the last six pay periods.
- **Plan:** three parts. *Money*: balances, salary and bills. *Bills & debts*:
  what's due, debts, instalments and subscriptions, with suggestions from your
  spending. A line shows what you owe falling to zero. *Goals & limits*:
  savings goals (on track or at risk, from what you really put in) and category
  limits, each with a mark for where today falls.
- **The room:** an optional 8-bit character lives in Home's header. Days within
  budget earn XP, a day over costs a heart (two good days win one back), and
  milestones (payday in budget, a cleared debt, a savings goal) add badges and
  furniture. One quest a week, picked from your habits. Levels and prizes are
  never taken away. You can pet, feed and teach them tricks,
  ask them about your money, tap the furniture, and play Coin catch. Good days
  also earn coins for outfits, wallpaper and floors; furniture can be moved; and
  milestones open four more places (arcade, rooftop, desert camp, beach). The rules
  are in `game.js`, the characters in `puppet.js` (jointed and posed in code),
  the room in `pixel.js`, the other places in `places.js`, the screens in `play.js`, the mini-game in `arcade.js`.
- **A page for each thing** (`pages.js`): every category, shop, debt,
  subscription, goal, account, day and pay period opens its own page.
- **You:** automatic purchases, the game, name, eight themes (light and dark), backgrounds, tone of voice, own
  categories, balances, account, Shortcut key and CSV export.

## How it counts

- Safe to spend = salary minus everything reserved, divided by the days left to
  payday (the 20th by default). Unspent money spreads over the rest.
- Reserved money (savings, debts, subscriptions, utilities, money home, goals)
  doesn't touch the daily number unless a charge exceeds it.
- Debt payments are assumed paid once their date passes.
- Instalments need no date: each is counted on statement day (the 21st by
  default), once in every pay period, including the current one.
- A purchase paid with Tabby or Tamara counts its first payment now. The others
  go into the plan, one in each following pay period. The bank's own text about
  that first payment isn't counted again.
- A purchase reported by both a bank text and Apple Pay (same amount, within 30
  minutes) counts once.
- A purchase typed in and also texted by the bank (same amount and shop, within a
  day) counts once. Open the typed one to count both.
- Credit card purchases count when made; paying the card bill is ignored.
- Default currency AED. USD is converted at the peg (3.6725).

## Balances

Give your debit balance, what you owe on the card and the day your statement
arrives (setup, or Plan → Accounts).

- For that pay period, the daily number uses the **lower** of your salary plan
  and what the account can actually cover.
- The card bill is set aside on the next statement day. Card purchases already
  logged are not set aside a second time.
- Debit card and account texts say what's left, so the debit balance follows the
  last one exactly. Credit card texts give the available limit, which shows how
  much what you owe has changed since you entered it. In between, the balances
  are estimates; type a new one any time to correct them.
- A card balance can include instalments not billed yet. Say how much of it is,
  once, and the app works out their interest, the next bill and what's left after.
- Money that leaves the account without a text shows up as a gap between two
  balances. Home asks what it was once a second text agrees.
- A salary text up to five days before payday starts the pay period that day.
- Home also asks who a bank transfer was for (remembered by amount), and points
  out loans, due dates and Tabby or Tamara purchases your plan doesn't have.

## Starting over

You → Reset everything deletes transactions, plan, balances and settings from
the phone and, if signed in, from your account. The sign-in and Shortcut key
stay.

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
5. **Automate:** Home → Connect bank texts, or You → Automatic purchases. It gives
   you a link and a key, the taps to make in Shortcuts, and shows when the first
   one arrives. There is a second recipe for Apple Pay, for banks that send app
   notifications instead of texts.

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

Plain JavaScript, no build step. `parser.js`, `plan.js`, `stats.js`, `whatif.js` and `game.js` are the
rules; `store.js` is storage; `ui.js`, `sheets.js`, `screens.js`, `pages.js`, `more.js` and `setup.js`
are the interface; `sw.js` lets the app open offline.

## Credits

- Icons: pixel icons drawn for this app (`pixicons.js`), and [Lucide](https://lucide.dev) (ISC).
- Shop logos (`brands.js`, built by `tools/make-brands.js`):
  [Simple Icons](https://simpleicons.org) (CC0),
  [SVG Logos](https://github.com/gilbarbara/logos) (CC0) and
  [Arcticons](https://github.com/Arcticons-Team/Arcticons)
  ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); colours and
  stroke width adjusted). Shops without an available mark show a lettered tile.
  Logos belong to their owners.
- Typefaces: Onest (OFL, `fonts/LICENSE`) and Jersey 10 (OFL, `fonts/LICENSE-jersey`).

## Logo

`logo.js` holds the wallet and wordmark as rows of pixels, and plays the opening animation. After changing it, run `node tools/make-icons.js` to redraw the Home Screen icons and launch screens. Shop logos are in `brands.js`, made by `tools/make-brands.js`; anything without one gets its first letter.

## Scrolling

`journey.js` folds each page's header into a slim bar and keeps it in step with where you are. A screen can return `bar` to say what goes in it; the options are listed at the top of that file. Without one, a page shows its title and main figure, plus shortcuts when it has three or more sections.

## Motion

`feel.js` holds everything physical: cards on springs, pages sliding over each other, markers that glide, and the tick on tab taps. All of it is off when Reduce Motion is on.

## Shortcuts
`touch.js`: swipe a purchase left to file or delete it, hold the + for more ways
to add, pull a page down to check for new purchases. 8-bit sounds are off until
you turn them on in You; that choice stays on the phone. Everything can also be
reached by tapping.

## The keyboard
`keyboard.js`: when it opens, the app ends where the keyboard starts instead of
sliding up. The tab bar steps aside and the chat box sits on the keyboard.

## Fonts

Both are served from `fonts/`. The service worker saves them before a new version takes over and then always uses the saved copy. If one still fails to load, `fonts.js` asks again, and once more whenever you come back to the app. A changed font file needs a new name.

## What they're up to

Each time you open the app, or come back after two minutes, your character is in the middle of something. There are over 130 of these skits, in `skits.js` (any day) and `antics.js` (money, calendar and night).

- **Which one** is picked by `choose()` in `antics.js`: the hour, days to payday, how your spending is going, what you bought today, where they live, and special days. None of the last 60 comes back until everything else that fits has had a turn. The list of recent ones is `spend_skits` in this browser only.
- **Tapping them** plays that skit's reaction, and their line borrows the speech bubble for a few seconds. Several have more than one. It counts as a pat.
- **They stop** for a chat, a pat or a treat, and don't start if they've fainted. With Reduce Motion on, a skit is a still picture.
- **To add one**, write another `S(id, when, pose, draw, poke, more)`. The top of `skits.js` explains each part.

## Talking to your character

Optional. It connects the app to Claude with your own Anthropic key, and the app walks you through it (**Ask** on Home).

- `brain.js` decides what it knows and what it may do. The app does the sums and sends the results; raw bank texts are never sent.
- `talk.js` runs the chat. Plain purchases are added at once with an undo; every other change is shown first. Nothing can be deleted from the chat.
- `companion.ts` is a Supabase Edge Function named `companion`. It holds the key (secret `ANTHROPIC_API_KEY`), answers only the account whose id is in `OWNER`, and fixes the model and reply length itself. Turn **Verify JWT** off for it: it checks the sign-in on its own.

## Tests

`for t in tests/*.test.js; do node $t; done`

Never commit a real bank message.
