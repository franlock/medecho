'use strict';
const $=x=>document.getElementById(x),app=$('app'),dialog=$('dialog');
let fromRegion=false,ink=false,corrected=false,phoneShot=false;
let en=false,page='home',original=null,photo=null,box=null,ctrl=null,selection=0,lines=[],readerLang='auto',layout='block',enhance=true,weak=false,sample=false,groups=[],idx=0,tries=0,result=null,custom=null,rev=0,filter=false;
const t=(a,b)=>en?b:a;
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const paths={photo:'M4 6h4l2-3h4l2 3h4q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',up:'M12 16V3m-6 6 6-6 6 6M3 15v4q0 2 2 2h14q2 0 2-2v-4',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2',right:'M3 12h17m-7-7 7 7-7 7',back:'M21 12H4m7 7-7-7 7-7',crop:'M6 2v16h16M2 6h16v16',rotate:'M5 7a9 9 0 1 1-1 9M5 2v6h6',play:'M7 4v16l13-8z'};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
const btn=(id,text,c='',attr='')=>'<button id="'+id+'" class="'+c+'" '+attr+'>'+text+'</button>';
const on=(id,fn)=>{if($(id))$(id).onclick=fn};
const dots=n=>'<div class="dots" aria-hidden="true">'+'<i class="dot"></i>'.repeat(n)+'</div>';
let lineTask=null;function stopLine(){lineTask?.abort();lineTask=null}
function halt(){stopLine();if(dialog.open)dialog.close();dialog.replaceChildren();ctrl?.abort();ctrl=null;window.speechSynthesis?.cancel();rev++}
function home(){MECamera.close();halt();phoneShot=corrected=false;ink=fromRegion=false;original=photo=box=null;lines=[];sample=false;groups=[];result=custom=null;tries=idx=0;filter=false;go('home')}
function go(x){rev++;page=x;render();app.focus({preventScroll:true});window.scrollTo(0,0)}
function popup(title,body,buttons=''){
 rev++;
 dialog.innerHTML='<h2 id="dtitle">'+title+'</h2>'+body+buttons+btn('dismiss',t('关闭','Close'),'full');
 on('dismiss',()=>dialog.close());if(!dialog.open)dialog.showModal();
}
function head(a,b){return '<div class="head">'+btn('back',icon('back')+t('首页','Home'),'flat')+'<h1>'+a+'</h1><p>'+b+'</p></div>'}
function render(){
 document.documentElement.lang=en?'en':'zh-CN';$('lang').textContent=t('English','简体中文');
 $('size').ariaLabel=t('切换大字','Toggle large text');
 ({home:landing,edit,loading,review,practice})[page]();
 on('back',home);
}
// A user may download the English lane before framing a picture.
let pending22,prepared22=false;
function warm22(button){
 if(!button||location.protocol.indexOf('http')!==0)return;
 const show=(msg,disabled)=>{if(button.isConnected){button.textContent=msg;button.disabled=disabled}};
 if(prepared22){show(t('英文模型已就绪','English model ready'),true);return}
 show(t('正在准备，可继续拍照…','Preparing… You can take a photo'),true);
 pending22??=ChineseOCR.prepare20().then(()=>{prepared22=true}).finally(()=>{pending22=null});
 const progress=event=>{
  const {group,bytes,total}=event.detail||{};
  if(group==='MEModels'&&total>0&&button.isConnected)show(t('正在准备英文模型 · ','Preparing English · ')+(bytes/1048576).toFixed(1)+' MB / '+(total/1048576).toFixed(1)+' MB',true)
 };
 window.addEventListener('me-assets',progress);
 pending22.then(()=>show(t('英文模型已就绪','English model ready'),true),
 ()=>show(t('加载中断，点此重试','Connection interrupted. Retry'),false)).finally(()=>window.removeEventListener('me-assets',progress));
}
function landing(){
 const touch=matchMedia('(pointer:coarse)').matches;
 const file=t('选择图片','Choose image');
 const zone=t('拖入一张图片，或点此选择','Drop an image here or click to browse');
 const label=t('药箱翻译官','LABEL READER')+(localVision?' · Mac':'');
 app.innerHTML='<section class="hero" id="photoZone" aria-labelledby="homeTitle"><div class="hero-copy"><div class="eyebrow">'+label+'</div>'+
 '<h1 id="homeTitle">'+t('拍下药盒<br><span>对照原文</span>看翻译','Read a label.<br><span>Check both languages.</span>')+'</h1>'+
 '<p>'+t('拍清一面，遮住个人信息。点选文字，查看中英对照和放大的原图。','Cover private details. Tap a line to compare it with the original photo.')+'</p>'+
 '<div class="actions">'+btn('snap',icon('photo')+t('拍摄标签','Camera'),'primary')+btn('pick',icon('up')+t('选择图片','Photo library'))+'</div>'+
 '<div class="lock">'+icon('lock')+t('本机识别与翻译 · 回到首页清除照片','On-device OCR and translation. Home clears the photo.')+'</div></div>'+
 '<button id="photoDrop" aria-label="'+file+'"><img src="hero.svg" alt=""><span class="drop-title">'+zone+'</span><span class="drop-format">JPG · PNG · WebP &nbsp; / &nbsp; ≤ 16 MB</span></button></section>'+
 '<section class="quick08"><div class="scan08">'+btn('liveScan','<i aria-hidden="true"></i><span><strong>'+t('连续扫码','Scan barcodes')+'</strong><small>'+t('多盒去重 · 选中后核对','Collect distinct codes')+'</small></span>'+icon('right'),'flat')+
 btn('scanEntry',t('图片扫码或输编号','Photo or type code'),'flat')+'</div><div class="try08">'+btn('quick08','<i aria-hidden="true">文</i><span><strong>'+t('试试中英对照','Try translation')+'</strong><small>'+t('用虚构英文标签体验','Sample English label')+'</small></span>'+icon('right'),'flat')+'</div></section>'+
 '<section class="cards" aria-label="'+t('使用虚构标签体验','Explore with fictional labels')+'">'+
 '<button id="demo" class="entry"><span class="paper" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span><strong>'+t('打开样图','Open a sample')+'</strong><small>'+t('用中英文虚构标签试试识别','Try a fictional label in Chinese or English')+'</small></span>'+icon('right')+'</button>'+
 '<button id="play" class="entry"><span class="mini" aria-hidden="true">'+dots(2)+dots(1)+'</span><span><strong>'+t('开始理解练习','Start exercise')+'</strong><small>'+t('用虚构例子分清每次和每天','Practice grouping counters with an example')+'</small></span>'+icon('right')+'</button></section>'+
 '<footer>'+t('仅辅助阅读，识别可能出错。用药疑问请咨询药师。','Reading aid only. OCR can be wrong. Ask a pharmacist about medicines.')+btn('about',t('使用说明','How it works'),'flat')+'</footer>';
 if(location.protocol.startsWith('http')&&!localVision){
  const slot=document.createElement('button');slot.type='button';slot.id='warm22';slot.className='flat';
  slot.textContent=t('拍英文包装前，提前加载模型 · 约 5 MB','Prepare English before shooting · about 5 MB');
  slot.onclick=()=>warm22(slot);
  document.querySelector('.hero-copy').append(slot);
  if(prepared22||pending22)warm22(slot)
 }
 const choose=()=>$('upload').click();
 on('snap',()=>launchLens('photo'));on('liveScan',()=>launchLens('scan'));on('quick08',tryTranslation);
 on('pick',choose);
 on('photoDrop',choose);on('scanEntry',()=>openCodes());
 on('play',()=>go('practice'));
 const zoneEl=$('photoZone');
 zoneEl.ondragover=e=>{
  if(!Array.from(e.dataTransfer.types).includes('Files'))return;
  e.preventDefault();e.dataTransfer.dropEffect='copy';zoneEl.classList.add('dragging');
 };
 zoneEl.ondragleave=e=>{if(!zoneEl.contains(e.relatedTarget))zoneEl.classList.remove('dragging')};
 zoneEl.ondrop=e=>{
  e.preventDefault();zoneEl.classList.remove('dragging');
  const files=e.dataTransfer.files;
  if(files.length!==1){popup(t('请一次选择一张图片','Choose one image at a time'),'<p>'+t('请拖入一张 JPEG、PNG 或 WebP 图片。','Drop a single JPEG, PNG or WebP image.')+'</p>');return}
  fileInput({target:{files,value:''}});
 };
 on('demo',()=>{popup(t('选一张虚构标签','Choose a fictional label'),'<p>'+t('从图片像素识别文字，再对照原图。','Read pixels locally, then check the source.')+'</p>',btn('zh','中文样图','full primary')+btn('eng','English sample','full')+btn('diffDemo',t('试试找不同 · 模拟案例','Compare readings · Simulation'),'full'));on('diffDemo',()=>popup(t('两次识别，哪里不同？','Spot the difference'),'<p>'+t('以下是人为设置的虚构批号，不是现场识别。','Two simulated lot numbers, not a live scan.')+'</p>'+diffView('LOT  20.05-B','LOT  2005-8')));on('zh',()=>demo(false));on('eng',()=>demo(true))});
 on('about',()=>popup('MedEcho 2.4','<p>'+t('扫码后可选择把编号发到美国 openFDA 查询，不会上传照片。丁香园试用暂未开通。翻译仅覆盖离线词库中的常见短句和术语，不能替代完整说明书。先核对编号再打开官方查询。编号只是识别候选，不确认药品身份。','Only supported phrases and terms are translated locally. Verify IDs against the packaging. A recognized code does not establish product identity.')+'</p><p>'+t('一次只拍标签的一面，避开反光，遮住个人信息。请使用清晰的 PNG、JPEG 或 WebP 图片。','Capture one side at a time without glare. Cover personal details. Use PNG, JPEG or WebP.')+'</p><p>'+t('识别会漏字、误读小数或否定词。务必核对原包装和完整上下文。这里不会把规格换算成剂量，也不生成服药计划。','Check the complete package. OCR may miss decimals or negative words. No dose calculation or schedule is provided.')+'</p><p>'+t('返回首页会清除当前图片。只有虚构练习可调用设备朗读，语音服务可能联网。','Home clears the image. Only fictional exercises offer device speech, which may use a network.')+'</p>'));
}

function make(w,h){const c=document.createElement('canvas');c.width=Math.round(w);c.height=Math.round(h);return c}
function begin(c,isDemo,lang,shot=false){halt();phoneShot=shot;corrected=false;ink=false;fromRegion=false;original=photo=c;box=null;sample=isDemo;readerLang=lang;layout=isDemo?'block':'pack';enhance=true;lines=[];go('edit')}
function demo(english){
 dialog.close();const c=make(1240,650),g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
 const rows=english?['DEMO   /   FICTIONAL LABEL','Example A','For reading practice only','Keep this label dry','Batch No.  DEMO 2026']:['虚构标签  仅供练习','样品甲','请保留完整标签','请保持标签干燥','批号  DEMO 2026'];
 rows.forEach((s,i)=>{g.font=(i===1?'bold 86':'60')+'px Arial, PingFang SC, sans-serif';g.fillStyle=i===1?'#065548':'#101a18';g.fillText(s,68,95+i*118)});
 begin(c,true,english?'eng':'chi_sim');
}
async function fileInput(e){
 const f=e.target.files[0];e.target.value='';if(!f)return;
 const id=++rev;
 try{
 if(!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>16*1024*1024)throw Error();
 const img=await createImageBitmap(f,{imageOrientation:'from-image'});
 if(id!==rev){img.close();return}
 const k=Math.min(1,3200/Math.max(img.width,img.height));const c=make(img.width*k,img.height*k);const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);img.close();begin(c,false,en?'eng':'chi_sim',true)
 }catch{if(id===rev)popup(t('无法读取图片','Could not open image'),'<p>'+t('请使用 16 MB 以内的 PNG、JPEG 或 WebP，HEIC 请先转为 JPEG。','Choose PNG, JPEG or WebP up to 16 MB. Convert HEIC to JPEG.')+'</p>')}
}
$('upload').onchange=$('camera').onchange=fileInput;
function stage(){return '<div class="stage"><div id="holder" class="holder"><div class="marker" hidden id="mark"></div></div></div>'}
function showPhoto(){photo.setAttribute('aria-label',t('待核对的原图','Source image'));$('holder').prepend(photo)}
function highlight(r){const m=$('mark');m.hidden=!r;if(r)m.style.cssText='left:'+r.x0/photo.width*100+'%;top:'+r.y0/photo.height*100+'%;width:'+(r.x1-r.x0)/photo.width*100+'%;height:'+(r.y1-r.y0)/photo.height*100+'%'}
function cut(c,b,pad=0){const x=Math.max(0,b.x0-pad),y=Math.max(0,b.y0-pad),w=Math.min(c.width,b.x1+pad)-x,h=Math.min(c.height,b.y1+pad)-y,out=make(w,h);out.getContext('2d').drawImage(c,x,y,w,h,0,0,w,h);return out}
const localVision=location.origin==='http://127.0.0.1:'+location.port&&/^\/[a-zA-Z0-9_-]{40}$/.test(location.pathname);
let useVision=localVision;
function enginePicker(){
 const panel=document.createElement('div');panel.className='engine';
 panel.innerHTML='<strong>'+t('识别方式','Recognition')+'</strong>'+
 (localVision?'<div class="seg">'+btn('vision','Mac Vision','','aria-pressed="'+useVision+'"')+btn('standard',t('浏览器','Browser'),'','aria-pressed="'+!useVision+'"')+'</div>':'')+
 '<small>'+(useVision?t('在这台 Mac 上识别原图，可用浏览器逐行重读。','Read locally on this Mac. Recheck individual lines with the browser.'):t('中文使用 PP-OCRv6 Small，英文使用 Tiny。可用 Tesseract 逐行核对。','PP-OCRv6 Small reads Chinese and Tiny reads English. Tesseract checks individual lines.'))+'</small>';
 const more=$('layout').closest('section').querySelector('details');more.before(panel);
 if(useVision){more.hidden=true;$('layout').closest('p').hidden=true;more.parentElement.querySelector('.note').hidden=true}
 on('vision',()=>{useVision=true;render()});on('standard',()=>{useVision=false;render()});
}
async function visionRead(canvas,{lang,signal,onProgress}){
 if(!localVision)throw Error('local only');
 onProgress(.1);
 const blob=await new Promise(res=>canvas.toBlob(res,'image/png'));if(!blob||signal.aborted)throw Error('stopped');
 onProgress(.25);
 const response=await fetch(location.pathname,{method:'POST',headers:{'Content-Type':'image/png','X-MedEcho':'local','X-Language':lang},body:blob,redirect:'error',cache:'no-store',credentials:'omit',signal});
 if(!response.ok)throw Error('local unavailable');
 const data=await response.json();
 if(data.engine!=='Vision'||!Array.isArray(data.lines))throw Error('invalid');
 for(const l of data.lines){l.engine='Vision';l.uncertain=!!l.uncertain}
 onProgress(1);return data;
}
// On a horizontal wrap, find a low-ink gutter around the left-facing panel.
// For a product surrounded by white studio background, remove only blank margins.
function regionForDetail(c,lang){
 const k=Math.min(1,800/Math.max(c.width,c.height)),w=Math.round(c.width*k),h=Math.round(c.height*k);
 if(w<120||h<70)return null;
 const ctx=make(w,h).getContext('2d');ctx.drawImage(c,0,0,w,h);
 const p=ctx.getImageData(0,0,w,h).data,xx=new Uint32Array(w),yy=new Uint32Array(h),edge=new Uint32Array(w);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(y*w+x)*4;
   if(Math.min(p[i],p[i+1],p[i+2])<185){xx[x]++;yy[y]++}
   if(y&&Math.abs(p[i+1]-p[i+1-4*w])>35)edge[x]++;
 }
 if(lang!=='chi_sim'&&w/h>=2.05){
   let best=Infinity,x1=0;
   for(let x=Math.floor(w*.235);x<w*.51;x++){
    const v=(edge[x-1]+edge[x]+edge[x+1])/3+Math.abs(.33-x/w)*.12*h;
    if(v<best){best=v;x1=x}
   }
   if(best>h*.11)return null;
   return {x0:0,y0:0,x1:Math.ceil(x1/k),y1:c.height};
 }
 const bounds=(arr,m)=>{
   let a=0,b=arr.length;
   while(a<b&&arr[a]<m)a++;while(b>a&&arr[b-1]<m)b--;
   return [Math.max(0,a-6),Math.min(arr.length,b+6)];
 };
 const [x0,x1]=bounds(xx,h*.016),[y0,y1]=bounds(yy,w*.016);
 if(x1-x0<w*.2||y1-y0<h*.1||(x1-x0)*(y1-y0)>w*h*.56)return null;
 return {x0:Math.floor(x0/k),x1:Math.min(c.width,Math.ceil(x1/k)),y0:Math.floor(y0/k),y1:Math.min(c.height,Math.ceil(y1/k))};
}
async function packagePlus(source,options){
 const {lang,signal,onProgress}=options;
 const r=options.enhance?regionForDetail(source,lang):null;
 if(!r)return scanPackage(source,options);
 const first=await scanPackage(source,{...options,onProgress:x=>onProgress(x*.75)});
 if(signal.aborted)return first;
 try{
  const zoom=await readLabel(cut(source,r),{...options,layout:'block',onProgress:x=>onProgress(.75+.25*x)});
  const additions=[];
  for(const line of zoom.lines){
   if(line.confidence<55||line.text.trim().length<2||additions.length>=12)continue;
   const {x0,x1,y0,y1}=line.bbox;
   const bbox={x0:x0+r.x0,x1:x1+r.x0,y0:y0+r.y0,y1:y1+r.y0};
   const idx=alignEvidence(bbox,first.lines);
   if(idx!==-1){
    const l=first.lines[idx];
    if(l.text!==line.text&&l.second===undefined){l.conflict=true;l.second=line.text;l.fromZoom=true;l.uncertain=true}
    continue;
   }
   if(first.lines.some(l=>l.text===line.text))continue;
   additions.push({...line,bbox,extra:true,uncertain:true,words:[]});
  }
  first.lines.push(...additions);
 }catch(err){if(signal.aborted)throw err;first.quality='low'}
 return first;
}
function sourcePanel(){
 const ids=referenceKeys(lines),wrapper=document.createElement('details');wrapper.className='reference';
 wrapper.innerHTML='<summary>'+t('核对包装编号','Check package IDs')+' · '+(ids.length||t('未识别','None found'))+'</summary>';
 const body=document.createElement('div');wrapper.append(body);
 const msg=document.createElement('p');
 msg.textContent=ids.length===1?t('仅识别出编号格式。先对照原图，确认后再打开官方查询。','Format detected only. Check against the original before opening an official source.'):ids.length?t('发现多个编号，请逐一对照原图。未选择药品。','Multiple IDs. Check each against the image. No product selected.'):t('未找到完整的国药准字或 NDC 编号。可单独框选编号重读。','No complete Chinese approval ID or NDC found. Try cropping the printed code.');
 body.append(msg);
 ids.forEach(item=>{
  const k=item.lines[0],row=document.createElement('div');row.className='idrow';
  const button=document.createElement('button');button.textContent=(item.kind==='cn'?'国药准字':'NDC ')+item.value+' ↗';
  button.onclick=()=>{filter=false;selection=k;render();$('focus').scrollIntoView({block:'center'})};
  row.append(button);body.append(row);
 });
 const links=document.createElement('p');links.className='refLinks';
 function link(label,url){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noreferrer noopener';a.textContent=label;links.append(a)}
 link(t('国家药监局查询','NMPA search'),'https://www.nmpa.gov.cn/datasearch/home-index.html');
 const ndc=ids.length===1&&ids[0].kind==='ndc'&&!ids[0].lines.some(i=>lines[i].conflict)&&ids[0].lines.some(i=>!lines[i].uncertain&&!lines[i].extra)?ids[0].value:null;
 link(ndc?t('用此编号查询 DailyMed','Search this NDC on DailyMed'):'DailyMed',ndc?'https://dailymed.nlm.nih.gov/dailymed/search.cfm?query='+encodeURIComponent(ndc):'https://dailymed.nlm.nih.gov/dailymed/');
 const notice=document.createElement('small');notice.textContent=ndc?t('点击后仅把上面的 NDC 带到 DailyMed。不会传图。','Only the NDC is included in the DailyMed link. No image sent.'):t('打开外部网站后手动核对，不带出图片或识别结果。','Manual check on an external site. No image or transcript included.');
 body.append(links,notice);
 if(ndc){const look=document.createElement('button');look.textContent=t('用此编号查美国标签库','Look up NDC in US labels');look.onclick=()=>openCodes(null,ndc);body.append(look)}
 return wrapper;
}

function edit(){
 box=null;app.innerHTML=head(t('选好要读的区域','Frame one side of the label'),t('文字朝上，尽量避开反光和个人信息。','Keep text upright. Avoid glare and personal details.'))+'<div class="grid"><section class="panel">'+stage()+'<div class="tools">'+btn('turn',icon('rotate')+t('右转 90°','Rotate'))+btn('select',icon('crop')+t('框选区域','Crop area'))+btn('restore',t('还原','Reset'))+'</div><p class="hint" id="tip" role="status"></p></section><section class="panel"><div class="eyebrow">'+(sample?t('虚构样图','SAMPLE'):t('本机识别','ON DEVICE'))+'</div><h2>'+t('选择标签语言','Select label language')+'</h2><div class="seg">'+['auto','chi_sim','eng'].map((x,i)=>btn(x,[t('中英混合','Mixed'),'中文','English'][i],'','aria-pressed="'+(readerLang===x)+'"')).join('')+'</div><p><label for="layout">'+t('版式','Layout')+'</label> <select id="layout">'+['pack','block','columns','sparse','single'].map((v,i)=>'<option value="'+v+'" '+(layout===v?'selected':'')+'>'+[t('药盒正面','Package front'),t('单列文字','Single block'),t('多栏排版','Columns'),t('分散文字','Sparse text'),t('单行药名','Single line')][i]+'</option>').join('')+'</select></p><p><label><input type="checkbox" id="enhance" '+(enhance?'checked':'')+'> '+t('增强文字对比度','Enhance contrast')+'</label></p><div class="note">'+t('单语包装请选择中文或 English。药盒正面可自动补读醒目的一行，说明书请框住一列。','For one language, choose 中文 or English. Package front may add a separate close-up. Crop leaflets to one column.')+'</div>'+btn('read',t('开始识别','Read label')+icon('right'),'primary full')+btn('replace',t('换一张图片','Choose another image'),'full')+'</section></div>';
 showPhoto();on('replace',()=>$('upload').click());on('restore',()=>{corrected=false;photo=original;ink=false;fromRegion=false;layout=sample?'block':'pack';render()});on('turn',()=>{const c=make(photo.height,photo.width),g=c.getContext('2d');g.translate(c.width,0);g.rotate(Math.PI/2);g.drawImage(photo,0,0);photo=c;ink=false;fromRegion=false;render()});
 for(const k of ['auto','chi_sim','eng'])on(k,()=>{readerLang=k;document.querySelectorAll('.seg button:not(#vision):not(#standard)').forEach(b=>b.setAttribute('aria-pressed',b.id===k))});
 $('layout').onchange=e=>layout=e.target.value;$('enhance').onchange=e=>enhance=e.target.checked;
 let drag=null,active=false;
 function point(e){const r=photo.getBoundingClientRect();return [Math.max(0,Math.min(photo.width,Math.round((e.clientX-r.x)*photo.width/r.width))),Math.max(0,Math.min(photo.height,Math.round((e.clientY-r.y)*photo.height/r.height)))]}
 on('select',()=>{if(box){photo=cut(photo,box);if(layout==='pack')layout=photo.width/photo.height>=3.4?'single':'block';ink=false;fromRegion=false;render();return}active=!active;$('holder').classList.toggle('cropping',active);for(const el of app.querySelectorAll('.cutlist button'))el.disabled=active;$('select').textContent=active?t('取消框选','Cancel crop'):t('框选区域','Crop area');$('tip').textContent=active?t('在图上斜向拖出矩形，然后点“应用框选”。','Drag diagonally on the image and apply the crop.'):'';
 $('read').disabled=active});
 photo.onpointerdown=e=>{if(active){box=null;highlight(null);drag=point(e);photo.setPointerCapture(e.pointerId)}};
 photo.onpointermove=e=>{if(!drag)return;const [a,b]=drag,[x,y]=point(e);box={x0:Math.min(a,x),x1:Math.max(a,x),y0:Math.min(b,y),y1:Math.max(b,y)};highlight(box)};
 photo.onpointercancel=()=>{drag=null;box=null;highlight(null);$('select').textContent=t('取消框选','Cancel crop')};
 photo.onpointerup=e=>{if(!drag)return;photo.onpointermove(e);drag=null;if(box.x1-box.x0<32||box.y1-box.y0<20){photo.onpointercancel();return}$('select').textContent=t('应用框选','Apply crop')};
 const holder=$('holder').closest('section');
 if(!fromRegion){
  const options=proposeRegions(photo);
  if(options.length){
   const pane=document.createElement('div');pane.className='candidates';
   pane.innerHTML='<h3>'+t('直接选一行','Pick a region')+'</h3><p>'+t('按图片轮廓推荐。请检查两端有没有漏字。','Based on image contrast. Check for clipped words at both ends.')+'</p><div class="cutlist"></div>';
   holder.append(pane);
   options.forEach((rect,n)=>{
    const tile=document.createElement('button');tile.id='region'+n;
    const preview=cut(photo,rect);tile.innerHTML='<span>'+t('选取区域 ','Region ')+(n+1)+icon('right')+'</span>';tile.prepend(preview);pane.lastElementChild.append(tile);
    tile.onclick=()=>{photo=preview;fromRegion=true;layout=photo.width/photo.height>=3.4?'single':'block';ink=layout==='single'&&!!inkLayer(photo);enhance=true;go('edit')};
   });
  }
 }else{
  $('tip').textContent=t('已选局部。若文字不完整，请还原后手动框选。','Cropped area. Reset and crop manually if text is missing.');
 }
 if((fromRegion||photo.width*photo.height<=4000000)&&inkLayer(photo)){
  const option=document.createElement('p');option.innerHTML='<label><input type="checkbox" id="ink" '+(ink?'checked':'')+'> '+t('彩底浅字增强','Light text on coloured backgrounds')+'</label>';
  $('read').before(option);$('ink').onchange=e=>ink=e.target.checked;
 }else ink=false;
 const section=$('layout').closest('section');
 const more=document.createElement('details');more.className='settings';
 more.innerHTML='<summary>'+t('识别设置','Reading settings')+'</summary>';
 const enhanceRow=$('enhance').closest('p');section.insertBefore(more,enhanceRow);more.append(enhanceRow);
 if($('ink')){more.append($('ink').closest('p'));more.open=true}
 enginePicker();on('read',scan);
 // Resolve the lightweight same-origin module map while framing. No weights
 // or image are sent on edit, and file:// already embeds its own runtime.
 if(!sample&&!useVision&&layout==='pack'&&navigator.connection?.saveData!==true&&/^https?:$/.test(location.protocol)){
  ChineseOCR.manifest191?.().catch(()=>{})
 }
 if(!sample){
  bottleControls11();photoAdvice();
  if(!useVision){
   const mode=document.createElement('label');mode.className='shot08';
   mode.innerHTML='<input type="checkbox" id="photoBoost" '+(phoneShot?'checked':'')+'><span>'+t('实拍快读','Quick photo')+'<small>'+t('先读整面，随后可用双模型核对','Read the front, then cross-check key lines')+'</small></span>';
   $('read').before(mode);
   const boost=$('photoBoost'), hint=mode.querySelector('small'), usual=hint.textContent;
   const syncBoost=()=>{
    const available=layout==='pack'&&enhance&&!ink;
    boost.disabled=!available;boost.checked=available&&phoneShot;
    hint.textContent=available?usual:t('请选择整盒并开启文字对比度，关闭彩底浅字增强','Choose package mode, enable contrast and disable light text');
   };
   boost.onchange=e=>phoneShot=e.target.checked;
   for(const el of [$('layout'),$('enhance'),$('ink')])el?.addEventListener('change',syncBoost);
   syncBoost();
   if(location.protocol.startsWith('http')&&!sample&&!useVision){
    const preload=document.createElement('button');
    preload.id='warm20';preload.type='button';preload.className='full ghost';
    const offer=t('提前加载英文模型 · 约 5 MB','Prepare English model · about 5 MB');
    preload.textContent=offer;
    const show=()=>{preload.hidden=readerLang!=='eng'||!boost.checked||boost.disabled};
    for(const el of [boost,$('eng'),$('chi_sim'),$('auto'),$('layout'),$('enhance'),$('ink')])el?.addEventListener('click',show);
    for(const el of [boost,$('layout'),$('enhance'),$('ink')])el?.addEventListener('change',show);
    $('read').after(preload);show();
    preload.onclick=()=>warm22(preload);
    if(prepared22||pending22)warm22(preload);
   }
  }
 }
 section.classList.add('editor08');
 const photoCode=document.createElement('div');photoCode.innerHTML=btn('codePhoto',t('从这张图扫条码','Scan barcode in photo'),'full');$('read').after(photoCode);on('codePhoto',()=>openCodes(photo));
}
function trimBand(counts, width) {
  const n = counts.length;
  if (n < 2 || !(width > 0)) return [0, n];
  const hi = Math.max(2, width * 0.02), lo = Math.max(1, width * 0.003), bands = [];
  for (let i = 0; i < n;) {
    while (i < n && counts[i] < lo) i++;
    if (i >= n) break;
    const a = i;
    let mass = 0, core = false;
    for (; i < n && counts[i] >= lo; i++) {
      mass += counts[i];
      if (counts[i] >= hi) core = true;
    }
    const prev = bands[bands.length - 1], gap = prev ? a - prev[1] : 99;
    const apart = prev && gap >= 2 && prev[3] && core && prev[1] - prev[0] >= 3 && i - a >= 3;
    if (prev && gap <= 2 && !apart) {
      prev[1] = i; prev[2] += mass; prev[3] = prev[3] || core;
    } else bands.push([a, i, mass, core]);
  }
  const keep = bands.filter((b) => b[3] && b[1] - b[0] >= 3 && b[2] >= hi * 3);
  if (!keep.length) return [0, n];
  keep.sort((p, q) => q[2] - p[2]);
  if (keep[1] && keep[1][2] >= keep[0][2] * 0.65) return [0, n];
  let s = keep[0][0], e = keep[0][1], top = 0, bot = n;
  for (const b of bands) {
    if (!b[3] || b === keep[0]) continue;
    if (b[1] <= s) top = Math.max(top, b[1]);
    else if (b[0] >= e) bot = Math.min(bot, b[0]);
  }
  return [s - Math.min(2, (s - top) >> 1), e + Math.min(2, (bot - e) >> 1)];
}

// In packaging mode, keep the page scan unchanged and show a separately labelled
// crop for a prominent horizontal line. Never concatenate or repair the readings.
function titleRegion(c){
 const r=proposeRegions(c)[0];if(!r)return null;
 const w=r.x1-r.x0,h=r.y1-r.y0;
 if(w/h<3.2||w/h>16||w<c.width*.28||h<c.height*.044||h>c.height*.32)return null;
 const g=c.getContext('2d'),p=g.getImageData(r.x0,r.y0,w,h).data;
 let light=0;const counts=new Uint32Array(h);
 for(let i=0,j=0;i<p.length;i+=4,j++){
   const y=(p[i]*77+p[i+1]*150+p[i+2]*29)>>8;
   if(y>175)light++;if(y<136)counts[Math.floor(j/w)]++;
 }
 // Keep a wider region when trimming would remove more than a third.
 if(light>w*h*.5){
   const [start,end]=trimBand(counts,w);
   if(end-start>=h*.667&&end-start>=24){
     r.y1=r.y0+end;r.y0+=start;
     const dx=Math.round((end-start)*.19);
     r.x0=Math.max(0,r.x0-dx);r.x1=Math.min(c.width,r.x1+dx);
   }
 }
 return r;
}
async function scanPackage(source,options){
 const {lang,signal,onProgress}=options;
 const rect=options.enhance?titleRegion(source):null;
 const page=await readLabel(source,{...options,layout:lang==='eng'&&source.height>source.width?'sparse':'block',onProgress:x=>onProgress(x*(rect ? .75 : 1))});
 if(!rect||signal.aborted)return page;
 const region=cut(source,rect),layer=inkLayer(region);
 try{
  const detail=await readLabel(layer||region,{...options,layout:'single',onProgress:x=>onProgress(.75+x*.25)});
  if(detail.lines.length===1){
    const row=detail.lines[0],key=x=>x.replace(/\s/gu,'');
    if(key(row.text).length>=2&&!page.lines.some(l=>key(l.text)===key(row.text))){
      const {x0,y0,x1,y1}=row.bbox;
      page.lines.unshift({...row,bbox:{x0:x0+rect.x0,y0:y0+rect.y0,x1:x1+rect.x0,y1:y1+rect.y0},words:[],extra:true,uncertain:true});
    }
  }
 }catch(err){if(signal.aborted)throw err;page.quality='low'}
 return page;
}

// Use the measured source-image line height, not display pixels.
function rereadPadding(line,lang){
  if(lang!=='eng'||line.bbox.y1-line.bbox.y0>20)return 4;
  return line.uncertain&&/\d/.test(line.text)?0:1;
}

let early16=null;
function read16Timing(){return early16}
function sourcePreview16(signal,start){
 return (c,raw)=>{
  if(signal.aborted||ctrl?.signal!==signal||page!=='loading'||!$('progress')||$('lead16'))return false;
  const panel=document.createElement('figure');panel.id='lead16';
  c.setAttribute('aria-label',t('原图标题区域','Original label detail'));
  const label=document.createElement('figcaption');
  label.textContent=t('原图局部 · 仍在核对整面','Source detail · Reading the whole label');
  panel.append(c,label);$('progress').after(panel);
  requestAnimationFrame(()=>{
   if(!signal.aborted&&ctrl?.signal===signal&&panel.isConnected)
    early16={sourceMs:Math.round(performance.now()-start)}
  });
  return true
 }
}
function loading(){app.innerHTML='<div class="panel center"><h2>'+t('正在本机识别…','Reading on your device…')+'</h2><progress max="1" id="progress" aria-label="OCR"></progress><p>'+t('首次使用需加载识别模型，图片保留在本机。','First use downloads the reader. Your image stays on this device.')+'</p>'+btn('cancel',t('取消','Cancel'),'full')+'</div>';on('cancel',()=>{halt();go('edit')})}
// Events contain transfer sizes only. Never add a photo, filename or OCR text.
if(typeof globalThis.addEventListener==='function')globalThis.addEventListener('me-assets',({detail:d})=>{
 const bar=d?.group==='MEModels'?$('progress'):$('progress09');
 if(!bar||!d.total)return;
 let label=bar.parentElement.querySelector('.download18');
 if(!label){label=document.createElement('p');label.className='download18';label.setAttribute('role','status');bar.after(label)}
 const size=n=>(n/1048576).toFixed(1);
 label.textContent=d.bytes===d.total?t('模型已就绪，正在核对原图。','Reader ready. Checking the image.'):t('加载本机识别模型 ','Loading local reader ')+size(d.bytes)+' / '+size(d.total)+' MiB';
});
async function scan(deep=false){
 early16=null;const start16=performance.now();
 photo.onpointerdown=photo.onpointermove=photo.onpointerup=photo.onpointercancel=null;
 halt();ctrl=new AbortController();const signal=ctrl.signal;go('loading');
 try{
 const reader=useVision?visionRead:layout==='pack'&&!ink?(phoneShot&&enhance?(deep===true?readDeep:readHandheld):readPack):readLabel;
 const d=await reader(!useVision&&ink?(inkLayer(photo)||photo):photo,{lang:readerLang,layout,enhance,signal,onLead16:reader===readHandheld?sourcePreview16(signal,start16):null,onProgress:x=>{if($('progress'))$('progress').value=x}});
 if(signal.aborted)return;
 lines=d.lines.filter(l=>l.bbox&&l.text.trim());weak=(!useVision&&ink)||d.quality!=='ok';if(!lines.length)throw Error('empty');for(const i of differingValues(lines))lines[i].multiple=true;if(!useVision&&ink)for(const l of lines)l.uncertain=true;selection=0;filter=false;go('review')
 }catch(e){if(signal.aborted)return;go('edit');popup(t('暂时无法核对','Unable to read this image'),'<p>'+(useVision?t('没有读到完整文字或本机服务已停止。可切换到浏览器模式，或重新打开 Mac 增强版。','No readable lines, or local service unavailable. Switch to Browser or reopen the Mac app.'):t('未读到可定位的文字或识别未完成。请重新框选清晰的一面，尝试调整语言或对比度。','No usable lines or reading failed. Try cropping, switching languages or adjusting contrast.'))+'</p>')}
}
function visibleText(text){
 return safe(text.replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/gu,ch=>'⟦U+'+ch.codePointAt(0).toString(16).padStart(4,'0').toUpperCase()+'⟧'));
}
function diffView(a,b,zoom=false){
 if(b===null)return '<div class="warn">'+t('重读未得到单行文字，请放大原图核对。','No single line found. Enlarge the original.')+'</div>';
 const d=compareOCR(a,b);
 if(d.equal)return '<div class="note">'+t('两次文字相同，仍请核对原图。','Both readings match. Still check the image.')+'</div>';
 // A visible legend separates similar glyphs without normalising either reading.
 const legend=parts=>{
  const points=[];
  for(const part of parts)if(part.changed)for(const ch of part.text){
   if(points.length===8)return points.join(' · ')+' …';
   const code='U+'+ch.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');
   const label=ch==='µ'?t('微符号','micro sign'):ch==='μ'?t('希腊字母 μ','Greek mu'):
    ch===' '?t('空格','space'):ch==='␣'?t('空格图符','open box'):
    ch==='.'?t('点号','period'):ch==='．'?t('全角点号','fullwidth period'):'';
   points.push(label?label+' '+code:code);
  }
  return points.join(' · ')||t('此侧没有对应的差异字符','No differing characters on this side');
 };
 const value=(name,parts)=>'<div class="version" tabindex="0"><small>'+name+'</small><bdi dir="ltr">'+parts.map(x=>x.changed?'<u>'+visibleText(x.text)+'</u>':visibleText(x.text)).join('')+'</bdi><small class="codes" dir="ltr">'+t('标记字符 · ','Marked characters · ')+legend(parts)+'</small></div>';
 return '<div class="disagree"><b>'+t('两次结果不同','Readings differ')+'</b><p class="risk">'+t('下划线标出差异。请核对原图，不能据此决定用药。','Underlines mark differences. Check the original. Do not rely on either reading for medication decisions.')+'</p>'+value(t('初次识别','First reading'),d.left)+value(zoom?t('局部补读','Crop scan'):t('单行重读','Second reading'),d.right)+'</div>';
}
function risky(l){return !!priorityReason(l)}
function rowCue(l){
 if(l.measure191)return t(' · 规格补读，必须回看原图',' · Verify quantity against source');
 if(l.unitGap191)return t(' · 数字可能缺失，请放大核对',' · Possible missing digits, zoom in');
 if(l.edge19)return t(' · 边缘补读，请核对末字',' · Wider crop, check the last character');
 if(l.strip?.r.span13)return t(' · 同轴整行待核',' · Check full strip');
 if(l.evidence11)return t(' · 曲面复读',' · Bottle re-read');
 if(l.hint10&&!l.dismiss10)return t(' · 药名待核',' · Verify name')+(l.conflict?t(' · 两次不同',' · Conflict'):'');
 const k=priorityReason(l);
 const meta=l.strip?.r;
 const tag=l.extra?t('局部补读','Close-up'):meta?.orient12?t('方向已调整','Reoriented'):meta?.joined12?t('竖排整行','Vertical line'):meta?.reverse12?t('浅色字增强','Light text'):meta?.bow12?t('弧线校正','Curve adjusted'):'';
 const why=k==='conflict'?t('两次不同','Conflict'):k==='warning'?t('提示词','Check wording'):k==='number'?t('数字或单位','Number or unit'):'';
 return [tag,l.multiple?t('同单位不同数字','Different values'):'',why,l.uncertain?t('识别存疑','Uncertain'):''].filter(Boolean).map(s=>' · '+s).join('');
}
function review(){stopLine();
 const list=lines.map((l,i)=>i).filter(i=>!filter||risky(lines[i]));
 if(!list.length){filter=false;return review()}if(!list.includes(selection))selection=list[0];
 app.innerHTML=head(t('逐行核对','Check against the original'),t('点原图或选一行看翻译。请核对数字和否定词，勿据此用药。','Tap the image or choose a line. Numbers and negatives can be wrong. Do not use OCR to decide how to take medication.'))+
 '<div class="grid"><section class="panel"><div class="spread"><h3>'+t('原图','Source')+'</h3>'+btn('again',icon('crop')+t('调整后重读','Reframe'),'ghost')+'</div>'+stage()+'<div id="focus" aria-live="polite"></div></section><section class="panel"><div class="spread"><h3>'+t('识别文字','Transcript')+' · '+lines.length+'</h3>'+btn('filter',(filter?t('显示全部','Show all'):t('优先核对','Review first'))+' · '+(filter?lines.length:lines.filter(risky).length),'','aria-pressed="'+filter+'" '+(!lines.some(risky)?'disabled':''))+'</div><div class="'+(weak?'warn':'note')+'">'+(weak?t('部分文字可能有误。请对照原图，药名不清时可框选一行重读。','Some text may be unreliable. Inspect the image or crop more tightly.'):t('请检查完整上下文，特别是数字和警示语。','Read the full context, especially numbers and warnings.'))+(filter?t(' 当前仅列出含数字、部分单位、警示词、存疑和两次不同的行。',' Showing numbers, selected units, warnings, uncertainty and conflicts.'):'')+'</div><div class="lines">'+list.map(i=>btn('line'+i,'<small>'+t('第 '+(i+1)+' 行','Line '+(i+1))+rowCue(lines[i])+'</small>'+visibleText(lines[i].text))).join('')+'</div>'+btn('done',t('清除图片并返回首页','Clear and return home'),'primary full')+'</section></div>';
 showPhoto();photo.style.cursor='crosshair';
 function focus(i,scroll){
 if(scroll!=='lookup'&&$('look'))resetFind();
 stopLine();selection=i;const l=lines[i],position=list.indexOf(i);
 highlight(l.bbox);$('focus').innerHTML='<div class="spread"><span class="tag">'+t('原图局部 · 第 '+(i+1)+' 行','Image detail · Line '+(i+1))+'</span>'+btn('zoom',t('放大','Zoom'),'ghost')+'</div><div class="cropbox" id="detail"></div><div class="read">'+visibleText(l.text)+'</div>'+(l.uncertain&&!l.hint10?'<div class="warn">'+(l.extra?t('这行来自自动框选，可能与整图重复或冲突。请对照原图。','This close-up can overlap or disagree with the full scan. Check the image.'):t('这行识别存疑，请看原图。','Uncertain line. Check the original.'))+'</div>':'')+'<div class="tools">'+btn('prev',t('上一行','Previous'),' ',position===0?'disabled':'')+btn('after',t('下一行','Next'),' ',position===list.length-1?'disabled':'')+'</div>';
 $('detail').append(cut(photo,l.bbox,6));
 const translated=document.createElement('div');translated.id='translation08';$('focus').querySelector('.read').after(translated);
 appendTranslation(translated,l);drawHint10(translated,l);showArc11(l,translated);
 for(const j of list)$('line'+j).setAttribute('aria-pressed',j===i);
 if((scroll==='row'||scroll==='nav')&&innerWidth<=900)$('focus').scrollIntoView({block:'center'});
 if(scroll==='nav'||scroll==='lookup'){const el=$('line'+i),list=el.parentElement;if(el.offsetTop<list.scrollTop)list.scrollTop=el.offsetTop;else if(el.offsetTop+el.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=el.offsetTop+el.offsetHeight-list.clientHeight}
 for(const [id,d] of [['prev',-1],['after',1]])on(id,()=>{focus(list[position+d],'nav');$(id).disabled?$(d===1?'prev':'after').focus({preventScroll:true}):$(id).focus({preventScroll:true})});
 const second=document.createElement('div');second.innerHTML=btn('reread',(useVision||l.engine?.startsWith('PP-OCRv'))?t('用浏览器交叉核对','Recheck in browser'):t('单独重读这一行','Read this line again'),'full')+'<div role="status" id="alternative"></div>';$('focus').append(second);
 const update=()=>{
 if(l.second===undefined)return;
 if(!l.pair09)l.conflict=l.second!==null&&l.text!==l.second;
 if(l.pair09){$('reread').style.display='none'}translated.replaceChildren();appendTranslation(translated,l);
 $('alternative').innerHTML=l.pair09==='same'?'<div class="note">'+t('两模型文字一致（忽略部分空格），仍需核对原图。','Both texts match apart from spacing. Check the image.')+'<br>Tesseract · '+visibleText(l.second)+'</div>':diffView(l.text,l.second,l.fromZoom);
 if(l.conflict){
  if($('app').querySelector('.reference'))$('app').querySelector('.reference').replaceWith(sourcePanel());
  $('line'+i).querySelector('small').textContent=t('第 '+(i+1)+' 行','Line '+(i+1))+rowCue(l);
  if(!filter)$('filter').textContent=t('优先核对','Review first')+' · '+lines.filter(risky).length;
  $('line'+i).querySelector('small').className='flag';$('filter').disabled=false;
  $('reread').hidden=true;$('reread').style.display='none';
 }
 };
 update();
 on('reread',async()=>{
 stopLine();lineTask=new AbortController();const {signal}=lineTask;
 $('reread').disabled=true;$('alternative').textContent=t('正在单独识别…','Reading the selected area…');
 try{const src=!useVision&&ink?(inkLayer(photo)||photo):photo;const d=await readLabel(l.strip?crossCrop(l):cut(src,l.bbox,rereadPadding(l,readerLang)),{lang:readerLang,layout:'single',enhance,signal});if(!signal.aborted)l.second=d.lines.length===1?d.lines[0].text:null}
 catch{if(!signal.aborted)l.second=null}
 finally{if(!signal.aborted){if(l.engine?.startsWith('PP-OCRv')){ME09.attach(l,l.second);render();return}$('reread').disabled=false;update();if(l.conflict)$('alternative').scrollIntoView({block:'nearest'})}}
 });
 on('zoom',()=>{popup(t('原图放大 · 左右滑动','Image detail · Scroll sideways'),'<div class="cropbox" id="zoomed"></div><p class="read">'+visibleText(l.text)+'</p>');const c=cut(photo,l.bbox,10);c.style.width=Math.max(420,Math.min(2600,c.width*3))+'px';$('zoomed').append(c)});
 }
 for(const i of list)on('line'+i,()=>focus(i,'row'));
 // Jump through the visible transcript without filtering or rewriting it.
 const finder=document.createElement('div');finder.className='finder';
 finder.innerHTML='<label for="look">'+t('在列表中查找','Find in list')+'</label><div><input id="look" type="search" autocomplete="off" spellcheck="false" placeholder="'+t('输入数字、单位或原文','Number, unit or text')+'">'+btn('jump',t('查找','Find'))+'</div><small role="status" id="found"></small>';
 app.querySelector('.lines').before(finder);
 const origin=document.createElement('span');origin.id='ocr-source';origin.className='source-mode';
 origin.textContent=useVision?'Mac Vision · '+t('本机','On device'):(lines[0]?.engine?.startsWith('PP-OCRv')?lines[0].engine:'Tesseract')+' · '+t('浏览器离线','Browser offline');
 finder.before(origin);finder.after(sourcePanel());
 if(lines.some(l=>l.unitGap191)){
  const alert=document.createElement('div');alert.className='warn';alert.id='unitGap191';
  const jump=document.createElement('button');jump.type='button';
  jump.textContent=t('查看规格原图','Inspect original');
  jump.onclick=()=>{const k=lines.findIndex(l=>l.unitGap191);if(k>=0){filter=false;selection=k;render();$('focus')?.scrollIntoView({block:'center'});$('zoom')?.focus({preventScroll:true})}};
  alert.append(t('规格处可能漏字。补读只供对照，请核对整行数字和单位。','Possible missing digits. Compare the full printed line and unit.'),jump);
  origin.after(alert)
 }
 if(lines.some(l=>l.single12)){
  const hint=document.createElement('p');hint.className='tip08 caution08';hint.id='single12';
  hint.textContent=t('这张照片仅做快速识别。请对照原图，或用双模型核对重点行。','Quick scan only. Check the source or cross-check key lines before reading a translation.');
  origin.after(hint)
 }
 const bar=document.createElement('div');bar.className='review08';bar.innerHTML=btn('pairs08',t('查看整张中英对照','Compare all lines'),'primary')+btn('clear08',t('清除','Clear'));
 app.querySelector('.head').after(bar);on('clear08',home);crossPanel(bar);proofPanel21(bar);summary10(bar);jumpArc11(bar);displayPairs13(bar);
 on('pairs08',()=>compareSheet(i=>{filter=false;selection=i;render();$('focus').scrollIntoView({block:'center'})}));
 const codeBar=document.createElement('div');codeBar.innerHTML=btn('codeReview',t('从原图扫条码','Scan barcode from image'),'full');origin.after(codeBar);
 if(phoneShot&&!sample&&!useVision&&layout==='pack'&&enhance&&!ink){
  const retry=document.createElement('div');retry.className='reviewFallback';
  retry.innerHTML='<small>'+t('字太密或规格没读全？保留原图，换一种方式识别。','Missing fine print? Read the same photo with standard OCR.')+'</small>'+btn('standardRetry',t('用普通模式重读','Retry without photo mode'),'full');
  if(lines[0]?.engine?.startsWith('PP-OCRv')&&lines[0].engine.endsWith(' · Photo')){
   retry.insertAdjacentHTML('beforeend',btn('deep09',t('多尺寸精读整面','Rescan at several sizes'),'full'));
   retry.querySelector('#deep09').onclick=()=>{stopLine();photo.onclick=null;lines=[];scan(true)}
  }
  codeBar.after(retry);
  on('standardRetry',()=>{stopLine();photo.onclick=null;photo.style.cursor='';lines=[];phoneShot=false;scan()})
 }
 on('codeReview',()=>openCodes(photo));
 if(lines.some(l=>l.multiple)){
  const note=document.createElement('div');note.className='warn';
  note.textContent=t('同一单位出现了不同数字。可能是不同项目，也可能有误读，请逐处查看原图。','Different numbers share a unit. They may refer to different items or be misread. Check each on the image.');
  finder.before(note);
 }
 if(filter&&list.length===lines.length){
  const all=document.createElement('small');all.textContent=t('每行都有待核项目，已显示全部。','Every line was flagged. All lines are shown.');finder.before(all);
 }
 let lastQuery='',cursor=-1;
 const fold=s=>s.toLowerCase().replace(/\s/gu,'');
 function resetFind(){lastQuery='';cursor=-1;$('found').textContent='';$('jump').textContent=t('查找','Find')}
 function findNext(){
  const q=fold($('look').value);
  if(!q){resetFind();return}
  const hits=list.filter(i=>fold(lines[i].text).includes(q)||fold(lines[i].second||'').includes(q));
  if(!hits.length){resetFind();$('found').textContent=t('当前列表未匹配，请核对原图。','No match in this list. Check the image.');return}
  cursor=lastQuery===q?(cursor+1)%hits.length:0;lastQuery=q;
  const i=hits[cursor];focus(i,'lookup');
  $('found').textContent=(cursor+1)+' / '+hits.length+t('  ·  第 '+(i+1)+' 行','  ·  Line '+(i+1));
  $('jump').textContent=t('下一个','Next');
  if(innerWidth<=900)$('focus').scrollIntoView({block:'center'});
 }
 $('look').oninput=resetFind;
 $('look').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();findNext()}};
 on('jump',findNext);
 focus(selection);photo.onclick=e=>{const r=photo.getBoundingClientRect(),x=(e.clientX-r.left)*photo.width/r.width,y=(e.clientY-r.top)*photo.height/r.height;
 const i=list.find(j=>{const b=lines[j].bbox;return x>=b.x0&&x<=b.x1&&y>=b.y0&&y<=b.y1});if(i!=null)focus(i,'nav')};
 on('filter',()=>{filter=!filter;render();$('filter').focus({preventScroll:true})});on('again',()=>{stopLine();photo.onclick=null;photo.style.cursor='';lines=[];go('edit')});on('done',home);
}
function labels(){return [t('每次1片，每日2次。','Take 1 tablet twice daily.'),t('每次2片，每日1次。','Take 2 tablets once daily.'),t('每次1片，每日3次。','Take 1 tablet three times daily.'),t('每次□片，每日2次。','Take □ tablet twice daily.')]}
function practice(focusId){
 const label=custom??labels()[idx],paused=ME.check(label,[1]).status==='pause',good=result?.status==='match';
 const reset=()=>{groups=[];result=null;tries=0;halt()};
 let source=paused&&custom!==null?t('格式不支持','Unsupported text'):safe(label);
 if(result){const k=label.includes('，')?label.indexOf('，')+1:label.indexOf('tablet')+(label.includes('tablets')?7:6);source='<mark>'+source.slice(0,k)+'</mark><mark>'+source.slice(k)+'</mark>'}
 const diagram=(name,a)=>'<div>'+name+'<br>'+a.map(dots).join('')+'<br><b>'+a.join(' + ')+'</b></div>';
 app.innerHTML=head(t('试着摆出你的理解','Show what you understood'),t('仅使用虚构标签练习。不要根据练习安排服药。','Fictional practice only. Do not use this exercise for medication decisions.'))+
 '<div class="grid"><section class="exercise deep"><div class="spread"><h3>'+t('虚构标签','Fictional label')+'</h3>'+(custom===null?'0'+(idx+1)+' / 04':'')+'</div><div class="label" lang="'+(label.startsWith('Take')?'en':'zh-CN')+'">'+source+'</div><div class="tools">'+(paused?'':btn('listen',icon('play')+t('听原文','Listen')))+btn('next',t('换一个','Next example'))+btn('unclear',t('缺字示例','Missing digit'))+'</div><p role="status" id="voice"></p></section><section class="exercise">'+
 (paused?'<div class="warn"><h2>'+t('暂停核对','Check paused')+'</h2>'+t('数字缺失或格式不支持，不猜测。请向药师核实真实标签。','Missing digit or unsupported format. Ask a pharmacist about real labels.')+'</div>'+btn('start',t('回到第一题','Start over'),'full primary'):
 '<h2>'+t('每日几次？','How many times a day?')+'</h2><div class="seg">'+[1,2,3].map(n=>btn('n'+n,n+t(' 次',n===1?' time':' times'),'','aria-pressed="'+(groups.length===n)+'"')).join('')+'</div><p>'+t('用加减号摆出每次的片数。','Use + and − to set each amount.')+'</p>'+
 groups.map((n,i)=>'<div class="slot"><b>'+t('第 '+(i+1)+' 次','Set '+(i+1))+'</b>'+dots(n)+'<div class="num">'+btn('m'+i,'−','','aria-label="'+t('第'+(i+1)+'次减少','Remove from set '+(i+1))+'" '+(!n?'disabled':''))+'<b>'+n+t(' 片','')+'</b>'+btn('p'+i,'+','','aria-label="'+t('第'+(i+1)+'次增加','Add to set '+(i+1))+'" '+(n===3?'disabled':''))+'</div></div>').join('')+
 (result?'<div id="feedback" tabindex="-1" role="status" class="'+(good?'ok':'warn')+'"><h3>'+(good?t('和标签一致','Matches the label'):groups.reduce((a,b)=>a+b,0)===result.times*result.amount?t('总数相同，分组不同','Same total, different groups'):t('再看一次分组','Check each group'))+'</h3>'+(good?'':'<div class="compare">'+diagram(t('你的摆法','Your groups'),groups)+diagram(t('标签示意','Label groups'),Array(result.times).fill(result.amount))+'</div>')+'<p>'+t('核对次数 ','Checks ')+tries+'</p></div>':'')+
 btn('check',good?t('下一题','Next'):result?t('重新摆放','Try again'):t('核对摆法','Check groups'),'primary full',!groups.length||groups.includes(0)?'disabled':'')+btn('clear',t('清空','Reset'),'full'))+'</section></div>'+
 '<details><summary>'+t('自拟虚构练习','Write a fictional exercise')+'</summary><p>'+t('仅限示例句式和数字 1–3。不填写真实处方。','Use the exact example format, 1–3 only. No prescriptions.')+'</p><textarea aria-label="Practice" maxlength="100">'+safe(custom??labels()[0])+'</textarea>'+btn('use',t('使用练习句','Use text'))+'</details>';
 const change=n=>{custom=null;reset();idx=n;go('practice')};
 on('next',()=>change((idx+1)%4));on('start',()=>change(0));on('unclear',()=>change(3));on('back',home);on('clear',()=>{reset();practice('n1')});on('use',()=>{custom=app.querySelector('textarea').value;reset();go('practice')});
 on('listen',()=>{const fail=()=>{if($('voice'))$('voice').textContent=t('语音不可用，请阅读原文。','Voice unavailable. Read the label.')};if(!window.speechSynthesis)return fail();speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(label);u.lang=label.startsWith('Take')?'en-US':'zh-CN';u.rate=.82;u.onerror=fail;speechSynthesis.speak(u)});
 for(let i=1;i<=3;i++)on('n'+i,()=>{groups=Array.from({length:i},(_,j)=>groups[j]||0);result=null;practice('n'+i)});
 groups.forEach((n,i)=>['m','p'].forEach(k=>on(k+i,()=>{groups[i]+=k==='m'?-1:1;result=null;practice((groups[i]===3?'m':!groups[i]?'p':k)+i);$('announce').textContent=t('第'+(i+1)+'次 '+groups[i]+'片','Set '+(i+1)+', '+groups[i])})));
 on('check',()=>{if(good)return $('next').click();if(result){groups=[];result=null;practice('n1');return}tries++;result=ME.check(label,groups);practice('feedback')});
 if(focusId)$(focusId)?.focus()
}
dialog.addEventListener('close',()=>{if(!dialog.open)dialog.replaceChildren()});
on('brand',home);on('lang',()=>{en=!en;window.speechSynthesis?.cancel();render()});on('size',()=>{const large=document.documentElement.classList.toggle('big');$('size').setAttribute('aria-pressed',large);$('size').textContent=large?'A−':'A+'});render()

window.addEventListener('pagehide',()=>{ctrl?.abort();stopLine();ChineseOCR.retire()});
