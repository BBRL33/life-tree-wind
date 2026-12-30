/* A print job is a set of physical pieces, not a bounding box around the whole tree. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./model.js'):root.TreeModel,typeof module==='object'&&module.exports?require('./mesh.js'):root.TreeMesh);if(typeof module==='object'&&module.exports)module.exports=api;else root.TreeFabrication=api;})(typeof self!=='undefined'?self:this,function(M,G){
'use strict';
const esc=x=>String(x).replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
const printers={
 'Creality K2 Plus':[350,350,350], 'Creality Ender-3 V3 SE':[220,220,250],
 'Bambu Lab A1':[256,256,256], 'Bambu Lab A1 mini':[180,180,180],
 'Original Prusa MK4S':[250,210,220]
};
function printerName(P){
 const dims=Object.hasOwn(printers,P.printer)&&printers[P.printer];
 return dims&&dims.every((v,i)=>v===P[['bedX','bedY','bedZ'][i]])?P.printer:'Custom';
}
function placements(job){
 const rows=['Plate,File,Copy,Left (mm),Front (mm),Rotation Z (degrees),Width (mm),Depth (mm),Height (mm)'];
 for(const p of job.plates)for(const a of p.items)rows.push([p.number,a.file,a.copy,...[a.x,a.y,a.rotation,a.width,a.depth,a.height].map(n=>n.toFixed(3))].join(','));
 if(job.filaments){
  rows[0]+=',Color,Filament slot';
  let i=0;
  for(const plate of job.plates)for(const item of plate.items)rows[++i]+=','+item.color+','+(item.channel+1);
 }
 return rows.join('\r\n')+'\r\n';
}
// Keep a 5 mm edge margin for adhesion and 4 mm between bounding rectangles. Only in-plane rotation is allowed:
// the support-free cut-face-down / socket-down orientation is never lost to make a part fit.
// Stock pieces have very different footprints. Keep the maximal free
// rectangles after each placement so narrow pieces can fill L-shaped gaps.
// These rectangles can overlap one another. Split every intersected one.
function cutFree(rects,{x,y,width,depth},gap){
 const left=x-gap,right=x+width+gap,front=y-gap,back=y+depth+gap;
 const result=[];
 for(const r of rects){
  const end=r.x+r.w,top=r.y+r.h;
  if(end<=left||r.x>=right||top<=front||r.y>=back){result.push(r);continue;}
  if(left>r.x)result.push({...r,w:left-r.x});
  if(right<end)result.push({...r,x:right,w:end-right});
  if(front>r.y)result.push({...r,h:front-r.y});
  if(back<top)result.push({...r,y:back,h:top-back});
 }
 return result.filter((a,i)=>!result.some((b,j)=>i!==j&&a.x>=b.x&&a.y>=b.y&&
  a.x+a.w<=b.x+b.w&&a.y+a.h<=b.y+b.h&&(j<i||a.w<b.w||a.h<b.h)));
}
function pack(parts,P={},compact=0){const bed={x:Number(P.bedX)||220,y:Number(P.bedY)||220,z:Number(P.bedZ)||250},margin=5,gap=4,plates=[],issues=[],items=[];
 for(const p of parts){const qty=Math.max(1,Math.round(p.printQuantity||1));for(let i=1;i<=qty;i++)items.push({...p,copy:i,id:p.file+'#'+i,width:p.bounds[0],depth:p.bounds[1],height:p.bounds[2]});}
 items.sort((a,b)=>Math.max(b.width,b.depth)-Math.max(a.width,a.depth)||b.width*b.depth-a.width*a.depth||a.id.localeCompare(b.id));
 if(compact===2)items.sort((a,b)=>b.width*b.depth-a.width*a.depth);
 if(compact===3)items.sort((a,b)=>b.depth-a.depth);
 const fits=(a,b)=>a<=bed.x-2*margin+.001&&b<=bed.y-2*margin+.001,footprint=(item,deg)=>{const a=deg*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));return {w:item.width*c+item.depth*s,h:item.width*s+item.depth*c};};
 for(const item of items){if(![item.width,item.depth,item.height].every(x=>Number.isFinite(x)&&x>0)){issues.push(item.file+': dimensions are invalid; regenerate this mesh.');continue;}
  const angles=[0,90].filter(deg=>{const {w,h}=footprint(item,deg);return fits(w,h);});if(!angles.length)for(const deg of [15,30,45,60,75,105,120,135,150,165]){const {w,h}=footprint(item,deg);if(fits(w,h))angles.push(deg);}
  if(item.height>bed.z+.001||!angles.length){issues.push(`${item.file}: ${item.width.toFixed(1)} × ${item.depth.toFixed(1)} × ${item.height.toFixed(1)} mm does not fit a ${bed.x} × ${bed.y} × ${bed.z} mm bed with ${margin} mm edge clearance. Choose a larger bed or reduce the entire kit size; do not scale one connector alone.`);continue;}
  let best=null;
  const tryPlate=(plate,index)=>{for(let r=0;r<plate.free.length;r++){const space=plate.free[r];for(const rotation of angles){const {w,h}=footprint(item,rotation);if(w<=space.w+.001&&h<=space.h+.001){const score=compact?index*1e9+Math.min(space.w-w,space.h-h)*1000+Math.max(space.w-w,space.h-h):space.w*space.h-w*h;if(!best||score<best.score)best={plate,index,r,space,w,h,rotation,score};}}}};
  plates.forEach(tryPlate);if(!best){const plate={number:plates.length+1,items:[],free:[{x:margin,y:margin,w:bed.x-2*margin,h:bed.y-2*margin}]};plates.push(plate);tryPlate(plate,plates.length-1);}
  const {plate,r,space,w,h,rotation}=best;plate.items.push({...item,x:space.x,y:space.y,width:w,depth:h,rotation});
  if(compact){plate.free=cutFree(plate.free,plate.items.at(-1),gap);continue;}
  plate.free.splice(r,1);
  // Disjoint guillotine rectangles: no overlap even when the next part is turned.
  if(space.w-w-gap>0)plate.free.push({x:space.x+w+gap,y:space.y,w:space.w-w-gap,h});
  if(space.h-h-gap>0)plate.free.push({x:space.x,y:space.y+h+gap,w:space.w,h:space.h-h-gap});
 }
 return {printer:printerName(P),units:'mm',bed,margin,gap,parts,pieceCount:items.length,placedCount:plates.reduce((n,p)=>n+p.items.length,0),plates:plates.map(({free,...p})=>p),issues:[...new Set(issues)],status:issues.length?'blocked':'ready',basis:'Bounding rectangles in the required print orientation; placements are a packing guide, not slicer toolpaths.'};
}
function plan(design){const d=M.validate(design),P=d.print,K=M.scaleOf(d),gp={...P,gap:P.clearance/K},lay=M.layout(d),parts=[];
 const add=(file,field,upright=false,meta={})=>{const b=field.bounds,raw=upright?[b.width,b.height,b.depth]:[b.width,b.depth,b.height];parts.push({file:file+'.stl',bounds:raw.map(x=>x*K),...meta});};
 for(const n of d.nodes){const g=M.girth(d,n,P,lay),name=String(d.nodes.indexOf(n)+1).padStart(2,'0')+'-'+n.type;for(const p of G.printPieces(n,gp,g))add(name+p.suffix,p.field,p.upright,{nodeId:n.id,label:n.label,print:p.upright?'Socket down':'Cut face down; glue matching halves airtight',joinGroup:name});}
 if(d.nodes.length)add('root-base',G.baseField(gp),false,{print:'Flat bottom down'});
 const clips=new Map(),leafClips=new Map(),caps=new Map(),sprays=new Map(),count=(map,j)=>map.set(j.name,{J:j.radius,qty:(map.get(j.name)?.qty||0)+1});
 for(const n of d.nodes){const j=M.joints(n,P,M.girth(d,n,P,lay)),kind=P.foliage!==false?M.sprayKind(d,n):null;if(n.parent)count(kind?leafClips:clips,j.inlet);if(kind)sprays.set(kind.name,{kind,qty:(sprays.get(kind.name)?.qty||0)+2});j.outlets.forEach((o,i)=>{if(!M.occupied(d,n.id,i)){count(clips,o);count(caps,o);}});}
 for(const [id,{J,qty}]of clips)add('clip-'+id,G.clipField(J),false,{printQuantity:qty,print:'Flat'});
 for(const [id,{J,qty}]of leafClips)add('leaf-clip-'+id,G.leafClipField(J,gp.gap),false,{printQuantity:qty,print:'Flat'});
 for(const [id,{J,qty}]of caps)add('bud-cap-'+id,G.capField(J,gp),true,{printQuantity:qty,print:'Socket down'});
 for(const [id,{kind,qty}]of sprays)add(id,G.sprayField(M.spray(kind)),false,{printQuantity:qty,print:'Flat'});
 return {...pack(parts,P),basis:'Conservative solid-field bounds before meshing. Exported plates use measured STL dimensions.'};
}
function svg(p){const k=Math.min(2.8,640/p.bed.x),w=p.bed.x*k,h=p.bed.y*k,cellH=h+85,H=80+Math.max(1,p.plates.length)*cellH;let s='';
 p.plates.forEach((plate,i)=>{const y=70+i*cellH;s+=`<g transform="translate(35 ${y})"><text y="-15" font-size="18" font-weight="bold">Plate ${plate.number} · ${plate.items.length} pieces</text><rect width="${w}" height="${h}" fill="#f1f5f2" stroke="#234d3c"/><rect x="${p.margin*k}" y="${p.margin*k}" width="${(p.bed.x-2*p.margin)*k}" height="${(p.bed.y-2*p.margin)*k}" fill="none" stroke="#93ab9c" stroke-dasharray="4 4"/>`;
  plate.items.forEach(a=>{const x=a.x*k,yy=a.y*k,ww=a.width*k,hh=a.depth*k;s+=`<g><title>${esc(a.file)} copy ${a.copy}; ${a.width.toFixed(1)} × ${a.depth.toFixed(1)} × ${a.height.toFixed(1)} mm; rotate ${a.rotation}°; ${esc(a.print||'keep supplied orientation')}</title><rect x="${x}" y="${yy}" width="${ww}" height="${hh}" rx="2" fill="#dbe8df" stroke="#476c58"/><text x="${x+3}" y="${yy+12}" font-size="${Math.min(11,Math.max(5,ww/(a.file.length*.56)))}">${esc(a.file.replace('.stl',''))}</text><text x="${x+3}" y="${yy+23}" font-size="8">#${a.copy} · ${a.rotation}°</text></g>`;});s+='</g>';});
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${w+70}" height="${H}" viewBox="0 0 ${w+70} ${H}" font-family="Arial,sans-serif"><rect width="100%" height="100%" fill="white"/><text x="35" y="28" font-size="21" font-weight="bold">${esc(p.printer)} · ${p.bed.x} × ${p.bed.y} × ${p.bed.z} mm print plan</text><text x="35" y="46" font-size="11">${p.pieceCount} pieces · ${p.plates.length} plates · ${p.margin} mm edge / ${p.gap} mm part clearance · ${esc(p.status)}</text>${s}</svg>`;
}
return {pack,plan,svg,printers,printerName,placements};
});
