// Shared globals + helpers (classic scripts, so index.html works by double-click too)
const G={keys:{},vehicles:[],peds:[],buildings:[],cells:{},parks:[],money:0,activeVehicle:null,camYaw:0,camPitch:.3,fp:false,started:false,paused:false,
 dark:0,cullCar:560,cullPed:260,pedScale:.7,hp:100,dead:false,weapon:0,
 rnd:(a,b)=>a+Math.random()*(b-a),
 clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),
 pick:a=>a[Math.floor(Math.random()*a.length)],
 lerpAng(a,b,t){const d=((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return a+d*t}};
