const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const loadBox = require('../tools/load-box');

function ready(over = {}) {
  const B = loadBox(over);
  B.P.plants = B.boxAutoLayout(B.P.seed);
  const G = B.buildBox(); assert.ok(!G.error, G.error);
  B.setG(G);
  return B;
}

test('shelf packing keeps every rectangle on its sheet without overlaps', () => {
  const B = loadBox();
  const items = [];
  for (let i = 0; i < 14; i++) items.push({ id: 'p' + i, w: 40 + (i * 37) % 150, h: 20 + (i * 23) % 90, rot: 'any' });
  const r = B.shelfPack(items, 400, 300, 4);
  assert.ok(!r.error, r.error);
  const placed = r.sheets.flat();
  assert.strictEqual(placed.length, items.length);
  r.sheets.forEach(sheet => {
    for (const a of sheet) {
      assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= 400 + 1e-9 && a.y + a.h <= 300 + 1e-9, `${a.id} is off the sheet`);
      for (const b of sheet) if (a !== b) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.id} overlaps ${b.id}`);
    }
  });
});

test('veneer faces are turned so their grain follows the sheet grain', () => {
  for (const [grain, wallRot, topRot] of [['long', true, false], ['short', false, true]]) {
    const B = ready({ sheetGrain: grain, length: 160, depth: 100 });
    const lay = B.veneerLayout();
    assert.ok(!lay.error, lay.error);
    for (const it of lay.sheets.flat()) {
      const want = it.id === 'top' ? topRot : wallRot;
      assert.strictEqual(it.rotated, want, `${grain}: ${it.id} rotated=${it.rotated}`);
    }
  }
});

test('a box too big for one veneer sheet spreads over several', () => {
  const B = ready({ length: 280 });
  const lay = B.veneerLayout();
  assert.ok(!lay.error, lay.error);
  assert.ok(lay.sheets.length >= 2);
});

test('a face that cannot fit the sheet with its grain is named in the error', () => {
  const B = ready({ length: 380 });
  assert.match(B.veneerLayout().error, /front/);
});

test('DXF files are R12 with CUT and SCORE layers', () => {
  const B = ready();
  for (const d of [B.buildPlyDXF(), B.buildVeneerDXF(), B.buildBaseDXF(), B.buildFaceDXF(0)]) {
    assert.ok(d.startsWith('0\nSECTION'));
    assert.ok(d.endsWith('EOF\n'));
    assert.match(d, /AC1009/); assert.match(d, /\nCUT\n/); assert.match(d, /\nSCORE\n/);
  }
  assert.match(B.buildVeneerSVG(), /<svg/);
  assert.match(B.buildPlySVG(), /<svg/);
});

test('a saved project opens to the same cut file', () => {
  const B = ready();
  const before = B.buildVeneerDXF(), json = JSON.parse(JSON.stringify(B.toBoxProject('t')));
  const C = loadBox();
  assert.strictEqual(C.applyBoxProject(json), 't');
  const G = C.buildBox(); C.setG(G);
  assert.strictEqual(C.buildVeneerDXF(), before);
});

test('a lampshade project is refused and changes nothing', () => {
  const B = loadBox();
  const snap = JSON.stringify(B.P);
  const lamp = { app: 'veneer-lampshade', version: 1, name: 'x', units: 'mm', settings: { diameter: 300 }, plants: [] };
  assert.throws(() => B.applyBoxProject(lamp), /lampshade page/);
  assert.throws(() => B.applyBoxProject({ app: 'other', plants: [] }), /Not a box project/);
  assert.strictEqual(JSON.stringify(B.P), snap);
});

test('the lampshade tool refuses a box project', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'box-'));
  const f = path.join(dir, 'b.json');
  fs.writeFileSync(f, JSON.stringify(ready().toBoxProject('b')));
  const r = spawnSync(process.execPath, ['tools/export.js', '--project=' + f, '--out=' + path.join(dir, 'x')], { cwd: path.join(__dirname, '..'), encoding: 'utf8' });
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /box-export/);
});

test('the box tool writes every file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'box-'));
  const out = path.join(dir, 'b');
  execFileSync(process.execPath, ['tools/box-export.js', '--out=' + out], { cwd: path.join(__dirname, '..'), encoding: 'utf8' });
  const want = ['-plywood.dxf', '-plywood.svg', '-veneer.dxf', '-veneer.svg', '-base.dxf', '-hinge.stl', '-latch-hook.stl',
    '-latch-catch.stl', '-corner.stl', '-parts.stl', '.json'];
  for (const w of want) assert.ok(fs.existsSync(out + w), `missing ${w}`);
  assert.strictEqual(fs.readdirSync(dir).filter(n => /-face\d+-/.test(n)).length, 9);
  for (const n of fs.readdirSync(dir).filter(n => n.endsWith('.stl'))) {
    const b = fs.readFileSync(path.join(dir, n));
    assert.strictEqual(b.length, 84 + 50 * b.readUInt32LE(80), n);
  }
});
