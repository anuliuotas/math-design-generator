#!/usr/bin/env node
// Regression check: the lampshade must cut exactly as it did when the golden file was written.
// Usage: node tools/check-lampshade.js         compare against test/golden/lampshade.json
//        node tools/check-lampshade.js --update rewrite the golden file (only on purpose!)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const loadGenerator = require('./load-generator');

const CASES = {
  default: {},
  panels3: { panels: 3, seam: 10 },
  glowlace: { style: 'glowlace', panels: 2 },
  glow: { style: 'glow' },
  periodic: { seam: 0, panels: 1 },
  small: { diameter: 300, thick: 0, trees: 5, ferns: 4, bushes: 3, seed: 77 },
};
const sha = s => crypto.createHash('sha256').update(s).digest('hex');

function hashes(overrides) {
  const gen = loadGenerator(overrides);
  gen.P.plants = gen.autoLayout();
  const G = gen.generate();
  if (G.error) throw new Error(G.error);
  gen.setG(G);
  const out = { svg: sha(gen.buildSVG()), dxf: sha(gen.buildDXF()), project: sha(JSON.stringify(gen.toProject('x'))) };
  for (let j = 0; j < gen.P.panels && gen.P.panels > 1; j++) out['panel' + j] = sha(gen.buildPanelDXF(j));
  return out;
}

const file = path.join(__dirname, '..', 'test', 'golden', 'lampshade.json');
const now = {};
for (const [name, o] of Object.entries(CASES)) now[name] = hashes(o);
if (process.argv.includes('--update')) {
  fs.writeFileSync(file, JSON.stringify(now, null, 1) + '\n');
  console.log(`Wrote ${Object.keys(now).length} cases to ${path.relative(process.cwd(), file)}`);
  process.exit(0);
}
const gold = JSON.parse(fs.readFileSync(file, 'utf8'));
let bad = 0;
for (const name of Object.keys(CASES)) {
  for (const k of new Set([...Object.keys(gold[name] || {}), ...Object.keys(now[name])])) {
    if ((gold[name] || {})[k] !== now[name][k]) { console.error(`MISMATCH ${name}.${k}`); bad++; }
  }
}
if (bad) { console.error(`${bad} output(s) differ from the golden file`); process.exit(1); }
console.log(`${Object.keys(CASES).length} cases OK`);
