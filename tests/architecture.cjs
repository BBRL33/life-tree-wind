'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');

(async()=>{
 // Use the shipped renderer's real geometry, transforms, bounding boxes and
 // raycaster. Only pixel drawing on canvas is omitted in this headless check.
 const moduleURL=src=>'data:text/javascript;base64,'+Buffer.from(src).toString('base64');
 const THREE=globalThis.__architectureTestTHREE=await import(moduleURL(fs.readFileSync(path.join(__dirname,'../dist/vendor/three/three.module.min.js'),'utf8')));
 const drawing=new Proxy({},{get:(_,key)=>key==='measureText'?()=>({width:10}):()=>{},set:()=>true});
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>drawing})};
 const source=fs.readFileSync(path.join(__dirname,'../dist/architecture.js'),'utf8').replace("import * as THREE from 'three';",'const THREE=globalThis.__architectureTestTHREE;');
 const {createArchitecture}=await import(moduleURL(source)),factory=createArchitecture({hazed:m=>m});
 const matrix=new THREE.Matrix4(),point=new THREE.Vector3(),normal=new THREE.Vector3(),scale=new THREE.Vector3(),rotation=new THREE.Quaternion();
 const meshes=g=>{const out=[];g.traverse(o=>{if(o.isMesh)out.push(o);});return out;};
 function inspect(result,budget){
  result.g.updateMatrixWorld(true);const solid=meshes(result.g),bounds=new THREE.Box3().setFromObject(result.g),size=bounds.getSize(new THREE.Vector3());
  assert(!bounds.isEmpty());assert(bounds.min.y>=-1e-5,'architecture has a ground-level foundation');assert(Math.abs(size.x-result.w)<1e-5&&Math.abs(size.z-result.d)<1e-5,'reported footprint covers every solid');
  let triangles=0,instances=0,slopedRoof=0;const facadeDirections=new Set(),materials=new Set();
  for(const mesh of solid){
   for(const attribute of Object.values(mesh.geometry.attributes))for(const value of attribute.array)assert(Number.isFinite(value),'geometry attributes are finite');
   const vertexCount=mesh.geometry.attributes.position.count,index=mesh.geometry.index;if(index)for(const value of index.array)assert(value>=0&&value<vertexCount,'all triangle indices reference vertices');
   assert(mesh.castShadow&&mesh.receiveShadow,'construction participates in the same lighting as its surroundings');
   materials.add(mesh.material);const n=mesh.isInstancedMesh?mesh.count:1;triangles+=(index?index.count:vertexCount)/3*n;
   if(mesh.isInstancedMesh){instances+=n;assert(mesh.instanceColor,'repeated construction supports material variation');for(const value of mesh.instanceMatrix.array)assert(Number.isFinite(value),'instance transforms are finite');for(let i=0;i<n;i++){mesh.getMatrixAt(i,matrix);matrix.decompose(point,rotation,scale);assert(scale.x>0&&scale.y>0&&scale.z>0,'no collapsed construction pieces');
     if(/Architecture (?:lit)?glass box/.test(mesh.name)&&scale.z<.1){normal.set(0,0,1).applyQuaternion(rotation);if(Math.abs(normal.x)>.9)facadeDirections.add(normal.x>0?'east':'west');if(Math.abs(normal.z)>.9)facadeDirections.add(normal.z>0?'front':'back');assert(scale.z<.1,'glazing is a recessed thin pane');}
     if(/Architecture roof box/.test(mesh.name)){normal.set(0,1,0).applyQuaternion(rotation);if(Math.abs(normal.z)>.1)slopedRoof++;}
   }}
  }
  assert.equal(facadeDirections.size,4,'buildings have modeled glazing on all four sides');assert(slopedRoof>10,'pitched roofs have real inclined surfaces');
  assert(solid.length<=budget.draws,`${solid.length} draw calls exceeds the architectural detail budget`);assert(triangles<=budget.triangles,`${triangles} triangles exceeds the architectural detail budget`);assert(instances>100,'small architectural elements are batched, not separate draw calls');assert(materials.size<=32,'materials are shared across the streetscape');
  assert.equal(result.g.userData.architecture.drawCalls,solid.length);assert.equal(result.g.userData.architecture.triangles,triangles);
  return {solid,bounds,triangles,draws:solid.length,instances};
 }
 function digest(g){const hash=crypto.createHash('sha256');for(const mesh of meshes(g)){hash.update(mesh.name);for(const a of [mesh.geometry.attributes.position?.array,mesh.geometry.index?.array,mesh.instanceMatrix?.array,mesh.instanceColor?.array])if(a)hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));}return hash.digest('hex');}
 const contemporary=factory.city('plain',{architecture:'contemporary'}),european=factory.city('plain',{architecture:'european'}),house=factory.house('plain'),town=factory.city('plain',{architecture:'european',settlement:'town'});
 const contemporaryFacts=inspect(contemporary,{draws:45,triangles:160000}),europeanFacts=inspect(european,{draws:45,triangles:160000}),houseFacts=inspect(house,{draws:25,triangles:20000});
 const townFacts=inspect(town,{draws:45,triangles:160000});assert(town.g.userData.architecture.buildings.every(b=>b.floors<=3&&b.type!=='office'),'town streets use low-rise construction');assert(townFacts.bounds.max.y<14,'town roofline stays below fourteen metres');assert(townFacts.solid.some(m=>m.name.includes('paving')),'town buildings stand beside shared paved street frontage');assert.notEqual(digest(town.g),digest(european.g),'town settlement changes geometry, not only a label');
 assert(contemporary.w>=30&&contemporary.w<=38&&european.w>=30&&european.w<=38,'the richer city still fits its stage footprint');
 assert.equal(digest(contemporary.g),digest(factory.city('plain',{architecture:'contemporary'}).g),'same profile reproduces the same construction');assert.notEqual(digest(contemporary.g),digest(european.g),'architectural profiles change actual geometry');assert.notEqual(digest(contemporary.g),digest(factory.city('red',{architecture:'contemporary'}).g),'a chosen tone changes material colors');
 // Sample actual roof surfaces from above: a skyline must vary by building,
 // and each roof must have a silhouette instead of a single flat box lid.
 const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
 for(const result of [contemporary,european]){const roofHeights=[];for(const b of result.g.userData.architecture.buildings){const samples=[];for(const [dx,dz]of [[0,0],[-.46,-.46],[.46,.46],[-.46,.46],[.46,-.46]]){ray.set(new THREE.Vector3(b.x+dx*b.width,40,b.z+dz*b.depth),down);const hit=ray.intersectObjects(meshes(result.g),false)[0];assert(hit,'every building has a complete roof');samples.push(hit.point.y);}assert(Math.max(...samples)-Math.min(...samples)>.4,b.id+' roof has genuine relief');roofHeights.push(Math.max(...samples));}assert(Math.max(...roofHeights)-Math.min(...roofHeights)>4,'the street has a varied roofline');}
 // A ray aimed inside each cottage glazing bay may meet a curtain or a
 // mullion, but must not meet a solid wall covering a fictitious opening.
 let panes=0,visible=0;for(const mesh of houseFacts.solid.filter(m=>/Architecture (?:lit)?glass box/.test(m.name)))for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);matrix.decompose(point,rotation,scale);const target=new THREE.Vector3(scale.x*.12,-scale.y*.15,0).applyQuaternion(rotation).add(point),outward=new THREE.Vector3(0,0,1).applyQuaternion(rotation);ray.set(target.clone().addScaledVector(outward,.85),outward.clone().negate());const hit=ray.intersectObjects(houseFacts.solid,false)[0];panes++;assert(hit,'a modeled pane is reachable');assert(!/Architecture wall /.test(hit.object.name),'glass cannot be buried behind a solid facade or dormer');if(/Architecture (?:lit)?glass /.test(hit.object.name))visible++;}
 assert(panes>=9&&visible>=panes*.7,'recessed cottage openings expose their glazing');
 // Dormers above the highest rear-wall windows must also open through the
 // roof. This catches a hollow dormer accidentally buried in a mansard slope.
 let roofPanes=0;for(const result of [contemporary,european,town]){const solid=meshes(result.g),panes=[];for(const mesh of solid.filter(m=>/Architecture (?:lit)?glass box/.test(m.name)))for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);matrix.decompose(point,rotation,scale);if(scale.z>=.1)continue;panes.push({point:point.clone(),rotation:rotation.clone(),scale:scale.clone(),normal:new THREE.Vector3(0,0,1).applyQuaternion(rotation)});}
  for(const b of result.g.userData.architecture.buildings){const within=p=>Math.abs(p.point.x-b.x)<b.width/2,back=panes.filter(p=>within(p)&&p.normal.z<-.9&&Math.abs(p.point.z-(b.z-b.depth/2))<.4),top=Math.max(...back.map(p=>p.point.y));for(const p of panes.filter(p=>within(p)&&p.normal.z>.9&&p.point.y>top+.5)){const target=new THREE.Vector3(p.scale.x*.12,-p.scale.y*.15,0).applyQuaternion(p.rotation).add(p.point);ray.set(target.clone().addScaledVector(p.normal,1),p.normal.clone().negate());const hit=ray.intersectObjects(solid,false)[0];assert(hit,'dormer has visible geometry');assert(!/Architecture wall |Architecture roof /.test(hit.object.name),'a dormer window cannot be sealed by its body or roof slope');roofPanes++;}}
 }assert(roofPanes>=6,'roof glazing was checked across several buildings');
 // Night only raises occupied glazing; masonry does not glow as a wall-sized
 // window texture, and returning to daylight restores the original intensity.
 for(const result of [contemporary,european,house]){const all=meshes(result.g),lit=all.filter(m=>m.name.includes('litglass'));assert(lit.length);const start=lit[0].material.emissiveIntensity;result.dress(1);assert(lit[0].material.emissiveIntensity>start+.5);assert(all.filter(m=>m.name.includes('Architecture wall')).every(m=>m.material.emissiveIntensity===1&&m.material.emissive.getHex()===0),'solid walls stay unlit');result.dress(0);assert.equal(lit[0].material.emissiveIntensity,start);}
 // Repeated changes of setting release the per-instance GPU attributes as
 // well as shared geometries, materials and textures, exactly once.
 const resources=new Set();house.g.traverse(o=>{if(o.isInstancedMesh)resources.add(o);if(o.geometry)resources.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){resources.add(m);for(const v of Object.values(m))if(v?.isTexture)resources.add(v);}});const disposed=new Map();for(const r of resources)r.addEventListener('dispose',()=>disposed.set(r,(disposed.get(r)||0)+1));house.dispose();house.dispose();assert.equal(disposed.size,resources.size,'all owned render resources are released');assert([...disposed.values()].every(n=>n===1),'cleanup is idempotent');
 delete globalThis.__architectureTestTHREE;delete globalThis.document;
 console.log(`PASS architecture: open glazing, four-sided facades, varied roofs, deterministic profiles, grounding and night lighting; city ${contemporaryFacts.draws}/${europeanFacts.draws} draws, ${contemporaryFacts.triangles}/${europeanFacts.triangles} triangles; house ${houseFacts.draws} draws`);
})().catch(e=>{console.error(e);process.exitCode=1;});
