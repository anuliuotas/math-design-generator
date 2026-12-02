// Loads the box generator from lib/ for the command-line tools and the tests.
// loadBox(overrides) -> { P, ...functions, getG(), setG(g) }
const { loadLib, readDefaults } = require('./load-lib');

const FILES = ['core', 'plants', 'pattern', 'dxf', 'score', 'stl', 'box', 'hardware', 'boxpattern', 'nest', 'boxexport', 'boxcoupon'];
const NAMES = ['BOX_DEFAULTS', 'PRINT_CLEARANCE', 'boxDims', 'faceRanges', 'carcassParts', 'kerfed', 'hwSpec', 'hardwareTabs',
  'hingeMesh', 'hingeStopAngle', 'latchHookMesh', 'latchCatchMesh', 'cornerMesh', 'meshStats', 'boxAutoLayout', 'buildBox',
  'faces', 'cornerCrossings', 'shelfPack', 'grainRot', 'plyLayout', 'veneerLayout', 'buildPlyDXF', 'buildPlySVG',
  'buildVeneerDXF', 'buildVeneerSVG', 'buildBaseDXF', 'buildFaceDXF', 'faceList', 'buildSTL', 'BOX_PROJECT_KEYS',
  'toBoxProject', 'applyBoxProject', 'boxWarnings', 'normPlant', 'scoreDigits', 'writeDXF', 'stlBinary', 'fromC',
  'fingerSegments', 'area', 'buildCoupon', 'minBoxLength', 'BOX_LIMITS', 'rescalePlants', 'windowCrossings'];

module.exports = function loadBox(overrides = {}) {
  const P = Object.assign(readDefaults('lib/box.js', 'BOX_DEFAULTS'), overrides);
  if (overrides.printer && overrides.clearance === undefined) P.clearance = { sla: 0.2, fdm: 0.35 }[P.printer] || P.clearance;
  return { P, ...loadLib(FILES, P, NAMES) };
};
