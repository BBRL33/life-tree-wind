/* A life tree read as a piece of music. Roots → tips is time: each block is one two-bar phrase in 4/4, and every fork adds a voice.
   One theme runs through the piece; each block develops it by meaning (bar one) and answers it (bar two) over a planned chord
   progression, and a small ensemble accompanies: strings, harp, bass and a colour instrument. An introduction and a closing cadence frame it. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TreeMusic=api;})(typeof self!=='undefined'?self:this,function(){
'use strict';
const LET='CDEFGAB',MAJ=[0,2,4,5,7,9,11],MIN=[0,2,3,5,7,8,10],mod7=n=>(n%7+7)%7;
// Minor keys use their relative major's signature; the scale steps then fall on natural minor.
const KEYS={C:{midi:60,letter:0,sig:{}},G:{midi:55,letter:4,sig:{F:1}},D:{midi:62,letter:1,sig:{F:1,C:1}},A:{midi:57,letter:5,sig:{F:1,C:1,G:1}},F:{midi:65,letter:3,sig:{B:-1}},Bb:{midi:58,letter:6,sig:{B:-1,E:-1}},Eb:{midi:63,letter:2,sig:{B:-1,E:-1,A:-1}},
 Am:{midi:57,letter:5,sig:{},minor:true},Em:{midi:64,letter:2,sig:{F:1},minor:true},Bm:{midi:59,letter:6,sig:{F:1,C:1},minor:true},Dm:{midi:62,letter:1,sig:{B:-1},minor:true},Gm:{midi:55,letter:4,sig:{B:-1,E:-1},minor:true},Cm:{midi:60,letter:0,sig:{B:-1,E:-1,A:-1},minor:true}};
const keyName=k=>k.endsWith('m')?k.slice(0,-1).replace('b','♭')+' minor':k.replace('b','♭')+' major';
// -1 = ensemble: every block's phrase is played by the instrument of its meaning.
const INSTRUMENTS={'-1':'Ensemble · by meaning',73:'Flute',0:'Piano',46:'Harp',48:'Strings',52:'Choir',12:'Marimba'};
// oct: the instrument sounds that many octaves from where its line is written.
const FAMILY={growth:{program:73,name:'Flute'},success:{program:56,name:'Trumpet'},failure:{program:42,name:'Cello',oct:-1},conflict:{program:45,name:'Pizzicato strings'},sadness:{program:69,name:'English horn'},friendship:{program:71,name:'Clarinet'},hope:{program:40,name:'Violin'},branch:{program:60,name:'Horn',oct:-1},leaf:{program:75,name:'Pan flute'},pause:{program:73,name:'Silence'}};
const CUE={0:'Pno.',8:'Cel.',12:'Mar.',24:'Gtr.',40:'Vln.',41:'Vla.',42:'Vc.',43:'arco',44:'trem.',45:'pizz.',46:'Hp.',48:'arco',49:'arco',52:'Choir',56:'Tpt.',60:'Hn.',69:'E.H.',71:'Cl.',73:'Fl.',75:'Pan fl.'};
// Chords as scale degrees: root, an optional seventh, and the degrees a chord alters (a borrowed iv flattens the sixth degree).
const CHORDS={major:{I:{root:0},ii:{root:1},iii:{root:2},IV:{root:3},V:{root:4},vi:{root:5},viio:{root:6},V7:{root:4,seventh:true},iv:{root:3,alter:{5:-1}},bVII:{root:6,alter:{6:-1}},'V7/V':{root:1,seventh:true,alter:{3:1}},'V7/vi':{root:2,seventh:true,alter:{4:1}},'V7/IV':{root:0,seventh:true,alter:{6:-1}}},
 minor:{i:{root:0},iio:{root:1},III:{root:2},iv:{root:3},v:{root:4},V:{root:4,alter:{6:1}},V7:{root:4,seventh:true,alter:{6:1}},VI:{root:5},VII:{root:6},viio:{root:6,alter:{6:1}},'V7/III':{root:6,seventh:true},'V7/iv':{root:0,seventh:true,alter:{2:1}}}};
// What each moment's two bars may do harmonically: [bar one, bar two], one or two chords a bar. Success closes with a full cadence,
// failure with a deceptive one, conflict leans on borrowed dominants, hope stops on the dominant, and so on.
const TEMPLATES={major:{growth:[[['I'],['IV']],[['I'],['V']],[['vi'],['IV']],[['I','vi'],['IV','V']],[['IV'],['I']],[['ii'],['V']]],
  success:[[['IV','V7'],['I']],[['ii','V7'],['I']],[['I','IV'],['V7','I']],[['V7'],['I']]],failure:[[['V7'],['vi']],[['ii','V7'],['vi']],[['IV'],['iv']],[['vi'],['ii']]],
  conflict:[[['V7/vi'],['vi']],[['vi','V7/V'],['V']],[['V7/V'],['V7']],[['ii','V7/vi'],['vi']]],sadness:[[['vi'],['iv']],[['vi'],['iii']],[['IV','iv'],['I']],[['vi','IV'],['ii']]],
  friendship:[[['I'],['IV']],[['IV'],['I']],[['I','vi'],['IV','I']],[['IV','V'],['I']]],hope:[[['IV'],['V']],[['ii'],['V7']],[['I','IV'],['V']],[['bVII'],['V']]],
  branch:[[['V7/V'],['V']],[['V7/IV'],['IV']],[['bVII'],['IV']]],leaf:[[['I'],['I']]],safe:[[['I'],['I']],[['I'],['IV']],[['vi'],['IV']],[['IV'],['I']],[['I'],['vi']]]},
 minor:{growth:[[['i'],['iv']],[['i'],['VII']],[['VI'],['III']],[['i','VI'],['iv','V']],[['III'],['VII']]],
  success:[[['VI','VII'],['III']],[['iv','V7'],['i']],[['VII'],['III']],[['III'],['VI']]],failure:[[['V7'],['VI']],[['iio','V7'],['VI']],[['iv'],['v']],[['i'],['iv']]],
  conflict:[[['viio'],['i']],[['V7/iv'],['iv']],[['iio'],['V7']],[['i','viio'],['V7']]],sadness:[[['i'],['iv']],[['iv'],['i']],[['VI'],['iio']],[['i','VI'],['iv']]],
  friendship:[[['VI'],['III']],[['III'],['VI']],[['i','III'],['VI','VII']]],hope:[[['VII'],['III']],[['VI'],['VII']],[['iv'],['VII']],[['V7/III'],['III']]],
  branch:[[['V7/iv'],['iv']],[['VII'],['VI']],[['V7/III'],['III']]],leaf:[[['i'],['i']]],safe:[[['i'],['i']],[['i'],['iv']],[['VI'],['iv']],[['iv'],['i']],[['i'],['VI']]]}};
// How well one chord leads to the next: dominants want to resolve, pre-dominants want a dominant, and standing still is dull.
const ROLE={I:'T',i:'T',vi:'T',VI:'T',iii:'T',III:'T',ii:'P',iio:'P',IV:'P',iv:'P',bVII:'P',VII:'P'},role=name=>ROLE[name]||'D';
function flow(a,b){if(!a||!b)return 0;if(a===b)return -2;const x=role(a),y=role(b);return x==='D'?(y==='T'?3:y==='P'?-3:0):x==='P'?(y==='D'?3:1):1;}
const INTRO=2,PER=2,LEVEL={1:.56,2:.72,3:.9},MOOD={sadness:.85,failure:.85,success:1.06,conflict:.95,leaf:.8};
// Fallback motifs: [scale step from the incoming note, length in eighths, optional accidental]. Each sums to one measure.
const MOTIFS={growth:[[[0,2],[1,2],[2,2],[3,2]],[[0,3],[1,1],[2,2],[4,2]]],success:[[[0,2],[2,1],[4,1],[7,4]],[[0,1],[2,1],[4,2],[5,1],[4,3]]],failure:[[[0,2],[-1,2],[-3,2],[-4,2]],[[2,2],[0,1],[-1,1],[-3,4]]],
 conflict:[[[0,3],[3,1,1],[1,2],[-1,1],[0,1,1]],[[0,1],[4,1],[0,1],[3,1,1],[1,2],[-1,2]]],sadness:[[[0,4],[-1,2],[-2,2]],[[2,2],[1,2],[-1,4]]],friendship:[[[0,2],[2,2],[1,2],[2,2]],[[0,1],[1,1],[2,2],[4,2],[2,2]]],
 branch:[[[0,2],[2,2],[4,4]]],hope:[[[-1,2],[1,2],[3,3],[2,1]],[[-2,2],[0,1],[2,1],[4,4]]],pause:[[[null,8]]],leaf:[[[0,8]]]};
const THEMES=[[[0,2],[1,1],[2,1],[4,2],[2,2]],[[0,3],[2,1],[1,2],[4,2]],[[0,1],[2,1],[4,2],[3,2],[1,2]],[[4,2],[2,1],[1,1],[0,4]]];
function rng(text){let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);return ()=>{h=Math.imul(h^h>>>15,2246822507);h=Math.imul(h^h>>>13,3266489909);return ((h^=h>>>16)>>>0)/4294967296;};}
const outputs=type=>type==='leaf'||type==='pause'?0:type==='friendship'||type==='branch'?2:1;
function validTheme(t){return Array.isArray(t)&&t.length>=2&&t.length<=8&&t.every(x=>Array.isArray(x)&&Number.isInteger(x[0])&&x[0]>=-4&&x[0]<=7&&Number.isInteger(x[1])&&x[1]>=1&&x[1]<=6)&&t.reduce((s,x)=>s+x[1],0)===8;}
function settings(design){const m=design.music||{},program=Number(m.program);return {key:KEYS[m.key]?m.key:'C',tempo:Math.min(140,Math.max(50,Number(m.tempo)||84)),program:INSTRUMENTS[program]!==undefined&&m.program!==undefined&&m.program!==null?program:-1,theme:validTheme(m.theme)?m.theme.map(x=>[x[0],x[1]]):THEMES[Math.floor(rng(String(design.title||''))()*THEMES.length)]};}
function validNotes(notes){return Array.isArray(notes)&&notes.length>0&&notes.length<=8&&notes.every(n=>n&&(n.p===null||Number.isInteger(n.p)&&n.p>=-10&&n.p<=17)&&[-1,0,1].includes(n.acc)&&Number.isInteger(n.len)&&n.len>=1&&n.len<=8)&&notes.reduce((t,n)=>t+n.len,0)===8;}
// Trim or pad a measure to exactly 8 eighths.
function fit(notes){const out=[];let t=0;for(const n of notes){if(t>=8)break;const len=Math.min(n.len,8-t);if(len>0){out.push({p:n.p,acc:n.p===null?0:n.acc||0,len});t+=len;}}if(t<8)out.push({p:null,acc:0,len:8-t});return out;}
const modeOf=key=>KEYS[key].minor?'minor':'major',home=key=>KEYS[key].minor?'i':'I';
function chordDef(name,key){return CHORDS[modeOf(key)][name];}
function chordTones(name,key){const c=chordDef(name,key);return c?[0,2,4,...(c.seventh?[6]:[])].map(i=>mod7(c.root+i)):null;}
function snap(step,tones){if(!tones)return step;for(let d=0;d<4;d++)for(const s of [step-d,step+d])if(tones.includes(mod7(s)))return s;return step;}
function lastPitch(notes){for(let i=notes.length-1;i>=0;i--)if(notes[i].p!==null)return notes[i].p;return null;}
// Thematic development: the same theme, transformed by what the moment meant.
function develop(type,theme,r){const T=theme.map(([s,l])=>[s,l]),shift=(m,k)=>m.map(([s,l,a])=>[s===null?null:s+k,l,a]),pick=list=>list[Math.floor(r()*list.length)];
 const half=()=>{const out=[];let t=0;for(const [s,l]of T){if(t>=4)break;const len=Math.min(l,4-t);out.push([s,len]);t+=len;}if(t<4)out.push([out[out.length-1][0],4-t]);return out;};
 switch(type){
  case 'growth':return shift(T,pick([0,1,2]));                                        // statement, sequenced upward
  case 'success':return shift(T,pick([2,4]));                                         // raised
  case 'failure':return shift(T.map(([s,l])=>[-s,l]),pick([0,-1]));                  // inverted: it falls
  case 'conflict':{const h=half();return [[null,1],...h,...shift(h,1).map((x,i)=>i?x:[x[0],x[1],1])];} // fragmented, syncopated, sharpened
  case 'sadness':{const out=[];let t=0;for(const [s,l]of T){if(t>=8)break;out.push([s-1,Math.min(l*2,8-t)]);t+=l*2;}return out;} // augmented: slower, lower
  case 'branch':return T;                                                           // the theme, as a new voice begins
  case 'friendship':return shift(T,2);                                                // a third above
  case 'hope':{const steps=T.map(x=>x[0]).reverse();return T.map(([,l],i)=>[steps[i]+1,l]);} // retrograde, rising
  case 'leaf':return [[0,8]];default:return [[null,8]];}}
const chordAt=(bar,pos)=>bar.length>1&&pos>=4?bar[1]:bar[0],alterOf=(name,key)=>chordDef(name,key)?.alter||{};
// A melody note against the harmony: strong beats land on chord tones, and a degree the chord alters is altered in the melody too.
// A note held for a beat or more never sits a semitone from a chord tone; quicker notes may pass through.
function colour(note,pos,bar,key,strong){const name=chordAt(bar,pos);if(note.p===null||!name)return note;const tones=chordTones(name,key),alter=alterOf(name,key),pc=p=>midi(p,alter[mod7(p)]||0,key)%12;
 if(!note.acc&&!strong&&note.len>1&&!tones.includes(mod7(note.p))){const mine=pc(note.p);strong=tones.some(c=>[1,11].includes((pc(c)-mine+12)%12));}
 if(strong&&!note.acc)note.p=snap(note.p,tones);if(!note.acc)note.acc=alter[mod7(note.p)]||0;return note;}
function inRange(notes){const ps=notes.filter(x=>x.p!==null).map(x=>x.p);if(!ps.length)return notes;let k=0;while(Math.max(...ps)+k>12)k-=7;while(Math.min(...ps)+k<-5)k+=7;if(k)for(const x of notes)if(x.p!==null)x.p+=k;return notes;}
// Bar one of a block: the theme developed by the block's meaning (or a stock motif), starting from the note the voice arrived on.
function motif(n,anchor,bar,s){const r=rng(n.id+':'+(n.seed||0)),useTheme=r()<.75&&n.type!=='pause'&&n.type!=='leaf',m=useTheme?develop(n.type,s.theme,r):MOTIFS[n.type][Math.floor(r()*MOTIFS[n.type].length)],steps=m.filter(x=>x[0]!==null).map(x=>x[0]);let a=anchor;if(steps.length){while(a+Math.max(...steps)>11)a-=7;while(a+Math.min(...steps)<-3)a+=7;}
 const own=n.type==='leaf'?[home(s.key)]:bar;let pos=0;
 return fit(m.map(([d,len])=>{const note=colour({p:d===null?null:a+d,acc:0,len},pos,own,s.key,pos===0||pos===4||n.type==='leaf');pos+=len;return note;}));}
// A voice that is not leading its moment keeps to half notes (what its motif plays on the two strong beats), so the leading voice stays clear.
function broaden(notes){const at=k=>{let pos=0;for(const x of notes){if(k<pos+x.len)return x;pos+=x.len;}return notes[notes.length-1];},a=at(0),b=at(4);return a===b?[{...a,len:8}]:[{...a,len:4},{...b,len:4}];}
// Bar two: the answer. It picks up the head of bar one and settles on a tone of the bar's last chord, in the way the moment moves:
// growth steps up, success leaps to a high tone, failure sinks, conflict breaks off, sadness sighs, hope climbs and stays open.
function answer(n,A,bar,key){const T=n.type;if(T==='pause')return [{p:null,acc:0,len:8}];if(T==='leaf')return A.map(x=>({...x}));
 const sung=A.filter(x=>x.p!==null);if(!sung.length||!bar[0])return [{p:null,acc:0,len:8}];
 const last=sung[sung.length-1].p,tones=chordTones(bar[bar.length-1],key);
 const land=(p,dir)=>{for(let d=0;d<7;d++)for(const q of dir?[p+d*dir]:[p-d,p+d])if(tones.includes(mod7(q)))return q;return p;};
 const head=k=>{const out=[];let t=0;for(const x of A){if(t>=4)break;const len=Math.min(x.len,4-t);out.push({p:x.p===null?null:x.p+k,len});t+=len;}if(t<4)out.push({p:null,len:4-t});return out;},close=(h,up,dir)=>[...h,{p:land((lastPitch(h)??last)+up,dir),len:4}];
 let out;switch(T){
  case 'growth':out=close(head(1),0,0);break;
  case 'success':out=close(head(2),1,1);break;
  case 'failure':out=[{p:last-1,len:2},{p:last-2,len:2},{p:land(last-3,-1),len:4}];break;
  case 'conflict':out=[{p:last,len:1},{p:last,len:1},{p:last+1,len:1},{p:null,len:1},{p:last,len:1},{p:last-1,len:1},{p:land(last-2,-1),len:2}];break;
  case 'sadness':{const t=land(last-1,-1);out=[{p:t+1,len:4},{p:t,len:4}];break;}
  case 'hope':out=[{p:last,len:2},{p:last+1,len:2},{p:land(last+2,1),len:4}];break;
  case 'friendship':out=close(head(0),0,0);break;
  default:out=close(head(0),1,1);}
 let pos=0;return inRange(fit(out.map(x=>{const note=colour({p:x.p,acc:0,len:x.len},pos,bar,key,T==='sadness'?pos===4:pos===0||pos===4);pos+=x.len;return note;})));}
function structure(design){const kids=new Map(),info=new Map(),root=design.nodes.find(n=>!n.parent);for(const n of design.nodes)if(n.parent)kids.set(n.parent+':'+n.port,n);let voices=0;if(root){const visit=(n,voice,depth)=>{info.set(n.id,{voice,depth});for(let p=0;p<outputs(n.type);p++){const c=kids.get(n.id+':'+p);if(c)visit(c,p===0?voice:++voices,depth+1);}};visit(root,0,0);}return {root,kids,info,voices:root?voices+1:0};}
// Registers are fixed in real pitch, whatever the key: a step number near a MIDI note, and the step of a degree nearest a centre.
const stepAt=(m,key)=>Math.round((m-KEYS[key].midi)*7/12),nearCls=(cls,center)=>{let p=center-mod7(center-cls);if(center-p>3)p+=7;return p;};
// Three string parts for a chord, moved as little as possible from where they were. A seventh chord leaves its root to the bass.
function voicing(name,key,prev,center){const c=chordDef(name,key),deg=c.seventh?[2,6,4]:[0,2,4],opts=deg.map(d=>[-7,0,7].map(o=>nearCls(mod7(c.root+d),center)+o));let best=null,cost=1e9;
 for(const x of opts[0])for(const y of opts[1])for(const z of opts[2]){const v=[x,y,z].sort((a,b)=>a-b);if(v[2]-v[0]>8)continue;const k=(prev?v.reduce((t,p,i)=>t+Math.abs(p-prev[i]),0):0)+.4*Math.abs((v[0]+v[1]+v[2])/3-center);if(k<cost){cost=k;best=v;}}
 return best;}
const same=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((x,i)=>x.p===b[i].p&&x.acc===b[i].acc),sounds=bar=>bar.some(e=>e.ps);
// One block's first bar as events: a grace note for flowers, an octave for fruit.
function blockEvents(n,notes){const longest=notes.reduce((b,x,i)=>x.p!==null&&(b<0||x.len>notes[b].len)?i:b,-1),last=notes.reduce((b,x,i)=>x.p!==null?i:b,-1);
 return notes.map((x,i)=>{if(x.p===null)return {ps:null,len:x.len};const e={ps:[{p:x.p,acc:x.acc}],len:x.len};if(n.bloom==='flowers'&&i===longest)e.grace={p:x.p+1,acc:0};if(n.bloom==='fruit'&&i===last)e.ps.push({p:x.p+7,acc:x.acc});return e;});}
// The whole piece. notes: each block's own bar (yours to edit) and its answer. parts: every line that is played, bar by bar.
function score(design,leafSteps=new Map()){const s=settings(design),key=s.key,mode=modeOf(key),H=home(key),{root,kids,info,voices}=structure(design),measures=info.size?Math.max(...[...info.values()].map(v=>v.depth))+1:0,notes=new Map();
 const out={...s,mode,measures,voices,chords:[],notes,harm:[],parts:[],sounding:[],intro:INTRO,per:PER,bars:0,total:0,coda:0,codaTempo:Math.round(s.tempo*.82)};if(!root)return out;
 const at=new Map(),lead=new Map(),barOf=d=>INTRO+PER*d;for(const n of design.nodes){const i=info.get(n.id);if(!i)continue;if(!at.has(i.depth))at.set(i.depth,[]);at.get(i.depth).push(n);}
 // The lowest voice that is still sounding leads its moment and sets the harmony.
 for(const [d,list]of at){list.sort((a,b)=>info.get(a.id).voice-info.get(b.id).voice);lead.set(d,list.find(n=>n.type!=='pause')||list[0]);}
 // A printed leaf can only sing its own pitch, so the chords under a leaf are chosen to hold that pitch.
 const pinned=m=>at.get(m).filter(n=>n.type==='leaf'&&(validNotes(n.notes)||leafSteps.has(n.id))).map(n=>mod7(validNotes(n.notes)?lastPitch(n.notes)??0:leafSteps.get(n.id)));
 const harm=[[H],['V7']];let prev='V7';
 for(let m=0;m<measures;m++){const n=lead.get(m);if(n.type==='pause'){harm.push([null],[null]);prev=H;continue;}
  const r=rng(n.id+'#'+(n.seed||0)),pins=pinned(m);let cands=[...(TEMPLATES[mode][n.type]||TEMPLATES[mode].growth),...(pins.length?TEMPLATES[mode].safe:[])];
  if(m===0){const h=cands.filter(t=>t[0][0]===H);cands=h.length?h:cands.map(t=>[[H],t[1]]);}
  let best=cands[0],top=-1e9;for(const t of cands){let k=flow(prev,t[0][0])*2+r()*2.5;for(const bar of t)for(const c of bar)for(const p of pins)if(!chordTones(c,key).includes(p))k-=9;if(k>top){top=k;best=t;}}
  harm.push([...best[0]],[...best[1]]);prev=best[1][best[1].length-1];}
 const coda=harm.length;harm.push(role(prev)==='D'?[H,'V7']:[mode==='minor'?'iv':'IV','V7'],[H]);const bars=harm.length;
 const visit=(n,anchor)=>{const i=info.get(n.id),b=barOf(i.depth),edited=validNotes(n.notes),A=edited?n.notes:n.type==='leaf'&&leafSteps.has(n.id)?[{p:leafSteps.get(n.id),acc:0,len:8}]:n===lead.get(i.depth)?motif(n,anchor,harm[b],s):broaden(motif(n,anchor,harm[b],s)),B=answer(n,A,harm[b+1],key);
  notes.set(n.id,{notes:A,answer:B,edited,...i,at:b*8});const last=lastPitch(B)??lastPitch(A)??anchor;for(let p=0;p<outputs(n.type);p++){const c=kids.get(n.id+':'+p);if(c)visit(c,p===1?last-2:last);}};visit(root,0);
 // ---- The lines of the tree: one part per voice ----
 const mk=(id,name,kind,clef='treble',snm=id)=>({id,name,snm,kind,clef,bars:Array.from({length:bars},()=>[{ps:null,len:8}]),prog:new Array(bars).fill(-1),shift:new Array(bars).fill(0),dyn:new Array(bars).fill(.7),pre:new Array(bars).fill(''),mark:new Array(bars).fill('')});
 const vparts=Array.from({length:voices},(_,v)=>mk(String(v+1),v?'Voice '+(v+1):'Trunk','voice')),tail=new Map(),ends=new Map(),own=n=>s.program>=0?[s.program,0]:[FAMILY[n.type].program,FAMILY[n.type].oct||0];
 for(const n of design.nodes){const i=notes.get(n.id);if(!i)continue;const P=vparts[i.voice],b=i.at/8,[prog,sh]=own(n);
  P.bars[b]=blockEvents(n,i.notes);P.bars[b+1]=i.answer.map(x=>({ps:x.p===null?null:[{p:x.p,acc:x.acc}],len:x.len}));
  if(n.type==='leaf'&&i.notes.length===1&&i.notes[0].p!==null)P.bars[b][0].tie=true;if(n.type==='pause')P.bars[b+1][0].ferm=true;
  for(const k of [b,b+1]){P.prog[k]=prog;P.shift[k]=sh;P.dyn[k]=(LEVEL[n.intensity]||LEVEL[2])*(n===lead.get(i.depth)?1:.74);}{const text=clean(n.label),room=harm[b].length>1?12:18;P.pre[b]=`"^${text.length>room?text.slice(0,room-1).trim()+'…':text}"`;}P.mark[b]=DYN[n.intensity]||'';
  const end=lastPitch(i.answer)??lastPitch(i.notes);if(end!==null&&(!tail.has(i.voice)||tail.get(i.voice).depth<i.depth))tail.set(i.voice,{depth:i.depth,p:end});
  if(n.type==='leaf'){const x=[...i.notes].reverse().find(v=>v.p!==null);if(x)ends.set(i.voice,{p:x.p,acc:x.acc});}}
 // The close: the trunk steps down onto the home note, and every Voice leaf sounds its pitch in the last chord.
 {const P=vparts[0],[prog,sh]=own(root),c1=chordTones(harm[coda][0],key),x=snap(tail.get(0)?.p??0,c1),y=nearCls(1,x),z=ends.get(0)||{p:nearCls(0,y),acc:0};
  P.bars[coda]=[{ps:[{p:x,acc:alterOf(harm[coda][0],key)[mod7(x)]||0}],len:4},{ps:[{p:y,acc:0}],len:4}];P.bars[coda+1]=[{ps:[z],len:8,ferm:true}];
  for(const k of [coda,coda+1]){P.prog[k]=prog;P.shift[k]=sh;P.dyn[k]=.7;}
  for(const [v,e]of ends)if(v){const Q=vparts[v];Q.bars[coda+1]=[{ps:[e],len:8,ferm:true}];Q.prog[coda+1]=s.program>=0?s.program:FAMILY.leaf.program;Q.dyn[coda+1]=.6;}}
 // ---- The ensemble under them: strings hold the harmony, the harp (or a guitar) keeps it moving, the bass carries the roots,
 // and a colour instrument answers the melody when the tree has only one voice sounding. ----
 const pad=mk('St','Strings','pad','treble','Str.'),harp=mk('Hp','Harp','harp','treble','Hp.'),bass=mk('Bs','Bass','bass','bass','B.'),col=mk('Co','Colour','colour','treble','Col.');
 const cPad=stepAt(62,key),cBass=stepAt(41,key),cHarp=stepAt(50,key),cCol=stepAt(59,key),cHigh=stepAt(86,key);let pv=null;
 for(let b=0;b<bars;b++){const d=b<INTRO||b>=coda?-1:Math.floor((b-INTRO)/PER),n=d>=0?lead.get(d):null,type=b<INTRO?'intro':b===bars-1?'final':b>=coda?'coda':n.type;
  const level=n?(LEVEL[n.intensity]||LEVEL[2])*(MOOD[type]||1):b<INTRO?.62:.76,solo=d>=0&&at.get(d).filter(x=>x.type!=='pause').length<2;
  for(const P of [pad,harp,bass,col])P.dyn[b]=level;
  pad.prog[b]=type==='conflict'?45:['sadness','failure','leaf','final'].includes(type)?49:48;bass.prog[b]=['growth','friendship','hope','intro'].includes(type)?45:43;harp.prog[b]=type==='friendship'?24:46;
  if(!harm[b][0])continue;const pe=[],be=[],he=[],L=8/harm[b].length;
  harm[b].forEach((name,k)=>{const c=chordDef(name,key),P=p=>({p,acc:c.alter?.[mod7(p)]||0}),r=nearCls(c.root,cBass),f=r+4,after=harm[b][k+1]||harm[b+1]?.[0],nx=after?nearCls(chordDef(after,key).root,r):r;
   pv=voicing(name,key,pv,cPad);const V=pv.map(P);
   if(type==='conflict')for(let q=0;q<L;q+=2)pe.push({ps:null,len:1},{ps:V,len:1,st:true});else if(type==='success')for(let q=0;q<L;q+=4)pe.push({ps:V,len:4,accent:q===0});else pe.push({ps:V,len:L,hold:true});
   const line=type==='success'?(L===8?[[r,2],[r,2],[f,2],[r,2]]:[[r,2],[f,2]]):type==='conflict'?(L===8?[r,r,f,r,r,r,f,r]:[r,r,f,r]).map(p=>[p,1,true]):type==='hope'?(L===8?[[r,4],[r+2,2],[f,2]]:[[r,2],[r+2,2]])
    :['growth','friendship','intro'].includes(type)?(L===8?[[r,4],[f,4]]:[[r,4]]):type==='branch'&&L===8?[[r,6],[nx>r?nx-1:nx<r?nx+1:f,2]]:[[r,L]];
   be.push(...line.map(([p,len,st])=>({ps:[P(p)],len,...(st?{st}:{})})));
   const size=c.seventh?4:3,low=nearCls(c.root,cHarp),tone=i=>P(low+2*(i%size)+7*Math.floor(i/size)),run=idx=>idx.slice(0,L).map((i,j)=>({ps:[tone(i)],len:1,ring:L-j}));
   he.push(...(type==='hope'?run([0,1,2,3,4,5,6,5]):type==='branch'?run([0,1,2,3,4,5,6,7]):type==='friendship'?run([0,4,3,4,2,4,3,4]):['growth','intro','coda'].includes(type)?run([0,2,3,4,3,2,3,2])
    :type==='sadness'?(L===8?[5,4,3,2]:[5,4]).map((i,j)=>({ps:[tone(i)],len:2,ring:L-2*j})):type==='failure'?[{ps:[tone(0)],len:2,ring:L},{ps:null,len:2},...(L===8?[{ps:[tone(3)],len:2,ring:4},{ps:null,len:2}]:[])]
    :type==='success'?Array.from({length:L/4},()=>({ps:[0,2,3,4].map(tone),len:4,roll:true})):type==='leaf'||type==='final'?[{ps:[0,2,3,4,5].map(tone),len:L,roll:true,ferm:type==='final'}]:[{ps:null,len:L}]));});
  pad.bars[b]=pe;bass.bars[b]=be;harp.bars[b]=he;if(type==='final'){pad.bars[b][0].ferm=bass.bars[b][0].ferm=true;}
  // The colour line.
  const n0=harm[b][0],n1=chordAt(harm[b],4),deg=(name,dg,center)=>{const c=chordDef(name,key),cls=mod7(c.root+dg);return {p:nearCls(cls,center),acc:c.alter?.[cls]||0};},second=(b-INTRO)%PER===1;
  if(type==='final'){col.bars[b]=[{ps:[deg(n0,0,cHigh)],len:8,ferm:true}];col.prog[b]=8;}
  else if(solo&&type==='growth'){col.bars[b]=[{ps:[deg(n0,2,cCol)],len:4},{ps:[deg(n1,n1===n0?4:2,cCol)],len:4}];col.prog[b]=71;}
  else if(solo&&type==='success'){col.bars[b]=[{ps:[deg(n0,4,cCol)],len:3,accent:true},{ps:[deg(n0,4,cCol)],len:1},{ps:[deg(n1,0,cCol+2)],len:4}];col.prog[b]=60;}
  else if(solo&&type==='sadness'){col.bars[b]=harm[b].map(name=>({ps:[deg(name,2,cCol-3)],len:L,hold:true}));col.prog[b]=42;}
  else if(solo&&type==='hope'){col.bars[b]=second?[{ps:[deg(n0,4,cHigh)],len:2,ring:8},{ps:null,len:6}]:[{ps:null,len:4},{ps:[deg(n1,2,cHigh)],len:2,ring:4},{ps:null,len:2}];col.prog[b]=8;}
  else if(solo&&type==='friendship'){let pos=0;col.bars[b]=vparts[info.get(n.id).voice].bars[b].map(e=>{const t0=pos;pos+=e.len;if(!e.ps)return {ps:null,len:e.len};const x=colour({p:e.ps[0].p-5,acc:0,len:e.len},t0,harm[b],key,t0===0||t0===4);return {ps:[{p:x.p,acc:x.acc}],len:e.len};});col.prog[b]=41;}}
 // Strings hold a chord across the bar line when it does not change.
 {let before=null;for(let b=0;b<bars;b++)for(const e of pad.bars[b]){if(before&&before.hold&&e.hold&&same(before.ps,e.ps)&&before.prog===pad.prog[b])before.tie=true;e.prog=pad.prog[b];before=e.ps?e:null;}}
 const parts=[...vparts,col,pad,harp,bass],fallback={voice:73,colour:71,pad:48,harp:46,bass:43};
 for(const P of parts){let last=-1;for(let b=0;b<bars;b++){if(P.prog[b]<0)P.prog[b]=last;else last=P.prog[b];}last=fallback[P.kind];for(let b=bars-1;b>=0;b--){if(P.prog[b]<0)P.prog[b]=last;else last=P.prog[b];}
  // A cue under the staff wherever the instrument changes.
  let cue='',mark='';for(let b=0;b<bars;b++){if(P.mark[b]&&P.mark[b]!==mark)P.pre[b]+=mark=P.mark[b];if(!sounds(P.bars[b]))continue;const text=(CUE[P.prog[b]]||'')+(P.shift[b]<0?' 8vb':'');if(text&&text!==cue)P.pre[b]+=`"_${text}"`;cue=text;}}
 for(const P of vparts)P.bars.forEach((bar,b)=>{let pos=0;for(const e of bar){if(e.ps)for(const x of e.ps)out.sounding.push({t:b*8+pos,len:e.len,midi:midi(x.p,x.acc,key)});pos+=e.len;}});
 return Object.assign(out,{chords:Array.from({length:measures},(_,m)=>harm[barOf(m)][0]),harm,parts,bars,total:bars*8,coda});}
// Where the music is: the eighth-note at a time (the close is slower), and the moment (block depth) an eighth belongs to.
function eighthAt(s,ms){const e=30000/s.tempo,c=s.coda*8*e;return ms<c||!s.coda?ms/e:s.coda*8+(ms-c)/(30000/s.codaTempo);}
function depthAt(s,eighth){const b=Math.floor(eighth/8);return b<s.intro||b>=s.coda?-1:Math.floor((b-s.intro)/s.per);}
function seconds(s,from=0,to=s.bars-1){let t=0;for(let b=from;b<=to;b++)t+=240/(b>=s.coda?s.codaTempo:s.tempo);return t;}
function midi(p,acc,key){const K=KEYS[key];return K.midi+12*Math.floor(p/7)+(K.minor?MIN:MAJ)[mod7(p)]+acc;}
function hz(p,acc,key){return 440*2**((midi(p,acc,key)-69)/12);}
function spell(p,acc,key){const K=KEYS[key],i=K.letter+p,L=LET[mod7(i)],oct=Math.floor(K.midi/12)-1+Math.floor(i/7),alter=(K.sig[L]||0)+acc;return {L,oct,alter};}
function label(p,acc,key){if(p===null)return 'rest';const {L,oct,alter}=spell(p,acc,key);return L+(['𝄫','♭','','♯','𝄪'][alter+2])+oct;}
const NAMES=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'],SHAPES=[[[0,4,7],''],[[0,3,7],'m'],[[0,3,6],'dim'],[[0,4,8],'aug'],[[0,4,7,10],'7'],[[0,4,7,11],'maj7'],[[0,3,7,10],'m7'],[[0,4,7,9],'6'],[[0,3,7,9],'m6'],[[0,2,7],'sus2'],[[0,5,7],'sus4'],[[0,7],' (open fifth)']];
function chordOf(midis){const pcs=[...new Set(midis.map(m=>(Math.round(m)%12+12)%12))];if(!pcs.length)return '—';if(pcs.length===1)return NAMES[pcs[0]]+' (unison)';for(const root of pcs){const rel=new Set(pcs.map(p=>(p-root+12)%12));for(const [ints,q]of SHAPES)if(ints.length===rel.size&&ints.every(i=>rel.has(i)))return NAMES[root]+q;}return pcs.map(p=>NAMES[p]).join(' · ');}
// Chord symbol from the chord's real pitches, in ABC-safe spelling (Bb, F#).
function chordName(name,key){const c=chordDef(name,key);if(!c)return '';const tones=[0,2,4,...(c.seventh?[6]:[])].map(i=>{const p=c.root+i;return midi(p,c.alter?.[mod7(p)]||0,key);}),pcs=tones.map(m=>m%12),root=pcs[0],base=spellRoot(c.root,c.alter?.[mod7(c.root)]||0,key);
 for(const [ints,q]of SHAPES){const rel=new Set(pcs.map(p=>(p-root+12)%12));if(ints.length===rel.size&&ints.every(i=>rel.has(i)))return base+q.trim();}return base;}
function spellRoot(p,acc,key){const {L,alter}=spell(p,acc,key);return L+(alter>0?'#':alter<0?'b':'');}
function abcNote(n,key,seen,withLen=true){if(n.p===null)return 'z'+(withLen&&n.len!==1?n.len:'');const {L,oct,alter}=spell(n.p,n.acc,key),K=KEYS[key],id=L+oct,current=seen.has(id)?seen.get(id):K.sig[L]||0;let prefix='';if(alter!==current){prefix={'-2':'__','-1':'_',0:'=',1:'^',2:'^^'}[alter];seen.set(id,alter);}return prefix+(oct>=5?L.toLowerCase()+"'".repeat(oct-5):L+','.repeat(4-oct))+(withLen&&n.len!==1?n.len:'');}
const clean=t=>String(t).replace(/["\\%\n\r|\[\]!{}]/g,' ').trim();
const DYN={1:'!p!',2:'!mf!',3:'!f!'};
// ---- The sheet ----
// One event as ABC. Five and seven eighths cannot be written as one note, so they are written as two tied ones.
function eventAbc(e,key,seen,shift=0){let t=e.ferm?'!fermata!':'';if(e.grace)t+=`{${abcNote({p:e.grace.p+7*shift,acc:e.grace.acc,len:1},key,new Map(),false)}}`;
 const lens=e.len===5?[4,1]:e.len===7?[6,1]:[e.len],L=n=>n===1?'':n;if(!e.ps)return t+lens.map(n=>'z'+L(n)).join('');
 const ns=e.ps.map(x=>abcNote({p:x.p+7*shift,acc:x.acc,len:1},key,seen,false)),body=ns.length>1?'['+ns.join('')+']':ns[0];return t+lens.map(n=>body+L(n)).join('-')+(e.tie?'-':'');}
// One bar: eighths are beamed in half bars; marks (chord symbols) go on the event at or after their position.
function barAbc(events,key,pre='',shift=0,marks=[]){const seen=new Map(),left=[...marks];let pos=0,out='';events.forEach((e,i)=>{let m='';while(left.length&&left[0][0]<=pos)m+=left.shift()[1];out+=(i&&pos%4===0?' ':'')+(i?'':pre)+m+eventAbc(e,key,seen,shift);pos+=e.len;});return out;}
function head(design,s){return [`X:1`,`T:${clean(design.title||'My life tree')}`,`M:4/4`,`L:1/8`,`Q:1/4=${s.tempo}`];}
// The sheet: one staff per branch with its life events and the chords written above (the lead sheet), and, in the full score,
// every ensemble part that plays under them.
function abc(design,s=score(design),full=true){if(!s.measures)return head(design,s).concat(`K:${s.key}`,'z8|]').join('\n');
 const parts=s.parts.filter(p=>p.kind==='voice'||full&&p.bars.some(sounds)),first=parts[0],ens=parts.filter(p=>p.kind!=='voice').map(p=>p.id);let shown='';
 const symbols=b=>s.harm[b].map((name,k,a)=>{const text=name?chordName(name,s.key):'';if(!text||text===shown)return null;shown=text;return [k*8/a.length,`"${text}"`];}).filter(Boolean);
 const rows=parts.map(p=>p.bars.map((bar,b)=>barAbc(bar,s.key,(p===first&&b===s.coda?`[Q:1/4=${s.codaTempo}]"^rit."`:'')+p.pre[b],0,p===first?symbols(b):[])));
 const body=[];for(let m=0;m<s.bars;m+=4)parts.forEach((p,i)=>body.push(`[V:${p.id}] `+rows[i].slice(m,m+4).join(' | ')+(m+4>=s.bars?' |]':' |')));
 return head(design,s).concat(`%%score ${parts.filter(p=>p.kind==='voice').map(p=>p.id).join(' ')}${ens.length?' ['+ens.join(' ')+']':''}`,parts.map(p=>`V:${p.id} clef=${p.clef} name="${p.name}" snm="${p.snm}"`),`K:${s.key}`,body).flat().join('\n');}
// The same music for abcjs's own synth, which is used when the sampled ensemble cannot load: an instrument cannot change inside
// an abcjs voice, so each (part, instrument) pair is its own track, written at sounding pitch.
function playAbc(design,s=score(design)){if(!s.measures)return abc(design,s);const tracks=[];
 for(const p of s.parts)for(const g of new Set(p.prog.filter((_,b)=>sounds(p.bars[b]))))tracks.push({p,g});
 // abcjs only honours %%MIDI program after K:, so each track is written as one block: voice, instrument, all its bars.
 return head(design,s).concat(`K:${s.key}`,...tracks.flatMap(({p,g},i)=>[`V:${i+1}`,`%%MIDI program ${g}`,p.bars.map((bar,b)=>(b===s.coda?`[Q:1/4=${s.codaTempo}]`:'')+(p.prog[b]===g&&sounds(bar)?barAbc(bar,s.key,'',p.shift[b]):'z8')).join(' | ')+' |]'])).join('\n');}
// ---- What is played: a standard MIDI file of the whole arrangement (or of bars from..to), with dynamics, phrasing and a little human unevenness ----
const MIX={voice:{gain:.86,reverb:50,legato:.97,loose:6},colour:{gain:.6,reverb:62,legato:.95,loose:5},pad:{gain:.5,reverb:72,legato:1,loose:2},harp:{gain:.62,reverb:58,legato:1,loose:8},bass:{gain:.66,reverb:24,legato:.92,loose:3}};
function midiFile(s,o={}){const from=Math.max(0,o.from??0),to=Math.min(s.bars-1,o.to??s.bars-1),PPQ=480,E=PPQ/2,r=rng('play:'+s.key+s.tempo+s.bars),bytes=[];
 const vlq=n=>{const v=[n&127];while(n>>=7)v.unshift(n&127|128);return v;},u32=n=>[n>>>24&255,n>>>16&255,n>>>8&255,n&255],put=a=>{for(const x of a)bytes.push(x);};
 const track=evs=>{evs.sort((a,b)=>a.t-b.t||a.o-b.o);const d=[];let t=0;for(const e of evs){const at=Math.max(t,Math.round(e.t));for(const x of vlq(at-t))d.push(x);for(const x of e.d)d.push(x);t=at;}d.push(0,255,47,0);put([77,84,114,107]);put(u32(d.length));put(d);};
 const tempo=(t,bpm)=>{const us=Math.round(6e7/bpm);return {t,o:0,d:[255,81,3,us>>>16&255,us>>>8&255,us&255]};},voicesFirst=s.parts.filter(p=>p.kind!=='voice').concat(s.parts.filter(p=>p.kind==='voice')),CH=[0,1,2,3,4,5,6,7,8,10,11,12,13,14,15];
 put([77,84,104,100]);put(u32(6));put([0,1,0,voicesFirst.length+1,PPQ>>8,PPQ&255]);
 const conductor=[{t:0,o:0,d:[255,88,4,4,2,24,8]},tempo(0,from>=s.coda?s.codaTempo:s.tempo)];if(s.coda>from&&s.coda<=to)conductor.push(tempo((s.coda-from)*8*E,s.codaTempo));track(conductor);
 voicesFirst.forEach((p,pi)=>{const c=CH[pi%CH.length],mix=MIX[p.kind],v=p.kind==='voice'?Number(p.id)-1:0,pan=p.kind==='voice'?64+[0,-22,22,-36,36][v%5]:{colour:86,pad:60,harp:38,bass:72}[p.kind];
  const evs=[{t:0,o:0,d:[176|c,7,104]},{t:0,o:0,d:[176|c,10,pan]},{t:0,o:0,d:[176|c,91,mix.reverb]},{t:0,o:0,d:[176|c,93,p.kind==='pad'?28:8]}],flat=[];
  for(let b=from;b<=to;b++){let pos=0;for(const e of p.bars[b]){if(e.ps)flat.push({...e,b,pos,t:((b-from)*8+pos)*E});pos+=e.len;}}
  let prog=-1;const ringing=new Map();
  for(let i=0;i<flat.length;i++){const e=flat[i];if(e.dead)continue;let j=i;while(flat[j].tie&&flat[j+1]&&flat[j+1].t===e.t+e.len*E&&same(flat[j+1].ps,e.ps)){j++;e.len+=flat[j].len;flat[j].dead=true;if(flat[j].ferm)e.ferm=true;}
   if(p.prog[e.b]!==prog){prog=p.prog[e.b];evs.push({t:e.t,o:1,d:[192|c,prog]});}
   const phase=e.b>=s.intro&&e.b<s.coda?((e.b-s.intro)%s.per*8+e.pos)/(8*s.per):.5,shape=p.kind==='voice'?.93+.12*Math.sin(Math.PI*phase):1,beat=e.pos%4===0?1.04:e.pos%2===0?1:.94;
   const vel=Math.max(1,Math.min(127,Math.round(127*mix.gain*p.dyn[e.b]*shape*beat*(e.accent?1.12:1)+(r()-.5)*8)));
   let start=e.t+(e.t?(r()-.5)*2*mix.loose:0),dur=Math.max(40,(e.ring||e.len)*E*(e.st?.45:mix.legato)*(e.ferm?1.35:1)-6);
   const on=(m,t,d,vv)=>{m=Math.max(0,Math.min(127,m+12*p.shift[e.b]));const old=ringing.get(m);if(old&&old.t>t-2)old.t=Math.max(0,t-2);const off={t:t+d,o:0,d:[128|c,m,0]};ringing.set(m,off);evs.push({t,o:2,d:[144|c,m,vv]},off);};
   if(e.grace){on(midi(e.grace.p,e.grace.acc,s.key),start,56,Math.round(vel*.8));start+=60;dur=Math.max(40,dur-60);}
   e.ps.forEach((x,k)=>on(midi(x.p,x.acc,s.key),start+(e.roll?k*26:0),dur,vel));}
  track(evs);});
 return new Uint8Array(bytes);}
// The note each Voice leaf wants to sustain, before its pipe is tuned to it.
function leafNotes(design){const s=score(design),out=new Map();for(const n of design.nodes){const i=s.notes.get(n.id);if(n.type!=='leaf'||!i)continue;const last=[...i.notes].reverse().find(x=>x.p!==null);if(last)out.set(n.id,{p:last.p,acc:last.acc,edited:i.edited,key:s.key,hz:hz(last.p,last.acc,s.key)});}return out;}
function measureAbc(notes,key,chord,program=-1){const seen=new Map();return `X:1\nM:4/4\nL:1/8\n${program>=0?`%%MIDI program ${program}\n`:''}K:${key}\n`+(chord?`"${chordName(chord,key)}"`:'')+notes.map(n=>abcNote(n,key,seen)).join(' ')+' |]';}
const chordRoot=(name,key)=>{const c=chordDef(name,key);return (midi(c.root,c.alter?.[c.root]||0,key)%12+12)%12;};
return {chordRoot,chordSteps:chordTones,chordOf,KEYS,keyName,INSTRUMENTS,FAMILY,MOTIFS,THEMES,TEMPLATES,settings,validNotes,validTheme,fit,score,abc,playAbc,midiFile,eighthAt,depthAt,seconds,leafNotes,measureAbc,label,midi,hz,chordName,lastPitch,develop};
});
