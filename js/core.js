// Renderer, scene, lights and shared mesh helpers
(function(){
const renderer=G.renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputEncoding=THREE.sRGBEncoding;
document.getElementById('game').appendChild(renderer.domElement);
const scene=G.scene=new THREE.Scene();scene.background=new THREE.Color(0x8fc6e8);scene.fog=new THREE.Fog(0x8fc6e8,150,1500);
G.camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.3,2400);
G.hemi=new THREE.HemisphereLight(0xdff1ff,0x586052,.9);scene.add(G.hemi);
const sun=G.sun=new THREE.DirectionalLight(0xfff0d7,.95);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
const sc=sun.shadow.camera;sc.left=sc.bottom=-70;sc.right=sc.top=70;sc.near=1;sc.far=500;sun.shadow.bias=-.0005;scene.add(sun,sun.target);

const u=G.u={};
u.M=(c,r=.9)=>new THREE.MeshStandardMaterial({color:c,roughness:r});
u.po=(m,n)=>{m.polygonOffset=true;m.polygonOffsetFactor=m.polygonOffsetUnits=-n;return m};
u.ctex=(w,h,fn)=>{const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;return t};
u.plane=(w,h,mat,x,y,z,ry)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);m.rotation.order='YXZ';m.rotation.x=-Math.PI/2;m.rotation.y=ry||0;m.position.set(x,y,z);m.receiveShadow=true;scene.add(m);return m};
u.inst=(geo,mat,arr,fn,shadow=true)=>{
 const m=new THREE.InstancedMesh(geo,mat,Math.max(1,arr.length)),d=new THREE.Object3D();
 arr.forEach((a,i)=>{d.position.set(0,0,0);d.rotation.set(0,0,0);d.scale.set(1,1,1);fn(d,a);d.updateMatrix();m.setMatrixAt(i,d.matrix)});
 m.count=arr.length;m.castShadow=shadow;scene.add(m);return m;
};
// merge many axis-aligned boxes into one mesh (windows via UV tiling, colour via vertex colour)
u.mergeBoxes=(list,material,shadow=true)=>{
 const pos=[],nor=[],uv=[],col=[],idx=[];let off=0;
 for(const b of list){
  const g=new THREE.BoxGeometry(b.w,b.h,b.d),p=g.attributes.position,n=g.attributes.normal,t=g.attributes.uv,c=new THREE.Color(b.color);
  for(let i=0;i<p.count;i++){
   pos.push(p.getX(i)+b.x,p.getY(i)+b.y,p.getZ(i)+b.z);nor.push(n.getX(i),n.getY(i),n.getZ(i));col.push(c.r,c.g,c.b);
   if(Math.abs(n.getY(i))>.5)uv.push(.05,.05);
   else uv.push(t.getX(i)*(Math.abs(n.getX(i))>.5?b.d:b.w)/4,t.getY(i)*b.h/4);
  }
  for(const i of g.index.array)idx.push(i+off);off+=p.count;g.dispose();
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.setIndex(idx);
 const m=new THREE.Mesh(geo,material);m.castShadow=shadow;m.receiveShadow=true;scene.add(m);return m;
};
u.asphalt=u.ctex(4,4,x=>{x.fillStyle='#3a4148';x.fillRect(0,0,4,4)}); // same colour pipeline as the road texture, so junctions match the lanes
u.glowTex=u.ctex(64,64,x=>{const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64)});
u.waterMat=u.po(new THREE.MeshStandardMaterial({color:0x2585ad,roughness:.2,metalness:.1,transparent:true,opacity:.93}),4);
addEventListener('resize',()=>{G.camera.aspect=innerWidth/innerHeight;G.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
})();
