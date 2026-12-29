'use strict';
const assert = require('node:assert/strict');
const api = require('../translate.js'), {explain} = api;
assert.equal(api, globalThis.METranslate);
let n=0;
const check=(text,kind,pattern,target)=>{
 const r=explain(text);
 assert.equal(r.kind,kind,JSON.stringify({text,r}));
 if(target)assert.equal(r.target,target);
 if(kind==='full'){
  assert.match(r.translation,pattern);
  assert.deepEqual(r.translation.match(/[0-9]+(?:\.[0-9]+)?/g),text.match(/[0-9]+(?:\.[0-9]+)?/g));
 }else assert.equal(r.translation,'');
 if(kind==='terms'){
  assert.ok(r.terms.length);
  assert.match(r.terms.map(t=>t.translation).join('|'),pattern);
  for(const t of r.terms)assert.ok(text.includes(t.source));
 }else assert.deepEqual(r.terms,[]);
 n++;
};
for (const [src,pattern] of [
 ['Keep out of reach of children.',/儿童.*接触/],['DO NOT FREEZE',/勿|不得|禁止/],['For external use only',/仅供外用|仅限外用/],
 ['Do not swallow.',/勿|不得|禁止/],['Store at room temperature.',/室温/],['Protect from light.',/避光/],
 ['Store below 30°C',/低于.*30°C/],['Store at 2°C to 8°C.',/2°C.*8°C/],['Drug Facts',/药品/],
 ['Active ingredient(s)',/活性成分|有效成分/],['Inactive Ingredients',/非活性成分/],['Warnings',/警/],['Directions',/用法/],
 ['Lot No. AB-432',/批号.*AB-432/],['EXP 2028-01',/有效期.*2028-01/],
 ['0.05 mg/mL',/0\.05 mg\/mL/],['25 mcg',/25 mcg/],['4.2 µg',/4\.2 µg/],['0.8 μg',/0\.8 μg/],
 ['60 TABLETS',/60.*片/],['Ibuprofen 200 mg',/布洛芬.*200 mg/],['Oral suspension',/口服混悬/]
])check(src,'full',pattern,'zh');
for(const [src,pattern] of [
 ['【贮藏】',/Storage/i],['生产日期',/manufactur|production/i],['批准文号',/approval/i],
 ['请置于儿童不能接触的地方。',/out of reach of children/i],['仅供外用',/external use only/i],
 ['避光保存',/light/i],['请勿冷冻',/not freeze/i],['密封保存',/seal|tight/i],
 ['每袋装 10 克',/10.*sachet/i],['24片',/24.*tablet/i],['10毫升',/10.*mL|10.*milliliter/i],
 ['布洛芬片',/Ibuprofen.*tablet/i],['规格：0.25克',/0\.25.*gram|0\.25.*g/i],['10片×3板',/10.*3/]
])check(src,'full',pattern,'en');
for(const [src,pat]of [['XYZ oral suspension with label',/口服混悬/],['ABC Softgel Capsules 10 mg',/胶囊/],['【成份】示例条目',/ingredients/i],['示例牌口服溶液',/oral solution/i]])check(src,'terms',pat);
for(const src of ['Do not use if','not for external use only','Do not use if seal is damaged unless', 'Do NOT use 8 tablets','Never take this product with milk','禁止内服并', '每日3次，每次2片', 'Take 1 tablet twice daily', '0,5 mg','1..2 mg','2O mg','0。5 mg','500 MJ','5OO mg','1 0 mg','0.5\u200bmg','0.2 mg\n2 mg','2\u202emg','100 mg /','儿童请勿','【成份】未收入条目','5 mg or 7 mg','Store below 30°C unless','8 mg <script>'])check(src,'hold');
for(const src of ['',{},null,'Qzxx','xTabletsXYZ','---'])check(src,'none');

for(const [src,pattern,target] of [
 ['5 mg/10 mL',/5 mg\/10 mL.*毫克.*毫升/,'zh'],
 ['5毫克/10毫升',/5毫克\/10毫升.*mg\/mL/,'en'],
 ['0.5 mg / 2.5 mL',/0\.5 mg \/ 2\.5 mL/,'zh'],
 ['0.5微克/5毫升',/0\.5微克\/5毫升.*mcg\/mL/,'en'],
 ['5 μg/2 mL',/5 μg\/2 mL/,'zh'],
 ['Store below 25°C',/低于.*25°C/,'zh'],
 ['Active ingredient',/活性成分/,'zh'],
 ['10克×20袋',/10克.*20 sachets/,'en'],
 ['20片/盒',/20 tablets per box/,'en'],
 ['QTY: 30 Tablets',/数量.*30片/,'zh'],
 ['【批准文号】国药准字H12345678',/H12345678/,'en'],
 ['Do not use if seal is broken or missing.',/破损或缺失.*勿用|破损或缺失.*勿使用/,'zh']
])check(src,'full',pattern,target);
for(const src of ['2.3 mg/0.5','1 mg/25 m1','1 mg / 1O mL','5毫克/10', '25 mcg/','1 mg/ 1 0mL','5 毫克/10 亳升','Do not take 2 tablets unless','500 mg and 5 mg','5.5.5 mg','5 · 0 mg','Do not freeze unless directed','5 mg/0 mL','5毫克/0.00毫升'])check(src,'hold');
console.log('PASS',n,'bilingual / numeric / safety / unknown cases');
