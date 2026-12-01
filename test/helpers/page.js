// Loads a built page (index.html, box.html) in jsdom with the CDN libraries injected from
// node_modules and a do-nothing canvas, and reports script errors.
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const ClipperLib = require('clipper-lib');
const { Delaunay } = require('d3-delaunay');

// a canvas 2D context that accepts every call; counts setTransform calls per instance
function stubContext() {
  const counts = { setTransform: 0 };
  const fn = function () { return proxy; };
  const proxy = new Proxy(fn, {
    get(t, k) {
      if (k === '__counts') return counts;
      if (k === 'setTransform') return () => { counts.setTransform++; };
      if (k === 'measureText') return () => ({ width: 10 });
      if (k === Symbol.toPrimitive) return () => 0;
      return proxy;
    },
    set() { return true; },
    apply() { return proxy; },
  });
  return proxy;
}

async function loadPage(htmlPath, { beforeScripts } = {}) {
  const file = path.resolve(__dirname, '..', '..', htmlPath);
  let html = fs.readFileSync(file, 'utf8');
  html = html.replace(/<script src="https:\/\/[^"]+"><\/script>\s*/g, '');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('error', e => errors.push(String(e && e.stack || e)));
  vc.on('jsdomError', e => errors.push(String(e && (e.detail || e.stack) || e)));
  const dom = new JSDOM(html, {
    runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://example.test/',
    virtualConsole: vc,
    beforeParse(window) {
      window.ClipperLib = ClipperLib;
      window.TextEncoder = TextEncoder; // jsdom lacks it, every browser has it
      window.d3 = { Delaunay };
      const ctxs = [];
      window.__ctxs = ctxs;
      window.HTMLCanvasElement.prototype.getContext = function () {
        if (!this.__ctx) { this.__ctx = stubContext(); ctxs.push(this.__ctx); }
        return this.__ctx;
      };
      window.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new window.Blob([new Uint8Array(60)], { type: 'image/png' })); };
      window.Path2D = class { constructor() {} moveTo() {} lineTo() {} closePath() {} addPath() {} rect() {} };
      window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
      window.DOMPoint = class { constructor(x, y) { this.x = x; this.y = y; } matrixTransform() { return this; } };
      window.addEventListener('error', e => errors.push(String(e.error && e.error.stack || e.message)));
      if (beforeScripts) beforeScripts(window);
    },
  });
  const { window } = dom;
  // let timers (schedule -> update) settle
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, 50));
    const st = window.document.querySelector('#status');
    if (!st || !/Building/.test(st.textContent)) break;
  }
  return { window, document: window.document, errors };
}

// waits until the page has finished a rebuild started by an input event
async function settle(window, ms = 8000) {
  const deadline = Date.now() + ms;
  await new Promise(r => setTimeout(r, 250));
  while (Date.now() < deadline) {
    const st = window.document.querySelector('#status');
    if (!st || !/Building/.test(st.textContent)) return;
    await new Promise(r => setTimeout(r, 50));
  }
}

module.exports = { loadPage, settle };
