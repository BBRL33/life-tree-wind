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
 if(seat.direct){
  const hint={rooftop:'Follow the lit walkways between rooftops.',skyland:'Walk to the wooden frame and press E or tap to zipline to the next island.',
   backrooms:'Follow the fluorescent passages to the other atriums.',cave:'Follow the lanterns through the connecting tunnels.',
   tomb:'Follow the stone galleries between tombs.',space:'Follow the mineral trails between trees.',reef:'Walk across the seabed to the other trees.'};
  return {x,z,angle:0,radius:.3+max(.095,seat.trunkRadius-.24)*seat.model.scale.x,hint:seat.solo?'You start beside the tree.':hint[seat.direct]};
 }
 if(stop?.below)return {x,z:stop.z+(stop.kind==='door'?1.65:0),angle:0,hint:stop.kind==='door'?
  'Approach the yellow door. Walk through in either direction.':
  'Walk down the steps into the chamber and back up to return.'};
 if(stop)return {x,z:stop.z,angle:0,hint:'Walk up to the '+stop.name+' and press E or tap the ride button. Use it again to return.'};
 if(p.reef)return {x,z:z+7.18,angle:0,hint:'Walk forward down the shore to reach the tree below the surface.'};
 if(p.inside)return {x,z:z+4.5,angle:0,hint:'Follow the passage down to the tree.'};
 return {x,z,angle:0,radius:.3+max(.095,seat.trunkRadius-.24)*seat.model.scale.x};
}

const {sin,cos,hypot,PI,abs,max,min}=Math;
const smooth=T.MathUtils.smoothstep;
// Repeated architectural pieces share geometry, a material and a draw call.
// Collision is assigned separately to the traversable part of each structure.
export function builder(group){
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

// The thresholds coincide on both sides. The descending stair runs
// underneath the landscape and ends at the front of the buried chamber.
export function passage(studio,surface,room,seat){
 const {x,z,setting:s}=seat,slip=s.variant==='backrooms',ruin=s.variant==='tomb',mine=s.variant==='mine';
 const group=new T.Group(),build=builder(group),b=build.piece;
 const low=.46,high=slip?low:-13;
 const length=slip?0:18,gate=slip?7.56:6.35;
 const stop=seat.stop={seat,x,z:z+3.24,low,high,below:true,length,gate,kind:slip?'door':'passage',
  name:slip?'yellow door':ruin?'tomb entrance':mine?'mine entrance':'cave entrance'};
 stop.center=stop.z-length-gate;
 room.position.z=stop.center-z;
 group.position.set(x,low,z);group.name=stop.name;surface.add(group);
 const volumes=group.userData.walkVolumes=[];
 if(slip){
  // A normal-sized office door standing on its own. The corridor
  // visible in the opening is much larger than the frame outside.
  for(const side of [-1,1]){
   b('box','#544328',side*1.24,1.39,3.24,.28,2.78,.41);
   b('box','#d0a54c',side*1.23,1.39,3.47,.246,2.78,.086);
   b('box','#eee2ab',side*1.103,1.33,3.41,.045,2.66,.15);
   volumes.push([side*1.24,0,3.24,.27,2.78,.45,'box']);
  }
  b('box','#7e6035',0,2.81,3.24,2.76,.32,.48);
  b('box','#d5bc7d',0,2.78,3.51,2.74,.26,.073);
  b('box','#fff5ae',0,2.762,3.568,1.68,.086,.072,0,0,true);
  b('box','#c6a14c',0,.009,3.61,2.44,.03,1.17);
  for(let i=-13;i<=13;i++)b('box','#ad8a32',i*.085,.026,3.64,.018,.006,1.07);
  const lamp=stop.lamp=new T.PointLight('#ffe58c',6,5);lamp.position.set(0,2.41,3.73);group.add(lamp);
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
  b('box',stone,0,2.82,3.03,2.59,.34,.47);
  b('box',stone,0,.008,3.28,2.41,.032,.54);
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
 // A solid back, with the visitor approaching from the front only.
 b('box',slip?'#8d7343':'#16151a',0,1.33,3.108,2.44,2.66,.118);
 volumes.push([0,0,2.81,2.65,3,.17,'box']);
 build.finish();
 // A closed underground floor prevents the daylight terrain being visible
 // through gaps in the walls. The visible room is selected at the crossing.
 const ground=new T.MeshStandardMaterial({color:slip?'#a6883f':'#695f57',roughness:.96});
 if(studio.GT.rock&&!slip){ground.map=studio.GT.rock.map;ground.normalMap=studio.GT.rock.nor;}
 const floor=new T.Mesh(new T.PlaneGeometry(22,22).rotateX(-PI/2),ground);
 const uv=floor.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*7,uv.getY(i)*7);
 floor.position.set(x,high-.012,z);floor.receiveShadow=true;room.add(floor);
 const dark=new T.Mesh(new T.SphereGeometry(65,32,18),new T.MeshBasicMaterial({side:T.BackSide,color:slip?'#665021':'#15101b',fog:false}));
 dark.position.set(x,high,z);room.add(dark);
 return high;
}

// Burial hall arranged around a central spirit path. Each bronze outer
// coffin has a stepped stone bier, binding straps and a jade seal.
function funeraryHall(group,build,volumes,enclosed){
 const b=build.piece,bronze='#806334',brass='#d3a658',jade='#459e88',oxide='#23524b';
 const ash='#57545a',slate='#423f42',red='#78271c',beam='#53241e';
 const lamp='#ffbd59',stone='#7d7061';
 const kind=new T.MeshStandardMaterial({color:'#3c665c',metalness:.61,roughness:.36});
 const lid=new T.Shape();
 lid.moveTo(-.49,0);lid.lineTo(.49,0);lid.lineTo(.49,.08);
 lid.bezierCurveTo(.36,.38,-.36,.38,-.49,.08);lid.closePath();
 const arch=new T.ExtrudeGeometry(lid,{depth:2.33,bevelThickness:.056,bevelSize:.04,bevelSegments:4,curveSegments:18});
 const link=new T.TorusGeometry(.064,.014,7,16),chain=new T.MeshStandardMaterial({color:'#967647',metalness:.63,roughness:.46});
 const chainPieces=[],m=new T.Object3D();
 const ring=(x,y,z,r,tint)=>{
  const band=new T.Mesh(new T.TorusGeometry(r,.063,10,48),new T.MeshStandardMaterial({color:tint,metalness:.38}));
  band.position.set(x,y,z);band.castShadow=true;group.add(band);
 };
 for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
  const c=Math.cos(i*114+j*9);
  b('box',!i?stone:c<-.4?'#655f5a':c>.5?'#73685c':'#605b53',i*.76,.011,j*.76,.749,.078,.748);
  if(abs(i)===1)b('box',bronze,i*.88,.053,j*.76,.048,.016,.75);
 }
 // Stepped offering platform and the circular jade disc on the rear wall.
 for(let i=0;i<4;i++){
  b('box',ash,0,.09+i*.166,-3.49-i*.115,4.14-i*.21,.176,2.31-i*.26);
  b('box',brass,0,.139+i*.166,-2.33-i*.245,3.81-i*.23,.022,.031);
 }
 volumes.push([0,0,-3.66,3.84,.69,2.04,'box']);
 b('box',red,0,3.86,-4.73,4.05,6.83,.21);
 for(const r of [1.34,1.18,.62,.48])ring(0,4.29,-4.52,r,r===1.18||r===.62?jade:brass);
 for(let i=0;i<32;i++){
  const a=i*PI/16;
  b('box',i%4?oxide:brass,.91*cos(a),4.29+.91*sin(a),-4.52,.435,.151,.12,0,a);
 }
 for(const x of [-.97,-.51,0,.51,.97]){
  const h=x===0?1.39:1.02;
  b('box',beam,x,.81,-3.88,.421,.18,.38);
  b('box','#351e1a',x,.86+h/2,-3.88,.346,h,.16);
  b('box',brass,x,.83+h,-3.88,.41,.047,.21);
  for(let i=0;i<7;i++)b('box',brass,x,1.09+i*.085,-3.787,i%3?.089:.047,.035,.031);
 }
 for(const sign of [-1,1]){
  const x=sign*2.54,z=-.18;
  for(let j=0;j<3;j++){
   b('box',j%2?stone:ash,x,.117+j*.159,z,1.79-.19*j,.164,3.18-.18*j);
   b('box',slate,x,.195+j*.159,z,1.75-.19*j,.037,3.14-.18*j);
  }
  b('box',oxide,x,.884,z,1,.76,2.38);
  for(const h of [.53,.68,1.19,1.25])b('box',bronze,x,h,z,1.119,.069,2.463);
  const top=new T.Mesh(arch,kind);top.position.set(x,1.262,z-1.165);
  top.receiveShadow=top.castShadow=true;group.add(top);
  for(const d of [-.98,-.51,.51,.98]){
   b('box',bronze,x,.98,z+d,1.073,.85,.077);
   for(let j=-4;j<=4;j++){
    const a=j*.29;
    b('box',brass,x+.45*sin(a),1.375+.224*cos(a),z+d,.159,.041,.084,0,-a*.52);
   }
  }
  for(let k=0;k<13;k++)for(let j=0;j<4;j++){
   const len=.032+.059*abs(sin(k*63+j*183));
   b('box',brass,x-sign*.51,.787+j*.103,z+(k-6)*.139,.033,.016,len);
   b('box',bronze,x-sign*.518,.802+j*.103,z+(k-6)*.139+len*.4,.018,.057,.014);
  }
  for(const i of [-1,1]){
   b('box',red,x,.916,z+i*1.205,.578,.437,.05);
   b('box',jade,x,.929,z+i*1.243,.254,.247,.048,0,.785);
   ring(x,.939,z+i*1.28,.175,brass);
   for(let j=0;j<23;j++){
    const u=j/22;
    m.position.set(x+sign*.992*u,1.41+2.54*u-.224*sin(u*PI),z+i*(.92+.66*u));
    m.scale.set(.81,1.38,.81);m.rotation.set(i*.28,j%2?PI/2:0,-sign*.387);
    m.updateMatrix();chainPieces.push(m.matrix.clone());
   }
  }
  volumes.push([x,0,z,1.63,1.61,3,'box']);
  // Red lacquer columns, bracket sets and oil lamps frame the burial aisle.
  for(const dz of [-3.62,-1.61,1.61,3.62]){
   const u=sign*3.66;
   b('round',red,u,3.746,dz,.43,7.48,.43);
   volumes.push([u,0,dz,.57,7.49,.57,'post']);
   for(const h of [.19,.42,2.3,3.95,6.43,6.71]){
    b('round',h<.5?stone:bronze,u,h,dz,h<.5?.74:.49,.14,h<.5?.74:.49);
    b('round',brass,u,h+.064,dz,.52,.027,.52);
   }
   for(let k=0;k<4;k++)b('box',k%2?red:brass,u,6.91+k*.152,dz,.64+k*.32,.169,.64+k*.211);
   b('box',bronze,u-sign*.31,2.24,dz,.76,.084,.15);
   b('round',bronze,u-sign*.62,2.36,dz,.41,.121,.41);
   b('pod',lamp,u-sign*.62,2.61,dz,.19,.456,.19,0,0,true);
  }
  for(let k=0;k<9;k++){
   const y=2.52+.61*k;
   b('box',k%2?ash:slate,sign*4.94,y,0,.29,.597,10.07);
   if(sign===1)b('box',k%2?ash:slate,0,y,-4.94,9.93,.597,.29);
   if(k===1||k===7)b('box',brass,sign*4.736,y,0,.112,.061,9.86);
  }
  b('box',beam,sign*3.62,7.65,0,.596,.38,9.71);
  // Back the gaps between masonry courses and return the front wall
  // into the jambs. Only the height of the passage is open.
  b('box',slate,sign*5.087,4.04,0,.17,8.15,10.32);
  b('box',ash,sign*3.04,4.04,5.053,3.91,8.15,.18);
  b('box',bronze,sign*1.203,1.33,4.89,.254,2.72,.51);
  for(const dz of [1.72,2.93,-2.71]){
   const u=sign*(dz>0?1.73:2.47);
   b('round',bronze,u,.155,dz,.37,.236,.37);
   b('pod',oxide,u,.435,dz,.63,.67,.63);
   for(const h of [.336,.485,.743])b('round',bronze,u,h,dz,h>.72?.32:.626,.052,h>.72?.32:.626);
   volumes.push([u,0,dz,.59,.74,.59,'post']);
  }
  const flame=new T.PointLight('#ff9e47',8.2,6.95);
  flame.position.set(sign*2.37,2.04,1.27);group.add(flame);
 }
 const chains=new T.InstancedMesh(link,chain,chainPieces.length);
 chainPieces.forEach((m,i)=>chains.setMatrixAt(i,m));chains.castShadow=true;group.add(chains);
 b('box',slate,0,4.04,-5.087,10.32,8.15,.17);
 b('box',ash,0,5.328,5.053,2.26,5.6,.18);
 b('box',brass,0,2.59,4.77,2.62,.089,.25);
 if(enclosed){
  b('box','#311f1c',0,7.99,0,10.25,.31,10.21);
  for(let i=-3;i<=3;i++){
   b('box',red,0,7.54,i*1.38,9.79,.371,.31);
   b('box',brass,0,7.35,i*1.38,9.77,.031,.32);
  }
 }
}

export function tomb(world,seat){
 const group=new T.Group();
 group.name='Sunken tomb';group.position.set(seat.x,seat.floor,seat.z);world.add(group);
 const volumes=group.userData.walkVolumes=[],build=builder(group),b=build.piece;
 const wall='#817267',detail='#bc9252';
 funeraryHall(group,build,volumes,!!seat.room);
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
 // Recess the core below the terrace so its top can't fight the slab.
 const slab=.16;
 b('box','#34475a',0,height*.48-slab/2,0,6.76,height*1.04-slab,6.76);
 for(let i=0;i<4;i++){
  const a=PI*i/2,s=sin(a),c=cos(a);
  const wall=(colour,u,y,r,w,h,d,lit=false)=>b('box',colour,s*r+c*u,y,c*r-s*u,w,h,d,a,0,lit);
  // The shared skyline supplies the glazing on all four walls.
  for(let j=-8;j<=8;j++){
   const major=j%4===0;
   wall(major?'#a4a9ae':'#637680',j*3.425/8,height*.5,3.44,major?.069:.027,height,major?.123:.069);
  }
  for(let k=0;k<=9;k++)wall('#829097',0,height-.8932*k,3.445,6.9,k%5===0?.105:.048,.116);
  for(const dir of [-1,1]){
   wall('#c4c2b7',dir*3.29,.5*height,3.39,.38,height,.31);
   wall('#88979a',dir*2.26,height+.2,3.39,2.5,.47,.17);
   wall('#dfdbce',dir*2.26,height+.46,3.39,2.5,.06,.22);
  }
  if(i)wall('#88979a',0,height+.2,3.39,2.1,.46,.17);
 }
 b('box','#b6b6aa',0,height-slab/2,0,7.14,slab,7.14);
 b('round','#7a6044',0,height+.012,0,2.65,.04,2.65);
 for(const x of [-2.68,2.68]){
  b('box','#af8266',x,height+.17,-1.45,.8,.36,2.88);
  b('box','#604532',x,height+.352,-1.45,.72,.026,2.77);
 }
}

// A recessed lift core occupies the front two bays of the enlarged
// tower. The car opens to the street at one end and the terrace at the other.
function liftCore(station,stop,b){
 const {high,low,seat}=stop,dark='#20303b',stone='#94a0a5',cap='#c7c2b8';
 const steel='#597080',gold='#cb9c59',glass='#354f63',lit='#ffe7b5';
 const volumes=station.userData.walkVolumes;
 // Only the two landings are walkable. Keep the rear doors solid on
 // each floor, with room to stand and turn inside the stationary car.
 volumes.push([0,low,3.627,1.93,2.39,.106,'box'],[0,high,5.32,1.93,2.39,.11,'box']);
 for(const sign of [-1,1])for(const y of [low,high])
  volumes.push([sign*.842,y,4.47,.14,2.37,1.86,'box']);
 volumes.push([0,low-.13,4.61,1.7,.13,2.1,'platform']);
 for(const s of [-1,1]){
  const x=s*2.32;
  volumes.push([x,-.21,4.43,2.39,high+.21,2.34,'box']);
  b('box',dark,x,high/2,4.36,2.4,high,2.26);
  b('box',cap,x,high+.05,4.35,2.52,.156,2.49);
  b('box',steel,s*3.49,high/2,4.35,.154,high,2.42);
  b('box',steel,s*1.044,high*.5+1.479,4.34,.157,high+2.97,2.134);
  b('box',dark,s*1.04,high+1.51,4.34,.173,3.04,2.24);
  volumes.push([s*1.059,high,4.34,.178,3.07,2.24,'box']);
  for(let i=0;i<4;i++){
   const u=s*(1.49+i*.566);
   for(let f=0;f<5;f++){
    const y=f*1.56+1.57,c=(i+f*7+s*3)%11===1?'#e7c08e':f%2?glass:'#426276';
    b('box',c,u,y,5.52,.523,1.36,.081);
    b('box',c,s*3.588,y,3.64+i*.49,.071,1.36,.468);
    for(const offset of [-.49,.29])b('box','#81959b',u,y+offset,5.581,.548,.031,.046);
   }
   b('box',stone,u+.276*s,high/2,5.581,.057,high,.13);
  }
  for(let f=0;f<=5;f++){
   b('box',stone,x,.74+f*1.56,5.57,2.41,.139,.17);
   b('box',stone,s*3.59,.74+f*1.56,4.38,.146,.139,2.22);
  }
  b('box',cap,s*1.196,1.84,5.62,.22,2.98,.24);
  b('box',gold,s*1.029,1.84,5.62,.066,2.96,.081);
  b('box',dark,s*.979,1.65,5.371,.061,2.46,.52);
  for(const [z,y] of [[5.769,1.69],[3.131,high+1.27]]){
   b('box',dark,s*1.173,y,z,.212,.61,.063);
   b('box','#81f0c6',s*1.173,y,z+(z>4?.048:-.048),.082,.082,.062,0,.79,true);
  }
 }
 // Shaft walls beyond the openings, headhouse, canopy and sill lights.
 const lintel=low+2.37;
 b('box',steel,0,(high+lintel)/2,5.39,2.27,high-lintel,.14);
 b('box',dark,0,lintel+.139,5.42,2.14,.29,.37);
 b('box',stone,0,high+1.418,5.39,2.33,3.03,.198);
 b('box',glass,0,high+2.682,3.28,2.36,.588,.181);
 b('box',cap,0,high+2.998,4.31,2.56,.172,2.52);
 b('box',dark,0,high+3.151,4.31,2.1,.21,2.07);
 b('box',lit,0,high+2.48,3.18,1.52,.051,.152,0,0,true);
 for(let i=0;i<9;i++)
  b('box',stone,0,3.67+i*.57,5.51,1.9,.107,.166);
 b('box',glass,0,3.18,5.819,3.28,.171,1.129);
 b('box',lit,0,3.083,5.973,2.53,.051,.21,0,0,true);
 b('box',stone,0,low-.092,5.526,2.12,.177,.739);
 b('box',stone,0,high-.099,3.444,2.174,.181,1.007);
 // Keep the office windows behind an opaque shaft lining.
 b('box','#465866',0,(high-.24)/2,3.608,1.931,high-.24,.072);
 for(const sign of [-1,1]){
  b('box','#909b9e',sign*.731,(high-.35)/2,3.661,.059,high-.35,.062);
  b('box','#a3b7bc',sign*1.129,high+1.04,4.474,.032,1.71,1.473);
  for(let j=0;j<10;j++)b('box','#475767',sign*1.157,high+.68+j*.089,4.478,.032,.044,1.08);
  b('box',stone,sign*1.163,high+1.411,5.45,.071,2.85,.077);
 }
 b('box',steel,0,high+1.681,5.503,1.811,.823,.103);
 for(let j=0;j<7;j++)b('box',cap,0,high+1.398+j*.093,5.57,1.532,.038,.022);
 const doors=[];
 for(const [z,h] of [[5.331,low],[3.238,high]])for(const sign of [-1,1]){
  const leaf=new T.Group(),kit=builder(leaf);
  const face=z>4?1:-1;
  kit.piece('box',steel,sign*.48,1.19,0,.96,2.403,.055);
  for(const side of [-1,1]){
   kit.piece('box','#a6b3b8',sign*.465,1.264,side*.033,.831,2.144,.018);
   kit.piece('box',gold,sign*.089,1.19,side*.047,.031,2.33,.024);
  }
  kit.piece('box',dark,sign*.678,1.492,face*.061,.181,.379,.032);
  kit.finish();leaf.position.set(0,h,z);station.add(leaf);doors.push({leaf,h,sign});
 }
 passengerCabin(station,stop,doors);
 const lamp=new T.PointLight(lit,3.6,3.41);
 lamp.position.set(0,2.226,0);stop.car.add(lamp);
 station.name='Lobby and enclosed lift · '+seat.title;
}


// A through-car has two sets of doors. Its travelling doors close before
// the cab leaves the lobby and the other pair opens onto the roof.
function passengerCabin(station,stop,landings){
 const {car,low}=stop,kit=builder(car),b=kit.piece,panels=[];
 // Keep the travelling panels inside the clear depth between the rails
 // and the two fixed sets of landing doors.
 car.scale.z=.83;
 const warm='#eac387',ink='#172632',steel='#828d91',light='#fff3d9',lining='#bbaba0';
 const material=new T.MeshStandardMaterial({color:'#bec3c5',roughness:.39,metalness:.43});
 // The brushed finish runs down each door. Fine grain is attached to the
 // moving leaf, so the reflections change without the paint sliding.
 const grain=new Uint8Array(64*128*4);
 for(let j=0;j<128;j++)for(let i=0;i<64;i++){
  const k=(j*64+i)*4,v=191+22*Math.sin(i*15.784)+6*Math.cos(j*13.38+i)+12*Math.sin(i*.21);
  grain.set([v,v+2,v+4,255],k);
 }
 const brushed=new T.DataTexture(grain,64,128);
 brushed.magFilter=brushed.minFilter=T.LinearFilter;brushed.needsUpdate=true;
 brushed.userData.habitat=true;material.map=brushed;
 const slab=new T.BoxGeometry(.737,2.04,.062);
 for(let side of [-1,1]){
  const z=side*.879;
  for(const sign of [-1,1]){
   const panel=new T.Group(),door=builder(panel),t=door.piece;
   const sheet=new T.Mesh(slab,material);
   sheet.position.set(sign*.369,1.037,0);sheet.receiveShadow=true;panel.add(sheet);
   t('box',ink,sign*.014,1.038,-side*.034,.023,2.03,.012);
   for(const h of [.194,1.341,1.364,1.935]){
    t('box',h<.3?steel:warm,sign*.377,h,-side*.037,.709,h<.3?.126:.009,.009);
   }
   // Two halves of the brass diamond meet only when the doors are shut.
   for(const upper of [-1,1]){
    t('box',warm,sign*.102,1.592+upper*.09,-side*.043,.255,.013,.008,0,-sign*upper*PI/4);
    t('box',ink,sign*.069,1.592+upper*.055,-side*.045,.156,.014,.008,0,-sign*upper*PI/4);
   }
   for(let k=0;k<6;k++)t('box',ink,sign*.556,.15+k*.017,-side*.042,.233,.006,.01);
   door.finish();panel.position.z=z;car.add(panel);panels.push({panel,side,sign});
   b('box',ink,sign*.787,1.141,z,.149,2.281,.105);
   b('box',warm,sign*.709,1.112,z-side*.062,.019,2.229,.014);
   b('box',light,sign*.743,1.139,z-side*.066,.012,1.956,.012,0,0,true);
  }
  b('box',ink,0,2.184,z,1.702,.273,.127);
  for(const y of [2.058,2.307])b('box',warm,0,y,z-side*.07,1.59,.018,.011);
  for(let j=0;j<4;j++)b('box',steel,0,.011,z-side*(.023+j*.023),1.423,.011,.014);
  // Satin panels, wood veneer, recessed speaker and brass grab rails.
  b('box','#5c4a43',side*.864,1.224,0,.058,2.431,1.94);
  for(let j=-3;j<=3;j++){
   b('box',j%2?'#765041':'#694839',side*.822,1.213,j*.234,.046,2.167,.226);
   b('box',lining,side*.799,1.72,j*.234,.008,1.01,.223);
  }
  for(const y of [.12,1.172,2.21])b('box',warm,side*.794,y,0,.052,.041,1.694);
  b('box',ink,side*.781,.967,0,.063,.126,1.451);
  b('box',steel,side*.721,.969,0,.065,.065,1.382);
  for(const k of [-1,1])b('box',steel,side*.752,.966,k*.632,.116,.082,.073);
  const zPanel=.36*side;
  b('box',ink,side*.769,1.574,zPanel,.058,.712,.29);
  for(let j=-3;j<=3;j++)b('box',steel,side*.734,1.807+j*.019,zPanel,.016,.009,.166);
  for(const [j,tone] of [warm,'#84dccc','#b64b2a'].entries()){
   b('round',steel,side*.732,1.632-j*.136,zPanel,.098,.033,.098,0,PI/2);
   b('round',tone,side*.708,1.632-j*.136,zPanel,.061,.021,.061,0,PI/2,true);
   for(let n=0;n<3;n++)b('pod',lining,side*.727,1.61-j*.136+n*.021,zPanel+.084,.014,.013,.013);
  }
  b('box',light,side*.559,2.307,0,.119,.045,1.62,0,0,true);
 }
 b('box',ink,0,2.388,0,1.921,.139,2.032);
 for(let i=-2;i<=2;i++)b('box',steel,i*.182,2.301,0,.163,.041,1.71);
 b('box',ink,0,-.066,0,1.92,.13,1.992);
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)b('box',i===j?'#716e68':'#696664',i*.522,0,j*.53,.51,.012,.524);
 kit.finish();
 const update=floorDisplay(station,stop);
 stop.open=(atBase,atTop,position=0,down=false)=>{
  for(const {leaf,h,sign} of landings)leaf.position.x=sign*(h===low?atBase:atTop)*.996;
  for(const {panel,side,sign} of panels)panel.position.x=sign*(side>0?atBase:atTop)*.776;
  update(position,down);
 };
 stop.open(1,0);
}

function floorDisplay(station,stop){
 if(typeof document==='undefined')return ()=>{};
 const canvas=document.createElement('canvas');canvas.width=480;canvas.height=128;
 const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);
 texture.colorSpace=T.SRGBColorSpace;texture.userData.habitat=true;
 const mat=new T.MeshBasicMaterial({map:texture,toneMapped:false});
 mat.userData.skipFinish=true;
 for(const [root,z,y,w,sign] of [[stop.car,.802,2.168,.676,-1],[stop.car,-.802,2.168,.676,1],
  [station,5.742,stop.low+2.48,.913,1],[station,3.167,stop.high+2.68,.912,-1]]){
  const panel=new T.Mesh(new T.PlaneGeometry(w,w*128/480),mat);
  panel.name='Lift directory';panel.position.set(0,y,z);panel.rotation.y=sign===1?0:PI;root.add(panel);
 }
 let prior='';
 return (u,down)=>{
  const i=Math.round(5*u),text=['L','2','3','4','5','R'][i],moving=u>.008&&u<.992;
  const label=moving?down?'TO LOBBY':'TO ROOF':i?'ROOF GARDEN':'LOBBY';
  if(prior===text+label)return;
  prior=text+label;
  ctx.fillStyle='#0d1c24';ctx.fillRect(0,0,480,128);
  ctx.fillStyle='#ffe2a4';ctx.font='bold 88px Arial';ctx.textAlign='center';ctx.fillText(text,65,95);
  ctx.fillStyle='#d2e9eb';ctx.font='bold 31px Arial';ctx.fillText(label,297,64);
  for(let j=0;j<6;j++){
   ctx.fillStyle=j===i?'#fcd287':'#446168';ctx.fillRect(168+j*45,87,35,7);
  }
  if(moving){
   const d=down?-1:1;
   ctx.strokeStyle='#71edc1';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(106,61+d*9);
   ctx.lineTo(123,61-d*9);ctx.lineTo(140,61+d*9);ctx.stroke();
  }
  texture.needsUpdate=true;
 };
}

function terrace(station,seat,b,h){
 const steel='#53636e',dark='#21303b',alloy='#a9b6bc',amber='#ffda8a';
 const boxes=station.userData.walkVolumes;
 // Rooftop services repeat the ducts, grilles and water tank of the full terrace.
 for(const s of [-1,1]){
  for(const u of [-1,1]){
   for(let j=0;j<4;j++){
    const y=h+.627+j*.139;
    b('box',steel,s*3.405,y,u*1.61,.037,.031,3.25);
    b('box',steel,u*1.58,y,-3.401,3.24,.031,.037);
   }
   for(let i=0;i<4;i++){
    const d=u*(.387+i*.867);
    b('box',steel,s*3.387,h+.68,d,.058,1.023,.055);
    b('box',steel,d,h+.68,-3.38,.055,1.023,.058);
    if(i%2)b('box',amber,s*3.29,h+.357,d,.09,.076,.27,0,0,true);
   }
  }
  for(let j=0;j<4;j++)b('box','#b38357',s*2.68,h+.088+j*.081,-1.45,.834,.062,2.94);
  boxes.push([s*2.68,h,-1.45,.82,.39,2.93,'box']);
  for(const d of [-.13,.13])b('round',alloy,s*1.91+d,h+.097,-2.398,.087,.198,.089);
 }
 for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
  // Run paving below the circular bed. The four diagonal tiles
  // remain visible at its corners, with the slab showing in the joints.
  if(!i&&!j)continue;
  b('box',(i+j)%2?'#9d9d9b':'#a5a8a8',i*.745,h+.009,j*.745,.736,.021,.736);
 }
 for(const x of [-1.591,-.548]){
  b('box','#86949d',x,h+.468,-2.745,.94,.914,.914);
  b('box',alloy,x,h+.942,-2.745,1.033,.13,1.01);
  b('box',dark,x,h+.463,-2.273,.78,.597,.07);
  for(let i=-3;i<=3;i++)b('box',alloy,x,h+.459+i*.078,-2.228,.757,.035,.034);
  b('round',dark,x,h+1.039,-2.745,.753,.077,.753);
  for(let i=-5;i<=5;i++)b('box',steel,x+.068*i,h+1.09,-2.745,.025,.034,2*Math.sqrt(.147-(i*.068)**2));
 }
 boxes.push([-1.049,h,-2.746,2.068,1.12,1.056,'box']);
 for(const s of [-1,1])for(const k of [-1,1])b('box',steel,1.364+.34*s,h+.412,-2.65+k*.34,.064,.842,.064);
 b('round','#985a42',1.364,h+1.3,-2.65,1.14,1.31,1.14);
 for(let i=-2;i<=2;i++)b('round',steel,1.364,h+1.32+.28*i,-2.65,1.197,.065,1.197);
 b('round',alloy,1.364,h+1.992,-2.65,1.24,.114,1.24);
 boxes.push([1.364,h,-2.65,1.19,2.07,1.19,'post']);
 if(seat.setting.variant==='detail'){
  // A plank overlook and a binocular viewer on either side of the aisle.
  for(const side of [-1,1]){
   for(let j=0;j<9;j++)b('box','#996e51',side*(1.265+j*.211),h+.044,2.13,.203,.086,1.52);
   const u=side*2.407;
   b('round',steel,u,h+.142,2.42,.463,.116,.463);
   b('round',alloy,u,h+.63,2.42,.122,.95,.122);
   b('round',steel,u,h+1.037,2.42,.286,.21,.286);
   b('box',alloy,u,h+1.198,2.42,.462,.181,.132);
   for(const k of [-1,1]){
    b('pod',alloy,u+k*.125,h+1.271,2.42,.214,.211,.563);
    b('pod',dark,u+k*.125,h+1.271,2.676,.172,.168,.086);
    b('pod',dark,u+k*.125,h+1.271,2.187,.103,.103,.204);
   }
   boxes.push([u,h,2.42,.426,1.326,.339,'post']);
  }
 }
 const x=seat.setting.variant==='detail'?-3.11:3.11;
 b('round',steel,x,h+1.577,2.85,.063,3.154,.063);
 for(const y of [1.7,2.252,2.83])b('box',alloy,x,h+y,2.85,.466,.048,.043);
 b('pod','#ff503e',x,h+3.157,2.85,.136,.15,.136,0,0,true);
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
 const stop={kind,car,high,low:.54,x:seat.x,z:seat.z+(roof?4.485:4.28),seat,
  name:roof?'elevator':ship?'spaceship':'sky lift'};
 if(!seat.direct){
  seat.stop=stop;
  car.name=stop.name;car.userData.walkVolumes=[];world.add(car);car.position.set(stop.x,stop.low,stop.z);
  if(!roof)vehicle(stop);
 }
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
 if(roof){
  tower(build,high);
  terrace(station,seat,b,high);
  if(!seat.direct)liftCore(station,stop,b);
 }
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
   if(abs(x)<1.32&&z>0||seat.direct&&seat.docks?.some(d=>abs(x*d.v-z*d.u)<1.24&&x*d.u+z*d.v>0))continue;
   if(alien&&i%3===0){
    b('quartz','#c2a3ff',x,.64*w+high,z,w*.56,w*1.66,w*.56,a,.32);
    b('quartz','#8bcee9',x+w*.22,.35*w+high,z,w*.31,w*.95,w*.36,a,-.41);
   }else b('pod',i%2?color:alien?'#b38fcd':ship?'#777986':'#617947',x,high,z,w,w*.48,w*.89,a);
  }
 }
 if(seat.direct||roof){
  if(roof&&seat.solo&&seat.direct)b('box','#88979a',0,high+.2,3.39,2.1,.46,.17);
  build.finish();return high;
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
  (dx<.875&&(stop.open?dz>=3.15&&dz<4.96:abs(z-stop.z)<1.12));
}

export function transit(seats,cables=[]){
 const portals=seats.map(s=>s.stop).filter(s=>s?.below);
 const stops=seats.map(s=>s.stop).filter(s=>s&&!s.below);
 let upper=null,inside=null;
 // Test the actual crossing, never mere proximity. This selects the
 // collision layer in the same physics substep without moving the eye.
 function follow(p){
  if(inside){
   if(p.z>=inside.z)inside=null;
  }else if(!upper){
   inside=portals.find(s=>abs(s.x-p.x)<1.015&&p.z<s.z&&p.z>s.z-.15&&abs(p.y-s.low-1.62)<.93)||null;
  }
  return inside?.seat;
 }
 function gradeAt(x,z){
  if(inside)return inside.length ? .74*smooth(z-inside.center-inside.gate,-1.3,2.84) : 0;
  if(upper)return 0;
  for(const s of portals){
   const dz=z-s.z;
   if(s.length&&dz>=0&&dz<5&&abs(x-s.x)<2.3)return .74*(1-smooth(dz,0,5))*(1-smooth(abs(x-s.x),.92,2.3));
  }
  return 0;
 }
 function near(p){
  if(inside)return;
  if(cables.length){
   let nearest,distance=1.68;
   for(const dock of cables){
    const d=hypot(dock.x-p.x,dock.z-p.z);
    if(d<distance&&abs(p.y-dock.y-1.62)<1.1){distance=d;nearest=dock;}
   }
   return nearest;
  }
  return stops.find(s=>(!upper||upper===s)&&(!s.open||abs(p.x-s.x)<1.16)&&hypot(s.x-p.x,s.z-p.z)<2.33&&abs(p.y-(upper?s.high:s.low)-1.62)<1.05);
 }
 function ride(walker,p){
  const stop=near(p);
  if(!stop)return false;
  if(stop.kind==='cable')return stop.go(walker);
  const down=!!upper,{x,z,high,low,car,kind}=stop;
  const from=down?high:low,to=down?low:high;
  return walker.board(kind==='ship'?4.3:kind==='elevator'?4.15:3.2,(u,start)=>{
   const enter=smooth(u,0,stop.open?.118:.18),flight=smooth(u,.19,.81),leave=smooth(u,stop.open?.88:.83,1);
   const offset=(kind==='ship'?1.7:0)*sin(PI*flight);
   if(stop.open){
    const close=1-smooth(u,.114,.185),open=smooth(u,.814,.89);
    stop.open(down?open:close,down?close:open,down?1-flight:flight,down);
   }
   const y=from+(to-from)*flight;
   car.position.set(x,y,z+offset);
   if(stop.flames){
    stop.flames.visible=flight>.025&&flight<.975;
    stop.flames.scale.y=.93+.17*sin(u*164);
   }
   return {x:start.x+(x-start.x)*enter,y:start.y+(y-start.y)*enter,
    z:start.z+(z-start.z)*enter+offset+(kind==='elevator'?0:down?.78:-.71)*leave};
  },()=>{upper=down?null:stop;});
 }
 function reset(){
  upper=inside=null;
  for(const c of cables)c.reset();
  for(const s of stops){
   s.car.position.set(s.x,s.low,s.z);s.open?.(1,0);
   if(s.flames)s.flames.visible=false;
  }
 }
 return {get upper(){return upper;},get inside(){return inside;},portals,follow,gradeAt,near,ride,reset};
}
