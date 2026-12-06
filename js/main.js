// Game loop, camera (+aim zoom), input, weapons HUD, map artwork minimap + full map, day/night, missions, procedural gun sounds, menu
(function(){
const {scene,camera,renderer,sun,hemi,clamp,keys}=G,$=s=>document.querySelector(s),V3=THREE.Vector3,W=G.WORLD;
const skyDay=new THREE.Color(0x8fc6e8),skyNight=new THREE.Color(0x0b1226),sky=new THREE.Color();
let sh=0,tod=.3,timeMode=0,locked=false,drag=false,idle=0,mission=null,lastHud='',mapK=1,nightFlag=null,fov=65;
try{G.money=+localStorage.getItem('sl3d_money')||0}catch(e){}
G.addMoney=n=>{G.money+=n;try{localStorage.setItem('sl3d_money',G.money)}catch(e){}};
const toastEl=$('#toast');let tt;
G.toast=t=>{toastEl.textContent=t;toastEl.style.opacity=1;clearTimeout(tt);tt=setTimeout(()=>toastEl.style.opacity=0,2200)};

// ---------- settings (saved in localStorage)
const DEF={quality:'high',shadows:true,view:'far',fov:65,sens:1,vol:.8,sound:true,time:0,peds:'normal',fps:false};
const S=G.S=Object.assign({},DEF);try{Object.assign(S,JSON.parse(localStorage.getItem('sl3d_settings')||'{}'))}catch(e){}
const saveS=()=>{try{localStorage.setItem('sl3d_settings',JSON.stringify(S))}catch(e){}};
function applySettings(){
 renderer.setPixelRatio(S.quality==='low'?1:Math.min(devicePixelRatio,S.quality==='medium'?1.5:2));renderer.setSize(innerWidth,innerHeight);
 sun.castShadow=!!S.shadows&&S.quality!=='low';
 const ms={low:512,medium:1024,high:2048}[S.quality];
 if(sun.shadow.mapSize.x!==ms){sun.shadow.mapSize.set(ms,ms);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
 const V={short:[90,450,300,150],medium:[130,900,420,200],far:[150,1500,560,260]}[S.view];
 scene.fog.near=V[0];scene.fog.far=V[1];G.cullCar=V[2];G.cullPed=V[3];
 timeMode=+S.time;audio.on=!!S.sound;G.pedScale={low:.4,normal:.7,high:1}[S.peds];fov=S.fov;
 $('#fpsBox').style.display=S.fps?'block':'none';
}
// ---------- menu / pause
const menu=$('#menu'),canvas=renderer.domElement;
const lock=()=>{if(innerWidth>700)try{canvas.requestPointerLock()}catch(e){}};
function showPane(n){
 for(const k of ['home','help','settings'])$('#pane'+k[0].toUpperCase()+k.slice(1)).classList.toggle('off',k!==n);
 $('#btnSettings').classList.toggle('act',n==='settings');$('#btnHelp').classList.toggle('act',n==='help');
}
$('#btnSettings').onclick=()=>showPane($('#paneSettings').classList.contains('off')?'settings':'home');
$('#btnHelp').onclick=()=>showPane($('#paneHelp').classList.contains('off')?'help':'home');
$('#play').onclick=()=>{
 menu.classList.add('off');$('#hud').hidden=false;G.paused=false;lock();initAudio();
 if(!G.started){G.started=true;newMission();G.toast('Welcome! F: enter vehicle • V: engine • 1-6: weapons • R: reload')}
};
function pause(){if(!G.started||G.paused)return;G.paused=true;G.mouseDown=false;G.aiming=false;$('#play').textContent='RESUME';$('#homeTitle').textContent='Game paused';showPane('home');menu.classList.remove('off')}
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===canvas;if(!locked&&G.started&&!G.mapOpen)pause()});
const fmEl=$('#fullmap');
function openMap(){G.mapOpen=true;G.paused=true;G.mouseDown=false;G.aiming=false;fmEl.classList.remove('off');if(document.pointerLockElement)document.exitPointerLock()}
function closeMap(){G.mapOpen=false;fmEl.classList.add('off');G.paused=false;lock()}
function initMenu(){
 const label=()=>{$('#vFov').textContent=S.fov+'\u00b0';$('#vSens').textContent=Number(S.sens).toFixed(1)+'x';$('#vVol').textContent=Math.round(S.vol*100)+'%'};
 const bind=(id,key,conv,ev)=>{
  const el=$(id);if(el.type==='checkbox')el.checked=!!S[key];else el.value=S[key];
  el.addEventListener(ev||'change',()=>{S[key]=el.type==='checkbox'?el.checked:(conv?conv(el.value):el.value);saveS();applySettings();label()});
 };
 bind('#sQuality','quality');bind('#sShadows','shadows');bind('#sView','view');bind('#sFov','fov',Number,'input');bind('#sSens','sens',Number,'input');
 bind('#sVol','vol',Number,'input');bind('#sSound','sound');bind('#sTime','time');bind('#sPeds','peds');bind('#sFps','fps');
 $('#sReset').onclick=()=>{Object.assign(S,DEF);saveS();for(const [id,key] of [['#sQuality','quality'],['#sShadows','shadows'],['#sView','view'],['#sFov','fov'],['#sSens','sens'],['#sVol','vol'],['#sSound','sound'],['#sTime','time'],['#sPeds','peds'],['#sFps','fps']]){const el=$(id);if(el.type==='checkbox')el.checked=!!S[key];else el.value=S[key]}applySettings();label()};
 label();applySettings();
}

// ---------- input
addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();keys[k]=true;
 if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();
 if(k==='escape'&&G.started&&G.paused&&!G.mapOpen&&!menu.classList.contains('off')){if($('#paneHome').classList.contains('off'))showPane('home');else $('#play').click();return}
 if(G.started&&!e.repeat&&menu.classList.contains('off')){
  if(k==='m'){G.mapOpen?closeMap():openMap();return}
  if(k==='escape'&&G.mapOpen){closeMap();return}
 }
 if(!G.started||G.paused||e.repeat)return;
 if(k==='f'||k==='e')G.toggleVehicle();
 else if(k==='v')G.toggleEngine();
 else if(k==='l')G.toggleLights();
 else if(k==='q')G.cycleWeapon();
 else if(k==='r')G.reload();
 else if(k>='1'&&k<='6')G.selectWeapon(+k-1);
 else if(k==='c'){if(G.activeVehicle)G.toast('First-person is only available on foot');else{G.fp=!G.fp;G.player.visible=!G.fp;G.toast(G.fp?'First-person':'Third-person')}}
 else if(k==='n'){timeMode=(timeMode+1)%3;$('#sTime').value=timeMode;S.time=timeMode;saveS();G.toast(['Auto day/night','Day','Night'][timeMode])}
 else if(k==='t'){G.respawn();G.toast('Respawn')}
});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;G.mouseDown=false;G.aiming=false});
document.addEventListener('mousemove',e=>{
 if(!G.started||G.paused||!(locked||drag))return;
 const z=(G.aiming?fov/S.fov:1)*S.sens;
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
 if(x!==undefined){const t=G.pos();vol*=clamp(1-Math.hypot(x-t.x,z-t.z)/120,0,1)}
 vol*=S.vol;if(vol<=.02)return;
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
  case 'cash':tone(1200,1800,.08,'sine',.3);tone(1800,2500,.1,'sine',.25,.07);break;
  case 'empty':tone(900,700,.03,'square',.25);break;
 }
};
function updateAudio(){
 if(!audio.ctx)return;const v=G.activeVehicle;
 if(G.engineEvt){
  const o=audio.ctx.createOscillator(),g=audio.ctx.createGain(),t=audio.ctx.currentTime;
  o.type='sawtooth';o.frequency.setValueAtTime(G.engineEvt>0?60:140,t);o.frequency.linearRampToValueAtTime(G.engineEvt>0?170:40,t+.5);
  g.gain.setValueAtTime(audio.on?.05*S.vol:0,t);g.gain.linearRampToValueAtTime(0,t+.6);o.connect(g);g.connect(audio.ctx.destination);o.start(t);o.stop(t+.65);G.engineEvt=0;
 }
 audio.osc.frequency.value=48+(v?Math.abs(v.speed)*4.2:0);
 audio.gain.gain.value=audio.on&&v&&v.engine&&!G.paused?.035*S.vol:0;
}

// ---------- day / night
function updateSky(dt){
 tod=timeMode===0?(tod+dt/240)%1:timeMode===1?.3:.8;
 const a=tod*Math.PI*2,s=Math.sin(a),k=clamp(s*2.2+.35,0,1);
 sky.copy(skyNight).lerp(skyDay,k);scene.background.copy(sky);scene.fog.color.copy(sky);
 hemi.intensity=.25+.7*k;sun.intensity=.12+.88*k;G.setNight(1-k);G.dark=1-k;
 G.pedLimit=Math.round(G.peds.length*(.3+.7*k)*(G.pedScale||.7));
 const nf=G.dark>.5;if(nf!==nightFlag){nightFlag=nf;G.refreshLights()}
 return new V3(Math.cos(a)*150,Math.max(s,.18)*150,60);
}

// ---------- camera (with aim zoom)
function updateCamera(dt,sunOff){
 const v=G.activeVehicle,t=G.pos(),w=G.WP[G.weapon];
 sun.target.position.copy(t);sun.position.copy(t).add(sunOff);
 const tf=G.aiming&&!v&&!G.dead?w.zoom:S.fov;fov+=(tf-fov)*Math.min(1,dt*10);
 if(Math.abs(camera.fov-fov)>.05){camera.fov=fov;camera.updateProjectionMatrix()}
 if(v){idle+=dt;if(idle>1.3)G.camYaw=G.lerpAng(G.camYaw,v.speed<-1?v.a+Math.PI:v.a,Math.min(1,dt*2.2))}
 const cy=G.camYaw,p=G.camPitch;
 if(G.fp&&!v){
  const pit=-(p-.3),hy=t.y+1.65;camera.position.set(t.x,hy,t.z);
  camera.lookAt(t.x+Math.sin(cy)*Math.cos(pit),hy+Math.sin(pit),t.z+Math.cos(cy)*Math.cos(pit));return;
 }
 const aimCam=!v&&G.aiming&&w.mag&&!w.scope&&!G.dead;sh+=((aimCam?1:0)-sh)*Math.min(1,dt*9);
 const big=v&&v.len>7,hx=t.x-Math.cos(cy)*1.05*sh,hy=t.y+(v?(big?2.2:1.3):1.5)+.12*sh,hz=t.z+Math.sin(cy)*1.05*sh;
 let dist=(v?(big?15:9.5)+Math.abs(v.speed)*.06:6.2)*(1-.3*sh)*(G.aiming&&!v&&w.scope?.75:1);
 for(let i=0;i<10;i++){if(!G.hit(hx-Math.sin(cy)*Math.cos(p)*dist,hz-Math.cos(cy)*Math.cos(p)*dist,.6,true))break;dist*=.82}
 const cx=hx-Math.sin(cy)*Math.cos(p)*dist,cz=hz-Math.cos(cy)*Math.cos(p)*dist;
 const want=new V3(cx,Math.max(G.terrainY(cx,cz)+.7,hy+Math.sin(p)*dist),cz);
 camera.position.lerp(want,1-Math.pow(.0005,dt));camera.lookAt(hx,hy,hz);
}

// ---------- missions (delivery points in the city)
const marker=new THREE.Mesh(new THREE.CylinderGeometry(3,3,70,24,1,true),new THREE.MeshBasicMaterial({color:0xffd24a,transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide}));
marker.position.y=35;scene.add(marker);
function newMission(){
 const p=G.pos();let x,z,d,n=0;
 do{x=Math.round(G.rnd(-7,7))*40;z=Math.round(G.rnd(-7,7))*40;d=Math.hypot(x-p.x,z-p.z)}while(d<140&&++n<40);
 mission={x,z,time:d/9+25};marker.position.set(x,0,z);marker.position.y=35;
}
function updateMission(dt){
 if(!mission||G.dead)return;const p=G.pos(),r=G.activeVehicle?7:4;mission.time-=dt;
 if(Math.hypot(p.x-mission.x,p.z-mission.z)<r){
  const late=mission.time<0,pay=Math.round((120+Math.hypot(mission.x,mission.z)*.3)*(late?1:1.6));
  G.addMoney(pay);
  G.toast((late?'Delivery late — ':'On time! ')+'+$'+pay);newMission();
 }
}

// ---------- map waypoint + shortest road route (shown on the maps only)
let wp=null,route=null,routeT=0;
function edgeSeg(e,s0,s1){
 const a=Math.min(s0,s1),b=Math.max(s0,s1),out=[G.ptAt(e,1,a,0)];
 for(let i=1;i<e.cum.length-1;i++)if(e.cum[i]>a&&e.cum[i]<b)out.push({x:e.pts[i].x,z:e.pts[i].z});
 out.push(G.ptAt(e,1,b,0));if(s0>s1)out.reverse();return out.map(p=>[p.x,p.z]);
}
function computeRoute(){
 if(!wp){route=null;return}
 const t=G.pos(),A=G.snap(t.x,t.z),B=G.snap(wp.x,wp.z);
 if(!A||!B){route=null;return}
 const N=G.N,dist=new Float64Array(N.length).fill(1e18),prev=new Int32Array(N.length).fill(-1),prevE=new Array(N.length),done=new Uint8Array(N.length);
 const relax=(n,d,via,e)=>{if(d<dist[n]){dist[n]=d;prev[n]=via;prevE[n]=e}};
 relax(A.e.a,A.s,-2,null);relax(A.e.b,A.e.len-A.s,-2,null);
 for(;;){
  let u=-1,bd=1e18;for(let i=0;i<N.length;i++)if(!done[i]&&dist[i]<bd){bd=dist[i];u=i}
  if(u<0)break;done[u]=1;
  for(const x of N[u].e){const e=x.e,v=x.end===0?e.b:e.a;relax(v,dist[u]+e.len,u,e)}
 }
 let best=1e18,mode=null;
 if(A.e===B.e){best=Math.abs(A.s-B.s);mode='same'}
 const ca=dist[B.e.a]+B.s,cb=dist[B.e.b]+B.e.len-B.s;
 if(ca<best){best=ca;mode='a'}if(cb<best){best=cb;mode='b'}
 if(!mode||best>1e17){route=null;return}
 const pts=[[t.x,t.z]];
 if(mode==='same')pts.push(...edgeSeg(A.e,A.s,B.s));
 else{
  const chain=[];let n=mode==='a'?B.e.a:B.e.b;
  while(prev[n]>=0){chain.push({e:prevE[n],to:n});n=prev[n]}
  pts.push(...edgeSeg(A.e,A.s,n===A.e.a?0:A.e.len));
  for(let i=chain.length-1;i>=0;i--){const e=chain[i].e,fw=chain[i].to===e.b;pts.push(...edgeSeg(e,fw?0:e.len,fw?e.len:0))}
  pts.push(...edgeSeg(B.e,mode==='a'?0:B.e.len,B.s));
 }
 pts.push([wp.x,wp.z]);route=pts;
}
function setWaypoint(x,z){wp={x,z};routeT=0;computeRoute();G.toast('Waypoint set (shown on the map only)')}
function clearWaypoint(){if(wp){wp=null;route=null;G.toast('Waypoint removed')}}
function checkWp(){if(!wp)return;const t=G.pos();if(Math.hypot(t.x-wp.x,t.z-wp.z)<25){wp=null;route=null;G.toast('You reached the waypoint!')}}
$('#fmap').addEventListener('mousedown',e=>{
 e.preventDefault();
 if(e.button===2){clearWaypoint();return}
 const r=e.target.getBoundingClientRect(),px=(e.clientX-r.left)/r.width*W.imgW,py=(e.clientY-r.top)/r.height*W.imgH;
 setWaypoint((px-W.cx)*4,(py-W.cy)*4);
});
$('#clearWp').onclick=clearWaypoint;
function drawRoute(c,w){c.save();c.lineJoin='round';c.lineCap='round';c.strokeStyle='rgba(0,0,0,.55)';c.lineWidth=w+2;c.beginPath();route.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke();c.strokeStyle='#ff3df0';c.lineWidth=w;c.stroke();c.restore()}
function pin(c,x,y,r){c.save();c.translate(x,y);c.fillStyle='#ff3df0';c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-r,-r*1.2,-r,-r*2.4,0,-r*2.4);c.bezierCurveTo(r,-r*2.4,r,-r*1.2,0,0);c.fill();c.stroke();c.fillStyle='#fff';c.beginPath();c.arc(0,-r*1.5,r*.4,0,7);c.fill();c.restore()}
// ---------- maps: the supplied island artwork is the minimap + full map (roads/buildings drawn on top)
const img=new Image();img.src=G.MAP_IMG;
const IMG={x:-W.cx*4,z:-W.cy*4,w:W.imgW*4,h:W.imgH*4};
const mapC=$('#map'),mc=mapC.getContext('2d'),MW=mapC.width,MH=mapC.height;
function strokeEdge(c,e,mul){c.beginPath();e.pts.forEach((p,i)=>i?c.lineTo(p.x,p.z):c.moveTo(p.x,p.z))}
function drawMap(dt){
 const cam=G.camYaw,v=G.activeVehicle,t=G.pos();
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
 if(route)drawRoute(mc,5/K);
 mc.fillStyle='#e1a45a';for(const c of G.vehicles){const q=c.g.position;if(Math.abs(q.x-t.x)<rad&&Math.abs(q.z-t.z)<rad)mc.fillRect(q.x-2.5,q.z-2.5,5,5)}
 mc.restore();
 if(wp){
  const th=cam-Math.PI,c=Math.cos(th),s2=Math.sin(th),dx=wp.x-t.x,dz=wp.z-t.z;
  let x=(dx*c-dz*s2)*K,y=(dx*s2+dz*c)*K;const f=Math.max(1,Math.abs(x)/(MW/2-10),Math.abs(y)/(MH/2-14));x/=f;y/=f;pin(mc,MW/2+x,MH/2+y+(f>1?0:0),6);
 }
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
 const v=G.activeVehicle,t=G.pos();
 fm.clearRect(0,0,736,705);if(img.complete)fm.drawImage(img,0,0,736,705);
 fm.lineJoin='round';
 for(const e of G.E){fm.strokeStyle=e.grid?'#59636c':'#f0e2ad';fm.lineWidth=e.grid?1.2:2;fm.beginPath();e.pts.forEach((p,i)=>i?fm.lineTo(PX(p.x),PZ(p.z)):fm.moveTo(PX(p.x),PZ(p.z)));fm.stroke()}
 if(route){fm.save();fm.scale(.25,.25);fm.translate(W.cx*4,W.cy*4);drawRoute(fm,10);fm.restore()}
 fm.fillStyle='#fff';fm.strokeStyle='#000';fm.lineWidth=3;fm.font='bold 13px Arial';fm.textAlign='center';
 const label=(s,x,z)=>{fm.strokeText(s,PX(x),PZ(z));fm.fillText(s,PX(x),PZ(z))};
 label('DOWNTOWN',0,-380);for(const o of G.outposts)label(o.name,o.x,o.z-40);
 fm.fillStyle='#e1a45a';for(const c of G.vehicles)if(c.ai)fm.fillRect(PX(c.g.position.x)-1,PZ(c.g.position.z)-1,2,2);
 if(mission){fm.fillStyle='#ffd24a';fm.beginPath();fm.arc(PX(mission.x),PZ(mission.z),5,0,7);fm.fill();fm.stroke()}
 if(wp)pin(fm,PX(wp.x),PZ(wp.z),8);
 fm.save();fm.translate(PX(t.x),PZ(t.z));fm.rotate(Math.PI-(v?v.a:G.pl.h));fm.fillStyle='#66f4ce';fm.strokeStyle='#000';fm.lineWidth=1.5;fm.beginPath();fm.moveTo(0,-8);fm.lineTo(6,7);fm.lineTo(0,3);fm.lineTo(-6,7);fm.closePath();fm.fill();fm.stroke();fm.restore();
}
function locName(p){
 if(Math.abs(p.x)<345&&Math.abs(p.z)<345)return 'Downtown';
 for(const o of G.outposts)if(Math.hypot(p.x-o.x,p.z-o.z)<140)return o.name;
 return G.BIOME_NAMES[G.biomeAt(p.x,p.z)];
}

// ---------- HUD
function updateHud(){
 const v=G.activeVehicle,p=G.pos(),spd=v?Math.round(Math.abs(v.speed)*3.6):0,Pl=G.pl;
 let o='EXPLORE<br><small>Find a vehicle and press F</small>';
 if(mission){const d=Math.round(Math.hypot(mission.x-p.x,mission.z-p.z)),t=Math.max(0,Math.ceil(mission.time));o='DELIVERY • '+d+' m<br><small>Reach the yellow marker • '+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+(mission.time<0?' (late)':'')+'</small>'}
 const vs=v?'ENGINE '+(v.engine?'ON':'OFF')+' • LIGHTS '+['OFF','LOW','HIGH'][v.lit]:'';
 const w=G.WP[G.weapon],a=G.ammo[G.weapon];
 const wt=v?'':w.mag?w.n+'  '+a.cur+' / '+a.res+'  ('+Math.ceil(a.res/w.mag)+' mags)'+(Pl.rel>0?'  RELOADING...':''):w.n;
 $('#hp').style.width=G.hp+'%';$('#hptxt').textContent=Math.ceil(G.hp);
 $('#hp').style.background=G.hp<30?'linear-gradient(90deg,#c0272d,#ef6a6a)':'';
 $('#flash').style.opacity=G.flash;$('#wasted').classList.toggle('off',!G.dead);
 const scoped=!v&&G.aiming&&w.scope&&!G.dead;
 $('#cross').style.display=(!v&&w.mag&&(G.aiming||G.fp)&&!scoped&&!G.dead)?'block':'none';
 $('#scope').style.display=scoped?'block':'none';
 const loc=locName(p),h=spd+'|'+(v?v.type:'')+'|'+o+'|'+G.money+'|'+vs+'|'+wt+'|'+loc;if(h===lastHud)return;lastHud=h;
 $('#speed').textContent=spd;$('#vname').textContent=v?v.type.toUpperCase():'ON FOOT';$('#vstat').textContent=vs;
 $('#obj').innerHTML=o;$('#money').textContent='$'+G.money;$('#wpn').textContent=wt;$('#loc').textContent=loc;
}

// ---------- loop
let last=performance.now(),fpsT=0,fpsN=0;
function loop(now){
 requestAnimationFrame(loop);const dt=Math.min((now-last)/1000,.05);last=now;
 fpsN++;fpsT+=dt;if(fpsT>=.5){if(S.fps)$('#fpsBox').textContent=Math.round(fpsN/fpsT)+' FPS';fpsT=0;fpsN=0}
 if(!G.paused){
  const so=updateSky(dt);G.update(dt);
  if(G.started){
   updateCamera(dt,so);updateMission(dt);updateHud();updateAudio();drawMap(dt);
  }else{sun.position.set(so.x,so.y,so.z);sun.target.position.set(0,0,0);camera.position.set(Math.cos(now/9000)*90,36,Math.sin(now/9000)*90);camera.lookAt(0,6,0)}
  marker.rotation.y+=dt;
 }
 if(wp){routeT-=dt;if(routeT<=0){routeT=.7;computeRoute();checkWp()}}
 if(G.mapOpen)drawFull();
 renderer.render(scene,camera);
}
initMenu();
requestAnimationFrame(loop);
G._wp=setWaypoint;G._route=()=>route;G._recompute=computeRoute;
})();
