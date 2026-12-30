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
function checkJob(job){
 assert.deepEqual(job.issues,[]);
 assert.equal(job.missing,job.plates.reduce((n,p)=>n+p.items.length,0));
 for(const plate of job.plates){
  for(const [i,item] of plate.items.entries()){
   const id=item.file.slice(0,3);
   assert.equal(plate.color,job.items.find(x=>x.id===id).color);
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
 assert.equal(entries.length,150);
 const designs=new Set();
 for(const prefix of 'LBTSVP')assert.equal(entries.filter(e=>e.id[0]===prefix).length,25);
 for(const entry of entries){
  const mesh=await P.mesh(entry.id),quality=audit(mesh);
  assert.equal(quality.components,1,entry.id);
  assert(quality.flat>36,entry.id+' bed contact');
  assert(Math.abs(quality.volume-entry.volume)<1,entry.id);
  assert(!designs.has(entry.name));designs.add(entry.name);
  if(!'VP'.includes(entry.id[0]))assert(Math.abs(rayX(mesh,[0,0],2)-4.81)<.02,entry.id+' socket');
  if(entry.id[0]!=='L')assert(Math.abs(rayX(mesh,[entry.lean||0,0],entry.height+2)-4.55)<.02,entry.id+' post');
  for(const [x,y,z] of entry.ports)assert(Math.abs(rayX(mesh,[x,y],z+2)-4.55)<.02,entry.id+' tip');
 }
 for(const ex of examples){
  const d=story(ex);
  for(const shape of ['bonsai','full']){
   d.print.shape=shape;
   const parts=P.recipe(d);
   assert.equal(parts[0].id[0],shape==='bonsai'?'V':'P');
   assert.equal(parts[1].id[0],'S');
   assert.equal(parts.filter(s=>s.id[0]==='L').length,1+parts.reduce((n,s)=>n+P.find(s.id).ports.length,0));
   for(const [printer,[bedX,bedY,bedZ]] of Object.entries(F.printers)){
    const job=P.plan(parts,{...d.print,printer,bedX,bedY,bedZ});
    checkJob(job);assert.equal(job.printer,printer);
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
 const desktop=P.plan(initial,{...d.print,bedX:180,bedY:180});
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
 console.log('PASS 150 engraved parts, joint dimensions, '+examples.length+' stories × both sizes × '+Object.keys(F.printers).length+' printers, stock deductions and STL / 3MF plates');
})().catch(e=>{console.error(e);process.exitCode=1;});
