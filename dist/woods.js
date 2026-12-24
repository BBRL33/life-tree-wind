/* A portable local grove: independent trees, explicit relationships, one musical conversation. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./model.js'):root.TreeModel,typeof module==='object'&&module.exports?require('./music.js'):root.TreeMusic);if(typeof module==='object'&&module.exports)module.exports=api;else root.TreeWoods=api;})(typeof self!=='undefined'?self:this,function(M,Mu){
'use strict';
const ID=/^[a-zA-Z0-9_-]{1,60}$/;
// Map units are habitat diameters. Keep the original file's x/y units
// for compatibility with the printable connection diagram.
const sizes={standard:1,spacious:1.22,expansive:1.46};
const themes={
 woodland:['Wooded foothills','forest hill meadow bamboo orchard skyland ruins'],
 coast:['Island coast','reef lake river waterfall shore atoll islands stacks gorge aqueduct'],
 valley:['Alpine valley','mountain valley karst cliff scree quarry cave'],
 fields:['Patchwork farmland','sunflowers tea vineyard paddies greenhouse zen courtyard'],
 city:['City outskirts','city town rooftop liminal apocalypse'],
 dunes:['Red rock desert','desert dunes canyon arch mesa badlands salt west hoodoos'],
 ice:['Frozen north','fjord cornice crevasse aurora'],
 basalt:['Volcanic basin','volcano waste crater'],
 space:['Otherworld','moon orbit']
};
function region(s){
 if(s.variant==='tomb'||s.variant==='mine')return 'valley';
 if(s.variant==='desert')return 'dunes';
 if(s.variant==='ice')return 'ice';
 return Object.keys(themes).find(k=>themes[k][1].split(' ').includes(s.place))||'woodland';
}
// A habitat's surface approach and its destination can be in different
// worlds. A launch pad, for example, is a poor vote for the surrounding soil.
function layer(s){
 if(s.variant==='backrooms'||s.variant==='tomb')return s.variant;
 if(s.place==='orbit'||s.place==='moon')return 'space';
 if(['rooftop','skyland','reef','cave'].includes(s.place))return s.place;
 return 'surface';
}
const nativeNames={rooftop:'Rooftop walkways',skyland:'Floating islands',reef:'Coral sea',
 backrooms:'Backrooms galleries',tomb:'Buried tombs',cave:'Linked caverns',space:'Otherworld'};
function resolve(scenes,requested='auto'){
 const first=scenes.length?layer(scenes[0]):'surface';
 let realm=scenes.every(s=>layer(s)===first)?first:'surface';
 const manual=Object.hasOwn(themes,requested);
 const lunar=scenes.length>0&&scenes.every(s=>s.place==='moon');
 // These landscapes transform the entire horizon, water level or climate.
 // Require agreement across the collection, including any outlying stories.
 const regions=scenes.map(region);
 const unanimous=regions.length&&regions.every(k=>k===regions[0]);
 let theme;
 if(manual)theme=requested;
 else if(unanimous)theme=regions[0];
 else {
  // Pick the setting of the actual surface. Remote destinations have
  // their own sky, light and terrain once the visitor arrives.
  const local=scenes.filter(s=>['surface','rooftop'].includes(layer(s)));
  const votes=local.length?local:scenes.filter(s=>!['skyland','space','backrooms'].includes(layer(s)));
  const counts={woodland:0,valley:0,fields:0,city:0};
  for(const s of votes){
   const k=region(s);
   if(k==='ice'||k==='basalt'||k==='dunes')counts.valley++;
   else if(k==='coast')counts.woodland++;
   else if(Object.hasOwn(counts,k))counts[k]++;
  }
  // Skylines and planted fields need a coherent built or farm setting.
  if(!votes.every(s=>region(s)==='city')){counts.woodland+=counts.city;counts.city=0;}
  if(!votes.every(s=>['fields','woodland'].includes(region(s)))){counts.woodland+=counts.fields;counts.fields=0;}
  theme=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];
 }
 // A deliberate landscape selection is a request for a surface. Use the
 // usual entrances from it when the native view has no visible ground.
 if(manual&&(['reef','backrooms','cave','tomb','skyland'].includes(realm)||realm==='space'&&theme!=='space'))realm='surface';
 const label=realm==='space'&&lunar?'Lunar basin':nativeNames[realm]||themes[theme][0];
 return {theme,realm,lunar,label};
}
function setting(w){
 const plan=resolve(w.trees.map(t=>M.sceneOf(t.design)),w.theme);
 // Seats stay in story order even when Layout moves their coordinates.
 // Include endpoints in the terrain cache key, independent of link text.
 const index=new Map(w.trees.map((t,i)=>[t.id,i]));
 plan.pairs=w.links.map(l=>[index.get(l.from),index.get(l.to)]);
 return plan;
}
function background(w){return setting(w).theme;}
const point=t=>({x:(t.x-600)/280,y:(t.y-455)/220});
const store=(tree,p)=>{tree.x=600+280*p.x;tree.y=455+220*p.y;};
function fits(points,p,id=-1){
 return Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<=2.6&&Math.abs(p.y)<=2.2&&
  points.every((q,i)=>i===id||!q||Math.hypot(p.x-q.x,p.y-q.y)>=.999999);
}
function position(w,points){
 if(points.length!==w.trees.length||points.some((p,i)=>!fits(points,p,i)))throw Error('Keep each habitat inside the map and clear of its neighbours.');
 const trees=w.trees.map((t,i)=>{const copy={...t};store(copy,points[i]);return copy;});
 return {...w,trees,layout:'manual'};
}
// Place a cycle in link order. For open graphs, extend out from junctions
// on a triangular lattice, favouring neighbours with shared links.
function auto(w){
 const count=w.trees.length;
 if(!count)return w;
 const indices=new Map(w.trees.map((t,i)=>[t.id,i]));
 const adj=w.trees.map(()=>[]);
 for(const l of w.links){
  const i=indices.get(l.from),j=indices.get(l.to);
  adj[i].push(j);adj[j].push(i);
 }
 const points=Array(count).fill(null);
 if(adj.every(a=>a.length===2)){
  const r=.545/Math.sin(Math.PI/count);
  let n=0;
  for(let i=0;i<count&&n!=null;i++){
   const a=i*2*Math.PI/count;
   points[n]={x:r*Math.sin(a),y:-r*Math.cos(a)};
   n=adj[n].find(j=>!points[j]);
  }
 }
 const slots=[];
 for(let row=-2;row<=2;row++)for(let col=-2;col<=2;col++){
  slots.push({x:(col+.5*(Math.abs(row)%2))*1.04,y:row*.91});
 }
 while(points.includes(null)){
  const weight=i=>adj[i].filter(j=>points[j]).length*20+adj[i].length;
  const i=adj.map((_,k)=>k).filter(k=>!points[k]).sort((a,b)=>weight(b)-weight(a))[0];
  const cost=p=>{
   let c=.59*Math.hypot(p.x,p.y)+.025*p.y;
   for(let j=0;j<count;j++)if(points[j]){
    const d=Math.hypot(p.x-points[j].x,p.y-points[j].y);
    c+=adj[i].includes(j)?6*(d-1)**2:.26/d;
   }
   return c;
  };
  const best=slots.filter(p=>fits(points,p)).sort((a,b)=>cost(a)-cost(b))[0];
  if(!best){points.fill(null);break;}
  points[i]=best;
 }
 if(points.includes(null))points.forEach((_,i)=>{points[i]={x:(i%4-1.5)*1.05,y:(Math.floor(i/4)-1)*1.05};});
 points.forEach((p,i)=>store(w.trees[i],p));
 w.layout='auto';return w;
}
function empty(){return {format:'life-tree-woods',version:1,title:'Our woods',key:'C',tempo:84,size:'standard',theme:'auto',layout:'auto',trees:[],links:[]};}
function validate(v){if(v?.format!=='life-tree-woods'||v.version!==1||!Array.isArray(v.trees)||v.trees.length>12||!Array.isArray(v.links)||v.links.length>66)throw Error('Choose a Woods v1 file with up to 12 trees.');const w=empty(),ids=new Set();w.title=typeof v.title==='string'?v.title.slice(0,90):w.title;w.key=Object.hasOwn(Mu.KEYS,v.key)?v.key:'C';w.tempo=Number.isFinite(v.tempo)?Math.max(50,Math.min(140,Math.round(v.tempo))):84;
 w.trees=v.trees.map((t,i)=>{if(!ID.test(t?.id)||ids.has(t.id))throw Error('Every tree needs a unique ID.');ids.add(t.id);return {id:t.id,design:M.validate(t.design),x:Number.isFinite(t.x)?t.x:180+(i%4)*280,y:Number.isFinite(t.y)?t.y:220+Math.floor(i/4)*220};});
 const edges=new Set();w.links=v.links.map(l=>{if(!ids.has(l?.from)||!ids.has(l.to)||l.from===l.to)throw Error('A connection needs two different trees in these woods.');const key=[l.from,l.to].sort().join(':');if(edges.has(key))throw Error('These trees are already connected.');edges.add(key);return {from:l.from,to:l.to,meaning:typeof l.meaning==='string'?l.meaning.slice(0,160):''};});
 w.theme=Object.hasOwn(themes,v.theme)?v.theme:'auto';
 w.size=Object.hasOwn(sizes,v.size)?v.size:'standard';
 if(v.layout==='manual')return position(w,w.trees.map(point));
 return auto(w);
}
function add(w,design){const out=validate(w);if(out.trees.length>=12)throw Error('These woods hold up to 12 trees.');let k=1;while(out.trees.some(t=>t.id==='tree-'+k))k++;const tree={id:'tree-'+k,design:M.validate(design)};
 if(out.layout==='manual'){
  const points=out.trees.map(point),options=[];
  for(let i=-25;i<=25;i++)for(let j=-22;j<=22;j++){
   const p={x:i/10,y:j/10};
   if(fits(points,p))options.push(p);
  }
  if(!options.length)throw Error('Make room in Layout before adding another tree.');
  store(tree,options.sort((a,b)=>Math.hypot(a.x,a.y)-Math.hypot(b.x,b.y))[0]);
  out.trees.push(tree);return out;
 }
 out.trees.push(tree);return auto(out);}
function connect(w,from,to,meaning){return validate({...w,links:[...w.links,{from,to,meaning}]});}
function remove(w,id){return validate({...w,trees:w.trees.filter(t=>t.id!==id),links:w.links.filter(l=>l.from!==id&&l.to!==id)});}
function order(w,start){w=validate(w);if(!w.trees.length)return [];if(!w.trees.some(t=>t.id===start))start=w.trees[0].id;const seen=new Set(),out=[],visit=id=>{if(seen.has(id))return;seen.add(id);out.push(id);for(const l of w.links){if(l.from===id)visit(l.to);else if(l.to===id)visit(l.from);}};visit(start);return out;}
// Keep the editor's layout and tuning intact. Prepare only the scores
// needed for playback, even in a twelve-tree collection.
function playlist(w,start,shared=false){
 w=validate(w);
 return order(w,start).map(id=>{
  const {design}=w.trees.find(t=>t.id===id);
  const title=design.title,ensemble=Mu.settings(design).ensemble;
  if(shared)design.music={...design.music,ensemble,key:w.key,tempo:w.tempo};
  return {id,title,ensemble,prepare(){
   const score=Mu.score(design,M.leafSteps(M.layout(design)));
   return {id,title,score,seconds:Mu.seconds(score),midi:Mu.midiFile(score)};
  }};
 });
}
// Retain shared tuning for existing callers of the export API.
function conversation(w,start){return playlist(w,start,true).map(item=>item.prepare());}
return {themes,region,layer,resolve,setting,background,sizes,point,fits,position,empty,validate,add,connect,remove,order,playlist,conversation};
});
