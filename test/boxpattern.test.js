const test = require('node:test');
const assert = require('node:assert');
const { loadBox } = require('./helpers/box');

const FILES = ['core', 'plants', 'pattern', 'dxf', 'stl', 'box', 'hardware', 'boxpattern'];
const NAMES = ['boxDims', 'hwSpec', 'faceRanges', 'boxAutoLayout', 'buildBox', 'faces', 'cornerCrossings', 'normPlant',
  'boolOp', 'rectC', 'toC', 'ClipperLib', 'CS', 'frame', 'plantBox'];
const load = over => loadBox(over, FILES, NAMES);
const areaOf = (B, paths) => paths.reduce((s, p) => s + Math.abs(B.ClipperLib.Clipper.Area(p)), 0) / (B.CS * B.CS);

function built(over = {}, plants) {
  const B = load(over);
  B.P.plants = plants ? plants(B) : B.boxAutoLayout(2026);
  const G = B.buildBox();
  assert.ok(!G.error, G.error);
  return { B, G, F: B.faces(G), d: B.boxDims(B.P) };
}

test('nine faces with the right sizes', () => {
  const { F, d, B } = built();
  assert.strictEqual(F.length, 9);
  const f = id => F.find(x => x.id === id);
  for (const s of ['front', 'back']) {
    assert.deepStrictEqual([f(s + '-lid').w, f(s + '-lid').h], [d.Lf, B.P.lidH]);
    assert.deepStrictEqual([f(s + '-box').w, f(s + '-box').h], [d.Lf, d.H - B.P.lidH]);
  }
  for (const s of ['left', 'right']) assert.deepStrictEqual([f(s + '-box').w, f(s + '-box').h], [d.D, d.H - B.P.lidH]);
  assert.deepStrictEqual([f('top').w, f('top').h], [d.Lt, d.Dt]);
  assert.strictEqual(f('top').grain, 'h');
  assert.ok(F.filter(x => x.id !== 'top').every(x => x.grain === 'v'));
});

test('no cut-outs inside the hardware windows', () => {
  const { F, B } = built();
  let nWin = 0;
  for (const f of F) for (const [x0, y0, x1, y1] of f.windows) {
    nWin++;
    const hit = B.boolOp(f.holes.map(B.toC), B.rectC(x0, y0, x1, y1), B.ClipperLib.ClipType.ctIntersection);
    assert.strictEqual(areaOf(B, hit), 0, `${f.id} has cuts in a window`);
  }
  assert.strictEqual(nWin, 6, 'hinges x2 and latch, each split over lid and box faces');
});

test('a tree grows from the box up into the lid', () => {
  const { F } = built({}, B => [B.normPlant({ kind: 'tree', type: 'upright', x: B.boxDims(B.P).Lf / 2 - 30, h: 90, seed: 5 })]);
  const plain = built({}, () => []).F;
  const shoe = h => Math.abs(h.reduce((t, [x, y], i) => { const [u, v] = h[(i + 1) % h.length]; return t + x * v - u * y; }, 0)) / 2;
  const ar = (faces, id) => Math.round(faces.find(f => f.id === id).holes.reduce((t, h) => t + shoe(h), 0));
  assert.notStrictEqual(ar(F, 'front-lid'), ar(plain, 'front-lid'));
  assert.notStrictEqual(ar(F, 'front-box'), ar(plain, 'front-box'));
});

test('a fern at the strip start wraps around the corner', () => {
  const { G, B } = built({}, B => [B.normPlant({ kind: 'fern', type: 'lady', x: 0, h: 40, seed: 9 })]);
  const plain = built({}, () => []);
  const d = B.boxDims(B.P), W = d.W, hw = B.P.corner / 2;
  // cut-outs near both ends of the strip change; none crosses the corner strip
  const near = (g, lo, hi) => g.holes.filter(h => h.every(([x]) => x >= lo && x <= hi)).length;
  assert.notStrictEqual(near(G, hw, 40), near(plain.G, hw, 40));
  assert.notStrictEqual(near(G, W - 40, W - hw), near(plain.G, W - 40, W - hw));
  for (const h of G.holes) {
    const xs = h.map(p => p[0]), lo = Math.min(...xs), hi = Math.max(...xs);
    assert.ok(lo >= hw - 1e-6 && hi <= W - hw + 1e-6, `cut-out at ${lo}..${hi} crosses the closing corner`);
  }
});

test('the random layout is repeatable, fills the counts and keeps trees off corners', () => {
  const B = load({});
  const a = B.boxAutoLayout(2026), b = B.boxAutoLayout(2026);
  assert.deepStrictEqual(a, b);
  assert.strictEqual(a.length, B.P.trees + B.P.ferns + B.P.bushes);
  assert.deepStrictEqual(B.cornerCrossings(a), []);
  // trees stay out of the windows' x-ranges
  const s = B.hwSpec(B.P);
  for (const pl of a.filter(p => p.kind === 'tree')) {
    const bx = B.plantBox(pl);
    for (const [w0, , w1] of s.windows) assert.ok(bx.x1 <= w0 || bx.x0 >= w1, `tree at ${pl.x} overlaps a window ${w0}..${w1}`);
  }
});

test('the lid top has cells only, with a solid border', () => {
  const { G, B } = built();
  assert.ok(G.top.openPct > 0);
  const d = B.boxDims(B.P), bd = B.P.border;
  for (const h of G.top.holes) for (const [x, y] of h) {
    assert.ok(x >= bd - 1e-6 && x <= d.Lt - bd + 1e-6 && y >= bd - 1e-6 && y <= d.Dt - bd + 1e-6, `top cut-out in the border at ${x},${y}`);
  }
});

test('a box that is too small reports an error instead of building', () => {
  const B = load({ depth: 30 });
  B.P.plants = [];
  assert.match(B.buildBox().error, /depth/i);
});
