const assert=require('node:assert/strict'),path=require('node:path'),cases=require('./cases.cjs');
function test(dir,record=false){
 const misses=[];
 const diff=require(path.resolve(dir,'compare.js'));
 const groups={},controls=new Set();
 const changes=p=>p.filter(x=>x.changed).map(x=>x.text).join('');
 for(const [key,a,b,x,y] of cases){
  groups[key]=(groups[key]||0)+1; controls.add(a); controls.add(b);
  for(const [s,t,u,v] of [[a,b,x,y],[b,a,y,x]]){
   const d=diff(s,t);assert.equal(d.equal,false);
   for(const [chunks,original,changed] of [[d.left,s,u],[d.right,t,v]]){
    assert.equal(chunks.map(c=>c.text).join(''),original);
    if(record && changes(chunks)!==changed){misses.push({s,t,expected:changed,observed:changes(chunks)});continue}
    assert.equal(changes(chunks),changed,JSON.stringify({s,t,changed,chunks}));
    if(changed)assert.equal(chunks.filter(c=>c.changed).length,1);
   }
  }
 }
 for(const a of controls){const d=diff(a,a);assert.equal(d.equal,true);assert.equal(changes(d.left)+changes(d.right),'')}
 assert.equal(new Set(cases.map(row=>JSON.stringify(row.slice(1,3)))).size,cases.length);
 return {misses,missedDirections:new Set(misses.map(m=>JSON.stringify([m.s,m.t]))).size,groups,pairs:cases.length,directions:cases.length*2,identical:controls.size};
}
console.log(test(path.resolve(__dirname,'..')));
