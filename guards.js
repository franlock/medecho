/* A bilingual dictionary is permitted to add a unit gloss. It cannot alter
   the original measured value. Compare the original token and any unit pair. */
(function(root){
 'use strict';
 const measure=/(?:千克|毫克|微克|毫升|微米|毫米|国际单位|[克升]|[°][CF]|[℃℉%]|(?<![A-Za-z])(?:mcg|[µμ]g|mg|kg|mL|ml|mm|[µμ]m|IU|g|L)(?![a-zA-Z]))/gu;
 function tokens(text){
  return [text.match(/\d+(?:[.,]\d+)?/g)||[],text.match(measure)||[]];
 }
 function same(source,target){
  if(typeof source!=='string'||typeof target!=='string'||!target.trim())return false;
  const [a,u]=tokens(source),[b,v]=tokens(target);
  if(a.join('|')!==b.join('|'))return false;
  if(!a.length)return true;
  const signs=x=>Array.from(x.replace(/([0-9](?:\s*(?:°[CF]|℃|℉))?)\s*-\s*(?=\d+(?:\.\d+)?\s*(?:°[CF]|℃|℉))/gi,'$1至').matchAll(/(?:^|[^0-9.])([+−-])\s*(?=\d)/gu),m=>m[1]).join('|');
  if(signs(source)!==signs(target))return false;
  const direction=x=>/\bbelow\b|低于|以下/i.test(x)?-1:/\babove\b|高于|以上/i.test(x)?1:0;
  if(direction(source)!==direction(target))return false;
  const partners={mg:'毫克',mcg:'微克','µg':'微克','μg':'微克',mL:'毫升',ml:'毫升',g:'克',kg:'千克',L:'升',IU:'国际单位'};
  const canonical=unit=>partners[unit]||unit;
  for(const m of target.matchAll(/[（(]([^()（）\d]+)[）)]/gu)){
   const glossary=m[1].trim().split(/\s*[／/]\s*/u);
   if(glossary.map(canonical).join('|')!==u.map(canonical).join('|'))return false;
  }
  if(u.length){
   const cleaned=target.replace(/\s*[（(][^()（）\d]+[）)]/gu,'');
   const units=cleaned.match(measure)||[];
   if(u.join('|')!==units.join('|'))return false;
   if((source.match(/[\/／]/g)||[]).length&& !/[\/／]|\bper\b/.test(target))return false;
  }else if(v.length&&!/\b(?:EXP|LOT|MFG|BATCH)\b/i.test(source))return false;
  return true;
 }
 const api=Object.freeze({same});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MEGuard=api;
})(globalThis);
