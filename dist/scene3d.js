/* 3D stage: the printed tree on a stone plinth, in the place, the season and under the sky that suit its story, moving in the app's wind.
   Reads state through window.LifeTree (app.js). Scene units: 1 = 100 mm; geometry is baked in world space. */
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {makeSet} from './setkit.js?v=59';
import {createArchitecture} from './architecture.js?v=59';

const app=window.LifeTree,M=window.TreeModel,host=document.getElementById('stage3d'),$=id=>document.getElementById(id);
const MM=.01,BASE_Y=-.22,GROUND_Y=-.8,LEAF=1.5;
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches,compact=matchMedia('(max-width: 820px)').matches;
const C={sky:'#d9e2dc',horizon:'#ebe7da',sun:'#fbf0da',ground:'#8a9872',stone:'#e4dfd2',inset:'#d6d0c0',cream:'#ede7d7',ink:'#284c42',glow:'#f2c27a',leaf:'#7fa665',rib:'#3f6a45',streak:'#6f8a78',seed:'#e2d3ad',bark:'#6f5a48',root:'#665241',petal:'#eaa3ad',fruit:'#c4553a',bud:'#9cc47c'};

let renderer=null;
try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}
catch{app.sceneError='The 3D view needs WebGL, which is turned off or unavailable in this browser.';}
// Every texture loader uses the default manager, so this says when the first set of pictures has all arrived (the stage's mist waits for it).
let texturesIn=false;THREE.DefaultLoadingManager.onLoad=()=>{texturesIn=true;};

// Wind displacement shared by the tree's shaders and the CPU-placed leaves. s = path distance from the root,
// p = rest position. Depending only on (s, p) keeps every joint continuous while branches move independently.
const U={uTime:{value:0},uSpan:{value:6},uTurb:{value:0},uBend:{value:new THREE.Vector3()}};
const BEND_GLSL=`uniform float uTime,uSpan,uTurb;uniform vec3 uBend;attribute float aS;
vec3 bendOffset(float s,vec3 p){float k=clamp(s/uSpan,0.,1.6),a=k*k;
 float f1=sin(uTime*1.7+p.x*.9+p.y*.35),f2=sin(uTime*2.9+p.y*1.1-p.x*.4),f3=sin(uTime*1.1+p.x*.5+p.y*.8);
 return a*(uBend*(.8+.2*f3)+uTurb*vec3(.1*f1+.05*f2,.025*f2,.11*f3));}`;
function bendOffset(s,p,out){const k=Math.min(Math.max(s/U.uSpan.value,0),1.6),a=k*k,t=U.uTime.value,u=U.uTurb.value,b=U.uBend.value,
 f1=Math.sin(t*1.7+p.x*.9+p.y*.35),f2=Math.sin(t*2.9+p.y*1.1-p.x*.4),f3=Math.sin(t*1.1+p.x*.5+p.y*.8),g=.8+.2*f3;
 return out.set(a*(b.x*g+u*(.1*f1+.05*f2)),a*(b.y*g+u*.025*f2),a*(b.z*g+u*.11*f3));}
// grow: this block's reveal distance. Fragments further from the root than grow are not drawn yet, so the tree grows up.
function bendable(material,grow={value:1e9}){material.onBeforeCompile=shader=>{Object.assign(shader.uniforms,U,{uGrow:grow});
 shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+BEND_GLSL+'\nvarying float vS;').replace('#include <begin_vertex>','#include <begin_vertex>\nvS=aS;transformed+=bendOffset(aS,position);');
 shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float uGrow;varying float vS;').replace('void main() {','void main() {\nif(vS>uGrow)discard;');};
 material.customProgramCacheKey=()=>'life-tree-bend';return material;}
const mix=(a,b,t)=>new THREE.Color(a).lerp(new THREE.Color(b),t);
// Canvas textures: streaked bark that tiles along and around a branch, and growth rings for a pruned cut.
// Bark, as a pale texture the limb's own colour tints. Along the limb is x, around it is y.
// furrow: long ridges, as on an oak or an apple. band: smooth bark ringed with dark lenticels, as on a birch or a cherry. plate: scaly plates split by deep cracks, as on a pine.
function barkTexture(kind='furrow'){const w=256,h=128,c=Object.assign(document.createElement('canvas'),{width:w,height:h}),x=c.getContext('2d'),wraps=[[0,0],[-w,0],[w,0],[0,-h],[0,h]],R=Math.random;
 if(kind==='band'){x.fillStyle='#f6f3ec';x.fillRect(0,0,w,h);
  for(let i=0;i<40;i++){x.strokeStyle=`rgba(120,112,100,${.05+R()*.1})`;x.lineWidth=.5+R();const x0=R()*w;x.beginPath();x.moveTo(x0,0);x.lineTo(x0+(R()-.5)*6,h);x.stroke();}
  for(let i=0;i<64;i++){const x0=R()*w,y0=R()*h,len=6+R()*R()*60,t=.8+R()*2.6,l=24+R()*50;x.fillStyle=`rgba(${l|0},${l*.9|0},${l*.82|0},${.55+R()*.4})`;for(const [ox,oy]of wraps){x.beginPath();x.ellipse(x0+ox,y0+oy,t,len/2,0,0,6.3);x.fill();}}
  for(let i=0;i<5;i++){const x0=R()*w,y0=R()*h,rr=5+R()*7;x.fillStyle='rgba(34,30,26,.8)';for(const [ox,oy]of wraps){x.beginPath();x.moveTo(x0+ox-rr,y0+oy);x.quadraticCurveTo(x0+ox,y0+oy-rr*1.6,x0+ox+rr,y0+oy);x.quadraticCurveTo(x0+ox,y0+oy+rr*.5,x0+ox-rr,y0+oy);x.fill();}}}
 else if(kind==='plate'){x.fillStyle='#e9dccd';x.fillRect(0,0,w,h);
  for(let i=0;i<46;i++){const x0=R()*w,y0=R()*h,pw=22+R()*46,ph=10+R()*20,l=150+R()*70;x.fillStyle=`rgba(${l|0},${l*.86|0},${l*.74|0},.55)`;x.strokeStyle='rgba(52,34,24,.85)';x.lineWidth=1.6+R()*2.2;for(const [ox,oy]of wraps){x.beginPath();x.roundRect(x0+ox,y0+oy,pw,ph,4);x.fill();x.stroke();}}
  for(let i=0;i<120;i++){const x0=R()*w,y0=R()*h;x.strokeStyle=`rgba(70,48,34,${.2+R()*.3})`;x.lineWidth=.6+R();x.beginPath();x.moveTo(x0,y0);x.lineTo(x0+8+R()*22,y0+(R()-.5)*3);x.stroke();}}
 else{x.fillStyle='#e2dbd0';x.fillRect(0,0,w,h);
 for(let i=0;i<260;i++){const y=Math.random()*h,len=24+Math.random()*110,x0=Math.random()*w,l=90+Math.random()*90,a=.18+Math.random()*.5;x.strokeStyle=`rgba(${l*.75|0},${l*.62|0},${l*.5|0},${a})`;x.lineWidth=.6+Math.random()*2.4;
  for(const [ox,oy]of [[0,0],[-w,0],[w,0],[0,-h],[0,h]]){x.beginPath();x.moveTo(x0+ox,y+oy);x.bezierCurveTo(x0+ox+len*.3,y+oy+(Math.random()-.5)*5,x0+ox+len*.7,y+oy+(Math.random()-.5)*5,x0+ox+len,y+oy+(Math.random()-.5)*4);x.stroke();}}}
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;return t;}
function ringTexture(){const c=Object.assign(document.createElement('canvas'),{width:128,height:128}),x=c.getContext('2d');x.fillStyle='#e6d2ad';x.fillRect(0,0,128,128);
 for(let r=6;r<64;r+=4+Math.random()*4){x.strokeStyle=`rgba(150,112,72,${.35+Math.random()*.3})`;x.lineWidth=1+Math.random();x.beginPath();x.arc(64+Math.random()*2,64+Math.random()*2,r,0,Math.PI*2);x.stroke();}
 x.strokeStyle='#7a5c40';x.lineWidth=5;x.beginPath();x.arc(64,64,61,0,Math.PI*2);x.stroke();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
const withS=(g,s)=>{g.setAttribute('aS',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(s),1));return g;};
const glsl=(body)=>body+'\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

// A settlement is a continuous place, not a skyline prop on a meadow. Street
// blocks face the public space; roads and rails continue beyond the camera.
function buildSettlement(kind,architecture,{hazed,seeded,glowTex,groundTextures={},compact=false}){
 const g=new THREE.Group(),factory=createArchitecture({hazed,seeded}),blocks=[],ownedMeshes=[],batches=new Map(),materials=new Map(),geos={box:new THREE.BoxGeometry(1,1,1),round:new THREE.CylinderGeometry(1,1,1,12)},lights=[],roadPlan=[],buildingBounds=[],town=kind==='town';
 g.name=town?'Railway town':'City district';
 const colors={road:'#686d70',paving:'#b9b8ae',joint:'#9b9f99',curb:'#c9c8bd',stone:'#929a94',metal:'#3e4c49',rail:'#788386',wood:'#7a6350',mark:'#dbd8c8',ballast:'#7c7970',soil:'#635446',light:'#eee6c8'};
 function mat(id){if(!materials.has(id)){const m=hazed(new THREE.MeshStandardMaterial({color:colors[id],roughness:id==='rail'?.4:id==='metal'?.55:.93,...(id==='rail'?{metalness:.7}:{}),...(id==='light'?{emissive:'#ffcf8a',emissiveIntensity:.05}:{}),...(id==='soil'&&groundTextures.earth?{map:groundTextures.earth.map,normalMap:groundTextures.earth.nor}:{})}));materials.set(id,m);}return materials.get(id);}
 function part(shape,id,size,pos,rotation=[0,0,0]){const key=shape+id;if(!batches.has(key))batches.set(key,{shape,id,items:[]});batches.get(key).items.push({size,pos,rotation});}
 const box=(id,w,h,d,x,y,z,rotation)=>part('box',id,[w,h,d],[x,y,z],rotation),round=(id,r,h,x,y,z)=>part('round',id,[r,h,r],[x,y,z]);
 const paved=(w,d,x,z)=>{box('paving',w,.14,d,x,.07,z);};
 const road=(x,z,w,d)=>{box('road',w,.018,d,x,.012,z);roadPlan.push({x,z,w,d});};
 const curb=(x,z,w,d)=>box('curb',w,.16,d,x,.08,z);
 const segments=(lo,hi,crossings,gap)=>{const out=[];let from=lo;for(const at of [...crossings].sort((a,b)=>a-b)){if(at+gap<lo||at-gap>hi)continue;if(at-gap>from)out.push([from,at-gap]);from=Math.max(from,at+gap);}if(from<hi)out.push([from,hi]);return out;};
 // Paving carries all buildings and streets; no meadow survives between them.
 box('joint',220,.025,220,0,-.014,0);
 if(town){
  road(0,10,210,5.8);paved(210,1.9,0,6.05);paved(210,1.8,0,13.85);curb(0,7.08,210,.13);curb(0,12.92,210,.13);
  for(let x=-100;x<100;x+=3.2)box('mark',1.55,.015,.08,x,.03,10);
  // A single continuous railway through the town, with a properly supported
  // rail section, sleepers, ballast and platforms on both sides of the line.
  box('ballast',210,.07,3.8,0,.035,-10.25);
  for(let x=-104;x<105;x+=.62)box('wood',.21,.12,2.55,x,.12,-10.25);
  for(const side of [-1,1]){const z=-10.25+side*.72;box('rail',210,.05,.17,0,.205,z);box('rail',210,.12,.065,0,.145,z);box('rail',210,.035,.2,0,.083,z);}
  for(const [z,d]of [[-7.02,2.2],[-13.62,2.6]]){box('stone',51,.38,d,0,.19,z);box('paving',51,.055,d+.04,0,.405,z);const edge=z>-10?z-d/2:z+d/2;box('mark',51,.018,.13,0,.443,edge+(z>-10?.16:-.16));for(let x=-24;x<=24;x+=1.2)box('joint',.018,.008,d,x,.438,z);}
  for(const [z,dir]of [[-5.92,1],[-14.92,-1]])for(let step=0;step<2;step++){const h=.34-step*.1;box('stone',2.5,h,.36,0,h/2,z+dir*(.18+step*.32));}
  // A platform shelter reads as railway infrastructure at human scale.
  const shelterX=-7,shelterZ=-6.9;for(const x of [-2.8,2.8])for(const z of [-.63,.63]){round('metal',.065,2.8,shelterX+x,1.84,shelterZ+z);box('stone',.22,.16,.22,shelterX+x,.52,shelterZ+z);}
  box('metal',6.5,.13,1.95,shelterX,3.25,shelterZ);box('stone',6.7,.075,2.08,shelterX,3.35,shelterZ,[.035,0,0]);box('metal',2.2,.4,.1,shelterX,2.64,shelterZ-.65);box('light',1.78,.1,.03,shelterX,2.66,shelterZ-.59);
  for(const side of [-1,1])for(let x=26;x<75;x+=2){round('metal',.025,1.1,side*x,.55,-8);box('metal',2.02,.035,.04,side*(x+1),.9,-8);}
 }else{
  // The middle street meets the two side streets at T junctions; no road is
  // allowed to run beneath a building merely to complete a decorative grid.
  for(const z of [-28,-10,32]){road(0,z,210,5.8);for(const [a,b]of segments(-105,105,[-27,27,...(z===-28?[]:[-10.9,10.9])],4.85))for(const side of [-1,1]){paved(b-a,1.8,(a+b)/2,z+side*3.85);curb((a+b)/2,z+side*2.98,b-a,.16);}}
  for(const x of [-27,27]){road(x,0,5.8,210);for(const [a,b]of segments(-105,105,[-28,-10,32],4.85))for(const side of [-1,1]){paved(1.8,b-a,x+side*3.85,(a+b)/2);curb(x+side*2.98,(a+b)/2,.16,b-a);}}
  for(const x of [-10.9,10.9]){road(x,11,5.5,42);for(const side of [-1,1]){paved(1.7,35.8,x+side*3.65,11);curb(x+side*2.84,11,.14,36);}}
  for(const z of [-28,-10,32])for(let x=-100;x<100;x+=3.2)if(![-27,27,-10.9,10.9].some(v=>Math.abs(v-x)<4))box('mark',1.55,.014,.08,x,.03,z);
  for(const x of [-27,27])for(let z=-100;z<100;z+=3.2)if(![-28,-10,32].some(v=>Math.abs(v-z)<4))box('mark',.08,.014,1.55,x,.03,z);
  // Crosswalks connect the tree square with the opposite sidewalks.
  for(let j=-3;j<=3;j++){box('mark',.42,.02,5.3,j*.7,.032,-10);box('mark',5.1,.02,.42,-10.9,.032,j*.7);box('mark',5.1,.02,.42,10.9,.032,j*.7);}
 }
 // The tree belongs to a paved civic space; paving joints stop at its soil pit.
 paved(12.8,town?10.35:11.2,0,town?-.075:.35);for(let x=-6.6;x<=6.6;x+=.85)for(let z=-6;z<=6;z+=.85){if(Math.abs(x)<2.65&&Math.abs(z)<2.65)continue;box('joint',.012,.008,.84,x,.144,z);box('joint',.84,.008,.012,x,.144,z);}
 const pit=new THREE.Group(),pitSoil=new THREE.Mesh(new THREE.BoxGeometry(4.56,.025,4.56),mat('soil'));pitSoil.position.y=1;pitSoil.receiveShadow=true;pit.add(pitSoil);
 for(const side of [-1,1]){for(const axis of ['x','z']){const m=new THREE.Mesh(new THREE.BoxGeometry(axis==='x'?.19:4.94,1,axis==='z'?.19:4.94),mat('stone'));m.position.set(axis==='x'?side*2.375:0,.5,axis==='z'?side*2.375:0);m.castShadow=m.receiveShadow=true;pit.add(m);}}g.add(pit);
 function bench(x,z,turn){const s=Math.sin(turn),c=Math.cos(turn),point=(u,y,v)=>[x+u*c+v*s,y,z-u*s+v*c];for(const side of [-1,1]){box('metal',.055,.43,.45,...point(side*.66,.36,0),[0,turn,0]);box('metal',.055,.88,.055,...point(side*.66,.57,-.19),[0,turn,0]);}for(let i=0;i<4;i++)box('wood',1.65,.055,.095,...point(0,.6,-.15+i*.105),[0,turn,0]);for(let i=0;i<3;i++)box('wood',1.65,.09,.055,...point(0,.8+i*.115,-.24),[0,turn,0]);}
 bench(-4.2,2.9,Math.PI/2);bench(4.2,2.9,-Math.PI/2);
 for(const [x,z]of [[-6,-4.7],[6,-4.7],[-6,5.2],[6,5.2]]){round('metal',.065,3.35,x,1.82,z);round('stone',.18,.16,x,.22,z);box('metal',.48,.08,.48,x,3.55,z);box('light',.32,.32,.32,x,3.35,z);box('metal',.43,.06,.43,x,3.14,z);}
 for(const x of [-5.8,5.8]){round('metal',.2,.68,x,.5,1.2);round('stone',.24,.065,x,.87,1.2);}
 const locations=town?[[0,-16.5,0],[0,15.5,Math.PI],...(!compact?[[-36,-38,0],[36,-38,0]]:[])]:[[0,-15.5,0],[16,11,-Math.PI/2],[-16,11,Math.PI/2],[0,38,Math.PI],...(!compact?[[-49,-36,0],[0,-36,0],[49,-36,0]]:[])];
 for(const [i,[x,z,turn]]of locations.entries()){const block=factory.city('plain',{settlement:kind,architecture,architectureSeed:kind+':block:'+i});block.g.position.set(x,0,z);block.g.rotation.y=turn;g.add(block.g);block.g.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(block.g);blocks.push(block);buildingBounds.push({g:block.g,bounds});}
 if(town)for(const side of [-1,1]){const b=factory.house('plain',{architecture,architectureSeed:'town:cottage:'+side});b.g.position.set(side*14,0,1);g.add(b.g);b.g.updateMatrixWorld(true);blocks.push(b);buildingBounds.push({g:b.g,bounds:new THREE.Box3().setFromObject(b.g)});paved(2.1,2.4,side*14,5.1);}
 const matrix=new THREE.Matrix4(),position=new THREE.Vector3(),scale=new THREE.Vector3(),q=new THREE.Quaternion(),euler=new THREE.Euler();
 for(const b of batches.values()){const mesh=new THREE.InstancedMesh(geos[b.shape],mat(b.id),b.items.length);mesh.name='District '+b.id;mesh.castShadow=b.id!=='road'&&b.id!=='paving'&&b.id!=='joint'&&b.id!=='mark';mesh.receiveShadow=true;b.items.forEach((it,i)=>{matrix.compose(position.set(...it.pos),q.setFromEuler(euler.set(...it.rotation)),scale.set(...it.size));mesh.setMatrixAt(i,matrix);});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();g.add(mesh);ownedMeshes.push(mesh);}
 g.userData.settlement={kind,architecture,paved:true,blocks:blocks.length,buildings:blocks.reduce((n,b)=>n+(b.g.userData.architecture?.buildings.length||0),0),roads:roadPlan,railway:town?{length:210,gauge:1.44,platforms:2}:null};
 const ray=new THREE.Ray(),target=new THREE.Vector3(),cameraPoint=new THREE.Vector3(),hit=new THREE.Vector3();
 return {g,pit,dress(sc,snow){const dusk=sc.stars?1:sc.dim<.6?.6:0;for(const b of blocks)b.dress(dusk);mat('light').emissiveIntensity=.05+1.7*dusk;mat('paving').color.set(colors.paving).lerp(new THREE.Color('#edf0ef'),snow===1?.82:snow*.5);mat('soil').color.set(colors.soil).lerp(new THREE.Color('#edf0ef'),snow===1?.85:0);},
  root(height,k,visible){pit.visible=visible;pit.scale.set(Math.max(.65,k),Math.max(.07,height),Math.max(.65,k));},
  open(p){cameraPoint.copy(p);g.worldToLocal(cameraPoint);target.set(0,1.6,0);const length=cameraPoint.distanceTo(target);ray.set(cameraPoint,target.clone().sub(cameraPoint).normalize());for(const b of buildingBounds){const intersects=ray.intersectBox(b.bounds,hit);b.g.visible=!(intersects&&cameraPoint.distanceTo(hit)<length-.8);}},
  dispose(){for(const b of blocks)b.dispose();for(const m of ownedMeshes)m.dispose();for(const geo of Object.values(geos))geo.dispose();pit.traverse(o=>o.geometry?.dispose());for(const m of materials.values())m.dispose();g.clear();}};
}
// End settlement builder.

function start(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,compact?1.5:2));
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NeutralToneMapping;renderer.toneMappingExposure=1.04;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 const canvas=renderer.domElement;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','3D view of your tree moving in the wind');host.prepend(canvas);

 const scene=new THREE.Scene(),horizon=new THREE.Color(C.horizon);scene.fog=new THREE.Fog(horizon,15,44);
 const camera=new THREE.PerspectiveCamera(30,1,.1,300);camera.position.set(4,4,17);
 const controls=new OrbitControls(camera,canvas);
 Object.assign(controls,{enableDamping:true,dampingFactor:.07,minDistance:2.5,maxDistance:34,minPolarAngle:.15,maxPolarAngle:Math.PI*.485,screenSpacePanning:true,rotateSpeed:.55,zoomSpeed:.8});
 const pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.3;

 // Light: soft sky fill and a low warm sun with soft shadows.
 scene.add(new THREE.HemisphereLight('#f8f5ec','#8a977a',1.15));
 const sun=new THREE.DirectionalLight('#fff0d8',2.6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;scene.add(sun,sun.target);
 const sunDir=new THREE.Vector3(-.5,.62,.6).normalize();

 // Sky: a gradient dome that meets the fog colour at the horizon, with a faint sun glow.
 const sky=new THREE.Mesh(new THREE.SphereGeometry(150,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthTest:false,depthWrite:false,
  uniforms:{uTop:{value:new THREE.Color(C.sky)},uHorizon:{value:horizon},uSun:{value:new THREE.Color(C.sun)},uSunDir:{value:sunDir},uTime:U.uTime,uCloud:{value:0},uCloudCol:{value:new THREE.Color('#ffffff')},uStars:{value:0},uDisc:{value:.5},uFlash:{value:0},tSky:{value:null},uHasSky:{value:0}},
  vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:glsl(`uniform vec3 uTop,uHorizon,uSun,uSunDir,uCloudCol;uniform float uTime,uCloud,uStars,uDisc,uFlash,uHasSky;uniform sampler2D tSky;varying vec3 vDir;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){vec3 d=normalize(vDir);vec3 c=mix(uHorizon,uTop,pow(smoothstep(-.02,.75,d.y),.85));float sd=max(dot(d,uSunDir),0.);c=mix(c,uSun,pow(sd,6.)*.45);
 if(uHasSky>.5)c=texture2D(tSky,vec2(atan(d.z,d.x)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5)).rgb;
 if(uStars>0.){vec2 g=vec2(atan(d.z,d.x)*60.,d.y*95.),id=floor(g);float tw=h21(id),star=step(.93,tw)*smoothstep(.45,.1,length(fract(g)-.5-(vec2(h21(id+3.),h21(id+7.))-.5)*.5))*smoothstep(.03,.3,d.y);c+=vec3(.9,.93,1.)*star*uStars*(.55+.45*sin(uTime*1.7+tw*90.));}
 c=mix(c,uSun,smoothstep(.9990,.9994,sd)*uDisc);
 if(uCloud>0.){vec2 q=d.xz/(max(d.y,0.)+.22)*1.3+vec2(uTime*.012,uTime*.004);float n=fbm(q),m=smoothstep(.62-.3*uCloud,.9-.25*uCloud,n)*smoothstep(-.01,.16,d.y);c=mix(c,mix(uCloudCol,uHorizon,.35+.4*(1.-n)),m*min(1.,.45+uCloud*.5));}
 c+=uFlash*vec3(.55,.6,.7);gl_FragColor=vec4(c,1.);`)}));
 sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky);

 // Ground, plinth and the printed root base.
 const ground=new THREE.Mesh(new THREE.CircleGeometry(80,96).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:C.ground,roughness:1,metalness:0}));ground.position.y=GROUND_Y;ground.receiveShadow=true;
 const top=BASE_Y,bottom=GROUND_Y-.02,profile=[[0,bottom],[1.52,bottom],[1.5,bottom+.03],[1.46,top-.05],[1.44,top-.015],[1.4,top],[0,top]].map(([x,y])=>new THREE.Vector2(x,y));
 const stone=new THREE.MeshStandardMaterial({color:C.stone,roughness:.9}),plinth=new THREE.Mesh(new THREE.LatheGeometry(profile,120),stone);
 const inset=new THREE.Mesh(new THREE.CylinderGeometry(1.28,1.28,.006,96),new THREE.MeshStandardMaterial({color:C.inset,roughness:.95}));inset.position.y=top+.003;
 const cream=new THREE.MeshPhysicalMaterial({color:C.cream,roughness:.55,clearcoat:.2,clearcoatRoughness:.5});
 const baseDisc=new THREE.Mesh(new THREE.CylinderGeometry(.43,.45,.05,64),cream);baseDisc.position.y=top+.025;
 for(const m of [plinth,inset,baseDisc]){m.castShadow=true;m.receiveShadow=true;}
 scene.add(ground,plinth,inset,baseDisc);
 // On the stage the tree grows out of the ground: a low mound of the place's own earth stands where the stone plinth is. The plinth belongs to the printed tree and is shown with it (Make).
 const mound=(()=>{const g=new THREE.LatheGeometry([[0,top+.012],[1.15,top+.012],[1.6,top-.05],[2.15,top-.2],[2.8,top-.4],[3.5,bottom+.06],[4.3,bottom-.03]].map(([x,y])=>new THREE.Vector2(x,y)),96),p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/3,p.getZ(i)/3);
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:C.ground,roughness:1}));m.receiveShadow=true;m.visible=false;return m;})();scene.add(mound);
 const BARKS={furrow:barkTexture('furrow'),band:barkTexture('band'),plate:barkTexture('plate')},bark=BARKS.furrow,cutTex=ringTexture();for(const t of Object.values(BARKS))t.anisotropy=renderer.capabilities.getMaxAnisotropy();
 // Bark with real depth: colour and normal maps baked in Blender from procedural nodes (tools/blender-bark.py), tiling along and around a limb. Until they load, or if they do not, the drawn bark above is used.
 const RELIEF={},relief=skin=>{const k=Object.keys(BARKS).find(id=>BARKS[id]===skin),n=RELIEF[k];return n?{normalMap:n,normalScale:new THREE.Vector2(1.5,1.5),bumpMap:null}:{bumpMap:skin,bumpScale:1.5};};
 {const loader=new THREE.TextureLoader(),tile=x=>{x.wrapS=x.wrapT=THREE.RepeatWrapping;x.anisotropy=renderer.capabilities.getMaxAnisotropy();return x;};let got=0;
  for(const k of Object.keys(BARKS))loader.load(`vendor/bark/bark-${k}.jpg`,img=>{loader.load(`vendor/bark/bark-${k}-normal.jpg`,nor=>{BARKS[k].image=img.image;BARKS[k].needsUpdate=true;RELIEF[k]=tile(nor);if(++got===3){Object.assign(rootMat,relief(rootMat.map));rootMat.needsUpdate=true;built.layout=null;}});});}
 const rootMat=new THREE.MeshStandardMaterial({color:'#4b3c30',map:bark,bumpMap:bark,bumpScale:1.5,roughness:.92,side:THREE.DoubleSide});
 const stem=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,32),rootMat);stem.castShadow=true;scene.add(stem);
 const roots=new THREE.Group();scene.add(roots);

 // Meadow: instanced blades leaning downwind, with gust bands that roll across the field.
 const G={uTime:U.uTime,uPhase:{value:0},uLean:{value:0},uTurb:{value:0}};
 const blade=(()=>{const rows=5,pos=[],uv=[],idx=[];for(let r=0;r<=rows;r++){const h=r/rows,w=.5*(1-h)**.85;pos.push(-w,h,-h*h*.12,w,h,-h*h*.12);uv.push(0,h,1,h);}
  for(let r=0;r<rows;r++){const a=r*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;})();
 const grassMat=new THREE.MeshLambertMaterial({side:THREE.DoubleSide});
 grassMat.onBeforeCompile=shader=>{Object.assign(shader.uniforms,G);
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
uniform float uTime,uPhase,uLean,uTurb;varying float vH,vWave;
float gust(vec2 p){return (sin(p.x*.55-uPhase+sin(p.y*.35)*1.4)*.5+.5)*(sin(p.x*.21-uPhase*.6+p.y*.13)*.5+.5);}`).replace('#include <project_vertex>',`vec4 mvPosition=vec4(transformed,1.);
#ifdef USE_INSTANCING
mvPosition=instanceMatrix*mvPosition;float bh=length(instanceMatrix[1].xyz);
#else
float bh=1.;
#endif
float h=uv.y,w=gust(mvPosition.xz);vH=h;vWave=w*clamp(abs(uLean)*2.5+uTurb*.6,0.,1.);
float bend=uLean*(.3+.95*w)*h*h*bh;vec2 jit=vec2(sin(uTime*2.3+mvPosition.x*2.7+mvPosition.z*1.3),cos(uTime*1.9+mvPosition.z*2.9-mvPosition.x*.7))*uTurb*.12*h*h*bh;
mvPosition.x+=bend+jit.x;mvPosition.z+=jit.y;mvPosition.y-=(abs(bend)+length(jit))*.42*h;
mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vH,vWave;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(.42,1.08,vH);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.22+.025,vWave*vH);');};
 grassMat.customProgramCacheKey=()=>'life-tree-grass';
 const count=compact?16000:42000,grass=new THREE.InstancedMesh(blade,grassMat,count),m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),col=new THREE.Color(),greens=['#8ea277','#9fb185','#83996d','#abba8d','#a2ae82','#b5c095'].map(c=>new THREE.Color(c));
 for(let i=0;i<count;i++){const r=1.62+12.5*Math.random()**1.55,a=Math.random()*Math.PI*2,h=(.1+Math.random()**1.4*.28)*(.55+.9*THREE.MathUtils.smoothstep(r,1.8,6));e.set((Math.random()-.5)*.35,Math.random()*Math.PI,(Math.random()-.5)*.35);
  m4.compose(new THREE.Vector3(Math.cos(a)*r,GROUND_Y,Math.sin(a)*r),q.setFromEuler(e),new THREE.Vector3(.035+Math.random()*.03,h,1));grass.setMatrixAt(i,m4);
  grass.setColorAt(i,col.copy(greens[i%greens.length]).multiplyScalar(.85+Math.random()*.3));}
 grass.receiveShadow=true;grass.frustumCulled=false;scene.add(grass);
 // Lawn inside the mown ring, sorted from the outside in. A twig grows straight out of the lawn; as the tree grows,
 // its stone base widens and rises out of the ground and the innermost blades are dropped (see rebuild).
 const lawnR=Array.from({length:compact?2600:6500},()=>.5+1.14*Math.sqrt(Math.random())).sort((a,b)=>b-a),lawn=new THREE.InstancedMesh(blade,grassMat,lawnR.length);
 lawnR.forEach((r,i)=>{const a=Math.random()*Math.PI*2;e.set((Math.random()-.5)*.35,Math.random()*Math.PI,(Math.random()-.5)*.35);m4.compose(new THREE.Vector3(Math.cos(a)*r,GROUND_Y,Math.sin(a)*r),q.setFromEuler(e),new THREE.Vector3(.035+Math.random()*.03,(.1+Math.random()**1.4*.28)*.55,1));lawn.setMatrixAt(i,m4);lawn.setColorAt(i,col.copy(greens[i%greens.length]).multiplyScalar(.85+Math.random()*.3));});
 lawn.receiveShadow=true;lawn.frustumCulled=false;scene.add(lawn);

 // Air: thin streaklines and drifting seeds carried along the wind direction.
 const S={uTime:U.uTime,uTravel:{value:0},uDir:{value:new THREE.Vector3(1,0,0)},uLen:{value:.6},uWidth:{value:.009},uOpacity:{value:0},uColor:{value:new THREE.Color(C.streak)},
  uBox:{value:new THREE.Vector3(24,8.6,10)},uCenter:{value:new THREE.Vector3(0,3.6,0)},uFogNear:{value:10},uFogFar:{value:30}};
 const streaks=(()=>{const n=compact?110:240,g=new THREE.InstancedBufferGeometry(),base=new THREE.PlaneGeometry(1,1,14,1).translate(.5,0,0);g.index=base.index;g.setAttribute('position',base.attributes.position);g.instanceCount=n;
  g.setAttribute('aSeed',new THREE.InstancedBufferAttribute(Float32Array.from({length:n*4},Math.random),4));
  const mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:S,transparent:true,depthWrite:false,side:THREE.DoubleSide,
   vertexShader:`attribute vec4 aSeed;uniform float uTravel,uLen,uWidth,uTime;uniform vec3 uDir,uBox,uCenter;varying float vU,vFade,vDepth;
void main(){vec3 d=normalize(uDir),side=vec3(-d.y,d.x,0.);float along=mod(uTravel*(.65+.7*aSeed.w)+aSeed.x*uBox.x,uBox.x),u=along/uBox.x;
 float x=along-uBox.x*.5+position.x*uLen*(.6+.8*aSeed.w),wob=sin(x*.8+aSeed.y*12.+uTime*.7)*.16+sin(x*.33+aSeed.z*9.)*.24;
 vec3 p=uCenter+d*x+side*((aSeed.y-.5)*uBox.y+wob)+vec3(0.,0.,(aSeed.z-.5)*uBox.z);p+=normalize(cross(d,normalize(cameraPosition-p)))*position.y*uWidth*(.6+.8*aSeed.z);
 vU=position.x;vFade=smoothstep(0.,.12,u)*smoothstep(1.,.85,u)*(.3+.7*aSeed.w);vec4 mv=modelViewMatrix*vec4(p,1.);vDepth=-mv.z;gl_Position=projectionMatrix*mv;}`,
   fragmentShader:glsl('uniform vec3 uColor;uniform float uOpacity,uFogNear,uFogFar;varying float vU,vFade,vDepth;void main(){float a=pow(sin(3.14159*vU),1.6)*vFade*uOpacity*(1.-smoothstep(uFogNear,uFogFar,vDepth));if(a<.003)discard;gl_FragColor=vec4(uColor,a);')}));
  mesh.frustumCulled=false;mesh.renderOrder=2;return mesh;})();
 const P={uTime:U.uTime,uTravel:{value:0},uDir:S.uDir,uBox:{value:new THREE.Vector3(24,7,10)},uCenter:{value:new THREE.Vector3(0,3,0)},uSize:{value:150},uPixel:{value:renderer.getPixelRatio()},uOpacity:{value:0},uColor:{value:new THREE.Color(C.seed)},uFogNear:S.uFogNear,uFogFar:S.uFogFar};
 const seeds=(()=>{const n=compact?60:130,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(n*3),3));g.setAttribute('aSeed',new THREE.Float32BufferAttribute(Float32Array.from({length:n*4},Math.random),4));
  const pts=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:P,transparent:true,depthWrite:false,
   vertexShader:`attribute vec4 aSeed;uniform float uTravel,uTime,uSize,uPixel;uniform vec3 uDir,uBox,uCenter;varying float vFade,vDepth,vSpin;
void main(){vec3 d=normalize(uDir),side=vec3(-d.y,d.x,0.);float along=mod(uTravel*(.5+aSeed.w)+aSeed.x*uBox.x,uBox.x),u=along/uBox.x;
 vec3 p=uCenter+d*(along-uBox.x*.5)+side*((aSeed.y-.5)*uBox.y+sin(uTime*.9+aSeed.z*20.)*.35)+vec3(sin(uTime*1.3+aSeed.y*30.)*.2,0.,(aSeed.z-.5)*uBox.z+cos(uTime*1.1+aSeed.x*25.)*.2);
 vec4 mv=modelViewMatrix*vec4(p,1.);vDepth=-mv.z;gl_Position=projectionMatrix*mv;gl_PointSize=uSize*uPixel*(.45+.55*aSeed.w)/vDepth;
 vFade=smoothstep(0.,.1,u)*smoothstep(1.,.9,u);vSpin=aSeed.y*6.28+uTime*(.6+aSeed.z);}`,
   fragmentShader:glsl('uniform vec3 uColor;uniform float uOpacity,uFogNear,uFogFar;varying float vFade,vDepth,vSpin;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q),core=smoothstep(.3,.05,r),ang=atan(q.y,q.x)+vSpin;float fluff=smoothstep(1.,.3,r)*(.25+.75*pow(abs(sin(ang*5.)),8.))*.6;float a=max(core,fluff)*vFade*uOpacity*(1.-smoothstep(uFogNear,uFogFar,vDepth));if(a<.01)discard;gl_FragColor=vec4(mix(uColor,vec3(1.),fluff*.35),a);')}));
  pts.frustumCulled=false;pts.renderOrder=3;return pts;})();
 scene.add(streaks,seeds);

 // Shared parts: the Voice leaf blade, foliage, blossom, fruit, bud, glow texture and the ring pool used when a voice speaks.
 const leafShape=new THREE.Shape();leafShape.moveTo(0,-4);leafShape.bezierCurveTo(-15,4,-21,27,0,50);leafShape.bezierCurveTo(21,27,15,4,0,-4);
 const bladeGeo=new THREE.ExtrudeGeometry(leafShape,{depth:.9,bevelEnabled:true,bevelThickness:.5,bevelSize:.6,bevelSegments:2,curveSegments:28}).translate(0,0,-.45).scale(MM*.72,MM*.72,MM*.72);
 const ribGeo=new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0,-3,0),new THREE.Vector3(1.5,22,1.2),new THREE.Vector3(0,46,.6)),20,.55,6).scale(MM*.72,MM*.72,MM*.72);
 const ribMat=new THREE.MeshStandardMaterial({color:C.rib,roughness:.6});
 // Foliage: a unit leaf, 1 long from its stem, slightly cupped so it catches light from any side.
 const foliageGeo=(()=>{const sh=new THREE.Shape();sh.moveTo(0,0);sh.quadraticCurveTo(-.42,.45,0,1);sh.quadraticCurveTo(.42,.45,0,0);const g=new THREE.ShapeGeometry(sh,10),pos=g.attributes.position;for(let i=0;i<pos.count;i++)pos.setZ(i,Math.abs(pos.getX(i))*.45+pos.getY(i)*(1-pos.getY(i))*.25);g.computeVertexNormals();return g;})();
 const petalGeo=new THREE.SphereGeometry(.75,12,8).scale(1,1,.4),pollenGeo=new THREE.SphereGeometry(.55,12,8).scale(1,1,.6),pollenMat=new THREE.MeshStandardMaterial({color:'#e8b84a',roughness:.6});
 const fruitGeo=new THREE.SphereGeometry(1,28,20).scale(1,.93,1),stalkGeo=new THREE.CylinderGeometry(.08,.08,1,5).translate(0,-.5,0),stalkMat=new THREE.MeshStandardMaterial({color:'#4b3c30',roughness:.8});
 const knotGeo=new THREE.SphereGeometry(1,14,10).scale(1,.72,.5),knotMat=new THREE.MeshStandardMaterial({color:'#3f2f29',roughness:.9});
 const budGeo=new THREE.SphereGeometry(1,18,12).scale(.36,1,.36).translate(0,.9,0),budMat=new THREE.MeshPhysicalMaterial({color:C.bud,roughness:.45,sheen:.5,sheenColor:new THREE.Color('#f6ffe8')});
 const tinted=new Map(),tint=(key,make)=>{if(!tinted.has(key))tinted.set(key,make());return tinted.get(key);};
 const leafMat=hex=>tint('l'+hex,()=>new THREE.MeshLambertMaterial({color:hex,side:THREE.DoubleSide})),petalMat=hex=>tint('p'+hex,()=>new THREE.MeshStandardMaterial({color:hex,roughness:.55})),fruitMat=hex=>tint('f'+hex,()=>new THREE.MeshPhysicalMaterial({color:hex,roughness:.32,clearcoat:.7,clearcoatRoughness:.25}));
 const glowTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();
 const rings=Array.from({length:24},()=>{const m=new THREE.Mesh(new THREE.RingGeometry(.955,1,96),new THREE.MeshBasicMaterial({color:C.ink,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide}));m.visible=false;m.renderOrder=4;scene.add(m);return {mesh:m,age:0,life:1.8,vel:0};});
 // The board's flap over a Voice leaf: a light paddle on a servo arm that covers the leaf's wind window and swings clear to let it speak. Shown while a board is simulated.
 const flapGeo=new THREE.CylinderGeometry(.12,.12,.012,28).rotateX(Math.PI/2).translate(.15,0,0),servoGeo=new THREE.BoxGeometry(.05,.09,.05),flapMat=new THREE.MeshStandardMaterial({color:'#f3ead8',roughness:.6,side:THREE.DoubleSide}),servoMat=new THREE.MeshStandardMaterial({color:'#2f4a6a',roughness:.5});
 const shared=new Set([flapGeo,servoGeo,flapMat,servoMat,bladeGeo,ribGeo,foliageGeo,petalGeo,pollenGeo,fruitGeo,stalkGeo,knotGeo,budGeo,ribMat,pollenMat,stalkMat,knotMat,budMat]),isShared=x=>shared.has(x)||[...tinted.values()].includes(x);

 // ---- The scene around the tree: a place, a season and a sky (app.state().scene; chosen by the story, by you, or fitted to the tree and its mood). ----
 // A place is its ground, its grass, what stands on the horizon and whether there is water. A season is the colour of the ground and the grass, what the tree carries and what falls from it.
 // A sky is the light, the haze, the cloud and what comes down. They are composed, not listed: any place in any season under any sky.
 const PLACE={meadow:{ground:'#8a9872',grass:1,far:'hills',farCol:'#8fa286'},lake:{ground:'#7f9070',grass:.9,isle:6.4,far:'hills',farCol:'#5f7a66',rocks:7,rock:'#8b8a80'},
   mountain:{ground:'#8d9080',grass:.5,far:'peaks',farCol:'#6f7a80',rocks:38,rock:'#8a8983'},desert:{ground:'#dcbf8f',grass:.05,far:'dunes',farCol:'#d9b683',rocks:12,rock:'#b98f62',dry:true},
   shore:{ground:'#e3d3ad',grass:.12,sea:true,far:'dunes',farCol:'#d8c9a0',rocks:7,rock:'#9a958a',dry:true},
   courtyard:{ground:'#9c9c95',grass:.03,far:'hills',farCol:'#8fa286',built:true},city:{ground:'#a8aaa5',grass:0,urban:'city'},town:{ground:'#aaa99f',grass:0,urban:'town',far:'hills',farCol:'#858d7e'}},
  TURF={spring:['#9cc070','#aed080','#8fb565','#bcd98f','#a8c878','#c6dc9a'],summer:['#8ea277','#9fb185','#83996d','#abba8d','#a2ae82','#b5c095'],autumn:['#b0a468','#c0b070','#a39858','#c9b97c','#b8a060','#d0c088'],winter:['#d9d4bc','#cfc9ad','#e3dfcc'],dry:['#c2b27a','#b0a468','#a89a60','#cbbd88']},
  SKY={clear:{top:'#bcd3dc',horizon:'#ece8da',sun:'#fbf0da',light:'#fff0d8',sunI:2.6,hemi:1.15,dir:[-.5,.62,.6],cloud:.3,cloudCol:'#ffffff',haze:1,dim:1,exp:1.04},
   golden:{top:'#b9bccb',horizon:'#f5d6ab',sun:'#ffc477',light:'#ffb872',sunI:3.3,hemi:.62,dir:[-.78,.2,.5],cloud:.4,cloudCol:'#ffd9b0',haze:1,dim:.92,exp:1.02,amb:'#ffd2b0'},
   overcast:{top:'#aeb6b8',horizon:'#d3d6d1',sun:'#dfe1dc',light:'#f1f1ea',sunI:.55,hemi:1.0,dir:[-.4,.8,.45],cloud:1,cloudCol:'#8f979a',haze:.9,dim:.86,exp:.9,amb:'#c3ccd4'},
   mist:{top:'#d2d8d5',horizon:'#e2e4de',sun:'#f1f0e6',light:'#f6f2e6',sunI:1,hemi:1.2,dir:[-.5,.6,.6],cloud:.5,cloudCol:'#e6e8e3',haze:.22,dim:.95,exp:1.02,amb:'#e6e8e6'},
   rain:{top:'#848f96',horizon:'#b5bcbd',sun:'#c2c8c8',light:'#e6ebee',sunI:1.1,hemi:1.5,dir:[-.4,.8,.45],cloud:1,cloudCol:'#6f797f',haze:.6,dim:.72,exp:1.0,fall:'rain',amb:'#aebccb'},
   snow:{top:'#c6ced3',horizon:'#e6eaea',sun:'#f2f3ef',light:'#f4f6fa',sunI:.9,hemi:1.5,dir:[-.5,.7,.5],cloud:.9,cloudCol:'#b3bcc1',haze:.55,dim:.95,exp:1,fall:'snow',white:.6},
   storm:{top:'#48525b',horizon:'#878f93',sun:'#9aa2a6',light:'#cfd8e2',sunI:1.0,hemi:1.35,dir:[-.4,.8,.45],cloud:1,cloudCol:'#333b42',haze:.7,dim:.55,exp:.98,fall:'rain',hard:true,amb:'#93a6c2'},
   night:{top:'#121a2c',horizon:'#323e58',sun:'#dfe8ff',light:'#a9c4ff',sunI:3.2,hemi:1.25,dir:[-.3,.36,-.88],cloud:.25,cloudCol:'#2a3550',haze:1,dim:.5,exp:1.18,stars:1,disc:1,fire:true}};
 const hemi=scene.children.find(o=>o.isHemisphereLight),K=sky.material.uniforms,now0=performance.now();
 // Water: a lake around the tree's islet, or the sea beyond the shore. It takes the sky's colour, mirrors what stands over it (a second, upside-down view of the scene, drawn first), and breaks in foam along the land.
 const W={uTime:U.uTime,tRefl:{value:null},tRip:{value:null},tSky:K.tSky,uHasSky:K.uHasSky,uTex:{value:new THREE.Matrix4()},uDeep:{value:new THREE.Color('#3f6068')},uSky:{value:new THREE.Color()},uHorizon:{value:new THREE.Color()},uLand:{value:new THREE.Vector3(0,0,5)},uMirror:{value:0},uWave:{value:1},uFoam:{value:0},uDim:{value:1},uSunDir:{value:sunDir},uSunCol:{value:new THREE.Color()},uWind:{value:0},uGust:{value:0},uDirW:{value:new THREE.Vector2(1,0)},uDriftA:{value:new THREE.Vector2()},uDriftB:{value:new THREE.Vector2()},uRoll:{value:0},uPhase:G.uPhase};
 const water=new THREE.Mesh(new THREE.CircleGeometry(260,96).rotateX(-Math.PI/2),new THREE.ShaderMaterial({uniforms:W,
  vertexShader:'uniform mat4 uTex;varying vec3 vW;varying vec4 vR;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vR=uTex*w;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:glsl(`uniform sampler2D tRefl,tRip,tSky;uniform vec3 uDeep,uSky,uHorizon,uLand,uSunDir,uSunCol;uniform float uTime,uMirror,uWave,uFoam,uDim,uHasSky,uWind,uGust,uRoll,uPhase;uniform vec2 uDirW,uDriftA,uDriftB;varying vec3 vW;varying vec4 vR;
// The wind on the water. Still air leaves it nearly a mirror. A breeze brings ripples that run downwind. Gusts cross it in darker patches where the ripples are sharper, and a strong wind raises waves that roll with it.
void main(){vec2 p=vW.xz,side=vec2(-uDirW.y,uDirW.x);float along=dot(p,uDirW),across=dot(p,side);
 float paw=(sin(along*.3-uPhase*2.+sin(across*.22)*1.6)*.5+.5)*(sin(along*.11-uPhase*1.2+across*.07)*.5+.5),lively=(.1+1.5*uWind)*(1.+2.2*uGust*paw);
 vec3 a=texture2D(tRip,p*.11-uDriftA).xyz*2.-1.,b=texture2D(tRip,p*.043-uDriftB).xyz*2.-1.;vec2 n=(a.xy+b.xy)*.5*uWave*lively;
 float big=uWind*uWind*uWave,w1=along*.9+sin(across*.35)*.8-uRoll,w2=along*.47+across*.12-uRoll*.7;n+=uDirW*(cos(w1)*.9+cos(w2)*.6)*big*1.3+side*cos(across*.6+along*.2-uRoll*.4)*big*.3;
 vec3 V=normalize(cameraPosition-vW);float dist=length(cameraPosition-vW),soft=1./(1.+dist*.02);vec3 N=normalize(vec3(n.x*.3*soft,1.,n.y*.3*soft));
 float F=.03+.97*pow(1.-max(dot(N,V),0.),5.);vec3 R=reflect(-V,N);R.y=abs(R.y);
 vec3 skyc=uHasSky>.5?texture2D(tSky,vec2(atan(R.z,R.x)/6.2831853+.5,asin(clamp(R.y,0.,1.))/3.14159265+.5)).rgb:uSky,refl=skyc;
 if(uMirror>0.){vec2 uv=vR.xy/vR.w+n*.03*soft;refl=mix(skyc,texture2D(tRefl,clamp(uv,.002,.998)).rgb,uMirror);}
 vec3 c=mix(uDeep*uDim,refl,clamp(F+.1,0.,1.));c*=1.-.16*uGust*paw*min(1.,uWind*3.);c+=vec3(.9)*uDim*smoothstep(.55,1.,big)*pow(max(0.,sin(w1)),18.)*.35;c+=uSunCol*pow(max(dot(R,uSunDir),0.),260.)*1.6;
 float d=length(p-uLand.xy)-uLand.z,swell=.5+.5*sin(d*7.-uTime*1.5+sin(p.x*.6)*1.5),foam=smoothstep(1.1,0.,d)*(.3+.7*swell)+smoothstep(.16,0.,d);
 c=mix(c,vec3(.97,.98,.96)*uDim,clamp(foam,0.,1.)*uFoam);c=mix(c,uHorizon,smoothstep(40.,230.,dist));gl_FragColor=vec4(c,1.);`)}));
 water.visible=false;water.frustumCulled=false;scene.add(water);
 const mirror=compact?null:new THREE.WebGLRenderTarget(1024,1024),mirrorCam=new THREE.PerspectiveCamera(),clip=new THREE.Plane(new THREE.Vector3(0,1,0),0);if(mirror)W.tRefl.value=mirror.texture;
 // Baked in Blender (tools/blender-sky.py, tools/blender-ground.py): the sky as a panorama for each kind of sky, tiling ground (sand, snow, earth, rock), and the water's ripples.
 // Each loads once. Until it has, the scene uses plain colour.
 const texLoader=new THREE.TextureLoader(),maxAniso=renderer.capabilities.getMaxAnisotropy(),tiled=(url,srgb,then)=>texLoader.load(url,x=>{x.wrapS=x.wrapT=THREE.RepeatWrapping;x.anisotropy=maxAniso;if(srgb)x.colorSpace=THREE.SRGBColorSpace;then(x);});
 const GT={};for(const k of ['sand','snow','earth','rock'])tiled(`vendor/ground/ground-${k}.jpg`,true,map=>tiled(`vendor/ground/ground-${k}-normal.jpg`,false,nor=>{GT[k]={map,nor};if(env.ground===k)dressGround();}));
 tiled('vendor/ground/ground-water-normal.jpg',false,x=>{W.tRip.value=x;});
 const SKYTEX={};
 function skyFor(name,then){if(SKYTEX[name]){then(SKYTEX[name]);return;}texLoader.load(`vendor/sky/sky-${name}.jpg`,x=>{x.colorSpace=THREE.SRGBColorSpace;x.wrapS=THREE.RepeatWrapping;x.minFilter=x.magFilter=THREE.LinearFilter;x.generateMipmaps=false;
   // The colour of the air just over the horizon and high up, read from the picture, for the haze and the water.
   const c=document.createElement('canvas');c.width=64;c.height=32;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(x.image,0,0,64,32);const row=y=>{const d=g.getImageData(0,y,64,1).data;let r=0,gr=0,b=0;for(let i=0;i<64;i++){r+=d[i*4];gr+=d[i*4+1];b+=d[i*4+2];}return new THREE.Color().setRGB(r/16320,gr/16320,b/16320,THREE.SRGBColorSpace);};
   const lit=x.clone();lit.mapping=THREE.EquirectangularReflectionMapping;lit.needsUpdate=true;SKYTEX[name]={tex:x,horizon:row(14),low:row(11),top:row(4),env:pmrem.fromEquirectangular(lit).texture};then(SKYTEX[name]);});}
 // The ground takes the texture of where it is: sand, snow, rock or earth. Each tile is about three metres of ground at the tree's scale.
 function dressGround(){const g=GT[env.ground];for(const m of [ground.material,islet.material]){m.map=g?g.map:null;m.normalMap=g?g.nor:null;m.needsUpdate=true;}{const e=env.ground==='paving'?GT.earth:g,m=mound.material;m.map=e?e.map:null;m.normalMap=e?e.nor:null;m.needsUpdate=true;}if(g){g.map.repeat.set(1,1);g.nor.repeat.set(1,1);}}
 {const uv=ground.geometry.attributes.uv,pos=ground.geometry.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,pos.getX(i)/3.2,pos.getZ(i)/3.2);}
 // Smooth noise for shaping land: fbm rolls, ridged makes crests.
 const hash2=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s);},vnoise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return (hash2(i,j)*(1-u)+hash2(i+1,j)*u)*(1-v)+(hash2(i,j+1)*(1-u)+hash2(i+1,j+1)*u)*v;},
  fbm=(x,y,o=5)=>{let a=.5,s=0;for(let k=0;k<o;k++){s+=a*vnoise(x,y);x=x*2.03+17.1;y=y*2.03+9.7;a*=.5;}return s;},ridged=(x,y,o=5)=>{let a=.5,s=0;for(let k=0;k<o;k++){s+=a*(1-Math.abs(2*vnoise(x,y)-1));x=x*2.07+3.1;y=y*2.07+7.3;a*=.5;}return s;},ss=THREE.MathUtils.smoothstep;
 // The islet in the lake: a low mound with an uneven shore that slopes under the water, grass on top, a band of wet sand at the waterline.
 const isleR=(a,R)=>R*(1+.14*Math.sin(a*2+1.3)+.09*Math.sin(a*3+4.1)+.05*Math.sin(a*5+.7)+.03*Math.sin(a*9+2.2)),isleH=q=>-.62*ss(q,.5,1.2)**1.3,SHORE=.72;
 const islet=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0}));islet.receiveShadow=true;islet.visible=false;islet.frustumCulled=false;
 function buildIsle(R,grassCol,snowy){const NA=144,NR=30,pos=[],cols=[],uvs=[],idx=[],sand=new THREE.Color(snowy===1?'#e9eef0':'#cfc09a'),deep=new THREE.Color('#56675c'),c=new THREE.Color();
  for(let i=0;i<=NR;i++){const q=i/NR*1.4;for(let j=0;j<=NA;j++){const a=j/NA*Math.PI*2,r=q*isleR(a,R),x=Math.cos(a)*r,z=Math.sin(a)*r,h=isleH(q)+(q>.3?(fbm(x*.9,z*.9,3)-.5)*.05:0);pos.push(x,GROUND_Y+h,z);uvs.push(x/3.2,z/3.2);
    c.copy(grassCol).lerp(sand,ss(-h,.015,.05)).lerp(deep,ss(-h,.1,.3));cols.push(c.r,c.g,c.b);}}
  for(let i=0;i<NR;i++)for(let j=0;j<NA;j++){const k=i*(NA+1)+j;idx.push(k,k+1,k+NA+1,k+1,k+NA+2,k+NA+1);}
  const g=islet.geometry;g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(idx);g.computeVertexNormals();}
 // What lies beyond: real land out to the horizon, lit by the same sun and fading into the air. Mountains with snow on the heights, rolling wooded hills, or dunes. By the sea it sinks under the water on the seaward side; by a lake it rises from the far shore.
 const far=new THREE.Group();scene.add(far);let terrainHeight=()=>0;const hazeU={uHaze:{value:new THREE.Color(C.horizon)},uHazeFar:{value:230}};
 const farMat=new THREE.MeshLambertMaterial({vertexColors:true,fog:false}),hazed=m=>{m.fog=false;m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,hazeU);sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vFar;').replace('#include <project_vertex>','#include <project_vertex>\nvFar=length(mvPosition.xyz);');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uHaze;uniform float uHazeFar;varying float vFar;').replace('#include <tonemapping_fragment>','gl_FragColor.rgb=mix(gl_FragColor.rgb,uHaze,.6*smoothstep(55.,uHazeFar,vFar));\n#include <tonemapping_fragment>');};m.customProgramCacheKey=()=>'life-tree-haze';return m;};
 // The near ground fades into the same air as the far land, so there is no bright seam of fog between them.
 hazed(farMat);hazed(ground.material);hazed(islet.material);
 function horizonLine(kind,col,sc,season,landOnly,lake,groundCol){far.traverse(o=>{if(o.isMesh)o.geometry.dispose();});far.clear();const NA=compact?200:320,NR=compact?34:52,r0=env.pl?.urban?105:30,r1=230,pos=[],idx=[],hs=[];
  const height=(x,z,r)=>{if(env.pl?.urban)r=Math.max(30,r-75);let h;if(kind==='peaks'){const m=ridged(x*.016+3,z*.016,6);h=ss(r,40,100)*(3+58*m**1.9*(.45+.55*ss(r,70,170)))+ss(r,34,60)*2*fbm(x*.05,z*.05,3);}
    else if(kind==='dunes'){const w=fbm(x*.012,z*.012,3),crest=(.5+.5*Math.sin(x*.085+w*10+z*.03))**1.7;h=ss(r,30,58)*(.5+8*crest*(.35+.9*fbm(x*.015+3,z*.015,3)))+ss(r,90,200)*6*fbm(x*.008,z*.008,3);}
    else h=ss(r,36,90)*(1+13*fbm(x*.017+5,z*.017,5)**1.3)+ss(r,120,220)*10*fbm(x*.006,z*.006+2,3);
    if(landOnly){const m=ss(z,-24,10);h=h*m-(1-m)*1.6;}if(lake)h=h*ss(r,46,80)-1.1*(1-ss(r,42,52));return h;};terrainHeight=height;
  for(let i=0;i<=NR;i++){const r=r0*(r1/r0)**(i/NR);for(let j=0;j<=NA;j++){const a=j/NA*Math.PI*2,x=Math.cos(a)*r,z=Math.sin(a)*r,h=i?height(x,z,r):-.3;pos.push(x,GROUND_Y-.05+h,z);hs.push(h);}}
  for(let i=0;i<NR;i++)for(let j=0;j<NA;j++){const k=i*(NA+1)+j;idx.push(k,k+1,k+NA+1,k+1,k+NA+2,k+NA+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();const nor=g.attributes.normal,cols=new Float32Array(pos.length),c=new THREE.Color();
  const base=new THREE.Color(col),low=groundCol.clone(),wood=new THREE.Color(season==='autumn'?'#8a6a3a':season==='winter'?'#7f8a86':'#48644c'),snow=new THREE.Color('#f3f6f7'),rock2=new THREE.Color('#5f6468'),line=season==='winter'?5:season==='summer'?34:22;
  for(let k=0;k<hs.length;k++){const x=pos[k*3],z=pos[k*3+2],h=hs[k],up=Math.abs(nor.getY(k)),v=fbm(x*.06,z*.06,3);
   if(kind==='peaks'){c.copy(low).lerp(base,ss(h,2,9)).lerp(rock2,ss(1-up,.25,.6)*.7);c.multiplyScalar(.85+.3*v);c.lerp(snow,ss(h,line-3+8*(v-.5),line+5+8*(v-.5))*ss(up,.35,.7));}
   else if(kind==='dunes'){c.copy(base).multiplyScalar(.9+.2*v);if(sc.white||season==='winter')c.lerp(snow,.75*ss(up,.5,.9));}
   else{c.copy(low).lerp(base,ss(h,.5,4)).lerp(wood,ss(v,.42,.6)*ss(h,1,5)*.85);c.multiplyScalar(.88+.24*fbm(x*.2,z*.2,2));if(sc.white||season==='winter')c.lerp(snow,(season==='winter'?.82:.5)*ss(up,.6,.95));}
   cols[k*3]=c.r;cols[k*3+1]=c.g;cols[k*3+2]=c.b;}
  g.setAttribute('color',new THREE.BufferAttribute(cols,3));const m=new THREE.Mesh(g,farMat);m.frustumCulled=false;far.add(m);}
 // A campfire for the night: the moon lights the tree from behind, so a fire in front of it gives it warm light, a face, and something alive on the ground. Logs in a ring of stones, flames that lick and lean with the wind, and a light that flickers.
 const fire=new THREE.Group();fire.visible=false;
 {const log=new THREE.MeshStandardMaterial({color:'#2a1d14',roughness:1,emissive:'#ff5a1a',emissiveIntensity:.25}),stoneM=new THREE.MeshStandardMaterial({color:'#6f6a64',roughness:1,flatShading:true});
  for(let i=0;i<5;i++){const m=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,.5,7),log);m.rotation.set(0,i*1.257,1.05);m.position.set(Math.cos(i*1.257)*.07,.13,-Math.sin(i*1.257)*.07);fire.add(m);}
  for(let i=0;i<9;i++){const a=i/9*6.283,m=new THREE.Mesh(new THREE.IcosahedronGeometry(.075+.03*((i*7)%3)/2,0),stoneM);m.position.set(Math.cos(a)*.34,.03,Math.sin(a)*.34);m.scale.y=.7;m.rotation.y=i;m.receiveShadow=true;fire.add(m);}}
 const flameU={uTime:U.uTime,uLean:{value:0}},flameMat=new THREE.ShaderMaterial({uniforms:flameU,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,
  vertexShader:'uniform float uTime,uLean;varying vec2 vUv;void main(){vUv=uv;vec3 p=position;float h=uv.y*uv.y;p.x+=(sin(uTime*7.+uv.y*5.)*.05+uLean*.3)*h;p.z+=cos(uTime*5.3+uv.y*4.)*.04*h;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
  fragmentShader:glsl(`uniform float uTime;varying vec2 vUv;float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}
void main(){vec2 q=vUv;float x=abs(q.x-.5)*2.,n=n2(vec2(q.x*4.,q.y*3.-uTime*2.6))*.6+n2(vec2(q.x*9.,q.y*6.-uTime*4.))*.4,shape=1.-x/(1.02-q.y*.95)-q.y*.25,f=clamp(shape+(n-.5)*.9*(.3+q.y),0.,1.);f=smoothstep(.12,.7,f)*smoothstep(0.,.06,q.y);
 vec3 c=mix(vec3(1.,.28,.03),vec3(1.,.82,.3),smoothstep(.3,.95,f));c=mix(c,vec3(1.,.97,.8),smoothstep(.85,1.,f)*(1.-q.y));gl_FragColor=vec4(c*f*1.6,f);`)});
 for(let i=0;i<3;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(.5,.8,1,8).translate(0,.4,0),flameMat);m.rotation.y=i*1.047;m.position.y=.08;m.renderOrder=5;fire.add(m);}
 const fireLight=new THREE.PointLight('#ffa257',0,26,1.3);fireLight.position.set(0,.9,0);fire.add(fireLight);const fireGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:'#ff8a3a',transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));fireGlow.position.y=.35;fireGlow.scale.setScalar(2.4);fire.add(fireGlow);
 // Rocks, fallen leaves (or petals) under the tree, and whatever comes down through the air: leaves, petals, snow or rain.
 const land=new THREE.Group();scene.add(land);land.add(islet);land.add(fire);
 // A setting painted for the story (scene.painted: the story's reader describes it, an image service paints it). It hangs behind everything like the backdrop of a stage, a quarter-turn wide and mirrored end to end
 // so that it goes all the way round (an eighth of a turn wide: about what the window takes in, so the whole picture is seen at once). Its horizon stays near the eye's own and follows a little when the view tips down, so the
 // picture's sky is not lost. The ground is the painted ground: the real one only catches the tree's shadow. The light, the haze and the reflections take their colour from the painting.
 const BD={tMap:{value:null},uHorizon:{value:.4},uTilt:{value:0}};
 const backdrop=new THREE.Mesh(new THREE.SphereGeometry(140,48,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthTest:false,depthWrite:false,uniforms:BD,
  vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform sampler2D tMap;uniform float uHorizon,uTilt;varying vec3 vDir;void main(){float az=atan(vDir.x,-vDir.z)+.31,u=az/.7854+.5,f=fract(u*.5)*2.;u=f>1.?2.-f:f;float v=uHorizon+(vDir.y/max(1e-4,length(vDir.xz))+uTilt)/.5236;/* past its edges the picture is folded back on itself: more ground below, more sky above */v=v<0.?-v:v;v=v>1.?2.-v:v;v=clamp(v,.004,.996);gl_FragColor=vec4(texture2D(tMap,vec2(u,v)).rgb,1.);}'}));
 backdrop.renderOrder=-9;backdrop.frustumCulled=false;backdrop.visible=false;scene.add(backdrop);const PAINTED={};
 function backdropFor(url,then){if(PAINTED[url]){if(PAINTED[url].tex)then(PAINTED[url]);return;}PAINTED[url]={};texLoader.load(url,x=>{x.colorSpace=THREE.SRGBColorSpace;x.minFilter=x.magFilter=THREE.LinearFilter;x.generateMipmaps=false;
   // Read the painting: where its horizon is (the row where the middle of the picture changes most, sky to ground), and the colour of its sky, its horizon and its ground.
   const c=document.createElement('canvas'),w=c.width=96,h=c.height=64,g=c.getContext('2d',{willReadFrequently:true});g.drawImage(x.image,0,0,w,h);const d=g.getImageData(0,0,w,h).data,row=(y,x0=24,x1=72)=>{let r=0,gr=0,b=0;for(let i=x0;i<x1;i++){r+=d[(y*w+i)*4];gr+=d[(y*w+i)*4+1];b+=d[(y*w+i)*4+2];}return [r/(x1-x0),gr/(x1-x0),b/(x1-x0)];};
   let best=0,at=Math.round(h*.6);for(let y=Math.round(h*.38);y<h*.74;y++){const a=row(y-2,0,w),b=row(y+2,0,w),k=Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2]);if(k>best){best=k;at=y;}}
   const mean=(y0,y1,x0,x1)=>{let s=[0,0,0],n=0;for(let y=y0;y<y1;y++){const r=row(y,x0,x1);s=s.map((v,i)=>v+r[i]);n++;}return new THREE.Color().setRGB(s[0]/n/255,s[1]/n/255,s[2]/n/255,THREE.SRGBColorSpace);};
   const lit=x.clone();lit.mapping=THREE.EquirectangularReflectionMapping;lit.needsUpdate=true;Object.assign(PAINTED[url],{tex:x,horizonAt:best>24?1-at/h:.4,top:mean(2,12,0,w),horizon:mean(Math.max(0,at-5),at-1,0,w),ground:mean(h-12,h-2,30,66),env:pmrem.fromEquirectangular(lit).texture});then(PAINTED[url]);},undefined,()=>{delete PAINTED[url];});}
 const floor=new THREE.Mesh(ground.geometry,new THREE.ShadowMaterial({opacity:.38,fog:false}));floor.receiveShadow=true;floor.visible=false;floor.position.y=GROUND_Y;scene.add(floor);
 // A courtyard house (四合院) for a story set at home in China: a hall on the north side, wing rooms east and west, a wall and a gate to the south; grey brick, grey tile, red columns, lattice doors.
 // It is built the first time a story stands in it. Whichever side stands between the camera and the tree is left out, so the yard is always open to the eye. At night the paper windows and the lanterns are lit.
 const yard=new THREE.Group();yard.visible=false;yard.position.y=GROUND_Y;land.add(yard);let yardKit=null;let settlement=null,settlementKey='';const YARD=8;
 tiled('vendor/courtyard/paving.jpg',true,map=>tiled('vendor/courtyard/paving-normal.jpg',false,nor=>{GT.paving={map,nor};if(env.ground==='paving')dressGround();}));
 function buildYard(){
  const std=o=>hazed(new THREE.MeshStandardMaterial(o)),brickM=std({color:'#ffffff',roughness:.95}),tileM=std({color:'#5b6265',roughness:.82,side:THREE.DoubleSide,vertexColors:true}),ridgeM=std({color:'#474d50',roughness:.85}),
   woodM=std({color:'#8a2a1f',roughness:.55}),beamM=std({color:'#2c5a57',roughness:.6}),goldM=std({color:'#c9a24a',roughness:.45,metalness:.3}),stoneM=std({color:'#b4b1a6',roughness:.95}),vatM=std({color:'#3a2a20',roughness:.3,side:THREE.DoubleSide}),
   lanternM=std({color:'#c4261d',roughness:.6,emissive:'#ff3a1c',emissiveIntensity:.12}),outM=std({color:'#8f8a7d',roughness:1});
  tiled('vendor/courtyard/brick.jpg',true,x=>{brickM.map=x;brickM.needsUpdate=true;});tiled('vendor/courtyard/brick-normal.jpg',false,x=>{brickM.normalMap=x;brickM.needsUpdate=true;});if(GT.earth){outM.map=GT.earth.map;outM.normalMap=GT.earth.nor;}
  // Paper sits behind actual joinery. Shadows and grazing views reveal the
  // depth of the lattice, door panels, sill and surrounding masonry.
  const paperM=std({color:'#e6d8b8',emissive:'#ffb060',emissiveIntensity:0,roughness:.9}),recessM=std({color:'#29231f',roughness:1}),panelM=std({color:'#68231c',roughness:.78}),endgrainM=std({color:'#65503a',roughness:.9});
  const shade=m=>{m.castShadow=m.receiveShadow=true;return m;},put=(g,m,x,y,z)=>{m.position.set(x,y,z);g.add(m);return m;};
  // Repeated construction pieces are instanced per building/roof so the
  // courtyard can retain its side-by-side visibility controls cheaply.
  const detailBoxGeo=new THREE.BoxGeometry(1,1,1),detailRoundGeo=new THREE.CylinderGeometry(1,1,1,10),detailCapsGeo=new THREE.CircleGeometry(1,12,0,Math.PI),detailBatches=new WeakMap(),detailMatrix=new THREE.Matrix4(),detailQuat=new THREE.Quaternion(),detailEuler=new THREE.Euler(),detailUp=new THREE.Vector3(0,1,0);
  function detail(g,geo,mat,position,scale,rotation){let groups=detailBatches.get(g);if(!groups){groups=[];detailBatches.set(g,groups);}let batch=groups.find(b=>b.geo===geo&&b.mat===mat);if(!batch){batch={geo,mat,matrices:[]};groups.push(batch);}if(rotation?.isQuaternion)detailQuat.copy(rotation);else detailQuat.setFromEuler(detailEuler.set(...(rotation||[0,0,0])));detailMatrix.compose(new THREE.Vector3(...position),detailQuat,new THREE.Vector3(...scale));batch.matrices.push(detailMatrix.clone());}
  const block=(g,w,h,d,mat,x,y,z,rotation)=>detail(g,detailBoxGeo,mat,[x,y,z],[w,h,d],rotation),round=(g,r,h,mat,x,y,z)=>detail(g,detailRoundGeo,mat,[x,y,z],[r,h,r]);
  const timber=(g,a,b,r,mat=woodM)=>{const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),delta=to.clone().sub(from),q=new THREE.Quaternion().setFromUnitVectors(detailUp,delta.clone().normalize());detail(g,detailRoundGeo,mat,from.add(to).multiplyScalar(.5).toArray(),[r,delta.length(),r],q);};
  function finishDetails(g){const groups=detailBatches.get(g)||[];let count=0;for(const b of groups){const mesh=shade(new THREE.InstancedMesh(b.geo,b.mat,b.matrices.length));b.matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.userData.construction=true;g.add(mesh);count+=b.matrices.length;}g.userData.constructionPieces=count;detailBatches.delete(g);}
  // A box of masonry whose bricks keep their size whatever the size of the wall.
  const wall=(w,h,d,mat=brickM)=>{const g=new THREE.BoxGeometry(w,h,d),uv=g.attributes.uv,dims=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let i=0;i<24;i++)uv.setXY(i,uv.getX(i)*dims[i>>2][0]/2,uv.getY(i)*dims[i>>2][1]/2);return shade(new THREE.Mesh(g,mat));};
  // A tiled roof slope: rows of round cover tiles with pans between, sagging a little toward the eave as these roofs do. The ridge is at z = 0 and the eave at z = run.
  const sag=t=>.55*t+.45*t*t,PITCH=.24,rnd=seeded('yard');
  const slope=(len,run,rise,S=8)=>{const n=Math.max(2,Math.round(len/PITCH)),cols=n*S,rows=S<8?3:Math.max(3,Math.round(Math.hypot(run,rise)/.3)),pos=[],col=[],idx=[],tone=Array.from({length:n+1},()=>.84+.3*rnd());
    for(let j=0;j<=rows;j++){const t=j/rows,y=rise*sag(1-t),z=run*t;for(let i=0;i<=cols;i++){const u=i/S,dx=(u-Math.round(u))*PITCH,r=.07,a=Math.abs(dx),h=a<r?.8*Math.sqrt(r*r-a*a):-.028*Math.sin((a-r)/(PITCH/2-r)*Math.PI/2),k=tone[Math.round(u)]*(a<r?1:.8)*(.93+.07*(j%2));pos.push(-len/2+u*PITCH*len/(n*PITCH),y+h,z);col.push(k,k,k);}}
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const k=j*(cols+1)+i;idx.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return g;};
  const roof=(len,run,rise,fascia=true,S=8)=>{const g=new THREE.Group(),a=shade(new THREE.Mesh(slope(len,run,rise,S),tileM)),b=shade(new THREE.Mesh(slope(len,run,rise,S),tileM));b.rotation.y=Math.PI;g.add(a,b);const big=rise>1;
    // The ridge has a bedding course and a rounded cover, not a single bar.
    block(g,len+.08,big?.19:.11,big?.25:.16,ridgeM,0,rise+.035,0);
    detail(g,detailRoundGeo,ridgeM,[0,rise+(big?.16:.09),0],[big?.11:.07,len+.13,big?.11:.07],[0,0,Math.PI/2]);
    if(big&&fascia){const shape=new THREE.Shape();shape.moveTo(-.32,0);shape.quadraticCurveTo(.08,.05,.17,.18);shape.quadraticCurveTo(.25,.31,.19,.46);shape.quadraticCurveTo(.43,.28,.36,.07);shape.lineTo(.23,-.1);shape.lineTo(-.32,-.1);shape.closePath();const finial=new THREE.ExtrudeGeometry(shape,{depth:.16,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.018,bevelThickness:.018});finial.translate(0,0,-.08);for(const side of [-1,1]){const end=shade(new THREE.Mesh(finial,ridgeM));end.scale.x=side;put(g,end,side*(len/2-.2),rise+.1,0);}}
    if(fascia){const n=Math.max(2,Math.round(len/PITCH));for(const side of [-1,1]){
      block(g,len-.06,.16,.12,woodM,0,-.13,side*(run-.12));block(g,len+.02,.055,.2,ridgeM,0,-.025,side*(run-.03));
      // A dark underside gives the tile covering real thickness at the eave.
      const underside=shade(new THREE.Mesh(slope(len-.04,run-.07,rise,4),endgrainM));underside.position.y=-.105;underside.rotation.y=side<0?Math.PI:0;g.add(underside);
      for(let i=0;i<=n;i++){const x=-len/2+i*len/n;detail(g,detailCapsGeo,ridgeM,[x,.012,side*(run+.012)],[.074,.074,1],[0,side<0?Math.PI:0,0]);}
      for(let x=-len/2+.24;x<len/2-.1;x+=PITCH*2){const inner=run-.68,t=inner/run;timber(g,[x,rise*sag(1-t)-.17,side*inner],[x,-.16,side*(run-.05)],.052,endgrainM);}
      // Verge pieces follow the curved gable edge rather than floating above it.
      for(const edge of [-1,1])for(let j=0;j<8;j++){const t0=j/8,t1=(j+1)/8;timber(g,[edge*(len/2-.025),rise*sag(1-t0)+.015,side*run*t0],[edge*(len/2-.025),rise*sag(1-t1)+.015,side*run*t1],.07,ridgeM);}
    }}finishDetails(g);g.userData.architecture='tiled-roof';return g;};
  // A wall with a tiled coping.
  const coped=(len,h)=>{const g=new THREE.Group();put(g,wall(len,h,.34),0,h/2,0);put(g,roof(len+.1,.34,.16,false),0,h,0);return g;};
  // A house: its front wall stands on z = 0 and faces +z, a porch of columns in front of it, brick gables at the ends, a platform of stone under it all.
  const bracketShape=new THREE.Shape();bracketShape.moveTo(0,0);bracketShape.lineTo(.48,0);bracketShape.quadraticCurveTo(.37,-.07,.3,-.12);bracketShape.quadraticCurveTo(.12,-.3,0,-.34);bracketShape.closePath();const bracketGeos={};for(const side of [-1,1]){const shape=new THREE.Shape(bracketShape.getPoints(8).map(p=>new THREE.Vector2(p.x*side,p.y))),geo=new THREE.ExtrudeGeometry(shape,{depth:.12,bevelEnabled:false});geo.translate(0,0,-.06);bracketGeos[side]=geo;}
  const house=({w,d,eave,rise,bays,porch,lanterns})=>{const g=new THREE.Group(),y0=.4,over=.6,D=d+porch,z0=(porch-d)/2,run=D/2+over,top=y0+eave,bw=(w-.7)/bays;g.lit=[];g.userData.architecture='courtyard-house';g.userData.openings=[];
   // A stone platform with a projecting base, individual facing stones and a
   // coping course. Treads rise to its surface, with nosings that cast shadows.
   block(g,w+.66,.08,D+.54,stoneM,0,.04,z0);block(g,w+.48,.25,D+.38,recessM,0,.205,z0);block(g,w+.62,.08,D+.52,stoneM,0,.36,z0);
   const courses=Math.ceil((w+.5)/.92),unit=(w+.5)/courses;for(const side of [-1,1])for(let i=0;i<courses;i++)block(g,unit-.018,.24,.12,stoneM,-(w+.5)/2+(i+.5)*unit,.205,z0+side*(D/2+.16));
   const sideCourses=Math.ceil((D+.38)/.92),sideUnit=(D+.38)/sideCourses;for(const side of [-1,1])for(let i=0;i<sideCourses;i++)block(g,.12,.24,sideUnit-.018,stoneM,side*(w/2+.18),.205,z0-(D+.38)/2+(i+.5)*sideUnit);
   for(let step=0;step<3;step++){const h=.1*(3-step),z=porch+.36+step*.31;for(let i=0;i<4;i++){const x=(i-1.5)*.61;block(g,.595,h,.35,stoneM,x,h/2,z);block(g,.602,.035,.38,stoneM,x,h-.012,z+.015);}}
   put(g,wall(w,eave,.3),0,y0+eave/2,-d+.15);put(g,roof(w+.36,run,rise),0,top,z0);
   // Recessed wall courses and projecting gable feet make the masonry read as
   // a load-bearing enclosure behind the light timber porch.
   block(g,w+.08,.16,.36,stoneM,0,y0+.08,-d+.15);block(g,w+.12,.1,.4,ridgeM,0,top-.06,-d+.15);
   {const s=new THREE.Shape(),N=10;s.moveTo(-D/2,0);s.lineTo(D/2,0);for(let i=0;i<=N;i++){const x=D/2-D*i/N;s.lineTo(x,eave+rise*sag(1-Math.abs(x)/run)-.05);}const geo=new THREE.ExtrudeGeometry(s,{depth:.34,bevelEnabled:false}),uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/2,uv.getY(i)/2);geo.rotateY(Math.PI/2);
    for(const sx of [-1,1]){put(g,shade(new THREE.Mesh(geo,brickM)),sx*(w/2-.17)-.17,y0,z0);block(g,.42,.18,D,stoneM,sx*(w/2-.17),y0+.09,z0);block(g,.42,.11,D+.04,ridgeM,sx*(w/2-.17),top-.1,z0);}}
   for(let i=0;i<=bays;i++){const x=-w/2+.35+i*bw;block(g,.16,eave,.22,woodM,x,y0+eave/2,.01);
    if(porch>0){const z=porch-.25;round(g,.22,.09,stoneM,x,y0+.045,z);round(g,.18,.1,stoneM,x,y0+.14,z);round(g,.13,eave-.31,woodM,x,y0+.19+(eave-.31)/2,z);
     block(g,.29,.12,.29,woodM,x,top-.23,z);block(g,.45,.1,.35,beamM,x,top-.12,z);block(g,.16,.18,porch+.14,beamM,x,top-.09,porch/2-.14);
     for(const side of [-1,1]){if(i===0&&side<0||i===bays&&side>0)continue;detail(g,bracketGeos[side],woodM,[x,top-.3,z],[1,1,1]);}}}
   block(g,w-.7,.42,.26,beamM,0,top-.21,0);block(g,w-.6,.055,.3,woodM,0,top-.445,.01);
   if(porch>0){block(g,w-.5,.3,.24,beamM,0,top-.15,porch-.25);block(g,w-.5,.04,.27,goldM,0,top-.32,porch-.25);}
   for(let i=0;i<bays;i++){const x=-w/2+.35+(i+.5)*bw,door=i===(bays-1)/2,sill=door?0:.95,h=eave-.42-sill,W=bw-.16,y=y0+sill,leaves=Math.max(2,Math.round(W/.62)),lw=W/leaves;
    // A deep reveal surrounds each opening; the paper is behind its frames.
    block(g,W,h,.055,recessM,x,y+h/2,-.2);block(g,.075,h+.03,.28,woodM,x-W/2+.035,y+h/2,-.045);block(g,.075,h+.03,.28,woodM,x+W/2-.035,y+h/2,-.045);
    block(g,W+.08,.09,.32,woodM,x,y+h-.025,-.035);block(g,W+.14,.095,.42,door?stoneM:ridgeM,x,y+.02,.035);
    if(sill){put(g,wall(W,sill,.28),x,y0+sill/2,-.04);block(g,W+.18,.1,.44,stoneM,x,y+.01,.03);block(g,W,.065,.31,ridgeM,x,y0+.08,-.025);}
    const skirt=door?Math.min(.68,h*.27):0,paperBottom=y+skirt+.09,paperTop=y+h-.1,paperH=paperTop-paperBottom;
    for(let leaf=0;leaf<leaves;leaf++){const cx=x-W/2+(leaf+.5)*lw,pw=lw-.075;block(g,pw,paperH,.018,paperM,cx,paperBottom+paperH/2,-.12);
     // Stiles, rails, the lower relief panel and a narrow real lattice all
     // stand proud of the paper and cast their own shadows upon it.
     for(const side of [-1,1])block(g,.038,h-.06,.08,woodM,cx+side*(lw/2-.024),y+h/2,-.055);
     for(const yy of [paperBottom-.025,paperTop+.018])block(g,lw-.03,.045,.085,woodM,cx,yy,-.05);
     if(door){block(g,pw,skirt-.09,.065,panelM,cx,y+skirt/2+.02,-.085);for(const side of [-1,1]){block(g,.025,skirt-.18,.025,woodM,cx+side*(pw/2-.06),y+skirt/2+.02,-.04);block(g,pw-.1,.025,.025,woodM,cx,y+skirt/2+.02+side*(skirt-.18)/2,-.04);}if(leaf===leaves/2-1||leaf===leaves/2)round(g,.018,.095,goldM,cx+(leaf<leaves/2?.16:-.16),y+skirt+.22,.015);}
     for(let col=1;col<3;col++)block(g,.017,paperH,.035,woodM,cx-pw/2+col*pw/3,paperBottom+paperH/2,-.068);
     const rows=Math.max(4,Math.round(paperH/.22));for(let row=1;row<rows;row++)block(g,pw,.018,.035,woodM,cx,paperBottom+row*paperH/rows,-.068);
    }g.userData.openings.push({kind:door?'door':'window',width:W,height:h,reveal:.28,panels:leaves});}
   if(lanterns)for(const sx of [-1,1]){const l=new THREE.Group(),body=new THREE.Mesh(new THREE.SphereGeometry(.26,20,14),lanternM);body.scale.y=.86;l.add(body);for(const sy of [-1,1])put(l,new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,.05,14),goldM),0,sy*.22,0);
     put(l,new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,.3,5),goldM),0,.39,0);put(l,new THREE.Mesh(new THREE.CylinderGeometry(.03,.012,.3,7),lanternM),0,-.4,0);const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:'#ff7a3a',transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));glow.scale.setScalar(1.7);l.add(glow);g.lit.push(glow);put(g,l,sx*(bw/2+.02),top-.3-.54,porch-.25);}
   finishDetails(g);return g;};
  const sides={n:new THREE.Group(),s:new THREE.Group(),e:new THREE.Group(),w:new THREE.Group()},H=YARD,glows=[];yard.add(sides.n,sides.s,sides.e,sides.w);
  const hall=house({w:12.6,d:4.4,eave:3.3,rise:2.1,bays:5,porch:1.3,lanterns:true});put(sides.n,hall,0,0,-H-1.3);glows.push(...hall.lit);for(const sx of [-1,1])put(sides.n,coped(5.9,2.7),sx*9.25,0,-H-1.6);
  const lamp=new THREE.PointLight('#ffb070',0,24,1.3);put(sides.n,lamp,0,2.6,-H+.4);
  for(const [key,sx] of [['w',-1],['e',1]]){const wing=house({w:9,d:3.4,eave:2.8,rise:1.6,bays:3,porch:.9});wing.rotation.y=-sx*Math.PI/2;put(sides[key],wing,sx*(H+.9),0,0);
   for(const [z,len] of [[6.5,4.2],[-7.1,5.2]]){const c=coped(len,2.7);c.rotation.y=Math.PI/2;put(sides[key],c,sx*(H+1.2),0,z);}}
  for(const sx of [-1,1]){put(sides.s,coped(10.6,2.7),sx*6.7,0,H+.45);put(sides.s,wall(.6,3.2,.7),sx*1.4,1.6,H+.45);const leaf=new THREE.Group();put(leaf,shade(new THREE.Mesh(new THREE.BoxGeometry(1.05,2.5,.07),woodM)),-sx*.52,1.25,0);put(leaf,new THREE.Mesh(new THREE.SphereGeometry(.05,10,8),goldM),-sx*.9,1.25,-.05);leaf.rotation.y=sx*1.15;put(sides.s,leaf,sx*1.08,.06,H+.3);}
  put(sides.s,roof(3.8,.85,.55),0,3.2,H+.45);put(sides.s,wall(2.2,.06,.5,stoneM),0,.03,H+.45);
  // The neighbours: the roofs of the lanes around, so the house stands in a town and not alone in a field. They go with the side they stand on.
  {const lane=(key,x,z,w,turn)=>{const g=new THREE.Group(),h=2.5+rnd()*.6,d=3.6+rnd()*1.2;put(g,wall(w,h,d),0,h/2,0);put(g,roof(w+.4,d/2+.45,1.3+rnd()*.5,false,4),0,h,0);g.rotation.y=turn;put(sides[key],g,x,0,z);};
   for(const z of [-19,-27,-35.5,-44])for(let x=-46+rnd()*3;x<44;){const w=6.5+rnd()*5;lane('n',x+w/2,z+rnd()*1.2,w,0);x+=w+.5+rnd()*2.2;}
   for(const z of [14.5,23])for(let x=-40+rnd()*3;x<38;){const w=6.5+rnd()*5;lane('s',x+w/2,z+rnd()*1.2,w,0);x+=w+.5+rnd()*2.2;}
   for(const [key,sx] of [['w',-1],['e',1]])for(const x of [17.5,25.5,34,42.5])for(let z=-13+rnd()*2;z<9;){const w=6+rnd()*4.5;lane(key,sx*(x+rnd()),z+w/2,w,Math.PI/2);z+=w+.5+rnd()*2;}}
  // What a family keeps in its yard: a stone table with drum stools, and a glazed vat of water.
  {const t=new THREE.Group(),drum=new THREE.LatheGeometry([[0,0],[.16,0],[.21,.12],[.22,.24],[.2,.38],[.15,.44],[0,.44]].map(p=>new THREE.Vector2(...p)),20);put(t,shade(new THREE.Mesh(new THREE.CylinderGeometry(.58,.58,.08,36),stoneM)),0,.74,0);put(t,shade(new THREE.Mesh(new THREE.CylinderGeometry(.16,.24,.7,18),stoneM)),0,.35,0);
   for(let i=0;i<4;i++)put(t,shade(new THREE.Mesh(drum,stoneM)),Math.cos(i*1.571+.5)*.98,0,Math.sin(i*1.571+.5)*.98);put(yard,t,-4.7,0,-4.3);
   const vat=new THREE.Group();put(vat,shade(new THREE.Mesh(new THREE.LatheGeometry([[0,.02],[.3,.02],[.48,.2],[.56,.46],[.52,.7],[.44,.82],[.49,.87],[.45,.89],[.4,.82]].map(p=>new THREE.Vector2(...p)),36),vatM)),0,0,0);const pool=new THREE.Mesh(new THREE.CircleGeometry(.47,32).rotateX(-Math.PI/2),std({color:'#27343a',roughness:.08,metalness:.2}));put(vat,pool,0,.72,0);put(yard,vat,4.9,0,-5.6);}
  // Beyond the walls the ground is open country again.
  {const s=new THREE.Shape();s.absarc(0,0,84,0,Math.PI*2,false);const hole=new THREE.Path();hole.moveTo(-12.4,-8.8);hole.lineTo(-12.4,14);hole.lineTo(12.4,14);hole.lineTo(12.4,-8.8);hole.closePath();s.holes.push(hole);const g=new THREE.ShapeGeometry(s,48).rotateX(-Math.PI/2),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/3.2,uv.getY(i)/3.2);const m=new THREE.Mesh(g,outM);m.receiveShadow=true;put(yard,m,0,.02,0);}
  const snowTile=new THREE.Color('#e9eef0'),tile0=new THREE.Color('#5b6265');
  return {sides,dress(sc,snowy,open){const night=!!sc.stars,dusk=night?1:sc.dim<.6?.55:0;paperM.emissiveIntensity=1.35*dusk;lanternM.emissiveIntensity=.12+2.4*dusk;lamp.intensity=30*dusk;for(const g of glows)g.material.opacity=.5*dusk;tileM.color.copy(tile0).lerp(snowTile,snowy===1?.86:snowy*.7);outM.color.set('#8f8a7d').lerp(open,.3);if(GT.earth&&!outM.map){outM.map=GT.earth.map;outM.normalMap=GT.earth.nor;outM.needsUpdate=true;}},
   // Leave out the side the camera looks in through.
   open(p){const k=H-.6;sides.n.visible=p.z>-k;sides.s.visible=p.z<k;sides.w.visible=p.x>-k;sides.e.visible=p.x<k;}};}
 // The set: what the story names, built from the kit of parts (setkit.js) and stood around the tree in the same light and the same air.
 let stageSet=null;const setKit=()=>{if(!stageSet){stageSet=makeSet({hazed,glowTex,seeded});stageSet.group.position.y=GROUND_Y;land.add(stageSet.group);}return stageSet;};
 function setGroundAt(x,z){const pl=env.pl||{},r=Math.hypot(x,z);if(pl.urban)return {height:.15,land:Math.abs(x)<105&&Math.abs(z)<105};if(pl.isle&&r<30){const q=r/isleR(Math.atan2(z,x),pl.isle),height=isleH(q)+(q>.3?(fbm(x*.9,z*.9,3)-.5)*.05:0);return {height,land:q<1.4&&height>-.045};}
  const flat=!pl.isle&&Math.hypot(x,z-(pl.sea?72:0))<80,h=r>=30?terrainHeight(x,z,r)-.05:-1.6,height=flat?Math.max(0,h):h;return {height,land:height>-.045};}
 function placeSet(){const pl=env.pl||{},list=env.painted?[]:env.set||[];if(!list.length&&!stageSet)return;setKit().set(list,{isle:pl.isle?pl.isle*SHORE:0,sea:!!pl.sea,built:!!pl.built,reach:env.reach||2.5,terrainKey:env.place,architecture:env.architecture,architectureSeed:env.picture,groundAt:setGroundAt});stageSet.dress(env.sc);}
 const rockGeo=(()=>{const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const k=.78+.4*Math.abs(Math.sin(p.getX(i)*5.1+p.getY(i)*3.7+p.getZ(i)*4.3));p.setXYZ(i,p.getX(i)*k,Math.max(-.25,p.getY(i)*k*.7),p.getZ(i)*k);}g.computeVertexNormals();return g;})();
 const rocks=new THREE.InstancedMesh(rockGeo,new THREE.MeshStandardMaterial({roughness:.95,flatShading:true}),48);rocks.castShadow=rocks.receiveShadow=true;rocks.frustumCulled=false;land.add(rocks);
 const litter=new THREE.InstancedMesh(foliageGeo,new THREE.MeshLambertMaterial({side:THREE.DoubleSide}),700);litter.receiveShadow=true;litter.frustumCulled=false;litter.count=0;land.add(litter);
 const A={uTime:U.uTime,uFall:{value:1},uDrift:{value:0},uSize:{value:40},uPixel:P.uPixel,uTop:{value:6},uFloor:{value:GROUND_Y},uRad:{value:3},uWide:{value:0},uKind:{value:0},uOpacity:{value:1},uSlant:{value:0},uA:{value:new THREE.Color()},uB:{value:new THREE.Color()},uC:{value:new THREE.Color()}};
 const falling=(()=>{const n=compact?700:1700,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(n*3),3));g.setAttribute('aSeed',new THREE.Float32BufferAttribute(Float32Array.from({length:n*4},Math.random),4));
  const pts=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:A,transparent:true,depthWrite:false,
   vertexShader:`attribute vec4 aSeed;uniform float uTime,uFall,uDrift,uSize,uPixel,uTop,uFloor,uRad,uWide;uniform vec3 uA,uB,uC;varying float vFade,vSpin;varying vec3 vCol;
void main(){float y0=mix(uFloor+(uTop-uFloor)*(.4+.6*aSeed.y),uTop,uWide),span=y0-uFloor,t=fract(uTime*uFall*(.7+.6*aSeed.w)/span+aSeed.x*17.),fallen=t*span,ang=aSeed.y*37.7;
 vec2 xz=mix(vec2(cos(ang),sin(ang))*uRad*sqrt(aSeed.z),(vec2(fract(aSeed.z*7.3),aSeed.y)-.5)*vec2(30.,24.),uWide);
 xz.x+=uDrift*fallen*(.6+.8*aSeed.w)+sin(uTime*(.9+aSeed.w)+aSeed.x*40.)*.3*(1.-.8*uWide);xz.y+=cos(uTime*(.7+aSeed.z)+aSeed.y*30.)*.25*(1.-.8*uWide);
 vec4 mv=modelViewMatrix*vec4(xz.x,y0-fallen,xz.y,1.);gl_Position=projectionMatrix*mv;gl_PointSize=uSize*uPixel*(.6+.8*aSeed.w)/max(.5,-mv.z);
 vFade=smoothstep(0.,.08,t)*smoothstep(1.,.93,t);vSpin=aSeed.x*6.28+uTime*(1.5+2.*aSeed.z);vCol=aSeed.x<.34?uA:aSeed.x<.67?uB:uC;}`,
   fragmentShader:glsl(`uniform float uKind,uOpacity,uSlant;varying float vFade,vSpin;varying vec3 vCol;void main(){vec2 q=gl_PointCoord*2.-1.;float a;
 if(uKind<.5){float c=cos(vSpin),s=sin(vSpin);vec2 r=vec2(c*q.x-s*q.y,s*q.x+c*q.y);r.y/=.28+.5*abs(sin(vSpin*.7));a=smoothstep(1.,.75,length(r));}
 else if(uKind<1.5)a=smoothstep(1.,.1,length(q))*.9;else a=smoothstep(.1,0.,abs(q.x+q.y*uSlant))*smoothstep(1.,.2,abs(q.y));
 a*=vFade*uOpacity;if(a<.02)discard;gl_FragColor=vec4(vCol,a);`)}));pts.frustumCulled=false;pts.renderOrder=3;pts.visible=false;return pts;})();scene.add(falling);
 // Sow the grass for a place and a season: how thick, how far out, in what colours, and only where there is land.
 function sow(dens,tones,onLand,reach=12.5,clumps=false){const cols=tones.map(c=>new THREE.Color(c)),n=Math.round(count*Math.min(1,dens)),tuft=[];let k=0;
  for(let i=0;i<n;i++){let r=1.62+reach*Math.random()**1.55,a=Math.random()*Math.PI*2,x=Math.cos(a)*r,z=Math.sin(a)*r;if(clumps){if(i%34===0)tuft[0]=[x,z];const d=.3*Math.random()**.7,b=Math.random()*6.28;x=tuft[0][0]+Math.cos(b)*d;z=tuft[0][1]+Math.sin(b)*d;r=Math.hypot(x,z);if(r<1.7)continue;}if(!onLand(x,z))continue;const h=(.1+Math.random()**1.4*.28)*(.55+.9*THREE.MathUtils.smoothstep(r,1.8,6));e.set((Math.random()-.5)*.35,Math.random()*Math.PI,(Math.random()-.5)*.35);
   m4.compose(new THREE.Vector3(x,GROUND_Y,z),q.setFromEuler(e),new THREE.Vector3(.035+Math.random()*.03,h,1));grass.setMatrixAt(k,m4);grass.setColorAt(k,col.copy(cols[i%cols.length]).multiplyScalar(.85+Math.random()*.3));k++;}
  grass.count=k;grass.instanceMatrix.needsUpdate=true;grass.instanceColor.needsUpdate=true;lawnR.forEach((_,i)=>lawn.setColorAt(i,col.copy(cols[i%cols.length]).multiplyScalar(.85+Math.random()*.3)));lawn.instanceColor.needsUpdate=true;}
 let env={key:'',place:'meadow',season:'summer',sky:'clear',lawn:1,sc:SKY.clear,flash:0,nextFlash:6};
 function setScene(s){const painted=s.painted||'',pl0=PLACE[s.place]||PLACE.meadow,pl=painted?{ground:pl0.ground,grass:0,dry:pl0.dry,painted:true}:pl0,sc=SKY[s.sky]||SKY.clear,season=s.season,snowy=season==='winter'?1:sc.white||0,sea=!!pl.sea,isle=pl.isle||0;env={...env,key:s.place+s.season+s.sky+painted+(s.architecture||'')+JSON.stringify(s.set||''),set:s.set||[],painted,place:s.place,architecture:s.architecture||(/europe|paris|london|berlin|prague|vienna|amsterdam|rome|欧洲|巴黎|伦敦|柏林|布拉格|维也纳/i.test(s.picture||'')?'european':'contemporary'),picture:s.picture||'',season,sky:s.sky,sc,pl,snowy,flash:0};
  // Sky and light.
  K.uTop.value.set(sc.top);horizon.set(sc.horizon);scene.fog.color.copy(horizon);K.uSun.value.set(sc.sun);sunDir.set(...sc.dir).normalize();K.uCloud.value=sc.cloud;K.uCloudCol.value.set(sc.cloudCol);K.uStars.value=sc.stars||0;K.uDisc.value=sc.disc?1:.55;
  sun.color.set(sc.light);sun.intensity=sc.sunI;hemi.intensity=sc.hemi;hemi.color.set(sc.stars?'#8fa3d6':sc.amb||'#f8f5ec');hemi.groundColor.set(sc.stars?'#5a6688':'#8a977a');for(const m of [ground.material,islet.material])m.normalScale.setScalar(sc.stars?.35:1);renderer.toneMappingExposure=sc.exp;env.haze=sc.haze;
  // Ground, grass and rocks.
  const groundCol=new THREE.Color(pl.ground),open=new THREE.Color(PLACE.meadow.ground);for(const c of pl.built||pl.urban?[open]:[groundCol])if(!pl.dry){if(season==='spring')c.lerp(new THREE.Color('#8fa56f'),.6);if(season==='autumn')c.lerp(new THREE.Color('#a39a6a'),.6);}if(snowy)for(const c of [groundCol,open])c.lerp(new THREE.Color('#eef1f1'),snowy===1?.94:snowy);
  ground.visible=!isle;ground.position.z=sea?72:0;env.ground=snowy===1?'snow':pl.built||pl.urban?'paving':pl.dry?'sand':s.place==='mountain'?'rock':'earth';{const bright=groundCol.clone().multiplyScalar(sc.stars?.5:sc.dim<.8?.95:1.18);ground.material.color.copy(bright);}inset.material.color.set(snowy===1?'#eef1f1':C.inset);mound.material.color.copy(pl.built&&snowy!==1?new THREE.Color('#6f6250').multiplyScalar(sc.stars?.5:1):ground.material.color);
  env.pl=pl;if(!painted&&pl.far)horizonLine(pl.far,pl.farCol,sc,season,sea,!!isle,groundCol);else terrainHeight=()=>0;placeSet();const clear=(x,z)=>!stageSet||!stageSet.covers(x,z);
  const onLand0=isle?(x,z)=>Math.hypot(x,z)<isleR(Math.atan2(z,x),isle)*SHORE-.3:sea?(x,z)=>Math.hypot(x,z-72)<79.2:()=>true,onLand=(x,z)=>onLand0(x,z)&&clear(x,z),tones=snowy===1?TURF.winter:pl.dry?TURF.dry:TURF[season]||TURF.summer;env.lawn=pl.urban?0:painted?.2:snowy===1?.3:pl.dry?.25:pl.built?.55:1;
  env.sow=[painted||pl.urban?0:pl.dry?Math.max(pl.grass,.1):pl.grass*(snowy===1?.2:season==='autumn'?.85:1),tones,onLand,isle?isle*.8:pl.built?5.6:painted?6.5:12.5,!!pl.dry||snowy===1||!!pl.built];sow(...env.sow);grassMat.color.set(sc.stars?'#c9d4f0':sc.dim<.6?'#b4c2ba':sc.dim<.8?'#cfd8d2':'#ffffff');canopyMat.color.set(sc.stars?'#ffffff':sc.dim<.6?'#d0d8d3':sc.dim<.8?'#e4e9e5':'#ffffff');env.tint=sc.dim<.8;
  {const rand=seeded('rocks:'+s.place),tone=new THREE.Color(pl.rock||'#888');let k=0;for(let i=0;i<(pl.rocks||0);i++){const r=isle?isle*(SHORE-.12)+rand()*isle*.1:2.4+rand()**1.3*13,a=rand()*6.28,x=Math.cos(a)*r,z=Math.sin(a)*r,sz=(.12+rand()**2*.55)*(isle?.6:1);if(!onLand(x,z))continue;
    e.set(rand()*.5,rand()*6.28,rand()*.5);m4.compose(new THREE.Vector3(x,GROUND_Y+sz*.12,z),q.setFromEuler(e),new THREE.Vector3(sz*(.8+rand()*.7),sz*(.5+rand()*.5),sz*(.8+rand()*.6)));rocks.setMatrixAt(k,m4);rocks.setColorAt(k,col.copy(tone).multiplyScalar(.8+rand()*.35).lerp(new THREE.Color('#f2f4f4'),snowy===1?.45:0));k++;}
   rocks.count=k;rocks.instanceMatrix.needsUpdate=true;if(rocks.instanceColor)rocks.instanceColor.needsUpdate=true;}
  // The islet, and the ground's texture.
  islet.visible=!!isle;if(isle)buildIsle(isle,groundCol.clone().multiplyScalar(1.18),snowy);dressGround();
  // Water and the far ground.
  water.visible=!!(isle||sea);W.uLand.value.set(0,sea?72:0,isle||80);W.uMirror.value=mirror&&isle?1:mirror&&sea?.35:0;W.uWave.value=sea?1.5:sc.hard?1.4:sc.fall==='rain'?1:.5;W.uFoam.value=sea?1:0;W.uDim.value=sc.dim;
  W.uDeep.value.set(sea?'#2f7f8c':'#3a5f6a');if(snowy===1&&isle)W.uDeep.value.set('#6f858c');W.uSky.value.set(sc.top).lerp(horizon,sea?.1:.25);W.uHorizon.value.copy(horizon);
  far.visible=!painted&&!!pl.far;
  backdrop.visible=false;floor.visible=!!painted;if(painted)ground.visible=false;
  fire.visible=!!sc.fire&&!pl.built&&!pl.urban&&!painted&&!env.set.length;yard.visible=!!pl.built;if(pl.built){yardKit||(yardKit=buildYard());yardKit.dress(sc,snowy,open.clone().multiplyScalar(sc.stars?.5:sc.dim<.8?.95:1.18));}const districtKey=pl.urban?pl.urban+':'+env.architecture:'';if(districtKey!==settlementKey){if(settlement){land.remove(settlement.g);settlement.dispose();settlement=null;}settlementKey=districtKey;if(districtKey){settlement=buildSettlement(pl.urban,env.architecture,{hazed,seeded,glowTex,groundTextures:GT,compact});settlement.g.position.y=GROUND_Y;land.add(settlement.g);}}if(settlement){settlement.g.visible=!painted;settlement.dress(sc,snowy);}scene.environmentIntensity=.3;
  // What comes down: rain or snow from the sky, else leaves in autumn and petals in spring (their colours are the tree's own, set when it is built).
  const fall=sc.fall||(season==='autumn'?'leaves':season==='spring'?'petals':null);env.fall=fall;falling.visible=!!fall&&!calm;
  if(fall==='rain'){Object.assign(env,{n:sc.hard?1700:1000});A.uKind.value=2;A.uFall.value=sc.hard?13:10;A.uSize.value=sc.hard?150:120;A.uWide.value=1;A.uOpacity.value=sc.hard?.5:.36;for(const u of [A.uA,A.uB,A.uC])u.value.set('#dfe8ee');}
  else if(fall==='snow'){env.n=1200;A.uKind.value=1;A.uFall.value=.9;A.uSize.value=30;A.uWide.value=1;A.uOpacity.value=.9;for(const u of [A.uA,A.uB,A.uC])u.value.set('#ffffff');}
  else if(fall){env.n=fall==='leaves'?70:110;A.uKind.value=0;A.uFall.value=fall==='leaves'?.6:.42;A.uSize.value=fall==='leaves'?64:40;A.uWide.value=0;A.uOpacity.value=1;}
  falling.geometry.setDrawRange(0,Math.min(env.n||0,compact?700:1700));
  K.uHasSky.value=0;hazeU.uHaze.value.copy(horizon);W.uSunCol.value.set(sc.light).multiplyScalar(sc.stars?.5:sc.sunI/2.6*(sc.cloud>=.9?.15:1));hazeU.uHazeFar.value=45+255*sc.haze;
  if(painted)backdropFor(painted,k=>{if(env.painted!==painted)return;BD.tMap.value=k.tex;BD.uHorizon.value=k.horizonAt;backdrop.visible=true;horizon.copy(k.horizon);hazeU.uHaze.value.copy(k.horizon);scene.fog.color.copy(k.horizon);scene.environment=k.env;scene.environmentIntensity=sc.stars?1.2:.6;
   hemi.color.copy(k.top).lerp(new THREE.Color('#ffffff'),.45);hemi.groundColor.copy(k.ground);
   // At night the moon would light the tree from behind and leave it a shadow on a dark picture, so the tree is lit from the front, in the colour of the picture's own lights.
   if(sc.stars){sunDir.set(-.5,.5,.72).normalize();sun.color.copy(k.horizon).lerp(new THREE.Color('#ffe6c4'),.6);sun.intensity=3.6;hemi.intensity=2.6;hemi.color.lerp(new THREE.Color('#ffffff'),.5);}});
  else skyFor(s.sky,k=>{if(env.sky!==s.sky||env.painted)return;K.tSky.value=k.tex;K.uHasSky.value=1;K.uCloud.value=0;K.uStars.value=sc.stars?.6:0;horizon.copy(k.horizon);hazeU.uHaze.value.copy(k.horizon).lerp(k.low,.35);scene.fog.color.copy(hazeU.uHaze.value);W.uSky.value.copy(k.top).lerp(horizon,.25);W.uHorizon.value.copy(horizon);scene.environment=k.env;scene.environmentIntensity=sc.stars?1.6:.55;});
  // Seeds drift over grass in the warm seasons; over sand it is sand that blows.
  P.uColor.value.set(pl.dry?'#e9d3a4':C.seed);env.seeds=sc.stars||pl.urban?0:pl.dry?.8:snowy||sc.fall||season==='autumn'?0:1;S.uColor.value.set(sc.stars?'#8c9cc0':sc.dim<.8?'#c9d2d6':C.streak);}
 // Canopy: the living tree around the printed limbs. Boughs and twigs sprout from every limb and carry instanced leaves,
 // blossom and fruit, swaying in the same wind as the limbs. Each moment grows in its own way: sorrow weeps, failure is nearly
 // bare, conflict keeps a few rust leaves, hope is pale new growth. The canopy is not printed, so Make mode shows the bare limbs.
 const F={uCur:{value:1e9},uFoliage:{value:1},uPlay:{value:-1},uPulse:{value:0},uSunV:{value:new THREE.Vector3(0,1,0)},uThru:{value:0}};
 const SWAY=`attribute vec4 aLeaf;uniform float uCur,uFoliage,uPlay,uPulse;varying float vTip,vOn;
vec3 spin(vec3 p,vec3 k,float a){return mix(dot(k,p)*k,p,cos(a))+cross(k,p)*sin(a);}`;
 // aLeaf: x = distance at which it unfolds as the tree grows, y = phase, z = the moment (depth) it belongs to, w = how much it flutters.
 function swaying(material){material.onBeforeCompile=shader=>{Object.assign(shader.uniforms,U,F);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+BEND_GLSL+'\n'+SWAY).replace('#include <begin_vertex>',`#include <begin_vertex>
float on=1.-step(.5,abs(aLeaf.z-uPlay)),amp=aLeaf.w*(.08+.5*uTurb+.3*on*uPulse);
transformed=spin(transformed,vec3(0.,1.,0.),sin(uTime*(3.4+aLeaf.y*.6)+aLeaf.y*6.28)*amp);
transformed=spin(transformed,vec3(1.,0.,0.),sin(uTime*2.6+aLeaf.y*4.)*amp*.5);
vTip=position.y;vOn=on*uPulse;transformed*=smoothstep(0.,.16,uCur-aLeaf.x)*uFoliage;`).replace('#include <project_vertex>',`vec4 mvPosition=vec4(transformed,1.);
#ifdef USE_INSTANCING
mvPosition=instanceMatrix*mvPosition;mvPosition.xyz+=bendOffset(aS,instanceMatrix[3].xyz);
#endif
mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`);
  if(shader.fragmentShader.includes('#include <color_fragment>'))shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vTip,vOn;uniform vec3 uSunV;uniform float uThru;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(.72,1.12,clamp(vTip,-.4,1.));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.16+vec3(.1,.08,0.),vOn);\n#ifdef USE_MAP\n/* looking toward the sun, light comes through the leaves */diffuseColor.rgb+=diffuseColor.rgb*vec3(1.,.9,.3)*pow(max(dot(-normalize(vViewPosition),uSunV),0.),2.5)*uThru;\n#endif');};
  material.customProgramCacheKey=()=>'life-tree-sway-'+material.type;return material;}
 const merge=list=>{const parts=list.map(g=>g.index?g.toNonIndexed():g),g=new THREE.BufferGeometry();for(const name of ['position','normal','color']){if(!parts[0].attributes[name])continue;const size=parts[0].attributes[name].itemSize,all=new Float32Array(parts.reduce((s,q)=>s+q.attributes[name].array.length,0));let at=0;for(const q of parts){all.set(q.attributes[name].array,at);at+=q.attributes[name].array.length;}g.setAttribute(name,new THREE.BufferAttribute(all,size));}return g;};
 const paint=(g,r,gr,b)=>{const n=g.attributes.position.count,c=new Float32Array(n*3);for(let i=0;i<n;i++)c.set([r,gr,b],i*3);g.setAttribute('color',new THREE.BufferAttribute(c,3));return g;};
 // A blossom, 1 across, opening along +Y: five cupped petals and a pollen heart.
 const blossomGeo=merge([...Array.from({length:5},(_,k)=>paint(new THREE.SphereGeometry(.5,8,5).scale(.52,.1,1).translate(0,0,.62).rotateX(-.5).rotateY(k*Math.PI*.4),1,1,1)),paint(new THREE.SphereGeometry(.2,8,6).translate(0,.1,0),1,.74,.22)]);
 // Fruit hangs below its stem (the origin). The body takes the fruit's own colour; a stalk, calyx or cap is painted darker.
 const white=g=>paint(g,1,1,1),FRUITS={
  round:merge([white(new THREE.SphereGeometry(1,14,10).scale(1,.92,1).translate(0,-1,0)),paint(new THREE.CylinderGeometry(.05,.05,.5,5).translate(0,-.05,0),.3,.22,.12)]),
  squat:merge([white(new THREE.SphereGeometry(1,14,10).scale(1.1,.8,1.1).translate(0,-.85,0)),...Array.from({length:4},(_,k)=>paint(new THREE.SphereGeometry(.5,6,4).scale(.9,.14,.5).translate(.42,-.1,0).rotateY(k*Math.PI/2),.3,.42,.2))]),
  cone:merge([white(new THREE.SphereGeometry(1,9,7).scale(.52,1.15,.52).translate(0,-1.2,0)),...Array.from({length:3},(_,k)=>paint(new THREE.TorusGeometry(.5-.1*k,.07,4,9).rotateX(Math.PI/2).translate(0,-.75-.42*k,0),.62,.5,.38))]),
  acorn:merge([white(new THREE.SphereGeometry(1,10,8).scale(.62,.95,.62).translate(0,-1.15,0)),paint(new THREE.SphereGeometry(.72,10,6,0,6.3,0,1.6).scale(1,.75,1).translate(0,-.6,0),.55,.42,.28)]),
  catkin:white(new THREE.CylinderGeometry(.17,.1,3.2,6).translate(0,-1.7,0)),
  pair:merge([white(new THREE.SphereGeometry(.8,12,9).translate(-.75,-3,0)),white(new THREE.SphereGeometry(.8,12,9).translate(.7,-3.4,0)),paint(new THREE.CylinderGeometry(.045,.045,2.4,4).translate(0,-1.2,0).rotateZ(-.3),.45,.5,.22),paint(new THREE.CylinderGeometry(.045,.045,2.8,4).translate(0,-1.4,0).rotateZ(.24),.45,.5,.22)])};
 const canopyMat=swaying(new THREE.MeshLambertMaterial({side:THREE.DoubleSide})),blossomMat=swaying(new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true})),appleMat=swaying(new THREE.MeshPhysicalMaterial({roughness:.36,clearcoat:.6,clearcoatRoughness:.3,vertexColors:true})),canopyDepth=swaying(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide}));
 for(const x of [canopyMat,blossomMat,appleMat,canopyDepth])shared.add(x);
 // How each moment grows (how many boughs, how long, lifting or drooping, how leafy), whatever the kind of tree.
 const HABIT={growth:{dens:1,len:1,lift:.3,leaves:1},success:{dens:1.15,len:1.1,lift:.26,leaves:1.15},hope:{dens:1,len:.95,lift:.6,leaves:.9},friendship:{dens:1.1,len:1,lift:.3,leaves:1.1},branch:{dens:.9,len:1,lift:.34,leaves:1},
  failure:{dens:.55,len:.7,lift:.12,leaves:.28},conflict:{dens:.7,len:.8,lift:.3,leaves:.42},sadness:{dens:.9,len:1.15,lift:-1,leaves:.8},leaf:{dens:.5,len:.6,lift:.5,leaves:.8},pause:{dens:0}};
 // ...and the colour its leaves turn: dry for failure, rust for conflict, greyed for sorrow, pale new growth for hope.
 const MOOD={failure:['#a8843f',.72],conflict:['#9c5a38',.6],sadness:['#7e958a',.42],hope:['#d2e391',.32]};
 // The kind of tree (design.tree). Each kind should be known at a glance, by its outline, its bark and its colour, before any leaf is looked at closely:
 //   apple: a round green crown hung with red apples.          oak: broad and heavy, dark green, on a stout furrowed trunk.
 //   willow: curtains of narrow leaves hanging to the ground.  cherry: a cloud of pink blossom on dark banded bark, hardly a leaf out.
 //   maple: a blaze of red and orange.                         ginkgo: upright and gold.
 //   persimmon: black boughs, broad leaves, orange fruit here and there (more of it showing once the leaves thin in autumn).   pine: tiers of dark needles narrowing to a point, on plated bark.   birch: slender and white-barked, airy, with fine drooping twigs.
 // size, leaves: how big and how many the leaves are. tints: their colours. mood: how far a moment's feeling may recolour them.
 // bark, barkMix, barkTex, girth: the trunk. crown, reach: the outline the boughs fill. aim, lift, dens: how boughs set out (level, rising or arching), curve and crowd. weep, pendent, tuft: habits of willow, birch and pine.
 // blossom, flowering, cluster, bloomSize: flowers that come on their own. fruit, fruiting, fruitSize, fruitShape: fruit that comes on its own.
 // The leaf outline itself comes from the model (M.LEAVES).
 const KIND={crowd:1,leaves:1,mood:.65,barkMix:.7,barkTex:'furrow',girth:1,cluster:1,bloomSize:1,flowering:0,fruiting:0,fruitShape:'round',tuft:1},SPECIES=Object.fromEntries(Object.entries({
  apple:{size:1.15,tuft:2,tints:['#5f9448','#76a857','#4f8540','#6b9d4f'],bark:'#6b5a4c',reach:1,lift:.05,dens:1.05,crown:'round',blossom:['#fbe6e8','#f6cdd3','#fff3f0','#f3b9c4'],flowering:.12,fruit:['#c8372d','#d6492f','#b52b2b','#dd6a3a'],fruitSize:1.9,fruiting:.3},
  oak:{size:1.6,tuft:2,tints:['#3f6f38','#4b7a3f','#356232','#587f45'],bark:'#463c33',barkMix:.82,girth:1.3,reach:1,lift:.08,dens:1.2,crown:'broad',aim:'flat',blossom:['#dfe6a8','#cfd98f'],fruit:['#8a6a3c','#9a7a48','#7a5c34'],fruitSize:.55,fruiting:.14,fruitShape:'acorn',mood:.6},
  willow:{size:1.15,leaves:1.1,tints:['#a3bf62','#b4cc72','#93b257','#c2d684'],bark:'#6a6052',girth:1.1,reach:1,lift:-.5,dens:1.05,crown:'weeping',aim:'arch',weep:1,blossom:['#e6e9b0','#d7dea0'],fruit:['#b9c27a'],fruitSize:.5,mood:.55},
  cherry:{size:.8,leaves:.3,tints:['#b98a5a','#a9774e','#c79b68','#8fa35c'],bark:'#6b3a36',barkMix:.88,barkTex:'band',girth:.95,reach:1,lift:-.12,dens:1.15,crown:'spreading',aim:'arch',blossom:['#f9c9d6','#f4aec3','#fde3ea','#ee9bb5','#fff0f4'],flowering:.95,cluster:3,bloomSize:1.3,fruit:['#b3263a','#c4354a','#9c1f33'],fruitSize:.5,fruitShape:'pair',mood:.3},
  maple:{size:1.35,leaves:1.1,tints:['#c8402c','#dd6a2a','#e89a2e','#b3301f','#d4551f','#efb73a'],bark:'#5e5148',girth:1.05,reach:.95,lift:.12,dens:1.15,crown:'round',blossom:['#e9d27a'],fruit:['#b5653a'],fruitSize:.5,mood:.3},
  ginkgo:{size:1.1,leaves:1.15,tints:['#f0c93a','#e6bb2e','#f6d95a','#d9b83a','#e9d24a'],bark:'#8a8073',barkMix:.75,reach:1,lift:.3,dens:1.15,crown:'upright',aim:'up',blossom:['#f0e9a8'],fruit:['#e8c96a','#d4b455'],fruitSize:.45,fruiting:.05,mood:.3},
  persimmon:{size:1.1,leaves:.6,tints:['#c9612a','#b8472a','#d98a2e','#8f7a2e'],bark:'#30261d',barkMix:.9,girth:1.05,reach:.92,lift:.08,dens:1,crown:'round',blossom:['#f6ecc9','#efe2b0'],fruit:['#f08a24','#f59a2e','#e87a1c','#f6a53c'],fruitSize:2.1,fruiting:.1,fruitShape:'squat',mood:.4},
  pine:{size:1.05,tuft:4,tints:['#2f5d45','#3a6b4e','#27523f','#44755a'],bark:'#8a5a3e',barkMix:.82,barkTex:'plate',reach:1,lift:-.06,dens:1.5,crown:'conical',aim:'flat',crowd:1.8,blossom:['#d9c07a'],fruit:['#7a5636','#6a4a2e','#8a6644'],fruitSize:.8,fruiting:.22,fruitShape:'cone',mood:.45},
  birch:{size:.7,leaves:.85,tints:['#a9cf5e','#bcd96a','#98c254','#dcd75a','#e9e06a'],bark:'#f3f0e8',barkMix:.95,barkTex:'band',girth:.72,reach:1,lift:.3,dens:1,crown:'oval',aim:'up',pendent:.75,blossom:['#dcd88f'],fruit:['#c9c06a','#b8a85a'],fruitSize:.5,fruiting:.2,fruitShape:'catkin',mood:.6}}).map(([k,v])=>[k,{...KIND,...v}]));
 // The seasons on the tree. Summer is each kind as it is known. In spring the leaves are new and pale and every kind that flowers is in blossom. In autumn each kind turns its own colour and thins;
 // in winter the boughs are bare but for a few brown leaves (a persimmon keeps some fruit), and a pine stays green under frost.
 const AUTUMN={apple:['#d9a33a','#c9772e','#b9a04a','#a85a2a'],oak:['#9a5a2c','#b0703a','#7d4a26','#c08a3e'],willow:['#d9c24a','#c9b040','#e2cf62','#b9a53a'],cherry:['#d2452c','#e0702e','#b8321f','#e8a03a'],maple:['#c8402c','#b3301f','#dd6a2a','#9c2a1c','#e89a2e'],ginkgo:['#f0c93a','#e6bb2e','#f6d95a','#d9b83a'],persimmon:['#c9612a','#b8472a','#d98a2e'],birch:['#e9c93a','#f0d655','#d9b030','#e2b83a']},shade=(list,to,k)=>list.map(c=>'#'+mix(c,to,k).getHexString());
 function seasonal(sp,kind,season){const ever=kind==='pine';
  if(season==='spring')return {...sp,tints:ever?sp.tints:shade(sp.tints,'#bfe07c',.4),leaves:sp.leaves*(ever?1:.8),flowering:ever?0:Math.max(sp.flowering,.55),cluster:Math.max(sp.cluster,2),fruiting:0};
  if(season==='autumn')return ever?sp:{...sp,tints:AUTUMN[kind]||sp.tints,leaves:sp.leaves*(kind==='persimmon'?.5:kind==='ginkgo'?.85:.62),flowering:0,fruiting:Math.min(.6,sp.fruiting*1.4),mood:sp.mood*.6};
  if(season==='winter')return ever?{...sp,tints:shade(sp.tints,'#e4ecea',.24),fruiting:sp.fruiting*.6}:{...sp,tints:['#8a6a45','#7a5a3a','#9a7a52'],leaves:sp.leaves*.07,flowering:0,fruiting:kind==='persimmon'?.07:0,mood:.2};
  return sp;}
 // The outline of each crown: its radius, as a share of the crown's height, at each height from the foot (0) to the top (1). Boughs grow from the limbs out to this outline,
 // so the kind of tree is told by its silhouette: an oak's wide dome, a willow's hanging dome, a cherry's low spreading dome, a ginkgo's pyramid, a pine's cone, a birch's oval.
 const smooth=THREE.MathUtils.smoothstep,dome=(mid,half,r)=>t=>{const q=1-((t-mid)/half)**2;return q>0?r*Math.sqrt(q):0;},
  CROWN={round:dome(.6,.44,.46),broad:dome(.6,.46,.62),weeping:dome(.66,.38,.54),spreading:dome(.66,.4,.58),upright:t=>.34*smooth(t,.1,.3)*(1-.72*smooth(t,.6,1.06)),conical:t=>t<.08?0:.4*Math.max(.03,1.04-t)**.85,oval:dome(.6,.43,.3)};
 // One leaf of each outline, 1 long from its stem and slightly cupped so it catches light from any side.
 // Vein patterns for the leaves (drawn by tools/blender-ground.py): feathered for most, fanned for maple and ginkgo, straight for willow and pine. One copy for each outline, set across the leaf's own width.
 const VEIN={star:'palmate',fan:'palmate',narrow:'parallel',needle:'parallel'},veinTex={},leafMaps=new Map();for(const k of ['pinnate','palmate','parallel'])texLoader.load(`vendor/ground/leaf-${k}.jpg`,x=>{x.colorSpace=THREE.SRGBColorSpace;veinTex[k]=x;built.layout=null;});
 const leafMap=name=>{const src=veinTex[VEIN[name]||'pinnate'];if(!src)return null;if(!leafMaps.has(name)){const half=Math.max(...(M.LEAVES[name]||M.LEAVES.oval).map(p=>Math.abs(p[0])))*1.04,x=src.clone();x.repeat.set(.5/half,1);x.offset.set(.5,0);x.needsUpdate=true;leafMaps.set(name,x);}return leafMaps.get(name);};
 const leafGeos=new Map(),leafGeo=name=>{if(!leafGeos.has(name)){const g=new THREE.ShapeGeometry(new THREE.Shape((M.LEAVES[name]||M.LEAVES.oval).map(([x,y])=>new THREE.Vector2(x,y)))),pos=g.attributes.position;for(let i=0;i<pos.count;i++)pos.setZ(i,Math.abs(pos.getX(i))*.4+pos.getY(i)*(1-pos.getY(i))*.25);g.computeVertexNormals();shared.add(g);leafGeos.set(name,g);}return leafGeos.get(name);};
 // A printed spray as it will look on the tree: the same flat twigs, leaves, blossom and fruit that the kit exports, in one filament colour.
 const sprayGeos=new Map(),sprayGeo=kind=>{if(!sprayGeos.has(kind.name)){const S=M.spray(kind),parts=[],flat=g=>{g.deleteAttribute('uv');return g;},leaf=new THREE.Shape(M.LEAVES[S.leaf].map(([x,y])=>new THREE.Vector2(x,y)));
   for(const s of S.stems){const dx=s.b[0]-s.a[0],dy=s.b[1]-s.a[1],len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([s.a[0]+nx*s.r0,s.a[1]+ny*s.r0,0,s.a[0]-nx*s.r0,s.a[1]-ny*s.r0,0,s.b[0]+nx*s.r1,s.b[1]+ny*s.r1,0,s.a[0]-nx*s.r0,s.a[1]-ny*s.r0,0,s.b[0]-nx*s.r1,s.b[1]-ny*s.r1,0,s.b[0]+nx*s.r1,s.b[1]+ny*s.r1,0],3));g.computeVertexNormals();parts.push(g);}
   for(const f of S.leaves)parts.push(flat(new THREE.ShapeGeometry(leaf).scale(f.len,f.len,1).rotateZ(f.ang-Math.PI/2).translate(f.x,f.y,0)));
   for(const b of S.blooms){if(b.kind==='fruit')parts.push(flat(new THREE.CircleGeometry(b.r,20).translate(b.x,b.y,0)));else for(let k=0;k<5;k++)parts.push(flat(new THREE.CircleGeometry(b.r*.46,12).translate(b.x+Math.cos(k*1.2566)*b.r*.55,b.y+Math.sin(k*1.2566)*b.r*.55,0)));}
   parts.push(flat(new THREE.PlaneGeometry(S.shoulder.u1-S.shoulder.u0,S.shoulder.v1-S.shoulder.v0).translate((S.shoulder.u0+S.shoulder.u1)/2,(S.shoulder.v0+S.shoulder.v1)/2,0)));
   const g=merge(parts).scale(MM,MM,MM);for(const q of parts)q.dispose();shared.add(g);sprayGeos.set(kind.name,g);}return sprayGeos.get(kind.name);};
 const Zax=new THREE.Vector3(0,0,1),seeded=text=>{let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=Math.imul(h^h>>>15,2246822507);h=Math.imul(h^h>>>13,3266489909);return((h^=h>>>16)>>>0)/4294967296;};};
 const around=(d,angle,out)=>{const e1=new THREE.Vector3().crossVectors(d,Math.abs(d.z)<.9?Zax:UP).normalize(),e2=new THREE.Vector3().crossVectors(d,e1);return out.copy(e1).multiplyScalar(Math.cos(angle)).addScaledVector(e2,Math.sin(angle));};
 // A bough or twig: a wandering, tapering limb written into one shared buffer per block. Returns its points, for twigs and leaves to sit on.
 function limb(buf,from,dir,len,r0,s0,segs,sides,lift,wander,rand){const pts=[],p=from.clone(),d=dir.clone().normalize(),e=new THREE.Vector3(),base=buf.pos.length/3,step=len/segs;
  for(let i=0;i<=segs;i++){const k=i/segs,r=Math.max(.0035,r0*(1-k*.84)),s=s0+len*k;pts.push({p:p.clone(),d:d.clone(),r,s});
   for(let j=0;j<=sides;j++){around(d,j/sides*Math.PI*2,e);buf.pos.push(p.x+e.x*r,p.y+e.y*r,p.z+e.z*r);buf.nor.push(e.x,e.y,e.z);buf.uv.push(s*100/90,j/sides*2);buf.s.push(s);}
   if(i<segs){d.x+=(rand()-.5)*wander;d.y+=lift*step+(rand()-.5)*wander*.6;d.z+=(rand()-.5)*wander;d.normalize();p.addScaledVector(d,step);}}
  for(let i=0;i<segs;i++)for(let j=0;j<sides;j++){const a=base+i*(sides+1)+j,b=a+sides+1;buf.idx.push(a,b,a+1,a+1,b,b+1);}
  return pts;}
 // The tree: tapered bark limbs from the model's pipe-model girth, a clip ring in each event's colour at its joint,
 // and the same foliage, blossom, fruit, knots and scars as the plan view (app.look), moving with the wind.
 const tree=new THREE.Group();scene.add(tree);
 let ends=[],leaves=[],pickables=[],pickPoints=[],items=[],boughs=[],clipRings=[],built={layout:null,bore:0,wall:0,bare:false,kit:false,ids:new Set()},bounds=null,reveal=null;
 // Assembly guide (kit): every printed part is its own set of meshes, posed each frame from one number, the guide's position.
 let kitParts=new Map(),kitOff=new Map(),kitE=0,kitView='',frameBox=null,asm=0,capS=1;const GAP=.34,REACH=.9;
 const v3=(p,y=0)=>new THREE.Vector3(p.x*MM,p.y*MM+y,0),UP=new THREE.Vector3(0,1,0),gold=new THREE.Color('#e1b84a');
 function clean(points){const out=[];for(const p of points)if(!out.length||Math.hypot(p.x-out[out.length-1].x,p.y-out[out.length-1].y)>.1)out.push(p);return out;}
 function align(geo,at,dir){const q=new THREE.Quaternion().setFromUnitVectors(UP,dir.clone().normalize());return geo.applyMatrix4(new THREE.Matrix4().compose(at,q,new THREE.Vector3(1,1,1)));}
 function add(geo,material,id,depth){const m=new THREE.Mesh(geo,material);m.castShadow=true;m.receiveShadow=true;m.customDepthMaterial=depth;m.userData.id=id;tree.add(m);pickables.push(m);return m;}
 // Tube of radius 1, then each ring scaled to the model's radius at that distance along the path.
 function taperTube(curve,segs,radial,radiusAt,len){const g=new THREE.TubeGeometry(curve,segs,1,radial,false),pos=g.attributes.position,uv=g.attributes.uv,c=new THREE.Vector3(),q=new THREE.Vector3();
  for(let i=0;i<=segs;i++){curve.getPointAt(i/segs,c);const r=radiusAt(i/segs);for(let j=0;j<=radial;j++){const k=i*(radial+1)+j;q.fromBufferAttribute(pos,k).sub(c).multiplyScalar(r).add(c);pos.setXYZ(k,q.x,q.y,q.z);uv.setXY(k,i/segs*len/90,j/radial*2);}}
  return g;}
 // The trunk flares into the base and five roots spread over it.
 function rebuildBase(rr){roots.traverse(o=>{if(o.isMesh)o.geometry.dispose();});roots.clear();const top=BASE_Y+.05,R=rr*MM;
  baseDisc.scale.set(Math.max(1,rr*3.4/45),1,Math.max(1,rr*3.4/45));stem.scale.set(R,-top,R);stem.position.y=top/2;
  const flare=new THREE.Mesh(new THREE.LatheGeometry([[1.8,0],[1.72,.03],[1.28,.4],[1.07,.75],[1,1]].map(([r,y])=>new THREE.Vector2(r*R,top-top*y)),48),rootMat);flare.castShadow=flare.receiveShadow=true;roots.add(flare);
  for(let i=0;i<5;i++){const a=i*2*Math.PI/5+.3,b=a+(i%2?.3:-.3),pts=[];for(let j=0;j<=6;j++){const t=j/6,ang=a+(b-a)*t,rho=(1.5+1.7*t)*R;pts.push(new THREE.Vector3(Math.cos(ang)*rho,top,Math.sin(ang)*rho));}
   const m=new THREE.Mesh(taperTube(new THREE.CatmullRomCurve3(pts),24,12,u=>(rr*.32+(2-rr*.32)*u**.8)*MM,rr*1.7),rootMat);m.castShadow=m.receiveShadow=true;roots.add(m);}}
 // In the assembly guide a bent part shows as its two printed halves: the tube cut along the plane of the tree, each with its flat
 // cut face and the air channel down the middle.
 function halves(g,mat,id,depth,grow,segs,radial,bore,tone){const pos=g.attributes.position,S=g.attributes.aS,idx=g.index.array,tris=[[],[]],ring=radial+1;
  for(let i=0;i<idx.length;i+=3)tris[pos.getZ(idx[i])+pos.getZ(idx[i+1])+pos.getZ(idx[i+2])<0?0:1].push(idx[i],idx[i+1],idx[i+2]);
  let j0=0;for(let j=1;j<radial/2;j++)if(Math.abs(pos.getZ(j))<Math.abs(pos.getZ(j0)))j0=j;
  const face=bendable(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,side:THREE.DoubleSide}),grow),light=mix(tone,'#f3ead8',.62),dark=mix(tone,'#1c1510',.55),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),u=new THREE.Vector3();
  tris.forEach((tri,h)=>{const half=new THREE.BufferGeometry();for(const k of ['position','normal','uv','aS'])half.setAttribute(k,g.attributes[k]);half.setIndex(tri);add(half,mat,id,depth).userData.kit=h?'b':'a';
   const P=[],C=[],A=[],I=[],lift=(h?-1:1)*.0012;
   for(let i=0;i<=segs;i++){a.fromBufferAttribute(pos,i*ring+j0);b.fromBufferAttribute(pos,i*ring+j0+radial/2);c.addVectors(a,b).multiplyScalar(.5);const w=a.distanceTo(b)/2,ch=Math.min(bore,w*.8);u.subVectors(a,c).normalize();
    for(const [r,z,col]of [[w,0,light],[-w,0,light],[ch,lift,dark],[-ch,lift,dark]]){P.push(c.x+u.x*r,c.y+u.y*r,z);C.push(col.r,col.g,col.b);A.push(S.getX(i*ring));}
    if(i<segs){const k=i*4;I.push(k,k+1,k+4,k+1,k+5,k+4,k+2,k+3,k+6,k+3,k+7,k+6);}}
   const f=new THREE.BufferGeometry();f.setAttribute('position',new THREE.Float32BufferAttribute(P,3));f.setAttribute('color',new THREE.Float32BufferAttribute(C,3));f.setAttribute('aS',new THREE.Float32BufferAttribute(A,1));f.setIndex(I);f.computeVertexNormals();add(f,face,id,depth).userData.kit=h?'b':'a';});}
 function rebuild(st){
  tree.traverse(o=>{if(o.isMesh||o.isSprite){if(!isShared(o.geometry))o.geometry?.dispose();for(const m of [o.material,o.customDepthMaterial])if(m&&!isShared(m))m.dispose();if(o.isInstancedMesh)o.dispose();}});tree.clear();labels.replaceChildren();ends=[];leaves=[];pickables=[];pickPoints=[];items=[];boughs=[];clipRings=[];kitParts=new Map();if(!st.guide){frameBox=null;kitView='';}
  const d=st.design,P=d.print;let span=3,reach=0,total=.1,top=.3;for(const it of st.layout.values()){for(const path of it.paths)for(const v of path){reach=Math.max(reach,Math.abs(v.x)*MM);top=Math.max(top,v.y*MM);}for(const o of it.outputs)total=Math.max(total,o.distance*MM);}
  // A real trunk is stout at the foot and fine at the tips, more so the taller the tree; the printed pipes are drawn with that taper.
  // Make shows what the printer makes: the pipes at their true thickness, with the printed leaf sprays instead of the living canopy.
  const bare=document.body.dataset.mode==='print',kit=bare&&!!st.guide,sp=seasonal(SPECIES[d.tree]||SPECIES.apple,d.tree,env.season),tree0=M.TREES[d.tree]||M.TREES[M.DEFAULT_TREE],skin=BARKS[sp.barkTex]||bark,barkOf=c=>sp.bark?mix(c,sp.bark,sp.barkMix):new THREE.Color(c);rootMat.color.copy(barkOf('#4b3c30'));if(rootMat.map!==skin){rootMat.map=skin;Object.assign(rootMat,relief(skin));rootMat.needsUpdate=true;}
  const sm=THREE.MathUtils.smoothstep,age=Math.min(1,Math.max(0,(total-.8)/3)),slim=.58+.42*Math.min(1,Math.max(0,(total-.5)/2.2)),fat=s=>{if(bare)return 1;const h=Math.min(1,s/total);return slim*sp.girth*(1+age*(.8*(1-Math.min(1,h/.5))**1.7-.3*sm(h,.55,1)));};
  // The crown is as tall as the tree and a little more; crownR(y) is how far it reaches from the stem at height y, by the outline of this kind of tree.
  const crownH=Math.max(1.3,top*1.1+.4),crownR=y=>CROWN[sp.crown](Math.min(1.06,Math.max(0,y/crownH)))*crownH*sp.reach,leafSize=Math.min(.23,Math.max(.13,.125+.016*total))*sp.size,dense=(compact?.6:1)*sp.dens*Math.min(1,Math.sqrt(22/Math.max(1,st.layout.size))),foliage=[],blossom=[],apples=[],leafCol=new THREE.Color();
  // The stone base is as big as the tree needs. For a twig the lawn comes up around it, so the twig stands in the grass.
  if(Math.abs((env.reach||0)-reach)>.25){env.reach=reach;if(env.set&&env.set.length){placeSet();if(env.sow)sow(...env.sow);}}
  const k=Math.min(1,Math.max(.4,(reach*.55+.4)/1.5)),lift=(1-k)/.6*(env.pl?.urban?.35:.5);plinth.scale.set(k,1,k);inset.scale.set(k,1,k);{const bare=document.body.dataset.mode==='print';mound.scale.set(k,1,k);mound.visible=!bare&&!env.pl?.urban;plinth.visible=inset.visible=bare;lawn.visible=bare;if(!st.guide)baseDisc.visible=bare;}fire.position.set(-(1.5*k+.9),GROUND_Y,1.5*k+.35);fire.scale.setScalar(1.7);ground.position.y=GROUND_Y+lift;grass.position.y=lawn.position.y=land.position.y=far.position.y=lift;water.position.y=GROUND_Y+lift-.06;if(settlement)settlement.root(BASE_Y-GROUND_Y-lift+.012,k,!bare);{const cut=lawnR.findIndex(r=>r<1.5*k+.14),all=cut<0?lawnR.length:cut;lawn.count=Math.round(all*env.lawn);}
  {const wide=env.fall==='rain'||env.fall==='snow',tones=env.fall==='leaves'?(AUTUMN[d.tree]||sp.tints):env.fall==='petals'?sp.blossom:null,reach=Math.max(1.6,...[.3,.5,.7,.9].map(f=>crownR(crownH*f)));A.uFloor.value=GROUND_Y+lift+(env.pl?.urban?.145:0);A.uTop.value=wide?Math.max(9,crownH+3.5):crownH*.96;A.uRad.value=reach*.9;
   if(tones){[A.uA,A.uB,A.uC].forEach((u,i)=>u.value.set(tones[i%tones.length]));if(d.tree==='pine'&&env.fall==='leaves')falling.visible=false;}
   // What has already fallen lies under the tree: leaves in autumn, petals in spring, a few brown leaves on the snow.
   const down=bare||d.tree==='pine'?null:env.season==='autumn'?[AUTUMN[d.tree]||sp.tints,compact?260:620,1]:env.season==='spring'?[sp.blossom,compact?140:320,.45]:env.season==='winter'?[['#8a6a45','#7a5a3a'],60,.9]:null,rand=seeded('litter:'+d.tree+env.key);let put=0;
   if(down)for(let i=0;i<down[1];i++){const r=(1.5*k+.1)+(reach*1.25)*rand()**1.4,a=rand()*6.28,sz=leafSize*down[2]*(.7+.6*rand()),x=Math.cos(a)*r,z=Math.sin(a)*r;if(env.pl?.isle&&r>isleR(a,env.pl.isle)*SHORE-.2||env.pl?.sea&&z<-6.6)continue;
     e.set(-Math.PI/2+(rand()-.5)*.5,rand()*6.28,(rand()-.5)*.4,'YXZ');m4.compose(new THREE.Vector3(x,GROUND_Y+(env.pl?.urban?.15:.012)+rand()*.02,z),q.setFromEuler(e),new THREE.Vector3(sz,sz,sz));litter.setMatrixAt(put,m4);litter.setColorAt(put,col.set(down[0][Math.floor(rand()*down[0].length)]).multiplyScalar(.8+.3*rand()));put++;}
   litter.count=put;litter.instanceMatrix.needsUpdate=true;if(litter.instanceColor)litter.instanceColor.needsUpdate=true;}
  const box=new THREE.Box3(new THREE.Vector3(-1.5*k,GROUND_Y+lift,-1),new THREE.Vector3(1.5*k,2.4,1));// room for a young tree to grow into
  const ids=new Set(d.nodes.map(n=>n.id)),fresh=[...ids].filter(id=>!built.ids.has(id)),all=!built.ids.size||fresh.length===ids.size,rootItem=[...st.layout.values()].find(it=>!it.node.parent);
  rebuildBase((rootItem?app.look(rootItem,false).gi.in:P.bore/2+P.wall)*fat(0));
  for(const item of st.layout.values()){const n=item.node,meta=M.TYPES[n.type],L=app.look(item),first=tree.children.length,split=kit&&M.printPlan(n,L.gi)==='split',grow={value:1e9},s0=n.parent?st.layout.get(n.parent).outputs[n.port].distance:0,depth=bendable(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}),grow);
   const mat=bendable(new THREE.MeshStandardMaterial({color:barkOf(L.bark),map:skin,...relief(skin),roughness:sp.barkTex==='band'?.6:.9,side:THREE.DoubleSide}),grow),rec={id:n.id,grow,mat,base:new THREE.Color(meta.color),glow:0,s0:s0*MM,s1:Math.max(...item.outputs.map(o=>o.distance))*MM,depth:st.score?.notes.get(n.id)?.depth??-2,ends:[]};items.push(rec);{const tag=document.createElement('div'),path=clean(item.paths[0]),mid=path[Math.floor(path.length*.55)];tag.className='kind-tag';tag.appendChild(Object.assign(document.createElement('span'),{textContent:meta.label}));tag.style.setProperty('--block-color',meta.color);labels.appendChild(tag);Object.assign(rec,{tag,at:v3(mid),sAt:(s0+L.tb[0].L*.55)*MM,order:items.length});}
   const hash=(k,m=1)=>{let h=2166136261;for(const c of n.id+':'+k)h=Math.imul(h^c.charCodeAt(0),16777619);return ((h>>>0)%1000)/1000*m;};
   L.tb.forEach((t,k)=>{const path=item.paths[k],pts=clean(path).map(p=>v3(p)),s1=item.outputs[k].distance,len=Math.max(1,t.L),segs=Math.max(10,Math.round(len/5)),radial=kit?24:22,radiusAt=u=>t.radius(u*t.L)*MM*fat((s0+u*len)*MM);
    const curve=new THREE.CatmullRomCurve3(pts,false,'centripetal'),g=taperTube(curve,segs,radial,radiusAt,len),aS=new Float32Array(g.attributes.position.count);
    for(let v=0;v<aS.length;v++)aS[v]=(s0+Math.floor(v/(radial+1))/segs*len)*MM;g.setAttribute('aS',new THREE.BufferAttribute(aS,1));if(split)halves(g,mat,n.id,depth,grow,segs,radial,P.bore/2*MM,barkOf(L.bark));else add(g,mat,n.id,depth);
    curve.getSpacedPoints(segs).forEach((p,i)=>pickPoints.push({id:n.id,p,s:(s0+i/segs*len)*MM,r:radiusAt(i/segs)}));
    for(const p of pts)box.expandByPoint(p);span=Math.max(span,s1*MM);
    // Canopy on this limb.
    const hab=HABIT[n.type]||HABIT.growth;if(hab.dens&&!bare){const lift=Math.max(-1.4,Math.min(.9,hab.lift+sp.lift)),mood=MOOD[n.type],kindly=['growth','success','friendship','hope','branch'].includes(n.type),moodCol=mood&&new THREE.Color(mood[0]);const rand=seeded(n.id+':canopy:'+k),buf={pos:[],nor:[],uv:[],s:[],idx:[]},side=new THREE.Vector3(),basis=new THREE.Matrix4(),X=new THREE.Vector3(),Nn=new THREE.Vector3(),lush=(n.bloom==='leaves'?1.25:1)*(.8+.1*(n.intensity||2)),depthOf=rec.depth;
     const leafOn=(pt,angle,scale=1)=>{for(let t=0;t<sp.tuft;t++)leaf1(pt,angle+t*6.28/sp.tuft+(t?rand():0),scale);},leaf1=(pt,angle,scale)=>{if(rand()>hab.leaves*lush*sp.leaves)return;around(pt.d,angle,side);const dl=pt.d.clone().multiplyScalar(.45).addScaledVector(side,.8);dl.y+=lift>0?.28:-.55;dl.normalize();
      Nn.copy(UP).addScaledVector(dl,-dl.y).add(X.set(rand()-.5,0,rand()-.5).multiplyScalar(.7));if(Nn.lengthSq()<.01)Nn.copy(Zax);Nn.normalize();X.crossVectors(dl,Nn).normalize();Nn.crossVectors(X,dl);
      const l=leafSize*scale*(.7+.6*rand());leafCol.set(sp.tints[Math.floor(rand()*sp.tints.length)]);if(mood)leafCol.lerp(moodCol,mood[1]*sp.mood);foliage.push({m:basis.makeBasis(X,dl,Nn).scale(new THREE.Vector3(l,l,l)).setPosition(pt.p).clone(),c:leafCol.multiplyScalar(.98+.3*rand()).clone(),s:pt.s,id:n.id,depth:depthOf,phase:rand()*6.28,w:1});box.expandByPoint(pt.p);};
     const bloomAt=pt=>{for(let t=0;t<sp.cluster;t++)bloom1(pt,t);},bloom1=(pt,t)=>{const r=leafSize/sp.size*(.42+.2*rand())*sp.bloomSize;around(pt.d,rand()*6.28,side);X.copy(pt.d).addScaledVector(side,.5+t*.4).addScaledVector(UP,.5).normalize();blossom.push({m:new THREE.Matrix4().compose(pt.p.clone().addScaledVector(X,r*(.3+t*.55)),new THREE.Quaternion().setFromUnitVectors(UP,X),new THREE.Vector3(r,r,r)),c:leafCol.set(sp.blossom[Math.floor(rand()*sp.blossom.length)]).clone(),s:pt.s,id:n.id,depth:depthOf,phase:rand()*6.28,w:.35});};
     const own=kindly?1:.4,fruitAt=at=>{const r=leafSize/sp.size*sp.fruitSize*(.2+.09*rand());apples.push({m:new THREE.Matrix4().compose(at.p.clone().add(X.set(0,-at.r-.01,0)),new THREE.Quaternion().setFromAxisAngle(UP,rand()*6.28),new THREE.Vector3(r,r,r)),c:leafCol.set(sp.fruit[Math.floor(rand()*sp.fruit.length)]).clone(),s:at.s,id:n.id,depth:depthOf,phase:rand()*6.28,w:.16});};
     const dress=(path,from,tuft)=>{for(let q=from;q<path.length;q++){if(sp.flowering>.4&&rand()<sp.flowering*.55*own)bloomAt(path[q]);if(q>from&&rand()<sp.fruiting*.45*own)fruitAt(path[q]);leafOn(path[q],q*2.4+rand()*2);if(rand()<.85)leafOn(path[q],q*2.4+3.1+rand());if(rand()<.4)leafOn(path[q],q*2.4+1.6+rand());}const tip=path[path.length-1];for(let q=0;q<tuft;q++)leafOn(tip,q*2.1+rand()*2,1.1);
      if(n.bloom==='flowers'&&rand()<.62||rand()<sp.flowering*own)bloomAt(tip);
      if(n.bloom==='fruit'&&rand()<.5||rand()<sp.fruiting*own)fruitAt(path[Math.max(1,path.length-2)]);};
     // How long a bough setting out from c along dir must be for its tip to reach the crown's outline.
     const toOutline=(c,dir)=>{const h=Math.hypot(dir.x,dir.z)||1e-3,rc=Math.hypot(c.x,c.z),out=rc>1e-3?(c.x*dir.x+c.z*dir.z)/(rc*h):1;let L=crownR(c.y)*.8;for(let pass=0;pass<2;pass++){const Rt=crownR(c.y+dir.y*L*.8),q=Rt*Rt-rc*rc*(1-out*out);L=q>0?Math.max(0,-rc*out+Math.sqrt(q))/Math.max(.3,h):0;}return L;};
     // A bough, its twigs and their twiglets. However long, it curves by about the same amount, and it is dressed in leaves along its length. On a willow each twig lets a strand fall toward the ground.
     const spray=(from,dir,L,r,s,level)=>{const segs=Math.max(5,Math.min(22,Math.round(L/.16))),bend=(level?(sp.pendent?-sp.pendent:lift*.8):lift)/Math.max(1,L*.8),B=limb(buf,from,dir,L,r,s,segs,level?4:5,bend,.5*Math.sqrt(6/segs),rand),tip=B[B.length-1];box.expandByPoint(tip.p);
      if(level<2&&L>.45){const twigs=Math.min(level?4:10,2+Math.floor(L/.32));for(let j=0;j<twigs;j++){const at=B[Math.min(B.length-2,1+Math.floor((.22+.72*(j+rand()*.7)/twigs)*(B.length-2)))];around(at.d,j*2.4+rand()*1.5,side);spray(at.p,at.d.clone().multiplyScalar(.6).addScaledVector(side,.85),L*(.3+.3*rand())*(1-.3*j/twigs),at.r*.62,at.s,level+1);}}
      dress(B,level?1:3,level?2:3);
      if(sp.weep&&level&&hab.lift>-.5){const fall=Math.min(4.5,(tip.p.y-crownH*.1)*(.6+.4*rand()));if(fall>.2){const S=limb(buf,tip.p,tip.d.clone().multiplyScalar(.3).addScaledVector(UP,-1),fall,tip.r*.9,tip.s,Math.max(4,Math.min(40,Math.round(fall/.08))),3,-1.6/Math.max(1,fall),.1,rand);dress(S,1,1);}}};
     const arm=len*MM,phi=rand()*6.28,tg=new THREE.Vector3(),c=new THREE.Vector3(),dir=new THREE.Vector3();curve.getPointAt(.5,c);
     // Where the crown is wide the boughs are long, so there are fewer of them.
     const count=Math.max(1,Math.round(arm/(.24*Math.max(1,crownR(c.y)/1.1))*hab.dens*dense*sp.crowd));
     for(let i=0;i<count;i++){const u=Math.min(.97,(i+.3+rand()*.55)/count);if(n.type==='leaf'&&u>.55)continue;const sAt=(s0+u*len)*MM,rl=radiusAt(u);
      curve.getPointAt(u,c);curve.getTangentAt(u,tg);around(tg,phi+i*2.39996+rand()*.5,side);if(side.y<-.2&&!sp.weep)side.y*=-.4;
      // Boughs set out level (oak, pine), steeply rising (ginkgo, birch), up and over (willow, cherry), or simply outward.
      if(sp.aim==='flat'){dir.copy(side).addScaledVector(tg,.1);dir.y*=.35;}else if(sp.aim==='up')dir.copy(side).multiplyScalar(.62).addScaledVector(UP,.8);else if(sp.aim==='arch')dir.copy(side).multiplyScalar(.8).addScaledVector(UP,.62);else dir.copy(side).multiplyScalar(.9).addScaledVector(tg,.5).addScaledVector(UP,.18);dir.normalize();
      // Below the crown the stem is bare; a limb that has grown out past the outline still carries short leafy spurs.
      const inside=crownR(c.y)>0,L=Math.max(toOutline(c,dir)*(sp.aim==='flat'?.9+.14*rand():.8+.3*rand()),inside?.2+.16*rand():0)*(sp.aim==='flat'?Math.max(.85,hab.len):hab.len);if(L<.12)continue;
      spray(c.clone().addScaledVector(side,rl*.45),dir.clone(),L,Math.min(rl*.6,Math.max(.012,.012+L*.016)),sAt,0);}
     // A limb that ends in the open finishes in a spray of shoots, so its tip is leafy rather than a stump.
     if(k>=M.outputCount(n)||!M.occupied(d,n.id,k)){const u=n.type==='leaf'?.5:.96,sAt=(s0+u*len)*MM,rl=radiusAt(u);curve.getPointAt(u,c);curve.getTangentAt(u,tg);const L=Math.max(.2,Math.min(1.1,crownR(c.y)*.45)*hab.len);
      for(let i=0;i<(n.type==='leaf'?2:4);i++){around(tg,phi+i*1.7+rand(),side);const B=limb(buf,c.clone().addScaledVector(side,rl*.5),tg.clone().multiplyScalar(n.type==='leaf'?.5:.9).addScaledVector(side,.75),L*(.7+.6*rand()),Math.max(.01,rl*.3),sAt,5,4,lift*.6,.5,rand);dress(B,1,3);box.expandByPoint(B[B.length-1].p);}}
     if(buf.idx.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(buf.pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(buf.nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(buf.uv,2));g.setAttribute('aS',new THREE.Float32BufferAttribute(buf.s,1));g.setIndex(buf.idx);boughs.push(add(g,mat,n.id,depth));}}
    const end=pts[pts.length-1],dir=end.clone().sub(pts[pts.length-2]).normalize(),re=radiusAt(1),open=k<M.outputCount(n),cap=()=>add(withS(align(new THREE.SphereGeometry(re,22,8,0,Math.PI*2,0,Math.PI/2),end,dir),s1*MM),mat,n.id,depth);
    if(n.type==='pause'){const cut=bendable(new THREE.MeshStandardMaterial({color:'#f1e4cc',map:cutTex,roughness:.85}),grow);add(withS(align(new THREE.CircleGeometry(re,32).rotateX(-Math.PI/2),end,dir),s1*MM),cut,n.id,depth);}
    else if(open&&!M.occupied(d,n.id,k)){cap();const bud=new THREE.Mesh(budGeo,budMat.clone()),tip=end.clone().addScaledVector(dir,re*.55),sc=Math.max(re*1.2,.1);bud.castShadow=true;tree.add(bud);pickPoints.push({id:n.id,port:k,p:tip.clone().addScaledVector(dir,re*1.2),s:s1*MM,r:re*1.6});
     rec.ends.push({id:n.id,port:k,mesh:bud,tip,s:s1*MM,base:new THREE.Quaternion().setFromUnitVectors(UP,dir),sv:new THREE.Vector3(sc,sc,sc),phase:hash('b'+k,6.28),kind:'bud'});}
    else if(!open)cap();
    if(n.type==='leaf'){const lm=new THREE.MeshPhysicalMaterial({color:C.leaf,roughness:.45,sheen:.5,sheenColor:new THREE.Color('#f4ffe6'),sheenRoughness:.5,clearcoat:.15,emissive:new THREE.Color(C.glow),emissiveIntensity:0,side:THREE.DoubleSide});
     const group=new THREE.Group(),blade=new THREE.Mesh(bladeGeo,lm),rib=new THREE.Mesh(ribGeo,ribMat),halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:C.glow,transparent:true,opacity:0,depthWrite:false}));
     blade.castShadow=rib.castShadow=true;blade.userData.id=n.id;group.add(blade,rib);const pivot=new THREE.Group(),paddle=new THREE.Mesh(flapGeo,flapMat),servo=new THREE.Mesh(servoGeo,servoMat);paddle.castShadow=servo.castShadow=true;pivot.position.set(-.15,.17,.045);pivot.add(paddle);servo.position.set(-.15,.17,.02);pivot.visible=servo.visible=false;group.add(pivot,servo);tree.add(group,halo);pickables.push(blade);halo.scale.setScalar(.85*n.size);halo.renderOrder=1;
     const V={id:n.id,mesh:group,halo,material:lm,tip:end,s:s1*MM,base:new THREE.Quaternion().setFromUnitVectors(UP,dir),dir,sv:new THREE.Vector3(n.size,n.size,n.size),size:n.size,phase:hash('v',6.28),level:0,kind:'voice',pivot,servo};leaves.push(V);rec.ends.push(V);
     box.expandByPoint(end.clone().addScaledVector(dir,.4*n.size));pickPoints.push({id:n.id,p:end.clone().addScaledVector(dir,.18*n.size),s:s1*MM,r:.12*n.size});}});
   // Adornments, placed where the plan view draws them and spread a little in depth around the limb.
   L.deco.forEach((a,i)=>{const t=L.tb[a.arm],w=t.radius(a.s)*MM*fat((s0+a.s)*MM),side=hash('z'+i)<.5?-1:1,at=new THREE.Vector3(a.x*MM,-a.y*MM,side*w*(.25+hash('d'+i,.5))),s=(s0+a.s)*MM,E={id:n.id,tip:at,s,phase:hash('p'+i,6.28)};
    /* the plan view's leaves, flowers and fruit take the colours of this kind of tree; fruit of another shape (a cone, an acorn, a catkin) is left to the canopy */if(a.kind==='leaf'){const m=new THREE.Mesh(foliageGeo,leafMat('#'+mix(a.fill,sp.tints[i%sp.tints.length],.8).getHexString()));m.castShadow=true;tree.add(m);rec.ends.push({...E,mesh:m,kind:'leaf',sv:new THREE.Vector3(a.size*.75,a.size*a.stretch,a.size*.75).multiplyScalar(MM),
      base:new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),-a.deg*Math.PI/180).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((hash('x'+i)-.5)*.9,side*(.3+hash('y'+i,1.1)),0,'YXZ')))});box.expandByPoint(at);}
    else if(a.kind==='flower'){const g=new THREE.Group(),r=a.r*MM;for(let k=0;k<5;k++){const p=new THREE.Mesh(petalGeo,petalMat(sp.blossom[i%sp.blossom.length]));p.position.set(Math.cos(k*1.2566),Math.sin(k*1.2566),0);p.castShadow=true;g.add(p);}const c=new THREE.Mesh(pollenGeo,pollenMat);c.position.z=.25;g.add(c);tree.add(g);
     rec.ends.push({...E,mesh:g,kind:'flower',sv:new THREE.Vector3(r,r,r),base:new THREE.Quaternion().setFromEuler(new THREE.Euler((hash('x'+i)-.5)*.7,side*(.2+hash('y'+i,.6)),hash('r'+i,6.28)))});}
    else if(a.kind==='fruit'){if(!['round','squat'].includes(sp.fruitShape))return;const g=new THREE.Group(),r=a.r*MM,stalk=new THREE.Mesh(stalkGeo,stalkMat),f=new THREE.Mesh(fruitGeo,fruitMat(sp.fruit[i%sp.fruit.length]));stalk.scale.set(r,r*1.1,r);f.scale.setScalar(r);f.position.y=-r*2;f.castShadow=true;g.add(stalk,f);tree.add(g);rec.ends.push({...E,mesh:g,kind:'fruit',sv:new THREE.Vector3(1,1,1),base:new THREE.Quaternion()});box.expandByPoint(at.clone().add(new THREE.Vector3(0,-r*3,0)));}
    else if(a.kind==='knot'){const g=knotGeo.clone().scale(a.r*MM,a.r*MM,a.r*MM).translate(a.x*MM,-a.y*MM,w*.82);add(withS(g,s),bendable(knotMat.clone(),grow),n.id,depth);}
    else if(a.kind==='stub'){const dir=new THREE.Vector3(a.ux,a.uy,0),g=align(new THREE.CylinderGeometry(a.w*.35*MM,a.w*.9*MM,a.L*MM,10,1).translate(0,a.L*MM/2,0),new THREE.Vector3(a.x*MM,-a.y*MM,0),dir);add(withS(g,s),bendable(new THREE.MeshStandardMaterial({color:'#9a9387',map:bark,roughness:.95}),grow),n.id,depth);}});
   ends.push(...rec.ends);
   // The joint: a slight swelling in the bark, like a growth node. The clip ring in the event's colour shows while building or making.
   const p0=clean(item.paths[0]),start=v3(p0[0]),dir=v3(p0[1]).sub(start).normalize(),Rc=L.gi.in*MM*fat(s0*MM),h=.07;
   const lip=(r,hh)=>[[r*.9,-hh/2],[r,-hh/2+.012],[r,hh/2-.012],[r*.9,hh/2]].map(([x,y])=>new THREE.Vector2(x,y));
   add(withS(align(new THREE.LatheGeometry(lip(Rc*1.045,h),40),start.clone().addScaledVector(dir,h*.3),dir),s0*MM),bendable(new THREE.MeshStandardMaterial({color:mix(barkOf(L.bark),'#20180f',.22),map:skin,...relief(skin),roughness:.92}),grow),n.id,depth);
   // In Make, the joint's two printed sprays stand in the slots of its leaf clip, a quarter turn round from the joint below.
   {const kind=bare&&d.print.foliage!==false?M.sprayKind(d,n):null;if(kind){const J=M.joints(n,P,L.gi).inlet.radius,turn=items.length*Math.PI/2,side=new THREE.Vector3(),green=bendable(new THREE.MeshLambertMaterial({color:mix(sp.tints[0],'#ffffff',.08),side:THREE.DoubleSide}),grow);
    for(const flank of [M.SPRAY.BOSS_ANGLE,-M.SPRAY.BOSS_ANGLE]){around(dir,turn+flank*Math.PI/180,side);const m4=new THREE.Matrix4().makeBasis(side,dir,new THREE.Vector3().crossVectors(side,dir)).setPosition(start.clone().addScaledVector(dir,M.SPRAY.CLIP_H/2*MM).addScaledVector(side,(J+3.9+M.SPRAY.SLOT_AT)*MM));
     const g=sprayGeo(kind).clone().applyMatrix4(m4);Object.assign(add(withS(g,s0*MM),green,n.id,depth).userData,{kit:'spray',side:side.clone()});g.computeBoundingBox();box.union(g.boundingBox);}}}
   clipRings.push(add(withS(align(new THREE.LatheGeometry(lip(Rc*1.1,.032),40),start.clone().addScaledVector(dir,h*.3),dir),s0*MM),bendable(new THREE.MeshStandardMaterial({color:meta.color,roughness:.55}),grow),n.id,depth));
   if(kit){clipRings[clipRings.length-1].userData.kit='clip';const part={id:n.id,parent:n.parent,dir,a:[],b:[],body:[],clip:[],spray:[],box:new THREE.Box3(),ex:null};
    for(const o of tree.children.slice(first))if(o.isMesh&&o.userData.id===n.id)part[o.userData.kit||'body'].push(o);
    for(const path of item.paths)for(const q of path)part.box.expandByPoint(v3(q));part.box.expandByScalar(Rc+.04);kitParts.set(n.id,part);}}
  // How far each part moves in the exploded view: one gap per joint, added up along the way from the root.
  {const far=q=>q.ex||(q.ex=kitParts.has(q.parent)?far(kitParts.get(q.parent)).clone().addScaledVector(q.dir,GAP):new THREE.Vector3());for(const q of kitParts.values())far(q);}
  U.uSpan.value=span;built={layout:st.layout,bore:P.bore,wall:P.wall,bare,kit,ids};
  // New blocks grow out of their parent; a new or reopened tree grows up from the ground.
  const growing=calm||!fresh.length?null:new Set(all?ids:fresh),list=items.filter(r=>growing?.has(r.id));
  reveal=list.length?{ids:growing,from:all?0:Math.min(...list.map(r=>r.s0)),to:Math.max(...list.map(r=>r.s1))+.3,t:0,dur:all?Math.min(4,1.6+list.length*.09):1}:null;
  if(reveal)for(const r of list)r.grow.value=reveal.from;
  const sprout=(geo,material,list)=>{if(!list.length)return;const g=geo.clone(),mesh=new THREE.InstancedMesh(g,material,list.length),aS=new Float32Array(list.length),aLeaf=new Float32Array(list.length*4);
   list.forEach((q,i)=>{mesh.setMatrixAt(i,q.m);mesh.setColorAt(i,q.c);aS[i]=q.s;aLeaf.set([growing?.has(q.id)?q.s:-1e9,q.phase,q.depth,q.w],i*4);});
   g.setAttribute('aS',new THREE.InstancedBufferAttribute(aS,1));g.setAttribute('aLeaf',new THREE.InstancedBufferAttribute(aLeaf,4));mesh.castShadow=mesh.receiveShadow=true;mesh.customDepthMaterial=canopyDepth;mesh.frustumCulled=false;tree.add(mesh);};
  const thin=(list,most)=>{if(list.length<=most)return list;const keep=most/list.length;let acc=0;return list.filter(()=>(acc+=keep)>=1&&(acc-=1,true));},most=compact?11000:26000;
  {const veins=leafMap(tree0.leaf);if(canopyMat.map!==veins){canopyMat.map=veins;canopyMat.color.setScalar(veins?1.12:1);canopyMat.needsUpdate=true;}}sprout(leafGeo(tree0.leaf),canopyMat,thin(foliage,most));sprout(blossomGeo,blossomMat,thin(blossom,most*.6));sprout(FRUITS[sp.fruitShape]||FRUITS.round,appleMat,thin(apples,sp.fruitSize>1.5?Math.round(24+st.layout.size*2.5):400));
  const first=!bounds;bounds=box;fit(!first);
  const size=box.getSize(new THREE.Vector3()),c=box.getCenter(new THREE.Vector3()),r=env.pl&&env.pl.built||env.set&&env.set.length&&!env.painted?15:Math.max(size.x,size.y)/2+2.5,back=r>14?34:20;
  sun.target.position.copy(c);sun.position.copy(c).addScaledVector(sunDir,back);Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:1,far:back+25});sun.shadow.camera.updateProjectionMatrix();}

 // Camera framing keeps the current viewing direction and eases toward the new target.
 const goal={pos:null,target:null,t:1},defaultDir=new THREE.Vector3(.32,.1,1).normalize();
 // The view is offset so the tree sits in the part of the stage the floating panels leave free.
 function fit(animate,toward){if(!bounds)return;const B=frameBox||bounds,size=B.getSize(new THREE.Vector3()),c=B.getCenter(new THREE.Vector3()),I=app.insets();if(!I.w||!I.h)return;if(!frameBox&&stageSet&&stageSet.count&&!env.painted&&document.body.dataset.mode!=='print')size.x=Math.max(size.x,stageSet.extent*2);if(!frameBox&&env.pl?.urban&&document.body.dataset.mode!=='print'){size.x=Math.max(size.x,10.8);size.y=Math.max(size.y,4.8);}
  camera.setViewOffset(I.w,I.h,(I.r-I.l)/2,(I.b-I.t)/2,I.w,I.h);const fw=Math.max(.25,(I.w-I.l-I.r)/I.w),fh=Math.max(.35,(I.h-I.t-I.b)/I.h);
  const half=THREE.MathUtils.degToRad(camera.fov/2),dist=Math.max(size.y/2/(Math.tan(half)*fh),size.x/2/(Math.tan(half)*camera.aspect*fw))*1.1+1;
  controls.maxDistance=Math.max(34,dist*1.2);const dir=toward?toward.clone():goal.pos?camera.position.clone().sub(controls.target).normalize():defaultDir.clone();if(dir.y<.08)dir.y=.08;dir.normalize();
  const pos=c.clone().addScaledVector(dir,dist);if(!animate){camera.position.copy(pos);controls.target.copy(c);goal.pos=pos;goal.target=c;goal.t=1;return;}
  goal.from={pos:camera.position.clone(),target:controls.target.clone()};goal.pos=pos;goal.target=c;goal.t=0;}
 let userMoved=false;controls.addEventListener('start',()=>{goal.t=1;userMoved=true;hideHint();});
 app.refit=()=>{userMoved=false;fit(true);};

 // What kind each block is: a small tag beside it, kept clear of the others (the block that is playing or selected goes first, then story order).
 const labels=$('stageLabels'),taken=[];
 function placeTags(st,gd){if(!st.kinds||gd||built.bare){return;}const r=host.getBoundingClientRect();taken.length=0;
  labels.classList.toggle('near',!!hoverId);const first=x=>st.playing>=0&&x.depth===st.playing?0:x.id===hoverId?1:x.id===st.selected?1.5:2;for(const rec of [...items].sort((a,b)=>first(a)-first(b)||a.depth-b.depth||a.order-b.order)){const tag=rec.tag;if(!tag)continue;pv.copy(rec.at).add(bendOffset(rec.sAt,rec.at,pb));const hidden=reveal?.ids.has(rec.id)&&rec.grow.value<rec.sAt;pv.project(camera);
   const x=(pv.x+1)/2*r.width,y=(1-pv.y)/2*r.height,w=tag.offsetWidth||60,clash=taken.some(b=>x<b.x+b.w+4&&x+w+4>b.x&&Math.abs(y-b.y)<19),show=!hidden&&pv.z<1&&!clash&&x>0&&y>0&&x<r.width&&y<r.height;
   tag.style.opacity=show?1:0;if(!show)continue;taken.push({x,y,w});tag.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;tag.classList.toggle('on',first(rec)===0);tag.classList.toggle('hot',first(rec)>0&&first(rec)<2);}}
 // Picking and hover labels.
 // Picking projects points on each bent centreline to the screen, so it matches what the wind has moved.
 const tip=$('stageTip'),pv=new THREE.Vector3(),pb=new THREE.Vector3();let down=null,hover=null,hoverId=null;
 function pick(ev){if(built.kit)return null;const r=canvas.getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top,focal=r.height/2/Math.tan(THREE.MathUtils.degToRad(camera.fov/2));let best=null,bestD=Infinity;
  for(const c of pickPoints){pv.copy(c.p).add(bendOffset(c.s,c.p,pb));const dist=pv.distanceTo(camera.position);pv.project(camera);if(pv.z>1)continue;
   const d=Math.hypot((pv.x+1)/2*r.width-x,(1-pv.y)/2*r.height-y)-(c.r/dist*focal+5);if(d<bestD){bestD=d;best=c;}}
  return best&&bestD<=0?best:null;}
 canvas.addEventListener('pointerdown',ev=>{down={x:ev.clientX,y:ev.clientY};});
 canvas.addEventListener('pointerup',ev=>{if(down&&Math.hypot(ev.clientX-down.x,ev.clientY-down.y)<5){const hit=pick(ev);if(hit)app.select(hit.id,hit.port);}down=null;});
 canvas.addEventListener('pointermove',ev=>{hover=ev;});
 canvas.addEventListener('pointerleave',()=>{hover=null;hoverId=null;tip.hidden=true;canvas.classList.remove('pointing');});
 function updateHover(st){if(!hover)return;const ev=hover;hover=null;const hit=down?null:pick(ev),item=hit&&st.layout.get(hit.id);canvas.classList.toggle('pointing',!!item);tip.hidden=!item;hoverId=item?hit.id:null;if(!item)return;
  const r=host.getBoundingClientRect(),n=item.node,pitch=n.type==='leaf'?' · '+M.note(M.resonance(item,st.design)).name:'';
  const type=M.TYPES[n.type].label,sub=[n.label!==type?type:'',pitch.slice(3)].filter(Boolean).join(' · ');
  const lines=hit.port!==undefined?['Open bud','Click, then choose a block to grow here']:[n.label,sub];tip.replaceChildren(Object.assign(document.createElement('strong'),{textContent:lines[0]}),...(lines[1]?[Object.assign(document.createElement('span'),{textContent:lines[1]})]:[]));
  tip.style.left=(ev.clientX-r.left)+'px';tip.style.top=(ev.clientY-r.top)+'px';}
 let hintTimer=setTimeout(hideHint,9000);
 function hideHint(){clearTimeout(hintTimer);$('stageHint').classList.add('gone');}

 // The assembly guide's pose. g.pos counts steps: step i runs while pos goes from i to i+1, and its part glues (halves), seats,
 // takes its clip and then its sprays, in that order. Taking apart runs the same pose backward, except that glued halves stay glued.
 const ph=(t,a,b)=>{const x=Math.min(1,Math.max(0,(t-a)/(b-a)));return x*x*x*(x*(x*6-15)+10);},kitDir=new THREE.Vector3(.72,.3,1).normalize();
 function poseKit(g,dt){kitE+=((g.explode?1:0)-kitE)*Math.min(1,dt*5);if(Math.abs(kitE-(g.explode?1:0))<.001)kitE=g.explode?1:0;
  const E=kitE,stepOf=new Map(g.steps.map((s,i)=>[s.id||s.kind,i])),run=i=>i===undefined?1:Math.min(1,Math.max(0,g.pos-i)/.72);kitOff=new Map();
  const place=p=>{if(kitOff.has(p.id))return kitOff.get(p.id);const up=kitParts.get(p.parent),t=run(stepOf.get(p.id)),two=p.a.length>0&&!g.apart,o={on:t>0,base:new THREE.Vector3(),body:new THREE.Vector3()};
   const h=two?ph(t,0,.3):1,s=two?ph(t,.3,.66):ph(t,0,.6),c=two?ph(t,.66,.84):ph(t,.6,.82),f=two?ph(t,.84,1):ph(t,.82,1);
   if(up)o.base.copy(place(up).base).addScaledVector(p.dir,E*GAP);o.body.copy(o.base).addScaledVector(p.dir,(1-s)*REACH);kitOff.set(p.id,o);
   for(const m of p.body){m.position.copy(o.body);m.visible=o.on;}
   for(const [list,sign]of [[p.a,-1],[p.b,1]])for(const m of list){m.position.copy(o.body).addScaledVector(Zax,sign*((1-h)*.3+E*.13));m.visible=o.on;}
   for(const m of p.clip){m.position.copy(o.base).addScaledVector(p.dir,-E*GAP/2).addScaledVector(Zax,(1-c)*.55);m.visible=o.on&&c>0&&!!p.parent;}
   for(const m of p.spray){m.position.copy(o.base).addScaledVector(p.dir,(1-f)*.34).addScaledVector(m.userData.side,E*.2);m.visible=o.on&&f>0;}
   return o;};
  for(const p of kitParts.values())place(p);
  const b=ph(run(stepOf.get('base')),0,1),top=BASE_Y+.05;baseDisc.position.y=BASE_Y+.025+(1-b)*.5;stem.position.y=top/2+(1-b)*.5;baseDisc.visible=stem.visible=g.pos>0;roots.visible=false;capS=ph(run(stepOf.get('caps')),0,.6);
  // The camera goes to the part being worked on, with the part it joins; between steps it shows the whole kit.
  const view=[g.focus,g.explode,g.steps.length,kitParts.size].join();if(view!==kitView){const entering=!kitView;kitView=view;const box=new THREE.Box3(),e=g.explode?1:0,put=q=>box.union(q.box.clone().translate(q.ex.clone().multiplyScalar(e))),cur=kitParts.get(g.focus);
   if(cur){put(cur);if(kitParts.has(cur.parent))put(kitParts.get(cur.parent));box.expandByScalar(.3);}else if(g.focus==='base')box.setFromCenterAndSize(new THREE.Vector3(0,BASE_Y+.2,0),new THREE.Vector3(1.6,1.2,1));
   else{for(const q of kitParts.values())put(q);box.expandByPoint(new THREE.Vector3(0,BASE_Y,0)).expandByScalar(.35);}
   frameBox=box;fit(true,entering?kitDir:undefined);}}
 function leaveKit(){kitE=0;kitOff=new Map();capS=1;baseDisc.position.y=BASE_Y+.025;stem.position.y=(BASE_Y+.05)/2;stem.visible=roots.visible=true;baseDisc.visible=document.body.dataset.mode==='print';}

 // ---- The hand the scene is painted in (app.state().scene.style). A photograph is the scene as it is drawn. Every other hand draws the scene to a picture first and then works it up in two passes.
 // First the brush (paint): each point takes the colour of the calmest of eight wedges around it, weighted, with the hand wandering a little, so that leaf and grass gather into strokes with clean edges
 // and nothing turns to blocks or blur. Then the finish: the paint's own relief catches the light as impasto does, a line is drawn where depth or tone breaks, the tones are set in washes,
 // and for a blue-and-green painting every colour is laid in its mineral: malachite for what is green, azurite for what is blue or in shade, ochre for what is warm, vermilion for a strong red, ink for what is grey, bare silk for the sky.
 // A dream is not brushed at all: it is too clear, in hard warm light with cold shadows.
 const V3=(x,y,z)=>new THREE.Vector3(x,y,z),HANDS={photo:null,
  real:{sharp:.9,sat:1.22,con:1.16,vig:.25,bloom:.22},
  qinglu:{paint:3.4,map:1,edge:1,gain:1.08,edgeCol:'#1b1e20',farEdge:'#a37a26',paper:.8,paperCol:'#e6cf9f',sat:1.05,con:1.02,vig:.15,grain:.3},
  classical:{paint:5,relief:.9,sat:.88,con:1.14,shadow:V3(1,.84,.6),light:V3(1.08,1,.8),vig:.75,paper:.22,paperCol:'#d9c69c'},
  russian:{paint:6.5,relief:1.1,sat:.82,con:1.1,shadow:V3(.8,.9,1.02),light:V3(1.02,1,.93),vig:.35,paper:.18,paperCol:'#cfd1c9'},
  dali:{sharp:.7,sat:1.38,con:1.22,shadow:V3(.6,.66,1.12),light:V3(1.2,1.03,.74),vig:.5,bloom:.3,grain:.2},
  anime:{paint:2.4,poster:5,edge:.7,edgeCol:'#262b40',farEdge:'#262b40',sat:1.3,con:1.05,bloom:.55,light:V3(1.03,1.03,1.07),gain:1.08}};
 const post=(()=>{const rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:compact?0:4,depthTexture:new THREE.DepthTexture(4,4)}),paint=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,depthBuffer:false}),
   u={tColor:{value:rt.texture},tPaint:{value:paint.texture},tDepth:{value:rt.depthTexture},uPx:{value:new THREE.Vector2(1,1)},uPxA:{value:new THREE.Vector2(1,1)},uTime:U.uTime,uNear:{value:.1},uFar:{value:300},
    uPaint:{value:0},uPoster:{value:0},uEdge:{value:0},uPaper:{value:0},uSat:{value:1},uCon:{value:1},uVig:{value:0},uGrain:{value:0},uRelief:{value:0},uBloom:{value:0},uSharp:{value:0},uMap:{value:0},uGain:{value:1},uEdgeCol:{value:new THREE.Color()},uFarEdge:{value:new THREE.Color()},uPaperCol:{value:new THREE.Color('#ffffff')},uShadow:{value:V3(1,1,1)},uLight:{value:V3(1,1,1)}};
  const vertexShader='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',noise=`float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
`;
  const brush=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader,fragmentShader:`uniform sampler2D tColor;uniform vec2 uPxA;uniform float uPaint;varying vec2 vUv;
${noise}vec3 tone(vec2 uv){vec3 c=texture2D(tColor,uv).rgb;return c/(1.+lum(c));}
void main(){float R=uPaint;vec2 uv=vUv+(vec2(vn(vUv/uPxA/(R*3.5)),vn(vUv/uPxA/(R*3.5)+17.))-.5)*uPxA*R*.9;vec3 c0=tone(uv);vec4 acc=vec4(0.);
 for(int k=0;k<8;k++){vec3 m=c0,s=c0*c0;float w=1.;
  for(int r=1;r<=3;r++)for(int a=-1;a<=1;a++){float ang=(float(k)+float(a)*.34)*.7854,g=exp(-.16*float(r*r));vec3 c=tone(uv+vec2(cos(ang),sin(ang))*float(r)/3.*R*uPxA);m+=c*g;s+=c*c*g;w+=g;}
  m/=w;s=abs(s/w-m*m);float wt=pow(1.+(s.r+s.g+s.b)*2500.,-6.);acc+=vec4(m*wt,wt);}
 vec3 c=acc.rgb/max(acc.a,1e-20);gl_FragColor=vec4(c/(1.-min(lum(c),.97)),1.);}`}));brush.frustumCulled=false;
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader,fragmentShader:glsl(`uniform sampler2D tColor,tPaint,tDepth;uniform vec2 uPx;uniform float uTime,uNear,uFar,uPaint,uPoster,uEdge,uPaper,uSat,uCon,uVig,uGrain,uRelief,uBloom,uSharp,uMap,uGain;uniform vec3 uEdgeCol,uFarEdge,uPaperCol,uShadow,uLight;varying vec2 vUv;
${noise}float lin(vec2 uv){float z=texture2D(tDepth,uv).x*2.-1.;return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear));}
vec3 seen(vec2 uv){return uPaint>0.?texture2D(tPaint,uv).rgb:texture2D(tColor,uv).rgb;}
vec3 hsv(vec3 c){vec4 K=vec4(0.,-1./3.,2./3.,-1.),p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g)),q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-10)),d/(q.x+1e-10),q.x);}
void main(){vec2 uv=vUv,ex=vec2(uPx.x,0.),ey=vec2(0.,uPx.y);vec3 c=seen(uv);
 if(uSharp>0.){vec3 b=(texture2D(tColor,uv+ex).rgb+texture2D(tColor,uv-ex).rgb+texture2D(tColor,uv+ey).rgb+texture2D(tColor,uv-ey).rgb)*.25;c=max(c+(c-b)*uSharp,0.);}
 if(uBloom>0.){vec3 g=vec3(0.);for(int i=0;i<8;i++){float a=float(i)*.785;vec2 o=vec2(cos(a),sin(a));g+=max(texture2D(tColor,uv+o*uPx*7.).rgb-.85,0.)+max(texture2D(tColor,uv+o*uPx*17.).rgb-.85,0.)*.6;}c+=g/8.*uBloom;}
 float d=lin(uv),sky=step(uFar*.55,d),e=0.,l0=lum(c);
 // The line: drawn where depth breaks and where the painted tones break, thicker and thinner as a brush is.
 if(uEdge>0.){float wv=.9+1.3*vn(uv/uPx/46.);vec2 ax=ex*wv*1.5,ay=ey*wv*1.5;float gx=lin(uv+ax)-lin(uv-ax),gy=lin(uv+ay)-lin(uv-ay);e=smoothstep(.02,.09,length(vec2(gx,gy))/d);
  float lx=lum(seen(uv+ax))-lum(seen(uv-ax)),ly=lum(seen(uv+ay))-lum(seen(uv-ay));e=max(e,smoothstep(.3,.7,length(vec2(lx,ly))/(l0+.12))*.4);}
 // Impasto: the paint stands up where one stroke meets the next, and the canvas shows through it.
 float relief=0.;if(uRelief>0.){vec2 g=vec2(lum(seen(uv+ex*2.5))-lum(seen(uv-ex*2.5)),lum(seen(uv+ey*2.5))-lum(seen(uv-ey*2.5)))/(l0+.2);
  relief=clamp(dot(g,vec2(-.75,.66))*1.6,-.3,.4)+(vn(uv/uPx/vec2(2.,22.)+vn(uv/uPx/60.)*9.)-.5)*.16+sin(uv.x/uPx.x*1.3)*sin(uv.y/uPx.y*1.3)*.035;}
 float l=lum(c);c=mix(vec3(l),c,uSat);c=max((c-.18)*uCon+.18,0.);c*=mix(uShadow,uLight,smoothstep(0.,.55,l))*uGain;
 // Flat tones: the value is set in steps, the colour is kept.
 if(uPoster>0.){float v=sqrt(clamp(lum(c),0.,4.)),b=v*uPoster,q=(floor(b)+smoothstep(.36,.64,fract(b)))/uPoster;c*=(q*q+.003)/(v*v+.003);}
 if(uMap>.5){vec3 h=hsv(min(c,vec3(1.)));float v=sqrt(clamp(lum(c)*1.7,0.,1.)),b=v*4.,t=(floor(b)+smoothstep(.3,.7,fract(b)))/4.,hue=h.x*360.,wg=smoothstep(30.,52.,hue)*(1.-smoothstep(160.,190.,hue)),wb=smoothstep(160.,190.,hue)*(1.-smoothstep(265.,300.,hue)),ww=1.-wg-wb,sat=smoothstep(.07,.28,h.y);
  vec3 green=mix(vec3(.035,.13,.2),vec3(.17,.5,.36),t),blue=mix(vec3(.03,.075,.2),vec3(.13,.34,.6),t),warm=mix(vec3(.17,.1,.07),vec3(.74,.52,.3),t);
  warm=mix(warm,mix(vec3(.3,.06,.04),vec3(.72,.17,.1),t),smoothstep(.55,.85,h.y)*(1.-smoothstep(18.,42.,min(hue,360.-hue))));green=mix(green,vec3(.62,.6,.3),smoothstep(.8,1.,t)*.5);
  vec3 pal=mix(mix(vec3(.07,.08,.09),uPaperCol,t*t),green*wg+blue*wb+warm*ww,sat);c=mix(c,pal,.88);
  vec3 silk=uPaperCol*(.82+.1*vn(uv*vec2(3.,8.)+2.))*mix(1.,.88,uv.y);c=mix(c,silk,sky*.95);c=mix(c,silk,(1.-sky)*smoothstep(40.,150.,d)*.6);}
 c*=1.+uRelief*relief;
 c=mix(c,mix(uEdgeCol,uFarEdge,smoothstep(18.,60.,d)),e*uEdge*(1.-sky));
 if(uPaper>0.){float fib=vn(uv/uPx/vec2(2.,9.))*.5+vn(uv/uPx/vec2(11.,3.))*.5;c*=1.+(fib-.5)*.3*uPaper;c=mix(c,c*uPaperCol*1.3,uPaper*.55);}
 vec2 q=vUv-.5;c*=1.-uVig*dot(q,q)*1.5;c+=(h21(vUv/uPx+fract(uTime))-.5)*uGrain*.05;gl_FragColor=vec4(max(c,0.),1.);`)}));quad.frustumCulled=false;
  const stage=new THREE.Scene(),easel=new THREE.Scene();stage.add(quad);easel.add(brush);return {rt,paint,u,stage,easel,cam:new THREE.OrthographicCamera(-1,1,1,-1,0,1),name:'photo',on:false};})();
 function setHand(name){const h=HANDS[name]||null,u=post.u;post.name=name;post.on=!!h;/* seeds and streaks of wind are specks a brush would not paint */seeds.visible=streaks.visible=!(h&&h.paint);if(!h)return;u.uPaint.value=h.paint||0;u.uPoster.value=h.poster||0;u.uEdge.value=h.edge||0;u.uPaper.value=h.paper||0;u.uSat.value=h.sat??1;u.uCon.value=h.con??1;u.uVig.value=h.vig||0;u.uGrain.value=h.grain??.5;u.uRelief.value=h.relief||0;u.uBloom.value=h.bloom||0;u.uSharp.value=h.sharp||0;u.uMap.value=h.map||0;u.uGain.value=h.gain||1;
  u.uEdgeCol.value.set(h.edgeCol||'#000000');u.uFarEdge.value.set(h.farEdge||h.edgeCol||'#000000');u.uPaperCol.value.set(h.paperCol||'#ffffff');u.uShadow.value.copy(h.shadow||V3(1,1,1));u.uLight.value.copy(h.light||V3(1,1,1));}
 // Frame loop: runs only while the stage is visible.
 const clock=new THREE.Clock(),tmp=new THREE.Vector3(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0);
 let speed=0;
 // Mist covers the stage while its textures arrive and its shaders are first compiled (the first frames stall), then lifts as the tree grows up out of it.
 let fogFrom=0,fogLast=0,steady=0;const fog=$('stageFog');
 function liftFog(){fog.classList.add('lifting');built.ids=new Set();built.layout=null;/* so the tree grows from the ground as the mist clears */setTimeout(()=>fog.remove(),2600);}
 function frame(){const dt=Math.min(clock.getDelta(),.05),now=performance.now()/1000,st=app.state(),motion=calm?.35:1;
  if(fog?.isConnected&&!fog.classList.contains('lifting')){const t=performance.now();fogFrom||=t;steady=texturesIn&&built.layout&&fogLast&&t-fogLast<80?steady+1:0;fogLast=t;if(steady>=5||t-fogFrom>12000)liftFog();}
  if(st.scene&&st.scene.place+st.scene.season+st.scene.sky+(st.scene.painted||'')+(st.scene.architecture||'')+JSON.stringify(st.scene.set||'')!==env.key){setScene(st.scene);built.layout=null;}
  if(st.layout!==built.layout||st.design.print.bore!==built.bore||st.design.print.wall!==built.wall||(document.body.dataset.mode==='print')!==built.bare||(document.body.dataset.mode==='print'&&!!st.guide)!==built.kit){const was=built.kit;rebuild(st);if(was&&!built.kit)leaveKit();}
  // While parts are being put together the air is still, so each one moves only as the guide moves it.
  const gd=built.kit?st.guide:null;asm+=((gd?1:0)-asm)*Math.min(1,dt*4);
  const w=app.wind(now);speed+=(w.speed-speed)*Math.min(1,dt*2.5);const n=Math.min(1,speed/14),c=Math.cos(w.angle),s=Math.sin(w.angle);
  U.uTime.value=now;const lean=n**1.3*.7*motion*(1-asm);U.uBend.value.set(lean*c,lean*s*.18,0);U.uTurb.value=Math.min(1,speed/10)*(.35+.65*w.gust)*motion*(1-asm);
  G.uLean.value=n**1.2*.9*c*motion;G.uTurb.value=Math.min(1,speed/9)*(.3+.7*w.gust)*motion;G.uPhase.value+=dt*(.25+speed*.3*c)*motion;
  S.uDir.value.set(c,s,0);S.uTravel.value+=dt*(.4+speed*.45)*motion;S.uLen.value=.35+speed*.11;S.uOpacity.value=calm?0:Math.min(1,speed/5)*.42;
  P.uTravel.value+=dt*(.25+speed*.3)*motion;P.uOpacity.value=calm?0:Math.min(1,Math.max(0,(speed-.6)/4))*.95*env.seeds;
  // What falls goes with the wind; in a storm, lightning now and then.
  F.uSunV.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);F.uThru.value=env.sc.stars?0:env.sc.cloud>=.9?.12:.5*env.sc.sunI/2.6;
  {const wv=Math.min(1,speed/12),dx=c,dz=.28,l=Math.hypot(dx,dz);W.uWind.value=wv;W.uGust.value=w.gust;W.uDirW.value.set(dx/l,dz/l);const run=dt*(.006+wv*.09)*motion;W.uDriftA.value.addScaledVector(W.uDirW.value,run);W.uDriftB.value.addScaledVector(W.uDirW.value,run*.55);W.uRoll.value+=dt*(.5+wv*2.6)*motion;}
  if(fire.visible){const fl=.8+.14*Math.sin(now*11.3)+.1*Math.sin(now*17.7+1.3)+.06*Math.sin(now*29.1);fireLight.intensity=calm?34:34*fl;fireGlow.material.opacity=.38+.14*fl;flameU.uLean.value=c*Math.min(1,speed/9);}
  A.uDrift.value=c*speed*(env.fall==='rain'?.012:env.fall==='snow'?.16:.1);A.uSlant.value=-c*Math.min(.5,speed*.04);
  if(env.sc.hard&&!calm){env.nextFlash-=dt;if(env.nextFlash<0){env.flash=1;env.nextFlash=5+Math.random()*9;}}env.flash*=Math.exp(-dt*(env.flash>.6?22:5));if(env.flash>.55&&Math.random()<.3)env.flash=1;K.uFlash.value=env.flash;hemi.intensity=env.sc.hemi+env.flash*3.2;
  if(reveal){reveal.t+=dt;const k=Math.min(1,reveal.t/reveal.dur),cur=reveal.from+(reveal.to-reveal.from)*(1-(1-k)**2.2);for(const r of items)if(reveal.ids.has(r.id))r.grow.value=k<1?cur:1e9;reveal.cur=cur;if(k>=1)reveal=null;}
  // The canopy thins while building (so buds and limbs stay easy to reach) and is put away for making; it stirs with the music.
  {const modeNow=document.body.dataset.mode,want=modeNow==='print'?0:modeNow==='build'?.62:1;F.uFoliage.value+=(want-F.uFoliage.value)*Math.min(1,dt*4);F.uCur.value=reveal?reveal.cur??reveal.from:1e9;
   const loud=st.playing>=0?.5+Math.min(.5,(window.TreePlayer?.level()||0)*5):0;F.uPlay.value=st.playing;F.uPulse.value+=(loud-F.uPulse.value)*Math.min(1,dt*6);
   const twigs=F.uFoliage.value>.04,clips=modeNow==='build'||modeNow==='print';for(const m of boughs)m.visible=twigs;for(const m of clipRings)m.visible=clips;}
  if(gd)poseKit(gd,dt);
  // The block the music is playing glows gold; the selected block glows in its own colour.
  for(const r of items){const playing=st.playing>=0&&r.depth===st.playing,target=gd?(r.id===gd.focus?.3:0):playing?.38:r.id===st.selected?.3:0;r.glow+=(target-r.glow)*Math.min(1,dt*9);r.mat.emissive.copy(playing?gold:r.base);r.mat.emissiveIntensity=r.glow;}
  for(const L of ends){const grown=reveal?.ids.has(L.id)?Math.min(1,Math.max(0,(reveal.cur-L.s)/.12)):1,g=grown*grown*(3-2*grown);
   L.mesh.position.copy(L.tip).add(bendOffset(L.s,L.tip,tmp));L.mesh.visible=g>.001;L.mesh.scale.copy(L.sv).multiplyScalar(g);
   // In the guide a Voice leaf rides on its part, bud caps go on in the last step, and unprinted adornments are put away.
   if(gd){const o=kitOff.get(L.id);if(!o||L.kind!=='voice'&&L.kind!=='bud')L.mesh.visible=false;else if(L.kind==='voice'){L.mesh.position.add(o.body);L.mesh.visible=o.on;}
    else{L.mesh.position.add(o.base).addScaledVector(tmp.set(0,1,0).applyQuaternion(L.base),(1-capS)*.3+kitE*.14);L.mesh.visible=capS>0;}}
   if(L.kind==='fruit'){L.mesh.rotation.set(Math.sin(now*1.3+L.phase)*.1*U.uTurb.value*motion,0,(U.uBend.value.x*.9+Math.sin(now*1.7+L.phase)*(.04+.25*U.uTurb.value))*motion);continue;}
   const voice=L.kind==='voice',level=voice?(L.level+=((app.levels.get(L.id)||0)-L.level)*Math.min(1,dt*5)):0,amp=voice?.1+.45*level+.35*U.uTurb.value:L.kind==='leaf'?.12+.5*U.uTurb.value:.04+.14*U.uTurb.value;
   const flutter=Math.sin(now*(4.2+L.phase*.4)+L.phase*6)*amp*motion,tilt=Math.sin(now*3.1+L.phase*4)*(.04+.18*U.uTurb.value)*motion;
   L.mesh.quaternion.copy(L.base).multiply(q1.setFromAxisAngle(Y,flutter)).multiply(q2.setFromAxisAngle(X,tilt));
   if(L.kind==='bud'){const on=st.attachment?.node===L.id&&st.attachment.port===L.port;L.mesh.material.emissive.set(C.glow);L.mesh.material.emissiveIntensity=on?.35+.25*Math.sin(now*3):0;}
   if(voice){const fl=st.flaps,fi=gd?gd.steps.findIndex(s=>s.kind==='flap'&&s.at===L.id):-1;L.pivot.visible=L.servo.visible=!!fl&&!gd||fi>=0&&gd.pos>fi+.4;L.pivot.rotation.y=fl&&!gd?-(fl.get(L.id)||0)*1.35:0;L.material.emissiveIntensity=level*.55+(L.id===st.selected?.12:0);L.halo.position.copy(L.mesh.position).addScaledVector(L.dir,.2*L.size);L.halo.material.opacity=level*.55*g;}}
  while(app.pulses.length){const p=app.pulses.shift(),L=leaves.find(v=>v.id===p.id),ring=rings.find(r=>!r.mesh.visible)||rings[0];if(!L)continue;
   Object.assign(ring,{age:0,vel:p.vel});ring.mesh.visible=true;ring.mesh.position.copy(L.halo.position);}
  for(const r of rings){if(!r.mesh.visible)continue;r.age+=dt;const k=r.age/r.life;if(k>=1){r.mesh.visible=false;continue;}
   r.mesh.scale.setScalar(.1+(1-(1-k)**3)*.8);r.mesh.material.opacity=.36*r.vel*(1-k)**1.8;r.mesh.quaternion.copy(camera.quaternion);}
  if(goal.t<1&&goal.from){goal.t=Math.min(1,goal.t+dt/.9);const e=1-(1-goal.t)**3;camera.position.lerpVectors(goal.from.pos,goal.pos,e);controls.target.lerpVectors(goal.from.target,goal.target,e);}
  controls.update();sky.position.copy(camera.position);backdrop.position.copy(camera.position);if(backdrop.visible){camera.getWorldDirection(tmp);BD.uTilt.value=.62*Math.max(0,-tmp.y)/Math.max(.2,Math.hypot(tmp.x,tmp.z));floor.position.y=ground.position.y;}if(yard.visible&&yardKit)yardKit.open(camera.position);if(settlement&&settlement.g.visible)settlement.open(camera.position);if(stageSet&&stageSet.count){stageSet.open(camera.position);stageSet.tick(now);}
  // Haze starts just in front of the tree at any zoom, so a distant camera (a tall phone screen) does not fog it out.
  const cd=camera.position.distanceTo(controls.target);/* mist is carried by the land's own haze; the tree and the grass keep their colour */{const hz=Math.max(.6,env.haze);scene.fog.near=cd-2-4*(1-hz);scene.fog.far=cd+2+25*hz;}S.uFogNear.value=cd*.6;S.uFogFar.value=cd*1.8;updateHover(st);
  placeTags(st,gd);
  // The water's mirror: the scene seen from below the surface, looking up, drawn before the real view.
  if(water.visible&&mirror&&W.uMirror.value>0){const h=water.position.y;mirrorCam.fov=Math.min(110,camera.fov*2);mirrorCam.aspect=1;mirrorCam.near=.1;mirrorCam.far=300;mirrorCam.position.set(camera.position.x,2*h-camera.position.y,camera.position.z);tmp.copy(controls.target);tmp.y=2*h-tmp.y;mirrorCam.lookAt(tmp);mirrorCam.updateProjectionMatrix();mirrorCam.updateMatrixWorld();
   W.uTex.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);clip.constant=-h-.02;water.visible=false;falling.visible=false;renderer.clippingPlanes=[clip];renderer.shadowMap.autoUpdate=false;
   renderer.setRenderTarget(mirror);renderer.render(scene,mirrorCam);renderer.setRenderTarget(null);renderer.clippingPlanes=[];renderer.shadowMap.autoUpdate=true;water.visible=true;falling.visible=!!env.fall&&!calm&&!(env.fall==='leaves'&&st.design.tree==='pine');}
  // Make shows the printed thing plainly; everywhere else the scene is painted in its hand.
  {const hand=document.body.dataset.mode==='print'?'photo':st.scene?.painted?/* the painter has already painted the setting in the story's manner */'real':st.scene?.style||'photo';if(hand!==post.name)setHand(hand);}
  if(post.on){post.u.uNear.value=camera.near;post.u.uFar.value=camera.far;renderer.setRenderTarget(post.rt);renderer.render(scene,camera);if(post.u.uPaint.value>0){renderer.setRenderTarget(post.paint);renderer.render(post.easel,post.cam);}renderer.setRenderTarget(null);renderer.render(post.stage,post.cam);}else renderer.render(scene,camera);}

 function resize(){const r=host.getBoundingClientRect();if(!r.width||!r.height)return;renderer.setSize(r.width,r.height,false);{const k=renderer.getPixelRatio(),w=Math.round(r.width*k),h=Math.round(r.height*k);post.rt.setSize(w,h);post.u.uPx.value.set(1/w,1/h);/* the brush works at the size of the page, not of the screen's pixels */{const pw=Math.round(r.width),ph=Math.round(r.height);post.paint.setSize(pw,ph);post.u.uPxA.value.set(1/pw,1/ph);}}const I=app.insets();camera.setViewOffset(I.w,I.h,(I.r-I.l)/2,(I.b-I.t)/2,I.w,I.h);if(bounds&&!userMoved)fit(false);}
 // A still of the stage as it is now, and the canvas itself for recording.
 app.capture=()=>{if(host.hidden)return null;frame();return canvas;};
 new ResizeObserver(resize).observe(host);
 // How often the stage is drawn. Each frame draws the scene twice (the water's mirror, then the view) with shadows, so a stage that is only swaying in the wind
 // is drawn 30 times a second, and anything that moves on purpose (a hand on the stage or the controls, the music, a tree growing, the camera gliding, the
 // assembly guide, the mist) gets 60. Never more than 60, even on a 120 Hz screen.
 let lastDraw=0,busyUntil=0;const busy=()=>{busyUntil=performance.now()+1500;};
 for(const type of ['pointerdown','pointermove','wheel','keydown'])addEventListener(type,busy,{passive:true,capture:true});controls.addEventListener('change',busy);
 function lively(){const st=app.state();return performance.now()<busyUntil||st.playing>=0||!!reveal||goal.t<1||!!st.guide&&built.kit||!!fog?.isConnected||rings.some(r=>r.mesh.visible);}
 function tick(){const t=performance.now();if(t-lastDraw<(lively()?1000/60:1000/30)-2)return;lastDraw=t;frame();}
 let running=false;
 function sync(){const on=!host.hidden;if(on===running)return;running=on;if(on){app.pulses.length=0;resize();clock.getDelta();if(bounds)fit(false);renderer.setAnimationLoop(tick);}else renderer.setAnimationLoop(null);}
 new MutationObserver(sync).observe(host,{attributes:true,attributeFilter:['hidden']});sync();
}

if(renderer)start();
else{const b=document.querySelector('[data-view="scene"]');if(b){b.disabled=true;b.title=app.sceneError;}app.setView('plan');}
