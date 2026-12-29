// Locate candidate lines by repeated horizontal contrast. No dictionary or product-specific coordinates.
function proposeRegions(photo){
 const scale=Math.min(1,960/Math.max(photo.width,photo.height)),w=Math.round(photo.width*scale),h=Math.round(photo.height*scale);
 if(w<70||h<36)return [];
 const c=document.createElement('canvas'); c.width=w;c.height=h;
 const g=c.getContext('2d');g.drawImage(photo,0,0,w,h);
 const px=g.getImageData(0,0,w,h).data,edge=new Uint8Array(w*h),density=new Float32Array(h);
 for(let y=1;y<h-1;y++)for(let x=2;x<w-2;x++){
  const i=w*y+x,k=4*i;
  const d=Math.max(...[0,1,2].map(ch=>Math.abs(px[k+ch-8]-px[k+ch+8])));
  if(d>44){edge[i]=1;density[y]++}
 }
 const peaks=[];
 for (const margin of [0,.12,.22]){
 density.fill(0);
 for(let y=0;y<h;y++)for(let x=Math.round(margin*w);x<w*(1-margin);x++)density[y]+=edge[y*w+x];
 for(const min of [0.017,0.029,0.046,0.07,0.09]){
 let a=-1,b=-1;
 for(let y=0;y<h+5;y++){
  if(density[y]>Math.max(7,min*w)){if(a<0)a=y;b=y;continue}
  if(a<0||y-b<4)continue;
  const height=b-a+1,top=a;a=-1;
  if(height<9||height>h*.54)continue;
  let left=-1,right=-1,total=0;
  for(let x=0;x<=w+height;x++){
   let count=0;
   if(x<w)for(let yy=top;yy<=b;yy++)count+=edge[w*yy+x];
   if(count>=Math.max(2,height*.15)){if(left<0)left=x;right=x;total+=count;continue}
   if(left<0||x-right<Math.max(6,height*.50))continue;
   const width=right-left+1, x0=left,fill=total/(height*width);left=-1;total=0;
   if(width<height*2.3||width<w*.105||fill<.043||fill>.78)continue;
   const pad=Math.max(4,Math.round(height*.105));
   const rect={x0:Math.max(0,Math.floor((x0-pad)/scale)),y0:Math.max(0,Math.floor((top-pad)/scale)),x1:Math.min(photo.width,Math.ceil((right+pad+1)/scale)),y1:Math.min(photo.height,Math.ceil((b+pad+1)/scale))};
   peaks.push({rect,score:Math.pow(height,.62)*Math.sqrt(width)*Math.min(1,fill/.16)*(width/height>=3.5?1.35:1)});
  }
 }
 }
 }
 const selected=[];
 for(const {rect:r} of peaks.sort((a,b)=>b.score-a.score)){
  if(selected.some(s=>Math.max(0,Math.min(s.x1,r.x1)-Math.max(s.x0,r.x0))*Math.max(0,Math.min(s.y1,r.y1)-Math.max(s.y0,r.y0))>.46*Math.min((s.x1-s.x0)*(s.y1-s.y0),(r.x1-r.x0)*(r.y1-r.y0))))continue;
  selected.push(r);if(selected.length===4)break;
 }
 return selected;
}
// Alternative contrast for light lettering on coloured packaging. Preserve original pixels.
function inkLayer(src){
 const out=document.createElement('canvas');out.width=src.width;out.height=src.height;
 const g=out.getContext('2d');g.drawImage(src,0,0);
 const im=g.getImageData(0,0,src.width,src.height),p=im.data;
 let colorful=0,neutral=0;
 for(let i=0;i<p.length;i+=4){
  const max=Math.max(p[i],p[i+1],p[i+2]),min=Math.min(p[i],p[i+1],p[i+2]);
  const delta=max-min;
  colorful+=Number(delta>48);neutral+=Number(delta<35&&min>145);
  p[i]=p[i+1]=p[i+2]=delta;
 }
 if(colorful<p.length/4*.35||neutral<p.length/4*.015)return null;
 g.putImageData(im,0,0);return out;
}
