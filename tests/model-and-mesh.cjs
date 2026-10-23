'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../dist/model.js'),G=require('../dist/mesh.js');
const d=M.sample();assert.deepEqual(M.validate(JSON.parse(JSON.stringify(d))),d);assert.equal(M.freePorts(d).length,1);
const lay=M.layout(d);for(const item of lay.values()){assert(item.distance>0);if(item.node.parent){const p=lay.get(item.node.parent).outputs[item.node.port];assert(Math.hypot(p.point.x-item.origin.x,p.point.y-item.origin.y)<1e-9);}}
const base=M.newNode('growth',null,0,'root'),voice=M.newNode('leaf','root',0,'voice'),small={...M.empty(),nodes:[base,voice]},smallF=M.resonance(M.layout(small).get('voice'),small);small.nodes[0].size=1.5;assert(M.resonance(M.layout(small).get('voice'),small)<smallF);
assert.equal(M.bedFit(M.componentBounds(M.newNode('friendship'),d.print),{...d.print,bedX:100}),false);assert.equal(M.outputCount(M.newNode('friendship')),2);assert.equal(M.outputCount(M.newNode('pause')),0);
const bad=structuredClone(d);bad.nodes[0].parent=bad.nodes[2].id;assert.throws(()=>M.validate(bad));const badId=structuredClone(d);badId.nodes[0].id='x\"]';assert.throws(()=>M.validate(badId));
function verify(type,size=1,mirror=false,settings=d.print){const n={...M.newNode(type),size,mirror},mesh=G.mesh(G.field(n,settings),1.2),check=G.check(mesh);assert(check.closed,`${type} size=${size} mirror=${mirror}: ${JSON.stringify(check)}`);const stl=G.stl(mesh);assert.equal(stl.byteLength,84+check.triangles*50);for(const v of mesh.vertices)assert(v.every(Number.isFinite));console.log(`PASS ${type} size=${size} mirror=${mirror}: ${check.triangles} triangles`);return stl;}
for(const type of Object.keys(M.TYPES))verify(type);
verify('friendship',.65,true,{...d.print,bore:24,wall:4,clearance:.6});verify('conflict',1.5,true,{...d.print,bore:10,wall:2,clearance:.15});verify('leaf',.65,true,{...d.print,bore:24,wall:4});
const stand=G.mesh(G.baseField(d.print));assert(G.check(stand).closed);console.log('PASS root base');
const fit=verify('growth',.65),zip=G.zip([{name:'fit-a.stl',data:fit},{name:'fit-b.stl',data:fit},{name:'design.json',data:JSON.stringify(d)}]);if(process.env.TEST_OUTPUT_DIR){fs.mkdirSync(process.env.TEST_OUTPUT_DIR,{recursive:true});fs.writeFileSync(path.join(process.env.TEST_OUTPUT_DIR,'mesh-test.zip'),zip);}console.log('PASS graph validation, layout, pitch scaling and ZIP generation');
