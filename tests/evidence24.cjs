const vm=require('vm'),fs=require('fs'),assert=require('node:assert/strict'),c=vm.createContext({})
vm.runInContext(fs.readFileSync(__dirname+'/../mobile.js','utf8'),c);
let count=0;
for(const text of ['500 mg','0.05 mg','5 µg','Testavir Plus','A-B']){
 const a={text,bbox:{x0:1,x1:301,y0:20,y1:80}},b={text,bbox:{x0:10,x1:318,y0:21,y1:79}};
 const unchanged=JSON.stringify([a,b])
 const test=(ref,other,state)=>{assert.equal(c.evidence24(ref,other).state,state);count++}
 test([a],b,'equal');test([a,a],b,'unknown');test([a],{...b,text:text+'X'},'different');
 test([a],{...b,bbox:{x0:120,x1:140,y0:20,y1:55}},'unknown');
 test([a],{...b,bbox:{x0:1,x1:301,y0:81,y1:99}},'unknown');
 for(const k of ['conflict','edited','uncertain','multiple','second','weak15'])test([{...a,[k]:true}],b,'hold')
 for(const k of ['hint10','extra','evidence11'])test([{...a,[k]:true}],b,'unknown')
 assert.equal(JSON.stringify([a,b]),unchanged)
}
console.log('PASS evidence comparison',count);
