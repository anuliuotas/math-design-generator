/* lib/files.js (page only): saving files, ZIP. Reads downloads, status from the page. */
async function saveFile(filename,data,type){
  if(downloads){
    try{await downloads.save({filename,data}); status('Saved '+filename); return;}
    catch(err){
      const c=err&&err.code;
      if(c==='declined'){status('Save cancelled.'); return;}
      if(c==='rate_limited'){status('A save prompt is already open.'); return;}
      // claude.ai only saves common file types (not DXF): offer it inside a ZIP instead
      if(c==='rejected_extension'&&!/\.zip$/i.test(filename)){
        const d=typeof data==='string'?new TextEncoder().encode(data):new Uint8Array(await new Blob([data]).arrayBuffer());
        return saveFile(filename+'.zip',makeZip([{name:filename,data:d}]),'application/zip');
      }
    }
  }
  // outside claude.ai, a plain browser download
  try{
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([data],{type})); a.download=filename;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    status('Saved '+filename);
  }catch(e){status('Saving is not available here. Use Show SVG code and copy it into a .svg file.');}
}
const CRC=(()=>{const t=new Uint32Array(256); for(let n=0;n<256;n++){let c=n; for(let k=0;k<8;k++) c=c&1?0xEDB88320^(c>>>1):c>>>1; t[n]=c>>>0;} return t;})();
function crc32(b,c=0xFFFFFFFF){for(let i=0;i<b.length;i++) c=CRC[(c^b[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0;}
// store-only ZIP: files is [{name, data: Uint8Array}]
function makeZip(files){
  const parts=[], dir=[]; let off=0;
  const le=(n,b)=>{const a=new Uint8Array(b); for(let i=0;i<b;i++) a[i]=(n>>>(8*i))&255; return a;};
  const cat=a=>{const n=a.reduce((s,x)=>s+x.length,0), o=new Uint8Array(n); let p=0; for(const x of a){o.set(x,p); p+=x.length;} return o;};
  for(const f of files){
    const name=new TextEncoder().encode(f.name), crc=crc32(f.data), sz=f.data.length;
    const common=[le(20,2),le(0x0800,2),le(0,2),le(0,2),le(0x21,2),le(crc,4),le(sz,4),le(sz,4),le(name.length,2),le(0,2)];
    const head=cat([le(0x04034b50,4),...common,name]);
    dir.push(cat([le(0x02014b50,4),le(20,2),...common,le(0,2),le(0,2),le(0,2),le(0,4),le(off,4),name]));
    parts.push(head,f.data); off+=head.length+sz;
  }
  const cd=cat(dir);
  return new Blob([...parts,cd,cat([le(0x06054b50,4),le(0,4),le(files.length,2),le(files.length,2),le(cd.length,4),le(off,4),le(0,2)])],{type:'application/zip'});
}
// stores the resolution in a PNG (a pHYs chunk right after IHDR), so laser and print software
// import it at true size
function pngDpi(png,dpi){
  const ppm=Math.round(dpi/0.0254), chunk=new Uint8Array(21), v=new DataView(chunk.buffer);
  v.setUint32(0,9); chunk.set([112,72,89,115],4); v.setUint32(8,ppm); v.setUint32(12,ppm); chunk[16]=1;
  v.setUint32(17,crc32(chunk.subarray(4,17)));
  const out=new Uint8Array(png.length+21); out.set(png.subarray(0,33)); out.set(chunk,33); out.set(png.subarray(33),54);
  return out;
}
