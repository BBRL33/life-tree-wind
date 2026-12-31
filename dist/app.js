'use strict';
const M=TreeModel,Mu=TreeMusic,D=TreeDiary,A=TreeArduino,N=TreeNarrative,$=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg',ABC=()=>window.ABCJS;
// If any script fails to load or run, say so instead of leaving a half-working page.
addEventListener('error',e=>{if(e.filename&&!e.filename.startsWith(location.origin))return;const t=$('toast');if(!t)return;t.textContent='Dodona could not finish loading. Reload the page. If this message stays, clear this site\u2019s cached files and reload.';t.classList.add('show');});
const EXAMPLES=window.TreeExamples||[],library=window.DodonaLibrary;
let viewer=document.documentElement.dataset.page==='viewer';
const params=new URLSearchParams(location.search);
const sharedId=params.get('tree'),exampleId=params.get('example');
let savedId=params.get('id'),resident=null,saving=false,sourceExample=exampleId;
let storyPlan=null,board=null,lastMask=-1,flapPlan=null,autoPlayed=false,calmSince=0,score=null,scoreVisual=null,playback=null,playToken=0,loadingPlay=false,fullScore=true,musicCtx=null,noteIndex=0,diaryEntries=[];
let design=M.sample(),selected=null,attachment=null,mode='story',layout=new Map(),history=[],toastTimer,worker=null,busy=false,saveDirty=false,exportUrl=null;
let stageView='plan',viewFor={story:'scene',print:'print'},scoreFor={story:false,print:false},playingMeasure=-1;
const leafLevel=new Map(),pulses=[],budStates=new Map(),budRows=new Map();
let audio=null,listening=false,volume=.32,voiceAudio=new Map(),lastFrame=0,view={x:-250,y:-650,w:500,h:750};

function svg(tag,attrs,parent){const e=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);parent.appendChild(e);return e;}
function toast(message){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),4500);}
function node(){return design.nodes.find(n=>n.id===selected);}
function checkpoint(){history.push(JSON.stringify(design));if(history.length>40)history.shift();$('undo').disabled=false;}
addEventListener('beforeunload',event=>{
 if(saveDirty){event.preventDefault();event.returnValue=true;}
});
let baseline=null;
function markSaved(){
 baseline={design:JSON.stringify(design),story:$('storyText').value};
 syncExit();
}
function syncExit(){
 const canWrite=sharedId===null||!!resident;
 saveDirty=!!baseline&&canWrite&&($('storyText').value!==baseline.story||JSON.stringify(design)!==baseline.design);
 // A saved copy can remember its original example, but is a separate tree.
 $('switchTemplate').hidden=!baseline||!sourceExample||savedId!==null||sharedId!==null||saveDirty;
 const label=saveDirty?'Save & exit':'Exit';
 $('exitLabel').textContent=$('pauseExit').textContent=label;
 $('discardExit').hidden=$('pauseDiscard').hidden=!saveDirty;
 $('saveExit').querySelector('svg').toggleAttribute('hidden',!saveDirty);
 $('saveExit').title=saveDirty?(resident?'Update this person’s tree and return to Home':'Save this tree and return to Home'):'Return to Home';
}
function dirty(){
 if(exportUrl){URL.revokeObjectURL(exportUrl);exportUrl=null;}
 $('readyDownload').hidden=true;syncExit();
}
// A tree whose kind nobody has chosen (built by hand, or saved before there were kinds) takes the kind that fits what it holds: a tree its notes keep naming, else the feeling that fills most of its blocks.
let kindToast=false;function fitKind(quiet){
 if(design.treeBy==='you')return;
 const place=design.scene?.place||M.sceneOf(design).place,adapted=M.habitatTree(place);
 if(adapted){
  if(design.tree!==adapted){
   if(!design.beforeHabitat&&!M.habitatTree(sceneNow?.place))design.beforeHabitat=design.tree;
   design.tree=adapted;M.arrange(design,design.nodes.map(n=>n.id));}
  return;
 }
 if(design.treeBy||!design.nodes.length)return;
 const own=design.nodes.filter(n=>n.type!=='branch'&&!(n.type==='leaf'&&/^Their voice in your song|^你的歌里/.test(n.note))),f=D.chooseTree(own.map(n=>n.note||n.label).join('. '),own.map(n=>({type:n.type})),design.tree);
 if(f.tree===design.tree)return;design.tree=f.tree;/* said a moment later, so it is not lost under the message for whatever was just added */if(!quiet&&kindToast)setTimeout(()=>toast(`Your tree is now ${aTree(f.tree)}. ${f.treeReason} Change it under Scene.`),900);}
// ---- The scene: where the tree stands, the season and the sky. Each is fitted to the tree and its story's mood unless chosen. ----
let sceneNow=M.sceneOf(design);
const sceneFields={place:'scenePlace',variant:'sceneVariant',style:'sceneStyle',architecture:'sceneArchitecture',season:'sceneSeason',time:'sceneTime',weather:'sceneWeather'};
const groupOf=place=>Object.keys(M.DISTRICTS).find(name=>M.DISTRICTS[name].includes(place));
function options(id,items,value){
 const select=$(id);
 select.replaceChildren(...items.map(([key,name])=>new Option(name,key)));
 if(items.some(([key])=>key===value))select.value=value;
}
function changeScene(change){
 checkpoint();
 const s={...design.scene},previous=M.habitatTree(sceneNow.place);
 change(s);
 if(previous&&s.place!==design.scene?.place&&!M.habitatTree(s.place)&&design.treeBy!=='you'&&design.tree===previous){
  // Leaving a special habitat restores the storyteller's original choice.
  design.tree=design.beforeHabitat||M.DEFAULT_TREE;
  delete design.beforeHabitat;
  M.arrange(design,design.nodes.map(n=>n.id));
 }
 // Editing the physical scene reveals it even when a painted picture was selected.
 delete s.painted;
 if(Object.keys(s).length)design.scene=s;else delete design.scene;
 dirty();updateAll(false);
}
function selectScene(key,value){
 changeScene(s=>{
  if(key==='place'||key==='variant'){
   const extras=M.variationSet(sceneNow.place,sceneNow.variant);
   if(s.customSet&&s.set)s.set=s.set.filter(p=>!extras.some(q=>q.part===p.part&&q.at===p.at));
   delete s.customSet;
   if(key==='place'){delete s.variant;if(value==='auto')delete s.placeBy;else s.placeBy='you';}
   else {s.place=sceneNow.place;s.placeBy='you';}
  }
  if(key==='time'||key==='weather'){
   if(s.sky){
    if(sceneNow.chosen.time)s.time=sceneNow.time;
    if(sceneNow.chosen.weather)s.weather=sceneNow.weather;
    delete s.sky;
   }
  }
  if(value==='auto')delete s[key];else s[key]=value;
 });
}
for(const [key,id] of Object.entries(sceneFields))$(id).onchange=()=>selectScene(key,$(id).value);
$('sceneGroup').onchange=()=>selectScene('place',M.DISTRICTS[$('sceneGroup').value]?.[0]||'auto');
const spotLabels={left:'Left',right:'Right',back:'Behind','back-left':'Back left','back-right':'Back right','front-left':'Front left','front-right':'Front right',far:'Far behind','far-left':'Far left','far-right':'Far right'};
options('setSpot',Object.entries(spotLabels),'left');
options('setTone',[['','Natural'],...M.TONES.map(t=>[t,t[0].toUpperCase()+t.slice(1)])],'');
function setObjects(items){changeScene(s=>{s.set=M.setOf(items);s.customSet=true;});}
$('setAdd').onclick=()=>{
 const part=$('setPart').value,at=$('setSpot').value,tone=$('setTone').value;
 if(sceneNow.set.length>=10||!M.canPlace(sceneNow.place,part,sceneNow.variant))return;
 setObjects([...sceneNow.set,{part,at,tone}]);
};
$('setOff').onclick=()=>setObjects([]);
// The setting painted for the story: the reader's picture of it (design.scene.picture) goes to the painter once, and the painting's file comes back (design.scene.painted). Without a painter the tree stands in the plain place.
let painter=null,painting='',paintAgain=0;const paintAsked=new Set(),paintHeld=new Set();fetch('/api/painter').then(r=>r.ok?r.json():{ready:false}).then(p=>{painter=!!p.ready;updateSceneControls();paintIfNeeded();}).catch(()=>{painter=false;});
async function paintScene(again=false){const s=design.scene,picture=s?.picture;if(!picture||painting)return;const requested=s;if(again)paintAgain++;painting=picture;updateSceneControls();
 try{const res=await fetch('/api/paint',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({picture,season:sceneNow.season,sky:sceneNow.sky,weather:sceneNow.weather,time:sceneNow.time,style:sceneNow.style,again:paintAgain})}),data=await res.json();if(!res.ok)throw Error(data.error||'The setting could not be painted.');
  if(design.scene===requested&&design.scene?.picture===picture){design.scene={...design.scene,painted:data.painted};paintHeld.delete(picture);dirty();painting='';updateAll(false);}}
 catch(e){toast(e.message);}finally{painting='';updateSceneControls();}}
/* A painted setting is only made when asked for: the tree stands in the built place unless the Paint button is pressed. */
function paintIfNeeded(){}
$('paintBtn').onclick=()=>{if(design.scene?.painted)checkpoint();paintScene(!!design.scene?.painted);};$('paintOff').onclick=()=>{if(!design.scene?.painted)return;checkpoint();paintHeld.add(design.scene.picture);const s={...design.scene};delete s.painted;design.scene=s;dirty();updateAll(false);};
let omittedProps=[];
function reportPlacement(parts){
 omittedProps=parts;
 const labels=[...new Set(parts.map(id=>M.PARTS[id]?.name).filter(Boolean))];
 $('setNote').textContent=labels.length?labels.join(', ')+' could not fit here. Try another position or remove a nearby object.':
  sceneNow.set.length>=10?'Remove an object to make room.':'Positions adjust to the terrain and available space.';
}
function updateSceneControls(){
 const s=sceneNow=M.sceneOf(design),group=groupOf(s.place),names=table=>Object.entries(table).map(([key,v])=>[key,v.name]);
 options('sceneGroup',[['auto','Follow story'],...Object.keys(M.DISTRICTS).map(n=>[n,n])],group);
 function choose(key,rows,autoName){
  const automatic=s.chosen[key]?autoName:rows.find(([id])=>id===s[key])?.[1];
  options(sceneFields[key],[['auto',automatic?'Auto · '+automatic:'Follow story'],...rows],s.chosen[key]?s[key]:'auto');
 }
 choose('place',M.DISTRICTS[group].map(id=>[id,M.PLACES[id].name]),M.PLACES[s.fit.place].name);
 choose('variant',Object.entries(M.VARIANTS[s.place]),M.VARIANTS[s.place][s.fit.variant]);
 choose('style',names(M.STYLES),M.STYLES[s.fit.style].name);
 choose('season',names(M.SEASONS),M.SEASONS[s.fit.season].name);
 choose('time',names(M.TIMES),M.TIMES[s.fit.time].name);
 choose('weather',M.weatherFor(s.place,s.season,s.variant).map(id=>[id,M.WEATHER[id].name]),M.WEATHER[s.fit.weather].name);
 choose('architecture',names(M.ARCHITECTURES),M.ARCHITECTURES[s.fit.architecture].name);
 $('sceneArchitecture').parentElement.hidden=!['city','town','rooftop'].includes(s.place)&&!s.set.some(p=>p.part==='house');
 const parts=names(M.PARTS).filter(([id])=>M.canPlace(s.place,id,s.variant)).sort((a,b)=>a[1].localeCompare(b[1]));
 options('setPart',parts,$('setPart').value||'flag');
 $('setBox').hidden=!s.set.length;
 $('setItems').replaceChildren(...s.set.map((p,i)=>{
  const row=document.createElement('div'),name=document.createElement('span'),at=document.createElement('small'),button=document.createElement('button');
  name.textContent=M.PARTS[p.part].name;
  at.textContent=[spotLabels[p.at],p.tone].filter(Boolean).join(' · ');
  button.type='button';button.setAttribute('aria-label','Remove '+name.textContent+' '+spotLabels[p.at]);button.textContent='×';
  button.onclick=()=>setObjects(s.set.filter((_,j)=>i!==j));
  name.append(at);row.append(name,button);return row;
 }));
 $('setAdd').disabled=s.set.length>=10;
 reportPlacement(omittedProps);
 const has=!!s.picture,on=!!s.painted;
 $('paintBox').hidden=!has;$('paintNote').textContent=painting?'Painting the setting of this story. It takes about a minute.':s.picture;
 $('paintBtn').hidden=!has||(!painter&&!on)||!!painting;$('paintBtn').textContent=on?'Paint it again':'Paint the setting';$('paintOff').hidden=!on;
 document.body.dataset.season=s.season;document.body.dataset.sky=s.time==='night'?'night':s.sky;
 $('sceneBtn').setAttribute('data-tip',['Scene',M.STYLES[s.style].name,on?'Painted setting':M.PLACES[s.place].name,M.SEASONS[s.season].name].join(' · '));
 $('sceneNote').textContent=on?'Editing the scene returns to the 3D setting.':'';
}
function stageOptions(select,source){
  const auto=M.growthStage({nodes:source.nodes});
  select.replaceChildren(new Option('Auto · '+M.STAGES[auto],'auto'),...Object.entries(M.STAGES).map(([value,label])=>new Option(label,value)));
  select.value=source.stage||'auto';
 }
 function setStage(target,value){if(value==='auto')delete target.stage;else target.stage=value;}
 $('treeForm').onchange=()=>{checkpoint();design.form=$('treeForm').value;dirty();updateAll();};
 $('treeStage').onchange=()=>{checkpoint();setStage(design,$('treeStage').value);dirty();updateAll();};
function updateAll(fit=true){$('treeForm').value=design.form||'natural';stageOptions($('treeStage'),design);fitKind();design.morphology=M.morphology(design);updateSceneControls();paintIfNeeded();layout=M.layout(design);score=Mu.score(design,M.leafSteps(layout));stopPlay();if(selected&&!layout.has(selected))selected=null;if(attachment&&(M.occupied(design,attachment.node,attachment.port)||!layout.has(attachment.node)))attachment=null;if(!attachment&&selected){const n=node(),p=Array.from({length:M.outputCount(n)},(_,i)=>i).find(i=>!M.occupied(design,n.id,i));if(p!==undefined)attachment={node:n.id,port:p};}draw(fit);updateEditor();updateWindControls();updateParts();updateVoices();$('treeTitle').value=design.title;$('treeKindName').textContent=M.TREES[design.tree].name+(design.form==='bonsai'?' · Bonsai':'');$('treeKind').querySelector('small').textContent={you:'Tree',story:'Tree · from your story'}[design.treeBy]||'Tree · chosen for you';$('treeKindIcon').replaceChildren(leafIcon(M.TREES[design.tree].leaf));$('treeMeta').textContent=`${M.TREES[design.tree].name} · ${M.STAGES[M.growthStage(design)]} · ${design.nodes.length} blocks · ${design.nodes.filter(n=>n.type==='leaf').length} voice${design.nodes.filter(n=>n.type==='leaf').length===1?'':'s'} · ${M.freePorts(design).length} open path${M.freePorts(design).length===1?'':'s'}`;$('emptyState').hidden=design.nodes.length>0;syncAudio();updateBudRows();
 // abcjs measures its parent while engraving. A closed sheet on a phone
 // has no height, so wait for a visible page and skip engraving in Viewer.
 if(!viewer&&page.dataset.open==='true')renderScore();
 else{scoreVisual=null;indexScore(null);}
 if(!diaryEntries.length)renderAnalysis(true);updateMusicControls();updateFlaps();if(guide.on){if(!design.nodes.length)closeGuide();else{guide.steps=guideSteps();guide.pos=guide.at=guide.to=Math.min(guide.pos,guide.steps.length);guide.playing=false;guideShown='';renderGuide();}}}
const printUI=window.TreePrintUI({
 download,stem:()=>fileStem(),
 edit(patch){
  if(Object.keys(patch).every(k=>design.print[k]===patch[k]))return;
  checkpoint();Object.assign(design.print,patch);dirty();
  if(patch.shape&&patch.shape!=='wind'){setListening(false);closeGuide();}
  showDock();updateParts();
 }
});
function syncPrint(){
 printUI.sync(design,mode==='print'||stageView==='print',stageView==='print');
 if(printUI.state.enabled&&listening)setListening(false);
}
// A compact score index doubles as a keyboard route to branches in 3D.
function listMoments(){
 const outline=$('outline');
 outline.hidden=!design.nodes.length;
 $('outlineCount').textContent=design.nodes.length;
 const list=$('outlineRows');
 list.replaceChildren();
 if(!outline.open||outline.hidden)return;
 const at=n=>score?.notes.get(n.id)?.at??Infinity;
 for(const n of [...design.nodes].sort((a,b)=>at(a)-at(b))){
  const b=document.createElement('button'),bar=document.createElement('span'),title=document.createElement('span');
  bar.textContent=Number.isFinite(at(n))?String(Math.floor(at(n)/8)+1).padStart(2,'0'):'–';
  bar.style.borderColor=M.TYPES[n.type].color;
  title.textContent=n.label||M.TYPES[n.type].label;
  b.title=Number.isFinite(at(n))?'Bar '+bar.textContent+' · '+title.textContent:title.textContent;
  b.setAttribute('aria-label',b.title);
  b.append(bar,title);
  b.onclick=()=>{choose(n.id);$('backPaths').focus({preventScroll:true});};
  list.append(b);
 }
}
$('outline').ontoggle=listMoments;
function panelOpen(side,open){
 document.body.classList.toggle(side+'-closed',!open);
 $(side+'PanelToggle').setAttribute('aria-expanded',String(open));
}
for(const side of ['left','right']){
 const toggle=$(side+'PanelToggle');
 toggle.onclick=()=>{
  panelOpen(side,toggle.getAttribute('aria-expanded')!=='true');
  refit();
 };
}
function showDock(){
 const parts=mode==='print',edit=!parts&&!!node();
 $('paths').hidden=parts||edit;
 $('leftPanelToggle').querySelector('span').textContent=parts?'Parts':'Branches';
 if(!parts&&!edit&&!viewer)listMoments();
 $('buildPanel').hidden=!edit;
 for(const id of ['partList','libraryHeading','libraryIntro'])$(id).hidden=!parts||design.print.shape!=='wind';
 $('libraryIntro').textContent='Select a part to export it. Bent parts print as two halves.';
 document.body.classList.toggle('editing-branch',edit);
}
function setMode(next){
 const changed=next!==mode;
 if(next!=='print')closeGuide();
 mode=next;document.body.dataset.mode=mode;
 for(const b of document.querySelectorAll('button[data-mode]')){
  b.classList.toggle('chosen',b.dataset.mode===mode);
  b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
 }
 $('storyPanel').hidden=mode!=='story';$('printPanel').hidden=mode!=='print';
 if(changed){
  panelOpen('left',true);panelOpen('right',true);
  if(selected||attachment)choose(null);
  $('inspectorBody').scrollTop=0;
  showDock();setView(viewFor[mode]);setScore(stageView!=='print'&&scoreFor[mode]);
 }
}
for(const b of document.querySelectorAll('button[data-mode]'))b.onclick=()=>setMode(b.dataset.mode);
function choose(id,port){
 if(viewer)return;
 const bud=port!==undefined;
 if(bud&&mode==='print')setMode('story');
 if(!id||!layout.has(id)||(!bud&&id===selected)){selected=null;attachment=null;}
 else if(bud){
  selected=null;
  attachment=attachment?.node===id&&attachment.port===port?null:{node:id,port};
 }else{
  selected=id;attachment=null;
  const free=Array.from({length:M.outputCount(node())},(_,i)=>i).find(p=>!M.occupied(design,id,p));
  if(free!==undefined)attachment={node:id,port:free};
 }
 const reveal=(selected||attachment)&&mode!=='print'&&document.body.classList.contains('left-closed');
 if(reveal)panelOpen('left',true);
 draw(!!reveal);updateEditor();updateParts();
 if(reveal&&stageView==='scene')window.LifeTree.refit?.();
 if(mode!=='print'){
  const dock=$('paths').closest('.dock');
  dock.scrollTop=0;
  if((selected||attachment)&&matchMedia('(max-width:900px)').matches)dock.scrollIntoView({block:'start'});
 }
}
$('backPaths').onclick=()=>{
 choose(null);
 if($('outline').open)$('outline').querySelector('summary').focus();
};
$('insertAfter').onclick=()=>{
 if(!node())return;
 attachment={node:selected,port:0,insert:true};selected=null;
 draw(false);updateEditor();updateParts();$('paths').closest('.dock').scrollTop=0;
};
$('tree').addEventListener('click',e=>{if(!e.target.closest('.tree-node,.port'))choose(null);});
document.addEventListener('pointerdown',e=>{
 if((selected||attachment)&&mode==='story'&&!e.target.closest('.dock,.desk-controls,.canvas-wrap,dialog,[popover]'))choose(null);
});
addEventListener('keydown',e=>{
 if(e.key==='Escape'&&(selected||attachment)&&!document.querySelector('dialog[open],[popover]:popover-open'))choose(null);
});
// A block's own shape as a small icon: paths come from the model's centreline, endings are drawn by hand.
const END_ICONS={leaf:['M50 92C50 76 46 68 50 56','M50 60C28 50 26 24 50 7C74 24 72 50 50 60Z'],pause:['M50 92V46M33 41H67','']};
function shapeIcon(type){const color=M.TYPES[type].color,s=document.createElementNS(NS,'svg'),line={fill:'none',stroke:color,'stroke-linecap':'round','stroke-linejoin':'round'};s.setAttribute('class','shape');s.setAttribute('aria-hidden','true');
 if(END_ICONS[type]){s.setAttribute('viewBox','0 0 100 100');svg('path',{d:END_ICONS[type][0],'stroke-width':11,...line},s);if(END_ICONS[type][1])svg('path',{d:END_ICONS[type][1],fill:color},s);return s;}
 const ps=M.paths(M.newNode(type)),all=ps.flat(),xs=all.map(v=>v.x),ys=all.map(v=>v.y),cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2,span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))*1.18;
 s.setAttribute('viewBox',`${cx-span/2} ${-cy-span/2} ${span} ${span}`);for(const q of ps)svg('path',{d:'M'+q.map(v=>v.x.toFixed(1)+' '+(-v.y).toFixed(1)).join('L'),'stroke-width':span*.13,...line},s);return s;}
for(const [title,types]of [['Paths',['growth','success','failure','conflict','sadness','hope']],['Forks',['friendship','branch']],['Endings',['leaf','pause']]]){const h=document.createElement('h3');h.textContent=title;$('palette').appendChild(h);
 for(const type of types){const meta=M.TYPES[type],b=document.createElement('button');b.className='block-button';b.style.setProperty('--block-color',meta.color);b.title=meta.description;b.setAttribute('aria-label','Add '+meta.label);
  const text=document.createElement('span');text.className='label';text.textContent=meta.label;const plus=document.createElement('span');plus.className='plus';plus.innerHTML='<svg class="ic" aria-hidden="true"><use href="#i-plus"/></svg>';b.append(shapeIcon(type),text,plus);b.onclick=()=>add(type);$('palette').appendChild(b);}}
// Where a new block goes: the chosen open +, else straight after the selected block (its old child moves onto the new block), else the first open + in the tree.
function placement(type){if(!design.nodes.length)return {node:null,port:0};if(attachment?.insert)return M.outputCount({type})?attachment:null;if(attachment&&!M.occupied(design,attachment.node,attachment.port))return attachment;const n=node();if(n&&M.outputCount(n)&&M.outputCount({type}))return {node:n.id,port:0,insert:true};return M.freePorts(design)[0]||null;}
function place(type,at,label,note){return M.place(design,type,at,label,note);}
function add(type){if(design.nodes.length>=48){toast('This prototype supports up to 48 blocks.');return;}const at=placement(type);if(!at){toast(attachment?.insert?'Choose a path or fork to insert between branches.':'Select a branch to insert a path, or remove a closed end.');return;}checkpoint();place(type,at);selected=null;attachment=null;dirty();updateAll();toast(M.TYPES[type].label+(at.insert?' inserted after '+design.nodes.find(v=>v.id===at.node)?.label+'.':' added.'));}
function pathD(ps){return ps.map(p=>p.map((v,i)=>(i?'L':'M')+v.x.toFixed(3)+' '+(-v.y).toFixed(3)).join(' ')).join(' ');}
function outline(pts,s,rad,f=1){const left=[],right=[];pts.forEach((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(b.x-a.x,b.y-a.y)||1,nx=(a.y-b.y)/l,ny=(b.x-a.x)/l,w=rad(s[i])*f;left.push((p.x+nx*w).toFixed(2)+' '+(-(p.y+ny*w)).toFixed(2));right.push((p.x-nx*w).toFixed(2)+' '+(-(p.y-ny*w)).toFixed(2));});return f===1?'M'+left.join('L')+'L'+right.reverse().join('L')+'Z':'M'+left.join('L')+'M'+right.join('L');}
function along(pts,s,f){const at=f*s[s.length-1];let i=1;while(i<pts.length-1&&s[i]<at)i++;const a=pts[i-1],b=pts[i],u=M.clamp((at-s[i-1])/((s[i]-s[i-1])||1),0,1),l=Math.hypot(b.x-a.x,b.y-a.y)||1;return {x:a.x+(b.x-a.x)*u,wy:a.y+(b.y-a.y)*u,deg:Math.atan2(b.x-a.x,b.y-a.y)*180/Math.PI,nx:(a.y-b.y)/l,ny:(b.x-a.x)/l,at};}
function leaf(parent,x,y,deg,size,fill,stretch=1){const l=svg('g',{transform:`translate(${x.toFixed(2)},${y.toFixed(2)}) rotate(${deg.toFixed(1)}) scale(${(size*.75).toFixed(2)},${(size*stretch).toFixed(2)})`,class:'foliage'},parent);svg('path',{d:'M'+M.LEAVES[M.TREES[design.tree].leaf].map(([x,y])=>x+' '+(-y)).join('L')+'Z',fill},l);svg('path',{d:'M0 0L0 -.85',class:'vein','vector-effect':'non-scaling-stroke'},l);}
// Screen-only detail (never printed): foliage shows each block's health, a snapped stub marks failure, knots mark conflict, rings mark a pruning cut.
// With a sink, the same adornments are collected as data for the 3D stage instead of being drawn.
function decorate(n,item,tb,g,behind,ord,sink){const sz=n.size,put=(i,f,side,ang,size,fill,stretch)=>{if(ord==='trunk')return;const t=tb[i],p=along(item.paths[i],t.s,f),w=t.radius(p.at)*.85,x=p.x+p.nx*w*side,y=-(p.wy+p.ny*w*side),deg=ang??p.deg-side*50;if(sink)sink.push({kind:'leaf',x,y,deg,size:size*sz*1.8,fill,stretch:stretch||1,arm:i,s:p.at});else {
 const stage=M.growthStage(design),colour=design.tree==='tideglass'?(side>0?'#007a8c':'#dd5274'):design.tree==='ember'?(side>0?'#d47714':'#aa3633'):design.tree==='litmus'?(side>0?'#789916':'#009881'):stage==='dying'?'#946741':design.tree==='alien'?(side>0?'#178c97':'#8b63c9'):sceneNow.season==='autumn'?'#c48439':sceneNow.season==='winter'?'#648582':fill;
 const turns=['spruce','pine','cedar','cypress','juniper','sequoia'].includes(design.tree)?[-22,-11,0,11,22]:[0];
 for(const angle of turns)leaf(g,x,y,deg+angle,size*sz*(stage==='sapling'?1.21:1.96),colour,stretch);
 }};
 if(behind){if(n.type!=='failure')return;const P=item.paths[0],a=P[11],p=P[12],l=Math.hypot(p.x-a.x,p.y-a.y),ux=(p.x-a.x)/l,uy=(p.y-a.y)/l,nx=-uy,ny=ux,w0=tb[0].radius(tb[0].s[12])*.8,w1=w0*.45,L=30*sz,pt=(along_,side)=>(p.x+ux*along_+nx*side).toFixed(2)+' '+(-(p.y+uy*along_+ny*side)).toFixed(2);if(sink){sink.push({kind:'stub',x:p.x,y:-p.y,ux,uy,w:w0,L,arm:0,s:tb[0].s[12]});return;}svg('path',{d:`M${pt(0,w0)}L${pt(L,w1)}L${pt(L+5,w1*.2)}L${pt(L-2,0)}L${pt(L+4,-w1*.5)}L${pt(L,-w1)}L${pt(0,-w0)}Z`,class:'dead-stub'},g);return;}
 const t=tb[0],P=item.paths[0];
 switch(n.type){
 case 'growth':put(0,.35,1,null,9,'#7fa05a');put(0,.7,-1,null,9,'#7fa05a');break;
 case 'success':[.3,.45,.6,.75,.9].forEach((f,k)=>put(0,f,k%2?1:-1,null,15,k%2?'#4f8a43':'#5c9a4b'));break;
 case 'failure':put(0,.3,-1,172,9,'#8a6a45',1.3);put(0,.8,1,null,8,'#8fae5e');put(0,.93,-1,null,7,'#9cc56a');break;
 case 'conflict':for(const f of [.3,.62]){const p=along(P,t.s,f),w=t.radius(p.at),cx=p.x+p.nx*w*.25,cy=-(p.wy+p.ny*w*.25);if(sink)sink.push({kind:'knot',x:cx,y:cy,r:w*.5,arm:0,s:p.at});else svg('ellipse',{cx,cy,rx:w*.5,ry:w*.36,transform:`rotate(${p.deg.toFixed(1)} ${cx.toFixed(2)} ${cy.toFixed(2)})`,class:'knot'},g);}put(0,.45,1,null,8,'#6f8a4a');put(0,.85,-1,null,7,'#6f8a4a');break;
 case 'sadness':[.4,.55,.7,.85].forEach((f,k)=>put(0,f,-1,180+(k%2?12:-10),11,['#b5a25a','#a89452','#8a6a45','#b5a25a'][k],1.6));break; // weeping leaves hang straight down, whatever the limb does
 case 'friendship':tb.forEach((_,i)=>put(i,.7,i?-1:1,null,10,'#5f9150'));break;
 case 'branch':put(1,.8,1,null,10,'#6a9a52');break;
 case 'hope':put(0,.72,1,null,8,'#9cc56a');put(0,.86,-1,null,9,'#a9d27a');break;
 case 'pause':{if(sink)break;const e=P[P.length-1],w=t.radius(t.L);svg('circle',{cx:e.x,cy:-e.y,r:w,class:'cut-face'},g);for(const k of [.66,.33])svg('circle',{cx:e.x,cy:-e.y,r:w*k,class:'cut-ring'},g);break;}
 case 'leaf':{const e=along(P,t.s,1);for(const [da,size] of [[-75,10],[-35,13],[35,13],[75,10]])if(sink)sink.push({kind:'leaf',x:e.x,y:-e.wy,deg:e.deg+da,size:size*sz*1.8,fill:'#5d9450',stretch:1,arm:0,s:t.L});else leaf(g,e.x,-e.wy,e.deg+da,size*sz*1.8,'#5d9450');break;}}
 const bloomAt=(f,k)=>{const i=k%tb.length,tt=tb[i],p=along(item.paths[i],tt.s,f),w=tt.radius(p.at),side=k%2?1:-1;return {x:p.x+p.nx*w*side*1.05,y:-(p.wy+p.ny*w*side*1.05),deg:p.deg-side*50,arm:i,s:p.at};};
 if(n.bloom==='leaves'&&ord!=='trunk')[.25,.5,.75,.9].forEach((f,k)=>put(k%tb.length,f,k%2?1:-1,null,12,k%2?'#6aa35a':'#4f8a43'));
 if(n.bloom==='flowers')[.45,.7,.92].forEach((f,k)=>{const b=bloomAt(f,k),r=4.5*sz,fill=k%2?'#f5c6d3':'#fbeff2';if(sink){sink.push({kind:'flower',x:b.x,y:b.y,r,fill,arm:b.arm,s:b.s});return;}const fl=svg('g',{transform:`translate(${b.x.toFixed(2)},${b.y.toFixed(2)})`,class:'flower'},g);for(let a=0;a<5;a++)svg('circle',{cx:(Math.cos(a*1.2566)*r).toFixed(2),cy:(Math.sin(a*1.2566)*r).toFixed(2),r:r*.75,fill},fl);svg('circle',{cx:0,cy:0,r:r*.55,fill:'#e8b84a'},fl);});
 if(n.bloom==='fruit')[.55,.8,.95].forEach((f,k)=>{const b=bloomAt(f,k),r=5.5*sz*(n.intensity===3?1.25:1),fill=k%2?'#d9822b':'#c0442e';if(sink){sink.push({kind:'fruit',x:b.x,y:b.y,r,fill,arm:b.arm,s:b.s});return;}svg('path',{d:`M${b.x.toFixed(2)} ${b.y.toFixed(2)}v${(r*1.1).toFixed(2)}`,class:'fruit-stem'},g);svg('circle',{cx:b.x.toFixed(2),cy:(b.y+r*2).toFixed(2),r,class:'fruit',fill},g);});
 if(ord==='twig'&&!['pause','sadness','leaf'].includes(n.type)){put(0,.55,1,null,11,'#6a9a52');put(0,.97,-1,null,12,'#5d9450');put(0,.97,1,null,10,'#7fa85e');}}
const BARK={trunk:'#4b3c30',branch:'#64503d',twig:'#7b6a4b'};
function mix(a,b,t){const c=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));return '#'+c(a).map((v,i)=>Math.round(v+(c(b)[i]-v)*t).toString(16).padStart(2,'0')).join('');}
function rank(n,g){let p=design.nodes.find(v=>v.id===n.parent);while(p&&M.outputCount(p)<2)p=design.nodes.find(v=>v.id===p.parent);if(!p)return 'trunk';return (M.outputCount(n)?g.arms.reduce((t,a)=>t+a.tips,0):1)<=1?'twig':'branch';}
// How one block looks: its girth, its rank in the tree (trunk, branch or twig), bark colour, tube radii and, on request, its adornments.
function look(item,withDeco=true){const n=item.node,gi=M.girth(design,n,design.print,layout),ord=rank(n,gi),tb=M.tubes(n,design.print,gi),deco=[];if(withDeco){decorate(n,item,tb,null,true,ord,deco);decorate(n,item,tb,null,false,ord,deco);}return {gi,ord,tb,deco,bark:mix(BARK[ord],M.TYPES[n.type].bark,n.type==='failure'||n.type==='sadness'?.45:.18)};}
/* Space the floating panels take from each edge of the stage. Both views centre the tree in what is left. */
function insets(){const s=document.querySelector('.canvas-wrap').getBoundingClientRect(),o={l:0,r:0,t:0,b:0};
 for(const e of document.querySelectorAll('[data-inset]')){if(e.dataset.open==='false'||viewer&&e.classList.contains('views'))continue;const r=e.getBoundingClientRect();if(!r.width||r.bottom<=s.top||r.top>=s.bottom||r.right<=s.left||r.left>=s.right)continue;const k=e.dataset.inset;o[k]=Math.max(o[k],k==='l'?r.right-s.left:k==='r'?s.right-r.left:k==='t'?r.bottom-s.top:s.bottom-r.top);}
 return {...o,w:s.width,h:s.height};}
// Project the same growth field as the living tree. Keep the physical
// layout in millimetres for export, the Build drawing, and all tuning.
function planLayout(){
 if(mode==='print')return layout;
 let top=.3;
 for(const item of layout.values())for(const path of item.paths)for(const v of path)top=Math.max(top,v.y*.01);
 const form=M.growthForm(design,sceneNow.place,top,M.growthStage(design));
 const project=p=>{const [x,y]=form.point(p.x*.01,p.y*.01);return {x:x*100,y:y*100};};
 const result=new Map();
 for(const [id,item] of layout){
  const outputs=item.outputs.map(o=>{
   const point=project(o.point),tip=project({x:o.point.x-Math.sin(o.angle),y:o.point.y+Math.cos(o.angle)});
   return {...o,point,angle:Math.atan2(point.x-tip.x,tip.y-point.y)};
  });
  result.set(id,{...item,paths:item.paths.map(path=>path.map(project)),outputs});
 }
 return result;
}
function planGround(scene,minX,maxX,rr){
 const g=svg('g',{'pointer-events':'none','aria-hidden':'true'},scene);
 const print=mode==='print',place=sceneNow.place,cliff=place==='cliff',water=['lake','waterfall','river','shore'].includes(place);
 const base=print?'#5b7774':water?'#40868c':sceneNow.season==='autumn'?'#ab7245':sceneNow.season==='winter'?'#6b8697':'#628567';
 const x=minX-28,w=maxX-minX+56;
 if(print){
  const k=M.scaleOf(design),H=M.printSize(design,layout).height/k;
  const guide=svg('g',{stroke:base,'stroke-width':1,fill:'none'},g);
  svg('path',{d:`M${x} 0h${w}M${x} 0V${-H}h${w}`,'stroke-dasharray':'4 5'},guide);
  for(let y=0;y<=H;y+=50/k)svg('path',{d:`M${x-4} ${-y}h8`},guide);
  svg('text',{x:x+7,y:-H-9,fill:base,'font-size':12},g).textContent=Math.round(H*k)+' mm  ·  '+Math.round(k*100)+'%';
  return;
 }
 if(design.form==='bonsai'){
  svg('path',{d:'M-67 17H67L52 44H-52Z',fill:'#41635f',stroke:'#2f504b','stroke-width':2},g);
  svg('ellipse',{cx:0,cy:17,rx:69,ry:8,fill:'#847052',stroke:'#547977','stroke-width':4},g);
  svg('path',{d:`M${-rr} 0Q${-rr} 12 ${-rr*1.5} 17H${rr*1.5}Q${rr} 12 ${rr} 0Z`,fill:BARK.trunk},g);
  svg('path',{d:'M-48 45h16M32 45h16',stroke:'#314f49','stroke-width':6},g);
  return;
 }
 if(place==='rooftop'){
  for(let j=-7;j<=7;j++){
   const height=25+18*Math.sin(j*39);
   svg('rect',{x:j*29-12,y:19-height,width:24,height,fill:'#637791',opacity:.16},g);
  }
  svg('path',{d:'M-200 50V19H200V50M-200 25H200',stroke:'#637791',fill:'none','stroke-width':2},g);
 }else if(place==='orbit'){
  const planet=svg('g',{transform:'translate(-125 -58) rotate(-24)',opacity:.62},g);
  svg('circle',{r:24,fill:'#c49abb'},planet);
  svg('ellipse',{rx:44,ry:6,stroke:'#9277a9','stroke-width':3,fill:'none'},planet);
 }
 if(place==='cave'||place==='aurora')for(const sign of [-1,1])for(let i=0;i<7;i++){
  const h=17+18*Math.sin(i*14)**2;
  svg('path',{d:`M${(62+i*18)*sign} 20l${-sign*4} ${-h} 18 -10 5 ${h+10}Z`,fill:i%2?'#5aa9aa':'#8180b9',opacity:.26},g);
 }
 const d=cliff?'M-200 -21L-94 -13L-37 17L31 19L45 66L68 112':
  water?'M-214 21Q-73 12 -22 20T81 21T215 22':'M-220 31Q-150 6 -37 18T119 18T222 22';
 if(place!=='rooftop')for(let i=0;i<5;i++)svg('path',{d,transform:`translate(${6*i} ${i*6})`,stroke:base,opacity:.65-i*.12,fill:'none','stroke-width':1.4},g);
 if(place==='forest')for(let j=-5;j<=5;j++){
  if(!j)continue;
  const h=30+Math.sin(j*27)*19;
  svg('path',{d:`M${j*39} 18l-13 0 13 ${-h} 13 ${h}Z`,fill:base,opacity:.16},g);
 }
 const stilt=design.tree==='mangrove';
 for(const side of [-1,1])for(let i=1;i<=3;i++){
  const end=side*(rr*(1.15+i*.86)+(stilt?14:0));
  svg('path',{d:`M0 ${stilt?-9:5}Q${end*.87} ${stilt?-12+i*6:17} ${end} ${17+4*i}`,class:'root',stroke:BARK.trunk,'stroke-width':Math.max(2,rr*(.67-.1*i))},g);
 }
 if(!stilt)svg('path',{d:`M${-rr*1.7} 20Q${-rr} 10 ${-rr} 0L${rr} 0Q${rr} 10 ${rr*1.7} 20Z`,fill:BARK.trunk},g);
}
function draw(fit=true){
 // A renderer failure can request Plan before a shared design has arrived.
 if(!layout.size&&design.nodes.length)return;
 const scene=$('scene');scene.replaceChildren();const R=design.print.bore/2+design.print.wall;const projection=planLayout(),entries=[...projection.values()];let minX=-70,maxX=70,minY=-55,maxY=100;for(const item of entries)for(const p of item.paths)for(const v of p){minX=Math.min(minX,v.x-R-25);maxX=Math.max(maxX,v.x+R+25);minY=Math.min(minY,v.y-R-35);maxY=Math.max(maxY,v.y+R+35);}if(mode==='print'){minX-=18;maxY+=20;}if(fit){const I=insets(),m=16,fw=Math.max(120,I.w-I.l-I.r-2*m),fh=Math.max(160,I.h-I.t-I.b-2*m),k=Math.min(fw/(maxX-minX),fh/(maxY-minY),2.4);view={w:I.w/k,h:I.h/k,x:(minX+maxX)/2-(I.l+m+fw/2)/k,y:-(minY+maxY)/2-(I.t+m+fh/2)/k};}$('tree').setAttribute('viewBox',`${view.x} ${view.y} ${view.w} ${view.h}`);for(const [k,v]of Object.entries({x:view.x,y:view.y,width:view.w,height:view.h}))$('background').setAttribute(k,v);const root=design.nodes.find(n=>!n.parent);if(root)planGround(scene,minX,maxX,M.girth(design,root,design.print,layout).in);
for(const item of entries){const n=item.node,meta=M.TYPES[n.type],g=svg('g',{class:'tree-node'+(n.id===selected?' selected':''),tabindex:0,role:'button','aria-label':`Select ${n.label}, ${n.id}`},scene),{ord,bark,tb}=look(item,false),d=tb.map((t,i)=>outline(item.paths[i],t.s,t.radius)).join(' ');g.classList.add(ord);decorate(n,item,tb,g,true,ord);svg('path',{d,class:'highlight',stroke:meta.color,'stroke-width':12},g);svg('path',{d,class:'tube',fill:bark,stroke:bark},g);tb.forEach((t,i)=>{const P=item.paths[i];for(const [v,w]of [[P[0],t.radius(0)],[P[P.length-1],t.radius(t.L)]])svg('circle',{cx:v.x,cy:-v.y,r:w,fill:bark},g);for(const f of {trunk:[.6,.25,-.1,-.45],branch:[.4,-.3],twig:[]}[ord])svg('path',{d:outline(P,t.s,t.radius,f).split('M')[f>0?1:2].replace(/^/,'M'),class:'grain'},g);});decorate(n,item,tb,g,false,ord);const p=item.paths[0],mid=p[Math.floor(p.length/2)],cx=mid.x,cy=-mid.y;svg('circle',{cx,cy,r:7,class:'node-id-dot',fill:meta.color},g);const num=svg('text',{x:cx,y:cy+2,'text-anchor':'middle',class:'node-number'},g);num.textContent=design.nodes.indexOf(n)+1;const label=svg('text',{x:cx+tb[0].radius(tb[0].L/2)+5,y:cy-8,class:'node-label'},g);label.textContent=n.id===selected&&n.label!==meta.label?(meta.label+' · '+n.label).slice(0,40):meta.label;if(n.type==='leaf'){const e=p[p.length-1],a=item.outputs[0].angle*180/Math.PI,transform=`translate(${e.x},${-e.y}) rotate(${-a})`;
 const leaf=svg('g',{transform,class:'voice-leaf','data-id':n.id},g);
 const twig=svg('g',{transform,class:'voice-branch'},g);
 svg('path',{fill:bark,d:'M-4 2Q-2 -7 -3 -13L-10 -20Q-6 -18 -2 -15L1 -27Q0 -20 1 -16L9 -22L1 -13Q1 -6 4 2Z'},twig);
 svg('path',{d:'M0 8Q-18 -7 0 -25Q18 -7 0 8Z',fill:'#dce5cb',stroke:meta.color,'stroke-width':1.5},leaf);svg('rect',{x:-4,y:-14,width:8,height:5,rx:1,fill:meta.color},leaf);}g.addEventListener('click',()=>choose(n.id));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(n.id);}});layout.get(n.id).group=g;}
for(const f of M.freePorts(design)){const item=projection.get(f.node),out=item.outputs[f.port],g=svg('g',{class:'port'+(attachment?.node===f.node&&attachment.port===f.port?' active':''),role:'button',tabindex:0,'aria-label':`Attach to ${item.node.label}, outlet ${f.port+1}`},scene);const x=out.point.x,y=out.point.y,dx=-Math.sin(out.angle),dy=Math.cos(out.angle);svg('circle',{cx:x+dx*14,cy:-(y+dy*14),r:20,class:'port-hit'},g);svg('path',{d:'M0 3C-7 0 -8 -10 0 -19C8 -10 7 0 0 3Z',class:'bud',transform:`translate(${x.toFixed(2)},${(-y).toFixed(2)}) rotate(${(-out.angle*180/Math.PI).toFixed(1)})`},g);svg('circle',{cx:x+dx*29,cy:-(y+dy*29),r:8,class:'badge'},g);const t=svg('text',{x:x+dx*29,y:-(y+dy*29)},g);t.textContent='+';g.onclick=e=>{e.stopPropagation();choose(f.node,f.port);};g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(f.node,f.port);}};}
{const from=attachment&&layout.get(attachment.node)?.node,n=node();$('attachmentHint').textContent=!design.nodes.length?'':attachment?.insert?`Inserting after ${from.label}`:from?`Growing from ${from.label}${M.outputCount(from)>1?', bud '+(attachment.port+1):''}`:n&&M.outputCount(n)?`Inserting after ${n.label}`:'';}}
// ---- What kind each block is: shown on the tree, listed in order, and yours to change ----
let showKinds=false;try{showKinds=localStorage.getItem('life-tree-kinds')==='on';}catch{}
function syncKinds(){document.body.classList.toggle('kinds-on',showKinds);$('kindsToggle').setAttribute('aria-pressed',showKinds);$('kindsToggle').classList.toggle('chosen',showKinds);}
$('kindsToggle').onclick=()=>{showKinds=!showKinds;try{localStorage.setItem('life-tree-kinds',showKinds?'on':'off');}catch{}syncKinds();};syncKinds();
for(const [k,v]of Object.entries(M.TYPES)){const o=document.createElement('option');o.value=k;o.textContent=v.label;$('blockKind').appendChild(o);}
function setKind(id,type){const n=design.nodes.find(v=>v.id===id);if(!n||n.type===type)return;if(!M.canRetype(design,id,type)){toast(`${M.TYPES[type].label} has no room for what already grows from this block.`);updateEditor();return;}checkpoint();M.retype(design,id,type);dirty();updateAll(false);toast(`Now ${M.TYPES[type].label}: its shape, its leaves and its phrase of the music have changed with it.`);}
$('blockKind').onchange=()=>setKind(selected,$('blockKind').value);
// Every block in the order the music plays it, with its kind.
function renderMoments(){const box=$('momentList');box.replaceChildren();const when=n=>score?.notes.get(n.id)?.at??1e9,order=[...design.nodes].sort((a,b)=>when(a)-when(b));
 for(const n of order){const info=score?.notes.get(n.id),row=document.createElement('div'),sel=document.createElement('select'),text=document.createElement('p'),meta=document.createElement('small');row.className='story-entry'+(n.id===selected?' chosen':'');row.style.setProperty('--block-color',M.TYPES[n.type].color);
  sel.setAttribute('aria-label','Kind of moment: '+n.label);for(const [k,v]of Object.entries(M.TYPES)){const o=document.createElement('option');o.value=k;o.textContent=v.label;o.disabled=!M.canRetype(design,n.id,k);sel.appendChild(o);}sel.value=n.type;sel.onclick=e=>e.stopPropagation();sel.onchange=()=>setKind(n.id,sel.value);
  text.textContent=n.label!==M.TYPES[n.type].label?n.label:n.note||'';meta.textContent=info?`Bars ${info.at/8+1} to ${info.at/8+info.bars} · ${Mu.MANNER[n.type]?.says||''}`:'';row.append(sel,text,meta);row.onclick=()=>choose(n.id);box.appendChild(row);}}
function updateEditor(){showDock();const n=node();$('nodeEditor').hidden=!n;if(!n)return;
 renderMoments();$('insertAfter').hidden=!M.outputCount(n)||!M.occupied(design,n.id,0);const m=M.TYPES[n.type];$('blockKind').value=n.type;for(const o of $('blockKind').options)o.disabled=!M.canRetype(design,n.id,o.value);$('blockKindNote').textContent=[m.description,M.crownTraits(n).meaning,n.motivation].filter(Boolean).join(' ')+' In the music, '+(Mu.MANNER[n.type]?.says||'').toLowerCase()+'.';$('selectedIcon').replaceChildren(shapeIcon(n.type));$('selectedType').textContent=m.label;$('selectedId').textContent='Moment '+(design.nodes.indexOf(n)+1)+' of '+design.nodes.length;$('blockLabel').value=n.label;$('blockNote').value=n.note;$('blockSize').value=Math.round(n.size*100);$('sizeOut').textContent=Math.round(n.size*100)+'%';$('mirror').checked=n.mirror;$('blockIntensity').value=n.intensity;$('blockBloom').value=n.bloom;{const up=n.parent&&design.nodes.find(v=>v.id===n.parent);$('connectionText').textContent=up?`Grows from ${up.label}${M.outputCount(up)>1?', bud '+(n.port+1):''}.`:'Stands on the root base.';}$('portButtons').replaceChildren();const total=M.outputCount(n);if(!total){const p=document.createElement('p');p.textContent=n.type==='pause'?'This is a closed end. Remove it to continue the path.':'This voice finishes the path.';$('portButtons').appendChild(p);}for(let i=0;i<total;i++){const used=M.occupied(design,n.id,i),b=document.createElement('button');b.textContent=used?`Bud ${i+1} taken`:total>1?`Grow from bud ${i+1}`:'Grow from its bud';b.disabled=used;b.onclick=()=>choose(n.id,i);$('portButtons').appendChild(b);}const bounds=M.componentBounds(n,design.print,M.girth(design,n,design.print,layout));$('selectedDimensions').textContent=`Part envelope: ${bounds.width.toFixed(0)} × ${bounds.depth.toFixed(0)} × ${bounds.height.toFixed(0)} mm. Socket size stays constant.`;updateBlockMusic();fillRanges();}
let typingCheckpoint=null;for(const [field,key]of [['blockLabel','label'],['blockNote','note']]){$(field).addEventListener('focus',()=>typingCheckpoint=null);$(field).addEventListener('input',()=>{const n=node();if(!n)return;if(typingCheckpoint!==field){checkpoint();typingCheckpoint=field;}n[key]=$(field).value;dirty();if(key==='label'){draw(false);updateParts();updateVoices();}});}
$('blockSize').addEventListener('pointerdown',()=>{if(node())checkpoint();});$('blockSize').addEventListener('keydown',()=>{if(node())checkpoint();});$('blockSize').oninput=()=>{if(!node())return;node().size=Number($('blockSize').value)/100;dirty();updateAll();};$('mirror').onchange=()=>{if(!node())return;checkpoint();node().mirror=$('mirror').checked;dirty();updateAll();};
$('blockShape').onclick=()=>{const n=node();if(!n)return;checkpoint();n.variant=((n.variant||0)+1)%3;dirty();updateAll(false);};
for(const [id,key]of [['blockIntensity','intensity'],['blockBloom','bloom']])$(id).onchange=()=>{const n=node();if(!n)return;checkpoint();n[key]=key==='intensity'?Number($(id).value):$(id).value;dirty();updateAll(false);};
$('remove').onclick=()=>{if(!node())return;checkpoint();const n=node(),parent=n.parent,ids=M.descendants(design,n.id);design.nodes=design.nodes.filter(v=>!ids.has(v.id));selected=null;attachment=null;dirty();updateAll();toast(`Removed ${ids.size} block${ids.size===1?'':'s'}. Undo restores them.`);};
$('undo').onclick=()=>{if(!history.length)return;design=JSON.parse(history.pop());$('undo').disabled=!history.length;selected=null;attachment=null;updateAll();dirty();};
$('treeTitle').addEventListener('focus',()=>typingCheckpoint=null);$('treeTitle').oninput=()=>{if(typingCheckpoint!=='title'){checkpoint();typingCheckpoint='title';}design.title=$('treeTitle').value;dirty();};
// A new tree starts as a twig with one bud, so there is always something to grow from.
// ---- The kind of tree: chosen when planting, changed from the dock, or suggested by the story reader ----
function leafIcon(name){const s=document.createElementNS(NS,'svg'),p=document.createElementNS(NS,'path');s.setAttribute('viewBox','-.8 -1.06 1.6 1.12');s.setAttribute('class','leaf-ic');s.setAttribute('aria-hidden','true');p.setAttribute('d','M'+M.LEAVES[name].map(([x,y])=>`${x.toFixed(3)} ${(-y).toFixed(3)}`).join('L')+'Z');s.appendChild(p);return s;}
let treeAsk=null;const aTree=id=>(/^[aeiou]/i.test(M.TREES[id].name)?'an ':'a ')+M.TREES[id].name.toLowerCase();
function askTree(title,hint,current,done){treeAsk=done;$('treeDialogTitle').textContent=title;$('treeDialogHint').textContent=hint;$('treeChoices').replaceChildren(...[['auto',{name:'Choose for me',meaning:'Follows the story as it grows.',leaf:M.TREES[design.tree].leaf}],...Object.entries(M.TREES)].map(([id,tr])=>{const b=document.createElement('button'),text=document.createElement('span'),name=document.createElement('strong'),why=document.createElement('small');b.className='tree-card';b.type='button';b.dataset.tree=id;b.setAttribute('aria-pressed',id===current);name.textContent=tr.name;why.textContent=tr.meaning;text.append(name,why);b.append(leafIcon(tr.leaf),text);b.onclick=()=>{const f=treeAsk;treeAsk=null;$('treeDialog').close();f?.(id);};return b;}));$('treeDialog').showModal();}
$('treeCancel').onclick=()=>$('treeDialog').close();
$('treeKind').onclick=()=>askTree('Choose your tree','Changing the species keeps the story and score.',design.treeBy?design.tree:'auto',id=>{const was=design.tree;if(id==='auto'?!design.treeBy:id===was&&design.treeBy==='you')return;checkpoint();delete design.beforeHabitat;if(id==='auto'){design.treeBy='';fitKind(true);}else{design.tree=id;design.treeBy='you';}if(design.tree!==was)M.arrange(design,design.nodes.map(n=>n.id));dirty();updateAll(false);toast(id==='auto'?`Chosen for you: ${aTree(design.tree)}. It follows what the tree holds.`:`Now growing as ${aTree(id)}.`);});
let startingTree=false;
function clearReading(){
 diaryEntries=[];storyPlan=null;
 $('breakdown').hidden=$('growStory').hidden=$('storyNewTreeRow').hidden=true;
 $('storyEntries').replaceChildren();
}
function seedTree(){
 design=M.empty();
 const key='dodona-last-starter';
 let previous;
 try{previous=localStorage.getItem(key);}catch{}
 design.tree=D.starterTree(previous);
 try{localStorage.setItem(key,design.tree);}catch{}
 const seed=M.newNode('growth');seed.size=.65;seed.label='Beginning';design.nodes.push(seed);
}
$('fitView').onclick=()=>refit();
function homeRoute(){return resident?'/home?people':'/home';}
function setSaving(active){
 saving=active;
 for(const id of ['editMode','viewMode','saveExit','pauseExit','discardExit','pauseDiscard'])$(id).disabled=active;
}
$('discardExit').onclick=$('pauseDiscard').onclick=()=>{
 if(saving||!saveDirty)return;
 $('discardHint').textContent=resident||savedId!==null
  ?'Your changes will be lost. The saved tree and story will stay as they were.'
  :sourceExample?'Your changes to this template will be lost. No copy will be saved.'
  :'This new tree and its story will be lost.';
 $('discardDialog').showModal();
};
// The confirmation owns Escape even when Walk is paused underneath it.
$('discardDialog').onkeydown=e=>{
 e.stopPropagation();
 if(e.key==='Escape'){e.preventDefault();$('discardDialog').close();}
};
$('cancelDiscard').onclick=()=>$('discardDialog').close();
$('confirmDiscard').onclick=()=>{
 if(saving||!$('discardDialog').open)return;
 saveDirty=false;
 location.replace(homeRoute());
};
function reportSaveIssue(message){
 if($('pauseMenu').open)$('pauseHint').textContent=message;
 else toast(message);
}
async function saveTree(){
 if(saving)return;
 syncExit();
 if(!saveDirty){location.assign(homeRoute());return;}
 setSaving(true);
 const payload={design:structuredClone(design),story:$('storyText').value};
 try{
  if(resident){
   const r=await fetch('/api/trees/'+encodeURIComponent(sharedId),{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
   if(!r.ok)throw Error((await r.json()).error||'Could not save this person’s tree.');
   if(JSON.stringify(design)!==JSON.stringify(payload.design)||payload.story!==$('storyText').value){
    reportSaveIssue('You made more changes while saving. Save again before leaving.');return;
   }
  }else{
   const id=savedId||library.fresh();
   const item=library.save({id,...payload,example:sourceExample});
   savedId=id;window.history.replaceState(null,'',(viewer?'/viewer':'/editor')+'?id='+id);
   // Plan, Walk and incomplete renders are photographed by Home instead.
   // A full preview cache must never prevent saving or leaving the editor.
   try{
    const image=await window.LifeTree.thumbnail?.();
    if(image)await library.preview(item,image);
   }catch{}
   if(JSON.stringify(design)!==JSON.stringify(payload.design)||payload.story!==$('storyText').value){
    reportSaveIssue('You made more changes while saving. Save again before leaving.');return;
   }
  }
  markSaved();
  location.assign(homeRoute());
 }catch(e){reportSaveIssue(resident?e.message:'Couldn’t save in this browser. Check storage or download a design file.');}
 finally{setSaving(false);}
}
$('pauseExit').onclick=$('saveExit').onclick=saveTree;
function download(bytes,name,type){const blob=new Blob([bytes],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
$('downloadDesign').onclick=()=>download(JSON.stringify(design,null,2),'life-tree-design.json','application/json');$('load').onclick=()=>$('designFile').click();$('designFile').onchange=async()=>{const f=$('designFile').files[0];if(!f)return;try{if(f.size>300000)throw Error('This design file is too large.');const imported=M.validate(JSON.parse(await f.text()));checkpoint();design=imported;selected=null;attachment=null;sourceExample=null;
 if(!resident){savedId=null;sourceExample=null;window.history.replaceState(null,'','/editor');}
 startingTree=false;$('storyText').value='';clearReading();storyNote();dirty();updateAll();toast('Editable tree opened.');}catch(e){toast(e.message);}$('designFile').value='';};
function updateWindControls(){
 const {speed,gust}=design.wind;
 const preset=!speed?'still':speed===5&&gust===45?'breeze':speed===9&&gust===85?'gusts':'';
 for(const b of document.querySelectorAll('[data-preset]')){
  b.classList.toggle('chosen',b.dataset.preset===preset);
  b.setAttribute('aria-pressed',String(b.dataset.preset===preset));
 }
 for(const k of ['speed','gust','direction']){$(k).value=design.wind[k];$(k+'Out').textContent=k==='speed'?design.wind[k].toFixed(1)+' m/s':design.wind[k]+(k==='gust'?'%':'°');}$('octave').value=design.octave;$('valve').value=design.valve;fillRanges();}
for(const k of ['speed','gust','direction'])$(k).oninput=()=>{design.wind[k]=Number($(k).value);updateWindControls();dirty();};$('valve').onchange=()=>{design.valve=$('valve').value;dirty();};$('octave').onchange=()=>{design.octave=Number($('octave').value);dirty();updateVoices();updateBudRows();};
for(const b of document.querySelectorAll('[data-preset]'))b.onclick=()=>{const p=b.dataset.preset;design.wind.speed=p==='still'?0:p==='breeze'?5:9;design.wind.gust=p==='still'?0:p==='breeze'?45:85;dirty();updateWindControls();};
function updateVoices(){$('voiceList').replaceChildren();$('leafVoices').replaceChildren();const leafItems=[...layout.values()].filter(i=>i.node.type==='leaf');$('leafChord').textContent=leafItems.length?'Printed chord: '+Mu.chordOf(leafItems.map(i=>69+12*Math.log2(M.resonance(i,design)/440))):'No printed voices yet';$('airTemp').value=design.temp;for(const item of layout.values()){if(item.node.type!=='leaf')continue;const f=M.resonance(item,design)*2**design.octave,n=M.note(f),exact=item.tuned?.exact,b=document.createElement('button');b.className='voice-chip';b.dataset.voice=item.node.id;b.textContent=n.name;b.title=item.node.label+': '+f.toFixed(1)+' Hz';b.onclick=()=>{choose(item.node.id);setMode('build');};$('voiceList').appendChild(b);const row=document.createElement('div');row.className='leaf-row';const title=document.createElement('strong');title.textContent=item.node.label;const value=document.createElement('span');value.textContent=n.name+(n.cents?` ${n.cents>0?'+':''}${n.cents}¢`:'')+' · '+f.toFixed(1)+' Hz'+(exact?' · tuned':' · approximate, path too long');row.append(title,value);$('leafVoices').appendChild(row);}if(!$('leafVoices').children.length){const p=document.createElement('p');p.className='hint';p.textContent='No voices yet. Attach a Voice leaf to an open +.';$('leafVoices').appendChild(p);}}
function potentialOverlaps(){const vals=[...layout.values()],rad=new Map(vals.map(v=>[v.node.id,M.girth(design,v.node,design.print,layout).in]));let count=0;for(let i=0;i<vals.length;i++)for(let j=i+1;j<vals.length;j++){const a=vals[i],b=vals[j];if(a.node.parent===b.node.id||b.node.parent===a.node.id)continue;const aa=a.paths.flat(),bb=b.paths.flat();let near=false;for(let ai=0;ai<aa.length&&!near;ai+=2)for(let bi=0;bi<bb.length;bi+=2)if(Math.hypot(aa[ai].x-bb[bi].x,aa[ai].y-bb[bi].y)<rad.get(a.node.id)+rad.get(b.node.id)){near=true;break;}if(near)count++;}return count;}
function updateParts(){$('partList').replaceChildren();let oversized=0;const K=M.scaleOf(design),size=M.printSize(design,layout);for(const n of design.nodes){const full=M.printBounds(n,design.print,M.girth(design,n,design.print,layout)),b={width:full.width*K,depth:full.depth*K,height:full.height*K},fits=M.bedFit(b,design.print),split=M.printPlan(n,M.girth(design,n,design.print,layout),design.print)==='split';if(!fits)oversized++;const row=document.createElement('button');row.className='part-row'+(n.id===selected?' selected':'');row.style.setProperty('--block-color',M.TYPES[n.type].color);const icon=shapeIcon(n.type),text=document.createElement('span');text.textContent=String(design.nodes.indexOf(n)+1).padStart(2,'0')+' · '+n.label;const sm=document.createElement('small');sm.textContent=`${b.width.toFixed(0)} × ${b.depth.toFixed(0)} × ${b.height.toFixed(0)} mm${split?' · 2 halves':' · upright'}${fits?(M.bedDiagonal(b,design.print)?' · lay it corner to corner':''):' · exceeds bed'}`;text.appendChild(sm);row.append(icon,text);row.onclick=()=>choose(n.id);$('partList').appendChild(row);}for(const k of ['bore','wall','clearance','bedX','bedY','bedZ'])$(k).value=design.print[k];$('printer').value=TreeFabrication.printerName(design.print);$('printScale').value=K;const overlaps=potentialOverlaps();
 $('printSizeInfo').textContent=design.nodes.length?`${M.SCALES.find(s=>s.k===K).hint} This tree stands about ${size.height>=995?(size.height/1000).toFixed(1)+' m':Math.round(size.height/10)+' cm'} tall and takes roughly ${size.grams>=950?(size.grams/1000).toFixed(1)+' kg':Math.round(size.grams/10)*10+' g'} of filament${size.leafGrams>=1?', plus about '+Math.max(5,Math.round(size.leafGrams/5)*5)+' g for the leaves':''}.${K<1?' Too small to sound in the wind. Bore and wall below are full-size values.':''}`:M.SCALES.find(s=>s.k===K).hint;$('printChecks').replaceChildren();for(const [txt,warn]of [[`${design.nodes.length} blocks + 1 root base in the kit.`,false],[oversized?`${oversized} parts exceed this bed envelope. Resize them in Build before printing.`:'Individual block envelopes fit this build volume.',!!oversized],[overlaps?`${overlaps} possible planar overlaps. Inspect the tree before assembly.`:'No sampled non-adjacent path overlaps detected.',!!overlaps],['Print orientation, fit and sound require testing.',false]]){const line=document.createElement('div');line.textContent=(warn?'△ ':'· ')+txt;if(warn)line.className='warn';$('printChecks').appendChild(line);}{const fabrication=TreeFabrication.plan(design);$('plateSummary').textContent=`${fabrication.pieceCount} physical pieces on ${fabrication.plates.length} estimated plates · 5 mm bed edge clearance.`+(fabrication.issues.length?' '+fabrication.issues[0]:'');const plan=M.foliagePlan(design,layout),clips=[...plan.clips.values()].reduce((s,c)=>s+c.qty,0),sprays=[...plan.sprays.values()].reduce((s,c)=>s+c.qty,0),on=design.print.foliage!==false;$('foliage').checked=on;
  $('foliageInfo').textContent=!on?'Off: the kit has plain clips and no leaves.':clips?`${clips} leaf clip${clips===1?'':'s'} and ${sprays} sprays in ${plan.sprays.size} shape${plan.sprays.size===1?'':'s'}, with ${M.TREES[design.tree].name.toLowerCase()} leaves. They print flat and push into slots at the joints.${[...plan.sprays.values()].some(({kind})=>{const b=M.spray(kind).bounds;return Math.min(b.width,b.depth)*K>Math.min(design.print.bedX,design.print.bedY)||Math.max(b.width,b.depth)*K>Math.max(design.print.bedX,design.print.bedY);})?' Some sprays are larger than this bed.':''}`:'Grow a second block to get a joint that can carry leaves.';
  $('sprayPreview').replaceChildren(...[...plan.sprays.values()].map(({kind,qty})=>{const S=M.spray(kind),b=S.bounds,fig=document.createElement('figure'),cap=document.createElement('figcaption'),svg=document.createElementNS(NS,'svg'),leaf='M'+M.LEAVES[S.leaf].map(([x,y])=>`${x.toFixed(3)} ${y.toFixed(3)}`).join('L')+'Z',el=(tag,attrs)=>{const e=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);svg.appendChild(e);};
   svg.setAttribute('viewBox',`${(b.minX-2).toFixed(1)} ${(-b.maxY-2).toFixed(1)} ${(b.width+4).toFixed(1)} ${(b.depth+4).toFixed(1)}`);svg.setAttribute('role','img');svg.setAttribute('aria-label',kind.name);
   for(const s of S.stems)el('line',{x1:s.a[0],y1:-s.a[1],x2:s.b[0],y2:-s.b[1],'stroke-width':s.r0+s.r1});for(const f of S.leaves)el('path',{d:leaf,stroke:'none',transform:`translate(${f.x.toFixed(2)} ${(-f.y).toFixed(2)}) rotate(${(90-f.ang*180/Math.PI).toFixed(1)}) scale(${f.len.toFixed(2)} ${(-f.len).toFixed(2)})`});
   for(const o of S.blooms)el('circle',{cx:o.x,cy:-o.y,r:o.kind==='fruit'?o.r:o.r*.9,stroke:'none'});el('rect',{x:S.tab.u0,y:-S.tab.v1,width:S.tab.u1-S.tab.u0,height:S.tab.v1-S.tab.v0,stroke:'none'});
   cap.textContent=`${kind.habit}${kind.bloom==='none'?'':', '+kind.bloom} × ${qty} · ${Math.round(b.width*K)} × ${Math.round(b.depth*K)} mm`;fig.append(svg,cap);return fig;}));}
 $('exportSelected').disabled=!node()||busy;$('exportAll').disabled=!design.nodes.length||busy;$('fitTest').disabled=busy;
 syncPrint();}
for(const name of Object.keys(TreeFabrication.printers))$('printer').add(new Option(name,name));
$('printer').onchange=()=>{
 const name=$('printer').value,p=design.print;
 checkpoint();if(name==='Custom')delete p.printer;
 else {p.printer=name;[p.bedX,p.bedY,p.bedZ]=TreeFabrication.printers[name];}
 dirty();updateAll(false);
};
for(const k of ['bore','wall','clearance','bedX','bedY','bedZ']){const input=$(k);let editing=false;input.onfocus=()=>{editing=false;};input.oninput=()=>{const value=Number(input.value);if(input.value===''||!Number.isFinite(value)||value<Number(input.min)||value>Number(input.max)||value===design.print[k])return;if(!editing){checkpoint();editing=true;}if(k.startsWith('bed'))delete design.print.printer;design.print[k]=value;dirty();updateAll(false);};input.onchange=()=>{const value=Number(input.value);if(input.value===''||!Number.isFinite(value)||value<Number(input.min)||value>Number(input.max)){input.value=design.print[k];toast('Use a value within the displayed range.');}};}
function assemblySvg(){const src=$('tree').cloneNode(true);src.querySelectorAll('.port,.highlight,.voice-branch').forEach(e=>e.remove());src.setAttribute('xmlns',NS);src.setAttribute('width','1000');src.setAttribute('height','1200');const style=document.createElementNS(NS,'style');style.textContent='.tube{fill:none;stroke-linecap:round;stroke-linejoin:round}.seam{fill:none;stroke:#eee;stroke-width:1}.node-label{font-size:7px;fill:#344}.node-number{font-size:6px;fill:white}';src.prepend(style);return new XMLSerializer().serializeToString(src);}
function exportMesh(kind){if(busy)return;if(kind==='selected'&&!node()||kind==='all'&&!design.nodes.length){toast('Build or select a block first.');return;}const requestedDesign=JSON.stringify(design);busy=true;$('readyDownload').hidden=true;updateParts();$('exportProgress').textContent='Starting component mesher…';worker=new Worker('export-worker.js?v=113');worker.onmessage=e=>{const data=e.data;if(data.progress){$('exportProgress').textContent=data.progress;return;}busy=false;worker.terminate();worker=null;updateParts();if(data.error){$('exportProgress').textContent='Export failed: '+data.error;toast(data.error);return;}if(JSON.stringify(design)!==requestedDesign){$('exportProgress').textContent='The design changed during export. Prepare the component file again.';return;}if(exportUrl)URL.revokeObjectURL(exportUrl);exportUrl=URL.createObjectURL(new Blob([data.bytes],{type:data.name.endsWith('.stl')?'model/stl':'application/zip'}));const link=$('readyDownload');link.href=exportUrl;link.download=data.name;link.textContent='↓ Download '+data.name;link.hidden=false;$('exportProgress').textContent=`Ready: ${data.stats.length} checked component mesh${data.stats.length===1?'':'es'}. Click Download, then open in your slicer.`;toast('Your component file is ready. Click Download to save it.');};worker.onerror=e=>{busy=false;worker.terminate();worker=null;updateParts();$('exportProgress').textContent='Export could not finish. Try a smaller component.';toast('Component export failed. '+e.message);};worker.postMessage({mode:kind,design,selected,assemblySvg:assemblySvg()});}
for(const s of M.SCALES)$('printScale').appendChild(Object.assign(document.createElement('option'),{value:s.k,textContent:s.k===1?s.name:`${s.name} · ${s.k*100}%`}));
$('printScale').onchange=()=>{checkpoint();design.print.scale=Number($('printScale').value);dirty();updateAll(false);};
$('foliage').onchange=()=>{checkpoint();design.print.foliage=$('foliage').checked;dirty();updateAll(false);};
// Check the print: the worker measures every part (air channel, walls, joints, overhangs) and says what it found.
$('checkPrint').onclick=()=>{if(busy)return;if(!design.nodes.length){toast('Build a tree first.');return;}busy=true;const box=$('printCheck'),asked=JSON.stringify(design);box.hidden=false;box.textContent='Measuring every part…';const w=new Worker('export-worker.js?v=113');
 w.onmessage=e=>{const data=e.data;if(data.progress){box.textContent=data.progress;return;}busy=false;w.terminate();if(data.error){box.textContent='The check failed: '+data.error;return;}const c=data.check,list=(items,cls)=>{const ul=document.createElement('ul');if(cls)ul.className=cls;for(const t of items)ul.appendChild(Object.assign(document.createElement('li'),{textContent:t}));return ul;},head=t=>Object.assign(document.createElement('h4'),{textContent:t});
  box.replaceChildren(...(c.problems.length?[head(`${c.problems.length} thing${c.problems.length===1?'':'s'} to fix before printing`),list(c.problems,'bad')]:[head('Nothing found that would stop a print')]),head('What was measured'),list(c.fine),Object.assign(document.createElement('p'),{className:'hint',textContent:'Measured from the same solids the STL files are cut from. It cannot tell how your printer and filament behave: print the socket fit test before the kit.'+(JSON.stringify(design)!==asked?' The tree has changed since this check.':'')}));};
 w.postMessage({design,mode:'check'});};
$('viewPlates').onclick=()=>{const p=TreeFabrication.plan(design);download(TreeFabrication.svg(p),'life-tree-print-plates.svg','image/svg+xml');};
$('exportAll').onclick=()=>exportMesh('all');$('exportSelected').onclick=()=>exportMesh('selected');$('fitTest').onclick=()=>exportMesh('fit');$('readyDownload').onclick=()=>toast('Your browser will save the file. Inspect it in your slicer before printing.');
function initAudio(){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error('Web Audio is unavailable in this browser.');audio=new AC();audio.master=audio.createGain();audio.master.gain.value=0;const comp=audio.createDynamicsCompressor();comp.threshold.value=-3;comp.knee.value=8;comp.ratio.value=2;audio.master.connect(comp);comp.connect(audio.destination);const buffer=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate),data=buffer.getChannelData(0);let prior=0;for(let i=0;i<data.length;i++){prior=(prior+Math.random()*2-1)/1.04;data[i]=prior*.19;}audio.noise=audio.createBufferSource();audio.noise.buffer=buffer;audio.noise.loop=true;audio.noise.start();const lp=audio.createBiquadFilter();lp.type='lowpass';lp.frequency.value=600;audio.ambient=audio.createGain();audio.ambient.gain.value=0;audio.noise.connect(lp);lp.connect(audio.ambient);audio.ambient.connect(audio.master);audio.body=lp;
 // The wind itself: leaves rustling, and an Aeolian moan where air streams past the thinnest wood (vortex shedding, f = 0.2·U/d).
 const white=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),wd=white.getChannelData(0);for(let i=0;i<wd.length;i++)wd[i]=Math.random()*2-1;const ws=audio.createBufferSource();ws.buffer=white;ws.loop=true;ws.start();
 const band=(type,freq,q)=>{const f=audio.createBiquadFilter(),g=audio.createGain();f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.value=0;ws.connect(f);f.connect(g);g.connect(audio.master);return {f,g};};
 audio.rustle=band('highpass',2600,.7);audio.moan=band('bandpass',200,24);syncAudio();}
function windSound(t,w){const at=audio.currentTime,u=w.speed,n=Math.min(1,u/14),items=[...layout.values()],foliage=items.filter(it=>it.node.type==='leaf'||it.node.bloom!=='none').length+items.length/3,d=items.length?(design.print.bore+2*design.print.wall)/1000:.019;
 audio.ambient.gain.setTargetAtTime(.9*n**.8,at,.25);audio.body.frequency.setTargetAtTime(420+u*120,at,.3);
 audio.rustle.g.gain.setTargetAtTime(M.clamp((u-1.5)/9,0,1)*Math.min(.16,.03+.012*foliage)*(.55+.9*Math.random()*w.gust),at,.08);
 audio.moan.f.frequency.setTargetAtTime(M.clamp(.2*u/d,70,1600),at,.4);audio.moan.g.gain.setTargetAtTime(items.length?M.clamp((u-3)/9,0,1)**1.4*3.5:0,at,.4);}
// Wind at time t (seconds): the sliders, or a connected board's live readings written into them, with gust modulation.
function windAt(t){const g=design.wind.gust/100;return {gust:g,angle:design.wind.direction*Math.PI/180,live:!!board&&!board.virtual,speed:Math.max(0,design.wind.speed*(1+g*(.45*Math.sin(t*.63)+.25*Math.sin(t*1.73)+.18*Math.sin(t*3.19))))};}
function syncAudio(){if(!audio)return;const ids=new Set(design.nodes.filter(n=>n.type==='leaf').map(n=>n.id));for(const [id,v]of voiceAudio)if(!ids.has(id)){v.gain.disconnect();v.ng.disconnect();for(const p of v.partials){p.osc.stop();p.osc.disconnect();}audio.noise.disconnect(v.filter);voiceAudio.delete(id);}for(const id of ids){if(voiceAudio.has(id))continue;const pan=audio.createStereoPanner(),gain=audio.createGain();gain.gain.value=0;gain.connect(pan);pan.connect(audio.master);const partials=Array.from({length:4},()=>{const osc=audio.createOscillator(),g=audio.createGain();osc.type='sine';g.gain.value=0;osc.connect(g);g.connect(gain);osc.start();return {osc,g};});const filter=audio.createBiquadFilter();filter.type='bandpass';filter.Q.value=1.4;const ng=audio.createGain();ng.gain.value=0;audio.noise.connect(filter);filter.connect(ng);ng.connect(pan);voiceAudio.set(id,{partials,pan,gain,filter,ng});}}
function setListening(on){
 listening=on;
 if(audio)audio.master.gain.setTargetAtTime(on?volume:0,audio.currentTime,.04);
 $('listen').classList.toggle('active',on);
 $('listen').setAttribute('aria-pressed',String(on));
 $('listen').querySelector('span').textContent=on?'Mute wind':'Hear wind';
}
$('listen').onclick=async()=>{
 if(listening){setListening(false);return;}
 try{
  if(!audio)initAudio();
  await audio.resume();
  if(stageView!=='print'||$('listen').disabled)return;
  if(playback||loadingPlay)stopPlay();
  setListening(true);
 }catch(e){toast('Audio unavailable: '+e.message);}
};
$('volume').oninput=()=>{volume=Number($('volume').value)/100;$('volumeOut').textContent=Math.round(volume*100)+'%';if(audio)audio.master.gain.setTargetAtTime(listening?volume:0,audio.currentTime,.1);};
function updateBudRows(){
 const box=$('printBuds'),small=M.scaleOf(design)<1;
 $('valveKey').textContent='Shaded intervals show when each valve opens. The line marks the current time in a '+M.VALVE_PERIOD.toFixed(2)+' s cycle.';
 box.replaceChildren();budRows.clear();budStates.clear();leafLevel.clear();
 for(const item of layout.values()){
  const n=item.node;if(n.type!=='leaf')continue;
  const row=document.createElement('button'),name=document.createElement('strong'),state=document.createElement('span');
  row.className='bud-row';
  const f=M.resonance(item,design),num=String(design.nodes.indexOf(n)+1).padStart(2,'0');
  name.textContent='#'+num+' · '+(small?'Display':M.note(f).name+' · '+f.toFixed(1)+' Hz');
  row.title=n.label;
  row.onclick=()=>{choose(n.id);window.LifeTree.focusBud?.(n.id);};
  const detail=document.createElement('span');
  detail.textContent=Math.round(item.distance*M.scaleOf(design))+' mm path'+(!small&&design.octave?' · hear '+M.note(f*2**design.octave).name:'');
  row.append(name,detail,state);
  const chart=svg('svg',{viewBox:'0 0 150 19',class:'valve-chart','aria-hidden':'true'},row);
  const gate=svg('path',{},chart),cursor=svg('line',{x1:0,x2:0,y1:0,y2:19},chart);
  box.append(row);budRows.set(n.id,{row,state,chart,gate,cursor});
 }
 $('windHint').textContent=small?'Display scale. Choose full size in Build to test the pipes.':
  !budRows.size?'Add a Voice leaf to hear the wind. Capped tips stay silent.':
  'Select a bud to trace its pipe. Air crossing the window excites a tone above about 1.5 m/s in this model. Longer pipes give lower notes.';
 $('listen').disabled=small||!budRows.size;
 if($('listen').disabled)setListening(false);
}
function valveChart(chip,t,index,mode){
 if(chip.mode!==mode){
  chip.mode=mode;
  chip.chart.style.display=mode==='off'?'none':'block';
  if(mode!=='off'){
   const outline=Array.from({length:151},(_,i)=>{
    const v=PrintKit.gateAt(mode,i/150*M.VALVE_PERIOD,index,budRows.size);
    return i+','+(17-v.gate*15).toFixed(1);
   });
   chip.gate.setAttribute('d','M0,18 L'+outline.join(' ')+' L150,18 Z');
  }
 }
 if(mode!=='off')chip.cursor.setAttribute('transform','translate('+(150*(t%M.VALVE_PERIOD)/M.VALVE_PERIOD)+',0)');
}
let tick=0;
function frame(now){
 requestAnimationFrame(frame);
 if(stageView!=='print'||$('windPanel').hidden||now-lastFrame<40)return;
 lastFrame=now;
 const t=now/1000,w=windAt(t),speed=w.speed;
 const valves=sim||M.scaleOf(design)<1?'off':design.valve;
 $('valveKey').hidden=!budRows.size||valves==='off';
 $('valve').disabled=!!sim;
 let active=0,index=0;
 for(const item of layout.values()){
  if(item.node.type!=='leaf')continue;
  const state=PrintKit.response(design,item,t,w,index++,budRows.size,sim?flapOpen:null);
  const {level,local}=state,id=item.node.id;
  if(level>0)active++;
  budStates.set(id,state);leafLevel.set(id,level);
  const v=voiceAudio.get(item.node.id),f=state.hz*2**design.octave;if(v&&listening){const at=audio.currentTime;v.gain.gain.setTargetAtTime(level*.3,at,level>(v.level||0)?.02:.09);v.level=level;v.pan.pan.setTargetAtTime(M.clamp(item.origin.x/300,-.8,.8),at,.15);v.partials.forEach((p,i)=>{const h=2*i+1;p.osc.frequency.setTargetAtTime(Math.min(f*h,audio.sampleRate*.44),at,.1);p.g.gain.setTargetAtTime(f*h<audio.sampleRate*.44?Math.pow(.38+.2*level,i):0,at,.06);});v.filter.frequency.setTargetAtTime(Math.min(f*2,6000),at,.15);v.ng.gain.setTargetAtTime(M.clamp(local/12,0,1)*.025+(state.onset?level*.12:0),at,.03);}
  const chip=budRows.get(id);
  if(chip){
   valveChart(chip,t,index-1,valves);
   chip.row.classList.toggle('sounding',level>0);
   chip.row.setAttribute('aria-pressed',String(selected===id));
   chip.row.style.setProperty('--level',Math.round(level*100)+'%');
   const text=state.status+(M.scaleOf(design)<1?'':' · '+local.toFixed(1)+' m/s');
   if(chip.state.textContent!==text)chip.state.textContent=text;
  }
 }
 if(listening)windSound(t,w);
 if(tick++%3===0){
  $('hudSpeed').textContent=speed.toFixed(1);
  $('hudArrow').style.transform='rotate('+(-design.wind.direction)+'deg)';
  $('windStatus').textContent=(w.live?'Live · ':'')+(speed<.1?'Still air':active+' of '+index+' sounding');
 }
}
// ---- Music: the tree as a score (abcjs draws, plays and prints it) ----
for(const k of Object.keys(Mu.KEYS)){const o=document.createElement('option');o.value=k;o.textContent=Mu.keyName(k);$('musicKey').appendChild(o);}
// The ensemble: the one someone chose, or (first in the list) the one the tree chooses for itself.
const soloPiano='One pianist plays melody and accompaniment. Independent overlapping parts may need a second piano.';
function ensembleChoices(select,automatic){
 select.add(new Option(automatic,'auto'));
 for(const [id,band] of Object.entries(Mu.ENSEMBLES)){
  select.add(new Option(band.name,id));
  if(id==='piano')select.add(new Option('Piano solo','solo'));
 }
}
function ensembleValue(m){return m.ensemble==='piano'&&m.solo?'solo':Mu.ENSEMBLES[m.ensemble]?m.ensemble:'auto';}
function setEnsemble(m,value){
 delete m.lead;delete m.solo;delete m.ensemble;
 if(value==='solo'){m.ensemble='piano';m.solo=true;}
 else if(Mu.ENSEMBLES[value])m.ensemble=value;
 m.ensembleBy='you';
}
ensembleChoices($('musicEnsemble'),'Choose for me');
// How long a phrase each moment gets: as many bars as suit the length of the story, or as many as you choose.
for(const [k,v]of [['auto','Follow the story'],[2,'2 bars per moment'],[4,'4 bars per moment'],[8,'8 bars per moment'],[16,'16 bars per moment']]){const o=document.createElement('option');o.value=k;o.textContent=v;$('musicPhrase').appendChild(o);}
function keyboardLabel(s){return Mu.instrumentation(s);}
function updateMusicControls(){$('musicPhrase').options[0].textContent=score.periods?.length?'Auto · 8–16 bar sections':'Auto · '+score.per+' bars per moment';$('musicPhrase').value=score.phraseChosen?score.phrase:'auto';$('musicKey').value=score.key;$('musicEnsemble').options[0].textContent='Choose for me · '+Mu.ENSEMBLES[Mu.fitEnsemble(design)].name;$('musicEnsemble').value=score.chosen?ensembleValue(score):'auto';$('ensembleNote').textContent=(score.culture?score.culture.name+' · '+Math.round(score.culture.strength*100)+'% influence. ':'')+Mu.performanceNote(score);$('musicTempo').value=score.tempo;$('musicTempoOut').textContent='♩ = '+score.tempo;fillRanges();renderKeys();}
$('musicKey').onchange=()=>{checkpoint();design.music.key=$('musicKey').value;dirty();updateAll(false);};$('musicEnsemble').onchange=()=>{checkpoint();setEnsemble(design.music,$('musicEnsemble').value);if(!design.music.ensemble)delete design.music.ensembleBy;stopPlay();dirty();updateAll(false);};
$('musicPhrase').onchange=()=>{checkpoint();const n=Number($('musicPhrase').value);if(n)design.music.phrase=n;else delete design.music.phrase;stopPlay();dirty();updateAll(false);};
$('musicTempo').oninput=()=>{design.music.tempo=Number($('musicTempo').value);$('musicTempoOut').textContent='♩ = '+design.music.tempo;dirty();};$('musicTempo').onchange=()=>updateAll(false);
// Score coordinates are measured in performed eighths, including swing.
let cursor8=0,indexedPiece=null,followMusic=true,scoreRows=[],activeNotes=[],scrubbing=false;
const page=$('scoreWrap'),viewport=$('pageScroll'),seek=$('scoreSeek'),zoomPage=$('scalePage');
const followButton=$('followPage');
let pageX=0,pageY=0,browsingScore=false;
function rememberScorePosition(){
 pageX=viewport.scrollLeft;pageY=viewport.scrollTop;
}
function setFollowing(on,browsing=false){
 followMusic=on;browsingScore=browsing;
 followButton.setAttribute('aria-pressed',String(on));
 followButton.textContent=on?'Following':'Follow';
 followButton.title=on?'Scroll the score freely to pause following':'Jump to the current bar and follow playback';
}
// Scroll events also fire after our own jumps. Compare the actual offsets
// after layout and clamping so wheel, touch, keys and scrollbar all work.
function checkScoreScroll(){
 if(viewport.scrollLeft===pageX&&viewport.scrollTop===pageY)return;
 rememberScorePosition();
 if(followMusic&&(playback||loadingPlay)&&!scrubbing&&page.dataset.open==='true')setFollowing(false,true);
}
viewport.addEventListener('scroll',checkScoreScroll,{passive:true});
// Size a page in staff units on wide monitors. At normal zoom a short
// system should leave room for the next line, even in expanded view.
function sizeScore(){
 const percent=Number(zoomPage.value),width=fullScore?1420:1160;
 // abcjs calculates its height from the width of its parent. Scale that parent.
 $('scorePage').style.width='min('+percent+'%, '+width*percent/100+'px)';
 $('fitPage').textContent=percent+'%';
 zoomPage.style.setProperty('--p',(percent-50)/2.5+'%');
}
function indexScore(vo){
 if(indexedPiece!==score){cursor8=0;indexedPiece=score;viewport.scrollTo(0,0);if(browsingScore)setFollowing(true);}
 sizeScore();
 scoreRows=Array.from({length:score.bars},()=>[]);activeNotes=[];
 let system=0;
 for(const line of vo?.lines||[]){
  if(!line.staff)continue;
  for(const staff of line.staff)for(const voice of staff.voices){
   let b=system*4,at=0,mul=1;
   for(const note of voice){
    if(note.el_type==='bar'){if(at>0)b++;at=0;continue;}
    if(note.el_type!=='note')continue;
    if(note.startTriplet)mul=note.tripletMultiplier;
    const performed=x=>b*8+Mu.performed(score,x);
    const begin=performed(at);at+=note.duration*8*mul;
    if(note.endTriplet)mul=1;
    for(const el of note.abselem?.elemset||[]){
     if(!el?.setAttribute||!scoreRows[b])continue;
     el.setAttribute('data-eighth',begin);
     scoreRows[b].push({el,begin,end:performed(at)});
    }
   }
  }
  system++;
 }
 seek.max=Math.max(.01,score.bars*8-.01);
 for(const id of ['scoreRun','scoreNext','scoreBack','scoreSeek'])$(id).disabled=!score.measures;
 showCursor(cursor8,false);
 rememberScorePosition();
}
function secondsAt(x){return Mu.secondsAt(score,x);}
function showCursor(x,scroll=true){
 cursor8=Math.max(0,Math.min(x,score.bars*8-.001));
 const b=Math.floor(cursor8/8);
 if(!scrubbing)seek.value=cursor8;
 seek.style.setProperty('--p',100*cursor8/Number(seek.max)+'%');
 const text=score.measures?'Bar '+(b+1)+' / '+score.bars+' · ♩ '+score.bpm[Math.floor(cursor8/2)]:'No music';
 if($('scorePos').textContent!==text)$('scorePos').textContent=text;
 const next=(scoreRows[b]||[]).filter(a=>cursor8+.00001>=a.begin&&cursor8+.00001<a.end);
 const changed=next.length!==activeNotes.length||next.some((a,i)=>a!==activeNotes[i]);
 if(!changed)return;
 for(const a of activeNotes)a.el.classList.remove('abcjs-playing');
 activeNotes=next;
 for(const a of next)a.el.classList.add('abcjs-playing');
 if(scroll&&followMusic&&page.dataset.open==='true'){
  // A scroll may have moved the page just before this playback tick.
  checkScoreScroll();
  if(followMusic)revealScoreCursor();
 }
}
function revealScoreCursor(){
 if(page.dataset.open!=='true')return;
 const bar=Math.floor(cursor8/8),notes=activeNotes.length?activeNotes:scoreRows[bar];
 if(!notes?.length)return;
 const target=activeNotes.length?notes.reduce((l,r)=>l.begin>=r.begin?l:r):notes[0];
 const hit=target.el.getBoundingClientRect(),top=notes[0].el.getBoundingClientRect().top,v=viewport.getBoundingClientRect();
 if(hit.left<v.left+8||hit.right>v.right-12)viewport.scrollLeft+=hit.left-v.left-v.width*.22;
 if(top<v.top+8||top>v.bottom-35)viewport.scrollTop+=top-v.top-Math.min(85,v.height*.32);
 rememberScorePosition();
}
function startAt(x){
 if(!score.measures)return;
 stopPlay();showCursor(Math.min(score.bars*8-.05,Math.max(0,x)));play(cursor8);
}
function skipBar(delta){
 const x=Math.max(0,Math.min(score.bars*8-8,Math.floor(cursor8/8+1e-6)*8+delta*8));
 startAt(x);
}
$('score').addEventListener('click',e=>{
 const hit=e.target.closest('[data-eighth]');
 if(hit){startAt(+hit.dataset.eighth);return;}
 // Whitespace between notes selects the nearest onset on this staff.
 let best=Infinity,x;
 for(const row of scoreRows)for(const a of row){
  const r=a.el.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;
  const distance=dx*dx+dy*dy*3;
  if(distance<best){best=distance;x=a.begin;}
 }
 if(x!=null&&best<16000)startAt(x);
});
function runSheet(){
 if(playback||loadingPlay){const saved=cursor8;stopPlay();showCursor(saved,false);setPlayButtons();}
 else startAt(cursor8);
}
$('scoreRun').onclick=runSheet;
$('scoreNext').onclick=()=>skipBar(1);$('scoreBack').onclick=()=>skipBar(-1);
seek.oninput=()=>{scrubbing=true;showCursor(+seek.value);};
seek.onchange=()=>{scrubbing=false;startAt(+seek.value);};
seek.onpointercancel=()=>{scrubbing=false;};
followButton.onclick=()=>{
 setFollowing(!followMusic);
 if(followMusic)revealScoreCursor();
};
function expandPage(on){
 page.classList.toggle('expanded',on);$('expandPage').textContent=on?'Restore':'Expand';
 $('expandPage').setAttribute('aria-pressed',on);
 rememberScorePosition();
}
$('expandPage').onclick=()=>expandPage(!page.classList.contains('expanded'));
function magnify(value){
 const w=viewport.scrollWidth,h=viewport.scrollHeight,x=(viewport.scrollLeft+viewport.clientWidth/2)/(w||1),y=(viewport.scrollTop+viewport.clientHeight/2)/(h||1);
 zoomPage.value=value;sizeScore();
 viewport.scrollTop=y*viewport.scrollHeight-viewport.clientHeight/2;viewport.scrollLeft=x*viewport.scrollWidth-viewport.clientWidth/2;
 rememberScorePosition();
}
zoomPage.oninput=()=>magnify(zoomPage.value);$('fitPage').onclick=()=>magnify(100);
viewport.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();magnify(+zoomPage.value-Math.sign(e.deltaY)*10);}},{passive:false});
addEventListener('keydown',e=>{
 if(page.dataset.open!=='true'||e.altKey||e.ctrlKey||e.metaKey||e.target.isContentEditable||e.target.closest('input,textarea,select,[role=slider],dialog'))return;
 if(e.key==='Escape'){expandPage(false);return;}
 if(!['ArrowLeft','ArrowRight',' ','Home'].includes(e.key)||e.key===' '&&e.target.closest('button,a'))return;
 e.preventDefault();if(e.repeat)return;
 if(e.key===' ')runSheet();else if(e.key==='Home')startAt(0);else skipBar(e.key==='ArrowLeft'?-1:1);
});

function renderReturns(){
 const menu=$('themeReturns'),starts=score.returns||[];
 menu.replaceChildren();menu.hidden=!starts.length;
 if(menu.hidden)return;
 const label=document.createElement('p');
 label.textContent='Hear the opening melody and its returns';
 menu.append(label);
 const bars=[0,...starts.map(x=>x.bar)];
 if(score.reprise>=0)bars.push(score.reprise);
 for(const b of bars){
  const button=document.createElement('button');
  button.type='button';button.className='btn small';
  button.textContent=b?'Bar '+(b+1):'Opening';
  button.title='Play from bar '+(b+1);
  button.onclick=()=>startAt(8*b);
  menu.append(button);
 }
}
function renderScore(){renderReturns();const secs=Math.round(Mu.seconds(score));$('compositionPlan').textContent=score.dramaturgy?.active?score.dramaturgy.centralIdea+' · '+score.sections.map(x=>`${x.role}: bars ${x.start+1}–${x.start+x.bars}, ${x.texture}`).join(' · '):'Read a story to shape the musical form around its choices and tension.';$('scoreMeta').textContent=score.measures?`${score.bars} bars · ${Math.floor(secs/60)}:${String(secs%60).padStart(2,'0')} · ${fullScore?'Concert pitch':'Lead sheet'} · ${Mu.keyName(score.key)} · ${keyboardLabel(score)} · ♩ = ${score.tempo}`:'Add a block or tell your story to begin the score.';if(!ABC()){$('scoreFallback').hidden=false;return null;}$('scoreFallback').hidden=true;$('scoreFull').setAttribute('aria-pressed',fullScore);$('scoreFull').classList.toggle('active',fullScore);scoreVisual=ABC().renderAbc('score',Mu.abc(design,score,fullScore),{add_classes:true,oneSvgPerLine:true,responsive:'resize',staffwidth:fullScore?1180:score.voices>3?960:820,paddingtop:4,paddingbottom:4})[0];indexScore(scoreVisual);return scoreVisual;}
// The sheet shows the tree's own voices; the full score adds the ensemble parts under them.
$('scoreFull').onclick=()=>{fullScore=!fullScore;renderScore();};
function context(){if(!musicCtx)musicCtx=new (window.AudioContext||window.webkitAudioContext)();musicCtx.resume();return musicCtx;}
async function synthFor(visualObj,program=-1){const synth=new (ABC().synth.CreateSynth)();await synth.init({visualObj,audioContext:context(),options:program>=0?{program,chordsOff:true}:{chordsOff:true}});await synth.prime();return synth;}
// The sampled ensemble plays the arrangement as MIDI; without it (an old browser, or the sounds failed to load) abcjs's own synth plays the same notes.
async function engineFor(from,to,request=playToken,offset=0){const P=window.TreePlayer,current=()=>request===playToken,cancelled=()=>({cancelled:true,stop(){}}),piece=score,tree=design;if(!current())return cancelled();if(P)try{const started=await P.play(context(),Mu.midiFile(piece,{from,to,skip:offset%8}),{banks:Mu.ENSEMBLES[piece.ensemble].banks});if(!current()||started===false)return cancelled();return {stop:()=>{if(current())P.stop();}};}catch(e){if(!current())return cancelled();console.warn('Sampled ensemble unavailable, using the built-in synth:',e);}
 if(!current())return cancelled();if(!ABC())throw Error('the instrument sounds could not be loaded');const part=from===undefined||offset>0?Mu.playAbc(tree,piece):null;if(!part)throw Error('the instrument sounds could not be loaded');const synth=await synthFor(ABC().renderAbc(document.createElement('div'),part)[0]);if(!current()){synth.stop();return cancelled();}if(offset)synth.seek(secondsAt(offset),'seconds');synth.start();return {stop:()=>synth.stop()};}
function setPlayButtons(text){
 $('scoreRun').textContent=text?'Cancel':playback?'Pause':cursor8?'Resume':'Play';
 document.querySelectorAll('.play-btn').forEach(b=>{b.querySelector('.play-label').textContent=text||(playback?'Stop':'Play story');b.classList.toggle('active',!!playback);b.setAttribute('aria-label',playback?'Stop the music':'Play story');});}
// While the music plays, the stage says which moment is sounding, what kind it is and how that kind is played.
let captionFor=null;function caption(m){const key=m<0?null:m+':'+score.bars;if(key===captionFor)return;captionFor=key;const box=$('nowPlaying');if(m<0){box.hidden=true;return;}
 const rank=n=>({leaf:1,pause:2,branch:3})[n.type]||0,n=design.nodes.filter(x=>score.notes.get(x.id)?.depth===m).sort((a,b)=>rank(a)-rank(b))[0];if(!n){box.hidden=true;return;}const t=M.TYPES[n.type],b=score.starts[m];
 box.style.setProperty('--block-color',t.color);box.children[0].textContent=t.label;box.children[1].textContent=n.label!==t.label?n.label:'';box.children[2].textContent=`${Mu.MANNER[n.type]?.says||''} · ♩ = ${score.tempi[b]}`;box.hidden=false;}
function lightMeasure(m){playingMeasure=m;caption(m);for(const item of layout.values())item.group?.classList.toggle('playing',score.notes.get(item.node.id)?.depth===m);}
function stopPlay(){if(typeof showCursor==="function"&&score?.clock)showCursor(0,false);sendMask(0);autoPlayed=false;playToken++;loadingPlay=false;window.TreePlayer?.stop();stopPlay.preview?.stop();stopPlay.preview=null;if(playback){playback.engine.stop();playback.timing?.stop();clearInterval(playback.clock);playback.lit.forEach(e=>e.classList.remove('abcjs-playing'));playback=null;}lightMeasure(-1);setPlayButtons();}
async function play(offset=0){if(listening)setListening(false);if(playback||loadingPlay){stopPlay();loadingPlay=false;setPlayButtons();return;}if(!score.measures){toast('Add a block or tell your story first.');return;}stopPlay.preview?.stop();stopPlay.preview=null;if(typeof showCursor==='function')showCursor(offset,false);
 const token=++playToken;setPlayButtons('Loading sounds…');loadingPlay=true;let engine;
 try{engine=await engineFor(offset?Math.floor(offset/8):undefined,undefined,token,offset);}catch(e){if(token===playToken){loadingPlay=false;setPlayButtons();toast('Could not play: '+(e?.message||e));}return;}
 if(token!==playToken)return;if(engine.cancelled){loadingPlay=false;setPlayButtons();return;}loadingPlay=false;
 // The notes on the sheet light up as they sound; the tree and the Arduino flaps follow the same clock.
 const t0=performance.now(),base=offset?secondsAt(offset)*1000:0,total=Mu.seconds(score)*1000;
 const clock=setInterval(()=>{
  const ms=base+performance.now()-t0;
  if(ms>total+2800){stopPlay();return;}
  const eighth=Mu.eighthAt(score,ms+5);
  if(!scrubbing)showCursor(eighth);
  lightMeasure(ms<total?Mu.depthAt(score,Math.floor(eighth)):-1);
  if(flapPlan)sendMask(ms<total?A.maskAt(flapPlan,eighth):0);
 },30);
 playback={engine,lit:[],clock};setPlayButtons();
 if(followMusic)revealScoreCursor();
}
document.querySelectorAll('.play-btn').forEach(b=>b.onclick=()=>play());
$('printScore').onclick=()=>{fullScore=true;if(!renderScore()){toast('The score needs the abcjs library from the internet.');return;}window.print();};
const fileStem=()=>(design.title||'life-tree').replace(/[^\w一-鿿-]+/g,'-').slice(0,40);
const exportOptions=$('exportOptions');
exportOptions.addEventListener('beforetoggle',e=>{
 if(e.newState!=='open')return;
 const {right,bottom,top}=$('scoreExport').getBoundingClientRect();
 const above=top>260&&innerHeight-bottom<260;
 exportOptions.style.right=Math.max(8,innerWidth-right)+'px';
 exportOptions.style.top=above?'auto':bottom+4+'px';
 exportOptions.style.bottom=above?innerHeight-top+4+'px':'auto';
});
exportOptions.addEventListener('click',e=>{
 if(e.target.closest('button'))exportOptions.hidePopover();
});
$('downloadAbc').onclick=()=>download(Mu.abc(design,score,true),fileStem()+'.abc','text/vnd.abc');
// ---- Taking the piece away: a recording with a picture of its sound, a video of the tree as it plays, a picture of the tree ----
// The recording is made offline, faster than it plays. wavesurfer.js draws it, with each moment marked in its kind's colour: click anywhere to hear from there.
let wave=null,waveUrl=null;
$('recordAudio').onclick=async()=>{if(!score.measures){toast('Add a block or tell your story first.');return;}const P=window.TreePlayer;if(!P?.render){toast('Recording needs the sampled instruments, which this browser cannot run.');return;}const b=$('recordAudio');b.disabled=true;b.textContent='Recording…';$('scoreExport').textContent='Recording…';
 try{const secs=Mu.seconds(score),buf=await P.render(Mu.midiFile(score),{banks:Mu.ENSEMBLES[score.ensemble].banks,seconds:secs}),blob=P.wav(buf);if(waveUrl)URL.revokeObjectURL(waveUrl);waveUrl=URL.createObjectURL(blob);$('recording').hidden=false;$('waveSave').href=waveUrl;$('waveSave').download=fileStem()+'.wav';
  const [{default:WaveSurfer},{default:Regions}]=await Promise.all([import('./vendor/wavesurfer/wavesurfer.esm.js'),import('./vendor/wavesurfer/regions.esm.js')]);wave?.destroy();const regions=Regions.create(),css=getComputedStyle(document.body);
  wave=WaveSurfer.create({container:$('wave'),height:88,waveColor:css.getPropertyValue('--ink-2').trim()||'#667',progressColor:css.getPropertyValue('--ink').trim()||'#284c42',cursorColor:'#c0563a',barWidth:2,barGap:1,barRadius:2,url:waveUrl,plugins:[regions]});
  wave.on('ready',()=>{const rank=n=>({leaf:1,pause:2,branch:3})[n.type]||0;for(let m=0;m<score.measures;m++){const n=design.nodes.filter(x=>score.notes.get(x.id)?.depth===m).sort((a,z)=>rank(a)-rank(z))[0];if(!n)continue;const t=M.TYPES[n.type],a=score.clock[score.starts[m]*4],z=score.clock[(score.starts[m]+score.spans[m])*4];regions.addRegion({start:a,end:z,content:t.label,color:t.color+'38',drag:false,resize:false});}});
  wave.on('play',()=>{$('wavePlay').textContent='Pause';stopPlay();});wave.on('pause',()=>{$('wavePlay').textContent='Play';});wave.on('timeupdate',t=>{$('waveInfo').textContent=`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')} · bar ${Math.min(score.bars,Math.floor(Mu.eighthAt(score,t*1000)/8)+1)} of ${score.bars}`;});
  $('waveInfo').textContent=`${Math.floor(secs/60)}:${String(Math.round(secs%60)).padStart(2,'0')} · ${(blob.size/1048576).toFixed(1)} MB`;$('recording').scrollIntoView({block:'nearest'});}
 catch(e){toast('Could not make the recording: '+(e?.message||e));}finally{b.disabled=false;b.textContent='Audio (WAV)';$('scoreExport').textContent='Export';}};
$('wavePlay').onclick=()=>wave?.playPause();
// A picture of the stage as it stands.
$('savePicture').onclick=()=>{if(stageView!=='scene')setView('scene');const c=window.LifeTree.capture?.();if(!c){toast('The picture needs the 3D view.');return;}c.toBlob(b=>b&&download(b,fileStem()+'.png','image/png'),'image/png');};
// A video: the stage is filmed with the music as the story plays from its beginning, and saved when it ends (or when you press Video again).
let filming=null;
function stopFilming(){if(!filming)return;const f=filming;filming=null;clearInterval(f.watch);try{f.rec.stop();}catch{}$('recordVideo').classList.remove('active');$('recordVideo').textContent='Video';}
$('recordVideo').onclick=async()=>{if(filming){stopPlay();stopFilming();return;}if(!score.measures){toast('Add a block or tell your story first.');return;}if(!window.MediaRecorder){toast('This browser cannot record video.');return;}
 stopPlay();if(stageView!=='scene')setView('scene');setScore(false);const canvas=window.LifeTree.capture?.();if(!canvas){toast('The video needs the 3D view.');return;}
 await play();const sound=window.TreePlayer?.tap?.();if(!playback||!sound){stopPlay();toast('The video needs the sampled instruments to be playing.');return;}
 const type=['video/mp4;codecs=avc1,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||'',stream=new MediaStream([...canvas.captureStream(30).getVideoTracks(),...sound.getAudioTracks()]),rec=new MediaRecorder(stream,{...(type?{mimeType:type}:{}),videoBitsPerSecond:8e6}),chunks=[];
 rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);rec.onstop=()=>{const ext=type.startsWith('video/mp4')?'mp4':'webm';download(new Blob(chunks,{type:type.split(';')[0]||'video/webm'}),fileStem()+'.'+ext,type.split(';')[0]||'video/webm');toast('Video saved. It shows the stage and carries the music; the panels and labels are not in it.');};
 rec.start(1000);filming={rec,watch:setInterval(()=>{if(!playback)stopFilming();},300)};$('recordVideo').classList.add('active');$('recordVideo').textContent='Stop filming';toast('Filming. Move the view as you like; it stops when the story ends.');};
// ---- Play it yourself (Tone.js): eight notes of the piece's key on a soft plucked voice with its own room. Loaded the first time a key is pressed.
const KEYS8='asdfghjk';let tone=null,toneLoading=null;
function loadTone(){if(tone)return Promise.resolve(tone);if(!toneLoading)toneLoading=new Promise((ok,no)=>{const s=document.createElement('script');s.src='vendor/tone/Tone.js';s.onload=()=>{const T=window.Tone;T.setContext(context());const room=new T.Reverb({decay:2.6,wet:.3}).toDestination(),voice=new T.PolySynth(T.FMSynth,{harmonicity:2,modulationIndex:1.4,envelope:{attack:.008,decay:.5,sustain:.12,release:1.4},modulationEnvelope:{attack:.01,decay:.3,sustain:0,release:.4},volume:-9}).connect(room);tone={T,voice};ok(tone);};s.onerror=()=>no(Error('Tone.js could not be loaded.'));document.head.appendChild(s);});return toneLoading;}
function keyNote(i){return Mu.midi(i,0,score.key)+(Mu.midi(0,0,score.key)<60?12:0);}
function renderKeys(){const box=$('keys');box.replaceChildren();for(let i=0;i<8;i++){const b=document.createElement('button'),name=Mu.label(i,0,score.key).replace(/\d+$/,'');b.dataset.step=i;b.innerHTML=`<strong></strong><span>${KEYS8[i].toUpperCase()}</span>`;b.firstChild.textContent=name;b.setAttribute('aria-label','Play '+name);b.onpointerdown=e=>{e.preventDefault();strike(i);};box.appendChild(b);}}
async function strike(i){const b=$('keys').children[i];b?.classList.add('down');setTimeout(()=>b?.classList.remove('down'),160);try{const {T,voice}=await loadTone();await T.start();voice.triggerAttackRelease(T.Frequency(keyNote(i),'midi').toFrequency(),.6);}catch(e){toast(e.message);}}
addEventListener('keydown',e=>{if(e.repeat||e.metaKey||e.ctrlKey||e.altKey||$('listenPanel').hidden||$('scoreWrap').dataset.open!=='true'||/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||''))return;const i=KEYS8.indexOf(e.key.toLowerCase());if(i>=0){e.preventDefault();strike(i);}});
$('downloadMidi').onclick=()=>{if(!score.measures){toast('Add a block or tell your story first.');return;}download(Mu.midiFile(score),fileStem()+'.mid','audio/midi');};
// ---- One block's first bar: generated from its meaning, then yours to rewrite ----
const LEN={1:'♪',2:'♩',3:'♩.',4:'half',8:'whole'};
function updateBlockMusic(){const n=node(),info=n&&score?.notes.get(n.id);if(!info)return;const notes=info.notes;noteIndex=Math.min(noteIndex,notes.length-1);$('noteChips').replaceChildren();notes.forEach((x,i)=>{const b=document.createElement('button');b.className='note-chip'+(i===noteIndex?' chosen':'');b.setAttribute('role','option');b.setAttribute('aria-selected',i===noteIndex);b.textContent=Mu.label(x.p,x.acc,score.key)+' '+(LEN[x.len]||x.len+'/8');b.onclick=()=>{noteIndex=i;updateBlockMusic();};$('noteChips').appendChild(b);});
 if(ABC())ABC().renderAbc('blockScore',Mu.measureAbc(notes,score.key,score.chords[info.depth]),{staffwidth:220,scale:.8,paddingtop:0,paddingbottom:0,paddingleft:0,paddingright:0});
 const t=layout.get(n.id)?.tuned;$('blockMusicHint').textContent=(info.edited?'Your own notes for the first bar of this phrase. Reset returns to the generated motif.':`Bars ${info.at/8+1} to ${info.at/8+info.bars}, voice ${info.voice+1}. The first bar is generated from its meaning: pick a note and change it to make it yours. The rest of the phrase answers it and takes it further.`)+(n.type==='leaf'?t?.exact?` Its printed pipe is tuned to ${M.note(t.hz).name}${t.retuned?' (nearest home-chord note the twig can reach)':''}.`:' Its path is too long to tune the pipe exactly.':'');}
function editNotes(fn){const n=node(),info=n&&score.notes.get(n.id);if(!info)return;const notes=info.notes.map(x=>({...x}));checkpoint();fn(notes);n.notes=Mu.fit(notes);dirty();updateAll(false);}
document.querySelectorAll('[data-note]').forEach(b=>b.onclick=()=>{const a=b.dataset.note;editNotes(notes=>{const x=notes[noteIndex],prev=notes.slice(0,noteIndex).reverse().find(v=>v.p!==null)?.p??notes.find(v=>v.p!==null)?.p??0;
 if(a==='up'||a==='down'){x.p=x.p===null?prev:M.clamp(x.p+(a==='up'?1:-1),-10,17);x.acc=0;}else if(a==='rest'){x.p=x.p===null?prev:null;x.acc=0;}
 else if(a==='split'){if(x.len<2)return;const h=Math.floor(x.len/2);x.len-=h;notes.splice(noteIndex+1,0,{...x,len:h});}
 else if(a==='merge'){if(notes.length<2)return;notes[noteIndex>0?noteIndex-1:1].len+=x.len;notes.splice(noteIndex,1);noteIndex=Math.max(0,noteIndex-1);}else if(x.p!==null)x.acc=Number(a);});});
document.querySelectorAll('[data-len]').forEach(b=>b.onclick=()=>editNotes(notes=>{notes[noteIndex].len=Number(b.dataset.len);}));
$('hearBlock').onclick=async()=>{const n=node(),piece=score,info=n&&piece.notes.get(n.id);if(!info)return;stopPlay();const token=playToken;
 try{const engine=await engineFor(info.at/8,info.at/8+info.bars-1,token);if(token!==playToken||engine.cancelled)return;stopPlay.preview=engine;}catch{if(token!==playToken)return;if(!ABC()){toast('Playing needs the instrument sounds, which could not be loaded.');return;}
  try{const program=Mu.leadOf(n,info.voice,piece.ensemble,piece.dark,piece.first).program,synth=await synthFor(ABC().renderAbc(document.createElement('div'),Mu.measureAbc(info.notes,piece.key,piece.chords[info.depth],program))[0],program);if(token!==playToken){synth.stop();return;}synth.start();stopPlay.preview={stop:()=>synth.stop()};}catch(e){if(token===playToken)toast('Could not play: '+(e?.message||e));}}};
$('varyBlock').onclick=()=>{const n=node();if(!n)return;checkpoint();const before=JSON.stringify(score.notes.get(n.id)?.notes),steps=M.leafSteps(layout);n.notes=null;for(let i=0;i<12;i++){n.seed=(n.seed||0)+1;if(JSON.stringify(Mu.score(design,steps).notes.get(n.id)?.notes)!==before)break;}dirty();updateAll(false);};$('resetBlock').onclick=()=>{const n=node();if(!n||!n.notes)return;checkpoint();n.notes=null;dirty();updateAll(false);};
// ---- Story: sentences become blocks ----
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let recognizer=null;
$('mic').onclick=()=>{if(!SR){toast('Voice typing is not available in this browser. Type your story instead.');return;}if(recognizer){recognizer.stop();return;}recognizer=new SR();recognizer.lang=$('storyLang').value;recognizer.continuous=true;recognizer.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal){const t=e.results[i][0].transcript.trim(),box=$('storyText');if(t)box.value+=(box.value&&!/\s$/.test(box.value)?' ':'')+t+(/[.!?。！？]$/.test(t)?'':recognizer.lang.startsWith('zh')?'。':'.');}$('storyText').dispatchEvent(new Event('input'));};recognizer.onerror=e=>toast('Voice typing stopped: '+e.error);recognizer.onend=()=>{recognizer=null;$('mic').querySelector('span').textContent='Speak';$('mic').classList.remove('active');};recognizer.start();$('mic').querySelector('span').textContent='Stop';$('mic').classList.add('active');};
function renderAnalysis(readonly=false){const box=$('storyAnalysis');box.replaceChildren();const a=diaryEntries.length?storyPlan?.analysis:design.analysis;$('breakdown').hidden=!a;if(!a)return;
 const note=document.createElement('p');note.className='hint';note.textContent=a.method==='offline'?'Draft from local cues. Refine the central idea and motives before growing; unstated details remain open.':'Review the interpretation before growing. The music follows this dramatic shape.';box.append(note);
 for(const [key,label]of [['centralIdea','Central idea'],['protagonist','Whose story'],['desire','What they want'],['obstacle','What resists them'],['stakes','What is at stake'],['turningPoint','The decisive choice'],['transformation','What changes'],['resolution','Where it leaves us']]){const row=document.createElement('label');row.className='field';const title=document.createElement('span');title.textContent=label;row.append(title);if(readonly||!diaryEntries.length){const p=document.createElement('p');p.textContent=a[key]||'Not established in this reading.';row.append(p);}else{const input=document.createElement('textarea');input.rows=key==='centralIdea'?3:2;input.maxLength=500;input.value=a[key]||'';input.setAttribute('aria-label',label);input.placeholder='Not established — add your interpretation';input.oninput=()=>{a[key]=input.value;a.method='edited';if(key==='centralIdea'&&storyPlan.music?.composition)storyPlan.music.composition.identity=input.value;};row.append(input);}box.append(row);}
 const phases=diaryEntries.length?diaryEntries:a.arc;if(phases?.length){const chart=document.createElement('div');chart.className='tension-arc';chart.setAttribute('aria-label','Story tension from beginning to ending');for(const phase of phases){const bar=document.createElement('span');bar.style.height=(12+48*phase.tension)+'px';bar.title=phase.label+' · '+phase.role+' · '+Math.round(phase.tension*100)+'% tension';chart.append(bar);}box.append(chart);}
 for(const q of a.questions||[]){const p=document.createElement('p');p.className='hint';p.textContent=q;box.append(p);}const c=diaryEntries.length?storyPlan?.music?.composition:design.music?.composition;if(c){if(!readonly&&diaryEntries.length){for(const [key,label,values]of [['gesture','Musical gesture',N.GESTURES],['ending','Musical ending',['resolved','open','transformed']]]){const row=document.createElement('label');row.className='field';row.append(label);const select=document.createElement('select');select.setAttribute('aria-label',label);for(const value of values){const option=document.createElement('option');option.value=value;option.textContent=value;select.append(option);}select.value=c[key];select.onchange=()=>{c[key]=select.value;if(key==='gesture')delete storyPlan.music.theme;};row.append(select);box.append(row);}const hint=document.createElement('p');hint.className='hint';hint.textContent='The gesture shapes the motif. Edit each moment’s role and tension below to change the arrangement. Text fields record your interpretation.';box.append(hint);}const p=document.createElement('p');p.className='composition-note';p.textContent='Musical idea: '+c.identity+' '+c.development;box.append(p);}}
function renderEntries(readonly=false){
 renderAnalysis(readonly);
 const box=$('storyEntries'),breakdown=$('breakdown');
 box.replaceChildren();
 // Keep a finished reading together. A new reading leaves the choices
 // visible so you can customize the tree before growing it.
 if(readonly&&diaryEntries.length){breakdown.hidden=false;breakdown.append(box);}
 else breakdown.after(box);

 // The kind of tree the reader chose for this story, and why. Before growing, you can choose another.
 if(diaryEntries.length&&M.TREES[storyPlan?.tree]){
  if(!readonly){const heading=document.createElement('h3');heading.textContent='Customize your tree';box.append(heading);}
  const row=document.createElement('div'),text=document.createElement('div'),why=document.createElement('small'),holder=document.createElement('span');row.className='story-tree';holder.id='storyTreeIcon';why.id='storyTreeWhy';holder.appendChild(leafIcon(M.TREES[storyPlan.tree].leaf));why.textContent=storyPlan.treeReason||M.TREES[storyPlan.tree].meaning;
  if(readonly)text.append(`${M.TREES[storyPlan.tree].name} · ${M.STAGES[M.growthStage(design)]}`,why);else{const sel=document.createElement('select');sel.id='storyTree';sel.setAttribute('aria-label','Kind of tree for this story');for(const [id,tr]of Object.entries(M.TREES)){const o=document.createElement('option');o.value=id;o.textContent=tr.name;sel.appendChild(o);}sel.value=storyPlan.tree;sel.onchange=()=>{storyPlan.tree=sel.value;storyPlan.treeBy='you';storyPlan.treeReason='';why.textContent=M.TREES[sel.value].meaning;holder.replaceChildren(leafIcon(M.TREES[sel.value].leaf));};text.append('Grows as ',sel,why);}
  row.append(holder,text);box.appendChild(row);
  if(!readonly){
   const field=document.createElement('label'),select=document.createElement('select');
   field.className='field';select.id='storyStage';select.setAttribute('aria-label','Growth stage for this story');
   stageOptions(select,{nodes:diaryEntries,stage:storyPlan.stage});
   select.onchange=()=>{setStage(storyPlan,select.value);storyPlan.stageEdited=true;};
   field.append('Growth stage',select);box.append(field);
   const formField=document.createElement('label'),form=$('treeForm').cloneNode(true);
   formField.className='field';form.id='storyForm';form.value=storyPlan.form||'natural';
   form.onchange=()=>{storyPlan.form=form.value;storyPlan.formEdited=true;};
   formField.append('Growth form',form);box.append(formField);
  }}
 // Who plays the music: the ensemble the reader chose for this story, or the one the tree will choose for itself once it has grown. Before growing, you can choose another.
 if(diaryEntries.length&&storyPlan){const row=document.createElement('div'),text=document.createElement('div'),why=document.createElement('small'),holder=document.createElement('span'),m=storyPlan.music||(storyPlan.music={}),about=id=>m.solo?soloPiano:Mu.ENSEMBLES[id]?.about||'';row.className='story-tree';holder.innerHTML='<svg class="ic" aria-hidden="true"><use href="#i-music"/></svg>';
  if(readonly){why.textContent=Mu.performanceNote(score);text.append(keyboardLabel(score),why);}else{const sel=document.createElement('select');sel.id='storyEnsemble';sel.setAttribute('aria-label','Ensemble for this story');ensembleChoices(sel,'Let the tree choose');sel.value=ensembleValue(m);why.textContent=about(m.ensemble);sel.onchange=()=>{setEnsemble(m,sel.value);why.textContent=about(m.ensemble);};text.append('Played by ',sel,why);}
  row.append(holder,text);box.appendChild(row);}
 // Where the tree stands: what the reader chose, and the rest fitted to the tree and the story's mood once it has grown.
 if(diaryEntries.length&&storyPlan){const row=document.createElement('div'),text=document.createElement('div'),why=document.createElement('small'),holder=document.createElement('span'),s=readonly?sceneNow:storyPlan.scene||{},pictured=(s.picture||'').split(/(?<=[.!?])\s/)[0],said=[M.PLACES[s.place]?.name,s.variant!=='original'&&M.VARIANTS[s.place]?.[s.variant],M.SEASONS[s.season]?.name,M.TIMES[s.time]?.name,M.WEATHER[s.weather]?.name||M.SKIES[s.sky]?.name].filter(Boolean).join(' · ');row.className='story-tree';holder.innerHTML='<svg class="ic" aria-hidden="true"><use href="#i-map"/></svg>';
  text.append((readonly?'':pictured)||said||'Automatic scene',why);
  const props=M.setOf(s.set);
  if(props.length)why.textContent=[...new Set(props.map(p=>M.PARTS[p.part].name))].join(', ');
  row.append(holder,text);box.appendChild(row);}
 diaryEntries.forEach((e,i)=>{const row=document.createElement('div');row.className='story-entry';row.style.setProperty('--block-color',M.TYPES[e.type].color);const sel=document.createElement('select');sel.setAttribute('aria-label','Block for: '+e.label);for(const [k,v]of Object.entries(M.TYPES)){const o=document.createElement('option');o.value=k;o.textContent=v.label;sel.appendChild(o);}sel.value=e.type;sel.disabled=readonly;sel.onchange=()=>{e.type=sel.value;row.style.setProperty('--block-color',M.TYPES[e.type].color);};const text=document.createElement('p'),meta=document.createElement('small');text.textContent=e.text;meta.textContent=[e.role,e.tension!==undefined?Math.round(e.tension*100)+'% tension':'',e.motivation===e.text?'':e.motivation,e.reason,e.thread,['','quiet','clear','life-changing'][e.intensity||2],e.bloom&&e.bloom!=='none'?e.bloom:''].filter(Boolean).join(' · ');row.append(sel,text,meta);if(!readonly){const controls=document.createElement('div');controls.className='event-drama';const role=document.createElement('select');role.setAttribute('aria-label','Story role for '+e.label);for(const value of N.ROLES){const option=document.createElement('option');option.value=value;option.textContent=value;role.append(option);}role.value=e.role||'consequence';role.onchange=()=>{e.role=role.value;};const label=document.createElement('label');label.textContent='Tension ';const output=document.createElement('output');output.textContent=Math.round((e.tension??.35)*100)+'%';const slider=document.createElement('input');slider.type='range';slider.min=0;slider.max=1;slider.step=.05;slider.value=e.tension??.35;slider.setAttribute('aria-label','Tension for '+e.label);slider.oninput=()=>{e.tension=Number(slider.value);output.textContent=Math.round(e.tension*100)+'%';const bar=$('storyAnalysis').querySelectorAll('.tension-arc span')[i];if(bar)bar.style.height=(12+48*e.tension)+'px';};label.append(output,slider);controls.append(role,label);row.append(controls);}box.appendChild(row);});$('growStory').hidden=$('storyNewTreeRow').hidden=!diaryEntries.length||readonly;/* a whole story starts its own tree; a few lines are added to the tree you have */if(diaryEntries.length){$('storyNewTree').checked=startingTree||!!D.exampleFor($('storyText').value)||diaryEntries.length>=5||design.nodes.length<=1||[M.sample().title,...EXAMPLES.map(x=>x.plan.title)].includes(design.title);newTreeHint();}$('growStory').textContent=`Grow my tree · ${diaryEntries.length} moment${diaryEntries.length===1?'':'s'}`;if(diaryEntries.length&&!readonly)$('storyNewTreeRow').scrollIntoView({block:'start',behavior:window.DodonaUI?.reduced()?'instant':'smooth'});}
function offlineRead(text){const s=D.story(text);diaryEntries=s.entries;storyPlan=s.plan;tellerPlan();renderEntries();}
// When the tree is being made for a person, the picture style and music they like become the starting choices.
function tellerPlan(){const t=resident?.person;if(!t||!storyPlan)return;if(M.STYLES[t.style])storyPlan.scene={...storyPlan.scene,style:t.style};if(t.music==='solo'||Mu.ENSEMBLES[t.music])setEnsemble(storyPlan.music||(storyPlan.music={}),t.music);}
// Where they are from and a few words about them help the AI reader choose the scene and music.
function tellerAbout(){const t=resident?.person;return t&&[t.from&&`From: ${t.from}.`,t.background&&`About them: ${t.background}`].filter(Boolean).join(' ')||undefined;}
// A new tree takes the kind the reader chose for the story. Moments added to a tree you have leave its kind alone, so the chooser then shows that kind; choosing another there changes the tree.
function newTreeHint(){const fresh=$('storyNewTree').checked,made=id=>document.getElementById(id),/* these three are made with the story's entries */sel=made('storyTree');const form=made('storyForm');if(form&&!storyPlan.formEdited)form.value=(fresh?storyPlan:design).form||'natural';const stage=made('storyStage');if(stage&&!storyPlan.stageEdited)stageOptions(stage,fresh?{nodes:diaryEntries,stage:storyPlan.stage}:design);
 if(sel&&storyPlan&&storyPlan.treeBy!=='you'){const kind=fresh?storyPlan.tree:design.tree;sel.value=kind;made('storyTreeWhy').textContent=fresh?storyPlan.treeReason||M.TREES[kind].meaning:'';made('storyTreeIcon').replaceChildren(leafIcon(M.TREES[kind].leaf));}
 $('storyNewTreeRow').querySelector('small').textContent=!fresh?'Adds these moments to the tree you have':
  '';}
$('storyNewTree').onchange=newTreeHint;
function grow(entries,quiet=false){startingTree=false;const fresh=$('storyNewTree').checked,was=design.tree;if(fresh){checkpoint();design=M.plant(storyPlan);selected=null;attachment=null;}
 if(!fresh)checkpoint();const start=placement('growth')||M.reopen(design);if(!start){toast('Every path has ended. Select a growing block to continue from it.');return;}const {count,last,at,cut}=M.grow(design,entries,start);
 // Added to a tree you already have, the moments leave its kind alone unless you chose another in the story panel.
 if(!fresh&&storyPlan?.formEdited)design.form=storyPlan.form;
 if(!fresh&&storyPlan?.stageEdited)setStage(design,storyPlan.stage||'auto');
 if(!fresh&&storyPlan?.treeBy==='you'&&M.TREES[storyPlan.tree]){design.tree=storyPlan.tree;design.treeBy='you';if(design.tree!==was)M.arrange(design,design.nodes.map(n=>n.id));}
 if(!fresh&&storyPlan?.music?.ensembleBy==='you'){
  setEnsemble(design.music,ensembleValue(storyPlan.music));
  if(!design.music.ensemble)delete design.music.ensembleBy;
 }
 selected=null;attachment=null;dirty();updateAll();diaryEntries=[];renderEntries();/* the story stays in its box beside the tree it grew into */if(!quiet)toast(cut?`${count} of ${entries.length} moments added. Limit of 48 blocks.`:`${count} moment${count===1?'':'s'} added.`);}
$('growStory').onclick=()=>{
 grow(diaryEntries);
 if(matchMedia('(max-width:900px)').matches)window.scrollTo({top:0,behavior:window.DodonaUI?.reduced()?'instant':'smooth'});
};
// Examples: a story, how it was read, its tree and its music, loaded in one step and needing no AI key.
function loadExample(ex,first=false){
 startingTree=false;
 stopPlay();
 $('storyText').value=ex.text;
 storyNote();
 const reading=D.story(ex.text);
 storyPlan=reading.plan;
 $('storyNewTree').checked=true;
 grow(reading.entries,true);
 diaryEntries=reading.entries;
 renderEntries(true);
 diaryEntries=[];
 if(first){history.length=0;$('undo').disabled=true;markSaved();}
}
$('storyText').addEventListener('input',dirty);
// ---- Arduino: live wind in over Web Serial, flap commands out while the score plays ----
function arduinoPlan(){return A.plan(design,layout,score,i=>M.resonance(i,design));}
function updateFlaps(){flapPlan=arduinoPlan();$('flapList').replaceChildren();flapPlan.flaps.forEach((f,i)=>{const row=document.createElement('div');row.className='leaf-row';const t=document.createElement('strong');t.textContent=`${f.pin} · servo ${i+1}`;const v=document.createElement('span');v.textContent=`${f.label} · ${f.note}`;const dial=document.createElement('i');dial.className='servo';dial.hidden=true;row.append(t,v,dial);$('flapList').appendChild(row);});if(sim)startSim();if(!flapPlan.flaps.length){const p=document.createElement('p');p.className='hint';p.textContent='Add a Voice leaf to give the Arduino a flap to play.';$('flapList').appendChild(p);}}
function sendLine(t){if(board)board.writer.write(new TextEncoder().encode(t+'\n')).catch(()=>{});}
// ---- The simulated board. It runs the sketch's own program (A.board, checked against the compiled sketch in the tests) on the wind set in the app: the anemometer's switch closes as often as that wind would close it,
// the vane reads its bearing, and the app talks to it over the same lines as a real board. Each flap's servo takes time to turn, as a real one does; a closed flap silences its leaf.
let sim=null;const flapOpen=new Map(),SERVO_DEG_PER_S=500;
function stopSim(){if(!sim)return;clearInterval(sim.timer);sim=null;flapOpen.clear();if(board?.virtual){board=null;lastMask=-1;}$('simBoard').setAttribute('aria-pressed',false);$('simBoard').textContent='Simulate board';document.querySelectorAll('#flapList .servo').forEach(e=>e.hidden=true);$('boardStatus').textContent='Simulation stopped.';}
function startSim(){if(sim)clearInterval(sim.timer);const plan=flapPlan,vb=A.board(plan,{print:line=>onBoardLine(line)}),dials=[...document.querySelectorAll('#flapList .servo')];dials.forEach(e=>e.hidden=false);
 sim={vb,plan,now:0,phase:0,last:performance.now(),angle:plan.flaps.map(()=>A.FW.CLOSED_DEG),timer:setInterval(()=>{const t=performance.now(),steps=Math.min(200,Math.round(t-sim.last));sim.last=t;const w=windAt(t/1000),hz=A.pulseHz(w.speed);vb.vane(((270-design.wind.direction)%360+360)%360);
   for(let i=0;i<steps;i++){sim.now++;sim.phase+=hz/1000;while(sim.phase>=1){sim.phase-=1;vb.pulse(sim.now*1000);}vb.loop(sim.now);}
   plan.flaps.forEach((f,i)=>{const want=vb.state.angles[i]??A.FW.CLOSED_DEG,d=want-sim.angle[i],by=SERVO_DEG_PER_S*steps/1000;sim.angle[i]+=Math.abs(d)<=by?d:Math.sign(d)*by;const k=(sim.angle[i]-A.FW.CLOSED_DEG)/(A.FW.OPEN_DEG-A.FW.CLOSED_DEG);flapOpen.set(f.id,k);if(dials[i]){dials[i].style.setProperty('--deg',sim.angle[i].toFixed(0));dials[i].classList.toggle('open',k>.5);}});
   const S=vb.state;$('boardStatus').textContent=`Simulated board · it measures ${S.windSpeed.toFixed(1)} m/s · `+(S.live?'following the app as it plays':S.playing?`playing the score by itself, bar ${Math.floor(S.eighth/8)+1} of ${plan.barMs.length-1}`:`waiting for ${A.FW.WIND_START_MS} m/s`)+(plan.flaps.length?'':' · no Voice leaves, so no flaps');},25)};
 board={virtual:true,writer:{write:bytes=>{vb.serial(new TextDecoder().decode(bytes).trim());return Promise.resolve();}}};lastMask=-1;sendLine('?');$('simBoard').setAttribute('aria-pressed',true);$('simBoard').textContent='Stop simulation';}
$('simBoard').onclick=async()=>{if(sim){stopSim();return;}if(board)await disconnectBoard();startSim();if(!listening)toast('Simulating the board. Select Print and Hear wind. A bud sounds while its flap is open.');};
function sendMask(mask){if(board&&mask!==lastMask){lastMask=mask;sendLine('F '+mask);}}
const COMPASS=['N','NE','E','SE','S','SW','W','NW'];
function onBoardLine(line){let m;try{m=JSON.parse(line);}catch{return;}
 if(m.board&&board?.virtual)return;
 if(m.board){$('boardStatus').textContent=`Connected: Dodona sketch with ${m.flaps} flap${m.flaps===1?'':'s'}.`+(m.flaps!==flapPlan.flaps.length?' This tree has a different number of leaves; download the Arduino kit and upload it again.':'');return;}
 if(!m.wind)return;const speed=Math.max(0,Number(m.wind.speed)||0),from=Number(m.wind.dir)||0;
 // the vane reports where wind comes from (0 = north); the drawing's flow angle is where it goes (0 = rightward)
 if(!board?.virtual){design.wind.speed=M.clamp(Math.round(speed*10)/10,0,14);design.wind.direction=((Math.round(270-from)%360)+360)%360;updateWindControls();}
 if(!board?.virtual)$('boardStatus').textContent=`Live wind: ${speed.toFixed(1)} m/s from the ${COMPASS[Math.round(from/45)%8]}`+(playback?' · playing':speed<3?' · waiting for 3 m/s':'');
 if($('windStarts').checked&&!playback&&speed>=3&&score.measures){autoPlayed=true;play();}
 if(autoPlayed&&playback&&speed<1){if(!calmSince)calmSince=Date.now();else if(Date.now()-calmSince>8000){calmSince=0;stopPlay();}}else calmSince=0;}
async function readBoard(b){const decoder=new TextDecoderStream();b.closed=b.port.readable.pipeTo(decoder.writable).catch(()=>{});b.reader=decoder.readable.getReader();let buf='';
 try{for(;;){const {value,done}=await b.reader.read();if(done)break;buf+=value;let i;while((i=buf.indexOf('\n'))>=0){onBoardLine(buf.slice(0,i).trim());buf=buf.slice(i+1);}if(buf.length>2000)buf='';}}catch{}finally{if(board===b)disconnectBoard('Board disconnected.');}}
async function disconnectBoard(message='Not connected.'){const b=board;board=null;lastMask=-1;if(!b)return;try{await b.reader?.cancel();await b.closed;b.writer.releaseLock();await b.port.close();}catch{}$('connectBoard').textContent='Connect board';$('boardStatus').textContent=message;}
$('connectBoard').onclick=async()=>{if(sim)stopSim();if(board){await disconnectBoard();return;}if(!('serial' in navigator)){toast('Connecting a board needs Chrome or Edge on a computer (Web Serial).');return;}
 try{const port=await navigator.serial.requestPort();await port.open({baudRate:115200});board={port,writer:port.writable.getWriter()};$('connectBoard').textContent='Disconnect';$('boardStatus').textContent='Connected. Waiting for the board…';readBoard(board);sendLine('?');context();}catch(e){board=null;if(e.name!=='NotFoundError')toast('Could not connect: '+e.message);}};
// The kit also holds the two printed parts of a flap: the mount that carries a servo on a leaf's tube, and the paddle for the servo's arm.
function flapParts(){const G=TreeMesh,K=M.scaleOf(design),P=design.print,out=[];if(!design.nodes.some(n=>n.type==='leaf'))return out;for(const [name,f]of [['servo-mount',G.servoMountField(P.bore/2+P.wall,P.clearance)],['flap-paddle',G.flapPaddleField(P.bore)]]){const m=G.mesh(f,.7);if(G.check(m).closed)out.push({name:name+'.stl',data:G.stl(m,name)});}return out;}
$('arduinoKit').onclick=()=>{const plan=arduinoPlan(),parts=flapParts();download(TreeMesh.zip([...A.kit(plan),...parts]),'life-tree-arduino-kit.zip','application/zip');toast(`Arduino kit: sketch, wiring diagram, step-by-step instructions${parts.length?' and the printed flap parts (print '+plan.flaps.length+' of each)':''}.`);};
$('viewWiring').onclick=()=>{const url=URL.createObjectURL(new Blob([A.wiring(arduinoPlan())],{type:'image/svg+xml'}));window.open(url,'_blank','noopener');setTimeout(()=>URL.revokeObjectURL(url),60000);};
// AI readers live behind the local server (keys stay in .env); offline keywords always work.
let serverUp=false;
function storyNote(){
 const text=$('storyText').value,example=D.exampleFor(text);
 if(example){
  $('readerNote').textContent='';
  return;
 }
 const r=$('storyReader').value,n=text.trim().length;$('readerNote').textContent=(r==='offline'?'':`${$('storyReader').selectedOptions[0]?.title||''} Your story is sent to an outside AI service to be read.`.trim())+(n>36000?' Only the first 36,000 characters are read.':'');}
$('storyReader').onchange=storyNote;$('storyText').addEventListener('input',()=>{clearReading();storyNote();});storyNote();
fetch('/api/readers').then(r=>r.ok?r.json():Promise.reject()).then(list=>{serverUp=true;for(const r of list){const o=document.createElement('option');o.value=r.id;o.textContent=r.ready?r.label:r.locked?`${r.label} · helpers only`:`${r.label} · not set up`;o.title=r.about||'';o.disabled=!r.ready;$('storyReader').appendChild(o);}const first=list.find(r=>r.ready);if(first)$('storyReader').value=first.id;storyNote();}).catch(()=>{});
// Upload a story: plain text, Markdown or a Word .docx, unzipped here in the browser.
async function docxText(buf){const v=new DataView(buf),td=new TextDecoder();let end=buf.byteLength-22;while(end>=0&&v.getUint32(end,true)!==0x06054b50)end--;if(end<0)throw Error('This does not look like a Word .docx file.');
 let p=v.getUint32(end+16,true);const count=v.getUint16(end+10,true);
 for(let i=0;i<count;i++){const method=v.getUint16(p+10,true),size=v.getUint32(p+20,true),nameLen=v.getUint16(p+28,true),local=v.getUint32(p+42,true),name=td.decode(new Uint8Array(buf,p+46,nameLen));
  if(name==='word/document.xml'){const data=new Uint8Array(buf,local+30+v.getUint16(local+26,true)+v.getUint16(local+28,true),size),xml=method===0?td.decode(data):await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
   return xml.replace(/<w:tab\/>/g,' ').replace(/<w:br[^>]*\/>/g,'\n').replace(/<\/w:p>/g,'\n').replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&').replace(/\n{3,}/g,'\n\n').trim();}
  p+=46+nameLen+v.getUint16(p+30,true)+v.getUint16(p+32,true);}
 throw Error('No text was found in this Word file.');}
async function loadStoryFile(f){if(!f)return;try{const name=f.name.toLowerCase();if(!/\.(txt|md|markdown|docx)$/.test(name))throw Error('Use a .txt, .md or .docx file. For a PDF, copy its text and paste it here.');if(f.size>4e6)throw Error('This file is too large. Use one under 4 MB.');
  const text=(name.endsWith('.docx')?await docxText(await f.arrayBuffer()):await f.text()).trim();if(!text)throw Error('That file has no text.');const box=$('storyText');box.value=(box.value.trim()?box.value.trim()+'\n\n':'')+text;box.dispatchEvent(new Event('input'));toast(`Added ${f.name}. Press Read my story.`);}catch(e){toast(e.message);}}
$('storyUpload').onclick=()=>$('storyFile').click();$('storyFile').onchange=()=>{loadStoryFile($('storyFile').files[0]);$('storyFile').value='';};
{const box=$('storyText');box.addEventListener('dragover',e=>{e.preventDefault();box.classList.add('dropping');});box.addEventListener('dragleave',()=>box.classList.remove('dropping'));box.addEventListener('drop',e=>{box.classList.remove('dropping');const f=e.dataTransfer?.files[0];if(f){e.preventDefault();loadStoryFile(f);}});}
$('readStory').onclick=async()=>{const text=$('storyText').value,reader=$('storyReader').value,button=$('readStory');if(!text.trim()){toast('Write or speak a few sentences first.');return;}if(reader==='offline'||D.exampleFor(text)){offlineRead(text);return;}
 button.disabled=true;button.textContent='Reading…';try{const res=await fetch('/api/read',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text:text.slice(0,36000),reader,about:tellerAbout()})}),data=await res.json();if($('storyText').value!==text)return;if(!res.ok)throw Error(data.error||'Reading failed.');diaryEntries=data.entries;storyPlan={form:M.isBonsai(text)?'bonsai':'natural',analysis:N.normalize(data.analysis,text)||N.offline(text,data.entries).analysis,title:data.title,scene:{...D.chooseScene(text),...data.scene},music:{...data.music,ensemble:data.music?.ensemble||D.chooseEnsemble(text)||undefined},...(M.TREES[data.tree]?{tree:data.tree,treeReason:data.treeReason||''}:D.chooseTree(text,diaryEntries))};if(data.music?.mood)toast(`Music: ${Mu.keyName(data.music.key||score.key)}, ${data.music.mood}${Mu.ENSEMBLES[storyPlan.music.ensemble]?', for '+Mu.ENSEMBLES[storyPlan.music.ensemble].name.toLowerCase():''}`);if(!diaryEntries.length)toast('The reader found no events. Try a few more sentences.');tellerPlan();renderEntries();}
 catch(e){if($('storyText').value!==text)return;toast(e.message+' Used the offline reader instead.');offlineRead(text);}finally{button.disabled=false;button.textContent='Read my story';}};
// Stopped-pipe voice (from Tube Chord Lab): odd harmonics only, a breath-noise onset, slow release.
function blow(f,when,dur){const ac=context(),out=ac.createGain(),lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=f*7;out.gain.value=0;out.connect(lp);lp.connect(ac.destination);let n=0;for(let h=1;h<=9;h+=2){const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f*h;o.detune.value=(Math.random()-.5)*6;g.gain.value=Math.pow(1/h,1.2);o.connect(g);g.connect(out);o.start(when);o.stop(when+dur+1.5);n++;}
 const nb=ac.createBuffer(1,ac.sampleRate*.4,ac.sampleRate),dat=nb.getChannelData(0);for(let k=0;k<dat.length;k++)dat[k]=(Math.random()*2-1)*Math.exp(-k/(ac.sampleRate*.08));const ns=ac.createBufferSource(),nf=ac.createBiquadFilter(),ng=ac.createGain();ns.buffer=nb;nf.type='bandpass';nf.frequency.value=f;nf.Q.value=12;ng.gain.value=.6;ns.connect(nf);nf.connect(ng);ng.connect(out);ns.start(when);
 const amp=.22/Math.sqrt(n);out.gain.setValueAtTime(0,when);out.gain.linearRampToValueAtTime(amp,when+.06);out.gain.setTargetAtTime(amp*.8,when+.1,.3);out.gain.setTargetAtTime(0,when+dur,.25);}
function soundLeaves(gap){const ac=context(),t=ac.currentTime+.03,leaves=[...layout.values()].filter(i=>i.node.type==='leaf');if(!leaves.length){toast('Attach a Voice leaf first.');return;}leaves.forEach((item,k)=>blow(M.resonance(item,design)*2**design.octave,t+k*gap,2.4));}
$('soundChord').onclick=()=>soundLeaves(0);$('strumChord').onclick=()=>soundLeaves(.22);
$('airTemp').onchange=()=>{const v=Number($('airTemp').value);if(!Number.isFinite(v)||v<-10||v>45){$('airTemp').value=design.temp;toast('Use a temperature between -10 and 45 °C.');return;}checkpoint();design.temp=v;dirty();updateAll(false);};
// ---- Shell: the stage's three views, the score sheet and small control behaviours ----
function refit(){
 draw(true);
 if(stageView==='scene')window.LifeTree.refit?.();
 if(stageView==='print')window.LifeTree.fitPrint?.();
}
function setView(next){
 if(next==='scene'&&window.LifeTree?.sceneError)next='plan';
 if(next!=='scene')closeGuide();
 const printing=next==='print',wasPrint=stageView==='print';
 if(printing&&!wasPrint&&playback&&!sim)stopPlay();
 if(wasPrint&&!printing){setListening(false);leafLevel.clear();}
 stageView=next;
 document.querySelectorAll('[data-view]').forEach(b=>{
  const on=b.dataset.view===next;
  b.classList.toggle('chosen',on);b.setAttribute('aria-pressed',on);
 });
 $('stage3d').hidden=next!=='scene';
 $('printStage').hidden=$('windPanel').hidden=$('windTransport').hidden=!printing;
 $('playStory').closest('.transport').hidden=printing;
 document.body.classList.toggle('printing',printing);
 syncPrint();
 document.querySelector('.canvas-wrap').classList.toggle('scene-view',next==='scene');
 if(printing!==wasPrint){
  $('libraryHeading').closest('.dock').scrollTop=0;
  setScore(!printing&&!!scoreFor[mode]);
  syncSegs();
 }
 if(next==='plan')draw(true);
}
function openPrint(){
 viewFor.print='print';
 if(mode==='print')setView('print');else setMode('print');
}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{
 if(b.dataset.view==='print')return openPrint();
 viewFor[mode]=b.dataset.view;setView(b.dataset.view);
};
$('openPrint').onclick=()=>{openPrint();if(design.print.shape!=='wind')$('printChooser').querySelector('[data-shape="wind"]').click();};
function musicPanel(open){
 $('listenPanel').hidden=!open;$('toggleMusic').setAttribute('aria-expanded',String(open));
 $('toggleMusic').classList.toggle('primary',open);
}
$('toggleMusic').onclick=()=>musicPanel($('listenPanel').hidden);
function setScore(open){if(!open){if(exportOptions.matches(':popover-open'))exportOptions.hidePopover();expandPage(false);musicPanel(false);}page.dataset.open=open;
 if(open&&!scoreVisual&&!viewer)renderScore();
 $('scoreToggle').setAttribute('aria-expanded',open);$('scoreToggle').classList.toggle('chosen',open);refit();}
$('scoreToggle').onclick=()=>{scoreFor[mode]=$('scoreWrap').dataset.open!=='true';setScore(scoreFor[mode]);};$('scoreClose').onclick=()=>{scoreFor[mode]=false;setScore(false);};
// Slide each segmented control's thumb under its chosen button, and fill each slider up to its thumb.
function syncSegs(){for(const s of document.querySelectorAll('.seg')){const b=s.querySelector('.chosen');s.style.setProperty('--seg-on',b?1:0);if(b){s.style.setProperty('--seg-x',b.offsetLeft+'px');s.style.setProperty('--seg-w',b.offsetWidth+'px');}}}
{const watch=new MutationObserver(syncSegs);for(const s of document.querySelectorAll('.seg'))watch.observe(s,{subtree:true,attributes:true,attributeFilter:['class']});document.fonts?.ready.then(syncSegs);}
function fillRanges(){for(const r of document.querySelectorAll('input[type=range]'))r.style.setProperty('--p',(r.value-r.min)/(r.max-r.min)*100+'%');}
document.addEventListener('input',e=>{if(e.target.type==='range')fillRanges();});
let resizing=0;addEventListener('resize',()=>{cancelAnimationFrame(resizing);resizing=requestAnimationFrame(()=>{draw(true);syncSegs();});});
// Assembly guide: every part of the kit going on in order, in the 3D view. One number, guide.pos, poses every part (scene3d.js),
// so the steps can be played, stepped and scrubbed: forward to assemble, backward to take apart. Step i runs while pos goes from i to i+1.
// The idea of a model you take apart, posed from one input, comes from elvarofficial/teardown (MIT).
const guide={on:false,pos:0,at:0,to:0,rate:0,playing:false,apart:false,explode:false,steps:[],focus:null},stillMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
let guideRaf=0,guideLast=0,guideShown='';
function guideIndex(){const N=guide.steps.length;return Math.min(N-1,Math.max(0,guide.apart?Math.floor(guide.pos):Math.ceil(guide.pos)-1));}
function renderGuide(){const N=guide.steps.length,i=guideIndex(),step=guide.steps[i],moving=guide.pos!==guide.to,intro=guide.explode&&!moving&&guide.pos>=N,done=!intro&&!moving&&(guide.apart?guide.pos<=0:guide.pos>=N),whole=intro||done||!step;
 guide.focus=whole?null:step.kind==='block'?step.id:step.kind==='flap'?step.at:step.kind==='base'||step.kind==='bench'||step.kind==='wire'?'base':null;$('guideScrub').max=N;$('guideScrub').value=guide.apart?N-guide.pos:guide.pos;fillRanges();
 $('guidePlay').classList.toggle('active',guide.playing);$('guidePlayLabel').textContent=guide.playing?'Pause':'Play';
 const key=[i,guide.apart,intro,done,N].join();if(key===guideShown)return;guideShown=key;
 const lines=intro?[`Every part of the kit, pulled apart at its joints. Press Play to watch it ${guide.apart?'come apart from the tips down':'go together from the base up'}, or step through it.`]:done?[guide.apart?'Every part is back on the table. Glued halves stay glued.':'Every part is on. Check that each clip is snapped over both flanges.']:guide.apart?step.undo:step.lines;
 $('guideCount').textContent=intro?'The whole kit':done?'Done':guide.apart?`Taking apart · step ${N-i} of ${N}`:`Step ${i+1} of ${N}`;$('guideTitle').textContent=intro?design.title:done?(guide.apart?'The tree is apart':'The tree is assembled'):step.title;
 $('guideLines').replaceChildren(...lines.map(t=>Object.assign(document.createElement('li'),{textContent:t})));$('guideLines').classList.toggle('plain',whole);}
// guide.at is the moving position. With reduced motion the parts do not slide: pos waits and then lands on each whole step.
function guideTick(now){guideRaf=0;if(!guide.on)return;const dt=Math.min(.05,(now-guideLast)/1000);guideLast=now;const d=guide.to-guide.at,by=guide.rate*dt;
 if(Math.abs(d)<=by||stillMotion&&!guide.playing){guide.at=guide.pos=guide.to;guide.playing=false;}else{guide.at+=Math.sign(d)*by;guide.pos=!stillMotion?guide.at:d>0?Math.floor(guide.at):Math.ceil(guide.at);guideRaf=requestAnimationFrame(guideTick);}renderGuide();}
function guideGo(to,rate){guide.to=Math.min(guide.steps.length,Math.max(0,to));guide.rate=rate;guideLast=performance.now();if(!guideRaf)guideRaf=requestAnimationFrame(guideTick);}
// Next and Previous follow the chosen direction: when taking apart, Next takes the next part off.
function guideStepBy(n){guide.playing=false;guide.explode=false;$('guideExplode').setAttribute('aria-pressed',false);const fwd=guide.apart?-n:n,e=1e-6;guideGo(fwd>0?Math.floor(guide.pos+e)+1:Math.ceil(guide.pos-e)-1,n>0?.8:2.2);}
function setGuideWay(apart){guide.apart=apart;guide.playing=false;guide.to=guide.at=guide.pos;$('guideBuild').classList.toggle('chosen',!apart);$('guideApart').classList.toggle('chosen',apart);$('guideBuild').setAttribute('aria-pressed',!apart);$('guideApart').setAttribute('aria-pressed',apart);guideShown='';renderGuide();}
// The guide puts the printed tree together first; if it has Voice leaves, the board, its sensors and a flap for each leaf follow.
function guideSteps(){const printed=M.assembly(design,layout);return design.nodes.some(n=>n.type==='leaf')?[...printed,...A.steps(arduinoPlan())]:printed;}
function openGuide(){if(window.LifeTree.sceneError){toast(window.LifeTree.sceneError);return;}if(!design.nodes.length){toast('Build a tree first; the guide shows how its parts go together.');return;}
 stopPlay();setScore(false);viewFor.print='scene';setView('scene');guide.steps=guideSteps();Object.assign(guide,{on:true,pos:guide.steps.length,at:guide.steps.length,to:guide.steps.length,playing:false,explode:true});guideShown='';
 $('guide').dataset.open=true;document.body.classList.add('guiding');$('guideExplode').setAttribute('aria-pressed',true);setGuideWay(false);}
function closeGuide(){if(!guide.on)return;guide.on=guide.playing=false;cancelAnimationFrame(guideRaf);guideRaf=0;$('guide').dataset.open=false;document.body.classList.remove('guiding');}
$('openGuide').onclick=openGuide;$('guideClose').onclick=closeGuide;$('guideNext').onclick=()=>guideStepBy(1);$('guidePrev').onclick=()=>guideStepBy(-1);$('guideBuild').onclick=()=>setGuideWay(false);$('guideApart').onclick=()=>setGuideWay(true);
$('guidePlay').onclick=()=>{const N=guide.steps.length,e=1e-6;if(guide.playing){guide.playing=false;guideGo(guide.apart?Math.floor(guide.pos+e):Math.ceil(guide.pos-e),guide.rate);return;}
 guide.explode=false;$('guideExplode').setAttribute('aria-pressed',false);if(guide.apart?guide.pos<=0:guide.pos>=N)guide.pos=guide.at=guide.apart?N:0;guide.playing=true;guideGo(guide.apart?0:N,.27);renderGuide();};
$('guideScrub').oninput=()=>{const v=+$('guideScrub').value;guide.playing=false;guide.explode=false;$('guideExplode').setAttribute('aria-pressed',false);guide.pos=guide.at=guide.to=guide.apart?guide.steps.length-v:v;renderGuide();};
$('guideExplode').onclick=()=>{guide.explode=!guide.explode;$('guideExplode').setAttribute('aria-pressed',guide.explode);guideShown='';renderGuide();};
// What the 3D stage (scene3d.js, an ES module that loads after this script) reads and calls.
setTimeout(()=>{kindToast=true;},1500);
// Preview in this document. Keep unsaved edits, undo and playback private
// to this tab, even for a helper working on a shared design.
let editorLabels=showKinds,editorView='scene',editorMode='story';
function switchWorkspace(next){
 if(saving||viewer===next||(!next&&sharedId!==null&&!resident))return;
 const keyboard=$(next?'viewMode':'editMode').matches(':focus-visible');
 if(next){
  editorLabels=showKinds;editorView=stageView;editorMode=mode;
  closeGuide();choose(null);setMode('story');setScore(false);
  updateViewerStory();
  $('editMode').hidden=false;
 }else{
  window.LifeTree.walker?.exit();
  if($('pauseMenu').open)$('pauseMenu').close();
  $('reading').hidePopover?.();
 }
 viewer=next;
 $('treeTitle').readOnly=viewer;
 syncExit();
 document.documentElement.dataset.page=viewer?'viewer':'editor';
 const query=location.search||(!viewer&&!savedId&&exampleId===null&&sourceExample?'?example='+encodeURIComponent(sourceExample):'');
 window.history.replaceState(null,'',(viewer?'/viewer':'/editor')+query);
 document.title=viewer?'Dodona · Viewer':'Dodona';
 $('tree').inert=viewer;
 showKinds=viewer?false:editorLabels;syncKinds();
 dispatchEvent(new Event('dodona-mode'));
 if(!viewer)setMode(editorMode);
 setView(viewer?'scene':editorView);
 if(!viewer)setScore(stageView!=='print'&&scoreFor[mode]);
 window.scrollTo(0,0);
 requestAnimationFrame(()=>{
  syncSegs();refit();
  if(keyboard)$(viewer?'editMode':'viewMode').focus({preventScroll:true});
 });
}
// Keep the renderer and workspace open when browsing untouched templates.
let browseTemplates;
function switchTemplate(ex){
 syncExit();
 if(saving||$('switchTemplate').hidden||ex.id===sourceExample)return;
 window.LifeTree.walker?.exit();
 closeGuide();
 $('reading').hidePopover?.();
 $('breakdown').open=false;
 sourceExample=ex.id;
 loadExample(ex,true);
 if(viewer)updateViewerStory();
 window.history.replaceState(null,'',(viewer?'/viewer':'/editor')+'?example='+encodeURIComponent(ex.id));
 $('inspectorBody').scrollTop=0;
 requestAnimationFrame(()=>{syncSegs();refit();$('switchTemplate').focus({preventScroll:true});});
}
$('switchTemplate').onclick=()=>{
 syncExit();
 if(saving||$('switchTemplate').hidden)return;
 browseTemplates??=TreeExamplePicker.mount(M,Mu,EXAMPLES,leafIcon,switchTemplate);
 browseTemplates();
};
$('viewMode').onclick=()=>switchWorkspace(true);
$('editMode').onclick=()=>switchWorkspace(false);
function viewerMenu(){
 const walk=window.LifeTree.walker;
 if(walk?.active){walk.pause();return;}
 $('pauseMenu').removeAttribute('data-walk');
 $('pauseTitle').textContent='Viewer settings';
 $('pauseHint').textContent='Adjust graphics, appearance and walking controls.';
 $('resumeWalk').textContent='Return to view';
 $('exitWalk').hidden=true;
 $('pauseMenu').showModal();
}
$('viewerSettings').onclick=viewerMenu;
$('resumeWalk').onclick=()=>{
 if(window.LifeTree.walker?.active)window.LifeTree.walker.resume();
 else $('pauseMenu').close();
};
$('exitWalk').onclick=()=>window.LifeTree.walker?.exit();
window.LifeTree={get printSolid(){return printUI.state;},reportPlacement,budStates,state:()=>({design,layout,selected,attachment,listening,score,kinds:showKinds,scene:sceneNow,flaps:sim?flapOpen:null,playing:playback?playingMeasure:-1,guide:guide.on?guide:null}),look,wind:windAt,levels:leafLevel,pulses,select:choose,get viewer(){return viewer;},setView,insets,refit:null,sceneError:null,
  // Server links must replace the current reading as well as the visible tree.
  open:(saved,story)=>{
   const next=M.validate(saved);
   checkpoint();
   design=next;selected=null;attachment=null;
   diaryEntries=[];storyPlan=null;
   $('storyText').value=typeof story==='string'?story:'';
   storyNote();updateAll();renderEntries(true);
  },
  current:()=>structuredClone(design),story:()=>$('storyText').value,toast
};
function updateViewerStory(){
  $('viewerTitle').textContent=design.title;
  $('viewerStory').textContent=$('storyText').value||design.analysis?.centralIdea||'';
  $('viewReading').hidden=!$('viewerStory').textContent;
}
// Show the same still as the library. A shared link never looks up a local
// design or an example, even if it includes other query parameters.
async function openingPage(item,example){
 const dialog=$('startup');
 if(!dialog.open)return;
 $('startupName').textContent=startingTree?'New tree':design.title||'Untitled';
 $('startupStatus').textContent='Starting 3D…';
 const photo=$('openingPhoto');
 // A missing still or blocked local storage must never hold up the scene.
 const image=item?await library.preview(item).catch(()=>null):null;
 if(!dialog.open)return;
 if(image||example){
  const src=image?URL.createObjectURL(image):'previews/'+example.id+'.webp?v=113';
  dialog.addEventListener('close',()=>{
   if(image)URL.revokeObjectURL(src);
   photo.removeAttribute('src');
  },{once:true});
  photo.src=src;
  const decoded=await photo.decode().then(()=>true,()=>false);
  if(!dialog.open)return;
  if(decoded){photo.hidden=false;return;}
 }
 if(window.DodonaPrint){
  const paper=$('openingPrint');
  window.DodonaPrint(paper,startingTree?null:design);
  paper.hidden=false;
 }
}

// Load only the requested design. In particular a shared visitor must never see the last local tree.
async function startWorkspace(){
 let localPreview,examplePreview;
 try{
  if(viewer){
   showKinds=false;syncKinds();$('tree').inert=true;$('treeTitle').readOnly=true;
   document.title='Dodona · Viewer';
  }
  if(sharedId!==null){
   if(!/^[a-zA-Z0-9_-]{22}$/.test(sharedId))throw Error('This shared link is incomplete.');
   const r=await fetch('/api/trees/'+encodeURIComponent(sharedId));
   if(!r.ok)throw Error('The link is invalid or this tree has been removed.');
   const item=await r.json();
   if(!item.person&&!viewer)throw Error('Sign in as a helper on Home to edit this person’s tree.');
   if(item.person){
    resident={person:item.person};
    $('saveNotice').textContent='Saving updates the shared story for everyone with the link or code.';
   }
   // A tree started for a person before there is a story begins like any new tree.
   if(resident&&!item.design.nodes.length&&!item.story){startingTree=true;seedTree();updateAll();}
   else window.LifeTree.open(item.design,item.story);
  }else if(savedId!==null){
   const item=library.get(savedId);
   if(!item)throw Error('This tree is saved in another browser or has been removed.');
   sourceExample=item.example;
   localPreview=item;
   window.LifeTree.open(item.design,item.story);
  }else if(exampleId||viewer){
   const example=EXAMPLES.find(t=>t.id===(exampleId||'lasttrain'));
   if(!example)throw Error('This example is unavailable.');
   sourceExample=example.id;
   examplePreview=example;
   loadExample(example,true);
  }else{
   startingTree=true;seedTree();updateAll();
   if(params.get('new')==='manual'){
    const pick=()=>$('treeKind').click();
    if($('startup').open)$('startup').addEventListener('close',pick,{once:true});else pick();
   }
  }
  openingPage(localPreview,examplePreview);
  if(viewer){
   $('editMode').hidden=sharedId!==null&&!resident;
   updateViewerStory();
  }
  history.length=0;$('undo').disabled=true;markSaved();
  storyNote();mode=null;setMode('story');fillRanges();syncSegs();requestAnimationFrame(frame);
  return true;
 }catch(e){
  $('startup').close();$('loadReason').textContent=e.message;
  $('loadError').addEventListener('cancel',e=>e.preventDefault());$('loadError').showModal();
  return false;
 }
}
window.LifeTree.ready=startWorkspace();
