'use strict';
const assert = require('node:assert/strict');
const diff = require('../compare.js');
const fixtures = require('./near-misses.json');
assert.equal(fixtures.length,18);
const more=[['500 mg','500 MJ…'],['禁止','止'],['每次','每日'],['0.5','05'],['0.5','0,5'],['100','10'],['0','O'],['>','<'],['','a'],['µ','μ'],['❄','☀'],['⚡𠀋','⚡𠀌'],['a'.repeat(260),'a'.repeat(257)],['a'.repeat(6000),'a'.repeat(5999)],['<script>','&script'],[' mg','mg']];
let n=0;
function audit(a,b){
 const d=diff(a,b);assert.equal(d.equal,a===b);
 for(const [parts,source] of [[d.left,a],[d.right,b]]){
  assert.equal(parts.map(x=>x.text).join(''),source);
  parts.forEach((x,i)=>{assert.ok(x.text.length);if(i)assert.notEqual(x.changed,parts[i-1].changed);assert.equal(typeof x.changed,'boolean')})
 }
 const unchanged=arr=>arr.filter(x=>!x.changed).map(x=>x.text).join('');
 assert.equal(unchanged(d.left),unchanged(d.right));
 assert.equal(d.left.concat(d.right).some(x=>x.changed),a!==b);n++;
}
for(const [a,b] of fixtures.map(x=>[x.a,x.b]).concat(more)){assert.notEqual(a,b);audit(a,b);audit(b,a);audit(a,a);audit(b,b)}
const tokens=['','a','B','0','1','.','不','𠀋','🐟','\u200b'];
for(const x of tokens)for(const y of tokens)for(const z of tokens)audit(x+y,y+z);
assert.deepEqual(diff('0.5','05').left.filter(x=>x.changed).map(x=>x.text),['.']);
assert.equal(diff('禁止','止').left[0].text,'禁');
console.log('PASS',n,'input pairs,',fixtures.length,'Grok Build fixtures,',more.length,'additional pairs, two positional checks');
