import * as T from 'three';
import {createHabitats} from './habitats.js?v=101';
import {createLandmarks} from './landmarks.js?v=101';
import {createMovingBodies} from './wildlife.js?v=101';
import {routeFor,elevated,passage,tomb,transit,onLanding} from './woods-routes.js?v=101';
import {sceneryFor,groundLife} from './woods-places.js?v=101';
import {backdrop,outerTerrain,finishRoutes,trails} from './woods-scenery.js?v=101';
import {doorViews,cavernShell} from './woods-passages.js?v=101';
import {joinHabitats,cableLayout} from './woods-links.js?v=101';
import {corridors,crossings,shapeCorridors,fallsCenter,lipHeight,reserved,buildCorridors} from './woods-corridors.js?v=101';
import {iceShelf} from './woods-ice.js?v=101';
import {makeSet} from './setkit.js?v=101';

const {sin,cos,hypot,max,min,abs,PI}=Math,ss=T.MathUtils.smoothstep;
const V=T.Vector3,C=T.Color;
export const lakeDepth=5.65;

// Use the order and spacing of the connection map. Coincident imports still
// need distinct places on the ground, and space for a whole crown on each.
export function arrange(trees,scale=1){
 const seats=[];
 const step=trees.some(t=>['vault','street','cavern','rim'].includes(routeFor(t)))?18.8:
  trees.some(t=>['dive','elevator','gondola','ship'].includes(routeFor(t)))?15.8:13.6;
 for(const t of trees){
  const px=t.x*step*scale/280,row=t.y*step*scale/220;
  let x=px,z=row;
  for(let j=0;seats.some(p=>hypot(p.x-x,p.z-z)<step*scale*.99999);j++){
   const r=step*scale*(1+Math.floor(j/8)),a=j*PI/4;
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
export function landscape(seats,noise,vent=null,theme=null,scale=1,plan={},edges=[]){
 const {realm='surface',label,lunar}=plan;
 const indoor=['tomb','backrooms','cave'].includes(realm);
 const xs=seats.map(s=>s.x),zs=seats.map(s=>s.z);
 const left=min(...xs)-10,right=max(...xs)+10,back=min(...zs)-10,front=max(...zs)+10;
 const routes=corridors(seats,{left,right,back,front},vent);
 if(routes.rivers.length)crossings(routes,null,theme);
 const pathAt=theme&&!indoor&&!['skyland','rooftop'].includes(realm)?
  trails(seats,scale,plan.pairs,routes,paths=>crossings(routes,paths,theme)):()=>5;
 const lakes=seats.filter(s=>s.palette.reef);
 const facilities=seats.filter(s=>s.palette.raised);
 const courts=seats.filter(s=>s.palette.inside);
 const volcanoes=seats.filter(s=>s.setting.place==='volcano');
 const streets=seats.filter(s=>['town','city','greenhouse','courtyard','zen','west','liminal','salt'].includes(s.setting.place)&&!s.palette.inside);
 const urban=seats.filter(s=>['city','town','rooftop'].includes(s.setting.place));
 const pitch=realm==='rooftop'?6:7.8;
 const metropolis=theme==='city'||realm==='rooftop';
 const streetMap=(metropolis||urban.length)&&realm!=='reef'&&realm!=='space'&&!indoor;
 // The same world-space lots locate distant towers, avenues and their
 // sidewalks. Local stations, crossings and existing roads take priority.
 function pavement(x,z,s,height,line){
  const {place,variant}=s.setting,dx=abs(x-s.x),dz=z-s.z,r=hypot(dx,dz);
  const town=place==='town',roof=place==='rooftop',city=place==='city';
  const reach=metropolis?1:town||roof||city?1-ss(r,36,50):0;
  const clear=ss(height,.06,.36)*(1-ss(height,1.3,2.1));
  const grid=reach*clear*(roof?ss(max(dx,abs(dz)),3.65,4.48):
   town||city?ss(max(dx,abs(dz+.95)),7.16,8.23):ss(r,8*scale,13*scale));
  const style=town?(variant==='detail'?1:.84)*(metropolis?1-ss(r,8.2,13.2):1):0;
  const link=clear*(metropolis?1:town||city||roof?1-ss(r,7,12):0)*
   (roof?ss(r,5.52,6.37):city||town?ss(r,3.56,4.28):ss(r,4.22,6.3));
  const distance=line?.distance??pathAt(x,z,line);
  return [grid,style,distance<2.35?link:0,distance];
 }
 function onStreet(x,z,margin=0){
  if(!streetMap)return false;
  const [grid,,link,distance]=pavement(x,z,nearest(x,z),field.heightAt(x,z));
  const curb=t=>abs(t-pitch*Math.round(t/pitch))>pitch/2-.99-margin;
  return grid>.1&&(curb(x)||curb(z))||link>.1&&distance<1.42+margin;
 }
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
 function sample(x,z,line){
  const broad=noise(x*.17+17,z*.19,4),grain=noise(x*1.4,z*1.4,3);
  if(realm==='reef'){
   // One seabed with shallow sand channels between the coral heads.
   const seat=nearest(x,z),d=hypot(x-seat.x,z-seat.z);
   const channel=(1-ss(pathAt(x,z)+.17*(grain-.5),.46,1.57))*ss(d,2.66,4.33);
   const shelf=ss(d,2.61,6),sand=.71+grain*.29+.065*sin(z*6+sin(x)*4)+.24*channel;
   const reef=shelf*(1-channel)*ss(broad+.12*sin(z*.85+x*.48),.32,.68);
   return {seat,height:-lakeDepth+shelf*(.65*(broad-.46)+.26*(grain-.5))+
    reef*(.41+.16*grain)-1.67*ss(d,9,19)*broad-.16*channel,
    color:[(.29-.19*reef+.16*channel)*sand,(.47-.21*reef+.1*channel)*sand,(.42-.17*reef)*sand],
    cover:[0,1-reef,reef,0]};
  }
  const [u,v]=warp(x,z);
  let nearestDistance=Infinity,total=0,y=0,r=0,g=0,b=0,dominant,high=-1;
  const cover=[0,0,0,0];
  for(const seat of seats){
   const w=1/(1+((u-seat.x)**2+(v-seat.z)**2)/17)**3;
   if(w>high){dominant=seat;high=w;}
   const p=seat.palette,dx=x-seat.x,dz=z-seat.z,d=hypot(dx,dz);
   nearestDistance=min(nearestDistance,d);
   const land=ss(d,1.35,4.8),outer=ss(d,7.5*scale,22*scale);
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
   }else if(p.inside&&!seat.room){
    const boundary=p.route==='vault'?max(abs(dx),abs(dz)):d;
    const rim=p.route==='vault'?ss(boundary,5.05,6.29):ss(boundary,2.85,4.9);
    h+=rim*(1-ss(d,6.48,9.1))*(.72+3.07*broad)*ss(abs(dx)+max(0,-dz),1.34,2.03);
    h+=ss(dz,3.02,6.5)*(1-ss(dz,6.58,10))*.66;
   }
   if(p.liquid&&!p.reef&&p.route!=='stream'&&!seat.site.cliffFalls&&!(vent&&id==='volcano')){
    const ribbon=abs(dx-2.48-.53*sin(.82*dz+seat.phase)-.55*(grain-.4));
    const delta=p.route==='shore'?
     hypot(dx*.86,dz-1.1)-2.66+.8*(broad-.5)+.44*(grain-.5):.99-ribbon;
    const approach=dz>0&&p.route==='shore'&&!(vent&&id==='waste')?ss(abs(dx+.36*sin(dz)),.73,1.62):
     id==='volcano'?ss(abs(dz-2.38),.61,1.28):1;
    // Keep an irregular opposite bank inside the refinery, even on
    // expansive layouts where the rest of the lagoon extends much farther.
    const quay=id==='waste'?1-ss(dx+.29*(grain-.48)+.18*sin(dz*2.2),4.03,5.06)*(1-ss(abs(dz),1.1,2.54)):1;
    const extent=id==='waste'&&vent?1-ss(d+.42*(grain-.4),5.02,6.16):1-ss(d,6*scale,12*scale);
    const channel=ss(delta,-.56,.49)*ss(d,1.38,2.45)*extent*approach*quay;
    h+=(min(-.56,h-1.14)-h)*channel;
   }
   const tone=p.ground;
   if(p.ice)cover[0]+=w;
   else if(p.dry||id==='shore'||id==='atoll'||id==='zen')cover[1]+=w;
   else if(p.exposed||p.inside||id==='scree')cover[2]+=w;
   else if(p.urban)cover[3]+=w;
   const gain=.67+grain*.52+broad*.21;
   const bank=p.liquid&&!p.reef?.61*(1-ss(h,-.03,.29)):0;
   r+=w*(tone.r*(1-bank)+.55*bank)*gain;
   g+=w*(tone.g*(1-bank)+.43*bank)*gain;
   b+=w*(tone.b*(1-bank)+.29*bank)*gain;
   y+=w*h;total+=w;
  }
  const color=[r/total,g/total,b/total];let height=y/total;
  for(const q of streets){
   const dx=x-q.x,dz=z-q.z,dist=max(abs(dx),abs(dz));
   height+=(.46-height)*(1-ss(dist,7.48,9.25));
  }
  if(vent)for(const q of volcanoes){
   const dx=(x-q.x)/.315,dz=(z-q.z)/.315;
   if(abs(dx)>30||dz>28||dz< -36)continue;
   const rim=(1-ss(abs(dx),15,28))*(1-ss(dz,23,28))*ss(dz,-36,-32);
   height+=(.46+.315*vent.surface(dx,dz,broad)-height)*rim;
  }
  for(const q of courts){
   const dx=x-q.x,dz=z-q.z,dist=max(abs(dx),abs(dz));
   if(dist<9){
    height+=(.46-height)*(1-ss(dist,4.89,7.86));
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
  for(let j=0;j<4;j++)cover[j]/=total;
  if(theme&&nearestDistance>5.9*scale){
   const mix=ss(nearestDistance/scale+.64*(broad-.5),6.5,14.9);
   // Reserve gentle grades between neighbouring plots. The high relief
   // belongs behind the playable routes, beyond the outermost habitat.
   const outside=max(left-x,x-right,back-z,z-front,0);
   const relief=ss(outside,0,20);
   const target=outerTerrain(theme,x,z,height,color,cover,mix,broad,grain,noise);
   height=theme==='coast'?target:target+(min(target,.51+1.23*broad+.21*grain)-target)*(1-relief)*ss(nearestDistance/scale,6,10);
  }
  // Keep one dry spit between the lake and its approach even when
  // the surrounding landscape itself is open water.
  for(const q of lakes){
   const dx=x-q.x,dz=z-q.z;
   if(dz<7.1||dz>12.4||abs(dx)>2.75)continue;
   const trail=ss(dz,7.1,8)*(1-ss(dz,10,12.4))*(1-ss(abs(dx),.94,2.75));
   height+=(.46-height)*trail;
  }
  if(lunar){
   const gray=(color[0]+color[1]+color[2])/3;
   color[0]=gray;color[1]=gray;color[2]=gray*1.12;
  }
  const path=pathAt(x,z,line);
  if(line)line.distance=path;
  if(path<2.6){
   const edge=path+.21*(grain-.45)+.2*(broad-.45);
   const nearDeck=routes.decks.has(dominant);
   const strip=(1-ss(edge,.32,.91))*(nearDeck?ss(nearestDistance,.64,1.43):ss(nearestDistance,3.15,4.55))*ss(height,-.03,.21);
   const hard=theme==='city',base=realm==='space'?lunar?[.43,.42,.42]:[.38,.3,.44]:hard?[.39,.39,.37]:theme==='ice'?[.45,.48,.5]:[.38,.262,.152];
   for(let k=0;k<3;k++)color[k]+=(base[k]*(.8+.34*grain)-color[k])*strip*.77;
   if(hard)cover[3]=max(cover[3],strip);
   const shoulder=(1-ss(edge,.79,2.44))*ss(nearestDistance,6.82,8.3);
   height+=(.46-height)*shoulder;
  }
  if(routes.rivers.length||routes.roads.length){
   const shaped=shapeCorridors(routes,x,z,height,color,cover,grain,broad);
   return {height:shaped.height,color,cover,seat:shaped.river||dominant,river:shaped.river};
  }
  return {height,color,cover,seat:dominant};
 }

 const transport=transit(seats,edges.flat());
 function walkSurface(x,z){
  const tunnel=transport.inside;
  if(tunnel){
   const t=tunnel.length?min(1,max(0,(tunnel.z-z)/tunnel.length)):1;
   return {land:true,height:tunnel.low+(tunnel.high-tunnel.low)*t,seat:tunnel.seat};
  }
  const stop=transport.upper;
  if(stop)return {land:true,height:stop.high,seat:stop.seat};
  if(field.network)return {land:true,height:field.network.height+(field.network.grade?.(x,z)||0),seat:nearest(x,z)};
  const wet=routes.water(x,z);
  const seat=wet?.edge<.32?wet.route.seat:nearest(x,z),height=field.heightAt(x,z),p=seat.palette;
  const sea=realm!=='reef'&&theme==='coast'&&hypot(x-seat.x,z-seat.z)>9*scale;
  const deck=seat.crossingAt?.(x,z);
  if(deck!=null)return {height:deck,seat,land:true,water:null};
  // Lava descends from a raised crater. Much of the moving surface lies
  // above zero even though the lower pool sits below the water plane.
  let hot=false;
  if(vent&&p.liquid==='lava'){
   const u=(x-seat.x)/.315,v=(z-seat.z)/.315;
   const lake=b=>hypot(u-b.x,v-b.z)<b.r*vent.shore(Math.atan2(v-b.z,u-b.x));
   hot=lake(vent.summit)||lake(vent.basin)||
    v>vent.summit.z&&v<vent.basin.z&&abs(u-vent.path(v))<vent.width(v);
  }
  if(vent&&p.liquid==='lava'&&!sea)return {height,seat,land:true,blocked:hot,water:null};
  const hazard=hot||!sea&&height<0&&(p.liquid==='acid'||p.liquid==='lava');
  const ice=height<0&&!hazard&&!p.reef?field.ice?.surface(x,z):null;
  return {height,seat,land:true,blocked:hazard,water:height<0?ice??0:null,
   frozen:field.ice?ice!=null:!sea&&p.ice&&!hazard,dive:!sea&&p.reef};
 }
 function blocked(x,z){
  const tunnel=transport.inside;
  if(tunnel){
   const dx=abs(x-tunnel.x),dz=z-tunnel.center;
   if(dx<.94&&dz>0&&z<=tunnel.z+.26)return false;
   if(tunnel.kind==='door')return max(dx,abs(dz))>7.31;
   return tunnel.seat.setting.variant==='tomb'?max(dx,abs(dz))>4.59:hypot(dx,dz)>3.56;
  }
  const stop=transport.upper;
  if(stop)return !onLanding(stop,x,z);
  if(field.network)return !field.network.contains(x,z);
  return x<left||x>right||z<back||z>front;
 }
 const walkDiameter=max(250,2*hypot(max(abs(left),abs(right))+8,max(abs(back),abs(front))+32));
 const field={nearest,sample,pathAt,routes,reserved:(x,z,r)=>reserved(routes,x,z,r),pairs:plan.pairs,walkSurface,blocked,transport,scale,theme,realm,indoor,label,lunar,walkDiameter,heightAt:(x,z)=>sample(x,z).height,
  pitch,pavement:streetMap?pavement:null,onStreet};
 return field;
}

const scenery={
 courtyard:['wall','doorway'],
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
function landmarks(studio,seat,world,sample,ticks,seats,field){
 const s=seat.setting,p=seat.palette;
 const compact=p.inside||p.reef||p.raised;
 const entries=compact?[]:s.variant==='camp'?['tent','lantern']:s.variant==='backrooms'?['wall','doorway']:
  s.variant==='suburbs'?['house','streetlamp']:s.variant==='jungle'?['doorway']:scenery[s.place]||[];
 const objects=[...(s.set||[])];
 for(const part of entries)if(!objects.some(item=>item.part===part))objects.push({part,at:'back'});
 if(p.route==='stream'||seat.site.cliffFalls||p.liquid==='lava'||p.liquid==='acid'){
  // The crossing is fitted to both banks once the whole layout is known.
  for(let i=objects.length-1;i>=0;i--)if(objects[i].part==='bridge')objects.splice(i,1);
 }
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
   // Keep furniture off the rails, entrance aisles and other furniture.
   if(p.inside){
    for(let n=0;n<32;n++){
     const angle=a+n*2.4,u=r*sin(angle),v=-r*cos(angle);
     if(v>0&&abs(u)<1.12+radius||s.variant==='mine'&&studio.nature.mineReserve(u/.47,v/.47,radius/.47))continue;
     if(occupied.some(q=>hypot(u-q.dx,v-q.dz)<radius+q.radius+.1))continue;
     x=seat.x+u;z=seat.z+v;occupied.push({dx:u,dz:v,radius});break;
    }
   }
   h=seat.altitude??sample(x,z).height;
  }else for(let n=0;n<22;n++){
   const a=(i%2===0?-1:1)*(1.22+.47*i)+n*2.4;
   const dx=boat?2.5+.27*sin(i):tall?1.45*cos(a):sin(a)*(2.25+.6*cos(n));
   const dz=boat?-1.8+i*.61:tall?-3.32-radius:-cos(a)*2.6;
   x=seat.x+dx;z=seat.z+dz;
   const spot=sample(x,z);h=spot.height;
   if((h>.07||boat)&&(boat||!field.reserved(x,z,radius)&&field.pathAt(x,z)>.76+radius)&&(dz<0||abs(dx)>radius+.79)&&occupied.every(q=>hypot(dx-q.dx,dz-q.dz)>radius+q.radius)){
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
 // Keep the actual lamps for the viewer's volumetric light pass.
 studio.dressSurfaces(kit.group,{ground:{value:sample(seat.x,seat.z).height},
  frost:{value:+p.ice},moss:{value:p.grass*.65}});
 world.add(kit.group);ticks.push(t=>kit.tick(t));
 return occupied;
}

function mesh(parent,geometry,material,x=0,y=0,z=0){
 const out=new T.Mesh(geometry,material);
 out.position.set(x,y,z);out.castShadow=out.receiveShadow=true;parent.add(out);
 return out;
}
function ground(studio,seats,world,field,ticks){
 const {sample}=field;
 const xs=seats.map(s=>s.x),zs=seats.map(s=>s.z);
 const w=max(...xs)-min(...xs)+22,d=max(...zs)-min(...zs)+23;
 // Preserve the original fine grid on normal plots. Bound the mesh on
 // an expansive hand-drawn layout, where most of the grid is hinterland.
 const resolution=min(6,Math.sqrt(255000/(w*d)));
 const fringeCells=44,padding=2*fringeCells;
 const nx=Math.ceil(w*resolution)+padding,nz=Math.ceil(d*resolution)+padding;
 const pos=[],cols=[],uv=[],ix=[],water=[],flow=[],current=[],cover=[];
 const streets=[],districts=[];
 const axis=(i,n,span)=>{
  const k=i-n/2,fringe=max(0,abs(k)-(n-padding)/2)/fringeCells;
  return k*span/(n-padding)+Math.sign(k)*156*fringe**2.91;
 };
 const centerX=(max(...xs)+min(...xs))/2,centerZ=(max(...zs)+min(...zs))/2;
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const x=centerX+axis(i,nx,w),z=centerZ+axis(j,nz,d);
  const line=field.pavement?{x:3,z:3,along:0}:null;
  const {height:h,color,seat,cover:weights,river}=sample(x,z,line),p=seat.palette;
  if(field.pavement){
   const [grid,setts,link,distance]=field.pavement(x,z,seat,h,line);
   streets.push(line.x,line.z,line.along,link);
   districts.push(grid,setts,distance,0);
  }
  const bay=field.realm!=='reef'&&field.theme==='coast'&&hypot(x-seat.x,z-seat.z)>9*field.scale;
  const dir=river&&field.routes.water(x,z)?.d;
  current.push(dir?.x??0,dir?.z??1);
  cover.push(...weights);
  const k=i+j*(nx+1);
  pos.push(x,h,z);uv.push(x/2.8,z/2.8);cols.push(...color);
  if(bay)water.push(.036,.26,.36,0);
  else water.push(p.water.r,p.water.g,p.water.b,p.reef?1:p.liquid==='lava'?-1:0);
  if(bay)flow.push(0,0,.13,0);
  else flow.push(0,+(p.liquid==='acid'),
   river||p.liquid==='lava'?.96:p.liquid==='acid'?.67:.16,seat.climate.fall==='rain'?1:0);
  if(i&&j)ix.push(k-nx-2,k-1,k-nx-1,k-1,k,k-nx-1);
 }
 const geo=new T.BufferGeometry(),attr=(name,array,n)=>geo.setAttribute(name,new T.Float32BufferAttribute(array,n));
 attr('position',pos,3);attr('color',cols,3);attr('uv',uv,2);geo.setIndex(ix);geo.computeVertexNormals();
 const soil=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
 attr('cover',cover,4);
 if(field.pavement){
  attr('street',streets,4);attr('district',districts,4);
  soil.defines.CITY_BLOCKS=1;
 }
 // Plants, animals and feet all sample the actual triangles. The middle
 // of this non-uniform grid has a constant spacing, making lookup O(1).
 // The distant band gets coarser. Place background models on its actual
 // triangles too, so an outcrop or a building never floats on a ridge.
 function cell(t,n,span){
  if(abs(t)<=span/2)return t*(n-padding)/span+n/2;
  let lo=t<0?0:n-fringeCells,hi=lo+fringeCells;
  while(hi-lo>1){
   const mid=(lo+hi)>>1;
   if(axis(mid,n,span)<=t)lo=mid;else hi=mid;
  }
  const a=axis(lo,n,span);
  return lo+(t-a)/(axis(hi,n,span)-a);
 }
 field.heightAt=(x,z)=>{
  const a=cell(x-centerX,nx,w),b=cell(z-centerZ,nz,d);
  if(a<0||a>=nx||b<0||b>=nz)return sample(x,z).height;
  const i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j,L=nx+1,k=i+j*L;
  const at=k=>pos[k*3+1];
  return u+v<1?at(k)*(1-u-v)+at(k+1)*u+at(k+L)*v:
   at(k+1)*(1-v)+at(k+L)*(1-u)+at(k+1+L)*(u+v-1);
 };
 if(field.pavement){
  // Bake the diffuse contribution onto nearby pavement vertices once.
  // Distant streets remain lit beyond the live point light budget.
  field.streetLight=(x,y,z)=>{
   const light=geo.attributes.district,r=2.67;
   const loX=max(0,Math.floor(cell(x-centerX-r,nx,w))),hiX=min(nx,Math.ceil(cell(x-centerX+r,nx,w)));
   const loZ=max(0,Math.floor(cell(z-centerZ-r,nz,d))),hiZ=min(nz,Math.ceil(cell(z-centerZ+r,nz,d)));
   for(let j=loZ;j<=hiZ;j++)for(let i=loX;i<=hiX;i++){
    const k=j*(nx+1)+i,dx=x-pos[k*3],dz=z-pos[k*3+2],dy=y-pos[k*3+1];
    const t=max(0,1-(dx*dx+dz*dz)/(r*r));
    light.setW(k,min(1,light.getW(k)+t*t*ss(dy,.34,1.44)));
   }
  };
 }
 const terrain=mesh(world,geo,soil);
 terrain.name='Shared terrain';terrain.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
 soil.userData.skipFinish=true;
 const tiles={earth:{value:null},snow:{value:null},sand:{value:null},rock:{value:null},seaTime:{value:0}};
 soil.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,tiles);
  shader.vertexShader='attribute vec4 cover; varying vec4 vCover; varying vec2 vSoil;\n'+
   shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCover=cover;vSoil=position.xz;');
  if(field.pavement)shader.vertexShader='attribute vec4 street;attribute vec4 district;varying vec4 vStreet;varying vec4 vDistrict;\n'+
   shader.vertexShader.replace('vSoil=position.xz;','vSoil=position.xz;vStreet=street;vDistrict=district;');
  shader.fragmentShader=`varying vec4 vCover;varying vec2 vSoil;uniform sampler2D earth,snow,sand,rock;
   uniform float seaTime;
   #ifdef CITY_BLOCKS
    varying vec4 vStreet;
    varying vec4 vDistrict;
   #endif
   `+shader.fragmentShader.replace('#include <map_fragment>',`
    vec2 uv0=vSoil*.37;
    vec4 fill=vCover;
    vec3 bed=texture2D(earth,uv0).rgb;
    float wet=dot(bed,vec3(.27,.58,.15));
    float grit=dot(texture2D(rock,uv0*.79).rgb,vec3(.27,.58,.15));
    float dune=dot(texture2D(sand,uv0*.87).rgb,vec3(.27,.58,.15));
    float ice=dot(texture2D(snow,uv0*1.27).rgb,vec3(.27,.58,.15));
    float faces=1.-smoothstep(.46,.89,abs(inverseTransformDirection(normalize(vNormal),viewMatrix).y));
    vec2 slab=vSoil/.86;
    vec2 width=max(fwidth(slab),vec2(.003));
    vec2 seam=(1.-smoothstep(vec2(.0),.014+width,abs(fract(slab+.5)-.5)))*min(vec2(1.),.025/width);
    float pavement=.84+.49*grit-.33*max(seam.x,seam.y);
    float base=mix(.64+wet*1.67,.54+grit*1.82,max(faces,fill.z));
    base=mix(base,.61+dune*1.05,fill.y);
    base=mix(base,.67+ice*.46,fill.x);
    diffuseColor.rgb*=mix(base,pavement,fill.w);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.22,.176)*(.4+grit*2.),faces*(1.-fill.x*.85)*.73);
    #ifdef CITY_BLOCKS
     // The road surface shares the terrain triangles, including the
     // approach to each bridge. No floating decals or coplanar faces.
     float blockPitch=${field.pitch.toFixed(2)};
     vec2 avenues=abs(fract(vSoil/blockPitch)-.5)*blockPitch;
     float grid=min(avenues.x,avenues.y),crossing=max(avenues.x,avenues.y);
     float d=vDistrict.z,setts=vDistrict.y;
     float halfLane=mix(1.11,.87,setts);
     float local=d-halfLane,mainRoad=grid-.79;
     float aa=clamp(length(fwidth(vSoil))*.52,.008,.14);
     float curb=min(local+(1.-vStreet.w)*3.,mainRoad+(1.-vDistrict.x)*3.);
     float streetWeight=1.-smoothstep(.325-aa,.325+aa,curb);
     float lane=1.-smoothstep(-aa,aa,curb);
     float lineDistance=local<mainRoad||vDistrict.x<.5?max(length(vStreet.xy),d-.084):grid;
     float lengthwise=local<mainRoad||vDistrict.x<.5?vStreet.z:(avenues.x<avenues.y?vSoil.y:vSoil.x);
     float straight=smoothstep(1.,1.24,crossing);
     float dash=step(.46,fract(lengthwise*.68))*(1.-smoothstep(.014,.032+aa,lineDistance));
     float edge=1.-smoothstep(.015,.031+aa,abs(curb+.108));
     float zebra=(1.-smoothstep(.115,.13+aa,abs(crossing-1.16)))*
      step(.43,fract(grid*5.))*(1.-smoothstep(.61,.67,grid))*vDistrict.x*smoothstep(1.5,1.9,d);
     float junction=smoothstep(.13,.63,abs(local-mainRoad)+1.-min(vStreet.w,vDistrict.x));
     float markings=max(zebra,max(edge,dash)*junction*min(1.,.046/aa)*max(straight,1.-vDistrict.x));
     vec3 tar=vec3(.068,.079,.095)*(.71+grit*1.33);
     tar=mix(tar,vec3(.89,.78,.51),markings*.88);
     vec2 brick=vSoil*vec2(3.56,6.96);
     brick.x+=.5*mod(floor(brick.y),2.);
     vec2 border=abs(fract(brick)-.5);
     float mortar=smoothstep(.405,.488,max(border.x,border.y))*max(0.,1.-aa*9.);
     float clay=fract(sin(dot(floor(brick),vec2(12.13,4.57)))*1528.);
     vec3 paving=mix(vec3(.27,.146,.085),vec3(.48,.291,.162),clay)*(.64+grit)*(1.-mortar*.62);
     vec3 sidewalk=vec3(.43,.424,.385)*pavement;
     sidewalk*=.64+.36*smoothstep(.02,.08,curb);
     vec3 road=mix(sidewalk,mix(tar,paving,setts),lane);
     diffuseColor.rgb=mix(diffuseColor.rgb,road,streetWeight*(1.-fill.x*.29));
     totalEmissiveRadiance+=diffuseColor.rgb*vec3(.57,.329,.136)*vDistrict.w;
    #endif
    #ifdef REEF_FLOOR
     vec2 q=vSoil*2.6;
     q+=sin(q.yx*1.15+seaTime)+.58*sin(q.yx*1.86-seaTime);
     float lace=pow(1.-abs(sin(q.x+seaTime)*cos(q.y-seaTime)),9.);
     diffuseColor.rgb*=vec3(.82,.9,.91)+vec3(.31,.54,.56)*lace;
     diffuseColor.rgb*=.96+.04*sin(vSoil.x*23.+6.*sin(vSoil.y*1.75)+4.*dune);
    #endif
   `);
 };
 function tile(){
  for(const [name,uniform] of Object.entries(tiles))if(studio.GT[name])uniform.value=studio.GT[name].map;
  const mat=studio.GT.earth;
  if(mat&&!soil.normalMap){soil.normalMap=mat.nor;soil.normalScale.setScalar(.76);soil.needsUpdate=true;}
 }
 tile();ticks.push(tile);
 if(field.realm==='reef'){
  soil.defines.REEF_FLOOR=1;
  ticks.push(t=>{tiles.seaTime.value=t*.57;});
  return;
 }
 if(field.theme==='coast'||seats.some(t=>t.palette.liquid)){
  const shore=[],out=[],visible=[],L=nx+1;
  const bounds=new Map(),frustum=new T.Frustum(),vp=new T.Matrix4(),point=new V();
  // Bound wet tiles locally. A single bounding sphere for the entire
  // water plane effectively renders a mirror behind every walker.
  field.waterVisible=camera=>{
   frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   for(const box of bounds.values())if(frustum.intersectsBox(box))return true;
   return false;
  };
  // The volcanic basin has its own descending molten mesh below sea level.
  // Do not float an extra, flat lake across it or over the cooling front.
  const depth=k=>water[k*4+3]===-1?0:Math.max(0,-pos[k*3+1]);
  for(let k=0;k<pos.length/3;k++){
   const x=depth(k-1)-depth(k+1),z=depth(k-L)-depth(k+L);
   const n=Math.hypot(x,z)||1;
   out.push(x/n||0,z/n||0);
   let churn=0;
   for(const s of field.routes.sources){
    const dx=pos[k*3]-fallsCenter(s,-3.1),dz=pos[k*3+2]-s.z+3.1;
    churn=max(churn,Math.exp(-dx*dx-3.1*dz*dz));
   }
   shore.push(Math.min(5,depth(k)*1.69),churn,.61);
  }
  // Draw only wet triangles, including the last partly submerged strip.
  for(let k=0;k<ix.length;k+=3){
   if(!depth(ix[k])&&!depth(ix[k+1])&&!depth(ix[k+2]))continue;
   visible.push(ix[k],ix[k+1],ix[k+2]);
   const a=3*ix[k],id=Math.floor(pos[a]/7)*65536+Math.floor(pos[a+2]/7);
   let box=bounds.get(id);
   if(!box){box=new T.Box3();bounds.set(id,box);}
   for(let j=0;j<3;j++){
    const p=3*ix[k+j];
    box.expandByPoint(point.set(pos[p],0,pos[p+2]));
   }
  }
  for(const box of bounds.values())box.expandByScalar(.18);
  const surface=new T.BufferGeometry();
  const pack=(name,data,n)=>surface.setAttribute(name,new T.Float32BufferAttribute(data,n));
  pack('position',pos,3);const a=surface.attributes.position;
  for(let i=0;i<a.count;i++)a.setY(i,0);
  pack('current',current,2);pack('waterTint',water,4);pack('waterKind',flow,4);pack('uv',out,2);pack('color',shore,3);
  surface.setIndex(visible);
  const sheet=field.water=mesh(world,surface,studio.liquid);
  sheet.name='Watersheds';sheet.onBeforeRender=studio.waterShadow;sheet.castShadow=false;sheet.renderOrder=3;
  field.cold=seats.filter(s=>s.palette.ice&&!['acid','lava','reef'].includes(s.palette.liquid));
  if(field.cold.length)field.ice=iceShelf(field,sheet,pos,studio,ticks);
 }
}

// Scatter geometry across the transition rather than lining up miniature
// stages. Near plants, scree, distant stands and landmarks share one light.
function dress(studio,seats,world,field,ticks,scale){
 const {sample,nearest,pathAt}=field;
 const {nature,seeded}=studio,bins=new Map(),dummy=new T.Object3D();
 const leaves=nature.leaves(),stone=new T.MeshStandardMaterial({roughness:.92});
 stone.userData.mineral=true;
 const gem=new T.MeshPhysicalMaterial({color:0xe2ffff,roughness:.19,metalness:.35,clearcoat:.7,emissive:'#263047'});
 gem.userData.gem=true;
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
  const obstacles=seat.obstacles=landmarks(studio,seat,seat.room||world,sample,ticks,seats,field);
  if(seat.direct&&p.inside)continue;
  if(seat.room){
   // Keep a continuous opening from the path to the underground threshold.
   for(let i=0;i<82;i++){
    const a=rand()*2*PI,r=3.47+rand()*4.27;
    const x=seat.x+r*sin(a),z=seat.z+r*cos(a);
    if(z>seat.z&&abs(x-seat.x)<1.75||nearest(x,z)!==seat)continue;
    if(i%5===0)plant('pine',x,z,1.17+rand()*2.43,'#759d86',i%3);
    else plant('grass',x,z,.16+rand()*.22,'#9aad61',i%2);
   }
   continue;
  }
  if(p.raised){
   // Leave footbridges and the air between islands clear.
   if(!seat.direct)for(let i=0;i<122;i++){
    const a=rand()*PI*2,r=5.72+rand()*21;
    const x=seat.x+r*sin(a),z=seat.z+r*cos(a);
    if(nearest(x,z)!==seat||seats.some(q=>hypot(x-q.x,z-q.z)<5.72||abs(x-q.x)<1.91&&z>q.z&&z<q.z+10))continue;
    if(p.route==='elevator'&&r>9)continue;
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
    if(abs(dx)<1.18&&dz>0||seat.docks?.some(d=>abs(dx*d.v-dz*d.u)<1.22&&dx*d.u+dz*d.v>0))continue;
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
  if(seat.direct==='reef')continue;
  // The standalone river and gorge landmarks contain their own bridge.
  // In Woods only the route planner owns the crossing and its approaches.
  if(p.route!=='stream'&&!p.inside&&!p.reef&&!seat.offworld&&['camp','pines','roadside','detail'].includes(s.variant)){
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
  const crystal=s.place==='orbit'||s.variant==='crystal'||s.variant==='ice'||s.place==='waste';
  const rocks=seat.offworld||pl.rocks||p.peak>4||p.dry||crystal;
  const grassTint=p.ice?'#dce3d8':s.season==='autumn'?'#edac57':p.dry?'#c6ac73':'#97bd69';
  function plant(kind,x,z,size,tint,variant,stretch=1){
   if(field.reserved(x,z,kind==='grass'||kind==='flower'?0:size*.22)||field.onStreet(x,z,size*.14))return;
   if(pathAt(x,z)<(kind==='grass'||kind==='flower'?.45:1.38))return;
   const h=sample(x,z).height;
   if(h<.035)return;
   add(kind,x,h-.018,z,size,stretch*size,size,rand()*PI*2,new C(tint).multiplyScalar(.68+.56*rand()),variant);
  }
  for(let i=0;i<(p.urban?0:1400*p.grass*scale);i++){
   const a=rand()*2*PI,r=p.reef?6.28+rand()*4:.36+rand()**.69*7*scale,dx=sin(a)*r,dz=cos(a)*r,x=seat.x+dx,z=seat.z+dz;
   if(nearest(x,z)!==seat||obstacles.some(o=>hypot(o.dx-dx,o.dz-dz)<o.radius))continue;
   const flower=i%26===0&&!p.dry&&!p.ice;
   plant(flower?'flower':'grass',x,z,(.08+rand()*.32)*(.57+.43*ss(r,0,2)),flower?'#fff1d7':grassTint,i%2);
  }
  if(rocks&&!p.reef&&!p.inside&&!pl.urban&&s.place!=='volcano')for(let i=0;i<85;i++){
   const a=rand()*2*PI,r=1.12+rand()**1.25*12,x=seat.x+r*sin(a),z=seat.z+r*cos(a);
   if(nearest(x,z)!==seat)continue;
   if(z>seat.z&&abs(x-seat.x)<1.39)continue;
   const at=sample(x,z),peak=ss(r,3,8);
   if(field.reserved(x,z,1.02)||pathAt(x,z)<1.84||at.seat.palette.reef||at.seat.palette.raised||seats.some(q=>abs(x-q.x)<1.45&&z>q.z&&z-q.z<9.5))continue;
   const size=(.064+rand()**3*(.4+peak*1.43)),shard=crystal&&i%3===0;
   const color=shard?(pl.acid?'#9ff536':i%2?'#75e5dc':'#b098ed'):p.ice?'#dbe0de':pl.rock||'#a2947f';
   add(shard?'crystal':'rock',x,at.height+size*(shard?.67:.1),z,size,size*(shard?2.6:.38+rand()),size*.81,a,new C(color).multiplyScalar(.68+.67*rand()),i%3);
  }
  if(seat.offworld)continue;
  let density=pl.trees||p.trees||(!p.dry&&!p.exposed&&!p.inside&&!p.urban?.24:0);
  if(['orchard','tea','sunflowers','vineyard'].includes(s.place))density=.65;
  const bamboo=s.place==='bamboo',pine=pl.pines||['mountain','scree','aurora','fjord'].includes(s.place);
  const kind=pine?'pine':'tree';
  for(let i=0;!bamboo&&i<84*density;i++){
   const a=rand()*2*PI,r=6.2+rand()*8*scale,x=seat.x+sin(a)*r,z=seat.z+cos(a)*r;
   if(nearest(x,z)!==seat||seats.some(q=>hypot(x-q.x,z-q.z)<6.9||abs(x-q.x)<1.29&&z>q.z&&z<q.z+9.75))continue;
   const size=(1.7+4.1*rand())*(z>seat.z?.2:.81);
   plant(kind,x,z,size,p.ice?'#d2dfdb':s.season==='autumn'?['#faba66','#ee7960','#d49363'][i%3]:pine?'#86a69e':'#c5dc85',i%3);
  }
  // Thin out beyond the walking area in staggered bands.
  for(let i=0;i<46;i++){
   const a=rand()*PI*2,r=8+rand()*5*scale,x=seat.x+sin(a)*r,z=seat.z+cos(a)*r;
   if(nearest(x,z)!==seat||seats.some(q=>hypot(x-q.x,z-q.z)<10))continue;
   const h=sample(x,z).height;
   if(h<.01||pathAt(x,z)<1.48||field.reserved(x,z,.87))continue;
   if((!p.urban&&!p.dry&&!p.exposed&&!pl.barren&&i%4!==0)||(density>.48&&i%3===0)){
    const size=(1.58+rand()*3.7)*(z>seat.z?.46:1);
    add('distant'+kind,x,h-.34,z,size,size,size,a,new C(p.ice?'#c9d2d1':pine?'#608474':'#80985e'),i%2);
   }else if(!p.urban&&i%3===0){
    const size=.34+rand()**2*1.61;
    add('rock',x,h-.17,z,size,size,size*.77,a,new C(p.ice?'#c7d4df':pl.rock||'#9c897b'),i%3);
   }
  }
  if(pl.falls||pl.cliffFalls)waterfall(studio,world,seat,add,ticks,rand);
  if(['rain','snow','storm','sandstorm'].includes(s.weather))precipitation(world,seat,rand,ticks);
 }
 for(const {kind,variant,rows} of bins.values()){
  const geometry=kind==='rock'?nature.rock(variant,4):kind==='crystal'?new T.OctahedronGeometry(.73,1):nature.plant(kind.replace('distant',''),variant,kind.startsWith('distant'));
  const material=kind==='rock'?stone:kind==='crystal'?gem:leaves;
  const batch=new T.InstancedMesh(geometry,material,rows.length);
  rows.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,c);});
  batch.castShadow=kind!=='grass'&&kind!=='flower';batch.receiveShadow=true;
  if(kind==='rock')batch.userData.walkRock=true;
  if(kind==='tree'||kind==='pine')batch.userData.walkKind='trunk';
  batch.name=kind;world.add(batch);
 }
}
// The curtain bends over the ledge, accelerates and widens where it
// meets the river. Use the same turbulent shader and spray as the viewer.
function waterfall(studio,world,seat,add,ticks,rand){
 const river=z=>fallsCenter(seat,z),x=river(-4),z=seat.z-4;
 // A sheltered spring behind the ridge feeds one continuous sloped
 // sheet. Rock is confined to the banks and the head of the spring.
 for(const side of [-1,1]){
  for(let j=0;j<=6;j++){
   const u=-4.14-j*.56,h=1.36+rand()*.79;
   add('rock',river(u)+side*(1.56+rand()*.31),lipHeight(u)-.89,seat.z+u,
    .82,h,.85,rand()*6,new C('#78796c'),j%3);
  }
  for(let j=0;j<4;j++){
   const u=1.29+j*.54,h=1.68-j*.28;
   add('rock',x+side*u,h*.87,z-.46+rand()*.45,.59,h,.71,j,new C('#77786a'),j%3);
  }
 }
 for(let j=-3;j<=3;j++){
  const h=1.57+rand()*.78;
  add('rock',river(-7.6)+j*.64,2.92,seat.z-7.94+.23*cos(j),.94,h,.91,j,new C('#717260'),abs(j%3));
 }
 const clock={value:0},sheet=new T.PlaneGeometry(1,1,48,80);
 const {position,uv}=sheet.attributes,colour=[];
 for(let i=0;i<position.count;i++){
  const u=(uv.getX(i)-.5)*4.34,v=2*(1-uv.getY(i))-1,k=max(0,v);
  const up=min(0,v)*3.82,center=river(-4+up),splay=k*k*(.03*sin(u*11)+.085);
  const lip=lipHeight(-4+up)+.029*sin(u*6+up)+.021*sin(u*13-up);
  position.setXYZ(i,T.MathUtils.lerp(center,river(-3.1),k)+u*(.445+splay),lip-(lip+.16)*k*k,
   z+up+.9*k+.052*sin(u*4.2)+.086*k*sin(u*9));
  uv.setXY(i,u,v+up*.19);
  const a=.5+.5*sin(u*7);
  colour.push(.048+.081*a,.21+.16*a,.29+.19*a);
 }
 sheet.setAttribute('color',new T.Float32BufferAttribute(colour,3));sheet.computeVertexNormals();
 const frozen=seat.palette.ice;
 const material=frozen?new T.MeshStandardMaterial({color:'#bdd9e9',side:T.DoubleSide,roughness:.42}):studio.cascadeMaterial(studio.nature,clock);
 const veil=mesh(world,sheet,material);veil.name='Spring to plunge pool';veil.castShadow=frozen;veil.renderOrder=1;
 if(frozen)return;
 const impacts=Array.from({length:270},()=>[(rand()-.5)*4,0,rand()-.5]);
 const mist=studio.nature.plume('falls',impacts,clock);
 mist.position.set(river(-3.1),.025,z+.9);mist.scale.setScalar(.4);mist.renderOrder=2;
 world.add(mist);ticks.push(t=>{clock.value=t;});
}
function precipitation(world,seat,rand,ticks){
 const weather=seat.setting.weather,snow=weather==='snow',sand=weather==='sandstorm',rain=!snow&&!sand;
 const count=weather==='storm'?610:360,stride=rain?6:3;
 const positions=new Float32Array(count*stride);
 const g=new T.BufferGeometry(),attr=new T.BufferAttribute(positions,3);
 g.setAttribute('position',attr.setUsage(T.DynamicDrawUsage));
 const mat={color:sand?'#ffe0b3':snow?'#fffafa':'#c2dff8',opacity:rain?.29:.68,transparent:true,depthWrite:false};
 const drops=rain?new T.LineSegments(g,new T.LineBasicMaterial(mat)):new T.Points(g,new T.PointsMaterial({...mat,size:snow?.052:.031}));
 const origin=seat.altitude??0;
 drops.position.set(seat.x,origin,seat.z);world.add(drops);
 for(let i=0;i<positions.length;i+=stride){
  positions[i]=rand()*12-6;positions[i+1]=rand()*11;positions[i+2]=rand()*12-6;
 }
 const speed=snow?1.04:sand?.79:9.2,wind=sand?3.9:weather==='storm'?3.1:.98;
 ticks.push((t,dt)=>{
  for(let i=0;i<positions.length;i+=stride){
   const drift=wind*(1+.21*sin(t*1.4)+.19*sin(t+i));
   positions[i]+=dt*drift;positions[i+1]-=dt*speed;positions[i+2]+=dt*drift*.29;
   if(positions[i+1]<0)positions[i+1]+=11;
   if(positions[i]>6)positions[i]-=12;
   if(positions[i+2]>6)positions[i+2]-=12;
   if(rain){
    positions[i+3]=positions[i]-.023*drift;
    positions[i+4]=positions[i+1]+.023*speed;
    positions[i+5]=positions[i+2]-.023*drift*.29;
   }
  }
  attr.needsUpdate=true;
 });
}

// Scatter along both banks of the actual links, then over the outer
// shelf. Assign each patch once, even where two reef gardens meet.
export function reefGardens(studio,field,seats){
 const random=studio.seeded('coral banks'),occupied=new Set();
 const gardens=new Map(seats.map(s=>[s,[]]));
 function patch(x,z){
  const s=field.nearest(x,z),d=hypot(x-s.x,z-s.z);
  if(d<4.22||field.pathAt(x,z)<1.49)return;
  const key=Math.floor(x/1.63)*10000+Math.floor(z/1.63);
  if(occupied.has(key)||occupied.size>=320)return;
  occupied.add(key);
  gardens.get(s).push({x:x-s.x,z:z-s.z,size:.49+random()**1.5*1.18});
 }
 for(const line of field.pathAt.lines||[])for(let i=1;i<line.length;i+=2){
  const a=line[i-1],b=line[i],d=hypot(a.x-b.x,a.z-b.z)||1;
  for(const side of [-1,1]){
   const r=side*(1.84+random()*1.36);
   patch(b.x+r*(b.z-a.z)/d,b.z-r*(b.x-a.x)/d);
  }
 }
 for(let i=0;i<135;i++)for(const s of seats){
  const a=i*2.4+random()*.21,d=4.18+random()**1.45*19;
  patch(s.x+d*sin(a),s.z+d*cos(a));
 }
 return gardens;
}
function reef(studio,world,seat,field,ticks){
 const contacts=seat.contacts=createMovingBodies(()=>-lakeDepth);
 const kit=createHabitats(T,world,{seeded:studio.seeded,nature:studio.nature,compact:true,
  pondDepth:lakeDepth,contacts,shelf:field.gardens?.get(seat),fadeObstruction:()=>{},clearFade:()=>{}});
 kit.root.position.set(seat.x,-lakeDepth,seat.z);
 kit.build('reef',seat.id,false,(x,z)=>({height:field.heightAt(seat.x+x,seat.z+z)+lakeDepth,land:true}),
  (x,z)=>hypot(x,z)<4.6&&(field.gardens?field.pathAt(seat.x+x,seat.z+z)>1.38:abs(x)>1.85||z<-.62),seat.setting);
 ticks.push((t,dt)=>{contacts.step(dt);kit.tick(studio.camera.position,dt,t,true);});
 if(field.gardens)return;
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

export function buildWorld(studio,root,seats,ticks,theme='woodland',scale=1,plan={}){
 const direct=plan.realm&&plan.realm!=='surface'?plan.realm:null;
 const edges=direct==='skyland'?cableLayout(seats,plan.pairs):[];
 const world=new T.Group();world.name='Surface';root.add(world);
 const top=new C(0),bottom=new C(0);
 const linked=plan.pairs?new Set(plan.pairs.flat()):null;
 for(const [i,seat] of seats.entries()){
  seat.palette=palette(seat);
  if(seat.setting.variant==='tomb'||seat.setting.variant==='backrooms')seat.palette.ice=false;
  seat.direct=direct;seat.solo=linked?!linked.has(i):seats.length===1;
  seat.offworld=direct==='space';
  if(seat.offworld){
   // The planet is the ground itself. Suppress landing pads, lawn and frost.
   Object.assign(seat.palette,{raised:false,ice:false,grass:0,trees:0,dry:false,exposed:true});
   seat.palette.ground.set(seat.setting.place==='moon'?'#96949f':'#785c93');
  }
  if(direct&&seat.palette.inside)seat.altitude=-13;
  else if(seat.palette.inside){
   seat.room=new T.Group();seat.room.name='Below · '+seat.title;root.add(seat.room);
   seat.altitude=passage(studio,world,seat.room,seat);
  }
  if(seat.palette.raised)seat.altitude=elevated(studio,world,seat);
  top.add(new C(seat.climate.top));bottom.add(new C(seat.climate.horizon));
 }
 const field=landscape(seats,studio.groundNoise,studio.nature.vent,theme,scale,plan,edges);
 field.surface=world;
 field.roofs=seats.filter(s=>s.setting.place==='rooftop');
 field.plots=seats;
 top.multiplyScalar(1/seats.length);bottom.multiplyScalar(1/seats.length);
 const night=seats.filter(s=>s.palette.night).length>seats.length/2;
 if(night)bottom.lerp(new C('#203352'),.84);
 const panorama={value:null},ready={value:0},space={value:0},stars={value:null},waterDepth={value:0};
 field.waterDepth=waterDepth;
 const blend={value:0},next={value:null};
 field.space=space;field.mist=bottom;field.top=top;
 const sky=mesh(world,new T.SphereGeometry(310,48,28),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{skyColor:{value:top},mist:{value:bottom},panorama,ready,space,stars,waterDepth,blend,next},
  vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform vec3 skyColor,mist;uniform float ready,space,waterDepth;uniform sampler2D panorama,stars,next;uniform float blend;
   varying vec3 dir;
   void main(){
    vec3 ray=normalize(dir);float h=ray.y;
    vec2 uv=vec2(.5+atan(ray.z,ray.x)/6.283185,.5+asin(clamp(h,-1.,1.))/3.141593);
    vec3 air=mix(mist,skyColor,smoothstep(-.05,.47,h));
    vec2 horizon=vec2(uv.x,.5+max(0.,uv.y-.5)+.045);
    air=mix(air,mix(texture2D(panorama,horizon).rgb,texture2D(next,horizon).rgb,blend),ready*.93*smoothstep(-.25,.08,h));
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
 const skyName=s=>s.time==='night'?'night':['dawn','golden'].includes(s.time)?'golden':
  ['snow','mist','overcast','storm','rain'].includes(s.weather)?s.weather:'clear';
 const surfaceSky=seats.filter(s=>!s.room&&s.stop?.kind!=='ship');
 const initial=direct==='space'?'night':surfaceSky.length?skyName(surfaceSky[0].setting):'clear';
 const images=new Map();
 let active=initial,incoming=null;
 for(const name of new Set([initial,...seats.map(s=>skyName(s.setting)),...(direct==='space'||seats.some(s=>s.stop?.kind==='ship')?['night']:[])])){
  studio.skyFor(name,pic=>{
   if(!sky.parent)return;
   images.set(name,pic);
   if(name==='night')stars.value=pic.tex;
   if(name===initial){panorama.value=next.value=pic.tex;ready.value=1;studio.scene.environment=pic.env;}
  });
 }
 field.skyAt=(seat,k)=>{
  const desired=direct==='space'?'night':seat?skyName(seat.setting):initial;
  if(!incoming&&active!==desired&&images.has(desired)){
   incoming=desired;next.value=images.get(desired).tex;
  }
  if(incoming){
   blend.value=min(1,blend.value+k*.43);
   if(blend.value===1||k===1){
    active=incoming;incoming=null;blend.value=0;panorama.value=next.value;
    studio.scene.environment=images.get(active).env;
   }
  }
  field.panorama=panorama.value;
 };
 ticks.push(()=>sky.position.copy(studio.camera.position));
 studio.scene.fog=new T.FogExp2(bottom,.011);
 if(field.indoor)sky.visible=false;
 if(!field.indoor&&direct!=='skyland')ground(studio,seats,world,field,ticks);
 if(direct==='reef')field.gardens=reefGardens(studio,field,seats);
 joinHabitats(studio,world,seats,field,ticks,edges);
 buildCorridors(studio,world,field);
 dress(studio,seats,world,field,ticks,scale);
 if(!field.indoor&&direct!=='skyland'&&direct!=='reef')backdrop(studio,world,seats,field);
 for(const seat of seats){
  const y=seat.altitude??field.heightAt(seat.x,seat.z);
  seat.floor=y;
  if(seat.palette.reef)reef(studio,world,seat,field,ticks);
  const layer=seat.room||world;
  if(seat.setting.place==='cave')cavernShell(studio,layer,seat);
  if(seat.setting.variant==='tomb')tomb(layer,seat);
  const width=max(.19,(seat.trunkRadius-.24)*2);
  seat.model.userData.walkVolumes=[[0,seat.base,0,width,seat.span,width,'trunk']];
  seat.model.position.set(seat.x,y-seat.base*seat.model.scale.y,seat.z);
  seat.anchor=seat.room?new V(seat.x,2.21,seat.stop.z):new V(seat.x,direct?y+.38:max(.19,y+.38),seat.z);
  layer.add(seat.model);
  seat.finish={ground:{value:y},frost:{value:seat.palette.ice?1:0},moss:{value:seat.palette.grass*.82}};
  studio.dressSurfaces(seat.model,seat.finish);
  sceneryFor(studio,layer,seat,field,ticks);
  finishRoutes(studio,world,seat,field);
 }
 doorViews(studio,world,field,ticks);
 field.ready=groundLife(studio,root,seats,field,ticks);
 studio.dressSurfaces(root);
 return field;
}
