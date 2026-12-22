'use strict';
const assert=require('node:assert/strict');
const M=require('../dist/model.js'),Mu=require('../dist/music.js'),D=require('../dist/diary.js');
// Even one event gets a phrased opening. Follow it through the saved
// design into the played part rather than checking the reading alone.
for(const [text,phrasing,ensemble] of [
 ['At midnight, I played the solo piano.','pickup','piano'],
 ['My two friends played the violin and piano.','broad','duo'],
 ['I stood watching all twelve trains come and go through the station without stopping.','flowing']
]){
 const {plan,entries}=D.generate(text),tree=M.plant(plan);
 assert.equal(entries.length,1);
 M.grow(tree,entries,{node:null,port:0});
 const saved=M.validate(JSON.parse(JSON.stringify(tree)));
 const music=Mu.score(saved,M.leafSteps(M.layout(saved)));
 assert.equal(music.composition.phrasing,phrasing);
 assert.equal(!!music.parts[0].bars[0][0].ps,phrasing!=='pickup');
 if(ensemble)assert.equal(music.ensemble,ensemble);
}
/* the chamber ensemble is the plain case; the other ensembles are tested further down */
const d=M.sample();d.music.ensemble='chamber';const lay=M.layout(d),s=Mu.score(d,M.leafSteps(lay));
// Every bar is exactly 4/4, the trunk opens on the home chord, and a side path takes a voice that is free: never two blocks in one voice at once.
const eighths=x=>x.reduce((t,n)=>t+n.len,0);for(const {notes,answer,phrase,bars}of s.notes.values()){assert.equal(eighths(notes),8);assert.equal(eighths(answer),8);assert.equal(phrase.length,bars);assert.equal(phrase[0],notes);for(const bar of phrase)assert.equal(eighths(bar),8);}
assert.equal(s.chords[0],'I');assert(s.voices>=2&&s.voices<=d.nodes.filter(n=>n.type==='friendship'&&M.occupied(d,n.id,1)).length+1);{const taken=new Set();for(const i of s.notes.values()){const k=i.voice+':'+i.depth;assert(!taken.has(k),'two blocks in one voice at once');taken.add(k);}}
assert.deepEqual(Mu.score(d,M.leafSteps(lay)).notes.get('n3').notes,s.notes.get('n3').notes,'generation is deterministic');
// A variation changes the motif; edited notes are kept as written.
const base=JSON.stringify(Mu.score(d).notes.get('n1').notes),v=structuredClone(d);assert([1,2,3,4,5,6].some(k=>{v.nodes[0].seed=k;return JSON.stringify(Mu.score(v).notes.get('n1').notes)!==base;}));
const e=structuredClone(d);e.nodes[0].notes=[{p:4,acc:1,len:4},{p:null,acc:0,len:4}];assert.deepEqual(Mu.score(M.validate(e)).notes.get('n1').notes,e.nodes[0].notes);
assert.equal(M.validate({...e,nodes:e.nodes.map((n,i)=>i?n:{...n,notes:[{p:1,acc:0,len:3}]})}).nodes[0].notes,null,'a measure that is not 4/4 is rejected');
assert.deepEqual(Mu.fit([{p:0,acc:0,len:6},{p:1,acc:0,len:6}]),[{p:0,acc:0,len:6},{p:1,acc:0,len:2}]);
// Printed pipes play the score: each tuned leaf's resonance matches its sustained note's pitch class.
for(const item of lay.values()){if(item.node.type!=='leaf')continue;assert(item.tuned.exact);const n=s.notes.get(item.node.id).notes[0],ratio=Math.log2(Mu.hz(n.p,n.acc,s.key)/M.resonance(item,d));assert(Math.abs(ratio-Math.round(ratio))<.01,`leaf ${item.node.id} off by ${ratio}`);assert(item.ext<=M.EXT_MAX);}
// The piece: an introduction, a phrase for every moment (four bars here; two for a Voice leaf, a pause or a turning point), and a closing cadence on the home chord; every part fills every bar.
assert.equal(s.per,4);assert.equal(s.bars,s.intro+s.spans.reduce((a,b)=>a+b,0)+4,'an introduction, the moments, the theme come home, and the close');assert.equal(s.reprise,s.coda-2);assert(s.parts[0].bars[s.reprise].some(e=>e.ps)&&s.parts[0].pre[s.reprise].includes('Theme'),'the theme returns before the close');assert.deepEqual(s.parts[0].bars[s.reprise].map(e=>e.len),s.parts[0].bars[0].map(e=>e.len),'in the rhythm it was first stated in');assert(s.spans.every(n=>n===4||n===2)&&s.spans.includes(4));s.starts.forEach((b,m)=>{assert.equal(Mu.depthAt(s,b*8),m);assert.equal(Mu.depthAt(s,(b+s.spans[m])*8-1),m);});assert.equal(s.coda,s.bars-2);assert.equal(s.total,s.bars*8);assert.deepEqual(s.harm[0],['I']);assert.deepEqual(s.harm[s.bars-1],['I']);assert.equal(s.harm[s.bars-2].at(-1),'V7','the close is a full cadence');
for(const p of s.parts){assert.equal(p.bars.length,s.bars);p.bars.forEach((bar,b)=>assert.equal(eighths(bar),8,`${p.name} bar ${b+1}`));}
for(const kind of ['pad','harp','bass'])assert(s.parts.find(p=>p.kind===kind).bars.filter(bar=>bar.some(e=>e.ps)).length>=s.bars-4,`${kind} plays throughout`);
// Under each chord the strings hold three of its tones and the bass plays its root.
{const pad=s.parts.find(p=>p.kind==='pad'),bass=s.parts.find(p=>p.kind==='bass'),pc=x=>(Mu.midi(x.p,x.acc,s.key)%12+12)%12;
 for(let b=0;b<s.bars;b++){if(!s.harm[b][0]||s.harm[b].length>1)continue;const root=Mu.chordRoot(s.harm[b][0],s.key),first=bass.bars[b].find(e=>e.ps);assert.equal(pc(first.ps[0]),root,`bass root in bar ${b+1}`);const chord=pad.bars[b].find(e=>e.ps);if(chord)assert.equal(chord.ps.length,3);}}
// A printed leaf sings one pitch, so the chords under it contain that pitch.
for(const n of d.nodes){if(n.type!=='leaf')continue;const i=s.notes.get(n.id),cls=((i.notes[0].p%7)+7)%7;for(let b=i.at/8;b<i.at/8+i.bars;b++)for(const c of s.harm[b])assert(Mu.chordSteps(c,s.key).includes(cls),`leaf ${n.id} fits ${c}`);}
// The same music as a MIDI file: a header, a tempo track and one track per part; and the clock that maps time to the tree.
{const mid=Mu.midiFile(s),str=(a,n)=>String.fromCharCode(...mid.slice(a,a+n));assert.equal(str(0,4),'MThd');assert.equal(mid[11],s.parts.length+1);let at=14,tracks=0;while(at<mid.length){assert.equal(str(at,4),'MTrk');at+=8+((mid[at+4]<<24)|(mid[at+5]<<16)|(mid[at+6]<<8)|mid[at+7]);tracks++;}assert.equal(at,mid.length);assert.equal(tracks,s.parts.length+1);
 const part=Mu.midiFile(s,{from:s.intro,to:s.intro+1});assert(part.length<mid.length/2);assert.equal(Mu.depthAt(s,0),-1);assert.equal(Mu.depthAt(s,s.intro*8),0);assert.equal(Mu.depthAt(s,s.coda*8),-1);assert.equal(Math.floor(Mu.eighthAt(s,Mu.seconds(s,0,s.intro-1)*1000+1)),s.intro*8);assert(s.tempi[s.bars-1]<s.tempi[s.coda]&&s.tempi[s.coda]<s.tempo,'the close slows down');assert.match(Mu.abc(d,s),/\[Q:1\/4=\d+\]/);}
const abc=Mu.abc(d,s);assert.match(abc,/^X:1/);assert.match(abc,/^V:Bs clef=bass/m);assert.match(abc,/"\^rit\."/);assert.equal((abc.match(/^V:\d/gm)||[]).length,s.voices);assert.match(abc,/"\^Growth"/);
// Thematic development, minor keys, intensity, blooms and the ensemble arrangement.
const T=[[0,2],[2,1],[4,1],[3,2],[2,2]],r=()=>.5;assert.deepEqual(Mu.develop('failure',T,()=>0).map(x=>x[0]),[0,-2,-4,-3,-2],'failure inverts the theme');assert.deepEqual(Mu.develop('hope',T,r).map(x=>x[0]),[3,4,5,3,1],'hope reverses it, rising');
for(const type of ['growth','success','failure','conflict','sadness','friendship','hope','branch'])assert.equal(Mu.fit(Mu.develop(type,T,r).map(([p,len])=>({p,acc:0,len}))).reduce((t,x)=>t+x.len,0),8);
const minor=structuredClone(d);minor.music={key:'Am',tempo:70,ensemble:'chamber',theme:T};minor.nodes[0].intensity=3;minor.nodes[1].bloom='flowers';minor.nodes[2].bloom='fruit';const ms=Mu.score(minor);assert.equal(ms.mode,'minor');assert.equal(Mu.chordName(ms.chords[0],'Am'),'Am');assert.equal(Mu.chordName('V7','Am'),'E7','minor V7 raises the leading tone');
const sheet=Mu.abc(minor,ms);assert.match(sheet,/!f!/);assert.match(sheet,/\{[a-gA-G]/,'flowers add a grace note');assert.match(sheet,/\[[_^=]?[a-gA-G][,']*[_^=]?[a-gA-G]/,'fruit adds an octave');
const play=Mu.playAbc(minor,ms);/* each voice of a tree built by hand has its own instrument, and a Voice leaf the pipe's */for(let v=0;v<ms.voices;v++)assert(play.includes(`%%MIDI program ${Mu.leadOf({type:'growth'},v,'chamber',ms.dark).program}`),`voice ${v+1} has its instrument`);assert(play.includes(`%%MIDI program ${Mu.FAMILY.leaf.program}`));assert(play.indexOf('K:')<play.indexOf('%%MIDI program'),'instruments come after K: so abcjs honours them');
// The diary reader in English and Chinese.
const read=D.read('I was born in a small town. I met Anna at school and we became best friends. My grandmother passed away and I cried. I failed my audition. We argued all year. I gave up piano. I hope to play again. 我考上了大学。我很想念家人。');
assert.deepEqual(read.map(x=>x.type),['growth','friendship','sadness','failure','conflict','pause','hope','success','sadness']);assert.equal(read[1].friend,'Anna');
// Without an AI reader the story still chooses its tree: one it names, else one its shape of life suggests.
assert.equal(D.chooseTree('院子中间有一棵柿子树。').tree,'persimmon');assert.equal(D.chooseTree('The first time I rowed, I fell in. My grandfather passed away and I cried. I missed him and felt alone on the river.').tree,'willow','"first" is not a fir');assert.equal(D.chooseTree('I moved to a new country when I was ten. I learned English. I made friends.').tree,'maple');assert.equal(D.chooseTree('I failed my exam. I argued with my father. I failed again. Then I passed.').tree,'pine');
for(const text of ['','One sentence only.',read.map(x=>x.text).join(' ')]){const c=D.chooseTree(text);assert(M.TREES[c.tree]&&c.treeReason);}
// A tree grown from a story plays the story in order, whichever limb each moment grew on: one moment after another, the ending last.
{const rnd=(()=>{let k=7;return ()=>(k=(k*16807)%2147483647)/2147483647;})(),E=(type,thread,text,extra={})=>({type,thread,text,label:text,intensity:2,bloom:'none',friend:null,...extra});
 const entries=[E('growth','a','one'),E('sadness','b','two'),E('success','a','three'),E('friendship','c','four',{friend:'Maya'}),E('conflict','b','five'),E('pause','a','six'),E('hope','c','seven'),E('friendship','c','eight',{friend:'Maya'}),E('failure','b','nine'),E('leaf','a','ten')];
 const g=M.plant({title:'Order',tree:'oak',music:{key:'Dm',tempo:72,ensemble:'chamber'}}),grown=M.grow(g,entries,{node:null,port:0},rnd),v=M.validate(g),lay2=M.layout(v),sc=Mu.score(v,M.leafSteps(lay2)),bar=text=>sc.notes.get(v.nodes.find(n=>n.note===text).id).at/8;
 assert.equal(grown.count,10);const heard=entries.map(e=>bar(e.text));heard.forEach((b,i)=>{if(i)assert(b>heard[i-1],`"${entries[i].text}" is heard after "${entries[i-1].text}"`);});assert.equal(heard[9],sc.reprise-2,'the ending is the last moment heard');assert.equal(sc.measures,10);
 assert(v.nodes.every(n=>Number.isInteger(n.beat)),'every grown block keeps its place in the story');assert.equal(v.nodes.filter(n=>n.type==='leaf'&&n.label==='Maya').length,1,'a friend who returns is not grown twice');
 const maya=v.nodes.find(n=>n.label==='Maya');assert.equal(sc.notes.get(maya.id).at/8,bar('four'),'a friend sings with the friendship');assert(sc.voices<=4,'short side paths share voices: '+sc.voices);
 // A pause is a phrase that breaks off over a held chord, not two empty bars.
 const pb=bar('six'),pv=sc.parts.find(p=>p.kind==='voice'&&p.bars[pb].some(e=>e.ps)&&p.pre[pb].includes('six'));assert(pv,'the pause is heard');assert(sc.harm[pb][0]&&sc.harm[pb+1][0],'chords under a pause');assert(pv.bars[pb].some(e=>!e.ps)&&pv.bars[pb+1].every(e=>!e.ps),'it breaks off');assert(sc.parts.find(p=>p.kind==='pad').bars[pb].some(e=>e.ps));
 // In a minor key every Voice leaf sings a note of the home chord, so the last chord is clean.
 for(const item of lay2.values())if(item.node.type==='leaf'&&item.tuned?.exact){const n=sc.notes.get(item.node.id).notes[0];assert([0,2,4].includes(((n.p%7)+7)%7),'leaf on the home chord in minor');const ratio=Math.log2(Mu.hz(n.p,n.acc,sc.key)/M.resonance(item,v));assert(Math.abs(ratio-Math.round(ratio))<.01,'a leaf of any size is tuned to its note');}
 // Composed in layers. Arrangement: each thread of the story keeps its own instrument. Melody: the introduction states the theme on the first staff. Counterpoint: a countermelody enters with the second moment,
 // sits under the tune on every half bar, and is never a semitone (in any octave) from a note of the tune that lasts a quarter or more.
 {const strandOf=t=>v.nodes.find(n=>n.note===t).strand;assert.equal(strandOf('one'),strandOf('three'));assert.notEqual(strandOf('one'),strandOf('two'));assert.equal(new Set(entries.map(e=>strandOf(e.text))).size,3);
  const progAt=t=>{const i=sc.notes.get(v.nodes.find(n=>n.note===t).id);return sc.parts[i.voice].prog[i.at/8];};assert.equal(progAt('one'),progAt('three'),'a thread keeps its instrument');assert.notEqual(progAt('one'),progAt('two'));assert.equal(progAt('one'),Mu.leadOf({type:'growth',strand:0},0,'chamber',sc.dark).program);
  assert(sc.parts[0].bars[0].some(e=>e.ps)&&sc.parts[0].pre[0].includes('Theme'),'the introduction states the theme');
  const ctr=sc.parts.find(p=>p.kind==='colour'),sounding=b=>ctr.bars[b].some(e=>e.ps),first=bar('one');assert(!sounding(first)&&sounding(bar('three')),'the countermelody enters after the first moment');assert(!sounding(bar('two')),'leaves a sad tune alone');assert(!sounding(bar('six')),'and rests in a pause');
  const pcs=(P,b,from,to,min)=>{const out=[];let t=0;for(const e of P.bars[b]){if(e.ps&&e.len>=min&&t<to&&t+e.len>from)out.push(...e.ps.map(x=>[(Mu.midi(x.p,x.acc,sc.key)%12+12)%12,Mu.midi(x.p,x.acc,sc.key)+12*P.shift[b]]));t+=e.len;}return out;};
  for(let b=sc.intro;b<sc.coda;b++){let t=0;for(const e of ctr.bars[b]){if(e.ps){const mine=(Mu.midi(e.ps[0].p,e.ps[0].acc,sc.key)%12+12)%12;for(const P of sc.parts.filter(p=>p.kind==='voice'))for(const [pc] of pcs(P,b,t,t+e.len,2))assert(![1,11].includes((pc-mine+12)%12),`countermelody a semitone from the tune in bar ${b+1}`);}t+=e.len;}}}
 // The story's last word ends its limb (no empty fork under it), and the stem had one leader: thread a ended, so nothing forked off for the leaf.
 const lastLeaf=v.nodes.find(n=>n.note==='ten');assert.equal(lastLeaf.type,'leaf');assert(!v.nodes.some(n=>n.type==='branch'&&n.beat===lastLeaf.beat),'the closing leaf sits on the limb itself, with no Turning point made for it');
 // A tree that has ended everywhere can be reopened, and a second story then plays after the first.
 {const sealed=M.plant({tree:'birch'});M.grow(sealed,[E('growth','a','first'),E('leaf','a','last')],{node:null,port:0},rnd);assert.equal(M.freePorts(sealed).length,0);const at=M.reopen(sealed,rnd);assert(at&&!M.occupied(sealed,at.node,at.port));M.grow(sealed,[E('hope','a','again')],at,rnd);const sv=M.validate(sealed),ss=Mu.score(sv,M.leafSteps(M.layout(sv))),when=t=>ss.notes.get(sv.nodes.find(n=>n.note===t).id).at;assert(when('again')>when('last')&&when('last')>when('first'));assert.equal(sv.treeBy,'story');}
 // Who chose the kind of tree: a reader's plan, the person, or nobody yet (then the app fits it). A tree saved before this was recorded keeps any kind but the old default.
 assert.equal(M.plant({tree:'ginkgo'}).treeBy,'story');assert.equal(M.plant({tree:'ginkgo',treeBy:'you'}).treeBy,'you');assert.equal(M.empty().treeBy,'');{const old=JSON.parse(JSON.stringify(M.sample()));delete old.treeBy;assert.equal(M.validate(old).treeBy,'');assert.equal(M.validate({...old,tree:'pine'}).treeBy,'you');}
 // A tree built by hand has no story order, so it still plays from the root outward.
 assert(M.sample().nodes.every(n=>n.beat===null));}
// The offline reader: sentences, whole words, moments, and a plan.
assert.deepEqual(D.split('Mr. Mitty drove on. "Where am I?" he thought. Dr. Renshaw came in! Wolf! Wolf! The boy cried wolf again.'),['Mr. Mitty drove on.','"Where am I?" he thought.','Dr. Renshaw came in! Wolf! Wolf!','The boy cried wolf again.']);
assert.deepEqual(D.split('他说：“我们走吧，天快黑了。”然后他们离开了那个村子。'),['他说：“我们走吧，天快黑了。”','然后他们离开了那个村子。']);
assert.deepEqual(['The winter was bitter and the wind rose.','She sat by the yellow window.','He planted a hundred acorns.','Miss Kinnian came to the lab.','The old man was dead by morning.'].map(D.classify),['growth','growth','growth','growth','sadness'],'whole words: winter is not a win, yellow is not a yell');
assert.equal(D.classify('Now the house was quiet.'),'growth','a Voice leaf needs a first person');assert.equal(D.classify('Today I coach the novices.'),'leaf');
{const long=Array.from({length:40},(_,i)=>i%5===0?`In year ${i} I failed and I cried about it.`:`Then came day number ${i} of the walk.`).join(' '),r=D.read(long);assert(r.length<=18&&r.length>=8,'a long story is gathered into moments: '+r.length);assert(r.some(e=>e.text.includes('day number 1 ')),'no sentence is dropped');
 const st=D.story(long);assert(new Set(st.entries.map(e=>e.thread)).size<=3);assert(Mu.KEYS[st.plan.music.key].minor,'struggle sets a minor key');assert(!Mu.KEYS[D.story('I won the race. We celebrated together. I hope to win again. My friend Anna hugged me.').plan.music.key].minor);}
assert.equal(D.chooseTree('We met at school. His hands were rough like pine bark by then. We laughed. We worked. We ate. Years passed slowly.').tree!=='pine',true,'one passing mention does not name the tree');
// ---- Expression. Each kind of moment has its own pace, loudness and manner, and a phrase is as long as the story needs.
{const rnd=(()=>{let k=5;return ()=>(k=(k*16807)%2147483647)/2147483647;})(),E=(type,thread,text,intensity=2)=>({type,thread,text,label:text,intensity,bloom:'none',friend:null});
 const entries=[E('growth','a','g1'),E('sadness','a','sad'),E('conflict','a','fight',3),E('friendship','a','friend'),E('hope','a','hope'),E('failure','a','fail'),E('pause','a','stop'),E('success','a','win',3),E('growth','a','g2')];
 const make=(music,list=entries)=>{const g=M.plant({title:'Manners',tree:'oak',music:{key:'C',tempo:90,ensemble:'chamber',...music}});M.grow(g,list,{node:null,port:0},rnd);const v=M.validate(g);return {v,sc:Mu.score(v,M.leafSteps(M.layout(v)))};},{v,sc}=make({});
 const at=t=>sc.notes.get(v.nodes.find(n=>n.note===t).id),bar=t=>at(t).at/8,part=k=>sc.parts.find(p=>p.kind===k),sounding=(P,b)=>P.bars[b].some(e=>e.ps),mean=(t,k=0)=>{const b=bar(t)+k;return sc.tempi[b];};
 // Form: four bars to a moment with a feeling in a story of this length, two for a pause; eight in a short story; and as many as you choose.
 assert.equal(sc.per,4);assert.equal(at('sad').bars,4);assert.equal(at('stop').bars,2);assert.equal(at('sad').phrase.length,4);assert(!sc.phraseChosen);
 assert.equal(make({},entries.slice(0,4)).sc.per,8,'a short story has room for eight-bar phrases');{const long=make({phrase:8}),short=make({phrase:2});assert.equal(long.sc.per,8);assert(long.sc.phraseChosen);assert.equal(long.v.music.phrase,8);assert.equal(short.sc.bars,short.sc.intro+2*short.sc.measures+4);assert(long.sc.bars>sc.bars&&sc.bars>short.sc.bars);
  const eight=long.sc.notes.get(long.v.nodes.find(n=>n.note==='win').id);assert.equal(eight.phrase.length,8);assert.deepEqual(long.sc.harm[eight.at/8+4],long.sc.harm[eight.at/8],'in eight bars the opening comes again');}
 assert.equal(M.validate({...v,music:{...v.music,phrase:3}}).music.phrase,undefined);
 // A phrase does not say one rhythm four times: its third bar takes the first one's line in another rhythm.
 {const ph=at('g1').phrase,rhythm=b=>b.map(x=>x.len).join();assert.notEqual(rhythm(ph[0]),rhythm(ph[2]));}
 // One phrase leads into the next: where a phrase ended on a long note, its last beat now steps to the first note of the phrase that follows. A sadness and a failure end where they end.
 {let led=0;const order=[...sc.notes.entries()].filter(([id])=>!['leaf'].includes(v.nodes.find(n=>n.id===id).type)).sort((a,b)=>a[1].at-b[1].at);order.forEach(([id,i],k)=>{const nx=order[k+1];if(!nx)return;const bar=i.phrase.at(-1),a=bar.at(-2),z=bar.at(-1),to=nx[1].notes.find(x=>x.p!==null),type=v.nodes.find(n=>n.id===id).type;
   if(a&&z&&a.len===1&&z.len===1&&to&&Math.abs(to.p-z.p)===1){led++;assert(!['sadness','failure','pause'].includes(type),'no lead-in out of '+type);}});assert(led>=1,'phrases are joined by lead-ins');}
 // Pace: sadness is slower than the tempo, conflict faster, hope gathers speed, failure slows as it goes, a pause holds, and the clock adds up.
 assert(mean('sad')<sc.tempo*.9,'sadness is slower');assert(mean('fight')>sc.tempo*1.05,'conflict presses on');assert(mean('hope',2)>mean('hope')+3,'hope gathers speed');assert(mean('fail',3)<mean('fail')-5,'failure slows');assert(mean('stop',1)<sc.tempo*.75,'a pause is held');assert(mean('win',3)>mean('stop',1)+10,'recover over the next phrase after a pause');
 assert.equal(sc.subTempo.length,sc.bars*16);
 for(let j=1;j<sc.subTempo.length;j++)assert(Math.abs(Math.log(sc.subTempo[j]/sc.subTempo[j-1]))<.0101,'tempo glide at '+j);
 assert(Math.min(...Mu.score({...v,music:{...v.music,tempo:50}}).subTempo)>=40,'even a held pause respects the tempo floor');
 assert(Math.abs(sc.subTempo.reduce((t,v)=>t+15/v,0)-Mu.seconds(sc))<1e-6,'MIDI time agrees with the score');
 assert(new Set(sc.tempi).size>=8,'the tempo is not one number');assert.equal(sc.bpm.length,sc.bars*4);assert.equal(sc.clock.length,sc.bars*4+1);for(let i=1;i<sc.clock.length;i++)assert(sc.clock[i]>sc.clock[i-1]);
 assert(Math.abs(Mu.seconds(sc)-sc.clock.at(-1))<1e-9);for(const b of [0,bar('sad'),bar('fight')+1,sc.coda]){const ms=sc.clock[b*4]*1000;assert(Math.abs(Mu.eighthAt(sc,ms+.001)-b*8)<.01,'the clock finds bar '+(b+1));}assert(Mu.eighthAt(sc,(sc.clock[8]+sc.clock[9])*500)>16&&Mu.eighthAt(sc,(sc.clock[8]+sc.clock[9])*500)<18);
 // The MIDI file carries that pace (many tempo events) and the swell of each moment (expression on every channel); the sheet says in words what the pace does.
 {const mid=Mu.midiFile(sc);let tempos=0,swells=0;for(let i=0;i<mid.length-2;i++){if(mid[i]===255&&mid[i+1]===81&&mid[i+2]===3)tempos++;if((mid[i]&240)===176&&mid[i+1]===11)swells++;}assert(tempos>=sc.bars,'tempo events: '+tempos);assert(swells>sc.bars,'expression events: '+swells);
  const sheet=Mu.abc(v,sc);for(const word of ['meno mosso','agitato','tranquillo','accel.','rit.','più mosso'])assert(sheet.includes(`"^${word}"`),'the sheet says '+word);assert(sheet.includes('"^Sadness: sad"')&&sheet.includes('"^Conflict: fight"'),'and names each kind of moment');}
 // Loudness: hope swells, failure fades.
 assert(sc.swell[(bar('hope')+3)*4+3]>sc.swell[bar('hope')*4]+.2);assert(sc.swell[(bar('fail')+3)*4+3]<sc.swell[bar('fail')*4]-.2);
 // Manner. Sadness: the tune alone (no countermelody), the harmony low, the bass held. Conflict: a hammering bass, short accented figures, a tremolo. Friendship: a second voice in the tune's own rhythm. Hope: the figure climbs and the countermelody comes in halfway.
 // Failure: the last bar is left to the tune and the bass. Success: the harmony is struck again.
 {const ctr=part('colour'),pad=part('pad'),bass=part('bass'),fig=part('harp'),tune=sc.parts[0],top=(P,b)=>Math.max(...P.bars[b].flatMap(e=>e.ps?e.ps.map(x=>x.p):[]));
  for(let k=0;k<4;k++){assert(!sounding(ctr,bar('sad')+k),'sadness is one line');assert.equal(bass.bars[bar('sad')+k].length,sc.harm[bar('sad')+k].length,'and its bass holds');}assert(top(pad,bar('sad'))<top(pad,bar('hope')),'sad harmony lies lower than hopeful harmony');assert.equal(pad.prog[bar('sad')],Mu.ENSEMBLES.chamber.pad.still);
  {const b=bar('fight');assert.equal(pad.prog[b],Mu.ENSEMBLES.chamber.pad.tense);assert(bass.bars[b].length>=8&&bass.bars[b].every(e=>e.st),'the bass hammers in eighths');assert(bass.bars[b].filter(e=>e.accent).length>=2&&fig.bars[b].some(e=>e.accent&&e.st),'with accents across the beat');}
  {const b=bar('friend');for(let k=0;k<4;k++)assert.equal(ctr.bars[b+k].map(e=>e.len).join(),tune.bars[b+k].map(e=>e.len).join(),'a duet in the same rhythm');const gaps=new Set();tune.bars[b].forEach((e,i)=>{const o=ctr.bars[b][i];if(e.ps&&o.ps)gaps.add(((e.ps[0].p-o.ps[0].p)%7+7)%7);});assert([...gaps].every(g=>g===2||g===5),'in thirds and sixths: '+[...gaps]);}
  {const b=bar('hope'),ps=fig.bars[b].filter(e=>e.ps).map(e=>e.ps[0].p);assert(ps.length>=4&&ps.every((p,i)=>!i||p>ps[i-1]),'the figure climbs');assert(!sounding(ctr,b)&&sounding(ctr,b+2),'the countermelody joins halfway');assert.equal(bass.bars[b].length,sc.harm[b].length,'the bass waits');}
  {const b=bar('fail');assert(sounding(pad,b)&&sounding(fig,b)&&!sounding(pad,b+3)&&!sounding(fig,b+3)&&sounding(bass,b+3)&&sounding(tune,b+3),'failure ends bare');}
  {const b=bar('win');assert(pad.bars[b].length>=2&&pad.bars[b][0].accent,'success strikes the harmony again');assert(tune.bars[b].find(e=>e.ps).accent);}
  // No two kinds of moment are accompanied alike.
  const how=t=>{const b=bar(t);return [pad,fig,bass,ctr].map(P=>P.bars[b].map(e=>(e.ps?e.ps.length:0)+'/'+e.len+(e.st?'s':'')+(e.accent?'a':'')+(e.roll?'r':'')).join(' ')).join(' | ')+' | '+pad.prog[b];};assert.equal(new Set(['g1','sad','fight','friend','hope','fail','win'].map(how)).size,7,'each feeling has its own texture');}
 // Harmony: a diminished chord stands on its third, and the flat seventh no longer runs straight into the dominant.
 for(const key of ['C','Am'])for(const kind of Object.keys(Mu.TEMPLATES[Mu.KEYS[key].minor?'minor':'major']))for(const t of Mu.TEMPLATES[Mu.KEYS[key].minor?'minor':'major'][kind]){const seq=t.flat();seq.forEach((c,i)=>assert(!(c==='bVII'&&seq[i+1]==='V'),'bVII to V'));}
 assert.equal(Mu.chordName('iio','Am'),'Bdim/D');assert.equal(Mu.chordRoot('iio','Am'),2);assert.equal(Mu.chordName('V6','C'),'G/B');}
// ---- The ensembles. One story is set for each of them: the same tune, harmony and form, played by different instruments in a different manner.
{const rnd=(()=>{let k=11;return ()=>(k=(k*16807)%2147483647)/2147483647;})(),E=(type,thread,text,intensity=2)=>({type,thread,text,label:text,intensity,bloom:'none',friend:null});
 const entries=[E('growth','a','one'),E('friendship','b','two'),E('success','a','three',3),E('conflict','c','four',3),E('sadness','b','five'),E('pause','a','six'),E('hope','c','seven'),E('success','a','eight'),E('leaf','a','nine')];
 const grown=M.plant({title:'Ensembles',tree:'oak',music:{key:'G',tempo:108,ensemble:'chamber'}});M.grow(grown,entries,{node:null,port:0},rnd);const setFor=id=>{const g=structuredClone(grown);g.music.ensemble=id;const v=M.validate(g);return {v,sc:Mu.score(v,M.leafSteps(M.layout(v)))};};
 const eighths=x=>x.reduce((t,n)=>t+n.len,0),sounding=(P,b)=>P.bars[b].some(e=>e.ps),tracks=mid=>{const out=[];let at=14;while(at<mid.length){const len=(mid[at+4]<<24)|(mid[at+5]<<16)|(mid[at+6]<<8)|mid[at+7],end=at+8+len;let i=at+8,tick=0;const t={ch:-1,on:[],progs:[]};
   while(i<end){let d=0,c;do{c=mid[i++];d=d<<7|c&127;}while(c&128);tick+=d;const st=mid[i++];if(st===255){const n=mid[i+1];i+=2+n;continue;}const kind=st&240;if(kind===192){t.ch=st&15;t.progs.push(mid[i++]);}else{if(kind===144&&mid[i+1]){t.ch=st&15;t.on.push({tick,note:mid[i],vel:mid[i+1]});}i+=2;}}out.push(t);at=end;}return out;};
 // Check the sounding score, engraving and exported attacks at the crest.
 for(const ex of require('../dist/examples.js')){
  let seed=19;
  const design=M.plant(ex.plan);
  M.grow(design,ex.entries,{node:null,port:0},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
  const sc=Mu.score(design),section=sc.sections[sc.dramaturgy.peak],b=section.start+Math.floor(section.bars/2);
  const main=sc.parts[sc.notes.get(section.node).voice],reply=sc.parts.find(p=>p.kind==='colour');
  const pitches=P=>P.bars[b].flatMap(e=>(e.ps||[]).map(x=>Mu.midi(x.p,x.acc,sc.key)+12*P.shift[b]));
  const piano=sc.ensemble==='piano',featured=piano?main:reply;
  const printedBar=id=>Mu.abc(design,sc).split('\n').filter(line=>line.startsWith('[V:'+id+']'))
   [Math.floor(b/4)].split('|')[b%4];
  assert.equal(eighths(featured.bars[b]),8,ex.id);
  if(piano){
   assert(sc.parts.every(p=>p.bars.every((bar,k)=>!sounding(p,k)||p.prog[k]===0)));
   assert(main.bars[b].some(e=>e.ps?.length>1));
   assert.match(printedBar('P1R'),/\[(?:[\^_=]*[a-gA-G][,']*){2,}\]/,'the right-hand chord is engraved at the crest');
  }else{
   assert.notEqual(main.prog[b],reply.prog[b],ex.id+' distinct soloists');
   assert(reply.bars[b].every(e=>!e.ps||e.ps.length===1));
   assert(new Set(pitches(reply)).size>=2,ex.id+' melodic movement');
   const [lo,hi]=Mu.RANGE[reply.prog[b]]||[43,91];
   assert(pitches(reply).every(m=>m>=lo&&m<=hi),ex.id+' playable register');
   if(sc.ensemble==='chamber'&&reply.prog[b]===69){
    assert.notEqual(main.prog[b],69);
    assert.deepEqual(reply.bars[b].map(e=>e.ps?e.len:-e.len),[-2,2,2,2]);
    assert.match(printedBar('Co'),/z2(?:\s*[\^_=]*[a-gA-G][,']*2){3}/,'English horn enters after a beat');
   }
  }
  const exported=tracks(Mu.midiFile(sc,{from:b,to:b}));
  assert(exported.some(t=>t.progs.includes(featured.prog[b])&&
   t.on.map(x=>x.note).sort().join()===pitches(featured).sort().join()),ex.id+' MIDI matches featured notes');
 }
 // Seeking into a sustained chord must start its voices at tick zero.
 const held=Mu.score({...d,music:{...d.music,ensemble:'piano'}});
 const finalTracks=tracks(Mu.midiFile(held,{from:held.bars-1,skip:3.5})).slice(1);
 assert(finalTracks.some(t=>t.on.length),'the held final chord is still audible');
 for(const track of finalTracks)assert(track.on.every(n=>n.tick===0),'no second delay when resuming a held chord');
 const tunes={};
 for(const [id,band]of Object.entries(Mu.ENSEMBLES)){const {v,sc}=setFor(id),part=kind=>sc.parts.find(p=>p.kind===kind),bar=t=>sc.notes.get(v.nodes.find(n=>n.note===t).id).at/8,progAt=t=>{const i=sc.notes.get(v.nodes.find(n=>n.note===t).id);return sc.parts[i.voice].prog[i.at/8];};
  assert.equal(sc.ensemble,id);assert(sc.chosen);assert.equal(v.music.ensembleBy,'story','an ensemble planted with the story is the story\'s');for(const p of sc.parts)p.bars.forEach((b,i)=>assert.equal(eighths(b),8,`${id}: ${p.name} bar ${i+1}`));
  // Each thread has the ensemble's own instrument and keeps it; a Voice leaf has the ensemble's leaf sound.
  assert.equal(progAt('one'),Mu.leadOf({type:'growth',strand:0},0,id,sc.dark).program,id+': the first thread leads');assert(band.leads.some(l=>l.program===progAt('one')));assert.equal(progAt('three'),progAt('one'),id+': a thread keeps its instrument');assert.equal(progAt('two'),Mu.leadOf({type:'growth',strand:1},0,id,sc.dark).program);assert.equal(progAt('nine'),band.leaf.program,id+': the leaf');
  // The tune is the same in every ensemble; only the setting changes.
  tunes[id]=JSON.stringify([...sc.notes.values()].map(i=>[i.notes,i.answer]));assert.deepEqual(sc.harm,setFor('chamber').sc.harm,id+': same harmony');
  // Every note lies within reach of its instrument (a fourth of grace for the odd phrase), and the bass still gives each chord its root.
  for(const P of sc.parts.filter(p=>p.kind==='voice'))P.bars.forEach((b,i)=>{for(const e of b)if(e.ps)for(const x of e.ps){const m=Mu.midi(x.p,x.acc,sc.key)+12*P.shift[i],[lo,hi]=Mu.RANGE[P.prog[i]];assert(m>=lo-5&&m<=hi+5,`${id}: ${Mu.label(x.p,x.acc,sc.key)} (${m}) on program ${P.prog[i]} in bar ${i+1}`);}});
  for(let b=0;b<sc.bars;b++){const first=part('bass').bars[b].find(e=>e.ps);if(first&&sc.harm[b][0])assert.equal((Mu.midi(first.ps[0].p,first.ps[0].acc,sc.key)%12+12)%12,Mu.chordRoot(sc.harm[b][0],sc.key),`${id}: bass root in bar ${b+1}`);}
  /* a band's horns leave the still moments to the held harmony */const covered=part('harp').bars.filter((bar,b)=>bar.some(e=>e.ps)||
   id==='duo'&&sc.parts.some(p=>['colour','voice'].includes(p.kind)&&p.prog[b]===0&&sounding(p,b))||
   id==='piano'&&sc.parts.filter(p=>p.kind==='voice'&&sounding(p,b)).length>=2);
  assert(covered.length>=(id==='band'?sc.bars/3:sc.bars-4),id+': moving figure or independent piano voices');assert.equal(!!band.pad,part('pad').bars.some(b=>b.some(e=>e.ps)),id+': a held harmony only where the ensemble has one');
  // Drums belong to the band and the jazz combo, on the percussion channel, and nothing else plays there.
  const mid=Mu.midiFile(sc),tr=tracks(mid).slice(1),drums=tr.filter(t=>t.ch===9);assert.equal(tr.length,(sc.hands||sc.parts).length);assert.equal(drums.length,band.drums?1:0,id+': drums');assert.equal(!!part('drums'),!!band.drums);
  if(band.drums)assert(drums[0].on.length>20&&drums[0].on.every(n=>[36,37,38,42,44,46,49,51,57].includes(n.note)),id+': only the drums in the sound bank');
  assert.equal(new Set(tr.filter(t=>t.ch!==9&&t.on.length).map(t=>t.ch)).size,tr.filter(t=>t.ch!==9&&t.on.length).length,id+': one channel to a part');
  // Swing delays the second eighth in this mid-tempo jazz arrangement.
  {const off=tr.flatMap(t=>t.on).filter(n=>n.tick<sc.coda*8*240).map(n=>((n.tick%480)+480)%480).filter(x=>x>120&&x<420),late=off.filter(x=>x>300).length;if(off.length)assert(band.swing?late>off.length*.9:late<off.length*.1,id+': swing '+late+'/'+off.length);assert.equal(!!sc.swing,!!band.swing);}
  // The sheet names the ensemble's own parts, and gives drums a percussion staff.
  const full=Mu.abc(v,sc,true);if(id==='piano')assert.match(full,/%%score \{ P1R P1L \} \{ P2R P2L \}/,'a grand staff per pianist');
  else assert(full.includes(`name="${band.bass.name}"`)&&full.includes(`name="${band.fig.name}`),id+': parts are named');assert.equal(/clef=perc/.test(full),!!band.drums);assert(!Mu.playAbc(v,sc).includes('NaN'));
  if(id==='piano')assert(sc.parts.every(p=>p.bars.every((b,i)=>!b.some(e=>e.ps)||p.prog[i]===0)),'a piano piece is all piano');
  if(id==='orchestra'){const b=bar('three');assert(sounding(part('tutti'),b)&&sounding(part('timp'),b)&&sounding(part('double'),b),'horns, timpani and a doubled tune at a strong success');assert(!sounding(part('tutti'),bar('one'))&&!sounding(part('timp'),bar('five')),'and not in an ordinary or a sad moment');assert(sounding(part('timp'),sc.bars-1),'timpani on the last chord');}
  if(id==='band'){const b=bar('three'),dr=part('drums');assert(dr.bars[b].length>4,'a march on the snare in success');assert(!sounding(dr,bar('five')),'no drums in sadness');assert(part('bass').prog[b]===58);assert(part('harp').bars[b].every((e,j)=>!!e.ps===!!(j%2)),'horns after the beat');}
  if(id==='jazz'){const b=bar('one'),bs=part('bass').bars[b];assert(bs.every(e=>e.len===2),'the bass walks in quarters');assert(new Set(bs.map(e=>e.ps[0].p)).size>=Math.min(3,bs.length),'and keeps moving');assert(part('harp').bars[b].flatMap(e=>e.ps||[]).length>=3,'the piano comps in chords');assert.equal(part('drums').prog[bar('five')],40,'brushes where the moment is still');}
  if(id==='quartet')assert(sc.parts.filter(p=>p.bars.some(b=>b.some(e=>e.ps))).every(p=>p.prog.every((g,i)=>!sounding(p,i)||[40,41,42,44].includes(g))),'a quartet is strings only');}
 assert.equal(new Set(Object.values(tunes)).size,1,'the tune itself does not depend on the ensemble');
 // Chosen and kept: an ensemble you pick is yours and survives saving; an unknown one is dropped; a tree saved for solo piano keeps its piano; with none, the tree chooses and is not marked as chosen.
 {const {v}=setFor('jazz');v.music.ensembleBy='you';assert.equal(M.validate(v).music.ensemble,'jazz');assert.equal(M.validate(v).music.ensembleBy,'you');v.music.ensemble='kazoo';assert.equal(M.validate(v).music.ensemble,undefined);
  const old=structuredClone(v);delete old.music.ensemble;old.music.program=0;assert.equal(Mu.settings(old).ensemble,'piano');assert.equal(M.validate(old).music.ensemble,'piano');old.music.program=-1;assert(!Mu.settings(old).chosen&&Mu.ENSEMBLES[Mu.settings(old).ensemble]);assert.equal(M.validate(old).music.ensemble,undefined);}
 // The tree chooses by its story: a short, slow, dark one is for a quartet or a piano; a fast, bright, winning one for a band; the choice is the same every time; and every ensemble is some story's choice.
 {const grow=(list,tree,key,tempo,title='T')=>{const g=M.plant({title,tree,music:{key,tempo}});M.grow(g,list,{node:null,port:0},rnd);return M.validate(g);},fit=d=>Mu.fitEnsemble(d);
  const sad=grow([E('growth','a','a'),E('sadness','a','b'),E('failure','a','c'),E('sadness','b','d'),E('pause','a','e'),E('sadness','a','f'),E('hope','a','g'),E('sadness','b','h'),E('failure','a','i')],'willow','Dm',60);assert.equal(fit(sad),'quartet');assert.equal(Mu.score(sad).ensemble,'quartet');assert(!Mu.score(sad).chosen);
  const won=grow([E('growth','a','a'),E('success','a','b',3),E('success','b','c'),E('conflict','a','d'),E('success','a','e',3),E('friendship','b','f'),E('success','a','g',3),E('success','a','h'),E('hope','a','i')],'pine','D',112);assert.equal(fit(won),'band');assert.equal(fit(won),fit(structuredClone(won)));
  {const cn=grow([E('growth','a','小时候'),E('friendship','a','外公'),E('sadness','a','离别'),E('hope','a','回家')],'apple','G',76,'院子');assert.equal(fit(cn),'silk','a story told in Chinese is set for silk and bamboo');}
  assert(Mu.ENSEMBLES[fit(grow([E('growth','a','a'),E('friendship','a','b'),E('hope','a','c')],'birch','F',72))]);
  const all=new Set();for(const tree of Object.keys(M.TREES))for(const [key,tempo]of [['C',72],['G',112],['Am',60],['Dm',96]])for(const list of [entries,entries.slice(0,4),[...entries,...entries.map(e=>({...e,text:e.text+'2',label:e.text+'2'}))].filter(e=>e.type!=='leaf'),entries.map(e=>({...e,type:e.type==='leaf'?'leaf':'sadness'})),entries.map((e,i)=>({...e,type:e.type==='leaf'?'leaf':i%2?'success':'failure'})),/* a long struggle at full strength */Array.from({length:18},(_,i)=>E(i%3?'conflict':'growth','abcd'[i%4],'w'+i,3))])all.add(fit(grow(list,tree,key,tempo,tree+key)));
  assert(all.size>=8,'the trees spread over the ensembles: '+[...all].join(' '));assert.equal(Object.keys(Mu.ENSEMBLES).length,11);}
 // What the story is about decides before the shape of the tree does: a city story and a village story get different ensembles, a story in Chinese is for silk and bamboo, and it is the same every time.
 {const tell=(sentences,tree='oak',key='C',tempo=88)=>{const g=M.plant({title:'T',tree,music:{key,tempo}});M.grow(g,sentences.map((s,i)=>({type:['growth','friendship','hope','success'][i%4],thread:'a',text:s,label:s.slice(0,20),intensity:2,bloom:'none',friend:null})),{node:null,port:0},rnd);return M.validate(g);};
  const city=tell(['I grew up in the city, in an apartment over a bar.','The subway ran under our street all night.','Downtown was neon and taxis.','I left the city and came back.']),farm=tell(['I grew up on a farm outside the village.','We brought the harvest in from the fields.','The cow knew my voice.','I left the village and came back.']);
  assert(['jazz','song'].includes(Mu.fitEnsemble(city)),'a city story: '+Mu.fitEnsemble(city));assert.equal(Mu.fitEnsemble(farm),'folk','a village story');assert.notEqual(Mu.fitEnsemble(city),Mu.fitEnsemble(farm));
  assert.equal(Mu.fitEnsemble(tell(['我在城市里长大。','地铁从楼下经过。','我离开了，又回来了。','我们一家人吃饭。'])),'silk','a Chinese story is for silk and bamboo even in a city');
  {const loss=tell(['My grandmother died in the hospital.','The funeral was in the rain.','I stood at the grave.','Grief stayed all winter.'],'oak','Dm',60);loss.nodes.forEach(n=>{if(n.type!=='leaf'&&n.type!=='branch')n.type='sadness';});assert(['quartet','piano'].includes(Mu.fitEnsemble(loss)),'a death is for a quartet or a piano: '+Mu.fitEnsemble(loss));}
  // A dark story gives its first thread the darkest lead of its ensemble; a bright story the brightest.
  const sad=tell(['a','b','c','d']);sad.nodes.forEach(n=>{if(n.type!=='leaf')n.type='sadness';});assert(Mu.settings(sad).dark&&!Mu.settings(farm).dark);
  assert.equal(Mu.leadOf({type:'growth'},0,'chamber',true).name,'Cello');assert.equal(Mu.leadOf({type:'growth'},0,'chamber',false).name,'Flute');for(const dark of [true,false])assert(![56,57].includes(Mu.leadOf({type:'growth'},0,'band',dark).program),'unprompted brass stays out of the lead');assert.equal(Mu.leadOf({type:'growth'},0,'silk',true).name,'Erhu');
  sad.music.ensemble='chamber';farm.music.ensemble='chamber';const first=d=>{const s=Mu.score(d),i=s.notes.get(d.nodes[0].id);return s.parts[i.voice].prog[i.at/8];};assert.notEqual(first(sad),first(farm),'the same ensemble opens on a different instrument for a sad story');}
 // A story about making music is set for the ensemble it names; any other leaves the choice open.
 assert.equal(D.chooseEnsemble('I joined the jazz band in ninth grade. I played vibraphone in the jazz combo every Friday. We lost the competition. We played again.'),'jazz');assert.equal(D.chooseEnsemble('我从小学钢琴。'),'piano');assert.equal(D.chooseEnsemble('I walked past a piano once on my way to the harbour. Then I went to school in the next town over. I failed my first exam and felt ashamed. I tried again the following spring. I passed, and my mother cried.'),null,'one passing mention does not choose');
 // The instrument a story names leads it: the erhu in a story about learning the erhu, though the story is bright and the erhu is the ensemble's darkest voice.
 {const d={title:'院子',music:{ensemble:'silk'},nodes:[{type:'growth',label:'跟外公学二胡',note:'外公教我拉二胡'}]};assert.equal(Mu.namedLead(d,'silk'),110);assert.equal(Mu.leadOf({type:'growth',strand:0},0,'silk',false,110).name,'Erhu');assert.equal(Mu.leadOf({type:'growth',strand:0},0,'silk',false,null).name,'Yangqin');assert.equal(Mu.namedLead({title:'x',nodes:[]},'silk'),null);assert.equal(D.chooseEnsemble('外公教我拉二胡，我每天练二胡。'),'silk');}
 assert.equal(D.chooseEnsemble('We played a violin and piano duet.'),'duo');
 assert.equal(D.story('I played the violin with my sister. She played the cello. Our duet won a prize. I hope to play again.').plan.music.ensemble,'trio');assert.equal(D.story('I was born in a small town. I failed my exam. I passed at last.').plan.music.ensemble,undefined);}
console.log('PASS music: phrases of four and eight bars, tempo that breathes, a manner for each feeling, harmony, ensemble, variations, edits, tuned leaves, ABC, MIDI; story order, pauses; diary reader; eleven ensembles, registers, drums, swing, how one is chosen');

// A complete dramatic argument changes the composition's form and orchestration, even when the event labels are identical.
{
 const roles=['setup','desire','pressure','turn','consequence','resolution'],tensions=[.15,.4,.7,.98,.3,.2];
 const make=()=>({title:'The bridge we chose to rebuild',music:{key:'D',tempo:88,ensemble:'orchestra',composition:{identity:'Trust is rebuilt through shared work',gesture:'rising',development:'A climbing wish is fragmented under pressure, then returns quietly.',ending:'transformed'}},analysis:{centralIdea:'Trust is rebuilt through shared work',desire:'To return home together',motifs:[{image:'bridge',meaning:'connection'}]},nodes:roles.map((role,i)=>({id:'event'+i,parent:i?'event'+(i-1):null,port:0,beat:i,strand:0,type:'growth',label:role,note:'We remember '+role,intensity:i===3?3:2,role,tension:tensions[i],bloom:'none'}))});
 const d=make(),s=Mu.score(d),active=(kind,b)=>s.parts.find(p=>p.kind===kind)?.bars[b].some(e=>e.ps),count=b=>s.parts.filter(p=>p.kind!=='voice'&&p.bars[b].some(e=>e.ps)).length;
 assert(s.dramaturgy.active);assert.equal(s.dramaturgy.peak,3);assert.equal(s.dramaturgy.centralIdea,d.analysis.centralIdea);assert.equal(s.dramaturgy.gesture,'rising');
 assert.deepEqual(s.sections.map(x=>x.role),roles);assert.equal(s.spans[0],4);assert.equal(s.spans[3],16);assert.equal(s.spans[4],4);
 assert(s.periods.every(p=>p.bars>=8&&p.bars<=16));
 assert.equal(s.periods.reduce((a,p)=>a+p.bars,0),s.reprise-s.intro);
 assert(count(0)>=2&&count(1)>=2,'the theme begins with harmonic support');
 for(const [type,ensemble,expected] of [['sadness','piano','unfold'],['conflict','band','attack'],['growth','jazz','pulse']]){
  const story=make();story.music.ensemble=ensemble;story.music.tempo=100;story.nodes[0].type=type;story.nodes[0].intensity=2;
  story.title='Trumpet';const piece=Mu.score(story);assert.equal(piece.opening,expected);
  for(let b=0;b<2;b++)assert(piece.parts.some(p=>p.kind!=='voice'&&p.bars[b].some(e=>e.ps)),'accompanied opening');
  if(ensemble!=='piano'){
   assert.equal(piece.parts[0].prog[0],56,'explicit trumpet preserved');
   for(let b=0;b<piece.bars;b++)if(piece.parts.some(p=>p.kind==='voice'&&p.prog[b]===56&&p.bars[b].some(e=>e.ps)))
    assert(piece.parts.filter(p=>p.kind!=='voice'&&p.bars[b].some(e=>e.ps)).length>=2,'brass supported in bar '+b);
  }
 }
 for(const x of [0,.5,4/3,6.4,10.5,s.total-1/3]){
  assert(Math.abs(Mu.eighthAt(s,1000*Mu.secondsAt(s,x))-x)<1e-7,'seek and playback clocks invert at '+x);
 }
 assert.equal(s.subClock.length,s.bars*16+1);
 const turn=s.sections[3],crest=turn.start+turn.bars/2;assert(count(crest)>count(s.starts[0])+2,'the dramatic turn earns a fuller orchestration');
 assert(active('tutti',crest)&&active('timp',crest)&&active('double',crest),'the climax uses the whole orchestra');
 assert(s.parts.find(p=>p.kind==='tutti').bars.filter(b=>b.some(e=>e.ps)).length<=2,'orchestral weight is reserved for one high point');
 assert.equal(s.parts[0].bars[crest-1].at(-1).ps,null,'space before the arrival');
 assert(s.parts[0].bars[crest][0].accent,'theme projects at the peak');
 const jazz=make();jazz.music.ensemble='jazz';jazz.music.tempo=110;
 const pulse=Mu.score(jazz);
 assert.equal(pulse.opening,'pulse');
 const faster=Mu.score({...jazz,music:{...jazz.music,tempo:140}});
 assert(Mu.performed(faster,1)>1&&Mu.performed(faster,1)<Mu.performed(pulse,1),'swing lightens at a faster tempo');
 for(const time of [0,2,4,6,8])assert.equal(Mu.performed(pulse,time),time,'swing leaves beats fixed');
 assert.equal(Mu.performed(s,1),1,'straight eighths are unchanged');
 for(let i=1;i<=32;i++)assert(Mu.performed(pulse,i/4)>Mu.performed(pulse,(i-1)/4),'subdivisions stay ordered');
 for(const key of Object.keys(Mu.KEYS)){
  const arrangement=Mu.score({...jazz,music:{...jazz.music,key}});
  const comp=arrangement.parts.find(p=>p.kind==='harp');
  let chords=0;
  for(const [b,bar] of comp.bars.entries())for(const e of bar)if(e.ps?.length===3){
   const notes=e.ps.map(x=>Mu.midi(x.p,x.acc,key)+12*comp.shift[b]);
   assert(new Set(notes).size===3&&Math.max(...notes)-Math.min(...notes)<=12,key+' jazz chords fit a hand');
   chords++;
  }
  assert(chords>0,key+' includes piano chords');
 }
 for(const kind of ['bass','drums','harp'])assert(pulse.parts.find(p=>p.kind===kind).bars[0].some(e=>e.ps),'swing entrance includes '+kind);
 const resolved=make();resolved.music.composition.ending='resolved';
 const reply=Mu.score(resolved);
 const peakHarmony=s.harm.slice(s.starts[3],s.starts[3]+16);
 assert.equal(new Set([0,4,8,12].map(k=>JSON.stringify(peakHarmony.slice(k,k+4)))).size,4,'a 16-bar turn develops the progression');
 assert(peakHarmony.flat().includes('V7/IV'),'the bridge tonicizes the subdominant');
 assert.equal(s.notes.get('event3').phrase.length,16);
 assert.deepEqual(s.harm.slice(s.reprise),reply.harm.slice(reply.reprise),'the reprise keeps its chords');
 assert.notDeepEqual(s.parts[0].bars[s.reprise+1],reply.parts[0].bars[reply.reprise+1]);
 const after=s.notes.get('event4').phrase.at(-1);assert.notEqual(after.at(-1).p,null,'the consequence leads directly into the resolution');
 assert.equal(s.sections[2].motif,'fragment');assert.equal(s.sections[5].motif,'return');assert.deepEqual(s.notes.get('event5').notes.map(n=>n.len),s.theme.map(n=>n[1]),'the resolution recognizably remembers the theme');
 for(const P of s.parts)P.bars.forEach((b,i)=>assert.equal(eighths(b),8,`${P.name}: narrative bar ${i}`));
 const rebuilt=make();rebuilt.nodes.forEach((n,i)=>{n.id='new'+i;n.parent=i?'new'+(i-1):null;});const again=Mu.score(rebuilt);
 assert.deepEqual([...s.notes.values()].map(x=>x.phrase),[...again.notes.values()].map(x=>x.phrase),'tree rebuilding does not randomize the composition');assert.deepEqual(s.harm,again.harm);
 const shifted=make();shifted.nodes[1].tension=1;const other=Mu.score(shifted);assert.equal(other.dramaturgy.peak,1,'the stated dramatic pressure, not event index or loudness, places the climax');
 const fixed=make();fixed.music.phrase=4;assert(Mu.score(fixed).spans.every(n=>n===4),'the musician can override adaptive form');
 const edited=make();edited.nodes[0].notes=[{p:2,acc:0,len:3},{p:4,acc:0,len:1},{p:1,acc:0,len:4}];assert.deepEqual(Mu.score(edited).notes.get('event0').notes,edited.nodes[0].notes,'written notes remain authoritative');
 const fallen=make();fallen.music.composition.gesture='falling';assert.notDeepEqual(Mu.settings(fallen).theme,Mu.settings(d).theme,'a different musical gesture changes the motif');
 for(const gesture of ['rising','falling','circling','hesitant','leaping','rocking','marching']){const v=make();v.music.composition.gesture=gesture;assert(Mu.validTheme(Mu.settings(v).theme));}
 // Give the same conflict to different tunes. Count timing alone, so
 // transposition, register, rests and orchestration cannot pass this check.
 const runs=new Set();
 for(const gesture of ['rising','falling','circling','hesitant','leaping','rocking','marching']){
  const story=make();story.nodes[3].type='conflict';story.music.ensemble='chamber';
  story.music.composition.gesture=gesture;
  const piece=Mu.score(story),turn=piece.sections[3],lead=piece.parts[piece.notes.get(turn.node).voice];
  for(const bar of lead.bars.slice(turn.start,turn.start+turn.bars)){
   assert.equal(eighths(bar),8);
   if(bar.some(e=>e.len===.5)&&bar.some(e=>e.len>=1))runs.add(bar.map(e=>e.len).join());
  }
 }
 assert(runs.size>=7,'conflict passages develop the rhythms of their different themes');
 const open=make();open.music.composition.ending='open';const os=Mu.score(open),last=os.parts[0].bars.at(-1)[0];assert.equal((last.ps[0].p%7+7)%7,4,'an open ending rests on the fifth');assert(!last.ferm);
 const quartet=make();quartet.music.ensemble='quartet';quartet.nodes.forEach(n=>{n.strand=3;});const qs=Mu.score(quartet);for(let b=0;b<qs.bars;b++)for(const prog of [41,42])assert(qs.parts.filter(P=>P.prog[b]===prog&&P.bars[b].some(e=>e.ps)).length<=1,'one viola or cello player has only one independent line');
 const junction=make();junction.nodes[3].type='branch';const js=Mu.score(junction);assert.equal(js.dramaturgy.peak,3);assert.equal(js.spans[3],16,'a narratively important turning point gets musical space');
 assert(!Mu.abc(d,s).includes('NaN')&&!Mu.playAbc(d,s).includes('NaN'));assert(Mu.midiFile(s).length>1000);
 console.log('PASS narrative composition: dramatic form, semantic motifs, earned climax, orchestral space, phrase breaths, stable rebuilding, musician overrides');
}
