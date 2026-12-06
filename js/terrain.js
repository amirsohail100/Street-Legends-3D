// Island terrain built from the supplied map: heightfield, biome colours, ocean
(function(){
const W=G.WORLD,{gw,gh,cell,x0,z0}=W,{M}=G.u,scene=G.scene;
const dec=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0));
const hq=dec(W.hq),cls=dec(W.cls),Hf=new Float32Array(gw*gh);
for(let i=0;i<Hf.length;i++)Hf[i]=hq[i]/2.2-20;
G.terrainY=(x,z)=>{ // exact height of the rendered triangles (a,c,b) and (b,c,d), so vehicles/players never sink or float
 const fx=(x-x0)/cell,fz=(z-z0)/cell;
 if(fx<0||fz<0||fx>=gw-1||fz>=gh-1)return -15;
 const i=Math.floor(fx),j=Math.floor(fz),tx=fx-i,tz=fz-j,a=Hf[j*gw+i],b=Hf[j*gw+i+1],c=Hf[(j+1)*gw+i],d=Hf[(j+1)*gw+i+1];
 return tx+tz<=1?a+(b-a)*tx+(c-a)*tz:d+(c-d)*(1-tx)+(b-d)*(1-tz);
};
G.biomeAt=(x,z)=>{
 if(Math.abs(x)<345&&Math.abs(z)<345)return 4;
 const i=Math.round((x-x0)/cell),j=Math.round((z-z0)/cell);
 return(i<0||j<0||i>=gw||j>=gh)?0:cls[j*gw+i];
};
G.BIOME_NAMES=['Open Ocean','Coast','Snowlands','Pine Forest','Grasslands','Mountains','Volcanic Wastes','Beach'];
// ---- mesh
const pal=[[.17,.33,.45],[.2,.45,.55],[.95,.96,.98],[.17,.40,.22],[.40,.66,.28],[.55,.41,.27],[.23,.12,.16],[.86,.79,.54]];
const col=new Float32Array(gw*gh*3);
const nearWater=(i,j)=>{for(let dj=-3;dj<=3;dj++)for(let di=-3;di<=3;di++){const ii=i+di,jj=j+dj;if(ii>=0&&jj>=0&&ii<gw&&jj<gh&&cls[jj*gw+ii]<=1)return true}return false};
for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){
 let r=0,g=0,b=0,n=0;
 for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){const ii=Math.min(gw-1,Math.max(0,i+di)),jj=Math.min(gh-1,Math.max(0,j+dj)),c=pal[cls[jj*gw+ii]];r+=c[0];g+=c[1];b+=c[2];n++}
 const h=Hf[j*gw+i],c0=cls[j*gw+i],nz=(Math.sin(i*1.7+j*.9)+Math.sin(j*2.3-i*.6))*.025;
 r/=n;g/=n;b/=n;
 if(h<-1.6){ // underwater: sandy shallows fading to deep blue
  const t=Math.min(1,Math.max(0,(-h-2)/9));r=.8*(1-t)+.08*t;g=.74*(1-t)+.24*t;b=.5*(1-t)+.36*t;
 }else{
  if(c0!==2&&c0!==6&&nearWater(i,j)){const t=Math.min(1,Math.max(0,(2.2-h)/1.6));r=r*(1-t)+.86*t;g=g*(1-t)+.79*t;b=b*(1-t)+.54*t} // beaches
  if(c0===5&&h>55){const t=Math.min(1,(h-55)/18);r=r*(1-t)+.92*t;g=g*(1-t)+.94*t;b=b*(1-t)+.96*t}   // snow caps
  if(c0===6){const v=(Math.sin(i*3.1)*Math.cos(j*2.7)+1)*.5;r=.28+v*.55;g=.1+v*.12;b=.14} // lava veins
 }
 const k=(j*gw+i)*3;col[k]=r+nz;col[k+1]=g+nz;col[k+2]=b+nz;
}
const pos=new Float32Array(gw*gh*3),idx=[];
for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){const k=(j*gw+i)*3;pos[k]=x0+i*cell;pos[k+1]=Hf[j*gw+i];pos[k+2]=z0+j*cell}
for(let j=0;j<gh-1;j++)for(let i=0;i<gw-1;i++){const a=j*gw+i,b=a+1,c=a+gw,d=c+1;idx.push(a,c,b,b,c,d)}
const geo=new THREE.BufferGeometry();
geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.setIndex(idx);geo.computeVertexNormals();
const terrain=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));terrain.receiveShadow=true;scene.add(terrain);
const ocean=new THREE.Mesh(new THREE.PlaneGeometry(14000,14000),G.u.waterMat);ocean.rotation.x=-Math.PI/2;ocean.position.set(0,W.sea,0);scene.add(ocean);
G.u.waterMat.polygonOffset=false;
})();
