const fs=require('fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const ctx=vm.createContext({})
vm.runInContext(fs.readFileSync(__dirname+'/../mobile.js','utf8'),ctx)
const row=(text,y,x=180,ww=192,hh=44)=>({text,confidence:99,strip:{r:{x,y,ww,hh,theta:0},kx:1,ky:1}})
for(const [a,b]of [['Velnora','Tablets IP'],['Runesil','Hydrochloride Tablets'],['Sodium','Chloride Injection'],['甲乙丙','丁戊己片'],['Elisen','Topical Gel']]){
 const z=[row(a,100),row(b,147)],orig=JSON.stringify(z),expected=a+(/[A-Z]/.test(a)?' ':'')+b
 assert.equal(ctx.titles15(z)[0]?.text,expected,expected)
 assert.equal(JSON.stringify(z),orig)
 for(const j of [0,1])for(const flags of [{conflict:true},{extra:true},{confidence:93},{weak15:true},{multiple:true},{hint10:{}},{edited:true}]){
  const r=JSON.parse(orig);Object.assign(r[j],flags);assert(!ctx.titles15(r).length,expected)
 }
 for(const label of ['NOT','500 MJ','use','0.5 mg','十毫升','严禁'])for(const y of [100,125,147])assert(!ctx.titles15([...z,row(label,y,180,64,21)]).length)
}
for(const a of ['Warning','Before','Stop','Dosage','For','Clinical','No','Do','Take','Children','Generic','Twice','Tablets','HCl','Eye','Safety','Allergy','Infant','Not','After','Keep','Contains','Active','Three','Vitamin','Oral','Daily','Solution','Supplement'])assert.equal(ctx.titles15([row(a,100),row('Tablets IP',149)]).length,0,a)
const proof=(text,confidence=97)=>({text,confidence})
const alt=proof('知柏地黄口服液')
assert(ctx.variant17('知柏地黃口服液',[alt,alt]))
assert(!ctx.variant17('知柏地黃口服液',[alt]))
assert(!ctx.variant17('知柏地黃口服液',[alt,proof(alt.text,81)]))
for(const [a,b] of [['零点五克','零点伍克'],['每日一片','每日二片'],['甲乙丙片','甲乙丙丸'],['甲乙钾片','甲乙钠片'],['甲乙胺片','甲乙氨片']])assert(!ctx.variant17(a,[proof(b),proof(b)]))
for(const title of ['Bisulfate','Bisulphate','FATAL','TOXIC','PREGNANCY','EXPIRATION','MFG','MICROGRAMS','PLEASE','BABY','ADULTS','WOMEN','INFANTS','DIRECTED','BOTTLE','PRESERVATIVE','NDC','PRODUCT','DATE','MILLILITRES','MILLIGRAM']){
 for(const suffix of ['Tablets USP','Topical Gel','Drops'])assert(!ctx.titles15([row(title,100),row(suffix,149)]).length,title)
}
for(const title of ['避光处','阴凉处','净重约','密闭处','放置于','吞咽时'])assert(!ctx.titles15([row(title,100),row('甲乙片',149)]).length,title)
for(const i of [0,1]){
 const r=[row('EXAMPLE',100),row('Tablets USP',149)];r[i].uncertain=true;assert(!ctx.titles15(r).length)
}
assert(!ctx.variant17('甲参片',[proof('甲叁片'),proof('甲叁片')]))
for(const t of ['Alpha &','Other AND','Other +','甲乙丙及']){
 const z=[row(t,50),row('Example',100),row('Tablets',150)]
 assert(!ctx.titles15(z).length&& !ctx.pairs13(z).length)
}
assert(!ctx.titles15([row('Opthalmic',100),row('Solution',150)]).length)
const nose=[row('甲乙丙丁',100),row('鼻喷雾剂',150)]
assert.equal(ctx.titles15(nose)[0]?.text,'甲乙丙丁鼻喷雾剂')
nose[1].uncertain=true;assert(!ctx.titles15(nose).length)
console.log('PASS ME17 title geometry, competing lines, field protection and glyph rereads')
