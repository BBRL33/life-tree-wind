'use strict';
const assert=require('node:assert/strict');
const M=require('../dist/model.js'),Mu=require('../dist/music.js'),D=require('../dist/diary.js');
const d=M.sample(),lay=M.layout(d),s=Mu.score(d,M.leafSteps(lay));
// Every measure is exactly 4/4, the trunk opens on the home chord, and each fork adds a voice.
for(const {notes}of s.notes.values())assert.equal(notes.reduce((t,n)=>t+n.len,0),8);
assert.equal(s.chords[0],'I');assert.equal(s.voices,d.nodes.filter(n=>n.type==='friendship'&&M.occupied(d,n.id,1)).length+1);
assert.deepEqual(Mu.score(d,M.leafSteps(lay)).notes.get('n3').notes,s.notes.get('n3').notes,'generation is deterministic');
// A variation changes the motif; edited notes are kept as written.
const base=JSON.stringify(Mu.score(d).notes.get('n1').notes),v=structuredClone(d);assert([1,2,3,4,5,6].some(k=>{v.nodes[0].seed=k;return JSON.stringify(Mu.score(v).notes.get('n1').notes)!==base;}));
const e=structuredClone(d);e.nodes[0].notes=[{p:4,acc:1,len:4},{p:null,acc:0,len:4}];assert.deepEqual(Mu.score(M.validate(e)).notes.get('n1').notes,e.nodes[0].notes);
assert.equal(M.validate({...e,nodes:e.nodes.map((n,i)=>i?n:{...n,notes:[{p:1,acc:0,len:3}]})}).nodes[0].notes,null,'a measure that is not 4/4 is rejected');
assert.deepEqual(Mu.fit([{p:0,acc:0,len:6},{p:1,acc:0,len:6}]),[{p:0,acc:0,len:6},{p:1,acc:0,len:2}]);
// Printed pipes play the score: each tuned leaf's resonance matches its sustained note's pitch class.
for(const item of lay.values()){if(item.node.type!=='leaf')continue;assert(item.tuned.exact);const n=s.notes.get(item.node.id).notes[0],ratio=Math.log2(Mu.hz(n.p,n.acc,s.key)/M.resonance(item,d));assert(Math.abs(ratio-Math.round(ratio))<.01,`leaf ${item.node.id} off by ${ratio}`);assert(item.ext<=M.EXT_MAX);}
const abc=Mu.abc(d,s);assert.match(abc,/^X:1/);assert.equal((abc.match(/^V:\d/gm)||[]).length,s.voices);assert.match(abc,/"\^Growth"/);
// Thematic development, minor keys, intensity, blooms and the ensemble arrangement.
const T=[[0,2],[2,1],[4,1],[3,2],[2,2]],r=()=>.5;assert.deepEqual(Mu.develop('failure',T,()=>0).map(x=>x[0]),[0,-2,-4,-3,-2],'failure inverts the theme');assert.deepEqual(Mu.develop('hope',T,r).map(x=>x[0]),[3,4,5,3,1],'hope reverses it, rising');
for(const type of ['growth','success','failure','conflict','sadness','friendship','hope','branch'])assert.equal(Mu.fit(Mu.develop(type,T,r).map(([p,len])=>({p,acc:0,len}))).reduce((t,x)=>t+x.len,0),8);
const minor=structuredClone(d);minor.music={key:'Am',tempo:70,program:-1,theme:T};minor.nodes[0].intensity=3;minor.nodes[1].bloom='flowers';minor.nodes[2].bloom='fruit';const ms=Mu.score(minor);assert.equal(ms.mode,'minor');assert.equal(Mu.chordName(ms.chords[0],'Am'),'Am');assert.equal(Mu.chordName('V7','Am'),'E7','minor V7 raises the leading tone');
const sheet=Mu.abc(minor,ms);assert.match(sheet,/!f!/);assert.match(sheet,/\{[a-gA-G]/,'flowers add a grace note');assert.match(sheet,/\[[_^=]?[a-gA-G][,']*[_^=]?[a-gA-G]/,'fruit adds an octave');
const play=Mu.playAbc(minor,ms);for(const f of new Set(minor.nodes.filter(n=>n.type!=='pause').map(n=>n.type)))assert(play.includes(`%%MIDI program ${Mu.FAMILY[f].program}`),`${f} has its instrument`);assert(play.indexOf('K:')<play.indexOf('%%MIDI program'),'instruments come after K: so abcjs honours them');
// The diary reader in English and Chinese.
const read=D.read('I was born in a small town. I met Anna at school and we became best friends. My grandmother passed away and I cried. I failed my audition. We argued all year. I gave up piano. I hope to play again. 我考上了大学。我很想念家人。');
assert.deepEqual(read.map(x=>x.type),['growth','friendship','sadness','failure','conflict','pause','hope','success','sadness']);assert.equal(read[1].friend,'Anna');
console.log('PASS music: measures, chords, voices, variations, edits, tuned leaves, ABC; diary reader');
