'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),name=process.argv[3]||'base';
if(!/^[a-zA-Z0-9_.-]+$/.test(name))throw Error('Bad result name');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const files=['translate.js','guards.js','mobile.js'];
const src=files.map(f=>fs.readFileSync(path.join(root,f),'utf8'));
const ctx=vm.createContext({lines:[]});for(const s of src)vm.runInContext(s,ctx);
const out=[];function test(group,input,target,pass,actual){
 out.push({id:out.length+1,group,input,target,pass,actual})
}
function display(words,idx=0){
 ctx.lines=words.map((text,i)=>({text,confidence:98,bbox:{x0:2,y0:10+i*31,x1:220,y1:38+i*31}}));
 return ctx.translationFor(ctx.lines[idx])
}
function suppress(group,words,idx=0){
 const r=display(words,idx);
 test(group,words,'No standalone affirmative content at row '+(idx+1),['hold','check','none'].includes(r.kind),r)
}
for(const t of ['Aspirin-free','Aspirin free','Aspirin- free tablets','non-aspirin','contains neither aspirin','Free of aspirin','Doesn’t contain aspirin',"Doesn't contain ibuprofen",'Contains NO aspirin','No aspirin added','Aspirin excluded','Excluding aspirin','Contains zero aspirin','Contains no ibuprofen','Aspirin absent','Contains neither aspirin nor ibuprofen','ASPIRIN WITHOUT CAFFEINE','Aspirin only if','勿冷藏保存','冷藏保存除外','非口服','除非另有说明，冷藏保存'])suppress('negated',[t]);
for(const t of ['Store at 25°C to 35°F','Store at 25°C to 10°C','Store at 5-1°C','Store at 50°F to 45°F','在15℃至5℃保存','25℃至2°C保存','Store at 6°C to 3℃','Storage: Store at 20°C to 15°C','【贮藏】20℃至10℃保存'])suppress('range',[t]);
for(const t of ['20 mg\n5 mL','0,5 mg','2 5 mg','1.05.0 mg','1 mg/0 ml','5 mg/','5O mg','0.5\u200bmg','25 mg unless','0.5\u202emg','500 MJ','含量不低于5毫克','每次2片','Do not use if seal is'])suppress('broken',[t]);
for(const a of [['不得','冷藏保存'],['请勿','冷藏保存'],['不可','冷藏保存'],['禁止','口服'],['非','处方药'],['Do not','Keep refrigerated'],['DO NOT','STORE AT ROOM TEMPERATURE'],['Not for','Oral use'],['Never','Keep refrigerated'],['Free of','Aspirin'],['Does not contain','Ibuprofen'],['不含','布洛芬']])suppress('split',a,1);
for(const [a,b] of [['5 mg','5 mg（微克）'],['5 mg','5 mg（克）'],['5 mg/2 mL','5 mg/2 mL（微克／毫升）'],['25 IU','25 IU（毫克）'],['1 mL','1 mL（升）'],['0.5 mg','-0.5 mg'],['-20°C','20°C'],['Store below 30°C','高于30°C保存'],['Store above 25°C','低于25°C保存'],['5 mg','50 mg'],['5 mg','5 mcg'],['1 mg/2 mL','1 mg 2 mL'],['20 mg','20 MJ'],['1.5%','1.5'],['1微克','1微克 (mg)'],['8毫克','8毫克 (g)']]){
 const r=ctx.MEGuard.same(a,b);test('guard',[a,b],'reject changed output',!r,r)
}
for(const [a,b] of [['5 mg','毫克'],['25 mcg','微克'],['1.5 mg/mL','毫克'],['0.5毫克/片','mg'],['10毫升','mL'],['Do not freeze','勿'],['Do not refrigerate','勿'],['Do not use if seal is broken','勿'],['Aspirin','阿司匹林'],['Ibuprofen','布洛芬'],['非处方药','Nonprescription'],['Sugar free','无糖'],['Alcohol free','不含酒精'],['Store at 2°C to 8°C','至'],['Store below 25°C','低于'],['Store above 15°C','高于'],['Store at 2-8°C','2-8'],['在2℃至8℃保存','to'],['国药准字H12345678','H12345678'],['EXP 2028-01','2028-01'],['Keep refrigerated','冷藏']]){
 const r=display([a]);test('positive',a,b,r.kind==='full'&&r.translation.includes(b),r)
}
const summary={};for(const r of out){const g=summary[r.group]??={total:0,pass:0,fail:[]};g.total++;if(r.pass)g.pass++;else g.fail.push(r.id)}
const pass=out.filter(r=>r.pass).length;
const result={date:new Date(),root,node:process.version,sha:Object.fromEntries(files.map((f,i)=>[f,hash(src[i])])),script:hash(fs.readFileSync(__filename)),n:out.length,pass,summary,out};
if(pass!==94)throw Error(JSON.stringify(summary));console.log('PASS 94 negation, context, quantity and gloss tests');
