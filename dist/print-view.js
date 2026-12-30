/* A separate turntable for the physical kit. No landscape deformation,
   branch animation or decorative foliage is applied to these solids. */
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

const app=window.LifeTree,M=window.TreeModel,K=window.PrintKit;
const get=id=>document.getElementById(id),host=get('printStage'),progress=get('printProgress');
const V=T.Vector3,quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
const scene=new T.Scene(),model=new T.Group(),camera=new T.PerspectiveCamera(32,1,1,30000);
const overlay=document.createElement('canvas'),ctx=overlay.getContext('2d');
const bounds=new T.Box3(),markers=[],ray=new T.Raycaster();
const colours={base:0x36564e,pipe:0xe8c99e,cap:0x987552,clip:0x497269,spray:0x81a079,voice:0xdf8737,active:0xffc343};
const materials=new Map(),normal=new V(),screen=new V();
let renderer,orbit,shadow,worker,layout,stamp,revision=0,raf=0,ready=false,failed=false;
let width,height,inset,focus,travel=0,last=0,dirty=true,scale=1;
let solid,paint;
const report=text=>{progress.textContent=text;progress.hidden=!text;};
function setup(){
 renderer=new T.WebGLRenderer({antialias:true,alpha:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
 const canvas=renderer.domElement;
 canvas.setAttribute('aria-label','Assembled print. Drag to rotate, scroll or pinch to zoom, select a part to inspect it.');
 canvas.tabIndex=0;
 host.prepend(canvas,overlay);overlay.className='air-overlay';
 scene.add(model,new T.HemisphereLight(0xfff9e9,0xc6d8cf,1.75));
 const disk=document.createElement('canvas');disk.width=disk.height=128;
 const pen=disk.getContext('2d'),shade=pen.createRadialGradient(64,64,0,64,64,64);
 shade.addColorStop(0,'#19352e9c');shade.addColorStop(.45,'#19352e52');shade.addColorStop(1,'#19352e00');
 pen.fillStyle=shade;pen.fillRect(0,0,128,128);
 shadow=new T.Mesh(new T.PlaneGeometry(228,172),new T.MeshBasicMaterial({
  transparent:true,depthWrite:false,map:new T.CanvasTexture(disk)
 }));
 shadow.rotation.x=-Math.PI/2;scene.add(shadow);
 for(const [x,y,z,c,power] of [[-4,6,4,0xffedce,2.1],[4,1,2,0xe6efff,.95],[1,4,-4,0xfffce5,2]]){
  const light=new T.DirectionalLight(c,power);light.position.set(x,y,z);scene.add(light);
 }
 orbit=new OrbitControls(camera,canvas);
 orbit.enableDamping=!quiet;orbit.dampingFactor=.13;
 orbit.minDistance=35;orbit.maxPolarAngle=Math.PI*.53;
 orbit.addEventListener('change',()=>{dirty=true;});
 let down;
 canvas.onpointerdown=e=>{down=[e.clientX,e.clientY];};
 canvas.onclick=e=>{
  if(!ready||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
  if(solid&&!solid.units)return;
  const r=canvas.getBoundingClientRect();
  ray.setFromCamera({x:2*(e.clientX-r.left)/width-1,y:1-2*(e.clientY-r.top)/height},camera);
  const hit=ray.intersectObjects(model.children,false)[0]?.object;
  if(solid){if(hit)app.printSolid.choose(hit.userData.number);return;}
  app.select(hit?.userData.id??null);
 };
 canvas.onkeydown=e=>{
  const dir={ArrowLeft:1,ArrowRight:-1}[e.key];
  if(dir)camera.position.sub(orbit.target).applyAxisAngle(new V(0,1,0),dir*.18).add(orbit.target);
  else if(['+','=','-'].includes(e.key))camera.position.lerp(orbit.target,e.key==='-'?-.15:.15);
  else if(e.key==='Home')fit();
  else return;
  e.preventDefault();orbit.update();
 };
 new ResizeObserver(()=>{if(!host.hidden)fit();}).observe(host);
}
function material(kind){
 if(!materials.has(kind)){
  const m=new T.MeshStandardMaterial({color:colours[kind]??0xffffff,roughness:.65,metalness:.025});
  materials.set(kind,m);
 }
 return materials.get(kind);
}
function fit(){
 if(!renderer||host.hidden)return;
 width=host.clientWidth;height=host.clientHeight;
 if(!width||!height)return;
 inset=app.insets();
 const {l,r,t,b}=inset,dpr=renderer.getPixelRatio();
 renderer.setSize(width,height,false);
 overlay.width=Math.round(width*dpr);overlay.height=Math.round(height*dpr);
 ctx.setTransform(dpr,0,0,dpr,0,0);
 camera.setViewOffset(width,height,(r-l)/2,(b-t)/2,width,height);
 if(bounds.isEmpty())return;
 const box=bounds.getSize(new V()),roomW=Math.max(130,width-l-r-40),roomH=Math.max(130,height-t-b-76);
 const span=Math.max(Math.hypot(box.x,box.z)*height/roomW,(box.y+box.z*.14)*height/roomH);
 const dist=span/(2*Math.tan(camera.fov*Math.PI/360))+box.z*.52;
 orbit.maxDistance=dist*3;
 bounds.getCenter(orbit.target);
 camera.position.set(.28,.13,1).setLength(dist).add(orbit.target);
 orbit.update();dirty=true;
 get('printCaption').style.left=((width+l-r)/2)+'px';
 get('printCaption').style.bottom=(b+6)+'px';
 get('printCaption').style.maxWidth=roomW+'px';
}
function addPart({points,indices,poses,kind}){
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(points,3));
 geo.setIndex(new T.BufferAttribute(indices,1));
 geo.computeVertexNormals();geo.computeBoundingBox();
 for(const {at,x,y,z,id} of poses){
  const mesh=new T.Mesh(geo,material(kind));
  mesh.matrix.makeBasis(new V(...x),new V(...y),new V(...z)).setPosition(...at);
  mesh.matrixAutoUpdate=false;mesh.userData={id,kind};
  model.add(mesh);
 }
}
function reset(){
 worker?.terminate();worker=null;revision++;
 solid=paint=undefined;
 for(const g of new Set(model.children.map(m=>m.geometry)))g.dispose();
 model.clear();markers.length=0;bounds.makeEmpty();ready=false;focus=null;
 get('printLabels').replaceChildren();
 get('printCaption').textContent='';
 renderer.clear();ctx.clearRect(0,0,overlay.width,overlay.height);
}
function drawSolid(state){
 const selected=state.model?.units?.[state.part];
 const current=selected||state.model;
 if(stamp!=='solid'||current!==solid){
  reset();stamp='solid';layout=null;
  solid=current;
  if(solid){
   const {meta}=solid,[w,d,h]=meta.bounds,[x,y]=meta.lo||[0,0];
   model.scale.setScalar(1);
   for(const unit of solid.units||[solid]){
    const positions=new T.BufferAttribute(unit.points,3);
    unit.groups.forEach((indices,i)=>{
     if(!indices.length)return;
     const geo=new T.BufferGeometry();
     geo.setAttribute('position',positions);
     geo.setIndex(new T.BufferAttribute(indices,1));
     geo.computeVertexNormals();
     const part=new T.Mesh(geo,material('filament'+i));
     part.userData.number=unit.meta.number;
     part.rotation.x=-Math.PI/2;part.position.set(-x-w/2,solid.units?unit.meta.at:0,y+d/2);
     model.add(part);
    });
   }
   shadow.position.set(0,-.08,0);
   shadow.scale.setScalar(Math.max(w,d,Math.min(h,w*1.4))/210);
   bounds.setFromObject(model);
   const title=selected?meta.file+' · '+meta.label:(meta.small?'Bonsai':'Full tree');
   const method=selected?'':solid.units?' · '+solid.units.length+' modules':meta.separate?' · '+(meta.copies+2)+' pieces':' · Whole tree';
   get('printCaption').textContent=title+' · '+h.toFixed(1)+' mm tall'+method;
   report('');ready=true;fit();
  }
 }
 if(!solid){report(state.message);return;}
 if(paint!==state.colors){
  paint=state.colors;
  paint.forEach((c,i)=>material('filament'+i).color.set(c));
  dirty=true;
 }
 orbit.update();
 if(dirty){renderer.render(scene,camera);dirty=false;}
}
function finish(design){
 worker?.terminate();worker=null;
 shadow.position.set(9*scale,-20.1*scale,0);shadow.scale.setScalar(scale);
 bounds.setFromObject(model);
 for(const item of layout.values()){
  if(item.node.type!=='leaf')continue;
  const id=item.node.id,number=design.nodes.findIndex(n=>n.id===id)+1;
  const label=document.createElement('button'),f=M.resonance(item,design);
  label.className='print-pin';label.textContent='#'+String(number).padStart(2,'0')+(scale<1?'':'  '+M.note(f).name);
  label.title=item.node.label+(scale<1?'':' · '+f.toFixed(1)+' Hz');
  label.onclick=()=>app.select(id);get('printLabels').append(label);
  markers.push({id,point:new V(...K.windowPoint(item,design)).multiplyScalar(scale),label});
 }
 report('');ready=true;fit();
}
function build(st){
 layout=st.layout;
 const d=st.design;
 const key=JSON.stringify([d.nodes,d.tree,d.temp,d.music,d.print.bore,d.print.wall,d.print.clearance,d.print.foliage,M.scaleOf(d)]);
 if(stamp===key)return;
 stamp=key;reset();
 if(!d.nodes.length){report('');return;}
 scale=M.scaleOf(d);model.scale.setScalar(scale);
 const run=revision,design={...d,scene:{...d.scene,painted:undefined}};
 report('Assembling the print…');
 function receive(data){
  if(run!==revision)return;
  if(data.error){reset();report('Could not assemble this print. '+data.error);return;}
  addPart(data);
  if(data.index===data.total)finish(design);
  else report('Assembling the print · '+data.index+' / '+data.total);
 }
 // A local file may be opened without a server. In that case build one
 // component at a time, yielding to the UI between components.
 function fallback(){
  if(run!==revision)return;
  reset();const local=revision;
  const parts=K.parts(design,layout);
  let i=0;
  const step=()=>{
   if(local!==revision)return;
   try{
    addPart(K.sample(parts[i++]));
    if(i===parts.length)finish(design);
    else{report('Assembling the print · '+i+' / '+parts.length);setTimeout(step,10);}
   }catch(e){reset();report('Could not assemble this print. '+e.message);}
  };
  step();
 }
 try{
  worker=new Worker('print-worker.js?v=109');
  worker.onmessage=e=>receive(e.data);
  worker.onerror=e=>{e.preventDefault();fallback();};
  worker.postMessage(design);
 }catch{fallback();}
}
function project(p){
 screen.copy(p).project(camera);
 return [(1+screen.x)*width/2,(1-screen.y)*height/2];
}
function line(a,b){
 ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();
}
function air(st,now,dt){
 const {l,r,t,b}=inset,W=width-l-r,H=height-t-b;
 ctx.clearRect(0,0,width,height);
 const w=app.wind(now/1000),c=Math.cos(w.angle),s=Math.sin(w.angle);
 // Project the wind in the same world frame as the windows, including
 // when the user orbits to look at the back of the model.
 normal.set(c,s,0).transformDirection(camera.matrixWorldInverse);
 const dx=normal.x,dy=-normal.y;
 if(!quiet)travel+=dt*w.speed*15;
 ctx.lineCap='round';
 if(w.speed>.05){
  ctx.strokeStyle='rgba(50,111,107,.32)';ctx.lineWidth=1.4;
  for(let i=0;i<34;i++){
   const run=travel*(.72+(i%7)*.075),L=10+Math.min(w.speed,18)*1.8;
   const x=l+((i*.618*W+dx*run)%W+W)%W,y=t+((i*.361*H+dy*run)%H+H)%H;
   line([x-L*dx,y-L*dy],[x,y]);
   line([x-5*dx+3*dy,y-5*dy-3*dx],[x,y]);
   line([x-5*dx-3*dy,y-5*dy+3*dx],[x,y]);
  }
 }
 const placed=[];
 for(const {id,point,label} of markers){
  const state=app.budStates.get(id),level=state?.level||0,chosen=id===st.selected;
  const [x,y]=project(point);
  label.hidden=x<l||x>width-r||y<t||y>height-b;
  if(label.hidden)continue;
  const color=level>0?'#b15b15':'#37685d';
  if(chosen||level>0){
   ctx.beginPath();ctx.moveTo(x,y);
   let port=0;
   for(let it=layout.get(id);it;it=layout.get(it.node.parent)){
    const path=it.paths[port];
    for(let j=path.length-1;j>=0;j--)ctx.lineTo(...project(screen.set(path[j].x*scale,path[j].y*scale,0)));
    port=it.node.port;
   }
   ctx.lineWidth=2;ctx.strokeStyle=level>0?'#ffc14b':'#427b77aa';ctx.stroke();
  }
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle=color;ctx.lineWidth=1.5;
  const wave=quiet?.5:(now%940)/940;
  ctx.globalAlpha=level>0?1-wave*.83:.55;
  ctx.beginPath();ctx.arc(x,y,7+level*(6+wave*14),0,Math.PI*2);ctx.stroke();
  ctx.globalAlpha=1;
  const px=M.clamp(x+(x+128<width-r?78:-78),l+47,width-r-47);
  let py=M.clamp(y-18,t+18,height-b-25);
  for(let j=1;j<24&&placed.some(([a,h])=>Math.abs(a-px)<85&&Math.abs(h-py)<30);j++)
   py=M.clamp(y+(j%2?1:-1)*Math.ceil(j/2)*31,t+18,height-b-25);
  placed.push([px,py]);line([x,y],[px,py]);
  label.style.left=px+'px';label.style.top=py+'px';
  label.classList.toggle('sounding',level>0);label.setAttribute('aria-pressed',String(chosen));
 }
}
function draw(now){
 raf=requestAnimationFrame(draw);
 if(now-last<30&&!dirty)return;
 const dt=Math.min(.1,(now-last)/1000);last=now;
 const st=app.state();
 if(app.printSolid?.enabled)return drawSolid(app.printSolid);
 if(st.layout!==layout)build(st);
 if(!ready)return;
 orbit.update();
 for(const mesh of model.children){
  const {id,kind}=mesh.userData;
  if(kind!=='voice')continue;
  const surface=material(app.budStates.get(id)?.level>0?'active':'voice');
  if(mesh.material!==surface){mesh.material=surface;dirty=true;}
 }
 if(focus!==st.selected||dirty){
  focus=st.selected;
  const item=layout.get(focus),index=st.design.nodes.indexOf(item?.node);
  const part=item?'#'+String(index+1).padStart(2,'0')+' '+M.TYPES[item.node.type].label:'Assembled';
  get('printCaption').textContent=part+' · '+scale*100+'% · '+Math.round(bounds.getSize(screen).y)+' mm tall';
  for(const mesh of model.children){
   const {id,kind}=mesh.userData;
   if(kind==='pipe'||kind==='cap')mesh.material=material(id===focus?'voice':kind);
  }
  renderer.render(scene,camera);dirty=false;
 }
 air(st,now,dt);
}
app.focusBud=id=>{
 const bud=markers.find(m=>m.id===id);
 if(!bud)return;
 const dir=camera.position.clone().sub(orbit.target).normalize();
 orbit.target.copy(bud.point);
 camera.position.copy(bud.point).addScaledVector(dir,Math.min(orbit.maxDistance,360*scale));
 orbit.update();
};
app.fitPrint=fit;
function sync(){
 cancelAnimationFrame(raf);
 if(host.hidden){
  if(!ready&&renderer){reset();layout=stamp=null;}
  return;
 }
 if(failed)return;
 try{if(!renderer)setup();fit();raf=requestAnimationFrame(draw);}
 catch{failed=true;report('3D printing preview needs WebGL. You can still test wind here or switch to Plan.');}
}
new MutationObserver(sync).observe(host,{attributes:true,attributeFilter:['hidden']});
sync();
