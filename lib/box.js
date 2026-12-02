/* lib/box.js: the gift box carcass. Two open plywood trays with finger joints: the box (four walls and a
   bottom) and the lid (four walls and a top), the same footprint, so the veneered lid sits flush.
   3D frame: x along the length (0 = left), y along the depth (0 = front), z up (0 = bottom of the box).
   The box tray fills z 0..hb, the lid tray hb..H. */
const BOX_DEFAULTS = {length:200,depth:140,height:90,lidH:18,ply:3,kerf:0.1,veneer:0.6,finger:10,printer:'sla',clearance:0.2,split:2.5,corner:3,sheetW:400,sheetH:300,sheetGrain:'long',border:6,style:'silhouette',twig:2,trunk:6,iter:5,angle:28,near:9,bg:14,web:2.5,round:1,seed:2026,trees:2,ferns:2,bushes:2,fernH:35,fronds:4,fernDetail:2,fernStem:2.5,bushH:28,bushStem:2,shape:'mixed',fernShape:'mixed',bushShape:'mixed',colTop:'#c39a6b',colBase:'#4a2c17',plants:null};
const PRINT_CLEARANCE = {sla:0.2, fdm:0.35};
const HINGE_LEN = 30;
// sane range of every number setting (the page's sliders use the same); project files are clamped to it
const BOX_LIMITS = {length:[80,400],depth:[40,300],height:[40,200],lidH:[10,40],ply:[2,6],kerf:[0,0.3],veneer:[0.3,1.5],
  finger:[6,25],clearance:[0.05,0.6],split:[1,5],corner:[1,8],sheetW:[100,1000],sheetH:[100,1000],border:[3,15],twig:[1,5],
  trunk:[2,15],iter:[3,7],angle:[12,40],near:[5,25],bg:[8,40],web:[1,5],round:[0,3],trees:[0,6],ferns:[0,8],bushes:[0,8],
  fernH:[15,80],fronds:[1,9],fernDetail:[1,2],fernStem:[1,6],bushH:[10,60],bushStem:[1,6],seed:[1,1e9]};

/* shortest box that takes two hinges (centred at Lf/5 and 4 Lf/5) and keeps their windows corner/2 + 2 mm
   clear of the corners: Lf/5 - (HINGE_LEN/2 + 0.5) >= corner/2 + 2 */
function minBoxLength(p=P){
  return Math.ceil(5*(HINGE_LEN/2+0.5+p.corner/2+2)-4*p.veneer);
}

// main measurements, mm. t2: the two-layer veneer stack; Lf: front/back veneer width (it covers the
// side veneer's edges); W: the wall strip around the box; Lt x Dt: the lid-top veneer.
function boxDims(p=P){
  const L=p.length, D=p.depth, H=p.height, hl=p.lidH, hb=H-hl, ply=p.ply, t2=2*p.veneer;
  const Lf=L+2*t2, Lt=L+2*t2, Dt=D+2*t2, W=2*Lf+2*D;
  let error='';
  const minL=minBoxLength(p);
  if(L<minL) error=`The box is too short for two hinges and a latch. Make the length at least ${minL} mm.`;
  else if(D<40) error='The box is too shallow. Make the depth at least 40 mm.';
  else if(hl<2*ply+6) error=`The lid is too low for its joints. Make the lid height at least ${(2*ply+6).toFixed(1)} mm.`;
  else if(hb<3*ply+10) error=`The box below the lid is too low. Increase the height or reduce the lid height (box part at least ${(3*ply+10).toFixed(1)} mm).`;
  return {L,D,H,hl,hb,ply,t2,Lf,Lt,Dt,W,error};
}

// boundaries of an odd number (at least 3) of equal finger segments along an edge of length len
function fingerSegments(len,finger){
  const n=Math.max(3,2*Math.round((len/finger-1)/2)+1), out=[];
  for(let i=0;i<=n;i++) out.push(len*i/n);
  return out;
}

/* One tray: walls `h` tall with the floor (bottom or top panel) joined along v = 0..ply.
   Joint rules: the 3D corner cubes belong to the left/right walls; along each edge, between the corner
   cubes, the first-named panel owns the even segments: front/back over sides on the vertical edges,
   walls over the floor on the floor edges. */
function trayOutlines(L,D,h,ply,finger){
  const notches={front:[],side:[],floor:[]};
  const vert=fingerSegments(h-ply,finger).map(v=>v+ply);   // vertical edges, above the floor
  const alongL=fingerSegments(L-2*ply,finger).map(v=>v+ply); // floor edge along the length
  const alongD=fingerSegments(D-2*ply,finger).map(v=>v+ply); // floor edge along the depth
  const seg=(b,i)=>[b[i],b[i+1]];
  // front/back wall (L x h): keeps even segments on its vertical edges, even on the floor edge
  for(let i=0;i<vert.length-1;i++) if(i%2){const [a,b]=seg(vert,i); notches.front.push([0,a,ply,b],[L-ply,a,L,b]);}
  for(let i=0;i<alongL.length-1;i++) if(i%2){const [a,b]=seg(alongL,i); notches.front.push([a,0,b,ply]);}
  notches.front.push([0,0,ply,ply],[L-ply,0,L,ply]);
  // side wall (D x h): keeps odd segments on its vertical edges, even on the floor edge, and its corners
  for(let i=0;i<vert.length-1;i++) if(i%2===0){const [a,b]=seg(vert,i); notches.side.push([0,a,ply,b],[D-ply,a,D,b]);}
  for(let i=0;i<alongD.length-1;i++) if(i%2){const [a,b]=seg(alongD,i); notches.side.push([a,0,b,ply]);}
  // floor (L x D): keeps odd segments on all four edges, no corners
  for(let i=0;i<alongL.length-1;i++) if(i%2===0){const [a,b]=seg(alongL,i); notches.floor.push([a,0,b,ply],[a,D-ply,b,D]);}
  for(let i=0;i<alongD.length-1;i++) if(i%2===0){const [a,b]=seg(alongD,i); notches.floor.push([0,a,ply,b],[L-ply,a,L,b]);}
  notches.floor.push([0,0,ply,ply],[L-ply,0,L,ply],[0,D-ply,ply,D],[L-ply,D-ply,L,D]);
  const cutOut=(w,hh,list)=>{
    const sub=[]; for(const [a,b,c,d] of list) sub.push(...rectC(a,b,c,d));
    return boolOp(rectC(0,0,w,hh),sub,ClipperLib.ClipType.ctDifference);
  };
  return {front:cutOut(L,h,notches.front), side:cutOut(D,h,notches.side), floor:cutOut(L,D,notches.floor)};
}

// splits Clipper paths into the biggest outline and its holes (mm)
function outlineOf(paths){
  const polys=paths.map(fromC).sort((a,b)=>area(b)-area(a));
  return {outline:polys[0]||[], holes:polys.slice(1)};
}

// the wall strip around the box, front, right, back, left, starting at the front-left corner
function faceRanges(p=P){
  const {Lf,D}=boxDims(p);
  return [{id:'front',x0:0,x1:Lf},{id:'right',x0:Lf,x1:Lf+D},{id:'back',x0:Lf+D,x1:2*Lf+D},{id:'left',x0:2*Lf+D,x1:2*Lf+2*D}];
}

function carcassParts(p=P){
  const d=boxDims(p), {L,D,H,hb,hl,ply}=d, parts=[];
  // slots for the printed parts' tabs (tab size plus the print clearance all round)
  const slots={};
  if(typeof hardwareTabs==='function'){
    const err=hwSpec(p).error; if(err) throw new Error(err);
    const c=p.clearance;
    for(const t of hardwareTabs(p)){const [x0,y0,x1,y1]=t.rect;
      (slots[t.part]=slots[t.part]||[]).push([[x0-c,y0-c],[x1+c,y0-c],[x1+c,y1+c],[x0-c,y1+c]]);}
  }
  const add=(id,label,tray,paths,o,u,v,n)=>{
    const {outline,holes}=outlineOf(paths);
    parts.push({id,label,tray,outline,holes:holes.concat(slots[id]||[]),place:{o,u,v,n}});
  };
  for(const [tray,h] of [['box',hb],['lid',hl]]){
    const T=trayOutlines(L,D,h,ply,p.finger), lid=tray==='lid';
    const z=lid?H:0, up=lid?[0,0,-1]:[0,0,1], name=lid?'Lid':'Box';
    add(tray+'-front',name+' front',tray,T.front,[0,0,z],[1,0,0],up,[0,1,0]);
    add(tray+'-back',name+' back',tray,T.front,[0,D,z],[1,0,0],up,[0,-1,0]);
    add(tray+'-left',name+' left',tray,T.side,[0,0,z],[0,1,0],up,[1,0,0]);
    add(tray+'-right',name+' right',tray,T.side,[L,0,z],[0,1,0],up,[-1,0,0]);
    add(lid?'lid-top':'box-bottom',lid?'Lid top':'Box bottom',tray,T.floor,[0,0,z],[1,0,0],[0,1,0],up);
  }
  return parts;
}

// outline and holes grown by kerf/2 together (holes shrink), sharp corners kept
function kerfed(part,kerf){
  if(!(kerf>0)) return {outline:part.outline,holes:part.holes};
  const co=new ClipperLib.ClipperOffset(2,0.25*CS);
  const paths=[toC(part.outline),...part.holes.map(toC)];
  // the outline counter-clockwise, holes clockwise, so one offset grows the part and shrinks its holes
  if(!ClipperLib.Clipper.Orientation(paths[0])) paths[0].reverse();
  for(let i=1;i<paths.length;i++) if(ClipperLib.Clipper.Orientation(paths[i])) paths[i].reverse();
  co.AddPaths(paths,ClipperLib.JoinType.jtMiter,ClipperLib.EndType.etClosedPolygon);
  const sol=[]; co.Execute(sol,kerf/2*CS);
  return outlineOf(sol);
}
