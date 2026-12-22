/* Procedural architecture for story settings. Windows are openings between solid
   piers and floor bands, with recessed glass and projecting stonework. Repeated
   detail is instanced; no window-grid texture is wrapped around a box. */
import * as THREE from 'three';

const PALETTES={
 european:['#d7c9af','#c6a783','#c6bbb0','#d8c4aa','#b9b0a2','#d9cbb9'],
 contemporary:['#b69b86','#c6c4bb','#8f6c58','#b8beb9','#c9b69b','#a3a5a0']
};
const TONES={white:'#e5dfd2',red:'#b07764',blue:'#8295a0',green:'#9aa48c',yellow:'#ceb88c',grey:'#aaa9a2',black:'#736d67',wood:'#b29b7d'};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const mix=(a,b,k)=>'#'+new THREE.Color(a).lerp(new THREE.Color(b),k).getHexString();

export function createArchitecture({hazed=m=>m,seeded}){
 const fallbackSeed=text=>{let v=2166136261;for(const c of String(text))v=Math.imul(v^c.charCodeAt(0),16777619);return()=>((v=Math.imul(v,1664525)+1013904223>>>0)/4294967296);};
 const random=seeded||fallbackSeed;
 function builder(identity){
  const g=new THREE.Group(),rnd=random(identity),batches=new Map(),materials=new Map(),geometries=new Map(),textures=[],night=[];
  const stats={profile:'',buildings:[],features:{windows:0,recessedOpenings:0,balconies:0,entrances:0,roofDetails:0,streetDetails:0},drawCalls:0,instances:0,triangles:0};
  g.name='Architecture';
  // Low-contrast mineral variation supports the geometry; joints, frames and
  // roofs still have depth when seen in silhouette or under grazing light.
  function texture(kind){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),r=random(identity+':'+kind);x.fillStyle=kind==='roof'?'#d2ccc5':'#eeeae2';x.fillRect(0,0,128,128);
   for(let i=0;i<1700;i++){const n=kind==='roof'?100+r()*70:160+r()*80;x.fillStyle=`rgba(${n},${n},${n},${.035+r()*.12})`;x.fillRect(r()*128,r()*128,1+r()*3,.5+r()*2);}
   if(kind==='mineral')for(let i=0;i<28;i++){x.fillStyle='rgba(108,97,80,.035)';x.fillRect(r()*128,0,1+r()*4,128);}
   if(kind==='wood')for(let i=0;i<18;i++){x.strokeStyle='rgba(67,51,33,.14)';x.lineWidth=.4+r()*.8;x.beginPath();const xx=r()*128;x.moveTo(xx,0);x.bezierCurveTo(xx+8,40,xx-7,90,xx+4,128);x.stroke();}
   const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;textures.push(t);return t;}
  const maps={mineral:texture('mineral'),wood:texture('wood'),roof:texture('roof')};
  function material(id){if(!materials.has(id)){const options={color:'#ffffff',roughness:.85};if(['wall','stone','paving'].includes(id))options.map=maps.mineral;
    if(id==='wood'){options.map=maps.wood;options.roughness=.72;}
    if(id==='roof'){options.map=maps.roof;options.roughness=.88;}
    if(id==='metal'){options.roughness=.47;options.metalness=.64;}
    if(id==='glass'){options.roughness=.22;options.metalness=.35;options.envMapIntensity=.8;}
    if(id==='litglass'){options.roughness=.35;options.metalness=.12;options.emissive='#ffd395';options.emissiveIntensity=.02;}
    if(id==='shadow')options.roughness=1;
    const m=hazed(new THREE.MeshStandardMaterial(options));
    if(id==='glass'||id==='litglass')m.userData.glazing=true;
    if(id==='litglass'){
     // Keep the geometry and the single instanced draw. Choose a room from
     // the pane's local transform, so changing camera or lamp time cannot
     // move the shade or change the colour temperature of a room.
     const before=m.onBeforeCompile,key=m.customProgramCacheKey();
     m.customProgramCacheKey=()=>key+'-lit-pane';
     m.onBeforeCompile=function(shader,renderer){
      before.call(this,shader,renderer);
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRoom;')
       .replace('#include <project_vertex>',`#include <project_vertex>
       vRoom=vec3(uv,.5);
       #ifdef USE_INSTANCING
        vRoom.z=fract(dot(instanceMatrix[3].xyz,vec3(.7823,.3367,.5111)));
       #endif`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRoom;')
       .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float room=vRoom.z,heat=fract(room*17.3);
        float hem=.57+.56*fract(room*5.67);
        float shade=1.-.74*smoothstep(hem-.012,hem+.012,vRoom.y);
        float folds=mix(1.,.69+.17*cos(vRoom.x*35.+room*20.),smoothstep(.16,.45,abs(vRoom.x-.5)));
        float lamp=1.-smoothstep(.06,.72,length(vRoom.xy-vec2(.2+.6*heat,.57)));
        totalEmissiveRadiance*=mix(vec3(1.,.71,.46),vec3(.76,1.01,1.48),heat*heat)
          *shade*folds*(.52+room*.8)*(.43+1.28*lamp);`);
     };
     night.push(k=>{m.emissiveIntensity=.02+1.75*k;});
    }
    materials.set(id,m);}return materials.get(id);}
  function geometry(id){if(!geometries.has(id)){let geo;if(id==='box')geo=new THREE.BoxGeometry(1,1,1);else if(id==='cylinder')geo=new THREE.CylinderGeometry(1,1,1,10);else if(id==='arch')geo=new THREE.TorusGeometry(1,.09,5,18,Math.PI);else if(id==='ball')geo=new THREE.SphereGeometry(1,9,7);else if(id==='cone')geo=new THREE.ConeGeometry(1,1,12);geometries.set(id,geo);}return geometries.get(id);}
  function put(shape,mat,size,pos,color,rotation=[0,0,0]){const key=shape+':'+mat;if(!batches.has(key))batches.set(key,{shape,mat,items:[]});batches.get(key).items.push({size,pos,color,rotation});}
  const box=(mat,size,pos,color,rotation)=>put('box',mat,size,pos,color,rotation);
  const cylinder=(mat,r,h,pos,color,rotation)=>put('cylinder',mat,[r,h,r],pos,color,rotation);
  function rod(a,b,r,color,mat='metal'){const v=new THREE.Vector3(...b).sub(new THREE.Vector3(...a)),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize());const e=new THREE.Euler().setFromQuaternion(q);cylinder(mat,r,v.length(),a.map((x,i)=>(x+b[i])/2),color,[e.x,e.y,e.z]);}
  function unique(geo,mat,pos,color,rotation=[0,0,0]){const m=material(mat).clone();m.color.set(color);const mesh=new THREE.Mesh(geo,m);mesh.position.set(...pos);mesh.rotation.set(...rotation);mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);stats.drawCalls++;stats.triangles+=(geo.index?geo.index.count:geo.attributes.position.count)/3;return mesh;}
  function finish(far){const matrix=new THREE.Matrix4(),position=new THREE.Vector3(),scale=new THREE.Vector3(),quaternion=new THREE.Quaternion(),euler=new THREE.Euler();
   for(const {shape,mat,items}of batches.values()){const geo=geometry(shape),mesh=new THREE.InstancedMesh(geo,material(mat),items.length);mesh.name='Architecture '+mat+' '+shape;mesh.castShadow=mesh.receiveShadow=true;items.forEach((it,i)=>{position.set(...it.pos);scale.set(...it.size);quaternion.setFromEuler(euler.set(...it.rotation));matrix.compose(position,quaternion,scale);mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new THREE.Color(it.color));});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.computeBoundingBox();g.add(mesh);stats.drawCalls++;stats.instances+=items.length;stats.triangles+=(geo.index?geo.index.count:geo.attributes.position.count)/3*items.length;}
   g.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(g),size=bounds.getSize(new THREE.Vector3());stats.height=+size.y.toFixed(3);g.userData.architecture=stats;
   let disposed=false;const dispose=()=>{if(disposed)return;disposed=true;const geos=new Set(),mats=new Set(),maps=new Set();g.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){mats.add(m);for(const t of Object.values(m))if(t?.isTexture)maps.add(t);}});geos.forEach(x=>x.dispose());mats.forEach(x=>x.dispose());maps.forEach(x=>x.dispose());};
   return {g,w:size.x,d:size.z,far,dress:k=>night.forEach(f=>f(clamp(k,0,1))),dispose};}
  return {g,rnd,stats,box,cylinder,rod,put,unique,finish};
 }
 // A face uses u horizontally and v outward. A single construction serves all
 // four sides, so orbiting reveals real side windows rather than a blank wall.
 function face(B,cx,cz,angle,width,depth){const c=Math.cos(angle),s=Math.sin(angle),point=(u,y,v)=>[cx+u*c+v*s,y,cz-u*s+v*c];return {point,box:(mat,w,h,d,u,y,v,color)=>B.box(mat,[w,h,d],point(u,y,v),color,[0,angle,0]),rod:(a,b,r,col,mat)=>B.rod(point(...a),point(...b),r,col,mat),angle,width,depth};}
 function window(B,F,u,y,w,h,{color,ornate=false,balcony=false,shutters=false,lit=false}={}){
  const trim=mix(color||'#cabdaa','#f7f0dd',.45),dark='#3a494b',back=-.22,glass=lit?'litglass':'glass';B.stats.features.windows++;B.stats.features.recessedOpenings++;
  F.box('shadow',w,h,.035,u,y,back-.02,'#283234');F.box(glass,w-.1,h-.12,.026,u,y,back+.025,lit?'#c8b79a':['#566e78','#647c82','#49626b'][Math.floor(B.rnd()*3)]);
  // Jambs bridge the full depth from masonry face to the glazing.
  for(const side of [-1,1]){F.box('stone',.1,h+.12,.29,u+side*w/2,y,-.085,trim);F.box('wood',.045,h-.12,.046,u+side*(w/2-.08),y,back+.071,'#d4c9b4');}
  F.box('stone',w+.2,.13,.36,u,y-h/2-.04,.045,trim);F.box('stone',w+.2,.12,.24,u,y+h/2+.035,-.01,trim);
  F.box('wood',.046,h-.12,.036,u,y,back+.078,'#d4c9b4');
  F.box('wood',w-.18,.04,.036,u,y+h*.12,back+.076,'#d4c9b4');
  // A rolled blind sits above the glazing. The former solid panel
  // intersected the glass, sash and crossbar partway down the pane.
  if(B.rnd()<.45){
   const drop=.075+B.rnd()*.085;
   F.box('wood',w-.21,drop,.012,u,y+h/2-.066-drop/2,back+.048,'#aa987e');
  }
  if(ornate){F.box('stone',w+.38,.08,.28,u,y+h/2+.14,.06,trim);F.box('stone',.15,.2,.19,u,y+h/2+.13,.14,mix(trim,'#7f786b',.16));}
  if(shutters)for(const side of [-1,1]){F.box('wood',w*.33,h,.055,u+side*w*.75,y,.1,'#596b5d');for(let j=0;j<7;j++)F.box('wood',w*.29,.035,.07,u+side*w*.75,y-h*.42+j*h*.14,.14,'#70806d');}
  if(balcony){B.stats.features.balconies++;const out=.65,W=w+.54,by=y-h/2-.11;F.box('stone',W,.13,.86,u,by,.3,trim);F.rod([u-W/2,by+.88,out],[u+W/2,by+.88,out],.023,'#384541');F.rod([u-W/2,by+.08,out],[u+W/2,by+.08,out],.018,'#384541');for(let i=0;i<7;i++){const x=u-W/2+i*W/6;F.rod([x,by+.08,out],[x,by+.88,out],.015,'#384541');}for(const side of [-1,1])F.rod([u+side*W/2,by+.88,.04],[u+side*W/2,by+.88,out],.023,'#384541');}
 }
 function entrance(B,F,u,y=0,{width=1.2,height=2.4,stone='#c7b99e',arch=false,canopy=false}={}){B.stats.features.entrances++;const w=width,h=height;
  F.box('shadow',w,h,.05,u,y+h/2,-.24,'#263434');F.box('wood',w-.16,h-.12,.06,u,y+h/2,-.17,'#435148');
  for(const side of [-1,1]){F.box('stone',.17,h+.14,.4,u+side*w/2,y+h/2,-.02,stone);F.box('glass',w*.32,h*.46,.025,u+side*w*.23,y+h*.64,-.13,'#607477');F.box('wood',w*.32,h*.22,.05,u+side*w*.23,y+h*.17,-.12,'#34463d');F.rod([u+side*.09,y+h*.4,-.065],[u+side*.09,y+h*.58,-.065],.017,'#b29b65');}
  F.box('stone',w+.34,.19,.4,u,y+h+.03,.005,stone);F.box('stone',w+.58,.12,.58,u,y+.06,.2,'#a9aa9d');
  if(arch){const pos=F.point(u,y+h-.02,.08);B.put('arch','stone',[w*.55,w*.55,1],pos,stone,[0,F.angle,0]);F.box('stone',.18,.28,.28,u,y+h+w*.52,.09,mix(stone,'#eee8d8',.3));}
  if(canopy){F.box('metal',w+1,.1,1.1,u,y+h+.32,.48,'#405654');for(const side of [-1,1])F.rod([u+side*(w/2+.25),y+h+.8,.02],[u+side*(w/2+.25),y+h+.35,.95],.018,'#384b48');}
 }
 function roof(B,{x,z,w,d,y,kind='gable',color='#785347',wallColor='#c5baa3',dormers=0}){
  const rise=kind==='mansard'?1.65:Math.min(2.6,d*.36),len=w+.6,half=(d+.6)/2;
  if(kind==='gable'){
   // Ridge runs along the street. Masonry gables close the two ends; the roof
   // itself is two thin sloping planes with an overhang, not a solid wedge.
   const shape=new THREE.Shape();shape.moveTo(-d/2,0);shape.lineTo(0,rise-.08);shape.lineTo(d/2,0);shape.closePath();const geo=new THREE.ExtrudeGeometry(shape,{depth:w,bevelEnabled:false});geo.translate(0,0,-w/2);B.unique(geo,'wall',[x,y,z],wallColor,[0,Math.PI/2,0]);
   const slope=Math.atan2(rise,half),run=Math.hypot(half,rise),rows=Math.max(7,Math.round(run/.28)),columns=Math.max(9,Math.round(len/.3));
   for(const side of [-1,1]){B.box('roof',[len,.11,run+.04],[x,y+rise/2,z+side*half/2],color,[side*slope,0,0]);for(const end of [-1,1])B.box('wood',[.09,.15,run+.08],[x+end*len/2,y+rise/2,z+side*half/2],'#8d8b76',[side*slope,0,0]);
    for(let r=0;r<rows;r++){const q=(r+.45)/rows,zz=z+side*half*(1-q),yy=y+rise*q+.075;for(let j=0;j<columns;j++){const xx=x-len/2+(j+.5)*len/columns+(r%2?.025:0);B.box('roof',[len/columns-.018,.055,run/rows+.045],[xx,yy,zz],mix(color,r%3===0?'#d5b595':'#463f3b',.1+B.rnd()*.1),[side*slope,0,0]);}}
   }
   B.cylinder('roof',.1,len+.12,[x,y+rise+.1,z],mix(color,'#d2b295',.18),[0,0,Math.PI/2]);
  }else{
   // Four sloped sides close a real hipped mansard roof; the flat top is zinc.
   const bottom=[[-w/2-.3,0,-d/2-.3],[w/2+.3,0,-d/2-.3],[w/2+.3,0,d/2+.3],[-w/2-.3,0,d/2+.3]],top=[[-w/2+.7,rise,-d/2+.7],[w/2-.7,rise,-d/2+.7],[w/2-.7,rise,d/2-.7],[-w/2+.7,rise,d/2-.7]],positions=[...bottom,...top].flat(),indices=[];
   for(let i=0;i<4;i++){const j=(i+1)%4;indices.push(i,i+4,j,j,i+4,j+4);}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();B.unique(geo,'roof',[x,y,z],color);
   B.box('metal',[w-1.35,.08,d-1.35],[x,y+rise,z],'#65716b');for(const side of [-1,1])for(let r=0;r<6;r++){const q=(r+.5)/6;B.box('roof',[w+.6-q*2,.035,.17],[x,y+rise*q+.03,z+side*(half-q)],mix(color,'#b5b5a1',.1),[side*Math.atan2(rise,1),0,0]);}
  }
  B.stats.features.roofDetails++;B.box('stone',[w+.65,.14,d+.65],[x,y-.07,z],'#b0aa98');
  for(const side of [-1,1])B.cylinder('metal',.06,len,[x,y+.03,z+side*(half+.015)],'#56645f',[0,0,Math.PI/2]);
  const chimneyX=x+w*.24,chimneyZ=z-d*.21,chimneyY=y+rise*.48;B.box('wall',[.56,1.26,.64],[chimneyX,chimneyY+.48,chimneyZ],'#8c6957');B.box('stone',[.7,.12,.78],[chimneyX,chimneyY+1.14,chimneyZ],'#b7ae99');for(const sx of [-.14,.14]){B.cylinder('roof',.105,.32,[chimneyX+sx,chimneyY+1.35,chimneyZ],'#85604d');B.cylinder('shadow',.075,.013,[chimneyX+sx,chimneyY+1.515,chimneyZ],'#29312e');}B.stats.features.roofDetails+=3;
  for(let i=0;i<dormers;i++){const xx=x+(i-(dormers-1)/2)*1.8,zz=z+d/2+(kind==='mansard'?.2:-.35),yy=y+.35;B.box('wall',[1.02,1.12,.75],[xx,yy+.5,zz-.49],wallColor);for(const side of [-1,1])B.box('wall',[.19,.8,.26],[xx+side*.415,yy+.55,zz+.02],wallColor);B.box('wall',[1.02,.21,.26],[xx,yy+.045,zz+.02],wallColor);B.box('wall',[1.02,.11,.26],[xx,yy+1.005,zz+.02],wallColor);const F=face(B,xx,zz+.15,0,1,1);window(B,F,0,yy+.55,.64,.8,{color:wallColor,lit:B.rnd()<.28});const ss=new THREE.Shape();ss.moveTo(-.64,0);ss.lineTo(0,.5);ss.lineTo(.64,0);ss.closePath();const dg=new THREE.ExtrudeGeometry(ss,{depth:.95,bevelEnabled:false});dg.translate(0,0,-.65);B.unique(dg,'roof',[xx,yy+1.05,zz],color);B.stats.features.roofDetails++;}
  return rise;
 }
 function building(B,opt){const {x,z,w,d,floors,type,color}=opt,classic=type!=='office',floor=classic?2.75:2.9,ground=3.25,height=ground+(floors-1)*floor,base=.18,trim=mix(color,'#eee4ce',.46),brick=type==='brick';
  const item={id:'building-'+(B.stats.buildings.length+1),type,floors,width:w,depth:d,x,z,height:height+base,windows:0};const before=B.stats.features.windows;
  B.box('stone',[w+.18,.3,d+.18],[x,.15,z],'#8b8e84');
  // Recessed structural core: the four outer façades are assembled around open bays.
  B.box('wall',[w-.52,height-.2,d-.52],[x,base+(height-.2)/2,z],mix(color,'#313a35',.5));
  const sides=[face(B,x,z+d/2,0,w,d),face(B,x+w/2,z,Math.PI/2,d,w),face(B,x,z-d/2,Math.PI,w,d),face(B,x-w/2,z,-Math.PI/2,d,w)];
  sides.forEach((F,side)=>{const front=side===0,bays=Math.max(2,Math.round(F.width/(classic?1.7:1.55))),pitch=F.width/bays,ww=pitch*(classic?.54:.72),winH=classic?1.6:1.85;
   for(let storey=0;storey<floors;storey++){const bot=base+(storey?ground+(storey-1)*floor:0),fh=storey?floor:ground,wy=bot+fh*.56,wh=storey?winH:2.1;
    // Solid piers run floor-to-floor. Each opening gets its own upper and
    // lower wall panels, so the entrance remains open all the way to its sill.
    for(let j=0;j<=bays;j++){const pw=pitch-ww,uu=-F.width/2+j*pitch;F.box('wall',j===0||j===bays?pw/2:pw,fh,.3,uu+(j===0?pw/4:j===bays?-pw/4:0),bot+fh/2,-.15,color);}
    for(let j=0;j<bays;j++){const u=-F.width/2+(j+.5)*pitch,isDoor=front&&storey===0&&j===(type==='office'?0:Math.floor(bays/2)),bottom=isDoor?bot:wy-wh/2,top=isDoor?bot+2.5:wy+wh/2;
     if(bottom>bot)F.box('wall',ww,bottom-bot,.3,u,(bottom+bot)/2,-.15,color);if(bot+fh>top)F.box('wall',ww,bot+fh-top,.3,u,(bot+fh+top)/2,-.15,color);
     if(isDoor){entrance(B,F,u,base,{width:ww,height:2.5,stone:trim,arch:type==='townhouse',canopy:type==='office'});continue;}
     if(front&&storey===0){window(B,F,u,wy,ww,wh,{color,lit:B.rnd()<.65});F.box('wood',ww+.1,.23,.1,u,bot+fh-.19,.08,type==='brick'?'#5b645b':'#58716c');if(classic&&j%2===0){F.box('wood',ww+.3,.1,.88,u,bot+fh-.332,.4,type==='brick'?'#7c4f3d':'#62776e');for(const s of [-1,1])F.rod([u+s*ww*.45,bot+fh-.35,.05],[u+s*ww*.45,bot+fh-.37,.8],.012,'#4f5d53');}}
     else window(B,F,u,wy,ww,wh,{color,ornate:type==='townhouse'||type==='stone',balcony:front&&storey>0&&(type==='apartment'&&j%2===0||type==='townhouse'&&storey===1&&j===Math.floor(bays/2)),shutters:type==='townhouse'&&storey>0&&side!==2&&j===0,lit:B.rnd()<.32});
    }
    if(storey>0&&classic)F.box('stone',F.width+.07,.09,.36,0,bot+.05,.025,mix(trim,'#7c8176',.15));
    if(brick)for(let row=0;row<Math.floor(fh/.23);row++){const yy=bot+row*.23;if(yy>wy-wh/2-.03&&yy<wy+wh/2+.03)continue;F.box('stone',F.width,.013,.012,0,yy,.006,mix(color,'#c1b39a',.35));}
   }
   // Cornice has a shadow line, fascia and projecting cap, not one oversized block.
   for(const [dy,h,pr]of [[-.16,.08,.09],[-.045,.12,.17],[.06,.08,.25]])F.box('stone',F.width+.16,h,.3+pr,0,base+height+dy,pr/2,trim);
   if(classic)for(const s of [-1,1])for(let j=0;j<Math.ceil(height/.55);j++)F.box('stone',.3,.28,.08,s*(F.width/2-.15),base+j*.55+.14,.03,mix(trim,color,.22));
   // Downpipes sit at construction joints, with a shoe turned toward the pavement.
   if(side<2){const u=F.width/2-.12;F.rod([u,.22,.15],[u,base+height-.2,.15],.035,'#5b645b');F.rod([u,.22,.15],[u,.12,.32],.035,'#5b645b');}
  });
  if(type==='office'){
   // An occupied roof terrace and stepped penthouse break the upper silhouette.
   B.box('stone',[w-.2,.18,d-.2],[x,base+height+.13,z],'#969e94');
   const sw=w*.62,sd=d*.66,sh=2.4;B.box('metal',[sw,sh,sd],[x+.15,base+height+sh/2+.25,z-.3],'#747e7b');
   for(const side of [-1,1]){const F=face(B,x+.15,z-.3+side*sd/2,side>0?0:Math.PI,sw,sd);for(let j=0;j<4;j++)F.box('glass',sw/4-.08,1.7,.03,-sw/2+(j+.5)*sw/4,base+height+1.5,.025,'#586f76');}
   B.box('metal',[sw+.2,.12,sd+.2],[x+.15,base+height+sh+.31,z-.3],'#52655e');
   for(const s of [-1,1]){B.box('stone',[w,.5,.14],[x,base+height+.45,z+s*(d/2-.1)],'#a7aca0');B.box('stone',[.14,.5,d],[x+s*(w/2-.1),base+height+.45,z],'#a7aca0');}
   for(let i=0;i<2;i++){B.box('metal',[.8,.55,.72],[x-w*.3+i*1.25,base+height+.52,z+d*.25],'#8b9590');B.cylinder('metal',.2,.04,[x-w*.3+i*1.25,base+height+.815,z+d*.25],'#3a4746');}
   B.stats.features.roofDetails+=5;item.height+=sh+.4;
  }else{const rise=roof(B,{x,z,w,d,y:base+height+.13,kind:type==='stone'?'mansard':'gable',color:type==='brick'?'#625e56':type==='stone'?'#596b68':'#8d6550',wallColor:color,dormers:opt.european?Math.min(3,Math.floor(w/2.3)):0});item.height+=rise+1;}
  item.windows=B.stats.features.windows-before;B.stats.buildings.push(item);return item;
 }
 function street(B,width,depth,front){const paving='#b7b4a5';B.box('paving',[width,.13,depth],[0,.065,front],'#aaa99a');const rows=3,cols=Math.ceil(width/.72);for(let r=0;r<rows;r++)for(let j=0;j<cols;j++){const x=-width/2+(j+.5)*width/cols;B.box('paving',[width/cols-.025,.024,depth/rows-.025],[x,.142,front-depth/2+(r+.5)*depth/rows],mix(paving,'#777f70',B.rnd()*.12));}
  B.box('stone',[width,.18,.15],[0,.09,front+depth/2],'#c5c4b5');
  for(const x of [-width*.36,width*.27]){const z=front+depth*.23;B.cylinder('metal',.06,2.9,[x,1.58,z],'#425248');B.cylinder('metal',.14,.14,[x,.24,z],'#637163');B.box('metal',[.38,.08,.38],[x,3.06,z],'#3e5048');B.box('litglass',[.24,.32,.24],[x,2.85,z],'#c9c1a4');B.box('metal',[.35,.06,.35],[x,2.67,z],'#3e5048');B.stats.features.streetDetails++;}
  for(const x of [-width*.18,width*.43]){const z=front+.18;B.box('stone',[.65,.54,.6],[x,.42,z],'#8c9282');for(let j=0;j<3;j++)B.put('ball','wall',[.28,.35,.25],[x+(j-1)*.18,.87,z],'#536e49');B.stats.features.streetDetails++;}
 }
 function city(tone,ctx={}){const european=ctx.architecture==='european',town=ctx.settlement==='town',profile=town?'town':european?'european':'contemporary',palette=european?'european':'contemporary',B=builder('city:'+profile+':'+(tone||'plain')+':'+String(ctx.architectureSeed||'main').slice(0,120));B.stats.profile=profile;B.stats.settlement=town?'town':'city';
  const specs=town&&!european?[
   {w:6.1,d:5.8,floors:2,type:'brick'},{w:7.2,d:6.2,floors:2,type:'apartment'},
   {w:6.7,d:5.8,floors:3,type:'apartment'},{w:7.4,d:6.8,floors:2,type:'brick'},{w:6,d:5.9,floors:2,type:'apartment'}
  ]:town?[
   {w:6.1,d:5.8,floors:2,type:european?'townhouse':'brick'},
   {w:7.2,d:6.2,floors:2,type:'townhouse'},
   {w:6.7,d:5.8,floors:3,type:'stone'},
   {w:7.4,d:6.8,floors:2,type:'townhouse'},
   {w:6,d:5.9,floors:2,type:european?'townhouse':'brick'}
  ]:european?[
   {w:6.1,d:5.8,floors:3,type:'townhouse'},
   {w:7.2,d:6.2,floors:4,type:'stone'},
   {w:5.6,d:5.6,floors:3,type:'townhouse'},
   {w:7.4,d:6.8,floors:5,type:'stone'},
   {w:6,d:5.9,floors:3,type:'townhouse'}
  ]:[
   {w:6.1,d:5.8,floors:3,type:'brick'},
   {w:7.2,d:6.2,floors:5,type:'office'},
   {w:6.7,d:5.8,floors:4,type:'apartment'},
   {w:7.4,d:6.8,floors:6,type:'office'},
   {w:6,d:5.9,floors:3,type:'brick'}
  ];
  // A block seed changes the ordering and finish, while keeping one coherent
  // street wall and the settlement's storey limits.
  if(ctx.architectureSeed){const shift=Math.floor(B.rnd()*specs.length);specs.push(...specs.splice(0,shift));if(B.rnd()<.5)specs.reverse();}
  const width=specs.reduce((s,b)=>s+b.w,0)+.11*(specs.length-1);let x=-width/2;
  specs.forEach((spec,i)=>{let color=PALETTES[palette][i];if(ctx.architectureSeed)color=mix(color,B.rnd()<.5?'#dbd6c7':'#a1917e',B.rnd()*.16);if(Object.hasOwn(TONES,tone))color=mix(color,TONES[tone],.18);const z=-spec.d/2+(i===3?-.5:0);building(B,{...spec,x:x+spec.w/2,z,color,european});x+=spec.w+.11;});
  street(B,width+1.3,1.8,.95);return B.finish(1);
 }
 function house(tone,ctx={}){
  const modern=ctx.architecture==='contemporary',finish=modern?'#adbfc2':'#d7cbb4';
  const B=builder('house:'+(tone||'plain')),wall=Object.hasOwn(TONES,tone)?mix(finish,TONES[tone],.45):finish;
  B.stats.profile=modern?'modern-house':'cottage';
  const w=5.2,d=4.5,body=3.1,base=.4;B.box('stone',[w+.3,.4,d+.3],[0,.2,0],'#999b89');B.box('wall',[w-.48,body-.1,d-.48],[0,base+(body-.1)/2,0],mix(wall,'#485141',.45));
  const sides=[face(B,0,d/2,0,w,d),face(B,w/2,0,Math.PI/2,d,w),face(B,0,-d/2,Math.PI,w,d),face(B,-w/2,0,-Math.PI/2,d,w)];
  sides.forEach((F,i)=>{const ww=modern?1.28:.95,wh=modern?2.02:1.35,y=base+1.75,positions=i===0?[-1.65,1.55]:[-F.width*.27,F.width*.27];
   let left=-F.width/2;const holes=[...positions.map(u=>({u,w:ww,bottom:y-wh/2,top:y+wh/2})),...(i===0?[{u:0,w:1.1,bottom:base,top:base+2.35}]:[])].sort((a,b)=>a.u-b.u);for(const hole of holes){const end=hole.u-hole.w/2;if(end>left)F.box('wall',end-left,body,.3,(left+end)/2,base+body/2,-.15,wall);if(hole.bottom>base)F.box('wall',hole.w,hole.bottom-base,.3,hole.u,(hole.bottom+base)/2,-.15,wall);if(hole.top<base+body)F.box('wall',hole.w,base+body-hole.top,.3,hole.u,(base+body+hole.top)/2,-.15,wall);left=hole.u+hole.w/2;}if(left<F.width/2)F.box('wall',F.width/2-left,body,.3,(left+F.width/2)/2,base+body/2,-.15,wall);
   positions.forEach((u,j)=>window(B,F,u,y,ww,wh,{color:wall,shutters:!modern&&i<2,lit:(i+j)%3===0}));if(i===0)entrance(B,F,0,base,{width:1.1,height:2.35,stone:'#c4b89f',canopy:false});
   for(const side of [-1,1])for(let j=0;j<6;j++)F.box('stone',.28,.25,.1,side*(F.width/2-.14),base+.2+j*.48,.025,mix(wall,'#b3aa92',.25));F.box('stone',F.width+.12,.12,.42,0,base+body-.02,.04,'#b2ab98');if(i<2)F.rod([F.width/2-.1,.18,.18],[F.width/2-.1,body+.2,.18],.035,'#5c6859');
  });
  const rise=modern?.86:roof(B,{x:0,z:0,w,d,y:body+base+.08,color:'#81634e',wallColor:wall,dormers:1});
  if(modern){
   B.box('roof',[w+.8,.26,d+.8],[0,base+body+.12,0],'#404952');
   B.box('stone',[w+.54,.12,d+.54],[0,base+body+.32,0],'#ccd7cf');
   for(let i=-1;i<=1;i++)B.box('roof',[1.26,.09,2],[i*1.36,base+body+.62,-.45],'#284759',[.19,0,0]);
   for(let i=0;i<8;i++)B.box('wood',[.082,body,.15],[w*.5-.69+i*.09,base+body/2,d/2+.1],'#895739');
  }
  // A small timber porch gives the front a human scale and casts real shade.
  B.box('stone',[1.9,.13,1.1],[0,.065,d/2+.52],'#aaa995');B.box('stone',[1.55,.12,.83],[0,.19,d/2+.44],'#b8b49e');for(const side of [-1,1]){B.box('wood',[.12,2.46,.12],[side*.85,1.43,d/2+.9],'#6d7460');B.rod([side*.85,2.38,d/2+.9],[side*.51,2.78,d/2+.9],.035,'#656e5b','wood');}B.box('wood',[1.94,.13,1.2],[0,2.7,d/2+.45],'#6c775f',[.12,0,0]);B.box('roof',[2.03,.08,1.3],[0,2.81,d/2+.43],'#6c6d5a',[.12,0,0]);
  for(const side of [-1,1]){B.box('stone',[.64,.36,.5],[side*1.65,.38,d/2+.42],'#8d927c');for(let j=0;j<3;j++)B.put('ball','wall',[.2,.22,.17],[side*1.65+(j-1)*.15,.66,d/2+.42],'#5b754e');}
  B.box('paving',[2.05,.045,1.35],[0,.0225,d/2+1.42],'#b4ad97');B.stats.features.streetDetails+=3;B.stats.buildings.push({id:'house',type:'cottage',floors:1,width:w,depth:d,height:body+rise+.6,windows:B.stats.features.windows});return B.finish(2);
 }
 return {city,house};
}
