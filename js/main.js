// Game loop, camera, input, HUD, minimap + full map, day/night, missions, audio, menu
(function(){
const {scene,camera,renderer,sun,hemi,clamp,keys}=G,$=s=>document.querySelector(s),V3=THREE.Vector3;
const skyDay=new THREE.Color(0x8fc6e8),skyNight=new THREE.Color(0x0b1226),sky=new THREE.Color();
let tod=.3,timeMode=0,locked=false,drag=false,idle=0,mission=null,lastHud='',mapK=1.1,nightFlag=null;
try{G.money=+localStorage.getItem('sl3d_money')||0}catch(e){}
const toastEl=$('#toast');let tt;
G.toast=t=>{toastEl.textContent=t;toastEl.style.opacity=1;clearTimeout(tt);tt=setTimeout(()=>toastEl.style.opacity=0,2200)};

// ---------- menu / pause
const menu=$('#menu'),canvas=renderer.domElement;
const lock=()=>{if(innerWidth>700)try{canvas.requestPointerLock()}catch(e){}};
$('#play').onclick=()=>{
 menu.classList.add('off');$('#hud').hidden=false;G.paused=false;lock();initAudio();
 if(!G.started){G.started=true;newMission();G.toast('Shehar taiyaar hai! F: gaadi • V: engine • Q: weapon')}
};
function pause(){if(!G.started||G.paused)return;G.paused=true;$('#play').textContent='RESUME';$('#menuText').textContent='Game paused. Resume dabao.';menu.classList.remove('off')}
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
 else if(k==='c'){if(G.activeVehicle)G.toast('First-person sirf paidal chalte waqt');else{G.fp=!G.fp;G.player.visible=!G.fp;G.toast(G.fp?'First-person':'Third-person')}}
 else if(k==='n'){timeMode=(timeMode+1)%3;$('#optT').value=timeMode;G.toast(['Auto day/night','Day','Night'][timeMode])}
 else if(k==='r'){G.respawn();G.toast('Respawn')}
});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
document.addEventListener('mousemove',e=>{
 if(!G.started||G.paused||!(locked||drag))return;
 G.camYaw-=e.movementX*.0025;G.camPitch=clamp(G.camPitch+e.movementY*.002,-.1,1.1);idle=0;
});
canvas.addEventListener('mousedown',()=>{
 drag=true;
 if(G.started&&!G.paused){if(locked)G.attack();else lock()}
});
addEventListener('mouseup',()=>drag=false);

// ---------- audio (engine hum + start chirp)
const audio={on:true};
function initAudio(){
 if(audio.ctx)return;
 try{
  const c=audio.ctx=new (window.AudioContext||window.webkitAudioContext)(),o=audio.osc=c.createOscillator(),f=c.createBiquadFilter(),g=audio.gain=c.createGain();
  o.type='sawtooth';f.type='lowpass';f.frequency.value=380;g.gain.value=0;o.connect(f);f.connect(g);g.connect(c.destination);o.start();
 }catch(e){}
}
function updateAudio(){
 if(!audio.ctx)return;const v=G.activeVehicle;
 if(G.engineEvt){ // short rev on start/stop
  const o=audio.ctx.createOscillator(),g=audio.ctx.createGain(),t=audio.ctx.currentTime;
  o.type='sawtooth';o.frequency.setValueAtTime(G.engineEvt>0?60:140,t);o.frequency.linearRampToValueAtTime(G.engineEvt>0?170:40,t+.5);
  g.gain.setValueAtTime(audio.on?.05:0,t);g.gain.linearRampToValueAtTime(0,t+.6);o.connect(g);g.connect(audio.ctx.destination);o.start(t);o.stop(t+.65);G.engineEvt=0;
 }
 audio.osc.frequency.value=48+(v?Math.abs(v.speed)*4.2:0);
 audio.gain.gain.value=audio.on&&v&&v.engine&&!G.paused?.035:0;
}

// ---------- day / night (night: street/car lights on, fewer pedestrians)
function updateSky(dt){
 tod=timeMode===0?(tod+dt/240)%1:timeMode===1?.3:.8;
 const a=tod*Math.PI*2,s=Math.sin(a),k=clamp(s*2.2+.35,0,1);
 sky.copy(skyNight).lerp(skyDay,k);scene.background.copy(sky);scene.fog.color.copy(sky);
 hemi.intensity=.25+.7*k;sun.intensity=.12+.88*k;G.setNight(1-k);G.dark=1-k;
 G.pedLimit=Math.round(G.peds.length*(.3+.7*k));
 const nf=G.dark>.5;if(nf!==nightFlag){nightFlag=nf;G.refreshLights()}
 return new V3(Math.cos(a)*150,Math.max(s,.18)*150,60);
}

// ---------- camera
function updateCamera(dt,sunOff){
 const v=G.activeVehicle,t=v?v.g.position:G.player.position;
 sun.target.position.copy(t);sun.position.copy(t).add(sunOff);
 if(v){idle+=dt;if(idle>1.3)G.camYaw=G.lerpAng(G.camYaw,v.speed<-1?v.a+Math.PI:v.a,Math.min(1,dt*2.2))}
 const cy=G.camYaw,p=G.camPitch;
 if(G.fp&&!v){
  const pit=-(p-.3),hy=t.y+1.65;camera.position.set(t.x,hy,t.z);
  camera.lookAt(t.x+Math.sin(cy)*Math.cos(pit),hy+Math.sin(pit),t.z+Math.cos(cy)*Math.cos(pit));return;
 }
 const big=v&&v.len>7,hx=t.x,hy=t.y+(v?(big?2.2:1.3):1.5),hz=t.z;let dist=v?(big?15:9.5)+Math.abs(v.speed)*.06:6.2;
 for(let i=0;i<10;i++){if(!G.hit(hx-Math.sin(cy)*Math.cos(p)*dist,hz-Math.cos(cy)*Math.cos(p)*dist,.6,true))break;dist*=.82}
 const want=new V3(hx-Math.sin(cy)*Math.cos(p)*dist,Math.max(t.y+.7,hy+Math.sin(p)*dist),hz-Math.cos(cy)*Math.cos(p)*dist);
 camera.position.lerp(want,1-Math.pow(.0005,dt));camera.lookAt(hx,hy,hz);
}

// ---------- missions
const marker=new THREE.Mesh(new THREE.CylinderGeometry(3,3,70,24,1,true),new THREE.MeshBasicMaterial({color:0xffd24a,transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide}));
marker.position.y=35;scene.add(marker);
function newMission(){
 const p=G.player.position;let x,z,d,n=0;
 do{x=Math.round(G.rnd(-7,7))*40;z=Math.round(G.rnd(-7,7))*40;d=Math.hypot(x-p.x,z-p.z)}while(d<140&&++n<40);
 mission={x,z,time:d/9+25};marker.position.x=x;marker.position.z=z;
}
function updateMission(dt){
 if(!mission||G.dead)return;const p=G.player.position,r=G.activeVehicle?7:4;mission.time-=dt;
 if(Math.hypot(p.x-mission.x,p.z-mission.z)<r){
  const late=mission.time<0,pay=Math.round((120+Math.hypot(mission.x,mission.z)*.3)*(late?1:1.6));
  G.money+=pay;try{localStorage.setItem('sl3d_money',G.money)}catch(e){}
  G.toast((late?'Delivery late — ':'On time! ')+'+$'+pay);newMission();
 }
}

// ---------- maps: static world image (roads, river, lakes, buildings) used by minimap + full map
const st=document.createElement('canvas');st.width=st.height=1600;
(function(){
 const c=st.getContext('2d');c.translate(800,800);c.fillStyle='#34503f';c.fillRect(-800,-800,1600,1600);
 c.fillStyle='#22799b';c.fillRect(700,-800,100,1600);
 for(const l of G.lakes){c.beginPath();c.ellipse(l.x,l.z,l.rx,l.rz,0,0,7);c.fill()}
 c.strokeStyle='#22799b';c.lineWidth=2*G.RW;c.beginPath();
 for(let x=-760;x<=780;x+=20){const z=G.riverZ(x);x===-760?c.moveTo(x,z):c.lineTo(x,z)}c.stroke();
 c.lineJoin='round';
 for(const e of G.E){
  c.strokeStyle=e.bridge?'#aab3b9':e.grid?'#58626b':'#76808a';c.lineWidth=e.half*2+(e.grid?0:2);
  c.beginPath();e.pts.forEach((p,i)=>i?c.lineTo(p.x,p.z):c.moveTo(p.x,p.z));c.stroke();
 }
 c.fillStyle='#4f8a55';for(const p of G.parks)c.fillRect(p[0]-14,p[1]-14,28,28);
 c.fillStyle='#9aa1a5';for(const b of G.buildings)c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
})();
const mapC=$('#map'),mc=mapC.getContext('2d'),MW=mapC.width,MH=mapC.height;
function drawMap(dt){
 const cam=G.camYaw,v=G.activeVehicle,t=v?v.g.position:G.player.position;
 mapK+=((v?.7:1.1)-mapK)*Math.min(1,dt*3);
 const K=mapK,rad=Math.hypot(MW,MH)/2/K+4;
 mc.clearRect(0,0,MW,MH);mc.fillStyle='#34503f';mc.fillRect(0,0,MW,MH);
 mc.save();mc.translate(MW/2,MH/2);mc.rotate(cam-Math.PI);mc.scale(K,K);mc.translate(-t.x,-t.z);
 mc.drawImage(st,t.x+800-rad,t.z+800-rad,rad*2,rad*2,t.x-rad,t.z-rad,rad*2,rad*2);
 mc.fillStyle='#e1a45a';for(const c of G.vehicles){const q=c.g.position;if(Math.abs(q.x-t.x)<rad&&Math.abs(q.z-t.z)<rad)mc.fillRect(q.x-2,q.z-2,4,4)}
 mc.restore();
 if(mission){
  const th=cam-Math.PI,c=Math.cos(th),s=Math.sin(th),dx=mission.x-t.x,dz=mission.z-t.z;
  let x=(dx*c-dz*s)*K,y=(dx*s+dz*c)*K;const f=Math.max(1,Math.abs(x)/(MW/2-9),Math.abs(y)/(MH/2-9));x/=f;y/=f;
  mc.fillStyle='#ffd24a';mc.strokeStyle='#000';mc.beginPath();mc.arc(MW/2+x,MH/2+y,5,0,7);mc.fill();mc.stroke();
 }
 const h=v?v.a:G.pl.h;
 mc.save();mc.translate(MW/2,MH/2);mc.rotate(cam-h);mc.fillStyle='#66f4ce';mc.strokeStyle='#04281e';mc.beginPath();mc.moveTo(0,-8);mc.lineTo(6,7);mc.lineTo(0,3);mc.lineTo(-6,7);mc.closePath();mc.fill();mc.stroke();mc.restore();
}
const fm=$('#fmap').getContext('2d');
function drawFull(){
 const S=720/1600,v=G.activeVehicle,t=v?v.g.position:G.player.position;
 fm.clearRect(0,0,720,720);fm.drawImage(st,0,0,720,720);
 const X=x=>(x+800)*S;
 fm.fillStyle='#e1a45a';for(const c of G.vehicles)if(c.ai)fm.fillRect(X(c.g.position.x)-1.5,X(c.g.position.z)-1.5,3,3);
 fm.fillStyle='#fff';fm.font='bold 13px Arial';fm.textAlign='center';
 fm.fillText('CITY',X(0),X(-350));fm.fillText('OCEAN',X(750),X(0));fm.fillText('LAKE',X(-700),X(-430));fm.fillText('LAKE',X(-690),X(330));fm.fillText('RIVER',X(0),X(-470));fm.fillText('RING HIGHWAY',X(0),X(555));
 if(mission){fm.fillStyle='#ffd24a';fm.beginPath();fm.arc(X(mission.x),X(mission.z),6,0,7);fm.fill()}
 fm.save();fm.translate(X(t.x),X(t.z));fm.rotate(Math.PI-(v?v.a:G.pl.h));fm.fillStyle='#66f4ce';fm.strokeStyle='#000';fm.beginPath();fm.moveTo(0,-9);fm.lineTo(7,8);fm.lineTo(0,4);fm.lineTo(-7,8);fm.closePath();fm.fill();fm.stroke();fm.restore();
}

// ---------- HUD
function updateHud(){
 const v=G.activeVehicle,p=G.player.position,spd=v?Math.round(Math.abs(v.speed)*3.6):0;
 let o='EXPLORE<br><small>Gaadi dhundo aur F dabao</small>';
 if(mission){const d=Math.round(Math.hypot(mission.x-p.x,mission.z-p.z)),t=Math.max(0,Math.ceil(mission.time));o='DELIVERY • '+d+' m<br><small>Peele marker tak pahucho • '+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+(mission.time<0?' (late)':'')+'</small>'}
 const vs=v?'ENGINE '+(v.engine?'ON':'OFF')+' • LIGHTS '+(v.lit?'ON':'OFF'):'',w=v?'':(G.weapon?'PISTOL • click = fire':'FISTS • click = punch');
 $('#hp').style.width=G.hp+'%';$('#hptxt').textContent=Math.ceil(G.hp);
 $('#hp').style.background=G.hp<30?'linear-gradient(90deg,#c0272d,#ef6a6a)':'';
 $('#flash').style.opacity=G.flash;$('#wasted').classList.toggle('off',!G.dead);
 $('#cross').style.display=(!v&&G.weapon===1&&!G.dead)?'block':'none';
 const h=spd+'|'+(v?v.type:'')+'|'+o+'|'+G.money+'|'+vs+'|'+w;if(h===lastHud)return;lastHud=h;
 $('#speed').textContent=spd;$('#vname').textContent=v?v.type.toUpperCase():'ON FOOT';$('#vstat').textContent=vs;
 $('#obj').innerHTML=o;$('#money').textContent='$'+G.money;$('#wpn').textContent=w;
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
