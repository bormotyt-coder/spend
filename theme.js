// Applies your theme before the first paint. Loaded in <head>.
window.SpendLook = (function () {
  'use strict';
  const root = document.documentElement;
  const system = matchMedia('(prefers-color-scheme: dark)');
  const THEMES = [
    ['lagoon', 'Lagoon'], ['palm', 'Palm'], ['dusk', 'Dusk'],
    ['saffron', 'Saffron'], ['hibiscus', 'Hibiscus'], ['ink', 'Ink'],
    ['neon', 'Neon arcade'], ['sakura', 'Sakura'],
  ];
  // Background art. 'auto' picks the one that suits the theme.
  const PATTERNS = [
    ['auto', 'Matching'], ['waves', 'Waves'], ['dunes', 'Dunes'], ['skyline', 'Skyline'], ['geometry', 'Stars'],
    ['topo', 'Contours'], ['blooms', 'Blooms'], ['neon', 'Neon city'], ['petals', 'Petals'], ['dots', 'Dots'], ['none', 'Plain'],
  ];
  const MATCHING = { lagoon: 'waves', palm: 'geometry', dusk: 'skyline', saffron: 'dunes', hibiscus: 'blooms', ink: 'topo', neon: 'neon', sakura: 'petals' };
  let look = { theme: 'lagoon', mode: 'auto', pattern: 'auto' };
  try { look = Object.assign(look, JSON.parse(localStorage.getItem('spend_look'))); } catch { /* first visit */ }

  function paint() {
    root.dataset.theme = look.theme;
    root.dataset.pattern = look.pattern === 'auto' ? MATCHING[look.theme] : look.pattern;
    root.dataset.dark = String(look.mode === 'dark' || (look.mode === 'auto' && system.matches));
  }
  function apply(theme, mode, pattern) {
    look = {
      theme: THEMES.some(([id]) => id === theme) ? theme : 'lagoon', mode: mode || 'auto',
      pattern: PATTERNS.some(([id]) => id === pattern) ? pattern : 'auto',
    };
    try { localStorage.setItem('spend_look', JSON.stringify(look)); } catch { /* storage full or off */ }
    paint();
  }
  system.addEventListener('change', paint);
  paint();
  return { THEMES, PATTERNS, MATCHING, apply, get current() { return look; } };
})();
