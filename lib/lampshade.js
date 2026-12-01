/* lib/lampshade.js: the lampshade: frame, random layout, project files, panels and cut files. */
/* ---------- plants ----------
   Every plant is its own record: kind, position x (mm along the circumference, at its base),
   height h (mm), its own random seed, and its growth settings. Growing a plant depends only on
   its own record, so editing or re-rolling one plant never changes the others. */
// Cut length of the shade: it wraps around the outside of the ring (diameter = the ring's outer
// diameter = the shade's inside), and a bent sheet keeps its length at mid-thickness.
function circ(p=P){return Math.PI*(p.diameter+(p.thick||0));}
function frame(){
  const H=P.height, y0=P.border, y1=H-P.border;
  return {W:circ(),H,y0,y1,innerH:y1-y0,treeBase:y1+P.border*0.5,fernBase:y1+Math.min(P.border*0.3,3)};
}
// indices of plants that run into a joint strip (the strip stays solid wood and cuts through them)
function jointCrossings(plants){
  if(!(P.seam>0)) return [];
  const {W}=frame(), hw=P.seam/2, out=[];
  plants.forEach((pl,i)=>{
    if(pl.kind!=='tree') return; // ferns and bushes may run over a joint on purpose
    const b=plantBox(pl);
    for(let j=0;j<=P.panels;j++){const x=j*W/P.panels;
      if([-W,0,W].some(s=>b.x0<x+s+hw&&b.x1>x+s-hw)){out.push(i);break;}}
  });
  return out;
}

/* Random layout: makes a set of plants from P.seed and the "random layout" settings,
   then packs them panel by panel using their real widths, as a starting point for editing. */
function autoLayout(seed=P.seed){
  const F=frame(), W=F.W, k=P.panels, pw=W/k, hwS=P.seam/2;
  const fitted=P.panels>1||P.seam>0, gapM=fitted?Math.max(1.5,P.twig):0;
  const rng=mulberry(seed), seedOf=r=>1+Math.floor(r()*999999);
  const items=[];
  // "Mixed" deals tree types from a shuffled deck, so every type is used before any repeats
  let deck=[], lastType='';
  function nextType(){
    if(!deck.length){
      deck=TREE_NAMES.slice();
      for(let i=deck.length-1;i>0;i--){const j=Math.floor(rng()*(i+1)); [deck[i],deck[j]]=[deck[j],deck[i]];}
      if(deck[deck.length-1]===lastType) [deck[0],deck[deck.length-1]]=[deck[deck.length-1],deck[0]];
    }
    return lastType=deck.pop();
  }
  for(let tr=0;tr<P.trees;tr++){
    const type=P.shape==='mixed'?nextType():P.shape;
    const h=Math.round((F.innerH*(0.65+0.3*rng())+P.border*0.5)*10)/10;
    const pl=normPlant({kind:'tree',type,h,seed:seedOf(rng),iter:P.iter,angle:P.angle,trunk:P.trunk});
    items.push({pl,tree:true,i:tr,n:P.trees});
  }
  // ferns use their own random stream so adding them keeps the trees unchanged
  const frng=mulberry(seed*7+13);
  let fdeck=[];
  for(let f=0;f<P.ferns;f++){
    if(!fdeck.length){fdeck=FERN_NAMES.slice(); for(let i=fdeck.length-1;i>0;i--){const j=Math.floor(frng()*(i+1)); [fdeck[i],fdeck[j]]=[fdeck[j],fdeck[i]];}}
    const type=P.fernShape==='mixed'?fdeck.pop():P.fernShape;
    const pl=normPlant({kind:'fern',type,h:P.fernH*(FERN_TYPES[type]?.hMul||1),seed:seedOf(frng),fronds:P.fronds,detail:P.fernDetail,stem:P.fernStem});
    items.push({pl,tree:false,i:f,n:P.ferns});
  }
  // bushes too, from a third stream
  const brng=mulberry(seed*13+7);
  let bdeck=[];
  for(let q=0;q<P.bushes;q++){
    if(!bdeck.length){bdeck=BUSH_NAMES.slice(); for(let i=bdeck.length-1;i>0;i--){const j=Math.floor(brng()*(i+1)); [bdeck[i],bdeck[j]]=[bdeck[j],bdeck[i]];}}
    const type=P.bushShape==='mixed'?bdeck.pop():P.bushShape;
    items.push({pl:normPlant({kind:'bush',type,seed:seedOf(brng)}),tree:false,i:q,n:P.bushes,bush:true});
  }
  const band=Math.max(P.fernH,P.bushH)*1.1;
  function profile(sh){ // full width, and width near the ground where ferns grow
    let fa=Infinity,fb=-Infinity,la=Infinity,lb=-Infinity;
    for(const g of sh.seg) for(const [x,y] of [[g.x0,g.y0],[g.x1,g.y1]]){
      const X=x*sh.sc*sh.fx, Y=y*sh.sc;
      if(X<fa)fa=X; if(X>fb)fb=X;
      if(Y>=-band){ if(X<la)la=X; if(X>lb)lb=X; }
    }
    if(fa===Infinity){fa=0;fb=0;}
    if(la===Infinity){la=0;lb=0;}
    return {fa,fb,la,lb};
  }
  // how far apart two neighbours' origins must be so they don't touch
  function sep(p,q,a,b){
    let d=p.lb-q.la+P.twig;
    if(a.tall&&b.tall) d=Math.max(d,(p.fb-q.fa)*0.6);
    return Math.max(d,0);
  }
  // interleave trees and ferns around the shade, then split into panels of equal "width load"
  for(const it of items){it.tall=it.tree||!!FERN_TYPES[it.pl.type]?.tall; it.o=(it.i+0.5)/it.n+(it.tree?0:it.bush?2e-6:1e-6); it.pr=profile(plantShape(it.pl)); it.w=it.tall?(it.pr.fb-it.pr.fa)*0.6:(it.pr.lb-it.pr.la);}
  items.sort((a,b)=>a.o-b.o);
  const panels=Array.from({length:k},()=>[]), total=items.reduce((a,it)=>a+it.w,0)||1;
  let cum=0; for(const it of items){const j=Math.min(k-1,Math.floor((cum+it.w/2)/total*k)); cum+=it.w; panels[j].push(it);}
  const out=[];
  for(let j=0;j<k;j++){
    const list=panels[j].sort((a,b)=>a.o-b.o), n=list.length; if(!n) continue;
    const L=j*pw+hwS+gapM, R=(j+1)*pw-hwS-gapM, avail=R-L; if(avail<=1) continue;
    const pr=list.map(it=>it.pr), seps=[];
    let span=-pr[0].fa+pr[n-1].fb;
    for(let i=1;i<n;i++){seps.push(sep(pr[i-1],pr[i],list[i-1],list[i])); span+=seps[i-1];}
    // a crowded panel is scaled down uniformly
    const s=span>avail?avail/span:1, gap=(avail-span*s)/n;
    let x=L+gap/2-pr[0].fa*s;
    for(let i=0;i<n;i++){
      if(i>0) x+=seps[i-1]*s+gap;
      const pl=list[i].pl;
      if(s<1){const room=(pl.kind==='tree'?F.treeBase:F.fernBase)-F.y0-P.twig; pl.h=Math.round(Math.min(room,pl.h)*s*10)/10;}
      pl.x=Math.round(x*10)/10;
      out.push(pl);
    }
  }
  return out;
}

/* ---------- project files ---------- */
const PROJECT_KEYS=['diameter','thick','height','border','panels','seam','style','twig','near','bg','web','round','seed','shape','trees','ferns','fernShape','bushes','bushShape'];
const STYLES=['silhouette','glowlace','glow'];
function toProject(name){
  const settings={}; for(const k of PROJECT_KEYS) settings[k]=P[k];
  return {app:'veneer-lampshade',version:1,name:name||'lampshade',units:'mm',settings,plants:(P.plants||[]).map(p=>Object.assign({},p))};
}
function applyProject(j){
  if(j&&j.app==='veneer-box') throw new Error('This is a box project. Open it in box.html (the box page).');
  if(!j||typeof j!=='object'||!Array.isArray(j.plants)) throw new Error('This is not a lampshade project file.');
  const s=Object.assign({thick:0},j.settings); // files from before the thickness setting were cut at the plain diameter
  for(const k of PROJECT_KEYS) if(typeof s[k]===typeof P[k]&&(typeof s[k]!=='number'||isFinite(s[k]))) P[k]=s[k];
  if(!STYLES.includes(P.style)) P.style='silhouette';
  P.panels=Math.round(clampN(P.panels,1,8,1));
  P.plants=j.plants.map(normPlant);
  return j.name||'';
}

// the shade as a strip for buildPattern: joint strips at every panel boundary (the expression j*W/k
// is kept exactly, so the cut files stay identical)
function lampLayout(){
  const W=circ(), H=P.height, k=P.panels, xs=[];
  for(let j=0;j<=k;j++) xs.push(j*W/k);
  return {W,H,y0:P.border,y1:H-P.border,xs,seam:P.seam,ys:[],ysw:0,solid:[],plants:P.plants||autoLayout()};
}
function generate(){
  if(!window.ClipperLib||!window.d3) return {error:'The geometry libraries did not load. Check your connection and reload the page.'};
  const g=buildPattern(lampLayout());
  if(!g.error) g.crossings=jointCrossings(g.plants);
  return g;
}

/* ---------- flat preview & export ---------- */
// Every join overlaps: each panel carries a full-width strip at both ends,
// and neighbouring panels are glued strip-on-strip.
function panelSpans(){
  const {W}=G, k=P.panels, pw=W/k, ov=P.seam/2, spans=[];
  for(let j=0;j<k;j++) spans.push({lo:j*pw-ov, hi:(j+1)*pw+ov});
  return spans;
}
function panelHoles(sp){
  return P.panels===1&&P.seam===0?G.holesC:boolOp(G.holesC,rectC(sp.lo,-1,sp.hi,G.H+1),ClipperLib.ClipType.ctIntersection);
}
function buildSVG(){
  const {H}=G, spans=panelSpans(), gap=10, TH=spans.length*H+(spans.length-1)*gap;
  const maxW=Math.max(...spans.map(sp=>sp.hi-sp.lo));
  let body='';
  spans.forEach((sp,j)=>{
    const oy=j*(H+gap);
    body+=`<rect x="0" y="${oy}" width="${(sp.hi-sp.lo).toFixed(3)}" height="${H}"/>\n`;
    let d=''; for(const c of panelHoles(sp)) if(c.length>=3) d+=pathOf(fromC(c),-sp.lo,oy);
    if(d) body+=`<path d="${d}"/>\n`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!-- Lampshade: ring diameter ${P.diameter} mm, material ${P.thick} mm, cut circumference ${G.W.toFixed(1)} mm, height ${P.height} mm, seed ${P.seed}. ${P.seam} mm overlap strip at both ends of every panel. Units: mm. -->\n<svg xmlns="http://www.w3.org/2000/svg" width="${maxW.toFixed(3)}mm" height="${TH}mm" viewBox="0 0 ${maxW.toFixed(3)} ${TH}">\n<g fill="none" stroke="#ff0000" stroke-width="0.1">\n${body}</g>\n</svg>\n`;
}
// one panel's outline and cutouts, moved to x = 0 and down by oy
function panelPolys(sp,oy=0){
  const {H}=G, w=sp.hi-sp.lo, polys=[{pts:[[0,oy],[w,oy],[w,oy+H],[0,oy+H]]}];
  for(const c of panelHoles(sp)) if(c.length>=3) polys.push({pts:fromC(c).map(([x,y])=>[x-sp.lo,y+oy])});
  return polys;
}
// the cut file as DXF: same layout as the SVG, panels stacked top to bottom with a 10 mm gap
function buildDXF(){
  const {H}=G, spans=panelSpans(), gap=10, polys=[];
  spans.forEach((sp,j)=>polys.push(...panelPolys(sp,j*(H+gap))));
  return writeDXF({width:Math.max(...spans.map(sp=>sp.hi-sp.lo)),height:spans.length*H+(spans.length-1)*gap,polys});
}
// panel j (from 0) on its own, for cutting one panel per job
function buildPanelDXF(j){
  const sp=panelSpans()[j];
  return writeDXF({width:sp.hi-sp.lo,height:G.H,polys:panelPolys(sp)});
}
