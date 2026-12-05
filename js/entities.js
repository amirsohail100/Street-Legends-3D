// Vehicles (many types, lights, engine), pedestrians (walk/flee/fight/dead), player (health, fists, pistol)
(function(){
const {rnd,clamp,pick,scene}=G;
const mats={},mat=(c,r=.5)=>mats[c+'_'+r]||(mats[c+'_'+r]=new THREE.MeshStandardMaterial({color:c,roughness:r}));
const boxG=new THREE.BoxGeometry(1,1,1),wheelG=new THREE.CylinderGeometry(.38,.38,.26,14).rotateZ(Math.PI/2);
const legG=new THREE.BoxGeometry(.2,.7,.22).translate(0,-.35,0),armG=new THREE.BoxGeometry(.16,.6,.18).translate(0,-.3,0);
const glass=mat(0x6fb2cc,.2),rubber=mat(0x15181b,.9);
const lampOn=new THREE.MeshBasicMaterial({color:0xfff6cf}),lampOff=mat(0xd8d2b0,.3),tailOn=new THREE.MeshBasicMaterial({color:0xff2020}),tailOff=mat(0x6a1010,.4);
const beamMat=new THREE.MeshBasicMaterial({color:0xfff2c0,transparent:true,opacity:.1,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
const beamG=new THREE.ConeGeometry(2.4,11,14,1,true).translate(0,-5.5,0).rotateX(-Math.PI/2);
function bx(p,w,h,d,m,x,y,z){const o=new THREE.Mesh(boxG,m);o.scale.set(w,h,d);o.position.set(x,y,z);o.castShadow=true;p.add(o);return o}

// ---------- vehicle types
const SPEC={
 sedan:{len:4.6,w:1.9,bh:.68,cab:[.62,.5,-.25],max:26,cr:[8,11]},hatch:{len:3.8,w:1.75,bh:.7,cab:[.66,.62,-.12],max:24,cr:[7,10]},
 suv:{len:4.7,w:2.05,bh:.95,cab:[.85,.55,-.2],max:25,cr:[7,10]},sport:{len:4.1,w:1.9,bh:.55,cab:[.5,.4,-.3],max:36,cr:[9,13]},
 taxi:{len:4.6,w:1.9,bh:.68,cab:[.62,.5,-.25],max:26,cr:[8,11]},van:{len:5.2,w:2,bh:1.5,max:22,cr:[6,9]},
 pickup:{len:5.2,w:2,bh:.8,max:25,cr:[7,10]},truck:{len:7.6,w:2.5,bh:1.2,max:20,cr:[5,8],ws:1.3},bus:{len:10.5,w:2.6,bh:2.5,max:18,cr:[5,7],ws:1.35}};
const colors=[0xe44b42,0x2384c6,0xf0c643,0xeeeeee,0x2d343b,0x39a67b,0x9b62c5,0xef8547,0x17232a,0xb8c2cc];
function makeCar(type,color){
 const s=SPEC[type],{len,w,bh}=s,g=new THREE.Group(),m=mat(type==='taxi'?0xf2c200:color,.35);
 if(type==='bus'){bx(g,w,2.5,len,m,0,1.6,0);bx(g,w+.04,.8,len*.92,glass,0,2.1,0);bx(g,w+.02,.14,len,mat(0x20262b),0,.45,0)}
 else if(type==='truck'){bx(g,w,1.5,2.3,m,0,1.05,len/2-1.15);bx(g,w*.9,.6,.1,glass,0,1.5,len/2);bx(g,w,2.4,len-2.7,mat(0xdcdcd6),0,1.9,-1.35)}
 else if(type==='van'){bx(g,w,1.7,len,m,0,1.15,0);bx(g,w*.92,.55,.1,glass,0,1.6,len/2)}
 else if(type==='pickup'){bx(g,w,.8,len,m,0,.7,0);bx(g,w*.86,.7,len*.28,glass,0,1.45,len*.12);bx(g,w*.9,.35,len*.38,mat(0x333a40),0,1.2,-len*.3)}
 else{
  bx(g,w,bh,len,m,0,.3+bh/2,0);bx(g,w*.84,s.cab[0],len*s.cab[1],glass,0,.3+bh+s.cab[0]/2,s.cab[2]);
  if(type==='taxi')bx(g,.7,.22,.3,new THREE.MeshBasicMaterial({color:0xfff2a0}),0,.3+bh+s.cab[0]+.12,s.cab[2]);
 }
 const ws=s.ws||1,lamps=[],tails=[];
 for(const sx of [-1,1])for(const sz of [-1,1]){const wh=new THREE.Mesh(wheelG,rubber);wh.scale.setScalar(ws);wh.position.set(sx*w/2,.38*ws,sz*len*.32);wh.castShadow=true;g.add(wh)}
 const ly=type==='bus'||type==='truck'?.9:type==='van'?.8:.65;
 for(const sx of [-1,1]){lamps.push(bx(g,.34,.18,.06,lampOff,sx*w*.3,ly,len/2));tails.push(bx(g,.34,.18,.06,tailOff,sx*w*.3,ly,-len/2))}
 const beam=new THREE.Mesh(beamG,beamMat);beam.position.set(0,ly,len/2);beam.visible=false;g.add(beam);
 scene.add(g);
 const v={g,type,len,w,kind:'car',speed:0,a:0,ai:false,engine:true,lit:false,lamps,tails,beam,max:s.max,cruise:rnd(s.cr[0],s.cr[1]),wait:0,pass:0,lane:0,e:null,dir:1,s:0,nx:null};
 G.vehicles.push(v);return v;
}
const AIT=['sedan','sedan','sedan','hatch','hatch','suv','suv','sport','taxi','taxi','van','pickup','pickup','truck','bus','bus'],PKT=['sedan','hatch','suv','sport','taxi','van','pickup'];
function setLit(v,on){if(v.lit===on)return;v.lit=on;for(const l of v.lamps)l.material=on?lampOn:lampOff;for(const t of v.tails)t.material=on?tailOn:tailOff;v.beam.visible=on}
G.refreshLights=()=>{for(const v of G.vehicles)setLit(v,v.lo!==undefined?v.lo:((v.ai||v===G.activeVehicle)&&G.dark>.5))};
const spots=[0,1].map(()=>{const s=new THREE.SpotLight(0xfff2cc,0,70,.55,.5,1);scene.add(s,s.target);return s});
function updSpots(v){
 spots.forEach((s,i)=>{
  if(!v||!v.lit){s.intensity=0;return}
  const sd=i?1:-1,c=Math.cos(v.a),sn=Math.sin(v.a),p=v.g.position;
  s.intensity=1.5;s.position.set(p.x+sd*v.w*.3*c+sn*v.len/2,p.y+.8,p.z-sd*v.w*.3*sn+c*v.len/2);
  s.target.position.set(s.position.x+sn*18,p.y,s.position.z+c*18);
 });
}

// ---------- road-graph followers (cars + pedestrians)
const offOf=(o,e)=>o.kind==='car'?((o.lane<(e.lanes>2?2:1)?o.lane:0)+.5)*3:o.side*(e.half+.9);
function placeOn(o,e,dir,s,lane){
 o.e=e;o.dir=dir;o.s=s;o.lane=lane||0;o.nx=G.pickNext(e,dir);
 const p=G.ptAt(e,dir,s,o.kind==='car'&&o.parked?4.5:offOf(o,e));
 o.g.position.set(p.x,p.y+(o.kind==='car'?.06:(e.grid?.15:0)),p.z);o.a=Math.atan2(p.tx,p.tz);
}
function randPlace(o,minFar){
 for(let i=0;i<25;i++){
  const e=G.randEdge(false),s=rnd(e.trimA+3,Math.max(e.trimA+4,e.len-e.trimB-3)),dir=Math.random()<.5?1:-1;
  placeOn(o,e,dir,s,e.lanes>2&&Math.random()<.5?1:0);
  if(!minFar||Math.hypot(o.g.position.x-pl.position.x,o.g.position.z-pl.position.z)>minFar)return;
 }
}
function follow(o,dt,sp){
 const p=o.g.position,e=o.e,car=o.kind==='car',L=car?Math.max(4,sp*.6+3):2.5,s2=o.s+L;
 const t=s2<=e.len?G.ptAt(e,o.dir,s2,offOf(o,e)):G.ptAt(o.nx.e,o.nx.dir,s2-e.len,offOf(o,o.nx.e));
 const des=Math.atan2(t.x-p.x,t.z-p.z);
 o.err=Math.abs(((des-o.a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI);
 o.a=G.lerpAng(o.a,des,Math.min(1,dt*(car?3.5:7)));
 p.x+=Math.sin(o.a)*sp*dt;p.z+=Math.cos(o.a)*sp*dt;o.s+=sp*dt;
 if(o.s>=e.len){o.s-=e.len;o.e=o.nx.e;o.dir=o.nx.dir;o.nx=G.pickNext(o.e,o.dir)}
 p.y+=(t.y+(car?.06:(o.e.grid?.15:0))-p.y)*Math.min(1,dt*6);
}
function resume(o){ // re-attach a free-roaming pedestrian to the nearest road
 const p=o.g.position,sn=G.snap(p.x,p.z),dir=Math.random()<.5?1:-1;
 o.e=sn.e;o.dir=dir;o.s=dir>0?sn.s:sn.e.len-sn.s;o.nx=G.pickNext(o.e,o.dir);o.state='walk';o.t=0;
}
for(let i=0;i<78;i++){const v=makeCar(pick(AIT),pick(colors));v.kind='car';v.ai=true;randPlace(v)}
{const e=G.findEdge(0,0,0,40),v=makeCar('sport',0xe44b42);v.parked=true;v.engine=false;placeOn(v,e,-1,20,1)} // starter car next to spawn
for(let i=0;i<44;i++){
 const v=makeCar(pick(PKT),pick(colors));v.parked=true;v.engine=false;
 for(let t=0;t<30;t++){
  const e=G.randEdge(true);placeOn(v,e,Math.random()<.5?1:-1,rnd(e.trimA+4,e.len-e.trimB-4),1);
  const p=v.g.position;if(!G.vehicles.some(u=>u!==v&&u.parked&&Math.hypot(u.g.position.x-p.x,u.g.position.z-p.z)<10))break;
 }
}

function aiCar(v,dt){
 const p=v.g.position,fx=Math.sin(v.a),fz=Math.cos(v.a);let want=v.cruise;
 const chk=q=>{const dx=q.x-p.x,dz=q.z-p.z,f=dx*fx+dz*fz;if(f>0&&f<12&&Math.abs(dx*fz-dz*fx)<v.w*.5+1&&Math.abs(q.y-p.y)<2.5)want=Math.min(want,Math.max(0,(f-v.len*.5-2.2)*1.4))};
 if(v.pass>0)v.pass-=dt;else{
  for(const o of G.vehicles)if(o!==v)chk(o.g.position);
  for(const n of G.peds)if(n.on&&n.state!=='dead')chk(n.g.position);
 }
 if(v.err>.6)want=Math.min(want,4.5);
 if(want<.5){v.wait+=dt;if(v.wait>4){v.pass=2.5;v.wait=0}}else v.wait=0;
 v.speed+=(want-v.speed)*Math.min(1,dt*(want<v.speed?5:1));
 follow(v,dt,v.speed);
}

// ---------- humans
function human(shirt,pants,skin){
 const g=new THREE.Group();g.rotation.order='YXZ';bx(g,.6,.7,.34,mat(shirt,.8),0,1.07,0);
 const h=new THREE.Mesh(new THREE.SphereGeometry(.23,10,8),mat(skin,.8));h.position.y=1.62;h.castShadow=true;g.add(h);
 const legs=[-1,1].map(s=>{const l=new THREE.Mesh(legG,mat(pants,.8));l.position.set(s*.16,.75,0);l.castShadow=true;g.add(l);return l});
 const arms=[-1,1].map(s=>{const a=new THREE.Mesh(armG,mat(shirt,.8));a.position.set(s*.42,1.4,0);a.castShadow=true;g.add(a);return a});
 scene.add(g);return{g,legs,arms,ph:rnd(0,6)};
}
function pose(h,m,ph,fast){const s=m?Math.sin(ph)*.6*(fast?1.2:1):0;h.legs[0].rotation.x=s;h.legs[1].rotation.x=-s;h.arms[0].rotation.x=-s;h.arms[1].rotation.x=s}
const shirts=[0xe8a27a,0x5f8fca,0xd35c4c,0xe0d7b6,0x7e64ad,0x4c9c76,0xe1b84e],skins=[0xe8bd98,0xb87952,0x8b5a3c,0xf0d0af];
const PED_MAX=190;
for(let i=0;i<PED_MAX;i++){
 const n=human(pick(shirts),pick([0x242e3c,0x3b3b3b,0x4a5a7a]),pick(skins));
 n.kind='ped';n.side=Math.random()<.5?1:-1;n.spd=rnd(1.1,1.7);n.state='walk';n.hp=100;n.on=true;n.t=0;n.cd=0;n.a=0;
 randPlace(n);G.peds.push(n);
}
function respawnPed(n){randPlace(n,70);n.state='walk';n.hp=100;n.t=0;n.g.rotation.x=0;n.on=true}
G.panicNear=(x,z,r,ex)=>{for(const m of G.peds)if(m!==ex&&m.on&&m.state==='walk'&&Math.hypot(m.g.position.x-x,m.g.position.z-z)<r&&Math.random()<.7){m.state='flee';m.t=0;m.fx=x;m.fz=z;m.fa=null}};
G.hurtPed=(n,dmg)=>{
 if(n.state==='dead')return;n.hp-=dmg;const p=n.g.position;
 if(n.hp<=0){n.state='dead';n.t=0;n.g.rotation.x=-Math.PI/2;p.y=.3;G.panicNear(p.x,p.z,30,n);return}
 n.t=0;n.cd=0;n.fx=pl.position.x;n.fz=pl.position.z;n.fa=null;
 n.state=(Math.random()<.35||n.state==='fight')?'fight':'flee';G.panicNear(p.x,p.z,15,n);
};
function updPed(n,dt){
 const p=n.g.position,tp=G.activeVehicle?G.activeVehicle.g.position:pl.position;
 if(n.state==='walk'){follow(n,dt,n.spd);n.g.rotation.y=n.a;n.ph+=dt*n.spd*6;pose(n,true,n.ph,false);return}
 if(n.state==='dead'){n.t+=dt;if(n.t>12)respawnPed(n);return}
 n.t+=dt;let tx,tz,sp;
 if(n.state==='flee'){
  if(n.t>5.5){resume(n);return}
  tx=p.x-(n.fx-p.x);tz=p.z-(n.fz-p.z);sp=5.5;
 }else{ // fight: chase the player and punch
  if(n.t>14||Math.hypot(tp.x-p.x,tp.z-p.z)>38||G.dead){resume(n);return}
  tx=tp.x;tz=tp.z;sp=3.6;
 }
 let ang=n.fa!=null?n.fa:Math.atan2(tx-p.x,tz-p.z);
 const d=Math.hypot(tx-p.x,tz-p.z);
 if(n.state==='fight'&&d<1.4){
  n.cd-=dt;n.a=ang;if(n.cd<=0){n.cd=1;G.hurt(7);n.sw=.25}
 }else{
  const nx=p.x+Math.sin(ang)*sp*dt,nz=p.z+Math.cos(ang)*sp*dt;
  if(G.hit(nx,nz,.4)){n.fa=ang+(Math.random()<.5?1.3:-1.3)}else{p.x=nx;p.z=nz;n.fa=null}
  n.a=ang;
 }
 const gy=G.groundY(p.x,p.z);p.y+=(gy-p.y)*Math.min(1,dt*8);
 n.g.rotation.y=n.a;n.ph+=dt*9;pose(n,true,n.ph,true);
 if(n.sw>0){n.sw-=dt;n.arms[1].rotation.x=-1.5}
}

// ---------- player
const pRig=human(0x1668d4,0x242e3c,0xc9946b),pl=G.player=pRig.g,P=G.pl={vy:0,h:0,ph:0,y:0,cd:0,punch:0,recoil:0};
const gun=bx(pRig.arms[1],.07,.12,.34,mat(0x1c1f22,.4),0,-.6,.14);gun.visible=false;
G.tracers=[];G.hp=100;G.lastHurt=99;G.flash=0;G.deadT=0;
G.hurt=d=>{if(G.dead||d<=0)return;G.hp=Math.max(0,G.hp-d);G.lastHurt=0;G.flash=1;if(G.hp<=0){G.dead=true;G.deadT=0}};
G.respawn=()=>{
 if(G.activeVehicle)G.toggleVehicle();
 pl.position.set(-6.6,.15,20);P.y=.15;P.vy=0;G.camYaw=0;pl.visible=!G.fp;
};
G.respawn();
G.toggleVehicle=()=>{
 const av=G.activeVehicle;
 if(av){
  const p=av.g.position,c=Math.cos(av.a),s=Math.sin(av.a);let sp=null;
  for(const sd of [1,-1])if(!sp){const x=p.x+c*sd*(av.w/2+1.3),z=p.z-s*sd*(av.w/2+1.3);if(!G.hit(x,z,.5))sp=[x,z]}
  if(!sp)sp=[p.x-s*(av.len/2+1.5),p.z-c*(av.len/2+1.5)];
  pl.position.set(sp[0],G.groundY(sp[0],sp[1]),sp[1]);P.y=pl.position.y;P.vy=0;P.h=av.a;
  av.speed=0;G.activeVehicle=null;pl.visible=!G.fp;G.refreshLights();updSpots(null);G.toast('Gaadi se utar gaye');return;
 }
 let best=null,bd=6;
 for(const v of G.vehicles){const d=Math.hypot(v.g.position.x-pl.position.x,v.g.position.z-pl.position.z)-v.len*.25;if(d<bd){bd=d;best=v}}
 if(!best){G.toast('Gaadi ke paas jao, phir F dabao');return}
 G.activeVehicle=best;best.ai=false;best.parked=false;best.speed=0;pl.visible=false;G.refreshLights();
 G.toast(best.engine?best.type.toUpperCase()+' mein baith gaye':'Engine band hai — V dabao start karne ke liye');
};
G.toggleEngine=()=>{const v=G.activeVehicle;if(!v){G.toast('Pehle gaadi mein baitho (F)');return}v.engine=!v.engine;G.toast(v.engine?'Engine ON':'Engine OFF');G.engineEvt=v.engine?1:-1};
G.toggleLights=()=>{const v=G.activeVehicle;if(!v){G.toast('Pehle gaadi mein baitho (F)');return}v.lo=!v.lit;G.refreshLights();G.toast(v.lit?'Headlights ON':'Headlights OFF')};
G.cycleWeapon=()=>{if(G.activeVehicle)return;G.weapon=(G.weapon+1)%2;gun.visible=G.weapon===1;G.toast(G.weapon?'Pistol':'Fists')};

function shoot(){
 const cam=G.camera,o=cam.position.clone(),d=new THREE.Vector3();cam.getWorldDirection(d);
 let end=[o.x+d.x*90,o.y+d.y*90,o.z+d.z*90],hit=null;
 for(let t=2.5;t<90&&!hit;t+=.8){
  const x=o.x+d.x*t,y=o.y+d.y*t,z=o.z+d.z*t;
  if(y<.05){end=[x,0.05,z];break}
  const b=G.bAt(x,z,0);if(b&&y<b.h){end=[x,y,z];break}
  for(const n of G.peds){
   if(!n.on||n.state==='dead')continue;const q=n.g.position;
   if((q.x-x)**2+(q.z-z)**2<.3&&y>q.y&&y<q.y+1.9){hit=n;end=[x,y,z];break}
  }
 }
 const sx=Math.sin(P.h),cz=Math.cos(P.h),from=new THREE.Vector3(pl.position.x+sx*.6,pl.position.y+1.2,pl.position.z+cz*.6);
 const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([from,new THREE.Vector3(end[0],end[1],end[2])]),new THREE.LineBasicMaterial({color:0xffe28a}));
 scene.add(line);G.tracers.push({m:line,t:.06});
 G.panicNear(pl.position.x,pl.position.z,22);
 if(hit)G.hurtPed(hit,50);
}
G.attack=()=>{
 if(G.activeVehicle||G.dead||!G.started||P.cd>0)return;
 if(G.weapon===0){
  P.cd=.45;P.punch=.25;const sx=Math.sin(P.h),cz=Math.cos(P.h);
  for(const n of G.peds){
   if(!n.on||n.state==='dead')continue;
   const dx=n.g.position.x-pl.position.x,dz=n.g.position.z-pl.position.z,d=Math.hypot(dx,dz);
   if(d<2&&(dx*sx+dz*cz)/(d||1)>.35){G.hurtPed(n,34);break}
  }
 }else{P.cd=.28;P.recoil=.15;shoot()}
};

function footBlocked(x,z){
 if(G.hit(x,z,.5))return true;
 for(const v of G.vehicles){
  const dx=x-v.g.position.x,dz=z-v.g.position.z,s=Math.sin(v.a),c=Math.cos(v.a);
  if(Math.abs(dx*s+dz*c)<v.len/2+.4&&Math.abs(dx*c-dz*s)<v.w/2+.4&&Math.abs(pl.position.y-v.g.position.y)<2)return true;
 }
 return false;
}
function walk(dt){
 const k=G.keys,f=(k.w||k.arrowup?1:0)-(k.s||k.arrowdown?1:0),s=(k.d||k.arrowright?1:0)-(k.a||k.arrowleft?1:0),moving=!!(f||s);
 if(moving){
  const m=Math.hypot(f,s),sp=k.shift?8.5:4.4,y=G.camYaw;
  const dx=(Math.sin(y)*f-Math.cos(y)*s)/m*sp*dt,dz=(Math.cos(y)*f+Math.sin(y)*s)/m*sp*dt,p=pl.position;
  if(!footBlocked(p.x+dx,p.z))p.x+=dx;
  if(!footBlocked(p.x,p.z+dz))p.z+=dz;
  P.h=(G.fp||G.weapon===1)?y:G.lerpAng(P.h,Math.atan2(dx,dz),Math.min(1,dt*12));
  P.ph+=dt*(k.shift?15:10);
 }else if(G.fp||G.weapon===1)P.h=G.camYaw;
 const gy=G.groundY(pl.position.x,pl.position.z);
 if(k[' ']&&P.y<=gy+.05)P.vy=6.5;
 P.vy-=18*dt;P.y+=P.vy*dt;if(P.y<=gy){P.y=gy;P.vy=0}
 pl.position.y=P.y;pl.rotation.y=P.h;pose(pRig,moving&&P.y<=gy+.05,P.ph,k.shift);
 if(G.weapon===1)pRig.arms[1].rotation.x=-1.5-P.recoil*4;
 if(P.punch>0)pRig.arms[1].rotation.x=-1.6*Math.sin((1-P.punch/.25)*Math.PI);
}
let crashCd=0;
function blocked(v,x,z,a){
 const sa=Math.sin(a),ca=Math.cos(a),h=v.len*.3;
 for(const o of [-h,h])if(G.hit(x+sa*o,z+ca*o,v.w*.5+.1))return true;
 for(const u of G.vehicles){
  if(u===v||Math.abs(u.g.position.y-v.g.position.y)>2.5)continue;
  const dx=u.g.position.x-x,dz=u.g.position.z-z;
  if(Math.abs(dx*sa+dz*ca)<(v.len+u.len)*.46&&Math.abs(dx*ca-dz*sa)<(v.w+u.w)*.5)return true;
 }
 return false;
}
function drive(v,dt){
 const k=G.keys,thr=v.engine?(k.w||k.arrowup?1:0)-(k.s||k.arrowdown?1:0):0,st=(k.a||k.arrowleft?1:0)-(k.d||k.arrowright?1:0);
 if(thr>0)v.speed+=(v.speed<0?24:(k.shift?19:13))*dt;
 else if(thr<0)v.speed-=(v.speed>0?24:8)*dt;
 else v.speed*=Math.pow(v.engine?.45:.3,dt);
 if(k[' '])v.speed*=Math.pow(.04,dt);
 v.speed=clamp(v.speed,-7,v.max*(k.shift?1.25:1));
 const sa=Math.abs(v.speed);
 v.a+=st*dt*Math.min(1.7,.4+sa/10)*clamp(v.speed/4,-1,1)*(sa>20?20/sa:1)*(v.len>7?.6:1);
 const nx=v.g.position.x+Math.sin(v.a)*v.speed*dt,nz=v.g.position.z+Math.cos(v.a)*v.speed*dt;
 if(!blocked(v,nx,nz,v.a)){v.g.position.x=nx;v.g.position.z=nz}
 else{if(sa>6&&crashCd<=0){G.toast('Crash!');crashCd=1;G.hurt(Math.min(40,(sa-6)*1.6))}v.speed*=-.25}
 const gy=G.groundY(v.g.position.x,v.g.position.z)+.06;v.g.position.y+=(gy-v.g.position.y)*Math.min(1,dt*10);
 if(sa>5){
  const sn=Math.sin(v.a),cs=Math.cos(v.a);
  for(const n of G.peds){
   if(!n.on||n.state==='dead')continue;
   const dx=n.g.position.x-v.g.position.x,dz=n.g.position.z-v.g.position.z;
   if(Math.abs(dx*sn+dz*cs)<v.len/2+.5&&Math.abs(dx*cs-dz*sn)<v.w/2+.4&&Math.abs(n.g.position.y-v.g.position.y)<1.6){G.hurtPed(n,200);v.speed*=.9}
  }
 }
 pl.position.copy(v.g.position);
}
G.update=dt=>{
 crashCd-=dt;P.cd-=dt;P.punch-=dt;P.recoil-=dt;G.lastHurt+=dt;
 const av=G.activeVehicle,pp=pl.position;
 for(const v of G.vehicles){
  if(v.ai&&v!==av)aiCar(v,dt);
  const q=v.g.position;v.g.rotation.y=v.a;v.g.visible=(q.x-pp.x)**2+(q.z-pp.z)**2<520*520;
 }
 const lim=G.pedLimit===undefined?PED_MAX:G.pedLimit;
 G.peds.forEach((n,i)=>{
  if(i>=lim){if(n.on){n.on=false;n.g.visible=false;n.state='walk';n.g.rotation.x=0}return}
  if(!n.on)respawnPed(n);
  updPed(n,dt);const q=n.g.position;n.g.visible=(q.x-pp.x)**2+(q.z-pp.z)**2<260*260;
 });
 for(let i=G.tracers.length-1;i>=0;i--){const t=G.tracers[i];t.t-=dt;if(t.t<=0){scene.remove(t.m);t.m.geometry.dispose();G.tracers.splice(i,1)}}
 G.flash=Math.max(0,G.flash-dt*1.6);
 if(G.dead){
  G.deadT+=dt;
  if(G.deadT>3.5){G.hp=100;G.dead=false;G.money=Math.max(0,G.money-100);G.respawn();G.toast('Hospital bill: -$100')}
 }else if(G.hp<60&&G.lastHurt>6)G.hp=Math.min(60,G.hp+2*dt);
 if(!G.started){updSpots(null);return}
 if(!G.dead){if(av)drive(av,dt);else walk(dt)}
 updSpots(G.activeVehicle);
};
})();
