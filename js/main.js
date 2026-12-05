// Game loop, camera, input, HUD, minimap, day/night, missions, audio, menu
(function(){
const {scene,camera,renderer,sun,hemi,clamp,keys}=G,$=s=>document.querySelector(s),V3=THREE.Vector3;
const skyDay=new THREE.Color(0x8fc6e8),skyNight=new THREE.Color(0x0b1226),sky=new THREE.Color();
let tod=.3,timeMode=0,locked=false,drag=false,idle=0,mapOn=true,mission=null,lastHud='';
try{G.money=+localStorage.getItem('sl3d_money')||0}catch(e){}
const toastEl=$('#toast');let tt;
G.toast=t=>{toastEl.textContent=t;toastEl.style.opacity=1;clearTimeout(tt);tt=setTimeout(()=>toastEl.style.opacity=0,2200)};

// ---------- menu / pause
const menu=$('#menu'),canvas=renderer.domElement;
const lock=()=>{if(innerWidth>700)try{canvas.requestPointerLock()}catch(e){}};
$('#play').onclick=()=>{
 menu.classList.add('off');$('#hud').hidden=false;G.paused=false;lock();initAudio();
 if(!G.started){G.started=true;newMission();G.toast('Shehar taiyaar hai! F: gaadi • Mission follow karo')}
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
 if(k==='f'||k==='e')G.toggleVehicle();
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
canvas.addEventListener('mousedown',()=>{drag=true;if(G.started&&!G.paused&&!locked)lock()});
addEventListener('mouseup',()=>drag=false);

// ---------- audio (simple engine hum)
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
 audio.osc.frequency.value=48+(v?Math.abs(v.speed)*4.2:0);
 audio.gain.gain.value=audio.on&&v&&!G.paused?.035:0;
}

// ---------- day / night
function updateSky(dt){
 tod=timeMode===0?(tod+dt/240)%1:timeMode===1?.3:.8;
 const a=tod*Math.PI*2,s=Math.sin(a),k=clamp(s*2.2+.35,0,1);
 sky.copy(skyNight).lerp(skyDay,k);scene.background.copy(sky);scene.fog.color.copy(sky);
 hemi.intensity=.25+.7*k;sun.intensity=.12+.88*k;G.setNight(1-k);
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
 const hx=t.x,hy=t.y+(v?1.3:1.5),hz=t.z;let dist=v?9.5+Math.abs(v.speed)*.06:6.2;
 for(let i=0;i<10;i++){if(!G.hit(hx-Math.sin(cy)*Math.cos(p)*dist,hz-Math.cos(cy)*Math.cos(p)*dist,.6,true))break;dist*=.82}
 const want=new V3(hx-Math.sin(cy)*Math.cos(p)*dist,Math.max(.7,hy+Math.sin(p)*dist),hz-Math.cos(cy)*Math.cos(p)*dist);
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
 if(!mission)return;const p=G.player.position,r=G.activeVehicle?7:4;mission.time-=dt;
 if(Math.hypot(p.x-mission.x,p.z-mission.z)<r){
  const late=mission.time<0,pay=Math.round((120+Math.hypot(mission.x,mission.z)*.3)*(late?1:1.6));
  G.money+=pay;try{localStorage.setItem('sl3d_money',G.money)}catch(e){}
  G.toast((late?'Delivery late — ':'On time! ')+'+$'+pay);newMission();
 }
}

// ---------- minimap
const mapC=$('#map'),mc=mapC.getContext('2d'),W=mapC.width,R=W/2,K=1.0,st=document.createElement('canvas');st.width=st.height=800;
(function(){
 const c=st.getContext('2d');c.translate(400,400);c.fillStyle='#34503f';c.fillRect(-400,-400,800,800);
 c.fillStyle='#237da0';c.fillRect(372,-400,40,800);
 c.beginPath();c.ellipse(G.lake.x,G.lake.z,G.lake.rx,G.lake.rz,0,0,7);c.fill();
 c.fillStyle='#5b656d';for(let k=-8;k<=8;k++){c.fillRect(k*40-6,-330,12,660);c.fillRect(-330,k*40-6,660,12)}
 c.fillStyle='#9aa1a5';for(const b of G.buildings)c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
})();
function drawMap(){
 const cam=G.camYaw,t=G.activeVehicle?G.activeVehicle.g.position:G.player.position;
 mc.clearRect(0,0,W,W);mc.save();mc.translate(R,R);mc.rotate(cam-Math.PI);mc.scale(K,K);mc.translate(-t.x,-t.z);
 mc.drawImage(st,-400,-400);
 mc.fillStyle='#e1a45a';for(const v of G.vehicles)mc.fillRect(v.g.position.x-2,v.g.position.z-2,4,4);
 mc.restore();
 if(mission){ // mission blip, clamped to the edge
  let dx=mission.x-t.x,dz=mission.z-t.z;const th=cam-Math.PI,c=Math.cos(th),s=Math.sin(th);
  let x=(dx*c-dz*s)*K,y=(dx*s+dz*c)*K;const l=Math.hypot(x,y),m=R-9;if(l>m){x*=m/l;y*=m/l}
  mc.fillStyle='#ffd24a';mc.beginPath();mc.arc(R+x,R+y,5,0,7);mc.fill();
 }
 const h=G.activeVehicle?G.activeVehicle.a:G.pl.h;
 mc.save();mc.translate(R,R);mc.rotate(cam-h);mc.fillStyle='#66f4ce';mc.beginPath();mc.moveTo(0,-8);mc.lineTo(6,6);mc.lineTo(0,3);mc.lineTo(-6,6);mc.fill();mc.restore();
}

// ---------- HUD
function updateHud(){
 const v=G.activeVehicle,p=G.player.position;
 const spd=v?Math.round(Math.abs(v.speed)*3.6):0;
 let o='EXPLORE<br><small>Gaadi dhundo aur F dabao</small>';
 if(mission){const d=Math.round(Math.hypot(mission.x-p.x,mission.z-p.z)),t=Math.max(0,Math.ceil(mission.time));o='DELIVERY • '+d+' m<br><small>Peele marker tak pahucho • '+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+(mission.time<0?' (late)':'')+'</small>'}
 const h=spd+'|'+(v?v.type:'')+'|'+o+'|'+G.money;if(h===lastHud)return;lastHud=h;
 $('#speed').textContent=spd;$('#vname').textContent=v?v.type.toUpperCase():'ON FOOT';$('#obj').innerHTML=o;$('#money').textContent='$'+G.money;
}

// ---------- loop
let last=performance.now(),mapT=0;
function loop(now){
 requestAnimationFrame(loop);const dt=Math.min((now-last)/1000,.05);last=now;
 if(!G.paused){
  G.update(dt);const so=updateSky(dt);
  if(G.started){updateCamera(dt,so);updateMission(dt);updateHud();updateAudio();if(mapOn)drawMap()}
  else{sun.position.set(so.x,so.y,so.z);sun.target.position.set(0,0,0);camera.position.set(Math.cos(now/9000)*80,32,Math.sin(now/9000)*80);camera.lookAt(0,6,0)}
  marker.rotation.y+=dt;
 }
 renderer.render(scene,camera);
}
requestAnimationFrame(loop);
})();
