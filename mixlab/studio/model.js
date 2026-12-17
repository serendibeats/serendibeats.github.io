// MixLab v1. Project seconds, half-open windows. No UI state inside the sampler.
const unit=x=>Math.min(1,Math.max(0,x))
const palette=['#f5ad79','#62e2d5','#b7a3ff','#7cc6ff']
const contains=(row,t)=>row[0]<=t&&t<row[1]
function floorIndex(rows,t){
 let i=-1,j=rows.length
 while(i+1<j){const m=(i+j)>>1;if(rows[m][0]<=t)i=m;else j=m}
 return i
}
function atKnot(rows,t){
 const i=floorIndex(rows,t),l=rows[i],r=rows[i+1]
 if(!l)return []
 if(!r||l[0]===t)return l
 const p=unit((t-l[0])/(r[0]-l[0]))
 // Never interpolate a seek, a gap or a discrete loop setting.
 return l.map((x,k)=>x==null||r[k]==null||k===9||k===2&&Math.abs(r[k]-x)>1.5*(r[0]-l[0])?x:x+(r[k]-x)*p)
}
function analysis(meta,data){
 const check=(ok,why)=>{if(!ok)throw Error('Set package · '+why)}
 const finite=Number.isFinite, duration=meta.duration
 const validId=v=>Number.isInteger(v)&&v>0
 check(meta.version===1&&/^[a-z0-9][a-z0-9_-]*$/.test(meta.id)&&meta.artist&&meta.event,'id, artist, event or version')
 check(finite(duration)&&duration>0&&finite(meta.start)&&meta.start>=0&&meta.start<duration,'start / duration')
 check(!meta.video||/^[0-9A-Za-z_-]{11}$/.test(meta.video),'video ID')
 const slots=meta.slots||['L2','L1','R1','R2']
 check(slots.length===4&&slots.every(s=>typeof s==='string'),'slot labels')
 const {tracks,scenes,decks=[],events=[],camera=[],sections=[],tempo=[],master}=data
 check(tracks?.length&&scenes?.length,'tracks / scenes')
 const byID=new Map(),assignment=new Map()
 check(!meta.reviews||meta.reviews.every(r=>Array.isArray(r)&&r.length===2&&r.every(s=>typeof s==='string')),'reviews')
 for(const r of sections)
  check(finite(r[0])&&r[0]>=0&&r[0]<duration,'marker')
 function sorted(rows,name){
  check(Array.isArray(rows)&&rows.every((r,i)=>Array.isArray(r)&&r.every(x=>x==null||finite(x))&&finite(r[0])&&(!i||rows[i-1][0]<r[0])),name)
 }
 function wave(w){
  if(w)check(finite(w.rate)&&w.rate>0&&finite(w.start)&&typeof w.w==='string'&&w.w.length%4===0&&/^[A-Za-z0-9+/]+$/.test(w.w),'wave')
 }
 wave(master);sorted(tempo,'tempo')
 for(const s of tracks){
  check(validId(s.id)&&!byID.has(s.id)&&s.title&&finite(s.start)&&s.start>=0&&s.start<duration,'track '+s.id)
  check(s.audible?.every(([a,b])=>finite(a)&&finite(b)&&a>=0&&a<b&&b<=duration),'audible '+s.id)
  sorted(s.clocks||[],'clocks '+s.id)
  wave(s.wave);s.model?.forEach(wave)
  check(!s.cover||/^data:image\/(?:jpeg|png|webp);base64,[\w+/=]+$/.test(s.cover),'cover '+s.id)
  byID.set(s.id,s)
 }
 const validTracks=ids=>Array.isArray(ids)&&ids.length&&ids.every(k=>byID.has(k))
 for(const [i,s] of scenes.entries()){
  check(s.id===i+1&&s.title&&validTracks(s.tracks)&&[s.from,s.to,s.focus].every(finite)&&s.from>=0&&s.to<=duration&&s.to>s.from&&s.from<=s.focus&&s.focus<=s.to&&(!i||s.from>=scenes[i-1].from),'scene '+s.id)
 }
 for(const j of decks){
  check(validTracks(j.tracks)&&validId(j.key)&&Number.isInteger(j.channel)&&slots[j.channel]&&
    [j.load,j.ready,j.clear].every(finite)&&0<=j.load&&j.load<=j.ready&&j.ready<=j.clear&&j.play?.every(([a,b],i)=>a>=j.load&&a<b&&b<=j.clear&&(!i||j.play[i-1][1]<=a)), 'deck '+j.key)
  check(!decks.some(o=>j!==o&&(o.key===j.key||j.channel===o.channel&&o.load<j.clear&&o.clear>j.load)),'overlapping deck '+j.key)
  sorted(j.curve,'curve '+j.key)
  check(j.curve.every(r=>r[1]>=0&&r[1]<=1&&finite(r[1])),'fader '+j.key)
  for(const k of j.tracks){check(!assignment.has(k),'duplicate track '+k); assignment.set(k,j)}
 }
 for(const e of [...events,...camera])check(finite(e.from)&&finite(e.to)&&e.to>e.from,'event range')
 for(const c of camera)check(finite(c.time)&&(!c.images||c.images.every(p=>/^[a-z0-9_/-]+\.(?:jpe?g|png|webp)$/i.test(p))),'camera')
 const shots=(data.rmx?.shots||[]).map(r=>r.audit||!data.rmx.panel?.stillViews?r:
  {...r,audit:{dir:'still',pts:[r.time],at:0,window:[0,1],cues:[],view:r.zone,seen:r.seen,why:r.limit,still:true}})
 for(const r of shots)check(finite(r.from)&&finite(r.to)&&r.from<=r.time&&r.time<=r.to&&r.to>r.from&&/^[a-z0-9_/-]+\.(?:jpe?g|png|webp)$/i.test(r.image),'RMX camera record')
 // Supplementary review follows the set clock independently of the numbered
 // camera records and their original sound measurements.
 const moments=data.rmx?.moments||[]
 check(Array.isArray(moments),'RMX moments')
 moments.forEach((m,i)=>{
  check([m.from,m.to,m.time].every(finite)&&m.from>=0&&m.from<=m.time&&m.time<m.to&&m.to<=duration&&
   (!i||moments[i-1].to<=m.from)&&['hand','reach','light'].includes(m.kind)&&
   typeof m.title==='string'&&typeof m.seen==='string','RMX moment')
  check(!m.images||m.images.every(p=>/^(?:[a-z0-9_-]+\/)+[a-z0-9_-]+\.webp$/i.test(p)),'RMX still')
  // Append to preserve all published scene numbers. The interval lookup stays chronological.
  if(m.audit){
   check(m.audit.supplement===i+1&&m.sound?.n===shots.length+1,'Supplement link')
   shots.push(m)
  }
  check(!m.boxes||(m.kind!=='reach'&&typeof m.area==='string'&&Array.isArray(m.boxes)&&
   m.boxes.length<=2&&m.boxes.every(b=>Array.isArray(b)&&b.length===4&&b.every(finite)&&
    b[2]>0&&b[3]>0&&b[0]>=b[2]/2&&b[0]+b[2]/2<=100&&b[1]>=b[3]/2&&b[1]+b[3]/2<=100)),'RMX area')
 })
 const momentAt=t=>moments.find(m=>m.from<=t&&t<m.to)||null
 const panel=data.rmx?.panel
 const asset=/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/
 if(panel){
  check(shots.length>0&&shots.every(r=>r.audit),'FX panel requires reviewed views')
  check(finite(panel.width)&&panel.width>0&&finite(panel.height)&&panel.height>0&&/^[a-z0-9_/-]+\.(?:webp|png|jpg)$/i.test(panel.image),'FX panel')
  for(const c of Object.values(panel.controls)){
   check(['knob','button','lever','pad'].includes(c.type)&&typeof c.name==='string'&&[c.x,c.y,c.r].every(finite)&&c.x>=0&&c.x<=panel.width&&c.y>=0&&c.y<=panel.height&&c.r>0,'FX control')
  }
 }
 for(const r of shots)if(r.audit){
  const {dir,pts,at,cues,window:[a,b]}=r.audit
  check(panel&&asset.test(dir)&&Array.isArray(pts)&&pts.length>0&&pts.every((x,i)=>finite(x)&&(!i||x>pts[i-1])),'FX filmstrip')
  check([a,at,b].every(Number.isInteger)&&0<=a&&a<=at&&at<b&&b<=pts.length&&pts[a]>=r.from-.001&&pts[b-1]<=r.to+.001,'FX time range')
  if(r.audit.supplement)check(Math.abs(pts[a]-r.from)<.001&&Math.abs(pts[b]-r.to)<.001&&Math.abs(pts[at]-r.time)<.001,'Supplement frame anchors')
  if(r.sound){
   const s=r.sound,ref=s.ref,vec=v=>Array.isArray(v)&&v.length===5&&v.every(finite)
   check([s.a,s.b,s.bpm].every(finite)&&s.a>=0&&s.a<r.from&&s.b>r.to&&s.b<=duration&&s.bpm>0&&byID.has(s.source),'sound window')
   check([s.heard,s.why,s.headline,s.kind].every(v=>typeof v==='string')&&s.fromTime===r.from&&s.toTime===r.to,'sound reading')
   for(const v of ref?[s.live,ref]:[s.live]){
    check(v?.trace?.length>1&&v.trace.every(vec)&&vec(v.levels?.[0])&&vec(v.mid)&&vec(v.post),'sound bands')
   }
   check(Array.isArray(s.pulse?.live)&&s.pulse.live.every(([dt,k],j,p)=>finite(dt)&&finite(k)&&dt+r.from>=s.a-.001&&dt+r.from<=s.b&&(!j||dt>p[j-1][0])),'sound pulse')
   if(ref)check(byID.has(ref.key)&&finite(ref.pos)&&ref.pos>=0&&finite(ref.corr)&&finite(ref.speed)&&ref.speed>0&&ref.speed*(s.b-s.a)<=30&&ref.trace.length===s.live.trace.length&&vec(s.residual?.mid)&&vec(s.residual?.post)&&
    (ref.local===true||(ref.local==null&&ref.url==null)||/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(ref.url)),'sound comparison')
  }
  for(const c of cues){
   const lamp=c.hand==='LED'&&c.region===true&&['lit','dim'].includes(c.signal)
   check(Object.hasOwn(panel.controls,c.id)&&(lamp||(!c.signal&&(['L','R'].includes(c.hand)||(c.hand==='?'&&c.example===true)))),'FX hand')
   if(c.hover)check(c.keys.every(([,v])=>v===0),'FX position only')
   const control=panel.controls[c.id]
   check(c.keys.length>=2&&c.keys.every(([j,v],i)=>Number.isInteger(j)&&j>=a&&j<b&&(!i||j>c.keys[i-1][0])&&finite(v)&&
    (c.region?v===0:control.type==='knob'?Math.abs(v)<=180:v>=0&&v<=1)),'FX gesture')
  }
 }
 function fxFrame(r,t){
  const a=r.audit.pts
  let l=0,u=a.length-1
  while(l<u){const m=(l+u)>>1;if((a[m]+a[m+1])/2<=t)l=m+1;else u=m}
  if(r.audit.supplement&&r.from<=t&&t<r.to){
   // Follow the actual presentation interval rather than switching to the next frame halfway through.
   const [first,end]=r.audit.window
   return Math.min(end-1,Math.max(first,a[l]>t+.00085?l-1:l))
  }
  return l
 }
 // One sample uses one source frame. Forward play, dragging, reverse steps and
 // the slow viewer must all resolve to exactly the same control overlays.
 function fxCues(r,j,simulate=true){
  if(!r?.audit||!Number.isInteger(j))return []
  const {pts,cues}=r.audit,out=[]
  for(const c of cues){
   const k=c.keys
   if((!simulate&&!c.region)||j<k[0][0]||j>k.at(-1)[0])continue
   let i=1
   while(k[i][0]<j)i++
   const [a,x]=k[i-1],[b,y]=k[i],u=(pts[j]-pts[a])/(pts[b]-pts[a])
   out.push({id:c.id,hand:c.hand,control:panel.controls[c.id],region:c.region===true,example:c.example===true,signal:c.signal,hover:c.hover,
    value:x+(y-x)*u,turn:c.keys.some(row=>row[1]!==0)})
  }
  return out
 }
 // These intervals describe photographed views. A still can be the final
 // frame in its shot, so include the last frame here (audio uses [a,b)).
 const rmxAt=t=>shots.reduce((best,r)=>{
  if(r.from>t||r.to<t||(r.audit?.supplement&&t===r.to))return best
  if(best?.audit?.still&&r.audit?.supplement)return r
  if(best&&r.audit?.supplement&&!best.audit?.supplement)return best
  return !best||Math.abs(t-r.time)<Math.abs(t-best.time)?r:best
 },null)
 const color=k=>palette[assignment.get(k)?.channel]||'#a7b7c7'
 const nearest=t=>scenes.reduce((best,s)=>{
  const gap=p=>Math.max(0,p.from-t,t-p.to)
  return gap(s)<gap(best)||gap(s)===gap(best)&&s.from<=t?s:best
 })
 function source(s,t){
  const a=s.clocks||[],i=floorIndex(a,t),l=a[i],r=a[i+1]
  if(!l||l[1]==null||t-l[0]>(s.clockStep||1))return null
  const speed=r&&r[0]-l[0]<=1?(r[1]-l[1])/(r[0]-l[0]):0
  return [l[1]+(t-l[0])*(speed>.7&&speed<1.35?speed:s.speed||1),l[2]]
 }
 function state(t){
  const audible=tracks.filter(s=>s.audible.some(r=>contains(r,t)))
  const actions=events.filter(e=>e.from<=t&&t<e.to).sort((a,b)=>b.weight-a.weight||b.from-a.from)
  const channels=slots.map((name,i)=>{
   const j=decks.find(j=>j.channel===i&&t>=j.load&&t<j.clear)
   const track=j&&byID.get(j.tracks.filter(k=>byID.get(k).start<=t).at(-1)??j.tracks[0])
   const run=j?.play.find(row=>contains(row,t)),rolling=!!run
   const k=track?.id,entry=run||j?.play.find(row=>row[0]>t)||j?.play.at(-1)
   const [,f=0,u=null,hi=null,mid=null,low=null,filter=0,pitch=null,meter=null,loop=0,dub=0]=j?atKnot(j.curve,t):[]
   const live=audible.includes(track),active=f>0
   const stage=!j?'IDLE':t<j.ready?'LOAD':rolling?'PLAY':t>=j.play.at(-1)?.[1]?'STOP':'CUE'
   return {i,k,track,job:j,active,rolling,live,stage,hue:track?palette[i]:'#798897',
    cover:track?.cover,vocal:track?.vocal,age:rolling?t-run[0]:-1,s:j?{u,play:entry?.[0]}:null,
    bands:[hi,mid,low],f,meter,filter:filter||0,pitch,loop,dub:dub||0,
    actions:actions.filter(e=>j&&e.key===j.key)}
  })
  const fxEvent=actions.find(e=>e.type==='djm'),chan=channels.find(c=>c.job&&c.job.key===fxEvent?.key)
  const fx=fxEvent&&chan?['djm',chan.i,fxEvent.from,fxEvent.to,fxEvent.label]:null
  const bpm=tempo[floorIndex(tempo,t)]?.[1]
  return {v:t,channels,audible,actions,bpm,on:!!fx,fx,freq:[!!fx,!!fx,!!fx],depth:0}
 }
 return {meta,slots,tracks,rmxAt,shots,moments,momentAt,panel,fxFrame,fxCues,scenes,decks,events:[...events].sort((a,b)=>a.from-b.from),camera:[...camera].sort((a,b)=>a.time-b.time),sections,master,tempo,byID,assignment,color,nearest,source,state}
}
if(typeof module!=='undefined')module.exports={analysis,atKnot}
