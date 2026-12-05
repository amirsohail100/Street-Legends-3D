// Game loop, camera (+aim zoom), input, weapons HUD, map artwork minimap + full map, day/night, missions, procedural gun sounds, menu
(function(){
const {scene,camera,renderer,sun,hemi,clamp,keys}=G,$=s=>document.querySelector(s),V3=THREE.Vector3,W=G.WORLD;
const skyDay=new THREE.Color(0x8fc6e8),skyNight=new THREE.Color(0x0b1226),sky=new THREE.Color();
let tod=.3,timeMode=0,locked=false,drag=false,idle=0,mission=null,lastHud='',mapK=1,nightFlag=null,fov=65;
try{G.money=+localStorage.getItem('sl3d_money')||0}catch(e){}
const toastEl=$('#toast');let tt;
G.toast=t=>{toastEl.textContent=t;toastEl.style.opacity=1;clearTimeout(tt);tt=setTimeout(()=>toastEl.style.opacity=0,2200)};

// ---------- menu / pause
const menu=$('#menu'),canvas=renderer.domElement;
const lock=()=>{if(innerWidth>700)try{canvas.requestPointerLock()}catch(e){}};
$('#play').onclick=()=>{
 menu.classList.add('off');$('#hud').hidden=false;G.paused=false;lock();initAudio();
 if(!G.started){G.started=true;newMission();G.toast('Island taiyaar! F: gaadi • V: engine • 1-6: weapons • R: reload')}
};
function pause(){if(!G.started||G.paused)return;G.paused=true;G.mouseDown=false;G.aiming=false;$('#play').textContent='RESUME';$('#menuText').textContent='Game paused. Resume dabao.';menu.classList.remove('off')}
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===canvas;if(!locked&&G.started)pause()});
$('#optQ').onchange=e=>{const hq=e.target.value==='high';sun.castShadow=hq;renderer.setPixelRatio(hq?Math.min(devicePixelRatio,2):1)};
$('#optT').onchange=e=>{timeMode=+e.target.value};
$('#optS').onchange=e=>{audio.on=e.target.checked};

// ---------- input
addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();keys[k]=true;
 if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();
 if(!G.started||G.paused||e.repeat)return;
 if(k==='m'){$('#fullmap').classList.toggle('off');return}
 if(k==='f'||k==='e')G.toggleVehicle();
 else if(k==='v')G.toggleEngine();
 else if(k==='l')G.toggleLights();
 else if(k==='q')G.cycleWeapon();
 else if(k==='r')G.reload();
 else if(k>='1'&&k<='6')G.selectWeapon(+k-1);
 else if(k==='c'){if(G.activeVehicle)G.toast('First-person sirf paidal chalte waqt');else{G.fp=!G.fp;G.player.visible=!G.fp;G.toast(G.fp?'First-person':'Third-person')}}
 else if(k==='n'){timeMode=(timeMode+1)%3;$('#optT').value=timeMode;G.toast(['Auto day/night','Day','Night'][timeMode])}
 else if(k==='t'){G.respawn();G.toast('Respawn')}
});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;G.mouseDown=false;G.aiming=false});
document.addEventListener('mousemove',e=>{
 if(!G.started||G.paused||!(locked||drag))return;
 const z=G.aiming?fov/65:1;
 G.camYaw-=e.movementX*.0025*z;G.camPitch=clamp(G.camPitch+e.movementY*.002*z,-.1,1.1);idle=0;
});
canvas.addEventListener('mousedown',e=>{
 drag=true;
 if(!G.started||G.paused)return;
 if(!locked){lock();return}
 if(e.button===0){G.mouseDown=true;G.attack()}
 else if(e.button===2&&!G.activeVehicle&&G.WP[G.weapon].mag)G.aiming=true;
});
addEventListener('mouseup',e=>{drag=false;if(e.button===0)G.mouseDown=false;if(e.button===2)G.aiming=false});
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('wheel',e=>{if(G.started&&!G.paused)G.selectWeapon(G.weapon+(e.deltaY>0?1:-1))});

// ---------- audio: engine hum + procedural, per-weapon gun sounds
const audio={on:true};
function initAudio(){
 if(audio.ctx)return;
 try{
  const c=audio.ctx=new (window.AudioContext||window.webkitAudioContext)(),o=audio.osc=c.createOscillator(),f=c.createBiquadFilter(),g=audio.gain=c.createGain();
  o.type='sawtooth';f.type='lowpass';f.frequency.value=380;g.gain.value=0;o.connect(f);f.connect(g);g.connect(c.destination);o.start();
  const nb=audio.nb=c.createBuffer(1,c.sampleRate,c.sampleRate),d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 }catch(e){}
}
G.sfx=(name,vol=1,x,z)=>{
 if(!audio.ctx||!audio.on)return;
 if(x!==undefined){const t=G.activeVehicle?G.activeVehicle.g.position:G.player.position;vol*=clamp(1-Math.hypot(x-t.x,z-t.z)/120,0,1)}
 if(vol<=.02)return;
 const c=audio.ctx,t0=c.currentTime;
 const noise=(dur,type,f,q,gain,fEnd,d=0)=>{
  const s=c.createBufferSource();s.buffer=audio.nb;const fl=c.createBiquadFilter();fl.type=type;fl.frequency.setValueAtTime(f,t0+d);if(fEnd)fl.frequency.exponentialRampToValueAtTime(fEnd,t0+d+dur);fl.Q.value=q;
  const g=c.createGain();g.gain.setValueAtTime(gain*vol,t0+d);g.gain.exponentialRampToValueAtTime(.001,t0+d+dur);s.connect(fl);fl.connect(g);g.connect(c.destination);s.start(t0+d);s.stop(t0+d+dur+.05);
 };
 const tone=(f0,f1,dur,type,gain,d=0)=>{
  const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f0,t0+d);o.frequency.exponentialRampToValueAtTime(f1,t0+d+dur);
  g.gain.setValueAtTime(gain*vol,t0+d);g.gain.exponentialRampToValueAtTime(.001,t0+d+dur);o.connect(g);g.connect(c.destination);o.start(t0+d);o.stop(t0+d+dur+.05);
 };
 switch(name){
  case 'pistol':noise(.12,'bandpass',1800,.9,.55,600);tone(160,50,.1,'sine',.6);break;
  case 'rifle':noise(.22,'lowpass',3200,.7,.7,400);tone(110,40,.2,'sine',.7);tone(900,200,.05,'square',.15);break;
  case 'ak':noise(.15,'bandpass',1300,.6,.8,350);tone(90,45,.15,'sawtooth',.4);tone(2200,500,.04,'square',.12);break;
  case 'sniper':noise(.8,'lowpass',2200,.5,.9,150);tone(60,25,.65,'sine',.9);tone(1400,150,.08,'square',.15);tone(700,500,.03,'square',.2,.85);break;
  case 'bat':noise(.22,'bandpass',600,.8,.4,1800);break;
  case 'punch':tone(120,60,.08,'sine',.5);noise(.05,'lowpass',900,.5,.25);break;
  case 'thud':tone(90,35,.18,'sine',.8);noise(.12,'lowpass',500,.5,.4);break;
  case 'reload':tone(1300,900,.03,'square',.2);tone(800,500,.04,'square',.2,.3);tone(1500,1000,.03,'square',.25,.85);noise(.06,'highpass',2500,.5,.2,undefined,.3);break;
  case 'empty':tone(900,700,.03,'square',.25);break;
 }
};
function updateAudio(){
 if(!audio.ctx)return;const v=G.activeVehicle;
 if(G.engineEvt){
  const o=audio.ctx.createOscillator(),g=audio.ctx.createGain(),t=audio.ctx.currentTime;
  o.type='sawtooth';o.frequency.setValueAtTime(G.engineEvt>0?60:140,t);o.frequency.linearRampToValueAtTime(G.engineEvt>0?170:40,t+.5);
  g.gain.setValueAtTime(audio.on?.05:0,t);g.gain.linearRampToValueAtTime(0,t+.6);o.connect(g);g.connect(audio.ctx.destination);o.start(t);o.stop(t+.65);G.engineEvt=0;
 }
 audio.osc.frequency.value=48+(v?Math.abs(v.speed)*4.2:0);
 audio.gain.gain.value=audio.on&&v&&v.engine&&!G.paused?.035:0;
}

// ---------- day / night
function updateSky(dt){
 tod=timeMode===0?(tod+dt/240)%1:timeMode===1?.3:.8;
 const a=tod*Math.PI*2,s=Math.sin(a),k=clamp(s*2.2+.35,0,1);
 sky.copy(skyNight).lerp(skyDay,k);scene.background.copy(sky);scene.fog.color.copy(sky);
 hemi.intensity=.25+.7*k;sun.intensity=.12+.88*k;G.setNight(1-k);G.dark=1-k;
 G.pedLimit=Math.round(G.peds.length*(.3+.7*k));
 const nf=G.dark>.5;if(nf!==nightFlag){nightFlag=nf;G.refreshLights()}
 return new V3(Math.cos(a)*150,Math.max(s,.18)*150,60);
}

// ---------- camera (with aim zoom)
function updateCamera(dt,sunOff){
 const v=G.activeVehicle,t=v?v.g.position:G.player.position,w=G.WP[G.weapon];
 sun.target.position.copy(t);sun.position.copy(t).add(sunOff);
 const tf=G.aiming&&!v&&!G.dead?w.zoom:65;fov+=(tf-fov)*Math.min(1,dt*10);
 if(Math.abs(camera.fov-fov)>.05){camera.fov=fov;camera.updateProjectionMatrix()}
 if(v){idle+=dt;if(idle>1.3)G.camYaw=G.lerpAng(G.camYaw,v.speed<-1?v.a+Math.PI:v.a,Math.min(1,dt*2.2))}
 const cy=G.camYaw,p=G.camPitch;
 if(G.fp&&!v){
  const pit=-(p-.3),hy=t.y+1.65;camera.position.set(t.x,hy,t.z);
  camera.lookAt(t.x+Math.sin(cy)*Math.cos(pit),hy+Math.sin(pit),t.z+Math.cos(cy)*Math.cos(pit));return;
 }
 const big=v&&v.len>7,hx=t.x,hy=t.y+(v?(big?2.2:1.3):1.5),hz=t.z;
 let dist=(v?(big?15:9.5)+Math.abs(v.speed)*.06:6.2)*(G.aiming&&!v?.75:1);
 for(let i=0;i<10;i++){if(!G.hit(hx-Math.sin(cy)*Math.cos(p)*dist,hz-Math.cos(cy)*Math.cos(p)*dist,.6,true))break;dist*=.82}
 const cx=hx-Math.sin(cy)*Math.cos(p)*dist,cz=hz-Math.cos(cy)*Math.cos(p)*dist;
 const want=new V3(cx,Math.max(G.terrainY(cx,cz)+.7,hy+Math.sin(p)*dist),cz);
 camera.position.lerp(want,1-Math.pow(.0005,dt));camera.lookAt(hx,hy,hz);
}

// ---------- missions (delivery points in the city)
const marker=new THREE.Mesh(new THREE.CylinderGeometry(3,3,70,24,1,true),new THREE.MeshBasicMaterial({color:0xffd24a,transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide}));
marker.position.y=35;scene.add(marker);
function newMission(){
 const p=G.player.position;let x,z,d,n=0;
 do{x=Math.round(G.rnd(-7,7))*40;z=Math.round(G.rnd(-7,7))*40;d=Math.hypot(x-p.x,z-p.z)}while(d<140&&++n<40);
 mission={x,z,time:d/9+25};marker.position.set(x,0,z);marker.position.y=35;
}
function updateMission(dt){
 if(!mission||G.dead)return;const p=G.player.position,r=G.activeVehicle?7:4;mission.time-=dt;
 if(Math.hypot(p.x-mission.x,p.z-mission.z)<r){
  const late=mission.time<0,pay=Math.round((120+Math.hypot(mission.x,mission.z)*.3)*(late?1:1.6));
  G.money+=pay;try{localStorage.setItem('sl3d_money',G.money)}catch(e){}
  G.toast((late?'Delivery late — ':'On time! ')+'+$'+pay);newMission();
 }
}

// ---------- maps: the supplied island artwork is the minimap + full map (roads/buildings drawn on top)
const img=new Image();img.src=G.MAP_IMG;
const IMG={x:-W.cx*4,z:-W.cy*4,w:W.imgW*4,h:W.imgH*4};
const mapC=$('#map'),mc=mapC.getContext('2d'),MW=mapC.width,MH=mapC.height;
function strokeEdge(c,e,mul){c.beginPath();e.pts.forEach((p,i)=>i?c.lineTo(p.x,p.z):c.moveTo(p.x,p.z))}
function drawMap(dt){
 const cam=G.camYaw,v=G.activeVehicle,t=v?v.g.position:G.player.position;
 mapK+=((v?.55:.9)-mapK)*Math.min(1,dt*3);
 const K=mapK,rad=Math.hypot(MW,MH)/2/K+8;
 mc.fillStyle='#2a3350';mc.fillRect(0,0,MW,MH);
 mc.save();mc.translate(MW/2,MH/2);mc.rotate(cam-Math.PI);mc.scale(K,K);mc.translate(-t.x,-t.z);
 if(img.complete)mc.drawImage(img,IMG.x,IMG.z,IMG.w,IMG.h);
 mc.lineJoin='round';
 for(const e of G.E){
  if(Math.hypot(e.cx-t.x,e.cz-t.z)>rad+e.r)continue;
  mc.strokeStyle=e.grid?'#59636c':'#e0cf9a';mc.lineWidth=e.half*2+(e.grid?0:3);strokeEdge(mc,e);mc.stroke();
 }
 mc.fillStyle='#a3aaae';for(const b of G.buildings)if(Math.abs(b.x-t.x)<rad&&Math.abs(b.z-t.z)<rad)mc.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
 mc.fillStyle='#e1a45a';for(const c of G.vehicles){const q=c.g.position;if(Math.abs(q.x-t.x)<rad&&Math.abs(q.z-t.z)<rad)mc.fillRect(q.x-2.5,q.z-2.5,5,5)}
 mc.restore();
 if(mission){
  const th=cam-Math.PI,c=Math.cos(th),s=Math.sin(th),dx=mission.x-t.x,dz=mission.z-t.z;
  let x=(dx*c-dz*s)*K,y=(dx*s+dz*c)*K;const f=Math.max(1,Math.abs(x)/(MW/2-9),Math.abs(y)/(MH/2-9));x/=f;y/=f;
  mc.fillStyle='#ffd24a';mc.strokeStyle='#000';mc.beginPath();mc.arc(MW/2+x,MH/2+y,5,0,7);mc.fill();mc.stroke();
 }
 const h=v?v.a:G.pl.h;
 mc.save();mc.translate(MW/2,MH/2);mc.rotate(cam-h);mc.fillStyle='#66f4ce';mc.strokeStyle='#04281e';mc.beginPath();mc.moveTo(0,-8);mc.lineTo(6,7);mc.lineTo(0,3);mc.lineTo(-6,7);mc.closePath();mc.fill();mc.stroke();mc.restore();
}
const fm=$('#fmap').getContext('2d'),PX=x=>x*.25+W.cx,PZ=z=>z*.25+W.cy;
function drawFull(){
 const v=G.activeVehicle,t=v?v.g.position:G.player.position;
 fm.clearRect(0,0,736,705);if(img.complete)fm.drawImage(img,0,0,736,705);
 fm.lineJoin='round';
 for(const e of G.E){fm.strokeStyle=e.grid?'#59636c':'#f0e2ad';fm.lineWidth=e.grid?1.2:2;fm.beginPath();e.pts.forEach((p,i)=>i?fm.lineTo(PX(p.x),PZ(p.z)):fm.moveTo(PX(p.x),PZ(p.z)));fm.stroke()}
 fm.fillStyle='#fff';fm.strokeStyle='#000';fm.lineWidth=3;fm.font='bold 13px Arial';fm.textAlign='center';
 const label=(s,x,z)=>{fm.strokeText(s,PX(x),PZ(z));fm.fillText(s,PX(x),PZ(z))};
 label('DOWNTOWN',0,-380);for(const o of G.outposts)label(o.name,o.x,o.z-40);
 fm.fillStyle='#e1a45a';for(const c of G.vehicles)if(c.ai)fm.fillRect(PX(c.g.position.x)-1,PZ(c.g.position.z)-1,2,2);
 if(mission){fm.fillStyle='#ffd24a';fm.beginPath();fm.arc(PX(mission.x),PZ(mission.z),5,0,7);fm.fill();fm.stroke()}
 fm.save();fm.translate(PX(t.x),PZ(t.z));fm.rotate(Math.PI-(v?v.a:G.pl.h));fm.fillStyle='#66f4ce';fm.strokeStyle='#000';fm.lineWidth=1.5;fm.beginPath();fm.moveTo(0,-8);fm.lineTo(6,7);fm.lineTo(0,3);fm.lineTo(-6,7);fm.closePath();fm.fill();fm.stroke();fm.restore();
}
function locName(p){
 if(Math.abs(p.x)<345&&Math.abs(p.z)<345)return 'Downtown';
 for(const o of G.outposts)if(Math.hypot(p.x-o.x,p.z-o.z)<140)return o.name;
 return G.BIOME_NAMES[G.biomeAt(p.x,p.z)];
}

// ---------- HUD
function updateHud(){
 const v=G.activeVehicle,p=G.player.position,spd=v?Math.round(Math.abs(v.speed)*3.6):0,Pl=G.pl;
 let o='EXPLORE<br><small>Gaadi dhundo aur F dabao</small>';
 if(mission){const d=Math.round(Math.hypot(mission.x-p.x,mission.z-p.z)),t=Math.max(0,Math.ceil(mission.time));o='DELIVERY • '+d+' m<br><small>Peele marker tak pahucho • '+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+(mission.time<0?' (late)':'')+'</small>'}
 const vs=v?'ENGINE '+(v.engine?'ON':'OFF')+' • LIGHTS '+(v.lit?'ON':'OFF'):'';
 const w=G.WP[G.weapon],a=G.ammo[G.weapon];
 const wt=v?'':w.mag?w.n+'  '+a.cur+' / '+a.res+'  ('+Math.ceil(a.res/w.mag)+' mags)'+(Pl.rel>0?'  RELOADING...':''):w.n;
 $('#hp').style.width=G.hp+'%';$('#hptxt').textContent=Math.ceil(G.hp);
 $('#hp').style.background=G.hp<30?'linear-gradient(90deg,#c0272d,#ef6a6a)':'';
 $('#flash').style.opacity=G.flash;$('#wasted').classList.toggle('off',!G.dead);
 const scoped=!v&&G.aiming&&w.scope&&!G.dead;
 $('#cross').style.display=(!v&&G.WP[G.weapon].mag&&!scoped&&!G.dead)?'block':'none';
 $('#scope').style.display=scoped?'block':'none';
 const loc=locName(p),h=spd+'|'+(v?v.type:'')+'|'+o+'|'+G.money+'|'+vs+'|'+wt+'|'+loc;if(h===lastHud)return;lastHud=h;
 $('#speed').textContent=spd;$('#vname').textContent=v?v.type.toUpperCase():'ON FOOT';$('#vstat').textContent=vs;
 $('#obj').innerHTML=o;$('#money').textContent='$'+G.money;$('#wpn').textContent=wt;$('#loc').textContent=loc;
}

// ---------- loop
let last=performance.now();
function loop(now){
 requestAnimationFrame(loop);const dt=Math.min((now-last)/1000,.05);last=now;
 if(!G.paused){
  const so=updateSky(dt);G.update(dt);
  if(G.started){
   updateCamera(dt,so);updateMission(dt);updateHud();updateAudio();drawMap(dt);
   if(!$('#fullmap').classList.contains('off'))drawFull();
  }else{sun.position.set(so.x,so.y,so.z);sun.target.position.set(0,0,0);camera.position.set(Math.cos(now/9000)*90,36,Math.sin(now/9000)*90);camera.lookAt(0,6,0)}
  marker.rotation.y+=dt;
 }
 renderer.render(scene,camera);
}
requestAnimationFrame(loop);
})();
