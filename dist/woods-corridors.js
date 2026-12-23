import * as T from 'three';
import {gridSearch} from './woods-scenery.js?v=101';

const {abs,min,max,sin,cos,hypot,ceil,floor,PI}=Math;
const {smoothstep:ss,lerp}=T.MathUtils;
const distance=(a,b)=>hypot(b.x-a.x,b.z-a.z);
const at=(p,d,h)=>({x:p.x+d.x*h,z:p.z+d.z*h});
const unit=(a,b)=>{const n=distance(a,b)||1;return {x:(b.x-a.x)/n,z:(b.z-a.z)/n};};
const normal=d=>({x:d.z,z:-d.x});

// Local queries are used at every terrain vertex and again by the walker.
// Index the actual segments, including the widening river in the far mesh.
function index(lines){
 const cells=new Map(),key=(x,z)=>floor(x/4)*10000+floor(z/4);
 for(const route of lines)for(let i=1;i<route.line.length;i++){
  const a=route.line[i-1],b=route.line[i],d=unit(a,b),n=distance(a,b);
  if(n<.001)continue;
  const segment={a,b,d,n,route},r=ceil((max(a.r,b.r)+3+n)/4);
  for(let u=-r;u<=r;u++)for(let v=-r;v<=r;v++){
   const k=key(a.x,a.z)+u*10000+v;
   if(!cells.has(k))cells.set(k,[]);
   cells.get(k).push(segment);
  }
 }
 return (x,z)=>{
  const list=cells.get(key(x,z));
  let best=3,winner;
  if(list)for(const {a,b,d,n,route} of list){
   const dx=x-a.x,dz=z-a.z,t=min(n,max(0,dx*d.x+dz*d.z));
   const r=lerp(a.r,b.r,t/n),l=dx-t*d.x,m=dz-t*d.z;
   if(abs(l)>r+best||abs(m)>r+best)continue;
   const edge=Math.sqrt(l*l+m*m)-r;
   if(edge<best){best=edge;winner={route,edge,d,r,x:a.x+t*d.x,z:a.z+t*d.z};}
  }
  return winner;
 };
}

export function fallsCenter(s,z){
 return s.x+2.75+.37*sin(.82*max(-4,z)+s.phase)+.37*sin(.72*(z+4))*ss(-z,4,7);
}
export const lipHeight=z=>3.02+.083*max(0,-z-4);
export function corridors(seats,{left,right,back,front},vent){
 const rivers=[],roads=[],sources=[],hazards=seats.filter(s=>['acid','lava'].includes(s.palette.liquid));
 const x0=floor(left)-4,z0=floor(back)-4,w=ceil(right)-x0+5,h=ceil(front)-z0+5;
 const point=k=>({x:x0+k%w,z:z0+floor(k/w)});
 const id=p=>Math.round(p.x-x0)+Math.round(p.z-z0)*w;
 const map=new Float32Array(w*h),search=gridSearch(map,w);
 // Penalize occupied plots and their entrances. Search both platform ends
 // together, so an adjacent habitat can force departure on the opposite side.
 function extend(s,kind,ports){
  const river=kind==='river',rail=kind==='rail',width=rail?.741:kind==='highway'?1.376:1.131;
  for(let i=0;i<map.length;i++){
   const p=point(i);
   let cost=0;
   for(const q of seats){
    const u=abs(p.x-q.x),v=p.z-q.z,own=s===q;
    const space=own?(river?4.5:7.8):q.palette.route==='street'?9.5:q.palette.reef?9.2:q.palette.raised||q.palette.inside?7.7:6.3;
    const gap=(q.palette.route==='street'?max(u,abs(v)):hypot(u,v))-space;
    cost+=gap<0?8+min(85,-gap*19):max(0,2-gap);
    if(!own&&v>0&&v<10&&u<2.65)cost+=60;
   }
   map[i]=cost;
  }
  for(const other of [...rivers,...roads])for(const p of other.line){
   const k=id(p);
   if(k>=0&&k<map.length&&distance(p,point(k))<1)map[k]+=5;
  }
  const edge=k=>min(k%w,w-1-k%w,floor(k/w),h-1-floor(k/w));
  const start=ports.map(p=>{
   // Give the train room to run straight out of the platform. Shorten
   // the approach if another plot sits just beyond this end.
   let lead=1.62;
   while(!river&&lead<5.6){
    const k=id(at(p,p.dir,lead+.5));
    if(edge(k)<1||map[k]>1)break;
    lead+=.5;
   }
   return id(at(p,p.dir,lead));
  });
  const result=search(start,k=>!edge(k),edge,(a,b)=>{
   const p=point(a),q=point(b);
   const dir=ports.length===1?ports[0].dir:ports[p.x<s.x?0:1].dir;
   return .42*(1-(q.x-p.x)*dir.x-(q.z-p.z)*dir.z);
  });
  const port=ports[start.indexOf(result[0])],end=point(result.at(-1));
  const out={x:end.x===x0?-1:end.x===x0+w-1?1:0,z:end.z===z0?-1:end.z===z0+h-1?1:0};
  const run=distance(port,point(result[0]));
  const tail=[port];
  for(let i=1;i<run-.48;i++)tail.push(at(port,port.dir,i));
  tail.push(...result.map(point));
  // Beyond the walk boundary, keep going into the fog. The coarse outer
  // terrain needs a broader cut or two dry vertices can pinch a stream shut.
  for(let j=1;j<=137;j++)tail.push(at(end,out,j));
  for(let pass=0;pass<(river?18:46);pass++){
   const prev=tail.slice();
   for(let i=1;i<tail.length-1;i++){
    const a=prev[i-1],b=prev[i],c=prev[i+1];
    const q={x:(a.x+b.x*2+c.x)*.25,z:(a.z+b.z*2+c.z)*.25};
    const lead=at(port,port.dir,i);
    const t=ss(i,0,river?3:2);
    tail[i]={x:lerp(lead.x,q.x,t),z:lerp(lead.z,q.z,t)};
   }
  }
  const line=tail.map((p,i)=>{
   const dir=unit(tail[max(0,i-1)],tail[min(tail.length-1,i+1)]);
   const beyond=max(0,left-p.x,p.x-right,back-p.z,p.z-front);
   const far=ss(beyond,3,36);
   const bend=river?(.58*sin(i*.49+s.phase)+1.62*sin(i*.22+s.phase))*(.42+.49*ss(beyond,0,12))*(1-far)
    +far*2.74*sin(.081*i+s.phase):1.24*sin(i*.074+s.phase);
   const q=at(p,normal(dir),bend*ss(i,1,river?6:12));
   q.r=river?.94+.114*sin(i*.65)+.082*beyond:width;
   return q;
  });
  return {line,kind,seat:s,side:port.side};
 }
 for(const s of seats){
  if(s.palette.route!=='stream'&&!s.site?.cliffFalls)continue;
  const falls=!!(s.site?.falls||s.site?.cliffFalls||s.setting.place==='waterfall');
  const port={x:fallsCenter(s,4),z:s.z+4,dir:{x:0,z:1}};
  const r=extend(s,'river',[port]),head=[];
  if(falls)sources.push(s);
  for(let z=falls?-3.05:-5.5;z<3.99;z+=.25){
   const pool=falls?1-ss(z,-3,-1.26):1-ss(z,-5.08,-2.77);
   head.push({x:fallsCenter(s,z),z:s.z+z,r:.94+pool*(falls?.61:1.36)+.07*sin(z*3)});
  }
  r.line.unshift(...head);rivers.push(r);
 }
 for(const s of seats){
  const {place,variant}=s.setting;
  if(place==='town'||place==='city'){
   const rail=place==='town',z=s.z-(rail?10.25:10)*.39;
   roads.push(extend(s,rail?'rail':'street',[-1,1].map(side=>({x:s.x+7.8*side,z,dir:{x:side,z:0},side}))));
  }else if(place==='liminal'&&variant==='highway'){
   for(const side of [-1,1])roads.push(extend(s,'highway',[{x:s.x-2.58,z:s.z+side*7.8,dir:{x:0,z:side},side}]));
  }
 }
 const water=index(rivers),road=index(roads);
 // These are also the coordinates used to construct the actual decks.
 // The refinery's east quay is graded at the outer foot of its catwalk.
 const decks=new Map();
 for(const s of hazards){
  const hot=s.palette.liquid==='lava';
  if(hot&&!vent)continue;
  const scale=hot?.315:.43,z=hot?6.45:0;
  const x=hot?vent.path(z)*scale:3.15;
  const reach=hot?max(vent.width(z)*1.65,1.34)*scale+.53:1.99;
  decks.set(s,{seat:s,kind:hot?'obsidian':'catwalk',x:s.x+x,z:s.z+z*scale,
   axis:{x:1,z:0},length:2*reach,scale});
 }
 return {rivers,roads,sources,water,road,hazards,decks,crossings:[]};
}

// Carve last, after road grading and biome blending. Never let a trail
// raise a dam or let a neighbouring biome change a river into acid.
export function shapeCorridors(routes,x,z,height,color,cover,grain,broad){
 const road=routes.road(x,z),water=routes.water(x,z);
 if(road){
  const t=1-ss(road.edge,.24,2.26);
  if(height>0)height=lerp(height,.446,t);
 }
 if(water){
  const {seat}=water.route,d=hypot(x-seat.x,z-seat.z);
  const edge=water.edge+.42*(grain-.48)+.37*(broad-.47);
  const t=1-ss(edge,.06,1.26);
  const level=lerp(-.71-.3*broad,.46,ss(edge,-.61,.44));
  const bed=lerp(height,level,t);
  // Let the estuary open into the sea without raising a sandbar.
  height=lerp(height,height<0?min(height,bed):bed,ss(d,1.3,1.92));
  const gravel=t*(1-ss(edge,0,.77));
  for(let k=0;k<3;k++)color[k]=lerp(color[k],[.3,.257,.194][k]*(.49+grain),gravel);
  cover[2]=max(cover[2],gravel*.6);
 }
 for(const s of routes.sources){
  const z0=z-s.z;
  if(z0< -10||z0> -2.5||abs(x-s.x)>8)continue;
  const u=abs(x-fallsCenter(s,z0)),rough=grain-.48;
  const shelf=ss(-z0+.07*rough,3.61,4.21)*(1-ss(-z0,7.82,9.91))*(1-ss(u+.28*rough,1.25,3.36));
  const bank=max(ss(u+.06*rough,.47,.92),ss(-z0,7.13,7.54));
  height=lerp(height,lipHeight(z0)-.25+bank*(.59+.72*broad+.43*rough),shelf);
  cover[2]=max(cover[2],shelf);
 }
 return {height,river:water?.edge<.67?water.route.seat:null};
}

// Derive spans from the same centrelines as the water and the paths. Keep
// nearby trails on a single crossing, and leave stepping stones off busy roads.
export function crossings(routes,pathAt,theme){
 const list=routes.crossings;
 function place(wet,dir,main){
  if(!wet)return;
  const existing=list.find(b=>b.seat===wet.route.seat&&distance(wet,b)<3.6);
  if(existing)return existing;
  const {x,z,d,route}=wet,s=route.seat;
  if(z<s.z-2.15&&distance(s,wet)<6)return;
  let axis=normal(d);
  if(dir){
   const sign=axis.x*dir.x+axis.z*dir.z<0?-1:1;
   axis=unit({x:0,z:0},{x:axis.x+dir.x*sign,z:axis.z+dir.z*sign});
  }
  const reach=side=>{
   let t=wet.r+.22;
   for(;t<5;t+=.12){
    const p=at(wet,axis,t*side);
    if(!(routes.water(p.x,p.z)?.edge<.64))break;
   }
   return t+.14;
  };
  const lo=reach(-1),hi=reach(1),center=at(wet,axis,(hi-lo)*.5);
  const built=theme==='city'||s.setting.place==='aqueduct';
  const kinds=built?['stone','stone','timber']:main||lo+hi>4.4?['timber','stone','timber','log']:
   theme==='valley'||s.setting.place==='gorge'?['rocks','stone','log']:['log','timber','rocks','log'];
  const seed=String(s.id||s.setting.place)+':'+Math.round(x*4)+','+Math.round(z*4);
  let n=17;for(const c of seed)n=(Math.imul(n,31)+c.charCodeAt(0))>>>0;
  const span={...center,axis,length:lo+hi,kind:kinds[n%kinds.length],seat:s};
  list.push(span);return span;
 }
 // Reserve the local crossing before routing links. Only add an extra
 // span for a trail that actually needs to cross farther downstream.
 if(!pathAt){
  for(const river of routes.rivers){
   const s=river.seat;
   const deck=place(routes.water(fallsCenter(s,2.6),s.z+2.6),null,false);
   if(deck)routes.decks.set(s,deck);
  }
  return;
 }
 for(const line of pathAt.lines||[]){
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i],near=routes.water(a.x,a.z);
   if(!near||distance(near,a)>1.6)continue;
   const across=normal(near.d),u=(a.x-near.x)*across.x+(a.z-near.z)*across.z;
   const v=(b.x-near.x)*across.x+(b.z-near.z)*across.z;
   if(u*v>0||abs(u-v)<=.02)continue;
   const bridge=place(near,unit(a,b),true);
   if(!bridge||line.includes(bridge))continue;
   // The two landings, the path mask and the collider share one axis.
   const side=u<0?-1:1,half=bridge.length/2+.24;
   let lo=i-1,hi=i;
   while(lo>0&&distance(line[lo],near)<half+.61)lo--;
   while(hi<line.length-1&&distance(line[hi],near)<half+.61)hi++;
   line.splice(lo+1,hi-lo-1,at(bridge,bridge.axis,half*side),bridge,at(bridge,bridge.axis,-half*side));
   i=lo+3;
  }
 }
}
export function reserved(routes,x,z,r=0){
 if(!routes)return false;
 for(const s of routes.hazards){
  const deck=routes.decks.get(s);
  if(deck&&abs(z-deck.z)<.95+r&&abs(x-deck.x)<deck.length/2+.67+r)return true;
 }
 if(routes.road(x,z)?.edge<r+.2)return true;
 if(routes.water(x,z)?.edge<r+.12)return true;
 if(routes.sources.some(s=>abs(x-s.x-2.75)<2.3+r&&z<s.z-2.66+r&&z>s.z-8.37-r))return true;
 return routes.crossings.some(b=>{
  const dx=x-b.x,dz=z-b.z;
  return abs(dx*b.axis.x+dz*b.axis.z)<b.length/2+r+.34&&abs(dx*b.axis.z-dz*b.axis.x)<.82+r;
 });
}

function batch(parent,geometry,items,material=new T.MeshStandardMaterial({roughness:.83})){
 if(!items.length)return;
 const obj=new T.InstancedMesh(geometry,material,items.length),p=new T.Object3D();
 items.forEach(([x,y,z,w,h,d,c,yaw=0,roll=0],i)=>{
  p.position.set(x,y,z);p.scale.set(w,h,d);p.rotation.set(0,yaw,roll,'YXZ');
  p.updateMatrix();obj.setMatrixAt(i,p.matrix);obj.setColorAt(i,new T.Color(c));
 });
 obj.castShadow=obj.receiveShadow=true;parent.add(obj);
}

function throughLine(world,field,route){
 const {line,kind}=route,rail=kind==='rail',highway=kind==='highway';
 const group=new T.Group(),parts=[],volumes=group.userData.walkVolumes=[];
 group.name=rail?'Railway beyond the station':'Road beyond the district';
 world.add(group);
 // Sweep all layers along common cross sections. This keeps both rails,
 // ballast and sleepers together around bends, with no box-shaped joins.
 const points=[],colors=[],ix=[],r=line[0].r;
 const frames=line.map((p,i)=>{
  const d=unit(line[max(i-1,0)],line[min(i+1,line.length-1)]);
  return {...p,d,side:normal(d)};
 });
 function strip(a,b,y0,y1,tone){
  const base=points.length/3,c=new T.Color(tone);
  frames.forEach((f,i)=>{
   for(const [u,y] of [[a,y0],[b,y1]]){
    const p=at(f,f.side,u);
    points.push(p.x,y,p.z);colors.push(c.r,c.g,c.b);
   }
   const k=base+2*i;
   if(i)ix.push(k-2,k,k-1,k-1,k,k+1);
  });
 }
 const top=rail?.4653:highway?.493:.4667,edge=rail?.52:r;
 strip(-edge,edge,top,top,rail?'#787468':highway?'#404449':'#666b6e');
 for(const side of [-1,1]){
  strip(side*edge,side*(r+.083),top,.419,'#736856');
  if(rail){
   const z=.2808*side;
   strip(z-.033,z+.033,.5277,.5277,'#9fa6a6');
   for(const j of [-1,1]){
    strip(z+j*.033,z+j*.018,.5277,.472,'#53585c');
    strip(z+j*.018,z+j*.043,.472,.468,'#404749');
   }
  }else{
   const u=side*(edge-.114);
   strip(u-.021,u+.021,top+.003,top+.003,'#dbd1b1');
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(ix);g.computeVertexNormals();
 const road=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.8}));
 road.receiveShadow=true;group.add(road);
 let next=.12,along=0;
 for(let i=1;i<frames.length;i++){
  const a=frames[i-1],b=frames[i],len=distance(a,b),d=unit(a,b);
  if(!len)continue;
  const yaw=Math.atan2(d.x,d.z);
  for(;next<along+len;next+=rail?.2418:1.92){
   const p=at(a,d,next-along);
   if(rail)parts.push([p.x,.485,p.z,.995,.0468,.082,next%2<1?'#77614f':'#67574c',yaw]);
   else parts.push([p.x,top+.005,p.z,.054,.008,.99,'#e2d7b7',yaw]);
  }
  along+=len;
  const p=at(a,d,len/2),ground=field.heightAt(p.x,p.z);
  if(ground<.38||field.routes.water(p.x,p.z)?.edge<r){
   parts.push([p.x,top-.109,p.z,2*r,.212,len+.1,'#68645c',yaw]);
   if(i%3===1)parts.push([p.x,-1.64,p.z,r*1.31,3.84,.32,'#777269',yaw]);
  }
  // One physical ribbon across the track, not a collider for each tie.
  if(along<line.length-114)volumes.push([p.x,top-.13,p.z,2*r,.13,len+.05,'platform',yaw]);
 }
 batch(group,new T.BoxGeometry(),parts);
}

function footbridge(studio,world,b){
 const {length:L,axis,kind}=b,g=new T.Group(),parts=[],poles=[],volumes=g.userData.walkVolumes=[];
 g.position.set(b.x,0,b.z);g.rotation.y=Math.atan2(-axis.z,axis.x);
 g.name='River crossing · '+kind;world.add(g);
 const rnd=studio.seeded(g.name+b.x+b.z);
 const section=(x,y,z,w,h,d)=>volumes.push([x,y-h,z,w,h,d,'platform']);
 if(kind==='rocks'){
  // Flats on the actual displaced stones keep the landing predictable.
  const stones=[],count=max(3,Math.round(L/1.17));
  const rock=studio.nature.rock(3,4),p=rock.attributes.position;
  rock.computeBoundingBox();
  const size=rock.boundingBox.getSize(new T.Vector3());
  rock.center();rock.scale(1/size.x,1/size.y,1/size.z);
  for(let i=0;i<p.count;i++)p.setY(i,min(.31,p.getY(i)));
  rock.computeVertexNormals();
  for(let i=0;i<count;i++){
   const x=(L-1.62)*(i/(count-1)-.5),z=(rnd()-.5)*.52;
   const y=.385+.079*rnd(),w=.54+.11*rnd();
   stones.push([x,y-.558,z,w,1.8,.97,i%2?'#77766a':'#88887d']);
   section(x,y,z,w*.87,1.05,.83);
  }
  batch(g,rock,stones,new T.MeshStandardMaterial({roughness:.94,map:studio.GT.rock?.map||null,normalMap:studio.GT.rock?.nor||null}));return;
 }
 const stone=kind==='stone',log=kind==='log',w=log?1.02:stone?1.69:1.47;
 const deck=log?.556:.615;
 section(0,deck,0,L,log?.24:.176,w);
 if(log){
  for(let j=-2;j<=2;j++){
   const z=j*.206;
   poles.push([0,deck-.117,z,.11,L+.12*rnd(),.11,j%2?'#806345':'#674a35',0,PI/2]);
   for(const side of [-1,1])for(let i=0;i<3;i++)
    poles.push([side*(L*.37+i*.035),deck-.117,z,.117,.029,.117,'#b7a077',0,PI/2]);
  }
 }else{
  const count=ceil(L/(stone?.43:.187)),pitch=L/count;
  for(let i=0;i<count;i++){
   const x=-L/2+(i+.5)*pitch;
   if(stone){
    for(let j=-1;j<=1;j++)parts.push([x,deck-.099,j*w/3,pitch-.008,.196,w/3-.009,rnd()<.5?'#969080':'#b0a691']);
   }else{
    parts.push([x,deck-.05,0,pitch-.009,.1,w+.035*rnd(),rnd()<.5?'#987555':'#806047']);
    for(const side of [-1,1])poles.push([x,deck+.003,side*w*.36,.014,.009,.014,'#343234']);
   }
  }
  for(const side of [-1,1]){
   const z=side*(w/2-.061);
   parts.push([0,deck-.183,z*.81,L,.19,.139,stone?'#64635c':'#513e30']);
   if(stone){
    for(let j=0;j<count;j++)parts.push([-L/2+(j+.5)*pitch,deck+.154,z,pitch-.01,.304,.145,'#756f63']);
    parts.push([0,deck+.34,z,L,.073,.186,'#aaa598']);
   }else{
    for(const y of [.38,.78])parts.push([0,deck+y,z,L,.065,.061,'#624832']);
    for(let j=0;j<=3;j++){
     const x=(j/3-.5)*(L-.22);
     parts.push([x,deck+.317,z,.082,1.13,.082,'#553d29'],[x,deck+.893,z,.102,.052,.102,'#3b3835']);
    }
   }
   volumes.push([0,deck,z,L,stone?.376:.82,stone?.14:.08,'box']);
  }
 }
 for(const sign of [-1,1]){
  const x=sign*(L*.5-.31);
  parts.push([x,deck-.263,0,.2,.159,w+.14,stone?'#777266':'#544331']);
  for(const side of [-1,1])parts.push([x,-.29,side*w*.34,.174,1.36,.174,stone?'#676256':'#594739']);
 }
 batch(g,new T.BoxGeometry(),parts);
 if(poles.length)batch(g,new T.CylinderGeometry(1,1,1,14),poles);
}
export function buildCorridors(studio,world,field){
 for(const route of field.routes.roads)throughLine(world,field,route);
 for(const b of field.routes.crossings)footbridge(studio,world,b);
}
