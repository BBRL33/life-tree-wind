'use strict';
const assert=require('node:assert/strict');
const M=require('../dist/model.js'),Mu=require('../dist/music.js'),D=require('../dist/diary.js');
const d=M.sample(),lay=M.layout(d),s=Mu.score(d,M.leafSteps(lay));
// Every bar is exactly 4/4, the trunk opens on the home chord, and each fork adds a voice.
const eighths=x=>x.reduce((t,n)=>t+n.len,0);for(const {notes,answer}of s.notes.values()){assert.equal(eighths(notes),8);assert.equal(eighths(answer),8);}
assert.equal(s.chords[0],'I');assert.equal(s.voices,d.nodes.filter(n=>n.type==='friendship'&&M.occupied(d,n.id,1)).length+1);
assert.deepEqual(Mu.score(d,M.leafSteps(lay)).notes.get('n3').notes,s.notes.get('n3').notes,'generation is deterministic');
// A variation changes the motif; edited notes are kept as written.
const base=JSON.stringify(Mu.score(d).notes.get('n1').notes),v=structuredClone(d);assert([1,2,3,4,5,6].some(k=>{v.nodes[0].seed=k;return JSON.stringify(Mu.score(v).notes.get('n1').notes)!==base;}));
const e=structuredClone(d);e.nodes[0].notes=[{p:4,acc:1,len:4},{p:null,acc:0,len:4}];assert.deepEqual(Mu.score(M.validate(e)).notes.get('n1').notes,e.nodes[0].notes);
assert.equal(M.validate({...e,nodes:e.nodes.map((n,i)=>i?n:{...n,notes:[{p:1,acc:0,len:3}]})}).nodes[0].notes,null,'a measure that is not 4/4 is rejected');
assert.deepEqual(Mu.fit([{p:0,acc:0,len:6},{p:1,acc:0,len:6}]),[{p:0,acc:0,len:6},{p:1,acc:0,len:2}]);
// Printed pipes play the score: each tuned leaf's resonance matches its sustained note's pitch class.
for(const item of lay.values()){if(item.node.type!=='leaf')continue;assert(item.tuned.exact);const n=s.notes.get(item.node.id).notes[0],ratio=Math.log2(Mu.hz(n.p,n.acc,s.key)/M.resonance(item,d));assert(Math.abs(ratio-Math.round(ratio))<.01,`leaf ${item.node.id} off by ${ratio}`);assert(item.ext<=M.EXT_MAX);}
// The piece: an introduction, a two-bar phrase for every moment, and a closing cadence on the home chord; every part fills every bar.
assert.equal(s.bars,s.intro+s.per*s.measures+2);assert.equal(s.total,s.bars*8);assert.deepEqual(s.harm[0],['I']);assert.deepEqual(s.harm[s.bars-1],['I']);assert.equal(s.harm[s.bars-2].at(-1),'V7','the close is a full cadence');
for(const p of s.parts){assert.equal(p.bars.length,s.bars);p.bars.forEach((bar,b)=>assert.equal(eighths(bar),8,`${p.name} bar ${b+1}`));}
for(const kind of ['pad','harp','bass'])assert(s.parts.find(p=>p.kind===kind).bars.filter(bar=>bar.some(e=>e.ps)).length>=s.bars-2,`${kind} plays throughout`);
// Under each chord the strings hold three of its tones and the bass plays its root.
{const pad=s.parts.find(p=>p.kind==='pad'),bass=s.parts.find(p=>p.kind==='bass'),pc=x=>(Mu.midi(x.p,x.acc,s.key)%12+12)%12;
 for(let b=0;b<s.bars;b++){if(!s.harm[b][0]||s.harm[b].length>1)continue;const root=Mu.chordRoot(s.harm[b][0],s.key),first=bass.bars[b].find(e=>e.ps);assert.equal(pc(first.ps[0]),root,`bass root in bar ${b+1}`);const chord=pad.bars[b].find(e=>e.ps);assert.equal(chord.ps.length,3);}}
// A printed leaf sings one pitch, so the chords under it contain that pitch.
for(const n of d.nodes){if(n.type!=='leaf')continue;const i=s.notes.get(n.id),cls=((i.notes[0].p%7)+7)%7;for(const b of [i.at/8,i.at/8+1])for(const c of s.harm[b])assert(Mu.chordSteps(c,s.key).includes(cls),`leaf ${n.id} fits ${c}`);}
// The same music as a MIDI file: a header, a tempo track and one track per part; and the clock that maps time to the tree.
{const mid=Mu.midiFile(s),str=(a,n)=>String.fromCharCode(...mid.slice(a,a+n));assert.equal(str(0,4),'MThd');assert.equal(mid[11],s.parts.length+1);let at=14,tracks=0;while(at<mid.length){assert.equal(str(at,4),'MTrk');at+=8+((mid[at+4]<<24)|(mid[at+5]<<16)|(mid[at+6]<<8)|mid[at+7]);tracks++;}assert.equal(at,mid.length);assert.equal(tracks,s.parts.length+1);
 const part=Mu.midiFile(s,{from:s.intro,to:s.intro+1});assert(part.length<mid.length/2);assert.equal(Mu.depthAt(s,0),-1);assert.equal(Mu.depthAt(s,s.intro*8),0);assert.equal(Mu.depthAt(s,s.coda*8),-1);assert.equal(Math.floor(Mu.eighthAt(s,Mu.seconds(s,0,s.intro-1)*1000+1)),s.intro*8);assert(Mu.seconds(s)>s.bars*240/s.tempo,'the close slows down');}
const abc=Mu.abc(d,s);assert.match(abc,/^X:1/);assert.match(abc,/^V:Bs clef=bass/m);assert.match(abc,/"\^rit\."/);assert.equal((abc.match(/^V:\d/gm)||[]).length,s.voices);assert.match(abc,/"\^Growth"/);
// Thematic development, minor keys, intensity, blooms and the ensemble arrangement.
const T=[[0,2],[2,1],[4,1],[3,2],[2,2]],r=()=>.5;assert.deepEqual(Mu.develop('failure',T,()=>0).map(x=>x[0]),[0,-2,-4,-3,-2],'failure inverts the theme');assert.deepEqual(Mu.develop('hope',T,r).map(x=>x[0]),[3,4,5,3,1],'hope reverses it, rising');
for(const type of ['growth','success','failure','conflict','sadness','friendship','hope','branch'])assert.equal(Mu.fit(Mu.develop(type,T,r).map(([p,len])=>({p,acc:0,len}))).reduce((t,x)=>t+x.len,0),8);
const minor=structuredClone(d);minor.music={key:'Am',tempo:70,program:-1,theme:T};minor.nodes[0].intensity=3;minor.nodes[1].bloom='flowers';minor.nodes[2].bloom='fruit';const ms=Mu.score(minor);assert.equal(ms.mode,'minor');assert.equal(Mu.chordName(ms.chords[0],'Am'),'Am');assert.equal(Mu.chordName('V7','Am'),'E7','minor V7 raises the leading tone');
const sheet=Mu.abc(minor,ms);assert.match(sheet,/!f!/);assert.match(sheet,/\{[a-gA-G]/,'flowers add a grace note');assert.match(sheet,/\[[_^=]?[a-gA-G][,']*[_^=]?[a-gA-G]/,'fruit adds an octave');
const play=Mu.playAbc(minor,ms);for(const f of new Set(minor.nodes.filter(n=>n.type!=='pause').map(n=>n.type)))assert(play.includes(`%%MIDI program ${Mu.FAMILY[f].program}`),`${f} has its instrument`);assert(play.indexOf('K:')<play.indexOf('%%MIDI program'),'instruments come after K: so abcjs honours them');
// The diary reader in English and Chinese.
const read=D.read('I was born in a small town. I met Anna at school and we became best friends. My grandmother passed away and I cried. I failed my audition. We argued all year. I gave up piano. I hope to play again. 我考上了大学。我很想念家人。');
assert.deepEqual(read.map(x=>x.type),['growth','friendship','sadness','failure','conflict','pause','hope','success','sadness']);assert.equal(read[1].friend,'Anna');
// Without an AI reader the story still chooses its tree: one it names, else one its shape of life suggests.
assert.equal(D.chooseTree('院子中间有一棵柿子树。').tree,'persimmon');assert.equal(D.chooseTree('The first time I rowed, I fell in. My grandfather passed away and I cried. I missed him and felt alone on the river.').tree,'willow','"first" is not a fir');assert.equal(D.chooseTree('I moved to a new country when I was ten. I learned English. I made friends.').tree,'maple');assert.equal(D.chooseTree('I failed my exam. I argued with my father. I failed again. Then I passed.').tree,'pine');
for(const text of ['','One sentence only.',read.map(x=>x.text).join(' ')]){const c=D.chooseTree(text);assert(M.TREES[c.tree]&&c.treeReason);}
console.log('PASS music: phrases, harmony, ensemble, variations, edits, tuned leaves, ABC, MIDI; diary reader');
