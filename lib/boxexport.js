/* lib/boxexport.js: the box's cut files (plywood, veneer, base veneer), STL files and project files. */
const FACE_LABELS={'front-lid':'Lid front','front-box':'Box front','right-lid':'Lid right','right-box':'Box right',
  'back-lid':'Lid back','back-box':'Box back','left-lid':'Lid left','left-box':'Box left',top:'Lid top'};
const SHEET_GAP=10;
// a point of an item at its place on the sheet (rotated items turn a quarter: x' = y, y' = w - x)
const placePt=(it,w0)=>([x,y])=>it.rotated?[it.x+y,it.y+w0-x]:[it.x+x,it.y+y];

function plyLayout(){
  const parts=carcassParts(P).map(pt=>Object.assign(pt,kerfed(pt,P.kerf)));
  const items=parts.map(pt=>{const xs=pt.outline.map(q=>q[0]),ys=pt.outline.map(q=>q[1]);
    return {id:pt.id,label:pt.label,w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys),rot:'any',minX:Math.min(...xs),minY:Math.min(...ys)};});
  const r=shelfPack(items,P.sheetW,P.sheetH,4);
  return Object.assign(r,{parts,items});
}
function veneerLayout(base=false){
  const F=faces(G).map((f,i)=>Object.assign(f,{n:i+1}));
  const items=F.map(f=>({id:f.id,label:FACE_LABELS[f.id],w:f.w,h:f.h,rot:grainRot(f,P.sheetGrain,P.sheetW,P.sheetH)}));
  return Object.assign(shelfPack(items,P.sheetW,P.sheetH,4),{faces:F,base});
}
// one face's cut polylines in face coordinates: outline, windows, and (unless base) the pattern
function facePolys(f,base){
  const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
  const polys=[rect(0,0,f.w,f.h),...f.windows.map(w=>rect(...w))];
  if(!base) for(const h of f.holes) if(h.length>=3) polys.push(h);
  return polys;
}
// a grain arrow (score) along the face's grain, near its middle
function grainArrow(f){
  const v=f.grain==='v', L=Math.min(12,(v?f.h:f.w)*0.4), cx=f.w/2, cy=f.h/2, a=1.5;
  return v?[{a:[cx,cy-L/2],b:[cx,cy+L/2]},{a:[cx-a,cy-L/2+a],b:[cx,cy-L/2]},{a:[cx,cy-L/2],b:[cx+a,cy-L/2+a]}]
          :[{a:[cx-L/2,cy],b:[cx+L/2,cy]},{a:[cx+L/2-a,cy-a],b:[cx+L/2,cy]},{a:[cx+L/2,cy],b:[cx+L/2-a,cy+a]}];
}
// all sheets stacked top to bottom, SHEET_GAP apart: {width, height, polys, lines}
function sheetDrawing(layout,draw){
  const polys=[],lines=[];
  layout.sheets.forEach((sheet,si)=>{const oy=si*(P.sheetH+SHEET_GAP);
    for(const it of sheet) draw(it,oy,polys,lines);});
  const n=layout.sheets.length;
  return {width:P.sheetW,height:n*P.sheetH+(n-1)*SHEET_GAP,polys,lines};
}
function plyDrawing(){
  const L=plyLayout(); if(L.error) throw new Error(L.error);
  return sheetDrawing(L,(it,oy,polys,lines)=>{
    const pt=L.parts.find(p=>p.id===it.id), src=L.items.find(i=>i.id===it.id), n=L.parts.indexOf(pt)+1;
    const tr=q=>placePt({...it,y:it.y+oy},src.w)([q[0]-src.minX,q[1]-src.minY]);
    for(const ring of [pt.outline,...pt.holes]) polys.push({pts:ring.map(tr)});
    const c=tr([src.w/2,src.h/2]); lines.push(...scoreDigits(String(n),c[0],c[1]-2.5,5));
  });
}
function veneerDrawing(base){
  const L=veneerLayout(base); if(L.error) throw new Error(L.error);
  return sheetDrawing(L,(it,oy,polys,lines)=>{
    const f=L.faces.find(f=>f.id===it.id), tr=placePt({...it,y:it.y+oy},f.w);
    for(const ring of facePolys(f,base)) polys.push({pts:ring.map(tr)});
    // face number and grain arrow only on the base veneer, which ends up hidden; the cut veneer is the
    // show face and gets no marks (its faces match the base pieces' positions on the sheet)
    if(base){
      const c=tr([f.w/2,f.h-Math.min(P.border,f.h/4)+0.6]);
      lines.push(...scoreDigits(String(f.n),c[0],c[1]-1.6,Math.min(3,P.border*0.5)));
      for(const {a,b} of grainArrow(f)) lines.push({a:tr(a),b:tr(b)});
    }
  });
}
function svgOf(dr,title){
  const f=n=>+n.toFixed(3);
  const cut=dr.polys.map(p=>'M'+p.pts.map(q=>f(q[0])+' '+f(q[1])).join('L')+'Z').join('');
  const score=dr.lines.map(({a,b})=>`M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!-- ${title}. Sheets ${P.sheetW} x ${P.sheetH} mm stacked ${SHEET_GAP} mm apart. Red = cut, blue = score (labels). Units: mm. -->\n`+
    `<svg xmlns="http://www.w3.org/2000/svg" width="${f(dr.width)}mm" height="${f(dr.height)}mm" viewBox="0 0 ${f(dr.width)} ${f(dr.height)}">\n`+
    `<g fill="none" stroke="#ff0000" stroke-width="0.1"><path d="${cut}"/></g>\n<g fill="none" stroke="#0000ff" stroke-width="0.1"><path d="${score}"/></g>\n</svg>\n`;
}
const boxTitle=()=>`Gift box ${P.length} x ${P.depth} x ${P.height} mm, lid ${P.lidH} mm, plywood ${P.ply} mm, veneer ${P.veneer} mm, seed ${P.seed}`;
function buildPlyDXF(){return writeDXF(plyDrawing());}
function buildPlySVG(){return svgOf(plyDrawing(),boxTitle()+': plywood (kerf '+P.kerf+' mm included)');}
function buildVeneerDXF(){return writeDXF(veneerDrawing(false));}
function buildVeneerSVG(){return svgOf(veneerDrawing(false),boxTitle()+': cut veneer, grain along the sheet\'s '+P.sheetGrain+' side');}
function buildBaseDXF(){return writeDXF(veneerDrawing(true));}
// face i (0-8) on its own, unrotated
function buildFaceDXF(i){
  const f=faces(G)[i], polys=facePolys(f,false).map(pts=>({pts}));
  return writeDXF({width:f.w,height:f.h,polys});
}
function faceList(){return faces(G).map((f,i)=>({i,id:f.id,label:FACE_LABELS[f.id],w:f.w,h:f.h}));}

// STL files; meshes stand on z = 0. 'parts' is everything for one box laid out in a row, 5 mm apart
function onBed(mesh){const b=meshStats(mesh).bounds; return transform(mesh,translate(-b.min[0],-b.min[1],-b.min[2]));}
function buildSTL(kind){
  const hinge=()=>{const h=hingeMesh(P); return merge(h.a,h.b);};
  const one={hinge,'latch-hook':()=>latchHookMesh(P),'latch-catch':()=>latchCatchMesh(P),corner:()=>cornerMesh(P)};
  if(one[kind]) return stlBinary(onBed(one[kind]()),'gift box '+kind);
  const list=[hinge(),hinge(),latchHookMesh(P),latchCatchMesh(P),cornerMesh(P),cornerMesh(P),cornerMesh(P),cornerMesh(P)].map(onBed);
  let x=0; const all=[];
  for(const m of list){const b=meshStats(m).bounds; all.push(...transform(m,translate(x,0,0))); x+=b.max[0]+5;}
  return stlBinary(all,'gift box parts');
}

// project files
const BOX_PROJECT_KEYS=Object.keys(BOX_DEFAULTS).filter(k=>k!=='plants');
function toBoxProject(name){
  const settings={}; for(const k of BOX_PROJECT_KEYS) settings[k]=P[k];
  return {app:'veneer-box',version:1,name:name||'box',units:'mm',settings,plants:(P.plants||[]).map(p=>Object.assign({},p))};
}
function applyBoxProject(j){
  if(j&&j.app==='veneer-lampshade') throw new Error('This is a lampshade project. Open it in index.html (the lampshade page).');
  if(!j||typeof j!=='object'||j.app!=='veneer-box'||!Array.isArray(j.plants)) throw new Error('Not a box project file.');
  const s=j.settings||{};
  for(const k of BOX_PROJECT_KEYS) if(typeof s[k]===typeof BOX_DEFAULTS[k]&&(typeof s[k]!=='number'||isFinite(s[k]))) P[k]=s[k];
  // numbers outside the sliders' range (a hand-edited file) are clamped into it
  for(const [k,[lo,hi]] of Object.entries(BOX_LIMITS)) if(typeof P[k]==='number') P[k]=Math.min(hi,Math.max(lo,P[k]));
  if(!['silhouette','glowlace','glow'].includes(P.style)) P.style='silhouette';
  if(!['sla','fdm'].includes(P.printer)) P.printer='sla';
  P.plants=j.plants.map(normPlant);
  return j.name||'';
}

// warnings shared by the page and the CLI
function boxWarnings(g=G){
  const w=[];
  if(P.lidH<15||P.lidH>20) w.push(`The lid is ${P.lidH} mm tall; 15 to 20 mm is recommended.`);
  if(P.web<2) w.push('Wood under 2 mm between cells may snap where it runs across the grain.');
  if(P.printer==='fdm') w.push('The hinges print upright as one piece; on FDM the flat knuckle ends can sag and fuse. Print the test hinges first and pick the clearance that turns freely.');
  if(g&&g.openPct>60) w.push('Over 60% open area makes the veneer delicate to handle. Try thicker wood between cells.');
  const wc=windowCrossings(P.plants);
  if(wc.length) w.push(`${wc.length===1?'One plant runs':wc.length+' plants run'} into a hinge or latch window (marked ⚠). The veneer is cut away there, so the plant is cut off.`);
  if(g&&g.crossings&&g.crossings.length) w.push(`${g.crossings.length===1?'One tree runs':g.crossings.length+' trees run'} into a corner strip (marked ⚠). The strip stays solid wood, so it cuts through the tree.`);
  if(P.twig<3&&(P.plants||[]).some(p=>p.kind==='fern'&&FINE_FERNS.includes(p.type))) w.push('Maidenhair and bracken leaflets are fine; a twig width of 3 mm or more cuts them more reliably.');
  return w;
}
