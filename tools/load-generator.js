// Loads the lampshade generator from lib/ so the browser page and the command-line tools share one
// implementation. The P defaults are read from src/lampshade.html.
const { loadLib, readDefaults } = require('./load-lib');

const FILES = ['core', 'plants', 'lampshade', 'pattern', 'dxf'];
const NAMES = ['generate', 'buildSVG', 'buildDXF', 'buildPanelDXF', 'writeDXF', 'panelSpans', 'panelHoles',
  'fromC', 'autoLayout', 'toProject', 'applyProject'];

module.exports = function loadGenerator(overrides = {}) {
  const P = Object.assign({}, readDefaults('src/lampshade.html', 'P'), overrides);
  return { P, ...loadLib(FILES, P, NAMES) };
};
