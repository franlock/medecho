// A saturated core with a gradual falloff on opposite sides suggests a
// reflection. Reject large sheets of white, hard-edged cartons and fine type.
function labelHighlight(y,w,h,spot){
  const short=Math.min(w,h);
  if(short<48)return false;
  const stride=Math.max(1,Math.floor(short/82)),reach=Math.floor(short*.21);
  const radius=Math.max(2,Math.round(short*.024));
  const rays=[1,w,w+1,w-1];
  function shoulder(i,d){
    let middle=false,prev=y[i];
    for(let t=1;t<=reach;t++){
      const v=y[i+t*d];
      if(v>prev+14||prev-v>65)return false;
      if(v<244&&v>211)middle=true;
      if(v<213)return middle;
      prev=v;
    }
    return false;
  }
  // Optional point in normalized sensor coordinates for the live overlay.
  let matches=0;
  function remember(x,z){
    if(!spot)return;
    spot.x=(x+.5)/w;spot.y=(z+.5)/h;
  }
  for(let j=reach;j<h-reach;j+=stride)for(let x=reach;x<w-reach;x+=stride){
    const i=j*w+x;
    if(y[i]<249||y[i-radius]<246||y[i+radius]<246||
       y[i-radius*w]<246||y[i+radius*w]<246)continue;
    let pairs=0;
    for(const d of rays)if(shoulder(i,d)&&shoulder(i,-d))pairs++;
    if(pairs>=2&&++matches>=4){remember(x,j);return true;}
  }
  // A glossy surface need not clip. Look for a pale plateau with
  // smooth shoulders. Require several separate drops in each direction:
  // a carton outline or a printed black stroke is usually a single step.
  function gradient(i,d){
    const peak=y[i];let prior=peak,steps=0,biggest=0;
    for(let t=1;t<=reach;t++){
      const now=y[i+t*d],drop=prior-now;
      if(drop < -6||drop>68)return false;
      if(drop>=2){steps++;biggest=Math.max(biggest,drop)}
      if(peak-now>=26 && steps>=3 && biggest*1.7<peak-now)return true;
      prior=now;
    }
    return false;
  }
  const inner=Math.max(1,Math.round(short*.014));
  let count=0,x0=-1,y0=-1;
  for(let j=reach;j<h-reach;j+=stride)for(let x=reach;x<w-reach;x+=stride){
    const i=j*w+x,lo=y[i]-5;
    if(y[i]<232||y[i-inner]<lo||y[i+inner]<lo||y[i-inner*w]<lo||y[i+inner*w]<lo)continue;
    let votes=0;
    for(const d of rays){
      if(gradient(i,d)&&gradient(i,-d)&&++votes===2){
        if(Math.abs(x-x0)>short*.09||Math.abs(j-y0)>short*.09){x0=x;y0=j;count=0}
        if(++count>=3){remember(x,j);return true}
        break;
      }
    }
  }
  return false;
}
function assessFrame(rgba,w,h){
  const rad=16,m=Math.max(rad+2,(Math.min(w,h)*.07)|0);
  const lum=(x,y)=>yPlane[y*w+x];
  const yPlane=new Uint8Array(w*h);
  for(let i=0;i<w*h;i++){
    const j=i*4;
    yPlane[i]=(rgba[j]*77+rgba[j+1]*150+rgba[j+2]*29)>>8;
  }
  let n=0,sum=0,sum2=0,gsum=0;
  for(let y=m;y<h-m;y++)for(let x=m;x<w-m;x++){
    const c=lum(x,y),g=Math.abs(lum(x+1,y)-lum(x-1,y))+Math.abs(lum(x,y+1)-lum(x,y-1));
    n++;sum+=c;sum2+=c*c;gsum+=g;
  }
  if(n<32)return{blur:true,glare:false,contrast:0,sharpness:0};
  const mean=sum/n,contrast=Math.sqrt(Math.max(0,sum2/n-mean*mean)),sharpness=gsum/n;
  return{blur:sharpness<Math.max(4,contrast*.11),glare:labelHighlight(yPlane,w,h),contrast,sharpness};
}

if(typeof module!=="undefined"&&module.exports){module.exports=assessFrame;module.exports.labelHighlight=labelHighlight}
