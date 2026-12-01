#!/usr/bin/env node
// Export the full lampshade cut file (SVG and DXF) from the command line.
// Usage: node tools/export.js [--project=file.json] [key=value ...] [--out=name]
//   e.g. node tools/export.js --project=my-shade.json
//        node tools/export.js diameter=401 thick=1.25 panels=3 seam=10 shape=mixed seed=2026
// With --project, the plants come from a project file saved by the page; key=value settings still
// apply on top. Without it, a random layout is made from seed, trees, ferns and the other defaults.
// Any key from the P defaults in index.html can be set. Strings stay strings, numbers become numbers.
// Also writes the project file that was cut (name.json), so it can be opened in the page, and with
// panels > 1 one DXF per panel (name-panel1of3.dxf, ...).
const fs = require('fs');
const loadGenerator = require('./load-generator');

const overrides = {}; let out = null, project = null;
for (const arg of process.argv.slice(2)) {
  if (arg.startsWith('--out=')) { out = arg.slice(6); continue; }
  if (arg.startsWith('--project=')) { project = arg.slice(10); continue; }
  const m = arg.match(/^([A-Za-z]+)=(.*)$/);
  if (!m) { console.error(`Ignoring "${arg}" (expected key=value)`); continue; }
  overrides[m[1]] = isNaN(+m[2]) ? m[2] : +m[2];
}
const gen = loadGenerator(overrides), P = gen.P;
let name = 'lampshade';
if (project) {
  const j = JSON.parse(fs.readFileSync(project, 'utf8'));
  if (j && j.app === 'veneer-box') { console.error('This is a box project. Use node tools/box-export.js.'); process.exit(1); }
  name = gen.applyProject(j) || name;
  // plant positions are in mm, so they follow the circumference if the diameter or thickness is overridden
  const circ = p => Math.PI * (p.diameter + p.thick), f = circ({ ...P, ...overrides }) / circ(P);
  for (const pl of P.plants) pl.x *= f;
  Object.assign(P, overrides);
} else P.plants = gen.autoLayout();
const G = gen.generate();
if (G.error) { console.error(G.error); process.exit(1); }
gen.setG(G);
out = out || (project ? project.replace(/\.json$/i, '') + `-D${P.diameter}-H${P.height}-${P.style}`
                     : `lampshade-D${P.diameter}-H${P.height}-${P.style}-seed${P.seed}`);

fs.writeFileSync(out + '.svg', gen.buildSVG());
fs.writeFileSync(out + '.dxf', gen.buildDXF());
fs.writeFileSync(out + '.json', JSON.stringify(gen.toProject(name), null, 1) + '\n');
// with several panels, also one DXF per panel (one laser job each)
const panelFiles = [];
if (P.panels > 1) for (let j = 0; j < P.panels; j++) {
  const f = `${out}-panel${j + 1}of${P.panels}.dxf`;
  fs.writeFileSync(f, gen.buildPanelDXF(j)); panelFiles.push(f);
}

const pw = G.W / P.panels + P.seam;
console.log(`Wrote ${out}.svg, ${out}.dxf and ${out}.json (project)`);
if (panelFiles.length) console.log(`Wrote ${panelFiles.join(', ')}`);
console.log(`Circumference ${G.W.toFixed(1)} mm, ${P.panels} panel(s) of ${pw.toFixed(1)} x ${G.H} mm, ` +
  `veneer length ${(P.panels * pw).toFixed(1)} mm, ${G.holes.length} cut paths, open area ${G.openPct.toFixed(0)}%, ${P.plants.length} plants`);
if (G.crossings.length) console.warn(`Warning: plant(s) ${G.crossings.map(i => i + 1).join(', ')} run into a joint strip.`);
