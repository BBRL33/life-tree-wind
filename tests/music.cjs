'use strict';
const assert=require('node:assert/strict');
const M=require('../dist/model.js'),T=require('../dist/music.js');
const piece=(d,scale='pentatonic')=>T.compose(d,M.layout(d),M.resonance,scale);
// Every phrase is contiguous, in range, loops with a rest, and lands on its leaf's pitch class.
const d=M.sample();for(const scale of Object.keys(T.SCALES)){const p=piece(d,scale),lay=M.layout(d);assert.equal(p.voices.length,d.nodes.filter(n=>n.type==='leaf').length);
 for(const v of p.voices){let t=0;for(const n of v.notes){assert.equal(n.start,t);assert(n.dur>=1&&Number.isFinite(n.freq)&&n.vel>0&&n.vel<=1);assert(n.midi>=48&&n.midi<=96,`${scale} ${n.midi}`);t+=n.dur;}assert.equal(v.length,t);assert(v.cycle>v.length);
  const last=v.notes[v.notes.length-1],S=T.scaleTools(scale,['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'].indexOf(p.root)),target=S.toMidi(S.nearest(T.midiOf(M.resonance(lay.get(v.id),d))));
  assert.equal(((last.midi-target)%12+12)%12,0,'phrase lands on the leaf pitch class');}}
// Sideways shift sets the contour and mirroring flips it.
const line=mirror=>{const a=M.newNode('growth',null,0,'a'),b=M.newNode('success','a',0,'b'),c=M.newNode('leaf','b',0,'c');b.mirror=mirror;return {...M.empty(),nodes:[a,b,c]};};
const up=piece(line(false)).voices[0].notes,down=piece(line(true)).voices[0].notes;
assert(up[2].midi>up[1].midi&&down[2].midi<down[1].midi&&up[0].midi===up[1].midi);
// Strongly winding blocks add a neighbour-note ornament; every block type composes.
const winding={...M.empty(),nodes:[M.newNode('conflict',null,0,'a'),M.newNode('leaf','a',0,'b')]};assert.equal(piece(winding).voices[0].notes.length,3);
for(const type of Object.keys(M.TYPES).filter(t=>M.outputCount(M.newNode(t))>0)){const x={...M.empty(),nodes:[M.newNode(type,null,0,'a'),M.newNode('leaf','a',0,'b')]};assert(piece(x).voices[0].notes.every(n=>Number.isFinite(n.freq)));}
assert.deepEqual(piece(M.empty()).voices,[]);
// Phrases repeat on their own cycle; tempo follows wind within bounds.
const v0=piece(d).voices[0];assert.deepEqual(T.notesAt(piece(d),v0.cycle).filter(n=>n.voice===v0.id).map(n=>n.midi),T.notesAt(piece(d),0).filter(n=>n.voice===v0.id).map(n=>n.midi));
assert.equal(T.tempo(0),56);assert.equal(T.tempo(40),140);assert(T.tempo(9)>T.tempo(5));
// Serial protocol shared with arduino/life_tree_wind.
assert.deepEqual(T.parseLine('W,3.50,-1\r'),{type:'wind',speed:3.5,direction:null});
assert.deepEqual(T.parseLine('W,55,370'),{type:'wind',speed:40,direction:10});
assert.deepEqual(T.parseLine('I,life-tree-wind v1 · potentiometer demo'),{type:'info',text:'life-tree-wind v1 · potentiometer demo'});
for(const bad of ['','W,','W,abc,-1','N,440,100','garbage'])assert.equal(T.parseLine(bad),null);
assert.equal(T.noteCommand(440.4,305.6),'N,440,306\n');assert.equal(T.noteCommand(5,99999),'N,31,4000\n');
assert.equal(T.leafCommand([1,2,3,4,5,6,7,8,9].map(i=>i*100)),'L,100,200,300,400,500,600,700,800\n');
const set=T.noteSet(piece(d));assert(set.length>=2&&set.length<=8&&set.every((f,i)=>i===0||f>set[i-1]));
assert.equal(T.gustiness([5,5,5,5]),0);assert(T.gustiness([2,8,3,9,1])>50);assert.equal(T.gustiness([0,0,.1]),0);
// The chosen scale is saved with the design; unknown values fall back.
assert.equal(M.validate({...d,music:{scale:'dorian'}}).music.scale,'dorian');assert.equal(M.validate({...d,music:{scale:'nope'}}).music.scale,'pentatonic');assert.equal(M.validate({...d,music:undefined}).music.scale,'pentatonic');
console.log('PASS composer phrases, contour, ornaments, cycles, tempo, serial protocol and saved scale');
