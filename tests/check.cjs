'use strict';
const assert = require('node:assert/strict');
require('../engine.js');
const {check} = globalThis.ME;
const counts = {match:0, mismatch:0, label:0, groups:0};
function expect(label, groups, reason, amount=null, times=null) {
  const status = amount === null ? 'pause' : reason === 'ok' ? 'match' : 'mismatch';
  assert.deepEqual(check(label, groups), {status, reason, amount, times},
    JSON.stringify({label, groups, reason, amount, times}));
  counts[status === 'pause' ? reason : status]++;
}
const inputs = [[], ...[1,2,3].map(n=>[n])];
for (let size=1; size<3; size++) {
  for (const a of inputs.filter(v=>v.length===size)) for (const n of [1,2,3]) inputs.push([...a,n]);
}
const examples = [
  ['每次1片','Take 1 tablet'], ['每次2片','Take 2 tablets'], ['每次3片','Take 3 tablets']
];
const rates = [['每日1次','once daily'], ['每日2次','twice daily'], ['每日3次','three times daily']];
for (const [i,a] of examples.entries()) for (const [j,b] of rates.entries()) {
  const zh = a[0]+'，'+b[0], en = a[1]+' '+b[1];
  for (const label of [zh,zh+'。',en,en+'.']) {
    for (const g of inputs.slice(1)) {
      const equal = g.every(x=>x===i+1);
      expect(label,g,g.length===j+1 ? (equal?'ok':'amount') : (equal?'times':'both'),i+1,j+1);
    }
    for (const s of [' ', '\n','\r','\u2028','\u200B','\0', ' as needed','或遵医嘱', zh, '\n'+en]) {
      expect(label+s,[1],'label');
      expect(s+label,[1],'label');
    }
  }
}
const basic='每次1片，每日2次。';
for (const bad of [null,undefined,[],{},1,'','每次1片','每日2次','每次?片，每日2次。',
  '每次0.5片，每日2次。','每次1.0片，每日2次。','每次1毫升，每日2次。','每次1片，每日2-3次。',
  '每次１片，每日２次。','每次1片，每日4次。','每次1片，每日0次。','每次1片，\n每日2次。',
  'Take 1 tablets twice daily.','Take 2 tablet once daily.','Take 1 tablet twice daily..',
  'Take 1 tablet  twice daily.','Take 1 tablet every 12 hours.', 'Take 1 tablet twice daily. Do not take.',
  basic+'每次2片，每日1次。']) expect(bad,[1,1],'label');
for (const g of [null,undefined,[],{},1,'1',[1,1,1,1],[0],[1,0],[4],[-1],[1.1],[NaN],[Infinity],
  [true],['1'],[[1]],[1,,1],Array(2)]) expect(basic,g,'groups');
console.log('ME01 PASS', counts, 'total',Object.values(counts).reduce((a,b)=>a+b));
