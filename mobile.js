/* Mobile flows. No persistent image cache. */
function launchLens(mode){
 ++rev;
 const fallback=()=>{if(mode==='scan'){openCodes();$('codeFile').click()}else $('upload').click()};
 MECamera.open({mode,en,readFrame:readHandheld,onFile:fallback,onPick:code=>openCodes(null,code),onPhoto:canvas=>begin(canvas,false,en?'eng':'chi_sim',true)});
}
function cornerEditor(){
 const source=photo,base=MEFrame.propose(source);
 let points=base.map(p=>p.slice());
 popup(t('对齐药盒四角','Align the four corners'),'<p class="tip08">'+t('拖动圆点贴近同一面的四角，留出一点边距。也可以用方向键微调。','Place the handles just outside one face of the carton. Arrow keys fine-tune each point.')+'</p><div id="frameBox"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path id="frameShade" fill-rule="evenodd"/><polygon id="frameOutline" vector-effect="non-scaling-stroke"/></svg></div><div id="frameMsg" role="status"></div><div class="frameBtns">'+btn('frameReset',t('重新定位','Reset'))+btn('frameApply',t('确认校正','Straighten'),'primary')+'</div>');
 const frame=$('frameBox'),c=make(source.width,source.height);
 c.getContext('2d').drawImage(source,0,0);frame.prepend(c);
 const tags=[t('左上','Top left'),t('右上','Top right'),t('右下','Bottom right'),t('左下','Bottom left')];
 const handles=tags.map((name,i)=>{
  const el=document.createElement('button');el.type='button';el.id='pt'+i;el.ariaLabel=name;el.textContent=String(i+1);
  const move=e=>{const b=c.getBoundingClientRect();points[i]=[(e.clientX-b.x)/b.width,(e.clientY-b.y)/b.height].map(x=>Math.min(1,Math.max(0,x)));draw()};
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);e.preventDefault()};
  el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))move(e)};
  el.onkeydown=e=>{const v=({ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]})[e.key];if(v){e.preventDefault();points[i]=points[i].map((x,k)=>Math.max(0,Math.min(1,x+v[k]*(e.shiftKey?.03:.005))));draw()}};
  frame.append(el);return el
 });
 function draw(){
  const valid=MEFrame.valid(points);
  const coords=points.map(([x,y],i)=>{handles[i].style.left=x*100+'%';handles[i].style.top=y*100+'%';return x*100+','+y*100});
  $('frameShade').setAttribute('d','M0,0H100V100H0ZM'+coords.join('L')+'Z');
  $('frameOutline').setAttribute('points',coords.join(' '));$('frameApply').disabled=!valid;
  $('frameMsg').textContent=valid?t('可随时还原原图。','You can restore the original.'):t('请依次摆好四角，避免交叉。','Avoid crossed edges and narrow corners.');
 }
 draw();
 on('frameReset',()=>{points=base.map(p=>p.slice());draw()});
 on('frameApply',()=>{
  try{photo=MEFrame.warp(source,points);ink=fromRegion=false;layout='pack';corrected=true;phoneShot=true;dialog.close();go('edit')}
  catch{$('frameMsg').textContent=t('所选区域太小，请扩大。','Expand the selected area.')}
 });
}
function photoAdvice(){
 if(sample)return;
 const snap=MEFrame.thumbnail(photo),q=assessFrame(snap.data,snap.width,snap.height);
 const msg=[];
 if(q.blur)msg.push(t('细节较少，靠近并稳住再拍。','Low detail. Move closer and hold still.'));
 if(q.glare)msg.push(t('可能有局部反光，稍微改变光线。','Possible glare. Change the lighting.'));
 if(Math.min(photo.width,photo.height)<280)msg.push(t('图像较小，请尽量用原图。','Small image. Try the full-size file.'));
 const tips=$('tip');tips.className='tip08'+(msg.length?' caution08':'');
 tips.textContent=(corrected?t('已校正 · ','Straightened · '):'')+(msg.join(' ')||t('若盒面倾斜，先对齐四角。','Use corners to straighten an angled label.'));
 const bar=document.createElement('div');bar.className='adjust08';
 bar.innerHTML=btn('perspective',t('四角校正','Straighten'))+btn('retake08',icon('photo')+t('重拍','Retake'));
 tips.after(bar);on('perspective',cornerEditor);on('retake08',()=>launchLens('photo'));
 const choices=document.querySelector('.candidates');
 if(choices){
  const fold=document.createElement('details');fold.className='fold08';
  fold.innerHTML='<summary>'+t('只读一行 · 选择局部','Read just one region')+'</summary>';
  choices.before(fold);fold.append(choices);
  if(innerWidth>800)fold.open=true;
 }
}
function incompleteContext(row){
 // Adjacent OCR rows need not be in reading order. Also check the physical line above.
 const idx=lines.indexOf(row), b=row.bbox;
 const unresolved=/(?:不|不宜|不可|不得|不含|禁止|请勿|严禁|切勿|禁忌|禁用|不能|勿|非|没有|避免|如果|除非|\b(?:do not|not for|not|never|unless|avoid|free of|contains? no|without|if|no|neither|except|does not contain|must not|should not|do not use if|do not use))\s*[:：,，-]?$/iu;
 return lines.some((l,i)=>{
  if(l===row)return false;
  const a=l.bbox;
  const near=a&&b&&Math.min(a.x1,b.x1)>Math.max(a.x0,b.x0)&&b.y0>=a.y0&&b.y0-a.y1<1.5*Math.max(a.y1-a.y0,b.y1-b.y0);
  const left=a&&b&&b.x0>=a.x1&&b.x0-a.x1<2*(b.y1-b.y0)&&Math.min(a.y1,b.y1)>Math.max(a.y0,b.y0);
  if((i===idx-1||near||left)&&[l.text,l.second||''].some(t=>unresolved.test(t.trim())))return true;
  return i===idx+1&&/^(?:[-‐– ]*free\b|excluded\b|除外|禁用)/i.test(l.text.trim())
 });
}
function translationFor(row){
 if(row.unitGap191||row.measure191)return {kind:'hold'};
 if(row.evidence11||row.strip?.r.span13)return {kind:'hold',reason:'curve'};
 if(row.hint10)return {kind:'hold',reason:'name'};
 if(row.pair09 && row.pair09!=='same')return {kind:'hold',reason:'pair'};
 if(incompleteContext(row))return {kind:'hold',reason:'context'};
 if(row.conflict||row.multiple||row.pair09==='unreadable')return {kind:'hold',reason:'conflict'};
 if((row.uncertain||row.extra)&&!row.checked08)return {kind:'check'};
 const item=METranslate.explain(row.text);
 if(item.kind==='full'&&!MEGuard.same(row.text,item.translation))return {kind:'hold',reason:'digits'};
 return item;
}
function appendTranslation(el,row,compact=false){
 const result=translationFor(row);
 const tag=(type,text)=>{const n=document.createElement(type);n.textContent=text;el.append(n);return n};
 el.className='bilingual08 '+result.kind;
 const destination=result.target==='en'?'English':'中文';
 if(result.reason==='name'){tag('small',t('药名未确认，暂不翻译。','Name uncertain. Translation paused.'))}
 else if(result.kind==='full'){
  tag('small',t('标签译文','Label translation')+' · '+destination);
  tag('div',result.translation);
 }else if(result.kind==='terms'){
  tag('small',t('词语释义 · 非整句','Glossary · partial'));
  for(const term of result.terms.slice(0,compact?2:6))tag('div',term.source+'  →  '+term.translation);
 }else if(result.kind==='check'){
  tag('small',t('识别存疑 · 请先对照原图','Uncertain · check the image'));
  if(!compact){
   const c=tag('button',t('已核对这行与原图一致','This line matches the image'));
   c.id='checked08';c.onclick=()=>{row.checked08=true;el.replaceChildren();appendTranslation(el,row)};
  }
 }else if(row.evidence11)tag('small',t('曲面复读仅供核对，暂不翻译。','Bottle re-read for comparison only. Translation paused.'));else if(result.kind==='hold')tag('small',t('需核对上下文或数字，暂不翻译。','Translation paused. Check the wording and numbers.'));
 else tag('small',t('未收录这行，保留原文。','No offline match. Original retained.'));
}
function compareSheet(jump){
 popup(t('逐行对照','Side by side'),'<p class="tip08">'+t('本机离线词库。点一行查看原图，分歧和存疑的文字先核对。','Offline glossary. Select a line to inspect the source. Check any differences first.')+'</p><div id="pairRows"></div>');
 const items=$('pairRows');
 lines.forEach((line,i)=>{
  const row=document.createElement('button');row.type='button';row.dataset.row=i;
  const source=document.createElement('span');source.textContent=(i+1)+'   '+line.text;
  const box=document.createElement('span');appendTranslation(box,line,true);
  row.append(source,box);row.onclick=()=>{dialog.close();jump(i)};
  items.append(row);
 });
}
function tryTranslation(){
 const c=make(1260,640),g=c.getContext('2d');
 g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
 const demo=['DEMO LABEL','Active ingredient','For external use only','Keep out of reach of children','Store below 25°C'];
 demo.forEach((s,i)=>{g.fillStyle=i?'#102f2c':'#086955';g.font=(i?'':'bold ')+'64px Arial';g.fillText(s,55,100+111*i)});
 begin(c,true,'eng');scan()
}
// Quantiles from the thumbnail only decide whether to stretch a second
// view. The primary pass and the displayed source always retain the pixels.
function recoveryView(src,ceiling=177,review=null){
 const snap=MEFrame.thumbnail(src),bins=new Uint32Array(256),a=snap.data;
 for(let i=0;i<a.length;i+=4)bins[(a[i]*77+a[i+1]*150+a[i+2]*29)>>8]++;
 function percentile(q){let left=q*a.length/4;for(let i=0;i<256;i++)if((left-=bins[i])<=0)return i;return 255}
 const lo=percentile(.01),hi=percentile(.99);
 if(hi-lo>ceiling&&hi-lo<=177&&review)review.single=true;
 if(hi-lo<22||hi-lo>ceiling)return null;
 const c=make(src.width,src.height),g=c.getContext('2d',{willReadFrequently:true});
 g.drawImage(src,0,0);const im=g.getImageData(0,0,c.width,c.height),d=im.data;
 const gain=Math.min(3,241/(hi-lo));
 for(let i=0;i<d.length;i+=4)for(let j=0;j<3;j++)d[i+j]=(d[i+j]-lo)*gain+7;
 g.putImageData(im,0,0);return c;
}
function mergeReading(primary,pass,supplement){
 const compact=t=>t.replace(/\s/gu,'');
 const old=primary.lines.slice(),seen=new Set(old.map(l=>compact(l.text)));
 for(const l of pass.lines){
  const k=compact(l.text);
  if(k.length<2)continue;
  const i=alignEvidence(l.bbox,old);
  if(i>=0){
   const a=old[i];
   if(compact(a.text)!==k&&a.second===undefined){
    a.conflict=a.uncertain=true;a.second=l.text;a.fromZoom=true;primary.quality='low'
   }
  }else if(!seen.has(k)&&l.confidence>=(supplement?83:75)){
   if(supplement&&(!/[a-z]{3}|[\u3400-\u9fff]{2}|\d\s*(?:mg|g|mL|μg|mcg)/i.test(k)||k.length>100))continue;
   primary.lines.push({...l,uncertain:true,extra:true});primary.quality='low';seen.add(k)
  }
 }
}
async function readDeep(src,options){
 const {signal,onProgress}=options;
 if(!options.enhance)return readPack(src,options);
 const dual=options.lang==='chi_sim';
 let primary,view;
 try{
  const read=(c,longSide,start,end)=>ChineseOCR.read(c,{...options,longSide,onProgress:n=>onProgress(start+n*(end-start))});
  if(dual){
   primary=await read(src,960,0,.35);
   if(!primary.lines.length)primary=null;
  }
  const second=await ChineseOCR.read(src,{...options,longSide:1024,second14:true,onProgress:n=>onProgress((dual?.35:0)+n*(dual?.41:.76))});
  if(!primary)primary=second;
  else mergeReading(primary,second,false);
  // Only use a third detection for a narrow tonal range. English normally
  // uses one pass. Retry sparse English results at a different scale.
  view=recoveryView(src);
  if(view||(!dual&&primary.lines.length<=16)){
   const extra=await read(view||src,896,.76,1);
   mergeReading(primary,extra,true)
  }
 }catch(e){if(signal.aborted)throw e}
 finally{if(view)view.width=view.height=1}
 if(primary?.lines.length){
  for(const l of primary.lines)l.engine=(l.engine||'OCR')+' · Multi';
  onProgress(1);return primary;
 }
 return readPack(src,options)
}

// Two independent offline readers. Preserve raw strings when comparing.
globalThis.ME09=(()=>{
function choose(rows, limit = 3) {
  const n = Math.max(0, limit | 0);
  if (!Array.isArray(rows) || !n) return [];
  let bottom = 1;
  for (const r of rows) bottom = Math.max(bottom, +r?.bbox?.y1 || 0);
  const fold = s => String(s ?? "").replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/．/g, ".");
  const unit = /(\d+(?:[.,]\d+)?)[ \t]*(mg|kg|mcg|µg|μg|ug|ml|iu|mm|cm|oz|毫克|微克|毫升|片|粒|袋|支|%|％|克|升|g|l)(?![a-z])/i;
  const neg = /(^|[^a-z])(no|not|non|without|none|never|free)(?![a-z])|不含|没有|请勿|禁用|禁止|阴性|(^|[^\d])[-−－]\d|无/i;
  const keyOf = s => s.trim().replace(/ +/g," ");
  const bar = s => {
    const t = s.replace(/[\s\-−－]/g, "");
    const d = (t.match(/\d/g) || []).length;
    return t.length >= 10 && d >= 10 && d / t.length >= 0.85 && !unit.test(s);
  };
  const pool = new Map();
  rows.forEach((r, i) => {
    if(!r?.bbox || !r.text || r.conflict || r.second!==undefined) return;
    const text = fold(r?.text).trim();
    const key = keyOf(r.text);
    if (!key || text.length<2 || bar(text)) return;
    const b = r?.bbox || {};
    const y0 = +b.y0 || 0, x0 = +b.x0 || 0, h = Math.max(0, (+b.y1 || 0) - y0);
    const hasU = unit.test(text), hasN = neg.test(text);
    const title = (i===0||y0 <= bottom * 0.35) && text.length >= 2 && text.length <= 36 && /[A-Za-z\u4e00-\u9fff]/.test(text) && !hasU;
    const score = (hasU ? 300 : 0) + (hasN ? 240 : 0) + (r?.uncertain ? 90 : 0) + (100 - Math.min(100, Math.max(0, +r?.confidence || 0))) * 0.5;
    const cur = pool.get(key);
    if (!cur || score > cur.score || (score === cur.score && i < cur.i)) pool.set(key, { i, score, title, y0, x0, h });
  });
  const list = [...pool.values()].sort((a, b) => b.score - a.score || a.y0 - b.y0 || a.x0 - b.x0 || a.i - b.i);
  const title = list.filter(t => t.title).sort((a, b) => (b.i===0)-(a.i===0)||b.h - a.h || a.y0 - b.y0 || a.x0 - b.x0 || a.i - b.i)[0];
  const chosen = new Set(title ? [title.i] : []);
  for (const t of list) {
    if (chosen.size >= n) break;
    chosen.add(t.i);
  }
  return list.filter(t => chosen.has(t.i)).map(t => t.i);
}

function equalText(a, b) {
  const canon = (s) => {
    if (typeof s !== "string" || /[\u0000-\u001F\u007F-\u009F\u00AD\u061C\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/.test(s)) {
      throw new TypeError("rejected");
    }
    const t = s
      .replace(/(?<=\p{Script=Han}) +(?=\p{Script=Han})/gu, "")
      .replace(/ {2,}/g, " ")
      .trim();
    if (!t) throw new TypeError("rejected");
    return t;
  };
  return canon(a) === canon(b);
}

 function compare(a,b){
  try{return equalText(a,b)?'same':'different'}catch{return 'unreadable'}
 }
 function attach(row,b){
  row.second=b;
  row.pair09=compare(row.text,b);
  row.conflict=row.pair09==='different';
  if(row.pair09!=='same')row.uncertain=true;
  delete row.checked08;
 }
 return {choose,compare,attach};
})();
function fallback18(lines){
 return lines.some((l,i)=>l.det14&&(
   /(?:Cream|Tablets?|Lotion|Gel|Capsules?|Solution|Ointment|Syrup|Injection)[A-Z]{2,}/.test(l.text)||
   i<2&&l.confidence<90&&/\d\s*(?:m|mc|μ|µ)\s*$/iu.test(l.text)||
   i===0&&l.confidence<75&&/[a-z]{5}/i.test(l.text)
 ))
}
async function readHandheld(src,options){
 const {signal}=options;
 if(!options.enhance)return readPack(src,options);
 try{
  // Keep full detection for small labels and high curvature. A fast preview
  // can lose the second half of a bent line, so refit it at the full scale.
  const quick=options.lang==='eng'&&Math.max(src.width,src.height)>=900;
  const scanScale=(longSide,start,stop,second14=false)=>ChineseOCR.read(src,{...options,second14,longSide,onProgress:n=>options.onProgress(start+n*(stop-start))});
  const english=options.lang==='eng', longest=Math.max(src.width,src.height);
  const side=english?(longest>=2048?960:800):options.lang==='chi_sim'?960:1280;
  let out=await scanScale(side,0,english?.69:.75,english);
  // Adjacent type from the back panel can run into the final form.
  // Re-detect from original pixels, without truncating a word in place.
  if(english&&fallback18(out.lines)){
   // Detection only. Never complete a unit, copy a quantity or patch a letter.
   // A conflicting OCR result stays on screen as disputed evidence.
   try{
    // On low-resolution Latin photos, re-detect weak headings at a new
    // scale without downloading a second detector. Keep full unit checks.
    const light22=longest<900&&!out.lines.some(l=>/\d\s*(?:m|g|[µμ]|[il1]u)/i.test(l.text));
    const wide=await scanScale(light22?960:side,.69,.73,light22);
    if(wide.lines.length){
     const prefer=wide.lines.slice(0,3).some(t=>t.confidence>=88&&/[A-Za-z]{4}/.test(t.text));
     if(prefer){
      const first=out;
      mergeReading(wide,first,true);out=wide;
      // A split detector box may not have a one-to-one counterpart.
      // Retain weak source evidence; never turn the alternate into clearance.
      for(const l of first.lines.slice(0,2)){
       if(l.confidence>=90||out.lines.some(q=>q.text===l.text||q.second===l.text))continue;
       out.lines.push({...l,extra:true,uncertain:true,conflict:true})
      }
      for(const l of out.lines)l.uncertain=true;
      out.quality='low'
     }
     else mergeReading(out,wide,true);
    }
   }catch(error){if(signal.aborted)throw error}
  }
  if(english){
   const tilted=out.lines.filter(l=>Math.abs(Math.sin(l.strip?.r.theta||0))>.20).length;
   const sideways=out.lines.filter(l=>Math.abs(Math.sin(l.strip?.r.theta||0))>.86).length>=.6*out.lines.length;
   const clear=out.lines.filter(l=>l.confidence>=90&&/[A-Za-z]{3}/.test(l.text)).length;
   const thin=out.lines.some(l=>/^(?:mg|mcg|[μµ]g|mL)$/i.test(l.text)||/\d\s*m\s+[a-z]|[,;]\d{2,4}\s*mg\b/i.test(l.text));
   const glued=sideways&&out.lines.some(l=>/\d\s*(?:gm|mg|mL|g)[A-Z][a-z]{2,}/.test(l.text));
   // Loss of the I in IU is consequential. Re-detect the source, never
   // replace U with IU and never choose a value from a strength dictionary.
   const unitRisk13=out.lines.some(l=>/\d\s*(?:[1lI|]\s+U|[1l|]U|U)(?![A-Za-z])/i.test(l.text));
   const tiltedTitle13=out.lines.slice(0,2).some(l=>l.strip?.r.orient12&&Math.abs(Math.sin(l.strip.r.theta))>.2&&l.confidence<94&&/^[a-z]{4,}$/i.test(l.text));
   if(tiltedTitle13||unitRisk13||out.lines.length<3||glued||(!(clear>=2&&(clear>=3&&sideways||clear>=out.lines.length*.50))&&tilted>=Math.max(3,out.lines.length*.35))||thin&&side<960&&out.lines.length<22){
    // Preserve the large original pass for sideways labels with
    // strengths. A v6 box may absorb a unit into an adjacent name.
    const risk=unitRisk13||thin||sideways&&out.lines.some(l=>/\d/.test(l.text));
    // A retry failure is not evidence against a previous disagreement.
    const redo=await scanScale(quick&&thin&&side<960?960:risk?1280:768,.69,.86,!risk&&longest<900).catch(err=>{
     if(signal.aborted||err?.name==='AbortError')throw err;
     out.quality='low';for(const row of out.lines)row.uncertain=true;
     return {lines:[]}
    });
    if(redo.lines.length){
      if(out.lines.some(x=>x.conflict||x.second!==undefined||x.extra)){
       // A third observation cannot erase the first disagreement.
       mergeReading(out,redo,true)
      }else if(risk){
        if(redo.lines.every(l=>l.bbox)&&out.lines.every(l=>l.bbox))mergeReading(redo,out,true);
        out=redo
      }
      else if(redo.lines.filter(l=>l.confidence>=88&&/[A-Za-z]{3}/.test(l.text)).length>clear){
        mergeReading(redo,out,true);out=redo
      }else mergeReading(out,redo,true)
    }
   }
  }
  if(!english){
   const clear=out.lines.slice(0,6).some(l=>l.confidence>=92&&/^[\u3400-\u9fffA-Za-z0-9]{2,17}(丸|片|散|颗粒|胶囊|膏|液|剂|糖浆|酊|油|栓|粉|露|贴|茶|霜|酒|膜|锭|合剂|口服液|滴丸)$/.test(l.text)&&!/本品|成分|包装|每|用法|禁止|药业|说明|公司|规格/.test(l.text));
   if(!clear){
    try{
     const check=await scanScale(960,.75,.86,true);
     if(!out.lines.length)out=check;else mergeReading(out,check,true)
    }catch(e){if(signal.aborted)throw e}
   }
  }
  if(out.lines.length){
   const steady=english&&out.lines.filter(l=>l.confidence>=88&&/[A-Za-z]{3}/.test(l.text)).length>=2;
   const review12={};
   const view=recoveryView(src,steady?100:177,review12);
   // Medium contrast with a confident page can skip a duplicate full sweep.
   // Never release a translation based on that one view without review.
   if(review12.single){
    out.quality='low';
    for(const l of out.lines){l.uncertain=true;l.single12=true}
   }
   const split=out.lines.some(l=>/^(?:m?g|mcg|[µμ]g|mL|毫升|克|毫克|微克)$/iu.test(l.text));
   if(view||split){
    // An isolated unit might belong to a different column. Detect at a
    // different scale, never concatenate adjacent numbers and units.
    try{mergeReading(out,await ChineseOCR.read(view||src,{...options,onProgress:n=>options.onProgress(.86+.14*n),longSide:896,reference12:true}),true)}
    catch(e){if(signal.aborted)throw e}
    finally{if(view)view.width=view.height=1}
   }
   if(options.lang!=='eng'){
    try{await edge19(src,out,signal)}catch(e){if(signal.aborted)throw e}
    try{await ME10.inspect(out.lines,src,signal)}catch(e){if(signal.aborted)throw e}
    try{await verifyGlyph17(src,out.lines,signal)}catch(e){if(signal.aborted)throw e}
    if(out.lines.some(l=>l.hint10))out.quality='low'
   }
   if(options.lang!=='chi_sim'){
    try{await measure191(src,out,signal)}catch(e){if(signal.aborted)throw e}
    try{await confirmLayout19(src,out.lines,signal)}catch(e){if(signal.aborted)throw e}
    try{await confirm20(src,out.lines,signal);await margin21(src,out.lines,signal);await corroborate22(src,out.lines,signal)}catch(e){if(signal.aborted)throw e}
    try{await recoverArc11(src,out,signal,options.lang)}catch(e){if(signal.aborted)throw e}
   }
   for(const l of out.lines)l.engine=(l.engine||'OCR')+' · Photo';
   options.onProgress(1);return out
  }
 }catch(e){if(signal.aborted)throw e}
 return readDeep(src,options)
}
// Reproject from original pixels. Tesseract expects a single horizontal strip,
// even if the carton was lying on its side. Keep PP and Tesseract independent.
function crossCrop(line){
 if(!line.strip)return cut(photo,line.bbox,rereadPadding(line,readerLang));
 const strip=ChineseOCR.strip(photo,line.strip);
 const g=strip.getContext('2d'),w=strip.width,h=strip.height;
 const im=g.getImageData(0,0,w,h),d=im.data;
 let dark=0,total=0;
 for(let i=0;i<w*h;i+=3){
  const y=i/w|0;if(y>5&&y<h-6)continue;
  total++;if(d[4*i]*.299+d[4*i+1]*.587+d[4*i+2]*.114<123)dark++
 }
 if(dark>total*.61){
  for(let i=0;i<d.length;i+=4)for(let j=i;j<i+3;j++)d[j]=255-d[j];
  g.putImageData(im,0,0)
 }
 return strip;
}
function crossPanel(bar){
 if(useVision||!lines[0]?.engine?.startsWith('PP-OCRv'))return;
 const rows=lines,ids=ME09.choose(rows,3),seen=rows.filter(l=>l.pair09);
 if(!ids.length&&!seen.length)return;
 const el=document.createElement('section');el.className='cross09';
 const info=document.createElement('div'),caption=document.createElement('strong'),hint=document.createElement('small');
 caption.textContent=t('双模型核对','Two-model check');
 hint.textContent=lines[0].engine.split(' · ')[0]+' + Tesseract · '+t('仅在本机处理','On device');
 info.append(caption,hint);el.append(info);
 const b=document.createElement('button');b.type='button';b.id='cross09';
 b.dataset.state=seen.length?'done':'ready';
 b.textContent=ids.length?t('核对'+(seen.length?'另':'')+ids.length+' 行','Check '+ids.length+(seen.length?' more':' line'+(ids.length>1?'s':''))):t('已核对','Checked');
 b.disabled=!ids.length;el.append(b);
 const jump=i=>{filter=false;selection=i;render();$('focus').scrollIntoView({block:'center'})};
 const stats=document.createElement('div');stats.className='stats09';
 for(const [state,label] of [['different',t('有分歧','Differ')],['unreadable',t('未读清','Unclear')],['same',t('文字一致','Match')]]){
  const list=rows.map((l,i)=>l.pair09===state?i:-1).filter(i=>i>=0);
  if(!list.length)continue;
  const chip=document.createElement('button');chip.textContent=label+' · '+list.length;chip.className=state;
  chip.onclick=()=>jump(list[(list.indexOf(selection)+1)%list.length]);stats.append(chip)
 }
 if(seen.length){
  el.append(stats);const note=document.createElement('small');
  note.textContent=t('点上方结果逐行查看。一致也请核对原图。','Tap a result to inspect each line. Always check the image.');el.append(note)
 }
 bar.after(el);
 b.onclick=async()=>{
  if(!ids.length||rows!==lines||dialog.open)return;
  stopLine();lineTask=new AbortController();const task=lineTask,{signal}=task;
  popup(t('正在核对选中行','Checking selected lines'),'<p>'+t('优先比较数字、否定词和标题。关闭即可取消。','Prioritising numbers, negatives and headings. Close to cancel.')+'</p><progress max="1" id="progress09" aria-label="Tesseract"></progress>');
  const epoch=rev,progress=$('progress09'),cancel=()=>{if(!dialog.open)task.abort()};
  dialog.addEventListener('close',cancel);
  const active=()=>!signal.aborted&&dialog.open&&rev===epoch&&lines===rows&&progress.isConnected&&b.isConnected;
  const slices=[];
  try{
   for(const i of ids)slices.push(crossCrop(rows[i]));
   const data=await readLabel(slices,{lang:readerLang,layout:'single',enhance,signal,timeoutMs:28000,onProgress:x=>{if(active())progress.value=x}});
   if(!active())return;
   const evidence=data.map(r=>r.lines.length===1?r.lines[0].text:null);
   ids.forEach((i,j)=>ME09.attach(rows[i],evidence[j]));
   dialog.close();jump(ids.find(i=>rows[i].conflict)??ids.find(i=>rows[i].pair09==='unreadable')??ids[0])
  }catch{
   if(active())popup(t('核对未完成','Check interrupted'),'<p>'+t('已保留首读结果，请重试。','The original readings are intact. Try again.')+'</p>')
  }finally{
   dialog.removeEventListener('close',cancel);
   if(lineTask===task)lineTask=null;
   for(const c of slices)c.width=c.height=1
  }
 }
}

// One mismatching glyph is only a reason to re-examine the photograph.
// Keep original, re-reads and manual comparison state in separate fields.
globalThis.ME10=(()=>{
 const names=new Set(["三九胃泰胶囊", "三九胃泰颗粒", "丙酸氯倍他索乳膏", "乳结泰胶囊", "云南白药", "伤湿止痛膏", "保济丸", "克拉霉素片", "克霉唑阴道乳膏", "八子补肾胶囊", "关节止痛膏", "养正消积胶囊", "养胃舒颗粒", "冰连清咽喷雾剂", "单硝酸异山梨酯片", "卡托普利片", "厄贝沙坦分散片", "厄贝沙坦片", "参松养心胶囊", "参灵蓝胶囊", "咽炎片", "塞来昔布胶囊", "复方感冒灵颗粒", "复方板蓝根颗粒", "复方片仔癀痔疮软膏", "复方片仔癀软膏", "复方酮康唑凝胶", "复方醋酸地塞米松乳膏", "夏荔芪胶囊", "外感风寒颗粒", "妇血安片", "孟鲁司特钠咀嚼片", "安宫牛黄丸", "富马酸卢帕他定片", "对乙酰氨基酚口服溶液", "小儿咳喘灵口服液", "小儿咳喘灵颗粒", "小儿咽扁颗粒", "小儿感冒宁颗粒", "小儿感冒颗粒", "小儿止咳糖浆", "小儿氨酚黄那敏颗粒", "小儿清热止咳口服液", "小柴胡颗粒", "尪痹胶囊", "布洛芬混悬液", "强力枇杷露", "感冒清热颗粒", "感冒灵胶囊", "感冒灵颗粒", "戊酸雌二醇片", "抗病毒口服液", "曲咪新乳膏", "曲安奈德益康唑乳膏", "来曲唑片", "板蓝根颗粒", "枣椹安神口服液", "枸地氯雷他定片", "格列吡嗪片", "格列喹酮片", "格列齐特片(Ⅱ)", "正天丸", "气滞胃痛颗粒", "氢溴酸右美沙芬片", "氨氯地平贝那普利片（I）", "氨氯地平贝那普利胶囊", "氨溴特罗口服溶液", "氯雷他定片", "津力达颗粒", "清瘟解毒片", "温胃舒颗粒", "热炎宁颗粒", "片仔癀", "片仔癀胶囊", "琥乙红霉素片", "益肾养心安神片", "盐酸二甲双胍片", "盐酸左氧氟沙星片", "盐酸氨溴索口服溶液", "盐酸氨溴索注射液", "盐酸特比萘芬乳膏", "盐酸特比萘芬喷雾剂", "盐酸环丙沙星片", "盐酸西替利嗪片", "石杉碱甲片", "硝酸咪康唑乳膏", "硫酸氨基葡萄糖胶囊", "磷酸奥司他韦胶囊", "精制狗皮膏", "精氨酸布洛芬颗粒", "糠酸莫米松凝胶", "维生素B6软膏", "维生素E软胶囊", "罗红霉素片", "芪苈强心胶囊", "芪防鼻通片", "苯磺酸氨氯地平片", "草酸艾司西酞普兰片", "葡萄糖酸锌口服溶液", "虚寒胃痛颗粒", "补脾益肠丸", "表虚感冒颗粒", "解郁除烦胶囊", "连花清咳片", "连花清瘟胶囊", "连花清瘟颗粒", "通心络胶囊", "通络明目胶囊", "通脉颗粒", "酒石酸美托洛尔片", "酮康他索乳膏", "金防感冒颗粒", "银黄颗粒", "阿奇霉素片", "阿昔洛韦分散片", "阿普唑仑片", "阿莫西林胶囊", "阿那曲唑片", "雷公藤片", "骨通贴膏", "鸦胆子油软胶囊", "麝香壮骨膏", "新癀片"]);
 function mismatch(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return -1;
  var n = a.length;
  if (n !== b.length || n < 3 || n > 14) return -1;
  var diff = -1;
  for (var i = 0; i < n; i++) {
    var x = a.charCodeAt(i);
    var y = b.charCodeAt(i);
    var xh = (x >= 0x3400 && x <= 0x4DBF) || (x >= 0x4E00 && x <= 0x9FFF) || (x >= 0xF900 && x <= 0xFAFF);
    var yh = (y >= 0x3400 && y <= 0x4DBF) || (y >= 0x4E00 && y <= 0x9FFF) || (y >= 0xF900 && y <= 0xFAFF);
    if (!xh || !yh) return -1;
    if (x !== y) {
      if (diff !== -1) return -1;
      diff = i;
    }
  }
  return diff;
}
 const ambiguous=/[零一二两三四五六七八九十百千万亿不无非禁勿否克毫微升粒袋支片剂针丸胶囊膏粉液酊散糖浆缓控释咀嚼肠溶泡腾注射滴眼耳鼻酸盐钠钾钙锌铁镁复方儿童]/;
 const observed=new Set(['鹼碱','廣癀','广癀','痛癀','潢癀','劳苈','框尪','深保','方云','爆糠']);
 function lookup(text,dict=names){
  if(typeof text!=='string'||!(/^[\u3400-\u4dbf\u4e00-\u9fff]{3,14}$/u.test(text))||dict.has(text))return null;
  let item=null;
  for(const name of dict){
   const i=mismatch(text,name);if(i<0)continue;
   if(item)return null;
   const key=text[i]+name[i];
   item={name,i,known:observed.has(key),protected:ambiguous.test(key)}
  }
  return item&&!item.protected?item:null
 }
 function assess(text,proof,confidence,dict=names){
  const x=lookup(text,dict);if(!x)return null;
  const reads=proof.filter(a=>a.confidence>=70&&a.text===x.name);
  if(proof.some(a=>a.text!==x.name&&dict.has(a.text)))return null;
  if(reads.length<2&&!x.known)return null;
  if(!reads.length&&(!Number.isFinite(confidence)||confidence>=94))return null;
  return {name:x.name,i:x.i,repeats:reads.length,source:reads.length?'image':'lexicon'}
 }
 async function inspect(rows,src,signal){
  const hold=[];
  for(const l of rows.slice(0,5)){
   if(!l.strip||l.conflict||l.extra||!lookup(l.text)||l.bbox.y1-l.bbox.y0<10||l.bbox.x1-l.bbox.x0<10)continue;
   if(hold.length>=2)break;
   const proof=await ChineseOCR.recheck(src,l.strip,signal);
   if(signal.aborted)throw new DOMException('Cancelled','AbortError');
   const hint=assess(l.text,proof,l.confidence);
   if(hint&&!rows.some(v=>v!==l&&v.text===hint.name)){
    hold.push([l,hint])
   }
  }
  if(new Set(hold.map(([,h])=>h.name)).size!==1)return;
  for(const [l,h]of hold){l.hint10=h;l.uncertain=true}
 }
 return {lookup,assess,inspect}
})();
// Re-read only the title, not an entire photograph. A disputed character
// must be visible in at least two alternate crops. Never rewrite raw OCR.
function variant17(text,proof){
 if(!/^[\u3400-\u9fff]{2,13}(?:片|丸|膏|颗粒|散|胶囊|滴眼液|糖浆|液|霜|贴|剂|喷雾|酊|露|软膏)$/.test(text)||headingRisk15(text)||/[不禁慎忌每含量方用药服请批效期年月日零一二三四五六七八九十百千万两半]/.test(text.replace(/^复方|口服/g,'')))return null;
 const forms=['強强','黃黄','寧宁','靈灵','膠胶','顆颗','劑剂','維维','腸肠','複复','潤润','養养','寶宝','風风','濕湿','熱热','頭头','雙双','瀉泻','氣气','參参','歸归','麥麦','壓压','臟脏','藥药','癬癣','廣广','鐵铁','鈣钙','蘭兰','復复','葉叶','紅红','銀银','壯壮','葉叶','龍龙'];
 const similar=['拔拨','己已巳','芩苓','乌鸟','斑班','戟载','广癀廣','梢稍','榆愉','苯笨','芍勺','柏拍'];
 const options=new Map();
 for(const r of proof){
  const y=r.text;
  if(!Number.isFinite(r.confidence)||r.confidence<93||!y||headingRisk15(y)||y===text||text.length!==y.length)continue;
  const i=[...text].findIndex((z,k)=>z!==y[k]);
  if(i<0||text.slice(i+1)!==y.slice(i+1))continue;
  if(/[壹贰叁肆伍陆柒捌玖拾佰仟零一二三四五六七八九十百千万两半否禁服勿不无未非克升片丸袋量剂粒胶囊酸盐钾钠镁铁钙氨胺锌]/.test(text[i]+y[i]))continue;
  const matches=a=>a.includes(text[i])&&a.includes(y[i]);
  if(!forms.some(matches)&&!similar.some(matches))continue;
  const item=options.get(y)||{name:y,i,source:'image',repeats:0,glyph17:true};
  item.repeats++;options.set(y,item)
 }
 const values=[...options.values()];
 return values.length===1&&values[0].repeats>=2?values[0]:null
}
async function verifyGlyph17(src,rows,signal){
 const l=rows.find((v,i)=>i<3&&!v.extra&&!v.hint10&&!v.conflict&&!v.multiple&&!v.evidence11&&v.second===undefined&&
   v.strip?.r?.hh>=30&&v.confidence>=70&&/^[\u3400-\u9fff]{3,15}$/.test(v.text)&&
   (/[強黃寧靈膠顆劑維腸複潤養寶風濕熱頭雙瀉氣參歸麥壓臟藥癬廣鐵鈣蘭復葉紅銀壯龍]/.test(v.text)||v.confidence<96&&/[拔拨己已巳芩苓末乌鸟参斑班戟载广癀梢稍榆愉苯笨芍勺柏拍]/.test(v.text)));
 if(!l||signal.aborted)return;
 const proof=await ChineseOCR.recheck(src,l.strip,signal,true);
 const hint=variant17(l.text,proof);
 if(hint&&!signal.aborted&&!rows.some(v=>v!==l&&v.text===hint.name)){l.hint10=hint;l.uncertain=true}
}
function drawHint10(el,row){
 const x=row.hint10;
 if(!x)return;
 const card=document.createElement('section');card.className='hint10';
 const add=(kind,words)=>{const a=document.createElement(kind);a.textContent=words;card.append(a);return a};
 const source=x.glyph17?t('不同裁切中有 '+x.repeats+' 次读到候选','Seen in '+x.repeats+' alternate crops'):x.source==='image'?t('原图局部复读','Crop re-read'):t('仅词表近似 · 图像未证实','Dictionary only · not seen on re-read');
 sampleLine17(card,row);
 add('small',t('药名有一字待核对','One character to verify')+' · '+source);
 for(const [label,word]of [[t('首读','First'),row.text],[t('候选','Possible'),x.name]]){
  const r=add('div',''),caption=document.createElement('span');caption.textContent=label;
  const mark=document.createElement('mark');mark.textContent=word[x.i];
  r.append(caption,word.slice(0,x.i),mark,word.slice(x.i+1))
 }
 add('p',t('请放大原图核对。候选不能确认药品身份。','Zoom in to compare. A suggestion does not establish identity.'));
 const group=add('footer','');
 const zoom=add('button',t('查看原图','Inspect image'));zoom.onclick=()=>$('zoom').click();
 const reject=add('button',t('排除此候选','Dismiss'));reject.onclick=()=>{row.dismiss10=true;render()};
 group.append(zoom,reject);
 if(row.dismiss10){
  card.replaceChildren();add('small',t('已排除候选 · 仍保留首读','Dismissed · first reading retained'));
  const undo=add('button',t('重新对照','Compare again'));undo.onclick=()=>{row.dismiss10=false;render()}
 }
 el.before(card)
}
function summary10(bar){
 const ids=lines.map((l,i)=>l.hint10&&!l.dismiss10?i:-1).filter(i=>i>=0);
 if(!ids.length)return;
 const b=document.createElement('button');b.id='jump10';
 b.textContent=t('药名有一字待核对 · 查看原图','Check a name against the photo')+'  →';
 b.onclick=()=>{filter=false;selection=ids[(ids.indexOf(selection)+1)%ids.length];render();document.querySelector('.hint10')?.scrollIntoView({block:'center'})};
 bar.after(b);
}

/* Cylindrical reprojection. Only photo coordinates enter this transform. */
const MECurve11=(()=>{
 function column(t,theta,sag){
  const u=2*Math.max(0,Math.min(1,t))-1;
  if(!(theta>1e-4))return [(u+1)/2,0];
  const a=Math.min(1.5,theta);
  return [.5+.5*Math.sin(a*u)/Math.sin(a),sag*(Math.cos(a*u)-1)/(1-Math.cos(a))];
 }
 function warp(src,params,limit=1800){
  const {cx,cy,span,height,bow,tilt,angle}=params;
  if(![cx,cy,span,height,bow,tilt,angle].every(Number.isFinite)||span<8||height<5)throw Error('invalid view');
  const k=Math.min(1,limit/Math.max(span,height)),a=angle>1e-4?angle/Math.sin(angle):1;
  const W=Math.max(2,Math.round(span*a*k)),H=Math.max(2,Math.round(height*k));
  const c=make(W,H),g=c.getContext('2d',{willReadFrequently:true});
  g.fillStyle='#aaa';g.fillRect(0,0,W,H);
  // Work on a bounded source patch. Sampling the full image for every column
  // is expensive for high resolution photos on mobile Safari.
  const margin=Math.abs(bow)+Math.abs(tilt)/2+2;
  const sx=cx-span/2,sy=cy-height/2-margin;
  const w=Math.ceil(span*k)+2,h=Math.ceil((height+2*margin)*k)+2;
  const temp=make(w,h),ctx=temp.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#aaa';ctx.fillRect(0,0,w,h);
  ctx.imageSmoothingQuality='high';ctx.drawImage(src,1-sx*k,1-sy*k,src.width*k,src.height*k);
  const data=ctx.getImageData(0,0,w,h).data,im=g.createImageData(W,H),dst=im.data;
  for(let x=0;x<W;x++){
   const [px,delta]=column((x+.5)/W,angle,bow),u=.5+px*span*k,v=1+(margin+delta+(px-.5)*tilt)*k;
   const left=Math.floor(u),top=Math.floor(v),fx=u-left,fy=v-top;
   if(left<0||left+1>=w||top<0||top+H>=h)throw Error('view overflow');
   for(let y=0,i=(top*w+left)*4,j=4*x;y<H;y++,i+=4*w,j+=4*W){
    for(let z=0;z<3;z++){
     const b=i+z,d=b+w*4;
     dst[j+z]=(1-fy)*((1-fx)*data[b]+fx*data[b+4])+fy*((1-fx)*data[d]+fx*data[d+4])
    }
    dst[j+3]=255
   }
  }
  g.putImageData(im,0,0);temp.width=temp.height=1;return c
 }
 // Estimate a shared arc from opposing text slopes. This selects an image
 // patch only. A line always needs its own full pixel recognition.
 function arcs(lines){
  const parts=lines.filter(l=>l.strip&&!l.extra&&!l.conflict&&l.confidence>=78&&/^[a-z]{4,24}$/i.test(l.text));
  const found=[];
  for(const left of parts)for(const right of parts){
   const {kx,ky,r:a}=left.strip,{r:b}=right.strip;
   if(a===b||kx!==right.strip.kx||ky!==right.strip.ky||a.x>=b.x)continue;
   const dx=b.x-a.x,dy=b.y-a.y,h=(a.hh+b.hh)/2;
   const gap=dx-(a.ww*Math.cos(a.theta)+b.ww*Math.cos(b.theta))/2;
   if(gap<-.65*h||gap>.42*h||Math.min(a.hh,b.hh)<.67*Math.max(a.hh,b.hh)||dx<2*h)continue;
   const m=Math.tan(a.theta),n=Math.tan(b.theta);
   if(Math.abs(a.theta)>.62||Math.abs(b.theta)>.62||Math.abs(m-n)<.16||m*n>0||Math.abs(dy-(m+n)*dx/2)>.34*h)continue;
   const span=dx+(a.ww+b.ww)*.5,tilt=dy/dx*span;
   const bow=(m-n)*span*span/(8*dx);
   if(Math.abs(bow)>.24*span||span>19*h)continue;
   const cx=(a.x+b.x)/2,cy=(a.y+b.y)/2+(m-n)*dx/8;
   if(Math.abs(a.ww-b.ww)>.55*dx)continue;
   found.push({left,right,cx:cx/kx,cy:cy/ky,span:span/kx,height:h/ky,bow:bow/ky,tilt:tilt/ky,angle:1.04})
  }
  return found.filter(f=>!found.some(t=>t!==f&&(t.left===f.left||t.right===f.right))).slice(0,2)
 }
 function confirm(l,r,a,b){
  if(!l||!r||!a||!b||a.text!==b.text||![a,b].every(i=>Number.isFinite(i.confidence)&&i.confidence>=92&&i.confidence<=100))return false;
  if(!/^[A-Za-z]{4,24} [A-Za-z]{4,24}$/.test(a.text))return false;
  const parts=a.text.split(' ');
  return parts[0]===l.text&&parts[1]===r.text&&![l.text,r.text].some(word=>/^(?:none|only|except|unless|keep|after|before|doses|once|twice|limit|when|with|without|avoid|keep|stop|only|take|never|must|from|over|under|days|time|dose|daily|hours|each|every|except|should|once|twice)$/i.test(word))&&!l.conflict&&!r.conflict&&!l.extra&&!r.extra
 }
 return {column,warp,arcs,confirm};
})();

// The two input lines remain intact. A new line is never made from fragments:
// require two independent rasterizations and two fresh identical decodes.
async function recoverArc11(src,out,signal,lang){
 const seen=new Set(out.lines.map(l=>l.text));
 for(const arc of MECurve11.arcs(out.lines)){
  const {left,right,...shape}=arc;
  const attempts=[];
  for(const [bend,scale] of [[.94,.85],[1.12,1]]){
   if(signal.aborted)throw new DOMException('cancelled','AbortError');
   const canvas=MECurve11.warp(src,{...shape,bow:shape.bow*bend,height:shape.height*scale});
   try{attempts.push(await ChineseOCR.flat11(canvas,signal,lang==='eng'?'tiny':'small'))}finally{canvas.width=canvas.height=1}
  }
  const [a,b]=attempts;
  if(!MECurve11.confirm(left,right,a,b)||seen.has(a.text))continue;
  const pad=Math.ceil(shape.height*.12);
  const bbox={x0:Math.max(0,Math.floor(shape.cx-shape.span/2)-pad),x1:Math.min(src.width,Math.ceil(shape.cx+shape.span/2)+pad),
   y0:Math.max(0,Math.floor(shape.cy-shape.height/2-Math.max(0,shape.bow*1.12)-Math.abs(shape.tilt)/2)-pad),
   y1:Math.min(src.height,Math.ceil(shape.cy+shape.height/2-Math.min(0,shape.bow*1.12)+Math.abs(shape.tilt)/2)+pad)};
  out.lines.push({text:a.text,confidence:Math.min(a.confidence,b.confidence),words:[],bbox,uncertain:true,extra:true,evidence11:{shape,passes:2}});
  seen.add(a.text);out.quality='low'
 }
}

function bottleControls11(){
 const source=photo,trigger=document.createElement('button');
 trigger.type='button';trigger.id='bottle11';
 trigger.textContent=t('展开弧形瓶标','Flatten a bottle label');
 trigger.disabled=Math.min(source.width,source.height)<60;
 $('tip').before(trigger);
 trigger.onclick=()=>{
  const defs=[
   ['span',t('瓶身宽度','Bottle width'),18,100,66],
   ['cx',t('左右位置','Horizontal'),0,100,50],
   ['cy',t('上下位置','Vertical'),5,95,56],
   ['height',t('取景高度','Height'),10,100,56],
   ['bow',t('文字弯曲','Bow'),-22,22,8],
   ['tilt',t('文字倾斜','Tilt'),-30,30,0]
  ];
  const fields=defs.map(([key,label,min,max,value])=>'<label>'+label+'<output id="value11'+key+'"></output><input type="range" min="'+min+'" max="'+max+'" value="'+value+'" id="adj11'+key+'"></label>').join('');
  popup(t('展开弧形瓶标','Flatten a bottle label'),
   '<div id="lens11"><p>'+t('将瓶身两侧对齐框线，再调整弯曲，让同一行文字尽量水平。','Fit the sides of the bottle, then level one line of text.')+'</p>'+
   '<div class="compare11"><figure><div id="map11"></div><figcaption>'+t('原图取景','Source')+'</figcaption></figure><figure><div id="preview11"></div><figcaption>'+t('展开预览','Preview')+'</figcaption></figure></div>'+
   '<div class="ranges11">'+fields+'</div><small>'+t('只看正面可见文字。反光或被遮挡时，转动瓶身再拍。','Only visible text is readable. Rotate and retake if obscured.')+'</small></div>',
   btn('apply11',t('使用展开图','Use flattened view'),'primary full'));
  const mini=make(Math.min(600,source.width),Math.min(600,source.height));let id=0;
  const k=Math.min(600/source.width,500/source.height,1);
  mini.width=Math.round(source.width*k);mini.height=Math.round(source.height*k);
  $('map11').append(mini);
  const ctx=mini.getContext('2d');
  const value=key=>+$('adj11'+key).value/100;
  function settings(){
   const span=value('span')*source.width;
   const cx=Math.max(span/2,Math.min(source.width-span/2,value('cx')*source.width));
   return {cx,cy:value('cy')*source.height,span,height:value('height')*source.height,bow:value('bow')*span,tilt:value('tilt')*span,angle:1.18}
  }
  function draw(){
   if(!dialog.open||!$('preview11')||photo!==source)return;
   const r=settings();
   for(const [key]of defs)$('value11'+key).textContent=(key==='cx'?Math.round(100*r.cx/source.width):$('adj11'+key).value)+'%';
   ctx.drawImage(source,0,0,mini.width,mini.height);
   ctx.beginPath();
   for(const side of [-1,1])for(let i=0;i<=50;i++){
    const [x,dy]=MECurve11.column(side<0?i/50:1-i/50,r.angle,r.bow);
    ctx.lineTo(k*(r.cx+(x-.5)*r.span),k*(r.cy+dy+(x-.5)*r.tilt+side*r.height/2))
   }
   ctx.closePath();ctx.lineWidth=8;ctx.strokeStyle='#073f38';ctx.stroke();ctx.lineWidth=4;ctx.strokeStyle='#abffbf';ctx.stroke();
   const view=MECurve11.warp(source,r,560);$('preview11').replaceChildren(view)
  }
  const stop=()=>cancelAnimationFrame(id);
  $('lens11').oninput=()=>{stop();id=requestAnimationFrame(draw)};
  dialog.addEventListener('close',stop,{once:true});draw();
  $('apply11').onclick=()=>{
   if(!dialog.open||source!==photo)return;
   const view=MECurve11.warp(source,settings());stop();dialog.close();
   photo=view;photo.dataset.flattened='1';box=null;ink=false;fromRegion=false;layout='pack';enhance=true;phoneShot=true;lines=[];render();
   $('bottle11').focus()
  }
 };
 if(photo.dataset.flattened){
  trigger.textContent=t('已展开 · 还原后可重新调整','Flattened · Reset to adjust');trigger.disabled=true;
  const badge=document.createElement('p');badge.className='badge11';badge.textContent=t('正在查看展开图。请用「还原」对照原图。','Flattened view. Use Reset to see the original.');trigger.after(badge);
  const reset=document.createElement('button');reset.type='button';reset.id='back11';reset.textContent=t('还原原图','Restore original');reset.onclick=()=>$('restore').click();badge.after(reset)
 }
}
function showArc11(l,ref){
 if(!l.evidence11)return;
 const box=document.createElement('div');box.className='arc11';
 const label=document.createElement('strong');label.textContent=t('展开后复读两次 · 请核对原图','Two curved-line re-reads · verify the source');
 const r=l.evidence11.shape;box.append(label,MECurve11.warp(photo,{...r,bow:r.bow*.94,height:r.height*.85},900));
 ref.before(box)
}
function jumpArc11(bar){
 const ids=lines.flatMap((l,i)=>l.evidence11?[i]:[]);
 if(!ids.length)return;
 const b=document.createElement('button');b.id='jump11';b.type='button';
 b.textContent=t('查看曲面复读','Review bottle text')+' · '+ids.length+' →';
 b.onclick=()=>{filter=false;selection=ids[(ids.indexOf(selection)+1)%ids.length];render();$('focus')?.scrollIntoView({block:'center'})};bar.after(b)
}

// Suggestions for navigating two original regions. Never change the transcript.
function headingRisk15(value){
 const s=value.normalize('NFKC').trim();
 // A written count can be indistinguishable from a brand. Withhold the
 // heading instead of interpreting it, including hyphenated fractions.
 // An isolated salt or hydrate can be the middle of a longer name.
 // Retain it verbatim, without treating the fragment as the main title.
 if(/^(?:hcl|hbr|hci|hclo|[dl]-?[a-z]*tartrate|(?:mono|di|tri|tetra|penta|hexa|hepta|octa|nona|deca|bis|bi|hemi|sesqui|anhydrous)?(?:sodium|potassium|calcium|ammonium|magnesium|hydrochloride|hydrobromide|hydrogen|hydrate|hydrochlorid|chloride|sulfate|sulphate|sulfonate|sulphonate|tartrate|phosphate|fumarate|lactate|maleate|stearate|mesylate|mesilate|besilate|besylate|oxalate|succinate|carbonate|bicarbonate|bitartrate|nitrate|acetate|propionate|gluconate|citrate|valerate|bromide|fluoride|iodide|benzoate|tosylate|tosilate|malate|palmitate|salicylate|pamoate|dipropionate|aspartate|zinc|iron|sulphur|sulfur)|anhydrous|hydrate[ds]?|base|acid|salt|salts|(?:盐酸|硫酸|醋酸|乙酸|磷酸|枸橼酸|富马酸|马来酸|乳酸|碳酸|碳酸氢|葡萄糖酸|酒石酸|柠檬酸|氢溴酸|硝酸|氯化|溴化|甲磺酸|苯磺酸|琥珀酸)(?:盐|钠|钾|钙|铵|铁|镁|锌|氢钠|二钠|二钾)?|[一二三四五六七八九十半]?水合物|无水物)$/iu.test(s))return true;
 const counts=/^(?:hydrochloride|chloride|sodium|sulfate|sulphate|bromide|succinate|potassium|citrate|acetate|phosphate|carbonate|maleate|hydrate|calcium|magnesium|tartrate|nitrate|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|dozen|half|halves|quarters?|thirds?|double|triple|single|once|twice|thrice|first|second|third|fourth|every|nightly|hourly|weekly|monthly|morning|evening|hours?|days?|minutes?|times?|qd|od|bid|tid|qid|qod|prn|hs|stat|ac|pc|po|qhs|tab|tabs|cap|caps|kapseln|units?|iu|mcg|mg|ml|gm|usp|fda|bp|rx|otc|gmp)$/i;
 const warning=/^(?:not|avoid|never|non|no|always|overdose|overdosage|dosage|limit|exceed|mix|stir|rinse|seek|medical|assistance|urgent|professional|overdosing|emergency|swallow|chew|dissolve|inhale|spray|discontinue|store|warning|warning[s]?|alert|contact|call|read|wash|hand|headache|reliever|adult|kids|child|children|medicine|medicines|medication|inactive|active|poison|safety|caution|cautions|notify|death|toxicity|symptoms?|side|effects?|reactions?|diarrhea|allergic|allergy|signs?|skin|adverse|rash|itching|danger|ultrathin|dietary|choking|slow|action|drowsiness|fever|pregnant|consult|shake|apply|place|doctor|physician|pharmacist|nursing|feeding|take|keep|contents?|free|weight|under|relieves|diabetic|formula|severe|pain|relief|coated|sugar|strength|corrosive|flammable|fast|acting|release|inhalation|inject|internal|external|discard|bleeding|prevent|control|irritation|advice|reduce|ingredients?|original|brand|trade|avoidance|best|quality|expiry|expire[sd]?|lot|batch|maximum|minimum|dry|cool|away|seal|sealed|only|closed|open|light|moisture|room|temperature|see|instructions?|directions?|use)$/i;
 if(/^(?:family|value|alcohol|proven|clinically|printed|packaging|care|lasting|recommended|improved|look|lasting|maximum|twin|power|size|count|daily|trusted|instant|lasting|rapid|regular|odorless|enteric|softgel|softgels|delayed|prolonged|protection|gluten|fastest|generic|convenient|potent|maximum|uncoated|stomach|sinus|common|soothing|protective|dispersible|soluble|buffered)\b|强效|临床|验证|推荐|配方|封条|双瓶|持久|起效|破损|方便|家庭|增强|畅销|认证|功效|缓解|适宜|家庭|成人|无糖|保健|药厂|含片|含服|经口|肠溶衣|治愈|神效|止痛|药典|标志|长效|速效|加量|赠品|儿童/i.test(s))return true;
 if(s.split(/[^a-z]+/i).some(v=>counts.test(v)||warning.test(v)))return true;
 return /[\d零〇壹贰貳叁參肆伍陆陸柒捌玖拾佰仟萬億廿卅卌]|[一二三四五六七八九十百千万亿两半]{2,}|[一二三四五六七八九十百千万亿两半](?:个|年|份|月|周|日|时|季|至|次|倍|分|片|升|斤|桶|板|包|箱|袋|瓶|盒|克|粒|剂|丸)|否定|忘记|超量|过量|切记|抗菌药|非口服|疼痛|肠溶衣|添加|严禁|当心|不可|仅供|远离|失效|警告|保持|饭前|避免|伤害|吞服|开封|复查|提醒|每天|晚间|方式|包装|瓶装|包装盒|适量|禁用|务必|减轻|危害|危险|标签|本品|药师|医嘱|国产|异常|每次|饭后|说明|剂型|疗程|使用|保管|注意|配方|医用|储藏|以上|以下|超过|未满|接触|过敏|忌用/.test(s)
}
// Reproject each region to actual source pixels. A second pass can use
// an entirely different detector resolution or provide only a photo bbox.
function crosses15(rows,i,j){
 const rect=l=>{
  const {r,kx=1,ky=1}=l.strip||{};
  if(r&&kx>0&&ky>0&&Number.isFinite(r.x+r.y+r.ww+r.hh+r.theta)){
   const c=Math.cos(r.theta),s=Math.sin(r.theta);
   return {x:r.x/kx,y:r.y/ky,u:[r.ww*c/kx,r.ww*s/ky],v:[-r.hh*s/kx,r.hh*c/ky]}
  }
  const b=l.bbox;
  if(b&&Number.isFinite(b.x0+b.x1+b.y0+b.y1))return {x:(b.x0+b.x1)/2,y:(b.y0+b.y1)/2,u:[b.x1-b.x0,0],v:[0,b.y1-b.y0]};
 };
 const p=rect(rows[i]),q=rect(rows[j]);if(!p||!q)return true;
 const len=Math.hypot(...p.u);if(!len)return true;
 const c=p.u[0]/len,s=p.u[1]/len,axis=(r,a,b)=>[(r.x-p.x)*a+(r.y-p.y)*b,(Math.abs(r.u[0]*a+r.u[1]*b)+Math.abs(r.v[0]*a+r.v[1]*b))*.5];
 const side=Math.abs(axis(q,-s,c)[0])<.35*Math.hypot(...p.v);
 const project=r=>side?[...axis(r,c,s),...axis(r,-s,c)]:[...axis(r,-s,c),...axis(r,c,s)];
 const [end,depth,off,w]=project(q),bound=project(p)[3];
 if(!(end>0))return true;
 return rows.some((l,k)=>{
  if(k===i||k===j||!l.text?.trim())return false;
  const r=rect(l);if(!r)return true;
  const [v,d,u,e]=project(r);
  // For stacked forms, inspect the left neighbour on *each* row,
  // including the last. Compare in photo coordinates across OCR scales.
  if(!side&&Math.abs(v-end)<.8*depth&&u<off&&off-u<=w+e+.9*depth)return true;
  if(v<=.1*end||v>=.90*end)return false;
  return Math.abs(u-off*v/end)<Math.min(bound,w)*.9+e
 })
}
const denyShared17=/^(?:ophthalmic|otic|nasal|orodispersible|film-coated|enteric-coated|extended-release|delayed-release|effervescent|dispersible|soluble|danger|poison|breast|feeding|during|pregnancy|storage|conditions|seek|help|severe|allergies|bottle|size|open|here|medication|guide|check|seal|multi|symptom|safety|infant|baby|pregnant|alert|toxic|fatal|allergy|pharmacy|caution|lot|expiry|expired|exp|mfg|mfd|manufactured|manufacturing|batch|number|product|date|powerful|gentle|excellent|preservative|rapid|instant|antibacterial|easy|pure|safe|effective|natural|relieves|long|action|fresh|cooling|fast|sensitive|supplement|protect|adults?|infants?|pediatric|women|child|kids|caution|label|read|please|keep|away|night|day|avoid|cough|cold|topical|treatment|by|and|code|net|weight|normal|mild|sugar|warning|warnings?|ingredients?|directions?|dosage|antiseptic|coated|pediatric|antibiotic|liquid|paragraph|sodium|mg|ml|mcg|dose|sugar|extra|oral|daily|free|use|for|before|after|not|only|warning|never|avoid|stop|keep|each|contains?|take|apply|add|topical|film|coated|children|tablets?|medical|external|adult|store|anti|solution|active|maximum|fast|effective|relief|pain|original|new|plus|forte|strong|without|expiry|directed|drug|brand|no|non|shake|dry|eye|water|once|twice|every|discard|instructions?|strength|pack|and|with|from)\b|禁|含量|服用|注意|品名|厂|公司|药业|用法|警告|用量|儿童|规格|不得|忌|说明|专用|外用|每日|剂量|未成年|勿|请|不适|成人|孕妇|老人|生产|有效|批号|药物|包装|使用|贮藏|储存|过敏|警示|标签|名称|包装|过期|不宜|慎|避免|含有|警示|功能|主治|通用|厂家|处方|不良|疗效|适应|功效|登录|扫码|服药|日期|性状|批准|避光|吞咽|感冒药|含量|安全|存放|商品|未满/i;
const context14Shared17=/[不未禁勿忌慎莫岁请严防服遵医食嘱饭早晚次装量片粒日升支药店售预效离易潮假造国家发处病存封开糖纯品时用容量无婴幼孕妇龄症毫微零]|克$|克重|克装|少年|哺乳|提示|添加|接触|儿童|避免|过敏|每日|阴凉|天然|打开|批号|作用|安全|失效|含有|过期|包装|适合|年龄|老年|成人|^(?:两|半)|[一二三四五六七八九十百千万两半](?:瓶|袋|盒|单位|滴|毫|包|板|克|支|日|小时|丸|粒|次|片|喷)/;
const reject14Shared17=/^(?:for|with|use|take|keep|dose|daily|directions|warnings?|do|shake|this|please|each|swallow|avoid|every|store|adults|children|expiration|drug|label|inactive|allergy|see|chew|best|stop|discontinue|consult)\b|^(?:请|每|本品|按|取|用|含|服|吞|口服|功能|每日|一天|一次)|药品|禁止|不应|医生|医师|咨询|医嘱|剂量|超过|包装|疗程|每天|贮存|遵照|开水|温水|送服|保持|遮光|密封|标签|使用|食用|注意|规格|毫克|毫升|克数|成份|成分|生产|有效|说明|用量|慎用|限用|含有|贮藏|密闭|过敏|不良|保质|批号|日期|用途|禁用|服法|安全|药师|药店|主治|一日|每次|儿童|孕妇|期间|其他|适用于|剂型|放置|疗效|外用|厂商|防伪|包装|制造|专用|胶囊壳/i;
const family14Shared17=/^(?:鼻喷雾剂|鼻用喷雾剂|吸入气雾剂|吸入粉雾剂|滴眼用溶液|复合胶囊|软胶囊|缓释胶囊|肠溶胶囊|肠溶软胶囊|口崩片|泡腾片|薄膜衣片|缓释颗粒|肠溶颗粒|可溶颗粒|混悬颗粒|咀嚼片|滴丸|口服乳液|干混悬剂|口服混悬液|凝胶剂|滴鼻液|滴耳液|眼用凝胶|喷雾剂|栓剂|软膏剂|乳膏剂|搽剂|眼膏|滴剂|洗剂|滴眼剂|胶浆|口服凝胶|控释片|含漱液|滴鼻剂|口服散|混悬剂|口服乳剂|干混悬颗粒|缓释微丸|口腔崩解片|肠溶微丸胶囊|二联活菌颗粒|三联活菌胶囊)$/;
// Do not drop a preceding product component ending in a conjunction.
function continuation17(rows,index){
 const l=rows[index],p=l.strip?.r;
 if(!p)return true;
 return rows.some((r,j)=>{
  if(j===index||!/(?:\b[A-Za-z]{5,}\s+[A-Z]|[&＆+＋]|\band|\bwith|\bor|和|及|与)\s*$/i.test(r.text.trim()))return false;
  const q=r.strip?.r;
  if(!q)return true;
  const dx=p.x-q.x*(l.strip.kx||1)/(r.strip.kx||1),dy=p.y-q.y*(l.strip.ky||1)/(r.strip.ky||1);
  const u=dx*Math.cos(p.theta)+dy*Math.sin(p.theta),v=dy*Math.cos(p.theta)-dx*Math.sin(p.theta);
  return v>=-.4*p.hh&&v<=2.1*p.hh&&Math.abs(u)<(p.ww+q.ww)/2+.65*p.hh
 })
}
function notTitle17(v){
 return /^(?:opthalmic|ophth?almic|ophthalmological|ocular|ophtalmic|dermal|inhalation|intraocular|injectable|parenteral|otic|cutaneous|transdermal|buccal|vaginal|enteric|nasal|topical|gastrointestinal|sublingual|inhaled|sterile)$/i.test(v)||denyShared17.test(v)||reject14Shared17.test(v)||context14Shared17.test(v)||family14Shared17.test(v)||
 /(?:净重|净含|约重|阴凉|干燥|避光|密闭|放置|远离|收纳|收贮|盖紧|拆封|药监|销售|携带|可见|见盒|打开|吞咽|配料|避免|冷藏|重量|贮存|存放|亳克|容量|执行|储藏|注意|使用|警语|性状|出厂|条码|服用|口服|详见|包装|剂型|过期|疗程|说明书|有效|每盒|名称|瓶盖|饭后|盒内)|\b(?:ndc|mfg|mfd|rx|usp|bp|embossed|expiry|expir(?:y|ation)|expires?|barcode|packs?|weight|volume|containing|grams?|(?:kilo|milli|micro|nano)?(?:grams?|litres?|liters?)|pounds?|ounces?|doses?|units?|manufacturers?|women|baby|infants?|directed|preservatives?|prescribed|deaths?|disclaimer|product|poisonous|reserved|distributed|date|children|bottle|pregnancy|allergic|must|dangerous|fatal|toxic|severe|injury|pharmacist|doctor|information|instructions?|adverse|effects?|pregnant|toddler|out|discard|recommended|adults?|exceed|including|always|never)\b/i.test(v)
}


// A supplemental box can cover either end without crossing the gap.
// Compare photo coordinates and account for different detector resolutions.
function covered18(rows,indices){
 function rect(l){
  const s=l.strip,r=s?.r;
  if(r&&Number.isFinite(r.x+r.y+r.ww+r.hh+r.theta)){
   const ux=Math.abs(Math.cos(r.theta)),uy=Math.abs(Math.sin(r.theta));
   const w=(r.ww*ux+r.hh*uy)/2,h=(r.ww*uy+r.hh*ux)/2;
   return [(r.x-w)/(s.kx||1),(r.y-h)/(s.ky||1),(r.x+w)/(s.kx||1),(r.y+h)/(s.ky||1)]
  }
  const b=l.bbox;
  if(b&&Number.isFinite(b.x0+b.x1+b.y0+b.y1))return [b.x0,b.y0,b.x1,b.y1]
 }
 const target=indices.map(i=>rect(rows[i]));
 if(target.some(t=>!t))return true;
 return rows.some((l,k)=>{
  if(indices.includes(k)||!l.text.trim())return false;
  const r=rect(l);if(!r)return true;
  return target.some(t=>{
   const x=Math.min(t[2],r[2])-Math.max(t[0],r[0]),y=Math.min(t[3],r[3])-Math.max(t[1],r[1]);
   const area=q=>(q[2]-q[0])*(q[3]-q[1]);
   if(x<=0||y<=0)return false;
   return x*y>.34*Math.min(area(r),area(t))
  })
 })
}

function pairs13(rows){
 const title=/^(?:[A-Za-z][A-Za-z-]{2,23})(?: (?:Plus|Forte|Extra|Max|Junior|Rapid|Duo|Advance|Retard|Protect))?$/i;
 const form=/^(?:lozenges?|pastilles?|massage (?:gel|cream|spray)|eye (?:drops|wash|gel)|nasal (?:spray|drops|ointment|solution)|ophthalmic (?:ointment|solution|suspension|gel)|otic (?:drops|solution)|oral (?:powder|liquid|emulsion|granules)|(?:delayed[- ]release|extended[- ]release|film[- ]coated|dispersible|soluble|enteric[- ]coated|effervescent|orodispersible) tablets?|(?:extended[- ]release|delayed[- ]release|soft gelatin) capsules?|elixir|suppositor(?:y|ies)|oral rinse|starter pack|mouthwash(?: and gargle)?|chewable tablets?|mint|peppermint|lemon|strawberry|orange|cherry|drops|(?:cough )?syrup|suspension|cream|ointment|oral (?:gel|solution|suspension|drops)|gel|lotion|spray|tablets?|capsules?|solution|injection|(?:effervescent |oral )?(?:granules|powder)|MR|XR|SR|CR|ER|XL)$/i;
 const han=/^[\u3400-\u9fff]{3,14}$/,tail=/^(?:胶囊|片|颗粒|口服液|口服溶液|滴眼液|缓释片|肠溶片|分散片|糖浆|软膏|乳膏|混悬液|咀嚼片|注射液)$/;
 const deny=denyShared17;
 const family14=family14Shared17;
 const context14=context14Shared17;
 const reject14=reject14Shared17;
 const usable=l=>l.strip?.r&&!l.extra&&!l.conflict&&!l.multiple&&!l.hint10&&!l.evidence11&&!l.strip.r.span13&&l.second===undefined&&l.confidence>=89;
 const a=rows.map((l,i)=>({l,i,r:l.strip?.r,t:l.text.trim()})).filter(v=>usable(v.l));
 const edges=[];
 for(const x of a){
  const cn=han.test(x.t),p=x.r;
  if(continuation17(rows,x.i))continue;
  // A dosage form on its own is never a heading. Allow the three-row
  // path to assess its preceding line without a competing suffix pair.
  if(cn&&(/^(?:口腔崩解|干混悬|肠溶微丸)$/.test(x.t)||family14.test(x.t)))continue;
  if((cn&&context14.test(x.t))||deny.test(x.t)||(!cn&&!title.test(x.t))||form.test(x.t)||tail.test(x.t)||x.l.confidence<93||!(p.hh>=15&&p.ww>1.4*p.hh))continue;
  if(rows.some(l=>!l.extra&&l.strip?.r?.hh>p.hh*1.35&&l.strip.r.ww>p.ww*.86))continue;
  for(const y of a){
   if(x===y||headingRisk15(x.t)||reject14.test(x.t)||notTitle17(x.t))continue;
   const compound14=cn&&!tail.test(y.t)&&family14.test(y.t)&&!tail.test(x.t)&&!family14.test(x.t)&&x.t.length>=3&&x.l.confidence>=96&&y.l.confidence>=96;
   if(!(cn?tail:form).test(y.t)&&!compound14)continue;
   if(/^(?:鼻喷雾剂|鼻用喷雾剂|吸入气雾剂|吸入粉雾剂|滴眼用溶液)$/.test(y.t)&&(x.l.uncertain||y.l.uncertain||x.l.weak15||y.l.weak15))continue;
   if(rows.some(l=>l.text.includes(x.t+(cn?'':' ')+y.t)))continue;
   const q=y.r,dx=q.x-p.x,dy=q.y-p.y,c=Math.cos(p.theta),s=Math.sin(p.theta);
   const subtitle16=/^massage (?:gel|cream|spray)$/i.test(y.t)&&x.l.confidence>=96&&y.l.confidence>=96&&Math.abs(dx)<.12*p.ww&&Math.abs(p.theta)<.12&&dy>.55*p.hh&&dy<p.hh;
   if(Math.cos(q.theta-p.theta)<.975||q.hh<(subtitle16 ? .32:.38)*p.hh||q.hh>1.45*p.hh||q.ww>1.38*p.ww)continue;
   const u=dx*c+dy*s,v=dy*c-dx*s,h=Math.max(p.hh,q.hh);
   const same=Math.abs(v)<.33*h&&u>0&&Math.abs(u-(p.ww+q.ww)/2)<.49*h;
   const below=v>.46*h&&v<2.12*h&&Math.abs(u)<.48*p.ww&&Math.min(Math.abs(u),Math.abs(u+(p.ww-q.ww)/2),Math.abs(u-(p.ww-q.ww)/2))<.73*h;
   if(!same&&!below)continue;
   if(compound14&&(!below||Math.abs(u)>.27*p.ww||v>1.45*h||q.hh<.66*p.hh||x.i>4||y.i>4||Math.abs(s)>.45))continue;
   const blocked=rows.some(l=>{
    if(l===x.l||l===y.l||!l.strip?.r)return false;
    if(l.extra&&Math.abs((l.strip.kx||0)-(x.l.strip.kx||0))>.001)return false;
    // Measure overlap against the suffix itself. A tall brand above it
    // should not swallow the first small-print row below the suffix.
    const gap=(l.strip.r.y-q.y)*c-(l.strip.r.x-q.x)*s;
    const clearance=below&&gap>0&&!l.extra&&l.strip.r.hh<=q.hh&&gap>.72*(l.strip.r.hh+q.hh)/2;
    if((!clearance&&Math.hypot(l.strip.r.x-q.x,l.strip.r.y-q.y)<.5*h)||Math.hypot(l.strip.r.x-p.x,l.strip.r.y-p.y)<.5*h)return true;
    if(l.extra)return false;
    const r=l.strip.r,du=(r.x-p.x)*c+(r.y-p.y)*s,dv=(r.y-p.y)*c-(r.x-p.x)*s;
    // A form preceded by text on its own line can belong to
    // that text. Do not borrow it as a suffix of the upper heading.
    if(below&&Math.abs(dv-v)<.36*h&&du<u&&u-du<(r.ww+q.ww)/2+.45*h&&Math.abs(du)<.55*p.ww)return true;
    return same?du>0&&du<u&&Math.abs(dv)<.45*h:dv>.16*h&&dv<v-.12*h&&Math.abs(du)<.48*p.ww
   });
   if(!blocked&&!crosses15(rows,x.i,y.i))edges.push({a:x.i,b:y.i,text:x.t+(cn?'':' ')+y.t});
  }
 }
 return edges.filter(x=>!covered18(rows,[x.a,x.b])&&!edges.some(y=>x!==y&&(x.a===y.a||x.b===y.b))).slice(0,2)
}
// Construct display-only candidates. Never feed a join to translation,
// lookup or another OCR pass. Preserve original order and coordinates.
// Two complete lines of large print, one label. The result is evidence
// only. Keep every glyph exactly as recognized, including punctuation.
function layout17(rows,safe,emit){
 const clean=i=>{
  const r=rows[i],g=r.strip?.r;
  return safe(i)&&!r.uncertain&&!g.bow12&&!r.volume15&&r.confidence>=96&&g.hh>=16&&g.ww>1.25*g.hh
 };
 const reject=/^(?:generic|clinical|vitamin|safety|infant|classic|herbal|natural|original|advanced|fast|relief|cold|maximum|strength|health|children|regular|flavour|relieves|sensitive|special|medical|care|medical|solution|ointment|cream|gel|tablets?|capsules?|drops?|eye|oral|nasal|topical|the|sugar|for|keep|do|pain|allergy|new|supplement|calcium|drug|pharma|pharmaceuticals?|ingredients?|treatment|plus|forte|prescription|only|other|lot|manufactured|batch|medicated|adult|active|sterile|dry|exp|one|two|three|not|use|test|free|no|extra|strong|before|after|store|take|apply|and|of|by|with|avoid|help|healthcare|daily|net|pack|count|anti|rapid|effective|prevention|tablet|softgel|doses?|each|safe|expiry|poison|warning|stop|contains?|external|exclusively|without|strength|soft|made|professional|medicinal|instant|licensed|film|prolonged|delayed|extended|coated|controlled|release|lot|best|power|protect|pediatric|directions?|itch|cough|flu|infection|antibiotic|label|child|day|night|doctors?)$/i;
 const han=/^[\u3400-\u9fff]{3,10}$/;
 const zhRisk=/[否禁不勿注严慎免警忌剂每服量片粒袋包装盒码瓶未糖厂国主含支品用效儿童孕存产功材疗医方全警体期健食克粉药售标疗批号依次证前后日常说明防规格通象代适便温名贴秘牌商成畅印需推疗健特别正宗送赠纯制检清功安全人岁或专利依赖开]/;
 const suffix=/^(?:[\u3400-\u9fff]{1,6})(?:片|散|膏|丸|胶囊|颗粒|滴眼液|糖浆|口服液|口服溶液|喷雾剂|乳膏|软膏|滴丸|滴剂|搽剂)$/;
 const form=/^(?:(?:film[- ]coated|chewable|dispersible|extended[- ]release|prolonged[- ]release|delayed[- ]release|enteric[- ]coated|effervescent) )?(?:tablets?|capsules?)(?: (?:USP|BP|IP))?$|^(?:(?:nasal|ophthalmic|topical|oral|eye|ear|otic|antiseptic|cough|massage|cutaneous|inhalation|dental|medicated) )?(?:ointment|suspension|lotion|gel|cream|spray|wash|syrup|foam|emulsion|solution|drops|paste|balm|enema|powder|lozenges|sachets|rinse|elixir|suppositories|inhaler|mouthwash|mouthwash and gargle|mouthwash gargle|granules|oil|shampoo|liniment|injection)$/i;
 const trade=/^[A-Za-z]{3,23}(?:[-'][A-Za-z]{1,14})?(?: (?:Plus|Extra|Forte|Max|Advance|Junior|Duo|Rapid))?$/i;
 const stem=v=>trade.test(v)&&!notTitle17(v)&&!headingRisk15(v)&&!v.split(/[^A-Za-z]+/).some(w=>reject.test(w))&&!form.test(v);
 const candidates=[];
 for(let i=0;i<Math.min(6,rows.length);i++){
  if(!clean(i)||continuation17(rows,i))continue;
  const l=rows[i],p=l.strip.r,x=l.text.trim(),c=Math.cos(p.theta),s=Math.sin(p.theta);
  for(let j=0;j<Math.min(12,rows.length);j++){
   if(j===i||!clean(j))continue;
   const t=rows[j],q=t.strip.r,y=t.text.trim();
   if(l.strip.kx!==t.strip.kx||l.strip.ky!==t.strip.ky||Math.cos(q.theta-p.theta)<.993)continue;
   const dx=q.x-p.x,dy=q.y-p.y,u=dx*c+dy*s,v=dy*c-dx*s,h=Math.max(p.hh,q.hh);
   const left=Math.abs(u+(p.ww-q.ww)/2);
   if(v<.62*h||v>1.53*h||Math.min(Math.abs(u),left)>.40*h||Math.abs(u)>.48*Math.max(p.ww,q.ww)||q.hh<p.hh*.57||q.hh>p.hh*1.22||q.ww>p.ww*1.85)continue;
   let allow=false;
   if(han.test(x)&&han.test(y)){
    const tail=y.replace(/(?:胶囊|颗粒|滴眼液|糖浆|口服液|口服溶液|喷雾剂|乳膏|软膏|滴丸|滴剂|搽剂|片|散|膏|丸)$/,'');
    allow=x.length+y.length>=5&&suffix.test(y)&&tail&&tail.length>=2&&!/(?:肠溶|缓释|干混悬|口腔崩解|胶囊|混悬|薄膜衣|泡腾|口服|滴眼|咀嚼|微丸|分散|软胶|控释|崩解|注射|颗粒)/.test(tail)&&!/(片|散|膏|丸|胶囊|颗粒|液|霜|露|剂|贴|滴|栓|胶|软膏)$/.test(x)
      &&!notTitle17(x)&&!notTitle17(tail)&&!notTitle17(x+tail)&&!zhRisk.test(x+tail)&&!headingRisk15(x)&&!headingRisk15(tail)&&!/[零一二三四五六七八九十百千万亿两半]/.test(x+tail)
      &&q.hh>=p.hh*.8&&Math.abs(Math.log((p.ww/x.length)/(q.ww/y.length)))<.37;
   }else if(stem(x)&&form.test(y)){
    // Do not relax the established two-line path for existing forms.
    allow=/(?: USP| BP| IP|mouthwash gargle|shampoo|liniment|oil|inhaler|inhalation|medicated|enema|topical|paste|foam|balm|sachets|prolonged[- ]release|cutaneous|dental|ear drops)$/i.test(y)||/^(?:inhalation|medicated|topical|cutaneous|dental|prolonged[- ]release) /i.test(y)
   }else if(/^(?:[A-Za-z]{4,20})$/i.test(x)&&stem(x)){
    // Generic stem followed by a salt word PLUS a printed form.
    allow=/^(?:hydrochloride|sulfate|sulphate|besylate|phosphate|citrate|fumarate|acetate|bromide|mesylate|maleate|sodium|lactate|potassium) (?:tablets?|capsules?|injection|cream|gel|oral solution|oral suspension|eye drops)(?: (?:USP|BP|IP))?$/i.test(y)&&left<=.35*h
   }else if(/^(?:sodium|potassium|calcium|magnesium)$/i.test(x)){
    allow=/^(?:chloride|gluconate|sulphate|sulfate|citrate|carbonate) (?:injection|tablets?|oral solution)$/i.test(y)&&left<=.35*h
   }
   if(!allow||crosses15(rows,i,j))continue;
   const occupied=rows.some((r,k)=>{
    if(k===i||k===j||!r.text?.trim())return false;
    const g=r.strip?.r;if(!g)return true;
    const ax=g.x*(l.strip.kx||1)/(r.strip.kx||1)-p.x,ay=g.y*(l.strip.ky||1)/(r.strip.ky||1)-p.y;
    const a=ax*c+ay*s,b=ay*c-ax*s,ww=g.ww*(l.strip.kx||1)/(r.strip.kx||1);
    if(b<-.45*h||b>v+.45*h)return false;
    return a+ww/2>=Math.min(-p.ww/2,u-q.ww/2)-.48*h&&a-ww/2<=Math.max(p.ww/2,u+q.ww/2)+.48*h
   });
   if(!occupied)candidates.push([i,j])
  }
 }
 for(const pair of candidates)if(!candidates.some(other=>other!==pair&&other.some(index=>pair.includes(index))))emit(pair)
}

// Only complete, independently legible lines can form a review candidate.
// No copy to the original transcription, translation or product search.
// Two separate extended crops may expose a missing last character.
 // Only offer a verbatim alternate strip. Never append a predicted suffix.
async function edge19(src,out,signal){
 const l=out.lines[0],strip=l?.strip,r=strip?.r;
 if(strip?.net19!=='small'||!r||l.extra||l.conflict||l.multiple||l.second!==undefined||l.uncertain||
  Math.abs(r.theta)>.08||r.hh<40||r.ww<3*r.hh||r.ww>11*r.hh||
  !/^[\u3400-\u9fff]{4,10}$/.test(l.text)||headingRisk15(l.text)||notTitle17(l.text)||
  /[片丸散贴液胶囊膏霜粉颗粒滴剂药业品牌公司服用厂克毫含规格]$/.test(l.text))return;
 const {kx,ky}=strip,char=r.ww/l.text.length;
 const box={...l.bbox,x1:Math.ceil(l.bbox.x1+char*1.16/kx)};
 if(box.x1>src.width||out.lines.some(q=>q!==l&&q.bbox&&q.bbox.x1>l.bbox.x1&&q.bbox.x0<box.x1&&q.bbox.y1>box.y0&&q.bbox.y0<box.y1))return;
 const votes=[];
 for(const factor of [1.16,1.02]){
  const dx=char*factor*.5,rect={...r,x:r.x+dx,y:r.y+Math.tan(r.theta)*dx,ww:r.ww+2*dx};
  const sample=ChineseOCR.strip(src,{r:rect,kx,ky});
  try{
   const read=await ChineseOCR.flat11(sample,signal,'small');
   if(read.weak||read.confidence<97||read.text.length!==l.text.length+1||!read.text.startsWith(l.text)||!/[片丸散液膏贴剂霜]$/.test(read.text))return;
   votes.push({read,rect})
  }finally{sample.width=sample.height=1}
 }
 if(signal.aborted||votes[0].read.text!==votes[1].read.text||out.lines.some(v=>v.text===votes[0].read.text))return;
 const {read,rect}=votes[0];
 out.lines.push({...l,text:read.text,confidence:read.confidence,strip:{...strip,r:rect},bbox:box,extra:true,edge19:true,uncertain:true,conflict:true});
 l.uncertain=true;l.conflict=true;out.quality='low'
}
 // Keep the entire line as evidence. Never splice a number onto a unit.
async function measure191(src,out,signal){
 let budget=2;
 for(const l of out.lines.slice(0,12)){
  const s=l.strip,r=s?.r;
  if(!r||s.net19!=='tiny'||l.extra||l.edited||l.evidence11||l.multiple||Math.abs(r.theta)>.24||r.hh<16||r.ww<2*r.hh)continue;
  const raw=l.text.trim();
  const left=/^mL\s*[,;]\s*\d/i.test(raw);
  const tail=/^[a-z]{5,28}\s+[a-z]{3,13}\s+(?:mg|mcg|mL)$/i.test(raw)&&l.confidence<94;
  const mark=/^©.{1,14}\d\s+(?:Tablets|Capsules)$/i.test(raw)&&l.confidence<90;
  if(!left&&!tail&&!mark)continue;
  l.unitGap191=true;l.uncertain=true;out.quality='low';
  if(mark||budget<=0)continue;
  budget--;
  const {kx,ky}=s;
  const x0=(r.x-r.ww/2)/kx;
  if(left&&(!(x0>0&&x0<src.width*.23)||r.ww<3*r.hh||r.ww>8*r.hh||Math.abs(r.theta)>.09||
    out.lines.some(q=>q!==l&&q.bbox&&q.bbox.x0<x0+.27*r.ww/kx&&q.bbox.x1>0&&q.bbox.y0<l.bbox.y1&&q.bbox.y1>l.bbox.y0)))continue;
  const reads=[];
  for(const [h,dy] of left?[[1.28,-.14],[1.37,-.21]]:[[.81,0],[.86,0]]){
   if(signal.aborted)return;
   const width=left?(x0*kx+r.ww*.27):r.ww;
   const rect={...r,x:left?width/2:r.x,ww:width,y:r.y+r.hh*dy,hh:r.hh*h};
   const crop=ChineseOCR.strip(src,{r:rect,kx,ky});
   try{const t=await ChineseOCR.flat11(crop,signal,'tiny');reads.push({t,rect})}
   finally{crop.width=crop.height=1}
  }
  const [{t,rect},{t:other}]=reads;
  if(signal.aborted||!t.text||t.text!==other.text||Math.min(t.confidence,other.confidence)<94||
    (t.weak&&other.weak)||out.lines.some(e=>e.text===t.text))continue;
  if(left){
   if(!/^(?:0\.[0-9]{1,3}|[1-9]\d{0,2}(?:\.\d{1,3})?)\s*mL,?$/.test(t.text))continue
  }else{
   const parts=/^([A-Za-z]{5,28}) (?:Tablets?|Capsules?|Cream|Gel) (\d+(?:\.\d+)?)\s*(mg|mcg|mL)$/i.exec(t.text);
   if(!parts||!raw.startsWith(parts[1]+' ')||!raw.endsWith(' '+parts[3]))continue;
   // Only permit an unchanged form or a single missing interior letter.
   // Never use edit distance on the product name, digits, or unit.
   const form=raw.split(/\s+/)[1],observed=t.text.split(' ')[1];
   if(form!==observed&&!(observed.length>=6&&observed.length===form.length+1&&
     [...observed].some((_,i)=>i>0&&i<observed.length-1&&observed.slice(0,i)+observed.slice(i+1)===form)))continue;
   if(!/^(?:0\.[0-9]{1,3}|[1-9]\d{0,3}(?:\.\d{1,3})?)$/.test(parts[2]))continue
  }
  // Show the wider original context even for a narrow localized re-read.
  const bbox=left?{...l.bbox,x0:0,y0:Math.max(0,Math.floor((r.y-.95*r.hh)/ky))}:{...l.bbox};
  l.conflict=true;
  out.lines.push({text:t.text,bbox,strip:{...s,r:rect},confidence:Math.min(t.confidence,other.confidence),
   engine:l.engine,words:[],extra:true,measure191:true,uncertain:true,conflict:true})
 }
}
// An uncertain glyph is still uncertain. An identical independent crop
// permits navigation to its source, never an edit or a translation.
async function confirmLayout19(src,rows,signal){
 const pool=rows.slice(0,7);
 if(!pool.some(l=>/(?:&|\band\b)|(?:paediatric|pediatric|polysulfate|hydrochloride|phosphate|fumarate|sulfate|acetate|maleate|sodium|potassium)\b/i.test(l.text.trim())))return;
 const check=pool.filter(l=>l.strip?.net19==='tiny'&&l.uncertain&&!l.extra&&!l.conflict&&!l.multiple&&l.second===undefined&&
    l.confidence>=96&&/^[a-z ,&-]{7,60}$/i.test(l.text)&&/(?:paediatric|pediatric|saccharide|phosphate,|&|\band [a-z]{7,26}|hydrochloride|tablets?|capsules?|suspension|solution|gel|cream|furoate|syrup)\s*(?:IP|USP)?$/i.test(l.text.trim()));
 for(const l of check.slice(0,2)){
  const {r,kx,ky}=l.strip;
  const crop=ChineseOCR.strip(src,{r:{...r,hh:r.hh*.90,ww:r.ww*1.01},kx,ky});
  try{
   const other=await ChineseOCR.flat11(crop,signal,'tiny');
   if(!signal.aborted&&!other.weak&&other.confidence>=97&&other.text===l.text)l.match19=true
  }finally{crop.width=crop.height=1}
 }
}
function blocks18(rows,safe){
 const val=i=>rows[i].text.trim();
 const usable=i=>(safe(i)&&!rows[i].uncertain||rows[i].match19&&safe(i,true))&&rows[i].confidence>=95&&
   !/[0-9%/μµ]/.test(val(i))&&Number.isFinite(rows[i].strip.r.x+rows[i].strip.r.y);
 const ids=rows.map((_,i)=>i).filter(i=>i<15&&usable(i));
 const head=x=>/^[A-Za-z]{5,25}$/.test(x)&&!headingRisk15(x)&&!notTitle17(x)&&
   !/^(?:patient|printed|doctor|fluids?|store|compound|strength|medicines?|manufactured|contact|information|capsules?|tablets?|warning|warnings|label|content|expires?|clinical|trial|tablets?|cream|lotion|injection|suspension|powder|sachets?|liquid|paste|balm|liniment|wash|drops?|ointment|generic|directions|other|formula|usage|spray|saline|sterile|quality|hypoallergenic|advanced|syrup|drugs?|sample|formulation|pharmaceuticals?)$/i.test(x);
 const stem=x=>x.length>=7&&head(x)&&/(?:avir|vir|pril|sartan|olol|azole|caine|dine|mide|mycin|statin|oxetine|metasone|asone|idone|cillin|floxacin|formin|prazole|fenac|parin|penem|profen|dipine|cycline|xacin|nazole|conazole|grel|zole|afil|triptan|micin|terol|amol|xime|nide|tadine|thione|lukast|izine|prolol|pride|gliptin|trazole|dipine|astine)$/i.test(x);
 const end=/^(?:(?:film[- ]coated|extended[- ]release|sustained[- ]release|dispersible|oral|topical|ophthalmic|nasal) )?(?:tablets?|capsules?|cream|lotion|ointment|gel|suspension|solution|drops?|injection|syrup|powder|spray)(?: IP| USP| BP)?$/i;
 const candidates=[];
 const next=(i,j,formOnly=false)=>{
  const A=rows[i].strip,B=rows[j].strip,p=A.r,q=B.r;
  if(A.kx!==B.kx||A.ky!==B.ky||Math.cos(p.theta-q.theta)<.987||q.hh<p.hh*.69||q.hh>1.31*p.hh)return false;
  const c=Math.cos(p.theta),s=Math.sin(p.theta),h=Math.max(p.hh,q.hh),dx=q.x-p.x,dy=q.y-p.y;
  const u=dx*c+dy*s,v=dy*c-dx*s;
  if(v<.63*h||v>1.55*h||Math.min(Math.abs(u),Math.abs(u+(p.ww-q.ww)/2))>.43*h||Math.min(q.ww,p.ww)<(formOnly ? .28 : .36)*Math.max(p.ww,q.ww)||crosses15(rows,i,j))return false;
  return !rows.some((l,k)=>{
   if(k===i||k===j||!l.text.trim())return false;
   const r=l.strip?.r;if(!r)return true;
   const x=r.x*(A.kx||1)/(l.strip.kx||1)-p.x,y=r.y*(A.ky||1)/(l.strip.ky||1)-p.y;
   const b=y*c-x*s,a=x*c+y*s,w=r.ww*(A.kx||1)/(l.strip.kx||1);
   return b>-.42*h&&b<v+.42*h&&a+w/2>=Math.min(-p.ww/2,u-q.ww/2)-.38*h&&a-w/2<=Math.max(p.ww/2,u+q.ww/2)+.38*h
  })
 };
 function add(indices){
  const text=indices.map(val).join(/[\u3400-\u9fff]/.test(val(indices[0]))?'':' ');
  if(!rows.some(l=>l.text.trim()===text))candidates.push({indices,text,kind:'hold'})
 }
 for(const i of ids){
  if(i>5||continuation17(rows,i))continue;
  const a=val(i),left=/^([A-Za-z]{5,25})\s*(?:&|and)$/i.exec(a);
  for(const j of ids){
   if(i===j||!next(i,j))continue;
   const b=val(j);
   // Two independently readable ingredient stems and both printed salt
   // and form endings. A free-standing WITH never becomes a name.
   // Require every printed constituent, a closed form and geometric
   // agreement. Neither a dose nor an arbitrary marketing word can bridge.
   const base19=s=>s.length>=7&&!/^(?:[a-z]*spine|[a-z]*pride|[a-z]*supine|[a-z]*amino|[a-z]*marine)$/i.test(s)&&(stem(s)||head(s)&&/(?:zapine|epine|caftor|zepam|phylline|nac|tidine|setron|lukast|prazine|tadine|lamide|vudine|ciclovir|thromycin|previr|gliflozin|terone|grel|dipin|oxetine|fenamic|asone|xole|piride|terol|antoin|isone|triptyline|balin|sartan|oxetine|prazole|lidone|pram|tidyl|xidil|exil)$/i.test(s));
   const part19=s=>{const m=/^([a-z]{5,25})(?: (?:acid|furoate|fumarate|hydrochloride|dihydrochloride|sodium|potassium|acetate|sulphate|sulfate|phosphate|maleate))?$/i.exec(s);return m&&base19(m[1])?m[1].toLowerCase():null};
   // A printed salt may precede its stem or follow it. Require the
   // complete form as a separate line, not a lone salt or abbreviation.
   const prefixSalt=/^(?:sodium|calcium|potassium) ([a-z]{6,26}(?:ate|ide|ose))$/i.exec(a);
   if(prefixSalt&&/^(?:eye drops|nasal drops|oral solution|ophthalmic solution)(?: IP| USP| BP)?$/i.test(b)&&!headingRisk15(prefixSalt[1])&&!notTitle17(prefixSalt[1])){
    add([i,j]);continue
   }
   const tri=/^([a-z]{7,26} (?:phosphate|sulfate|hydrochloride|sodium|acetate)),\s*$/i.exec(a);
   const duo=/^([a-z]{7,26}) (?:and|&) ([a-z]{7,26}) (tablets?|gel|capsules?|cream|ointment)$/i.exec(b);
   if(tri&&duo&&part19(tri[1])&&base19(duo[1])&&base19(duo[2])&&new Set([part19(tri[1]),duo[1].toLowerCase(),duo[2].toLowerCase()]).size===3){
    add([i,j]);continue
   }
   const linked=/^([a-z]{7,26}(?: sodium| potassium| hydrochloride| phosphate)?) (?:and|&) ([a-z]{7,26})$/i.exec(a);
   if(linked&&part19(linked[1])&&base19(linked[2])&&part19(linked[1])!==linked[2].toLowerCase()&&/^(?:hydrochloride|sodium|maleate|phosphate) (?:tablets?|capsules?|syrup|solution)$/i.test(b)){
    add([i,j]);continue
   }
   // Recognize a continuous generic-name block with an explicitly printed form.
   // A dose, control word, ambiguous join or foreign column remains excluded.
   const age191=/^([a-z]{7,24}) (?:Paediatric|Pediatric)$/i.exec(a);
   if(age191&&base19(age191[1])&&/^oral (?:suspension|solution|drops|syrup)(?: IP| USP| BP)?$/i.test(b)){add([i,j]);continue}
   if(/^[a-z]{5,20}saccharide$/i.test(a)&&head(a)&&/^polysulfate (?:cream|gel|ointment)$/i.test(b)){add([i,j]);continue}
   const capsule191=/^Capsules of ([A-Za-z]{7,26})$/i.exec(a);
   const partner191=/^(?:Sodium|Potassium|Hydrochloride) (?:EC|SR|ER) (?:&|and) ([A-Za-z]{7,26}) (?:SR|EC|ER)$/i.exec(b);
   if(capsule191&&partner191&&base19(capsule191[1])&&base19(partner191[1])&&capsule191[1].toLowerCase()!==partner191[1].toLowerCase()){add([i,j]);continue}
   // Test a complete printed phrase with a line break either before
   // the second ingredient or before its salt. No free-form concatenation.
   const stem191=s=>base19(s)||head(s)&&s.length>=7&&/xol$/i.test(s);
   const pair191=/^([a-z]{7,25})(?: (?:calcium|sodium|potassium|succinate|sulphate|sulfate|hydrochloride))? (?:and|&) ([a-z]{7,25}) (?:hydrochloride|sulphate|sulfate|sodium|potassium|succinate) (?:tablets?|capsules?|oral solution|syrup)(?: (?:ip|usp|bp))?$/i;
   const ok191=text=>{
    const m=pair191.exec(text);
    return m&&stem191(m[1])&&stem191(m[2])&&m[1].toLowerCase()!==m[2].toLowerCase()
   };
   if(base19(a)&&/^mouthwash (?:IP|USP|BP)$/i.test(b)){add([i,j]);continue}
   if(/\b(?:and)\b|&/i.test(a)){
    if(ok191(a+' '+b)){add([i,j]);continue}
    if(/(?:hydrochloride|sulphate|sulfate|succinate)$/i.test(b)){
     for(const k of ids)if(k!==i&&k!==j&&/^(?:tablets?|capsules?|syrup)(?: IP| USP| BP)?$/i.test(val(k))&&
       ok191(a+' '+b+' '+val(k))&&next(j,k,true))add([i,j,k])
    }
   }
   const withSalt191=/^([a-z]{7,25}) (?:Succinate|Sulphate|Calcium) (?:and|&)$/i.exec(a);
   const form191=/^([a-z]{7,25}) (?:tablets?|capsules?|syrup)(?: IP| USP| BP)?$/i.exec(b);
   if(withSalt191&&form191&&stem191(withSalt191[1])&&stem191(form191[1])&&withSalt191[1].toLowerCase()!==form191[1].toLowerCase()){add([i,j]);continue}
   const compound19=/^(.+?)\s*(?:&| and)$/i.exec(a);
   const finish19=/^([a-z]{5,25}(?: (?:hydrochloride|sodium|acetate|acid|furoate))?) (.+)$/i.exec(b);
   if(compound19&&finish19&&end.test(finish19[2])){
    const ingredients=[...compound19[1].split(/,\s*/),finish19[1]].map(part19);
    if(ingredients.length<=3&&ingredients.every(Boolean)&&new Set(ingredients).size===ingredients.length){
     add([i,j]);continue
    }
   }
   if(part19(a)&&/^(?:and|with|&) /i.test(b)){
    const partner=part19(b.replace(/^(?:and|with|&) /i,''));
    if(partner&&partner!==part19(a))for(const k of ids){
     if(k!==i&&k!==j&&/^(?:powder for inhalation|inhalation powder|oral suspension|film coated tablets|sustained release tablets|extended release tablets)$/i.test(val(k))&&next(j,k))add([i,j,k])
    }
   }
   if(part19(a)&&a.includes(' ')&&end.test(b)){add([i,j]);continue}
   const salt=/^([A-Za-z]{5,25}) (?:sodium|potassium|hydrochloride|sulfate|acetate|besylate)$/i.exec(a);
   const withWord=/^(?:WITH|AND|&) ([A-Za-z]{5,25})$/i.exec(b);
   if(salt&&withWord&&stem(salt[1])&&stem(withWord[1])&&salt[1].toLowerCase()!==withWord[1].toLowerCase()){
    for(const k of ids)if(k!==i&&k!==j&&/^(?:dihydrochloride|hydrochloride|acetate|sodium|sulfate) (?:syrup|tablets?|capsules?|suspension|solution)$/i.test(val(k))&&next(j,k))add([i,j,k])
   }else if(left&&stem(left[1])){
    const second=b.split(' ')[0];
    if(!stem(second)||second.toLowerCase()===left[1].toLowerCase())continue;
    if(end.test(b.slice(second.length+1)))add([i,j]);
    if(b===second)for(const k of ids)if(k!==i&&k!==j&&end.test(val(k))&&next(j,k))add([i,j,k]);
   }else if(stem(a)&&/^(?:Tears|Duo|Forte|Plus|Max|Advance)$/i.test(b)&&rows[i].confidence>=98&&rows[j].confidence>=98&&rows[j].strip.r.hh>=.8*rows[i].strip.r.hh){
    add([i,j])
   }else if(stem(a)&&/^(?:propionate|dihydrochloride|hydrochloride|sodium|acetate|besylate|maleate|sulfate|phosphate)$/i.test(b)){
    for(const k of ids)if(k!==i&&k!==j&&end.test(val(k))&&next(j,k))add([i,j,k])
   }else if(/^[\u3400-\u9fff]{4,14}$/.test(a)&&!notTitle17(a)&&!headingRisk15(a)&&!/[片剂丸膏液散露霜酊栓贴油茶粉酒]$|胶囊|颗粒|缓释|肠溶|规格|主治|系列|疗效|作用|功能|治疗|疗程|适应|用量|品牌|注册|商标|痛症|感冒|风寒|调理|预防|抗菌|有效|口服|清热解毒/.test(a)&&
    /^(?:滴鼻液|滴耳液|搽剂|凝胶剂|气雾剂|吸入粉雾剂|鼻用喷雾剂|眼用凝胶|口服混悬液|干混悬剂|肠溶胶囊|缓释胶囊|咀嚼片|口腔崩解片|颗粒剂|滴丸|分散片)$/.test(b)){
    const p=rows[i].strip.r,q=rows[j].strip.r;
    if(Math.abs(Math.log((p.ww/a.length)/(q.ww/b.length)))<.27)add([i,j])
   }
  }
 }
 return candidates.filter(x=>!candidates.some(y=>x!==y&&y.indices.some(k=>x.indices.includes(k))))
}

// V2.0. Order original Latin text strips in the printed coordinate system.
// A path is review-only. Nothing here is used as a translation or dose.
const rare20=s=>/\b[a-z]*(?:oxine|idyl|mibe|mab|glutide)\b/i.test(s);
function priorRisk20(rows,i){
 const a=rows[i].strip,p=a?.r;if(!p)return false;
 return rows.some((l,j)=>{
  if(i===j||!/(?:\band\b|&|\bwith\b|\bplus\b)[^\n]{0,28}(?:\d|[µμ]g\b|\b(?:do not|avoid|daily|take|warning)\b)/i.test(l.text))return false;
  const b=l.strip,q=b?.r;if(!q)return true;
  const x=q.x*(a.kx||1)/(b.kx||1)-p.x,y=q.y*(a.ky||1)/(b.ky||1)-p.y;
  const u=x*Math.cos(p.theta)+y*Math.sin(p.theta),v=y*Math.cos(p.theta)-x*Math.sin(p.theta);
  return v<.4*p.hh&&v>-2.1*p.hh&&Math.abs(u)<(p.ww+q.ww)/2+.4*p.hh
 })
}
function layout20(rows,probe=false){
 const part=/^(?:&\s*)?[a-z][a-z ,&().-]{1,78}$/i;
 const valid=(l,i)=>{
  const q=l.strip,p=q?.r;
  return p&&i<20&&(q.net19==='tiny'||q.net19==='latin')&&Number.isFinite(p.x+p.y+p.theta+p.ww+p.hh)&&p.hh>=13&&p.ww>0&&q.kx>0&&q.ky>0&&
    !l.extra&&!l.edited&&!l.conflict&&!l.multiple&&!l.hint10&&!l.evidence11&&!l.unitGap191&&l.second===undefined&&
    !p.span13&&!p.joined12&&!p.reverse12&&l.confidence>=95&&part.test(l.text.trim())&&
    (!l.weak15&&!l.uncertain&&!rare20(l.text)||l.match19||l.confirmed20||probe)
 };
 const ids=rows.map((_,i)=>i).filter(i=>valid(rows[i],i)),found=[];
 const name=/^[a-z]{6,28}$/i,tail=/(?:azole|xol|idine|caine|parin|sartan|cillin|cycline|gliptin|grel|statin|prazole|mide|oxetine|olol|pril|navir|ovir|avir|asone|sone|terol|amol|dipine|mycin|gliflozin|glutide|floxacin|xacin|tadine|izine|thione|fenac|profen|cetam|lukast|triptan|xime|idone|dipin|lamide|pram|tidyl|mibe|idyl|astine|prolol|formin|oxine|phenesin|xine|astat|irox|nide|astin|lazine|pentin|mab|lamine|zolam|rexate|phylline|gab[a-z]+in|prost|adine|imide|tropin|mivir|fenamic|prazine|olide|afil|rubicin|cobalamin|penem|mocin|zepam|coxib|vudine|fenadine|prazan|tidine|dronate|piride|pride|meprazole|glinide|sulide|xamine|azide|rolac|cylic|dinir|zepine|flozin|conazole|pamol|zolide|xostat|fenamate|vastatin|fibrate|furoxime|virine|dazole|semide|zosin|carbose|azosin|tazone|pirone|izole|pramine|xetine|rolol|clidinium|racetam|triptyline|flurane|ipine|azepam|terone|ocort|butol|dopa|virate|oxaban|azolam|olazine|mapimod|tropium|quinone|micin)$/i;
 const stem=s=>name.test(s)&&tail.test(s)&&!headingRisk15(s)&&!notTitle17(s)&&!/^(?:.*(?:examine|someone|anyone|everyone|telephone|alone|spine|pride|stone|marine|medicine|supine|magazine|engine|deadline|machine|genuine|hormone|vitamin|porcupine|condition|routine|instruction|supplement|guideline|quality|compound))$/i.test(s);
 const ending=/ (?:\((?:SR|ER|CR|EC|XR)\) |(?:controlled|immediate|sustained|extended|modified|delayed|prolonged)[ -]release |film[ -]coated |dispersible |chewable |oral |for oral |ophthalmic |nasal |topical |skin |soft gelatin |enteric[ -]coated )?(?:tablets?|capsules?|syrup|cream|gel|ointment|solution|suspension|drops|injection|inhalation powder hard capsules?|inhalation powder|powder for inhalation|nasal spray|eye drops|inhalation|expectorant|patch)(?: (?:U\.?S\.?P\.?|I\.?P\.?|B\.?P\.?))?$/i;
 const salt=/ (?:hydrochloride|dihydrochloride|sodium|acetate|calcium|potassium|succinate|phosphate|maleate|sulphate|sulfate|fumarate|dipropionate|propionate|bromide|besylate|tartrate|monohydrate|hydrobromide|HCl|tromethamine|medoxomil|valerate|fumarate dihydrate|furoate|besilate|stearate|trihydrate|sulfonate|gluconate|citrate|mesylate|lactate|sulphate|acid)$/i;
 function acceptable(text){
   if(!ending.test(text))return false;
   const front=text.replace(ending,'').trim(),words=front.split(/\s+and\s+|\s*&\s*|,\s*/i);
   if(words.length>3||words.length>1&&!/(?:\sand\s|&)/i.test(front))return false;
   if(words.length===1&&!salt.test(front)&&!/\s(?:U\.?S\.?P\.?|I\.?P\.?|B\.?P\.?)$/i.test(text)&&!/\s(?:dispersible|inhalation powder hard|film[ -]coated|for oral|[a-z]+[ -]release)\s/i.test(text))return false;
   const bases=words.map(s=>s.replace(salt,'').toLowerCase());
   return bases.every(stem)&&new Set(bases).size===bases.length
 }
 function relative(i,j){
  const a=rows[i].strip,b=rows[j].strip,p=a.r,q=b?.r;
  if(!q||!Number.isFinite(q.x+q.y+q.ww+q.hh+q.theta))return null;
  const dx=q.x*a.kx/b.kx-p.x,dy=q.y*a.ky/b.ky-p.y,s=Math.sin(p.theta),c=Math.cos(p.theta);
  const w=q.ww*a.kx/b.kx,h=q.hh*a.ky/b.ky;
  return {u:dx*c+dy*s,v:dy*c-dx*s,w,h,angle:Math.abs(p.theta-q.theta)}
 }
 // Detector strips include expansion for recognition. Test the printed
 // cores in local coordinates instead of rectangular corners caused by tilt.
 function occluded(path){
  return path.some(i=>rows.some((l,k)=>{
   if(path.includes(k)||!l.text.trim())return false;
   const p=rows[i].strip.r,b=relative(i,k);if(!b)return true;
   const co=Math.abs(Math.cos(b.angle)),si=Math.abs(Math.sin(b.angle));
   const x=.5*(b.w*co+b.h*si),y=.5*(b.h*co+b.w*si);
   if(Math.abs(b.u)>=p.ww/2+x||Math.abs(b.v)>=p.hh/2+y)return false;
   if(l.conflict||l.multiple||/\d/.test(l.text)){
    const overlapX=Math.min(p.ww/2,b.u+x)-Math.max(-p.ww/2,b.u-x);
    const overlapY=Math.min(p.hh/2,b.v+y)-Math.max(-p.hh/2,b.v-y);
    return overlapX*overlapY>.18*Math.min(b.w*b.h,p.ww*p.hh)
   }
   return Math.abs(b.u)<p.ww/2+x-.24*Math.min(p.hh,b.h)&&Math.abs(b.v)<.29*p.hh+.57*y
  }))
 }
 function neighbors(i,j){
   const a=rows[i].strip,b=rows[j].strip,p=a.r;
   if(a.kx!==b.kx||a.ky!==b.ky)return false;
   const {u,v,w,h,angle}=relative(i,j),H=Math.max(h,p.hh);
   if(angle>.13||Math.min(h,p.hh)<.60*H||v<.55*H||v>1.52*H||
     Math.min(Math.abs(u),Math.abs(u+(p.ww-w)/2))>.68*H||Math.min(w,p.ww)<.21*Math.max(w,p.ww))return false;
   return !rows.some((l,k)=>{
    if(i===k||j===k||!l.text.trim())return false;
    const b=relative(i,k);if(!b)return true;
    const extent=.5*(b.w*Math.abs(Math.cos(b.angle))+b.h*Math.abs(Math.sin(b.angle)));
    // The horizontal bounds taper from the top line to the bottom one.
    const f=Math.max(0,Math.min(1,b.v/v)),mid=u*f,half=(p.ww*(1-f)+w*f)/2;
    return b.v>-.48*H&&b.v<v+.48*H&&Math.abs(b.u-mid)<half+extent-.12*H
   });
 }
 const links=new Map(ids.map(i=>[i,ids.filter(j=>i!==j&&neighbors(i,j))]));
 for(const i of ids){
  if(i>11||priorRisk20(rows,i)||continuation17(rows,i)||!stem(rows[i].text.split(/[ ,&]/)[0]))continue;
  const path=[i];
  while(path.length<5){
   const ns=links.get(path.at(-1));if(ns.length!==1||path.includes(ns[0]))break;
   const j=ns[0];if(relative(i,j).angle>.16)break;
   path.push(j);
   const text=path.map(k=>rows[k].text.trim()).join(' ');
   if(!acceptable(text))continue;
   if(rows.some((l,k)=>!path.includes(k)&&l.text.trim()===text)||occluded(path))break;
   if(rows.some((l,k)=>{
     if(path.includes(k)||!l.text.trim())return false;
     const p=rows[i].strip.r,b=relative(i,k);if(!b)return true;
     return b.v<-.4*p.hh&&b.v>-1.5*p.hh&&Math.abs(b.u)<.5*(p.ww+b.w)&&
      /(?:,|&|\band|\bwith|\bplus|\d\s*(?:mg|mcg|g|ml)|\bnot)\s*$/i.test(l.text)
   }))break;
   found.push({indices:[...path],text,kind:'hold',layout20:true});break
  }
 }
 return found.filter((v,_,all)=>!priorRisk20(rows,v.indices[0])&&!all.some(t=>v!==t&&t.indices.some(i=>v.indices.includes(i))))
}
async function confirm20(src,rows,signal){
 let budget=3;
 for(const candidate of layout20(rows,true))for(const i of candidate.indices){
  const l=rows[i];
  if(l.match19||(!l.uncertain&&!l.weak15&&!rare20(l.text))||budget<=0)continue;
  if(signal.aborted)return;
  const {r,kx,ky}=l.strip;
  const c=ChineseOCR.strip(src,{r:{...r,hh:r.hh*.92,ww:r.ww*1.025},kx,ky});
  try{
   budget--;
   const m=await ChineseOCR.flat11(c,signal,'tiny');
   if(!signal.aborted&&m.text===l.text&&!m.weak&&m.confidence>=96)l.confirmed20=true
  }finally{c.width=c.height=1}
 }
}

// Review-only reading order. Use the ink boxes, never insert or delete
// characters, and reject paths that cross another region. No numeric evidence.
const nonName22=/^(?:helpline|hotline|online|offline|deadline|headline|baseline|website|telephone|microphone|smartphone|alone|someone|anyone|everyone|medicine|genuine|routine|machine|deadline|magazine|stone|guideline|marine|hormone|cosmetic|online|offline|vaccine|hygiene|pipeline|ozone|sunshine|vitamin|supplement|iodine|protein|spine|immune|combine|examine|engine|supine)$/i;
function titleGuard22(rows,indices){
 const l=rows[indices[0]],a=l.strip,p=a?.r;
 if(indices.some(i=>rows[i].text.split(/[^a-z]+/i).some(v=>nonName22.test(v))))return false;
 if(!p)return false;
 return !rows.some((other,i)=>{
   if(indices.includes(i)||!/(?:\b(?:warnings?|caution|danger|avoid|allergic|poison|not|never|without|stop|except)\b|禁用|警告|请勿|严禁)/i.test(other.text.normalize('NFKC')))return false;
   const b=other.strip,q=b?.r;if(!q)return true;
   const dx=q.x*(a.kx||1)/(b.kx||1)-p.x,dy=q.y*(a.ky||1)/(b.ky||1)-p.y;
   const u=dx*Math.cos(p.theta)+dy*Math.sin(p.theta),v=dy*Math.cos(p.theta)-dx*Math.sin(p.theta);
   return v>=-1.9*p.hh&&v<=.45*p.hh&&Math.abs(u)<.5*(p.ww+q.ww*(a.kx||1)/(b.kx||1))
 })
}
function columns22(rows,probe=false,network='tiny'){
 // Keep only a complete, contiguous chain. Repeated panels are deduplicated
 // below, never used to invent a link between separate regions.

 const unit=/\b(?:mcg|mg|ml|ug|g|iu|units?|dose|use|warning|avoid|not|free|daily|take|keep|expiry|store|danger|sample|relief|care|forbidden|contains|ingredients?|directions?|brand|drug|price|each|only|without|with|no|off|pain|relieves|new|best|strong|extra|fast|pack|strength|limit|batch|adult|children|allergy|poison)\b/i;
 const suffix=/ (?:tablets?|capsules?|gel|cream|solution|injection|suspension|syrup|drops|spray|ointment|granules|powder|inhaler|lotion|patch)(?: (?:I\.?P\.?|B\.?P\.?|U\.?S\.?P\.?))?$/i;
 const base=/^[a-z]{2,}(?:proxen|peptidase|zosin|fenacin|idyl|kacin|ylic|tasol|terol|limus|onin|ulanate|statin|gliflozin|gliptin|olol|sartan|prazole|azole|dipine|caine|fenac|profen|tidine|idone|lukast|cillin|cycline|floxacin|xime|mycin|asone|olone|thiazide|cetam|triptan|oxetine|sone|ide|vir|mab|pril|dine|xine|pine|afil|zepam|zole|terol|grel|pirin|zine|pride|lin|penem|formin|coxib|parin|rolac|tadine|etine|gabalin|tiracetam|mide|azole|iride|pentin|cobalamin|sulide|olide|triptan|oxaban|roxin|tropium|phylline|terone|olactone|astine|quine|phenol|izole|igmine|pamol|acetamol|nazole|mivir|pram|glutide|azepam|ide|dopa|asine|dronate|prolol|azosin|drate|prazan|tan|nide|one|ole|ine)$/i;
 const modifier=/^(?:and|micronized|micronised|sodium|chloride|potassium|calcium|hydrochloride|dihydrochloride|tartrate|succinate|medoxomil|phosphate|lactate|gluconate|citrate|besylate|sulphate|sulfate|fumarate|monohydrate|dihydrate|prolonged|sustained|extended|controlled|modified|delayed|release|immediate|film|coated|enteric|dispersible|soluble|chewable|mouth|dissolving|oral|topical|nasal|eye|ear|ophthalmic|inhalation|oil|acid|hcl|sr|cr|er|xr|ec|acetate|maleate|mesylate|propionate|dipropionate|furoate|bromide|proxetil|axetil|valerate|nitrate|etabonate|trihydrate|benzoate|soft|gelatin|hard|for|inhalation|orodispersible|magnesium|stearate|hydrate)$/i;
 function grammar(text){
   if(/\b(?:extended|sustained|modified) release\)/i.test(text)&&!/(?:\band\b|&)/i.test(text))return false;
   if(/\bplus\b/i.test(text)){
    if(!/^[a-z]{6,} plus (?:extended|prolonged|sustained) release [a-z]{6,} (?:tablets?|capsules?)$/i.test(text))return false;
    text=text.replace(/ plus /i,' and ')
   }
   if(!suffix.test(text)||unit.test(text)||/(?:[,&-]\s*| and )(?=tablets?|capsules?|drops|solution|injection|gel|syrup)/i.test(text))return false;
   if(/\bfor\b/i.test(text)&&!/\bfor (?:injection|inhalation|oral suspension|oral solution)\b/i.test(text))return false;
   if(/[,;&-]\s*$/.test(text)||/\b(?:and|for|oral|sodium|hydrochloride|acid)\s+$/.test(text))return false;
   const front=text.replace(suffix,'').trim();
   if(/^(?:and\b|&|,)|(?:\band|&|,|-)$|[&,]\s*[&,]|\b(?:and|for)\s+(?:for|and)\b/i.test(front))return false;
   const pieces=front.split(/(?:,|&|\band\b)/i);
   if(pieces.length>4||pieces.length>1&&!/(?:&|\band\b)/i.test(front))return false;
   const names=new Set();
   for(const part of pieces){
    if(/\((?:extended|sustained|modified) release\)/i.test(part)&&!/[a-z] \((?:extended|sustained|modified) release\)\s*$/i.test(part))return false;
    const tokens=part.toLowerCase().match(/[a-z]+/g)||[];
    const terms=tokens.filter(x=>!modifier.test(x));
    if(terms.length!==1||nonName22.test(terms[0])||terms[0].length<6||!base.test(terms[0])||headingRisk15(terms[0])||notTitle17(terms[0])||names.has(terms[0]))return false;
    names.add(terms[0]);
   }
   return pieces.length>1||/^[a-z]{3,}(?:penem|cillin|xime|mycin|azole|vir|mab) for injection$/i.test(text)||/\b(?:hydrochloride|sodium|succinate|acetate|sulphate|monohydrate|potassium|prolonged|release|dispersible|oral|dipropionate|calcium|coated|HCl|fumarate|besylate|maleate|bromide|furoate|citrate|trihydrate|phosphate|nitrate|acid|dihydrochloride)\b/i.test(front)||/ (?:I\.?P\.?|B\.?P\.?|U\.?S\.?P\.?)$/i.test(text)
 }
 const parts=rows.map((l,i)=>({l,i,p:l.strip?.r,s:l.text.trim()}));
 const eligible=parts.filter(({l,i,p,s})=>i<24&&l.strip?.net19===network&&p&&p.area>0&&p.hh>=14&&p.ww>0&&l.strip.kx>0&&l.strip.ky>0&&
  !p.span13&&!p.reverse12&&!p.joined12&&!l.conflict&&!l.edited&&!l.multiple&&!l.extra&&!l.hint10&&!l.evidence11&&!l.unitGap191&&!l.measure191&&!l.volume15&&l.second===undefined&&
  l.confidence>=94&&!unit.test(s)&&/^[a-z&(][a-z, &().-]{1,84}$/i.test(s)&&!/[()]/.test(s.replace(/\((?:sr|xr|er|cr|ec|extended release|sustained release|modified release)\)/ig,'')));
 const pos=(a,b)=>{
  const {p,l}=a,q=b.p,m=b.l.strip;
  if(!q||!(m.kx>0&&m.ky>0))return null;
  const k=l.strip.kx/m.kx,h=l.strip.ky/m.ky,dx=q.x*k-p.x,dy=q.y*h-p.y,c=Math.cos(p.theta),s=Math.sin(p.theta);
  return {u:dx*c+dy*s,v:dy*c-dx*s,w:q.ww*k,h:q.hh*h,angle:Math.abs(q.theta-p.theta)}
 };
 const paths=[];
 function connect(a,b){
  if(a===b||a.l.strip.kx!==b.l.strip.kx||a.l.strip.ky!==b.l.strip.ky)return false;
  const {u,v,w,h,angle}=pos(a,b),p=a.p,H=Math.max(p.hh,h);
  if(!Number.isFinite(u+v+w+h+angle)||angle>(/^(?:IP|BP|USP)$/i.test(b.s)?.17:.135)||v<.58*H||v>1.48*H||Math.min(h,p.hh)<.6*H||
    Math.min(Math.abs(u),Math.abs(u+(p.ww-w)/2),Math.abs(u-(p.ww-w)/2))>.59*H||Math.min(w,p.ww)<(/^(?:IP|BP|USP)$/i.test(b.s)?.155:.21)*Math.max(w,p.ww))return false;
  return !parts.some(z=>{
   if(!z.s||z===a||z===b)return false;
   const d=pos(a,z);if(!d)return true;
   const f=Math.min(1,Math.max(0,d.v/v)),width=(1-f)*p.ww+f*w;
   return d.v>-.52*H&&d.v<v+.52*H&&Math.abs(d.u-u*f)<(width+d.w)/2-.1*H
  })
 }
 const next=new Map(eligible.map(a=>[a,eligible.filter(b=>connect(a,b))]));
 for(const a of eligible){
  if(a.i>11||priorRisk20(rows,a.i)||continuation17(rows,a.i)||eligible.some(x=>next.get(x).includes(a)))continue;
  const path=[a];
  while(path.length<5){
   const ns=next.get(path.at(-1));if(ns.length!==1)break;
   const b=ns[0];if(path.includes(b)||pos(a,b).angle>.17||eligible.filter(x=>next.get(x).includes(b)).length!==1)break;
   path.push(b);
   const text=path.map(x=>x.s).join(' ');
   // A separate short pharmacopeia mark belongs to the print region.
   const end=next.get(b);
   if(end.length===1&&/^(?:I\.?P\.?|B\.?P\.?|U\.?S\.?P\.?)$/i.test(end[0].s))continue;
   if(!grammar(text))continue;
   if(/ (?:ip|bp|usp)$/i.test(text)&&!end.length&&parts.some(z=>{
    if(path.includes(z)||!z.s)return false;
    const t=pos(b,z);return t&&t.v>0&&t.v<1.4*b.p.hh&&Math.abs(t.u)<(t.w+b.p.ww)/2&&/^(?:and|with|plus|&|\+)/i.test(z.s)
   }))break;
   // A whole title with only weak observations needs additional pixel evidence.
   if(!probe&&path.every(o=>o.l.weak15&&!o.l.match19&&!o.l.confirmed20&&!o.l.repeat22))break;
   if(Math.max(...path.map(x=>x.l.confidence))<95||path.some(x=>x.s!==x.l.text))break;
   if(parts.some(z=>{
     if(path.includes(z)||!z.s||/^©[a-z0-9]{1,5}$/i.test(z.s))return false;
     const p=pos(a,z);if(!p)return true;
     if(Math.abs(p.u)>(a.p.ww+p.w)/2)return false;
     return p.v<0&&p.v>-1.65*a.p.hh&&(/(?:\b(?:and|or|plus|with|not|warning)\b|[&＋+])/i.test(z.s.normalize('NFKC'))||/(?:\b(?:not|plus|with|and|no|without|avoid|take|warning|except|non|for)|[,/&+-]|\d\s*(?:mg|g|mcg|ml))\s*$/i.test(z.s.normalize('NFKC')))
   }))break;
   paths.push({indices:path.map(z=>z.i),text,kind:'hold',layout20:true,columns22:true});break;
  }
 }
 // Two different panels may carry the identical complete heading. Only
 // accept disjoint, independently valid chains. Show the larger source once.
 const kept=[];
 const area=v=>v.indices.reduce((n,i)=>n+rows[i].strip.r.area,0);
 for(const x of paths.filter(v=>titleGuard22(rows,v.indices))){
  const same=paths.filter(y=>y.text.toLowerCase()===x.text.toLowerCase());
  if(same.length===1){kept.push({...x,flow23:true});continue}
  if(same.length!==2||same.some(y=>!titleGuard22(rows,y.indices)))continue;
  const [front,back]=same.sort((u,v)=>area(v)-area(u));
  if(front!==x||area(front)<1.35*area(back)||back.indices.some(i=>front.indices.includes(i)))continue;
  if(front.indices.some(i=>rows[i].confidence<96)||back.indices.some(i=>rows[i].confidence<94))continue;
  if(front.text!==back.text)continue;
  const a=parts[front.indices[0]],z=parts[back.indices[0]],d=pos(a,z);
  if(!d||!(Math.abs(d.u)>.58*(d.w+a.p.ww)||Math.abs(d.v)>(front.indices.length+1)*a.p.hh))continue;
  kept.push({...front,flow23:true,duplicatePanel23:true})
 }
 return kept
}

function titles15(rows,volume15=true){
 // Isolate only a simple volume or net weight next to a complete form.
 // Preserve the full source label on the button, including its unit.
 if(volume15){
  const clean=rows.map(l=>{
   const match=/^((?:eye|nasal) (?:drops|wash|ointment|spray)|cream|ointment|lotion|mouthwash|syrup|gel) ([1-9]\d{0,2}) *(mL|g)$/i.exec(l.text.trim());
   if(!match||l.confidence<96||l.uncertain||l.weak15||l.extra||l.conflict||l.multiple||l.second!==undefined)return l;
   if(/^(?:cream|ointment|nasal ointment|gel)$/i.test(match[1])!==/^g$/i.test(match[3]))return l;
   return {...l,text:match[1],volume15:true}
  });
  if(clean.some((l,i)=>l!==rows[i]))return titles15(clean,false).filter(t=>!clean[t.indices[0]].volume15).map(t=>({...t,volume15:t.indices.some(i=>clean[i].volume15)}))
 }

 const safe=(i,secondary=false)=>{
  const l=rows[i],p=l?.strip?.r;
  return p&&Number.isFinite(p.theta)&&l.confidence>=94&&!l.extra&&!l.conflict&&!l.multiple&&!l.hint10&&!l.evidence11&&l.second===undefined&&!p.span13&&!p.joined12&&!p.reverse12&&(!l.weak15||secondary===true&&l.match19===true)&&!l.edited&&p.hh>=12&&p.ww>0
 };
 const guards=/^(?:[A-Z]{1,2}|[A-Za-z]+(?:-[A-Za-z]+)*-?|[a-z]+ (?:plus|forte|extra|max|junior|rapid|duo|advance|retard|protect)|[\u3400-\u9fff]{3,14})$/i;
 const suspect=/[-]$|(?:片|散|胶囊|颗粒|液|膏|丸|糖浆|注射剂|滴剂|喷雾剂|凝胶|贴|制剂|栓|口服|滴眼|缓释|咀嚼|分散)$|系列|品质|经典|传统|专利|精选|加强|剂型|品牌|商标|健康|适合|放心|无糖|清新|特效|专属|配方|专利|认证|缓解|改善|帮助|预防|治疗|特制|专科|特惠|促销|药品|制药|集团|商贸|天然|正宗|正品|绿色|首选|^(\w+\s+)?(?:medicated|sterile|herbal|generic|pharmaceuticals?|plus|original|other|nighttime|extra|daytime|nonprescription|power|relieves?|maximum|super|improved|flavour|flavor|delicious|soothing|chest|chewable|extended|release|slow|moisturizing|lubricant|nasal|soft|total|dietary|concentrated|recommended|regular|premium|special|best|new|classic|quality|medicinal|clinical|safety|antacid|isotonic|antifungal|antiviral|painkiller|sugar-free|children's|alcohol-free|sugarfree|natural|trusted|stronger|extra-strength|tablet|capsule|mg|iu|usp|pharma|drug|mint|lemon|minty|relief|vitamin|night|day)\b/i;
 const keep=([i,...rest])=>{
  if(![i,...rest].every(safe)||i>4)return false;
  const s=rows[i].text.trim(),p=rows[i].strip;
  if(!guards.test(s)||suspect.test(s))return false;
  return rest.every(j=>{
   const q=rows[j].strip;
   return !/[\d%/]/.test(rows[j].text)&&p.kx===q.kx&&p.ky===q.ky&&Math.cos(p.r.theta-q.r.theta)>.984
  })
 };
 const results=[];
 const push=indices=>{
  if(!keep(indices))return;
  // A heading above a complete three-line form must not jump a second
  // title, or accept a form which continues an instruction.
  if(indices.length===3){
   const [a,b,c]=indices.map(i=>rows[i].strip.r);
   if(Math.min(b.hh,c.hh)<a.hh*.44||Math.max(b.hh,c.hh)>a.hh*1.33)return;
   const offset=(c.x-a.x)*Math.cos(a.theta)+(c.y-a.y)*Math.sin(a.theta);
   if(Math.abs(offset)>(a.ww+c.ww)/2-.35*Math.min(a.ww,c.ww))return
  }
  const text=indices.map(i=>rows[i].text.trim()).join(/[a-z]/i.test(rows[indices[0]].text)?' ':'');
  if(!rows.some(r=>r.text.trim()===text))results.push({indices,text,kind:'hold'})
 };
 for(const {a,b} of pairs13(rows))push([a,b]);
 layout17(rows,safe,indices=>{
  if(!results.some(r=>r.indices.some(i=>indices.includes(i))))push(indices)
 });
 // Collapse exactly two parts of a closed form suffix, then require the
 // same adverse-context, intervening-box and uniqueness checks as a pair.
 for(let j=0;j<Math.min(rows.length,12);j++){
  if(!safe(j)||!/^(?:eye|oral|nasal|ophthalmic|otic|chewable|effervescent|dispersible|soluble|orodispersible|film[- ]coated|enteric[- ]coated|extended[- ]release|delayed[- ]release|soft gelatin|缓释|肠溶|咀嚼|分散|口服|滴眼|混悬|干混悬|软|泡腾|控释|口腔崩解|肠溶微丸)$/i.test(rows[j].text.trim()))continue;
  for(let k=0;k<Math.min(rows.length,12);k++){
   if(j===k||!safe(k)||crosses15(rows,j,k))continue;
   const p=rows[j].strip.r,q=rows[k].strip.r,h=Math.max(p.hh,q.hh),c=Math.cos(p.theta),s=Math.sin(p.theta);
   const dx=q.x-p.x,dy=q.y-p.y,u=dx*c+dy*s,v=dy*c-dx*s;
   if(q.hh<.68*p.hh||q.hh>1.38*p.hh||v<.58*h||v>1.58*h||Math.min(Math.abs(u),Math.abs(u+(p.ww-q.ww)/2))>.46*h)continue;
   if(rows.some((l,i)=>{
    if(i===j||i===k||!l.strip?.r||l.extra)return false;
    const r=l.strip.r,a=r.x-p.x,b=r.y-p.y,t=b*c-a*s;
    return t>.1*h&&t<=v+.25*h&&Math.abs(a*c+b*s-u)<Math.max(p.ww,q.ww)*.65
   }))continue;
   const suffix=rows[j].text.trim()+(/[a-z]/i.test(rows[j].text)?' ':'')+rows[k].text.trim();
   const temp=rows.map((l,i)=>i===j?{...l,text:suffix}:l);
   for(const {a,b}of pairs13(temp))if(b===j&&a!==k)push([a,j,k]);
  }
 }
 for(const v of [...blocks18(rows,safe),...layout20(rows),...columns22(rows)]){
  if(!results.some(k=>k.indices.some(i=>v.indices.includes(i))))results.push(v)
 }
 return results.filter((v,_,a)=>titleGuard22(rows,v.indices)&&!priorRisk20(rows,v.indices[0])&&(v.layout20||!covered18(rows,v.indices))&&!a.some(r=>r!==v&&v.indices.some(i=>r.indices.includes(i)))).slice(0,2)
}
// Show untouched print at the original angle, before the user opens a line.
function sampleLine17(button,line){
 if(typeof photo==='undefined'||!photo||!line.bbox||!photo.width||!photo.height)return;
 const {x0,y0,x1,y1}=line.bbox;
 if(!Number.isFinite(x0+y0+x1+y1)||x0>=x1||y0>=y1)return;
 const pad=3,x=Math.max(x0-pad,0),y=Math.max(y0-pad,0);
 const w=Math.min(photo.width,x1+pad)-x,h=Math.min(photo.height,y1+pad)-y;
 if(w<3||h<3)return;
 const c=document.createElement('canvas'),z=Math.min(1,640/Math.max(w,h));
 c.width=Math.max(1,Math.round(w*z));c.height=Math.max(1,Math.round(h*z));
 c.className='print17';c.setAttribute('aria-hidden','true');
 c.getContext('2d').drawImage(photo,x,y,w,h,0,0,c.width,c.height);
 button.append(c)
}
function displayPairs13(bar){
 document.getElementById('link13')?.remove();
 const titles=titles15(lines);
 const links=[...titles,...pairs13(lines).filter(pair=>!titles.some(t=>t.indices.includes(pair.a)||t.indices.includes(pair.b)))];
 if(!links.length||filter)return;
 const box=document.createElement('section');box.id='link13';
 const title=document.createElement('strong');title.textContent=titles.some(v=>v.indices.length>=3)?t('逐行核对原图','Check each source'):t('对照两处原图','Compare two regions');box.append(title);
 const tip=document.createElement('p');tip.textContent=titles.length?t('以下拼接仅供核对。请点开每一行查看原图，拼接内容不参与翻译。','Possible title only. Tap each line to verify the photo. Joined text is excluded from translation.'):t('两行位置接近，请分别核对是否相关。系统保留原文，不合并翻译。','Check both image regions. Text stays separate and is not translated as a pair.');box.append(tip);
 for(const x of links){
  const r=document.createElement('div');r.className='fragments13';
  if(x.indices){
   const note=document.createElement('div');note.className='title15';
   const text=document.createElement('bdi');text.textContent=x.text;
   note.append(t('跨行候选 · 待核对','Possible title · Check source'),text);
   if(x.layout20){ const count=document.createElement('small');count.textContent=t('按版面顺序核对 '+x.indices.length+' 处原文','Check '+x.indices.length+' printed lines in order');note.append(count) }
   if(x.duplicatePanel23)note.append(t('两处印字相同，已选较大的区域。','Matching print in two places. Showing the larger area.'));
   if(x.volume15)note.append(t('仅列名称，另见下方原文中的净含量。','Name only. Check quantity in the source below.'));
   box.append(note);
   if(x.indices.length>=3)r.classList.add('triple15')
  }
  for(const i of x.indices||[x.a,x.b]){
   const button=document.createElement('button');button.type='button';
   const label=document.createElement('small');label.textContent=t('原图 · 第 '+(i+1)+' 行','Source · Line '+(i+1));
   const word=document.createElement('bdi');word.textContent=lines[i].text;
   button.append(label);sampleLine17(button,lines[i]);button.append(word);button.onclick=()=>{const el=$('line'+i);if(el){el.click();$('focus').scrollIntoView({block:'center'});$('zoom')?.focus({preventScroll:true})}};
   r.append(button)
  }
  box.append(r)
 }
 bar.after(box)
}

// A second crop can supply source evidence for review, never a correction.
// Do not certify an unstable character, a dose or a conflicting second read.
async function corroborate22(src,rows,signal){
 for(const v of columns22(rows,true).slice(0,1)){
  if(!v.indices.every(i=>rows[i].weak15&&!rows[i].match19&&!rows[i].confirmed20))continue;
  const l=rows[v.indices.find(i=>/[a-z]{6,}/i.test(rows[i].text)&&!/^(&|hydrochloride|sodium|tablet|capsule)/i.test(rows[i].text))];
  if(!l||signal.aborted)continue;
  const {r,kx,ky}=l.strip;
  const c=ChineseOCR.strip(src,{r:{...r,ww:r.ww*1.05,hh:r.hh*.93},kx,ky});
  try{
   const y=await ChineseOCR.flat11(c,signal,'tiny');
   if(!signal.aborted&&y.text===l.text&&y.confidence>=97&&!y.weak)l.repeat22=true;
  }finally{c.width=c.height=1}
 }
}
async function margin21(src,rows,signal){
 let budget=3;
 for(const c of layout20(rows,true))for(const i of c.indices){
  if(signal.aborted||!budget)return;
  const l=rows[i];
  if(l.confirmed20||l.match19||(!l.weak15&&!l.uncertain&&!rare20(l.text))||l.confidence<95||l.strip.net19!=='tiny')continue;
  const {r,kx,ky}=l.strip;
  for(const [x,y] of [[1.06,1.11],[.99,.84]]){
   if(!budget--||signal.aborted)return;
   const tile=ChineseOCR.strip(src,{r:{...r,ww:r.ww*x,hh:r.hh*y},kx,ky});
   try{
    const v=await ChineseOCR.flat11(tile,signal,'tiny');
    if(!signal.aborted&&v.text===l.text&&v.confidence>=96&&!v.weak){l.confirmed20=true;break}
   }finally{tile.width=tile.height=1}
  }
 }
}

// Enhanced reading is an independent view. Never edit lines, their
// translation status, their numeric evidence or the current selection.
function evidence24(reference,other){
 const b=other.bbox;
 const area=q=>q&&Math.max(0,q.x1-q.x0)*Math.max(0,q.y1-q.y0);
 if(!area(b))return {state:'unknown'};
 const near=reference.filter(l=>{
  const q=l.bbox;
  if(!area(q)||l.extra||l.hint10||l.evidence11)return false;
  const xy=Math.max(0,Math.min(b.x1,q.x1)-Math.max(b.x0,q.x0))*Math.max(0,Math.min(b.y1,q.y1)-Math.max(b.y0,q.y0));
  return xy>=.55*Math.min(area(b),area(q))
 });
 if(near.length!==1)return {state:'unknown'};
 const [l]=near;
 if(l.edited||l.conflict||l.multiple||l.second!==undefined||other.multiple||other.conflict)return {state:'hold'};
 const q=l.bbox;
 const xy=Math.max(0,Math.min(b.x1,q.x1)-Math.max(b.x0,q.x0))*Math.max(0,Math.min(b.y1,q.y1)-Math.max(b.y0,q.y0));
 if(xy<.55*Math.max(area(b),area(q)))return {state:'unknown'};
 if(l.text.trim()!==other.text.trim())return {state:'different',source:l.text};
 return {state:(l.uncertain||other.uncertain||l.weak15||other.weak15)?'hold':'equal'};
}
function proofPanel21(bar){
 if(useVision||readerLang!=='eng'||!lines.some(x=>x.strip?.net19==='tiny'))return;
 const src=photo,rows=lines;
 const el=document.createElement('section'),run=document.createElement('button'),note=document.createElement('small'),output=document.createElement('div');
 el.className='second21';run.id='latin21';run.type='button';
 run.textContent=t('增强英文核对','Check English with Small');
 note.textContent=t('跨行或小字没读全？用更大的模型复核原图。','Missing lines? Check the image with a larger model.')+(location.protocol.startsWith('http')?t(' 首次约 6 MB。',' About 6 MB on first use.'):'');
 note.setAttribute('role','status');el.append(run,note,output);bar.after(el);
 let job;
 const ok=task=>job===task&&!task.signal.aborted&&rows===lines&&src===photo&&el.isConnected;
 const cancel=()=>{const previous=job;job=null;previous?.abort();run.dataset.state='idle';run.textContent=t('增强英文核对','Check English with Small')};
 run.onclick=async()=>{
  if(job){cancel();note.textContent=t('已取消。首读未更动。','Cancelled. First read unchanged.');return}
  if(!el.isConnected||lines!==rows||src!==photo)return;
  stopLine();lineTask=job=new AbortController();const task=job;
  task.signal.addEventListener('abort',()=>{
   if(job===task&&el.isConnected){cancel();note.textContent=t('复核已停止。可重新核对。','Check stopped. Retry when ready.')}
  },{once:true});
  output.replaceChildren();run.dataset.state='reading';run.textContent=t('取消复核','Cancel check');
  note.textContent=t('正在加载本机模型…','Preparing on-device model…');
  try{
   const alt=await ChineseOCR.latin21(src,{signal:task.signal,onProgress:n=>{
    if(ok(task)&&n>.1)note.textContent=t('复读原图 ','Reading image ')+Math.round(n*100)+'%'
   }});
   if(!ok(task))return;
   const view=alt.lines;
   if(!view.length){cancel();note.textContent=t('增强未读到文字。请核对首读或重拍。','No readable text. Check the first reading or retake.');return}
   for(const i of differingValues(view))view[i].multiple=true;
   const fragment=document.createDocumentFragment();
   const warning=document.createElement('p');
   warning.textContent=t('增强复读 · 只看原文。与首读不一致时请核对包装。','Second reading only. Check differences on the package.');
   fragment.append(warning);
   const proposals=layout20(view);
   for(const x of columns22(view,false,'latin')){
    if(!priorRisk20(view,x.indices[0])&&!proposals.some(y=>x.indices.some(i=>y.indices.includes(i))))proposals.push(x)
   }
   const safe=proposals.filter(x=>titleGuard22(view,x.indices)&&x.indices.every(i=>!view[i].uncertain&&!view[i].weak15)&&!x.indices.some(i=>{
    const v=view[i],b=v.bbox;
    return rows.some(l=>{const q=l.bbox;if(!q)return true;
     const overlap=Math.max(0,Math.min(b.x1,q.x1)-Math.max(b.x0,q.x0))*Math.max(0,Math.min(b.y1,q.y1)-Math.max(b.y0,q.y0));
     return overlap>.4*Math.min((q.x1-q.x0)*(q.y1-q.y0),(b.x1-b.x0)*(b.y1-b.y0))&&
       (l.edited||l.conflict||l.multiple||l.second!==undefined||l.text.trim()!==v.text.trim())
    })
   }));
   for(const x of safe.slice(0,2)){
    const p=document.createElement('p');p.className='check21';p.textContent=t('跨行待核对 · ','Check source lines · ')+x.text;fragment.append(p)
   }
   for(const l of view){
    const row=document.createElement('details'),summary=document.createElement('summary'),v=document.createElement('bdi');
    v.textContent=l.text;summary.append(v);row.append(summary);
    const evidence=evidence24(rows,l);
    if(evidence.state!=='equal'){
     const tag=document.createElement('span');tag.className='tag24';
     tag.textContent=evidence.state==='different'?t('读数不同','Readings differ'):evidence.state==='hold'?t('仍需核对','Check print'):t('未对齐','Unpaired');
     summary.append(tag);
     if(evidence.state==='different'){
      const original=document.createElement('p'),word=document.createElement('bdi');
      word.textContent=evidence.source;original.append(t('首读原文 · ','First read · '),word);row.append(original)
     }
    }
    row.ontoggle=()=>{
     if(!row.open||row.querySelector('canvas')||src!==photo||!row.isConnected)return;
     const c=ChineseOCR.strip(src,l.strip);c.setAttribute('aria-label',t('原图局部','Source crop'));row.append(c)
    };
    fragment.append(row)
   }
   output.replaceChildren(fragment);
   note.textContent='PP-OCRv6 Small · '+view.length+t(' 行，点开核对原图，不参与翻译。',' lines. Open a crop to verify. Not translated.');
   job=null;run.dataset.state='done';run.textContent=t('收起复核','Hide check');
   run.onclick=()=>{output.hidden=!output.hidden;run.textContent=output.hidden?t('展开复核','Show check'):t('收起复核','Hide check')};
  }catch(e){
   if(job===task&&el.isConnected){cancel();note.textContent=t('复核中断，可重试。首读仍在。','Check interrupted. Retry or keep the first read.')}
  }
 }
}
