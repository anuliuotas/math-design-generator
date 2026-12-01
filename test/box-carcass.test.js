const test = require('node:test');
const assert = require('node:assert');
const { loadBox } = require('./helpers/box');

function pip(pt, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function covers(part, p, ply) {
  const d = [p[0] - part.place.o[0], p[1] - part.place.o[1], p[2] - part.place.o[2]];
  const t = dot(d, part.place.n); if (t < 0 || t > ply) return false;
  const q = [dot(d, part.place.u), dot(d, part.place.v)];
  return pip(q, part.outline) && !part.holes.some(h => pip(q, h));
}

function inHole(part, p, ply) {
  const d = [p[0] - part.place.o[0], p[1] - part.place.o[1], p[2] - part.place.o[2]];
  const t = dot(d, part.place.n); if (t < 0 || t > ply) return false;
  const q = [dot(d, part.place.u), dot(d, part.place.v)];
  return part.holes.some(h => pip(q, h));
}

// samples the shell of both trays and checks every point belongs to exactly one part
function checkShell(over, step) {
  const { P, carcassParts, boxDims } = loadBox(Object.assign({ kerf: 0 }, over));
  const d = boxDims(P), parts = carcassParts(P), ply = d.ply;
  let n = 0;
  for (let z = step / 2 + 0.013; z < d.H; z += step) {
    const lid = z > d.hb;
    for (let y = step / 2 + 0.017; y < d.D; y += step) {
      for (let x = step / 2 + 0.011; x < d.L; x += step) {
        const shell = x < ply || x > d.L - ply || y < ply || y > d.D - ply || (!lid && z < ply) || (lid && z > d.H - ply);
        if (!shell) continue;
        const hit = parts.filter(pt => covers(pt, [x, y, z], ply));
        // slots for the printed parts' tabs are meant to be empty
        if (hit.length === 0 && parts.some(pt => inHole(pt, [x, y, z], ply))) continue;
        if (hit.length !== 1) assert.fail(`point ${[x, y, z].map(v => v.toFixed(2))} covered by ${hit.length} parts: ${hit.map(h => h.id)}`);
        n++;
      }
    }
  }
  return n;
}

for (const ply of [2.7, 3.0, 3.3]) {
  test(`shell is covered exactly once (ply ${ply})`, () => {
    assert.ok(checkShell({ ply, length: 100, depth: 70, height: 60, lidH: 18 }, 0.5) > 1000);
  });
}
test('shell is covered exactly once at the default size', () => {
  assert.ok(checkShell({}, 1) > 1000);
});

test('ten parts with the expected ids, none outside the box', () => {
  const { P, carcassParts, boxDims } = loadBox({ kerf: 0 });
  const d = boxDims(P), parts = carcassParts(P);
  assert.deepStrictEqual(parts.map(p => p.id).sort(), ['box-back', 'box-bottom', 'box-front', 'box-left', 'box-right',
    'lid-back', 'lid-front', 'lid-left', 'lid-right', 'lid-top'].sort());
  for (const pt of parts) for (const [x, y] of pt.outline) for (const t of [0, d.ply]) {
    const o = pt.place, p = [0, 1, 2].map(k => o.o[k] + x * o.u[k] + y * o.v[k] + t * o.n[k]);
    assert.ok(p[0] >= -1e-6 && p[0] <= d.L + 1e-6 && p[1] >= -1e-6 && p[1] <= d.D + 1e-6 && p[2] >= -1e-6 && p[2] <= d.H + 1e-6, `${pt.id} corner outside: ${p}`);
  }
});

test('finger counts are odd and at least 3', () => {
  const { fingerSegments } = loadBox();
  assert.strictEqual(fingerSegments(184, 10).length - 1, 19);
  assert.strictEqual(fingerSegments(20, 10).length - 1, 3);
  assert.strictEqual(fingerSegments(55, 10).length - 1, 5);
});

test('kerf grows each part by half the kerf all round', () => {
  const { P, carcassParts, kerfed, area } = loadBox({ kerf: 0 });
  for (const pt of carcassParts(P)) {
    const k = kerfed(pt, 0.2);
    let per = 0; for (let i = 0; i < pt.outline.length; i++) { const a = pt.outline[i], b = pt.outline[(i + 1) % pt.outline.length]; per += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    const grow = area(k.outline) - area(pt.outline);
    assert.ok(Math.abs(grow - per * 0.1) <= per * 0.1 * 0.02 + 0.05, `${pt.id}: grew ${grow}, expected ${per * 0.1}`);
  }
});

test('sizes that leave no room are refused with a clear message', () => {
  const { P, boxDims } = loadBox();
  assert.match(boxDims({ ...P, height: 30, lidH: 18 }).error, /height/i);
  assert.match(boxDims({ ...P, depth: 30 }).error, /depth/i);
  assert.match(boxDims({ ...P, length: 60 }).error, /length/i);
  assert.ok(!boxDims(P).error);
});
