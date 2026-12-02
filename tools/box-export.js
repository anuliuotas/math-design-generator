#!/usr/bin/env node
// Export everything for one gift box from the command line.
// Usage: node tools/box-export.js [--project=file.json] [key=value ...] [--out=name]
//   e.g. node tools/box-export.js length=220 depth=150 height=95 lidH=18 ply=3.1 printer=fdm seed=7
// Writes: name-plywood.dxf/.svg, name-veneer.dxf/.svg (cut veneer), name-base.dxf (plain base veneer),
// name-face1-front-lid.dxf ... (one per face), name-hinge.stl, name-latch-hook.stl, name-latch-catch.stl,
// name-corner.stl, name-parts.stl (all printed parts for one box) and name.json (the project).
const fs = require('fs');
const loadBox = require('./load-box');

const overrides = {}; let out = null, project = null;
for (const arg of process.argv.slice(2)) {
  if (arg.startsWith('--out=')) { out = arg.slice(6); continue; }
  if (arg.startsWith('--project=')) { project = arg.slice(10); continue; }
  const m = arg.match(/^([A-Za-z]+)=(.*)$/);
  if (!m) { console.error(`Ignoring "${arg}" (expected key=value)`); continue; }
  overrides[m[1]] = isNaN(+m[2]) ? m[2] : +m[2];
}
const B = loadBox(overrides), P = B.P;
let name = 'box';
try {
  if (project) {
    const j = JSON.parse(fs.readFileSync(project, 'utf8'));
    if (j && j.app === 'veneer-lampshade') throw new Error('This is a lampshade project. Cut it with tools/export.js.');
    name = B.applyBoxProject(j) || name;
    const before = { ...P }; Object.assign(P, overrides);
    // printer=fdm without a clearance means the FDM clearance, not the project's
    if (overrides.printer && overrides.clearance === undefined) P.clearance = B.PRINT_CLEARANCE[P.printer] || P.clearance;
    B.rescalePlants(P.plants, before, P); // plants keep their place on their face if the size changes
  } else P.plants = B.boxAutoLayout(P.seed);
} catch (e) { console.error(e.message); process.exit(1); }
const G = B.buildBox();
if (G.error) { console.error(G.error); process.exit(1); }
B.setG(G);
out = out || (project ? project.replace(/\.json$/i, '') : `box-L${P.length}-D${P.depth}-H${P.height}-seed${P.seed}`);

const files = [];
const write = (suffix, data) => { fs.writeFileSync(out + suffix, data); files.push(out + suffix); };
try {
  write('-plywood.dxf', B.buildPlyDXF()); write('-plywood.svg', B.buildPlySVG());
  write('-veneer.dxf', B.buildVeneerDXF()); write('-veneer.svg', B.buildVeneerSVG());
  write('-base.dxf', B.buildBaseDXF());
} catch (e) { console.error(e.message); process.exit(1); }
for (const f of B.faceList()) write(`-face${f.i + 1}-${f.id}.dxf`, B.buildFaceDXF(f.i));
for (const k of ['hinge', 'latch-hook', 'latch-catch', 'corner', 'parts']) write(`-${k}.stl`, B.buildSTL(k));
write('.json', JSON.stringify(B.toBoxProject(name), null, 1) + '\n');

const d = B.boxDims(P), ply = B.plyLayout(), ven = B.veneerLayout();
console.log(`Wrote ${files.length} files: ${out}-plywood.dxf, ${out}-veneer.dxf, ${out}-base.dxf, 9 faces, 5 STL, ${out}.json`);
console.log(`Closed box ${(d.L + 2 * d.t2).toFixed(1)} x ${(d.D + 2 * d.t2).toFixed(1)} x ${(d.H + d.t2).toFixed(1)} mm with veneer; ` +
  `plywood ${ply.sheets.length} sheet(s), veneer ${ven.sheets.length} sheet(s) of ${P.sheetW} x ${P.sheetH} mm; ` +
  `${G.holes.length + G.top.holes.length} cut-outs, open area ${G.openPct.toFixed(0)}%, ${P.plants.length} plants; ` +
  `hinge stops at ${B.hingeStopAngle(P).toFixed(0)}°`);
for (const w of B.boxWarnings(G)) console.warn('Warning: ' + w);
