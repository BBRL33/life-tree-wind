/* Print choices live on the design. The derived mesh is local to this
   panel, shared with the turntable and never saved with a story. */
window.TreePrintUI=function({edit,download,stem}){
 const $=id=>document.getElementById(id),S=window.TreeSculpture;
 const types=[...document.querySelectorAll('[data-shape]')];
 const colors=['woodColor','leafColor','baseColor'].map($);
 const status=$('treeStatus'),stats=$('treeStats');
 const state={model:null,colors:S.palette,enabled:false,message:'',part:-1};
 const bank=window.PartPanel({edit,download,stem,state});
 let key,job=0;
 for(const b of types)b.onclick=()=>edit({shape:b.dataset.shape});
 state.choose=i=>{
  if(!state.model)return;
  state.part=state.model.units[i]?i:-1;
  display();
 };
 function display(){
  if(!state.model)return;
  const m=(state.model.units[state.part]||state.model).meta;
  const size=document.createElement('strong'),detail=document.createElement('span');
  size.textContent=m.bounds.map(v=>v.toFixed(1)).join(' × ')+' mm';
  detail.textContent='X × Y × Z · About '+m.grams+' g PLA';
  stats.replaceChildren(size,detail);
  bank.display();
 }
 $('wideLeaves').onchange=e=>edit({wideLeaves:e.target.checked});
 $('solidLeaves').onchange=e=>edit({foliage:e.target.checked});
 colors.forEach((input,i)=>{
  input.oninput=()=>{state.colors=colors.map(c=>c.value);};
  input.onchange=()=>edit({colors:colors.map(c=>c.value)});
 });
 function reset(){
  bank.clear();job++;key=null;state.model=null;state.part=-1;
  state.message=stats.textContent=status.textContent='';
 }
 function sync(d,active,printing){
  const p=d.print,shape=p.shape||(d.form==='bonsai'?'bonsai':'full');
  const solid=shape!=='wind',small=shape==='bonsai';
  bank.sync(p,solid);
  state.enabled=active&&solid;
  $('printChooser').hidden=!active;
  $('windPanel').hidden=$('windTransport').hidden=!printing||solid;
  $('windSizing').hidden=$('windFiles').hidden=solid;
  $('treeSizing').hidden=$('treeFiles').hidden=$('printMaterials').hidden=!solid;
  for(const b of types)b.setAttribute('aria-pressed',String(b.dataset.shape===shape));
  if(!state.enabled){if(key)reset();return;}
  $('shapeName').textContent=small?'Bonsai':'Full tree';
  $('shapeInfo').textContent='Assemble the tree from reusable pieces. Collect them from your bins or print what’s missing.'+(p.foliage===false?' Leaf posts stay exposed.':'');
  const explanations=[
   'Your story grows from the bottom up. Short stories can span several boughs. Longer stories group nearby moments.',
   'Species and growth stage guide the silhouette. Turning points favor longer forks, while pressure draws branches inward. Bloom choices guide the leaves.',
   'Wide sprays fill open spaces where they fit. Tighter forks use smaller clusters. Your manual swaps take priority.',
   'Each angled post steers the pieces above it. The full tree and bonsai share the same connectors.'
  ];
  $('treeIdentity').replaceChildren(...explanations.map(text=>{const p=document.createElement('p');p.textContent=text;return p;}));
  $('baseLabel').textContent='3 · '+S.labels(small)[2];
  $('wideLeaves').checked=p.wideLeaves!==false;
  $('wideLeafOption').hidden=p.foliage===false;
  $('solidLeaves').checked=p.foliage!==false;
  $('leafColor').disabled=p.foliage===false;
  state.colors=p.colors||S.palette;
  colors.forEach((c,i)=>{c.value=state.colors[i];});
  // Stock, colors, plate mode and printer never change the assembly.
  const signature=JSON.stringify([shape,d.tree,d.scene?.place,TreeModel.growthStage(d),d.nodes,p.foliage,p.wideLeaves,p.picks]);
  if(key===signature){display();return;}
  reset();key=signature;
  $('printMethod').textContent='Collecting the parts…';
  stats.textContent=state.message=d.nodes.length?'Growing the print…':'Add a story or branch first.';
  if(!d.nodes.length)return;
  const run=job;
  PartBank.build({...d,print:{...p,shape}}).then(model=>{
   if(run!==job)return;
   state.model=model;state.message='';display();
  }).catch(e=>{
   if(run!==job)return;
   state.message=stats.textContent='Unable to build tree. '+e.message;
   $('printMethod').textContent='';key=null;
  });
 }
 return {state,sync};
};
