#!/usr/bin/env node
// Test pieces for the gift box, to calibrate before cutting and printing the real thing.
// Usage: node tools/box-coupon.js [ply=3] [kerf=0.1] [printer=sla] [clearance=0.2] [finger=10] [--out=name]
// Writes name.dxf/.svg (one 120 x 80 mm sheet) and name.stl:
//  - three finger-joint pairs cut at kerf -0.05, kerf and kerf +0.05 (scored with the kerf they use):
//    pick the pair that pushes together firmly by hand;
//  - a slot strip with five hinge-tab slots at clearance -0.1, 0, +0.1, +0.2, +0.3 (scored 1-5):
//    pick the slot the printed tab fits;
//  - a veneer piece with a window, to check how cleanly windows cut;
//  - STL: three hinges at clearance -0.1, the set clearance and +0.1, marked with 1, 2 and 3 dots:
//    use the loosest one that does not wobble, and set that clearance.
const fs = require('fs');
const loadBox = require('./load-box');

const overrides = {}; let out = 'box-test-pieces';
for (const arg of process.argv.slice(2)) {
  if (arg.startsWith('--out=')) { out = arg.slice(6); continue; }
  const m = arg.match(/^([A-Za-z]+)=(.*)$/); if (m) overrides[m[1]] = isNaN(+m[2]) ? m[2] : +m[2];
}
const B = loadBox(overrides), P = B.P, ply = P.ply, polys = [], lines = [];
const rectPts = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const fmt = v => (Math.round(v * 100) / 100).toString().replace(/^0\./, '.');

// finger-joint pairs: piece A owns the even segments of its top edge, piece B the odd ones
const PW = 35, PH = 25, segs = B.fingerSegments(PW, P.finger);
function jointPiece(x, y, own, kerf, label) {
  // outline with notches, walking along the top edge
  const part = { outline: [], holes: [] }, pts = [];
  for (let i = 0; i < segs.length - 1; i++) {
    const n = i % 2 !== own, y0 = n ? ply : 0;
    pts.push([segs[i], y0], [segs[i + 1], y0]);
  }
  pts.push([PW, PH], [0, PH]);
  part.outline = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
  const k = B.kerfed(part, Math.max(0, kerf));
  polys.push({ pts: k.outline.map(([px, py]) => [x + px, y + py]) });
  lines.push(...B.scoreDigits(label, x + PW / 2, y + PH / 2 - 2, 4));
}
[-0.05, 0, 0.05].forEach((dk, j) => {
  const k = Math.max(0, P.kerf + dk), x = 3 + j * (PW + 3);
  jointPiece(x, 3, 0, k, fmt(k));
  jointPiece(x, 3 + PH + 3, 1, k, fmt(k));
});

// slot strip: hinge-tab slots at five clearances
const s = B.hwSpec(P), SY = 3 + 2 * (PH + 3);
polys.push({ pts: rectPts(3, SY, 60, 20) });
[-0.1, 0, 0.1, 0.2, 0.3].forEach((dc, i) => {
  const c = Math.max(0, P.clearance + dc), cx = 3 + 7 + i * 11.5, w = s.tabW + 2 * c, h = s.tabH + 2 * c;
  polys.push({ pts: rectPts(cx - w / 2, SY + 4, w, h) });
  lines.push(...B.scoreDigits(String(i + 1), cx, SY + 12, 4));
});
// veneer window test
polys.push({ pts: rectPts(66, SY, 40, 20) }, { pts: rectPts(66 + 11.5, SY + 5, 17, 10) });

const width = 120, height = 80;
const f = n => +n.toFixed(3);
const cut = polys.map(p => 'M' + p.pts.map(q => f(q[0]) + ' ' + f(q[1])).join('L') + 'Z').join('');
const score = lines.map(({ a, b }) => `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`).join('');
fs.writeFileSync(out + '.svg', `<?xml version="1.0" encoding="UTF-8"?>
<!-- Gift box test pieces, ${width} x ${height} mm: finger joints (plywood ${ply} mm), tab slots, veneer window. Red = cut, blue = score. Units: mm. -->
<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">
<g fill="none" stroke="#ff0000" stroke-width="0.1"><path d="${cut}"/></g>
<g fill="none" stroke="#0000ff" stroke-width="0.1"><path d="${score}"/></g>
</svg>
`);
fs.writeFileSync(out + '.dxf', B.writeDXF({ width, height, polys, lines }));

// three hinges at clearance -0.1 / set / +0.1, marked with 1, 2, 3 dots on the box leaf
const { loadLib } = require('./load-lib');
const S = loadLib(['stl'], {}, ['extrude']);
// a prism along x over a ring given in (y, z): extrude along z, then rotate the axes (z, x, y) -> (x, y, z)
const extrudeX = (ring, x0, x1) => S.extrude(ring, x0, x1).map(t => t.map(([a, b, c]) => [c, a, b]));
const all = [];
let x = 0;
[-0.1, 0, 0.1].forEach((dc, i) => {
  const L = loadBox({ ...overrides, clearance: Math.max(0.05, P.clearance + dc) });
  const h = L.hingeMesh(L.P), hs = L.hwSpec(L.P), mesh = [...h.a, ...h.b];
  for (let k = 0; k <= i; k++) {
    const ring = [], r = 0.8, zc = hs.hingeLen / 2 - 4 + k * 4, yc = -(hs.leafH - 2.5);
    for (let q = 0; q < 16; q++) { const a = q / 16 * 2 * Math.PI; ring.push([yc + r * Math.cos(a), zc + r * Math.sin(a)]); }
    mesh.push(...extrudeX(ring, hs.leafT - 0.01, hs.leafT + 0.5));
  }
  const b = L.meshStats(mesh).bounds;
  for (const t of mesh) all.push(t.map(([px, py, pz]) => [px - b.min[0] + x, py - b.min[1], pz - b.min[2]]));
  x += b.max[0] - b.min[0] + 6;
});
fs.writeFileSync(out + '.stl', B.stlBinary(all, 'gift box test hinges'));
console.log(`Wrote ${out}.dxf, ${out}.svg (${width} x ${height} mm) and ${out}.stl (3 test hinges at clearance ` +
  `${[-0.1, 0, 0.1].map(d => Math.max(0.05, P.clearance + d).toFixed(2)).join(' / ')} mm, marked 1-3 dots)`);
