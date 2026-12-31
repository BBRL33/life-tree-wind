/* Shared gallery for the public parts library and in-editor swaps. */
window.PartCatalog=(()=>{
 'use strict';
 const $=id=>document.getElementById(id),P=window.PartBank;
 function el(tag,cls,text){
  const e=document.createElement(tag);e.className=cls;
  if(text!==undefined)e.textContent=text;
  return e;
 }
 function preview(id){
  const image=el('span','part-image'),n=Number(id.slice(1))-1;
  image.setAttribute('aria-hidden','true');
  image.style.backgroundImage='url("/parts/'+id[0]+'.webp'+(id[0]==='B'?'?rev=2':'')+'")';
  image.style.backgroundPosition=(n%5*25)+'% '+(Math.floor(n/5)*25)+'%';
  return image;
 }
 const dims=part=>part.bounds.map(v=>+v.toFixed(1)).join(' × ')+' mm';
 async function browse(host,{only,current,choose}){
  host.textContent='Loading parts…';
  let catalog;
  try{catalog=await P.inventory();}
  catch(e){host.textContent=e.message;return;}
  const filters=el('div','part-filters'),tabs=el('div','part-tabs'),field=el('input','part-query');
  const result=el('div','part-result'),grid=el('div','part-grid');
  field.type='search';field.placeholder='ID or name, e.g. B12';field.setAttribute('aria-label','Search ID or name');
  result.setAttribute('role','status');
  const reset=el('button','clear-query','Clear search');
  reset.onclick=()=>{field.value='';draw();field.focus();};
  const search=el('label','part-search','Find a part');
  search.append(field);
  const order=Object.keys(P.families);
  catalog=catalog.slice().sort((a,b)=>order.indexOf(a.id[0])-order.indexOf(b.id[0]));
  const requested=new URLSearchParams(location.search).get('family');
  let category=only||(order.includes(requested)?requested:'');
  function draw(){
   const q=field.value.toLowerCase().trim();
   const matches=catalog.filter(({id,name})=>(!category||(only?P.compatible(id[0],only):id[0]===category))&&
     (id+' '+name+' '+P.families[id[0]]+(id[0]==='F'?' large leaves foliage':'')).toLowerCase().includes(q));
   for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.value===category));
   reset.hidden=!field.value;
   result.textContent=!matches.length?'No matches in '+(category?P.families[category].toLowerCase():'the library')+'. Try a different ID or name.':
    matches.length+' '+(matches.length===1?'part':'parts')+(only?' · Choose a replacement':'');
   grid.replaceChildren();
   for(const part of matches){
    const {id,name,ports}=part;
    const card=el('button','part-card');
    const line=el('span','part-line'),key=el('b','part-id',id);
    line.append(key,el('strong','',name));
    const text=el('small','',dims(part));
    card.append(preview(id),line,text);
    if(ports.length)card.append(el('span','part-badge',ports.length===1?'1 tip':ports.length+' tips'));
    if(id===current){card.setAttribute('aria-current','true');card.append(el('span','part-used','In use'));}
    card.onclick=()=>choose(part);
    grid.append(card);
   }
  }
  if(!only){
   tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Part family');
   for(const [value,label] of [['','All parts'],...Object.entries(P.families)]){
    const b=el('button','');b.value=value;
    b.append(el('span','family-key',value),el('span','',label),el('span','family-count',catalog.filter(p=>!value||p.id[0]===value).length));
    b.onclick=()=>{
     category=value;
     const url=new URL(location.href);
     if(value)url.searchParams.set('family',value);else url.searchParams.delete('family');
     history.replaceState(history.state,'',url);
     draw();
    };
    tabs.append(b);
   }
   filters.append(tabs);
  }
  field.oninput=draw;filters.prepend(search,reset);
  host.replaceChildren(filters,result,grid);draw();
 }
 function download(bytes,file){
  const a=el('a',''),url=URL.createObjectURL(new Blob([bytes],{type:'model/stl'}));
  a.href=url;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 async function getPart(id,button){
  const label=button.textContent;button.disabled=true;
  try{
   const bytes=id==='test'?await P.fit():TreeSculpture.stl(await P.mesh(id));
   download(bytes,'Dodona-'+id+'.stl');
  }catch{button.textContent='Try again';setTimeout(()=>button.textContent=label,3000);}
  finally{button.disabled=false;}
 }
 if($('partDetail')){
  const dialog=$('partDetail'),host=$('partOrbit');
  let pending;
  $('partsTest').onclick=e=>getPart('test',e.currentTarget);
  $('detailClose').onclick=()=>dialog.close();
  dialog.onclose=()=>{pending=null;window.stockOrbit?.stop();};
  browse($('partBrowser'),{async choose(part){
   pending=part.id;
   $('partName').textContent=part.id+' · '+part.name;
   const note=part.revision===2?' · Angled revision, marked with a dot above the ID':'';
   $('partDimensions').textContent=dims(part)+' · '+P.families[part.id[0]];
   $('partDownload').onclick=e=>getPart(part.id,e.currentTarget);
   host.replaceChildren(preview(part.id));dialog.showModal();
   try{
    const mesh=await P.mesh(part.id);
    if(dialog.open&&pending===part.id&&window.stockOrbit){
     window.stockOrbit.show(host,mesh,P.material(part.id));
     $('partDimensions').textContent=dims(part)+' · Drag to rotate'+note;
    }
   }catch{/* The pre-rendered preview remains available if WebGL is unavailable. */}
  }});
 }
 return {browse,preview};
})();
