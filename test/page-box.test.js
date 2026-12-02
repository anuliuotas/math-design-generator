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

test('changing the length rebuilds and keeps plants in place on their faces', async (t) => {
  const { window, document, errors } = await loadPage('box.html');
  t.after(() => window.close());
  const B = loadBox();
  const xs0 = [...document.querySelectorAll('#plist li small')].map(s => parseFloat(s.textContent));
  const inp = document.querySelector('#s-g-size-length');
  inp.value = '250'; inp.dispatchEvent(new window.Event('input'));
  await settle(window);
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(document.querySelector('#status').textContent, '');
  const xs1 = [...document.querySelectorAll('#plist li small')].map(s => parseFloat(s.textContent));
  const want = B.rescalePlants(xs0.map(x => ({ x })), B.P, { ...B.P, length: 250 }).map(p => p.x);
  xs0.forEach((x, i) => assert.ok(Math.abs(xs1[i] - want[i]) <= 1, `plant ${i}: ${xs1[i]} vs ${want[i]}`));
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

test('the 3D preview zooms with the wheel and the buttons, and double-click resets the view', async (t) => {
  const { window, document, errors } = await loadPage('box.html');
  t.after(() => window.close());
  const stage = document.querySelector('#stage');
  assert.strictEqual(+stage.dataset.zoom, 1);
  assert.deepStrictEqual(errors, []);
  stage.dispatchEvent(new window.WheelEvent('wheel', { deltaY: -200, clientX: 100, clientY: 100, bubbles: true, cancelable: true }));
  assert.ok(+stage.dataset.zoom > 1, `zoom after wheel ${stage.dataset.zoom}`);
  stage.dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true }));
  assert.strictEqual(+stage.dataset.zoom, 1);
  document.querySelector('#viewIn').click();
  assert.ok(+stage.dataset.zoom > 1);
  document.querySelector('#viewReset').click();
  assert.strictEqual(+stage.dataset.zoom, 1);
  // ids are unique (the large view has its own zoom buttons)
  const ids = [...document.querySelectorAll('[id]')].map(e => e.id);
  assert.deepStrictEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
  await new Promise(r => setTimeout(r, 100));
  assert.deepStrictEqual(errors, []);
});

test('the box is dark veneer over a bright base, and the flat views use the same colours', async (t) => {
  const { window, document, errors } = await loadPage('box.html');
  t.after(() => window.close());
  const lum = c => { const n = parseInt(c.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
  const top = document.querySelector('#colTop').value, base = document.querySelector('#colBase').value;
  assert.ok(lum(top) < 0.3, `cut veneer ${top}`);
  assert.ok(lum(base) > 0.8, `base ${base}`);
  const st = document.documentElement.style;
  assert.strictEqual(st.getPropertyValue('--sheet-wood'), top);
  assert.strictEqual(st.getPropertyValue('--sheet-hole'), base);
  assert.deepStrictEqual(errors, []);
});
