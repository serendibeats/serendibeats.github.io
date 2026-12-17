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
  if(!M.shots.length)return
  if(M.panel)return controlReview.update()
  const shot=M.rmxAt(T)
  if(shot!==last){
   last=shot
   highlight($('rmx'),shot)
   label($('rmx').lastElementChild,shot?shot.possible?'RMX · CAM ?':'RMX · CAM':'RMX · FX')
   $('rmx').title=shot?(shot.possible?'Possible · ':'On camera · ')+shot.zone:'Inspect RMX · '+M.shots.length+' views'
  }
  if(!$('modal').open||!$('fxView'))return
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
 }
 function mount(){
  if(!M.shots.length)return
  $('signals').classList.add('hasFX')
  $('rmx').hidden=false
  if(M.panel)return controlReview.mount()
  $('rmx').onclick=open
  update()
 }
 return {update,mount}
})()
