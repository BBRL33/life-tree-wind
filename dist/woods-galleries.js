// The floor plan owns the topology. Deform the same coordinates for the
// walk boundary, the rock lining, timber sets and both rails of a curve.
import * as T from 'three';
const {sin,cos,abs,min,max,hypot,PI,round}=Math;
const {lerp,smoothstep:ss}=T.MathUtils;

export function galleryNetwork(studio,route,cover,seats,field,plan,put,over){
 const {cells,pitch:w,get,directions,contains}=plan,R=w/2,noise=studio.groundNoise;
 const seed=seats.map(s=>s.title||s.id).sort().join('|');
 const rand=studio.seeded('underground '+seed);
 const links=[...new Set(Array.from(cells.values(),c=>c.link).filter(Boolean))];
 const choices=links.map(([i,j])=>{
  const mined=[i,j].some(k=>seats[k].setting.variant==='mine');
  return studio.seeded('shaft '+[i,j].map(k=>seats[k].title||seats[k].id).sort().join('|'))()+(mined?.35:0);
 });
 // Keep variety in longer systems, even for a very unlucky seed.
 const modes=choices.map(score=>score>.63);
 if(modes.length>1&&modes.every(m=>m===modes[0])){
  modes[choices.indexOf((modes[0]?min:max)(...choices))]=!modes[0];
 }
 const network=field.network;
 for(const c of cells.values())c.mine=!!modes[links.indexOf(c.link)];
 function radius(x,z){
  let d=Infinity;
  for(const s of seats)d=min(d,(s.x-x)**2+(s.z-z)**2);
  return Math.sqrt(d);
 }
 const grade=(x,z)=>ss(radius(x,z),4.88,9.4)*(
  .42*sin(.334*x+.136*z)+.31*cos(.386*z-.088*x)+.094*(noise(x*.93,z*.93,3)-.5));
 network.grade=grade;
 // Restrict distortion by the chamber thresholds. The bounded derivative
 // lets Walk invert this mapping without a per-frame triangle search.
 function bend(x,z){
  const t=ss(radius(x,z),5.9,10.8);
  return [x+t*(.78*sin(.48*z+.25)+.14*sin(.97*z-.11*x)),
   z+t*(.75*cos(.46*x-.44)+.16*sin(1.1*x+.12*z))];
 }
 function grid(x,z){
  let a=x,b=z;
  for(let i=0;i<9;i++){
   const [u,v]=bend(a,b);
   a+=x-u;b+=z-v;
   if(abs(x-u)+abs(z-v)<.0005)break;
  }
  return [a,b];
 }
 network.centre=(i,j)=>bend(i*w,j*w);
 network.lines=plan.lines.map(line=>line.map(p=>{
  const [x,z]=bend(p.x,p.z);
  return {x,z};
 }));
 network.contains=(x,z)=>{
  const [a,b]=grid(x,z),c=get(round(a/w),round(b/w));
  if(!c)return contains(a,b);
  return directions.every(([u,v],i)=>c.open[i]||(a-c.x*w)*u+(b-c.z*w)*v<R-(c.mine?.43:.36));
 };

 const rock=()=>({pos:[],uv:[],colors:[],index:[]});
 const walls=rock(),roof=rock(),bed=rock(),outcrops=[];
 function patch(dst,n,m,vertex){
  const offset=dst.pos.length/3;
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   const [x,y,z,c,light,u,v]=vertex(i/n,j/m);
   dst.pos.push(x,y,z);dst.uv.push(u*.29+.045*sin(v*3),v*.36+.031*cos(u*4));
   dst.colors.push(c.r*light,c.g*light,c.b*light);
   if(i&&j){
    const k=offset+i+j*(n+1);
    dst.index.push(k-n-2,k-1,k,k-n-2,k,k-n-1);
   }
  }
 }
 function mesh(data,parent,name){
  if(!data.index.length)return;
  const g=new T.BufferGeometry();
  for(const [name,items,count] of [['position',data.pos,3],['color',data.colors,3],['uv',data.uv,2]])
   g.setAttribute(name,new T.Float32BufferAttribute(items,count));
  g.setIndex(data.index);g.computeVertexNormals();
  const stone=studio.GT?.earth||studio.GT?.rock;
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.92,map:stone?.map||null,normalMap:stone?.nor||null});
  mat.normalScale.setScalar(.41);
  mat.userData.mineral=true;
  const o=new T.Mesh(g,mat);o.name=name;o.receiveShadow=true;parent.add(o);
 }
 const colors={crystal:'#89789b',ice:'#8ab4ca',limestone:'#ae997e',mine:'#90745e'};
 const tint=(x,z)=>new T.Color(colors[field.nearest(x,z).setting.variant]||'#897666');
 const gravel=new T.Color('#998269');
 const density=cells.size>300?7:12;
 // Extend into the opening cut in the existing chamber lining.
 const sections=[...cells.values()];
 for(const s of seats){
  const x=round(s.x/w),z=round(s.z/w)+2,door=get(x,z+1);
  const open=!!door?.door;
  sections.push({x,z,open:[open,false,true,false],mine:open&&door.mine,neck:true});
  patch(bed,34,34,(u,v)=>{
   const a=(u-.5)*11,b=(v-.5)*11,h=ss(hypot(a,b),1.4,3.8)*ss(abs(a)+max(0,-b),.65,1.5);
   const grit=noise(a*1.61,b*1.61,3);
   const sill=ss(b,3.26,3.93)*(1-ss(abs(a),1.18,1.63));
   return [s.x+a,h*(.145*grit-.065)-.014-.12*sill,s.z+b,tint(s.x,s.z),.67+grit*.55,a,b];
  });
 }
 // Continuous crown profile across cell seams, including T-junctions.
 function top(a,b,x,z){
  // Resolve samples on cell edges identically from either side.
  const i=round(a/w+1e-6),j=round(b/w+1e-6),c=get(i,j);
  if(!c)return 2.58;
  let d=1;
  for(let k=0;k<4;k++)if(!c.open[k]){
   const [u,v]=directions[k];d=min(d,(R-u*(a-i*w)-v*(b-j*w))/R);
  }
  const wide=ss(radius(x,z),5.95,8.7);
  return 2.58+wide*(.38*(noise(x*1.67,z*1.67,3)-.5)+.63*Math.sqrt(max(0,d)));
 }
 function point(a,b){
  const [x,z]=bend(a,b);
  return {x,z,h:grade(x,z)};
 }
 function lantern(x,y,z){
  put('round','#ffb751',x,y,z,.143,.245,.143,0,0,true);
  // GroundLife selects the nearest lights in the same budget as the
  // chamber fixtures. Light stays at the lantern when the walker turns.
  const lamp=new T.PointLight('#ffad52',1.95,3.8);
  lamp.name='Gallery lantern';
  lamp.position.set(x,y,z);
  route.add(lamp);
  for(const side of [-1,1]){
   put('round','#483926',x,y+side*.143,z,.211,.051,.211);
   for(const t of [-1,1])put('box','#684628',x+.061*side,y,z+.061*t,.014,.27,.014);
  }
  put('round','#af7435',x,y+.194,z,.102,.076,.102);
 }
 function frame(x,z,dir){
  const [u,v]=directions[dir],a=point(x-v*.93,z+u*.93),b=point(x+v*.93,z-u*.93);
  const yaw=Math.atan2(a.z-b.z,b.x-a.x),len=hypot(a.x-b.x,a.z-b.z),y=min(a.h,b.h)+2.39;
  for(const [side,p] of [[-1,a],[1,b]]){
   const h=y-p.h;
   put('box','#795132',p.x,p.h+h*.5-.06,p.z,.19,h+.19,.206,yaw);
   for(const k of [.14,h-.25]){
    put('box','#433e39',p.x,p.h+k,p.z,.21,.114,.23,yaw);
    for(const t of [-1,1])put('round','#b88956',p.x+t*.122*sin(yaw),p.h+k,p.z+t*.122*cos(yaw),.054,.041,.054);
   }
   put('box','#98653e',p.x-side*.246*cos(yaw),y-.266,p.z+side*.246*sin(yaw),.126,.755,.147,yaw,side*.788);
  }
  put('box','#946441',(a.x+b.x)*.5,y,(a.z+b.z)*.5,len+.52,.215,.256,yaw);
  put('box','#b38458',(a.x+b.x)*.5,y+.137,(a.z+b.z)*.5,len+.59,.078,.334,yaw);
 }
 function track(x,z,dirs){
  if(dirs.length<2)return;
  // Round the bend with tangent-matched curves. At a branch the rails
  // continue down the main run, leaving room for the side footpath.
  const from=dirs.find(k=>dirs.includes((k+2)%4))??dirs[0];
  const to=dirs.includes((from+2)%4)?(from+2)%4:dirs[1];
  const [a,b]=directions[from],[u,v]=directions[to];
  const arc=t=>point(x+R*(a*(1-t)**2+u*t*t),z+R*(b*(1-t)**2+v*t*t));
  let prev;
  for(let i=0;i<=12;i++){
   const t=i/12,p=arc(t),l=arc(t-.001),r=arc(t+.001);
   const yaw=Math.atan2(r.x-l.x,r.z-l.z),dx=cos(yaw),dz=-sin(yaw);
   if(i%3===1){
    const left=grade(p.x-dx*.399,p.z-dz*.399),right=grade(p.x+dx*.399,p.z+dz*.399);
    put('box','#584230',p.x,(left+right)*.5+.034,p.z,1.19,.082,.152,yaw,Math.atan2(right-left,.798));
   }
   const row=[-1,1].map(s=>[p.x+dx*s*.399,p.z+dz*s*.399]);
   if(prev)for(let j=0;j<2;j++){
    const [ax,az]=prev[j],[bx,bz]=row[j],mx=(ax+bx)/2,mz=(az+bz)/2;
    const turn=Math.atan2(ax-bx,az-bz),length=hypot(bx-ax,bz-az);
    const slope=Math.atan2(grade(bx,bz)-grade(ax,az),length);
    // Local X follows the rail, so roll follows its grade.
    put('box','#6c4936',mx,grade(mx,mz)+.091,mz,length+.015,.089,.067,turn+PI/2,slope);
    put('box','#afa699',mx,grade(mx,mz)+.141,mz,length+.015,.026,.074,turn+PI/2,slope);
   }
   prev=row;
  }
 }
 for(const c of sections){
  const x=c.x*w,z=c.z*w,color=tint(x,z),stone=field.nearest(x,z).setting.variant;
  const open=[],edges=[];
  for(let k=0;k<4;k++)(c.open[k]?open:edges).push(k);
  for(const [dst,ceiling] of [[bed,false],[roof,true]])patch(dst,density,density,(u,v)=>{
   const a=x+w*(u-.5),b=z+w*(v-.5),p=point(a,b),n=noise(p.x*2.9,p.z*2.9,3);
   const h=ceiling?top(a,b,p.x,p.z):.032*(n-.5);
   return [p.x,p.h+h,p.z,ceiling?color:gravel,ceiling?.47+.56*n:.58+.73*n,p.x,p.z];
  });
  for(const i of edges){
   const [u,v]=directions[i];
   const at=(t,d)=>[x+u*(R-d)+v*t,z+v*(R-d)-u*t];
   patch(walls,density,14,(s,t)=>{
    const [a,b]=at((s-.5)*w,0),p=point(a,b),h=top(a,b,p.x,p.z);
    const n=noise(p.x+1.77*t,p.z-3.3*t,4),seam=sin(PI*s);
    const relief=(c.mine?.07:.16)*seam*(.3+n+.36*cos(17*t+5*n));
    const lip=seam*((c.mine?.22:.44)*ss(t,.59,1)+.116*(1-ss(t,0,.17)));
    const d=(relief+lip)*sin(PI*t)**.34;
    const shade=.44+.71*n+.083*sin(26*t+7*n);
    return [p.x-u*d,p.h+lerp(-.12,h,t),p.z-v*d,color,shade,a*v-b*u,p.h+h*t];
   });
   if(!c.mine&&!c.neck)for(let j=0;j<6;j++){
    const t=(rand()-.5)*1.86,[a,b]=at(t,.028),p=point(a,b);
    const h=j<3?.16+rand()*.24:j===3?1.34:2.41+rand()*.34;
    const r=.26+rand()*.16,shade=color.clone().multiplyScalar(.51+.4*rand());
    outcrops.push([p.x,p.h+h,p.z,.34+rand()*.38,r*(j===3?2.4:1.66),r,shade,i*PI/2,.34*rand()-.17]);
   }
   for(let j=0;j<8;j++){
    const [a,b]=at((rand()-.5)*2.23,.16+.26*rand()),p=point(a,b),r=.05+.13*rand();
    outcrops.push([p.x,p.h+.023,p.z,r*.88,r*.61,r*.85,rand()>.5?'#826855':'#796e62',rand()*PI,rand()]);
    if(c.mine||c.neck)continue;
    const size=.17+.54*rand();
    if(rand()<.56)over('quartz',stone==='ice'?'#c6f1ff':'#8e806d',p.x,p.h+top(a,b,p.x,p.z)-size*.24,p.z,r,size,r,0,PI);
    if(j%3===0)put('quartz',stone==='ice'?'#79c1df':stone==='crystal'?'#a78cd1':'#aa947c',p.x,p.h+.24*size,p.z,r*1.4,size,r,0,(rand()-.5)*.6);
   }
  }
  if(c.mine){
   for(const i of open){
    const [u,v]=directions[i];
    if(i>=2&&get(c.x+u,c.z+v)?.mine)continue;
    frame(x+u*R,z+v*R,i);
   }
   track(x,z,open);
  }
  if(edges.length&&(c.neck||c.mine||abs(c.x+c.z)%2===0)){
   const [u,v]=directions[edges[0]],p=point(x+u*.81,z+v*.81);
   const h=p.h+(c.mine?1.57:.51);
   if(c.mine){
    const wall=point(x+u*R,z+v*R),dx=wall.x-p.x,dz=wall.z-p.z;
    const yaw=Math.atan2(dx,dz);
    put('box','#543923',p.x+dx*.5,h-.175,p.z+dz*.5,.17,.068,hypot(dx,dz)+.24,yaw);
    put('box','#362d27',wall.x-dx*.32,h-.21,wall.z-dz*.32,.204,.37,.095,yaw);
   }
   else put('pod','#826f5d',p.x,p.h+.12,p.z,.47,.46,.46);
   lantern(p.x,h,p.z);
  }
 }
 const skin=new T.MeshStandardMaterial({roughness:.93,map:studio.GT?.earth?.map||null});
 const ledges=new T.InstancedMesh(studio.nature.rock(7,2),skin,outcrops.length);
 const o=new T.Object3D();
 outcrops.forEach(([x,y,z,w,h,d,tint,yaw,roll],i)=>{
  o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,yaw,roll);o.updateMatrix();
  ledges.setMatrixAt(i,o.matrix);ledges.setColorAt(i,new T.Color(tint));
 });
 ledges.name='Limestone shelves and scree';ledges.receiveShadow=true;route.add(ledges);
 mesh(bed,route,'Undulating gallery floor');
 mesh(walls,route,'Stratified passage walls');
 mesh(roof,cover,'Vaults');
}
