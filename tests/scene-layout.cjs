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
 const kitchen=[{part:'stove',at:'left'},{part:'meal',at:'left'}];kit.set(kitchen,{reach:2,groundAt:flat,terrainKey:'kitchen'});assert.equal(kit.count,1);assert(kit.placement[0].room);let floor;
 kit.group.traverse(o=>{if(o.userData.roomFloor)floor=o;});assert(floor,'a coherent room has a thin shared floor');
 const group=kit.group.children[0];for(const child of group.children.filter(c=>c!==floor)){const bounds=new THREE.Box3().setFromObject(child);const floorBounds=new THREE.Box3().setFromObject(floor);assert(bounds.min.y>=floorBounds.max.y-.0001,'furniture stands on top of the floor');}
 kit.set([{part:'bench',at:'left'},{part:'suitcase',at:'left'}],{groundAt:flat,terrainKey:'outdoors'});assert(!kit.placement[0].room,'outdoor objects have no invented platform');
 const crowded=[{part:'rails',at:'left'},{part:'platform',at:'front-left'},{part:'bench',at:'back-left'}];kit.set(crowded,{groundAt:flat,reach:2,terrainKey:'station'});const a=kit.placement;assert.equal(a.length,3);for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)assert(!S.overlaps(a[i],a[j],.3),'separate groups cannot intersect');
 const saved=JSON.stringify(a);kit.set([],{groundAt:flat});kit.set(crowded,{groundAt:flat,reach:2,terrainKey:'station'});assert.equal(JSON.stringify(kit.placement),saved,'placement is deterministic');
 kit.set([{part:'boat',at:'left'}],{groundAt:flat,terrainKey:'boat-land'});assert(kit.placement[0].D>3,'the boat footprint includes both extended oars');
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
 delete globalThis.__sceneTestArchitecture;delete globalThis.__sceneTestTHREE;delete globalThis.document;
 console.log('PASS scene: measured geometry, furniture support, architecture profiles, night lighting, disposal, terrain contact, shoreline, separation and sightlines');
})().catch(e=>{console.error(e);process.exitCode=1;});
