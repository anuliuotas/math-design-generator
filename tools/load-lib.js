// Evaluates lib/*.js files in Node, in one shared scope, the same way the built pages inline them.
// loadLib(files, P, names, extra) -> { ...named functions/values, getG(), setG(g) }
// extra: more source appended after the files (tests use it to define frame()).
// The lib files read P, G, ClipperLib, d3 and window as free variables.
const fs = require('fs');
const path = require('path');
const { Delaunay } = require('d3-delaunay');
const ClipperLib = require('clipper-lib');

function loadLib(files, P, names, extra = '') {
  const src = files.map(f => fs.readFileSync(path.join(__dirname, '..', 'lib', f + '.js'), 'utf8')).join('\n') + '\n' + extra;
  const window = { ClipperLib, d3: { Delaunay } };
  const d3 = window.d3;
  const $ = () => ({ setAttribute() {}, innerHTML: '', textContent: '' });
  return new Function('P', 'window', 'ClipperLib', 'd3', '$',
    'let G=null;\n' + src + `\nreturn { ${names.join(', ')}, getG: () => G, setG: g => { G = g; } };`
  )(P, window, ClipperLib, d3, $);
}

// reads "const NAME = {...};" (a plain object literal) from a source file
function readDefaults(file, name) {
  const txt = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const m = txt.match(new RegExp('const ' + name + ' ?= ?(\\{[^;]*\\});'));
  if (!m) throw new Error(`Could not find ${name} in ${file}`);
  return Function('return ' + m[1])();
}

module.exports = { loadLib, readDefaults };
