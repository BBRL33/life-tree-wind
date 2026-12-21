'use strict';
const W=TreeWoods,M=TreeModel,Mu=TreeMusic,$=id=>document.getElementById(id),KEY='life-tree-woods-v1';let woods=W.empty(),token=0,timer=null,ctx=null;
const say=t=>{$('status').textContent=t;};
try{const stored=localStorage.getItem(KEY);if(stored)woods=W.validate(JSON.parse(stored));const pending=localStorage.getItem('life-tree-woods-pending');if(pending){woods=W.add(woods,JSON.parse(pending));localStorage.setItem(KEY,JSON.stringify(woods));localStorage.removeItem('life-tree-woods-pending');}}catch(e){say(e.message);}
function stop(){window.woodsStage?.playing(null);token++;clearTimeout(timer);window.TreePlayer?.stop();$('play').disabled=!woods.trees.length;$('stop').hidden=true;document.querySelectorAll('.woods-tree').forEach(e=>e.classList.remove('active'));$('walkListen').textContent='Play stories';}
function save(){stop();try{localStorage.setItem(KEY,JSON.stringify(woods));}catch{say('Browser storage is full. Export the woods file to keep these changes.');}render();}
function element(tag,attrs,parent){const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);parent.append(e);return e;}
$('importTrees').onclick=()=>$('files').click();
// Example woods. The example stories are large, so they are fetched only when a grove is asked for.
const GROVES=[['shores','Two sides of the water'],['heights','From roofs to stars'],['depths','Below the streets'],['table','Around one table'],['generations','Grandparents and grandchildren'],['players','People who play together']];
const script=src=>new Promise((done,fail)=>{const s=document.createElement('script');s.src=src;s.onload=done;s.onerror=()=>fail(Error('Couldn’t load the example woods. Check your connection and try again.'));document.head.append(s);});
async function openGrove(id){
 if(woods.trees.length&&!confirm('Replace these woods with the example? Choose Save woods file first to keep them.'))return;
 try{
  say('Planting the example woods…');
  if(!window.TreeWoodsExamples){const v=new URL(document.querySelector('script[src*="woods-app.js"]').src).search.slice(1);if(!window.TreeDiary)await script('diary.js?'+v);if(!window.TreeExamples)await script('examples.js?'+v);await script('woods-examples.js?'+v);}
  woods=window.TreeWoodsExamples.build(id);save();
  say('Select a tree and choose Walk to explore from there. Play conversation follows the connections.');
 }catch(e){say(e.message);}
}
for(const [id,title] of GROVES){
 $('exampleWoods').add(new Option(title,id));
 const b=document.createElement('button');b.textContent=title;b.onclick=()=>openGrove(id);$('exampleGroves').append(b);
}
$('exampleWoods').onchange=()=>{const id=$('exampleWoods').value;$('exampleWoods').value='';if(id)openGrove(id);};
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
async function drawWorld(){
 const revision=++renderId;
 changeView(worldView);
 if(!woods.trees.length){window.woodsStage?.clear();return;}
 if(!worldView)return;
 try{
  stagePromise??=import('./woods-stage.js?v=93').then(m=>window.woodsStage=m.mount(selectTree));
  const stage=await stagePromise;
  if(revision!==renderId)return;
  await stage.update(woods);
  if(revision===renderId)stage.select($('from').value);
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
 window.woodsStage?.select(id,zoom);
 for(const b of $('trees').querySelectorAll('.tree-pick'))b.setAttribute('aria-pressed',String(b.dataset.id===id));
 if($('to').value===id&&woods.trees.length>1)$('to').value=woods.trees.find(t=>t.id!==id).id;
 for(const g of $('grove').querySelectorAll('.woods-tree'))g.setAttribute('aria-pressed',String(g.dataset.id===id));
}
$('from').onchange=()=>selectTree($('from').value);
function render(){
 const n=woods.trees.length;
 $('count').textContent=n===1?'1 tree':n+' trees';
 $('connections').textContent=woods.links.length===1?'1 connection':woods.links.length+' connections';
 $('guide').textContent=n<2?'Add two or more trees to make a connection.':'Select a tree for a closer look and to start Walk or playback there.';
 $('from').disabled=$('dockKit').disabled=$('exportWoods').disabled=!n;
 $('to').disabled=$('meaning').disabled=n<2;
 const oldFrom=$('from').value,oldTo=$('to').value;$('title').value=woods.title;$('key').value=woods.key;$('tempo').value=woods.tempo;$('trees').replaceChildren();$('links').replaceChildren();$('from').replaceChildren();$('to').replaceChildren();$('grove').replaceChildren();if(woods.trees.length){const xs=woods.trees.map(t=>t.x),ys=woods.trees.map(t=>t.y),x=Math.min(...xs)-170,y=Math.min(...ys)-210;$('grove').setAttribute('viewBox',`${x} ${y} ${Math.max(...xs)-x+170} ${Math.max(...ys)-y+95}`);}$('empty').hidden=!!woods.trees.length;$('play').disabled=!woods.trees.length;$('connect').disabled=woods.trees.length<2;
 for(const l of woods.links){const a=woods.trees.find(t=>t.id===l.from),b=woods.trees.find(t=>t.id===l.to);element('line',{x1:a.x,y1:a.y+15,x2:b.x,y2:b.y+15,class:'connection'},$('grove'));element('text',{x:(a.x+b.x)/2,y:(a.y+b.y)/2+8,'text-anchor':'middle',class:'connection-label'},$('grove')).textContent=l.meaning.slice(0,30);const row=document.createElement('div');row.className='link-row';const text=document.createElement('span');text.textContent=a.design.title+' ↔ '+b.design.title+(l.meaning?' · '+l.meaning:'');const btt=document.createElement('button');btt.textContent='Disconnect';btt.onclick=()=>{woods.links=woods.links.filter(x=>x!==l);save();};row.append(text,btt);$('links').append(row);}
 for(const tree of woods.trees){
  const group=element('g',{class:'woods-tree','data-id':tree.id,tabindex:0,role:'button','aria-label':'Start with '+tree.design.title,transform:`translate(${tree.x} ${tree.y})`},$('grove'));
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
 if(n)selectTree($('from').value,false);
 drawWorld();
}
for(const key of Object.keys(Mu.KEYS)){const o=document.createElement('option');o.value=key;o.textContent=Mu.keyName(key);$('key').append(o);}
$('title').onchange=()=>{woods.title=$('title').value.trim()||'Our woods';save();};$('key').onchange=()=>{woods.key=$('key').value;save();};$('tempo').onchange=()=>{const tempo=Number($('tempo').value);if(!Number.isInteger(tempo)||tempo<50||tempo>140){$('tempo').value=woods.tempo;say('Choose a tempo between 50 and 140 BPM.');return;}woods=W.validate({...woods,tempo});save();};
$('connect').onclick=()=>{try{woods=W.connect(woods,$('from').value,$('to').value,$('meaning').value.trim());$('meaning').value='';save();say('Connected. These stories now answer each other in the conversation.');}catch(e){say(e.message);}};
$('files').onchange=async e=>{try{let next=woods;for(const file of e.target.files){if(file.size>2e6)throw Error('Use JSON files under 2 MB.');const v=JSON.parse(await file.text());if(v.format==='life-tree-woods'){if(e.target.files.length>1)throw Error('Open one woods file, or several individual tree files.');next=W.validate(v);if(woods.trees.length&&!confirm('Replace these woods with the imported collection?'))return;}else next=W.add(next,v);}woods=next;save();say('Imported. Connect trees to include them in one conversation.');}catch(e){say('Import failed: '+e.message);}finally{e.target.value='';}};
$('exportWoods').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(W.validate(woods),null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='our-woods.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('play').onclick=async()=>{stop();const mine=token;$('play').disabled=true;$('stop').hidden=false;try{if(!window.TreePlayer)throw Error('Instrument player is still loading. Try again.');ctx||=new AudioContext();await ctx.resume();if(mine!==token)return;const queue=W.conversation(woods,$('from').value);async function next(i){if(mine!==token)return;if(i===queue.length){stop();say('The conversation is complete.');return;}const item=queue[i];say(`Loading ${item.title}…`);try{const started=await TreePlayer.play(ctx,item.midi,{banks:Mu.ENSEMBLES[item.score.ensemble].banks});if(mine!==token||started===false)return;window.woodsStage?.playing(item.id);if(window.woodsStage)$('walkListen').textContent='Stop music';document.querySelectorAll('.woods-tree').forEach(e=>e.classList.toggle('active',e.dataset.id===item.id));say(`${i+1} of ${queue.length} · ${item.title}`);timer=setTimeout(()=>next(i+1),(item.seconds+1.5)*1000);}catch(e){if(mine!==token)return;stop();say('Playback failed: '+e.message);}}await next(0);}catch(e){if(mine!==token)return;stop();say(e.message);}};
$('stop').onclick=()=>{stop();say('Conversation stopped.');};addEventListener('pagehide',stop);render();
$('dockKit').onclick=async()=>{const button=$('dockKit');button.disabled=true;try{if(!woods.trees.length)throw Error('Add at least one tree first.');const degree=new Map(woods.trees.map(t=>[t.id,0]));for(const l of woods.links){degree.set(l.from,degree.get(l.from)+1);degree.set(l.to,degree.get(l.to)+1);const a=woods.trees.find(t=>t.id===l.from),b=woods.trees.find(t=>t.id===l.to);if(M.scaleOf(a.design)!==M.scaleOf(b.design))throw Error('Connected docks must use the same print size. Change the individual tree sizes first.');}if([...degree.values()].some(n=>n>2))throw Error('The docking prototype supports chains. Use at most two connections per tree for this export.');const visited=new Set();for(const t of woods.trees){if(visited.has(t.id))continue;const group=W.order(woods,t.id);group.forEach(id=>visited.add(id));const edges=woods.links.filter(l=>group.includes(l.from)).length;if(edges>=group.length)throw Error('The docking prototype supports open chains. Disconnect one edge of each loop before exporting.');}
 say('Preparing docking tiles and bridges…');await new Promise(r=>setTimeout(r,30));const G=TreeMesh,F=TreeFabrication,counts=new Map();for(const t of woods.trees){const k=M.scaleOf(t.design);counts.set(k,(counts.get(k)||0)+1);}const files=[],parts=[],add=(name,field,qty)=>{const mesh=G.mesh(field,.8),check=G.check(mesh);if(!check.closed)throw Error('Dock mesh is not closed.');files.push({name:name+'.stl',data:G.stl(mesh,name)});parts.push({file:name+'.stl',bounds:check.bounds,printQuantity:qty,print:'Flat bottom down'});};for(const [k,n]of counts)add('dock-'+Math.round(k*100),G.groveDockField(k),n);if(woods.links.length)add('bridge',G.groveBridgeField(),woods.links.length*2);const printer=Object.fromEntries(['bedX','bedY','bedZ'].map(k=>[k,Math.min(...woods.trees.map(t=>t.design.print[k]))])),plan=F.pack(parts,printer);if(plan.issues.length)throw Error(plan.issues[0]);const instructions=`WOODS DOCKING PROTOTYPE — not physically tested\n\nPrint the quantities in print-plan.json, flat at 100% slicer scale. Tiles cradle existing root-base parts; they do not lock a tall tree upright. Secure the complete installation to a supporting board.\n\nArrange each connected component as a straight chain, adjacent tile edges touching. Two bridges span each joined edge. Use four M3 bolts, washers and nuts per connection. Seat the nuts in the underside hex pockets; M3 x 8 mm is a starting size to check against the actual stack. Do not connect air channels or power rails through these docks. Mixed-size linked tiles, loops and branching graphs are not supported by this prototype.\n\nPrint and test two tiles and two bridges first. Verify hole clearance, base fit, fastener length and tip resistance before making the full set. Printed pipe pitch is unchanged; browser transposition does not retune hardware.\n\n${woods.links.map(l=>woods.trees.find(t=>t.id===l.from).design.title+' <-> '+woods.trees.find(t=>t.id===l.to).design.title).join('\n')}\n`;files.push({name:'READ-ME.txt',data:instructions},{name:'print-plan.json',data:JSON.stringify(plan,null,2)},{name:'print-plates.svg',data:F.svg(plan)},{name:'woods.json',data:JSON.stringify(woods,null,2)});const url=URL.createObjectURL(new Blob([G.zip(files)],{type:'application/zip'})),a=document.createElement('a');a.href=url;a.download='woods-docking-prototype.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);say(`Docking prototype: ${plan.pieceCount} pieces, ${plan.plates.length} plates. Start with a two-tile fit test.`);}catch(e){say('Dock export: '+e.message);}finally{button.disabled=false;}};
