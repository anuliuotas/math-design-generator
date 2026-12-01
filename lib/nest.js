/* lib/nest.js: lays parts out on sheets. Shelf packing: tallest first, left to right in rows. */
// items: [{id, w, h, rot: 'any'|'none'|'swap'}]; returns {sheets: [[{id, x, y, w, h, rotated}]], error}
function shelfPack(items, sheetW, sheetH, gap=4){
  const fits=(w,h)=>w<=sheetW-2*gap+1e-9&&h<=sheetH-2*gap+1e-9;
  const placed=[];
  for(const it of items){
    const opts=it.rot==='swap'?[[it.h,it.w,true]]:it.rot==='none'?[[it.w,it.h,false]]:[[it.w,it.h,false],[it.h,it.w,true]];
    // 'any': lie flat (the longer side along the sheet's width) when that fits
    const ok=opts.filter(([w,h])=>fits(w,h)).sort((a,b)=>a[1]-b[1]);
    if(!ok.length) return {sheets:[],error:`${it.label||it.id} (${it.w.toFixed(0)} × ${it.h.toFixed(0)} mm) does not fit on a ${sheetW} × ${sheetH} mm sheet${it.rot==='any'?'':' with its grain running the right way'}.`};
    const [w,h,rotated]=ok[0]; placed.push({id:it.id,w,h,rotated});
  }
  placed.sort((a,b)=>b.h-a.h||b.w-a.w);
  const sheets=[]; let sheet=null, x=0, y=0, rowH=0;
  const newSheet=()=>{sheet=[]; sheets.push(sheet); x=gap; y=gap; rowH=0;};
  newSheet();
  for(const it of placed){
    if(x+it.w>sheetW-gap+1e-9){ x=gap; y+=rowH+gap; rowH=0; }
    if(y+it.h>sheetH-gap+1e-9){ newSheet(); }
    sheet.push(Object.assign(it,{x,y})); x+=it.w+gap; rowH=Math.max(rowH,it.h);
  }
  return {sheets};
}
// which way a veneer face must lie so its grain runs along the sheet's grain
function grainRot(face, sheetGrain, sheetW, sheetH){
  const grainAlongX=(sheetGrain==='long')===(sheetW>=sheetH);
  const faceGrainAlongX=face.grain==='h';
  return grainAlongX===faceGrainAlongX?'none':'swap';
}
