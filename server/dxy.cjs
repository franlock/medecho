'use strict';
// Server-only adapter. No browser key, default transport or trial enrollment.
// Inject the credentialed transport only after the owner enables the service.
const {ean,skuResult}=require('../registry.js');
const endpoint='https://api.dxy.cn/open/medical/drug.sku.commodity.data';
async function lookupSKU(barCode,{authorizedGet,consent=false,signal}={}){
 if(!ean(barCode)||barCode.length!==13)return {status:'invalid'};
 if(!consent||typeof authorizedGet!=='function')return {status:'disabled'};
 if(signal?.aborted)return {status:'cancelled'};
 const u=new URL(endpoint);
 u.searchParams.set('barCode',barCode);
 try{
  const data=await authorizedGet(u.href,{method:'GET',signal,redirect:'error'});
  if(signal?.aborted)return {status:'cancelled'};
  return skuResult(data,barCode);
 }catch{return {status:signal?.aborted?'cancelled':'unavailable'}}
}
module.exports={lookupSKU};
