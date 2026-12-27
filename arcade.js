// ═══════════════════════════════════════════════════════════════
// Coin catch: thirty seconds, one thumb. Coins score, bills cost a life.
// ═══════════════════════════════════════════════════════════════
(function (A) {
  'use strict';
  const { h, icon } = A;
  const X = window.SpendPixel, U = window.SpendPuppet;
  const GW = 112, TIME = 30, K = '#2b1a33';
  const BILL = ['kkkkkkkk', 'kwwwwwwk', 'kwrrrrwk', 'kwwwwwwk', 'kwrrwwwk', 'kwwwwwwk', 'kwrrrwwk', 'kwwwwrrk', 'kwkwkwkk', 'k.k.k.k.'];
  const COIN = [['..kkkk..', '.kyyyyk.', 'kywyyydk', 'kywyyydk', 'kyyyyydk', 'kyyyyydk', '.kyyddk.', '..kkkk..'], ['...kk...', '..kyyk..', '..kwdk..', '..kwdk..', '..kydk..', '..kydk..', '..kyyk..', '...kk...']];
  const GEM = ['.kkkkkk.', 'kwbbbbbk', 'kbwbbbdk', '.kbbbdk.', '..kbdk..', '...kk...'];
  const PAL = { k: K, w: '#ffffff', r: '#ff4d6a', y: '#ffc93a', d: '#d98f1a', b: '#6fd0ff' };

  // onEnd(score) is called once per round, and returns what to say about it.
  A.arcade = function play({ who, wear, best, onEnd }) {
    const canvas = h('canvas.px', { 'aria-label': 'Slide to move and catch the coins', role: 'img' }), ctx = canvas.getContext('2d');
    const score = h('b.pixel', { id: 'score' }, '0'), clock = h('span.pixel', null, `${TIME}s`), lives = h('span.hearts');
    const panel = h('div.arcade-panel');
    const dlg = h('dialog.arcade', { id: 'arcade', 'aria-label': 'Coin catch', onclose() { stop(); dlg.remove(); } },
      h('div.arcade-top', null, score, lives, clock, h('button.round', { id: 'arcade-close', 'aria-label': 'Close', onclick: () => dlg.close() }, icon('x'))), h('div.arcade-field', null, canvas, panel));
    let GH = 180, zoom = 3, raf = 0, last = 0, g = null, held = 0;

    const fresh = () => ({ x: GW / 2, to: GW / 2, points: 0, lives: 3, left: TIME, things: [], next: .2, t: 0, bits: [], act: 'idle', actFor: 0, walk: 0, side: 1, sky: Array.from({ length: 26 }, () => [Math.random() * GW, Math.random() * .6]) });
    function size() {
      const box = canvas.parentElement.getBoundingClientRect(), dpr = devicePixelRatio || 1;
      zoom = Math.max(1, Math.floor(box.width * dpr / GW)) / dpr;
      GH = Math.max(110, Math.floor(box.height / zoom));
      canvas.width = GW; canvas.height = GH;
      canvas.style.width = `${GW * zoom}px`; canvas.style.height = `${GH * zoom}px`;
    }
    const r = (x, y, w, hh, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, hh); };
    function draw() {
      const ground = GH - 16, f = Math.floor(g.t * 10);
      r(0, 0, GW, GH, '#1b1642'); r(0, GH * .35, GW, GH, '#33205c'); r(0, GH * .6, GW, GH, '#6b2f6e'); r(0, GH * .78, GW, GH, '#c4566a');
      g.sky.forEach(([x, y], i) => { if ((f + i * 5) % 30 > 4) r(x, y * GH, 1, 1, i % 4 ? '#ffffff' : '#ffd97e'); });
      r(84, 14, 12, 12, '#fff3c4'); r(82, 16, 16, 8, '#fff3c4'); r(86, 12, 8, 16, '#fff3c4'); r(88, 17, 3, 3, '#e6d69a'); r(93, 21, 2, 2, '#e6d69a');
      for (const [x, w, hh] of [[4, 6, 26], [12, 8, 40], [22, 5, 22], [31, 4, 58], [40, 9, 30], [54, 6, 44], [66, 10, 24], [80, 5, 36], [90, 8, 28], [101, 7, 46]]) { r(x, ground - hh, w, hh, '#3a2152'); for (let y = ground - hh + 3; y < ground - 6; y += 5) for (let q = 1; q < w - 1; q += 3) if ((x + y + q) % 4) r(x + q, y, 1, 2, '#ffcf6b'); }
      r(0, ground - 5, GW, 30, '#d9643f'); for (let x = 0; x < GW; x += 28) { r(x, ground - 8, 16, 3, '#d9643f'); r(x + 3, ground - 9, 10, 1, '#f08a5a'); } r(0, ground + 4, GW, 20, '#a8402f'); for (let x = 3; x < GW; x += 13) r(x, ground + 8, 5, 1, '#c95a3f');
      const img = U.draw(who, g.act, g.act === 'walk' ? Math.floor(g.walk) : f, g.lives === 1 ? 'worried' : 'happy', wear);
      r(g.x - 11, ground + 4, 22, 1, '#7d2f28');
      ctx.save(); ctx.translate(Math.round(g.x), 0); if (g.side < 0) ctx.scale(-1, 1); ctx.globalAlpha = g.hurt > 0 && f % 2 ? .4 : 1; ctx.drawImage(img, -20, ground - 34 - U.UP); ctx.restore();
      for (const c of g.things) X.paint(ctx, c.kind === 'bill' ? BILL : c.kind === 'gem' ? GEM : COIN[Math.floor(f / 3 + c.x) % 2], PAL, Math.round(c.x) - 4, Math.round(c.y));
      for (const b of g.bits) r(b.x, b.y, 2, 2, b.c);
    }
    const show = () => {
      score.textContent = String(g.points); clock.textContent = `${Math.max(0, Math.ceil(g.left))}s`;
      if (lives.childElementCount !== 3 || lives.dataset.n !== String(g.lives)) { lives.dataset.n = String(g.lives); lives.replaceChildren(...[0, 1, 2].map(i => X.heart(i < g.lives))); }
    };
    const pop = (x, y, c, n) => { for (let i = 0; i < n; i++) g.bits.push({ x, y, c, dx: (Math.random() - .5) * 60, dy: -20 - Math.random() * 50, left: .5 }); };
    function move(dt) {
      g.t += dt; g.left -= dt; g.actFor -= dt; g.hurt = (g.hurt || 0) - dt;
      if (held) g.to = Math.max(12, Math.min(GW - 12, g.to + held * 110 * dt));
      const gap = g.to - g.x, go = Math.sign(gap) * Math.min(Math.abs(gap), 150 * dt);
      g.x += go;
      if (Math.abs(gap) > 1.5) { g.side = Math.sign(gap); g.walk += dt * 22; }
      if (g.actFor <= 0) g.act = Math.abs(gap) > 1.5 ? 'walk' : 'idle';
      const pace = 1 + (TIME - g.left) / TIME;                                  // twice as fast by the end
      if ((g.next -= dt) <= 0) { g.next = (.62 + Math.random() * .3) / pace; const k = Math.random(); g.things.push({ kind: k < .27 ? 'bill' : k > .94 ? 'gem' : 'coin', x: 8 + Math.random() * (GW - 16), y: -10, v: (38 + Math.random() * 22) * pace * GH / 180 }); }
      const ground = GH - 16;
      for (const c of g.things) {
        c.y += c.v * dt;
        if (Math.abs(c.x - g.x) < 13 && c.y > ground - 30 && c.y < ground - 4) {
          c.gone = true;
          if (c.kind === 'bill') { g.lives--; g.act = 'sad'; g.actFor = .5; g.hurt = .8; pop(c.x, c.y, '#ff4d6a', 8); } else { g.points += c.kind === 'gem' ? 5 : 1; g.act = 'cheer'; g.actFor = .25; pop(c.x, c.y, c.kind === 'gem' ? '#6fd0ff' : '#ffd34d', 6); }
        } else if (c.y > ground + 2) c.gone = true;
      }
      g.things = g.things.filter(c => !c.gone);
      for (const b of g.bits) { b.x += b.dx * dt; b.y += b.dy * dt; b.dy += 160 * dt; b.left -= dt; }
      g.bits = g.bits.filter(b => b.left > 0);
    }
    function frame(now) {
      if (!canvas.isConnected) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (!document.hidden) { move(dt); draw(); show(); }
      if (g.left <= 0 || g.lives <= 0) { over(); return; }
      raf = requestAnimationFrame(frame);
    }
    const stop = () => { cancelAnimationFrame(raf); removeEventListener('resize', size); removeEventListener('keydown', key); removeEventListener('keyup', key); };
    function begin() { g = fresh(); panel.replaceChildren(); panel.hidden = true; last = performance.now(); show(); raf = requestAnimationFrame(frame); }
    function ask(title, text, go) { panel.hidden = false; panel.replaceChildren(h('h2.pixel', null, title), h('p', null, text), h('button.primary', { id: 'arcade-go', onclick: begin }, go)); }
    function over() {
      const record = g.points > best, said = onEnd(g.points);
      best = Math.max(best, g.points);
      ask(record && g.points ? 'New best!' : g.lives ? 'Time’s up!' : 'Too many bills!', `${g.points} caught. ${record ? '' : `Your best is ${best}. `}${said}`, 'Play again');
    }
    const aim = (ev) => { if (!panel.hidden) return; const b = canvas.getBoundingClientRect(); g.to = Math.max(12, Math.min(GW - 12, (ev.clientX - b.left) / zoom)); };
    canvas.addEventListener('pointerdown', (ev) => { canvas.setPointerCapture(ev.pointerId); aim(ev); });
    canvas.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse' || ev.buttons) aim(ev); });
    const key = (ev) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (!d) return; ev.preventDefault(); held = ev.type === 'keydown' ? d : held === d ? 0 : held; };
    addEventListener('keydown', key); addEventListener('keyup', key); addEventListener('resize', size);
    document.body.append(dlg);
    dlg.showModal();
    size(); g = fresh(); g.x = g.to = GW / 2; draw(); show();
    ask('Coin catch', 'Slide to move. Catch coins and dodge the bills.', 'Start');
  };
})(window.App);
