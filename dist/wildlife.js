// These are visitors to a setting, not decorations on the story tree.
// The reef has its own swimmers and kelp in habitats.js. A painted backdrop
// has no geometry to walk on or to hide an animal behind.
const residents={
 west:'fox hawk',waste:'probe',apocalypse:'raven fox',liminal:'raven',
 city:'pigeon cat',town:'pigeon cat',meadow:'doe butterfly swallow',lake:'duck gull',
 cave:'bat',orbit:'manta',rooftop:'pigeon',aurora:'reindeer',
 forest:'stag doe jay',river:'heron duck',cliff:'hawk',hill:'goat hawk',
 waterfall:'jay doe',mountain:'ibex eagle',desert:'camel camel',shore:'gull',
 courtyard:'cat sparrow',greenhouse:'butterfly',zen:'butterfly sparrow',orchard:'doe butterfly',
 bamboo:'jay butterfly',sunflowers:'butterfly finch',salt:'hawk',ruins:'raven',
 canyon:'bighorn hawk',mesa:'hawk',arch:'raven',hoodoos:'hawk',badlands:'bighorn raven',
 dunes:'camel hawk',volcano:'probe',crater:'rover',quarry:'raven',
 karst:'heron',valley:'stag doe eagle',scree:'ibex eagle',cornice:'eagle',
 crevasse:'probe',paddies:'heron',tea:'butterfly finch',vineyard:'finch fox',
 fjord:'gull',stacks:'gull',atoll:'tern',islands:'tern',gorge:'hawk',
 reef:'',aqueduct:'swallow goat',skyland:'kite',moon:'rover'
};
const variations={
 west:{town:'cat raven'},apocalypse:{flood:'raven'},
 liminal:{suburbs:'cat',backrooms:'moth'},city:{parking:'pigeon'},
 cave:{ice:'probe'},orbit:{detail:'manta rover'},aurora:{detail:'probe'},
 forest:{camp:'doe fox jay',pines:'stag doe raven'},river:{detail:'duck swallow'},
 desert:{detail:'camel camel hawk'},ruins:{jungle:'parrot butterfly',desert:'hawk',tomb:'bat'},
 salt:{detail:'probe'},quarry:{detail:'probe'},crater:{detail:'rover probe'},
 moon:{detail:'rover rover'},skyland:{detail:'kite swallow'}
};
export function visitors({place,variant,season,time,weather,painted},frozen=false){
 if(painted)return [];
 const list=variations[place]?.[variant]??residents[place];
 if(!list)return [];
 const night=time==='night',wet=['rain','snow','sandstorm','storm'].includes(weather);
 const cold=season==='winter'||weather==='snow';
 const choices=[];
 for(let id of list.split(' ')){
  if(id==='duck'&&(cold||frozen))continue;
  if(id==='butterfly'){
   if(place!=='greenhouse'&&(cold||wet))continue;
   if(night)id='moth';
  }
  if(night&&['jay','swallow','sparrow','pigeon','finch','hawk','eagle','raven','parrot'].includes(id))id='owl';
  if(['storm','sandstorm'].includes(weather)&&choices.length&&id!=='camel')continue;
  choices.push(id);
 }
 return choices.length?choices:[night?'owl':'sparrow'];
}

const tau=Math.PI*2,sin=Math.sin,cos=Math.cos;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const mod=(x,n)=>((x%n)+n)%n;

// Rigid pieces share a vertex-coloured mesh. Lofted sections are specified
// along the spine as [x,y,z,depth,halfWidth]. Local +X points forward.
function model(T,draw){
 const pos=[],colors=[],uv=[],idx=[],c=new T.Color(),V=(...p)=>new T.Vector3(...p);
 function vertex(x,y,z,light=1){
  uv.push((x+.47*z)*2.83,(y+.61*z+.27*x)*2.36);
  pos.push(x,y,z);colors.push(c.r*light,c.g*light,c.b*light);
 }
 function add(g,color,x,y,z){
  const first=pos.length/3,p=g.attributes.position;
  c.set(color);
  for(let j=0;j<p.count;j++)vertex(x+p.getX(j),y+p.getY(j),z+p.getZ(j));
  for(const i of g.index.array)idx.push(first+i);
  g.dispose();
 }
 function oval(color,x,y,z,w,h,d,tilt=0,yaw=0){
  const n=Math.max(w,h,d)<.05?10:16;
  add(new T.SphereGeometry(1,n,n*.5+2).scale(w,h,d).rotateZ(tilt).rotateY(yaw),color,x,y,z);
 }
 function block(color,x,y,z,w,h,d,tilt=0,yaw=0){
  add(new T.BoxGeometry(w,h,d).rotateZ(tilt).rotateY(yaw),color,x,y,z);
 }
 function loft(color,points,n=12,belly,mark){
  const base=pos.length/3,top=new T.Color(color),under=new T.Color(belly||color);
  const axis=V(),side=V(0,0,1),up=V();
  for(let j=0;j<points.length;j++){
   const [x,y,z,h,w=h]=points[j];
   const a=points[Math.max(0,j-1)],b=points[Math.min(points.length-1,j+1)];
   if(points[j][5])axis.set(1,0,0);
   else axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
   if(Math.abs(axis.dot(side))>.997)side.set(0,1,0);
   up.crossVectors(side,axis).normalize();side.crossVectors(axis,up).normalize();
   for(let i=0;i<n;i++){
    const alpha=i*tau/n,u=h*cos(alpha),v=w*sin(alpha);
    const yDir=up.y*cos(alpha)+side.y*sin(alpha);
    c.copy(top).lerp(under,smooth((-yDir-.24)*2));
    if(mark)mark(c,x,yDir,alpha,j);
    vertex(x+u*up.x+v*side.x,y+u*up.y+v*side.y,z+u*up.z+v*side.z,.91+.12*yDir);
    if(j){
     const lo=base+(j-1)*n,k=lo+i,l=lo+(i+1)%n;
     idx.push(k,l,k+n,l,l+n,k+n);
    }
   }
  }
  const end=base+(points.length-1)*n;
  for(let i=1;i<n-1;i++)idx.push(base,base+i+1,base+i,end,end+i,end+i+1);
 }
 function rod(color,a,b,r,s=r,n=9){
  loft(color,[[...a,r],[...b,s]],n);
 }
 // Tapered vane along an arbitrary chord in the wing or tail fan.
 function plume(color,x,y,z,ex,ey,ez,width,tip){
  const first=pos.length/3,dx=ex-x,dz=ez-z,len=Math.hypot(dx,dz);
  const a=new T.Color(color),b=new T.Color(tip||color);
  const n=8;
  for(let j=0;j<=6;j++){
   const t=[0,.19,.39,.61,.82,.955,1][j],w=width*[.38,.73,1.04,1.11,1,.68,.18][j];
   for(let i=0;i<n;i++){
    const angle=tau*i/n,reach=cos(angle)*w,rise=sin(angle);
    c.copy(a).lerp(b,smooth((t-.53)*2.6));
    vertex(x+dx*t-dz/len*reach,y+(ey-y)*t+w*.139*rise+.002*sin(Math.PI*t),z+dz*t+dx/len*reach,1-.17*t+.105*rise);
    if(j){
     const k=first+(j-1)*n+i,l=first+(j-1)*n+(i+1)%n;
     idx.push(k,k+n,l,l,k+n,l+n);
    }
   }
  }
 }
 // Pigment follows the wing surface on both sides. Use a shared rim
 // so the trailing edge never separates from the underside at a bank.
 function insectWing(s,fore,moth){
  const base=pos.length/3,n=56,m=38;
  const edge=new T.Color(moth?'#654937':'#302129'),light=new T.Color('#ffecc5');
  const root=new T.Color(moth?'#a27a55':'#b64719'),outer=new T.Color(moth?'#ead4a6':'#f59636');
  for(let j=0;j<=m;j++){
   const u=j/m,arc=Math.sin(Math.PI*u),taper=Math.sqrt(Math.max(.0001,1-u**(fore?7:3)));
   const x=fore?.065+u*(moth?.074:.233):-.044-.215*u+.102*u*u;
   const radius=fore?(.029+.176*(u**.78)+.031*arc)*taper:(.038+.201*arc**.68)*taper;
   for(let i=0;i<n;i++){
    const a=i*tau/n,v=cos(a),vane=sin(a);
    const stripe=u+.031*cos(v*11+2*u)+.052*v;
    const cell=v*(fore?3.55:4.55)+.41*cos(u*4.2)+.31*v*v;
    const vein=smooth((Math.abs(cos(cell*Math.PI))-.68)*3.1);
    const rim=smooth((Math.max(u,Math.abs(v)*.93)-.81)*10);
    c.copy(root).lerp(outer,.21+.73*u);
    if(moth){
     c.lerp(edge,.49*smooth((cos(27*stripe)-.33)*2)+.17*vein);
     const eye=Math.hypot((u-.644)*8,(v+.23)*2.9);
     if(eye<1)c.lerp(eye<.29?light:edge,smooth((1-eye)*6));
    }else{
     c.lerp(edge,Math.max(.86*vein,.83*smooth((.27-u)*8),.86*smooth((stripe-.74)*13)));
    }
    c.lerp(edge,rim);
    if(!moth&&u>.66&&v<.94)c.lerp(light,smooth(1.68-22*Math.abs(stripe-.877)-1.31*Math.abs(cos(cell*Math.PI))));
    const z=(fore?.563:.38)*u*(1+.012*cos(v*17)*arc);
    vertex(x+v*radius,(fore?.005:-.006)+.024*arc+.042*radius*vane+.029*arc*v,s*z,.93+.08*vane);
    if(j){
     const k=base+(j-1)*n+i,l=base+(j-1)*n+(i+1)%n;
     if(s>0)idx.push(k,l,k+n,l,l+n,k+n);
     else idx.push(k,k+n,l,l,k+n,l+n);
    }
   }
  }
 }
 // A cambered, closed wing section. Rim and underside share the same
 // leading and trailing edges as the upper surface.
 function foil(color,s,rows,thickness=.099){
  const start=pos.length/3,n=14;
  c.set(color);
  rows.forEach(([span,back,front,y],j)=>{
   for(let i=0;i<n;i++){
    const a=i*tau/n,chord=front-back,arch=sin(a);
    vertex(back+(.5+.5*cos(a))*chord,y+chord*(thickness*arch+.58*thickness*arch*arch),s*span,1+arch*.17);
    if(j){
     const lo=start+(j-1)*n,k=lo+i,l=lo+(i+1)%n;
     if(s>0)idx.push(k,l,k+n,l,l+n,k+n);
     else idx.push(k,k+n,l,l,k+n,l+n);
    }
   }
  });
 }
 draw({oval,loft,rod,block,foil,plume,insectWing,dye:value=>new T.Color(value)});
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(idx);g.computeVertexNormals();return g;
}

// Find a complete route once. Check the width of the animal too. Obstacles
// use the same oriented footprints as Walk, expressed relative to the soil.
function routePlanner(soil,clear,shapes,base,rand){
 const grid=new Map(),reserved=[];
 const cell=x=>Math.floor(x/3),code=(x,z)=>x*256+z;
 for(const s of shapes){
  const reach=s.reach+1.4;
  for(let i=cell(s.x-reach);i<=cell(s.x+reach);i++)for(let j=cell(s.z-reach);j<=cell(s.z+reach);j++){
   const key=code(i,j);
   if(!grid.has(key))grid.set(key,[]);
   grid.get(key).push(s);
  }
 }
 function free(x,y,z,w,h){
  const items=grid.get(code(cell(x),cell(z)));
  if(items)for(const s of items){
   if(s.top<base+y+.09||s.bottom>base+y+h)continue;
   const dx=x-s.x,dz=z-s.z;
   const u=Math.max(0,Math.abs(dx*s.cs+dz*s.sn)-s.w),v=Math.max(0,Math.abs(dz*s.cs-dx*s.sn)-s.d);
   if(u*u+v*v<(w+s.r-.24)**2)return false;
  }
  return true;
 }
 // The horizontal arc length, rather than the ellipse angle, drives
 // footfalls and wheel spin. Coarse tests reject bad routes early.
 function loop(cx,cz,rx,rz,tilt,start,dir,check){
  const a=cos(tilt),b=sin(tilt),N=96,lengths=[0];
  // A different shallow detour on each route. Derive both tangent
  // and length from the same curve used to test obstacle clearance.
  const phase=tilt+start*tau,amount=.062+.026*cos(phase*3);
  function point(t,p){
   const a2=t*2+phase,a3=t*3-phase;
   const u=rx*(cos(t)+amount*sin(a2)),v=rz*(sin(t)+.043*sin(a3));
   const du=rx*(-sin(t)+2*amount*cos(a2)),dv=rz*(cos(t)+.129*cos(a3));
   p.x=cx+a*u-b*v;p.z=cz+b*u+a*v;
   p.cs=dir*(a*du-b*dv);p.sn=dir*(b*du+a*dv);
   const k=Math.hypot(p.cs,p.sn);p.speed=k;p.cs/=k;p.sn/=k;
   return p;
  }
  const p={};
  for(let i=0;i<N;i++){
   point(i*tau/N,p);
   if(!check(p,i))return null;
   const t=(i+.5)*tau/N;
   lengths.push(lengths[i]+point(t,p).speed*tau/N);
  }
  return {length:lengths[N],at(distance,out){
   const d=mod(start*lengths[N]+dir*distance,lengths[N]);
   let lo=0,hi=N;
   while(hi-lo>1){const j=(lo+hi)>>1;if(lengths[j]>d)hi=j;else lo=j;}
   return point((lo+(d-lengths[lo])/(lengths[hi]-lengths[lo]))*tau/N,out);
  }};
 }
 function ground(size,side,water=false){
  const pad=size*.42,bound=size*.96;
  for(let i=0;i<465;i++){
   const k=i<30?1:i<95?.81:i<190?.66:.55;
   const rx=(1.9+rand()*1.35)*k*Math.min(1,size+.43),rz=rx*(.48+.32*rand());
   const sx=(side*(i<60||rand()<.5?1:-1))*(2.6+rand()*(water?6:i<91?3.4:9));
   const back=i>61&&i%3?rand()*8-4:(water?5:2.7)+rand()*(i<75?4:12);
   const cx=sx*.952-back*.305,cz=-back*.952-sx*.305;
   const tilt=rand()*1.2-.91,start=rand()*.10+.19;
   if(reserved.some(s=>Math.hypot(cx-s.x,cz-s.z)<s.r+rx+bound))continue;
   const path=loop(cx,cz,rx,rz,tilt,start,side,({x,z,cs,sn},j)=>{
    if(Math.hypot(x,z)<2.7+bound||!clear(x,z))return false;
    const g=soil(x,z),y=water?-.06:g.height;
    if((water?g.height>-.26:!g.land)||!free(x,y,z,pad,water?.43:1.68*size))return false;
    if(j%2===0)for(const d of [-bound,bound]){
     const u=x+cs*d,v=z+sn*d,q=soil(u,v);
     if(water?q.height>-.2:!q.land||Math.abs(q.height-y)>(i<126?.32:.459)*size)return false;
     if(!free(u,y,v,pad*.72,1.48*size)||!clear(u,v))return false;
     const edge=soil(x-sn*d*.46,z+cs*d*.46);
     if(water?edge.height>-.19:!edge.land||Math.abs(edge.height-y)>(i<126?.18:.24)*size)return false;
    }
    return true;
   });
   if(path){reserved.push({x:cx,z:cz,r:rx+bound});return path;}
  }
  return null;
 }
 function flight({low,inside,height,span},side){
  const pad=span*.45;
  for(let i=0;i<96;i++){
   const k=i<26?1:i<60?.7:.43;
   const x=side*(inside?2.4+rand()*1.7:low?2.5+rand()*2.4:rand()*3.2);
   const z=inside?-1.2-rand()*2.5:low?-2-rand()*3:-5-rand()*5;
   const rx=(inside?1.28:low?1.9:5.4+rand()*3.6)*k,rz=rx*(.44+rand()*.27);
   const y=height+(inside?.6:low?1.3:2.7)*rand()+(i>=60&&!inside&&!low?3:0);
   const sway=inside?.24:low?.38:.67;
   const path=loop(x,z,rx,rz,rand()*.59-.35,rand(),side,({x,z})=>{
    if(Math.hypot(x,z)<(inside?1.85:2.6)||inside&&Math.hypot(x,z)>5.75)return false;
    if(soil(x,z).height+.38>y-sway)return false;
    return free(x,y-sway-pad*.58,z,pad,sway*2+pad*1.2);
   });
   if(path)return {path,y,sway};
  }
  return null;
 }
 return {ground,flight,free};
}

const sizes={stag:1.06,doe:.91,goat:.8,ibex:.95,bighorn:.94,reindeer:1.14,camel:1.66,fox:.5,cat:.34,rover:1.21,duck:.48};
export function createWildlife(T,land,seeded,compact,floor,splash,contacts){
 const root=new T.Group(),skeleton=new T.Group(),pieces=new Map(),actors=[],batches=[];
 root.name='Wildlife';root.position.y=floor;
 // A moving visitor must never leave a permanent collider at its spawn.
 root.userData.walkVolumes=[];
 land.add(root);
 let elapsed=0;
 function clear(){
  for(const m of batches)if(m.isInstancedMesh)m.dispose();
  const materials=new Set();
  for(const {g,material} of pieces.values()){g.dispose();materials.add(material);}
  for(const m of materials){m.map?.dispose();m.dispose();}
  root.clear();skeleton.clear();pieces.clear();
  actors.length=batches.length=elapsed=0;
 }
 function tick(t){
  if(!actors.length)return;
  for(const a of actors)a.update(t);
  skeleton.updateMatrixWorld(true);
  for(const b of batches){
   const joints=b.userData.joints;
   if(b.isInstancedMesh){
    for(let i=0;i<joints.length;i++)b.setMatrixAt(i,joints[i].matrixWorld);
    b.instanceMatrix.needsUpdate=true;
    b.computeBoundingSphere();
   }else{
    b.matrix.copy(joints[0].matrixWorld);
    b.matrixWorldNeedsUpdate=true;
   }
  }
 }
 function build(options,key,soil,clearance,obstacles,frozen=false){
  clear();
  const ids=visitors(options,frozen);
  if(!ids.length)return;
  const {place,variant,weather}=options,rand=seeded('visitors:'+key+':'+place+':'+variant);
  const plan=routePlanner(soil,clearance,obstacles(),floor+land.position.y,rand);
  const indoors=['greenhouse','cave'].includes(place)||['tomb','backrooms'].includes(variant);
  const mats={};
  function material(type){
   if(!mats[type]){
    const roughness={metal:.51,coat:.87,feather:.68,scale:.73,membrane:.56,hide:.44,eye:.22};
    const m=new T.MeshStandardMaterial({vertexColors:true,roughness:roughness[type]??.8,
     metalness:type==='metal'?.27:0,shadowSide:T.DoubleSide});
    if(type==='light'){m.emissive.set('#6de8ff');m.emissiveIntensity=1.65;}
    // Rest-space fibres. Feather barbs follow the two sides of a shaft.
    // Bat membranes, eyes and the ray's skin have no hair pattern.
    if(type==='coat'||type==='feather'||type==='scale'){
     const random=seeded('integument:'+type),data=new Uint8Array(128*128*4);
     for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      const j=(y*128+x)*4;
      const barb=Math.abs((x+8)%16-8);
      const band=type==='feather'?7*cos((y+barb*.75)*tau/4)+5*cos(x*tau/16):
       type==='scale'?8*sin(x*tau/4+cos(y*tau/4)):0;
      const k=225+band+random()*(type==='coat'?26:16);
      data[j]=data[j+1]=data[j+2]=k;data[j+3]=255;
     }
     if(type==='coat')for(let i=0;i<2500;i++){
      const x=128*random()|0,y=128*random()|0,k=random()<.36?171:254;
      const tilt=.26+.25*sin(y*tau/64)+random()*.23;
      for(let j=0;j<8;j++){
       const u=4*(((y+Math.floor(j*tilt))&127)*128+((x+j)&127));
       data[u]=data[u+1]=data[u+2]=data[u]+(k-data[u])*.78*sin(Math.PI*(j+.5)/8);
      }
     }
     m.map=new T.DataTexture(data,128,128);
     m.map.wrapS=m.map.wrapT=T.RepeatWrapping;m.map.generateMipmaps=true;
     m.map.minFilter=T.LinearMipmapLinearFilter;m.map.magFilter=T.LinearFilter;m.map.needsUpdate=true;
     m.color.setScalar(1.08);
    }
    // A slight grazing response, tinted by incident light even in shade.
    const fibre=type==='coat'?.19:type==='feather'?.095:0;
    if(fibre){
     m.userData.fibre=fibre;
     m.customProgramCacheKey=()=>'wildlife-fibre-'+type;
     m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
       float edge = 1.0 - clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
       outgoingLight += (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * ${fibre} * edge * edge;
       #include <opaque_fragment>`);
     };
    }
    m.userData.wildlife=true;mats[type]=m;
   }
   return mats[type];
  }
  function add(id,side,scale=1){
   const water=id==='duck',ground=!!sizes[id],size=scale*(sizes[id]||1)*(.94+rand()*.1);
   const insect=id==='butterfly'||id==='moth',machine=id==='rover'||id==='probe';
   const low=machine||insect||id==='bat';
   const span=spans[id]||1;
   const route=ground?plan.ground(size,side,water):plan.flight({
    inside:indoors,low,height:insect?1.13:indoors?2.5:id==='probe'?2.65:id==='manta'?3.5:3.15,
    span:span*size},side);
   if(!route)return false;
   const mount=new T.Group(),phase=rand()*tau;
   mount.name=id;mount.scale.setScalar(size);
   skeleton.add(mount);
   const surface=machine?'metal':insect?'scale':id==='manta'?'hide':id==='bat'?'membrane':
    water||!ground?'feather':'coat';
   function part(name,parent,x,y,z,draw,type=surface){
    const joint=new T.Group();joint.name=name;joint.position.set(x,y,z);parent.add(joint);
    if(draw){
     const tag=(id==='duck'&&side<0?'hen':id)+' '+name;
     if(!pieces.has(tag))pieces.set(tag,{g:model(T,draw),material:material(type),joints:[]});
     pieces.get(tag).joints.push(joint);
    }
    return joint;
   }
   const rover=id==='rover';
   // Contacts follow the torso. A tail, antler or extended wingtip
   // shouldn't knock a walker back from an otherwise open path.
   const pet=id==='cat'||id==='fox';
   const w=ground?(water?.26:rover?.61:pet?.158:.207)*size:
    (insect?.026:span*(id==='probe'?.21:id==='manta'?.135:.079))*size;
   const half=ground?size*(water?.25:rover?.24:pet?.398:.436):span*.092*size;
   const bottom=ground?water?-.106:0:-w;
   const top=ground?(water?.69:rover?1.34:id==='camel'?1.76:pet?.91:1.48)*size:w;
   const mass=({rover:265,camel:435,stag:128,doe:78,reindeer:142,fox:10,cat:5,probe:22,manta:37,duck:3})[id]??(ground?67:insect?.12:3);
   const allowed=(x,z)=>{
    if(Math.hypot(x,z)<1.32+w)return false;
    const g=soil(x,z);
    if(ground&&(water?g.height>-.17:!g.land)||!ground&&g.height>mount.position.y-w)return false;
    return plan.free(x,water?-.06:ground?g.height:mount.position.y-w,z,w,top-bottom);
   };
   const body=contacts.add(id,w,half,bottom,top,mass,allowed);
   // A bending mesh is private to one skeleton. Its topology, material,
   // markings and UVs persist while only positions and normals change.
   function skin(name,parent,draw){
    const joint=part(name+' '+actors.length,parent,0,0,0,draw);
    const g=pieces.get(id+' '+joint.name).g;
    g.attributes.position.setUsage(T.DynamicDrawUsage);
    g.attributes.normal.setUsage(T.DynamicDrawUsage);
    return g;
   }
   const rig={mount,id,part,skin,size,phase,side,rand,soil,route,splash,body};
   const animate=ground?water?swim(rig):walk(rig):fly(rig);
   actors.push({id,mount,body,update:animate});
   return true;
  }
  let side=rand()<.5?1:-1;
  for(const id of ids){
   const small=['pigeon','finch','jay','sparrow','swallow','moth','butterfly','bat','gull','tern'].includes(id);
   const count=small?(compact?3:5):['manta','duck','heron','parrot','raven','kite'].includes(id)?2:1;
   const n=['storm','sandstorm'].includes(weather)&&!indoors?1:count;
   for(let i=0;i<n;i++){
    if(!add(id,side)&&sizes[id]&&id!=='duck')add(id,-side,.84);
    side*=-1;
   }
  }
  // When a user has filled every safe walking route, use the airspace.
  if(!actors.length){
   if(place==='moon'||place==='crater')add('rover',-1,.76);
   else add(place==='orbit'?'manta':indoors?'moth':'raven',1);
  }
  for(const [name,{g,material,joints}] of pieces){
   const mesh=joints.length===1?new T.Mesh(g,material):new T.InstancedMesh(g,material,joints.length);
   mesh.name=name;mesh.matrixAutoUpdate=false;mesh.userData.joints=joints;
   mesh.castShadow=mesh.receiveShadow=true;
   if(mesh.isInstancedMesh)mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   root.add(mesh);batches.push(mesh);
  }
  tick(0);
 }
 return {root,build,actors,tick,sync:()=>tick(elapsed),advance(dt,calm,displaced){
  if(!root.visible||!actors.length||calm&&!displaced)return;
  if(!calm)elapsed+=dt;
  tick(elapsed);
 }};
}

// A burst of walking followed by a rest. Integrate the ease-in and
// ease-out exactly, so the stride stays tied to distance even at low FPS.
function walk(rig){
 const {id,route,mount,size,phase,soil,rand}=rig,robot=id==='rover';
 const feline=id==='cat',hunter=id==='fox',camel=id==='camel';
 const pace=(robot?.47:feline?1.16:hunter?1.32:camel?.69:.87)*(.9+.19*rand());
 const run=(feline?4.3:hunter?7.2:6.3)+rand()*5,cycle=run+(hunter?1.5:camel?4:2.3)+rand()*3;
 const start=rand()*.6*run;
 // Integrate a one-second ramp at either end of each excursion.
 function travel(t){
  const u=mod(t,cycle);
  return pace*(Math.floor(t/cycle)*(run-1)+(u<1?u*u*.5:u<run-1?u-.5:run-1-.5*Math.max(run-u,0)**2));
 }
 const pose=robot?rover(rig):quadruped(rig,pace,travel);
 const p={},ahead={};
 function floor(x,z){
  return (soil(p.x+size*(x*p.cs-z*p.sn),p.z+size*(x*p.sn+z*p.cs)).height-mount.position.y)/size;
 }
 return t=>{
  const clock=t+start,u=clock%cycle;
  const moving=clamp(Math.min(u,run-u),0,1);
  const distance=travel(clock)*size;
  route.at(distance,p);route.at(distance+.28*size,ahead);
  mount.position.set(p.x,soil(p.x,p.z).height,p.z);
  mount.rotation.y=Math.atan2(-p.sn,p.cs);
  rig.body.place(mount.position,mount.rotation.y);
  p.x=mount.position.x;p.z=mount.position.z;
  rig.body.y=mount.position.y=soil(p.x,p.z).height;
  const turn=Math.atan2(ahead.sn*p.cs-ahead.cs*p.sn,p.cs*ahead.cs+p.sn*ahead.sn);
  pose(t,distance/size,moving,floor,clamp(turn/.28,-1.25,1.25),clock);
 };
}
// Sweep elliptical cross-sections down a moving centre line. Transport
// the lateral axis along the curve so it stays continuous through bends.
function flexibleCoat(skin,name,parent,sections,color,mark){
 const n=14,vec=(x=0,y=0,z=0)=>parent.position.clone().set(x,y,z);
 const side=vec(),up=vec(),axis=vec(),rim=[];
 for(let i=0;i<n;i++)rim.push([cos(tau*i/n),sin(tau*i/n)]);
 const centers=sections.map(rows=>rows.map(()=>vec()));
 const geometry=skin(name,parent,({loft,dye})=>{
  const paint=mark(dye);
  sections.forEach((rows,k)=>loft(color,rows.map(([r,w],j)=>[0,-j*.04,0,r,w]),n,null,
   (c,x,y,a,j)=>paint(c,k,j,a)));
 });
 const p=geometry.attributes.position;
 function update(){
  let v=0;
  for(let k=0;k<centers.length;k++){
   const line=centers[k];
   side.set(0,0,1);
   for(let j=0;j<line.length;j++){
    const point=line[j],[r,w=r]=sections[k][j];
    axis.subVectors(line[Math.min(j+1,line.length-1)],line[Math.max(j-1,0)]).normalize();
    up.crossVectors(side,axis).normalize();side.crossVectors(axis,up).normalize();
    for(const [a,b] of rim)p.setXYZ(v++,point.x+r*a*up.x+w*b*side.x,
     point.y+r*a*up.y+w*b*side.y,point.z+r*a*up.z+w*b*side.z);
   }
  }
  p.needsUpdate=true;
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
 }
 return {centers,update};
}
function quadruped({id,mount,part,skin,phase,route,size},pace,travel){
 const camel=id==='camel',cat=id==='cat',fox=id==='fox',small=cat||fox;
 const deer=['stag','doe','reindeer'].includes(id),buck=id==='stag'||id==='reindeer';
 const mountain=['goat','ibex','bighorn'].includes(id);
 const heavy=id==='bighorn'||id==='reindeer',graceful=id==='doe';
 const coat={camel:'#ba8c5c',stag:'#976642',doe:'#b78257',reindeer:'#765949',
  goat:'#d9d3bf',ibex:'#91755a',bighorn:'#96745b',fox:'#b5572a',cat:'#b87847'}[id];
 const pale=camel?'#d9b17c':cat?'#f3dbb4':'#e9dac2',dark=camel?'#704b35':cat?'#743f28':'#392923',black='#211c1a';
 const h=cat?.60:fox?.66:camel?1.04:heavy?.83:mountain?.77:.905;
 const w=cat?.137:fox?.151:heavy?.236:mountain?.206:graceful?.17:.197;
 const hip=cat?.337:fox?.36:camel?.405:.38,neckL=camel?.84:cat?.24:fox?.313:mountain?.356:graceful?.565:.51;
 const body=part('body',mount,0,h,0,({loft,oval,rod})=>{
  if(camel){
   // Blend the hump into the flanks in one continuous set of ribs.
   const ribs=[[-.62,.064,-.07,.061],[-.55,.16,-.125,.143],[-.42,.218,-.162,.197],
    [-.34,.263,-.179,.21],[-.24,.359,-.208,.224],[-.15,.447,-.239,.224],
    [-.084,.478,-.25,.219],[-.014,.466,-.262,.217],[.103,.38,-.27,.211],
    [.179,.284,-.265,.205],[.276,.234,-.241,.19],[.384,.215,-.21,.183],[.482,.171,-.148,.138],[.55,.097,-.045,.055]];
   loft(coat,ribs.map(([x,a,b,z])=>[x,(a+b)/2,0,(a-b)/2,z,true]),28,pale);
  }else if(small){
   // Rounded haunches, tucked flank and a high shoulder blade. Sample
   // the tabby markings on the coat itself so they follow its curvature.
   const rings=[];
   for(let i=0;i<=84;i++){
    const u=i/84,x=1.085*u-.545;
    const rounding=Math.sqrt(Math.max(.002,1-(2*u-1)**6));
    const shoulder=Math.exp(-((u-.795)**2)*45),rump=Math.exp(-((u-.16)**2)*46);
    const waist=Math.exp(-((u-.34)**2)*54);
    const depth=(.157+.027*shoulder+.023*rump-.021*waist)*rounding;
    rings.push([x,.035*rump+.028*waist-.009*shoulder+.011*sin(5*u),0,depth,
     w*(1+.09*rump-.18*waist+.12*shoulder)*rounding,true]);
   }
   // Mackerel stripes split off the dorsal band and die out above the bib.
   const bands=[[-.44,-.03,.02],[-.355,.061,.027],[-.225,.093,.018],[-.158,.028,.013],
    [-.044,.019,.021],[.062,-.041,.026],[.208,-.074,.014],[.316,-.09,.026],[.411,-.052,.019]];
   loft(coat,rings,36,pale,(c,x,y,a)=>{
    const spine=smooth((y-.71)*3.6);
    c.multiplyScalar(1-(fox?.26:.22)*spine);
    if(!cat)return;
    const side=sin(a),v=1-y;
    let ink=0;
    for(const [px,bend,width] of bands){
     const arc=px+bend*v+.016*sin(v*6+px*25)*v+.016*side;
     const fade=smooth((y+.21+.31*sin(px*26+side))*3.1);
     ink=Math.max(ink,fade*smooth(1.41-Math.abs(x-arc)/width));
    }
    c.multiplyScalar(1-.49*ink);
   });
  }else{
   // The dorsal line, brisket and tucked flank vary independently.
   const depth=heavy?1.15:graceful?.84:mountain?.98:1;

   const ribs=[[-.604,.043,-.022,.18],[-.576,.133,-.082,.49],[-.507,.211,-.138,.84],
    [-.405,.247,-.177,1],[-.309,.246,-.188,1],[-.21,.221,-.17,.89],
    [-.105,.211,-.194,.94],[.028,.223,-.234,1.04],[.18,.247,-.265,1.11],
    [.30,.257,-.267,1.06],[.395,.235,-.226,.93],[.478,.187,-.134,.71],[.534,.12,-.048,.42],[.548,.078,.009,.16]];
   loft(coat,ribs.map(([x,a,b,r])=>[x,(a+b)*.5*depth,0,(a-b)*.5*depth,r*w,true]),28,pale,(c,x,y)=>{
    const mane=smooth((x-.08)*3.4)*smooth((y+.18)*1.7);
    c.multiplyScalar(1-(buck||id==='ibex'?.34:.13)*mane-.19*smooth((y-.76)*4.2));
    if(x<-.41)c.multiplyScalar(1+.56*smooth((-x-.41)*6)*smooth((.7-y)*2));
   });
  }
  if(camel){
   for(let i=0;i<13;i++){
    const x=-.215+i*.022,y=.48-3.5*(x+.075)**2;
    loft('#966238',[[x,y-.047,0,.046],[x-.009,y,0,.032],[x-.029,y+.028+.009*sin(i*4),0,.002]],8);
   }
  }

 });
 const tail=part('tail',body,-.512,.087,0,cat?null:({loft,rod,dye})=>{
  const cream=dye(pale);
  if(fox){
   loft(coat,[[.045,.023,0,.044],[-.105,-.025,0,.09],[-.26,-.083,0,.13],[-.46,-.148,0,.158],
    [-.65,-.166,0,.154],[-.81,-.152,0,.127],[-.926,-.124,0,.097],[-1.04,-.088,0,.05],[-1.135,-.042,0,.002]],20,'#ce9369',
    (c,x)=>c.lerp(cream,smooth((-x-.8)*7.4)));
  }else if(camel){
   loft(coat,[[.058,.012,0,.043],[-.055,-.021,0,.039],[-.109,-.111,0,.033],[-.142,-.31,0,.022],[-.128,-.43,0,.018]]);
   loft(dark,[[-.128,-.395,0,.016],[-.137,-.486,0,.034],[-.144,-.62,0,.005]]);
  }else loft(coat,[[.049,.03,0,.054],[-.02,.012,0,.062],[-.07,-.038,0,.057],
   [-.095,-.113,0,.04],[-.112,-.16,0,.007]],15,pale);
 });
 if(fox)tail.position.set(-.465,.052,0);
 let tip,updateTail;
 if(cat){
  tail.position.set(-.468,.068,0);
  const mid=part('tail bend',tail,-.217,.23,0);
  tip=part('tail tip',mid,-.116,.286,0);
  const profile=Array.from({length:31},(_,j)=>[(.053-.00052*j)*(j===30?.16:j===29?.69:j===28?.92:1)]);
  const fur=flexibleCoat(skin,'tail coat',tail,[profile],coat,()=> (c,k,j,a)=>{
   const band=smooth(1.45-1.16*Math.abs(2.5-mod(j+.22*sin(a),5)));
   c.multiplyScalar(1-.47*band*smooth((j-2)*.3)-.46*smooth((j-24)*.35));
  });
  const line=fur.centers[0];
  updateTail=()=>{
   mid.updateMatrix();tip.updateMatrix();
   for(let i=0;i<=10;i++){
    const u=i/10;
    line[i].set(.046-.263*u-.027*sin(Math.PI*u),-.029+.259*u-.041*sin(Math.PI*u),0);
    line[i+10].set(-.116*u+.007*sin(Math.PI*u),.286*u,0).applyMatrix4(mid.matrix);
    line[i+20].set(-.258*u+.026*sin(tau*u),.068*u+.096*sin(Math.PI*u),0).applyMatrix4(tip.matrix).applyMatrix4(mid.matrix);
   }
   fur.update();
  };
 }
 const neck=part('neck',body,small?.344:.354,.063,0,({loft,oval})=>{
  if(camel)loft(coat,[[-.066,0,0,.17],[.106,-.03,0,.154],[.23,-.082,0,.133],
    [.4,-.095,0,.105],[.57,-.062,0,.09],[.707,-.006,0,.083],[neckL,.025,0,.087]],18,pale);
  else if(small)loft(coat,[[-.113,.007,0,.112],[-.04,.009,0,.153,.123],[.033,.003,0,.139,.122],
   [neckL*.55,0,0,.126,.112],[neckL,.016,0,.106]],24,fox?pale:'#cc9363');
  else loft(id==='reindeer'?pale:coat,[[-.117,0,0,.202],[-.014,-.019,0,.207,.165],
   [.23*neckL,-.018,0,heavy?.202:.174,.15],[.52*neckL,0,0,heavy?.157:.121,.109],
   [.79*neckL,.015,0,.097,.084],[neckL,.012,0,.083]],22,pale,
   (c,x,y)=>c.multiplyScalar(1-(buck?.37:.16)*smooth((y+.18)*1.9)));
  if(fox||id==='reindeer'){
   loft(pale,[[-.025,-.116,0,.061],[.034,-.102,0,.109],[.133,-.093,0,.123],
    [.21,-.062,0,.114],[neckL-.027,-.051,0,.072]]);
  }
 });
 const head=part('head',neck,neckL,camel?.025:0,0,({loft,oval,rod})=>{
  if(cat){
   // Brow, bridge, cheek and chin in one profile. Keep the eyes recessed
   // inside the brow and tilt the outer canthus towards the ear.
   loft(coat,[[-.145,.044,0,.032,.042,true],[-.119,.049,0,.089,.103,true],
    [-.068,.049,0,.126,.14,true],[-.004,.037,0,.143,.161,true],
    [.044,.026,0,.137,.155,true],[.084,.013,0,.121,.139,true],
    [.12,-.003,0,.093,.108,true],[.138,-.009,0,.068,.074,true],
    [.17,-.02,0,.048,.056,true],[.194,-.023,0,.029,.039,true]],28,pale);
   oval(pale,.129,-.069,0,.065,.036,.071,-.055);
   for(const s of [-1,1]){
    oval(pale,.154,-.039,s*.041,.048,.033,.046);
    loft(dark,[[.125,.069,.045*s,.004],[.112,.078,.084*s,.012],[.08,.077,.128*s,.006],[.042,.052,.15*s,.001]],9);
    loft(dark,[[.112,.031,.114*s,.004],[.056,.023,.152*s,.009],[-.042,.046,.159*s,.002]],8);
    loft(dark,[[.083,.003,.142*s,.003],[.012,-.022,.149*s,.008],[-.039,-.016,.154*s,.001]],8);
    loft(dark,[[-.055,.174,.046*s,.004],[.004,.17,.053*s,.009],[.054,.152,.043*s,.008],[.105,.107,.034*s,.001]],9);
    for(let j=-1;j<=1;j++){
     const y=-.04+j*.011;
     loft('#f7e5cb',[[.182,y,.055*s,.0018],[.18,y+j*.007,.121*s,.0014],[.144,y-.008+j*.023,.211*s,.0006]],6);
    }
   }
   loft('#97544a',[[.193,.002,0,.009,.019],[.203,-.007,0,.01,.021],[.204,-.014,0,.005,.009]],10);
   rod(dark,[.203,-.017,0],[.199,-.04,0],.0027,.001);
   return;
  }
  const muzzle=fox?.261:camel?.295:mountain?.202:.257;
  if(camel){
   loft(coat,[[-.107,.017,0,.072],[-.051,.037,0,.126,.098],[.054,.024,0,.13,.097],[.144,-.023,0,.084,.076],
    [.205,-.047,0,.077,.061],[.262,-.044,0,.086,.074],[.301,-.041,0,.069,.067],[.323,-.044,0,.041,.04]],22,pale);
   oval('#9e6543',.276,-.041,0,.058,.061,.076);
  }else{
   loft(coat,[[-.119,.012,0,.041],[-.074,.025,0,.114,.105],[.002,.018,0,.132,.113],
    [.061,.012,0,.116,.102],[.101,-.013,0,.092,.083],[muzzle*.76,-.036,0,mountain?.081:.063,.064],
    [muzzle,-.056,0,fox?.034:.052,fox?.036:.051]],22,pale);
  }
  if(fox){
   oval(coat,-.025,.028,0,.116,.123,.123);
   for(const s of [-1,1]){
    loft(pale,[[-.112,-.053,.137*s,.003],[-.057,-.051,.101*s,.041],[.003,-.047,.091*s,.045],
     [.064,-.049,.078*s,.032],[.149,-.052,.052*s,.017]],16);
    oval(black,.078,.033,.096*s,.028,.018,.009,-.24);
    oval('#d59b52',.085,.036,.102*s,.011,.009,.005);
    oval(black,.086,.036,.106*s,.004,.009,.003);
   }
  }
  if(!camel)oval(black,muzzle,-.044,0,.025,.022,fox?.036:.05);
  for(const s of [-1,1]){
   if(fox)continue;
   const z=camel?.096:.103;
   oval(camel?'#97613d':'#bf996b',.039,.029,s*z,.046,.028,.01,-.12);
   oval(black,.048,.034,s*(z+.007),.025,.015,.009,.09);
   oval('#b8956d',.053,.033,s*(z+.015),.016,.011,.003);
   oval(black,.054,.035,s*(z+.018),.015,.006,.002);
   oval('#fff7e2',.06,.039,s*(z+.02),.003,.003,.002);
   loft(dark,[[.012,.06,s*z,.002],[.05,.055,s*(z+.008),.007],[.086,.045,s*(z-.011),.002]],8);
   if(camel){
    oval(dark,.296,-.029,s*.073,.022,.007,.006,-.28);
    loft(dark,[[.211,-.089,.048*s,.002],[.265,-.081,.06*s,.004],[.319,-.066,.043*s,.003]],8);
   }else rod(dark,[muzzle-.071,-.085,s*.049],[muzzle,-.078,s*.046],.004,.002);
   if(buck){
    const bone='#cbb388',span=id==='reindeer'?.38:.29;
    loft(bone,[[-.02,.095,.055*s,.026],[-.073,.21,.151*s,.022],[-.133,.35,span*s,.017],
     [-.07,.433,(span+.047)*s,.014],[.076,.50,(span+.017)*s,.003]],9);
    rod(bone,[-.073,.21,.15*s],[.09,.33,.19*s],.018,.002);
    rod(bone,[-.134,.35,span*s],[-.18,.54,(span+.046)*s],.016,.002);
    rod(bone,[-.063,.436,(span+.046)*s],[-.02,.604,(span+.036)*s],.012,.001);
   }
   if(mountain){
    const len=id==='ibex'?.49:.235;
    const horn=[];
    for(let j=0;j<=30;j++){
     const u=j/30,r=((id==='bighorn'?.068:.041)*(1-u**1.4)+.004)*(1+.06*cos(j*Math.PI));
     if(id==='bighorn'){
      const a=.13+u*5.56,d=.167-.088*u;
      horn.push([-.13+d*cos(a),.047+d*sin(a),s*(.089+.14*u),r]);
     }else horn.push([.005-len*u*(.21+.79*u),.098+len*(1.52*u-.81*u*u)+.132*u*(1-u),s*(.059+.11*u),r]);
    }
    loft(id==='bighorn'?'#ae8f6c':dark,horn,14,null,(c,x,y,a,j)=>c.multiplyScalar(.92+.13*cos(j*Math.PI)));
   }
  }
  if(id==='goat')loft(pale,[[.14,-.082,0,.045],[.12,-.147,0,.03],[.067,-.217,0,.001]]);
 });
 const eyes=cat?part('eyes',head,.117,.054,0,({oval})=>{
  for(const s of [-1,1]){
   oval(dark,-.006,0,.086*s,.014,.026,.034,.18,-s*.6);
   oval('#9a9d51',0,0,.089*s,.012,.019,.026,.18,-s*.6);
   oval(black,.009,.001,.095*s,.005,.019,.008,0,-s*.61);
   oval('#faf3da',.014,.009,.095*s,.0038,.0038,.004);
  }
 },'eye'):null;
 const ears=[-1,1].map(s=>part('ear'+s,head,-.066,.082,s*.063,({loft,oval})=>{
  if(small){
   const h=cat?.145:.198;
   loft(fox?dark:coat,[[0,0,0,.063,.056],[-.008,.052,.013*s,.062,.064],[-.029,h*.68,.043*s,.039,.041],[-.052,h,.063*s,.006]],18);
   loft(cat?'#d99883':'#66342b',[[.053,.041,.016*s,.014,.044],[.028,h*.56,.035*s,.014,.034],[-.031,h*.925,.057*s,.002]],12);
   return;
  }
  const length=camel?.097:deer?.158:.118;
  loft(coat,[[0,0,0,.024],[-.021,length*.32,.043*s,.046,.037],[-.048,length*.63,.093*s,.041,.044],[-.072,length*.93,.139*s,.021],[-.081,length,.154*s,.003]]);
  loft('#865944',[[.018,.028,.043*s,.007],[-.004,length*.53,.079*s,.022,.025],[-.047,length*.91,.138*s,.003]],10);
 }));
 if(small)ears.forEach((ear,i)=>ear.position.set(-.037,.108,i?.088:-.088));
 const legs=[],profiles=[];
 // Cross-section samples from the upper thigh to the base of the paw.
 const stations=[-.48,-.32,-.11,.07,.25,.48,.68,.85,1,1.16,1.35,1.62,1.83,2,2.17,2.56,2.81,3];
 for(const f of [-1,1])for(const s of [-1,1]){
  const front=f>0,x=f*hip+s*(front?.034:-.045),z=s*w*(front?.56:.61);
  const r=small?front?.079:.114:front?.106:.133;
  const k=small?front?.041:.049:front?.049:.06,b=small?.033:camel?.039:.029;
  profiles.push([[.013],[r*.69,r*.52],[r,r*.77],[r*1.08,r*.87],[r*1.07,r*.83],
   [r*.957,r*.76],[r*.823,r*.656],[r*.691,r*.566],[k*1.174,k*.98],[k*1.115,k*.93],
   [k*.965,k*.87],[k*.783,k*.76],[k*.69,k*.64],[b*1.205,b*1.09],[b*1.04],
   [b*.89],[b*1.024],[b*1.09]]);
  const upper=part('upper'+f,mount,x,h,z);
  const shin=part('shin'+f,mount,x,0,z);
  const ankle=part('ankle',mount,x,0,z);
  const foot=part(small?'paw':'hoof',mount,x,0,z,({oval})=>{
   if(small){
    oval(fox?black:pale,.013,.037,0,.058,.037,.046,-.09);
    for(let i=-1;i<=1;i++)oval(fox?black:pale,.048-.007*i*i,.022,.021*i,.029,.021,.018);
   }else{
    const pad=camel?.082:.059;
    for(const side of [-1,1])oval(camel?dark:black,.012,.038,.021*side,pad,.038,camel?.032:.022,.05,side*.065);
    oval(dark,-.013,.062,0,.034,.032,.033);
   }
  });
  const delay=camel?.93:fox?.73:cat?.79:mountain?.71:.765;
  legs.push({upper,shin,ankle,foot,x,z,f,offset:(s>0?.5:0)+(front?delay:0)});
 }
 const hide=flexibleCoat(skin,'legs',mount,profiles,coat,dye=>{
  const sock=dye(fox?black:cat?pale:dark);
  return (c,k,j,a)=>{
   if(cat){
    const angle=j*2.2+sin(a)*.94+k;
    c.multiplyScalar(1-.325*smooth((j-3)*.4)*smooth((.26+sin(a)*(k%2?1:-1))*1.6)*(.5+.5*cos(angle)));
   }
   c.lerp(sock,fox?smooth((j-7)*.19):cat?smooth((j-13.8+.38*sin(a))*.42):.44*smooth((j-7)*.19));
  };
 });
 const length=cat?.9:fox?1.03:camel?1.34:mountain?.94:1.13;
 const period=length/pace,stance=camel?.7:fox?.59:cat?.645:mountain?.68:.625;
 const down=mount.position.clone().set(0,-1,0),axis=down.clone(),base={},plant={};
 function segment(joint,len,x,y,z,u,v,w){
  axis.set(u-x,v-y,w-z);
  joint.position.set(x,y,z);joint.scale.y=axis.length()/len;
  joint.quaternion.setFromUnitVectors(down,axis.normalize());
 }
 // Project the knee onto the circle where two rigid bone lengths meet.
 // The shoulder blade can travel through the torso to take up steep steps.
 const upperF=.382*h,shinF=.376*h,upperH=(small?.411:.39)*h,shinH=(small?.387:.365)*h;
 const breathRate=camel?1.34:small?2.59:1.91;
 return (t,d,moving,soil,turn,clock)=>{
  const stride=clock/period,beat=tau*stride,rest=1-moving;
  const breath=sin(breathRate*t+phase+.21*sin(t*.64));
  const frontY=soil(hip,0),backY=soil(-hip,0);
  const pitch=Math.atan2(frontY-backY,2*hip);
  const sway=sin(beat-.73)*moving;
  body.position.y=h+.5*(frontY+backY)+.004*breath+(camel?.023:small?.009:.015)*sin(2*beat-.38)*moving;
  body.position.z=.016*sway;
  body.rotation.set((camel?.073:.028)*sway,-.037*sway,pitch-.013*sin(2*beat)*moving);
  // A sniff, an ear following a sound, or a long browse. Hold a gaze
  // between changes of attention so that the face has a quiet pose.
  const watch=t*(cat?.84:fox?1.13:.59)+phase;
  const look=Math.tanh(3.1*sin(watch+.44*sin(1.83*watch)));
  const dip=rest*smooth((sin((small?1.32:.73)*t+phase)-(small?.25:-.39))*(small?1.65:1.16));
  const angle=(cat?.59:fox?.53:camel?.81:mountain?.93:1.065)-(cat?.46:fox?.84:camel?1.59:2.12)*dip;
  neck.rotation.z=angle+(small?.03:.055)*sin(beat*2-.77)*moving+.021*breath;
  neck.rotation.y=-turn*.23+rest*.24*look;
  head.rotation.z=-angle-(cat?.06:fox?.12:camel?.18:.29)-(small?.56:.76)*dip+.023*sin(t*1.71+phase)-pitch*.63;
  head.rotation.y=-turn*.33+(.058+.38*rest)*look*(1-.83*dip);
  head.rotation.x=.048*rest*look;
  if(eyes)eyes.scale.y=1-.96*Math.exp(-(((mod(t+phase+.18*sin(1.6*t),4.7)-.7)/.085)**2));
  tail.rotation.y=(fox?.24:.115)*sway+.098*sin(1.56*t+phase)+.21*turn;
  tail.rotation.z=fox?.09+.098*sin(beat-.38)*moving:.046*sin(t*2.2+phase);
  if(cat){
   const flick=Math.max(0,sin(t*1.62+phase))**7;
   tail.rotation.z=.51+.12*sin(.86*t+phase)+.32*rest;
   tip.parent.rotation.set(.163*sin(t*1.47+phase),.17*sin(beat-.65)*moving,.14*sin(1.47*t+phase-.6)-.18);
   tip.rotation.set(.12*sin(2*t+phase-.7)+.49*flick,.25*sin(1.58*t+phase),.23*sin(1.3*t+phase-1.2)-.26);
   updateTail();
  }
  ears.forEach((e,i)=>{
   const twitch=Math.max(0,cos((1.72-.33*i)*t+phase+3*i))**28;
   e.rotation.x=(i?1:-1)*(.059+.29*twitch+.083*dip);
   e.rotation.y=.14*look+(i?-.39:.39)*twitch;
  });
  route.at(d*size,base);
  for(let i=0;i<legs.length;i++){
   const {upper,shin,ankle,foot,x,z,f,offset}=legs[i];
   // Evaluate both contacts at their actual stance times, including the
   // acceleration ramps. Only interpolate once this foot leaves the soil.
   const u=mod(stride+offset,1),swing=clamp((u-stance)/(1-stance),0,1);
   const center=(Math.floor(stride+offset)-offset+.5*stance)*period;
   const from=travel(center),to=travel(center+period),reach=clamp((to-from)/length,0,1);
   const contact=from+(to-from)*smooth(swing),step=contact-d;
   const lift=sin(Math.PI*swing)**2*reach;
   route.at(contact*size,plant);
   const a=(plant.x-base.x)/size+x*plant.cs-z*plant.sn;
   const b=(plant.z-base.z)/size+x*plant.sn+z*plant.cs;
   const fx=a*base.cs+b*base.sn,fz=b*base.cs-a*base.sn;
   const fy=soil(fx,fz)+(small?.078:camel?.131:.105)*lift;
   const front=f>0,ax=front?upperF:upperH,bx=front?shinF:shinH;
   const sx=f*hip+(front?.275:.11)*step,sz=z+body.position.z;
   const pad=small?.036:.051;
   const tilt=(front?-.065:small?-.52:-.38)-.91*(fx-sx)/h-(front?.58:.34)*lift;
   const ankleLen=(front?.242:.325)*h;
   const hx=fx+ankleLen*sin(tilt),hy=fy+pad+ankleLen*cos(tilt),hz=fz;
   const dx=hx-sx,dz=hz-sz;
   const top=body.position.y+sx*sin(pitch)+.018*lift+(front?.012:0)*sin(tau*u)*moving;
   const maxReach=Math.sqrt(Math.max(.0001,(ax+bx)**2-dx*dx-dz*dz));
   const sy=Math.min(top,hy+maxReach),dy=hy-sy;
   const span=Math.max(.00001,Math.hypot(dx,dy,dz));
   const along=(ax*ax-bx*bx+span*span)/(2*span);
   const bend=(front?-1:1)*Math.sqrt(Math.max(0,ax*ax-along*along))/Math.max(.00001,Math.hypot(dx,dy));
   const kx=sx+dx*along/span-dy*bend,ky=sy+dy*along/span+dx*bend,kz=sz+dz*along/span;
   segment(upper,.31,sx,sy,sz,kx,ky,kz);
   segment(shin,.30,kx,ky,kz,hx,hy,hz);
   segment(ankle,.20,hx,hy,hz,fx,fy+pad,fz);
   const line=hide.centers[i];
   for(let j=0;j<line.length;j++){
    const t=stations[j];
    if(t<0)line[j].set(sx,sy-t*.24,sz*(1+t*.88));
    else if(t<=1)line[j].lerpVectors(upper.position,shin.position,t);
    else if(t<=2)line[j].lerpVectors(shin.position,ankle.position,t-1);
    else line[j].set(fx,fy+pad,fz).lerp(ankle.position,3-t);
   }
   for(const j of [8,13])line[j].lerp(line[j-1],.18).lerp(line[j+1],.22);
   foot.position.set(fx,fy,fz);
   foot.rotation.set(0,Math.atan2(plant.cs*base.sn-plant.sn*base.cs,plant.cs*base.cs+plant.sn*base.sn),
    -.41*sin(tau*swing)*reach,'YXZ');
  }
  hide.update();
 };
}

const enamel='#e3ded0',solar='#173451',rubber='#252932',gold='#bf7a30',alloy='#939ea5';
function sensor(part,parent,x,y){
 const g=part('camera',parent,x,y,0,({block,rod})=>{
  block(enamel,0,0,0,.15,.121,.376);
  block(rubber,.077,0,0,.027,.092,.356);
  for(const z of [-.116,.116]){
   rod(alloy,[.087,0,z],[.125,0,z],.051,.049,18);
   rod(solar,[.124,0,z],[.136,0,z],.038,.044,18);
  }
 });
 part('status',g,.141,0,0,({oval})=>oval('#a2f4ff',0,0,0,.009,.023,.023),'light');
 return g;
}
function rover({part,mount,phase}){
 const deck=part('chassis',mount,0,.53,0,({block,rod,oval})=>{
  block(rubber,0,-.064,0,1.19,.21,.759);
  block(enamel,0,.024,0,1.32,.225,.82);
  block(gold,-.044,.159,0,1.22,.056,.85);
  for(const s of [-1,1]){
   for(let i=0;i<5;i++){
    block(i===3?alloy:enamel,-.52+i*.259,.04,s*.421,.237,.153,.05);
    block(rubber,-.52+i*.259,.07,s*.45,.117,.021,.009);
   }
   for(let i=0;i<6;i++)for(let j=0;j<4;j++)
    block((i+j)%2?'#294465':solar,-.528+i*.15,.195,s*(.059+j*.099),.141,.016,.092);
   rod(rubber,[.66,.07,s*.32],[.71,.07,s*.32],.058,.056);
  }
  rod(alloy,[.464,.17,0],[.464,.768,0],.052,.042);
  rod(rubber,[.464,.364,0],[.464,.42,0],.059);
  rod(alloy,[-.446,.2,.22],[-.446,.51,.22],.029);
  oval(enamel,-.446,.512,.22,.16,.034,.16,.43);
  rod(rubber,[-.53,.2,-.33],[-.56,.847,-.33],.009,.004);
  oval(gold,-.56,.847,-.33,.017,.017,.017);
 });
 const head=sensor(part,deck,.464,.78),wheels=[];
 for(const s of [-1,1])for(const x of [-.606,0,.606]){
  const hub=part('hub',mount,x,.196,s*.558);
  const wheel=part('tyre',hub,0,0,0,({rod,block})=>{
   for(const [w,r,color] of [[.094,.19,rubber],[.099,.132,alloy],[.102,.102,rubber],[.109,.055,gold]])
    rod(color,[0,0,-w],[0,0,w],r,r,32);
   for(let i=0;i<22;i++){
    const a=i*tau/22;
    block('#52565e',.194*cos(a),.194*sin(a),0,.014,.024,.194,a);
   }
   for(let i=0;i<6;i++){
    const a=i*tau/6;
    rod(alloy,[0,0,-.105],[.114*cos(a),.114*sin(a),-.105],.011);
    rod(alloy,[0,0,.105],[.114*cos(a),.114*sin(a),.105],.011);
   }
  });
  const arm=part('bogie',mount,0,0,s*.452,({rod})=>{
   rod(alloy,[0,0,0],[0,-1,0],.034);
   rod(rubber,[0,0,-.074],[0,0,.074],.057);
  });
  wheels.push({x,z:s*.558,hub,wheel,arm});
 }
 return (t,d,moving,soil,turn)=>{
  deck.rotation.z=Math.atan2(soil(.606,0)-soil(-.606,0),1.212);
  deck.rotation.x=Math.atan2(soil(0,-.558)-soil(0,.558),1.116);
  deck.position.y=.54+.25*(soil(.6,.55)+soil(.6,-.55)+soil(-.6,.55)+soil(-.6,-.55));
  head.rotation.y=.74*sin(t*.88+phase)+turn*.31;
  head.rotation.z=-.24+.17*sin(t*.6+phase);
  for(const {x,z,hub,wheel,arm} of wheels){
   hub.position.y=soil(x,z)+.199;
   hub.rotation.y=Math.atan2(-x*turn,1-z*turn);
   wheel.rotation.z=-d/.199;
   const dx=x<0?-.26:.25,top=deck.position.y+(x-dx)*sin(deck.rotation.z)-z*sin(deck.rotation.x);
   arm.position.set(x-dx,top,Math.sign(z)*.45);
   arm.rotation.z=Math.atan2(dx,top-hub.position.y);
   arm.scale.y=Math.hypot(dx,top-hub.position.y);
  }
 };
}
function probe({part,mount,phase}){
 part('frame',mount,0,0,0,({block,rod,oval})=>{
  block(rubber,0,0,0,.58,.17,.316);
  block('#e59827',0,.069,0,.518,.11,.339);
  oval(alloy,0,.12,0,.146,.052,.122);
  for(const s of [-1,1]){
   rod(rubber,[.07,-.072,.14*s],[.16,-.36,.29*s],.017);
   rod(rubber,[-.18,-.072,.14*s],[-.23,-.36,.29*s],.017);
   rod(alloy,[-.28,-.36,.29*s],[.23,-.36,.29*s],.014);
   for(const x of [-.411,.411]){
    rod(rubber,[x*.5,0,s*.11],[x,.056,s*.411],.039,.033);
    rod(alloy,[x,0,s*.411],[x,.141,s*.411],.07,.062,16);
   }
  }
 });
 const sensorHead=sensor(part,mount,.20,-.165);
 const rotors=[];
 for(const x of [-.411,.411])for(const z of [-.411,.411]){
  rotors.push(part('propeller',mount,x,.158,z,({oval})=>{
   for(const d of [-1,1])oval(rubber,d*.162,0,0,.161,.01,.035,0,-.08);
  }));
 }
 return t=>{
  sensorHead.rotation.y=.82*sin(t*1.08+phase);
  sensorHead.rotation.z=-.45+.27*sin(.72*t+phase);
  rotors.forEach((r,i)=>{r.rotation.y=t*45*(i%3?-1:1)+i;});
 };
}

// Wingspan in metres, followed by the back, wing, breast and tip colours.
const spans={jay:.62,swallow:.52,sparrow:.42,finch:.46,parrot:1.07,pigeon:.74,
 hawk:1.68,eagle:2.12,owl:1.21,raven:1.28,gull:1.37,tern:.98,heron:1.8,kite:1.69,
 bat:.61,manta:2.52,moth:.182,butterfly:.184,probe:1.42};
const plumage={
 jay:['#3079c8','#4493dd','#f5efe2','#182f50'],finch:['#ecaa27','#493c35','#ffe07b','#251f1c'],
 sparrow:['#81523d','#6e4935','#e7ccb2','#362a2a'],swallow:['#244367','#1b3652','#ffede1','#14233b'],
 parrot:['#de4327','#dfaa23','#d22d21','#158cca'],pigeon:['#536271','#87929e','#a9abb0','#283240'],
 hawk:['#824728','#995a39','#efcf99','#39221b'],eagle:['#47332a','#694430','#5d4129','#302625'],
 owl:['#ad8962','#9a7456','#f1debe','#47322e'],raven:['#202434','#222a37','#262638','#141521'],
 gull:['#f2efe9','#c4cbd3','#fff9ed','#263348'],tern:['#eee7dc','#dadcdd','#fffbed','#263044'],
 heron:['#a9bec7','#859aaa','#f3eee0','#32415a'],kite:['#b46b35','#b48155','#efd3b5','#463532'],
 bat:['#403334','#4f3b3b','#655151','#241f25'],manta:['#217591','#4286ac','#9fe7e9','#272968']
};
function bird({id,mount,part,phase}){
 const [back,wing,belly,tip]=plumage[id],heron=id==='heron',bat=id==='bat',ray=id==='manta';
 const split=['tern','swallow','kite'].includes(id),broad=['owl','eagle','hawk','raven'].includes(id);
 const sea=['gull','tern'].includes(id);
 const pointed=sea||id==='swallow',glider=broad||sea||heron||id==='kite';
 const tail=({swallow:.346,kite:.324,tern:.296,parrot:.412,jay:.304,raven:.269,manta:.52,owl:.208,bat:.143})[id]??.236;
 const hooked=['hawk','kite','eagle','owl','parrot'].includes(id);
 const beak=id==='raven'?'#171922':sea||hooked||heron?'#e8a53c':'#35291e';
 part('body',mount,0,0,0,({loft,oval,rod})=>{
  const chest=ray?.052:bat?.042:id==='owl'?.072:pointed?.047:.059;
  loft(back,[[-.154,0,0,.006],[-.116,.001,0,.022,.024],[-.078,-.001,0,.038,ray?.095:.034],
   [-.026,-.007,0,chest*.94,ray?.129:chest*.81],[.024,-.009,0,chest,ray?.134:chest*.86],
   [.066,-.005,0,chest*.91,ray?.117:chest*.82],[.094,.009,0,chest*.73,ray?.087:chest*.65],
   [.125,.016,0,.017,ray?.045:.022]],20,belly);
  if(ray){
   rod(tip,[-.105,0,0],[-tail,.05,0],.016,.002);
   for(const s of [-1,1])rod(wing,[.095,.008,s*.059],[.188,.037,s*.102],.018,.004);
   return;
  }
  if(id==='pigeon')loft('#38555c',[[.056,.017,0,.037],[.087,.022,0,.047],[.119,.03,0,.03]],14,back);
  if(id==='swallow')oval('#ab5f44',.114,.008,0,.039,.021,.031);
  if(id==='sparrow'||id==='finch')oval(tip,.112,.062,0,.035,.016,.032);
  if(heron){
   loft(belly,[[.075,0,0,.039],[.132,.012,0,.022],[.091,.064,0,.018],[.114,.086,0,.02],[.17,.072,0,.021]]);
   for(const s of [-1,1])rod(tip,[-.032,-.032,.009*s],[-.385,-.013,.02*s],.005,.003);
  }
  const x=heron?.177:bat?.091:.12,y=heron?.076:.032;
  const round=id==='owl',r=round?.058:heron?.027:.039;
  oval(id==='eagle'||heron?'#f6eee0':back,x,y,0,r*1.19,r,r);
  if(id==='tern')oval(tip,x,y+.019,0,r*1.19,r*.66,r);
  if(id==='jay')rod(back,[x,y+.017,0],[x-.072,y+.063,0],.026,.001);
  if(hooked){
   const length=round?.08:id==='parrot'?.089:.097;
   const tone=id==='parrot'?'#453537':beak;
   loft(tone,[[x+.62*r,y,0,.018],[x+length*.6,y+.004,0,.017],
    [x+length*.88,y-.002,0,.011],[x+length,y-.018,0,.007],
    [x+length*.95,y-.031,0,.001]],14);
  }else if(!bat){
   const length=heron?.181:id==='raven'?.115:sea?.105:id==='swallow'?.055:.075;
   rod(beak,[x+.62*r,y,0],[x+length,y-.009,0],r*(id==='finch'?.52:.39),.002);
  }
  for(const s of [-1,1]){
   if(round){
    oval(belly,x+.041,y,s*.023,.025,.041,.026);
    oval('#100f16',x+.074,y+.009,s*.025,.006,.008,.007);
   }
   if(id==='parrot')oval('#fff4d8',x+.008,y,s*.032,.026,.021,.009);
   if(heron||id==='jay')loft(tip,[[x-.102,y+.048,s*.01,.001],[x-.026,y+.015,s*r*.76,.009],[x+.027,y+.011,s*r*.82,.003]],9);
   if(bat)loft(tip,[[x,.043,s*.022,.017],[x-.008,.066,s*.033,.021,.016],[x-.018,.095,s*.052,.012],[x-.019,.108,s*.054,.001]],12);
   oval(round?'#feba37':'#100f16',x+(round?.064:.014),y+.009,s*r*(round?.43:.92),r*.197,r*.205,r*.152);
  }
 });
 if(ray)part('spots',mount,0,0,0,({oval})=>{
  for(const s of [-1,1])for(let j=0;j<6;j++)oval('#74ffff',.102-j*.028,.035,.077*s,.008,.006,.009);
 },'light');
 const fan=ray||bat?null:part('tail fan',mount,-.085,0,0,({plume})=>{
  const spread=broad?.024:split?.021:.015;
  for(let j=-4;j<=4;j++){
   const edge=Math.abs(j)/4;
   const end=split?tail-(id==='swallow'?.144:.083)*(1-edge**2):
    tail-(id==='parrot'?.137:id==='raven'?.045:.024)*edge**1.6;
   plume(id==='eagle'?'#f4f0da':back,.047,.004,j*.004,.085-end,.004+.01*edge,j*spread,
    .015,id==='eagle'?'#e7e2d2':id==='parrot'?tip:id==='pigeon'?tip:back);
  }
 });
 const wings=[];
 for(const s of [-1,1]){
  const arm=part('wing'+s,mount,.011,.012,.026*s,({foil,plume,rod})=>{
   const w=ray?.144:bat?.088:broad||heron?.115:pointed?.067:.091;
   const front=pointed?.094:.071;
   foil(wing,s,[[-.038,-w*.62,.045,-.006],[0,-w*.77,.046,0],[.056,-w*.94,.058,.008],[.115,-w*.98,front-.008,.014],
    [.17,-w*.82,front,.011],[.199,-w*.88,front-.009,.005],[.223,-w*.78,front-.016,0],[.243,-w*.73,.029,-.004]],ray?.148:bat?.049:.092);
   if(!ray&&!bat){
    for(let i=0;i<10;i++){
     const v=i/9,z=.019+.0189*i;
     const x=-w*(1.10+.181*sin(3.34*v)-.14*v*v);
     const y=.008+.009*sin(v*Math.PI);
     plume(i%3===1?back:wing,.012,y,z*s,x,.003,(z+.014)*s,.015,sea||id==='jay'?belly:tip);
     plume(wing,.034,y+.007,z*s,x*.69,y-.003,(z+.005)*s,.012,
      id==='pigeon'||id==='jay'||id==='finch'?tip:wing);
    }
   }
   if(ray)foil(wing,s,[[-.022,-.128,.053,-.006],[.043,-.117,.045,-.004],[.105,-.095,.025,.004]],.152);
   if(bat)rod(tip,[0,0,0],[front,.012,.176*s],.011,.006);
  });
  const hand=part('tip'+s,arm,0,.004,.197*s,({foil,plume,rod})=>{
   if(bat||ray){
    const w=ray?.145:.082;
     const edge=ray?[[.048,-.155,.049,0],[.103,-.143,.024,-.005],[.171,-.131,-.015,-.012]]:
      [[.042,-.048,.048,0],[.076,-.084,.029,0],[.115,-.05,.01,-.003],
       [.151,-.088,-.018,-.008],[.189,-.072,-.047,-.014]];
     foil(wing,s,[[-.042,-w*.96,.068,.006],[0,-w,.063,0],...edge,[.24,-.127,-.12,-.024]],ray?.13:.039);
     if(bat)for(const [z,x,y] of [[0,-w,0],[.076,-.084,0],[.151,-.088,-.008],[.24,-.123,-.024]])
      rod(tip,[.056,.003,.007*s],[x,y,z*s],.005,.001);
   }else{
    // Alula, wrist and primaries form one continuous leading edge.
    const width=broad||heron?.119:pointed?.082:.098;
    const sweep=pointed?.136:broad?.044:.085;
    const reach=pointed?.276:broad?.264:.239;
    const lead=pointed?.085:.065;
    const wrist=pointed?.036:.031;
    foil(wing,s,[[-.047,-width*.81,lead,.004],[0,-width,lead,.002],[.053,-width,lead-.018,.002],
     [.106,-width-.009,wrist,.002],[.158,-width-.006,-sweep*.29,-.001],[reach*.81,-sweep-.021,-sweep*.84,-.006]],.066);
    foil(wing,s,[[-.044,-width*.77,lead-.012,-.003],[.039,-width-.004,lead-.015,0],
     [.128,-width-.014,wrist-.029,-.003],[reach*.77,-sweep-.021,-sweep,-.005]],.082);
    for(let j=0;j<10;j++){
     const u=j/9,fan=broad||heron;
     const z=reach*(fan?1.025-.745*u*u-.14*(1-u)**9:1-.76*u**1.27);
     const x=fan?.016-.185*u+.036*u**4:-sweep+.014-.061*u+(pointed?.077:.037)*u**3;
     const color=sea&&j>5?wing:tip;
     plume(wing,lead-.012-.136*u,.005,s*(.015+.043*(1-u)),x,-.003+.007*sin(5*u),s*z,
      fan?.019:pointed?.016:.017,sea&&j<3?belly:color);
    }
    plume(wing,.017,.003,s*.003,lead-.014,.008,s*.072,.014,back);
   }
  });
  wings.push({s,arm,hand});
 }
 const bound=['sparrow','finch','jay'].includes(id);
 const interval=glider?(broad?1.19:1.51):bound?4.75:2.57;
 return (t,rate,turn)=>{
  const beat=t*tau*rate+phase+.19*sin(2.6*t+phase);
  const effort=sin(t*interval+phase+.51*sin(.68*t+phase));
  const flap=bat||ray?1:glider?smooth((effort+.06+Math.abs(turn)*.5)*1.67):
   bound?smooth((effort+.66)*2.72):.65+.35*smooth(effort+.48);
  const recovery=Math.max(0,cos(beat))*flap;
  if(fan)fan.rotation.set(.43*turn,-.29*turn,-.087+.066*sin(beat-.9)*flap);
  for(const {s,arm,hand} of wings){
   const angle=ray?.38:heron?.56:bat?.96:broad?.62:.78;
   const fold=bound?.79*(1-flap):0;
   arm.rotation.x=-s*(.116+flap*angle*(sin(beat)-.058*sin(2*beat))+.16*turn*s);
   arm.rotation.y=-s*(fold+.09*recovery);
   arm.rotation.z=(ray?.081:.137)*cos(beat)*flap;
   hand.rotation.x=-s*(.023+(ray?.34:.41)*flap*sin(beat-1.16)-.19*recovery);
   hand.rotation.y=-s*(fold+(ray?.036:bat?.52:broad?.28:.48)*recovery);
   hand.rotation.z=(ray?.09:.18)*flap*cos(beat-.77);
  }
  return -flap*sin(beat-.5)*(ray?.045:bat?.022:.014);
 };
}
function insect({id,mount,part,phase}){
 const moth=id==='moth',edge=moth?'#71523e':'#271e22';
 part('body',mount,0,0,0,({loft,oval})=>{
  loft(edge,[[-.272,-.031,0,.006],[-.196,-.017,0,.026],[-.061,0,0,.024],[.058,0,0,moth?.054:.038],[.135,.014,0,.019]],14);
  oval(edge,.155,.019,0,.038,.034,.034);
  for(const s of [-1,1]){
   loft(edge,[[.17,.021,0,.008],[.251,.061,s*.045,.004],[.321,.094,s*.096,.003],[.357,.103,s*.125,.009]],7);
   oval('#1e1916',.163,.024,.029*s,.016,.019,.013);
  }
 });
 const wings=[-1,1].map(s=>part('wing'+s,mount,0,0,0,({insectWing})=>{
  insectWing(s,false,moth);insectWing(s,true,moth);
 }));
 return (t,rate,turn)=>{
  const beat=t*rate*tau+phase+.49*sin(4.6*t+phase);
  const amp=moth?.81:.69+.36*smooth(.6+sin(2.48*t+phase));
  wings.forEach((o,i)=>{
   const s=i?1:-1;
   o.rotation.x=-s*(.29+amp*sin(beat))-.18*turn;
   o.rotation.y=-s*(.14+.11*cos(beat));o.rotation.z=.18*cos(beat-.32);
  });
  return -.044*amp*sin(beat-.62);
 };
}

function fly(rig){
 const {id,mount,phase,route:{path,y,sway},rand}=rig;
 const bug=id==='moth'||id==='butterfly',drone=id==='probe',ray=id==='manta';
 const span=spans[id],pace=(bug?.49:drone?.89:ray?1.56:id==='bat'?1.86:3.25)*(.83+rand()*.36);
 const rate=(bug?5.8:ray?.47:id==='heron'?1.94:id==='bat'?6.7:clamp(3.5/span,1.45,7.4))*(.92+.18*rand());
 const pose=bug?insect(rig):drone?probe(rig):bird(rig);
 if(!drone)mount.scale.multiplyScalar(span);
 const p={},q={};
 return t=>{
  const cruise=bug?1.73:ray?.41:.76+.18*cos(phase);
  const distance=pace*(t+.23*sin(cruise*t+phase)/cruise+.059*sin(1.79*t-phase));
  const speed=pace*(1+.23*cos(cruise*t+phase)+.10561*cos(1.79*t-phase));
  path.at(distance,p);path.at(distance+.35,q);
  const turn=p.cs*q.sn-p.sn*q.cs;
  const rise=.84*t+phase,flutter=t*(bug?4.74:1.68)-phase;
  const bob=pose(t,rate,turn)??0;
  mount.position.set(p.x,y+sway*(.72*sin(rise)+.28*sin(flutter))+bob*span,p.z);
  mount.rotation.set(clamp(turn*(drone?.4:1.46),-.54,.54),
   Math.atan2(-p.sn,p.cs),drone?-.074+.07*sin(rise):
    clamp(Math.atan2(sway*(.605*cos(rise)+(bug?1.327:.47)*cos(flutter)),speed),-.36,.36),'YZX');
  rig.body.place(mount.position,mount.rotation.y);
 };
}
function swim({mount,part,phase,route,rand,splash,side,body}){
 const drake=side>0;
 part('body',mount,0,0,0,({loft,oval})=>{
  loft(drake?'#935337':'#9b774d',[[-.64,.23,0,.015],[-.412,.132,0,.178,.217],
   [-.18,.092,0,.232,.279],[.07,.10,0,.251,.265],[.266,.16,0,.198,.193],[.4,.169,0,.056]],18,'#d1c4a7');
  for(const s of [-1,1]){
   oval(drake?'#958d81':'#785137',-.103,.219,s*.185,.319,.128,.11,-.064);
   oval('#334c84',-.205,.196,s*.279,.106,.035,.019);
   for(let j=0;j<9;j++){
    const u=j/8,x=-.373+.386*u,y=.225+.027*sin(3*u);
    const side=.207+.081*sin(u*2.27);
    loft(drake?'#625f5b':'#614832',[[x-.054,y-.052,s*(side-.016),.002],
     [x-.022,y-.014,s*side,.039,.013],[x+.055,y+.004,s*(side-.022),.008]],10,'#c99f6f');
   }
  }
 });
 const head=part('head',mount,.214,.267,0,({loft,oval,rod})=>{
  const color=drake?'#125443':'#886545';
  loft(color,[[-.038,-.076,0,.148],[-.017,.014,0,.141],[.003,.081,0,.097],[.025,.157,0,.105],[.051,.201,0,.115]],18);
  if(drake)rod('#f2ebcd',[0,.064,0],[.007,.091,0],.112,.098);
  loft(color,[[-.114,.202,0,.042],[-.081,.213,0,.093,.104],[-.022,.212,0,.124,.126],
   [.06,.2,0,.136,.13],[.129,.192,0,.099,.105],[.17,.174,0,.057,.073]],22);
  loft(drake?'#d7ad3c':'#b77743',[[.133,.194,0,.055,.063],[.202,.16,0,.033,.071],[.291,.134,0,.019,.08],[.33,.129,0,.016,.061],[.347,.13,0,.008,.028]],16);
  for(const s of [-1,1]){
   if(!drake)loft('#503429',[[-.053,.191,s*.09,.009],[.035,.217,s*.131,.017],[.135,.232,s*.097,.006]],10);
   oval('#19191b',.099,.227,s*.121,.017,.017,.011);
   oval('#e2ded5',.105,.233,s*.13,.004,.004,.003);
   oval('#613e29',.237,.18,s*.04,.015,.004,.006,-.35);
  }
 });
 const p={},q={},pace=.43+rand()*.14;
 let last=0;
 return t=>{
  const stroke=t*3.61+phase+.23*sin(t*1.21);
  const feed=smooth((sin(.57*t+phase)-.74)*4);
  const d=pace*(t-.087*sin(stroke*2)+.37*cos(.57*t+phase));
  route.at(d,p);route.at(d+.22,q);
  const turn=p.cs*q.sn-p.sn*q.cs;
  mount.position.set(p.x,-.062+.008*sin(stroke*2)-.044*feed,p.z);
  mount.rotation.set(.035*sin(stroke)+turn*.18,Math.atan2(-p.sn,p.cs),.017*cos(2*stroke)-.46*feed,'YZX');
  head.rotation.y=-.52*turn+.25*Math.tanh(3*sin(.97*t+phase))*(1-feed);
  body.place(mount.position,mount.rotation.y);
  head.rotation.z=-1.04*feed+.038*cos(stroke*2-.64);
  if(d-last>.37){
   last=d;
   splash(mount.position.x-p.cs*.24,mount.position.z-p.sn*.24,.13);
  }
 };
}

// A short horizontal capsule for each individual, in metres. The route
// supplies the desired pose. Contacts displace that pose, and a damped
// spring brings the visitor back once the player has passed.
export function createMovingBodies(base){
 const bodies=[];
 let dirty=false;
 function add(id,r,half,bottom,top,mass,allowed){
  const b={id,r,half,bottom,top,mass,allowed,x:0,z:0,dx:0,dz:0,vx:0,vz:0,
   place(p,yaw){
    const x=p.x,z=p.z;
    if(allowed&&(b.dx||b.dz)&&!allowed(x+b.dx,z+b.dz)){
     b.dx=b.dz=b.vx=b.vz=0;
    }
    b.x=p.x+=b.dx;b.z=p.z+=b.dz;b.y=p.y;
    b.cs=cos(yaw);b.sn=-sin(yaw);
   }};
  bodies.push(b);return b;
 }
 function shift(b,x,z){
  if(b.allowed&&!b.allowed(b.x+x,b.z+z))return false;
  b.x+=x;b.z+=z;b.dx+=x;b.dz+=z;dirty=true;
  return true;
 }
 function step(dt){
  for(const b of bodies){
   if(!(b.dx||b.dz||b.vx||b.vz))continue;
   // Exact critically damped return, independent of the frame rate.
   const k=2.25,d=Math.exp(-k*dt),u=b.vx+k*b.dx,v=b.vz+k*b.dz;
   const x=(b.dx+u*dt)*d,z=(b.dz+v*dt)*d;
   b.vx=(b.vx-u*k*dt)*d;b.vz=(b.vz-v*k*dt)*d;
   if(!shift(b,x-b.dx,z-b.dz))b.vx=b.vz=0;
   if(Math.abs(x)+Math.abs(z)+Math.abs(b.vx)+Math.abs(b.vz)<.0001)b.dx=b.dz=b.vx=b.vz=0;
  }
 }
 function resolve(p,feet,height,dt,push){
  const y=feet-base();
  for(const b of bodies){
   if(!Number.isFinite(b.y)||b.y+b.top<=y||b.y+b.bottom>=y+height)continue;
   const dx=p.x-b.x,dz=p.z-b.z,r=b.r+.24;
   if(Math.abs(dx)>r+b.half||Math.abs(dz)>r+b.half)continue;
   const along=clamp(dx*b.cs+dz*b.sn,-b.half,b.half);
   const x=dx-along*b.cs,z=dz-along*b.sn,dist=Math.hypot(x,z);
   if(dist>=r)continue;
   const nx=dist>1e-6?x/dist:-b.sn,nz=dist>1e-6?z/dist:b.cs;
   const overlap=r-dist,share=75/(75+b.mass);
   const yieldBy=overlap*share;
   const moved=shift(b,-nx*yieldBy,-nz*yieldBy)?yieldBy:0;
   const lastX=p.x,lastZ=p.z;
   // All displacement still goes through Walk's static sweep, so a
   // passing animal cannot push the walker through a wall or a cliff.
   push(nx,nz,overlap-moved,moved?share:0);
   const unmet=overlap-moved-(p.x-lastX)*nx-(p.z-lastZ)*nz;
   if(unmet>.0001)shift(b,-nx*unmet,-nz*unmet);
   if(moved){
    const speed=Math.min(2.4,moved/Math.max(.002,dt));
    const kick=Math.max(0,speed*.74+nx*b.vx+nz*b.vz);
    b.vx-=nx*kick;b.vz-=nz*kick;
   }
  }
 }
 return {bodies,add,step,resolve,clear(){bodies.length=0;dirty=false;},
  changed(){const active=dirty;dirty=false;return active;}};
}
