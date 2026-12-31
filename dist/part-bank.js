/* Fixed stock. The story selects and places IDs. The printer only changes packing.
   All print and preview coordinates use millimetres in a right-handed Z-up frame. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./fabrication'),require('./mesh'),require('./tree-print'),require('./model'),
  file=>require('node:fs').promises.readFile(require('node:path').join(__dirname,'parts',file)));
 else root.PartBank=factory(root.TreeFabrication,root.TreeMesh,root.TreeSculpture,root.TreeModel,async file=>{
  const response=await fetch('/parts/'+file+(file==='inventory.json'||file.startsWith('B')?'?rev=2':''));
  if(!response.ok)throw Error('Could not load '+file+'. Check your connection and retry.');
  return new Uint8Array(await response.arrayBuffer());
 });
})(typeof self!=='undefined'?self:this,function(F,Mesh,S,M,read){
'use strict';
const families={F:'Wide sprays',B:'Branches',C:'Canopies',R:'Rising boughs',G:'Curved trunks',L:'Leaves',T:'Trunks',S:'Stumps',V:'Vases',P:'Plinths'};
const material=id=>'LCF'.includes(id[0])?1:'VP'.includes(id[0])?2:0;
const rad=a=>a*Math.PI/180;
const db=new Map(),cache=new Map();
let loading;
async function inventory(){
 loading??=read('inventory.json').then(bytes=>{
  const entries=JSON.parse(new TextDecoder().decode(bytes));
  for(const part of entries)db.set(part.id,part);
  return entries.filter(part=>families[part.id[0]]);
 }).catch(e=>{loading=null;throw e;});
 return loading;
}
async function mesh(id){
 await inventory();
 if(!db.has(id))throw Error('Unknown part.');
 if(!cache.has(id))cache.set(id,read(id+'.bin').then(bytes=>{
  const head=new DataView(bytes.buffer,bytes.byteOffset);
  const verts=head.getUint32(0,true),tris=head.getUint32(4,true);
  if(!verts||!tris||8+verts*12+tris*6!==bytes.byteLength)throw Error('Incomplete part '+id);
  return {points:new Float32Array(bytes.buffer,bytes.byteOffset+8,verts*3),
          indices:new Uint16Array(bytes.buffer,bytes.byteOffset+8+verts*12,tris*3)};
 }).catch(e=>{cache.delete(id);throw e;}));
 return cache.get(id);
}
function hash(s){
 let h=2166136261;
 for(const c of s)h=Math.imul(h^c.codePointAt(0),16777619);
 return h>>>0;
}
const code=(prefix,num)=>prefix+String(num).padStart(2,'0');
const leafKinds={fan:[3,23,11],needle:[10,19,9,12],narrow:[1,5,13,21],ovate:[16,25,17],oval:[6,25,4],lobed:[7,2,20],broad:[8,18,24,11],star:[2,22,15]};
// Each shoulder carries a local frame. Angle is a keyed turn relative to
// the previous post, so a bend propagates into all of its descendants.
const origin={x:0,y:0,z:0,axes:[1,0,0,0,1,0,0,0,1]};
function offset({x,y,z,axes:m},[a,b,c]){
 return [x+m[0]*a+m[1]*b+m[2]*c,y+m[3]*a+m[4]*b+m[5]*c,z+m[6]*a+m[7]*b+m[8]*c];
}
function joint(frame,port){
 const [x,y,z]=offset(frame,port),a=rad(port[3]||0),b=rad(port[4]||0);
 const c=Math.cos(a),s=Math.sin(a),u=Math.cos(b),v=Math.sin(b),axes=[],m=frame.axes;
 for(let i=0;i<9;i+=3){
  const r=m[i]*c+m[i+1]*s;
  axes.push(r*u-m[i+2]*v,m[i+1]*c-m[i]*s,r*v+m[i+2]*u);
 }
 return {x,y,z,axes};
}
const next=(frame,entry)=>joint(frame,entry.out||[entry.lean||0,0,entry.height]);
const turn=(frame,angle)=>joint(frame,[0,0,0,angle]);
const compatible=(a,b)=>a===b||['RB','CLF','GT'].some(group=>group.includes(a)&&group.includes(b));
// Seat the broad sprays after the wood has settled. Each F part carries a
// compact sphere cover of its individual blades. Try all keyed turns against
// the wood, adjacent sprays and the smaller pieces reserved for later tips.
function spreadLeaves(slots,p){
 const leaves=slots.filter(s=>s.material===1);
 const obstructions=[];
 for(const slot of slots){
  const entry=db.get(slot.id);
  if(!entry.paths)continue;
  for(const track of entry.paths)for(const point of track)
   obstructions.push([...offset(slot,point),6.5]);
  for(const port of entry.ports)obstructions.push([...offset(joint(slot,port),[0,0,-3]),6.3]);
  for(const fraction of [0,.4,.8])obstructions.push([...offset(slot,entry.out.map(v=>v*fraction)),9.5]);
 }
 const covers=leaves.map(s=>[[...offset(s,[0,0,11]),s.id[0]==='L'?18:22]]);
 // Place manually chosen sprays first. The automatic choices adapt around them.
 const order=leaves.map((s,i)=>i).reverse().sort((a,b)=>
  Number(leaves[b].id[0]==='F')-Number(leaves[a].id[0]==='F'));
 for(const i of order){
  const slot=leaves[i],forced=slot.id[0]==='F';
  if(!forced&&(p.wideLeaves===false||p.picks?.[slot.slot]))continue;
  const wide=db.get('F'+slot.id.slice(1));
  const nearby=[];
  function include(ball,wood){
   const dx=ball[0]-slot.x,dy=ball[1]-slot.y,dz=ball[2]-slot.z;
   const distance=dx*dx+dy*dy+dz*dz;
   // The local shoulder mates directly to the bottom of this spray.
   if(distance>=(64+ball[3])**2)return;
   // The blades stay above their mating plane. Bounding balls at the
   // base of a socket can extend below it, especially on angled tips.
   const height=dx*slot.axes[2]+dy*slot.axes[5]+dz*slot.axes[8];
   if(height<=-ball[3]||wood&&distance<=11**2)return;
   nearby.push(ball);
  }
  for(const ball of obstructions)include(ball,true);
  for(let j=0;j<covers.length;j++)if(j!==i)for(const ball of covers[j])include(ball,false);
  let best;
  const start=hash(slot.slot+slot.id)%2;
  // Reach back toward the trunk, then try side sweeps for tighter forks.
  for(const step of [3,9,2,10,4,8,1,11,5,7,0,6]){
   const angle=(step+start*6)%12*30;
   const frame=turn(slot,angle),balls=[];
   let penalty=0;
   outer:for(const sphere of wide.cover){
    const [x,y,z]=offset(frame,sphere),r=sphere[3];
    for(const other of nearby){
     const dx=x-other[0],dy=y-other[1],dz=z-other[2];
     const overlap=(r+other[3])**2-dx*dx-dy*dy-dz*dz;
     if(overlap>0){
      penalty+=overlap;
      if(!forced||penalty>=(best?.penalty??Infinity))break outer;
     }
    }
    balls.push([x,y,z,r]);
   }
   if(balls.length===wide.cover.length&&(!best||penalty<best.penalty))
    best={angle,frame,balls,penalty};
   if(!penalty)break;
  }
  if(!best)continue;
  covers[i]=best.balls;
  if(!forced)slot.auto=wide.id;
  Object.assign(slot,best.frame,{angle:best.angle,id:wide.id});
  if(best.penalty)slot.tight=true;
 }
}
function recipe(design){
 const p=design.print,small=p.shape==='bonsai',moments=S.chapters(design.nodes);
 if(!moments.length)throw Error('Add a story or a branch first.');
 const form=M.morphology(design),stage=M.growthStage(design);
 const growth=M.growthForm({...design,form:small?'bonsai':'full'},design.scene?.place,6,stage);
 const spread=growth.point(1,3)[0]-growth.point(0,3)[0],rise=growth.point(0,6)[1]/6;
 const signature=moments.map(({n})=>[n.type,n.strand,n.intensity,n.role,n.bloom,n.size,n.mirror,n.variant].join('/'));
 const seed=hash(design.tree+signature.join('|')+stage);
 const slots=[],prefix=small?'b':'f';
 let spine=origin;
 function pick(key,auto){
  const choice=p.picks?.[prefix+key];
  return db.has(choice)&&compatible(choice[0],auto[0])?choice:auto;
 }
 function place(key,auto,label,angle,base=spine){
  const id=pick(key,auto),entry=db.get(id);
  if(!entry)throw Error('Missing inventory entry '+id);
  const frame=turn(base,angle);
  slots.push({slot:prefix+key,id,auto,label,...frame,angle:(angle+360)%360,material:material(id)});
  if(material(id)!==1)spine=next(frame,entry);
  return frame;
 }
 place('base',code(small?'V':'P',1+seed%25),small?'Vase':'Plinth',0);
 place('root',code('S',growth.stilt?1:1+hash(design.tree+signature[0])%25),'Stump',0);
 const stems=!small&&(rise>1.28||moments.length>=9&&form.leader>.8)?2:1;
 for(let i=0;i<stems;i++){
  const n=moments[Math.floor(i*moments.length/stems)].n;
  const pick=small?1+(seed%5):i?1+seed%10:6+hash(design.tree+n.type+i+n.intensity)%20;
  const angle=i?180:n.mirror?180:0;
  place('t'+i,code('G',pick),'Trunk '+(i+1),angle);
 }
 const tiers=small?Math.min(4,2+Math.floor(moments.length/5)):
  M.clamp(3+Math.floor(moments.length/2)+Math.round((rise-1)*4),4,10);
 const family=leafKinds[form.leaf]||leafKinds.oval;
 const stock=[...db.values()].filter(b=>'RB'.includes(b.id[0]));
 const occupied=[];
 for(let i=0;i<tiers;i++){
  const from=Math.floor(i*moments.length/tiers),to=Math.max(from+1,Math.floor((i+1)*moments.length/tiers));
  const group=moments.slice(from,to);
  const {n}=group.reduce((a,b)=>a.n.intensity>=b.n.intensity?a:b);
  const h=hash(design.tree+signature.slice(from,to).join('|')+'@'+i),traits=M.crownTraits(n);
  const t=i/(tiers-1),top=i===tiers-1;
  const silhouette=form.arrangement==='needle'?1-.86*t:Math.sin((.35+.62*t)*Math.PI);
  const reach=(small?31:32)+(small?23:36)*spread*silhouette*traits.reach;
  const lift=top?22:(small?29:41)+traits.lift*25-form.droop*21+(form.leader-.7)*24+(n.intensity-2)*4;
  const forks=n.type==='pause'||stage==='dying'||stage==='sapling'?1:
   traits.paired||small||top?2:n.role==='turn'||form.density+form.ramification>.93?3:2;
  const direction=i?(n.mirror?210:150):(n.mirror?180:0);
  const key='a'+i;
  // Score actual endpoint spacing and the sweep of each limb, including
  // the next shoulder and crown. Avoid steering one bend into another.
  function evaluate(entry,angle){
   const frame=turn(spine,angle),end=next(frame,entry),balls=[];
   let cost=0;
   function reserve(pt,r){
    for(const [q,size] of occupied){
     const dx=pt[0]-q[0],dy=pt[1]-q[1],dz=pt[2]-q[2],gap=r+size;
     const overlap=gap*gap-dx*dx-dy*dy-dz*dz;
     if(overlap>0)cost+=overlap;
    }
    balls.push([pt,r]);
   }
   for(const port of entry.ports){
    const seat=joint(frame,port);
    reserve(offset(seat,[0,0,11]),22);
    reserve(offset(seat,[0,0,-3]),7);
   }
   for(const path of entry.paths)for(const point of path)reserve(offset(frame,point),7);
   reserve(offset(frame,[0,0,10]),10);
   reserve(offset(end,[0,0,top?11:10]),top?22:10);
   // Future central stems share this shoulder, so exclude it from clearance history.
   balls.length-=2;
   const lean=Math.hypot(end.axes[2],end.axes[5]);
   const [aim]=growth.point(0,6*t);
   cost+=Math.max(0,.94-end.axes[8])*9000+lean*29+
    Math.hypot(end.x-aim*13,end.y)*.72+(1-Math.cos(rad(angle-direction)))*11;
   return {cost,angle,balls};
  }
  let best;
  for(const entry of stock){
   const span=Math.max(...entry.ports.map(([x,y])=>Math.hypot(x,y)));
   const height=entry.ports.reduce((s,v)=>s+v[2],0)/entry.ports.length;
   const bias=Math.abs(span-reach)*1.4+Math.abs(height-lift)*.57+
     10*Math.abs(forks-entry.ports.length)+(slots.some(s=>s.id===entry.id)?14:0)+hash(h+entry.id)%11;
   if(best&&bias>=best.cost)continue;
   for(let a=0;a<360;a+=30){
    const trial=evaluate(entry,a);
    trial.cost+=bias;
    if(!best||trial.cost<best.cost)best={...trial,id:entry.id};
   }
  }
  const branch=db.get(pick(key,best.id));
  if(branch.id!==best.id){
   const choices=Array.from({length:12},(_,k)=>evaluate(branch,k*30));
   best={...choices.reduce((a,b)=>a.cost<b.cost?a:b),id:best.id};
  }
  occupied.push(...best.balls);
  const frame=place(key,best.id,'Bough '+(i+1)+' · '+group.map(g=>g.label).join(' / '),best.angle);
  if(p.foliage===false)continue;
  branch.ports.forEach((port,j)=>{
   const bloom=group[j%group.length].n.bloom;
   const leaf=bloom==='flowers'?[4,14,17][h%3]:bloom==='fruit'?25:family[(h+j)%family.length];
   const compact=stage==='dying'||stage==='sapling'&&j===0;
   place('l'+i+'_'+j,code(compact?'L':'C',leaf),'Bough '+(i+1)+' · tip '+(j+1),0,joint(frame,port));
  });
 }
 if(p.foliage!==false)place('crown',code('C',family[0]),'Crown',0);
 if(p.foliage!==false)spreadLeaves(slots,p);
 return slots;
}
function rotate(points,angle,x,y,z=0){
 const c=Math.cos(rad(angle)),s=Math.sin(rad(angle)),out=new Float32Array(points.length);
 for(let i=0;i<points.length;i+=3){
  out[i]=x+c*points[i]-s*points[i+1];
  out[i+1]=y+s*points[i]+c*points[i+1];
  out[i+2]=z+points[i+2];
 }
 return out;
}
function bounds(points){
 const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v);
 for(let i=0;i<points.length;i+=3)for(let k=0;k<3;k++){
  lo[k]=Math.min(lo[k],points[i+k]);hi[k]=Math.max(hi[k],points[i+k]);
 }
 return {lo,bounds:hi.map((v,i)=>v-lo[i])};
}
async function build(design){
 await inventory();
 const slots=recipe(design),small=design.print.shape==='bonsai';
 const units=await Promise.all(slots.map(async(slot,number)=>{
  const {id,material}=slot,entry=db.get(id);
  const {points,indices}=await mesh(id),placed=new Float32Array(points.length);
  for(let i=0;i<points.length;i+=3)placed.set(offset(slot,[points[i],points[i+1],points[i+2]]),i);
  const box=bounds(placed),at=box.lo[2];
  for(let i=2;i<placed.length;i+=3)placed[i]-=at;
  box.lo[2]=0;
  const groups=[[],[],[]];groups[material]=indices;
  const grams=Math.min(entry.volume,.95*entry.area+.12*entry.volume)*.00124;
  return {points:placed,indices,groups,meta:{...slot,...box,at,number,file:id,label:entry.name,grams:Math.round(grams*10)/10,small}};
 }));
 const lo=[0,1,2].map(k=>Math.min(...units.map(u=>u.meta.lo[k]+(k===2?u.meta.at:0))));
 const span=lo.map((v,k)=>Math.max(...units.map(u=>u.meta.lo[k]+u.meta.bounds[k]+(k===2?u.meta.at:0)))-v);
 return {slots,units,meta:{bank:true,small,lo,bounds:span,grams:Math.ceil(units.reduce((s,u)=>s+u.meta.grams,0))}};
}
function plan(slots,p,onHand={}){
 const together=p.together!==false;
 const colors=S.palette.map((c,i)=>(/^#[0-9a-f]{6}$/i.test(p.colors?.[i])?p.colors[i]:c).toUpperCase());
 const counts=new Map(),jobs=new Map();
 for(const {id} of slots)counts.set(id,(counts.get(id)||0)+1);
 const items=[...counts].sort(([a],[b])=>a.localeCompare(b)).map(([id,qty])=>{
  const {name,bounds}=db.get(id),color=colors[material(id)];
  const have=Math.min(qty,Math.max(0,Math.floor(+onHand[id]||0)));
  if(have<qty){
   const batch=together?'shared':color;
   if(!jobs.has(batch))jobs.set(batch,[]);
   jobs.get(batch).push({file:id+'.stl',color,bounds,printQuantity:qty-have});
  }
  return {id,name,qty,have,color};
 });
 const plates=[],issues=[];
 const filaments=[...new Set(colors)].filter(c=>items.some(i=>i.color===c&&i.qty>i.have));
 for(const list of jobs.values()){
  let run=F.pack(list,p,1);
  for(let variant=2;variant<=3&&run.plates.length>1;variant++){
   const trial=F.pack(list,p,variant);
   if(trial.plates.length<run.plates.length)run=trial;
  }
  issues.push(...run.issues);
  for(const plate of run.plates){
   const used=filaments.filter(c=>plate.items.some(a=>a.color===c));
   // Preserve channel numbers even when a later plate uses only a subset.
   const channels=together?filaments:used;
   for(const item of plate.items)item.channel=channels.indexOf(item.color);
   plates.push({...plate,colors:used,channels,color:used.length===1?used[0]:null,number:plates.length+1});
  }
 }
 const {printer,units,bed,margin,gap}=F.pack([],p);
 return {printer,units,bed,margin,gap,together,filaments,items,plates,issues,slots,pieceCount:slots.length,
         missing:items.reduce((v,item)=>v+item.qty-item.have,0)};
}
function pickList(job){
 return 'ID,Part,Filament,Required,From bin,To print\r\n'+job.items.map(v=>[v.id,v.name,v.color,v.qty,v.have,v.qty-v.have].join(',')).join('\r\n')+'\r\n';
}
function assembly(job){
 const lines=['DODONA    /    Modular parts  01','',job.pieceCount+' pieces   ·   '+job.missing+' to print',
 'Pick by the three-character engraving. Read the letters on the top of each post before covering it.',
 'Look directly down each central post. Use its engraved ID as the zero direction for the next piece.',
 'Turn that piece counterclockwise in 30 degree steps. With no turn, both IDs read the same way.',
 'For tips, start with the right end of the leaf ID pointing away from the trunk, then turn by the listed angle.',
 'Use revised B parts with a dot above the ID. Earlier flat branches have different seating angles.',
 'Tips are numbered counterclockwise across each fan, starting at its clockwise edge. Attach foliage before stacking the next tier.',
 'Align first and press gently. These are removable slip joints. Never force a part or lift the tree by its crown.',''];
 for(const [i,s] of job.slots.entries()){
  lines.push(String(i+1).padStart(2,'0')+'   '+s.id+'   '+db.get(s.id).name+'   '+s.angle+'°'+'   '+s.label);
 }
 lines.push('','Print at 100% in millimetres. Slice for '+job.printer+' ('+Object.values(job.bed).join(' × ')+' mm).',
 'Run J01 + J02 first. The nominal radial allowance is 0.26 mm. Clear the socket before testing.',
 'Preview supports on overhangs, particularly boughs and leaf tips. Check skirts, supports and machine exclusions.',
 'Keep the supplied arrangement. Each file is a separate plate. Check the channel colors in your slicer.',
 ...(job.together?job.filaments.map((c,i)=>'Channel '+(i+1)+'   '+c):['Use the color in each filename.']),
 'Dry-fit before final assembly. Test stability on a level surface. Small parts. Prototype, no physical fit testing yet.');
 return lines.join('\r\n');
}
function map(job){
 if(!job.plates.length)return '';
 const w=670,k=595/Math.max(job.bed.x,job.bed.y),row=job.bed.y*k+100;
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+row*job.plates.length+'" font-family="sans-serif"><rect width="100%" height="100%" fill="#fff"/>';
 for(const {number,items,colors} of job.plates){
  svg+='<g transform="translate(34 '+((number-1)*row+58)+')"><text y="-20" font-size="20">Plate '+number+' · '+colors.join(' / ')+' · '+job.bed.x+' × '+job.bed.y+' mm</text><rect width="'+job.bed.x*k+'" height="'+job.bed.y*k+'" fill="#ecefef"/>';
  for(const a of items){
   const x=a.x*k,y=(job.bed.y-a.y-a.depth)*k;
   svg+='<rect x="'+x+'" y="'+y+'" width="'+a.width*k+'" height="'+a.depth*k+'" rx="4" fill="'+a.color+'" fill-opacity=".3" stroke="#485454"/><text x="'+(x+3)+'" y="'+(y+14)+'" font-size="'+Math.min(12,a.width*k/2.6)+'">'+a.file.slice(0,3)+'</text>';
  }
  svg+='</g>';
 }
 return svg+'</svg>';
}
// A printable, offline guide for the workbench. Include only the families
// used, once per sheet. Story labels are user text, never HTML.
async function sheet(job){
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const rules=await Promise.all([...new Set(job.items.map(v=>v.id[0]))].map(async prefix=>{
  const bytes=await read(prefix+'.webp');
  let str='';
  for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return '.'+prefix+'{background-image:url(data:image/webp;base64,'+btoa(str)+')}';
 }));
 const image=id=>{
  const n=Number(id.slice(1))-1;
  return '<i class="'+id[0]+'" style="background-position:'+n%5*25+'% '+Math.floor(n/5)*25+'%"></i>';
 };
 const stock=job.items.map(v=>'<div>'+image(v.id)+'<span><b>'+v.id+' × '+v.qty+'</b> '+esc(v.name)+'<small>'+v.color+' · Bin '+v.have+' · Print '+(v.qty-v.have)+'</small></span></div>').join('');
 const steps=job.slots.map((s,i)=>'<div>'+image(s.id)+'<span><b>'+(i+1)+'. '+s.id+' &nbsp; '+s.angle+'°'+'</b> '+esc(db.get(s.id).name)+'<small>'+esc(s.label)+'</small></span></div>').join('');
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<title>Dodona · Assembly</title><style>body{max-width:940px;margin:auto;padding:20px;color:#163d32;font:15px/1.5 system-ui}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(255px,100%),1fr));gap:8px}div{break-inside:avoid;display:flex;align-items:center;gap:9px;padding:5px;border-bottom:1px solid #cad9cf;overflow-wrap:anywhere}small{display:block;color:#44574f}i{flex:none;width:64px;height:55px;background-size:500% 500%;print-color-adjust:exact;-webkit-print-color-adjust:exact}h2{break-after:avoid}'+rules.join('')+'</style>'+
  '<h1>Dodona · Pick list</h1><p>'+job.pieceCount+' pieces · '+job.missing+' to print. Match the engraved IDs. Use the color codes for filament.</p><section>'+stock+'</section>'+
  '<h2>Assembly order</h2><p>Start at the base. Sight down each new central post and turn the next piece counterclockwise from that post’s ID in 30° steps. Count tips counterclockwise across each fan from its clockwise edge. On tips, aim the right end of the leaf ID away from the trunk before turning by the listed angle. Use B branches with a dot above the ID.</p><section>'+steps+'</section></html>';
}
async function guideFiles(job){
 return [{name:'Pick-list.csv',data:pickList(job)},{name:'Assembly.txt',data:assembly(job)},{name:'Workbench.html',data:await sheet(job)}];
}
async function plateMesh(plate){
 const pieces=await Promise.all(plate.items.map(async item=>{
  const id=item.file.slice(0,3),shape=await mesh(id),points=rotate(shape.points,item.rotation,0,0);
  const {lo}=bounds(points);
  for(let i=0;i<points.length;i+=3){
   points[i]+=item.x-lo[0];points[i+1]+=item.y-lo[1];points[i+2]-=lo[2];
  }
  return {points,indices:shape.indices,channel:item.channel||0};
 }));
 const points=new Float32Array(pieces.reduce((s,p)=>s+p.points.length,0));
 const indices=new Uint32Array(pieces.reduce((s,p)=>s+p.indices.length,0));
 const groups=(plate.channels||[null]).map((_,i)=>new Uint32Array(pieces.reduce((n,s)=>n+(s.channel===i?s.indices.length:0),0)));
 const cursor=groups.map(()=>0);
 let v=0,f=0;
 for(const part of pieces){
  points.set(part.points,v);
  const start=f;
  for(const i of part.indices)indices[f++]=v/3+i;
  groups[part.channel].set(indices.subarray(start,f),cursor[part.channel]);
  cursor[part.channel]+=f-start;
  v+=part.points.length;
 }
 return {points,indices,groups};
}
async function exportKit(job,format=job.together?'3mf':'stl'){
 await inventory();
 if(format==='guide')return Mesh.zip(await guideFiles(job));
 if(job.issues.length)throw Error(job.issues[0]);
 if(!job.plates.length)throw Error('Everything is in your bins.');
 if(format!=='3mf'&&job.plates.some(a=>a.colors.length>1))throw Error('Mixed plates need 3MF to preserve filament assignments.');
 const files=[...await guideFiles(job),{name:'Layout.svg',data:map(job)},{name:'Placements.csv',data:F.placements(job)}];
 for(const plate of job.plates){
  const name='Plate-'+String(plate.number).padStart(2,'0')+'-'+(plate.color?plate.color.substring(1):'mixed');
  const {points,indices,groups}=await plateMesh(plate);
  const data=format==='3mf'?await S.threeMF({points,groups,meta:{file:name,plate:true}},plate.channels):new Uint8Array(S.stl({points,indices}));
  files.push({name:name+'.'+format,data});
 }
 return Mesh.zip(files);
}
async function fit(){
 const items=['J01','J02'].map((id,i)=>({file:id+'.stl',x:5+i*21,y:5,rotation:0}));
 return S.stl(await plateMesh({items}));
}
return {families,compatible,inventory,find:id=>db.get(id),mesh,material,recipe,build,plan,pickList,assembly,map,plateMesh,exportKit,fit};
});
