// Shared, data-driven panel. No audio or previous state enters the gesture sampler.
const controlReview=(()=>{
 let selected=null, last=null, frame=0, pin=null, animation=0, simulate=true, cache=[], bias=0
 const openNow=()=>$('modal').open&&$('fxAudit')
 const here=()=>M.rmxAt(T)
 const it=i=>M.shots[i]
 function sheet(el){
  const p=M.panel
  el.style.aspectRatio=p.width+' / '+p.height
  el.style.backgroundImage='url("'+assets+p.image+'")'
  el.classList.add('instrumentFX')
  el.replaceChildren()
  el.dataset.cues=''
 }
 function marker(parent,c){
  const {x,y,r,type}=c.control
  const node=document.createElement('span')
  const size=c.signal?r*2:c.region?r*4.7:type==='knob'?r*2.35:r*2
  node.className='fxMarker '+(c.region?'area':type)+(c.turn?' moving':'')
  node.dataset.control=c.id
  node.dataset.light=c.signal||''
  node.classList.toggle('lamp',!!c.signal)
  node.classList.toggle('hover',!!c.hover)
  node.classList.toggle('practice',!!c.example)
  node.style.left=x/M.panel.width*100+'%'
  node.style.top=y/M.panel.height*100+'%'
  node.style.width=size/M.panel.width*100+'%'
  node.style.setProperty('--cw',node.style.width)
  node.append(document.createElement('i'))
  parent.append(node)
  return node
 }
 function render(el,cues){
  const ids=cues.map(c=>c.hand+c.id+(c.signal||'')+(c.example?'try':'')+(c.hover?'pos':'')+(c.region?'area':c.turn?'turn':'grip')).join(' ')
  if(el.dataset.cues!==ids){
   el.replaceChildren()
   el.dataset.cues=ids
   cues.forEach(c=>marker(el,c))
  }
  cues.forEach((c,i)=>{
   const n=el.children[i]
   if(c.region)return
   if(c.control.type==='knob'){
    n.style.setProperty('--turn',c.value+'deg')
    n.style.setProperty('--arc',Math.abs(c.value)+'deg')
    n.style.setProperty('--arc-start',Math.min(0,c.value)+'deg')
   }else{
    n.style.setProperty('--stroke',c.value)
    n.classList.toggle('down',c.value>.46)
   }
  })
 }
 function describe(c){
  const a=c.control.type
  if(c.signal)return c.control.name+' '+c.signal
  if(c.hover)return c.hand+' · '+c.control.name+' area'
  return (c.example?'Try · ':'')+(c.hand==='?'?'':c.hand+' · ')+c.control.name+' '+(a==='knob'?c.turn?'turn':'grip':a==='lever'?'lever':a==='pad'?'touch':'key')
 }
 function miniature(r){
  const el=$('rmx')
  el.classList.toggle('seen',!!r)
  el.classList.toggle('uncertain',!!r?.possible)
  const cues=r?M.fxCues(r,M.fxFrame(r,T),simulate):[]
  render(el.firstElementChild,cues)
  const models=cues.filter(c=>!c.region)
  const text=cues.some(c=>c.signal)?cues.map(describe).join(' + '):models.length?models.map(describe).join(' + '):r?.audit?.view
  el.title=text?(models.length?'Estimate · ':'4K · ')+text:'Inspect RMX · '+M.shots.length+' views'
  el.classList.toggle('modelFX',!!models.length)
  label(el.lastElementChild,models.length?'RMX · EST':r?r.possible?'RMX · CAM ?':'RMX · CAM':'RMX · FX')
 }
 function display(r,j,local){
  const a=r.audit, t=a.pts[j]
  if(last!==r){
   last=r
   $('fxAudit').classList.toggle('singleView',!!a.still)
   if(a.still)$('fxAudit').classList.remove('nativeFX')
   const i=M.shots.indexOf(r)
   $('fxPrev').disabled=!i
   $('fxNext').disabled=i===M.shots.length-1
   $('fxIndex').value=i
   $('fxRange').max=a.pts.length-1
   $('fxRange').style.setProperty('--in',a.window[0]/Math.max(1,a.pts.length-1)*100+'%')
   $('fxRange').style.setProperty('--out',(a.window[1]-1)/Math.max(1,a.pts.length-1)*100+'%')
   label($('fxRead'),a.seen)
   label($('fxWhy'),a.why)
   label($('fxAction'),r.fieldNote||r.seen)
   label($('fxLimit'),r.limit)
   label($('fxConfidence'),(r.possible?'POSSIBLE':'ON CAMERA')+' · '+time(r.time,3))
   $('fxMoves').innerHTML=a.cues.filter(c=>!c.region).map(c=>{
    const k=c.keys, target=k.reduce((b,v)=>Math.abs(v[1])>Math.abs(b[1])?v:b)
    const ctl=M.panel.controls[c.id]
    const text=describe({control:ctl,hand:c.hand,example:c.example,hover:c.hover,turn:k.some(v=>v[1]!==0)})
    return '<button class="'+(c.example&&M.panel.stillViews?'practiceKey':'')+'" data-at="'+target[0]+'" data-first="'+k[0][0]+'" data-last="'+k.at(-1)[0]+'" title="'+time(a.pts[k[0][0]],3)+' – '+time(a.pts[k.at(-1)[0]],3)+'">'+esc(text)+'</button>'
   }).join('')
   $('fxStill').dataset.frame=''
   cache=[]
  }
  frame=j
  if($('fxStill').dataset.frame!==String(j)){
   $('fxStill').dataset.frame=j
   $('fxRange').value=j
   $('fxBack').disabled=j===0
   $('fxForward').disabled=j===a.pts.length-1
  }
  const inside=j>=a.window[0]&&j<a.window[1]
  const isLive=!local&&here()===r
  const cues=local||isLive?M.fxCues(r,j,simulate):[]
  const estimated=cues.some(c=>!c.region),observed=cues.some(c=>c.region)
  render($('fxPanel'),cues)
  label($('fxTime'),time(t,3))
  label($('fxCounter'),(j+1)+' / '+a.pts.length)
  label($('fxSyncState'),!inside?'Context':animation?'½× study':local?'Cue frame':isLive?'Set time':'Preview')
  label($('fxRun'),animation?'Pause ½×':'Study ½×')
  label($('fxPlay'),mode==='playing'||manual?'Pause set':'Play set')
  const lamps=cues.filter(c=>c.signal)
  label($('fxLights'),lamps.map(describe).join('  ·  '))
  $('fxLights').hidden=!lamps.length
  label($('fxObserved'),observed&&!lamps.length?'4K · Grip above blue arc':'Camera notes')
  const btns=$('fxMoves').children
  $('fxMoves').hidden=!simulate||!btns.length
  label($('fxKind'),!btns.length?(a.cues.some(c=>c.signal)?'Lights only':'Unresolved'):simulate?(a.cues.some(c=>c.example)?(a.cues.some(c=>!c.region&&!c.example)?'Estimate + practice':'Practice'):'Estimate'):'Estimates off')
  for(const b of btns)b.classList.toggle('now',estimated&&j>=+b.dataset.first&&j<=+b.dataset.last)
  $('fxShow').setAttribute('aria-pressed',String(simulate))
  label($('fxShow'),simulate?'Hide estimates':'Show estimates')
  $('fxWhy').hidden=!simulate&&btns.length>0
  fxSound.tick(r,j,local,simulate,cues,render,describe)
  label($('fxNote'),simulate?(M.panel.note||D.rmx.note):M.panel.stillViews?'Only measured lights are outlined. All other lights in the photo are static.':'The device is a layout reference. Its printed lights and display do not follow the show.')
 }
 function update(){
  const r=here()
  miniature(r)
  motionReview.signal(simulate)
  if(!openNow())return
  if(pin!==null){
   if((mode==='playing'||manual)&&performance.now()>bias){cancel();pin=null}
   else return
  }
  if(r&&!fxSound.locks())selected=r
  const pts=selected.audit.pts
  display(selected,r===selected||T>=pts[0]&&T<=pts.at(-1)?M.fxFrame(selected,T):selected.audit.at,false)
 }
 function cancel(){
  cancelAnimationFrame(animation)
  animation=0
 }
 function freeze(){
  if(mode==='playing'||mode==='rebuild'||manual){
   bias=performance.now()+800
   seek(T,false)
  }
 }
 function step(j){
  cancel()
  freeze()
  pin=Math.min(Math.max(0,j),selected.audit.pts.length-1)
  display(selected,pin,true)
 }
 function slow(){
  if(animation){step(frame);return}
  freeze()
  const a=selected.audit,[lo,hi]=a.window
  const start=a.pts[lo],length=a.pts[hi]-start||a.pts[hi-1]-start+.042
  // At most a handful of native crops are in flight. No fractional-frame blending.
  const clock=performance.now()
  function pulse(now){
   if(!openNow()){cancel();return}
   const j=Math.min(hi-1,M.fxFrame(selected,start+((now-clock)/2000)%length))
   if(pin!==j||!cache.length){
    pin=j;display(selected,pin,true)
   }
   animation=requestAnimationFrame(pulse)
  }
  pin=null;animation=requestAnimationFrame(pulse)
 }
 function go(i){
  const r=it(i);if(!r)return
  fxSound.release();cancel();pin=null;selected=r
  seek(r.time,false)
  if(r.audit.still){selected=r;pin=0;display(r,0,true);return}
  update()
 }
 function open(view='camera',shot=0,band){
  selected=here()||M.shots.reduce((a,b)=>Math.abs(a.time-T)<Math.abs(b.time-T)?a:b)
  pin=null;last=null
  modal(M.panel.title+' layout / '+M.shots.length+' views',
   '<div id="fxAudit">'+
   '<div id="fxPicker" class="row"><button id="fxPrev" aria-label="Previous view">‹</button><select id="fxIndex" class="grow" aria-label="RMX views">'+
    M.shots.map((r,i)=>'<option value="'+i+'">'+pad(i+1)+(r.audit.supplement?' · +'+pad(r.audit.supplement):'')+' · '+time(r.time,2)+' · '+esc(r.audit.view)+'</option>').join('')+
    '</select><button id="fxNext" aria-label="Next view">›</button></div>'+
   fxSound.markup+'<div class="row fxHead"><b class="grow"></b><button id="fxShow"></button></div>'+
   '<span id="fxPanel" class="face rmx"></span>'+
   '<div id="fxLights" hidden></div>'+
   '<div class="row fxLegend"><b id="fxKind"></b><div id="fxMoves" class="row grow"></div></div>'+
   '<div class="row fxBar"><button id="fxBack" aria-label="Previous frame">−1f</button><input aria-label="Analysis frame" id="fxRange" class="grow" min="0" type="range" step="1"><button id="fxForward" aria-label="Next frame">+1f</button><button id="fxRun">Study ½×</button></div>'+
   '<div class="row fxPos"><time id="fxTime"></time><span id="fxCounter"></span><b class="grow" id="fxSyncState"></b><button id="fxGo" title="Seek performance to this crop">Sync</button><button id="fxPlay"></button></div>'+
   '<div class="fxColumns"><span id="fxStill" hidden></span>'+
   '<div><b id="fxObserved"></b><p id="fxRead"></p><p id="fxWhy"></p></div></div>'+
   '<p id="fxNote"></p><details><summary>Original field note</summary><time id="fxConfidence"></time><p id="fxAction"></p><p id="fxLimit"></p></details></div>')
  label($('fxAudit').querySelector('.fxHead b'),M.panel.title+(M.panel.stillViews?' · control map':' · inferred layout'))
  sheet($('fxPanel'))
  fxSound.mount({unpin:()=>{cancel();pin=null},pinned:()=>pin!==null,go,refresh:()=>display(selected,frame,pin!==null)})
  $('fxIndex').onchange=()=>go(+$('fxIndex').value)
  $('fxPrev').onclick=()=>go(+$('fxIndex').value-1)
  $('fxNext').onclick=()=>go(+$('fxIndex').value+1)
  $('fxShow').onclick=()=>{simulate=!simulate;miniature(here());motionReview.signal(simulate);display(selected,frame,pin!==null)}
  $('fxBack').onclick=()=>step(frame-1)
  $('fxForward').onclick=()=>step(frame+1)
  $('fxRange').oninput=e=>step(+e.target.value)
  $('fxRun').onclick=slow
  $('fxMoves').onclick=e=>{const btn=e.target.closest('[data-at]');if(btn)step(+btn.dataset.at)}
  $('fxGo').onclick=()=>{const t=selected.audit.pts[frame];cancel();pin=frame;seek(t,false);display(selected,frame,true)}
  $('fxPlay').onclick=()=>{
   fxSound.release()
   const a=selected.audit
   cancel();pin=null
   if(mode==='playing'||manual)play()
   else seek(a.pts[a.window[0]],true)
  }
  $('modal').addEventListener('close',()=>{fxSound.release();cancel();cache=[];pin=null;last=null},{once:true})
  const specified=M.shots[shot-1]
  if(specified?.sound&&T>=specified.sound.a&&T<=specified.sound.b){
   selected=specified
   display(selected,M.fxFrame(selected,T),false)
   fxSound.restore(band)
  }
  update()
  fxSound.choose(typeof view==='string'?view:'camera')
  motionReview.setup(false,()=>{cancel();pin=null;fxSound.release()},()=>simulate,typeof view!=='string')
 }
 function mount(){
  cancel();last=selected=pin=null;simulate=true;cache=[]
  sheet($('rmx').firstElementChild)
  $('rmx').onclick=open
  update()
 }
 function preview(el,r,t,show){
  const j=M.fxFrame(r,t)
  render(el,M.fxCues(r,j,show))
 }
 return {mount,update,open,preview}
})()
