'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../dist/player.js'),'utf8').replace(/^import .*;\r?\n/m,'');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
function harness({moduleGate=null}={}){const events=[],counts=new Map(),blocks=new Map(),entered=new Map(),window={};let current=null;
 const node=()=>({connect(){},gain:{},threshold:{},ratio:{},attack:{},release:{},knee:{},frequency:{},delayTime:{},getFloatTimeDomainData(){}}),ctx={sampleRate:8000,audioWorklet:{addModule:()=>moduleGate?.promise||Promise.resolve()},createGain:node,createDynamicsCompressor:node,createBiquadFilter:node,createDelay:node,createConvolver:node,createChannelSplitter:node,createChannelMerger:node,createBuffer:(c,n)=>{const d=[...Array(c)].map(()=>new Float32Array(n));return {getChannelData:i=>d[i]};},createMediaStreamDestination:()=>({...node(),stream:{}}),createAnalyser:node,destination:{}};
 class Synth{constructor(){this.isReady=Promise.resolve();this.soundBankManager={addSoundBank:async(_,id)=>{counts.set(id,(counts.get(id)||0)+1);entered.get(id)?.resolve();await blocks.get(id)?.promise;}};}connect(){}stopAll(){events.push('silence');}}
 class Sequencer{constructor(){}pause(){events.push('pause');}loadNewSongList(list){current=new Uint8Array(list[0].binary)[0];events.push('load:'+current);}play(){events.push('play:'+current);}}
 vm.runInNewContext(source,{window,WorkletSynthesizer:Synth,Sequencer,Uint8Array,Float32Array,fetch:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(4)})});
 return {player:window.TreePlayer,ctx,events,counts,block(id){const gate=deferred(),start=deferred();blocks.set(id,gate);entered.set(id,start);return {gate,start};},current:()=>current};}
(async()=>{
 // The exact Stop -> Play race: a slow first bank must not overwrite or stop the new song.
 const h=harness();await h.player.load(h.ctx);const wind=h.block('winds'),old=h.player.play(h.ctx,Uint8Array.of(1),{banks:['winds']});await wind.start.promise;
 h.player.stop();assert.equal(await h.player.play(h.ctx,Uint8Array.of(2),{banks:['piano']}),true);const playing=[...h.events];wind.gate.resolve();assert.equal(await old,false);assert.deepEqual(h.events,playing,'a canceled request never touches the newer sequencer');assert.equal(h.current(),2);
 // A second play request supersedes the first and shares an in-flight sound-bank load.
 const silk=h.block('silk'),first=h.player.play(h.ctx,Uint8Array.of(3),{banks:['silk']});await silk.start.promise;const second=h.player.play(h.ctx,Uint8Array.of(4),{banks:['silk']});silk.gate.resolve();assert.equal(await first,false);assert.equal(await second,true);assert.equal(h.counts.get('silk'),1);assert.equal(h.current(),4);
 // Stop also cancels a request that is still initializing the audio worklet.
 const moduleGate=deferred(),fresh=harness({moduleGate}),initial=fresh.player.play(fresh.ctx,Uint8Array.of(5));fresh.player.stop();moduleGate.resolve();assert.equal(await initial,false);assert(!fresh.events.some(e=>e.startsWith('play:')));
 // Exercise the actual Woods handler around deferred audio resume and an obsolete rejected load.
 const woodsCode=fs.readFileSync(require.resolve('../dist/woods-app.js'),'utf8');
 const handler=woodsCode.slice(woodsCode.indexOf('function highlight('),woodsCode.indexOf('function stop('))
  +woodsCode.slice(woodsCode.indexOf('function showSection('),woodsCode.indexOf("$('woodsMidi').onclick="))
  +woodsCode.slice(woodsCode.indexOf("$('play').onclick="),woodsCode.indexOf("$('stop').onclick="));
 const resume=deferred(),elements={play:{disabled:false},stop:{hidden:true},from:{value:'tree-1'}},notices=[],pending=[],state={token:0,timer:null,ctx:null,woods:{links:[{from:'tree-1',to:'tree-2',meaning:'Old friends'}]},console};
 let stops=0,tick,position=null,warm,loads=0;
 const queue=['tree-1','tree-2'].map(id=>({id,title:id,ensemble:'piano',prepare(){
  loads++;
  return {id,title:id,midi:Uint8Array.of(1),score:{ensemble:'piano',bars:1,sections:[{label:'Homecoming'}]},seconds:4};
 }}));
 elements.listeningMode={value:'original'};elements.listeningCard={dataset:{}};
 Object.assign(state,{playingIds:[],downloadScore:null,$:id=>elements[id]??={},say:t=>notices.push(t),stop:()=>{state.token++;stops++;elements.play.disabled=false;elements.stop.hidden=true;},
  AudioContext:function(){this.currentTime=0;this.resume=()=>resume.promise;},W:{playlist:()=>queue},
  Mu:{ENSEMBLES:{piano:{banks:[]}},instrumentation:()=>'Piano',keyName:()=>'C',eighthAt:()=>0,depthAt:()=>0},
  TreePlayer:{play:()=>{const d=deferred();pending.push(d);return d.promise;},position:()=>position,preload:async()=>{},stop(){}},
  document:{querySelectorAll:()=>[]},clearTimeout(){},setTimeout:fn=>{tick=fn;return 1;}});
 state.window={TreePlayer:state.TreePlayer,requestIdleCallback:fn=>{warm=fn;}};vm.runInNewContext(handler,state);
 const a=elements.play.onclick();assert(elements.play.disabled&&!elements.stop.hidden,'loading controls update before audio resume');state.stop();resume.resolve();await a;assert.equal(pending.length,0,'Stop during audio resume prevents starting the player');
 const b=elements.play.onclick();await new Promise(setImmediate);assert.equal(pending.length,1);state.stop();const c=elements.play.onclick();await new Promise(setImmediate);assert.equal(pending.length,2);pending[1].resolve(true);await c;const beforeStops=stops,beforeNotices=[...notices];pending[0].reject(Error('old load failed'));await b;assert.equal(stops,beforeStops,'a stale rejection cannot stop the new Woods performance');assert.deepEqual(notices,beforeNotices,'a stale error cannot replace the new status');
 assert(elements.upNext.textContent.includes('Old friends'));
 warm();assert.equal(loads,3);
 position={seconds:2,finished:false};state.ctx.currentTime=20;tick();
 assert.equal(elements.listeningProgress.value,.5);assert.equal(elements.moment.textContent,'Homecoming');
 assert.equal(pending.length,2,'wall time alone cannot advance the story');
 position={seconds:3,finished:true};tick();state.ctx.currentTime=20.8;tick();
 assert.equal(pending.length,2,'keep the final rest');
 state.ctx.currentTime=21.1;tick();assert.equal(pending.length,3);assert.equal(loads,3,'reuse the prepared story');
 position=null;pending[2].resolve(true);await new Promise(setImmediate);
 assert(elements.skipStory.hidden);state.stop();tick();assert.equal(pending.length,3);
 // The combined entry has no playlist ID and must prepare exactly once.
 elements.listeningMode.value='together';
 const combined=deferred();
 state.prepareTogether=()=>combined.promise;
 const joining=elements.play.onclick();
 await new Promise(setImmediate);
 combined.resolve({together:true,midi:Uint8Array.of(4),title:'Woods',seconds:4,banks:['winds'],score:{
  bars:2,tempo:80,sections:[{ids:['tree-1','tree-2'],titles:['One','Two'],players:['Piano','Horn'],label:'New shared theme',theme:'home'}]
 }});
 await new Promise(setImmediate);
 assert.equal(pending.length,4);
 pending[3].resolve(true);await joining;
 assert.deepEqual(state.playingIds,['tree-1','tree-2']);
 assert.equal(elements.moment.textContent,'New shared theme · home');
 assert.equal(elements.listeningTitle.textContent,'One + Two');
 assert.equal(state.downloadScore[0],4);
 assert(elements.skipStory.hidden);
 state.stop();
 // The tree editor uses the same player, but also has an independently asynchronous ABC fallback and block preview.
 const app=fs.readFileSync(require.resolve('../dist/app.js'),'utf8'),between=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a))),editorCode=[between('async function engineFor(', '\nfunction setPlayButtons'),between('function stopPlay()', '\ndocument.querySelectorAll'),between("$('hearBlock').onclick=", "\n$('varyBlock')")].join('\n'),sampled=[],fallbacks=[],messages=[],hear={},editor={playToken:0,loadingPlay:false,playback:null,score:{measures:1,ensemble:'piano',notes:new Map([['n1',{at:16,bars:4,voice:0,depth:0,notes:[]}]]),chords:['I'],key:'C'},design:{},flapPlan:null,autoPlayed:false};let editorStops=0,cursorReveals=0;
 const abc={renderAbc:()=>[{}]},samplePlayer={play:()=>{const p=deferred();sampled.push(p);return p.promise;},stop:()=>{editorStops++;}},synth=()=>({starts:0,stops:0,start(){this.starts++;},stop(){this.stops++;}});
 Object.assign(editor,{followMusic:true,revealScoreCursor(){cursorReveals++;},window:{TreePlayer:samplePlayer},context:()=>({}),Mu:{midiFile:()=>Uint8Array.of(1),ENSEMBLES:{piano:{banks:[]}},playAbc:()=>'',seconds:()=>1,leadOf:()=>({program:0}),measureAbc:()=>''},ABC:()=>abc,synthFor:()=>{const p=deferred();fallbacks.push(p);return p.promise;},document:{createElement:()=>({})},console:{warn(){}},sendMask(){},setPlayButtons(){},lightMeasure(){},renderScore:()=>null,toast:t=>messages.push(t),clearInterval(){},setInterval:()=>1,performance:{now:()=>0},$:()=>hear,node:()=>({id:'n1'})});editor.Mu.playAbc=()=> 'X:1';vm.runInNewContext(editorCode,editor);
 editor.listening=true;
 editor.setListening=on=>{editor.listening=on;};
 const older=editor.play();assert.equal(editor.listening,false,'starting a score mutes the print wind');editor.stopPlay();assert.equal(editorStops,1,'Stop cancels a pending sampled request even without playback state');const newer=editor.play();sampled[1].resolve(true);await newer;const live=editor.playback,stopCount=editorStops;sampled[0].resolve(false);await older;assert.equal(cursorReveals,1,'only the active performance reveals the current bar');assert.equal(editor.playback,live);assert.equal(editorStops,stopCount,'a stale editor request cannot stop the current performance');
 editor.stopPlay();editor.window.TreePlayer=null;const oldFallback=editor.play();editor.stopPlay();const newFallback=editor.play(),oldSynth=synth(),newSynth=synth();fallbacks[1].resolve(newSynth);await newFallback;fallbacks[0].resolve(oldSynth);await oldFallback;assert.equal(oldSynth.starts,0,'a canceled fallback never starts');assert.equal(oldSynth.stops,1);assert.equal(newSynth.starts,1);assert.equal(newSynth.stops,0,'canceling an old fallback leaves its successor playing');
 editor.stopPlay();editor.window.TreePlayer=samplePlayer;const failed=editor.play();editor.stopPlay();const priorFallbacks=fallbacks.length;sampled.at(-1).reject(Error('obsolete failure'));await failed;assert.equal(fallbacks.length,priorFallbacks,'a stale sampled failure cannot launch fallback playback');
 editor.window.TreePlayer=null;const audition=hear.onclick();await new Promise(setImmediate);const previewSynth=synth();editor.stopPlay();fallbacks.at(-1).resolve(previewSynth);await audition;assert.equal(previewSynth.starts,0,'a canceled block preview cannot start its fallback');assert.equal(previewSynth.stops,1);assert.equal(messages.length,0,'obsolete requests do not report errors over the current state');
 console.log('PASS player cancellation: bank races, shared loads, initialization, Woods stale failures, editor cancellation and ABC fallback previews');
})().catch(e=>{console.error(e);process.exitCode=1;});
