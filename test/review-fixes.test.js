const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const loadBox = require('../tools/load-box');
const { loadPage, settle } = require('./helpers/page');

test('plywood parts refuse to build when the hardware does not fit', () => {
  const B = loadBox({ length: 85 });
  assert.throws(() => B.carcassParts(B.P), /length/i);
});

test('the box page does not save stale files after a size error', async (t) => {
  const { window, document } = await loadPage('box.html', { beforeScripts(w) {
    w.URL.createObjectURL = () => 'blob:test'; w.URL.revokeObjectURL = () => {};
    w.HTMLAnchorElement.prototype.click = function () {};
  } });
  t.after(() => window.close());
  // saving works at a good size
  document.querySelector('#savePlyDxf').click();
  await new Promise(r => setTimeout(r, 100));
  assert.match(document.querySelector('#status').textContent, /Saved/);
  document.querySelector('#status').textContent = '';
  const inp = document.querySelector('#s-g-size-length');
  inp.value = '85'; inp.dispatchEvent(new window.Event('input'));
  await settle(window);
  assert.match(document.querySelector('#warn').textContent, /length/i);
  document.querySelector('#savePlyDxf').click();
  await new Promise(r => setTimeout(r, 100));
  assert.doesNotMatch(document.querySelector('#status').textContent, /Saved/);
});

test('coupon slots are kerf-compensated like the real slots', () => {
  const B = loadBox({ kerf: 0.1, clearance: 0.2 });
  const c = B.buildCoupon(B.P), s = B.hwSpec(B.P);
  // the middle slot uses the set clearance; it must match the kerfed production slot
  const [w, h] = c.slots[1];
  assert.ok(Math.abs(w - (s.tabW + 2 * 0.2 - 0.1)) < 1e-9, `slot width ${w}`);
  assert.ok(Math.abs(h - (s.tabH + 2 * 0.2 - 0.1)) < 1e-9, `slot height ${h}`);
});

test('printer=fdm on the command line sets the FDM clearance for a saved SLA project', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fdm-'));
  const B = loadBox(); B.P.plants = B.boxAutoLayout(1);
  fs.writeFileSync(path.join(dir, 'p.json'), JSON.stringify(B.toBoxProject('p')));
  execFileSync(process.execPath, ['tools/box-export.js', '--project=' + path.join(dir, 'p.json'), 'printer=fdm', '--out=' + path.join(dir, 'o')],
    { cwd: path.join(__dirname, '..'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const out = JSON.parse(fs.readFileSync(path.join(dir, 'o.json'), 'utf8'));
  assert.strictEqual(out.settings.printer, 'fdm');
  assert.strictEqual(out.settings.clearance, 0.35);
});

test('the visible cut veneer carries no score marks; labels go on the base veneer', () => {
  const B = loadBox(); B.P.plants = B.boxAutoLayout(2026);
  const G = B.buildBox(); B.setG(G);
  const count = d => (d.match(/\nLINE\n8\nSCORE\n/g) || []).length;
  assert.strictEqual(count(B.buildVeneerDXF()), 0);
  assert.ok(count(B.buildBaseDXF()) > 0);
});

test('FDM hinges get a print warning', () => {
  const B = loadBox({ printer: 'fdm' }); B.P.plants = [];
  assert.ok(B.boxWarnings(null).some(w => /test hinges/.test(w)));
  const S = loadBox({ printer: 'sla' }); S.P.plants = [];
  assert.ok(!S.boxWarnings(null).some(w => /test hinges/.test(w)));
});
