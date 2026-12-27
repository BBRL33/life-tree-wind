'use strict';
const assert=require('node:assert/strict');
const X=require('../dist/woods-examples'),W=require('../dist/woods'),M=require('../dist/model'),Mu=require('../dist/music');
const Mix=require('../dist/woods-music');

// Verify actual note-on and note-off intervals in the exported MIDI. The
// last two tracks are the accompaniment and must not count as other trees.
function readTracks(bytes){
 const data=Buffer.from(bytes),tracks=[];
 assert.equal(data.toString('ascii',0,4),'MThd');
 let pos=14;
 function variable(){
  let n=0,byte;
  do{byte=data[pos++];n=128*n+(byte&127);}while(byte&128);
  return n;
 }
 for(let i=0;i<data.readUInt16BE(10);i++){
  assert.equal(data.toString('ascii',pos,pos+4),'MTrk');
  const end=pos+8+data.readUInt32BE(pos+4);
  pos+=8;
  const events=[];
  let tick=0;
  while(pos<end){
   tick+=variable();
   const status=data[pos++],type=status&240,channel=status&15;
   if(status===255){pos++;const length=variable();pos+=length;continue;}
   assert.notEqual(channel,9);
   const pitch=data[pos++],value=type===192?null:data[pos++];
   assert(pitch<=127&&value<=127);
   if(type===144||type===128)events.push({tick,channel,pitch,on:type===144&&value>0});
  }
  assert.equal(pos,end);tracks.push(events);
 }
 return tracks.slice(1,-2);
}
function audit(w){
 const snapshot=JSON.stringify(w);
 const {score:s,together,midi,seconds,banks}=Mix.compose(w);
 assert(together);assert.equal(s.key,w.key);assert.equal(s.tempo,w.tempo);
 assert.equal(snapshot,JSON.stringify(w));
 assert.equal(s.bars,s.sections.reduce((n,m)=>n+m.bars,0));
 assert(banks.includes('piano'));
 const tracks=readTracks(midi);
 assert.equal(tracks.length,w.trees.length);
 assert.equal(new Set(tracks.map(track=>track[0].channel)).size,tracks.length);
 const playing=new Set(),overlap=new Set();
 let most=0,lastTick=0;
 for(const e of tracks.flat().sort((a,b)=>a.tick-b.tick)){
  if(e.tick>lastTick&&playing.size>=2)overlap.add(Math.floor(lastTick/1920));
  if(e.on)playing.add(e.channel);else playing.delete(e.channel);
  most=Math.max(most,playing.size);lastTick=e.tick;
 }
 assert.equal(most,tracks.length,'every tree joins the last chord');
 assert.equal(overlap.size,s.bars,w.title+' contains an unaccompanied bar');
 assert.equal(playing.size,0);
 assert.equal(s.clock.length,4*s.bars+1);
 assert(Math.abs(Mu.eighthAt(s,seconds*1000)-s.bars*8)<.001);
 for(const [i,section] of s.sections.entries()){
  assert.equal(Mu.depthAt(s,section.start*8),i);
  assert.equal(Mu.depthAt(s,(section.start+section.bars)*8-.01),i);
  const voices=s.parts.filter(p=>p.tree&&p.bars[section.start].some(n=>n.ps));
  assert.deepEqual(new Set(section.ids),new Set(voices.map(p=>p.tree)));
 }
 for(const p of s.parts){
  const [low,high]=Mu.RANGE[p.prog[0]]||[36,96];
  for(const bar of p.bars){
   assert(Math.abs(bar.reduce((n,e)=>n+e.len,0)-8)<.001);
   for(const note of bar.flatMap(e=>e.ps||[])){
    const pitch=note.m??Mu.midi(note.p,note.acc,s.key);
    assert(pitch>=low&&pitch<=high&&Number.isInteger(pitch));
   }
  }
 }
 return s;
}
for(const e of X.list)audit(X.build(e.id));
const w=X.build('shores'),item=Mix.compose(w);
assert.deepEqual(item.midi,Mix.compose(w).midi,'stable playback');
assert.equal(item.score.sections[0].ids[0],w.trees[0].id);
assert.equal(Mix.compose(w,w.trees[2].id).score.sections[0].ids[0],w.trees[2].id);
assert(item.score.sections.some(s=>s.theme==='headphones'));
const blank=W.empty();
assert.throws(()=>Mix.compose(blank),/story/);
const solo=W.add(blank,M.sample());
assert.deepEqual(Mix.compose(solo).midi,W.playlist(solo)[0].prepare().midi);
const two=W.add(solo,M.sample());
assert(!audit(two).sections.some(s=>s.kind==='meeting'),'common block types alone are insufficient');
for(const [a,b,detail] of [
 ['I met Dee at the pier.','Dee kept the ticket.','Dee'],
 ['I arrived in 1998.','We graduated in 1998.','1998'],
 ['奶奶带我去车站。','在车站我第一次见到他。','车站']
]){
 const stories=structuredClone(two);
 stories.trees[0].design.nodes[0].note=a;
 stories.trees[1].design.nodes[0].note=b;
 assert(Mix.compose(stories).score.sections.some(s=>s.theme===detail),'shared '+detail);
}
const related=W.connect(two,'tree-1','tree-2','Our old rehearsal room');
const newTheme=audit(related),meeting=newTheme.sections.find(s=>s.kind==='meeting');
assert(meeting);
const line=newTheme.parts[0].bars;
assert.notDeepEqual(line.slice(0,4),line.slice(meeting.start,meeting.start+4));
const other=structuredClone(related);
other.links[0].meaning='Our first trip to Italy';
assert.notDeepEqual(Mix.compose(other).midi,Mix.compose(related).midi);
const detached=W.add(related,M.sample());
assert.equal(Mix.compose(detached).score.parts.filter(p=>p.tree).length,2);
assert(!Mix.compose(detached,'tree-3').together);
const dozen=X.build('shores');
let many=W.empty();
for(let i=0;i<12;i++)many=W.add(many,dozen.trees[i%3].design);
audit({...many,tempo:140,key:'Gm'});
console.log('PASS simultaneous story tracks, new themes, section clock, unchanged originals and 12-tree finale');
