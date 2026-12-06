// Higher-detail vehicle + weapon models (geometry is built once per type, merged per material, then shared by every instance)
(function(){
const T=THREE,PI=Math.PI;
const box=(w,h,d,x=0,y=0,z=0,rx=0)=>{const g=new T.BoxGeometry(w,h,d);if(rx)g.rotateX(rx);return g.translate(x,y,z)};
const cyl=(r,h,x,y,z,ax,seg=16,r2)=>{const g=new T.CylinderGeometry(r,r2===undefined?r:r2,h,seg);if(ax==='x')g.rotateZ(PI/2);else if(ax==='z')g.rotateX(PI/2);return g.translate(x,y,z)};
const sph=(r,x,y,z,sx=1,sy=1,sz=1)=>new T.SphereGeometry(r,14,10).scale(sx,sy,sz).translate(x,y,z);
function merge(list,colors){
 const P=[],N=[],C=[];
 list.forEach((g0,gi)=>{
  const g=g0.index?g0.toNonIndexed():g0,p=g.attributes.position.array,n=g.attributes.normal.array;
  for(let i=0;i<p.length;i++){P.push(p[i]);N.push(n[i])}
  if(colors){const c=new T.Color(colors[gi]);for(let i=0;i<p.length/3;i++)C.push(c.r,c.g,c.b)}
 });
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(P,3));geo.setAttribute('normal',new T.Float32BufferAttribute(N,3));
 if(colors)geo.setAttribute('color',new T.Float32BufferAttribute(C,3));return geo;
}
// side-profile polygon (z forward, y up) extruded across the width, with bevelled edges -> smooth car silhouettes
function prof(pts,W,bev){
 const sh=new T.Shape();pts.forEach((p,i)=>i?sh.lineTo(p[0],p[1]):sh.moveTo(p[0],p[1]));sh.closePath();
 const d=Math.max(.05,W-2*bev),g=new T.ExtrudeGeometry(sh,{depth:d,bevelEnabled:bev>0,bevelThickness:bev,bevelSize:bev,bevelSegments:3,curveSegments:6});
 g.translate(0,0,-d/2);g.rotateY(-PI/2);return g;
}
function panel(z0,y0,z1,y1,W,out){ // thin slanted glass pane (windscreen / rear window)
 const len=Math.hypot(z1-z0,y1-y0),g=new T.BoxGeometry(W,.03,len);g.rotateX(-Math.atan2(y1-y0,z1-z0));
 return g.translate(0,(y0+y1)/2-out*(z1-z0)/len*.02,(z0+z1)/2+out*(y1-y0)/len*.02);
}
function wheels(P,r,w,zs,W){
 for(const z of zs)for(const s of [-1,1]){
  const x=s*(W/2-w/2+.02);
  P.tire.push(cyl(r,w,x,r,z,'x',24));P.rim.push(cyl(r*.64,w+.03,x,r,z,'x',16));P.chrome.push(cyl(r*.2,w+.05,x,r,z,'x',8));
  for(let k=0;k<5;k++){const a=k*PI*2/5,sp=box(.02,r*.5,w+.045,0,0,0);sp.rotateX(a);sp.translate(x,r+Math.cos(a)*r*.03,z);P.chrome.push(sp)}
  P.trim.push(cyl(r*1.2,.03,s*(W/2+.004),r,z,'x',22)); // dark wheel-arch ring
 }
}
// ---------- generic car builder
function std(P,o){
 const L=o.L,W=o.W,f=L/2,by=o.by||.42;
 P.paint.push(prof(o.body,W,o.bev===undefined?.07:o.bev));
 if(o.glass)P.glass.push(prof(o.glass,W-.01,.012));
 if(o.fw)P.glass.push(panel(o.fw[0],o.fw[1],o.fw[2],o.fw[3],W*.86,1));
 if(o.rw)P.glass.push(panel(o.rw[0],o.rw[1],o.rw[2],o.rw[3],W*.84,-1));
 P.trim.push(box(W*1.0,.2,.24,0,by,f-.06),box(W*1.0,.2,.24,0,by,-f+.06),box(W+.012,.06,L*.62,0,.34,0)); // bumpers + side skirt
 P.trim.push(box(W*.5,.15,.05,0,o.gy||.62,f+.005));
 P.chrome.push(box(W*.46,.025,.06,0,(o.gy||.62)+.09,f+.012));
 const ly=o.ly||.7,ty=o.ty||.82,lw=o.lw||.4;
 P.lampF.push(box(lw,.13,.08,-W*.33,ly,f-.015),box(lw,.13,.08,W*.33,ly,f-.015));
 P.tail.push(box(lw,.13,.08,-W*.33,ty,-f+.015),box(lw,.13,.08,W*.33,ty,-f+.015));
 const mz=o.fw?o.fw[0]:0,my=o.fw?o.fw[1]+.12:1;
 P.paint.push(box(.1,.09,.17,-(W/2+.08),my,mz),box(.1,.09,.17,W/2+.08,my,mz));
 P.trim.push(box(.02,.34,.5,-(W/2+.004),by+.38,mz-.9),box(.02,.34,.5,W/2+.004,by+.38,mz-.9)); // door panel seams
 P.chrome.push(box(.03,.025,.14,-(W/2+.012),by+.55,mz-.6),box(.03,.025,.14,W/2+.012,by+.55,mz-.6)); // door handles
 wheels(P,o.r||.34,o.ww||.24,[o.wf||f*.66,-(o.wr||f*.66)],W);
 if(o.extra)o.extra(P,o);
}
const S={};
const add=(n,cat,o)=>{S[n]=Object.assign({cat,max:26,cr:[8,11]},o)};
// --- normal cars
add('hatch','normal',{L:3.9,W:1.75,max:24,cr:[7,10],body:[[-1.95,.3],[-1.95,.85],[-1.8,1.15],[-1.55,1.45],[-.7,1.5],[.3,1.5],[.85,1.02],[1.75,.85],[1.95,.7],[1.95,.3]],glass:[[-1.5,1.05],[-1.36,1.42],[-.7,1.46],[.28,1.46],[.78,1.04]],fw:[.85,1.03,.3,1.47],rw:[-1.52,1.05,-1.37,1.43],wf:1.2,wr:1.15});
add('sedan','normal',{L:4.6,W:1.85,body:[[-2.3,.3],[-2.3,.78],[-2.1,.95],[-1.45,.98],[-.95,1.43],[.5,1.43],[1.0,1.0],[2.1,.82],[2.3,.65],[2.3,.3]],glass:[[-1.35,1.0],[-.93,1.4],[.48,1.4],[.92,1.02]],fw:[.95,1.0,.5,1.43],rw:[-1.4,.99,-.95,1.42],wf:1.45,wr:1.4});
add('wagon','normal',{L:4.8,W:1.85,body:[[-2.4,.3],[-2.4,.95],[-2.3,1.3],[-1.95,1.46],[.5,1.46],[1.05,1.0],[2.2,.82],[2.4,.65],[2.4,.3]],glass:[[-2.1,1.05],[-1.9,1.42],[.48,1.42],[.96,1.02]],fw:[1.0,1.0,.5,1.46],rw:[-2.3,1.3,-1.95,1.44],wf:1.5,wr:1.5,extra:(P,o)=>{P.chrome.push(box(.04,.04,2.2,-.86,1.5,-.6),box(.04,.04,2.2,.86,1.5,-.6))}});
add('taxi','normal',{L:4.6,W:1.85,max:26,body:S.sedan.body,glass:S.sedan.glass,fw:S.sedan.fw,rw:S.sedan.rw,wf:1.45,wr:1.4,extra:(P,o)=>{P.accent.push(box(.7,.2,.3,0,1.53,-.15));P.chrome.push(box(1.86,.07,2.4,0,.7,-.1))}});
// --- private-use vehicles
add('suv','private',{L:4.7,W:2.0,r:.42,ww:.3,max:25,cr:[7,10],by:.5,body:[[-2.35,.38],[-2.35,1.15],[-2.2,1.55],[-1.9,1.78],[.35,1.78],[1.0,1.22],[2.15,1.0],[2.35,.85],[2.35,.38]],glass:[[-2.05,1.2],[-1.86,1.72],[.32,1.72],[.92,1.24]],fw:[1.0,1.22,.35,1.76],rw:[-2.2,1.5,-1.92,1.75],wf:1.55,wr:1.5,ly:.85,ty:1.0,gy:.72,extra:(P,o)=>{P.chrome.push(box(.05,.05,2.3,-.9,1.84,-.7),box(.05,.05,2.3,.9,1.84,-.7));P.trim.push(box(2.0,.12,.3,0,.5,-2.3))}});
add('minivan','private',{L:4.9,W:1.95,body:[[-2.45,.35],[-2.45,1.2],[-2.2,1.7],[-1.0,1.8],[.6,1.72],[1.3,1.15],[2.3,.95],[2.45,.8],[2.45,.35]],glass:[[-2.1,1.25],[-1.9,1.72],[.55,1.7],[1.2,1.2]],fw:[1.25,1.17,.6,1.72],rw:[-2.2,1.7,-2.1,1.25],wf:1.55,wr:1.5,ly:.85,ty:.95});
add('pickup','private',{L:5.2,W:2.0,r:.4,ww:.28,max:25,cr:[7,10],by:.5,body:[[-.5,.4],[-.5,1.0],[-.3,1.62],[.7,1.62],[1.15,1.05],[2.5,.95],[2.6,.8],[2.6,.4]],glass:[[-.4,1.05],[-.25,1.58],[.68,1.58],[1.08,1.07]],fw:[1.12,1.07,.7,1.6],rw:[-.46,1.02,-.28,1.58],wf:1.7,wr:1.6,ly:.82,ty:.9,gy:.7,
  extra:(P,o)=>{P.paint.push(box(2.0,.14,2.1,0,.62,-1.6),box(.07,.5,2.1,-.97,.9,-1.6),box(.07,.5,2.1,.97,.9,-1.6),box(2.0,.5,.07,0,.9,-2.6),box(2.0,.5,.07,0,.9,-.55));P.trim.push(box(1.8,.04,1.95,0,.7,-1.6))}});
// --- travel vehicles
add('van','travel',{L:5.3,W:2.0,max:22,cr:[6,9],body:[[-2.65,.4],[-2.65,2.0],[-2.5,2.2],[1.3,2.2],[1.95,1.45],[2.65,1.25],[2.65,.4]],glass:[[.4,1.5],[.5,2.1],[1.3,2.1],[1.85,1.5]],fw:[1.9,1.47,1.3,2.17],wf:1.6,wr:1.6,ly:.85,ty:1.0,by:.5,extra:(P,o)=>{P.trim.push(box(.02,1.3,.04,-1.002,1.2,.0),box(.02,1.3,.04,1.002,1.2,.0),box(.04,.05,2.2,0,2.22,-.8))}});
add('minibus','travel',{L:6.8,W:2.15,max:20,cr:[6,9],body:[[-3.4,.4],[-3.4,2.45],[-3.25,2.62],[2.6,2.62],[3.2,1.8],[3.4,1.4],[3.4,.4]],glass:[[-3.0,1.5],[-3.0,2.35],[2.55,2.35],[3.0,1.55]],fw:[3.1,1.55,2.62,2.4],wf:2.1,wr:2.1,ly:.9,ty:1.05,by:.5,extra:(P,o)=>{P.accent.push(box(2.17,.16,6.4,0,1.2,-.1))}});
add('bus','travel',{L:11,W:2.6,r:.5,ww:.32,max:18,cr:[5,7],by:.62,body:[[-5.5,.5],[-5.5,3.2],[-5.3,3.35],[5.1,3.35],[5.5,3.1],[5.5,.5]],glass:[[-5.0,1.5],[-5.0,3.0],[5.0,3.0],[5.2,1.5]],fw:[5.45,1.5,5.4,3.05],wf:3.5,wr:3.4,ly:.95,ty:1.2,gy:.9,
  extra:(P,o)=>{P.trim.push(box(.04,2.1,1.3,1.302,1.55,3.8),box(.04,2.1,1.3,1.302,1.55,-.6));P.accent.push(box(2.62,.2,10.8,0,.95,0));P.chrome.push(box(1.6,.4,.05,0,3.0,5.52))}});
add('coach','travel',{L:12,W:2.55,r:.5,ww:.32,max:22,cr:[6,8],by:.7,body:[[-6,.7],[-6,3.5],[-5.7,3.8],[5.2,3.8],[6,3.0],[6,.7]],glass:[[-5.4,1.8],[-5.4,3.45],[5.2,3.45],[5.7,1.9]],fw:[5.95,1.85,5.2,3.6],wf:3.8,wr:3.8,ly:1.0,ty:1.3,gy:1.0,extra:(P,o)=>{P.accent.push(box(2.57,.22,11.8,0,1.0,0));P.trim.push(box(.04,2.2,1.1,1.28,1.8,4.2))}});
add('truck','travel',{L:8,W:2.5,r:.52,ww:.34,max:20,cr:[5,8],by:.7,body:[[1.0,.6],[1.0,2.9],[1.3,3.1],[2.8,3.1],[3.5,2.2],[3.95,2.0],[3.95,.6]],glass:[[2.2,1.9],[2.35,2.95],[3.3,2.95],[3.8,2.0]],fw:[3.8,2.0,3.3,2.98],wf:2.9,wr:2.6,ly:.95,ty:1.2,gy:1.0,
  extra:(P,o)=>{P.paint.push(box(2.5,2.7,5.6,0,2.05,-1.7));P.trim.push(box(1.2,.35,7.4,0,.75,.1));P.chrome.push(box(.1,.9,.1,-1.1,2.1,3.6),box(.1,.9,.1,1.1,2.1,3.6))}});
add('camper','travel',{L:6.8,W:2.3,max:20,cr:[5,8],by:.55,body:[[-3.4,.45],[-3.4,2.9],[-3.1,3.1],[1.5,3.1],[2.2,2.4],[3.4,1.5],[3.4,.45]],glass:[[2.3,1.6],[2.4,2.3],[3.3,1.9]],fw:[3.35,1.55,2.4,2.4],wf:2.2,wr:2.2,ly:.85,ty:1.1,extra:(P,o)=>{P.glass.push(box(.03,.7,1.4,1.16,2.1,-.6),box(.03,.7,1.4,-1.16,2.1,-.6));P.accent.push(box(2.32,.18,5.8,0,1.5,-.6))}});
// --- super cars
add('super1','super',{L:4.5,W:2.0,max:42,cr:[11,16],bev:.09,r:.36,ww:.3,by:.34,body:[[-2.25,.28],[-2.25,.66],[-1.7,.96],[-.9,1.1],[-.3,1.13],[.5,1.0],[1.5,.7],[2.25,.5],[2.25,.28]],glass:[[-.3,.8],[-.1,1.1],[.45,1.04],[1.0,.78]],fw:[1.0,.8,-.05,1.12],wf:1.45,wr:1.4,ly:.55,ty:.78,lw:.5,gy:.45,
  extra:(P,o)=>{P.paint.push(box(1.8,.06,.5,0,1.22,-2.15));P.trim.push(box(.06,.3,.2,-.7,1.05,-2.1),box(.06,.3,.2,.7,1.05,-2.1),box(1.9,.08,.55,0,.3,2.2),box(.5,.08,1.0,-.78,.55,.4),box(.5,.08,1.0,.78,.55,.4))}});
add('super2','super',{L:4.7,W:2.05,max:46,cr:[12,17],bev:.1,r:.36,ww:.32,by:.3,body:[[-2.35,.25],[-2.35,.7],[-1.9,.96],[-1.0,1.06],[-.2,1.12],[.35,1.03],[1.4,.62],[2.35,.4],[2.35,.25]],glass:[[-.7,.85],[-.5,1.1],[.2,1.08],[.7,.8]],fw:[.95,.77,.1,1.1],rw:[-.9,.95,-.6,1.08],wf:1.5,wr:1.45,ly:.5,ty:.8,lw:.55,gy:.4,
  extra:(P,o)=>{P.trim.push(box(1.7,.12,.7,0,.34,-2.3),box(2.0,.06,.5,0,.28,2.3));P.accent.push(box(1.5,.05,.4,0,1.28,-2.2),box(.05,.35,.35,-.65,1.1,-2.2),box(.05,.35,.35,.65,1.1,-2.2))}});
add('muscle','super',{L:4.9,W:1.95,max:38,cr:[10,14],bev:.07,r:.38,ww:.3,by:.38,body:[[-2.45,.3],[-2.45,.92],[-2.2,1.0],[-1.5,1.02],[-.9,1.38],[.3,1.38],[.9,1.0],[2.35,.95],[2.45,.7],[2.45,.3]],glass:[[-1.3,1.05],[-.88,1.35],[.28,1.35],[.82,1.03]],fw:[.9,1.02,.3,1.38],rw:[-1.45,1.02,-.9,1.36],wf:1.55,wr:1.5,ly:.78,ty:.9,
  extra:(P,o)=>{P.trim.push(box(.7,.1,.9,0,1.0,1.3));P.chrome.push(box(.32,.012,4.4,0,1.42,-.1),box(.32,.012,2.2,0,1.0,1.3))}});
// ---------- two-wheelers
function bikeParts(P,o){
 const k=o.k;
 for(const z of [o.fz,-o.rz]){
  const w=z>0?.14:.18;
  P.tire.push(cyl(o.r,w,0,o.r,z,'x',24));P.rim.push(cyl(o.r*.66,w+.02,0,o.r,z,'x',14));P.chrome.push(cyl(o.r*.18,w+.04,0,o.r,z,'x',8));
 }
 // fork + handlebar
 const fk=(x)=>{const g=cyl(.022,o.fh,x,0,0,'y',8);g.rotateX(-.38);return g.translate(0,o.r+o.fh*.45,o.fz-.05)};
 P.chrome.push(fk(-.1),fk(.1),cyl(.016,o.bar,0,o.hy,o.fz-.32,'x',8));
 if(o.type==='sport'){
  P.paint.push(sph(.19,0,.84,.3,1,.85,1.9),sph(.2,0,.78,.88,1,.8,1.5),box(.2,.14,.55,0,.9,-.72,-.12));
  P.trim.push(box(.3,.28,.45,0,.42,.05),box(.2,.07,.5,0,.8,-.38),box(.32,.14,.12,0,.5,-.2));
  P.chrome.push(cyl(.05,.95,.18,.34,-.5,'z',10),cyl(.06,.2,.18,.34,-1.0,'z',10,.045));
  P.glass.push(box(.2,.2,.02,0,1.05,.72,-.5));
  P.lampF.push(box(.17,.1,.07,0,.88,1.04));P.tail.push(box(.14,.06,.06,0,.95,-1.04));
 }else if(o.type==='scooter'){
  P.paint.push(box(.36,.07,.75,0,.3,0),box(.4,.75,.1,0,.68,.52,-.35),box(.34,.38,.55,0,.52,-.52),box(.36,.2,.2,0,.95,.5));
  P.trim.push(box(.28,.1,.55,0,.77,-.5),box(.3,.08,.3,0,.34,-.15));
  P.chrome.push(cyl(.04,.4,.14,.3,-.8,'z',8));
  P.lampF.push(box(.2,.12,.07,0,.98,.62));P.tail.push(box(.18,.07,.06,0,.7,-.82));
 }else{ // cruiser
  P.paint.push(sph(.2,0,.9,.35,1.05,.85,1.5),box(.46,.1,.7,0,.72,-.65).translate(0,0,0),box(.2,.04,.5,0,.64,-.55));
  P.trim.push(box(.32,.3,.5,0,.45,0),box(.3,.12,.6,0,.78,-.35),box(.32,.35,.08,0,.98,-.75));
  P.chrome.push(cyl(.05,1.0,.2,.33,-.55,'z',10),cyl(.05,1.0,-.2,.28,-.55,'z',10),cyl(.14,.26,0,.7,.1,'x',10));
  P.lampF.push(box(.2,.2,.08,0,.9,1.1));P.tail.push(box(.18,.08,.07,0,.85,-1.25));
 }
}
add('sportbike','bike',{L:2.1,W:.8,bike:1,max:44,cr:[11,16],type:'sport',r:.32,fz:.75,rz:.72,fh:.78,bar:.62,hy:1.02,seat:[.8,-.35],lean:.5,build:bikeParts});
add('scooter','bike',{L:1.8,W:.8,bike:1,max:24,cr:[6,9],type:'scooter',r:.22,fz:.6,rz:.58,fh:.6,bar:.5,hy:1.0,seat:[.78,-.45],lean:.1,build:bikeParts});
add('cruiser','bike',{L:2.5,W:.85,bike:1,max:32,cr:[8,12],type:'cruiser',r:.34,fz:.95,rz:.85,fh:.95,bar:.9,hy:1.03,seat:[.78,-.35],lean:-.2,build:bikeParts});

// ---------- materials shared by all vehicles
const mk=(c,o)=>new T.MeshStandardMaterial(Object.assign({color:c,roughness:.5,metalness:.1},o||{}));
const VM=G.vm={
 glass:mk(0x24384a,{roughness:.08,metalness:.4,transparent:true,opacity:.86}),trim:mk(0x15181b,{roughness:.8}),chrome:mk(0xc7ced4,{roughness:.22,metalness:.7}),
 tire:mk(0x111314,{roughness:.95}),rim:mk(0xaab2b9,{roughness:.3,metalness:.7}),accent:mk(0xf5f5f0,{roughness:.5}),
 lampOff:mk(0xd8d2b0,{roughness:.2,metalness:.2}),lampOn:new T.MeshBasicMaterial({color:0xfff6cf}),lampHigh:new T.MeshBasicMaterial({color:0xffffff}),
 tailOff:mk(0x5a0f0f,{roughness:.3}),tailOn:new T.MeshBasicMaterial({color:0xa01818}),tailBrake:new T.MeshBasicMaterial({color:0xff2a2a}),
 driver:new T.MeshStandardMaterial({vertexColors:true,roughness:.8})
};
const paints={};const paint=c=>paints[c]||(paints[c]=mk(c,{roughness:.3,metalness:.3}));
const cache={};
const shirts=[0x3b6fb6,0xb64a3b,0x4b9f6a,0xd8d0b0,0x6b52a6,0xd9a441];
function driverGeo(shirt){return merge([box(.46,.5,.25,0,0,0),sph(.14,0,.38,0,1,1.1,1)],[shirt,0xcaa07a])}
G.buildVehicle=(type,color)=>{
 const o=S[type];
 if(!cache[type]){
  const P={paint:[],glass:[],trim:[],chrome:[],tire:[],rim:[],accent:[],lampF:[],tail:[]};
  if(o.build)o.build(P,o);else std(P,o);
  const C=cache[type]={};for(const k in P)C[k]=P[k].length?merge(P[k]):null;
 }
 const C=cache[type],g=new T.Group(),add=(geo,m,sh)=>{if(!geo)return null;const me=new T.Mesh(geo,m);me.castShadow=sh!==false;g.add(me);return me};
 add(C.paint,paint(type==='taxi'?0xf2c200:color));add(C.glass,VM.glass,false);add(C.trim,VM.trim);add(C.chrome,VM.chrome,false);add(C.tire,VM.tire);add(C.rim,VM.rim,false);add(C.accent,type==='taxi'?mk(0xffe680,{emissive:0x806010}):(o.cat==='travel'?paint(0xeeeeee):mk(0xf0f0f0)),false);
 const lamps=C.lampF?add(C.lampF,VM.lampOff,false):null,tails=C.tail?add(C.tail,VM.tailOff,false):null;
 // driver (cars/vans/buses) or rider (bikes): a visible head+torso that disappears when the player takes over
 let driver=null;
 if(o.bike){
  driver=new T.Group();const sh=shirts[Math.floor(Math.random()*shirts.length)],sy=o.seat[0],sz=o.seat[1],l=o.lean;
  const parts=[
   box(.4,.55,.24).rotateX(.25*l+.15).translate(0,sy+.55,sz+.05),sph(.17,0,sy+1.0,sz+.18+l*.1,1,1.05,1.1),
   box(.13,.55,.22).rotateX(-1.1).translate(-.17,sy+.12,sz+.35),box(.13,.55,.22).rotateX(-1.1).translate(.17,sy+.12,sz+.35),
   box(.1,.5,.14).rotateX(-.9).translate(-.2,sy+.62,sz+.45),box(.1,.5,.14).rotateX(-.9).translate(.2,sy+.62,sz+.45)];
  const col=[sh,[0x20262d,0xb9333a,0x1f4e8a][Math.floor(Math.random()*3)],0x2a3340,0x2a3340,sh,sh];
  driver=new T.Mesh(merge(parts,col),VM.driver);g.add(driver);
 }else{
  const dz=o.fw?o.fw[0]-.6:0,dy=(o.fw?o.fw[3]:1.2)-.45;
  driver=new T.Mesh(driverGeo(shirts[Math.floor(Math.random()*shirts.length)]),VM.driver);driver.position.set(-o.W*.25,dy,Math.min(dz,o.L*.5-1));g.add(driver);
 }
 return{g,len:o.L,w:o.W,lamps,tails,driver,max:o.max,cr:o.cr,cat:o.cat,bike:!!o.bike,ly:o.ly||.7};
};
G.VEHICLE_TYPES=S;
G.CATS={normal:['hatch','sedan','wagon','taxi'],private:['suv','minivan','pickup'],travel:['van','minibus','bus','coach','truck','camper'],super:['super1','super2','muscle'],bike:['sportbike','scooter','cruiser']};

// ---------- detailed weapons (built forward-aligned: +z barrel, +y up; merged per material)
const WM={
 metal:mk(0x2d3238,{roughness:.38,metalness:.55}),dark:mk(0x15171a,{roughness:.7,metalness:.2}),wood:mk(0x7c4b22,{roughness:.55,metalness:.05}),
 steel:mk(0xa3acb5,{roughness:.28,metalness:.7}),lens:mk(0x3b8fd6,{roughness:.1,metalness:.4,emissive:0x0c2a46}),bat:mk(0xc99a5a,{roughness:.6}),tape:mk(0x1b1b1b,{roughness:.9})
};
function gun(type){
 const P={metal:[],dark:[],wood:[],steel:[],lens:[],bat:[],tape:[]};
 if(type==='pistol'){
  P.metal.push(box(.052,.056,.215,0,.034,.1),box(.036,.02,.205,0,.075,.1));P.steel.push(cyl(.011,.045,0,.034,.215,'z',10));
  P.dark.push(box(.048,.042,.19,0,-.006,.085),box(.042,.105,.058,0,-.07,-.005,.2),box(.044,.012,.062,0,-.13,-.025,.2),box(.01,.034,.075,0,-.04,.075),box(.008,.016,.012,0,.07,.015),box(.006,.014,.01,0,.07,.205),box(.012,.02,.02,0,-.03,.04,.2));
 }else if(type==='rifle'){
  P.metal.push(box(.05,.07,.34,0,0,.02),box(.045,.02,.3,0,.044,.05));P.steel.push(cyl(.012,.52,0,.012,.58,'z',12),cyl(.016,.03,0,.012,.85,'z',10));
  P.wood.push(box(.05,.105,.3,0,-.02,-.3,.1),box(.056,.058,.27,0,-.004,.3),box(.052,.03,.12,0,.05,-.2));
  P.dark.push(cyl(.021,.22,0,.075,.04,'z',14),box(.006,.045,.018,0,.045,.04),cyl(.026,.03,0,.075,.14,'z',14),box(.04,.1,.05,0,-.085,.04),box(.012,.03,.07,0,-.045,.01));
  P.lens.push(cyl(.017,.004,0,.075,.152,'z',12));
 }else if(type==='ak'){
  P.metal.push(box(.05,.075,.3,0,0,.05),box(.044,.02,.28,0,.045,.06));P.steel.push(cyl(.011,.32,0,.01,.6,'z',10),cyl(.017,.07,0,.01,.79,'z',10),cyl(.012,.28,0,.06,.36,'z',8));
  P.wood.push(box(.055,.04,.22,0,-.025,.33),box(.05,.028,.22,0,.045,.33),box(.04,.1,.05,0,-.08,-.07,.35),box(.045,.085,.28,0,-.015,-.3,.04));
  P.dark.push(box(.04,.09,.05,0,-.07,.14),box(.04,.09,.05,0,-.15,.165,-.25),box(.04,.09,.05,0,-.225,.215,-.5),box(.006,.045,.012,0,.05,.74),box(.01,.02,.04,0,.058,.02));
 }else{ // sniper
  P.metal.push(box(.05,.078,.36,0,0,0),box(.044,.022,.3,0,.048,.0));P.steel.push(cyl(.014,.8,0,.012,.6,'z',12),cyl(.009,.07,.045,.012,-.08,'x',8));
  P.dark.push(cyl(.03,.34,0,.098,.06,'z',16),cyl(.04,.06,0,.098,.25,'z',16),cyl(.034,.05,0,.098,-.14,'z',14),cyl(.022,.085,0,.012,1.02,'z',10),box(.022,.04,.03,0,.07,.0),box(.022,.04,.03,0,.07,.14),box(.05,.11,.34,0,-.03,-.34,.06),box(.052,.03,.18,0,.035,-.3),box(.01,.016,.22,-.025,-.03,.6),box(.01,.016,.22,.025,-.03,.6));
  P.lens.push(cyl(.036,.004,0,.098,.282,'z',14),cyl(.03,.004,0,.098,-.166,'z',14));
 }
 return P;
}
function bat(){
 const P={metal:[],dark:[],wood:[],steel:[],lens:[],bat:[],tape:[]};
 const lathe=(pts)=>new T.LatheGeometry(pts.map(p=>new T.Vector2(p[0],p[1])),14).rotateX(PI/2);
 P.tape.push(lathe([[.001,-.04],[.017,-.04],[.018,.05],[.018,.28],[.001,.28]]));
 P.bat.push(lathe([[.018,.28],[.024,.45],[.034,.65],[.043,.85],[.046,.95],[.04,1.0],[.001,1.0]]),sph(.026,0,0,-.045));
 return P;
}
G.weaponModel=(type,body)=>{
 const P=type==='bat'?bat():gun(type),g=new T.Group();
 for(const k in P)if(P[k].length){const m=new T.Mesh(merge(P[k]),WM[k]);g.add(m)}
 if(body){const h=new T.Group();h.position.set(0,1.2,.3);h.add(g);return h}
 g.rotation.x=PI/2;const hold=new T.Group();hold.position.set(0,-.6,0);hold.add(g);return hold;
};
})();
