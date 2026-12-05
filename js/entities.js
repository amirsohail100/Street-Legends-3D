// Vehicles, pedestrians, player, traffic AI and driving physics
(function(){
const {rnd,clamp,pick,scene}=G;
const mats={},mat=(c,r=.5)=>mats[c+'_'+r]||(mats[c+'_'+r]=new THREE.MeshStandardMaterial({color:c,roughness:r}));
const boxG=new THREE.BoxGeometry(1,1,1),wheelG=new THREE.CylinderGeometry(.38,.38,.26,14).rotateZ(Math.PI/2);
const legG=new THREE.BoxGeometry(.2,.7,.22).translate(0,-.35,0),armG=new THREE.BoxGeometry(.16,.6,.18).translate(0,-.3,0);
const glass=mat(0x6fb2cc,.2),rubber=mat(0x15181b,.9),lampM=new THREE.MeshBasicMaterial({color:0xfff0bf}),tailM=new THREE.MeshBasicMaterial({color:0xff3030});
function bx(p,w,h,d,m,x,y,z){const o=new THREE.Mesh(boxG,m);o.scale.set(w,h,d);o.position.set(x,y,z);o.castShadow=true;p.add(o);return o}

// ---------- grid helpers (roads every 40 units, indices -8..8)
const lane=(a,off,road)=>Math.abs(Math.cos(a))>.5?road*40+off*Math.cos(a):road*40-off*Math.sin(a);
const dirSign=a=>Math.abs(Math.cos(a))>.5?Math.sign(Math.cos(a)):Math.sign(Math.sin(a));
function place(o,off,along){
 const road=Math.round(rnd(-8,8)),axisZ=Math.random()<.5,s=Math.random()<.5?1:-1;
 const a=axisZ?(s>0?0:Math.PI):(s>0?Math.PI/2:-Math.PI/2),al=along!==undefined?along:rnd(-300,300);
 o.road=road;o.node=s>0?Math.floor(al/40)+1:Math.ceil(al/40)-1;o.a=o.ta=a;
 const pc=lane(a,off,road);o.g.position.set(axisZ?pc:al,0,axisZ?al:pc);
}
function gridStep(o,dt,sp,off){
 const p=o.g.position;o.a=G.lerpAng(o.a,o.ta,Math.min(1,dt*3));
 p.x+=Math.sin(o.a)*sp*dt;p.z+=Math.cos(o.a)*sp*dt;
 const tz=Math.abs(Math.cos(o.ta))>.5,sg=dirSign(o.ta),along=tz?p.z:p.x;
 if((along-o.node*40)*sg>=0){ // at an intersection: go straight or turn
  const opts=[];
  if(Math.abs(o.node+sg)<=8)opts.push({a:o.ta,road:o.road,node:o.node+sg,w:3});
  for(const t of [1,-1]){const na=o.ta+t*Math.PI/2,ns=dirSign(na);if(Math.abs(o.road+ns)<=8)opts.push({a:na,road:o.node,node:o.road+ns,w:1})}
  let r=Math.random()*opts.reduce((s,x)=>s+x.w,0),c=opts[0];for(const x of opts){r-=x.w;if(r<=0){c=x;break}}
  o.ta=c.a;o.road=c.road;o.node=c.node;
 }
 const pc=lane(o.ta,off,o.road),k=Math.min(1,dt*2.5);
 if(Math.abs(Math.cos(o.ta))>.5)p.x+=(pc-p.x)*k;else p.z+=(pc-p.z)*k;
}

// ---------- vehicles
function makeCar(type,color){
 const sp=type==='sport',su=type==='suv',len=sp?4.1:4.6,w=su?2.05:1.9,bh=su?.95:.68,m=mat(color,.35),g=new THREE.Group();
 bx(g,w,bh,len,m,0,.3+bh/2,0);
 bx(g,w*.84,su?.85:.62,len*(sp?.42:.5),glass,0,.3+bh+(su?.42:.3),sp?-.35:-.25);
 for(const sx of [-1,1])for(const sz of [-1,1]){const wh=new THREE.Mesh(wheelG,rubber);wh.position.set(sx*w/2,.38,sz*len*.31);wh.castShadow=true;g.add(wh)}
 for(const sx of [-1,1]){bx(g,.34,.16,.06,lampM,sx*.6,.62,len/2);bx(g,.34,.16,.06,tailM,sx*.6,.62,-len/2)}
 scene.add(g);
 const v={g,type,len,w,speed:0,a:0,ta:0,ai:false,cruise:rnd(7,11),wait:0,pass:0,road:0,node:0};G.vehicles.push(v);return v;
}
const colors=[0xe44b42,0x2384c6,0xf0c643,0xeeeeee,0x2d343b,0x39a67b,0x9b62c5,0xef8547,0x17232a,0xb8c2cc];
const typeOf=()=>{const r=Math.random();return r<.2?'suv':r<.4?'sport':'sedan'};
for(let i=0;i<46;i++){const v=makeCar(typeOf(),colors[i%colors.length]);place(v,2.4);v.ai=true}
for(let i=0;i<24;i++){const v=makeCar(typeOf(),pick(colors));place(v,5.1,Math.floor(rnd(-8,8))*40+rnd(12,28))}
const starter=makeCar('sport',0xe44b42);starter.a=Math.PI;starter.g.position.set(-5.1,0,16);

function aiCar(v,dt){
 const p=v.g.position,fx=Math.sin(v.a),fz=Math.cos(v.a);let want=v.cruise;
 const chk=(q,r)=>{const dx=q.x-p.x,dz=q.z-p.z,f=dx*fx+dz*fz;if(f>0&&f<11&&Math.abs(dx*fz-dz*fx)<r)want=Math.min(want,Math.max(0,(f-5.2)*1.4))};
 if(v.pass>0)v.pass-=dt;else{
  for(const o of G.vehicles)if(o!==v)chk(o.g.position,2.1);
  for(const n of G.peds)chk(n.g.position,1.6);
 }
 if(want<.5){v.wait+=dt;if(v.wait>4){v.pass=2.5;v.wait=0}}else v.wait=0;
 v.speed+=(want-v.speed)*Math.min(1,dt*(want<v.speed?5:1));
 gridStep(v,dt,v.speed,2.4);
}

// ---------- humans
function human(shirt,pants,skin){
 const g=new THREE.Group();bx(g,.6,.7,.34,mat(shirt,.8),0,1.07,0);
 const h=new THREE.Mesh(new THREE.SphereGeometry(.23,10,8),mat(skin,.8));h.position.y=1.62;h.castShadow=true;g.add(h);
 const legs=[-1,1].map(s=>{const l=new THREE.Mesh(legG,mat(pants,.8));l.position.set(s*.16,.75,0);l.castShadow=true;g.add(l);return l});
 const arms=[-1,1].map(s=>{const a=new THREE.Mesh(armG,mat(shirt,.8));a.position.set(s*.42,1.4,0);a.castShadow=true;g.add(a);return a});
 scene.add(g);return{g,legs,arms,ph:rnd(0,6)};
}
const shirts=[0xe8a27a,0x5f8fca,0xd35c4c,0xe0d7b6,0x7e64ad,0x4c9c76,0xe1b84e],skins=[0xe8bd98,0xb87952,0x8b5a3c,0xf0d0af];
for(let i=0;i<90;i++){
 const n=human(pick(shirts),pick([0x242e3c,0x3b3b3b,0x4a5a7a]),pick(skins));
 n.side=(Math.random()<.5?1:-1)*6.6;place(n,n.side);n.spd=rnd(1.1,1.7);G.peds.push(n);
}
const pRig=human(0x1668d4,0x242e3c,0xc9946b),pl=G.player=pRig.g;
const P=G.pl={vy:0,h:0,ph:0,y:0};
function pose(h,m,ph,fast){const s=m?Math.sin(ph)*.6*(fast?1.2:1):0;h.legs[0].rotation.x=s;h.legs[1].rotation.x=-s;h.arms[0].rotation.x=-s;h.arms[1].rotation.x=s}

G.respawn=()=>{
 const av=G.activeVehicle;if(av)G.toggleVehicle();
 pl.position.set(-6.6,.15,8);P.y=.15;P.vy=0;G.camYaw=0;pl.visible=true;
};
G.respawn();

G.toggleVehicle=()=>{
 const av=G.activeVehicle;
 if(av){
  const p=av.g.position,c=Math.cos(av.a),s=Math.sin(av.a);let sp=null;
  for(const sd of [1,-1])if(!sp){const x=p.x+c*sd*2.4,z=p.z-s*sd*2.4;if(!G.hit(x,z,.5))sp=[x,z]}
  if(!sp)sp=[p.x-s*3.6,p.z-c*3.6];
  pl.position.set(sp[0],G.groundY(sp[0],sp[1]),sp[1]);P.y=pl.position.y;P.vy=0;P.h=av.a;
  av.speed=0;G.activeVehicle=null;pl.visible=!G.fp;G.toast('Gaadi se utar gaye');return;
 }
 let best=null,bd=5.5;
 for(const v of G.vehicles){const d=Math.hypot(v.g.position.x-pl.position.x,v.g.position.z-pl.position.z);if(d<bd){bd=d;best=v}}
 if(!best){G.toast('Gaadi ke paas jao, phir F dabao');return}
 G.activeVehicle=best;best.ai=false;best.speed=0;pl.visible=false;G.toast(best.type.toUpperCase()+' mein baith gaye — drive karo!');
};

function footBlocked(x,z){
 if(G.hit(x,z,.5))return true;
 for(const v of G.vehicles){
  const dx=x-v.g.position.x,dz=z-v.g.position.z,s=Math.sin(v.a),c=Math.cos(v.a);
  if(Math.abs(dx*s+dz*c)<v.len/2+.4&&Math.abs(dx*c-dz*s)<v.w/2+.4)return true;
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
  P.h=G.fp?y:G.lerpAng(P.h,Math.atan2(dx,dz),Math.min(1,dt*12));
  P.ph+=dt*(k.shift?15:10);
 }else if(G.fp)P.h=G.camYaw;
 const gy=G.groundY(pl.position.x,pl.position.z);
 if(k[' ']&&P.y<=gy+.01)P.vy=6.5;
 P.vy-=18*dt;P.y+=P.vy*dt;if(P.y<=gy){P.y=gy;P.vy=0}
 pl.position.y=P.y;pl.rotation.y=P.h;pose(pRig,moving&&P.y<=gy+.05,P.ph,k.shift);
}
let crashCd=0;
function blocked(v,x,z,a){
 const sa=Math.sin(a),ca=Math.cos(a);
 for(const o of [-1.3,1.3])if(G.hit(x+sa*o,z+ca*o,1.0))return true;
 for(const u of G.vehicles){
  if(u===v)continue;const dx=u.g.position.x-x,dz=u.g.position.z-z;
  if(Math.abs(dx*sa+dz*ca)<4.0&&Math.abs(dx*ca-dz*sa)<1.85)return true;
 }
 return false;
}
function drive(v,dt){
 const k=G.keys,thr=(k.w||k.arrowup?1:0)-(k.s||k.arrowdown?1:0),st=(k.a||k.arrowleft?1:0)-(k.d||k.arrowright?1:0);
 if(thr>0)v.speed+=(v.speed<0?24:(k.shift?19:13))*dt;
 else if(thr<0)v.speed-=(v.speed>0?24:8)*dt;
 else v.speed*=Math.pow(.45,dt);
 if(k[' '])v.speed*=Math.pow(.04,dt);
 v.speed=clamp(v.speed,-7,k.shift?34:24);
 const sa=Math.abs(v.speed);
 v.a+=st*dt*Math.min(1.7,.4+sa/10)*clamp(v.speed/4,-1,1)*(sa>20?20/sa:1);
 const nx=v.g.position.x+Math.sin(v.a)*v.speed*dt,nz=v.g.position.z+Math.cos(v.a)*v.speed*dt;
 if(!blocked(v,nx,nz,v.a)){v.g.position.x=nx;v.g.position.z=nz}
 else{if(sa>6&&crashCd<=0){G.toast('Crash!');crashCd=1}v.speed*=-.25}
 pl.position.copy(v.g.position);
}
G.update=dt=>{
 crashCd-=dt;const av=G.activeVehicle;
 for(const v of G.vehicles){
  if(v.ai&&v!==av)aiCar(v,dt);
  const p=v.g.position;p.y=Math.max(.09,G.groundY(p.x,p.z));v.g.rotation.y=v.a;
 }
 for(const n of G.peds){
  gridStep(n,dt,n.spd,n.side);n.ph+=dt*n.spd*6;
  n.g.position.y=.15;n.g.rotation.y=n.a;pose(n,true,n.ph,false);
 }
 if(!G.started)return;
 if(av)drive(av,dt);else walk(dt);
};
})();
