const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),ctx=vm.createContext({})
vm.runInContext(fs.readFileSync(__dirname+'/../mobile.js','utf8'),ctx)
let n=0
for(const title of [['Examplepenem','for Injection'],['Examplezosin Hydrochloride','(Extended Release) & Testfenacin','Succinate Capsules'],['Exampleproxen Sodium &','Testidone Tablets'],['Examplefenac, Testacetamol and','Examplepeptidase Tablets']]){
 const rows=title.map((text,i)=>({text,confidence:99,strip:{net19:'tiny',kx:1,ky:1,r:{x:310,y:210+46*i,ww:350,hh:50,theta:0,area:7500}}}))
 const valid=ctx.columns22(rows)
 assert.equal(valid.length,1,title.join(' '));assert.equal(valid[0].text,title.join(' '));assert.equal(valid[0].kind,'hold')
 for(const edge of ['500','MG','as directed','plus','only','warning','0.5','IU','mg/ml','/','1O','children','NOT','take','do not','forbidden','stop']){
  const bad=structuredClone(rows);bad[0].text+=' '+edge;assert.equal(ctx.columns22(bad).length,0);n++
 }
 for(const key of ['conflict','edited','multiple','hint10','extra','second']){
  const bad=structuredClone(rows);bad[0][key]=true;assert.equal(ctx.columns22(bad).length,0);n++
 }
}
console.log('PASS 4 candidate forms and',n,'negative checks')
