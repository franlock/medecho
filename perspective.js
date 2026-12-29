/* Four-point planar rectification, with the original kept independently. */
(function(scope){
'use strict';
const clamp=(v,a,b)=>Math.min(b,Math.max(v,a));
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function valid(p){
 if(!Array.isArray(p)||p.length!==4||p.some(r=>!Array.isArray(r)||r.length!==2||r.some(x=>!Number.isFinite(x)||x<0||x>1)))return false;
 let area=0;
 for(let i=0;i<4;i++){
  const a=p[i],b=p[(i+1)%4],c=p[(i+2)%4];
  if(length(a,b)<.055||(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])<.004)return false;
  area+=a[0]*b[1]-a[1]*b[0];
 }
 return area>.036
}
function plane(p){
 const [[x,y],[b,c],[d,e],[f,g]]=p;
 const i=b-d,j=f-d,k=c-e,l=g-e,r=x-b+d-f,s=y-c+e-g,den=i*l-j*k;
 if(!Number.isFinite(den)||Math.abs(den)<1e-9)throw Error('degenerate');
 const a=(r*l-s*j)/den,h=(i*s-k*r)/den;
 return [b-x+a*b,f-x+h*f,x,c-y+a*c,g-y+h*g,y,a,h,1];
}
function warp(src,p){
 if(!valid(p))throw Error('corners');
 const sw=src.width,sh=src.height,z=p.map(([x,y])=>[x*(sw-1),y*(sh-1)]);
 let w=Math.max(length(z[0],z[1]),length(z[2],z[3])),h=Math.max(length(z[1],z[2]),length(z[3],z[0]));
 const k=Math.min(1,2560/Math.max(w,h),Math.sqrt(4200000/(w*h)));
 w=Math.round(w*k);h=Math.round(h*k);if(w<24||h<20)throw Error('small');
 const [a,b,c,d,e,f,g,j]=plane(z),img=src.getContext('2d').getImageData(0,0,sw,sh).data;
 const out=document.createElement('canvas');out.width=w;out.height=h;
 const ctx=out.getContext('2d'),data=ctx.createImageData(w,h),dst=data.data;
 for(let y=0,n=0;y<h;y++){
  const v=y/(h-1),x0=b*v+c,y0=e*v+f,t0=j*v+1;
  for(let x=0;x<w;x++,n+=4){
   const u=x/(w-1),t=1/(g*u+t0),qx=clamp((a*u+x0)*t,0,sw-1),qy=clamp((d*u+y0)*t,0,sh-1);
   const ix=Math.min(sw-2,Math.floor(qx)),iy=Math.min(sh-2,Math.floor(qy)),tx=qx-ix,ty=qy-iy;
   let off=4*(iy*sw+ix);
   for(let m=0;m<3;m++,off++){
    const hi=img[off]*(1-tx)+img[off+4]*tx,lo=img[off+4*sw]*(1-tx)+img[off+4*sw+4]*tx;
    dst[n+m]=hi*(1-ty)+lo*ty;
   }
   dst[n+3]=255;
  }
 }
 ctx.putImageData(data,0,0);return out
}
function thumbnail(src,max=460){
 const c=document.createElement('canvas'),k=Math.min(1,max/Math.max(src.width,src.height));
 c.width=Math.max(1,Math.round(src.width*k));c.height=Math.max(1,Math.round(src.height*k));
 const g=c.getContext('2d');g.drawImage(src,0,0,c.width,c.height);
 return g.getImageData(0,0,c.width,c.height)
}
// Fit each side to the first strong color transition from the border.
// Do not apply a proposal until the user can inspect and correct it.
function propose(src){
 const {data,width:w,height:h}=thumbnail(src),fallback=[[.08,.08],[.92,.08],[.92,.92],[.08,.92]];
 if(Math.min(w,h)<85)return fallback;
 function fit(axis,reverse){
  const n=axis?h:w,m=axis?w:h,points=[];
  for(let i=Math.floor(.24*m);i<.76*m;i+=2){
   const ix=u=>4*(axis?u*w+i:i*w+u),idx=x=>ix(reverse?n-1-x:x);
   const ref=idx(2);
   for(let j=6;j<n*.45;j++){
    const u=idx(j),v=idx(j-4);
    let diff=0,delta=0;
    for(let a=0;a<3;a++){diff+=Math.abs(data[ref+a]-data[u+a]);delta+=Math.abs(data[v+a]-data[u+a])}
    if(delta>68&&diff>82){points.push([i/m,reverse?1-(j-1)/n:(j-1)/n]);break}
   }
  }
  if(points.length<m*.115)return null;
  let best=[],step=Math.max(1,Math.floor(points.length/20));
  for(let i=0;i<points.length;i+=step)for(let j=i+step;j<points.length;j+=step){
   const [x,y]=points[i],[u,v]=points[j];if(u-x<.1)continue;
   const a=(v-y)/(u-x);if(Math.abs(a)>.8)continue;
   const good=points.filter(([s,t])=>Math.abs((s-x)*a+y-t)<.012);
   if(good.length>best.length)best=good;
  }
  if(best.length<points.length*.6)return null;
  const mean=k=>best.reduce((v,p)=>v+p[k],0)/best.length,x=mean(0),y=mean(1);
  const a=best.reduce((v,p)=>v+(p[0]-x)*(p[1]-y),0)/best.reduce((v,p)=>v+(p[0]-x)**2,0);
  return [a,y-a*x+(reverse?.009:-.009)]
 }
 const l=fit(0,false),r=fit(0,true),t=fit(1,false),b=fit(1,true);
 if(!l||!r||!t||!b)return fallback;
 const meet=([a,k],[c,v])=>{const x=(k+a*v)/(1-a*c);return[clamp(x,0,1),clamp(c*x+v,0,1)]};
 const p=[meet(l,t),meet(r,t),meet(r,b),meet(l,b)];return valid(p)?p:fallback
}
const api={valid,plane,warp,thumbnail,propose};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else scope.MEFrame=api;
})(globalThis);
