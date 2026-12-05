// Road graph (grid + ring highway + diagonal spokes), lane-marked ribbons, river, lakes, ocean, bridges, collision
(function(){
const {scene}=G,{M,po,ctex,inst,plane,waterMat}=G.u,RW=G.RW=17;
G.riverZ=x=>-430+25*Math.sin(x/90);
G.lakes=[{x:-700,z:-430,rx:110,rz:125},{x:-690,z:330,rx:105,rz:140}];
const sm=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const roadY=(x,z)=>{const d=Math.abs(z-G.riverZ(x));return d<26?5.5:5.5*sm((70-d)/44)}; // roads near the river rise into bridges

// ---------- graph
const N=G.N=[],E=G.E=[],nk={};
const node=(x,z)=>{const k=Math.round(x)+','+Math.round(z);if(nk[k]!==undefined)return nk[k];N.push({x,z,e:[]});return nk[k]=N.length-1};
function edge(a,b,lanes,mid,grid){
 const A=N[a],B=N[b],P=[{x:A.x,z:A.z},...(mid||[]),{x:B.x,z:B.z}];
 for(const p of P)p.y=roadY(p.x,p.z);
 const cum=[0];for(let i=1;i<P.length;i++)cum.push(cum[i-1]+Math.hypot(P[i].x-P[i-1].x,P[i].z-P[i-1].z));
 const e={a,b,pts:P,cum,len:cum[cum.length-1],lanes,half:lanes*3,grid:!!grid,bridge:P.some(p=>p.y>.3),trimA:0,trimB:0};
 E.push(e);N[a].e.push({e,end:0});N[b].e.push({e,end:1});return e;
}
const dense=(a,b)=>{const A=N[a],B=N[b],n=Math.max(1,Math.ceil(Math.hypot(B.x-A.x,B.z-A.z)/8)),m=[];for(let i=1;i<n;i++)m.push({x:A.x+(B.x-A.x)*i/n,z:A.z+(B.z-A.z)*i/n});return m};
const g={};for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++)g[i+','+j]=node(i*40,j*40);
for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
 if(i<8)edge(g[i+','+j],g[(i+1)+','+j],2,null,true);
 if(j<8)edge(g[i+','+j],g[i+','+(j+1)],2,null,true);
}
const RR=520,ring=[];for(let k=0;k<16;k++){const t=k*Math.PI/8;ring.push(node(RR*Math.cos(t),RR*Math.sin(t)))}
for(let k=0;k<16;k++){
 const t0=k*Math.PI/8,n=Math.ceil(RR*Math.PI/8/8),m=[];
 for(let i=1;i<n;i++){const t=t0+Math.PI/8*i/n;m.push({x:RR*Math.cos(t),z:RR*Math.sin(t)})}
 edge(ring[k],ring[(k+1)%16],3,m);
}
for(const [gi,gj,rk] of [[0,-8,12],[0,8,4],[8,0,0],[-8,0,8],[8,8,2],[-8,8,6],[-8,-8,10],[8,-8,14]]){
 const a=g[gi+','+gj];edge(a,ring[rk],2,dense(a,ring[rk]));
}
// ---------- utilities
G.ptAt=(e,dir,s,off)=>{
 const len=e.len;s=s<0?0:s>len?len:s;const st=dir>0?s:len-s,c=e.cum,P=e.pts;let i=1;
 while(i<c.length-1&&c[i]<st)i++;
 const a=P[i-1],b=P[i],f=(st-c[i-1])/Math.max(.001,c[i]-c[i-1]);
 let tx=b.x-a.x,tz=b.z-a.z;const l=Math.hypot(tx,tz)||1;tx=tx/l*dir;tz=tz/l*dir;
 return{x:a.x+(b.x-a.x)*f+tz*off,z:a.z+(b.z-a.z)*f-tx*off,y:a.y+(b.y-a.y)*f,tx,tz};
};
G.pickNext=(e,dir)=>{
 const ni=dir>0?e.b:e.a,o=N[ni].e.filter(x=>x.e!==e),c=o.length?o[Math.floor(Math.random()*o.length)]:{e,end:dir>0?1:0};
 return{e:c.e,dir:c.end===0?1:-1};
};
const gridE=E.filter(e=>e.grid),sumL=a=>a.reduce((s,e)=>s+e.len,0),tAll=sumL(E),tGrid=sumL(gridE);
G.randEdge=gr=>{const L=gr?gridE:E;let r=Math.random()*(gr?tGrid:tAll);for(const e of L){r-=e.len;if(r<=0)return e}return L[0]};
G.findEdge=(x1,z1,x2,z2)=>E.find(e=>Math.hypot(N[e.a].x-x1,N[e.a].z-z1)<1&&Math.hypot(N[e.b].x-x2,N[e.b].z-z2)<1);
G.snap=(x,z)=>{
 let best=null,bd=1e12;
 for(const e of E)for(let i=1;i<e.pts.length;i++){
  const a=e.pts[i-1],b=e.pts[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l2)),
   d=(a.x+dx*t-x)**2+(a.z+dz*t-z)**2;
  if(d<bd){bd=d;best={e,s:e.cum[i-1]+t*Math.sqrt(l2)}}
 }
 return best;
};
// ---------- road meshes (one mesh per lane-count) with lane markings
const deg=N.map(n=>n.e.length),trimN=N.map((n,i)=>deg[i]>=3?Math.max(...n.e.map(x=>x.e.half))+1.2:0);
for(const e of E){e.trimA=trimN[e.a];e.trimB=trimN[e.b]}
const acc=()=>({pos:[],nor:[],uv:[],idx:[]});
function ribbon(A,S,half,yo){
 const b=A.pos.length/3;
 for(const p of S){const nx=p.tz,nz=-p.tx;
  A.pos.push(p.x+nx*half,p.y+yo,p.z+nz*half,p.x-nx*half,p.y+yo,p.z-nz*half);A.nor.push(0,1,0,0,1,0);A.uv.push(1,p.s/16,0,p.s/16)}
 for(let i=0;i<S.length-1;i++){const a=b+i*2;A.idx.push(a,a+1,a+2,a+1,a+3,a+2)}
}
function skirt(A,S,half,side){
 const b=A.pos.length/3;
 for(const p of S){const nx=p.tz*side,nz=-p.tx*side;
  A.pos.push(p.x+nx*half,p.y+.1,p.z+nz*half,p.x+nx*half,p.y-.9,p.z+nz*half);A.nor.push(nx,0,nz,nx,0,nz);A.uv.push(0,0,0,0)}
 for(let i=0;i<S.length-1;i++){const a=b+i*2;A.idx.push(a,a+1,a+2,a+1,a+3,a+2)}
}
function mesh(A,mat){
 if(!A.pos.length)return;
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(A.pos,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(A.nor,3));
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(A.uv,2));geo.setIndex(A.idx);
 const m=new THREE.Mesh(geo,mat);m.receiveShadow=true;scene.add(m);return m;
}
function samples(e,s0,s1){
 const r=[],add=s=>{const p=G.ptAt(e,1,s,0);p.s=s;r.push(p)};
 add(s0);for(let i=1;i<e.cum.length-1;i++)if(e.cum[i]>s0+.5&&e.cum[i]<s1-.5)add(e.cum[i]);add(s1);return r;
}
function roadTex(lanes){
 const half=lanes*3,W=lanes*48,H=64;
 return ctex(W,H,x=>{
  const px=o=>(o+half)/(2*half)*W;
  x.fillStyle='#3a4148';x.fillRect(0,0,W,H);
  x.fillStyle='#e0b83a';x.fillRect(px(-.25)-1,0,3,H);x.fillRect(px(.25)-1,0,3,H);
  x.fillStyle='#dcdcd4';
  for(let l=1;l<lanes;l++)for(const sd of [-1,1])x.fillRect(px(sd*l*3)-1,0,3,32);
  x.fillRect(px(-half+.4)-1,0,3,H);x.fillRect(px(half-.4)-1,0,3,H);
 });
}
const roadAcc={2:acc(),3:acc()},concAcc=acc(),rails=[],piers=[];
for(const e of E){
 const S=samples(e,e.trimA,e.len-e.trimB);ribbon(roadAcc[e.lanes],S,e.half,.05);
 if(e.bridge){
  ribbon(concAcc,S,e.half+1.4,.03);skirt(concAcc,S,e.half+1.4,1);skirt(concAcc,S,e.half+1.4,-1);
  let last=-99;
  for(const p of S){
   if(p.y<.4)continue;
   for(const sd of [-1,1])rails.push([p.x+p.tz*sd*(e.half+1.3),p.y+.55,p.z-p.tx*sd*(e.half+1.3),Math.atan2(p.tx,p.tz)]);
   if(p.y>1.4&&p.s-last>15){last=p.s;piers.push([p.x,p.y-.9,p.z,Math.atan2(p.tx,p.tz)])}
  }
 }
}
for(const l of [2,3])mesh(roadAcc[l],po(new THREE.MeshStandardMaterial({map:roadTex(l),roughness:.95,side:THREE.DoubleSide}),6));
mesh(concAcc,new THREE.MeshStandardMaterial({color:0x9c9c96,roughness:.95,side:THREE.DoubleSide}));
inst(new THREE.BoxGeometry(.18,.9,8.4),M(0xb5b5ae),rails,(d,r)=>{d.position.set(r[0],r[1],r[2]);d.rotation.y=r[3]});
inst(new THREE.BoxGeometry(2.6,1,2.6).translate(0,.5,0),M(0x88888a),piers,(d,p)=>{d.position.set(p[0],0,p[2]);d.scale.y=Math.max(.1,p[1]);d.rotation.y=p[3]});
// junction discs (ring junctions, city-edge spokes)
const asph=po(M(0x3a4148,.95),9),discs=[];
N.forEach((n,i)=>{if(deg[i]>=3&&n.e.some(x=>!x.e.grid)){discs.push([n.x,n.z,Math.max(...n.e.map(x=>x.e.half))+4])}});
for(const d of discs){const m=new THREE.Mesh(new THREE.CircleGeometry(d[2],28),asph);m.rotation.x=-Math.PI/2;m.position.set(d[0],.055,d[1]);m.receiveShadow=true;scene.add(m)}
plane(676,676,po(M(0x3a4148,.95),3),0,.01,0); // asphalt bed under the city so rounded block corners show road
// ---------- water: river, lakes, ocean, beach
const sandM=po(M(0xcdbb8a,1),2),waterAcc=acc(),sandAcc=acc(),RS=[];
for(let x=-700;x<=760;x+=20){
 const z=G.riverZ(x),z2=G.riverZ(x+1),l=Math.hypot(1,z2-z);
 RS.push({x,z,y:0,tx:1/l,tz:(z2-z)/l,s:x});
}
ribbon(waterAcc,RS,RW,.03);ribbon(sandAcc,RS,RW+5,.02);
mesh(waterAcc,waterMat);mesh(sandAcc,sandM);
for(const l of G.lakes){
 const s=new THREE.Mesh(new THREE.CircleGeometry(1,64),sandM);s.rotation.x=-Math.PI/2;s.scale.set(l.rx+9,l.rz+9,1);s.position.set(l.x,.02,l.z);scene.add(s);
 const w=new THREE.Mesh(new THREE.CircleGeometry(1,64),waterMat);w.rotation.x=-Math.PI/2;w.scale.set(l.rx,l.rz,1);w.position.set(l.x,.03,l.z);scene.add(w);
}
plane(44,1700,sandM,698,.02,0);plane(1000,3400,waterMat,1220,.03,0);
// ---------- bridge decks & collision queries
const bridges=E.filter(e=>e.bridge);
G.deckAt=(x,z)=>{
 let y=null,bd=1e9;
 for(const e of bridges){
  const c=e.half+2.2;
  for(let i=1;i<e.pts.length;i++){
   const a=e.pts[i-1],b=e.pts[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l2)),
    d=(a.x+dx*t-x)**2+(a.z+dz*t-z)**2;
   if(d<c*c&&d<bd){bd=d;y=a.y+(b.y-a.y)*t}
  }
 }
 return y;
};
G.groundY=(x,z)=>{
 const d=G.deckAt(x,z);if(d!==null)return d;
 if(Math.abs(x)>326||Math.abs(z)>326)return 0;
 const u=((x%40)+40)%40,v=((z%40)+40)%40;
 return(u>6&&u<34&&v>6&&v<34)?.15:0;
};
G.bAt=(x,z,r)=>{
 const bx=Math.floor(x/40),bz=Math.floor(z/40);
 for(let i=bx-1;i<=bx+1;i++)for(let j=bz-1;j<=bz+1;j++){
  const c=G.cells[i+','+j];if(!c)continue;
  for(const b of c)if(Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r)return b;
 }
 return null;
};
G.hit=(x,z,r,noWater)=>{
 if(z>820||z<-820||x<-840||x>690)return true;
 if(!noWater){
  for(const l of G.lakes){const a=(x-l.x)/(l.rx+r),b=(z-l.z)/(l.rz+r);if(a*a+b*b<1)return true}
  if(Math.abs(z-G.riverZ(x))<RW+r&&G.deckAt(x,z)===null)return true;
 }
 return !!G.bAt(x,z,r);
};
})();
