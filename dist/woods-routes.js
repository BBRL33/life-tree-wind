import * as T from 'three';

// Each environment has an approach. The same routes drive the terrain,
// the Walk starting points and the structures that connect different levels.
const paths={
 street:'west apocalypse liminal city town courtyard greenhouse zen ruins',
 meadow:'meadow forest orchard bamboo sunflowers desert dunes salt badlands aurora',
 ridge:'cliff mountain hill canyon mesa arch hoodoos karst valley scree cornice',
 terrace:'paddies tea vineyard quarry',
 rim:'volcano crater crevasse',
 shore:'lake shore atoll stacks islands fjord waste',
 stream:'river waterfall gorge aqueduct',
 cavern:'cave',dive:'reef',elevator:'rooftop',gondola:'skyland',ship:'moon orbit'
};
const routes=Object.fromEntries(Object.entries(paths).flatMap(([kind,names])=>names.split(' ').map(id=>[id,kind])));
export function routeFor(s){
 if(s.variant==='backrooms'||s.variant==='tomb')return 'vault';
 if(s.variant==='flood')return 'shore';
 return routes[s.place]||'meadow';
}
export function entryFor(seat){
 const {x,z,palette:p,stop}=seat;
 if(stop?.below)return {x,z:stop.z,angle:0,hint:stop.kind==='noclip'?
  'Walk onto the flickering yellow patch to slip through the ground. Press E there to return.':
  'Step into the entrance or press E to descend. Return by the same passage.'};
 if(stop)return {x,z:stop.z,angle:0,hint:'Walk up to the '+stop.name+' and press E or tap the ride button. Use it again to return.'};
 if(p.reef)return {x,z:z+7.18,angle:0,hint:'Walk forward down the shore to reach the tree below the surface.'};
 if(p.inside)return {x,z:z+4.5,angle:0,hint:'Follow the passage down to the tree.'};
 return {x,z,angle:0,radius:.3+max(.095,seat.trunkRadius-.24)*seat.model.scale.x};
}

const {sin,cos,hypot,PI,abs,max,min}=Math;
const smooth=T.MathUtils.smoothstep;
// Repeated architectural pieces share geometry, a material and a draw call.
// Collision is assigned separately to the traversable part of each structure.
function builder(group){
 const bins=new Map(),o=new T.Object3D();
 function piece(type,color,x,y,z,w,h,d,angle=0,roll=0,lit=false){
  const key=type+(lit?'Light':'');
  if(!bins.has(key))bins.set(key,{type,lit,rows:[]});
  o.position.set(x,y,z);o.rotation.set(0,angle,roll);o.scale.set(w,h,d);o.updateMatrix();
  bins.get(key).rows.push([o.matrix.clone(),new T.Color(color)]);
 }
 function finish(){
  for(const {type,lit,rows} of bins.values()){
   let g;
   if(type==='quartz'){
    const rings=[[.3,-.5],[.47,-.26],[.42,.24],[.28,.37],[0,.5]];
    const cuts=new T.LatheGeometry(rings.map(([x,y])=>new T.Vector2(x,y)),6);
    g=cuts.toNonIndexed();g.computeVertexNormals();cuts.dispose();
   }else g=type==='round'?new T.CylinderGeometry(.5,.5,1,36):type==='pod'?new T.SphereGeometry(.5,24,16):new T.BoxGeometry();
   const m=type==='quartz'?new T.MeshPhysicalMaterial({roughness:.19,metalness:.27,clearcoat:.83,emissive:'#3a215c'}):
    lit?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.55,metalness:.18});
   const batch=new T.InstancedMesh(g,m,rows.length);
   rows.forEach(([transform,c],i)=>{batch.setMatrixAt(i,transform);batch.setColorAt(i,c);});
   batch.castShadow=!lit;batch.receiveShadow=!lit;group.add(batch);
  }
 }
 return {piece,finish};
}

// Surface portals and the room below share the same horizontal position.
// Keep the threshold clear for entering from any direction.
export function passage(studio,surface,room,seat){
 const {x,z,setting:s}=seat,slip=s.variant==='backrooms',ruin=s.variant==='tomb',mine=s.variant==='mine';
 const group=new T.Group(),build=builder(group),b=build.piece;
 const low=.46,high=-13;
 const stop=seat.stop={seat,x,z:z+2.65,low,high,below:true,kind:slip?'noclip':'passage',
  name:slip?'noclip zone':ruin?'tomb entrance':mine?'mine entrance':'cave entrance'};
 group.position.set(x,low,z);group.name=stop.name;surface.add(group);
 const volumes=group.userData.walkVolumes=[];
 if(slip){
  // A piece of carpet intrudes into the surface. Skewed seams and a failing
  // strip of fluorescent light point to the break in the floor.
  for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
   const r=Math.sin(j*57+i*4);
   b('box',r<0?'#b59338':'#c4a34f',i*.57,.022+.01*r,2.65+j*.57,.563,.036,.566);
   for(let k=0;k<6;k++)b('box','#998238',i*.57+.082*(k-2.5),.043+.01*r,2.65+j*.57,.012,.005,.54);
  }
  for(const sign of [-1,1]){
   b('box','#7d7448',sign*1.5,1.29,1.37,.11,2.58,.13);
   volumes.push([sign*1.5,0,1.37,.11,2.58,.13,'box']);
   b('box','#fff3a7',sign*1.45,.06,2.65,.052,.04,2.88,0,0,true);
  }
  b('box','#827d60',0,2.62,1.38,3.28,.19,.36);
  b('box','#fffddd',0,2.51,1.38,2.71,.04,.24,0,0,true);
  const lamp=stop.lamp=new T.PointLight('#ffe58c',6,5);lamp.position.set(0,2.41,1.44);group.add(lamp);
 }else{
  const lintel=ruin||mine,stone=ruin?'#938170':'#665542';
  for(const side of [-1,1]){
   volumes.push([side*1.53,0,2.25,.72,2.93,1.72,'box']);
   for(let k=0;k<7;k++)b('box',stone,side*1.51,.22+k*.42,2.27,.61+.04*cos(k),.41,1.26);
   b('box','#ffbf68',side*1.46,1.53,2.97,.16,.33,.15,0,0,true);
   for(const h of [1.32,1.73])b('box','#483c2a',side*1.46,h,2.97,.23,.09,.23);
   if(mine)b('box','#745537',side*1.27,1.41,2.99,.22,2.92,.23);
   const light=new T.PointLight('#ffbd6b',2.4,3.2);light.position.set(side*1.4,1.5,3.13);group.add(light);
  }
  b('box',stone,0,2.99,2.31,3.96,.43,1.57);
  if(ruin)for(let i=-8;i<=8;i++)b('box','#c49b60',i*.2,2.98,3.11,.108,.18,.05,0,i*.52);
  for(let j=0;j<5;j++)b('box',mine?'#4c3328':'#726b61',0,.02+j*.035,3.35-j*.36,2.32,.09,.36);
  b('box','#110f15',0,1.46,1.34,2.54,2.96,.15);
  volumes.push([0,0,1.34,2.54,2.96,.15,'box']);
  const mat=new T.MeshStandardMaterial({color:s.variant==='ice'?'#99bcd3':'#817b70',roughness:.95});
  mat.userData.mineral=true;
  const rand=studio.seeded('portal '+seat.id);
  for(let i=0;i<22;i++){
   const a=2*PI*i/22,w=1.02+rand()*.66,h=(lintel?1.41:2.46)+rand()*.91;
   const rock=new T.Mesh(studio.nature.rock(i%3,4),mat);
   const front=cos(a)>.52;
   rock.position.set(2.58*sin(a),front?3.24:h*.39,cos(a)*2.29);
   rock.scale.set(w,front?.71:h*.74,1.23);rock.rotation.y=a;
   rock.castShadow=rock.receiveShadow=true;group.add(rock);
  }
  volumes.push([0,0,-.38,5.12,3.1,3.12,'box']);
 }
 build.finish();
 // A closed underground floor prevents the daylight terrain being visible
 // through gaps in the walls. The visible room is selected at the crossing.
 const ground=new T.MeshStandardMaterial({color:slip?'#a6883f':'#695f57',roughness:.96});
 if(studio.GT.rock&&!slip){ground.map=studio.GT.rock.map;ground.normalMap=studio.GT.rock.nor;}
 const floor=new T.Mesh(new T.PlaneGeometry(22,22).rotateX(-PI/2),ground);
 const uv=floor.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*7,uv.getY(i)*7);
 floor.position.set(x,high-.012,z);floor.receiveShadow=true;room.add(floor);
 const dark=new T.Mesh(new T.SphereGeometry(17,32,18),new T.MeshBasicMaterial({side:T.BackSide,color:slip?'#665021':'#15101b',fog:false}));
 dark.position.set(x,high,z);room.add(dark);
 return high;
}
export function tomb(world,seat){
 const group=new T.Group();
 group.name='Sunken tomb';group.position.set(seat.x,seat.floor,seat.z);world.add(group);
 const volumes=group.userData.walkVolumes=[],build=builder(group),b=build.piece;
 const wall='#817267',detail='#bc9252';
 b('box','#74655c',0,-.034,0,9.8,.1,9.8);
for(let j=0;j<4;j++){
 const a=j*PI/2;
 const slab=(c,x,y,z,w,t,d,lit=false)=>{
  b('box',c,x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a),w,t,d,a,0,lit);
 };
 for(const sign of [-1,1]){
  const width=j===0?3.65:5,x=(5-width*.5)*sign;
  slab(wall,x,1.1,4.98,width,2.32,.2);
  slab(detail,x,2.27,4.05,width,.14,2.18);
  slab('#fec674',x,2.18,3.83,.8,.045,.34,true);
  for(let k=0;k<3;k++)slab(detail,sign*(1.6+k*1.34),1.1,4.85,.033,2.2,.045);
  for(let k=0;k<5;k++)slab('#5f5047',x,.12+k*.47,4.872,width,.021,.056);
  slab('#6c4632',sign*2.85,1.08,4.748,1.24,2.15,.13);
  slab('#ab7938',sign*2.85,1.16,4.658,.087,2.16,.06);
  volumes.push([x*cos(a)+4.98*sin(a),0,4.98*cos(a)-x*sin(a),width,2.3,.2,'box',a]);
 }
 for(const x of [-2.87,2.87]){
  slab(wall,x,1.1,3.4,.62,2.28,.66);
  slab(detail,x,2.06,3.4,.84,.18,.86);
  volumes.push([x*cos(a)+3.4*sin(a),0,3.4*cos(a)-x*sin(a),.62,2.3,.66,'box',a]);
 }
}
 for(let j=0;j<3;j++){
  const z=3.58+j*1.16,c=wall;
  for(const x of [-1.39,1.39]){
   b('box',c,x,1.41,z,.34,3.34,.39);
   volumes.push([x,0,z,.34,3.1,.39,'box']);
   b('box',detail,x,2.63,z,.55,.21,.47);
   b('box','#ffd078',x*.862,1.4,z,.12,.39,.18,0,0,true);
  }
  b('box',c,0,2.96,z,3.8,.36,.6);
 }
 build.finish();
}

function tower(build,height){
 const {piece:b}=build;
 b('box','#34475a',0,height*.48,0,6.76,height*1.04,6.76);
 for(let i=0;i<4;i++){
  const a=PI*i/2,s=sin(a),c=cos(a);
  const wall=(colour,u,y,r,w,h,d,lit=false)=>b('box',colour,s*r+c*u,y,c*r-s*u,w,h,d,a,0,lit);
  for(let j=-5;j<=5;j++){
   wall('#a4a9ae',j*.61,height*.5,3.43,.07,height,.11);
   if(j===5)continue;
   for(let k=0;k<5;k++)wall((i*7+j*5+k*13)%7===1?'#edc087':'#507187',j*.61+.305,1.36+k*1.58,3.394,.55,1.15,.04);
  }
  for(let k=0;k<=5;k++)wall('#829097',0,.59+1.58*k,3.44,6.9,.13,.16);
  for(const dir of [-1,1]){
   wall('#c4c2b7',dir*3.29,.5*height,3.39,.38,height,.31);
   wall('#88979a',dir*2.26,height+.2,3.39,2.5,.47,.17);
   wall('#dfdbce',dir*2.26,height+.46,3.39,2.5,.06,.22);
  }
  if(i)wall('#88979a',0,height+.2,3.39,2.1,.46,.17);
 }
 b('box','#b6b6aa',0,height-.08,0,7.14,.16,7.14);
 for(let j=-4;j<=4;j++){
  b('box','#767c7a',j*.74,height+.002,0,.014,.012,6.7);
  b('box','#767c7a',0,height+.002,j*.74,6.7,.012,.014);
 }
 b('round','#7a6044',0,height+.012,0,2.65,.04,2.65);
 for(const x of [-2.68,2.68]){
  b('box','#af8266',x,height+.17,-1.45,.8,.36,2.88);
  b('box','#604532',x,height+.352,-1.45,.72,.026,2.77);
 }
}
function vehicle(stop){
 const {piece:b,finish}=builder(stop.car);
 const ship=stop.kind==='ship';
 b('box','#36434c',0,-.08,0,1.8,.16,1.92);
 b('box','#849197',0,.002,0,1.65,.015,1.82);
 for(const sign of [-1,1]){
  if(ship){
   b('pod','#e6ded1',sign*.99,.29,0,.74,.85,2.94);
   b('pod','#203448',sign*.96,.5,-.28,.61,.66,1.94);
   b('pod','#8da1ad',sign*1.31,.14,.29,1.63,.19,1.11,-sign*.38);
   for(const y of [.12,.37]){
    b('pod','#314354',sign*1.04,y,1.31,.42,.38,.66);
    b('pod','#5cf5ff',sign*1.04,y,1.56,.3,.27,.25,0,0,true);
   }
   b('box','#ff9e52',sign*1.15,.75,.86,.075,.85,.42,0,-sign*.34);
   b('box','#ecf8fe',sign*.75,.46,-.55,.07,.1,1.28,0,0,true);
  }else{
   for(const z of [-.81,.81]){
    b('round','#243643',sign*.83,1.23,z,.084,2.46,.084);
    b('round','#fbedbc',sign*.83,1.14,z,.09,.21,.09,0,0,true);
   }
   b('box','#38505e',sign*.84,.4,0,.085,.77,1.73);
   b('box','#d6ba89',sign*.84,1,0,.074,.074,1.72);
   b('box','#42edc0',sign*.79,1.22,-.54,.09,.18,.14,0,0,true);
   b('box','#88d0db',0,2.34,sign*.5,1.28,.04,.064,0,0,true);
  }
 }
 if(!ship)b('box','#384652',0,2.44,0,1.94,.18,2.03);
 else b('box','#224357',0,.22,-.81,1.52,.44,.24);
 finish();
}

// An elevated destination still belongs to the same scene. Keep a physical
// landing above and below it, even while its vehicle is at the opposite end.
export function elevated(studio,world,seat){
 const kind=seat.palette.route,roof=kind==='elevator',ship=kind==='ship';
 const high=roof?8.6:ship?14:10.4;
 const station=new T.Group(),car=new T.Group();
 station.position.set(seat.x,0,seat.z);
 station.userData.walkVolumes=roof?[[0,-.25,0,6.94,high+.25,6.94,'box']]:[];
 station.name=seat.title+' landing';world.add(station);
 const stop=seat.stop={kind,car,high,low:.54,x:seat.x,z:seat.z+4.28,seat,
  name:roof?'elevator':ship?'spaceship':'sky lift'};
 car.name=stop.name;car.userData.walkVolumes=[];world.add(car);car.position.set(stop.x,stop.low,stop.z);
 vehicle(stop);
 const build=builder(station),b=build.piece;
 if(ship){
  b('round','#404957',0,.448,4.28,4.37,.11,4.37);
  b('round','#707680',0,.498,4.28,3.99,.023,3.99);
  for(let j=0;j<36;j++){
   const a=j*PI/18;
   b('box',j%3===0?'#ffe299':'#454b57',1.88*sin(a),.523,4.28+1.88*cos(a),.24,.026,.12,a,0,j%3===0);
  }
  const flames=new T.Group();
  const plume=new T.MeshBasicMaterial({color:'#67d8ff',opacity:.47,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  for(const x of [-.89,.89]){
   const nozzle=new T.Mesh(new T.CylinderGeometry(.24,.14,.24,20),new T.MeshStandardMaterial({color:'#465465',metalness:.62}));
   nozzle.position.set(x,-.11,.32);car.add(nozzle);
   for(let j=0;j<3;j++){
    const length=1.69-j*.42;
    const jet=new T.Mesh(new T.CylinderGeometry(.187-j*.041,.008,length,22,4,true),plume);
    jet.position.set(x,-.23-length/2,.32);flames.add(jet);
   }
  }
  stop.flames=flames;flames.visible=false;car.add(flames);
 }
 if(roof)tower(build,high);
 else{
  // Irregular tapered underside with a continuous, walkable top.
  const profile=ship?Array.from({length:24},(_,i)=>{
   const a=i/23*PI/2;
   return [3.88*sin(a),-3.9*cos(a)];
  }):[[0,-4.7],[.6,-4.4],[1.23,-3.1],[2.48,-2.23],[3.41,-1.43],[3.86,-.5],[3.88,0]];
  const shape=new T.LatheGeometry([...profile,[0,0]].map(([x,y])=>new T.Vector2(x,y)),88);
  const p=shape.attributes.position;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=studio.groundNoise(x*1.2,z*1.2+y,3);
   const f=1+(.035+.34*smooth(-y,0,2))*(n-.42);
   p.setXYZ(i,x*f,y*(ship?.93+.13*n:.75+.49*n),z*f);
  }
  shape.computeVertexNormals();
  const alien=seat.setting.place==='orbit',color=alien?'#8c669f':ship?'#ada9a7':'#89a457';
  const rock=new T.Mesh(shape,new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.97}));
  if(studio.GT?.rock){rock.material.normalMap=studio.GT.rock.nor;rock.material.normalScale.setScalar(.42);}
  rock.position.y=high;rock.castShadow=rock.receiveShadow=true;station.add(rock);
  const rand=studio.seeded('planet'+seat.id);
  for(let i=0;i<72;i++){
   const a=rand()*PI*2,r=1.64+rand()*1.98,x=r*sin(a),z=r*cos(a),w=.1+rand()**2*.8;
   if(abs(x)<1.32&&z>0)continue;
   if(alien&&i%3===0){
    b('quartz','#c2a3ff',x,.64*w+high,z,w*.56,w*1.66,w*.56,a,.32);
    b('quartz','#8bcee9',x+w*.22,.35*w+high,z,w*.31,w*.95,w*.36,a,-.41);
   }else b('pod',i%2?color:alien?'#b38fcd':ship?'#777986':'#617947',x,high,z,w,w*.48,w*.89,a);
  }
 }
 for(const y of [stop.low,high]){
  b('box','#435668',0,y-.1,4.19,2.42,.2,2.16);
  for(const sign of [-1,1]){
   b('box',ship?'#69eaf6':'#ffe1ac',sign*1.05,y,4.28,.065,.03,1.92,0,0,true);
   b('box','#233f4c',sign*1.05,y+.51,5.1,.14,1.02,.15);
   b('box','#87f5da',sign*1.05,y+1.06,5.1,.16,.13,.16,0,0,true);
  }
 }
 if(!ship)for(const x of [-1.04,1.04])b('round','#526779',x,high/2+1.29,4.39,.104,high+2.58,.104);
 build.finish();
 return high;
}

export function onLanding(stop,x,z){
 const dx=abs(x-stop.x),dz=abs(z-stop.seat.z);
 if(stop.below)return stop.kind==='noclip'?max(dx,dz)<7.26:
  stop.seat.setting.variant==='tomb'?max(dx,dz)<4.59:hypot(dx,dz)<3.56||dx<1.02&&dz<4.3;
 return (stop.kind==='elevator'?max(dx,dz)<3.22:hypot(dx,dz)<3.69)||
  (dx<.92&&abs(z-stop.z)<1.12);
}

export function transit(seats){
 const stops=seats.map(s=>s.stop).filter(Boolean);
 let upper=null,blackout=0;
 function near(p){
  return stops.find(s=>(!upper||upper===s)&&hypot(s.x-p.x,s.z-p.z)<(s.below?2.18:2.33)&&abs(p.y-(upper?s.high:s.low)-1.62)<1.05);
 }
 function ride(walker,p){
  const stop=near(p);
  if(!stop)return false;
  const down=!!upper,{x,z,high,low,car,kind}=stop;
  const from=down?high:low,to=down?low:high;
  if(stop.below){
   const noclip=kind==='noclip';
   return walker.board(noclip?1.32:2.12,(u,start)=>{
    const enter=smooth(u,0,.36),travel=smooth(u,.23,.77),leave=smooth(u,.7,1);
    blackout=smooth(u,.19,.38)*(1-smooth(u,.62,.84));
    return {x:start.x+(x-start.x)*enter,y:start.y+(to-start.y)*travel,
     z:start.z+(z-start.z)*enter+(down?1.44:-.42)*leave};
   },()=>{upper=down?null:stop;blackout=0;});
  }
  return walker.board(kind==='ship'?4.3:3.2,(u,start)=>{
   const enter=smooth(u,0,.18),flight=smooth(u,.18,.83),leave=smooth(u,.83,1);
   const offset=(kind==='ship'?1.7:0)*sin(PI*flight);
   const y=from+(to-from)*flight;
   car.position.set(x,y,z+offset);
   if(stop.flames){
    stop.flames.visible=flight>.025&&flight<.975;
    stop.flames.scale.y=.93+.17*sin(u*164);
   }
   return {x:start.x+(x-start.x)*enter,y:start.y+(y-start.y)*enter,
    z:start.z+(z-start.z)*enter+offset+(down?.78:-.71)*leave};
  },()=>{upper=down?null:stop;});
 }
 function reset(){
  upper=null;blackout=0;
  for(const s of stops){
   if(s.below)continue;
   s.car.position.set(s.x,s.low,s.z);
   if(s.flames)s.flames.visible=false;
  }
 }
 return {get upper(){return upper;},get blackout(){return blackout;},near,ride,reset};
}
