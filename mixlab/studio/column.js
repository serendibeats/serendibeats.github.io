function column(g,s,x,y,w,h,t,sec,tint){
 const a=Math.floor((t-s.start)*s.rate);if(a<0||a>=s.len)return;
 const b=Math.min(s.len,Math.max(a+1,Math.ceil((t+sec-s.start)*s.rate))),v=s.data;
 function mark(f,c){if(f<.018)return;g.fillStyle=c;g.fillRect(x,y-h*f,w,2*h*f)}
 if(s.type==='PWV3'||s.type==='PWV5'){
  let peak=0,u=0;
  for(let j=a;j<b;j++){
   let val=scheme===2?v[j]:v[2*j]*256+v[2*j+1],amp=scheme===2?val&31:(val>>2)&31;
   if(amp>=peak){u=val;peak=amp}
  }
  if(!peak)return;
  if(scheme===2){let m=u>>5;mark(peak/31,`rgb(${m*21},${94+m*21},255)`)}
  else{
   const r=(u>>13)&7,m=(u>>10)&7,z=(u>>7)&7,n=230/Math.max(1,r,m,z);
   mark(peak/31,`rgb(${r*n+17|0},${m*n+17|0},${z*n+17|0})`)
  }return
 }
 let lo=0,md=0,hi=0;
 for(let j=3*a;j<3*b;j+=3){
  if(v[j]>lo)lo=v[j];if(v[j+1]>md)md=v[j+1];if(v[j+2]>hi)hi=v[j+2]
 }
 if(s.type==='PWV7'){let tmp=lo;lo=hi/127;hi=md/127;md=tmp/127}
 else{
  const exp=s.rate<50?3.45:1.45,div=s.rate<50?237:255;
  lo=unit(lo/div)**exp;md=unit(md/div)**exp;hi=unit(hi/div)**exp
 }
 const lev=Math.min(1,Math.max(lo,md*.91,hi*.65));
 if(tint){mark(lev,tint);mark(Math.min(lev,hi*.3+md*.12),'#eef7ff');return}
 if(scheme===0){
  const amp=213/Math.max(.1,lo,md,hi);mark(lev,`rgb(${29+lo*amp|0},${35+md*amp|0},${42+hi*amp|0})`)
 }else if(scheme===2){
  mark(lev,`rgb(${30+132*hi|0},${92+146*md|0},255)`)
 }else{
  mark(lev,lo>=md*.91?'#3075d7':'#f0904d');
  mark(Math.min(lo,md*.77),'#ff9e4d');
  mark(Math.min(lev,hi*.38+md*.11),'#e3efff');
 }
}
