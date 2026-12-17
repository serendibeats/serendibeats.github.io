let scheme=1,seconds=64,geometry,tile
const bank=new Map()
function signal(w,rb){
 const code=['PWV5','PWV7','PWV3'][scheme]
 const use=rb?.[code],key=use||w
 if(!key)return null
 if(!bank.has(key)){
  const data=Uint8Array.from(atob(use||w.w),c=>c.charCodeAt(0))
  bank.set(key,{type:use?code:'audio',data,rate:use?150:w.rate,start:use?0:w.start,len:data.length/(use?[2,3,1][scheme]:3)})
 }
 return bank.get(key)
}
function gridBeat(k,u){
 const s=M.byID.get(k),g=s.grid||s.rb?.grid
 return g?.[floorIndex(g||[],s.grid?u:u*1000)]
}
function canvas(c,w,h,dpr=Math.min(2,devicePixelRatio)){
 const width=Math.round(w*dpr),height=Math.round(h*dpr)
 if(c.width!==width||c.height!==height){c.width=width;c.height=height}
 const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h)
 return g
}
function masterPeak(t){
 const s=signal(M.master)
 if(!s)return 0
 const i=3*Math.floor((t-s.start)*s.rate)
 return Math.max(...s.data.subarray(i,i+3),0)/255
}
function view(s,t){
 if(!s)return {wave:signal(M.master),u:t}
 const on=s.audible.find(r=>contains(r,t))
 const job=M.assignment.get(s.id)
 if(!on&&!job?.play.some(r=>contains(r,t)))return null
 const ref=M.source(s,t)
 if(ref&&s.wave&&on&&!on[3])return {wave:signal(s.wave,s.rb),u:ref[0],tint:ref[1]?null:'#58859b'}
 const w=s.model?.find(w=>t>=w.start&&t<w.start+w.w.length/4/w.rate)
 if(w&&on)return {wave:signal(w),u:t,tint:'#bda3f5'}
 if(!on&&job){
  const u=atKnot(job.curve,t)[2]
  if(u!=null&&s.wave)return {wave:signal(s.wave,s.rb),u,tint:'#596474'}
 }
 return null
}
function peak(g,p,x,y,dx,h,t,dt){
 if(p?.wave)column(g,p.wave,x,y,dx+.1,h,p.u,dt,p.tint)
}
function mini(c,s,t,span,all=false){
 const w=c.clientWidth,h=c.clientHeight
 if(!w||!h)return
 const g=canvas(c,w,h),dt=span/w
 for(let x=0;x<w;x+=.75){
  const u=t+(x-w/2)*dt
  peak(g,view(s,u),x,h/2,.75,h*.48,u,dt)
 }
 if(!all){g.fillStyle='#fff';g.fillRect(w/2,0,1,h)}
}
function overview(){
 const c=$('whole'),w=c.clientWidth,h=c.clientHeight
 if(!w||!h)return
 const g=canvas(c,w,h)
 const bars=M.meta.replay||D.replay||[]
 g.fillStyle='#334152'
 for(const [i,[a,v]] of bars.entries())g.fillRect(a*w/end,h-v*h*.88,Math.max(1,w/bars.length-1),h)
 g.fillStyle='#8194ad88'
 for(const s of M.scenes)g.fillRect(s.from*w/end,h*.58,1,h*.42)
 g.strokeStyle='#71e1d0';g.lineWidth=1;g.beginPath()
 for(const [t,v] of M.tempo)if(v)g.lineTo(t*w/end,h*(1-unit((v-118)/47))*.76+1)
 g.stroke()
}
function chartTracks(z){
 const scene=current(),ids=new Set(z.audible.map(s=>s.id))
 if(z.v>=scene.from-5&&z.v<scene.to+2)scene.tracks.forEach(k=>ids.add(k))
 for(const c of z.channels)if(c.rolling)ids.add(c.k)
 if(!ids.size)scene.tracks.forEach(k=>ids.add(k))
 return M.tracks.filter(s=>ids.has(s.id))
}
function drawChart(z){
 const c=$('chart'),w=c.clientWidth
 if(!w)return
 const tracks=chartTracks(z),scene=current(),n=tracks.length
 const slim=portrait&&!document.body.classList.contains('zoomed'),narrow=w<560||slim
 const head=slim?Math.round(document.body.clientWidth*.071):55
 const room=innerHeight-$('workspace').getBoundingClientRect().top-document.body.clientWidth*.62-5
 const lane=slim?Math.floor(Math.max(document.body.clientWidth*.042,(room-head)/n)):Math.min(65,Math.floor(150/n))
 const scale=slim?document.body.clientWidth/465:1
 const h=head+lane*n,left=Math.round(Math.min(narrow?124:210,w*(narrow?.34:.26)))
 const area=w-left
 c.style.height=h+'px'
 const a=seconds?T-seconds/2:Math.max(0,Math.min(T-3,scene.from-5))
 const span=seconds||Math.max(T+3,scene.to+5)-a,pp=area/span
 geometry={left,pp,a,w,tracks:tracks.map(s=>s.id)}
 const g=canvas(c,w,h)
 const key=[w,h,scene.id,scheme,seconds,span,geometry.tracks.join('.')].join('/')
 if(!tile||tile.key!==key||a<tile.start||a+span>tile.stop+.001){
  const start=a-(seconds?span*.36:0),stop=a+span+(seconds?span*.88:0)
  const sheet=document.createElement('canvas'),ratio=Math.min(2,devicePixelRatio),tw=(stop-start)*pp
  const p=canvas(sheet,tw,h,ratio),x=t=>(t-start)*pp
  tile={key,sheet,start,stop}
  p.fillStyle='#090c10';p.fillRect(0,0,tw,h)
  p.fillStyle='#10181c';p.fillRect(x(scene.from),0,(scene.to-scene.from)*pp,h)
  p.fillStyle='#131820';p.fillRect(0,0,tw,slim?11*scale:18)
  const step=[1,2,5,10,15,20,30,60,120,180,300,600].find(v=>v*pp>=(slim?42:57))||1200
  p.font=(slim?8*scale:10)+'px Menlo';p.textAlign='center'
  for(let t=Math.ceil(start/step)*step;t<stop;t+=step){
   if(t<0||t>end)continue
   p.fillStyle='#2c3641';p.fillRect(x(t),15,.75,h)
   p.fillStyle='#b0bfd0';p.fillText(time(t),x(t),slim?8*scale:13)
  }
  const dx=1/ratio,dt=dx/pp,master=signal(M.master)
  for(let j=0;j<sheet.width;j++){
   let t=start+j*dt
   if(master)column(p,master,j*dx,slim?20*scale:34,dx+.1,slim?8*scale:15,t,dt)
  }
  p.fillStyle='#78deca'
  for(const r of M.camera)if(r.to>=start&&r.from<stop)p.fillRect(x(r.from),head-4,Math.max(1,(r.to-r.from)*pp),3)
  tracks.forEach((s,i)=>{
   const y=head+i*lane,cc=M.color(s.id),j=M.assignment.get(s.id)
   p.fillStyle='#28303a';p.fillRect(0,y,tw,.8)
   for(const [a,b,tag,layer,weak] of s.audible){
    if(b<start||a>=stop)continue
    p.fillStyle=cc+(weak?'0b':'18');p.fillRect(x(a),y+1,(b-a)*pp,lane-2)
    p.fillStyle=layer?'#ffbd77':weak?'#a69b87':cc
    if(layer)p.fillRect(x(a),y+2,(b-a)*pp,3)
    else if(!slim&&tag&&lane>=40&&(b-a)*pp>30){
     p.textAlign='left';p.fillText(tag,Math.max(0,x(a))+4,y+11,Math.min(x(b),tw)-Math.max(0,x(a))-6)
    }
   }
   for(const [a,b,weak] of s.match||[]){
    p.fillStyle=weak===1?'#ffc76e88':'#88ede7aa';p.fillRect(x(a),y+lane-3,(b-a)*pp,1.5)
   }
   if(j){
    p.beginPath();p.strokeStyle=cc;p.lineWidth=1.25
    for(let k=Math.max(0,floorIndex(j.curve,start));k<j.curve.length;k++){
     const [t,f]=j.curve[k];p.lineTo(x(t),y+lane-4-f*(lane-9));if(t>stop)break
    }
    p.stroke()
   }
   for(let k=0;k<sheet.width;k++){
    const t=start+k*dt
    peak(p,view(s,t),k*dx,y+lane*.55,dx,lane*.32,t,dt)
   }
  })
 }
 g.drawImage(tile.sheet,left+(tile.start-a)*pp,0,(tile.stop-tile.start)*pp,h)
 g.fillStyle='#0b1016';g.fillRect(0,0,left,h)
 g.fillStyle='#131820';g.fillRect(0,0,left,slim?11*scale:18)
 function text(str,y,color,size=10,right=false,max=left-12){
  g.textAlign=right?'right':'left';g.fillStyle=color;g.font='600 '+size+'px Menlo';g.fillText(str,right?left-7:7,y,max)
 }
 text('TRACK  /  SOURCE',slim?8*scale:13,'#a8b7ca',slim?8*scale:10)
 text('LIVE SET',slim?21*scale:34,'#e6f0fa',slim?8*scale:11)
 if(!slim)text('MASTER',34,'#99aaba',10,true)
 text('CAM',head-3,'#74dfd2',slim?6.8*scale:10)
 tracks.forEach((s,i)=>{
  const y=head+i*lane,cc=M.color(s.id),c=z.channels.find(c=>c.k===s.id),live=z.audible.includes(s)
  const p=M.source(s,T),ch=M.assignment.get(s.id)?.channel
  g.fillStyle=cc+(live?'14':'08');g.fillRect(0,y,left,lane)
  g.fillStyle='#29313b';g.fillRect(0,y,left,1);g.fillStyle=cc;g.fillRect(0,y,2,lane)
  const top=slim?lane*.45:lane<36?10:lane<54?14:18
  text((slotNames[ch]||'·')+' '+s.title,y+top,cc,slim?Math.min(11*scale,lane*.413):12.5)
  const state=c?.rolling?live?'ON AIR':'PLAY · F0':live?'LAYER':c?.stage||'CLOSED'
  text(state,slim?y+lane*.87:y+top+(lane<36?10:15),'#dae7f3',slim?Math.min(9.5*scale,lane*.36):10)
  if((!slim||lane>23)&&p)text((p[1]?'':'~')+time(p[0],1),slim?y+lane*.87:y+top+15,'#e6eef6',slim?8*scale:10,true)
  if(!slim&&lane>=36){
   g.fillStyle=cc+'33';g.fillRect(7,y+top+20,left-14,2)
   g.fillStyle=cc;g.fillRect(7,y+top+20,(left-14)*(c?.f||0),2)
  }
  if(!slim&&lane>=54){
   const note=c?.rolling&&!live?'Closed · CDJ running':p?(p[1]?'Aligned':'Estimated')+' · file':live?'Layer · set time':'Timing only'
   text(note,y+lane-6,cc,10)
  }
 })
 const x=t=>left+(t-a)*pp
 $('cursor').style.left=x(T)+'px'
 $('needle').style.left=T/end*100+'%'
 const range=draft||loop
 $('range').hidden=!range
 if(range){
  const l=Math.max(left,x(range[0])),r=Math.min(w,x(range[1]))
  $('range').style.left=l+'px';$('range').style.width=Math.max(0,r-l)+'px'
 }
}
