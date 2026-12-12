/* The sampled ensemble: SpessaSynth (vendor/spessasynth) playing cut-down MuseScore_General and FluidR3 sound banks in an audio worklet.
   It is loaded the first time music is played. app.js calls window.TreePlayer and falls back to abcjs's own synth without it. */
import {WorkletSynthesizer,Sequencer,BasicMIDI,audioBufferToWav} from './vendor/spessasynth/spessasynth.min.js';
const BANKS={main:'vendor/soundbank/life-tree.sf3',piano:'vendor/soundbank/life-tree-piano.sf3',winds:'vendor/soundbank/life-tree-winds.sf2',rhythm:'vendor/soundbank/life-tree-rhythm.sf2',folk:'vendor/soundbank/life-tree-folk.sf2',silk:'vendor/soundbank/life-tree-silk.sf2',pop:'vendor/soundbank/life-tree-pop.sf2'},loaded=new Set(),kept=new Map();
let synth=null,seq=null,ready=null,meter=null,samples=null,tapNode=null;
// Only the main bank is fetched at the start. The piano, the band's and the jazz combo's winds, bass and drums, and the folk band's reeds are large, so each is fetched the first time an ensemble needs it.
async function bank(id){if(loaded.has(id))return;await synth.soundBankManager.addSoundBank(await sounds(id),id);loaded.add(id);}
// A sound file's bytes, fetched once. Each use gets its own copy, because the synth takes the buffer it is given.
async function sounds(id){if(!kept.has(id)){const res=await fetch(BANKS[id]);if(!res.ok)throw Error('The instrument sounds could not be fetched ('+res.status+').');kept.set(id,await res.arrayBuffer());}return kept.get(id).slice(0);}
function load(ctx){if(!ready){ready=(async()=>{if(!ctx.audioWorklet)throw Error('This browser cannot run the sampled instruments.');await ctx.audioWorklet.addModule('vendor/spessasynth/spessasynth_processor.min.js');
  synth=new WorkletSynthesizer(ctx);
  // The synth is quiet by design; bring it up to the level of the wind sound, with a limiter for the loudest chords.
  const gain=ctx.createGain(),limit=ctx.createDynamicsCompressor();gain.gain.value=2.4;Object.assign(limit.threshold,{value:-9});Object.assign(limit.ratio,{value:6});Object.assign(limit.attack,{value:.004});Object.assign(limit.release,{value:.25});
  tapNode=ctx.createMediaStreamDestination();limit.connect(tapNode);meter=ctx.createAnalyser();meter.fftSize=1024;samples=new Float32Array(meter.fftSize);synth.connect(gain);gain.connect(limit);limit.connect(meter);meter.connect(ctx.destination);await bank('main');await synth.isReady;seq=new Sequencer(synth,{skipToFirstNoteOn:false});seq.loopCount=0;})();ready.catch(()=>{ready=null;});}return ready;}
async function play(ctx,midi,{banks=[]}={}){await load(ctx);await Promise.all(banks.filter(id=>BANKS[id]).map(bank));stop();seq.loadNewSongList([{binary:midi.buffer.slice(midi.byteOffset,midi.byteOffset+midi.byteLength),fileName:'life-tree.mid'}]);seq.play();}
function stop(){if(!seq)return;seq.pause();synth.stopAll(true);}
// How loud the ensemble is right now (0 to about 0.3), for anything that wants to move with the music.
function level(){if(!meter)return 0;meter.getFloatTimeDomainData(samples);let sum=0;for(const x of samples)sum+=x*x;return Math.sqrt(sum/samples.length);}
// The whole piece as a recording, made faster than it plays: the same synth and sounds, run in an offline audio context. Brought up so its loudest moment is just under full level.
async function render(midi,{banks=[],seconds=60}={}){const rate=44100,off=new OfflineAudioContext(2,Math.ceil((seconds+3.5)*rate),rate);await off.audioWorklet.addModule('vendor/spessasynth/spessasynth_processor.min.js');
 const s=new WorkletSynthesizer(off),list=[];for(const id of ['main',...banks.filter(b=>BANKS[b])])list.push({bankOffset:0,soundBankBuffer:await sounds(id)});
 await s.startOfflineRender({midiSequence:BasicMIDI.fromArrayBuffer(midi.buffer.slice(midi.byteOffset,midi.byteOffset+midi.byteLength)),soundBankList:list,loopCount:0,oneOutput:false});s.connect(off.destination);
 const buf=await off.startRendering();let peak=0;for(let c=0;c<buf.numberOfChannels;c++){const d=buf.getChannelData(c);for(let i=0;i<d.length;i++){const a=Math.abs(d[i]);if(a>peak)peak=a;}}
 if(peak>0){const k=.89/peak;for(let c=0;c<buf.numberOfChannels;c++){const d=buf.getChannelData(c);for(let i=0;i<d.length;i++)d[i]*=k;}}return buf;}
const wav=buffer=>new Blob([audioBufferToWav(buffer)],{type:'audio/wav'});
// What is playing now, as a stream, for recording a video with its sound.
const tap=()=>tapNode?tapNode.stream:null;
window.TreePlayer={load,play,stop,level,render,wav,tap};
