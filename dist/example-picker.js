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
const art={
 instrument:'M8 63Q28 50 52 62T112 58 M8 69Q28 56 52 68T112 64 M8 75Q28 62 52 74T112 70 M46 54V28L78 20V46 M46 32L78 24 M46 54c0 5-13 8-13 3s13-9 13-3 M78 46c0 5-13 8-13 3s13-9 13-3',
 location:'M4 64L34 31L57 56L79 22L116 64 M24 42l10-2 7 6 4-3 M68 39l10-5 6 6 5-5 M11 69h98M29 75h48M45 81h42 M48 24a8 8 0 1 0 16 0a8 8 0 1 0-16 0',
 weather:'M32 55a12 12 0 1 1 6-23c9-26 43-22 45 1a11 11 0 1 1 4 22H32 M62 55a10 10 0 0 1 8-16 15 15 0 0 1 13-6 M37 63l-6 9 M54 63l-10 15 M71 63l-7 11 M88 63l-10 16',
 season:'M20 82Q57 63 93 16 M48 64Q26 55 32 31Q52 38 48 64M64 48Q51 32 62 16Q76 30 64 48M65 47Q93 31 105 44Q89 59 65 47M44 67Q64 57 85 71Q64 82 44 67'
};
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
  const variants=M.VARIANTS[scene.place];
  const words=clean([ex.name,ex.blurb,place,region,kind,tree.tree,age,band,ensemble,instrument,season,weather,
   M.TIMES[scene.time].name,M.STYLES[scene.style].name,Mu.keyName(music.key),ex.text].join(' '));
  return {ex,scene,place,region,variant:scene.variant,variants,instrument,ensemble,band,weather,season,kind,age,words,leaf:species.leaf};
 });
}
function search(rows,query){
 const words=clean(query).trim().split(/\s+/);
 return rows.flatMap(row=>{
  const missing=words.filter(w=>!row.words.includes(w));
  if(!missing.length)return [row];
  const variant=Object.keys(row.variants).find(k=>missing.every(w=>clean(row.variants[k]).includes(w)));
  return variant?[{...row,variant}]:[];
 });
}
function groups(M,rows,path){
 const [mode,region]=path;
 if(!mode)return Object.entries(modes).map(([id,[name,description,icon]])=>({id,name,description,icon}));
 const by=(key,labels,section,icon)=>labels.map(name=>{
  const matches=rows.filter(r=>r[key]===name);
  const description=key==='region'?matches.map(r=>r.place).sort().slice(0,3).join(' · '):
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
 function card(r){
  const {ex,scene,variants}=r;
  const wrap=el('article','example'),where=el('span','example-place',r.place);
  where.prepend(leafIcon(r.leaf));wrap.append(where);
  const title=el('strong','',ex.name);
  const music=el('span','example-music',r.band);music.prepend(icon('music'));
  const sky=el('span','example-sky'),settings=el('label','example-setting','Scene');
  const variation=el('select');
  variation.setAttribute('aria-label','Scene variation for '+r.place);
  for(const [id,label] of Object.entries(variants))variation.add(new Option(label,id));
  variation.value=r.variant;
  const update=()=>{
   const allowed=M.weatherFor(scene.place,scene.season,variation.value);
   const weather=allowed.includes(scene.weather)?scene.weather:allowed[0];
   sky.textContent=[r.season,M.WEATHER[weather].name,M.TIMES[scene.time].name].join(' · ');
  };
  variation.onchange=update;update();settings.append(variation);
  const open=el('button','example-open','Open story');
  open.setAttribute('aria-label','Open '+ex.name+' in '+r.place);
  open.append(icon('play'));
  open.onclick=()=>{
   dialog.close();
   select(ex,variation.value===scene.variant?undefined:variation.value);
  };
  wrap.append(title,el('span','example-summary',ex.blurb),el('small','',r.kind+' · '+r.age),music,sky,settings,open);
  return wrap;
 }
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
    if(home){
     const drawing=document.createElementNS('http://www.w3.org/2000/svg','svg');
     drawing.setAttribute('viewBox','0 0 120 90');drawing.setAttribute('class','example-art');
     drawing.setAttribute('aria-hidden','true');
     const line=document.createElementNS(drawing.namespaceURI,'path');
     line.setAttribute('d',art[item.id]);drawing.append(line);button.append(drawing);
    }
    if(ids[0]==='location')button.append(el('span','example-total',item.rows.length+' places'));
    button.onclick=()=>choose(item);list.append(button);
   }
  }else{
   const results=search(base,query);
   if(ids[0]==='location')results.sort((a,b)=>a.place.localeCompare(b.place));
   count.textContent=results.length?(ids[0]==='location'&&!query?'Choose a location · ':'')+
    results.length+(results.length===1?' story':' stories'):'No matching stories. Try a shorter search or go back.';
   for(const result of results)list.append(card(result));
  }
  list.scrollTop=0;
  if(focus)(list.querySelector('button,select')||field).focus({preventScroll:true});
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
