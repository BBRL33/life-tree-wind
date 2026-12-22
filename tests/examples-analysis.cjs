'use strict';
const assert=require('node:assert/strict'),EX=require('../dist/examples.js'),N=require('../dist/narrative.js'),M=require('../dist/model.js');
const D=require('../dist/diary.js'),Mu=require('../dist/music.js');
const scenes=Object.entries(M.VARIANTS).flatMap(([place,variants])=>Object.keys(variants).map(id=>place+'/'+id));
assert.equal(EX.length,scenes.length);
assert.deepEqual(new Set(EX.map(({plan:{scene:s}})=>s.place+'/'+s.variant)),new Set(scenes));
for(const key of ['text','name','blurb'])assert.equal(new Set(EX.map(e=>e[key])).size,EX.length,'each scene has its own '+key);
assert.equal(new Set(EX.map(e=>e.id)).size,EX.length);
assert.deepEqual(new Set(EX.map(e=>e.plan.tree)),new Set(Object.keys(M.TREES)));
assert.equal(EX[0].plan.tree,'mangrove');
for(const tree of ['acacia','cedar','spruce','jungle','mangrove'])assert(EX.some(ex=>ex.plan.tree===tree));
const ideas=new Set(),identities=new Set(),openings=new Set(),soloists=new Set(),habitats=new Set(),trees=new Set();
for(const ex of EX){const a=ex.plan.analysis,c=ex.plan.music.composition;
 assert.equal(a?.method,'edited',ex.id+': curated interpretation has honest provenance');
 for(const field of N.FIELDS)assert(typeof a[field]==='string'&&a[field].trim().length>8,ex.id+': missing '+field);
 assert(a.motifs.length>=2&&a.motifs.every(m=>m.image&&m.meaning));assert(a.evidence.length>=6);
 for(const e of a.evidence)assert(ex.text.includes(e.quote),ex.id+': evidence must be an exact source excerpt');
 assert.deepEqual(N.normalize(a,ex.text),a,ex.id+': interpretation survives validation without losing evidence');
 assert.deepEqual(N.composition(c),c,ex.id+': valid musical development plan');
 assert.equal(a.arc.length,ex.entries.length);assert(ex.entries.some(e=>e.role==='turn'),ex.id+': a causal turning point is identified');assert.equal(ex.entries.at(-1).role,'resolution');
 assert.equal(a.turningPoint,ex.entries.find(e=>e.role==='turn').text,ex.id+': the displayed turning point follows the music');
 assert(new Set(ex.entries.map(e=>e.tension)).size>=4,ex.id+': tension has a shaped arc');
 ex.entries.forEach((entry,i)=>{assert(N.ROLES.includes(entry.role));assert(entry.motivation?.length>(/[㐀-鿿]/.test(entry.motivation)?5:8));assert(entry.tension>=0&&entry.tension<=1);assert.equal(a.arc[i].role,entry.role);assert.equal(a.arc[i].tension,entry.tension);assert.equal(a.arc[i].label,entry.label);assert(a.arc[i].summary.length>8);});
 ideas.add(a.centralIdea);identities.add(c.identity);
 let seed=19;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),d=M.plant(ex.plan);M.grow(d,ex.entries,{node:null,port:0},random);
 const restored=M.validate(JSON.parse(JSON.stringify(d)));assert.deepEqual(restored.analysis,a,ex.id+': the whole story survives design save/reload');assert.deepEqual(restored.music.composition,c);
 assert.equal(restored.music.lead,ex.plan.music.lead,ex.id+' keeps the lead on reload');
 habitats.add(M.sceneOf(restored).place);
 trees.add([M.sceneOf(restored).place,restored.tree,restored.form,M.growthStage(restored)].join('/'));
 for(const entry of ex.entries){const n=restored.nodes.find(n=>n.note===entry.text);assert(n,ex.id+': moment survives growth');assert.equal(n.role,entry.role);assert.equal(n.tension,entry.tension);assert.equal(n.motivation,entry.motivation);}
}
assert.deepEqual(habitats,new Set(Object.keys(M.PLACES)),'every location has its own story');
assert.equal(trees.size,EX.length,'repeat species within a place vary in form or stage');
assert.equal(ideas.size,EX.length,'each example has its own central idea');assert.equal(identities.size,EX.length,'each musical plan follows a different idea');
// These distinctions are easily lost in emotion-by-emotion classification.
assert.equal(EX.find(e=>e.id==='clocks').plan.music.composition.ending,'open','the dream keeps its ambiguity');
assert.equal(EX.find(e=>e.id==='summit').entries.find(e=>e.text==='We turned back.').role,'turn','retreat is an active choice, not merely failure');
assert(EX.find(e=>e.id==='lighthouse').entries.at(-1).tension>.3,'keeping the light does not erase grief');
// Compare the library plan with a fresh reading, including layout, tuning and every MIDI event.
function growStory({plan,entries}){
 const tree=M.plant(plan);
 M.grow(tree,entries,{node:null,port:0});
 const score=Mu.score(tree,M.leafSteps(M.layout(tree)));
 return {tree,sheet:Mu.abc(tree,score),midi:Buffer.from(Mu.midiFile(score))};
}
for(const ex of EX){
 const pasted=' \r\n'+ex.text.replace(/\s+/g,'  \r\n').replace(/[‘’]/g,"'").replace(/[“”]/g,'"')+' ';
 assert.equal(D.exampleFor(pasted),ex);
 const reading=D.story(ex.text);
 assert.deepEqual(reading,{plan:ex.plan,entries:ex.entries},ex.id+' uses its original reading');
 const original=growStory(ex),again=growStory(D.story(pasted));
 assert.deepEqual(again.tree,original.tree,ex.id+' same tree and branch layout');
 assert(again.sheet===original.sheet,ex.id+' same sheet music');
 assert(again.midi.length>0&&again.midi.equals(original.midi),ex.id+' same playback');
 // No library lookup, title, editorial reading, preset instrument or scene.
 // Exercise shaping, pipe tuning, engraving and playback end to end.
 const plain=D.generate(ex.text),fresh=growStory(plain);
 assert.equal(plain.plan.analysis.method,'offline');
 assert.deepEqual(plain.plan.music,ex.plan.music,ex.id+' musical choices follow the text');
 assert.deepEqual(plain.entries,ex.entries,ex.id+' the same words produce the same moments');
 assert(fresh.midi.equals(original.midi),ex.id+' independent generation matches the performance');
 const musicOnly=sheet=>sheet.replace(/^T:.*$/m,'');
 assert(musicOnly(fresh.sheet)===musicOnly(original.sheet),ex.id+' independently generated notation');
 assert(!/\b(?:trees?|sapling|bonsai|branches|bark|trunk|mangrove|maple|juniper|tree roots)\b|柿子树/i.test(ex.text+' '+ex.blurb),ex.id+' leaves the tree to the interpretation');
 reading.plan.music.lead=-1;
 reading.plan.music.composition.identity='A new idea';
 reading.plan.analysis.centralIdea='Changed';
 reading.entries[0].tension=-1;
 const clean=D.story(ex.text);
 assert.notEqual(clean.plan.music.lead,reading.plan.music.lead);
 assert.notEqual(clean.plan.music.composition.identity,'A new idea');
 assert.notEqual(clean.plan.analysis.centralIdea,'Changed');
 assert.notEqual(clean.entries[0].tension,-1);
 const changed=ex.text+' We went home together.';
 assert(!D.exampleFor(changed));
 assert.equal(D.story(changed).plan.analysis.method,'offline',ex.id+' edited stories get a new reading');
}
console.log('PASS all examples reproduce their original trees, sheet music and MIDI after pasting');
// Parse what the user sees with the shipped engraver. Count each note of a
// chord and compare concert octaves, grace notes and performed bar lengths.
const ABC=require('../dist/vendor/abcjs/abcjs-basic-min.js');
const openingRhythms=new Set(),melodyRhythms=new Set();
const placements=new Map(),endingRhythms=new Set(),forms=new Set(),entrances=new Set();
const rhythm=bar=>bar.map(e=>e.ps?e.len:-e.len);
const oldRun=[1.5,.5,1,1,.5,.5,1,2].join();
let oldRunCount=0;
// Count the actual lead in concert pitch, even when it changes hands.
// A half-note rest starts a new line. Count repeated notes separately
// from steps so parking on one pitch cannot improve the step rate.
let intervals=0,steps=0,leaps=0,afterLeap=0,recoveries=0,large=0;
function checkDevelopment(s,id){
 const {form,subject,development}=s.formPlan;
 forms.add(form);entrances.add(s.composition.phrasing);
 const locations=s.returns.map(x=>x.bar).join();
 placements.set(locations,(placements.get(locations)||0)+1);
 const lead=s.parts[0];
 endingRhythms.add(lead.bars.slice(-4).map(bar=>rhythm(bar).join()).join('/'));
 const a=lead.bars[s.coda].filter(e=>e.ps).at(-1).ps[0],z=lead.bars[s.coda+1][0].ps[0];
 const pitch=(note,b)=>Mu.midi(note.p,note.acc,s.key)+12*lead.shift[b];
 assert(Math.abs(pitch(a,s.coda)-pitch(z,s.coda+1))<=7,id+' approaches the final pitch in register');
 const occupied=new Set(s.returns.flatMap(x=>[x.bar,x.bar+1]));
 const pattern=subject.map(e=>e.p===null?-e.len:e.len);
 assert(development.length>=2&&development[0].kind==='statement',id+' develops a contrasting idea');
 for(const {bar,section,kind} of development){
  const block=s.notes.get(s.sections[section].node);
  assert(!occupied.has(bar)&&!block.edited,id+' leaves returns and edits intact');
  assert.equal(s.where[bar],section);
  occupied.add(bar);
  const actual=rhythm(s.parts[block.voice].bars[bar]);
  if(['statement','inversion','sequence'].includes(kind))assert.deepEqual(actual,pattern,id+' keeps the identifying rhythm of B');
  if(kind==='diminution')assert.deepEqual(actual,[...pattern,...pattern].map(n=>n/2),id+' compresses B into two beats');
 }
}
function countMotion(s){
 let last=null,delta=0,gap=0;
 for(let b=0;b<s.bars;b++){
  const block=s.sections[s.where[b]],voice=block&&s.notes.get(block.node).voice;
  const part=s.parts[voice??0];
  for(const e of part.bars[b]){
   const note=e.ps?.[0];
   if(!note){gap+=e.len;continue;}
   const pitch=Mu.midi(note.p,note.acc,s.key)+12*part.shift[b];
   if(last!==null&&gap<4){
    const move=pitch-last,n=Math.abs(move);
    intervals++;
    if(n&&n<=2)steps++;
    if(n>=5)leaps++;
    if(n>=8)large++;
    if(Math.abs(delta)>=5){
     afterLeap++;
     if(move*delta<0&&n<=2)recoveries++;
    }
    delta=move;
   }else delta=0;
   last=pitch;gap=0;
  }
 }
}
for(const ex of EX){
 let seed=21;
 const d=M.plant(ex.plan);M.grow(d,ex.entries,{node:null,port:0},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
 const s=Mu.score(d,M.leafSteps(M.layout(d))),sheet=ABC.parseOnly(Mu.abc(d,s))[0];
 assert.deepEqual(s.theme,Mu.storyTheme(d),ex.id+' uses the live melody generator');
 countMotion(s);
 checkDevelopment(s,ex.id);
 assert(!s.phraseChosen,ex.id+' follows the dramatic form');
 assert.equal(s.parts[0].prog[0],ex.plan.music.lead,ex.id+' opening soloist');
 const preview=Mu.settings({...M.plant(ex.plan),nodes:ex.entries.map(e=>({...e,note:e.text}))});
 assert.equal(Mu.leadName(preview),Mu.leadName(s),ex.id+' picker matches playback');
 soloists.add(s.parts[0].prog[0]);
 openings.add(JSON.stringify(s.parts[0].bars.slice(0,2).map(bar=>bar.map(e=>[e.ps?.[0].p,e.len]))));
 if(ex.id==='canopy'){
  assert.equal(Mu.instrumentation(s),'Violin & piano');
  const programs=s.parts.flatMap(p=>p.prog.filter((_,b)=>p.bars[b].some(e=>e.ps)));
  assert.deepEqual(new Set(programs),new Set([0,40]),'the duet only plays violin and piano');
  assert.equal(sheet.lines.find(l=>l.staff).staff.length,3,'violin staff above the piano grand staff');
  for(let b=0;b<s.bars;b++){
   const players=s.parts.filter(p=>p.bars[b].some(e=>e.ps));
   const piano=players.filter(p=>p.prog[b]===0),right=piano.filter(p=>p.kind!=='bass'),left=piano.find(p=>p.kind==='bass');
   assert(players.length-piano.length<=1&&right.length<=1,'one line per player or hand');
   const pitches=p=>p.bars[b].flatMap(e=>(e.ps||[]).map(x=>Mu.midi(x.p,x.acc,s.key)+12*p.shift[b]));
   if(left&&right.length)assert(Math.max(...pitches(left))<Math.min(...pitches(right[0])),'bass stays below the right hand');
  }
 }
 assert(s.returns.length>=2,ex.id+' has multiple returns before the ending');
 openingRhythms.add(s.parts[0].bars.slice(0,2).map(bar=>rhythm(bar).join()).join('|'));
 for(const p of s.parts.filter(p=>p.kind==='voice'))for(const bar of p.bars){
  if(!bar.some(e=>e.ps))continue;
  // Round tuplets so floating-point noise cannot inflate the variety count.
  const pattern=rhythm(bar).map(len=>+len.toFixed(3));
  melodyRhythms.add(pattern.join());
  if(pattern.map(Math.abs).join()===oldRun)oldRunCount++;
 }
 for(const {bar,voice,section} of s.returns){
  const part=s.parts[voice],node=s.sections[section].node;
  assert(!s.notes.get(node).edited);
  assert.equal(part.shift[bar],part.shift[bar+1],ex.id+' stable refrain register');
  for(let k=0;k<2;k++){
   assert.deepEqual(rhythm(part.bars[bar+k]),rhythm(s.parts[0].bars[k]),ex.id+' remembers the opening rhythm');
  }
  if(s.harm[bar].length===1&&s.harm[bar][0]===s.harm[0][0]){
   const tune=line=>line.map(e=>e.ps?.[0].p);
   assert.deepEqual(tune(part.bars[bar]),tune(s.parts[0].bars[0]),ex.id+' original tune on tonic');
  }
 }
 assert(!sheet.warnings,ex.id+' parses without warnings');
 const lines=sheet.lines.filter(l=>l.staff),expected=[],written=[];
 assert.equal(lines.length,Math.ceil(s.bars/4));
 if(s.solo){
  assert.equal(s.hands.length,2,ex.id+' fits a single pianist');
  assert.equal(lines[0].staff.length,2);
  assert.equal(Mu.instrumentation(s),'Piano solo');
 }else if(s.ensemble==='piano'){
  assert.equal(lines[0].staff.length,4);
  assert.equal(s.hands.length,4);
  const [right,left,secondRight,secondLeft]=s.hands;
  assert(left.bars.some((bar,b)=>{
   const held=bar[0],moving=secondLeft.bars[b][0];
   return held.len===8&&held.ps&&moving.len<=1&&moving.ps&&
    held.ps.some(x=>moving.ps.some(y=>x.p+7*left.shift[b]===y.p+7*secondLeft.shift[b]&&x.acc===y.acc));
  }),'independent pianists split overlapping sustained and moving notes on the same key');
  assert(secondRight.bars.some(bar=>bar.some(e=>e.ps)),'wide chords divide between hands');
  for(const p of s.hands)for(const bar of p.bars)for(const e of bar)if(e.ps){
   const ms=e.ps.map(x=>Mu.midi(x.p,x.acc,s.key));
   assert(Math.max(...ms)-Math.min(...ms)<=12&&ms.length<=5,'one playable hand per staff');
  }
  assert(s.parts.some(p=>p.bars.some(bar=>bar.length===24)),'a continuous left-hand wave');
 }
 for(const p of s.parts)p.bars.forEach((bar,b)=>{
  for(const e of bar)for(const x of [...(e.ps||[]),...(e.grace?[e.grace]:[])])
   expected.push(x.m?'drum':Mu.KEYS[s.key].letter+x.p+7*(p.shift[b]+Math.floor(Mu.KEYS[s.key].midi/12)-5));
 });
 for(const line of lines)for(const staff of line.staff)for(const v of staff.voices){
  let pos=0,mul=1;
  for(const note of v){
   if(note.el_type==='bar'){
    if(pos)assert(Math.abs(pos-1)<1e-6,ex.id+' incomplete bar '+pos);
    pos=0;
   }
   if(note.el_type!=='note')continue;
   if(note.startTriplet)mul=note.tripletMultiplier;
   pos+=note.duration*mul;
   if(note.endTriplet)mul=1;
   for(const x of [...(note.pitches||[]),...(note.gracenotes||[])])written.push(staff.clef.type==='perc'?'drum':x.pitch);
  }
 }
 assert.deepEqual(written.sort(),expected.sort(),ex.id+' full score matches sounding parts');
 // Re-orchestrate every example for piano. Check actual time intervals,
 // including tuplets, across both hands of each player.
 d.music.ensemble='piano';d.music.ensembleBy='you';delete d.music.solo;
 const piano=Mu.score(d);
 assert.equal(piano.hands.length,4,ex.id+' fits two pianos');
 for(let b=0;b<piano.bars;b++){
  const events=(hand,check)=>{
   let t=0;
   const result=[];
   for(const e of hand.bars[b]){
    const keys=(e.ps||[]).map(x=>Mu.midi(x.p,x.acc,piano.key)+12*hand.shift[b]);
    if(check&&keys.length){
     assert(keys.length<=5&&new Set(keys).size===keys.length);
     assert(keys.every(k=>k>=21&&k<=108));
     assert(Math.max(...keys)-Math.min(...keys)<=12,ex.id+' hand span in bar '+(b+1));
    }
    for(const key of keys)result.push([Math.round(t*240),Math.round((t+e.len)*240),key]);
    t+=e.len;
   }
   assert(Math.abs(t-8)<1e-6);
   return result;
  };
  const notes=piano.hands.map(p=>events(p,true));
  for(const i of [0,2])for(const [a,z,k] of notes[i])for(const [r,s,l] of notes[i+1])
   if(a<s&&r<z)assert(k>l,ex.id+' crossed hands or duplicate key in bar '+(b+1));
  assert.deepEqual(notes.flat().sort(),piano.parts.flatMap(p=>events(p,false)).sort(),ex.id+' played notes preserved');
 }
}
assert(oldRunCount<=3,'the dotted run, including the wind rest variant, must stay rare');
assert(forms.size>=4&&entrances.size===3,'the library uses a variety of entries and development plans');
assert(placements.size>=25&&Math.max(...placements.values())<EX.length*.25,'no single refrain schedule dominates');
assert(endingRhythms.size>=60,'the ending rhythm responds to each piece');
console.log('PASS development', {forms:forms.size,schedules:placements.size,openings:openingRhythms.size,endings:endingRhythms.size});
assert(steps/intervals>.4&&leaps/intervals>.07,'the tune mixes stepwise lines with expressive leaps');
assert(large/intervals<.03,'sixths and wider jumps are occasional');
assert(recoveries/afterLeap>.28,'leaps often resolve with an opposite step');
console.log('PASS melodic motion', {intervals,steps,leaps,large,afterLeap,recoveries});
assert(melodyRhythms.size>=100,'the library varies both attack timing and breathing room');
assert(openingRhythms.size>=25,'different rhythms distinguish the refrains even without pitch');
assert.equal(openings.size,EX.length,'each example has its own two-bar opening');
assert(soloists.size>=20,'the library covers at least twenty different lead sounds');
console.log('PASS '+openings.size+' distinct generated openings, '+soloists.size+' leads and '+habitats.size+' settings');
console.log('PASS curated examples: distinct ideas, exact evidence, causal arcs, composition plans and save/reload');
