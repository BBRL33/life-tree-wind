/* Fixed stock. The story selects and places IDs. The printer only changes packing.
   All print and preview coordinates use millimetres in a right-handed Z-up frame. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./fabrication'),require('./mesh'),require('./tree-print'),require('./model'),
  file=>require('node:fs').promises.readFile(require('node:path').join(__dirname,'parts',file)));
 else root.PartBank=factory(root.TreeFabrication,root.TreeMesh,root.TreeSculpture,root.TreeModel,async file=>{
  const response=await fetch('/parts/'+file);
  if(!response.ok)throw Error('Could not load '+file+'. Check your connection and retry.');
  return new Uint8Array(await response.arrayBuffer());
 });
})(typeof self!=='undefined'?self:this,function(F,Mesh,S,M,read){
'use strict';
const families={L:'Leaves',B:'Branches',T:'Trunks',S:'Stumps',V:'Vases',P:'Plinths'};
const material=id=>id[0]==='L'?1:'VP'.includes(id[0])?2:0;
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
function recipe(design){
 const p=design.print,small=p.shape==='bonsai',moments=S.chapters(design.nodes);
 if(!moments.length)throw Error('Add a story or a branch first.');
 const form=M.morphology(design);
 const signature=moments.map(({n})=>[n.type,n.strand,n.intensity,n.role,n.bloom,n.size,n.mirror,n.variant].join('/'));
 const seed=hash(design.tree+signature.join('|')+M.growthStage(design));
 const slots=[],prefix=small?'b':'f';
 let level=0,axisX=0,axisY=0;
 function place(key,auto,label,angle,x=axisX,y=axisY,z=level){
  const slot=prefix+key,choice=p.picks?.[slot];
  const id=choice?.[0]===auto[0]&&db.has(choice)?choice:auto;
  const entry=db.get(id);
  if(!entry)throw Error('Missing inventory entry '+id);
  slots.push({slot,id,auto,label,x,y,z,angle:(angle+360)%360,material:material(id)});
  if(id[0]!=='L')level+=entry.height;
  if(entry.lean){
   axisX+=entry.lean*Math.cos(rad(angle));
   axisY+=entry.lean*Math.sin(rad(angle));
  }
  return entry;
 }
 place('base',code(small?'V':'P',1+seed%25),small?'Vase':'Plinth',0);
 place('root',code('S',1+hash(design.tree+signature[0])%25),'Stump',0);
 const stems=small?1:Math.min(2,1+Math.floor(moments.length/7));
 for(let i=0;i<stems;i++){
  const n=moments[Math.floor(i*moments.length/stems)].n;
  const pick=small?1+(seed%5):i===1?1+seed%10:6+hash(design.tree+n.type+i+n.intensity)%20;
  place('t'+i,code('T',pick),'Trunk '+(i+1),i?(axisX<0?0:180):n.mirror?180:0);
 }
 // Compress long stories into contiguous chapters, keeping every moment.
 const tiers=small?Math.min(4,2+Math.floor(moments.length/5)):Math.min(10,4+Math.floor(moments.length/2));
 const family=leafKinds[form.leaf]||leafKinds.oval;
 let angle=moments[0].n.mirror?180:0;
 for(let i=0;i<tiers;i++){
  const from=Math.floor(i*moments.length/tiers),to=Math.max(from+1,Math.floor((i+1)*moments.length/tiers));
  const group=moments.slice(from,to);
  const {n}=group.reduce((a,b)=>a.n.intensity>=b.n.intensity?a:b);
  const h=hash(design.tree+signature.slice(from,to).join('|')+'@'+i);
  const width=n.role==='turn'||n.type==='friendship'||n.intensity>=3||i%3===1?3:n.type==='pause'||(n.intensity===1&&i%3===0)?1:2;
  const choices=[...db.values()].filter(b=>b.id[0]==='B'&&b.ports.length===width&&
    (small||i===tiers-1?Number(b.id.slice(1))<=12:Number(b.id.slice(1))>=8));
  if(i)angle=(angle+(n.mirror?210:150))%360;
  const start=level;
  const fresh=choices.filter(b=>!slots.some(slot=>slot.id===b.id));
  const pool=fresh.length?fresh:choices;
  const branch=place('a'+i,pool[h%pool.length].id,'Tier '+(i+1)+' · '+group.map(g=>g.label).join(' / '),angle);
  if(p.foliage===false)continue;
  branch.ports.forEach(([x,y,z],j)=>{
   const bloom=group[j%group.length].n.bloom;
   const leaf=bloom==='flowers'?[4,14,17][h%3]:bloom==='fruit'?25:family[(h+j)%family.length];
   const a=rad(angle),dir=Math.round(Math.atan2(y,x)*6/Math.PI)*30;
   place('l'+i+'_'+j,code('L',leaf),'Tier '+(i+1)+' · tip '+(j+1),angle+dir,axisX+x*Math.cos(a)-y*Math.sin(a),axisY+x*Math.sin(a)+y*Math.cos(a),start+z);
  });
 }
 if(p.foliage!==false)place('crown',code('L',family[0]),'Crown',angle);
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
  const {id,material,x,y,z,angle}=slot,entry=db.get(id);
  const {points,indices}=await mesh(id),placed=rotate(points,angle,x,y);
  const groups=[[],[],[]];groups[material]=indices;
  const grams=Math.min(entry.volume,.95*entry.area+.12*entry.volume)*.00124;
  return {points:placed,indices,groups,meta:{...slot,...bounds(placed),at:z,number,file:id,label:entry.name,grams:Math.round(grams*10)/10,small}};
 }));
 const lo=[0,1,2].map(k=>Math.min(...units.map(u=>u.meta.lo[k]+(k===2?u.meta.at:0))));
 const span=lo.map((v,k)=>Math.max(...units.map(u=>u.meta.lo[k]+u.meta.bounds[k]+(k===2?u.meta.at:0)))-v);
 return {slots,units,meta:{bank:true,small,lo,bounds:span,grams:Math.ceil(units.reduce((s,u)=>s+u.meta.grams,0))}};
}
function plan(slots,p,onHand={}){
 const colors=(p.colors||S.palette).map(c=>c.toUpperCase());
 const counts=new Map(),jobs=new Map();
 for(const {id} of slots)counts.set(id,(counts.get(id)||0)+1);
 const items=[...counts].sort(([a],[b])=>a.localeCompare(b)).map(([id,qty])=>{
  const {name,bounds}=db.get(id),color=colors[material(id)];
  const have=Math.min(qty,Math.max(0,Math.floor(+onHand[id]||0)));
  if(have<qty){
   if(!jobs.has(color))jobs.set(color,[]);
   jobs.get(color).push({file:id+'.stl',bounds,printQuantity:qty-have});
  }
  return {id,name,qty,have,color};
 });
 const plates=[],issues=[];
 for(const [color,list] of jobs){
  const run=F.pack(list,p);
  issues.push(...run.issues);
  for(const plate of run.plates)plates.push({...plate,color,number:plates.length+1});
 }
 const {printer,units,bed,margin,gap}=F.pack([],p);
 return {printer,units,bed,margin,gap,items,plates,issues,slots,pieceCount:slots.length,
         missing:items.reduce((v,item)=>v+item.qty-item.have,0)};
}
function pickList(job){
 return 'ID,Part,Filament,Required,From bin,To print\r\n'+job.items.map(v=>[v.id,v.name,v.color,v.qty,v.have,v.qty-v.have].join(',')).join('\r\n')+'\r\n';
}
function assembly(job){
 const lines=['DODONA    /    Modular parts  01','',job.pieceCount+' pieces   ·   '+job.missing+' to print',
 'Pick by the three-character engraving. Read the letters on the top of each post before covering it.',
 'Set the base ID upright as seen from above. All angles are counterclockwise from that original direction.',
 'One click on the twelve-sided connector is 30 degrees. Start at the bottom. Follow the central post unless marked tip.',
 'Tips are numbered counterclockwise across each fan, starting at its clockwise edge. Attach foliage before stacking the next tier.',
 'Align first and press gently. These are removable slip joints. Never force a part or lift the tree by its crown.',''];
 for(const [i,s] of job.slots.entries()){
  lines.push(String(i+1).padStart(2,'0')+'   '+s.id+'   '+db.get(s.id).name+'   '+s.angle+'°   '+s.label);
 }
 lines.push('','Print at 100% in millimetres. Slice for '+job.printer+' ('+Object.values(job.bed).join(' × ')+' mm).',
 'Run J01 + J02 first. The nominal radial allowance is 0.26 mm. Clear the socket before testing.',
 'Preview supports on overhangs, particularly boughs and leaf tips. Check skirts, supports and machine exclusions.',
 'Keep the supplied arrangement. Each file is a separate plate. The plate color is in its filename.',
 'Dry-fit before final assembly. Test stability on a level surface. Small parts. Prototype, no physical fit testing yet.');
 return lines.join('\r\n');
}
function map(job){
 if(!job.plates.length)return '';
 const w=670,k=595/Math.max(job.bed.x,job.bed.y),row=job.bed.y*k+100;
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+row*job.plates.length+'" font-family="sans-serif"><rect width="100%" height="100%" fill="#fff"/>';
 for(const {number,items,color} of job.plates){
  svg+='<g transform="translate(34 '+((number-1)*row+58)+')"><text y="-20" font-size="20">Plate '+number+' · '+color+' · '+job.bed.x+' × '+job.bed.y+' mm</text><rect width="'+job.bed.x*k+'" height="'+job.bed.y*k+'" fill="#ecefef"/>';
  for(const a of items){
   const x=a.x*k,y=(job.bed.y-a.y-a.depth)*k;
   svg+='<rect x="'+x+'" y="'+y+'" width="'+a.width*k+'" height="'+a.depth*k+'" rx="4" fill="'+color+'" fill-opacity=".3" stroke="#485454"/><text x="'+(x+3)+'" y="'+(y+14)+'" font-size="'+Math.min(12,a.width*k/2.6)+'">'+a.file.slice(0,3)+'</text>';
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
 const steps=job.slots.map((s,i)=>'<div>'+image(s.id)+'<span><b>'+(i+1)+'. '+s.id+' &nbsp; '+s.angle+'°</b> '+esc(db.get(s.id).name)+'<small>'+esc(s.label)+'</small></span></div>').join('');
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<title>Dodona · Assembly</title><style>body{max-width:940px;margin:auto;padding:20px;color:#163d32;font:15px/1.5 system-ui}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(255px,100%),1fr));gap:8px}div{break-inside:avoid;display:flex;align-items:center;gap:9px;padding:5px;border-bottom:1px solid #cad9cf;overflow-wrap:anywhere}small{display:block;color:#44574f}i{flex:none;width:64px;height:55px;background-size:500% 500%;print-color-adjust:exact;-webkit-print-color-adjust:exact}h2{break-after:avoid}'+rules.join('')+'</style>'+
  '<h1>Dodona · Pick list</h1><p>'+job.pieceCount+' pieces · '+job.missing+' to print. Match the engraved IDs. Use the color codes for filament.</p><section>'+stock+'</section>'+
  '<h2>Assembly order</h2><p>Keep the base ID upright as seen from above. Turn each piece counterclockwise from that direction in 30° steps. Use the center post except for numbered tips. Count tips counterclockwise across each fan from its clockwise edge.</p><section>'+steps+'</section></html>';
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
  return {points,indices:shape.indices};
 }));
 const points=new Float32Array(pieces.reduce((s,p)=>s+p.points.length,0));
 const indices=new Uint32Array(pieces.reduce((s,p)=>s+p.indices.length,0));
 let v=0,f=0;
 for(const part of pieces){
  points.set(part.points,v);
  for(const i of part.indices)indices[f++]=v/3+i;
  v+=part.points.length;
 }
 return {points,indices};
}
async function exportKit(job,format='stl'){
 await inventory();
 if(format==='guide')return Mesh.zip(await guideFiles(job));
 if(job.issues.length)throw Error(job.issues[0]);
 if(!job.plates.length)throw Error('Everything is in your bins.');
 const files=[...await guideFiles(job),{name:'Layout.svg',data:map(job)},{name:'Placements.csv',data:F.placements(job)}];
 for(const plate of job.plates){
  const name='Plate-'+String(plate.number).padStart(2,'0')+'-'+plate.color.substring(1);
  const {points,indices}=await plateMesh(plate);
  const data=format==='3mf'?await S.threeMF({points,groups:[indices,[],[]],meta:{file:name,plate:true}},[plate.color]):new Uint8Array(S.stl({points,indices}));
  files.push({name:name+'.'+format,data});
 }
 return Mesh.zip(files);
}
async function fit(){
 const items=['J01','J02'].map((id,i)=>({file:id+'.stl',x:5+i*21,y:5,rotation:0}));
 return S.stl(await plateMesh({items}));
}
return {families,inventory,find:id=>db.get(id),mesh,material,recipe,build,plan,pickList,assembly,map,plateMesh,exportKit,fit};
});
