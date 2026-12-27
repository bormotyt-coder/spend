// ═══════════════════════════════════════════════════════════════
// The app's own logo: a small wallet with a coin popping out, and its wordmark.
// Drawn here as rows of pixels, one letter per colour. tools/make-icons.js turns
// the same rows into the Home Screen icon and the launch screens.
//
// Loaded before the rest, so the opening animation shows straight away: the
// wallet is asleep, a coin drops in, and it wakes up.
// ═══════════════════════════════════════════════════════════════
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(null);
  else root.SpendLogo = factory(root.document);
})(typeof self !== 'undefined' ? self : this, function (document) {
  'use strict';
  const COLOURS = {
    O: '#3b1430', C: '#ff8757', c: '#e55f42', L: '#ffb48c', D: '#b94136', P: '#ff5470', W: '#ffffff',
    G: '#ffc93c', g: '#e08f1a', y: '#fff0a6', '#': 'currentColor',
  };
  const COIN = [
    '.......OOOOOO.....',
    '.....OOyyyyGGOO...',
    '....OyyyGGGGGGgO..',
    '...OyyGGGggGGGGgO.',
    '...OyGGGGggGGGGgO.',
    '..OyyGGggggggGGGgO',
    '..OyGGGGggggGGGGgO',
    '..OyGGGGggggGGGGgO',
    '..OyGGGgGGGGgGGGgO',
    '..OGGGGGGGGGGGGGgO',
    '..OGGGGGGGGGGGGGgO',
    '...OGGGGGGGGGGGgO.',
    '...OGGGGGGGGGGGgO.',
    '....OGGGGGGGGGgO..',
    '.....OOggggggOO...',
    '.......OOOOOO.....',
  ];
  const BODY = [
    '.OOOOOOOOOOOOOOOOOOOOOO...',
    'OLLLLLLLLLLLLLLLLLLLLLLO..',
    'OLCCCCCCCCCCCCCCCCCCCCcO..',
    'OCLLcLLcLLcLLcLLcLLcLLcO..',
    'OLCCCCCCCCCCCCCCCCCCCCcO..',
    'OLCCCCCCCCCCCCCCCCOOOOOOO.',
    'OLCCCCCCCCCCCCCCCOLLLLLLcO',
    'OLCCCCCCCCCCCCCCCOLCyGCCcO',
    'OLCCCCCCOCOCCCCCCOLCGgCCcO',
    'OLPPPCCCCOCCCCPPPOccccccDO',
    'OLPPPCCCCCCCCCPPPCOOOOOOO.',
    'OLCCCCCCCCCCCCCCCCCCCCcO..',
    'OCCCCCCCCCCCCCCCCCCCCccO..',
    'OccccccccccccccccccccccO..',
    '.OOOOOOOOOOOOOOOOOOOOOO...',
    '...OccO........OccO.......',
    '...OOOO........OOOO.......',
  ];
  const AWAKE = ['OOO.....OOO', 'WOO.....WOO', 'OOO.....OOO', 'OOO.....OOO'];
  const ASLEEP = ['...........', '...........', 'O.O.....O.O', '.O.......O.'];
  // s, p, e, n, d and the coin that ends it, each at its own place.
  const WORD = [
    [0, 3, ['.#####', '##....', '##....', '.####.', '....##', '....##', '#####.']],
    [7, 3, ['#####.', '##..##', '##..##', '##..##', '##..##', '##..##', '#####.', '##....', '##....', '##....']],
    [14, 3, ['.####.', '##..##', '##..##', '######', '##....', '##..##', '.####.']],
    [21, 3, ['#####.', '##..##', '##..##', '##..##', '##..##', '##..##', '##..##']],
    [28, 0, ['....##', '....##', '....##', '.#####', '##..##', '##..##', '##..##', '##..##', '##..##', '.#####']],
    [35, 6, ['.yG.', 'yGGg', 'GGGg', '.gg.']],
  ];
  // The mark is 26 by 26. Each layer: class, across, down, rows.
  const MARK = [['coin', 0, 0, COIN], ['body', 0, 9, BODY], ['awake', 4, 14, AWAKE], ['asleep', 4, 14, ASLEEP]];
  const art = { COLOURS, COIN, BODY, AWAKE, ASLEEP, WORD, MARK };
  if (!document) return art;

  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs, ...kids) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); n.append(...kids); return n; };
  // One path per colour, a run of equal pixels at a time.
  function layer(cls, x, y, rows) {
    const paths = {};
    rows.forEach((row, j) => { for (const m of row.matchAll(/([^.])\1*/g)) paths[m[1]] = `${paths[m[1]] || ''}M${x + m.index} ${y + j}h${m[0].length}v1h-${m[0].length}z`; });
    return make('g', { class: cls }, ...Object.entries(paths).map(([c, d]) => make('path', { d, fill: COLOURS[c] })));
  }
  const mark = () => make('svg', { viewBox: '0 0 26 26', class: 'logo-mark', 'shape-rendering': 'crispEdges', 'aria-hidden': 'true' }, make('g', { class: 'all' }, ...MARK.map(l => layer(...l))));
  const word = () => make('svg', { viewBox: '0 0 39 13', class: 'logo-word', 'shape-rendering': 'crispEdges', 'aria-hidden': 'true' }, ...WORD.map(([x, y, rows], i) => layer(`l${i}`, x, y, rows)));

  // ── Opening ────────────────────────────────────────────────
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const boot = document.createElement('div');
  boot.id = 'boot';
  boot.setAttribute('role', 'img');
  boot.setAttribute('aria-label', 'Spend');
  boot.style.setProperty('--tall', navigator.standalone ? `${screen.height}px` : '100vh');
  boot.append(mark(), word());
  document.body.append(boot);
  let open = false, seen;
  const ready = new Promise((resolve) => { seen = () => { open = true; resolve(); }; });
  setTimeout(seen, calm ? 0 : 1350);
  boot.addEventListener('pointerdown', seen);     // in a hurry: tap to skip
  // Called once the first screen is drawn underneath.
  function lift() {
    if (boot.classList.contains('gone')) return;
    boot.classList.add('gone');
    setTimeout(() => boot.remove(), calm ? 0 : 320);
  }
  setTimeout(lift, 9000);                         // whatever happens, never stay in the way

  // `ready` settles when the animation has played; `open` says whether it has.
  return { ...art, mark, word, lift, ready, get open() { return open; } };
});
