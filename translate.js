/* MedEcho 1.2 revision 2 • Local bilingual label reference. No network, dose inference or auto-correction.
 * Only complete, recognized short patterns produce 'full'. Glosses are never stitched together.
 * UI must render as text and keep the original visible, and check OCR confidence separately. */
(function(root){
  'use strict';
  const base=[
    ['Drug Facts','药品信息'],['Package insert','药品说明书'],['Bottle','瓶'],['Blister pack','泡罩包装'],['Carton','纸盒'],['Quantity','数量'],
    ['Controlled room temperature','受控室温'],['Light and moisture','光和湿气'],
    ['Package','包装件'],['Usual dosage','常规用量'],['Dosage','剂量'],['Tamper evident','防拆封标识'],['Active ingredient','活性成分'],['Inactive ingredients','非活性成分'],
    ['Ingredients','成份'],['Excipients','辅料'],['Purpose','用途'],['Uses','适用范围'],
    ['Warnings','警告'],['Directions','用法用量'],['Other information','其他信息'],
    ['Questions or comments','问题或意见'],['Indications','适应症'],['Functions and indications','功能主治'],
    ['Contraindications','禁忌'],['Adverse reactions','不良反应'],['Precautions','注意事项'],
    ['Drug interactions','药物相互作用'],['Dosage and administration','用法与用量'],
    ['Storage','贮藏'],['Storage conditions','贮藏条件'],['Storage and handling','贮藏与处理'],
    ['Description','性状'],['Dosage form','剂型'],['Strength','规格'],['Net weight','净重'],
    ['Net contents','净含量'],['Packaging','包装'],['Pack size','包装规格'],['Barcode','条形码'],
    ['Approval number','批准文号'],['Batch number','批号'],['Product name','产品名称'],['Drug name','药品名称'],
    ['Generic name','通用名称'],['Brand name','商品名称'],['Production date','生产日期'],
    ['Expiry date','有效期至'],['Shelf life','有效期'],['Manufacturer','生产企业'],
    ['Manufactured by','生产商'],['Distributed by','经销商'],['Repackaged by','再包装商'],
    ['Marketing authorization holder','上市许可持有人'],['Address','地址'],['Phone','电话'],
    ['Prescription drug','处方药'],['Nonprescription drug','非处方药'],['Rx only','仅凭处方供应'],
    ['Oral use','口服'],['For oral use only','仅供口服'],['For external use only','仅供外用'],
    ['For topical use only','仅供局部使用'],['For ophthalmic use only','仅供眼用'],
    ['For nasal use only','仅供鼻用'],['For veterinary use only','仅供兽用'],
    ['Sterile','无菌'],['Single use only','仅限一次性使用'],['Sugar free','无糖'],
    ['Alcohol free','不含酒精'],['Gluten free','不含麸质'],['Non-drowsy','非嗜睡型'],
    ['Extended-release tablets','缓释片'],['Enteric-coated tablets','肠溶片'],
    ['Film-coated tablets','薄膜衣片'],['Chewable tablets','咀嚼片'],['Effervescent tablets','泡腾片'],
    ['Orally disintegrating tablets','口崩片'],['Tablets','片剂'],['Extended-release capsules','缓释胶囊'],
    ['Soft capsules','软胶囊'],['Hard capsules','硬胶囊'],['Capsules','胶囊'],['Granules','颗粒剂'],
    ['Powder','散剂'],['Oral solution','口服溶液'],['Oral suspension','口服混悬液'],
    ['Oral liquid','口服液'],['Suspension','混悬液'],['Solution','溶液'],['Drops','滴剂'],
    ['Eye drops','滴眼液'],['Ear drops','滴耳液'],['Nasal spray','鼻喷雾剂'],
    ['Spray','喷雾剂'],['Injection','注射液'],['Syrup','糖浆'],['Cream','乳膏'],['Ointment','软膏'],
    ['Gel','凝胶'],['Lotion','洗剂'],['Suppositories','栓剂'],['Patch','贴剂'],['Pills','丸剂'],
    ['Pain reliever','镇痛药'],['Fever reducer','退热药'],['Antihistamine','抗组胺药'],
    ['Acetaminophen','对乙酰氨基酚'],['Ibuprofen','布洛芬'],['Aspirin','阿司匹林'],
    ['Naproxen','萘普生'],['Loratadine','氯雷他定'],['Cetirizine','西替利嗪'],
    ['Amoxicillin','阿莫西林'],['Metformin','二甲双胍'],['Vitamin C','维生素C'],['Vitamin E','维生素E'],
    ['Vitamin B6','维生素B6'],['Sodium chloride','氯化钠'],['Hydrochloride','盐酸盐']
  ];
  const instructions=[
    ['Keep out of reach of children','请置于儿童不能接触的地方'],
    ['Keep this and all medicines out of the reach of children','请将本品和所有药物放在儿童接触不到的地方'],
    ['See package insert','请参阅药品说明书'],['Usual dosage: See insert','常规用量请参阅说明书'],
    ['Protect from light and moisture','避光防潮保存'],['Keep tightly closed','保持密闭'],
    ['Do not use if the seal is broken','若封口破损请勿使用'],
    ['Keep out of the reach of children','请放在儿童接触不到的地方'],
    ['Keep this medicine out of the sight and reach of children','请将本品放在儿童看不到且接触不到的地方'],
    ['Do not swallow','请勿吞咽'],['Do not freeze','请勿冷冻'],['Do not refrigerate','请勿冷藏'],
    ['Do not use after the expiry date','请勿在有效期后使用'],['Do not use if seal is broken','封口破损时请勿使用'],
    ['Do not use if seal is broken or missing','封口破损或缺失时请勿使用'],
    ['Do not use if the seal is broken or missing','如封口破损或缺失，请勿使用'],
    ['Avoid contact with eyes','避免接触眼睛'],['Shake well before use','使用前摇匀'],
    ['Protect from light','避光保存'],['Protect from moisture','防潮保存'],['Keep dry','保持干燥'],
    ['Keep refrigerated','冷藏保存'],['Store at room temperature','室温保存'],['Store in a dry place','置干燥处保存'],
    ['Store in a cool, dry place','置阴凉干燥处保存'],['Store in a cool place','置阴凉处保存'],
    ['Store in a tightly closed container','密封保存'],['Keep container tightly closed','保持容器密闭'],
    ['Keep in the original package','置于原包装中保存'],['Read the package insert before use','使用前请阅读说明书']
  ];
  const aliasesEN=[
    ['Active ingredients','活性成分'],['Active ingredient(s)','活性成分'],['Inactive ingredient','非活性成分'],
    ['Inactive ingredient(s)','非活性成分'],['Warning','警告'],['Use','用途'],['Allergy alert','过敏警示'],
    ['Liver warning','肝脏相关警告'],['Stomach bleeding warning','胃出血警告'],
    ['Expiration date','有效期至'],['Exp','有效期至'],['Expires','有效期至'],['Qty','数量'],['Lot No','批号'],['Lot number','批号'],['Lot','批号'],
    ['Mfg date','生产日期'],['Mfg','生产'],['OTC','非处方药'],['NDC','美国国家药品编码'],
    ['Rx','处方'],['Tablet','片剂'],['Capsule','胶囊'],['Softgels','软胶囊'],['Softgel','软胶囊'],
    ['Caplet','胶囊形片剂'],['Caplets','胶囊形片剂'],['Chewable tablet','咀嚼片'],['Film-coated tablet','薄膜衣片'],
    ['Paracetamol','对乙酰氨基酚'],['HCl','盐酸盐'],['Extended release','缓释'],['Delayed release','迟释'],
    ['Store in a cool dry place','置阴凉干燥处保存'],['Do not ingest','请勿吞服'],
    ['Keep this and all drugs out of the reach of children','请将本品和所有药品放在儿童不能接触的地方']
  ];
  const aliasesZH=[
    ['成分','Ingredients'],['有效成分','Active ingredient'],['适应证','Indications'],['储存','Storage'],
    ['生产批号','Batch number'],['产品批号','Batch number'],['生产厂家','Manufacturer'],['制造商','Manufacturer'],
    ['药品通用名称','Generic drug name'],['药品说明书','Drug package insert'],['生产地址','Manufacturing address'],
    ['颗粒','Granules'],['胶囊剂','Capsules'],['口服溶液剂','Oral solution'],['糖浆剂','Syrup'],
    ['乳膏剂','Cream'],['凝胶剂','Gel'],['外用','External use'],['仅限外用','For external use only'],
    ['严禁内服','Do not take by mouth'],['禁止口服','Do not take by mouth'],['不可冷冻','Do not freeze'],
    ['不得冷冻','Do not freeze'],['切勿冷冻','Do not freeze'],['请勿吞服','Do not swallow'],
    ['请将本品放在儿童不能接触的地方','Keep this product out of reach of children'],
    ['密闭保存','Store in a closed container'],['遮光，密封保存','Protect from light and store in a tightly closed container'],
    ['密封，置阴凉干燥处','Store in a tightly closed container in a cool, dry place'],
    ['避光','Protect from light'],['遮光','Protect from light'],['密封','Seal tightly'],['冷藏','Keep refrigerated']
  ];
  const key=s=>s.toLowerCase().replace(/[ \t]+/g,' ');
  const pairs=[...base,...instructions];
  const en=new Map([...pairs,...aliasesEN].map(([a,b])=>[key(a),b]));
  const zh=new Map([...pairs.map(([a,b])=>[b,a]),...aliasesZH]);
  // Additional complete names only. These must not enable arbitrary ingredient/form combinations.
  // References and exact-string fixtures live in tests/bilingual09.cjs.
  const labels=[
    ['Alprazolam tablets','阿普唑仑片'],['Estradiol valerate tablets','戊酸雌二醇片'],
    ['Escitalopram oxalate tablets','草酸艾司西酞普兰片'],['Huperzine A tablets','石杉碱甲片'],
    ['Alprazolam','阿普唑仑'],['Estradiol valerate','戊酸雌二醇'],
    ['Escitalopram oxalate','草酸艾司西酞普兰'],['Huperzine A','石杉碱甲'],
    ['Enteric-coated aspirin','肠溶阿司匹林'],['Aspirin enteric-coated tablets','阿司匹林肠溶片'],
    ['Ibuprofen extended-release capsules','布洛芬缓释胶囊'],
    ['Cetirizine hydrochloride','盐酸西替利嗪'],['Metformin hydrochloride','盐酸二甲双胍'],
    ['Cetirizine hydrochloride tablets','盐酸西替利嗪片'],['Metformin hydrochloride tablets','盐酸二甲双胍片'],
    ['Oral tablets','口服片剂'],['Oral capsules','口服胶囊'],['Topical cream','外用乳膏'],
    ['Pain reliever/fever reducer','镇痛药/退热药'],['Pain reliever/diuretic/antihistamine','镇痛药/利尿药/抗组胺药'],
    ['Active ingredient (in each tablet)','每片中的活性成分'],['Active ingredient (in each capsule)','每粒胶囊中的活性成分'],
    ['Active ingredient (in each caplet)','每片胶囊形片剂中的活性成分'],
    ['Tamper-evident seal','防拆封口'],['Child-resistant cap','儿童防护盖'],
    ['For oral use','供口服'],['For external use','供外用'],['For topical use','供局部使用'],
    ['For single use only','仅限单次使用'],['Read the package insert carefully','请仔细阅读说明书'],
    ['See package insert for details','详见说明书'],['See carton','见外盒'],['See label','见标签'],
    ['Product information','产品信息'],['Packaging material','包装材料'],['Manufacturing site','生产场地'],
    ['Registration number','注册证号'],['Postal code','邮政编码'],['Fax','传真'],['Website','网址'],
    ['Country of origin','原产国'],['Distributor','经销企业'],['Sample box','样盒'],
    ['Storage temperature','贮藏温度'],['Expiration','到期日'],['Date of manufacture','制造日期']
  ];
  // Keep line-only phrases out of partial matches (e.g. a fragment of a warning).
  const completeEN=new Map(labels.map(([a,b])=>[key(a),b]));
  const completeZH=new Map(labels.map(([a,b])=>[b,a]));
  for(const [a,b] of [
    ['Enteric coated aspirin','肠溶阿司匹林'],['Enteric coated tablets','肠溶片'],
    ['Film coated tablets','薄膜衣片'],['Extended release tablets','缓释片'],
    ['Paracetamol tablets','对乙酰氨基酚片'],['Paracetamol capsules','对乙酰氨基酚胶囊'],
    ['Pain reliever / fever reducer','镇痛药/退热药'],['Pain reliever and fever reducer','镇痛药和退热药'],
    ['Cetirizine HCl','盐酸西替利嗪'],['Metformin HCl','盐酸二甲双胍'],
    ['Batch No','批号'],['Product lot number','产品批号'],['Mfr','生产商'],['Net wt','净重'],
    ['Alcohol-free','不含酒精'],['Sugar-free','无糖'],['Gluten-free','不含麸质']
  ])completeEN.set(key(a),b);
  for(const [a,b] of [
    ['邮编','Postal code'],['药品上市许可持有人','Marketing authorization holder'],
    ['执行标准','Applicable standard'],['包装数量','Package quantity'],['贮存','Storage'],
    ['有效期限','Shelf life'],['详见包装','See packaging for details'],['药品批准文号','Drug approval number'],
    ['请仔细阅读说明书并在医师指导下使用','Read the package insert carefully and use under a physician’s guidance'],
    ['严禁用于食品和饲料加工','Use in food and animal feed processing is strictly prohibited']
  ])completeZH.set(a,b);
  // Complete bilingual generic names. Source URLs are in tests/generic09.json.
  // Never combine these entries with dosage forms, qualifiers, or product names.
  const generics=[
    ["Levofloxacin Hydrochloride Tablets","盐酸左氧氟沙星片"],
    ["Erythromycin Ethylsuccinate Tablets","琥乙红霉素片"],
    ["Glipizide","格列吡嗪"],
    ["Abrocitinib","阿布昔替尼"],
    ["Cephalexin","头孢氨苄"],
    ["Cefuroxime Axetil","头孢呋辛酯"],
    ["Bupropion Hydrochloride","盐酸安非他酮"],
    ["Carbamazepine","卡马西平"],
    ["Albuterol Sulfate","硫酸沙丁胺醇"],
    ["Heparin Sodium","肝素钠"],
    ["Abiraterone Acetate","醋酸阿比特龙"],
    ["Ondansetron","昂丹司琼"],
    ["Linagliptin","利格列汀"],
    ["Dapagliflozin","达格列净"],
    ["Lemborexant","莱博雷生"],
    ["Metolazone","美托拉宗"],
    ["Ivabradine","伊伐布雷定"],
    ["Glycopyrrolate","格隆溴铵"],
    ["Doxycycline Hyclate","盐酸多西环素"],
    ["Sodium Sulfacetamide","磺胺醋酰钠"],
    ["Arformoterol Tartrate","酒石酸阿福特罗"],
    ["Duloxetine","度洛西汀"],
    ["Ergocalciferol","麦角钙化醇"],
    ["Etravirine","依曲韦林"]
  ];
  const genericEN=new Map(generics.map(([a,b])=>[key(a),b]));
  const genericZH=new Map(generics.map(([a,b])=>[b,a]));
  genericEN.set('bupropion hcl','盐酸安非他酮');
  genericEN.set('sulfacetamide sodium','磺胺醋酰钠');
  // Whole printed lines only. No token substitution in negative or qualified text.
  const fixed=[
    ['Shake well before using','使用前充分摇匀'],
    ['Keep in original package','保留在原包装内'],
    ['Do not crush, split, or chew the tablets','请勿压碎、掰开或咀嚼药片'],
    ['Do not crush or chew','请勿压碎或咀嚼'],
    ['Made in Ireland','爱尔兰制造'],['Made in China','中国制造'],
    ['With dose indicator','配有剂量指示器'],['Affix label here','在此处粘贴标签'],
    ['This package is child-resistant','此包装具有防止儿童开启的设计'],
    ['Not a child-resistant package','本包装不具备防止儿童开启的设计'],
    ['Dispense in a child-resistant container','请使用可防止儿童开启的容器配发'],
    ['Multiple dose vial','多剂量药瓶'],['For oral inhalation only','仅供经口吸入'],
    ['Protect from light and moisture','避光防潮'],
    ['Keep out of reach of children','请置于儿童接触不到的地方']
  ];
  const fixedEN=new Map(fixed.map(([a,b])=>[key(a),b]));
  const fixedZH=new Map(fixed.map(([a,b])=>[b,a]));
  const unitsEN=new Map(Object.entries({mg:'毫克',mcg:'微克','μg':'微克','µg':'微克',g:'克',kg:'千克',mL:'毫升',ml:'毫升',L:'升',IU:'国际单位'}));
  const unitsZH=new Map(Object.entries({'毫克':'mg','微克':'mcg','克':'g','千克':'kg','毫升':'mL','升':'L','国际单位':'IU'}));
  const measure='(?:mg|mcg|µg|μg|g|kg|mL|ml|L|IU|毫克|微克|克|千克|毫升|升|国际单位)';
  const qty=new RegExp('^([0-9]+(?:[.][0-9]+)?) *('+measure+')(?: */ *(?:([0-9]+(?:[.][0-9]+)?) *)?('+measure+'|袋|支|片|粒|瓶|板|盒))?$','u');
  const packs={片:'tablet',粒:'unit',支:'unit',板:'blister',瓶:'bottle',盒:'box',袋:'sachet',包:'packet',贴:'patch',枚:'unit'};
  const counts={tablets:'片',capsules:'粒胶囊',caplets:'片胶囊形片剂',softgels:'粒软胶囊',sachets:'袋',bottles:'瓶',patches:'贴',packets:'包'};
  const pack=(v,n)=>v+(n==='1'?'':v==='box'||v==='patch'?'es':'s');
  function quantity(s,toEnglish){
    const m=qty.exec(s);
    if(!m)return '';
    const [,n,u,v,den]=m,dict=toEnglish?unitsZH:unitsEN;
    if(!dict.has(u)||(v&&/^0+(?:\.0+)?$/.test(v)))return '';
    if(den&&!(dict.has(den)||(toEnglish&&Object.hasOwn(packs,den)&&!v)))return '';
    if(den&&Object.hasOwn(packs,den))return n+u+' ('+dict.get(u)+') per '+packs[den];
    // Keep both quantities together in their original order and explain only the units.
    const units=dict.get(u)+(den?(toEnglish?'/':'／')+dict.get(den):'');
    return toEnglish?s+' ('+units+')':s+'（'+units+'）';
  }
  const ingredient=base.slice(base.findIndex(pair=>pair[0]==='Acetaminophen'),-1);
  function knownLine(s,toEnglish){
    const dict=toEnglish?zh:en;
    const word=toEnglish?s:key(s);
    const generic=(toEnglish?genericZH:genericEN).get(word);
    if(generic)return generic;
    const exact=dict.get(word)||(toEnglish?completeZH:completeEN).get(word);
    if(exact)return exact;
    if(toEnglish&&unitsZH.has(s))return unitsZH.get(s);
    if(!toEnglish&&unitsEN.has(s))return unitsEN.get(s);
    const value=quantity(s,toEnglish);
    if(value)return value;
    let m;
    if(toEnglish){
      // Only explicit package syntax, no inferred per-unit strengths or totals.
      if((m=/^([0-9]+(?:\.[0-9]+)? *(?:mg|mcg|µg|μg|g|mL|ml|毫克|微克|克|毫升)) *× *([1-9]\d{0,4}) *(片|粒|支|瓶|袋)(?: *× *([1-9]\d{0,4}) *(板|盒))?装?$/.exec(s))){
        if(m[4]&&m[5]==='板'&&!/片|粒/.test(m[3]))return '';
        return (quantity(m[1],true)||m[1])+' × '+m[2]+' '+pack(packs[m[3]],m[2])+(m[4]?' × '+m[4]+' '+pack(packs[m[5]],m[4]):'');
      }
      if((m=/^每瓶装 *(\d+(?:\.\d+)? *(?:克|毫升|g|mL))，每盒装 *([1-9]\d{0,4}) *瓶$/.exec(s)))return (quantity(m[1],true)||m[1])+' per bottle, '+m[2]+' '+pack('bottle',m[2])+' per box';
      if((m=/^铝塑包装，每盒 *([1-9]\d{0,4}) *片$/.exec(s)))return 'Aluminum-plastic packaging, '+m[1]+' '+pack('tablet',m[1])+' per box';
      if((m=/^每(盒|瓶|袋|板)装? *([1-9]\d{0,4}) *(片|粒|支|袋|瓶)$/.exec(s))&&m[1]!==m[3])return m[2]+' '+pack(packs[m[3]],m[2])+' per '+packs[m[1]];
      if((m=/^(\d+(?:\.\d+)? *(?:克|毫升|毫克|微克))装$/.exec(s)))return quantity(m[1],true)+' pack';
      if((m=/^(\d+) *(片|支|袋|板|瓶|盒|包|粒|贴|枚) *\/ *(板|盒|袋|瓶|包)$/.exec(s)))return m[1]+' '+pack(packs[m[2]],m[1])+' per '+packs[m[3]];
      if((m=/^(.+?) *× *(\d+) *(袋|瓶|支|盒|包)装?$/.exec(s))){
        const q=quantity(m[1].trim(),true);
        if(q)return q+' × '+m[2]+' '+pack(packs[m[3]],m[2]);
      }
      if((m=/^每(袋|支|片|粒|瓶|盒|包)装? *(.+)$/.exec(s))){
        const q=quantity(m[2],true);
        if(q&&!m[2].includes('/'))return q+' per '+packs[m[1]];
      }
      if((m=/^(\d+) *(片|支|袋|板|瓶|盒|包|粒|贴|枚)(?: *× *(\d+) *(板|盒|瓶|袋|包))?装?$/.exec(s))){
        return m[1]+' '+pack(packs[m[2]],m[1])+(m[3]?' × '+m[3]+' '+pack(packs[m[4]],m[3]):'');
      }
      if((m=/^(\d+) *(个月|月|年|天)$/.exec(s)))return m[1]+' '+pack(m[2]==='年'?'year':m[2]==='天'?'day':'month',m[1]);
      if((m=/^(?:在|置于)?(\d+(?:\.\d+)?(?:°C|℃))(以下|以下的环境)保存$/.exec(s)))return 'Store at or below '+m[1];
      if((m=/^(?:在|置于)?(\d+(?:\.\d+)?(?:°C|℃)) *(?:至|–|~|-) *(\d+(?:\.\d+)?(?:°C|℃)) *保存$/.exec(s)))return 'Store at '+m[1]+' to '+m[2];
      if((m=/^国药准字 *([HZJS]\d{8})$/.exec(s)))return 'Chinese drug approval number '+m[1];
    }else{
      if((m=/^Store at (\d+(?:\.\d+)?) *([-–]) *(\d+(?:\.\d+)? *(?:°C|°F|℃))$/i.exec(s)))return '在'+m[1]+m[2]+m[3]+'保存';
      if((m=/^(\d+) *(tablets|capsules|caplets|softgels|sachets|bottles|patches|packets)$/i.exec(s)))return m[1]+counts[key(m[2])];
      if((m=/^Store (at|below|above) (\d+(?:\.\d+)? *(?:°C|°F|℃))$/i.exec(s)))return '在'+({at:'',below:'低于',above:'高于'})[key(m[1])]+m[2]+'处保存';
      if((m=/^Store at (\d+(?:\.\d+)? *(?:°C|°F|℃)) *(?:to|–|-) *(\d+(?:\.\d+)? *(?:°C|°F|℃))$/i.exec(s)))return '在'+m[1]+'至'+m[2]+'保存';
      if((m=/^NDC[ :#]*(\d{4}-\d{4}-\d{2}|\d{5}-\d{3}-\d{2}|\d{5}-\d{4}-\d)$/i.exec(s)))return '美国国家药品编码 '+m[1];
    }
    if((m=/^(LOT(?: NO\.?)?|BATCH(?: NO\.?)?|EXP\.?|EXPIRY DATE|EXPIRATION DATE|MFG(?: DATE)?|生产日期|批号|产品批号|有效期至)[ ：:]+([A-Z0-9][A-Z0-9./-]{1,30})$/i.exec(s))&&/\d/.test(m[2])){
      const f=toEnglish?zh.get(m[1]):/^(lot|batch)/i.test(m[1])?'批号':/^exp/i.test(m[1])?'有效期至':'生产日期';
      if(f)return f+' '+m[2];
    }
    for(const [name,cname] of ingredient){
      if(toEnglish&&s.startsWith(cname)){
        const tail=s.slice(cname.length).trim();
        const form={'片':'Tablets','片剂':'Tablets','胶囊':'Capsules','颗粒':'Granules','口服溶液':'Oral solution','混悬液':'Suspension','乳膏':'Cream','软膏':'Ointment','糖浆':'Syrup','凝胶':'Gel','缓释胶囊':'Extended-release capsules','咀嚼片':'Chewable tablets'};
        if(Object.hasOwn(form,tail))return name+' '+form[tail].toLowerCase();
        const q=quantity(tail,true);if(q)return name+' '+q;
      }
      if(!toEnglish&&s.toLowerCase().startsWith(key(name)+' ')){
        const tail=s.slice(name.length).trim(),q=quantity(tail,false);
        if(q)return cname+' '+q;
        if(/^(tablets?|capsules?|oral solution|oral suspension|extended-release tablets|chewable tablets)$/i.test(tail))return cname+en.get(key(tail));
      }
    }
    return '';
  }
  // Terms are exact contiguous spans. Do not extract an affirmative fragment from a negative instruction.
  const glossaryEN=[...en.entries()].filter(([w])=>!/[.,]|\b(use|not|only|keep|stop|avoid|store|protect|warning|free|read|non-drowsy)\b/.test(w))
    .sort((a,b)=>b[0].length-a[0].length);
  const glossaryZH=[...zh.entries()].filter(([w])=>w.length>1&&!/[，。、]|请|禁|不|勿|仅|服用|不能/.test(w))
    .sort((a,b)=>b[0].length-a[0].length);
  function termsFor(s,toEnglish){
    const spans=[],sample=toEnglish?s:s.toLowerCase();
    for(const [term,translation] of toEnglish?glossaryZH:glossaryEN){
      let start=0,i;
      while((i=sample.indexOf(term,start))>=0){
        const end=i+term.length;start=end;
        if(!toEnglish&&(/[a-z0-9]/.test(sample[i-1]||'')||/[a-z0-9]/.test(sample[end]||'')))continue;
        if(spans.some(x=>i<x.end&&end>x.i))continue;
        spans.push({i,end,source:s.slice(i,end),translation});break;
      }
    }
    return spans.sort((a,b)=>a.i-b.i).slice(0,6).map(({source,translation})=>({source,translation}));
  }
  const uncertainNumber=/\d\s+\d|\d[,，。．·]\d|\d\.\.|\.\.|(?:^|[^0-9])\.\d|\d\s+\.|\d\.\s+\d|\d[OoIl]\d|[0-9][OoIl]+\s*(?:mg|g|ml|μg|mcg)|[０-９]|[OoIl]\d+\s*(?:mg|g|ml|μg|mcg)/i;
  const negative=/\b(?:no|not|never|without|unless|if|except|only|avoid|stop|dont|don['’]t|must|caution|warning|warnings|allergy|before|after|consult|ask|contraindications?|children|pregnan\w*|breastfeeding|exceed|take|taking|daily|dose|doses|dosing|hours?|times|repeat|swallow|chew|use|discard|keep|store|shake|apply)\b|不|无|非|禁|忌|限|仅|勿|慎|严|警|停|前|后|过敏|遵|医师|药师|孕|哺乳|儿童|小儿|如果|除外|每日|每次|一天|一日|服用|小时|用量|过量/i;
  function explain(input){
    const raw=typeof input==='string'?input:'';
    const toEnglish=/[\u3400-\u9fff]/.test(raw);
    const answer=(kind,translation='',terms=[],reason='')=>({target:toEnglish?'en':'zh',kind,translation,terms,reason});
    const hold=why=>answer('hold','',[],why);
    if(raw.length>320)return hold('long');
    if(!raw.trim())return answer('none');
    if(/[<>\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/.test(raw))return hold('format');
    const s=raw.trim().replace(/[。.]$/,'').trim();
    if(/(?:^|[^0-9])(?:[oOiIlL]\d|\d+[oOiIlL]\d)\d* *(?:[µμ]g|mcg|mg|kg|mL|ml|IU|g|片|粒|支|袋|瓶)/u.test(s))return hold('digits');
    if(uncertainNumber.test(s))return hold('digits');
    if(/[。.]\s*[。.]$/.test(raw.trim()))return hold('format');
    // Allow intervals only when their direction and scale are unambiguous.
    const temps=s.match(/°[CF]|℃|℉/gi);
    if(temps){
      const scales=new Set(temps.map(u=>/F|℉/i.test(u)?'F':'C'));
      const values=s.match(/[0-9]+(?:[.][0-9]+)?/g)||[];
      if(scales.size>1||values.length>2||(values.length===2&&Number(values[0])>=Number(values[1])))return hold('range');
    }
    const header=/^【([^【】]+)】$/.exec(s);
    const clean=header?header[1]:s.replace(/[:：]$/,'').trim();
    // Match only the full, unwrapped line for new instructions and pack descriptions.
    let translation=(toEnglish?fixedZH:fixedEN).get(toEnglish?s:key(s));
    let hit;
    if(!translation&&!toEnglish){
      if((hit=/^([1-9]\d{0,5}) +(per box|metered inhalations|film-coated tablets)$/i.exec(s))){
        const count=hit[1],unit=key(hit[2]);
        translation=unit==='per box'?'每盒'+count+'个':count+(unit==='metered inhalations'?'次定量吸入':'片薄膜衣片');
      }else if((hit=/^(\d+(?:\.\d+)?) *(mg|mcg|µg|μg|g) +per +(\d+(?:\.\d+)?) *(mL|ml|L)$/u.exec(s))){
        if(/^0+(?:\.0+)?$/.test(hit[3]))return hold('digits');
        translation=s+'（'+unitsEN.get(hit[2])+'／'+unitsEN.get(hit[4])+'）';
      }else if((hit=/^([1-9]\d{0,4}) +[x×] +(\d+(?:\.\d+)? *(?:mL|ml|L))$/.exec(s))){
        translation=hit[1]+' × '+quantity(hit[2],false);
      }else if(/^\d+(?:\.\d+)? *%$/.test(s))translation=s+' · 百分比';
    }
    if(!translation)translation=knownLine(clean,toEnglish);
    if(!translation){
      const parts=/^(?:【([^【】]+)】|([^：:]+)[:：])\s*(.+)$/.exec(s);
      if(parts){
        const title=(parts[1]||parts[2]).trim(),content=parts[3].trim();
        if(/^(?:成份|成分|活性成分|药品名称|通用名称|规格|包装|净含量|净重|贮藏|储存|有效期|警告|批准文号|active ingredients?|strength|net contents|net weight|storage|warnings?|drug name|qty|quantity)$/i.test(title)){
          const field=knownLine(title,toEnglish),value=knownLine(content,toEnglish);
          if(toEnglish&&/^(?:规格|净含量|净重)$/.test(title)&&/^[0-9]+(?:\.[0-9]+)? *(?:mg|mcg|µg|μg|g|kg|mL|ml|L|IU)$/.test(content))translation=field+' · '+content;
          const genericField=(toEnglish?genericZH:genericEN).has(toEnglish?content:key(content));
          if(genericField&&!/^(?:成份|成分|活性成分|药品名称|通用名称|active ingredients?|drug name)$/i.test(title))return hold('context');
          const newLabel=toEnglish?completeZH.has(content):completeEN.has(key(content));
          // A newly recognized name can complete only an explicit ingredient or name field.
          const compatible=!newLabel||/^(成份|成分|活性成分|药品名称|通用名称|active ingredients?|drug name)$/i.test(title)&&
            /^(?:阿普唑仑|戊酸雌二醇|草酸艾司西酞普兰|石杉碱甲|盐酸西替利嗪|盐酸二甲双胍|Alprazolam|Estradiol valerate|Escitalopram oxalate|Huperzine A|Cetirizine (?:HCl|hydrochloride)|Metformin (?:HCl|hydrochloride))(?:片| tablets)?$/i.test(content);
          if(field&&value&&compatible)translation=title==='批准文号'&&content.startsWith('国药准字')?value:field+' · '+value;
        }
      }
    }
    if(translation){
      const tokens=x=>(x.match(/[0-9]+(?:[.][0-9]+)?/g)||[]).join('|');
      if(tokens(raw)!==tokens(translation))return hold('digits');
      return answer('full',translation);
    }
    if(/\b(?:crush|split|inhalation|child-resistant|nor|until|otherwise|contains no)\b|如果|除非|不可|不得|禁止|无论|不具备/i.test(s))return hold('context');
    if(/(?:^|[^a-z])(?:no|non|zero|free)(?=[a-z])|(?:free|absent)\s*$/i.test(s)||negative.test(s)||/未|别|免|切勿|没有|不得|\b(?:free|freeof|non|neither|excluded?|excluding|absent|absence|zero|doesn['’]?t|isn['’]?t|containsno|lacks?|nor|prohibited|should|cannot|could|may|warning|avoidance)\b/i.test(s))return hold('context');
    if(/\d/.test(s)){
      const stripped=s.replace(/\b(?:[0-9]+(?:\.\d+)?) *(?:mg|mcg|µg|μg|g|kg|ml|mL|L|IU)(?![a-zA-Z])/g,'');
      if(/\d/.test(stripped)||/[\/／]|\bor\b|(?:mg|mcg|µg|μg)\s*\+/i.test(s)||(s.match(/\d+(?:\.\d+)?/g)||[]).length>1)return hold('digits');
    }
    const terms=termsFor(s,toEnglish);
    return terms.length?answer('terms','',terms):answer('none');
  }
  const api=Object.freeze({explain});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.METranslate=api;
})(globalThis);
