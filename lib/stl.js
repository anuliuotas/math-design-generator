/* lib/stl.js: triangle meshes for the printed parts, and a binary STL writer.
   A mesh is an array of triangles [[x,y,z],[x,y,z],[x,y,z]], counter-clockwise seen from outside, mm.
   Matrices are 3x4 row-major [a,b,c,tx, d,e,f,ty, g,h,i,tz]. */
function polyArea2(p){let s=0;for(let i=0,n=p.length;i<n;i++){const a=p[i],b=p[(i+1)%n];s+=a[0]*b[1]-b[0]*a[1];}return s/2;}
const ccw=p=>polyArea2(p)<0?p.slice().reverse():p.slice();
const cw=p=>polyArea2(p)>0?p.slice().reverse():p.slice();

// ear clipping of a simple polygon (any winding); returns index triples, counter-clockwise
function triangulate(poly){
  const n=poly.length; if(n<3) return [];
  let idx=[...Array(n).keys()]; if(polyArea2(poly)<0) idx.reverse();
  const out=[], cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const inTri=(p,a,b,c)=>cross(a,b,p)>=0&&cross(b,c,p)>=0&&cross(c,a,p)>=0;
  let guard=0;
  while(idx.length>3&&guard++<n*n){
    let cut=false;
    for(let k=0;k<idx.length;k++){
      const i0=idx[(k+idx.length-1)%idx.length], i1=idx[k], i2=idx[(k+1)%idx.length];
      const a=poly[i0], b=poly[i1], c=poly[i2];
      if(cross(a,b,c)<=1e-12) continue;
      let ear=true;
      for(const j of idx){ if(j===i0||j===i1||j===i2) continue; const p=poly[j];
        if((p[0]===a[0]&&p[1]===a[1])||(p[0]===b[0]&&p[1]===b[1])||(p[0]===c[0]&&p[1]===c[1])) continue;
        if(inTri(p,a,b,c)){ear=false;break;} }
      if(!ear) continue;
      out.push([i0,i1,i2]); idx.splice(k,1); cut=true; break;
    }
    if(!cut){ // degenerate leftovers: drop the flattest vertex
      let best=0,bv=Infinity; for(let k=0;k<idx.length;k++){const a=poly[idx[(k+idx.length-1)%idx.length]],b=poly[idx[k]],c=poly[idx[(k+1)%idx.length]]; const v=Math.abs(cross(a,b,c)); if(v<bv){bv=v;best=k;}}
      idx.splice(best,1);
    }
  }
  if(idx.length===3) out.push(idx.slice());
  return out;
}

// joins holes into the outer ring with zero-width bridges, so ear clipping can fill a ring with holes
function bridgeHoles(outer,holes){
  let ring=ccw(outer);
  const hs=holes.map(cw).sort((a,b)=>Math.max(...b.map(p=>p[0]))-Math.max(...a.map(p=>p[0])));
  const segX=(p,q,a,b)=>{ // proper intersection of segments pq and ab
    const d=(u,v,w)=>(v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0]);
    const d1=d(p,q,a),d2=d(p,q,b),d3=d(a,b,p),d4=d(a,b,q);
    return ((d1>1e-12&&d2<-1e-12)||(d1<-1e-12&&d2>1e-12))&&((d3>1e-12&&d4<-1e-12)||(d3<-1e-12&&d4>1e-12));
  };
  for(const h of hs){
    let hi=0; for(let i=1;i<h.length;i++) if(h[i][0]>h[hi][0]) hi=i;
    const m=h[hi], others=hs.filter(o=>o!==h);
    const cand=ring.map((p,i)=>i).sort((i,j)=>Math.hypot(ring[i][0]-m[0],ring[i][1]-m[1])-Math.hypot(ring[j][0]-m[0],ring[j][1]-m[1]));
    let pick=cand[0];
    for(const i of cand){
      const p=ring[i]; let ok=true;
      for(let k=0;k<ring.length&&ok;k++) if(segX(m,p,ring[k],ring[(k+1)%ring.length])) ok=false;
      for(const o of [h,...others]) for(let k=0;k<o.length&&ok;k++) if(segX(m,p,o[k],o[(k+1)%o.length])) ok=false;
      if(ok){pick=i;break;}
    }
    const hr=h.slice(hi).concat(h.slice(0,hi));
    ring=ring.slice(0,pick+1).concat(hr,[hr[0]],ring.slice(pick));
  }
  return ring;
}

function capTris(ring,z,up){
  const out=[];
  for(const [a,b,c] of triangulate(ring)){
    const A=[ring[a][0],ring[a][1],z],B=[ring[b][0],ring[b][1],z],C=[ring[c][0],ring[c][1],z];
    out.push(up?[A,B,C]:[A,C,B]);
  }
  return out;
}
function wallTris(loop,z0,z1){ // loop ccw = outer wall, cw = hole wall; normals point out of the solid
  const out=[];
  for(let i=0;i<loop.length;i++){
    const a=loop[i],b=loop[(i+1)%loop.length];
    const a0=[a[0],a[1],z0],b0=[b[0],b[1],z0],b1=[b[0],b[1],z1],a1=[a[0],a[1],z1];
    out.push([a0,b0,b1],[a0,b1,a1]);
  }
  return out;
}
function extrude(poly,z0,z1){
  const p=ccw(poly);
  return [...capTris(p,z1,true),...capTris(p,z0,false),...wallTris(p,z0,z1)];
}
function extrudeWithHoles(outer,holes,z0,z1){
  if(!holes.length) return extrude(outer,z0,z1);
  const ring=bridgeHoles(outer,holes);
  return [...capTris(ring,z1,true),...capTris(ring,z0,false),...wallTris(ccw(outer),z0,z1),...holes.flatMap(h=>wallTris(cw(h),z0,z1))];
}
const circlePts=(r,n=48,cx=0,cy=0)=>{const p=[];for(let i=0;i<n;i++){const a=i/n*2*Math.PI;p.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);}return p;};
function cylinder(r,z0,z1,n=48){return extrude(circlePts(r,n),z0,z1);}
function tube(r0,r1,z0,z1,n=48){return extrudeWithHoles(circlePts(r1,n),[circlePts(r0,n)],z0,z1);}

const translate=(x,y,z)=>[1,0,0,x, 0,1,0,y, 0,0,1,z];
const rotX=a=>{const c=Math.cos(a),s=Math.sin(a);return [1,0,0,0, 0,c,-s,0, 0,s,c,0];};
const rotY=a=>{const c=Math.cos(a),s=Math.sin(a);return [c,0,s,0, 0,1,0,0, -s,0,c,0];};
const rotZ=a=>{const c=Math.cos(a),s=Math.sin(a);return [c,-s,0,0, s,c,0,0, 0,0,1,0];};
function mul(a,b){ // a after b
  const o=new Array(12);
  for(let r=0;r<3;r++){
    for(let c=0;c<3;c++) o[r*4+c]=a[r*4]*b[c]+a[r*4+1]*b[4+c]+a[r*4+2]*b[8+c];
    o[r*4+3]=a[r*4]*b[3]+a[r*4+1]*b[7]+a[r*4+2]*b[11]+a[r*4+3];
  }
  return o;
}
const applyM=(m,p)=>[m[0]*p[0]+m[1]*p[1]+m[2]*p[2]+m[3], m[4]*p[0]+m[5]*p[1]+m[6]*p[2]+m[7], m[8]*p[0]+m[9]*p[1]+m[10]*p[2]+m[11]];
function transform(mesh,m){
  const det=m[0]*(m[5]*m[10]-m[6]*m[9])-m[1]*(m[4]*m[10]-m[6]*m[8])+m[2]*(m[4]*m[9]-m[5]*m[8]);
  return mesh.map(t=>{const q=t.map(p=>applyM(m,p)); return det<0?[q[0],q[2],q[1]]:q;});
}
function merge(...meshes){return [].concat(...meshes);}

function meshStats(mesh){
  const key=p=>p.map(v=>Math.round(v*1e4)).join(','), edges=new Map();
  let vol=0; const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  for(const [a,b,c] of mesh){
    vol+=(a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
    for(const p of [a,b,c]) for(let k=0;k<3;k++){if(p[k]<min[k])min[k]=p[k]; if(p[k]>max[k])max[k]=p[k];}
    const ka=key(a),kb=key(b),kc=key(c);
    for(const [u,v] of [[ka,kb],[kb,kc],[kc,ka]]){ if(u===v) continue; const e=u+'>'+v; edges.set(e,(edges.get(e)||0)+1); }
  }
  let closed=mesh.length>0;
  for(const [e,n] of edges){const [u,v]=e.split('>'); if((edges.get(v+'>'+u)||0)!==n){closed=false;break;}}
  return {closed,volume:vol,bounds:{min,max}};
}

function stlBinary(mesh,name){
  const buf=new ArrayBuffer(84+50*mesh.length), dv=new DataView(buf), u8=new Uint8Array(buf);
  const head=String(name||'mesh').slice(0,79); for(let i=0;i<head.length;i++) u8[i]=head.charCodeAt(i)&127;
  dv.setUint32(80,mesh.length,true);
  let o=84;
  for(const [a,b,c] of mesh){
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx; const l=Math.hypot(nx,ny,nz)||1; nx/=l;ny/=l;nz/=l;
    for(const v of [nx,ny,nz,...a,...b,...c]){dv.setFloat32(o,v,true);o+=4;}
    dv.setUint16(o,0,true); o+=2;
  }
  return u8;
}
