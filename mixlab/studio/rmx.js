// Same faceplate as the existing Full-App web layout. Camera windows describe
// visibility. They do not drive effect selectors, audible sends or knob travel.
const raisedFX=(()=>{
 let last,selected,painted
 const nearest=t=>M.shots.reduce((a,b)=>Math.abs(a.time-t)<Math.abs(b.time-t)?a:b)
 function highlight(el,shot){
  el.classList.toggle('seen',!!shot)
  el.classList.toggle('uncertain',!!shot?.possible)
 }
 function update(){
  if(!M.shots.length&&!M.moments.length)return
  if(M.panel)return controlReview.update()
  const shot=M.rmxAt(T)
  if(shot!==last||M.moments.length){
   last=shot
   highlight($('rmx'),shot)
   label($('rmx').lastElementChild,shot?shot.possible?'RMX · CAM ?':'RMX · CAM':'RMX · FX')
   $('rmx').title=shot?(shot.possible?'Possible · ':'On camera · ')+shot.zone:'Inspect RMX · '+M.shots.length+' views'
  }
  motionReview.signal()
  if(!$('modal').open||!$('fxView'))return
  motionReview.mark($('fxView').firstElementChild,M.momentAt(T),true)
  const r=Math.abs(selected.time-T)<.005?selected:shot||selected
  highlight($('fxView'),shot)
  label($('fxTime'),time(T,2)+'  /  '+(shot?(shot.possible?'Possible':'On camera'):'No current view'))
  if(r===painted)return
  painted=selected=r
  const index=M.shots.indexOf(r)
  $('fxIndex').value=index
  $('fxPrev').disabled=!index;$('fxNext').disabled=index===M.shots.length-1
  label($('fxConfidence'),(r.possible?'POSSIBLE':'ON CAMERA')+' · '+time(r.time,3))
  label($('fxAction'),r.seen)
  label($('fxLimit'),r.limit)
  label($('fxGo'),'Go to '+time(r.time,2))
 }
 function open(){
  selected=M.rmxAt(T)||nearest(T);painted=null
  modal('RMX · Raised FX  /  '+M.shots.length+' views',
   '<div id="fxView"><span class="face rmx"></span><time id="fxTime"></time></div>'+
   '<div id="fxPicker" class="row"><button id="fxPrev" aria-label="Previous RMX view">‹</button><select class="grow" id="fxIndex" aria-label="RMX camera views">'+
   M.shots.map((r,i)=>'<option value="'+i+'">'+pad(i+1)+' · '+time(r.time,2)+' · '+esc(r.zone)+(r.possible?' ?':'')+'</option>').join('')+
   '</select><button id="fxNext" aria-label="Next RMX view">›</button></div>'+
   '<div id="fxRecord"><div><time id="fxConfidence"></time><p id="fxAction"></p><button id="fxGo" class="accent"></button></div></div>'+
   '<p class="eyebrow">UNRESOLVED</p><p id="fxLimit"></p><p class="mono">'+esc(D.rmx.note)+'</p>')
  function go(i){if(M.shots[i]){selected=M.shots[i];seek(selected.time,false);update()}}
  $('fxPrev').onclick=()=>go(+$('fxIndex').value-1)
  $('fxNext').onclick=()=>go(+$('fxIndex').value+1)
  $('fxIndex').onchange=()=>go(+$('fxIndex').value)
  $('fxGo').onclick=()=>go(+$('fxIndex').value)
  update()
  motionReview.setup()
 }
 function mount(){
  last=selected=painted=null
  const enabled=!!(M.shots.length||M.moments.length)
  $('signals').classList.toggle('hasFX',enabled)
  $('rmx').hidden=!enabled
  if(!enabled)return
  if(!M.shots.length){
   $('rmx').onclick=()=>{modal('RMX · Timeline','');motionReview.setup(true)}
   update();return
  }
  if(M.panel)return controlReview.mount()
  $('rmx').onclick=open
  update()
 }
 return {update,mount}
})()

// Hand visibility, a possible reach and a light change are separate observations.
// Area markers live outside the original gesture nodes so an existing camera
// observation, a precise gesture and an inferred area never replace one another.
const motionReview=(()=>{
 const kinds={hand:'HAND',reach:'REACH ?',light:'LED'}
 const desc={hand:'Hand near the raised unit',reach:'Contact unconfirmed',light:'Indicator change only'}
 function mark(el,r,estimates){
  const boxes=(estimates||r?.kind==='light')?r?.boxes:null
  const key=boxes?r.kind+r.from:'clear'
  if(el.dataset.region===key)return
  el.dataset.region=key
  el.classList.toggle('rmxArea',!!boxes?.length)
  el.classList.toggle('rmxPair',boxes?.length===2)
  el.classList.toggle('rmxLED',r?.kind==='light')
  boxes?.forEach((box,i)=>box.forEach((v,j)=>el.style.setProperty('--fx'+'xywh'[j]+i,v+'%')))
 }
 function signal(estimates=true){
  const el=$('rmx'),r=M.momentAt(T)
  const status=r?.kind||''
  if(el.dataset.motion!==status)el.dataset.motion=status
  mark(el.firstElementChild,r&&!el.classList.contains('modelFX')?r:null,estimates)
  if(r?.audit){
   if(el.classList.contains('modelFX')){
    if(r.audit.cues.some(c=>c.example))label(el.lastElementChild,'RMX · TRY')
   }else label(el.lastElementChild,'RMX · '+kinds[r.kind])
  }else if(r){
   el.classList.add('seen')
   el.classList.toggle('uncertain',r.kind==='reach')
   const area=r.area&&(r.kind==='light'||estimates)?' · '+(r.kind==='light'?'Lights':'Estimated area')+' · '+r.area:''
   el.title=desc[r.kind]+' · '+r.title+area
   label(el.lastElementChild,'RMX · '+kinds[r.kind])
  }
  const box=$('modal').open&&$('momentBox')
  if(box&&!box.hidden)box.follow(r)
  if(el.getAttribute('aria-label')!==el.title)el.setAttribute('aria-label',el.title)
 }
 function setup(only=false,reset=()=>{},estimates=()=>true,auto=true){
  if(!M.moments.length)return
  const now=M.momentAt(T),list=M.moments,caption=$('caption').textContent
  let index=list.indexOf(now||list.reduce((a,b)=>Math.abs(a.time-T)<=Math.abs(b.time-T)?a:b))
  const btn=document.createElement('button')
  btn.id='momentList';btn.textContent='Timeline'
  if(!only)$('fxPicker').append(btn)
  const box=document.createElement('div')
  box.id='momentBox';box.hidden=true
  $('body').prepend(box)
  box.innerHTML='<div class="row"><b class="grow" id="momentState">RMX · Timeline</b>'+(only?'':'<button id="toRecords">Camera views</button>')+'</div>'+
   '<div class="row"><button id="lastMoment" aria-label="Earlier moment">‹</button><select class="grow" id="momentPick" aria-label="RMX timeline">'+
   list.map((m,j)=>'<option value="'+j+'">'+time(m.time,1)+' · '+esc(m.title)+'</option>').join('')+
   '</select><button id="nextMoment" aria-label="Later moment">›</button></div>'+
   '<div id="momentCase"><span class="face rmx"></span></div><div id="momentInfo"></div>'+
   '<div class="row"><button id="momentGo">Go to frame</button><button class="accent" id="momentPlay">Play from −1s</button></div>'
  const face=$('momentCase').firstChild
  if(M.panel){
   face.classList.add('instrumentFX')
   face.style.aspectRatio=M.panel.width+' / '+M.panel.height
   face.style.backgroundImage='url("'+assets+M.panel.image+'")'
  }
  function paint(j,go){
   const r=list[j]
   if(!r)return
   index=j
   $('momentPick').value=j
   $('lastMoment').disabled=!j
   $('nextMoment').disabled=j===list.length-1
   const show=r.kind==='light'||estimates()
   mark(face,r,show)
   if(r.audit)controlReview.preview(face,r,r.time,show)
   else if(face.dataset.cues){face.replaceChildren();face.dataset.cues=''}
   if(!only)label($('toRecords'),r.audit?'Open study':'Camera views')
   box.dataset.kind=r.kind
   $('momentInfo').innerHTML=(r.images||[]).map(picture).join('')+
    '<div><time>'+time(r.from,1)+' – '+time(r.to,1)+'</time><h3>'+desc[r.kind]+'</h3><p>'+esc(r.seen)+'</p>'+
    (show&&r.area?'<p class="areaKey">'+(r.kind==='light'?'LED positions':'Estimated area')+' · '+esc(r.area)+'</p>':'')+
    (r.audit&&show?'<p class="areaKey">'+'Listen · '+esc(r.sound.headline)+'<br>'+esc(r.audit.why)+'</p>':'')+
    '<small>'+(r.kind==='light'?'Lights alone cannot establish a press or an audible effect.':show?'Simulated controls. The view leaves presses and settings unresolved.':'Presses and settings remain unclear.')+'</small></div>'
   if(go){loop=null;seek(r.time,false)}
   $('modal').scrollTop=0
  }
  box.follow=r=>{
   if(r&&list[index]!==r)paint(list.indexOf(r),false)
   if(list[index].audit)controlReview.preview(face,list[index],r?T:list[index].time,estimates())
   label($('momentState'),r?'At set time':'Preview')
  }
  $('momentPick').onchange=e=>paint(+e.target.value,true)
  $('lastMoment').onclick=()=>paint(index-1,true)
  $('nextMoment').onclick=()=>paint(index+1,true)
  $('momentGo').onclick=()=>{loop=null;$('modal').close();seek(list[index].time,false)}
  $('momentPlay').onclick=()=>{loop=null;$('modal').close();seek(list[index].from-1,true)}
  if(!only)$('toRecords').onclick=()=>{
   box.hidden=true;label($('caption'),caption)
   if(list[index].audit&&list[index]!==M.momentAt(T))seek(list[index].time,false)
   raisedFX.update();$('modal').scrollTop=0
  }
  btn.onclick=()=>{
   reset()
   label($('caption'),'RMX · Camera notes')
   box.hidden=false
   const r=M.momentAt(T)
   paint(r?list.indexOf(r):index,false)
   box.follow(r)
  }
  if(only||(auto&&now&&!M.rmxAt(T)))btn.click()
 }
 return {setup,mark,signal}
})()
