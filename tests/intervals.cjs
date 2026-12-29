'use strict';
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),path=require('node:path');
const label='ranges',base=path.resolve(__dirname,'..');
if(!/^[a-zA-Z0-9_-]+$/.test(label))throw Error();
const ctx=vm.createContext({lines:[]}),sha={},rows=[];
for(const f of ['translate.js','guards.js','mobile.js']){
 const s=fs.readFileSync(path.join(base,f),'utf8');sha[f]=crypto.createHash('sha256').update(s).digest('hex');vm.runInContext(s,ctx)
}
for(const s of ['Store at 2°C-8°C','Store at 2°C - 8°C','Store at 2°C to 8°C','Store at 2 - 8°C','Store at 2-8°C','2℃-8℃保存','贮藏：2℃-8℃保存','Store at 2°C – 8°C','Storage: Store at 2°C - 8°C','Store at 2.5°C - 8.5°C','Store at 40°F-77°F','Store at 40 - 77°F','Store below 0°C','LOT AB-21','5 mg/2 mL','0.5毫克/片']){
 ctx.lines=[{text:s}];const shown=ctx.translationFor(ctx.lines[0]);rows.push({s,shown,pass:shown.kind==='full'})
}
for(const [s,t] of [['-20°C','20°C'],['-0.5 mg','0.5 mg'],['Store at -20°C','在20°C保存'],['Store at 2°C-8°C','在2°C至-8°C保存'],['Store at 2°C-8°C','在2°C至8°F保存'],['Store at 2°C-8°C','在8°C至2°C保存']])rows.push({s,t,pass:!ctx.MEGuard.same(s,t)});
const out={time:new Date(),sha,base,total:rows.length,pass:rows.filter(x=>x.pass).length,rows};if(out.pass!==22)throw Error('Invalid sign or range handling');console.log('PASS 22 range and sign checks');
