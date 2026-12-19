/* A portable local grove: independent trees, explicit relationships, one musical conversation. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./model.js'):root.TreeModel,typeof module==='object'&&module.exports?require('./music.js'):root.TreeMusic);if(typeof module==='object'&&module.exports)module.exports=api;else root.TreeWoods=api;})(typeof self!=='undefined'?self:this,function(M,Mu){
'use strict';
const ID=/^[a-zA-Z0-9_-]{1,60}$/;
function empty(){return {format:'life-tree-woods',version:1,title:'Our woods',key:'C',tempo:84,trees:[],links:[]};}
function validate(v){if(v?.format!=='life-tree-woods'||v.version!==1||!Array.isArray(v.trees)||v.trees.length>12||!Array.isArray(v.links)||v.links.length>66)throw Error('Choose a Woods v1 file with up to 12 trees.');const w=empty(),ids=new Set();w.title=typeof v.title==='string'?v.title.slice(0,90):w.title;w.key=Object.hasOwn(Mu.KEYS,v.key)?v.key:'C';w.tempo=Number.isFinite(v.tempo)?Math.max(50,Math.min(140,Math.round(v.tempo))):84;
 w.trees=v.trees.map((t,i)=>{if(!ID.test(t?.id)||ids.has(t.id))throw Error('Every tree needs a unique ID.');ids.add(t.id);return {id:t.id,design:M.validate(t.design),x:Number.isFinite(t.x)?Math.max(100,Math.min(1100,t.x)):180+(i%4)*280,y:Number.isFinite(t.y)?Math.max(140,Math.min(700,t.y)):220+Math.floor(i/4)*220};});
 const edges=new Set();w.links=v.links.map(l=>{if(!ids.has(l?.from)||!ids.has(l.to)||l.from===l.to)throw Error('A connection needs two different trees in these woods.');const key=[l.from,l.to].sort().join(':');if(edges.has(key))throw Error('These trees are already connected.');edges.add(key);return {from:l.from,to:l.to,meaning:typeof l.meaning==='string'?l.meaning.slice(0,160):''};});return w;}
function add(w,design){const out=validate(w);if(out.trees.length>=12)throw Error('These woods hold up to 12 trees.');let k=1;while(out.trees.some(t=>t.id==='tree-'+k))k++;const i=out.trees.length;out.trees.push({id:'tree-'+k,design:M.validate(design),x:180+(i%4)*280,y:220+Math.floor(i/4)*220});return out;}
function connect(w,from,to,meaning){return validate({...w,links:[...w.links,{from,to,meaning}]});}
function remove(w,id){return validate({...w,trees:w.trees.filter(t=>t.id!==id),links:w.links.filter(l=>l.from!==id&&l.to!==id)});}
function order(w,start){w=validate(w);if(!w.trees.length)return [];if(!w.trees.some(t=>t.id===start))start=w.trees[0].id;const seen=new Set(),out=[],visit=id=>{if(seen.has(id))return;seen.add(id);out.push(id);for(const l of w.links){if(l.from===id)visit(l.to);else if(l.to===id)visit(l.from);}};visit(start);return out;}
// Digital transposition deliberately leaves every saved tree and printed pipe tuning intact.
function conversation(w,start){w=validate(w);return order(w,start).map(id=>{const tree=w.trees.find(t=>t.id===id),design=M.validate(tree.design);design.music={...design.music,ensemble:Mu.settings(tree.design).ensemble,key:w.key,tempo:w.tempo};const score=Mu.score(design);return {id,title:design.title,score,seconds:Mu.seconds(score),midi:Mu.midiFile(score)};});}
return {empty,validate,add,connect,remove,order,conversation};
});
