const test = require('node:test');
const assert = require('node:assert');
const { loadLib, readDefaults } = require('../tools/load-lib');

// a box-like strip: 300 wide, 90 tall, strips at 0/100/170/300, lid line at y=18
const FRAME = `function frame(){const H=P.height, y0=P.border, y1=H-P.border;
  return {W:P.W,H,y0,y1,innerH:y1-y0,treeBase:y1+P.border*0.5,fernBase:y1+Math.min(P.border*0.3,3)};}`;
function setup(over = {}) {
  const P = Object.assign(readDefaults('src/lampshade.html', 'P'),
    { W: 300, height: 90, border: 6, twig: 2, trunk: 6, near: 9, bg: 14, web: 2.5, round: 1 }, over);
  const lib = loadLib(['core', 'plants', 'pattern', 'dxf'], P, ['buildPattern', 'normPlant', 'boolOp', 'rectC', 'ClipperLib', 'CS'], FRAME);
  const layout = { W: 300, H: 90, y0: 6, y1: 84, xs: [0, 100, 170, 300], seam: 3, ys: [18], ysw: 5, solid: [],
    plants: [lib.normPlant({ kind: 'tree', x: 50, h: 80, seed: 3 })] };
  return { P, lib, layout };
}
const bounds = (lib, h) => lib.ClipperLib.Clipper.GetBounds([h]);
const mm = (lib, v) => v / lib.CS;

test('horizontal strip is solid, with cut paths above and below it', () => {
  const { lib, layout } = setup();
  const g = lib.buildPattern(layout);
  assert.ok(!g.error, g.error);
  let above = 0, below = 0;
  for (const h of g.holesC) {
    const b = bounds(lib, h), t = mm(lib, b.top), bo = mm(lib, b.bottom), l = mm(lib, b.left);
    assert.ok(bo <= 15.5 + 1e-6 || t >= 20.5 - 1e-6, `hole crosses the lid band: ${t}..${bo}`);
    if (l < 100) { if (bo <= 15.5) above++; else below++; }
  }
  assert.ok(above > 0 && below > 0, `above ${above}, below ${below}`);
});

test('a tree crossing the lid line is cut on both sides of it', () => {
  const { lib, layout } = setup();
  const lone = lib.buildPattern({ ...layout, plants: [] });
  const g = lib.buildPattern(layout);
  // with the tree, the area of cut-outs above the band in its stretch changes
  const areaAbove = gg => gg.holesC.filter(h => mm(lib, bounds(lib, h).bottom) <= 15.5 && mm(lib, bounds(lib, h).left) < 100)
    .reduce((s, h) => s + Math.abs(lib.ClipperLib.Clipper.Area(h)), 0);
  assert.notStrictEqual(areaAbove(g), areaAbove(lone));
});

test('solid windows stay solid', () => {
  const { lib, layout } = setup();
  const g = lib.buildPattern({ ...layout, solid: [[40, 30, 60, 50]] });
  const hit = lib.boolOp(g.holesC, lib.rectC(40, 30, 60, 50), lib.ClipperLib.ClipType.ctIntersection);
  const a = hit.reduce((s, p) => s + Math.abs(lib.ClipperLib.Clipper.Area(p)), 0);
  assert.strictEqual(a, 0);
});

test('uneven vertical strips stay solid', () => {
  const { lib, layout } = setup();
  const g = lib.buildPattern(layout);
  for (const h of g.holesC) {
    const b = bounds(lib, h), l = mm(lib, b.left), r = mm(lib, b.right);
    for (const x of [100, 170]) assert.ok(r <= x - 1.5 + 1e-6 || l >= x + 1.5 - 1e-6, `hole crosses strip at ${x}`);
  }
});

test('periodic pattern with horizontal strips is an error', () => {
  const { lib, layout } = setup();
  const g = lib.buildPattern({ ...layout, seam: 0, ys: [18] });
  assert.ok(g.error);
});
