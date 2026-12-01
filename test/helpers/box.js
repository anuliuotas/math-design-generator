// Loads the box generator libraries for tests (see tools/load-box.js for the full set).
const { loadLib, readDefaults } = require('../../tools/load-lib');
const FILES = ['core', 'plants', 'pattern', 'dxf', 'stl', 'box', 'hardware'];
const NAMES = ['BOX_DEFAULTS', 'boxDims', 'fingerSegments', 'carcassParts', 'kerfed', 'area', 'meshStats'];
function loadBox(over = {}, files = FILES, names = NAMES) {
  const P = Object.assign(readDefaults('lib/box.js', 'BOX_DEFAULTS'), over);
  return { P, ...loadLib(files, P, names) };
}
module.exports = { loadBox };
