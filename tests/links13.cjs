const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const ctx=vm.createContext({});for(const p of ['mobile','paddle'])vm.runInContext(fs.readFileSync(__dirname+'/../'+p+'.js','utf8').replace('return {read,retire,','return {spans13,read,retire,'),ctx);
const row=(text,x,y,ww=180,hh=52,theta=0)=>({text,confidence:98,strip:{r:{x,y,ww,hh,theta}}});
const pair=(s='TESTER',v='Drops')=>[row(s,150,170),row(v,139,217,95,36)];
for(const word of ['未成年人','请勿吞咽','使用前','生产批号','不适用','有效期','药物名称','包装内','注意事项','儿童慎用','贮藏方法','批准文号','不得吞咽'])assert(!ctx.pairs13(pair(word,'胶囊')).length,word)
for(const word of ['LOT','EXP','Batch','Powerful','Gentle','Excellent','Preservative','Rapid','Warnings','Dosage','Adults','Caution','Keep','Date'])assert(!ctx.pairs13(pair(word)).length,word)
for(const key of ['DANGER POISON','BREAST FEEDING','DURING PREGNANCY','STORAGE CONDITIONS','SEEK HELP','SEVERE ALLERGIES','BOTTLE SIZE','OPEN HERE','MEDICATION GUIDE','CHECK SEAL','MULTI SYMPTOM','DANGER','POISON','SEVERE','PREGNANCY','ALLERGY'])assert.equal(ctx.pairs13(pair(key,'COUGH SYRUP')).length,0,key);
assert.equal(ctx.pairs13(pair('Example','Cough Syrup')).length,1);
assert.equal(ctx.pairs13(pair('GENTLE HERBAL','COUGH SYRUP')).length,0);
assert.equal(ctx.pairs13(pair('MAXIMUM RELIEF','COUGH SYRUP')).length,0);
assert.equal(ctx.pairs13(pair('LOT NUMBER','COUGH SYRUP')).length,0);
assert.equal(ctx.pairs13(pair())[0].text,'TESTER Drops');
for(const x of ['Warnings','Discard','ANTISEPTIC','0.25 MG','Each','Adults:','Do not use','NOT FOR','Shake well','Stop if rash','Drug','5.0','Directions','Contains','For','Dosage','Ingredients','External Only','Store','Take','After','Daily','500 MG','Expiry'])assert(!ctx.pairs13(pair(x)).length,x);
for(const x of ['Extra','LOT 500','mg','IU','mg/ml','Once Daily','0.25 MG EACH','Take','tablets extra','XR 5','NOT FOR'])assert(!ctx.pairs13(pair('Example',x)).length);
for(const mod of [{confidence:87},{extra:true},{second:'other'},{conflict:true},{multiple:true},{hint10:{}},{checked08:true,conflict:true}]){
 const z=pair();Object.assign(z[0],mod);assert(!ctx.pairs13(z).length)
}
for(const x of [row('other',139,194),row('1 mg',139,196),row('Syrup',138,224,90,38)])assert(!ctx.pairs13([...pair(),x]).length);
assert(!ctx.pairs13([pair()[0],row('Drops',380,204)]).length);
const spans=vm.runInContext('ChineseOCR.spans13',ctx),left=row('A',130,90,144,68).strip.r,right=row('B',264,90,150,69).strip.r;
assert.equal(spans([left,right]).length,1);
for(const mod of [{x:405},{theta:.21},{y:114},{bow12:3},{hh:32}])assert.equal(spans([left,{...right,...mod}]).length,0);
assert.equal(ctx.translationFor({strip:{r:{span13:true}},text:'test'}).kind,'hold');
(async()=>{
 for(const token of ['1000U','200 1U','25 lU','2 I U']){
  const test=vm.createContext({ChineseOCR:{read:async(_,opts)=>{seen.push(opts.longSide);return {lines:['Stable','Bottle','Label',token].map(t=>row(t,150,100))}}}});
  const seen=[];vm.runInContext(fs.readFileSync(__dirname+'/../mobile.js','utf8'),test);
  test.recoveryView=()=>null;test.recoverArc11=async()=>{};
  await test.readHandheld({width:2200,height:2100},{lang:'eng',enhance:true,signal:{},onProgress(){}});
  assert.deepEqual(seen,[960,1280],token)
 }
 console.log('PASS ME13 pair rejection, overlap, retained units, uncertainty and geometry')
})().catch(e=>{console.error(e);process.exitCode=1})
