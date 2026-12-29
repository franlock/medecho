'use strict';
const assert=require('node:assert/strict'),cases=require('./priority.json'),fn=require('../compare.js').priorityReason;
for(const item of cases){const before=JSON.stringify(item);assert.equal(fn(Object.freeze(item)),item.expected,item.text);assert.equal(JSON.stringify(item),before)}
console.log('PASS',cases.length,'review cues');
// Numeric disagreement
const mark=require('../compare.js').differingValues;
for(const [strings,expected] of [
 [['x 200 mg','y 2001 mg'],[0,1]],[['500 mg','500 mg'],[]],[['0.5 mg','05 mg'],[0,1]],
 [['1 µg','2 μg'],[]],[['1 mg','1 mL'],[]],[['10克','30克'],[0,1]],[['5 mg + 7 mg'],[0]],
 [['2 mg','30 mgx'],[]],[['５ mg','６ mg'],[0,1]],[['10 bags','2 bags'],[]]
])assert.deepEqual([...mark(strings.map(text=>({text})))],expected);
assert.equal(fn({text:'Batch No. DEMO 2026'}),'number');
assert.equal(fn({text:'No entry'}),'warning');
console.log('PASS 10 unit groups and 2 cue tests');
