const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),c=vm.createContext({});
vm.runInContext(fs.readFileSync(__dirname+'/../mobile.js','utf8'),c);
let n=0;
const make=words=>words.map((text,i)=>({text,confidence:99,strip:{net19:'tiny',kx:1,ky:1,r:{x:230,y:95+50*i,ww:205,hh:52,theta:0}}}));
for(const names of [
 ['Demoterol Inhalation Powder','Hard Capsules'],
 ['Demogliptin & Xenaformin HCl','Extended Release Tablets'],
 ['Democoxib&','Xenamol Tablets'],
 ['Demomycin','Injection I.P.'],
 ['Xenasartan Medoxomil, Alodipine','& Qerazide Tablets'],
 ['Demoasone Valerate And Xenacylic Acid','Skin Ointment'],
 ['Demoavir','Sulphate, Xenaxol','Hydrochloride &','Qerphenesin','Syrup'],
 ['Demoavir','Dipropionate and','Xenaxol Sulphate','Powder for Inhalation'],
 ['Demoavir and','Xenaxol Hydrochloride','Tablets']]){
 const wanted=names.join(' '),list=make(names),hit=rows=>c.titles15(rows).some(t=>t.text===wanted&&t.kind==='hold');
 assert(hit(list),wanted);n++;
 for(let k=0;k<list.length;k++)for(const flags of [{edited:true},{extra:true},{multiple:true},{conflict:true},{weak15:true},{second:'other'},{confidence:82},{text:'500 MJ'},{text:'0.5 mg'},{text:'do not'}]){
  const a=make(names);Object.assign(a[k],flags);assert(!hit(a));n++
 }
 const sorted=[list[1],list[0],...list.slice(2)];assert(hit(sorted));n++;
 const moved=make(names);moved[1].strip.r.x+=350;assert(!hit(moved));n++;
}
for(const z of ['500 MJ','µg','0·5','0.5','5 tablets','daily','do not','500 mg']){
 const t=c.titles15(make(['Demoavir and '+z,'Xenavir Succinate','Tablets USP']));assert.equal(t.length,0);n++
}
for(const w of ['Examine','Reexamine','Combine','Medicine','Warning','Directions','Quality','Supplement']){
 assert(!c.titles15(make([w+' and','Xenavir Sulfate Capsules'])).length);n++
}
for(const term of ['500 MJ','500 µg','500 μg','0.5 mg','500 mg','daily','take','do not']){
 const lines=make(['Demoavir and '+term,'Xenavir','Sulfate Capsules']);
 for(const probe of [true,false]){assert.equal(c.layout20(lines,probe).length,0);n++}
}
console.log('PASS V2.0 layout and source constraints',n)
