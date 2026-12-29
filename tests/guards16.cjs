const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const ctx=vm.createContext({})
vm.runInContext(fs.readFileSync(__dirname+'/../mobile.js','utf8'),ctx)
const row=(text,y=100,ww=204,hh=46)=>({text,confidence:99,strip:{r:{theta:0,x:168,y,ww,hh},kx:1,ky:1}})
const make=(a,b,c)=>[row(a),row(b,147,157,39),row(c,190,130,41)]
for(const [a,b,c,title]of [['甲乙丙丁','口腔崩解','片','甲乙丙丁口腔崩解片'],['甲乙丙丁','干混悬','颗粒','甲乙丙丁干混悬颗粒'],['Example','Film-Coated','Tablets','Example Film-Coated Tablets'],['Example','Ophthalmic','Solution','Example Ophthalmic Solution'],['甲乙丙丁','控释','片','甲乙丙丁控释片'],['甲乙丙丁','肠溶微丸','胶囊','甲乙丙丁肠溶微丸胶囊']]){
 const r=make(a,b,c),raw=JSON.stringify(r),t=ctx.titles15(r)
 assert.equal(t.length,1,title);assert.equal(t[0].text,title);assert.equal(t[0].kind,'hold');assert.equal(JSON.stringify(r),raw)
 for(const attr of [{conflict:true},{weak15:true},{second:'different'},{confidence:91},{multiple:true},{extra:true},{hint10:{}}])for(const i of [0,1,2]){
  const z=make(a,b,c);Object.assign(z[i],attr);assert(!ctx.titles15(z).length,JSON.stringify([title,i,attr]))
 }
 for(const msg of ['10 mg','CAUTION','Do not','半片','过期'])for(const y of [125,170]){
  const block={text:msg,extra:true,bbox:{x0:95,y0:y-9,x1:230,y1:y+9}}
  assert(!ctx.titles15([...r,block]).length)
 }
}
for(const title of ['Clinically','Family','Formula','Value','Extra Strength','HCl','Twice','Sixty','Sugar-free','Alcohol','Adults','Sterile','Consult','KEEP','0.5mg','Nitric Acid'])assert(!ctx.titles15(make(title,'Ophthalmic','Solution')).length,title)
for(const title of ['强效配方','超强效力','医生推荐','封条破损','家庭双瓶','快速起效','临床验证','儿童勿及','仅供外用','每次两片','三十万','盐酸钠'])assert(!ctx.titles15(make(title,'控释','片')).length,title)
console.log('PASS ME16 aligned three-line titles, written counts, uncertain and conflicting source rejection')

for(const suffix of ['Lozenges','Pastilles','Massage Spray','Massage Gel']){
 const a=row('Example'),b=row(suffix,147,150,32)
 assert.equal(ctx.titles15([a,b])[0]?.text,'Example '+suffix)
 assert.equal(ctx.titles15([a,{...b,conflict:true}]).length,0)
 assert.equal(ctx.titles15([a,row('5 mg',124),b]).length,0)
}
{
 const a=row('Example'),b=row('Tablets',150,70,32),u=row('Other',150,115,34)
 b.strip.r.x+=60;u.strip.r.x-=45
 assert(!ctx.titles15([a,b,u]).some(z=>z.text==='Example Tablets'))
}

for(const t of ['NOT','5 mg','Without','勿'])for(const scale of [.5,1,2]){
 const r=make('Example','Eye','Drops'),left=row(t,190,90,30)
 left.strip.r.x=50
 for(const k of ['x','y','ww','hh'])left.strip.r[k]*=scale
 left.strip.kx=left.strip.ky=scale;left.extra=scale!==1
 assert.equal(ctx.titles15(r).length,1)
 assert.equal(ctx.titles15([...r,left]).length,0)
}
