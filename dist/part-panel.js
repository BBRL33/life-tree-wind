/* Bin counts describe the pieces on the table, not the saved story. */
window.PartPanel=function({edit,download,stem,state}){
 const P=window.PartBank,C=window.PartCatalog,$=id=>document.getElementById(id);
 const picker=$('bankSlot'),dialog=$('bankDialog'),list=$('bankInventory'),stock=new Map();
 let p,model,job,worker,busy=false,epoch=0;
 const status=$('treeStatus');
 const el=(tag,text)=>{const a=document.createElement(tag);if(text!==undefined)a.textContent=text;return a;};
 const parts=()=>model?.slots||[];
 const selected=()=>parts()[state.part];
 function change(id){
  const slot=selected();
  if(!slot||slot.id===id)return;
  const picks={...p.picks};
  if(id===slot.auto)delete picks[slot.slot];else picks[slot.slot]=id;
  edit({picks:Object.keys(picks).length?picks:undefined});
 }
 $('bankClose').onclick=()=>dialog.close();
 $('bankSwap').onclick=()=>{
  const slot=selected();
  if(!slot)return;
  $('partTitle').textContent='Replace '+slot.id+' · '+P.families[slot.id[0]];
  C.browse($('partBrowser'),{only:slot.id[0],current:slot.id,choose:part=>{
   dialog.close();
   if(slot===selected())change(part.id);
  }});
  dialog.showModal();dialog.scrollTop=0;
 };
 $('bankRestore').onclick=()=>change(selected()?.auto);
 picker.onchange=()=>state.choose(Number(picker.value));
 $('bankAll').onclick=()=>state.choose(-1);
 function colorDot(color){
  const dot=el('span');dot.className='stock-color';dot.style.background=color;dot.title=color;return dot;
 }
 function toggle(){
  const empty=busy||!model;
  for(const b of [picker,$('bankSwap'),$('bankRestore'),$('bankGuide'),$('bankFit')])b.disabled=empty;
  $('bankSTL').disabled=$('bank3mf').disabled=empty||!job?.missing||!!job.issues.length;
  for(const field of list.querySelectorAll('input'))field.disabled=empty;
 }
 function pack(){
  const have={};
  for(const {id,material} of parts())have[id]=stock.get(id+state.colors[material].toUpperCase())||0;
  job=P.plan(parts(),{...p,colors:state.colors},have);
  const colors=new Set(job.plates.map(a=>a.color));
  $('bankSummary').textContent=job.issues[0]||(!job.missing?'All pieces are in your bins. Follow the assembly guide.':
   job.missing+' of '+job.pieceCount+' to print · '+colors.size+' color'+(colors.size===1?'':'s')+' · '+job.plates.length+' plate'+(job.plates.length===1?'':'s'));
  $('bankPlates').replaceChildren(...(job.issues.length?[]:job.plates.map(plate=>{
   const row=el('div');
   row.append(colorDot(plate.color),el('span','Plate '+plate.number+' · '+plate.color+' · '+plate.items.length+' pc'));
   return row;
  })));
  toggle();
 }
 function rows(){
  list.replaceChildren();
  for(const item of job.items){
   const {id,qty,name,have,color}=item;
   const row=el('div'),view=el('button'),label=el('span'),input=el('input');
   row.className='bin-row';view.title='Inspect '+id;
   label.append(el('b',id+' × '+qty),document.createTextNode(name));
   view.append(C.preview(id),label);
   view.onclick=()=>state.choose(parts().findIndex(part=>part.id===id));
   input.type='number';input.min=0;input.max=qty;input.value=have;input.step=1;
   input.setAttribute('aria-label',id+' in bin, up to '+qty);
   input.oninput=()=>{
    const count=Math.min(qty,Math.max(0,Math.floor(input.valueAsNumber||0)));
    stock.set(id+color,count);pack();
    status.textContent='';
   };
   input.onchange=()=>input.value=stock.get(id+color)||0;
   row.append(view,colorDot(color),input);list.append(row);
  }
 }
 function display(){
  if(!state.model?.meta.bank)return;
  if(model!==state.model){
   model=state.model;
   picker.replaceChildren(new Option('Assembled tree','-1'),...parts().map(({id,label},i)=>new Option((i+1)+'. '+id+' · '+label,String(i))));
  }
  const slot=selected();
  picker.value=slot?String(state.part):'-1';
  $('bankAll').hidden=$('bankSwap').hidden=$('bankPiece').hidden=!slot;
  $('bankRestore').hidden=!slot||slot.id===slot.auto;
  if(slot){
   const item=P.find(slot.id),text=el('span');
   text.append(el('strong',item.id+' · '+item.name),el('small',item.bounds.map(Math.round).join(' × ')+' mm'));
   $('bankPiece').replaceChildren(C.preview(slot.id),text);
  }
  $('bankLocation').textContent=slot?slot.label+' · '+slot.angle+'° from the base ID.':'Select a part on the tree or in the list to inspect and replace it.';
  $('printMethod').textContent='Each file is one plate. Slice at 100%. Test the joint first and check supports under branches and leaves.';
  $('treeStats').lastChild.textContent+=' · '+parts().length+' pieces';
  status.textContent='';
  pack();rows();toggle();
 }
 function clear(){
  epoch++;worker?.terminate();worker=null;busy=false;model=job=null;
  if(dialog.open)dialog.close();
  for(const e of [list,picker,$('bankPiece'),$('bankSummary'),$('bankPlates'),$('bankLocation')])e.replaceChildren();
  toggle();
 }
 function sync(print,enabled){
  p=print;
  for(const id of ['bankPick','bankFiles','bankTools'])$(id).hidden=!enabled;
  $('printBank').setAttribute('aria-pressed',String(enabled));
 }
 async function send(format){
  if(!job||busy)return;
  const current=epoch,request=job;
  busy=true;toggle();status.textContent='Preparing files…';
  const finish=(bytes,error)=>{
   if(current!==epoch)return;
   worker?.terminate();worker=null;
   busy=false;toggle();
   if(error){status.textContent=error;return;}
   const label=stem()+(state.model.meta.small?'-bonsai':'-full');
   const suffix=format==='fit'?'-J01-J02.stl':format==='guide'?'-assembly.zip':'-plates-'+format+'.zip';
   download(bytes,label+suffix,format==='fit'?'model/stl':'application/zip');
   status.textContent='File ready · '+(bytes.byteLength/1e6).toFixed(1)+' MB'+(format==='fit'?'':' · Open Workbench.html inside the ZIP for the illustrated guide.');
  };
  async function fallback(){
   try{finish(format==='fit'?await P.fit():await P.exportKit(request,format));}
   catch(e){finish(null,e.message);}
  }
  if(format==='fit'||format==='guide')return fallback();
  try{
   worker=new Worker('tree-print-worker.js?v=109');
   worker.onmessage=({data})=>finish(data.bytes,data.error);
   worker.onerror=e=>{e.preventDefault();worker?.terminate();fallback();};
   worker.postMessage({plates:request,format});
  }catch{fallback();}
 }
 for(const [id,type] of Object.entries({bankSTL:'stl',bank3mf:'3mf',bankFit:'fit',bankGuide:'guide'}))$(id).onclick=()=>send(type);
 return {display,clear,sync};
};
