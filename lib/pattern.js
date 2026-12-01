/* lib/pattern.js: plants + Voronoi cells + clean-up into cut paths. */
/* buildPattern(layout) works on one strip W wide and H tall that wraps at W:
   xs: vertical joint-strip centres, ascending, xs[0]=0 ... xs[k]=W (the strip at 0 also covers W);
   seam: their width (0 = no strips, the pattern wraps seamlessly);
   ys: horizontal strip centres, each ysw tall (the box's lid line);
   solid: extra [x0,y0,x1,y1] rectangles kept solid (hardware windows);
   plants: the plant records. Cells end in a straight edge beside every strip. */
function buildPattern(layout){
  if(!window.ClipperLib||!window.d3) return {error:'The geometry libraries did not load. Check your connection and reload the page.'};
  const CT=ClipperLib.ClipType;
  const rng=mulberry(P.seed);
  const {W,H,y0,y1}=layout, innerH=y1-y0, seam=layout.seam||0, xsB=layout.xs||[0,W];
  const ys=layout.ys||[], ysw=layout.ysw||0, solid=layout.solid||[];
  if(!(seam>0)&&ys.length) return {error:'Horizontal strips need joint strips (seam > 0).'};
  if(innerH<10) return {error:'The solid bands leave no room for a pattern. Reduce the band or increase the height.'};
  const near=Math.min(P.near,P.bg), bg=P.bg;

  /* trees */
  const groups=new Map(); // quantized width -> polylines
  const sampleMap=new Map();
  function addPlant(seg,desc,tx,ty,sc,fx,maxW,minW){
    let root=1; for(let i=0;i<desc.length;i++) if(seg[i].parent<0&&desc[i]>root) root=desc[i];
    let minX=Infinity,maxX=-Infinity; for(const g of seg){const X=tx+g.x1*sc*fx; if(X<minX)minX=X; if(X>maxX)maxX=X;}
    const shifts=[0]; if(minX<0) shifts.push(W); if(maxX>W) shifts.push(-W);
    const polyOf=new Int32Array(seg.length).fill(-1), lines=[], lineW=[];
    for(let i=0;i<seg.length;i++){
      const g=seg[i], w=Math.max(minW,maxW*(g.wk||Math.pow(desc[i]/root,0.5)));
      const q=Math.round(w*4)/4;
      const X0=tx+g.x0*sc*fx, Y0=ty+g.y0*sc, X1=tx+g.x1*sc*fx, Y1=ty+g.y1*sc;
      const p=g.parent; let li=-1;
      if(p>=0 && lineW[polyOf[p]]===q && lines[polyOf[p]].last===p) li=polyOf[p];
      if(li<0){li=lines.length; lines.push({pts:[[X0,Y0]],last:-1}); lineW.push(q);}
      lines[li].pts.push([X1,Y1]); lines[li].last=i; polyOf[i]=li;
      const sk=Math.floor(X1/2.5)+','+Math.floor(Y1/2.5), old=sampleMap.get(sk);
      if(!old||old[2]<q/2) sampleMap.set(sk,[X1,Y1,q/2]);
    }
    for(let li=0;li<lines.length;li++){
      const arr=groups.get(lineW[li])||groups.set(lineW[li],[]).get(lineW[li]);
      for(const sh of shifts) arr.push(toC(lines[li].pts.map(p=>[p[0]+sh,p[1]])));
    }
  }
  const plants=layout.plants||[];
  for(const pl of plants){
    const sh=plantShape(pl); if(!sh.seg.length) continue;
    const x=((pl.x%W)+W)%W;
    addPlant(sh.seg,sh.desc,x,sh.ty,sh.sc,sh.fx,sh.maxW,P.twig);
  }
  let tree=[];
  for(const [w,paths] of groups) tree=tree.concat(offsetC(paths,w/2,true));
  tree=boolOp(tree,null,CT.ctUnion);
  const samples=[...sampleMap.values()];
  const tboxes=tree.map(p=>ClipperLib.Clipper.GetBounds([p]));

  /* sample grid for distance-to-tree */
  const cell=Math.max(4,near), GX=Math.max(1,Math.floor(W/cell)), cw=W/GX;
  const wdx=dx=>dx-W*Math.round(dx/W), key=(gx,gy)=>(((gx%GX)+GX)%GX)+','+gy;
  const tgrid=new Map();
  samples.forEach((s,i)=>{const sx=((s[0]%W)+W)%W; const k=key(Math.floor(sx/cw),Math.floor(s[1]/cell)); (tgrid.get(k)||tgrid.set(k,[]).get(k)).push(i);});
  const reach=bg+P.trunk;
  function treeDist(x,y){
    const gx=Math.floor(x/cw), gy=Math.floor(y/cell), R=Math.ceil(reach/Math.min(cw,cell)); let best=reach;
    for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++){const arr=tgrid.get(key(gx+i,gy+j)); if(!arr) continue;
      for(const k of arr){const s=samples[k]; const d=Math.hypot(wdx(s[0]-x),s[1]-y)-s[2]; if(d<best) best=d;}}
    return best;
  }

  /* Voronoi sites */
  let cellsC=[], skipped=0;
  if(P.style!=='glow'){
    const sites=[], sgrid=new Map();
    function crowded(x,y,r){
      const gx=Math.floor(x/cw), gy=Math.floor(y/cell), R=Math.ceil(r/Math.min(cw,cell));
      for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++){const arr=sgrid.get(key(gx+i,gy+j)); if(!arr) continue;
        for(const k of arr){const s=sites[k]; const dx=wdx(s[0]-x), dy=s[1]-y; if(dx*dx+dy*dy<r*r) return true;}}
      return false;
    }
    const attempts=Math.ceil(30*W*innerH/(near*bg));
    for(let i=0;i<attempts;i++){
      const x=rng()*W, y=y0+rng()*innerH;
      if(crowded(x,y,near)) continue;
      const d=treeDist(x,y);
      if(d<near*0.3) continue;
      const f=Math.min(1,Math.max(0,d/bg)), r=near+(bg-near)*f*f*(3-2*f);
      if(crowded(x,y,r)) continue;
      sites.push([x,y]); const k=key(Math.floor(x/cw),Math.floor(y/cell)); (sgrid.get(k)||sgrid.set(k,[]).get(k)).push(sites.length-1);
    }
    // one Voronoi diagram per stretch between joint strips, bounded by the strip edges, so cells end
    // in a clean straight edge (web/2 from the strip) instead of leaving slivers where a strip cuts them.
    // Without strips the pattern wraps: sites are copied at x +/- W and cells are clipped to [0, W].
    function voronoiCells(pts,box,own,clip){
      if(pts.length<1) return;
      const vor=d3.Delaunay.from(pts).voronoi(box);
      for(let j=0;j<pts.length;j++){
        const poly=vor.cellPolygon(j); if(!poly) continue; poly.pop();
        let mn=Infinity,mx=-Infinity; for(const p of poly){mn=Math.min(mn,p[0]);mx=Math.max(mx,p[0]);}
        if(mx<=0||mn>=W) continue;
        const ins=inset(poly,P.web/2);
        if(ins.length<3||area(ins)<4){ if(j<own) skipped++; continue; }
        let r=roundPoly(ins,P.round); if(clip){r=clipHalf(r,1,0,0); r=clipHalf(r,-1,0,-W);}
        if(r.length>=3) cellsC.push(toC(r));
      }
    }
    if(seam>0){
      const hw=seam/2, bands=[];
      let ya=y0; for(const yc of ys.slice().sort((a,b)=>a-b)){bands.push([ya,yc-ysw/2]); ya=yc+ysw/2;} bands.push([ya,y1]);
      for(let j=0;j<xsB.length-1;j++){
        const lo=xsB[j]+hw, hi=xsB[j+1]-hw; if(hi-lo<P.web*2) continue;
        for(const [ba,bb] of bands){
          if(bb-ba<P.web*2) continue;
          const sub=sites.filter(([x,y])=>x>lo&&x<hi&&(bands.length===1||(y>ba&&y<bb)));
          voronoiCells(sub,[lo,ba,hi,bb],sub.length,false);
        }
      }
    }else if(sites.length){
      voronoiCells(sites.concat(sites.map(([x,y])=>[x-W,y]),sites.map(([x,y])=>[x+W,y])),[-W,y0,2*W,y1],sites.length,true);
    }
  }

  /* combine trees and cells */
  const inner=rectC(0,y0,W,y1);
  const treeIn=boolOp(tree,inner,CT.ctIntersection);
  const m=Math.min(0.8,P.web*0.3), opening=paths=>offsetC(offsetC(paths,-m),m);
  let holesC;
  // only cells that touch a tree need boolean work
  const pad=(P.web+1)*CS, touch=[], free=[];
  for(const c of cellsC){
    const b=ClipperLib.Clipper.GetBounds([c]);
    (tboxes.some(t=>b.left<t.right+pad&&b.right>t.left-pad&&b.top<t.bottom+pad&&b.bottom>t.top-pad)?touch:free).push(c);
  }
  if(P.style==='silhouette') holesC=free.concat(opening(boolOp(touch,tree,CT.ctDifference)));
  else if(P.style==='glowlace') holesC=free.concat(opening(boolOp(touch,offsetC(tree,P.web),CT.ctDifference)),treeIn);
  else holesC=treeIn;
  // solid vertical strips centred on every seam (panel joins and the wrap-around join),
  // horizontal strips across the whole width, and solid windows
  if(seam>0||solid.length){
    const strips=[], hw=seam/2;
    if(seam>0){
      for(let j=0;j<xsB.length-1;j++){const x=xsB[j]; strips.push(...rectC(x-hw,-1,x+hw,H+1));}
      strips.push(...rectC(W-hw,-1,W+1,H+1));
      for(const yc of ys) strips.push(...rectC(-1,yc-ysw/2,W+1,yc+ysw/2));
    }
    for(const [a,b,c,d] of solid) strips.push(...rectC(a,b,c,d));
    const xs=strips.map(r=>[r[0].X,r[1].X,r[0].Y,r[2].Y]), hit=[], keep=[];
    for(const h of holesC){const b=ClipperLib.Clipper.GetBounds([h]); (xs.some(([l,r,t,bt])=>b.left<r&&b.right>l&&b.top<bt&&b.bottom>t)?hit:keep).push(h);}
    // holes with inner rings stay grouped by running the difference on all touching paths at once
    let cut=offsetC(offsetC(boolOp(hit,strips,CT.ctDifference),-m),m);
    // the opening's rounding can creep a hair back over a strip; box strips and windows must stay
    // exactly clear (only then, so lampshade files stay as they were)
    if(ys.length||solid.length) cut=boolOp(cut,strips,CT.ctDifference);
    holesC=keep.concat(cut);
  }
  const minA=4*CS*CS;
  holesC=holesC.filter(p=>Math.abs(ClipperLib.Clipper.Area(p))>=minA);
  let net=0; for(const p of holesC) net+=ClipperLib.Clipper.Area(p);
  return {W,H,y0,y1,holesC,holes:holesC.map(fromC),skipped,openPct:100*Math.abs(net)/(CS*CS)/(W*H),plants};
}
