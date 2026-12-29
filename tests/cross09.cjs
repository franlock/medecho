const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ctx=vm.createContext({lines:[]});
for(const file of ['guards','translate','mobile'])vm.runInContext(fs.readFileSync(__dirname+'/../'+file+'.js','utf8'),ctx);
const {compare,choose,attach}=ctx.ME09;
const pairs=require('./grok09.json').map(({a,b})=>[a,b]).concat([['500 mg','500 MJ'],['0.5 g','05 g'],['0.05','0.5'],['μg','µg'],['MG','mg'],['10 mg','10mg'],['1 0','10'],['25°C','25°F'],['Do not freeze','Do freeze']]);
for(const [a,b]of pairs){
 const r={text:a,checked08:true};ctx.lines=[r];attach(r,b);
 assert.equal(r.pair09,'different');assert.equal(r.text,a);assert(r.conflict&&!r.checked08);
 r.checked08=true;assert.equal(ctx.translationFor(r).kind,'hold');
}
for(const v of [null,'','  ','\u202e','a\tb','\u200c']){
 const r={text:'Aspirin'};ctx.lines=[r];attach(r,v);r.checked08=true;
 assert.equal(r.pair09,'unreadable');assert.equal(ctx.translationFor(r).kind,'hold');
}
assert.equal(compare('贮 藏','贮藏'),'same');assert.equal(compare('Keep  dry','Keep dry'),'same');
const q=['Label','05 g','0.5 g','0.5 g','12345678900000','Do not freeze'].map((text,i)=>({text,bbox:{x0:0,y0:i*21,y1:i*21+20}}));
assert.deepEqual([...choose(q,5)].sort(),[0,1,2,5]);assert(!choose(q,0).length);
q[0].conflict=true;assert(!choose(q).includes(0));console.log('cross09',pairs.length,'differences, 6 unreadable, 2 spacing agreements, 3 queue checks passed');
