'use strict';
const assert=require('node:assert/strict'),EX=require('../dist/examples.js'),N=require('../dist/narrative.js'),M=require('../dist/model.js');
assert.equal(EX.length,8);
const ideas=new Set(),identities=new Set();
for(const ex of EX){const a=ex.plan.analysis,c=ex.plan.music.composition;
 assert.equal(a?.method,'edited',ex.id+': curated interpretation has honest provenance');
 for(const field of N.FIELDS)assert(typeof a[field]==='string'&&a[field].trim().length>8,ex.id+': missing '+field);
 assert(a.motifs.length>=2&&a.motifs.every(m=>m.image&&m.meaning));assert(a.evidence.length>=6);
 for(const e of a.evidence)assert(ex.text.includes(e.quote),ex.id+': evidence must be an exact source excerpt');
 assert.deepEqual(N.normalize(a,ex.text),a,ex.id+': interpretation survives validation without losing evidence');
 assert.deepEqual(N.composition(c),c,ex.id+': valid musical development plan');
 assert.equal(a.arc.length,ex.entries.length);assert(ex.entries.some(e=>e.role==='turn'),ex.id+': a causal turning point is identified');assert.equal(ex.entries.at(-1).role,'resolution');
 assert(new Set(ex.entries.map(e=>e.tension)).size>=4,ex.id+': tension has a shaped arc');
 ex.entries.forEach((entry,i)=>{assert(N.ROLES.includes(entry.role));assert(entry.motivation?.length>(/[㐀-鿿]/.test(entry.motivation)?5:8));assert(entry.tension>=0&&entry.tension<=1);assert.equal(a.arc[i].role,entry.role);assert.equal(a.arc[i].tension,entry.tension);assert.equal(a.arc[i].label,entry.label);assert(a.arc[i].summary.length>8);});
 ideas.add(a.centralIdea);identities.add(c.identity);
 let seed=19;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),d=M.plant(ex.plan);M.grow(d,ex.entries,{node:null,port:0},random);
 const restored=M.validate(JSON.parse(JSON.stringify(d)));assert.deepEqual(restored.analysis,a,ex.id+': the whole story survives design save/reload');assert.deepEqual(restored.music.composition,c);
 for(const entry of ex.entries){const n=restored.nodes.find(n=>n.note===entry.text);assert(n,ex.id+': moment survives growth');assert.equal(n.role,entry.role);assert.equal(n.tension,entry.tension);assert.equal(n.motivation,entry.motivation);}
}
assert.equal(ideas.size,EX.length,'each example has its own central idea');assert.equal(identities.size,EX.length,'each musical plan follows a different idea');
// These distinctions are easily lost in emotion-by-emotion classification.
assert.equal(EX.find(e=>e.id==='clocks').plan.music.composition.ending,'open','the dream keeps its ambiguity');
assert.equal(EX.find(e=>e.id==='summit').entries.find(e=>e.label==='We turned back').role,'turn','retreat is an active choice, not merely failure');
assert(EX.find(e=>e.id==='lighthouse').entries.at(-1).tension>.3,'keeping the light does not erase grief');
console.log('PASS eight curated examples: distinct ideas, exact evidence, causal arcs, composition plans and save/reload');
