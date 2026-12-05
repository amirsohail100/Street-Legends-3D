// Buildings (towers, shops, stores, markets, houses, parks), trees, street lights, mountains
(function(){
const {scene,rnd,pick}=G,{M,po,ctex,mergeBoxes,inst}=G.u;
const winTex=ctex(64,64,x=>{x.fillStyle='#fff';x.fillRect(0,0,64,64);x.fillStyle='#6a8ea1';x.fillRect(12,14,40,32);x.fillStyle='#9cc0d0';x.fillRect(12,14,40,9)});
const winEm=ctex(64,64,x=>{x.fillStyle='#000';x.fillRect(0,0,64,64);x.fillStyle='#ffd27a';x.fillRect(12,14,40,32)});
const winMat=new THREE.MeshStandardMaterial({map:winTex,vertexColors:true,roughness:.7,emissive:0xffffff,emissiveMap:winEm,emissiveIntensity:0});
const palette=[0x9caab0,0xc8b9a1,0x7f95a3,0xd3d1c5,0x8da198,0xaaa9b5,0xd1b58c,0xb98f84],
 bright=[0xe0443a,0x2e86d1,0xf2c230,0x3fae6e,0xe0762e,0x8e5bc9,0xf08aa0],roofs=[0x8a3b2e,0x5b4a3c,0x3f4f5f,0x6f2f2f];
const win=[],flat=[],trees=[],blockCols=[],blocks=[];

for(let bx=-8;bx<8;bx++)for(let bz=-8;bz<8;bz++){
 const cx=bx*40+20,cz=bz*40+20,dist=Math.hypot(cx,cz),cell=G.cells[bx+','+bz]=[],r=Math.random();
 const type=dist<130?'down':dist>270?(r<.5?'res':r<.62?'park':'shop'):(r<.12?'park':r<.2?'market':'shop');
 blocks.push([cx,cz]);
 blockCols.push(type==='park'?0x5f9a55:type==='market'?0xb9ad98:type==='res'?0x86a37a:0x9a9a92);
 const add=(x,z,w,d,h,col)=>{const b={x,z,w,d,h};cell.push(b);G.buildings.push(b);win.push({w,h,d,x,y:h/2,z,color:col});return b};
 const fl=(w,h,d,x,y,z,col)=>flat.push({w,h,d,x,y,z,color:col});
 if(type==='park'){
  G.parks.push([cx,cz]);for(let i=0;i<9;i++)trees.push([cx+rnd(-11,11),cz+rnd(-11,11),rnd(.9,1.4)]);continue;
 }
 if(type==='down'){
  for(const sx of [-1,1])for(const sz of [-1,1]){
   if(Math.random()<.05)continue;
   const w=rnd(8.5,11.5),d=rnd(8.5,11.5),h=Math.max(22,rnd(30,90)*(1.25-dist/220)),x=cx+sx*7,z=cz+sz*7;
   add(x,z,w,d,h,pick(palette));fl(w*.6,3,d*.6,x,h+1.5,z,0x4d5860);
  }
 }else if(type==='shop'){
  for(const sx of [-1,1])for(const sz of [-1,1]){
   if(Math.random()<.08)continue;
   const k=Math.random();
   if(k<.45){ // small shop with awning, sign and roof cap
    const w=rnd(6,8.5),d=rnd(6,8.5),h=rnd(4,7),x=cx+sx*7+rnd(-1.4,1.4),z=cz+sz*7+rnd(-1.4,1.4),c=pick(bright);
    add(x,z,w,d,h,pick(palette));
    fl(1.6,.25,d*.85,x+sx*(w/2+.8),3,z,c);fl(.3,.9,d*.6,x+sx*(w/2+.1),h-.6,z,c);fl(w+.3,.3,d+.3,x,h+.15,z,0x444b50);
   }else if(k<.7){ // big-box store
    const w=rnd(10,11.5),d=rnd(10,11.5),h=rnd(7,11),x=cx+sx*6.5,z=cz+sz*6.5;
    add(x,z,w,d,h,pick(palette));fl(w+.2,1.6,.4,x,h-1,z+sz*(d/2+.1),pick(bright));fl(w+.3,.4,d+.3,x,h+.2,z,0x3b4349);
   }else{ // mid-rise
    const w=rnd(8,10),d=rnd(8,10),h=rnd(12,22),x=cx+sx*7,z=cz+sz*7;
    add(x,z,w,d,h,pick(palette));fl(w*.5,1.6,d*.5,x,h+.8,z,0x56636a);
   }
  }
 }else if(type==='res'){
  for(const sx of [-1,1])for(const sz of [-1,1]){
   const w=rnd(6,8),d=rnd(6,8),h=rnd(3.4,5),x=cx+sx*7,z=cz+sz*7;
   add(x,z,w,d,h,pick([0xe8dcc6,0xd9c3a0,0xc7d3cf,0xe6c7bd]));fl(w+.6,.9,d+.6,x,h+.45,z,pick(roofs));
   trees.push([x+sx*-4.2,z+sz*-4.2,rnd(.6,.9)]);
  }
 }else{ // market: rows of stalls with coloured awnings
  for(const ix of [-9,-4.5,0,4.5,9])for(const iz of [-9,-5,5,9]){
   if(Math.random()<.15)continue;
   const x=cx+ix,z=cz+iz,c=pick(bright);
   add(x,z,3.2,2.4,2.2,0xb59a72);fl(3.8,.2,3,x,2.4,z,c);
   if(Math.random()<.5)fl(.8,.7,.8,x+2.3,.35,z,0x8a6a3a);
  }
 }
 if(type!=='market')for(const s of [-1,1])for(const t of [-9,0,9]){
  if(Math.random()<.4)trees.push([cx+s*13.3,cz+t,rnd(.7,1)]);
  if(Math.random()<.4)trees.push([cx+t,cz+s*13.3,rnd(.7,1)]);
 }
}
mergeBoxes(win,winMat);
mergeBoxes(flat,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8}));
// rounded block slabs (instanced, per-block colour)
const sh=new THREE.Shape(),R=5,H=14;
sh.moveTo(-H+R,-H);sh.lineTo(H-R,-H);sh.quadraticCurveTo(H,-H,H,-H+R);sh.lineTo(H,H-R);sh.quadraticCurveTo(H,H,H-R,H);
sh.lineTo(-H+R,H);sh.quadraticCurveTo(-H,H,-H,H-R);sh.lineTo(-H,-H+R);sh.quadraticCurveTo(-H,-H,-H+R,-H);
const slabG=new THREE.ExtrudeGeometry(sh,{depth:.15,bevelEnabled:false,curveSegments:6});slabG.rotateX(-Math.PI/2);
const slabs=new THREE.InstancedMesh(slabG,M(0xffffff,1),blocks.length),dm=new THREE.Object3D(),cc=new THREE.Color();
blocks.forEach((b,i)=>{dm.position.set(b[0],0,b[1]);dm.updateMatrix();slabs.setMatrixAt(i,dm.matrix);cc.setHex(blockCols[i]);slabs.setColorAt(i,cc)});
slabs.receiveShadow=true;scene.add(slabs);
// outskirts: scattered trees
const L=G.lakes;
for(let i=0,n=0;i<4000&&n<1800;i++){
 const x=rnd(-800,680),z=rnd(-800,800),r=Math.hypot(x,z);
 if(Math.abs(x)<345&&Math.abs(z)<345)continue;
 if(Math.abs(r-520)<18||Math.abs(x)<12||Math.abs(z)<12||Math.abs(Math.abs(x)-Math.abs(z))<14&&r<400)continue;
 if(Math.abs(z-G.riverZ(x))<G.RW+9||x>670)continue;
 if(L.some(l=>((x-l.x)/(l.rx+14))**2+((z-l.z)/(l.rz+14))**2<1))continue;
 trees.push([x,z,rnd(.9,1.8)]);n++;
}
const trunkG=new THREE.CylinderGeometry(.18,.25,2).translate(0,1,0),crownG=new THREE.IcosahedronGeometry(1.5,1).translate(0,3.2,0);
inst(trunkG,M(0x634a32),trees,(d,t)=>{d.position.set(t[0],.1,t[1]);d.scale.setScalar(t[2])});
inst(crownG,M(0x32734c),trees,(d,t)=>{d.position.set(t[0],.1,t[1]);d.scale.setScalar(t[2]);d.rotation.y=t[0]});
// street lights along every road (both sides) + ground glow at night
const lamps=[];
for(const e of G.E){
 const put=s=>{const p=G.ptAt(e,1,s,0);for(const sd of [-1,1])lamps.push([p.x+p.tz*sd*(e.half+.9),p.y,p.z-p.tx*sd*(e.half+.9)])};
 if(e.grid)put(e.len/2);else for(let s=e.trimA+8;s<e.len-e.trimB-6;s+=26)put(s);
}
const bulbMat=new THREE.MeshBasicMaterial({color:0x777777}),glowMat=new THREE.MeshBasicMaterial({color:0xffd890,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false});
inst(new THREE.CylinderGeometry(.08,.1,6).translate(0,3,0),M(0x4a5057),lamps,(d,l)=>d.position.set(l[0],l[1],l[2]),false);
inst(new THREE.SphereGeometry(.3,8,6).translate(0,6.1,0),bulbMat,lamps,(d,l)=>d.position.set(l[0],l[1],l[2]),false);
inst(new THREE.CircleGeometry(6.5,14).rotateX(-Math.PI/2),glowMat,lamps,(d,l)=>d.position.set(l[0],l[1]+.2,l[2]),false);
G.setNight=k=>{winMat.emissiveIntensity=k*1.1;bulbMat.color.setHex(k>.5?0xffe9a8:0x777777);glowMat.opacity=k*.2};
// mountains ring (instanced cones + snow caps)
const mts=[];
for(let i=0;i<110;i++){
 const a=rnd(0,Math.PI*2),r=rnd(980,1600),x=Math.cos(a)*r,z=Math.sin(a)*r;
 if(x>640)continue;mts.push([x,z,rnd(150,340),rnd(130,400)]);
}
const mG=new THREE.ConeGeometry(1,1,7).translate(0,.5,0);
const mm=inst(mG,M(0xffffff,1),mts,(d,m)=>{d.position.set(m[0],0,m[1]);d.scale.set(m[2],m[3],m[2]);d.rotation.y=m[0]},false);
mts.forEach((m,i)=>mm.setColorAt(i,cc.setHex(pick([0x66756a,0x74806f,0x7b7f7d]))));
inst(mG,M(0xf2f5f7,.8),mts,(d,m)=>{d.position.set(m[0],m[3]*.68,m[1]);d.scale.set(m[2]*.32,m[3]*.32,m[2]*.32);d.rotation.y=m[0]},false);
})();
