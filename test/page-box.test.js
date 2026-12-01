const test = require('node:test');
const assert = require('node:assert');
const { loadPage, settle } = require('./helpers/page');
const loadBox = require('../tools/load-box');

test('box page loads with walls, lid top and the random plants', async (t) => {
  const { window, document, errors } = await loadPage('box.html');
  t.after(() => window.close());
  assert.deepStrictEqual(errors, []);
  assert.ok((document.querySelector('#flat path').getAttribute('d') || '').length > 100, 'wall strip has cut paths');
  assert.ok((document.querySelector('#top path').getAttribute('d') || '').length > 100, 'lid top has cut paths');
  assert.strictEqual(document.querySelectorAll('#plist li').length, loadBox().boxAutoLayout(2026).length);
});

test('changing the length rebuilds and moves plants with the strip', async (t) => {
  const { window, document, errors } = await loadPage('box.html');
  t.after(() => window.close());
  const B = loadBox(), W0 = B.boxDims(B.P).W, W1 = B.boxDims({ ...B.P, length: 250 }).W;
  const xs0 = [...document.querySelectorAll('#plist li small')].map(s => parseFloat(s.textContent));
  const inp = document.querySelector('#s-g-size-length');
  inp.value = '250'; inp.dispatchEvent(new window.Event('input'));
  await settle(window);
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(document.querySelector('#status').textContent, '');
  const xs1 = [...document.querySelectorAll('#plist li small')].map(s => parseFloat(s.textContent));
  xs0.forEach((x, i) => assert.ok(Math.abs(xs1[i] - x * W1 / W0) <= 1, `plant ${i}: ${xs1[i]} vs ${x * W1 / W0}`));
});

test('opening a lampshade project explains where it belongs', async (t) => {
  const { window, document } = await loadPage('box.html');
  t.after(() => window.close());
  const json = JSON.stringify({ app: 'veneer-lampshade', version: 1, name: 'shade', units: 'mm', settings: {}, plants: [] });
  const file = new window.File([json], 'shade.json', { type: 'application/json' });
  if (!file.text) file.text = async () => json; // jsdom's File has no text()
  const inp = document.querySelector('#projFile');
  Object.defineProperty(inp, 'files', { value: [file], configurable: true });
  inp.dispatchEvent(new window.Event('change'));
  await new Promise(r => setTimeout(r, 300));
  assert.match(document.querySelector('#status').textContent, /lampshade page/);
});

test('the 3D preview draws the faces and the lid opens', async (t) => {
  const { window, document, errors } = await loadPage('box.html');
  t.after(() => window.close());
  await new Promise(r => setTimeout(r, 200)); // a few animation frames
  const counts = document.querySelector('#boxcv').__ctx.__counts;
  assert.ok(counts.setTransform >= 6, `setTransform called ${counts.setTransform} times`);
  document.querySelector('#lidBtn').click();
  assert.strictEqual(document.querySelector('#lidBtn').getAttribute('aria-pressed'), 'true');
  await new Promise(r => setTimeout(r, 200));
  assert.deepStrictEqual(errors, []);
});
