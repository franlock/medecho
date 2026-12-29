const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {pairCheck}=require('../camera.js');
const c=vm.createContext({});vm.runInContext(fs.readFileSync(__dirname+'/../mobile.js','utf8'),c);
const line=(text,y=100)=>({text,confidence:99,strip:{r:{x:180,y,ww:180,hh:52,theta:0}}});
for(const [a,b] of [['五克','三克'],['两粒','五粒'],['一日两次','一日三次'],['严禁内服','可内服'],['0.5 mg','5 mg'],['五毫克','五微克'],['可口服','不可口服'],['one tablet','two tablets']]){
 assert.notEqual(pairCheck([line('虚构样例'),line(a)],[line('虚构样例'),line(b)],.98),'review');
}
for(const d of [{conflict:true},{second:'Other'},{multiple:true}]){
 assert.notEqual(pairCheck([line('虚构样例'),{...line('Other Label'),...d}],[line('虚构样例')],.98),'review')
}
for(const a of ['未满十八岁','三十克','严禁内服','不得口服','远离火源','每次两粒','避免接触','有效期至','示例说明'])for(const b of ['胶囊','复合胶囊','五微克注射液'])assert(!c.pairs13([line(a),line(b,158)]).length)
assert.equal(c.pairs13([line('示例测试'),line('复合胶囊',158)]).length,1);
console.log('PASS ME14 written quantities, instructions, conflict, split controls');

assert.equal(c.pairs13([line('示例克辛钠'),line('滴眼液',158)]).length,1);
for(const v of ['一克粉','二十克','五十克装','三百微克'])assert.equal(c.pairs13([line(v),line('滴眼液',158)]).length,0)
