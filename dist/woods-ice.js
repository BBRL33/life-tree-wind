import * as T from 'three';

const {abs,min,max,cos,sin,floor,hypot}=Math;
const size=1.52,level=.054;
const key=(i,j)=>i*65536+j;
const hash=(i,j)=>{
 let h=Math.imul(i,1597334677)^Math.imul(j,3812015801);
 h=Math.imul(h^(h>>>16),2246822507);
 return ((h^(h>>>13))>>>0)/4294967296;
};

// Intersect a cell with the perpendicular bisector of two ice nuclei.
// Neighbouring plates share the exact fracture, including at the waterline.
function clip(points,dx,dz,limit){
 const out=[];
 let a=points.at(-1),u=a.x*dx+a.z*dz-limit;
 for(const b of points){
  const v=b.x*dx+b.z*dz-limit;
  if((v<0)!==(u<0)){
   const t=u/(u-v);
   out.push({x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)});
  }
  if(v<0)out.push(b);
  a=b;u=v;
 }
 return out;
}

export function iceShelf(field,water,terrain,studio,ticks){
 const seeds=new Map(),wet=new Set(),fixed=new Set(),pieces=[];
 const get=(i,j)=>{
  const k=key(i,j);
  if(!seeds.has(k))seeds.set(k,{i,j,k,x:(i+.19+.62*hash(i,j))*size,z:(j+.19+.62*hash(j+7,i))*size});
  return seeds.get(k);
 };
 function nearest(x,z){
  let delta=Infinity,winner;
  const u=floor(x/size),v=floor(z/size);
  for(let i=u-1;i<=u+1;i++)for(let j=v-1;j<=v+1;j++){
   const q=get(i,j),d=(q.x-x)**2+(q.z-z)**2;
   if(d<delta){winner=q;delta=d;}
  }
  return winner;
 }
 function shape(s){
  let pts=[{x:-3,z:-3},{x:-3,z:3},{x:3,z:3},{x:3,z:-3}];
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   if(!i&&!j)continue;
   const n=get(s.i+i,s.j+j),dx=n.x-s.x,dz=n.z-s.z;
   pts=clip(pts,dx,dz,(dx*dx+dz*dz)*.5);
  }
  return pts;
 }
 // Limit the tessellation to actual wet triangles near cold habitats.
 // A warm inlet may cut into the sheet while a frozen point reaches out.
 const cold=field.cold;
 for(let k=0;k<terrain.length;k+=3){
  if(terrain[k+1]>=0)continue;
  const x=terrain[k],z=terrain[k+2];
  if(!cold.some(s=>abs(x-s.x)<22*field.scale&&abs(z-s.z)<22*field.scale))continue;
  wet.add(nearest(x,z));
 }
 const open=[];
 for(const q of wet){
  const {x,z}=q,s=field.sample(x,z).seat,p=s.palette;
  if(p.reef||p.liquid==='acid'||p.liquid==='lava')continue;
  const d=hypot(x-s.x,z-s.z),coast=field.theme==='coast';
  const rim=field.scale*(8.61+1.15*sin(x*.61+z*.28)+.78*cos(z*.79-x*.41))+.88*(hash(q.i,q.j+36)-.5);
  if(p.ice&&(!coast||d<rim))fixed.add(q);
  else if(coast&&d>rim||p.liquid==='water'||!p.ice)open.push(q);
 }
 if(!fixed.size)return;
 // Make the top out of real plates. The water material supplies the same
 // sky reflection and snow as lake ice. A narrow bevel catches light.
 function plates(list,name){
  const pos=[],tint=[],kind=[],current=[],uv=[],colors=[],indices=[];
  function vertex(x,y,z,edge,depth){
   pos.push(x,y,z);tint.push(.41,.72,.86,0);kind.push(1,0,0,0);
   // Freeze the grain and cracks into each plate's original coordinates.
   // Reflection and sunlight still follow its actual world position.
   current.push(0,1);uv.push(x,z);colors.push(depth,edge,.6);
  }
  for(const s of list){
   const points=s.points||shape(s),base=s.start=pos.length/3;
   for(const p of points){
    const x=s.x+p.x,z=s.z+p.z,d=max(0,-field.heightAt(x,z))*1.69;
    vertex(x,.002,z,.37,d);
    vertex(x,level-.015,z,1,d);
    vertex(x-.03*p.x,level,z,0,d);
   }
   for(let j=0;j<points.length;j++){
    const a=base+3*j,b=base+3*((j+1)%points.length);
    indices.push(a,b,a+1,a+1,b,b+1,a+1,b+1,a+2,a+2,b+1,b+2);
    if(j>0&&j<points.length-1)indices.push(base+2,a+2,b+2);
   }
  }
  const g=new T.BufferGeometry();
  for(const [attr,data,n] of [['position',pos,3],['waterTint',tint,4],['waterKind',kind,4],['current',current,2],['uv',uv,2],['color',colors,3]])
   g.setAttribute(attr,new T.Float32BufferAttribute(data,n));
  g.setIndex(indices);
  const mesh=new T.Mesh(g,studio.liquid);
  mesh.renderOrder=4;mesh.name=name;mesh.onBeforeRender=studio.waterShadow;water.add(mesh);
  return mesh;
 }
 plates(fixed,'Fractured lake ice');
 const solid=(x,z)=>fixed.has(nearest(x,z));
 function clear(x,z,r){
  if(field.heightAt(x,z)>-.12||solid(x,z))return false;
  for(let j=0;j<8;j++){
   const a=j*Math.PI/4,u=x+cos(a)*r,v=z+sin(a)*r;
   if(field.heightAt(u,v)>-.02||solid(u,v))return false;
  }
  return true;
 }
 // Release smaller fragments into the band of open water. A shared
 // dynamic mesh keeps moving all the floes to a single additional draw.

 for(const q of open){
  const {i,j,x,z}=q;
  let separation=Infinity;
  for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){
   const p=get(i+a,j+b);
   if(fixed.has(p))separation=min(separation,hypot(x-p.x,z-p.z));
  }
  if(separation>4.2||hash(i-6,j)>.99-.137*separation||pieces.length>=88)continue;
  const scale=.27+.44*hash(i+4,j-39);
  const pts=shape(q).map(p=>({x:p.x*scale,z:p.z*scale}));
  const radius=max(...pts.map(p=>hypot(p.x,p.z)));
  if(!clear(x,z,radius))continue;
  const piece={x,z,r:radius,homeX:x,homeZ:z,angle:0,spin:0,phase:hash(i-9,j)*6.28,
   vx:0,vz:0,vy:0,y:.043,points:pts,load:0};
  pieces.push(piece);
 }
 let xyz;
 if(pieces.length){
  const floes=plates(pieces,'Drifting ice floes');
  floes.frustumCulled=false;
  xyz=floes.geometry.attributes.position.setUsage(T.DynamicDrawUsage);
 }
 function shift(p,dx,dz){
  if(!clear(p.x+dx,p.z+dz,p.r))return false;
  p.x+=dx;p.z+=dz;return true;
 }
 function step(t,dt){
  for(const p of pieces){
   const {phase}=p;
   // Buoyancy, drag, and a slow local current. Heavy plates respond
   // more slowly. A foot on the plate displaces a little more water.
   const tide=.052+.019*sin(1.71*t+phase)-p.load*.036;
   p.vy+=((tide-p.y)*55-p.vy*7)*dt;p.y+=p.vy*dt;
   p.load*=Math.exp(-dt*4);
   const drag=1.4+p.r;
   p.vx+=dt*(.19*sin(.43*t+phase)+.12*(p.homeX-p.x)-p.vx*drag);
   p.vz+=dt*(.14*cos(.29*t+phase)+.1*(p.homeZ-p.z)-p.vz*drag);
   if(!shift(p,p.vx*dt,p.vz*dt)){p.vx*=-.37;p.vz*=-.37;}
   p.spin+=dt*(.064*sin(phase+t*.4)-p.spin*.89);p.angle+=dt*p.spin;
  }
  for(let i=0;i<pieces.length;i++)for(let j=0;j<i;j++){
   const a=pieces[i],b=pieces[j],x=a.x-b.x,z=a.z-b.z,r=a.r+b.r;
   if(abs(x)>r||abs(z)>r)continue;
   const d=hypot(x,z)||.001;if(d>=r)continue;
   const nx=x/d,nz=z/d,k=b.r**2/(a.r**2+b.r**2);
   const impulse=max(0,-1.32*((a.vx-b.vx)*nx+(a.vz-b.vz)*nz));
   for(const [p,f] of [[a,k],[b,k-1]]){
    shift(p,nx*(r-d)*f,nz*(r-d)*f);
    p.vx+=f*impulse*nx;p.vz+=f*impulse*nz;p.spin+=impulse*f*.61;
   }
  }
 }
 function draw(t){
  if(!pieces.length)return;
  for(const p of pieces){
   const c=cos(p.angle),s=sin(p.angle),roll=.035*sin(p.phase+2.18*t);
   p.points.forEach((q,i)=>{
    const x=q.x*c-q.z*s,z=q.x*s+q.z*c,k=p.start+i*3,y=p.y+z*roll;
    xyz.setXYZ(k,p.x+x,0,p.z+z);
    xyz.setXYZ(k+1,p.x+x,max(.001,y-.015),p.z+z);
    xyz.setXYZ(k+2,p.x+x*.97,max(.002,y),p.z+z*.97);
   });
  }
  xyz.needsUpdate=true;
 }
 draw(0);
 ticks.push((t,dt)=>{
  if(!dt||!pieces.length)return;
  const n=max(1,Math.ceil(dt*45));
  for(let i=0;i<n;i++)step(t,dt/n);
  draw(t);
 });

 function onPiece(p,x,z){
  const c=cos(p.angle),s=sin(p.angle),dx=x-p.x,dz=z-p.z;
  const u=c*dx+s*dz,v=c*dz-s*dx;
  let a=p.points.at(-1);
  for(const b of p.points){
   if((b.x-a.x)*(v-a.z)>(b.z-a.z)*(u-a.x))return false;
   a=b;
  }
  return true;
 }
 function surface(x,z){
  if(solid(x,z))return level;
  for(const p of pieces)if(p.r>.4&&abs(x-p.x)<p.r&&abs(z-p.z)<p.r&&onPiece(p,x,z))return p.y;
  return null;
 }
 function contact(pos,feet,height,dt,push){
  if(feet>.18||feet+height<-.15)return;
  for(const p of pieces){
   const x=pos.x-p.x,z=pos.z-p.z,d=hypot(x,z)||.001;
   if(d>p.r+.24)continue;
   if(feet>=-.085){
    if(p.r>.4&&onPiece(p,pos.x,pos.z)){
     p.load=1;
     const v=hypot(p.vx,p.vz);
     if(v>.001)push(p.vx/v,p.vz/v,v*dt,1);
    }
    continue;
   }
   const nx=x/d,nz=z/d,overlap=p.r+.24-d,share=1/(1+p.r*p.r*1.8);
   const moved=shift(p,-nx*overlap*share,-nz*overlap*share)?overlap*share:0;
   const force=min(1.18,.69*moved/max(.002,dt));
   p.vx-=nx*force;p.vz-=nz*force;p.spin+=force*.47;
   push(nx,nz,overlap-moved,moved?share:0);
  }
 }
 return {surface,contact,pieces};
}
