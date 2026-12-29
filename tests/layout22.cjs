const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(__dirname+'/../mobile.js','utf8'),ctx);
let n=0;
function mk(xs,t=.07){return xs.map((text,i)=>({text,confidence:98,strip:{net19:'tiny',kx:1,ky:1,r:{x:300-45*i*Math.sin(t),y:130+45*i*Math.cos(t),area:5100,ww:280,hh:48,theta:t}}}))}
function check(rows,answer=''){
 const before=JSON.stringify(rows),got=ctx.columns22(rows);
 assert.equal(JSON.stringify(rows),before);
 assert.equal(got.length,answer?1:0,JSON.stringify(rows.map(l=>l.text))+' => '+JSON.stringify(got));
 if(answer){assert.equal(got[0].kind,'hold');assert.equal(got[0].text,answer);assert.equal(got[0].indices.map(i=>rows[i].text).join(' '),answer)}
 n++;
}
for(const t of [0,.2,-.25,1.28]){
 const v=['Demoavir Sodium and','Examplepril','Hydrochloride Tablets IP'];
 const pos=mk(v,t);
 check([pos[1],pos[2],pos[0]],v.join(' '));
 for(const key of ['extra','hint10','edited','conflict','multiple','unitGap191','measure191','evidence11','volume15','second']){
  for(let i=0;i<3;i++){const r=mk(v,t);r[i][key]=true;check(r)}
 }
 for(const tag of ['10mg','5 MJ','０．５','5O0 µg','+','not','avoid','U.S. 3','\u200b','mL','0.1','tablets 5 mg','with','daily','500 IU']){
  for(let i=0;i<3;i++){const r=mk(v,t);r[i].text+=' '+tag;check(r)}
 }
 {let r=mk(v,t);for(const l of r)l.weak15=true;check(r)}
 {let r=mk(v,t);r[1].strip.r.theta+=.3;check(r)}
 {let r=mk(v,t);r[1].strip.r.x+=380;check(r)}
 {let r=mk(v,t);r.push({...r[1],text:'Do not use'});check(r)}
 {let r=mk(v,t);r[1].confidence=70;check(r)}
 for(const pair of ['Drug Facts|Drug Facts','Active ingredient|Active ingredient','Uses|Uses','Qty|100 tablets','250|mg each','Take 1|capsule twice daily','Warning|May cause drowsiness','Do not use|if allergic to aspirin','Stop use|and ask a doctor','acetamino|phen 325 mg','guaifen|esin oral syrup','dextromethor|phan HBr 15 mg','Demoavir and|Tablets IP','Warning|Demoavir Sodium|Tablets IP','Telephone|Tablets IP','Someone|Tablets IP','Genuine|Tablets IP','Routine|Tablets IP','Machine|Tablets IP','Deadline|Tablets IP','Medicine|Tablets IP'])check(mk(pair.split('|'),t))
}
console.log('PASS V2.2 real box layout and negatives',n)

for (const t of [-.19,0,.16])for (const words of [['Hotline Sodium','Tablets IP'],['Helpline Sodium','Tablets IP'],['TELEPHONE','Tablets IP'],['Someone','Tablets IP'],['WARNING','Testine','Tablets IP'],['Do not use','Demoavir Sodium','Tablets IP']]){
 const r=mk(words,t);
 assert.equal(ctx.titles15(r).length,0,words.join('|'));
 assert.equal(ctx.columns22(r).length,0,words.join('|'))
}
console.log('PASS V2.2 final title guard 36')
