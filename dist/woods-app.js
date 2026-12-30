'use strict';
const W=TreeWoods,M=TreeModel,Mu=TreeMusic,$=id=>document.getElementById(id),KEY='life-tree-woods-v1';let woods=W.empty(),token=0,timer=null,ctx=null;
const say=t=>{$('status').textContent=t;};
try{const stored=localStorage.getItem(KEY);if(stored)woods=W.validate(JSON.parse(stored));const pending=localStorage.getItem('life-tree-woods-pending');if(pending){woods=W.add(woods,JSON.parse(pending));localStorage.setItem(KEY,JSON.stringify(woods));localStorage.removeItem('life-tree-woods-pending');}}catch(e){say(e.message);}
let cancelComposition=null,playingIds=[],downloadScore=null;
function highlight(ids){
 playingIds=ids;
 window.woodsStage?.playing(ids);
 document.querySelectorAll('.woods-tree,.tree-pick').forEach(e=>{
  const on=ids.includes(e.dataset.id);
  e.classList.toggle(e.classList.contains('woods-tree')?'active':'sounding',on);
 });
}
function stop(){
 token++;cancelComposition?.();clearTimeout(timer);window.TreePlayer?.stop();highlight([]);
 $('listeningCard').hidden=$('skipStory').hidden=true;$('skipStory').onclick=null;
 $('play').disabled=!woods.trees.length;$('stop').hidden=true;
 $('walkListen').textContent=$('play').textContent;
}
function listeningOptions(){
 const mode=$('listeningMode').value,combined=mode==='together';
 const count=combined?WoodsMusic.connected(woods,$('from').value).length:0;
 $('sharedTuning').hidden=mode==='original';
 $('play').textContent=combined?(count===1?'Play story':'Play together'):'Play in sequence';
 if($('stop').hidden)$('walkListen').textContent=$('play').textContent;
 $('listeningHint').textContent=combined?
  count===1?'This tree plays solo. Connect another story to hear them together.':
  count?(woods.links.length?count+' connected stories':'All '+count+' stories')+' share one piece. Their melodies trade places and shared memories inspire new themes.':
  'Add two stories to hear their melodies together.':
  mode==='original'?'Hear each connected story in its original key and tempo.':'Play the stories in order, all in the same key and tempo.';
 $('woodsMidi').hidden=true;downloadScore=null;
}
function prepareTogether(start){
 return new Promise((resolve,reject)=>{
  let worker;
  const dispose=()=>{worker?.terminate();cancelComposition=null;};
  cancelComposition=()=>{dispose();resolve(null);};
  function local(){
   dispose();
   try{resolve(WoodsMusic.compose(woods,start));}catch(e){reject(e);}
  }
  try{
   worker=new Worker('woods-music-worker.js?v=110');
   worker.onmessage=({data})=>{
    dispose();
    if(data.error)reject(Error(data.error));else resolve(data.item);
   };
   worker.onerror=e=>{e.preventDefault();local();};
   worker.postMessage({woods,start});
  }catch{local();}
 });
}
function showSection(section,score){
 highlight(section.ids);
 const group=section.titles.length>4;
 $('listeningTitle').textContent=group?section.titles.length+' trees together':section.titles.join(' + ');
 $('players').textContent=[group?'Full ensemble':section.players.join(' · '),Mu.keyName(score.key),score.tempo+' BPM'].join(' · ');
 $('listeningCard').dataset.shared=String(!!section.theme);
 $('moment').textContent=[section.label,section.theme].filter(Boolean).join(' · ');
 $('upNext').textContent=section.meaning||'';
}
$('woodsMidi').onclick=()=>{
 if(!downloadScore)return;
 const url=URL.createObjectURL(new Blob([downloadScore],{type:'audio/midi'})),a=document.createElement('a');
 a.href=url;a.download=(woods.title||'Woods').replace(/[^\p{L}\p{N}-]+/gu,'-')+'-together.mid';
 a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
};
function save(){stop();try{localStorage.setItem(KEY,JSON.stringify(woods));}catch{say('Browser storage is full. Export the woods file to keep these changes.');}render();}
function element(tag,attrs,parent){const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);parent.append(e);return e;}
$('importTrees').onclick=()=>$('files').click();
// Example woods. The example stories are large, so they are fetched only when a grove is asked for.

const script=src=>new Promise((done,fail)=>{const s=document.createElement('script');s.src=src;s.onload=done;s.onerror=()=>fail(Error('Couldn’t load the example woods. Check your connection and try again.'));document.head.append(s);});
async function loadStories(){
 const v=new URL(document.querySelector('script[src*="woods-app.js"]').src).search.slice(1);
 if(!window.TreeDiary)await script('diary.js?'+v);
 if(!window.TreeExamples)await script('examples.js?'+v);
}
async function canReplaceWoods(message){
 if(!woods.trees.length)return true;
 if(TreeWoodsExamples.list.some(g=>g.title===woods.title)){
  try{
   await loadStories();
   if(TreeWoodsExamples.isExample(woods))return true;
  }catch{} // If examples are unavailable, keep the normal import safeguard.
 }
 return confirm(message);
}
async function openGrove(id){
 try{
  if(!await canReplaceWoods('Replace these woods with the example? Choose Save woods file first to keep them.'))return;
  say('Planting the example woods…');
  await loadStories();
  woods=window.TreeWoodsExamples.build(id);worldView=true;save();
  say('Select a tree to start walking or hear it play with its neighbors.');
 }catch(e){say(e.message);}
}
const layoutUI=setupWoodsLayout(()=>woods,next=>{
 woods=next;worldView=true;save();
 say('Landscape updated. Select a tree to explore its habitat.');
},openGrove);
// Keep the portable connection map usable on devices without WebGL.
let worldView=true,stagePromise,renderId=0;
function changeView(show){
 worldView=show;
 const visible=show&&woods.trees.length>0;
 $('groveTabs').hidden=!woods.trees.length;
 $('showWorld').setAttribute('aria-pressed',String(show));
 $('showMap').setAttribute('aria-pressed',String(!show));
 $('grove').hidden=visible;
 $('grove').style.display=visible?'none':'block';
 $('woodsWorld').hidden=!visible;
 window.woodsStage?.visible(!!visible);
}
function showRoutes(plan){
 if(!plan||!plan.lines.length)return;
 const {seats,lines,spans}=plan;
 const svg=$('grove'),links=[...svg.querySelectorAll('.connection')];
 svg.querySelectorAll('.map-bridge').forEach(g=>g.remove());
 const trees=svg.querySelectorAll('.woods-tree');
 // Keep each title above the departure point, clear of bridge symbols.
 for(const [i,t] of woods.trees.entries())
  trees[i].setAttribute('transform',`translate(${t.x} ${t.y-34}) scale(.74)`);
 const labels=svg.querySelectorAll('.connection-label');
 const span=(list,key)=>Math.max(...list.map(s=>s[key]))-Math.min(...list.map(s=>s[key]));
 const sx=span(seats,'x'),sz=span(seats,'z');
 const scaleX=sx?span(woods.trees,'x')/sx:span(woods.trees,'y')/sz*280/220;
 const scaleZ=sz?span(woods.trees,'y')/sz:scaleX*220/280;
 const x=u=>woods.trees[0].x+(u-seats[0].x)*scaleX;
 const y=v=>woods.trees[0].y+(v-seats[0].z)*scaleZ;
 const box=svg.viewBox.baseVal;
 let left=box.x,top=box.y,right=box.x+box.width,bottom=box.y+box.height;
 lines.forEach((path,i)=>{
  const a=seats[Math.max(...plan.pairs[i])],b=seats[Math.min(...plan.pairs[i])];
  const coords=[a,...path,b].map(p=>{
   const u=x(p.x),v=y(p.z)-(p===a||p===b?12:0);
   left=Math.min(left,u-24);right=Math.max(right,u+24);
   top=Math.min(top,v-24);bottom=Math.max(bottom,v+24);
   return u.toFixed(1)+','+v.toFixed(1);
  });
  const link=element('polyline',{points:coords.join(' '),class:'connection',fill:'none'},svg);
  links[i].replaceWith(link);
  const mid=link.getPointAtLength(.5*link.getTotalLength());
  labels[i].setAttribute('x',mid.x);labels[i].setAttribute('y',mid.y-8);
 });
 svg.setAttribute('viewBox',[left,top,right-left,bottom-top].join(' '));
 for(const b of spans){
  if(!lines.some(line=>line.includes(b)))continue;
  const dx=b.axis.x*scaleX,dy=b.axis.z*scaleZ;
  const length=Math.max(17,b.length*Math.hypot(dx,dy));
  const mark=element('g',{class:'map-bridge',transform:`translate(${x(b.x)} ${y(b.z)}) rotate(${Math.atan2(dy,dx)*180/Math.PI})`},svg);
  element('title',{},mark).textContent=({catwalk:'Refinery catwalk',obsidian:'Obsidian causeway',rocks:'Stepping stones'})[b.kind]||b.kind+' bridge';
  element('rect',{x:-length/2,y:-5,width:length,height:10,rx:2},mark);
  for(let u=3;u<length-1;u+=5)element('line',{x1:u-length/2,x2:u-length/2,y1:-5,y2:5},mark);
 }
}
async function drawWorld(){
 const revision=++renderId;
 changeView(worldView);
 if(!woods.trees.length){window.woodsStage?.clear();return;}
 if(!worldView){showRoutes(window.woodsStage?.routeMap(woods));return;}
 try{
  stagePromise??=import('./woods-stage.js?v=110').then(m=>window.woodsStage=m.mount(selectTree));
  const stage=await stagePromise;
  if(revision!==renderId)return;
  await stage.update(woods);
  if(revision===renderId){
   stage.select($('from').value);
   stage.playing(playingIds);
   showRoutes(stage.routeMap(woods));
  }
 }catch(error){
  if(revision!==renderId)return;
  console.error(error);
  changeView(false);say('Couldn’t draw the 3D woods. The connection map and music are still available.');
 }
}
$('walkListen').onclick=()=>{if($('stop').hidden)$('play').click();else $('stop').click();};
$('showWorld').onclick=()=>{worldView=true;drawWorld();};
$('showMap').onclick=()=>changeView(false);
$('groveFit').onclick=()=>window.woodsStage?.fit();
function expand(){
 const button=$('groveExpand'),expanded=$('woodsWorld').classList.toggle('expanded');
 button.setAttribute('aria-pressed',String(expanded));
 button.title=expanded?'Close expanded view':'Expand view';
 button.setAttribute('aria-label',button.title);
}
$('groveExpand').onclick=expand;
addEventListener('keydown',e=>{if(e.key==='Escape'&&!window.woodsStage?.walking&&!$('pauseMenu').open&&$('woodsWorld').classList.contains('expanded'))expand();});
$('addLocal').onclick=()=>{
 try{
  const seen=new Set(woods.trees.map(t=>JSON.stringify(t.design)));
  let next=woods;
  for(const item of DodonaLibrary.list()){
   const key=JSON.stringify(item.design);
   if(seen.has(key))continue;
   if(next.trees.length>=12)break;
   next=W.add(next,item.design);seen.add(key);
  }
  const count=next.trees.length-woods.trees.length;
  woods=next;
  if(count){worldView=true;save();}
  say(woods.trees.length===12?'These woods hold 12 trees. Remove one to add another.':count?'Added '+count+' saved '+(count===1?'tree.':'trees.'):'All your saved trees are already here.');
 }catch(e){say(e.message);}
};
try{$('addLocal').hidden=!DodonaLibrary.list().length;}catch{}
function selectTree(id,zoom=true){
 $('from').value=id;
 listeningOptions();
 window.woodsStage?.select(id,zoom);
 for(const b of $('trees').querySelectorAll('.tree-pick'))b.setAttribute('aria-pressed',String(b.dataset.id===id));
 if($('to').value===id&&woods.trees.length>1)$('to').value=woods.trees.find(t=>t.id!==id).id;
 for(const g of $('grove').querySelectorAll('.woods-tree'))g.setAttribute('aria-pressed',String(g.dataset.id===id));
}
$('from').onchange=()=>selectTree($('from').value);
function render(){
 layoutUI.refresh();
 const n=woods.trees.length;
 $('count').textContent=n===1?'1 tree':n+' trees';
 $('connections').textContent=woods.links.length===1?'1 connection':woods.links.length+' connections';
 $('guide').textContent=n<2?'Add two or more trees to make a connection.':'Select a tree for a closer look and to start Walk or playback there.';
 $('from').disabled=$('dockKit').disabled=$('exportWoods').disabled=!n;
 $('to').disabled=$('meaning').disabled=n<2;
 const oldFrom=$('from').value,oldTo=$('to').value;$('title').value=woods.title;$('key').value=woods.key;$('tempo').value=woods.tempo;$('trees').replaceChildren();$('links').replaceChildren();$('from').replaceChildren();$('to').replaceChildren();$('grove').replaceChildren();if(woods.trees.length){const xs=woods.trees.map(t=>t.x),ys=woods.trees.map(t=>t.y),x=Math.min(...xs)-170,y=Math.min(...ys)-210;$('grove').setAttribute('viewBox',`${x} ${y} ${Math.max(...xs)-x+170} ${Math.max(...ys)-y+95}`);}$('empty').hidden=!!woods.trees.length;$('play').disabled=!woods.trees.length;$('connect').disabled=woods.trees.length<2;
 for(const l of woods.links){const a=woods.trees.find(t=>t.id===l.from),b=woods.trees.find(t=>t.id===l.to);element('line',{x1:a.x,y1:a.y+15,x2:b.x,y2:b.y+15,class:'connection'},$('grove'));element('text',{x:(a.x+b.x)/2,y:(a.y+b.y)/2+8,'text-anchor':'middle',class:'connection-label'},$('grove')).textContent=l.meaning.slice(0,30);const row=document.createElement('div');row.className='link-row';const text=document.createElement('span');text.textContent=a.design.title+' ↔ '+b.design.title+(l.meaning?' · '+l.meaning:'');const btt=document.createElement('button');btt.textContent='Disconnect';btt.onclick=()=>{woods=W.validate({...woods,links:woods.links.filter(x=>x!==l)});save();};row.append(text,btt);$('links').append(row);}
 for(const tree of woods.trees){
  const group=element('g',{class:'woods-tree','data-id':tree.id,tabindex:0,role:'button','aria-label':'Start with '+tree.design.title,transform:`translate(${tree.x} ${tree.y}) scale(.74)`},$('grove'));
  element('rect',{x:-124,y:-179,width:248,height:221,rx:24,class:'tree-seat'},group);
  window.DodonaArt(group,tree.design);
  const title=tree.design.title;
  element('text',{x:0,y:33,'text-anchor':'middle','font-size':14},group).textContent=title.length>25?title.slice(0,24)+'…':title;
  element('title',{},group).textContent=tree.design.analysis?.centralIdea||title;
  group.onclick=()=>selectTree(tree.id);
  group.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectTree(tree.id);}};
 const row=document.createElement('div');row.className='tree-row';const label=document.createElement('button');label.className='tree-pick';label.dataset.id=tree.id;
 label.onclick=()=>selectTree(tree.id);
 const number=document.createElement('b'),name=document.createElement('span');
 number.textContent=woods.trees.indexOf(tree)+1;name.textContent=tree.design.title;
 label.append(number,name);const remove=document.createElement('button');remove.textContent='Remove';remove.setAttribute('aria-label','Remove '+tree.design.title);remove.onclick=()=>{if(confirm('Remove '+tree.design.title+' and its connections from these woods?')){woods=W.remove(woods,tree.id);save();say('Tree removed from the collection.');}};row.append(label,remove);$('trees').append(row);for(const id of ['from','to']){const o=document.createElement('option');o.value=tree.id;o.textContent=tree.design.title;$(id).append(o);}}
 if(woods.trees.some(t=>t.id===oldFrom))$('from').value=oldFrom;if(woods.trees.some(t=>t.id===oldTo))$('to').value=oldTo;else if(woods.trees.length>1)$('to').selectedIndex=1;
 if(n)selectTree($('from').value,false);else listeningOptions();
 drawWorld();
}
for(const key of Object.keys(Mu.KEYS)){const o=document.createElement('option');o.value=key;o.textContent=Mu.keyName(key);$('key').append(o);}
$('title').onchange=()=>{woods.title=$('title').value.trim()||'Our woods';save();};$('key').onchange=()=>{woods.key=$('key').value;save();};$('tempo').onchange=()=>{const tempo=Number($('tempo').value);if(!Number.isInteger(tempo)||tempo<50||tempo>140){$('tempo').value=woods.tempo;say('Choose a tempo between 50 and 140 BPM.');return;}woods=W.validate({...woods,tempo});save();};
$('connect').onclick=()=>{try{woods=W.connect(woods,$('from').value,$('to').value,$('meaning').value.trim());$('meaning').value='';save();say('Connected. These stories now answer each other in the conversation.');}catch(e){say(e.message);}};
$('files').onchange=async e=>{try{let next=woods;for(const file of e.target.files){if(file.size>2e6)throw Error('Use JSON files under 2 MB.');const v=JSON.parse(await file.text());if(v.format==='life-tree-woods'){if(e.target.files.length>1)throw Error('Open one woods file, or several individual tree files.');next=W.validate(v);if(!await canReplaceWoods('Replace these woods with the imported collection?'))return;}else next=W.add(next,v);}woods=next;save();say('Imported. Connect trees to include them in one conversation.');}catch(e){say('Import failed: '+e.message);}finally{e.target.value='';}};
$('exportWoods').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(W.validate(woods),null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='our-woods.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('listeningMode').onchange=()=>{
 stop();listeningOptions();
 say('Playback settings leave your original trees unchanged.');
};
$('play').onclick=async()=>{
 stop();
 const mine=token;
 $('play').disabled=true;$('stop').hidden=false;$('walkListen').textContent='Stop music';
 function fail(e){if(mine===token){stop();say('Playback failed. '+e.message);}}
 try{
  if(!window.TreePlayer)throw Error('Instrument player is still loading. Try again.');
  ctx||=new AudioContext();await ctx.resume();
  if(mine!==token)return;
  const startId=$('from').value,mode=$('listeningMode').value,combined=mode==='together';
  const queue=combined?[{title:woods.title,prepare:()=>prepareTogether(startId)}]:W.playlist(woods,startId,mode==='shared');
  let prepared,current=-1;
  async function next(i){
   if(mine!==token||i<=current)return;
   current=i;
   clearTimeout(timer);
   if(i===queue.length){stop();say('The music has ended.');return;}
   const entry=queue[i],following=queue[i+1];
   $('skipStory').hidden=true;
   $('listeningCard').hidden=true;
   say(combined?'Composing '+entry.title+'…':'Loading '+entry.title+'…');
   try{
    const item=prepared&&prepared.id===entry.id?prepared:await entry.prepare();
    if(mine!==token||current!==i||!item)return;
    prepared=null;
    const {score}=item;
    if(!score.bars){if(!i&&!following)throw Error('Add a story to this tree first.');return next(i+1);}
    if(item.together){
     downloadScore=item.midi;$('woodsMidi').hidden=false;
     say('Loading instruments…');
    }
    const started=await TreePlayer.play(ctx,item.midi,{banks:item.banks||Mu.ENSEMBLES[score.ensemble].banks});
    if(mine!==token||current!==i||started===false)return;
    const title=combined?item.title:(i+1)+' of '+queue.length+' · '+item.title;
    say(title);
    $('listeningProgress').value=0;$('moment').textContent='';
    $('listeningCard').hidden=false;
    let currentSection=0;
    if(item.together)showSection(score.sections[0],score);
    else{
     highlight([item.id]);
     $('listeningCard').dataset.shared='false';
     $('listeningTitle').textContent=title;
     $('players').textContent=[Mu.instrumentation(score),Mu.keyName(score.key),score.tempo+' BPM'].join(' · ');
     $('upNext').textContent=combined?'':'Last story';
    }
    if(following){
     const link=woods.links.find(l=>(l.from===entry.id&&l.to===following.id)||(l.to===entry.id&&l.from===following.id));
     $('upNext').textContent=['Next · '+following.title,link?.meaning].filter(Boolean).join(' — ');
     $('skipStory').hidden=false;
     $('skipStory').onclick=()=>{if(mine===token&&current===i){TreePlayer.stop();next(i+1);}};
     TreePlayer.preload(Mu.ENSEMBLES[following.ensemble].banks).catch(()=>{});
     const warm=()=>{
      if(mine!==token||current!==i)return;
      try{prepared=following.prepare();}catch{} // Retry in the foreground on demand.
     };
     if(window.requestIdleCallback)window.requestIdleCallback(warm,{timeout:4000});
     else setTimeout(warm,500);
    }
    // Poll only for display and handoff. Both position and the final
    // rest follow audio time, even when the tab or audio device sleeps.
    const start=ctx.currentTime;
    let release=null;
    function tick(){
     if(mine!==token||current!==i)return;
     const pos=TreePlayer.position();
     if(pos){
      const t=pos.seconds;
      const eighth=Mu.eighthAt(score,t*1000),bar=Math.floor(eighth/8);
      const depth=Mu.depthAt(score,eighth),section=score.sections[depth];
      const crest=score.dramaturgy?.active&&depth===score.dramaturgy.peak;
      const label=bar<score.intro?'Opening':bar>=score.coda?'Ending':
       section?(crest?'Climax · ':'')+section.label:'Theme returns';
      if(item.together){
       if(section&&depth!==currentSection){currentSection=depth;showSection(section,score);}
      }else if($('moment').textContent!==label)$('moment').textContent=label;
      $('listeningProgress').value=Math.min(1,t/item.seconds);
      if(pos.finished){
       release??=ctx.currentTime+Math.max(.65,item.seconds-t);
       if(ctx.currentTime>=release){next(i+1);return;}
      }
     }else if(ctx.currentTime-start>15){fail(Error('The instrument player did not start.'));return;}
     timer=setTimeout(tick,120);
    }
    tick();
   }catch(e){fail(e);}
  }
  await next(0);
 }catch(e){fail(e);}
};
$('stop').onclick=()=>{stop();say('Music stopped.');};addEventListener('pagehide',stop);render();
$('dockKit').onclick=async()=>{const button=$('dockKit');button.disabled=true;try{if(!woods.trees.length)throw Error('Add at least one tree first.');const degree=new Map(woods.trees.map(t=>[t.id,0]));for(const l of woods.links){degree.set(l.from,degree.get(l.from)+1);degree.set(l.to,degree.get(l.to)+1);const a=woods.trees.find(t=>t.id===l.from),b=woods.trees.find(t=>t.id===l.to);if(M.scaleOf(a.design)!==M.scaleOf(b.design))throw Error('Connected docks must use the same print size. Change the individual tree sizes first.');}if([...degree.values()].some(n=>n>2))throw Error('The docking prototype supports chains. Use at most two connections per tree for this export.');const visited=new Set();for(const t of woods.trees){if(visited.has(t.id))continue;const group=W.order(woods,t.id);group.forEach(id=>visited.add(id));const edges=woods.links.filter(l=>group.includes(l.from)).length;if(edges>=group.length)throw Error('The docking prototype supports open chains. Disconnect one edge of each loop before exporting.');}
 say('Preparing docking tiles and bridges…');await new Promise(r=>setTimeout(r,30));const G=TreeMesh,F=TreeFabrication,counts=new Map();for(const t of woods.trees){const k=M.scaleOf(t.design);counts.set(k,(counts.get(k)||0)+1);}const files=[],parts=[],add=(name,field,qty)=>{const mesh=G.mesh(field,.8),check=G.check(mesh);if(!check.closed)throw Error('Dock mesh is not closed.');files.push({name:name+'.stl',data:G.stl(mesh,name)});parts.push({file:name+'.stl',bounds:check.bounds,printQuantity:qty,print:'Flat bottom down'});};for(const [k,n]of counts)add('dock-'+Math.round(k*100),G.groveDockField(k),n);if(woods.links.length)add('bridge',G.groveBridgeField(),woods.links.length*2);const printer=Object.fromEntries(['bedX','bedY','bedZ'].map(k=>[k,Math.min(...woods.trees.map(t=>t.design.print[k]))])),plan=F.pack(parts,printer);if(plan.issues.length)throw Error(plan.issues[0]);const instructions=`WOODS DOCKING PROTOTYPE — not physically tested\n\nPrint the quantities in print-plan.json, flat at 100% slicer scale. Tiles cradle existing root-base parts; they do not lock a tall tree upright. Secure the complete installation to a supporting board.\n\nArrange each connected component as a straight chain, adjacent tile edges touching. Two bridges span each joined edge. Use four M3 bolts, washers and nuts per connection. Seat the nuts in the underside hex pockets; M3 x 8 mm is a starting size to check against the actual stack. Do not connect air channels or power rails through these docks. Mixed-size linked tiles, loops and branching graphs are not supported by this prototype.\n\nPrint and test two tiles and two bridges first. Verify hole clearance, base fit, fastener length and tip resistance before making the full set. Printed pipe pitch is unchanged; browser transposition does not retune hardware.\n\n${woods.links.map(l=>woods.trees.find(t=>t.id===l.from).design.title+' <-> '+woods.trees.find(t=>t.id===l.to).design.title).join('\n')}\n`;files.push({name:'READ-ME.txt',data:instructions},{name:'print-plan.json',data:JSON.stringify(plan,null,2)},{name:'print-plates.svg',data:F.svg(plan)},{name:'woods.json',data:JSON.stringify(woods,null,2)});const url=URL.createObjectURL(new Blob([G.zip(files)],{type:'application/zip'})),a=document.createElement('a');a.href=url;a.download='woods-docking-prototype.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);say(`Docking prototype: ${plan.pieceCount} pieces, ${plan.plates.length} plates. Start with a two-tile fit test.`);}catch(e){say('Dock export: '+e.message);}finally{button.disabled=false;}};
