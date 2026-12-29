const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(__dirname+'/../paddle.js','utf8').replace('return {read,retire,','return {vertical12,bow12,reverse12,read,retire,')+';globalThis.t=ChineseOCR',ctx)
const {vertical12,bow12,reverse12}=ctx.t;
const a={x:150,y:170,ww:140,hh:53,theta:Math.PI/2},b={x:151,y:280,ww:62,hh:46,theta:1.46};
const box=vertical12([a,b]);assert.equal(box.length,1);assert.equal(box[0].y-box[0].ey,100);assert.equal(box[0].y+box[0].ey,311)
for(const diff of [{y:322},{x:175},{hh:30},{theta:0},{y:171},{x:130},{ww:90}])assert.equal(vertical12([a,{...b,...diff}]).length,2)
assert.equal(vertical12([a,b,b]).length,3)
for(const step of [0,1,2,3,4,5,6,7,8]){
 const pixels=[],W=180;
 for(let i=0;i<W;i++)for(let j=0;j<22;j++)pixels.push(W*(j+Math.round(step*(1-(i/90-1)**2)))+i)
 const bow=bow12(pixels,pixels.length,W,1,0,0,0,W,22+step);
 assert(Number.isFinite(bow)&&bow>=0&&bow<=11);if(step<3)assert(!bow);if(step>6)assert(bow>0)
}
for(const value of [0,127,210,255]){
 const im={width:48,height:48,getContext(){return {getImageData:()=>({data:new Uint8ClampedArray(4*48*48).fill(value)}),putImageData(){throw Error("neutral source changed")}}}}
 reverse12(im,{panel12:true})
}
console.log('PASS ME12 geometry, cross-column and neutral color guards')

const prog=fs.readFileSync(__dirname+'/../mobile.js','utf8');
const trial=async w=>{
 const scales=[],m=vm.createContext({ChineseOCR:{read:async(_,o)=>{scales.push(o.longSide);return {lines:[{text:'mg'}]}}},recoveryView:()=>null})
 vm.runInContext(prog,m);m.recoveryView=()=>null;m.recoverArc11=async()=>{};await m.readHandheld({width:w,height:w},{lang:'eng',enhance:true,signal:{},onProgress(){}});
 return scales.slice(0,2)
};
(async()=>{assert.deepEqual(await trial(3000),[960,1280]);assert.deepEqual(await trial(1100),[800,960]);console.log('PASS ME12 sparse frame changes scale')})().catch(e=>{console.error(e);process.exitCode=1})

async function conservative(){
 const a={text:'Example',confidence:97},b={text:'Label',confidence:96},n={text:'1 mg',confidence:99};
 const m=vm.createContext({ChineseOCR:{read:async()=>({lines:[a,b,n]})},recoveryView:(src,ceiling,review)=>{assert.equal(ceiling,100);review.single=true;return null},recoverArc11:async()=>{}})
 const view=m.recoveryView;vm.runInContext(prog,m);m.recoveryView=view;m.recoverArc11=async()=>{};
 const d=await m.readHandheld({width:2800,height:2400},{lang:'eng',enhance:true,signal:{},onProgress(){}})
 assert(d.lines.length===3&&d.lines.every(l=>l.single12&&l.uncertain));assert.equal(d.quality,'low')
 console.log('PASS ME12 single-view lines require manual review')
}
conservative().catch(e=>{console.error(e);process.exitCode=1})
