const test = require('node:test');
const assert = require('node:assert');
const { loadPage } = require('./helpers/page');
const loadGenerator = require('../tools/load-generator');

test('lampshade page loads, builds the pattern and lists the plants', async (t) => {
  const { window, document, errors } = await loadPage('index.html');
  t.after(() => window.close());
  assert.deepStrictEqual(errors, []);
  const d = document.querySelector('#flat path').getAttribute('d');
  assert.ok(d && d.length > 100, 'flat view has cut paths');
  const gen = loadGenerator();
  assert.strictEqual(document.querySelectorAll('#plist li').length, gen.autoLayout().length);
});
