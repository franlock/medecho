'use strict';
const assert=require('node:assert/strict'),{makeLatch,measure}=require('../camera.js');
const x=makeLatch(),a='4006381333931',b='0036000291452';
const cases=[
 [[a],0,'hold'],[[a],35,'hold'],[[a,b],165,'many'],[[a],370,'hold'],[[],500,'empty'],
 [[b],650,'hold'],[[a],900,'hold'],[[a],1050,'added'],[[a],1230,'repeat'],
 [[b],1390,'hold'],[[b],3100,'hold'],[[b],3320,'added'],[[a],3470,'repeat']
];
for(const [codes,t,r] of cases)assert.equal(x.observe(codes,t),r);
assert.equal(x.size,2);x.reset();assert.equal(x.size,2);x.clear();assert.equal(x.size,0);
assert.equal(x.observe([a],4000),'hold');x.reset();assert.equal(x.observe([a],4130),'hold');
const px=color=>new Uint8ClampedArray(64*64*4).fill(color);
const frame=px(180);for(let i=0;i<frame.length;i+=8)frame.fill(60,i,i+3);
assert.equal(measure(px(20),64,64).status,'dark');
assert.equal(measure(px(251),64,64).status,'bright');
assert.equal(measure(px(154),64,64).status,'soft');
assert.equal(measure(frame,64,64).status,'aim');
assert.equal(measure(frame,64,64,measure(px(20),64,64).luma).status,'moving');
console.log('PASS ME08 camera sequence, stale read, duplicate, multicode, reset, 5 exposure/motion heuristics');
