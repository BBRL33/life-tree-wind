'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const M=require('../dist/model.js'),Mu=require('../dist/music.js'),A=require('../dist/arduino.js');
const d=M.sample(),lay=M.layout(d),s=Mu.score(d,M.leafSteps(lay)),p=A.plan(d,lay,s,i=>M.resonance(i,d));
assert.equal(p.flaps.length,2);assert.equal(p.total,s.total);
// Each leaf's flap is open while its own sustained note plays (its two bars), and again in the last chord.
for(const f of p.flaps){const info=s.notes.get(f.id);assert(A.maskAt(p,s.total-4)&(1<<p.flaps.indexOf(f)),`${f.id} open in the last chord`);assert(A.maskAt(p,info.at+9)&(1<<p.flaps.indexOf(f)),`${f.id} open on its own note`);for(const [a,l]of f.spans)assert(l>0&&a+l<=p.total);}
assert.equal(A.maskAt(p,p.total+5),0);
// The steps that put the board on the tree: a bench test first, the sensors, a flap for each leaf with its own pin, and tuning. The kit's instructions carry the same steps.
{const st=A.steps(p);assert.deepEqual(st.map(x=>x.kind),['bench','wire','flap','flap','tune']);st.filter(x=>x.kind==='flap').forEach((x,i)=>{assert.equal(x.at,p.flaps[i].id);assert(x.lines.some(l=>l.includes('signal to '+p.flaps[i].pin)),'each flap names its pin');});assert(st.every(x=>x.title&&x.lines.length&&x.undo.length));
 const text=A.readme(p);assert(text.includes('1. Bench test before anything is mounted')&&text.includes('servo-mount.stl')&&text.includes('TESTED IN SIMULATION ONLY'));
 // The printed flap parts: a mount whose pocket takes a 9 g servo and whose ring fits the leaf's tube, and a paddle wide enough to cover the window. Both are closed solids that fit any print bed.
 const G=require('../dist/mesh.js'),R=d.print.bore/2+d.print.wall,mount=G.servoMountField(R,d.print.clearance),paddle=G.flapPaddleField(d.print.bore),mm=G.mesh(mount,.8),pm=G.mesh(paddle,.8);for(const m of [mm,pm]){const c=G.check(m);assert(c.closed&&c.volumeMm3>500,'a flap part is a closed solid');assert(Math.max(...m.bounds)<60);}
 const S=G.SERVO,cx=mount.bounds.minX+S.WALL+S.W/2;assert(mount.sdf(cx,0,S.FLOOR+5)>0&&mount.sdf(cx,S.L/2-.5,S.FLOOR+5)>0,'the pocket is open for the servo body');assert(mount.sdf(cx,0,S.FLOOR/2)<0,'and has a floor');assert(mount.sdf(R+1.5,0,5)>0&&mount.sdf(0,R+1.8,5)<0,'the ring is open on one side to snap on');assert(mount.sdf(0,0,5)>0,'and the tube passes through it');assert(paddle.blade>=d.print.bore+8);}
const files=A.kit(p);assert.deepEqual(files.slice(0,3).map(f=>f.name),['life-tree-wind/life-tree-wind.ino','wiring.svg','README.txt']);assert.match(files[1].data,/^<svg/);
// The board keeps the music's changing time: its table of bar starts is the score's own clock, and the eighth it finds at any moment is the one the app finds.
assert.equal(p.barMs.length,s.bars+1);assert.equal(p.barMs[0],0);assert(Math.abs(p.barMs.at(-1)-Mu.seconds(s)*1000)<1);for(let b=1;b<p.barMs.length;b++)assert(p.barMs[b]>p.barMs[b-1]);
assert(new Set(p.barMs.slice(1).map((x,b)=>x-p.barMs[b])).size>3,'bars are not all one length');for(const ms of [0,1500,p.barMs[5]+10,p.barMs[12]+700,p.barMs.at(-1)-5])assert(Math.abs(A.eighthAtMs(p,ms)-Math.floor(Mu.eighthAt(s,ms)))<=1,'the board and the app agree where the music is at '+ms+' ms');
assert.match(files[0].data,/const uint32_t BAR_MS\[\] = \{0, /);assert(!files[0].data.includes('MS_PER_EIGHTH'));
// ---- The simulated board (the sketch's program in JavaScript). A session on the bench: still air, a breeze too light to play, wind that starts the score, the app taking over, the app going quiet, the wind dropping.
const steps=[['t',700],['w',2],['t',3000],['w',6],['v',90],['t',9000],['s','?'],['s','F 1'],['t',1500],['s','F 2'],['t',800],['s','F 0'],['t',4500],['w',0],['t',5000]],log=A.bench(p,steps);
{const moves=log.filter(x=>x.servo!==undefined),prints=log.filter(x=>x.print),wind=prints.filter(x=>x.print.includes('wind')).map(x=>({t:x.t,...JSON.parse(x.print).wind}));
 assert.deepEqual(moves.slice(0,2).map(x=>[x.t,x.deg]),[[0,5],[0,5]],'every flap closes at power-on');assert(wind.length>=90&&wind.every((w,i)=>!i||w.t-wind[i-1].t===250),'a wind report four times a second');
 const at=t=>wind.filter(w=>w.t<=t).at(-1);assert(at(3600).speed>1.5&&at(3600).speed<2.5,'a 2 m/s breeze reads about 2: '+at(3600).speed);assert(at(12000).speed>5.5&&at(12000).speed<6.5);assert.equal(at(12000).dir,90,'the vane reads east');assert(at(24400).speed<.5,'and the reading falls away in still air');
 assert(!moves.some(x=>x.t>0&&x.t<3700),'no flap moves below the starting wind');const started=moves.find(x=>x.t>3700);assert(started&&started.deg===75&&started.t<12700,'the score starts once the wind passes 3 m/s');
 assert(prints.some(x=>x.print===`{"board":"life-tree","flaps":2,"eighths":${p.total}}`),'the board answers the app');
 // While the app is sending, the flaps do what it says and nothing else; three seconds after its last word the board plays by itself again.
 const live=moves.filter(x=>x.t>12700&&x.t<=12700+1500+800+3000);assert(live.length>=2&&live.every(x=>[12701,14201,15001].includes(x.t)),'only the app moves the flaps while it is live: '+JSON.stringify(live));assert(moves.some(x=>x.t>18001&&x.t<19600),'the board takes the score up again');
 assert.deepEqual(log.filter(x=>x.servo!==undefined&&x.t>19700).map(x=>x.deg).filter(d=>d===75),[],'nothing opens once the wind has died');
 // What the simulated board plays by itself is the score: at every moment its flaps are those of the notes sounding then.
 const b=A.board(p),open=[];let now=0,phase=0;for(let i=0;i<60000;i++){now++;phase+=A.pulseHz(8)/1000;while(phase>=1){phase-=1;b.pulse(now*1000);}b.loop(now);if(b.state.playing&&i%97===0)assert.equal(b.state.mask,A.maskAt(p,A.eighthAtMs(p,b.state.playMs)));if(b.state.mask>0)open.push(now);}assert(open.length>2000,'flaps are open for a good part of a minute of wind');}
// ---- The sketch itself, compiled for this computer against a bench (tests/arduino-host) and run through the same session: every servo movement and every printed line must match the simulated board's.
{let cc=null;for(const c of ['clang++','g++'])try{execFileSync(c,['--version'],{stdio:'ignore'});cc=c;break;}catch{}
 if(cc){const host=path.join(__dirname,'arduino-host'),dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'life-tree-bench-'));for(const f of ['Arduino.h','ESP32Servo.h','main.cpp'])fs.copyFileSync(path.join(host,f),path.join(dir,f));
  const run=(plan,st)=>{fs.writeFileSync(path.join(dir,'sketch.cpp'),A.sketch(plan));execFileSync(cc,['-std=c++17','-O1','-w','-I',dir,'-o',path.join(dir,'bench'),path.join(dir,'main.cpp')],{stdio:['ignore','ignore','inherit']});
   const input=`v ${A.vaneRaw(0)}\n`+st.map(([k,v])=>k==='v'?`v ${A.vaneRaw(v)}`:`${k} ${v}`).join('\n')+'\n',out=execFileSync(path.join(dir,'bench'),{input,encoding:'utf8',maxBuffer:1<<26});
   return out.trim().split('\n').map(l=>{const m=l.match(/^(W|S) (\d+) (.*)$/);return m[1]==='W'?{t:+m[2],servo:plan.flaps.findIndex(f=>'D'+m[3].split(' ')[0]===f.pin),deg:+m[3].split(' ')[1]}:{t:+m[2],print:m[3]};});};
  const same=(real,sim,name)=>{assert.equal(real.length,sim.length,`${name}: the sketch did ${real.length} things, the simulated board ${sim.length}`);real.forEach((r,i)=>{const q=sim[i];if(r.print!==undefined){assert.equal(r.t,q.t,name+': print time');if(r.print.includes('"speed"')){const a=JSON.parse(r.print).wind,z=JSON.parse(q.print).wind;assert(Math.abs(a.speed-z.speed)<=.011&&a.dir===z.dir,`${name}: wind at ${r.t} ms: ${r.print} against ${q.print}`);}else assert.equal(r.print,q.print,name);}
    else{assert.equal(r.servo,q.servo,`${name}: which servo, at ${r.t} ms`);assert.equal(r.deg,q.deg,`${name}: servo angle at ${r.t} ms`);assert(Math.abs(r.t-q.t)<=1,`${name}: servo ${r.servo} moved at ${r.t} ms on the sketch, ${q.t} ms on the simulated board`);}});};
  const real=run(p,steps);same(real,log,'bench session');
  // A second tree, grown from a story, through a whole minute and a half of wind that rises and falls.
  const rnd=(()=>{let k=7;return ()=>(k=(k*16807)%2147483647)/2147483647;})(),ex=require('../dist/examples.js')[0],g=M.plant(ex.plan);M.grow(g,ex.entries,{node:null,port:0},rnd);const v=M.validate(g),lay2=M.layout(v),s2=Mu.score(v,M.leafSteps(lay2)),p2=A.plan(v,lay2,s2,i=>M.resonance(i,v));
  const gusty=[];for(let i=0;i<45;i++)gusty.push(['w',+(4.5+4*Math.sin(i*.7)+2*Math.sin(i*2.3)).toFixed(2)],['v',(i*40)%360],['t',2000]);same(run(p2,gusty),A.bench(p2,gusty),'gusty story');
  const none=A.plan(M.empty(),new Map(),Mu.score(M.empty()),()=>0);same(run(none,[['w',9],['t',3000]]),A.bench(none,[['w',9],['t',3000]]),'empty tree');
  console.log(`PASS the sketch, compiled with ${cc} and run on the bench, matches the simulated board: ${real.length} events in the session, a gusty 90 seconds on a story tree, and an empty tree`);}
 else console.log('SKIP bench: no C++ compiler found');}
// Compile the generated sketch for the Nano ESP32 when arduino-cli and the board package are installed.
let cli=true;try{cli=/arduino:esp32/.test(execFileSync('arduino-cli',['core','list'],{encoding:'utf8'}));}catch{cli=false;}
if(cli){const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'life-tree-ino-')),sk=path.join(dir,'life-tree-wind');fs.mkdirSync(sk);fs.writeFileSync(path.join(sk,'life-tree-wind.ino'),files[0].data);
 const out=execFileSync('arduino-cli',['compile','-b','arduino:esp32:nano_nora','--build-path',path.join(dir,'build'),sk],{encoding:'utf8',env:{...process.env,ARDUINO_BUILD_CACHE_PATH:path.join(dir,'cache')}});console.log('PASS sketch compiles for Nano ESP32: '+(out.match(/Sketch uses[^\n]*/)||[''])[0]);
 const empty=A.plan(M.empty(),new Map(),Mu.score(M.empty()),()=>0);fs.writeFileSync(path.join(sk,'life-tree-wind.ino'),A.sketch(empty));execFileSync('arduino-cli',['compile','-b','arduino:esp32:nano_nora','--build-path',path.join(dir,'build'),sk],{stdio:'ignore',env:{...process.env,ARDUINO_BUILD_CACHE_PATH:path.join(dir,'cache')}});console.log('PASS empty-tree sketch compiles');}
else console.log('SKIP compile for the Nano ESP32: arduino-cli with the arduino:esp32 boards is not installed');
console.log('PASS arduino plan, flap mask, kit files');

// The exported kit is runnable without the app and the carrier blueprint uses the firmware's exact pin map.
{const names=new Set(files.map(f=>f.name));for(const name of ['simulation/simulate.cjs','pcb/carrier.net','pcb/schematic.svg','pcb/placement.svg','pcb/BOM.csv'])assert(names.has(name),name);
 const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'life-tree-standalone-sim-'));fs.writeFileSync(path.join(dir,'simulate.cjs'),A.simulationScript(p));const out=execFileSync(process.execPath,['simulate.cjs'],{cwd:dir,encoding:'utf8'});assert.equal((out.match(/PASS /g)||[]).length,3);assert(JSON.parse(fs.readFileSync(path.join(dir,'simulation-result.json'))).results.every(r=>r.passed));
 const b=A.pcb(p),net=name=>b.nets.find(n=>n.name===name),refs=new Set(b.components.map(c=>c.ref));const seen=new Set();for(const n of b.nets)for(const v of n.nodes){assert(refs.has(v.ref));assert(!seen.has(v.ref+'.'+v.pin),'a pin cannot belong to two nets');seen.add(v.ref+'.'+v.pin);}
 assert(net('VANE').nodes.some(x=>x.ref==='H1'&&x.pin==='4'));assert(net('ANEMOMETER').nodes.some(x=>x.ref==='H2'&&x.pin==='11'));
 for(const f of p.flaps)assert(net(f.pin).nodes.some(x=>x.ref==='H2'&&Number(x.pin)===13-Number(f.pin.slice(1))));
 for(const n of b.nets.filter(n=>n.name.includes('5V')))assert(!n.nodes.some(x=>x.ref==='H1'||x.ref==='H2'),'5 V servo power never reaches Nano headers');
 assert(b.status.includes('UNROUTED'));assert(A.pcbNetlist(b).includes('(export (version "D")'));assert(A.simulation({...p,flaps:[]}).results.every(r=>r.passed));
 console.log('PASS standalone simulation kit and electrically consistent carrier blueprint');}
