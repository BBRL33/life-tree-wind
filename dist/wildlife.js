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
    if(mark)mark(c,x,yDir,alpha);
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
 // A cambered, closed wing section. Rim and underside share the same
 // leading and trailing edges as the upper surface.
 function foil(color,s,rows){
  const start=pos.length/3,n=14;
  c.set(color);
  rows.forEach(([span,back,front,y],j)=>{
   for(let i=0;i<n;i++){
    const a=i*tau/n,chord=front-back,arch=sin(a);
    vertex(back+(.5+.5*cos(a))*chord,y+chord*(.099*arch+.065*arch*arch),s*span,1+arch*.17);
    if(j){
     const lo=start+(j-1)*n,k=lo+i,l=lo+(i+1)%n;
     if(s>0)idx.push(k,l,k+n,l,l+n,k+n);
     else idx.push(k,k+n,l,l,k+n,l+n);
    }
   }
  });
 }
 draw({oval,loft,rod,block,foil});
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
  function point(t,p){
   const u=rx*cos(t),v=rz*sin(t);
   p.x=cx+a*u-b*v;p.z=cz+b*u+a*v;
   p.cs=dir*(-a*rx*sin(t)-b*rz*cos(t));p.sn=dir*(-b*rx*sin(t)+a*rz*cos(t));
   const k=Math.hypot(p.cs,p.sn);p.cs/=k;p.sn/=k;
   return p;
  }
  const p={};
  for(let i=0;i<N;i++){
   point(i*tau/N,p);
   if(!check(p,i))return null;
   const t=(i+.5)*tau/N;
   lengths.push(lengths[i]+Math.hypot(rx*sin(t),rz*cos(t))*tau/N);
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
    const m=new T.MeshStandardMaterial({vertexColors:true,roughness:type==='metal'?.51:.83,
     metalness:type==='metal'?.27:0,shadowSide:T.DoubleSide});
    if(type==='light'){m.emissive.set('#6de8ff');m.emissiveIntensity=1.65;}
    if(type==='coat'){
     // Short sloping guard hairs, sampled in each joint's rest space.
     const fur=seeded('fur'),data=new Uint8Array(128*128*4);
     for(let i=0;i<128*128;i++){
      const j=i*4,k=197+Math.floor(fur()*59);
      data[j]=data[j+1]=data[j+2]=k;data[j+3]=255;
     }
     for(let i=0;i<2750;i++){
      const x=128*fur()|0,y=128*fur()|0,k=fur()<.25?153:250;
      for(let j=0;j<5;j++){
       const u=4*(((y+j)&127)*128+((x+(j>>1))&127));
       data[u]=data[u+1]=data[u+2]=(data[u]*.24+k*.76)|0;
      }
     }
     m.map=new T.DataTexture(data,128,128);
     m.map.wrapS=m.map.wrapT=T.RepeatWrapping;m.map.generateMipmaps=true;
     m.map.minFilter=T.LinearMipmapLinearFilter;m.map.magFilter=T.LinearFilter;m.map.needsUpdate=true;
     m.color.setScalar(1.21);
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
   function part(name,parent,x,y,z,draw,type=machine?'metal':'coat'){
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
   const rig={mount,id,part,size,phase,side,rand,soil,route,splash,body};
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
 const pace=(robot?.47:id==='cat'?1.28:id==='fox'?1.17:.8)*(.9+.19*rand()),run=6.3+rand()*5,cycle=run+2.3+rand()*3;
 const start=rand()*.6*run;
 const pose=robot?rover(rig):quadruped(rig);
 const p={},ahead={};
 function floor(x,z){
  return (soil(p.x+size*(x*p.cs-z*p.sn),p.z+size*(x*p.sn+z*p.cs)).height-mount.position.y)/size;
 }
 return t=>{
  const clock=t+start,u=clock%cycle;
  const moving=clamp(Math.min(u,run-u),0,1);
  const distance=(Math.floor(clock/cycle)*(run-1)+(u<1?u*u*.5:u<run-1?u-.5:run-1-.5*Math.max(run-u,0)**2))*pace*size;
  route.at(distance,p);route.at(distance+.28*size,ahead);
  mount.position.set(p.x,soil(p.x,p.z).height,p.z);
  mount.rotation.y=Math.atan2(-p.sn,p.cs);
  rig.body.place(mount.position,mount.rotation.y);
  p.x=mount.position.x;p.z=mount.position.z;
  rig.body.y=mount.position.y=soil(p.x,p.z).height;
  const turn=Math.atan2(ahead.sn*p.cs-ahead.cs*p.sn,p.cs*ahead.cs+p.sn*ahead.sn);
  pose(t,distance/size,moving,floor,clamp(turn/.28,-1.25,1.25));
 };
}
function quadruped({id,mount,part,phase,route,size}){
 const camel=id==='camel',cat=id==='cat',fox=id==='fox',small=cat||fox;
 const deer=['stag','doe','reindeer'].includes(id),buck=id==='stag'||id==='reindeer';
 const mountain=['goat','ibex','bighorn'].includes(id);
 const coat={camel:'#c58849',stag:'#99542c',doe:'#bd7840',reindeer:'#84644d',
  goat:'#e5dac4',ibex:'#896448',bighorn:'#ac815b',fox:'#cc6025',cat:'#bf8150'}[id];
 const pale=camel?'#edc38b':'#f0dfbc',dark=camel?'#794530':cat?'#814126':'#422d25',black='#241c1b';
 const h=cat?.57:fox?.618:camel?.94:mountain?.79:.87,w=cat?.151:fox?.153:mountain?.22:.194;
 const hip=small?.342:.388,neckL=camel?.84:cat?.212:fox?.29:mountain?.356:.53;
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
   for(let i=0;i<=66;i++){
    const u=i/66,x=1.085*u-.545;
    const rounding=Math.sqrt(Math.max(.002,1-Math.pow(2*u-1,8)));
    const shoulder=Math.exp(-((u-.776)**2)*32),rump=Math.exp(-((u-.16)**2)*46);
    const waist=Math.exp(-((u-.37)**2)*52);
    const depth=(.168+.03*shoulder+.019*rump-.025*waist)*rounding;
    rings.push([x,.027*rump+.021*waist-.019*shoulder,0,depth,
     w*(1+.11*rump-.13*waist+.09*shoulder)*rounding,true]);
   }
   loft(coat,rings,32,pale,cat?(c,x,y)=>{
    const stripe=Math.cos(48*x+3.7*y+1.1*Math.sin(18*x));
    c.multiplyScalar(1-.44*smooth((stripe-.16)*1.6)*smooth((y+.27)*2.7)-.19*smooth((y-.78)*5));
   }:null);
  }else loft(coat,[[-.61,.004,0,.023],[-.56,.02,0,.122,.125],[-.465,.032,0,.197,.186],
   [-.34,.027,0,.213,w],[-.17,.014,0,.209,w*.95],[.061,-.01,0,.246,w*1.05],
   [.24,-.008,0,.255,w*1.09],[.398,.006,0,.229,w],[.498,.027,0,.181,w*.75],[.555,.055,0,.071]],22,pale);
  if(deer||mountain)oval(pale,-.55,.035,0,.066,.128,.125,-.24);
  if(camel){
   for(let i=0;i<19;i++){
    const u=i/18;
    oval('#966031',-.198+.211*u,.421+.053*sin(u*2.8),.022*sin(i*2.4),.023,.027,.035,.44-u);
   }
   for(const s of [-1,1])for(let i=0;i<8;i++){
    const x=-.34+i*.02;
    rod('#94562c',[x,.151,.204*s],[x-.036,.103,.21*s],.008,.002);
   }
  }

 });
 const tail=part('tail',body,-.534,.095,0,({loft,rod})=>{
  if(fox){
   loft(coat,[[0,0,0,.05],[-.21,-.07,0,.106],[-.49,-.184,0,.147],[-.78,-.198,0,.128],[-.88,-.18,0,.102]]);
   loft(pale,[[-.86,-.18,0,.104],[-1,-.138,0,.073],[-1.16,-.07,0,.005]]);
  }else if(cat)loft(coat,[[.054,-.033,0,.052],[0,0,0,.056],[-.093,.063,0,.055],[-.167,.147,0,.05],[-.221,.24,0,.047]],16);
  else if(camel){
   rod(coat,[0,0,0],[-.128,-.43,0],.037,.018);
   loft(dark,[[-.128,-.395,0,.016],[-.137,-.486,0,.034],[-.144,-.62,0,.005]]);
  }else loft(coat,[[0,0,0,.033],[-.108,-.05,0,.062],[-.165,-.19,0,.008]],12,pale);
 });
 if(fox)tail.position.set(-.465,.052,0);
 let tip;
 if(cat){
  tail.position.set(-.468,.068,0);
  const mid=part('tail bend',tail,-.217,.23,0,({loft})=>{
   loft(coat,[[.016,-.025,0,.047],[0,0,0,.048],[-.042,.098,0,.046],[-.076,.195,0,.044],[-.116,.292,0,.042]],16);
   for(const [x,y] of [[-.033,.072],[-.092,.231]])loft(dark,[[x+.008,y-.021,0,.047],[x-.008,y+.021,0,.047]],16);
  });
  tip=part('tail tip',mid,-.116,.286,0,({loft})=>{
   loft(coat,[[.01,-.024,0,.041],[0,0,0,.043],[-.04,.073,0,.04],[-.102,.12,0,.039],[-.166,.134,0,.038]],16);
   loft(dark,[[-.151,.131,0,.039],[-.2,.126,0,.037],[-.24,.104,0,.029],[-.252,.085,0,.009]],16);
  });
 }
 const neck=part('neck',body,small?.344:.354,.063,0,({loft,oval})=>{
  if(camel)loft(coat,[[-.066,0,0,.17],[.106,-.03,0,.154],[.23,-.082,0,.133],
    [.4,-.095,0,.105],[.57,-.062,0,.09],[.707,-.006,0,.083],[neckL,.025,0,.087]],18,pale);
  else if(small)loft(coat,[[-.064,0,0,.122],[.031,0,0,.147,.135],[neckL*.58,0,0,.126,.114],[neckL,0,0,.102]],22,pale);
  else loft(id==='reindeer'?pale:coat,[[-.088,0,0,.17],[.029,0,0,.189,.162],
   [.41*neckL,0,0,.15,.139],[.74*neckL,0,0,.103],[neckL,0,0,.079]],18,pale);
  if(fox||id==='reindeer')oval(pale,.18,-.072,0,.189,.119,.12);
 });
 const head=part('head',neck,neckL,camel?.025:0,0,({loft,oval,rod})=>{
  if(cat){
   // The eyes sit on the forward plane and the whisker pads are separate
   // from the bridge of the nose, unlike the longer canine muzzle.
   oval(coat,0,.035,0,.164,.152,.165);
   oval(pale,.102,-.057,0,.087,.064,.098);
   for(const s of [-1,1]){
    oval(coat,.034,-.006,.09*s,.106,.097,.086);
    oval(pale,.144,-.026,s*.051,.061,.05,.058);
    oval(dark,.133,.06,s*.083,.023,.043,.045,0,-s*.52);
    oval('#b3b85c',.146,.059,s*.088,.022,.034,.035,0,-s*.52);
    oval(black,.165,.058,s*.094,.009,.03,.011);
    oval('#fff9dd',.173,.073,s*.095,.006,.006,.006);
    rod(dark,[.118,.087,s*.077],[.052,.102,s*.133],.011,.004);
    rod(dark,[.116,.026,s*.114],[.013,.012,s*.169],.009,.001);
    rod(dark,[.017,.175,s*.043],[.129,.113,s*.029],.012,.003);
    for(let j=-1;j<=1;j++){
     const y=-.032+j*.016;
     loft('#f9e8c9',[[.186,y,.077*s,.0023],[.177,y+j*.006,.152*s,.0019],[.134,y-.01+j*.028,.253*s,.0007]],6);
    }
   }
   oval('#935449',.201,.004,0,.018,.017,.026);
   rod(dark,[.201,-.012,0],[.198,-.04,0],.003,.002);
   return;
  }
  const muzzle=fox?.271:camel?.304:.25;
  loft(coat,[[-.118,.012,0,.04],[-.066,.025,0,.115,.098],[.027,.016,0,.122,.101],
   [.093,-.007,0,.093,.082],[muzzle*.79,-.041,0,.065,.058],[muzzle,-.056,0,.044,.051]],18,pale);
  if(fox){
   oval(coat,-.015,.025,0,.134,.141,.142);
   for(const s of [-1,1]){
    loft(pale,[[-.131,-.054,.165*s,.005],[-.062,-.019,.101*s,.068],[.044,-.043,.078*s,.046],[.137,-.057,.051*s,.027]]);
    oval(black,.078,.033,.102*s,.027,.021,.016);
    oval('#d9a953',.093,.039,.111*s,.011,.012,.007);
   }
  }
  oval(camel?dark:black,muzzle,-.04,0,.025,.026,.052);
  for(const s of [-1,1]){
   if(fox)continue;
   oval(pale,.041,.012,s*.091,.054,.038,.014);
   oval(black,.05,.023,s*.099,.025,.023,.013);
   oval('#fff7e2',.059,.032,s*.11,.006,.006,.004);
   rod(dark,[muzzle-.071,-.085,s*.049],[muzzle,-.078,s*.046],.005,.003);
   rod(dark,[.022,.056,s*.086],[.089,.047,s*.082],.009,.002);
   if(camel)oval(dark,muzzle-.011,-.036,s*.045,.019,.008,.008,-.25);
   if(buck){
    const bone='#cbb388',span=id==='reindeer'?.38:.29;
    loft(bone,[[-.02,.095,.055*s,.026],[-.073,.21,.151*s,.022],[-.133,.35,span*s,.017],
     [-.07,.433,(span+.047)*s,.014],[.076,.50,(span+.017)*s,.003]],9);
    rod(bone,[-.073,.21,.15*s],[.09,.33,.19*s],.018,.002);
    rod(bone,[-.134,.35,span*s],[-.18,.54,(span+.046)*s],.016,.002);
    rod(bone,[-.063,.436,(span+.046)*s],[-.02,.604,(span+.036)*s],.012,.001);
   }
   if(mountain){
    const len=id==='ibex'?.49:.25;
    if(id==='bighorn')loft('#c9ad81',[[.01,.09,.066*s,.066],[-.085,.183,.122*s,.057],
     [-.21,.122,.171*s,.05],[-.207,-.028,.19*s,.04],[-.116,-.088,.206*s,.027],[-.05,-.045,.21*s,.006]]);
    else loft(dark,[[.01,.102,.051*s,.043],[-.06,.221,.09*s,.032],[-len*.58,len*.71+.105,.15*s,.024],[-len,len*.75+.09,.16*s,.003]]);
   }
  }
  if(mountain)loft(pale,[[.14,-.082,0,.045],[.12,-.147,0,.03],[.067,-.217,0,.001]]);
 });
 const ears=[-1,1].map(s=>part('ear'+s,head,-.066,.082,s*.063,({loft,oval})=>{
  if(small){
   const h=cat?.174:.213;
   loft(fox?dark:coat,[[0,0,0,.063,.056],[-.008,.052,.013*s,.062,.064],[-.029,h*.68,.043*s,.039,.041],[-.052,h,.063*s,.006]],18);
   loft(cat?'#d99883':'#66342b',[[.053,.041,.016*s,.014,.044],[.028,h*.56,.035*s,.014,.034],[-.031,h*.925,.057*s,.002]],12);
   return;
  }
  const length=camel?.075:deer?.174:.126;
  loft(coat,[[0,0,0,.024],[-.036,length*.52,.04*s,.051,.036],[-.077,length,s*(small?.044:.097),.002]]);
  oval(dark,-.006,.45*length,.044*s,.01,length*.3,.02,.51);
 }));
 if(small)ears.forEach((ear,i)=>ear.position.set(-.037,.108,i?.088:-.088));
 const legs=[];
 for(const f of [-1,1])for(const s of [-1,1]){
  const x=f*hip,z=s*w*.62,front=f>0;
  const r=small?front?.084:.121:front?.112:.139;
  const upper=part('upper'+f,mount,x,h,z,({loft})=>{
   loft(coat,[[0,.082,0,r*.62],[0,0,0,r,r*.77],[0,-.096,0,r*1.02,r*.78],
    [0,-.237,0,r*.77,r*.55],[0,-.309,0,r*.48],[0,-.332,0,r*.18]],18);
  });
  const shin=part('shin'+f,mount,x,0,z,({loft})=>{
   const k=small?.045:front?.046:.059;
   loft(coat,[[0,.032,0,k*.46],[0,0,0,k],[0,-.082,0,k*1.09],[0,-.25,0,k*.61],[0,-.3,0,k*.74],[0,-.321,0,k*.44]],14);
  });
  const ankle=part('ankle',mount,x,0,z,({loft})=>{
   const r=small?.036:.031;
   loft(fox?black:coat,[[0,.018,0,r*.73],[0,0,0,r*1.11],[0,-.098,0,r*.86],[0,-.19,0,r],[0,-.21,0,r*.75]],14);
  });
  const foot=part(small?'paw':'hoof',mount,x,0,z,({oval})=>{
   if(small){
    oval(fox?black:pale,.014,.039,0,.063,.04,.046,-.13);
    for(let i=-1;i<=1;i++)oval(fox?black:pale,.058-.008*i*i,.026,.023*i,.033,.025,.02);
   }else{
    const pad=camel?.082:.059;
    for(const side of [-1,1])oval(camel?dark:black,.012,.038,.021*side,pad,.038,camel?.032:.022,.05,side*.065);
    oval(dark,-.013,.062,0,.034,.032,.033);
   }
  });
  legs.push({upper,shin,ankle,foot,x,z,f,offset:(s>0?.5:0)+(front?(camel?.91:.76):0)});
 }
 const length=cat?.98:fox?1.08:mountain?1.1:1.23;
 const down=mount.position.clone().set(0,-1,0),axis=down.clone(),base={},plant={};
 function segment(joint,len,x,y,z,u,v,w){
  axis.set(u-x,v-y,w-z);
  joint.position.set(x,y,z);joint.scale.y=axis.length()/len;
  joint.quaternion.setFromUnitVectors(down,axis.normalize());
 }
 return (t,d,moving,soil,turn)=>{
  const stride=d/length,beat=tau*stride,breath=sin(2.27*t+phase);
  const pitch=Math.atan2(soil(hip,0)-soil(-hip,0),2*hip);
  body.position.y=h+.52*(soil(hip,0)+soil(-hip,0))+.006*breath+.018*sin(2*beat)*moving;
  body.rotation.set(.025*sin(beat)*moving,-.035*sin(beat)*moving,pitch);
  const graze=(1-moving)*smooth(.62+.62*sin(.91*t+phase));
  const angle=(cat?.68:fox?.49:camel?.68:1.08)-(small?.67:camel?1.42:2.12)*graze;
  neck.rotation.z=angle+.05*sin(beat*2)*moving+.04*breath;
  head.rotation.z=-angle-(small?.1:.34)-.69*graze+.065*sin(t*1.71+phase);
  head.rotation.y=-turn*.32+.14*sin(t*.77+phase)+.38*(1-moving)*sin(t*1.58+phase);
  tail.rotation.y=(small?.34:.18)*sin(beat+phase)+.17*sin(2.4*t+phase);
  tail.rotation.z=.13*sin(t*2.6+phase);
  if(cat){
   tail.rotation.z=.29+.17*sin(1.88*t+phase)+.35*(1-moving);
   tip.parent.rotation.set(.22*sin(t*1.9+phase),.31*sin(beat-.65),.23*sin(1.69*t+phase-.6));
   tip.rotation.set(.29*sin(2*t+phase-.7),.46*sin(2.6*t+phase),.45*sin(1.85*t+phase-1.2));
  }
  ears.forEach((e,i)=>{e.rotation.x=.42*sin(2.2*t+phase+i)*Math.max(0,cos(.94*t+phase+3*i))**8;});
  route.at(d*size,base);
  for(const {upper,shin,ankle,foot,x,z,f,offset} of legs){
   // Solve the stance in path coordinates. While the paw carries weight,
   // d and the phase offset cancel and its world contact stays planted.
   const u=mod(stride+offset,1),swing=clamp((u-.64)/.36,0,1);
   const step=(.32-u+smooth(swing))*length*moving,lift=sin(Math.PI*swing)**2*moving;
   route.at((d+step)*size,plant);
   const a=(plant.x-base.x)/size+x*plant.cs-z*plant.sn;
   const b=(plant.z-base.z)/size+x*plant.sn+z*plant.cs;
   const fx=a*base.cs+b*base.sn,fz=b*base.cs-a*base.sn;
   const fy=soil(fx,fz)+(small?.073:.105)*lift;
   const top=body.position.y+x*sin(pitch),sx=x+.17*step;
   // Elbows point back, stifles forward. The hock folds back during
   // recovery. Keep the wrist above the pad through a weight transfer.
   const dx=fx-sx,dy=top-fy-.044,front=f>0;
   const kx=sx+dx*.36+(front?-.056:.098)*(1+.62*lift);
   const ky=top-dy*.39,kz=z+(fz-z)*.42;
   const hx=fx-.29*dx+(front?-.019:-.113)*(1+.55*lift);
   const hy=fy+.044+dy*(front?.249:.303),hz=fz-.21*(fz-z);
   segment(upper,.31,sx,top,z,kx,ky,kz);
   segment(shin,.30,kx,ky,kz,hx,hy,hz);
   segment(ankle,.20,hx,hy,hz,fx,fy+.044,fz);
   foot.position.set(fx,fy,fz);foot.rotation.set(0,Math.atan2(plant.cs*base.sn-plant.sn*base.cs,plant.cs*base.cs+plant.sn*base.sn),-.32*sin(tau*swing)*moving,'YXZ');
  }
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
 const tail=split||id==='parrot'?.355:ray?.52:bat?.143:.231;
 const hooked=['hawk','kite','eagle','owl','parrot'].includes(id);
 const beak=id==='raven'?'#171922':sea||hooked||heron?'#e8a53c':'#35291e';
 part('body',mount,0,0,0,({loft,oval,rod})=>{
  loft(back,[[-.15,0,0,.011],[-.087,-.004,0,.036,.032],[0,0,0,.056,ray?.116:.048],
   [.078,.003,0,.047,ray?.098:.041],[.125,.01,0,.018,ray?.059:.018]],16,belly);
  if(ray){
   rod(tip,[-.105,0,0],[-tail,.05,0],.016,.002);
   for(const s of [-1,1])rod(wing,[.095,.008,s*.059],[.188,.037,s*.102],.018,.004);
   return;
  }
  if(!bat)for(let j=-3;j<=3;j++){
   const end=split?tail-.111+.037*Math.abs(j):tail-.011*Math.abs(j);
   oval(j%2?tip:back,-.5*(end+.06),.002,j*.013,(end-.06)*.53,.004,.018,0,j*.09);
  }
  if(heron){
   loft(belly,[[.075,0,0,.039],[.132,.012,0,.022],[.091,.064,0,.018],[.114,.086,0,.02],[.17,.072,0,.021]]);
   for(const s of [-1,1])rod(tip,[-.032,-.032,.009*s],[-.385,-.013,.02*s],.005,.003);
  }
  const x=heron?.177:bat?.091:.12,y=heron?.076:.032;
  const round=id==='owl',r=round?.058:heron?.027:.039;
  oval(id==='eagle'||heron?'#f6eee0':id==='pigeon'?'#27534e':back,x,y,0,r*1.17,r,r);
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
   if(bat)rod(tip,[x,.045,s*.022],[x-.02,.107,s*.049],.021,.002);
   oval(round?'#feba37':'#100f16',x+(round?.064:.014),y+.009,s*r*(round?.43:.92),r*.197,r*.205,r*.152);
  }
 });
 if(ray)part('spots',mount,0,0,0,({oval})=>{
  for(const s of [-1,1])for(let j=0;j<6;j++)oval('#74ffff',.102-j*.028,.035,.077*s,.008,.006,.009);
 },'light');
 const wings=[];
 for(const s of [-1,1]){
  const arm=part('wing'+s,mount,.011,.012,.026*s,({foil,oval,rod})=>{
   const w=ray?.203:broad?.125:.084;
   foil(wing,s,[[0,-w,.052,0],[.067,-w*1.2,.064,.009],[.156,-w,.086,.018],[.223,-w*.76,.059,.001]]);
   if(!ray&&!bat)for(let i=0;i<8;i++){
    oval(i%2?wing:back,-w*.52,.004,.024*s*(i+1),w*.69,.006,.021,0,.11*s);
   }
   if(bat)rod(tip,[0,0,0],[.066,.016,.158*s],.011,.006);
  });
  const hand=part('tip'+s,arm,0,0,.201*s,({foil,oval,rod})=>{
   if(bat||ray){
    const w=ray?.166:.082;
     const edge=ray?[[.048,-.155,.049,0],[.103,-.143,.024,-.005],[.171,-.131,-.015,-.012]]:
      [[.042,-.048,.048,0],[.076,-.084,.029,0],[.115,-.05,.01,-.003],
       [.151,-.088,-.018,-.008],[.189,-.072,-.047,-.014]];
     foil(wing,s,[[-.026,-w*.84,.054,0],[0,-w,.063,0],...edge,[.24,-.127,-.12,-.024]]);
     if(bat)for(const [z,x,y] of [[0,-w,0],[.076,-.084,0],[.151,-.088,-.008],[.24,-.123,-.024]])
      rod(tip,[.056,.003,.007*s],[x,y,z*s],.005,.001);
   }else{
    const end=broad?-.031:-.108;
    foil(wing,s,[[-.022,broad?-.091:-.069,.052,0],[0,broad?-.106:-.076,.061,0],[.08,-.087,.037,0],
     [.166,end-.021,end+.057,-.003],[.222,end-.008,end+.004,.005]]);
    // Individually splayed flight feathers along each wrist.
    for(let j=0;j<7;j++){
     const r=j/6,lead=.032-.116*r,angle=(broad?.186:.57)+r*.51;
     oval(j===1&&sea?'#f5f5ef':tip,lead-.053,-.004,s*(.161-.087*r),
      .019,.004,.116-r*.026,0,-angle*s);
    }
   }
  });
  wings.push({s,arm,hand});
 }
 return (t,rate)=>{
  const beat=t*tau*rate+phase,flap=bat||ray?1:smooth(.64+1.18*sin(t*1.84+phase));
  for(const {s,arm,hand} of wings){
   const recovery=Math.max(0,cos(beat))*flap;
   arm.rotation.x=-s*(.11+flap*(ray?.34:heron?.58:bat?.93:.71)*sin(beat));
   hand.rotation.x=-s*(.037+(ray?.29:.39)*flap*sin(beat-1.22)-.18*recovery);
   // Fold the primaries back on recovery, extend them on the power stroke.
   hand.rotation.y=-s*(ray?.05:bat?.41:broad?.18:.29)*recovery;
  }
 };
}
function insect({id,mount,part,phase}){
 const moth=id==='moth',edge='#271e22',color=moth?'#ede1bf':'#ff9228';
 part('body',mount,0,0,0,({oval,rod})=>{
  oval(edge,0,0,0,.29,.038,.046);
  for(const s of [-1,1])rod(edge,[.2,0,0],[.44,.066,s*.13],.009,.003);
 });
 const wings=[-1,1].map(s=>part('wing'+s,mount,0,0,0,({oval})=>{
  for(const [x,z,l,w] of [[.129,.253,.206,.283],[-.156,.207,.16,.205]]){
   oval(edge,x,0,z*s,l,.013,w,0,x*3*s);
   oval(color,x,.001,z*s*.92,l*.88,.016,w*.86,0,x*3*s);
   oval(edge,x,.003,z*s,.04,.018,.047);
   for(let j=-1;j<=1;j++)oval('#f6e7c7',x+j*.056,.003,(z+w*.67)*s,.018,.013,.018);
  }
 }));
 return (t,rate)=>wings.forEach((o,i)=>{o.rotation.x=(i?1:-1)*(.31+1.04*sin(t*rate*tau+phase));});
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
  const distance=pace*(t+.33*sin(.97*t+phase));
  path.at(distance,p);path.at(distance+.35,q);
  const turn=p.cs*q.sn-p.sn*q.cs;
  const rise=.84*t+phase,flutter=t*(bug?4.74:1.68)-phase;
  mount.position.set(p.x,y+sway*(.72*sin(rise)+.28*sin(flutter)),p.z);
  mount.rotation.set(clamp(turn*(drone?.4:1.46),-.54,.54),
   Math.atan2(-p.sn,p.cs),drone?-.074+.07*sin(rise):
    clamp(Math.atan2(sway*(.605*cos(rise)+(bug?1.327:.47)*cos(flutter)),pace*(1+.3201*cos(.97*t+phase))),-.36,.36),'YZX');
  rig.body.place(mount.position,mount.rotation.y);
  pose(t,rate);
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
   for(let j=0;j<6;j++)oval(drake?'#776e68':'#584031',-.29+j*.058,.229,.262*s,.069,.046,.014,-.38);
  }
 });
 const head=part('head',mount,.214,.267,0,({loft,oval,rod})=>{
  const color=drake?'#125443':'#886545';
  rod(drake?'#fff5d4':'#ac8768',[0,.037,0],[.02,.131,0],.12,.103);
  oval(color,.046,.217,0,.158,.162,.144);
  loft('#df9f31',[[.136,.19,0,.053,.08],[.259,.158,0,.025,.076],[.338,.143,0,.012,.05]]);
  for(const s of [-1,1])oval('#211e19',.109,.246,s*.133,.021,.021,.017);
 });
 const p={},pace=.43+rand()*.14;
 let last=0;
 return t=>{
  route.at(t*pace,p);
  mount.position.set(p.x,-.062+.013*sin(3*t+phase),p.z);
  mount.rotation.set(.044*sin(3.02*t),Math.atan2(-p.sn,p.cs),.05*sin(3.38*t+phase),'YZX');
  head.rotation.y=.38*sin(2.1*t+phase);
  body.place(mount.position,mount.rotation.y);
  p.x=mount.position.x;p.z=mount.position.z;
  head.rotation.z=-1.21*smooth((sin(.61*t+phase)-.75)*4);
  if(t-last>.88){last=t;splash(p.x-p.cs*.18,p.z-p.sn*.18,.13);}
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
