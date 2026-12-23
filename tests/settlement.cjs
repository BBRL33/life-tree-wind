'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const read=f=>fs.readFileSync(path.join(__dirname,'../dist',f),'utf8'),url=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
 const T=globalThis.__settlementTHREE=await import(url(read('vendor/three/three.module.min.js'))),drawing=new Proxy({},{get:()=>()=>{},set:()=>true});globalThis.document={createElement:()=>({getContext:()=>drawing})};
 const {createArchitecture}=await import(url(read('architecture.js').replace("import * as THREE from 'three';",'const THREE=globalThis.__settlementTHREE;'))),source=read('scene3d.js'),start=source.indexOf('function buildSettlement('),end=source.indexOf('// End settlement builder.',start);
 assert(start>=0&&end>start);const fades=read('setkit.js').split('const fades=new WeakMap();')[1].split('export function blocksTree')[0].replaceAll('export function','function ');
 const build=new Function('THREE','createArchitecture','const fades=new WeakMap();'+fades+source.slice(start,end)+'\nreturn buildSettlement;')(T,createArchitecture);
 const intersects=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2-.02&&Math.abs(a.z-b.z)<(a.d+b.d)/2-.02;
 const shared=build('city','european',{hazed:m=>m,compact:true,woodsFloor:(x,z)=>x<0&&z<0?1.35:null});
 const district=shared.g.userData.settlement.districts;
 assert(district.length>0&&district.every(b=>b.x<0&&b.z<0),'Woods excludes lots belonging to another tree');
 const facade=shared.g.children.find(m=>m.name.startsWith('District facade'));
 const a=new T.Matrix4();facade.getMatrixAt(0,a);
 assert(Math.abs(a.elements[13]-a.elements[5]/2-1.35)<.001,'district facades sit at their local ground level');
 shared.dispose();
 for(const woods of [false,true]){
  const cafe=build('town','plain',{hazed:m=>m,variant:'detail',woodsFloor:woods?()=>null:null});
  const lane=cafe.g.getObjectByName('District road');
  assert(lane.material.userData.street&&lane.material.map.isDataTexture,'winter café roads retain their setts');
  assert(lane.count>=7,'staggered paving repeats at street scale');
  const gravel=cafe.g.getObjectByName('District ballast').material.map;
  assert(gravel.isDataTexture&&Math.abs(gravel.repeat.x*1.27-(woods?40:210))<1e-4,
   'station gravel has the same scale on each track length');
  const sleepers=cafe.g.getObjectByName('District wood');
  sleepers.getMatrixAt(0,a);
  const top=a.elements[13]+a.elements[5]/2;
  const rails=cafe.g.children.find(m=>m.name==='District rail'&&m.geometry.type==='BoxGeometry');
  let feet=0;
  for(let i=0;i<rails.count;i++){
   rails.getMatrixAt(i,a);
   if(a.elements[0]>30&&Math.abs(a.elements[10]-.19)<.001){
    assert(Math.abs(a.elements[13]-a.elements[5]/2-top)<1e-5,'rail foot sits on the ties');
    feet++;
   }
  }
  assert.equal(feet,2);
  cafe.dispose();
 }
 const summaries=[];
 for(const kind of ['town','city'])for(const compact of [false,true]){
  const s=build(kind,'european',{hazed:m=>m,compact}),meta=s.g.userData.settlement;
  const tiles=s.g.getObjectByName('District ochre'),studs=s.g.getObjectByName('District studs');
  assert.equal(studs.count,12*tiles.count);
  assert(!studs.castShadow&&!tiles.castShadow);
  assert(s.g.getObjectByName('Street leaf drifts').geometry.attributes.color.count>0);
  for(let i=0;i<tiles.count;i++){
   tiles.getMatrixAt(i,a);
   const [x,y,z]=a.elements.slice(12,15).map(Math.abs);
   if(kind==='town')assert(Math.abs(z-10.22)<2.6&&z>7.6&&Math.abs(y-.4365)<1e-5);
   else assert((x<2&&z>6.4||z<2&&x>7.4)&&Math.abs(y-.144)<1e-5);
  }
  if(kind==='city'){
   assert(meta.districts.length>100,'the skyline extends beyond nearby buildings');
   assert(meta.roads.some(r=>Math.abs(r.x)>65&&r.d>10),'outer blocks have cross streets');
   for(const b of meta.districts)for(const road of meta.roads)
    assert(!intersects({...b,w:b.width,d:b.depth},road),'avenue clears each outer facade');
   for(let i=0;i<12;i++)assert(meta.districts.some(b=>Math.cos(Math.atan2(b.z,b.x)-i*Math.PI/6)>.98),
    'distant buildings fill the view at '+i*30+' degrees');
  }
  for(const [i,road] of meta.roads.entries())for(const other of meta.roads.slice(i+1)){
   assert(!intersects(road,other),'road surfaces meet without coplanar overlaps');
  }
  assert(meta.paved,'buildings belong to paved surroundings');assert(meta.buildings>=10,'a settlement surrounds the tree instead of being one isolated prop');assert.equal(!!meta.railway,kind==='town');if(kind==='town'){assert.equal(meta.railway.platforms,2);assert(meta.railway.length>=200,'the railway continues through the scene');}
  let draws=0,triangles=0,buildingCount=0;const rectangles=[],archGroups=[];s.g.updateMatrixWorld(true);
  s.g.traverse(o=>{
   if(o.userData.architecture?.buildings){archGroups.push(o);for(const b of o.userData.architecture.buildings){buildingCount++;if(kind==='town')assert(b.floors<=3,'a small railway town contains no high-rise offices');const p=new T.Vector3(b.x||0,0,b.z||0).applyMatrix4(o.matrixWorld),turn=o.rotation.y,rect={x:p.x,z:p.z,w:Math.abs(Math.cos(turn))*b.width+Math.abs(Math.sin(turn))*b.depth,d:Math.abs(Math.sin(turn))*b.width+Math.abs(Math.cos(turn))*b.depth};rectangles.push(rect);
    for(const road of meta.roads)assert(!intersects(rect,road),'building body crosses a street');if(kind==='town')assert(!intersects(rect,{x:0,z:-10.25,w:210,d:3.8}),'building body crosses the track corridor');
   }}
   if(!o.isMesh)return;draws++;for(const v of o.geometry.attributes.position.array)assert(Number.isFinite(v),'finite construction geometry');if(o.isInstancedMesh)for(const v of o.instanceMatrix.array)assert(Number.isFinite(v),'finite instance transforms');triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);
  });
  for(let i=0;i<rectangles.length;i++)for(let j=i+1;j<rectangles.length;j++)assert(!intersects(rectangles[i],rectangles[j]),'building footprints do not overlap');assert.equal(meta.buildings,buildingCount);assert(draws<260&&triangles<800000,'detail stays within the district draw budget');
  s.root(.58,.8,true);assert(s.pit.visible);assert(s.pit.scale.y>.5,'the tree grows from a raised planted pit');s.root(.58,.8,false);assert(!s.pit.visible,'printing can show its own base');
  s.dress({stars:true,dim:.2},1);s.open(new T.Vector3(4,5,17));assert(archGroups.some(g=>g.visible),'the district remains visible around the tree');assert(archGroups.every(g=>g.scale.x===1&&g.scale.y===1&&g.scale.z===1),'street buildings retain their actual scale');
  const lamps=s.g.children.filter(o=>o.isSpotLight&&o.position.y>o.target.position.y);
  assert.equal(lamps.length,4);
  assert(lamps.every(o=>o.visible&&o.intensity>0),'warm light at night');
  s.dress({stars:false,dim:1},0);
  assert(lamps.every(o=>!o.visible&&!o.intensity),'streetlights off by day');
  assert(s.g.children.some(o=>o.material?.userData.paving),'antialiased paving joints');
  // Follow a real instanced facade from inside the building back to
  // the square. Walls must still occlude the interior on every frame.
  const block=archGroups[0],inside=new T.Box3().setFromObject(block).getCenter(new T.Vector3());
  const outside=new T.Vector3(0,1.61,0);
  const wall=block.children.find(o=>o.name==='Architecture wall box');
  assert(wall?.isInstancedMesh);
  for(let i=0;i<20;i++)s.open(outside,.05);
  const original=wall.material,cast=wall.castShadow;
  for(let i=0;i<20;i++)s.open(inside,.05);
  assert.equal(wall.material.opacity,0);
  assert(wall.material.userData.viewFade,'zero camera opacity is identified separately from a hidden material');
  assert.equal(wall.castShadow,cast);
  const shader={fragmentShader:T.ShaderLib.standard.fragmentShader};
  wall.material.onBeforeCompile(shader);
  assert(shader.fragmentShader.includes('coverageRank>=opacity'));
  assert.equal(wall.material.userData.wallCoverage,true,'WebGPU coverage enabled');
  assert.notEqual(wall.material.customProgramCacheKey(),original.customProgramCacheKey());
  let opacity=0;
  for(let i=0;i<48;i++){
   s.open(outside,.02);
   const mat=wall.material;
   assert(mat.depthWrite&&!mat.transparent,'keep the front wall in the opaque pass');
   assert(mat.opacity>=opacity&&mat.opacity-opacity<.2,'continuous recovery');
   opacity=mat.opacity;
  }
  assert.equal(wall.material,original);
  summaries.push(`${kind}${compact?' compact':''}: ${buildingCount} buildings, ${draws} draws`);s.dispose();
 }
 assert(source.includes("far.visible=!painted&&!!pl.far"),'a city does not fall back to rural hills');
 delete globalThis.__settlementTHREE;delete globalThis.document;
 console.log('PASS settlements: paved context, road and building separation, railway platforms, town height limits, tree pit and budgets; '+summaries.join('; '));
})().catch(e=>{console.error(e);process.exitCode=1;});
