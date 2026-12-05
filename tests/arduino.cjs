'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const M=require('../dist/model.js'),Mu=require('../dist/music.js'),A=require('../dist/arduino.js');
const d=M.sample(),lay=M.layout(d),s=Mu.score(d,M.leafSteps(lay)),p=A.plan(d,lay,s,i=>M.resonance(i,d));
assert.equal(p.flaps.length,2);assert.equal(p.total,s.total);
// Each leaf's flap is open while its own sustained note plays (its two bars), and again in the last chord.
for(const f of p.flaps){const info=s.notes.get(f.id);assert(A.maskAt(p,s.total-4)&(1<<p.flaps.indexOf(f)),`${f.id} open in the last chord`);assert(A.maskAt(p,info.at+9)&(1<<p.flaps.indexOf(f)),`${f.id} open on its own note`);for(const [a,l]of f.spans)assert(l>0&&a+l<=p.total);}
assert.equal(A.maskAt(p,p.total+5),0);
const files=A.kit(p);assert.deepEqual(files.map(f=>f.name),['life-tree-wind/life-tree-wind.ino','wiring.svg','README.txt']);assert.match(files[1].data,/^<svg/);
// Compile the generated sketch for the Nano ESP32 when arduino-cli and the board package are installed.
let cli=true;try{execFileSync('arduino-cli',['version'],{stdio:'ignore'});}catch{cli=false;}
if(cli){const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'life-tree-ino-')),sk=path.join(dir,'life-tree-wind');fs.mkdirSync(sk);fs.writeFileSync(path.join(sk,'life-tree-wind.ino'),files[0].data);
 const out=execFileSync('arduino-cli',['compile','-b','arduino:esp32:nano_nora',sk],{encoding:'utf8'});console.log('PASS sketch compiles for Nano ESP32: '+(out.match(/Sketch uses[^\n]*/)||[''])[0]);
 const empty=A.plan(M.empty(),new Map(),Mu.score(M.empty()),()=>0);fs.writeFileSync(path.join(sk,'life-tree-wind.ino'),A.sketch(empty));execFileSync('arduino-cli',['compile','-b','arduino:esp32:nano_nora',sk],{stdio:'ignore'});console.log('PASS empty-tree sketch compiles');}
else console.log('SKIP compile: arduino-cli not installed');
console.log('PASS arduino plan, flap mask, kit files');
