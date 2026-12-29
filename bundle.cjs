const fs=require('node:fs');
const dir=process.argv[2]||'node_modules';
const bytes=p=>fs.readFileSync(dir+'/'+p);
const data={};
for(const lang of ['eng','chi_sim'])data[lang]=bytes('@tesseract.js-data/'+lang+'/4.0.0_best_int/'+lang+'.traineddata.gz').toString('base64');
const pre='const localModels='+JSON.stringify(data)+';self.fetch=async path=>{const file=String(path).split("/").pop().split(".")[0];if(!Object.hasOwn(localModels,file))throw Error("offline");return new Response(Uint8Array.from(atob(localModels[file]),c=>c.charCodeAt(0)))};\n';
const worker=Buffer.concat([Buffer.from(pre),bytes('tesseract.js/dist/worker.min.js')]).toString('base64');
const core=bytes('tesseract.js-core/tesseract-core-lstm.wasm.js').toString('base64');
fs.writeFileSync('reader.js',bytes('tesseract.js/dist/tesseract.min.js')+'\n;globalThis.offlineData='+JSON.stringify({worker,core})+';');
