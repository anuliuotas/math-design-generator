const test = require('node:test');
const assert = require('node:assert');
const { loadBox } = require('./helpers/box');

const FILES = ['core', 'plants', 'pattern', 'dxf', 'stl', 'box', 'hardware'];
const NAMES = ['BOX_DEFAULTS', 'boxDims', 'carcassParts', 'hwSpec', 'hardwareTabs', 'hingeMesh', 'hingeStopAngle',
  'latchHookMesh', 'latchCatchMesh', 'cornerMesh', 'meshStats', 'faceRanges'];
const load = over => loadBox(over, FILES, NAMES);
const CASES = [];
for (const printer of ['sla', 'fdm']) for (const ply of [2.7, 3.3]) CASES.push({ printer, ply, clearance: printer === 'sla' ? 0.2 : 0.35 });

for (const c of CASES) {
  const tag = `${c.printer}, ply ${c.ply}`;
  test(`all printed parts are closed meshes (${tag})`, () => {
    const B = load(c), h = B.hingeMesh(B.P);
    for (const [name, m] of [['hinge a', h.a], ['hinge b', h.b], ['hook', B.latchHookMesh(B.P)], ['catch', B.latchCatchMesh(B.P)], ['corner', B.cornerMesh(B.P)]]) {
      const st = B.meshStats(m);
      assert.ok(st.closed, `${name} is not closed`);
      assert.ok(st.volume > 0, `${name} has volume ${st.volume}`);
    }
  });

  test(`hinge bodies keep the print clearance (${tag})`, () => {
    const B = load(c), s = B.hwSpec(B.P);
    assert.ok(s.bore - s.rp >= s.c - 1e-9, `radial gap ${s.bore - s.rp}`);
    // knuckle ranges along the axis: a owns even, b odd; neighbours are at least c apart
    const k = s.knuckles;
    for (let i = 0; i < k.length - 1; i++) assert.ok(k[i + 1][0] - k[i][1] >= s.c - 1e-9, `axial gap ${k[i + 1][0] - k[i][1]}`);
    // and the meshes agree: no vertex of b lies inside the pin radius + c
    const h = B.hingeMesh(B.P);
    for (const tri of h.b) for (const [x, y] of tri) {
      const r = Math.hypot(x - s.axisA, y);
      assert.ok(r >= s.rp + s.c - 1e-6, `b vertex at radius ${r}`);
    }
  });

  test(`hinge stops between 100 and 110 degrees (${tag})`, () => {
    const B = load(c), a = B.hingeStopAngle(B.P);
    assert.ok(a >= 100 && a <= 110, `stop at ${a}`);
  });

  test(`tabs fit their slots (${tag})`, () => {
    const B = load(c), s = B.hwSpec(B.P), parts = B.carcassParts(B.P);
    const tabs = B.hardwareTabs(B.P);
    assert.ok(tabs.length >= 8);
    for (const t of tabs) {
      const part = parts.find(p => p.id === t.part);
      const want = [t.rect[0] - s.c, t.rect[1] - s.c, t.rect[2] + s.c, t.rect[3] + s.c];
      const found = part.holes.some(h => {
        const xs = h.map(p => p[0]), ys = h.map(p => p[1]);
        const got = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
        return got.every((v, i) => Math.abs(v - want[i]) <= 0.01);
      });
      assert.ok(found, `${t.part} has no slot at ${want.map(v => v.toFixed(2))}`);
      assert.strictEqual(t.depth, B.boxDims(B.P).ply);
    }
    // the tabs on the meshes reach exactly ply behind the plate
    const h = B.hingeMesh(B.P);
    let minA = 0; for (const tri of h.a) for (const [x] of tri) minA = Math.min(minA, x);
    assert.ok(Math.abs(minA + B.boxDims(B.P).ply) < 1e-6, `hinge tab depth ${-minA}`);
  });

  test(`windows stay clear of the corners (${tag})`, () => {
    const B = load(c), s = B.hwSpec(B.P), faces = B.faceRanges(B.P);
    for (const [x0, , x1] of s.windows) {
      const f = faces.find(f => x0 >= f.x0 && x1 <= f.x1);
      assert.ok(f, `window ${x0}..${x1} is not inside one face`);
      assert.ok(x0 - f.x0 >= B.P.corner / 2 + 2 && f.x1 - x1 >= B.P.corner / 2 + 2, `window too close to a corner on ${f.id}`);
    }
  });
}

test('a box too short for two hinges is refused', () => {
  const B = load({});
  const msg = B.boxDims({ ...B.P, length: 80 }).error || B.hwSpec({ ...B.P, length: 80 }).error;
  assert.match(msg || '', /length/i);
});
