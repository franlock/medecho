'use strict';
const assert=require('node:assert/strict');
const {scan,normalize}=require('../barcode.js');
// Test generator uses binary encodings separately from the run-length decoder.
const left=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const invert=s=>s.replace(/[01]/g,x=>x==='1'?'0':'1');
const right=left.map(invert),even=right.map(s=>[...s].reverse().join(''));
const table=[0,11,13,14,19,25,28,21,22,26];
function encode(s){
 s=s.padStart(13,'0');
 let bits='101';
 for(let i=1;i<=6;i++)bits+=((table[s[0]]>>(6-i))&1?even:left)[s[i]];
 bits+='01010';
 for(let i=7;i<13;i++)bits+=right[s[i]];
 return bits+'101';
}
function picture(list,angle=0,pitch=3,h=54,dark=0,white=255){
 const text='0'.repeat(12)+list.map(encode).join('0'.repeat(22))+'0'.repeat(12);
 const w=Math.round(text.length*pitch);
 const W=angle%180?h:w,H=angle%180?w:h,data=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const u=angle===0?x:angle===90?h-1-y:angle===180?w-1-x:y;
   const v=angle===0?y:angle===90?x:angle===180?h-1-y:w-1-x;
   const i=(v*W+u)*4,ink=text[Math.floor(x/pitch)]==='1';
   data[i]=data[i+1]=data[i+2]=ink?dark:white;
   data[i+3]=255;
 }
 return {width:W,height:H,data,getContext(){return {getImageData(){return {data}}}}};
}
module.exports={picture,encode};
if(require.main===module){
 const a='4006381333931',b='036000291452',c='0036000291452';
 assert.equal(normalize(b),c);assert.equal(normalize(c),c);
 for(const x of [null,undefined,1234567890128,'0000000000000','12345','4006381333931 ','4006381333930','4OO6381333931','00000000000000','４００６３８１３３３９３１'])assert.equal(normalize(x),'');
 const seen=[];
 for(let i=0;i<10;i++){
  const core=i+'01234567890';
  const s=core+String((10-[...core].reduce((n,x,j)=>n+Number(x)*(j%2?3:1),0)%10)%10);
  for(const angle of [0,90,180,270]){
    assert.deepEqual(scan(picture([s],angle,2)),[s]);
    assert.deepEqual(scan(picture([s.slice(0,12)+(Number(s[12])+1)%10],angle,2)),[]);
    seen.push(s);
  }
 }
 assert.deepEqual(scan(picture([a,b],90)),[c,a]);
 assert.deepEqual(scan(picture([a,a])),[a]);
 assert.deepEqual(scan(picture([a,b,a])),[c,a]);
 assert.deepEqual(scan(picture([b])),[c]);
 assert.deepEqual(scan(picture([a],0,3.45,80,42,157)),[a]);
 assert.deepEqual(scan(picture([a],0,3,2)),[]);
 assert.deepEqual(scan(picture([a],0,3,8,76,97)),[]);
 assert.deepEqual(scan(picture(['0000000000000'])),[]);
 assert.deepEqual(scan(null),[]);
 assert.deepEqual(scan({width:500,height:432,getContext(){throw Error('unreadable canvas')}}),[]);
 const cropped=picture([a]);cropped.width=210;cropped.height=2;cropped.data.fill(255);assert.deepEqual(scan(cropped),[]);
 const broken=picture([a]);
 for(let y=0;y<broken.height;y++)broken.data.fill(255,(y*broken.width+152)*4,(y*broken.width+196)*4);
 assert.deepEqual(scan(broken),[]);
 for(const angle of [45,135,225,315]){
   const src=picture([a],0,5,124),size=580;
   const data=new Uint8ClampedArray(size*size*4);data.fill(255);
   const cs=Math.cos(angle*Math.PI/180),sn=Math.sin(angle*Math.PI/180);
   for(let y=0;y<size;y++)for(let x=0;x<size;x++){
     const sx=Math.floor((x-size/2)*cs+(y-size/2)*sn+src.width/2);
     const sy=Math.floor(-(x-size/2)*sn+(y-size/2)*cs+src.height/2);
     if(sx<0||sy<0||sx>=src.width||sy>=src.height)continue;
     const v=src.data[(sy*src.width+sx)*4],i=(y*size+x)*4;
     data[i]=data[i+1]=data[i+2]=v;
   }
   assert.deepEqual(scan({width:size,height:size,getContext(){return {getImageData(){return {data}}}}}),[a]);
 }
 const noise=picture([a]);let seed=60538;
 for(let sample=0;sample<15;sample++){
   for(let i=0;i<noise.data.length;i+=4){
     seed=(Math.imul(1664525,seed)+1013904223)>>>0;
     noise.data[i]=noise.data[i+1]=noise.data[i+2]=seed>>>24;
   }
   assert.deepEqual(scan(noise),[]);
 }
 console.log('PASS',seen.length,'EAN/UPC rotations + 4 diagonals and 40 altered check digits, multiple codes, repeat, low contrast, invalid input, damaged bars, noise');
}
