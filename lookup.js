/* The scan and lookup are deliberately separate user actions. */
function openCodes(image=null,initial=''){
 const T=t, hint=T('对准商品条码，保留两端空白。查询前请核对印刷数字。','Keep both quiet zones in view. Check the digits before lookup.');
 popup(T('扫码查包装','Scan a package'),'<div class="codes"><p>'+hint+'</p><div id="codeImage"></div><div class="codeActions">'+
 btn('codePick',T('选择照片','Choose photo'))+btn('codeCamera',T('拍摄条码','Take photo'))+'</div>'+
 '<input type="file" id="codeFile" hidden accept="image/jpeg,image/png,image/webp"><input type="file" id="codeCam" hidden accept="image/*" capture="environment">'+
 '<div id="codeStatus" role="status"></div><label for="codeValue">'+T('商品条码或美国 NDC','Barcode or US NDC')+'</label>'+
 '<input id="codeValue" maxlength="20" placeholder="EAN-13 / UPC-A / NDC" autocomplete="off" spellcheck="false">'+
 '<div id="codeHelp"></div><label id="consentRow"><input type="checkbox" id="codeConsent"> '+T('我已核对编号，同意仅将编号发往美国 openFDA。','I checked the ID and agree to send only the ID to US openFDA.')+'</label>'+
 btn('codeQuery',T('查询美国标签库','Look up US labels'),'primary full')+
 '<div id="codeResult" role="status"></div></div>');
 const val=$('codeValue'),status=$('codeStatus'),help=$('codeHelp'),consent=$('codeConsent'),query=$('codeQuery'),result=$('codeResult'),preview=$('codeImage');
 let controller=null,job=0,reading=false;
 function stop(){controller?.abort();controller=null;result.replaceChildren();consent.checked=false}
 function key(){return MERegistry.isNDC(val.value)?val.value:MERegistry.ean(val.value)}
 function sync(){
  const id=key(),china=/^69\d{11}$/.test(id);
  help.textContent=!val.value?T('可手动输入 12 或 13 位数字，或带连字符的 NDC。','Enter 12 or 13 digits or a hyphenated NDC.'):
   !id?T('格式或校验位不符。请逐位核对，不要猜测。','Check the format and check digit. Do not guess.'):
   china?T('商品条码已通过校验。丁香园试用尚未开通，未发送编号。可用包装上的批准文号手动核对。','Checksum passed. DXY trial inactive. No number sent. Check the printed approval ID manually.'):
   T('将查询 ','Look up ')+id+T('。美国库不覆盖所有包装。',' in US labels. Coverage varies.');
  if(china){
   const a=document.createElement('a');a.href='https://www.nmpa.gov.cn/datasearch/home-index.html';a.textContent=T('国家药监局查询 ↗','NMPA search ↗');a.target='_blank';a.rel='noopener noreferrer';help.append(' ',a);
  }
  $('consentRow').hidden=query.hidden=china;
  consent.disabled=!id||china||reading||!!controller;
  query.disabled=consent.disabled||!consent.checked;
 }
 val.oninput=()=>{stop();sync()};consent.onchange=sync;
 async function scan(source,file){
  const n=++job; stop();val.value='';reading=true;val.disabled=true;sync();preview.replaceChildren();
  status.textContent=T('正在本机读条码…','Reading on this device…');
  let bitmap;
  try{
   if(file){
    if(file.size>16*1024*1024||!/^image\/(jpeg|png|webp)$/.test(file.type))throw Error();
    bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});source=bitmap;
   }
   if(n!==job||!status.isConnected)return;
   const k=Math.min(1,3200/Math.max(source.width,source.height)),c=make(Math.max(1,source.width*k),Math.max(1,source.height*k)),g=c.getContext('2d',{willReadFrequently:true});
   g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(source,0,0,c.width,c.height);
   c.setAttribute('aria-label',T('待核对照片','Source photo'));preview.append(c);
   await new Promise(r=>setTimeout(r,20));if(n!==job||!status.isConnected)return;
   const codes=MEBarcode.scan(c);
   if(codes.length===1){
    val.value=codes[0];status.textContent=T('识别到一个候选编号。','One candidate code.')+(val.value.startsWith('0')?T(' 12 位 UPC 前补 0 显示。',' UPC shown with a leading zero.'):'');
   }else status.textContent=codes.length?T('发现多个条码，请单独拍一个或手动输入。','Multiple codes. Retake one or type it.'):T('未读到有效条码，避开反光重拍或手动输入。','No valid code. Avoid glare, retake or enter manually.');
  }catch{if(n===job)status.textContent=T('无法读取，请改用 16 MB 内 JPG、PNG 或 WebP。','Use JPG, PNG or WebP up to 16 MB.')}
  finally{bitmap?.close();if(n===job&&status.isConnected){reading=false;val.disabled=false;sync()}}
 }
 for(const [button,file] of [['codePick','codeFile'],['codeCamera','codeCam']]){
  on(button,()=>$(file).click());$(file).onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)scan(null,f)};
 }
 query.onclick=async()=>{
  const id=key();if(!id||query.disabled||!consent.checked||/^69\d{11}$/.test(id))return;
  const req=controller=new AbortController();sync();
  result.textContent=T('正在查询…','Looking up…');
  const timeout=setTimeout(()=>req.abort(),12000);
  try{
   const record=await MERegistry.query(id,req.signal);
   if(controller!==req||!result.isConnected||key()!==id)return;
   const state={limit:T('查询繁忙，请稍后重试。','Rate limited. Try later.'),empty:T('未找到匹配记录，请核对编号。','No record. Check the code.'),multiple:T('找到多条记录，无法唯一匹配。','Multiple records. No single match.')};
   result.textContent=state[record.status]||T('返回信息无法核对，未选择药品。','Could not verify the response.');
   if(record.status==='candidate'){
    result.replaceChildren();
    const add=(tag,s)=>{const node=document.createElement(tag);node.textContent=s;result.append(node);return node};
    add('small','openFDA · '+id);add('strong',record.name);
    if(record.maker)add('div',record.maker);
    add('p',T('这是资料库候选。请对照药名、厂商和规格，不能据此确认用药。','Candidate only. Check the name, maker and strength on the package.'));
    const a=add('a',T('在 DailyMed 查阅标签 ↗','View label on DailyMed ↗'));a.href='https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid='+record.set;a.target='_blank';a.rel='noreferrer noopener';
   }
  }catch{if(controller===req)result.textContent=T('查询未完成。检查网络后重试，原图已保留。','Lookup unavailable. Check your connection and retry.')}
  finally{clearTimeout(timeout);if(controller===req&&result.isConnected){controller=null;consent.checked=false;sync();result.scrollIntoView({block:'nearest'})}}
 };
 dialog.addEventListener('close',()=>{job++;stop();preview.replaceChildren()},{once:true});
 val.value=initial;sync();if(image)scan(image);
}
