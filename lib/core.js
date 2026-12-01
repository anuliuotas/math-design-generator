/* lib/core.js: random numbers and geometry helpers (Clipper), shared by every generator. */
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}

/* ---------- geometry helpers ---------- */
function clipHalf(poly,nx,ny,c){ // keep nx*x+ny*y >= c
  const out=[]; const n=poly.length; if(!n) return out;
  for(let i=0;i<n;i++){
    const A=poly[(i+n-1)%n], B=poly[i];
    const fa=nx*A[0]+ny*A[1]-c, fb=nx*B[0]+ny*B[1]-c;
    if(fb>=0){ if(fa<0){const t=fa/(fa-fb); out.push([A[0]+(B[0]-A[0])*t, A[1]+(B[1]-A[1])*t]);} out.push(B); }
    else if(fa>=0){const t=fa/(fa-fb); out.push([A[0]+(B[0]-A[0])*t, A[1]+(B[1]-A[1])*t]);}
  }
  return out;
}
function area(p){let s=0;for(let i=0,n=p.length;i<n;i++){const a=p[i],b=p[(i+1)%n];s+=a[0]*b[1]-b[0]*a[1];}return Math.abs(s)/2;}
function inset(poly,d){
  let cx=0,cy=0; for(const p of poly){cx+=p[0];cy+=p[1];} cx/=poly.length; cy/=poly.length;
  let out=poly.slice();
  for(let i=0;i<poly.length && out.length>2;i++){
    const a=poly[i], b=poly[(i+1)%poly.length];
    let nx=-(b[1]-a[1]), ny=b[0]-a[0]; const L=Math.hypot(nx,ny); if(L<1e-9) continue;
    nx/=L; ny/=L; if(nx*(cx-a[0])+ny*(cy-a[1])<0){nx=-nx;ny=-ny;}
    out=clipHalf(out,nx,ny,nx*a[0]+ny*a[1]+d);
  }
  return out;
}
function roundPoly(poly,r){
  if(r<=0.01) return poly;
  const out=[], n=poly.length;
  for(let i=0;i<n;i++){
    const p=poly[(i+n-1)%n], v=poly[i], q=poly[(i+1)%n];
    const l1=Math.hypot(p[0]-v[0],p[1]-v[1]), l2=Math.hypot(q[0]-v[0],q[1]-v[1]);
    const t=Math.min(r,l1*0.45,l2*0.45);
    if(t<0.05){out.push(v);continue;}
    const a=[v[0]+(p[0]-v[0])/l1*t, v[1]+(p[1]-v[1])/l1*t], b=[v[0]+(q[0]-v[0])/l2*t, v[1]+(q[1]-v[1])/l2*t];
    const steps=5;
    for(let k=0;k<=steps;k++){const u=k/steps, w=1-u;
      out.push([w*w*a[0]+2*w*u*v[0]+u*u*b[0], w*w*a[1]+2*w*u*v[1]+u*u*b[1]]);}
  }
  return out;
}
const pathOf=(poly,dx=0,dy=0)=>'M'+poly.map(p=>(p[0]+dx).toFixed(2)+' '+(p[1]+dy).toFixed(2)).join('L')+'Z';

/* ---------- pattern generation ---------- */
const CS=100; // clipper units per mm (0.01 mm precision)
const toC=poly=>poly.map(p=>({X:Math.round(p[0]*CS),Y:Math.round(p[1]*CS)}));
const fromC=path=>path.map(p=>[p.X/CS,p.Y/CS]);
function boolOp(subj,clp,type){
  const c=new ClipperLib.Clipper();
  c.AddPaths(subj,ClipperLib.PolyType.ptSubject,true);
  if(clp&&clp.length) c.AddPaths(clp,ClipperLib.PolyType.ptClip,true);
  const sol=[]; c.Execute(type,sol,ClipperLib.PolyFillType.pftNonZero,ClipperLib.PolyFillType.pftNonZero); return sol;
}
function offsetC(paths,d,open){
  const co=new ClipperLib.ClipperOffset(2,0.06*CS);
  co.AddPaths(paths,ClipperLib.JoinType.jtRound,open?ClipperLib.EndType.etOpenRound:ClipperLib.EndType.etClosedPolygon);
  const sol=[]; co.Execute(sol,d*CS); return sol;
}
const rectC=(x0,y0,x1,y1)=>[toC([[x0,y0],[x1,y0],[x1,y1],[x0,y1]])];
