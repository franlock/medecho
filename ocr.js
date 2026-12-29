/* ME03. Browser-only reader. No medication logic or text repair.
 * Worker protocol pinned to tesseract.js 6.0.1 and the bundled offline reader.
 * Use a dedicated worker so even initialization can be aborted immediately.
 */
(() => {
  'use strict';
  let loading;
  const hasData = () => !!(globalThis.offlineData?.worker && globalThis.offlineData?.core);
  function loadData() {
    if (hasData()) return Promise.resolve();
    if(globalThis.load18offlineData)return globalThis.load18offlineData();
    if (!loading) loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const fail = () => { loading = null; script.remove(); reject(Error('OCR_READER_UNAVAILABLE')); };
      script.src = 'reader.js';
      script.onload = () => hasData() ? resolve() : globalThis.load18offlineData ? globalThis.load18offlineData().then(resolve,fail) : fail();
      script.onerror = fail;
      document.head.append(script);
    });
    return loading;
  }

  function unpack(data) {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(data);
    const s = atob(data), bytes = new Uint8Array(s.length);
    for (let i=0; i<s.length; i++) bytes[i] = s.charCodeAt(i);
    return bytes;
  }

  // Preserve the photographed canvas. Pad edges to avoid clipping a tight crop.
  function prepare(src, enhance) {
    const {width:w, height:h} = src;
    if (!w || !h) throw Error('OCR_EMPTY_CANVAS');
    const pad = 16;
    const scale = Math.min(2400/Math.max(w,h), Math.sqrt(3000000/(w*h)),
      enhance ? Math.min(2.5, Math.max(1, 1450/Math.max(w,h))) : 1);
    const width = Math.max(1, Math.round(w*scale)), height = Math.max(1, Math.round(h*scale));
    const frame = document.createElement('canvas');
    frame.width = width + pad*2; frame.height = height + pad*2;
    const c = frame.getContext('2d', {willReadFrequently:true});
    c.fillStyle = 'white'; c.fillRect(0,0,frame.width,frame.height);
    c.imageSmoothingQuality = 'high'; c.drawImage(src,pad,pad,width,height);
    let saturated = 0;
    const pixels = c.getImageData(pad,pad,width,height);
    const rgba = pixels.data, hist = new Uint32Array(256);
    // Coloured packaging can merge dark ink with a tinted background.
    // Lift the brightest channel only on a predominantly saturated panel.
    for (let i=0; i<rgba.length; i+=16) {
      if (Math.max(rgba[i],rgba[i+1],rgba[i+2])-Math.min(rgba[i],rgba[i+1],rgba[i+2])>65) saturated++;
    }
    const tint = saturated / Math.ceil(width*height/4);
    for (let i=0; i<rgba.length; i+=4) {
      const v = enhance && tint>.45
        ? Math.round((Math.max(rgba[i],rgba[i+1],rgba[i+2])*3+(77*rgba[i]+150*rgba[i+1]+29*rgba[i+2])/256)/4)
        : (77*rgba[i]+150*rgba[i+1]+29*rgba[i+2]+128)>>8;
      hist[v]++; if (enhance) rgba[i] = v;
    }
    function percentile(p) {
      let n = p*width*height;
      for (let j=0; j<256; j++) if ((n-=hist[j])<=0) return j;
      return 255;
    }
    const dark = percentile(.005), light = percentile(.995);
    const contrast = light-dark;
    if (enhance) {
      const gain = Math.min(13, 245/Math.max(1, contrast));
      for (let i=0; i<rgba.length; i+=4) {
        const v = contrast < 14 ? rgba[i] : 5+(rgba[i]-dark)*gain;
        rgba[i] = rgba[i+1] = rgba[i+2] = v;
      }
      c.putImageData(pixels,pad,pad);
    }
    function mapRect(b) {
      if (!b) return null;
      const x = n => Math.max(0,Math.min(w,(n-pad)*w/width));
      const y = n => Math.max(0,Math.min(h,(n-pad)*h/height));
      const box = {x0:Math.floor(x(b.x0)), y0:Math.floor(y(b.y0)), x1:Math.ceil(x(b.x1)), y1:Math.ceil(y(b.y1))};
      return box.x1>box.x0 && box.y1>box.y0 ? box : null;
    }
    return {frame, mapRect, contrast, tint};
  }

  function parse(data, prep) {
    const lines = [];
    function item(source) {
      const text = (source.text||'').trim();
      const bbox = prep.mapRect(source.bbox);
      const confidence = Math.min(100,Math.max(0,Math.round(Number(source.confidence)||0)));
      if (!text || !bbox) return null;
      return {text,confidence,bbox};
    }
    for (const block of data.blocks||[]) for (const para of block.paragraphs||[]) {
      for (const raw of para.lines||[]) {
        const line = item(raw);
        if (!line) continue;
        line.words = (raw.words||[]).map(item).filter(Boolean);
        line.uncertain = line.confidence<75 || line.words.some(w=>w.confidence<60 || (/\d/.test(w.text) && w.confidence<80));
        lines.push(line);
      }
    }
    const quality = !lines.length ? 'empty' : prep.contrast<45 || lines.some(l=>l.uncertain) ? 'low' : 'ok';
    return {lines,quality};
  }

  globalThis.readLabel = async function readLabel(canvas, {lang='auto',onProgress=()=>{},signal,enhance=true,layout='block',timeoutMs=45000}={}) {
    let worker, url, timer, arm, last=-1, closed=false, job=0, cancel;
    const aborted = () => new DOMException('Cancelled','AbortError');
    const guard = () => { if (closed || signal?.aborted) throw aborted(); };
    const report = n => {
      if (!closed && !signal?.aborted && Number.isFinite(n) && n>last) {
        last = Math.min(n,1);
        onProgress(last);
      }
    };
    const langs = lang==='eng' || lang==='chi_sim' ? lang : 'eng+chi_sim';
    function call(action,payload,start,end) {
      guard();
      return new Promise((resolve,reject) => {
        const jobId = String(++job);
        worker.onerror = ev => { ev.preventDefault(); reject(Error('OCR_WORKER_ERROR')); };
        worker.onmessageerror = () => reject(Error('OCR_MESSAGE_ERROR'));
        worker.onmessage = ({data:m}) => {
          if (m.jobId!==jobId || closed) return;
          if (m.status==='progress') report(start+(end-start)*Math.min(1,Math.max(0,m.data.progress)));
          if (m.status==='resolve') { report(end); resolve(m.data); }
          if (m.status==='reject') reject(Error('OCR_'+action.toUpperCase()+'_FAILED'));
        };
        worker.postMessage({workerId:'ME03',jobId,action,payload});
      });
    }
    async function run() {
      guard(); report(0.01);
      await loadData(); guard(); arm(timeoutMs); report(.08);
      const batch=Array.isArray(canvas), images=batch?canvas:[canvas];
      const {core,worker:code} = globalThis.offlineData;
      url = URL.createObjectURL(new Blob([unpack(core),'\n;',unpack(code)],{type:'application/javascript'}));
      worker = new Worker(url);
      await call('load',{options:{corePath:'offline.js',lstmOnly:true,logging:false}},.16,.25);
      await call('loadLanguage',{langs,options:{langPath:'offline',cacheMethod:'none',gzip:true,lstmOnly:true}},.25,.34);
      await call('initialize',{langs,oem:1,config:{}},.34,.42);
      await call('setParameters',{params:{tessedit_pageseg_mode:layout==='single' ? '7' : layout==='columns' ? '3' : layout==='sparse' ? '11' : '6'}},.42,.45);
      const results=[];
      for(const [i,src] of images.entries()){
        guard();
      const prep = prepare(src,batch?false:enhance);
      const png = await new Promise((resolve,reject)=>prep.frame.toBlob(b=>b ? resolve(b) : reject(Error('OCR_IMAGE_ERROR')),'image/png'));
      prep.frame.width=0;
      guard(); const image = new Uint8Array(await png.arrayBuffer()); guard(); 
        const data=await call('recognize',{image,options:{},output:{blocks:true,text:true}},.45+.54*i/images.length,.45+.54*(i+1)/images.length);
        guard();results.push(parse(data,prep));
      }
      report(1);return batch?results:results[0];
    }
    const stop = new Promise((_,reject)=>{
      cancel = ()=>reject(aborted());
      signal?.addEventListener('abort',cancel,{once:true});
      // The first same-origin reader download must not consume the worker budget.
      arm = ms => {
        clearTimeout(timer);
        timer = setTimeout(()=>reject(new DOMException('OCR_TIMEOUT','TimeoutError')),ms);
      };
      arm(hasData() ? timeoutMs : 180000);
    });
    try { return await Promise.race([run(),stop]); }
    finally {
      closed=true; clearTimeout(timer); signal?.removeEventListener('abort',cancel);
      worker?.terminate(); if (url) URL.revokeObjectURL(url);
    }
  };
})();
