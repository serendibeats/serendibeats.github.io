'use strict'
const $=id=>document.getElementById(id)
const all=q=>Array.from(document.querySelectorAll(q))
const send=(key,value)=>window.browserSend(key,value)
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const pad=n=>String(n).padStart(2,'0')
const label=(el,v)=>{if(el.textContent!==v)el.textContent=v}
const time=(t,n=0)=>{
 if(!Number.isFinite(t))return '—'
 const s=Math.max(0,n?+t.toFixed(n):Math.floor(t))
 return (s>=3600?Math.floor(s/3600)+':':'')+pad(Math.floor(s/60)%60)+':'+pad(Math.floor(s)%60)+(n?'.'+s.toFixed(n).split('.')[1]:'')
}
const parse=s=>/^\d+(:\d+){0,2}(\.\d+)?$/.test(s.trim())?s.trim().split(':').reduce((a,x)=>60*a+Number(x),0):NaN
let M,D,meta,end,T,I,slotNames,assets,portrait=false,loop=null,draft=null,mode='waiting',tab=0,browse=0
let following=true,lastActive='',lastMove,lastCamera,lastStrip,notesID,compare=-1,lens=null,reviewing=false,feedbackTimer,delay=0
const current=()=>M.scenes[I-1], title=k=>M.byID.get(k)?.title||'', clamp=t=>Math.max(0,Math.min(t,end-.01))
const jump=(t,txt=time(t,1))=>'<button data-go="'+t+'">'+esc(txt)+'</button>'
const nearestCamera=t=>M.camera.length?M.camera.reduce((a,b)=>Math.abs(a.time-t)<=Math.abs(b.time-t)?a:b):null
const picture=(path)=>'<img src="'+esc(assets+path)+'" alt="">'
const local=k=>Object.hasOwn(meta.library||{},k)
function toast(s){clearTimeout(feedbackTimer);$('toast').hidden=false;label($('toast'),s);feedbackTimer=setTimeout(()=>$('toast').hidden=true,3100)}
function modal(caption,html){
 label($('caption'),caption);$('body').innerHTML=html
 if(!$('modal').open)$('modal').show()
 $('modal').scrollTop=0
}
function jumpDialog(){
 modal('Jump to set time','<form id="jumpForm" class="row"><input id="inputTime" class="grow" aria-label="Time" value="'+time(T,1)+'"><button class="accent">Go</button></form><p id="bad">Enter seconds or h:mm:ss. Range 00:00 – '+time(end)+'.</p>')
 $('inputTime').select()
 $('jumpForm').onsubmit=e=>{
  e.preventDefault();const t=parse($('inputTime').value)
  if(t>=0&&t<end){$('modal').close();seek(t)}else label($('bad'),'Outside this set')
 }
}
function tabulate(n){
 tab=n
 all('#tabs button').forEach((b,i)=>b.classList.toggle('active',n===i))
 $('mix').hidden=n!==0;$('detail').hidden=n===0
 $('workspace').scrollTop=0
 if(n)detail()
 draw()
}
// Values here describe the playable reconstruction. Leave curve sampling untouched.
const faderBand=v=>v<=0?'closed':v<.35?'low':v<.75?'mid':'high'
const eqBand=v=>v==null?'—':v< -1?'cut':v>1?'lift':'flat'
const tempoLabel=v=>v?'≈'+Math.round(v)+' BPM':'— BPM'
function method(){
 modal('How to read MixLab',
  '<div id="methodBody"><b>Independent reconstruction</b><h2>What can we tell from a set?</h2>'+
  '<p>We used GPT-6.3 Astra to compare the performance video with its sound. This is our interpretation of the recording.</p>'+
  '<h3>Camera notes</h3><p>Watch where the hands are and which lights change. A lit button alone cannot tell us when it was pressed or what reached the audience.</p>'+
  '<h3>Sound</h3><p>Listen to the set alongside the reference traces. A pattern may already be in the record. The room, an edit or another layer could change what you hear.</p>'+
  '<h3>Mix ideas</h3><p>We modeled the decks, loads, levels, EQ and effects to try out one way to play the passage. We don’t have console logs. The animation cannot establish which controls the DJ used or how much of the set was mixed live.</p>'+
  '<p>Times mark places to listen. Synced refers to the video clock. Tap the RMX panel to compare a view with the sound or hide the suggested moves.</p></div>')
}
function detail(){
 const cards=(heading,rows)=>'<h2>'+heading+'</h2>'+rows.map(([t,key,head,sub])=>
  '<button class="item" data-go="'+t+'" style="--cc:'+M.color(key)+'"><span class="cover">'+esc(M.slots[M.assignment.get(key)?.channel]||'·')+'</span><span><strong>'+esc(head)+'</strong><small>'+esc(sub)+'</small></span><time>'+time(t)+'</time></button>').join('')
 const inner=$('detail')
 if(tab===1){
  inner.innerHTML='<h2>One possible deck setup</h2><p>These EQ and fader positions are practice suggestions. The video gives us no mixer log.</p><div id="strips"></div>'+cards('Suggested load and start cues',M.decks.map(j=>[j.load,j.tracks[0],j.tracks.map(title).join(' / '),'Try playing around '+j.play.map(r=>r.map(t=>time(t)).join('–')).join(', ')]))
 }else if(tab===2)inner.innerHTML=cards('Camera notes · '+M.camera.length,M.camera.map(c=>[c.time,null,c.target+' · '+c.seen,c.limit]))
 else if(tab===3)inner.innerHTML=cards('Reference tracks · '+M.tracks.length,M.tracks.map(s=>[s.start,s.id,s.title+' · '+s.artist,s.version||'']))
 else if(tab===4)inner.innerHTML=cards('Structure',M.sections.map(([t,name])=>[t,null,name,'']))+cards('Transitions',M.scenes.map(s=>[s.from,s.tracks.at(-1),s.title,s.heard]))
 else if(tab===5)inner.innerHTML=cards('Camera notes and mix ideas',M.events.map(e=>[e.from,e.observed?null:e.key,(e.observed?'Camera':'Try')+' · '+e.device+' · '+e.label+(e.observed?'':'   '+title(e.key)),e.note]))
 const rows=Array.from(inner.querySelectorAll('button'))
 if(rows.length)requestAnimationFrame(()=>{const a=rows.find(b=>+b.dataset.go>=T)||rows.at(-1);if(a.isConnected&&tab!==1)$('workspace').scrollTop=Math.max(0,a.offsetTop-inner.offsetTop-80)})
}
function browser(){
 const query=$('find').value.trim().toLowerCase(),list=$('list')
 const rows=browse===1?M.scenes.map(p=>({t:p.from,id:p.tracks.at(-1),head:p.tracks.map(title).join(' × '),sub:p.title,scene:p.id})):
  browse===2?M.camera.map(c=>({t:c.time,head:c.target,sub:c.seen,image:c.images?.[0]})):
  M.tracks.map(s=>({t:s.cue??s.start,id:s.id,head:s.title,sub:[s.artist,s.key,s.bpm?tempoLabel(+s.bpm):''].filter(Boolean).join(' · '),image:s.cover}))
 const items=rows.map((r,i)=>{
  if(![r.head,r.sub,time(r.t),pad(i+1)].join(' ').toLowerCase().includes(query))return ''
  return '<button class="item" data-go="'+r.t+'" data-id="'+(r.id||0)+'" data-scene="'+(r.scene||0)+'" style="--cc:'+M.color(r.id)+'">'+
   (r.image?'<img loading="lazy" alt="" src="'+esc(browse===2?assets+r.image:r.image)+'">':'<span class="cover">'+pad(i+1)+'</span>')+
   '<span><strong>'+esc(r.head)+'</strong><small>'+esc(r.sub)+'</small></span><time>'+time(r.t)+'<b></b></time></button>'
 }).join('')
 list.innerHTML=items||'<p style="padding:12px">No matches</p>'
 lastActive=''
 syncList(M.state(T))
}
function syncList(z){
 const key=[I,z.audible.map(t=>t.id),z.channels.map(c=>c.k+'-'+c.stage),browse===2?Math.floor(T):''].join('/')
 if(key===lastActive)return
 lastActive=key
 const buttons=all('#list .item'),shot=browse===2?nearestCamera(T):null
 let focus
 for(const b of buttons){
  const k=+b.dataset.id,c=z.channels.find(c=>c.k===k)
  const on=browse===1?+b.dataset.scene===I:browse===2?+b.dataset.go===shot?.time:z.audible.some(s=>s.id===k)
  b.classList.toggle('current',on)
  label(b.querySelector('b'),browse===2?'CAM':browse===1?'MIX '+pad(b.dataset.scene):[c?slotNames[c.i]:'',on?'IN MIX':c?.stage].filter(Boolean).join(' · '))
  if(on||(!focus&&c?.rolling))focus=b
 }
 if(following&&focus){
  const l=$('list'),y=focus.offsetTop-l.offsetTop
  l.scrollTop=y-(l.clientHeight-focus.offsetHeight)*.48
 }
}
function mobileStrip(z,keys){
 if(!portrait)return
 const id=keys.map(s=>s.id).join(',')+'-'+I+'-'+z.audible.map(s=>s.id)
 if(id===lastStrip)return
 lastStrip=id
 const idx=M.tracks.indexOf(keys.at(-1))
 const rows=[...keys]
 if(rows.length<2&&M.tracks[idx+1])rows.push(M.tracks[idx+1])
 $('strip').innerHTML=rows.map(s=>'<button data-go="'+s.start+'" style="--cc:'+M.color(s.id)+'"><time>'+time(s.start)+' · '+(z.audible.includes(s)?'IN MIX':'TRACK')+'</time><strong>'+esc(s.title)+'</strong></button>').join('')+'<button id="expand">Tracks</button>'
}
const face=i=>'<span class="face '+(i===4?'djm':'cdj')+'">'+(i===4?'':'<span class="display"><strong></strong><canvas class="scope"></canvas><span class="readouts"><time></time><b></b></span><span class="stripMini"><canvas></canvas><i></i></span></span><span class="jog"></span>')+'<canvas class="glass"></canvas></span>'
function mount(){
 $('booth').innerHTML=[0,1,4,2,3].map(i=>'<div class="unit" id="unit'+i+'"><div class="top"><time><span></span><span></span></time><strong></strong></div><button class="gear" data-unit="'+i+'" aria-label="Zoom '+(slotNames[i]||'DJM')+'">'+face(i)+'</button><div class="foot"><time><span></span><span></span></time><canvas></canvas><small></small></div></div>').join('')
}
function paintFace(el,i,z){
 Instruments.instrument({i,glass:el.querySelector('.glass')},z)
 if(i===4)return
 const c=z.channels[i],screen=el.querySelector('.display')
 el.style.setProperty('--cc',c.hue)
 screen.classList.toggle('empty',!c.k)
 if(el.dataset.key!==String(c.k)){
  el.dataset.key=c.k
  el.querySelector('.jog').style.backgroundImage=c.cover?'url('+c.cover+')':'none'
  label(screen.querySelector('strong'),title(c.k))
 }
 if(!c.k)return
 label(screen.querySelector('time'),c.s.u==null?'—':'~'+time(c.s.u))
 label(screen.querySelector('b'),z.bpm&&c.rolling?tempoLabel(z.bpm):c.stage)
 const row=screen.querySelector('.stripMini'),a=c.job.play[0]?.[0]||0,b=c.job.play.at(-1)?.[1]||c.job.clear
 const tag=[c.k,row.clientWidth,scheme].join(':')
 if(row.dataset.tag!==tag){mini(row.querySelector('canvas'),c.track,(a+b)/2,b-a,true);row.dataset.tag=tag}
 row.querySelector('i').style.left=unit((T-a)/(b-a))*100+'%'
 mini(screen.querySelector('.scope'),c.track,T,8)
}
function moveCard(z){
 const active=z.actions[0],prev=M.events.findLast(e=>e.from<=T),e=active||prev,next=M.events.find(e=>e.from>T)
 if(e!==lastMove||next!==lastMoveNext||!!active!==wasLive){
  lastMove=e;lastMoveNext=next;wasLive=!!active
  const show=e||next
  $('move').innerHTML=show?'<time style="--cc:'+M.color(show.key)+'">'+(show.observed?'Cam':'Idea')+' · '+(active?'Now':e?'Prev':'Next')+'</time><time>'+time(show.from)+'</time><strong>'+esc(show.label)+'</strong>'+esc(show.observed?show.device:title(show.key)||show.device):''
  $('move').title=show?(show.observed?'Camera · ':'Mix idea · ')+show.note:''
  $('action').hidden=!show
  $('move').onclick=()=>show&&seek(show.from-(e?3:2))
  $('upcoming').hidden=!e||!next
  label($('upcoming'),next?(next.observed?'Cam ':'Idea ')+time(next.from)+' '+next.label:'')
  $('upcoming').onclick=()=>next&&seek(next.from-2)
 }
 const moment=M.momentAt(T)||M.rmxAt(T)
 const cam=moment||nearestCamera(T)
 $('camera').classList.toggle('isMoment',!!moment)
 if(moment){
  if(cam!==lastCamera){
   lastCamera=cam
   $('camera').innerHTML='<time>'+(cam.possible?'RMX area · ':'RMX view · ')+time(cam.time)+'</time><span>'+(cam.images||[]).map(picture).join('')+'</span><small>'+esc(cam.title||cam.audit?.view||cam.zone)+'</small>'
   $('camera').onclick=()=>$('rmx').click()
  }
  return
 }
 const relation=!cam?'':T<cam.from?'Next':T>=cam.to?'Earlier':'Now'
 if(cam!==lastCamera||$('camera').dataset.relation!==relation){
  $('camera').dataset.relation=relation
  lastCamera=cam
  const images=cam?.images||[],subset=images.length>3?[images[0],images[Math.floor(images.length/2)],images.at(-1)]:images
  $('camera').innerHTML=!cam?'No camera record':'<time>'+(relation==='Now'?'On camera':relation+' view')+' · '+time(cam.time)+'</time><span>'+subset.map(picture).join('')+'</span><small>'+esc(cam.seen)+'</small>'
  $('camera').onclick=()=>cam&&modal('Camera · '+cam.target+' · '+time(cam.time),'<div>'+images.map(picture).join(' ')+'</div><p class="eyebrow">CAMERA NOTE</p><p>'+esc(cam.seen)+'</p><p class="eyebrow">CONTEXT &amp; LIMITS</p><p>'+esc(cam.limit)+'</p>'+jump(cam.time,'Go to time'))
 }
}
let lastMoveNext,lastClips,wasLive
function rig(z){
 Instruments.overview($('monitor').firstElementChild,z)
 moveCard(z)
 const running=z.channels.filter(c=>c.rolling).length
 label($('counts'),running+' deck'+(running===1?'':'s')+' running in model')
 const eligible=z.channels.filter(c=>c.k&&c.rolling&&local(c.k)&&c.s.u!=null)
 const keys=eligible.map(c=>c.k).join(',')
 if(keys!==lastClips){
  lastClips=keys
  $('direct').innerHTML=eligible.map(c=>'<button data-solo="'+c.k+'">▶ '+slotNames[c.i]+' · 6s</button>').join('')
 }
 for(let i=0;i<=4;i++){
  const c=z.channels[i],el=$('unit'+i),top=el.querySelector('.top'),foot=el.querySelector('.foot')
  el.style.setProperty('--cc',c?.hue||'#c7d3e0')
  el.classList.toggle('idle',i<4&&!c.k)
  label(top.querySelector('span'),c?slotNames[i]+' / '+(i+1):'DJM–A9')
  label(top.querySelector('span+span'),c?(c.rolling?'● PLAY':c.stage):(z.bpm?'≈'+Math.round(z.bpm):'—'))
  label(top.querySelector('strong'),c?title(c.k)||'—':'MASTER')
  paintFace(el.querySelector('.gear'),i,z)
  label(foot.querySelector('span'),c?c.k?(c.live?'In mix':c.rolling?'Muted':c.stage):'—':'LIVE SET')
  label(foot.querySelector('span+span'),c?c.s?.u!=null?'~'+time(c.s.u):c.rolling?'+'+time(c.age):'—':time(T,1))
  label(foot.querySelector('small'),c?c.k?'Fader '+faderBand(c.f):'':'Recorded master')
  const miniWave=foot.querySelector('canvas')
  miniWave.style.visibility=c&&!c.k?'hidden':'visible'
  if(!c||c.k)mini(miniWave,c?.track,T,10)
 }
 if(notesID!==I){
  notesID=I
  const p=current()
  $('notes').innerHTML='<span>MIX '+pad(I)+' · '+time(p.from)+' – '+time(p.to)+'</span><h2>'+esc(p.title)+'</h2><p><span>LISTEN</span> '+esc(p.heard)+'</p>'+
   (p.marks||[]).map(([t,n])=>jump(t-2,time(t)+' '+n)).join(' ')+'<p><span>MIX IDEA</span> '+esc(p.reading)+'</p>'
 }
}
let manual=false,silentTimer=0
function draw(){
 if(!M)return
 label($('clock'),time(T,1))
 const z=M.state(T)
 label($('bpm'),tempoLabel(z.bpm))
 const playing=mode==='playing'||mode==='rebuild'||manual
 label($('connect'),({playing:'● Synced',paused:'Paused',waiting:'Ready',loading:'Loading',error:'Video error',blocked:'Press ▶',offline:'Offline',cued:'Cued',seeking:'Seeking',ended:'Ended',rebuild:'Mix preview',timeline:'Timeline'})[mode]||mode)
 $('connect').classList.toggle('synced',playing)
 label($('play'),playing?'Pause':meta.video?'Play':'Run')
 $('clearLoop').hidden=!loop
 syncList(z)
 if(reviewing)return
 raisedFX.update()
 const keys=chartTracks(z),p=current()
 mobileStrip(z,keys)
 const nearby=T>=p.from-5&&T<p.to+2
 label($('summary'),nearby?'MIX '+pad(I)+'  /  '+p.title:
   T<p.from?'NEXT MIX  /  '+time(p.from)+'   '+p.title:'AFTER MIX '+pad(I)+'  /  '+(M.sections.findLast(row=>row[0]<=T)?.[1]||time(T)))
 const titleText=keys.map(s=>s.title).join(' × ')
 label($('title'),titleText)
 $('title').title=titleText
 $('scene').value=I
 $('prev').disabled=I===1;$('next').disabled=I===M.scenes.length
 drawChart(z)
 z.master=masterPeak(T)
 if(!tab)rig(z)
 if(tab===1)$('strips').innerHTML=z.channels.map(c=>'<p style="color:'+c.hue+'">'+slotNames[c.i]+' · '+esc(title(c.k)||'—')+' · '+c.stage+(c.k?' · Fader '+faderBand(c.f)+' · HI / MID / LOW '+c.bands.map(eqBand).join(' / '):'')+'</p>').join('')
 if(lens!==null&&$('lens'))paintFace($('lens'),lens,z)
}
function update(t,state,force){
 const p=current()
 T=clamp(t);mode=state
 if(force||T<p.from-5||T>=p.to+2||M.scenes[I]?.from>T-.15&&M.scenes[I]?.from<=T)I=M.nearest(T).id
 draw()
}
window.follow=(t,state)=>{
 if(!M||manual)return
 if(t<0){
  if(state==='waiting'&&mode==='cued')return
  if(state!==mode){mode=state;draw()}
  return
 }
 if(performance.now()<delay&&Math.abs(t-T)>.75&&state!=='rebuild')return
 if(loop&&t>=loop[1]&&state==='playing'){seek(loop[0],true);return}
 if(t===T&&mode===state)return
 update(t,state,false)
}
function seek(t,play=null,scene=0){
 if(!Number.isFinite(t))return
 t=clamp(t)
 if(loop&&(t<loop[0]||t>=loop[1]))loop=null
 delay=performance.now()+650
 if(play===false)manual=false
 if(!manual)send('seek',{time:t,play})
 T=t;I=scene||M.nearest(t).id
 if(!manual)mode=play===false?'paused':play||mode==='playing'?window.transportState():'cued'
 draw()
}
function choose(i){const p=M.scenes[i-1];if(!p)return;loop=null;seek(p.from,null,p.id)}
function play(){
 if(manual){manual=false;mode='paused';draw();return}
 if(mode==='rebuild'){send('compare',{key:-1,pos:0});return}
 if(!meta.video){run();return}
 if(mode==='playing')seek(T,false,I)
 else seek(T,true,I)
}
function run(){
 if(manual){play();return}
 send('seek',{time:T,play:false})
 manual=true;mode='timeline'
 clearTimeout(silentTimer)
 let wall=performance.now()
 function frame(now){
  if(!manual)return
  const t=T+(now-wall)/1000;wall=now
  if(t>=end){manual=false;update(end,'ended');return}
  update(loop&&t>=loop[1]?loop[0]:t,'timeline')
  silentTimer=setTimeout(()=>frame(performance.now()),40)
 }
 frame(wall)
}
window.comparison=(key,status)=>{
 compare=key
 if($('modal').open&&$('fxAudit'))fxSound.status(key,status)
 if(key!==-1){manual=false;loop=null}
 $('notice').hidden=!status
 $('notice').innerHTML=esc(status)+(key!==-1?' <button data-stop>Stop</button>':'')
}
function layout(on){
 portrait=on;document.body.classList.toggle('portrait',on)
 document.body.classList.remove('zoomed')
 $('workspace').scrollLeft=0;$('workspace').scrollTop=0
 label($('portrait'),on?'Wide':'9:16');label($('zoomView'),'Zoom')
 if(on&&tab)tabulate(0)
 lastStrip='';tile=null
 overview();draw()
}
window.setPortrait=layout
function review(action){
 manual=false;loop=null
 $('modal').close()
 reviewing=true;document.body.classList.add('review')
 $('return').hidden=false;$('loading').hidden=false
 send('review',{action,scene:I,time:T})
}
window.reviewClosed=()=>{
 reviewing=false;document.body.classList.remove('review')
 $('return').hidden=true;$('loading').hidden=true
 overview();draw()
}
function more(){
 const reviews=(meta.reviews||[]).map(([key,name])=>'<button data-review="'+esc(key)+'">'+esc(name)+'</button>').join('')
 const tabs=all('#tabs button').map((b,i)=>'<button data-tab="'+i+'" class="'+(tab===i?'active':'')+'">'+esc(b.textContent)+'</button>').join('')
 modal(meta.artist+' · '+meta.event,
  '<div id="moreViews" class="options">'+tabs+'</div>'+
  '<div class="options" id="moreMain"><button id="help">Guide</button>'+
   (meta.video?'<button id="external">YouTube ↗</button>':'')+
   (Number.isFinite(meta.reel)?'<button id="reel">Reel · '+time(meta.reel)+'</button>':'')+'</div>'+
  (reviews?'<div class="options" id="moreReviews">'+reviews+'</div>':'')+
  '<details id="moreTools"><summary>Playback tools</summary><div class="options" id="morePlayback">'+
   '<button id="lead">Lead-in</button><button id="loop">'+(loop?'Clear loop':'Loop range')+'</button>'+
   '<button id="run">Silent clock</button></div></details>')
 $('lead').onclick=()=>{$('modal').close();loop=null;seek(current().from-5,null,I)}
 $('loop').onclick=()=>{
  $('modal').close()
  if(loop){loop=null;draw();return}
  const p=current();loop=[p.from,p.to];seek(p.from,null,p.id)
 }
 if($('reel'))$('reel').onclick=()=>{$('modal').close();loop=null;tabulate(0);seek(meta.reel)}
 $('help').onclick=guide
 $('run').onclick=()=>{$('modal').close();run()}
 if($('external'))$('external').onclick=()=>send('youtube',T)
}
function guide(){
 modal('MixLab · Guide','<button id="readGuide">How to read this reconstruction</button><p>Click the clock to jump to set time. Use ← / → to move five seconds, Space to play and Esc to clear a loop. Drag the waveform to loop a passage.</p><p>The top waveform follows the set recording. The other rows show our proposed track layers. A blank strip means we lack a reliable alignment. The decks can run while muted.</p><p>Click a deck or the mixer to enlarge it. Open RMX to compare the camera notes with the sound. Hide ideas to see just the available observations.</p><p>Find the silent clock under More → Playback tools. Share saves a link to this view.</p>')
 $('readGuide').onclick=method
}
function bind(){
 $('method').onclick=method
 $('connect').title='Sync follows the video clock only'
 $('show').onchange=e=>send('switchSet',e.target.value)
 $('tools').onclick=more
 $('clock').onclick=jumpDialog;$('close').onclick=()=>$('modal').close()
 $('modal').onclose=()=>{lens=null}
 $('return').onclick=()=>send('closeReview',true)
 $('portrait').onclick=()=>send('portrait',true)
 $('link').onclick=()=>send('copy',{time:T,scene:I,seconds,scheme})
 $('zoomView').onclick=()=>{
  const on=document.body.classList.toggle('zoomed')
  label($('zoomView'),on?'Fit':'Zoom');$('workspace').scrollLeft=0;draw()
 }
 $('home').onclick=()=>{loop=null;seek(0)}
 $('prev').onclick=()=>choose(I-1);$('next').onclick=()=>choose(I+1)
 $('scene').onchange=e=>choose(+e.target.value)
 $('back').onclick=()=>seek(T-5);$('forward').onclick=()=>seek(T+5)
 $('play').onclick=play
 $('clearLoop').onclick=()=>{loop=null;draw()}
 $('whole').onclick=e=>seek(end*e.offsetX/e.currentTarget.clientWidth)
 $('whole').onmousemove=e=>e.currentTarget.title=time(end*e.offsetX/e.currentTarget.clientWidth,1)
 $('find').oninput=browser
 $('find').onkeydown=e=>{if(e.key==='Enter'){const t=parse(e.target.value);if(t<end&&t>=0){$('find').value='';browser();seek(t)}}}
 $('following').onclick=()=>{following=!following;$('following').classList.toggle('active',following);lastActive='';draw()}
 $('list').addEventListener('wheel',()=>{following=false;$('following').classList.remove('active')},{passive:true})
 const modes=['tracks','explore','shots']
 modes.forEach((id,i)=>$(id).onclick=()=>{
  browse=i;modes.forEach((k,j)=>$(k).classList.toggle('active',i===j))
  $('find').value='';browser()
 })
 all('#tabs button').forEach((b,i)=>b.onclick=()=>tabulate(i))
 for(const id of ['spectrum','scale']){
  const buttons=all('#'+id+' button')
  buttons.forEach((b,i)=>b.onclick=()=>{
   if(id==='spectrum')scheme=i;else seconds=[24,32,64,80,180,0][i]
   buttons.forEach(k=>k.classList.toggle('active',k===b))
   tile=null;draw()
  })
 }
 const cv=$('chart')
 const point=e=>clamp(geometry.a+(e.clientX-cv.getBoundingClientRect().left-geometry.left)/geometry.pp)
 let anchor=null
 cv.onpointerdown=e=>{
  if(e.offsetX<geometry.left)return
  anchor=point(e);cv.setPointerCapture(e.pointerId)
 }
 cv.onpointermove=e=>{
  if(e.offsetX<geometry.left&&anchor==null)return
  const t=point(e);$('hover').hidden=false;label($('hover'),time(t,1))
  $('hover').style.left=Math.min(e.offsetX,geometry.w-74)+'px'
  if(anchor!==null){draft=[anchor,t].sort((a,b)=>a-b);drawChart(M.state(T))}
 }
 cv.onpointerup=e=>{
  if(anchor===null)return
  const t=point(e)
  if(Math.abs(t-anchor)>=.25){loop=[anchor,t].sort((a,b)=>a-b);seek(loop[0])}else seek(t)
  draft=null;anchor=null;draw()
 }
 cv.onpointerleave=()=>$('hover').hidden=true
 cv.onpointercancel=()=>{draft=anchor=null;draw()}
 document.addEventListener('click',e=>{
  const button=e.target.closest('button')
  if(!button)return
  const d=button.dataset
  if(d.review)return review(d.review)
  if(d.tab){$('modal').close();return tabulate(+d.tab)}
  if(d.unit){
   lens=+d.unit
   modal((lens===4?'DJM-A9':slotNames[lens]+' · CDJ-3000')+' · simulation','<div id="lens">'+face(lens)+'</div>')
   draw()
  }
  if(d.go!=null){
   $('modal').close()
   if(reviewing)send('closeReview',true)
   if(+d.scene)choose(+d.scene);else seek(+d.go)
  }
  if(button.id==='expand')modal('Tracks',M.tracks.map(t=>'<button data-go="'+t.start+'">'+time(t.start)+' · '+esc(t.title)+'</button>').join(''))
  if(d.stop!=null)send('compare',{key:-1,pos:0})
  if(d.solo){
   const c=M.state(T).channels.find(c=>c.k===+d.solo)
   if(c?.s?.u!=null)send('compare',{key:c.k,pos:c.s.u})
  }
 })
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&$('modal').open){$('modal').close();return}
  if(e.target.closest('select,input,dialog')||reviewing||e.metaKey||e.altKey)return
  if(e.key==='Escape'){loop=null;draw();return}
  if(e.code==='Space'){e.preventDefault();play()}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(T+(e.key==='ArrowLeft'?-5:5))}
 })
 window.onresize=()=>{if(M){tile=null;overview();draw()}}
}
window.mountSet=(manifest,model,catalog,base,params)=>{
 meta=JSON.parse(manifest);D=JSON.parse(model);M=analysis(meta,D);assets=base;slotNames=M.slots
 end=meta.duration;T=clamp(params.time??meta.start);I=M.scenes[params.scene-1]?.id||M.nearest(T).id
 seconds=params.seconds??64;scheme=params.scheme??1
 $('show').innerHTML=catalog.map(v=>'<option value="'+esc(v.id)+'">'+esc(v.artist)+' · '+esc(v.event)+'</option>').join('')
 $('show').value=meta.id
 $('review').innerHTML=(meta.reviews||[]).slice(0,3).map(([key,name])=>'<button data-review="'+esc(key)+'">'+esc(name)+'</button>').join('')
 for(const [id,text,count] of [['tracks','Tracks',M.tracks.filter(s=>!s.tag).length],['explore','Mixes',M.scenes.length],['shots','Camera',M.camera.length]])$(id).innerHTML=text+' <small>'+count+'</small>'
 $('scene').innerHTML=M.scenes.map(s=>'<option value="'+s.id+'">Mix '+pad(s.id)+' · '+esc(title(s.tracks.at(-1)))+'　·　'+time(s.from)+'</option>').join('')
 all('#scale button').forEach((b,i)=>b.classList.toggle('active',[24,32,64,80,180,0][i]===seconds))
 all('#spectrum button').forEach((b,i)=>b.classList.toggle('active',i===scheme))
 bind();mount();raisedFX.mount();browser();layout(params.portrait)
 if(M.panel&&params.view)controlReview.open(params.view,params.shot,params.band)
 return true
}
