const test = require('node:test');
const assert = require('node:assert');
const { loadLib } = require('../tools/load-lib');

const S = loadLib(['stl'], {}, ['extrude', 'extrudeWithHoles', 'cylinder', 'tube', 'transform', 'rotX', 'rotY', 'rotZ',
  'translate', 'mul', 'merge', 'meshStats', 'stlBinary', 'triangulate']);
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b}`);

test('extruded rectangle is a closed 10x20x5 box', () => {
  const m = S.extrude([[0, 0], [10, 0], [10, 20], [0, 20]], 0, 5);
  const st = S.meshStats(m);
  assert.ok(st.closed);
  near(st.volume, 1000, 1e-6);
  assert.deepStrictEqual(st.bounds.max, [10, 20, 5]);
});

test('concave L extrude in clockwise winding is closed with area x height volume', () => {
  const L = [[0, 0], [0, 10], [4, 10], [4, 4], [10, 4], [10, 0]]; // clockwise
  const st = S.meshStats(S.extrude(L, 1, 4));
  assert.ok(st.closed);
  near(st.volume, (10 * 4 + 4 * 6) * 3, 1e-6);
});

test('cylinder volume is within 0.5% of pi r^2 h', () => {
  const st = S.meshStats(S.cylinder(5, 0, 10));
  assert.ok(st.closed);
  near(st.volume, Math.PI * 250, Math.PI * 250 * 0.005);
});

test('tube and plate with a hole are closed', () => {
  const t = S.meshStats(S.tube(2, 4, 0, 3));
  assert.ok(t.closed); near(t.volume, Math.PI * 12 * 3, Math.PI * 36 * 0.01);
  const hole = []; for (let i = 0; i < 24; i++) { const a = -i / 24 * 2 * Math.PI; hole.push([5 + 2 * Math.cos(a), 5 + 2 * Math.sin(a)]); }
  const p = S.meshStats(S.extrudeWithHoles([[0, 0], [10, 0], [10, 10], [0, 10]], [hole], 0, 2));
  assert.ok(p.closed);
  assert.ok(p.volume < 200 && p.volume > 200 - Math.PI * 4 * 2 - 1);
});

test('binary STL has 84 + 50 n bytes and the count at offset 80', () => {
  const m = S.cylinder(3, 0, 4, 16), b = S.stlBinary(m, 'test');
  assert.strictEqual(b.length, 84 + 50 * m.length);
  assert.strictEqual(new DataView(b.buffer, b.byteOffset).getUint32(80, true), m.length);
});

test('rotation keeps volume, merge of disjoint meshes stays closed', () => {
  const a = S.extrude([[0, 0], [3, 0], [3, 2], [0, 2]], 0, 1);
  const r = S.transform(a, S.mul(S.translate(20, 0, 0), S.rotZ(Math.PI / 2)));
  near(S.meshStats(r).volume, 6, 1e-9);
  const st = S.meshStats(S.merge(a, r, S.transform(a, S.rotX(1)), S.transform(a, S.mul(S.translate(0, 0, 30), S.rotY(2)))));
  assert.ok(st.closed);
  near(st.volume, 24, 1e-9);
});
