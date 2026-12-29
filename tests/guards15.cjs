const fs=require('fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(__dirname+'/../mobile.js','utf8'),ctx);
const row=(text,y,x=150,ww=156,hh=44)=>({text,confidence:99,strip:{r:{x,y,ww,hh,theta:0}}});
const pair=(a,b)=>[row(a,100),row(b,146,150,104,38)];
const read=ctx.titles15;
const good=[['SAMPLE','Drops','SAMPLE Drops'],['甲乙丙丁','滴眼液','甲乙丙丁滴眼液']];
for(const [a,b,c] of good){
 const r=pair(a,b),snap=JSON.stringify(r);assert.equal(read(r)[0].text,c);assert.equal(read(r)[0].kind,'hold');assert.equal(JSON.stringify(r),snap);
 for(const flag of [{second:null},{confidence:93},{weak15:true},{edited:true},{multiple:true},{hint10:{}},{evidence11:true},{extra:true},{conflict:true}])for(const j of [0,1]){
  const test=pair(a,b);Object.assign(test[j],flag);assert(!read(test).length)
 }
 for(const hidden of ['500 mg','!', '生产日期','5 mL','0.1mg','EXP'])assert(!read([...r,row(hidden,123)]).length)
}
for(const [a,b,c,d]of [['SAMPLE','Eye','Drops','SAMPLE Eye Drops'],['甲乙丙丁','缓释','片','甲乙丙丁缓释片']]){
 const r=[...pair(a,b),row(c,188,150,90,36)];assert.equal(read(r)[0]?.text,d);
 assert(!read([...r,row('5 mg',165)]).length);
 assert(!read([r[0],r[1],row(c,188,390)]).length)
}
for(const s of ['1.25mg','Do not','Drug','EXTERNAL','Store','Keep','Strong','ClinIcal','Classic','SUGAR-FREE','EXP','DANGER','Anti','New','Warning','Quality','LOT','Avoid','Medicine 10'])assert(!read(pair(s,'Drops')).length,s);
for(const s of ['过期停止使用','请摇匀','本品为','全天然','品牌精选','每次一片','请勿口服','生产厂家','药物名称','孕妇禁用','注意事项','孩子专用','正品认证','甲乙胶囊','缓解症状','甲乙丙片'])assert(!read(pair(s,'胶囊')).length,s);
for(const a of ['TWO','QOD','Eleven','One-half','Dissolve','Overdose','Thrice','TEN-MILLION','TWENTY','QID','QD','Three-quarters','zero','twenty-one','one','twice','warning','See','FDA','medicine','overdose','Emergency','CHEW']){
 const z=pair(a,'Tablets');assert(!read(z).length&&!ctx.pairs13(z).length,a)
}
for(const a of ['廿一片','五十万','叁拾肆','五百包','零点六','一百包','四十片','两百五','三十六','三次量','伍佰万','过量时','请摇匀','禁止使用']){
 const z=pair(a,'片');assert(!read(z).length&&!ctx.pairs13(z).length,a)
}
for(const txt of ['5 mg','DO NOT','500 MJ','250 μg','十毫升']){
 const r=pair('Example','Drops');
 for(const extra of [{text:txt,bbox:{x0:118,y0:115,x1:177,y1:130},extra:true},{...row(txt,246,300,140,36),extra:true}]){
  if(extra.strip)extra.strip.kx=extra.strip.ky=2;
  assert.equal(read([...r,extra]).length,0);assert.equal(ctx.pairs13([...r,extra]).length,0)
 }
}
for(const v of ['HCl','HBr','Fumarate','Mesylate','Hydrobromide','Besylate','Monohydrate','Disodium','Lactate','Sulfonate','Dihydrochloride','Sodium','Hydrochloride','Calcium','Maleate','Chloride','Sulfate','Citrate'])assert(!read(pair(v,'Capsules')).length);
for(const t of ['盐酸盐','硫酸盐','盐酸钠','二水合物','甲磺酸盐','碳酸氢钠'])assert(!read(pair(t,'片')).length);
for(const v of ['Cream 50 mg','Eye Drops 0.5 mL','Ointment 50 mL','Gel 5 g/g','Nasal Drops 2 mL daily','Drops 5 mg','Eye Drops 5mL/10mL','Tablets 30mg'])assert(!read(pair('Example',v)).length);
const z=pair('Example','Eye Drops 10 mL');
assert(read(z)[0].volume15);assert.equal(read(z)[0].text,'Example Eye Drops');assert.equal(z[1].text,'Eye Drops 10 mL');
const test=vm.createContext({});vm.runInContext(fs.readFileSync(__dirname+'/../paddle.js','utf8').replace('return {read,retire,','return {headline15,read,retire,'),test);
const axial=vm.runInContext('ChineseOCR.headline15',test);
const u=row('Test',150,200,206,100).strip.r,v=row('End',150,390,100,100).strip.r;
assert.equal(axial([u,v]).length,1);
for(const y of [{y:185},{x:420},{x:150},{bow12:2}])assert(!axial([u,{...v,...y}]).length);
assert(!axial([u,v,{x:310,y:151}]).length);
console.log('PASS ME15 joined titles, evidence, intervening units, ambiguity, three lines and conflict rejection')
