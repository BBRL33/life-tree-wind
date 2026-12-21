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

// A cutaway court lets the tree reach the light. The surrounding rooms
// stay below the uneven ridge, leaving an open ramp on the approach side.
export function underground(studio,world,seat,sample){
 const vault=seat.palette.route==='vault',variant=seat.setting.variant;
 const room=variant==='backrooms',mine=variant==='mine',ice=variant==='ice';
 const group=new T.Group(),rand=studio.seeded('underground '+seat.id);
 const floor=sample(seat.x,seat.z).height;
 group.position.set(seat.x,floor,seat.z);
 group.name=room?'Atrium':vault?'Sunken tomb':'Cavern mouth';world.add(group);
 const volumes=group.userData.walkVolumes=[],build=builder(group),b=build.piece;
 const wall=room?'#cab463':mine?'#886143':vault?'#817267':ice?'#80c8dc':'#635969';
 const detail=room?'#f5eac3':vault?'#bc9252':'#937a62';
 if(vault){
  b('box',room?'#b39649':'#74655c',0,-.034,0,9.8,.1,9.8);
  for(let f=0;f<(room?3:1);f++){
   const h=f*2.32;
   for(let j=0;j<4;j++){
    const a=j*PI/2;
    const slab=(c,x,y,z,w,t,d,lit=false)=>{
     b('box',c,x*cos(a)+z*sin(a),y+h,z*cos(a)-x*sin(a),w,t,d,a,0,lit);
    };
    for(const sign of [-1,1]){
     const width=j===0?3.65:5,x=(5-width*.5)*sign;
     slab(wall,x,1.1,4.98,width,2.32,.2);
     slab(detail,x,2.27,4.05,width,.14,2.18);
     slab(room?'#fffad2':'#fec674',x,2.18,3.83,.8,.045,.34,true);
     for(let k=0;k<3;k++)slab(detail,sign*(1.6+k*1.34),1.1,4.85,.033,2.2,.045);
     if(room){
      for(let j=0;j<18;j++)slab('#baa459',x+width*((j+.5)/18-.5),1.1,4.865,.022,2.17,.02);
      slab('#8b7438',x,.064,4.827,width,.128,.07);
      for(let k=0;k<6;k++)slab('#dcc369',x+width*((k+.5)/6-.5),1.16,4.842,.042,.18,.022);
     }else{
      for(let k=0;k<5;k++)slab('#5f5047',x,.12+k*.47,4.872,width,.021,.056);
      slab('#6c4632',sign*2.85,1.08,4.748,1.24,2.15,.13);
      slab('#ab7938',sign*2.85,1.16,4.658,.087,2.16,.06);
     }
     if(!f)volumes.push([x*cos(a)+4.98*sin(a),0,4.98*cos(a)-x*sin(a),width,2.3,.2,'box',a]);
    }
    for(const x of [-2.87,2.87]){
     slab(wall,x,1.1,3.4,.62,2.28,.66);
     slab(detail,x,2.06,3.4,.84,.18,.86);
     if(!f)volumes.push([x*cos(a)+3.4*sin(a),0,3.4*cos(a)-x*sin(a),.62,2.3,.66,'box',a]);
    }
   }
  }
 }else{
  const shape=studio.nature.rock(3,4);
  const m=new T.MeshStandardMaterial({color:wall,roughness:.89});
  const ridge=new T.InstancedMesh(shape,m,42),o=new T.Object3D();
  for(let i=0;i<42;i++){
   const a=.65+4.98*(i%21)/20,r=i<21?4.2:4.93;
   const x=r*sin(a),z=r*cos(a),h=3.45+rand()*2.61;
   o.position.set(x,1.25,z);o.rotation.set(.12*sin(a),a,.17*cos(a));
   o.scale.set(1.05+rand()*.26,h*.61,1.12);o.updateMatrix();ridge.setMatrixAt(i,o.matrix);
   ridge.setColorAt(i,new T.Color().setScalar(.72+rand()*.59));
  }
  ridge.castShadow=ridge.receiveShadow=true;group.add(ridge);
  ridge.userData.walkRock=true;
  group.userData.walkVolumes=undefined;
  if(!mine&&variant!=='limestone'){
   const crystal=new T.InstancedMesh(new T.OctahedronGeometry(1,0),
    new T.MeshStandardMaterial({color:ice?'#99ebf0':'#c6a2ff',metalness:.22,roughness:.19,emissive:ice?'#1b586d':'#482978'}),50);
   for(let i=0;i<50;i++){
    const a=.68+rand()*4.96,r=2.33+rand(),h=.3+1.14*rand();
    o.position.set(r*sin(a),h*.54,r*cos(a));o.rotation.set(.56*cos(i),a,.65*sin(i));
    o.scale.set(.18,h,.19);o.updateMatrix();crystal.setMatrixAt(i,o.matrix);
   }
   crystal.castShadow=true;crystal.userData.walkRock=true;group.add(crystal);
  }
 }
 for(let j=0;j<3;j++){
  const z=3.58+j*1.16,c=room?'#efe7c0':wall;
  for(const x of [-1.39,1.39]){
   b('box',c,x,1.41,z,.34,3.34,.39);
   if(vault)volumes.push([x,0,z,.34,3.1,.39,'box']);
   b('box',detail,x,2.63,z,.55,.21,.47);
   b('box',room?'#fcffff':'#ffd078',x*.862,1.4,z,.12,.39,.18,0,0,true);
  }
  b('box',c,0,2.96,z,3.8,.36,.6);
 }
 if(mine){
  for(let j=0;j<14;j++)b('box','#513532',0,.055,1.42+j*.32,1.8,.085,.16);
  for(const x of [-.57,.57])b('box','#4a4746',x,.15,3.5,.102,.137,4.35);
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
 return (stop.kind==='elevator'?max(dx,dz)<3.22:hypot(dx,dz)<3.69)||
  (dx<.92&&abs(z-stop.z)<1.12);
}

export function transit(seats){
 const stops=seats.map(s=>s.stop).filter(Boolean);
 let upper=null;
 function near(p){
  return stops.find(s=>(!upper||upper===s)&&hypot(s.x-p.x,s.z-p.z)<2.33&&abs(p.y-(upper?s.high:s.low)-1.62)<1.05);
 }
 function ride(walker,p){
  const stop=near(p);
  if(!stop)return false;
  const down=!!upper,{x,z,high,low,car,kind}=stop;
  const from=down?high:low,to=down?low:high;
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
  upper=null;
  for(const s of stops){
   s.car.position.set(s.x,s.low,s.z);
   if(s.flames)s.flames.visible=false;
  }
 }
 return {get upper(){return upper;},near,ride,reset};
}
