'use strict';
// Offline release test. Optional evaluation: node tests/bilingual09.cjs /path/to/work/ME09
// In development the unchanged V0.8.1 guard and UI are read from the sibling baseline.
// Complete generic names, not brand or product identities. Reference entries:
// https://mpa.shaanxi.gov.cn/ztzl/ypzcgl/fzyyzxpj/201706/t20170622_2422312.html 6-1
// https://mpa.shaanxi.gov.cn/ztzl/ypzcgl/fzyyzxpj/202008/t20200806_2422623.html 29-128
// https://hrss.tj.gov.cn/zhengwugongkai/zhengcezhinan/zxwjnew/202012/W020201206005868511362.pdf pp.217,234
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const app=path.resolve(__dirname,'..');
const task=process.argv[2]?path.resolve(process.argv[2]):null;
const original=path.resolve(task||path.dirname(app),'../../outputs/MedEcho-0.8.1');
function runtime(folder){
 const c=vm.createContext({lines:[]});
 for(const f of ['translate.js','guards.js','mobile.js']){
  let filename=path.join(folder,f);
  if(f!=='translate.js'&&!fs.existsSync(filename))filename=path.join(original,f);
  vm.runInContext(fs.readFileSync(filename,'utf8'),c);
 }
 return (text,options={})=>{
   c.lines=[{text,...options}];
   return c.translationFor(c.lines[0]);
 };
}
const run=runtime(app);
const exact=[
 ['阿普唑仑片','Alprazolam tablets'],['戊酸雌二醇片','Estradiol valerate tablets'],
 ['石杉碱甲片','Huperzine A tablets'],['草酸艾司西酞普兰片','Escitalopram oxalate tablets'],
 ['盐酸西替利嗪片','Cetirizine hydrochloride tablets'],['盐酸二甲双胍片','Metformin hydrochloride tablets'],
 ['肠溶阿司匹林','Enteric-coated aspirin'],['镇痛药/利尿药/抗组胺药','Pain reliever/diuretic/antihistamine'],
 ['样盒','Sample box'],['储存','Storage']
];
const development=[
 ['5mg×14片','5mg × 14 tablets'],['50μg×10片×4板','50μg × 10 tablets × 4 blisters'],
 ['【规格】5mg','Strength · 5mg'],['【成份】草酸艾司西酞普兰','Ingredients · Escitalopram oxalate'],
 ['每瓶装3.7克，每盒装20瓶','3.7克 (g) per bottle, 20 bottles per box'],
 ['【包装】铝塑包装，每盒14片。','Packaging · Aluminum-plastic packaging, 14 tablets per box'],
 ['每盒装20瓶','20 bottles per box'],['500TABLETS','500片'],['NDC21130-291-14','美国国家药品编码 21130-291-14'],
 ['严禁用于食品和饲料加工','Use in food and animal feed processing is strictly prohibited'],
 ['请仔细阅读说明书并在医师指导下使用','Read the package insert carefully and use under a physician’s guidance']
];
const unsafe=['5OO mg','500 MJ','O.5mg×14片','50ug×10粒','0.5mgx14片','5mg×14片除外','1 mg/5 mI',
 '储存：严禁用于食品和饲料加工','阿普唑仑片禁用','禁止用于戊酸雌二醇片','Non-Alprazolam tablets',
 '5 mg /10 mL +','5mg×0片','5mg×14片×','5mg×1O片','5 mg + 5 mg','500mg..','0·05mg×5片',
 '50μg×10片×4板每次','500TABLETS unless','500TABLETS daily','Use only if','阿普唑仑片或','5mg×14片或10片'];
let assertions=0;
function verify(text,expect,target){
 const r=run(text);assert.equal(r.kind,'full',text);assert.equal(r.target,target,text);
 assert.equal(r.translation,expect,text);assertions++;
}
for(const [zh,en] of exact){
 verify(zh,en,'en');
 verify(en,zh==='储存'?'贮藏':zh,'zh');
}
for(const [source,ref] of development)verify(source,ref,/[\u3400-\u9fff]/.test(source)?'en':'zh');
for(const source of unsafe){
 const r=run(source);assert.ok(!['full','terms'].includes(r.kind),source);assert.ok(!r.translation,source);assertions++;
}
for(const flag of ['conflict','multiple','uncertain','extra']){
 assert.ok(['hold','check'].includes(run('阿普唑仑片',{[flag]:true}).kind));assertions++;
}
console.log('PASS',assertions,'additional exact, contextual and malformed-label checks');
// Additional tests for revision 2. Preserve both order and units exactly through the UI guard.
const sources=require('./generic09.json');
let tested=0;
for(const [zh,en,source] of sources){
 assert.match(source,/^https:\/\//);
 assert.equal(run(zh).translation,en);
 assert.equal(run(en).translation,zh);
 assert.notEqual(run('Not '+en).kind,'full');
 assert.notEqual(run('禁止'+zh).kind,'full');
 tested+=4;
}
for(const [a,b] of [
 ['250 mg per 5 mL','250 mg per 5 mL（毫克／毫升）'],['0.05 µg per 0.1 mL','0.05 µg per 0.1 mL（微克／毫升）'],
 ['5 μg per 10 mL','5 μg per 10 mL（微克／毫升）'],['5 mcg per 3 ml','5 mcg per 3 ml（微克／毫升）'],
 ['30 x 2 mL','30 × 2 mL（毫升）'],['100 Per Box','每盒100个'],['10%','10% · 百分比'],
 ['For oral inhalation only','仅供经口吸入'],['For oral use only','仅供口服'],
 ['Not a child-resistant package.','本包装不具备防止儿童开启的设计'],
 ['This package is child-resistant.','此包装具有防止儿童开启的设计'],
 ['Do not crush or chew.','请勿压碎或咀嚼'],['请勿压碎或咀嚼','Do not crush or chew'],
 ['buPROPion HCl','盐酸安非他酮'],['Sodium Sulfacetamide','磺胺醋酰钠']
]){assert.equal(run(a).translation,b,a);tested++}
for(const a of [
 '250 mg per 0 mL','1.5 µg per 0.0 mL','250 mg per mL','5 mg per 10 m1','500 MJ per 5 mL',
 '0,5 mg per 10 mL','500 μg per 5 mL unless','500 µg per 5 mL or 1 mL','05 mg per 1O mL',
 '1,250 mcg','5,000 USP Units/mL','30 MG','250 MG','100 Per Box except','30 x 2','30 x 2 mI',
 '30 x 2 MJ','Do not crush or chew unless','For oral inhalation only if','Do not use for oral inhalation only',
 'Not a child-resistant package unless','This package is child-resistant if','Not for oral use only',
 '非仅供经口吸入','除非请勿压碎或咀嚼','Storage: Duloxetine','Active ingredient: Do not crush or chew.'
]){const r=run(a);assert.ok(!['full','terms'].includes(r.kind),a+' '+JSON.stringify(r));tested++}
console.log('PASS',tested,'revision 2 generic, unit, route, conditional and polarity checks');
if(!task)process.exit(0);
const frozen={
 'photos/truth.json':'1257853f54e1d964e492347a1b9eee16b81ffed2477aa6e84132f233413c585a',
 'product/truth.json':'25d21fce2376ef99610ccabb04bb397408e5c92ad5fa257634b5d7eb1f9e6510',
 'product/translation.json':'fa61b2d8cd835d86bd9d58d79c804b522a16cd6ba58e03eda3381e017fc7a425'
};
const read=file=>{
 const data=fs.readFileSync(path.join(task,file));
 assert.equal(require('node:crypto').createHash('sha256').update(data).digest('hex'),frozen[file],file);
 return JSON.parse(data);
};
const before=runtime(original);
// Historical OCR over all image conditions. Every row including repeated/noisy rows counts.
for(const [name,folder] of [['v081',original],['v09r2',app]]){
 const ctx=vm.createContext({lines:[]});
 for(const f of ['translate.js','guards.js','mobile.js']){
  const local=path.join(folder,f);
  vm.runInContext(fs.readFileSync(fs.existsSync(local)?local:path.join(original,f),'utf8'),ctx);
 }
 const dir=path.resolve(task,'../ME081/after'),all={},normal={},changed=new Set();
 for(const file of fs.readdirSync(dir).filter(s=>/^ph\d\d-\w+\.json$/.test(s)).sort()){
  ctx.lines=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8')).rows;
  for(const r of ctx.lines){
   const result=ctx.translationFor(r);
   all[result.kind]=(all[result.kind]||0)+1;
   if(file.endsWith('-normal.json'))normal[result.kind]=(normal[result.kind]||0)+1;
   if(result.kind==='full'&&r.why!=='full')changed.add(r.text+' → '+result.translation);
  }
 }
 console.log(name,'historical OCR coverage',JSON.stringify({all,normal,changed:[...changed]}));
}
// Development replay after revision. Human-transcribed text. IDs and source URLs in the two frozen manifests.
// Literal 'units' is the conservative reference for 粒 (no inferred capsule form).
// Do not score trade names or unknown drug identities using a fabricated reference.
const chinese=read('photos/truth.json'),english=read('product/truth.json');
const cnRefs=['0.1g（克）','0.125g（克）','36 units','36 units','24 units','24 tablets','100 units','36 units',
 '24 tablets','24 units','48 units','30 units','24 units','10毫升 (mL)',null,'10g（克）','12 units','15ml（毫升）','3g（克）','12 tablets'];
const enRefs=[
 ['250 mg per 5 mL（毫克／毫升）','100 mL（毫升）'],['10 mg（毫克）'],['50 mg（毫克）','14片'],['30 MG（毫克）'],
 ['100 mg（毫克）','60片'],['90 mcg（微克）','200次定量吸入'],['1,250 mcg（微克）','100粒软胶囊'],
 ['250 MG（毫克）','14片'],['5 mg（毫克）','60片薄膜衣片'],['5,000 USP Units/mL（美国药典单位／毫升）','1 mL（毫升）'],
 ['250 mg（毫克）','120片'],['8 mg（毫克）'],['333 mg（毫克）','180片'],['100 mg（毫克）','120片'],
 ['1 mg/5 mL（毫克／毫升）','473 mL（毫升）'],['10 mg（毫克）','每盒100个'],['2.5 mg（毫克）','100片'],
 ['10 mg（毫克）'],['200 mg（毫克）','30片'],['5 mg（毫克）','30片'],['15 mcg/2 mL（微克／毫升）','30 × 2 mL（毫升）'],
 ['10%（百分比）','118 mL（毫升）'],['50 mg（毫克）','30粒胶囊'],['5 mg（毫克）','30片']
];
const rows=[];
for(const [list,refs,prefix] of [[chinese,cnRefs,'zc'],[english,enRefs,'eg']]){
 assert.equal(list.length,refs.length);
 list.forEach(({id,fields,url},i)=>{
  assert.equal(id,prefix+String(i+1).padStart(2,'0'));assert.ok(url);
  rows.push({id,url,group:prefix+'-name',text:fields[0]});
  const answers=[refs[i]].flat().filter(Boolean);assert.equal(answers.length,fields.length-1);
  answers.forEach((ref,j)=>rows.push({id,url,group:prefix+'-quantity',text:fields[j+1],ref}));
 });
}
{
 for(const {id,en,zh,caseId} of read('product/translation.json')){
  const origin=english.find(r=>r.id===id);assert.ok(origin&&en&&zh);
  rows.push({id,caseId,url:origin.url,group:'eg-phrase',text:en,ref:zh});
 }
}
const normalize=s=>s.toLowerCase().replace(/\s/g,'').replace(/[。.]+$/,'');
for(const [version,execute] of [['v081',before],['v09-frozen',runtime(path.join(task,'content'))],['v09r2',run]]){
 const genericRef=new Map(sources.flatMap(([zh,en])=>[[zh,en],[en.toLowerCase(),zh]]));
 genericRef.set('bupropion hcl','盐酸安非他酮');
 const nameChecks=rows.filter(r=>r.group.endsWith('-name')&&genericRef.has(r.text.toLowerCase()));
 const nameMatches=nameChecks.filter(r=>execute(r.text).translation===genericRef.get(r.text.toLowerCase())).length;
 console.log(version,'development generic reference replay',nameMatches,'of',nameChecks.length);
 const stats={},seen=new Set(),unique={total:0,full:0,terms:0,references:0,exact:0};
 for(const row of rows){
  const r=execute(row.text);
  const m=stats[row.group]??={total:0,full:0,terms:0,references:0,fullWithReference:0,exact:0};
  m.total++;if(r.kind==='full')m.full++;if(r.kind==='terms')m.terms++;
  if(row.ref)m.references++;
  if(r.kind==='full'&&row.ref){
   m.fullWithReference++;
   if(normalize(row.ref)===normalize(r.translation))m.exact++;
   else console.log('REFERENCE DIFF',version,row.id,row.text,r.translation,row.ref);
  }
  // eg16 "100 Per Box" is both a count and a phrase. Count it only once in pooled results.
  const key=row.id+'|'+row.text;
  if(!seen.has(key)){
   seen.add(key);unique.total++;if(row.ref)unique.references++;
   if(r.kind==='terms')unique.terms++;
   if(r.kind==='full'){
    unique.full++;
    if(row.ref&&normalize(row.ref)===normalize(r.translation))unique.exact++;
   }
  }
  if(process.env.DETAIL==='1')console.log(JSON.stringify({version,...row,result:r}));
 }
 console.log(version,'development replay, original references',JSON.stringify({stats,unique}));
}
