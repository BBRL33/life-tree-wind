// node tools/music-audit.cjs [path to another trusted Dodona checkout]
// Compare the sounding lead, including changes of player. No rendering,
// network access, saved designs or generated audio files are needed.
'use strict';
const path=require('node:path');
const root=process.argv[2]?path.resolve(process.argv[2]):path.join(__dirname,'..');
const load=name=>require(path.join(root,'dist',name+'.js'));
const music=load('music'),model=load('model'),examples=load('examples');

function performance(ex){
 let seed=21;
 const design=model.plant(ex.plan);
 model.grow(design,ex.entries,{node:null,port:0},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
 const score=music.score(design,model.leafSteps(model.layout(design)));
 const bars=score.where.map((m,b)=>{
  const block=score.sections[m],voice=block&&score.notes.get(block.node).voice;
  const part=score.parts[voice??0];
  return part.bars[b].map(e=>{
   const note=e.ps?.[0];
   const pitch=note?music.midi(note.p,note.acc,score.key)+12*part.shift[b]:null;
   return {pitch,len:+e.len.toFixed(3)};
  });
 });
 return {score,bars};
}

function rhythm(bars){
 return bars.map(bar=>bar.map(e=>e.pitch===null?-e.len:e.len).join()).join('/');
}
function relative(bars){
 const base=bars.flat().find(e=>e.pitch!==null)?.pitch;
 return bars.map(bar=>bar.map(e=>[e.pitch===null?'rest':e.pitch-base,e.len].join(':')).join()).join('/');
}
// Run unrelated texts through the offline reader without consulting
// gallery plans. Report shared openings even when the tunes diverge.
function retellings(variant){
 const reader=load('diary'),stories=require('../tests/fixtures/story-corpus.json');
 const themes=new Map(),tunes=new Set();
 for(const story of stories){
  const {bars}=performance(reader.generate(story[variant]));
  const head=relative(bars.slice(0,2));
  if(!themes.has(head))themes.set(head,[]);
  themes.get(head).push(story.id);
  tunes.add(relative(bars));
 }
 return {stories:stories.length,openings:themes.size,melodies:tunes.size,
  sharedOpenings:[...themes.values()].filter(ids=>ids.length>1)};
}
// Jaccard overlap of the distinct two-bar patterns in each song.
// Exclude very sparse windows so a pair of whole notes doesn't count
// as evidence that two entire passages share a rhythmic idea.
function closest(songs){
 const best=songs.map(()=>0);
 let pair=[],maximum=0;
 for(let i=0;i<songs.length;i++)for(let j=0;j<i;j++){
  const a=songs[i].patterns,b=songs[j].patterns;
  if(!a.size||!b.size)continue;
  let shared=0;
  for(const pattern of a)if(b.has(pattern))shared++;
  const match=shared/(a.size+b.size-shared);
  best[i]=Math.max(best[i],match);best[j]=Math.max(best[j],match);
  if(match>maximum){maximum=match;pair=[songs[j].title,songs[i].title];}
 }
 const mean=best.reduce((sum,x)=>sum+x,0)/best.length;
 return {mean:+mean.toFixed(4),maximum:+maximum.toFixed(4),pair};
}

const placements=new Map(),openings=new Set(),heads=new Set(),endings=new Set(),development=new Set();
const phrasing={},forms={};
let wide=0,totalBars=0;
const songs=examples.map(ex=>{
 const {score:s,bars}=performance(ex);
 totalBars+=bars.length;
 const position=s.returns.map(e=>e.bar).join();
 placements.set(position,1+(placements.get(position)||0));
 const entry=s.composition.phrasing||'unspecified';
 phrasing[entry]=(phrasing[entry]||0)+1;
 const plan=s.formPlan;
 if(plan){
  forms[plan.form]=(forms[plan.form]||0)+1;
  const first=plan.development[0];
  if(first)development.add(relative(bars.slice(first.bar,first.bar+2)));
 }
 openings.add(relative(bars.slice(0,2)));
 heads.add(rhythm(bars.slice(0,2)));
 endings.add(rhythm(bars.slice(-4)));
 const before=bars.at(-2).filter(e=>e.pitch!==null).at(-1);
 const after=bars.at(-1).find(e=>e.pitch!==null);
 if(before&&after&&Math.abs(after.pitch-before.pitch)>7)wide++;
 const patterns=new Set();
 for(let b=0;b<bars.length-1;b++){
  const pair=bars.slice(b,b+2);
  if(pair.flat().filter(e=>e.pitch!==null).length>=5)patterns.add(rhythm(pair));
 }
 return {title:ex.name,patterns};
});
console.log(JSON.stringify({
 songs:songs.length,totalBars,phrasing,forms,relativeOpenings:openings.size,
 openingRhythms:heads.size,endingRhythms:endings.size,developmentOpenings:development.size,
 schedules:placements.size,mostUsedSchedule:Math.max(...placements.values()),
 finalJumpsOverFifth:wide,nearestRhythmicOverlap:closest(songs),
 retellings:{short:retellings('tiny'),full:retellings('full')}
},null,2));
