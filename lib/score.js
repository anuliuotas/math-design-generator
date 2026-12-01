/* lib/score.js: seven-segment digits as score lines, for labels on cut files. */
const SEG7 = { a: [[0,0],[1,0]], b: [[1,0],[1,1]], c: [[1,1],[1,2]], d: [[0,2],[1,2]], e: [[0,1],[0,2]], f: [[0,0],[0,1]], g: [[0,1],[1,1]] };
const DIG7 = { 0:'abcdef', 1:'bc', 2:'abged', 3:'abgcd', 4:'fgbc', 5:'afgcd', 6:'afgedc', 7:'abc', 8:'abcdefg', 9:'abcdfg' };
// txt centred on x, top at y, digits hgt tall; returns [{a,b}] lines (layer SCORE)
function scoreDigits(txt, x, y, hgt) {
  const lines = [];
  const s = hgt / 2, dw = s, gp = s * 0.6, dot = s * 0.5; let w = 0;
  for (const ch of txt) w += ch === '.' ? dot : dw + gp; w -= gp;
  let px = x - w / 2;
  for (const ch of txt) {
    if (ch === '.') { lines.push({ a: [px + dot * 0.1, y + hgt], b: [px + dot * 0.4, y + hgt] }); px += dot; continue; }
    for (const sg of DIG7[ch]) { const [[a, b], [c, d]] = SEG7[sg]; lines.push({ a: [px + a * dw, y + b * s], b: [px + c * dw, y + d * s] }); }
    px += dw + gp;
  }
  return lines;
}
