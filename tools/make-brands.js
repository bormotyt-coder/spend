// Regenerates brands.js. Needs: npm i simple-icons @iconify-json/arcticons @iconify-json/logos
// Usage: node tools/make-brands.js path/to/node_modules > brands.js
const mods = require('path').resolve(process.argv[2]);
const simple = require(`${mods}/simple-icons`);
const arcticons = require(`${mods}/@iconify-json/arcticons/icons.json`);
const logos = require(`${mods}/@iconify-json/logos/icons.json`);
const bySlug = new Map(Object.values(simple).filter(x => x && x.slug).map(x => [x.slug, x]));

// SVG markup → [[tag, attributes], …], so the app never has to inject HTML.
function shapes(body) {
  const out = [], inherited = [{}];
  for (const m of body.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
    const [, closing, tag, rest, self] = m;
    if (closing) { if (tag === 'g') inherited.pop(); continue; }
    const attrs = {};
    for (const a of rest.matchAll(/([a-zA-Z_:-]+)="([^"]*)"/g)) if (a[1] !== 'style' && a[1] !== 'id' && a[1] !== 'class') attrs[a[1]] = a[2];
    if (tag === 'g') { if (!self) inherited.push({ ...inherited[inherited.length - 1], ...attrs }); continue; }
    if (!['path', 'circle', 'rect', 'ellipse', 'line', 'polyline', 'polygon'].includes(tag)) throw new Error(`unsupported <${tag}>`);
    out.push([tag, { ...inherited[inherited.length - 1], ...attrs }]);
  }
  return out;
}
const light = (hex) => { const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)); return (r * 299 + g * 587 + b * 114) / 1000 > 165; };
const on = (hex) => light(hex) ? '#111111' : '#ffffff';

// Order matters: the first match wins, so narrower names come first.
// [name, pattern, source, key or letters, background]
const LIST = [
  ['PlayStation', 'playstation|\\bpsn\\b|sony\\s*ps[n45]', 'si', 'playstation'],
  ['Xbox', '\\bxbox\\b', 'arc', 'xbox', '107c10'],
  ['Nintendo', 'nintendo', 'arc', 'nintendo', 'e60012'],
  ['Steam', '\\bsteam(games|powered)?\\b', 'si', 'steam'],
  ['Epic Games', 'epic\\s*games', 'si', 'epicgames'],
  ['Netflix', 'netflix', 'si', 'netflix'],
  ['Spotify', 'spotify', 'si', 'spotify'],
  ['YouTube Music', 'youtube\\s*music', 'si', 'youtubemusic'],
  ['YouTube', 'youtube', 'si', 'youtube'],
  ['Google One', 'google\\s*\\*?\\s*one|google\\s*storage', 'arc', 'google-one', '4285f4'],
  ['Gmail', 'gmail|google\\s*workspace', 'si', 'gmail'],
  ['Gemini', '\\bgemini\\b', 'si', 'googlegemini'],
  ['Google Drive', 'google\\s*drive', 'si', 'googledrive'],
  ['Google Play', 'google\\s*\\*?\\s*play', 'si', 'googleplay'],
  ['Google', '\\bgoogle\\b(?!\\s*pay)', 'si', 'google'],
  ['iCloud', 'icloud', 'si', 'icloud'],
  ['Apple Arcade', 'apple\\s*arcade', 'si', 'applearcade'],
  ['Apple Music', 'apple\\s*music', 'si', 'applemusic'],
  ['Apple TV', 'apple\\s*tv', 'si', 'appletv'],
  ['Apple', '\\bapple(\\.com)?\\b(?!\\s*pay)|itunes|app\\s*store', 'si', 'apple'],
  ['Disney+', 'disney', 'arc', 'disney', '0e47a1'],
  ['Shahid', 'shahid', 'arc', 'shahid', '0a7d5a'],
  ['Anghami', 'anghami', 'arc', 'anghami', '7b2ff7'],
  ['Crunchyroll', 'crunchyroll', 'si', 'crunchyroll'],
  ['HBO Max', '\\bhbo\\b', 'si', 'hbomax'],
  ['Paramount+', 'paramount', 'si', 'paramountplus'],
  ['Hulu', '\\bhulu\\b', 'arc', 'hulu', '1ce783'],
  ['Starzplay', 'starz\\s*play', 'text', 'SP', '111111'],
  ['Deezer', 'deezer', 'si', 'deezer'],
  ['Tidal', '\\btidal\\b', 'si', 'tidal'],
  ['SoundCloud', 'soundcloud', 'si', 'soundcloud'],
  ['OSN', '\\bosn\\b', 'text', 'OSN', '5b2a86'],
  ['Amazon', 'amazon|\\bamzn\\b|prime\\s*video', 'arc', 'amazon', '232f3e'],
  ['Noon', '\\bnoon\\b(?!\\s*on\\b)', 'text', 'noon', 'feee00'],
  ['Namshi', 'namshi', 'text', 'N', '111111'],
  ['Shein', 'shein', 'arc', 'shein', '111111'],
  ['Temu', '\\btemu\\b', 'arc', 'temu', 'fb7701'],
  ['Talabat', 'talabat', 'arc', 'talabat', 'ff5a00'],
  ['Deliveroo', 'deliveroo', 'si', 'deliveroo'],
  ['Zomato', 'zomato', 'si', 'zomato'],
  ['Uber Eats', 'uber\\s*\\*?\\s*eats', 'si', 'ubereats'],
  ['Uber', '\\buber\\b', 'si', 'uber'],
  ['Yango', '\\byango\\b', 'arc', 'yango', 'ff2d19'],
  ['Bolt', '\\bbolt\\b', 'arc', 'bolt', '2f9c68'],
  ['Keeta', '\\bkeeta\\b', 'text', 'K', 'ffd100'],
  ['Careem', 'careem', 'arc', 'careem', '1f9d55'],
  ['Tabby', '\\btabby\\b', 'arc', 'tabby', '3bff9d'],
  ['Tamara', '\\btamara\\b', 'arc', 'tamara', 'f4c4d8'],
  ['Carrefour', 'carrefour', 'si', 'carrefour'],
  ['Lulu', '\\blulu\\b(?!\\s*exchange)', 'text', 'LuLu', 'd71920'],
  ['Spinneys', 'spinneys', 'text', 'S', '00573f'],
  ['Choithrams', 'choithram', 'text', 'C', 'c8102e'],
  ['Waitrose', 'waitrose', 'text', 'W', '4c5f2c'],
  ['Union Coop', 'union\\s*coop', 'text', 'UC', '007a33'],
  ['Starbucks', 'starbucks', 'si', 'starbucks'],
  ['Costa', '\\bcosta\\b', 'arc', 'costa', '6d1f37'],
  ['Tim Hortons', 'tim\\s*horton', 'arc', 'tim-hortons', 'c8102e'],
  ["McDonald's", "mc\\s*donald", 'si', 'mcdonalds'],
  ['KFC', '\\bkfc\\b', 'si', 'kfc'],
  ['Burger King', 'burger\\s*king', 'si', 'burgerking'],
  ['Pizza Hut', 'pizza\\s*hut', 'arc', 'pizzahut', 'ee3124'],
  ["Domino's", "domino'?s", 'arc', 'dominos', '006491'],
  ['Subway', '\\bsubway\\b', 'arc', 'subway', '008c15'],
  ['ADNOC', '\\badnoc\\b', 'text', 'ADNOC', '0047ba'],
  ['ENOC', '\\b(enoc|eppco)\\b', 'text', 'ENOC', 'e4002b'],
  ['Salik', '\\bsalik\\b', 'text', 'Salik', '0089cf'],
  ['RTA', '\\b(rta|nol)\\b', 'text', 'RTA', 'ce1126'],
  ['DEWA', '\\bdewa\\b', 'text', 'DEWA', '00843d'],
  ['SEWA', '\\bsewa\\b', 'text', 'SEWA', '00703c'],
  ['Etisalat', 'etisalat|\\be&\\s', 'arc', 'etisalat', 'e00800'],
  ['Virgin Mobile', 'virgin\\s*mobile', 'arc', 'virgin-mobile', 'e10a0a'],
  ['Botim', '\\bbotim\\b', 'arc', 'botim', '1b6ef3'],
  ['du', '\\bdu\\b', 'text', 'du', '0092d0'],
  ['Emirates', '\\bemirates\\b(?!\\s*(nbd|islamic|nat))', 'si', 'emirates'],
  ['Etihad', '\\betihad\\b', 'si', 'etihadairways'],
  ['flydubai', 'fly\\s*dubai', 'text', 'FZ', '0b3a82'],
  ['Air Arabia', 'air\\s*arabia', 'text', 'G9', 'd6001c'],
  ['Wizz Air', '\\bwizz', 'si', 'wizzair'],
  ['Skyscanner', 'skyscanner', 'arc', 'skyscanner', '0770e3'],
  ['Expedia', 'expedia', 'si', 'expedia'],
  ['Booking.com', 'booking\\.com|\\bbooking\\b', 'si', 'bookingdotcom'],
  ['Airbnb', 'airbnb', 'si', 'airbnb'],
  ['Agoda', 'agoda', 'arc', 'agoda', '5542f6'],
  ['IKEA', '\\bikea\\b', 'si', 'ikea'],
  ['Zara', '\\bzara\\b', 'si', 'zara'],
  ['H&M', 'h\\s*&\\s*m\\b', 'si', 'handm'],
  ['Nike', '\\bnike\\b', 'si', 'nike'],
  ['Adidas', 'adidas', 'si', 'adidas'],
  ['Sephora', 'sephora', 'arc', 'sephora', '111111'],
  ['Decathlon', 'decathlon', 'arc', 'decathlon', '0082c3'],
  ['Virgin', '\\bvirgin\\b', 'si', 'virgin'],
  ['Claude', '\\bclaude\\b', 'si', 'claude'],
  ['Anthropic', 'anthropic', 'si', 'anthropic'],
  ['Perplexity', 'perplexity', 'si', 'perplexity'],
  ['Midjourney', 'midjourney', 'text', 'MJ', '111111'],
  ['Grok', '\\bgrok\\b', 'text', 'Grok', '111111'],
  ['OpenAI', 'openai|chatgpt', 'logos', 'openai-icon', 'ffffff'],
  ['Adobe', '\\badobe\\b', 'logos', 'adobe-icon', 'ffffff'],
  ['Canva', '\\bcanva\\b', 'arc', 'canva', '00a5b5'],
  ['Figma', '\\bfigma\\b', 'si', 'figma'],
  ['Grammarly', 'grammarly', 'si', 'grammarly'],
  ['Microsoft Copilot', 'microsoft\\s*(365\\s*)?copilot', 'arc', 'microsoft-copilot', '0f6cbd'],
  ['GitHub Copilot', 'copilot', 'si', 'githubcopilot'],
  ['OneDrive', 'one\\s*drive', 'arc', 'microsoft-onedrive', '0364b8'],
  ['Microsoft', 'microsoft|\\bmsft\\b', 'logos', 'microsoft-icon', 'ffffff'],
  ['Notion', '\\bnotion\\b', 'si', 'notion'],
  ['Dropbox', 'dropbox', 'si', 'dropbox'],
  ['GitHub', 'github', 'si', 'github'],
  ['Todoist', 'todoist', 'si', 'todoist'],
  ['Evernote', 'evernote', 'si', 'evernote'],
  ['Zoom', '\\bzoom(\\.us|\\.com)?\\b', 'si', 'zoom'],
  ['Slack', '\\bslack\\b', 'arc', 'slack', '4a154b'],
  ['LinkedIn', 'linkedin', 'arc', 'linkedin', '0a66c2'],
  ['Snapchat', 'snapchat|\\bsnap inc', 'si', 'snapchat'],
  ['TikTok', 'tiktok', 'si', 'tiktok'],
  ['Instagram', 'instagram', 'si', 'instagram'],
  ['WhatsApp', 'whatsapp', 'si', 'whatsapp'],
  ['Telegram', 'telegram', 'si', 'telegram'],
  ['Discord', 'discord', 'si', 'discord'],
  ['Facebook', 'facebook|\\bfacebk\\b|\\bmeta\\s*(ads|pay|verified)', 'si', 'facebook'],
  ['X', '\\btwitter\\b|\\bx\\s*(corp|premium)\\b|^\\s*x\\s*$', 'arc', 'x-twitter', '000000'],
  ['Reddit', 'reddit', 'si', 'reddit'],
  ['Pinterest', 'pinterest', 'si', 'pinterest'],
  ['Tinder', 'tinder', 'si', 'tinder'],
  ['Bumble', '\\bbumble\\b', 'arc', 'bumble', 'ffc629'],
  ['Hinge', '\\bhinge\\b', 'arc', 'hinge', '111111'],
  ['Twitch', '\\btwitch\\b', 'si', 'twitch'],
  ['Patreon', 'patreon', 'si', 'patreon'],
  ['Substack', 'substack', 'si', 'substack'],
  ['Medium', '\\bmedium\\.com|\\bmedium\\s*(member|corp)|^\\s*medium\\s*$', 'si', 'medium'],
  ['PayPal', 'paypal', 'si', 'paypal'],
  ['NordVPN', 'nordvpn', 'si', 'nordvpn'],
  ['ExpressVPN', 'expressvpn', 'si', 'expressvpn'],
  ['Surfshark', 'surfshark', 'si', 'surfshark'],
  ['Proton', '\\bproton(vpn|mail)?\\b', 'si', 'proton'],
  ['1Password', '1\\s*password', 'si', '1password'],
  ['LastPass', 'lastpass', 'si', 'lastpass'],
  ['Bitwarden', 'bitwarden', 'si', 'bitwarden'],
  ['Wise', '\\bwise(\\.com)?\\b(?!\\s*(owl|men))', 'si', 'wise'],
  ['Revolut', 'revolut', 'si', 'revolut'],
  ['Binance', 'binance', 'si', 'binance'],
  ['Audible', 'audible', 'si', 'audible'],
  ['Kindle', '\\bkindle\\b', 'arc', 'kindle', '111111'],
  ['Duolingo', 'duolingo', 'si', 'duolingo'],
  ['Strava', '\\bstrava\\b', 'si', 'strava'],
  ['Fitness First', 'fitness\\s*first', 'text', 'FF', 'd5002b'],
  ['GymNation', 'gym\\s*nation', 'text', 'GN', '111111'],
  ['ClassPass', 'class\\s*pass', 'text', 'CP', '0055ff'],
  ['Whoop', '\\bwhoop\\b', 'arc', 'whoop', '111111'],
  ['Oura', '\\boura\\b', 'arc', 'oura', '1c1c1c'],
  ['Fitbit', 'fitbit', 'si', 'fitbit'],
  ['Garmin', 'garmin', 'arc', 'garmin-connect', '111111'],
  ['Peloton', 'peloton', 'si', 'peloton'],
  ['MyFitnessPal', 'my\\s*fitness\\s*pal', 'arc', 'myfitnesspal', '0066ee'],
  ['Headspace', 'headspace', 'si', 'headspace'],
  ['Calm', '\\bcalm(\\.com)?\\b', 'arc', 'calm', '3d6fd9'],
  ['Coursera', 'coursera', 'si', 'coursera'],
  ['Udemy', 'udemy', 'si', 'udemy'],
  ['Skillshare', 'skillshare', 'si', 'skillshare'],
  ['New York Times', 'ny\\s*times|new\\s*york\\s*times', 'arc', 'nytimes', '111111'],
  ['The Economist', '\\beconomist\\b', 'arc', 'economist', 'e3120b'],
  ['Roblox', 'roblox', 'si', 'roblox'],
  ['Fortnite', 'fortnite', 'si', 'fortnite'],
  ['Minecraft', 'minecraft', 'arc', 'minecraft', '4a8f3c'],
  ['EA', 'electronic\\s*arts|^\\s*ea\\s*$|\\bea\\s*(play|sports|games)\\b', 'text', 'EA', 'ff4747'],
  ['Ubisoft', 'ubisoft', 'si', 'ubisoft'],
  ['Riot Games', 'riot\\s*games', 'si', 'riotgames'],
  ['Samsung', '\\bsamsung\\b(?!\\s*pay)', 'si', 'samsung'],
  ['Tesla', '\\btesla\\b', 'si', 'tesla'],
  ['The Entertainer', '\\bentertainer\\b', 'text', 'E', 'e4002b'],
  ['Privilee', '\\bprivilee\\b', 'text', 'P', '1d1d3a'],
  ['HSBC', '\\bhsbc\\b', 'si', 'hsbc'],
];

const brands = LIST.map(([name, re, source, key, bg]) => {
  if (source === 'si') {
    const icon = bySlug.get(key);
    if (!icon) throw new Error(`simple-icons has no ${key}`);
    const hex = icon.hex.toLowerCase();
    return { name, re, kind: 'fill', box: '0 0 24 24', bg: `#${hex}`, fg: on(hex), shapes: [['path', { d: icon.path }]] };
  }
  if (source === 'text') return { name, re, kind: 'text', text: key, bg: `#${bg}`, fg: on(bg) };
  const set = source === 'arc' ? arcticons : logos;
  const icon = set.icons[key];
  if (!icon) throw new Error(`${source} has no ${key}`);
  const list = shapes(icon.body);
  if (source === 'logos' && key === 'openai-icon') list.forEach(s => { s[1].fill = '#111111'; });
  return { name, re, kind: source === 'arc' ? 'line' : 'colour', box: `0 0 ${icon.width || set.width || 256} ${icon.height || set.height || 256}`, bg: `#${bg}`, fg: on(bg), shapes: list };
});

process.stdout.write(`// Brand marks shown next to your transactions, bundled so no shop name ever
// leaves your phone. Regenerate with tools/make-brands.js.
// Sources: Simple Icons (CC0), Arcticons (CC BY-SA 4.0, https://arcticons.com),
// SVG Logos (CC0). Names and logos belong to their owners.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SpendBrands = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LIST = ${JSON.stringify(brands).replace(/\},\{"name"/g, '},\n{"name"')};
  const tests = LIST.map((b) => new RegExp(b.re, 'i'));
  function find(name) {
    const text = String(name || '');
    if (!text) return null;
    const i = tests.findIndex((re) => re.test(text));
    return i < 0 ? null : LIST[i];
  }
  return { find, LIST };
});
`);
