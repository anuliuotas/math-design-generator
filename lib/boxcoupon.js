/* lib/boxcoupon.js: test pieces for the gift box, to calibrate before the real cut and print.
   One 120 x 80 mm sheet:
    - three finger-joint pairs cut at kerf -0.05, kerf and kerf +0.05 (scored with the kerf they use):
      pick the pair that pushes together firmly by hand;
    - a slot strip with five hinge-tab slots at clearance -0.1, 0, +0.1, +0.2, +0.3 (scored 1-5);
    - a veneer piece with a window, to check how cleanly windows cut.
   STL: three hinges at clearance -0.1, the set clearance and +0.1, marked with 1, 2 and 3 dots. */
function buildCoupon(p=P){
  const ply=p.ply, polys=[], lines=[];
  const rectPts=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  const fmt=v=>(Math.round(v*100)/100).toString().replace(/^0\./,'.');
  const PW=35, PH=25, segs=fingerSegments(PW,p.finger);
  // piece A owns the even segments of its top edge, piece B the odd ones
  function jointPiece(x,y,own,kerf,label){
    const pts=[];
    for(let i=0;i<segs.length-1;i++){const y0=i%2!==own?ply:0; pts.push([segs[i],y0],[segs[i+1],y0]);}
    pts.push([PW,PH],[0,PH]);
    const outline=pts.filter((q,i)=>i===0||q[0]!==pts[i-1][0]||q[1]!==pts[i-1][1]);
    const k=kerfed({outline,holes:[]},Math.max(0,kerf));
    polys.push({pts:k.outline.map(([px,py])=>[x+px,y+py])});
    lines.push(...scoreDigits(label,x+PW/2,y+PH/2-2,4));
  }
  [-0.05,0,0.05].forEach((dk,j)=>{
    const k=Math.max(0,p.kerf+dk), x=3+j*(PW+3);
    jointPiece(x,3,0,k,fmt(k)); jointPiece(x,3+PH+3,1,k,fmt(k));
  });
  const s=hwSpec(p), SY=3+2*(PH+3);
  polys.push({pts:rectPts(3,SY,60,20)});
  const slots=[];
  [-0.1,0,0.1,0.2,0.3].forEach((dc,i)=>{
    // like the box's slots: tab + clearance all round, shrunk by the kerf so it cuts to that size
    const c=Math.max(0,p.clearance+dc), cx=10+i*11.5, w=s.tabW+2*c-p.kerf, h=s.tabH+2*c-p.kerf;
    slots.push([w,h]);
    polys.push({pts:rectPts(cx-w/2,SY+4,w,h)});
    lines.push(...scoreDigits(String(i+1),cx,SY+12,4));
  });
  polys.push({pts:rectPts(66,SY,40,20)},{pts:rectPts(77.5,SY+5,17,10)});
  const width=120, height=80, f=n=>+n.toFixed(3);
  const cut=polys.map(q=>'M'+q.pts.map(r=>f(r[0])+' '+f(r[1])).join('L')+'Z').join('');
  const score=lines.map(({a,b})=>`M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`).join('');
  const svg=`<?xml version="1.0" encoding="UTF-8"?>\n<!-- Gift box test pieces, ${width} x ${height} mm: finger joints (plywood ${ply} mm), tab slots, veneer window. Red = cut, blue = score. Units: mm. -->\n`+
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">\n`+
    `<g fill="none" stroke="#ff0000" stroke-width="0.1"><path d="${cut}"/></g>\n<g fill="none" stroke="#0000ff" stroke-width="0.1"><path d="${score}"/></g>\n</svg>\n`;
  const dxf=writeDXF({width,height,polys,lines});
  // three test hinges, dots on the box leaf's outer face (x = leafT), along the axis (z)
  const extrudeX=(ring,x0,x1)=>extrude(ring,x0,x1).map(t=>t.map(([a,b,c])=>[c,a,b]));
  const all=[], clearances=[]; let x=0;
  [-0.1,0,0.1].forEach((dc,i)=>{
    const q=Object.assign({},p,{clearance:Math.max(0.05,p.clearance+dc)}); clearances.push(q.clearance);
    const h=hingeMesh(q), hs=hwSpec(q), mesh=[...h.a,...h.b];
    for(let k=0;k<=i;k++){
      const ring=[], r=0.8, zc=hs.hingeLen/2-4+k*4, yc=-(hs.leafH-2.5);
      for(let n=0;n<16;n++){const a=n/16*2*Math.PI; ring.push([yc+r*Math.cos(a),zc+r*Math.sin(a)]);}
      mesh.push(...extrudeX(ring,hs.leafT-0.01,hs.leafT+0.5));
    }
    const b=meshStats(mesh).bounds;
    for(const t of mesh) all.push(t.map(([px,py,pz])=>[px-b.min[0]+x,py-b.min[1],pz-b.min[2]]));
    x+=b.max[0]-b.min[0]+6;
  });
  return {dxf,svg,stl:stlBinary(all,'gift box test hinges'),clearances,slots,width,height};
}
