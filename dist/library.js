/* Each design is a separate entry so saving one tab never replaces another tree. */
(function(root){
 'use strict';
 const prefix='dodona-tree-v1:',legacy='life-tree-builder-v2',draft='life-tree-story-draft';
 const valid=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(id);
 const fresh=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
 function get(id){
  if(!valid(id))return null;
  const raw=localStorage.getItem(prefix+id);
  if(!raw)return null;
  const item=JSON.parse(raw);
  return {id,design:TreeModel.validate(item.design),story:String(item.story||''),saved:Number(item.saved)||0,example:item.example||''};
 }
 function save({id,design,story,example}){
  if(!valid(id))throw Error('Invalid tree ID.');
  const item={id,design:TreeModel.validate(design),story:story||'',example:example||'',saved:Date.now()};
  localStorage.setItem(prefix+id,JSON.stringify(item));
  return item;
 }
 function migrate(){
  const value=localStorage.getItem(legacy);
  if(!value||localStorage.getItem('dodona-library-migrated'))return;
  if(!localStorage.getItem(prefix+'legacy')){
   const design=TreeModel.validate(JSON.parse(value));
   save({id:'legacy',design,story:localStorage.getItem(draft)||''});
  }
  // The original remains available to older versions.
  localStorage.setItem('dodona-library-migrated','yes');
 }
 function list(onUnreadable=()=>{}){
  const items=[];
  for(let i=0;i<localStorage.length;i++){
   const key=localStorage.key(i);
   if(!key?.startsWith(prefix))continue;
   try{
    const item=get(key.slice(prefix.length));
    if(item)items.push(item);
   }catch(error){onUnreadable(error);}
  }
  return items.sort((a,b)=>b.saved-a.saved);
 }
 function remove(id){if(valid(id))localStorage.removeItem(prefix+id);}
 root.DodonaLibrary={fresh,get,save,migrate,list,remove};
})(window);
