// The minor findings of the first review, each pinned by a test.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const loadBox = require('../tools/load-box');

test('the length limit is the one the hardware needs, and the message names it', () => {
  const B = loadBox();
  const min = B.minBoxLength(B.P);
  assert.ok(min > 85 && min < 100, `minimum ${min}`);
  assert.strictEqual(B.boxDims({ ...B.P, length: min }).error, '');
  assert.strictEqual(B.hwSpec({ ...B.P, length: min }).error, '');
  const msg = B.boxDims({ ...B.P, length: min - 1 }).error;
  assert.match(msg, new RegExp(`at least ${min} mm`));
});

test('the box CLI sends a lampshade project to tools/export.js', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'box-'));
  const f = path.join(dir, 'shade.json');
  fs.writeFileSync(f, JSON.stringify({ app: 'veneer-lampshade', version: 1, settings: {}, plants: [] }));
  let err = '';
  try { execFileSync(process.execPath, [path.join(__dirname, '../tools/box-export.js'), '--project=' + f], { cwd: dir, stdio: 'pipe' }); }
  catch (e) { err = String(e.stderr); }
  assert.match(err, /tools\/export\.js/);
});

test('plants keep their place on their own face when the box changes size', () => {
  const B = loadBox();
  const f0 = B.faceRanges(B.P);
  const onRight = { x: (f0[1].x0 + f0[1].x1) / 2 }, onFront = { x: f0[0].x0 + 0.3 * (f0[0].x1 - f0[0].x0) };
  const next = { ...B.P, length: B.P.length + 60 };
  B.rescalePlants([onRight, onFront], B.P, next);
  const f1 = B.faceRanges(next);
  assert.ok(Math.abs(onRight.x - (f1[1].x0 + f1[1].x1) / 2) < 0.06, `right-side plant at ${onRight.x}`);
  assert.ok(Math.abs(onFront.x - (f1[0].x0 + 0.3 * (f1[0].x1 - f1[0].x0))) < 0.06, `front plant at ${onFront.x}`);
});

test('a plant over a hinge or latch window is warned about', () => {
  const B = loadBox();
  const w = B.hwSpec(B.P).windows[2]; // the latch
  B.P.plants = [B.normPlant({ kind: 'tree', type: 'upright', x: (w[0] + w[2]) / 2, h: B.P.height - 2 * B.P.border, seed: 3 })];
  const G = B.buildBox(); B.setG(G);
  assert.deepStrictEqual(B.windowCrossings(B.P.plants), [0]);
  assert.ok(B.boxWarnings(G).some(s => /hinge or latch/i.test(s)), B.boxWarnings(G).join(' | '));
});

test('hinge knuckles clear the plywood by the print clearance and still stop at 100-110°', () => {
  for (const printer of ['sla', 'fdm']) {
    const B = loadBox({ printer }), s = B.hwSpec(B.P);
    assert.ok(s.axisA - s.R >= s.c - 1e-9, `${printer}: knuckle gap ${s.axisA - s.R}`);
    const a = B.hingeStopAngle(B.P);
    assert.ok(a >= 100 && a <= 110, `${printer}: stop at ${a}`);
    for (const m of [B.hingeMesh(B.P).a, B.hingeMesh(B.P).b]) assert.ok(B.meshStats(m).closed);
  }
});

test('thick veneer keeps cut-outs off the side veneer edges', () => {
  // plants cut through (glow style) and a narrow corner strip: nothing but the edge band keeps them off
  const B = loadBox({ veneer: 1.0, corner: 1, style: 'glow' });
  const fr = B.faceRanges(B.P);
  B.P.plants = [fr[1].x0, fr[2].x1].map((x, i) => B.normPlant({ kind: 'bush', type: 'shrub', x, h: 40, seed: 5 + i }));
  const G = B.buildBox(); B.setG(G);
  const t2 = B.boxDims(B.P).t2;
  for (const f of B.faces(G).filter(f => /^(front|back)-/.test(f.id)))
    for (const h of f.holes) for (const [x] of h)
      assert.ok(x >= t2 - 1e-6 && x <= f.w - t2 + 1e-6, `${f.id}: cut-out at x ${x.toFixed(2)} (edge band ${t2})`);
});

test('project settings out of range are clamped', () => {
  const B = loadBox();
  B.applyBoxProject({ app: 'veneer-box', version: 1, settings: { length: 5, height: 1e6, ply: -3, kerf: 9, web: 0 }, plants: [] });
  const L = B.BOX_LIMITS;
  for (const k of ['length', 'height', 'ply', 'kerf', 'web']) {
    assert.ok(B.P[k] >= L[k][0] && B.P[k] <= L[k][1], `${k} = ${B.P[k]}`);
  }
});
