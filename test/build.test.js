const test = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('child_process');
const path = require('path');

test('built pages are up to date with src/ and lib/', () => {
  const root = path.join(__dirname, '..');
  // throws (non-zero exit) when an output is stale or the build script is missing
  const out = execFileSync(process.execPath, ['tools/build.js', '--check'], { cwd: root, encoding: 'utf8' });
  assert.match(out, /up to date/);
});
