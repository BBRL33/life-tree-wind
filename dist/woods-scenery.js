import * as T from 'three';
import {builder} from './woods-routes.js?v=102';
const {sin,cos,abs,min,max,hypot,PI}=Math;
const {lerp,smoothstep:ss}=T.MathUtils;
// The outer landscape takes over after the last local planting ring.
// Colours are linear. Cover channels select snow, sand, rock and paving.
const regions={
 woodland:[0x637546,-1],valley:[0x7e826b,2],fields:[0xb8a957,-1],
 coast:[0xc6ab7b,1],city:[0x838483,3],ice:[0xc4d6df,0],
 dunes:[0xc68051,1],basalt:[0x56464b,2],space:[0x746192,2]
};
for(const k of Object.keys(regions))regions[k][0]=new T.Color(regions[k][0]).toArray();
export function outerTerrain(theme,x,z,y,color,cover,mix,broad,grain,noise){
 if(!mix)return y;
 const [rgb,layer]=regions[theme];
 const hill=noise(x*.052,z*.042,5),ridge=1-abs(2*hill-1);
 let height=.61+hill*3.3+broad*1.27,tone=.62+.54*grain+.33*broad;
 switch(theme){
  case 'valley':case 'ice':
   height=.72+max(0,hill-.17)*15+ridge*ridge*3.6+broad*2;
   tone*=.61+broad*.67;break;
  case 'fields':{
   const u=x*.78+z*.63,v=z*.78-x*.63;
   const crop=sin(Math.floor(u/8)*7+Math.floor(v/14)*2.3);
   tone*=.87+.24*crop+.08*sin(8*u+sin(v*.8));
   height=.52+hill*1.6+.064*sin(3*u);break;
  }
  case 'coast':
   height=-2.68+3.65*hill+.78*broad+.13*grain;
   tone*=height<0?.52:1;break;
  case 'city':height=.57+.32*hill;break;
  case 'dunes':
   height=.73+1.7*hill+1.45*(.5+.5*sin(x*.45+z*.26+hill*9))**1.9+ss(broad,.5,.68)*3.2;
   tone+=.09*cos(8*height);break;
  case 'space':case 'basalt':{
   const r=hypot(sin(.131*x+.7*hill),sin(.125*z+.6*broad));
   height=.56+hill*4.41+2.7*Math.exp(-((r-.76)**2)*39)+.61*broad;
   tone*=.6+grain*.83;break;
  }
 }
 for(let i=0;i<3;i++)color[i]=lerp(color[i],rgb[i]*tone,mix);
 for(let i=0;i<4;i++)cover[i]=lerp(cover[i],+(layer===i),mix);
 if(theme==='valley')cover[0]=max(cover[0],mix*ss(height,8,11));
 return lerp(y,height,mix);
}

// Route each story link between the two habitat approaches.
// Shared least-cost search for point-to-point trails and routes that can
// leave the wood through any edge. Return the winning cell chain in order.
export function gridSearch(map,width){
 // Dense woods can have 66 roads. Reuse the search buffers and take
 // the lowest-cost cell from a heap, without rescanning the frontier.
 const cost=new Float64Array(map.length),prior=new Int32Array(map.length);
 const closed=new Uint8Array(map.length),queue=[];
 function push(n,score){
  let i=queue.length;
  while(i>0){
   const parent=(i-1)>>1;
   if(queue[parent].score<=score)break;
   queue[i]=queue[parent];i=parent;
  }
  queue[i]={n,score};
 }
 function pop(){
  const first=queue[0].n,last=queue.pop();
  if(queue.length){
   let i=0;
   while(2*i+1<queue.length){
    let child=2*i+1;
    if(child+1<queue.length&&queue[child+1].score<queue[child].score)child++;
    if(last.score<=queue[child].score)break;
    queue[i]=queue[child];i=child;
   }
   queue[i]=last;
  }
  return first;
 }
 return (sources,done,estimate,penalty)=>{
  cost.fill(Infinity);prior.fill(-1);closed.fill(0);queue.length=0;
  for(const k of sources){cost[k]=0;push(k,estimate(k));}
  while(queue.length){
   const k=pop();
   if(closed[k])continue;
   if(done(k)){
    const line=[];
    for(let i=k;i>=0;i=prior[i])line.push(i);
    return line.reverse();
   }
   closed[k]=1;
   for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++){
    const n=k+x+z*width;
    if(k%width+x<0||k%width+x>=width||n<0||n>=map.length||closed[n])continue;
    const d=cost[k]+(x&&z?Math.SQRT2:1)+map[n]+penalty(k,n);
    if(d>=cost[n])continue;
    cost[n]=d;prior[n]=k;push(n,d+estimate(n));
   }
  }
  return [];
 };
}

export function trails(seats,scale,pairs,routes,fitSpans){
 if(!pairs?.length)return ()=>5;
 // Plan from the outer landing, then carry each link straight over the
 // deck to the tree. Never bend, grid-snap or smooth a bridge itself.
 const approaches=seats.map(s=>{
  const deck=routes?.decks?.get(s);
  if(!deck)return [{x:s.x,z:s.z+(s.direct?0:s.palette.reef?8.7:s.palette.route==='street'?4.8:s.palette.raised?6.4:s.palette.inside?4.6:4.1)}];
  const step=deck.length/2+.29;
  const bank=k=>({x:deck.x+k*step*deck.axis.x,z:deck.z+k*step*deck.axis.z});
  const near=bank(-1),far=bank(1);
  const start={x:s.x,z:s.z+(deck.kind==='catwalk'?.65:1.14)};
  const path=[start,near,deck,far];
  if(deck.kind==='catwalk'){
   // Pass between the east vessels, then skirt the acid lagoon on the
   // open south side, clear of the refinery buildings to the north.
   for(const [x,z] of [[6.58,0],[7.07,.36],[7.22,1.14],[7.22,2.63],[7.17,3.88],[7.03,4.77]])
    path.push({x:s.x+x,z:s.z+z});
  }
  return path;
 });
 const starts=approaches.map(line=>line.at(-1));
 // A link coming from the tree bank should not cross the same water
 // twice. Keep at least one link over each local bridge.
 const eastern=seats.map(()=>-Infinity);
 for(const [a,b] of pairs){
  eastern[a]=max(eastern[a],seats[b].x);
  eastern[b]=max(eastern[b],seats[a].x);
 }
 function entrance(i,other){
  const line=approaches[i],deck=routes?.decks?.get(seats[i]);
  if(!deck||deck.kind==='catwalk'||seats[other].x>deck.x||seats[other].x===eastern[i])return line;
  return line.slice(0,2);
 }
 const paths=[];
 const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
 const x0=Math.floor(min(...seats.map(s=>s.x)))-11,z0=Math.floor(min(...starts.map(s=>s.z)))-18;
 const width=Math.ceil(max(...starts.map(s=>s.x))-x0)+12,depth=Math.ceil(max(...starts.map(s=>s.z))-z0)+6;
 const map=new Float32Array(width*depth);
 const point=i=>({x:x0+i%width,z:z0+Math.floor(i/width)});
 const index=p=>Math.round(p.x-x0)+Math.round(p.z-z0)*width;
 for(let i=0;i<map.length;i++){
  const p=point(i);
  const wet=routes?.water(p.x,p.z);
  if(wet?.edge<.56)map[i]=distance(wet.route.seat,p)<7.8?130:3.9;
  for(const s of seats){
   const dx=abs(p.x-s.x),dz=p.z-s.z,r=hypot(dx,dz);
   if(r>12*scale||s.direct)continue;
   const margin=s.palette.reef?8.2:s.palette.route==='street'?8.5:s.palette.raised?6.3:s.palette.inside?4.7:5.86;
   const deck=routes?.decks?.get(s);
   if(deck){
    const u=p.x-s.x;
    if(hypot(p.x-deck.x,p.z-deck.z)<deck.length/2-.1||
       deck.kind==='catwalk'&&r<8.33||
       deck.kind==='obsidian'&&u>-.62&&u<3.62&&dz> -10.5&&dz<8.11&&
        !(u>1.86&&abs(p.z-deck.z)<.83)){
     map[i]=180;continue;
    }
    if(u>deck.x-s.x&&abs(p.z-deck.z)<1.11)continue;
   }
   const lane=dz>0&&dx<1.72;
   const penalty=lane?.2:1-ss(r,margin,margin+1.55);
   map[i]=max(map[i],penalty*(r<margin-1?60:6));
  }
 }
 const search=gridSearch(map,width);
 // Bend the routed centreline in clear terrain. Measure along the path
 // so diagonal stretches and turns have the same gentle rhythm.
 function curve(line,phase){
  const last=line.length-1,arc=new Float64Array(line.length);
  for(let i=1;i<=last;i++)arc[i]=arc[i-1]+distance(line[i-1],line[i]);
  const length=arc[last],span=min(2.15,length*.066),lead=min(10,length*.3);
  const wavelength=33+5*cos(phase);
  const bent=line.map((p,i)=>{
   if(!i||i===last||map[index(p)]>0)return p;
   const a=line[max(0,i-3)],b=line[min(last,i+3)],s=arc[i];
   const wave=.76*sin(2*PI*s/wavelength+phase)+.31*sin(.109*s-phase);
   const offset=span*wave*ss(min(s,length-s),0,lead)/(distance(a,b)||1);
   const dx=(a.z-b.z)*offset,dz=(b.x-a.x)*offset;
   // Stop a bend at the edge of a habitat or a protected entrance.
   let q=p;
   for(let t=.25;t<=1;t+=.25){
    const next={x:p.x+t*dx,z:p.z+t*dz};
    if(map[index(next)]>0)break;
    q=next;
   }
   return q;
  });
  // Round grid corners symmetrically without cutting through obstacles.
  for(let pass=0;pass<6;pass++){
   let prev=bent[0];
   for(let i=1;i<last;i++){
    const p=bent[i],next=bent[i+1];
    const q={x:(prev.x+2*p.x+next.x)/4,z:(prev.z+2*p.z+next.z)/4};
    if(map[index(q)]<=map[index(p)])bent[i]=q;
    prev=p;
   }
  }
  return bent;
 }
 function route(a,b,phase){
  const from=index(a),to=index(b),goal=point(to),length=distance(a,b)||1;
  const dx=(b.x-a.x)/length,dz=(b.z-a.z)/length;
  const steps=search([from],n=>n===to,n=>distance(point(n),goal),(k,n)=>{
   const p=point(n);
   return .032*abs((p.x-a.x)*dz-(p.z-a.z)*dx);
  });
  const line=[b,...steps.slice(1,-1).reverse().map(point),a];
  return curve(line,phase);
 }
 // Give each undirected link a repeatable shape, independent of link order.
 for(const [i,j] of pairs){
  const a=min(i,j),b=max(i,j);
  const left=entrance(a,b),right=entrance(b,a);
  const link=route(left.at(-1),right.at(-1),a*2.4+b*1.41+.79);
  paths.push([...right.slice(0,-1),...link,...left.slice(0,-1).reverse()]);
 }
 fitSpans?.({lines:paths});
 // Index short path sections locally, instead of checking every section
 // of every trail for every terrain vertex.
 const cells=new Map(),key=(x,z)=>Math.floor(x/3)*1000+Math.floor(z/3);
 for(const line of paths){
  let station=0;
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z;
   const part={a,dx,dz,len:dx*dx+dz*dz||1,station,length:hypot(dx,dz)};
   station+=part.length;
   const reach=Math.max(1,Math.ceil((Math.max(abs(dx),abs(dz))+2.1)/3));
   for(let u=-reach;u<=reach;u++)for(let v=-reach;v<=reach;v++){
    const k=key(a.x,a.z)+u*1000+v;
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push(part);
   }
  }
 }
 const pathAt=(x,z,section)=>{
  const near=cells.get(key(x,z));if(!near)return 5;
  let best=25;
  for(const {a,dx,dz,len,station,length} of near){
   const u=x-a.x,v=z-a.z,t=max(0,min(1,(u*dx+v*dz)/len));
   const d=(u-dx*t)**2+(v-dz*t)**2;
   if(d>=best)continue;
   best=d;
   if(section){section.x=u-dx*t;section.z=v-dz*t;section.along=station+t*length;}
  }
  return Math.sqrt(best);
 };
 pathAt.lines=paths;
 return pathAt;
}

// Batch the skyline and clustered, uneven tree line across the entire wood.
export function backdrop(studio,world,seats,field){
 const {theme,scale}=field,rand=studio.seeded('outer '+theme),bins=new Map();
 const X=max(...seats.map(s=>abs(s.x))),Z=max(...seats.map(s=>abs(s.z)));
 const nearest=(x,z)=>min(...seats.map(s=>hypot(x-s.x,z-s.z)));
 function add(kind,x,y,z,w,h,d,colour){
  if(!bins.has(kind))bins.set(kind,[]);
  bins.get(kind).push([x,y,z,w,h,d,colour,rand()*6.28]);
 }
 const city=theme==='city',dry=['dunes','basalt','space'].includes(theme);
 const pine=['ice','valley'].includes(theme);
 const rocky=dry||pine||theme==='coast';
 if(field.pavement)streetDetails(studio,world,field,X,Z);
 if(city&&!field.roofs?.length){
  // Use the same glazed facades and rooftop equipment as the local city.
  const blocks=studio.buildSettlement('city','plain',{hazed:m=>m,compact:true,seeded:studio.seeded,
   skylineOnly:true,groundTextures:studio.GT,glowTex:studio.glowTex,woodsFloor(x,z){
    const a=x*.39,b=z*.39;
    if(field.reserved(a,b,3.2)||abs(a)>X+53||abs(b)>Z+53||nearest(a,b)<21*scale||abs(a)<X+6&&abs(b)<Z+6||field.pathAt(a,b)<4.98)return null;
    if(['city','town','rooftop'].includes(field.nearest(a,b).setting.place))return null;
    return field.heightAt(a,b)/.39-.44;
   }});
  blocks.g.scale.setScalar(.39);blocks.dress(seats[0].climate,0);world.add(blocks.g);
  (field.cleanup??=[]).push(()=>{blocks.g.removeFromParent();blocks.dispose();});
 }
 const n=min(1740,Math.round((X+39)*(Z+39)*(dry?.22:.49)));
 for(let i=0;i<n;i++){
  const x=(rand()*2-1)*(X+44),z=(rand()*2-1)*(Z+44);
  const d=nearest(x,z);
  if(field.reserved(x,z,1.82)||field.pathAt(x,z)<2.3||d<8.2*scale||d>51||abs(x)<X+4&&z>Z&&z<Z+10)continue;
  if(field.onStreet(x,z,.44))continue;
  const y=field.heightAt(x,z);
  if(y<.03)continue;
  const front=z>Z&&x>-X-6&&x<X+6,far=ss(d,12,32);
  const size=(.61+rand()**1.6*3.17+far*1.24)*(front?.31:1);
  if(seats.some(s=>abs(x-s.x)<2.28&&z>s.z&&z<s.z+11*scale))continue;
  if(rocky&&(dry||rand()<.45)){
   const monolith=dry&&d>14&&rand()<.12;
   const width=size*(.41+.4*far);
   if(field.pathAt(x,z)<width+1.35)continue;
   const h=monolith?size*2.07:width*(theme==='coast'?.97:.51);
   const tint=theme==='dunes'?'#b7704f':theme==='ice'?'#abbcca':theme==='space'?field.lunar?'#888796':'#786297':theme==='basalt'?'#504346':'#887f70';
   add('rock',x,y+h*.12,z,width,h,width*.76,tint);
   if(theme==='space'&&!field.lunar&&monolith)add('prism',x,y+h,z,.42,h*.7,.36,'#ae8cf1');
  }else{
   if(city&&d>21||theme==='fields'&&abs(sin((x*.78+z*.63)*PI/8))>.31)continue;
   if(theme==='ice'&&rand()<.6)continue;
   const tint=theme==='ice'?'#c5d7dc':pine?'#72937c':theme==='fields'?'#d1c66a':'#88a45a';
   const breadth=size*(city?.47:.68);
   add(pine?'pine':'tree',x,y-.19,z,breadth,size*(pine?1.25:1),breadth,tint);
  }
 }
 const m=new T.Object3D();
 for(const [k,rows] of bins){
  const stone=k==='rock',prism=k==='prism';
  const g=stone?studio.nature.rock(9,4):prism?new T.OctahedronGeometry(1,1):studio.nature.plant(k,1,true);
  const material=stone?new T.MeshStandardMaterial({roughness:.94}):prism?
   new T.MeshStandardMaterial({roughness:.38,metalness:.35,emissive:'#3e2158'}):studio.nature.leaves();
  if(stone)material.userData.mineral=true;
  const mesh=new T.InstancedMesh(g,material,rows.length);
  rows.forEach(([x,y,z,w,h,d,c,a],i)=>{
   m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(0,a,prism?.19:0);
   m.updateMatrix();mesh.setMatrixAt(i,m.matrix);mesh.setColorAt(i,new T.Color(c).multiplyScalar(.68+.58*rand()));
  });
  mesh.name='Outer '+theme+' '+k;mesh.receiveShadow=mesh.castShadow=true;
  if(stone)mesh.userData.walkRock=true;
  else mesh.userData.walkKind=prism?'post':'trunk';
  world.add(mesh);
 }
}

// Place lamps on actual kerbs. Keep junctions, approach lanes, tracks,
// bridges and the lift landing free, including after a layout change.
function streetDetails(studio,world,field,X,Z){
 const crew=new T.Group(),kit=builder(crew),put=kit.piece;
 crew.name='Street lighting and parked cars';world.add(crew);
 const volumes=crew.userData.walkVolumes=[],placed=[],lights=[];
 const steel='#34414e',rim='#788991',warm='#ffc979';
 function lamp(x,z,y,yaw,town,lit){
  placed.push({x,z});
  const along=sin(yaw),across=cos(yaw),h=town?1.68:2.23;
  const pole=town?'#41372f':steel;
  put('round',pole,x,y+h*.5-.02,z,.059,h+.12,.059);
  put('round',pole,x,y+.15,z,.123,.36,.123);
  for(const k of [.036,.338,h-.11])put('round',rim,x,y+k,z,.134,.046,.134);
  const arm=town?0:.39,a=x+arm*along,b=z+arm*across;
  if(town){
   put('round','#5c4638',x,y+h+.22,z,.292,.077,.292);
   put('round',lit?'#ffcf80':'#b4b0a6',x,y+h+.098,z,.192,.183,.192,0,0,lit);
   for(const u of [-1,1])for(const v of [-1,1])
    put('box',pole,x+u*.081,y+h+.103,z+v*.081,.019,.223,.019);
   put('round',rim,x,y+h+.29,z,.069,.109,.069);
  }else{
   put('box',steel,x+.209*along,y+h,z+.209*across,.065,.072,.514,yaw);
   put('box',rim,a,y+h-.024,b,.198,.085,.334,yaw);
   put('box',lit?'#ffdd9a':'#e4e6ea',a,y+h-.083,b,.155,.041,.271,yaw,0,lit);
  }
  volumes.push([x,y,z,.106,h,.106,'post']);
  if(lit){
   const bulbY=y+h+(town?.098:-.165);
   field.streetLight(a,bulbY,b);
   if(abs(a)<X+12&&abs(b)<Z+12)lights.push([a,bulbY,b]);
  }
 }
 const pitch=field.pitch,n=Math.ceil((X+32)/pitch),m=Math.ceil((Z+32)/pitch);
 for(let i=-n;i<n;i++)for(let j=-m;j<m;j++){
  const sign=(i+j)%2?1:-1,x=(i+.5)*pitch+sign*.985,z=(j+.5)*pitch+sign*1.23;
  if(field.reserved(x,z,.38)||field.pathAt(x,z)<1.69)continue;
  const y=field.heightAt(x,z),s=field.nearest(x,z);
  const [grid,clay]=field.pavement(x,z,s,y);
  if(grid<.98)continue;
  lamp(x,z,y,-sign*PI/2,clay>.5,s.palette.night);
  if((i*5+j*3)%4!==0||clay>.5)continue;
  const a=x-.44*sign,b=z+sign*(pitch*.5-1.23),h=field.heightAt(a,b);
  if(field.pavement(a,b,field.nearest(a,b),h)[0]<.98||field.pathAt(a,b)<2.31||
    field.reserved(a,b,1.08)||abs(field.heightAt(a,b-.82)-field.heightAt(a,b+.82))>.07)continue;
  const paint=['#813735','#ded7bc','#4d696f','#425470','#a39889'][abs(i*3+j)%5];
  put('box',paint,a,h+.263,b,.622,.312,1.52);
  put('box','#293949',a,h+.473,b,.546,.234,.916);
  put('box',paint,a,h+.61,b,.528,.067,.731);
  for(const t of [-1,1]){
   put('box',steel,a+t*.278,h+.49,b,.028,.223,.035);
   for(const side of [-1,1]){
    put('round','#252431',a+t*.292,h+.153,b+side*.467,.275,.095,.275,0,PI/2);
    put('round',rim,a+t*.343,h+.153,b+side*.467,.139,.017,.139,0,PI/2);
    put('box',sign===side?warm:'#d83521',a+t*.21,h+.326,b+side*.766,.143,.076,.034,0,0,s.palette.night);
   }
  }
  volumes.push([a,h,b,.662,.64,1.54,'box']);
 }
 for(const line of field.pathAt.lines||[]){
  let run=0,side=1;
  for(let i=1;i<line.length;i++){
   const p=line[i-1],q=line[i],dx=q.x-p.x,dz=q.z-p.z,d=hypot(dx,dz);
   run+=d;if(run<4.48||!d)continue;
   const s=field.nearest(p.x,p.z),town=s.setting.place==='town';
   const width=town?1.1:1.32,x=p.x+side*width*dz/d,z=p.z-side*width*dx/d;
   const y=field.heightAt(x,z),[grid,,link]=field.pavement(x,z,s,y);
   if(link<.94||field.pathAt(x,z)<width-.091||field.reserved(x,z,.35)||
    grid>.24&&field.onStreet(x,z,-.14)||placed.some(a=>hypot(a.x-x,a.z-z)<3))continue;
   lamp(x,z,y,Math.atan2(-side*dz,side*dx),town,s.palette.night);
   run=0;side=-side;
  }
 }
 kit.finish();
 // Nearby night lamps participate in the existing Woods light budget.
 for(const [x,y,z] of lights){
  const bulb=new T.PointLight(warm,2.7,3.9);
  bulb.position.set(x,y,z);crew.add(bulb);
 }
}

// Only cap the closed end. The through line meets the same sleepers and rails.
export function finishRoutes(studio,world,seat,field){
 const place=seat.setting.place;
 if(place!=='town'&&place!=='city')return;
 const group=new T.Group(),pieces=[],lights=[];
 const box=(x,y,z,w,h,d,c,a=0)=>pieces.push([x,y,z,w,h,d,c,a]);
 group.position.set(seat.x,seat.floor-.022,seat.z);group.scale.setScalar(.39);world.add(group);
 group.name=place==='town'?'Railway buffers and end signals':'Street approaches';
 const volumes=group.userData.walkVolumes=[];
 for(const side of [-1,1]){
  if(field.routes?.roads.some(r=>r.seat===seat&&r.side===side)&&place==='town')continue;
  if(place==='town'){
   const z=-10.25;
   for(const row of [-1,1]){
    const k=z+row*.72;
    box(19.23*side,.69,k,.2,1.18,.18,'#464548');
    box(19.44*side,.61,k,.16,1.35,.14,'#756454',-.59*side);
    box(19.14*side,.91,k,.32,.24,.22,'#bfc4c4');
    box(18.91*side,.91,k,.11,.38,.4,'#242829');
   }
   box(19.22*side,1.16,z,.32,.34,2.4,'#a1362a');
   for(let j=-2;j<=2;j++)box(19.02*side,1.16,z+j*.46,.08,.21,.27,'#ece4cb');
   box(19.44*side,1.57,z,.16,.58,.16,'#444945');
   lights.push([19.44*side,1.9,z,.25,.23,.22,'#ff2c20',0]);
   volumes.push([19.28*side,0,z,.57,1.41,2.41,'box']);
  }else{
   // Keep the front junction open where links join the cross street.
   if(field.routes?.roads.some(r=>r.seat===seat&&r.side===side))continue;
   for(let i=-2;i<=2;i++){
    const u=side*19.7,v=-10+i*1.22;
    box(u,.49,v,.18,.83,.18,'#4b5451');
    box(u,.82,v,.19,.11,.19,'#ebc785');
    volumes.push([u,0,v,.18,.9,.18,'box']);
   }
  }
 }
 for(const rows of [pieces,lights]){
  if(!rows.length)continue;
  const m=new T.Object3D(),geo=new T.BoxGeometry(),mat=rows===lights?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.75});
  const mesh=new T.InstancedMesh(geo,mat,rows.length);
  rows.forEach(([x,y,z,w,h,d,c,a],i)=>{
   m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.z=a;
   m.updateMatrix();mesh.setMatrixAt(i,m.matrix);mesh.setColorAt(i,new T.Color(c));
  });
  mesh.castShadow=mesh.receiveShadow=rows!==lights;group.add(mesh);
 }
}
