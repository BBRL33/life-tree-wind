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
let count=0;
for(const row of rows){
 const d=M.plant(row.ex.plan);
 M.grow(d,row.ex.entries,{node:null,port:0});
 const saved=M.validate(JSON.parse(JSON.stringify(d)));
 const s=M.sceneOf(saved),score=Mu.score(saved,M.leafSteps(M.layout(saved)));
 for(const key of ['place','variant','season','time','weather'])assert.equal(row.scene[key],s[key],row.ex.name+' '+key);
 assert.equal(row.band,Mu.instrumentation(score));
 assert.equal(row.instrument,Mu.leadName(score).replace(/^Violins$/,'Violin'));
 if(row.ensemble==='Piano solo')assert.equal(score.hands.length,2);
 for(const variant of Object.keys(row.variants)){
  const v=M.sceneOf({...saved,scene:{...saved.scene,variant}});
  assert.equal(v.variant,variant);
  const options=M.weatherFor(s.place,s.season,variant);
  assert.equal(v.weather,options.includes(s.weather)?s.weather:options[0]);
  count++;
 }
}
assert.equal(count,Object.values(M.VARIANTS).reduce((a,v)=>a+Object.keys(v).length,0));
assert.equal(P.search(rows,'  mineshaft   ')[0].variant,'mine');
assert.equal(P.search(rows,'last train trumpet')[0].ex.id,'lasttrain');
assert(P.search(rows,'piano solo').every(r=>r.ensemble==='Piano solo'));

// Run the picker event handlers against a minimal document. Each action
// goes through the controls produced by the preceding one.
class Element{
 constructor(tag,ns){this.tag=tag;this.namespaceURI=ns;this.children=[];this.dataset={};this.value='';this.classList={toggle:()=>{}};}
 setAttribute(k,v){this[k]=v;}
 append(...nodes){this.children.push(...nodes);}
 add(o){this.append(o);}
 prepend(o){this.children.unshift(o);}
 replaceChildren(){this.children=[];}
 showModal(){this.open=true;}
 close(){this.open=false;}
 focus(){}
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
global.Option=class extends Element{constructor(text,value){super('option');this.textContent=text;this.value=value;}};
let selected;
const open=P.mount(M,Mu,E,()=>new Element('svg'),(ex,variant)=>{selected=[ex.id,variant];});
const {examples,exampleSearch,exampleTrail,exampleDialog,exampleAll}=elements;
const choose=id=>examples.children.find(e=>e.dataset.category===id).onclick();
const search=text=>{exampleSearch.value=text;exampleSearch.oninput();};
open();
assert.deepEqual(examples.children.map(c=>c.dataset.category),['instrument','location','weather','season']);
choose('instrument');choose('Piano solo');
assert.equal(examples.children.length,2);
exampleTrail.children[0].onclick();
choose('Orchestra');
assert(examples.children.length>=3);
exampleTrail.children[1].onclick();
choose('location');choose('Woods & mountains');
assert.equal(examples.children.length,M.DISTRICTS['Woods & mountains'].length);
search('crystal cavern');
const card=examples.children[0],variation=card.querySelector('select');
variation.value='mine';variation.onchange();
card.querySelector('button').onclick();
assert.deepEqual(selected,['echo','mine']);assert.equal(exampleDialog.open,false);
open();choose('weather');choose('Snow');
assert.equal(examples.children.length,weather.find(g=>g.id==='Snow').rows.length);
open();choose('season');choose('Winter');
assert.equal(examples.children.length,seasons.find(g=>g.id==='Winter').rows.length);
exampleAll.onclick();assert.equal(examples.children.length,rows.length);
search('no such instrument');assert.equal(examples.children.length,0);
search('last train');examples.children[0].querySelector('button').onclick();
assert.deepEqual(selected,['lasttrain',undefined]);
const app=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');
// Run the real startup choice, with the library deliberately reordered.
const start=app.slice(app.indexOf('// First visit:'),app.indexOf("{let draft='';try{draft="));
for(const restored of [false,true]){
 let result;
 require('node:vm').runInNewContext(start,{restored,EXAMPLES:rows.map(r=>r.ex).reverse(),
  updateAll(){result='saved';},loadExample(ex,first){assert(first);result=ex.id;}});
 assert.equal(result,restored?'saved':'lasttrain');
}
const css=fs.readFileSync(path.join(__dirname,'../dist/style.css'),'utf8');
for(const selector of ['.example-choice','.example-search input','.example-setting select','.example-open','.example-trail','.example-modes']){
 assert(css.includes(selector),selector+' needs styles');
}
console.log('PASS example picker, '+E.length+' stories, '+locations.length+' regions, '+count+' scenes and '+instruments.length+' music choices');
