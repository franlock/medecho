const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/../camera.js','utf8'),ctx=vm.createContext({});
vm.runInContext(source.slice(source.indexOf('function variantMismatch23'),source.indexOf('function pairCheck(')),ctx);
const rows=(...words)=>words.map(text=>({text}));let n=0;
for(const suffix of ['JR','Jr.','J.R.','junior','child','kids','children','pediatric','PAEDIATRIC','小儿','儿童','兒童','嬰幼兒','婴幼儿','Infants','adult','成人','PLUS','XR','緩釋','加强']){
 const a=rows('Examplepril','Synthetic','Demoavir'),b=a.concat(rows(suffix));
 assert(ctx.variantMismatch23(a,b),suffix);assert(ctx.variantMismatch23(b,a));assert(!ctx.variantMismatch23(b,b));n+=3
}
console.log('PASS camera variant mismatch',n)
