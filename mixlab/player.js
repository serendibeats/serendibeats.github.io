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
 if(document.activeElement!==ui('seek')||!ui('seek').matches(':active'))ui('seek').value=t;
 ui('original').href=ui('watch').href=videoURL();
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
 ui('four').setAttribute('aria-pressed',String(plan===0));ui('two').setAttribute('aria-pressed',String(plan===2))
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
function size(){
 const pane=ui('live'),mobile=getComputedStyle(ui('mixTab').parentElement).display!=='none'
 const width=pane.clientWidth;
 if(!width)return
 const fit=mobile&&!zoom
 const needed=mobile?(zoom?Math.max(width,715):Math.max(width,A?715:730)):Math.max(width,662)
 if(loaded){
  const doc=leaf.contentDocument
  if(!doc.getElementById('phoneLayout')){
   const css=doc.createElement('style')
   css.id='phoneLayout'
   css.textContent=`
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
 }
 const factor=zoom&&mobile?1:width/needed;
 leaf.style.cssText='width:'+needed+'px;height:'+Math.ceil(pane.clientHeight/factor)+'px;transform-origin:0 0;transform:scale('+factor+')';
 pane.scrollLeft=0
}
ui('size').onclick=()=>{zoom=!zoom;ui('size').textContent=zoom?'Fit':'Zoom +';ui('size').setAttribute('aria-pressed',String(zoom));size()};
ui('mixTab').onclick=()=>tab(false);ui('tracksTab').onclick=()=>tab(true);
ui('four').onclick=()=>route(0);ui('two').onclick=()=>route(2);
ui('toggleRoute').hidden=!A;ui('topRoute').hidden=!A;ui('topFour').onclick=()=>route(0);ui('topTwo').onclick=()=>route(2);
ui('minus').onclick=()=>setTime(t-5);ui('plus').onclick=()=>setTime(t+5);
ui('length').textContent=fmt(Math.floor(config.duration));ui('seek').max=end;
ui('seek').oninput=e=>setTime(+e.target.value);
ui('reset').onclick=()=>{tab(false);if(A)route(0);if(loaded&&!A)leaf.contentWindow.mixlab?.setTab(0);setTime(config.start)};
ui('play').onclick=()=>toggle();
ui('copy').onclick=async()=>{
 let u=new URL(location.href);u.search='';u.hash='';u.searchParams.set('t',t.toFixed(1));
 if(A&&plan===2)u.searchParams.set('decks','2');
 try{await navigator.clipboard.writeText(String(u));say('Link copied at '+fmt(t))}catch{window.prompt('Copy link',u.href)}
};
ui('listen').textContent=A?'At 54:43, follow the return of Sleepless Nights. Compare Split tracks with P3 + P4 to see how three parts might fit in one edit.':'At 52:46, the kick from Anti Up’s I Cannot comes in. The short vocal from In This Bih’ keeps coming back. Watch the upper waveform.';
ui('about').onclick=()=>ui('notes').showModal();ui('dismiss').onclick=()=>ui('notes').close();
function visual(reason){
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
 playing=false;mode='loading';refresh()
 const fail=reason=>{
  if(mode!=='loading'&&mode!=='video')return
  if(playOnReady)offerTab(reason)
  else visual(reason)
 }
 pending=setTimeout(()=>fail('The YouTube player did not load.'),30000)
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
    onAutoplayBlocked(){say('Press play in the YouTube player.')},
    onStateChange(e){
     if(mode!=='video'||e.target!==yt)return
     const v=e.target.getCurrentTime()
     playing=e.data===1
     if(playing){
      playingVideo=true
      const cue=pausedCue
      pausedCue=null
      if(cue!==null&&Math.abs(v-cue)>.8){
       e.target.seekTo(cue,true)
       t=cue;refresh();return
      }
     }
     if(pausedCue===null&&playingVideo&&Number.isFinite(v)&&[1,2,0].includes(e.data))t=bound(v)
     refresh()
    },
    onError(e){
     if(e.target!==yt)return
     fail([101,150].includes(e.data)?'YouTube only allows this set on its own site here.':'The embedded video is unavailable here.')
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
 if(A)route(plan);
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
size();tab(false);refresh();
leaf.src='live.html?v=3';map.src='map.html';
requestAnimationFrame(loop);
