/* lib/dxf.js: minimal R12 DXF writer. */
// Minimal R12 ASCII DXF writer (mm). Closed POLYLINEs, CIRCLEs and LINEs on layers CUT and SCORE.
// Input coordinates are y-down (like SVG); the writer flips them so drawings are upright in CAD.
function writeDXF({width,height,polys=[],circles=[],lines=[]}){
  const f=n=>+n.toFixed(3), d=[], add=(...a)=>{for(const x of a) d.push(String(x));};
  add(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1009',9,'$INSUNITS',70,4,9,'$MEASUREMENT',70,1,
      9,'$EXTMIN',10,0,20,0,30,0,9,'$EXTMAX',10,f(width),20,f(height),30,0,0,'ENDSEC');
  add(0,'SECTION',2,'TABLES',0,'TABLE',2,'LAYER',70,2,
      0,'LAYER',2,'CUT',70,0,62,1,6,'CONTINUOUS',
      0,'LAYER',2,'SCORE',70,0,62,5,6,'CONTINUOUS',0,'ENDTAB',0,'ENDSEC');
  add(0,'SECTION',2,'ENTITIES');
  for(const {pts,layer='CUT'} of polys){
    add(0,'POLYLINE',8,layer,66,1,70,1,10,0,20,0,30,0);
    for(const [x,y] of pts) add(0,'VERTEX',8,layer,10,f(x),20,f(height-y),30,0);
    add(0,'SEQEND',8,layer);
  }
  for(const {x,y,r,layer='CUT'} of circles) add(0,'CIRCLE',8,layer,10,f(x),20,f(height-y),30,0,40,r);
  for(const {a,b,layer='SCORE'} of lines) add(0,'LINE',8,layer,10,f(a[0]),20,f(height-a[1]),30,0,11,f(b[0]),21,f(height-b[1]),31,0);
  add(0,'ENDSEC',0,'EOF');
  return d.join('\n')+'\n';
}
