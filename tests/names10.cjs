'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),ctx=vm.createContext({lines:[]});
for(const key of ['guards','translate','mobile'])vm.runInContext(fs.readFileSync(__dirname+'/../'+key+'.js','utf8'),ctx);
const {lookup,assess}=ctx.ME10;
const words=require('./names10.json'),negative=require('./negative10.json'),more=require('./grok10.json');
assert.equal(new Set(words.map(a=>a.name)).size,123);
for(const {name,url} of words){assert(!lookup(name));assert(/^https?:/.test(url))}
for(const {text,forbid} of negative)assert.notEqual(lookup(text)?.name,forbid);
for(const [a,b] of more)assert(!lookup(a,new Set([b])));
for(const v of ['片仔','不含片仔廣','片仔廣 2 mg','片仔廣\u202e','片 仔廣','片仔廣.','不仔廣','片仔廣注射液','芪劳强心胶囊 36粒','新廣片Ⅱ'])assert(!lookup(v),v);
assert(!lookup('东青花片',new Set(['东白花片','东青叶片'])));
for(const [a,b] of [['新廣片','新癀片'],['深济丸','保济丸'],['芪劳强心胶囊','芪苈强心胶囊'],['片仔广','片仔癀'],['框痹胶囊','尪痹胶囊'],['爆酸莫米松凝胶','糠酸莫米松凝胶']]){
 const row={text:a,hint10:assess(a,[],78),checked08:true};ctx.lines=[row];assert.equal(row.hint10.name,b);assert.equal(ctx.translationFor(row).kind,'hold');assert.equal(row.text,a);assert(!assess(a,[],100));assert(!assess(a,[{text:'保济丸',confidence:99},{text:'片仔癀',confidence:98}],55));
 assert.equal(assess(a,[{text:b,confidence:93}],89).source,'image')
}
const orig='盐酸氨澳索口服溶液',hit={text:'盐酸氨溴索口服溶液',confidence:94};
assert(!assess(orig,[hit],90));assert.equal(assess(orig,[hit,hit],99).repeats,2);
const camera=require('../camera.js');assert.equal(camera.sharpness(new Uint8Array(400),10,10),0);
console.log('PASS 123 verbatim names, 63 forbidden pairs, 14 Grok negatives, 10 noisy lines, single-difference evidence and review guards')
