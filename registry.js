/* Opt-in lookups. Only validated product codes cross the network. */
(function(scope){
'use strict';
const ean=value=>(typeof module!=='undefined'&&module.exports?require('./barcode.js'):scope.MEBarcode).normalize(value);
const isNDC=v=>typeof v==='string'&&/^(?:[0-9]{4}-[0-9]{4}-[0-9]{2}|[0-9]{5}-[0-9]{3}-[0-9]{2}|[0-9]{5}-[0-9]{4}-[0-9])$/.test(v)&&/[1-9]/.test(v);
function field(v,req){
  if(v===undefined)return req?null:'';
  if(typeof v!=='string')return null;
  const s=v.trim();
  if(s.length>120||(req&&!s)||/[\0-\x1F\x7F-\x9F]/.test(v))return null;
  return s;
}
function skuResult(body,ean){
  if(!body||typeof body!=='object'||Array.isArray(body)||body.success!==true)return{status:'invalid'};
  if(body.code!==200||typeof ean!=='string'||!/^[0-9]{13}$/.test(ean))return{status:'invalid'};
  const r=body.result;
  if(r==null)return{status:'empty'};
  if(typeof r!=='object'||Array.isArray(r))return{status:'invalid'};
  const d=r.data;
  if(d==null)return{status:'empty'};
  if(Array.isArray(d))return{status:'multiple'};
  if(typeof d!=='object')return{status:'invalid'};
  if(d.barCode!==ean)return{status:'mismatch'};
  const name=field(d.drugName,1),approval=field(d.approveNo,0),spec=field(d.specification,0),maker=field(d.companyName,0);
  if(name==null||approval==null||spec==null||maker==null)return{status:'invalid'};
  return{status:'candidate',name,approval,spec,maker};
}
function labelResult(body,key){
 const hits=body?.results, total=body?.meta?.results?.total;
 if(!Array.isArray(hits)||!Number.isSafeInteger(total)||total<hits.length)return {status:'invalid'};
 if(!total)return {status:'empty'};
 if(total>1)return {status:'multiple',count:total};
 const item=hits[0], d=item?.openfda;
 if(!d)return {status:'invalid'};
 const ndc=isNDC(key), ids=ndc?d.package_ndc:d.upc;
 if(!Array.isArray(ids)||!ids.some(id=>typeof id==='string'&&(ndc?id===key:ean(id)===key&&key!=='')))return {status:'mismatch'};
 const one=a=>Array.isArray(a)&&a.length===1?field(a[0],1):null;
 const name=one(d.brand_name)||one(d.generic_name),maker=one(d.manufacturer_name)||'';
 const set=item.set_id;
 if(!name||typeof set!=='string'||!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(set))return {status:'invalid'};
 return {status:'candidate',name,maker,set,ndcs:Array.isArray(d.package_ndc)?d.package_ndc.filter(isNDC):[]};
}
async function query(value,signal){
 const key=isNDC(value)?value:ean(value);
 if(!key)return {status:'invalid'};
 const field=isNDC(key)?'package_ndc':'upc';
 const url='https://api.fda.gov/drug/label.json?search='+encodeURIComponent('openfda.'+field+':"'+key+'"')+'&limit=2';
 const res=await fetch(url,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',signal});
 if(res.status===429)return {status:'limit'};
 if(res.status===404)return {status:'empty'};
 if(!res.ok)throw Error('UNAVAILABLE');
 return labelResult(await res.json(),key);
}
const api=Object.freeze({ean,isNDC,skuResult,labelResult,query});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else scope.MERegistry=api;
})(globalThis);
