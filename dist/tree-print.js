/* One-piece botanical study. Work in Z-up model units, union all the
   growth before triangulation and scale the resulting shell in millimetres.
   The hollow instrument keeps its own centre lines and joint tolerances. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./model'),require('./mesh'));
 else root.TreeSculpture=factory(root.TreeModel,root.TreeMesh);
})(typeof self!=='undefined'?self:this,function(M,Mesh){
'use strict';
const tau=2*Math.PI, {sin,cos,sqrt,min,max,abs}=Math;
const offset=(p,angle,r,dz)=>[p[0]+r*cos(angle),p[1]+r*sin(angle),p[2]+dz];
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);

// Interpret reviewed moments, not the prose's hash or its word count. Routing
// nodes and a friend's extra voice share a beat and must not count twice.
function identity(d){
 const events=chapters(d.nodes),threads=new Map();
 for(const [i,e] of events.entries()){
  const key=Number.isInteger(e.n.strand)?e.n.strand:0;
  if(!threads.has(key))threads.set(key,{key,first:i,last:i,count:0});
  const thread=threads.get(key);thread.last=i;thread.count++;
  e.thread=key;e.height=.32+.60*i/max(1,events.length-1);
 }
 const recurring=[...threads.values()].filter(t=>t.count>1);
 const leaders=recurring.filter(t=>recurring.some(o=>o!==t&&o.first<t.last&&t.first<o.last));
 const turns=events.filter(e=>e.n.role==='turn');
 const endings=events.filter(e=>e.n.type==='pause'&&threads.get(e.thread).last===events.indexOf(e));
 const explanations=[leaders.length>1?
  leaders.length+' recurring story threads form separate main limbs.':
  'One main trunk carries the story; moments grow from bottom to top.'];
 if(turns.length)explanations.push('Trunk bends mark '+turns.map(e=>'“'+e.label+'”').join(', ')+'.');
 if(endings.length)explanations.push('Short, open branch ends mark '+endings.map(e=>'“'+e.label+'”').join(', ')+'.');
 const form=M.morphology(d);
 explanations.push('Repeated threads sustain leading limbs; turning points encourage smaller forks. Higher-intensity moments grow fuller, farther-reaching crowns.');
 explanations.push(M.TREES[d.tree].name+' keeps its '+form.leaf+' leaves and '+({band:'horizontal markings',plate:'plated bark',furrow:'fissured bark'}[form.bark])+'. More recorded growth develops deeper relief near older wood; young tips stay smoother.');
 explanations.push('Voice leaves remain leafy endpoints. These are artistic interpretations of the reviewed moments, not personality judgments.');
 return {events,threads:[...threads.values()],leaders,turns,endings,explanations};
}

// Thick, pointed leaf blades, separated by air. Flattening belongs to the
// solid field, so it survives STL export and is not just a preview texture.
function leafSpray(tips,point,a,f,form,rand){
 const needle=form.leaf==='needle',frond=form.tree==='palm';
 const length=(frond?17:needle?10:9)*f,count=frond?6:needle?2:3;
 const end=offset(point,a,length,(form.droop?-3:2)*f);
 tips.push({a:point,b:end,r:1.15,s:.9});
 for(let j=0;j<count;j++){
  const paired=form.arrangement==='opposite'||frond;
  const t=.12+.72*j/count,stem=lerp(point,end,t);
  for(let side of paired?[-1,1]:[j%2?1:-1]){
   const az=a+side*(frond?1.04:needle?.85:1.15);
   const base=offset(stem,az,1.9*f,.5*f);
   tips.push({a:stem,b:base,r:.95,s:.85});
   const L=(needle?13:frond?8:11.5)*f*(.92+.16*rand());
   const outline=M.LEAVES[form.leaf],pitch=form.droop?-.24:.12+.16*rand();
   if(needle){
    // The needle outline records five needles. Give each a round section
    // rather than extruding the gaps into a single serrated leaf plate.
    for(let k=0;k<5;k++){
     const u=outline[2+k*4],v=outline[3+k*4],x=(u[0]+v[0])*.5*L,y=(u[1]+v[1])*.5*L;
     tips.push({a:base,b:[base[0]-sin(az)*x+cos(az)*y,base[1]+cos(az)*x+sin(az)*y,base[2]+pitch*y+k*.18],r:1,s:.9});
    }
    continue;
   }
   const poly=outline.map(([x,y])=>[x*L*(form.leafWidth||1),y*L]);
   // The rounded edge is physical material, keeping narrow lobes connected.
   const edge=.85,half=.9,curve=(.5+(form.curl||0))*f;
   const vertices=poly.map(([x,y])=>[base[0]-sin(az)*x+cos(az)*y,base[1]+cos(az)*x+sin(az)*y,base[2]+pitch*y]);
   const bounds=[0,1,2].map(k=>[min(...vertices.map(p=>p[k]))-half-edge-curve,max(...vertices.map(p=>p[k]))+half+edge+curve]);
   tips.push({a:base,b:offset(base,az,L,pitch*L),r:L*.5,s:L*.5,blade:{poly,az,pitch,half,edge,curve,L},bounds});
  }
 }
}

function bark(wood,trunk,radius,phase=0,steps=36,form={bark:'furrow',relief:1}){
 const developed=v=>{
  const growth=form.growth?.length?form.growth:[.67],at=v*max(0,growth.length-1),i=Math.floor(at);
  return .72+.42*(growth[i]*(1-at+i)+(growth[min(i+1,growth.length-1)]||.67)*(at-i));
 };
 for(let k=0;k<steps;k++){
  const t=k/steps,u=(k+1)/steps;
  wood.push({a:trunk(t),b:trunk(u),r:radius(t),s:radius(u)});
  if(form.bark!=='furrow')continue;
  for(let j=0;j<9;j++){
   const ridge=v=>offset(trunk(v),tau*j/9+.09*sin(j*7+v*9+phase)+v*.28,radius(v)*.98,0);
   const relief=v=>max(.32,min(1.6,radius(v)*.19))*form.relief*developed(v)*(1-.52*v)*(.76+.24*sin(j*13+v*10+phase)**2);
   wood.push({a:ridge(t),b:ridge(u),r:relief(t),s:relief(u)});
  }
 }
 if(form.bark==='furrow')return;
 const rows=form.bark==='plate'?12:9;
 for(let row=0;row<rows;row++)for(let j=0;j<(form.bark==='plate'?7:3);j++){
  const t=(row+.36+.29*sin(j*17+row*7+phase))/rows,r=radius(t);
  if(r<2)continue;
  const a=j*tau/(form.bark==='plate'?7:3)+row*.27+phase*.2+.14*sin(j*13+row*5);
  if(form.bark==='band'){
   const R=.45*form.relief*developed(t)*(1-.35*t);
   for(let q=0;q<3;q++)wood.push({a:offset(trunk(t),a+q*.15,r,0),b:offset(trunk(t),a+(q+1)*.15,r,0),r:R,s:R});
  }else{
   const R=max(.4,min(1.5,r*.2))*form.relief*developed(t)*(1-.45*t);
   for(let q=0;q<3;q++){
    const angle=a+(q-1)*.17;
    const end=min(.98,t+.035+.028*(.5+.5*sin(row*31+j*7)));
    wood.push({a:offset(trunk(t),angle,r-.18,0),b:offset(trunk(end),angle+.035,radius(end)-.18,0),r:R,s:R*.8});
   }
  }
 }
}

// Bounded space colonization: reviewed moments place the scaffold, then small
// shoots seek available points in that moment's crown. Every edge has a parent.
function colonize(points,a,L,H,form,node,rand){
 const intensity=node.intensity||2,budget=14+intensity*5;
 const center=lerp(points[2],points.at(-1),.66),targets=[];
 for(let j=0;j<budget;j++){
  const angle=rand()*tau,r=sqrt(rand()),along=(rand()-.35)*L*.68;
  targets.push(offset(offset(center,a,along,(rand()-.3)*(8+H*.22)),a+Math.PI/2,cos(angle)*r*L*(.24+.2*form.ramification),sin(angle)*r*5));
 }
 const nodes=points.slice(2).map(p=>({p,parent:-1,children:0,load:1})),roots=nodes.length;
 const step=3.2+1.6*form.leader;
 for(let iteration=0;iteration<7&&nodes.length<48&&targets.length;iteration++){
  const pulls=new Map();
  for(let j=targets.length-1;j>=0;j--){
   const target=targets[j];let nearest=-1,distance=Infinity;
   for(let k=0;k<nodes.length;k++){
    const d=Math.hypot(...target.map((v,axis)=>v-nodes[k].p[axis]));
    if(d<step*1.05){nearest=-2;break;}
    if(d<distance&&nodes[k].children<3){nearest=k;distance=d;}
   }
   if(nearest===-2){targets.splice(j,1);continue;}
   if(nearest<0)continue;
   const sum=pulls.get(nearest)||[0,0,0];
   target.forEach((v,k)=>sum[k]+=(v-nodes[nearest].p[k])/distance);pulls.set(nearest,sum);
  }
  for(const [parent,vector] of pulls){
   if(nodes.length>=48)break;
   vector[0]+=cos(a)*form.leader*.5;vector[1]+=sin(a)*form.leader*.5;vector[2]+=.25-form.droop;
   const length=Math.hypot(...vector)||1;
   const p=nodes[parent].p.map((v,k)=>v+vector[k]/length*step);
   nodes[parent].children++;nodes.push({p,parent,children:0,load:1});
  }
 }
 for(let j=nodes.length-1;j>=roots;j--)nodes[nodes[j].parent].load+=nodes[j].load;
 return {nodes,roots};
}

function grow(d){
 const small=d.print.shape==='bonsai',species=d.tree,stage=M.growthStage(d);
 const separate=d.print.separate&&d.print.foliage!==false;
 const sp=M.TREES[species],form=M.morphology(d),young=stage==='sapling',old=stage==='dying';
 const conifer=['spruce','sequoia','cypress','pine','cedar','juniper'].includes(species);
 const palm=species==='palm',flat=['acacia','baobab','banyan','jacaranda'].includes(species);
 const narrative=identity(d),story=narrative.events.map(e=>e.n);
 let seed=17;
 for(const c of species+JSON.stringify(story.map(n=>[n.type,n.strand,n.beat,n.intensity,n.role])))
  seed=Math.imul(seed^c.charCodeAt(0),16777619);
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const wood=[],tips=[],buds=[],twigs=new Map(),base=small?10:4,high=small?68:91;
 const sign=story[0]?.mirror?-1:1;
 const twist=(small?3:palm?5:conifer?1.2:2)*(old?1.16:1);
 const width=(small?36:35)*(young?.79:1)*(.5+.58*sp.spread)*(1.32-.45*form.leader)*(separate?(conifer?1.32:1.12):1);
 const size=(small?6.5:5.2)*(young?.84:species==='baobab'?1.75:1);
 const curve=small?6.6+1.5*rand():4.7+1.8*rand();
 const trunk=t=>{
  let x=sign*twist*(sin(t*curve)+.38*t)+(palm?12*t*t:0),y=twist*.39*sin(8*t);
  narrative.turns.forEach((e,i)=>{
   const f=max(0,min(1,(t-e.height+.09)/.23)),a=.35+i*2.15;
   x+=cos(a)*11*f;y+=sin(a)*8*f;
  });
  return [x,y,base+high*t];
 };
 const radius=t=>1.3+size*(1-t)**1.15+size*.58*Math.exp(-t*15);
 const limb=(a,b,r,s=r)=>wood.push({a,b,r,s});
 const divided=narrative.leaders.length>1;
 bark(wood,t=>trunk(t*(divided?.29:1)),t=>radius(t*(divided?.29:1)),0,36,form);
 const leaders=new Map();
 if(divided)narrative.leaders.forEach((thread,i)=>{
  const a=Math.PI+i*tau/narrative.leaders.length;
  const end=.32+.60*thread.last/max(1,story.length-1);
  const path=t=>offset(trunk(t),a,width*.65*max(0,(t-.26)/.74),0);
  const r=t=>max(1.4,radius(t)*.75);
  bark(wood,f=>path(.26+(end-.26)*f),f=>r(.26+(end-.26)*f),i,36,form);
  leaders.set(thread.key,{path,a,end});
 });
 const foot=small?30:24;
 for(let i=0;i<10;i++){
  const a=tau*(i+rand()*.55)/10,L=foot*(.60+rand()*.26)*(small?1-.21*abs(sin(a)):1);
  const start=trunk(.08+.09*rand()),knee=offset([0,0,base],a,L*.44,species==='mangrove'?5:1.6);
  limb(start,knee,3.8,2.25);
  const end=offset([0,0,base],a+.13,L,-.95);
  limb(knee,end,2.25,1.05);
  limb(lerp(knee,end,.38),offset([0,0,base],a-.14,L*.94,-1),1.55,.95);
 }
 // A spray grows out of the twig, including its lower lobes. There are
 // no loose leaves, unsupported decorative planes or embedded meshes.
 function crown(p,a,f){
  // Always advance the same random sequence when hiding the canopy.
  buds.push(p);
  leafSpray(tips,p,a,f,form,rand);
 }
 function shoot(start,a,L,H,thickness,node){
  const bend=(rand()-.5)*.75;
  const points=[start];
  for(let k=1;k<=5;k++){
   const t=k/5;
   const lift=palm?sin(t*Math.PI)*8:conifer?(-2*sin(t*Math.PI)):sin(t*Math.PI)*(flat?4:4*form.ramification)-form.droop*L*t*t*.45;
   const p=offset(start,a+bend*sin(Math.PI*t)*.48,L*t,H*t+lift);
   limb(points[k-1],p,thickness-(thickness-1.25)*(k-1)/5,thickness-(thickness-1.25)*t);
   points.push(p);
  }
  const bare=node.type==='pause';
  if(!separate&&!bare&&!palm){
   const growth=colonize(points,a,L,H,form,node,rand);
   for(let k=growth.roots;k<growth.nodes.length;k++){
    const n=growth.nodes[k],parent=growth.nodes[n.parent];
    limb(parent.p,n.p,min(2.7,1.12+.22*sqrt(parent.load)),min(2.3,1.02+.2*sqrt(n.load)));
   }
   const ends=growth.nodes.filter(n=>!n.children).sort((x,y)=>y.p[2]-x.p[2]);
   const limit=min(7,max(3,Math.round((node.intensity||2)*form.density+2)));
   for(const n of ends.slice(0,limit))crown(n.p,a+Math.atan2(n.p[1]-start[1],n.p[0]-start[0])*.25,small?.83:1);
   if(!ends.length)crown(points[5],a,small?.83:1);
   return;
  }
  const count=separate?2:small?3:conifer?5:4;
  const scale=small?.92:1.07;
  if(!bare)crown(points[5],a,scale);
  for(let j=0;j<count;j++){
   const root=points[2+Math.floor(j*3/count)],dir=a+(j%2?1:-1)*(.65+.64*rand());
   const run=(separate?.47:.23+.16*rand())*L+1.5;
   const up=separate?2+rand()*3:palm?-2:conifer?2+rand()*3:4+rand()*6;
   const tip=offset(root,dir,run,up);
   const mid=offset(lerp(root,tip,.57),dir+1.3,1.3,.3);
   limb(root,mid,1.74,1.35);limb(mid,tip,1.35,1.12);
   if(separate)twigs.set(tip,wood.splice(-2));
   if(!bare&&(node.type!=='conflict'||j%2===0))crown(tip,dir,scale*(.77+.23*rand()));
  }
 }
 const N=story.length;
 const az0=sign>0?Math.PI+.22:.16;
 for(let i=0;i<N;i++){
  const node=story[i],event=narrative.events[i],u=i/max(1,N-1);
  const t=event.height,leader=leaders.get(event.thread)||leaders.values().next().value;
  const lane=narrative.threads.findIndex(th=>th.key===event.thread);
  const a=divided?leader.a+(i%2?-.65:.65):narrative.threads.length>1?az0+lane*2.4+(i%2?-.4:.4):az0+2.4*i;
  const reach=conifer?1-u*(separate?.57:.76):palm?.81:Math.sqrt(1-u**1.6);
  const ending=node.type==='pause';
  const strength=.65+.20*(node.intensity||2);
  const L=width*max(.25,reach)*strength*(divided?.64:1)*(ending?.48:1);
  const H=palm&&!separate?-5-8*rand():conifer?9+4*rand():flat?(1-t)*high*.89:
   (small?13:18)+rand()*10+(node.role==='resolution'?4:node.type==='sadness'?-5:0);
  const start=divided?leader.path(min(t,leader.end)):trunk(t);
  shoot(start,a,L,ending?H*.25:H,max(1.85,radius(t)*.67),node);
 }
 if(divided){for(const leader of leaders.values())crown(leader.path(leader.end),leader.a,1.05);}
 else if(story.at(-1)?.type!=='pause')crown(trunk(1),az0,1.05);
 return {wood,tips:d.print.foliage===false?[]:tips,buds,twigs,base,foot,small,form};
}

// Rasterise only the bounding box of each tapered segment. A smooth
// union rounds crotches without thinning the stem or crossing a joint.
function field(tree){
 const {base,foot,small,wood,tips,clip,seats=[],joint}=tree;
 const shapes=wood.concat(tips),lo=[-foot-2,-foot-2,0],hi=[foot+2,foot+2,base];
 for(const {a,b,r,s,bounds} of shapes)for(let i=0;i<3;i++){
  lo[i]=min(lo[i],bounds?bounds[i][0]:min(a[i]-r-1,b[i]-s-1));
  hi[i]=max(hi[i],bounds?bounds[i][1]:max(a[i]+r+1,b[i]+s+1));
 }
 for(const seat of seats)for(let i=0;i<3;i++){
  lo[i]=min(lo[i],seat[i]-4);
  hi[i]=max(hi[i],seat[i]+4);
 }
 const step=tree.step||(small?.66:.74);
 const origin=lo.map(x=>x-step*2.4);
 if(joint){
  origin[2]=-2.5*step;
  if(joint.post)hi[2]=max(hi[2],joint.height+10);
 }
 const [nx,ny,nz]=hi.map((x,i)=>Math.ceil((x-origin[i])/step)+4);
 const plane=nx*ny,values=new Float32Array(plane*nz).fill(4);
 let shell;
 for(let n=0;n<shapes.length;n++){
  if(n===wood.length)shell=values.slice();
  if(shapes[n].blade){
   const {a,blade:{poly,az,pitch,half,edge,curve,L},bounds}=shapes[n],ca=cos(az),sa=sin(az);
   const begin=bounds.map(([v],i)=>max(0,Math.floor((v-origin[i])/step)));
   const end=bounds.map(([,v],i)=>min([nx,ny,nz][i]-1,Math.ceil((v-origin[i])/step)));
   // Evaluate the polygon once per XY column, then extrude a curved blade.
   for(let j=begin[1];j<=end[1];j++)for(let i=begin[0];i<=end[0];i++){
    const dx=origin[0]+i*step-a[0],dy=origin[1]+j*step-a[1],x=-sa*dx+ca*dy,y=ca*dx+sa*dy;
    let distance=Infinity,inside=false;
    for(let q=0,p=poly.length-1;q<poly.length;p=q++){
     const [ax,ay]=poly[p],[bx,by]=poly[q],ux=bx-ax,uy=by-ay;
     const t=max(0,min(1,((x-ax)*ux+(y-ay)*uy)/(ux*ux+uy*uy||1)));
     distance=min(distance,(x-ax-t*ux)**2+(y-ay-t*uy)**2);
     if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
    }
    const rim=(inside?-1:1)*sqrt(distance)-edge;
    if(rim>step*2)continue;
    const mid=a[2]+pitch*y+curve*sin(Math.PI*max(0,min(1,y/L)));
    for(let k=begin[2];k<=end[2];k++){
     const index=k*plane+j*nx+i,dist=max(rim,abs(origin[2]+step*k-mid)-half);
     values[index]=min(values[index],dist);
    }
   }
   continue;
  }
  const {a,b,r,s,flat=1}=shapes[n],smooth=n<wood.length?.35:.22;
  const margin=max(r,s)+1.45;
  const [x0,y0,z0]=a.map((v,i)=>max(0,Math.floor((min(v,b[i])-margin-origin[i])/step)));
  const [x1,y1,z1]=a.map((v,i)=>Math.ceil((max(v,b[i])+margin-origin[i])/step));
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],inv=1/(dx*dx+dy*dy+(dz/flat)**2||1);
  for(let k=z0;k<=min(nz-1,z1);k++)for(let j=y0;j<=min(ny-1,y1);j++){
   const y=origin[1]+step*j-a[1],z=origin[2]+step*k-a[2],dot=y*dy+z*dz/(flat*flat);
   for(let i=x0,index=k*plane+j*nx+x0;i<=min(x1,nx-1);i++,index++){
    const x=origin[0]+step*i-a[0],t=max(0,min(1,(x*dx+dot)*inv));
    const u=x-t*dx,v=y-t*dy,w=z-t*dz;
    const dist=sqrt(u*u+v*v+(w/flat)**2)-r-t*(s-r);
    const old=values[index],h=max(0,smooth-abs(dist-old));
    values[index]=min(dist,old)-h*h/(4*smooth);
   }
  }
 }
 // Printing separately uses flat registration faces at the ends of
 // selected twigs. The matching leaf tuft prints flat on the same face.
 for(const [x,y,seat] of seats){
  for(let k=max(0,Math.floor((seat-4-origin[2])/step));k<nz&&origin[2]+k*step<seat+1.5;k++){
   const z=origin[2]+step*k-seat;
   for(let j=max(0,Math.floor((y-4-origin[1])/step));j<ny&&origin[1]+j*step<y+4;j++)
    for(let i=max(0,Math.floor((x-4-origin[0])/step));i<nx&&origin[0]+i*step<x+4;i++){
     const q=k*plane+j*nx+i,r=Math.hypot(origin[0]+i*step-x,origin[1]+j*step-y);
     values[q]=min(values[q],max(z,-z-3.4,r-2.85+max(0,-z-1)*.74));
    }
  }
 }
 // Clip the wood at the top of the pot before union. In particular, the
 // round end of a thick root must never bulge through the build plate.
 if(clip!==undefined){
  for(let i=0;i<values.length;i++)values[i]=max(values[i],clip-origin[2]-step*Math.floor(i/plane));
 }else for(let k=0;k*step+origin[2]<base+2;k++){
  const z=origin[2]+k*step;
  const R=small?min(foot-5+z*.64,foot-1)+max(0,1.7-abs(z-7.8)):foot-max(0,z-2);
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const x=origin[0]+i*step,y=(origin[1]+j*step)*(small?1.28:1),q=i+j*nx+k*plane;
   const pot=max(-z,z-base,sqrt(x*x+y*y)-R);
   values[q]=z<=base?pot:min(pot,values[q]);
  }
 }
 if(joint){
  // Keep the key geometry in physical mm, independent of species,
  // narrative length and printer bed. The flat faces positive X.
  const {height,post,socket,clearance}=joint;
  for(let k=0;k<nz;k++){
   const z=origin[2]+k*step;
   if((!socket||z>11)&&(!post||z<height-1))continue;
   for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const q=k*plane+j*nx+i,x=origin[0]+i*step,y=origin[1]+j*step;
    if(post&&z>=height-1){
     const dz=z-height,u=x-post[0],v=y-post[1];
     const radius=sqrt(u*u+v*v);
     const key=max(radius-5.4,u-3.4)+max(0,dz-7.2)*.72;
     values[q]=min(max(values[q],min(dz,21-radius)),max(key,dz-8.8,-dz-2));
     if(shell&&radius<8&&dz>0)shell[q]=values[q];
    }
    if(socket&&z<=11){
     const u=x-socket[0],v=y-socket[1];
     const hole=max(sqrt(u*u+v*v)-5.4,u-3.4)-clearance-max(0,.9-z)*.6;
     values[q]=max(values[q],-max(hole,z-9.8),-z);
    }
   }
  }
 }
 const material=new Uint8Array(values.length);
 for(let i=0;i<values.length;i++){
  if(values[i]>=0)continue;
  const z=origin[2]+step*Math.floor(i/plane);
  if(clip===undefined&&z<=base)material[i]=3;
  else material[i]=shell&&shell[i]>0?2:1;
 }
 // Mark outside air by runs. Pinholes enclosed between leaf lobes
 // would otherwise create internal shells with reversed normals.
 const stack=[0];
 while(stack.length){
  const i=stack.pop();
  if(material[i])continue;
  let left=i,right=i;
  while(left%nx&&!material[left-1])left--;
  while(right%nx<nx-1&&!material[right+1])right++;
  material.fill(4,left,right+1);
  for(const dir of [-nx,nx,-plane,plane]){
   let air=false;
   for(let k=left;k<=right;k++){
    if(material[k+dir]!==0){air=false;continue;}
    if(!air)stack.push(k+dir);
    air=true;
   }
  }
 }
 const canopyFloor=tips.reduce((h,s)=>min(h,s.a[2]-s.r,s.b[2]-s.s),Infinity);
 for(let i=0;i<material.length;i++){
  if(!material[i]){
   material[i]=shell&&shell[i]>0&&origin[2]+step*Math.floor(i/plane)>=canopyFloor?2:1;
   values[i]=-step;
  }
  else if(material[i]===4)material[i]=0;
 }
 return {values,nx,ny,nz,origin,step,material,wood:shell||values,base};
}
// Split every cube along the same body diagonal. On a tetrahedron face
// with three materials, all three interfaces share one junction. Each
// internal triangle is emitted twice with exactly opposite winding.
// The STL gets only the exterior. No overlapping solids or slicing gaps.
const ring=[1,3,2,6,4,5,1];
const triangles=[[0,2,1],[0,1,3],[0,3,2],[1,2,3]];
const cases=Array.from({length:256},(_,code)=>{
 const mat=[0,1,2,3].map(i=>(code>>(i*2))&3);
 const parts=[];
 for(let a=0;a<4;a++)for(let b=a+1;b<4;b++){
  if(!mat.includes(a)||!mat.includes(b))continue;
  const links=new Map();
  for(const face of triangles){
   let from=0,to=0,junction=0;
   for(let i=0;i<3;i++){
    const p=face[i],q=face[(i+1)%3],key=(1<<p)|(1<<q);
    junction|=key;
    if(mat[p]===a&&mat[q]===b)from=key;
    if(mat[q]===a&&mat[p]===b)to=key;
   }
   if(from||to)links.set(from||junction,to||junction);
  }
  // Two triple junctions terminate the common face in the interior.
  let start=links.keys().next().value;
  for(const id of links.keys())if(![...links.values()].includes(id))start=id;
  const polygon=[start];
  while(links.has(start)){
   const id=links.get(start);
   links.delete(start);
   if(id!==polygon[0])polygon.push(id);
   start=id;
  }
  parts.push({a,b,polygon});
 }
 return parts;
});
const corners=Array.from({length:16},(_,mask)=>[0,1,2,3].filter(i=>mask&(1<<i)));
function surface({values:v,material:m,nx,ny,nz,origin,step,wood,base}){
 const plane=nx*ny,offset=[0,1,nx,nx+1,plane,plane+1,plane+nx,plane+nx+1];
 const points=[],groups=[[],[],[],[]],external=[];
 const cache=new Int32Array(plane*14).fill(-1);
 const junctions=new Map(),ids=new Int32Array(4),p=new Int32Array(6);
 function edge(i,j){
  if(i>j){const t=i;i=j;j=t;}
  const delta=j-i,slot=(i%(plane*2))*7+(delta%nx)+2*(Math.floor(delta/nx)%ny)+4*Math.floor(delta/plane)-1;
  if(cache[slot]!==-1)return cache[slot];
  const x=i%nx,y=Math.floor(i/nx)%ny,z=Math.floor(i/plane);
  const t=m[i]&&m[j]?(m[i]===3||m[j]===3?(base-origin[2])/step-z:wood[i]/(wood[i]-wood[j])):v[i]/(v[i]-v[j]);
  const f=max(.025,min(.975,Number.isFinite(t)?t:.5));
  const id=points.length/3;
  points.push(origin[0]+(x+f*(delta%nx))*step,origin[1]+(y+f*(Math.floor(delta/nx)%ny))*step,
   origin[2]+(z+f*Math.floor(delta/plane))*step);
  return cache[slot]=id;
 }
 function vertex(mask){
  const c=corners[mask],i=ids[c[0]],j=ids[c[1]];
  if(c.length===2)return edge(i,j);
  const k=ids[c[2]],key=min(i,j,k)+':'+(i+j+k)+':'+max(i,j,k);
  if(junctions.has(key))return junctions.get(key);
  const a=3*edge(i,j),b=3*edge(j,k),d=3*edge(i,k),id=points.length/3;
  for(let n=0;n<3;n++)points.push((points[a+n]+points[b+n]+points[d+n])/3);
  junctions.set(key,id);
  return id;
 }
 for(let z=0;z<nz-1;z++){
  const free=(1-z%2)*7*plane;
  cache.fill(-1,free,free+7*plane);
  for(let y=0;y<ny-1;y++)for(let x=0,i=z*plane+y*nx;x<nx-1;x++,i++){
   const j=i+plane,s=m[i];
   if(s===m[i+1]&&s===m[i+nx]&&s===m[i+nx+1]&&s===m[j]&&s===m[j+1]&&s===m[j+nx]&&s===m[j+nx+1])continue;
   ids[0]=i;ids[3]=j+nx+1;
   for(let n=0;n<6;n++){
    ids[1]=i+offset[ring[n]];ids[2]=i+offset[ring[n+1]];
    const code=s+4*m[ids[1]]+16*m[ids[2]]+64*m[ids[3]];
    for(const {a,b,polygon} of cases[code]){
     for(let h=0;h<polygon.length;h++)p[h]=vertex(polygon[h]);
     for(let h=2;h<polygon.length;h++){
      groups[b].push(p[0],p[h-1],p[h]);
      if(a)groups[a].push(p[0],p[h],p[h-1]);
      else external.push(p[0],p[h-1],p[h]);
     }
    }
   }
  }
 }
 return {points:new Float32Array(points),indices:new Uint32Array(external),groups:groups.slice(1).map(g=>new Uint32Array(g))};
}
function dimensions(points){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<points.length;i++){
  const axis=i%3;lo[axis]=min(lo[axis],points[i]);hi[axis]=max(hi[axis],points[i]);
 }
 return {lo,span:hi.map((v,i)=>v-lo[i])};
}
// Interchangeable flat-backed sprays avoid the captive sockets that
// would result from simply pulling the wood out of the 3MF foliage.
function separateTree(tree){
 const {wood,base,buds,twigs}=tree,seats=[];
 const pad=[],start=[0,0,.35];
 pad.push({a:start,b:[0,0,2.4],r:3.22,s:3.5});
 leafSpray(pad,[0,0,2.4],Math.PI/2,.35,tree.form,()=>.5);
 const tuft=surface(field({wood:pad,tips:[],clip:0,step:.48,foot:9,base:0}));
 // All species pads stay inside the existing seat's clearance cylinder.
 let reach=0;
 for(let i=0;i<tuft.points.length;i+=3)reach=max(reach,Math.hypot(tuft.points[i],tuft.points[i+1]));
 if(reach>8.6)for(let i=0;i<tuft.points.length;i++)if(i%3!==2)tuft.points[i]*=8.6/reach;
 function obstructs(segments,x,y,seat){
  for(const {a,b,r,s} of segments){
   if(max(a[2],b[2])+max(r,s)<seat-.15||min(a[2],b[2])-max(r,s)>seat+12)continue;
   const steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])*2)+1;
   for(let i=0;i<=steps;i++){
    const t=i/steps,R=r+t*(s-r)+.32,h=a[2]+t*(b[2]-a[2])-seat;
    if(h+R<0||h-R>12)continue;
    const radius=min(8.8,4+max(0,h+R)*1.85);
    if(Math.hypot(a[0]+t*(b[0]-a[0])-x,a[1]+t*(b[1]-a[1])-y)<radius+R)return true;
   }
  }
  return false;
 }
 const priority=(a,b)=>Number(twigs.has(a))-Number(twigs.has(b))||b[2]-a[2];
 if(tree.tips.length)for(const bud of buds.slice().sort(priority)){
  const [x,y,z]=bud;
  const seat=z+1.9;
  // Keep a cylinder free above each seat so the same piece can be
  // installed in any rotation. Reject sites that would bury another limb.
  if(seats.some(([a,b,c])=>abs(c-seat)<15&&Math.hypot(a-x,b-y)<17.6))continue;
  if(obstructs(wood,x,y,seat))continue;
  if(twigs.has(bud)){
   const fork=twigs.get(bud);
   if(obstructs(fork,x,y,seat)||seats.some(p=>obstructs(fork,...p)))continue;
   wood.push(...fork);
  }
  seats.push([x,y,seat]);
 }
 const trunk=surface(field({...tree,tips:[],seats,clip:base}));
 const pot=surface(field({...tree,wood:[],tips:[]}));
 const points=new Float32Array(trunk.points.length+pot.points.length+seats.length*tuft.points.length);
 points.set(trunk.points);
 points.set(pot.points,trunk.points.length);
 const leaves=new Uint32Array(tuft.indices.length*seats.length);
 seats.forEach((seat,i)=>{
  const at=trunk.points.length+pot.points.length+i*tuft.points.length;
  for(let j=0;j<tuft.points.length;j++)points[at+j]=tuft.points[j]+seat[j%3];
  for(let j=0;j<tuft.indices.length;j++)leaves[i*tuft.indices.length+j]=tuft.indices[j]+at/3;
 });
 const groups=[trunk.indices,leaves,pot.indices.map(n=>n+trunk.points.length/3)];
 const indices=new Uint32Array(groups.reduce((sum,g)=>sum+g.length,0));
 let off=0;
 for(const group of groups){indices.set(group,off);off+=group.length;}
 return {points,indices,groups,copies:seats.length};
}
// Story kits use the saved beat, shared by a moment and the routing nodes
// it generated. Hand-placed blocks without a beat each get their own lift.
function chapters(nodes){
 const byBeat=new Map();
 nodes.forEach((n,i)=>{
  const beat=Number.isInteger(n.beat)?n.beat:'manual-'+i;
  if(!byBeat.has(beat))byBeat.set(beat,[]);
  byBeat.get(beat).push(n);
 });
 return [...byBeat].sort(([a],[b])=>typeof a==='number'&&typeof b==='number'?a-b:
  typeof a===typeof b?0:typeof a==='number'?-1:1).map(([beat,nodes])=>{
   const n=nodes.find(n=>n.type!=='branch')||nodes[0];
   return {n,beat,ids:nodes.map(n=>n.id),label:n.label||M.TYPES[n.type].label};
  });
}

function moduleMesh(tree,info){
 const mesh=surface(field(tree));
 const {lo,span}=dimensions(mesh.points);
 const {area,volume}=measure(mesh.points,mesh.indices);
 const grams=Math.ceil(min(volume,.95*area+.12*volume)*.00124);
 mesh.meta={...info,lo,bounds:span,grams,area,volume,small:false,foliage:!!mesh.groups[1].length};
 return mesh;
}
function storyStack(d){
 const p=d.print,events=chapters(d.nodes),count=events.length;
 const form=M.morphology(d);
 const conifer=['juniper','sequoia','cypress','pine','cedar','spruce'].includes(d.tree);
 const size=min(98,(min(p.bedX,p.bedY)-14)*.5);
 const gap=p.clearance??.3,units=[];
 const step=count>16?1:.8,baseHeight=count>16?34:34.4,height=count>16?18:count>10?19.2:count>6?22.4:32;
 const center=i=>[7.6*sin(.83*i),5.6*sin(.69*i)];
 const radius=i=>9.6+5*(1-i/max(1,count));
 let at=0;
 for(let i=-1;i<=count;i++){
  const root=i<0,top=i===count,item=events[i],n=item?.n||{};
  const h=root?baseHeight:top?45:height,wood=[],tips=[];
  const lower=root?[0,0]:center(i),upper=top?center(i):center(i+1);
  const joint={socket:root?null:lower,post:top?null:upper,height:h,clearance:gap};
  const r0=root?17:radius(i),r1=top?2:radius(i+1);
  // Bends stay within a section; changing one memory leaves every shared
  // key and socket in place, so an existing stack can still be repaired.
  const bend=n.role==='turn'?5:0;
  const trunk=t=>{const p=lerp(lower,upper,t);return [p[0]+bend*sin(Math.PI*t),p[1],h*t];};
  const girth=t=>r0*(1-t)+r1*t;
  let seed=23;
  for(const ch of [d.tree,i,n.type,n.strand,n.role,n.intensity,n.mirror].join('|'))seed=Math.imul(seed^ch.charCodeAt(0),16777619);
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const limb=(a,b,r,s=r)=>wood.push({a,b,r,s});
  // Local development keeps unchanged modules geometrically stable on edits.
  const localForm={...M.morphology({tree:d.tree,nodes:item?[n]:[]}),relief:.8+.16*(n.intensity||2)};
  bark(wood,trunk,girth,i,24,localForm);
  if(root){
   for(let k=0;k<11;k++){
    const a=k*tau/11+.15*rand();
    const knee=offset([0,0,6],a,19,4+2*rand());
    limb(trunk(.65),knee,6.5,3.4);
    limb(knee,offset([0,0,6],a+.13,27+4*rand(),-.4),3.4,1.7);
    limb(knee,offset([0,0,6],a-.23,28,-.5),2.75,1.5);
   }
  }else{
   const level=(max(i,0)+.5)/max(1,count);
   // Neighbouring forks point across one another, leaving an open
   // sector for the overhanging tips of the module below on removal.
   const habit=top?.52:conifer?1.06-.47*level:
    .43+.61*max(0,sin((level-.14)*Math.PI*1.06))**.65;
   const spread=min(1.03,.72+.32*M.TREES[d.tree].spread);
   const limbs=top?5:count>=5&&level<.2&&!conifer?1:2;
   const season=n.type==='pause';
   const leaf=(point,a,f)=>{
    if(p.foliage===false)return;
    leafSpray(tips,point,a,f*.85,localForm,rand);
   };
   for(let j=0;j<limbs;j++){
    const a=(Number.isInteger(n.strand)?n.strand*2.4:i*1.44)+j*tau/limbs+.20*sin(i)+(n.mirror?Math.PI:0);
    const strength=.65+.20*(n.intensity||2);
    const L=max(17,(size-17)*min(1,habit*spread*strength)*(.86+.14*rand())*(j===1?.87:1)*(season?.52:1));
    const start=trunk(.31+.07*rand());
    const long=L>=51,small=L<32;
    const fork=offset(start,a+.06,L*.48,(h-start[2])*(long?.51:.28));
    const z=top?27+rand()*10:small?h-11:long?h+(season?-4:2+rand()*4):h-5;
    const end=offset(start,a,L,z-start[2]);
    const bend=offset(lerp(fork,end,.53),a+1.57,1.2+rand()*3,-1.5);
    limb(start,fork,5.5,3.85);limb(fork,bend,3.85,2.95);limb(bend,end,2.95,1.9);
    const f=small?.74:long?1.17:.93;
    if(!season||j!==0)leaf(end,a,f);
    const forks=small?1:(long?4:2)+(n.role==='turn'?2:0);
    for(let k=0;k<forks;k++){
     const side=k%2===0?1:-1;
     const az=a+side*(.69+.6*rand());
     const from=k<3?fork:bend;
     const rise=top?8:long?3+rand()*8:small?0:rand()*3;
     const twig=offset(from,az,L*(.19+.11*rand()),rise);
     limb(from,twig,2.7,1.65);
     if(!season||side>0)leaf(twig,az,f*(.82+.19*rand()));
    }
   }
   if(top)leaf(trunk(1),i,1.2);
  }
  const info={at,number:i+1,step:h,lower:joint.socket,upper:joint.post,ids:item?.ids||[],beat:item?.beat,
   label:root?'Roots and plinth':top?'Crown':item.label,
   file:String(i+1).padStart(2,'0')+'-'+(root?'roots':top?'crown':n.type)};
  const foot=min(size,82,max(36,(count*height+baseHeight+50)*.15));
  const unit=moduleMesh({wood,tips,base:root?6.25:0,foot:root?foot:0,step,joint,clip:root?undefined:0},info);
  if(unit.meta.bounds.some((v,k)=>v>[p.bedX,p.bedY,p.bedZ][k]-6))throw Error('A story part exceeds the selected printer. Check the build volume.');
  units.push(unit);at+=h;
 }
 const lo=[Infinity,Infinity,0],hi=[-Infinity,-Infinity,0];
 let grams=0;
 for(const {meta:m} of units){
  grams+=m.grams;
  for(let k=0;k<3;k++){
   lo[k]=min(lo[k],m.lo[k]);hi[k]=max(hi[k],m.lo[k]+m.bounds[k]+(k===2?m.at:0));
  }
 }
 return {units,meta:{modular:true,small:false,clearance:gap,separate:true,foliage:p.foliage!==false,
  grams,lo,bounds:hi.map((v,i)=>v-lo[i]),count,twig:p.foliage!==false?1.8:3.3,morphology:form}};
}

function fitPair({meta}){
 const files=['post','socket'].map((kind,i)=>{
  const height=14.4,post=i?null:[0,0],socket=i?[0,0]:null;
  const wood=[{a:[0,0,0],b:[0,0,i?5:height],r:9.5,s:9.5}];
  const mesh=surface(field({wood,tips:[],base:0,foot:0,clip:0,step:meta.count>20?1:.8,
   joint:{post,socket,height,clearance:meta.clearance}}));
  return {name:kind+'.stl',data:new Uint8Array(stl(mesh))};
 });
 files.push({name:'Fit.txt',data:'Print both parts as oriented at 100%. Align the flats and check that the cap slides on and lifts off. Radial clearance '+meta.clearance+' mm. Adjust the joint clearance in Dodona and repeat before printing the tree.'});
 return Mesh.zip(files);
}

function assemblyGuide({units,meta},ext){
 return {name:'Assembly.txt',data:[
  'Dodona | Replaceable story modules | Millimeters',
  'Print the joint test first. Clearance per side '+meta.clearance+' mm.',
  'Use 100% scale for every part. Keep the flat ends down. Support branches, keeping the sockets free of trapped material.',
  'Start with 00 at the bottom. Match the D-shaped flats and lower each part onto the previous one. Do not glue the keys.',
  'To swap a moment, lift off the parts above it, replace that number, then restack. Keep the same printer settings and clearance.',
  'Check the base and balance before display. Tall stacks may need additional stabilization.',
  '',...units.map(({meta:m})=>m.file+ext+'   '+m.label.replace(/[\r\n]/g,' '))
 ].join('\r\n')};
}
async function storyFiles(model,colors,progress){
 const ext=colors?'.3mf':'.stl',files=[assemblyGuide(model,ext)];
 for(const unit of model.units){
  progress?.(files.length,model.units.length);
  const data=colors?await threeMF(unit,colors):new Uint8Array(stl(unit));
  files.push({name:unit.meta.file+ext,data});
 }
 return Mesh.zip(files);
}
function build(design){
 if(design.print.shape==='full'&&design.print.modules)return storyStack(design);
 const tree=grow(design);
 // Allow for final sizing before meshing small features. Two conservative
 // passes account for the extra space introduced by thickening their edges.
 const p=design.print;
 for(let pass=0;pass<2;pass++){
  const lo=[-tree.foot-2,-tree.foot-2,0],hi=[tree.foot+2,tree.foot+2,tree.base];
  for(const shape of tree.wood.concat(tree.tips))for(let k=0;k<3;k++){
   lo[k]=min(lo[k],shape.bounds?shape.bounds[k][0]:min(shape.a[k],shape.b[k])-max(shape.r,shape.s)-1);
   hi[k]=max(hi[k],shape.bounds?shape.bounds[k][1]:max(shape.a[k],shape.b[k])+max(shape.r,shape.s)+1);
  }
  const span=hi.map((v,k)=>v-lo[k]),fit=min((p.bedX-12)/span[0],(p.bedY-12)/span[1],(p.bedZ-6)/span[2]);
  const scale=tree.small?min(116/max(...span),fit*.76):min(310/span[2],fit),radius=.75/scale;
  for(const shape of tree.tips){
   if(shape.blade){
    const previous=max(shape.blade.edge,shape.blade.half);
    shape.blade.half=max(shape.blade.half,radius);shape.blade.edge=max(shape.blade.edge,radius);
    const delta=max(shape.blade.edge,shape.blade.half)-previous;
    shape.bounds=shape.bounds.map(([a,b])=>[a-delta,b+delta]);
   }else{shape.r=max(shape.r,radius);shape.s=max(shape.s,radius);}
  }
 }
 const {points,indices,groups,copies}=design.print.separate?separateTree(tree):surface(field(tree));
 const {lo,span}=dimensions(points);
 const fit=min((p.bedX-12)/span[0],(p.bedY-12)/span[1],(p.bedZ-6)/span[2]);
 const factor=tree.small?min(116/max(...span),fit*.76):min(310/span[2],fit);
 if(!(factor>0&&Number.isFinite(factor)))throw Error('Check the printer dimensions.');
 for(let i=0;i<points.length;i++)points[i]=(points[i]-lo[i%3])*factor;
 const bounds=dimensions(points).span;
 const {area,volume}=measure(points,indices);
 // Approximate a thin skin plus sparse interior, capped at the solid volume.
 const grams=Math.ceil(min(volume,.95*area+.12*volume)*.00124);
 const meta={bounds,area,volume,grams,triangles:indices.length/3,small:tree.small,
  twig:(groups[1].length?1.8:2.04)*factor,foliage:!!groups[1].length,copies,separate:!!p.separate,morphology:tree.form};
 return {points,indices,meta,groups};
}
function measure(points,indices){
 let volume=0,area=0;
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
  const x=points[a],y=points[a+1],z=points[a+2];
  const u=points[b]-x,v=points[b+1]-y,w=points[b+2]-z;
  const l=points[c]-x,m=points[c+1]-y,n=points[c+2]-z;
  const dx=v*n-w*m,dy=w*l-u*n,dz=u*m-v*l;
  const norm=sqrt(dx*dx+dy*dy+dz*dz);
  if(!norm)throw Error('Collapsed triangle in tree surface.');
  area+=norm/2;volume+=(x*dx+y*dy+z*dz)/6;
 }
 if(!(volume>0))throw Error('Empty tree surface.');
 return {area,volume};
}
function stl({points,indices}){
 const buffer=new ArrayBuffer(84+indices.length/3*50),view=new DataView(buffer);
 view.setUint32(80,indices.length/3,true);
 for(let i=0,at=84;i<indices.length;i+=3,at+=50){
  const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2];
  const u=points[b]-points[a],v=points[b+1]-points[a+1],w=points[b+2]-points[a+2];
  const l=points[c]-points[a],m=points[c+1]-points[a+1],n=points[c+2]-points[a+2];
  const x=v*n-w*m,y=w*l-u*n,z=u*m-v*l,len=sqrt(x*x+y*y+z*z);
  view.setFloat32(at,x/len,true);view.setFloat32(at+4,y/len,true);view.setFloat32(at+8,z/len,true);
  for(let k=0;k<9;k++)view.setFloat32(at+12+k*4,points[3*indices[i+Math.floor(k/3)]+k%3],true);
 }
 return buffer;
}
const palette=['#92603e','#508455','#30616b'];
const labels=small=>['Trunk and roots','Foliage',small?'Bonsai pot':'Plinth'];
function parts({points,groups,meta}){
 if(!meta.separate)throw Error('Select Separate parts to build the assembly kit.');
 const names=labels(meta.small),count=meta.copies;
 const files=groups.flatMap((group,i)=>{
  if(!group.length)return [];
  const indices=i===1?group.subarray(0,group.length/count):group;
  const local=points.slice(),{lo}=dimensionsForPart(points,indices);
  for(let j=0;j<local.length;j++)local[j]-=lo[j%3];
  return [{name:'0'+(i+1)+'-'+names[i].toLowerCase().replaceAll(' ','-')+(i===1?'-print-'+count+'-copies':'')+'.stl',
    data:new Uint8Array(stl({points:local,indices}))}];
 });
 files.push({name:'Assembly.txt',data:[
  'Dodona '+(meta.small?'bonsai':'full tree')+' | Separate prints | Millimeters',
  'Use 100% scale for every file. All parts have a flat face at Z = 0.',
  'Print 01 once. Check supports under all branches before printing.',
  count?'Print '+count+' identical copies of 02. Set the quantity in your slicer.':'No leaf pads are needed.',
  'Print 03 once. Its rim faces up.',
  'Remove supports and dry-fit. Center the root fan on the flat top of 03.',
  'Use adhesive compatible with the chosen filaments to join the flat surfaces.',
  count?'Glue one leaf pad to each round, flat seat on the branch ends, starting at the top.':'',
  'Decorative prototype. Check support removal, fit and stability before display.'
 ].join('\r\n')});
 return Mesh.zip(files);
}
function dimensionsForPart(points,indices){
 const lo=[Infinity,Infinity,Infinity];
 for(const v of indices)for(let k=0;k<3;k++)lo[k]=min(lo[k],points[3*v+k]);
 return {lo};
}

// A single build item preserves the common coordinates of the three solids.
// Each has its own local vertex table and a Core base material. Avoid storing
// machine-specific extruder commands, purge settings or slicer profiles.
async function threeMF({points,groups,meta},colors=palette){
 const names=meta.plate?colors.map((c,i)=>'Filament '+(i+1)+' '+(/^#[0-9a-f]{6}$/i.test(c)?c:palette[i])):labels(meta.small),title=meta.file?'Dodona '+meta.file.replace(/[^0-9a-z-]/gi,''):meta.small?'Dodona Bonsai':'Dodona Full tree';
 const xml='<?xml version="1.0" encoding="UTF-8"?>';
 const chunks=[],encoder=new TextEncoder();
 let block='';
 function write(s){
  block+=s;
  if(block.length>262144){chunks.push(encoder.encode(block));block='';}
 }
 write(xml+'<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">');
 write('<metadata name="Title">'+title+'</metadata><resources><basematerials id="1">');
 names.forEach((name,i)=>{
  const color=/^#[0-9a-f]{6}$/i.test(colors[i])?colors[i]:palette[i];
  write('<base name="'+name+'" displaycolor="'+color.toUpperCase()+'"/>');
 });
 write('</basematerials>');
 const local=new Int32Array(points.length/3);
 const coord=n=>+n.toFixed(6);
 groups.forEach((indices,i)=>{
  if(!indices.length)return;
  local.fill(-1);
  let next=0;
  write('<object id="'+(2+i)+'" type="model" name="'+names[i]+'" pid="1" pindex="'+i+'"><mesh><vertices>');
  for(const v of indices){
   if(local[v]!==-1)continue;
   local[v]=next++;
   const k=v*3;
   write('<vertex x="'+coord(points[k])+'" y="'+coord(points[k+1])+'" z="'+coord(points[k+2])+'"/>');
  }
  write('</vertices><triangles>');
  for(let k=0;k<indices.length;k+=3)
   write('<triangle v1="'+local[indices[k]]+'" v2="'+local[indices[k+1]]+'" v3="'+local[indices[k+2]]+'"/>');
  write('</triangles></mesh></object>');
 });
 write('<object id="5" type="model" name="'+title+'"><components>');
 groups.forEach((g,i)=>{if(g.length)write('<component objectid="'+(2+i)+'"/>');});
 write('</components></object></resources><build><item objectid="5"/></build></model>');
 chunks.push(encoder.encode(block));
 const blob=new Blob(chunks);
 chunks.length=0;
 const model={name:'3D/3dmodel.model',data:new Uint8Array(await blob.arrayBuffer())};
 try{
  const stream=blob.stream().pipeThrough(new CompressionStream('deflate-raw'));
  model.deflated=new Uint8Array(await new Response(stream).arrayBuffer());
 }catch{/* ZIP storage without compression for older browsers. */}
 // OrcaSlicer imports core components but drops their names and base
 // materials. Supply just the part mapping, leaving the printer profile,
 // temperature, flow and other process settings entirely with the slicer.
 const slots=groups.map((g,i)=>g.length?
  '<part id="'+(2+i)+'" subtype="normal_part"><metadata key="name" value="'+names[i]+'"/><metadata key="extruder" value="'+(i+1)+'"/></part>':'').join('');
 return Mesh.zip([
  {name:'[Content_Types].xml',data:xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="application/octet-stream"/></Types>'},
  {name:'_rels/.rels',data:xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'},
  model,
  {name:'Metadata/model_settings.config',data:xml+'<config><object id="5"><metadata key="name" value="'+title+'"/>'+slots+'</object></config>'}
 ]);
}
function exportFile(model,{format,colors,part},progress){
 const selected=model.units?.[part]||model;
 switch(format){
  case 'threeMF':return threeMF(selected,colors);
  case 'stl':return stl(selected);
  case 'fitPair':return fitPair(model);
  case 'parts':return model.units?storyFiles(model,null,progress):parts(model);
  case 'story3mf':return storyFiles(model,colors||palette,progress);
  default:throw Error('Unknown print format.');
 }
}
return {build,stl,parts,threeMF,palette,labels,chapters,identity,storyFiles,fitPair,exportFile};
});
