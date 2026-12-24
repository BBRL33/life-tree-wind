/* The sampled ensemble: SpessaSynth (vendor/spessasynth) playing cut-down MuseScore_General and FluidR3 sound banks in an audio worklet.
   It is loaded the first time music is played. app.js calls window.TreePlayer and falls back to abcjs's own synth without it. */
import {WorkletSynthesizer,Sequencer,BasicMIDI,audioBufferToWav} from './vendor/spessasynth/spessasynth.min.js';
const BANKS={main:'vendor/soundbank/life-tree.sf3',piano:'vendor/soundbank/life-tree-piano.sf3',winds:'vendor/soundbank/life-tree-winds.sf2',rhythm:'vendor/soundbank/life-tree-rhythm.sf2',folk:'vendor/soundbank/life-tree-folk.sf2',silk:'vendor/soundbank/life-tree-silk.sf2',pop:'vendor/soundbank/life-tree-pop.sf2'},loaded=new Set(),kept=new Map(),loadingBanks=new Map();
let synth=null,seq=null,ready=null,meter=null,samples=null,tapNode=null,playGeneration=0;
// Only the main bank is fetched at the start. The piano, the band's and the jazz combo's winds, bass and drums, and the folk band's reeds are large, so each is fetched the first time an ensemble needs it.
async function bank(id){if(loaded.has(id))return;if(loadingBanks.has(id))return loadingBanks.get(id);const pending=(async()=>{await synth.soundBankManager.addSoundBank(await sounds(id),id);loaded.add(id);})().finally(()=>loadingBanks.delete(id));loadingBanks.set(id,pending);return pending;}
// A sound file's bytes, fetched once. Each use gets its own copy, because the synth takes the buffer it is given.
async function sounds(id){if(!kept.has(id)){const res=await fetch(BANKS[id]);if(!res.ok)throw Error('The instrument sounds could not be fetched ('+res.status+').');kept.set(id,await res.arrayBuffer());}return kept.get(id).slice(0);}
// The room the ensemble plays in: a hall's reverberation, made here rather than downloaded. Stereo noise that dies away over about 2.4 seconds and darkens as it fades,
// after a few early reflections off near walls. Seeded, so every playing and every recording hears the same hall.
function hall(ctx,seconds=2.8,rt60=2.4){const rate=ctx.sampleRate,n=Math.floor(seconds*rate),ir=ctx.createBuffer(2,n,rate);let seed=7;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296*2-1;};
 const taps=[[.011,.5,-.3],[.019,.38,.42],[.027,.3,-.18],[.041,.24,.3],[.058,.18,-.36],[.077,.13,.2]];
 for(let c=0;c<2;c++){const d=ir.getChannelData(c);let lp=0;for(let i=0;i<n;i++){const t=i/rate,env=Math.exp(-6.9*t/rt60)*Math.min(1,t/.012),k=.75-.6*Math.min(1,t/seconds);lp+=k*(rnd()-lp);d[i]=lp*env*.6;}
  for(const [t,a,pan] of taps){const i=Math.floor(t*rate);d[i]+=a*(c?1+pan:1-pan);}}
 return ir;}
// Everything after the instruments: the hall behind them, a little width and warmth, then a light hand on the level. The arrangement writes its own swells,
// so the compressor only gathers the parts together, and a limiter keeps the loudest chords clean.
function master(ctx){const g=()=>ctx.createGain(),input=g(),sum=g(),output=g();input.gain.value=2.4;
 // Reverb: low notes stay dry so the bass stays clear; a short pause before the hall answers keeps the attack of each note.
 const cut=ctx.createBiquadFilter(),pre=ctx.createDelay(.1),room=ctx.createConvolver(),wet=g();cut.type='highpass';cut.frequency.value=240;pre.delayTime.value=.024;room.normalize=true;room.buffer=hall(ctx);wet.gain.value=.3;
 input.connect(sum);input.connect(cut);cut.connect(pre);pre.connect(room);room.connect(wet);wet.connect(sum);
 // Width: a touch more of the difference between left and right.
 const split=ctx.createChannelSplitter(2),join=ctx.createChannelMerger(2),k=1.3,same=g(),cross=g(),same2=g(),cross2=g();same.gain.value=same2.gain.value=(1+k)/2;cross.gain.value=cross2.gain.value=(1-k)/2;
 sum.connect(split);split.connect(same,0);split.connect(cross,1);same.connect(join,0,0);cross.connect(join,0,0);split.connect(same2,1);split.connect(cross2,0);same2.connect(join,0,1);cross2.connect(join,0,1);
 // Warmth below and air above, both gentle.
 const warm=ctx.createBiquadFilter(),air=ctx.createBiquadFilter();warm.type='lowshelf';warm.frequency.value=180;warm.gain.value=2;air.type='highshelf';air.frequency.value=7500;air.gain.value=1.5;
 const glue=ctx.createDynamicsCompressor(),limit=ctx.createDynamicsCompressor();
 Object.assign(glue.threshold,{value:-18});Object.assign(glue.knee,{value:10});Object.assign(glue.ratio,{value:2.2});Object.assign(glue.attack,{value:.025});Object.assign(glue.release,{value:.3});
 Object.assign(limit.threshold,{value:-2});Object.assign(limit.knee,{value:0});Object.assign(limit.ratio,{value:20});Object.assign(limit.attack,{value:.002});Object.assign(limit.release,{value:.15});
 join.connect(warm);warm.connect(air);air.connect(glue);glue.connect(limit);limit.connect(output);output.gain.value=.58;
 return {input,output};}
function load(ctx){if(!ready){ready=(async()=>{if(!ctx.audioWorklet)throw Error('This browser cannot run the sampled instruments.');await ctx.audioWorklet.addModule('vendor/spessasynth/spessasynth_processor.min.js');
  synth=new WorkletSynthesizer(ctx);const out=master(ctx);
  tapNode=ctx.createMediaStreamDestination();out.output.connect(tapNode);meter=ctx.createAnalyser();meter.fftSize=1024;samples=new Float32Array(meter.fftSize);synth.connect(out.input);out.output.connect(meter);meter.connect(ctx.destination);await bank('main');await synth.isReady;seq=new Sequencer(synth,{skipToFirstNoteOn:false});seq.loopCount=0;})();ready.catch(()=>{ready=null;});}return ready;}
async function play(ctx,midi,{banks=[]}={}){const mine=++playGeneration;await load(ctx);if(mine!==playGeneration)return false;await Promise.all(banks.filter(id=>Object.hasOwn(BANKS,id)).map(bank));if(mine!==playGeneration)return false;silence();seq.loadNewSongList([{binary:midi.buffer.slice(midi.byteOffset,midi.byteOffset+midi.byteLength),fileName:'life-tree.mid'}]);seq.play();return true;}
function silence(){if(!seq)return;seq.pause();synth.stopAll(true);}
// Cancellation belongs inside the player: an old sound-bank request must never start or stop a newer performance.
function stop(){playGeneration++;silence();}
// How loud the ensemble is right now (0 to about 0.3), for anything that wants to move with the music.
function level(){if(!meter)return 0;meter.getFloatTimeDomainData(samples);let sum=0;for(const x of samples)sum+=x*x;return Math.sqrt(sum/samples.length);}
// The whole piece as a recording, made faster than it plays: the same synth and sounds, run in an offline audio context. Brought up so its loudest moment is just under full level.
async function render(midi,{banks=[],seconds=60}={}){const rate=44100,off=new OfflineAudioContext(2,Math.ceil((seconds+3.5)*rate),rate);await off.audioWorklet.addModule('vendor/spessasynth/spessasynth_processor.min.js');
 const s=new WorkletSynthesizer(off),list=[];for(const id of ['main',...banks.filter(b=>BANKS[b])])list.push({bankOffset:0,soundBankBuffer:await sounds(id)});
 await s.startOfflineRender({midiSequence:BasicMIDI.fromArrayBuffer(midi.buffer.slice(midi.byteOffset,midi.byteOffset+midi.byteLength)),soundBankList:list,loopCount:0,oneOutput:false});{const out=master(off);s.connect(out.input);out.output.connect(off.destination);}
 const buf=await off.startRendering();let peak=0;for(let c=0;c<buf.numberOfChannels;c++){const d=buf.getChannelData(c);for(let i=0;i<d.length;i++){const a=Math.abs(d[i]);if(a>peak)peak=a;}}
 if(peak>0){const k=.89/peak;for(let c=0;c<buf.numberOfChannels;c++){const d=buf.getChannelData(c);for(let i=0;i<d.length;i++)d[i]*=k;}}return buf;}
const wav=buffer=>new Blob([audioBufferToWav(buffer)],{type:'audio/wav'});
// What is playing now, as a stream, for recording a video with its sound.
const tap=()=>tapNode?tapNode.stream:null;
// Warm only the next ensemble. Bank loads are shared with play(), which
// retries failed preloads and owns cancellation and error reporting.
function preload(banks=[]){return Promise.all(banks.filter(id=>Object.hasOwn(BANKS,id)).map(bank));}
function position(){
 if(!seq||seq.isLoading)return null;
 return {seconds:Math.max(0,seq.currentTime),finished:seq.isFinished};
}
window.TreePlayer={load,play,stop,level,render,wav,tap,preload,position};
