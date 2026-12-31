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
  if(id===undefined)delete picks[slot.slot];else picks[slot.slot]=id;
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
 $('bankRestore').onclick=()=>change();
 $('printTogether').onchange=e=>edit({together:e.target.checked});
 picker.onchange=()=>state.choose(Number(picker.value));
 $('bankAll').onclick=()=>state.choose(-1);
 function colorDot(color){
  const dot=el('span');dot.className='stock-color';dot.style.background=color;dot.title=color;return dot;
 }
 // Render the actual upward-facing triangles only on demand. The preview,
 // Layout.svg and slicer files all use the same bed origin and rotations.
 async function showPlate(row,plate,bed){
  if(!row.open||row.childElementCount>1)return;
  const box=el('figure'),canvas=el('canvas');
  const scale=660/Math.max(bed.x,bed.y);
  canvas.width=Math.ceil(bed.x*scale);canvas.height=Math.ceil(bed.y*scale);
  canvas.setAttribute('aria-label','Plate '+plate.number+' viewed from above, front edge at the bottom');
  box.append(canvas);
  const legend=el('figcaption');
  for(const [i,c] of plate.channels.entries()){
   if(!plate.colors.includes(c))continue;
   const line=el('span');line.append(colorDot(c),document.createTextNode('Slot '+(i+1)+' · '+c));
   legend.append(line);
  }
  box.append(legend);row.append(box);
  try{
   const {points:p,groups}=await P.plateMesh(plate);
   if(!row.isConnected)return;
   const ctx=canvas.getContext('2d');
   ctx.setTransform(scale,0,0,-scale,0,canvas.height);
   ctx.fillStyle='#e5e9e8';ctx.fillRect(0,0,bed.x,bed.y);
   ctx.strokeStyle='#86989655';ctx.lineWidth=.36;ctx.beginPath();
   for(let x=10;x<bed.x;x+=10){ctx.moveTo(x,0);ctx.lineTo(x,bed.y);}
   for(let y=10;y<bed.y;y+=10){ctx.moveTo(0,y);ctx.lineTo(bed.x,y);}
   ctx.stroke();
   groups.forEach((indices,i)=>{
    ctx.fillStyle=plate.channels[i];ctx.beginPath();
    for(let t=0;t<indices.length;t+=3){
     const a=3*indices[t],b=3*indices[t+1],c=3*indices[t+2];
     if((p[b]-p[a])*(p[c+1]-p[a+1])<=(p[b+1]-p[a+1])*(p[c]-p[a]))continue;
     ctx.moveTo(p[a],p[a+1]);ctx.lineTo(p[b],p[b+1]);ctx.lineTo(p[c],p[c+1]);ctx.closePath();
    }
    ctx.fill();
   });
  }catch{canvas.replaceWith(el('span','Preview unavailable. See Layout.svg in the ZIP.'));}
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
  const colors=new Set(job.filaments);
  $('bankSTL').hidden=job.together&&colors.size>1;
  $('bankPlates').hidden=!!job.issues.length||!job.plates.length;
  $('bankSummary').textContent=job.issues[0]||(!job.missing?'All pieces are in your bins. Follow the assembly guide.':
   job.missing+' of '+job.pieceCount+' to print · '+colors.size+' color'+(colors.size===1?'':'s')+' · '+job.plates.length+' plate'+(job.plates.length===1?'':'s'));
  $('bankPlates').replaceChildren(...(job.issues.length?[]:job.plates.map(plate=>{
   const row=el('details'),title=el('summary');
   row.className='note';
   title.append(el('span','Plate '+plate.number+' · '+plate.items.length+(plate.items.length===1?' piece':' pieces')),...plate.colors.map(colorDot));
   row.append(title);
   const bed=job.bed;
   row.ontoggle=()=>showPlate(row,plate,bed);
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
   label.append(el('b',id+' × '+qty),document.createTextNode(name+(id[0]==='B'?' · dotted ID':'')));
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
  $('bankRestore').hidden=!slot||p.picks?.[slot.slot]!==slot.id;
  if(slot){
   const item=P.find(slot.id),text=el('span');
   text.append(el('strong',item.id+' · '+item.name),el('small',item.bounds.map(Math.round).join(' × ')+' mm'));
   $('bankPiece').replaceChildren(C.preview(slot.id),text);
  }
  $('bankLocation').textContent=!slot?'Select a piece on the tree or in the list to replace it.':
   slot.label+(slot.slot.includes('base')?' · Start here.':slot.slot.includes('_')?' · Aim the ID’s right end outward, then turn '+slot.angle+'° counterclockwise.':' · '+slot.angle+'° from the post below.');
  const tight=parts().filter(s=>s.tight);
  $('printMethod').textContent=tight.length?'Check clearance around '+tight.map(s=>s.id).join(', ')+'. Your selected sprays may overlap. Try a smaller spray or restore the suggested part.':'Slice at 100%. Check supports and leave room for any purge tower.';
  if(!slot)$('treeStats').lastChild.textContent+=' · '+parts().length+' pieces';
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
  $('printTogether').checked=p.together!==false;
  $('bankMode').textContent=p.together!==false?
   'Mix colors on the same plate with a multi-filament printer. Extra plates are added as needed.':
   'One filament per plate. Assemble the same pieces after printing.';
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
   const suffix=format==='fit'?'-J01-J02.stl':format==='guide'?'-assembly.zip':(request.together?'-shared-':'-single-')+format+'.zip';
   download(bytes,label+suffix,format==='fit'?'model/stl':'application/zip');
   status.textContent='File ready · '+(bytes.byteLength/1e6).toFixed(1)+' MB'+(format==='fit'?'':' · Open Workbench.html inside the ZIP for the illustrated guide.');
  };
  async function fallback(){
   try{finish(format==='fit'?await P.fit():await P.exportKit(request,format));}
   catch(e){finish(null,e.message);}
  }
  if(format==='fit'||format==='guide')return fallback();
  try{
   worker=new Worker('tree-print-worker.js?v=111');
   worker.onmessage=({data})=>finish(data.bytes,data.error);
   worker.onerror=e=>{e.preventDefault();worker?.terminate();fallback();};
   worker.postMessage({plates:request,format});
  }catch{fallback();}
 }
 for(const [id,type] of Object.entries({bankSTL:'stl',bank3mf:'3mf',bankFit:'fit',bankGuide:'guide'}))$(id).onclick=()=>send(type);
 return {display,clear,sync};
};
