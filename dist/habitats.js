import {motorPool} from './vehicles.js?v=113';

// Local scenery shares the root's ground transform. Keep material and
// geometry ownership here so switching scenes also releases GPU resources.
export function createHabitats(T,land,{seeded,fadeObstruction,clearFade,compact,nature,contacts,pondDepth=0,woods=false,shelf=null}){
 const root=new T.Group(),obstacles=[],animate=[];
 const spareGeometry=new Set();
 const eye=new T.Vector3(),ray=new T.Ray(),hit=new T.Vector3();
 const targets=[new T.Vector3(0,.4,0),new T.Vector3(0,6,0),new T.Vector3(2,3,1),new T.Vector3(-2,3,-1)];
 let hasWalls=false,firstView=true;
 land.add(root);
 const tau=2*Math.PI;
 function clear(){
  for(const g of obstacles)clearFade(g);
  obstacles.length=animate.length=0;
  const resources=new Set(spareGeometry);
  spareGeometry.clear();
  root.traverse(o=>{
   if(o.isInstancedMesh)o.dispose();
   if(o.geometry)resources.add(o.geometry);
   if(o.material)resources.add(o.material);
   if(o.customDepthMaterial)resources.add(o.customDepthMaterial);
   if(o.material?.map?.userData.habitat)resources.add(o.material.map);
  });
  for(const r of resources)r.dispose();
  root.clear();
 }
 function add(object,x=0,y=0,z=0,parent=root){
  object.position.set(x,y,z);parent.add(object);return object;
 }
 function group(x,z,width,height,wall=false){
  const g=add(new T.Group(),x,0,z);
  g.userData={width,height,wall};obstacles.push(g);return g;
 }
 function solid(color,extra={}){return new T.MeshStandardMaterial({color,roughness:.86,...extra});}
 // Batch the skyline, the lights in its windows, and fields of small crystals.
 function batch(geometry,material,rows,parent=root){
  const mesh=new T.InstancedMesh(geometry,material,rows.length),m=new T.Object3D();
  rows.forEach(([x,y,z,w,h,d,color,rz=0,ry=0,rx=0],i)=>{
   m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(rx,ry,rz);m.updateMatrix();
   mesh.setMatrixAt(i,m.matrix);mesh.setColorAt(i,new T.Color(color));
  });
  mesh.castShadow=!!material.isMeshStandardMaterial&&!material.transparent;mesh.receiveShadow=true;parent.add(mesh);return mesh;
 }
 // Local, repeatable swatches work in the offline renderer as well.
 function swatch(w,h,pixel){
  const data=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(x+y*w)*4;
   data.set(pixel(x,y),i);data[i+3]=255;
  }
  const map=new T.DataTexture(data,w,h);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.userData.habitat=true;map.generateMipmaps=true;map.needsUpdate=true;
  return map;
 }
 function glasshouse(){
  // Give each wall and roof pitch its own sightline. Metal ribs and glass
  // on a given side leave the view together, with the far side still lit.
  const frame=solid('#ffffff',{metalness:.62,roughness:.37}),iron='#3d6762';
  const pane=new T.MeshPhysicalMaterial({color:'#abdcd5',transparent:true,opacity:.16,roughness:.19,side:T.DoubleSide,depthWrite:false});
  const box=new T.BoxGeometry();
  for(const sign of [-1,1]){
   const side=group(sign*8,0,1,8,true),end=group(0,sign*11,1,10,true);
   const pitch=group(sign*4,0,1,13,true),ribs=[],bars=[],rafters=[];
   const glass=(g,w,h,z,dy,roll=0)=>{
    const p=add(new T.Mesh(box,pane),0,dy,0,g);p.scale.set(w,h,z);p.rotation.z=roll;
   };
   const entrance=woods&&sign===1;
   glass(side,.04,8,22,4);
   if(entrance){
    for(const s of [-1,1]){
     const panel=add(new T.Mesh(box,pane),s*4.98,4,0,end);
     panel.scale.set(6.04,8,.04);
    }
    glass(end,4,4,.04,6);
   }else glass(end,16,8,.04,4);
   glass(pitch,Math.sqrt(80),.04,22,10,-sign*Math.atan(.5));
   for(let i=-11;i<=11;i+=2){
    ribs.push([0,4,i,.12,8,.12,iron]);
    rafters.push([0,10,i,9,.13,.1,iron,-sign*Math.atan(.5)]);
   }
   for(let i=-8;i<=8;i+=2){
    const h=12-.5*Math.abs(i);
    if(entrance&&!i){bars.push([0,8,0,.12,8,.12,iron]);continue;}
    bars.push([i,h/2,0,.12,h,.12,iron]);
   }
   for(const y of [.5,3.9,8]){
    ribs.push([0,y,0,.12,.13,22,iron]);
    if(entrance&&y<3)for(const s of [-1,1])bars.push([s*5,y,0,6,.13,.12,iron]);
    else bars.push([0,y,0,16,.13,.12,iron]);
   }
   for(const u of [-1,0,1])rafters.push([u*3.94,10-sign*u*1.97,0,.1,.1,22,iron]);
   batch(box,frame,ribs,side);batch(box,frame,bars,end);batch(box,frame,rafters,pitch);
  }
 }
 // Parametric fish in local coordinates. The lateral line runs along +X.
 // Skin UVs are symmetric across the spine. Reserve one white swatch for
 // the fin rays, irises and lips that share the same draw as the flank.
 function reefFish(kind,clock){
  const tang=kind===0,banner=kind===1;
  const map=swatch(512,256,(x,y)=>{
   if(y>239)return [255,255,255];
   const u=x/512,v=(y-120)/116;
   let shade;
   if(tang){
    const mask=.42*Math.sin(Math.PI*u)+.25;
    const band=Math.abs(v+.33-.43*u);
    shade=(v>mask||band<.105&&u<.78||((u-.48)**2*16+(v-.14)**2*5<1&&v<.16))?[14,29,66]:
     u<.182-.085*Math.abs(v)?[242,189,29]:[39,114,209];
   }else if(banner){
    const stripe=u+.068*Math.sin(3*v+.2);
    shade=(Math.abs(stripe-.79)<.059||Math.abs(stripe-.42)<.094||u<.29)?[31,38,48]:
     v>.53||u<.16?[249,183,34]:[237,232,196];
   }else{
    const bar=Math.min(Math.abs(u-.198+.023*v),Math.abs(u-.49+.081*Math.cos(3.2*v)),Math.abs(u-.775-.044*v));
    shade=bar<.052?[252,243,215]:bar<.076?[54,34,28]:[244,99,24];
   }
   // Offset rows of crescent scales with a paler belly and a dark dorsal edge.
   const sy=y/9,sx=x/11+Math.floor(sy)*.5,arc=(sx%1)+.39*Math.cos(tau*sy);
   const glint=(arc-Math.floor(arc))**5*(u>.76?5:33);
   return shade.map((c,i)=>Math.min(255,Math.max(0,c*(.95-.17*v)+glint+(i+1)*8*Math.max(0,-v))));
  });
  const xyz=[],uv=[],rgb=[],indices=[],color=new T.Color(),white='#ffffff';
  function vertex(x,y,z,c=white,u=.5,v=.978){
   xyz.push(x,y,z);uv.push(u,v);color.set(c);rgb.push(color.r,color.g,color.b);
  }
  function grid(rows,cols,point){
   const start=xyz.length/3;
   for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    point(i/rows,j/cols);
    if(!i||!j)continue;
    const a=start+i*(cols+1)+j,b=a-cols-1;
    indices.push(b-1,b,a,a,a-1,b-1);
   }
  }
  const height=banner?.378:tang?.298:.241;
  // A muscular shoulder tapers behind the gill cover and into a narrow
  // caudal peduncle. Keep the mouth and the forehead distinct in profile.
  function section(u){
   const contour=Math.pow(Math.max(0,Math.sin(Math.PI*u**1.38)),.72);
   const neck=.201*Math.max(0,1-u*4);
   const head=1-.23*Math.max(0,(u-.85)/.15);
   const cover=1+.043*Math.exp(-((u-.693)**2)*1500)-.063*Math.exp(-((u-.673)**2)*5300);
   return [u-.5,.023*Math.sin(Math.PI*u)-.025*u,(height*contour+neck*.29)*head+.012,
    ((banner?.112:.143)*contour+neck*.139)*cover+.014];
  }
  grid(48,32,(u,v)=>{
   const [x,y,h,w]=section(u),a=tau*v,b=Math.cos(a);
   vertex(x,y+b*h,w*Math.sin(a),white,u*.997+.001,(120+116*b)/256);
  });
  // Raised sockets, iris rings, pupils and small corneal glints.
  function oval(x,y,z,w,h,d,c){
   grid(10,16,(u,v)=>{
    const s=Math.sin(Math.PI*u);
    vertex(x-w*Math.cos(Math.PI*u),y+h*s*Math.cos(tau*v),z+d*s*Math.sin(tau*v),c);
   });
  }
  const gold='#f5bf46',ink='#162236',edge=tang?'#15234c':banner?'#eac661':'#252125';
  for(const side of [-1,1]){
   const [x,y,h,w]=section(.85),z=side*w*.91;
   oval(x,y+h*.34,z,.056,.056,.021,ink);
   oval(x,y+h*.34,z+side*.014,.047,.046,.018,gold);
   oval(x+.006,y+h*.34,z+side*.027,.033,.034,.014,'#071323');
   oval(x+.014,y+h*.34+.014,z+side*.039,.009,.009,.006,white);
   grid(22,3,(u,v)=>{
    const a=(u-.5)*2.09,b=.684+.055*Math.sin(a)**2+.009*v;
    const [x,y,h,w]=section(b);
    vertex(x,y+h*Math.sin(a),side*(.004+w*Math.cos(a)),v<.51?ink:gold);
   });
   // The pectoral fin angles out from just behind the operculum.
   grid(18,6,(u,v)=>{
    const r=(.18+.074*Math.sin(Math.PI*u))*v;
    vertex(.149-r,-.026+(u-.5)*(.041+.156*v)-.064*v,side*(section(.649)[3]+.102*v-.041*v*v),
     v>.9?edge:u*18%2<1?'#e89839':'#ffce68');
   });
  }
  oval(.478,-.025,0,.033,.015,.044,ink);
  oval(.476,-.043,0,.029,.011,.04,tang?'#679bcc':'#d98547');
  // Curved dorsal and anal fins, with a long streamer on the bannerfish.
  for(const side of [-1,1])grid(52,7,(u,v)=>{
   const [x,y,h]=section(.058+.727*u),arc=Math.sin(Math.PI*u);
   const sail=banner&&side>0?.36*Math.pow(arc,4):0;
   const extension=arc*(side>0?.112:.074)+sail;
   const ray=.011*Math.sin(tau*13*u);
   vertex(x-v*(.147+.54*sail),y+side*(h*.893+v*(extension+.033+ray)),v*(.01*Math.cos(u*35)+.016),
    v>.91?edge:tang?(ray>0?'#2959c1':'#547bdf'):ray>0?gold:'#df8630');
  });
  grid(32,8,(u,v)=>{
   const s=2*u-1,spread=tang?.218:.177;
   const fork=tang?.161+.173*s*s:banner?.205+.048*s*s:.258-.065*s*s;
   vertex(-.472-v*fork,s*(.052+spread*v)+.026*Math.sin(v*Math.PI)*s,.012*Math.sin(u*50)*v,
    v>.895?edge:v>.76&&!tang?'#ffefd0':u*16%1<.45?gold:'#e79629');
  });
  const geo=new T.BufferGeometry();
  for(const [key,array,size] of [['position',xyz,3],['uv',uv,2],['color',rgb,3]])geo.setAttribute(key,new T.Float32BufferAttribute(array,size));
  geo.setIndex(indices);geo.computeVertexNormals();
  const skin=solid('#ffffff',{map,vertexColors:true,side:T.DoubleSide,roughness:.34,metalness:.13});
  skin.userData.fish=true;
  // Keep eyes and snout stable. The tail wave grows towards the caudal
  // fin. Apply its derivative to the normal so highlights follow the bend.
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
  skin.onBeforeCompile=depth.onBeforeCompile=shader=>{
   shader.uniforms.uSwim=clock;
   const wave=`
    float id=length(instanceMatrix[0].xyz)*51.;
    float pulse=sin(1.7*uSwim+id);
    float phase=uSwim*(6.8+.93*sin(id))+id+.55*pulse+position.x*4.7;
    float flex=max(0.,.23-position.x);
    float gain=.135+.029*pulse;
   `;
   shader.vertexShader='uniform float uSwim;\n'+shader.vertexShader
    .replace('void main() {','void main() {'+wave)
    .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
     objectNormal.x-=objectNormal.z*gain*flex*(4.7*flex*cos(phase)-2.*sin(phase));`)
    .replace('#include <begin_vertex>',`#include <begin_vertex>
     transformed.z+=gain*flex*flex*sin(phase);`);
  };
  return {geo,skin,depth,name:['Blue tang','Bannerfish','Anemonefish'][kind]};
 }
 // Underwater distances are measured from the same shelf as the roots.
 // One mesh contains all the blades in a tuft. Each tuft sways about its foot.
 function reefLife(rand,soil,clearance,variant){
  const kelp=[],rock=[],wreck=[],coral=[];
  const pos=[],colors=[],idx=[];
  for(let j=0;j<9;j++){
   const a=j*2.4,length=.44+.56*rand(),base=pos.length/3;
   for(let k=0;k<=16;k++){
    const v=k/16,h=length*v,bend=.14*v+.068*Math.sin(9*v+a)*v;
    const width=.004+.044*Math.sin(v*Math.PI)**.48,angle=a+v*2.77;
    for(const side of [-1,0,1]){
     pos.push(bend*Math.sin(a)+width*side*Math.cos(angle),h,bend*Math.cos(a)-width*side*Math.sin(angle)+(side?0:.012));
     colors.push(.36+.55*h,.32+.68*h,.52+.44*h);
     if(k&&side<1){
      const i=base+3*k+side+1;idx.push(i-3,i,i+1,i-3,i+1,i-2);
     }
    }
   }
  }
  const tuft=new T.BufferGeometry();
  tuft.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  tuft.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  tuft.setIndex(idx);tuft.computeVertexNormals();
  const material=solid('#ffffff',{vertexColors:true,side:T.DoubleSide,roughness:.62});
  const limit=compact?102:190;
  for(let i=0;i<limit;i++){
   const a=i*2.4,r=pondDepth?1.6+rand()*3.3:4+rand()**1.43*70,x=Math.sin(a)*r,z=Math.cos(a)*r;
   if(!clearance(x,z))continue;
   const floor=soil(x,z).height,h=pondDepth?.54+rand()*1.08:1.62+rand()*Math.min(r*.63,6),w=.41+rand()*.064*r;
   kelp.push([x,floor-.17,z,h*.84,h,h*.84,i%2?'#389786':'#88ad55',0,a]);
   if(!pondDepth||clearance(x+.45,z))rock.push([x+.45,soil(x+.45,z).height-.35*w,z,w,.54*w,w*.84,i%2?'#42686a':'#69676b',.19,a]);
   if(r>15){
    for(let j=0;j<6;j++){
     const u=x+rand()*w,v=z+rand()*w;
     coral.push([u,soil(u,v).height-.16,v,.51,.57+rand()*1.16,.6,j%2?'#ba776a':'#d1a572',.39*rand(),rand()*tau]);
    }
   }
   for(let j=0;j<3;j++){
    const u=x+rand()*3-1.5,v=z+rand()*2-1,b=.09+rand()*.26;
    if(pondDepth&&!clearance(u,v))continue;
    rock.push([u,soil(u,v).height,v,b,.66*b,1.52*b,j%2?'#c7c1a8':'#81866f',rand(),rand()*tau]);
   }
   if(i%4===0)wreck.push([x,floor+.01,z,.31,.21,pondDepth?.41+rand()*.72:1.5+rand()*2.9,'#715a43',.24,a,.18]);
  }
  for(const {x,z,size:r} of shelf||[]){
   const angle=rand()*tau;
   for(let j=0;j<5;j++){
    const a=j*2.4+angle,d=.32+r*rand()*.65,u=x+d*Math.sin(a),v=z+d*Math.cos(a);
    const y=soil(u,v).height,b=r*(.13+rand()*.37);
    rock.push([u,y-.11*b,v,b,b*.82,b*1.22,j%2?'#45676b':'#567367',.21,a]);
    if(j<3){
     const h=r*(.63+1.29*rand());
     kelp.push([u,y-.08,v,h*.68,h,h*.68,j%2?'#80b475':'#309881',0,a]);
    }
   }
  }
  const stone=solid('#ffffff');stone.userData.mineral=true;
  if(rock.length)batch(nature.rock(12,4),stone,rock).name='Reef scree';
  if(wreck.length)batch(nature.masonry(),solid('#ffffff'),wreck).name='Sunken timbers';
  if(kelp.length){
   const fronds=batch(tuft,material,kelp);
   fronds.name='Kelp beds';fronds.castShadow=false;
   // A swell travels across the shelf. Lean each tuft in world space
   // about its own root while the blades flex in their local frames.
   const transforms=fronds.instanceMatrix.setUsage(T.DynamicDrawUsage);
   animate.push(t=>{
    for(let i=0;i<kelp.length;i++){
     const [x,,z,,h]=kelp[i],phase=.37*x-.22*z;
     const push=.063*Math.sin(.92*t+phase)+.031*Math.sin(1.43*t+z*.43);
     transforms.array[16*i+4]=h*push;
     transforms.array[16*i+5]=h*(1-.58*push*push);
     transforms.array[16*i+6]=h*(.033*Math.sin(.63*t-.29*x)+.36*push);
    }
    transforms.needsUpdate=true;
   });
  }
  // Fixed feet and a changing current in both renderers.
  const vertices=tuft.attributes.position,rest=vertices.array.slice();
  animate.push(t=>{
   for(let i=0;i<vertices.count;i++){
    const h=rest[i*3+1];
    vertices.setX(i,rest[i*3]+.098*h*h*Math.sin(t*.87-3*h+rest[i*3]*5));
   }
   vertices.needsUpdate=true;tuft.computeVertexNormals();
  });
  if(variant==='detail'&&!pondDepth){
   const drums=[],plinths=[];
   for(const s of [-1,1])for(let j=0;j<4;j++){
    const x=s*5.75,z=-4-j*3.3,y=soil(x,z).height;
    plinths.push([x,y,z,1.88,.78,1.83,'#768475']);
    for(let k=0;k<2+(j+3*s+6)%4;k++)drums.push([x,y+.87+k*.89,z,.61,.86,.61,'#8f9c87',0,rand()*tau]);
   }
   batch(new T.CylinderGeometry(.91,1,1,14),stone,drums).name='Sunken colonnade';
   batch(nature.masonry(),stone,plinths);
  }
  const clock={value:0},types=[0,1,2].map(kind=>reefFish(kind,clock));
  animate.push(t=>{clock.value=t;});
  // The shoal shares a route, not a transform. Each fish advances along
  // its own moving lane. The path and tail beat never depend on the eye.
  const pose=new T.Object3D();
  for(let j=0;j<(compact?4:7);j++){
   const school=add(new T.Group()),radius=shelf&&j>1?3.1*j:pondDepth?2.03+.32*j:5.6+j*3.2,dir=j%2?-1:1;
   school.name='Reef shoal';
   const {geo,skin,name}=types[j%3],speed=1.04+j*.075;
   const count=pondDepth?4:j>3?5:8;
   const swimmers=Array.from({length:count},(_,k)=>({
    lead:(k-.5*(count-1))*.893+(rand()-.5)*.57,
    lane:.81*Math.sin(k*2.4+j)+(rand()-.5)*.47,
    height:.23+.71*Math.cos(1.74*k+j)+(rand()-.5)*.61,
    size:(.48+rand()*.41)*(j===2?.8:1)*(pondDepth?.58:1),
    phase:rand()*tau,pace:.58+rand()*.49,turn:.32+rand()*.29,
    here:new T.Vector3(),ahead:new T.Vector3()
   }));
   for(const f of swimmers){
    const r=f.size*.24;
    f.body=contacts?.add(types[j%3].name,r,.32*f.size,-r,r,2,
     (x,z)=>Math.hypot(x,z)>1.4&&(!pondDepth||Math.hypot(x,z)<(shelf?11:4.1))&&soil(x,z).height+r<f.body.y);
   }
   const mesh=batch(geo,skin,swimmers.map(f=>[0,0,0,1,1,1,
    new T.Color().setRGB(.94+.056*Math.sin(f.phase),.94+.06*Math.cos(f.phase),.96+.04*Math.sin(f.phase+.9))]),school);
   mesh.customDepthMaterial=types[j%3].depth;
   mesh.name=name;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   // Stagger changes in speed along the shoal. Resolve close passes
   // in route coordinates before sampling the reef floor. Two time
   // samples give an orientation that follows the same avoidance path.
   function sampleSchool(t,slot){
    for(const f of swimmers){
     const beat=t*f.pace+f.phase,sweep=t*f.turn+f.phase*2.7;
     const surge=.35*Math.sin(1.1*t+.49*f.lead+j);
     f.along=f.lead+surge+.34*Math.sin(beat)+.22*Math.sin(sweep*.83);
     f.across=f.lane+.39*Math.sin(sweep)+.14*Math.sin(beat*1.71);
     f.rise=f.height+.24*Math.sin(beat*1.21)+.12*Math.cos(sweep);
     f.slow=f.steer=0;
    }
    for(let i=0;i<count;i++)for(let k=i+1;k<count;k++){
     const a=swimmers[i],b=swimmers[k];
     const x=b.along-a.along,z=b.across-a.across,y=b.rise-a.rise;
     const reach=.92*(a.size+b.size);
     const bias=Math.max(0,1-(x*x+2.7*z*z+1.74*y*y)/(reach*reach))**2;
     a.slow-=.24*bias;b.slow+=.13*bias;
     const evade=.47*bias*(z+.18*Math.sin(a.phase-b.phase));
     a.steer-=evade;b.steer+=evade;
    }
    for(const f of swimmers){
     const a=j*2.41+dir*(speed*t+f.along+f.slow)/radius;
     const r=radius+(pondDepth?.42:1)*(f.across+f.steer);
     const x=Math.sin(a)*r,z=Math.cos(a)*r;
     const y=1.52+.61*j+f.rise+.28*Math.sin(.67*t+j);
     const floor=soil(x,z).height+.83+f.size*.43;
     const level=.5*(floor+y+Math.hypot(floor-y,.52));
     f[slot].set(x,pondDepth?Math.min(level,pondDepth-.64):level,z);
    }
   }
   function swim(t){
    sampleSchool(t,'here');sampleSchool(t+.19,'ahead');
    swimmers.forEach((f,i)=>{
     const ahead=f.ahead.sub(f.here);
     const pitch=Math.atan2(ahead.y,Math.hypot(ahead.x,ahead.z));
     pose.position.copy(f.here);pose.scale.setScalar(f.size);
     pose.rotation.set(.13*Math.sin(f.turn*t+f.phase),Math.atan2(-ahead.z,ahead.x),
      T.MathUtils.clamp(pitch,-.56,.56),'YZX');
     f.body?.place(pose.position,pose.rotation.y);
     pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
    });
    mesh.instanceMatrix.needsUpdate=true;
    mesh.computeBoundingSphere();
   }
   swim(0);animate.push(swim);
  }
  return coral;
 }
 // The walk surface and the mesh share a bank-to-bank profile in local
 // habitat coordinates. The Woods versions use a smaller terrain scale.
 let span=null;
 function crossingAt(x,z,margin=0){
  if(!span||Math.abs(z-span.z)>span.width/2+margin||x<span.a-margin||x>span.b+margin)return null;
  return span.top(x);
 }
 function hazardBridge(place,soil,rand,crossing){
  const hot=place==='volcano',scale=woods?(hot?.315:.43):1;
  const z=crossing?.z??(hot?6.45:0),width=(hot?1.33:1.57)/scale;
  const unit=1/scale,vent=nature.vent;
  let a,b;
  if(crossing)({a,b}=crossing);
  else if(hot){
   const center=vent.path(z),reach=Math.max(vent.width(z)*1.65,1.34)+.53*unit;
   a=center-reach;b=center+reach;
  }else{
   // The refinery tanks and the two outfalls flank the open centre bay.
   // Follow the first submerged reach from the tree to the outer bank.
   const water=woods?soil(0,z).water:-.06;
   const wet=x=>soil(x,z).height<water+.04*unit;
   const dir=woods?1:-1;
   let i=.6*unit;
   while(i<14&&!wet(dir*i))i+=.09;
   if(i>=14)return;
   const from=i;
   while(i<18&&wet(dir*i))i+=.09;
   a=Math.min(dir*from,dir*i)-.43*unit;b=Math.max(dir*from,dir*i)+.43*unit;
  }
  const y0=soil(a,z).height+.092*unit,y1=soil(b,z).height+.092*unit;
  const length=b-a,mid=(a+b)/2;
  const cap=Math.max(y0,y1,(hot?vent.level(z):woods?soil(0,z).water:-.06)+.34*unit);
  const top=x=>{
   const t=Math.max(0,Math.min(1,(x-a)/length));
   return y0+(y1-y0)*t+4*t*(1-t)*(cap-(y0+y1)*.5+.049*unit);
  };
  span={a,b,width,z,top};
  const g=add(new T.Group(),mid,0,z),volumes=g.userData.walkVolumes=[];
  g.name=hot?'Obsidian causeway':'Refinery catwalk';
  const rows=[],iron=[],studs=[];
  const n=Math.ceil(length*scale/(hot?.34:.13)),pitch=length/n;
  const beam=(list,x,y,v,w,h,d,tone,angle=0)=>list.push([x-mid,y,v,w,h,d,tone,angle]);
  if(hot){
   // Fractured glassy caps over a rib of older columnar basalt. Flatten
   // only the tread so the outside faces keep their chipped silhouettes.
   const glass=solid('#ffffff',{roughness:.24,metalness:.29});
   glass.userData.mineral=true;
   const flank=solid('#ffffff',{roughness:.73});flank.userData.mineral=true;
   const slab=nature.rock(19,4),p=slab.attributes.position;
   slab.computeBoundingBox();const size=slab.boundingBox.getSize(new T.Vector3());
   slab.center();slab.scale(1/size.x,1/size.y,1/size.z);
   for(let i=0;i<p.count;i++)p.setY(i,Math.min(.18,p.getY(i)));
   slab.computeVertexNormals();
   for(let j=0;j<n;j++){
    const x=a+(j+.5)*pitch,y=top(x),angle=Math.atan2(top(x+pitch/2)-top(x-pitch/2),pitch);
    for(const side of [-1,1]){
     const u=x+side*.06*pitch;
     beam(rows,u,y-.19*unit,side*width*.224,1.69*pitch,1.06*unit,width*(.72+.11*rand()),
      ['#26212d','#383442','#171925','#302933'][j%4],angle);
     const depth=.85+rand()*.38;
     beam(iron,u,y-(depth*.5+.086)*unit,side*width*(.37+.064*rand()),pitch*.67,depth*unit,pitch*.76,
      rand()<.5?'#3d3134':'#251e24',angle);
    }
   }
   batch(slab,glass,rows,g);
   batch(new T.CylinderGeometry(.86,1,1,7),flank,iron,g);
   return;
  }
  // Serrated steel treads, drain slots and a pair of channel stringers.
  const rust=()=>['#984f2d','#773d28','#a66038','#744636','#a1764b'][Math.floor(rand()*5)];
  for(let j=0;j<n;j++){
   const x=a+(j+.5)*pitch,y=top(x),slope=Math.atan2(top(x+pitch/2)-top(x-pitch/2),pitch);
   beam(rows,x,y-.035*unit,0,pitch*.86,.069*unit,width,j%4?'#525854':'#686b61',slope);
   for(const sign of [-1,1]){
    const u=sign*width*.43;
    beam(rows,x,y-.124*unit,u,pitch*1.09,.181*unit,.079*unit,rust(),slope);
    beam(rows,x,y-.199*unit,u,pitch*1.09,.032*unit,.15*unit,'#403d39',slope);
    beam(rows,x,y+.007*unit,sign*width*.386,pitch*.88,.009*unit,.073*unit,j%4<2?'#e6ad3b':'#242828',slope);
    beam(studs,x,y+.011*unit,u,.014*unit,.022*unit,.014*unit,'#bbb4a4');
   }
  }
  const bays=Math.max(3,Math.ceil(length*scale/1.22));
  for(const sign of [-1,1]){
   const v=sign*(width/2-.067*unit);
   for(let i=0;i<=bays;i++){
    const x=a+i*length/bays,y=top(x);
    beam(iron,x,y+.441*unit,v,.043*unit,.957*unit,.043*unit,rust());
    for(const h of [.065,.46,.899])beam(iron,x,y+h*unit,v,.057*unit,.078*unit,.057*unit,'#645042');
    beam(rows,x,y+.02*unit,v,.145*unit,.04*unit,.145*unit,'#303431');
    if(i===0||i===bays)beam(rows,x,y-.493*unit,v,.209*unit,.94*unit,.205*unit,'#5f584e');
    if(i===bays)continue;
    const dx=length/bays,dy=top(x+dx)-y;
    for(const h of [.46,.9]){
     const r=(h>.5?.037:.024)*unit;
     beam(iron,x+dx/2,y+dy/2+h*unit,v,r,Math.hypot(dx,dy)+.033*unit,r,rust(),-Math.atan2(dx,dy));
    }
    volumes.push([x-mid+dx/2,y+dy/2,v,dx,.95*unit,.078*unit,'box']);
   }
  }
  const steel=solid('#ffffff',{roughness:.68,metalness:.56});
  batch(new T.BoxGeometry(),steel,rows,g);
  batch(new T.CylinderGeometry(1,1,1,12),steel,[...iron,...studs],g);
 }
 function landscape(id,rand,soil,clearance,variant){
  // Store parts in batches, keeping tall clusters independent where a
  // camera may pass through a grove, arch or bank of planted shelves.
  const sets=new Map(),origin={x:0,z:0};
  let center=origin;
  const push=(key,x,y,z,w,h,d,c,rz=0,ry=0,rx=0)=>{
   if(!sets.has(center))sets.set(center,new Map());
   const parts=sets.get(center);if(!parts.has(key))parts.set(key,[]);
   parts.get(key).push([x-center.x,y,z-center.z,w,h,d,c,rz,ry,rx]);
  };
  const cluster=(x,z,w,h)=>{center={x,z,w,h};};
  const box=(...v)=>push('box',...v),blob=(...v)=>push('blob',...v),stem=(...v)=>push('pole',...v);
  const stone=['#80796e','#b09e85','#a38766','#aea999'],green=['#557740','#689048','#8c9c46','#476e39'];
  const foliage=['tree','shrub','leaf','grass','bamboo','flower'];
  const patch=new T.Object3D();
  const earth=(x,z,w,y)=>{
   const slopeX=(soil(x+w*.25,z).height-soil(x-w*.25,z).height)*2/w;
   const slopeZ=(soil(x,z+w*.25).height-soil(x,z-w*.25).height)*2/w;
   patch.position.set(x,y+.003,z);patch.scale.set(w,1,w);
   patch.rotation.set(-Math.atan(slopeZ),0,Math.atan(slopeX));patch.updateMatrix();
   if(nature.fitsContact(soil,patch.matrix)){
    push('shade',x,patch.position.y,z,w,1,w,'#ffffff',patch.rotation.z,0,patch.rotation.x);
   }
  };
  const tree=(x,y,z,w,h)=>{
   const tint=.8+.29*rand();
   push('tree',x,y-.05,z,w,h,w*(.8+.34*rand()),new T.Color(.28*tint,.53*tint,.18*tint),0,rand()*tau);
  };
  const pick=a=>a[Math.floor(rand()*a.length)];
  const ring=(r,i,n)=>[Math.sin(tau*i/n)*r,Math.cos(tau*i/n)*r];
  if(id==='greenhouse'){
   glasshouse();
   for(const side of [-1,1])for(let row=-1;row<=1;row++){
    const x=side*5.7,z=row*5.4;cluster(x,z,2.8,2.15);
    box(x,.91,z,2.35,.13,5,'#966840');
    for(const a of [-1,1])for(const b of [-1,1])box(x+a,.44,z+2.2*b,.13,.89,.13,'#415d4e');
    for(let i=-1;i<=1;i++)for(let j=-3;j<=3;j++){
     const u=x+.67*i,v=z+.67*j,h=.27+rand()*.57;
     push('pot',u,1.15,v,.24,.38,.24,'#ba6341');
     stem(u,1.3+h/2,v,.018,h,.018,'#598135');
     for(let k=0;k<5;k++){const a=k*2.4;
      push('leaf',u,1.29+h*(.3+k*.16),v,.2,.18,.33,pick(green),0,a);
     }
    }
   }
  }else if(id==='zen'){
   for(let i=0;i<24;i++){
    const r=2.3+i*.32;
    const m=add(new T.Mesh(new T.TorusGeometry(r,.032,5,90),solid('#a69d85')),0,.012,0);
    m.rotation.x=Math.PI/2;m.scale.x=1.31;
   }
   for(let i=-18;i<=18;i++)box(i*.64,1.05,-8,.59,2.12,.1,'#856444');
   for(let i=0;i<17;i++){
    const a=i*2.4,x=Math.sin(a)*6.3,z=Math.cos(a)*4.9;
    blob(x,.25,z,.93,.45+rand(),.7,pick(stone));blob(x,.21,z+.47,1.12,.29,.82,'#758344');
   }
  }else if(['orchard','bamboo','sunflowers'].includes(id)){
   const n=id==='bamboo'?56:id==='orchard'?36:24;
   for(let i=0;i<n;i++){
    const outer=id==='bamboo'&&i>=28;
    const [x,z]=outer?ring(16+rand()*7,i-28+rand()*.45,28):id==='orchard'?ring((i<12?7:i<24?12:17)+rand(),i%12+(i<12?0:.49),12):ring((i%2?12:7)+rand(),i,id==='bamboo'?28:n);
    if(!clearance(x,z))continue;
    if(outer)center=origin;
    else cluster(x,z,3,id==='bamboo'?10:4.6);
    if(id==='orchard'){
     const y=soil(x,z).height,w=1.65+rand()*.65,h=3.6+rand();
     tree(x,y,z,w,h);earth(x,z,w*1.75,y);
     if(rand()<.67)push('grass',x+.2,y-.026,z+.23,.57,.35,.65,pick(green));
    }else if(id==='bamboo'){
     for(let j=0;j<6;j++){
      const u=x+rand()*3-1.5,v=z+rand()*3-1.5,h=5+rand()*8;
      const bed=soil(u,v);if(!bed.land||!clearance(u,v))continue;
      const floor=bed.height;
      const thick=.067+.056*rand(),lean=.16*(rand()-.5),az=tau*rand(),pitch=.61+.43*rand();
      const dx=-Math.sin(lean)*Math.cos(az),dy=Math.cos(lean),dz=Math.sin(lean)*Math.sin(az);
      const cane=pick(['#68803c','#6c8a4d','#577048','#939549']);
      if(outer){
       stem(u+dx*h/2,floor+dy*h/2-.04,v+dz*h/2,thick,h+.11,thick,cane,lean,az);
       for(let k=1+rand()*2;k<h;k+=1.21)push('bamboo',u+dx*k,floor+dy*k,v+dz*k,1.3,.94,1.38,pick(green),0,k*2.4+j);
       continue;
      }
      earth(u,v,1.45,floor);
      if(rand()<.62)push('grass',u,floor-.04,v,.57,.46*rand()+.22,.58,pick(green),0,az);
      stem(u+dx*h/2,floor+dy*h/2-.04,v+dz*h/2,thick,h+.11,thick,cane,lean,az);
      for(let k=pitch*(.2+rand());k<h;k+=pitch){
       const bx=u+dx*k,by=floor+dy*k,bz=v+dz*k;
       stem(bx,by,bz,thick*1.09,.036,thick*1.09,'#969f5b',lean,az);
       stem(bx,by-.023,bz,thick*1.035,.014,thick*1.035,'#44532e',lean,az);
       if(k>1.8+rand()*2)push('bamboo',bx,by,bz,.9,.78,.92,pick(green),0,k*2.4+j);
      }
     }
    }else for(let j=0;j<32;j++){
     const u=x+rand()*4-2,v=z+rand()*4-2,h=.84+rand();
     const y=soil(u,v).height;
     stem(u,y+h/2,v,.021,h,.021,'#597f29');
     for(let k=0;k<3;k++)push('leaf',u,y+h*(.32+k*.16),v,.24,.23,.42,pick(green),0,k*2.4+i);
     const az=rand()*1.23-.6,nod=rand()*.69-.21,r=.176+rand()*.105;
     push('flower',u,y+h,v,r,r,r,pick(['#fba912','#f4c034','#ef9211']),0,az,nod);
     push('fruit',u+.03*Math.sin(az),y+h-.03*Math.sin(nod),v+.03*Math.cos(az),.46*r,.46*r,.21*r,'#613915',0,az,nod);
    }
   }
  }else if(id==='salt'){
   for(let a=-9;a<=9;a++)for(let b=-9;b<=9;b++){
    const x=a*1.73+(b%2)*.865,z=b*1.5;
    if(woods&&!clearance(x,z))continue;
    push('hex',x,woods?soil(x,z).height+.016:.016,z,.987,.038,.987,pick(['#e5e0d7','#d5d9db','#efeee6']));
   }
  }else if(id==='ruins'||id==='aqueduct'||id==='arch'){
   const arch=id==='arch',ruins=id==='ruins',width=arch?5.1:2.34;
   const z=arch?-5.8:-8,span=arch?1:5;
   for(let j=-span;j<=span;j++){
    const x=(2*j+1)*width,base=soil(x,z).height,h=(arch?5:ruins?2.5+rand()*4:5.5);
    if(woods&&Math.abs(x)>16)continue;
    cluster(x,z,width,8);
    const low=Math.min(base,h-.4);
    if(arch)blob(x,(h+low)*.5,z,1.74,h-low,1.43,'#ad6244');
    else {
     push(ruins?'pole':'box',x,(h+low)*.5,z,.85,h-low,.88,pick(stone));
     box(x,h,z,1.36,.46,1.3,'#b6a58b');
    }
    if(j===span)break;
    if(ruins){blob(x+1,.25,z+.5,1.1,.64,.92,pick(stone));continue;}
    for(let k=0;k<=18;k++){
     const a=Math.PI*k/18;
     box(x+width+width*Math.cos(a),h+width*Math.sin(a),z,width*.26,width*.36,arch?2:1.23,arch?'#c37f50':pick(stone),a);
    }
    if(!arch)box(x+width,h+width+.37,z,width*2+.1,.68,1.33,'#91897d');
   }
  }else if(['paddies','vineyard','tea'].includes(id)){
   for(let j=-12;j<=12;j++)for(let i=-22;i<=22;i++){
    const x=i*.84,z=j*1.54+(id==='vineyard'?0:Math.sin(x*.3)+.02*x*x);
    const y=soil(x,z).height;
    if(Math.hypot(x,z)<3.2||!clearance(x,z))continue;
    if(id==='vineyard'){
     if(i%4===0)stem(x,y+.81,z,.064,1.86,.064,'#76553d');
     const right=soil(x+.42,z).height,left=soil(x-.42,z).height;
     box(x,(left+right)/2+1,z,Math.hypot(.87,right-left),.054,.068,'#634a3a',Math.atan2(right-left,.84));
     stem(x,y+.48,z,.032,1.16,.032,'#675137',.13);
     push('shrub',x,y+.57,z,.61,1.04,.43,pick(green),0,rand()*tau);
     const bunch=x+.41*(rand()-.5),drop=y+.94+rand()*.18,grape=pick(['#604767','#372b4c','#47324e']);
     for(let k=0;k<9;k++){
      const r=.088*(1-k/11);
      push('berry',bunch+r*Math.sin(k*2.4),drop-k*.029,z+.28+r*Math.cos(k*2.4),.053,.061,.053,grape);
     }
    }else if(id==='tea')push('shrub',x,y-.04,z,.67,.76+.23*rand(),.58,pick(green),0,rand()*tau);
    else push('grass',x,y-.035,z,.53,.46,.47,'#a2c44b',0,rand()*tau);
    earth(x,z,id==='paddies'?.7:1.58,y);
   }
  }else if(['skyland','moon'].includes(id)){
   if(id==='moon'){
    const globe=add(new T.Mesh(new T.SphereGeometry(9,112,64),solid('#ffffff',{vertexColors:true,emissive:'#153552',fog:false})),-49,7,-87);
     const vertices=globe.geometry.attributes.position,colours=[];
     for(let j=0;j<vertices.count;j++){
      const x=vertices.getX(j),y=vertices.getY(j),z=vertices.getZ(j);
      const field=Math.sin(.61*x+.8*Math.sin(z))+Math.cos(.63*z+.43*y)+Math.cos(1.53*y+.89*x)+.38*Math.sin(3.2*x+2.9*z);
      const cloud=Math.max(0,Math.sin(1.6*y+Math.sin(x*.79)+z*.42)+Math.cos(.78*x+z)-.94);
      const c=new T.Color('#2b6d9c').lerp(new T.Color('#67988b'),T.MathUtils.smoothstep(field,.26,.71));
      c.lerp(new T.Color('#dbeef5'),Math.min(1,cloud+T.MathUtils.smoothstep(Math.abs(y),7,8.91)));
      colours.push(c.r,c.g,c.b);
     }
     globe.geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
    animate.push(t=>globe.rotation.y=.031*t);
   }else for(let i=0;i<24;i++){
    const [x,z]=ring(14+rand()*30,i,24),r=1+rand()*4,h=-11+rand()*17;
    push('island',x,h-r,z,r,r*2,r,'#796553');
    blob(x,h,z,r*1.1,.57,r*1.1,'#82a558');
    tree(x,h+.34,z,1.1,2.98);
   }
  }else if(id==='reef'){
   // Separate colonies share branching skeletons. Each growth habit gets
   // several silhouettes, with polyp tips and shaded, hollow interiors.
   const V=T.Vector3,colonies=compact?64:104;
   function coral(kind,tubes=null,level=0){
    const positions=[],colors=[],indices=[];
    function skin(rows,sides){
     let offset=positions.length/3;
     for(let i=0;i<rows.length;i++){
      for(let j=0;j<sides;j++){
       const [p,tint,shade=i]=rows[i](tau*j/sides);
       positions.push(p.x,p.y,p.z);colors.push(tint,tint*(.88+shade*.024),tint*(.84+shade*.037));
       if(i===0)continue;
       const a=offset+j,b=offset+(j+1)%sides;
       if(kind!==2||i!==1)indices.push(a-sides,b-sides,a);
       if(kind<2||i!==rows.length-1)indices.push(a,b-sides,b);
      }
      offset+=sides;
     }
    }
    function fork(start,dir,w,depth,fan){
     const len=(.24+.31*rand())*(1+.07*depth);
     const end=start.clone().addScaledVector(dir,len);
     const axis=new V().crossVectors(dir,new V(0,0,1)).normalize();
     const side=new V().crossVectors(axis,dir);
     const kink=(rand()-.5)*.17;
     const rings=depth?[[0,1.1,.58],[.33,.88,.82],[.77,.73,.89],[1,.66,.95],[1.035,.04,.89]]:
      [[0,1,.74],[.47,.95,.9],[.85,1,1.27],[1,.72,1.72],[1.045,.035,2.2]];
     skin(rings.map(([t,r,light])=>angle=>{
      const radius=w*r*(1+.12*Math.sin(angle*3+t*9));
      return [start.clone().lerp(end,t).addScaledVector(axis,radius*Math.sin(angle)+Math.sin(t*Math.PI)*kink)
       .addScaledVector(side,radius*Math.cos(angle)),light];
     }),compact?6:8);
     if(!depth)return;
     const angle=rand()*tau;
     for(const sign of [-1,1]){
      const d=dir.clone().multiplyScalar(.78);
      d.x+=sign*(fan?.44+rand()*.47:.84*Math.cos(angle));
      d.z+=sign*(fan?.12*rand():.84*Math.sin(angle));d.y+=.21;
      fork(end.clone().lerp(start,sign===1?.07:.24),d.normalize(),w*.72,depth-1,fan);
     }
    }
    if(kind<2){
     const fan=kind===1;
     for(let i=-1;i<=1;i++)fork(new V(0,-.13,0),new V(i*.73,1,fan?0:rand()-.5).normalize(),.112,compact?3:4,fan);
    }else{
     const plate=kind===2;
     const profile=plate?[[0,0,.33],[.12,.35,.59],[.22,.9,.92],[.28,1,1.7],[.32,.91,1.12],[.19,.34,.81],[.16,0,.65]]:
      [[0,.37,.45],[.24,.68,.67],[.7,.86,.95],[.95,1,1.12],[1,.94,1.63],[.94,.75,.74],[.62,.56,.27],[.45,0,.12]];
     // Reuse the same crown, height and tilt at every distance. The lip
     // and dark throat stay visible even on the coarsest tube.
     const rings=level===2?[0,2,4,5,7]:level===1?[0,1,3,4,5,7]:profile.map((_,i)=>i);
     for(let j=0;j<(plate?6:10);j++){
      const a=j*2.4,[rad,H,offset]=tubes?tubes[j]:plate?[.55+rand()*.43,1,.38]:[.094+rand()*.15,.52+rand()*.99,.37*rand()];
      const centre=new V(Math.sin(a),0,Math.cos(a)).multiplyScalar(offset);
      skin(rings.map(i=>angle=>{
       const [y,r,v]=profile[i];
       const ripple=Math.sin(5*angle+a)+.52*Math.cos(9*angle);
       const radius=rad*r*(1+.07*ripple);
       const p=centre.clone().multiplyScalar(1+y*.76);
       p.x+=radius*Math.sin(angle);p.z+=radius*Math.cos(angle);
       p.y=y*H+(plate?.145*j:0)+.039*r*ripple-.094;
       return [p,v,i];
      }),plate?32:[16,10,7][level]);
     }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
    return g;
   }
   const skeleton=solid('#ffffff',{vertexColors:true,side:T.DoubleSide,roughness:.64});
   const names=['Staghorn','Sea fan','Plate coral','Tube sponge'];
   const spots=[];
   for(let i=0;i<colonies*4&&spots.length<colonies;i++){
    const a=rand()*tau,r=pondDepth?1.4+rand()*3.25:2.6+rand()**1.3*15,x=r*Math.sin(a),z=r*Math.cos(a);
    if(!clearance(x,z)||spots.some(p=>Math.hypot(p.x-x,p.z-z)<1.1))continue;
    const size=(.42+rand()**1.35*1.27)*(pondDepth?.69:1);
    const y=soil(x,z).height;
    spots.push({x,y,z,size});
   }
   for(const {x,z,size} of shelf||[])spots.push({x,z,size,y:soil(x,z).height});
   for(let j=0;j<8;j++){
    const rows=[];
    for(let i=j;i<spots.length;i+=8){
     const {x,y,z,size}=spots[i];
     rows.push([x,y-.018,z,size,size*(.82+.53*rand()),size,pick(['#db604b','#cf6c89','#ffb644','#a76dbe','#ed9280','#53bcb5']),0,rand()*tau]);
     if(!shelf||Math.hypot(x,z)<4.22){
      earth(x,z,size*1.6,y);
      blob(x,y-size*.16,z,.69*size,size*.46,.63*size,pick(['#4d7772','#7f755b','#715361']),0,rand()*tau);
     }
    }
    if(rows.length){
     const colony=batch(coral(j%4),skeleton,rows);
     colony.name=names[j%4];colony.userData.walkKind='rock';
     colony.userData.walkPart=colony.name;
    }
   }
   const distant=reefLife(rand,soil,clearance,variant);
   if(distant.length){
    // Keep colonies instanced, but give the frustum and shadow passes
    // spatially coherent batches instead of one map-sized bounding sphere.
    const tubes=Array.from({length:10},()=>[.094+rand()*.15,.52+rand()*.99,.37*rand()]);
    const shapes=[0,1,2].map(level=>coral(3,tubes,level)),cells=new Map();
    for(const geometry of shapes)spareGeometry.add(geometry);
    for(const row of distant){
     const key=Math.floor(row[0]/18)+','+Math.floor(row[2]/18);
     if(!cells.has(key))cells.set(key,[]);
     cells.get(key).push(row);
    }
    const tiles=[],local=new V();
    for(const rows of cells.values()){
     const mesh=batch(shapes[0],skeleton,rows);
     mesh.name='Outer reef';mesh.computeBoundingSphere();
     // Use the full-detail bounds at every level, including on transitions.
     mesh.boundingSphere.radius+=.15;
     tiles.push(mesh);
    }
    animate.push((time,walking,camera)=>{
     root.worldToLocal(local.copy(camera));
     for(const tile of tiles){
      const d=tile.boundingSphere.distanceToPoint(local),prev=tile.geometry;
      const far=d>(prev===shapes[2]?28:32),near=d<(prev===shapes[0]?12:10);
      tile.geometry=shapes[far?2:near?0:1];
     }
    });
   }
   // Emit from a few crevices. Staggered release, buoyancy and lateral
   // drift keep individual bubbles moving up instead of bobbing as a cloud.
   const streams=[],pose=new T.Object3D();
   for(let i=0;i<(compact?40:84)&&spots.length;i++){
    const q=spots[i%(compact?6:11)%spots.length],r=.011+.036*rand()**2;
    streams.push({x:q.x+rand()*.29,y:q.y+q.size*.71,z:q.z+rand()*.29,r,
     phase:rand(),speed:.41+5.8*r+rand()*.18,span:pondDepth?Math.max(.15,pondDepth-q.y-q.size*.71-.12):5.4+rand()*5});
   }
   if(streams.length){
    const film=solid('#b9efff',{transparent:true,opacity:.47,roughness:.12,metalness:.24,depthWrite:false});
    film.userData.bubble=true;
    film.onBeforeCompile=shader=>{
     shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float rim=1.-abs(dot(normal,normalize(vViewPosition)));
      diffuseColor.a*=.14+.86*rim;
      outgoingLight+=vec3(.38,.74,.9)*rim;
      #include <opaque_fragment>`);
    };
    const foam=batch(new T.SphereGeometry(1,12,9),film,streams.map(()=>[0,0,0,1,1,1,'#ffffff']));
    foam.name='Rising reef bubbles';foam.instanceMatrix.setUsage(T.DynamicDrawUsage);
    function rise(t){
     streams.forEach((b,i)=>{
      const age=(b.phase+t*b.speed/b.span)%1,d=age*b.span,phase=i*2.4+t*1.7;
      const r=b.r*(1+.33*age)*T.MathUtils.smoothstep(age,0,.06)*(1-T.MathUtils.smoothstep(age,.75,1));
      pose.position.set(b.x+.072*d+.058*Math.sin(phase),b.y+d,b.z+.12*Math.sin(.92*d+i)+.034*Math.cos(phase));
      pose.scale.setScalar(Math.max(.0001,r));pose.scale.y*=.94+.09*Math.sin(phase*1.37);
      pose.updateMatrix();foam.setMatrixAt(i,pose.matrix);
     });
     foam.instanceMatrix.needsUpdate=true;foam.computeBoundingSphere();
    }
    rise(0);animate.push(rise);
   }
  }else if(id==='volcano'){
   const {vent}=nature,{summit,basin}=vent;
   const clock={value:0},p=[],uv=[],index=[],vents=[];
   // Both ends continue inside a lava lake, underneath its surface.
   for(let j=0;j<=350;j++){
    const z=summit.z+(basin.z-summit.z)*j/350,x=vent.path(z),w=vent.width(z);
    const level=vent.level(z)-.14*(1-Math.min(1,j/21,(350-j)/21));
    for(let i=0;i<=12;i++){
     const side=i/6-1,u=x+side*w;
     p.push(u,level+.039*(1-side*side)+.021*Math.sin(u*4+z*2),z);uv.push(side,z);
     const k=j*13+i;
     if(i&&j)index.push(k-14,k-1,k,k-14,k,k-13);
    }
    const v=x+(rand()-.5)*w;
    if(z<15&&(!compact||j%2===0))vents.push([v,level+.05,z]);
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);
   const molten=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{clock,drift:{value:nature.flow}},
    vertexShader:`varying vec2 v,bed;void main(){v=uv;bed=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:nature.advect+`
     uniform float clock;varying vec2 v,bed;
     void main(){
      vec2 uv=v*vec2(.46,.32)-vec2(0.,clock*.14);
      vec4 hot=turbulence(uv,clock*.27,vec2(0.,.32));
      float crust=turbulence(uv*1.68+hot.rg*.14,clock*.19,vec2(0.,.19)).a;
      float heat=(1.-smoothstep(.38,1.18,abs(v.x)))*(.31+hot.b*.83);
      heat*=1.-.89*smoothstep(.48,.79,.71*crust+.29*hot.g+.136*abs(v.x));
      vec3 c=mix(vec3(.046,.014,.009),vec3(2.5,.14,.003),smoothstep(.05,.57,heat));
      c+=vec3(.56,1.2,.2)*smoothstep(.4,.98,heat);
      // Keep the fractured skin stationary while hot lava moves underneath.
      vec4 rock=texture2D(drift,bed*.132);
      float chill=smoothstep(12.,21.7,bed.y+1.24*abs(bed.x-5.)+2.5*(rock.b-.5));
      float fault=abs(rock.r+.34*texture2D(drift,bed*.41).g-.66);
      float seam=(1.-smoothstep(.004,.047,fault))*(1.-chill);
      vec3 cooled=vec3(.032,.028,.033)*(.48+.87*rock.a)+vec3(2.3,.28,.022)*seam;
      gl_FragColor=vec4(mix(c,cooled,smoothstep(.08,.78,chill)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
     }`});
   add(new T.Mesh(g,molten)).name='Lava channel';
   for(const lake of [summit,basin]){
    const {x,z,y,r}=lake,vertices=[],coords=[],faces=[];
    for(let j=0;j<=22;j++)for(let i=0;i<=96;i++){
     const f=j/22,a=tau*i/96,d=r*vent.shore(a)*f;
     vertices.push(x+d*Math.cos(a),y+.042+.063*Math.sin(a*8+f*14)*f,z+d*Math.sin(a));
     coords.push(f*.91,z+d*Math.sin(a));
     const k=j*97+i;
     if(i&&j)faces.push(k-98,k-1,k,k-98,k,k-97);
    }
    const bed=new T.BufferGeometry();
    bed.setAttribute('position',new T.Float32BufferAttribute(vertices,3));bed.setAttribute('uv',new T.Float32BufferAttribute(coords,2));bed.setIndex(faces);
    add(new T.Mesh(bed,molten)).name=lake===summit?'Caldera':'Lava lake';
    const glow=add(new T.PointLight('#ff5315',86,14),x,y+.94,z);
    const power=lake===summit?1:.14;
    if(lake===basin)glow.position.z-=3.6;
    animate.push(t=>{
     const surge=Math.sin(.79*t+z*.39);
     glow.intensity=power*(85+6*surge+8*Math.sin(t*2.3+x+.81*surge)+3*Math.sin(t*6.7+z));
    });
    for(let j=0;j<134;j++){
     const a=tau*rand(),d=r*rand()*.81,pt=[x+d*Math.cos(a),y+.1,z+d*Math.sin(a)];
     if(lake===summit||pt[2]<16.3)vents.push(pt);
    }
   }
   add(nature.plume('lava',vents,clock)).name='Rising embers';
   add(nature.eruption(clock),summit.x,summit.y+.04,summit.z).name='Eruption column';
   animate.push(t=>clock.value=t);
   add(new T.PointLight('#ff6826',29,11),4,.82,-1);
   // Old lava fronts solidify into jointed basalt and ragged clinker.
   const pillars=[],plates=[];
   // Overlapping lobes at the flow front merge into the bank.
   for(let j=0;j<108;j++){
    const a=.14+2.86*((j*.618034)%1),r=basin.r*vent.shore(a)*(.33+.69*rand());
    const x=basin.x+Math.cos(a)*r,z=basin.z+Math.sin(a)*r;
    const h=.17+.45*rand(),y=Math.max(basin.y,soil(x,z).height);
    plates.push([x,y-.46*h,z,.45+rand()*.61,h,.32+rand()*.43,pick(['#242126','#312d32','#393338']),.18*rand(),-a]);
   }
   for(let i=0;i<66;i++){
    const a=i*2.4,r=8+rand()**1.18*58,cx=Math.sin(a)*r,cz=Math.cos(a)*r;
    const height=.94+rand()*Math.min(5,r*.15);
    for(let j=0;j<15;j++){
     const u=j%5,v=Math.floor(j/5),x=cx+u*.76,z=cz+v*.92+u%2*.46;
     if(Math.abs(x-vent.path(z))<2.8||Math.hypot(x-basin.x,z-basin.z)<6||
      Math.hypot(x-summit.x,z-summit.z)<13||!clearance(x,z))continue;
     const h=height*(.18+.29*rand()+.45*Math.sin((u+1)*Math.PI/6)+.17*Math.sin(x*.93+z)),y=soil(x,z).height;
     if(u===0||v===0)plates.push([x,y-.34,z,1.63,.85*height,1.44,'#342d31',.14,a]);
     pillars.push([x,y+h*.5-.89,z,.52,h+1.45,.52,pick(['#43383c','#595255','#493934','#36313b']),.04*Math.sin(a),0,.047*Math.cos(a)]);
    }
   }
   for(let j=0;j<540;j++){
    const a=j*2.4,r=2.6+rand()**1.4*65,x=r*Math.sin(a),z=r*Math.cos(a);
    if(Math.abs(x-vent.path(z))<1.48*vent.width(z)||Math.hypot(x-basin.x,z-basin.z)<4.83||
     Math.hypot(x-summit.x,z-summit.z)<4.1||!clearance(x,z))continue;
    const size=.23+r*rand()*.056,y=soil(x,z).height;
    const embedded=Math.min(y,soil(x+.43*size,z).height,soil(x-.43*size,z).height);
    plates.push([x,embedded-.16*size,z,size,.68*size,1.31*size,pick(['#413636','#382f31','#2a282d','#635552']),.33*rand(),a]);
   }
   for(let j=0;j<175;j++){
    const z=-22+rand()*37,u=vent.path(z),w=vent.width(z),sign=j%2?1:-1;
    const x=u+sign*w*(1.06+rand()*.95),y=soil(x,z).height;
    if(crossingAt(x,z,.56)!==null)continue;
    blob(x,y-.037,z,.27+rand()*.26,.21+rand()*.24,.28+rand()*.46,'#382731',.24*rand(),rand()*tau);
   }
   const basalt=solid('#ffffff');basalt.userData.mineral=true;
   if(pillars.length){
    // Bevel the caps and vary their heights, retaining the six cooling joints.
    const profile=[[-.5,1],[.08,1],[.18,.98],[.19,.87],[.2,.98],[.38,.96],[.45,.92],[.493,.78],[.5,.48],[.5,0]];
    const column=new T.LatheGeometry(profile.map(([h,r])=>new T.Vector2(r,h)),24);
    const p=column.attributes.position;
    for(let i=0;i<p.count;i++){
     const x=p.getX(i),z=p.getZ(i),y=p.getY(i),a=Math.atan2(x,z);
     const hex=.868/Math.cos(Math.asin(Math.sin(3*a))/3);
     const w=hex*(1+.022*Math.sin(13*a+28*y));
     p.setXYZ(i,x*w,y+.028*x+.016*Math.sin(z*6+x),z*w);
    }
    column.computeVertexNormals();
    batch(column,basalt,pillars).name='Columnar basalt';
   }
   if(plates.length)batch(nature.rock(9,5),basalt,plates).name='Cooled flows';
   if(variant==='detail'){
    const x=-6.7,z=-4.8,y=soil(x,z).height,g=group(x,z,3.18,6,true);
    g.name='Volcano monitoring station';
    const rows=[],paint='#cad1c8',metal='#50565a',safety='#c4862a';
    const box=(u,b,v,w,h,d,c,angle=0)=>rows.push([u,y+b,v,w,h,d,c,angle]);
    for(const u of [-2.32,0,2.32])for(const v of [-1.61,1.61]){
     const base=soil(x+u,z+v).height-y-.48;
     box(u,(base+1.06)/2,v,.22,1.06-base,.22,metal);
    }
    box(0,1.02,0,5.28,.22,3.88,metal);
    box(0,2.29,-.41,4.12,2.39,2.59,paint);
    box(0,3.52,-.41,4.47,.2,2.93,metal);
    for(const s of [-1,1]){
     box(0,2.55,-.41+s*1.31,3.97,.98,.074,'#243e51');
     box(s*2.08,2.55,-.41,.075,.98,2.48,'#314251');
     for(let i=-3;i<=3;i++)box(i*.59,2.55,-.41+s*1.36,.059,1.06,.055,paint);
     box(s*2.16,2.55,-.41,.062,1.07,.08,paint);
     box(0,1.59,-.41+s*1.31,4.12,.21,.13,safety);
    }
    box(.97,2.15,.949,1.03,2.01,.138,metal);
    for(let j=0;j<6;j++)box(.97,1.02-j*.19,2.09+j*.32,1.21,.17,.39,metal);
    box(-1.39,4.87,-.21,.072,2.77,.072,paint);
    for(let j=0;j<4;j++)box(-1.39,5.36+j*.266,-.21,.84-.14*j,.05,.055,metal);
    batch(new T.BoxGeometry(),solid('#ffffff'),rows,g);
    batch(new T.SphereGeometry(1,14,10),new T.MeshBasicMaterial(),[[-1.39,y+6.29,-.21,.091,.12,.091,'#ff3318']],g);
   }
  }else if(['stacks','hoodoos','scree','quarry','crevasse','cornice','fjord','canyon','mesa','moon','crater'].includes(id)){
   const ice=['cornice','crevasse','fjord'].includes(id);
   for(let i=0;i<85;i++){
    const [x,z]=ring(4.6+rand()*20,i,85),y=soil(x,z).height;
    if(!clearance(x,z))continue;
    if(id==='hoodoos'||id==='stacks'){
     if(id==='stacks'&&(y>-.2||i%4!==0))continue;
     const h=2+rand()*5+Math.max(0,-y);
     cluster(x,z,1.5,h);
     push('stack',x,y+h*.43,z,.72,h,.72,id==='stacks'?'#616055':'#bf7f57');
     blob(x,y+h*.92,z,1.07,.52,1.2,id==='stacks'?'#919368':'#a0573b');
    }else {
     const r=.15+rand()**2*(ice?1.45:1.03);
     if(id==='quarry')box(x,y+.14,z,r*2,r*1.4,r,pick(stone));
     else blob(x,y,z,r,ice?2*r:r*.8,r,ice?'#bce0f3':pick(stone),rand(),i);
    }
   }
  }else if(['karst','valley','islands','atoll','gorge','badlands','dunes'].includes(id)){
   for(let i=0;i<110;i++){
    const [x,z]=ring(4+rand()*24,i,110),s=soil(x,z);if(!s.land||!clearance(x,z))continue;
    const dry=id==='badlands'||id==='dunes';
    const h=dry?rand()*.75:1+rand()*2;
    if(!dry)tree(x,s.height,z,.48+h*.24,h+.45);
    else push('shrub',x,s.height-.035,z,.72,h+.32,.7,'#b8975f',0,rand()*tau);
    earth(x,z,1.6,s.height);
   }
  }
  const geometries={box:()=>nature.masonry(),pole:()=>new T.CylinderGeometry(1,1,1,12),pot:()=>new T.CylinderGeometry(1,.68,1,24),
   berry:()=>new T.SphereGeometry(1,12,8),shade:()=>new T.PlaneGeometry().rotateX(-Math.PI/2),fruit:()=>new T.IcosahedronGeometry(1,3),
   hex:()=>new T.CylinderGeometry(1,1,1,6),
   stack:()=>nature.displace(new T.CylinderGeometry(.7,1.2,1,28,12),2),island:()=>nature.displace(new T.CylinderGeometry(1,.08,1,24,12),7)};
  const geos={},mats={};
  for(const [c,parts] of sets){
   const g=c===origin?root:group(c.x,c.z,c.w,c.h);
   for(const [key,rows] of parts){
    const plant=foliage.includes(key);
    const material=mats[key]??=(plant?nature.leaves():key==='shade'?nature.contact():solid('#ffffff'));
    if(key==='pole')material.userData.finish=id==='bamboo'?'cane':'timber';
    if(['stack','island','hex','blob'].includes(key))material.userData.mineral=true;
    const count=key==='blob'||key==='tree'||key==='shrub'?Math.min(4,rows.length):1;
    for(let j=0;j<count;j++){
     const v=count===1&&key==='tree'?Math.floor(rand()*4):j;
     const geometry=geos[key+v]??=(plant?nature.plant(key,v):key==='blob'?nature.rock(v):geometries[key]());
     const instances=count===1?rows:rows.filter((_,k)=>k%count===j);
     const mesh=batch(geometry,material,instances,g);
     if(id==='orchard'&&key==='tree'){
      // Anchor each stem and apple to a terminal branch after applying the
      // exact scale, position and rotation of the corresponding tree.
      const fruit=[],stems=[],transform=new T.Matrix4();
      instances.forEach((_,i)=>{
       mesh.getMatrixAt(i,transform);
       for(const tip of geometry.userData.buds){
        if(rand()<.46)continue;
        const {x,y,z}=tip.clone().applyMatrix4(transform),r=.065+.034*rand(),drop=.14+.22*rand();
        stems.push([x,y-drop*.5,z,.009,drop,.009,'#6d4c2f']);
        fruit.push([x,y-drop,z,r,r*1.07,r,pick(['#c04d31','#ce6e32','#a13820'])]);
       }
      });
      if(fruit.length){
       batch(geos.apples??=new T.SphereGeometry(1,10,7),mats.apples??=solid('#ffffff'),fruit,g);
       batch(geos.stems??=new T.CylinderGeometry(1,1,1,4),mats.apples,stems,g);
      }
     }
    }
   }
  }
 }
 // Reuse a batch per shape and sightline, so walls can fade independently.
 // Use a common pitched house for the repeated subdivisions and for
 // distant railway cottages. Local +z is always the street facade.
 function neighbourhood(town,random,night){
  const unit=new T.BoxGeometry(),paint=solid('#ffffff'),asphalt='#505458',curb='#c7c3b6';
  const streets=[],buildings=[],gableRows=[],hedges=[],cream='#f1e7cd';
  const gable=new T.Shape();
  gable.moveTo(-.5,0);gable.lineTo(.5,0);gable.lineTo(0,1);gable.closePath();
  const attic=new T.ExtrudeGeometry(gable,{depth:1,bevelEnabled:false}).translate(0,0,-.5);
  function house(x,z,dir){
   const r=Math.hypot(x,z),near=r<32,rows=near?[]:buildings,ends=near?[]:gableRows;
   const g=near?group(x,z,5,6,true):root;
   if(near)g.name='Porch house';
   const wall=town?['#bc9273','#c0b4a3','#d0b489','#a8826d'][Math.floor(random()*4)]:'#d4c6a4';
   const tile=town?'#784f42':'#57525b',glass=night&&random()<.72?'#ffce82':'#344956';
   const put=(u,y,v,w,h,d,c,rz=0)=>rows.push([x-g.position.x+u*dir,y,z-g.position.z+v*dir,w,h,d,c,rz*dir]);
   put(0,1.57,0,7.5,3.14,6,wall);
   ends.push([x-g.position.x,3.13,z-g.position.z,7.5,1.94,6,wall]);
   for(const s of [-1,1]){
    put(s*2.04,4.03,0,4.69,.2,6.76,tile,-s*.477);
    put(s*3.77,1.91,.6,.065,1.21,1.63,glass);
    put(s*2.14,1.72,3.033,1.64,1.48,.082,glass);
   }
   put(2.39,4.78,-1.39,.68,2,.79,'#8e5f4e');
   put(0,1.21,3.07,1.19,2.42,.17,'#444d50');
   if(r<61){
    for(const s of [-1,1]){
     put(s*2.14,1.72,-3.033,1.64,1.48,.082,glass);
     put(s*2.14,1.74,-3.1,.079,1.48,.06,cream);
     put(s*2.14,1.74,-3.1,1.67,.069,.072,cream);
     put(s*2.14,.95,-3.1,1.87,.11,.19,cream);
     put(s*2.03,4.02,-3.38,4.65,.17,.084,cream,-s*.477);
     put(s*3.77,1.91,-1.62,.065,1.21,1.63,glass);
    }
    put(0,4.08,-3.03,.91,.61,.1,glass);
    put(0,4.08,3.03,.91,.61,.1,glass);
    put(0,2.7,3.78,3,.17,1.84,tile);
    put(0,.18,3.68,3,.36,1.36,curb);
    for(const s of [-1,1]){
     put(s*1.25,1.46,4.25,.13,2.49,.13,cream);
     put(s*2.14,1.74,3.1,.079,1.48,.06,cream);
     put(s*2.14,.95,3.1,1.87,.11,.19,cream);
     put(s*2.14,1.74,3.1,1.67,.069,.072,cream);
    }
   }
   if(!town&&r<53){
    // Identical driveways and clipped hedges continue through each block.
    const corner=Math.abs(z)<11&&Math.abs(x)<12;
    if(!corner)streets.push([x-dir*4.41,.051,z+dir*2.22,1.59,.081,10.82,'#a89f8f']);
    for(let i=0;i<6;i++){
     const u=(i-2.5)*1.09;
     hedges.push([x+dir*u,.015,z-dir*3.64,.94,.86+.12*random(),.76,'#59632e',0,i*2.4]);
     if(i<2||i>3)hedges.push([x+dir*u,.04,z+dir*3.62,.89,.77,.81,'#5d7535',0,i]);
    }
    if(!corner)for(let i=0;i<17;i++)put(4.72,.43,i*.51-3.97,.096,.85,.33,'#e0d9bb');
    if(!corner)put(4.72,.53,.08,.111,.104,8.51,cream);
   }
   if(near){
    for(let i=0;i<15;i++)put(0,.15+i*.2,3.002,7.5,.018,.027,'#ae9e83');
    for(const s of [-1,1]){
     put(s*2.02,4.02,3.38,4.65,.17,.084,cream,-s*.477);
     put(s*3.72,1.58,3.04,.13,3.16,.14,cream);
     for(const k of [-1,1])put(s*2.14+k*.991,1.73,3.09,.28,1.52,.095,'#4d6059');
    }
    put(0,1.92,3.17,.82,.62,.08,glass);put(0,.095,4.53,2.09,.19,.33,curb);
    put(2.39,5.81,-1.39,.82,.16,.94,curb);
    put(1.33,.6,6.04,.1,1.2,.11,'#49413d');put(1.33,1.19,6.04,.34,.28,.53,'#854737');
    batch(unit,paint,rows,g);batch(attic,paint,ends,g);
   }
   streets.push([x,.065,z+dir*5.5,1.46,.079,4.68,curb]);
  }
  if(!town){
   streets.push([0,-.087,0,246,.166,215,'#899552']);
   const ring=add(new T.Mesh(new T.RingGeometry(4.4,10,120).rotateX(-Math.PI/2),solid(asphalt)),0,.074,0);
   ring.receiveShadow=true;ring.name='Central roundabout';
   add(new T.Mesh(new T.RingGeometry(4.13,4.47,112).rotateX(-Math.PI/2),solid(curb)),0,.091,0);
   for(let i=0;i<28;i++){
    const a=tau*i/28;
    streets.push([7*Math.sin(a),.087,7*Math.cos(a),.9,.011,.086,'#e7e2cc',0,a]);
   }
   // A 30 by 26 metre block fits four lots, two on either side.
   for(const axis of [0,1]){
    const strip=(u,v,w,d,h,c)=>streets.push([axis?u:v,h/2,axis?v:u,axis?w:d,h,axis?d:w,c]);
    const span=axis?30:26,breadth=axis?26:30;
    for(let j=-4;j<=4;j++){
     const v=j*breadth;
     if(j)strip(0,v,span*8+5,5,axis?.054:.062,asphalt);
     else for(const s of [-1,1])strip(s*(span*2+4.75),0,span*4-9.5,5,.061,asphalt);
     for(let k=-4;k<4;k++){
      const edge=!j&&(k===0||k===-1)?10.2:2.56;
      const start=k>=0?k*span+edge:k*span+2.56,end=(k+1)*span-(k>=0?2.56:edge);
      for(const s of [-1,1])strip((start+end)/2,v+s*3.23,end-start,1.44,.124,curb);
      for(let u=start+2;u<end;u+=4)strip(u,v,1.71,.089,.08,'#eee1b5');
     }
    }
   }
   for(let i=-4;i<4;i++)for(let j=-4;j<4;j++){
    for(const s of [-1,1])for(const f of [-1,1]){
     const x=i*30+15+s*5.72,z=j*26+13-f*3;
     house(Math.abs(z)===10&&Math.abs(x)<15?Math.sign(x)*10.92:x,z,f);
    }
   }
  }else{
   for(let i=-9;i<=9;i++){
    const x=i*10.8;
    if(Math.abs(i)>=3)house(x,.08,1);
    if(Math.abs(i)>=2)for(const s of [-1,1])house(x,s*19.8,s);
    for(const s of [-1,1])for(const k of [0,1,2]){
     if(i%5===2||i%5===-3||k===0&&Math.abs(i)===3)continue;
     house(x,s*(39.7+25*k),-s);
     if(k<2)house(x,s*(45.8+25*k),s);
    }
   }
   for(const s of [-1,1])for(const z of [30,55,80]){
    streets.push([0,.03,z*s,211,.06,5.6,asphalt]);
    for(const side of [-1,1])streets.push([0,.053,z*s+side*3.57,211,.106,1.51,curb]);
   }
   for(const x of [-86.4,-32.4,21.6,75.6])for(const s of [-1,1])
    streets.push([x,.026,s*66,5.24,.052,72,asphalt]);
  }

  if(hedges.length)batch(nature.plant('shrub',2),nature.leaves(),hedges).name='Garden hedges';
  batch(unit,paint,streets).name='Street grid';
  batch(unit,paint,buildings).name='Distant houses';
  batch(attic,paint,gableRows).name='Gables';
 }
 function station(night,variant){
  const standard=solid('#ffffff'),cube=new T.BoxGeometry(),steel='#475356',posts=[],lamps=[];
  for(let x=-96;x<=96;x+=12){
   const u=x+3;
   for(const z of [-8.49,-12.02]){
    posts.push([u,3.37,z,.116,6.74,.14,steel],[u,.39,z,.36,.78,.36,'#69655d']);
    for(let j=0;j<3;j++)posts.push([u,6.05+j*.12,z,.22,.064,.22,'#908776']);
   }
   posts.push([u,6.69,-10.25,.14,.16,3.75,steel],[u,5.75,-10.25,.09,1.82,.09,steel]);
   if(x%24===0){
    posts.push([u,3.61,-8.43,.69,1.51,.3,'#222a29']);
    for(let j=-1;j<=1;j++)lamps.push([u,3.62+j*.42,-8.26,.25,.25,.083,j===1?'#f45139':'#243934']);
   }
   if(x<96){
    posts.push([u+6,4.83,-10.25,12,.031,.035,steel]);
    for(let k=0;k<6;k++){
     const pitch=t=>6.6-3.4*t*(1-t),a=pitch(k/6),b=pitch((k+1)/6);
     posts.push([u+1+k*2,(a+b)/2,-10.25,2.05,.039,.033,steel,Math.atan2(b-a,2)]);
    }
   }
  }
  batch(cube,standard,posts).name='Catenary';
  batch(cube,new T.MeshBasicMaterial(),lamps);
  if(night)add(new T.PointLight('#ff4931',1.78,3.9),3,4.04,-8.06);
  if(variant!=='detail')return;
  const g=group(6.57,-4.18,3.67,4.6,true),rows=[],lit=[];
  g.name='Platform café';
  const box=(...r)=>rows.push(r),trim='#ece0bd',paint='#214849',glazing=night?'#ffb765':'#615950';
  box(0,.154,0,6.36,.3,3.56,'#a6947f');
  box(0,1.93,0,6,3.34,3.22,paint);
  box(0,3.74,0,6.69,.29,3.82,'#644337');
  box(0,3.56,0,6.44,.128,3.65,trim);
  for(const s of [-1,1]){
   const z=s*1.64;
   box(0,1.74,z,5.72,1.68,.089,glazing);
   for(let j=-4;j<=4;j++)box(j*.69,1.69,z+s*.071,.066,1.88,.11,trim);
   for(const y of [.87,2.21,2.55])box(0,y,z+s*.094,5.83,.074,.135,trim);
   box(-1.72,1.41,z+s*.14,1.21,2.22,.11,paint);
   box(-1.72,1.79,z+s*.21,.89,1.25,.045,glazing);
   box(-1.36,1.27,z+s*.26,.06,.21,.07,trim);
   box(.98,.96,z+s*.28,3.52,.13,.71,'#b47e52');
  }
  for(let i=-9;i<=9;i++){
   const c=i%2?'#b3513a':trim;
   box(i*.329,2.82,2.37,.33,.087,1.65,c,0,0,.32);
   box(i*.329,2.45,3.14,.33,.27,.072,c);
  }
  box(0,4.32,1.73,3.84,1.04,.19,paint);
  // Five-by-seven enamel lettering, including the accent on the E.
  const letters=[[15,16,16,16,16,16,15],[14,17,17,31,17,17,17],[31,16,16,30,16,16,16],[31,16,16,30,16,16,31]];
  letters.forEach((letter,i)=>letter.forEach((line,j)=>{
   for(let k=0;k<5;k++)if(line&(16>>k))lit.push([-.98+i*.56+k*.09,4.57-j*.091,1.84,.094,.096,.067,'#ffdf9b']);
  }));
  lit.push([.94,4.72,1.85,.149,.059,.06,'#ffe9c8',.6]);
  for(const x of [-1.99,.48,2.15]){
   box(x,.48,3.94,.092,.91,.091,steel);box(x,.94,3.94,1.08,.083,.85,'#9e6b3a');
   for(const s of [-1,1]){
    box(x+s*.66,.48,3.94,.43,.089,.43,paint);
    box(x+s*.84,.67,3.94,.068,.73,.45,paint);
    for(const v of [-1,1])box(x+s*.61,.22,3.94+v*.17,.07,.48,.068,steel);
   }
   box(x,.999,3.94,.4,.041,.22,trim);box(x+.19,1.085,4.17,.14,.18,.14,trim);
   box(x,2.647,2.21,.031,.44,.031,steel);
   box(x,2.465,2.21,.288,.071,.251,steel);
   lit.push([x,2.36,2.21,.17,.16,.17,night?'#ffcf84':'#d8d3bd']);
   if(night){
    const light=new T.SpotLight('#ffbf78',12.5,6,.98,.74,2);
    add(light,x,2.256,2.21,g);add(light.target,x,.94,3.64,g);
   }
  }
  batch(cube,standard,rows,g);batch(cube,new T.MeshBasicMaterial(),lit,g);
 }
 // An open light well with three shallow galleries. Split the shell by
 // side and floor so a camera inside a corridor can see across the void.
 function atrium(random){
  const pitch=2.84,edge=7.36,span=18,unit=new T.BoxGeometry();
  const weave=swatch(128,128,(x,y)=>{
   const u=x/128,v=y/128,noise=16*random()-8;
   const stripe=Math.cos(u*tau*8),bud=Math.cos(u*tau*4)+Math.cos(v*tau*3);
   const ink=(Math.abs(bud-.24)<.18||Math.abs(bud+.24)<.18?32:0)+7*stripe;
   const worn=ink+(x<=1?27:0)+noise+6*Math.sin(u*83+Math.sin(v*17));
   return [239-worn,213-worn,129-worn];
  });
  const wallpaper=solid('#ffffff',{map:weave,fog:false,emissive:'#473814'});
  const carpet=swatch(96,96,()=>{const n=30*random();return [141+n,113+n,53+n];});
  const rug=solid('#ffffff',{map:carpet,fog:false,emissive:'#2a1d07'});
  const trim=solid('#ffffff',{fog:false,emissive:'#241f0b'});
  const steady=new T.MeshBasicMaterial({color:'#fffddd',fog:false});
  const weak=steady.clone(),dark='#695031',ceiling='#d6cfaa',rail='#897650';
  const tile=unit.clone(),uv=tile.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*2,uv.getY(i)*2);
  const floor=[];
  for(let i=-9;i<9;i++)for(let j=-9;j<9;j++)floor.push([i*2+1,.029,j*2+1,2,.055,2,'#ffffff']);
  batch(tile,rug,floor).name='Worn carpet';
  for(let level=0;level<3;level++)for(let side=0;side<4;side++){
   const y=pitch*level,a=side*Math.PI/2,reach=(span+edge)*.5;
   const g=group(Math.sin(a)*reach,Math.cos(a)*reach,span,pitch,true);
   g.rotation.y=a;g.userData.enclosure=!woods;g.name='Gallery '+(level+1);
   if(woods){
    // All three floors on this side cut away together in orbit view.
    const size=new T.Vector3(side%2?span-edge:2*span,3*pitch,side%2?2*edge:span-edge);
    const middle=new T.Vector3(g.position.x,1.5*pitch,g.position.z);
    g.userData.slices=[new T.Box3().setFromCenterAndSize(middle,size)];
   }
   const parts=[],walls=[],tubes=[],short=[];
   const depth=span-edge,width=side%2?edge*2:span*2;
   const panel=(x,b,z,w,h,d,c)=>parts.push([x,y+b,z-reach,w,h,d,c]);
   const paper=(x,z,w,d)=>{
    // Place the repeated rolls on narrow leaves to preserve print scale.
    const count=Math.ceil(Math.max(w,d)/1.23);
    for(let i=0;i<count;i++){
     const u=(i+.5)/count-.5;
     walls.push([x+(w>d?w*u:0),y+pitch/2,z-reach+(w>d?0:d*u),w>d?w/count:w,pitch-.17,d>w?d/count:d,'#ffffff']);
    }
    panel(x,.145,z,w+.038,.18,d+.038,dark);
    panel(x,pitch-.24,z,w+.046,.09,d+.046,ceiling);
   };
   panel(0,pitch-.087,reach,width,.168,depth,ceiling);
   panel(0,pitch-.009,reach,width,.029,depth,'#998549');
   const open=woods&&!level&&!side;
   if(open)for(const s of [-1,1])paper(s*(width/4+1.5),span-.19,width/2-3,.3);
   else paper(0,span-.19,width,.3);
   for(let i=-2;i<=2;i++){
    const x=i*3.17;
    if(open&&!i)continue;
    paper(x+.71,edge+.62,.52,.94);
    paper(x-.61+(level%2)*.77,edge+4.11,.19,4.91);
    if((side+level+i)%2===0)paper(x+.21,edge+6.4,1.78,.23);
    for(const z of [edge+1.04,edge+4.35,edge+8.49]){
     panel(x,pitch-.19,z,1.82,.045,.61,'#9d9269');
     for(const s of [-1,1]){
      const lights=i===-1&&level===1&&z===edge+1.04?short:tubes;
      lights.push([x,y+pitch-.228,z-reach+s*.118,1.67,.044,.174,'#ffffff']);
     }
    }
   }
   for(let x=-7.29;x<=7.3;x+=1.46)panel(x,pitch-.184,reach,.028,.024,depth,rail);
   for(let z=edge;z<span;z+=1.18)panel(0,pitch-.184,z,2*edge,.024,.026,rail);
   if(level){
    panel(0,.81,edge,2*edge,.065,.072,dark);
    panel(0,.22,edge,2*edge,.054,.062,rail);
    for(let j=-20;j<=20;j++)panel(j*.365,.422,edge,.027,.8,.032,rail);
   }
   batch(tile,wallpaper,walls,g).name='Damask wallpaper';
   batch(unit,trim,parts,g);batch(unit,steady,tubes,g);
   if(short.length)batch(unit,weak,short,g).name='Failing ballast';
  }
  const roof=group(0,0,edge,3*pitch,true),panels=[],bulbs=[];
  for(let i=-5;i<5;i++)for(let j=-5;j<5;j++){
   const x=(i+.5)*edge/5,z=(j+.5)*edge/5;
   panels.push([x,3*pitch-.087,z,edge/5-.012,.18,edge/5-.012,ceiling]);
   if(i%3===0&&j%3===0)bulbs.push([x,3*pitch-.21,z,1.2,.069,.48,'#fff9d9']);
  }
  // Woods also has an overhead view. Only the centre ceiling panel
  // occludes the tree from above. In Walk the entire room stays enclosed.
  roof.userData.enclosure=!woods;
  batch(unit,trim,panels,roof);batch(unit,steady,bulbs,roof);
  // Keep a continuous backing behind the seams between tile panels.
  const liner=[[0,pitch*3+.09,0,36.4,.184,36.4,ceiling]];
  for(const s of [-1,1]){
   liner.push([s*18.08,pitch*1.5,0,.2,pitch*3+.2,36.4,dark],
    [0,pitch*1.5,s*18.08,36.4,pitch*3+.2,.2,dark]);
  }
  if(!woods)batch(unit,trim,liner).name='Atrium enclosure';
  else{
   // Back the tile seams from the inside. Leave a single ground-level
   // opening that fits the portal and the narrower shared corridors.
   const height=pitch*3,back=span+.025,gap=2.48,head=2.57;
   const shell=[[0,height+.025,0,back*2,.1,back*2,ceiling],
    [0,height/2,-back,back*2,height,.12,dark],
    [0,(height+head)/2,back,gap*2,height-head,.12,dark]];
   for(const side of [-1,1]){
    shell.push([side*back,height/2,0,.12,height,back*2,dark],
     [side*(back+gap)/2,height/2,back,back-gap,height,.12,dark],
     [side*2.77,head/2,17.81,.59,head,.5,rail]);
   }
   shell.push([0,head+.08,17.81,6.12,.18,.5,rail]);
   const backing=batch(unit,trim,shell);
   backing.name='Gallery lining';backing.userData.walkVolumes=[];
   backing.castShadow=false;
   // Keep the overhead cutaway available outside Walk.
   animate.push((time,walking)=>{backing.visible=walking;});
  }
  add(new T.PointLight('#ffedaa',27,18),0,7.49,0);
  const flicker=add(new T.PointLight('#fff5c2',12,6),-3.17,5.27,8.42);
  animate.push(t=>{
   const phase=t%7.31,fade=1-.54*Math.exp(-((phase-2.1)**2)*90)-.28*Math.exp(-((phase-2.49)**2)*116);
   weak.color.setRGB(fade,fade*.96,fade*.66);flicker.intensity=12*fade;
  });
 }
 function saguaros(random,soil,town,count){
  // Sweep a fluted section around each elbow and round off the growing tip.
  const ribbed=arm=>{
   const curve=new T.CatmullRomCurve3((arm?
    [[0,0,0],[.3,.013,0],[.54,.14,0],[.644,.41,0],[.66,.76,0],[.66,1.22,0]]:
    [[0,-.12,0],[0,.6,0],[.042,1.65,0],[.012,2.8,0]]).map(p=>new T.Vector3(...p)));
   const geo=new T.TubeGeometry(curve,24,1,40,false),p=geo.attributes.position;
   for(let k=0;k<=24;k++){
    const t=k/24,centre=curve.getPointAt(t);
    const tip=Math.sqrt(Math.max(.0001,1-Math.max(0,(t-.86)/.14)**2));
    for(let j=0;j<=40;j++){
     const i=k*41+j,r=(arm?.139:.224)*tip*(.92+.1*Math.sin(t*4)+.095*Math.cos(j*Math.PI*.5));
     p.setXYZ(i,centre.x+r*(p.getX(i)-centre.x),centre.y+r*(p.getY(i)-centre.y),centre.z+r*(p.getZ(i)-centre.z));
    }
   }
   geo.computeVertexNormals();return geo;
  };
  const main=[],arms=[],tips=[],spines=[],material=solid('#ffffff');
  for(let i=0;i<count;i++){
   const angle=i*2.4,r=4.85+random()**1.6*34,x=Math.sin(angle)*r,z=Math.cos(angle)*r;
   if(town&&Math.abs(x)<14)continue;
   const h=.49+random()*1.03,y=soil(x,z).height,s=.57+.43*h,c=i%2?'#507453':'#63814d';
   main.push([x,y,z,s,h,s,c,0,angle]);
   for(let j=0;j<i%3+1;j++){
    const a=angle+j*2.74,b=h*(.66+random()*.87),stretch=h*(.68+random()*.68);
    arms.push([x,y+b,z,s,stretch,s,c,0,a]);
    if(random()>.55)continue;
    const u=x+Math.cos(a)*.66*s,v=z-Math.sin(a)*.66*s;
    for(let n=0;n<6;n++){
     const f=tau*n/6;
     tips.push([u+.035*Math.cos(f),y+b+stretch*1.22,v+.035*Math.sin(f),.027,.075,.042,i%3?'#ffd067':'#ed6742',-.6,f]);
    }
   }
   if(r<14)for(let j=1;j<=15;j++)for(let k=0;k<10;k++){
    const t=j/17,a=angle+tau*k/10;
    spines.push([x+(.226*Math.sin(a)+.021)*s,y+2.65*h*t,z+.226*s*Math.cos(a),.009,.059,.009,'#d5bf7c',0,a,1.01]);
   }
  }
  if(main.length){
   const trunks=batch(ribbed(false),material,main);
   trunks.name='Fluted saguaro';trunks.userData.walkKind='post';
  }
  if(arms.length){
   const limbs=batch(ribbed(true),material,arms);
   limbs.name='Saguaro arms';limbs.userData.walkPart=limbs.name;
   limbs.userData.walkVolumes=arms.flatMap(([x,y,z,w,h,,,a])=>[
    [x+.31*w*Math.cos(a),y-.12*h,z-.31*w*Math.sin(a),.8*w,.39*h,.28*w,'post',a],
    [x+.64*w*Math.cos(a),y+.09*h,z-.64*w*Math.sin(a),.28*w,1.13*h,.28*w,'post']
   ]);
  }
  if(tips.length)batch(new T.SphereGeometry(1,8,6),material,tips);
  if(spines.length)batch(new T.ConeGeometry(1,1,4),material,spines);
 }
 function district(place,variant,random,soil,night){
  const groups=new Map(),wood='#835539',stone='#938574',rust='#925337',iron='#465055';
  let parent=root;
  function section(x,z,w,h,wall=false){
   parent=group(x,z,w,h,wall);
  }
  function piece(type,x,y,z,w,h,d,c,rz=0,ry=0,rx=0){
   if(!groups.has(parent))groups.set(parent,new Map());
   const parts=groups.get(parent);
   if(!parts.has(type))parts.set(type,[]);
   parts.get(type).push([x-parent.position.x,y,z-parent.position.z,w,h,d,c,rz,ry,rx]);
  }
  const box=(...a)=>piece('box',...a),post=(...a)=>piece('post',...a),
   glow=(...a)=>piece('light',...a),rock=(...a)=>piece('rock',...a);
  // Members are specified by their end points so braces, pipes and
  // crossarms still meet after rotating or scaling the parent assembly.
  const member=(a,b,r,colour,type='post')=>{
   const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],length=Math.hypot(dx,dy,dz);
   if(length<.00001)return;
   piece(type,a[0]+dx/2,a[1]+dy/2,a[2]+dz/2,r,length,r,colour,-Math.asin(dx/length),0,Math.atan2(dz,dy));
  };
  const steel='#46535a',alloy='#8d9c9b',brass='#a78245';
  function road(x,z,w,l){
   piece('tarmac',x,.031,z,w,.09,l,'#404449');
   for(const s of [-1,1]){
    box(x+s*(w/2-.26),.083,z,.095,.014,l,'#d6ccaa');
    piece('tarmac',x+s*(w/2+.19),.007,z,.38,.092,l,'#857565');
    for(let j=-68;j<=68;j+=8){
     const u=x+s*(w/2+.16);
     post(u,.39,j,.05,.78,.05,'#c3c6b6');
     piece('band',u,.68,j,.052,.12,.052,'#262e32');
     glow(u,.71,j,.089,.045,.11,s>0?'#ffe3a1':'#ff7d5d');
    }
   }
   for(let j=-l/2+1.25;j<l/2;j+=5)box(x,.084,z+j,.12,.016,2.5,'#eedba1');
  }
  function lamp(x,z,turn=0){
   const u=x-1.5*Math.cos(turn),v=z+1.5*Math.sin(turn);
   piece('taper',x,2.56,z,.107,5.12,.107,steel);
   for(const [y,r,h] of [[.081,.24,.16],[.39,.152,.52],[.67,.16,.072],[.74,.117,.052],[4.8,.091,.109],[5.09,.1,.1]])
    piece('band',x,y,z,r,h,r,y===.67?brass:steel);
   piece('arm',x,5.08,z,1,1,1,steel,0,turn);
   member([x,4.82,z],[x+(u-x)*.62,5.57,z+(v-z)*.62],.023,alloy);
   piece('dome',u,5.59,v,.485,.148,.236,steel,0,turn);
   piece('lens',u,5.479,v,.383,.077,.194,night?'#ffe2a4':'#c7d7ce',0,turn);
   if(night&&Math.abs(z)<15){
    const l=new T.SpotLight('#ffc27a',39,12,1.12,.39,2);
    add(l,u-x,5.36,v-z,parent);add(l.target,u-x,0,v-z,parent);
   }
  }
  function utility(x,z,j){
   const oak=j%3?'#614c3b':'#6d5542',ceramic='#aebdb2';
   piece('taper',x,3.51,z,.17,7.22,.17,oak);
   for(const y of [.29,4.14,5.22,6.41,6.64,7.08])piece('band',x,y,z,.177-.009*y,.092,.177-.009*y,steel);
   for(const s of [-1,1]){
    box(x,6.48,z+s*.145,2.95,.173,.115,oak);
    member([x,5.26,z+s*.12],[x+s*1.18,6.48,z+s*.12],.036,steel);
    box(x+s*.82,6.48,z,.07,.084,.47,alloy);
   }
   for(const offset of [-1.25,0,1.25]){
    const y=offset?6.52:7.11;
    post(x+offset,y+.185,z,.037,.37,.037,steel);
    for(let i=0;i<4;i++)piece('band',x+offset,y+.13+.067*i,z,.11-i*.011,.047,.11-i*.011,ceramic);
    if(j<7)piece('wire',x+offset,y+.37,z,1,1,1,'#252632');
   }
   if(j%3===0){
    const u=x+.33;
    post(u,4.55,z,.274,.85,.274,alloy);
    for(const y of [4.12,4.25,4.83,5])piece('band',u,y,z,.31,.044,.31,steel);
    for(const s of [-1,1]){
     post(u+s*.127,5.09,z,.052,.21,.052,ceramic);
     member([u+s*.127,5.19,z],[x+s*1.25,6.89,z],.018,steel);
    }
    box(x+.158,2.2,z,.24,.44,.38,alloy);
    member([x+.18,2.36,z],[x+.18,4.2,z],.029,steel);
   }
  }
  function tombHall(){
   const wall='#615546',floor='#534e49',lamp='#ff9a3b';
   parent=root;
   for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
    const x=i*3.2,z=j*3.2;
    if(i||j)box(x,.025,z,3.19,.05,3.19,floor);
    if(Math.abs(i)<2&&Math.abs(j)<2)continue;
    glow(x,9.86,z,.36,.06,2.14,lamp);
   }
   for(let j=-3;j<=3;j++){
    section(0,j*6.4,22,10,true);
    box(0,10,j*6.4,42,.2,6.4,wall);
    for(let k=-16;k<=16;k+=3.2)box(k,9.84,j*6.4,.06,.15,6.4,floor);
   }
   for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
    const x=i*6.4,z=j*6.4,r=Math.hypot(x,z);
    if(r<16)continue;
    section(x,z,4,10,true);
    const side=Math.abs(i)===3||Math.abs(j)<3&&random()<.48;
    const w=side?.42:6.53,d=side?6.53:.42;
    box(x,5,z,w,10,d,wall);box(x,.15,z,w+.13,.3,d+.13,floor);

   }
   {
    for(const s of [-1,1])for(let j=-2;j<=2;j++){
     const x=s*6.4,z=j*5.2;
     section(x,z,1.4,10,true);
     post(x,5,z,.53,10,.53,'#813d2b');
     for(const y of [.35,8.5,9.3])box(x,y,z,1.55,.55,1.55,stone);
     box(x,9.65,z,1.25,.65,5.25,wood);
     post(x-s,2,z,.21,4,.21,'#8a7341');
     glow(x-s,4,z,.48,.72,.48,lamp);
     // Stone guardians and bronze lamp stands line a sunken processional aisle.
     box(x-s*2,.35,z,1.3,.7,1.2,stone);
     post(x-s*2,1.5,z,.42,1.7,.42,'#756656');
     rock(x-s*2,2.68,z,.38,.5,.38,stone);
     box(x-s*2,3.1,z,.93,.22,.84,iron);
    }
    section(0,-11,4,6,true);
    for(let i=0;i<6;i++)box(0,.18*i,-9-i*.5,7-i*.35,.36,.64,stone);
    for(const [y,w,h] of [[1.3,4.9,.44],[2,4.5,1.2],[2.77,4.9,.33],[3.07,4.5,.35]])
     box(0,y,-12,w,h,2.25,'#66402d');
    for(const x of [-1.7,-.9,.9,1.7])box(x,2,-12,.13,1.58,2.31,'#b49353');
   }
   add(new T.PointLight(lamp,72,24),0,7,1);
  }
  function ruin(x,z,w,levels,angle,palette,vines){
   const cs=Math.cos(angle),sn=Math.sin(angle),base=soil(x,z).height;
   section(x,z,w*.68,levels*3.1,true);
   const brick=(u,y,v,width,height,depth,color,roll=0)=>box(x+u*cs+v*sn,y+base,z-u*sn+v*cs,width,height,depth,color,roll,angle);
   const n=Math.round(w/1.15);
   // Uneven courses, window voids, lintels, return walls and collapsed floors.
   for(let i=0;i<n;i++){
    const u=(i-n/2+.5)*1.15,rows=Math.floor((.38+.6*random())*levels*6);
    for(let k=0;k<rows;k++){
     if(i%3===1&&k%6>=1&&k%6<=4)continue;
     brick(u+.08*(k%2),.245+.5*k,0,1.135,.48,.82,palette[(k+i)%3]);
     if(i===0||i===n-1)for(let l=1;l<4&&k<rows-l;l++)brick(u,.25+.5*k,l,1.06,.475,.96,palette[k%3]);
    }
    if(i%3===0)brick(u,.5*rows,.12,1.38,.28,1.1,palette[1],.11*(random()-.5));
    if(vines)for(let j=0;j<5;j++)rock(x+u*cs+.65*sn,base+rows*.5-j*.5,z-u*sn+.65*cs,.46,.69,.24,j%2?'#476639':'#628246');
   }
   for(let j=0;j<12;j++)brick((random()-.5)*w,.15+random()*.32,random()*3.3,1.14,.45,.85,palette[j%3],random()*.7);
  }
  if(place==='ruins'){
   if(variant==='tomb')tombHall();
   else if(variant!=='pillars'){
    const wild=variant==='jungle',dry=variant==='desert';
    const stonework=dry?['#c4996b','#d2ae7a','#b9865b']:wild?['#555e48','#707d59','#938c69']:['#908377','#776d66','#a79f8d'];
    for(let j=0;j<11;j++){
     const a=j*2.4,r=j<4?10:17+j*.46;
     ruin(Math.sin(a)*r,-Math.cos(a)*r,7+random()*4,2+j%3,-a,stonework,wild);
    }
    if(dry||wild){
     section(-9,-19,9,10,true);
     for(let j=0;j<11;j++)box(-9,j*.73,-19,17-j,1,16-j,stonework[j%3]);
    }
   }
  }
  if(place==='city'&&variant!=='square'){
   const parking=variant==='parking',park=motorPool(T,night);
   for(const sign of [-1,1]){
    // Only the vehicles can obstruct the camera. Keep the asphalt in place.
    parent=root;
    piece('tarmac',sign*4.59,.17,0,4.02,.055,10.4,'#45494a');
    for(let j=-2;j<=2;j++){
     if(parking)piece('panel',4.59*sign,.204,j*2.4,3.99,.012,.08,'#ede8cc');
     else piece('panel',4.59*sign,.204,j*2.4,.09,.012,1.15,'#fbefcf');
    }
    for(const z of parking?[-3.6,1.2]:[-2.65,2.5]){
     const x=sign*(parking?4.59:5.56),a=parking?sign*Math.PI/2:sign<0?Math.PI:0;
     const body=z<0?sign<0?'#954835':'#506875':sign<0?'#31515c':'#c3c3b8';
     section(x,z,1.94,1.72);parent.name='Parked car';
     park(parent,a,body,z>0);
    }
   }
  }
  if(place==='west'){
   for(let j=0;j<14;j++){
    const a=j*2.4,x=46*Math.sin(a),z=46*Math.cos(a),h=6+random()*13;
    for(let i=0;i<7;i++)piece('butte',x,h*i/7,z,9-i*.74,h/6,7-i*.56,i%3?'#ac694e':'#c17e57');
   }
   if(variant==='town')for(const s of [-1,1])for(let j=-3;j<=3;j++){
    const x=s*10,z=j*6.9,h=4+random()*2;
    section(x,z,4.3,h+1,true);
    const c=['#89462f','#be935d','#718082','#9c7d5f'][j+3&3];
    box(x,h/2,z,5.6,h,6.42,c);
    box(x-s*2.8,h*.57,z,.27,h*1.14,6.6,wood);
    box(x-s*3,h*.93,z,.22,.91,5.24,'#e4c792');
    box(x-s*3.8,2.91,z,2.47,.19,6.74,'#584739',0,s*.12);
    box(x-s*3.8,.2,z,2.44,.4,6.68,wood);
    for(const v of [-2.86,2.86])box(x-s*4.8,1.62,z+v,.16,2.65,.16,wood);
    for(const v of [-2,0,2]){
     box(x-s*2.98,1.51,z+v,.16,v?1.36:2.4,1.36,v?'#253034':'#392417');
     if(v)box(x-s*3.08,1.5,z+v,.1,.08,1.36,c);
    }
   }
   saguaros(random,soil,variant==='town',42);
  }
  if(place==='waste'){
   const large=variant==='refinery',paint='#bd8133',dark='#27383b',zinc='#a8aea2',concrete='#75776a';
   const panel=(...args)=>piece('panel',...args);
   const pipe=(x,y,z,r,h,c)=>piece('post',x,y,z,r,h,r,c);
   const ring=(x,y,z,r,h,c)=>piece('band',x,y,z,r,h,r,c);
   const stud=(x,y,z,r,h,c)=>piece('stud',x,y,z,r,h,r,c);
   function stack(x,z,h){
    section(x,z,1.72,h+2);parent.name='Flue stack';
    pipe(x,1.43,z,1.14,4.9,concrete);
    piece('taper',x,h*.5,z,.89,h,.89,'#865747');
    for(let i=0;i<5;i++)ring(x,h-i*.93-.48,z,.59+.024*i,.94,i%2?'#b18972':'#874030');
    ring(x,h+.072,z,.65,.16,steel);ring(x,h+.16,z,.49,.043,'#1e2120');
    for(const cy of [h-4.97,h-9.3]){
     ring(x,cy,z,1.07,.135,dark);
     piece('hoop',x,cy+.69,z,1,.92,1,paint);
     for(let k=0;k<8;k++)stud(x+Math.cos(k*tau/8),cy+.33,z+Math.sin(k*tau/8),.021,.7,paint);
    }
    glow(x+.55,h+.16,z,.12,.14,.12,'#ff4d29');
   }
   function mill(x,z,bays,h){
    const w=bays*2.36;
    section(x,z,w*.58,h+3,true);parent.name='Treatment hall';
    panel(x,.12,z,w+.72,2.25,6.62,concrete);
    panel(x,h*.5+.51,z,w,h-.7,6,'#755448');
    for(const side of [-1,1]){
     panel(x,h+.65,z+side*1.59,w+.73,.22,3.53,steel,0,0,side*.31);
     for(let i=0;i<=bays;i++){
      const u=x+i*2.36-w/2;
      panel(u,h*.5,z+side*3.08,.2,h+.25,.23,concrete);
      if(i===bays)continue;
      const cx=u+1.18,cz=z+side*3.055;
      if(i===1||i===bays-2){
       panel(cx,2.03,cz,2.09,3.59,.15,dark);
       for(let k=0;k<9;k++)panel(cx,.59+k*.35,cz+.104*side,2.03,.04,.063,iron);
       panel(cx,3.96,cz+.28*side,2.4,.116,.79,steel);
      }else for(let j=0;j<6;j++)panel(cx,1.59+.356*j,cz,1.96,.206,.19,steel,-.035);
      panel(cx,5.26,cz,2.1,1.84,.081,dark);
      for(let l=0;l<4;l++)for(let row=0;row<3;row++){
       if(random()<.19)continue;
       const lit=random()<(large?.05:.25);
       piece(lit?'light':'panel',cx-.75+l*.5,4.68+row*.57,cz+side*.051,.445,.5,.038,lit?'#e09e4a':random()<.34?'#a8ad87':'#53696a');
      }
      if(h>7.6)for(let k=0;k<7;k++)panel(cx-.92+k*.303,(h+6.4)*.5,cz,.055,h-6.4,.105,iron);
     }
     panel(x,4.15,z+side*3.42,w+.5,.128,.99,steel);
     for(const y of [4.65,5.13])panel(x,y,z+side*3.82,w+.4,.05,.05,paint);
     for(let i=0;i<=bays;i++)panel(x-w/2+2.36*i,4.68,z+side*3.82,.05,.96,.05,paint);
     for(let i=-2;i<=2;i++)member([x+i*2.25,3.52,z+side*3],[x+i*2.25,4.09,z+side*3.82],.055,dark,'stud');
     for(let j=0;j<3;j++)panel(x+side*w*.495,h+.25+j*.33,z,.18,.36,5-j*2,'#674b40');
    }
    for(let i=0;i<bays;i++){
     const u=x-w*.5+1.18+2.36*i;
     panel(u,h+1.28,z,1.68,.69,1.94,iron);
     for(let k=-2;k<=2;k++)panel(u,h+1.33,z+k*.344,1.77,.76,.06,alloy);
     if(i%2===1)pipe(u,h+2.35,z,.23,1.88,zinc);
    }
   }
   function vessel(x,z,r,h,shade){
    const deck=h+.33;
    section(x,z,r+.7,deck+1.4);parent.name='Storage tank';
    ring(x,-.13,z,r+.29,2.14,concrete);
    pipe(x,(deck+.84)*.5,z,r,deck-.84,shade);
    piece('dome',x,deck,z,r,.52,r,shade);
    for(let i=0;i<6;i++)ring(x,.92+(deck-.92)*i/5,z,r+.057,i%5?.085:.2,i%5?steel:rust);
    ring(x,deck+.57,z,.46,.19,steel);ring(x,deck+.72,z,.34,.18,paint);
    for(let k=0;k<12;k++)stud(x+.94*r*Math.cos(tau*k/12),deck+.42,z+.94*r*Math.sin(tau*k/12),.023,.93,paint);
    for(const y of [.49,.87])piece('hoop',x,deck+y,z,.94*r,1,.94*r,paint);
    const front=z+r+.19;
    for(const s of [-1,1])stud(x+s*.239,(deck+1)*.5,front,.033,deck+.91,steel);
    for(let i=0;i<deck+.55;i+=.31)member([x-.24,.42+i,front],[x+.24,.42+i,front],.022,zinc,'stud');
    for(let y=2;y<deck+.58;y+=.93)piece('hoop',x,y,front,.419,1,.394,iron);
    panel(x+r*.49,deck-.98,z+r*.898,.55,.7,.09,'#eab341',.785,-.51);
    panel(x+r*.51,deck-.98,z+r*.939,.238,.234,.089,dark,.785,-.51);
    pipe(x-r*.8,deck*.45,z+r*.72,.084,deck+.28,rust);
   }
   // Choose outfalls on submerged ground. The same elbow fits every
   // straight run and turns the flow down into the lagoon.
   function outlet(x,z,y,tx,tz,r){
    let target=null;
    for(let k=0;k<160;k++){
     const a=k*2.4,d=k*.029,u=tx+d*Math.sin(a),v=tz+d*Math.cos(a);
     if(soil(u,v).height<-.23){target=[u,v];break;}
    }
    if(!target)return;
    const [u,v]=target,L=Math.hypot(u-x,v-z),dx=(u-x)/L,dz=(v-z)/L,turn=Math.atan2(-dz,dx),bend=2.36*r;
    section((x+u)/2,(z+v)/2,L*.45,y+1);parent.name='Flanged outfall';
    const span=(a,b,w,c)=>member([x+dx*a,y,z+dz*a],[x+dx*b,y,z+dz*b],w,c);
    span(0,L-bend,r,rust);
    piece('elbow',u,y-bend,v,bend,bend,bend,rust,0,turn);
    const lip=.65;
    pipe(u,(lip+y-bend)*.5,v,r,y-bend-lip,rust);
    ring(u,lip,v,1.17*r,.092,steel);
    piece('drain',u,.264,v,r*.78,.81,r*.78,'#bded59');
    for(const f of [.44,.82]){
     const offset=(L-bend)*f;
     span(offset-.088,offset+.088,1.35*r,steel);
     span(offset-.018,offset+.018,1.37*r,paint);
     for(let i=0;i<8;i++){
      const off=1.188*r*Math.sin(tau*i/8),rise=1.188*r*Math.cos(tau*i/8);
      const pt=s=>[x+dx*s-dz*off,y+rise,z+dz*s+dx*off];
      member(pt(offset-.115),pt(offset+.115),.033,alloy,'stud');
     }
    }
    for(let i=2.5;i<L-bend-.2;i+=3.4){
     const px=x+dx*i,pz=z+dz*i,foot=soil(px,pz).height;
     panel(px,(y+foot-r)/2,pz,.18,y-foot-r,.31,steel,0,turn);
     panel(px,y-r,pz,.39,.15,.91,concrete,0,turn);
    }
    const valve=(L-bend)*.62,vx=x+dx*valve,vz=z+dz*valve;
    pipe(vx,y+.334,vz,.061,.65,steel);
    piece('hoop',vx,y+.655,vz,.39,1.8,.39,'#d34222');
    for(let j=0;j<3;j++)member([vx-.38*Math.sin(j),y+.65,vz-.38*Math.cos(j)],[vx+.38*Math.sin(j),y+.65,vz+.38*Math.cos(j)],.02,paint,'stud');
   }
   mill(-8,-13.7,6,large?10.4:7.1);
   mill(7.8,-14.8,5,large?9.3:7.3);
   stack(-12.5,-18,large?24:16);
   stack(-9.6,-18,large?19:13);
   stack(5.2,-19,large?23:16);
   for(const side of [-1,1]){
    vessel(side*10,-5.4,1.97,large?8.7:5.3,side===1?'#637676':'#ab8a5e');
    vessel(side*13.9,-3.2,1.6,large?6.1:4.3,'#994e34');
    vessel(side*12.1,5.9,2.26,large?7.8:3.68,'#75786e');
    outlet(side*10,-5.4,2.44,side*5.52,-2.42,.31);
    outlet(side*12.1,5.9,1.85,side*5.13,3.24,.23);
    section(side*12,0,1.5,4);
    for(const y of [1.42,1.93,2.55])member([side*10,y,-10.84],[side*10,y,-6.2],.15,rust);
    if(large){
     const towerX=side*(woods?23.1:18.7);
     section(towerX,5.2,4.5,11);
     piece('cooler',towerX,-.37,5.2,4.27,11.4,4.27,'#927e6c');
     ring(towerX,11.03,5.2,2.92,.22,concrete);
    }
   }
   section(0,-11.1,3,6);
   for(let k=0;k<3;k++)member([-2,4.65+.39*k,-11.1],[4,4.65+.39*k,-11.1],.16,k===2?rust:zinc);
   for(let k=-1;k<=3;k++){
    panel(k,2.13,-11.1,.17,4.6,.26,iron);
    panel(k,4.39,-11.1,.55,.21,1.15,iron);
   }
   // Emit only above submerged ground, including the smaller tributaries.
   const vents=[],clock={value:0};
   for(let i=0;i<2500&&vents.length<(compact?220:480);i++){
    const x=random()*32-16,z=random()*32-16;
    if(soil(x,z).height<-.105)vents.push([x,-.048,z]);
   }
   if(vents.length){
    add(nature.plume('acid',vents,clock)).name='Acid bubbles and vapour';
    animate.push(t=>clock.value=t);
   }
   add(new T.PointLight('#b0ff32',13,12),3,.8,2);
  }
  if(place==='apocalypse'){
   const rubble=['#696661','#545655','#89817a'];
   for(let j=0;j<24;j++){
    const a=j*2.4,r=12+Math.floor(j/6)*12,x=Math.sin(a)*r,z=Math.cos(a)*r;
    if(j<6){
     // Torn masonry is a single pierced skin. Each bay breaks at a
     // different floor, leaving the lintels and steel visible from inside.
     section(x,z,5.6,11,true);parent.name='Fractured tenement';
     const angle=a+.64*(random()-.5),cs=Math.cos(angle),sn=Math.sin(angle),base=soil(x,z).height;
     const at=(u,y,v)=>[x+u*cs+v*sn,base+y,z-u*sn+v*cs];
     const slab=(u,y,v,w,h,d,c)=>piece('panel',...at(u,y,v),w,h,d,c,0,angle);
     const face=new T.Shape(),slope=j%2===0?1:-1;
     face.moveTo(-4.5,-1);face.lineTo(4.5,-1);
     for(let bay=1;bay>=-1;bay--){
      const u=bay*3,n=[[2,3,1],[2,1,2],[1,2,3],[3,3,2],[3,1,1],[1,2,4]][j][bay+1];
      for(let m=0;m<=12;m++){
       const edge=u+1.5-m*.25,y=2.65*n+.14+random()*.49;
       face.lineTo(edge,y);
       if(random()<.31){
        const tilt=random()-.5;
        member(at(edge,y-.1,0),at(edge+tilt*.21,y+.51,0),.026,rust,'stud');
        member(at(edge+tilt*.21,y+.51,0),at(edge+tilt,y+.64+random()*.5,.13),.025,rust,'stud');
       }
      }
      for(let k=0;k<n;k++){
       const y=k*2.65,door=!k&&(!bay||j===1),lo=door?-.04:y+.65,hi=y+2.3;
       const hole=new T.Path();
       hole.moveTo(u-.88,lo);
       hole.lineTo(u-.88,hi-.27);
       if(j===1||j===4)hole.quadraticCurveTo(u,hi+.25,u+.88,hi-.27);
       else{
        hole.lineTo(u-.88,hi);hole.lineTo(u+.88,hi);
       }
       const damage=random()>.55;
       if(damage){
        hole.lineTo(u+.86,y+1.54);hole.lineTo(u+1.18,y+1.25);
        hole.lineTo(u+1.11,y+1.17);hole.lineTo(u+1.26,y+.91);
       }
       hole.lineTo(u+.88,lo);hole.closePath();
       face.holes.push(hole);
       slab(u,hi+.085,0,2.12,.15,.49,'#aaa294');
       if(!door&&j%2===1&&k===1){
        slab(u,lo-.17,-.53,2.31,.14,1.04,'#635e56');
        for(let p=-4;p<=4;p++)member(at(u+p*.26,lo-.14,-.93),at(u+p*.26,lo+.58,-.93),.021,iron,'stud');
        slab(u,lo+.58,-.93,2.14,.06,.05,rust);
       }
       if(!door)slab(u,lo-.05,-.15,1.96,.1,.36,'#827a6c');
       if(random()<.68){
        slab(u-.8,hi-.72,0,.09,1.47,.11,iron);
        slab(u-.18,hi-.16,0,.06,.36,.08,rust);
        slab(u,hi-.36,0,1.7,.048,.07,iron);
       }
       if(k||j%2)slab(u,y,1.55,3,.16,3.04,rubble[j%3]);
       if(bay===slope)slab(u+slope*1.32,y+1.21,1.6,.3,2.74,3.21,rubble[(j+1)%3]);
      }
     }
     face.closePath();
     const shell=new T.ExtrudeGeometry(face,{depth:.34,bevelThickness:.022,bevelSize:.017,bevelSegments:1});
     const wall=solid(['#6f6862','#925848','#8c8276','#827b68','#a18a70','#5e6263'][j]);wall.userData.mineral=true;
     const fragment=add(new T.Mesh(shell.translate(0,0,-.17),wall),0,base,0,parent);
     fragment.rotation.y=angle;fragment.castShadow=fragment.receiveShadow=true;
     for(let m=0;m<13;m++){
      const t=m/12,wire=f=>at(-4+8*f,3.1-5*f*(1-f),-.37-.42*Math.sin(Math.PI*f));
      if(m<12)member(wire(t),wire(t+1/12),.023,'#282426','stud');
      const w=.29+random()*.61;
      rock(...at(random()*9-4.5,.07,-.45-random()*2),w,w*random(),.73*w,rubble[m%3],random(),a+random());
     }
     continue;
    }
    // Each bay carries the storeys above it. A broken wing steps back to
    // an intact lift core, leaving exposed columns and ragged roof lines.
    const floors=5+Math.floor(random()*10),rise=2.98,base=soil(x,z).height;
    const angle=a+.29*(random()-.5),c=Math.cos(angle),s=Math.sin(angle);
    const at=(u,y,v)=>[x+u*c+v*s,base+y,z-u*s+v*c];
    const slab=(u,y,v,w,h,d,colour)=>piece('panel',...at(u,y,v),w,h,d,colour,0,angle);
    section(x,z,5.3,rise*floors+4,true);parent.name='Broken high-rise';
    const H=rise*floors,concrete=rubble[j%3],trim='#9a9687';
    slab(0,H*.5-.42,.75,2.33,H+3,3.3,'#4a5152');
    slab(0,H+1.12,.75,2.62,.22,3.59,trim);
    if(j%3===0){
     member(at(0,H+1,.7),at(0,H+5.7,.7),.068,iron,'stud');
     for(let k=0;k<4;k++)member(at(-1,H+4+k*.45,.7),at(1,H+4+k*.45,.7),.04,iron,'stud');
    }
    for(const wing of [-1,0,1]){
     const u=wing*2.98,count=wing?floors-1-Math.floor(random()*(floors*.42)):floors;
     for(let k=0;k<=count;k++){
      const y=rise*k,edge=k===count;
      slab(u,y,-.08,2.98,.24,6.24,concrete);
      if(edge){
       for(let i=0;i<5;i++){
        const t=u+i*.54-1.08,h=.24+random()*.79;
        slab(t,y+.1+h/2,-2.89,.53,h,.35,concrete);
        member(at(t,y+.14,-2.89),at(t+random()*.49,y+h+.49,-2.83),.032,rust,'stud');
       }
       break;
      }
      if(k%3===0)slab(u,y+1.42,2.77,2.94,2.84,.32,concrete);
      for(const dir of [-1,1]){
       const v=dir*2.82;
       slab(u-1.35,y+1.5,v,.28,3,.31,concrete);
       if(wing===1)slab(u+1.35,y+1.5,v,.28,3,.31,concrete);
      }
      if(random()<.74){
       slab(u,y+.47,-2.86,2.77,.74,.23,concrete);
       slab(u,y+.854,-2.86,2.85,.078,.32,trim);
       for(const side of [-1,1]){
        if(random()<.54)slab(u+side*.635,y+1.875,-2.83,1.215,1.947,.064,random()<.04?'#a68c65':'#26383e');
        slab(u+side*.626,y+1.875,-2.93,.053,2.02,.08,iron);
       }
      }
      if(wing&&random()<.52)slab(wing*4.27,y+1.49,0,.29,2.81,5.42,concrete);
     }
    }
   }
  }
  if(place==='liminal'){
   if(variant==='backrooms')atrium(random);
   else if(variant==='suburbs'){
    neighbourhood(false,random,night);
    for(let j=0;j<4;j++){
     const a=Math.PI*(.25+j*.5);
     section(10.38*Math.sin(a),10.38*Math.cos(a),1.1,6);
     lamp(parent.position.x,parent.position.z,a-Math.PI/2);
    }
   }else{
    road(-6,0,6.4,woods?15.6/.43:155);
    for(let j=-7;j<=7;j++){
     const z=j*10;
     section(-2.12,z,1.5,6);parent.name='East verge lamps';lamp(-2.12,z);
     section(-10.48,z,1.7,8);parent.name='West verge power lines';utility(-10.48,z,j);
    }
   }
  }
  if(place==='cave'&&variant==='mine'){
   // Keep the gallery clear of the tree, main stairs and ore line.
   for(const z of [-4.65,0,4.65]){
    section(0,z,6,8,true);
    for(const side of [-1,1]){
     const x=side*5.34;
     if(!z&&side<0)continue;
     box(x,3.6,z,.44,7.3,.49,wood);
     box(x-side*.71,6.45,z,.38,2.1,.4,wood,-side*.78);
     for(const y of [.32,5.96,7])box(x,y,z,.476,.145,.527,iron);
    }
    box(z?0:-.74,7.4,z,z?11.5:12.9,.54,.52,wood);
    box(-3,6.99,z,.11,.46,.115,iron);
    glow(-3,6.69,z,.29,.42,.29,'#ffe4ac');
    for(const y of [6.48,6.91])box(-3,y,z,.39,.063,.39,iron);
   }
   section(-9.7,0,3,6,true);parent.name='Ore gallery';
   // Recessed stone returns meet the cavern lining at the west opening.
   // The rails run through the opening, around a bend and into darkness.
   const rim=new T.Shape();
   rim.moveTo(-6.6,-.2);rim.lineTo(-6.6,7.6);rim.lineTo(6.6,7.6);
   rim.lineTo(6.6,-.2);rim.lineTo(1.39,-.2);rim.lineTo(1.39,2.28);
   rim.bezierCurveTo(1.39,3.66,-1.39,3.66,-1.39,2.28);
   rim.lineTo(-1.39,-.2);rim.closePath();
   const shell=new T.ExtrudeGeometry(rim,{depth:4.32,curveSegments:22,bevelSize:.085,bevelThickness:.09,bevelSegments:4});
   shell.rotateY(-Math.PI/2);
   const slate=solid('#615042');slate.userData.mineral=true;
   const arch=add(new T.Mesh(shell,slate),2.57,0,0,parent);
   arch.name='Ore tunnel arch';arch.castShadow=arch.receiveShadow=true;
   arch.userData.walkVolumes=[-1,1].map(sign=>[.4,0,sign*3.97,4.38,6,5.24,'box']);
   for(const side of [-1,1]){
    for(let i=0;i<36;i++){
     const y=i%6,z=(i/6|0),ledge=random()*.54;
     rock(-7.23+ledge,y*1.13+.43,side*(2.23+z*.87+random()*.3),
      .32+random()*.39,.65+random()*.53,.66+random()*.21,i%3?'#6a5643':'#483c35',random()-.5,random());
    }
    box(-13.24,1.48,side*1.49,4.1,3.61,.4,'#302725');
   }
   box(-13.22,3.31,0,4.3,.37,3.4,'#302725');
   box(-15.12,1.49,0,.35,3.62,3.35,'#1b1618');
   box(-10.61,-.12,0,9.1,.225,3.1,'#392d27');
   for(let i=0;i<5;i++){
    const x=-6.91-i*1.89;
    for(const side of [-1,1]){
     box(x,1.38,side*1.197,.29,2.84,.26,wood);
     box(x,2.48,side*.946,.25,.85,.173,wood,0,0,-side*.748);
     for(const y of [.27,2.32,2.68])box(x,y,side*1.197,.32,.139,.294,iron);
    }
    box(x,2.92,0,.33,.3,2.96,wood);
    box(x,2.72,0,.2,.097,.31,iron);
    glow(x,2.57,0,.15,.23,.16,'#ffc671');
   }
   add(new T.PointLight('#ff9a43',4.6,5.8),1.32,2.28,.05,parent);
   // A gated working tunnel, with the last timbers receding behind it.
   for(let i=-5;i<=5;i++)box(-7.26,1.35,i*.198,.06,2.17,.049,iron);
   for(const y of [.32,1.18,2.41])box(-7.26,y,0,.108,.11,2.23,iron);
   parent=root;
   const curve=new T.CatmullRomCurve3([[-3.48,5.84],[-3.48,3.35],[-3.72,2.05],[-4.72,.74],[-6.08,.09],
    [-7.44,0],[-10.42,0],[-12.52,0],[-14.59,-.19]].map(([x,z])=>new T.Vector3(x,0,z)));
   const length=curve.getLength(),pieces=Math.ceil(length/.165);
   function railPoint(t,side){
    const p=curve.getPointAt(t),d=curve.getTangentAt(t);
    return {x:p.x-d.z*side,z:p.z+d.x*side,yaw:Math.atan2(d.x,d.z)};
   }
   const track=add(new T.Group());track.name='Curved ore siding';
   track.userData.walkVolumes=[[-3.48,0,5.58,1.96,.84,.32,'box']];
   // Sweep a continuous steel section. Both rails follow the same normals,
   // so the gauge stays fixed even on the tight inside of the curve.
   const vertices=[],indices=[],colors=[],grey=new T.Color();
   for(const side of [-.49,.49]){
    const profile=[[-.104,.105],[.104,.105],[.104,.142],[.035,.155],[.035,.218],[.077,.221],[.077,.262],[-.077,.262],[-.077,.221],[-.035,.218],[-.035,.155],[-.104,.142]];
    for(let i=0;i<=pieces;i++){
     for(const [j,[offset,y]] of profile.entries()){
      const q=railPoint(i/pieces,side+offset),n=vertices.length/3;
      vertices.push(q.x,y,q.z);
      grey.set(y>.25?'#b3acab':y>.2?'#66524a':'#49362d');
      colors.push(grey.r,grey.g,grey.b);
      if(i&&j)indices.push(n-13,n-1,n,n-13,n,n-12);
     }
    }
   }
   const rails=new T.BufferGeometry();
   rails.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
   rails.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   rails.setIndex(indices);rails.computeVertexNormals();
   const steelRail=add(new T.Mesh(rails,solid('#ffffff',{metalness:.6,roughness:.46,side:T.DoubleSide,vertexColors:true})),0,0,0,track);
   steelRail.name='Steel rail heads';steelRail.castShadow=steelRail.receiveShadow=true;
   parent=track;
   const count=Math.ceil(length/.69);
   for(let j=0;j<count;j++){
    const t=(j+.5)/count,q=railPoint(t,0);
    box(q.x,.047,q.z,1.83,.137,.216,j%3?wood:'#684331',0,q.yaw);
    for(const side of [-1,1]){
     const p=railPoint(t,.66*side);
     box(p.x,.137,p.z,.096,.069,.108,iron,0,q.yaw);
    }
   }
   for(const side of [-1,1])box(-3.48+side*.5,.42,5.6,.18,.96,.22,iron);
   box(-3.48,.72,5.55,1.96,.31,.23,wood);
   for(let i=-3;i<=3;i++)box(-3.48+i*.231,.72,5.425,.112,.253,.035,i%2?rust:'#e1b34c',.34);
   parent=root;
  }
  const sweep=(path,r,sides=10)=>new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p))),24,r,sides,false);
  const shapes={box:()=>nature.masonry(),post:()=>new T.CylinderGeometry(1,1,1,24),
   panel:()=>new T.BoxGeometry(),stud:()=>new T.CylinderGeometry(1,1,1,8),
   hoop:()=>new T.TorusGeometry(1,.024,7,32).rotateX(-Math.PI/2),
   elbow:()=>new T.TorusGeometry(1,1/2.36,20,24,Math.PI/2).translate(-1,0,0),
   drain:()=>new T.CylinderGeometry(1,.73,1,18,10),
   cooler:()=>new T.LatheGeometry(Array.from({length:25},(_,i)=>{
    const h=i/24;return new T.Vector2(.58+.42*(1-h)**3+.084*h**7,h);
   }),54),tarmac:()=>new T.BoxGeometry(),band:()=>new T.CylinderGeometry(1,1,1,24),taper:()=>new T.CylinderGeometry(.62,1,1,18),
   arm:()=>sweep([[0,0,0],[-.095,.26,0],[-.38,.456,0],[-.91,.516,0],[-1.51,.52,0]],.057),
   wire:()=>sweep([[0,0,0],[0,-.54,2.5],[0,-.73,5],[0,-.54,7.5],[0,0,10]],.017,6),
   lens:()=>new T.SphereGeometry(1,22,12),dome:()=>new T.SphereGeometry(1,24,12),
   rock:()=>nature.rock(5),butte:()=>nature.displace(new T.CylinderGeometry(.94,1,1,28,12),8),light:()=>new T.BoxGeometry()};
  const geos={},mats={};
  for(const [g,sets] of groups)for(const [type,rows] of sets){
   const geometry=geos[type]??=shapes[type]();
   const material=mats[type]??=(type==='light'?new T.MeshBasicMaterial():type==='lens'?solid('#ffffff',{emissive:'#ffc065',emissiveIntensity:night?2.3:.04}):solid('#ffffff'));
   if(['band','arm','wire','dome'].includes(type)){material.metalness=.54;material.roughness=.49;}
   if(place==='waste'){
    material.fog=false;
    if(['post','elbow','cooler'].includes(type))material.userData.finish='oxide';
    if(type==='cooler')material.side=T.DoubleSide;
    if(type==='drain'){material.userData.finish='effluent';material.emissive.set('#83d633');material.roughness=.17;}
   }
   if(type==='tarmac')material.userData.street=true;
   if(type==='rock'||type==='butte')material.userData.mineral=true;
   const mesh=batch(geometry,material,rows,g);mesh.name=type;
   if(type==='dome')mesh.userData.walkKind='box';
   mesh.castShadow=type!=='light'&&type!=='tarmac';
  }
 }
 function roof(random,night,architecture,variant,skyline){
  const boxes=[],lights=[],towers=[],lit=night?1:.55;
  const glazing=[[],[],[]],equipment=[],louvres=[],cylinders=[];
  const facadeRandom=seeded('roof details '+architecture);
  // Frames and spandrels follow the same eight bays and floor pitch as
  // the glazing. At distance only the swatch and roof silhouette remain.
  function detailTower(x,y,z,w,d,r,style,pitch){
   const pale='#a8b1b5',metal='#566675',ink='#263643',concrete='#949a98';
   const cap=style===2?'#ccad8a':style?pale:metal;
   const add=(u,v,b,W,H,D,tint)=>equipment.push([x+u,y+v,z+b,W,H,D,tint]);
   for(const sign of [-1,1]){
    add(0,.28,sign*(d/2-.07),w,.58,.14,cap);add(sign*(w/2-.07),.28,0,.14,.58,d,cap);
    // In the Woods miniature a player can see these buildings from the
    // street and from the next terrace. Detail both exposed faces.
    if(!skyline&&r>62||style===2)continue;
    const opposite=!!skyline;
    for(let j=1;j<8;j++){
     const q=j/8-.5;
     if(opposite||z*sign<0)add(w*q,-pitch*12,sign*d*.5,.082,pitch*24,.17,cap);
     if(opposite||x*sign<0)add(sign*w*.5,-pitch*12,d*q,.17,pitch*24,.082,cap);
    }
    const floors=Math.min(24,Math.ceil((y+(skyline?30:52))/pitch));
    for(let j=1;j<floors;j++){
     const belt=j%5===0?.23:.093,depth=j%5===0?.32:.15;
     if(opposite||z*sign<0)add(0,-j*pitch,sign*d*.5,w+.15,belt,depth,cap);
     if(opposite||x*sign<0)add(sign*w*.5,-j*pitch,0,depth,belt,d+.15,cap);
    }
   }
   if(style===2){
    for(const side of [-1,1])for(const k of [-1,1]){
     add(.328*w*side,1.24,.31*d*k,.61,2.52,.68,'#894f42');
     add(.328*w*side,2.56,.31*d*k,.79,.16,.81,'#d4c2a7');
    }
    return;
   }
   // Rooftop cooling units and ducts, with vents visible from above.
   add(0,1.77,0,w*.584,.17,d*.643,concrete);
   for(const side of [-1,1]){
    const u=side*.164*w;
    add(u,2.17,0,1.13,.68,1.72,pale);
    for(const k of [-1,1]){
     cylinders.push([x+u,y+2.53,z+.4*k,.335,.058,.335,ink]);
     if(skyline||r<52)for(let p=-2;p<=2;p++)louvres.push([x+u,y+2.575,z+.4*k+.108*p,.61,.024,.032,concrete]);
    }
    for(let j=0;j<5;j++)add(0,.57+j*.176,side*(d*.31+.022),w*.42,.085,.065,ink);
   }
   if(skyline||r<84){
    add(w*.345,.41,0,.34,.28,d*.54,metal);
    for(const k of [-1,1])add(w*.312,.41,k*d*.27,w*.204,.28,.34,metal);
    if(facadeRandom()<.39){
     const u=-.364*w,v=.302*d;
     for(const a of [-1,1])for(const b of [-1,1])add(u+a*.59,1.01,v+b*.59,.11,2.02,.11,metal);
     add(u,2.02,v,1.87,.12,1.87,ink);
     cylinders.push([x+u,y+3.05,z+v,.862,2,.862,'#895e49']);
     for(let i=0;i<5;i++)cylinders.push([x+u,y+2.12+.47*i,z+v,.895,.067,.895,ink]);
     cylinders.push([x+u,y+4.09,z+v,.93,.11,.93,metal]);
    }
   }
  }
  const box=(...r)=>boxes.push(r);
  const steel='#526169';
  if(!skyline)terrace();
  function terrace(){
   // The terrace ends at a parapet. The tower continues down to the
   // streets, with the neighbouring rooftops at different elevations.
   box(0,-46.22,0,18,92,16,'#304050');
   box(0,-.13,0,18.3,.24,16.3,'#969799');
   for(let i=-8;i<9;i++)for(let j=-7;j<8;j++)
    box(i,-.025,j,.987,.05,.987,(i+j)%2?'#adaeac':'#b6b6b2');
   for(const s of [-1,1]){
    box(0,.24,s*7.8,18,.5,.34,'#73828b');box(s*8.8,.24,0,.35,.5,16,'#73828b');
    for(const y of [.75,1.04]){
     box(0,y,s*7.8,17.7,.052,.052,'#283844');box(s*8.8,y,0,.052,.052,15.6,'#283844');
    }
    for(let i=-8;i<=8;i+=2){
     box(i,.75,s*7.8,.06,.64,.06,'#314553');box(s*8.8,.75,i,.06,.64,.06,'#314553');
     box(i,.399,s*7.624,.637,.139,.089,'#263844');
     box(i,.47,s*7.604,.668,.026,.156,'#354b58');
     lights.push([i,.395,s*7.57,.52,.053,.028,'#ffcc79']);
    }
   }
   for(const [r,h,y,c] of [[1.78,.22,.1,'#616974'],[1.86,.09,.23,'#b0b6b5'],[1.64,.04,.29,'#504136']])
    add(new T.Mesh(new T.CylinderGeometry(r,r,h,48),solid(c)),0,y,0);
   const rim='#b1beb8',dark='#28363d';
   const access=group(-5.98,-5.09,2.6,4.7,true),hut=[];
   access.name='Rooftop access';
   hut.push([0,1.58,0,3.57,3.16,2.9,'#9a9a92'],[0,3.22,0,3.78,.19,3.08,steel],
    [0,3.36,0,3.92,.09,3.21,rim],[-.32,1.18,1.48,1.39,2.36,.18,dark],
    [-.32,1.18,1.58,1.23,2.18,.09,'#4e6766'],[-.28,1.69,1.637,.79,.55,.032,'#9eb9b1'],
    [.11,1.08,1.65,.22,.066,.091,rim],[-.32,.056,1.71,1.56,.12,.62,'#777e78']);
   for(let j=0;j<7;j++)hut.push([1.06,1.78+j*.088,1.5,.54,.058,.092,steel]);
   for(const y of [.19,2.81])hut.push([0,y,0,3.66,.12,2.98,rim]);
   for(const k of [-1,1]){
    hut.push([k*1.72,1.6,1.52,.063,3.23,.066,steel],[1.84,1.92,-.53+k*.31,.068,3.91,.076,steel]);
    for(let n=0;n<11;n++)if(k===1)hut.push([1.85,.36+n*.33,-.53,.079,.049,.64,steel]);
   }
   batch(new T.BoxGeometry(),solid('#ffffff'),hut,access);
   const vents=[],ducts=[],herbs=[],grasses=[],flowers=[],canes=[];
   for(const z of [-4.92,-2.96,-1]){
    const x=6.99;
    box(x,.65,z,1.8,1.21,1.67,'#86918f');box(x,1.26,z,1.88,.12,1.78,rim);
    box(x,.66,z+.848,1.53,.87,.043,dark);
    for(let j=0;j<10;j++)box(x,.27+j*.083,z+.88,1.51,.028,.082,steel);
    vents.push([x,1.34,z,.663,.061,.663,dark],[x,1.43,z,.13,.09,.13,steel]);
    for(let j=-6;j<=6;j++){
     const d=j*.09;
     box(x+d,1.396,z,.021,.025,2*Math.sqrt(.41-d*d),rim);
    }
    for(let j=0;j<6;j++)box(x,1.379,z,.087,.014,1.19,steel,0,j*Math.PI/6);
    ducts.push([x-1.31,.39,z,.094,.89,.094,steel,Math.PI/2]);
   }
   for(const x of [5.21,5.47])ducts.push([x,.39,-3.55,.088,6.57,.088,steel,0,0,Math.PI/2]);
   for(const x of [-7.79,7.79])for(const z of [3.28,5.92]){
    box(x,.34,z,1.42,.66,2.42,steel);box(x,.66,z,1.26,.087,2.27,'#524437');
    for(let j=0;j<4;j++)box(x,.17+j*.128,z,1.48,.096,2.46,'#986948');
    // Rooted, branching sprays surround taller seeded grasses. Each bed
    // has its own planting pattern, independent of the skyline seed.
    const plant=seeded('terrace '+x+' '+z);
    for(let j=0;j<9;j++){
     const u=x+(j%2?.27:-.27)+plant()*.1,v=z-1+j*.244;
     const h=.37+plant()*.35;
     herbs.push([u,.70,v,.34,h,.36,j%3?'#72a15a':'#588450',0,plant()*tau]);
    }
    for(let j=0;j<26;j++){
     const u=x+plant()*1.1-.55,v=z+plant()*2-.99,h=.42+plant()*.62;
     grasses.push([u,.696,v,.24,h,.28,j%3?'#799447':'#b3af62',0,plant()*tau]);
     if(j%3)continue;
     const top=.72+h*.84,dx=.08*(plant()-.5);
     canes.push([u+dx/2,(top+.7)/2,v,.006,top-.7,.006,'#4b693b',-dx/(top-.7)]);
     flowers.push([u+dx,top,v,.086,.089,.086,j%2?'#ede3bc':'#d6adcf',plant()*.38,plant()*tau]);
    }
    for(const a of [-1,1])for(const b of [-1,1]){
     box(x+a*.723,.35,z+b*1.2,.062,.71,.06,dark);
     box(x+a*.684,.676,z+b*.59,.096,.055,1.19,rim);
    }
   }
   if(variant==='detail'){
    // Boardwalk and two coin-operated viewing scopes.
    for(let j=-17;j<=17;j++)box(j*.254,.055,-6.28,.24,.104,2.52,'#9b7556');
    for(const x of [-2.62,2.62]){
     vents.push([x,.24,-6.38,.38,.22,.38,steel],[x,.89,-6.38,.086,1.48,.086,rim],[x,1.39,-6.38,.21,.31,.21,steel]);
     for(const s of [-1,1]){
      const u=x+s*.16;
      ducts.push([u,1.7,-6.38,.162,.67,.162,rim,0,0,Math.PI/2],[u,1.7,-6.71,.128,.08,.128,dark,0,0,Math.PI/2],
       [u,1.7,-6.01,.087,.14,.087,dark,0,0,Math.PI/2]);
     }
    }
   }
   for(const [kind,rows] of [['shrub',herbs],['grass',grasses],['flower',flowers]]){
    batch(nature.plant(kind,2),nature.leaves(),rows).name='Terrace '+kind;
   }
   batch(new T.CylinderGeometry(.55,1,1,7),solid('#ffffff'),canes).name='Flower stems';
   if(night){
    for(const x of [-6.8,6.8]){
     const light=new T.SpotLight('#ffce91',6.8,5,1.07,.77,2);
     add(light,x,.52,7.51);add(light.target,x,0,6.12);
    }
    add(new T.PointLight('#ffce91',2,3.5),-6.27,2.58,-3.25);
    box(-6.27,2.62,-3.45,.65,.18,.165,dark);
    lights.push([-6.27,2.56,-3.363,.54,.081,.063,'#ffe6b5']);
   }
   const conduits=batch(new T.CylinderGeometry(1,1,1,24),solid('#ffffff',{metalness:.48,roughness:.46}),ducts);
   conduits.name='Conduits';
   // Horizontal services and the viewing scopes have sideways axes.
   conduits.userData.walkVolumes=ducts.map(([x,y,z,r,length,,,rz])=>
    [x,y-r,z,rz?length:2*r,2*r,rz?2*r:length,'box']);
   batch(new T.CylinderGeometry(1,1,1,16),solid('#ffffff'),vents).name='Terrace fittings';
  }
  const cols=skyline?.width||8,rows=skyline?.depth||8;
  // Split the two wider garden facades into eight-bay sections, with
  // the same window pitch, shading and blinds as the surrounding blocks.
  if(skyline?.gardens)for(const [x,z] of skyline.gardens){
   const bay=3.425/.33;
   for(const a of [-1,1])for(const b of [-1,1])
    glazing[1].push([x+a*bay/2,-3.08*12,z+b*bay/2,bay,3.08*24,bay,new T.Color('#e0e8eb')]);
  }
  for(let i=-cols;i<=cols;i++)for(let j=-rows;j<=rows;j++){
   if(!i&&!j&&!skyline)continue;
   const lot=i=>skyline?i*skyline.step:i*16+Math.sign(i)*3;
   const x=lot(i)+(random()-.5)*.7,z=lot(j)+(random()-.5)*.7,r=skyline?.range?.(x,z)??Math.hypot(x,z);
   const w=6+random()*5,d=6+random()*5,top=(r<23?-5:r<42?13:33)-random()*58;
   const y=skyline?skyline(x,z,w,d,top):top;
   if(y==null)continue;
   const historic=architecture==='european';
   const tint=historic?new T.Color('#96745e').lerp(new T.Color('#efd8ad'),random()):new T.Color('#1d3047').lerp(new T.Color('#728598'),random()*.7);
   const style=historic?2:random()<.57?0:1;
   // Facade swatches carry mullions and blinds down the full height.
   const pitch=historic?2.96:style?3.08:3.38;
   const color=new T.Color('#ffffff').lerp(tint,.17+random()*.46);
   // Stack complete sections so the high and low roofs share a human
   // floor height and the two pairs of walls meet at the same level.
   for(let top=y;top>-91;top-=pitch*24)glazing[style].push([x,top-pitch*12,z,w,pitch*24,d,color]);
   detailTower(x,y,z,w,d,r,style,pitch);
   if(historic){
    towers.push([x,y,z,w+.36,.55,d+.4,'#d4c4a7'],[x-w*.31,y+2,z,.79,4,.78,'#814735']);
    for(const side of [-1,1])towers.push([x+side*w*.25,y+w*.118,z,w*.61,.45,d+.36,'#8a4534',-side*.45]);
   }else towers.push([x,y+.85,z,w*.56,1.7,d*.62,'#46586b']);
   if(!historic&&random()<.27){
    towers.push([x,y+3,z,.18,6,.18,'#647680']);
    lights.push([x,y+6,z,.32,.32,.32,'#ff5c59']);
   }
   if(!historic)towers.push([x,y,z,w+.14,.36,d+.14,'#7a888c']);
   if(!historic&&(skyline||r<84)){
    for(const s of [-1,1])for(const k of [-1,1]){
     towers.push([x+s*w*.498,(y-92)/2,z+k*d*.498,.19,y+92,.19,style?steel:'#8596a2']);
    }
    if(style)for(const s of [-1,1])towers.push([x+s*.21*w,y+2.1,z,.92,3.73,2.79,'#65737d']);
   }
  }
  for(const [style,rows] of glazing.entries()){
   if(!rows.length)continue;
   const windows=Array.from({length:8*24},()=>({lamp:random(),blind:Math.floor(facadeRandom()**3*31),shade:facadeRandom()}));
   const map=swatch(256,1152,(x,y)=>{
    const u=x%32,v=y%48,k=windows[Math.floor(x/32)+8*Math.floor(y/48)];
    const wall=style===2,side=Math.min(u,31-u),sill=wall?12:style?8:4;
    const dark=night?.46:1,frame=wall?[185,155,121]:style?[135,150,156]:[59,78,95];
    if(side<(wall?6:2)||v<sill||v>45){
     const shade=(v===0||v===sill-1||side===0?.62:v===1||v===sill-2?1.18:1)*dark;
     return frame.map(c=>c*shade);
    }
    if(u===16||v===35||side===(wall?6:2)||v===sill||v===45)return night?[15,23,29]:[44,58,73];
    const reflected=9*Math.sin(y*.061+x*.013)+14*Math.sin(y*.012)+k.shade*15+(u<16?3:0);
    if(k.lamp<(skyline?.litFraction??(night?.46:.035))){
     const a=(v>45-k.blind?(v%3?.56:.68):1)*(.86+.14*k.shade);
     return k.lamp<.1?[173*a,221*a,240*a]:[251*a,(178+v)*a,(99+v)*a];
    }
    if(v>45-k.blind)return [109,125,135].map(c=>c*dark*(v%3?.91:.72));
    return night?[13+reflected*.25,24+reflected*.29,36+reflected*.4]:[54+reflected,87+reflected,112+reflected];
   });
   // Only the vertical faces carry windows. The solid roof slabs cap
   // each building, including the walkable garden decks in Woods.
   const skin=new T.BoxGeometry();
   skin.setIndex(Array.from(skin.index.array).filter(i=>skin.attributes.normal.getY(i)===0));
   skin.clearGroups();
   if(skyline)map.anisotropy=4;
   const mesh=batch(skin,new T.MeshBasicMaterial({map,fog:!!skyline}),rows);
   mesh.name='Curtain wall';mesh.castShadow=!!skyline;
   mesh.userData.walkVolumes=skyline?rows.map(([x,y,z,w,h,d])=>[x,y-h/2,z,w,h,d,'box']):[];
  }
  // These buildings are entirely outside the playable terrace. Their
  // thousands of trim pieces must never become player blockers.
  const city=add(new T.Group());
  city.name='Rooftop skyline';city.userData.walkVolumes=[];
  const fittings=solid('#ffffff',{fog:!!skyline,roughness:.64,metalness:.18});
  if(equipment.length)batch(new T.BoxGeometry(),fittings,equipment,city).name='Parapets and facade frames';
  if(louvres.length)batch(new T.BoxGeometry(),fittings,louvres,city).name='Vent grilles';
  if(cylinders.length)batch(new T.CylinderGeometry(1,1,1,18),fittings,cylinders,city).name='Cooling fans and water tanks';
  if(boxes.length)batch(nature.masonry(),solid('#ffffff'),boxes);
  if(towers.length)batch(new T.BoxGeometry(),solid('#ffffff',{fog:!!skyline}),towers,city);
  if(lights.length)batch(new T.BoxGeometry(),new T.MeshBasicMaterial({color:new T.Color().setScalar(lit),fog:!!skyline}),lights,city);
  if(!skyline){
   // The garden tower occupies a wider central parcel. A continuous
   // carriageway under raised blocks leaves real gaps for side streets.
   const courses=[],paint=[],traffic=[],beacons=[];
   const streetY=-73;
   const street=add(new T.Group(),0,streetY,0,city);
   street.name='Avenues below the roof';
   courses.push([0,-.3,0,340,.6,340,'#333d48']);
   for(let i=-cols;i<=cols;i++)for(let j=-rows;j<=rows;j++){
    const x=i*16+Math.sign(i)*3,z=j*16+Math.sign(j)*3;
    const w=i?12:18.5,d=j?12:18.5;
    courses.push([x,.083,z,w,.166,d,'#92979b'],[x,.181,z,w-.43,.065,d-.43,'#68747d']);
    for(const side of [-1,1]){
     const a=x+side*(w*.5-.41),b=z+side*(d*.5-.41);
     courses.push([a,1.18,b,.096,2.13,.096,'#485059']);
     beacons.push([a,2.31,b,.29,.21,.29,night?'#ffbd70':'#a69d83']);
    }
    for(const along of [true,false]){
     if(along?j===rows:i===cols)continue;
     const extent=along?w:d;
     const road=(u,v,l,width,y,h,c,bin)=>bin.push(along?
      [x+u,y,z+d*.5+2+v,l,h,width,c]:[x+w*.5+2+v,y,z+u,width,h,l,c]);
     for(let k=-extent/2+.91;k<extent/2;k+=2.35)road(k,0,1.18,.076,.022,.034,'#dfc585',paint);
     for(const s of [-1,1]){
      road(0,s*1.74,extent,.058,.022,.035,'#c2c3bd',paint);
      if((i+j)%3===0)for(let k=-4;k<=4;k++)road(s*(extent/2-.54),k*.39,.76,.193,.024,.034,'#dad5be',paint);
      if(random()<.55)continue;
      const at=(random()-.5)*6,shade=random()<.32?'#983f33':random()<.5?'#d9d5c0':'#465669';
      road(at,s*.91,2.13,.96,.28,.47,shade,traffic);
      road(at,s*.91,1.23,.81,.607,.312,'#334050',traffic);
      road(at,s*.91,.93,.82,.793,.062,shade,traffic);
      for(const k of [-1,1])road(at+s*1.07,s*.91+k*.31,.09,.21,.36,.108,'#fff0b0',beacons);
     }
    }
   }
   const material=solid('#ffffff',{fog:false});
   for(const rows of [courses,paint,traffic])batch(new T.BoxGeometry(),material,rows,street).castShadow=false;
   batch(new T.BoxGeometry(),new T.MeshBasicMaterial({fog:false}),beacons,street);
  }
 }
 function cavern(random,variant){
  const ice=variant==='ice',mine=variant==='mine',lime=variant==='limestone';
  const stone=solid('#ffffff',{side:T.DoubleSide});
  const walls=[0,1,2].map(i=>nature.rock(7+i,compact?5:8)),crystals=[];
  stone.userData.mineral=true;
  const palette=ice?['#648799','#accfdd','#649db4','#7ba7bc']:lime?['#bda885','#c9bfae','#a4886e','#978475']:mine?['#534a3e','#6e5c47','#443a32','#372e2a']:['#514e57','#4a4753','#615c64','#484958'];
  // The narrowing upper rings leave an opening directly over the crown.
  for(let i=0;i<18;i++){
   const a=i*tau/18,x=Math.sin(a),z=Math.cos(a);
   // Only the lower stones need to make way for the entrance.
   const entrance=woods&&z>.78;
   const g=group(12*x,12*z,3.8,18,true),rows=[];
   const siding=mine&&x<-.81;
   for(let j=entrance||siding?3:0;j<6;j++){
    const inset=j<3?random():1+(j-3)*2.1;
    const size=3.2+random();
    rows.push([-inset*x,j*3.15,-inset*z,size,3.45,size,
     palette[(i+j)%4],.25*random(),a]);
   }
   batch(walls[i%3],stone,rows,g);
   // A box enclosing the whole vault also contains part of the empty room.
   g.userData.slices=rows.map(([u,y,v,w,h,d])=>new T.Box3().setFromCenterAndSize(
    new T.Vector3(g.position.x+u,y,g.position.z+v),new T.Vector3(2*w+.94,2*h+.9,2*d+.94)));
   const teeth=[];
   for(let n=0;n<5;n++){
    const t=a+(random()-.5)*.36,r=6.7+random()*2,H=1+random()*5;
    teeth.push([r*Math.sin(t)-12*x,15-H/2,r*Math.cos(t)-12*z,.26+random(),H,.57,palette[n%4],Math.PI]);
   }
   batch(nature.displace(new T.ConeGeometry(1,1,10,5),i),stone,teeth,g);
   if(lime||mine||entrance)continue;
   for(let k=0;k<9;k++){
    const r=4.6+random()*3.8,t=a+(random()-.5)*.19,h=.28+random()**2*1.8;
    crystals.push([r*Math.sin(t),h*.33,r*Math.cos(t),.1+h*.09,h,.16,ice?'#c3efff':k%3?'#63d2c4':'#b19ade',(random()-.5)*.96,t]);
   }
  }
  if(crystals.length){
   // Uneven termination faces, dark roots and pale mineral bands.
   // Keep the outer diameter of the collision posts unchanged.
   const gem=solid('#ffffff',{emissive:'#102b32',metalness:.18,roughness:.24,vertexColors:true,flatShading:true});
   gem.userData.gem=true;
   const vertices=[],tones=[];
   const profile=[[-.55,.85,.37],[-.22,.99,.51],[-.127,.983,.76],[-.112,.972,.57],
    [.11,.944,.8],[.18,.946,.94],[.205,.934,.76],[.315,.887,1.02],[.464,.39,1.15],[.565,0,1.39]];
   function corner(i,j,face){
    const [y,r,value]=profile[j],a=i*tau/6;
    const x=r*Math.cos(a),z=r*Math.sin(a);
    const slant=x*.059+z*.026,chip=Math.sin(a*2+.9)*.027*r;
    vertices.push(x+.25*y,y+slant+chip,z-.14*y);
    const shade=value*(.86+.17*Math.cos(3.79*face)+.08*Math.sin(1.75*face));
    tones.push(.95*shade,shade,shade*(1.04+.09*Math.sin(face)));
   }
   for(let i=0;i<6;i++)for(let j=0;j<profile.length-1;j++){
    corner(i,j,i);corner(i,j+1,i);corner(i+1,j,i);
    if(j+2<profile.length){corner(i+1,j,i);corner(i,j+1,i);corner(i+1,j+1,i);}
   }
   const facets=new T.BufferGeometry();
   facets.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
   facets.setAttribute('color',new T.Float32BufferAttribute(tones,3));
   facets.computeVertexNormals();
   const minerals=batch(facets,gem,crystals);
   minerals.name='Cave crystals';minerals.userData.walkKind='post';minerals.userData.walkPart=minerals.name;
  }
  add(new T.PointLight(mine||lime?'#ffb86b':'#72ebfd',28,12),-4,1,-3);
  add(new T.PointLight(mine||lime?'#ffdfa3':ice?'#65c8ff':'#ba99ff',18,10),4,1.2,2);
  const dust=new T.BufferGeometry(),xyz=[];
  for(let i=0;i<280;i++)xyz.push((random()-.5)*5,random()*13,(random()-.5)*5);
  dust.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  const motes=add(new T.Points(dust,new T.PointsMaterial({color:'#bff9ff',size:.031,transparent:true,opacity:.62,depthWrite:false})));
  motes.name='Cave dust';
  const dustPositions=dust.attributes.position.setUsage(T.DynamicDrawUsage);
  animate.push(t=>{
   for(let i=0;i<dustPositions.count;i++){
    const k=i*3,x=xyz[k],y=xyz[k+1],z=xyz[k+2],phase=2.31*x+1.57*z;
    const drift=.19*Math.sin(t*.32+.4*y)+.09*Math.sin(t*.59+phase);
    dustPositions.setXYZ(i,x+drift,y+.2*Math.sin(t*(.25+.05*x)+phase),
     z+.13*Math.cos(.42*t+phase)+.06*Math.sin(t*.61+.15*y));
   }
   dustPositions.needsUpdate=true;
  });
 }
 function orbit(random,soil){
  const planet=add(new T.Group(),-58,15,-74);
  planet.rotation.z=.36;
  const sphere=new T.SphereGeometry(8.8,64,36),colors=[];
  const p=sphere.attributes.position;
  for(let j=0;j<p.count;j++){
   const lat=p.getY(j)+.32*Math.sin(p.getX(j)*.63);
   const c=new T.Color('#b97bba').lerp(new T.Color('#ffd9af'),.48+.27*Math.sin(lat*2)+.21*Math.cos(lat*5));
   colors.push(c.r,c.g,c.b);
  }
  sphere.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  add(new T.Mesh(sphere,solid('#ffffff',{vertexColors:true,emissive:'#542e55',fog:false})),0,0,0,planet);
  for(const [r,w,opacity] of [[10.5,1.3,.35],[12.4,3,.64],[16,.4,.69],[17,.82,.27]]){
   const ring=new T.Mesh(new T.RingGeometry(r,r+w,128),new T.MeshBasicMaterial({color:'#ffe5c2',side:T.DoubleSide,fog:false,transparent:true,opacity,depthWrite:false}));
   ring.rotation.x=1.33;planet.add(ring);
  }
  const moon=new T.SphereGeometry(4.3,48,32),craters=[],surface=moon.attributes.position;
  for(let i=0;i<surface.count;i++){
   const x=surface.getX(i),y=surface.getY(i),z=surface.getZ(i);
   const tide=Math.sin(x*3.8-y*1.6)+Math.cos(z*6+y*2.8)+Math.cos(z*2.7+x*1.4);
   const tone=new T.Color('#438795').lerp(new T.Color('#c5ece1'),.52+.14*tide);
   craters.push(tone.r,tone.g,tone.b);
  }
  moon.setAttribute('color',new T.Float32BufferAttribute(craters,3));
  add(new T.Mesh(moon,solid('#ffffff',{vertexColors:true,emissive:'#294452',fog:false})),2,14,-79);
  // Alternating crown and pavilion facets around two narrow girdles.
  // Per-facet colours travel with the stone through the orbit.
  const pos=[],tints=[],rings=[[-1.55,.016,0],[-.36,.78,.5],[-.095,1,0],[.005,1,0],[.46,.68,.5],[.79,.31,0],[1.07,.015,.5]];
  const gemPoint=(j,i)=>{
   const [y,w,off]=rings[j],a=(i+off)*tau/8;
   return [w*Math.cos(a),y,w*Math.sin(a)];
  };
  for(let j=1;j<rings.length;j++)for(let i=0;i<8;i++){
   const a=gemPoint(j-1,i),b=gemPoint(j-1,i+1),c=gemPoint(j,i),d=gemPoint(j,i+1);
   for(const tri of [[a,c,b],[b,c,d]]){
    const tone=new T.Color(j===3?'#f7fffb':j<3?'#7571c7':'#a6efff').multiplyScalar(.44+random()*1.17);
    for(const vertex of tri){pos.push(...vertex);tints.push(tone.r,tone.g,tone.b);}
   }
  }
  const jewel=new T.BufferGeometry();
  jewel.setAttribute('position',new T.Float32BufferAttribute(pos,3));jewel.setAttribute('color',new T.Float32BufferAttribute(tints,3));jewel.computeVertexNormals();
  const facets=solid('#ffffff',{roughness:.12,metalness:.35,vertexColors:true,emissive:'#301b4b',side:T.DoubleSide});
  facets.userData.gem=true;facets.fog=false;
  const colours=['#e99aff','#75effa','#b9b7ff','#fdc087'];
  for(let j=0;j<20;j++){
   const angle=j*tau/20,r=15+random()*20,base=3+random()*9;
   const size=.54+random()*1.47;
   const cluster=group(Math.cos(angle)*r,Math.sin(angle)*r,size*1.8,base+3);
   cluster.name='Floating prism';
   const rows=[[0,0,0,size*.64,size,size*.64,colours[j%4],random()*.48,angle]];
   for(let k=0;k<4;k++){
    const a=2.4*k,s=size*(.11+random()*.24);
    rows.push([Math.cos(a)*size*1.12,(random()-.5)*size*1.82,Math.sin(a)*size*1.12,s*.72,s,s*.72,colours[k],-.37,a]);
   }
   const gems=batch(jewel,facets,rows,cluster);
   // A moving cluster needs moving contacts, never a snapshot at walk entry.
   const solids=contacts&&rows.map(([,dy,,r,h])=>contacts.add('Floating prism',r,0,-1.55*h,1.07*h,900,()=>false));
   const point=new T.Vector3();
   function drift(t){
    gems.position.y=base+.43*Math.sin(j+(.32+.011*j)*t);
    gems.rotation.y=angle+t*(j%2?.083:-.062);
    if(solids)rows.forEach(([x,y,z],i)=>{
     point.set(x,y,z).applyQuaternion(gems.quaternion).add(gems.position).add(cluster.position);
     solids[i].place(point,0);
    });
   }
   drift(0);animate.push(drift);
  }
  const shards=[];
  for(let i=0;i<84;i++){
   const a=random()*tau,r=2.8+random()*20,x=Math.cos(a)*r,z=Math.sin(a)*r;
   const y=soil(x,z).height;
   for(let k=0;k<5;k++){
    const b=k*2.4,h=.19+random()**2*1.6,w=.19*h;
    shards.push([x+w*Math.cos(b),y+.2*h,z+w*Math.sin(b),w,h,w,colours[i%4],k*.16,b]);
   }
  }
  const beds=batch(jewel,facets,shards);
  beds.name='Prism beds';beds.userData.walkKind='rock';
 }
 function aurora(random,sample){
  // Overlapping curtains modulate their vertical folds independently.
  for(let i=0;i<3;i++){
   const material=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time:{value:0},tint:{value:new T.Color(['#41edc3','#6dc6ff','#c27df0'][i])}},
    vertexShader:`varying vec2 v;uniform float time;
     void main(){v=uv;vec3 p=position;float a=uv.x*6.283185;
      p.y+=sin(a*3.+time)*3.+2.*sin(a*7.-time*.5);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 v;uniform vec3 tint;uniform float time;
     void main(){float a=v.x*6.283185;
      float ray=.53+.26*sin(90.*a+time)+.18*cos(a*57.-time);
      float edge=smoothstep(0.,.13,v.y)*(1.-smoothstep(.08,.94,v.y));
      ${woods?'edge*=smoothstep(0.,.16,v.x)*(1.-smoothstep(.82,1.,v.x));':''}
     gl_FragColor=vec4(tint,ray*edge*(.44+.2*sin(7.*a+time)));}`
   });
   // In a wood, keep the aurora over its own northern horizon.
   const veil=woods?new T.CylinderGeometry(11+i,10+i,12,80,1,true,Math.PI-1.26,2.52):
    new T.CylinderGeometry(73+i*6,68+i*6,22,160,1,true);
   add(new T.Mesh(veil,material),0,12+i*2,0);
   animate.push(t=>material.uniforms.time.value=t*.17+2*i);
  }
  const ice=[];
  for(let i=0;i<104;i++){
   const a=random()*tau,r=10+random()*29,x=r*Math.cos(a),z=r*Math.sin(a);
   ice.push([x,sample(x,z).height-.5,z,.64+random(),1+random()*4,1.35,i%2?'#a4deef':'#72b7d8',(random()-.5)*.8,a]);
  }
  batch(new T.CylinderGeometry(.48,1,1,5),solid('#ffffff',{flatShading:true,roughness:.32}),ice);
 }
 function fireflies(random,soil){
  const xyz=[],time={value:0},geo=new T.BufferGeometry();
  for(let j=0;j<(compact?48:106);j++){
   const z=random()*24-12,x=random()*14-4;
   xyz.push(x,Math.max(0,soil(x,z).height)+.25+random()*1.95,z);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  const motes=add(new T.Points(geo,new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time},
   vertexShader:`uniform float time;varying float glow;
    void main(){
     float phase=position.x*8.+position.z*3.,t=time*.65+phase;
     vec3 p=position+vec3(.39*sin(t),.22*cos(1.4*t),.44*sin(.71*t));
     glow=pow(.5+.5*sin(t*2.+cos(phase)*time*.4),3.);
     vec4 v=modelViewMatrix*vec4(p,1.);
     gl_PointSize=clamp((72.+96.*glow)/max(.1,-v.z),3.,34.);
     gl_Position=projectionMatrix*v;
    }`,
   fragmentShader:`varying float glow;
    void main(){
     vec2 q=gl_PointCoord*2.-1.;
     float r=dot(q,q);
     gl_FragColor=vec4(1.,.94,.33,glow*(.48*exp(-4.*r)+exp(-46.*r)));
    }`
  })));
  motes.name='Bank fireflies';animate.push(t=>{time.value=t;});
 }
 return {
  crossingAt,
  build(place,key,night,sample=()=>({height:0,land:true}),clearance=()=>true,options={}){
   clear();span=null;firstView=true;const random=seeded(key+' '+place);
   if(place==='volcano'||place==='waste'){
    hazardBridge(place,sample,seeded('crossing '+key),woods?options.crossing:null);
    const free=clearance;
    clearance=(x,z)=>crossingAt(x,z,woods?1.95:.79)===null&&free(x,z);
   }
   const variant=options.variant||(place==='city'?'square':'');
   if(place==='rooftop')roof(random,night,options.architecture,variant,options.skyline);
   if(place==='town'){
    if(!woods)neighbourhood(true,random,night);
    station(night,variant);
   }
   if(place==='cave')cavern(random,variant);
   if(['desert','dunes','badlands'].includes(place))saguaros(random,sample,false,19);
   if(['city','west','waste','apocalypse','liminal','ruins','cave'].includes(place))district(place,variant,random,sample,night);
   if(night&&['river','lake','waterfall','marsh'].includes(place)&&!['rain','storm','snow'].includes(options.weather)&&options.season!=='winter')fireflies(random,sample);
   if(place==='orbit')orbit(random,sample);
   if(place==='aurora')aurora(random,sample);
   else if(place!=='ruins'||variant==='pillars')landscape(place,random,sample,clearance,variant);
   hasWalls=obstacles.some(g=>g.userData.wall);
   root.updateMatrixWorld(true);
   for(const g of obstacles)if(g.userData.wall){
    // Bounds in the room's coordinates, unaffected by the movable ground.
    g.userData.bounds=new T.Box3().setFromObject(g).translate(root.getWorldPosition(new T.Vector3()).negate()).expandByScalar(.52);
   }
  },
  tick(p,dt,t,walking=false){
   for(const update of animate)update(t,walking,p);
   if(walking)return;
   if(hasWalls)root.worldToLocal(eye.copy(p));
   for(const g of obstacles){
    if(g.userData.enclosure)continue;
    if(g.userData.wall){
     const {bounds}=g.userData;
     // Test a fan through the trunk and crown. Include eyes inside a wall,
     // where a ray's first intersection would otherwise be its far face.
     const blocked=(g.userData.slices||[bounds]).some(part=>{
      if(part.containsPoint(eye))return true;
      for(const target of targets){
       ray.origin.copy(eye);
       ray.direction.subVectors(target,eye).normalize();
       if(ray.intersectBox(part,hit)&&eye.distanceToSquared(hit)<eye.distanceToSquared(target))return true;
      }
      return false;
     });
     // Nothing was on screen before the first orbit frame. Starting
     // behind an opaque wall would stipple the whole opening on load.
     fadeObstruction(g,blocked,dt,0,firstView);continue;
    }
    const {x,z}=g.position,{width}=g.userData,d=Math.max(.01,Math.hypot(p.x,p.z));
    const along=(x*p.x+z*p.z)/d;
    fadeObstruction(g,along>0&&d>along-4.8&&Math.abs(x*p.z-z*p.x)/d<width+1.7,dt);
   }
   firstView=false;
  },
  root
 };
}
