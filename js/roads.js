// Road graph: city grid + terrain-following highways to outposts (roundabouts), real bridges over water, lane-marked ribbons, collision queries
(function(){
const {scene}=G,{M,po,ctex,inst,plane}=G.u,W=G.WORLD;
const N=G.N=[],E=G.E=[],nk={};
const node=(x,z)=>{const k=Math.round(x)+','+Math.round(z);if(nk[k]!==undefined)return nk[k];N.push({x,z,e:[]});return nk[k]=N.length-1};
function edge(a,b,lanes,mid,grid,town){
 const A=N[a],B=N[b],P=[{x:A.x,z:A.z},...(mid||[]),{x:B.x,z:B.z}];
 let Q=P;
 if(grid)for(const p of P)p.y=0;
 else{ // terrain-following road, sampled every <=4 u so it hugs the ground; ground under water => raised bridge deck with long ramps
  Q=[P[0]];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/4));for(let k=1;k<=n;k++)Q.push({x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n})}
  const g0=Q.map(p=>G.terrainY(p.x,p.z)),n=Q.length;Q.forEach((p,i)=>p.y=g0[i]+.05);
  for(let i=0;i<n;){
   if(g0[i]<-.5){
    let j=i;while(j+1<n&&g0[j+1]<-.5)j++;
    const a2=Math.max(0,i-8),b2=Math.min(n-1,j+8),y0=g0[a2]+.05,y1=g0[b2]+.05;
    for(let q=a2;q<=b2;q++){const t=(q-a2)/Math.max(1,b2-a2),w=Math.sin(Math.PI*t);Q[q].y=Math.max(y0+(y1-y0)*t+2.8*w*w,g0[q]<-.5?1.6:Q[q].y)}
    i=j+1;
   }else i++;
  }
 }
 if(!grid){P.length=0;P.push(...Q)}
 const cum=[0];for(let i=1;i<P.length;i++)cum.push(cum[i-1]+Math.hypot(P[i].x-P[i-1].x,P[i].z-P[i-1].z));
 const e={a,b,pts:P,cum,len:cum[cum.length-1],lanes,half:lanes*3,grid:!!grid,town:!!(grid||town),trimA:0,trimB:0};
 e.cx=(A.x+B.x)/2;e.cz=(A.z+B.z)/2;e.r=e.len/2+10;
 E.push(e);N[a].e.push({e,end:0});N[b].e.push({e,end:1});return e;
}
const g={};for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++)g[i+','+j]=node(i*40,j*40);
for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
 if(i<8)edge(g[i+','+j],g[(i+1)+','+j],2,null,true);
 if(j<8)edge(g[i+','+j],g[i+','+(j+1)],2,null,true);
}
// ---- highways + outpost roundabouts (from the map data)
const GATE={N:[0,-8],E:[8,0],S:[0,8],W:[-8,0]},RR=28,rings={};
G.outposts=[];
for(const k of ['N','E','S','W','F','T','I']){
 const pts=W.roads[k],o=W.outposts[k];if(!pts||!o)continue;
 const ring=rings[k]=[];for(let i=0;i<12;i++){const t=i*Math.PI/6;ring.push(node(o[0]+RR*Math.cos(t),o[1]+RR*Math.sin(t)))}
 for(let i=0;i<12;i++){
  const t0=i*Math.PI/6,m=[1,2,3].map(q=>({x:o[0]+RR*Math.cos(t0+Math.PI/6*q/4),z:o[1]+RR*Math.sin(t0+Math.PI/6*q/4)}));
  edge(ring[i],ring[(i+1)%12],2,m,false,true);
 }
 G.outposts.push({k,name:W.names[k],x:o[0],z:o[1],y:o[2]});
}
for(const k of ['N','E','S','W','F','T','I']){
 const pts=W.roads[k],o=W.outposts[k];if(!pts||!o)continue;
 let from=null,start=0;const org=W.from[k];
 const nearest=(ring,x,z)=>{let best=ring[0],bd=1e9;for(const r of ring){const d=Math.hypot(N[r].x-x,N[r].z-z);if(d<bd){bd=d;best=r}}return best};
 if(org==='gate')from=g[GATE[k][0]+','+GATE[k][1]];
 else{const oo=W.outposts[org];while(start<pts.length-1&&Math.hypot(pts[start][0]-oo[0],pts[start][1]-oo[1])<RR+14)start++;from=nearest(rings[org],pts[start][0],pts[start][1])}
 let cut=pts.length-1;for(let i=start+1;i<pts.length;i++)if(Math.hypot(pts[i][0]-o[0],pts[i][1]-o[1])<RR+14){cut=i;break}
 const last=pts[Math.max(start+1,cut-1)],best=nearest(rings[k],last[0],last[1]);
 const mid=pts.slice(start+1,Math.max(start+2,cut)).map(p=>({x:p[0],z:p[1]}));
 edge(from,best,2,mid,false,false);
}
// ---- utilities
G.ptAt=(e,dir,s,off)=>{
 const len=e.len;s=s<0?0:s>len?len:s;const st=dir>0?s:len-s,c=e.cum,P=e.pts;let lo=1,hi=c.length-1;
 while(lo<hi){const m=(lo+hi)>>1;if(c[m]<st)lo=m+1;else hi=m}const i=lo;
 const a=P[i-1],b=P[i],f=(st-c[i-1])/Math.max(.001,c[i]-c[i-1]);
 let tx=b.x-a.x,tz=b.z-a.z;const l=Math.hypot(tx,tz)||1;tx=tx/l*dir;tz=tz/l*dir;
 return{x:a.x+(b.x-a.x)*f+tz*off,z:a.z+(b.z-a.z)*f-tx*off,y:a.y+(b.y-a.y)*f,tx,tz};
};
G.pickNext=(e,dir)=>{
 const ni=dir>0?e.b:e.a,o=N[ni].e.filter(x=>x.e!==e),c=o.length?o[Math.floor(Math.random()*o.length)]:{e,end:dir>0?1:0};
 return{e:c.e,dir:c.end===0?1:-1};
};
const lists={grid:E.filter(e=>e.grid),town:E.filter(e=>e.town),all:E},tot={};
for(const k in lists)tot[k]=lists[k].reduce((s,e)=>s+e.len,0);
G.randEdge=mode=>{const m=mode==='grid'?'grid':mode==='town'?'town':'all',L=lists[m];let r=Math.random()*tot[m];for(const e of L){r-=e.len;if(r<=0)return e}return L[0]};
G.findEdge=(x1,z1,x2,z2)=>E.find(e=>Math.hypot(N[e.a].x-x1,N[e.a].z-z1)<1&&Math.hypot(N[e.b].x-x2,N[e.b].z-z2)<1);
G.snap=(x,z,town)=>{
 let best=null,bd=1e12;
 for(const e of E){
  if(town&&!e.town)continue;
  for(let i=1;i<e.pts.length;i++){
   const a=e.pts[i-1],b=e.pts[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l2)),
    d=(a.x+dx*t-x)**2+(a.z+dz*t-z)**2;
   if(d<bd){bd=d;best={e,s:e.cum[i-1]+t*Math.sqrt(l2),d:Math.sqrt(d)}}
  }
 }
 return best;
};
// ---- road meshes (one mesh per lane-count) with lane markings
const deg=N.map(n=>n.e.length),trimN=N.map((n,i)=>deg[i]>=3?Math.max(...n.e.map(x=>x.e.half))+.3:0);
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
 const half=lanes*3,Wd=lanes*48,H=64;
 return ctex(Wd,H,x=>{
  const px=o=>(o+half)/(2*half)*Wd;
  x.fillStyle='#3a4148';x.fillRect(0,0,Wd,H);
  x.fillStyle='#e0b83a';x.fillRect(px(-.25)-1,0,3,H);x.fillRect(px(.25)-1,0,3,H);
  x.fillStyle='#dcdcd4';
  for(let l=1;l<lanes;l++)for(const sd of [-1,1])x.fillRect(px(sd*l*3)-1,0,3,32);
  x.fillRect(px(-half+.4)-1,0,3,H);x.fillRect(px(half-.4)-1,0,3,H);
 });
}
const roadAcc={2:acc(),3:acc()},concAcc=acc(),rails=[],piers=[],deckSegs=[];
for(const e of E){
 const S=samples(e,e.trimA,Math.max(e.trimA+1,e.len-e.trimB));
 ribbon(roadAcc[e.lanes],S,e.half,.05);
 if(e.grid)continue;
 // bridge sections: contiguous samples that are well above the ground
 let run=[];const flush=()=>{
  if(run.length>=2){
   ribbon(concAcc,run,e.half+1.4,.03);skirt(concAcc,run,e.half+1.4,1);skirt(concAcc,run,e.half+1.4,-1);
   let last=-99;
   for(const p of run){
    for(const sd of [-1,1])rails.push([p.x+p.tz*sd*(e.half+1.3),p.y+.55,p.z-p.tx*sd*(e.half+1.3),Math.atan2(p.tx,p.tz)]);
    const gy=Math.max(G.terrainY(p.x,p.z),-6);
    if(p.y-gy>1.4&&p.s-last>15){last=p.s;piers.push([p.x,gy,p.z,Math.atan2(p.tx,p.tz),p.y-.9-gy])}
   }
   for(let i=1;i<run.length;i++)deckSegs.push({ax:run[i-1].x,az:run[i-1].z,bx:run[i].x,bz:run[i].z,ay:run[i-1].y,by:run[i].y,c:e.half+2.2});
  }
  run=[];
 };
 for(const p of S){if(p.y-G.terrainY(p.x,p.z)>.7)run.push(p);else flush()}
 flush();
}
for(const l of [2,3])mesh(roadAcc[l],po(new THREE.MeshStandardMaterial({map:roadTex(l),roughness:.95,side:THREE.DoubleSide}),6));
mesh(concAcc,new THREE.MeshStandardMaterial({color:0x9c9c96,roughness:.95,side:THREE.DoubleSide}));
inst(new THREE.BoxGeometry(.18,.9,4.4),M(0xb5b5ae),rails,(d,r)=>{d.position.set(r[0],r[1],r[2]);d.rotation.y=r[3]});
inst(new THREE.BoxGeometry(2.6,1,2.6).translate(0,.5,0),M(0x88888a),piers,(d,p)=>{d.position.set(p[0],p[1],p[2]);d.scale.y=Math.max(.1,p[4]);d.rotation.y=p[3]});
const asphMat=n=>po(new THREE.MeshStandardMaterial({map:G.u.asphalt,roughness:.95}),n);
N.forEach((n,i)=>{
 if(deg[i]>=3&&n.e.some(x=>!x.e.grid)){
  const r=Math.max(...n.e.map(x=>x.e.half))+4,m=new THREE.Mesh(new THREE.CircleGeometry(r,28),asphMat(9)),ne=n.e.find(x=>!x.e.grid),y=ne.e.pts[ne.end===0?0:ne.e.pts.length-1].y;
  m.rotation.x=-Math.PI/2;m.position.set(n.x,y+.055,n.z);m.receiveShadow=true;scene.add(m);
 }
});
plane(676,676,asphMat(3),0,.01,0); // asphalt bed under the city so rounded block corners show road
// ---- collision / ground queries
G.deckAt=(x,z,ref)=>{ // ref = current height of the asker: only decks near that height count
 let y=null,bd=1e9;
 for(const d of deckSegs){
  const dx=d.bx-d.ax,dz=d.bz-d.az,l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-d.ax)*dx+(z-d.az)*dz)/l2)),q=(d.ax+dx*t-x)**2+(d.az+dz*t-z)**2;
  if(q<d.c*d.c&&q<bd){const yy=d.ay+(d.by-d.ay)*t;if(ref!==undefined&&Math.abs(yy-ref)>1.8)continue;bd=q;y=yy}
 }
 return y;
};
G.groundY=(x,z,ref)=>{
 const d=G.deckAt(x,z,ref===undefined?G.terrainY(x,z):ref);if(d!==null)return d;
 if(Math.abs(x)<326&&Math.abs(z)<326){
  const u=((x%40)+40)%40,v=((z%40)+40)%40;
  return(u>6&&u<34&&v>6&&v<34)?.15:0;
 }
 return G.terrainY(x,z);
};
G.bAt=(x,z,r)=>{
 const bx=Math.floor(x/40),bz=Math.floor(z/40);
 for(let i=bx-1;i<=bx+1;i++)for(let j=bz-1;j<=bz+1;j++){
  const c=G.cells[i+','+j];if(!c)continue;
  for(const b of c)if(Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r)return b;
 }
 return null;
};
G.hit=(x,z,r,noWater,ref)=>{
 if(!noWater&&G.terrainY(x,z)<-1.6&&G.deckAt(x,z,ref)===null)return true;
 return !!G.bAt(x,z,r);
};
G.bridgeCount=deckSegs.length;
})();
