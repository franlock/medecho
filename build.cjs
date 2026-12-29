const fs=require('node:fs'),assert=require('node:assert/strict');
process.chdir(__dirname);
const files=['index.html','paddle.js','enhance.js','barcode.js','registry.js','lookup.js','perspective.js','quality.js','camera.js','translate.js','guards.js','mobile.js','app.js','style.css','ocr.js','compare.js','regions.js','engine.js','reader.js','paddle-data.js','ort-license.txt','ThirdPartyNotices.txt','hero.svg','mark.svg','NOTICE.txt','LICENSE-OCR.txt'];
const folder='public';
fs.mkdirSync(folder,{recursive:true});
for(const f of files){fs.copyFileSync(f,folder+'/'+f);assert.deepEqual(fs.readFileSync(f),fs.readFileSync(folder+'/'+f))}
assert.deepEqual(fs.readdirSync(folder).filter(x=>!x.startsWith('._')).sort(),files.sort());
let html=fs.readFileSync('index.html','utf8').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+fs.readFileSync('style.css','utf8')+'</style>');
const img=s=>'data:image/svg+xml;base64,'+fs.readFileSync(s).toString('base64');
html=html.replace('mark.svg',img('mark.svg'));
for(const f of ['engine.js','ocr.js','compare.js','regions.js','paddle.js','enhance.js','barcode.js','registry.js','lookup.js','perspective.js','quality.js','camera.js','translate.js','guards.js','mobile.js','app.js']){
 let code=fs.readFileSync(f,'utf8');
 if(f==='paddle.js')code=fs.readFileSync('paddle-data.js','utf8')+'\n;'+code;
 if(f==='ocr.js')code=fs.readFileSync('reader.js','utf8')+'\n;'+code;
 if(f==='app.js')code=code.replace('hero.svg',img('hero.svg'));
 assert(!code.toLowerCase().includes('</script'));
 html=html.replace('<script src="'+f+'"></script>',()=>'<script>'+code+'</script>');
}
html=html.replace('</html>',()=>'<template id="licenses">'+['NOTICE.txt','ort-license.txt','ThirdPartyNotices.txt'].map(x=>fs.readFileSync(x,'utf8').replaceAll('&','&amp;').replaceAll('<','&lt;')).join('\n')+fs.readFileSync('LICENSE-OCR.txt','utf8')+'</template></html>');
fs.writeFileSync('MedEcho-2.4.html',html);
console.log(files.length, 'assets and offline HTML verified',html.length);
