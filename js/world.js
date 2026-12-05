// Renderer, lights, city, water, collision queries
(function(){
const rnd=G.rnd;
const renderer=G.renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputEncoding=THREE.sRGBEncoding;
document.getElementById('game').appendChild(renderer.domElement);
const scene=G.scene=new THREE.Scene();scene.background=new THREE.Color(0x8fc6e8);scene.fog=new THREE.Fog(0x8fc6e8,120,650);
G.camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.3,1000);
G.hemi=new THREE.HemisphereLight(0xdff1ff,0x586052,.9);scene.add(G.hemi);
const sun=G.sun=new THREE.DirectionalLight(0xfff0d7,.95);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
const sc=sun.shadow.camera;sc.left=sc.bottom=-70;sc.right=sc.top=70;sc.near=1;sc.far=500;sun.shadow.bias=-.0005;scene.add(sun,sun.target);

const M=(c,r=.9)=>new THREE.MeshStandardMaterial({color:c,roughness:r});
const po=(m,n)=>{m.polygonOffset=true;m.polygonOffsetFactor=m.polygonOffsetUnits=-n;return m};
function ctex(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;return t}

// ---- merge many boxes into one mesh (windows via UV tiling, colour via vertex colour)
function mergeBoxes(list,material){
 const pos=[],nor=[],uv=[],col=[],idx=[];let off=0;
 for(const b of list){
  const g=new THREE.BoxGeometry(b.w,b.h,b.d),p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,c=new THREE.Color(b.color);
  for(let i=0;i<p.count;i++){
   pos.push(p.getX(i)+b.x,p.getY(i)+b.y,p.getZ(i)+b.z);nor.push(n.getX(i),n.getY(i),n.getZ(i));col.push(c.r,c.g,c.b);
   if(Math.abs(n.getY(i))>.5)uv.push(.05,.05);
   else uv.push(u.getX(i)*(Math.abs(n.getX(i))>.5?b.d:b.w)/4,u.getY(i)*b.h/4);
  }
  for(const i of g.index.array)idx.push(i+off);off+=p.count;g.dispose();
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.setIndex(idx);
 const m=new THREE.Mesh(geo,material);m.castShadow=m.receiveShadow=true;scene.add(m);return m;
}
function inst(geo,mat,arr,fn,shadow=true){
 const m=new THREE.InstancedMesh(geo,mat,arr.length),d=new THREE.Object3D();
 arr.forEach((a,i)=>{d.position.set(0,0,0);d.rotation.set(0,0,0);d.scale.set(1,1,1);fn(d,a);d.updateMatrix();m.setMatrixAt(i,d.matrix)});
 m.castShadow=shadow;scene.add(m);return m;
}
function plane(w,h,mat,x,y,z,ry){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);m.rotation.order='YXZ';m.rotation.x=-Math.PI/2;m.rotation.y=ry||0;m.position.set(x,y,z);m.receiveShadow=true;scene.add(m);return m}

// ---- ground, roads, water
plane(1600,1600,M(0x5f8a58,1),0,0,0);
const roadTex=ctex(64,64,x=>{x.fillStyle='#3a4148';x.fillRect(0,0,64,64);x.fillStyle='#e6d9a1';x.fillRect(30,6,4,26);x.fillStyle='#d8d8d0';x.fillRect(1,0,2,64);x.fillRect(61,0,2,64)});
roadTex.repeat.set(1,660/16);
for(let k=-8;k<=8;k++){
 plane(12,660,po(new THREE.MeshStandardMaterial({map:roadTex,roughness:.95}),6),k*40,.04,0,0);
 plane(12,660,po(new THREE.MeshStandardMaterial({map:roadTex,roughness:.95}),8),0,.05,k*40,Math.PI/2);
}
const L=G.lake;
const sand=(rx,rz,x,z)=>{const m=new THREE.Mesh(new THREE.CircleGeometry(1,64),po(M(0xcdbb8a,1),2));m.rotation.x=-Math.PI/2;m.scale.set(rx,rz,1);m.position.set(x,.02,z);scene.add(m)};
sand(L.rx+9,L.rz+9,L.x,L.z);
const waterMat=po(new THREE.MeshStandardMaterial({color:0x2585ad,roughness:.2,metalness:.1,transparent:true,opacity:.93}),4);
const lake=new THREE.Mesh(new THREE.CircleGeometry(1,64),waterMat);lake.rotation.x=-Math.PI/2;lake.scale.set(L.rx,L.rz,1);lake.position.set(L.x,.03,L.z);scene.add(lake);
plane(40,800,po(M(0xcdbb8a,1),2),353,.02,0);
plane(500,1000,waterMat,622,.03,0);

// ---- city blocks
const winTex=ctex(64,64,x=>{x.fillStyle='#fff';x.fillRect(0,0,64,64);x.fillStyle='#6a8ea1';x.fillRect(12,14,40,32);x.fillStyle='#9cc0d0';x.fillRect(12,14,40,9)});
const winEm=ctex(64,64,x=>{x.fillStyle='#000';x.fillRect(0,0,64,64);x.fillStyle='#ffd27a';x.fillRect(12,14,40,32)});
const winMat=new THREE.MeshStandardMaterial({map:winTex,vertexColors:true,roughness:.7,emissive:0xffffff,emissiveMap:winEm,emissiveIntensity:0});
const palette=[0x9caab0,0xc8b9a1,0x7f95a3,0xd3d1c5,0x8da198,0xaaa9b5,0xd1b58c,0xb98f84];
const bList=[],slabs=[],trees=[],lamps=[];
for(let bx=-8;bx<8;bx++)for(let bz=-8;bz<8;bz++){
 const cx=bx*40+20,cz=bz*40+20,dist=Math.hypot(cx,cz),park=dist>60&&Math.random()<.13;
 const cell=G.cells[bx+','+bz]=[];
 slabs.push({w:28,h:.15,d:28,x:cx,y:.075,z:cz,color:park?0x5f9a55:0x9a9a92});
 if(park){for(let i=0;i<8;i++)trees.push([cx+rnd(-11,11),cz+rnd(-11,11),rnd(.9,1.4)]);continue}
 for(const sx of [-1,1])for(const sz of [-1,1]){
  if(Math.random()<.1)continue;
  const w=rnd(7,11),d=rnd(7,11),h=Math.max(7,rnd(8,24)+Math.max(0,1-dist/420)*rnd(0,60));
  const b={x:cx+sx*7,z:cz+sz*7,w,d,h};cell.push(b);G.buildings.push(b);
  bList.push({w,h,d,x:b.x,y:h/2,z:b.z,color:G.pick(palette)});
  if(Math.random()>.5)bList.push({w:w*.3,h:1.4,d:d*.3,x:b.x,y:h+.7,z:b.z,color:0x56636a});
 }
 for(const s of [-1,1])for(const t of [-9,0,9]){
  if(Math.random()<.5)trees.push([cx+s*13.3,cz+t,rnd(.7,1)]);
  if(Math.random()<.5)trees.push([cx+t,cz+s*13.3,rnd(.7,1)]);
 }
 for(const sx of [-1,1])for(const sz of [-1,1])if(Math.random()<.3)lamps.push([cx+sx*13.6,cz+sz*13.6]);
}
mergeBoxes(bList,winMat);
mergeBoxes(slabs,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));
const trunkG=new THREE.CylinderGeometry(.18,.25,2).translate(0,1,0),crownG=new THREE.IcosahedronGeometry(1.5,1).translate(0,3.2,0);
inst(trunkG,M(0x634a32),trees,(d,t)=>{d.position.set(t[0],.1,t[1]);d.scale.setScalar(t[2])});
inst(crownG,M(0x32734c),trees,(d,t)=>{d.position.set(t[0],.1,t[1]);d.scale.setScalar(t[2]);d.rotation.y=t[0]});
const bulbMat=new THREE.MeshBasicMaterial({color:0x777777});
inst(new THREE.CylinderGeometry(.08,.1,6).translate(0,3,0),M(0x4a5057),lamps,(d,l)=>d.position.set(l[0],.1,l[1]));
inst(new THREE.SphereGeometry(.3,8,6).translate(0,6.1,0),bulbMat,lamps,(d,l)=>d.position.set(l[0],.1,l[1]),false);
G.setNight=k=>{winMat.emissiveIntensity=k*1.1;bulbMat.color.setHex(k>.5?0xffe9a8:0x777777)};

// ---- collision / ground queries
G.groundY=(x,z)=>{
 if(Math.abs(x)>326||Math.abs(z)>326)return 0;
 const u=((x%40)+40)%40,v=((z%40)+40)%40;
 return(u>6&&u<34&&v>6&&v<34)?.15:0;
};
G.hit=(x,z,r,noWater)=>{
 if(z>395||z<-395||x<-395||x>366)return true;
 if(!noWater){const a=(x-L.x)/(L.rx+r),b=(z-L.z)/(L.rz+r);if(a*a+b*b<1)return true}
 const bx=Math.floor(x/40),bz=Math.floor(z/40);
 for(let i=bx-1;i<=bx+1;i++)for(let j=bz-1;j<=bz+1;j++){
  const c=G.cells[i+','+j];if(!c)continue;
  for(const b of c)if(Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r)return true;
 }
 return false;
};
addEventListener('resize',()=>{G.camera.aspect=innerWidth/innerHeight;G.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
})();
