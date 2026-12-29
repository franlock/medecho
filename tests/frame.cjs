const assert=require('node:assert/strict'),{valid,plane}=require('../perspective.js'),{same}=require('../guards.js'),assess=require('../quality.js');
const square=[[0,0],[1,0],[1,1],[0,1]];
for(const bad of [null,[],[...square.slice(1),[Infinity,1]],[[0,0],[1,1],[0,1],[1,0]],[[0,0],[.02,0],[.02,.02],[0,.02]]])assert(!valid(bad));
for(const p of [square,[[.22,.14],[.77,.23],[.95,.75],[.12,.87]]]){
 assert(valid(p));const [a,b,c,d,e,f,g,h]=plane(p);
 square.forEach(([x,y],i)=>{const t=1+g*x+h*y;assert(Math.abs((a*x+b*y+c)/t-p[i][0])<1e-8 && Math.abs((d*x+e*y+f)/t-p[i][1])<1e-8)})
}
for(const {source,changed} of require('./changed.json'))assert(!same(source,changed),source);
for(const [a,b] of [['5 mg/10 mL','5 mg/10 mL（毫克／毫升）'],['5毫克/10毫升','5毫克/10毫升 (mg/mL)'],['Store below 25°C','在低于25°C处保存'],['NDC 1234-5678-90','美国国家药品编码 1234-5678-90']])assert(same(a,b),a);
const f=new Uint8ClampedArray(200*200*4);f.fill(255);
assert(assess(f,200,200).blur);assert(!assess(f,200,200).glare);
for(let i=0;i<40000;i++)if(i%10<4)f.fill(15,i*4,i*4+3);
assert(!assess(f,200,200).blur);
console.log('PASS corners, projections, 12 Grok near misses, valid translations and contrast');


assert(!same("2 mg", "3毫克"));
assert(!same("10 mg", "1毫克"));
assert(!same("0.5 ml", "0.8毫升"));
assert(!same("0.5 ml", "5毫升"));

