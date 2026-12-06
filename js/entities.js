// Vehicles (rail-following AI, lights, engine), pedestrians (walk/flee/fight/down/dead, some armed), player (health, 6 weapons, reload, shells)
(function(){
const {rnd,clamp,pick,scene}=G,sfx=(n,v,x,z)=>G.sfx&&G.sfx(n,v,x,z);
const mats={},mat=(c,r=.5)=>mats[c+'_'+r]||(mats[c+'_'+r]=new THREE.MeshStandardMaterial({color:c,roughness:r}));
const boxG=new THREE.BoxGeometry(1,1,1),wheelG=new THREE.CylinderGeometry(.38,.38,.26,14).rotateZ(Math.PI/2);
const legG=new THREE.BoxGeometry(.2,.7,.22).translate(0,-.35,0),armG=new THREE.BoxGeometry(.16,.6,.18).translate(0,-.3,0);
const glass=mat(0x6fb2cc,.2),rubber=mat(0x15181b,.9);
const lampOn=new THREE.MeshBasicMaterial({color:0xfff6cf}),lampOff=mat(0xd8d2b0,.3),tailOn=new THREE.MeshBasicMaterial({color:0xff2020}),tailOff=mat(0x6a1010,.4);
const beamMat=new THREE.MeshBasicMaterial({map:G.u.glowTex,color:0xfff0c0,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
const beamG=new THREE.PlaneGeometry(6.5,14).rotateX(-Math.PI/2);
function bx(p,w,h,d,m,x,y,z){const o=new THREE.Mesh(boxG,m);o.scale.set(w,h,d);o.position.set(x,y,z);o.castShadow=true;p.add(o);return o}


// ---------- articulated human rig: thighs+shins (knees), upper arms+forearms (elbows), torso/head, walking bob
const HIP=.84,thighG=new THREE.BoxGeometry(.2,.4,.22).translate(0,-.2,0),shinG=G.mk.merge([G.mk.box(.18,.4,.2,0,-.2,0),G.mk.box(.2,.09,.32,0,-.4,.05)]);
const uArmG=new THREE.BoxGeometry(.16,.32,.18).translate(0,-.16,0),fArmG=new THREE.BoxGeometry(.14,.3,.16).translate(0,-.15,0),bodyCache={};
const bodyGeo=(shirt,head)=>{const k=shirt+'_'+head;return bodyCache[k]||(bodyCache[k]=G.mk.merge([G.mk.box(.6,.7,.34,0,.23,0),G.mk.sph(.23,0,.78,0)],[shirt,head]))};
const HSH=[0xe8a27a,0x5f8fca,0xd35c4c,0xe0d7b6,0x7e64ad,0x4c9c76,0xe1b84e],HSK=[0xe8bd98,0xb87952,0x8b5a3c,0xf0d0af],HPT=[0x242e3c,0x3b3b3b,0x4a5a7a],HELM=[0xf2f2f2,0x1a1a1a,0xc0272d,0x2a6fb5];
function human(shirt,pants,skin,helmet,noScene){
 const g=new THREE.Group();g.rotation.order='YXZ';const rig=new THREE.Group();g.add(rig);
 const body=new THREE.Mesh(bodyGeo(shirt,helmet||skin),G.vm.driver);body.position.y=HIP;body.castShadow=true;rig.add(body);
 const legs=[],shins=[],arms=[],forearms=[];
 for(const s of [-1,1]){
  const th=new THREE.Mesh(thighG,mat(pants,.8)),sh=new THREE.Mesh(shinG,mat(pants,.8));th.position.set(s*.16,HIP,0);sh.position.y=-.4;th.castShadow=sh.castShadow=true;th.add(sh);rig.add(th);legs.push(th);shins.push(sh);
  const ar=new THREE.Mesh(uArmG,mat(shirt,.8)),fa=new THREE.Mesh(fArmG,mat(shirt,.8));ar.position.set(s*.42,1.4,0);fa.position.y=-.32;ar.castShadow=fa.castShadow=true;ar.add(fa);rig.add(ar);arms.push(ar);forearms.push(fa);
 }
 if(!noScene)scene.add(g);
 return{g,rig,body,legs,shins,arms,forearms,ph:rnd(0,6)};
}
function pose(h,m,ph,fast){
 const A=m?(fast?1.0:.62):0,s=Math.sin(ph),c=Math.cos(ph);
 h.legs[0].rotation.set(s*A,0,0);h.legs[1].rotation.set(-s*A,0,0);
 h.shins[0].rotation.x=m?Math.max(0,c)*(fast?1.5:.65):0;h.shins[1].rotation.x=m?Math.max(0,-c)*(fast?1.5:.65):0;
 h.arms[0].rotation.set(-s*A*.9,0,0);h.arms[1].rotation.set(s*A*.9,0,0);
 const fb=m?(fast?-1.0:-.22):-.08;h.forearms[0].rotation.x=fb;h.forearms[1].rotation.x=fb;
 h.rig.position.y=m?Math.abs(c)*(fast?.07:.035):0;h.body.rotation.x=m?(fast?.2:.05):0;
}
function seatPose(h,lean){ // seated on a bike: knees forward, hands on the bars
 h.legs[0].rotation.set(-1.3,0,.12);h.legs[1].rotation.set(-1.3,0,-.12);h.shins[0].rotation.x=1.4;h.shins[1].rotation.x=1.4;
 h.arms[0].rotation.set(-1.15+lean*.3,0,.1);h.arms[1].rotation.set(-1.15+lean*.3,0,-.1);h.forearms[0].rotation.x=-.3;h.forearms[1].rotation.x=-.3;
 h.body.rotation.x=.22+Math.abs(lean)*.3;h.rig.position.y=0;
}
// ---------- vehicles (detailed models live in models.js)
const VM=G.vm,tailGlowMat=new THREE.MeshBasicMaterial({map:G.u.glowTex,color:0xff2020,transparent:true,opacity:.75,blending:THREE.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),tailGlowG=new THREE.PlaneGeometry(4.2,5).rotateX(-Math.PI/2);
const colors=[0xe44b42,0x2384c6,0xf0c643,0xeeeeee,0x2d343b,0x39a67b,0x9b62c5,0xef8547,0x17232a,0xb8c2cc,0x8a1f2d,0x1f5f8a,0xd9d9d9,0x6b7a3a,0xc0642b,0x2a2f4d,0xf2e6c9,0x00897b];
function makeCar(type,color){
 const m=G.buildVehicle(type,color),g=m.g;g.rotation.order='YXZ';
 const beam=new THREE.Mesh(beamG,beamMat);beam.position.set(0,.12,m.len/2+6.5);beam.visible=false;g.add(beam);
 const tglow=new THREE.Mesh(tailGlowG,tailGlowMat);tglow.position.set(0,.12,-m.len/2-2.6);tglow.visible=false;g.add(tglow);
 scene.add(g);
 const v={g,type,cat:m.cat,bike:m.bike,len:m.len,w:m.w,kind:'car',speed:0,a:0,pa:0,ai:false,engine:true,lit:0,brake:false,lampKey:-1,lamps:m.lamps,tails:m.tails,beam,tglow,driver:m.driver,max:m.max,cruise:rnd(m.cr[0],m.cr[1]),wait:0,pass:0,lane:0,care:Math.random()<.55,mode:'edge',e:null,dir:1,s:0,nx:null,tsp:99,hitCd:0,pitch:0,roll:0,lean:0};
 if(m.bike){const r=human(pick(HSH),pick(HPT),pick(HSK),pick(HELM),true);r.g.position.set(0,m.seat[0]-HIP+.06,m.seat[1]);seatPose(r,m.lean);g.add(r.g);v.driver=r.g;v.seatY=m.seat[0];v.seatZ=m.seat[1]}
 G.vehicles.push(v);return v;
}
const pickType=()=>{const r=Math.random(),C=G.CATS;return pick(r<.36?C.normal:r<.58?C.private:r<.72?C.travel:r<.8?C.super:C.bike)};
const pickParked=()=>{const r=Math.random(),C=G.CATS;return pick(r<.45?C.normal:r<.75?C.private:r<.88?C.super:C.bike)};
function applyLamps(v){ // headlights (off/low/high) + brake lights
 const key=v.lit*2+(v.brake?1:0);if(key===v.lampKey)return;v.lampKey=key;
 if(v.lamps)v.lamps.material=v.lit===2?VM.lampHigh:v.lit===1?VM.lampOn:VM.lampOff;
 if(v.tails)v.tails.material=v.brake?VM.tailBrake:(v.lit?VM.tailOn:VM.tailOff);
 v.beam.visible=v.lit>0;v.beam.scale.set(v.lit===2?1.25:1,1,v.lit===2?1.8:1);v.tglow.visible=v.brake;
}
G.refreshLights=()=>{for(const v of G.vehicles){v.lit=v.lo!==undefined?v.lo:(((v.ai||v===G.activeVehicle)&&G.dark>.5)?1:0);applyLamps(v)}};
const spots=[0,1].map(()=>{const s=new THREE.SpotLight(0xfff2cc,0,70,.55,.5,1);scene.add(s,s.target);return s});
function updSpots(v){
 spots.forEach((s,i)=>{
  if(!v||!v.lit){s.intensity=0;return}
  const sd=i?1:-1,c=Math.cos(v.a),sn=Math.sin(v.a),p=v.g.position,hi=v.lit===2;
  s.intensity=hi?2.8:1.5;s.distance=hi?115:70;s.position.set(p.x+sd*v.w*.3*c+sn*v.len/2,p.y+.8,p.z-sd*v.w*.3*sn+c*v.len/2);
  s.target.position.set(s.position.x+sn*18,p.y,s.position.z+c*18);
 });
}

// ---------- road-graph "rails": objects follow lane centrelines; junction turns use smooth Bezier connectors (no spinning)
const tin=(e,d)=>d>0?e.trimA:e.trimB,tout=(e,d)=>d>0?e.trimB:e.trimA;
const offOf=(o,e)=>o.kind==='car'?((o.lane<(e.lanes>2?2:1)?o.lane:0)+.5)*3:o.side*(e.half+.9);
function prep(o){
 o.nx=G.pickNext(o.e,o.dir);
 const t0=G.ptAt(o.e,o.dir,Math.max(0,o.e.len-tout(o.e,o.dir)),0),t3=G.ptAt(o.nx.e,o.nx.dir,tin(o.nx.e,o.nx.dir),0);
 const ang=Math.acos(clamp(t0.tx*t3.tx+t0.tz*t3.tz,-1,1));o.tsp=ang<.25?99:Math.max(4.5,10-ang*3.5);
}
function setPose(o,pt,dt,snap){
 const p=o.g.position,car=o.kind==='car',ty=pt.y+(car?.06:(o.e.grid?.15:0));
 p.x=pt.x;p.z=pt.z;p.y=(snap||car)?ty:p.y+(ty-p.y)*Math.min(1,dt*8);
 const ta=Math.atan2(pt.tx,pt.tz);o.a=snap?ta:G.lerpAng(o.a,ta,Math.min(1,dt*12));
}
function placeOn(o,e,dir,s,lane){
 o.e=e;o.dir=dir;o.s=s;o.lane=lane||0;o.mode='edge';prep(o);
 const pt=G.ptAt(e,dir,s,o.kind==='car'&&o.parked?4.5:offOf(o,e));setPose(o,pt,0,true);
}
function randPlace(o,minFar){
 for(let i=0;i<25;i++){
  const e=G.randEdge(o.kind==='ped'?'town':'all'),a=tin(e,1)+3,b=Math.max(a+1,e.len-tout(e,1)-3);
  placeOn(o,e,Math.random()<.5?1:-1,rnd(Math.min(a,b),b),0);
  if(!minFar||Math.hypot(o.g.position.x-pl.position.x,o.g.position.z-pl.position.z)>minFar)return;
 }
}
function follow(o,dt,sp){
 if(o.mode==='turn'){
  o.u+=sp*dt/o.Lc;
  if(o.u<1){
   const B=o.bz,u=o.u,m=1-u,x=m*m*m*B[0].x+3*m*m*u*B[1].x+3*m*u*u*B[2].x+u*u*u*B[3].x,z=m*m*m*B[0].z+3*m*m*u*B[1].z+3*m*u*u*B[2].z+u*u*u*B[3].z,
    dx=3*m*m*(B[1].x-B[0].x)+6*m*u*(B[2].x-B[1].x)+3*u*u*(B[3].x-B[2].x),dz=3*m*m*(B[1].z-B[0].z)+6*m*u*(B[2].z-B[1].z)+3*u*u*(B[3].z-B[2].z),l=Math.hypot(dx,dz)||1;
   setPose(o,{x,z,y:B[0].y+(B[3].y-B[0].y)*u,tx:dx/l,tz:dz/l},dt);return;
  }
  const over=(o.u-1)*o.Lc;o.mode='edge';o.e=o.nx.e;o.dir=o.nx.dir;o.s=tin(o.e,o.dir)+over;prep(o);
 }else o.s+=sp*dt;
 let e=o.e,lim=Math.max(tin(e,o.dir)+.5,e.len-tout(e,o.dir));
 if(o.s>=lim){
  const nx=o.nx,P0=G.ptAt(e,o.dir,lim,offOf(o,e)),P3=G.ptAt(nx.e,nx.dir,tin(nx.e,nx.dir),offOf(o,nx.e)),ch=Math.hypot(P3.x-P0.x,P3.z-P0.z);
  if(ch<1.2){ // continuous road (no real junction): just hop to the next edge
   const over=o.s-lim;o.e=nx.e;o.dir=nx.dir;o.s=tin(o.e,o.dir)+over;prep(o);e=o.e;
  }else{
   const k=ch*.4;
   o.bz=[P0,{x:P0.x+P0.tx*k,z:P0.z+P0.tz*k,y:P0.y},{x:P3.x-P3.tx*k,z:P3.z-P3.tz*k,y:P3.y},P3];o.Lc=Math.max(.5,ch*1.15);o.mode='turn';o.u=0;
   setPose(o,P0,dt);return;
  }
 }
 setPose(o,G.ptAt(e,o.dir,o.s,offOf(o,e)),dt);
}
function resume(o){ // re-attach a free-roaming pedestrian to the nearest town road
 const p=o.g.position,sn=G.snap(p.x,p.z,true),dir=Math.random()<.5?1:-1,a=tin(sn.e,dir)+1,b=Math.max(a+1,sn.e.len-tout(sn.e,dir)-1);
 o.e=sn.e;o.dir=dir;o.s=clamp(dir>0?sn.s:sn.e.len-sn.s,a,b);o.mode='edge';prep(o);o.state='walk';o.t=0;o.g.rotation.set(0,o.a,0);
}
for(let i=0;i<84;i++){const v=makeCar(pickType(),pick(colors));v.ai=true;randPlace(v)}
{const e=G.findEdge(0,0,0,40),v=makeCar('super1',0xe44b42);v.parked=true;v.engine=false;v.driver.visible=false;placeOn(v,e,-1,20,1)} // starter car next to spawn
for(let i=0;i<44;i++){
 const v=makeCar(pickParked(),pick(colors));v.parked=true;v.engine=false;v.driver.visible=false;
 for(let t=0;t<30;t++){
  const e=G.randEdge('grid');placeOn(v,e,Math.random()<.5?1:-1,rnd(e.trimA+4,e.len-e.trimB-4),1);
  const p=v.g.position;if(!G.vehicles.some(u=>u!==v&&u.parked&&Math.hypot(u.g.position.x-p.x,u.g.position.z-p.z)<10))break;
 }
}
function aiCar(v,dt){
 if(v.hitCd>0)v.hitCd-=dt;
 const p=v.g.position,fx=Math.sin(v.a),fz=Math.cos(v.a);let want=v.cruise;
 const chk=q=>{const dx=q.x-p.x,dz=q.z-p.z,f=dx*fx+dz*fz;if(f>0&&f<12&&Math.abs(dx*fz-dz*fx)<v.w*.5+1&&Math.abs(q.y-p.y)<2.5)want=Math.min(want,Math.max(0,(f-v.len*.5-2.2)*1.4))};
 if(v.pass>0)v.pass-=dt;else{
  for(const o of G.vehicles)if(o!==v)chk(o.g.position);
  if(v.care&&v.g.visible){for(const n of G.peds)if(n.on&&n.state==='walk'&&n.g.visible)chk(n.g.position);if(!G.activeVehicle&&!G.dead)chk(pl.position)}
 }
 if(v.mode==='turn'||v.e.len-tout(v.e,v.dir)-v.s<14)want=Math.min(want,v.tsp);
 if(want<.5){v.wait+=dt;if(v.wait>4){v.pass=2.5;v.wait=0}}else v.wait=0;
 v.speed+=(want-v.speed)*Math.min(1,dt*(want<v.speed?5:1));
 v.brake=(want<v.speed-.4)||v.speed<.3;
 follow(v,dt,v.speed);
 if(v.bike){const dA=((v.a-v.pa+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;v.lean+=(clamp(-dA/Math.max(dt,.001)*v.speed*.045,-.45,.45)-v.lean)*Math.min(1,dt*6)}
 v.pa=v.a;if(v.g.visible)carHit(v);
}

// slope tilt: nose/side follow the ground under the wheels (no more sinking into hills)
function tilt(v,dt,setY){
 const sn=Math.sin(v.a),cs=Math.cos(v.a),p=v.g.position,hl=v.len*.32,hw=v.w*.5,gy=G.groundY,py=p.y;
 const yf=gy(p.x+sn*hl,p.z+cs*hl,py),yr=gy(p.x-sn*hl,p.z-cs*hl,py),yl=gy(p.x+cs*hw,p.z-sn*hw,py),yR=gy(p.x-cs*hw,p.z+sn*hw,py);
 const k=setY?1:Math.min(1,dt*10);
 const sus=setY&&!v.bike;
 v.pitch+=(clamp(-Math.atan2(yf-yr,hl*2),-.8,.8)+(sus?clamp(-(v.acc||0)*.003,-.05,.05):0)-v.pitch)*k;
 v.roll+=((v.bike?v.lean:clamp(Math.atan2(yl-yR,hw*2),-.5,.5)+(sus?(v.steer||0)*Math.min(.07,Math.abs(v.speed)*.004):0))-v.roll)*k;
 v.g.rotation.set(v.pitch,v.a,v.roll);
 return setY?(yf+yr+yl+yR)/4+Math.abs((yf+yr)-(yl+yR))/4:0; // plane through the 4 wheel points, lifted so no wheel is below ground
}
// ---------- weapons
const weaponModel=G.weaponModel;
const WP=G.WP=[
 {n:'FISTS',melee:1,dmg:34,cd:.45,rng:2},
 {n:'BAT',melee:2,dmg:55,cd:.65,rng:2.5,model:'bat'},
 {n:'PISTOL',mag:12,res:48,dmg:34,cd:.28,spread:.012,rel:1.4,snd:'pistol',zoom:52,model:'pistol'},
 {n:'RIFLE',mag:10,res:40,dmg:55,cd:.38,spread:.006,rel:2.0,snd:'rifle',zoom:40,model:'rifle'},
 {n:'AK-47',mag:30,res:120,dmg:30,cd:.1,auto:1,spread:.03,rel:2.4,snd:'ak',zoom:50,model:'ak'},
 {n:'SNIPER',mag:5,res:25,dmg:160,cd:1.2,spread:.001,rel:2.8,snd:'sniper',zoom:16,model:'sniper',scope:1}];
G.ammo=WP.map(w=>({cur:w.mag||0,res:w.res||0}));

// ---------- humans
const shirts=HSH,skins=HSK;
const PED_MAX=190;
for(let i=0;i<PED_MAX;i++){
 const n=human(pick(shirts),pick([0x242e3c,0x3b3b3b,0x4a5a7a]),pick(skins)),r=Math.random();
 n.kind='ped';n.side=Math.random()<.5?1:-1;n.spd=rnd(1.1,1.7);n.state='walk';n.hp=100;n.on=true;n.t=0;n.cd=0;n.a=0;n.mode='edge';n.hitCd=0;n.blk=0;n.kx=0;n.kz=0;
 n.w=r<.12?2:r<.24?1:0; // 12% pistol, 12% bat
 if(n.w){const m=weaponModel(n.w===2?'pistol':'bat');n.arms[1].add(m);n.wm=m}
 randPlace(n);G.peds.push(n);
}
// cash dropped by killed pedestrians (walk or drive over it)
const cash=[],cashG=new THREE.BoxGeometry(.5,.07,.28),cashM=mat(0x3fae5a,.6),bandM=mat(0xe8f0dc,.6),bandG=new THREE.BoxGeometry(.12,.08,.29);
for(let i=0;i<30;i++){const g=new THREE.Group();g.add(new THREE.Mesh(cashG,cashM),new THREE.Mesh(bandG,bandM));g.visible=false;scene.add(g);cash.push({g,v:0,t:0})}
function dropCash(x,z){
 if(Math.random()>.75)return;
 const n=1+(Math.random()<.35?1:0)+(Math.random()<.12?1:0);
 for(let i=0;i<n;i++){const c=cash.find(q=>q.t<=0)||cash[0],px=x+rnd(-.9,.9),pz=z+rnd(-.9,.9);c.g.position.set(px,G.groundY(px,pz)+.25,pz);c.v=Math.round(rnd(12,190)/5)*5;c.t=90;c.g.visible=true}
}
function updCash(dt){
 for(const c of cash){
  if(c.t<=0)continue;c.t-=dt;c.g.rotation.y+=dt*2.2;
  if(c.t<=0){c.g.visible=false;continue}
  const q=G.activeVehicle?G.activeVehicle.g.position:pl.position,r=G.activeVehicle?3:1.6;
  if(Math.hypot(q.x-c.g.position.x,q.z-c.g.position.z)<r&&Math.abs(q.y-c.g.position.y)<3){G.addMoney&&G.addMoney(c.v);G.toast('+$'+c.v+' cash picked up');c.t=0;c.g.visible=false;sfx('cash',.8)}
 }
}
function respawnPed(n){randPlace(n,70);n.state='walk';n.hp=100;n.t=0;n.g.rotation.set(0,n.a,0);n.on=true;n.kx=n.kz=0}
G.panicNear=(x,z,r,ex)=>{for(const m of G.peds)if(m!==ex&&m.on&&m.state==='walk'&&Math.hypot(m.g.position.x-x,m.g.position.z-z)<r&&Math.random()<.7&&!(m.w===2&&Math.random()<.5)){m.state='flee';m.t=0;m.fx=x;m.fz=z;m.fa=null}};
G.hurtPed=(n,dmg)=>{
 if(n.state==='dead')return;n.hp-=dmg;const p=n.g.position;
 if(n.hp<=0){n.state='dead';n.t=0;n.g.rotation.x=-Math.PI/2;n.g.rotation.z=0;p.y=G.groundY(p.x,p.z)+.3;dropCash(p.x,p.z);G.panicNear(p.x,p.z,30,n);return}
 n.t=0;n.cd=0;n.fx=pl.position.x;n.fz=pl.position.z;n.fa=null;
 n.state=(n.w?Math.random()<.85:Math.random()<.3)||n.state==='fight'?'fight':'flee';G.panicNear(p.x,p.z,15,n);
};
G.knockPed=(n,vx,vz,dmg)=>{
 const p=n.g.position;n.hp-=dmg;n.kx=vx;n.kz=vz;n.t=0;n.hitCd=1.5;n.fx=p.x-vx;n.fz=p.z-vz;
 n.g.rotation.x=0;n.g.rotation.z=Math.PI/2*(vx>0?1:-1);p.y=G.groundY(p.x,p.z)+.3;
 n.state=n.hp<=0?'dead':'down';if(n.hp<=0){dropCash(p.x,p.z);G.panicNear(p.x,p.z,30,n)}else G.panicNear(p.x,p.z,15,n);
};
function los(x0,z0,x1,z1){const d=Math.hypot(x1-x0,z1-z0),n=Math.ceil(d/2);for(let i=1;i<n;i++){if(G.bAt(x0+(x1-x0)*i/n,z0+(z1-z0)*i/n,0))return false}return true}
function addTracer(a,b){
 const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]),new THREE.LineBasicMaterial({color:0xffe28a}));
 scene.add(line);G.tracers.push({m:line,t:.06});
}
function npcShoot(n,tp){
 const p=n.g.position,d=Math.hypot(tp.x-p.x,tp.z-p.z),ok=los(p.x,p.z,tp.x,tp.z),hit=ok&&Math.random()<clamp(.7-d/50,.18,.55),j=hit?0:rnd(-1.6,1.6);
 addTracer(new THREE.Vector3(p.x,p.y+1.2,p.z),new THREE.Vector3(tp.x+j,tp.y+1,tp.z+j));
 sfx('pistol',clamp(1-d/90,.1,.8),p.x,p.z);if(hit)G.hurt(G.activeVehicle?6:9);
}
function updPed(n,dt){
 const p=n.g.position,tp=G.activeVehicle?G.activeVehicle.g.position:pl.position;
 if(n.hitCd>0)n.hitCd-=dt;
 if(n.kx||n.kz){const nx=p.x+n.kx*dt,nz=p.z+n.kz*dt;if(!G.hit(nx,nz,.4)){p.x=nx;p.z=nz}const k=Math.pow(.02,dt);n.kx*=k;n.kz*=k;if(Math.abs(n.kx)+Math.abs(n.kz)<.1)n.kx=n.kz=0}
 if(n.state==='walk'){
  let sp=n.spd;
  if(n.blk>2.5||!n.g.visible){n.blk=Math.max(0,n.blk-dt*.5)}else{
   const sn=Math.sin(n.a),cs=Math.cos(n.a);
   for(const m of G.peds){if(m===n||!m.on||m.state==='dead'||m.state==='down')continue;const dx=m.g.position.x-p.x,dz=m.g.position.z-p.z,f=dx*sn+dz*cs;if(f>0&&f<.95&&Math.abs(dx*cs-dz*sn)<.55){sp=0;break}}
   if(!G.activeVehicle&&!G.dead){const dx=pl.position.x-p.x,dz=pl.position.z-p.z,f=dx*sn+dz*cs;if(f>0&&f<1&&Math.abs(dx*cs-dz*sn)<.6)sp=0}
   n.blk=sp===0?n.blk+dt:0;
  }
  if(n.w&&!G.dead){ // armed pedestrians sometimes pick a fight
   const d=Math.hypot(tp.x-p.x,tp.z-p.z);if(d<(n.w===2?18:9)&&Math.random()<dt*.06){n.state='fight';n.t=0;n.cd=1;return}
  }
  follow(n,dt,sp);n.g.rotation.set(0,n.a,0);if(sp>0)n.ph+=dt*sp*6;pose(n,sp>0,n.ph,false);return;
 }
 if(n.state==='dead'){n.t+=dt;if(n.t>12)respawnPed(n);return}
 if(n.state==='down'){n.t+=dt;if(n.t>2.2){n.g.rotation.set(0,n.a,0);n.state='flee';n.t=0;n.fa=null;if(n.jacked){n.jacked=false;if(n.w||Math.random()<.4){n.state='fight';n.cd=1}}}return}
 n.t+=dt;let tx,tz,sp;
 if(n.state==='flee'){
  if(n.t>5.5){resume(n);return}
  tx=p.x-(n.fx-p.x);tz=p.z-(n.fz-p.z);sp=5.5;
 }else{ // fight
  if(n.t>25||Math.hypot(tp.x-p.x,tp.z-p.z)>45||G.dead){resume(n);return}
  tx=tp.x;tz=tp.z;sp=3.6;
 }
 const ang=n.fa!=null?n.fa:Math.atan2(tx-p.x,tz-p.z),d=Math.hypot(tx-p.x,tz-p.z);
 let move=true;
 if(n.state==='fight'){
  if(n.w===2){ // pistol: keep ~10 m away and shoot
   if(d<11)move=false;n.a=Math.atan2(tx-p.x,tz-p.z);n.cd-=dt;
   if(d<30&&n.cd<=0){n.cd=1.3;npcShoot(n,tp)}
  }else if(d<1.5){move=false;n.a=ang;n.cd-=dt;if(n.cd<=0){n.cd=1;G.hurt(n.w===1?14:7);sfx(n.w===1?'bat':'punch',.6,p.x,p.z);n.sw=.28}}
 }
 if(move){
  const nx=p.x+Math.sin(ang)*sp*dt,nz=p.z+Math.cos(ang)*sp*dt;
  if(G.hit(nx,nz,.4)){n.fa=ang+(Math.random()<.5?1.3:-1.3)}else{p.x=nx;p.z=nz;n.fa=null}
  n.a=ang;
 }
 const gy=G.groundY(p.x,p.z);p.y+=(gy-p.y)*Math.min(1,dt*8);
 n.g.rotation.set(0,n.a,0);n.ph+=dt*9;pose(n,move,n.ph,true);
 if(n.state==='fight'&&n.w===2)n.arms[1].rotation.x=-1.5;
 else if(n.sw>0){n.sw-=dt;n.arms[1].rotation.x=-1.6*Math.sin((1-n.sw/.28)*Math.PI)}
}

// ---------- player
const pRig=human(0x1668d4,0x242e3c,0xc9946b),pl=G.player=pRig.g,P=G.pl={vy:0,h:0,ph:0,y:0,cd:0,punch:0,recoil:0,down:0,hitCd:0,kx:0,kz:0,vx:0,vz:0,rel:0,relW:undefined};
const pm={},pb={};for(const w of ['bat','pistol','rifle','ak','sniper']){pm[w]=weaponModel(w);pm[w].visible=false;pRig.arms[1].add(pm[w]);if(w!=='bat'){pb[w]=weaponModel(w,true);pb[w].visible=false;pl.add(pb[w])}}
G.tracers=[];G.hp=100;G.lastHurt=99;G.flash=0;G.deadT=0;
G.hurt=d=>{if(G.dead||d<=0)return;G.hp=Math.max(0,G.hp-d);G.lastHurt=0;G.flash=1;if(G.hp<=0){G.dead=true;G.deadT=0;pl.rotation.z=Math.PI/2}};
G.pos=()=>G.activeVehicle?G.activeVehicle.g.position:pl.position;
G.respawn=()=>{
 if(G.activeVehicle)G.toggleVehicle();
 pl.position.set(-6.6,.15,20);P.y=.15;P.vy=0;G.camYaw=0;pl.visible=!G.fp;pl.rotation.z=0;P.down=0;
};
G.respawn();
function ejectDriver(v){
 const lim=Math.min(G.pedLimit===undefined?PED_MAX:G.pedLimit,G.peds.length);let n=null,bd=-1;
 for(let i=0;i<lim;i++){const m=G.peds[i];if(!m.on||m.state==='dead')continue;const d=Math.hypot(m.g.position.x-v.g.position.x,m.g.position.z-v.g.position.z);if(d>bd){bd=d;n=m}}
 if(!n)return;
 const c=Math.cos(v.a),s=Math.sin(v.a),p=v.g.position,off=v.w/2+1.1;let x=p.x+c*off,z=p.z-s*off;if(G.hit(x,z,.4)){x=p.x-c*off;z=p.z+s*off}
 n.g.position.set(x,G.groundY(x,z)+.3,z);n.kx=c*3.5;n.kz=-s*3.5;n.state='down';n.t=0;n.hp=Math.max(n.hp,60);n.hitCd=1;n.jacked=true;n.fx=p.x;n.fz=p.z;n.fa=null;
 n.g.rotation.x=0;n.g.rotation.z=Math.PI/2;v.speed*=.35;G.toast('You threw the driver out!');sfx('thud',.8);
}
G.toggleVehicle=()=>{
 const av=G.activeVehicle;
 if(av){
  const p=av.g.position,c=Math.cos(av.a),s=Math.sin(av.a);let sp=null;
  for(const sd of [1,-1])if(!sp){const x=p.x+c*sd*(av.w/2+1.3),z=p.z-s*sd*(av.w/2+1.3);if(!G.hit(x,z,.5))sp=[x,z]}
  if(!sp)sp=[p.x-s*(av.len/2+1.5),p.z-c*(av.len/2+1.5)];
  pl.position.set(sp[0],G.groundY(sp[0],sp[1]),sp[1]);P.y=pl.position.y;P.vy=0;P.h=av.a;
  if(av.bike){scene.add(pl);pl.rotation.set(0,av.a,0);pose(pRig,false,0,false);pRig.body.rotation.x=0}
  pl.position.set(sp[0],G.groundY(sp[0],sp[1]),sp[1]);P.y=pl.position.y;P.vy=0;P.h=av.a;P.vx=P.vz=0;
  av.speed=0;G.activeVehicle=null;pl.visible=!G.fp;G.refreshLights();updSpots(null);G.selectWeapon(G.weapon,true);G.toast('You got off the '+(av.bike?'bike':'vehicle'));return;
 }
 let best=null,bd=6;
 for(const v of G.vehicles){const d=Math.hypot(v.g.position.x-pl.position.x,v.g.position.z-pl.position.z)-v.len*.25;if(d<bd){bd=d;best=v}}
 if(!best){G.toast('Get close to a vehicle and press F');return}
 const jacked=best.ai;G.activeVehicle=best;if(jacked)ejectDriver(best);if(best.driver)best.driver.visible=false;best.ai=false;best.parked=false;if(!jacked)best.speed=0;pl.visible=false;
 for(const kk in pm){pm[kk].visible=false;if(pb[kk])pb[kk].visible=false}
 if(best.bike){best.g.add(pl);pl.position.set(0,best.seatY-HIP+.06,best.seatZ);pl.rotation.set(0,0,0);pl.visible=true;pRig.rig.position.y=0;seatPose(pRig,0)}
 G.refreshLights();
 G.toast(best.engine?'Driving: '+best.type.toUpperCase():'Engine is off - press V to start it');
};
G.toggleEngine=()=>{const v=G.activeVehicle;if(!v){G.toast('Get in a vehicle first (F)');return}v.engine=!v.engine;G.toast(v.engine?'Engine ON':'Engine OFF');G.engineEvt=v.engine?1:-1};
G.toggleLights=()=>{const v=G.activeVehicle;if(!v){G.toast('Get in a vehicle first (F)');return}v.lo=(v.lit+1)%3;G.refreshLights();G.toast(['Headlights OFF','Headlights ON (low beam)','High beam ON'][v.lit])};
G.selectWeapon=(i,silent)=>{
 if(G.activeVehicle)return;G.weapon=(i+WP.length)%WP.length;P.rel=0;P.relW=undefined;
 for(const k in pm){pm[k].visible=false;if(pb[k])pb[k].visible=false}
 if(!silent)G.toast(WP[G.weapon].n);
};
G.cycleWeapon=()=>G.selectWeapon(G.weapon+1);
G.reload=()=>{
 const w=WP[G.weapon],a=G.ammo[G.weapon];if(!w.mag||G.activeVehicle||P.rel>0)return;
 if(a.cur>=w.mag){G.toast('Magazine is already full');return}
 if(a.res<=0){G.toast('No spare magazines left');return}
 P.rel=w.rel;P.relW=G.weapon;sfx('reload',1);G.toast('Reloading...');
};
// brass shell casings
const shellG=new THREE.CylinderGeometry(.018,.018,.07,6),shellM=new THREE.MeshStandardMaterial({color:0xd9a940,metalness:.8,roughness:.3}),shells=[];
for(let i=0;i<40;i++){const m=new THREE.Mesh(shellG,shellM);m.visible=false;scene.add(m);shells.push({m,vx:0,vy:0,vz:0,t:0})}
function eject(){
 const s=shells.find(x=>x.t<=0)||shells[0],c=Math.cos(P.h),sn=Math.sin(P.h),p=pl.position;
 s.m.position.set(p.x+sn*.5-c*.25,p.y+1.25,p.z+c*.5+sn*.25);
 s.vx=-c*rnd(1.5,3)+sn*rnd(-.4,.4);s.vz=sn*rnd(1.5,3)+c*rnd(-.4,.4);s.vy=rnd(2,3.6);s.t=2.5;s.m.visible=true;
}
function shoot(w){
 const cam=G.camera,o=cam.position.clone(),d=new THREE.Vector3();cam.getWorldDirection(d);
 const sp=w.spread*(G.aiming?1:3.5);d.x+=rnd(-sp,sp);d.y+=rnd(-sp,sp);d.z+=rnd(-sp,sp);
 let end=[o.x+d.x*120,o.y+d.y*120,o.z+d.z*120],hit=null;
 for(let t=2.5;t<120&&!hit;t+=.8){
  const x=o.x+d.x*t,y=o.y+d.y*t,z=o.z+d.z*t;
  if(y<G.terrainY(x,z)){end=[x,y,z];break}
  const b=G.bAt(x,z,0);if(b&&y<(b.y0||0)+b.h){end=[x,y,z];break}
  for(const n of G.peds){
   if(!n.on||n.state==='dead')continue;const q=n.g.position;
   if((q.x-x)**2+(q.z-z)**2<.3&&y>q.y&&y<q.y+1.9){hit=n;end=[x,y,z];break}
  }
 }
 const sx=Math.sin(P.h),cz=Math.cos(P.h);
 addTracer(new THREE.Vector3(pl.position.x+sx*.6,pl.position.y+1.2,pl.position.z+cz*.6),new THREE.Vector3(end[0],end[1],end[2]));
 G.panicNear(pl.position.x,pl.position.z,w.scope?45:25);
 if(hit)G.hurtPed(hit,w.dmg);
}
G.attack=()=>{
 if(G.activeVehicle||G.dead||!G.started||P.down>0||P.cd>0||P.rel>0)return;
 const w=WP[G.weapon],a=G.ammo[G.weapon];
 if(w.melee){
  P.cd=w.cd;P.punch=.28;sfx(w.melee===2?'bat':'punch',1);const sx=Math.sin(P.h),cz=Math.cos(P.h);
  for(const n of G.peds){
   if(!n.on||n.state==='dead')continue;
   const dx=n.g.position.x-pl.position.x,dz=n.g.position.z-pl.position.z,d=Math.hypot(dx,dz);
   if(d<w.rng&&(dx*sx+dz*cz)/(d||1)>.35){G.hurtPed(n,w.dmg);sfx('thud',.8);break}
  }
  return;
 }
 if(a.cur<=0){if(a.res>0)G.reload();else{sfx('empty',1);P.cd=.3;G.toast('Out of ammo!')}return}
 a.cur--;P.cd=w.cd;P.recoil=.15;sfx(w.snd,1);shoot(w);eject();
 if(a.cur<=0)G.toast(a.res>0?'Magazine empty - press R to reload':'Out of ammo!');
};
// ammo crates (refill on touch, respawn later)
const crates=[],crateG=new THREE.BoxGeometry(.9,.6,.6),crateM=mat(0x4b5d3a,.8),lidM=mat(0xe0b83a,.6);
function addCrate(x,z){
 const g=new THREE.Group(),b=new THREE.Mesh(crateG,crateM),l=new THREE.Mesh(new THREE.BoxGeometry(.92,.08,.62),lidM);l.position.y=.34;b.position.y=.3;g.add(b,l);
 g.position.set(x,G.groundY(x,z),z);g.rotation.y=rnd(0,3);scene.add(g);crates.push({g,t:0});
}
addCrate(-9,24);addCrate(7.5,-12);
for(const p of G.parks.slice(0,5))addCrate(p[0]+rnd(-4,4),p[1]+rnd(-4,4));
for(let i=0;i<6;i++){const b=pick(G.buildings.filter(b=>!b.y0));addCrate(b.x+b.w/2+1.2,b.z)}
for(const o of G.outposts)addCrate(o.x+10,o.z+34);
function updCrates(dt){
 for(const c of crates){
  if(c.t>0){c.t-=dt;if(c.t<=0)c.g.visible=true;continue}
  if(G.activeVehicle||G.dead)continue;
  if(Math.hypot(c.g.position.x-pl.position.x,c.g.position.z-pl.position.z)<2){
   WP.forEach((w,i)=>{if(w.mag)G.ammo[i].res=Math.min(w.mag*8,G.ammo[i].res+w.mag*2)});
   c.t=80;c.g.visible=false;G.toast('Ammo crate: +2 magazines for every gun');sfx('reload',.8);
  }
 }
}

// ---------- on-foot movement, vehicle hits, driving
function footBlocked(x,z){
 if(G.hit(x,z,.5,false,pl.position.y))return true;
 for(const v of G.vehicles){
  const dx=x-v.g.position.x,dz=z-v.g.position.z,s=Math.sin(v.a),c=Math.cos(v.a);
  if(Math.abs(dx*s+dz*c)<v.len/2+.4&&Math.abs(dx*c-dz*s)<v.w/2+.4&&Math.abs(pl.position.y-v.g.position.y)<2)return true;
 }
 for(const n of G.peds)if(n.on&&n.state!=='dead'&&n.state!=='down'&&(n.g.position.x-x)**2+(n.g.position.z-z)**2<.64)return true;
 return false;
}
G.knockPlayer=(vx,vz,dmg)=>{
 P.down=1.9;P.kx=vx;P.kz=vz;P.hitCd=2;G.hurt(dmg);sfx('thud',1);G.toast('You were hit by a vehicle!');
 pl.rotation.z=Math.PI/2*(vx>0?1:-1);
};
function carHit(v){
 const sa=Math.abs(v.speed);if(sa<2.5)return;
 const p=v.g.position,sn=Math.sin(v.a),cs=Math.cos(v.a),hl=v.len/2+.35,hw=v.w/2+.35,sg=Math.sign(v.speed);
 const test=q=>{const dx=q.x-p.x,dz=q.z-p.z;return Math.abs(dx*sn+dz*cs)<hl&&Math.abs(dx*cs-dz*sn)<hw&&Math.abs(q.y-p.y)<1.6};
 for(const n of G.peds){
  if(!n.on||n.state==='dead'||n.state==='down'||n.hitCd>0)continue;
  if(test(n.g.position)){G.knockPed(n,sn*sg*sa*.8+cs*rnd(-2,2),cs*sg*sa*.8+sn*rnd(-2,2),sa*7);v.speed*=.9;sfx('thud',.9,p.x,p.z)}
 }
 if(!G.activeVehicle&&!G.dead&&P.down<=0&&P.hitCd<=0&&test(pl.position)){
  G.knockPlayer(sn*sg*sa*.8+cs*rnd(-2,2),cs*sg*sa*.8+sn*rnd(-2,2),clamp(sa*2.4,10,70));v.speed*=.88;
 }
}
function walk(dt){
 const k=G.keys;
 if(P.down>0){ // knocked down: slide and lie on the side
  P.down-=dt;P.vx=P.vz=0;const nx=pl.position.x+P.kx*dt,nz=pl.position.z+P.kz*dt;
  if(!G.hit(nx,nz,.5)){pl.position.x=nx;pl.position.z=nz}const kk=Math.pow(.02,dt);P.kx*=kk;P.kz*=kk;
  pl.position.y=G.groundY(pl.position.x,pl.position.z)+.3;P.y=pl.position.y-.3;
  if(P.down<=0){pl.rotation.z=0}return;
 }
 const f=(k.w||k.arrowup?1:0)-(k.s||k.arrowdown?1:0),s=(k.d||k.arrowright?1:0)-(k.a||k.arrowleft?1:0),w0=WP[G.weapon],run=!!(f||s)&&!!k.shift,aimOn=!!(w0.mag&&G.aiming&&!run),face=G.fp||aimOn;
 const p=pl.position,cur=G.groundY(p.x,p.z,P.y),air=P.y>cur+.12;
 let tx=0,tz=0;
 if(f||s){const m=Math.hypot(f,s),sp=(k.shift?8.5:4.4)*(aimOn?.6:1),y=G.camYaw;tx=(Math.sin(y)*f-Math.cos(y)*s)/m*sp;tz=(Math.cos(y)*f+Math.sin(y)*s)/m*sp}
 const acc=air?3:((f||s)?9:13); // smooth start / stop
 P.vx+=(tx-P.vx)*Math.min(1,dt*acc);P.vz+=(tz-P.vz)*Math.min(1,dt*acc);
 const spd=Math.hypot(P.vx,P.vz),moving=spd>.3;
 if(moving){
  const dx=P.vx*dt,dz=P.vz*dt,ok=(x,z)=>!footBlocked(x,z)&&G.groundY(x,z,P.y)-cur<.45;
  if(ok(p.x+dx,p.z))p.x+=dx;else P.vx=0;
  if(ok(p.x,p.z+dz))p.z+=dz;else P.vz=0;
  P.h=face?G.camYaw:G.lerpAng(P.h,Math.atan2(P.vx,P.vz),Math.min(1,dt*10));
  P.ph+=dt*spd*2.1;
 }else if(face)P.h=G.camYaw;
 const gy=G.groundY(p.x,p.z,P.y);
 if(k[' ']&&P.y<=gy+.05)P.vy=6.5;
 P.vy-=18*dt;P.y+=P.vy*dt;if(P.y<=gy){P.y=gy;P.vy=0}
 pl.position.y=P.y;pl.rotation.y=P.h;pose(pRig,moving&&P.y<=gy+.05,P.ph,spd>6.2);
 const w=WP[G.weapon];let hold='none';
 if(w.mag){ // guns: two hands unless sprinting (pistol: two hands only while aiming)
  const pit=clamp(-(G.camPitch-.3),-.6,.6),two=!run&&(w.model!=='pistol'||aimOn),base=aimOn?1.5+pit:(run?.95:1.05),rec=P.recoil*4,low=P.rel>0?.5:0,ang=-(base+rec-low);
  pRig.arms[1].rotation.set(ang,0,two?-.5:0);pRig.forearms[0].rotation.x=pRig.forearms[1].rotation.x=-.1;
  if(two){pRig.arms[0].rotation.set(ang,0,.5);hold='two';if(pb[w.model])pb[w.model].rotation.x=-(base+rec-low-1.5)}else hold='one';
 }else if(w.melee===2){hold='one';pRig.arms[1].rotation.x=P.punch>0?-2.4+3*(1-P.punch/.28):-.8}
 else if(P.punch>0)pRig.arms[1].rotation.x=-1.6*Math.sin((1-P.punch/.28)*Math.PI);
 for(const kk in pm)pm[kk].visible=(kk===w.model&&hold==='one');
 for(const kk in pb)pb[kk].visible=(kk===w.model&&hold==='two');
}
let crashCd=0;
function blocked(v,x,z,a){
 const sa=Math.sin(a),ca=Math.cos(a),h=v.len*.3,px=v.g.position.x,pz=v.g.position.z,py=v.g.position.y;
 if(G.groundY(x,z,py)-G.groundY(px,pz,py)>Math.hypot(x-px,z-pz)*.95+.06)return true; // too steep (cliff face)
 for(const o of [-h,h])if(G.hit(x+sa*o,z+ca*o,v.w*.5+.1,false,py))return true;
 for(const u of G.vehicles){
  if(u===v||Math.abs(u.g.position.y-v.g.position.y)>2.5)continue;
  const dx=u.g.position.x-x,dz=u.g.position.z-z;
  if(Math.abs(dx*sa+dz*ca)<(v.len+u.len)*.46&&Math.abs(dx*ca-dz*sa)<(v.w+u.w)*.5)return true;
 }
 return false;
}
function drive(v,dt){
 const k=G.keys,thr=v.engine?(k.w||k.arrowup?1:0)-(k.s||k.arrowdown?1:0):0,st=(k.a||k.arrowleft?1:0)-(k.d||k.arrowright?1:0);
 v.th=(v.th||0)+(thr-(v.th||0))*Math.min(1,dt*(thr?5:7));   // throttle ramps up/down instead of snapping
 v.steer=(v.steer||0)+(st-(v.steer||0))*Math.min(1,dt*(st?4.5:7)); // steering ramps too
 const th=v.th,sv=v.steer,prev=v.speed;
 if(th>.03)v.speed+=(v.speed<0?24:(k.shift?19:13))*dt*th;
 else if(th<-.03)v.speed-=(v.speed>0?24:8)*dt*(-th);
 else v.speed*=Math.pow(v.engine?.45:.3,dt);
 if(k[' '])v.speed*=Math.pow(.04,dt);
 v.brake=(thr<0&&v.speed>.5)||(thr>0&&v.speed<-.5)||(!!k[' ']&&Math.abs(v.speed)>1);
 v.speed=clamp(v.speed,-7,v.max*(k.shift?1.25:1));
 v.acc=(v.acc||0)+((v.speed-prev)/Math.max(dt,.001)-(v.acc||0))*Math.min(1,dt*6);
 const sa=Math.abs(v.speed);
 v.a+=sv*dt*Math.min(1.7,.4+sa/10)*clamp(v.speed/4,-1,1)*(sa>20?20/sa:1)*(v.len>7?.6:1)*(v.bike?1.5:1);
 if(v.bike)v.lean+=(-sv*clamp(sa/16,0,1)*.5-v.lean)*Math.min(1,dt*8);
 const nx=v.g.position.x+Math.sin(v.a)*v.speed*dt,nz=v.g.position.z+Math.cos(v.a)*v.speed*dt;
 if(!blocked(v,nx,nz,v.a)){v.g.position.x=nx;v.g.position.z=nz}
 else{if(sa>6&&crashCd<=0){G.toast('Crash!');crashCd=1;G.hurt(Math.min(40,(sa-6)*1.6));sfx('thud',1)}v.speed*=-.25}
 v.g.position.y=tilt(v,dt,true)+.11;
 carHit(v);
 if(v.bike)seatPose(pRig,v.lean);else pl.position.copy(v.g.position);
}
G.update=dt=>{
 crashCd-=dt;P.cd-=dt;P.punch=Math.max(0,P.punch-dt);P.recoil=Math.max(0,P.recoil-dt);P.hitCd-=dt;G.lastHurt+=dt;
 const av=G.activeVehicle,pp=G.pos();
 for(const v of G.vehicles){
  if(v.ai&&v!==av)aiCar(v,dt);
  const q=v.g.position,d2=(q.x-pp.x)**2+(q.z-pp.z)**2;v.g.visible=d2<G.cullCar*G.cullCar;
  if(v===av){}else if(d2<220*220)tilt(v,dt,false);else v.g.rotation.set(0,v.a,0);
  if(d2<300*300)applyLamps(v);
 }
 const lim=G.pedLimit===undefined?PED_MAX:G.pedLimit;
 G.peds.forEach((n,i)=>{
  if(i>=lim){if(n.on){n.on=false;n.g.visible=false;n.state='walk';n.g.rotation.set(0,0,0)}return}
  if(!n.on)respawnPed(n);
  updPed(n,dt);const q=n.g.position;n.g.visible=(q.x-pp.x)**2+(q.z-pp.z)**2<G.cullPed*G.cullPed;
 });
 for(let i=G.tracers.length-1;i>=0;i--){const t=G.tracers[i];t.t-=dt;if(t.t<=0){scene.remove(t.m);t.m.geometry.dispose();G.tracers.splice(i,1)}}
 for(const s of shells){if(s.t<=0)continue;s.t-=dt;const p=s.m.position;s.vy-=14*dt;p.x+=s.vx*dt;p.y+=s.vy*dt;p.z+=s.vz*dt;
  const gy=G.groundY(p.x,p.z)+.03;if(p.y<gy){p.y=gy;s.vy=Math.abs(s.vy)>1?-s.vy*.3:0;s.vx*=.6;s.vz*=.6}
  s.m.rotation.x+=dt*14;s.m.rotation.z+=dt*9;if(s.t<=0)s.m.visible=false}
 G.flash=Math.max(0,G.flash-dt*1.6);
 if(P.rel>0){P.rel-=dt;if(P.rel<=0&&P.relW!==undefined){const w=WP[P.relW],a=G.ammo[P.relW],n=Math.min(w.mag-a.cur,a.res);a.cur+=n;a.res-=n;P.relW=undefined;P.rel=0}}
 if(G.dead){
  G.deadT+=dt;
  if(G.deadT>3.5){G.hp=100;G.dead=false;G.money=Math.max(0,G.money-100);G.respawn();G.toast('Hospital bill: -$100')}
 }else if(G.hp<60&&G.lastHurt>6)G.hp=Math.min(60,G.hp+2*dt);
 if(!G.started){updSpots(null);return}
 if(!G.dead){
  if(G.biomeAt(pp.x,pp.z)===6&&!(av&&av.speed>20)){G.hurt(9*dt);if(G.lastHurt<.05&&!G.lavaWarn){G.toast('Lava zone! Get out!');G.lavaWarn=3}}
  G.lavaWarn=Math.max(0,(G.lavaWarn||0)-dt);
  updCash(dt);
  if(av)drive(av,dt);else{walk(dt);updCrates(dt);if(G.mouseDown&&WP[G.weapon].auto)G.attack()}
 }
 updSpots(G.activeVehicle);
};
G.selectWeapon(0,true);
})();
