'use strict';
const assert=require('node:assert/strict'),M=require('../dist/model.js'),F=require('../dist/fabrication.js');
const p=F.plan(M.sample());assert.equal(p.status,'ready',p.issues.join('\n'));assert(p.pieceCount>M.sample().nodes.length*2,'includes duplicated clips and sprays');assert(p.plates.length>1);assert.equal(p.placedCount,p.pieceCount);
const verify=p=>{const seen=new Set();for(const plate of p.plates)for(const [i,a]of plate.items.entries()){assert(!seen.has(a.id),'piece placed once');seen.add(a.id);assert(a.x>=p.margin&&a.y>=p.margin&&a.x+a.width<=p.bed.x-p.margin+.001&&a.y+a.depth<=p.bed.y-p.margin+.001);assert(a.height<=p.bed.z);for(const b of plate.items.slice(i+1))assert(a.x+a.width+p.gap<=b.x+.001||b.x+b.width+p.gap<=a.x+.001||a.y+a.depth+p.gap<=b.y+.001||b.y+b.depth+p.gap<=a.y+.001,'plate rectangles are separated');}};verify(p);
assert.deepEqual(F.plan(M.sample()),p,'packing is deterministic');assert(F.svg(p).includes('Plate 1'));
const r=F.pack([{file:'rotate.stl',bounds:[70,100,9],printQuantity:3}],{bedX:120,bedY:90,bedZ:30});assert.equal(r.status,'ready');assert(r.plates.every(x=>x.items[0].rotation===90));assert.equal(r.pieceCount,3);verify(r);
const blocked=F.pack([{file:'too-tall.stl',bounds:[20,20,200]},{file:'too-wide.stl',bounds:[300,20,4]}],{bedX:100,bedY:100,bedZ:100});assert.equal(blocked.status,'blocked');assert.equal(blocked.pieceCount,2);assert.equal(blocked.placedCount,0);assert.equal(blocked.issues.length,2);
const invalid=F.pack([{file:'invalid.stl',bounds:[NaN,2,3]}]);assert.equal(invalid.status,'blocked');
console.log('PASS quantity-aware print packing, rotation, clearance and oversize rejection');
// Removable woods docks keep each tree's existing base, with separate air circuits.
{const G=require('../dist/mesh.js');for(const k of [1,.5,.4]){const f=G.groveDockField(k),m=G.mesh(f,.8);assert(G.check(m).closed,'dock is a closed solid');assert(f.sdf(0,0,1)<0,'tray floor');assert(f.sdf(0,0,5)>0,'root base recess is open');assert.equal(f.dock.tileMm,110,'all scales keep the bridge clear of the rim');const a=f.bounds.width/2-7,b=f.bounds.width/2-20;assert(f.sdf(a,b,1)>0,'M3 through holes');assert(m.bounds[0]<120);}assert(G.check(G.mesh(G.groveBridgeField(),.5)).closed);}
console.log('PASS printable woods docking tiles and removable bolt bridges');

{const p=F.pack([{file:'diagonal.stl',bounds:[240,30,15]}],{bedX:220,bedY:220,bedZ:100});assert.equal(p.status,'ready');assert(![0,90].includes(p.plates[0].items[0].rotation));verify(p);}

{const G=require('../dist/mesh.js'),f=G.groveDockField();assert(f.sdf(48+2.5,35,1)>0,'nut pocket is open from below');assert(f.sdf(48+2.5,35,3.3)<0,'nut pocket has a retaining roof');assert(G.check(G.mesh(G.groveBridgeField(),.8)).closed);}
// A short build volume changes a tall upright stem into accessible shells, and the assembly names agree.
{const d=M.sample();d.print.bedZ=100;const root=d.nodes.find(n=>!n.parent),g=M.girth(d,root),G=require('../dist/mesh.js');assert.equal(M.printPlan(root,g,d.print),'split');assert.equal(G.printPieces(root,d.print,g).length,2);const names=F.plan(d).parts.map(p=>p.file);for(const file of M.assembly(d).find(s=>s.id===root.id).files)assert(names.includes(file+'.stl'));assert(F.plan(d).plates.every(p=>p.items.every(i=>i.height<=100)));}
console.log('PASS bed-height shell partition and assembly-plan agreement');
