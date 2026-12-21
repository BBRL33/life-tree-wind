import * as T from 'three';
import {createHabitats} from './habitats.js?v=93';
import {createLandmarks} from './landmarks.js?v=93';
import {createMovingBodies} from './wildlife.js?v=93';
import {routeFor,elevated,underground,transit,onLanding} from './woods-routes.js?v=93';
import {makeSet} from './setkit.js?v=93';

const {sin,cos,hypot,max,min,abs,PI}=Math,ss=T.MathUtils.smoothstep;
const V=T.Vector3,C=T.Color;
export const lakeDepth=5.65;

// Use the order and spacing of the connection map. Coincident imports still
// need distinct places on the ground, and space for a whole crown on each.
export function arrange(trees){
 const seats=[];
 const step=trees.some(t=>['dive','elevator','gondola','ship','vault','cavern'].includes(routeFor(t)))?14.4:10.6;
 for(const t of trees){
  const pz=t.y*(step+1.5)/220,px=t.x*step/280+pz*.17;
  const row=pz+cos(px*.42)*.52;
  let x=px,z=row;
  for(let j=0;seats.some(p=>hypot(p.x-x,p.z-z)<step*.96);j++){
   const r=step*(1+Math.floor(j/8)),a=j*PI/4;
   x=px+r*cos(a);z=row+r*sin(a);
  }
  seats.push({x,z});
 }
 const middle=axis=>(min(...seats.map(p=>p[axis]))+max(...seats.map(p=>p[axis])))/2;
 const cx=middle('x'),cz=middle('z');
 return seats.map(({x,z})=>({x:x-cx,z:z-cz}));
}

export function palette(tree){
 const s=tree.setting,pl=tree.site,id=s.place;
 const urban=pl.urban||pl.roof||pl.built||pl.interior||['greenhouse','liminal','apocalypse'].includes(id);
 const dry=pl.dry||pl.biome==='sand'||['dunes','desert','mesa','canyon','west','salt','hoodoos','badlands'].includes(id);
 const night=s.time==='night',ice=s.weather==='snow'||s.season==='winter'||pl.polar||s.variant==='ice';
 const route=routeFor(s),reef=route==='dive',inside=route==='cavern'||route==='vault';
 const raised=['elevator','gondola','ship'].includes(route);
 const liquid=reef?'reef':id==='waste'?'acid':id==='volcano'?'lava':route==='shore'||route==='stream'||pl.cliffFalls?'water':'';
 const exposed=pl.cosmic||['volcano','moon','crater','orbit','waste','reef'].includes(id);
 const grass=reef?.64:urban||exposed?0:dry?.08:pl.grass??.65;
 const ground=new C(pl.ground||'#849664');
 if(reef)ground.set('#74935a');
 if(raised&&!urban)ground.set('#748662');
 if(!dry&&!urban&&grass>.25){
  if(s.season==='spring')ground.lerp(new C('#9fbc63'),.47);
  if(s.season==='autumn')ground.lerp(new C('#cb8738'),.58);
 }
 if(ice)ground.lerp(new C('#eaf1f4'),.91);
 if(night)ground.lerp(new C('#203057'),.53);
 const peak=pl.cave?2.75:pl.far==='peaks'||pl.precipice||pl.falls?3.85:urban?.25:dry?2.3:1.7;
 const trees=pl.trees||(['bamboo','orchard','forest','karst','tea','hill','skyland','river'].includes(id)?.85:0);
 const water=new C(liquid==='acid'?'#9ede31':liquid==='lava'?'#ff5f09':ice?'#b0d7e4':id==='reef'||id==='atoll'?'#31c6bb':'#3f91a6');
 return {route,inside,raised,urban,dry,ice:ice&&!reef,night,liquid,reef,grass,ground,trees,water,peak,exposed};
}

// A single continuous noisy field. Each tree owns the ground at its roots.
// Away from them adjacent climates cross over a winding band, including
// their elevation, paving, shorelines and colours.
export function landscape(seats,noise){
 const lakes=seats.filter(s=>s.palette.reef);
 const facilities=seats.filter(s=>s.palette.raised);
 const courts=seats.filter(s=>s.palette.route==='vault');
 function nearest(x,z){
  const [a,b]=warp(x,z);
  let one,d1=Infinity;
  for(const seat of seats){
   const d=(a-seat.x)**2+(b-seat.z)**2;
   if(d<d1){one=seat;d1=d;}
  }
  return one;
 }
 function warp(x,z){
  return [x+3*(noise(x*.28,z*.24,4)-.45),z+3*(noise(z*.27+36,x*.22,4)-.45)];
 }
 function sample(x,z){
  const broad=noise(x*.17+17,z*.19,4),grain=noise(x*1.4,z*1.4,3);
  const [u,v]=warp(x,z);
  let total=0,y=0,r=0,g=0,b=0,dominant,high=-1;
  for(const seat of seats){
   const w=1/(1+((u-seat.x)**2+(v-seat.z)**2)/17)**3;
   if(w>high){dominant=seat;high=w;}
   const p=seat.palette,dx=x-seat.x,dz=z-seat.z,d=hypot(dx,dz);
   const land=ss(d,1.35,4.8),outer=ss(d,7.5,22);
   let h=.46+land*(p.urban?.005:.55*(broad-.37)+.14*(grain-.4));
   h+=outer*p.peak*(.24+1.86*broad+.19*grain);
   if(p.dry)h+=land*.34*sin(1.2*dx+.55*dz+2*broad);
   const id=seat.setting.place;
   if(p.route==='ridge'){
    const bluff=1-ss(d+.86*(broad-.45),1.6,6.24);
    h+=bluff*(id==='mountain'?2.7:id==='hill'?1.12:1.86);
    if(id==='cliff'||id==='mesa')h+=ss(-dz,1.3,1.74)*bluff*1.85;
   }else if(p.route==='terrace'){
    for(let i=0;i<4;i++)h+=.235*ss(-dz+.46*sin(dx),-3+i*1.38,-2.71+i*1.38);
   }else if(p.route==='rim'){
    const rim=d+.7*(broad-.45);
    h+=(id==='volcano'?2.9:1.43)*ss(rim,1.7,3.91)*(1-ss(rim,3.98,6.7))*ss(abs(dx)+max(0,-dz),.8,1.7);
   }else if(p.inside){
    const boundary=p.route==='vault'?max(abs(dx),abs(dz)):d;
    const rim=p.route==='vault'?ss(boundary,5.05,6.29):ss(boundary,2.85,4.9);
    h+=rim*(1-ss(d,6.48,9.1))*(.72+3.07*broad)*ss(abs(dx)+max(0,-dz),1.34,2.03);
    h+=ss(dz,3.02,6.5)*(1-ss(dz,6.58,10))*.66;
   }
   if(p.liquid&&!p.reef){
    const ribbon=abs(dx-2.48-.53*sin(.82*dz+seat.phase)-.55*(grain-.4));
    const delta=p.route==='shore'?
     hypot(dx*.86,dz-1.1)-2.66+.8*(broad-.5)+.44*(grain-.5):.99-ribbon;
    const approach=dz>0&&p.route==='shore'?ss(abs(dx+.36*sin(dz)),.73,1.62):
     id==='volcano'?ss(abs(dz-2.38),.61,1.28):1;
    const channel=ss(delta,-.56,.49)*ss(d,1.38,2.45)*(1-ss(d,6,13))*approach;
    h+=(min(-.56,h-1.14)-h)*channel;
   }
   const tone=p.ground;
   const gain=(.72+grain*.49+broad*.18)*(p.urban&&min(abs(sin(x*4.4)),abs(sin(z*4.4)))<.21?.82:1);
   const bank=p.liquid&&!p.reef?.61*(1-ss(h,-.03,.29)):0;
   r+=w*(tone.r*(1-bank)+.55*bank)*gain;
   g+=w*(tone.g*(1-bank)+.43*bank)*gain;
   b+=w*(tone.b*(1-bank)+.29*bank)*gain;
   y+=w*h;total+=w;
  }
  const color=[r/total,g/total,b/total];let height=y/total;
  for(const q of courts){
   const dx=x-q.x,dz=z-q.z,dist=max(abs(dx),abs(dz));
   if(dist<5.66){
    const paving=.46+.098*ss(dz,4.6,5.7);
    height+=(paving-height)*(1-ss(dist,5.08,5.66));
   }
  }
  for(const q of facilities){
   const dx=x-q.x,dz=z-q.z;
   // Level the tower footprint and apron without a cut at its perimeter.
   const approach=max(abs(dx)-1.42,abs(dz-4.5)-2.1,hypot(dx,dz)-7);
   height+=(.46-height)*(1-ss(min(approach,hypot(dx,dz)-4.8),0,1.29));
  }
  for(const q of lakes){
   const dx=x-q.x,dz=z-q.z,d=hypot(dx,dz);
   if(d>10)continue;
   // Flat central habitat, a descending bank and a ragged wet margin.
   const lane=ss(dz,0,2)*(1-ss(abs(dx),.82,2.46));
   const shore=d+(1-lane*.89)*ss(d,2.8,6.8)*(1.32*(broad-.46)+.55*(grain-.47)+.33*sin(3*Math.atan2(dz,dx)));
   const bed=-lakeDepth+(lakeDepth+.46)*ss(shore,2.62,7.87);
   const edge=max(1-ss(shore,7.27,9.46),lane*(1-ss(d,9.21,10)));
   height+=(bed-height)*edge;
   const shallow=ss(height,-2.4,.03),stain=.74+.58*grain;
   const tint=[.116+.44*shallow,.34+.13*shallow,.31-.055*shallow];
   const wet=1-ss(height,-.04,.46);
   for(let k=0;k<3;k++)color[k]+=(tint[k]*stain-color[k])*wet;
   if(shore<7.27)dominant=q;
  }
  return {height,color,seat:dominant};
 }
 const xs=seats.map(s=>s.x),zs=seats.map(s=>s.z);
 const left=min(...xs)-10,right=max(...xs)+10,back=min(...zs)-10,front=max(...zs)+10;
 const transport=transit(seats);
 function walkSurface(x,z){
  const stop=transport.upper;
  if(stop)return {land:true,height:stop.high,seat:stop.seat};
  const {height,seat}=sample(x,z),p=seat.palette;
  const hazard=height<0&&(p.liquid==='acid'||p.liquid==='lava');
  return {height,seat,land:true,blocked:hazard,water:height<0?0:null,frozen:p.ice,dive:p.reef};
 }
 function blocked(x,z){
  const stop=transport.upper;
  if(stop)return !onLanding(stop,x,z);
  return x<left||x>right||z<back||z>front;
 }
 return {nearest,sample,walkSurface,blocked,transport};
}

const scenery={
 town:['platform','rails'],city:['house','streetlamp'],rooftop:['city'],courtyard:['wall','doorway'],
 west:['house','fence'],apocalypse:['wall','streetlamp'],liminal:['streetlamp','fence'],
 ruins:['doorway','stone'],aqueduct:['bridge'],greenhouse:['window','shelf'],zen:['lantern','stone'],
 lake:['pier','boat'],river:['bridge'],shore:['lighthouse'],fjord:['house','boat'],atoll:['boat'],
 tea:['fence'],orchard:['fence'],vineyard:['fence'],mountain:['cairn'],quarry:['stairs'],
 canyon:['tent'],arch:['cairn'],hill:['bench'],paddies:['bridge'],islands:['boat'],stacks:['lighthouse']
};
function reservePath(group,owner,seats,sample){
 // A large building at the back of one plot can block the approach
 // to the next row. Move the actual prop and its collider together.
 const bounds=new T.Box3().setFromObject(group);
 for(const q of seats){
  if(q===owner||!(q.palette.reef||q.palette.raised||q.palette.inside))continue;
  const z=q.z+(q.palette.reef?9.6:7.4),margin=1.32;
  if(bounds.max.z<q.z||bounds.min.z>z||bounds.max.x<q.x-margin||bounds.min.x>q.x+margin)continue;
  const left=q.x-margin-bounds.max.x,right=q.x+margin-bounds.min.x;
  const dx=abs(left)<abs(right)?left:right;
  const pos=group.getWorldPosition(new V());
  const delta=sample(pos.x+dx,pos.z).height-sample(pos.x,pos.z).height;
  const scale=group.parent.getWorldScale(new V());
  group.position.x+=dx/scale.x;group.position.y+=delta/scale.y;
  bounds.translate(new V(dx,delta,0));
 }
}
function landmarks(studio,seat,world,sample,ticks,seats){
 const s=seat.setting,p=seat.palette;
 const compact=p.inside||p.reef||p.raised;
 const entries=compact?[]:s.variant==='camp'?['tent','lantern']:s.variant==='backrooms'?['wall','doorway']:
  s.variant==='suburbs'?['house','streetlamp']:s.variant==='jungle'?['doorway']:scenery[s.place]||[];
 const objects=[...(s.set||[])];
 for(const part of entries)if(!objects.some(item=>item.part===part))objects.push({part,at:'back'});
 if(!objects.length)return [];
 const kit=makeSet({hazed:m=>m,seeded:studio.seeded,glowTex:studio.glowTex});
 // Build each design's actual props at their normal scale, then fit their
 // footprints into the available near ground without covering the trunk.
 const at=['left','right','back','back-left','back-right','front-left','front-right'];
 kit.set(objects.map((obj,i)=>({...obj,at:at[i%at.length]})),{
  terrainKey:s.place,architecture:s.architecture,architectureSeed:s.picture,reach:1.7,
  frozen:p.ice,industrial:seat.site.acid,groundAt:()=>({height:0,land:true})
 });
 kit.dress(seat.climate);
 const occupied=[];
 for(const [i,obj] of kit.group.children.entries()){
  const slot=kit.placement[i],parts=slot.parts;
  const tall=parts.some(k=>['city','house','lighthouse','platform','wall'].includes(k));
  const boat=parts.includes('boat')||parts.includes('pier');
  const bounds=new T.Box3().setFromObject(obj),size=bounds.getSize(new V());
  const scale=compact?min(.7,1.38/max(.1,size.x,size.z),1.94/max(.1,size.y)):
   min(tall?1:.67,(tall?6:3.7)/max(.1,size.x,size.z),6/max(.1,size.y));
  const radius=max(.3,max(size.x,size.z)*scale*.39);
  let x,z,h;
  if(compact){
   const a=(i%2?1:-1)*(.73+.56*(Math.floor(i/2)%4)),r=p.raised?2.04:1.83;
   x=seat.x+r*sin(a);z=seat.z-r*cos(a);
   h=seat.altitude??sample(x,z).height;
  }else for(let n=0;n<22;n++){
   const a=(i%2===0?-1:1)*(1.22+.47*i)+n*2.4;
   const dx=boat?2.5+.27*sin(i):tall?1.45*cos(a):sin(a)*(2.25+.6*cos(n));
   const dz=boat?-1.8+i*.61:tall?-3.32-radius:-cos(a)*2.6;
   x=seat.x+dx;z=seat.z+dz;
   const spot=sample(x,z);h=spot.height;
   if((h>.07||boat)&&(dz<0||abs(dx)>radius+.79)&&occupied.every(q=>hypot(dx-q.dx,dz-q.dz)>radius+q.radius)){
    occupied.push({dx,dz,radius});break;
   }
  }
  obj.scale.multiplyScalar(scale);
  if(!compact&&z>seat.z&&abs(x-seat.x)<radius+.79)x=seat.x+radius+1.22;
  h=seat.altitude??sample(x,z).height;
  obj.position.set(x,boat&&h<0?.01:h-(bounds.min.y-slot.y)*scale-.025,z);
  obj.rotation.y*=.4;
  if(!compact)reservePath(obj,seat,seats,sample);
 }
 // A single shared sun lights all plots. Lamps keep their emissive glass.
 const bulbs=[];kit.group.traverse(o=>{if(o.isLight)bulbs.push(o);});
 for(const o of bulbs)o.removeFromParent();
 world.add(kit.group);ticks.push(t=>kit.tick(t));
 return occupied;
}

function mesh(parent,geometry,material,x=0,y=0,z=0){
 const out=new T.Mesh(geometry,material);
 out.position.set(x,y,z);out.castShadow=out.receiveShadow=true;parent.add(out);
 return out;
}
function ground(studio,seats,world,sample,ticks){
 const xs=seats.map(s=>s.x),zs=seats.map(s=>s.z);
 const w=max(...xs)-min(...xs)+22,d=max(...zs)-min(...zs)+23;
 const nx=Math.ceil(w*6)+50,nz=Math.ceil(d*6)+50;
 const pos=[],cols=[],uv=[],ix=[],water=[],flow=[];
 const axis=(i,n,span)=>{
  const k=i-n/2,fringe=max(0,abs(k)-(n-50)/2)/25;
  return k*span/(n-50)+Math.sign(k)*52*fringe**2.4;
 };
 const centerX=(max(...xs)+min(...xs))/2,centerZ=(max(...zs)+min(...zs))/2;
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const x=centerX+axis(i,nx,w),z=centerZ+axis(j,nz,d);
  const {height:h,color,seat}=sample(x,z),p=seat.palette;
  const k=i+j*(nx+1);
  pos.push(x,h,z);uv.push(x/2.8,z/2.8);cols.push(...color);
  water.push(...p.water.toArray());flow.push(p.ice?0:p.reef?1:p.liquid==='lava'||p.liquid==='acid'?.2:.72);
  if(i&&j)ix.push(k-nx-2,k-1,k-nx-1,k-1,k,k-nx-1);
 }
 const geo=new T.BufferGeometry(),attr=(name,array,n)=>geo.setAttribute(name,new T.Float32BufferAttribute(array,n));
 attr('position',pos,3);attr('color',cols,3);attr('uv',uv,2);geo.setIndex(ix);geo.computeVertexNormals();
 const soil=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
 mesh(world,geo,soil).castShadow=false;
 // Loading may finish after the first frame, especially on an empty cache.
 soil.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
   '#ifdef USE_MAP\nvec3 grain=texture2D(map,vMapUv).rgb;\ndiffuseColor.rgb*=.62+1.7*dot(grain,vec3(.26,.56,.18));\n#endif');
 };
 ticks.push(()=>{
  const mat=studio.GT.earth;
  if(mat&&!soil.map){soil.map=mat.map;soil.normalMap=mat.nor;soil.normalScale.setScalar(.86);soil.needsUpdate=true;}
 });
 if(seats.some(t=>t.palette.liquid)){
  const surface=geo.clone(),a=surface.attributes.position;
  for(let i=0;i<a.count;i++)a.setY(i,0);
  surface.setAttribute('color',new T.Float32BufferAttribute(water,3));
  surface.setAttribute('flow',new T.Float32BufferAttribute(flow,1));surface.computeVertexNormals();
  const wave={value:0},liquid=new T.MeshStandardMaterial({vertexColors:true,roughness:.22,metalness:.05,
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  liquid.onBeforeCompile=shader=>{
   shader.uniforms.clock=wave;
   shader.vertexShader='attribute float flow; uniform float clock;varying float vClarity;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvClarity=flow;transformed.y+=flow*(.022*sin(4.*position.x+position.z+clock*2.)+.012*cos(7.*position.z+clock));');
   shader.fragmentShader='varying float vClarity;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
    'float grazing=pow(1.-abs(normalize(vViewPosition).y*viewMatrix[1].y+normalize(vViewPosition).x*viewMatrix[1].x+normalize(vViewPosition).z*viewMatrix[1].z),3.);\n'+
    'diffuseColor.a=mix(.96,.25+.54*grazing,vClarity);\n#include <opaque_fragment>');
  };
  const sheet=mesh(world,surface,liquid);sheet.castShadow=false;sheet.renderOrder=3;
  ticks.push(t=>{
   wave.value=t;
   if(!liquid.normalMap&&studio.ripples.value){
    liquid.normalMap=studio.ripples.value;liquid.normalScale.setScalar(.17);liquid.needsUpdate=true;
   }
   if(liquid.normalMap)liquid.normalMap.offset.set(.018*t,.026*t);
  });
 }
}

// Scatter geometry across the transition rather than lining up miniature
// stages. Near plants, scree, distant stands and landmarks share one light.
function dress(studio,seats,world,sample,nearest,ticks){
 const {nature,seeded}=studio,bins=new Map(),dummy=new T.Object3D();
 const leaves=nature.leaves(),stone=new T.MeshStandardMaterial({roughness:.92});
 const gem=new T.MeshPhysicalMaterial({color:0xe2ffff,roughness:.19,metalness:.35,clearcoat:.7,emissive:'#263047'});
 if(studio.GT.rock){stone.map=studio.GT.rock.map;stone.normalMap=studio.GT.rock.nor;}
 function add(kind,x,y,z,w,h,d,angle,color,variant=0){
  const key=kind+variant;
  if(!bins.has(key))bins.set(key,{kind,variant,rows:[]});
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);
  dummy.rotation.set(kind==='crystal'?.43*sin(angle):0,angle,kind==='crystal'?.38*cos(angle):0);dummy.updateMatrix();
  bins.get(key).rows.push([dummy.matrix.clone(),color]);
 }
 for(const seat of seats){
  const {setting:s,site:pl,palette:p}=seat,rand=seeded('edge'+seat.id+s.place+s.variant);
  const obstacles=landmarks(studio,seat,world,sample,ticks,seats);
  if(p.raised){
   // Low brush between the launch pads gives way to a wooded skyline.
   for(let i=0;i<122;i++){
    const a=rand()*PI*2,r=5.72+rand()*21;
    const x=seat.x+r*sin(a),z=seat.z+r*cos(a);
    if(nearest(x,z)!==seat||seats.some(q=>hypot(x-q.x,z-q.z)<5.72||abs(x-q.x)<1.91&&z>q.z&&z<q.z+10))continue;
    const size=(.81+3.3*rand())*(z>seat.z?.44:1);
    if(i%3===0||r>10)plant('distantpine',x,z,size,'#78958a',i%2);
    else plant('grass',x,z,.23*size,'#7d9567',i%2);
   }
   // Planters and the island rim use real branching foliage and scattered stone.
   for(let i=0;i<82;i++){
    const a=rand()*PI*2,r=1.74+rand()*1.88;
    const roof=p.route==='elevator',sky=p.route==='gondola';
    const dx=roof?(i%2?-2.68:2.68)+.48*(rand()-.5):sin(a)*r;
    const dz=roof?-2.78+rand()*2.68:cos(a)*r;
    if(abs(dx)<1.18&&dz>0)continue;
    const x=seat.x+dx,z=seat.z+dz,h=seat.altitude+(roof?.35:0);
    if(roof||sky){
     const size=roof?.18+rand()*.55:.16+rand()*.33;
     add(i%6===0?'flower':i%3===0?'tree':'grass',x,h,z,size,size,size,a,new C(i%6===0?'#f3b081':'#93ae62'),i%2);
    }else{
     const w=.06+rand()**2*.26;
     add('rock',x,h,z,w,w*.61,w*.84,a,new C(s.place==='orbit'?'#9c6eb6':'#938d93'),i%3);
    }
   }
   continue;
  }
  if(!p.inside&&!p.reef&&['camp','pines','roadside','detail'].includes(s.variant)){
   const district=createLandmarks(T,world,0,()=>{},()=>{}),scale=.48;
   district.root.scale.setScalar(scale);district.root.position.set(seat.x,0,seat.z);
   district.build(s,(x,z)=>{
    const {height}=sample(seat.x+x*scale,seat.z+z*scale);
    return {height:height/scale,land:height>.05,water:p.liquid?0:null};
   },seeded('district'+seat.id));
   district.root.updateMatrixWorld(true);
   for(const lot of district.root.children)reservePath(lot,seat,seats,sample);
  }
  if(p.reef){
   for(let i=0;i<152;i++){
    const a=i*2.39996,d=6.8+(rand()-.5)*1.68,x=seat.x+d*cos(a),z=seat.z+d*sin(a);
    const h=sample(x,z).height,r=.04+rand()**3*.36;
    if(abs(x-seat.x)<1.28&&z>seat.z||h<-.34||h>.35)continue;
    add('rock',x,h,z,r,.68*r,.84*r,a,new C('#988a6e').multiplyScalar(.64+rand()*.81),i%3);
   }
  }
  const crystal=s.variant==='crystal'||s.variant==='ice'||s.place==='waste';
  const rocks=pl.rocks||p.peak>4||p.dry||crystal;
  const grassTint=p.ice?'#dce3d8':s.season==='autumn'?'#edac57':p.dry?'#c6ac73':'#97bd69';
  function plant(kind,x,z,size,tint,variant,stretch=1){
   const h=sample(x,z).height;
   if(h<.035)return;
   add(kind,x,h-.018,z,size,stretch*size,size,rand()*PI*2,new C(tint).multiplyScalar(.68+.56*rand()),variant);
  }
  for(let i=0;i<(p.urban?0:1400*p.grass);i++){
   const a=rand()*2*PI,r=p.reef?6.28+rand()*4:.36+rand()**.69*7,dx=sin(a)*r,dz=cos(a)*r,x=seat.x+dx,z=seat.z+dz;
   if(nearest(x,z)!==seat||obstacles.some(o=>hypot(o.dx-dx,o.dz-dz)<o.radius))continue;
   const flower=i%26===0&&!p.dry&&!p.ice;
   plant(flower?'flower':'grass',x,z,(.08+rand()*.32)*(.57+.43*ss(r,0,2)),flower?'#fff1d7':grassTint,i%2);
  }
  if(rocks&&!p.reef&&!p.inside)for(let i=0;i<85;i++){
   const a=rand()*2*PI,r=1.12+rand()**1.25*12,x=seat.x+r*sin(a),z=seat.z+r*cos(a);
   if(nearest(x,z)!==seat)continue;
   if(z>seat.z&&abs(x-seat.x)<1.39)continue;
   const at=sample(x,z),peak=ss(r,3,8);
   if(at.seat.palette.reef||at.seat.palette.raised||seats.some(q=>abs(x-q.x)<1.45&&z>q.z&&z-q.z<9.5))continue;
   const size=(.064+rand()**3*(.4+peak*1.43)),shard=crystal&&i%3===0;
   const color=shard?(pl.acid?'#9ff536':i%2?'#75e5dc':'#b098ed'):p.ice?'#dbe0de':pl.rock||'#a2947f';
   add(shard?'crystal':'rock',x,at.height+size*(shard?.67:.1),z,size,size*(shard?2.6:.38+rand()),size*.81,a,new C(color).multiplyScalar(.68+.67*rand()),i%3);
  }
  let density=pl.trees||p.trees||(!p.dry&&!p.exposed&&!p.inside&&!p.urban?.24:0);
  if(['orchard','tea','sunflowers','vineyard'].includes(s.place))density=.65;
  const bamboo=s.place==='bamboo',pine=pl.pines||['mountain','scree','aurora','fjord'].includes(s.place);
  if(bamboo)for(let i=0;i<55;i++){
   const x=seat.x+(rand()-.5)*6.85,z=seat.z-5-rand()*7;
   if(nearest(x,z)!==seat||seats.some(q=>abs(x-q.x)<1.3&&z>q.z&&z-q.z<9.6))continue;
   const h=sample(x,z).height,H=2.3+rand()*5.4;
   add('cane',x,h+H*.48,z,.061,H,.061,rand()*6,new C('#a59446').multiplyScalar(.5+rand()));
   for(let j=0;j<5;j++)add('bamboo',x,h+H*(.4+.14*j),z,.74,.9,.74,rand()*6,new C('#cab352'),j%2);
  }
  const kind=pine?'pine':'tree';
  for(let i=0;!bamboo&&i<84*density;i++){
   const a=rand()*2*PI,r=6.2+rand()*16,x=seat.x+sin(a)*r,z=seat.z+cos(a)*r;
   if(nearest(x,z)!==seat||seats.some(q=>hypot(x-q.x,z-q.z)<6.9||abs(x-q.x)<1.29&&z>q.z&&z<q.z+9.75))continue;
   const size=(1.7+4.1*rand())*(z>seat.z?.2:.81);
   plant(kind,x,z,size,p.ice?'#d2dfdb':s.season==='autumn'?['#faba66','#ee7960','#d49363'][i%3]:pine?'#86a69e':'#c5dc85',i%3,bamboo?1.34:1);
  }
  // Thin out beyond the walking area in staggered bands.
  for(let i=0;i<164;i++){
   const a=rand()*PI*2,r=10+rand()*28,x=seat.x+sin(a)*r,z=seat.z+cos(a)*r;
   if(nearest(x,z)!==seat||seats.some(q=>hypot(x-q.x,z-q.z)<10))continue;
   const h=sample(x,z).height;
   if((!p.urban&&!p.dry&&!pl.barren&&i%4!==0)||(density>.48&&i%3===0)){
    const size=(1.58+rand()*3.7)*(z>seat.z?.46:1);
    add('distant'+kind,x,h-.34,z,size,size,size,a,new C(p.ice?'#c9d2d1':pine?'#608474':'#80985e'),i%2);
   }else if(!p.urban&&i%3===0){
    const size=.34+rand()**2*1.61;
    add('rock',x,h-.17,z,size,size,size*.77,a,new C(p.ice?'#c7d4df':pl.rock||'#9c897b'),i%3);
   }
  }
  if(pl.falls||pl.cliffFalls)waterfall(world,seat,add,ticks);
  if(['rain','snow','storm','sandstorm'].includes(s.weather))precipitation(world,seat,rand,ticks);
 }
 for(const {kind,variant,rows} of bins.values()){
  const geometry=kind==='cane'?new T.CylinderGeometry(.64,1,1,9):kind==='rock'?nature.rock(variant,4):kind==='crystal'?new T.OctahedronGeometry(.73,1):nature.plant(kind.replace('distant',''),variant,kind.startsWith('distant'));
  const material=kind==='cane'?new T.MeshStandardMaterial({roughness:.72}):kind==='rock'?stone:kind==='crystal'?gem:leaves;
  const batch=new T.InstancedMesh(geometry,material,rows.length);
  rows.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,c);});
  batch.castShadow=kind!=='grass'&&kind!=='flower';batch.receiveShadow=true;
  if(kind==='rock')batch.userData.walkRock=true;
  if(kind==='tree'||kind==='pine')batch.userData.walkKind='trunk';
  batch.name=kind;world.add(batch);
 }
}
function waterfall(world,seat,add,ticks){
 const x=seat.x+2.48+.53*sin(-.82*4+seat.phase),z=seat.z-4;
 for(let i=-3;i<4;i++){
  const h=2.7+.5*cos(3*i);
  add('rock',x+i*.78,h*.41,z-1.4,1,h*.77,1.12,i,new C('#817c72'),Math.abs(i%3));
 }
 const material=new T.MeshBasicMaterial({color:'#c6f1f4',transparent:true,opacity:.54,depthWrite:false});
 for(let i=0;i<11;i++){
  const line=new T.CatmullRomCurve3([new V(x-.41+.078*i,2.67,z-1),new V(x-.42+.077*i,2.46,z+.12),
   new V(x-.44+.086*i,1.74,z+.44),new V(x-.47+.093*i,.01,z+.7)]);
  mesh(world,new T.TubeGeometry(line,14,.05+.017*sin(i*17),6,false),material).castShadow=false;
 }
 ticks.push(t=>{material.opacity=.52+.08*sin(t*3);});
}
function precipitation(world,seat,rand,ticks){
 const snow=seat.setting.weather==='snow',sand=seat.setting.weather==='sandstorm';
 const positions=new Float32Array(180*3);
 for(let i=0;i<positions.length;i+=3){positions[i]=seat.x+rand()*6-3;positions[i+1]=rand()*10;positions[i+2]=seat.z+rand()*7-3.5;}
 const g=new T.BufferGeometry(),attr=new T.BufferAttribute(positions,3);
 g.setAttribute('position',attr);
 const mat=new T.PointsMaterial({size:snow?.068:.044,color:sand?'#ffe0b3':snow?'#fffafa':'#c2dff8',opacity:.66,transparent:true,depthWrite:false});
 world.add(new T.Points(g,mat));
 ticks.push((t,dt)=>{
  for(let i=0;i<positions.length;i+=3){
   positions[i+1]-=dt*(snow?1.1:sand?.7:8);
   positions[i]+=dt*(sand?3:.31+.29*sin(t+i));
   if(positions[i+1]<.24||positions[i]>seat.x+3.3){positions[i+1]=9.6;positions[i]=seat.x+rand()*6-3;}
  }
  attr.needsUpdate=true;
 });
}

function reef(studio,world,seat,field,ticks){
 const contacts=seat.contacts=createMovingBodies(()=>-lakeDepth);
 const kit=createHabitats(T,world,{seeded:studio.seeded,nature:studio.nature,compact:true,
  pondDepth:lakeDepth,contacts,fadeObstruction:()=>{},clearFade:()=>{}});
 kit.root.position.set(seat.x,-lakeDepth,seat.z);
 kit.build('reef',seat.id,false,(x,z)=>({height:field.sample(seat.x+x,seat.z+z).height+lakeDepth,land:true}),
  (x,z)=>hypot(x,z)<4.6&&(abs(x)>1.85||z<-.62),seat.setting);
 ticks.push((t,dt)=>{contacts.step(dt);kit.tick(studio.camera.position,dt,t,true);});
 // Rippling bands of refracted light follow the actual bottom of the lake.
 const floor=new T.PlaneGeometry(11,11,64,64);
 floor.rotateX(-PI/2);
 const p=floor.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)+seat.x,z=p.getZ(i)+seat.z;
  p.setXYZ(i,x,field.sample(x,z).height+.038,z);
 }
 const light=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{time:{value:0}},vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;uniform float time;
   void main(){
    vec2 p=v*35.;float t=time*.69;
    p+=sin(p.yx*1.15+t)+.58*sin(p.yx*1.86-t);
    float lace=pow(1.-abs(sin(p.x+t)*cos(p.y-t)),8.);
    gl_FragColor=vec4(.43,.94,1.,.31*lace*(1.-smoothstep(.21,.45,length(v-.5))));
   }`});
 const shimmer=mesh(world,floor,light);shimmer.castShadow=false;
 ticks.push(t=>{light.uniforms.time.value=t;});
}

export function buildWorld(studio,world,seats,ticks){
 const top=new C(0),bottom=new C(0);
 for(const seat of seats){
  seat.palette=palette(seat);
  if(seat.palette.raised)seat.altitude=elevated(studio,world,seat);
  top.add(new C(seat.climate.top));bottom.add(new C(seat.climate.horizon));
 }
 const field=landscape(seats,studio.groundNoise);
 top.multiplyScalar(1/seats.length);bottom.multiplyScalar(1/seats.length);
 const night=seats.filter(s=>s.palette.night).length>seats.length/2;
 if(night)bottom.lerp(new C('#203352'),.84);
 const panorama={value:null},ready={value:0},space={value:0},stars={value:null},waterDepth={value:0};
 field.waterDepth=waterDepth;
 field.space=space;field.mist=bottom;
 const sky=mesh(world,new T.SphereGeometry(165,48,28),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{skyColor:{value:top},mist:{value:bottom},panorama,ready,space,stars,waterDepth},
  vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform vec3 skyColor,mist;uniform float ready,space,waterDepth;uniform sampler2D panorama,stars;
   varying vec3 dir;
   void main(){
    vec3 ray=normalize(dir);float h=ray.y;
    vec2 uv=vec2(.5+atan(ray.z,ray.x)/6.283185,.5+asin(clamp(h,-1.,1.))/3.141593);
    vec3 air=mix(mist,skyColor,smoothstep(-.05,.47,h));
    vec2 horizon=vec2(uv.x,.5+max(0.,uv.y-.5)+.045);
    air=mix(air,texture2D(panorama,horizon).rgb,ready*.93*smoothstep(-.25,.08,h));
    if(space>0.){
     vec3 starfield=texture2D(stars,uv).rgb*.56;
     // A distant planet stays at a fixed bearing as the ship climbs.
     vec3 bearing=normalize(vec3(.49,.35,-1.));
     float radius=length(ray-bearing)/.145;
     if(radius<1.32){
      vec2 q=(ray.xy-bearing.xy)/.145;
      float z=sqrt(max(0.,1.-dot(q,q)));
      vec3 n=normalize(vec3(q,z+.0001));
      float sunlit=max(0.,dot(n,normalize(vec3(-.9,.73,.12))));
      vec3 band=mix(vec3(.19,.39,.64),vec3(.83,.69,.54),.5+.28*sin(33.*n.y)+.18*sin(65.*n.y+2.*n.x));
      starfield=mix(starfield,band*(.043+sunlit),1.-smoothstep(.986,1.,radius));
      starfield+=vec3(.19,.34,.67)*exp(-17.*abs(radius-1.))*(sunlit+.1);
     }
     air=mix(air,starfield,space);
    }
    air=mix(air,vec3(.012,.28,.37)+.22*max(0.,h),waterDepth*.86);
    gl_FragColor=vec4(air,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }));
 sky.castShadow=sky.receiveShadow=false;
 studio.skyFor(night?'night':seats.some(s=>s.setting.time==='dawn')?'golden':'clear',pic=>{
  if(!sky.parent)return;
  panorama.value=pic.tex;ready.value=1;studio.scene.environment=pic.env;studio.scene.environmentIntensity=.31;
 });
 if(seats.some(s=>s.stop?.kind==='ship'))studio.skyFor('night',pic=>{stars.value=pic.tex;});
 ticks.push(()=>sky.position.copy(studio.camera.position));
 studio.scene.fog=new T.FogExp2(bottom,.011);
 ground(studio,seats,world,field.sample,ticks);
 dress(studio,seats,world,field.sample,field.nearest,ticks);
 for(const seat of seats){
  const y=seat.altitude??field.sample(seat.x,seat.z).height;
  if(seat.palette.reef)reef(studio,world,seat,field,ticks);
  if(seat.palette.inside)underground(studio,world,seat,field.sample);
  const width=max(.19,(seat.trunkRadius-.24)*2);
  seat.model.userData.walkVolumes=[[0,seat.base,0,width,seat.span,width,'trunk']];
  seat.model.position.set(seat.x,y-seat.base*seat.model.scale.y,seat.z);
  seat.anchor=new V(seat.x,max(.19,y+.38),seat.z);
  world.add(seat.model);
 }
 return field;
}
