/* Print choices live on the design. The derived mesh is local to this
   panel, shared with the turntable and never saved with a story. */
window.TreePrintUI=function({edit,download,stem}){
 const $=id=>document.getElementById(id),S=window.TreeSculpture;
 const types=[...document.querySelectorAll('[data-shape]')];
 const colors=['woodColor','leafColor','baseColor'].map($);
 const exports={threeMF:$('tree3mf'),stl:$('treeStl'),parts:$('treeKit'),story3mf:$('allStory3mf'),fitPair:$('storyTest')};
 const piece=$('storyPiece');
 const status=$('treeStatus'),stats=$('treeStats');
 const state={model:null,colors:S.palette,enabled:false,message:'',part:-1};
 const bank=window.PartPanel({edit,download,stem,state});
 let worker,key,job=0,building=false,busy=false,source;
 for(const b of types)b.onclick=()=>edit({shape:b.dataset.shape,...(b.dataset.shape==='bonsai'&&state.model?.units?{modules:false,separate:false}:{})});
 $('printWhole').onclick=()=>edit({separate:false,modules:false,bank:false});
 $('printSeparate').onclick=()=>edit({separate:true,modules:false,bank:false});
 $('printByStory').onclick=()=>edit({modules:true,separate:false,bank:false});
 $('printBank').onclick=()=>edit({modules:false,separate:false,bank:true});
 $('storyClearance').onchange=e=>{
  const v=e.target.valueAsNumber;
  if(e.target.checkValidity()&&Number.isFinite(v))edit({clearance:v});
  else e.target.value=source?.print.clearance??.3;
 };
 state.choose=i=>{
  if(!state.model?.units||busy)return;
  state.part=i;piece.value=String(i);display();
 };
 piece.onchange=()=>state.choose(Number(piece.value));
 $('showStack').onclick=()=>state.choose(-1);
 function display(){
  const {model,part}=state;
  if(!model)return;
  const selected=model.units?.[part];
  const m=(selected||model).meta,n=m.copies;
  const size=document.createElement('strong'),detail=document.createElement('span');
  size.textContent=m.bounds.map(v=>v.toFixed(1)).join(' × ')+' mm';
  detail.textContent='X × Y × Z · About '+m.grams+' g PLA'+(m.modular?' · '+m.count+' moments':m.separate?' · '+(n+2)+' pieces':'');
  stats.replaceChildren(size,detail);
  if(model.meta.bank)return bank.display();
  $('showStack').hidden=!selected;
  if(model.units){
   $('tree3mf').hidden=$('treeStl').hidden=!selected;
   $('treeStl').textContent='This section · STL';
   $('tree3mf').textContent='This section · 3MF';
   $('printMethod').textContent=selected?'Reprint this section at 100%. Lift off the sections above it, swap it and restack.':'Print each section upright at 100%. Start at the roots and match the flat side of each key. Leave the joints unglued.';
  }else if(m.separate)$('printMethod').textContent='Print the base and trunk once'+(n?', then '+n+' identical leaf pads':'')+'. The ZIP includes the STLs and a glue-up guide.';
  status.textContent=m.twig<1.7?'Small branch tips. Check thin walls in the slicer.':'';
 }
 $('solidLeaves').onchange=e=>edit({foliage:e.target.checked});
 colors.forEach((input,i)=>{
  input.oninput=()=>{state.colors=colors.map(c=>c.value);};
  input.onchange=()=>edit({colors:colors.map(c=>c.value)});
 });
 function toggle(){
  for(const b of Object.values(exports))b.disabled=busy||building||!state.model;
  for(const c of colors)c.disabled=busy;
  $('leafColor').disabled=busy||!$('solidLeaves').checked;
  piece.disabled=busy||building||!state.model;
 }
 function reset(){
  bank.clear();
  worker?.terminate();worker=null;job++;source=null;
  key=null;state.model=null;state.message='';building=busy=false;
  piece.replaceChildren();
  stats.textContent=status.textContent='';toggle();
 }
 function receive({model,error,bytes,format,progress}){
  if(progress){status.textContent='Preparing part '+progress.join(' of ')+'…';return;}
  busy=false;
  if(error){
   if(building){state.message='Unable to build tree. '+error;stats.textContent=state.message;}
   status.textContent=error;
  }else if(model){
   state.model=model;state.message='';
   if(model.meta.bank)state.part=-1;
   else if(model.units){
    piece.add(new Option('Assembled tree','-1'));
    model.units.forEach(({meta},i)=>piece.add(new Option(String(i).padStart(2,'0')+' · '+meta.label,i)));
    if(!model.units[state.part])state.part=-1;
    piece.value=String(state.part);
   }else state.part=-1;
   display();
  }else if(bytes){
   const [suffix,mime]={threeMF:['.3mf','model/3mf'],stl:['.stl','model/stl'],parts:[state.model.units?'-story.zip':'-parts.zip','application/zip'],story3mf:['-story-3mf.zip','application/zip'],fitPair:['-fit.zip','application/zip']}[format];
   const section=state.model.units?.[state.part];
   const label=section&&(format==='stl'||format==='threeMF')?'-'+section.meta.file:'';
   download(bytes,stem()+(state.model.meta.small?'-bonsai':'-full')+label+suffix,mime);
   status.textContent='File ready · '+(bytes.byteLength/1e6).toFixed(1)+' MB';
  }
  building=false;toggle();
 }
 async function local(action,run){
  if(run!==job)return;
  try{
   const data=action.design?{model:source.print.bank?await PartBank.build(source):S.build(source)}:{format:action.format,bytes:await S.exportFile(state.model,action)};
   if(run===job)receive(data);
  }catch(e){if(run===job)receive({error:e.message});}
 }
 function request(action){
  const run=job;
  if(action.design?.print.bank)return local(action,run);
  function fallback(){
   if(run!==job)return;
   worker?.terminate();worker=null;
   setTimeout(()=>local(action,run),20);
  }
  try{
   if(action.design)worker=new Worker('tree-print-worker.js?v=109');
   if(!worker)return fallback();
   worker.onerror=e=>{e.preventDefault();fallback();};
   worker.onmessage=e=>{if(run===job)receive(e.data);};
   worker.postMessage(action);
  }catch{fallback();}
 }
 for(const [format,button] of Object.entries(exports))button.onclick=()=>{
  if(busy||!state.model)return;
  busy=true;toggle();status.textContent='Preparing download…';
  request({format,colors:state.colors,part:state.part});
 };
 function sync(d,active,printing){
  const p=d.print,shape=p.shape||(d.form==='bonsai'?'bonsai':'full');
  const solid=shape!=='wind',small=shape==='bonsai',stock=!!p.bank,separate=!stock&&!!p.separate,modular=!stock&&!small&&!!p.modules;
  state.enabled=active&&solid;
  $('printChooser').hidden=!active;
  $('windPanel').hidden=$('windTransport').hidden=!printing||solid;
  $('windSizing').hidden=$('windFiles').hidden=solid;
  $('treeSizing').hidden=$('treeFiles').hidden=$('printMaterials').hidden=!solid;
  for(const b of types)b.setAttribute('aria-pressed',String(b.dataset.shape===shape));
  if(!state.enabled){if(key)reset();return;}
  $('shapeName').textContent=small?'Bonsai':'Full tree';
  $('shapeInfo').textContent=modular?'One removable section per story moment. Each fits the printer separately. The stack can exceed the bed height.':small?'A smaller test print, up to 116 mm across its longest side.':'A display tree scaled to your printer, up to 310 mm tall.';
  bank.sync(p,stock);
  if(stock)$('shapeInfo').textContent='Use parts you already own or print what’s missing. Select any piece to swap it.'+(p.foliage===false?' Bare branches have exposed posts.':'');
  const meaning=S.identity(d),explanations=stock?[
   'Your story grows from the bottom up. Short stories can span several tiers. Longer ones group nearby moments.',
   'Turning points and stronger moments favor more forks. Species and bloom choices guide the leaf shapes. The two sizes share the same parts.'
  ]:modular?[
   'Moments stack from bottom to top. Branches in the same story thread share a direction.',
   'Turning points bend and fork within their section; pauses shorten growth. Higher-intensity moments reach farther. Voice leaves retain foliage.',
   'Joints stay in place when you replace a moment. Choose Whole tree to see recurring threads as separate main limbs.',
   meaning.explanations.at(-2)
  ]:meaning.explanations;
  $('treeIdentity').replaceChildren(...explanations.map(text=>{const p=document.createElement('p');p.textContent=text;return p;}));
  $('baseLabel').textContent='3 · '+S.labels(small)[2];
  $('solidLeaves').checked=p.foliage!==false;
  $('treeKit').hidden=!separate&&!modular;
  $('treeKit').textContent=modular?'All story parts · STL ZIP':'Download parts · ZIP';
  $('tree3mf').hidden=$('treeStl').hidden=separate||modular||stock;
  $('treeStl').textContent='Single color · STL';
  $('tree3mf').textContent='Multi-material · 3MF';
  $('printByStory').hidden=small;
  $('storyParts').hidden=!modular;
  $('allStory3mf').hidden=!modular;
  $('storyClearance').value=p.clearance;
  $('printByStory').setAttribute('aria-pressed',String(modular));
  $('printWhole').setAttribute('aria-pressed',String(!separate&&!modular&&!stock));
  $('printSeparate').setAttribute('aria-pressed',String(separate));
  $('assemblyHint').textContent=separate?'The kit grows flat seats for removable leaf pads. Duplicate the pad as directed in the ZIP, then dry-fit and glue the parts. STL colors are for preview only.':'Open the 3MF as one assembly. If the slicer combines the meshes, split into parts and preserve their positions. Assign compatible filaments by part. STL merges the entire surface into one color.';
  if(modular)$('assemblyHint').textContent='Try the joint test first. Increase clearance for a tight fit. Keep the sockets clear of supports and check balance before display. Select a moment for its individual STL or multi-material 3MF.';
  if(stock)$('assemblyHint').textContent='Read each engraved ID from above. Align the 12-sided joints using the angles in Assembly.txt. Allow room for the brim and supports. The same ID always prints at the same size.';
  state.colors=p.colors||S.palette;
  colors.forEach((c,i)=>{c.value=state.colors[i];});
  const signature=JSON.stringify([shape,d.tree,TreeModel.growthStage(d),d.nodes,p.bedX,p.bedY,p.bedZ,p.foliage,separate,modular,modular&&p.clearance,stock,stock&&p.picks]);
  if(key===signature){display();toggle();return;}
  reset();key=signature;
  $('printMethod').textContent=separate||modular?'Preparing the parts list…':'Print in one job. Assign the material slots in your slicer, or use STL for one filament.';
  if(stock)$('printMethod').textContent='Collecting the parts…';
  stats.textContent=state.message=d.nodes.length?'Growing the print…':'Add a story or branch first.';
  if(!d.nodes.length)return;
  building=true;toggle();
  source={tree:d.tree,stage:d.stage,nodes:d.nodes,morphology:TreeModel.morphology(d),print:{...p,shape}};
  request({design:source});
 }
 return {state,sync};
};
