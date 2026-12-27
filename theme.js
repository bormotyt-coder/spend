// Applies your theme before the first paint. Loaded in <head>.
window.SpendLook = (function () {
  'use strict';
  const root = document.documentElement;
  const system = matchMedia('(prefers-color-scheme: dark)');
  const THEMES = [
    ['lagoon', 'Lagoon'], ['palm', 'Palm'], ['dusk', 'Dusk'],
    ['saffron', 'Saffron'], ['hibiscus', 'Hibiscus'], ['ink', 'Ink'],
  ];
  let look = { theme: 'lagoon', mode: 'auto' };
  try { look = Object.assign(look, JSON.parse(localStorage.getItem('spend_look'))); } catch { /* first visit */ }

  function paint() {
    root.dataset.theme = look.theme;
    root.dataset.dark = String(look.mode === 'dark' || (look.mode === 'auto' && system.matches));
  }
  function apply(theme, mode) {
    look = { theme: THEMES.some(([id]) => id === theme) ? theme : 'lagoon', mode: mode || 'auto' };
    try { localStorage.setItem('spend_look', JSON.stringify(look)); } catch { /* storage full or off */ }
    paint();
  }
  system.addEventListener('change', paint);
  paint();
  return { THEMES, apply, get current() { return look; } };
})();
