// ═══════════════════════════════════════════════════════════════
// Bank text parser. Pure functions, no DOM.
//   parse(text)        → { kind, amount, currency, merchant, reason, account,
//                          and when the text says so: balance, limit, approx,
//                          transfer, salary, due, statement }
//   categorize(m, rules) → category id
// kind: 'expense' | 'income' | 'refund' | 'ignored' | 'review'
//
// The app stores the raw text and re-parses it on every load, so a fix
// here also corrects history.
// ═══════════════════════════════════════════════════════════════
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SpendParser = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CODES = 'USD|EUR|GBP|AED|SAR|QAR|KWD|BHD|OMR|JOD|EGP|ILS|NIS|INR|PKR|LKR|BDT|' +
    'RUB|UAH|BYN|KZT|UZS|GEL|AMD|AZN|TRY|PLN|CZK|HUF|RON|BGN|RSD|CHF|SEK|NOK|DKK|' +
    'CAD|AUD|NZD|SGD|HKD|CNY|JPY|KRW|THB|MYR|IDR|PHP|VND|ZAR|NGN|KES|MAD|BRL|MXN';
  const WORDS = { 'rs.': 'INR', 'rs': 'INR', 'dhs': 'AED', 'dhs.': 'AED', 'dh': 'AED', 'dh.': 'AED', 'руб.': 'RUB', 'руб': 'RUB' };
  const SYMBOLS = {
    '$': 'USD', '€': 'EUR', '£': 'GBP', '₹': 'INR', '₽': 'RUB', '₪': 'ILS', '₦': 'NGN',
    '₺': 'TRY', '฿': 'THB', '₱': 'PHP', '₩': 'KRW', '¥': 'JPY', '₸': 'KZT', '₾': 'GEL',
    '֏': 'AMD', '₴': 'UAH',
  };
  const THREE_DECIMALS = new Set(['KWD', 'BHD', 'OMR', 'JOD']);

  const CUR = `(?:\\b(?:${CODES})(?![A-Za-z])|(?<![A-Za-z])(?:rs\\.?|dhs?\\.?|руб\\.?)(?![A-Za-zА-Яа-я])|[$€£₹₽₪₦₺฿₱₩¥₸₾֏₴])`;
  const NUM = `\\d(?:[\\d,.\\u00a0\\u202f]|[ ](?=\\d{3}(?!\\d)))*`;
  const AMOUNT_RE = new RegExp(`(${CUR})\\s?(${NUM})|(?<![\\d.,])(${NUM})\\s?(${CUR})`, 'gi');

  // Text right before an amount that means "this is not what you spent".
  const NOT_SPENT_BEFORE = /(\bbal(ance)?\b\.?|\bavl\b|\bavailable\b|\blimit\b|\boutstanding\b|\bremaining\b|остаток|доступно|баланс)(\s+(is|now|of))?\s*[:=\-]?\s*$/i;

  const OTP_RE = /(\b\d{4,8}\b\s+is\s+(your|the)\b.{0,40}\b(otp|code|password|passcode)\b)|(\b(otp|code|password|passcode)\b\s*(is\b|:)\s*\d{4,8}\b)|(\buse\s+\d{4,8}\s+(as|to)\b)/i;
  const FAILED_RE = /\b(declined|unsuccessful|failed|insufficient|not\s+(been\s+)?(approved|completed|successful))\b|отклонен|отказ|недостаточно/i;
  const REFUND_RE = /\b(refund(ed)?|reversal|reversed|cash\s?back)\b|возврат|кэшбэк/i;
  const IN_RE = /\b(credited|received|deposit(ed)?|salary|incoming)\b|зачисл|поступл|пополнен/i;
  const OUT_RE = /\b(debited|purchase[d]?|spent|paid|payment|withdrawn?|withdrawal|charged|deducted|transaction|txn|sent|transferred|transfer\s+to|funds?\s+transfer|pos|used)\b|покупка|оплата|списан|снятие|перевод/i;
  // These win over IN_RE: "AED 50 debited ... and received by X" is money out.
  const STRONG_OUT_RE = /\b(debited|deducted|purchase[d]?|spent|withdrawn?|withdrawal|charged)\b|покупка|списан|снятие/i;

  // Paying the credit card bill is not new spending: each purchase already counted.
  // (?:[^.]|\.\d) = stay inside one sentence, but step over decimal points.
  const CARD_BILL = [
    /\bcredit\s*card\s+(bill\s+)?(re)?payment\b/i,
    /\b(payment|repayment|paid|transferred|transfer|debited|deducted)\b(?:[^.]|\.\d){0,60}?\b(towards?|to|for|of)\s+(your\s+|the\s+|my\s+)?([a-z]+\s+)?credit\s*card\b(?!\s+(purchase|transaction|fee))/i,
    /\bpayment\b(?:[^.]|\.\d){0,60}?\b(received|credited)\b(?:[^.]|\.\d){0,30}?\bcredit\s*card\b/i,
    /\breceived\b(?:[^.]|\.\d){0,20}?\bpayment\b(?:[^.]|\.\d){0,60}?\bcredit\s*card\b/i,
  ];

  // Not spending: the purchase already counted, or the money is still yours.
  const NOT_SPENDING = [
    ['Instalment plan notice', /\bconverted\s+(in)?to\b(?:[^.]|\.\d){0,40}?\b(install?ments?|epp)\b/i],
    ['Moved to savings', /\btransfer(red)?\b(?:[^.]|\.\d){0,60}?\b(to|into)\s+(your\s+|my\s+)?sav(ings?|er)\b/i],
  ];

  // Money your bank moved out by transfer. It never says who to, so you're asked.
  const TRANSFER_RE = /\b(telegraphic|wire|international)\s+transfer\b|\b(towards?|for)\s+(an?\s+|the\s+)?(instant|online|local|bank|funds?|outward)\s+transfer\b/i;
  // Texts that name an amount without any money moving.
  const REMINDER_RE = /\b(is|are|falls?)\s+due\s+(on|by)\b/i;
  const APPROVE_RE = /\bneeds?\s+your\s+(confirmation|approval)\b|\bto\s+(authori[sz]e|approve)\s+(it|this|the)\b/i;
  const STATEMENT_RE = /\bst(ate)?m(en)?t\b[\s\S]*\btotal\s+(am(oun)?t\s+)?due\b/i;
  // An advert: talks you into something, and mentions no card, account or balance.
  const ADVERT_RE = /\b(up\s*to|win|enjoy|discount|voucher|promo(tion)?|limited\s+(time|offer)|t&cs?|terms\s+(and\s+conditions\s+)?apply|pre-?approved|apply\s+now|shop\s+now|\d+\s?%\s*(off|cash\s?back))\b/i;
  const BANK_RE = /\b(ending|a\/c|acc(oun)?t|avl|available\s+(balance|limit)|balance)\b/i;
  // What's left after the transaction.
  const AFTER = `\\b\\.?\\s*(?:is|now|:|=)?\\s*(?:is\\s+)?(${CUR})\\s?(${NUM})`;
  const BALANCE_RE = new RegExp(`\\b(?:avl|avail|available|current)\\.?\\s*bal(?:ance)?${AFTER}`, 'i');
  const LIMIT_RE = new RegExp(`\\b(?:avl|avail|available)\\.?\\s*(?:cr(?:edit)?\\.?\\s*)?(?:card\\s*)?limit${AFTER}`, 'i');
  const DUE_RE = new RegExp(`\\btotal\\s+(?:am(?:oun)?t\\s+)?due${AFTER}`, 'i');
  const DAY_RE = '(\\d{1,2})[\\/.-](\\d{1,2})[\\/.-](\\d{4}|\\d{2})\\b';
  const dayAfter = (words, t) => {
    const m = new RegExp(`${words}\\s*:?\\s*${DAY_RE}`, 'i').exec(t);
    if (!m) return null;
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]), date = new Date(Date.UTC(y, Number(m[2]) - 1, Number(m[1])));
    return date.getUTCDate() === Number(m[1]) && date.getUTCMonth() === Number(m[2]) - 1 ? date.toISOString().slice(0, 10) : null;
  };
  function said(re, t) {
    const m = re.exec(t);
    if (!m) return null;
    const currency = currencyOf(m[1]);
    return { value: toNumber(m[2], currency), currency };
  }

  function toNumber(raw, currency) {
    let s = raw.replace(/[\s\u00a0\u202f]/g, '').replace(/[.,]+$/, '');
    const lastDot = s.lastIndexOf('.');
    const lastComma = s.lastIndexOf(',');
    let decimalAt = -1;
    if (lastDot >= 0 && lastComma >= 0) {
      decimalAt = Math.max(lastDot, lastComma);
    } else {
      const at = Math.max(lastDot, lastComma);
      if (at >= 0 && s.indexOf(s[at]) === at) {      // one separator only
        const tail = s.length - at - 1;
        if (tail === 1 || tail === 2) decimalAt = at;
        else if (tail === 3 && THREE_DECIMALS.has(currency)) decimalAt = at;
      }
    }
    const intPart = (decimalAt >= 0 ? s.slice(0, decimalAt) : s).replace(/[.,]/g, '');
    const frac = decimalAt >= 0 ? s.slice(decimalAt + 1) : '';
    const n = Number(frac ? `${intPart}.${frac}` : intPart);
    return Number.isFinite(n) ? n : null;
  }

  function currencyOf(token) {
    const t = token.toLowerCase();
    if (SYMBOLS[token]) return SYMBOLS[token];
    if (WORDS[t]) return WORDS[t];
    const up = token.toUpperCase();
    return up === 'NIS' ? 'ILS' : up;
  }

  function findAmount(text) {
    for (const m of text.matchAll(AMOUNT_RE)) {
      if (NOT_SPENT_BEFORE.test(text.slice(0, m.index))) continue;
      const currency = currencyOf(m[1] || m[4]);
      const amount = toNumber(m[2] || m[3], currency);
      if (amount === null || amount <= 0) continue;
      return { amount, currency };
    }
    return null;
  }

  // Candidates that follow "at"/"to" but are not a shop name.
  const NOT_MERCHANT = /^(the\s+(account|a\/c|card|atm|same|following|bank|amount)\b|(your|you|a|an|my|this|account|a\/c|acct|card|debit|credit)(?![\p{L}\d])|\d{1,2}[:.h]\d{2}|\d{1,2}[\/\-]\d|\d+$|\*|x{2,})/iu;
  const MERCHANT_END = `(?=\\s+(?:on|using|with|via|from|ref|reference|dated|avl|avail|available|bal|balance|has|was|is)\\b|\\s+(?:at\\s+\\d)|[,;\\n]|\\.(?:\\s|$)|\\s*$)`;

  function findMerchant(text, kind) {
    const lead = kind === 'income' || kind === 'refund' ? '(?:from|at|by)' : '(?:at|to|@)';
    const patterns = [
      /\b(?:merchant|payee|beneficiary)\s*[:\-]\s*([^,;.\n]{2,60})/gi,
      new RegExp(`(?:^|\\s)${lead}\\s+([^\\s,;][^,;\\n]{0,59}?)${MERCHANT_END}`, 'gi'),
    ];
    for (const re of patterns) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text))) {
        const name = m[1].replace(/\s+/g, ' ').replace(/[\s\-*:]+$/, '').trim();
        // Retry from just after this lead word: "to your account at SHOP".
        re.lastIndex = m.index + 1;
        if (name.length < 2 || NOT_MERCHANT.test(name)) continue;
        return name;
      }
    }
    return '';
  }

  // Written by the Apple Pay automation: "Apple Pay: AED 45.00 at Shop with My Card".
  // How the amount is written depends on the phone, so a bare number will do.
  function parseWallet(t) {
    const m = /^apple\s*pay\s*:\s*([\s\S]*?)\s*\bat\s+([\s\S]*?)(?:\s+with\s+([\s\S]*))?$/i.exec(t);
    if (!m) return null;
    const found = findAmount(m[1]) || { amount: null, currency: null };
    if (found.amount === null) {
      const n = new RegExp(NUM).exec(m[1]);
      if (n) found.amount = toNumber(n[0], null) || null;
    }
    const card = m[3] || '';
    return Object.assign({ kind: found.amount === null ? 'review' : 'expense', merchant: m[2].replace(/\s+/g, ' ').trim().slice(0, 60),
      reason: found.amount === null ? 'Apple Pay gave no amount' : '', account: /credit/i.test(card) ? 'card' : /debit/i.test(card) ? 'debit' : '', wallet: true }, found);
  }

  function parse(text) {
    const t = String(text || '').trim();
    const wallet = parseWallet(t);
    if (wallet) return wallet;
    const account = /\bcredit\s*card\b|\bcr\.?\s*card\b/i.test(t) ? 'card'
      : /\bdebit\s*card\b|\baccount\b|\ba\/c\b|\bacct\b/i.test(t) ? 'debit' : '';
    const result = (kind, extra) => Object.assign(
      { kind, amount: null, currency: null, merchant: '', reason: '', account }, extra, after);
    const after = {}, balance = account === 'card' ? null : said(BALANCE_RE, t), limit = said(LIMIT_RE, t);
    if (balance) Object.assign(after, { balance: balance.value, reading: balance.currency });
    if (limit) Object.assign(after, { limit: limit.value, reading: limit.currency });
    // A foreign purchase: the real charge comes out a little higher.
    if (/\b(refer|check|see)\b.{0,12}\bst(ate)?m(en)?t\b.{0,20}\bexact\b/i.test(t)) after.approx = true;

    if (!t) return result('ignored', { reason: 'Empty message' });
    if (OTP_RE.test(t)) return result('ignored', { reason: 'One-time code' });
    if (FAILED_RE.test(t)) return result('ignored', { reason: 'Declined or failed' });

    const found = findAmount(t);
    if (STATEMENT_RE.test(t)) {
      const total = said(DUE_RE, t);
      return result('ignored', Object.assign({ reason: 'Card statement', account: 'card' }, found, total && { statement: {
        total: total.value, date: dayAfter('st(?:ate)?m(?:en)?t\\s+date(?:\\s+is)?', t), due: dayAfter('due\\s+date(?:\\s+is)?', t) } }));
    }
    if (REMINDER_RE.test(t) && !STRONG_OUT_RE.test(t)) {
      const name = /\b(personal|auto|car|home|housing|mortgage)\s+(loan|finance)\b/i.exec(t), date = dayAfter('due\\s+(?:on|by)', t);
      return result('ignored', Object.assign({ reason: 'Payment reminder' }, found, found && date && name && /\binstall?ment\b/i.test(t) && { due: { name: name[0].replace(/\s+/g, ' ').toLowerCase(), date } }));
    }
    if (APPROVE_RE.test(t)) return result('ignored', Object.assign({ reason: 'Waiting for your approval' }, found));
    if (ADVERT_RE.test(t) && !BANK_RE.test(t)) return result('ignored', Object.assign({ reason: 'Looks like an advert' }, found));
    if (!REFUND_RE.test(t) && CARD_BILL.some(re => re.test(t))) {
      return result('ignored', Object.assign({ reason: 'Card bill payment', account: 'cardpay' }, found));
    }
    const notSpending = NOT_SPENDING.find(([, re]) => re.test(t));
    if (notSpending) return result('ignored', Object.assign({ reason: notSpending[0] }, found));
    let kind = null;
    if (REFUND_RE.test(t)) kind = 'refund';
    else if (IN_RE.test(t) && !STRONG_OUT_RE.test(t)) kind = 'income';
    else if (OUT_RE.test(t)) kind = 'expense';

    if (!found) {
      const maybe = kind && !/\b(disregard|ignore)\b/i.test(t);
      return result(maybe ? 'review' : 'ignored', { reason: maybe ? 'No amount found' : 'Not a transaction' });
    }
    if (kind === 'income' && /\bsalary\b/i.test(t)) after.salary = true;
    if (kind === 'expense' && account !== 'card' && !/\bcard\b/i.test(t) && TRANSFER_RE.test(t)) {
      return result('review', Object.assign({ transfer: true, reason: 'Who was this transfer to?' }, found));
    }
    const merchant = findMerchant(t, kind || 'expense');
    if (!kind) return result('review', Object.assign({ merchant, reason: 'Money in or out is unclear' }, found));
    return result(kind, Object.assign({ merchant }, found));
  }

  const CATEGORIES = [
    ['delivery', 'Food delivery'], ['fun', 'Nights out & fun'], ['dining', 'Eating out'],
    ['groceries', 'Groceries'], ['transport', 'Transport'], ['shopping', 'Shopping'],
    ['travel', 'Travel'], ['health', 'Health'], ['home', 'Home & rent'],
    ['loans', 'Debts & instalments'], ['bills', 'Utilities & phone'], ['subs', 'Subscriptions & gym'],
    ['family', 'Money home'], ['cash', 'Cash'], ['transfer', 'Transfers'], ['fees', 'Bank fees & interest'],
    ['other', 'Other'],
  ];

  // First match wins, so the narrower names come first ("Careem Food" before "Careem").
  const KEYWORDS = [
    ['fees', /\b(annual|late(\s+payment)?|over\s?limit|finance|service|processing|fx|foreign\s+(transaction|currency)|maintenance|min(imum)?\s+balance|atm|bank)\s+(fee|charge)s?\b|\binterest\s+(charged?|debit)\b|\bvat\s+on\b.{0,20}\b(fee|charge)/i],
    ['cash', /\b(atm|cash\s+withdrawal)\b|снятие/i],
    ['subs', /talabat\s?pro\b|noon\s?one\b|amazon\s?prime|anthropic|\bclaude\b|openai|chatgpt|canva\b|snapchat|\bbotim\b|\btod\b/i],
    ['delivery', /talabat|deliveroo|uber\s?\*?\s?eats|careem\s?\*?\s?food|noon\s?\*?\s?food|zomato|doordash|wolt|swiggy|eat\s?easy/i],
    ['loans', /\b(loan|emi|mortgage|install?ments?|tabby|tamara|postpay|spotii)\b/i],
    ['subs', /netflix|spotify|youtube|disney|anghami|shahid|\bosn|apple\.com|itunes|icloud|google\s?\*?\s?(play|one)|\bgym\b|fitness/i],
    ['family', /remittance|western\s?union|al\s?ansari|lulu\s?exchange|\bexchange\b|\bwise\b|remitly/i],
    ['dining', /restaurant|cafe|café|coffee|starbucks|costa|mcdonald|kfc|burger|pizza|shawarma|bakery|ресторан|кафе/i],
    ['groceries', /noon\s?minutes|carrefour|lulu|spinneys|waitrose|choithram|union\s?coop|instashop|supermarket|hypermarket|grocer|market|tesco|aldi|lidl|walmart|costco|пят[её]рочка|перекр[её]сток|магнит/i],
    ['transport', /\b(uber|careem|bolt|lyft|taxi|metro|rta|salik|petrol|fuel|parking|shell|adnoc|enoc|eppco|emarat)\b|такси|метро/i],
    ['travel', /airline|airways|emirates|etihad|flydubai|air\s?arabia|ryanair|booking\.com|airbnb|hotel|agoda|expedia/i],
    ['health', /pharmacy|clinic|hospital|medical|dental|iherb|boots|аптека/i],
    ['bills', /\b(du|dewa|sewa|addc|etisalat|empower|vodafone|stc)\b|e&\s|electric|water|internet|insurance|utilit|telecom|mobile\s+bill/i],
    ['home', /\brent\b|ikea|home\s?centre|furniture|hardware/i],
    ['fun', /\bleisure\b|\b(bar|pub|lounge|club|nightclub|brewery)\b|cinema|vox|reel|platinumlist|ticket|steam|playstation|xbox/i],
    ['shopping', /amazon|noon\b|shein|temu|zara|h&m|nike|adidas|namshi|sharaf|parfum|perfume|flowers|mall|store|shop|ozon|wildberries/i],
    ['transfer', /\btransfer|перевод/i],
  ];

  const merchantKey = (m) => String(m || '').toLowerCase()
    .replace(/[0-9#*]+/g, ' ').replace(/[^\p{L} &.'-]+/gu, ' ').replace(/\s+/g, ' ').trim();

  function categorize(merchant, rules, text) {
    const key = merchantKey(merchant);
    if (key && rules && Object.prototype.hasOwnProperty.call(rules, key)) return rules[key];
    for (const [id, re] of KEYWORDS) if (re.test(merchant || '')) return id;
    if (!merchant && text) {
      // Utilities are often named without "at"/"to": "debited for DEWA".
      if (/\b(dewa|sewa|addc|etisalat|empower)\b/i.test(text)) return 'bills';
      for (const [id, re] of KEYWORDS) if ((id === 'cash' || id === 'loans' || id === 'transfer' || id === 'fees') && re.test(text)) return id;
    }
    return 'other';
  }

  // The date written in a text, for pasting older ones. Day first, as banks here
  // write it. Null unless it is a real date within two years before `today`.
  function dateOf(text, today) {
    const t = String(text || '');
    const names = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    let y, m, d, x;
    if ((x = /\b(20\d\d)-(\d\d)-(\d\d)\b/.exec(t))) [y, m, d] = [x[1], x[2], x[3]];
    else if ((x = /\b(\d{1,2})[\s-]?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s,-]*(20\d\d|\d\d)\b/i.exec(t))) [d, m, y] = [x[1], names.indexOf(x[2].toLowerCase()) + 1, x[3]];
    else if ((x = /\b(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d\d|\d\d)\b/.exec(t))) [d, m, y] = [x[1], x[2], x[3]];
    else return null;
    const year = Number(y) < 100 ? 2000 + Number(y) : Number(y);
    const date = new Date(Date.UTC(year, Number(m) - 1, Number(d)));
    if (date.getUTCMonth() !== Number(m) - 1 || date.getUTCDate() !== Number(d)) return null;
    const iso = date.toISOString().slice(0, 10);
    return iso <= today && year >= Number(today.slice(0, 4)) - 2 ? iso : null;
  }

  return { parse, categorize, merchantKey, toNumber, dateOf, CATEGORIES };
});
