/* A single Woods performance. Extract phrases from Dodona's own scores,
   then write two independent lines above one bass and one harmonic rhythm. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./woods'),require('./model'),require('./music'));
 else root.WoodsMusic=factory(root.TreeWoods,root.TreeModel,root.TreeMusic);
})(typeof self!=='undefined'?self:this,function(W,M,Mu){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),mod=(x,n)=>(x%n+n)%n;
const rest=len=>({ps:null,len}),tone=(p,len,vel=1)=>({ps:[p],len,vel});
const ignore=new Set([
 'about after again almost along already always among another answered anyone anything around',
 'asked away back because been before began behind being both called came certain',
 'changed closed coming complete could days decided different during each eight eighth eleven',
 'enough even evening every everybody everyone everything everywhere extra felt fifth finally finished',
 'first five following found four fourth friend friends from going happened have heard',
 'here herself himself hour hours hundred important instead into just keeping kept knew',
 'last later leaving listen little long looked looking made making managed many minute',
 'minutes missed months more morning moved myself name needed neither never next night',
 'nine ninth nobody nothing once only opened other others ourselves over people player',
 'players promised question quiet really remember right said same saying second seconds seven',
 'seventh several shared should single sitting sixth small some somebody someone something sometimes',
 'song sounded started starting stayed still stopped stories story suddenly taking talked telling',
 'tenth than that their them then there these they thirty this those thought',
 'three through time today together told took tried trying turned twelve twenty until',
 'very voice waited waiting walked want wanted watched week weeks went were what',
 'when where while whole with without working would year years'
].join(' ').split(' '));
// Prefer concrete images, names and phrases to an emotion or a scene.
const subjects=[
 ['recording','recording recordings recorder recorded record tape microphone headphones 录音 耳机'],
 ['leaving home','emigrated emigrating immigration immigrant immigrated 离乡 移民'],
 ['a railway journey','train trains railway railroad platform 火车 车站 铁路'],
 ['playing music','concert recital rehearsal rehearsals performance audition practising practicing pianist piano violin trumpet guitar trombone accordion orchestra clarinet saxophone drummer 演出 排练 钢琴 小提琴'],
 ['photographs','album photos photo photograph photographs camera 相机 照片'],
 ['a journey home','homecoming returning hometown homeward 返乡 回家'],
 ['school','school classroom classmate classmates homework teacher teachers 学校 老师 同学'],
 ['a wedding','wedding married weddingday bride marriage 婚礼 结婚'],
 ['a hospital','hospital hospitals patient surgery operation nurse 医院 手术'],
 ['saying goodbye','funeral funeralservice goodbye farewell burial mourning 葬礼 告别'],
 ['letters','letter letters envelope envelopes postcard postcards 信封 明信片'],
 ['a family meal','kitchen cooking recipe recipes cooked dinner supper 厨房 菜谱 晚饭'],
 ['a parent','mother mum mom father dad parents parent mama papa 妈妈 爸爸 父亲 母亲'],
 ['grandparents','grandmother grandfather grandma grandpa grandparents 爷爷 奶奶 外婆 外公'],
 ['siblings','sister sisters brother brothers sibling siblings 哥哥 姐姐 弟弟 妹妹']
];
const topics=new Map();
for(const [name,list] of subjects)for(const token of list.split(' '))topics.set(token,name);
function evidence(d){
 const terms=new Map();
 function record(key,label,node,weight){
  const old=terms.get(key);
  if(!old)terms.set(key,{label,node,weight});
  else{
   if(!old.node||weight>old.weight&&node)old.node=node||old.node;
   old.weight=Math.max(old.weight,weight)+.25;
  }
 }
 function scan(text,node,motif=false){
  if(!text||/^(Their voice in your song\.|你的歌里，有他们的声音。)$/i.test(text))return;
  const words=text.normalize('NFKC').match(/[\p{Script=Han}]+|[\p{L}\p{M}]+|\d{4}/gu)||[];
  let prior='';
  for(const [i,original] of words.entries()){
   const word=original.toLowerCase();
   // A short name such as Dee or June can matter more than a long word.
   // Require at least one mention away from the start of a sentence.
   if(!motif&&/^\p{Lu}\p{Ll}{2,}$/u.test(original)&&!topics.has(word)&&!ignore.has(word)&&
    !/^(The|She|Her|His|Our|One|Two|All|But|Not|And|How|Who|For|Now|You|Can|Old|New|Day|Had|Was|Did|Out|Off|Let|Got|Any|Too|Why|Yet)$/.test(original))
    record('#'+word,original,node,i?3.8:1.2);
   if(/^(?:19|20)\d\d$/.test(word))record('#'+word,word,node,3);
   const han=/\p{Script=Han}/u.test(word);
   const tokens=han?Array.from({length:word.length-1},(_,i)=>word.slice(i,i+2)):[word];
   for(const token of tokens){
    if(topics.has(token))record('@'+topics.get(token),topics.get(token),node,2.4);
    if(han?/[的了我你他她是有就不在这那也和]/.test(token):token.length<4||ignore.has(token)){prior='';continue;}
    const stem=token.replace(/([a-z]{4,}[^s])s$/,'$1');
    if(ignore.has(stem)){prior='';continue;}
    record(stem,token,node,motif?3.25:han?2.45:word.length>=6||topics.has(token)?2.8:1.7);
    if(prior&&!han)record(prior+' '+stem,prior+' '+token,node,4.8);
    prior=han?'':stem;
   }
  }
 }
 for(const n of d.nodes){
  if(n.type==='branch')continue;
  scan(n.note||n.motivation||(n.label!==M.TYPES[n.type]?.label?n.label:null),n.id);
 }
 for(const m of d.analysis?.motifs||[])scan(m.image,null,true);
 return terms;
}
function overlap(a,b,meaning=''){
 const matches=[];
 for(const [word,x] of a)if(b.has(word)){
  const y=b.get(word);
  const score=x.weight+y.weight+(meaning.toLowerCase().includes(word)?1:0);
  if(score>=4.75)matches.push({word,label:x.label,score,left:x.node,right:y.node});
 }
 matches.sort((x,y)=>y.score-x.score||y.label.length-x.label.length);
 if(matches.length)return matches[0];
 if(/\b(?:both|together|shared|the same|our)\b|一起|共同|同一个/i.test(meaning))
  return {word:meaning,label:meaning,score:4.5};
 return null;
}
function connected(w,start){
 if(!w.trees.length)return [];
 const ids=W.order(w,start);
 // With no roads yet, every imported tree takes part.
 if(!w.links.length)for(const t of w.trees)if(!ids.includes(t.id))ids.push(t.id);
 return ids.map(id=>w.trees.find(t=>t.id===id)).filter(t=>t.design.nodes.length);
}
function source(t){
 const d=t.design,score=Mu.score(d,M.leafSteps(M.layout(d)));
 const voices=score.parts.filter(p=>p.kind==='voice');
 const program=voices[0]?.prog[0]??Mu.ENSEMBLES[score.ensemble].leads[0].program;
 const instrument=Mu.leadName(score);
 return {id:t.id,title:d.title,terms:evidence(d),score,voices,instrument,program};
}
function passages(w,trees){
 // Start with an actual connection, cover the reachable trees, and
 // bring back important meetings even when they span different paths.
 const edges=[];
 for(let i=0;i<trees.length;i++)for(let j=i+1;j<trees.length;j++){
  const a=trees[i],b=trees[j],link=w.links.find(l=>l.from===a.id&&l.to===b.id||l.from===b.id&&l.to===a.id);
  const meaning=link?.meaning||'',match=overlap(a.terms,b.terms,meaning);
  edges.push({a,b,meaning,match,direct:!!link});
 }
 const seen=new Set([trees[0]]),pairs=[];
 while(seen.size<trees.length){
  const candidates=edges.filter(e=>seen.has(e.a)!==seen.has(e.b));
  const weight=e=>Number(e.direct)*20+(e.match?.score||0);
  candidates.sort((a,b)=>weight(b)-weight(a));
  const edge=candidates[0];
  pairs.push(edge);seen.add(edge.a);seen.add(edge.b);
 }
 const meetings=edges.filter(e=>e.match).sort((a,b)=>Number(b.direct)-Number(a.direct)||b.match.score-a.match.score);
 const first=pairs[0],plan=[];
 const add=(pair,kind,bars,reverse=false)=>plan.push({...pair,kind,bars,reverse});
 add(first,'opening',8);
 const chosen=meetings.slice(0,Math.min(3,Math.ceil(trees.length/2)));
 if(trees.length===2)add(first,'exchange',8,true);
 for(const pair of pairs){
  if(pair!==first)add(pair,'exchange',trees.length>6?4:8);
  if(chosen.includes(pair))add(pair,'meeting',8);
 }
 for(const pair of chosen)if(!pairs.includes(pair))add(pair,'meeting',8);
 add(first,'return',8,false);
 return plan;
}

// Read the foreground in score order. A voice change inside the story
// can carry its theme, so prefer the first sounding strand in each bar.
function extract(tree,node){
 const {score,voices}=tree;
 const section=score.sections.find(s=>s.node===node);
 const start=section?.start??score.intro,end=section?start+section.bars:score.coda;
 const bars=[];
 for(let b=start;b<end&&bars.length<4;b++){
  const line=voices.find(p=>p.bars[b]?.some(e=>e.ps?.length));
  if(!line)continue;
  const notes=line.bars[b].map(e=>({p:e.ps?.at(-1)?.p??null,len:e.len,accent:e.accent}));
  if(!notes.some(e=>Number.isFinite(e.p)))continue;
  bars.push({notes,harm:score.harm[b]});
 }
 if(!bars.length&&section)return extract(tree,null);
 if(!bars.length)bars.push({notes:score.theme.map(([p,len])=>({p,len})),harm:score.harm[0]});
 return bars;
}
const sequence=bars=>bars.flatMap(bar=>bar.notes.filter(n=>Number.isFinite(n.p)).map(n=>n.p));
function intervals(bars){
 const notes=sequence(bars);
 return notes.length<2?[1,-2,1]:notes.slice(1).map((p,i)=>clamp(p-notes[i],-4,4));
}
// A new two-bar subject uses one memory's interval sizes and the other
// one's direction. The shared image changes its rhythm and turning point.
function subject(pair){
 const {a,b,match}=pair;
 const left=extract(a,match.left),right=extract(b,match.right);
 const x=intervals(left),y=intervals(right);
 const rand=Mu.rng([match.word,pair.meaning,sequence(left),sequence(right),a.title,b.title].join('|'));
 const rhythms=[[2,1,1,3,1],[3,1,2,2],[1,2,1,4],[2,3,1,2],[1,1,3,1,2],[2,2,4],[1.5,.5,2,1,3],[4,1,1,2]];
 let p=0,k=0;
 const make=(swap)=>{
  const durations=rhythms[Math.floor(rand()*rhythms.length)];
  return durations.map((len,j)=>{
   const from=x[k%x.length],to=y[k%y.length];
   if(k++)p+=Math.sign((swap?from:to)||(rand()<.5?-1:1))*Math.max(1,Math.abs(swap?to:from));
   if(Math.abs(p)>5)p-=Math.sign(p)*5;
   if(j===durations.length-1&&swap)p=rand()<.5?0:2;
   return {p,len,accent:j===0};
  });
 };
 const call=make(false),answer=make(true);
 return [call,answer,call.map(n=>({...n,p:n.p+1})),answer.map(n=>({...n,p:-n.p}))];
}
const toMinor={I:'i',ii:'iio',ii7:'iiø7',iii:'III',IV:'iv',vi:'VI',bVII:'VII','V7/V':'V7','V7/vi':'V7/III','V7/IV':'V7/iv'};
const toMajor={i:'I',iio:'ii','iiø7':'ii7',III:'iii',iv:'IV',v:'V',VI:'vi',VII:'bVII','V7/III':'V7/vi','V7/iv':'V7/IV'};
function harmony(key,pair,j,phrase){
 const minor=Mu.KEYS[key].minor,home=minor?'i':'I',sub=minor?'iv':'IV',pre=minor?'iiø7':'ii7';
 const last=j===pair.bars-1,close=pair.kind==='return';
 if(close&&last)return [home];
 if(close&&j===pair.bars-2)return [pre,'V7'];
 if(last)return pair.kind==='meeting'?[home]:['V7'];
 if(j===0&&pair.kind==='opening')return [home];
 if(pair.kind==='meeting'){
  // Tension in the linked moments decides whether the new theme
  // opens away from home or on the subdominant.
  const tense=[pair.a,pair.b].some((t,i)=>t.score.sections.find(s=>s.node===(i?pair.match.right:pair.match.left))?.tension>.55);
  return [tense?[minor?'VI':'vi']:[sub],[minor?'III':'iii'],[sub],[pre,'V7'],[home],[minor?'VI':'vi'],[sub,'V7']][j];
 }
 const map=minor?toMinor:toMajor;
 return (phrase.harm||[home]).map(name=>Mu.chordSteps(name,key)?name:map[name]||home);
}

const pitch=(n,key)=>Mu.midi(n.p,n.acc||0,key);
function part(id,name,kind,program,bars){
 return {id,name,kind,prog:Array(bars).fill(program),shift:Array(bars).fill(0),
  bars:Array.from({length:bars},()=>[rest(8)]),dyn:Array(bars).fill(0)};
}
function held(line,key){
 const out=[];let pos=0;
 for(const note of line){
  if(note.ps)for(const n of note.ps)out.push({start:pos,end:pos+note.len,m:pitch(n,key)});
  pos+=note.len;
 }
 return out;
}
function choices(chord,key,low,high){
 const notes=[];
 for(const tone of Mu.chordNotes(chord,key))for(let oct=-6;oct<=6;oct++){
  const n={...tone,p:tone.p+7*oct},m=pitch(n,key);
  if(m>=low&&m<=high)notes.push({n,m});
 }
 return notes;
}
function best(pool,cost){
 let winner,score=Infinity;
 for(const option of pool){
  const value=cost(option);
  if(value<score){winner=option;score=value;}
 }
 return winner;
}
function pulse(source,bar,sparse){
 // Alternate retimed fragments with sustained answers. The gaps allow
 // the other tree's anacrusis and final consonants to come through.
 const notes=source.filter(n=>Number.isFinite(n.p));
 if(!notes.length)return [{p:0,len:8}];
 const at=i=>notes[Math.min(notes.length-1,i)].p;
 if(sparse)return [{p:at(0),len:bar%2?4:6},{p:null,len:bar%2?4:2}];
 const duration=notes[0].len;
 if(bar%4===1&&duration>=3)return [{p:at(0),len:5},{p:at(1),len:2},{p:null,len:1}];
 if(bar%4===3&&duration<=1)return [{p:at(0),len:3},{p:at(1),len:1},{p:at(2),len:2},{p:null,len:2}];
 if(bar===4)return [{p:at(0),len:8}];
 switch(bar%4){
  case 0:return [{p:at(0),len:4},{p:at(1),len:2},{p:null,len:2}];
  case 1:return [{p:null,len:2},{p:at(0),len:3},{p:at(1),len:1},{p:at(2),len:2}];
  case 2:return notes.length>5?[{p:at(0),len:3},{p:at(2),len:1},{p:at(4),len:4}]:source;
  default:return [{p:at(0),len:6},{p:null,len:2}];
 }
}
// Select sounding pitches inside the player's compass. Strong notes land
// on the local chord. Short weak notes can pass between its chord tones.
// Check every note the other player holds across this note, not just attacks.
function line(tree,pattern,chords,key,role,others,final){
 const [lo,hi]=Mu.RANGE[tree.program]||[48,90];
 const low=Math.max(role===2?45:50,lo),high=Math.min(hi,role===2?77:86);
 const centre=clamp(role===0?72:role===1?61:55,low+3,high-3);
 const sounding=others.flatMap(part=>held(part,key));
 const out=[];let pos=0,previousStep=tree.step;
 const pools=chords.map(c=>choices(c,key,low,high));
 for(const note of pattern){
  if(pos>=8)break;
  const len=Math.min(8-pos,note.len);
  if(!Number.isFinite(note.p)){out.push(rest(len));pos+=len;continue;}
  const pool=pools[pos>=4&&chords.length>1?1:0].slice();
  const delta=previousStep==null?0:clamp(note.p-previousStep,-4,4);
  const prior=tree.last??centre;
  const desired=clamp(prior+delta*1.8,centre-8,centre+8);
  const strong=pos%4===0||len>2||final;
  if(!strong&&Math.abs(delta)<=2){
   for(let p=note.p-21;p<=note.p+21;p++){
    const n={p,acc:0},m=pitch(n,key);
    if(m>=low&&m<=high&&!pool.some(t=>t.m===m))pool.push({n,m,passing:true});
   }
  }
  const heldOver=sounding.filter(o=>o.start<pos+len&&o.end>pos);
  const chosen=best(pool,({m,n,passing})=>{
   let cost=Math.abs(m-desired)+.38*Math.abs(m-centre)+.23*Math.abs(m-prior);
   if(passing)cost+=len>1?1.4:.7;
   if(m===prior&&delta)cost+=2.6;
   if(previousStep==null&&!final&&role===0){
    const diff=mod(n.p-note.p,7);
    cost+=Math.min(diff,7-diff)*1.6;
   }
   if(delta*(m-prior)<0)cost+=2.3;
   if(final&&role===0&&mod(n.p,7)!==0)cost+=40;
   if(final&&role===1&&mod(n.p,7)!==2)cost+=9;
   for(const o of heldOver){
    const gap=Math.abs(o.m-m),ic=gap%12;
    if(gap<3)cost+=25;
    if(ic===1||ic===11||ic===6)cost+=13;
    else if(ic===0||ic===2||ic===10)cost+=4;
    if(m>=o.m)cost+=5;
   }
   return cost;
  });
  const event=tone(chosen.n,len,role===0?1:.94);
  if(note.accent&&role===0)event.accent=true;
  const last=out.at(-1);
  if(last?.ps&&chosen.m===prior&&!event.accent&&(role||pos%4!==0))last.len+=len;
  else out.push(event);
  pos+=len;previousStep=note.p;tree.last=chosen.m;
 }
 if(pos<8)out.push(rest(8-pos));
 tree.step=previousStep;
 return out;
}
// The ending gathers every player. Spread the inner voices across
// octaves of the closing harmony, then let their entrances overlap.
function resolution(tree,key,chord,lines,index){
 const [low,high]=Mu.RANGE[tree.program]||[48,89];
 const used=lines.flatMap(l=>held(l,key).map(x=>x.m));
 const pool=choices(chord,key,Math.max(low,43),Math.min(high,86));
 const target=clamp(tree.last??60,low,high);
 const {n}=best(pool,({m})=>{
  let cost=Math.abs(m-target)*.5;
  for(const pitch of used){
   if(m===pitch)cost+=27;
   else if(mod(m-pitch,12)===0)cost+=4;
   if(Math.abs(m-pitch)<3)cost+=8;
  }
  return cost;
 });
 const entry=.5+index%6*.5;
 return [rest(entry),tone(n,6-entry),rest(2)];
}
function accompany(s,b,lines,phase,final){
 const {key,harm,bass,keys}=s,bar=harm[b],roots=[],fig=[];
 const heldNotes=lines.flatMap(part=>held(part,key));
 const quiet=heldNotes.length>7||phase===3;
 bar.forEach((chord,i)=>{
  const len=8/bar.length,at=i*len;
  const root=Mu.chordRoot(chord,key),m=36+mod(root,12);
  const fifth=choices(chord,key,m+5,m+9).find(x=>x.m-m===7);
  if(!final&&len===8&&phase===2&&fifth)
   roots.push(tone({m},4),rest(1),tone(fifth.n,3,.75));
  else roots.push(tone({m},final?6:len,final?.76:.94));
  if(final)roots.push(rest(2));
  const pool=choices(chord,key,49,66);
  const centre=best(pool,({m})=>Math.abs(m-(s.inner??56))+.55*Math.abs(m-56)+
   heldNotes.reduce((n,x)=>n+(Math.abs(x.m-m)<3?6:0),0));
  s.inner=centre.m;
  const other=best(pool,({m})=>Math.abs(m-centre.m-5)+(mod(m-centre.m,12)===0?15:0)+
   heldNotes.reduce((n,x)=>n+(Math.abs(x.m-m)<3?7:0),0));
  if(final)fig.push({ps:[centre.n,other.n],len:6,vel:.72,roll:true},rest(2));
  else if(quiet||len===4)fig.push(rest(1),tone(centre.n,len-1));
  else if(phase===1)fig.push(tone(centre.n,3),tone(other.n,1),rest(2),tone(centre.n,2));
  else fig.push(rest(2),tone(centre.n,2),tone(other.n,3,.87),rest(1));
 });
 bass.bars[b]=roots;bass.dyn[b]=.79;keys.bars[b]=fig;keys.dyn[b]=.68;
}
function clock(s){
 // The conductor and the progress display share a single tempo map.
 s.clock=[0];s.bpm=[];s.swell=[];
 for(let q=0;q<s.bars*4;q++){
  const b=Math.floor(q/4),sec=s.sections[s.where[b]];
  const phase=(q-sec.start*4)/(sec.bars*4);
  const breath=Math.max(0,(phase-.78)/.22);
  const end=Math.max(0,(q/4-s.bars+2)/2);
  const bpm=s.tempo*(1+.016*Math.sin(phase*2*Math.PI)-.045*breath-.16*end);
  s.bpm.push(bpm);
  s.clock.push(s.clock.at(-1)+60/bpm);
  s.swell.push((sec.kind==='meeting'?1.01:.91)+.065*Math.sin(phase*Math.PI)-.16*end);
 }
}
function compose(woods,start){
 const w=W.validate(woods);
 const trees=connected(w,start).map(source).filter(t=>t.score.bars);
 if(!trees.length)throw Error('Add a story to a tree first.');
 if(trees.length===1){
  const {score,title,id}=trees[0];
  return {id,title,score,midi:Mu.midiFile(score),seconds:Mu.seconds(score),banks:Mu.ENSEMBLES[score.ensemble].banks};
 }
 const plan=passages(w,trees);
 const bars=plan.reduce((sum,p)=>sum+p.bars,0);
 const s={key:w.key,tempo:w.tempo,ensemble:'chamber',intro:0,coda:bars-1,bars,total:bars*8,
  sections:[],starts:[],spans:[],where:[],harm:[],parts:[],swing:trees.every(t=>t.score.swing)};
 const banks=new Set(['piano']);
 for(const [index,t] of trees.entries()){
  t.part=part(String(index+1),t.instrument,'voice',t.program,bars);
  t.part.tree=t.id;s.parts.push(t.part);
  for(const bank of Mu.ENSEMBLES[t.score.ensemble].banks)banks.add(bank);
  t.phrase=extract(t);
  const turn=t.score.sections.find(s=>s.role==='turn')||t.score.sections[t.score.dramaturgy?.peak];
  t.development=extract(t,turn?.node);
 }
 s.bass=part('Bs','Piano bass','bass',0,bars);
 s.keys=part('Hp','Piano','harp',0,bars);
 s.parts.push(s.bass,s.keys);
 let bar=0,memory=null;
 for(const pair of plan){
  const {a,b,kind,match}=pair;
  const phraseFor=t=>kind==='exchange'&&t.heard?t.development:t.phrase;
  const shared=kind==='meeting'?subject(pair):null;
  if(shared)memory={pair,shared};
  for(let j=0;j<pair.bars;j++,bar++){
   const reverse=pair.reverse!==(j>=pair.bars/2),leader=reverse?b:a,reply=reverse?a:b;
   const phase=j%4,final=bar===bars-1;
   const reprise=kind==='return'&&memory&&j>=4&&j<7;
   const guests=trees.filter(t=>t!==leader&&t!==reply);
   const gather=kind==='return'&&guests.length>0;
   const group=[leader,reply];
   if(gather&&j>=2){
    if(final)group.push(...guests);
    else group.push(...guests.slice(0,j>=4?2:1));
   }
   const phrase=phraseFor(leader)[phase%phraseFor(leader).length];
   const harmonyBar=harmony(w.key,pair,j,phrase);
   s.harm.push(harmonyBar);
   if(!phase||pair.bars===4&&j===2||gather&&(j===2||final)){
    const section={kind,start:bar,bars:pair.bars===4||gather&&j<4?2:gather?final?1:3:4,
     ids:group.map(t=>t.id),titles:group.map(t=>t.title),players:group.map(t=>t.instrument),
     meaning:pair.meaning,theme:shared?match.label:reprise?memory.pair.match.label:'',
     label:final?'All trees together':({opening:'Opening duet',exchange:'Melodies trade places',meeting:'New shared theme',return:'Final return'})[kind]};
    s.sections.push(section);s.spans.push(section.bars);s.starts.push(bar);
   }
   s.where.push(s.sections.length-1);
   const foreground=final?[{p:0,len:6},{p:null,len:2}]:shared?shared[phase]:reprise?memory.shared[phase]:phrase.notes;
   const response=shared?shared[(phase+2)%4]:phraseFor(reply)[(j+1)%phraseFor(reply).length].notes;
   const patterns=[foreground,final?foreground:pulse(response,j,false)];
   const lines=[];
   for(const [role,tree] of group.entries()){
    if(phase===0||tree.prevBar!==bar-1)tree.step=null;
    if(tree.prevBar!==bar-1)tree.last=null;
    const pattern=patterns[role]||pulse(tree.phrase[phase%tree.phrase.length].notes,j+role,true);
    const notes=final&&role>=2?resolution(tree,w.key,harmonyBar[0],lines,role-2):
     line(tree,pattern,harmonyBar,w.key,Math.min(role,2),lines,final);
    lines.push(notes);
    tree.part.bars[bar]=notes;tree.prevBar=bar;
    tree.part.dyn[bar]=([.83,.66][role]??.47/Math.sqrt(Math.max(1,(group.length-2)*.58)))*(kind==='meeting'?1.03:1);
   }
   accompany(s,bar,lines,phase,final);
  }
  a.heard=b.heard=true;
 }
 clock(s);
 delete s.bass;delete s.keys;delete s.inner;
 return {id:'together',title:w.title,score:s,banks:[...banks],seconds:Mu.seconds(s),midi:Mu.midiFile(s),together:true};
}
return {compose,connected};
});
