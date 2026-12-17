'use strict';
// Camera observations describe visible hardware. Only the rehearsal track
// supplies virtual channel numbers, fader positions and transport suggestions.
window.gearLights=(()=>{
 const banks={'Left inner':[1],'Left bank':[0,1],'Right inner':[2],'Right outer':[3],'Right pair':[2,3],'Both banks':[0,1,2,3]}
 const units=e=>e.device==='DJM'?[4]:e.device==='RMX'?[5]:banks[e.bank]||[]
 const isCamera=e=>e.device==='CDJ'||e.device==='DJM'||e.device==='RMX'
 const rank=e=>(e.confidence==='visible'?10:0)-units(e).length
 const cameraLabel=e=>e.device==='CDJ'?e.bank:e.device==='DJM'?'Mixer':'Raised FX'
 const assigned=(e,n)=>n===4?e.dev==='DJM':n<4&&e.dev==='CDJ'&&e.ch===n
 let shots,forUnit,prior
 function snapshot(z){
  if(prior?.z===z)return prior
  if(!shots){
   shots=D.gear.events.filter(isCamera).sort((a,b)=>a.a-b.a)
   forUnit=Array.from({length:6},(_,n)=>shots.filter(e=>units(e).includes(n)))
  }
  const active=Array(6).fill(null)
  for(const e of shots){
   if(e.a>z.v)break
   if(e.b<z.v)continue
   for(const n of units(e)){
    // Prefer a visible device and a specific deck over a wide view.
    if(!active[n]||rank(e)>=rank(active[n]))active[n]=e
   }
  }
  const moves=active.map((_,n)=>z.events.filter(e=>assigned(e,n)))
  return prior={z,active,moves}
 }
 function spot(x,y,r,kind,title){
  const tag=document.createElement('i')
  tag.setAttribute('aria-hidden','true')
  tag.className='controlSpot '+kind
  tag.style.cssText='left:'+x+'%;top:'+y+'%;width:'+r+'%'
  tag.title=title
  return tag
 }
 function cameraSpot(e){
  // Keep ambiguous banks and mixer / raised unit shots at device level.
  if(e.device!=='CDJ'||units(e).length!==1||e.confidence!=='visible')return null
  if(e.view==='Selector area')return spot(89.6,20.4,16,'cam',e.zone)
  if(['Screen area','List visible'].includes(e.view))return spot(50,19.9,61,'displayZone cam',e.zone)
  if(e.view==='Other view'&&/jog/i.test(e.zone)&&!/beyond|beside|across|next to|adjacent/i.test(e.zone))
   return spot(50,68.3,63,'cam',e.zone)
  return null
 }
 function cueSpot(e){
  if(e.dev==='CDJ'){
   const point={load:[89.6,20.4,17],play:[8.4,93.65,15],cue:[8.4,83.6,15]}[e.type]
   return point?spot(...point,'plan',e.label):null
  }
  if(e.dev!=='DJM')return null
  const x=(273.4+94.45*e.ch)/9
  if(e.type==='low')return spot(x,(e.label.startsWith('FILTER')?534:436.8)/10.0929,10,'plan',e.label)
  if(e.type==='in'||e.type==='out')return spot(x,0,10,'plan faderSpot',e.label)
  return null
 }
 function paint(el,n,s){
  if(!el)return
  const {active,moves,z}=s,e=active[n],list=moves[n]
  const id=[e?.id,...list.map(m=>m.type+':'+m.ch+':'+m.label)].join('|')
  if(el.dataset.lightId!==id){
   el.dataset.lightId=id
   el.querySelectorAll('.controlSpot').forEach(item=>item.remove())
   el.classList.toggle('inShot',!!e)
   el.classList.toggle('uncertain',!!e&&e.confidence!=='visible')
   el.classList.toggle('practiceMove',list.length>0)
   const control=el.closest('.gearZoom,.fxDeck')
   if(control){
    if(!control.dataset.originalTitle)control.dataset.originalTitle=control.title||'Raised FX unit · RMX close-up'
    control.title=e?cameraLabel(e)+' · '+e.zone+(e.confidence==='visible'?'':' ?'):list.length?'Practice · '+list.map(m=>m.label).join(' / '):control.dataset.originalTitle
   }
   const observed=e&&cameraSpot(e)
   if(observed)el.append(observed)
   for(const event of list){
    const dot=cueSpot(event)
    if(!dot)continue
    if(dot.classList.contains('faderSpot'))dot.dataset.channel=event.ch
    el.append(dot)
   }
  }
  if(n===4)for(const dot of el.querySelectorAll('.faderSpot')){
   const f=z.channels[+dot.dataset.channel].f
   dot.style.top=(714.4+96.4*(1-f))/10.0929+'%'
  }
 }
 function rack(z){
  const s=snapshot(z)
  for(const el of document.querySelectorAll('.booth:not([hidden]) .gearZoom[data-unit]'))
   paint(el.querySelector('.face'),Number(el.dataset.unit),s)
  const fx=document.querySelector('.fxDeck')
  if(fx){
   paint(fx.querySelector('.face'),5,s)
   const text=s.active[5]?(s.active[5].confidence==='visible'?'RMX · CAM':'RMX · CAM ?'):'RMX · FX'
   if(fx.lastElementChild.textContent!==text)fx.lastElementChild.textContent=text
  }
 }
 function lens(z,n,m){
  const s=snapshot(z),e=s.active[n]
  paint(m.querySelector('.face'),n,s)
  const next=forUnit[n].find(v=>v.a>z.v&&v.confidence==='visible'&&units(v).length===1)
  let box=document.getElementById('shotNote')
  if(!box){
   box=document.createElement('div')
   box.id='shotNote'
   box.innerHTML='<span></span><button type="button"></button>'
   document.getElementById('lensCaption').after(box)
  }
  const text=e?(e.confidence==='visible'?'Camera · ':'Possible · ')+e.zone+' — '+e.action:
   s.moves[n].length?'Practice · '+s.moves[n].map(v=>v.label).join(' / '):'No camera view of this unit here.'
  if(box.firstChild.textContent!==text)box.firstChild.textContent=text
  box.dataset.source=e?'camera':s.moves[n].length?'practice':'idle'
  const btn=box.lastChild
  btn.hidden=!next
  if(next&&btn.dataset.shot!==String(next.id)){
   btn.dataset.shot=next.id
   btn.textContent='Next shot · '+time(next.a,1)
   btn.onclick=()=>seek((next.a+next.b)/2,true)
  }
 }
 return {rack,lens}
})()
