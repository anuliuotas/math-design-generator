// Loads the pattern generator straight out of index.html so the browser page and the
// command-line tools always share one implementation. It evaluates the script section
// between "function mulberry" and "/* ---------- lamp textures", which holds the geometry,
// the generator and the SVG builder, but none of the canvas or UI code.
const fs = require('fs');
const path = require('path');
const { Delaunay } = require('d3-delaunay');
const ClipperLib = require('clipper-lib');

module.exports = function loadGenerator(overrides = {}) {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const js = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const defaults = Function('return ' + js.match(/const P = (\{[^;]*\});/)[1])();
  const start = js.indexOf('function mulberry');
  const stop = js.indexOf('/* ---------- lamp textures');
  if (start < 0 || stop < 0) throw new Error('Could not find the generator section in index.html');
  const P = Object.assign({}, defaults, overrides);
  const window = { ClipperLib, d3: { Delaunay } };
  const d3 = window.d3;
  const $ = () => ({ setAttribute() {}, innerHTML: '', textContent: '' });
  const api = new Function('P', 'window', 'ClipperLib', 'd3', '$',
    js.slice(start, stop) +
    '\nreturn { generate, buildSVG, buildDXF, buildPanelDXF, writeDXF, panelSpans, panelHoles, fromC, autoLayout, toProject, applyProject, setG: g => { G = g; } };'
  )(P, window, ClipperLib, d3, $);
  return { P, ...api };
};
