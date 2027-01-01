'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 // Load the shipped Three.js build in Node; canvas drawing is irrelevant to
 // solid geometry and is stubbed, while bounds and transforms are real Three.
 const moduleURL=src=>'data:text/javascript;base64,'+Buffer.from(src).toString('base64');
 globalThis.__sceneTestTHREE=await import(moduleURL(fs.readFileSync(path.join(__dirname,'../dist/vendor/three/three.module.min.js'),'utf8')));
 const canvasContext=new Proxy({},{get:(_,key)=>key==='measureText'?()=>({width:10}):()=>{},set:()=>true});
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>canvasContext})};
 const architectureSource=fs.readFileSync(path.join(__dirname,'../dist/architecture.js'),'utf8').replace("import * as THREE from 'three';",'const THREE=globalThis.__sceneTestTHREE;');
 globalThis.__sceneTestArchitecture=await import(moduleURL(architectureSource));
 const source=fs.readFileSync(path.join(__dirname,'../dist/setkit.js'),'utf8').replace("import * as THREE from 'three';",'const THREE=globalThis.__sceneTestTHREE;').replace(/import \{createArchitecture\} from '\.\/architecture\.js\?v=\d+';/,'const {createArchitecture}=globalThis.__sceneTestArchitecture;');
 const S=await import(moduleURL(source)),THREE=globalThis.__sceneTestTHREE;
 const seeded=text=>{let x=17;for(const c of text)x=(x*31+c.charCodeAt(0))>>>0;return()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);};
 const kit=S.makeSet({hazed:m=>m,glowTex:new THREE.Texture(),seeded}),flat=()=>({height:0,land:true});
 for(const part of kit.kinds){kit.set([{part,at:'left'}],{reach:2,groundAt:flat,terrainKey:part});assert.equal(kit.count,1,part+' can stand on flat land');kit.group.traverse(o=>{if(!o.isMesh)return;for(const v of o.geometry.attributes.position.array)assert(Number.isFinite(v),part+' has finite vertices');});const q=kit.placement[0];assert(q.y>=0,part+' does not sink into the ground');assert.equal(kit.group.children[0].scale.x,1,'same real scale in all places');}
 const {collectWalkShapes}=await import(moduleURL(fs.readFileSync(path.join(__dirname,'../dist/walk.js'),'utf8')));
 for(const part of kit.kinds){
  kit.set([{part,at:'left'}],{reach:2,groundAt:flat,terrainKey:part});
  kit.dress({stars:1,dim:.3});kit.tick(.72);
  const solids=collectWalkShapes(THREE,kit.group);
  assert(solids.length&&solids.every(s=>[s.x,s.z,s.top,s.bottom,s.r].every(Number.isFinite)),part+' needs finite contact geometry');
  assert(solids.some(s=>s.part===part),part+' requires its own collision area');
  let meshes=0,casters=0,spots=0;
  kit.group.traverse(o=>{
   if(o.isSpotLight&&o.visible&&o.intensity>0)spots++;
   if(!o.isMesh)return;
   meshes++;if(o.castShadow)casters++;
   assert(o.geometry.attributes.normal,part+' needs shading normals');
  });
  assert(meshes&&casters,part+' must cast shadows');
  if(part==='bridge')assert(solids.some(s=>s.kind==='bridge'));
  if(part==='lighthouse'){
   assert.equal(spots,2);
   assert(kit.group.getObjectByName('Mortared lighthouse foundation'));
   const beam=kit.group.getObjectByName('Rotating Fresnel optic'),p=beam.getWorldPosition(new THREE.Vector3());
   kit.tick(2.72);assert(beam.getWorldPosition(new THREE.Vector3()).distanceTo(p)>.3);
   kit.dress({stars:0,dim:1});assert(!beam.visible);
  }
 }
 console.log('PASS contact geometry, shading normals and shadow casters on '+kit.kinds.length+' props');
 kit.set([{part:'lighthouse',at:'far-right'}],{sea:true,terrainKey:'deep bay',groundAt:()=>({height:-3,land:false})});
 const foot=kit.group.getObjectByName('Mortared lighthouse foundation');
 assert(foot.getWorldPosition(new THREE.Vector3()).y>-.13,'the tower stands above the waterline');
 assert(new THREE.Box3().setFromObject(foot).min.y<=-3,'the breakwater reaches the seabed');
 kit.set([{part:'signpost',at:'left'}],{industrial:true,terrainKey:'refinery',groundAt:flat});
 const industrial=collectWalkShapes(THREE,kit.group);
 assert.equal(industrial.filter(s=>s.kind==='post').length,2,'both sign supports block walking');
 assert(industrial.some(s=>s.kind==='box'&&s.bottom>1),'collide with the sign face');
 const kitchen=[{part:'stove',at:'left'},{part:'meal',at:'left'}];kit.set(kitchen,{reach:2,groundAt:flat,terrainKey:'kitchen'});assert.equal(kit.count,1);assert(kit.placement[0].room);let floor;
 kit.group.traverse(o=>{if(o.userData.roomFloor)floor=o;});assert(floor,'a coherent room has a thin shared floor');
 const group=kit.group.children[0];for(const child of group.children.filter(c=>c!==floor)){const bounds=new THREE.Box3().setFromObject(child);const floorBounds=new THREE.Box3().setFromObject(floor);assert(bounds.min.y>=floorBounds.max.y-.0001,'furniture stands on top of the floor');}
 kit.set([{part:'bench',at:'left'},{part:'suitcase',at:'left'}],{groundAt:flat,terrainKey:'outdoors'});assert(!kit.placement[0].room,'outdoor objects have no invented platform');
 const crowded=[{part:'rails',at:'left'},{part:'platform',at:'front-left'},{part:'bench',at:'back-left'}];kit.set(crowded,{groundAt:flat,reach:2,terrainKey:'station'});const a=kit.placement;assert.equal(a.length,3);for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)assert(!S.overlaps(a[i],a[j],.3),'separate groups cannot intersect');
 const saved=JSON.stringify(a);kit.set([],{groundAt:flat});kit.set(crowded,{groundAt:flat,reach:2,terrainKey:'station'});assert.equal(JSON.stringify(kit.placement),saved,'placement is deterministic');
 kit.set([{part:'boat',at:'left'}],{groundAt:flat,terrainKey:'boat-land'});assert(kit.placement[0].D>3,'the boat footprint includes both extended oars');
 kit.set([{part:'boat',at:'left'}],{openWater:true,groundAt:()=>({land:false,height:-1}),terrainKey:'open'});
 const dry=kit.group.getObjectByName('Dry sole'),hull=kit.group.getObjectByName('Painted hull');
 const paddles=[];
 kit.group.traverse(o=>{if(o.name==='Oar blade')paddles.push(o);});
 assert.equal(paddles.length,2);
 assert(paddles.every(p=>p.parent.parent===kit.group.children[0]),'separate oar pivots outside the hull');
 for(let i=0;i<80;i++){
  kit.tick(i/4);kit.group.updateMatrixWorld(true);
  for(const blade of paddles)assert(Math.abs(blade.getWorldPosition(new THREE.Vector3()).y+.06)<1e-6,'oar rides the waterline as the boat rocks');
  assert(new THREE.Box3().setFromObject(dry,true).min.y>-.06,'the sole must stay above the water');
  assert(new THREE.Box3().setFromObject(hull,true).min.y<-.06,'the keel must stay submerged');
 }
 // A coast can be deep enough for the keel while the near oar would scrape sand.
 kit.set([{part:'boat',at:'left'}],{sea:true,groundAt:(x,z)=>({land:z>-8,height:z>-8?.15:-1}),terrainKey:'beach'});
 kit.tick(4);
 for(const name of ['Port oar','Starboard oar']){
  const end=kit.group.getObjectByName(name).getObjectByName('Oar blade');
  assert(end.getWorldPosition(new THREE.Vector3()).z<-8,'the whole oar has clearance from the beach');
 }
 const moored=[{part:'boat',at:'left'},{part:'pier',at:'left'}];for(const ctx of [{isle:4.6},{sea:true}]){kit.set(moored,{...ctx,groundAt:flat,terrainKey:JSON.stringify(ctx)});assert.equal(kit.count,2);const B=kit.group.children.map(g=>new THREE.Box3().setFromObject(g));assert(!B[0].intersectsBox(B[1]),'the boat is moored alongside the jetty, not underneath it');}
 kit.set(kitchen,{built:true,groundAt:flat,terrainKey:'courtyard'});assert(!kit.placement[0].room,'courtyard furniture uses the existing paving');
 // Architecture passes through the same placement, lighting and lifecycle as
 // other props. Bounds must cover the instances, not their unit primitives.
 const findArchitecture=()=>{let found;kit.group.traverse(o=>{if(o.userData.architecture)found=o;});assert(found,'the set contains architectural geometry');return found;};
 const city=[{part:'city',tone:'white',at:'back'}],cityContext={groundAt:flat,terrainKey:'district',architecture:'european',architectureSeed:'first',settlement:'city'};
 kit.set(city,cityContext);const firstCity=findArchitecture(),citySlot=kit.placement[0];assert.equal(firstCity.userData.architecture.profile,'european');assert(citySlot.W>30&&citySlot.D>8&&citySlot.H>14,'placement measures the complete streetscape');
 const firstBounds=new THREE.Box3().setFromObject(firstCity);assert(Math.abs(firstBounds.min.y-citySlot.y)<1e-5,'building foundations contact the placement surface');
 let litWindow;firstCity.traverse(o=>{if(o.name.includes('litglass'))litWindow=o.material;});assert(litWindow);const daylight=litWindow.emissiveIntensity;kit.dress({stars:true,dim:.1});assert(litWindow.emissiveIntensity>daylight+.5,'set night dressing reaches occupied windows');kit.dress({stars:false,dim:1});assert.equal(litWindow.emissiveIntensity,daylight);
 kit.set(city,cityContext);assert.equal(findArchitecture(),firstCity,'unchanged architecture reuses the existing group');
 const owned=new Set();firstCity.traverse(o=>{if(o.isInstancedMesh)owned.add(o);if(o.geometry)owned.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){owned.add(m);for(const v of Object.values(m))if(v?.isTexture)owned.add(v);}});const released=new Map();for(const r of owned)r.addEventListener('dispose',()=>released.set(r,(released.get(r)||0)+1));
 const colors=g=>{const arrays=[];g.traverse(o=>{if(o.instanceColor)arrays.push(...o.instanceColor.array);});return arrays;},firstColors=colors(firstCity);
 kit.set(city,{...cityContext,architectureSeed:'second'});const secondCity=findArchitecture();assert.notEqual(secondCity,firstCity,'a changed story seed rebuilds the streetscape');assert.notDeepEqual(colors(secondCity),firstColors,'the story seed reaches the architectural palette');assert.equal(released.size,owned.size,'replacement releases every owned architectural resource');assert([...released.values()].every(n=>n===1),'shared architecture resources are disposed once');
 kit.set(city,{...cityContext,architectureSeed:'second',settlement:'town'});const town=findArchitecture();assert.equal(town.userData.architecture.profile,'town');assert(town.userData.architecture.buildings.every(b=>b.floors<=3),'settlement changes reach the generator');assert(kit.placement[0].H<14,'a town has a low-rise physical skyline');
 kit.set(city,{...cityContext,architecture:'contemporary'});assert.equal(findArchitecture().userData.architecture.profile,'contemporary','architectural profile changes invalidate the set');assert([...released.values()].every(n=>n===1),'later rebuilds never redispose an old group');
 // Check corners and edges against the shoreline, not just the group's centre.
 const shore=(x,z)=>({height:0,land:z>=-2});const placed=S.placeGroup({W:3,D:2,x:2,z:-4},[],{groundAt:shore,reach:1});assert(placed);assert(S.footprint(placed).every(([x,z])=>shore(x,z).land));
 const narrow=(x,z)=>({height:0,land:Math.hypot(x,z)<3});assert.equal(S.placeGroup({W:9,D:4,x:-4,z:0},[],{isle:3,groundAt:narrow}),null,'an oversized set is omitted rather than standing on water');
 const slope=(x,z)=>({height:x*.3,land:true});assert.equal(S.placeGroup({W:2,D:2,x:5,z:0},[],{groundAt:slope}),null,'furniture is not suspended over a steep slope');
 const raised=S.placeGroup({W:1,D:1,x:5,z:0},[],{groundAt:()=>({height:.27,land:true})});assert(Math.abs(raised.y-.272)<1e-8,'placement follows the sampled terrain');
 const front={x:0,z:5,y:0,W:2,D:1,H:.8,r:5,ry:0};assert(!S.blocksTree(front,{x:0,z:15,y:5}),'a low bench need not disappear when orbiting');assert(S.blocksTree({...front,H:5},{x:0,z:15,y:5}),'a tall object crossing the tree sightline is hidden');
 for(const s of a){const inside=[s.x,s.z];assert(S.insideFootprint(...inside,s));}
 const home=[{part:'house',at:'left'}];
 kit.set(home,{groundAt:flat,architecture:'european'});
 assert.equal(findArchitecture().userData.architecture.profile,'cottage');
 kit.set(home,{groundAt:flat,architecture:'contemporary'});
 assert.equal(findArchitecture().userData.architecture.profile,'modern-house');
 // Exercise the live terrain and tree buffers with real Three geometry.
 const stage=fs.readFileSync(path.join(__dirname,'../dist/scene3d.js'),'utf8');
 const section=(start,end)=>stage.slice(stage.indexOf(start),stage.indexOf(end,stage.indexOf(start)));
 const {createNature}=await import(moduleURL(fs.readFileSync(path.join(__dirname,'../dist/nature.js'),'utf8')));
 const nature=createNature(THREE,true);
 const terrainShadows=section(' const terrainDepth=', ' // Ground, plinth');
 const far=new THREE.Group(),landscape=new Function('THREE','seeded','far','nature',
  'const env={place:"lakeside",pl:{}},compact=true,GROUND_Y=-.8,storyKey="test",hazed=m=>m,farMat=new THREE.MeshLambertMaterial();let terrainHeight;'+
  terrainShadows+section(' const hash2=', ' // The islet in the lake')+
  section(' let groveMat;', ' // A campfire')+'return horizonLine;')(THREE,seeded,far,nature);
 landscape('hills','#554433',{},'autumn',false,true,new THREE.Color('#67835a'));
 assert.equal(far.children.length,2);
 assert(far.children[1].material.alphaTest>0,'distant stands retain canopy holes');
 for(const mesh of far.children){
  const {position,normal,color}=mesh.geometry.attributes;
  assert(position.count>0);
  assert.equal(normal.count,position.count,'every landscape vertex has a normal');
  assert.equal(color.count,position.count);
  for(const v of normal.array)assert(Number.isFinite(v));
 }
 landscape('dunes','#877655',{},'summer',false,false,new THREE.Color('#887766'));
 assert.equal(far.children.length,1,'no forest on dunes');
 // Exercise the complete near-field surface and its real scene objects.
 const vehicles=moduleURL(fs.readFileSync(path.join(__dirname,'../dist/vehicles.js'),'utf8'));
 const {createHabitats}=await import(moduleURL(fs.readFileSync(path.join(__dirname,'../dist/habitats.js'),'utf8').replace(/\.\/vehicles\.js\?v=\d+/,vehicles)));

 const cutaway=new Set();
 const woodsGallery=createHabitats(THREE,new THREE.Group(),{seeded,compact:true,nature,woods:true,
  fadeObstruction:(g,blocked)=>{if(blocked)cutaway.add(g.name);},clearFade:S.clearFade});
 woodsGallery.build('liminal','gallery',false,flat,()=>true,{variant:'backrooms'});
 woodsGallery.root.position.set(19,1,-7);woodsGallery.root.scale.set(.42,.93,.42);
 const corridor=new THREE.Vector3(19,4,-2);
 woodsGallery.tick(corridor,0,1);
 for(let i=1;i<=3;i++)assert(cutaway.has('Gallery '+i),'front gallery must clear the local camera on every level');
 const lining=woodsGallery.root.getObjectByName('Gallery lining');
 assert(!lining.visible,'overview can look into the atrium');
 cutaway.clear();woodsGallery.tick(corridor,0,1,true);
 assert(lining.visible,'the walk view has backing across the panel seams');
 lining.updateWorldMatrix(true,false);
 const entryRay=(x,y)=>new THREE.Raycaster(new THREE.Vector3(19+x,1+y,-7),new THREE.Vector3(0,0,1)).intersectObject(lining);
 assert(!entryRay(0,1.62).length,'ground floor doorway is open');
 for(const [x,y] of [[1.15,1.4],[-1.15,1.4],[0,2.54],[0,5.68]])assert(entryRay(x,y).length,'backing meets the doorframe');
 assert.equal(cutaway.size,0,'walking through a room keeps its walls solid');
 woodsGallery.build('cave','ore',false,flat,()=>true,{variant:'mine'});
 const rails=woodsGallery.root.getObjectByName('Steel rail heads').geometry.attributes.position;
 const gallery=woodsGallery.root.getObjectByName('Ore tunnel arch');
 assert(gallery&&rails.count>1000);
 // At the head of the siding the tracks run north, then turn west and
 // pass through the actual opening. Check the gauge around the bend.
 const half=rails.count/2;
 assert(rails.getZ(0)>5&&rails.getX(half-1)<-14);
 for(let i=0;i<half;i+=12){
  const x=(rails.getX(i)+rails.getX(i+half))/2,z=(rails.getZ(i)+rails.getZ(i+half))/2;
  assert(nature.mineReserve(x,z),'siding reserved along its entire length');
  assert(Math.abs(Math.hypot(rails.getX(i)-rails.getX(i+half),rails.getZ(i)-rails.getZ(i+half))-.98)<.001);
 }
 for(const z of [-.55,0,.55]){
  const start=woodsGallery.root.localToWorld(new THREE.Vector3(-6,1.14,z));
  assert.equal(new THREE.Raycaster(start,new THREE.Vector3(-1,0,0)).intersectObject(gallery).length,0);
 }
 woodsGallery.build('meadow','clear',false);
 const places=createHabitats(THREE,new THREE.Group(),{seeded,compact:true,nature,fadeObstruction:S.fadeObstruction,clearFade:S.clearFade});
 for(const name of ['cave','rooftop','orbit','aurora']){
  places.build(name,'test',true,()=>({height:0}));
  assert(places.root.children.length>1,name);
  places.tick(new THREE.Vector3(3,6,19),.033,10);
  places.root.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(places.root);
  assert(!bounds.isEmpty()&&Number.isFinite(bounds.max.y),name);
  if(name==='rooftop')assert(bounds.min.y < -80);
  if(name==='cave')assert(bounds.max.y>14);
  if(name==='orbit'){
   assert(bounds.min.z < -65);
   assert(places.root.getObjectByName('Floating prism').children[0].material.userData.gem);
  }
 }
 places.build('liminal','detail',true,flat,()=>true,{variant:'highway'});
 const poles=places.root.getObjectByName('West verge power lines'),lamps=places.root.getObjectByName('East verge lamps');
 assert(poles.position.x<-6.3&&lamps.position.x>-6.3,'power lines and lamps occupy opposite verges');
 places.build('reef','detail',false,flat);
 for(const name of ['Staghorn','Sea fan','Plate coral','Tube sponge']){
  const coral=places.root.getObjectByName(name);
  assert(coral.isInstancedMesh&&coral.geometry.attributes.position.count>100,name);
 }
 for(const name of ['Blue tang','Bannerfish','Anemonefish']){
  const fish=places.root.getObjectByName(name);
  assert(fish.material.userData.fish&&fish.material.map.image.width>=512);
  assert(fish.geometry.attributes.position.count>3000,'shaped fish with fins, eyes and gills');
  const skin={...THREE.ShaderLib.standard,uniforms:{}},depth={...THREE.ShaderLib.depth,uniforms:{}};
  fish.material.onBeforeCompile(skin);fish.customDepthMaterial.onBeforeCompile(depth);
  assert.equal(skin.uniforms.uSwim,depth.uniforms.uSwim);
  for(const shader of [skin,depth]){
   assert(shader.vertexShader.includes('float flex=max(')&&shader.vertexShader.includes('transformed.z+=gain*flex*flex'));
  }
  assert(skin.vertexShader.includes('objectNormal.x-='));
 }
 {
  const tangs=places.root.getObjectByName('Blue tang'),bubbles=places.root.getObjectByName('Rising reef bubbles');
  const positions=mesh=>Array.from({length:mesh.count},(_,i)=>{
   const transform=new THREE.Matrix4();
   mesh.getMatrixAt(i,transform);
   return new THREE.Vector3().setFromMatrixPosition(transform).applyMatrix4(mesh.matrixWorld);
  });
  function sample(t,eye){
   places.tick(eye,.04,t,true);places.root.updateMatrixWorld(true);
   return positions(tangs);
  }
  const farEye=new THREE.Vector3(50,25,50),nearEye=new THREE.Vector3(0,1.62,5.6);
  const start=sample(0,farEye);
  const kelp=places.root.getObjectByName('Kelp beds'),roots=positions(kelp),poses=kelp.instanceMatrix.array.slice();
  assert.deepEqual(sample(0,nearEye),start,'walking through the school never displaces it');
  const later=sample(3,nearEye);
  assert.deepEqual(positions(kelp),roots);
  assert.notEqual(kelp.instanceMatrix.array[4],poses[4]);
  assert.notEqual(kelp.instanceMatrix.array[4]/poses[5],kelp.instanceMatrix.array[20]/poses[21]);
  assert(later.every(p=>p.y>.8 && Number.isFinite(p.length())));
  assert(later.some((p,i)=>Math.abs(p.distanceTo(later[0])-start[i].distanceTo(start[0]))>.12),
   'neighbours change their spacing as they swim');
  assert(bubbles.material.userData.bubble&&!bubbles.castShadow);
  const initial=positions(bubbles);
  sample(3.24,nearEye);
  const dy=positions(bubbles).map((p,i)=>p.y-initial[i].y).filter(d=>d>0);
  assert(dy.length>.85*bubbles.count&&Math.max(...dy)-Math.min(...dy)>.02,'individual bubble speeds and upward drift');
 }
 {
  const tiles=places.root.children.filter(o=>o.name==='Outer reef');
  assert(tiles.length>1&&tiles.reduce((n,m)=>n+m.count,0)>100,'instanced outer colonies in separate cells');
  const tile=tiles[0],pose=tile.instanceMatrix.array.slice(),eye=tile.boundingSphere.center.clone();
  const triangles=d=>{
   places.tick(eye.clone().add(new THREE.Vector3(tile.boundingSphere.radius+d,0,0)),.016,4,true);
   return tile.geometry.index.count/3;
  };
  const near=triangles(2),mid=triangles(19),far=triangles(40);
  assert(near>mid&&mid>far&&far<near/3);
  assert.equal(triangles(31),far,'reef stays stable within the distance margin');
  assert.equal(triangles(26),mid);
  assert.equal(triangles(2),near);
  assert.deepEqual(tile.instanceMatrix.array,pose,'each tube remains anchored');
 }
 assert(places.root.getObjectByName('Kelp beds')?.isInstancedMesh);
 places.build('meadow','test',false);
 assert.equal(places.root.children.length,0);
 const locations=require('../dist/model.js').PLACES;
 const sceneField=new Function('THREE','seeded','fadeObstruction','clearFade','locations','nature',
  'const compact=true,GROUND_Y=-.8,storyKey="test",hazed=m=>m,GT={},env={rolling:true},land=new THREE.Group(),far=new THREE.Group(),farMat=new THREE.MeshLambertMaterial(),islet={},water={geometry:new THREE.BufferGeometry()};let terrainHeight;'+
  section(' const PLACE=', '  TURF=').trim().slice(0,-1)+';'+
  terrainShadows+section(' const hash2=', ' // The islet in the lake')+
  section(' function buildTerrain(', ' // A campfire')+
  section(' function setGroundAt(', ' function placeSet(')+
  section('function cascadeMaterial(', '// Each limb waits')+
  section(' const neighbours=', ' const contacts=createMovingBodies')+
  `return place=>{
    const pl=env.pl=PLACE[place]||locations[place].land,c=new THREE.Color(pl.ground);env.place=place;
    islet.geometry=new THREE.BufferGeometry();
    horizonLine(pl.far,pl.farCol,{},'summer',false,false,c);
    buildTerrain(c,pl);populate(pl,'summer',0,()=>true);
    updateSurroundings(new THREE.Vector3(2,4,19),.04,1.5);
    return {sample:setGroundAt,channel,mesh:islet.geometry,screens,cascade,water:water.geometry};
  }`)(THREE,seeded,S.fadeObstruction,S.clearFade,locations,nature);
 for(const place of ['river','waterfall','hill','cliff','forest','meadow','orbit','aurora']){
  const {sample,channel,mesh,screens,cascade,water}=sceneField(place);
  if(place==='river'||place==='waterfall'){
   const {position,color,uv}=water.attributes;
   let shore=0,plunge=0;
   for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i),distance=color.getX(i);
    if(Math.abs(z)>14||Math.abs(x)>14)continue;
    if(sample(x,z).height>=-.06)assert.equal(distance,0,'no incoming wave on dry ground');
    if(distance>0&&distance<.6&&Math.hypot(uv.getX(i),uv.getY(i))>.9)shore++;
    if(color.getY(i)>.5)plunge++;
   }
   assert(shore>50,'a changing bank normal guides surf');
   assert.equal(plunge>0,place==='waterfall','impact foam follows the cascade');
  }
  for(const key of ['position','color','normal'])assert(mesh.attributes[key].array.every(Number.isFinite));
  assert(Math.abs(sample(0,0).height)<.06,place+' soil at the trunk');
  assert.equal(cascade.visible,place==='waterfall');
  if(place==='waterfall')assert(sample(channel(-13),-13).height>5&&sample(channel(-8),-8).height<-.06);
  if(place==='river')for(let z=-90;z<90;z+=2)assert(sample(channel(z),z).height<-.06,'continuous channel at '+z);
  if(place==='cliff')assert(sample(5,1).height < -6,'a valley below the ledge');
  if(place==='forest')assert(screens.length>25,'surrounding woodland');
  if(place==='hill')assert(screens.length>=12&&sample(15,10).height < -1);
 }
 // Test the sampled surface and all actual instanced meshes, including
 // the geometry that disappears when the camera passes through a wall.
 assert.equal(Object.keys(locations).length,54);
 assert(Object.values(locations).filter(p=>p.level).length<=25);
 let uneven=0;
 for(const [name,loc] of Object.entries(locations)){
  if(!loc.land)continue;
  const {mesh,sample}=sceneField(name);
  assert(mesh.attributes.position.array.every(Number.isFinite),name);
  let lo=0,hi=0;
  for(let x=-14;x<=14;x++)for(let z=-14;z<=14;z++){
   const y=sample(x,z).height;lo=Math.min(lo,y);hi=Math.max(hi,y);
  }
  assert.equal(hi-lo>1,!loc.level,name+' elevation relief');
  if(!loc.level)uneven++;
  places.build(name,'garden',false,sample);
  places.tick(new THREE.Vector3(0,2,12),.05,3);
  assert(places.root.children.length,name+' furnishings');
  places.root.traverse(o=>{
   if(o.isInstancedMesh)assert(o.instanceMatrix.array.every(Number.isFinite),name+' instances');
  });
 }
 assert.equal(uneven,26);
 for(const place of ['cave','greenhouse']){
  places.build(place,'inside',false,()=>({height:0,land:true}));
  places.tick(new THREE.Vector3(0,2,11.4),.016,0);
  if(place==='cave'){
   const crystals=places.root.getObjectByName('Cave crystals');
   assert(crystals.geometry.attributes.color.count===crystals.geometry.attributes.position.count);
   assert(places.root.children.some(o=>o.userData.wall&&o.children[0].material.opacity===0),'first view has a clear opening');
   const dust=places.root.getObjectByName('Cave dust').geometry.attributes.position;
   const sep=dust.getX(2)-dust.getX(0);
   places.tick(new THREE.Vector3(0,2,11.4),.05,1);
   assert(Math.abs(dust.getX(2)-dust.getX(0)-sep)>.0001,'dust has independent motion');
  }
  for(let j=0;j<35;j++)places.tick(new THREE.Vector3(0,2,11.4),.05,j);
  const walls=places.root.children.filter(o=>o.userData.wall);
  assert(walls.some(w=>w.children[0].material.opacity===0),place+' wall fully disappears');
  assert(walls.some(w=>w.children.some(child=>child.material.opacity===1)),place+' distant wall remains');
  if(place==='cave'){
   for(let j=0;j<35;j++)places.tick(new THREE.Vector3(0,2,1.5),.05,j);
   assert(walls.every(w=>w.children[0].material.opacity>.99),'vault stays visible from inside the chamber');
  }
 }
 const shared=new THREE.MeshBasicMaterial({alphaTest:.35}),obstacle=new THREE.Mesh(new THREE.BoxGeometry(),shared);
 obstacle.castShadow=true;
 S.fadeObstruction(obstacle,true,.02);assert(obstacle.material.opacity<1&&obstacle.material.opacity>.05);
 for(let i=0;i<60;i++)S.fadeObstruction(obstacle,true,.02);
 assert.equal(obstacle.material.opacity,.05);assert.equal(shared.opacity,1);
 assert(obstacle.castShadow,'a camera fade cannot switch off an existing shadow');
 assert.equal(obstacle.material.alphaTest,.35,'the shadow map retains the cutout');
 const mask={fragmentShader:THREE.ShaderLib.basic.fragmentShader};
 obstacle.material.onBeforeCompile(mask);
 assert(mask.fragmentShader.includes('diffuseColor.a/=max(opacity'));
 const decoration=new THREE.Mesh(obstacle.geometry,shared);
 S.fadeObstruction(decoration,true,.02);
 assert(!decoration.castShadow,'fading a decoration cannot enable shadow casting');
 S.clearFade(decoration);
 for(let i=0;i<60;i++)S.fadeObstruction(obstacle,false,.02);
 assert.equal(obstacle.material,shared);
 assert(obstacle.castShadow);
 // Assemble the actual scene, stubbing just the browser and GPU interfaces.
 // This also checks lighting/material changes between consecutive selections.
 const {rootWood,blade:leafBlade,blossomShape,bole,joinWood}=await import(moduleURL(fs.readFileSync(path.join(__dirname,'../dist/botany.js'),'utf8')));
 const dummy={getBoundingClientRect:()=>({width:1100,height:800}),setAttribute(){},prepend(){},append(){},appendChild(){},replaceChildren(){},addEventListener(){},classList:{add(){},toggle(){}}};
 const startup={open:true,addEventListener(){},close(){this.open=false;}};
 const mockThree={...THREE,DefaultLoadingManager:{},TextureLoader:class{load(){return new THREE.Texture();}},
  PMREMGenerator:class{fromScene(){return {texture:null};}},
  WebGLRenderer:class{
   domElement=dummy;shadowMap={};capabilities={getMaxAnisotropy:()=>1};
   setPixelRatio(){}getPixelRatio(){return 1}
   setRenderTarget(){}render(scene,camera){scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);}
  }};
 const fakeContext=new Proxy({},{get:(_,k)=>k==='createRadialGradient'||k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});
 let fontsLoaded;
 const mockDoc={fonts:{ready:new Promise(resolve=>{fontsLoaded=resolve;})},getElementById:id=>id==='startup'?startup:dummy,createElement:()=>({getContext:()=>fakeContext,appendChild(){},style:{setProperty(){}},classList:{add(){},toggle(){}}}),body:{dataset:{mode:'story'}}};
 const model=require('../dist/model.js');
 const {createDrift,createWake}=await import(moduleURL(fs.readFileSync(path.join(__dirname,'../dist/water-drift.js'),'utf8')));

 const walkButton={},pauseMenu={setAttribute(){},showModal(){this.open=true;},close(){this.open=false;}},walkDoc={...mockDoc,addEventListener(){},
  body:{classList:{add(){},remove(){},toggle(){}}},
  getElementById:id=>id==='walk'?walkButton:id==='pauseMenu'?pauseMenu:dummy};
 walkButton.setAttribute=()=>{};
 const walkInput={};
 const createWalker=new Function('document','window','setTimeout',
  fs.readFileSync(path.join(__dirname,'../dist/walk.js'),'utf8').replaceAll('export function','function')+';return createWalker;'
 )(walkDoc,{addEventListener(name,handler){walkInput[name]=handler;}},()=>0);
 const {createWalkBody}=await import(moduleURL(fs.readFileSync(path.join(__dirname,'../dist/walk-body.js'),'utf8')));
 const {createLandmarks}=await import(moduleURL(fs.readFileSync(path.join(__dirname,'../dist/landmarks.js'),'utf8')));
 const {createWildlife,visitors,createMovingBodies}=await import(moduleURL(fs.readFileSync(path.join(__dirname,'../dist/wildlife.js'),'utf8')));
 // On level ground each supporting paw should stay planted even on bends.
 for(const [place,variant,id] of [['town','detail','cat'],['west','wild','fox']]){
  const wildlife=createWildlife(THREE,new THREE.Group(),seeded,false,0,()=>{},createMovingBodies(()=>0));
  wildlife.build({place,variant,time:'day',weather:'clear',season:'summer'},'stride',flat,()=>true,()=>[]);
  const {mount}=wildlife.actors.find(a=>a.id===id);
  const paws=mount.children.filter(g=>g.name==='paw').map(g=>({g,last:new THREE.Vector3(),lift:0,planted:0}));
  assert.equal(paws.length,4);
  const lastPos=mount.position.clone(),pos=new THREE.Vector3();
  for(let i=1;i<=270;i++){
   wildlife.tick(i/60);
   const moving=mount.position.distanceTo(lastPos)>.003;
   lastPos.copy(mount.position);
   for(const p of paws){
    p.g.getWorldPosition(pos);
    assert(Number.isFinite(pos.length())&&pos.y>=-1e-6,id+' paw above ground');
    p.lift=Math.max(p.lift,pos.y);
    if(moving&&pos.y<1e-6&&pos.distanceTo(p.last)<1e-5)p.planted++;
    p.last.copy(pos);
   }
  }
  assert(paws.every(p=>p.lift>.005&&p.planted>20),id+' lifts and plants each paw while walking');
 }
 const stageArgs={createLandmarks,createMovingBodies,createWildlife,createWalkBody,createDrift,createWake,collectWalkShapes,createWalker,THREE:mockThree,document:mockDoc,devicePixelRatio:1,matchMedia:()=>({matches:true}),
  rootWood,leafBlade,blossomShape,bole,joinWood,OrbitControls:class extends THREE.EventDispatcher{target=new THREE.Vector3();update(){}},RoomEnvironment:class{},setTimeout:()=>0,
  window:{TreeModel:model,LifeTree:{state:()=>({design:model.empty()}),insets:()=>({w:1100,h:800,l:0,r:0,t:60,b:80})}},
  createHabitats,createNature,...S,...globalThis.__sceneTestArchitecture};
 const live=new Function(...Object.keys(stageArgs),section('const app=window.LifeTree',' function resize(){')+
  'return {landmarks,contacts,wildlife,walk,scene,tree,frame,measureFixtures,renderLit,renderer,camera,fixtures,streaks,ground,islet,grass,litter,lawn,plinth,setCalm(v){calm=v},setScene,setHand,post,F,rings,get tips(){return built.naturalTips},get voiceEnds(){return leaves},dressSurfaces,W,water,setGroundAt,habitat,cascade,updateSurroundings,neighbours,get state(){return env},get props(){return stageSet}};}return start();')(...Object.values(stageArgs));
 // Height-aware contacts divide displacement by mass in both directions.
 function collision(mass,wall=false){
  const c=createMovingBodies(()=>-.8),b=c.add('test',.25,.4,0,1.3,mass);
  b.place({x:0,y:0,z:0},0);
  const p={x:.23,z:.41},start=p.z;
  const push=(nx,nz,d)=>{if(!wall){p.x+=nx*d;p.z+=nz*d;}};
  c.resolve(p,1,1.7,.01,push);
  assert.equal(p.z,start,'clear a visitor by jumping over it');
  c.resolve(p,-.8,1.7,.01,push);
  assert(b.dz<0&&(wall||p.z>start),'both bodies yield');
  assert(p.z-b.z>=.49-1e-7,'a static wall cannot trap the walker');
  const shift=-b.dz;
  for(let i=0;i<420;i++)c.step(1/60);
  assert(Math.abs(b.dz)<.0001,'visitor recovers after contact');
  return shift;
 }
 assert(collision(2)>collision(260));collision(46,true);
 const chunk=THREE.ShaderChunk.shadowmap_pars_fragment;
 assert(chunk.includes('shadowIntensity/.75)*coverage'),'WebGL shadow edge feathering');
 assert(THREE.ShaderChunk.lights_fragment_end.includes('indirectDiffuse*=dodonaFill'));
 assert(!chunk.slice(chunk.indexOf('float getPointShadow(')).includes('dodonaNDC'));
 function terrainCaster(mesh){
  assert(mesh.castShadow&&mesh.receiveShadow,'terrain casts and receives directional light');
  assert.equal(mesh.material.shadowSide,THREE.DoubleSide,'an open ridge can shade either side');
  assert(mesh.customDepthMaterial.polygonOffset&&mesh.customDepthMaterial.polygonOffsetFactor>0);
 }
 // Exercise points inside the actual triangles, including both diagonals.
 function checkSurface(mesh,sample){
  terrainCaster(mesh);
  const {attributes:{position},index}=mesh.geometry;
  const p=new THREE.Vector3(),q=new THREE.Vector3();
  for(let j=1;j<index.count/3;j+=Math.max(1,Math.floor(index.count/3/83))){
   p.set(0,0,0);
   for(let k=0;k<3;k++)p.addScaledVector(q.fromBufferAttribute(position,index.getX(3*j+k)),[.2,.31,.49][k]);
   const y=sample(p.x,p.z);
   assert(Math.abs(y-.8-p.y)<.0002,mesh.name+' surface height '+y+' vs '+(p.y+.8));
  }
 }
 terrainCaster(live.ground);
 assert(!live.scene.getObjectByName('Root soil'),'no separate hill covering the ground under the tree');
 // A set can share one buffer across thousands of instances. Check each
 // distinct buffer on first use and still check every instance transform.
 const checkedGeometry=new WeakSet();
 function loadScene(place,variant,settings={}){
  const s=model.sceneOf(model.plant({scene:{place,variant,placeBy:'you',...settings}}));
  live.setScene(s);live.dressSurfaces(live.scene);
  const fauna=live.wildlife;
  if(process.env.AUDIT_WILDLIFE)console.log(place,variant,visitors(s,live.state.frozen).join(','),'=>',fauna.actors.map(a=>a.id).join(','));
  walkButton.onclick();
  assert(live.walk.active,place+' '+variant+' needs a clear walk entry');
  live.walk.move(.04);
  const start=live.scene.getObjectByName('Walker').position;
  assert(Math.hypot(start.x,start.z)<=2.51,place+' '+variant+' must start beside the tree');
  const origin=start.clone();
  for(const key of ['s','a','w','d']){
   const event={key,preventDefault(){}};
   walkInput.keydown(event);
   for(let j=0;j<14;j++)live.walk.move(.04);
   walkInput.keyup(event);
   if(start.distanceTo(origin)>.48)break;
  }
  assert(start.distanceTo(origin)>.48,place+' '+variant+' has a free path out of the spawn');
  live.walk.exit();
  if(variant==='tomb'||variant==='backrooms')assert(live.habitat.root.children.some(g=>g.userData.wall),'enclosed variation');
  if(variant==='flood'||place==='waste')assert(live.state.pl.water);
  assert.equal(live.state.variant,variant);
  live.updateSurroundings(new THREE.Vector3(3,4,17),.016,4);
  live.habitat.tick(new THREE.Vector3(3,4,17),.016,4);
  live.scene.updateMatrixWorld(true);
  live.scene.traverseVisible(o=>{
   if(o.geometry){
    const g=o.geometry,where=place+' '+variant+' '+(o.name||o.parent?.name||g.type);
    if(!checkedGeometry.has(g)){
     for(const [attribute,data] of Object.entries(g.attributes)){
      assert(data.array.every(Number.isFinite),where+' invalid '+attribute);
     }
     if(g.index)assert(!g.index.array.some(i=>i>=g.attributes.position.count),where+' index out of bounds');
     checkedGeometry.add(g);
    }
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
     if(m.map)assert(g.attributes.uv,where+' missing texture coordinates');
     if(o.isMesh&&m.isMeshStandardMaterial)assert(g.attributes.normal,where+' missing normals');
     assert(m.opacity>=0&&m.opacity<=1,where+' invalid opacity');
    }
   }
   if(o.isInstancedMesh)assert(o.instanceMatrix.array.subarray(0,16*o.count).every(Number.isFinite),place+' '+variant);
   assert(o.matrixWorld.elements.every(Number.isFinite),place+' '+variant+' invalid transform for '+o.name);
   if(o.isLight)assert(Number.isFinite(o.intensity)&&o.intensity>=0,place+' '+variant+' invalid light');
   if(o.isSpotLight)assert(o.target.parent&&o.penumbra>0,place+' '+variant+' needs an aimed, soft-edged light');
  });
 }
 for(const [place,ids] of Object.entries(model.VARIANTS)){
  for(const variant of Object.keys(ids)){
   loadScene(place,variant);
   const listed=live.wildlife.actors,ids=listed.map(a=>a.id);
   if(place==='reef')assert(live.contacts.bodies.filter(b=>b.id==='Blue tang').length>=8);
   else{
    assert(listed.length,place+' '+variant+' has a visitor');
    assert.equal(live.contacts.bodies.filter(b=>b.id!=='Floating prism').length,listed.length);
    if(place==='orbit'){
     const crystals=live.contacts.bodies.filter(b=>b.id==='Floating prism');
     assert.equal(crystals.length,100);
     const y=crystals[0].y;
     live.habitat.tick(new THREE.Vector3(),.016,6,true);
     assert.notEqual(crystals[0].y,y);
    }
    if(place==='moon')assert(ids.includes('rover'));
    if(place==='forest')assert(ids.some(n=>['stag','doe'].includes(n)));
    if(place==='desert')assert(ids.includes('camel'));
    const start=listed.map(a=>a.mount.position.clone());
    live.wildlife.tick(3.4);
    assert(listed.some((a,i)=>a.mount.position.distanceTo(start[i])>.025));
    live.wildlife.tick(0);
    listed.forEach((a,i)=>assert(a.mount.position.distanceTo(start[i])<1e-6));
   }
   if(live.islet.visible)checkSurface(live.islet,live.state.nearHeight);
   if(live.state.outerHeight)checkSurface(live.scene.getObjectByName('Outer terrain'),live.state.outerHeight);
   if(variant==='detail')assert(live.landmarks.root.children.length>0,place+' includes its built setting');
   for(const site of live.landmarks.root.children){
    if(!site.isGroup)continue;
    assert(site.userData.walkVolumes?.length,site.name+' needs solid contact');
    for(const v of site.userData.walkVolumes)assert(v.slice(0,6).every(Number.isFinite)&&v.slice(3,6).every(n=>n>0),site.name);
   }
   if(place==='town'&&variant==='detail'){
    const cat=listed.find(a=>a.id==='cat');assert(cat,'the café has a cat');
    assert.equal(cat.mount.children.filter(g=>g.name==='paw').length,4);
    assert(cat.mount.getObjectByName('tail tip'));
   }
   if(variant==='original')continue;
   const find=name=>live.habitat.root.getObjectByName(name);
   if(variant==='suburbs'){
    assert.equal(live.habitat.root.children.filter(g=>g.name==='Central roundabout').length,1);
    assert(find('Street grid').count>500&&find('Distant houses').count>500);
    assert(find('Garden hedges').count>100);
   }
   if(variant==='backrooms'){
    assert(find('Atrium enclosure'),'the outer shell closes off the open sky');
    for(let k=1;k<=3;k++){
     const gallery=find('Gallery '+k).userData;
     assert(gallery.wall&&gallery.enclosure,'gallery walls stay opaque when orbiting');
    }
    assert(!find('Gallery 4')&&find('Damask wallpaper').material.map.isDataTexture);
    assert(find('Failing ballast'));
   }
   if(place==='rooftop'){
    assert(find('Curtain wall')&&find('Rooftop access'));
    assert(find('Avenues below the roof')?.children.some(m=>m.count>500),'street grid below roof level');
    live.habitat.root.traverse(mesh=>{
     if(mesh.name!=='Curtain wall')return;
     const {index,attributes:{normal}}=mesh.geometry;
     assert.equal(index.count,24,'glazing covers four vertical faces');
     assert(index.array.every(i=>normal.getY(i)===0),'window textures cannot cover roof decks');
    });
    assert(find('Parapets and facade frames')?.count>500);
    assert(find('Cooling fans and water tanks')?.count>50);
    for(const id of ['Terrace grass','Terrace shrub','Terrace flower']){
     const leaves=find(id);assert(leaves?.material.alphaTest>0&&leaves.isInstancedMesh&&leaves.castShadow,id);
    }
    const shapes=collectWalkShapes(THREE,live.scene);
    assert(shapes.some(s=>s.kind==='box'&&Math.abs(s.x+5.98)<.01&&Math.abs(s.z+5.09)<.01&&s.top-s.bottom>3),
     'the roof access hut blocks the walker');
    assert(shapes.some(s=>s.kind==='box'&&Math.abs(s.x-6.99)<.01&&s.top-s.bottom>1),
     'rooftop HVAC also has collision');
   }
   if(place==='town')assert(find('Platform café')&&find('Catenary'));
   if(place==='volcano')assert(find('Volcano monitoring station'));
   if(place==='apocalypse')assert(find('Fractured tenement'));
   if(place==='west')assert(find('Saguaro arms')?.geometry.attributes.position.count>800);
   if(place==='city'&&['parking','roadside'].includes(variant)){
    const cars=live.habitat.root.children.filter(g=>g.name==='Parked car');
    assert.equal(cars.length,4);
    assert.equal(new Set(cars.map(car=>car.getObjectByName('paint').geometry)).size,2,
     'the four paint colours share two body shells');
    for(const car of cars){
     assert.equal(car.children.length,5,'vehicle parts batched by finish');
     const rubber=car.getObjectByName('trim').geometry;
     rubber.computeBoundingBox();
     assert(Math.abs(rubber.boundingBox.min.y-.2)<.001,'tyres sit on the pavement');
     assert(car.getObjectByName('glass').geometry.index.count>120);
     const hull=collectWalkShapes(THREE,car);
     assert.equal(hull.length,4);
     assert(hull.every(s=>s.part==='Parked car'&&s.kind==='box'));
     assert(hull[1].top>hull[0].top+.4,'cabin is higher than the bonnet');
    }
   }
   if(place==='city'&&variant==='parking'){
    assert(!live.setGroundAt(4.6,1.2).land,'occupied parking bays exclude props');
    assert(!live.setGroundAt(10.9,0).land,'street excludes props');
   }
   if(model.variationSet(place,variant).length)assert(live.props.count>0,place+' visible variant');
  }
 }
 console.log('PASS all '+Object.values(model.VARIANTS).reduce((n,v)=>n+Object.keys(v).length,0)+' scene layouts and Walk starts');
 loadScene('waterfall','original',{season:'winter',weather:'clear'});
 assert(!live.cascade.visible&&!live.neighbours.getObjectByName('Waterfall spray and mist').visible,'frozen waterfalls stop spraying');
 loadScene('river','original',{season:'winter',weather:'clear'});
 assert(live.state.frozen&&live.W.uIce.value===1&&live.W.uFlow.value===0);
 loadScene('river','original',{season:'spring',weather:'rain'});
 assert(!live.state.frozen&&live.W.uIce.value===0);
 loadScene('waste','lagoon',{season:'winter'});
 assert(!live.state.frozen,'acid does not become walkable ice');
 loadScene('forest','clearing',{season:'winter',weather:'snow',time:'day'});
 assert(live.neighbours.children.length>0,'winter forest still has neighbours');
 assert(collectWalkShapes(THREE,live.scene).some(s=>s.kind==='trunk'&&Math.hypot(s.x,s.z)>45),
  'outer woodland trunks stay solid past the old limit');
 const outerMesh=live.scene.getObjectByName('Outer terrain');
 const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
 for(const r of [1.7,5.1,27,31,36.8,39.1,40.5,41.4,49.7,92.4]){
  const x=r*Math.cos(.3*r),z=r*Math.sin(.3*r);
  ray.ray.origin.set(x,80,z);
  const hit=ray.intersectObjects([live.islet,outerMesh],false)[0];
  assert(hit&&Math.abs(live.setGroundAt(x,z).height-.8-hit.point.y)<.001,
   'feet and props meet the top triangle in the overlap at radius '+r);
 }
 const outer=outerMesh.geometry.attributes.position;
 for(let k=0;k<outer.count;k+=197){
  const x=outer.getX(k),z=outer.getZ(k),r=Math.hypot(x,z);
  if(r<42||r>115)continue;
  assert(Math.abs(live.state.outerHeight(x,z,r)-.8-outer.getY(k))<.002,'walk surface follows distant triangles');
 }
 // Exercise the actual scene batches so new geometry can't bypass the
 // alpha, displacement and shadow paths used by the main renderer.
 for(const id of ['bamboo','orchard','tea','paddies','vineyard','sunflowers']){
  loadScene(id,'original',{weather:'clear',time:'day'});
  const objects=[];
  live.habitat.root.traverse(o=>{if(o.isInstancedMesh)objects.push(o);});
  const cutouts=objects.filter(o=>o.material.userData.foliage);
  assert(cutouts.length&&cutouts.some(o=>o.castShadow&&o.receiveShadow),id+' casts cutout shadows');
  const mat=cutouts[0].material,pixels=mat.map.image.data;
  assert(mat.alphaTest>0&&pixels.includes(0)&&pixels.includes(255),id+' leaf masks');
  if(id==='orchard')assert(cutouts.some(o=>o.geometry.userData.buds?.length>12),'terminal twigs for fruit');
  if(id==='bamboo'){
   assert(objects.some(o=>o.material.userData.finish==='cane'&&o.castShadow));
   assert(objects.some(o=>o.geometry.type==='PlaneGeometry'&&!o.material.depthWrite),'local stem occlusion');
  }
 }
 loadScene('scree','original');
 const stones=new Set();
 live.habitat.root.traverse(o=>{if(o.material?.userData.mineral)stones.add(o.geometry);});
 assert(stones.size>=3&&[...stones].every(g=>g.index.count>=1000&&g.attributes.position.count<g.index.count*.6),
  'keep the tessellation of each stone, sharing vertices on smooth slopes');
 const [one,two]=stones;
 assert.notDeepEqual(one.attributes.position.array,two.attributes.position.array);
 loadScene('waste','lagoon');
 for(const label of ['Treatment hall','Storage tank','Flanged outfall']){
  assert(live.habitat.root.getObjectByName(label)?.children.length,label);
 }
 assert.equal(live.W.uAcid.value,1);
 const catwalk=live.habitat.root.getObjectByName('Refinery catwalk');
 assert(catwalk?.userData.walkVolumes.length>=6,'railings have collision');
 assert(live.habitat.crossingAt(catwalk.position.x,0)>0);
 assert(live.W.uMirror.value>0&&live.water.visible);
 assert(live.setGroundAt(0,0).land,'dry roots');
 const wet=(x,z)=>live.setGroundAt(x,z).height<-.06;
 assert(wet(7,2)&&wet(-6,-5)&&!wet(0,7),'two distinct pools separated by banks');
 for(let z=-16;z<=16;z++)assert(wet(4.65+1.73*Math.sin(.34*z+.25)+.54*Math.cos(.83*z),z),'acid river at '+z);
 const vapour=live.habitat.root.getObjectByName('Acid bubbles and vapour');
 assert(vapour?.isPoints&&vapour.material.uniforms.clock.value===4);
 const origins=vapour.geometry.attributes.position;
 for(let i=0;i<origins.count;i++)assert(wet(origins.getX(i),origins.getZ(i)));
 loadScene('volcano','original');
 assert.equal(live.W.uAcid.value,0);
 assert(!live.water.visible&&!live.habitat.root.getObjectByName('Acid bubbles and vapour'));
 const causeway=live.habitat.root.getObjectByName('Obsidian causeway');
 assert(causeway&&live.habitat.crossingAt(causeway.position.x,causeway.position.z)>nature.vent.level(causeway.position.z));
 assert.equal(live.habitat.crossingAt(catwalk.position.x,0),null,'old catwalk removed');
 const lava=live.habitat.root.getObjectByName('Lava channel');
 assert(lava.geometry.index.count>10000&&lava.material.uniforms.clock.value===4);
 assert(live.habitat.root.getObjectByName('Rising embers').isPoints);
 for(const label of ['Caldera','Lava lake','Eruption column','Columnar basalt','Cooled flows'])
  assert(live.habitat.root.getObjectByName(label),label);
 const column=live.habitat.root.getObjectByName('Eruption column');
 assert(column.isMesh&&column.material.transparent&&!column.material.depthWrite);
 assert.deepEqual(column.userData.walkVolumes,[],'smoke cannot block the walker');
 assert.equal(column.material.uniforms.clock,lava.material.uniforms.clock);
 const atlas=column.material.uniforms.volumeNoise.value.image.data;
 for(let y=0;y<256;y+=7)for(let x=0;x<256;x+=11)
  assert.equal(atlas[(y*256+x)*4+1],atlas[(((y+17)&255)*256+((x+37)&255))*4]);
 const {vent}=nature,stream=lava.geometry.attributes.position;
 assert(live.setGroundAt(vent.summit.x+4.5,vent.summit.z).height>vent.summit.y);
 let lastHeight=Infinity;
 for(let i=6;i<stream.count;i+=13){
  const x=stream.getX(i),y=stream.getY(i),z=stream.getZ(i);
  assert(y>=live.setGroundAt(x,z).height,'molten surface above its bed');
  assert(y<lastHeight+.035,'no uphill reaches');
  assert(!live.setGroundAt(x,z).land,'no props on flowing lava');
  lastHeight=y;
 }
 loadScene('forest','pines',{time:'night',weather:'snow',set:[{part:'flag',at:'left'}]});
 assert.equal(live.state.snowy,1);assert.equal(live.state.fall,'snow');assert(live.state.sc.stars);
 assert(live.neighbours.children.length>0);
 assert(live.neighbours.children.every(g=>g.isInstancedMesh&&g.material.alphaTest>0&&g.material.map.isDataTexture&&g.geometry.index&&g.geometry.attributes.normal));
 assert(live.neighbours.children.some(g=>g.castShadow&&g.geometry.attributes.position.count>600));
 assert(live.props.count);
 const snowMaterial=live.neighbours.children[0].material;
 const shader={...THREE.ShaderLib.standard,uniforms:{}};
 snowMaterial.onBeforeCompile(shader);
 assert.equal(shader.uniforms.uFrost.value,1);
 assert(shader.fragmentShader.includes('float coat'));
 // A second pass over a faded clone must not install the same shader twice.
 const faded=live.neighbours.children.find(t=>t.castShadow);
 const cutout=faded.material.alphaTest;
 S.fadeObstruction(faded,true,.05);
 assert(faded.castShadow&&faded.material.alphaTest===cutout,'tree shadows retain their leaf silhouettes');
 live.dressSurfaces(live.scene);
 const patched={...THREE.ShaderLib.standard,uniforms:{}};
 faded.material.onBeforeCompile(patched);
 assert.equal((patched.fragmentShader.match(/uniform float uGroundLevel/g)||[]).length,1);
 assert(patched.fragmentShader.includes('leafCoverage')&&!faded.material.depthWrite,'fading a dense crown cannot stack alpha across its leaves');
 S.clearFade(faded);
 loadScene('west','wild',{weather:'sandstorm'});assert.equal(live.state.fall,'sand');
 assert.equal(shader.uniforms.uFrost.value,0,'changing scene clears the snow');
 loadScene('cliff','cascade');
 assert(live.cascade.visible);assert(live.cascade.geometry.attributes.position.array.every(Number.isFinite));
 assert(live.neighbours.getObjectByName('Waterfall spray and mist').isPoints);
 loadScene('river','detail',{time:'day'});
 assert(!live.neighbours.getObjectByName('Waterfall spray and mist'));
 assert(live.W.uMirror.value>0&&live.W.uFlow.value>0,'rivers reflect their banks');
 const crossing=live.props.placement.find(p=>p.parts.includes('bridge'));
 assert(crossing&&crossing.D>5,'river bridge spans the channel');
 loadScene('river','original',{time:'night',weather:'clear'});
 assert(live.habitat.root.getObjectByName('Bank fireflies'));
 loadScene('river','original',{time:'day'});
 assert(!live.habitat.root.getObjectByName('Bank fireflies'));
 live.setHand('qinglu');
 assert(live.post.u.uPaint.value&&live.post.u.uMap.value,'Old Tale keeps the brush and pigment pass');
 const brush=live.post.easel.children[0].material.fragmentShader;
 const grade=live.post.stage.children[0].material.fragmentShader;
 assert.doesNotMatch(brush,/vn\(vUv/,'the brush stays registered to its source during camera motion');
 assert.doesNotMatch(grade.slice(grade.indexOf('void main()')),/vn\(uv[*/]/,'no stationary noise drawn across the view');
 live.setHand('anime');assert(live.post.u.uPoster.value&&live.post.u.uEdge.value&&!live.post.u.uPaint.value);
 live.setHand('real');assert(live.post.u.uAO.value&&!live.post.u.uPoster.value);
 const design=model.sample(),layout=model.layout(design);
 const voices=design.nodes.filter(n=>n.type==='leaf');
 const display={kinds:true,playing:2,selected:voices[0].id,score:{notes:new Map(voices.map(n=>[n.id,{depth:2}]))}};
 // Woods creates each tree before it builds terrain. A season with
 // fallen leaves must not require the editor's clearance map.
 const args={...stageArgs,THREE:{...mockThree,DefaultLoadingManager:new THREE.LoadingManager()},
  window:{TreeModel:model,TreeMusic:{score:()=>display.score}}};
 const studio=new Function(...Object.keys(args),section('const app=window.LifeTree',' app.capture=()=>')+
  '}return start();')(...Object.values(args));
 const autumn={...design,tree:'maple',scene:{place:'forest',season:'autumn',placeBy:'you'}};
 assert(studio.growTree(autumn,12000).model.children.length>0,'autumn Woods starts before terrain');
 Object.assign(stageArgs.window.LifeTree,{
  wind:()=>({speed:3,angle:0,gust:.5}),pulses:[],levels:new Map(),
  state:()=>({design,layout,scene:model.sceneOf(design),...display}),
  insets:()=>({w:1100,h:800,l:0,r:0,t:0,b:0}),
  look({node}){
   const gi=model.girth(design,node,design.print,layout);
   return {gi,ord:'branch',tb:model.tubes(node,design.print,gi),deco:[],bark:'#654321'};
  }
 });
 design.scene={place:'forest',time:'night',weather:'snow',style:'real',variant:'camp'};
 live.frame();assert(startup.open,'keep the page covered while textures load');
 mockThree.DefaultLoadingManager.onLoad();
 live.frame();live.frame();assert(startup.open,'wait for the font');
 fontsLoaded();await mockDoc.fonts.ready;
 live.frame();assert(startup.open);
 mockThree.DefaultLoadingManager.onStart();
 live.frame();assert(startup.open,'a second asset batch delays the reveal');
 mockThree.DefaultLoadingManager.onLoad();
 live.frame();live.frame();assert(!startup.open,'reveal the rendered scene');
 // Simulate a label toggle mid-note with a selection and a ring already on screen.
 const voice=live.voiceEnds[0],tips=live.tips,limbs=tips.filter(o=>o.name==='Voice branch');
 assert.equal(limbs.length,voices.length);
 assert(tips.every(o=>!o.visible)&&voice.mesh.visible);
 assert.equal(live.F.uPlay.value,2);
 const api=stageArgs.window.LifeTree;
 api.levels.set(voice.id,.9);
 api.pulses.push({id:voice.id,vel:.9});
 live.frame();
 assert(live.rings.some(r=>r.mesh.visible));
 assert(limbs[0].material.emissiveIntensity>0&&live.F.uPulse.value>0);
 display.kinds=false;
 api.pulses.push({id:voice.id,vel:.8});
 live.frame();
 assert.equal(live.tips,tips,'the tree did not rebuild');
 assert(tips.every(o=>o.visible));
 for(const limb of limbs){
  const g=limb.geometry;
  assert(g.attributes.aS.count===g.attributes.position.count&&g.attributes.position.array.every(Number.isFinite));
  assert.equal(limb.material.emissiveIntensity,0);
 }
 assert(live.voiceEnds.every(v=>!v.mesh.visible&&!v.halo.visible));
 assert(live.rings.every(r=>!r.mesh.visible)&&!api.pulses.length);
 assert.equal(live.F.uPlay.value,-1);assert.equal(live.F.uPulse.value,0);
 assert.equal(api.state().playing,2,'the score continues');
 display.kinds=true;live.frame();
 assert(live.voiceEnds.every(v=>v.mesh.visible&&v.halo.visible)&&tips.every(o=>!o.visible));
 assert(live.rings.every(r=>!r.mesh.visible),'no stale pulses when labels return');
 assert.equal(live.F.uPlay.value,2);
 display.playing=-1;display.kinds=false;
 mockDoc.body.dataset.mode='print';live.frame();
 assert(live.plinth.visible&&live.lawn.visible,'Print keeps the physical base');
 assert(live.voiceEnds.every(v=>v.mesh.visible)&&!live.tips.length,'Make retains the printed parts');
 mockDoc.body.dataset.mode='story';live.frame();
 assert(live.tips.every(m=>m.visible)&&live.voiceEnds.every(v=>!v.mesh.visible));
 let coated=0;
 live.tree.traverse(o=>{
  if(!o.material?.isMeshStandardMaterial)return;
  const shader={...THREE.ShaderLib.standard,uniforms:{}};
  o.material.onBeforeCompile(shader);
  if(shader.uniforms.uFrost?.value===1&&shader.fragmentShader.includes('float coat'))coated++;
 });
 assert(coated>0,'snow reaches the main tree');
 const keyLight=live.scene.children.find(o=>o.isDirectionalLight&&o.castShadow);
 keyLight.shadow.map={texture:new THREE.Texture()};
 // Read the instance transforms in the actual terrain, from the root
 // collar out through the old 1.62 m clearance. Blades should be planted
 // just under the same surface as the walker, even on the island grid.
 for(const place of ['forest','meadow','lake','desert']){
  design.scene={place,placeBy:'you',time:'day',season:'autumn',weather:'clear',style:'real'};
  live.frame();
  assert(!live.plinth.visible&&!live.lawn.visible);
  const grass=live.grass,matrix=new THREE.Matrix4(),p=new THREE.Vector3();
  const patches=grass.userData.patches;
  if(grass.count>=2048){
   assert.equal(patches.order.length,grass.count);
   assert.equal(new Set(patches.order).size,grass.count);
   let cursor=0;
   for(const cell of patches.cells){
    assert.equal(cell.first,cursor);
    for(let j=0;j<cell.count;j++){
     grass.getMatrixAt(patches.order[cursor++],matrix);
     assert(cell.bounds.containsPoint(p.setFromMatrixPosition(matrix)));
    }
   }
   assert.equal(cursor,grass.count,'every blade belongs to one contiguous patch');
  }else assert(!patches);
  const rings=[0,0,0];
  for(let i=0;i<grass.count;i++){
   grass.getMatrixAt(i,matrix);p.setFromMatrixPosition(matrix);
   const r=Math.hypot(p.x,p.z);
   if(r>2.3)continue;
   assert(r>=live.state.rootRadius-1e-5,'grass stays out of the stem');
   const h=live.setGroundAt(p.x,p.z).height;
   assert(Math.abs(p.y+.8-h+.021)<.001,place+' grass follows ground');
   rings[r<.85?0:r<1.62?1:2]++;
  }
  assert(rings.every(n=>n>0),place+' has ground cover up to its roots '+rings);
 }
 design.scene={place:'forest',variant:'original',time:'day',weather:'clear',style:'real'};
 // Contacts read the completed scene and must be resolved before grading.
 // Exercise the actual passes, including odd dimensions and a style change.
 {
  const {rt,nearby,contacts,stage,u}=live.post,renderer=live.renderer;
  const {width,height}=rt,draw=renderer.render,bind=renderer.setRenderTarget;
  const passes=[];let target;
  renderer.setRenderTarget=t=>{target=t;bind.call(renderer,t);};
  renderer.render=(s,c)=>{passes.push([s,target]);draw.call(renderer,s,c);};
  try{
   rt.setSize(1001,737);
   live.frame();
   const depth=passes.findIndex(([,t])=>t===rt),gather=passes.findIndex(([s])=>s===contacts);
   assert(depth>=0&&gather>depth,'contact shading follows the depth pass');
   assert.equal(passes[gather][1],nearby);
   assert.equal(u.tContact.value,nearby.texture);
   assert.deepEqual([nearby.width,nearby.height],[501,369]);
   assert(passes.findIndex(([s])=>s===stage)>gather,'resolve contact shading in the final pass');
   passes.length=0;
   design.scene={...design.scene,style:'anime'};
   live.frame();
   assert(!passes.some(([s])=>s===contacts),'skip contact shading when disabled');
  }finally{
   renderer.setRenderTarget=bind;renderer.render=draw;
   rt.setSize(width,height);
   design.scene={...design.scene,style:'real'};
  }
 }
 live.frame();
 const sunRays=live.post.u.uRays.value;
 assert(sunRays>0&&live.post.u.uLightWidth.value===keyLight.shadow.camera.right-keyLight.shadow.camera.left);
 assert.equal(live.post.volume.texture.format,THREE.RGFormat);
 const treeTarget=keyLight.target.position.clone(),treeRadius=keyLight.shadow.camera.right;
 stageArgs.window.DodonaUI={shadowDistance:()=>40};live.frame();
 assert.equal(keyLight.shadow.camera.right,40);
 assert.equal(live.post.u.uLightingDistance.value,0);
 const testLamp=new THREE.PointLight(0xff0000,10000,9);
 testLamp.position.copy(live.camera.position);testLamp.position.x+=18;
 testLamp.userData.beacon=true;live.scene.add(testLamp);
 const renderScene=live.renderer.render;
 for(const [range,intensity] of [[12,0],[20,5000],[80,10000],[0,10000]]){
  stageArgs.window.DodonaUI.lightingDistance=()=>range;
  const count=live.measureFixtures();
  assert.equal(live.post.u.uLightingDistance.value,range);
  if(intensity)assert(count>0&&Math.abs(live.fixtures[4]-intensity)<.1,'GPU lamp fade');
  live.renderer.render=()=>assert(Math.abs(testLamp.intensity-intensity)<.1,'WebGL lamp fade');
  live.renderLit(live.camera);
  assert.equal(testLamp.intensity,10000,'distance changes preserve animation state');
  assert.equal(testLamp.distance,9);
 }
 live.renderer.render=renderScene;live.scene.remove(testLamp);
 assert.equal(keyLight.shadow.camera.right,40,'lighting range is independent of shadows');
 stageArgs.window.DodonaUI.shadowDistance=()=>0;live.frame();
 assert.equal(keyLight.shadow.camera.right,treeRadius);
 walkButton.onclick();live.frame();
 const walker=live.scene.getObjectByName('Walker'),coat=walker.getObjectByName('Field jacket');
 assert(walker.visible&&coat.castShadow&&!coat.material.colorWrite);
 assert(keyLight.target.position.distanceTo(walker.position)<2,'the light tracks the walker');
 assert.equal(keyLight.shadow.camera.right,12);
 const {camera:sc,mapSize,normalBias,bias}=keyLight.shadow;
 const texel=(sc.right-sc.left)/mapSize.width;
 assert(normalBias>0&&normalBias<texel&&bias<0&&-bias*(sc.far-sc.near)<texel,
  'Walk shadow offsets stay below a texel at the ground');
 live.walk.pause();stageArgs.window.DodonaUI={walkBody:()=>true,shadowDistance:()=>64};live.frame();
 assert.equal(keyLight.shadow.camera.right,64,'paused Walk responds to shadow distance');
 stageArgs.window.DodonaUI.shadowDistance=()=>0;
 assert(coat.material.colorWrite&&!walker.getObjectByName('Head').material.colorWrite,'body toggle works while paused');
 live.walk.exit();
 assert(!walker.visible&&treeTarget.equals(keyLight.target.position)&&keyLight.shadow.camera.right===treeRadius,
  'leaving Walk restores the tree shadow and removes the player');
 design.scene={...design.scene,time:'night'};live.frame();
 assert(live.post.u.uRays.value<sunRays,'moonlight is subtler than direct sun');
 design.scene={place:'cave',variant:'crystal',time:'day',style:'anime'};
 live.frame();assert.equal(live.post.u.uRays.value,0);assert.equal(live.post.u.uShaft.value,1);assert(live.post.u.uPoster.value);
 design.scene={place:'reef',variant:'original',time:'day',weather:'clear',style:'real'};
 live.setCalm(false);live.frame();
 const reef=live.post.u.uReef.value;
 assert(reef.x>0&&reef.z===0&&live.post.u.uRays.value>0&&!live.streaks.visible);
 assert.equal(keyLight.shadow.intensity,.75,'default shadow setting');
 walkButton.onclick();live.frame();
 assert(live.walk.active&&reef.z===1,'refraction in reef Walk');
 for(const strength of [0,.45,1]){
  stageArgs.window.DodonaUI.shadowStrength=()=>strength;
  live.frame();
  assert.equal(keyLight.shadow.intensity,strength);
  assert.equal(live.W.uSunShadow.value,Math.min(1,strength/.75));
 }
 live.setCalm(true);live.frame();
 assert(reef.z===0&&reef.y<0,'reduced motion freezes ripples and disables distortion');
 live.walk.exit();
 design.scene={place:'city',architecture:'contemporary'};
 live.frame();assert.equal(reef.x,0,'reef lighting clears on land');assert.equal(live.state.architecture,'contemporary');assert.equal(live.post.u.uShaft.value,0);
 design.scene.architecture='european';
 live.frame();assert.equal(live.state.architecture,'european');
 console.log('PASS scene variations, atmosphere, live scene rebuilds and snow material bindings');
 // Each renderer uses aMotion for the rain trail. Check that it agrees
 // with the actual per-frame displacement, including mid-flight reversals.
 const airField=new Function('THREE',section('function airField(', 'function start(){')+'return airField;')(THREE);
 for(const [kind,gravity] of Object.entries({rain:10,snow:.9,sand:1.55,leaves:.6,petals:.42,streak:0})){
  const geo=new THREE.InstancedBufferGeometry(),step=airField(geo,1,()=>.5);
  const {aCenter:p,aMotion:v}=geo.attributes;
  const move=(x,y,dt)=>step(kind,dt,2,x,y,0,10,gravity,2);
  move(0,0,0);
  if(kind==='rain')assert.deepEqual([...v.array],[0,-10,0,1],'rain is vertical in still air');
  for(const wind of [3,-3]){
   const before=Array.from(p.array);
   move(wind,0,0);
   assert.deepEqual([...p.array],before,kind+' stays in place when the wind changes');
   move(wind,0,1/30);
   assert(v.getX(0)*wind>0,kind+' moves downwind');
   for(let j=0;j<3;j++)assert(Math.abs(p.array[j]-before[j]-v.array[j]/30)<1e-6,kind+' moves along its velocity');
   assert(v.getW(0)>0,kind+' remains visible');
  }
  move(0,-2,0);const down=v.getY(0);move(0,2,0);
  assert(v.getY(0)>down,kind+' responds to the vertical component of the wind');
  if(kind==='rain'){move(0,20,0);assert(v.getY(0)<0,'rain still falls under a strong updraft');}
 }
 for(const kind of ['leaves','petals']){
  const geo=new THREE.InstancedBufferGeometry(),step=airField(geo,1,()=>0);
  let bud=null;
  const release=()=>bud,move=dt=>step(kind,dt,0,0,0,-1,12,.6,3,release);
  move(.01);
  assert.equal(geo.attributes.aMotion.getW(0),0,'no visible particles before the crown grows');
  bud={x:3,y:4,z:-2};
  for(let i=0;i<5;i++)move(.04);
  assert(Math.abs(geo.attributes.aCenter.getX(0)-bud.x)<.05);
  assert(Math.abs(geo.attributes.aCenter.getY(0)-bud.y)<.05);
  assert(Math.abs(geo.attributes.aCenter.getZ(0)-bud.z)<.05);
  assert(geo.attributes.aMotion.getW(0)>0,kind+' detach from the live bud');
 }
 {
  const drift=createDrift(THREE,{depth:x=>Math.abs(x)<1?.2:0,channel:z=>.07*z,bank:()=>1,random:()=>.5});
  const [blades,sticks]=drift.group.children,geo=new THREE.InstancedBufferGeometry(),step=airField(geo,1,()=>0);
  const release=()=>({x:0,y:.35,z:0});
  let hit;
  const surface={wet:drift.wet,level:-.06,land(x,z){hit={x,z};drift.drop(x,z,new THREE.Color('#ab8140'),.08);}};
  drift.advance(.1,.1,-.06,'river',true,0,true);
  assert.equal(sticks.count,1);
  for(let i=0;i<80&&!hit;i++)step('leaves',.04,i*.04,0,0,0,4,.65,3,release,surface);
  assert(hit&&drift.wet(hit.x,hit.z),'a falling leaf lands on the water');
  assert.equal(geo.attributes.aMotion.getW(0),0,'remove the airborne leaf');
  for(let i=0;i<25;i++)drift.advance(.04,i*.04,-.06,'river',true,0,true);
  assert.equal(blades.count,1);
  const pose=new THREE.Matrix4();
  blades.getMatrixAt(0,pose);
  assert(pose.elements[14]>hit.z+.4,'a floating leaf follows the current');
  assert(Math.abs(drift.group.position.y+pose.elements[13]+.06)<.02);
  drift.advance(.05,2,0,'meadow',false,0,false);
  assert(!drift.group.visible&&!blades.count&&!sticks.count,'no floating debris after changing scene');
 }
 console.log('PASS wind, precipitation, falling leaves and water drift');
 const scheduleGrowth=new Function(section('function scheduleGrowth(', 'function airField(')+'return scheduleGrowth;')();
 const trunk={id:'a',s0:0,s1:2,rate:.65,beat:0,grow:{}};
 const limb={id:'b',parent:'a',s0:1,s1:6,rate:1.28,beat:1,grow:{}};
 const bud={id:'b',phase:5,s:6},end={id:'b'};
 const growth=scheduleGrowth([limb,trunk],[end],[[bud]]);
 assert.equal(limb.begin,trunk.timeAt(1),'child waits for its socket even when listed first');
 assert.equal(end.clock,limb);
 assert(growth.budTime(bud)>limb.timeAt(6),'foliage opens after the twig arrives');
 assert(growth.finish>=growth.budTime(bud)+.28,'the last bud finishes unfolding');
 assert(scheduleGrowth([],[],[]).budTime(bud)<0,'existing leaves remain visible');
 const M=require('../dist/model.js'),traits=role=>M.crownTraits({type:'growth',role,tension:.8,strand:1});
 assert(traits('pressure').reach<traits('turn').reach);
 assert(traits('pressure').rate<traits('turn').rate);
 assert(traits('resolution').lift>0);
 assert.equal(traits('pressure').tint,traits('turn').tint,'a returning strand retains its colour');
 assert(M.crownTraits({type:'friendship'}).paired);
 // Check the ends of real root meshes against the same sampled soil height
 // they receive in the browser. Test lifted ground and a submerged inlet.

 const base=new Function('THREE','seeded','rootWood',
  'const MM=.01,BASE_Y=-.22,roots=new THREE.Group(),rootMat=new THREE.MeshBasicMaterial(),baseDisc=new THREE.Object3D(),stem=new THREE.Object3D(),storyKey="base",GT={},env={place:"mountain",season:"winter"};let soil=0;const setGroundAt=()=>({height:soil});'+
  section('function taperTube(', '// In the assembly guide a bent part')+
  'return (form,floor,depth)=>{soil=depth;rebuildBase(16,false,form,floor,true);return roots.children;}')(THREE,seeded,rootWood);
 for(const [form,floor,depth] of [[{},-.8,0],[{},-.3,0],[{cliff:true},-.76,0],[{stilt:true},-.7,-.34]]){
  const meshes=base(form,floor,depth);
  assert(new THREE.Box3().setFromObject(meshes[0]).max.y>0,'trunk collar overlaps the first limb');
  const wood=meshes[0].geometry;
  for(const attr of Object.values(wood.attributes))assert(attr.array.every(Number.isFinite));
  // Each disconnected strip in the batch is a collar, root or fork.
  let last=-1,ends=0;
  for(let i=0;i<wood.index.count;i+=3){
   const triangle=wood.index.array.subarray(i,i+3);
   if(Math.min(...triangle)>last&&last>=0){
    if(ends>0)assert(wood.attributes.position.getY(last)<floor+depth,'each root tip enters the soil');
    ends++;
   }
   last=Math.max(last,...triangle);
  }
  assert(ends>=8&&wood.attributes.position.getY(last)<floor+depth);
 }
 for(const [name,outline] of Object.entries(M.LEAVES)){
  const g=leafBlade(THREE,name,outline);
  if(name==='star')assert(g.attributes.position.count>outline.length*2,'maple leaf serrations');
  g.computeBoundingBox();
  assert(g.boundingBox.max.z-g.boundingBox.min.z>.08,name+' has a folded blade');
  for(const attr of Object.values(g.attributes))assert(attr.array.every(Number.isFinite),name);
  assert(g.index.array.every(k=>k<g.attributes.position.count));
  assert(Math.max(...g.attributes.color.array)-Math.min(...g.attributes.color.array)>.2);
 }
 const testTube=new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(),new THREE.Vector3(0,2,0)),32,.2,40);
 bole(THREE,testTube,32,40,()=>.2,.7,1,true);
 const ring=Array.from({length:41},(_,j)=>new THREE.Vector3().fromBufferAttribute(testTube.attributes.position,41*16+j));
 assert(ring[0].distanceTo(ring.at(-1))<1e-6);
 const radii=ring.map(v=>Math.hypot(v.x,v.z));
 assert(Math.max(...radii)-Math.min(...radii)>.04,'bark changes the silhouette');
 const fork=new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(0,2,0),new THREE.Vector3(.7,2.45,.4)),18,.2,40);
 joinWood(THREE,testTube,fork,40,18,.2,1);
 for(const key of ['position','normal']){
  const parent=testTube.attributes[key],child=fork.attributes[key];
  for(let j=0;j<=40;j++){
   const v=new THREE.Vector3().fromBufferAttribute(child,j);
   assert(Array.from({length:40},(_,k)=>new THREE.Vector3().fromBufferAttribute(parent,32*41+k)).some(q=>q.distanceTo(v)<1e-5),'branch joins the trunk without a seam');
  }
 }
 const transform=M.growthForm;
 assert.equal(Object.keys(M.TREES).length,28);
 assert.equal(new Set(Object.values(M.DISTRICTS).flat()).size,54);
 for(const species of Object.keys(M.TREES)){
  const d=M.validate(M.plant({tree:species,stage:'adult',form:'bonsai'}));
  assert.equal(d.form,'bonsai');
  const small=transform(d,'zen',6,'adult'),tall=transform({...d,form:'natural'},'zen',6,'adult');
  assert(small.point(0,6)[1]<tall.point(0,6)[1],species);
  assert.deepEqual(small.point(0,0),[0,0,0]);
 }

 const D=require('../dist/diary.js');
 assert(!M.TREES.sapling);
 for(const [source,tree] of [['a tidal marsh','mangrove'],['a tropical rainforest','jungle'],['the alpine summit','spruce'],['a long drought','acacia'],['our ancestors','cedar']])
  assert.equal(D.chooseTree(source).tree,tree);
 for(const tree of Object.keys(M.TREES)){
  const size={};
  for(const stage of Object.keys(M.STAGES)){
   const planted=M.plant({tree,stage});planted.nodes.push(M.newNode('growth'));
   const d=M.validate(JSON.parse(JSON.stringify(planted)));
   assert.equal(M.growthStage(d),stage);assert.equal(d.tree,tree);
   const form=transform(d,'meadow',6,stage);
   assert.deepEqual(form.point(0,0),[0,0,0]);size[stage]=form.point(0,6)[1];
   assert.equal(form.stilt,tree==='mangrove');
  }
  assert(size.sapling<size.dying&&size.dying<size.adult);
 }
 assert(transform({tree:'oak',nodes:[{type:'conflict'}]},'mountain',5,'adult').cliff);
 assert.equal(M.growthStage({nodes:[{type:'hope'}]}),'sapling');
 assert.equal(M.growthStage({nodes:[{type:'sadness',note:'In my final days'}]}),'dying');
 assert.equal(M.growthStage({nodes:[{type:'sadness'},{type:'failure'},{type:'hope'}]}),'adult');
 delete globalThis.__sceneTestArchitecture;delete globalThis.__sceneTestTHREE;delete globalThis.document;
 console.log('PASS scene: measured geometry, furniture support, architecture profiles, night lighting, disposal, terrain contact, shoreline, separation and sightlines');
})().catch(e=>{console.error(e);process.exitCode=1;});
