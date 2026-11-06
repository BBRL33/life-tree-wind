/* A life tree read as a score. Roots → tips is time: each block is one 4/4 measure (8 eighths), every fork adds a voice, and each measure carries one chord so the voices harmonise.
   One theme (a measure-long motif) runs through the piece; each block develops it by meaning, the way a composer would. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TreeMusic=api;})(typeof self!=='undefined'?self:this,function(){
'use strict';
const LET='CDEFGAB',MAJ=[0,2,4,5,7,9,11],MIN=[0,2,3,5,7,8,10],mod7=n=>(n%7+7)%7;
// Minor keys use their relative major's signature; the scale steps then fall on natural minor.
const KEYS={C:{midi:60,letter:0,sig:{}},G:{midi:55,letter:4,sig:{F:1}},D:{midi:62,letter:1,sig:{F:1,C:1}},A:{midi:57,letter:5,sig:{F:1,C:1,G:1}},F:{midi:65,letter:3,sig:{B:-1}},Bb:{midi:58,letter:6,sig:{B:-1,E:-1}},Eb:{midi:63,letter:2,sig:{B:-1,E:-1,A:-1}},
 Am:{midi:57,letter:5,sig:{},minor:true},Em:{midi:64,letter:2,sig:{F:1},minor:true},Bm:{midi:59,letter:6,sig:{F:1,C:1},minor:true},Dm:{midi:62,letter:1,sig:{B:-1},minor:true},Gm:{midi:55,letter:4,sig:{B:-1,E:-1},minor:true},Cm:{midi:60,letter:0,sig:{B:-1,E:-1,A:-1},minor:true}};
const keyName=k=>k.endsWith('m')?k.slice(0,-1).replace('b','♭')+' minor':k.replace('b','♭')+' major';
// -1 = ensemble: every block plays on the instrument of its meaning.
const INSTRUMENTS={'-1':'Ensemble · by meaning',73:'Flute',0:'Piano',46:'Harp',48:'Strings',52:'Choir',12:'Marimba'};
const FAMILY={growth:{program:73,name:'Flute'},success:{program:56,name:'Trumpet'},failure:{program:42,name:'Cello'},conflict:{program:45,name:'Pizzicato strings'},sadness:{program:69,name:'English horn'},friendship:{program:24,name:'Guitar'},hope:{program:71,name:'Clarinet'},branch:{program:60,name:'Horn'},leaf:{program:75,name:'Pan flute'},pause:{program:73,name:'Silence'}};
const CHORDS={major:{I:{root:0},ii:{root:1},IV:{root:3},V:{root:4},vi:{root:5},V7:{root:4,seventh:true},iv:{root:3,alter:{5:-1}}},
 minor:{i:{root:0},iio:{root:1},III:{root:2},iv:{root:3},v:{root:4},V7:{root:4,seventh:true,alter:{6:1}},VI:{root:5},VII:{root:6}}};
const PROGRESSION={major:{growth:['I','IV','vi'],success:['I','V'],failure:['vi','ii'],conflict:['V7','ii'],sadness:['iv','vi'],friendship:['IV','I'],hope:['IV','V'],branch:['V','IV'],pause:[],leaf:['I']},
 minor:{growth:['i','VI','iv'],success:['III','VI'],failure:['iv','v'],conflict:['V7','iio'],sadness:['iv','i'],friendship:['VI','III'],hope:['VII','III'],branch:['VII','VI'],pause:[],leaf:['i']}};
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
function motif(n,anchor,chord,s){const r=rng(n.id+':'+(n.seed||0)),useTheme=r()<.75&&n.type!=='pause'&&n.type!=='leaf',m=useTheme?develop(n.type,s.theme,r):MOTIFS[n.type][Math.floor(r()*MOTIFS[n.type].length)],steps=m.filter(x=>x[0]!==null).map(x=>x[0]);let a=anchor;if(steps.length){while(a+Math.max(...steps)>11)a-=7;while(a+Math.min(...steps)<-3)a+=7;}
 const name=n.type==='leaf'?home(s.key):chord,tones=chordTones(name,s.key),alter=chordDef(name,s.key)?.alter||{},minorColor=n.type==='sadness'&&!KEYS[s.key].minor;let pos=0;
 return fit(m.map(([d,len,acc=0])=>{const note={p:d===null?null:a+d,acc,len};if(note.p!==null&&!acc&&(pos===0||pos===4||n.type==='leaf'))note.p=snap(note.p,tones);if(note.p!==null&&!note.acc)note.acc=alter[mod7(note.p)]??(minorColor&&[2,5].includes(mod7(note.p))?-1:0);pos+=len;return note;}));}
function structure(design){const kids=new Map(),info=new Map(),root=design.nodes.find(n=>!n.parent);for(const n of design.nodes)if(n.parent)kids.set(n.parent+':'+n.port,n);let voices=0;if(root){const visit=(n,voice,depth)=>{info.set(n.id,{voice,depth});for(let p=0;p<outputs(n.type);p++){const c=kids.get(n.id+':'+p);if(c)visit(c,p===0?voice:++voices,depth+1);}};visit(root,0,0);}return {root,kids,info,voices:root?voices+1:0};}
function score(design,leafSteps=new Map()){const s=settings(design),mode=modeOf(s.key),{root,kids,info,voices}=structure(design),measures=info.size?Math.max(...[...info.values()].map(v=>v.depth))+1:0,lead=new Map();
 for(const n of design.nodes){const i=info.get(n.id);if(!i)continue;const cur=lead.get(i.depth);if(!cur||info.get(cur.id).voice>i.voice)lead.set(i.depth,n);}
 const chords=Array.from({length:measures},(_,m)=>{const n=lead.get(m),c=n?PROGRESSION[mode][n.type]:[];return m===0&&c.length?home(s.key):c.length?c[Math.floor(rng(n.id+'#'+(n.seed||0))()*c.length)]:null;});
 const notes=new Map();if(root){const visit=(n,anchor)=>{const i=info.get(n.id),edited=validNotes(n.notes),own=edited?n.notes:n.type==='leaf'&&leafSteps.has(n.id)?[{p:leafSteps.get(n.id),acc:0,len:8}]:motif(n,anchor,chords[i.depth],s);notes.set(n.id,{notes:own,edited,...i});const last=lastPitch(own)??anchor;for(let p=0;p<outputs(n.type);p++){const c=kids.get(n.id+':'+p);if(c)visit(c,p===1?last-2:last);}};visit(root,0);}
 return {...s,mode,measures,voices,chords,notes};}
function midi(p,acc,key){const K=KEYS[key];return K.midi+12*Math.floor(p/7)+(K.minor?MIN:MAJ)[mod7(p)]+acc;}
function hz(p,acc,key){return 440*2**((midi(p,acc,key)-69)/12);}
function spell(p,acc,key){const K=KEYS[key],i=K.letter+p,L=LET[mod7(i)],oct=Math.floor(K.midi/12)-1+Math.floor(i/7),alter=(K.sig[L]||0)+acc;return {L,oct,alter};}
function label(p,acc,key){if(p===null)return 'rest';const {L,oct,alter}=spell(p,acc,key);return L+(['𝄫','♭','','♯','𝄪'][alter+2])+oct;}
const NAMES=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'],SHAPES=[[[0,4,7],''],[[0,3,7],'m'],[[0,3,6],'dim'],[[0,4,8],'aug'],[[0,4,7,10],'7'],[[0,4,7,11],'maj7'],[[0,3,7,10],'m7'],[[0,4,7,9],'6'],[[0,3,7,9],'m6'],[[0,2,7],'sus2'],[[0,5,7],'sus4'],[[0,7],' (open fifth)']];
function chordOf(midis){const pcs=[...new Set(midis.map(m=>(Math.round(m)%12+12)%12))];if(!pcs.length)return '—';if(pcs.length===1)return NAMES[pcs[0]]+' (unison)';for(const root of pcs){const rel=new Set(pcs.map(p=>(p-root+12)%12));for(const [ints,q]of SHAPES)if(ints.length===rel.size&&ints.every(i=>rel.has(i)))return NAMES[root]+q;}return pcs.map(p=>NAMES[p]).join(' · ');}
// Chord symbol from the chord's real pitches, in ABC-safe spelling (Bb, F#).
function chordName(name,key){const c=chordDef(name,key);if(!c)return '';const tones=[0,2,4,...(c.seventh?[6]:[])].map(i=>{const p=c.root+i;return midi(p,c.alter?.[mod7(p)]||0,key);}),pcs=tones.map(m=>m%12),root=pcs[0];
 for(const [ints,q]of SHAPES){const rel=new Set(pcs.map(p=>(p-root+12)%12));if(ints.length===rel.size&&ints.every(i=>rel.has(i)))return spellRoot(c.root,key)+q.trim();}return spellRoot(c.root,key);}
function spellRoot(p,key){const {L,alter}=spell(p,0,key);return L+(alter>0?'#':alter<0?'b':'');}
function abcNote(n,key,seen,withLen=true){if(n.p===null)return 'z'+(withLen&&n.len!==1?n.len:'');const {L,oct,alter}=spell(n.p,n.acc,key),K=KEYS[key],id=L+oct,current=seen.has(id)?seen.get(id):K.sig[L]||0;let prefix='';if(alter!==current){prefix={'-2':'__','-1':'_',0:'=',1:'^',2:'^^'}[alter];seen.set(id,alter);}return prefix+(oct>=5?L.toLowerCase()+"'".repeat(oct-5):L+','.repeat(4-oct))+(withLen&&n.len!==1?n.len:'');}
const clean=t=>String(t).replace(/["\\%\n\r|\[\]!{}]/g,' ').trim();
const DYN={1:'!p!',2:'!mf!',3:'!f!'};
// One block's measure: dynamics from its intensity, a grace note for flowers, an octave for fruit, a fermata on endings.
function blockTokens(n,notes,key,chord,annotate){const seen=new Map(),longest=notes.reduce((b,x,i)=>x.p!==null&&(b<0||x.len>notes[b].len)?i:b,-1),last=notes.reduce((b,x,i)=>x.p!==null?i:b,-1),end=n.type==='leaf'||n.type==='pause'?'!fermata!':'';
 return notes.map((x,i)=>{let t=(i===0?(chord||'')+(annotate?`"^${clean(n.label).slice(0,18)}"`:'')+(DYN[n.intensity]||''):'')+(i===notes.length-1?end:'');
  if(n.bloom==='flowers'&&i===longest)t+=`{${abcNote({p:x.p+1,acc:0,len:1},key,new Map(),false)}}`;
  if(n.bloom==='fruit'&&i===last&&x.p!==null)return t+`[${abcNote(x,key,seen,false)}${abcNote({...x,p:x.p+7},key,seen,false)}]${x.len===1?'':x.len}`;
  return t+abcNote(x,key,seen);}).join(' ');}
function cells(design,s){const cell=new Map();for(const n of design.nodes){const i=s.notes.get(n.id);if(i)cell.set(i.voice+':'+i.depth,n);}return cell;}
function head(design,s){return [`X:1`,`T:${clean(design.title||'My life tree')}`,`M:4/4`,`L:1/8`,`Q:1/4=${s.tempo}`];}
function lines(bars,total){const body=[];for(let m=0;m<total;m+=4)bars.forEach((b,v)=>body.push(`[V:${v+1}] `+b.slice(m,m+4).join(' | ')+(m+4>=total?' |]':' |')));return body;}
// The sheet: one staff per branch, life events written above their measures.
function abc(design,s=score(design)){if(!s.measures)return head(design,s).concat(`K:${s.key}`,'z8|]').join('\n');const cell=cells(design,s);
 const bars=Array.from({length:s.voices},(_,v)=>Array.from({length:s.measures},(_,m)=>{const n=cell.get(v+':'+m),chord=v===0&&s.chords[m]?`"${chordName(s.chords[m],s.key)}"`:'';return n?blockTokens(n,s.notes.get(n.id).notes,s.key,chord,true):chord+'z8';}));
 return head(design,s).concat(Array.from({length:s.voices},(_,v)=>`V:${v+1} clef=treble name="${v?'Voice '+(v+1):'Trunk'}" snm="${v+1}"`),`K:${s.key}`,lines(bars,s.measures)).join('\n');}
// What is played: in ensemble mode each (branch, instrument) pair gets its own track, because an instrument can't change mid-voice; a silent track carries the chords for the harp.
function playAbc(design,s=score(design)){if(!s.measures||s.program>=0)return abc(design,s);const cell=cells(design,s),tracks=[];
 for(let v=0;v<s.voices;v++){const fams=new Set();for(let m=0;m<s.measures;m++){const n=cell.get(v+':'+m);if(n&&n.type!=='pause')fams.add(n.type);}for(const f of fams)tracks.push({v,f});}
 const bars=[Array.from({length:s.measures},(_,m)=>s.chords[m]?`"${chordName(s.chords[m],s.key)}"z8`:'z8'),...tracks.map(({v,f})=>Array.from({length:s.measures},(_,m)=>{const n=cell.get(v+':'+m);return n&&n.type===f?blockTokens(n,s.notes.get(n.id).notes,s.key,'',false):'z8';}))];
 const programs=[46,...tracks.map(({f})=>FAMILY[f].program)];
 // abcjs only honours %%MIDI program after K:, so each track is written as one block: voice, instrument, all its bars.
 return head(design,s).concat(`%%MIDI chordprog 46`,`K:${s.key}`,...bars.flatMap((b,i)=>[`V:${i+1}`,`%%MIDI program ${programs[i]}`,b.join(' | ')+' |]'])).join('\n');}
// The note each Voice leaf wants to sustain, before its pipe is tuned to it.
function leafNotes(design){const s=score(design),out=new Map();for(const n of design.nodes){const i=s.notes.get(n.id);if(n.type!=='leaf'||!i)continue;const last=[...i.notes].reverse().find(x=>x.p!==null);if(last)out.set(n.id,{p:last.p,acc:last.acc,edited:i.edited,key:s.key,hz:hz(last.p,last.acc,s.key)});}return out;}
function measureAbc(notes,key,chord,program=-1){const seen=new Map();return `X:1\nM:4/4\nL:1/8\n${program>=0?`%%MIDI program ${program}\n`:''}K:${key}\n`+(chord?`"${chordName(chord,key)}"`:'')+notes.map(n=>abcNote(n,key,seen)).join(' ')+' |]';}
return {chordOf,KEYS,keyName,INSTRUMENTS,FAMILY,MOTIFS,THEMES,settings,validNotes,validTheme,fit,score,abc,playAbc,leafNotes,measureAbc,label,midi,hz,chordName,lastPitch,develop};
});
