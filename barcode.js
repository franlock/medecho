/* MedEcho | offline EAN-13 / UPC-A scanlines. No native detector or network.
 * An entry is a code candidate only. Never infer a medicine or complete a digit. */
(function(scope) {
  'use strict';
  // Four alternating runs per digit. G patterns are mirrored L widths.
  const L = ['3211','2221','2122','1411','1132','1231','1114','1312','1213','3112'];
  const patterns = L.concat(L.map(p => [...p].reverse().join(''))).map(p => [...p].map(Number));
  const parity = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
  const guards = [0,1,2,27,28,29,30,31,56,57,58];

  function normalize(input) {
    if (typeof input !== 'string' || !/^[0-9]{12,13}$/.test(input)) return '';
    const s = input.padStart(13, '0');
    if (/^0+$/.test(s)) return '';
    let sum = 0;
    for (let i=0; i<13; ++i) sum += Number(s[i]) * (i%2 ? 3 : 1);
    return sum%10 === 0 ? s : '';
  }

  // Pixel spans are measured at intensity crossings. Score each digit against
  // its own seven-module width so slight perspective changes are tolerated.
  function decode(lengths, offset, dir, moduleWidth, gain) {
    let digits='', sides='';
    for (let k=0; k<12; ++k) {
      const start=offset+dir*(3+4*k+(k>=6?5:0));
      const r0=lengths[start], r1=lengths[start+dir], r2=lengths[start+dir*2], r3=lengths[start+dir*3];
      const w=(r0+r1+r2+r3)/7;
      if (w<moduleWidth*.73 || w>moduleWidth*1.27) return '';
      const g=k<6?gain:-gain; // Left digits start white, right digits black
      const a=(r0+g)/w, b=(r1-g)/w, c=(r2+g)/w, d=(r3-g)/w;
      let best=Infinity, second=Infinity, match=-1;
      const limit=k<6?20:10;
      for(let i=0;i<limit;i++) {
        const p=patterns[i];
        const error=(p[0]-a)**2+(p[1]-b)**2+(p[2]-c)**2+(p[3]-d)**2;
        if(error<best){second=best;best=error;match=i}
        else if(error<second)second=error;
      }
      // No alternate-digit search to force parity or a valid check digit.
      if(best>1.18 || second-best<.105) return '';
      if(k<6)sides+=match<10?'L':'G';
      digits+=String(match%10);
    }
    const lead=parity.indexOf(sides);
    return lead<0?'':normalize(String(lead)+digits);
  }

  function extract(gray,n,threshold,out,lengths) {
    let prev=gray[0], black=prev<threshold, origin=0, m=0;
    const first=black?2:1;
    for(let i=1;i<n;i++) {
      const value=gray[i];
      if((value<threshold)!==black) {
        const edge=i-1+(threshold-prev)/(value-prev);
        lengths[m++]=edge-origin;
        origin=edge;
        black=!black;
      }
      prev=value;
    }
    lengths[m++]=n-origin;
    for(let i=first;i+59<m;i+=2) {
      if(lengths[i-1]<3 || lengths[i+59]<3)continue;
      let span=0;
      for(let j=i;j<=i+58;j++)span+=lengths[j];
      const u=span/95;
      if(u<.96 || lengths[i-1]<u*3.2 || lengths[i+59]<u*3.2)continue;
      let bias=0, valid=true;
      for(const j of guards) {
        const width=lengths[i+j];
        if(width<u*.29 || width>u*1.82){valid=false;break}
        bias+=(width-u)*(j%2?-1:1);
      }
      if(!valid)continue;
      const gain=Math.max(-.42*u,Math.min(.42*u,bias/guards.length));
      const forward=decode(lengths,i,1,u,gain);
      const reverse=decode(lengths,i+58,-1,u,gain);
      if(forward&&reverse&&forward!==reverse)continue;
      if(forward||reverse)out.add(forward||reverse);
    }
  }

  function scan(canvas) {
    if(!canvas || typeof canvas.getContext!=='function')return [];
    const w=canvas.width,h=canvas.height;
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||Math.max(w,h)<98 ||
       Math.max(w,h)>16384 || w*h>20000000)return [];
    let rgba;
    try{rgba=canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data}
    catch(_){return []}
    if(!rgba || rgba.length!==w*h*4)return [];
    const row=new Uint8Array(Math.max(w,h)),runs=new Float64Array(row.length+1);
    const result=new Set();
    // Traverse axes and diagonals. A code needs three different scanlines
    // on the same axis. Threshold variants never count as extra votes.
    for(let axis=0;axis<4;axis++) {
      const diagonal=axis>=2;
      const across=diagonal?w+h-1:axis?w:h;
      const step=4*[1,w,w+1,w-1][axis];
      const stride=Math.max(1,Math.floor(across/(diagonal?200:280))), votes=new Map();
      for(let y=stride>>1;y<across;y+=stride) {
        const startX=Math.max(0,w-1-y),startY=Math.max(0,y-w+1);
        const n=diagonal?Math.min(w-startX,h-startY):axis?h:w;
        if(n<98)continue;
        const start=diagonal?startY*w+(axis===2?startX:w-1-startX):axis?y:w*y;
        let lo=255,hi=0;
        for(let x=0,p=4*start;x<n;x++,p+=step) {
          let lum=(rgba[p]*77+rgba[p+1]*150+rgba[p+2]*29)>>>8;
          if(rgba[p+3]!==255) lum=255-Math.round((255-lum)*rgba[p+3]/255);
          row[x]=lum;
          if(lum<lo)lo=lum;
          if(lum>hi)hi=lum;
        }
        if(hi-lo<45)continue;
        const found=new Set();
        for(const t of [.5,.36,.64])extract(row,n,lo+t*(hi-lo),found,runs);
        for(const code of found) {
          const v=(votes.get(code)||0)+1;
          votes.set(code,v);
          if(v>=3)result.add(code);
        }
      }
    }
    return [...result].sort();
  }

  const api=Object.freeze({scan,normalize});
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  else scope.MEBarcode=api;
})(typeof window==='undefined'?globalThis:window);
