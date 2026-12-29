function edgeFrame(canvas) {
  const w = canvas.width | 0, h = canvas.height | 0, o = document.createElement("canvas");
  o.width = w; o.height = h;
  if (!w || !h) return o;
  const g = o.getContext("2d");
  const im = (g.drawImage(canvas, 0, 0), g.getImageData(0, 0, w, h)), d = im.data;
  let s = 0, m = w > h ? w : h;
  while ((m >> s) > 96) s++;
  const sh = 1 << s, bw = Math.max(1, w >> s), bh = Math.max(1, h >> s), a = new Float32Array(bw * bh);
  const b = document.createElement("canvas"), c = (b.width = bw, b.height = bh, b.getContext("2d"));
  const sd = (c.drawImage(o, 0, 0, bw, bh), c.getImageData(0, 0, bw, bh).data);
  for (let i = 0, j = 0; i < a.length; i++, j += 4) a[i] = sd[j] * .299 + sd[j + 1] * .587 + sd[j + 2] * .114;
  const iw = bw + 1, I = new Float32Array(iw * (bh + 1));
  for (let y = 1; y <= bh; y++) {
    let r = 0;
    for (let x = 1; x <= bw; x++) I[y * iw + x] = I[(y - 1) * iw + x] + (r += a[(y - 1) * bw + x - 1]);
  }
  const rad = Math.max(2, (bw < bh ? bw : bh) >> 3), bg = new Float32Array(bw * bh);
  for (let y = 0; y < bh; y++) {
    const y0 = y > rad ? y - rad : 0, y1 = Math.min(bh, y + rad + 1);
    for (let x = 0; x < bw; x++) {
      const x0 = x > rad ? x - rad : 0, x1 = Math.min(bw, x + rad + 1);
      bg[y * bw + x] = (I[y1 * iw + x1] - I[y0 * iw + x1] - I[y1 * iw + x0] + I[y0 * iw + x0]) / ((y1 - y0) * (x1 - x0)) + 1;
    }
  }
  const mg = Math.min((w < h ? w : h) >> 3, Math.max(4, Math.min(24, (w < h ? w : h) >> 6)));
  for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p += 4) {
    let v = 255;
    if (x >= mg && y >= mg && w - x > mg && h - y > mg) {
      const fy = (y + .5) / sh - .5, fx = (x + .5) / sh - .5;
      const y0 = Math.min(bh-1,Math.max(0,fy|0)), x0 = Math.min(bw-1,Math.max(0,fx|0));
      const y1 = y0 + 1 < bh ? y0 + 1 : bh - 1, x1 = x0 + 1 < bw ? x0 + 1 : bw - 1;
      const ty = fy > y0 ? fy - y0 : 0, tx = fx > x0 ? fx - x0 : 0, u = 1 - tx, q = 1 - ty;
      const bv = (bg[y0 * bw + x0] * u + bg[y0 * bw + x1] * tx) * q + (bg[y1 * bw + x0] * u + bg[y1 * bw + x1] * tx) * ty;
      v = (d[p] * .299 + d[p + 1] * .587 + d[p + 2] * .114) * 255 / bv;
      v = v > 255 ? 255 : v < 170 ? v * v * (1 / 170) : 255 - (255 - v) * .45;
    }
    d[p] = d[p + 1] = d[p + 2] = v;
    d[p + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return o;
}
async function readPack(source,options){
 const {lang,signal,enhance,onProgress}=options;
 if(lang==='eng'||!enhance)return packagePlus(source,options);
 if(lang==='chi_sim'){
  try{
   const hit=await ChineseOCR.read(source,{...options,onProgress:v=>onProgress(.9*v)});
   if(hit.lines.length)return hit;
  }catch(e){if(signal.aborted)throw e}
 }
 const base=await packagePlus(source,{...options,onProgress:n=>onProgress(n*.64)});
 if(signal.aborted)return base;
 const loc=regionForDetail(source,'chi_sim'), crop=loc?cut(source,loc):source;
 const dx=loc?.x0||0,dy=loc?.y0||0;
 const small=Math.max(crop.width,crop.height)<530;
 const frame=small?crop:edgeFrame(crop);
 try{
  const pass=await readLabel(frame,{...options,layout:'sparse',lang:'chi_sim',enhance:small,onProgress:n=>onProgress(.64+.36*n)});
  const key=t=>t.replace(/\s/gu,'');
  const seen=new Set(base.lines.map(l=>key(l.text)));
  let added=0;
  for(const row of pass.lines){
   const k=key(row.text),q=row.bbox;
   if(added>=8||seen.has(k)||k.length<2||row.confidence<48)continue;
   if(!/[\u3400-\u9fff]{3}|\d(?:[.\d]*)(?:[毫微]?[克升]|片|支|粒|袋|瓶|包|丸|mg|ml|g)/i.test(k))continue;
   const bbox={x0:q.x0+dx,y0:q.y0+dy,x1:q.x1+dx,y1:q.y1+dy};
   const j=alignEvidence(bbox,base.lines);
   if(j>=0){
    const prev=base.lines[j];if(key(prev.text)===k)continue;
    prev.uncertain=true;prev.conflict=true;
    if(prev.second===undefined){prev.second=row.text;prev.fromZoom=true}
   }
   base.lines.push({...row,bbox,uncertain:true,extra:true,words:[],conflict:j>=0});
   seen.add(k);added++;
  }
  if(added)base.quality='low';
 }catch(e){if(signal.aborted)throw e;base.quality='low'}
 finally{if(frame!==source)frame.width=0;if(crop!==source)crop.width=0}
 return base;
}
