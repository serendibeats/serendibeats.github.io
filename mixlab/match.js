// Find the end of a short window in the public master waveform. Cross-correlation
// removes differences in volume and encoding. Never keep a recording of the tab.
class SetLocator {
 constructor(ref,time){
  const {rate,w}=ref, step=rate===100?4:1
  this.rate=rate/step;this.stride=step;this.sourceRate=rate
  const bytes=atob(w)
  this.size=Math.floor(bytes.length/3)
  this.channels=[]
  for(let k=0;k<3;k++){
   const a=new Float32Array(this.size)
   for(let i=step-1;i<this.size;i++){
    let sum=0
    for(let j=0;j<step;j++)sum+=bytes.charCodeAt(3*(i-j)+k)**3
    a[i]=Math.cbrt(sum/step)
   }
   this.channels.push(a)
  }
  this.t=time;this.clear()
 }
 clear(){
  this.window=[[],[],[]];this.n=0;this.locked=false;this.misses=0;this.pending=null
 }
 scan(seconds,lo,hi){
  const count=Math.min(Math.round(seconds*this.rate),this.window[0].length)
  const a=this.channels
  const xs=this.window.map(w=>{
   const x=w.slice(-count)
   let avg=0,ss=0
   for(const v of x)avg+=v/count
   for(let i=0;i<count;i++){x[i]-=avg;ss+=x[i]*x[i]}
   const scale=ss>1e-10?1/Math.sqrt(ss):0
   return Float32Array.from(x,v=>v*scale)
  })
  const step=this.stride
  lo=Math.max(count*step,Math.floor(lo*this.sourceRate))
  hi=Math.min(this.size,Math.ceil(hi*this.sourceRate))
  let score=-1,pos=-1,runner=-1
  for(let i=lo;i<=hi;i++){
   let c=0
   for(let k=0;k<3;k++){
    const x=xs[k],y=a[k]
    let sum=0,sq=0,dot=0
    for(let j=0;j<count;j++){
     const v=y[i-1-step*(count-j-1)]
     sum+=v;sq+=v*v;dot+=v*x[j]
    }
    c+=dot/Math.sqrt(Math.max(1e-4,sq-sum*sum/count))
   }
   c/=3
   if(c>score){
    if(pos+3*step<i)runner=Math.max(runner,score)
    score=c;pos=i
   }else if(i>pos+3*step)runner=Math.max(runner,c)
  }
  return {t:pos/this.sourceRate,score,gap:score-runner}
 }
 push(bands){
  if(Math.max(...bands)<.0005){
   if(this.n){
    this.resume=this.locked
    this.clear()
   }
   return 'quiet'
  }
  this.n++
  for(let k=0;k<3;k++){
   const x=this.window[k];x.push(bands[k])
   if(x.length>160)x.shift()
  }
  if(this.locked){
   this.t+=1/this.rate
   if(this.n%4===0){
    const z=this.scan(.82,this.t-.1,this.t+.1)
    if(z.score<.56)this.misses++
    else {this.misses=0;this.t+=(z.t-this.t)*.25}
    if(this.misses>=2){this.clear();return 'search'}
   }
   return 'sync'
  }
  // A pause usually resumes within one browser buffer of the last good match.
  if(this.resume&&this.n===25){
   this.resume=false
   const expected=this.t+this.n/this.rate
   const z=this.scan(1,expected-.14,expected+.14)
   if(z.score>.86){this.locked=true;this.t=z.t;return 'sync'}
  }
  if(this.n>=40&&this.n%10===0){
   const global=this.n>=90&&this.n%30===0
   const z=global?this.scan(6,0,Infinity):this.scan(5,this.t-8,this.t+30)
   if(z.score>(global ? .78 : .76)&&z.gap>(z.score>.94 ? .009 : .015)){
    if(this.pending&&Math.abs((z.t-this.pending.t)-(this.n-this.pending.n)/this.rate)<.09){
     this.locked=true;this.t=z.t
     return 'sync'
    }
    this.pending={n:this.n,t:z.t}
   }
  }
  return 'search'
 }
}
let matcher
self.onmessage=({data})=>{
 if(data.ref){
  matcher=new SetLocator(data.ref,data.t)
  return
 }
 const status=matcher.push(data.bands)
 self.postMessage({status,t:matcher.t,at:data.at})
}
