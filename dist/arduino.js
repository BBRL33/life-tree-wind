/* Arduino Nano ESP32 kit: a wind sensor in, one servo flap per Voice leaf out. Builds the sketch, wiring diagram and parts list from the tree's score. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./music.js'):root.TreeMusic);if(typeof module==='object'&&module.exports)module.exports=api;else root.TreeArduino=api;})(typeof self!=='undefined'?self:this,function(Music){
'use strict';
const FLAP_PINS=['D3','D4','D5','D6','D7','D8','D9','D10'],NAMES=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const midiOf=hz=>Math.round(69+12*Math.log2(hz/440)),noteName=hz=>{const m=midiOf(hz);return NAMES[(m%12+12)%12]+(Math.floor(m/12)-1);};
// A printed leaf only sings its own pitch, so its flap opens whenever any voice of the score plays that pitch class.
function plan(design,layout,score,resonance){const leaves=[...layout.values()].filter(i=>i.node.type==='leaf'),flaps=leaves.slice(0,FLAP_PINS.length).map((item,k)=>{const hz=resonance(item),pc=(midiOf(hz)%12+12)%12,spans=[];
  for(const e of score.sounding)if((e.midi%12+12)%12===pc)spans.push([e.t,e.len]);
  spans.sort((a,b)=>a[0]-b[0]);const merged=[];for(const s of spans){const last=merged[merged.length-1];if(last&&s[0]<=last[0]+last[1])last[1]=Math.max(last[1],s[0]+s[1]-last[0]);else merged.push([...s]);}
  return {id:item.node.id,label:item.node.label,pin:FLAP_PINS[k],hz,note:noteName(hz),spans:merged};});
 // When each bar starts, in milliseconds (the last entry is the end): the music's pace changes from moment to moment, and the board keeps the same time.
 const bars=Math.max(1,Math.round(Math.max(8,score.total)/8)),clock=score.clock&&score.clock.length>bars*4?score.clock:null,barMs=Array.from({length:bars+1},(_,b)=>Math.round(clock?clock[b*4]*1000:b*240000/score.tempo));
 return {title:design.title||'My life tree',tempo:score.tempo,total:Math.max(8,score.total),barMs,flaps,unflapped:leaves.length-flaps.length};}
// Where the score is after so many milliseconds of playing: the eighth note, by the bar it falls in.
function eighthAtMs(p,ms){const B=p.barMs,n=B.length-1;let b=0;while(b+1<n&&ms>=B[b+1])b++;return b*8+Math.floor(Math.fround(Math.fround(ms-B[b])*8)/(B[b+1]-B[b]));}
function maskAt(p,eighth){let mask=0;p.flaps.forEach((f,i)=>{if(f.spans.some(([s,l])=>eighth>=s&&eighth<s+l))mask|=1<<i;});return mask;}
// ---- The board's program again, in JavaScript, line for line with the sketch below. The app's simulator runs it, so the tree can be tried with no board on the desk,
// and the tests run the sketch itself (compiled for this computer) beside it and compare every servo movement and every line it prints.
const FW={OPEN_DEG:75,CLOSED_DEG:5,WIND_START_MS:3,MS_PER_HZ:.667,VANE_OHMS:[33000,6570,8200,891,1000,688,2200,1410,3900,3140,16000,14120,120000,42120,64900,21880]};
// What the vane's pin reads (12 bits) when the wind comes from a bearing, and how many times a second the anemometer's switch closes in a wind.
const vaneRaw=deg=>{const r=FW.VANE_OHMS[((Math.round(deg/22.5)%16)+16)%16];return Math.round(4095*r/(r+10000));},pulseHz=speed=>Math.max(0,speed)/FW.MS_PER_HZ;
function board(p,io={}){const n=p.flaps.length,f=Math.fround,S={pulses:0,lastPulseUs:0,windSpeed:0,windDir:0,playMs:0,lastReport:0,lastLive:0,lastLoop:0,mask:-1,line:'',inbox:[],raw:vaneRaw(0),angles:new Array(n).fill(null),live:false,playing:false,eighth:0};
 const write=(i,deg,now)=>{S.angles[i]=deg;io.write?.(i,deg,now);},print=(text,now)=>io.print?.(text,now);
 const setMask=(mask,now)=>{if(mask===S.mask)return;for(let i=0;i<n;i++){const open=!!(mask&1<<i);if(S.mask<0||open!==!!(S.mask&1<<i))write(i,open?FW.OPEN_DEG:FW.CLOSED_DEG,now);}S.mask=mask;};
 const scoreMask=e=>{let mask=0;p.flaps.forEach((fl,i)=>{if(fl.spans.some(([s,l])=>e>=s&&e<s+l))mask|=1<<i;});return mask;};
 const vaneDegrees=()=>{let best=0,err=1e9;FW.VANE_OHMS.forEach((r,i)=>{const e=Math.abs(S.raw-f(4095*r/(r+10000)));if(e<err){err=e;best=i;}});return best*22.5;};
 const total=p.barMs[p.barMs.length-1];setMask(0,0);
 return {state:S,total,
  pulse(us){if(us-S.lastPulseUs>5000){S.pulses++;S.lastPulseUs=us;}},vane(deg){S.raw=vaneRaw(deg);},serial(text){for(const c of text+'\n')S.inbox.push(c);},
  loop(now){while(S.inbox.length){const c=S.inbox.shift();if(c==='\n'){const line=S.line.trim();if(line.startsWith('F ')){setMask(parseInt(line.slice(2))||0,now);S.lastLive=now;}else if(line==='?')print(`{"board":"life-tree","flaps":${n},"eighths":${p.total}}`,now);S.line='';}else if(S.line.length<40)S.line+=c;}
   if(now-S.lastReport>=250){const count=S.pulses;S.pulses=0;S.windSpeed=f(f(S.windSpeed*f(.6))+f(f(f(count*1000)/(now-S.lastReport))*f(FW.MS_PER_HZ))*f(.4));S.windDir=vaneDegrees();S.lastReport=now;print(`{"wind":{"speed":${S.windSpeed.toFixed(2)},"dir":${S.windDir.toFixed(1)}}}`,now);}
   S.live=!!S.lastLive&&now-S.lastLive<3000;S.playing=!S.live&&S.windSpeed>=FW.WIND_START_MS;
   if(!S.live){if(S.playing){S.playMs=f(S.playMs+(now-S.lastLoop));if(S.playMs>=total)S.playMs=f(S.playMs-total);S.eighth=eighthAtMs(p,S.playMs);setMask(scoreMask(S.eighth),now);}else setMask(0,now);}
   S.lastLoop=now;}};}
// A stretch of bench time, the same way the test bench drives the compiled sketch: a list of steps, each a wind to hold (w, m/s), a bearing (v, degrees), a line from the app (s) or a time to run (t, ms).
// One loop a millisecond. Returns what the board did: every servo movement and every line it printed, with the time.
function bench(p,steps){const log=[],b=board(p,{write:(i,deg,now)=>log.push({t:now,servo:i,deg}),print:(text,now)=>log.push({t:now,print:text})});let now=0,rate=0,phase=0;
 for(const [k,v]of steps){if(k==='w')rate=pulseHz(v);else if(k==='v')b.vane(v);else if(k==='s')b.serial(v);else for(let i=0;i<v;i++){now++;phase+=rate/1000;while(phase>=1){phase-=1;b.pulse(now*1000);}b.loop(now);}}return log;}
const cstr=t=>JSON.stringify(String(t).replace(/[^\x20-\x7e]/g,'?').slice(0,40));
function sketch(p){const n=p.flaps.length,spans=p.flaps.map((f,i)=>`const Span SPANS_${i}[] = {${f.spans.length?f.spans.map(([s,l])=>`{${s},${l}}`).join(','):'{0,0}'}};`).join('\n');
 return `// Life Tree wind sketch for ${cstr(p.title)}, generated by the Life Tree app.
// Board: Arduino Nano ESP32. Library: ESP32Servo (Library Manager).
// Wind in: cup anemometer (reed switch) on D2, wind vane (resistor ladder + 10 kOhm pull-up) on A0.
// Music out: one servo flap per Voice leaf. A flap uncovers its leaf's wind window while the score uses that leaf's note.
// Live: the app (Web Serial, 115200 baud) sends "F <mask>" while it plays. Otherwise the board plays the score itself whenever the wind is strong enough.
#include <ESP32Servo.h>

const uint8_t ANEMOMETER_PIN = D2;
const uint8_t VANE_PIN = A0;
const uint8_t FLAPS = ${n};
const uint8_t FLAP_PINS[] = {${n?p.flaps.map(f=>f.pin).join(', '):'D3'}};
// Leaves: ${p.flaps.map(f=>`${f.pin} ${f.note} (${f.label.replace(/[^\x20-\x7e]/g,'?')})`).join('; ')||'none yet'}
const int OPEN_DEG = 75, CLOSED_DEG = 5;   // calibrate on your flap mount
const float WIND_START_MS = 3.0;           // wind (m/s) needed before the pipes speak; tune after a fan test
const float MS_PER_HZ = 0.667;             // SparkFun SEN-15901: 2.4 km/h per switch closure per second
const uint16_t TOTAL_EIGHTHS = ${p.total};
// When each bar of the score starts, in milliseconds; the last entry is the end. The music slows and quickens from moment to moment, and the flaps keep its time.
const uint16_t BARS = ${p.barMs.length-1};
const uint32_t BAR_MS[] = {${p.barMs.join(', ')}};

struct Span { uint16_t start, len; };
${spans||'const Span SPANS_0[] = {{0,0}};'}
const Span* const SPANS[] = {${n?p.flaps.map((_,i)=>`SPANS_${i}`).join(', '):'SPANS_0'}};
const uint8_t SPAN_COUNT[] = {${n?p.flaps.map(f=>f.spans.length).join(', '):'0'}};

Servo flaps[FLAPS ? FLAPS : 1];
int currentMask = -1;   // -1 forces the first write
volatile uint32_t pulses = 0, lastPulseUs = 0;
void IRAM_ATTR onPulse() { uint32_t now = micros(); if (now - lastPulseUs > 5000) { pulses++; lastPulseUs = now; } }  // 5 ms reed-switch debounce

// SparkFun vane: 16 directions, each its own resistance; with a 10 kOhm pull-up each gives a distinct voltage.
const float VANE_OHMS[16] = {33000, 6570, 8200, 891, 1000, 688, 2200, 1410, 3900, 3140, 16000, 14120, 120000, 42120, 64900, 21880};
float vaneDegrees() {
  int raw = analogRead(VANE_PIN), best = 0; float bestErr = 1e9;
  for (int i = 0; i < 16; i++) { float expected = 4095.0 * VANE_OHMS[i] / (VANE_OHMS[i] + 10000.0), err = fabs(raw - expected); if (err < bestErr) { bestErr = err; best = i; } }
  return best * 22.5;
}

void setMask(int mask) {
  if (mask == currentMask) return;
  for (uint8_t i = 0; i < FLAPS; i++) { bool open = mask & (1 << i); if (currentMask < 0 || open != bool(currentMask & (1 << i))) flaps[i].write(open ? OPEN_DEG : CLOSED_DEG); }
  currentMask = mask;
}
int scoreMask(uint16_t eighth) {
  int mask = 0;
  for (uint8_t i = 0; i < FLAPS; i++) for (uint8_t k = 0; k < SPAN_COUNT[i]; k++) { const Span &s = SPANS[i][k]; if (eighth >= s.start && eighth < s.start + s.len) { mask |= 1 << i; break; } }
  return mask;
}

uint16_t eighthAt(float ms) {
  static uint16_t b = 0;
  if (ms < BAR_MS[b]) b = 0;
  while (b + 1 < BARS && ms >= BAR_MS[b + 1]) b++;
  return b * 8 + (uint16_t)((ms - BAR_MS[b]) * 8 / (BAR_MS[b + 1] - BAR_MS[b]));
}

float windSpeed = 0, windDir = 0, playMs = 0;
uint32_t lastReport = 0, lastLive = 0, lastLoop = 0;
String line;

void setup() {
  Serial.begin(115200);
  pinMode(ANEMOMETER_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(ANEMOMETER_PIN), onPulse, FALLING);
  analogReadResolution(12);
  for (uint8_t i = 0; i < FLAPS; i++) { flaps[i].setPeriodHertz(50); flaps[i].attach(FLAP_PINS[i], 500, 2400); }
  setMask(0);
}

void loop() {
  uint32_t now = millis();
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\\n') {
      line.trim();
      if (line.startsWith("F ")) { setMask(line.substring(2).toInt()); lastLive = now; }
      else if (line == "?") Serial.printf("{\\"board\\":\\"life-tree\\",\\"flaps\\":%d,\\"eighths\\":%d}\\n", FLAPS, TOTAL_EIGHTHS);
      line = "";
    } else if (line.length() < 40) line += c;
  }
  if (now - lastReport >= 250) {
    noInterrupts(); uint32_t count = pulses; pulses = 0; interrupts();
    windSpeed = windSpeed * 0.6 + count * 1000.0 / (now - lastReport) * MS_PER_HZ * 0.4;
    windDir = vaneDegrees(); lastReport = now;
    Serial.printf("{\\"wind\\":{\\"speed\\":%.2f,\\"dir\\":%.1f}}\\n", windSpeed, windDir);
  }
  bool live = lastLive && now - lastLive < 3000;
  if (!live) {
    if (windSpeed >= WIND_START_MS) { playMs += now - lastLoop; if (playMs >= BAR_MS[BARS]) playMs -= BAR_MS[BARS]; setMask(scoreMask(eighthAt(playMs))); }
    else setMask(0);
  }
  lastLoop = now;
}
`;}
const esc=t=>String(t).replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
function wiring(p){const n=p.flaps.length,H=Math.max(420,150+n*70),pins=['3V3','GND','A0','D2',...p.flaps.map(f=>f.pin)],py=i=>110+i*26,pinY=Object.fromEntries(pins.map((k,i)=>[k,py(i)]));
 const box=(x,y,w,h,title,sub='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#fff" stroke="#2c3e36" stroke-width="1.5"/><text x="${x+10}" y="${y+20}" font-weight="700">${esc(title)}</text>${sub?`<text x="${x+10}" y="${y+36}" font-size="11" fill="#667">${esc(sub)}</text>`:''}`;
 const wire=(d,color)=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>`;let s='';
 s+=box(300,70,140,pins.length*26+50,'Arduino Nano ESP32');pins.forEach(k=>{s+=`<circle cx="440" cy="${pinY[k]}" r="4" fill="#2c3e36"/><text x="430" y="${pinY[k]+4}" text-anchor="end" font-size="12">${k}</text>`;});
 s+=box(30,60,190,60,'Cup anemometer','reed switch, 2 wires');s+=wire(`M220 80 H260 V${pinY.D2} H440`,'#2a7ab0')+wire(`M220 100 H250 V${pinY.GND} H440`,'#222');
 s+=box(30,170,190,60,'Wind vane','resistor ladder, 2 wires');s+=wire(`M220 190 H280 V${pinY.A0} H440`,'#d08b16')+wire(`M220 210 H240 V${pinY.GND+8} H440`,'#222');
 s+=`<rect x="250" y="${pinY['3V3']-6}" width="34" height="12" fill="#e9d8a6" stroke="#2c3e36"/><text x="267" y="${pinY['3V3']-10}" text-anchor="middle" font-size="10">10 kΩ</text>`+wire(`M284 ${pinY['3V3']} H440 M250 ${pinY['3V3']} H232 V${pinY.A0} H280`,'#c0392b');
 const sx=600,rail5=H-60,railG=H-36;s+=wire(`M520 ${rail5} H900`,'#c0392b')+wire(`M520 ${railG} H900`,'#222')+`<text x="905" y="${rail5+4}" font-size="11">+5 V servo rail</text><text x="905" y="${railG+4}" font-size="11">GND rail</text>`;
 s+=wire(`M440 ${pinY.GND} H520 V${railG}`,'#222')+`<text x="470" y="${pinY.GND-6}" font-size="10" fill="#667">common ground</text>`;
 p.flaps.forEach((f,i)=>{const y=60+i*70;s+=box(sx,y,180,54,`Servo ${i+1} · ${f.note}`,f.label.slice(0,26));s+=wire(`M440 ${pinY[f.pin]} H${560+i*4} V${y+20} H${sx}`,'#e67e22')+wire(`M${sx+180} ${y+18} H${800+i*6} V${rail5}`,'#c0392b')+wire(`M${sx+180} ${y+36} H${790+i*6} V${railG}`,'#6b4f2a');});
 s+=box(560,H-150,170,50,'External 5 V supply','size for measured servo stall load')+wire(`M730 ${H-130} H760 V${rail5}`,'#c0392b')+wire(`M730 ${H-112} H750 V${railG}`,'#222');
 s+=`<rect x="860" y="${rail5-4}" width="14" height="${railG-rail5+8}" fill="#456" rx="2"/><text x="880" y="${rail5-10}" font-size="10">1000 µF</text>`;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1020 ${H}" font-family="Helvetica, Arial, sans-serif" font-size="13"><rect width="1020" height="${H}" fill="#f6f4ec"/><text x="30" y="34" font-size="18" font-weight="700">${esc(p.title)} · wiring</text>${s}</svg>`;}
function readme(p){return `LIFE TREE · ARDUINO WIND KIT
${p.title}

WHAT IT DOES
- Senses real wind: speed (cup anemometer) and direction (vane), sent to the app over USB 4 times a second.
- Plays the printed tree: one servo flap per Voice leaf uncovers that leaf's wind window whenever the score uses its note.
- With the app connected, the flaps follow the app's playback. Without it, the board plays the score itself when the wind is above ${3} m/s.

PARTS
1 x Arduino Nano ESP32 (ABX00083)
1 x Weather meter kit with reed-switch cup anemometer and resistor-ladder vane (e.g. SparkFun SEN-15901)
1 x 10 kΩ resistor (vane pull-up to 3V3)
${p.flaps.length} x SG90 micro servo (or compatible metal-gear servo; neither is weatherproof)
1 x regulated 5 V supply sized for the measured simultaneous servo stall current, with suitable fuse and wiring
1 x 1000 µF 10 V electrolytic capacitor across the servo rail
Breadboard or terminal block, jumper wires, USB-C cable
${p.flaps.length} x printed servo-mount.stl and flap-paddle.stl (in this kit; print flat, no supports)

PINS
D2   anemometer (other wire to GND; internal pull-up, 5 ms debounce)
A0   wind vane (other wire to GND), 10 kΩ from A0 to 3V3
${p.flaps.map((f,i)=>`${f.pin.padEnd(4)} servo ${i+1} signal: leaf "${f.label}" sounds ${f.note} (${f.hz.toFixed(1)} Hz)`).join('\n')||'(no Voice leaves yet)'}
${p.unflapped?`${p.unflapped} more leaves have no flap (8 maximum); they sound whenever the wind blows.\n`:''}Servo red to +5 V rail, brown to GND rail. Join the GND rail to the Nano GND. Never power servos from the Nano.

ASSEMBLY, STEP BY STEP (the app shows the same steps on the tree: Make > Assembly guide)
${steps(p).map((s,i)=>`${i+1}. ${s.title}\n${s.lines.map(l=>'   - '+l).join('\n')}`).join('\n')}

UPLOAD
Arduino IDE: install "Arduino ESP32 Boards" and the ESP32Servo library, open life-tree-wind/life-tree-wind.ino, choose Arduino Nano ESP32, Upload.
arduino-cli: arduino-cli compile --upload -b arduino:esp32:nano_nora -p <port> life-tree-wind

CALIBRATE
1. OPEN_DEG / CLOSED_DEG: set so the flap fully covers and fully clears the window.
2. WIND_START_MS: blow a fan at the tree and raise the speed until the leaves sound; use that reading.
3. MS_PER_HZ: 0.667 for the SparkFun anemometer; check your anemometer's datasheet.
4. Pitch: printed pipes are tuned for the air temperature set in the app; real pitch needs a tuner check.

SIMULATION AND PCB BLUEPRINT
The simulation/ directory contains a standalone Node.js bench, deterministic scenarios and complete expected event traces. Run node simulate.cjs in that directory. The pcb/ directory contains the carrier netlist, connectivity schematic, proposed placement and BOM. The carrier is unrouted; complete footprint checks, routing and ERC/DRC before fabrication.

TESTED IN SIMULATION ONLY. The sketch has been run on a computer against a simulated wind, and the app can simulate the board (Music > Simulate board). It has not been run on a real board: wiring, flap travel, the printed mount's fit and the sound all need the bench test in step 1.
`;}
// The steps that put the board on the tree, for the app's assembly guide (after the printed parts are together) and for the kit's instructions. Each is something to do and then something to check.
function steps(p){const n=p.flaps.length,out=[];
 out.push({kind:'bench',title:'Bench test before anything is mounted',lines:['Upload the sketch to the Nano ESP32 with only the USB cable attached (Arduino IDE: board "Arduino Nano ESP32"; library ESP32Servo).','Open the app in Chrome or Edge, go to Music, press Connect board and choose the Nano. The status line should say "Connected: Life Tree sketch".',`Wire one servo only: signal to ${p.flaps[0]?.pin||'D3'}, red to the 5 V supply, brown to ground, and join that ground to the Nano's GND. Press Play story: the servo should swing each time its leaf's note sounds.`,'If the board resets when the servo moves, the servo is drawing from the Nano. It must have its own 5 V supply, with the 1000 µF capacitor across it.'],undo:['Unplug the servo and the USB cable.']});
 out.push({kind:'wire',title:'Wind sensors',lines:['Anemometer: one wire to D2, the other to GND. Spin the cups by hand: the app\'s wind speed should rise.','Vane: one wire to A0, the other to GND, and a 10 kΩ resistor from A0 to 3V3. Turn it: the direction in the app should follow.','Stand the sensors clear of the tree, at about the height of its crown, where the same wind reaches both.'],undo:['Disconnect the anemometer and the vane.']});
 p.flaps.forEach((f,i)=>out.push({kind:'flap',at:f.id,title:`Flap ${i+1} · ${f.label} (${f.note})`,lines:[`Snap a servo-mount onto the tube of this leaf, just below its wind window, with the cradle on the side away from the window.`,'Drop the servo into the cradle, lead through the slot, ears on the rim; fix each ear with its screw or a drop of glue.','Press the servo\'s single arm into the recess of a flap-paddle and glue it. Do not push it onto the servo yet.',`Wire the servo: signal to ${f.pin}, red to the +5 V rail, brown to the ground rail.`,'With the board powered and the app not playing, every servo is at its closed angle. Now push the arm onto the servo so the paddle covers the window, and fit the arm\'s screw.','Press Play story. If the paddle does not swing clear, or does not close flat, adjust OPEN_DEG and CLOSED_DEG at the top of the sketch and upload again.'],undo:['Pull the arm off the servo, lift the servo out and unsnap the mount.']}));
 out.push({kind:'tune',title:'Wind and sound',lines:['Blow a fan at the tree from the side the vane points to and raise it until a leaf speaks. Read the wind speed in the app and set WIND_START_MS in the sketch to that.','With the app closed, the board plays the score by itself whenever the wind is above that speed, and closes every flap when it drops.','Check each leaf\'s pitch with a tuner app against the note printed in the kit\'s list. The pipes are tuned by calculation only.'],undo:['Nothing to undo.']});
 return out;}
// Carrier-board blueprint, generated from the same pin map as the firmware. Connector pin numbers match
// Nano ESP32 ABX00083 datasheet §12, not the legacy AVR Nano. This is an unrouted design input.
function pcb(p){const components=[],nets=new Map(),add=(ref,value,footprint,x,y)=>components.push({ref,value,footprint,x,y}),link=(name,...pins)=>{if(!nets.has(name))nets.set(name,[]);nets.get(name).push(...pins.map(([ref,pin])=>({ref,pin:String(pin)})));};
 add('H1','Nano ESP32 analog socket (JP1)','Connector_PinSocket_2.54mm:PinSocket_1x15_P2.54mm_Vertical',22,14);add('H2','Nano ESP32 digital socket (JP2)','Connector_PinSocket_2.54mm:PinSocket_1x15_P2.54mm_Vertical',37.24,14);
 add('J1','5 V servo supply; current sized to measured simultaneous stall load','TerminalBlock:TerminalBlock_bornier-2_P5.08mm',10,66);
 add('F1','Inline fuse; select after measuring servo load and wire rating','Fuse:Fuseholder_Clip-5x20mm',22,66);
 add('C1','1000 uF 10 V low ESR; observe polarity','Capacitor_THT:CP_Radial_D10.0mm_P5.00mm',40,66);
 add('J2','Anemometer dry contact','Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical',9,14);
 add('J3','Wind vane resistor ladder','Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical',9,30);
 add('R1','10k vane pull-up','Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P7.62mm_Horizontal',12,43);
 link('3V3',['H1',2],['R1',1]);link('VANE',['H1',4],['R1',2],['J3',1]);link('ANEMOMETER',['H2',11],['J2',1]);
 link('GND',['H1',14],['H2',12],['J1',2],['C1',2],['J2',2],['J3',2]);link('SERVO_5V_IN',['J1',1],['F1',1]);link('SERVO_5V',['F1',2],['C1',1]);
 p.flaps.forEach((f,i)=>{const J='J'+(i+4),R='R'+(i+2),y=10+i*8;add(J,`Servo ${i+1}: ${f.label}; 1=GND, 2=5V, 3=signal`,'Connector_PinHeader_2.54mm:PinHeader_1x03_P2.54mm_Vertical',66,y);add(R,'220 signal series','Resistor_SMD:R_0805_2012Metric',54,y);link(f.pin,['H2',13-Number(f.pin.slice(1))],[R,1]);link('SERVO_'+(i+1),[R,2],[J,3]);link('SERVO_5V',[J,2]);link('GND',[J,1]);});
 return {format:'life-tree-carrier-blueprint',revision:1,units:'mm',status:'UNROUTED PROTOTYPE — not fabrication files',board:{width:78,height:80,layers:2},components,nets:[...nets].map(([name,nodes],i)=>({code:i+1,name,nodes})),unusedNanoPins:'Leave all unlisted H1/H2 pins unconnected, including VIN, VBUS and BOOT pins.',notes:['Power Nano by USB-C only in this revision. The external servo +5 V rail has no connection to Nano VIN, VBUS or 3V3. Ground is shared.','Use servos documented to accept 3.3 V control signals; verify the chosen device on the bench.','Measure simultaneous servo stall current before selecting supply, fuse, terminal block, wire and copper widths. A fixed 3 A supply is not adequate for every eight-servo build.','Placement coordinates are proposed footprint origins. Confirm purchased connector footprints, Nano orientation and antenna keepout, then route and run ERC/DRC before producing Gerbers.','This is a carrier for the complete Nano module; it does not reproduce its RF circuit. Sensor cable ESD/weather protection and an enclosure remain to be engineered.'],sources:['https://docs.arduino.cc/resources/datasheets/ABX00083-datasheet.pdf','https://support.arduino.cc/hc/en-us/articles/10483225565980-Select-pin-numbering-for-Nano-ESP32-in-Arduino-IDE','https://learn.sparkfun.com/tutorials/weather-meter-hookup-guide/all']};
}
function pcbNetlist(b){return `(export (version "D")\n (design (source "Life Tree carrier blueprint") (tool "Life Tree"))\n (components\n${b.components.map(c=>`  (comp (ref ${c.ref}) (value ${JSON.stringify(c.value)}) (footprint ${JSON.stringify(c.footprint)}))`).join('\n')})\n (nets\n${b.nets.map(n=>`  (net (code ${n.code}) (name ${JSON.stringify(n.name)}) ${n.nodes.map(x=>`(node (ref ${x.ref}) (pin ${x.pin}))`).join(' ')})`).join('\n')}))\n`;}
function pcbSvg(b){const width=1060,row=56,H=150+b.nets.length*row;let s=`<text x="30" y="35" font-size="24" font-weight="bold">Life Tree carrier · electrical blueprint</text><text x="30" y="59" font-size="13">Unrouted prototype · Nano powered by USB-C · separate fused servo supply · common ground</text><text x="30" y="81" font-size="12">Each horizontal line is one named net. Pin numbers refer to H1 (JP1) / H2 (JP2) in the Nano ESP32 datasheet.</text>`;
 b.nets.forEach((n,i)=>{const y=120+i*row;s+=`<text x="30" y="${y}" font-size="13" font-weight="bold">${esc(n.name)}</text><path d="M180 ${y} H1010" stroke="${n.name==='GND'?'#333':n.name.includes('5V')?'#ba4034':'#367b64'}" stroke-width="2"/>`;n.nodes.forEach((x,j)=>{const px=190+j*Math.min(110,800/Math.max(1,n.nodes.length-1));s+=`<circle cx="${px}" cy="${y}" r="3" fill="#245"/><text x="${px}" y="${y+18}" font-size="11">${x.ref}.${x.pin}</text>`;});});
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${H}" font-family="Arial,sans-serif"><rect width="100%" height="100%" fill="#fff"/>${s}</svg>`;
}
function pcbPlacement(b){const k=7;let s='';b.components.forEach(c=>{s+=`<g><title>${esc(c.ref+': '+c.value+'; '+c.footprint)}</title><circle cx="${c.x*k}" cy="${c.y*k}" r="5" fill="#31654d"/><text x="${c.x*k+7}" y="${c.y*k+4}" font-size="11">${c.ref}</text></g>`;});
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 680" font-family="Arial,sans-serif"><rect width="760" height="680" fill="white"/><text x="30" y="30" font-size="21">Carrier placement proposal · 78 × 80 mm</text><text x="30" y="53" font-size="12">Proposed footprint origins; unrouted, footprints and antenna clearance require review.</text><g transform="translate(60 80)"><rect width="${b.board.width*k}" height="${b.board.height*k}" rx="8" fill="#f0f6f1" stroke="#456"/>${s}<path d="M${22*k} ${14*k} v${35.56*k} M${37.24*k} ${14*k} v${35.56*k}" fill="none" stroke="#9caa9b" stroke-width="5"/><text x="${24*k}" y="${55*k}" font-size="13">Nano USB edge</text></g></svg>`;
}
function simulation(p){const all=(1<<p.flaps.length)-1,cases=[{name:'Power-on in still air',steps:[['t',2000]],check:log=>log.filter(x=>x.servo!==undefined).every(x=>x.t===0&&x.deg===FW.CLOSED_DEG)},{name:'Live command and timeout in still air',steps:[['s','F '+all],['t',1],['t',3100]],check:log=>p.flaps.every((_,i)=>log.some(x=>x.servo===i&&x.t===1&&x.deg===FW.OPEN_DEG)&&log.some(x=>x.servo===i&&x.t>=3001&&x.deg===FW.CLOSED_DEG))},{name:'Wind rise, east vane, then stop',steps:[['w',6],['v',90],['t',10000],['w',0],['t',10000]],check:log=>{const reports=log.filter(x=>x.print&&x.print.includes('"wind"')).map(x=>({t:x.t,...JSON.parse(x.print).wind}));return reports.some(x=>x.t===10000&&x.speed>5&&x.dir===90)&&reports.at(-1).speed<.1;}}];
 return {kind:'Deterministic firmware-behavior simulation; no electrical or mechanical model',results:cases.map(c=>{const log=bench(p,c.steps);return {name:c.name,passed:c.check(log),steps:c.steps,events:log.length,trace:log};})};
}
function simulationScript(p){return `'use strict';\n// No dependencies. Run: node simulate.cjs [optional-steps.json]\nconst fs=require('node:fs');\nconst FW=${JSON.stringify(FW)},plan=${JSON.stringify(p)};\nconst vaneRaw=${vaneRaw.toString()},pulseHz=${pulseHz.toString()};\n${eighthAtMs.toString()}\n${board.toString()}\n${bench.toString()}\n${simulation.toString()}\nconst result=process.argv[2]?bench(plan,JSON.parse(fs.readFileSync(process.argv[2],'utf8'))):simulation(plan);\nfs.writeFileSync('simulation-result.json',JSON.stringify(result,null,2));\nif(result.results){for(const c of result.results)console.log((c.passed?'PASS ':'FAIL ')+c.name+' ('+c.events+' events)');if(result.results.some(c=>!c.passed))process.exitCode=1;}else console.log(result.length+' events written to simulation-result.json');\n`;}
function electronicsFiles(p){const b=pcb(p),report=simulation(p),csv=x=>'"'+String(x).replace(/"/g,'""')+'"';return [
 {name:'simulation/simulate.cjs',data:simulationScript(p)},
 {name:'simulation/scenarios-and-results.json',data:JSON.stringify(report,null,2)},
 {name:'simulation/README.txt',data:'Run node simulate.cjs from this directory. Requires Node.js, no packages. The three default cases test power-on, live command timeout, and wind sensing. The resulting trace records every servo write and serial report. Supply a JSON array of steps as the optional argument: [["w",6],["v",90],["t",10000],["s","F 1"],["t",4000]]. w=wind m/s; v=bearing degrees; t=elapsed milliseconds; s=serial command. This models firmware behavior, not electrical loading, servo travel, airflow, sound or radio. Repository tests additionally compile the actual generated firmware against a host shim and compare the entire trace.\n'},
 {name:'pcb/carrier-blueprint.json',data:JSON.stringify(b,null,2)},
 {name:'pcb/carrier.net',data:pcbNetlist(b)},
 {name:'pcb/schematic.svg',data:pcbSvg(b)},
 {name:'pcb/placement.svg',data:pcbPlacement(b)},
 {name:'pcb/BOM.csv',data:'Reference,Value,Footprint,X_mm,Y_mm\n'+b.components.map(c=>[c.ref,c.value,c.footprint,c.x,c.y].map(csv).join(',')).join('\n')+'\n'},
 {name:'pcb/README.txt',data:`LIFE TREE CARRIER PCB — REVISION 1, UNROUTED PROTOTYPE\n\nOpen schematic.svg to review connectivity and placement.svg for the proposed footprint origins. carrier.net is a KiCad legacy netlist; import it into PCB Editor after checking footprints. carrier-blueprint.json is the source of truth for nets and component placement. These are design inputs, not Gerbers or a fabrication-ready PCB.\n\n${b.notes.join('\n\n')}\n\n${b.unusedNanoPins}\n\nVERIFY BEFORE FABRICATION\n- Confirm every footprint and connector polarity against parts in hand; header reference orientation follows Nano datasheet JP1/JP2.\n- Choose power path copper, connector and fuse ratings from measured worst-case current; route servo return separately from the analogue sensor return to the supply ground.\n- Preserve Nano antenna keepout and USB access.\n- Run schematic ERC and board DRC in CAD, inspect the routed netlist, then generate fabrication outputs. No ERC/DRC or real board test has been performed by this generator.\n\nReferences:\n${b.sources.join('\n')}\n`}
 ];}

function kit(p){return [{name:'life-tree-wind/life-tree-wind.ino',data:sketch(p)},{name:'wiring.svg',data:wiring(p)},{name:'README.txt',data:readme(p)},...electronicsFiles(p)];}
return {FLAP_PINS,FW,steps,plan,maskAt,eighthAtMs,vaneRaw,pulseHz,board,bench,sketch,wiring,readme,kit,pcb,pcbNetlist,pcbSvg,pcbPlacement,simulation,simulationScript};
});
