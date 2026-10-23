'use strict';
const $=id=>document.getElementById(id), ns='http://www.w3.org/2000/svg';
const defaults=[
 {name:'The long way',story:'A path turns back on itself, then finds an opening.',path:'M500 570L500 432Q500 407 475 407L388 407Q365 407 365 383L365 285Q365 261 391 261L470 261Q493 261 493 285L493 324Q493 345 471 345L437 345Q416 345 416 324L416 302',x:416,y:302,angle:15,diameter:28,ending:'open',obstruction:0},
 {name:'A different direction',story:'Growing sideways is still growing.',path:'M501 577L570 577Q593 577 593 551L593 395Q593 372 618 372L737 372',x:737,y:372,angle:0,diameter:32,ending:'open',obstruction:0},
 {name:'Begin again',story:'A turn downward opens another possibility.',path:'M500 620L439 620Q417 620 417 598L417 521Q417 499 393 499L326 499Q301 499 301 522L301 668',x:301,y:668,angle:55,diameter:26,ending:'closed',obstruction:0},
 {name:'An unfinished answer',story:'An interrupted path. Clearing the mouth gives its voice a chance to return.',path:'M500 675L543 675Q566 675 566 651L566 477Q566 452 542 452L512 452Q490 452 490 476L490 518',x:490,y:518,angle:320,diameter:24,ending:'open',obstruction:100},
 {name:'Another way through',story:'A tight turn does not have to be the end of the path.',path:'M501 695L660 695Q684 695 684 670L684 591Q684 567 658 567L637 567Q614 567 614 591L614 612Q614 634 638 634L745 634L745 711',x:745,y:711,angle:340,diameter:22,ending:'closed',obstruction:0},
 {name:'A pause',story:'A pause in the path. Let this mouth rest, or clear it to invite the wind back.',path:'M500 731L366 731Q342 731 342 707L342 609Q342 586 318 586L238 586',x:238,y:586,angle:170,diameter:35,ending:'open',obstruction:100},
 {name:'Room to change',story:'A small detour, a new opening to the wind.',path:'M500 552L540 552Q563 552 563 528L563 299Q563 275 588 275L627 275Q650 275 650 250L650 225',x:650,y:225,angle:40,diameter:20,ending:'open',obstruction:0}
];
let branches=structuredClone(defaults),selected=1,wind={speed:5,gust:42,direction:0},volume=.32;
let audio=null,listening=false,voices=[],noiseNodes=[],levelCache=[],savingTimer;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function el(tag,attrs,parent){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent.appendChild(e);return e;}
function pitch(b){const radius=b.diameter/2000,L=b.length/100+radius*.6*(b.ending==='open'?2:1);return 343/((b.ending==='open'?2:4)*L);}
function note(f){const m=69+12*Math.log2(f/440),n=Math.round(m),names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];return {short:names[((n%12)+12)%12],name:names[((n%12)+12)%12]+(Math.floor(n/12)-1),cents:Math.round((m-n)*100)};}
function draw(){
 $('branches').replaceChildren();$('voices').replaceChildren();
 branches.forEach((b,i)=>{
  const g=el('g',{class:'pipe-hit'+(i===selected?' selected':''),tabindex:0,role:'button','aria-label':`Select branch ${i+1}: ${b.name}`},$('branches'));
  el('path',{d:b.path,class:'singing'},g);const p=el('path',{d:b.path,class:'outer'},g);el('path',{d:b.path,class:'inner',transform:'translate(-4,-3)'},g);
  if(!Number.isFinite(b.length))b.length=Math.round(p.getTotalLength()*.16*10)/10;
  const leaf=el('g',{transform:`translate(${b.x},${b.y}) rotate(${b.angle})`},g);
  el('path',{d:'M-20 0Q-7 -22 27 0Q-7 22 -20 0Z',class:'leaf'},leaf);
  el('ellipse',{cx:4,cy:0,rx:10,ry:4,fill:'#436653',opacity:'.8'},leaf);
  el('path',{d:'M-8 -9L10 9M-8 9L10 -9',class:'cap-mark',opacity:b.obstruction>90?1:0},leaf);
  el('circle',{cx:b.x-30,cy:b.y-28,r:11,class:'branch-dot'},g);const t=el('text',{x:b.x-30,y:b.y-24,'text-anchor':'middle',class:'branch-dot-text'},g);t.textContent=i+1;
  b.group=g;b.glow=g.querySelector('.singing');b.leaf=leaf;
  const choose=()=>{selected=i;refreshSelection();};g.addEventListener('click',choose);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose();}});
  const v=document.createElement('button');v.className='voice';v.title=b.name;v.setAttribute('aria-label',`Select ${b.name}`);v.textContent=note(pitch(b)).short;v.onclick=choose;$('voices').appendChild(v);
 });
}
function refreshSelection(){branches.forEach((b,i)=>b.group.classList.toggle('selected',i===selected));const b=branches[selected];$('branchNumber').textContent=String(selected+1).padStart(2,'0')+' / 07';$('branchName').textContent=b.name;$('branchStory').textContent=b.story;for(const k of ['length','diameter','angle','obstruction','ending','exciter'])$(k).value=b[k]??'slit';updateReadouts();}
function updateReadouts(){const b=branches[selected],f=pitch(b),n=note(f);$('lengthOut').textContent=b.length.toFixed(1)+' cm';$('diameterOut').textContent=b.diameter+' mm';$('angleOut').textContent=b.angle+'°';$('obstructionOut').textContent=b.obstruction+'%';$('noteBadge').textContent=n.name;$('noteBadge').title=`Ideal resonance ${f.toFixed(1)} Hz · ${n.cents>=0?'+':''}${n.cents} cents from equal temperament`;$('speedOut').textContent=wind.speed.toFixed(1)+' m/s';$('gustOut').textContent=wind.gust+'%';$('directionOut').textContent=wind.direction+'°';$('needle').style.transform=`rotate(${wind.direction}deg)`;$('voices').children[selected].textContent=n.short;}
for(const k of ['length','diameter','angle','obstruction','ending','exciter'])$(k).addEventListener('input',()=>{const b=branches[selected];b[k]=['ending','exciter'].includes(k)?$(k).value:Number($(k).value);updateReadouts();$('saveStatus').textContent='Unsaved changes · save to keep this design.';});
for(const k of ['speed','gust','direction'])$(k).addEventListener('input',()=>{wind[k]=Number($(k).value);updateReadouts();document.querySelectorAll('[data-preset]').forEach(e=>e.classList.remove('chosen'));$('weatherLabel').textContent='Your wind';});
document.querySelectorAll('[data-preset]').forEach(e=>e.onclick=()=>{const p=e.dataset.preset;wind.speed=p==='still'?0:p==='breeze'?5:9;wind.gust=p==='gusts'?85:p==='still'?0:42;for(const k of ['speed','gust'])$(k).value=wind[k];updateReadouts();document.querySelectorAll('[data-preset]').forEach(v=>v.classList.toggle('chosen',v===e));$('weatherLabel').textContent=p==='still'?'A moment of stillness':p==='breeze'?'A moving breeze':'An unsettled sky';});
function serializable(){return {version:1,wind,branches:branches.map(b=>{const {group,glow,leaf,...data}=b;return data;})};}
$('save').onclick=()=>{try{localStorage.setItem('life-tree-wind-v1',JSON.stringify(serializable()));$('saveStatus').textContent='Design saved in this browser.';}catch{$('saveStatus').textContent='Browser storage unavailable. Keep this tab open to retain your design.';}};
$('reset').onclick=()=>{branches=structuredClone(defaults);wind={speed:5,gust:42,direction:0};selected=1;for(const k of ['speed','gust','direction'])$(k).value=wind[k];draw();refreshSelection();document.querySelectorAll('[data-preset]').forEach(e=>e.classList.toggle('chosen',e.dataset.preset==='breeze'));$('weatherLabel').textContent='A moving breeze';$('saveStatus').textContent='Original design restored. Save to keep it.';};
try{const saved=JSON.parse(localStorage.getItem('life-tree-wind-v1'));if(saved?.version===1&&saved.branches?.length===7){saved.branches.forEach((b,i)=>{for(const k of ['length','diameter','angle','obstruction'])if(Number.isFinite(b[k]))branches[i][k]=clamp(b[k],k==='length'?15:k==='diameter'?8:0,k==='length'?250:k==='diameter'?80:k==='angle'?359:100);if(['open','closed'].includes(b.ending))branches[i].ending=b.ending;if(['slit','bare'].includes(b.exciter))branches[i].exciter=b.exciter;});for(const k of ['speed','gust','direction'])if(Number.isFinite(saved.wind?.[k]))wind[k]=clamp(saved.wind[k],0,k==='speed'?14:k==='gust'?100:359);$('saveStatus').textContent='Your saved design is restored.';}}catch{}
for(const k of ['speed','gust','direction'])$(k).value=wind[k];draw();refreshSelection();
const particles=Array.from({length:36},(_,i)=>({x:(i*191)%1100-50,y:(i*137)%950,l:18+(i*17)%52,e:el('line',{},$('windLines'))}));
function initAudio(){
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error('This browser does not support Web Audio.');audio=new AC();
 const master=audio.createGain();master.gain.value=0;const compressor=audio.createDynamicsCompressor();compressor.threshold.value=-18;compressor.ratio.value=8;master.connect(compressor);compressor.connect(audio.destination);audio.master=master;
 const buffer=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate),data=buffer.getChannelData(0);let last=0;for(let i=0;i<data.length;i++){last=(last+Math.random()*2-1)/1.04;data[i]=last*.19;}
 const noise=audio.createBufferSource();noise.buffer=buffer;noise.loop=true;noise.start();
 const ambient=audio.createBiquadFilter();ambient.type='lowpass';ambient.frequency.value=600;const ag=audio.createGain();ag.gain.value=0;noise.connect(ambient);ambient.connect(ag);ag.connect(master);audio.ambient=ag;
 branches.forEach((b,i)=>{const pan=audio.createStereoPanner();pan.pan.value=clamp((b.x-500)/350,-.8,.8);const gain=audio.createGain();gain.gain.value=0;gain.connect(pan);pan.connect(master);const partials=Array.from({length:5},(_,j)=>{const osc=audio.createOscillator(),g=audio.createGain();osc.type='sine';g.gain.value=0;osc.connect(g);g.connect(gain);osc.start();return {osc,g};});const filter=audio.createBiquadFilter();filter.type='bandpass';filter.Q.value=1.3;const ng=audio.createGain();ng.gain.value=0;noise.connect(filter);filter.connect(ng);ng.connect(pan);voices.push({gain,partials,pan,filter,ng});});
 audio.onstatechange=()=>{if(audio.state==='suspended'&&listening){listening=false;$('sound').textContent='▶ Resume listening';$('sound').classList.remove('listening');}};
}
$('sound').onclick=async()=>{try{if(!audio)initAudio();await audio.resume();listening=!listening;$('sound').textContent=listening?'Ⅱ Stop listening':'▶ Start listening';$('sound').classList.toggle('listening',listening);audio.master.gain.setTargetAtTime(listening?volume:0,audio.currentTime,.12);}catch(e){$('saveStatus').textContent='Audio unavailable: '+e.message;}};
$('volume').oninput=()=>{volume=Number($('volume').value)/100;if(audio)audio.master.gain.setTargetAtTime(listening?volume:0,audio.currentTime,.1);};
function windAt(t){const g=wind.gust/100;return Math.max(0,wind.speed*(1+g*(.45*Math.sin(t*.63)+.25*Math.sin(t*1.73+.6)+.18*Math.sin(t*3.19))));}
function driveAt(b,i,t,speed){const drift=(wind.gust/100)*18*Math.sin(t*.21+i*.12);const difference=(wind.direction+drift-b.angle)*Math.PI/180;const capture=Math.pow(Math.max(0,Math.cos(difference)),1.7);const exposure=clamp(.88+.12*Math.sin(t*1.47+i*2.9)+.08*wind.gust/100*Math.sin(t*6.1+i),.4,1.1);const local=speed*capture*exposure*(1-b.obstruction/100);const threshold=1.4+(b.diameter-8)/80;const response=clamp((local-threshold)/4,0,1);return {local,response};}
let previous=performance.now(),lastAudio=0;function frame(now){const t=now/1000,dt=Math.min((now-previous)/1000,.05);previous=now;const speed=windAt(t);let active=0;const angle=wind.direction*Math.PI/180;
 particles.forEach((p,i)=>{p.x+=Math.cos(angle)*speed*dt*15;p.y+=Math.sin(angle)*speed*dt*15;if(p.x>1060)p.x=-60;if(p.x< -60)p.x=1060;if(p.y>980)p.y=0;if(p.y<0)p.y=980;p.e.setAttribute('x1',p.x);p.e.setAttribute('y1',p.y);p.e.setAttribute('x2',p.x+Math.cos(angle)*p.l);p.e.setAttribute('y2',p.y+Math.sin(angle)*p.l);p.e.style.opacity=clamp(speed/30,0,.35);});
 branches.forEach((b,i)=>{const {local,response}=driveAt(b,i,t,speed),pitched=b.exciter!=='bare',level=pitched?response:0;levelCache[i]=level;if(level>.05)active++;b.glow.style.opacity=level*.65;b.leaf.querySelector('.cap-mark').setAttribute('opacity',b.obstruction>90?1:0);b.leaf.setAttribute('transform',`translate(${b.x},${b.y}) rotate(${b.angle+Math.sin(t*2.4+i)*Math.min(speed,10)*.65})`);$('voices').children[i].classList.toggle('active',level>.05);
 if(i===selected){$('responseMeter').style.width=Math.round((pitched?response:clamp(local/8,0,1))*100)+'%';$('responseLabel').textContent=b.obstruction>=100?'Mouth fully obstructed':!pitched?'Bare opening · breath only':level>.05?(listening?'Singing':'Would sing · audio off'):local<.1?'Turned away / no wind':'Below illustrative onset';}
 if(audio&&now-lastAudio>50){const v=voices[i],at=audio.currentTime,f=pitch(b),closed=b.ending==='closed';v.gain.gain.setTargetAtTime(level*.1,at,.1);v.partials.forEach(({osc,g},j)=>{const h=closed?2*j+1:j+1,frequency=f*h;osc.frequency.setTargetAtTime(Math.min(frequency,audio.sampleRate*.45),at,.08);g.gain.setTargetAtTime(frequency<audio.sampleRate*.45?Math.pow(.3+.1*response,j)/Math.pow(h,.35):0,at,.12);});v.filter.frequency.setTargetAtTime(Math.min(f*1.7,6500),at,.1);v.ng.gain.setTargetAtTime(clamp(local/12,0,1)*(pitched?.025:.055),at,.16);}
 });
 if(audio&&now-lastAudio>50){audio.ambient.gain.setTargetAtTime(Math.min(speed/14,.9)*.09,audio.currentTime,.25);lastAudio=now;}
 $('windNow').textContent=speed.toFixed(1)+' m/s now';$('liveStatus').textContent=(speed<.15?'Still air':`${active} ${active===1?'voice':'voices'} responding`)+(listening?' · listening':' · sound off');requestAnimationFrame(frame);
}requestAnimationFrame(frame);
// Exposed read-only calculations support checking the model without starting audio.
window.lifeTreeModel={pitch,note,driveAt,windAt,getDesign:serializable};
