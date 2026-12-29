/* V1.9 browser OCR. Each recognizer has independent workers and dictionary.
   Both share the WASM runtime and lazily opened detector sessions. */
const ChineseOCR=(()=>{
 const unpack=s=>s instanceof Uint8Array?s:Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),v=>v.charCodeAt(0));
 let assets,boot;
 const opened=new Map();
 async function ensure19(...names){
  if(!globalThis.MEModels&&!globalThis.load18MEModels)await(assets??=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='paddle-data.js';script.onload=resolve;
    script.onerror=()=>{script.remove();reject(Error('Missing local OCR assets'))};document.head.append(script)
  }).catch(e=>{assets=null;throw e}));
  if(globalThis.load18MEModels)await globalThis.load18MEModels(names);
  if(names.some(k=>!globalThis.MEModels?.[k]))throw Error('Missing OCR component');
  return globalThis.MEModels
 }
 async function open19(key){
  if(!opened.has(key))opened.set(key,(async()=>{
   const d=await ensure19(key,'mjs','wasm');
   const init=()=>ort.InferenceSession.create(unpack(d[key]),{executionProviders:['wasm'],graphOptimizationLevel:'all'});
   if(boot){await boot;return init()}
   const mjs=URL.createObjectURL(new Blob([unpack(d.mjs)],{type:'text/javascript'}));
   const wasm=URL.createObjectURL(new Blob([unpack(d.wasm)],{type:'application/wasm'}));
   ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.wasm.wasmPaths={mjs,wasm};ort.env.wasm.initTimeout=30000;
   try{return await(boot=init())}catch(e){boot=null;throw e}
   finally{URL.revokeObjectURL(mjs);URL.revokeObjectURL(wasm)}
  })().catch(e=>{opened.delete(key);throw e}));
  return opened.get(key)
 }
 function reader19(key){
 let loading, runs14=0, fallback14=0;
 async function start(){
  const [rec,data]=await Promise.all([open19(key),ensure19(key+'Dict')]);
  return {rec,dict:data[key+'Dict']}
 }
 function fit(src,w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d',{willReadFrequently:true});
  g.imageSmoothingQuality='high';g.drawImage(src,0,0,w,h);
  return g.getImageData(0,0,w,h).data
 }
 async function infer(net,p,w,h,detect,batch=1){
  // Lease one detector buffer. Concurrent scans always allocate separately.
  const a=w*h,nBytes17=3*a*batch,owned17=detect&&!infer.busy17;
  const blob=owned17&&infer.last17?.length===nBytes17?infer.last17:new Float32Array(nBytes17);
  if(owned17)infer.busy17=true;
  try{
  // Reuse identical float values across channels and successive images.
  const bank=infer.lut??=Array.from({length:4},(_,k)=>{
    const mean=[.485,.456,.406,.5][k],gain=1/[.229,.224,.225,.5][k];
    return Float32Array.from({length:256},(_,v)=>(v/255-mean)*gain)
  });
  for(let b=0;b<batch;b++)for(let k=0;k<3;k++){
   const lut=bank[detect?k:3];
   for(let i=(b*3+k)*a,end=i+a,j=b*4*a+2-k;i<end;i++,j+=4)blob[i]=lut[p[j]];
  }
  const input=new ort.Tensor('float32',blob,[batch,3,h,w]);
  const out=await net.run({[net.inputNames[0]]:input});
  return out[net.outputNames[0]]
  }finally{if(owned17){infer.last17=blob;infer.busy17=false}}
 }
 // Connected foreground regions, with each reading strip aligned to its principal axis.
// Geometry only. Fuse a single, well-aligned terminal glyph into a vertical
// headline before decoding. There is never a concatenation of OCR strings.
function vertical12(boxes){
 const a=boxes[0];if(!a||a.hh<38||Math.abs(a.theta-Math.PI/2)>.13||a.ww/a.hh<1.65||a.ww/a.hh>6)return boxes;
 const candidates=boxes.slice(1).filter(b=>Math.abs(b.x-a.x)<.23*a.hh&&b.y>a.y&&
  Math.abs(b.theta-Math.PI/2)<.31&&b.hh>.74*a.hh&&b.hh<1.2*a.hh&&b.ww/b.hh<1.55&&
  Math.abs(b.y-a.y-(a.ww+b.ww)*.5)<.62*a.hh);
 if(candidates.length!==1)return boxes;
 const b=candidates[0],left=a.y-a.ww/2,right=b.y+b.ww/2;
 if(boxes.some(x=>x!==a&&x!==b&&Math.abs(x.x-a.x)<.52*a.hh&&x.y>=left&&x.y<right+.35*a.hh))return boxes;
 const hh=Math.max(a.hh,b.hh),ww=right-left;
 const combined={...a,x:(a.x+b.x)/2,y:(left+right)*.5,hh,ww,theta:Math.PI/2,ex:hh/2,ey:ww/2,joined12:true};
 return [combined,...boxes.slice(1).filter(v=>v!==b)]
}
// White strokes on chromatic panels. Guard against plain paper and dark text.
// All thresholds use the pixels of this strip, never a word or a score.
function reverse12(canvas,r){
 if(!r.panel12)return;
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,img=ctx.getImageData(0,0,w,h),d=img.data;
 let neutral=0,color=0,dark=0;const hist=new Uint32Array(256);
 for(let i=0;i<d.length;i+=4){
  const lo=Math.min(d[i],d[i+1],d[i+2]),hi=Math.max(d[i],d[i+1],d[i+2]);
  hist[lo]++;if(lo>223&&hi-lo<32)neutral++;if(hi-lo>41&&lo<210)color++;if(hi<100)dark++;
 }
 const n=w*h;
 if(neutral<.09*n||neutral>.46*n||color<.24*n||dark>.09*n)return;
 let med=0,acc=0;for(;med<255;med++)if((acc+=hist[med])>=.65*n)break;
 if(med<145||med>225)return;
 for(let i=0;i<d.length;i+=4){
  const min=Math.min(d[i],d[i+1],d[i+2]);d[i]=d[i+1]=d[i+2]=(med-min)*7+128
 }
 ctx.putImageData(img,0,0);r.reverse12=true
}
// Estimate a parabolic baseline from the connected detection mask in
// the strip's PCA coordinates. Reject sparse, uneven or kinked components.
function bow12(stack,n,w,c,s,l,top,a,d){
 if(a<72||a/d<3||a/d>17||n<.40*a*d||d<9)return 0;
 const lo=Array(9).fill(Infinity),hi=Array(9).fill(-Infinity);
 for(let j=0;j<n;j++){
  const i=stack[j],x=i%w,y=i/w|0,u=Math.min(8,Math.max(0,Math.floor(9*(x*c+y*s-l)/a))),v=y*c-x*s-top;
  lo[u]=Math.min(lo[u],v);hi[u]=Math.max(hi[u],v)
 }
 const y=hi.map((v,i)=>(lo[i]+v+1)*.5);
 if(hi.some((v,i)=>v-lo[i]<d*.27))return 0;
 const middle=(y[3]+y[4]+y[5])/3,edge=(y[0]+y[8])/2,delta=middle-edge;
 if(Math.abs(delta)<d*.14||Math.abs(delta)>.52*d||Math.abs(y[0]-y[8])>.19*d)return 0;
 if(y.some((v,i)=>Math.abs(v-(middle-delta*((i-4)/4)**2))>d*.135))return 0;
 return delta*1.32
}
function unbend12(c,r,width){
 if(!r.bow12)return;
 const h=c.height,temp=document.createElement('canvas');temp.width=width;temp.height=h;
 const g=temp.getContext('2d');g.drawImage(c,0,0);
 const ctx=c.getContext('2d'),a=2*r.pad12/r.ww;
 ctx.fillStyle='rgb(127,127,127)';ctx.fillRect(0,0,width,h);
 for(let i=0;i<width;i++){
  const t=Math.min(1,Math.abs((2*(i+.5)/width-1)/(1-a))),dy=h*r.bow12/r.hh*(t*t-.5);
  ctx.drawImage(temp,i,0,1,h,i,dy,1,h)
 }
 temp.width=temp.height=1
}



// Additional primary detector proposal on one continuous image axis.
// Preserve both original boxes, do not concatenate text or cross rows.
function spans13(boxes){
 const pool=boxes.slice(0,9).filter(b=>!b.bow12&&!b.joined12&&b.hh>=48&&b.ww/b.hh>1.45&&b.ww/b.hh<6.2);
 const cand=[];
 for(const a of pool)for(const b of pool){
  if(a===b||Math.abs(a.theta-b.theta)>.09||Math.min(a.hh,b.hh)<.73*Math.max(a.hh,b.hh))continue;
  const t=(a.theta+b.theta)/2,c=Math.cos(t),s=Math.sin(t);
  const u=(b.x-a.x)*c+(b.y-a.y)*s,v=(b.y-a.y)*c-(b.x-a.x)*s,h=Math.max(a.hh,b.hh);
  const gap=u-(a.ww+b.ww)/2;
  if(u<0||Math.abs(v)>.125*h||gap<-.37*h||gap>.29*h)continue;
  if(boxes.some(z=>z!==a&&z!==b&&Math.abs((z.x-a.x)*s-(z.y-a.y)*c)<.36*h&&
   (z.x-a.x)*c+(z.y-a.y)*s>-.5*a.ww&& (z.x-a.x)*c+(z.y-a.y)*s<u+.5*b.ww))continue;
  const ww=u+(a.ww+b.ww)/2,hh=h*.96,shift=(b.ww-a.ww)/4;
  cand.push({x:(a.x+b.x)/2+shift*c,y:(a.y+b.y)/2+shift*s,ww,hh,theta:t,area:a.area+b.area,span13:true,
    ex:(Math.abs(c)*ww+Math.abs(s)*hh)/2,ey:(Math.abs(s)*ww+Math.abs(c)*hh)/2})
 }
 return cand.length===1?cand:[]
}
// Inspect a single axis of the original image when a large gap has
// divided a horizontal heading. A near-square terminal often has an
// unreliable principal angle. Only accept a new full-image reading,
// retaining the two originals and keeping the result on manual hold.
function headline15(boxes){
 const a=boxes[0];
 if(!a||a.hh<82||Math.abs(a.theta)>.065||a.ww/a.hh<1.8||a.ww/a.hh>3||a.bow12||a.joined12)return [];
 const list=boxes.slice(1,6).filter(b=>{
  const h=Math.max(a.hh,b.hh),gap=b.x-a.x-(a.ww+b.ww)*.5;
  return !b.bow12&&!b.joined12&&Math.abs(b.y-a.y)<.1*h&&b.hh>=.8*a.hh&&b.hh<1.22*a.hh&&b.ww/b.hh>=.84&&b.ww/b.hh<2.7&&
   (b.ww/b.hh<1.26||Math.abs(b.theta)<.065)&&gap>.28*h&&gap<.5*h
 });
 if(list.length!==1)return [];
 const b=list[0],h=Math.max(a.hh,b.hh),left=a.x-a.ww/2,right=b.x+b.ww/2;
 if(boxes.some(q=>q!==a&&q!==b&&q.x>left&&q.x<right&&Math.abs(q.y-a.y)<h*.52))return [];
 const hh=h*.84,ww=right-left;
 return [{x:(left+right)/2,y:(a.y+b.y)/2,ww,hh,theta:0,ex:ww/2,ey:hh/2,area:a.area+b.area,span13:true,headline15:true}]
}
 function regions(p,w,h){
  const seen=new Uint8Array(p.length),stack=new Int32Array(p.length),out=[];
  for(let i=0;i<p.length;i++){
   if(p[i]<.30||seen[i])continue;
   let n=1,sx=0,sy=0,sxx=0,syy=0,sxy=0,score=0;
   stack[0]=i;seen[i]=1;
   for(let j=0;j<n;j++){
    const v=stack[j],x=v%w,y=v/w|0;
    sx+=x;sy+=y;sxx+=x*x;syy+=y*y;sxy+=x*y;score+=p[v];
    for(let t=-1;t<=1;t++)for(let u=-1;u<=1;u++){
     const k=v+t*w+u;
     if(x+u>=0&&x+u<w&&k>=0&&k<p.length&&!seen[k]&&p[k]>=.30){stack[n++]=k;seen[k]=1}
    }
   }
   if(n<12||score/n<.51)continue;
   let theta=.5*Math.atan2(2*(sxy-sx*sy/n),sxx-sx*sx/n-syy+sy*sy/n);
   if(Math.abs(theta)<.026)theta=0;
   if(theta< -1.25)theta+=Math.PI;
   const c=Math.cos(theta),s=Math.sin(theta);
   let l=1e7,r=-1e7,top=1e7,b=-1e7;
   for(let j=0;j<n;j++){
    const v=stack[j],x=v%w,y=v/w|0,u=x*c+y*s,t=y*c-x*s;
    l=Math.min(l,u);r=Math.max(r,u);top=Math.min(top,t);b=Math.max(b,t)
   }
   const a=r-l+1,d=b-top+1;
   if(a<6||d<2||a/d>48)continue;
   const pad=.74*a*d/(a+d);
   const ww=a+2*pad,hh=d+2*pad;
   const x=(l+r)*c/2-(top+b)*s/2,y=(l+r)*s/2+(top+b)*c/2;
   // Do not bend a clipped foreground component: its fitted ends are missing.
   const bow=x-ww/2<=0&&theta===0||x<1||y<1||x+Math.abs(c)*a/2>=w-1||y+Math.abs(s)*a/2>=h-1||x-Math.abs(c)*a/2<=1||y-Math.abs(s)*a/2<=1?0:bow12(stack,n,w,c,s,l,top,a,d);
   out.push({x,y,ww,hh,theta,...(bow?{bow12:bow,pad12:pad}:{}),ex:(Math.abs(c)*ww+Math.abs(s)*hh)/2,ey:(Math.abs(s)*ww+Math.abs(c)*hh)/2,area:a*d});
  }
  return out.sort((a,b)=>b.area-a.area).slice(0,44)
 }
 function crop(src,r,kx,ky,precise=false){
  const height=48,width=Math.min(800,Math.max(20,Math.round(height*r.ww/r.hh)));
  const c=document.createElement('canvas');c.width=precise?width:Math.max(96,Math.ceil(width/16)*16);c.height=height;
  const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='rgb(127,127,127)';g.fillRect(0,0,c.width,height);
  g.beginPath();g.rect(0,0,width,height);g.clip();g.translate(width*.5,height*.5);g.scale(width/r.ww,height/r.hh);
  g.rotate(-r.theta);g.translate(-r.x,-r.y);g.scale(kx,ky);g.imageSmoothingQuality='high';g.drawImage(src,0,0);
  if(!precise){
   g.resetTransform();unbend12(c,r,width);reverse12(c,r)
   if(r.tone13&&!r.reverse12){
    const im=g.getImageData(0,0,width,height),v=im.data;
    for(let j=0;j<v.length;j+=4){
     const y=(v[j]*.30+v[j+1]*.59+v[j+2]*.11-127)*1.7+127;
     v[j]=v[j+1]=v[j+2]=y
    }
    g.putImageData(im,0,0)
   }
  }
  return c
 }
 // Equal widths only: avoid adding any right padding to the image.
 async function batch16(rec,dict,px,w,h,n){
  if(n===1)return [decode(await infer(rec,px,w,h,false),dict)];
  const result=await infer(rec,px,w,h,false,n),size=result.data.length/n;
  if(!Number.isInteger(size)||result.dims[0]!==n||result.dims.length!==3)throw Error('batch dimension');
  return Array.from({length:n},(_,i)=>decode({dims:result.dims,data:result.data.subarray(i*size,(i+1)*size)},dict))
 }
 function decode(output,dict){
  const p=output.data,count=output.dims.at(-1);
  if(count!==dict.length&&count!==dict.length-1)throw Error('Dictionary mismatch '+count);
  let text='',sum=0,prev=0,n=0,weak=false;
  for(let i=0;i<p.length;i+=count){
   let k=0,max=p[i];
   for(let j=1;j<count;j++){const v=p[i+j];if(v>max){max=v;k=j}}
   if(k&&k!==prev){
    text+=dict[k];sum+=p[i+k];n++;if(p[i+k]<.72)weak=true;
   }
   prev=k
  }
  return {text:text.trim(),confidence:Math.round(100*sum/(n||1)),weak}
 }
// One extra local recognizer for long English panels. No camera frame is sent
// outside this tab. Only a single cropped strip can be in flight at a time.
const preview12=new WeakMap();
let launches=0,hits=0,falls=0,batched16=0,batchOff16=false;
function slot11(){
let lane=null,idle;
function retire(){
 clearTimeout(idle);
 if(!lane)return;
 const q=lane;lane=null;
 clearTimeout(q.timer);q.worker.terminate();URL.revokeObjectURL(q.url);
 q.pending?.(null);
}
function openLane(){
 clearTimeout(idle);
 if(lane)return lane;
 if(!globalThis.Worker||!globalThis.MEWorkerRuntime||navigator.hardwareConcurrency<4||(navigator.deviceMemory||4)<4)return null;
 let url;
 try{
 const src=globalThis.MEWorkerRuntime+'\n;'+infer.toString()+'\n'+decode.toString()+'\n'+batch16.toString()+'\n('+function(){
   let model,vocab;
   self.onmessage=async({data:d})=>{
    try{
     if(d.init){
      const urls=[URL.createObjectURL(new Blob([d.mjs],{type:'text/javascript'})),URL.createObjectURL(new Blob([d.wasm],{type:'application/wasm'}))];
      ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.wasm.wasmPaths={mjs:urls[0],wasm:urls[1]};
      vocab=d.dict;
      model=await ort.InferenceSession.create(d.rec,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
      urls.forEach(u=>URL.revokeObjectURL(u));self.postMessage({ready:true});return;
     }
     self.postMessage(await batch16(model,vocab,d.p,d.w,d.h,d.n||1));
    }catch{self.postMessage(null)}
   };
 }.toString()+')();';
 url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
 const worker=new Worker(url),q=lane={url,worker,ready:false,pending:null};
 launches++;
 const fail=()=>{if(lane===q){falls++;retire()}};
 worker.onerror=e=>{e.preventDefault();fail()};
 worker.onmessageerror=fail;
 worker.onmessage=({data})=>{
  if(lane!==q)return;
  if(!data){fail();return}
  clearTimeout(q.timer);
  if(data.ready){q.ready=true;return}
  const f=q.pending;q.pending=null;hits++;f?.(data)
 };
 const d=globalThis.MEModels,rec=unpack(d[key]).slice(),mjs=unpack(d.mjs).slice(),wasm=unpack(d.wasm).slice();
 q.timer=setTimeout(fail,12000);
 worker.postMessage({init:true,rec,mjs,wasm,dict:d[key+'Dict']},[rec.buffer,mjs.buffer,wasm.buffer]);
 q.run=(p,w,h,n=1)=>new Promise(resolve=>{
  q.pending=value=>resolve(value&&n===1?value[0]:value);q.timer=setTimeout(fail,6000);
  try{worker.postMessage({p,w,h,n},[p.buffer])}catch{fail()}
 });
 return q
 }catch{if(url)URL.revokeObjectURL(url);retire();return null}
}

return {open:openLane,release:retire,current:()=>lane,sleep:()=>{clearTimeout(idle);if(lane)idle=setTimeout(retire,45000)}}
}
const first11=slot11(),second11=slot11();
function retire(){first11.release();second11.release()}
async function recognize(boxes,src,kx,ky,rec,dict,signal,report,parallel,lead){
 // Run expensive lines first to avoid leaving a long strip on its own.
 // Write back to the detector's original indices, including failed crops.
 const order=boxes.map((_,i)=>i);
 if(parallel&&boxes.length>=6)order.sort((a,b)=>boxes[b].ww/boxes[b].hh-boxes[a].ww/boxes[a].hh);
 const out=new Array(boxes.length);let next=0,done=0,lastYield=performance.now();
 const guard=()=>{if(signal?.aborted)throw new DOMException('cancelled','AbortError')};
 // Offer one legible source crop while the remaining strips are read.
 // Never expose a strength, warning, guessed correction or English variant.
 let sent=false;
 const offer=i=>{
  if(!lead||sent||i!==0||signal?.aborted)return;
  const l=out[i],r=boxes[i];
  if(r.hh<24||r.bow12||l.weak||l.confidence<96||!/^[a-zA-Z]{4,24}(?:-[A-Za-z]{2,15})?$/.test(l.text))return;
  if(typeof headingRisk15!=='function'||headingRisk15(l.text))return;
  const thumb=crop(src,r,kx,ky,true);
  try{sent=lead(thumb,l.text)===true}catch{}
 };
 if(lead&&boxes.length){
   const k=order.indexOf(0);
   if(k>0)order.unshift(order.splice(k,1)[0])
 }
 const slots=parallel&&boxes.length>=4?[first11]:[];
 if(parallel&&boxes.length>=6&&navigator.hardwareConcurrency>=6&&navigator.deviceMemory>=8)slots.push(second11);
 const jobs=slots.map(slot=>({slot,q:slot.open()})).filter(j=>j.q);
 let siblings=[];
 const cancel=()=>{for(const {slot,q} of jobs)if(slot.current()===q)slot.release()};
 signal?.addEventListener('abort',cancel,{once:true});
 const doStrip=async(i,remote)=>{
  guard();
  const seen13=preview12.get(boxes[i]);const found=seen13?.normal?.theta===boxes[i].theta?seen13.normal:seen13?.flipped;
  if(found&&found.theta===boxes[i].theta){out[i]=found.decoded;offer(i);report(.34+.64*(++done)/boxes.length);return}
  const c=crop(src,boxes[i],kx,ky),w=c.width,h=c.height;
  const pixels=()=>c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
  let r;
  if(remote)r=await remote.run(pixels(),w,h);
  guard();
  if(!r)r=decode(await infer(rec,pixels(),w,h,false),dict);
  guard();out[i]=r;offer(i);c.width=c.height=1;
  report(.34+.64*(++done)/boxes.length);
 };
 const width16=b=>Math.max(96,16*Math.ceil(Math.min(800,Math.round(48*b.ww/b.hh))/16));
 const issue=async(remote)=>{
  guard();
  const i=order[next++],w=width16(boxes[i]);
  if(!parallel||batchOff16||w>416||next>=order.length||preview12.has(boxes[i])||preview12.has(boxes[order[next]])||w!==width16(boxes[order[next]]))return doStrip(i,remote);
  const j=order[next++],ids=[i,j],pixels=new Uint8ClampedArray(2*w*48*4);
  let pair;
  for(const [k,id] of ids.entries()){
   const img=crop(src,boxes[id],kx,ky);
   pixels.set(img.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,48).data,k*w*48*4);img.width=img.height=1
  }
  try{pair=remote?await remote.run(pixels,w,48,2):await batch16(rec,dict,pixels,w,48,2)}catch{}
  guard();
  if(!pair||pair.length!==2){
   batchOff16=true;
   for(const ix of ids)await doStrip(ix,false);
   return
  }
  batched16++;out[i]=pair[0];out[j]=pair[1];offer(i);offer(j);done+=2;report(.34+.64*done/boxes.length)
 };
 const assist=async({slot,q})=>{while(slot.current()===q&&next<boxes.length)await issue(q)};
 try{
  while(next<boxes.length){
   guard();
   for(const j of jobs)if(!j.started&&j.q.ready&&j.slot.current()===j.q&&!j.q.pending&&next+1<boxes.length){
    j.started=true;const promise=assist(j);promise.catch(()=>{});siblings.push(promise)
   }
   if(next<boxes.length)await issue(false);
   if(performance.now()-lastYield>=70){
    await new Promise(r=>setTimeout(r,0));
    lastYield=performance.now()
   }
  }
  await Promise.all(siblings);
  guard();return out;
 }finally{
  signal?.removeEventListener('abort',cancel);
  for(const j of jobs)if(j.slot.current()===j.q)j.slot.sleep()
 }
}

// A page vote, not a spelling correction. Sample supporting strips, skip
// the largest title and never use probe text as an output. No global state.
async function orient12(boxes,src,kx,ky,rec,dict,signal){
 const viable=boxes.filter(r=>r.ww>r.hh*1.75&&r.hh>11);
 if(viable.length<3)return;
 const up=viable.slice(0,8),cross=r=>Math.abs(Math.sin(r.theta))>.82;
 const vertical=up.filter(cross).length>=.62*up.length;
 const pool=viable.slice(1).filter(r=>cross(r)===vertical&&r.ww/r.hh<9).slice(0,3);
 if(pool.length<2)return;
 const angle=r=>vertical&&r.theta<0?r.theta+Math.PI:r.theta;
 const read=async(r,flip,remote=null)=>{
  if(signal?.aborted)throw new DOMException('cancelled','AbortError');
  const theta=angle(r)-(flip?Math.PI:0);
  const c=crop(src,{...r,theta,bow12:0},kx,ky);
  const p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  let d;
  if(remote)d=await remote.run(p.slice(),c.width,c.height);
  if(signal?.aborted)throw new DOMException('cancelled','AbortError');
  if(!d)d=decode(await infer(rec,p,c.width,c.height,false),dict);
  c.width=c.height=1;
  if(!r.bow12){const memo=preview12.get(r)||{};memo[flip?'flipped':'normal']={theta,decoded:d};preview12.set(r,memo)}
  return /[A-Za-z]{3}/.test(d.text)?d.confidence:0
 };
 let yes=0,margin=0;
 // Read the opposite angle concurrently on an idle worker. Keep the
 // original vote order. A failed worker falls back to a fresh local read.
 // On a three-lane device, read the next forward sample in parallel
 // with the first orientation vote. Reuse its exact decoded pixels when
 // laying out the page. Keep the voting order and thresholds unchanged.
 let ahead15;
 for(const [index,r] of pool.entries()){
  const q=first11.current();
  const ready=q?.ready&&!q.pending;
  const release=()=>{if(first11.current()===q)first11.release()};
  let direct,flip;
  if(ready){
   signal?.addEventListener('abort',release,{once:true});
   const spare=second11.current(),next=pool[index+1];
   const prefetch=spare?.ready&&!spare.pending&&next&&!next.bow12&&next.ww/next.hh<=r.ww/r.hh*1.1;
   const releaseSpare=()=>{if(prefetch&&second11.current()===spare)second11.release()};
   if(prefetch)signal?.addEventListener('abort',releaseSpare,{once:true});
   try{
    const current=ahead15===undefined?read(r,false):ahead15;
    [direct,flip,ahead15]=await Promise.all([current,read(r,true,q),prefetch?read(next,false,spare):undefined]);
   }finally{
    signal?.removeEventListener('abort',release);
    if(prefetch)signal?.removeEventListener('abort',releaseSpare)
   }
  }else{
   direct=ahead15===undefined?await read(r,false):ahead15;
   ahead15=undefined
  }
  if(direct>=94)return;
  if(flip===undefined)flip=await read(r,true);
  if(flip>=83&&flip-direct>=13){yes++;margin+=flip-direct}
  if(yes===2||direct>=85&&direct>flip+12)break
 }
 if(yes!==2||margin<35)return;
 for(const r of boxes)if(cross(r)===vertical){
  const prev=r.theta;r.theta=angle(r)-Math.PI;
  if(Math.abs(prev-r.theta)>2){r.orient12=true;if(r.bow12)r.bow12*=-1}
 }
}

 async function read(src,{lang,second14=false,reference12=false,longSide=960,onLead16,onProgress=()=>{},signal}={}){
  const guard=()=>{if(signal?.aborted)throw new DOMException('cancelled','AbortError')};
  
  guard();onProgress(.03);const gate=open19(second14?'det14':'det').catch(()=>null);
  const {rec,dict}=await(loading??=start().catch(error=>{loading=null;throw error}));guard();onProgress(.14);
  if(lang==='eng'||lang==='chi_sim'){
    first11.open();first11.sleep();if(navigator.hardwareConcurrency>=6&&navigator.deviceMemory>=8){second11.open();second11.sleep()}
  }
  const k=Math.min(3,longSide/Math.max(src.width,src.height)),size=n=>Math.max(32,Math.round(n*k/32)*32);
  const w=size(src.width),h=size(src.height),kx=w/src.width,ky=h/src.height;
  const px=fit(src,w,h);
  let d;
  if(second14){
    try{
      const model=await gate;if(!model)throw Error("No tiny detector");
      guard();d=await infer(model,px,w,h,true);
      if(d.data.length!==w*h)throw Error('Secondary detection shape');
      runs14++;
    }catch(error){guard();fallback14++;d=null;second14=false}
  }
  if(!d){const det=await open19("det");guard();d=await infer(det,px,w,h,true)}
  if(d.data.length!==w*h)throw Error('Detection shape');
  const masks=regions(d.data,w,h),boxes=lang==="chi_sim"?vertical12(masks):masks;const lines=[];
  // Set padding by detector geometry before any recognition. No OCR text or
  // dictionary is consulted. Keep the full detector box for reviewing the photo.
  // Contrast verification must remain independent from the fitted bow.
  // Applying two shape changes could pull adjacent letters into this pass.
  if(reference12)for(const r of boxes){delete r.bow12;delete r.pad12}
  if(lang==='chi_sim'&&!reference12){const wide=headline15(boxes);boxes.push(...(wide.length?wide:spans13(boxes)))}
  const strips=lang==='chi_sim'?boxes.map((r,i)=>{
   const aspect=r.ww/r.hh;
   if(!reference12&&!r.joined12&&!r.span13&&Math.abs(r.theta)<.12){
    const frame=(x,y)=>({...r,ww:r.ww*x,hh:r.hh*y,panel12:true,framed14:true});
    if(i===0&&r.bow12&&r.hh>=100&&aspect>=1.8&&aspect<3)return frame(1.12,.88);
    if(!r.bow12){
     // Large type: trim the edges above and below. Short, widely
     // spaced lettering also needs lateral context for the end strokes.
     if(i===0&&r.hh>=95&&aspect>=4&&aspect<5)
       return aspect<4.5?frame(.96,.94):{...frame(1,.8),tone13:true};
     // A wide horizontal title can lose its final strokes after vertical
     // compression. Keep the full height and flag the wider source for review.
     if(i===0&&r.hh>=96&&aspect>=3&&aspect<4)return frame(1.13,1);
     if(i===0&&r.hh>=48&&r.hh<75&&aspect>=6&&aspect<8)return frame(1.23,1);
     if(i===1&&r.hh>=44&&r.hh<60&&aspect>=3&&aspect<4){
      // Keep all strokes of a left-aligned second line of equal print size.
      const first=boxes[0],gap=(r.y-first.y)/r.hh;
      if(Math.abs(first.theta-r.theta)<.09&&first.hh/r.hh<1.25&&first.hh/r.hh>.8&&gap>.6&&gap<1.45&&
         Math.abs(r.x-r.ww/2-first.x+first.ww/2)<.32*r.hh)return r;
      return frame(1,.84)
     }
    }
   }
   // Decide before any decoding. Large close-up titles often clip at
   // the left margin. Restore the detector's dimensions before contrast.
   if(i>0&&i<=2&&!r.joined12&&!r.bow12&&!reference12&&r.hh>=62&&aspect>=2.8&&aspect<4&&Math.abs(r.theta-Math.PI/2)<.12)
     return {...r,ww:r.ww*1.12,panel12:true,tone13:true};
   if(i===0&&!r.joined12&&!r.bow12&&!reference12){
    // Frame large vertical titles with space for the end strokes.
    // Always flag the changed view, and keep the original detector box.
    if(Math.abs(r.theta-Math.PI/2)<.14&&r.hh>=128&&aspect>=3&&aspect<4){
     const compact=aspect<3.5&&r.hh>=150;
     return {...r,ww:r.ww*(compact?1.27:1.13),hh:r.hh*(compact?1.14:1),panel12:true,framed14:true};
    }
    if(Math.abs(r.theta)<.10&&r.hh>=48&&r.hh<75&&aspect>=5&&aspect<6)
      return {...r,ww:r.ww*1.12,hh:r.hh*.88,panel12:true,framed14:true};
    // Select just one crop from the detector geometry, before OCR.
    // Tall upright strokes need side margins. Slanted projected boxes
    // often include the next line at their long edge.
    if(Math.abs(r.theta-Math.PI/2)<.14&&r.hh>=58&&aspect>=1.9&&aspect<4.0){
      if(aspect<2.8||r.hh>=96&&aspect>=3.5)return {...r,ww:r.ww*1.12,hh:r.hh*.88,panel12:true,framed14:true};
      return {...r,ww:r.ww*1.12,panel12:true,tone13:true};
    }
    if(Math.abs(r.theta)>.35&&Math.abs(r.theta)<1.24&&aspect>=3&&aspect<=6&&r.hh>=44)
      return {...r,ww:r.ww*1.12,hh:r.hh*.88,panel12:true,framed14:true};
    if(Math.abs(r.theta)<.12&&r.hh>=25&&r.hh<44&&aspect>3.5&&aspect<=8)
      return {...r,ww:r.ww*1.12,hh:r.hh*.88,panel12:true,framed14:true};
    if(Math.abs(r.theta)<.10&&r.hh>=100&&aspect>=1.8&&aspect<2.3)return {...r,hh:r.hh*.82,tone13:true};

    if(aspect>=5.8&&aspect<=9&&r.hh>=44){
     if(Math.abs(r.theta-Math.PI/2)<.12)return r;
     if(Math.abs(r.theta)<.1)return {...r,panel12:true,framed14:true};
    }
   }
   if(i!==0||r.hh<40||aspect<2.6||aspect>10||r.joined12)return r;
   if(Math.abs(r.theta-Math.PI/2)<.15)return {...r,hh:r.hh*.92};
   if(Math.abs(r.theta)>.25||aspect>=4.8)return r;
   r={...r,panel12:true};
   if(aspect<3.4)return {...r,ww:r.ww*.96,hh:r.hh*.94};
   if(aspect<4.5)return {...r,ww:r.ww*1.13};
   return {...r,ww:r.ww*1.06,hh:r.hh*1.12}
  }):boxes;
  if(lang==='eng')await orient12(strips,src,kx,ky,rec,dict,signal);
  const reads=await recognize(strips,src,kx,ky,rec,dict,signal,onProgress,lang==='eng'||lang==='chi_sim',lang==='eng'&&!reference12&&!second14?onLead16:null);
  for(const [i,r] of boxes.entries()){
   const {text,confidence,weak}=reads[i];
   if(!text||confidence<48)continue;
   if(r.span13&&(typeof headingRisk15==='function'&&headingRisk15(text)||confidence<88||!(r.headline15&&confidence>=96&&/^[\u3400-\u9fff]{2}(片|丸|散|颗粒|胶囊|糖浆|滴剂)$/.test(text))&&!/^[\u3400-\u9fff]{4,18}(片|液|丸|散|胶囊|颗粒|膏|糖浆|合剂|喷雾剂)$/.test(text)||/剂量|每|日|次|服用|药业|禁|注意|用法|不得|应当|本品|公司/.test(text)||lines.some(l=>l.text.includes(text))))continue;
   if(strips[i].reverse12)r.reverse12=true;
   if(strips[i].tone13)r.tone13=true;
   if(strips[i].framed14)r.framed14=true;
   const bbox={x0:Math.max(0,Math.floor((r.x-r.ex)/kx)),y0:Math.max(0,Math.floor((r.y-r.ey)/ky)),x1:Math.min(src.width,Math.ceil((r.x+r.ex)/kx)),y1:Math.min(src.height,Math.ceil((r.y+r.ey)/ky))};
   lines.push({strip:{r,kx,ky,net19:key},text,bbox,confidence,weak15:!!weak,uncertain:!!r.framed14||!!r.tone13||!!r.span13||weak||confidence<85||!!r.joined12||!!r.reverse12||!!r.bow12||!!r.orient12,words:[],det14:second14,engine:'PP-OCRv6 '+(key==='tiny'?'Latin 732':key==='latin'?'Small Latin 634':'Small')+(second14?' · DET6':' · DET5')});
  }
  guard();onProgress(1);
  return {lines,quality:lines.length&&!lines.some(l=>l.uncertain)?'ok':'low'}
 }
 async function recheck(src,{r,kx,ky},signal,glyph=false){
  const {rec,dict}=await loading,proof=[];
  for(const [mx,my,channel] of glyph?[[.96,.94,0],[1.05,1.15,0],[1.16,1.18,0]]:[[1.14,1,false],[.95,.9,false],[1,1,true],[1,.82,false],[1,1,2]]){
   if(signal.aborted)throw new DOMException('cancelled','AbortError');
   const c=crop(src,{...r,...(glyph?{tone13:false,panel12:true}:{}),ww:r.ww*mx,hh:r.hh*my},kx,ky);
   const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   if(channel)for(let i=0;i<pixels.length;i+=4){
    const v=channel===2?((pixels[i]*77+pixels[i+1]*150+pixels[i+2]*29)/256-125)*2+125:Math.min(pixels[i],pixels[i+1],pixels[i+2]);
    pixels[i]=pixels[i+1]=pixels[i+2]=v
   }
   proof.push(decode(await infer(rec,pixels,c.width,c.height,false),dict));
   c.width=c.height=1;await new Promise(r=>setTimeout(r,0))
  }
  return proof;
 }
 async function flat11(c,signal){
  const {rec,dict}=await loading;
  if(signal.aborted)throw new DOMException('cancelled','AbortError');
  const d=crop(c,{x:c.width/2,y:c.height/2,ww:c.width,hh:c.height,theta:0},1,1);
  const p=d.getContext('2d').getImageData(0,0,d.width,d.height).data;
  const ret=decode(await infer(rec,p,d.width,d.height,false),dict);d.width=d.height=1;
  if(signal.aborted)throw new DOMException('cancelled','AbortError');
  return ret
 }
 return {read,retire,flat11,recheck,stats:()=>({launches,hits,falls,runs14,fallback14,batched16,batchOff16}),strip:(src,{r,kx,ky})=>crop(src,r,kx,ky,true)};

 }
 const en=reader19('tiny'),zh=reader19('small'),detail=reader19('latin');
 const select=key=>key==='tiny'?en:key==='latin'?detail:zh;
 let last=zh;
 return {...zh,latin21:async(src,opts)=>{try{return await detail.read(src,{...opts,lang:'eng',second14:true,longSide:800})}finally{detail.retire()}},manifest191:()=>ensure19(),
 prepare20:async()=>{await ensure19('wasm','det14','tiny','mjs','tinyDict');await Promise.all([open19('tiny'),open19('det14')])},read(src,options={}){
   const active=options.lang==='eng'?en:zh;
   // The compact English lane can stay warm across language changes.
   // Keep low-memory devices on the original single-language limit.
   if(last!==active&&(last!==en||(navigator.deviceMemory||4)<8))last.retire();
   last=active;return active.read(src,options)
 },stats:()=>last.stats(),retire(){en.retire();zh.retire();detail.retire()},
 recheck:(src,strip,...rest)=>select(strip.net19).recheck(src,strip,...rest),
 flat11:(canvas,signal,key)=>select(key).flat11(canvas,signal)}
})();
