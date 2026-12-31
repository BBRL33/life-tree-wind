'use strict';
// The page shell: every element the scripts look up exists, local files share one cache-busting version, and the examples are well formed.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'../dist',f),'utf8'),html=read('index.html'),app=read('app.js'),scene=read('scene3d.js'),worker=read('export-worker.js');
for(const page of [html,read('home.html'),read('card.html'),read('woods.html'),read('parts.html')]){
 assert.match(page,/<title>Dodona(?: · [^<]+)?<\/title>/);
 assert.doesNotMatch(page,/\blife tree\b/i);
 assert.match(page.split('</head>')[0],/<link rel="icon" type="image\/png" sizes="192x192" href="\/favicon\.png">/);
 assert.match(page,/<img class="initial" src="\/dodona\.svg\?v=\d+"/);
 if(page!==html)assert.match(page,/class="wordmark" href="\/home" aria-label="Dodona home"/);
 assert.match(page,/src="appearance\.js\?v=/);
 assert.match(page,/href="appearance\.css\?v=/);
}
const home=read('home.html');
// A panel or label can disappear in a redesign while its control survives.
for(const file of ['home.html','card.html','woods.html','parts.html','index.html']){
 const source=read(file);
 const targets=new Set(Array.from(source.matchAll(/\sid="([^"]+)"/g),m=>m[1]));
 for(const [,attr,value] of source.matchAll(/\s(aria-controls|popovertarget|aria-labelledby)="([^"]+)"/g)){
  for(const id of value.split(/\s+/))assert(targets.has(id)||read('appearance.js').includes('id="'+id+'"'),file+' '+attr+' points to missing '+id);
 }
}
for(const [,font] of read('appearance.css').matchAll(/url\((vendor\/fonts\/[^)]+)\)/g)){
 assert.equal(read(font).slice(0,4),'wOF2',font+' is a local WOFF2 file');
}
assert.match(html,/id="storyNewTreeRow"[^>]*>[\s\S]*?<small><\/small><\/span><\/label>/,'story reader can update its conditional note');
assert.match(html,/id="saveNotice"[^>]*><\/p>/,'private editor omits the shared-tree notice');
assert(!read('home.js').includes('privacy.onclose=firstTour'),'cookie choice should not launch the tour');
const symbols=read('controls.svg');
for(const name of ['view','edit']){
 const button=html.match(new RegExp('<button id="'+name+'Mode"[^>]*>[\\s\\S]*?</button>'))?.[0];
 assert(button?.includes('class="btn primary mode-link"'),name+' shares the workspace button style');
 const label=name==='view'?'View mode':'Edit mode';
 assert(button.includes('aria-label="'+label+'"')&&button.includes('<span>'+label+'</span>'),name+' remains named in the compact header');
 const href='/controls.svg#'+name;
 assert(button.includes(href)&&read('home.js').includes(href)&&symbols.includes('id="'+name+'"'),name+' uses the same symbol across pages');
}
assert.equal((html.match(/class="glass cluster mode-tools"/g)||[]).length,2);
assert(html.includes('/controls.svg#settings')&&read('appearance.js').includes('/controls.svg#settings'));
const startDialog=home.split('id="startDialog"')[1].split('</dialog>')[0];
assert.match(startDialog,/<button id="exploreFirst">[\s\S]*?Browse examples/);
assert.doesNotMatch(home,/id="(?:exampleShelf|allExamples)"/);
assert.match(read('home.js'),/\$\('exploreFirst'\)\.onclick=.*browse\(\)/);
for(const id of ['newTree','exploreFirst','openPeople','tutorial','privacyDialog']){
 assert(home.includes('id="'+id+'"')&&!html.includes('id="'+id+'"'),id+' belongs on Home');
}
assert.deepEqual(Array.from(html.matchAll(/<button data-mode="(\w+)"/g),m=>m[1]),['story','print']);
assert.match(html,/<details id="breakdown"[^>]*><summary>Breakdown<\/summary>/);
assert(!/<details id="breakdown"[^>]*\bopen\b/.test(html));
const fileMenu=html.split('id="fileMenu"')[1].split('</div>')[0];
assert.deepEqual(Array.from(fileMenu.matchAll(/<button id="(\w+)"/g),m=>m[1]),['downloadDesign','load']);
assert(html.indexOf('id="listenPanel"')>html.indexOf('id="scoreBody"'));
assert(html.indexOf('id="buildPanel"')>html.indexOf('id="paths"'));
const opening=html.split('<dialog id="startup"')[1].split('</dialog>')[0];
assert.match(opening,/id="startupName"/);
assert.match(opening,/id="startupStatus" role="status"/);
assert.match(opening,/id="openingPhoto" alt="" hidden/);
assert.doesNotMatch(opening,/Dodona|startup-track|<svg/);
assert.doesNotMatch(html,/<span class="brand">/);
const ids=new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]));
for(const [file,src]of [['app.js',app],['scene3d.js',scene]])for(const m of src.matchAll(/\$\('([A-Za-z0-9]+)'/g))assert(ids.has(m[1])||/Panel$/.test(m[1])&&ids.has(m[1]),`${file} looks up #${m[1]}, which index.html does not have`);
for(const mode of ['story','build','listen','print'])assert(ids.has(mode+'Panel'),`missing panel for ${mode}`);
// A stale cached script mixed with new ones breaks start-up, so every local file is requested with the same ?v= and vendor files are left alone.
const local=[...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))(\?v=([^"]*))?"/g)].filter(m=>!m[1].startsWith('vendor/')),versions=new Set(local.map(m=>m[3]));
assert(local.length>=9,'expected the stylesheet and the app scripts');assert(!versions.has(undefined),'a local script or stylesheet has no ?v=: '+local.filter(m=>!m[3]).map(m=>m[1]));assert.equal(versions.size,1,'local files carry different versions: '+[...versions]);
const v=[...versions][0];
for(const file of ['home.html','card.html','woods.html','parts.html']){
 for(const match of read(file).matchAll(/(?:src|href)="([^"]+\.(?:js|css))\?v=([^"]+)"/g)){
  assert.equal(match[2],v,file+' asset version');
  assert(fs.existsSync(path.join(__dirname,'../dist',match[1])),match[1]);
 }
}
assert(app.includes(`new Worker('export-worker.js?v=${v}')`),'the export worker is started without the shared version');
for(const m of worker.match(/importScripts\(([^)]*)\)/)[1].matchAll(/'([^']+)'/g))assert(m[1].endsWith('?v='+v),`worker imports ${m[1]} without the shared version`);
for(const m of local)assert(fs.existsSync(path.join(__dirname,'../dist',m[1])),`${m[1]} is referenced but missing`);
// The browser reader indexes the examples when it loads. Exercise the page's script order.
const vm=require('node:vm'),browser=vm.createContext({structuredClone});
browser.self=browser;
for(const [,file] of local)if(['music.js','narrative.js','examples.js','diary.js','model.js'].includes(file))
 vm.runInContext(read(file),browser,{filename:file});
for(const ex of browser.TreeExamples)assert.equal(browser.TreeDiary.exampleFor(ex.text),ex,ex.id+' recognized in browser');
// The sampled ensemble: every vendored file the player loads is there.
for(const m of read('player.js').matchAll(/'(?:\.\/)?(vendor\/[^']+)'/g))assert(fs.existsSync(path.join(__dirname,'../dist',m[1])),`player.js loads ${m[1]}, which is missing`);
// Examples grow without an AI key: known block types, a valid theme and key, and few enough moments to fit a tree.
const M=require('../dist/model.js'),Mu=require('../dist/music.js'),EX=require('../dist/examples.js');
assert(EX.length>=3);for(const ex of EX){assert(ex.id&&ex.name&&ex.blurb&&ex.text.length>120,`${ex.id}: name, blurb and story`);assert(Mu.KEYS[ex.plan.music.key],`${ex.id}: key`);assert(M.TREES[ex.plan.tree]&&ex.plan.treeReason,`${ex.id}: kind of tree and why`);assert(!('theme' in ex.plan.music)&&!('phrase' in ex.plan.music),ex.id+' leaves melody and form to the current composer');assert(Mu.validTheme(Mu.settings(M.plant(ex.plan)).theme),ex.id+' generated theme');assert(Mu.ENSEMBLES[ex.plan.music.ensemble],`${ex.id}: ensemble`);assert(ex.plan.music.tempo>=50&&ex.plan.music.tempo<=140);
 assert(ex.entries.length>=6&&ex.entries.length<=16);const threads=new Set();let blocks=0;
 for(const e of ex.entries){assert(M.TYPES[e.type]&&e.type!=='branch',`${ex.id}: type ${e.type}`);assert([1,2,3].includes(e.intensity));assert(M.BLOOMS.includes(e.bloom));assert(e.label&&e.label.length<=28&&e.text&&ex.text.includes(e.text),`${ex.id}: "${e.label}" must quote the story`);if(e.type==='friendship')assert(e.friend,`${ex.id}: friendship names a friend`);
  blocks+=1+(threads.has(e.thread)?0:threads.size?1:0)+(e.type==='pause'||e.type==='leaf'||e.type==='friendship'?1:0);threads.add(e.thread);}
 assert(blocks<=45,`${ex.id}: ${blocks} blocks is too many`);assert.equal(ex.entries[ex.entries.length-1].type,'leaf',`${ex.id}: ends on the present voice`);}
console.log(`PASS shell: ${ids.size} ids, version ${v}, ${EX.length} examples`);

// Walk the actual Scene form as the user would. No GPU or network involved.
{
 const element=()=>({value:'',parentElement:{},setAttribute(){},append(){},replaceChildren(...children){this.children=children;this.value=children[0]?.value||'';}});
 const controls={},get=id=>controls[id]??=element();
 const design=M.plant({scene:{place:'city',sky:'night',painted:'painted/test.jpg'}});
 const context=vm.createContext({M,design,$:get,Option:class{constructor(text,value){this.text=text;this.value=value;}},
  document:{body:{dataset:{}},createElement:element},checkpoint(){},dirty(){},fetch:()=>new Promise(()=>{})});
 vm.runInContext('function updateAll(){updateSceneControls()}'+app.slice(app.indexOf('let sceneNow='),app.indexOf('function stageOptions('))+'updateSceneControls();',context);
 function select(id,value){
  const select=get(id);assert(select.children.some(item=>item.value===value),id+' offers '+value);
  select.value=value;select.onchange();
 }
 const now=()=>M.sceneOf(design);
 select('sceneArchitecture','european');
 assert.equal(now().architecture,'european');assert.equal(now().painted,'');
 select('sceneWeather','rain');assert.equal(now().time,'night');assert.equal(now().weather,'rain');
 select('sceneTime','dawn');assert.equal(now().weather,'rain');assert.equal(now().time,'dawn');
 select('sceneGroup','Woods & mountains');select('scenePlace','forest');select('sceneVariant','camp');
 assert.equal(now().set.length,2);assert(get('sceneArchitecture').parentElement.hidden);
 select('sceneWeather','snow');select('sceneStyle','anime');
 get('setPart').value='flag';get('setSpot').value='right';get('setTone').value='blue';get('setAdd').onclick();
 assert.equal(now().set.length,3);assert.deepEqual(now().set[2],{part:'flag',at:'right',tone:'blue'});
 select('sceneVariant','pines');assert.equal(now().set.length,1);
 select('sceneGroup','Desert & stone');select('sceneWeather','sandstorm');
 assert(!get('sceneWeather').children.some(o=>o.value==='snow'));
 assert.equal(now().weather,'sandstorm');assert.equal(now().time,'dawn');
 get('setOff').onclick();assert.equal(now().set.length,0);
 select('sceneGroup','Other worlds');select('scenePlace','liminal');select('sceneVariant','backrooms');
 assert.deepEqual(get('sceneWeather').children.map(x=>x.value),['auto','clear','mist']);
 assert.equal(now().style,'anime');
 console.log('PASS interactive Scene menu, independent time/weather, presets and object controls');
}

// Only use a preview for the explicit source. Broken or stale images fall back
// to the selected design, with no lookup of the last local or example tree.
(async()=>{
 const body=app.slice(app.indexOf('async function openingPage'),app.indexOf('// Load only the requested design.'));
 async function visit({saved,example,image=null,bad=false,creating=false}={}){
  let close,drawn,requested,revoked;
  const ui={startup:{open:true,addEventListener:(event,fn)=>{if(event==='close')close=fn;}},
   startupName:{},startupStatus:{},openingPrint:{hidden:true},openingPhoto:{hidden:true,
    async decode(){if(bad)throw Error('timed out');},removeAttribute(){}}};
  const design={title:'A <title>'};
  const context={
   $:id=>ui[id],design,startingTree:creating,
   library:{preview:async item=>{requested=item;return image;}},
   window:{DodonaPrint:(_,d)=>{drawn=d;}},
   URL:{createObjectURL:()=> 'blob:local',revokeObjectURL:src=>{revoked=src;}}
  };
  const open=vm.runInNewContext(body+';openingPage',context);
  await open(saved,example);
  assert.equal(ui.startupName.textContent,creating?'New tree':design.title);
  assert.equal(requested,saved);
  assert.notEqual(ui.openingPrint.hidden,ui.openingPhoto.hidden);
  if(!ui.openingPrint.hidden)assert.equal(drawn,creating?null:design);
  close?.();
  if(image)assert.equal(revoked,'blob:local');
  return ui.openingPhoto.src;
 }
 assert.match(await visit({example:{id:'lasttrain'}}),/^previews\/lasttrain\.webp\?v=/);
 assert.equal(await visit({saved:{id:'a'},image:{}}),'blob:local');
 assert.equal(await visit({saved:{id:'a'}}),undefined);
 assert.equal(await visit(),undefined);
 await visit({creating:true});
 await visit({example:{id:'broken'},bad:true});
 console.log('PASS opening pictures, local preview cleanup and illustrated fallback');
})().catch(e=>{console.error(e);process.exitCode=1;});

// Exercise the opening screen without loading the 3D module.
{
 const script=html.match(/<script id="startupScript">([\s\S]*?)<\/script>/)[1];
 function boot(){
  const actions={},timers=new Map(),views=[];
  const screen={showModal(){this.open=true;},close(){this.open=false;actions.close();},addEventListener(k,fn){actions[k]=fn;}};
  const plan={hidden:true},window={LifeTree:{setView:v=>views.push(v)},addEventListener(k,fn){actions[k]=fn;},removeEventListener(k){delete actions[k];}};
  vm.runInNewContext(script,{window,document:{getElementById:id=>id==='startup'?screen:plan},
   setTimeout(fn,ms){timers.set(ms,fn);return ms;},clearTimeout:ms=>timers.delete(ms)});
  assert(screen.open&&plan.hidden);
  return {screen,actions,timers,plan,views};
 }
 const loaded=boot();loaded.screen.close();assert.equal(loaded.timers.size,0);assert(!loaded.actions.error);
 const slow=boot();slow.timers.get(8000)();assert(!slow.plan.hidden);slow.plan.onclick();
 assert(!slow.screen.open);assert.deepEqual(slow.views,['plan']);
 const stalled=boot();stalled.timers.get(30000)();assert(!stalled.screen.open);
 const failed=boot();failed.actions.error({target:{tagName:'SCRIPT'}});assert(!failed.screen.open);
 console.log('PASS startup fallback and timer cleanup');
}

// Exercise manual score scrolling against the same cursor updates as playback.
{
 const controls={},get=id=>controls[id]??={dataset:{},style:{setProperty(){}},events:{},
  setAttribute(key,value){this[key]=value;},addEventListener(type,handler){this.events[type]=handler;}};
 const scroll=Object.assign(get('pageScroll'),{scrollTop:0,scrollLeft:0,scrollWidth:900,scrollHeight:2500,clientWidth:400,clientHeight:250,
  scrollTo(x,y){this.scrollLeft=x;this.scrollTop=y;},getBoundingClientRect:()=>({left:0,right:400,width:400,top:0,bottom:250,height:250})});
 get('scoreWrap').dataset.open='true';get('scalePage').value='100';
 const button=get('followPage'),engine={},score={bars:3,measures:3,bpm:Array(12).fill(90)};
 const ctx=vm.createContext({$:get,Mu,playback:engine,loadingPlay:false,score,fullScore:true,addEventListener(){}});
 vm.runInContext(app.slice(app.indexOf('let cursor8='),app.indexOf('function renderReturns(')),ctx);
 const notes=[40,450,780].map((y,i)=>({setAttribute(){},classList:new Set(),
  getBoundingClientRect(){const left=(i?520:80)-scroll.scrollLeft;return {top:y-scroll.scrollTop,left,right:left+10};}}));
 for(const note of notes)note.classList.remove=note.classList.delete;
 const voice=notes.flatMap(el=>[{el_type:'note',duration:1,abselem:{elemset:[el]}},{el_type:'bar'}]);
 const music={lines:[{staff:[{voices:[voice]}]}]};
 ctx.indexScore(music);
 ctx.showCursor(8);scroll.events.scroll();
 assert(scroll.scrollTop>0&&scroll.scrollLeft>0);
 assert(vm.runInContext('followMusic',ctx),'automatic scroll keeps following');
 scroll.scrollTop=1300;scroll.events.scroll();
 assert.equal(button['aria-pressed'],'false');
 ctx.showCursor(16);
 assert.equal(scroll.scrollTop,1300,'the next bar leaves the reader in place');
 assert.equal(ctx.playback,engine);assert(notes[2].classList.has('abcjs-playing'));
 assert.match(get('scorePos').textContent,/Bar 3/);
 button.onclick();assert.equal(button['aria-pressed'],'true');
 assert(scroll.scrollTop<780&&scroll.scrollTop>530,'Follow returns immediately during a held note');
 scroll.events.scroll();assert.equal(button['aria-pressed'],'true');
 ctx.magnify(150);scroll.events.scroll();assert.equal(button['aria-pressed'],'true','zoom preserves Follow');
 scroll.scrollLeft=0;ctx.showCursor(0);
 assert.equal(button['aria-pressed'],'false','a horizontal drag is detected even before its scroll event');
 ctx.score={...score};ctx.indexScore(music);assert.equal(button['aria-pressed'],'true','a new score clears temporary browsing');
 button.onclick();ctx.score={...score};ctx.indexScore(music);
 assert.equal(button['aria-pressed'],'false','an explicit Follow preference is kept');
 console.log('PASS manual browsing and immediate return to the playing bar');
}
