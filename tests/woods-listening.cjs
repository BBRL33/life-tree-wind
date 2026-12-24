const assert=require('node:assert/strict'),Mu=require('../dist/music.js');
// Verify input parity without rendering audio. Substitute the score and
// geometry adapters to isolate which settings the queue hands to the player.
Mu.leafNotes=()=>new Map();
const E=require('../dist/examples.js'),D=require('../dist/diary.js'),X=require('../dist/woods-examples.js'),W=require('../dist/woods.js'),M=require('../dist/model.js');
for(const e of E)assert.deepEqual(e.plan.music,D.generate(e.text).plan.music,e.id);
let refs=0,retuned=0;const sentinel=new Map();M.leafSteps=()=>sentinel;
Mu.score=(d,steps)=>{assert.equal(steps,sentinel);return {key:d.music.key,tempo:d.music.tempo,composition:d.music.composition}};
Mu.seconds=()=>1;Mu.midiFile=()=>null;
for(const g of X.list){
 const w=X.build(g.id),snapshot=JSON.stringify(w),queue=W.playlist(w,w.trees[0].id);assert.equal(queue.length,g.trees.length);
 for(const entry of queue){
 const i=w.trees.findIndex(t=>t.id===entry.id),ex=E.find(e=>e.id===g.trees[i]),a=entry.prepare().score;
 assert.deepEqual(a.composition,ex.plan.music.composition,ex.id);assert.equal(a.key,ex.plan.music.key);assert.equal(a.tempo,ex.plan.music.tempo);
 refs++;if(a.key!==w.key||a.tempo!==w.tempo)retuned++;
 }
 for(const item of W.conversation(w)){assert.equal(item.score.key,w.key);assert.equal(item.score.tempo,w.tempo)}
 assert.equal(snapshot,JSON.stringify(w));
}
console.log('PASS current example plans and Woods input parity', {examples:E.length,groves:X.list.length,refs,retuned});
