'use strict'
// The original tab is the only audible player. MixLab just previews the selected
// tab and compares its spectrum locally with the already loaded deck data.
const canSync=!!(navigator.mediaDevices?.getDisplayMedia && window.AudioWorkletNode && window.Worker)
const pair=ui('pair')
ui('sync').hidden=!canSync || navigator.maxTouchPoints>0
refresh()
let session=null
function releaseTab(){
 const s=session
 if(!s)return
 session=null
 clearInterval(s.watch)
 s.stream?.getTracks().forEach(track=>track.stop())
 s.worker?.terminate()
 s.meter?.disconnect()
 s.source?.disconnect()
 s.context?.close().catch(()=>{})
 media.pause();media.srcObject=null;media.muted=false
 document.body.classList.remove('sharing')
 ui('status').textContent=''
}
function offerTab(reason=''){
 ui('notes').close()
 if(mode!=='timeline')visual('')
 ui('openTab').href=videoURL()
 ui('openTab').textContent='Open '+config.artist+' at '+fmt(t)+' ↗'
 ui('reason').textContent=reason
 ui('connect').disabled=!loaded
 ui('instructions').hidden=!canSync||navigator.maxTouchPoints>0
 ui('noTab').hidden=canSync&&navigator.maxTouchPoints===0
 if(!pair.open)pair.showModal()
}
async function connectTab(){
 if(session||!loaded||!canSync)return
 pair.close();visual('')
 const s=session={}
 function abort(reason){
  if(s!==session)return
  visual('')
  if(reason)offerTab(reason)
 }
 try{
  s.context=new AudioContext({sampleRate:48000})
  const selection=navigator.mediaDevices.getDisplayMedia({
   video:{displaySurface:'browser'},audio:{suppressLocalAudioPlayback:false,echoCancellation:false,noiseSuppression:false,autoGainControl:false},
   selfBrowserSurface:'exclude',systemAudio:'exclude',surfaceSwitching:'exclude'
  })
  const started=s.context.resume().catch(()=>{})
  mode='choosing';refresh()
  const stream=await selection
  if(s!==session){stream.getTracks().forEach(track=>track.stop());return}
  s.stream=stream
  const video=stream.getVideoTracks()[0],audio=stream.getAudioTracks()[0]
  if(video?.getSettings().displaySurface!=='browser'||!audio){
   abort('Choose a browser tab with “Share tab audio” switched on.');return
  }
  for(const track of [video,audio])track.onended=()=>abort('')
  media.muted=true;media.srcObject=stream;media.hidden=false
  ui('stage').classList.add('video');ui('visual').hidden=true
  document.body.classList.add('sharing')
  mode='tab';playing=false;refresh()
  ui('status').textContent='Listening…'
  await Promise.all([started,media.play(),s.context.audioWorklet.addModule('../meter.js?v=3')])
  if(s!==session)return
  const ref=leaf.contentWindow.mixReference()
  s.worker=new Worker('../match.js?v=3')
  s.worker.onerror=()=>abort('Could not start the audio matcher. Reload and try again.')
  s.worker.postMessage({ref,t})
  s.meter=new AudioWorkletNode(s.context,'mix-meter',{processorOptions:{rate:A?ref.rate:ref.rate/4,chris:!A}})
  s.meter.onprocessorerror=()=>abort('Audio analysis stopped. Reconnect the tab.')
  s.meter.port.onmessage=e=>{
   if(session===s)s.worker.postMessage({bands:e.data,at:performance.now()})
  }
  s.source=s.context.createMediaStreamSource(stream)
  s.source.connect(s.meter)
  // The worklet writes no audio to its output.
  s.meter.connect(s.context.destination)
  s.last=performance.now()
  const update=(status,n)=>{
   if(s!==session)return
   s.last=performance.now()
   const newState=status==='sync'
   if(s.state!==status){
    s.state=status
    ui('status').textContent=newState?'Synced · Control on YouTube':status==='quiet'?'Waiting for sound':'Matching · Play at 1×'
   }
   if(newState){t=bound(n);anchor=s.last-t*1000}
   if(newState!==playing){playing=newState;refresh()}
  }
  s.worker.onmessage=({data})=>{
   if(performance.now()-data.at<250)update(data.status,data.t+(performance.now()-data.at)/1000)
  }
  s.watch=setInterval(()=>{if(performance.now()-s.last>400)update('quiet',t)},200)
 }catch(err){
  abort(err.name==='NotAllowedError'?'Sharing was cancelled or unavailable. You can try again.':'Tab audio is unavailable here. Try desktop Chrome with tab audio enabled.')
 }
}
ui('sync').onclick=()=>offerTab()
ui('connect').onclick=connectTab
ui('cancel').onclick=()=>pair.close()
ui('fileAlt').onclick=()=>{pair.close();ui('pickFile').click()}
ui('silent').onclick=()=>{pair.close();mode='silent';toggle(true)}
ui('backToSet').onclick=()=>{ui('notes').close();visual('');youtube(false)}
window.addEventListener('pagehide',()=>{if(session)visual('')})

// Prepare the official controls on arrival. Playback waits for a user gesture.
youtube(false)
