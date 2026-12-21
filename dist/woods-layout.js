'use strict';
function setupWoodsLayout(current,apply,openGrove){
 const $=id=>document.getElementById(id),W=TreeWoods,M=TreeModel;
 const map=$('habitatMap'),dialog=$('layoutDialog'),browser=$('exampleDialog');
 const palette={woodland:'#598660',coast:'#3588a4',valley:'#6b7d8d',fields:'#a38435',city:'#776695',
  dunes:'#c17042',ice:'#548da3',basalt:'#9e574d',space:'#705db5'};
 const sizeNames={standard:'Standard',spacious:'Spacious',expansive:'Expansive'};
 const append=(parent,tag,text,cls)=>{
  const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;parent.append(e);return e;
 };
 for(const b of document.querySelectorAll('.close-wood'))b.onclick=()=>b.closest('dialog').close();
 for(const id of ['planTheme','woodsTheme']){
  $(id).add(new Option('Choose for me','auto'));
  for(const [key,[name]] of Object.entries(W.themes))$(id).add(new Option(name,key));
 }
 for(const id of ['habitatSize','planSize','exampleSize']){
  for(const [key,label] of Object.entries(sizeNames))$(id).add(new Option(label,key));
 }
 function summary(w){
  return (w.trees.length?W.themes[W.background(w)][0]+' · ':'')+Math.round(W.sizes[w.size]*100)+'% spacing';
 }
 function refresh(){
  const w=current();
  $('habitatSize').value=w.size;$('woodsTheme').value=w.theme;
  $('areaSummary').textContent=summary(w);
  $('openLayout').disabled=$('editLayout').disabled=!w.trees.length;
 }
 $('habitatSize').onchange=$('woodsTheme').onchange=()=>apply({...current(),size:$('habitatSize').value,theme:$('woodsTheme').value});
 // Use a single lightweight catalogue, with stills from the actual stories.
 const cards=TreeWoodsExamples.list.map(info=>{
  const button=append($('exampleGroves'),'button',null,'wood-card');
  const pictures=append(button,'span',null,'wood-stills');
  for(const id of info.trees.slice(0,3)){
   const img=append(pictures,'img');img.alt='';img.loading='lazy';img.src='previews/'+id+'.webp?v=93';
  }
  append(button,'small',info.trees.length+' trees · '+sizeNames[info.size]);
  append(button,'strong',info.title);
  append(button,'span',info.about);
  button.onclick=()=>{browser.close();openGrove(info.id);};
  return {button,info,text:[info.title,info.about,...info.trees].join(' ').toLowerCase()};
 });
 function filter(){
  const q=$('findGrove').value.trim().toLowerCase(),size=$('exampleSize').value;
  for(const c of cards)c.button.hidden=!c.text.includes(q)||!!size&&c.info.size!==size;
  $('exampleFeedback').textContent=cards.some(c=>!c.button.hidden)?'':'No woods match. Try a different place or size.';
 }
 $('findGrove').oninput=$('exampleSize').onchange=filter;
 $('exampleWoods').onclick=$('browseEmpty').onclick=()=>{filter();browser.showModal();$('findGrove').focus();};

 let draft,points,drag,selected,nodes,edges,keys;
 function showPositions(){
  points.forEach(({x,y},i)=>{
   nodes[i].setAttribute('transform','translate('+x*100+' '+y*100+')');
   keys[i].setAttribute('aria-pressed',String(i===selected));
   nodes[i].classList.toggle('picked',i===selected);
  });
  for(const {a,b,line} of edges){
   line.setAttribute('x1',points[a].x*100);line.setAttribute('x2',points[b].x*100);
   line.setAttribute('y1',points[a].y*100);line.setAttribute('y2',points[b].y*100);
  }
  $('planScale').textContent=summary(draft);
 }
 function reset(w){
  draft=w;points=w.trees.map(W.point);drag=null;selected=0;
  $('planTheme').value=w.theme;$('planSize').value=w.size;
  $('planStatus').textContent=w.layout==='auto'?'Arranged by story connections.':'Your saved arrangement.';
  map.replaceChildren();$('planKey').replaceChildren();nodes=[];keys=[];
  const idx=id=>w.trees.findIndex(t=>t.id===id);
  edges=w.links.map(l=>({a:idx(l.from),b:idx(l.to),line:element('line',{},map)}));
  w.trees.forEach((t,i)=>{
   const scene=M.sceneOf(t.design),label=M.VARIANTS[scene.place]?.[scene.variant]&&!['original','detail'].includes(scene.variant)?M.VARIANTS[scene.place][scene.variant]:M.PLACES[scene.place].name,colour=palette[W.region(scene)];
   const name=i+1+' · '+t.design.title+' · '+label;
   const key=append($('planKey'),'button');
   append(key,'b',i+1).style.background=colour;
   const copy=append(key,'span',t.design.title);append(copy,'small',label);
   keys.push(key);
   const group=element('g',{tabindex:0,role:'button','aria-label':name},map);
   group.style.setProperty('--biome',colour);
   element('title',{},group).textContent=name;
   element('circle',{r:49},group);element('circle',{cy:-10,r:17},group);
   element('text',{y:-4},group).textContent=i+1;
   element('text',{y:18},group).textContent=label.length>12?label.slice(0,11)+'…':label;
   nodes.push(group);
   group.onfocus=()=>{selected=i;showPositions();};
   key.onclick=()=>group.focus();
   group.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    const p=cursor(e);selected=i;group.focus();showPositions();
    drag={id:e.pointerId,i,dx:p.x-points[i].x,dy:p.y-points[i].y};
    group.setPointerCapture(e.pointerId);
   };
   group.onkeydown=e=>{
    const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
    if(!dir)return;
    e.preventDefault();const step=e.shiftKey?.24:.06;
    move(i,{x:points[i].x+dir[0]*step,y:points[i].y+dir[1]*step});
   };
  });
  showPositions();
 }
 function cursor(e){
  const v=new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM().inverse());
  return {x:v.x/100,y:v.y/100};
 }
 function move(i,p){
  if(!W.fits(points,p,i)){
   $('planStatus').textContent='That spot is occupied or outside the map. Kept the last clear position.';
   return;
  }
  points[i]=p;draft=W.position(draft,points);
  $('planStatus').textContent='Custom layout · Connect trees to build this landscape.';
  showPositions();
 }
 map.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const p=cursor(e);move(drag.i,{x:p.x-drag.dx,y:p.y-drag.dy});
 };
 map.onlostpointercapture=()=>{drag=null;};
 $('planTheme').onchange=$('planSize').onchange=()=>{
  draft={...draft,theme:$('planTheme').value,size:$('planSize').value};showPositions();
 };
 $('editLayout').onclick=$('openLayout').onclick=()=>{reset(current());dialog.showModal();};
 $('autoPlan').onclick=()=>reset(W.validate({...draft,layout:'auto'}));
 $('applyPlan').onclick=()=>{dialog.close();apply(W.validate(draft));};
 return {refresh};
}
