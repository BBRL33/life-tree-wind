'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../dist/model.js'),G=require('../dist/mesh.js');
const d=M.sample();assert.deepEqual(M.validate(JSON.parse(JSON.stringify(d))),d);assert.equal(M.freePorts(d).length,1);for(const t of ['leaf','flower','fruit','pause'])assert(d.nodes.some(n=>n.type===t),'sample shows '+t);
const lay=M.layout(d);for(const item of lay.values()){assert(item.distance>0);if(item.node.parent){const p=lay.get(item.node.parent).outputs[item.node.port];assert(Math.hypot(p.point.x-item.origin.x,p.point.y-item.origin.y)<1e-9);}}
// Wood tapers from trunk to twigs, stays continuous across joints and never pinches the bore (flower and fruit stalks are solid).
for(const item of lay.values()){if(!M.ENDS[item.node.type]?.stalk)for(const r of item.radii.flat())assert(r>=d.print.bore/2+d.print.wall-1e-9);if(item.node.parent){const p=lay.get(item.node.parent),k=item.node.port,rs=p.radii[k];assert(Math.abs(rs[rs.length-1]-item.inlet)<1e-6,'joint radius');assert(item.inlet<=p.inlet+1e-9);}}
const root=lay.get(d.nodes[0].id);assert(root.inlet>1.8*(d.print.bore/2+d.print.wall));
// Growth turns toward the light without changing path length: no branch end points below horizontal, fruit hangs.
for(const item of lay.values())item.outputs.forEach(o=>{if(item.node.type==='fruit')assert(Math.abs(Math.abs(o.angle)-Math.PI)<.15,'fruit hangs');else if(item.node.type!=='pause')assert(Math.abs(o.angle)<1.2,`${item.node.type} end leans ${o.angle}`);});
const leaning=M.paths(M.newNode('growth'),1.4)[0],upright=M.paths(M.newNode('growth'),0)[0];assert(Math.abs(M.length(leaning)-M.length(upright))<1e-6);assert(M.direction(leaning).x>-Math.sin(1.4)+.1);
const base=M.newNode('growth',null,0,'root'),voice=M.newNode('leaf','root',0,'voice'),small={...M.empty(),nodes:[base,voice]},smallF=M.resonance(M.layout(small).get('voice'),small);small.nodes[0].size=1.5;assert(M.resonance(M.layout(small).get('voice'),small)<smallF);
assert.equal(M.bedFit(M.componentBounds(M.newNode('friendship'),d.print),{...d.print,bedX:100}),false);assert.equal(M.outputCount(M.newNode('friendship')),2);assert.equal(M.outputCount(M.newNode('pause')),0);
const bad=structuredClone(d);bad.nodes[0].parent=bad.nodes[2].id;assert.throws(()=>M.validate(bad));const badId=structuredClone(d);badId.nodes[0].id='x\"]';assert.throws(()=>M.validate(badId));
function verify(type,size=1,mirror=false,settings=d.print,item){const n={...M.newNode(type),size,mirror},mesh=G.mesh(G.field(item||n,settings),1.2),check=G.check(mesh);assert(check.closed,`${type} size=${size} mirror=${mirror}: ${JSON.stringify(check)}`);const stl=G.stl(mesh);assert.equal(stl.byteLength,84+check.triangles*50);for(const v of mesh.vertices)assert(v.every(Number.isFinite));console.log(`PASS ${type} size=${size} mirror=${mirror}: ${check.triangles} triangles`);return stl;}
for(const type of Object.keys(M.TYPES))verify(type);
verify('friendship',.65,true,{...d.print,bore:24,wall:4,clearance:.6});verify('conflict',1.5,true,{...d.print,bore:10,wall:2,clearance:.15});verify('leaf',.65,true,{...d.print,bore:24,wall:4});
verify('friendship',1,false,d.print,lay.get('n2'));const stand=G.mesh(G.baseField(d.print,root.inlet));assert(G.check(stand).closed);console.log('PASS root base');
const fit=verify('growth',.65),zip=G.zip([{name:'fit-a.stl',data:fit},{name:'fit-b.stl',data:fit},{name:'design.json',data:JSON.stringify(d)}]);if(process.env.TEST_OUTPUT_DIR){fs.mkdirSync(process.env.TEST_OUTPUT_DIR,{recursive:true});fs.writeFileSync(path.join(process.env.TEST_OUTPUT_DIR,'mesh-test.zip'),zip);}console.log('PASS graph validation, layout, pitch scaling and ZIP generation');
