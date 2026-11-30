#!/usr/bin/env node
// 100 x 150 mm laser test coupon: a small whole-tree pattern sample on top (real feature sizes),
// and calibration tests below: bridge ladder 1.0-4.0 mm in both grain directions,
// a 10 mm kerf square, small holes 1-4 mm, and a scored grain arrow.
// Usage: node tools/coupon.js [seed=11] [web=3] [twig=2.5] ... [--out=name]
const fs = require('fs');
const loadGenerator = require('./load-generator');
const writeDXF = require('./dxf');

const overrides = {}; let out = 'lampshade-test-coupon-100x150mm';
for (const arg of process.argv.slice(2)) {
  if (arg.startsWith('--out=')) { out = arg.slice(6); continue; }
  const m = arg.match(/^([A-Za-z]+)=(.*)$/); if (m) overrides[m[1]] = isNaN(+m[2]) ? m[2] : +m[2];
}
const gen = loadGenerator(Object.assign({
  diameter: 100 / Math.PI, thick: 0, height: 100, border: 4, panels: 1, seam: 4, style: 'silhouette', shape: 'mixed',
  trees: 1, iter: 5, angle: 26, trunk: 6, twig: 2.5, ferns: 1, bushes: 0, fernH: 30, fronds: 4, fernDetail: 1,
  fernStem: 2.8, near: 18, bg: 18, web: 3, round: 1.2, seed: 11,
}, overrides));
const G = gen.generate(); if (G.error) { console.error(G.error); process.exit(1); }

const polys = [], circles = [], lines = [];
for (const p of G.holesC) polys.push({ pts: gen.fromC(p) });
const rectP = (x, y, w, h) => ({ pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] });
const widths = [1.0, 1.5, 2.0, 2.5, 3.0, 4.0], cx = j => 12.5 + 15 * j, Y = 50;
// 7-segment digits, scored
const SEG = { a: [[0,0],[1,0]], b: [[1,0],[1,1]], c: [[1,1],[1,2]], d: [[0,2],[1,2]], e: [[0,1],[0,2]], f: [[0,0],[0,1]], g: [[0,1],[1,1]] };
const DIG = { 0:'abcdef', 1:'bc', 2:'abged', 3:'abgcd', 4:'fgbc', 5:'afgcd', 6:'afgedc', 7:'abc', 8:'abcdefg', 9:'abcdfg' };
function label(txt, x, y, hgt) {
  const s = hgt / 2, dw = s, gp = s * 0.6, dot = s * 0.5; let w = 0;
  for (const ch of txt) w += ch === '.' ? dot : dw + gp; w -= gp;
  let px = x - w / 2;
  for (const ch of txt) {
    if (ch === '.') { lines.push({ a: [px + dot * 0.1, y + hgt], b: [px + dot * 0.4, y + hgt] }); px += dot; continue; }
    for (const sg of DIG[ch]) { const [[a, b], [c, d]] = SEG[sg]; lines.push({ a: [px + a * dw, y + b * s], b: [px + c * dw, y + d * s] }); }
    px += dw + gp;
  }
}
widths.forEach((w, j) => {
  const x = cx(j);
  label(w.toFixed(1), x, Y + 51.5, 3);
  polys.push(rectP(x - w / 2 - 4, Y + 56, 4, 12), rectP(x + w / 2, Y + 56, 4, 12)); // bridge along a vertical grain
  polys.push(rectP(x - 5, Y + 70, 10, 4), rectP(x - 5, Y + 74 + w, 10, 4));        // bridge across a vertical grain
});
polys.push(rectP(5, Y + 86, 10, 10));                                                 // kerf square
[1, 1.5, 2, 2.5, 3, 4].forEach((d, i) => circles.push({ x: 24 + i * 9, y: Y + 91, r: d / 2 }));
for (const [a, b] of [[[88,Y+87],[88,Y+96]], [[86,Y+89],[88,Y+87]], [[88,Y+87],[90,Y+89]], [[86,Y+94],[88,Y+96]], [[88,Y+96],[90,Y+94]]])
  lines.push({ a, b });                                                               // grain arrow
polys.push(rectP(0, 0, 100, 150));

const f = n => +n.toFixed(3);
const cut = polys.map(p => 'M' + p.pts.map(q => f(q[0]) + ' ' + f(q[1])).join('L') + 'Z').join('') +
  circles.map(({ x, y, r }) => `M${f(x - r)} ${f(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`).join('');
const score = lines.map(({ a, b }) => `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`).join('');
fs.writeFileSync(out + '.svg', `<?xml version="1.0" encoding="UTF-8"?>
<!-- Lampshade test coupon, 100 x 150 mm. Red = cut, blue = score. Units: mm. -->
<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="150mm" viewBox="0 0 100 150">
<g fill="none" stroke="#ff0000" stroke-width="0.1"><path d="${cut}"/></g>
<g fill="none" stroke="#0000ff" stroke-width="0.1"><path d="${score}"/></g>
</svg>
`);
fs.writeFileSync(out + '.dxf', writeDXF({ width: 100, height: 150, polys, circles, lines }));
console.log(`Wrote ${out}.svg and ${out}.dxf`);
