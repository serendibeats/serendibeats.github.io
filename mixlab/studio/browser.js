// Browser transport for the shared Studio renderer. Only the selected set is requested.
;(()=>{
 const query=new URLSearchParams(location.search)
 if(query.get('check')==='1'||query.get('decks')==='2'||query.get('classic')==='1')return
 const route=location.pathname.split('/').filter(Boolean).filter(x=>x!=='index.html').pop()
 const currentSet=catalogWeb.find(s=>s.route===route)
 if(!currentSet)return
 const version=new URL(document.currentScript.src).search
 const param=(key,fallback)=>query.has(key)&&Number.isFinite(+query.get(key))?+query.get(key):fallback
 const start=Math.max(0,Math.min(currentSet.duration-.1,param('t',currentSet.start)))
 // Consume the play request only on a deliberate choice. A copied scene keeps its own cue.
 let chosen=query.get('play')==='1'&&!query.has('t')&&!query.has('view')
 if(query.has('play')){
  const clean=new URL(location.href);clean.searchParams.delete('play')
  history.replaceState(history.state,'',clean)
 }
 const mobile=matchMedia('(max-width: 860px) and (orientation: portrait), (max-width: 720px)')
 let problem=''
 let compact=mobile.matches||query.get('layout')==='9x16'
 const choices=[24,32,64,80,180,0]
 const scene={time:start,scene:Math.max(0,Math.floor(param('mix',0))),portrait:compact,
  scheme:[0,1,2].includes(param('spectrum',1))?param('spectrum',1):1,
  seconds:choices.includes(param('scale',64))?param('scale',64):64,
  view:['sound','camera','astra'].includes(query.get('view'))?query.get('view'):'',
  shot:param('shot',0),band:param('band',3)}
 let yt,ready=false,pending={t:start,play:null},blocked=false,ticking=0,stale=0,cue=start,playing=false,failTimer,waiting,loaded=false
 const ytURL=(t,id=currentSet.video)=>'https://www.youtube.com/watch?v='+id+'&t='+Math.floor(t)+'s'
 function external(url){window.open(url,'_blank','noopener,noreferrer')}
 function classic(extra=''){
  return 'classic.html?t='+T.toFixed(3)+extra
 }
 function alertUser(text){
  const box=$('notice')
  box.hidden=!text
  const reload=problem?' <button id="reloadHere">Reload here</button>':''
  box.innerHTML=text?esc(text)+reload+' <button id="fallbackGo">YouTube ↗</button> <button id="fallbackTime">Silent clock</button>':''
  if(text){
   if(problem)$('reloadHere').onclick=()=>navigate(urlFor({time:T}))
   $('fallbackGo').onclick=()=>external(ytURL(T))
   $('fallbackTime').onclick=()=>{alertUser('');run()}
  }
 }
 function error(message){
  problem=message;ready=false;playing=false;clearTimeout(waiting);clearTimeout(failTimer)
  if(loaded&&!manual){follow(-1,'error');alertUser(message)}
 }
 function startChoice(){
  if(!chosen||!loaded||!ready||manual)return
  chosen=false
  pending={t:0,play:true}
  flush()
 }
 function flush(){
  if(!ready||!pending)return
  const {t,play}=pending
  pending=null
  const s=yt.getPlayerState()
  const want=play===null?(s===1||playing):play
  stale=performance.now()+2800
  cue=t
  if(!want&&[-1,5].includes(s)){
   yt.cueVideoById({videoId:currentSet.video,startSeconds:t})
  }else{
   if(!want)yt.pauseVideo()
   yt.seekTo(t,true)
   if(want)yt.playVideo()
  }
  clearTimeout(waiting)
  if(want)waiting=setTimeout(()=>{
   if(!manual&&!blocked&&!problem&&mode==='loading')alertUser('Waiting for YouTube at '+time(T,1)+'.')
  },7500)
 }
 function tick(){
  if(!loaded||!ready||manual||blocked)return
  const s=yt.getPlayerState(),t=yt.getCurrentTime(),len=yt.getDuration()
  // During buffering the embed can expose an unrelated clock, including ad time.
  // Keep the chosen set position until the recording resumes.
  if(s===3){follow(-1,'loading');return}
  if(![0,1,2].includes(s)||!Number.isFinite(t)||!(len>0)||Math.abs(len-currentSet.duration)>4)return
  if(cue!==null){
   if(Math.abs(t-cue)>.8&&(performance.now()<stale||s!==1))return
   if(s===1||Math.abs(t-cue)<.3)cue=null
  }
  if(!playing&&s===2&&mode==='cued')return
  follow(t,({0:'ended',1:'playing',2:'paused'})[s])
 }
 function youtube(){
  const loader=document.createElement('script')
  failTimer=setTimeout(()=>error('YouTube is still loading.'),22000)
  window.onYouTubeIframeAPIReady=()=>{
   yt=new YT.Player('yt',{width:'100%',height:'100%',videoId:currentSet.video,
    playerVars:{origin:location.origin,playsinline:1,start:Math.floor(start),hl:'en'},
    events:{
     onReady(){clearTimeout(failTimer);ready=true;problem=''
      if(loaded)alertUser('')
      if(pending?.t!==start||pending?.play!=null)flush()
      else pending=null
      clearInterval(ticking);ticking=setInterval(tick,50)
      startChoice()
     },
     onStateChange(e){
      if(e.data===1){
       playing=true;blocked=false;clearTimeout(waiting)
       if(loaded){manual=false;alertUser('')}
       if(cue!==null&&Math.abs(yt.getCurrentTime()-cue)>.85&&Math.abs(yt.getDuration()-currentSet.duration)<4){
        stale=performance.now()+2800;yt.seekTo(cue,true)
       }
      }else if([0,2,5].includes(e.data))playing=false
      tick()
     },
     onError(e){error('YouTube '+e.data+' · open the official recording.')},
     onAutoplayBlocked(){blocked=true;playing=false;if(loaded){follow(-1,'blocked');alertUser('Tap play on the video.')}}
    }
   })
  }
  loader.onerror=()=>error('YouTube could not load.')
  loader.src='https://www.youtube.com/iframe_api'
  document.head.append(loader)
 }
 function navigate(to){
  manual=false;loop=null;playing=false;clearInterval(ticking)
  if(ready)yt.pauseVideo()
  location.assign(to)
 }
 function urlFor(arg){
  const u=new URL('./',location.href),q=u.searchParams
  q.set('t',(+arg.time).toFixed(3))
  for(const [k,v] of Object.entries({mix:arg.scene,scale:arg.seconds,spectrum:arg.scheme,view:arg.view,shot:arg.shot,band:arg.band})){
   if(v!==undefined&&v!=='')q.set(k,v)
  }
  if(compact&&!mobile.matches)q.set('layout','9x16')
  return u.href
 }
 async function share(arg){
  const url=urlFor(arg)
  try{await navigator.clipboard.writeText(url);toast('Scene link copied')}
  catch{window.prompt('Copy this scene link',url)}
 }
 function resize(){
  if(!loaded)return
  document.body.classList.toggle('narrow',compact&&!mobile.matches)
  setPortrait(compact)
  label($('portrait'),compact?'Wide':'9:16')
 }
 window.transportState=()=>problem?'error':blocked?'blocked':playing&&ready?'playing':'loading'
 window.browserSend=(channel,arg)=>{
  if(channel==='switchSet'){
   const next=catalogWeb.find(s=>s.id===arg)
   if(next&&next.id!==currentSet.id)navigate('../'+next.route+'/?play=1'+(compact&&!mobile.matches?'&layout=9x16':''))
  }else if(channel==='seek'){
   chosen=false
   pending={t:arg.time,play:arg.play}
   if(ready){blocked=false;flush()}
   else if(arg.play)alertUser(problem||'Waiting for YouTube at '+time(arg.time,1)+'.')
  }else if(channel==='portrait'){compact=!compact;resize()}
  else if(channel==='youtube')external(ytURL(arg))
  else if(channel==='reference'&&/^[\w-]{11}$/.test(arg.id))external(ytURL(arg.time,arg.id))
  else if(channel==='copy')share(arg)
 }
 window.timingChart=(shot,j,show)=>{
  const node=$('storyFrame'),a=shot.audit
  const key=a.dir+'/'+shot.time+show
  if(node.dataset.key!==key){
   node.dataset.key=key
   const bars=a.cues.filter(c=>!c.signal&&c.hand!=='?'&&(show||c.region)).map(c=>{
    const scale=100/(a.pts.length-1),left=c.keys[0][0]*scale,w=(c.keys.at(-1)[0]-c.keys[0][0])*scale
    return '<i class="'+(c.region?'seen':'est')+'" style="left:'+left+'%;width:'+w+'%;top:'+(c.hand==='R'?23:53)+'%"></i>'
   })
   node.innerHTML='<b>R</b><b>L</b><div>'+bars.join('')+'<em></em></div>'
  }
  node.querySelector('em').style.left=100*j/(a.pts.length-1)+'%'
 }
 function options(){
  more()
  $('moreMain').insertAdjacentHTML('beforeend','<a href="../">Both sets</a>')
  $('morePlayback').insertAdjacentHTML('beforeend','<button id="optionsWeb">Classic · lab estimates</button>'+
   (currentSet.route==='armin'?'<button id="twoWeb">Compare 2 decks · model</button>':''))
  $('optionsWeb').onclick=()=>navigate(classic())
  if($('twoWeb'))$('twoWeb').onclick=()=>navigate(classic('&decks=2'))
 }
 function init(data){
  const m=currentSet
  document.body.classList.toggle('narrow',compact&&!mobile.matches)
  mountSet(JSON.stringify(m),data,catalogWeb,'../',scene)
  loaded=true
  $('tools').onclick=options
  $('show').value=m.id
  $('portrait').hidden=mobile.matches
  mobile.onchange=()=>{compact=mobile.matches;$('portrait').hidden=compact;resize()}
  document.body.classList.remove('boot')
  $('busy').remove()
  resize()
  if(problem)error(problem)
  else if(blocked)alertUser('Tap play on the video.')
  else startChoice()
  if(playing)tick()
 }
 window.addEventListener('pagehide',()=>{clearTimeout(waiting);clearInterval(ticking);if(ready)yt.pauseVideo()})
 window.addEventListener('pageshow',e=>{if(e.persisted){if(loaded)$('show').value=currentSet.id;clearInterval(ticking);ticking=setInterval(tick,50)}})
 fetch('analysis.json'+version).then(r=>{if(!r.ok)throw Error('Set unavailable');return r.text()}).then(init).catch(e=>{
  console.error(e)
  $('busy').querySelector('span').textContent='Could not load the set. Retry or open the other player.'
 })
 youtube()
})()
