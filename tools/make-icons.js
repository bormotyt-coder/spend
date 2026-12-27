// Draws the Home Screen icons and launch screens from the pixels in logo.js.
// Usage: node tools/make-icons.js   (writes icon-*.png and launch/*.png)
const zlib = require('zlib'), fs = require('fs'), path = require('path');
const { COLOURS, MARK } = require('../logo.js');
const root = path.join(__dirname, '..');

function png(width, height, at) {                 // at(x, y) → '#rrggbb'
  const palette = new Map(), rows = [];
  for (let y = 0; y < height; y++) {
    const row = Buffer.alloc(width + 1);
    for (let x = 0; x < width; x++) { const c = at(x, y); if (!palette.has(c)) palette.set(c, palette.size); row[x + 1] = palette.get(c); }
    rows.push(row);
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(zlib.crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 3;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head),
    chunk('PLTE', Buffer.from([...palette.keys()].flatMap(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))))),
    chunk('IDAT', zlib.deflateSync(Buffer.concat(rows), { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
// The mark's colour at one of its pixels, or null.
function pixel(x, y, layers) {
  let c = null;
  for (const [cls, dx, dy, rows] of MARK) if (layers.includes(cls)) { const p = (rows[y - dy] || '')[x - dx]; if (p && p !== '.') c = COLOURS[p]; }
  return c;
}

// The icon: a lit round of wall behind the wallet, with a few sparkles.
const SPARKS = { 32: [[4, 7], [27, 5], [29, 12]], 36: [[5, 8], [30, 6], [32, 14]] };
function icon(size, cells) {
  const k = size / cells, edge = (cells - 26) / 2, mid = cells / 2;
  const cell = (x, y) => {
    const c = pixel(x - edge, y - edge, ['coin', 'body', 'awake']);
    if (c) return c;
    for (const [sx, sy] of SPARKS[cells]) { if (x === sx && y === sy) return '#ffffff'; if (Math.abs(x - sx) + Math.abs(y - sy) === 1) return '#8be4e2'; }
    const far = Math.hypot(x + .5 - mid, y + .5 - mid) / cells, weave = (x + y) % 2 ? .03 : -.03;
    return far + weave < .36 ? '#17808a' : far + weave < .52 ? '#106575' : '#0b4a5e';
  };
  fs.writeFileSync(path.join(root, `icon-${size}.png`), png(size, size, (x, y) => cell(Math.floor(x / k), Math.floor(y / k))));
}
icon(180, 36); icon(192, 32); icon(512, 32);

// Shown by the iPhone while the app loads: the wallet asleep, exactly where the
// opening animation starts. The size has to match the screen to the pixel.
const SCREENS = [[375, 667, 2], [375, 812, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [414, 896, 2], [414, 896, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3]];
for (const [w, h, d] of SCREENS) {
  const k = 5 * d, left = Math.round((w / 2 - 65) * d), top = Math.round((h * .42 - 65) * d);
  fs.writeFileSync(path.join(root, 'launch', `${w}x${h}@${d}.png`), png(w * d, h * d, (x, y) => pixel(Math.floor((x - left) / k), Math.floor((y - top) / k), ['body', 'asleep']) || '#0b3d4e'));
}
console.log(SCREENS.map(([w, h, d]) => `<link rel="apple-touch-startup-image" media="screen and (device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${d}) and (orientation: portrait)" href="launch/${w}x${h}@${d}.png">`).join('\n'));
