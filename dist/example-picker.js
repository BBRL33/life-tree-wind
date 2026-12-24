/* The same story can be found by its setting, season, weather, ensemble or lead. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.TreeExamplePicker=api;
})(typeof self!=='undefined'?self:this,function(){
'use strict';
const modes={
 instrument:['Instrument','Lead instruments & ensembles','music'],
 location:['Location','Regions, places & variations','map'],
 weather:['Weather','From clear skies to sandstorms','wind'],
 season:['Season','Spring blossoms to winter snow','leaf']
};
const covers={instrument:'lasttrain',location:'falls',weather:'aurora-detail',season:'orchard-detail'};
const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’‘]/g,"'");
function catalog(M,Mu,examples){
 const regions=new Map(Object.entries(M.DISTRICTS).flatMap(([name,ids])=>ids.map(id=>[id,name])));
 return examples.map(ex=>{
  const tree=M.plant(ex.plan),species=M.TREES[tree.tree];
  let music;
  if(tree.music.ensemble==='piano'){
   // The additional pianist depends on the notes played simultaneously.
   M.grow(tree,ex.entries,{node:null,port:0});
   music=Mu.score(tree,M.leafSteps(M.layout(tree)));
  }else{
   tree.nodes=ex.entries.map(e=>({...e,note:e.text}));
   music=Mu.settings(tree);
  }
  const scene=M.sceneOf(tree),place=M.PLACES[scene.place].name.split(' · ')[0],region=regions.get(scene.place);
  const band=Mu.instrumentation(music),ensemble=music.ensemble==='piano'?band:Mu.ENSEMBLES[music.ensemble].name;
  const instrument=Mu.leadName(music).replace(/^Violins$/,'Violin');
  const season=M.SEASONS[scene.season].name,weather=M.WEATHER[scene.weather].name;
  const kind=species.name+(tree.form==='bonsai'?' bonsai':''),age=M.STAGES[M.growthStage(tree)];
  const setting=M.VARIANTS[scene.place][scene.variant];
  const words=clean([ex.name,ex.blurb,place,setting,region,kind,tree.tree,age,band,ensemble,instrument,season,weather,
   M.TIMES[scene.time].name,M.STYLES[scene.style].name,Mu.keyName(music.key),ex.text].join(' '));
  return {ex,scene,place,region,setting,instrument,ensemble,band,weather,season,kind,age,words,leaf:species.leaf};
 });
}
function search(rows,query){
 const words=clean(query).trim().split(/\s+/);
 return rows.filter(row=>words.every(w=>row.words.includes(w)));
}
function byPlace(rows){
 const places=new Map();
 for(const row of rows){
  if(!places.has(row.scene.place))places.set(row.scene.place,[]);
  places.get(row.scene.place).push(row);
 }
 return places;
}
function groups(M,rows,path){
 const [mode,region]=path;
 if(!mode)return Object.entries(modes).map(([id,[name,description,icon]])=>({id,name,description,icon}));
 const by=(key,labels,section,icon)=>labels.map(name=>{
  const matches=rows.filter(r=>r[key]===name);
  const description=key==='region'?[...new Set(matches.map(r=>r.place))].sort().slice(0,3).join(' · '):
   matches.length===1?matches[0].ex.name:matches.length+' stories';
  return {id:name,name,description,icon,section,rows:matches};
 }).filter(item=>item.rows.length);
 if(mode==='location'&&!region)return by('region',Object.keys(M.DISTRICTS),'Choose a region','map');
 if(mode==='instrument'&&!region){
  const labels=key=>[...new Set(rows.map(r=>r[key]))].sort((a,b)=>a.localeCompare(b));
  return [...by('ensemble',labels('ensemble'),'Ensembles & solo','list-music'),
   ...by('instrument',labels('instrument'),'Lead instruments','music')];
 }
 if((mode==='weather'||mode==='season')&&!region){
  const options=mode==='weather'?M.WEATHER:M.SEASONS;
  return by(mode,Object.values(options).map(v=>v.name),mode==='weather'?'Choose the weather':'Choose a season',modes[mode][2]);
 }
 return [];
}
function mount(M,Mu,examples,leafIcon,select){
 // One dialog for Home, the editor and the viewer. Story content is added as text below.
 if(!document.getElementById('exampleDialog'))document.body.insertAdjacentHTML('beforeend',`
<dialog id="exampleDialog" class="glass example-dialog" aria-labelledby="exampleHeading">
<header><h2 id="exampleHeading">Choose a story</h2><button type="button" class="btn small" id="closeExamples">Close</button></header>
<div class="example-filters">
 <label class="example-search">
  <svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.75"/><path d="m16 16 5 5"/></svg>
  <input id="exampleSearch" type="search" placeholder="Search examples" aria-label="Search stories, trees, locations or instruments">
 </label>
 <button type="button" class="btn" id="exampleAll"><svg class="ic" aria-hidden="true"><use href="#i-list-music"/></svg>All stories</button>
</div>
<nav class="example-trail" id="exampleTrail" aria-label="Example categories" hidden></nav>
<p id="exampleCount" class="hint" aria-live="polite"></p>
<div class="examples" id="examples"></div>
</dialog>
`);
 const $=id=>document.getElementById(id),dialog=$('exampleDialog'),field=$('exampleSearch'),trail=$('exampleTrail'),
  list=$('examples'),count=$('exampleCount'),all=$('exampleAll');
 const el=(tag,cls,text)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!==undefined)node.textContent=text;
  if(tag==='button')node.type='button';
  return node;
 };
 function icon(name){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
  svg.setAttribute('class','ic');svg.setAttribute('aria-hidden','true');
  use.setAttribute('href','#i-'+name);svg.append(use);return svg;
 }
 let rows,path=[];
 function step(depth){
  path=path.slice(0,depth);field.value='';render(true);
 }
 function choose(item){
  path.push(item);field.value='';render(true);
 }
 // A scene choice points to an entire reading. Keep the disclosure in the
 // scrolling grid so even the longest list is reachable on a small screen.
 function card(initial,choices){
  const wrap=el('article','example'),where=el('span','example-place');
  const title=el('strong','example-title'),summary=el('span','example-summary');
  const tree=el('small'),music=el('span','example-music'),sky=el('span','example-sky');
  const open=el('button','example-open','Open story'),label=el('span','example-current');
  const options=[];
  title.setAttribute('aria-live','polite');
  open.append(icon('play'));
  const preview=el('button','example-preview'),photo=el('img');
  preview.tabIndex=-1;photo.loading='lazy';photo.decoding='async';
  preview.append(photo);preview.onclick=()=>open.click();wrap.append(preview,where);
  function show(r){
   photo.src='previews/'+r.ex.id+'.webp?v=102';
   photo.alt=r.kind+' in '+r.setting+' · '+r.weather;
   preview.setAttribute('aria-label','Open '+r.ex.name);
   where.textContent=r.place;where.prepend(leafIcon(r.leaf));
   title.textContent=r.ex.name;summary.textContent=r.ex.blurb;
   tree.textContent=r.kind+' · '+r.age;
   music.textContent=r.band;music.prepend(icon('music'));
   sky.textContent=[r.season,r.weather,M.TIMES[r.scene.time].name].join(' · ');
   label.textContent=r.setting;
   options.forEach((button,i)=>button.setAttribute('aria-pressed',String(choices[i]===r)));
   open.setAttribute('aria-label','Open '+r.ex.name+' in '+r.place);
   open.onclick=()=>{dialog.close();select(r.ex);};
  }
  if(choices.length>1){
   const menu=el('details','example-setting'),trigger=el('summary'),panel=el('div','example-options');
   menu.setAttribute('name','example-scenes');
   trigger.append(el('span','example-caption','Scene'),label);
   panel.setAttribute('role','group');
   panel.setAttribute('aria-label','Stories in '+initial.place);
   function collapse(){menu.open=false;trigger.focus();}
   for(const r of choices){
    const button=el('button','example-option');
    button.append(el('span','',r.setting),el('span','example-option-title',r.ex.name));
    button.onclick=()=>{show(r);collapse();};
    panel.append(button);options.push(button);
   }
   menu.onkeydown=e=>{
    if(e.key==='Escape'&&menu.open){e.preventDefault();e.stopPropagation();collapse();return;}
    if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
    e.preventDefault();menu.open=true;
    const i=options.indexOf(e.target),n=options.length;
    const next=e.key==='Home'?0:e.key==='End'?n-1:e.key==='ArrowDown'?(i+1)%n:i<=0?n-1:i-1;
    options[next].focus();
   };
   menu.append(trigger,panel);wrap.append(menu);
  }else wrap.append(label);
  show(initial);
  wrap.append(title,summary,tree,music,sky,open);
  return wrap;
 }
 // Let the clicked control act before collapsing a row above it.
 dialog.onclick=e=>{
  const menu=list.querySelector('details[open]');
  if(menu&&!menu.contains(e.target))menu.open=false;
 };
 function render(focus=false){
  const ids=path.map(p=>p.id),query=field.value.trim(),base=path.at(-1)?.rows||rows;
  const options=query?[]:groups(M,base,ids),home=!path.length&&!query;
  list.replaceChildren();trail.replaceChildren();
  dialog.classList.toggle('at-home',home);
  list.className='examples '+(home?'example-modes':options.length?'example-groups':'example-stories');
  all.disabled=ids[0]==='all'&&!query;
  trail.hidden=!path.length&&!query;
  if(!trail.hidden){
   const back=el('button','example-back','Back');
   back.onclick=()=>step(query?path.length:path.length-1);
   trail.append(back);
   const crumbs=['Browse',...path.map(p=>p.name),...(query?['Results']:[])];
   crumbs.forEach((label,i)=>{
    const last=i===crumbs.length-1;
    const node=el(last?'strong':'button','',label);
    if(!last)node.onclick=()=>step(i);
    if(i)trail.append(el('span','','›'));
    trail.append(node);
   });
  }
  if(options.length){
   count.textContent=home?rows.length+' stories · Choose how to explore':base.length+' stories';
   let heading;
   for(const item of options){
    if(item.section&&heading!==item.section){
     heading=item.section;list.append(el('h3','example-section',heading));
    }
    const button=el('button','example-choice');
    button.dataset.category=item.id;
    const badge=el('span','example-badge');badge.append(icon(item.icon));
    button.append(badge,el('strong','',item.name),el('span','example-detail',item.description));
    const cover=el('img','example-cover');
    cover.alt='';cover.loading='lazy';
    cover.src='previews/'+(home?covers[item.id]:item.rows[0].ex.id)+'.webp?v=102';
    if(home)button.append(cover);else badge.replaceChildren(cover);
    if(ids[0]==='location')button.append(el('span','example-total',byPlace(item.rows).size+' places · '+item.rows.length+' stories'));
    button.onclick=()=>choose(item);list.append(button);
   }
  }else{
   const results=search(base,query);
   if(ids[0]==='location')results.sort((a,b)=>a.place.localeCompare(b.place));
   // Search picks the first preview. Keep neighbouring scenes available,
   // but don't escape a chosen instrument, season, region or weather.
   const places=byPlace(results),available=query?byPlace(base):places;
   count.textContent=results.length?results.length+(results.length===1?' story':' stories')+
    (places.size<results.length?' · '+places.size+(places.size===1?' place':' places')+' · Change scenes to see other stories':''):
    'No matching stories. Try a shorter search or go back.';
   for(const [place,choices] of places)list.append(card(choices[0],available.get(place)));
  }
  list.scrollTop=0;
  if(focus)(list.querySelector('button,summary')||field).focus({preventScroll:true});
 }
 $('closeExamples').onclick=()=>dialog.close();
 all.onclick=()=>{path=[];choose({id:'all',name:'All stories',rows});};
 field.oninput=()=>render();
 return ()=>{
  rows??=catalog(M,Mu,examples);
  path=[];field.value='';render();dialog.showModal();
 };
}
return {mount,catalog,groups,search};
});
