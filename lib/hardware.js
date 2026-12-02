/* lib/hardware.js: the 3D-printed hinges, latch and corner locators, and where they sit.
   hwSpec() is the single source of every number the printed parts and the plywood slots share.

   Local frame of a mount (seen from outside, on the back or front face):
     s along the face (hinge axis direction), 0 = mount centre;
     z up, 0 = the lid line;
     a out of the box, 0 = the plywood's outer face (the veneer stack is t2 thick, the parts sit in a
     window cut through it, directly on the plywood).
   Meshes are written in print orientation: x = a, y = z, z = s - s0 (the axis stands upright, so the
   print-in-place knuckles stack without bridges and the tabs only overhang ply mm). */

function hwSpec(p=P){
  const d=boxDims(p), c=p.clearance, leafT=Math.max(d.t2,1.2);
  const R=Math.max(3,leafT+1.5), rp=1.4, bore=rp+c, rho=R+1.5;
  const axisA=R+c; // the axis stands off the plywood by the clearance, so the turning knuckles never rub its edges
  const hingeLen=HINGE_LEN, nK=5, leafH=Math.min(12,d.hl-3,d.hb-3), tabW=5, tabH=3;
  const tabZ0=R+c+0.5; // tabs start just clear of the knuckles
  const fdm=p.printer==='fdm';
  const tongueT=fdm?1.6:0.9, tongueLen=12, engage=0.8, latchW=16, ridgeH=1.5;
  // knuckle ranges along s (from -hingeLen/2): a (box leaf) owns even ones, b (lid leaf) odd ones, b shrunk by c
  const kl=hingeLen/nK, knuckles=[];
  for(let i=0;i<nK;i++){let s0=-hingeLen/2+i*kl, s1=s0+kl; if(i%2){s0+=c;s1-=c;} knuckles.push([s0,s1]);}
  // the stop: an ear on b's knuckles whose leading face meets the face of leaf a at about 105 degrees
  const psi2=(75+Math.asin((axisA-leafT)/rho)*180/Math.PI)*Math.PI/180, psi1=psi2-40*Math.PI/180;
  const mounts=[
    {kind:'hinge',face:'back',xc:d.Lf/5},
    {kind:'hinge',face:'back',xc:4*d.Lf/5},
    {kind:'latch',face:'front',xc:d.Lf/2},
  ];
  // footprint of each mount (s and z extents), the window around it is 0.5 mm bigger
  const foot=m=>m.kind==='hinge'?[-hingeLen/2,-leafH,hingeLen/2,leafH]:[-latchW/2,-(tongueLen+2),latchW/2,10];
  const faces=faceRanges(p), windows=[];
  for(const m of mounts){
    const f=faces.find(f=>f.id===m.face), [s0,z0,s1,z1]=foot(m);
    windows.push([f.x0+m.xc+s0-0.5, p.lidH-z1-0.5, f.x0+m.xc+s1+0.5, p.lidH-z0+0.5]);
  }
  let error='';
  for(const w of windows){
    const f=faces.find(f=>w[0]>=f.x0-1e-9&&w[2]<=f.x1+1e-9);
    if(!f||w[0]-f.x0<p.corner/2+2||f.x1-w[2]<p.corner/2+2) error=`The box is too short for two hinges and the latch. Make the length at least ${minBoxLength(p)} mm.`;
  }
  if(windows[0]&&windows[1]&&windows[0][2]+2>windows[1][0]) error='The hinges overlap. Increase the length.';
  if(d.error) error=d.error;
  return {c,leafT,R,rp,bore,rho,hingeLen,nK,knuckles,leafH,tabW,tabH,tabZ0,tongueT,tongueLen,engage,latchW,ridgeH,
    psi1,psi2,axisA,mounts,windows,error,ply:d.ply};
}

// tabs of every mount, as rectangles on the plywood part they go into (part coordinates)
// and in the mount's own frame (s, z)
function hardwareTabs(p=P){
  const d=boxDims(p), s=hwSpec(p), out=[];
  const toPart=(m,lid,ts0,tz0,ts1,tz1)=>{
    // back face runs from the box's right end (seen from behind); front face from the left end
    const xs=m.face==='back'?[d.L+d.t2-(m.xc+ts1),d.L+d.t2-(m.xc+ts0)]:[m.xc+ts0-d.t2,m.xc+ts1-d.t2];
    const ys=lid?[d.hl-tz1,d.hl-tz0]:[d.hb+tz0,d.hb+tz1];
    return [xs[0],ys[0],xs[1],ys[1]];
  };
  s.mounts.forEach((m,mi)=>{
    const lidZ=m.kind==='hinge'?[s.tabZ0,s.tabZ0+s.tabH]:[4,4+s.tabH];
    const boxZ=m.kind==='hinge'?[-s.tabZ0-s.tabH,-s.tabZ0]:[-9,-9+s.tabH];
    const off=m.kind==='hinge'?8:5;
    for(const so of [-off,off]){
      const ts=[so-s.tabW/2,so+s.tabW/2];
      out.push({mount:m,which:m.kind==='hinge'?'b':'hook',part:'lid-'+m.face,local:[ts[0],lidZ[0],ts[1],lidZ[1]],
        rect:toPart(m,true,ts[0],lidZ[0],ts[1],lidZ[1]),depth:d.ply});
      out.push({mount:m,which:m.kind==='hinge'?'a':'catch',part:'box-'+m.face,local:[ts[0],boxZ[0],ts[1],boxZ[1]],
        rect:toPart(m,false,ts[0],boxZ[0],ts[1],boxZ[1]),depth:d.ply});
    }
  });
  for(const t of out) t.mountIdx=s.mounts.findIndex(m=>m.xc===t.mount.xc&&m.face===t.mount.face);
  return out;
}

// a box in the mount frame (s, z, a ranges) -> mesh in print orientation
function hwBox(s0,s1,z0,z1,a0,a1){return extrude([[a0,z0],[a1,z0],[a1,z1],[a0,z1]],s0,s1);}
// the tabs of one leaf/part, in the mount frame
function tabsMesh(p,which,mountIdx){
  return hardwareTabs(p).filter(t=>t.mountIdx===mountIdx&&t.which===which)
    .flatMap(t=>hwBox(t.local[0],t.local[2],t.local[1],t.local[3],-t.depth,0));
}
const shiftS=(mesh,ds)=>transform(mesh,translate(0,0,ds));

// print-in-place knuckle hinge. a: box leaf (z < 0) with the pin; b: lid leaf (z > 0) with bores and the stop ear.
function hingeMesh(p=P){
  const s=hwSpec(p), H=s.hingeLen/2, T=s.leafT, ax=s.axisA, gap=s.R+s.c;
  const knA=[], knB=[];
  s.knuckles.forEach(([k0,k1],i)=>(i%2?knB:knA).push([k0,k1]));
  const cyl=(r,k0,k1)=>transform(cylinder(r,k0,k1,40),translate(ax,0,0));
  const tub=(r0,r1,k0,k1)=>transform(tube(r0,r1,k0,k1,40),translate(ax,0,0));
  let a=[...cyl(s.rp,-H,H)];
  for(const [k0,k1] of knA){ a.push(...cyl(s.R,k0,k1), ...hwBox(k0,k1,-gap,0.0,0,T)); }
  a.push(...hwBox(-H,H,-s.leafH,-gap,0,T));
  a.push(...tabsMesh(p,'a',0));
  let b=[];
  const ear=[]; const N=8;
  for(let i=0;i<=N;i++){const t=s.psi1+(s.psi2-s.psi1)*i/N; ear.push([ax+s.rho*Math.sin(t),s.rho*Math.cos(t)]);}
  for(let i=N;i>=0;i--){const t=s.psi1+(s.psi2-s.psi1)*i/N; ear.push([ax+(s.R-0.2)*Math.sin(t),(s.R-0.2)*Math.cos(t)]);}
  for(const [k0,k1] of knB){
    b.push(...tub(s.bore,s.R,k0,k1), ...hwBox(k0,k1,0.0,gap,0,T), ...extrude(ear,k0,k1));
  }
  b.push(...hwBox(-H,H,gap,s.leafH,0,T));
  b.push(...tabsMesh(p,'b',0));
  return {a:shiftS(a,H),b:shiftS(b,H)};
}

// opening angle (degrees) at which the ear's outer leading corner reaches the face of leaf a
function hingeStopAngle(p=P){
  const s=hwSpec(p), plane=s.leafT-s.axisA; // leaf a's outer face, relative to the axis
  for(let th=0;th<=180;th+=0.05){
    const t=s.psi2+th*Math.PI/180, a=s.rho*Math.sin(t), z=s.rho*Math.cos(t);
    if(z<-(s.R+s.c)&&a<=plane) return th;
  }
  return 180;
}

// latch: the hook on the lid (a flexing tongue with a lip) and the catch on the box (a ridge)
function latchGeom(p=P){
  const s=hwSpec(p), T=s.leafT, rb=1-s.tongueLen+1.2+s.c; // ridge bottom sits just above the lip
  const aIn=T+s.ridgeH+s.c; // tongue's inner face clears the ridge
  return {T,rb,aIn,W:s.latchW/2,s};
}
function latchHookMesh(p=P){
  const {T,aIn,W,s}=latchGeom(p), lipTop=1-s.tongueLen+1.2;
  const m=[
    ...hwBox(-W,W,1,10,0,T),                                   // base plate on the lid
    ...hwBox(-W,W,1,3,T-0.01,aIn+s.tongueT),                   // bridge out over the gap
    ...hwBox(-W,W,1-s.tongueLen,3,aIn,aIn+s.tongueT),          // the tongue
    ...hwBox(-W,W,1-s.tongueLen,lipTop,T+s.ridgeH-s.engage,aIn+0.01), // lip under the ridge
    ...hwBox(-W,W,-1-s.tongueLen,1-s.tongueLen+0.01,aIn,aIn+s.tongueT+2), // finger grip
    ...tabsMesh(p,'hook',2),
  ];
  return shiftS(m,W);
}
function latchCatchMesh(p=P){
  const {T,rb,W,s}=latchGeom(p);
  const ridge=[[T-0.01,rb],[T+s.ridgeH,rb],[T+s.ridgeH,rb+1.5],[T-0.01,rb+3]];
  const m=[...hwBox(-W,W,-(s.tongueLen+2),-1,0,T), ...extrude(ridge,-W,W), ...tabsMesh(p,'catch',2)];
  return shiftS(m,W);
}

// corner locator: an L that glues into the box's inner corner and stands 4 mm above the rim; the part
// above the rim is set in by the print clearance so the lid drops over it
function cornerMesh(p=P){
  const d=boxDims(p), c=p.clearance, leg=10, t=3, h=d.hb-d.ply;
  const low=[[0,0],[leg,0],[leg,t],[t,t],[t,leg],[0,leg]];
  const up=[[c,c],[leg,c],[leg,t],[t,t],[t,leg],[c,leg]];
  return [...extrude(low,0,h),...extrude(up,h-0.01,h+4)];
}
