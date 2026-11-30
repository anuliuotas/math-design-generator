// Minimal R12 ASCII DXF writer (mm), shared with the page: the implementation lives in index.html
// (writeDXF in the generator section) so the browser's "Save DXF" and the CLI write the same files.
module.exports = require('./load-generator')().writeDXF;
