const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const loadBox = require('../tools/load-box');

test('box test pieces: small plywood/veneer sheet and closed STL', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'coupon-'));
  const out = path.join(dir, 'c');
  execFileSync(process.execPath, ['tools/box-coupon.js', '--out=' + out], { cwd: path.join(__dirname, '..'), encoding: 'utf8' });
  const dxf = fs.readFileSync(out + '.dxf', 'utf8');
  const ext = dxf.match(/\$EXTMAX\n10\n([\d.]+)\n20\n([\d.]+)/);
  assert.ok(ext, 'DXF has extents');
  assert.ok(+ext[1] <= 120 && +ext[2] <= 80, `coupon is ${ext[1]} x ${ext[2]} mm`);
  assert.ok(fs.existsSync(out + '.svg'));
  // parse the STL back into triangles and check it is closed
  const b = fs.readFileSync(out + '.stl'), n = b.readUInt32LE(80);
  assert.strictEqual(b.length, 84 + 50 * n);
  const tris = [];
  for (let i = 0; i < n; i++) {
    const o = 84 + 50 * i + 12, v = k => b.readFloatLE(o + 4 * k);
    tris.push([[v(0), v(1), v(2)], [v(3), v(4), v(5)], [v(6), v(7), v(8)]]);
  }
  assert.ok(loadBox().meshStats(tris).closed, 'STL is closed');
});
