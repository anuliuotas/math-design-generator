#!/usr/bin/env node
// Test pieces for the gift box (see lib/boxcoupon.js for what is on them).
// Usage: node tools/box-coupon.js [ply=3] [kerf=0.1] [printer=sla] [clearance=0.2] [finger=10] [--out=name]
// Writes name.dxf/.svg (one 120 x 80 mm sheet) and name.stl (three test hinges).
const fs = require('fs');
const loadBox = require('./load-box');

const overrides = {}; let out = 'box-test-pieces';
for (const arg of process.argv.slice(2)) {
  if (arg.startsWith('--out=')) { out = arg.slice(6); continue; }
  const m = arg.match(/^([A-Za-z]+)=(.*)$/); if (m) overrides[m[1]] = isNaN(+m[2]) ? m[2] : +m[2];
}
const B = loadBox(overrides);
const c = B.buildCoupon(B.P);
fs.writeFileSync(out + '.svg', c.svg);
fs.writeFileSync(out + '.dxf', c.dxf);
fs.writeFileSync(out + '.stl', c.stl);
console.log(`Wrote ${out}.dxf, ${out}.svg (${c.width} x ${c.height} mm) and ${out}.stl ` +
  `(3 test hinges at clearance ${c.clearances.map(v => v.toFixed(2)).join(' / ')} mm, marked with 1-3 dots)`);
