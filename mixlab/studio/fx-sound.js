// Shared comparison pane. Measured hit times never generate simulated button presses.
const fxSound=(()=>{
 let view='camera',r,range=null,held=false,band=3,actions,refPlaying=false,focusTime
 const bands=['Bass','Low mids','Mids','Presence','Highs']
 const markup=`
 <div id="fxTabs" class="row">
  <button data-pane="camera">Hands</button><button data-pane="sound">Sound</button>
  <button data-pane="astra">GPT-6.3 Astra</button><span id="fxSummary" class="grow"></span>
  <button id="fxLink" title="Copy link to this panel and set time">Copy link</button>
 </div>
 <div id="fxAudio" hidden>
  <div id="storyHead" class="row"><button id="storyLink" aria-label="Copy link to GPT-6.3 Astra study" title="Copy link to GPT-6.3 Astra study">GPT-6.3 Astra</button><span id="storySong" class="grow"></span><time id="storyTime"></time></div>
  <div id="storyBooth"><div><div id="storyFrame" aria-label="Hand positions and possible movement over time"></div><span id="storyClock"></span></div>
   <div><b>01　CAMERA</b><strong id="storyTitle"></strong><span id="storyCaption"></span></div>
  </div>
  <div id="signalHead" class="row">
   <b class="story">02　SOUND</b><strong id="fxSourceName" class="full grow"></strong>
   <span class="grow story"></span><span id="fxHitCount"></span>
   <select aria-label="Frequency band" id="fxBand">${bands.map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('')}</select>
  </div>
  <div class="row" id="plotKey"><span>Set</span><span id="fxRefKey">Reference</span><span id="fxCamKey">Camera</span><span id="fxTickKey">Possible hits</span></div>
  <button id="fxPlot" aria-label="Seek the live set at a point in the chart"><svg viewBox="0 0 600 126" preserveAspectRatio="none"></svg><i></i></button>
  <div class="row" id="plotScale"><time id="plotStart"></time><span class="grow">Relative level</span><time id="plotEnd"></time></div>
  <div class="full" id="fxNumbers"></div>
  <div class="full" id="soundNote"><b>Listen for</b><p id="fxHeard"></p><b id="fxFinding"></b><p id="fxInterpret"></p></div>
  <div id="storyRig"><div id="storyFace" class="face rmx"></div><div><b>03　RMX STUDY</b><strong id="storyMove"></strong><span id="storyLimit"></span></div></div>
  <div class="row" id="soundBar"><button id="fxListen">Loop set</button><button class="full" id="fxReference"></button><button id="fxReturn" class="full">To view</button>
   <button class="story" id="storySlow">Loop ½×</button><span class="grow" id="fxStatus"></span>
   <button class="story" id="storyToggle"></button><button class="story" id="storyBack">Hands</button><button class="story" id="storyEnd">Full app ↗</button>
  </div>
  <details class="full"><summary>Reference &amp; limits</summary><p id="fxMatch"></p><p id="fxBasis"></p><p id="fxHitNote"></p></details>
 </div>`
 function mount(api){
  actions=api;range=null;held=false;refPlaying=false;r=null;view='camera';band=3
  $('fxBand').value=band
  $('fxBand').onchange=()=>{band=+$('fxBand').value;plot()}
  $('fxTabs').onclick=e=>{if(e.target.dataset.pane)choose(e.target.dataset.pane)}
  $('storyToggle').onclick=()=>$('fxShow').click()
  $('storyBack').onclick=()=>choose('camera')
  $('storyLink').onclick=()=>$('fxLink').click()
  $('storyEnd').onclick=()=>{
   const t=actions.pinned()?focusTime:T
   const paused=actions.pinned()||mode!=='playing'
   release()
   if(paused)seek(t,false)
   $('modal').close()
  }
  $('storySlow').onclick=()=>{release();$('fxRun').click()}
  $('fxLink').onclick=()=>{
   send('copy',{time:actions.pinned()?focusTime:T>=r.sound.a&&T<=r.sound.b?T:r.time,scene:M.nearest(r.time).id,seconds,scheme,view,shot:M.shots.indexOf(r)+1,band})
   label($('fxLink'),'Copied')
   label($('storyLink'),'COPIED')
   setTimeout(()=>{if($('fxLink')){label($('fxLink'),'Copy link');label($('storyLink'),'GPT-6.3 Astra')}},1500)
  }
  $('fxListen').onclick=()=>{
   if(range&&range===loop){release();seek(r.time,false);return}
   listen(r.sound.a,r.sound.b)
  }
  $('fxReturn').onclick=()=>{release();actions.go(M.shots.indexOf(r))}
  $('fxPlot').onclick=e=>{
   const q=r.sound,box=$('fxPlot').getBoundingClientRect()
   const t=e.detail?q.a+unit((e.clientX-box.left)/box.width)*(q.b-q.a):r.time
   release();actions.unpin();held=true;seek(t,false)
  }
  $('fxReference').onclick=()=>{
   const q=r.sound,f=q.ref
   if(refPlaying){release();return}
   if(!f){
    if(range){release();seek(r.time,false)}
    else if(q.repeat)listen(q.repeat.pos,q.repeat.pos+q.b-q.a)
    return
   }
   if(!f.local&&!f.url)return
   release();actions.unpin()
   seek(r.time,false)
   if(f.local){
    refPlaying=true
    send('compare',{key:f.key,pos:f.pos,length:(q.b-q.a)*f.speed})
    status(f.key,'')
   }else send('reference',{id:f.url.split('v=')[1],time:f.pos})
  }
 }
 function listen(a,b){
  release();actions.unpin()
  held=true;loop=range=[a,b]
  seek(a,true)
 }
 function release(){
  held=false
  if(range&&range===loop)loop=null
  range=null
  if(refPlaying){refPlaying=false;send('compare',{key:-1,pos:0})}
 }
 function status(k,msg){
  if(!r?.sound||!$('fxReference'))return
  if(k===-1)refPlaying=false
  const q=r.sound
  label($('fxReference'),refPlaying?'Stop reference':q.ref?q.ref.local?'Reference · '+((q.b-q.a)*q.ref.speed).toFixed(1)+'s':'Reference ↗':'Other phrase')
  label($('fxStatus'),refPlaying?'Playing reference':msg||'')
 }
 function restore(b){
  if(Number.isInteger(b)&&bands[b]){band=b;$('fxBand').value=b;plot()}
  if(r.sound&&T>=r.sound.a&&T<=r.sound.b)held=true
 }
 function choose(v){
  if(!r?.sound||!['astra','camera','sound'].includes(v))v='camera'
  if(v==='camera'&&held&&view!=='camera'){
   const i=M.shots.indexOf(r)
   release();actions.go(i)
  }
  view=v
  $('fxAudit').dataset.view=v
  $('modal').scrollTop=0
  for(const b of all('#fxTabs [data-pane]'))b.classList.toggle('active',b.dataset.pane===v)
  $('fxAudio').hidden=v==='camera'
  actions.refresh()
 }
 function plot(){
  const s=r.sound,f=s.ref
  const span=s.b-s.a,X=t=>600*(t-s.a)/span
  const series=v=>{
   const baseline=v.levels[0][band]
   return v.trace.map((p,i)=>X(s.a+.04+i*.04).toFixed(1)+','+(62-Math.min(18,Math.max(-22,p[band]-baseline))*2.35).toFixed(1)).join(' ')
  }
  $('fxPlot').querySelector('svg').innerHTML='<rect x="'+X(r.from)+'" y="0" width="'+(X(r.to)-X(r.from))+'" height="126" fill="#253949"/>'+
   '<path d="M0 34H600M0 62H600M0 90H600" stroke="#62758a" stroke-opacity=".48" stroke-dasharray="4 5"/>'+
   (f?'<polyline class="reference" points="'+series(f)+'"/>':'')+
   '<polyline points="'+series(s.live)+'"/>'+
   s.pulse.live.map(([dt])=>'<path stroke="#ffbf76" stroke-width="2" d="M'+X(r.from+dt)+' 111v14"/>').join('')
  label($('fxNumbers'),f?'Each line shows changes relative to its own starting level. Similar shapes can point to sounds already in the track.':'The line shows changes from the start of this passage. There is no consistent track reference here.')
 }
 function bind(r0){
  r=r0
  const q=r.sound
  $('fxTabs').hidden=!q
  if(!q){
   $('fxAudit').dataset.view=view='camera';$('fxAudio').hidden=true
   for(const b of all('#fxTabs [data-pane]'))b.classList.toggle('active',b.dataset.pane===view)
   return
  }
  const f=q.ref,h=q.pulse.live
  const count=h.length
  const caption=title(q.source)
  label($('fxSourceName'),caption)
  label($('storySong'),meta.artist+'  /  '+caption)
  label($('storyTitle'),r.audit.view)
  label($('storyCaption'),r.audit.seen.length>116?r.audit.seen.split('. ')[0].replace(/\.?$/,'.'):r.audit.seen)
  label($('fxHitCount'),count?'Ticks mark sound only':'')
  $('fxTickKey').hidden=!count
  $('fxRefKey').hidden=!f
  label($('fxRefKey'),q.partial?'Partial ref.':'Reference')
  label($('plotStart'),time(q.a,1));label($('plotEnd'),time(q.b,1))
  label($('fxHeard'),q.heard)
  label($('fxFinding'),'What’s uncertain')
  label($('fxInterpret'),q.why)
  label($('fxHitNote'),count?'Amber ticks mark possible similarities to drum sounds. They can include background sounds and miss other hits. They do not identify a button press.':'A missing tick tells us little about what was played.')
  label($('fxMatch'),f?(q.partial?'Partial alignment · ':'Comparison track · ')+f.version+(f.url?' · Opens near '+time(f.pos)+'.':''):'No continuous reference. '+(q.repeat?.corr>=.55?'Compare a similar phrase in the set.':'Listen to the set on its own.'))
  label($('fxBasis'),'The shaded area marks the camera view. The chart compares relative energy in the selected band. Room sound, edits and other tracks can all change the shape.')
  $('fxReference').hidden=f?!f.local&&!f.url:!(q.repeat?.corr>=.55)
  status(-1,'')
  plot()
  $('storyFace').style.cssText=$('fxPanel').style.cssText
  $('storyFace').classList.add('instrumentFX')
  $('storyFace').dataset.cues=''
  $('storyFace').replaceChildren()
  $('fxTabs').querySelector('[data-pane="'+view+'"]').classList.add('active')
 }
 function tick(shot,j,local,simulate,cues,draw,describe){
  if(r!==shot)bind(shot)
  if(!r.sound)return
  const q=r.sound,a=r.audit
  focusTime=local?a.pts[j]:T
  label($('fxSummary'),q.headline)
  if(view==='camera')return
  const other=range&&range[0]!==q.a
  const t=other?q.a+T-range[0]:focusTime
  const linked=t>=q.a-.03&&t<=q.b+.03
  const x=unit((t-q.a)/(q.b-q.a))
  $('fxPlot').lastElementChild.style.left=x*100+'%'
  $('fxPlot').lastElementChild.hidden=!linked||other||refPlaying
  label($('fxListen'),range===loop&&range&&!other?'Stop loop':'Loop set')
  if(!q.ref)label($('fxReference'),other?'Stop phrase':'Other phrase')
  if(!refPlaying)label($('fxStatus'),other?'Other phrase':!linked?'Outside window':local?'Cue frame':time(t,1))
  if(view!=='astra')return
  if(!refPlaying)label($('fxStatus'),local?'Frame':!linked?'Still':mode==='playing'?'Playing':'Paused')
  label($('storyTime'),time(focusTime,1))
  const inView=j>=a.window[0]&&j<a.window[1]&&(local||Math.abs(a.pts[j]-T)<.10)
  const handMap=a.cues.some(c=>!c.signal&&c.hand!=='?'&&(simulate||c.region))
  const suggested=simulate&&a.cues.some(c=>!c.region&&c.hand!=='?')
  label($('storyClock'),!handMap?(suggested?'Suggested motion':!simulate&&a.cues.some(c=>!c.region)?'Ideas hidden':'No hand mapped'):(suggested?'Suggested motion':'Visible area')+(inView?'':' · preview'))
  window.timingChart(r,j,simulate)
  const face=$('storyFace')
  draw(face,cues)
  const ideas=cues.filter(c=>!c.region), lamps=cues.filter(c=>c.signal)
  const hasIdeas=a.cues.some(c=>!c.region)
  const names=[...new Set(ideas.map(c=>c.example?(c.control.name==='Roll'?'roll':'drum pattern'):c.hover?'hand position':c.control.type==='knob'?'knob':c.control.type==='lever'?'lever':c.control.type==='pad'?'pad':'button'))]
  const shown=names.length?'Example · '+names.join(' + '):lamps.length?'Lights · '+lamps.map(describe).join(' / '):cues.length?'Hand above the lights':simulate&&hasIdeas?'No suggestion here':'Static layout'
  label($('storyMove'),shown)
  label($('storyLimit'),q.why)
  label($('storyToggle'),simulate?'Hide ideas':'Show ideas')
  $('storyToggle').hidden=!hasIdeas
  $('storyToggle').setAttribute('aria-pressed',String(simulate))
  label($('storyRig').querySelector('b'),simulate&&hasIdeas?'03　SIMULATION':'03　RMX VIEW')
  label($('storySlow'),$('fxRun').textContent)
 }
 function locks(){
  if(range&&loop!==range){range=null;held=false}
  if(held&&!range&&(T<r.sound.a-.05||T>r.sound.b+.05))held=false
  return held
 }
 return {markup,mount,choose,restore,tick,status,release,locks}
})()
