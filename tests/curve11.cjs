const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('fs')
const ctx=vm.createContext({})
vm.runInContext(fs.readFileSync(__dirname+'/../mobile.js','utf8')+';globalThis.arc=MECurve11',ctx)
const {column,confirm}=ctx.arc
let n=0
for(const angle of [0,1e-9,.2,.8,1.15,1.5])for(const sag of [-150,0,50,180]){
 let old=-1
 for(let i=0;i<=100;i++){const [u,v]=column(i/100,angle,sag),[b,s]=column(1-i/100,angle,sag);assert(u>old&&u>=0&&u<=1&&Number.isFinite(v));assert(Math.abs(1-u-b)<1e-9&&Math.abs(v-s)<1e-9);old=u;n++}
}
function accept(left,right,confidence=99){
 const x={text:left+' '+right,confidence}
 return confirm({text:left},{text:right},x,x)
}
assert(accept('Sample','Label'));assert(!accept('Sample','Label',NaN));assert(!accept('Sample','Label',90))
for(const t of ['0.7','5mg','never','daily','keep','avoid','without','when','once','under','from','with','hours','days','after','stop','except','every','none','unless','only','take','500','units!','abc\u200b'])for(const k of [true,false])assert(!accept(k?t:'Demo',k?'Example':t),t)
console.log('PASS ME11',n,'geometry checks; two-sided number, denial and control guards')
