import * as T from 'three';
import {builder} from './woods-routes.js?v=93';

const {min,max,abs,hypot,sin,cos,PI,round}=Math;
const {smoothstep:ss,lerp}=T.MathUtils;
const block={rooftop:[2.38,1],backrooms:[2.16,3],cave:[2.4,2],tomb:[2.4,2]};
const directions=[[0,1],[1,0],[0,-1],[-1,0]];
const key=(x,z)=>x*10000+z;

// Existing room doors and the gap in the rooftop parapet face +Z.
// Reserve an entire clear aisle even for a pair placed on a diagonal.
export function sharedLayout(points,realm){
 if(!block[realm])return points;
 const [pitch,r]=block[realm],step=realm==='rooftop'?15.8:18.8;
 const expand=max(1,Math.SQRT2*(2*r+2)*pitch/step);
 const snap=x=>round(x*expand/pitch)*pitch;
 return points.map(p=>({x:snap(p.x),z:snap(p.z)}));
}

// Each link has a destination door. Record just the openings actually
// traversed so parallel galleries don't silently merge along their sides.
export function floorPlan(seats,realm,pairs){
 const [pitch,r]=block[realm],occupied=new Set(),cells=new Map();
 const doors=seats.map(s=>{
  const i=round(s.x/pitch),j=round(s.z/pitch);
  for(let x=i-r;x<=i+r;x++)for(let z=j-r;z<=j+r;z++)occupied.add(key(x,z));
  return {x:i,z:j+r+1};
 });
 const get=(x,z)=>cells.get(key(x,z));
 function put({x,z}){
  if(!get(x,z))cells.set(key(x,z),{x,z,open:[false,false,false,false]});
  return get(x,z);
 }
 function entrance(door){
  const c=put(door);c.door=true;c.open[2]=true;
 }
 function route(door,target){
  const queue=[door],seen=new Set([key(door.x,door.z)]);
  for(let i=0;i<queue.length;i++){
   let p=queue[i];
   if(target?p.x===target.x&&p.z===target.z:get(p.x,p.z)){
    while(p.parent){
     put(p.parent).open[p.dir]=true;
     put(p).open[(p.dir+2)%4]=true;
     p=p.parent;
    }
    entrance(door);
    if(target)entrance(target);
    return;
   }
   // Continue straight on a tie to avoid a staircase of tiny elbows.
   for(let k=0;k<4;k++){
    const dir=((p.dir||0)+k)%4,[u,v]=directions[dir];
    const x=p.x+u,z=p.z+v,id=key(x,z);
    if(occupied.has(id)||seen.has(id))continue;
    seen.add(id);queue.push({x,z,dir,parent:p});
   }
  }
 }
 if(pairs){
  for(const [i,j] of pairs)route(doors[i],doors[j]);
 }else if(seats.length>1){
  entrance(doors[0]);
  for(const door of doors.slice(1))route(door);
 }
 const half=pitch*(r+.5);
 function contains(x,z){
  const i=round(x/pitch),j=round(z/pitch);
  const c=get(i,j);
  if(c){
   const dx=x-i*pitch,dz=z-j*pitch;
   return directions.every(([u,v],k)=>c.open[k]||dx*u+dz*v<pitch/2-.21);
  }
  return seats.some(s=>{
   const dx=abs(x-s.x),dz=z-s.z;
   if(!s.solo&&seats.length>1&&dx<.86&&dz>0&&dz<=half)return true;
   if(realm==='cave')return hypot(dx,dz)<3.54;
   return max(dx,abs(dz))<(realm==='tomb'?4.57:half-.29);
  });
 }
 return {cells,pitch,half,contains};
}

function corridors(studio,world,seats,field,ticks){
 const realm=field.realm,roof=realm==='rooftop',office=realm==='backrooms',tomb=realm==='tomb';
 const {cells,pitch:w,half,contains}=floorPlan(seats,realm,field.pairs),y=seats[0].altitude;
 field.network={contains,height:y,cells,pitch:w};
 const route=new T.Group(),cover=new T.Group();
 route.name=roof?'Rooftop footbridges':office?'Fluorescent passages':tomb?'Burial galleries':'Mine tunnels';
 route.userData.walkVolumes=[];route.position.y=y;route.add(cover);world.add(route);
 const deck=builder(route),lid=builder(cover),b=deck.piece;
 const rand=studio.seeded('corridors '+realm);
 const edge=w*.5,height=office?2.47:2.85,stone=tomb?'#897960':'#594c42';
 const wall=office?'#cdb969':stone,trim=office?'#6b5234':tomb?'#80532e':'#543827';
 const metal='#304756',cap='#9bafbd',light=roof?'#95f8ff':office?'#fffcd3':'#ffc474';
 for(const c of cells.values()){
  const x=c.x*w,z=c.z*w;
  const base=roof?'#465662':office?'#997938':stone;
  b('box',base,x,-.126,z,w,.25,w);
  const tiles=roof?6:office?3:4;
  for(let j=0;j<tiles;j++){
   const tone=roof?j%2?'#71828b':'#778893':office?rand()<.5?'#b39649':'#ac9046':rand()<.5?'#796c5d':'#726655';
   b('box',tone,x,.001,z+w*((j+.5)/tiles-.5),w-.018,.014,w/tiles-.014);
  }
  if(!roof){
   lid.piece('box',office?'#e3d8b7':stone,x,height,z,w,.17,w);
   if(office||c.door||abs(c.x+c.z)%2===0){
    lid.piece('box',office?'#868363':trim,x,height-.112,z,1.44,.08,.51);
    for(const s of [-1,1])lid.piece('box',light,x,height-.17,z+s*.11,1.31,.045,.12,0,0,true);
   }
  }
  for(let i=0;i<4;i++){
   if(c.open[i])continue;
   const a=i*PI/2,[u,v]=directions[i];
   const piece=(color,t,h,r,width,size,depth,lit=false,roll=0)=>
    b('box',color,x+u*r+v*t,h,z+v*r-u*t,width,size,depth,a,roll,lit);
   if(roof){
    piece(metal,0,-.185,edge-.062,w,.49,.148);
    piece(cap,0,1.09,edge-.061,w,.077,.105);
    for(let k=0;k<3;k++)piece(metal,0,.32+.22*k,edge-.052,w,.029,.04);
    for(const t of [-.46,0,.46]){
     piece(metal,t*w,.51,edge-.057,.084,1.16,.082);
     piece(cap,t*w,.12,edge-.057,.128,.28,.132);
    }
    piece(light,0,.163,edge-.142,w*.87,.037,.042,true);
    for(const sign of [-1,1])piece('#627986',sign*w*.242,-.513,edge-.074,w*.57,.095,.092,false,sign*.51);
    piece(metal,0,-.841,edge-.08,w,.14,.147);
    if((abs(c.x+c.z)%4)===2){
     piece(metal,0,-4.71,edge-.113,.226,7.88,.207);
     piece(cap,0,-1.031,edge-.11,.468,.37,.34);
     piece(cap,0,-7.647,edge-.11,.412,.72,.413);
    }
    if(c.door)piece('#ffc979',0,1.16,edge-.061,.18,.12,.19,true);
   }else{
    piece(wall,0,height/2,edge-.044,w,height,.09);
    for(const h of [.13,height-.19])piece(trim,0,h,edge-.103,w,.15,.068);
    if(office){
     for(let k=-9;k<=9;k++){
      const t=w*k/20;
      piece(k%2?'#bca75d':'#dbc778',t,1.13,edge-.093,.019,1.91,.01);
      for(const h of [.61,1.38])piece('#ac9656',t,h,edge-.102,.05,.05,.014,false,.785);
     }
    }else{
     for(let k=0;k<6;k++)for(let j=0;j<3;j++){
      const shade=tomb?rand()<.5?'#998567':'#87745e':rand()<.5?'#6a5b4e':'#584e47';
      piece(shade,(j-1)*w/3,.24+k*.467,edge-.098,w/3-.017,.448,.055+rand()*.094);
     }
     for(const sign of [-1,1])piece(trim,sign*(edge-.12),height/2,edge-.15,.17,height,.17);
     if(tomb){
      piece('#c69953',0,2.26,edge-.22,w,.094,.075);
      for(let k=-3;k<=3;k++){
       piece('#987846',k*.26,2.02,edge-.19,.138,.138,.049,false,.785);
       piece('#287568',k*.26,2.02,edge-.22,.073,.073,.023,false,.785);
      }
     }else{
      const place=field.nearest(x,z).setting.variant;
      for(let k=0;k<8;k++){
       const t=(rand()-.5)*(w-.13),r=.09+.19*rand(),h=.19+rand()*.44;
       const gem=place==='ice'||place==='crystal';
       const colour=place==='ice'?'#88c4d7':gem?'#648b88':'#8f785e';
       b(gem?'quartz':'pod',colour,x+u*(edge-.197)+v*t,h*.34,z+v*(edge-.197)-u*t,r,h,r,a,t*.27);
       b('quartz',stone,x+u*(edge-.34)+v*t,height-.13,z+v*(edge-.34)-u*t,.149,h*.91,.12,0,PI);
      }
      if(place==='mine')for(const post of [-1,1]){
       piece('#826044',post*.68,1.27,edge-.167,.142,2.6,.167);
       piece('#524338',post*.68,1.74,edge-.172,.163,.104,.201);
      }
     }
     piece(light,0,1.61,edge-.242,.139,.31,.137,true);
     for(const h of [1.423,1.796])piece(trim,0,h,edge-.235,.24,.096,.24);
    }
   }
  }
 }
 if(!roof){
  if(!office&&cells.size){
   // A hand-height pool of soft light moves between successive sconces.
   const glow=new T.PointLight(tomb?'#ffad52':'#c2bb99',0,5);
   route.add(glow);
   ticks.push(()=>{
    const {x,z}=studio.camera.position;
    glow.visible=field.walking;
    glow.position.set(x,1.94,z);
    glow.intensity=field.walking&&cells.has(key(round(x/w),round(z/w)))?4.8:0;
   });
  }
  // Hide ceilings only for the overhead cutaway. The shared dark exterior
  // keeps a daylight sky from leaking into a chamber or its passages.
  const backdrop=new T.Mesh(new T.SphereGeometry(280,32,18),new T.MeshBasicMaterial({
   side:T.BackSide,color:office?'#594528':'#18151c',fog:false,depthWrite:false}));
  backdrop.renderOrder=-10;world.add(backdrop);
  ticks.push(()=>{cover.visible=!!field.walking;backdrop.position.copy(studio.camera.position);});
  for(const s of seats){
   const {x,z}=s;
   if(!office){
    b('box',stone,x,-.107,z,half*2,.208,half*2);
    if(!tomb){
     for(let j=1;j<16;j++){
      const a=j*PI/8;
      b('box','#453e3d',x+5.37*sin(a),5.52,z+5.37*cos(a),2.37,11.15,.34,a);
     }
     lid.piece('box','#4b4242',x,10.5,z,11,.27,11);
    }else{
     lid.piece('box','#534335',x,8,z,10.16,.25,10.16);
     for(const side of [-1,1]){
      b('box','#625447',x+side*5.04,5.07,z,.187,5.93,10.28);
      b('box','#625447',x,5.07,z+side*5.04,10.28,5.93,.187);
     }
    }
   }
   if(s.solo||seats.length===1)b('box',wall,x,height/2,z+half-.06,w+.12,height,.15);
   if(!office){
    for(const side of [-1,1]){
     b('box',stone,x+side*1.29,1.5,z+half-1.45,.32,3.18,3.14);
     b('box',trim,x+side*1.13,1.42,z+half-.21,.16,2.9,.22);
     b('box',light,x+side*1.03,1.77,z+half-.21,.109,.41,.157,0,0,true);
    }
    lid.piece('box',stone,x,2.93,z+half-1.37,2.96,.26,3.03);
   }
  }
 }
 deck.finish();lid.finish();
}

// Linked islands need a dock for every destination, including loops.
export function cableLayout(seats,pairs){
 const edges=[];
 for(const s of seats)s.docks=[];
 function dock(seat,other){
  const bearing=Math.atan2(other.z-seat.z,other.x-seat.x);
  const d={kind:'cable',seat,other,bearing,y:10.4};
  seat.docks.push(d);return d;
 }
 function link(a,b){edges.push([dock(a,b),dock(b,a)]);}
 if(pairs){
  for(const [i,j] of pairs)link(seats[i],seats[j]);
 }else{
  const joined=[seats[0]],todo=seats.slice(1);
  while(todo.length){
   let start,end,length=Infinity;
   for(const a of joined)for(const b of todo){
    const d=hypot(b.x-a.x,b.z-a.z);
    if(d<length){start=a;end=b;length=d;}
   }
   link(start,end);joined.push(end);todo.splice(todo.indexOf(end),1);
  }
 }
 // Separate platforms when several links leave in the same direction.
 for(const seat of seats){
  const docks=seat.docks.sort((a,b)=>a.bearing-b.bearing);
  const gap=min(.82,2*PI/docks.length);
  for(let pass=0;pass<24&&docks.length>1;pass++){
   let moved=false;
   for(let i=0;i<docks.length;i++){
    const a=docks[i],b=docks[(i+1)%docks.length];
    const push=(gap-(b.bearing-a.bearing+(b===docks[0]?2*PI:0)))/2;
    if(push>.0001){a.bearing-=push;b.bearing+=push;moved=true;}
   }
   if(!moved)break;
  }
  for(const d of docks){
   d.u=cos(d.bearing);d.v=sin(d.bearing);
   d.x=seat.x+4.24*d.u;d.z=seat.z+4.24*d.v;
  }
 }
 return edges;
}
export function onIsland(seat,x,z){
 const dx=x-seat.x,dz=z-seat.z;
 return hypot(dx,dz)<3.61||seat.docks.some(d=>{
  const along=dx*d.u+dz*d.v;
  return along>2.89&&along<4.95&&abs(dx*d.v-dz*d.u)<.94;
 });
}

function gondolas(studio,world,seats,field,edges){
 const line=new T.Group(),build=builder(line),b=build.piece;
 line.name='Island gondolas';line.userData.walkVolumes=[];world.add(line);
 field.network={height:10.4,contains:(x,z)=>seats.some(s=>onIsland(s,x,z))};
 const dark='#2c4650',cream='#f3ddad',brass='#bb7c3b';
 for(const [a,d] of edges){
  const span=hypot(a.x-d.x,a.z-d.z),sag=min(1.76,.045*span);
  const along=(u,h=0,shift=0)=>new T.Vector3(lerp(a.x,d.x,u)+a.v*shift,
   a.y+h-4*sag*u*(1-u),lerp(a.z,d.z,u)-a.u*shift);
  const angle=Math.atan2(a.u,a.v);
  for(const side of [-1,1]){
   const points=Array.from({length:41},(_,i)=>along(i/40,3.84,side*.29));
   const cable=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),56,.029,8,false),
    new T.MeshStandardMaterial({color:dark,metalness:.62,roughness:.48}));
   cable.castShadow=true;line.add(cable);
  }
  for(const stop of [a,d]){
   const {x,y,z,u,v}=stop,rot=Math.atan2(u,v);
   const slab=(c,t,h,r,w,size,l,lit=false)=>b('box',c,x+v*t+u*r,y+h,z-u*t+v*r,w,size,l,rot,0,lit);
   slab(dark,0,-.19,-.42,2.54,.26,2.96);
   for(let i=0;i<12;i++)slab(i%2?'#b88954':'#bf955b',0,-.035,.93-i*.246,2.48,.073,.232);
   for(const s of [-1,1]){
    slab(brass,s*1.12,1.99,.08,.15,4.12,.18);
    slab(dark,s*1.12,.58,-.5,.094,1.29,2.43);
    slab(cream,s*1.12,1.22,-.5,.131,.065,2.47);
    slab('#89f2cf',s*1.12,1.79,-.026,.126,.38,.085,true);
    slab(dark,s*.29,3.93,0,.15,.31,.86);
   }
   slab(dark,0,4.1,0,2.86,.17,.94);
   slab(brass,0,4.22,0,3,.093,1.08);
   slab('#fff0b7',0,4,-.47,2.03,.071,.084,true);
  }
  // One physical cabin per line. If a visitor starts at the other dock
  // the empty car approaches first, then carries them across.
  const car=new T.Group();car.name='Cable car';car.rotation.y=angle;
  car.userData.walkVolumes=[];world.add(car);
  const cab=builder(car),part=cab.piece;
  part('box',dark,0,-.083,0,1.85,.15,1.95);
  part('box','#b69253',0,-.009,0,1.74,.02,1.93);
  for(const s of [-1,1]){
   part('box','#973c27',s*.86,.41,0,.108,.79,1.93);
   for(const z of [-.91,.91])part('round',brass,s*.86,1.23,z,.096,2.46,.096);
   for(const y of [.18,.71,1.16])part('box',cream,s*.86,y,0,.141,.057,1.94);
   part('box',dark,0,3.64,s*.36,.85,.16,.17);
   part('box',dark,0,3.12,s*.36,.11,1.11,.15);
   for(const t of [-1,1])part('pod',brass,s*.29,3.87,t*.36,.19,.29,.29);
   part('box','#ffe2a1',0,2.36,s*.74,1.4,.059,.096,0,0,true);
  }
  part('box','#973c27',0,2.45,0,1.96,.168,2.13);
  part('box',cream,0,2.57,0,1.84,.095,2.02);cab.finish();
  let parked=0;
  const reset=()=>{parked=0;car.position.copy(along(0));};
  reset();
  for(const [index,stop] of [a,d].entries()){
   stop.reset=reset;
   stop.go=walker=>{
    const pickup=parked!==index?min(2.4,span/10):0;
    const travel=2.67+span/5.2,duration=pickup+travel+1.1;
    return walker.board(duration,(u,start)=>{
     const time=u*duration,entry=ss(time,pickup,pickup+.51);
     const t=ss(time,pickup+.51,pickup+.51+travel),exit=ss(time,duration-.59,duration);
     const at=time<pickup?lerp(parked,index,ss(time,0,pickup)):lerp(index,1-index,t);
     car.position.copy(along(at));
     return {x:lerp(start.x,car.position.x,entry)+stop.u*exit*1.37,
      y:lerp(start.y,car.position.y,entry),z:lerp(start.z,car.position.z,entry)+stop.v*exit*1.37};
    },()=>{parked=1-index;});
   };
  }
 }
 build.finish();
 // A bank of cloud below the islands and a receding archipelago beyond.
 const random=studio.seeded('floating horizon'),mist=new T.Group();mist.userData.walkVolumes=[];world.add(mist);
 const rock=studio.nature.rock(2,4),basalt=new T.MeshStandardMaterial({color:'#736155',roughness:.96});
 basalt.userData.mineral=true;
 const radius=max(...seats.map(s=>hypot(s.x,s.z)))+24;
 const stones=new T.InstancedMesh(rock,basalt,55);
 const leaves=new T.InstancedMesh(studio.nature.plant('tree',1,true),studio.nature.leaves(),55);
 const o=new T.Object3D();
 for(let i=0;i<55;i++){
  const r=radius+random()*42,a=i*2.39996,s=1.31+random()*3.62;
  o.position.set(sin(a)*r,random()*16-7,cos(a)*r);
  o.scale.set(s,s*1.41,s);o.rotation.y=a;o.updateMatrix();stones.setMatrixAt(i,o.matrix);
  o.position.y+=s*.95;o.scale.setScalar(s*1.09);o.updateMatrix();leaves.setMatrixAt(i,o.matrix);
 }
 mist.add(stones,leaves);
 const clouds=new T.Mesh(new T.PlaneGeometry(600,600).rotateX(-PI/2),new T.ShaderMaterial({
  uniforms:{mist:{value:field.mist},time:{value:0}},vertexShader:`varying vec2 p;
   void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 p;uniform vec3 mist;uniform float time;
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.54);}
   float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
   void main(){
    vec2 q=p*.07+time*vec2(.008,.002);
    float billow=.5*n(q)+.28*n(q*2.3)+.14*n(q*5.1)+.08*n(q*10.7);
    float h=smoothstep(.27,.71,billow)*(1.-smoothstep(36.,152.,length(p-cameraPosition.xz)));
    gl_FragColor=vec4(mix(mist,mist*1.34+vec3(.13),h),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`}));
 clouds.position.y=-11;mist.add(clouds);
 return t=>{clouds.material.uniforms.time.value=t;};
}

export function joinHabitats(studio,world,seats,field,ticks,edges){
 if(block[field.realm])corridors(studio,world,seats,field,ticks);
 if(field.realm==='skyland')ticks.push(gondolas(studio,world,seats,field,edges));
}
