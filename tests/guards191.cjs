const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(__dirname+'/../mobile.js','utf8'),ctx);
let count=0;
async function check(src,one,two,accept=false,neighbor){
 const unit={text:src,confidence:83,bbox:{x0:65,x1:275,y0:0,y1:40},strip:{kx:1,ky:1,net19:'tiny',r:{x:170,y:20,ww:210,hh:40,theta:0}}};
 const page={quality:'ok',lines:[unit,...(neighbor?[neighbor]:[])]};
 const tmp=[],words=[one,two],n=page.lines.length;
 ctx.ChineseOCR={strip(){const c={width:240,height:48};tmp.push(c);return c},async flat11(){return {text:words.shift(),confidence:99,weak:false}}};
 await ctx.measure191({width:500},page,new AbortController().signal);
 assert.equal(page.lines.length,n+Number(accept),src+' '+one);
 assert.equal(unit.text,src);assert.equal(page.quality,'low');
 for(const l of [unit,...page.lines.slice(n)]){
  assert.equal(ctx.translationFor({...l,checked08:true,pair09:'same',conflict:false}).kind,'hold');
  assert(l.uncertain)
 }
 if(accept){const r=page.lines[n];assert(r.extra&&r.measure191&&r.conflict&&r.text===one)}
 assert(tmp.every(c=>c.width===1&&c.height===1));count++
}
(async()=>{
 const left='mL, 40',right='Example Tablets mg',v='2.5 mL',a='Example Tablets 50 mg';
 await check(left,v,v,true);await check(right,a,a,true);await check('Example Tablts mg',a,a,true);
 for(const x of ['2.50 mL','25 mL','₂.5 mL','2,5 mL','2.5 mg','2.5 mL/kg','0.25 mL'])await check(left,v,x);
 for(const x of ['Example Gel 50 mg','Example Capsules 50 mg','Example Tablets 50 mcg','Example Tablets 0 mg','Example Tablets 00.5 mg','Example Tablets 50 mg/mL','Another Tablets 50 mg'])await check(right,x,x);
 for(const dx of [-5,0,1,5,20])await check(left,v,v,false,{text:'20',bbox:{x0:5,x1:65+dx,y0:5,y1:20}});
 for(const [first,last]of [['Mucopolysaccharide','Polysulfate Cream'],['Novavir Paediatric','Oral Suspension']]){
  const rows=[first,last].map((text,i)=>({text,confidence:99,strip:{kx:1,ky:1,r:{x:210,y:70+i*50,ww:205,hh:49,theta:0}}}));
  const full=first+' '+last;
  assert(ctx.titles15(rows).some(r=>r.text===full&&r.kind==='hold'),full);
  for(const mods of [{conflict:true},{extra:true},{uncertain:true},{edited:true},{multiple:true}]){
   assert(!ctx.titles15([rows[0],{...rows[1],...mods}]).some(r=>r.text===full));count++
  }
 }
 for(const [title,expect]of [
  [['Novavir and','Xenazolam Hydrochloride','Tablets'],false],
  [['Novavir and','Panavir Hydrochloride','Tablets'],true],
  [['Novavir and Panavir','Sulfate Capsules'],true],
  [['Novavir','Mouthwash IP'],true],
  [['Novavir and','Novavir Hydrochloride','Tablets'],false],
  [['Novavir and','Panavir Hydrochloride','5 Tablets'],false],
  [['Novavir and','Panavir Hydrochloride','Store dry'],false],
  [['Novavir and','Panavir Hydrochloride','Tablets daily'],false],
  [['Examine and','Xenavir Sulfate Capsules'],false],
  [['Reexamine and','Xenavir Sulfate Capsules'],false],
  [['Demoavir and','Examine Hydrochloride','Tablets'],false],
  [['Demoavir and','Reexamine Hydrochloride','Tablets'],false],
  [['Warning','Mouthwash IP'],false]]){
  const rows=title.map((text,i)=>({text,confidence:99,strip:{kx:1,ky:1,r:{x:210,y:70+i*50,ww:205,hh:49,theta:0}}}));
  const hit=r=>ctx.titles15(r).some(t=>t.text===title.join(' ')&&t.kind==='hold');
  assert.equal(hit(rows),expect,title.join(' '));count++;
  if(expect)for(const l of rows){l.conflict=true;assert(!hit(rows));l.conflict=false;count++}
 }
 console.log('PASS 1.9.1 protected quantities and title rejection',count)
})().catch(e=>{console.error(e);process.exitCode=1})