'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const M=require('../dist/model'),P=require('../dist/part-bank'),F=require('../dist/fabrication');
const {audit,rayX,unzip}=require('./print-audit.cjs');
const examples=require('../dist/examples');
const colors=['#AA5511','#508455','#30616B'];
function story(ex,shape='full'){
 const d=M.plant(ex.plan);
 M.grow(d,ex.entries,{node:null,port:0});
 Object.assign(d.print,{shape,bank:true,colors});
 return d;
}
// Undo the local yaw and pitch before probing a keyed post.
function checkPost({points,indices},[x,y,z,yaw=0,pitch=0],id){
 const a=yaw*Math.PI/180,b=pitch*Math.PI/180;
 const p=new Float32Array(points.length);
 for(let i=0;i<p.length;i+=3){
  const u=points[i]-x,v=points[i+1]-y,w=points[i+2]-z;
  const dx=u*Math.cos(a)+v*Math.sin(a);
  p[i]=dx*Math.cos(b)-w*Math.sin(b);
  p[i+1]=v*Math.cos(a)-u*Math.sin(a);
  p[i+2]=dx*Math.sin(b)+w*Math.cos(b);
 }
 assert(Math.abs(rayX({points:p,indices},[0,0],2)-4.55)<.02,id+' post');
}
function checkJob(job){
 assert.deepEqual(job.issues,[]);
 assert.equal(job.missing,job.plates.reduce((n,p)=>n+p.items.length,0));
 for(const plate of job.plates){
  for(const [i,item] of plate.items.entries()){
   const id=item.file.slice(0,3);
   assert.equal(item.color,job.items.find(x=>x.id===id).color);
   assert.equal(plate.channels[item.channel],item.color);
   assert(plate.colors.includes(item.color));
   if(!job.together)assert.equal(plate.color,item.color);
   assert(item.x>=5&&item.y>=5);
   assert(item.x+item.width<=job.bed.x-4.999&&item.y+item.depth<=job.bed.y-4.999&&item.height<=job.bed.z);
   for(const other of plate.items.slice(0,i)){
    assert(other.x+other.width+3.999<=item.x||item.x+item.width+3.999<=other.x||
      other.y+other.depth+3.999<=item.y||item.y+item.depth+3.999<=other.y,'overlapping stock');
   }
  }
 }
}
(async()=>{
 const entries=await P.inventory();
 assert.equal(entries.length,225);
 const designs=new Set();
 for(const prefix of 'LBTSVPRCG')assert.equal(entries.filter(e=>e.id[0]===prefix).length,25);
 for(const entry of entries){
  const mesh=await P.mesh(entry.id),quality=audit(mesh);
  assert.equal(quality.components,1,entry.id);
  assert(quality.flat>36,entry.id+' bed contact');
  assert(Math.abs(quality.volume-entry.volume)<1,entry.id);
  assert(!designs.has(entry.name));designs.add(entry.name);
  if(!'VP'.includes(entry.id[0]))assert(Math.abs(rayX(mesh,[0,0],2)-4.81)<.02,entry.id+' socket');
  if(P.material(entry.id)!==1)checkPost(mesh,entry.out||[entry.lean||0,0,entry.height],entry.id);
  for(const port of entry.ports)checkPost(mesh,port,entry.id);
 }
 for(const ex of examples){
  const d=story(ex);
  for(const shape of ['bonsai','full']){
   d.print.shape=shape;
   const parts=P.recipe(d);
   assert.equal(parts[0].id[0],shape==='bonsai'?'V':'P');
   assert.equal(parts[1].id[0],'S');
   assert.equal(parts.filter(s=>s.material===1).length,1+parts.reduce((n,s)=>n+P.find(s.id).ports.length,0));
   assert(parts.some(s=>s.id[0]==='R'));
   assert(parts.some(s=>s.axes[8]<.98),'angled parts');
   assert(parts.every(s=>s.axes[8]>0&&s.angle%30===0));
   for(const [printer,[bedX,bedY,bedZ]] of Object.entries(F.printers)){
    const job=P.plan(parts,{...d.print,printer,bedX,bedY,bedZ});
    checkJob(job);assert.equal(job.printer,printer);
    const separate=P.plan(parts,{...d.print,printer,bedX,bedY,bedZ,together:false});
    checkJob(separate);
    assert.deepEqual(job.items,separate.items);
   }
  }
 }
 const d=story(examples.find(e=>e.id==='lasttrain')),initial=P.recipe(d);
 const model=await P.build(d);
 assert.deepEqual(model.slots,initial);
 assert.deepEqual(P.recipe(M.validate(d)),initial,'same IDs after saving');
 const overrides={fbase:'P02',froot:'S22',ft0:'T09',fa0:'B25',fl0_0:'L13',fcrown:'L01',bbase:'V18',ba0:'B01',malformed:'X03'};
 d.print.picks=overrides;
 const changed=M.validate(d);
 assert(!('malformed' in changed.print.picks));
 for(const shape of ['bonsai','full']){
  changed.print.shape=shape;
  for(const s of P.recipe(changed))if(overrides[s.slot])assert.equal(s.id,overrides[s.slot]);
 }
 const slots=P.recipe(changed);
 const small={...d.print,bedX:100,bedY:100,bedZ:100};
 const blocked=P.plan(slots,small);
 assert(blocked.issues.length>0);
 await assert.rejects(P.exportKit(blocked),/does not fit/);
 const desktop=P.plan(initial,{...d.print,together:false,bedX:180,bedY:180});
 const saved=M.validate({...d,print:{...d.print,together:false,picks:{fg:'G05',bt0:'G02',ba0:'R06',bcrown:'C01'}}});
 assert.equal(saved.print.together,false);
 assert.deepEqual(saved.print.picks,{bt0:'G02',ba0:'R06',bcrown:'C01'});
 assert.deepEqual(P.recipe(saved),initial);
 const mixed=P.plan(initial,{...d.print,together:true,bedX:350,bedY:350});
 checkJob(mixed);
 assert.equal(mixed.plates.length,1,'Last Train full kit fits the K2 Plus');
 assert.deepEqual(mixed.plates[0].colors,colors);
 const bonsai=P.recipe({...d,print:{...d.print,shape:'bonsai',picks:{}}});
 const shared=P.plan(bonsai,{...d.print,together:true,bedX:220,bedY:220});
 assert.equal(shared.plates.length,1,'Last Train bonsai fits the desktop bed');
 assert.equal(P.plan(bonsai,{...d.print,together:false}).plates.length,3);
 const split=P.plan(initial,{...d.print,together:true,bedX:180,bedY:180});
 assert(split.plates.length>1&&split.plates.every(v=>v.channels.join()===colors.join()));
 const noLeaves=P.recipe({...d,print:{...d.print,foliage:false,picks:{}}});
 assert.deepEqual(noLeaves,initial.filter(s=>s.material!==1));
 const equalColors=P.plan(initial,{...d.print,colors:['#ABCDEF','#abcdef','#223344']});
 assert.deepEqual(equalColors.filaments,['#ABCDEF','#223344']);
 checkJob(equalColors);
 await assert.rejects(P.exportKit(mixed,'stl'),/3MF/);
 const archive=unzip(await P.exportKit(mixed,'3mf'));
 assert(archive.get('Placements.csv').toString().includes('Filament slot'));
 for(const plate of mixed.plates){
  const raw=archive.get('Plate-'+String(plate.number).padStart(2,'0')+'-'+(plate.color?plate.color.slice(1):'mixed')+'.3mf');
  const file=unzip(raw);
  const xml=file.get('3D/3dmodel.model').toString(),mapping=file.get('Metadata/model_settings.config').toString();
  const actual=await P.plateMesh(plate);
  assert.equal(audit(actual).components,plate.items.length);
  assert.equal((xml.match(/<component objectid/g)||[]).length,plate.colors.length);
  for(const [i,c] of plate.channels.entries()){
   const indices=plate.items.filter(a=>a.color===c);
   assert.equal(xml.includes('pindex="'+i+'"'),!!indices.length);
   assert.equal(mapping.includes('key="extruder" value="'+(i+1)+'"'),!!indices.length);
   assert(xml.includes('displaycolor="'+c+'"'));
   assert.equal(actual.groups[i].length,(await Promise.all(indices.map(async a=>(await P.mesh(a.file.slice(0,3))).indices.length))).reduce((s,n)=>s+n,0));
  }
 }
 checkJob(desktop);
 assert(desktop.plates.length>3);
 const all=P.plan(initial,{...d.print,colors:['#AAbb00','#aabb00','#AABB00']});
 assert.equal(new Set(all.plates.map(p=>p.color)).size,1);
 const own=Object.fromEntries(desktop.items.map(v=>[v.id,v.qty]));
 const ready=P.plan(initial,d.print,own);
 assert.equal(ready.plates.length,0);assert.equal(ready.missing,0);
 assert(unzip(await P.exportKit(ready,'guide')).has('Assembly.txt'));
 own[initial[0].id]--;
 assert.equal(P.plan(initial,d.print,own).missing,1);
 const fit=Buffer.from(await P.fit());
 assert.equal(fit.length,84+50*fit.readUInt32LE(80));
 for(const fmt of ['stl','3mf']){
  const archive=await P.exportKit(desktop,fmt),files=unzip(archive);
  assert.equal(files.size,desktop.plates.length+5);
  assert(files.get('Workbench.html').toString().includes('data:image/webp;base64,'));
  assert(files.get('Assembly.txt').toString().includes(initial[1].id));
  for(const plate of desktop.plates){
   const name='Plate-'+String(plate.number).padStart(2,'0')+'-'+plate.color.slice(1)+'.'+fmt;
   const data=files.get(name);
   if(fmt==='stl'){
    const actual=await P.plateMesh(plate);
    assert.equal(audit(actual).components,plate.items.length);
    assert.equal(data.length,84+50*actual.indices.length/3);
   }else{
    const xml=unzip(data).get('3D/3dmodel.model').toString();
    assert(xml.includes('displaycolor="'+plate.color+'"'));
   }
  }
 }
 console.log('PASS 225 engraved parts, joint dimensions, '+examples.length+' stories × both sizes × '+Object.keys(F.printers).length+' printers, stock deductions and STL / 3MF plates');
})().catch(e=>{console.error(e);process.exitCode=1;});
