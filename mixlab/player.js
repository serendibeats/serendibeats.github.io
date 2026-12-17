'use strict';
const ui = id => document.getElementById(id);
const A = config.name==='armin', leaf=ui('desk'), map=ui('map'), app=ui('app');
const end=config.duration-.1, q=new URL(location.href).searchParams;
const bound=t=>Math.min(end,Math.max(0,t));
const start=q.has('t')&&Number.isFinite(+q.get('t'))?bound(+q.get('t')):config.start;
let t=start, playing=false, anchor=0, lastDraw=0, plan=q.get('decks')==='2'?2:0;
let mediaFile=null;const media=ui('media');
let pausedCue=null
let loaded=false, listLoaded=false, zoom=false, mode='timeline', yt, playingVideo=false, timer, pending;
const signal=Uint8Array.from(atob(envelope),c=>c.charCodeAt(0));
const canvas=ui('signal'),ctx=canvas.getContext('2d'),tone=getComputedStyle(document.body).getPropertyValue('--tone').trim();
const fmt=s=>[Math.floor(s/3600),Math.floor(s/60)%60,Math.floor(s)%60].filter((n,i)=>n||i>0).map((n,i)=>('0'+n).slice(-2)).join(':');
const videoURL=()=> 'https://www.youtube.com/watch?v='+config.id+'&t='+Math.floor(t)+'s';
function say(text){ui('seekStatus').textContent=text;clearTimeout(timer);timer=setTimeout(()=>ui('seekStatus').textContent='',4400)}
function wave(){
 let x=signal.length*t/config.duration, left=Math.floor(x)-93, w=6, head=558;
 ctx.clearRect(0,0,1260,190);
 for(let i=left;i<left+212;i++){
   let dx=head+(i-x)*w, height=Math.max(3,167*Math.pow((signal[i]||0)/255,2.8));
   ctx.fillStyle=dx>head?'#475662':tone;
   ctx.fillRect(dx,95-height/2,4.5,height)
 }
 ctx.fillStyle='#fff';ctx.fillRect(head,1,3,188);
}
function refresh(){
 ui('counter').textContent=fmt(t);
 if(overviewCursor)overviewCursor.style.left=100*t/config.duration+'%';
 if(document.activeElement!==ui('seek')||!ui('seek').matches(':active'))ui('seek').value=t;
 ui('slowWatch').href=ui('original').href=ui('watch').href=videoURL();
 if(mode==='timeline')ui('original').textContent='YouTube · '+fmt(t)+' ↗';
 ui('play').disabled=['loading','choosing'].includes(mode);
 const remote=mode==='tab'
 for(const id of ['minus','plus','reset'])ui(id).hidden=remote

 ui('seek').disabled=remote||mode==='loading'
 ui('play').title=remote?'Stop sharing':mode==='timeline'?'Try the embedded YouTube player':'Play or pause (space)'
 ui('play').textContent=remote?'Stop sync':mode==='choosing'?'Choose tab…':mode==='loading'?'Loading…':playing?'Pause':mode==='silent'?'Visuals only':mode==='timeline'?'Retry video':'Play';
 ui('play').setAttribute('aria-pressed',String(playing));
 if(mode==='timeline'||mode==='silent')wave();
 let state=playing?'playing':'paused'
 if(listLoaded)map.contentWindow.follow(t,state,config.duration,1);
 if(loaded)leaf.contentWindow.follow(t,state,config.duration,1)
}
function setTime(n,stop=false,sync=true){
 if(mode==='tab'||mode==='choosing'){say('Seek in the shared YouTube tab.');return}
 if(mode==='loading'){say('Wait for the video controls to load.');return}
 if(!Number.isFinite(+n))return;
 t=bound(+n);anchor=performance.now()-t*1000;
 if(stop)playing=false;
 if(mode==='local'&&sync){if(stop)media.pause();media.currentTime=t}
 if(mode==='video'&&sync&&yt?.seekTo){
    clearTimeout(attemptTimer);help()
    // iOS may keep returning the old timestamp until it can decode the new frame.
    pausedCue=playing?null:t
    if(stop)yt.pauseVideo()
    if(yt.getPlayerState()===5)yt.cueVideoById({videoId:config.id,startSeconds:t})
    else yt.seekTo(t,true)
 }
 refresh()
}
function toggle(on=!playing){
 if(mode==='tab'){visual('');return}
 if(mode==='timeline')return youtube()
 if(mode==='loading'||mode==='choosing')return;
 if(mode==='local'){if(on)media.play().catch(()=>say('Could not play this file.'));else media.pause();return}
 if(mode==='video'&&yt?.playVideo){
  if(on)yt.playVideo()
  else yt.pauseVideo()
  return
 }
 if(t>=end&&on)t=config.start;
 playing=on;anchor=performance.now()-t*1000;refresh();
}
function loop(now){
 requestAnimationFrame(loop);
 if(now-lastDraw<38)return
 if(mode==='video'&&!playing&&playingVideo&&yt?.getPlayerState?.()===2){
  lastDraw=now
  const v=yt.getCurrentTime()
  if(pausedCue!==null&&Math.abs(v-pausedCue)<.25)pausedCue=null
  if(pausedCue===null&&Number.isFinite(v)&&Math.abs(t-v)>.15){t=bound(v);refresh()}
  return
 }
 if(!playing)return
 lastDraw=now;
 if(mode==='local')t=bound(media.currentTime);
 else if(mode==='video'){const v=yt?.getCurrentTime?.();if(Number.isFinite(v))t=bound(v)}
 else t=bound((now-anchor)/1000);
 if(t>=end)playing=false;
 refresh()
}
function route(p,set=true){
 plan=+p;
 if(set&&loaded)leaf.contentWindow.pickPlan(plan);
 if(listLoaded)map.contentWindow.setRouting?.(plan);
 ui('topFour').setAttribute('aria-pressed',String(plan===0));ui('topTwo').setAttribute('aria-pressed',String(plan===2));
}
function tab(list){
 app.classList.toggle('listing',list);
 ui('mixTab').setAttribute('aria-pressed',String(!list));ui('tracksTab').setAttribute('aria-pressed',String(list))
}
window.webCue=(k,v)=>{
 if(k==='routing')return route(v,false);
 if(mode==='tab'||mode==='choosing'){say('Use the YouTube tab to play, pause or seek.');return}
 if(k==='toggle'||k==='startPlayer')return toggle();
 if(k==='pick'){
    tab(false);setTime(v.pos);
    if(loaded&&v.tab!==2)leaf.contentWindow.pick?.(v.pos,v.tab,v.hand)
 }else if(['transport','frame','mixPlay'].includes(k)){
    tab(false);setTime(v,k==='frame');if(k==='mixPlay')toggle(true)
 }
};
// Keep the native Armin timeline, routing and gear. Adapt just the web presentation.
let overviewCursor
function arminView(doc){
 const get=id=>doc.getElementById(id), main=doc.querySelector('main')
 const css=doc.createElement('style')
 css.textContent=`
 html{ -webkit-text-size-adjust:100%; text-size-adjust:100% }
 body>main{padding-inline:16px}
 #transport{height:44px}
 #transport #status{display:none}
 #transport #tempo{color:#88e6d3;font:600 13px Menlo,monospace;letter-spacing:0}
 #transport #now{font:700 24px Menlo,monospace;letter-spacing:-.06em}
 #transport button{font-size:13px}
 #setStrip{display:block;position:relative;height:15px;padding:0;width:100%;background:#10161b;border:0;cursor:crosshair}
 #setStrip canvas{width:100%;height:100%}
 #setStrip i{position:absolute;top:0;height:100%;width:1px;background:white;pointer-events:none}
 #setStrip i:before{position:absolute;content:'';top:0;left:-4px;border:4px solid transparent;border-top-color:white}
 body #cue{margin:8px 0 4px}
 #choices .zoom{margin-left:auto}
 #chart{--names:clamp(165px,23%,208px)}
 #lanes{--row:clamp(52px,8vh,76px)}
 .crowded #lanes{--row:clamp(36px,calc(21vh / var(--trackCount)),56px)}
 #webViews{display:flex;align-items:stretch;height:34px;border-bottom:1px solid var(--rule);margin:0 0 9px}
 #webViews button{flex:1;font-size:13px;font-weight:500;background:none;border:0;border-bottom:2px solid transparent;border-radius:0;color:#b3c0cd;line-height:1;padding:0}
 #webViews button[aria-pressed=true]{color:#8ae8d3;border-color:currentColor}
 #webViews button:hover{color:white}
 main:not([data-view="sources"]) #sourceFiles,
 main[data-view="transitions"] #gear{display:none}
 main[data-view="sources"] #sourceFiles{margin:4px 0 12px}
 #sourceFiles .loadedFile{min-height:32px}
 #sourceFiles .fileLane{height:27px}
 #gear .rackMount{margin-inline:0;max-width:none;width:100%}
 #gear .booth{gap:4px}
 #gear .device .photo.cdj,#gear .device .photo.djm{max-width:100%;width:100%}
 #gear .unitHead{margin-bottom:4px}
 #gear .unitHead strong{font-size:13px}
 #gear .unitDetail{display:none}
 main[data-view="decks"] #gear .unitDetail{display:grid!important}
 main[data-view="decks"] #gear{display:flex;flex-direction:column}
 main[data-view="decks"] #gear .booth{order:-1;margin-bottom:8px}
 main[data-view="decks"] #gear .unitDetail span{display:block}
 .phoneLayout #setStrip{display:none}
 .phoneLayout #transport{height:39px}
 .phoneLayout #mixPane{margin-top:0}
 .phoneLayout #gear{margin-top:0}
 .phoneLayout #chart{--names:166px}
 .phoneLayout #lanes{--row:65px}
 .phoneLayout .crowded #lanes{--row:clamp(36px,calc(147px / var(--trackCount)),49px)}
 .phoneLayout #webViews{position:sticky;top:0;z-index:4;background:#0c1119;margin-bottom:6px}
 .mobileDeck #spectrum .rackBar button:not(.route),.mobileDeck #routing{display:none}
 .phoneLayout #gear .unitHead{padding:4px 3px}
 .phoneLayout #gear .rackMount{margin-top:8px}
 `
 doc.head.append(css)
 const strip=doc.createElement('div'), graph=doc.createElement('canvas')
 strip.id='setStrip';strip.title='Jump to any point in the set'
 graph.width=1512;graph.height=30
 const g=graph.getContext('2d')
 g.fillStyle='#52787c'
 for(let j=0;j<graph.width;j++){
  const a=Math.floor(j*signal.length/graph.width),b=Math.ceil((j+1)*signal.length/graph.width)
  let height=1
  for(let k=a;k<b;k++)height=Math.max(height,Math.round(27*(signal[k]/255)**3))
  g.fillRect(j,(30-height)/2,1,height)
 }
 overviewCursor=doc.createElement('i')
 strip.append(graph,overviewCursor)
 strip.onclick=e=>setTime(config.duration*(e.clientX-strip.getBoundingClientRect().left)/strip.clientWidth)
 get('transport').after(strip)
 const tabs=doc.createElement('nav')
 tabs.id='webViews';tabs.setAttribute('aria-label','Mix views')
 get('mixPane').after(tabs)
 tabs.after(get('sourceFiles'))
 main.dataset.view='mix'
 for(const label of ['Mix','Decks & EQ','Sources','Transitions']){
  const button=doc.createElement('button')
  const view=label.split(' ')[0].toLowerCase()
  button.textContent=label;button.setAttribute('aria-pressed',String(view==='mix'))
  button.onclick=()=>{
   main.dataset.view=view
   for(const item of tabs.children)item.setAttribute('aria-pressed',String(item===button))
   doc.defaultView.dispatchEvent(new doc.defaultView.Event('resize'))
   refresh()
  }
  tabs.append(button)
 }
}
function size(){
 const pane=ui('live'),mobile=getComputedStyle(ui('mixTab').parentElement).display!=='none'
 const width=pane.clientWidth;
 if(!width)return
 const fit=mobile&&!zoom
 const zoomed=mobile&&zoom
 if(!zoomed && pane.classList.contains('zoomed'))pane.scrollTo(0,0)
 pane.classList.toggle('zoomed',zoomed)
 const needed=Math.max(width,mobile?(zoom?715:730):662)
 if(loaded){
  const doc=leaf.contentDocument
  if(!doc.getElementById('phoneLayout')){
   const css=doc.createElement('style')
   css.id='phoneLayout'
   css.textContent=`
   html.phoneLayout{overflow-x:hidden;overscroll-behavior-x:none}
   html.panLayout,html.panLayout body{overscroll-behavior-x:auto}
   .phoneLayout .mainHead .tools,.phoneLayout .mainHead .overview,.phoneLayout #frameCard,.phoneLayout .rigLine,.phoneLayout #notice,.phoneLayout .mainHead .headline{display:none!important}
   .phoneLayout .signals{grid-template-columns:1.2fr 1fr!important}
   .phoneLayout .signals .eqMonitor canvas{max-height:98px}
   .phoneLayout #gear .unitDetail{display:none!important}
   .phoneLayout #content .rack,.phoneLayout #gear{display:flex;flex-direction:column}
   .phoneLayout .booth{order:-1}
   .phoneLayout #gear .rackMount{margin-top:6px}
   .phoneLayout #cue,.phoneLayout #choices{display:none!important}
   `
   doc.head.append(css)
  }
  doc.documentElement.classList.toggle('phoneLayout',fit)
  doc.documentElement.classList.toggle('panLayout',zoomed)
  if(A)doc.documentElement.classList.toggle('mobileDeck',getComputedStyle(ui('topRoute')).display==='none')
 }
 const factor=zoomed?1:width/needed;
 leaf.style.cssText='width:'+needed+'px;height:'+Math.ceil(pane.clientHeight/factor)+'px;transform-origin:0 0;transform:scale('+factor+')';
 if(!zoomed)pane.scrollLeft=0
}
ui('size').onclick=()=>{zoom=!zoom;ui('size').textContent=zoom?'Fit':'Zoom +';ui('size').setAttribute('aria-pressed',String(zoom));size()};
ui('mixTab').onclick=()=>tab(false);ui('tracksTab').onclick=()=>tab(true);
ui('topRoute').hidden=!A;ui('topFour').onclick=()=>route(0);ui('topTwo').onclick=()=>route(2);
ui('minus').onclick=()=>setTime(t-5);ui('plus').onclick=()=>setTime(t+5);
ui('length').textContent=fmt(Math.floor(config.duration));ui('seek').max=end;
ui('seek').oninput=e=>setTime(+e.target.value);
ui('reset').onclick=()=>{tab(false);if(A)route(0);if(loaded&&!A)leaf.contentWindow.mixlab?.setTab(0);setTime(config.start)};
ui('play').onclick=()=>toggle();
async function shareMoment(){
 let u=new URL(location.href);u.search='';u.hash='';u.searchParams.set('t',t.toFixed(1));
 if(A&&plan===2)u.searchParams.set('decks','2');
 try{await navigator.clipboard.writeText(String(u));say('Link copied at '+fmt(t))}catch{window.prompt('Copy link',u.href)}
}
ui('copy').onclick=shareMoment
ui('listen').textContent=A?'At 54:43, listen for Sleepless Nights coming back over Amsterdam. Follow the layers on the waveform.':'At 52:46, the kick from Anti Up’s I Cannot comes in. The short vocal from In This Bih’ keeps coming back. Watch the upper waveform.';
ui('about').onclick=()=>ui('notes').showModal();ui('dismiss').onclick=()=>ui('notes').close();
const instagram=/Instagram/i.test(navigator.userAgent)
const embedded=instagram||/FBAN|FBAV|; wv\)/i.test(navigator.userAgent)
let lastError='',attemptTimer
function help(message='',showWatch=false,external=false){
 ui('helpLine').hidden=!message
 ui('helpText').textContent=message
 ui('slowWatch').hidden=!showWatch
 ui('copyHere').hidden=!external
}
ui('copyHere').onclick=shareMoment
if(embedded)for(const id of ['original','watch','openTab','slowWatch'])ui(id).target='_self'
// Optional in-browser status for checking links on a real device.
// Only the visible summary is copied, and only on request.
if(q.get('check')==='1'){
 ui('checkLine').hidden=false
 ui('copy').textContent='Copy test link'
 ui('copy').title='Copy test link from the Reel start'
 ui('copy').onclick=async()=>{
   const url=new URL('?check=1',location.href).href
   try{await navigator.clipboard.writeText(url);say('Test link copied')}catch{window.prompt('Copy test link',url)}
 }
 for(const link of document.querySelectorAll('.picker a'))link.search='?check=1'
 const ua=navigator.userAgent
 const os=/Android/i.test(ua)?'Android':/iPhone|iPad|iPod/i.test(ua)?'iOS':'Desktop'
 const browser=instagram?'Instagram':embedded?'WebView':/Chrome|CriOS/i.test(ua)?'Chrome':/Version.*Safari/i.test(ua)?'Safari':'Web'
 let previous=NaN,motion=0,longest=0,wall=0,owner
 document.addEventListener('visibilitychange',()=>{previous=NaN;motion=0})
 setInterval(()=>{
   const state=yt?.getPlayerState?.(), at=yt?.getCurrentTime?.()
   // Count consecutive sampled progress, ignoring seeks and background time.
   const now=performance.now(), elapsed=(now-wall)/1000, delta=at-previous
   const rate=yt?.getPlaybackRate?.()||1
   if(yt&&owner!==yt){owner=yt;longest=0;previous=NaN;motion=0}
   const steady=state===1&&Number.isFinite(previous)&&!document.hidden&&elapsed<1.6&&delta>0&&Math.abs(delta-rate*elapsed)<.38
   motion=steady?motion+elapsed:0
   longest=Math.max(longest,motion)
   previous=state===1?at:NaN;wall=now
   const player={[-1]:'Waiting',0:'Ended',1:motion>1?'Playing':'Starting',2:'Paused',3:'Buffering',5:'Ready'}[state]||mode
   const sound=typeof yt?.isMuted==='function'?(yt.isMuted()||yt.getVolume?.()===0?'muted':'unmuted'):''
   const deck=loaded?leaf.contentDocument.querySelector('#clock,#now')?.textContent:'loading'
   const clock=Number.isFinite(at)?'Video '+fmt(at):''
   const progress='Best run '+Math.floor(longest)+'s'+(longest>=90?' · 90s reached':' / 90s')
   ui('result').textContent=[os+' '+browser,player,sound,clock,'Deck '+(deck||'–'),progress,lastError].filter(Boolean).join(' · ')
 },500)
 ui('copyResult').onclick=async()=>{
   const report='MixLab v10 · '+config.artist+' · Cue '+fmt(start)+' · '+ui('result').textContent
   try{await navigator.clipboard.writeText(report);say('Playback report copied')}catch{window.prompt('Copy playback report',report)}
 }
}

function visual(reason){
 clearTimeout(attemptTimer);help()
 releaseTab();pausedCue=null;clearTimeout(pending);mode='timeline';playing=false;playingVideo=false;
 if(mediaFile){media.pause();media.removeAttribute('src');media.load();URL.revokeObjectURL(mediaFile);mediaFile=null}
 media.hidden=true;ui('local').textContent='Open a recording';
 ui('stage').classList.remove('video');ui('visual').hidden=false;ui('ytBox').hidden=true;
 if(yt?.destroy){yt.destroy();yt=null}
 ui('ytBox').innerHTML='<div id="yt"></div>';
 if(reason)say(reason);
 refresh()
}
function youtube(playOnReady=true){
 const requested=t
 let attempted=false
 lastError='';help()
 playing=false;mode='loading';refresh()
 const fail=(reason,code)=>{
  if(mode!=='loading'&&mode!=='video')return
  lastError=code?'YouTube '+code:'Load failed'
  const stopped=playingVideo
  visual('')
  if(code===5)reason=stopped?'Playback stopped at '+fmt(t)+'.':'YouTube couldn’t start at '+fmt(t)+'.'
  const tip=embedded?' Use the '+(instagram?'Instagram':'app')+' menu to open this page in your browser.':''
  help(reason+tip,false,embedded)
 }
 // Never replace a requested transition with the opening of the set.
 // Preserve the official player's controls and leave any external navigation to the viewer.
 const waitForVideo=()=>{
  clearTimeout(attemptTimer)
  attemptTimer=setTimeout(()=>{
   if(mode==='video'&&!playing&&[-1,3].includes(yt?.getPlayerState?.())){
    help('Waiting for YouTube at '+fmt(t)+'…',true,embedded)
   }
  },8000)
 }
 pending=setTimeout(()=>fail('YouTube took too long to load.'),30000)
 const create=()=>{
  if(mode!=='loading')return
  ui('ytBox').hidden=false;ui('stage').classList.add('video');ui('visual').hidden=true
  yt=new YT.Player('yt',{videoId:config.id,width:'100%',height:'100%',
   playerVars:{origin:location.origin,playsinline:1,start:Math.floor(requested)},events:{
    onReady(e){
     if(mode!=='loading'||e.target!==yt)return
     clearTimeout(pending);mode='video';refresh()
     if(playOnReady)e.target.playVideo()
    },
    onAutoplayBlocked(e){
     if(e.target!==yt)return
     clearTimeout(attemptTimer)
     help('Tap the play button on the video.')
    },
    onStateChange(e){
     if(mode!=='video'||e.target!==yt)return
     const v=e.target.getCurrentTime()
     playing=e.data===1
     if(e.data===3)attempted=true
     if(attempted&&[3,-1].includes(e.data))waitForVideo()
     else{clearTimeout(attemptTimer);help()}
     if(playing){
      playingVideo=true
      const cue=pausedCue
      pausedCue=null
      if(cue!==null&&Math.abs(v-cue)>.8){
       e.target.seekTo(cue,true)
       t=cue;refresh();return
      }
     }
     if(pausedCue===null&&playingVideo&&Number.isFinite(v)&&[1,2,0].includes(e.data)){
      if(e.data!==0||v>0)t=bound(v)
     }
     refresh()
    },
    onError(e){
     if(e.target!==yt)return
     const reason={
      100:'This video is unavailable.',
      101:'YouTube doesn’t allow this embed here.',
      150:'YouTube doesn’t allow this embed here.',
      153:'YouTube couldn’t verify this page.'
     }[e.data]
     fail(reason||'YouTube couldn’t play this set here.',e.data)
    }
  }})
 }
 if(window.YT?.Player)create()
 else{
  window.onYouTubeIframeAPIReady=create
  const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api'
  script.onerror=()=>fail('The YouTube player could not load.')
  document.head.append(script)
 }
}
ui('options').onclick=()=>offerTab()
ui('local').onclick=()=>{if(mediaFile){ui('notes').close();visual('');return}ui('pickFile').click()};
ui('pickFile').onchange=e=>{
 const f=e.target.files[0];if(!f)return;e.target.value='';
 ui('notes').close();visual('');
 mediaFile=URL.createObjectURL(f);media.src=mediaFile;
};
media.onloadedmetadata=()=>{
 if(!mediaFile)return;
 if(!Number.isFinite(media.duration)||Math.abs(media.duration-config.duration)>8){visual('Choose a full recording of this set ('+fmt(config.duration)+').');return}
 ui('stage').classList.add('video');ui('visual').hidden=true;media.hidden=false;mode='local';
 media.currentTime=t;ui('local').textContent='Close recording';refresh()
};
media.onplay=()=>{if(mode==='local'){playing=true;refresh()}};
media.onpause=()=>{if(mode==='local'){playing=false;t=bound(media.currentTime);refresh()}};
media.onerror=()=>{if(mediaFile)visual('This recording cannot be opened.')};
media.onclick=()=>mode==='tab'?say('Play, pause or seek in the YouTube tab.'):toggle();

window.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.target.closest('button,select,input,a')&&!ui('notes').open&&!ui('pair').open&&mode!=='tab'){e.preventDefault();toggle()}});
window.addEventListener('resize',size);
function connectMix(){
 if(loaded)return;
 loaded=typeof leaf.contentWindow.follow==='function';
 if(!loaded)return;
 ui('connect').disabled=false;
 ui('live').classList.add('ready');
 if(A){arminView(leaf.contentDocument);route(plan)}
 size();refresh()
};
function connectMap(){
 if(listLoaded)return;
 listLoaded=typeof map.contentWindow.follow==='function';
 if(!listLoaded)return;
 ui('tracks').classList.add('ready');
 if(A&&listLoaded)map.contentWindow.setRouting?.(plan);
 refresh()
};
leaf.onload=connectMix;
map.onload=connectMap;
const waitForViews=setInterval(()=>{
 if(!loaded)connectMix();
 if(!listLoaded)connectMap();
 if(loaded&&listLoaded)clearInterval(waitForViews)
},150);
setTimeout(()=>{
 if(!loaded||!listLoaded)say('Loading the decks. You can start the video now.');
},12000);
if(window.ResizeObserver)new ResizeObserver(size).observe(ui('live'));
size();tab(false);refresh();
leaf.src=A?'live.html?v=3':'live.html?v=9';map.src='map.html';
requestAnimationFrame(loop);
