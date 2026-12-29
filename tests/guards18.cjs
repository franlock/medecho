const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const c=vm.createContext({});vm.runInContext(fs.readFileSync(__dirname+'/../mobile.js','utf8'),c);
const row=(text,y)=>({text,confidence:99,strip:{kx:1,ky:1,r:{x:210,y,ww:205,hh:49,theta:0}}});
let n=0;
for(const title of [['Novavir &','Telavir','Tablets'],['Novavir and','Telavir Tablets'],['Novavir','Duo'],['Qerazole','Propionate','Lotion'],['甲乙丙丁','滴耳液']]){
 const lines=title.map((s,i)=>row(s,70+50*i));if(title[0]==='甲乙丙丁')lines[1].strip.r.ww=155;
 const snapshot=JSON.stringify(lines),want=title.join(title[0]==='甲乙丙丁'?'':' ');
 const hit=x=>c.titles15(x).some(r=>r.text===want);
 assert(hit(lines),want);assert.equal(snapshot,JSON.stringify(lines));n++;
 for(const [i,l]of lines.entries()){
  for(const flag of [{extra:true},{weak15:true},{edited:true},{conflict:true},{multiple:true},{confidence:74},{second:'?'},{hint10:{}}]){
   const v=JSON.parse(snapshot);Object.assign(v[i],flag);assert(!hit(v),want);n++;
  }
 }
 for(const danger of ['否定','5 mg','0.25 mg','警告','Not','500 MJ']){
  assert(!hit([...lines,row(danger,93)]));n++
 }
}
for(const s of ['Exemora','Contraindications','Refrigerate','Prescription','Dispose','Lactation','Never','Before','Active','Warning','Children','Patient','Adults','STORE','Keep','Safety','Tablets','Maximum','Daily','Lotion','Extra','Not','Label']){
 assert(!c.titles15([row(s,70),row('Duo',120)]).length,s);n++
}
assert(!c.titles15([row('Novavir &',70),row('Telavir',120),row('Tablets',170),row('20 mg',148)]).length);
console.log('PASS ME18',n+1,'source integrity, compound headings, conflicts, numbers and warnings');
for(const [text,confidence,want] of [['Title 20m',86,true],['Blend 2 mc',78,true],['Blend 20 mg',97,false],['Normal',75,false],['Unreliable',74,true],['Tablet 5',67,true],['888',51,false],['CreamAZ',99,true]]){
 const input=[{text,confidence,det14:true}];
 assert.equal(c.fallback18(input),want);assert.equal(input[0].text,text);
 assert.equal(c.fallback18([{...input[0],det14:false}]),false);
}
console.log('PASS 18.1 low-confidence title and incomplete unit routes')

const name3=['Demosartan Sodium','WITH Testavir','Hydrochloride Tablets'].map((text,i)=>row(text,70+50*i));
assert.equal(c.titles15(name3)[0].text,name3.map(o=>o.text).join(' '));
for(const txt of ['WITH Doses','WITH Aspirin 5','Not for children','WITH','AND','20 mg','Not']){
 const xx=JSON.parse(JSON.stringify(name3));xx[1].text=txt;assert(!c.titles15(xx).length);
}
assert(!c.titles15([row('Example G',70),row('Demoavir',120),row('Tablets IP',170)]).length);
console.log('PASS 18.1 compound source and ambiguous upper connector')

for(const [x,y]of [['強心明片','强心明片'],['拔云眼膏','拨云眼膏']]){
 const r={text:y,confidence:96};
 assert(c.variant17(x,[r,r]));assert(!c.variant17(x,[r]));assert(!c.variant17(x,[r,{...r,confidence:60}]));
}
