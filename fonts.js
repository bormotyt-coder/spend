// ═══════════════════════════════════════════════════════════════
// A browser asks for a font once. If that fails, the app would stay in the
// plain font until it's fully closed, so this asks again.
// ═══════════════════════════════════════════════════════════════
(function () {
  'use strict';
  if (!document.fonts || !window.FontFace) return;
  const FONTS = {
    Jersey: ['fonts/jersey-10-latin-400-normal.woff2', { weight: '400' }],
    Onest: ['fonts/onest-latin-wght-normal.woff2', { weight: '100 900' }],
  };
  const missing = (family) => ![...document.fonts].some(f => f.family.replace(/["']/g, '') === family && f.status === 'loaded');
  let busy = false, tries = 0;
  async function mend() {
    if (busy) return;
    busy = true;
    for (const [family, [src, more]] of Object.entries(FONTS)) {
      if (!missing(family)) continue;
      // A new address each time, so a remembered failure isn't handed back.
      try { document.fonts.add(await new FontFace(family, `url(${src}?again=${Date.now()}) format('woff2')`, more).load()); } catch { /* next time */ }
    }
    busy = false;
  }
  const again = () => Object.keys(FONTS).some(missing) && mend().then(() => { if (++tries < 6) setTimeout(again, 1000 * 2 ** tries); });
  addEventListener('load', () => setTimeout(again, 1200));
  addEventListener('online', mend);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) mend(); });
})();
