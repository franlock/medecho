// Package same-origin weights separately from executable code.
// The offline HTML and the portable public/ folder stay self-contained.
const fs=require('node:fs'),crypto=require('node:crypto'),zlib=require('node:zlib'),assert=require('node:assert/strict');
process.chdir(__dirname+'/..');
const out='hosted',hash=b=>crypto.createHash('sha256').update(b).digest('hex');
fs.mkdirSync(out,{recursive:true});
const expected=new Set();
function put(f,b){expected.add(f);fs.writeFileSync(out+'/'+f,b)}
function loader18(group,parts,format='json',key='',progress,expectedHash,limited=fn=>fn()){
 let pending;
 async function get(){
  const cache=await Promise.resolve().then(()=>caches.open('medecho-models-v19')).catch(()=>null);
  const chunks=[],total=parts.reduce((n,p)=>n+p[1],0);
  let next=0,bytes=0,received=Array(parts.length).fill(0);
  const notify=()=>key?progress(key,Math.min(bytes+received.reduce((a,b)=>a+b,0),total),total):globalThis.dispatchEvent(new CustomEvent('me-assets',{detail:{group,bytes,total}}));
  notify();
  async function lane(){
   while(next<parts.length){
    const i=next++,[hash,size]=parts[i],file='w-'+hash+'.bin';
    const digest=async b=>b.byteLength===size&&Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('')===hash;
    let data;
    try{const r=await cache?.match(file); if(r){const b=await r.arrayBuffer();if(await digest(b))data=b}}catch{}
    for(let attempt=0;!data&&attempt<2;attempt++){
     await limited(async()=>{
     const ctrl=new AbortController();let timer;
     const pulse=()=>{clearTimeout(timer);timer=setTimeout(()=>ctrl.abort(),55000)};pulse();
     try{
      const res=await fetch(file,{credentials:'omit',mode:'same-origin',redirect:'error',cache:attempt?'reload':'default',signal:ctrl.signal});
      if(!res.ok)throw Error('asset status');
      let b;
      if(res.body?.getReader){
       const stream=res.body.getReader(),dst=new Uint8Array(size);let offset=0;
       try{
        for(;;){
         const {value,done}=await stream.read();if(done)break;
         if(offset+value.length>size){ctrl.abort();throw Error('unexpected shard size')}
         dst.set(value,offset);offset+=value.length;if(value.length){pulse();if(offset<size&&offset-received[i]>=65536){received[i]=offset;notify()}}
        }
       }finally{stream.releaseLock()}
       if(offset!==size)throw Error('short shard');
       b=dst.buffer
      }else b=await res.arrayBuffer();
      if(!await digest(b))throw Error('asset checksum');
      data=b;
      if(cache)cache.put(file,new Response(b)).catch(()=>{});
     }catch(e){received[i]=0;notify();if(attempt)throw e}finally{clearTimeout(timer)}
     });
    }
    received[i]=0;chunks[i]=data;bytes+=size;notify()
   }
  }
  await Promise.all(Array.from({length:Math.min(5,parts.length)},()=>lane()));
  const stream=new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'));
  let value=format==='json'?await new Response(stream).json():new Uint8Array(await new Response(stream).arrayBuffer());
  if(format==='planes20'){
   const N=value.length,n=N>>>2,raw=new Uint8Array(N);
   for(let i=0;i<n;i++){
    raw[i*4]=value[i];raw[i*4+1]=value[n+i];raw[i*4+2]=value[2*n+i];raw[i*4+3]=value[3*n+i]
   }
   raw.set(value.subarray(4*n),4*n);
   const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('');
   if(actual!==expectedHash)throw Error('decoded asset checksum');
   value=raw
  }
  if(key){
   if(!value.length)throw Error('Empty OCR component');
   (globalThis.MEModels??={})[key]=value;
   return
  }
  if(group==='MEModels'&&(!value.rec||!value.det||!value.wasm||!value.vocab))throw Error('missing model');
  if(group==='offlineData'&&(!value.worker||!value.core))throw Error('missing reader');
  globalThis[group]=value;
 }
 const run=()=>pending??=(get().catch(err=>{pending=null;throw err}));
 if(key)return run;
 globalThis['load18'+group]=run;
}

function groups19(load,manifest){
 // Limit contention on data saver or 2G; queued components retain their own retry state.
 const net=globalThis.navigator?.connection;
 const limit=net?.saveData||/2g/.test(net?.effectiveType||'')?2:net?.effectiveType==='3g'?3:6;
 let running=0;const wait=[];
 async function limited(fn){
   if(running>=limit)await new Promise(resolve=>wait.push(resolve));else running++;
   try{return await fn()}finally{if(wait.length)wait.shift()();else running--}
 }
 const active=new Map();
 function progress(key,bytes,total){
  active.set(key,{bytes,total});
  const values=[...active.values()];
  globalThis.dispatchEvent(new CustomEvent('me-assets',{detail:{group:'MEModels',bytes:values.reduce((n,x)=>n+x.bytes,0),total:values.reduce((n,x)=>n+x.total,0)}}));
  if(values.every(x=>x.bytes===x.total))active.clear()
 }
 const jobs=new Map(Object.entries(manifest).map(([key,[format,parts,digest]])=>[key,load('MEModels',parts,format,key,progress,digest,limited)]));
 globalThis.load18MEModels=async keys=>{
  await Promise.all(keys.map(k=>jobs.get(k)()));
 };
}
function split(data){
 const packed=zlib.gzipSync(data,{level:7});
 assert(zlib.gunzipSync(packed).equals(data));
 const parts=[];
 for(let i=0;i<packed.length;i+=1536*1024){
  const b=packed.subarray(i,i+1536*1024),h=hash(b);
  put('w-'+h+'.bin',b);parts.push([h,b.length])
 }
 return parts
}
for(const f of fs.readdirSync('public').filter(n=>!n.startsWith('.'))){
 const data=fs.readFileSync('public/'+f);
 // Inline just the small interface assets. Keep each classic script separate
 // and retain the originals for clients still holding a previous index.
 if(f==='index.html'){
  const inline=(name,tag)=>{
   assert(/^[a-z0-9-]+\.(css|js)$/.test(name));
   const body=fs.readFileSync('public/'+name,'utf8');
   assert(!body.toLowerCase().includes('</'+tag));
   return '<'+tag+'>'+body+'</'+tag+'>'
  };
  const html=data.toString().replace('<link rel="stylesheet" href="style.css">',()=>inline('style.css','style'))
   .replace(/<script src="([a-z0-9-]+\.js)"><\/script>/g,(_,n)=>inline(n,'script'));
  assert.equal(html.split('<script>').length,17);assert(Buffer.byteLength(html)<550000);
  put(f,html);continue
 }
 if(!['paddle-data.js','reader.js'].includes(f)){put(f,data);continue}
 const group=f==='reader.js'?'offlineData':'MEModels';
 const code=data.toString(),at=code.indexOf('globalThis.'+group+'=');
 assert(at>0);
 const raw=code.slice(at+('globalThis.'+group+'=').length).trim().replace(/;$/,'');
 if(group==='MEModels'){
  const payload=JSON.parse(raw),manifest={};
  for(const name of ['mjs','wasm','det','det14','tiny','small','tinyDict','smallDict','latin','latinDict']){
   const item=payload[name],dict=Array.isArray(item);
   const original=dict?Buffer.from(JSON.stringify(item)):Buffer.from(item,'base64');
   let data=original,format=dict?'json':'bytes';
   if(['det14','tiny','small','det','latin'].includes(name)){
    const n=data.length>>>2,planes=Buffer.alloc(data.length);
    for(let i=0;i<n;i++)for(let k=0;k<4;k++)planes[k*n+i]=data[i*4+k];
    data.copy(planes,n*4,n*4);
    const compressed=x=>zlib.gzipSync(x,{level:7}).length;
    const direct=compressed(data),packed=compressed(planes);
    console.log('planes',name,direct,packed);
    // Preserve existing cache keys for the unchanged full-size networks.
    if(packed<.97*direct&&['det14','tiny','latin'].includes(name)){data=planes;format='planes20'}
   }
   const parts=split(data);
   console.log(name,parts.reduce((n,p)=>n+p[1],0));
   manifest[name]=[format,parts,hash(original)]
  }
  put(f,code.slice(0,at)+'\n;('+groups19.toString()+')('+loader18.toString()+','+JSON.stringify(manifest)+');\n');
 }else{
  const parts=split(Buffer.from(raw));
  put(f,code.slice(0,at)+'\n;('+loader18.toString()+')('+JSON.stringify(group)+','+JSON.stringify(parts)+');\n')
 }
}
assert.deepEqual(fs.readdirSync(out).filter(n=>!n.startsWith('.')).sort(),[...expected].sort());
console.log('Hosted package',expected.size);
