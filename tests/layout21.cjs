const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),c=vm.createContext({});
vm.runInContext(fs.readFileSync(__dirname+'/../mobile.js','utf8'),c);
const make=(words,key)=>words.map((text,i)=>({text,confidence:99,strip:{net19:key,kx:1,ky:1,r:{x:200,y:48*i,ww:200,hh:49,theta:.03}}}));
let passed=0;
for(const key of ['tiny','latin']){
 const source=['Demoavir','Furoate','Nasal Spray'];
 const hit=r=>c.layout20(r);
 const base=hit(make(source,key));assert.equal(base.length,1);assert.equal(base[0].text,source.join(' '));assert.equal(base[0].kind,'hold');passed++;
 for(const value of ['250\u200bmg','0.5 mg','5 MJ','０５ mg','5\u2060mg','1\u202e2','5\u00a0mg','no','warning','500','µg','mL','500 \u00ad0','and 0.5 mg']){
  for(let k=0;k<source.length;k++){
   const list=make(source,key);list[k].text+=' '+value;
   assert.equal(hit(list).length,0,value);passed++
  }
 }
 for(const bad of [['Alphabetatinib and','Xenavir Sulfate Capsules'],['Demoavir and','Alphabetatinib Hydrochloride','Tablets']]){
  assert.equal(hit(make(bad,key)).length,0);passed++
 }
}
console.log('PASS V2.1 source review',passed)
