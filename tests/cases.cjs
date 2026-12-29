'use strict';
// [group, first, second, expected first-side changes, expected second-side changes]
const pairs=[];
function add(group,prefix,suffix,variants){
 for(const [x,y] of variants)pairs.push([group,prefix+x+suffix,prefix+y+suffix,x,y]);
}
add('unit','500 ','',[['mg','MJ'],['mg','MJ…'],['mg','MJamimmmmes'],['mg','MG'],['mg','ｍｇ'],['mg',''],['mg','㎎']]);
add('unit','500 m','',[['g','J'],['g','9'],['g','q'],['g','G']]);
add('unit','500 ','g',[['m',''],['m','n'],['m','M']]);
add('micro','50 ','g',[['µ','μ'],['µ','m'],['μ','m'],['µ','u'],['μ','u'],['µ','mc'],['μ','mc'],['µ',''],['μ',''],['μ','Μ']]);
add('micro','50 m','g',[['c','']]);
add('micro','50 ','克',[['微','毫']]);
add('point','0','5 mg',['',',','．','。','·','∙','•','٫','․','﹒','，',' ','\u200b'].map(y=>['.',y]));
add('point','0.',' mg',[['5','S'],['5','５']]);
add('point','','.5 mg',[['0','O'],['0','０'],['0','']]);
add('space','500','mg',[[' ',''],[' ','␣'],[' ','\u00a0'],['\u00a0','\u202f'],['\u2009','\u200a'],['\u200b',''],['\u2060',''],['\u3000',' '],['\u202e',''],['\t',' ']]);
add('context','X <500 ','> & Y',[['mg','MJ']]);
add('context','𠀋 500 ','g / 500 mg',[['µ','μ']]);
add('context','','g',[['µ','μ']]);
add('noise','X 500 ',' / Y',[['mg','MJamimmmmes'],['μg','Myμghhhh'],['mcg','XXmcgXXX']]);
add('noise','500','',[['mg','MJmgZZZZ']]);
add('guard','500 mg','',[['','xxxx']]);
add('guard','500 ','mg',[['','xxxx']]);
module.exports=pairs;
