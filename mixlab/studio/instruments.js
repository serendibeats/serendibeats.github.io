// Control overlays use the photographed faceplates' own coordinate systems.
// All drawing is a pure function of the sampled transport, including button travel.
const Instruments=(()=>{
 const bound=unit;
 const circle=Math.PI*2,night='#090b0f',silver='#def2ff',amber='#ffbc4d',green='#61ffc0',teal='#48d9ff';
 const systems=[[720,992.39],[900,1009.29],[940,598.62]];
 function context(c,W,H){
   const w=c.clientWidth,h=c.clientHeight;
   if(!w||!h)return;
   const r=Math.min(2,Math.max(1.5,devicePixelRatio||1),2000/w,2250/h);
   const cw=Math.round(w*r),ch=Math.round(h*r);
   if(c.width!==cw||c.height!==ch){c.width=cw;c.height=ch}
   const p=c.getContext('2d');
   p.setTransform(cw/W,0,0,ch/H,0,0);p.clearRect(0,0,W,H);
   p.lineCap='round';p.lineJoin='round';
   return p
 }
 function rect(p,x,y,w,h,c,r=0){
   p.fillStyle=c;
   if(r){p.beginPath();p.roundRect(x,y,w,h,r);p.fill()}else p.fillRect(x,y,w,h)
 }
 function disk(p,x,y,r,col){
   p.fillStyle=col;p.beginPath();p.arc(x,y,r,0,circle);p.fill()
 }
 function arc(p,x,y,r,c,l,start=0,stop=circle){
   p.beginPath();p.arc(x,y,r,start,stop);p.strokeStyle=c;p.lineWidth=l;p.stroke()
 }
 function grad(p,x,y,x1,y1,...colors){
   const g=p.createLinearGradient(x,y,x1,y1);
   colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g
 }
 function label(p,text,x,y,size,c='#fff',weight=650,max=9999,align='center'){
   p.fillStyle=c;p.textAlign=align;p.textBaseline='middle';
   p.font=weight+' '+size+'px Menlo, -apple-system, sans-serif';p.fillText(text,x,y,max)
 }
 function glow(p,x,y,r,c,intensity=.42){
   const g=p.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,c);g.addColorStop(1,c+'00');
   p.save();p.globalAlpha=intensity;disk(p,x,y,r,g);p.restore()
 }
 function ring(p,x,y,r,c,power=1){
   glow(p,x,y,r*1.65,c,.6*power);
   arc(p,x,y,r,c,Math.max(3,r*.095));
   arc(p,x,y,r+5,'#fff7',1.6)
 }
 // A brief expansion marks the instant of contact. A held button stays lit.
 function press(p,x,y,r,c,elapsed){
   if(elapsed<0||elapsed>=.8)return;
   const q=elapsed/.8;
   p.save();p.globalAlpha=1-q*q;
   glow(p,x,y,r*(2.35+q),c,.65);
   arc(p,x,y,r*(1.06+q*.8),c,5*(1-q)+2);
   disk(p,x,y,r*(.32-.14*q),c);p.restore()
 }
 function callout(p,x,y,txt,c,max=215){
   const n=Math.min(max,Math.max(108,txt.length*17+24));
   rect(p,x-n/2,y-21,n,42,'#060b12f5',8);rect(p,x-n/2+4,y-15,5,30,c,2);
   label(p,txt,x+2,y+1,26,c,800,n-20)
 }
 function knob(p,x,y,r,a,c,active,light=false){
   p.save();p.translate(x,y);
   if(active)glow(p,0,0,r*1.8,c,.26);
   disk(p,r*.12,r*.18,r*1.04,'#030405bf');
   disk(p,0,0,r*1.02,'#080a0d');
   disk(p,0,0,r*.97,grad(p,-r,-r,r,r,'#13151b','#8e969d','#2c3036','#0b0d10'));
   disk(p,0,0,r*.84,grad(p,0,-r,0,r,light?'#85888b':'#45474c','#242629','#151619'));
   arc(p,0,0,r*.84,'#050609',r*.067);
   if(active&&Math.abs(a)>.01)arc(p,0,0,r*1.08,c,r*.145,-Math.PI/2+Math.min(0,a),-Math.PI/2+Math.max(0,a));
   p.rotate(a);rect(p,-r*.084,-r*.98,r*.17,r*.96,active?'#fff':'#999fa5',r*.055);
   p.restore()
 }
 function meter(p,x,y,w,h,v,n=15){
   rect(p,x-1,y-1,w+2,h+2,'#08090b',1);
   const step=h/n,fill=bound(v??0)*n;
   for(let j=0;j<n;j++){
     const hi=j>=n-2,mid=j>=Math.floor(n*.63);
     const on=j<fill-.12,c=hi?'#ff3d34':mid?'#ffb729':'#4df488';
     const t=y+h-step*(j+1);
     rect(p,x,t,w,step*.78,on?c:hi?'#391617':mid?'#322918':'#10291d');
     if(on&&w>4)rect(p,x+w*.2,t,w*.46,step*.75,'#ffffff52')
   }
 }
 function fader(p,x,y,w,h,v,c,enabled,capH,mini=false){
   const m=y+(1-v)*h;
   rect(p,x-w*.76,y-capH*.6,1.52*w,h+capH*1.2,mini?'#0e141c':'#181819',2);
   for(let j=0;j<=10;j++){
     const t=y+h*j/10,z=(j===5||j%5===0?w*.73:w*.60);
     rect(p,x-z,t-.6,z*2,mini?.7:1.4,mini?'#48505a':'#a1a1a1')
   }
   rect(p,x-w*.08,y-capH*.4,w*.16,h+capH*.8,'#030507',w*.07);
   if(enabled)rect(p,x-w*.025,m,w*.05,h*(v),c+'8c');
   rect(p,x-w*.54,m-capH*.43,w*1.12,capH*1.17,'#040404a0',2);
   rect(p,x-w*.5,m-capH*.5,w,capH,grad(p,0,m-capH*.5,0,m+capH*.5,'#898c8f','#35373a','#0f1015','#35363a','#08090a'),2);
   rect(p,x-w*.47,m-capH*.385,w*.94,capH*.095,'#c1c3cb42');
   rect(p,x-w*.49,m-capH*.078,w*.98,capH*.156,enabled?'#fff':'#acb0b3');
   if(enabled)rect(p,x-w*.5,m-capH*.4,w*.075,capH*.8,c);
 }
 const eqAngle=x=>x>0?Math.min(1,x/6)*2.43:-Math.pow(bound(-x/26),.68)*2.43;
 function metallic(p,x,y,a){
   // Keep the machined highlights fixed while the index turns.
   p.save();p.translate(x,y);
   disk(p,0,0,22,'#0e0f11');
   for(let i=0;i<48;i++){
     const t=i*circle/48;
     const shine=Math.pow(Math.max(0,Math.cos(t*3+.8)),4);
     const v=Math.round(38+shine*122);
     p.fillStyle='rgb('+v+','+(v+1)+','+(v+2)+')';
     p.beginPath();p.moveTo(0,0);p.arc(0,0,18,t,t+circle/47);p.closePath();p.fill()
   }
   arc(p,0,0,19,'#53565a',1.4);
   if(a)arc(p,0,0,23.4,teal,2.8,-Math.PI/2,Math.min(Math.PI/2,a-Math.PI/2));
   p.rotate(a);rect(p,-1.45,-22.5,2.9,24,'#edf7ff',1);
   p.restore()
 }
 function paintMixer(p,z){
    const {channels,v,bpm,master,fx}=z;
    const fire=z.on;
    let filter=false,dub=false;
    channels.forEach((ch,i)=>{
       const x=273.4+i*94.45,lit=ch.active,c=ch.hue;
       meter(p,x-47.8,207,8.2,217,ch.meter);
       if(lit&&ch.meter==null)label(p,'?',x-43.5,311,15,silver);
       for(let j=0;j<3;j++){
         const y=294+j*71.4,amt=ch.bands[j];
         knob(p,x,y,19.9,eqAngle(amt),c,lit&&amt!=null);
         if(lit&&Math.abs(amt)>1.2){
           glow(p,x+22,y,15,c,.52);
           disk(p,x+23,y,3.3,c)
         }
       }
       if(ch.dub>.01)dub=true;
       if(ch.filter>.01)filter=true;
       metallic(p,x,534,(ch.dub||ch.filter)*2.5);
       fader(p,x,714.4,43,96.4,ch.f,c,lit,21.4);
       rect(p,x-43,602,85,28,'#121215cc',5);
       if(lit&&ch.actions.some(e=>['in','out','rise','dip'].includes(e.type))){
         rect(p,x-39,604,77,22,'#07121c',3);
         label(p,faderBand(ch.f).toUpperCase(),x,615,14,c)
       }
       const chosen=fire&&fx[1]===i;
       rect(p,x-24,644,13,8,chosen?'#56c7ff':'#0d1622',1);
       if(chosen)ring(p,746+35.3*i,685,15,teal);
    });
    meter(p,634,207,8.5,216,master);meter(p,680,207,8.5,216,master);
    // Use the button positions of the A9, not the decorative LEDs in the photo.
    ['SPACE','DUB','CRUSH','SWEEP','NOISE','FILTER'].forEach((title,i)=>{
      const x=142+47*(i%2), y=513+45*Math.floor(i/2), lit=(filter&&i===5)||(dub&&i===1);
      rect(p,x-17,y-11,34,22,lit?teal:'#464a50',2);
      rect(p,x-15,y-9,30,18,'#13181d',1);
      label(p,title,x,y,8,lit?teal:'#dae0e9',720,29);
      if(lit)ring(p,x,y,18,teal)
    });
    ['LOW','MID','HI'].forEach((title,j)=>{
      const x=756+43*j,lit=z.freq[j];
      rect(p,x-16.5,553,33,22,lit?teal:'#303743',3);
      rect(p,x-14,555,28,18,'#0b121a',2);
      label(p,title,x,564,9,lit?teal:'#919ba5');
      if(lit){glow(p,x,564,24,teal,.27);press(p,x,564,15,teal,v-fx[2])}
    });
    rect(p,725,263,149,126,'#06090c',3);
    label(p,bpm?'≈'+Math.round(bpm):'—',787,285,24,'#eff8ff');
    label(p,'BPM',849,286,10,silver);
    label(p,fire?'TRY '+fx[4]:'MASTER',799,314,20,fire?teal:'#96adbd');
    if(fire){
      label(p,'CH '+(fx[1]+1),799,344,22,amber);
      rect(p,738,365,120,6,'#10202c');rect(p,738,365,120*(v-fx[2])/(fx[3]-fx[2]),6,teal)
    }else{
      for(let j=0;j<4;j++){
        const ch=channels[j];label(p,String(j+1),751+32*j,340,13,ch.hue);
        rect(p,738+32*j,372-ch.f*19,24,ch.f*19,ch.hue)
      }
    }
    knob(p,799,622,19,fire?({ECHO:-1.98,ROLL:2,REVERB:-.68}[fx[4]]||0):0,teal,!!fire);
    knob(p,799,863,19,-2.4+1.98*z.depth,teal,!!fire);
    disk(p,799,944,23,fire?'#5dc8ff':'#1c2330');arc(p,799,944,21,fire?'#bfeaff':'#1b4d7b',3);
    if(fire){ring(p,799,944,24,teal);callout(p,787,766,fx[4],teal,184)}
    if(fx)press(p,799,944,29,teal,v-(fire?fx[2]:fx[3]))
 }
 function overview(canvas,z){
   const p=context(canvas,316,158);if(!p)return;
   for(const [j,key] of ['HI','MID','LOW'].entries())label(p,key,27,41+j*31,11.5,'#a9bcd2',600,26,'right');
   label(p,'COLOR',28,132,8.6,'#acbaca',600,28,'right');
   z.channels.forEach((ch,i)=>{
     const x=32+i*71;
     const c=ch.hue,lit=ch.active;
     rect(p,x+1,1,68,156,lit?c+'0d':'#101620',5);
     rect(p,x+4,1,62,2,lit?c:'#353c4a',1);
     label(p,(i+1)+'  '+slotNames[i],x+35,14,13,c);
     for(let j=0;j<3;j++){
       const a=ch.bands[j],y=40+31*j;
       knob(p,x+16,y,11.95,eqAngle(a),c,lit&&a!=null);if(lit&&a==null)label(p,"?",x+16,y+2,11,"#acb9c8");
       if(lit&&Math.abs(a)>1.4)arc(p,x+16,y,13.6,c,1.4,Math.PI*1.5+Math.min(0,eqAngle(a)),Math.PI*1.5+Math.max(0,eqAngle(a)))
     }
     knob(p,x+16,132,12,(ch.dub||ch.filter)*2.5,teal,lit,true);
     fader(p,x+45,34,20,99,ch.f,c,lit,11,true);
     meter(p,x+61,27,5,112,ch.meter,15);
     if(lit&&ch.meter==null)label(p,'?',x+63,69,12,'#bbcde4');
     const fx=ch.dub||ch.filter;
     if(lit&&ch.vocal&&!(fx>.01))label(p,'VOX',x+16,151,9.5,c);
     if(fx>.01)label(p,ch.dub?'DUB?':'HPF?',x+16,151,10,teal);
     label(p,lit?({high:'HI',mid:'MID',low:'LO',closed:'OFF'})[faderBand(ch.f)]:'—',x+45,151,11.4,c,600)
   })
 }
 function cdj(p,z,ch){
   const {v}=z,{rolling:active,age,hue,loop,s}=ch;
   const greenOn=active?green:'#354943';
   // Mask the product lighting. The CDJ platter is stationary. Only the
   // inner playing-position display advances and the hardware has no motor.
   arc(p,60.5,929.5,36.3,greenOn,5.7);
   arc(p,60.5,829.5,36.3,active?'#805522':s?amber:'#4c402e',5.9);
   if(active){arc(p,60.5,929.5,33,'#aaffc7',1.8);glow(p,60.5,929.5,60,green,.16)}
   if(age<.18)disk(p,60.5,929.5,32,'#05090770');
   press(p,60.5,929.5,40,green,age);
   for(const x of [38,94.5]){
     disk(p,x,423,14.5,loop?'#ffae18':'#393025');
     arc(p,x,423,12,loop?amber:'#624219',2)
   }
   for(let j=0;j<8;j++)rect(p,109+j*65.1,372,46,9,'#25282bdd',1);
   disk(p,161,423,5,loop?amber:'#3d3123');
   // Tempo slider displacement is evaluated only on a qualified reference.
   // Use a fixed 16% scale so that a change of scale never causes a jump.
   rect(p,637,691,45,239,'#191a1c',3);
   for(let j=-16;j<=16;j++)rect(p,641,812+j*6.84,36,1,j%4===0?'#d0d2d3':'#696a6c');
   rect(p,656.5,697,5,230,'#080808',1);
   const ty=812+6.84*(ch.pitch??0);
   rect(p,638,ty-21,42,42,grad(p,0,ty-21,0,ty+21,'#636669','#0e1012','#38393b','#08090a'),3);
   rect(p,640,ty-1.2,38,2.4,ch.pitch!=null?'#f9fbff':'#686b71');
   if(ch.pitch==null)rect(p,634,685,50,250,'#0c0d115e');
   if(active)label(p,'SIM',658,665,12,hue,650,82);
   const x=360,y=678,u=s?.u;
   arc(p,x,y,49.8,'#0e131b',12);arc(p,x,y,59,'#151d23',6);
   if(active){
     arc(p,x,y,51,hue,4.7);
     const a=(v-ch.s.play)*circle/1.8-Math.PI/2;
     arc(p,x,y,55,loop?amber:'#fc4841',7,a-.62,a);
     disk(p,x+55*Math.cos(a),y+55*Math.sin(a),4.8,'#fff');
     arc(p,x,y,68,hue,4.5,Math.PI-.42,Math.PI+.42);
     arc(p,x,y,68,hue,4.5,-.42,.42);
     if(!ch.cover)label(p,slotNames[ch.i],x,y,23,hue)
   }else{
     arc(p,x,y,65,'#0d1015c0',20);
     if(!s)label(p,'—',x,y,24,'#bac8d0')
   }
   // Grid-linked beat LEDs below the display, with no invented first beat.
   if(active&&u!=null){
     const g=gridBeat(ch.k,u);
     if(g){
       for(let j=0;j<4;j++)rect(p,295+33*j,322,27,6,g[1]===j+1?(j===0?'#ff6c52':hue):'#293341',2)
     }
   }
   if(loop){
     ring(p,loop===4?38:94.5,481,15,amber);
     callout(p,280,412,'TRY LOOP',amber,178);
     arc(p,x,y,231,amber,5,Math.PI,Math.PI*2)
   }
   const ev=ch.actions.find(e=>e.dev==='CDJ');
   if(ev){
    const dt=v-ev.a;
    if(ev.type==='load'){
      callout(p,361,320,'LOAD',teal);
      press(p,645,202,36,teal,dt)
    }
    if(ev.type==='shift'){
      // Highlight the bank, never invent a particular pad assignment.
      p.strokeStyle=amber;p.lineWidth=4;p.strokeRect(102,349,520,37);
      callout(p,361,419,'EDIT / CUE ?',amber);
    }
    if(ev.type==='play')callout(p,171,909,'PLAY',green);
    if(ev.type==='cue'){press(p,60.5,829.5,39,amber,dt);callout(p,155,810,'CUE',amber)}
    if(ev.type==='exit'){press(p,161,423,22,amber,dt);callout(p,260,420,'EXIT',amber)}
    if(ev.type==='jog'){press(p,164,559,44,amber,dt);callout(p,200,631,'JOG',amber)}
    if(ev.type==='screen'){press(p,369,298,27,amber,dt);callout(p,392,340,'TOUCH',amber)}
   }
 }

 function instrument(ui,z){
    const i=ui.i,index=i<4?0:i===4?1:2;
    const p=context(ui.glass,...systems[index]);if(!p)return;
    if(index===0)cdj(p,z,z.channels[i]);else paintMixer(p,z)
 }
 return {instrument,overview}
})();
