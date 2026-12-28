// ═══════════════════════════════════════════════════════════════
// The characters, as jointed puppets. Each is built from simple shapes that are
// shaded and outlined pixel by pixel, so any pose can be drawn from any frame.
// ═══════════════════════════════════════════════════════════════
window.SpendPuppet = (function () {
  'use strict';
  const S = 40, UP = 10, H = S + UP, GROUND = 38, K = '#2b1a33', TEAR = '#6fd0ff', BLUSH = '#ff8f8f';

  // ── Colour and shapes ──────────────────────────────────────
  const rgb = (c) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mixes = new Map();
  function mix(a, b, t) {
    const key = a + b + t;
    if (!mixes.has(key)) { const p = rgb(a), q = rgb(b); mixes.set(key, `#${p.map((n, i) => Math.round(n + (q[i] - n) * t).toString(16).padStart(2, '0')).join('')}`); }
    return mixes.get(key);
  }
  const ell = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  const box = (x0, y0, w, h, r = 0) => (x, y) => {
    if (x < x0 || y < y0 || x > x0 + w || y > y0 + h) return false;
    const dx = Math.max(x0 + r - x, x - (x0 + w - r), 0), dy = Math.max(y0 + r - y, y - (y0 + h - r), 0);
    return dx * dx + dy * dy <= r * r || !r;
  };
  const limb = (x1, y1, x2, y2, r, r2 = r) => (x, y) => {
    const dx = x2 - x1, dy = y2 - y1, n = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / n));
    return Math.hypot(x - x1 - dx * t, y - y1 - dy * t) <= r + (r2 - r) * t;
  };
  const poly = (...p) => (x, y) => {
    let inside = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
    return inside;
  };
  const both = (a, b) => (x, y) => a(x, y) && b(x, y);

  // Rows run from -UP (room for a hat) to S.
  function figure() {
    const g = new Array(S * H).fill(''), within = (x, y) => x >= 0 && y >= -UP && x < S && y < S, at = (x, y) => (y + UP) * S + x;
    const get = (x, y) => within(x, y) ? g[at(x, y)] : '';
    const set = (x, y, c) => { if (within(x, y)) g[at(x, y)] = c; };
    // A rounded, shaded shape. `flat` parts are markings: no shading, no edge.
    function part(test, colour, flat) {
      const m = new Uint8Array(S * H), on = (x, y) => within(x, y) && m[at(x, y)];
      for (let y = -UP; y < S; y++) for (let x = 0; x < S; x++) if (test(x + .5, y + .5)) m[at(x, y)] = 1;
      const edge = [];
      for (let y = -UP; y < S; y++) for (let x = 0; x < S; x++) {
        if (on(x, y)) set(x, y, flat ? colour : !on(x, y + 1) || !on(x + 1, y) || !on(x + 1, y + 1) ? mix(colour, '#5a2a4a', .3) : !on(x, y - 1) || !on(x - 1, y - 1) ? mix(colour, '#ffffff', .38) : colour);
        else if (!flat && get(x, y) && (on(x + 1, y) || on(x - 1, y) || on(x, y + 1) || on(x, y - 1))) edge.push([x, y]);
      }
      for (const [x, y] of edge) set(x, y, mix(get(x, y), K, .62));
    }
    // Markings only where something is already drawn.
    const stain = (test, colour) => part((x, y) => get(Math.floor(x), Math.floor(y)) && test(x, y), colour, true);
    const dot = (x, y, w, h, colour) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(Math.round(x) + i, Math.round(y) + j, colour); };
    function done() {
      const c = document.createElement('canvas'), ctx = c.getContext('2d');
      c.width = S; c.height = H;
      const out = [];
      for (let y = -UP; y < S; y++) for (let x = 0; x < S; x++) if (!get(x, y) && (get(x + 1, y) || get(x - 1, y) || get(x, y + 1) || get(x, y - 1))) out.push([x, y]);
      for (const [x, y] of out) set(x, y, K);
      for (let y = -UP; y < S; y++) for (let x = 0; x < S; x++) if (get(x, y)) { ctx.fillStyle = get(x, y); ctx.fillRect(x, y + UP, 1, 1); }
      return c;
    }
    return { part, stain, dot, done, get };
  }

  // ── Faces ──────────────────────────────────────────────────
  // eyes: open, happy, shut, sad, wide, cross (faint), wink, love
  function eyes(F, cx, cy, gap, kind, ink = K, glint = '#ffffff') {
    for (const side of [-1, 1]) {
      const x = side < 0 ? cx - gap - 1 : cx + gap - 1, d = F.dot;           // each eye is 3 wide, from x-0.5
      const kindHere = kind === 'wink' ? (side < 0 ? 'open' : 'happy') : kind;
      if (kindHere === 'happy') { d(x, cy - 1, 1, 1, ink); d(x + 1, cy - 2, 1, 1, ink); d(x + 2, cy - 1, 1, 1, ink); d(side < 0 ? x - 1 : x + 3, cy, 1, 1, ink); }
      else if (kindHere === 'shut') { d(x, cy + 1, 3, 1, ink); d(side < 0 ? x - 1 : x + 3, cy, 1, 1, ink); }
      else if (kindHere === 'cross') { d(x, cy - 1, 1, 1, ink); d(x + 2, cy - 1, 1, 1, ink); d(x + 1, cy, 1, 1, ink); d(x, cy + 1, 1, 1, ink); d(x + 2, cy + 1, 1, 1, ink); }
      else if (kindHere === 'love') { d(x, cy - 1, 1, 2, '#ff4d6a'); d(x + 2, cy - 1, 1, 2, '#ff4d6a'); d(x + 1, cy, 1, 2, '#ff4d6a'); }
      else {
        const top = kindHere === 'sad' ? cy - 1 : cy - 2, tall = kindHere === 'sad' ? 3 : 4;
        d(x, top, 3, tall, ink); d(side < 0 ? x : x + 1, top, 1, kindHere === 'wide' ? 2 : 1, glint); d(x + (side < 0 ? 0 : 1) + (kindHere === 'wide' ? 1 : 0), top, 1, 1, glint);
        if (kindHere === 'sad') { d(side < 0 ? x + 1 : x, cy - 4, 2, 1, ink); d(side < 0 ? x : x + 2, cy - 3, 1, 1, ink); }
      }
    }
  }
  // mouth: smile, open, flat, sad, wavy, chew, o
  function mouth(F, cx, y, kind, ink = K) {
    const d = F.dot, x = cx - 1;
    if (kind === 'open') { d(x - 1, y, 4, 1, ink); d(x - 1, y + 1, 4, 1, '#8a2340'); d(x, y + 2, 2, 1, '#ff7a93'); }
    else if (kind === 'smile') { d(x - 2, y - 1, 1, 1, ink); d(x + 3, y - 1, 1, 1, ink); d(x - 1, y, 4, 1, ink); }
    else if (kind === 'sad') { d(x, y, 2, 1, ink); d(x - 1, y + 1, 1, 1, ink); d(x + 2, y + 1, 1, 1, ink); }
    else if (kind === 'wavy') { d(x - 1, y, 1, 1, ink); d(x, y + 1, 1, 1, ink); d(x + 1, y, 1, 1, ink); d(x + 2, y + 1, 1, 1, ink); }
    else if (kind === 'chew') d(x, y, 2, 2, ink);
    else if (kind === 'o') { d(x, y, 2, 2, '#8a2340'); }
    else d(x, y, 2, 1, ink);
  }
  const blush = (F, cx, cy, gap) => { F.dot(cx - gap - 2, cy, 3, 1, BLUSH); F.dot(cx + gap - 1, cy, 3, 1, BLUSH); };

  // ── The cast ───────────────────────────────────────────────
  // p is a pose: where the head, hands and feet are, and what the face does.
  // Heads are drawn around (20, 15), bodies around (20, 29).
  const paws = (F, p, colour, r = 2.4) => { for (const [x, y] of [p.footL, p.footR]) F.part(ell(x, y, r + .9, r - .2), colour); };
  const arm = (F, from, to, colour, tip, r = 1.9) => { F.part(limb(from[0], from[1], to[0], to[1], r), colour); if (tip) F.stain(ell(to[0], to[1], r, r), tip); };
  const face = (F, p, x, y, gap, my, o = {}) => {
    eyes(F, x + p.look, y, gap, p.eyes, o.ink, o.glint);
    if (p.blush) blush(F, x + p.look, y + 3, gap + (o.wide ?? 2));
    if (my !== null) mouth(F, x + Math.round(p.look * 1.3), my, p.mouth, o.ink);
  };

  const CAST = {
    fox: {
      treat: 'date', torso: 28,
      draw(F, p) {
        const o = '#f2b066', cream = '#fff1da', x = 20 + p.hx, y = 15 + p.hy, by = p.by;
        // A great brush of a tail, tipped with cream.
        const tx = 30 + p.wag * 1.2, ty = by - 3 - Math.abs(p.wag);
        if (!p.lying) { F.part(limb(25, by + 5, tx, ty + 4, 2, 4.2), o); F.part(ell(tx + .5, ty, 3.9, 4.4), o); F.stain(ell(tx + .8, ty - 2.6, 4.4, 3), cream); }
        F.part(p.lying ? ell(26, 32, 9.5, 5.6) : ell(20, by, 6.3, 6.6), o);
        F.stain(p.lying ? ell(24, 35, 6, 2.6) : ell(20, by + 1.5, 3.8, 5), cream);
        paws(F, p, '#8a4f36'); F.dress('body');
        for (const s of [-1, 1]) {
          const e = p.ear + (s > 0 ? p.twitch : 0), bx = x + s * 6.5, tip = [x + s * (11.6 + e * 1.6), y - 14.5 + e * 6];
          F.part(poly([bx - s * 5.2, y - 5], tip, [bx + s * 4.4, y - .5]), o);
          F.stain(poly([bx - s * 2.4, y - 5.2], [tip[0] - s * .9, tip[1] + 3.6], [bx + s * 2.2, y - 3]), '#ffb3a7');
        }
        F.part(ell(x, y, 10.2, 8), o);
        for (const s of [-1, 1]) F.stain(ell(x + s * 5.6 + p.look * .5, y + 5.4, 5.6, 4.6), cream);
        F.stain(ell(x + p.look, y - 6.5, 1.3, 2.6), mix(o, '#5a2a4a', .2));
        face(F, p, x, y, 5, y + 6);
        F.dot(x - 1 + Math.round(p.look * 1.3), y + 2, 2, 2, K); F.dot(x - 1 + Math.round(p.look * 1.3), y + 2, 1, 1, '#7d6a88');
        if (!p.lying) { F.part(box(x - 6, y + 7.6, 12, 2.6, 1.2), '#e2506a'); F.part(poly([x + 2, y + 9], [x + 7, y + 10], [x + 4 + p.wag, y + 15]), '#e2506a'); }
        arm(F, p.shL, p.handL, o, '#8a4f36'); arm(F, p.shR, p.handR, o, '#8a4f36');
      },
    },
    falcon: {
      treat: 'skewer', torso: 28,
      draw(F, p) {
        const b = '#a3795a', d = '#74503f', cream = '#fff1da', gold = '#ffc83d', x = 20 + p.hx, y = 15 + p.hy, by = p.by;
        if (!p.lying) { F.part(poly([16, by + 3], [24, by + 3], [26 + p.wag, by + 9.5], [14 + p.wag, by + 9.5]), d); }
        for (const [fx, fy] of [p.footL, p.footR]) { F.part(box(fx - .8, fy - 4, 1.8, 4), gold); F.part(ell(fx, fy + .6, 3.2, 1.5), gold); }
        F.part(p.lying ? ell(26, 32, 9.5, 5.6) : ell(20, by - 1, 7, 7.4), b);
        F.stain(p.lying ? ell(23, 34, 6, 3) : ell(20, by, 5, 6.4), cream);
        if (!p.lying) for (const [i, j] of [[-3, -1], [0, 0], [3, -1], [-2, 2], [2, 2], [0, 4]]) F.dot(20 + i - .5, by + j, 1, 2, '#c08e6c');
        F.dress('body');
        // The hood, with a cowlick, and the dark tear mark falcons have.
        F.part(poly([x - 2, y - 7], [x + 1 + p.twitch * 2, y - 12.5 + p.ear * 2], [x + 4, y - 7]), d);
        F.part(ell(x, y, 9.4, 8), cream);
        F.stain((a, c) => c < y - 3.6 + Math.abs(a - x - p.look) * .16, d);
        for (const s of [-1, 1]) F.stain(poly([x + p.look + s * 4, y + 2], [x + p.look + s * 7, y + 2], [x + p.look + s * 6.4, y + 7.5]), b);
        eyes(F, x + p.look, y, 5, p.eyes, K, '#ffffff');
        const bx = x + Math.round(p.look * 1.4);
        if (p.mouth === 'open' || p.mouth === 'chew') { F.part(poly([bx - 3, y + 1], [bx + 3, y + 1], [bx, y + 4.5]), gold); F.part(poly([bx - 2, y + 5.4], [bx + 2, y + 5.4], [bx, y + 8]), '#e39a1c'); }
        else { F.part(poly([bx - 3.2, y + .8], [bx + 3.2, y + .8], [bx + .4, y + 7]), gold); F.dot(bx - 1, y + 5, 2, 2, '#8a5a2e'); }
        if (p.blush) blush(F, x + p.look, y + 4, 8);
        // Wings: feathers fan out when the arms go up.
        for (const [s, sh, hand] of [[-1, p.shL, p.handL], [1, p.shR, p.handR]]) {
          const up = hand[1] < sh[1];
          F.part(limb(sh[0], sh[1], hand[0], hand[1], 2.6, 1.6), b);
          if (up) for (const k of [.45, .75]) F.part(limb(sh[0] + (hand[0] - sh[0]) * k, sh[1] + (hand[1] - sh[1]) * k, hand[0] + s * (3 - k * 2), hand[1] + 5 - k * 3, 1.3), d);
          else F.stain(ell(hand[0], hand[1], 1.8, 2), d);
        }
      },
    },
    coin: {
      treat: 'gem', torso: 24, round: true,
      draw(F, p, f) {
        const y = 18 + p.hy + (p.by - 28), x = 20 + p.hx, gold = '#ffc93a', deep = '#d98f1a';
        for (const [s, [fx, fy]] of [[-1, p.footL], [1, p.footR]]) { F.part(limb(x + s * 4, y + 9, fx, fy - 1, 1), '#6d4128'); F.part(ell(fx + s * .8, fy, 3.5, 2.1), '#e2506a'); F.dot(fx - 1, fy - 1, 2, 1, '#ffffff'); }
        F.part(ell(x + 1.4, y + .6, 12, 12), deep);                       // the edge, so it has thickness
        F.part(ell(x, y, 12, 12), gold);
        F.stain((a, c) => { const r = Math.hypot(a - x, c - y); return r > 9 && r < 10; }, deep);
        for (const q of [0, 1, 2, 3, 4, 5, 6, 7]) F.dot(x + Math.cos(q * .785) * 10.8 - .5, y + Math.sin(q * .785) * 10.8 - .5, 1, 1, '#fff0a6');
        F.dress('body');
        // A shine that sweeps across.
        const sweep = (f % 28) * 1.6 - 14;
        F.stain((a, c) => { const r = Math.hypot(a - x, c - y), t = a - x + (c - y) * .5 - sweep; return r < 9 && t > 0 && t < 2.4; }, '#fff3b8');
        F.part(poly([x - 3, y - 9], [x - 3, y - 13 + p.ear], [x - 1, y - 11], [x, y - 14 + p.ear], [x + 1, y - 11], [x + 3, y - 13 + p.ear], [x + 3, y - 9]), '#ff7a5c');
        face(F, p, x, y - 1, 4, y + 4, { wide: 1 });
        for (const [sh, hand] of [[[x - 11, y + 3], p.handL], [[x + 11, y + 3], p.handR]]) { F.part(limb(sh[0], sh[1], hand[0], hand[1], .9), '#6d4128'); F.part(ell(hand[0], hand[1], 2.3, 2.3), '#ffffff'); }
      },
    },
    cat: {
      treat: 'fish', torso: 28,
      draw(F, p) {
        const o = '#9aa6bf', d = '#64708f', cream = '#fff6e5', x = 20 + p.hx, y = 15 + p.hy, by = p.by;
        if (!p.lying) { const a = 30 + p.wag * 1.5; F.part(limb(25, by + 5, 30, by + 4, 1.7), o); F.part(limb(30, by + 4, 31.5, by - 2, 1.7), o); F.part(limb(31.5, by - 2, a, by - 7, 1.7), o); F.stain(ell(a, by - 7, 2.4, 2.2), d); F.stain(box(28, by - 1, 6, 1.4), d); }
        F.part(p.lying ? ell(26, 32, 9.5, 5.6) : ell(20, by, 6.2, 6.8), o);
        F.stain(p.lying ? ell(22, 35, 5, 2.4) : ell(20, by + 1.5, 3.6, 5), cream);
        if (p.lying) for (const q of [24, 28, 32]) F.stain(box(q, 26, 1.4, 5), d); else for (const q of [-2, 1]) { F.stain(box(13, by + q, 3, 1.2), d); F.stain(box(24, by + q, 3, 1.2), d); }
        paws(F, p, cream); F.dress('body');
        for (const s of [-1, 1]) {
          const e = p.ear + (s > 0 ? p.twitch : 0), bx = x + s * 6, tip = [x + s * (8 + e * 3), y - 12.5 + e * 4.5];
          F.part(poly([bx - s * 4.6, y - 5], tip, [bx + s * 3.6, y - 2]), o); F.stain(poly([bx - s * 2, y - 5], [tip[0] - s * .4, tip[1] + 3], [bx + s * 1.8, y - 4]), '#ffa7b5');
        }
        F.part(ell(x, y, 10, 7.8), o);
        for (const q of [-3, 0, 3]) F.stain(box(x + q - .6 + p.look * .6, y - 8, 1.4, q ? 2.8 : 4), d);
        F.stain(ell(x + p.look, y + 4.6, 5.2, 3.6), cream);
        face(F, p, x, y - 1, 5, y + 5);
        F.dot(x - 1 + Math.round(p.look * 1.3), y + 2, 2, 1, '#ff8a9c');
        for (const s of [-1, 1]) for (const q of [0, 2]) F.dot(x + (s < 0 ? -11 : 9), y + 2 + q, 3, 1, mix(o, '#ffffff', .75));
        if (!p.lying) { F.part(box(x - 5, y + 7.4, 10, 2, .8), '#4a5bd0'); F.part(ell(x, y + 10.4, 1.7, 1.7), '#ffd34d'); }
        arm(F, p.shL, p.handL, o, cream); arm(F, p.shR, p.handR, o, cream);
      },
    },
    camel: {
      treat: 'cactus', torso: 28,
      draw(F, p) {
        const o = '#dda25e', d = '#a56f38', cream = '#f8dcb0', x = 20 + p.hx, y = 14 + p.hy, by = p.by;
        if (!p.lying) { F.part(ell(28.5, by - 3, 6.6, 8.4), o); F.part(ell(29, by - 9.6, 3.4, 3), d); F.part(limb(31, by + 1, 33.5 + p.wag, by + 5, 1), o); F.part(ell(33.6 + p.wag, by + 6, 1.5, 1.8), d); }
        else { F.part(ell(28, 26, 5.4, 6), o); F.part(ell(28, 21.4, 2.8, 2.2), d); }
        F.part(p.lying ? ell(26, 32, 9.5, 5.6) : ell(20, by + .5, 6.4, 6.6), o);
        if (!p.lying) { F.part(box(13.6, by - .5, 12.8, 5, 1.4), '#d8405a'); F.stain(box(13, by + 1.2, 14, 1.2), '#ffcf6b'); for (const q of [15, 18, 21, 24]) F.dot(q, by + 4, 1, 2, '#ffcf6b'); }
        paws(F, p, d); F.dress('body');
        for (const s of [-1, 1]) { const e = p.ear * 2 + (s > 0 ? p.twitch * 2 : 0); F.part(ell(x + s * 9.4, y - 4 + e, 3.2, 1.9), o); F.stain(ell(x + s * 9.6, y - 3.8 + e, 1.8, .8), '#ff9aa8'); }
        F.part(ell(x, y - 1, 8, 7.6), o);
        F.part(ell(x + p.look * .3, y - 8, 4.4, 2.6), d); F.part(ell(x + 2 + p.twitch, y - 9.6, 2.2, 1.8), d);
        F.part(ell(x + p.look * 1.2, y + 5, 7.6, 4.8), cream);                // a big soft nose
        const mx = x + Math.round(p.look * 1.4);
        eyes(F, x + p.look, y - 1, 4, p.eyes);
        if (p.eyes === 'open') for (const s of [-1, 1]) F.dot(x + p.look + (s < 0 ? -7 : 6), y - 3, 1, 1, K);      // lashes
        F.dot(mx - 3, y + 3, 1, 1, d); F.dot(mx + 2, y + 3, 1, 1, d);
        if (p.blush) blush(F, x + p.look, y + 2, 7);
        mouth(F, mx, y + 6, p.mouth);
        arm(F, p.shL, p.handL, o, d); arm(F, p.shR, p.handR, o, d);
      },
    },
    robot: {
      treat: 'battery', torso: 28,
      draw(F, p, f) {
        const o = '#8fd3e8', d = '#4c8fb5', pale = '#e6f8fd', x = 20 + p.hx, y = 14 + p.hy, by = p.by, glow = f % 10 < 5;
        for (const [fx, fy] of [p.footL, p.footR]) { F.part(box(fx - 1.2, fy - 5, 2.6, 4), d); F.part(box(fx - 3.2, fy - 1.6, 6.6, 3.2, 1.4), '#e2506a'); }
        if (p.lying) F.part(box(18, 27, 16, 10, 3), pale);
        else {
          F.part(box(13.4, by - 5, 13.2, 11, 3), pale);
          F.part(box(15.6, by - 2.6, 8.8, 5.6, 1), '#2a4568');
          for (let q = 0; q < 3; q++) F.dot(17 + q * 2.4, by + 1 - ((f >> 1) + q * 2) % 4, 1, 1 + ((f >> 1) + q * 2) % 4, ['#8dffd2', '#ffd34d', '#ff7a93'][q]);
          F.dot(15, by + 4, 2, 1, d); F.dot(23, by + 4, 2, 1, d);
        }
        F.dress('body');
        F.part(limb(x, y - 8, x + p.wag * .8, y - 11.5 + p.ear * 1.5, .7), d); F.part(ell(x + p.wag, y - 12 + p.ear * 1.5, 1.9, 1.9), glow ? '#ff5d6c' : '#ffb1b8');
        for (const s of [-1, 1]) F.part(box(x + (s < 0 ? -12.4 : 10), y - 3, 2.6, 6, 1), d);
        F.part(box(x - 10, y - 8, 20, 15.4, 4), o);
        F.part(box(x - 8, y - 5.6, 16, 10.8, 2.4), '#1d2b4a');
        F.stain(poly([x + 2, y - 5], [x + 5, y - 5], [x + 1, y + 1], [x - 2, y + 1]), '#2a3d63');
        eyes(F, x + p.look, y - 1, 4, p.eyes, '#8dffd2', '#e9fff7');
        mouth(F, x + p.look, y + 3, p.mouth === 'open' ? 'smile' : p.mouth, '#8dffd2');
        if (p.blush) blush(F, x + p.look, y + 2, 5);
        for (const [sh, hand, s] of [[p.shL, p.handL, -1], [p.shR, p.handR, 1]]) { F.part(limb(sh[0], sh[1], hand[0], hand[1], 1.3), d); F.part(ell(hand[0], hand[1], 2.5, 2.3), o); F.dot(hand[0] + (s < 0 ? -1 : 0), hand[1] - (hand[1] < sh[1] ? 2 : -1), 1, 1, K); }
      },
    },
  };

  // ── Poses ──────────────────────────────────────────────────
  // f counts frames within the pose. Anything left out stays as in REST.
  const wave = (f, n) => Math.sin(f / n * Math.PI * 2);
  const REST = (f) => {
    const b = f % 16 > 9 ? 1 : 0;                   // breathing
    return { hx: 0, hy: b, by: 28 + b * .5, look: 0, wag: Math.round(wave(f, 12) * 2) / 2, ear: 0, twitch: f % 40 < 3 ? .5 : 0,
      handL: [11.5, 30.5 + b * .5], handR: [28.5, 30.5 + b * .5], footL: [16, 36], footR: [24, 36], eyes: f % 38 < 2 ? 'shut' : 'open', mouth: 'flat', blush: false };
  };
  const step = (a) => Math.round(a * 2) / 2;
  const POSES = {
    idle: () => ({}),
    look: (f) => ({ look: [0, -2, -2, -2, -2, 0, 2, 2, 2, 2, 0][Math.min(10, f >> 1)] }),
    walk(f) {
      const q = wave(f, 8);
      return { look: 2, by: 28 - Math.abs(q) * .8, hy: -Math.round(Math.abs(q)), hx: .5, footL: [16 + step(q * 3), 36 - Math.max(0, step(wave(f + 2, 8) * 2))], footR: [24 - step(q * 3), 36 - Math.max(0, step(-wave(f + 2, 8) * 2))],
        handL: [12 - step(q * 2.5), 30], handR: [28 + step(q * 2.5), 30], wag: step(-q) };
    },
    wave: (f) => ({ handR: [31 + step(wave(f, 6) * 2.5), 15], eyes: 'happy', mouth: 'open', blush: true, hx: -1 }),
    pet: (f) => ({ eyes: 'happy', mouth: 'smile', blush: true, hx: step(wave(f, 8) * 1.4), hy: 1, ear: .35, wag: step(wave(f, 4) * 2) }),
    cheer: (f) => ({ handL: [9, 14 + (f >> 1) % 2], handR: [31, 14 + (f >> 1) % 2], eyes: 'happy', mouth: 'open', blush: true, footL: [15, 36], footR: [25, 36] }),
    dance(f) {
      const q = wave(f, 8), up = f % 8 < 4;
      return { hx: step(q * 2), hy: f % 4 < 2 ? 1 : -1, by: 28 + (f % 4 < 2 ? .5 : -.5), handL: up ? [9, 15] : [10, 28], handR: up ? [30, 28] : [31, 15], footL: [16 + (up ? -1 : 0), up ? 34.5 : 36], footR: [24 + (up ? 0 : 1), up ? 36 : 34.5],
        eyes: 'happy', mouth: 'open', blush: true, wag: step(q * 2) };
    },
    eat: (f) => ({ handL: [17, 25], handR: [23, 25], eyes: f < 8 ? 'wide' : 'happy', mouth: f < 8 ? 'open' : f % 4 < 2 ? 'chew' : 'flat', blush: f >= 8, hy: f >= 8 && f % 4 < 2 ? 1 : 0 }),
    sit: () => ({ by: 30.5, hy: 3, footL: [13.5, 36], footR: [26.5, 36], handL: [14, 34], handR: [26, 34] }),
    game: (f) => ({ by: 30.5, hy: 3, footL: [13.5, 36], footR: [26.5, 36], handL: [16 + (f % 6 < 3 ? .5 : 0), 31], handR: [24 - (f % 6 < 3 ? 0 : .5), 31], look: f % 24 < 12 ? 1 : 0, eyes: f % 50 < 40 ? 'wide' : 'happy', mouth: f % 24 < 6 ? 'open' : 'flat' }),
    think: (f) => ({ handR: [23.5, 24.5], look: -1, hx: -1, eyes: 'open', mouth: 'o', twitch: f % 8 < 4 ? .4 : 0 }),
    talk: (f) => ({ mouth: f % 4 < 2 ? 'open' : 'flat', handR: [29, 26 + (f % 8 < 4 ? 0 : 2)], hy: f % 8 < 4 ? 0 : 1 }),
    juggle: (f) => ({ handL: [11, 24 + (f % 6 < 3 ? 0 : 2)], handR: [29, 24 + (f % 6 < 3 ? 2 : 0)], eyes: 'wide', mouth: 'smile', hy: -1, look: f % 12 < 6 ? 1 : -1 }),
    yawn: (f) => ({ eyes: 'shut', mouth: f < 14 ? 'open' : 'flat', handR: f < 14 ? [25, 23] : [28.5, 30.5], hy: f < 14 ? -1 : 1, ear: .4 }),
    water: (f) => ({ handR: [30, 23], handL: [27, 25], look: 2, mouth: 'smile' }),
    worry: (f) => ({ eyes: 'wide', mouth: 'wavy', handL: [16, 25 + (f % 6 < 3 ? 0 : 1)], handR: [24, 25 + (f % 6 < 3 ? 1 : 0)], ear: .5, wag: 0, look: f % 24 < 12 ? -1 : 1 }),
    sad: (f) => ({ eyes: 'sad', mouth: 'sad', ear: 1, hy: 1, wag: 0, handL: [13.5, 31], handR: [26.5, 31], look: f % 50 < 25 ? 0 : -1 }),
    cry: (f) => ({ eyes: 'shut', mouth: 'open', ear: 1, hy: 1 + (f % 4 < 2 ? 0 : 1), wag: 0, handL: [14, 21], handR: [26, 21], by: 28.5 }),
    sleep: (f) => ({ lying: true, by: 31, hx: -5, hy: 12 + (f % 20 > 11 ? 1 : 0), eyes: 'shut', mouth: 'flat', ear: .7, twitch: 0, wag: 0, footL: [31, 36], footR: [35, 35.5], handL: [9, 35], handR: [20, 35.5] }),
    faint: () => ({ eyes: 'cross', mouth: 'wavy', ear: 1, wag: 0, handL: [8, 22], handR: [32, 22], footL: [14, 36], footR: [26, 36] }),
  };
  // How each mood stands when nothing else is going on.
  const STANCE = { happy: { mouth: 'smile', blush: true }, calm: {}, worried: POSES.worry, sad: POSES.sad, sleep: POSES.sleep, faint: POSES.faint };

  // ── Things to wear ─────────────────────────────────────────
  // Where they sit on each head: its centre row, half-width, crown, eyes and neck.
  const FIT = {
    fox: { y: 15, w: 10, top: -7, eye: 0, gap: 5, neck: 8.6 }, falcon: { y: 15, w: 9.4, top: -7, eye: 0, gap: 5, neck: 8.2 }, coin: { y: 18, w: 9.5, top: -10, eye: -1, gap: 4, neck: 9 },
    cat: { y: 15, w: 10, top: -7, eye: -1, gap: 5, neck: 8.2 }, camel: { y: 14, w: 8, top: -8, eye: -1, gap: 4, neck: 9.6 }, robot: { y: 14, w: 10, top: -7.6, eye: -1, gap: 4, neck: 8 },
  };
  // Each piece draws itself behind everything, on the body, or over the top.
  const lens = (F, a, fill, rim, shine) => {
    for (const s of [-1, 1]) { const x = a.x + a.look + s * a.gap, y = a.y + a.eye; if (fill) F.part(box(x - 3.6, y - 2.8, 7.2, 5.6, 1.6), fill); else F.part(both(ell(x + (s < 0 ? .5 : .5) - .5, y, 4.1, 3.8), (u, v) => !ell(x, y, 2.9, 2.7)(u, v)), rim, true); if (shine) F.dot(x - 2, y - 2, 2, 1, shine); }
    F.dot(a.x + a.look - 1, a.y + a.eye - 1, 2, 1, rim);
    for (const s of [-1, 1]) F.dot(a.x + a.look + (s < 0 ? -a.gap - 6 : a.gap + 4), a.y + a.eye - 1, 2, 1, rim);
  };
  const wrap = (F, a, one, two) => {
    const y = a.y + a.neck;
    F.part(box(a.x - 7, y - 1, 14, 3.6, 1.7), one); for (let i = -6; i < 7; i += 4) F.stain(box(a.x + i, y - 2, 1.8, 5), two);
    F.part(poly([a.x + 2, y + 1], [a.x + 7, y + 1], [a.x + 6.6 + a.wag, y + 10], [a.x + 2.4 + a.wag, y + 10]), one); F.stain((u, v) => u > a.x + 1 && u < a.x + 9 && v > y + 3 && Math.floor(v - y) % 4 < 2, two);
  };
  const WEAR = {
    beanie: { over(F, a) { const y = a.y + a.top; F.part((u, v) => ell(a.x, y + 3, a.w * .92, 8)(u, v) && v < y + 3, '#4a7fd6'); F.part(box(a.x - a.w * .94, y + 1.4, a.w * 1.88, 3, 1.3), '#ffd34d'); F.part(ell(a.x, y - 5.6, 2.4, 2.3), '#fff6e5'); } },
    phones: { over(F, a) { const y = a.y; F.part(both(ell(a.x, y - 1, a.w + 2.2, -a.top + 3.2), (u, v) => v < y - 1 && !ell(a.x, y - 1, a.w + .2, -a.top + .8)(u, v)), '#3a3358'); for (const s of [-1, 1]) F.part(box(a.x + s * (a.w + .6) - 2, y - 3, 4, 7, 1.6), '#ff5d8f'); } },
    glasses: { over(F, a) { lens(F, a, null, '#5a3a8a'); } },
    scarf: { over(F, a) { wrap(F, a, '#3fae68', '#fff6e5'); } },
    fanscarf: { over(F, a) { wrap(F, a, '#d8304a', '#fff6e5'); const y = a.y + a.neck; for (let i = 0; i < 3; i++) F.dot(a.x + 2.6 + a.wag + i * 1.6, y + 10, 1, 2, '#ffd34d'); } },
    pack: { behind(F, a) { F.part(box(8, a.by - 7, 24, 12.5, 3.4), '#e8833a'); F.part(box(9.4, a.by - 9.4, 21, 4, 1.8), '#b85a22'); }, body(F, a) { if (a.who === 'coin') return; for (const s of [-1, 1]) F.part(box(a.x + s * 4.6 - 1, a.by - 6, 2, 9.4), '#b85a22'); } },
    ghutra: { behind(F, a) { F.part(poly([a.x - a.w + 1, a.y - 4], [a.x + a.w - 1, a.y - 4], [a.x + a.w + 3.2, a.y + 12], [a.x - a.w - 3.2, a.y + 12]), '#fdf6ee'); }, over(F, a) {
      const y = a.y + a.top, chk = (u, v) => (Math.floor(u) + Math.floor(v)) % 3 === 0;
      const cloth = (test) => { F.part(test, '#fdf6ee'); F.stain((u, v) => test(u, v) && chk(u, v), '#e2506a'); };
      cloth((u, v) => ell(a.x, y + 4, a.w + .8, 8)(u, v) && v < y + 4.4);
      for (const s of [-1, 1]) cloth(poly([a.x + s * (a.w - 1.6), y + 3], [a.x + s * (a.w + 1.8), y + 3], [a.x + s * (a.w + 3.2), a.y + 11], [a.x + s * (a.w - .8), a.y + 10]));
      F.part(box(a.x - a.w * .82, y - 1.4, a.w * 1.64, 1.8, .8), '#33283f'); F.part(box(a.x - a.w * .9, y + 1, a.w * 1.8, 1.8, .8), '#33283f'); } },
    shades: { over(F, a) { lens(F, a, '#33283f', '#33283f', '#8fd3ff'); } },
    bisht: { body(F, a) {
      if (a.who === 'coin') { F.part((u, v) => ell(a.x, a.y, 12.6, 12.6)(u, v) && v > a.y + 3.4 && Math.abs(u - a.x) > (12 - (v - a.y)) * .3 + 1.5, '#3b2a4a'); F.stain((u, v) => ell(a.x, a.y, 12.6, 12.6)(u, v) && v > a.y + 3.4 && Math.abs(Math.abs(u - a.x) - (12 - (v - a.y)) * .3 - 2) < .8, '#ffcf4d'); return; }
      for (const s of [-1, 1]) { F.part(poly([20 + s * 1.6, a.by - 7], [20 + s * 7.6, a.by - 6], [20 + s * 9.4, a.by + 8], [20 + s * 3.2, a.by + 8]), '#3b2a4a'); F.stain(poly([20 + s * 1.4, a.by - 7], [20 + s * 3, a.by - 7], [20 + s * 4.6, a.by + 8], [20 + s * 3, a.by + 8]), '#ffcf4d'); } }, over(F, a) {
      if (a.who === 'coin') return;
      for (const [sh, hand] of [[a.p.shL, a.p.handL], [a.p.shR, a.p.handR]]) { const mx = sh[0] + (hand[0] - sh[0]) * .62, my = sh[1] + (hand[1] - sh[1]) * .62; F.part(limb(sh[0], sh[1], mx, my, 2.3, 2.7), '#3b2a4a'); F.stain(ell(mx, my, 1.4, 1.4), '#ffcf4d'); } } },
    crown: { over(F, a) { const y = a.y + a.top + 1.6, w = a.w * .74; F.part(poly([a.x - w, y + 1.6], [a.x - w - .8, y - 6.4], [a.x - w * .48, y - 2.6], [a.x, y - 8], [a.x + w * .48, y - 2.6], [a.x + w + .8, y - 6.4], [a.x + w, y + 1.6]), '#ffc93a'); F.dot(a.x - 1, y - 2, 2, 2, '#ff4d6a'); F.dot(a.x - w + 1, y - 1, 1, 1, '#6fd0ff'); F.dot(a.x + w - 2, y - 1, 1, 1, '#6fd0ff'); } },
    wizard: { over(F, a) { const y = a.y + a.top + 2.4; F.part(poly([a.x - a.w * .72, y], [a.x + a.w * .72, y], [a.x + 3 + a.wag, y - 12]), '#6a4bd0'); F.part(poly([a.x + 1 + a.wag, y - 10], [a.x + 5 + a.wag, y - 9], [a.x + 8 + a.wag, y - 6.6], [a.x + 3 + a.wag, y - 7]), '#6a4bd0'); F.part(box(a.x - a.w - 2.4, y - 1, a.w * 2 + 4.8, 2.8, 1.4), '#4f35a8'); F.stain(box(a.x - a.w * .7, y - 3, a.w * 1.4, 1.6), '#ffd34d'); F.dot(a.x - 2, y - 6, 2, 1, '#ffd34d'); F.dot(a.x + 2, y - 8, 1, 1, '#ffd34d'); } },
    space: { over(F, a) { const out = ell(a.x, a.y - .6, a.w + 3.4, -a.top + 4.8), inn = ell(a.x + a.look * .3, a.y, a.w - .2, -a.top + 1.2); F.part((u, v) => out(u, v) && !inn(u, v), '#e9eef8'); F.stain((u, v) => inn(u, v) && !ell(a.x, a.y, a.w - 1.4, -a.top)(u, v), '#8fb4e8'); F.dot(a.x - a.w + 2, a.y - 5, 1, 3, '#ffffff'); F.dot(a.x - a.w + 3, a.y - 6, 2, 1, '#ffffff'); for (const s of [-1, 1]) F.part(box(a.x + s * (a.w + 2.4) - 1.4, a.y - 2, 2.8, 5, 1), '#ff7a3d'); } },
    patch: { over(F, a) { const x = a.x + a.look - a.gap, y = a.y + a.eye; F.stain(limb(a.x - a.w, y - 4.6, a.x + a.w, y - 5.4, .7), K); F.stain(limb(x, y, x + 1, y - 5, .7), K); F.part(ell(x, y, 3.4, 3.2), '#2b1a33'); F.dot(x - 1, y - 1, 1, 1, '#6d5a78'); } },
    cape: { behind(F, a) { const w = a.wag; if (a.who === 'coin') { F.part(poly([10, a.y + 1], [30, a.y + 1], [35 + w, 37], [5 + w, 37]), '#e23a55'); return; } F.part(poly([14, a.by - 6], [26, a.by - 6], [33.5 + w, a.by + 8.6], [6.5 + w, a.by + 8.6]), '#e23a55'); F.stain((u, v) => v > a.by - 3 && (Math.floor(u - w * .5) % 6 === 0), '#a8203c'); }, over(F, a) { if (a.who === 'coin') return; const y = a.y + a.neck; F.part(box(a.x - 6, y - 1, 12, 2.4, 1), '#e23a55'); F.part(ell(a.x, y + 1, 1.8, 1.8), '#ffc93a'); } },
  };

  const sheets = new Map();
  // Something round can't lie down, so it sits.
  const settle = (who, p) => who === 'coin' && p.lying ? Object.assign(p, POSES.sit(), { lying: false, hx: 0, hy: 0, eyes: p.eyes, mouth: p.mouth }) : p;
  // The coin's arms are on its rim, so its hands go further out.
  const hands = (who, p) => { if (who !== 'coin') return [p.handL, p.handR]; const out = (h, s) => h[1] > 26 ? [20 + s * 14, h[1] - 6] : [20 + s * Math.max(Math.abs(h[0] - 20), h[1] < 20 ? 13 : 8), h[1]]; return [out(p.handL, -1), out(p.handR, 1)]; };
  // Where things can be held or worn in a pose given as an object, from the feet up.
  function joints(who, pose, f) {
    const p = settle(who, Object.assign(REST(f), pose)), fit = FIT[who] || FIT.fox, [l, r] = hands(who, p), at = ([x, y]) => ({ x: Math.round(x - 20), y: Math.round(y - 38) });
    return { L: at(l), R: at(r), head: at([20 + p.hx, (who === 'coin' ? 18 + p.hy + (p.by - 28) : fit.y + p.hy) + fit.top]), eyes: at([20 + p.hx + p.look, (who === 'coin' ? 18 + p.hy + (p.by - 28) : fit.y + p.hy) + fit.eye]) };
  }
  // One frame, as a 40×40 canvas with the feet on row 38. A pose is a name, or an object of its own.
  function draw(id, pose, f = 0, mood = 'calm', wear = null) {
    const who = CAST[id] ? id : 'fox';
    const base = REST(f), stance = STANCE[mood] || {}, set = (part) => typeof part === 'function' ? part(f) : part;
    const p = Object.assign(base, pose === 'idle' || pose === 'walk' || pose === 'look' || pose === 'sit' ? set(stance) : null, typeof pose === 'object' ? pose : set(POSES[pose] || POSES.idle));
    if (base.eyes === 'shut' && f % 38 < 2 && pose === 'idle' && mood !== 'sad') p.eyes = 'shut';
    settle(who, p);
    const key = `${wear ? Object.values(wear).join() : ''}${who}${JSON.stringify(p)}${who === 'coin' ? f % 28 : who === 'robot' ? f % 40 : ''}`;
    if (sheets.has(key)) return sheets.get(key);
    if (sheets.size > 500) sheets.clear();
    p.shL = [15.5 + p.hx * .3, p.by - 3]; p.shR = [24.5 + p.hx * .3, p.by - 3];
    if (p.lying) { p.shL = [14, 33]; p.shR = [21, 33]; }
    if (who === 'coin') { [p.handL, p.handR] = hands(who, p); }
    const F = figure(), fit = FIT[who], on = p.lying ? { head: (wear || {}).head, face: (wear || {}).face } : wear || {};
    const a = { x: 20 + p.hx, y: who === 'coin' ? 18 + p.hy + (p.by - 28) : fit.y + p.hy, by: p.by, look: p.look, wag: p.wag, eyes: p.eyes, w: fit.w, top: fit.top, eye: fit.eye, gap: fit.gap, neck: fit.neck, who, f, p };
    F.dress = (when) => { for (const slot of ['back', 'neck', 'head', 'face']) { const g = WEAR[on[slot]]; if (g && g[when]) g[when](F, a); } };
    F.dress('behind');
    CAST[who].draw(F, p, f);
    F.dress('over');
    const c = F.done();
    sheets.set(key, c);
    return c;
  }

  return { pose: (name, f) => POSES[name](f), joints, S, UP, H, GROUND, WEAR: Object.keys(WEAR), K, TEAR, draw, treat: (id) => (CAST[id] || CAST.fox).treat, CAST: Object.keys(CAST), POSES: Object.keys(POSES) };
})();
