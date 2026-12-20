// Leaves switch from the airborne simulation to a small, lit surface mesh
// at impact. Both renderer backends consume the same instance transforms.
export function createDrift(T,{depth,channel,bank,random=Math.random}){
 const group=new T.Group(),items=[];
 const leaf=new T.BufferGeometry();
 leaf.setAttribute('position',new T.Float32BufferAttribute([
  -1,0,0,-.42,.08,-.45,.26,.09,-.42,1,.16,0,.17,.07,.45,-.5,.1,.35,0,.02,0
 ],3));
 leaf.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6]);leaf.computeVertexNormals();
 function batch(geometry,capacity,name){
  const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial({side:T.DoubleSide}),capacity);
  mesh.name=name;mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.count=0;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.setColorAt(0,new T.Color());mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  group.add(mesh);return mesh;
 }
 const blades=batch(leaf,96,'Floating leaves');
 const sticks=batch(new T.CylinderGeometry(.042,.078,2,7).rotateZ(Math.PI/2),10,'Driftwood');
 const pose=new T.Object3D(),brown=new T.Color('#98714c');
 let next=0,lastScene;
 const wet=(x,z)=>depth(x,z)>.007;
 function drop(x,z,tint,size,twig=false){
  if(items.length>=96&&!twig)return;
  items.push({x,z,size,tint,twig,age:0,life:12+random()*15,angle:random()*6.28,phase:random()*6.28});
 }
 function advance(dt,time,level,sceneKey,stream,wind,active){
  group.visible=active;
  if(!active||sceneKey!==lastScene){
   items.length=0;next=0;lastScene=sceneKey;blades.count=sticks.count=0;
   if(!active)return;
  }
  group.position.y=level+.012;
  next-=dt;
  if(next<=0){
   next=2.6+random()*4.3;
   for(let j=0;j<12;j++){
    const z=stream?-8+random()*8:random()*21-10.5;
    const x=stream?channel(z)+(random()-.5)*bank(z):random()*21-10.5;
    if(depth(x,z)>.09){
     drop(x,z,brown,.087+random()*.105,true);break;
    }
   }
  }
  blades.count=sticks.count=0;
  for(let i=items.length-1;i>=0;i--){
   const it=items[i],{x,z,phase}=it;
   it.age+=dt;
   if(it.age>=it.life||Math.hypot(x,z)>26){items.splice(i,1);continue;}
   const eddy=Math.sin(time*.81+phase+z*.51),offset=stream?x-channel(z):0;
   const dz=dt*(stream?.53+.15*Math.cos(offset*1.35):.065+.038*Math.cos(time*.73+phase));
   const dx=stream?channel(z+dz)-channel(z)+dt*(.066*eddy-offset*.16):
    dt*(.042*eddy+.06+clampWind(wind)*.026);
   // Follow irregular banks. Stranded material settles and fades away.
   if(wet(x+dx,z+dz)){it.x+=dx;it.z+=dz;}
   else if(wet(x,z+dz))it.z+=dz;
   else if(wet(x+dx,z))it.x+=dx;
   else it.life=Math.min(it.life,it.age+1.1);
   it.angle+=dt*(.27*eddy+.12);
   pose.position.set(it.x,.004*Math.sin(2.5*time+phase),it.z);
   pose.rotation.set(.045*eddy,it.angle,.046*Math.cos(time+phase));
   const scale=it.size*Math.min(1,it.life-it.age,it.twig?it.age:1);
   pose.scale.setScalar(scale);pose.updateMatrix();
   const mesh=it.twig?sticks:blades;
   if(mesh.count>=mesh.instanceMatrix.count)continue;
   mesh.setMatrixAt(mesh.count,pose.matrix);mesh.setColorAt(mesh.count++,it.tint);
  }
  for(const mesh of [blades,sticks])if(mesh.count){
   mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
  }
 }
 return {group,drop,wet,advance};
}
const clampWind=v=>Math.max(-4,Math.min(4,v));

// Eight recent footfalls packed as world x, z, age and impulse. The shaders
// use each wave's slope to bend the reflection and catch light at its crest.
export function createWake(){
 const data=new Float32Array(8*4);
 let head=0;
 function splash(x,z,strength){
  data[head]=x;data[head+1]=z;data[head+2]=0;data[head+3]=strength;
  head=(head+4)%data.length;
 }
 function advance(dt,flow){
  let active=false;
  for(let i=0;i<data.length;i+=4){
   if(!data[i+3])continue;
   data[i+2]+=dt;
   if(data[i+2]>=2.25){data[i+3]=0;continue;}
   if(flow)data[i+1]+=dt*.38;
   active=true;
  }
  return active;
 }
 return {data,splash,advance,clear(){data.fill(0);head=0;}};
}
