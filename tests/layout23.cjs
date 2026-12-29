const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(__dirname+'/../mobile.js','utf8'),ctx);
let checks=0
function mk(strings,k,x,y,a){
 return strings.map((text,i)=>({text,confidence:99,strip:{net19:'tiny',kx:1,ky:1,r:{x:x-i*k*50*Math.sin(a),y:y+i*k*50*Math.cos(a),area:k*k*4500,ww:k*310,hh:50*k,theta:a}}}))
}
for(const a of [0,.12,-.19,1.42]){
 const make=()=>[...mk(['Demoavir Sodium and Examplepril','Tablets IP'],1,220,135,a),...mk(['Demoavir Sodium and','Examplepril','Tablets IP'],.56,720,490,a)]
 const r=make(),raw=JSON.stringify(r),v=ctx.columns22(r);
 assert.equal(v.length,1);assert(v[0].duplicatePanel23);assert.deepEqual(Array.from(v[0].indices),[0,1]);assert.equal(v[0].kind,'hold');assert.equal(JSON.stringify(r),raw);checks++;
 for(const s of ['500','MJ','0.1%','ml','Warning','Take','Do not','with','10 mcg','1 U','５mg','plus','m+cg','IU','每日','0.9%','9 mg','→']){
   for(const i of [0,1]){
    const t=make().slice(0,2);t[i].text+=' '+s;assert.equal(ctx.columns22(t).length,0,s);checks++
   }
 }
 for(const f of ['edited','conflict','multiple','extra','hint10','evidence11','unitGap191','measure191','volume15','second']){
  const t=make().slice(0,2);t[0][f]=true;assert.equal(ctx.columns22(t).length,0);checks++
 }
 const amb=make(); amb[1].strip.r.x+=700;assert(!ctx.columns22(amb).some(q=>q.indices.includes(0)));checks++;
}
console.log('PASS split panel and quantity safety',checks);
