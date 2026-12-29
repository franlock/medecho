/* Local camera only. A session owns one stream and releases it before any handoff. */
(function(scope) {
  'use strict';

function sharpness(data, w, h) {
  if (!data || w < 5 || h < 5) return 0;
  // Keep the low end continuous: distant text on a flat background
  // can occupy only a few percent of a camera thumbnail.
  const step=w*4;let acc=0,n=0;
  const yAt=i=>(77*data[i]+150*data[i+1]+29*data[i+2])/256;
  const mx=Math.max(1,Math.floor(w*.07)),my=Math.max(1,Math.floor(h*.07));
  for(let y=my;y<h-my;y+=2)for(let x=mx;x<w-mx;x+=2){
    const i=(y*w+x)*4;
    const m=yAt(i),l=yAt(i-4),r=yAt(i+4),u=yAt(i-step),d=yAt(i+step);
    const contrast=Math.abs(l-r)+Math.abs(u-d);
    // Require both an edge and local high frequencies. Limit isolated noise.
    const fine=Math.abs(4*m-l-r-u-d);
    acc+=Math.min(80,Math.max(0,fine-7),Math.max(0,contrast-8));
    n++;
  }
  return n<12?0:acc/(acc+2*n);
}

  function makeLatch() {
    const seen = new Set();
    let pending='', time=-1;
    function reset() { pending=''; time=-1; }
    function observe(codes,now) {
      if(codes.length!==1){reset();return codes.length?'many':'empty'}
      const code=codes[0];
      if(seen.has(code)){reset();return 'repeat'}
      if(pending!==code || now-time>1100 || now<time){pending=code;time=now;return 'hold'}
      if(now-time<100)return 'hold';
      reset();seen.add(code);return 'added';
    }
    return {observe, reset, clear(){reset();seen.clear()}, get size(){return seen.size}};
  }
  const highlight=typeof module==='object'&&module.exports?
    require('./quality.js').labelHighlight:labelHighlight;

  // Compare against the best frame, independent of the first-frame motion
  // guard. Only count newly washed-out patches, not fixed white packaging.
  function washout(light,other,w,h){
    const pad=Math.max(2,Math.round(Math.min(w,h)*.06));
    let lost=0;
    for(let y=pad;y<h-pad;y+=2)for(let x=pad;x<w-pad;x+=2){
      const i=y*w+x;
      if(light[i]>=248&&other[i]<229&&light[i-2]>=244&&light[i+2]>=244&&
         light[i-2*w]>=244&&light[i+2*w]>=244)lost++;
    }
    return lost*4/(w*h);
  }
  function measure(pixels,w,h,prior) {
    let total=0, clipped=0, edge=0, changed=0;
    const count=w*h,luma=new Uint8Array(count);
    for(let i=0;i<count;i++) {
      const j=i*4;
      const v=luma[i]=(77*pixels[j]+150*pixels[j+1]+29*pixels[j+2])>>8;
      total+=v;
      if(v>249)clipped++;
      if((i%w>0&&Math.abs(v-luma[i-1])>28)||(i>=w&&Math.abs(v-luma[i-w])>28))edge++;
      if(prior&&Math.abs(v-prior[i])>28)changed++;
    }
    const spot={};
    const status=total/count<52?'dark':clipped/count>.84&&edge/count<.006?'bright':
      changed/count>.27?'moving':clipped/count<.55&&highlight(luma,w,h,spot)?'glare':
      edge/count<.018?'soft':'aim';
    return {status,luma,spot};
  }

  // A translated thumbnail check rejects unrelated views without claiming
  // that visually similar boxes identify the same medicine.
  function viewScore(a,b,n=64) {
    if(a.length!==n*n||b.length!==n*n)return 0;
    let best=0;
    for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++){
      let sx=0,sy=0,xx=0,yy=0,xy=0,m=0;
      for(let y=8;y<n-8;y++)for(let x=8;x<n-8;x++){
        const u=a[y*n+x],v=b[(y+dy)*n+x+dx];
        sx+=u;sy+=v;xx+=u*u;yy+=v*v;xy+=u*v;m++;
      }
      const va=xx-sx*sx/m,vb=yy-sy*sy/m;
      if(Math.min(va,vb)>m*64)best=Math.max(best,(xy-sx*sy/m)/Math.sqrt(va*vb));
    }
    return best;
  }

  // Match a fixed central print region directly to the initial image, never
  // to an accumulated mosaic. Saturated areas may move independently.
  function registerPrint(base,next,prev={dx:0,dy:0,z:1}){
    const n=96, coords=new Int16Array(n);
    let best={dx:prev.dx,dy:prev.dy,z:prev.z,r:-1};
    // Suppress subpixel aliasing and the shoulders of moving highlights.
    function soften(a){
      const out=new Uint8Array(a.length),mask=new Uint8Array(a.length);
      for(let i=97;i<a.length-97;i++){
        const q=a[i-97]+a[i-96]+a[i-95]+a[i-1]+a[i]+a[i+1]+a[i+95]+a[i+96]+a[i+97];
        out[i]=Math.round(q/9);
        if(q>=2241&&i>480&&i<a.length-480)for(let y=-2;y<=2;y++)mask.fill(1,i+y*96-3,i+y*96+4);
      }
      for(let i=0;i<a.length;i++)if(mask[i])out[i]=255;
      return out;
    }
    base=soften(base);next=soften(next);
    function search(cx,cy,z,radius,step){
      for(let x=0;x<n;x++)coords[x]=Math.round(47.5+(x-47.5)*z);
      for(let dy=cy-radius;dy<=cy+radius;dy+=step)for(let dx=cx-radius;dx<=cx+radius;dx+=step){
        if(Math.abs(dx)>9||Math.abs(dy)>9)continue;
        let a=0,b=0,aa=0,bb=0,ab=0,k=0;
        for(let y=15;y<81;y+=2){
          const j=(coords[y]+dy)*n+dx;
          for(let x=15;x<81;x+=2){
            const u=base[y*n+x],v=next[j+coords[x]];
            if(u>=247||v>=247)continue;
            a+=u;b+=v;aa+=u*u;bb+=v*v;ab+=u*v;k++;
          }
        }
        if(k<150)continue;
        const va=aa-a*a/k,vb=bb-b*b/k;
        if(Math.min(va,vb)<k*90)continue;
        const r=(ab-a*b/k)/Math.sqrt(va*vb);
        const merit=r-.012*Math.hypot(dx-prev.dx,dy-prev.dy)-.35*Math.abs(z-prev.z);
        if(merit>(best.merit??-1))best={r,dx,dy,z,merit};
      }
    }
    for(const z of [1,.96,1.04,.92,1.08])search(prev.dx,prev.dy,z,4,2);
    const coarse=best;
    for(const z of [coarse.z,coarse.z-.02,coarse.z+.02])search(coarse.dx,coarse.dy,z,1,1);
    return best;
  }
  // Evaluate the same 3x3 label regions in original frames. A moving white
  // patch only counts where another view actually exposes contrast.
  function regionScores(images,poses){
    const grid=Array.from({length:9},()=>images.map(()=>({lost:0,detail:0})));
    for(let y=12;y<84;y++)for(let x=12;x<84;x++){
      const row=grid[Math.floor((y-12)/24)*3+Math.floor((x-12)/24)];
      const values=poses.map(({dx,dy,z},i)=>{
        const at=v=>Math.round(47.5+(v-47.5)*z);
        const a=images[i],j=(at(y)+dy)*96+at(x)+dx;
        const edge=Math.abs(a[j-1]-a[j+1])+Math.abs(a[j-96]-a[j+96]);
        row[i].detail+=Math.min(100,Math.max(0,edge-20));
        return {value:a[j],edge};
      });
      if(values.some(p=>p.value<222&&p.edge>30)){
        values.forEach((p,i)=>{if(p.value>=247&&p.edge<15)row[i].lost++});
      }
    }
    return grid.map((row,tile)=>{
      const rank=p=>p.detail-100*p.lost;
      let source=0;
      row.forEach((p,i)=>{if(rank(p)>rank(row[source]))source=i});
      return {tile,source,lost:row.map(p=>p.lost),gain:Math.max(...row.map(p=>p.lost))-row[source].lost};
    });
  }
  // Opposite halves of one coarse cell can be washed out in different
  // frames. Score directional evidence in 12px cells, never blending pixels.
  // Require actual dark edges opposite a flat, bright neighbourhood.
  function clearRegions19(images,poses,display=false){
    const n=images.length,parts=[];
    if(n<2||n!==poses.length||images.some(a=>a.length!==9216)||
      poses.some(p=>!(p.r>=.65)))return parts;
    const coords=poses.map(({dx,dy,z})=>{
      const axis=Array.from({length:96},(_,x)=>Math.round(47.5+(x-47.5)*z));
      return {x:axis.map(x=>x+dx),y:axis.map(y=>y+dy)};
    });
    const dark=new Uint8Array(n),bright=new Uint8Array(n);
    // Only the final local magnifier scans overlapping windows. Leave
    // tracking, frame ranking, match gates and OCR on the original grid.
    const step=display?6:12;
    for(let v=12;v<=72;v+=step)for(let u=12;u<=72;u+=step){
      const lost=Array(n).fill(0),seen=Array(n).fill(0);
      for(let y=v;y<v+12;y++)for(let x=u;x<u+12;x++){
        let ink=false,washed=false;
        for(let i=0;i<n;i++){
          dark[i]=bright[i]=0;
          const px=coords[i].x[x],py=coords[i].y[y];
          if(px<1||px>94||py<1||py>94)continue;
          const a=images[i],j=py*96+px,t=a[j];
          if(t>=236&&Math.min(a[j-1],a[j+1],a[j-96],a[j+96])>=232&&
             Math.abs(a[j-1]-a[j+1])+Math.abs(a[j-96]-a[j+96])<16){
            bright[i]=1;washed=true;
          }else if(t<210&&Math.abs(a[j-1]-a[j+1])+Math.abs(a[j-96]-a[j+96])>42){
            dark[i]=1;ink=true;
          }
        }
        if(ink&&washed)for(let i=0;i<n;i++){lost[i]+=bright[i];seen[i]+=dark[i]}
      }
      let source=0;
      for(let i=1;i<n;i++)if(seen[i]-lost[i]>seen[source]-lost[source])source=i;
      const gain=Math.min(seen[source],Math.max(...lost)-lost[source]);
      if(gain>=5)parts.push({tile:Math.floor((v-6)/24)*3+Math.floor((u-6)/24),
        cx:u+6,cy:v+6,source,gain,lost});
    }
    return parts.sort((a,b)=>b.gain-a.gain);
  }

  // Count written Chinese quantities and instructions as sensitive even
  // without Arabic digits. Never use them as the common title of two views.
  function sensitive14(l){
    // Normalization is for risk detection only. pairCheck compares the
    // original strings, including their punctuation, case and units.
    const s=l.text.normalize('NFKC').replace(/[\u200b-\u200f\ufeff]/gu,'');
    const zh=s.replace(/[\s·\-‐‑‒–—]/gu,'');
    if(/[慎禁忌勿莫不未请請服饭飯嚴严警每隔無无切勿]|毫克|毫升|微克|用量|一天|早晚|过敏|過敏|儿童|兒童|幼儿|幼兒|孕妇|孕婦|频次|頻次|遵医|遵醫|外用|内用|內用|用药|用藥|用法|注意|避免|停用|拒绝|远离|遠離|限用|仅供|僅供|口服|注射|喷雾|噴霧|睡前|餐前|餐后|餐後|清晨|夜间|夜間|早晨|傍晚|按需|適量|适量|上限|下限|最多|至少|剂量|劑量/u.test(zh))return true;
    if(/^[零〇○一二两兩三四五六七八九十百千万萬億亿半壹贰貳叁參肆伍陆陸柒捌玖拾佰仟点點分之又多几幾]+$/u.test(zh)||
      /[零〇○一二两兩三四五六七八九十百千万萬億亿半壹贰貳叁參肆伍陆陸柒捌玖拾佰仟点點]+(?:微克|毫克|毫升|升|克|公克|公升|片|粒|支|瓶|袋|剂|劑|次|日|天|周|週|时|時|小時|小时|岁|歲|月|单位|單位|滴|喷|噴|包|丸|錠|锭|杯|勺|匙|管|贴|貼|盒|膠囊|胶囊|吸|揿|分鐘|分钟|年|晚|回|mg|ml|mcg|[μµ]g|iu|g|u)/iu.test(zh))return true;
    return /\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|half|halves|quarter[s]?|third[s]?|double|single|triple|once|twice|thrice|times?|hourly|hours?|daily|weekly|monthly|nightly|morning|evening|bedtime|days?|weeks?|months?|years?|before|after|with|without|every|as needed|prn|qd|qod|bid|tid|qid|qhs|stat|avoid|never|not|no|none|nor|do|don['’]?t|cannot|can['’]?t|mustn['’]?t|shouldn['’]?t|stop|take|only|warnings?|cautions?|danger|must|contraindicat\w*|allerg\w*|keep|out of reach|children|adults?|pregnan\w*|breastfeed\w*|external|internal|oral|topical|swallow|inject|apply|limit|maximum|minimum|exceed|doses?|dosage|drops?|spoonfuls?|teaspoons?|tablespoons?|units?|grams?|milligrams?|micrograms?|millilit(?:er|re)s?)\b|\b(?:[bqt]\.\s*i\.\s*d|q\.\s*d|q\.\s*o\.\s*d|p\.\s*r\.\s*n)\b/iu.test(s);
  }
  function disputed14(l){
    return l.conflict||l.multiple||l.edited||l.weak15||(l.second!==undefined&&l.second!==l.text);
  }
  // A suffix can be the only visible difference between two packages.
  // Check the entire printed line even if the suffix has its own box.
  // This veto never creates a match and never edits the original text.
  function variantMismatch23(a,b){
    const mark=/(?:^|[^a-z])(?:plus|forte|extra|max|jr|j[.]r[.]?|junior|kids?|infants?|child(?:ren)?|p(?:ae|e)diatric|adults?|duo|rapid|sr|xr|cr|er|xl|dr|mr)(?=$|[^a-z])|[+＋]|加量|增[强強]|加[强強]|[缓緩][释釋]|控[释釋]|[肠腸]溶|[儿兒]童|小[儿兒]|婴幼儿|嬰幼兒|成人/iu;
    const lines=rows=>rows.map(l=>l.text.trim()).filter(t=>mark.test(t.normalize('NFKC'))).sort();
    return JSON.stringify(lines(a))!==JSON.stringify(lines(b));
  }
  function pairCheck(a,b,score) {
    if(!(score>=.58))return 'scene';
    if(!a.length||!b.length)return 'empty';
    // Preserve punctuation, units, case and line boundaries. Even a missing
    // number is significant. An absent figure can never corroborate a value.
    const numeric=rows=>JSON.stringify(rows.filter(l=>sensitive14(l)||/[\p{N}%％]|(?:^|[^a-z])(?:m[gJl]|mcg|[μµ]g|iu|g|u)\b|毫克|微克|毫升|单位/iu.test(l.text))
      .map(l=>l.text.trim()).sort());
    if(numeric(a)!==numeric(b))return 'digits';
    if(variantMismatch23(a,b)||a.some(disputed14)||b.some(disputed14))return 'unlinked';
    const rank=l=>l.bbox?Math.min(l.bbox.x1-l.bbox.x0,l.bbox.y1-l.bbox.y0):0;
    const anchor=rows=>rows.filter(l=>!sensitive14(l)&&l.confidence>=85&&!l.conflict&&!l.extra&&!l.hint10&&
      !/(?:tablets?|capsules?|solution|warning|pharma|directions|company|laborator|ingredients|prescription|oral use|keep out|do not|store |label|sample|health|pharmaceutical|说明书|使用说明|有限公司|制药|药业|用于|请仔细|购买|成分|药品名称|注意事项)/iu.test(l.text)&&
      !/\p{N}/u.test(l.text)&&/(?:[a-z]{6}|[\p{Script=Han}]{3})/iu.test(l.text))
      .sort((x,y)=>rank(y)-rank(x)).map(l=>l.text.trim().toLowerCase());
    const aa=anchor(a),bb=anchor(b);
    if(!aa.length||!bb.length)return 'unlinked';
    // A matching brand above different generic names is insufficient.
    const onlyA=aa.some(t=>!bb.includes(t)),onlyB=bb.some(t=>!aa.includes(t));
    if(onlyA&&onlyB)return 'unlinked';
    // A shared brand footer, slogan or manufacturer cannot rescue a
    // conflicting first prominent name. Keep one-view inspection available.
    if(aa[0]!==bb[0])return 'unlinked';
    // Also veto differing short names, suffixes and formulation lines.
    // They can disprove a shared label but can never establish one.
    const secondary=rows=>rows.filter(l=>!l.extra&&!l.hint10&&l.confidence>=65&&
      /\p{L}/u.test(l.text)).map(l=>l.text.trim().toLowerCase());
    const left=secondary(a),right=secondary(b);
    if(left.some(t=>!right.includes(t))&&right.some(t=>!left.includes(t)))return 'unlinked';
    return 'review';
  }


  // Independently verify the unwashed print on both sides of each glare
  // patch. Count support across the field so a shared logo is insufficient.
  function samePrint20(a,b,p,q){
    let sum=0,good=0,blocks=0;
    const index=(x,y,t)=>96*(Math.round(47.5+(y-47.5)*t.z)+t.dy)+Math.round(47.5+(x-47.5)*t.z)+t.dx;
    for(let v=12;v<84;v+=24)for(let u=12;u<84;u+=24){
      let seen=0,match=0;
      for(let y=v;y<v+24;y++)for(let x=u;x<u+24;x++){
        const ai=index(x,y,p),bi=index(x,y,q),aa=a[ai],bb=b[bi];
        if(aa>=232||bb>=232)continue;
        const edge=(r,k)=>Math.abs(r[k-1]-r[k+1])+Math.abs(r[k-96]-r[k+96]);
        if(Math.max(edge(a,ai),edge(b,bi))<36)continue;
        seen++;
        if(Math.abs(aa-bb)<=24)match++;
      }
      if(seen>=18&&match>=.90*seen)blocks++;
      sum+=seen;good+=match;
    }
    return blocks>=4&&sum>=150&&good>=.94*sum;
  }
  // This function returns crop coordinates only. Never use its output to
  // authorize a photo, modify an OCR result or clear a conflict.
  function glareWitness20(state,score,readings,images,poses){
    if(state!=='digits'||!(score>=.78)||!images||!poses||
       poses.length!==images.length||poses.some(p=>!(p.r>=.80)))return null;
    // Exclude only standalone quantities from the additional title check.
    // Mixed names, warnings and instructions remain vetoes. Restrict the
    // preview to sources actually read before the original safety stop.
    const quantity=/^(?=.*\p{N})[\p{N}\s.,，．·。/×xX%％+–\-]+(?:mg|mj|mcg|[μµ]g|g|ml|iu|u|毫克|微克|毫升|片|粒|支|瓶|袋|盒|克)?$/iu;
    const used=readings.filter(a=>a.length);
    if(used.length<2||used.some((a,i)=>a!==readings[i]||variantMismatch23(used[0],a)))return null;
    const titles=used.map(a=>a.filter(l=>!quantity.test(l.text.trim())));
    let best=null;
    for(let i=1;i<used.length;i++)for(let j=0;j<i;j++){
      if(pairCheck(titles[j],titles[i],score)!=='review')return null;
      if(!samePrint20(images[j],images[i],poses[j],poses[i]))return null;
      const patches=clearRegions19([images[j],images[i]],[poses[j],poses[i]]);
      const patch=patches[0];
      if(patch&&patch.gain>=8&&(!best||patch.gain>best.gain)){
        best={...patch,source:patch.source?i:j,other:patch.source?j:i};
      }
    }
    return best;
  }
  // The display gate is independent of pairCheck. Validate shared print
  // outside saturated regions using both edge direction and intensity.
  function stablePrint21(a,b,p,q){
    const idx=(x,y,t)=>96*(Math.round(47.5+(y-47.5)*t.z)+t.dy)+Math.round(47.5+(x-47.5)*t.z)+t.dx;
    let seen=0,good=0,blocks=0,cols=0,rows=0;
    for(let v=0;v<3;v++)for(let u=0;u<3;u++){
      let count=0,match=0;
      for(let y=12+24*v;y<36+24*v;y++)for(let x=12+24*u;x<36+24*u;x++){
        const i=idx(x,y,p),j=idx(x,y,q);
        if(a[i]>=232||b[j]>=232)continue;
        // Ignore the halo around a moving clipped highlight, never a
        // change between two dark pixels. Require distributed support below.
        let halo=false;
        for(let dy=-3;dy<=3&&!halo;dy++)for(let dx=-3;dx<=3;dx++){
          const k=dy*96+dx;
          if((a[i+k]>=245&&b[j+k]<225)||(b[j+k]>=245&&a[i+k]<225)){halo=true;break}
        }
        if(halo)continue;
        const ax=a[i-1]-a[i+1],ay=a[i-96]-a[i+96];
        const bx=b[j-1]-b[j+1],by=b[j-96]-b[j+96];
        if(Math.max(Math.abs(ax)+Math.abs(ay),Math.abs(bx)+Math.abs(by))<36)continue;
        count++;
        if(Math.abs(a[i]-b[j])<=20&&Math.abs(ax-bx)+Math.abs(ay-by)<=34&&ax*bx+ay*by>0)match++;
      }
      if(count>=18&&match>=.90*count){blocks++;cols|=1<<u;rows|=1<<v}
      if(count>=30&&match<.60*count)return false;
      seen+=count;good+=match;
    }
    return blocks>=4&&(cols&5)===5&&(rows&5)===5&&seen>=200&&good>=.95*seen;
  }
  // A prominent, unambiguous name must agree literally and spatially.
  // A footer cannot override two competing names. No fuzzy text is output.
  function sharedTitle21(a,b){
    if(variantMismatch23(a,b))return false;
    const rank=l=>Math.min(l.bbox.x1-l.bbox.x0,l.bbox.y1-l.bbox.y0);
    const valid=l=>l.bbox&&!l.extra&&!l.hint10&&l.confidence>=85&&/\p{L}/u.test(l.text)&&rank(l)>0;
    const aa=a.filter(valid),bb=b.filter(valid);
    const overlap=(l,r)=>{
      const x=l.bbox,y=r.bbox;
      const iw=Math.min(x.x1,y.x1)-Math.max(x.x0,y.x0),ih=Math.min(x.y1,y.y1)-Math.max(x.y0,y.y0);
      return iw>0&&ih>0&&iw*ih>=.70*Math.max((x.x1-x.x0)*(x.y1-x.y0),(y.x1-y.x0)*(y.y1-y.y0));
    };
    const matched=(l,r)=>l.text.trim()===r.text.trim()&&overlap(l,r);
    const size=Math.max(...aa.concat(bb).map(rank));
    if(!aa.some(l=>rank(l)>=.9*size&&bb.some(r=>rank(r)>=.9*size&&matched(l,r)&&
      (pairCheck([l],[l],1)==='review'||pairCheck([r],[r],1)==='review'))))return false;
    // Compare secondary names even when they contain numbers. A shared
    // brand must not rescue a conflicting strength-qualified product line.
    const name=l=>l.bbox&&!l.extra&&!l.hint10&&l.confidence>=65&&
      /[a-z]{4}|[\p{Script=Han}]{3}/iu.test(l.text)&&rank(l)>=.5*size;
    if(a.filter(name).some(l=>b.filter(name).some(r=>overlap(l,r)&&
      !b.some(k=>matched(l,k))&&!a.some(k=>matched(r,k)))))return false;
    // Explicit warnings and genuinely competing names stay single-view.
    const veto=(left,right)=>left.some(l=>{
      if(right.some(r=>matched(l,r)))return false;
      if(sensitive14(l)){
        if(/^[\p{N}.,：:×xX\s]+(?:毫升|微克|毫克|克)(?:[：:][\p{N}.]+克)?$/u.test(l.text))return false;
        // Long clipped lines must agree verbatim on their common span.
        if(!right.some(r=>{
          const [short,long]=[l.text,r.text].sort((a,b)=>a.length-b.length);
          return short.length>=8&&long.includes(short)&&!sensitive14({text:long.replace(short,'')});
        }))return true;
      }
      if(rank(l)<.60*size||/\p{N}/u.test(l.text))return false;
      return right.some(r=>rank(r)>=.60*size&&!left.some(k=>matched(k,r))&&
        !/\p{N}/u.test(r.text)&&!r.text.includes(l.text)&&!l.text.includes(r.text));
    });
    return !veto(aa,bb)&&!veto(bb,aa);
  }
  function glareWitness21(state,score,readings,images,poses){
    const legacy=glareWitness20(state,score,readings,images,poses);
    if(legacy)return legacy;
    if(!['digits','unlinked'].includes(state)||!(score>=.78)||!images||!poses||
       poses.length!==images.length||images.length!==readings.length||
       poses.some(p=>!(p.r>=.80))||images.some(a=>a.length!==9216))return null;
    // Only examine the two originals that actually reached the OCR stop.
    // A third reading or a terminal conflict cannot be bypassed this way.
    if(!readings[0]?.length||!readings[1]?.length||readings.slice(2).some(a=>a.length)||
       pairCheck(readings[0],readings[1],score)!==state||
       !sharedTitle21(readings[0],readings[1])||
       !stablePrint21(images[0],images[1],poses[0],poses[1]))return null;
    const patch=clearRegions19(images.slice(0,2),poses.slice(0,2))[0];
    return patch&&patch.gain>=8?{...patch,other:1-patch.source}:null;
  }
  // A new comparison is display-only. Require the same large heading at
  // the same coordinates, a second matching line and no competing name.
  // A split heading (e.g. a clipped prefix) cannot serve as an anchor.
  function linkedPrint22(a,b){
    if(variantMismatch23(a,b))return false;
    const rank=l=>Math.min(l.bbox.x1-l.bbox.x0,l.bbox.y1-l.bbox.y0);
    const rows=xs=>xs.filter(l=>l.bbox&&!l.extra&&!l.hint10&&l.confidence>=65&&rank(l)>0);
    const A=rows(a),B=rows(b),size=Math.max(...A.concat(B).map(rank));
    const area=l=>(l.bbox.x1-l.bbox.x0)*(l.bbox.y1-l.bbox.y0);
    const overlap=(l,r)=>{
      const x=l.bbox,y=r.bbox;
      const w=Math.max(0,Math.min(x.x1,y.x1)-Math.max(x.x0,y.x0));
      const h=Math.max(0,Math.min(x.y1,y.y1)-Math.max(x.y0,y.y0));
      return w*h/Math.max(area(l),area(r));
    };
    const common=(l,r)=>l.text.trim()===r.text.trim()&&overlap(l,r)>=.75;
    const supported=A.filter(l=>l.confidence>=90&&!l.conflict&&!l.edited&&!l.multiple&&!sensitive14(l)&&
      !/\p{N}/u.test(l.text)&&/(?:[a-z]{5}|[\p{Script=Han}]{3})/iu.test(l.text)&&
      B.some(r=>r.confidence>=90&&!r.conflict&&!r.edited&&!r.multiple&&common(l,r)));
    const head=l=>rank(l)>=.85*size&&!/(?:company|laborator|ingredients|directions|pharma|说明书|公司|药业|制药|成分|批准文号)/iu.test(l.text)&&
      /(?:[a-z]{6}|[\p{Script=Han}]{4})/iu.test(l.text);
    if(!supported.some(l=>head(l)&&supported.some(r=>l.text!==r.text&&overlap(l,r)<.1)))return false;
    // Never reconcile warnings or numeric product names by substring.
    const veto=(left,right)=>left.some(l=>{
      if(right.some(r=>common(l,r)))return false;
      // A standalone quantity remains a blocking discrepancy, never a title.
      if(/^[0-9]+(?:毫升|毫克|微克|克)(?:[/][\p{Script=Han}])?$/u.test(l.text))return false;
      if(sensitive14(l))return !right.some(r=>overlap(l,r)>=.75&&l.text.length>=8&&
        l.text.replace(/。$/u,'')===r.text.replace(/。$/u,''));
      if(rank(l)<.45*size||!/[a-z]{3}|[\p{Script=Han}]{2}/iu.test(l.text))return false;
      return right.some(r=>{
        if(rank(r)<.45*size||overlap(l,r)<.35||left.some(k=>common(k,r)))return false;
        // A lone initial alongside a longer, overlapping end fragment
        // is not itself a competing name. Require both pieces in the same box.
        if(/^[A-Za-z]$/.test(r.text)&&l.text.startsWith(r.text)&&
           right.some(t=>t!==r&&t.text.length>=4&&l.text.endsWith(t.text)&&overlap(l,t)>=.35))return false;
        if(/(?:^|\s)(?:plus|forte|sr|xr|cr|er|extra|max|junior)(?:\s|$)|[+＋]|加量|增强|缓释|儿童/i.test(l.text+' '+r.text))return true;
        const shorter=l.text.length<r.text.length?l.text:r.text;
        return /\p{N}/u.test(l.text+r.text)||shorter.length<4||!(l.text.includes(r.text)||r.text.includes(l.text));
      });
    });
    return !veto(A,B)&&!veto(B,A);
  }

  function trajectory22(state,score,readings,images,poses){
    if(!['digits','unlinked'].includes(state)||!(score>=.82)||images?.length!==3||
      poses?.length!==3||readings.length!==3||readings[2].length||
      poses.some(p=>!(p.r>=.85))||images.some(a=>a.length!==9216)||
      pairCheck(readings[0],readings[1],score)!==state||
      !linkedPrint22(readings[0],readings[1]))return null;
    const candidates=[];
    for(const [i,j] of [[0,1],[0,2],[1,2]]){
      if(!stablePrint21(images[i],images[j],poses[i],poses[j]))return null;
      const patch=clearRegions19([images[i],images[j]],[poses[i],poses[j]])[0];
      if(patch&&patch.gain>=8)candidates.push({...patch,source:patch.source?j:i,other:patch.source?i:j});
    }
    return candidates.sort((a,b)=>b.gain-a.gain)[0]||null;
  }

  if(typeof module==='object' && module.exports){module.exports={makeLatch,measure,sharpness,washout,viewScore,pairCheck,registerPrint,regionScores,clearRegions19};return}
  let current;
  function close(){if(current)current()}
  function open({mode='scan',en=false,readFrame,onPhoto,onPick,onFile,onClose}={}) {
    close();
    const text=(cn,us)=>en?us:cn, scan=mode==='scan';
    const host=document.createElement('dialog');
    const latch=makeLatch();
    host.id='meCamera';host.dataset.mode=mode;
    host.setAttribute('aria-labelledby','meCamHeading');
    host.setAttribute('aria-describedby','meCamTip');
    host.innerHTML='<div class="mc-top"><h2 id="meCamHeading">'+text(scan?'连续扫码':'拍摄药签',scan?'Scan barcodes':'Photograph label')+'</h2>'+
      '<button id="meCamExit" type="button" autofocus aria-label="'+text('关闭相机','Close camera')+'">×</button></div>'+
      '<div class="mc-body"><div class="mc-lens"><video muted playsinline disablepictureinpicture aria-label="'+text('取景预览','Camera preview')+'"></video>'+
      '<div class="mc-placeholder" aria-hidden="true"><i></i></div><div class="mc-view" aria-hidden="true"></div></div>'+
      '<div id="meCamStatus" role="status" aria-live="polite" aria-atomic="true"></div>'+
      '<div class="mc-actions"><button type="button" id="meCamFile">'+text('选择图片','Choose image')+'</button>'+
      '<button type="button" hidden id="meCamRetry">'+text('重试','Retry')+'</button>'+
      '<button type="button" hidden id="meCamPause">'+text('暂停','Pause')+'</button>'+
      '<button type="button" hidden id="meCamCapture">'+text('拍照','Capture')+'</button></div>'+
      (scan?'':'<button id="meCamBottle" type="button" hidden aria-pressed="false" style="width:100%;margin-top:9px">'+text('显示瓶身取景线','Show bottle guides')+'</button>')+
      '<p id="meCamTip">'+(scan?text('一次对准一个条码，保留两侧空白。重复编号只记一次。','Frame one barcode with space at both ends. Duplicates count once.'):
      text('一次拍一件，遮住个人信息。按下后稳住片刻，自动从三帧中择优。','One label at a time. Cover private details. Hold still for three frames.'))+'</p>'+
      '<section class="mc-history" hidden><div class="mc-top"><h3 id="meCamCount"></h3><button type="button" id="meCamClear">'+text('清空','Clear')+'</button></div>'+
      '<p>'+text('点编号进入核对。退出后清单清除。','Choose a code to review. This list clears on exit.')+'</p><div id="meCamList"></div></section></div>';
    const get=id=>host.querySelector('#meCam'+id);
    const video=host.querySelector('video'), retry=get('Retry'), pause=get('Pause'), capture=get('Capture'), status=get('Status');
    const bottle=get('Bottle'),tip=get('Tip'),normalTip=tip.textContent;
    let guides=null,observer=null,held=null,reopenBottle=false;
    const ring=document.createElement('span');
    ring.id='meCamSpot';ring.setAttribute('aria-hidden','true');ring.hidden=true;
    ring.style.cssText='position:absolute;pointer-events:none;transform:translate(-50%,-50%);width:32px;height:32px;border-radius:50%;border:2px dashed #ffd05c;box-shadow:0 0 0 1px #622c06,inset 0 0 0 1px #622c06;z-index:1';
    if(!scan)video.parentElement.append(ring);
    function point(spot){
      ring.hidden=!spot||!Number.isFinite(spot.x)||!video.videoWidth||!video.videoHeight;
      if(ring.hidden)return;
      const k=Math.min(video.clientWidth/video.videoWidth,video.clientHeight/video.videoHeight);
      ring.style.left=(video.clientWidth/2+(spot.x-.5)*video.videoWidth*k)+'px';
      ring.style.top=(video.clientHeight/2+(spot.y-.5)*video.videoHeight*k)+'px';
    }
    const keep=document.createElement('button');
    keep.type='button';keep.id='meCamKeep';keep.hidden=true;
    keep.textContent=text('保留这张','Keep photo');
    if(!scan)capture.after(keep);
    keep.onclick=()=>{
      if(!held)return;
      const photo=held;held=null;photo.remove();photo.removeAttribute('style');photo.removeAttribute('aria-label');finish(onPhoto,photo);
    };
    function inspect(photo){
      release();held=photo;
      photo.setAttribute('aria-label',text('刚拍的瓶身照片','Captured bottle photo'));
      photo.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain;z-index:2';
      video.after(photo);
      retry.textContent=text('换角度拍','Retake');
      retry.hidden=keep.hidden=false;
      speak(text('三帧都可能有反光。请检查药名两端。','Possible glare in all three frames. Check both ends of the name.'));
      tip.textContent=text('相机已关闭。若有字被遮住，稍微侧移手机，再让药名正对镜头。','Camera off. If text is hidden, shift the phone slightly and face the label toward it.');
      retry.focus({preventScroll:true});
    }
    function alignGuides(){
      if(!guides||!video.videoWidth||!video.videoHeight)return;
      const k=Math.min(video.clientWidth/video.videoWidth,video.clientHeight/video.videoHeight);
      guides.style.width=Math.round(video.videoWidth*k*.54)+'px';
      guides.style.height=Math.round(video.videoHeight*k*.8)+'px';
    }
    function resetBottle(){
      if(!bottle)return;
      if(observer)observer.disconnect();
      observer=null;
      if(guides)guides.remove();
      guides=null;
      bottle.setAttribute('aria-pressed','false');
      bottle.textContent=text('显示瓶身取景线','Show bottle guides');
      tip.textContent=normalTip;
    }
    if(bottle){
      video.addEventListener('resize',alignGuides);
      bottle.onclick=()=>{
        if(guides){resetBottle();return}
        guides=document.createElement('div');
        guides.setAttribute('aria-hidden','true');
        guides.style.cssText='position:absolute;inset:0;margin:auto;pointer-events:none;box-sizing:border-box;border-inline:2px dashed #fff;filter:drop-shadow(0 0 2px #052b27)';
        video.after(guides);
        alignGuides();
        if(scope.ResizeObserver){observer=new ResizeObserver(alignGuides);observer.observe(video)}
        bottle.setAttribute('aria-pressed','true');
        bottle.textContent=text('隐藏瓶身取景线','Hide bottle guides');
        tip.textContent=text('转动瓶身，让药名正对镜头并落在两线之间。遮住个人信息，拍照后稳住片刻。','Turn the bottle so the name faces you between the lines. Cover private details and hold still.');
      };
    }
    const temp=document.createElement('canvas'), ctx=temp.getContext('2d',{willReadFrequently:true});
    let lastSingle='',mutedCode='',finished=false, epoch=0, stream=null, timer=0, watchdog=0, vfc=0, last=-1, previous=null, paused=false, lastFrame=0;
    const speak=(msg,good=false)=>{
      if(status.textContent!==msg)status.textContent=msg;
      status.classList.toggle('mc-ok',good);
    };
    const stop=media=>{if(media)for(const track of media.getTracks())track.stop()};
    const valid=id=>!finished && epoch===id && host.open;

    // Dual view is optional. Each burst still runs the existing best-of-three
    // sampler. An interrupt invalidates both views and aborts outstanding OCR.
    const lens=video.parentElement, dual=document.createElement('button');
    // No frames or metadata leave this dialog. The count refers to samples,
    // not camera fps or successful OCR. A small in-view cue stays visible
    // even on a short mobile viewport while the user moves the bottle.
    const badge=document.createElement('output');
    badge.id='meCamLive';badge.hidden=true;badge.setAttribute('aria-live','off');
    badge.style.cssText='position:absolute;top:10px;left:12px;right:auto;max-width:calc(100% - 24px);padding:5px 10px;color:#fff;background:#072e2bea;font:600 .8rem/1.38 system-ui;border-radius:12px;pointer-events:none;z-index:2;font-variant-numeric:tabular-nums;overflow-wrap:anywhere';
    if(!scan)lens.append(badge);
    let samples16=0,source16='',stopWaiting16=null;
    function mark16(word,count){
      if(scan)return;
      badge.hidden=false;
      badge.textContent=word+' · '+count+text(' 帧',' frames');
    }
    // Some browsers expose rVFC but stop delivering callbacks. Always
    // bound the wait, then fall back to new presented frames only.
    function stamp16(){
      try{
        const count=video.getVideoPlaybackQuality?.().totalVideoFrames;
        // Some mobile streams report a constant frame counter while the
        // media clock advances. A paused media clock must never gain frames.
        if(count>0)return 'v'+count+'@'+video.currentTime;
      }catch{}
      return 't'+video.currentTime;
    }
    function next16(id,ms){
      const lastStamp=stamp16();
      return new Promise(resolve=>{
        let token,timeout,ended=false;
        const done=fresh=>{
          if(ended)return;
          ended=true;clearTimeout(timeout);
          if(token!==undefined)try{video.cancelVideoFrameCallback?.(token)}catch{}
          if(stopWaiting16===cancel)stopWaiting16=null;
          resolve(valid(id)&&!document.hidden&&fresh);
        };
        const cancel=()=>done(false);
        stopWaiting16=cancel;
        if(typeof video.requestVideoFrameCallback==='function'){
          try{
            token=video.requestVideoFrameCallback(()=>{
              if(ended)return;
              token=undefined;source16='video';done(true);
            });
          }catch{}
        }
        timeout=setTimeout(()=>{
          source16='clock';
          done(stamp16()!==lastStamp);
        },ms);
      });
    }
    dual.id='meCamDual';dual.type='button';dual.hidden=true;
    dual.style.cssText='width:100%;margin-top:8px;border-color:#579986;background:#e7f3eb';
    dual.textContent=text('反光或曲面 · 双角度连拍','Glare or curve · Two views');
    if(!scan&&typeof readFrame==='function')bottle.before(dual);
    const panel=document.createElement('section');
    panel.id='meCamViews';panel.hidden=true;
    panel.style.cssText='grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 8px';
    status.after(panel);
    let pair=null;
    function clearPair(){
      // Erase the additional display buffer before removing the review panel.
      for(const detail of panel.querySelectorAll('#meCamPatch,#meCamCompareBox canvas'))detail.width=detail.height=1;
      if(pair){
        pair.controller.abort();
        for(const c of pair.frames)if(c)c.width=c.height=1;
        pair=null;
      }
      dual.disabled=false;dual.hidden=true;
      panel.hidden=true;panel.replaceChildren();for(const key of ['check','tracked','shift','zoom','bridge','source','recovered','interrupted','selected','maxGap','reason'])delete panel.dataset[key];
      lens.hidden=false;
      get('Heading').textContent=text(scan?'连续扫码':'拍摄药签',scan?'Scan barcodes':'Photograph label');
    }
    function profile(c){
      const small=document.createElement('canvas');small.width=small.height=64;
      const g=small.getContext('2d');
      g.drawImage(c,0,0,64,64);
      return measure(g.getImageData(0,0,64,64).data,64,64).luma;
    }

    function newTracker(w,h){
      const small=document.createElement('canvas'),g=small.getContext('2d',{willReadFrequently:true});
      small.width=small.height=96;
      const mid=document.createElement('canvas'),k=Math.min(1,1536/Math.max(w,h));
      mid.width=Math.round(w*k);mid.height=Math.round(h*k);
      // Keep one extra physical frame only. The original endpoint and
      // the conflict-priority bridge remain mandatory independent checks.
      const extra=document.createElement('canvas');
      const run={extra,maxGap:0,clock:0,video:0,reason:'',count:0,last:-1,broken:false,mid,peak:-Infinity,shift:0,zoom:0,source:'clock'};
      const midCtx=mid.getContext('2d',{alpha:false});
      midCtx.imageSmoothingQuality='high';
      function sample(c){
        g.imageSmoothingQuality='high';
        g.drawImage(c,0,0,96,96);
        const px=g.getImageData(0,0,96,96).data,a=new Uint8Array(96*96);
        for(let j=0;j<a.length;j++)a[j]=(77*px[j*4]+150*px[j*4+1]+29*px[j*4+2])>>8;
        return a;
      }
      // Two independent winners, at most two full-size buffers.
      // A displaced glare candidate may become the inspect-only bridge.
      function keepBridge(c,rank,index){
        if(rank>run.peak){
          run.peak=rank;run.index=index;
          midCtx.drawImage(c,0,0,mid.width,mid.height);
        }
      }
      function interrupt(reason){run.broken=true;run.reason||=reason}
      function observe(progress){
        if(run.broken)return;
        if(video.readyState<2||video.videoWidth!==w||video.videoHeight!==h){interrupt('size');return}
        const now=performance.now(),stamp=video.currentTime;
        if(run.last>=0){
          run.maxGap=Math.max(run.maxGap,Math.round(now-run.last));
          if(now-run.last>380||stamp<run.stamp){interrupt('gap');return}
        }
        const serial=stamp16();
        if(serial===run.serial)return;
        run.serial=serial;
        run.source=source16||'clock';run[run.source]++;
        run.stamp=stamp;run.last=now;run.count++;
        const image=sample(video);
        if(!run.base){mark16(text('对准药名','Center name'),1);run.base=image;run.pose={dx:0,dy:0,z:1};return}
        const prev=run.pose,p=registerPrint(run.base,image,prev);
        if(p.r<.65||Math.hypot(p.dx-prev.dx,p.dy-prev.dy)>5.1||Math.abs(p.z-prev.z)>.081){
          interrupt('view');return;
        }
        run.pose=p;run.shift=Math.max(run.shift,Math.hypot(p.dx,p.dy));run.zoom=Math.max(run.zoom,Math.abs(1-p.z));
        if(progress==null)return;
        // Prioritise transient local print changes for independent OCR,
        // then recovered areas, breaking ties towards the middle of the clip.
        let risk=0;
        if(!p.dx&&!p.dy&&p.z===1&&p.r>.96){
          for(let y=14;y<78;y+=4)for(let x=14;x<78;x+=4){
            let up=0,down=0;
            for(let j=y;j<y+8;j++)for(let i=x;i<x+8;i++){
              const d=run.base[j*96+i]-image[j*96+i];
              // A shifting reflection can both brighten and darken a
              // patch. Only count opposing changes in unsaturated ink
              // as a possible print replacement. Never score them clean.
              if(Math.max(run.base[j*96+i],image[j*96+i])<242){
                if(d>45)up++;
                if(d< -45)down++;
              }
            }
            risk=Math.max(risk,Math.min(up,down));
          }
        }
        const tiles=regionScores([run.base,image],[{dx:0,dy:0,z:1},p]);
        const gain=tiles.reduce((s,t)=>s+(t.source===1?t.gain:0),0);
        // Scores are computed on registered, unmodified images. Reward
        // detail actually revealed near the center, not sheer movement
        // of a bright patch across an otherwise blank area.
        let recovered=0,blur=0;
        for(const t of tiles){
          const w=t.tile===4?2:1;
          const delta=t.lost[0]-t.lost[1];
          if(delta>0&&t.source===1)recovered+=w*delta;
          if(delta<0)blur-=delta;
        }
        // Favor a distinct angle around the middle of the motion
        // rather than a near duplicate of an endpoint.
        const center=Math.min(1,Math.max(0,1-Math.abs(progress-.5)*2));
        const rank=(risk>=3?1000*risk:0)+gain+Math.min(150,recovered*2)-Math.min(65,blur*.55)+100*center;
        // Sample while moving. Prefer local ink recovered near the
        // name, penalise newly hidden print and retain a sharp original.
        const detail=clearRegions19([run.base,image],[{dx:0,dy:0,z:1,r:1},p]);
        const opened=detail.reduce((sum,t)=>sum+(t.source===1?t.gain:0),0);
        recovered=Math.max(recovered,opened);
        const merit=recovered+gain*.5-blur*.45+10*p.r;
        if(progress>=.22&&recovered>=5&&risk<3&&merit>(run.merit??0)){
          if(run.candidate)keepBridge(extra,run.altRank,run.candidate);
          else{extra.width=mid.width;extra.height=mid.height}
          run.altRank=rank;
          extra.getContext('2d',{alpha:false}).drawImage(video,0,0,extra.width,extra.height);
          run.merit=merit;run.candidate=run.count;
        }
        // Live feedback is about the visible pixels, never a medication match.
        const visible=progress>=.22&&risk<3&&(opened>=5||tiles.some(t=>t.source===1&&t.gain>=5));
        mark16(visible?text('反光有变化，稳住','Glare changed · Hold still'):
          progress>.68||run.candidate&&progress>.45?
          text('停在这里，别移回','Hold here, don’t return'):
          text('向一侧轻移','Tilt to one side'),run.count);
        if(run.candidate!==run.count)keepBridge(video,rank,run.count);
      }
      async function follow(id){
        const start=performance.now();
        while(valid(id)&&performance.now()-start<1450){
          const fresh=await next16(id,94);
          if(!valid(id)||document.hidden)return;
          if(fresh){
            const now=performance.now();
            if(now-run.last>=42)observe((now-start)/1450);
          }
          if(run.broken||performance.now()-run.last>380){
            run.maxGap=Math.max(run.maxGap,Math.round(performance.now()-run.last));
            interrupt('gap');
            mark16(text('跟踪中断','Tracking interrupted'),run.count);
            break;
          }
        }
      }
      function finishTrack(frames){
        const images=[...frames,mid].map(sample);
        const poses=images.map(img=>registerPrint(run.base||img,img));
        if(!run.index||run.count<6)interrupt('few');
        if(performance.now()-run.last>380)interrupt('gap');
        if(poses.some(p=>p.r<.65))interrupt('view');
        if(!run.broken&&run.candidate&&run.candidate!==run.index){
          const alt=sample(extra),pose=registerPrint(run.base,alt);
          if(pose.r>=.65){
            // A change in brightness alone is insufficient. Demand
            // registered print detail hidden in BOTH endpoint photos.
            const trial=regionScores([images[0],images[1],alt],[poses[0],poses[1],pose]);
            const fine=clearRegions19([images[0],images[1],alt],[poses[0],poses[1],pose]);
            const revealed=trial.concat(fine).filter(t=>t.source===2&&Math.min(t.lost[0],t.lost[1])-t.lost[2]>=5);
            if(revealed.length&&viewScore(profile(frames[0]),profile(extra))>=.58){
              run.selected=run.candidate;
              run.endpoint=frames[1];
              images.push(images[1]);poses.push(poses[1]);
              frames[1]=extra;images[1]=alt;poses[1]=pose;
            }
          }
        }
        if(!run.selected){
          // With no replacement, restore the original best bridge.
          if(run.candidate&&run.altRank>run.peak){
            keepBridge(extra,run.altRank,run.candidate);
            images[2]=sample(mid);
            poses[2]=registerPrint(run.base,images[2]);
            if(poses[2].r<.65)interrupt('view');
          }
          extra.width=extra.height=1;
        }
        if(!run.broken){
          run.poses=poses;run.samples20=images;
          const fine=clearRegions19(images,poses,true);
          const coarse=regionScores(images,poses).filter(t=>t.gain>=5).sort((a,b)=>b.gain-a.gain);
          // One crop per cell and source, with complementary sources first.
          run.tiles=fine.concat(coarse).filter((t,i,all)=>
            all.findIndex(q=>q.tile===t.tile&&q.source===t.source)===i);
        }
        run.width=w;run.height=h;
        return run;
      }
      return {observe,follow,finishTrack,mid,extra};
    }
    async function inspectPair(frames,track){
      release();
      const id=epoch,controller=new AbortController(),signal=controller.signal;
      frames.push(track.mid);
      if(track.endpoint)frames.push(track.endpoint);
      pair={controller,frames};
      panel.dataset.tracked=String(track.count);
      panel.dataset.shift=track.shift.toFixed(1);
      panel.dataset.zoom=track.zoom.toFixed(2);
      panel.dataset.bridge=String(track.index||0);
      panel.dataset.source=track.source;
      panel.dataset.recovered=String(track.tiles?.length||0);
      panel.dataset.interrupted=String(track.broken);
      panel.dataset.selected=String(track.selected||0);
      panel.dataset.maxGap=String(track.maxGap);
      lens.hidden=true;panel.hidden=false;panel.style.display='grid';
      get('Heading').textContent=text('双角度核对','Compare views');
      tip.textContent=text('相机已关闭。分别核对原图与途中画面，退出后清除。','Camera off. Each photo is read separately and cleared on exit.');
      host.scrollTop=0;
      const add=(parent,kind,value)=>{
        const node=document.createElement(kind);
        node.textContent=value;parent.append(node);return node;
      };
      const details=add(panel,'details','');
      details.id='meCamTrace';
      details.style.cssText='grid-column:1/-1;min-width:0;padding:8px 11px;font-size:.88rem;line-height:1.4;background:#eef4ef;color:#153e37;border-radius:12px;overflow-wrap:anywhere';
      const summary=add(details,'summary',text('本机取景 · 已采样 '+track.count+' 帧','Local capture · '+track.count+' samples'));
      summary.style.cssText='cursor:pointer;min-height:28px;line-height:28px';
      const trace=add(details,'p',text('相机输入 ','Capture ')+track.width+' × '+track.height+' · '+
        (track.source==='video'?text('视频帧回调','Video callback'):text('兼容采样','Compatibility mode'))+
        text('。只统计本机采样，关闭后清除。',' solely for this capture. Cleared on exit.'));
      trace.append(text(' 视频回调 ',' Callbacks ')+track.video+text(' 次，兼容采样 ',' · fallback ')+track.clock+
        text(' 次，最长间隔 ',' · max gap ')+track.maxGap+' ms.');
      if(track.selected)trace.append(text(' 第 2 张取自第 '+track.selected+' 帧，保留末帧核对冲突。',' Photo 2 uses frame '+track.selected+'. The endpoint is kept for conflict checks.'));
      const cards=frames.slice(0,2).map((c,i)=>{
        const card=add(panel,'div','');
        card.style.cssText='min-width:0;overflow-wrap:anywhere;padding:7px;border-radius:12px;background:#e9f0e8';
        add(card,'strong',i===1&&track.selected?text('角度 2 · 第 '+track.selected+' 帧','View 2 · Frame '+track.selected):text('角度 '+(i+1),'View '+(i+1)));
        c.style.cssText='display:block;width:100%;height:clamp(90px,21dvh,185px);object-fit:contain;background:#143932;border-radius:8px;margin:6px 0';
        c.setAttribute('aria-label',text('原图 '+(i+1),'Photo '+(i+1)));
        card.append(c);return card;
      });
      const score=track.broken?0:Math.min(viewScore(profile(frames[0]),profile(frames[1])),
        track.endpoint?viewScore(profile(frames[0]),profile(track.endpoint)):1);
      const readings=frames.map(()=>[]);
      const reason=track.reason||(score<.58?'view':'');
      panel.dataset.reason=reason;
      panel.dataset.interrupted=String(!!reason);
      const advice={
        gap:text('画面停顿，关闭占用相机的应用后重拍。','Video paused. Close other camera apps and retry.'),
        size:text('画面尺寸改变，保持手机方向重拍。','Keep the phone orientation fixed and retry.'),
        few:text('连续画面不足，请稳住后重拍。','Too few frames. Hold steady and retry.'),
        view:text('无法持续对齐，保持同一包装朝前。','Lost alignment. Keep the same label facing forward.')
      };
      if(reason)trace.append(' '+advice[reason]);
      if(score>=.58){
        for(let i=0;i<frames.length;i++){
          if(!valid(id))return;
          if(i>=2&&pairCheck(readings[0],readings[1],score)!=='review')break;
          speak(i===3?text('核对末帧…','Checking final frame…'):i===2?text('核对途中画面的文字…','Checking text in the intermediate frame…'):text('正在本机识别第 '+(i+1)+' 张，共 2 张…','Reading photo '+(i+1)+' of 2 locally…'));
          try{
            const result=await readFrame(frames[i],{lang:en?'eng':'chi_sim',layout:'pack',enhance:true,signal,onProgress:()=>{}});
            if(!valid(id))return;
            readings[i]=result.lines.filter(l=>l.text&&l.text.trim()&&l.bbox);
          }catch{if(!valid(id))return}
        }
      }
      let state=pairCheck(readings[0],readings[1],score);
      // Every original comparison still has to pass, including
      // the true final view when a clearer second view was selected.
      for(let i=2;i<readings.length&&state==='review';i++){
        for(let j=0;j<i&&state==='review';j++)state=pairCheck(readings[j],readings[i],score);
      }
      // Never resume the normal OCR/selection path after a safety stop.
      // A possible new crop gets one additional local identity check.
      let witness=glareWitness21(state,score,readings,track.samples20,track.poses);
      if(!witness&&!reason&&track.tiles?.length){
        const patch=trajectory22(state,score,readings,track.samples20,track.poses);
        if(patch){
          speak(text('已停用选图，核对途中反光位置…','Selection disabled. Checking glare in the middle frame…'));
          try{
            const result=await readFrame(frames[2],{lang:en?'eng':'chi_sim',layout:'pack',enhance:true,signal,onProgress:()=>{}});
            if(!valid(id))return;
            const mid=result.lines.filter(l=>l.text&&l.text.trim()&&l.bbox);
            if(mid.length&&readings.slice(0,2).every(rows=>linkedPrint22(rows,mid))){
              witness=patch;
            }
          }catch{if(!valid(id))return}
        }
      }
      panel.dataset.check=state;
      trace.append(text(' 其中 '+readings.filter(r=>r.length).length+' 张读到了文字。',' Text found in '+readings.filter(r=>r.length).length+' views.'));
      if(state==='scene')summary.textContent=text('跟踪中断 · 已采样 '+track.count+' 帧','Interrupted · '+track.count+' samples');
      const warnings={
        scene:text('跟踪中断，请保持同一件包装在中央，缓慢移动后重拍。','Tracking interrupted. Center one package and move slowly. Retake.'),
        digits:text('数量、单位或警示可能不一致。请核对原包装后重拍。','Quantities, units or warnings may differ. Check the package and retake.'),
        empty:text('部分画面未读清。请靠近拍摄，也可以改用单拍。','Some frames were unreadable. Move closer or try a single photo.'),
        unlinked:text('缺少相同的清晰文字。请保持药名朝前，轻微变换角度。','Too little matching text. Keep the name centered and tilt less.'),
        review:text('逐张核对原图。底色标出只在一张中读到的文字，可能有误。','Check both photos. Highlighted text appears in only one view and may be wrong.')
      };
      speak(reason?text('跟踪中断。','Tracking interrupted. ')+advice[reason]:warnings[state]);
      retry.hidden=false;retry.textContent=text('重新拍摄','Retake');

      // Large non-numeric lines only. Keep an unmodified crop beside each
      // transcription, and do not promote a guessed correction to evidence.
      function evidence(i,where,compare){
        const src=frames[i],other=new Set(readings[1-i].map(l=>l.text.trim()));
        const weight=l=>{
          const b=l.bbox,w=b.x1-b.x0,h=b.y1-b.y0;
          return Math.min(w,h)*Math.sqrt(Math.max(w,h))*(compare&&!other.has(l.text.trim())?1.25:1);
        };
        const rows=readings[i].filter(l=>!sensitive14(l)&&!disputed14(l)&&!l.extra&&!l.hint10&&l.confidence>=65&&
          /^[\p{L} ·'’-]{2,52}$/u.test(l.text.trim())&&
          !/(?:成分|说明|警告|注意|口服$|外用$|主治|使用|剂量|生产|用法|用量|购买|公司|制药|用于|医师|药师|饭前|饭后|勿|禁|【|directions|warnings?|ingredients?|do not|take |use |store |apply |daily|doses?|every |children|adults?|pharma|made in|\b(?:mg|ml|mcg|iu|g|u|[μµ]g)\b)/iu.test(l.text))
          .sort((a,b)=>weight(b)-weight(a)).slice(0,4);
        if(!rows.length)add(where,'p',text('未读清大字，请查看原图。','No clear headings. Inspect the photo.'));
        for(const l of rows){
          const only=compare&&!other.has(l.text.trim());
          const b=l.bbox,x=Math.max(0,Math.floor(b.x0)-4),y=Math.max(0,Math.floor(b.y0)-4);
          const w=Math.min(src.width-x,Math.ceil(b.x1)-x+4),h=Math.min(src.height-y,Math.ceil(b.y1)-y+4);
          if(!(w>0&&h>0))continue;
          const cut=document.createElement('canvas'),k=Math.min(1,640/Math.max(w,h));
          cut.width=Math.max(1,Math.round(w*k));cut.height=Math.max(1,Math.round(h*k));
          cut.getContext('2d').drawImage(src,x,y,w,h,0,0,cut.width,cut.height);
          cut.setAttribute('aria-label',text('原图局部','Photo detail'));
          cut.style.cssText='display:block;width:100%;height:auto;max-height:70px;object-fit:contain;margin-top:10px';
          where.append(cut);
          const p=add(where,'p',l.text.trim());
          p.style.cssText='font-size:.94rem;color:#113c35;line-height:1.45;padding:3px;margin:2px 0;white-space:pre-wrap;unicode-bidi:plaintext';
          if(only){p.style.background='#ffe2b3';p.setAttribute('aria-label',text('仅此图读到 ','One view only ')+p.textContent)}
        }
      }
      const frameLabel=i=>i===3?text('末帧','Final frame'):i===2?text('途中第 '+track.index+' 帧','Frame '+track.index):
        i===1&&track.selected?text('图 2 · 第 '+track.selected+' 帧','Photo 2 · Frame '+track.selected):text('图 '+(i+1),'Photo '+(i+1));
      function sourceDetail16(where,i){
        // The registered tile is a location hint only. Never blend, write
        // OCR onto the image, or manufacture digits from several views.
        const best=track.tiles?.find(t=>t.source===i);
        if(!best)return;
        const c=frames[i],pose=track.poses[i],tile=best.tile;
        const cx=(48+((best.cx??(24+24*(tile%3)))-48)*pose.z+pose.dx)/96;
        const cy=(48+((best.cy??(24+24*Math.floor(tile/3)))-48)*pose.z+pose.dy)/96;
        const x=Math.max(0,cx-.28)*c.width,y=Math.max(0,cy-.18)*c.height;
        const cw=Math.min(c.width-x,.56*c.width),ch=Math.min(c.height-y,.36*c.height);
        const name=frameLabel(i);
        const title=name+text(' · 反光区域放大，仅看本帧',' · Glare area, this view only');
        add(where,'div',title);
        const cut=add(where,'canvas','');
        const k=Math.min(1,860/Math.max(cw,ch));
        cut.width=Math.max(1,Math.round(cw*k));cut.height=Math.max(1,Math.round(ch*k));
        cut.dataset.source=String(i);cut.dataset.region=String(tile);
        cut.setAttribute('aria-label',title);
        cut.style.cssText='display:block;width:100%;height:auto;object-fit:contain;max-height:40dvh;margin:7px 0;border-radius:8px';
        cut.getContext('2d').drawImage(c,x,y,cw,ch,0,0,cut.width,cut.height);
      }
      if(state!=='review'){
        tip.textContent=text('已停止对照。请只拍一件，勿交换包装。','Comparison paused. Keep one package in view.');
        if(state==='digits'||state==='unlinked'){
          tip.textContent=text('仅可分开查看，请勿拼读。重拍前先核对原包装。','Inspect each view separately. Do not combine text. Check the package before retaking.');
          // A failed comparison never creates a selectable result. The lens
          // uses a single, unmodified source at a time. No text, crossfades,
          // inferred letters, numeric comparison or OCR callbacks are involved.
          const spots=track.tiles?.filter(t=>t.gain>=5&&t.source<frames.length&&track.poses?.[t.source]?.r>=.65).slice(0,4);
          let conceal=()=>{},reveal=()=>{};
          if(!reason&&spots?.length){
            const detail=add(panel,'section','');
            detail.id='meCamRepair';
            detail.style.cssText='grid-column:1/-1;min-width:0;padding:11px;background:#fff4da;border:1px solid #e8c77b;border-radius:12px;color:#392c10;overflow-wrap:anywhere';
            panel.insertBefore(detail,cards[0]);
            const name=add(detail,'strong','');
            name.id='meCamPatchTitle';name.setAttribute('aria-live','polite');
            detail.setAttribute('aria-labelledby',name.id);
            const cut=add(detail,'canvas','');
            cut.id='meCamPatch';
            cut.style.cssText='display:block;max-width:100%;width:100%;height:clamp(82px,15dvh,145px);object-fit:contain;margin:8px 0;background:#12352f;border-radius:8px';
            const help=add(detail,'div',text('局部可能缺字，请勿拼读。重拍时让亮斑避开文字，拍全同一件包装。','Partial crop. Never combine text. Tilt away from glare and retake the whole label.'));
            help.style.cssText='line-height:1.45;font-size:.9rem';
            const nav=add(detail,'div','');
            nav.style.cssText='display:flex;flex-wrap:wrap;gap:6px;margin-top:9px';
            let spot=0,source=spots[0].source;
            const showSpot=()=>{
              if(!valid(id))return;
              const tile=spots[spot].tile,{dx,dy,z}=track.poses[source],src=frames[source];
              const place=text(['左上','上方','右上','左侧','中央','右侧','左下','下方','右下'][tile],
                ['Top left','Top','Top right','Left','Center','Right','Bottom left','Bottom','Bottom right'][tile]);
              const title=place+text('反光处 · ',' glare · ')+frameLabel(source);
              name.textContent=title;
              // Clamp the entire crop to a single source. Integer arguments
              // keep every pixel exact; the browser scales for presentation.
              const x0=48+((spots[spot].cx??(24+24*(tile%3)))-48)*z+dx,y0=48+((spots[spot].cy??(24+24*Math.floor(tile/3)))-48)*z+dy;
              const w=Math.max(1,Math.min(1440,Math.round(.68*src.width*z),src.width));
              const h=Math.max(1,Math.min(720,Math.round(.36*src.height*z),src.height));
              const x=Math.max(0,Math.min(src.width-w,Math.round(src.width*x0/96-w/2)));
              const y=Math.max(0,Math.min(src.height-h,Math.round(src.height*y0/96-h/2)));
              cut.width=w;cut.height=h;
              cut.dataset.source=String(source);cut.dataset.region=String(tile);
              cut.dataset.left=String(x);cut.dataset.top=String(y);
              cut.setAttribute('aria-label',title+text('，仅供重拍定位',' for retake guidance only'));
              cut.getContext('2d').drawImage(src,x,y,w,h,0,0,w,h);
            };
            const button=(key,label,fn)=>{
              const el=add(nav,'button',label);
              el.id=key;el.type='button';el.setAttribute('aria-controls',cut.id);
              el.style.cssText='min-width:0;flex:1 1 90px;min-height:44px;padding:8px 6px;font-size:.88rem;line-height:1.3;white-space:normal';
              el.onclick=()=>{if(valid(id)){fn();showSpot()}};
            };
            button('meCamOther',text('换一帧看','Other frame'),()=>{source=(source+1)%frames.length});
            if(spots.length>1)button('meCamNext',text('下一处','Next area'),()=>{
              spot=(spot+1)%spots.length;source=spots[spot].source;
            });
            const again=add(nav,'button',text('重新拍摄','Retake'));
            again.id='meCamAgain';again.type='button';again.style.cssText='min-height:44px;flex:1 1 80px;padding:8px 6px;font-size:.88rem;color:white;background:#155b4c;white-space:normal';
            again.onclick=()=>{if(valid(id))retry.click()};

            // Only show two strictly registered, independently cropped
            // originals. Both are discarded on hide, navigation and retry.

            let closeCompare=()=>{};
            if(witness){
              detail.dataset.comparison=[witness.other,witness.source].includes(2)?'trajectory':'pair';
              tip.textContent=text('原图仅供重拍定位，勿拼读。请先核对原包装。','Originals for retake guidance only. Never combine text. Check the package.');
              const toggle=add(detail,'button',text('对照同一处反光 · 仅查看','Compare the same spot · View only'));
              toggle.type='button';toggle.id='meCamCompare';
              toggle.style.cssText='width:100%;min-height:44px;margin:8px 0;white-space:normal';
              const box=add(detail,'div','');
              box.id='meCamCompareBox';box.hidden=true;
              toggle.setAttribute('aria-controls',box.id);
              toggle.setAttribute('aria-expanded','false');
              closeCompare=()=>{
                for(const c of box.querySelectorAll('canvas'))c.width=c.height=1;
                box.replaceChildren();box.hidden=true;cut.hidden=false;name.hidden=false;
                cut.style.display='block';nav.style.display='flex';
                toggle.setAttribute('aria-expanded','false');
                toggle.textContent=text('对照同一处反光 · 仅查看','Compare the same spot · View only');
              };
              toggle.onclick=()=>{
                if(!valid(id))return;
                if(!box.hidden){closeCompare();return}
                name.hidden=cut.hidden=true;cut.style.display=nav.style.display='none';
                toggle.setAttribute('aria-expanded','true');
                toggle.textContent=text('收起对照','Close comparison');
                box.hidden=false;
                const at=text(['左上','上方','右上','左侧','中央','右侧','左下','下方','右下'][witness.tile],
                  ['Top left','Top','Top right','Left','Center','Right','Bottom left','Bottom','Bottom right'][witness.tile]);
                add(box,'strong',at+text(' · 读数有分歧，不能选用或翻译。',' · Readings differ. Selection and translation disabled.'));
                for(const i of [witness.other,witness.source]){
                  const src=frames[i],{dx,dy,z}=track.poses[i];
                  const w=Math.min(src.width,Math.max(1,Math.round(src.width*.48*z)));
                  const h=Math.min(src.height,Math.max(1,Math.round(src.height*.24*z)));
                  const x=Math.min(src.width-w,Math.max(0,Math.round((48+(witness.cx-48)*z+dx)*src.width/96-w/2)));
                  const y=Math.min(src.height-h,Math.max(0,Math.round((48+(witness.cy-48)*z+dy)*src.height/96-h/2)));
                  const title=frameLabel(i)+(i===witness.source?text(' · 可见更多边缘',' · More edges visible'):text(' · 疑似反光',' · Possible glare'));
                  add(box,'div',title).style.marginTop='8px';
                  const c=add(box,'canvas','');
                  c.width=w;c.height=h;
                  Object.assign(c.dataset,{source:i,left:x,top:y,region:witness.tile});
                  c.setAttribute('aria-label',title);
                  c.style.cssText='display:block;width:100%;height:clamp(80px,14dvh,148px);object-fit:contain;background:#143932;border-radius:8px;margin:4px 0';
                  c.getContext('2d').drawImage(src,x,y,w,h,0,0,w,h);
                }
              };
            }
            conceal=()=>{closeCompare();detail.hidden=true;cut.width=cut.height=1};
            reveal=()=>{detail.hidden=false;showSpot()};
            showSpot();
          }
          const box=add(panel,'div','');
          box.id='meCamDetail';box.hidden=true;
          box.style.cssText='grid-column:1/-1;max-width:100%;padding:9px 12px;background:#fff5df;border-radius:12px;overflow-wrap:anywhere';
          // The intermediate image is inspect-only. It never acquires a
          // selection button or an OCR overlay, and it leaves with the dialog.
          const bridge=add(panel,'div','');
          bridge.style.cssText='grid-column:1/-1';
          panel.insertBefore(bridge,box);
          const buttons=[...cards,bridge,...(track.endpoint?[bridge]:[])].map((card,i)=>{
            const show=add(card,'button',i===2?text('单看途中原帧','Inspect intermediate frame'):text('单看图 '+(i+1),'View '+(i+1)+' only'));
            if(track.tiles?.some(t=>t.source===i)){
              show.textContent=i===2?text('放大途中原帧','Inspect in-between frame'):text('放大图 '+(i+1),'View '+(i+1)+' detail');
              show.style.background='#e0f3ea';show.style.borderColor='#347462';
            }
            if(i===3)show.textContent=text('单看末帧原图','Inspect final frame');
            show.type='button';show.id='meCamOnly'+(i+1);show.style.width='100%';
            show.setAttribute('aria-controls',box.id);show.setAttribute('aria-expanded','false');
            show.onclick=()=>{
              if(!valid(id))return;
              const close=show.getAttribute('aria-expanded')==='true';
              buttons.forEach(b=>b.setAttribute('aria-expanded','false'));
              box.replaceChildren();box.hidden=close;
              if(close){reveal();return}
              conceal();
              show.setAttribute('aria-expanded','true');
              if(i>=2){
                const label=frameLabel(i)+text(' · 仅查看，不能用于翻译',' · Inspect only. Unavailable for translation.');
                add(box,'strong',label);
                const original=frames[i];
                original.setAttribute('aria-label',label);
                original.style.cssText='display:block;width:100%;height:auto;max-height:55dvh;object-fit:contain;background:#143932;border-radius:8px;margin-top:8px';
                box.append(original);sourceDetail16(box,i);box.scrollIntoView({block:'nearest'});return;
              }
              add(box,'strong',text('仅图 '+(i+1)+' · 文字存疑，请勿拼读','Photo '+(i+1)+' only · Unverified. Never combine.'));
              sourceDetail16(box,i);evidence(i,box,false);box.scrollIntoView({block:'nearest'});
            };
            return show;
          });
        }
        retry.focus({preventScroll:true});return;
      }
      tip.textContent=text('请先确认是同一件包装。这里只列出部分文字，选中后仅用这一张原图重新识别。','Confirm both photos show the same package. Partial text only. Only your chosen photo will be read again.');
      for(let i=0;i<2;i++){
        const card=cards[i];
        const use=add(card,'button',text('选第 '+(i+1)+' 张','Use '+(i+1)));
        use.type='button';use.id='meCamUse'+(i+1);use.style.width='100%';
        use.onclick=()=>{
          if(!valid(id))return;
          const c=frames[i];frames[i]=null;
          c.remove();c.removeAttribute('aria-label');c.removeAttribute('style');
          finish(onPhoto,c);
        };
        evidence(i,card,true);
      }
      if(track.tiles.length){
        const section=add(panel,'details','');
        section.id='meCamRegions';
        section.style.cssText='grid-column:1/-1;padding:10px;background:#f0f6ee;border-radius:12px';
        const parts=track.tiles.slice(0,4);
        add(section,'summary',text('查看反光处的原图细节 · '+parts.length+' 处','Check glare details · '+parts.length+' regions'));
        add(section,'p',text('各区域独立显示，请核对原包装，勿拼读。局部图片不会送去翻译。','Separate original crops for checking only. Do not combine them. They are never translated.'));
        for(const {tile,source,cx=24+(tile%3)*24,cy=24+Math.floor(tile/3)*24} of parts){
          const c=frames[source],{dx,dy,z}=track.poses[source];

          const lx=c.width*(48+(cx-48)*z+dx)/96,ly=c.height*(48+(cy-48)*z+dy)/96;
          const x=Math.max(0,lx-c.width*.24*z),y=Math.max(0,ly-c.height*.16*z);
          const w=Math.min(c.width,lx+c.width*.24*z)-x,h=Math.min(c.height,ly+c.height*.16*z)-y;
          const label=text(['左上','上方','右上','左侧','中央','右侧','左下','下方','右下'][tile],
            ['Top left','Top','Top right','Left','Center','Right','Bottom left','Bottom','Bottom right'][tile])+' · '+
            frameLabel(source);
          add(section,'strong',label);
          const cut=add(section,'canvas','');
          cut.dataset.source=String(source);cut.dataset.region=String(tile);
          const k=Math.min(1,700/Math.max(w,h));
          cut.width=Math.max(1,Math.round(w*k));cut.height=Math.max(1,Math.round(h*k));
          cut.setAttribute('aria-label',label);
          cut.style.cssText='display:block;width:100%;max-height:160px;object-fit:contain;margin:6px 0 12px';
          cut.getContext('2d').drawImage(c,x,y,w,h,0,0,cut.width,cut.height);
        }
      }

    }
    function release(){
      if(stopWaiting16)stopWaiting16();
      samples16=0;source16='';badge.hidden=true;badge.textContent='';
      clearPair();
      point(null);keep.hidden=true;
      if(held){held.remove();held.width=held.height=1;held=null}
      retry.textContent=text('重试','Retry');
      if(bottle)bottle.disabled=false;
      resetBottle();
      if(bottle)bottle.hidden=true;
      epoch++;capture.disabled=false;host.classList.remove('taking10');
      clearTimeout(timer);clearTimeout(watchdog);
      if(vfc&&video.cancelVideoFrameCallback)try{video.cancelVideoFrameCallback(vfc)}catch{}
      vfc=0;last=-1;previous=null;latch.reset();
      const old=stream;stream=null;
      if(old){for(const t of old.getTracks())t.onended=t.onmute=null;stop(old)}
      video.pause();video.srcObject=null;temp.width=temp.height=1;
      host.classList.remove('mc-playing');
      capture.hidden=pause.hidden=retry.hidden=true;
    }
    function finish(fn=onClose,value){
      if(finished)return;
      finished=true;current=null;release();
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('pagehide',shutdown);
      if(host.open)host.close();
      latch.clear();host.remove();
      if(typeof fn==='function')fn(value);
    }
    function shutdown(){finish()}
    function visibility(){if(document.hidden)shutdown()}
    function fail(kind){
      release();
      const info={
        permission:text('相机权限未开启。可选择图片，或允许相机后重试。','Allow camera access and retry, or choose an image.'),
        secure:text('这里无法打开相机。请使用安全连接或选择图片。','Use a secure connection or choose an image.'),
        interrupted:text('相机已中断，请重试或选择图片。','Camera interrupted. Retry or choose an image.'),
        unavailable:text('暂时无法使用相机，请选择图片或重试。','Camera unavailable. Choose an image or retry.'),
        timeout:text('没有收到相机画面。请检查权限或选择图片。','No camera image. Check permissions or choose an image.')
      };
      speak(info[kind]);retry.hidden=kind==='secure';
    }
    function renderCount(){
      host.querySelector('.mc-history').hidden=!latch.size;
      get('Count').textContent=text('已扫到 '+latch.size+' 个编号',latch.size+' scanned');
    }
    function receive(codes,now){
      lastSingle=codes.length===1?codes[0]:'';
      if(mutedCode&&lastSingle===mutedCode)return;
      mutedCode='';
      const result=latch.observe(codes,now);
      const code=codes[0];
      if(result==='added'){
        const button=document.createElement('button');
        button.type='button';button.dataset.code=code;button.textContent=code;
        button.onclick=()=>finish(onPick,code);
        get('List').prepend(button);renderCount();
        speak(text('已记录，可扫下一盒。','Saved. Scan the next box.'),true);
      }else if(result==='repeat')speak(text('此编号已记录，请换下一盒。','Already saved. Try another box.'),true);
      else if(result==='many')speak(text('出现多个条码，请只对准一个。','More than one code. Frame just one.'));
      else if(result==='hold')speak(text('请保持不动，正在核对…','Hold still for a second read…'));
      else speak(text('靠近一些，让条码完整入镜。','Move closer and keep the full barcode in view.'));
    }
    function guide(){
      const sample=measure(ctx.getImageData(0,0,temp.width,temp.height).data,temp.width,temp.height,previous);
      previous=sample.luma;
      point(sample.status==='glare'?sample.spot:null);
      const coach={
        dark:text('补光','Low light'),glare:text('避开反光','Glare'),bright:text('减弱光线','Too bright'),
        moving:text('请稳住','Hold still'),soft:text('等待对焦','Focus'),aim:text('取景中','Live')
      };
      mark16(coach[sample.status],++samples16);
      const hints={
        dark:text('光线偏暗，移到更亮的位置。','Low light. Move to a brighter spot.'),
        glare:guides?text('黄圈处可能反光。侧移手机，药名朝前。','Possible glare near the ring. Shift sideways and turn the label toward you.'):
          text('黄圈处可能反光。轻斜手机，让亮斑移开。','Possible glare near the ring. Tilt slightly to move it.'),
        bright:text('画面偏亮，请稍微调整角度。','Very bright. Tilt away from glare.'),
        moving:text('请稳住手机，再拍摄。','Hold the camera steady.'),
        soft:text('对准小字，稍等镜头对焦。','Frame the print and let the camera focus.'),
        aim:text('检查四边和小字，清晰后拍照。','Check the edges and text before capture.')
      };
      speak(guides&&sample.status==='aim'?text('确认药名两端清晰，再拍照。','Check both ends of the name before capture.'):hints[sample.status]);
    }
    function schedule16(id){
      if(!valid(id))return;
      let fired=false,token;
      function tick(isVideo){
        if(fired||!valid(id))return;
        fired=true;clearTimeout(timer);
        if(!isVideo&&token!==undefined)try{video.cancelVideoFrameCallback?.(token)}catch{}
        source16=isVideo?'video':'clock';vfc=0;
        frame(id,stamp16());
      }
      if(typeof video.requestVideoFrameCallback==='function'){
        try{
          token=vfc=video.requestVideoFrameCallback(()=>tick(true));
          timer=setTimeout(()=>tick(false),225);
          return;
        }catch{}
      }
      tick(false);
    }
    function frame(id,stamp){
      if(!valid(id))return;
      const now=performance.now();
      if(video.readyState>=2&&video.videoWidth>0&&video.videoHeight>0&&stamp!==last){
        last=stamp;lastFrame=now;
        if(!host.classList.contains('mc-playing')){
          host.classList.add('mc-playing');capture.hidden=dual.hidden=scan;pause.hidden=!scan;if(bottle){bottle.hidden=false;if(reopenBottle){reopenBottle=false;bottle.click()}}
        }
        const scale=Math.min(1,(scan?1440:176)/Math.max(video.videoWidth,video.videoHeight));
        const w=Math.max(1,Math.round(video.videoWidth*scale)),h=Math.max(1,Math.round(video.videoHeight*scale));
        if(temp.width!==w||temp.height!==h){temp.width=w;temp.height=h;previous=null}
        try{
          ctx.drawImage(video,0,0,w,h);
          if(scan)receive(scope.MEBarcode.scan(temp),now);
          else if(!capture.disabled)guide();
        }catch{fail('unavailable');return}
      }
      timer=setTimeout(()=>{
        if(!valid(id))return;
        schedule16(id);
      },scan?145:180);
    }
    function monitor(id){
      if(!valid(id))return;
      if(performance.now()-lastFrame>15000){fail('timeout');return}
      watchdog=setTimeout(()=>monitor(id),1200);
    }
    async function start(){
      if(finished||document.hidden){shutdown();return}
      release();paused=false;pause.textContent=text('暂停','Pause');
      if(!navigator.mediaDevices?.getUserMedia||!scope.isSecureContext){fail('secure');return}
      const id=epoch;
      speak(text('正在打开后置相机…','Starting the rear camera…'));
      lastFrame=performance.now();monitor(id);
      try{
        let media;
        const rear={ideal:'environment'};
        try{
          media=await navigator.mediaDevices.getUserMedia({video:{facingMode:rear,width:{ideal:scan?1920:3200},height:{ideal:scan?1080:2400}},audio:false});
        }catch(err){
          if(!valid(id)||document.hidden||!['OverconstrainedError','ConstraintNotSatisfiedError'].includes(err.name))throw err;
          media=await navigator.mediaDevices.getUserMedia({video:{facingMode:rear},audio:false});
        }
        if(!valid(id)||document.hidden){stop(media);if(valid(id))shutdown();return}
        stream=media;
        for(const t of media.getVideoTracks()){
          t.onended=()=>{if(valid(id))fail('interrupted')};
          // A muted live track can keep presenting the same video image.
          // Discard an in-flight capture rather than accepting stale views.
          t.onmute=()=>{if(valid(id)&&capture.disabled)fail('interrupted')};
        }
        video.muted=true;video.playsInline=true;video.srcObject=media;
        await video.play();
        if(valid(id)){
          schedule16(id);
        }
      }catch(err){if(valid(id))fail(['NotAllowedError','SecurityError'].includes(err.name)?'permission':'unavailable')}
    }
    pause.onclick=()=>{
      if(paused){start();return}
      release();paused=true;pause.hidden=false;pause.textContent=text('继续扫码','Resume');
      speak(text('已暂停，相机已关闭。','Paused. Camera off.'));
    };
    async function sampleBurst(id,w,h,limit,tracker){
      let best=null,top=-1,first=null,bestLuma=null,warnings=0,bestReflection=false;
      const thumb=document.createElement('canvas'),g=thumb.getContext('2d',{willReadFrequently:true});
      const scale=Math.min(1,420/Math.max(w,h)),k=Math.min(1,limit/Math.max(w,h));
      thumb.width=Math.max(1,Math.round(w*scale));thumb.height=Math.max(1,Math.round(h*scale));
      try{
       for(let n=0;n<3;n++){
        if(n){
          const sampleTime=stamp16();
          await new Promise(resolve=>setTimeout(resolve,90));
          if(!valid(id)||document.hidden)return;
          if(stamp16()===sampleTime&&!(await next16(id,240)))continue;
        }
        if(!valid(id)||!stream||document.hidden)return;
        if(video.readyState<2||video.videoWidth!==w||video.videoHeight!==h)break;
        tracker?.observe();
        g.drawImage(video,0,0,thumb.width,thumb.height);
        const data=g.getImageData(0,0,thumb.width,thumb.height).data;
        const state=measure(data,thumb.width,thumb.height,first);
        if(!first)first=state.luma;
        if(state.status==='moving')continue;
        const reflection=state.status==='glare';
        if(reflection)warnings++;
        const score=sharpness(data,thumb.width,thumb.height);
        if(best){
          const delta=washout(bestLuma,state.luma,thumb.width,thumb.height)-
                      washout(state.luma,bestLuma,thumb.width,thumb.height);
          // A small, local change can decide a close tie. Never compensate
          // for gross blur, uniform exposure changes or a missing frame.
          const bonus=Math.abs(delta)>.001&&Math.abs(delta)<.15?
            Math.sign(delta)*Math.min(.048,.012+Math.abs(delta)*2):0;
          // Break close ties in favour of a clean patch. Strong blur or
          // large movement still disqualifies a candidate.
          const cleanBonus=(Number(bestReflection)-Number(reflection))*.016;
          if(score+bonus+cleanBonus<=top+.007)continue;
        }
        bestLuma=state.luma;bestReflection=reflection;
        if(!best){
          best=document.createElement('canvas');best.width=Math.max(1,Math.round(w*k));best.height=Math.max(1,Math.round(h*k))
        }
        best.getContext('2d').drawImage(video,0,0,best.width,best.height);top=score;
       }
       if(!valid(id))return;
       if(!best)return;
       const chosen=best;best=null;
       return {chosen,warnings};
      }finally{thumb.width=thumb.height=1;if(best)best.width=best.height=1}
    }

    async function take(two){
      if(!stream||capture.hidden||capture.disabled||video.readyState<2)return;
      if(stream.getVideoTracks().some(t=>t.muted||t.readyState==='ended')){fail('interrupted');return}
      const id=epoch,w=video.videoWidth,h=video.videoHeight;
      if(!w||!h)return;
      if(bottle)bottle.disabled=true;
      mark16(text('稳住手机','Hold steady'),0);point(null);capture.disabled=dual.disabled=true;host.classList.add('taking10');
      const frames=[];let tracker;
      try{
        if(two)tracker=newTracker(w,h);
        if(two)tip.textContent=text('只拍一件，让药名留在中央。轻移手机让亮斑移开，停住等拍完。','Center the name on one package. Tilt to move the glare, then hold still.');
        for(let i=0;i<(two?2:1);i++){
          if(i){
            speak(text('现在轻移手机到一侧，停住不要移回。请勿换药。','Tilt slightly now. Hold the new angle. Keep the same package.'));
            await tracker.follow(id);
            if(!valid(id)||document.hidden)return;
          }
          speak(two?text('请稳住，拍摄第 '+(i+1)+' 张…','Hold still for photo '+(i+1)+'…'):text('稳住手机，正在选清晰画面…','Hold still while we pick a clear frame…'));
          const shot=await sampleBurst(id,w,h,two?2048:3200,tracker);
          if(shot)frames.push(shot.chosen);
          if(!valid(id))return;
          if(!shot){fail('unavailable');return}
          if(!two){
            const c=frames.pop();
            if(guides&&shot.warnings===3)inspect(c);
            else finish(onPhoto,c);
            return;
          }
        }
        if(!valid(id))return;
        const track=tracker.finishTrack(frames);
        const views=frames.splice(0);tracker=null;
        try{await inspectPair(views,track)}catch{if(pair?.frames===views)fail('unavailable')}
      }catch{if(valid(id))fail('unavailable')}
      finally{
        if(tracker)tracker.mid.width=tracker.mid.height=tracker.extra.width=tracker.extra.height=1;
        for(const c of frames)c.width=c.height=1;
        if(valid(id)){capture.disabled=dual.disabled=false;host.classList.remove('taking10')}
      }
    }
    capture.onclick=()=>take(false);
    dual.onclick=()=>take(true);
    get('Clear').onclick=()=>{mutedCode=lastSingle;latch.clear();get('List').replaceChildren();renderCount();if(stream)speak(text('已清空，请移开原条码。','Cleared. Move the old barcode out of view.'))};
    get('File').onclick=()=>finish(onFile);
    get('Exit').onclick=shutdown;
    retry.onclick=()=>{reopenBottle=!!held;start()};
    host.addEventListener('cancel',e=>{e.preventDefault();shutdown()});
    host.addEventListener('close',shutdown,{once:true});
    window.addEventListener('pagehide',shutdown);
    document.addEventListener('visibilitychange',visibility);
    document.body.append(host);
    current=shutdown;
    try{host.showModal()}catch{finish(onFile);return}
    start();
  }
  scope.MECamera=Object.freeze({open,close});
})(globalThis);
