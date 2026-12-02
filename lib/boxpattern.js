/* lib/boxpattern.js: the box's veneer pattern. The four walls are one strip around the box (front,
   right, back, left from the front-left corner), as tall as the closed box; the lid line is a
   horizontal joint strip, so the pattern runs from the box up into the lid. The lid top is a
   separate field of cells. */

// the strip, like the lampshade's frame(): plants stand on the bottom band
function frame(){
  const W=boxDims().W, H=P.height, y0=P.border, y1=H-P.border;
  return {W,H,y0,y1,innerH:y1-y0,treeBase:y1+P.border*0.5,fernBase:y1+Math.min(P.border*0.3,3)};
}

function boxLayout(){
  const d=boxDims(), f=faceRanges(), g=P.web;
  const solid=hwSpec().windows.map(([a,b,c,e])=>[a-g,b-g,c+g,e+g]);
  // the ends of the front and back veneer cover the side veneer's edges (t2 thick): keep them solid when
  // the corner strip alone is too narrow for that
  if(d.t2>P.corner/2) for(const k of [0,2]) solid.push([f[k].x0,0,f[k].x0+d.t2,P.height],[f[k].x1-d.t2,0,f[k].x1,P.height]);
  return {W:d.W,H:P.height,y0:P.border,y1:P.height-P.border,
    xs:[f[0].x0,f[1].x0,f[2].x0,f[3].x0,f[3].x1],seam:P.corner,
    ys:[P.lidH],ysw:2*P.split,solid,plants:P.plants||[]};
}

// plants keep their place on their own face (same fraction of its width) when the box changes size
function rescalePlants(plants,oldP,newP){
  const f0=faceRanges(oldP), f1=faceRanges(newP), W=boxDims(oldP).W;
  for(const pl of plants){
    const x=((pl.x%W)+W)%W, i=Math.max(0,f0.findIndex(f=>x>=f.x0&&x<f.x1));
    const t=(x-f0[i].x0)/(f0[i].x1-f0[i].x0);
    pl.x=Math.round((f1[i].x0+t*(f1[i].x1-f1[i].x0))*10)/10;
  }
  return plants;
}

// plants that run into a hinge or latch window (the veneer is cut away there, so the plant is cut off)
function windowCrossings(plants){
  const {W}=frame(), wins=hwSpec().windows, out=[];
  (plants||[]).forEach((pl,i)=>{
    const b=plantBox(pl);
    if(wins.some(([x0,y0,x1,y1])=>b.y0<y1&&b.y1>y0&&[-W,0,W].some(s=>b.x0<x1+s&&b.x1>x0+s))) out.push(i);
  });
  return out;
}
function topLayout(){
  const d=boxDims();
  return {W:d.Lt,H:d.Dt,y0:P.border,y1:d.Dt-P.border,xs:[0,d.Lt],seam:2*P.border,ys:[],ysw:0,solid:[],plants:[]};
}

// trees whose extent runs into a corner strip (the strip stays solid wood and cuts through them)
function cornerCrossings(plants){
  const {W}=frame(), hw=P.corner/2, xs=faceRanges().map(f=>f.x0), out=[];
  plants.forEach((pl,i)=>{
    if(pl.kind!=='tree') return;
    const b=plantBox(pl);
    if(xs.some(x=>[-W,0,W].some(s=>b.x0<x+s+hw&&b.x1>x+s-hw))) out.push(i);
  });
  return out;
}

/* Random layout: trees on the front and back, ferns and bushes in the gaps and on the sides.
   Everything stays clear of the corner strips and the hinge and latch windows. */
function boxAutoLayout(seed=P.seed){
  const rng=mulberry(seed), seedOf=()=>1+Math.floor(rng()*999999), F=frame();
  const deck=names=>{let d=[],last=''; return ()=>{
    if(!d.length){d=names.slice(); for(let i=d.length-1;i>0;i--){const j=Math.floor(rng()*(i+1)); [d[i],d[j]]=[d[j],d[i]];}
      if(d[d.length-1]===last) [d[0],d[d.length-1]]=[d[d.length-1],d[0]];}
    return last=d.pop();};};
  const treeT=deck(TREE_NAMES), fernT=deck(FERN_NAMES.filter(n=>!FERN_TYPES[n].tall)), bushT=deck(BUSH_NAMES);
  // free stretches of each face, between the corner strips and around the windows
  const m=P.corner/2+2, wins=hwSpec().windows, spans=[];
  for(const f of faceRanges()){
    let cuts=[[f.x0+m,f.x1-m]];
    for(const [w0,,w1] of wins) cuts=cuts.flatMap(([a,b])=>w1<=a||w0>=b?[[a,b]]:[[a,w0-2],[w1+2,b]].filter(([p,q])=>q-p>8));
    for(const [a,b] of cuts) spans.push({face:f.id,a,b,items:[]});
  }
  const pick=(list)=>list.reduce((best,s)=>(s.b-s.a)/(s.items.length+1)>(best.b-best.a)/(best.items.length+1)?s:best);
  const big=spans.filter(s=>s.face==='front'||s.face==='back');
  for(let i=0;i<P.trees;i++){
    const type=P.shape==='mixed'?treeT():P.shape;
    const h=Math.round(F.innerH*(0.7+0.25*rng())*10)/10;
    pick(big.length?big:spans).items.push(normPlant({kind:'tree',type,h,seed:seedOf(),iter:P.iter,angle:P.angle,trunk:P.trunk}));
  }
  const small=[];
  for(let i=0;i<P.ferns;i++){const type=P.fernShape==='mixed'?fernT():P.fernShape;
    small.push(normPlant({kind:'fern',type,seed:seedOf(),fronds:P.fronds,detail:P.fernDetail,stem:P.fernStem,h:P.fernH*(FERN_TYPES[type].hMul||1)}));}
  for(let i=0;i<P.bushes;i++){const type=P.bushShape==='mixed'?bushT():P.bushShape;
    small.push(normPlant({kind:'bush',type,seed:seedOf(),stem:P.bushStem,h:P.bushH*BUSH_TYPES[type].hMul}));}
  // alternate ferns and bushes into the roomiest stretches
  small.sort((p,q)=>(p.kind===q.kind?0:p.kind==='fern'?-1:1));
  const order=[]; for(let i=0,j=Math.ceil(small.length/2);order.length<small.length;i++,j++){if(small[i]&&i<Math.ceil(small.length/2)) order.push(small[i]); if(small[j]) order.push(small[j]);}
  for(const pl of order) pick(spans).items.push(pl);
  // spread each stretch's plants evenly (trees and small plants interleaved), squeezed to fit their share
  const out=[];
  for(const s of spans){
    const trees=s.items.filter(p=>p.kind==='tree'), rest=s.items.filter(p=>p.kind!=='tree'), list=[];
    while(trees.length||rest.length){ if(rest.length) list.push(rest.shift()); if(trees.length) list.push(trees.shift()); }
    const share=(s.b-s.a)/(list.length||1);
    list.forEach((pl,j)=>{
      pl.x=Math.round((s.a+share*(j+0.5))*10)/10;
      const b=plantBox(pl), w=b.x1-b.x0, room=share-2;
      if(w>room) pl.width=Math.max(30,Math.floor(pl.width*room/w));
      // still too wide (squeeze limit): a tree gets shorter until it fits
      for(let k=0;k<12&&pl.kind==='tree';k++){const bb=plantBox(pl); if(bb.x1-bb.x0<=room) break; pl.h=Math.round(pl.h*0.85*10)/10;}
      out.push(pl);
    });
  }
  // keep the list in strip order
  return out.sort((p,q)=>p.x-q.x);
}

function buildBox(){
  const d=boxDims(); if(d.error) return {error:d.error};
  const hs=hwSpec(); if(hs.error) return {error:hs.error};
  const g=buildPattern(boxLayout()); if(g.error) return g;
  g.top=buildPattern(topLayout());
  if(g.top.error) return g.top;
  g.crossings=cornerCrossings(g.plants);
  return g;
}

/* The nine veneer faces cut from the strip and the lid top, each in its own coordinates (y down):
   id, w, h, holes (cut-out polygons), windows (hardware cut-outs), grain ('v' along h, 'h' along w). */
function faces(g=G){
  const d=boxDims(), wins=hwSpec().windows, out=[], CT=ClipperLib.ClipType;
  const clip=(paths,x0,y0,x1,y1)=>boolOp(paths,rectC(x0,y0,x1,y1),CT.ctIntersection).map(p=>fromC(p).map(([x,y])=>[x-x0,y-y0]));
  for(const f of faceRanges()){
    for(const [part,y0,y1] of [['lid',0,P.lidH],['box',P.lidH,P.height]]){
      const windows=[];
      for(const [a,b,c,e] of wins){
        const xa=Math.max(a,f.x0),xb=Math.min(c,f.x1),ya=Math.max(b,y0),yb=Math.min(e,y1);
        if(xb>xa&&yb>ya) windows.push([xa-f.x0,ya-y0,xb-f.x0,yb-y0]);
      }
      out.push({id:f.id+'-'+part,w:f.id==='front'||f.id==='back'?d.Lf:d.D,h:part==='lid'?P.lidH:P.height-P.lidH,holes:clip(g.holesC,f.x0,y0,f.x1,y1),windows,grain:'v'});
    }
  }
  out.push({id:'top',w:d.Lt,h:d.Dt,holes:g.top.holesC.map(fromC),windows:[],grain:'h'});
  return out;
}
