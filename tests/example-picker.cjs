'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../dist/model'),Mu=require('../dist/music'),E=require('../dist/examples'),P=require('../dist/example-picker');
const rows=P.catalog(M,Mu,E);
const locations=P.groups(M,rows,['location']);
const instruments=P.groups(M,rows,['instrument']);
const weather=P.groups(M,rows,['weather']),seasons=P.groups(M,rows,['season']);
assert.deepEqual(locations.map(x=>x.id),Object.keys(M.DISTRICTS));
assert.equal(weather.length,Object.keys(M.WEATHER).length);
assert.equal(seasons.length,Object.keys(M.SEASONS).length);
for(const list of [weather,seasons,locations]){
 const grouped=list.flatMap(g=>g.rows);
 assert.equal(grouped.length,E.length);
 assert.deepEqual(new Set(grouped),new Set(rows));
}
for(const row of rows){
 assert(instruments.find(g=>g.id===row.instrument).rows.includes(row));
 assert(instruments.find(g=>g.id===row.ensemble).rows.includes(row));
}
for(const name of ['Piano solo','2 pianos','Violin','Orchestra'])assert(instruments.some(g=>g.name===name),name);
const scenes=new Set();
for(const row of rows){
 const d=M.plant(row.ex.plan);
 M.grow(d,row.ex.entries,{node:null,port:0});
 const saved=M.validate(JSON.parse(JSON.stringify(d)));
 const s=M.sceneOf(saved),score=Mu.score(saved,M.leafSteps(M.layout(saved)));
 for(const key of ['place','variant','season','time','weather'])assert.equal(row.scene[key],s[key],row.ex.name+' '+key);
 assert.equal(row.band,Mu.instrumentation(score));
 assert.equal(row.instrument,Mu.leadName(score).replace(/^Violins$/,'Violin'));
 if(row.ensemble==='Piano solo')assert.equal(score.hands.length,2);
 assert.equal(row.setting,M.VARIANTS[s.place][s.variant]);
 assert(M.weatherFor(s.place,s.season,s.variant).includes(s.weather));
 scenes.add(s.place+'/'+s.variant);
}
assert.equal(scenes.size,Object.values(M.VARIANTS).reduce((a,v)=>a+Object.keys(v).length,0));
assert.equal(P.search(rows,'  mineshaft   ')[0].ex.id,'cave-mine');
assert.equal(P.search(rows,'mineshaft trumpet').length,0,'search cannot combine the scene and lead of different stories');
assert.equal(P.search(rows,'last train trumpet')[0].ex.id,'lasttrain');
assert(P.search(rows,'piano solo').every(r=>r.ensemble==='Piano solo'));

// Run the picker event handlers against a minimal document. Each action
// goes through the controls produced by the preceding one.
class Element{
 constructor(tag,ns){this.tag=tag;this.namespaceURI=ns;this.children=[];this.dataset={};this.value='';this.classList={toggle:()=>{}};}
 setAttribute(k,v){this[k]=v;}
 append(...nodes){this.children.push(...nodes);}
 set textContent(value){this.text=value;this.children=[];}
 get textContent(){return this.text;}
 prepend(o){this.children.unshift(o);}
 replaceChildren(){this.children=[];}
 showModal(){this.open=true;}
 close(){this.open=false;}
 focus(){global.document.activeElement=this;}
 querySelector(tags){
  for(const node of this.children){
   if(tags.split(',').includes(node.tag))return node;
   const found=node.querySelector(tags);
   if(found)return found;
  }
 }
}
const elements={};
global.document={createElement:tag=>new Element(tag),createElementNS:(ns,tag)=>new Element(tag,ns),
 getElementById:id=>elements[id]??=new Element(id)};
let selected;
const open=P.mount(M,Mu,E,()=>new Element('svg'),ex=>{selected=ex;});
const {examples,exampleSearch,exampleTrail,exampleDialog,exampleAll}=elements;
const choose=id=>examples.children.find(e=>e.dataset.category===id).onclick();
const search=text=>{exampleSearch.value=text;exampleSearch.oninput();};
const child=(e,cls)=>e.children.find(x=>x.className===cls);
const placeCount=group=>new Set(group.rows.map(r=>r.scene.place)).size;
open();
assert.deepEqual(examples.children.map(c=>c.dataset.category),['instrument','location','weather','season']);
choose('instrument');choose('Piano solo');
assert.equal(examples.children.length,placeCount(instruments.find(g=>g.id==='Piano solo')));
exampleTrail.children[0].onclick();
choose('Orchestra');
assert(examples.children.length>=3);
exampleTrail.children[1].onclick();
choose('location');choose('Woods & mountains');
assert.equal(examples.children.length,M.DISTRICTS['Woods & mountains'].length);
search('crystal cavern');
const card=examples.children[0],menu=card.querySelector('details'),trigger=menu.querySelector('summary');
const press=(key,target)=>menu.onkeydown({key,target,preventDefault(){},stopPropagation(){}});
press('End',trigger);
assert.equal(menu.open,true);
assert.equal(document.activeElement.children[0].textContent,'Mineshaft');
press('Escape',document.activeElement);
assert.equal(document.activeElement,trigger);
assert.equal(menu.open,false);
press('End',trigger);document.activeElement.onclick();
assert.equal(child(card,'example-title').textContent,'Number Forty-One');
child(card,'example-open').onclick();
assert.equal(selected.id,'cave-mine');assert.equal(exampleDialog.open,false);
open();search('mineshaft');
assert.equal(child(examples.children[0],'example-title').textContent,'Number Forty-One');
child(examples.children[0],'example-open').onclick();
assert.equal(selected.id,'cave-mine','a direct search opens the matching story without switching scenes first');
open();choose('instrument');choose('Violin');
assert(examples.querySelector('details'),'at least one place has multiple violin stories');
for(const preview of examples.children){
 const disclosure=preview.querySelector('details');
 if(disclosure)for(const button of child(disclosure,'example-options').children){
  assert.equal(rows.find(r=>r.ex.name===button.children[1].textContent).instrument,'Violin');
 }
}
open();choose('weather');choose('Snow');
assert.equal(examples.children.length,placeCount(weather.find(g=>g.id==='Snow')));
open();choose('season');choose('Winter');
assert.equal(examples.children.length,placeCount(seasons.find(g=>g.id==='Winter')));
exampleAll.onclick();assert.equal(examples.children.length,Object.keys(M.PLACES).length);
// Exercise every choice through the actual UI. A switch replaces every
// piece of the preview and delivers that exact story to the reader.
const visited=new Set();
for(const preview of examples.children){
 const settings=preview.querySelector('details');
 const buttons=child(settings,'example-options').children;
 for(const button of buttons){
  const r=rows.find(r=>r.ex.name===button.children[1].textContent);
  assert.equal(button.children[0].textContent,r.setting);
  settings.open=true;button.onclick();
  assert.equal(settings.open,false);
  assert.equal(button['aria-pressed'],'true');
  assert.equal(buttons.filter(b=>b['aria-pressed']==='true').length,1);
  assert.equal(child(preview,'example-title').textContent,r.ex.name);
  const picture=child(preview,'example-preview').children[0];
  const [previewFile,cache]=picture.src.split('?');
  assert.equal(previewFile,'previews/'+r.ex.id+'.webp');
  assert.match(cache,/^v=\d+$/);
  assert(fs.statSync(path.join(__dirname,'../dist',previewFile)).size>500,r.ex.name+' needs a rendered image');
  assert.equal(child(preview,'example-summary').textContent,r.ex.blurb);
  assert.equal(child(preview,'example-music').textContent,r.band);
  assert.equal(preview.querySelector('small').textContent,r.kind+' · '+r.age);
  assert.equal(child(preview,'example-sky').textContent,[r.season,r.weather,M.TIMES[r.scene.time].name].join(' · '));
  child(preview,'example-open').onclick();
  assert.equal(selected,r.ex);
  visited.add(selected.text);
 }
}
assert.equal(visited.size,scenes.size);
open();
search('no such instrument');assert.equal(examples.children.length,0);
search('last train');child(examples.children[0],'example-open').onclick();
assert.equal(selected.id,'lasttrain');
const app=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');
// Exercise the viewer default and an explicit selection, even with a reordered catalogue.
const start=app.slice(app.indexOf('const example=EXAMPLES.find(t=>t.id==='),app.indexOf('loadExample(example,true);')+'loadExample(example,true);'.length);
for(const exampleId of [null,'clocks']){
 let result;
 require('node:vm').runInNewContext(start,{exampleId,sourceExample:null,EXAMPLES:rows.map(r=>r.ex).reverse(),
  loadExample(ex,first){assert(first);result=ex.id;}});
 assert.equal(result,exampleId||'lasttrain');
}
const css=fs.readFileSync(path.join(__dirname,'../dist/style.css'),'utf8');
for(const selector of ['.example-choice','.example-search input','.example-setting summary','.example-setting[open]','.example-option[aria-pressed="true"]','.example-option:focus-visible','.example-open','.example-trail','.example-modes']){
 assert(css.includes(selector),selector+' needs styles');
}
console.log('PASS example picker, '+E.length+' stories, '+locations.length+' regions, '+scenes.size+' scenes and '+instruments.length+' music choices');
