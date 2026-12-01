/* lib/plants.js: tree, fern and bush growth and plant records. The app defines frame() and P. */
// Tree types. Each is an L-system plus how the turtle bends while drawing:
// angle: multiplier on the branch-angle slider, trop: pull toward vertical,
// weep: pull toward the ground for side branches, F: how F rewrites,
// kink: random bend at every step, for crooked branches.
const TREE_TYPES={
  upright:  {rules:{X:[['F[+X][-X]FX',1]]}},
  leaning:  {rules:{X:[['F-[[X]+X]+F[+FX]-X',1]]}, angle:0.85},
  bushy:    {rules:{X:[['F[+X]F[-X]+X',1],['F[-X]F[+X]-X',1]]}},
  spreading:{rules:{X:[['F[+X][-X]FX',1],['F[++X][-X]FX',0.5],['F[+X][--X]FX',0.5]]}, angle:1.55, trop:0.005},
  weeping:  {axiom:'FFFFFA', rules:{A:[['F[+B][-B]A',1]], B:[['F[-C]B',1],['F[+C]B',1],['FB',1.3]], C:[['FC',1]]}, F:'F', iterMul:2.2, angle:1.9, bend:[0.02,0.09,0.4]},
  conifer:  {axiom:'FFFA', rules:{A:[['FF[+B][-B]A',1]], B:[['F[+C][-C]B',1]], C:[['F',1]]}, F:'F', iterMul:3, angle:2.6, droop:0.035, twigAngle:0.45},
  // oak: short trunk splitting low into a few heavy, wide-spreading limbs, crooked twigs, broad crown
  oak:      {axiom:'FFFA', rules:{A:[['F[++B][--B]B',1],['F[++B]F[--B][B]',1]], B:[['FF[+C][-C]B',1],['F[-C]F[+C]B',1],['FB',0.5]], C:[['F[+C]FC',1],['F[-C]FC',1],['FFC',0.6],['F[+C][-C]',0.4]]}, F:'F', iterMul:1.5, angle:1.25, trop:0.035, kink:0.45},
};
const TREE_NAMES=['upright','leaning','bushy','spreading','weeping','conifer','oak'];

function growTree(rng,iter,shape,angle){
  const T=TREE_TYPES[shape]||TREE_TYPES.upright;
  const pickers={};
  for(const k in T.rules){const rs=T.rules[k], tot=rs.reduce((a,r)=>a+r[1],0);
    pickers[k]=()=>{let r=rng()*tot; for(const [s,w] of rs){if((r-=w)<=0) return s;} return rs[0][0];};}
  const fRule=T.F||'FF', n=Math.round(iter*(T.iterMul||1));
  let s=T.axiom||'X';
  for(let k=0;k<n;k++){let o=''; for(const ch of s){ o+= pickers[ch]?pickers[ch](): ch==='F'?fRule:ch; } s=o; if(s.length>600000) break;}
  const ang=angle*Math.PI/180*(T.angle||1), mirror=rng()<0.5?1:-1, UP=-Math.PI/2, DOWN=Math.PI/2;
  const seg=[], stack=[]; let x=0,y=0,a=UP,cur=-1;
  for(const ch of s){
    if(ch==='F'){
      const depth=stack.length, turn=(t,k)=>{a+=Math.atan2(Math.sin(t-a),Math.cos(t-a))*k;};
      // ground is y = 0: drooping branches that reach it run along it instead of going below the base
      const nx=x+Math.cos(a), ny=depth>=1?Math.min(0,y+Math.sin(a)):y+Math.sin(a);
      seg.push({x0:x,y0:y,x1:nx,y1:ny,parent:cur}); cur=seg.length-1; x=nx;y=ny;
      if(T.bend){ if(depth===0) turn(UP,T.bend[0]); else turn(DOWN,T.bend[Math.min(depth,T.bend.length-1)]); }
      else if(T.droop&&depth>=1) turn(DOWN,T.droop);
      else turn(UP,T.trop??0.02);
      if(T.kink) a+=(rng()-0.5)*T.kink;
      if(depth>=1&&y>-1.5&&Math.sin(a)>0) turn(Math.cos(a)>=0?0:Math.PI,0.5);
    }
    else if(ch==='+'||ch==='-'){
      // conifer twigs (third level) branch at a narrower angle than the main limbs
      const k=(T.twigAngle&&stack.length>=2)?T.twigAngle:1;
      a+=(ch==='+'?1:-1)*mirror*ang*k*(0.8+0.4*rng());
    }
    else if(ch==='[') stack.push([x,y,a,cur]);
    else if(ch===']') [x,y,a,cur]=stack.pop();
  }
  // pipe model: branch thickness follows how much tree it carries
  const desc=new Float64Array(seg.length).fill(1);
  for(let i=seg.length-1;i>=0;i--){const p=seg[i].parent; if(p>=0) desc[p]+=desc[i];}
  return {seg,desc,type:shape};
}

// Fern types. spread: default frond angle, outermost frond from vertical (degrees; each plant can
// override it with its own angle), curl: how much fronds arch outward,
// outline: leaflet length along a frond (u = 0 at the first leaflet, 1 at the tip), bare: leafless
// stalk at the frond base, lenMul: open frond length relative to the height,
// hMul: usual height relative to the fern-height default.
// pinLen, pinAng, pinCurl: leaflet length (times the frond), angle off the midrib and bend;
// opposite: leaflets in pairs, every: leaflets only on every n-th node. strap: whole undivided leaves; croziers: some fronds still rolled up;
// crown: fronds on a trunk; fans: wiry stems with fan-shaped leaflets; tall: packs like a tree.
const LANCE=u=>Math.pow(Math.sin(Math.PI*Math.pow(u,0.6)),0.8);
const FERN_TYPES={
  lady:       {spread:31.5,curl:1.5,outline:LANCE},
  ostrich:    {spread:17,curl:0.6,outline:u=>Math.pow(Math.sin(Math.PI*Math.pow(u,1.9)),0.8),bare:0.08,lenVar:0.06,hMul:1.1},
  hartstongue:{spread:46,curl:1.1,strap:true},
  fiddlehead: {spread:43,curl:0.9,outline:LANCE,croziers:true,lenMul:0.75},
  treefern:   {spread:97.5,outline:LANCE,crown:true,hMul:1.9,tall:true},
  maidenhair: {spread:34.5,curl:2.2,fans:true},
  bracken:    {spread:7,curl:0.2,outline:u=>Math.pow(1-u,0.9),bare:0.4,pinLen:0.45,pinAng:1.25,pinCurl:0.35,opposite:true,every:2,maxFronds:2,hMul:1.6,tall:true},
};
// types with fine leaflets running across the grain
const FINE_FERNS=['maidenhair','bracken'];
const FERN_NAMES=Object.keys(FERN_TYPES);
const FERN_LABELS={lady:'Lady fern',ostrich:'Ostrich fern',hartstongue:'Hart’s tongue',fiddlehead:'Fiddleheads',treefern:'Tree fern',maidenhair:'Maidenhair',bracken:'Bracken'};

function growFern(rng,f){
  // parametric L-system for a fern clump: frond -> pinnae -> pinnules
  const T=FERN_TYPES[f.type]||FERN_TYPES.lady, seg=[], fan=(f.angle??T.spread)*Math.PI/180;
  // wk: an explicit width (times the stem width) for parts the pipe model would make too thin
  // ground is y = 0: fronds curling down run along it instead of going below the base
  const put=(x,y,nx,ny,parent,wk)=>{const s={x0:x,y0:Math.min(0,y),x1:nx,y1:Math.min(0,ny),parent}; if(wk) s.wk=Math.max(wk,0.01); seg.push(s); return seg.length-1;};
  function axis(x,y,a,len,order,parent,curlTotal,bare,o){
    o=o||{};
    const spacing=order>=2?Math.max(4.5,P.twig*2.2):Math.max(3,P.twig*1.6);
    const n=order===0?1:Math.max(4,Math.min(40,Math.round(len/spacing)));
    const step=len/n, curl=curlTotal/n;
    for(let i=0;i<n;i++){
      const nx=x+Math.cos(a)*step, ny=y+Math.sin(a)*step;
      parent=put(x,y,nx,ny,parent); x=nx; y=ny; a+=curl;
      if(order===0) continue;
      const t=(i+1)/n; if(t<=bare||i===n-1||(o.every&&i%o.every)) continue;
      const u=(t-bare)/(1-bare), shape=(o.outline||LANCE)(u);
      for(const side of o.opposite?[-1,1]:[i%2?1:-1]){
        const L=len*(order>=2?0.24:(o.pinLen||0.32))*Math.max(0.12,shape)*(0.9+0.2*rng());
        if(L<P.twig*1.8) continue;
        axis(x,y,a+side*((o.pinAng||1.1)+0.12*rng()),L,order-1,parent,side*(o.pinCurl??-0.3),0.1);
      }
    }
  }
  // undivided leaf: narrow stalk, quick heart-shaped widening, long parallel blade, pointed tip
  function strap(x,y,a,len,curlTotal,wavy){
    const n=Math.max(12,Math.round(len/3)), step=len/n, curl=curlTotal/n; let parent=-1;
    for(let i=0;i<n;i++){
      const u=(i+0.5)/n, nx=x+Math.cos(a)*step, ny=y+Math.sin(a)*step;
      let wk=0.8;
      if(u>0.18){const v=(u-0.18)/0.82; wk=3.4*Math.pow(Math.min(1,v/0.12),0.5)*(v<0.62?1:Math.pow((1-v)/0.38,0.8)); if(wavy) wk*=1+0.12*Math.sin(v*Math.PI*5);}
      parent=put(x,y,nx,ny,parent,wk); x=nx; y=ny; a+=curl;
    }
  }
  // fiddlehead: a stalk that rolls into a tightening spiral (constant turn, shrinking steps)
  function crozier(x,y,a,len,side){
    const n=Math.max(6,Math.round(len*0.55/3)), st=len*0.55/n; let parent=-1;
    for(let i=0;i<n;i++){const nx=x+Math.cos(a)*st, ny=y+Math.sin(a)*st; parent=put(x,y,nx,ny,parent,1-0.4*i/n); x=nx; y=ny; a+=side*0.25/n;}
    const dt=0.3, nk=Math.ceil(2.1*Math.PI/dt); let s=len*0.2*dt;
    for(let k=0;k<nk;k++){const nx=x+Math.cos(a)*s, ny=y+Math.sin(a)*s; parent=put(x,y,nx,ny,parent,0.6*(1-0.5*k/nk)); x=nx; y=ny; a+=side*dt; s*=0.93;}
  }
  // maidenhair leaflet: a short stalk opening into a fan of three strokes
  function fanLeaf(x,y,a,size,parent){
    const sx=x+Math.cos(a)*size*0.25, sy=y+Math.sin(a)*size*0.25;
    parent=put(x,y,sx,sy,parent,0.5);
    for(const d of [-0.65,0,0.65]){
      const b=a+d, mx=sx+Math.cos(b)*size*0.35, my=sy+Math.sin(b)*size*0.35;
      const q=put(sx,sy,mx,my,parent,0.6);
      put(mx,my,mx+Math.cos(b)*size*0.4,my+Math.sin(b)*size*0.4,q,0.85);
    }
  }
  // maidenhair frond: a wiry arching stem with alternate leaflets, on side stalks when detail is 2
  function wiry(x,y,a,len,curlTotal,detail){
    const n=Math.max(6,Math.round(len/9)), step=len/n, size=Math.max(P.twig*3,len*0.11);
    // the stalk rises steeply and turns out to the frond's direction, then the blade arches over;
    // arching tips stay clear of the ground, with room for the leaflets hanging below them
    const clear=Math.max(len*0.25,size*1.8), ns=Math.max(2,Math.round(n*0.35)), a0=a, bend=curlTotal/(n-ns);
    a=-Math.PI/2+(a0+Math.PI/2)*0.4;
    const turnOut=(a0-a)/ns;
    let parent=-1;
    for(let i=0;i<n;i++){
      const nx=x+Math.cos(a)*step, ny=y+Math.sin(a)*step;
      parent=put(x,y,nx,ny,parent,0.6); x=nx; y=ny;
      if(i<ns) a+=turnOut;
      else if(y>-clear&&Math.sin(a)>0){const lvl=Math.cos(a)>=0?-0.15:Math.PI+0.15; a+=Math.atan2(Math.sin(lvl-a),Math.cos(lvl-a))*0.6;}
      else a+=bend;
      const t=(i+1)/n; if(t<0.3) continue;
      const side=i%2?1:-1, sz=size*(0.55+0.45*LANCE((t-0.3)/0.7))*(0.9+0.2*rng());
      if(detail<2||t>0.85){fanLeaf(x,y,a+side*0.9,sz,parent); continue;}
      // a side stalk with a leaflet partway along and one at its end
      let px=x,py=y,pa=a+side*1.0,pp=parent;
      for(let k=0;k<2;k++){
        const qx=px+Math.cos(pa)*sz*1.3, qy=py+Math.sin(pa)*sz*1.3; pp=put(px,py,qx,qy,pp,0.5);
        px=qx; py=qy; pa+=side*0.3;
        fanLeaf(px,py,k?pa:pa-side*0.9,sz*0.8,pp);
      }
    }
  }
  if(T.crown){
    // tree fern: a slender trunk, then a crown of arching fronds that droop at the sides
    const th=f.h*0.55, n=Math.max(8,Math.round(th/4)), st=th/n, lean=(rng()-0.5)*0.25/n;
    let x=0,y=0,a=-Math.PI/2,p=-1;
    for(let i=0;i<n;i++){const nx=x+Math.cos(a)*st, ny=y+Math.sin(a)*st; p=put(x,y,nx,ny,p,2.6-0.6*i/n); x=nx; y=ny; a+=lean;}
    const k=f.fronds+2;
    for(let j=0;j<k;j++){
      const spread=(j/(k-1))*2-1, fa=-Math.PI/2+spread*fan+(rng()-0.5)*0.15;
      const len=f.h*0.5*(1-0.25*Math.abs(spread))*(0.85+0.3*rng());
      axis(x,y,fa,len,f.detail,-1,spread*1.6*(0.8+0.4*rng()),0.15,T);
    }
  } else {
    const coils=T.croziers?(f.fronds<=1?1:Math.max(1,Math.round(f.fronds/2))):0, k=Math.min(T.maxFronds||9,f.fronds)-coils;
    const lv=T.lenVar??0.15;
    for(let j=0;j<k;j++){
      const spread=k===1?0:(j/(k-1))*2-1;
      const a=-Math.PI/2+spread*fan+(rng()-0.5)*0.2;
      const len=f.h*(T.lenMul||1)*(1-0.2*Math.abs(spread))*(1-lv+2*lv*rng());
      const curl=spread*T.curl*(0.8+0.4*rng())+(rng()-0.5)*0.3;
      if(T.strap) strap(0,0,a,len,curl,f.detail>=2);
      else if(T.fans) wiry(0,0,a,len,curl,f.detail);
      else axis(0,0,a,len,f.detail,-1,curl,T.bare??0.2,T);
    }
    for(let j=0;j<coils;j++){
      const side=j%2?1:-1, a=-Math.PI/2+side*(0.12+0.2*rng());
      crozier(0,0,a,f.h*(0.8+0.2*rng()),side);
    }
  }
  const desc=new Float64Array(seg.length).fill(1);
  for(let i=seg.length-1;i>=0;i--){const p=seg[i].parent; if(p>=0) desc[p]+=desc[i];}
  return {seg,desc};
}

// Bush types. spread: default stem angle, outermost stem from vertical (degrees), stems: usual
// number of stems, hMul: usual height relative to the bush-height default.
const BUSH_TYPES={
  shrub:   {spread:55,stems:5,hMul:1},
  lavender:{spread:28,stems:9,hMul:0.9},
  grass:   {spread:40,stems:9,hMul:1.1},
  berry:   {spread:35,stems:4,hMul:1.1},
  rose:    {spread:40,stems:4,hMul:1.2},
};
const BUSH_NAMES=Object.keys(BUSH_TYPES);
const BUSH_LABELS={shrub:'Round shrub',lavender:'Lavender',grass:'Grass tuft',berry:'Berry bush',rose:'Wild rose'};

function growBush(rng,b){
  // stems follow the pipe model; leaves, buds, berries and petals carry explicit widths
  const seg=[], k=b.stems, h=b.h, fan=b.angle*Math.PI/180, bloom=b.detail>=2, UP=-Math.PI/2;
  const mm=w=>w/b.stem; // absolute width in mm -> times the stem width
  // ground is y = 0: nothing goes below the base
  const put=(x,y,nx,ny,parent,wk)=>{const s={x0:x,y0:Math.min(0,y),x1:nx,y1:Math.min(0,ny),parent}; if(wk) s.wk=Math.max(wk,0.01); seg.push(s); return seg.length-1;};
  const toUp=(a,k)=>a+Math.atan2(Math.sin(UP-a),Math.cos(UP-a))*k;
  const spr=j=>k===1?0:(j/(k-1))*2-1, stemA=j=>UP+spr(j)*fan+(rng()-0.5)*0.15;
  // pointed oval leaf (or petal): three strokes, widest in the middle
  function leaf(x,y,a,len,wide,parent){
    const st=len/3;
    for(const w of [0.5,1,0.55]){const nx=x+Math.cos(a)*st, ny=y+Math.sin(a)*st; parent=put(x,y,nx,ny,parent,mm(wide*w)); x=nx; y=ny;}
  }
  const dot=(x,y,r,parent)=>put(x,y,x+0.01,y,parent,mm(2*r));
  const flower=(x,y,r,parent)=>{for(let i=0;i<5;i++) leaf(x,y,UP+i*2*Math.PI/5,r,Math.max(P.twig*1.3,r*0.75),parent);};
  // a stem that rises, turns out to its own direction, then arches over without touching the ground.
  // at(x,y,a,t,parent) runs after every step; wk(t) gives an explicit width, or none for the pipe model.
  function cane({a0,len,curl,n,rise,wk,at}){
    let x=0,y=0,a=UP+(a0-UP)*(rise?0.5:1),parent=-1;
    const ns=rise?Math.max(1,Math.round(n*rise)):0, out=ns?(a0-a)/ns:0, bend=curl/Math.max(1,n-ns), st=len/n, clear=len*0.12;
    for(let i=0;i<n;i++){
      const nx=x+Math.cos(a)*st, ny=y+Math.sin(a)*st; parent=put(x,y,nx,ny,parent,wk&&wk(i/n)); x=nx; y=ny;
      if(i<ns) a+=out;
      else if(y>-clear&&Math.sin(a)>0){const lv=Math.cos(a)>=0?-0.1:Math.PI+0.1; a+=Math.atan2(Math.sin(lv-a),Math.cos(lv-a))*0.6;}
      else a+=bend+(rng()-0.5)*0.08;
      if(at) at(x,y,a,(i+1)/n,parent);
    }
    return {x,y,a,parent};
  }
  if(b.type==='lavender'){
    // thin straight stems from a tight base; narrow leaves low down, and with blooms a spike of buds on top
    for(let j=0;j<k;j++){
      const len=h*(1-0.25*Math.abs(spr(j)))*(0.85+0.3*rng()), n=Math.max(8,Math.round(len/3)); let bud=0;
      cane({a0:stemA(j),len,curl:0,n,rise:0,wk:()=>mm(P.twig),at:(x,y,a,t,p)=>{
        if(j%2===0&&t>0.18&&t<0.42&&Math.round(t*n)%4===0){const L=Math.max(P.twig*2.5,h*0.09); for(const s of [-1,1]) leaf(x,y,a+s*0.5,L,P.twig*1.1,p);}
        if(bloom&&t>0.62){const r=Math.max(P.twig*0.6,h*0.022*(1-0.5*(t-0.62)/0.38)), s=(bud++%2)?1:-1; dot(x+Math.cos(a+s*1.2)*r*0.6,y+Math.sin(a+s*1.2)*r*0.6,r,p);}
      }});
    }
  } else if(b.type==='grass'){
    // tapered blades arching outward; with blooms, a few taller stalks carry drooping seed plumes
    const wb=Math.max(P.twig*1.4,h*0.035);
    for(let j=0;j<k;j++){
      const s=spr(j), len=h*(1-0.3*Math.abs(s))*(0.8+0.4*rng());
      cane({a0:stemA(j),len,curl:s*1.6*(0.7+0.6*rng()),n:Math.max(10,Math.round(len/3)),rise:0,wk:t=>mm(wb*(1-0.75*t))});
    }
    if(bloom) for(let j=0,m=Math.max(1,Math.round(k/4));j<m;j++){
      const len=h*(1.05+0.2*rng()), n=Math.max(10,Math.round(len/3));
      cane({a0:UP+(m===1?0:(j/(m-1))*2-1)*fan*0.5,len,curl:(rng()-0.5)*0.5,n,rise:0,wk:()=>mm(P.twig),at:(x,y,a,t,p)=>{
        if(t<0.72) return;
        for(const s of [-1,1]){const L=Math.max(P.twig*2,h*0.07)*(1.2-t*0.5), da=a+s*2.4, q=put(x,y,x+Math.cos(da)*L,y+Math.sin(da)*L,p,mm(P.twig)); void q;}
      }});
    }
  } else if(b.type==='berry'){
    // open, twiggy bush: zigzag stems that fork a few times, a leaf at every fork, a pair at every tip,
    // and with blooms a cluster of round berries hanging from each tip
    const L=Math.max(P.twig*2.6,h*0.09), r=Math.max(P.twig*1.15,h*0.03);
    const twig=(x,y,a,len,depth,parent)=>{
      const n=Math.max(2,Math.round(len/5)), st=len/n;
      for(let i=0;i<n;i++){const nx=x+Math.cos(a)*st, ny=y+Math.sin(a)*st; parent=put(x,y,nx,ny,parent); x=nx; y=ny; a=toUp(a+(rng()-0.5)*0.5,0.05);}
      if(depth===0){
        for(const s of [-1,1]) leaf(x,y,a+s*0.6,L,Math.max(P.twig*1.4,L*0.5),parent);
        if(bloom&&rng()<0.45) for(let q=0;q<3;q++){const ba=Math.PI/2+(q-1)*0.55, bx=x+Math.cos(ba)*r*3, by=y+Math.sin(ba)*r*3; dot(bx,by,r,put(x,y,bx,by,parent,mm(P.twig*0.5)));}
        return;
      }
      const side=rng()<0.5?1:-1;
      leaf(x,y,a+side*1.1,L*0.9,Math.max(P.twig*1.4,L*0.45),parent);
      for(const s of [-1,1]) twig(x,y,a+s*(0.4+0.25*rng()),len*(0.6+0.15*rng()),depth-1,parent);
    };
    for(let j=0;j<k;j++) twig(0,0,stemA(j),h*0.42*(1-0.2*Math.abs(spr(j))),3,-1);
  } else if(b.type==='rose'){
    // arching canes with three-leaflet leaves; with blooms, five-petal flowers open at the cane tips
    for(let j=0;j<k;j++){
      const s=spr(j); let node=0;
      const end=cane({a0:stemA(j),len:h*(1.05-0.2*Math.abs(s))*(0.85+0.3*rng()),curl:s*1.8+(rng()-0.5)*0.4,n:Math.max(10,Math.round(h/6)),rise:0.35,at:(x,y,a,t,p)=>{
        if(t<0.25||t>0.9||(node++%2)) return;
        const side=(node%4)>1?1:-1, L=h*0.07+P.twig, sa=a+side*0.8;
        const sx=x+Math.cos(sa)*L*0.6, sy=y+Math.sin(sa)*L*0.6, q=put(x,y,sx,sy,p,mm(P.twig*0.6));
        for(const d of [-0.7,0,0.7]) leaf(sx,sy,sa+d,L,Math.max(P.twig*1.2,L*0.45),q);
      }});
      if(bloom) flower(end.x,end.y,Math.max(P.twig*2.2,h*0.07),end.parent);
    }
  } else {
    // round shrub: forking twigs; every tip carries a small cluster of leaves, so the outline fills into a dome
    const fork=(x,y,a,len,depth,parent)=>{
      const n=Math.max(2,Math.round(len/4)), st=len/n;
      for(let i=0;i<n;i++){const nx=x+Math.cos(a)*st, ny=y+Math.sin(a)*st; parent=put(x,y,nx,ny,parent); x=nx; y=ny; a=toUp(a+(rng()-0.5)*0.2,0.03);}
      if(depth===0){
        const L=Math.max(P.twig*2.2,h*0.07);
        for(const d of [-0.7,0,0.7]) leaf(x,y,a+d+(rng()-0.5)*0.3,L,Math.max(P.twig*1.1,L*0.45),parent);
        if(bloom&&rng()<0.35) dot(x+Math.cos(a)*L*1.1,y+Math.sin(a)*L*1.1,Math.max(P.twig*0.75,L*0.28),parent);
        return;
      }
      const m=rng()<0.3?3:2;
      for(let c=0;c<m;c++) fork(x,y,a+(m===2?(c?1:-1)*(0.35+0.2*rng()):(c-1)*0.5),len*(0.62+0.12*rng()),depth-1,parent);
    };
    for(let j=0;j<k;j++) fork(0,0,stemA(j),h*0.32*(1-0.25*Math.abs(spr(j))),4,-1);
  }
  const desc=new Float64Array(seg.length).fill(1);
  for(let i=seg.length-1;i>=0;i--){const p=seg[i].parent; if(p>=0) desc[p]+=desc[i];}
  return {seg,desc};
}

const clampN=(v,lo,hi,d)=>typeof v==='number'&&isFinite(v)?Math.min(hi,Math.max(lo,v)):d;
function normPlant(p){
  p=p||{};
  const seed=Math.max(1,Math.round(clampN(p.seed,1,1e9,1))), flip=!!p.flip, x=clampN(p.x,-1e6,1e6,0), width=Math.round(clampN(p.width,30,200,100));
  if(p.kind==='bush'){const type=BUSH_TYPES[p.type]?p.type:'shrub', T=BUSH_TYPES[type]; return {kind:'bush',type,x,h:clampN(p.h,10,500,P.bushH*T.hMul),width,seed,flip,
    angle:clampN(p.angle,0,120,T.spread),stems:Math.round(clampN(p.stems,1,16,T.stems)),detail:Math.round(clampN(p.detail,1,2,2)),stem:clampN(p.stem,1,10,P.bushStem)};}
  if(p.kind==='fern'){const type=FERN_TYPES[p.type]?p.type:'lady'; return {kind:'fern',type,x,h:clampN(p.h,10,500,P.fernH),width,seed,flip,angle:clampN(p.angle,0,120,FERN_TYPES[type].spread),
    fronds:Math.round(clampN(p.fronds,1,9,P.fronds)),detail:Math.round(clampN(p.detail,1,2,P.fernDetail)),stem:clampN(p.stem,1,10,P.fernStem)};}
  return {kind:'tree',type:TREE_TYPES[p.type]?p.type:'upright',x,h:clampN(p.h,20,1000,150),width,seed,flip,
    iter:Math.round(clampN(p.iter,3,7,P.iter)),angle:clampN(p.angle,5,60,P.angle),trunk:clampN(p.trunk,1,40,P.trunk)};
}
// growing is the slow part, so grown skeletons are kept while their inputs stay the same
const growCache=new Map();
function plantShape(pl){
  const F=frame(), tree=pl.kind==='tree';
  const key=tree?['t',pl.type,pl.seed,pl.iter,pl.angle].join():[pl.kind,pl.type,pl.seed,pl.h,pl.angle,pl.fronds,pl.stems,pl.detail,pl.stem,P.twig].join();
  let g=growCache.get(key);
  if(!g){
    g=tree?growTree(mulberry(pl.seed),pl.iter,pl.type,pl.angle):pl.kind==='bush'?growBush(mulberry(pl.seed),pl):growFern(mulberry(pl.seed),pl);
    g.minY=0; for(const s of g.seg) g.minY=Math.min(g.minY,s.y1);
    if(growCache.size>300) growCache.clear();
    growCache.set(key,g);
  }
  const ty=tree?F.treeBase:F.fernBase, room=ty-F.y0-P.twig;
  const sc=tree?Math.min(room,pl.h)/(-g.minY||1):Math.min(1,room/(-g.minY||1));
  return {seg:g.seg,desc:g.desc,sc,ty,fx:(pl.flip?-1:1)*pl.width/100,maxW:tree?pl.trunk:pl.stem,tree};
}
// extent of a placed plant in pattern coordinates (x may run past 0 or W, the pattern wraps)
function plantBox(pl){
  const sh=plantShape(pl); let x0=0,x1=0,y0=0;
  for(const g of sh.seg){const X=g.x1*sh.sc*sh.fx, Y=g.y1*sh.sc; if(X<x0)x0=X; if(X>x1)x1=X; if(Y<y0)y0=Y;}
  const pad=sh.maxW/2;
  return {x0:pl.x+x0-pad,x1:pl.x+x1+pad,y0:sh.ty+y0-pad,y1:sh.ty};
}
