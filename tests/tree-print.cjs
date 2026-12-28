'use strict';
const assert=require('node:assert/strict');
const {inflateRawSync}=require('node:zlib');
const M=require('../dist/model'),T=require('../dist/tree-print');

// Audit the triangle soup independently of the implicit surface builder.
function audit({points,indices}){
 const edges=new Map(),count=points.length/3,parents=new Int32Array(count).fill(-1);
 function find(i){while(parents[i]!=i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
 let volume=0,bad=0,flat=0;
 for(let i=0;i<indices.length;i+=3){
  for(let k=0;k<3;k++){
   const a=indices[i+k],b=indices[i+((k+1)%3)],id=Math.min(a,b)*count+Math.max(a,b);
   if(parents[a]<0)parents[a]=a;if(parents[b]<0)parents[b]=b;
   parents[find(a)]=find(b);
   if(edges.has(id)){if(edges.get(id)!==b)bad++;edges.delete(id)}else edges.set(id,a);
  }
  const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3,x=points[a],y=points[a+1],z=points[a+2],u=points[b]-x,v=points[b+1]-y,w=points[b+2]-z,l=points[c]-x,j=points[c+1]-y,h=points[c+2]-z;
  const dx=v*h-w*j,dy=w*l-u*h,dz=u*j-v*l;
  if(Math.max(z,z+w,z+h)<.0001)flat+=Math.abs(dz)*.5;
  volume+=(x*dx+y*dy+z*dz)/6;
  if(!(dx*dx+dy*dy+dz*dz>0))bad++;
 }
 let components=0;for(let i=0;i<count;i++)if(parents[i]===i)components++;
 assert.equal(bad,0,'triangle degeneracy or inconsistent winding');
 assert.equal(edges.size,0,'open edges');
 assert(volume>0,'volume must be positive');
 return {components,volume,flat};
}
function unzip(bytes){
 const data=Buffer.from(bytes),entries=new Map();
 for(let at=0;data.readUInt32LE(at)===0x04034b50;){
  const name=data.toString('utf8',at+30,at+30+data.readUInt16LE(at+26));
  const start=at+30+data.readUInt16LE(at+26)+data.readUInt16LE(at+28);
  const end=start+data.readUInt32LE(at+18),chunk=data.subarray(start,end);
  const raw=data.readUInt16LE(at+8)===8?inflateRawSync(chunk):chunk;
  assert.equal(raw.length,data.readUInt32LE(at+22));
  entries.set(name,raw);at=end;
 }
 return entries;
}
function testTree(d){
 const g=T.build(d),{meta,groups,points}=g;
 const {components,flat,volume}=audit(g);
 assert(flat>100,'needs flat bed contact');
 assert.equal(components,meta.separate?meta.copies+2:1,d.tree);
 const p=d.print;
 assert(meta.bounds.every((span,i)=>span<=[p.bedX-12,p.bedY-12,p.bedZ-6][i]+.001));
 const parts=groups.map(indices=>indices.length?audit({points,indices}):null);
 assert.equal(parts[2].components,1);
 assert.equal(!!parts[1],p.foliage!==false);
 assert(Math.abs(volume-parts.reduce((n,a)=>n+(a?.volume||0),0))<.01,'no material volume lost or duplicated');
 if(meta.separate){
  assert.equal(parts[0].components,1);
  assert.equal(parts[1]?.components||0,meta.copies);
 }
 return g;
}
// Cast a horizontal ray through the actual triangles of a key or socket.
function rayX({points:p,indices:g},[x,y],z){
 let distance=Infinity;
 for(let i=0;i<g.length;i+=3){
  const a=g[i]*3,b=g[i+1]*3,c=g[i+2]*3;
  const u=p[b+1]-p[a+1],v=p[b+2]-p[a+2],s=p[c+1]-p[a+1],t=p[c+2]-p[a+2];
  const det=u*t-v*s;
  if(!det)continue;
  const f=((y-p[a+1])*t-(z-p[a+2])*s)/det,h=((z-p[a+2])*u-(y-p[a+1])*v)/det;
  if(f<0||h<0||f+h>1)continue;
  const dx=p[a]+f*(p[b]-p[a])+h*(p[c]-p[a])-x;
  if(dx>0)distance=Math.min(distance,dx);
 }
 return distance;
}
async function testModules(){
 const {plan,entries}=require('../dist/diary').story(require('../dist/examples').find(t=>t.id==='lasttrain').text);
 const tree=M.plant(plan);
 M.grow(tree,entries,{node:null,port:0});
 Object.assign(tree.print,{shape:'full',modules:true,clearance:.3});
 const kit=T.build(M.validate(tree));
 assert.equal(kit.meta.count,entries.length);
 assert.equal(kit.units.length,kit.meta.count+2);
 assert.equal(kit.units[4].meta.ids.length,2,'turning point stays with its moment');
 for(const [i,part] of kit.units.entries()){
  const {components,flat}=audit(part);
  assert.equal(components,1,part.meta.file);
  assert(flat>80);
  const volumes=part.groups.filter(g=>g.length).map(indices=>audit({...part,indices}).volume);
  assert(Math.abs(volumes.reduce((a,b)=>a+b,0)-part.meta.volume)<.01);
  if(i){
   const prev=kit.units[i-1];
   assert.deepEqual(prev.meta.upper,part.meta.lower);
   const male=rayX(prev,prev.meta.upper,prev.meta.step+4.34),female=rayX(part,part.meta.lower,4.34);
   assert(Math.abs(male-3.4)<.04&&Math.abs(female-male-.3)<.04,'matching D key');
  }
 }
 const test=unzip(T.fitPair(kit));
 assert(test.has('post.stl')&&test.has('socket.stl'));
 const single=T.exportFile(kit,{format:'stl',part:4});
 assert.equal(new DataView(single).getUint32(80,true),kit.units[4].indices.length/3);
 const changed=M.validate(tree);
 changed.nodes.find(n=>n.beat===3&&n.type!=='branch').note='A new turning point';
 const replacement=T.build(changed);
 assert.deepEqual(kit.units[3].points,replacement.units[3].points,'adjacent geometry stays the same');
 assert.deepEqual(kit.units[4].meta.upper,replacement.units[4].meta.upper);
 assert.deepEqual(kit.units[4].meta.lower,replacement.units[4].meta.lower);
 assert.deepEqual(kit.units[4].points,replacement.units[4].points,'wording does not alter geometry');
 changed.nodes.find(n=>n.beat===3&&n.type!=='branch').intensity=1;
 const regrown=T.build(changed);
 assert.notDeepEqual(kit.units[4].points,regrown.units[4].points,'reviewed intensity changes local geometry');
 assert.deepEqual(kit.units[3].points,regrown.units[3].points,'other modules remain interchangeable');
 console.log('PASS removable chapters, keyed geometry, replacement and calibration kit');
}
// Compare the occupied pixels of exported geometry, not random seeds or
// vertex counts. Normalize all trees to the same height and center them.
function silhouette(mesh,axis){
 const {points:p,indices:ix,meta:{bounds:b}}=mesh,N=96,mask=new Uint8Array(N*N);
 const screen=i=>[(p[i*3+axis]-b[axis]/2)/b[2]*(N/2)+N/2,p[i*3+2]/b[2]*(N-2)+1];
 for(let i=0;i<ix.length;i+=3){
  const a=screen(ix[i]),b=screen(ix[i+1]),c=screen(ix[i+2]);
  const cross=(p,q,x,y)=>(q[0]-p[0])*(y-p[1])-(q[1]-p[1])*(x-p[0]);
  if(Math.abs(cross(a,b,...c))<1e-8)continue;
  const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(N-1,Math.ceil(Math.max(a[0],b[0],c[0])));
  const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(N-1,Math.ceil(Math.max(a[1],b[1],c[1])));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const u=cross(a,b,x+.5,y+.5),v=cross(b,c,x+.5,y+.5),w=cross(c,a,x+.5,y+.5);
   if((u>=0&&v>=0&&w>=0)||(u<=0&&v<=0&&w<=0))mask[y*N+x]=1;
  }
 }
 return mask;
}
function testIdentity(){
 // Exercise the existing story-to-design flow with controlled event metadata.
 // These are test cases only; the site always uses the person's own story.
 const designs=[0,1,2].map(scenario=>{
  const d=M.plant({tree:'oak',stage:'adult'});
  const entries=Array.from({length:8},(_,i)=>({
   label:'Moment '+i,text:'Moment '+i,type:scenario===1&&i===3?'pause':'growth',
   thread:String(scenario===2?i%2:scenario===1?Math.floor(i/2):0),
   role:scenario===1&&[1,4,6].includes(i)?'turn':i===7?'resolution':'setup',
   intensity:[1,2,2,3,3,3,2,2][i],bloom:'none'
  }));
  let seed=1;M.grow(d,entries,{node:null,port:0},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
  Object.assign(d.print,{shape:'bonsai',separate:false,modules:false});
  return M.validate(d);
 }),profiles=designs.map(T.identity);
 assert.deepEqual(profiles.map(p=>p.events.length),[8,8,8]);
 assert.deepEqual(profiles.map(p=>p.leaders.length),[0,0,2]);
 assert.deepEqual(profiles.map(p=>p.turns.length),[0,3,0]);
 assert(designs.every(d=>d.tree==='oak'&&d.stage==='adult'));
 const models=designs.map(testTree),masks=models.map(m=>[silhouette(m,0),silhouette(m,1)]);
 for(let a=0;a<3;a++)for(let b=a+1;b<3;b++){
  const differences=masks[a].map((mask,view)=>{
   let union=0,difference=0;
   mask.forEach((pixel,i)=>{union+=pixel||masks[b][view][i];difference+=pixel!==masks[b][view][i];});
   return difference/union;
  });
  assert(Math.min(...differences)>.15,'stories must differ in front and side silhouettes: '+differences);
 }
 const renamed=structuredClone(designs[0]);
 renamed.nodes.forEach((n,i)=>{n.id='renamed-'+i;n.note='Same reviewed moment, different wording.';n.label='Reworded';});
 assert.deepEqual(T.build(renamed).points,models[0].points,'wording and arbitrary IDs do not randomize the silhouette');
 for(const d of designs){d.print.foliage=false;testTree(d);}
 const changed=structuredClone(designs[2]);changed.nodes.forEach(n=>n.strand=0);
 assert.equal(T.identity(changed).leaders.length,0,'removing parallel threads removes the fork');
 assert.notDeepEqual(T.build(changed).points,T.build(designs[2]).points);
 console.log('PASS story geometry: distinct front/side silhouettes, stable wording, thread-driven forks and bare geometry');
}
function testMorphology(){
 const d=M.sample();d.tree='oak';d.stage='adult';
 Object.assign(d.print,{shape:'bonsai',separate:false,modules:false});
 assert(T.identity(d).endings.every(e=>e.n.type==='pause'),'voice leaves are not dead chapters');
 const saved=M.validate({...d,morphology:{version:-1,leaf:'needle'}});
 assert.deepEqual(saved.morphology,M.morphology(saved),'imports recompute stale profiles');
 assert.equal(saved.morphology.leaf,'lobed');
 const chronological=structuredClone(d);chronological.nodes.forEach((n,i)=>n.beat=i);
 const reordered=structuredClone(chronological);reordered.nodes.reverse();
 assert.deepEqual(M.morphology(reordered),M.morphology(chronological),'saved array order cannot reorder growth history');
 const louder=structuredClone(d);louder.nodes.forEach(n=>n.intensity=3);
 assert(M.morphology(louder).density>M.morphology(d).density);
 assert(M.morphology(louder).leafWidth>M.morphology(d).leafWidth);
 // Hold the story, species and placement fixed. Replacing only its source
 // outline must change the exported leaf surface, including the removable pad.
 const outline=M.LEAVES.lobed;
 for(const separate of [false,true]){
  d.print.separate=separate;
  const a=testTree(d);
  let b;
  try{M.LEAVES.lobed=M.LEAVES.fan;b=testTree(d);}finally{M.LEAVES.lobed=outline;}
  const va=audit({...a,indices:a.groups[1]}).volume,vb=audit({...b,indices:b.groups[1]}).volume;
  assert(Math.abs(va-vb)/va>.06,'actual leaf outlines must reach the exported solids');
 }
 // Hold the scaffold fixed to check physical bark relief, not a material name.
 d.print.separate=false;d.print.foliage=false;
 const profile=M.morphology,volumes=[];
 try{
  for(const bark of ['furrow','plate','band']){
   M.morphology=d=>({...profile(d),bark});
   volumes.push(testTree(d).meta.volume);
  }
 }finally{M.morphology=profile;}
 assert.equal(new Set(volumes.map(v=>Math.round(v))).size,3,'bark families produce different physical surfaces');
 console.log('PASS exported leaf outlines, species pads, geometric bark and saved story profiles');
}
(async()=>{
 testIdentity();
 testMorphology();
 await testModules();
 const d=M.sample();
 Object.assign(d.print,{shape:'bonsai',separate:false,colors:['#674325','#216444','#2a445b']});
 assert.deepEqual(M.validate(d).print,d.print);
 const bonsai=testTree(d);
 assert(Math.max(...bonsai.meta.bounds)<=116.001);
 const stl=new DataView(T.stl(bonsai));
 assert.equal(stl.getUint32(80,true),bonsai.indices.length/3);
 assert.equal(stl.byteLength,84+50*bonsai.meta.triangles);
 const pkg=unzip(await T.threeMF(bonsai,d.print.colors));
 const xml=pkg.get('3D/3dmodel.model').toString(),config=pkg.get('Metadata/model_settings.config').toString();
 assert(pkg.has('_rels/.rels')&&pkg.has('[Content_Types].xml'));
 for(const [i,name] of T.labels(true).entries()){
  assert(xml.includes('name="'+name+'" displaycolor="'+d.print.colors[i].toUpperCase()+'"'));
  assert(xml.includes('<component objectid="'+(i+2)+'"/>'));
  assert(config.includes('key="extruder" value="'+(i+1)+'"'));
 }
 assert.equal(xml.split('<item objectid=').length,2);
 assert.equal((xml.match(/<triangle /g)||[]).length,bonsai.groups.reduce((sum,g)=>sum+g.length/3,0));
 d.print.shape='full';d.tree='mangrove';
 const full=testTree(d);
 assert(full.meta.grams>bonsai.meta.grams);
 d.print.shape='bonsai';d.print.separate=true;d.tree='spruce';
 const separate=testTree(d),files=unzip(T.parts(separate));
 assert(separate.meta.copies>=3);
 assert.equal(files.size,4);
 assert(files.get('Assembly.txt').toString().includes('Print '+separate.meta.copies+' identical copies'));
 for(const [name,file] of files){
  if(!name.endsWith('.stl'))continue;
  assert.equal(file.length,84+file.readUInt32LE(80)*50);
  let bottom=Infinity;
  for(let i=84;i<file.length;i+=50)bottom=Math.min(bottom,file.readFloatLE(i+20),file.readFloatLE(i+32),file.readFloatLE(i+44));
  assert.equal(bottom,0);
 }
 Object.assign(d.print,{shape:'full',separate:true,foliage:false,bedX:100,bedY:120,bedZ:135});
 assert.equal(unzip(T.parts(testTree(d))).size,3);
 if(process.argv.includes('--all')){
  for(const tree of Object.keys(M.TREES))for(const shape of ['full','bonsai'])for(const separate of [true,false]){
   const story=M.sample();story.tree=tree;
   Object.assign(story.print,{shape,separate});
   testTree(story);
  }
 }
 if(process.argv.includes('--all')||process.argv.includes('--modules')){
  // Long stacks use the coarsest grid. Exercise thin needles, pointed lobes,
  // drooping blades and fronds, plus all three bark families at that resolution.
  for(const tree of ['pine','maple','willow','palm']){
   const d=M.plant({tree,stage:'adult'});
   const entries=Array.from({length:17},(_,i)=>({label:'Moment '+i,text:'Moment '+i,type:'growth',thread:'life',intensity:1+i%3,role:i%4===0?'turn':'setup'}));
   let seed=1;M.grow(d,entries,{node:null,port:0},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
   Object.assign(d.print,{shape:'full',modules:true});
   const kit=T.build(M.validate(d));
   assert.equal(kit.meta.count,17);
   for(const part of kit.units)assert.equal(audit(part).components,1,tree+' '+part.meta.file);
   console.log('PASS coarse story modules: '+tree);
  }
 }
 console.log('PASS printable trees, flat roots, solid material boundaries, 3MF slots and assembly parts');
})().catch(e=>{console.error(e);process.exitCode=1;});
