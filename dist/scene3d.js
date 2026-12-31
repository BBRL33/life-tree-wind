/* 3D stage: the printed tree on a stone plinth, in the place, the season and under the sky that suit its story, moving in the app's wind.
   Blender panoramas, ground normals and bark are the base layer. Weather, grain,
   branching, seed-dependent hills and distant groves are added when the story grows.
   The print guide retains the original dimensions and smooth manufactured tubes.
   Reads state through window.LifeTree (app.js). Scene units: 1 = 100 mm; geometry is baked in world space. */
import * as THREE from 'three';
import {createDrift,createWake} from './water-drift.js?v=113';
import {createWalker,collectWalkShapes} from './walk.js?v=113';
import {createWalkBody} from './walk-body.js?v=113';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {blade as leafBlade,blossomShape,bole,rootWood,joinWood} from './botany.js?v=113';
import {createHabitats} from './habitats.js?v=113';
import {createLandmarks} from './landmarks.js?v=113';
import {createWildlife,createMovingBodies} from './wildlife.js?v=113';
import {createNature} from './nature.js?v=113';
import {makeSet,fadeObstruction,clearFade} from './setkit.js?v=113';
import {createArchitecture} from './architecture.js?v=113';

import {initGraphics} from './graphics.js?v=113';
if(window.LifeTree)window.LifeTree.graphics=await initGraphics(THREE);

const app=window.LifeTree||{woods:true},M=window.TreeModel,host=document.getElementById('stage3d'),$=id=>document.getElementById(id);
const MM=.01,BASE_Y=-.22,GROUND_Y=-.8,LEAF=1.5;
let calm=window.DodonaUI?.reduced()??matchMedia('(prefers-reduced-motion: reduce)').matches;
window.addEventListener?.('dodona-preferences',()=>{calm=window.DodonaUI.reduced();});
const compact=matchMedia('(max-width: 820px)').matches;
const nature=createNature(THREE,compact);
const C={sky:'#d9e2dc',horizon:'#ebe7da',sun:'#fbf0da',ground:'#8a9872',stone:'#e4dfd2',inset:'#d6d0c0',cream:'#ede7d7',ink:'#284c42',glow:'#f2c27a',leaf:'#7fa665',rib:'#3f6a45',streak:'#6f8a78',bark:'#6f5a48',root:'#665241',petal:'#eaa3ad',fruit:'#c4553a',bud:'#9cc47c'};

const graphics=app.graphics;
let renderer=graphics?graphics.renderer:new THREE.WebGLRenderer({antialias:true});
if(!renderer)app.sceneError='The 3D view needs WebGPU or WebGL 2.';
// Sky and backdrop textures can start a second batch during the first frame.
const startup=$('startup'),startupStatus=$('startupStatus');
function openingStatus(message){
 if(startup?.open&&startupStatus&&startupStatus.textContent!==message)startupStatus.textContent=message;
}
let texturesIn=false,fontsIn=!document.fonts;
if(document.fonts)document.fonts.ready.finally(()=>{fontsIn=true;});
THREE.DefaultLoadingManager.onStart=()=>{texturesIn=false;openingStatus('Loading textures…');};
THREE.DefaultLoadingManager.onLoad=()=>{texturesIn=true;};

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
function bendable(material,grow={value:1e9}){material.userData.grow=grow;material.onBeforeCompile=shader=>{Object.assign(shader.uniforms,U,{uGrow:grow});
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
function buildSettlement(kind,architecture,{hazed,seeded,glowTex,groundTextures={},compact=false,variant,woodsFloor=null,skylineOnly=false}){
 const motorCourt=kind==='city'&&(variant==='parking'||variant==='roadside');
 const g=new THREE.Group(),factory=createArchitecture({hazed,seeded}),blocks=[],ownedMeshes=[],batches=new Map(),materials=new Map(),geos={box:new THREE.BoxGeometry(1,1,1),round:new THREE.CylinderGeometry(1,1,1,12)},lights=[],roadPlan=[],buildingBounds=[],town=kind==='town';
 g.name=town?'Railway town':'City district';
 const colors={road:'#686d70',paving:'#b9b8ae',joint:'#9b9f99',curb:'#c9c8bd',stone:'#929a94',metal:'#3e4c49',rail:'#788386',wood:'#7a6350',mark:'#dbd8c8',ballast:'#7c7970',soil:'#635446',light:'#eee6c8'};
 function mat(id){if(!materials.has(id)){const m=hazed(new THREE.MeshStandardMaterial({color:colors[id],roughness:id==='rail'?.4:id==='metal'?.55:.93,...(id==='rail'?{metalness:.7}:{}),...(id==='light'?{emissive:'#ffcf8a',emissiveIntensity:.05}:{}),...(id==='soil'&&groundTextures.earth?{map:groundTextures.earth.map,normalMap:groundTextures.earth.nor}:{})}));materials.set(id,m);}return materials.get(id);}
 const woods=!!woodsFloor;
 let districtBase=null;
 function part(shape,id,size,pos,rotation=[0,0,0]){
  if(skylineOnly&&districtBase==null)return;
  if(districtBase!=null){
   pos=[pos[0],pos[1]+districtBase,pos[2]];
  }else if(woods){
   size=size.slice();pos=pos.slice();
   for(const i of [0,2]){
    const low=Math.max(-20,pos[i]-size[i]/2),high=Math.min(i===2?13:20,pos[i]+size[i]/2);
    if(high<=low)return;
    pos[i]=(low+high)*.5;size[i]=high-low;
   }
  }
  const key=shape+id;if(!batches.has(key))batches.set(key,{shape,id,items:[]});
  batches.get(key).items.push({size,pos,rotation:rotation.length===3?[...rotation,'XYZ']:rotation});}
 const box=(id,w,h,d,x,y,z,rotation)=>part('box',id,[w,h,d],[x,y,z],rotation),round=(id,r,h,x,y,z)=>part('round',id,[r,h,r],[x,y,z]);
 const paved=(w,d,x,z)=>{box('paving',w,.14,d,x,.07,z);};
 const road=(x,z,w,d)=>{box('road',w,.095,d,x,.026,z);roadPlan.push({x,z,w,d});};
 mat('road').userData.street=true;
 mat('mark').userData.street=true;
 if(town&&variant==='detail'){
  // Staggered fired-clay setts at the café. Tile short runs so each
  // section retains the same brick scale in the full and miniature town.
  const data=new Uint8Array(128*128*4);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
   const row=y>>4,u=(x+16*(row%2))%128,brick=(u>>5)+row*4;
   const joint=u%32<2||y%16<2,t=joint?.32:.85+.16*Math.sin(brick*48)+.08*Math.sin(4.71*x+8.7*y);
   data.set([84*t,49*t,30*t,255],4*(y*128+x));
  }
  const tex=new THREE.DataTexture(data,128,128);
  tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true;
  mat('road').map=tex;mat('road').color.set('#ffffff');
  mat('road').addEventListener('dispose',()=>tex.dispose());
 }
 const curb=(x,z,w,d)=>box('curb',w,.16,d,x,.08,z);
 // Warning tiles share the actual platform and crossing edges. The small
 // studs use one low-sided instance batch, with no shadow or collision pass.
 colors.ochre='#c4944e';colors.studs='#ecc273';
 geos.stud=new THREE.CylinderGeometry(.019,.026,.012,6);
 function warnings(x,y,z,count,across=false){
  for(let i=0;i<count;i++){
   const offset=(i-(count-1)/2)*.4;
   const u=x+(across?0:offset),v=z+(across?offset:0);
   box('ochre',.395,.008,.395,u,y+.004,v);
   for(const a of [-.145,-.048,.048,.145])for(const b of [-.135,0,.135])
    part('stud','studs',[1,1,1],[u+(across?b:a),y+.014,v+(across?a:b)]);
  }
 }
 const segments=(lo,hi,crossings,gap)=>{const out=[];let from=lo;for(const at of [...crossings].sort((a,b)=>a-b)){if(at+gap<lo||at-gap>hi)continue;if(at-gap>from)out.push([from,at-gap]);from=Math.max(from,at+gap);}if(from<hi)out.push([from,hi]);return out;};
 // Paving carries all buildings and streets; no meadow survives between them.
 box('joint',220,.025,220,0,-.014,0);
 if(town){
  if(variant==='detail'){
   for(let i=-17;i<=17;i++)road(i*6,10,6,5.8);
  }else{
   road(0,10,210,5.8);
   for(let x=-100;x<100;x+=3.2)box('mark',1.55,.012,.08,x,.08,10);
  }
  paved(210,1.9,0,6.05);paved(210,1.8,0,13.85);curb(0,7.08,210,.13);
  if(!woods)curb(0,12.92,210,.13);
  // A single continuous railway through the town, with a properly supported
  // rail section, sleepers, ballast and platforms on both sides of the line.
  // Make one small seamless gravel tile. Distance to the next nearest
  // stone gives a dark crevice, with a lighter face toward one edge.
  if(!buildSettlement.gravel){
   const data=new Uint8Array(128*128*4);
   const sites=Array.from({length:256},(_,i)=>[
    .54*Math.sin(224.62*i),.48*Math.sin(443.79*i),.73+.34*Math.sin(i*11.2)]);
   for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const u=x/8,v=y/8,ix=Math.floor(u),iy=Math.floor(v);
    let first=10,second=10,shade=1;
    for(let j=iy-1;j<=iy+1;j++)for(let i=ix-1;i<=ix+1;i++){
     const site=sites[(j&15)*16+(i&15)],dx=u-i-.5-site[0],dy=v-j-.5-site[1];
     const d=dx*dx+dy*dy;
     if(d<first){second=first;first=d;shade=site[2]-.24*dx-.16*dy;}
     else if(d<second)second=d;
    }
    const value=shade*(.46+.59*Math.min(1,5*(second-first)));
    data.set([145*value,138*value,126*value,255],(y*128+x)*4);
   }
   buildSettlement.gravel=data;
  }
  const gravel=new THREE.DataTexture(buildSettlement.gravel,128,128);
  gravel.wrapS=gravel.wrapT=THREE.RepeatWrapping;gravel.repeat.set((woods?40:210)/1.27,3);
  gravel.colorSpace=THREE.SRGBColorSpace;gravel.generateMipmaps=true;
  gravel.minFilter=THREE.LinearMipmapLinearFilter;gravel.magFilter=THREE.LinearFilter;gravel.needsUpdate=true;
  mat('ballast').map=gravel;mat('ballast').color.set('#ffffff');
  mat('ballast').addEventListener('dispose',()=>gravel.dispose());
  box('ballast',210,.07,3.8,0,.035,-10.25);
  // Keep the top and gauge matched to the Woods continuation. The rail
  // feet rest on the sleepers, with fasteners only near the platform.
  for(let x=-104;x<105;x+=.62){
   box('wood',.21,.085,2.55,x,.0815,-10.25);
   if(Math.abs(x)<12)for(const side of [-1,1])for(const edge of [-1,1]){
    const z=-10.25+side*.72+edge*.117;
    box('metal',.13,.022,.09,x,.14,z);
    round('rail',.024,.021,x,.16,z+edge*.013);
   }
  }
  for(const side of [-1,1]){
   const z=-10.25+side*.72;
   box('rail',210,.035,.115,0,.2125,z);box('metal',210,.051,.046,0,.1695,z);box('rail',210,.02,.19,0,.134,z);
  }
  for(const [z,d]of [[-7.02,2.2],[-13.62,2.6]]){box('stone',51,.38,d,0,.19,z);box('paving',51,.055,d+.04,0,.405,z);const edge=z>-10?z-d/2:z+d/2;box('mark',51,.018,.13,0,.443,edge+(z>-10?.16:-.16));}
  for(const [z,dir]of [[-5.92,1],[-14.92,-1]])for(let step=0;step<2;step++){const h=.34-step*.1;box('stone',2.5,h,.36,0,h/2,z+dir*(.18+step*.32));}
  for(const z of [-7.65,-12.79])warnings(0,.4325,z,16);
  // A platform shelter reads as railway infrastructure at human scale.
  const shelterX=-7,shelterZ=-6.9;for(const x of [-2.8,2.8])for(const z of [-.63,.63]){round('metal',.065,2.8,shelterX+x,1.84,shelterZ+z);box('stone',.22,.16,.22,shelterX+x,.52,shelterZ+z);}
  box('metal',6.5,.13,1.95,shelterX,3.25,shelterZ);box('stone',6.7,.075,2.08,shelterX,3.35,shelterZ,[.035,0,0]);box('metal',2.2,.4,.1,shelterX,2.64,shelterZ-.65);box('light',1.78,.1,.03,shelterX,2.66,shelterZ-.59);
  for(const side of [-1,1])for(let x=26;x<75;x+=2){round('metal',.025,1.1,side*x,.55,-8);box('metal',2.02,.035,.04,side*(x+1),.9,-8);}
 }else{
  // The middle street meets the two side streets at T junctions; no road is
  // allowed to run beneath a building merely to complete a decorative grid.
  for(const z of [-28,-10,32]){road(0,z,210,5.8);for(const [a,b]of segments(-105,105,[-27,27,...(z===-28?[]:[-10.9,10.9])],4.85))for(const side of [-1,1]){paved(b-a,1.8,(a+b)/2,z+side*3.85);curb((a+b)/2,z+side*2.98,b-a,.16);}}
  for(const x of [-27,27]){for(const [lo,hi] of segments(-105,105,[-28,-10,32],2.9))road(x,(lo+hi)/2,5.8,hi-lo);for(const [a,b]of segments(-105,105,[-28,-10,32],4.85))for(const side of [-1,1]){paved(1.8,b-a,x+side*3.85,(a+b)/2);curb(x+side*2.98,(a+b)/2,.16,b-a);}}
  for(const x of [-10.9,10.9]){
   road(x,11,5.5,36.2);
   for(const side of [-1,1]){
    const end=woods&&side*x<0?7.1:28.9;
    paved(1.7,end+6.9,x+side*3.65,(end-6.9)/2);curb(x+side*2.84,(end-7)/2,.14,end+7);
   }
  }
  if(woods){
   road(0,10,16.3,5.8);
   for(const side of [-1,1])for(let j=-3;j<=3;j++)
    box('mark',.179,.014,1.91,side*6+j*.39,.081,10);
  }
  for(const z of [-28,-10,32])for(let x=-100;x<100;x+=3.2)if(![-27,27,-10.9,10.9].some(v=>Math.abs(v-x)<4))box('mark',1.55,.012,.08,x,.08,z);
  for(const x of [-27,27])for(let z=-100;z<100;z+=3.2)if(![-28,-10,32].some(v=>Math.abs(v-z)<4))box('mark',.08,.012,1.55,x,.08,z);
  // Drain gratings, gutters and access covers sit above the finished road.
  for(const side of [-1,1]){
   const x=10.9*side;
   for(const direction of [-1,1]){
    const near=x+side*direction*2.59;
    box('stone',.24,.005,36.18,near,.076,11);
    for(let z=-5;z<28;z+=8){
     box('metal',.32,.014,.7,near,.084,z);
     for(let i=-4;i<=4;i++)box('rail',.31,.014,.031,near,.097,z+i*.071);
    }
   }
   for(const z of [-4,6.5,19]){
    round('metal',.36,.013,x,.081,z);
    round('rail',.291,.014,x,.092,z);
    for(let i=-3;i<=3;i++)box('metal',.36,.009,.027,x,.101,z+i*.061);
   }
  }
  // Crosswalks connect the tree square with the opposite sidewalks.
  for(const side of [-1,1]){
   // Complete both returns where the narrower sidewalks meet the square.
   for(const edge of [6.05,15.4]){
    paved(.35,1.8,side*(edge+.175),-6.15);
   }
   for(const edge of [6.4,13.7]){
    paved(1.7,.15,side*(edge+.85),-6.975);
   }
   curb(side*7.075,-7.02,2.05,.16);
   curb(side*14.725,-7.02,2.05,.16);
   warnings(side*7.73,.14,0,10,true);
   warnings(side*14.07,.14,0,10,true);
  }
  warnings(0,.14,-6.69,10);
  warnings(0,.14,-13.31,10);
  for(let j=-3;j<=3;j++){box('mark',.42,.02,5.3,j*.7,.081,-10);box('mark',5.1,.02,.42,-10.9,.081,j*.7);box('mark',5.1,.02,.42,10.9,.081,j*.7);}
 }
 // Thin strips alias into black dots at a distance. Use pixel-filtered
 // joints on the paving material, including the station platforms.
 paved(12.8,town?10.35:11.2,0,town?-.075:.35);
 mat('paving').userData.paving=true;
 const pit=new THREE.Group(),pitSoil=new THREE.Mesh(new THREE.BoxGeometry(4.56,.025,4.56),mat('soil'));pitSoil.position.y=1;pitSoil.receiveShadow=true;pit.add(pitSoil);
 for(const side of [-1,1]){for(const axis of ['x','z']){const m=new THREE.Mesh(new THREE.BoxGeometry(axis==='x'?.19:4.94,1,axis==='z'?.19:4.94),mat('stone'));m.position.set(axis==='x'?side*2.375:0,.5,axis==='z'?side*2.375:0);m.castShadow=m.receiveShadow=true;pit.add(m);}}g.add(pit);
 // A milled board with a small chamfer on each long edge. Geometry,
 // texture and finish are shared by the seat, back and bin staves.
 if(!motorCourt&&!skylineOnly){
  const board=geos.board=new THREE.BufferGeometry(),vertices=[],tex=[],index=[];
  const profile=[[-.5,-.45],[-.4,-.5],[.4,-.5],[.5,-.45],[.5,.45],[.4,.5],[-.4,.5],[-.5,.45]];
  for(let i=0;i<8;i++){
   const k=vertices.length/3;
   for(const [y,z] of [profile[i],profile[(i+1)%8]])for(const x of [-.5,.5]){
    vertices.push(x,y,z);tex.push(x+.5,i%4===1?y+.5:z+.5);
   }
   index.push(k,k+2,k+1,k+1,k+2,k+3);
  }
  for(const x of [-.5,.5]){
   const start=vertices.length/3;
   for(const [y,z] of profile){vertices.push(x,y,z);tex.push(.49+.02*y,z+.5);}
   for(let i=1;i<7;i++)index.push(start,start+i+(x<0?1:0),start+i+(x<0?0:1));
  }
  board.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  board.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
  board.setIndex(index);board.computeVertexNormals();board.userData.walkKind='box';
  const w=256,h=64,data=new Uint8Array(w*h*4);
  for(let x=0;x<w;x++)for(let y=0;y<h;y++){
   const knot=Math.hypot((x-68)*.43,y-23);
   const grain=y+.76*Math.sin(.07*x+.19*y)+5*Math.exp(-knot*knot*.014);
   const t=1+.095*Math.sin(grain*1.36)+.081*Math.sin(grain*4.08+.6*Math.sin(x*.03))-.34*Math.exp(-.1*knot*knot);
   data.set([161*t,113*t,73*t,255],(y*w+x)*4);
  }
  const map=new THREE.DataTexture(data,w,h);
  map.colorSpace=THREE.SRGBColorSpace;map.generateMipmaps=true;
  map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;map.needsUpdate=true;
  colors.timber='#ffffff';
  const timber=mat('timber');timber.map=map;timber.roughness=.59;
  timber.addEventListener('dispose',()=>map.dispose());
  const arc=[[.0,-.176],[.032,-.159],[.062,-.096],[.073,.025],[.066,.11],[.04,.15],[0,.166],[-.19,.157]];
  geos.arm=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arc.map(([y,z])=>new THREE.Vector3(0,y,z))),22,.022,8,false);
  geos.rim=new THREE.LatheGeometry([[.144,.756],[.162,.823],[.171,.835],[.223,.824],[.231,.811],[.231,.787],[.222,.779],[.2,.775]].reverse().map(([x,y])=>new THREE.Vector2(x,y)),32);
 }
 function bench(x,z,turn){
  const s=Math.sin(turn),c=Math.cos(turn),point=(u,y,v)=>[x+u*c+v*s,y,z-u*s+v*c];
  const place=(shape,id,size,u,y,v,tilt=0)=>part(shape,id,size,point(u,y,v),[tilt,turn,0,'YXZ']);
  const iron=(size,...where)=>place('box','metal',size,...where);
  for(let i=0;i<5;i++)place('board','timber',[1.65,.045,.084],0,.602+.003*(i-2)**2,-.17+.094*i,(2-i)*.065);
  for(let i=0;i<3;i++){
   const y=.744+i*.123,v=-.221-.026*i;
   place('board','timber',[1.65,.045,.11],0,y,v,Math.PI/2-.206);
   for(const u of [-.671,.671])place('round','rail',[.012,.008,.012],u,y+.005,v+.024,Math.PI/2-.206);
  }
  for(const u of [-.671,.671]){
   iron([.052,.059,.51],u,.555,.007);
   for(const sign of [-1,1]){
    iron([.096,.027,.109],u,.154,sign*.183);
    iron([.054,.409,.054],u,.352,sign*.155,-sign*.146);
   }
   iron([.047,.582,.037],u,.786,-.276,-.206);
   iron([.036,.287,.039],u,.685,-.179,-.318);
   place('arm','metal',[1,1,1],u,.759,.002);
  }
  iron([1.34,.038,.045],0,.37,-.149);
 }
 if(!motorCourt){bench(-4.2,2.9,Math.PI/2);bench(4.2,2.9,-Math.PI/2);}
 const verge=motorCourt?6.95:6;
 if(!skylineOnly)for(const [x,z]of [[-verge,-4.7],[verge,-4.7],[-verge,5.2],[verge,5.2]]){
  round('metal',.06,2.96,x,1.68,z);round('stone',.235,.103,x,.191,z);
  box('metal',.36,.05,.36,x,.263,z);
  for(const dx of [-.141,.141])for(const dz of [-.141,.141]){
   round('rail',.029,.014,x+dx,.295,z+dz);
   round('metal',.021,.028,x+dx,.311,z+dz);
  }
  const front=-Math.sign(z);
  box('metal',.127,.274,.04,x,.586,z+front*.098);
  box('rail',.094,.212,.009,x,.586,z+front*.12);
  for(const y of [.498,.674])part('round','metal',[.009,.012,.009],[x,y,z+front*.127],[Math.PI/2,0,0]);
  round('metal',.105,.58,x,.55,z);
  for(const [y,r,h] of [[.33,.15,.09],[.84,.125,.066],[.912,.087,.065],[2.93,.089,.046],[3.04,.119,.12],[3.14,.222,.074],[3.57,.248,.065],[3.63,.193,.074],[3.69,.122,.051],[3.765,.053,.126]])round('metal',r,h,x,y,z);
  round('light',.16,.38,x,3.355,z);
  for(let i=0;i<6;i++)round('metal',.015,.38,x+.177*Math.sin(i*Math.PI/3),3.355,z+.177*Math.cos(i*Math.PI/3));
  const bulb=new THREE.SpotLight('#ffbb72',0,9,1.23,.44,2);
  bulb.position.set(x,3.08,z);bulb.target.position.set(x,0,z);
  lights.push(bulb);g.add(bulb,bulb.target);
 }
 if(!motorCourt&&!skylineOnly)for(const x of [-5.8,5.8]){
  round('metal',.187,.618,x,.449,1.2);
  round('metal',.205,.076,x,.181,1.2);
  part('rim','rail',[1,1,1],[x,0,1.2]);
  for(let j=0;j<18;j++){
   const a=j*Math.PI/9;
   part('board','timber',[.568,.027,.061],[x+.201*Math.sin(a),.498,1.2+.201*Math.cos(a)],[0,a-Math.PI/2,Math.PI/2,'YXZ']);
  }
  for(const y of [.271,.707])round('metal',.219,.028,x,y,1.2);
 }
 const locations=town?[[0,-16.5,0],[0,15.5,Math.PI],...(!compact?[[-36,-38,0],[36,-38,0]]:[])]:[[0,-15.5,0],[16,11,-Math.PI/2],[-16,11,Math.PI/2],[0,38,Math.PI],...(!compact?[[-49,-36,0],[0,-36,0],[49,-36,0]]:[])];
 for(const [i,[x,z,turn]]of locations.entries()){if(skylineOnly||woods&&i>0)continue;const block=factory.city('plain',{settlement:kind,architecture,architectureSeed:kind+':block:'+i});block.g.position.set(x,0,z);block.g.rotation.y=turn;g.add(block.g);block.g.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(block.g);blocks.push(block);buildingBounds.push({g:block.g,bounds});}
 if(town)for(const side of [-1,1]){const b=factory.house('plain',{architecture,architectureSeed:'town:cottage:'+side});b.g.position.set(side*14,0,1);g.add(b.g);b.g.updateMatrixWorld(true);blocks.push(b);buildingBounds.push({g:b.g,bounds:new THREE.Box3().setFromObject(b.g)});paved(2.1,2.4,side*14,5.1);}
 // Beyond the close shopfronts, batch the outer floors and cornices.
 if(skylineOnly)pit.removeFromParent();
 if(!town&&!woods){
  // Connect the outer office blocks to the existing arterials. Split
  // streets around shopfronts and previously built junctions, including
  // the extra rear row on desktop.
  function avenue(horizontal,at,lo,hi){
   const spans=[];
   const exclude=(x,z,w,d)=>{
    if(Math.abs(at-(horizontal?z:x))>=2+(horizontal?d:w)/2)return;
    const a=horizontal?x:z,r=(horizontal?w:d)/2;
    spans.push([a-r,a+r]);
   };
   for(const r of roadPlan)exclude(r.x,r.z,r.w,r.d);
   for(const {bounds:b} of buildingBounds)exclude((b.min.x+b.max.x)/2,(b.min.z+b.max.z)/2,b.max.x-b.min.x+.6,b.max.z-b.min.z+.6);
   function lay(a,b){
    if(b-a<.06)return;
    const u=(b+a)/2;
    if(horizontal)road(u,at,b-a,4);else road(at,u,4,b-a);
    for(let k=a+1.6;k<b-1.2;k+=3.5){
     if(horizontal)box('mark',1.68,.012,.09,k,.08,at);
     else box('mark',.09,.012,1.68,at,.08,k);
    }
   }
   let start=lo;
   for(const [a,b] of spans.sort((a,b)=>a[0]-b[0])){
    lay(start,Math.min(a,hi));start=Math.max(start,b);
    if(start>=hi)return;
   }
   lay(start,hi);
  }
  for(const s of [-1,1]){
   for(const z of [-28,-10,32])avenue(true,z,s<0?-152:105,s<0?-105:152);
   for(let k=50;k<=150;k+=20)avenue(true,k*s,-152,152);
  }
  for(const s of [-1,1]){
   for(let k=50;k<=150;k+=20)avenue(false,k*s,-152,152);
   for(const x of [-27,-10,10,27])avenue(false,x,s<0?-152:32,s<0?-50:152);
  }
 }
 const districts=[],windows=[];
 if(!town||woods){
  let state=143;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const tones=['#ad8369','#828895','#b2a28c','#679297','#787475'];
  for(let i=0;i<tones.length;i++){
   const maps=[];
   for(const night of [false,true]){
    const data=new Uint8Array(192*256*4),tone=new THREE.Color(tones[i]);
    for(let j=0;j<8;j++)for(let k=0;k<6;k++){
     const lit=night&&rand()<.49,blinds=Math.floor(rand()*10),t=.7+rand()*.42;
     for(let u=0;u<32;u++)for(let v=0;v<32;v++){
      const inside=u>4&&u<27&&v>5&&v<27;
      const grain=(rand()-.5)*.055;
      const col=inside?u===15||v===20?[.041,.057,.071]:
       lit?[1,.57,.19]:v>26-blinds?[.22,.234,.24]:[.06+v*.003,.101+v*.004,.14+v*.005]:
       v<2||v===27?[.086,.086,.088]:[tone.r,tone.g,tone.b];
      const at=4*((32*j+v)*192+k*32+u);
      for(let c=0;c<3;c++)data[at+c]=Math.max(0,Math.min(255,(col[c]*t+grain)*255));
      data[at+3]=255;
     }
    }
    const map=new THREE.DataTexture(data,192,256);map.generateMipmaps=true;
    map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;map.needsUpdate=true;
    maps.push(map);
   }
   colors['facade'+i]='#ffffff';
   const m=mat('facade'+i);m.map=maps[0];windows.push({m,maps});
  }
  const [ox,oz]=woodsFloor?.offset||[0,0];
  for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++){
   const x=i*20+ox+rand()*.6-.3,z=j*20+oz+rand()*.6-.3;
   if(Math.abs(x)<34&&Math.abs(z)<48)continue;
   const w=11+rand()*2.8,d=10+rand()*3.7,h=(14+rand()*13+(Math.abs(i)+Math.abs(j)>6?rand()*19:0))*(town?.48:1);
   const overlaps=b=>x+w/2+.49>b.min.x&&x-w/2-.49<b.max.x&&z+d/2+.49>b.min.z&&z-d/2-.49<b.max.z;
   if(buildingBounds.some(({bounds})=>overlaps(bounds))||
    !woods&&roadPlan.some(r=>Math.abs(x-r.x)<(w+r.w)/2+.4&&Math.abs(z-r.z)<(d+r.d)/2+.4))continue;
   if(woods){
    districtBase=woodsFloor(x,z,w,d);
    if(districtBase==null)continue;
   }
   const style=Math.floor(rand()*tones.length);
   districts.push({x,z,width:w,depth:d,floors:8});
   box('facade'+style,w,h,d,x,h/2,z);
   box('stone',w+.4,.54,d+.42,x,.27,z);
   box('metal',w+.34,.39,d+.35,x,h,z);
   box('rail',w*.54,1.68,d*.52,x,h+.813,z);
   if(rand()<.5)round('metal',.089,4.62,x,h+3.5,z);
   if(Math.abs(x)>105||Math.abs(z)>105)continue;
   paved(w+.62,d+.59,x,z);
   for(let f=1;f<8;f++)box(style%2?'stone':'metal',w+.23,.157,d+.23,x,h*f/8,z);
   for(const side of [-1,1]){
    const v=z+side*(d/2+.067);
    box('metal',2.71,3.12,.157,x,1.56,v);
    box('rail',2.22,2.73,.19,x,1.376,v);
    box('metal',3.77,.155,1.36,x,3.19,v+.52*side);
    for(let k=-2;k<=2;k++)box('stone',.183,h,.306,x+k*w/6,h/2,v);
   }
  }
  districtBase=null;
  // Close street ends beyond the walkable map.
  if(!woods)for(let i=0;i<62;i++){
   const a=i*2*Math.PI/62,x=173*Math.cos(a),z=173*Math.sin(a),h=16+rand()*37;
   box('facade'+i%5,17,h,15,x,h/2,z,[0,-a,0]);
   box('stone',14,1.38,12,x,h+.677,z,[0,-a,0]);
  }
  if(!woods)box('joint',412,.033,412,0,-.065,0);
 }
 // Windswept debris catches on the downwind side of fixed objects and in
 // the channel beside the drain, leaving the footway itself mostly clear.
 if(!skylineOnly){
  const vertices=[],indices=[],rgb=[],tone=new THREE.Color();
  let state=town?7489:2171;
  const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  function drift(x,y,z,length,width,count){
   for(let i=0;i<count;i++){
    const px=x+(random()-.5)*width,pz=z+(random()-.5)*length;
    const a=random()*5,s=Math.sin(a),c=Math.cos(a),r=.026+.066*random();
    const k=vertices.length/3,base=tone.set([0xb17b43,0x857046,0x706035,0xcd9f52,0x736042][i%5]);
    const vertex=(u,v,h,f)=>{
     vertices.push(px+r*(u*c-v*s),y+r*h,pz+r*(v*c+u*s));
     rgb.push(base.r*f,base.g*f,base.b*f);
    };
    vertex(-1,0,.083,.51);vertex(-.25,-.45,.13,1);vertex(.58,-.32,.045,.74);
    vertex(1,0,.31,.92);vertex(.3,.45,.17,.82);vertex(-.56,.31,.09,1);
    vertex(0,0,.021,.51);
    for(let j=0;j<6;j++)indices.push(k+6,k+(j+1)%6,k+j);
   }
  }
  for(const side of [-1,1]){
   for(const z of [-4.7,5.2])drift(side*verge,.141,z+.33,.18,.61,8);
   if(!motorCourt){
    drift(side*4.36,.141,2.9,1.73,.36,21);
    drift(side*5.76,.141,1.55,.22,.47,7);
   }
   if(!town)for(const z of [-5,3]){
    drift(side*8.31,.079,z+.71,.53,.089,16);
    drift(side*8.31,.105,z+.23,.17,.15,6);
   }
  }
  const geo=geos.drift=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  colors.drift='#ffffff';
  const m=mat('drift');m.side=THREE.DoubleSide;m.vertexColors=true;
  const leaves=new THREE.Mesh(geo,m);leaves.name='Street leaf drifts';leaves.receiveShadow=true;g.add(leaves);
 }
 const matrix=new THREE.Matrix4(),position=new THREE.Vector3(),scale=new THREE.Vector3(),q=new THREE.Quaternion(),euler=new THREE.Euler();
 for(const b of batches.values()){const mesh=new THREE.InstancedMesh(geos[b.shape],mat(b.id),b.items.length);mesh.name='District '+b.id;mesh.castShadow=b.id!=='studs'&&b.id!=='ochre'&&b.id!=='road'&&b.id!=='paving'&&b.id!=='joint'&&b.id!=='mark';mesh.receiveShadow=true;b.items.forEach((it,i)=>{matrix.compose(position.set(...it.pos),q.setFromEuler(euler.set(...it.rotation)),scale.set(...it.size));mesh.setMatrixAt(i,matrix);});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();g.add(mesh);ownedMeshes.push(mesh);}
 g.userData.settlement={kind,architecture,districts,paved:true,blocks:blocks.length,buildings:blocks.reduce((n,b)=>n+(b.g.userData.architecture?.buildings.length||0),0),roads:roadPlan,railway:town?{length:210,gauge:1.44,platforms:2}:null};
 const ray=new THREE.Ray(),target=new THREE.Vector3(),cameraPoint=new THREE.Vector3(),hit=new THREE.Vector3();
 // A block's visual bounds include its pavement, lamps and awnings.
 // Walk uses the individual meshes so gaps between buildings stay open.
 return {g,pit,dress(sc,snow){const dusk=sc.stars?1:sc.dim<.6?.6:0;for(const {m,maps} of windows){m.map=maps[dusk>0?1:0];m.emissiveMap=m.map;m.emissive.setScalar(.23*dusk);}for(const b of blocks)b.dress(dusk);for(const l of lights){l.visible=dusk>0;l.intensity=dusk*16;}mat('light').emissiveIntensity=.05+1.7*dusk;mat('paving').color.set(colors.paving).lerp(new THREE.Color('#edf0ef'),snow===1?.82:snow*.5);mat('soil').color.set(colors.soil).lerp(new THREE.Color('#edf0ef'),snow===1?.85:0);},
  root(height,k,visible){pit.visible=visible;pit.scale.set(Math.max(.65,k),Math.max(.07,height),Math.max(.65,k));},
  open(p,dt){cameraPoint.copy(p);g.worldToLocal(cameraPoint);target.set(0,1.6,0);const length=cameraPoint.distanceTo(target);ray.set(cameraPoint,target.clone().sub(cameraPoint).normalize());for(const b of buildingBounds){const intersects=ray.intersectBox(b.bounds,hit);fadeObstruction(b.g,b.bounds.containsPoint(cameraPoint)||intersects&&cameraPoint.distanceTo(hit)<length-.8,dt,0);}},
  dispose(){for(const {maps} of windows)for(const m of maps)m.dispose();for(const b of buildingBounds)clearFade(b.g);for(const b of blocks)b.dispose();for(const m of ownedMeshes)m.dispose();for(const geo of Object.values(geos))geo.dispose();pit.traverse(o=>o.geometry?.dispose());for(const m of materials.values())m.dispose();g.clear();}};
}
// End settlement builder.

function cascadeMaterial(nature,rushTime){
 const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,opacity:.76,depthWrite:false});
 material.forceSinglePass=true;
 material.userData.cascade=true;
 material.onBeforeCompile=shader=>{
  shader.uniforms.uRush=rushTime;
  shader.uniforms.drift={value:nature.flow};
  shader.vertexShader=nature.advect+'varying vec2 vRush;uniform float uRush;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vRush=uv;
   vec2 waviness=turbulence(vec2(uv.x*.49,uv.y*1.15-uRush*.8),uRush*.5,vec2(0.,.36)).rg-.5;
   transformed.xz+=waviness*(.034+.29*smoothstep(0.,1.,uv.y));`);
  shader.fragmentShader=nature.advect+'varying vec2 vRush;uniform float uRush;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float elapsed=vRush.y>0.?1.31*(sqrt(vRush.y+.081)-.2846):vRush.y*1.7;
   float t=elapsed-uRush*.82;
   vec2 st=vec2(vRush.x*.51,t*.73);
   vec4 field=turbulence(st,uRush*.62,vec2(.016,.67));
   vec4 streaks=turbulence(st*vec2(3.1,1.4)+field.rg*.21,uRush*.83,vec2(0.,.65));
   vec2 foamUV=vec2(vRush.x*.44,t*.22)+.018*streaks.xy;
   vec4 rivulets=turbulence(foamUV,uRush*.42,vec2(.016,.23));
   float filament=smoothstep(.32,.68,rivulets.b*.7+streaks.g*.3);
   float split=smoothstep(.025,.24,abs(vRush.x+.78)+.083*streaks.b)*smoothstep(.03,.29,abs(vRush.x-1.11)+.11*field.g);
   float sheet=.26*field.r+.35*streaks.b+.39*filament;
   float spray=smoothstep(.27,.69,streaks.r*.41+field.b*.59);
   float plunge=smoothstep(.02,.27,vRush.y);
   float foam=.53*smoothstep(.48,1.,vRush.y)+mix(.15,.9,plunge)*smoothstep(.28,.8,sheet)+.08*field.a;
   float margin=1.-smoothstep(1.39,1.96,abs(vRush.x)+.44*(field.b-.5));
   float thin=smoothstep(.22,.31,diffuseColor.r);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.87,.96,1.),min(1.,foam));
   diffuseColor.a*=mix(1.,split*smoothstep(.18,.7,sheet+.14+foam*.29)*(.46+.54*spray),plunge)*margin;
   diffuseColor.rgb*=.77+.23*field.g;
   diffuseColor.a*=mix(1.,.21+.64*filament,thin);
   if(diffuseColor.a<.035)discard;`);
 };
 return material;
}


// Each limb waits for its socket and its place in the story.
function scheduleGrowth(list,ends,groups){
 const byId=new Map(list.map(r=>[r.id,r]));
 const firstBeat=Math.min(...list.map(r=>r.beat??Infinity));
 function schedule(r){
  if(r.begin!==undefined)return;
  const parent=byId.get(r.parent);
  if(parent)schedule(parent);
  r.begin=Math.max(parent?parent.timeAt(r.s0):0,r.beat==null?0:(r.beat-firstBeat)*.48);
  r.timeAt=s=>r.begin+(s-r.s0)/r.rate;
  r.grow.value=r.s0-.01;
 }
 for(const r of list)schedule(r);
 for(const L of ends)L.clock=byId.get(L.id);
 const budTime=q=>(byId.get(q.id)?.timeAt(q.s)??-1e9)+.09+q.phase*.025;
 let finish=0;
 for(const r of list)finish=Math.max(finish,r.timeAt(r.s1)+.25);
 if(list.length)for(const group of groups)for(const q of group)finish=Math.max(finish,budTime(q)+.3);
 return {finish,budTime};
}

// One particle simulation serves both renderers. The wind vane and wind
// lines use the tree's front elevation (+X right, +Y up). Gravity is -Y.
// Keep positions between frames so a change in the vane or a gust changes
// velocity without also moving the particle's entire flight path.
function airField(geometry,count,random=Math.random){
 const make=(name,width)=>{
  const a=new THREE.InstancedBufferAttribute(new Float32Array(count*width),width);
  geometry.setAttribute(name,a);
  return a;
 };
 const center=make('aCenter',3),motion=make('aMotion',4),seeds=make('aSeed',4);
 center.setUsage(THREE.DynamicDrawUsage);motion.setUsage(THREE.DynamicDrawUsage);
 const xyz=center.array,vel=motion.array,seed=seeds.array,age=new Float32Array(count);
 for(let i=0;i<seed.length;i++)seed[i]=random();
 geometry.instanceCount=count;
 let previous='',lastRelease,lastCount=0,lastHeight=0,lastFloor=0;
 return (kind,dt,time,windX,windY,bottom,top,fall=0,radius=0,release=null,surface=null)=>{
  const rain=kind==='rain',snow=kind==='snow',sand=kind==='sand';
  const canopy=kind==='leaves'||kind==='petals',streak=kind==='streak';
  const height=Math.max(.1,top-bottom),half=streak?12:15,depth=streak?5:12;
  const drag=rain?.88:sand?1.16:canopy?kind==='leaves'?.52:.68:1;
  const eddy=rain||streak?0:sand?.44:snow?.16:.34;
  const reset=release!==lastRelease||previous!==kind||lastCount!==geometry.instanceCount||height!==lastHeight||bottom!==lastFloor;
  lastRelease=release;previous=kind;lastCount=geometry.instanceCount;lastHeight=height;lastFloor=bottom;
  for(let i=0,j=0,k=0;i<lastCount;i++,j+=3,k+=4){
   const weight=seed[k+3],phase=seed[k+1]*6.283;
   const carry=drag*(.82+.36*weight);
   const sway=eddy?eddy*Math.sin(phase+time*(.84+seed[k+2])):0;
   const vx=windX*carry+sway,vz=eddy?eddy*.72*Math.cos(phase*3+time*(.7+weight)):0;
   let vy=windY*carry-fall*(.76+.48*weight);
   if(rain)vy=Math.min(-2,vy);
   else if(canopy)vy=Math.min(-.12,vy+sway*.58);
   else if(eddy)vy+=sway*(sand?1.35:.5);
   let x=xyz[j],y=xyz[j+1],z=xyz[j+2];
   if(reset){
    x=(random()*2-1)*half;y=bottom+random()*height;z=(random()*2-1)*depth;
    age[i]=0;
   }
   if(canopy&&release){
    // Stagger detachments. Sample the swaying crown only when a leaf is due.
    if(reset)age[i]=-random()*6;
    if(age[i]<0){
     age[i]+=dt;xyz[j+1]=bottom;vel[k+3]=0;continue;
    }
   }
   const overWater=canopy&&surface&&y<bottom+.7&&surface.wet(x,z);
   if(canopy&&(reset||y<=bottom&&!overWater||Math.abs(x)>=half||age[i]>12)){
    // A detached blade starts at a visible bud in its current wind pose.
    // Spread the first release over several seconds without pre-ageing it.
    if(release){
     const point=release();
     if(!point){age[i]=-.15-random()*.8;xyz[j+1]=bottom;vel[k+3]=0;continue;}
     x=point.x;y=point.y;z=point.z;
     age[i]=0;
    }else{
     const a=random()*6.283,r=radius*Math.sqrt(random());
     x=Math.cos(a)*r;y=bottom+height*(.4+.6*random());z=Math.sin(a)*r;
     age[i]=0;
    }
   }
   x+=vx*dt;y+=vy*dt;z+=vz*dt;age[i]+=dt;
   if(overWater&&y<=surface.level){
    if(surface.wet(x,z))surface.land(x,z,seed[k],weight);
    age[i]=13;vel[k+3]=0;continue;
   }
   if(!canopy){
    if(y<bottom||y>top){
     y+=y<bottom?height:-height;
     // Vary the next drop's source to avoid fixed columns of rain.
     if(fall){x=(random()*2-1)*half;z=(random()*2-1)*depth;}
    }
    if(x<-half||x>half)x+=x<0?2*half:-2*half;
    if(z<-depth||z>depth)z+=z<0?2*depth:-2*depth;
   }
   const edge=Math.min((half-Math.abs(x))/1.4,overWater?1:(y-bottom)/.55,canopy?1:(top-y)/.75,(depth-Math.abs(z))/.6);
   const fade=Math.max(0,Math.min(1,edge,canopy?Math.min(age[i]*3,(12-age[i])*2):1));
   xyz[j]=x;xyz[j+1]=y;xyz[j+2]=z;
   vel[k]=vx;vel[k+1]=vy;vel[k+2]=vz;vel[k+3]=fade*fade*(3-2*fade);
  }
  center.needsUpdate=motion.needsUpdate=true;
 };
}

function start(){
 let quality=app.quality||graphics?.info()||{ratio:1.5,pixels:2200000,shadow:2048,mirror:768,density:1,fps:60};
 let canvas;
 // Three already clips out-of-range shadow coordinates. Taper the last
 // band of the directional shadow, also used by the light-shaft pass.
 // The first function in this chunk is getShadow. Leave point lights alone.
 const shadowFade=`vec3 dodonaNDC=2.*shadowCoord.xyz-1.;
    float coverage=(1.-smoothstep(.71,.987,length(dodonaNDC.xy)))*(1.-smoothstep(.8,.987,abs(dodonaNDC.z)));
    // Reduce indirect sky light under cover. Keep the full soft edge
    // when the sun is completely blocked at the default setting.
    dodonaFill*=1.-.90*shadowIntensity*shadowIntensity*(1.-shadow)*coverage;
    return mix(1.,shadow,min(1.,shadowIntensity/.75)*coverage);`;
 const chunks=THREE.ShaderChunk;
 if(!chunks.shadowmap_pars_fragment.includes('dodonaNDC')){
  chunks.shadowmap_pars_fragment='float dodonaFill=1.;\n'+chunks.shadowmap_pars_fragment.replace('return mix( 1.0, shadow, shadowIntensity );',shadowFade);
  chunks.lights_fragment_end+='\nreflectedLight.indirectDiffuse*=dodonaFill;\nreflectedLight.indirectSpecular*=dodonaFill;\n';
 }
 function attach(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,quality.ratio));
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NeutralToneMapping;renderer.toneMappingExposure=1.04;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  canvas=renderer.domElement;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','3D view of your tree moving in the wind');host.prepend(canvas);
 }
 attach();

 const scene=new THREE.Scene(),horizon=new THREE.Color(C.horizon);scene.fog=new THREE.Fog(horizon,15,44);
 const camera=new THREE.PerspectiveCamera(30,1,.1,300);camera.position.set(4,4,17);
 const controls=new OrbitControls(camera,host);
 Object.assign(controls,{enableDamping:true,dampingFactor:.07,minDistance:2.5,maxDistance:34,minPolarAngle:.15,maxPolarAngle:Math.PI*.485,screenSpacePanning:true,rotateSpeed:.55,zoomSpeed:.8});
 const syncLookSpeed=()=>{controls.rotateSpeed=.55*(window.DodonaUI?.sensitivity?.()??1);};
 syncLookSpeed();window.addEventListener?.('dodona-preferences',syncLookSpeed);
 // Use the equirectangular source directly. WebGL builds its own PMREM
 // on demand. WebGPU samples the panorama during the sky and water passes.
 scene.environmentIntensity=.3;

 // Light: soft sky fill and a low warm sun with soft shadows.
 scene.add(new THREE.HemisphereLight('#f8f5ec','#8a977a',1.15));
 const sun=new THREE.DirectionalLight('#fff0d8',2.6);sun.castShadow=true;sun.shadow.mapSize.set(quality.shadow,quality.shadow);scene.add(sun,sun.target);
 const sunDir=new THREE.Vector3(-.5,.62,.6).normalize();
 // Moonlight catches the leaf edges and separates the wood from the dunes.
 const rim=new THREE.DirectionalLight('#bcd9ff',0);rim.position.set(2,4,-3);scene.add(rim);

 // Sky: a gradient dome that meets the fog colour at the horizon, with a faint sun glow.
 const sky=new THREE.Mesh(new THREE.SphereGeometry(150,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthTest:false,depthWrite:false,
  uniforms:{uDrift:{value:new THREE.Vector2()},uTop:{value:new THREE.Color(C.sky)},uHorizon:{value:horizon},uSun:{value:new THREE.Color(C.sun)},uSunDir:{value:sunDir},uTime:U.uTime,uCloud:{value:0},uCloudCol:{value:new THREE.Color('#ffffff')},uStars:{value:0},uDisc:{value:.5},uFlash:{value:0},tSky:{value:null},uHasSky:{value:0}},
  vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:glsl(`uniform vec2 uDrift;uniform vec3 uTop,uHorizon,uSun,uSunDir,uCloudCol;uniform float uTime,uCloud,uStars,uDisc,uFlash,uHasSky;uniform sampler2D tSky;varying vec3 vDir;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){vec3 d=normalize(vDir);vec3 c=mix(uHorizon,uTop,pow(smoothstep(-.02,.75,d.y),.85));float sd=max(dot(d,uSunDir),0.);c=mix(c,uSun,pow(sd,6.)*.45);
 if(uHasSky>.5)c=texture2D(tSky,vec2(atan(d.z,d.x)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5)).rgb;
 if(uStars>0.){
  vec2 g=vec2(atan(d.z,d.x)*68.,d.y*107.),id=floor(g);
  float tw=h21(id),size=mix(.095,.195,pow(h21(id+5.),4.));
  vec2 pt=fract(g)-.5-(vec2(h21(id+3.),h21(id+7.))-.5)*.58;
  float star=step(.93,tw)*(1.-smoothstep(0.,size,length(pt)))*smoothstep(.03,.4,d.y);
  c+=vec3(.78,.85,1.)*star*uStars*(.62+.17*sin(uTime*1.27+tw*90.));
 }
 c=mix(c,uSun,smoothstep(.9990,.9994,sd)*uDisc);
 if(uCloud>0.){vec2 q=d.xz/(max(d.y,0.)+.22)*1.3+vec2(uTime*.012,uTime*.004);float n=fbm(q),m=smoothstep(.62-.3*uCloud,.9-.25*uCloud,n)*smoothstep(-.01,.16,d.y);c=mix(c,mix(uCloudCol,uHorizon,.35+.4*(1.-n)),m*min(1.,.45+uCloud*.5));}
 if(uHasSky>.5&&uStars<.1&&d.y>.025){
  vec2 p=d.xz/(d.y+.14)*vec2(1.25,4.3)+uDrift*9.+vec2(uTime*.003,0.);
  float w=fbm(p),veil=smoothstep(.50,.81,w)*smoothstep(.025,.22,d.y);
  c=mix(c,mix(uHorizon,uSun,pow(sd,6.)),veil*.19);
  c+=uSun*pow(sd,36.)*.055;
 }
 c+=uFlash*vec3(.55,.6,.7);gl_FragColor=vec4(c,1.);`)}));
 sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky);

 // The landscape is an open sheet. Render both sides into the sun map
 // even when the ridge itself lies outside the camera view. Match the
 // WebGPU slope offset on WebGL to avoid stripes at grazing angles.
 const terrainDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,
  polygonOffset:true,polygonOffsetFactor:1.2,polygonOffsetUnits:2});
 function terrainShadow(mesh){
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.material.shadowSide=THREE.DoubleSide;
  mesh.customDepthMaterial=terrainDepth;
 }
 // The landscape grids use the diagonal between the second and third
 // corners. Interpolate the same two triangles for feet, props and plants.
 function gridSurface(g,n){
  const p=g.attributes.position.array,stride=n+1;
  function interval(value){
   let lo=0,hi=n;
   while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(p[3*mid]>value)hi=mid;else lo=mid;
   }
   return lo;
  }
  return (x,z)=>{
   if(Math.max(Math.abs(x),Math.abs(z))>p[3*n])return -Infinity;
   const i=interval(x),j=interval(z),k=3*(j*stride+i)+1,l=k+3*stride;
   const u=(x-p[k-1])/(p[k+2]-p[k-1]),v=(z-p[k+1])/(p[l+1]-p[k+1]);
   return (u+v<=1?p[k]*(1-u-v)+p[k+3]*u+p[l]*v:
    p[l+3]*(u+v-1)+p[k+3]*(1-v)+p[l]*(1-u))-GROUND_Y;
  };
 }
 // Island shorelines and distant hills have uneven radial rings. Resolve
 // the query along the two adjacent spokes, then find the enclosing ring.
 function radialSurface(g,spokes,rings){
  const p=g.attributes.position,step=2*Math.PI/spokes,sin=Math.sin(step);
  const radii=new Float64Array(p.count);
  for(let i=0;i<p.count;i++)radii[i]=Math.hypot(p.getX(i),p.getZ(i));
  const da=1,dr=spokes+1;
  return (x,z)=>{
   const a=(Math.atan2(z,x)+2*Math.PI)/step%spokes;
   const j=Math.floor(a),start=j*da,r=Math.hypot(x,z);
   const u=r*Math.sin((1-a+j)*step)/sin,v=r*Math.sin((a-j)*step)/sin;
   if(radii[start]&&u/radii[start]+v/radii[start+da]<.999999)return -Infinity;
   let lo=0,hi=rings;
   while(hi-lo>1){
    const mid=(lo+hi)>>1,k=start+mid*dr;
    if(u/radii[k]+v/radii[k+da]>1)lo=mid;else hi=mid;
   }
   const k=start+lo*dr,l=k+dr;
   const b=u/radii[l];
   if(b+v/radii[l+da]>1.000001)return -Infinity;
   if(radii[k+da]&&b+v/radii[k+da]<=1){
    const w=v/radii[k+da],t=(u-(1-w)*radii[k])/(radii[l]-radii[k]);
    return p.getY(k)*(1-w-t)+p.getY(k+da)*w+p.getY(l)*t-GROUND_Y;
   }
   const t=(v-(1-b)*radii[k+da])/(radii[l+da]-radii[k+da]);
   return p.getY(k+da)*(1-b-t)+p.getY(l)*b+p.getY(l+da)*t-GROUND_Y;
  };
 }
 // Ground, plinth and the printed root base.
 const ground=new THREE.Mesh(new THREE.CircleGeometry(80,96).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:C.ground,roughness:1,metalness:0}));ground.position.y=GROUND_Y;terrainShadow(ground);
 const top=BASE_Y,bottom=GROUND_Y-.02,profile=[[0,bottom],[1.52,bottom],[1.5,bottom+.03],[1.46,top-.05],[1.44,top-.015],[1.4,top],[0,top]].map(([x,y])=>new THREE.Vector2(x,y));
 const stone=new THREE.MeshStandardMaterial({color:C.stone,roughness:.9}),plinth=new THREE.Mesh(new THREE.LatheGeometry(profile,120),stone);
 const inset=new THREE.Mesh(new THREE.CylinderGeometry(1.28,1.28,.006,96),new THREE.MeshStandardMaterial({color:C.inset,roughness:.95}));inset.position.y=top+.003;
 const cream=new THREE.MeshPhysicalMaterial({color:C.cream,roughness:.55,clearcoat:.2,clearcoatRoughness:.5});
 const baseDisc=new THREE.Mesh(new THREE.CylinderGeometry(.43,.45,.05,64),cream);baseDisc.position.y=top+.025;
 for(const m of [plinth,inset,baseDisc]){m.castShadow=true;m.receiveShadow=true;}
 scene.add(ground,plinth,inset,baseDisc);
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
 // A tall blade and a curled side shoot share one stem. Each ribbon
 // ends at a single point so there is no collapsed triangle at the tip.
 const blade=(()=>{
  const pos=[],uv=[],idx=[];
  function shoot(rows){
   let last;
   for(const [x,y,z,w,twist] of rows){
    const a=pos.length/3;
    if(!w){pos.push(x,y,z);uv.push(.5,y);idx.push(last,last+1,a);continue;}
    for(const s of [-1,1]){pos.push(x+w*s,y,z+twist*s);uv.push(.5+.5*s,y);}
    if(last!==undefined)idx.push(last,last+1,a,a,last+1,a+1);
    last=a;
   }
  }
  shoot([[0,0,0,.224,.003],[.073,.41,-.012,.21,-.002],[.23,.79,-.051,.129,-.005],[.56,1,-.128,0]]);
  shoot([[-.02,0,0,.163,-.005],[-.39,.47,.028,.136,.003],[-1.26,.66,.089,0]]);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();return g;
 })();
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
 grass.count=0;
 grass.receiveShadow=true;grass.frustumCulled=false;scene.add(grass);
 // Only the physical model in Print needs a lawn cut to fit a round plinth.
 const lawnR=Array.from({length:compact?2600:6500},()=>.5+1.14*Math.sqrt(Math.random())).sort((a,b)=>b-a),lawn=new THREE.InstancedMesh(blade,grassMat,lawnR.length);
 lawnR.forEach((r,i)=>{const a=Math.random()*Math.PI*2;e.set((Math.random()-.5)*.35,Math.random()*Math.PI,(Math.random()-.5)*.35);m4.compose(new THREE.Vector3(Math.cos(a)*r,GROUND_Y,Math.sin(a)*r),q.setFromEuler(e),new THREE.Vector3(.035+Math.random()*.03,(.1+Math.random()**1.4*.28)*.55,1));lawn.setMatrixAt(i,m4);lawn.setColorAt(i,col.copy(greens[i%greens.length]).multiplyScalar(.85+Math.random()*.3));});
 lawn.receiveShadow=true;lawn.frustumCulled=false;scene.add(lawn);

 // Wind lines and precipitation share world-space motion.
 function airborne(base,n,uniforms,vertexShader,fragmentShader,order){
  const g=new THREE.InstancedBufferGeometry();
  g.index=base.index;g.setAttribute('position',base.attributes.position);g.setAttribute('uv',base.attributes.uv);
  const m=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide,
   vertexShader:'attribute vec3 aCenter;attribute vec4 aSeed,aMotion;varying vec2 vUv;varying float vFade;\n'+vertexShader,
   fragmentShader:glsl('varying vec2 vUv;varying float vFade;\n'+fragmentShader)});
  const mesh=new THREE.Mesh(g,m);
  mesh.frustumCulled=false;mesh.renderOrder=order;
  mesh.advance=airField(g,n);
  return mesh;
 }
 const S={uTime:U.uTime,uFootprint:{value:0},uLen:{value:.6},uOpacity:{value:0},uColor:{value:new THREE.Color(C.streak)},
  uFogNear:{value:10},uFogFar:{value:30}};
 const streaks=airborne(new THREE.PlaneGeometry(1,1,14,1),compact?110:240,S,
  `uniform float uLen,uTime,uFootprint;
  void main(){
   vec3 d=aMotion.xyz/max(.001,length(aMotion.xyz));
   float x=position.x*uLen*(.6+.8*aSeed.w);
   float wave=sin(x*2.3+aSeed.y*12.+uTime*1.1)*.047;
   vec3 p=aCenter+d*x+vec3(-d.y,d.x,0.)*wave;
   vec3 width=cross(d,cameraPosition-p);
   float thin=.009*(.6+.8*aSeed.z),span=max(thin,1.25*uFootprint*distance(aCenter,cameraPosition));
   p+=width/max(.001,length(width))*position.y*span;
   vUv=uv;vFade=aMotion.w*(.3+.7*aSeed.w)*sqrt(thin/span);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`,
  `uniform vec3 uColor;uniform float uOpacity,uFogNear,uFogFar;
  void main(){
   float a=pow(max(0.,sin(3.14159*vUv.x)),1.6)*vFade*uOpacity*(1.-smoothstep(uFogNear,uFogFar,1./gl_FragCoord.w));
   if(a<.003)discard;gl_FragColor=vec4(uColor,a);
  `,2);
 scene.add(streaks);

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
 const PLACE={
   west:{ground:'#ce965c',grass:.035,far:'dunes',farCol:'#ba7652',barren:true,dry:true,rocks:15,rock:'#a16c46'},
   waste:{ground:'#605d44',grass:0,far:'peaks',farCol:'#736b4b',water:true,basin:1,acid:true,barren:true,rocks:27,rock:'#646c38'},
   apocalypse:{ground:'#6d695d',grass:.08,far:'hills',farCol:'#777776',barren:true,rocks:36,rock:'#676358'},
   liminal:{ground:'#91954e',grass:.55,barren:true},
   cave:{ground:'#4f514b',grass:.26,cave:true,rocks:32,rock:'#625968'},
   orbit:{ground:'#73547c',grass:.21,far:'peaks',farCol:'#8d699b',barren:true,cosmic:true,rocks:26,rock:'#665483'},
   rooftop:{ground:'#878a91',grass:0,roof:true},
   aurora:{ground:'#b2cdd6',grass:0,far:'peaks',farCol:'#6e8eb1',barren:true,polar:true,rocks:16,rock:'#8bb7cd'},
   forest:{ground:'#778662',grass:.98,far:'hills',farCol:'#71866f',rocks:24,rock:'#676755',trees:1},
   river:{ground:'#81935e',grass:.9,far:'hills',farCol:'#8a9c7b',stream:true,rocks:26,trees:.53},
   waterfall:{ground:'#698465',grass:1,far:'peaks',farCol:'#697d79',stream:true,falls:true,rocks:38,trees:.77},
   hill:{ground:'#989661',grass:1,far:'hills',farCol:'#7e8b75',wind:true,rocks:35,trees:.17},
   cliff:{ground:'#878468',grass:.63,far:'peaks',farCol:'#677986',precipice:true,rocks:36,trees:.27},
   meadow:{ground:'#8a9872',grass:1,far:'hills',farCol:'#8fa286'},lake:{ground:'#7f9070',grass:.9,isle:6.4,far:'hills',farCol:'#5f7a66',rocks:7,rock:'#8b8a80'},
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
 const wake=createWake();
 const W={uSunShadow:{value:1},uIce:{value:0},uRain:{value:0},uSunSpace:{value:sun.shadow.matrix},uShadeMap:{value:null},uShadePixel:{value:0},uShadeBias:{value:0},
  uWake:{value:wake.data},uWakeOn:{value:0},drift:{value:nature.flow},uAcid:{value:0},uFlow:{value:0},uTime:U.uTime,tRefl:{value:null},tRip:{value:null},tSky:K.tSky,uHasSky:K.uHasSky,uTex:{value:new THREE.Matrix4()},uDeep:{value:new THREE.Color('#3f6068')},uSky:{value:new THREE.Color()},uHorizon:{value:new THREE.Color()},uMirror:{value:0},uWave:{value:1},uDim:{value:1},uSunDir:{value:sunDir},uSunCol:{value:new THREE.Color()},uWind:{value:0},uGust:{value:0},uDirW:{value:new THREE.Vector2(1,0)},uDriftA:{value:new THREE.Vector2()},uDriftB:{value:new THREE.Vector2()},uRoll:{value:0},uPhase:G.uPhase};
 const water=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.ShaderMaterial({uniforms:W,vertexColors:true,
  vertexShader:(app.woods?'attribute vec2 current; varying vec2 vCurrent; attribute vec4 waterKind,waterTint; varying vec4 vKind,vTint;':'')+
   'uniform mat4 uTex;varying vec3 vW,vBank;varying vec2 vOut;varying vec4 vR;void main(){'+(app.woods?'vKind=waterKind;vTint=waterTint;vCurrent=current;':'')+'vBank=color;vOut=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vR=uTex*w;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:glsl(nature.advect+`uniform vec4 uWake[8];uniform float uWakeOn,uAcid;uniform sampler2D tRefl,tRip,tSky;uniform vec3 uDeep,uSky,uHorizon,uSunDir,uSunCol;uniform float uTime,uFlow,uMirror,uWave,uDim,uHasSky,uWind,uGust,uRoll,uPhase;uniform vec2 uDirW,uDriftA,uDriftB;varying vec3 vW,vBank;varying vec2 vOut;varying vec4 vR;
#include <packing>
uniform mat4 uSunSpace;
uniform sampler2D uShadeMap;
uniform float uShadePixel,uShadeBias,uIce,uRain,uSunShadow;
#ifdef WOODS_WATER
// One lake mesh carries the surface properties of each watershed.
varying vec4 vKind,vTint;
varying vec2 vCurrent;
#define uIce vKind.x
#define uAcid vKind.y
#define uFlow vKind.z
#define uRain vKind.w
#define uDeep vTint.rgb
#endif
float waterHash(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
 v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
}
// Two offset lattices of impacts. Crests grow outwards, then decay.
vec3 impactRing(vec2 p,float t){
 vec2 cell=floor(p);
 float h=waterHash(cell);
 vec2 diff=fract(p)-.5+.36*(vec2(h,waterHash(cell+41.))-.5);
 float age=fract(t*(.82+.42*h)+waterHash(cell+19.));
 float r=length(diff),d=r-age*(.28+.15*h);
 float life=(1.-smoothstep(.36,.96,age))*(1.-smoothstep(.235,.318,r));
 float crest=life*(.56+.44*h)*exp(-126.*d*d);
 return vec3(diff/max(r,.024)*sin(63.*d)*crest,crest*max(0.,cos(63.*d)));
}
float iceSeam(vec2 st){
 vec2 p=floor(st),v=fract(st);float a=9.,b=9.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  vec2 q=vec2(i,j),k=q+p;
  vec2 off=q+.12+.76*vec2(waterHash(k),waterHash(k+12.))-v;
  float ds=dot(off,off);b=min(b,max(a,ds));a=min(a,ds);
 }
 return 1.-smoothstep(.001,.014,b-a);
}
float surfaceSun(){
 if(uShadePixel<=0.)return 1.;
 vec3 q=(uSunSpace*vec4(vW,1.)).xyz;
 vec3 ndc=q*2.-1.;
 float coverage=(1.-smoothstep(.71,.987,length(ndc.xy)))*(1.-smoothstep(.8,.987,abs(ndc.z)));
 if(coverage<=0.)return 1.;
 // Reconstruct a soft edge between texels, even at arm's length.
 vec2 texel=q.xy/uShadePixel,centre=floor(texel)+.5;
 float shade=0.,total=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  vec2 p=centre+vec2(float(i),float(j));
  vec2 w=max(vec2(0.),1.5-abs(p-texel));
  w*=w;
  float k=w.x*w.y;
  shade+=k*step(unpackRGBAToDepth(textureLod(uShadeMap,p*uShadePixel,0.)),q.z+uShadeBias);
  total+=k;
 }
 return 1.-uSunShadow*coverage*shade/total;
}
// The wind on the water. Still air leaves it nearly a mirror. A breeze brings ripples that run downwind. Gusts cross it in darker patches where the ripples are sharper, and a strong wind raises waves that roll with it.
void main(){
 if(uIce>.5){
  #ifdef WOODS_WATER
  vec2 st=vOut;
  #else
  vec2 st=vW.xz;
  #endif
  vec3 grain=texture2D(drift,st*.051).rgb;
  vec3 chip=texture2D(drift,mat2(.8,.6,-.6,.8)*st*.39+grain.gb*.16).rgb;
  vec2 bend=(grain.rg-.5)*.16+(chip.rg-.5)*.039;
  vec3 fleck=texture2D(drift,st*1.41+chip.rg*.12).rgb;
  float crack=iceSeam(st*.32+bend*.43+(chip.bg-.5)*.018+(fleck.br-.5)*.007);
  crack*=smoothstep(.22,.71,grain.b*.6+chip.b*.31+fleck.g*.22)*(1.-smoothstep(5.,16.,distance(vW,cameraPosition)));
  float snow=clamp((1.-smoothstep(.04,1.26,vBank.r))*.68+grain.b*.29+grain.r*.16+chip.b*.12-.085,0.,1.);
  #ifdef WOODS_WATER
  crack+=vBank.g*.72;
  #endif
  vec3 eye=normalize(cameraPosition-vW);
  float glaze=pow(1.-max(0.,eye.y),3.);
  vec3 base=mix(vec3(.125,.285,.39),vec3(.84,.93,.97),snow);
  base+=vec3(.39,.44,.49)*crack+.062*(chip.g-.5)+.047*(fleck.b-.5);
  vec3 reflected=texture2D(tRefl,clamp(vR.xy/vR.w+bend*.21,.002,.998)).rgb;
  vec3 col=mix(base*uDim,reflected,(.13+.5*glaze)*(1.-snow*.72)*uMirror);
  col*=.57+.43*surfaceSun();
  gl_FragColor=vec4(mix(col,uHorizon,smoothstep(40.,230.,distance(vW,cameraPosition))),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  return;
 }
 vec2 p=vW.xz,side=vec2(-uDirW.y,uDirW.x);float along=dot(p,uDirW),across=dot(p,side);
 float paw=(sin(along*.3-uPhase*2.+sin(across*.22)*1.6)*.5+.5)*(sin(along*.11-uPhase*1.2+across*.07)*.5+.5),lively=(.1+1.5*uWind)*(1.+2.2*uGust*paw);
 vec2 downstream=vec2(0.,1.);
 #ifdef WOODS_WATER
 downstream=vCurrent;
 #endif
 vec4 eddies=turbulence(p*.113,uTime*.32,vec2(.065,0.)+.28*uFlow*downstream);
 p+=(eddies.rg-.5)*(.13+.52*uFlow+.39*uAcid);
 if(uFlow>.5){
  vec2 flow=texture2D(tRip,p*.036+vec2(.017,-.012)*uTime).rg-.5;
  p+=flow*.71-vec2(.26*sin(p.y*.34),0.);
  #ifndef WOODS_WATER
  p.y-=uTime*.85;
  #endif
  lively+=.55;
 }
 vec3 a=texture2D(tRip,p*.11-uDriftA).xyz*2.-1.,b=texture2D(tRip,p*.043-uDriftB).xyz*2.-1.;vec2 n=(a.xy+b.xy)*.5*uWave*lively;
 #ifdef WOODS_WATER
 // Two looping phases advect the ripples along bends without stretching
 // the normal map more and more as the scene runs.
 if(uFlow>.5){
  float k=fract(uTime*.48),j=fract(k+.5);
  vec2 offset=downstream*1.77;
  vec2 r0=texture2D(tRip,(p-offset*k)*.11-uDriftA).xy;
  vec2 r1=texture2D(tRip,(p-offset*j)*.11-uDriftA).xy;
  n+=(mix(r0,r1,abs(2.*k-1.))*2.-1.-a.xy)*.5*uWave*lively;
 }
 #endif
 n+=(eddies.gb-.5)*(.044+.14*uFlow+.12*uAcid);
 float big=uWind*uWind*uWave,w1=along*.9+sin(across*.35)*.8-uRoll,w2=along*.47+across*.12-uRoll*.7;n+=uDirW*(cos(w1)*.9+cos(w2)*.6)*big*1.3+side*cos(across*.6+along*.2-uRoll*.4)*big*.3;
 float d=vBank.r,nearBank=1.-smoothstep(0.,1.65,d);
 float crest=.5+.5*sin(d*10.+uTime*2.15+eddies.b*2.6);
 n-=vOut*dot(n,vOut)*nearBank;
 n*=.21+.79*smoothstep(.04,1.45,d);
 n+=vOut*(crest-.5)*nearBank*.33+(eddies.xy-.5)*vBank.g*.62;
 float spray=0.,wakeShade=0.;
 if(uRain>0.){
  float strength=uRain*(1.-smoothstep(8.,34.,distance(cameraPosition,vW)));
  vec2 rainAt=vW.xz+.033*(eddies.xy-.5);
  vec3 drops=impactRing(rainAt*1.47,uTime*1.24)+impactRing(mat2(.8,.6,-.6,.8)*rainAt*2.18+6.2,uTime*1.56);
  n+=drops.xy*.37*strength;spray+=drops.z*.06*strength;
 }
 float chop=sin(vW.x*8.7+vW.z*4.3+uTime*2.)+.63*sin(vW.z*13.-vW.x*5.5-uTime);
 if(uWakeOn>.5)for(int i=0;i<8;i++){
  vec4 pulse=uWake[i];
  if(pulse.w<=0.)continue;
  vec2 radial=vW.xz-pulse.xy;
  float r=length(radial),age=pulse.z;
  float front=.15+age*1.64;
  float offset=r-front;
  if(abs(offset)>.72)continue;
  float strength=pulse.w*(1.-smoothstep(.14,2.25,age))*exp(-11.*offset*offset);
  float curve=offset*28.+age*3.+chop*(.45+.24*age);
  n+=radial/max(.06,r)*sin(curve)*strength*.66;
  float crestLight=max(0.,cos(curve));
  spray+=crestLight*crestLight*crestLight*strength*.055*(1.+chop*.45);
  wakeShade+=strength*sin(curve)*.27;
 }
 vec3 V=normalize(cameraPosition-vW);float dist=length(cameraPosition-vW),soft=1./(1.+dist*.02);vec3 N=normalize(vec3(n.x*.3*soft,1.,n.y*.3*soft));
 float F=.03+.97*pow(1.-max(dot(N,V),0.),5.);vec3 R=reflect(-V,N);R.y=abs(R.y);
 vec3 skyc=uHasSky>.5?texture2D(tSky,vec2(atan(R.z,R.x)/6.2831853+.5,asin(clamp(R.y,0.,1.))/3.14159265+.5)).rgb:uSky,refl=skyc;
 if(uMirror>0.){vec2 uv=vR.xy/vR.w+n*.03*soft;refl=mix(skyc,texture2D(tRefl,clamp(uv,.002,.998)).rgb,uMirror);}
 vec3 c=mix(uDeep*uDim,refl,clamp(F+.1,0.,1.));c*=1.-.16*uGust*paw*min(1.,uWind*3.);c+=vec3(.9)*uDim*smoothstep(.55,1.,big)*pow(max(0.,sin(w1)),18.)*.35;float sunlit=surfaceSun();c+=sunlit*uSunCol*pow(max(dot(R,uSunDir),0.),260.)*1.6;
 if(uAcid>.5){
  vec4 detail=turbulence(p*.29+eddies.rg*.27,uTime*.41,vec2(.18,.17));
  float scum=smoothstep(.44,.82,.59*eddies.b+.41*detail.b);
  float film=1.-smoothstep(.01,.13,abs(detail.a-.25));
  c=mix(c*vec3(.51,.72,.26),vec3(.55,.89,.047),scum*.65);
  c+=vec3(.33,.54,.078)*film*(.12+scum)+vec3(.011,.037,.004);
 }
 float shoal=(1.-smoothstep(.04,1.36,d))*(.38+.55*eddies.b);
 c=mix(c,mix(vec3(.24,.36,.27),vec3(.4,.51,.08),uAcid)*uDim,shoal*.48);
 float foam=vBank.b*(1.-smoothstep(.015,.16+.48*crest,d))*(.31+.69*smoothstep(.29,.7,eddies.b));
 c*=1.+wakeShade;
 foam+=vBank.g*(.34+1.13*eddies.b)+spray;
 c=mix(c,vec3(.97,.98,.96)*uDim,clamp(foam,0.,1.));c*=1.-.37*(1.-sunlit)*(1.-F);c=mix(c,uHorizon,smoothstep(40.,230.,dist));
 #ifdef WOODS_WATER
  if(vTint.w<-.5){
   float crust=smoothstep(.33,.64,eddies.g+.09*sin(16.*p.x+3.*eddies.r));
   c=mix(vec3(2.25,.34,.009)*(1.2+eddies.r),vec3(.085,.019,.01),crust);
  }
  float transparency=clamp(vTint.w,0.,1.);
  if(V.y<0.)c=mix(c,vec3(.2,.67,.82),.69);
  gl_FragColor=vec4(c,mix(1.,.23+.52*F,transparency));
 #else
  gl_FragColor=vec4(c,1.);
 #endif
 `)}));
 water.visible=false;water.frustumCulled=false;scene.add(water);
 water.onBeforeRender=()=>{
  W.uShadeMap.value=sun.shadow.map?.texture||null;
  W.uShadePixel.value=W.uShadeMap.value?1/sun.shadow.mapSize.width:0;
 };
 const mirrorSize=quality.mirror,mirror=new THREE.WebGLRenderTarget(mirrorSize,mirrorSize),mirrorCam=new THREE.PerspectiveCamera(),clip=new THREE.Plane(new THREE.Vector3(0,1,0),0);if(mirror)W.tRefl.value=mirror.texture;
 // Baked in Blender (tools/blender-sky.py, tools/blender-ground.py): the sky as a panorama for each kind of sky, tiling ground (sand, snow, earth, rock), and the water's ripples.
 // Each loads once. Until it has, the scene uses plain colour.
 const texLoader=new THREE.TextureLoader(),maxAniso=renderer.capabilities.getMaxAnisotropy(),tiled=(url,srgb,then)=>texLoader.load(url,x=>{x.wrapS=x.wrapT=THREE.RepeatWrapping;x.anisotropy=maxAniso;if(srgb)x.colorSpace=THREE.SRGBColorSpace;then(x);});
 // Blender 4.3 detail tile, embedded so no new texture directory is needed.
 // A torus sampled with mathutils.noise closes the tile on both axes. Red carries
 // octave noise for staining, green and blue carry progressively finer grains.
 // Use object coordinates for bark (so it moves with the wind), world coordinates
 // for stone and soil (so neighboring meshes share weathering). Preserve the
 // original haze, growth and shadow shaders by extending their existing hooks.
 const patina=texLoader.load('data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/4QAMTmVvR2VvAAAAWv/bAEMAAwICAwICAwMDAwQDAwQFCAUFBAQFCgcHBggMCgwMCwoLCw0OEhANDhEOCwsQFhARExQVFRUMDxcYFhQYEhQVFP/bAEMBAwQEBQQFCQUFCRQNCw0UFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFP/AABEIAQABAAMBIgACEQEDEQH/xAAfAAABBQEBAQEBAQAAAAAAAAAAAQIDBAUGBwgJCgv/xAC1EAACAQMDAgQDBQUEBAAAAX0BAgMABBEFEiExQQYTUWEHInEUMoGRoQgjQrHBFVLR8CQzYnKCCQoWFxgZGiUmJygpKjQ1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4eLj5OXm5+jp6vHy8/T19vf4+fr/xAAfAQADAQEBAQEBAQEBAAAAAAAAAQIDBAUGBwgJCgv/xAC1EQACAQIEBAMEBwUEBAABAncAAQIDEQQFITEGEkFRB2FxEyIygQgUQpGhscEJIzNS8BVictEKFiQ04SXxFxgZGiYnKCkqNTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqCg4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2dri4+Tl5ufo6ery8/T19vf4+fr/2gAMAwEAAhEDEQA/ALHi3SGPw50O4P8ArY/mPtV7wyI9Y1hr5lzttQoPuu4VJ8Vb9bbTLeygIEBgIUDsazvhpqqLpt1bDDXIiY/+PVz04TWBqTpS5XG2r+1zXb5fVK5y4jFVoYaE2tm0vJOWpp3ESy/DjVo4BgmZXwPTOK4XXNXeXwbIisQdwB/DH9a9B8Dyx6v4Wvlc42Bg4/OvMrSIazpN1Egz5TncPqV/wrqwFTnUnibXh7z6J3u1+W391nNmcYVKtWL2U4zX4f5Hf+DTMPhbdQOMiXaxHpjGP5VYn1tzJ4ftASzhBn3+YCrXhYRtpEelHiR4/mH4f/XrKNqLfxfbM6kQwqyD26laxn7LEYqVZaTu2r9HLW3yav8Aefa0sdS9n7ap5yX3WM7x3uvvEOn24JXNxg49AQK7fxRpEcAvpcf6mIYz9RXB6nOL28a+Yj91L8uPUnP9K6rUtZn1tLsIflkiCMPfGa8yten7KPI2kmvV7v7m7+juevTqLF0qShvC9/8AwJHG6/eRXNos5X/WqqKfxq9caJ9v037TB/rLWPqO+Rn+tU9S0k/2TbRKclGwB9MGt7wpN/xJL8OMMsT8H1wtexWqxpRhJJXi9eXzktrdm7ryVj4nPksPinCD93RHN/CXUWla/hUkCQtkepANXfEOkpdaTrl2mS0bH+hrK+FAEWvX0SDIRGOffNbVn4gtX0PxDav97ec598j+tVi/aQxk58yTTi32V1ql5pK7PYy5PC4yapLaMZficd8ONZNvot9Yyj5rh+AfxFe469pXmeB7a2jbIZFDfhXh02hyaJapdoCEChgR3IxXten3xuvBod2G4QEgfiBWGeODre2pU26blLrt39b2OLOMHLFZrRxtDZyu/wAEcv430Ca3ttOgiU7XRQCPb/JrLttNKeFNShIxcQAuPwFeoQrHq9rpLzY+VA2T7HNef+LpBpOvarbqQsE0LL+Jyf61x5dm0sTD2MIu6bt5Pn1X47ny+brEU6s6MNopv7pHlXhS1eW2jvJBliXGfUk//Wr2b4a+FoRp7zMoBbLHPfPP9a8q8GXaz2MNvxlpsAehFeqaJrzWWnSRIQrq6qB+VfQ5pUq8rpU5t2u1pr7ruk/N2uu54eDpYmNWrSpq3vJP0MrW/B1vo+iTW4A23Ny0n9RWNoPh+G58U38eADFCQo+oBxXU+KdYS505FPOxwxPoTXnHgfxmsnxD1RZGxujJHPbbxXl5bhsTicNVqOatJXa6KWqt+H4nmZphMVRzF4tbRi7/APkp6BbW6Np8mo9HhjMefTqP6Vwfgi2W/j1QMcNP0+nzf/WrR0LxGL3wxqdv5nzJdFPrjNZtgkmh6rEg4R5cY9s//XoVCph4VaMk25tL5KXN+jXr6H1uDm8RRxFWp8eiX3XPQbuygi0+3UEHaohH1B/+vVfxFOllJbSJ8uYypPvgf4mqtm0l1DeOMvsujtHoN1W/iFALK402P7wmGcfiBRdvEqHKr2v3SVm399727M6ssxTwGBjh5vWTf4q5wvhab+0dE8QWpbEkr7cepxim3vgFrSJrgLtEYJz69B/Wsjw5qaad4mvYnyqtOePXn/69epeNNUitxawq3EiNke3FehO2Dqzik2qrje38q2uum17dbHbmOYV4xpzp/wDL1a/JWK9lpya3otvxllURn681t+M71IfDMlunWAAHHvXJ+A9Z8o3CucxrMfwpt1r41WTWULBkGSo/DNePjcNVpYiKTvTvzLrZtpfdon+HU6cHQqUsLGpLak2/yLehXzR+FbuIZ8w4Ye/3TU3gOeX+xFnVcD7SRn071DbW2+aCKEgRfZgW+uR/hW18PIBdaXrFuMbI7jK+xxijF1VhpzdKLSco7bNbaeVtPVp9A4fwlOphp4iS+OSb+bt+hWFobjVvIP3hMzZ9Qc//AFqq/FZpNS8E6a4Hzpdbf1NbiQiDxCj44K9fqR/jWf49QWr6ZYFv3XnAgH16/wCNZwXJiaUqd/eUXpuuq+6zP1fOcFKtQwsbe9dS/BnH+Or641XUtNhTJVyMfTNS+Gv+JB47aBuIpICh+pGa6DxTpSaY2jXcg27OOe/IFcrf3H2m9/tBDmRZCAR9SP6V60JKeHjQj70oRtfpa7Sdvm7d7H5BnFZThJJWjqvm3/wDrPAN0bW61mxz8m1vyrh/hXcmW81q2k/jmOM+xP8A9at/RrhrPxDG+7BuYTn34Fc3pkP9heKS8f8Aq5HZjj/e4rojh4zhVXN7to/NpNK33u/r5ngU6ksTmFTDP7VNNfI767v20LxpZqG2h4dx+oYDFdT8RYI9P8LDU4sGRmHIriPF1s2rXcWown5UjBz6EYJqLxb4qkv/AARp9kG8yZpl49cGvH+qTrYjDVknolzu+ml4tpdW9/mfVSwbr0sJSg7KKtL8zltA1GfUNNeMk+YJ2bHfG416ZDb/ANm6fIzNiRinX8Aa888P2f2HxFGzDEC7C3p3z+tdz46uVisNPmD7I5Nikj14/wDr131IVYYmlRUeeM243vazUbcyfS6t9x9Bgavs6lSnDv8Anr+hU1S9S01zT7RsBJVLE+5H+IrTltXsbC7kjU/6QSgAHbpn9KyvG2jM0mlXkJ3q0Srkdju/+ua9S03QFutF06RwNrJhs9jgn+lePisXSVOklHlk+vmmlfz2X336Hi5tTjVlSrdJ3v5NO55h8KNF8u51CTjzdr49c81xmuafLp2vyQxAlLqUK49fmP8AhXeaBe/2H4y1izTnMeU9Ov8A9ek/suHVbiPUGwPJdsg+vWuuE6qxDrzXMoqOnnZQuu/V+liswqVMnzGeMfwuMV8mtPxN3XtFtrnwHabAPtG3GO/GP8axdIupWEGmjOWVogPyNVtK8THWdUjst37pXIx6DjNdVp2lR2Pi7TZnAEPmNz7E/wD1qyrVnTpxota7pdGmvi8tm7+R9BwxCdV1KdZXcoylEqanrT6LokUWcSW5KD65xXm3xR1Waa1/tAEgyocH3wRXoPxHsg+vwWiD5Z5Fx78//XrB+JPhEjwna2wGJcY592Iroy+NDDPD4ma+K+nVbXb+Wq9DsrU8PUhzyj77u36X/wA0eP8Aw6u5muY852xlpGPuSa9M8Oyz39nqEhzvjkwPyP8ASsn4deDNj6nC3EiRFR7kc13/AIL0Ew399ZY5eAMfrivRzKcKdWtVi7/Dt8r/AHJrX1PA/wBmjilZbpP9TmPEF8Y9DvJH4ZlGAO1eO2dpcaXqUOpDJkuxsP0PFe4eLfD80hvIVGdi/MOwxXHnR4Z/Dtg4G6WOQkEe2TiuzLa9LklQkrXet+8tfvs9ulz5vO3H6zywV4ylZ+ljJ8M209ms4bPlySCXH+8a7Xx5bLp9lYXYOGOw/jUNrYRw+HzcSkKzsAD7Cr/xIsnv7HT0jOV+V19+lcX1upXxSrRp6N2t2tzW9NLM+ZwdVzzOlR2jzteuhqeA2Fx4QvLqQ4mkmUj+dZHjDVn1bxRo0QbJQ/MPQYp+hXo0+2i0zOGdg35Yql9kEni+4vDwLcA4P5Vnh6cY1qlaq/e95x187L8H87+R9HjMCqSqufS7XzVkcT4lsn0zVLmbGZJJgQfToK6+6iuddOluDljCEP1JJrN8UpHeW8LZB811YN75zXoGgaH9lu9Ljb/nkc57HBrozDFwWHhOSbkrqyeq2377vXz8jwKGPUsFh+f4tYnPeGNGkjk1VMYVPmH8q4Ky1GW01LUkY9WEbfTIFetaNdIPEVxAP9XPxj6cVw+u+FWtNcLldsTu4b36H+QqcJONT2sJrRq0fK7TXyXMn6XP0yrP6vgqlGf2oqX+ZYstektddeF87BGEH4jNbXw715tFttaeZsrPIWQH1rl57F7iNr1DyE25HqAR/IUahE9laaGqNgXMpR/rWlenTlFU+V+8rp/yq3NG/ocGTYqiqaoR2bS+67PfrXRI9Q0p9QBAaNA4x7//AKq8m8YXk2qz2rc+ZbuvzfQ17F4YZkB04/8ALWzJUHue1cJBocN0urwsMyRkH6HNfO5NWjh6tapKNmtr7Si/da8rLbstT9Xp5lCrQlOWrjFW8lsbXxq0cP4X0+VOiKCCP0ryjwRZHU7GaKTlw2/P/Av/AK5r2fxBOur+DBbzH54gM59B/kV5b8N7iGzOrQSEFxC4Q+nJOajLp4iOErKMbyV7d2lK1vvvb0PwvNFOWErUraxlH8WWtS04RixnXhokZWI7HkVm3eleXpD34H7xjha07e9Go+Hbw5+YjcPbJrH8RanLZ2VhCOELbMfga97D4WjQrRtK70en+F6/JRb82z5mCqQz2lHayS+W7/M6bSj5/gGV2xvCAE9+vNcpotsl1rVhG3zxby2D7Cur0izkufBN+Ixt2RZx7cf4Vwtjqp0nUtPJ5xuAHviuXDV8VTqVJU46WjaW6jbbTzvr8j9ZyzDc1HEzvu2l/wCA3Oq1rTTbTX6RDljsTHtg5/WrHjS0ku/B2mRHho2V29Rjir80yX1xbzY6uqlfwGa3vGGlxy2c3ln5FVMfjkmuPEYuvgFQ5Zcy0uvRX+52at5o+awGYKFaSqK13dfJW/U0/Dmhx6/8OILgjMsTAbj9RW9Br0Kabp9opy2dpx/n3pPhtb48JT2GfkZcg/8AASa86e8lstVijJIHnDb7V5MFLGzqUMQlFLmXpvt/n5n3HD+TPM6VStLXlfMvRk/iDQl03xxHKeBJGcn1zmsfWLj+w9HvI1zlpS5+mK7Lxg+/W9Ml25O5QzfU1geO9HH9px2mcByHP0IxXs4LERlKKdrRcV5pQsn66LX0Z8nm9aGK9nCXWOv/AG7I89+HMyr42Qy8RybmAPv/APqr03xPq6hNMjjOJPMJz368VyMnhw6N4vsvk2Ky/L79f8Ktags1z4htUdCFiYgD8RiuzHezxuMjG6cOTlTXVOyd+1tbeR+y8J4KjUxUMWvhjTf5M29Yvv7R8ZaPK4+SCRdxNdn4o0y38QajYgEeWqhyOx6mvOLtpJL2ZYzmWM7voAP/AK9b39syWugR3kj7ZFTn2x/9avnczo4qccP7JOd0vLd2S9UnH11PznPX9Vq+0g7Npx/NkaafBp3ju6htiAjc8emMV1ENnHofiL7S/CyQhW/WuP8ACV8utzT6tj7yAZPpmui+JuqJY2NhcE4LEgkenNYydT21PkWtmpWva70Tf9eXQ+Dm8ROvBR3cUn62/wCAczf62h/tudhkylgPpiuQ0S3+3aJFBEuHEmSPTPH9K3NSt/8AinJbsIcyHoKyfBt0lvqEkTHbs2s2f8+9fTUJzWAqSqyTk2m0lqlyt3v3vr6I+uq4GH9lVMels/yVjF8UzTadoVraPnckuMDuM1uaJrMWt32n6dMfmiiTr24B/lTb2z/4SDVJUZQY4gT+P+cVzvg2CSX4mSxMCpXHHpwB/WvTweHUqc2nZrXXey01fd3VvQ/N8C44yslDSULy+86CCxY+JRdnIijuBGnuOc1f8TRpbRanNEMSSoNoHfpWr40sRoWmGTgP528fXJAqt4mt82NgzHa00a5+hFeRRjLEVobcqun58vLqvudvQ+l4kqOnTjOOqlp92p5hpaz3Uml28wJVHV2z7Nj+Ve5XEyXPiCzS2+75CocdiRXHRaBFbQ/aIwCYmB/AHmuo+EbJ4h1W6k+8YBk57dKyzicYUZeyt7sLPu3rt303+8/KXWnXx8JUV7lOzfq2ReG/D5m8ZlAvAI5/D/69Uvjy8Pht0jXAlxlcd8iuri1dNA8WTMy7cBgD6npXl3x5u5/EOpWlweYyq9PXIpYCtKvmFKMpWgotOy0sr2+emnmj9nzCNSrGnUqP3XC3zSDwXZ/a/Dhkl+4VbGfXFVp40u5tJglHMUrOPr/kVZF1/Z1pp+nQ/JuHzY9c1i2920vieGJuUTBGPx/xr6RUKjxk6f2Z3k2/h1Ti4+SVkkfm3C9fEYrNKsEtE7r0PoCzuAnijS26bolTj6GsKEJZ+J9SYjEU/BB+pP8ASrMEv7vR7kNl1IOfbNUPiUTp15F5fytIVII75r89U69WNOEndNW9bK97/JxZ+y5NXksUsM9eaLX3Mz/FOqbZjZwvjMBJx69K8k0GW5t9Tu+vIZMeuT/9evRbG3Gr6q5ZvvLtU/jUOn+FUGs3ZQArGA5J+uK+ows1gYe2cLzlFK9+urWne6v80fMcSZlh8vjKlL4pJX+RD4CiE1pewOM4QjB9c1ieLovtkumqMgmTH0PA/oa2vCl9FZa3q9qGHAwfqDWLLdvJqFmHXcv2koPxNY8jrzqTlPkSs18kkl6av72eNTofW8yp416aL/0k9e0nRRpfgbVJnG5Xg2j8s186WMU+qa2q8kJPge3+cV9QeLdSh8P+CXs2b55Ig3PuK8g+Eugx3N/PcTrw0hfJ7c1plMpKhKvUny87vZ9HeVk+9+nrc+oweYPD5Ri6z6v3fyZqaMGVy8nLwYyD34FehpYnVdEuJiv/ACzUjPsa4jxRNb6KLgKw3sjHjv0rrfAeurq2jRxbgF8r8+f/AK1eXVVevS+tRVpWso93ZXb9NP6Z8hRoVq9KGIS0Ul9zNrwXILHU7e2Y7Y8fdrK8R6FCnjERuuELb19jkmlZJpdWS5gyNrgAeoBpfGWoOPEQlcbRGMk/QV48cPUo5i6cF7zUtXtJ2m16aW0P6H4bTw2X1Jxdrwa/BWMzx1qtvp+o2sORuWZW/LHFYfiXW01bxMJwflQhCPbP/wCquK8ZazNrOvK8JLkEHFU7a/kS9neVvevYoYb2lF1JL7PLtoua+rfzv8z+d8xUsOnzO8rtfeev62sGs+I9KeMj5VRRj14/xNddqXw9Vb21ugBncNw+o/8ArV5p4W1GKW7sZZDtEZB3H8MV61qnja3R2HmA/KNvPcCvJxVLF0K0MPTd+Z25k9rtyX+Xpc/ccqWKwWVQjQ1dtfQ8ng08T/EnVLRP9XsbA/DFY3je9Fv4furNTh1JB9hjH9K09H1kQePLqcj5mXkn6VyfiTzdX1K6iCnbIW5/Ovr6GEhQrUp1qnNfldlff3bL16M+LzalUr14Vfsqz+d2mXvAWtCLw7LbRLh/u/oK6T4gRPqXheyySWRefrk1xXhKyez1JoW4jCE/jxXZPff2jpZt2HzRHcc1z4ui1z4tu6k1JpLa7elv6vZlyUMJXcorVWf6G5pulrceF1WVPlIwPyNeYXWmTWPju4iQHyfs4BA9SM/4V7BIrW/hK1lDYUMuSP8APvXPx2NvdXVxfsAXZStcNKpOUakpXd03Z9d9PvskuzZ1xxUHkFdP4ZOS+baON0G6W21K8hlbDsN3P4f4V0fw58FjUfHf9pY/dsVJPtj/AOtXld/dXMniy725WJGwT9K9j+DviaILEhf5slT9MV6WdQnh4ynytpw9N2rJ+STep+W4fBVKF62Gd5T0+9HP/GnUi+orYI2Sk2WA9AwP+NO8X3AfRtLuenlKFIrX8XeCJNT8WS3Mikxdc+tZXivTJZbGS3CnYvI9uOP5V5+W4iknh4zVowvHV63t8T+d9eup+hZ7h6Ty/C0W7yjZy+ejRzeneIjqFpcQxSc7WAU+9df8FLkaFZ61MwxLLla868BaO7+JniZThT09c13On3yadqup2aDCEtg+4wa9nGukqVbC0Em5qNmtfjVrrt1R8u8lo0sROjQV01F/cy/8QriRo3voeeeSO3P/AOqqOuaANX8G2t8Dudjn8iKi1bVkm8GtnkjBY/Wr+jXrSeBLC3UZffj8Dk151OrHDwTxSbSbaa6JNS07/FJdtDq4gxkpZfDDR0dOdn6WOLubN7a5t5JT/Bxn8D/Srngvw+l9fz3snYYXPoP/ANVL8ZM6Jc2YiG3dHkY9elSaHqvkW9vHGOTHlgP1r18fiObCwqwjaN07dXFN8z+679LHzPC0uXFSxFP/AJeaL5Hd3moRJa2SxnAT5Prg4/rUHxDuPtut6Xu/1bBT/KuPvdQaNrK3YkyLIGPvk1sfEPWfKm0womJQFwPbpXgSpUqkoOhL3nzvl8tHZLvurdT7zKJVKeawUuin+JgWGr/2RfrGzfMXAzXUWGqJIurvDy5hwPwryXxXqUi6lbGE5DYfNdvoMz2+k3DlfnmUrn8K9h4GVLLnOT91tqOmy96Kt9+5+Y8T0FmOJjiFLdr8zh/Duoz3HijUWySZiScdu9d54es4b6S3mlA2xTq5+uazPhr4diuNTv53XHysT9RVQ66NA1IWxb/WSdD9aWJk8ROphKKTnGN77p+7ZffKV35+h7jx3PN4ehvBJHpfxXu11Ga1gibJEBzjviuT8N+I4dI0fUYM7ZwpCkevWodQ8QDUNQhVDvkRNprnj4dvJfOuAGAJLFfau/CQVGlKhiKau0nL0Vo/+BJtn02Bwf1uNLA1pWSV389Std6xeeJ9Umiydsa7Se3TFd54Fvv+Ef0yIO5LuCFH6VyXhSxTT2u1uMfMN5arcevwXEsYQf6qQjaP0rnq0nOnHDJqLSlrLonJXt6RW/V+h+j5fgaTqPCxheEfu2Pc/B0q3b2sbkeZ5gJ+hNN+KdmkV/MVwAuckd8isLwVdOuqIyn5coQfY1D8TdTnbUzCG3LwWNfFyw8nmahRbcL6u99Y3gl8936MVatLDSnTg9LX+R5Lb3KWWpTBgDzgE1mapOkWs21oMkT8H61m+J9QezvTKG4Vt2Paob/Vo5/EGlt/ErKTmv1DCYSFLCpzlfRrlavpfX/0m3oj8KzOE6+ZxnHVO7+aR6bcxvpWnwxKSHJDZHpWnawXuoyWi5Ysg3H37Vt3OjRXthZXBxwFH4Vo3dxDp1zA8IALEIPTHNfDVaqnCnGSs3eOm/Vp+qsj+guH85pQyqFKSvNo4+6h8nxRMydGByah+znybuZcb0J5/GnXJYa7LIclmGAv1rpvC+gDVNC1EEHzm3ZNOriHh8HHEYid6is7J/N2t9pvW3Y+bqcsIctTbT8zl/C8T3Ud1PIuGPzD6Vq6bZv5FxO4wrvtAqWPTpdFt5Lcj53wFq7Y2zyaUVJztIP61Eq+Ip1J4uN3GyjZ90pNX9L39DysQqaqu70k7fJHTTeW3g4WrkDAJB+g4riNMvvMtFTOCGJb8Klh1aQyS2sz7o0waxzfxaeL1wNyc7cetcuClLC0Kjbtrpzb3dtNOiaaX+I0zagsFlksJbV2kvmc/a6Yk8+trJ/rAjsD75rN+FeoTR60kJyAH6+4qvb+Kc3d5JjAk+Wul+H+nokc10EGcswPpzX3GMUVTq/WndJQin1aTuvvT3Pg+E8a8Hiqyxuzty+ux72Ly3uPLeTBDkr+NcR4hmhttbmt3AaNmP8AjWTpHiZzerbyN905UH9aueMdMnIhulyS2fmr4HBYL2eKjOb/AIig9dbLWMl876eXqfYV6Kq4nkqPSb0M/wAE6TDe6+LiDAZiVP8ASqeueH7jSvE14jrkSSEA/Wtf4e7NL1RTLwSF612/iKyh1TWVMYBO4H64xU0sRUweJlWvq6fLZPS6Vtu7t97FVl/Z+Nlz7OLX3Hkmr+G5LXS54nBWML0+vNL4Jvo5LaC33BkhfJB9M4rt/iYyWmnTMCAFBOPUYxXgvhfX0s9Xu9snyF9oXPvmvrsv5sdlc44ansmrt2dm9GvLpb/M+ShRrZrhq1WS13O9+NVr/aktgwYYBAH4Y4rOsrRdL1C1Ln5WjA/GqFxqz+IXjWZt2w5PtzV7xM2Le3dD86elOrg1GhQoN2qRT3etuXXT0Pn8j58Bi44Of2Lr7zU0jT113xIMD5Y3H5cVN8XfLtdZsEBA2bVqp8PdQNpflpSFYhTk9/8AOK5L4q+Ko9X8TW6RSAssgzz6Vz4XD4jB4m9OHOqaTb73b0Xnax9thMSlmntNlGNjCWxfV7mwZWJQqRn6V7a2ix2PhdZgBv8ALyc+vSvMtKtl07T45GxuB4H867Txn4ujtdDt44mAPlZxnv6VrjliatalHDwtB6eSeyt00a5vRn4osTicXjqeGhrFMqeHdWTQJLrco2EsCfUmvLNevxrOu3MyEjy5AR7V1FrqEj+Hbm6uBliN1cJ4ZuUutSn39ZCT+tfQZLh26zqwknCWyas0neOr/FH1WFksDWnXestE/vPQ/hdpcureIGSTlugJr6Ivvh2unaH5zAZKEP8AQ15V8MrZLS5hvSoVTwW9a911nxAt74amQMGJjKgivhc/x06GLWHpRco33T6SknG/fa1/U+4qPE4uvHEYf4dEz5W8W3H9lXNyIs7WyMeprG8NxyNexTSIcOw3V0fimxN/qp+U7clT6fWutsPBAsfDIuQv7wgMMjmvo62Njh5Qp1LWb18kktfRttL5n9D4CdHL8Cude9P/ACO68EW8S6YLoL8ojIzXLeJ7gXF3dzu26MLgH6V12mRNpPw/BJxJg5z715u6y6rZXnl5KoxB+lfGYfDvD42GIvdKS0Xndtei1bPyjMcTKSrTTsr2+R494wnS/vUjiP8AES2PrWB4gW5XUbGeJTiPBY10h0eafxEsZX5XkH866/xH4PKgukX7jZhjj2r9JqYqjhVCKnZ1ZK7W+sXy28rayfmz8wq4qng8dSVTZ/56nX+H/Ez3fh6AbwcRqSc96gg8Qvq2ox27NtAl+WvN/CestaQX1rk8NtQH2rtvC2h3E+twXAU7SNx+tfN1aEMHWlVSumrWve3NJx38nr80fsWBjhsIpub31X3XO98RWFrpt5bXGQxZVz/I1u+ENctojcRR4w+VriNb+0XV2kT58tBgD3zV/wAL28lnf3Tsp8sHIz6YrwYTVWlUjVtT5mpJNap63fo7P8DhxOCqVqF5vWz/AOAdhrNmmopJIhGYmLD6YrLsI1srS4XdkgA/TiuZh8XC11K8t3kOwIW5NQWni+G4tpN7jLHacelbQjWniJVOVp30i3ppdN/jFeiPioUMTPExo1NYxtr62Kscq5upA24jOfxrNt7mKa0nUnLA5Oe5q9cXEUUD+WPlYkk+tee3OvpYtI6tzvPyjvk19FhsNWpUpKnyuS0k97Wte197K3zPqeIp/Wqd4O/LZfJEuqaO1sm+FSA8m4k9q9Q8C6Y//CJPIqEu2Wz+NcXPqiXPhqN5FCuRnP4V6V4I1qKP4eTDK71GAe9cOcVKzoKpUm5Rne9lsklp5PTc/BPrWKxE4xjHWM7HKmONdXQqcOhwffmvadXsIrjwrb3TLgKC2D9K+cNb8S/ZtXjmjGQZOcfhX0JpmrjXvBm1WGVjwF/CvLzHC1KFTDV4yTacFJJKzTa5W/Rbrqfqk44tSoVJ7RZxPh6dNRu55I1+SJev0rq/C2t2+pawC33kyoWvPvDuoppsN4rHZlmU/TNYHg3x1GfF7w23OHOPrmnP2taFZw5ZJK97bu91yr+6fS4mjLMfawS1ilb8mdj8b5vLaZASADnHsa+e/DWkPc6hdS4YqZCVxXv3xJD6zcxKyH95iNjisnwR4Wg08usqDCksGYda9HKKnssDGUZrmk0nddU9NPTX1Rvl8qeAwPJKO6OM8N6W1nqUu/Jjdx1rtb3TIbyZsjEajPP0ptxp6x3ExVcAE9O1W3kW5t3jTnbFtz6mnUr0q3JOKT1lddbtPT01v+B8VGgsRi5YqK95nDX1yumtcsjfPHxx+deAXmv3EnjSN2ZjF5hBz7mvoyDSY9Qlu4m5JFeKeKPBkmn+KkVVKgSdcdec19/kkow56NRLayaevN0v91n3scksww9GVXDS+OSPSvHGqDR4II+gwpGK51dRfxHdw2/m7l3AAVF8Q75tXvfIHVGCAelM8AWg03WYln6B/vGuKUKX9mc0FzRl76b01d019+3ojhr4eGW0XWpx99I7HxsF8O+FtmeseDXnnw0T+1L3eiFstjNeh/HGES+H4Y4zkTDBI7Co/gN4IKWTzE4C8jNctKdSjlKr1IqDTcZq6ur6xtfyd/mfK4Sqlhniau8nc9C0/fpGlbD0jGcVr+HPFMl7AYC37uTK/Ssy8iN0Z7dcmQ5WnaHo/wDZ6RrgjC78n1r4TD0KNFezqv3uTmTb3aekb/4dH2P6G4dqUYZU1Nas218OwTbCVy+8DJ+teijS4v7LtrdguSuCK4G316E3ttAeCDuNbfinVpLaKF4nboOR9K8PH4iVbFxdTWDUVp8pf8A+slRqYunSpye60NvxZp6jwusUQ5AJIFed6DbpZW8/nJsLjBU966w+JjN4eDTcD7uT9K5WbVoru5DDHydB6134Z1MLFShUu+ZbrSztr8lf1Z8NjMvqUqUsPNe67v7rnM2/g/7Tr6XK8IrV1fiwW1lorwqAd2FyavTWX2GxFyX2b8MRXmnjXxkJN8Cjcycr7161Ck/rUWouLbbTd3urWS6LlV/XQ/Fcdl9fG11UltHQ5Wz0U/2zNtAVG5Br3L4bWcUttKsn+sRSQcV4nZax5qxvKNkisOnpXsXw7vXNlPIhztB59q9fOa0KSpypSck9H57y26Wdz6KlWxNWhCE+n/DfkS6i8C65bbh8kjYI96t6lEbCa7lGBHjH4YrjfFGqSv4lto4hgBgePWum8QRXM2meduIUqNw/CvBqUYYxww9aT9pJxtbS7Udfldn7JUg6lClKTtpb+vuPIvFu5dRmkt2zuTBx3rmhd3UFxtTIBI4rv7DQm1hJZsEBXwSfSucvNLA12SP+FOAR619TgZ/XqiUo8sHb3ltZcy0v+PdnykcTGjiHTWrjudNd3sUOhs2RvCqf8a800PSzrevspb92zZxWxq15NbWLxcs2Spqn4CmKaujuMBBz9a1w1KnCnUxVNOybny+uv5fkfP8AEGLr4CnKUFdyVjX8Y6bPp2itHETiMirvg7xBLdaIlsh3KwyQK6HxHYx6zp20ON5BBFYnw90E6TriwsQU4+U/WvPoU4V8BJVIu8rSbvezb00+bTXkfI5DODi6tVe9uvU077weYNOeWRcsTurvvhnqgi0W4RmxsylZXjDWIoSsMWCxyCKyvC1w+nxklsxynp7187GjVxtCXPsrpeX8r+TaXkz9Urwq08ulWqfa1RnfEi8GgfaGjGBKxxiuG+D0b3fimQhNzCQEk+9d98QNJm1/TwVXfgggAVi/DnTD4d15Sw2eYw3Zr6nB4iGHy2dOkrTirtW1s7/+3W+RPDuYRq0pQ+3sz6IvPDUFxaQzOB5gG8/XFeZeItbTRI2hyBJnjFel3GsqYBEG5CqoNeDfFQlPEEDqSYi4U18zlM61dzVdKNpNfLq/Nq136nq4LDKmpVa7utXY6Sx1L7Zo91ckDO3BP4Vx+keLkEk0OfmBOK6I6c8GhSLESFlUMB615g+nSaTrW6XK+c2cV7NKj7X20ZW5487vdWV5aNfcrep8pltShWr1uV/E/wAj0nRpRDqjuy5jkwCazPF+gHVLrz40B2Nuzit7R4VOmiR+GA3/AFp0d4Li2lfbhsHiudThhMVKUK/7uSdkt9Vt8n0+4+EzLBOpj1iIrVbnlHjHR/Jv57mMbl8wYNVLe5hS4jHVw46V6Zd+HUu/Dct0wz8ua8qstONv4oihlbC+YGBPpXtZTiatbDSrU3HWPLZu6jrLW3m9n5HS8VTxznCWyPQPE+mt4g061VORswR6V3/wt0L+xtGkW4wo8vIqSy0K2h05HLDaRgexqC916K3ijtImzIRg4r5rH1cXj6E6dWKacm5JPR2S0+dtD4z3sVy4ej8MWVLaSWLxFLKg3Q/dFdyixy2eQqlowAfeufu7MWWnfa1GWZf1qvpOtu0a7Hzu+8KvEYV1cNOUJvmUXdKz5Vpt+Dt2R/UWWZZ9ayunSpqzX4jtQsAviBJVGxMAAV6jF4eXXtKhXy/mGMn8K87uleWc3DfcOMe1e0+DtRt7fQBuxvxwTXz1WdV14uD5ZPfmWjT7ettH2PYzGM8BgqKi9Y6Hl/jXRPsOntZcruIwRXncccljE0j5JjOwf416J478VLeaisaqGKNtaqf9lWl3pbuQDIwyBW+VVZ4WCjXs5a3ctFyvWKv1tLY+RzDMatK3tVo+vqc14g8Rtc6eIS+FdRivNF0uXVL5GKljvKZPcV2mq6K8mCxZUQcCtbwfpEMthLNKMFThT719T9ap5XW57+/N8ybfTSTflq3b1PDlSpVKDnBaP82clL4ZjsAk0q/uwp3fWvTvABik0qNLdQFkUg1y/itQ9rIgwI1BP6UfCrVHWNeoUcge1dDownguRy0d3f7Tfu3t5W0Xds5KeFU6LvHWLNjVPC8g1aO72cJ0rujpsWraOkII8xcF8d+Ktaki3Hh43kShnVTuFcL4a8U3FsZVkUhnY59q+Ji0/ZupJycEmvu3TXV6K3ZM7cdisRiqEnhlrAg122j8M6ZPtXCnmvKYNTWfVGLAbWbOa7zxbrD6yk1qc5J615taaBONdEZJEQPWvqqWHqQjVqTfxKKUduVtu6flY8PJallVniPiepLrqA27SIMgNk1x2n6s2mX26MBlZ8sBXpXiqwWz0KVUHzMpYGuB8CeFZtSlaWZWIB4r6bCVo0MPGFSWstNHpFx1+d1v3+Zy4jFUsbNxm9DqNI16W6+6pKk9TW7Be/ZNQN0fldenvVpvC8Wk6S7AhGUVa8O6NF4jsWdfnwOo9a87EU3RaqUJJxTjdfZ0l06+62dGCoUKVPnqK3Kc3Hq58RaoGf5cuQPc1um9SylEBGNi9qTw34R8m8lZkO2Nyy1j6mZV1eVH5BJIrho2x1WlCh6t97b3+e3c+2xko5nhfZ0n7sEd/wCF9Qhv4iHGVHY1w/ieV7HXxPGf3Wd2BWlod0+nLkn5Rn8atXejHVLN5thLMpI9q4MJGWGX+21HaU2n87JfK99D43LYxynE+2ezNnTvELaxNb+U2MAZFcv8Q4TLqqNn90rbmq54Gsms38x8jywdwqj4rkN1dTyc7GTOBWlONKpi62LlK0W07X0S5enlzaNH2060KqcYbWZ6L4V0+11/S7SMf8s1rz/4m+GUTW08rqpAq98O/GkeiPHHMcKoIINXtT1SLW9Z80gcNx71zVFinj6kJRj78eid7cqs+2mu/Y/I8uqVMBj5uXwpM1tN0RU0uHzOi8HPcYqO7srS0gdVGOCc0ms68lrDHDnnGcCuZ8Ra3IVi2g/MNhrnxmFqUcWsTSteVpbX0Wi06dD0sQ1JRrz0Umb1zcWtl4ZaKQgbxgCvMZNDW81q3uCMgYII71qfEXUHs7cAkquRj2qDwx4gtzp26cjzEXCk+te97CcqDjSShz6LTdXvqvyPyfDYt4alGvB3cn/wDvta1WC28OyqrYkA+UD6V5zpEtzdatExYlW6ms7xL40WO48pyAjrgc966/4fwW9/EjjBZiNtb1spp5bhlUxM1GSfvLVN3beq7tOyP1jJ8u9lg1iHG7lqdsLl7jSPswBYk4WsXS9PNrfiIkgbhnNeh6J4fzthK4YMMH61z/ja0Xw9roTK/NIM18Ngq86HPhI+8lGVn0Td9PPVfcftGT51Tpx+q/aZ0euaL5WmQPFyhGSau6NqmNPhgLdAQfrW5pdrF4j8KP5Z+eMYGO4ry7X9Rbw/qPkSNsXIAzXRDE08XSlGrD3/AHVF3933XqvJXiduIksww7gn76d/Mf4n0lvNMi8OPmb3pfCmo/aH+zy/e3AD860LvXrW90kTEgyAFWb2rgdM8Vw23iBApG13GOe9e1Cji8yoVKCnGMKa3tuktH633t1Pl8VhJ4yjOjUi+aKPRPE2ipp9teSuQWAJUVx3hPUCLd7d+cuTXdeIdSi1TTwpwSwxkVzltpsWkupZMFnwpry6jWKw1Sl7Rc8U7bt6u9n5uyRzZXRlhcsnKvHVMqeL9CeHSTcM21XrhtC11bGOdYWxtYAEV6j8QJBc+H4ywwIxnA714JoFrdajrElvGpWFXyPevcy2UK2FrSVJ3tL/ABNqOtv5Vdv5pG+QKnjqUvaPROx9M+CtQOp+H50z5ilT+dcldQrDqjRpjLfpXafDzw9LY6BKA2Hxk/SvPtXW4svETvyUJ4P4187gqkaOIqqMGoNX72tq7fr2Z7FLKoyniFS1RTktorS/EknzIM7s+tQ2yW81z5hAUiTA9xUPju8W3YQwNzIM/jWHp+pyq0XmLzuGK+gqwr46mpqai6sWn1V4rRX30VmvNn5XjMsrwUpQOu8Z6MsmkKFXaCOp71sfDTwhbyaex8sfcIJx3q34ujS78EW1wfkO3PHrWl8H71ZvC125BJDEA14sZ4vD5fGakrwldvvFRd1bpva/XQ+Zjga/1ZV1eydvxPKPi1fTaSTAMgBSOKX4J679mtNsrfIwJbPY11HxI8ONrQaUqPlzg+vFeYeGbG6s9R+yodoZu1e/gJ0a2CvQjKV3dfdHd/4lb0P2Onl9HGZRJS0loz2vTJopEkmAAjOcmvKvFtwlnrRkByH4Fej6RbSf2U6qchThvevHPiDK/wDbhI/1angV05NVhVxiS1irK67pWb/wq2vmz4vK8wpYSrUoSeux0GnXiXQjUtgEg9a723vUs9LVCRwCQfUV4pDqPkRF1JHHy12WjajNq1vGvLYXGBRmGX0/rc4r3YTaalfTRr/hzTG0Y4mSqReiN6HVEWWRoiCM7cD9a5rXNSXe+OHGVx7VoaXppl1P7Pkjc2ay/H2gy6Ikkz5y/ANFB0p03hLKSlduS2Vtd97vQ9WjKnSpOo3q1ockZrga8pXJQDGB3rUu/Estk6vkq3YCqPg+YzaqTMAduAuav+IILM3+3cGbsB2r0puMMbKNGXLGV1Jy6dN/vSS9ep+bV8fRWPdOa2LdprMus38TNJn2zXU61aecIJosFCBu+tefavAug7LiNtrEZrsPBupDWLSKGZs/xDnrWGZYZR5qlGPLK6XMndN3SXpe70OHNMW6mHjUT91K5k/EUPdaMjsN2QM+2K8P1zxZNZSvZwOd3BAHavojXdIe48LO+RIW4zXhcfw3udQ8QzTbSUfJzivXyicKWHqYqrSb5bRtu4pJrT1b/G48hyijisMpVPsFOxM+v3CtLu2qQRnvX0V8ItHaKa3V8lRyfauW8M+A4xJYwCPDsQOle6aD4bXRVRkjIbbnPvXhZ5mGGxMpUcVFTclGXN1vu18rpH6XiMdShgoUKOgzXvGY0DUIgvGCSa4TxxrreINQt59xLMwPHpVD4vXzJexrESGHJHqa1/AnhyTUxaGdMuw4DfSvMwGDoYOjFYiSnKV35LZff09bnTl86OX+zx1V7nqvwy1L7FoMpkOC64VTXnPxuC6h5U8B/e5yfwrZ8VXc/hG1hjQ4I7Vm6tbDxBpMMpGMk8183gKcazp4+UbU5vl5GrJtyWq80215aH12BxEaGM+uy+Cd7Hmset3dvpBikJAZcGsHTorl/EtvKMmEYau51XQCLm3gkXCMVB962bfwnDpaWUj4DsSuPavq8DjaPsJUJp2la13Z+60renvfOx91/aeDoty0cppnaaTpW3QIp5sluG57UzxBItzbK0OPMjPI/Cutv7ONPh8syMPN2A7R6V53pZe5NzKDyvykHvxXyNP2bqqvTgopNbfE171n/iVtjwPq9LMMNzRel7NFySU6rozJNyEXB965TRvDX2XUDcqNkaHJqaTUriGzdkzglsj6Gui8Pq2r2rDjO3kevFenRxNbB4ZS5ZSbauu6lqte3w3XU/O8YnkU5Si7K+p0mneKP7G0i4EkgBkB25rjfEF3/ahjniOABk1geL/tMdxHbbjlTwB6Zrb0Pw5ey6U5kyQBgY9K81VOWm6kaclBxadnq25Xfp71/kfomUVqMMFPG8697/I52a1Ot6vGh5ZAMVd8ReEJ7MpJEMHhuKpeGr5bTxwbaUcqARnvXrF0bbU7iOEsuWGB+Ne5WrwwWLhh4Rbp1E2rPaW2r72/I+FrY6rSzCFKpG8X5dDlDqZ1jwrHYlcFOK3vh1pU2i2xjmzHCSGI7GsyDSGi8SQ2sfywswT9a9C8Tad/ZNorA4iCZJ9xXzWKzC0HRqJynKy6WbWl2v5dj6bMMHh6FCGEgv4jv95geLorebTrgRsAVBbNfPy3T2WuhuuHyMema9S1PVvtry26v8zjmuQ/4RxZbpJ1/hUqc+ua+4ymFDCYdxulzXV09E007W8k9T1cRRoZdhnSn1R0thrfkaSzovJJP1FeN+Kr/wDtzUpDHxIGwVr3fSvD6XOkyR5AMa5rw+70xbLxJcu52gPnBqsipU1UnThO/NzRaWlvdd38mvmfzjjqlGnXdWG6MXWibUwLCM/3hXsfww0Fk0yCd03lhkn0rxy7J1PxDHbx8DGeO9fSXw8EdtoscDlQ+0c+1aZzWmsvVK93q4vSykrXsvNafMeZ5rLB4Km4r3p7+gkOgW6azHKuF3nJ9qzPi9o8dzFGDkrsP51qeItctrDUfLjYKdwUE1L4pli1XTY1Ub3bCg/WvlcDhKsXTUnGMHa71s9ZNq3d219TCtjsTTo069RPl6fgfM8qXGkSSyqSNp4rItNdkvdQ3ynBLY59ea9k8XeD9unhggUsp/SvNbTwiZpo328BsnFfqeDxeDr4Zy5eaUly2ez21v3syKVXCV6jr1Fq7lzxW0t7pSRqpZnTCsKl+Gss8CRCckMoKj6it6102N4I4GIYoC3ParUenRafJuTC/MQK8ytWqyjLAShdXTSfZWfzad9fQ+VzDFVMRH6lTjb/ACLvhHU113w2wLY2Ajb9K6bwV4JkkheVkBXB5IrifB+nSaPo8h/hBI475r3HwpqYtfCxdwBIWKj6V8xicbUpOootxfMm1HZ/Dv8Aku5+vY3KJYCm44TXndvvOe8PaZBH4mWPghTxj2r0fUZ4ftBiTGY06V4Z4Z8Ul/HM5Qkx+cVPtzXpninWYdMvYHRv9ZwffJrzsXhFSxsIU5e7UV2+zls1+D+Rz47JsRQcMNLe1/1OM8eeFGv7yO5aM4yCOK6DRbmHw/NZvOwXBAxXUa1cW8vhy1nZQSxxmvKPGa3lzdWrR52k54ry6GCVWMsO6jlJarpd+ffV6GWXqeOhCjiHaMdPuLPxW1k61qUUUR+VjuGK6vwjpi6hpFtCecDr74rgbyFbi5hzy0SDd9K634deIAlpeJuP7tvl/PFeljMR7XBKlVjpSlo1tf3ZP72mrn0+PrSlhaWFw32b/wDAKHjfT5LfVbJB0VlHFX/G0Yk060mj+Tysk4+lY/jHWWm1RJt4MYbt9eK09en8/wAJtL/G0ZI9qSwElDDLFXcb3fNv7qurNd/62NYKvhZ4edZ+o/Q/G0d54Ykiml4RSu3PpR4Ri/tG3u5Ih/DmvH/Csd0L+/gYkxPlsdhXrXwhvGhku7aRgfm6HsK7q+W4bB4arOC6qa6tySlv910l3Pt8TXjQpyWGd9UypqWmNaaVPuGMc89gaPAeoJYRPJK2QxKgZ9q1/jDcrZaHJ9n+UyMBkelcL4PSS8sIwT88hIUe9eVTr1sXgXXceaaslfa6938Fb5+h+R8V5kqlB1qjtGTS/wAzXvJYdU8Swx5y7EMR7Zr1iJbbTdMIyMSRn8K8S061e38TR3EhK+XgH3r0c3jXcUS8lBKcj27VGPw8KaoyjZRjG977vmjr+Mr/AHn0OX888EoQd4JI8Q8SXT2Xjp54SQiDaTXU+HfFrXevWu+QhcADn2o1fwp/aWrXRxt3HP61yGnWzad4qVf+WUb7RX0sVh8dg4zUE4qN076Oz5b97Jfiz6bD4jCYnl5/ijE98in+y+I7ZmG5eGDe9T/EfxQ9wq20T/KRk/jWZaCS4WKeTgLGD+Oa5HxPeMLkSoxKFu9fIqnSlio04wuoJeqi1+V+/kepKVHMeSvTetNW+Y29T7DGlwfvMM0um6pA4O70wfYmr2tRwz+HYZFIDIp/GvOdJuZrzV5IoifLeTp6ccV7tOh7fAezatKErxXe99/nZPysebXk82oSi38HX5Hp8OvrYJMjOFjMX3s14L4v1lrzxHIYWHlu2M5r0XxvHLZ6GxOVJQ8+9eE659qtp1cE4VfzOM17mSZdhq0HXd48yTfK9b66elr6n5zmmQ06dOeJvutD0vwX4Ze4vFvsZ2gnPsK7DWPEr6JeWsERKhl+YisX4a62R4X3yDBbK5qHUGGs3imM7yRj6c1GJwWHoV6uHm3KCSX3pS0XnornwGHpyx2IjCrtT0F8aa691qdrMGYAspOK7OHxKbG1tQ/Jfbtz9K5vWdHhmawiI+aMAv8AStDxlo8kMmmJGCFOFXHvisMPPDVJUk2ouEbtrq7u6+V7ep+tYrCUMTgadGrGySf4HZeIPL1LR4JA4yByK4LQ4luLmWOMZG4gj0xV7xDqr6HoREpJKptX61y/wy10XWszxMeGUkn3pZTGrSwWIrwjyRi0/PV2/G33an4fjafJGdSk7pPQz2urm31uZHOxVYjH8qv65JcrYRznIG4ZNV/ECpfeKhHFwhkGSK9B8TaRA3heJIcM4XBrreMpYevRjNNpySbvq3JJ2Xon+Z7OW3q1aEprWpobWiaCg8HSFhliCc+nNZur6xLYxR28DHYyk4H0FdaSlr4Un8vmP5hn8643wppkuu6vbowLqQevYZArwoVOSMpYhckE021rrFpr1T5j+jaVKFF1cdVV4xei+Rxvh4SWOsST7eHYs31JrrNZ1uTWLmPgnysfKPXNdDeeAW0ue9G3e204Fc14fscXt+ZM7o1JwfbNeq8YsfUni46PkXudnFNX+9xbXqd2IdHHUvrNveW3ozvpriQ+GYrRmLPxg+5qWe2tLxbW3wBJGACffvXB/wDCZxpCyO+GTAx71LLr88ca6imSpYAgexryqWClUaqt2jG7a3fKm396vFLvofD4HJ5QUlW05m7erLup6Y0Ot3IUYjCYOPaqvwyt2ln1VSPXmmWHilNc8QLEuP3sJdvyNb3w3iX7Rqm3hVyrH8KnE4pUaEuVXjul3betvRSX4ni1adXLJy9r0cfxZyGo6c9yty4f7rL+HNXNe1oWuj29qGyxAz+Iximaw5stDvpoxuXd1H14rKmsf7U0eC+B4Vc4+lelSwtavhaUJfEm29dFdS2/A9binFqj7OstFt87Ii0Vo4LmVVI3uuM+9b3gd5LXUrt0J3F/0rgvDcs1z4uuYckx5JA/lXqPgDTXZr3eP3ynke2a68TPD4KjUUk3JL3W+nLvbzs7r5mmWSaw8pTd5WjL5MqfFS//ALT0E20J3SKwziq3ggxaY1lHOfnHzAf5+tS3FoJtSvI5eN8hYZ9K8/8AFWvTaZ4otfLJCpJtHuOKeEy1Ymm0/d5Ytw7buV/NpNP10PzXiDD/ANqYqGWwdoyfN+B6Z4ujSGRZIlwXYKCO/NdosS6Z4Yh1Fhu3AH6muMtN+v2Vgx4ZSHx65Fdtr+oQr4aWxGP3UeQPXivi6lCpOjhqFKernZya2Su727JNrzsu5+m5JhZYXLY0nryvX0OLkvTd6mJI8AdGx+JrlYrCG58QGdsBUkAI9vWrWjaitlYXlzK2CDuwew5rnLLWhJo91eqfmlOAfTFfRTgpOpUowtDWKXlpb73bTz8j82zjFVcFiqkabstIr5numk39n9guV4fAA49OleY+Mw9lDxkJuIXP1rM8C+MJrjV7e1ILI/3veuy+IlmmoGCONQNsmSBXHl8Z4HGU1U97nspWWyk22r+Sa+aPp8jzCWXyVCcr8+v3HG6prrrplvFg7cbR78UfD20jk1OaWVcMjK/1o8c6BLpOlwSjkjlQKpeB5LhoZLwghcBceuOa9qM6NejOhSbTcrpefK7fc0ml8j7nATp18DPExduduL9bndfF7T0k02B1GEZQQB3rxXWdKjnuEVgPUj8DX0NrMCa14Ns55RwseOfrXifivTJEvYxGCoMhOfUdq8nJMRiOa9Z6avs2rNr9beR42YJVMJHCveN/wZpeEbCKDw5L0PDOq+lZnhR2s9QcyAnk9fXNbfhOCW5M1rsIDjA9BmoX0wWms/ZckSFS/wCJr3K84uvUq02nZ6evLFPfe61X3H5hh6TweJqUrayal8jQ1W982W2ukHGVRxXpnjHT7eHRNGvnHUrz78GvPhpDtpDFlORKB+Vdj8U7qWw8D6RMx/chVIHvgV5WLkq1bC1oL7XLLTTmvrL0as35n6jiXQxVOhSpv4rx+RzfxF02PUdIbyRvBTt7c15l8PNKlgvL6XkYUge1dvp3imK40mRZGB2Dn8qT4bW6arJeoqDaxbkemK+grQrYZ1oVJL2KafL3volf1vY/C6+GqYTMKuHqfAv8zgtFvJL3xDdxqu5wCQfQ16La6jNf2AjkBXA/kKoeAfDsC+LtU3L8ysV59DXb2Wl2ttqTW0u3Hl5GPrXDnl4yVaLXNCSevwqyVl6/EfbYGEFmsKMY+7GzX5mteBrTw9LZ4xumJwfxqv4QRtBvlaQ4KqSCfTOa19VVLu70oR8qzb3/ACGa4r4k6tPpkyiHIJkEYx6V8zgaaxXPg8VzNN3bW22y/wDJV6n7blXJm2Xeym7OV3+h6da63DqmvzwIQ+8E5/AVwkflz+ONVtYk4CDgfrUfw/juP7Ra6ZyGEQYZo8EXDN8Rr5pFyGUg+/f+tbYis8NWnPCJxpwjK19bpJpL1b1fyNJYeNOlWnS19nBafM8m1jT5pPFdxboxVVOcfWvUNO0+NtHFsSPvZGe+f/r1i3GmRz/EG/cjCxklvoCMVR0vxNI3jA2jDEKsCB+Ir24XqUI4iXuyhFSk11ba+5apeqPheI82qVJxp0XZRSkZWjWraT4wQliIxG6E+2Dj9a7jwxr7abc33G1ZFx9TjFQeMdGihhF/CPlQtkj2qtq9nJZ+GLfUkXaJWBJ9OlcNSpRx6pyfuJWi0usl1Xlol56kTrxzTDU3Pefu/Nal3WFa38E3uF3b0LAfjWF4Rut3hOSOXnCZH4sKn8Ta4V0qCKP7sqBcH6CsnwtdYsprdh8rYK/of8a7uerTo15Sk3aXuK2iskm/Rv7tO58lxM68sHFSWjaZd8K2At/F/mum1GYA/lXZ6D4gg07xXMQQI5ZGBHbGMVw82qPBqk8aA7gVOf0rFsNUknvZGLcoMbvfNa5hRq4uvKpB86vdeVn/AJJrtqfo/DOXKvQlWm96aTOy8c6oLPxJAtu2VJy+Pc1xPjWBLrxHp6oAXGJfyqxdyXE6y3cuWMbYJ/X+lc5pepvrPih2J3tHG2MfSvSwseTC2k3GUHrfaOkUl+H3n51map4TMaVeP/LtNHungWeC6tImVhviIDCn+J5ZbWOR3ySrFfwIriPhvraQ2l67vtxKwz78V2OqapHrU6xIQxmAAHpxXytf3MZUilaL5dVqm3G7flZ2t6n22GrVMPgfa292W/5nknje+msdHmRMh51I49KxtHv1tfCqwSthycAH3Ir2Pxz8PopNGt2f/W7efb/OK+d/G96dIuobdeioCR75xX1mAxP1qlClSitW3/26ur872b+7ofleb16WbYtUKPR8z9bHufw98MRCBNSPGF6+nSprLxGdU8Q+VIw8tncHPbH/AOqsfw14uEnhnyY8qVQ5x9K5TwNfSzeOLiGcFUzlf6/zrOOGpwoV1UmvaJrbZy0fyTtJep2ZdgqnNV9o/eglb0se1+OIo7/QrXYAcKcn+lYngzR4/wCxZ4m+Vwc/pXa6xoMi6fp/y/unbcffoKwvDds0+p6haR9ECv8AhXyWGxMKeEjFQvZqSt5K346W87n3if1bK40qL0clIz77WntvDP2Ut9zC4+rVnXVpb6pJpjHDbm2nH5CqmvWc1nJPDJzlidp9M5/wrF07UH05rXexPlvtB7H/ADmvRp0b4SSpRfNa2r16tfft+HU9rO8LH2CnTfvXv8pI9Ji0KPw/ON4APH55rkdZaFvGtiUHzPw/5n/CtHxp4kmu7nTudocbmI9OBWbdWjW13FfScsGOD7f5NceFoSpyVeT92UUknq7rVu3fS1/VH5n9UqRqe2k7ycWl+R6TrOmQx+HlMCjduLsfTg/4VxnxI1X+2vB1hZAcJgZ/Wuq0/UBqGg3kiEuqRkEe+DXAyLJqHh6V8Z8g8D6cUsPP2reKrS5fZyu4d01D/gv10Pp8gwNWGGlUr/8ALqX4tM4200jyNJ1XYd0ipn86734BwImkXDMN0kiFcntXH6FcqV1iFz8wiC/XkYrq/ha8mmWtpCRtE7HJ/AivWzeUqlOdGPuL3bK38qbevduSV+5+V4rESxksVUnumkn36mVFfP4f8T6g5OGk3H9Tiuh8P29xeat9pclxs2j9K534gQi28SuMDcwJ+nWuy8JXyJoMdxwGV+aTdJ4WNWsnd3S66tWbfTsz9JppUoRxyWrjH8i5o2oHUGgkU4CRZx/tY/8ArVlX2lSaz9rklG/ZKWBPbp/hVrw2UsXaBuqgjHvnj9Sa6OwgVfCWoXPAdgWz9M4r52q4YXEN05vnulps9U79rXa/E9+niJ4OpUw1Dpa3zYthpX2KFpYh9yMJxVDwxpX2DU21RlyMlPzrrPC4jn8K7pHHmSqW57cH/CsRtXgh8N36IQG371z7Z/rXLRxVbDqrKcVeUtFvre/5x19UdmSYqq62Jw1X0focidMkuPFMs6LxdscY/CuNk0KWz8a3DMNq5IB98V3uham3/CS6WrfKhAJz6Vc+Klta6ZqouosAS/N+tXgK9SpWdGDbvFNp/a5Xql5XWvyPiOJqVahXcKa+JWX3/wCRy2rauH8NvbOQHJzg/SrurzjUPhhFACNyfnnrXnviC7ku5opIjmPcOR+B/qa7eaA2qi2biIrkr+A/wr6mUaeGoxoVFeXuvTz/AMnufVLDQwuBwttHzKXztZowde0C6Xw7pEjZ3rgn8653RLmS28Vpp5PDyL+ANe06vDbL4ds43+8qK4P1rxbVStp8TklHEWV59ehoy6pUlTqNT2jKyvrZJuz9eX9T5bNqssTRjh5R1u2vxR6xceDkfUZZig5hy355FeU6HpjvqM4XJQSvn3IFe4pr0ctndzjr9nZgPotcF8N9Ojn0u4vJeG8x8E9yeDXl4WpUklN7tcvpe+/qlf19T3sjzOtl9Cr7bb3V+H/AOQl1aO28K615hyyM5z9eMVy/wPiXUfEF68rc+URz24rc1zSpU8LeJY3XDeZuz/n6VzvwNt5babVbuUEAqAD7V9ZThFYHESn7zvfrrfSz87pL1fkfCcS1oupONN7yj+Njb0S5kgs9XUA7FuDtx9QK6zwzdTWusWUsu4Y4wf8APtWXomlCTSftAOY5bltx+rcV23iLSYtPtY5h8jPGGQ+/+TXFVxdClWeGjC7lJ/fbo/K6ivM/WsYvYZJGk953S+5JnUeONXFzA1uD8zR5GPrXyb8TbORvEFkqZdXkCZ9ckV9Gox1K9kjdsyJDnHt1ryzWdDi1Bkux86204P60uH6tLBSkmre6nd7rd289Vr8u5/Par/2fi9V71rv57HVfDrQUgsVS4GN64OfUg1esfCqaZr4v8ZR3AH9ayvFmujR9Hs7q2OFDAHHtXSaFrqa/4dtm3Ay79xx+X+FZ/WZVKkMwdO8dU13fLa7+Wvrqe7Tr4mGZRqv4aiSfyueyeL9Qjh8MWDggER5/MZryj4ZeJFn8VX6FuHJBPsDWz4p1OW60SKLJMaZGR2xivKvAly0HiueVSRG820/U4/xrwsrwk44KtFyvNXt99/utf712P1TDKi8qhHrb7tWek/FlU0rxEW7SIHH06f4V53rtv9n0WGVT1l4b616d8Vrca/4pit4l3FbQsv6Vwnim3WPwpY27DErTKP1r0suxL9nShJK7jZvXd8z+/a3oj1sQ4Sy7DVL+8+VP0szcvdKa90q0vfvBIwD9c1oeNrbdo9kIVIcRbW/I0zTb+O00f7JOcnbgj9a7GSwTULLSw6giRcn6c/8A1q8mriKbnTc3ZprTd63d/Lp+J+c0cUqddVKnwxbscX8KNcWTSdWhnOFbKfN9MZqDw6waO4sM/ekZl9xWfqtt/wAIxFqXljb5rnyx7ZyKv+H9OmNrb6jjgBgx/CvZxFOE5fWLcybvZdXomvwTXqfpuOlRp5Pi61N29pb70tPzPKfFl6/hXVZk3bfOZgT9Ole2+E7SObRdHukA3BgxHrwa8I8TWM3i3xJOSMpHnkdK9g8Ma0tj4b0NXOGChWHrjIr0M0f+wUacE72bd901BX+529dT+famD9phKXsvjbfN6WMb4vWUkXi35ScuM8f5+tb3hy0ZPASODiQctn0zmtLx9ZwahqdnPkF2iBY/5+tWNNtUuNLudMiOGERAA/2W/wAK8L6xKWBjCUdld2eqVvzutfV9j9Cr4lzwtPCwWqUb/LQ58Xrw+JbkMf3e8HI9Oa29R8Qm30m2sFO3z3KqPYn/AOvXLWS/b7DV7/P3HXB9O5/StXWtKaRvDt908xQ5HbnP+FVChGnONCLumrJve++/k7Nd7+R9DRlCWYU6z2enztdHYWty8VrFao21VQ8j0x/9evPJfFAuonhzgncMe5//AFV10F0TbTqow4QqD7ZFebaLpbssl7KvyibAz6nmowFB1qlWrpzc2qe2t1Zf4W2/O6PWrzo4R1K70k7fqbN/qxi8Z6RaoNh8vHHfPT9ad8b9TuTdwQjPmMoXHpkUsmmef420a9K/JFuQZ74PFdt4/wDD0OveK9OdUBSTHTpgMB/Wu/29LB4ujVlb3INp23tzX+56fiZZjUw8oYapPflbfrqcZ4U8GG68GrM43Or8k+wFaPiNftUF3crwqRKgI/vA/wD1q6/QgkFnrWmoQqwKzj2IB/wriNMvUufB15cSHO6cIR+f/wBeuCjV9vKpWnonKNk9rStouul39/kY5ipzw1OS3jKL/wDAkmRxaxPeyWVpIMsVAx7dP61zfjXRhDcW9+ow29Fz9CAa6lrRIPFFvIpwqoGA/I0viIRanaWEWAWedsj8Aa7VTjCpH2WvutrzvzK/4/dY+SzOq6mIpYikrJWv+JN4QkOoC5ibkfZiu30yMVjQakvhrQGsT8pNwVGe+WzW38Pm2+KHBX91tO78B/8AXrH+J+lm91WJbRf3aMpOPUNz+ledhcZSqYn2MknFpt3WrlbS33qy7ne6Pta8qKXu2i2+ml/8ytr9h9s0DUo8fNIpZ8fWuY8LaWdO8M3q2/3pUKq3uMV6HpFq15Y6m7fMoUjpVHw9o7S6DDGqYQyE7vbNeh7Wnh+elUm7vlv3vGyt21vdvvqfnWaUJzxNKXRSjf8AMZ4X0gQ/Dm0hcEzeYsjHuTmtL4hxzXtlFHGD+5gVsD8K6jwlpKX1olnj5VyFP+fwrTGjRXc2sxyAF4gY1HoNv/6q8WhiU6nPovifmlJ2181b5vU/Uqmbx+qR5tXBt/ezyTStZ+z6tdTSnDNZtGPrg1labYO/h/UboHcoYvj0A/8A1Vg+Jr5tOvJymdu8R8eneur8B3MdxoVzZlgzSoQfyz/Q19XisPycs4rmalH87697vR+R+GcSQqLMZ4nDr3bwv6LcxG05tX+Euo3k/WCXcp9OcVn/AAOv31O7htVclFDZHtXWa1BFpnwP1OCN/mlkIA965b9nTTWsdZbzxteRCAD2ziuqVKP9m4upOFnz+5r13ev4eafkfSRxd6te+6vy+lj1W11GK8gu7csG8uTYM+7Af1rnbbRF0qO6vAPkeYSA+nX/AApuhWssF/qztyi3PH+fwrofE0kFv4aSFT874J/Fq8ebqYaEKNGKSlu+zimmvnr91zuhmUqWJ9gtdV+SNDw1qx1b4iZlG8JZlT9MVh+M7Vf7Psi3AS63c9vT+dL4Bd7Txq87cq8GAf8AgIA/nVH4q37afZxbhgSXAOPx/wAK5KdWlPFQo05u9ob9GtHr5pfmfp+AhPMcNShBfy/qZ/i/UTp+rL5efLkRcfSu+tvFWzStCfOOifgWx/IVyPizw/5qaNKRlngUE+vFbF5obx6DpKkYMchJ/DOK6HiKeIpU6fKudJxsl11X4Sv+J4GIy2jCNLm7v8Eyb4jeVqljiIAOrKFP0zn+VbckAtPhi8kfEjDIA+nP864PV9UeSLoSFyufUnPNdbHqDxaTZ6VKckruwfQ7a8qVG+Gp0lVfNCSbe2jj/wAP/wCAo3x6lVyynRp7RbbXklqcH4O8Lmz0O+1G76je5J756fyrB1DW5LKz0qIdVbke2SP613vjrXINO8OXVlGAmT5YA+n/ANeuH8d6I2n2mm3QH34VYAdzXtYarHMJe0rPlUZNeqa1l6Wsl6vqz4LhGUqmKnWxXwybS+UT1O40+XWPDsN8mT5cIY+3Ssv4d6x52tvcO2YzG3X1ziuq+H0/23wnJYyfLJLbBl/HFcNHGPDNtb7V2l3YZ9hXh0qXLVrU6cd1bX52aXre/qj7DLOWUqvPve3y3G+EoZF0bVYZD8t052A/QYrrvFNzHZ6RpdsTiW2VRz7A/wCNc7qLLpFjo8qEBZnQ/qP6VN42dtV8XLBD/qjACPqcn+ldToPGVYV6enNeVm/tJ8svSzt96NE6lXEYeptHWX/gKsX/AA8zajqKqG/c7mVz9eKp+OdLfw54evZIeI1lX+X/ANarfhTbpvhC71FjzFIAT9cVo+O9Qg1rwddDIxw59zyKialiMXGnTdo81m77tSdte3V+aPN4lx9WGZUoU/4bnGL+TX+ZXuNOMvg/S9bi6RoZCR6muv0u2N1ZWl42T5UO4E/mP5ViaFcpL8ECnBEDKpPoD0/pXWvPBYeGrCEMDLJGMY7jFcOJrVq1SajFc6nKNvK7ul67ebTPpswi1Qhh1q+e3yX/AA5xXh11a78RXLtkSArg+pJz/OuFtXFn4DktyP3r3Wc/iRXV6ncroceAQrXTsWH1IIrJ13SxFI9n0jC+YpHrnNduDi7vETSjGTi18mvuv+DVj6PE1FOTp292coNekVY53xb4pTTPEMEo4jNor/mP/rVBYawdXubTymwVmZh7+n8hWZ8Q9GkuJQI1OVtRH/QU7w/pMulaxpobIU7WJ/Svo6dPBYyjGpT1dtbaatN2Xo1b8D53NIUKeG5oPVL8kz0jwVE4XULsDLRxvk++AKk8OqddsLyeUfPEGZs/n/SpPhxerc6drajkAbT7kgVi/wBsHQLHVbVWwWXaSPcY/rXzNOH1uVWN2pqUbab2s9/O35j4eaxlGtSn8Tdvk/8AhybRdU+wfD/V7zGSszJ+daHhSSWT4cRXbDayjn9f8K5Dw3LJqPwz1iEDJ83cR/n6V6ClqdI+E7p3MQUfU/8A6zXTi40OWrrJNyjH00X+SX3nzGbYaKrunpze0St8jsPhhHbyxWsj4yUzz/u81xt34pMXxFubBGwtxGMj1JAx/WotL8Tt4f8AC1q44m2Z/PP9BXFrM8/iWDWv4YRgn14rkwWVfXsRV9o7Kakk/JWcfmtb/d1MY4dxliZT+HldvW5xfxOtVsbeaAf68SM7H2yc/wAqx/hT4iNxJcLzkrIF/An/ABrU8Vs3iPW5Yw2VkMik+23/ABFUfhP4YmtWvj5ZypbH05H9K+qp05Ry+CxStNpK/pbX11evV+h52VUKeMy2uqvxN/maPiXxGs/hRbRTlRIEYe57/pVrQ9TGi+KdEWHAW6VenpgVzlpos0nhbUpnUt5dzjP+frWnp1q9x4o0ecZC2sG8D0xxXZXnTxuEqU4PlUXK9vRq/wD4C7epx1sNQhnEYp6csl87I9IlT7ONQtw37198q/5/GuT17xH9o0myQnDE/P8AniuxuLP7T45gCN+6e2cn06DFedLp51OPVohx9mfcpPpj/E1w4KlSjFwqrVW0vdbJP0vdq57P1ejTx0r9VGX36fmd74S1eO3kieTG/wAkLuP+6P8ACqfxFR/EltaLEuSs4bjuOlZ66ZcQx2brkB4lyfYn/Cuu06zSLULRZBkKjMc+3/6jXlWhg6tOo3orvzdpSS+5fmz9D4axVKhhHiI9Ob8L2/M3dcthDp/h1ZMfuFVGP+frWB4s8VLLYrDGwV9+4gdh/k0uo66dU0fW5S3/AB58IfQg15JHrM2pa1L5rYTOAPWngsvdeKUG/dX57tv0b+T7nFXw3tpKcn8Cu/mub9TrrDVI5L5bRhnzgHXP1/8A116DfWRHiWykxlFSPPvxivOL7Sm0jVbS8A3RBE247V7FrARdItdQBCsI1B/HOf5ilipzapxdrSTuu0rtaN/NryZ5NWS506T92rGUV6tHjHjK2n1bxZd24B8lrhcD6ECvS9a8ORa09tAyg/ZrQKFHrmq2maVDdrd6q21trjH14/rWz4Q1ZLzUJpiN29mAP0//AFVjisfKjCM6auqSjpb7Ts+m+uy2PzrCzqOu40FpTaX5IoeDpn0vWdPtZRgtDsHv2rnPi2j6ZFpyrwv2gLn/AIFz/OtK9vJV8V2Mg4jgmILe2Dx+tRfHKIy6Xo8x4Tzix+oK/wCBrz8I4069JpuTleLvvdP8tbX62P1fH4OWVwoVIr+I7P1sz//Z');
 patina.wrapS=patina.wrapT=THREE.RepeatWrapping;patina.anisotropy=Math.min(4,maxAniso);
 const surfaceShift={value:new THREE.Vector2()},wetSurface={value:0};
 function weather(m,kind){
  if(!m.isMeshStandardMaterial&&!m.isMeshLambertMaterial)return m;
  const prior=m.onBeforeCompile,tag=m.customProgramCacheKey(),wood=kind==='wood',landscape=kind==='ground';
  m.customProgramCacheKey=()=>tag+'-relief-'+kind;
  m.onBeforeCompile=function(shader,renderer){
   prior.call(this,shader,renderer);
   Object.assign(shader.uniforms,{uPatina:{value:patina},uDamp:wetSurface,uField:surfaceShift});
   shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
varying vec3 vSurface;`).replace('#include <begin_vertex>',`#include <begin_vertex>
vec4 surfacePoint=vec4(position,1.);
#ifdef USE_INSTANCING
 surfacePoint=instanceMatrix*surfacePoint;
#endif
vSurface=${wood?'surfacePoint.xyz':'(modelMatrix*surfacePoint).xyz'};`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vSurface;
uniform sampler2D uPatina;
uniform vec2 uField;
uniform float uDamp;`).replace('#include <color_fragment>',`#include <color_fragment>
vec2 planeUV=vSurface.xz+vSurface.y*vec2(.57,.83);
vec2 grainUV=${wood?'vec2(planeUV.x*6.2, vSurface.y*1.3+vSurface.z*3.1)':landscape?'planeUV*.45':'planeUV*1.8'};
vec3 stain=texture2D(uPatina,planeUV*${wood?'1.15':landscape?'.038':'.17'}+uField).rgb;
vec3 fleck=texture2D(uPatina,grainUV+stain.rg*.09).rgb;
float grain=(stain.r-.5)*.36+(fleck.g-.5)*.24+(fleck.b-.5)*.18;
diffuseColor.rgb*=1.+grain;
diffuseColor.rgb*=mix(vec3(.89,.92,.94),vec3(1.10,1.045,.97),stain.g);
diffuseColor.rgb*=1.-uDamp*(.08+.18*stain.b);
${wood?'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.79,1.19,.8),smoothstep(.62,.84,stain.r+fleck.b*.16)*.65);':''}
`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=clamp(roughnessFactor+grain*.32-uDamp*(.12+.26*stain.r),.23,1.);`);
   if(landscape)shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    #ifdef USE_MAP
     vec3 mineral=texture2D(uPatina,vSurface.xz*.097+vSurface.y*.054).rgb;
     vec2 soilUV=vMapUv+.14*(mineral.rg-.5);
     vec3 topsoil=texture2D(map,soilUV).rgb;
     vec3 grit=texture2D(map,soilUV.yx*.44+vSurface.y*.18).rgb;
     diffuseColor.rgb*=mix(topsoil,grit,.24+.53*mineral.r)*(.69+.65*mineral.g);
    #endif`);
  };
  return m;
 }
 const GT={};for(const k of ['sand','snow','earth','rock'])tiled(`vendor/ground/ground-${k}.jpg`,true,map=>tiled(`vendor/ground/ground-${k}-normal.jpg`,false,nor=>{GT[k]={map,nor};if(env.ground===k)dressGround();}));
 tiled('vendor/ground/ground-water-normal.jpg',false,x=>{W.tRip.value=x;});
 const SKYTEX={};
 function skyFor(name,then){if(SKYTEX[name]){then(SKYTEX[name]);return;}texLoader.load(`vendor/sky/sky-${name}.jpg`,x=>{x.colorSpace=THREE.SRGBColorSpace;x.wrapS=THREE.RepeatWrapping;x.minFilter=x.magFilter=THREE.LinearFilter;x.generateMipmaps=false;
   // The colour of the air just over the horizon and high up, read from the picture, for the haze and the water.
   const c=document.createElement('canvas');c.width=64;c.height=32;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(x.image,0,0,64,32);const row=y=>{const d=g.getImageData(0,y,64,1).data;let r=0,gr=0,b=0;for(let i=0;i<64;i++){r+=d[i*4];gr+=d[i*4+1];b+=d[i*4+2];}return new THREE.Color().setRGB(r/16320,gr/16320,b/16320,THREE.SRGBColorSpace);};
   const lit=x.clone();lit.mapping=THREE.EquirectangularReflectionMapping;lit.needsUpdate=true;SKYTEX[name]={tex:x,horizon:row(14),low:row(11),top:row(4),env:lit};then(SKYTEX[name]);});}
 // The ground takes the texture of where it is: sand, snow, rock or earth. Each tile is about three metres of ground at the tree's scale.
 function dressGround(){const g=GT[env.ground];for(const m of [ground.material,islet.material,farMat]){m.map=g?g.map:null;m.normalMap=g?g.nor:null;m.normalScale.setScalar(env.ground==='rock'?.33:env.ground==='sand'?.2:.78);m.needsUpdate=true;}if(g){g.map.repeat.set(1,1);g.nor.repeat.set(1,1);}}
 {const uv=ground.geometry.attributes.uv,pos=ground.geometry.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,pos.getX(i)/3.2,pos.getZ(i)/3.2);}
 // Smooth noise for shaping land: fbm rolls, ridged makes crests.
 const hash2=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s);},vnoise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return (hash2(i,j)*(1-u)+hash2(i+1,j)*u)*(1-v)+(hash2(i,j+1)*(1-u)+hash2(i+1,j+1)*u)*v;},
  fbm=(x,y,o=5)=>{let a=.5,s=0;for(let k=0;k<o;k++){s+=a*vnoise(x,y);x=x*2.03+17.1;y=y*2.03+9.7;a*=.5;}return s;},ridged=(x,y,o=5)=>{let a=.5,s=0;for(let k=0;k<o;k++){s+=a*(1-Math.abs(2*vnoise(x,y)-1));x=x*2.07+3.1;y=y*2.07+7.3;a*=.5;}return s;},ss=THREE.MathUtils.smoothstep;
 // A common elevation field for the foreground, distant mesh, roots, grass
 // and objects. The river channel continues through the distant valley.
 const channel=z=>5.3+1.45*Math.sin(z*.22)+Math.sin(z*.075)*(1+Math.min(8,.09*Math.abs(z)));
 const bank=z=>2.35+.29*Math.sin(.37*z)+Math.min(3,Math.abs(z)*.035);
 const cliffRim=(x,z)=>.87*x+.52*z-1.67-.54*Math.sin(z*.82)-.3*Math.sin(z*1.55);
 // All profiles are level at the socket. Sampling the same function for
 // terrain, foliage, and props prevents objects hovering on a slope.
 function landform(id,x,z,r,m){
  const {abs,sin,cos,hypot,exp,max,min,floor}=Math;
  const ridge=x+1.65*sin(z*.24),bank=abs(ridge-6),f=m-.5;
  const bell=(d,w)=>exp(-((d/w)**2)),steps=v=>floor(v)+ss(v-floor(v),.75,1);
  switch(id){
   case 'canyon':return (10+8*m)*ss(abs(ridge),5+3*m,8.2+3*m)+f*1.3;
   case 'mesa':return -12*ss(hypot(.81*x,z+4)+2*f,7,8.6)+f;
   case 'arch':return -6*ss(abs(x+.3*z),2.8,6)*bell(z-1,7)+4*ss(-z,7,19);
   case 'hoodoos':return -5*ss(-z,1,14)+2.8*sin(x*.36+z*.22)*m+f;
   case 'badlands':return 3.4*sin(.6*x+.24*z+2*m)+2.1*cos(.31*z-.54*x)+.25*f;
   case 'dunes':return -2.6+2.6*cos(x*.46+sin(.32*z))+1.22*sin(z*.44+x*.3);
   case 'crater':{const d=hypot(x-4,z+9);return 2.8*bell(d-10,1.8)-7*(1-ss(d,2,9))+f;}
   case 'quarry':return 1.47*(steps(hypot(x*.91,z+6)/2.8)-2);
   case 'karst':return (10+14*m)*(max(0,sin(x*.46+.53)*cos(z*.32)+.11)**3)*ss(r,5,12)+f;
   case 'valley':return -8*ss(z+.24*x,1.9,12)+11*ss(abs(x-.16*z),6,20)+1.6*f;
   case 'scree':return min(12,max(-8,-.54*x-.3*z))+2*f;
   case 'cornice':return 1.4*bell(x-.27*z-3,1.35)-11*ss(x-.27*z,3,4.4)+.55*cos(.7*z);
   case 'crevasse':return -10.5*(1-ss(abs(x+sin(.56*z)-5),1.23,2.31))+.66*f;
   case 'paddies':return .82*steps((-z+.03*x*x+1.2*sin(x*.32))/2.55);
   case 'tea':return 2.6*sin(x*.23+z*.16)+1.7*cos(.28*z)+.38*cos(2.6*z+1.1*sin(.33*x));
   case 'vineyard':return -.27*z+1.1*sin(.42*x)+.25*cos(x*3.3);
   case 'fjord':return -2.8+15*ss(bank,5.6,13)+5*m*ss(bank,8,14);
   case 'stacks':return -5.2*ss(x+.28*z+1.6*f,2,4.5)+.68*f;
   case 'atoll':return 1.45*bell(hypot(x-9,z)-9,2.8)-.95+.25*f;
   case 'islands':return 3.5*sin(.39*x+1.8)*cos(.43*z+.3)-1.42+f;
   case 'gorge':return -2.6+2.95*ss(bank,2,5)+9.6*ss(bank,8,13)+.47*f;
   case 'reef':return -7.5*ss(r+1.6*sin(.5*z),3,10)+3*m+sin(.57*x)*1.2;
   case 'aqueduct':return -5*ss(abs(x+sin(z*.54)),1.6,5.7)+3.1*sin(-.23*z);
   case 'skyland':return -34*ss(r+2*f,5,7.3)+.43*f;
   case 'moon':{const d=hypot(x+4,z+6),v=hypot(x-7,z-1);return 1.5*bell(d-5,1)-3.8*bell(d,3.7)-2.4*bell(v,2)+1.46*f;}
   default:return 0;
  }
 }
 function reliefAt(x,z,r,pl,farHeight){
  const m=fbm(x*.145+4,z*.145-8,3),rise=ss(r,1.1,11);
  if(pl.sea){
   const coast=z+7.6+1.25*Math.sin(.48*x)+.52*Math.cos(1.16*x)+3*(m-.5)+.46*(fbm(x*1.6,z*1.6,3)-.5);
   return .05+rise*(-.87+1.27*ss(coast,-3.7,1.4)+.48*(m-.44))+farHeight*ss(r,20,51);
  }
  if(pl.acid){
   // Two crossing channels and asymmetric lobes. Carve a signed bank into
   // the terrain; the same water plane meets every bank at the same height.
   const east=4.65+1.73*Math.sin(.34*z+.25)+.54*Math.cos(.83*z);
   const creek=-4.65+1.53*Math.sin(.41*x-.2)+.62*Math.sin(.77*x);
   const dist=Math.min(
    Math.abs(x-east)-1.22-.48*Math.cos(.51*z),
    Math.abs(z-creek)-1.07-.42*Math.cos(.42*x),
    Math.hypot((x-6.9)*.86,z-1.8)-4.1,
    Math.hypot(x+5.9,(z+4.7)*.69)-3.75,
    Math.abs(x+5.4+1.41*Math.sin(.42*z))-.86+2*ss(-z,6,10)
   )+1.53*(m-.49)+.23*Math.sin(1.24*x+.84*z);
   const bank=(.28+1.2*m+.16*Math.sin(.62*z))*ss(dist,-.53,1.08)-.61;
   return .06*(1-rise)+Math.max(bank,.14-.86*ss(r,1.5,3.1))*ss(r,1.25,3.5)+farHeight*ss(r,22,54);
  }
  if(pl.basin){
   const shore=3.8+.55*Math.sin(3*Math.atan2(z,x))+2*(m-.38)+1.1*(fbm(x*.74,z*.74,4)-.46);
   return .09*(1-ss(r,1,3))-.72*ss(r,shore-.65,shore+.8)+ss(r,12,21)*(.9+m)+farHeight*ss(r,26,58);
  }
  if(pl.id==='volcano'){
   const lava=nature.vent.surface(x,z,m),outer=ss(r,35,66);
   return lava*(1-outer)+outer*(farHeight+.05);
  }
  if(pl.id){
   let near=pl.level?0:landform(pl.id,x,z,r,m)*ss(r,1.35,4.25);
   if(pl.water)near+=.09*(1-ss(r,1.6,3.8))+.38*(fbm(x*.91,z*.91,4)-.46)*ss(r,1.4,2.5);
   let far=farHeight+.05;
   if(pl.id==='skyland')far=-34;
   if(pl.id==='reef')far=-6.8+1.7*Math.cos(.27*x+.14*z)+3.6*(m-.5);
   if(['atoll','islands','stacks'].includes(pl.id))far=-1.2;
   if(near>0)near*=1-.93*ss(z,2.5,12);
   const blend=ss(r,23,53);
   return near*(1-blend)+far*blend;
  }
  let h=rise*((m-.38)*1.05+.32*Math.sin(.39*z+.14*x));
  if(pl.wind)h-=ss(r,1,26)*(4+2*Math.sin(.14*x-.25*z));
  if(pl.precipice)h-=ss(cliffRim(x,z),-.48,1.32)*(9+4*m)+.25*rise*z;
  if(pl.stream){
   const scallop=1.24*(fbm(.57*x,.57*z,4)-.48)+.24*(fbm(2.45*x,2.45*z,3)-.48);
   const margin=Math.abs(x-channel(z))-bank(z)+scallop-.85*(pl.falls?Math.exp(-((z+8)**2)/5):0);
   h=.04+rise*(.13+m*.8);
   h+=( -.62-h)*(1-ss(margin,-.58,.68));
   if(pl.falls){
    const ledge=10.45+.58*Math.sin(1.7*x)+.34*Math.cos(3.4*x)+1.6*(m-.5);
    const slot=1-ss(Math.abs(x-channel(-10)),1.82,2.74);
    h+=ss(-z,ledge,ledge+1.46)*(6.16+2.25*m);
    // Cut a channel through the crest so the river feeds the lip.
    h+=(6.68+.25*(m-.5)-h)*slot*ss(-z,9.35,11.5);
   }
  }
  const blend=ss(r,26,58);
  h=h*(1-blend)+(farHeight+.05)*blend;
  if(pl.stream&&!pl.falls||pl.falls&&z>0){
   const d=Math.abs(x-channel(z))-bank(z);
   h+=(-.54-h)*(1-ss(d,-.5,1.2+.08*r))*ss(r,19,28)*(1-ss(r,112,144));
  }
  return h;
 }
 // The islet in the lake: a low mound with an uneven shore that slopes under the water, grass on top, a band of wet sand at the waterline.
 let tidal=false;
 const inlet=(r,z)=>tidal?-.34*(1-ss(r,1.15,2.82))-.23*ss(z,.5,1.7)*(1-ss(Math.sqrt(Math.max(0,r*r-z*z)),1.08,2.52)):0;
 const isleR=(a,R)=>R*(1+.14*Math.sin(a*2+1.3)+.09*Math.sin(a*3+4.1)+.05*Math.sin(a*5+.7)+.03*Math.sin(a*9+2.2)),isleH=q=>-.62*ss(q,.5,1.2)**1.3,SHORE=.72;
 const isleSurface=(x,z,q,r)=>{
  const rough=ss(q,.27,.64)*(1-ss(q,.97,1.37));
  const delta=rough*(.36*(fbm(.78*x,.78*z,4)-.47)+.115*(fbm(3.4*x,3.4*z,3)-.44));
  return isleH(q+delta)+inlet(r,z)+rough*(.04*(fbm(1.53*x,1.53*z,3)-.46));
 };
 const islet=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0}));terrainShadow(islet);islet.visible=false;islet.frustumCulled=false;
 function buildIsle(R,grassCol,snowy){const NA=compact?208:328,NR=compact?55:88,pos=[],cols=[],uvs=[],idx=[],sand=new THREE.Color(snowy===1?'#e9eef0':'#cfc09a'),deep=new THREE.Color('#56675c'),c=new THREE.Color();
  for(let i=0;i<=NR;i++){const q=i/NR*1.4;for(let j=0;j<=NA;j++){const a=j/NA*Math.PI*2,r=q*isleR(a,R),x=Math.cos(a)*r,z=Math.sin(a)*r,h=isleSurface(x,z,q,r);pos.push(x,GROUND_Y+h,z);uvs.push(x/3.2,z/3.2);
    c.copy(grassCol).lerp(sand,ss(-h,.015,.05)).lerp(deep,ss(-h,.1,.3));cols.push(c.r,c.g,c.b);}}
  for(let i=0;i<NR;i++)for(let j=0;j<NA;j++){const k=i*(NA+1)+j;idx.push(k,k+1,k+NA+1,k+1,k+NA+2,k+NA+1);}
  const g=islet.geometry;g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(idx);g.computeVertexNormals();
  env.nearHeight=radialSurface(g,NA,NR);
 }
 // What lies beyond: real land out to the horizon, lit by the same sun and fading into the air. Mountains with snow on the heights, rolling wooded hills, or dunes. By the sea it sinks under the water on the seaward side; by a lake it rises from the far shore.
 const far=new THREE.Group();scene.add(far);let terrainHeight=()=>0;const hazeU={uHaze:{value:new THREE.Color(C.horizon)},uHazeFar:{value:230}};
 const farMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,fog:false}),hazed=m=>{m.fog=false;m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,hazeU);sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vFar;').replace('#include <project_vertex>','#include <project_vertex>\nvFar=length(mvPosition.xyz);');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uHaze;uniform float uHazeFar;varying float vFar;').replace('#include <tonemapping_fragment>','gl_FragColor.rgb=mix(gl_FragColor.rgb,uHaze,(.19*smoothstep(16.,68.,vFar)+.61*smoothstep(35.,uHazeFar,vFar)));\n#include <tonemapping_fragment>');};m.customProgramCacheKey=()=>'life-tree-haze';return weather(m,m===farMat||m===ground.material||m===islet.material?'ground':'masonry');};
 // The near ground fades into the same air as the far land, so there is no bright seam of fog between them.
 weather(stone,"masonry");weather(rootMat,"wood");
 hazed(farMat);hazed(ground.material);hazed(islet.material);
 // Keep the soil used for plant placement and the drawn terrain in sync.
 function buildTerrain(groundCol,pl){
  const g=islet.geometry,N=pl.id==='volcano'?(compact?214:316):(pl.stream||pl.water||pl.sea)?(compact?174:268):(compact?126:204),verts=[],colors=[],uv=[],indices=[];
  // A denser grid close to the subject, with a skirt below the far mesh.
  const axis=i=>{const u=2*i/N-1;return u*(17+30*u*u);};
  const heatTint=new THREE.Color('#bd4520'),rock=new THREE.Color('#827c70'),shore=new THREE.Color(pl.acid?'#a5bc46':'#b6a17d'),c=new THREE.Color();
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
   const x=axis(i),z=axis(j),r=Math.hypot(x,z),h=terrainHeight(x,z,r)-.05;
   const skirt=ss(r,38,45);
   verts.push(x,GROUND_Y+h-.55*skirt,z);uv.push(x/3.2,z/3.2);
   c.copy(groundCol).multiplyScalar(.76+.53*fbm(.44*x,.44*z,3));
   if(pl.water)c.lerp(shore,1-ss(h,-.16,.32));
   if(pl.biome==='stone')c.multiplyScalar(1+.13*Math.sin(5.6*h)+.075*Math.sin(12*h+x*.25+z*.1));
   if(pl.id==='volcano'){
    const u=Math.abs(x-nature.vent.path(z))/nature.vent.width(z);
    const clinker=fbm(x*.95,z*.95,3);
    c.lerp(rock,.33*clinker).multiplyScalar(.68+.72*clinker);
    if(z>=-26&&z<=19)c.lerp(heatTint,.77*(1-ss(u,.72,1.96)));
   }
   if(pl.biome==='ice')c.lerp(new THREE.Color('#3983b9'),1-ss(h,-5,0));
   if(pl.id==='paddies'&&r>3)c.lerp(new THREE.Color('#89bdb8'),.58*(1-ss(Math.abs(h/.82-Math.round(h/.82)),.04,.31)));
   if(pl.stream||pl.sea)c.lerp(shore,.73*(1-ss(h,-.15,.19)));
   if(pl.water||pl.sea||pl.stream)c.multiplyScalar(.64+.36*ss(h+.052*(fbm(x*2,z*2,3)-.5),-.062,.07));
   if(pl.precipice)c.lerp(rock,ss(cliffRim(x,z),-.9,.15)*(1-ss(r,18,32)));
   if(pl.falls)c.lerp(rock,ss(-z,9.8,11)*(1-ss(-z,12.8,14)));
   colors.push(c.r,c.g,c.b);
   if(i<N&&j<N){const a=j*(N+1)+i;indices.push(a,a+N+1,a+1,a+1,a+N+1,a+N+2);}
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  env.nearHeight=gridSurface(g,N);
 }
 let groveMat;
 function woodlandMaterial(){
  if(!groveMat){
   groveMat=hazed(nature.leaves());
   groveMat.alphaTest=.205;
  }
  return groveMat;
 }
 // Beyond 40 units, merge small radial sprays into a single draw. Keep the
 // leaf cutouts and trunk, dropping the individual terminal branches.
 function standGeometry(random){
  const trunks=[];
  const xyz=[],colors=[],faces=[],uv=[],bark=new THREE.Color('#665143');
  function vertex(x,y,z,c,k,u=.5,v=.5){
   xyz.push(x,y,z);colors.push(c.r*k,c.g*k,c.b*k);uv.push(u,v);
  }
  function tree(x,y,z,h,w,pine,tint){
   trunks.push([x,y,z,h,w]);
   const lean=(random()-.5)*w*.42,start=xyz.length/3,phase=random()*6.28;
   for(let i=0;i<3;i++){
    const a=i*2.0944,c=Math.cos(a),s=Math.sin(a);
    vertex(x+c*.085*w,y,z+s*.085*w,bark,.67);
    vertex(x+lean+c*.018*w,y+h*.93,z+s*.018*w,bark,1);
    const k=start+2*i,j=start+2*((i+1)%3);
    faces.push(k,k+1,j,j,k+1,j+1);
   }
   for(let j=0;j<9;j++){
    const a=phase+j*2.4,c=Math.cos(a),s=Math.sin(a),k=xyz.length/3;
    const f=j/9,r=w*(pine?1.-.69*f:.65+random()*.42),t=pine?.25+.56*f:.37+.33*f;
    const X=x+lean*t,Y=y+h*t,Z=z,dy=h*(pine?.26:.32);
    vertex(X-s*r*.7,Y,Z+c*r*.7,tint,.59,.01,.005);
    vertex(X+s*r*.7,Y,Z-c*r*.7,tint,.69,.49,.005);
    vertex(X+c*r-s*r*.51,Y+dy,Z+s*r+c*r*.51,tint,1.16,.01,.495);
    vertex(X+c*r+s*r*.51,Y+dy,Z+s*r-c*r*.51,tint,1.22,.49,.495);
    faces.push(k,k+1,k+2,k+1,k+3,k+2);
   }
  }
  return {tree,finish(){
   if(!faces.length)return null;
   const g=new THREE.BufferGeometry();
   for(const [attr,values,n] of [['position',xyz,3],['color',colors,3],['uv',uv,2]])g.setAttribute(attr,new THREE.Float32BufferAttribute(values,n));
   g.userData.walkTrunks=trunks;
   g.setIndex(faces);g.computeVertexNormals();g.computeBoundingSphere();return g;
  }};
 }
 function horizonLine(kind,col,sc,season,landOnly,lake,groundCol){far.traverse(o=>{if(o.isMesh)o.geometry.dispose();});far.clear();const NA=compact?240:440,NR=compact?44:76,r0=env.pl?.urban?105:30,r1=230,pos=[],idx=[],hs=[];
  const terrainRandom=seeded(storyKey+'-bedrock'),dx=terrainRandom()*78,dz=terrainRandom()*78;
  const height=(x,z,r)=>{const coastZ=z,origX=x;x+=dx;z+=dz;if(env.pl?.urban)r=Math.max(30,r-75);let h;if(kind==='peaks'){const m=ridged(x*.016+3,z*.016,6);h=ss(r,40,100)*(3+58*m**1.9*(.45+.55*ss(r,70,170)))+ss(r,34,60)*2*fbm(x*.05,z*.05,3);}
    else if(kind==='dunes'){const w=fbm(x*.012,z*.012,3),crest=(.5+.5*Math.sin(x*.085+w*10+z*.03))**1.7;h=ss(r,30,58)*(.5+8*crest*(.35+.9*fbm(x*.015+3,z*.015,3)))+ss(r,90,200)*6*fbm(x*.008,z*.008,3);}
    else h=ss(r,36,90)*(1+16*fbm(x*.017+5,z*.017,5)**1.3+2.8*ridged(x*.055,z*.055,4))+ss(r,120,220)*10*fbm(x*.006,z*.006+2,3);
    // Leave sky above the ridge for the two moons, even with a tall crown.
    if(env.pl?.cosmic)h*=.19;
    if(landOnly){const m=ss(coastZ,-24,10);h=h*m-(1-m)*1.6;}if(lake)h=h*ss(r,46,80)-1.1*(1-ss(r,42,52));if(!env.rolling||r>=170)return h;
    const blend=ss(r,106,170);return (reliefAt(origX,coastZ,r,env.pl,h)+.05)*(1-blend)+h*blend;};terrainHeight=height;
  for(let i=0;i<=NR;i++){const r=r0*(r1/r0)**(i/NR);for(let j=0;j<=NA;j++){const a=j/NA*Math.PI*2,x=Math.cos(a)*r,z=Math.sin(a)*r,h=env.rolling?height(x,z,r)-.62*(1-ss(r,32,41)):i?height(x,z,r):-.3;pos.push(x,GROUND_Y-.05+h,z);hs.push(h);}}
  for(let i=0;i<NR;i++)for(let j=0;j<NA;j++){const k=i*(NA+1)+j;idx.push(k,k+1,k+NA+1,k+1,k+NA+2,k+NA+1);}
  env.mapRadius=r1;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();const nor=g.attributes.normal,cols=new Float32Array(pos.length),c=new THREE.Color();
  // Carry world-space UVs through the overlap, including the outer rings.
  // Mipmaps then soften the very same material instead of cutting it off.
  const uv=new Float32Array(hs.length*2);
  for(let i=0;i<hs.length;i++){uv[i*2]=pos[3*i]/3.2;uv[i*2+1]=pos[3*i+2]/3.2;}
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  const base=new THREE.Color(col),low=groundCol.clone(),nearColor=new THREE.Color(),wood=new THREE.Color(season==='autumn'?'#8a6a3a':season==='winter'?'#7f8a86':'#48644c'),snow=new THREE.Color('#f3f6f7'),rock2=new THREE.Color('#5f6468'),line=season==='winter'?5:season==='summer'?34:22;
  for(let k=0;k<hs.length;k++){const x=pos[k*3],z=pos[k*3+2],h=hs[k],up=Math.abs(nor.getY(k)),v=fbm(x*.06,z*.06,3);
   if(kind==='peaks'){c.copy(low).lerp(base,ss(h,2,9)).lerp(rock2,ss(1-up,.25,.6)*.7);c.multiplyScalar(.85+.3*v);c.lerp(snow,ss(h,line-3+8*(v-.5),line+5+8*(v-.5))*ss(up,.35,.7));}
   else if(kind==='dunes'){c.copy(base).multiplyScalar(.9+.2*v);if(sc.white)c.lerp(snow,.75*ss(up,.5,.9));}
   else{c.copy(low).lerp(base,ss(h,.5,4)).lerp(wood,ss(v,.42,.6)*ss(h,1,5)*.85);c.multiplyScalar((.78+.38*fbm(x*.2,z*.2,3))*(1-.23*ss(fbm(x*.067,z*.067,3),.38,.55)));if(sc.white)c.lerp(snow,.82*ss(up,.6,.95));}
   const fade=1-ss(Math.hypot(x,z),38,68);
   if(fade){
    const near=env.rolling?1.12*(.76+.53*fbm(.44*x,.44*z,3)):sc.stars?.5:sc.dim<.8?.95:1.18;
    c.lerp(nearColor.copy(low).multiplyScalar(near),fade);
   }
   cols[k*3]=c.r;cols[k*3+1]=c.g;cols[k*3+2]=c.b;}
  g.setAttribute('color',new THREE.BufferAttribute(cols,3));
  env.outerHeight=radialSurface(g,NA,NR);
  const terrain=new THREE.Mesh(g,farMat);terrain.name='Outer terrain';terrainShadow(terrain);terrain.frustumCulled=false;far.add(terrain);
  if(kind==='dunes'||env.pl?.urban||env.pl?.barren)return;
  // Group trees by elevation and moisture. Keep a separate mesh so terrain
  // normals are never reused for the forest. All stands share one draw call.
  const rand=seeded('horizon:'+env.place+':'+storyKey),tint=new THREE.Color();
  const ridge=standGeometry(rand);
  for(let n=0;n<(compact?520:1060);n++){
   const a=rand()*Math.PI*2,r=43+rand()**1.35*96;
   for(let j=0;j<6;j++){
    const x=r*Math.cos(a)+rand()*8-4,z=r*Math.sin(a)+rand()*8-4,
     h=env.outerHeight(x,z)+.05,cover=fbm(x*.067,z*.067,3);
    if(h<.16||h>19||cover<.42||landOnly&&z<-8)continue;
    const y=GROUND_Y+h-.32,H=(1.18+rand()*2.82)*(1-h*.026),
     pine=kind==='peaks'||cover>.53||rand()<.42,w=H*(pine?.35:.45)*(.75+.5*rand()),
     size=w*(.8+.3*rand());
    tint.set(pine?'#37675b':season==='autumn'?(rand()<.5?'#ae6533':'#be9540'):season==='spring'?'#91a85b':'#5c854c');
    if(season==='winter'||sc.white)tint.lerp(snow,.55);
    tint.multiplyScalar(.65+rand()*.6);
    ridge.tree(x,y,z,H,size,pine,tint);
   }
  }
  const forest=ridge.finish();
  if(forest){
   const stand=new THREE.Mesh(forest,woodlandMaterial());
   stand.receiveShadow=stand.castShadow=true;far.add(stand);
  }
 }
 // A campfire for the night: the moon lights the tree from behind, so a fire in front of it gives it warm light, a face, and something alive on the ground. Logs in a ring of stones, flames that lick and lean with the wind, and a light that flickers.
 const fire=new THREE.Group();fire.visible=false;
 fire.userData.walkPart='campfire';
 fire.userData.walkVolumes=[[0,0,0,.84,.58,.84,'post']];
 {
  const log=new THREE.MeshStandardMaterial({color:'#2a1d14',roughness:1,emissive:'#ff5a1a',emissiveIntensity:.25});
  const stoneM=new THREE.MeshStandardMaterial({color:'#6f6a64',roughness:1});
  stoneM.userData.mineral=true;
  const stones=[nature.rock(11,3),nature.rock(12,3),nature.rock(13,3)];
  for(let i=0;i<5;i++){
   const m=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,.5,16),log);
   m.rotation.set(0,i*1.257,1.05);m.position.set(Math.cos(i*1.257)*.07,.13,-Math.sin(i*1.257)*.07);
   m.castShadow=m.receiveShadow=true;fire.add(m);
  }
  for(let i=0;i<9;i++){
   const a=i/9*6.283,m=new THREE.Mesh(stones[i%3],stoneM);
   m.position.set(Math.cos(a)*.34,.03,Math.sin(a)*.34);
   m.scale.set(.092,.069+.008*(i%3),.123);m.rotation.y=-a+.28*Math.sin(i);
   m.castShadow=m.receiveShadow=true;fire.add(m);
  }
 }
 const flameU={uTime:U.uTime,uLean:{value:0}},flameMat=new THREE.ShaderMaterial({uniforms:flameU,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,
  vertexShader:'uniform float uTime,uLean;varying vec2 vUv;void main(){vUv=uv;vec3 p=position;float h=uv.y*uv.y;p.x+=(sin(uTime*7.+uv.y*5.)*.05+uLean*.3)*h;p.z+=cos(uTime*5.3+uv.y*4.)*.04*h;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
  fragmentShader:glsl(`uniform float uTime;varying vec2 vUv;float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}
void main(){vec2 q=vUv;float x=abs(q.x-.5)*2.,n=n2(vec2(q.x*4.,q.y*3.-uTime*2.6))*.6+n2(vec2(q.x*9.,q.y*6.-uTime*4.))*.4,shape=1.-x/(1.02-q.y*.95)-q.y*.25,f=clamp(shape+(n-.5)*.9*(.3+q.y),0.,1.);f=smoothstep(.12,.7,f)*smoothstep(0.,.06,q.y);
 vec3 c=mix(vec3(1.,.28,.03),vec3(1.,.82,.3),smoothstep(.3,.95,f));c=mix(c,vec3(1.,.97,.8),smoothstep(.85,1.,f)*(1.-q.y));gl_FragColor=vec4(c*f*1.6,f);`)});
 for(let i=0;i<3;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(.5,.8,1,8).translate(0,.4,0),flameMat);m.rotation.y=i*1.047;m.position.y=.08;m.renderOrder=5;fire.add(m);}
 const fireLight=new THREE.PointLight('#ffa257',0,26,1.3);fireLight.position.set(0,.9,0);fire.add(fireLight);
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
   const lit=x.clone();lit.mapping=THREE.EquirectangularReflectionMapping;lit.needsUpdate=true;Object.assign(PAINTED[url],{tex:x,horizonAt:best>24?1-at/h:.4,top:mean(2,12,0,w),horizon:mean(Math.max(0,at-5),at-1,0,w),ground:mean(h-12,h-2,30,66),env:lit});then(PAINTED[url]);},undefined,()=>{delete PAINTED[url];});}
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
     put(l,new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,.3,5),goldM),0,.39,0);put(l,new THREE.Mesh(new THREE.CylinderGeometry(.03,.012,.3,7),lanternM),0,-.4,0);const light=new THREE.PointLight('#ff843d',0,5.5,2);put(l,light,0,-.21,.13);g.lit.push(light);put(g,l,sx*(bw/2+.02),top-.3-.54,porch-.25);}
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
  return {sides,dress(sc,snowy,open){const night=!!sc.stars,dusk=night?1:sc.dim<.6?.55:0;paperM.emissiveIntensity=1.35*dusk;lanternM.emissiveIntensity=.12+2.4*dusk;lamp.intensity=8*dusk;for(const l of glows)l.intensity=5*dusk;tileM.color.copy(tile0).lerp(snowTile,snowy===1?.86:snowy*.7);outM.color.set('#8f8a7d').lerp(open,.3);if(GT.earth&&!outM.map){outM.map=GT.earth.map;outM.normalMap=GT.earth.nor;outM.needsUpdate=true;}},
   // Leave out the side the camera looks in through.
   open(p,dt){const k=H-.6;for(const [g,blocked] of [[sides.n,p.z<=-k],[sides.s,p.z>=k],[sides.w,p.x<=-k],[sides.e,p.x>=k]])fadeObstruction(g,blocked,dt,0);}};}
 // The set: what the story names, built from the kit of parts (setkit.js) and stood around the tree in the same light and the same air.
 let stageSet=null;const setKit=()=>{if(!stageSet){stageSet=makeSet({hazed,glowTex,seeded});stageSet.group.position.y=GROUND_Y;land.add(stageSet.group);}return stageSet;};
 function setGroundAt(x,z){const pl=env.pl||{},r=Math.hypot(x,z);
  if(pl.roof)return {height:r<1.64?.31:0,land:Math.abs(x)<8.45&&Math.abs(z)<7.5&&r>1.85};
  if(pl.cave)return {height:0,land:r<8.4};
  // Where the near grid skirts below the outer rings, the upper
  // triangle is the one that receives the shadow. The procedural
  // profile is only needed while preparing the terrain for this scene.
  const outer=r>=30&&env.outerHeight?env.outerHeight(x,z):-Infinity;
  const surface=env.nearHeight?Math.max(env.nearHeight(x,z),outer):outer;
  if(pl.id==='volcano'){
   const v=nature.vent,clear=z<v.summit.z||z>v.basin.z||Math.abs(x-v.path(z))>v.width(z)*1.55;
   return {height:Number.isFinite(surface)?surface:terrainHeight(x,z,r)-.05,land:clear&&Math.hypot(x-v.summit.x,z-v.summit.z)>5&&Math.hypot(x-v.basin.x,z-v.basin.z)>5.3};
  }
  if(env.rolling){
   const height=Number.isFinite(surface)?surface:terrainHeight(x,z,r)-.05;
   return {height,land:(!pl.id||pl.id!=='skyland'||r<5)&&(!(pl.stream||pl.water)||height>-.035)&&(!pl.precipice||cliffRim(x,z)<-.32||cliffRim(x,z)>1.7)&&(!pl.falls||z>-10||z<-13)};
  }
  if(pl.urban){
   const court=env.variant==='parking'||env.variant==='roadside';
   const edge=Math.abs(x);
   if(court&&edge>=2.58&&edge<=6.6&&Math.abs(z)<=5.2)return {height:.1975,land:false};
   if(Math.abs(edge-(court?6.95:6))<.21&&(Math.abs(z+4.7)<.21||Math.abs(z-5.2)<.21))return {height:.14,land:false};
   if(!court&&Math.abs(edge-4.2)<.42&&Math.abs(z-2.9)<.9)return {height:.14,land:false};
   const road=settlement?.g.userData.settlement.kind===pl.urban&&settlement.g.userData.settlement.roads.some(r=>Math.abs(x-r.x)<r.w*.5&&Math.abs(z-r.z)<r.d*.5);
   return {height:road?.0735:.14,land:Math.abs(x)<105&&Math.abs(z)<105&&!road};
  }if(pl.isle&&r<30){const q=r/isleR(Math.atan2(z,x),pl.isle),height=Number.isFinite(surface)?surface:isleSurface(x,z,q,r);return {height,land:q<1.4&&height>-.045};}
  const flat=!pl.isle&&Math.hypot(x,z-(pl.sea?72:0))<80,h=Number.isFinite(surface)?surface:r>=30?terrainHeight(x,z,r)-.05:-1.6,height=flat?Math.max(0,h):h;return {height,land:height>-.045};}
 function placeSet(){
  const pl=env.pl||{},list=env.painted?[]:env.set||[];
  terrainHeight=env.originalHeight;
  if(!list.length&&!stageSet){app.reportPlacement?.([]);return;}
  const previousHeight=env.nearHeight;env.nearHeight=null;
  setKit().set(list,{frozen:env.frozen,isle:pl.isle?pl.isle*SHORE:0,sea:!!pl.sea,built:!!pl.built,industrial:!!pl.acid,reach:env.reach||2.5,
   terrainKey:[env.place,env.variant,storyKey].join(':'),enclosed:!!(pl.roof||pl.cave),canGrade:env.rolling,openWater:!!pl.water,
   channel:pl.stream?channel:null,bank,architecture:env.architecture,architectureSeed:env.picture,
   groundAt:env.variant==='mine'?(x,z)=>nature.mineReserve(x,z,.12)?{height:0,land:false}:setGroundAt(x,z):setGroundAt});
  env.nearHeight=previousHeight;
  stageSet.dress(env.sc);app.reportPlacement?.(stageSet.omitted);
  const pads=stageSet.placement.filter(p=>p.grade);
  if(!pads.length)return;
  // Feather the local cut into the same surface sampled by grass, stems and rocks.
  const base=env.originalHeight;
  terrainHeight=(x,z,r)=>{
   let h=base(x,z,r);
   for(const p of pads){
    const dx=x-p.x,dz=z-p.z,c=Math.cos(p.ry),n=Math.sin(p.ry);
    const d=Math.max(Math.abs(dx*c-dz*n)-p.W/2,Math.abs(dx*n+dz*c)-p.D/2);
    if(d<1.18)h+=(p.y+.048-h)*(1-ss(d,.26,1.18))*ss(r,1.15,1.78);
   }
   return h;
  };
 }
 const rockGeo=nature.rock(8);
 const rocks=new THREE.InstancedMesh(rockGeo,new THREE.MeshStandardMaterial({roughness:.95}),48);rocks.material.userData.mineral=true;weather(rocks.material,'masonry');rocks.castShadow=rocks.receiveShadow=true;rocks.frustumCulled=false;land.add(rocks);
 const litter=new THREE.InstancedMesh(foliageGeo,new THREE.MeshLambertMaterial({side:THREE.DoubleSide}),700);litter.receiveShadow=true;litter.frustumCulled=false;litter.count=0;land.add(litter);
 const A={uTime:U.uTime,uFootprint:S.uFootprint,uFall:{value:1},uSize:{value:40},uTop:{value:6},uFloor:{value:GROUND_Y},uRad:{value:3},
  uKind:{value:0},uOpacity:{value:1},uA:{value:new THREE.Color()},uB:{value:new THREE.Color()},uC:{value:new THREE.Color()}};
 const falling=airborne(new THREE.PlaneGeometry(2,2),compact?700:1700,A,
  `uniform float uTime,uSize,uKind,uFootprint;uniform vec3 uA,uB,uC;varying vec3 vCol;
  void main(){
   float size=uSize*(.6+.8*aSeed.w),coverage=1.;
   vec4 mv=modelViewMatrix*vec4(aCenter,1.);
   if(uKind==2.){
    // Stretch along the displacement over a short exposure. Only the
    // width faces the eye, so the rain still tracks its path after orbiting.
    vec3 across=cross(aMotion.xyz,cameraPosition-aCenter);
    float thin=size*.000079,span=max(thin,.95*uFootprint*distance(aCenter,cameraPosition));
    coverage=sqrt(thin/span);
    vec3 p=aCenter+aMotion.xyz*(position.y*.012)+across/max(.001,length(across))*position.x*span;
    mv=modelViewMatrix*vec4(p,1.);
   }else{
    vec2 q=position.xy;
    if(uKind==0.){
     float phase=aSeed.x*6.28+uTime*(1.5+2.*aSeed.z);
     q.y*=.28+.5*abs(sin(phase*.7));
     q=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*q;
    }
    mv.xy+=q*size*.00085;
   }
   gl_Position=projectionMatrix*mv;
   vUv=uv;vFade=aMotion.w*coverage*smoothstep(.45,2.4,distance(aCenter,cameraPosition));
   vCol=aSeed.x<.34?uA:aSeed.x<.67?uB:uC;
  }`,
  `uniform float uKind,uOpacity;varying vec3 vCol;
  void main(){
   vec2 q=vUv*2.-1.;
   float blade=abs(q.y+.12*(1.-q.x*q.x))+.92*pow(abs(q.x),1.53);
   float a=uKind==0.?1.-smoothstep(.81,1.02,blade):pow(max(0.,1.-dot(q,q)),2.);
   a*=vFade*uOpacity;if(a<.01)discard;gl_FragColor=vec4(vCol*(uKind==0.?(.82+.18*q.y):1.),a);
  `,3);
 falling.visible=false;scene.add(falling);
 const drift=createDrift(THREE,{channel,bank,
  depth:(x,z)=>water.position.y-GROUND_Y-land.position.y-setGroundAt(x,z).height});
 scene.add(drift.group);
 const floatTints=[new THREE.Color(),new THREE.Color(),new THREE.Color()];
 const splashDown={
  wet:drift.wet,get level(){return water.position.y;},
  land(x,z,hue,weight){
   const color=floatTints[hue<.34?0:hue<.67?1:2];
   drift.drop(x,z,color,A.uSize.value*.00097*(.6+.8*weight));
  }
 };
 let releaseBlade=null;
 const seedGrass=new THREE.Color('#cfa15f');
 // Preserve the story's blade order and the WebGL single draw. WebGPU
 // packs this optional order once and submits contiguous visible ranges.
 function grassPatches(mesh,count,reach){
  if(count<2048)return null;
  const bins=new Array(64),order=new Uint32Array(count),cells=[];
  const a=mesh.instanceMatrix.array,p=new THREE.Vector3();
  const cell=x=>Math.min(7,Math.max(0,Math.floor(4+x*4/reach)));
  for(let i=0;i<count;i++){
   p.fromArray(a,i*16+12);
   const id=cell(p.z)*8+cell(p.x);
   const bin=bins[id]??={bounds:new THREE.Box3(),indices:[]};
   bin.bounds.expandByPoint(p);bin.indices.push(i);
  }
  let first=0;
  for(const bin of bins)if(bin){
   const {bounds,indices}=bin;
   order.set(indices,first);
   // Extend past the roots to include a tall blade in a gust.
   cells.push({first,count:indices.length,bounds:bounds.expandByScalar(1.36)});
   first+=indices.length;
  }
  return {order,cells};
 }
 const precipitation={rain:['#dfe8ee'],snow:['#ffffff'],sand:['#ffd59a','#c08960','#e0b479']};
 // Sow the grass for a place and a season: how thick, how far out, in what colours, and only where there is land.
 function sow(dens,tones,onLand,reach=12.5,clumps=false){const cols=tones.map(c=>new THREE.Color(c)),n=Math.round(count*Math.min(1,dens*quality.density)),tuft=[];let k=0;
  const random=seeded(storyKey+env.place+'grass'),near=env.rootRadius;
  for(let i=0;i<n;i++){
   let r=reach*random()**1.18,a=random()*6.283,x=Math.cos(a)*r,z=Math.sin(a)*r;
   if(clumps||env.rolling&&i%3){
    if(!tuft.length||i%17<2)tuft[0]=[x,z];
    const d=.42*random()**.7,b=random()*6.28;
    x=tuft[0][0]+Math.cos(b)*d;z=tuft[0][1]+Math.sin(b)*d;r=Math.hypot(x,z);
   }
   const patch=vnoise(.43*x+19,.43*z+27),fade=1-ss(r/reach,.39+patch*.25,1.12);
   if(random()>fade*(.34+.95*patch)||!onLand(x,z))continue;
   // Short, scattered blades between the root flares. A noisy transition
   // keeps the density change from tracing a circle around the tree.
   const d=Math.hypot(x,z/env.rootAspect)-near;
   if(d<0)continue;
   const cover=d>1.3?1:ss(d,.015,.28+vnoise(2.7*x+7,2.7*z-3));
   if(cover<1&&random()>.14+.86*cover)continue;
   const h=(.1+random()**1.4*.26)*(.32+.35*cover+.56*ss(r,.5,4))*(.68+.63*patch)*fade;
   e.set((random()-.5)*.35,random()*Math.PI*2,(random()-.5)*.35-(env.pl.wind?.48:0),'YXZ');
   m4.compose(new THREE.Vector3(x,GROUND_Y+setGroundAt(x,z).height-.021,z),q.setFromEuler(e),new THREE.Vector3(.035+random()*.03,h,1));
   col.copy(cols[i%cols.length]).multiplyScalar(.68+random()*.25+patch*.31);
   if(env.pl.dry)col.lerp(seedGrass,.34+patch*.47);
   grass.setMatrixAt(k,m4);grass.setColorAt(k,col);k++;
  }
  grass.userData.patches=grassPatches(grass,k,reach);
  grass.count=k;grass.instanceMatrix.needsUpdate=true;if(grass.instanceColor)grass.instanceColor.needsUpdate=true;lawnR.forEach((_,i)=>lawn.setColorAt(i,col.copy(cols[i%cols.length]).multiplyScalar(.85+Math.random()*.3)));lawn.instanceColor.needsUpdate=true;}
 // Broken stands at the edge of the clearing. Each clump has its own
 // sightline so orbiting past one never dims the entire forest.
 const neighbours=new THREE.Group(),screens=[],rushTime={value:0};
 const dropOrigins=new Float32Array((compact?360:940)*3);
 const lipX=z=>(1.7-.52*z+.54*Math.sin(z*.82)+.3*Math.sin(z*1.55))/.87;
 function waterfallEdge(cliff,offset,t,side,step){
  if(!cliff){
   const lip=-11.35+.21*Math.sin(3*offset)+.12*Math.sin(6.3*offset);
   const height=7.06+.066*Math.sin(5*offset)+.054*Math.cos(3*offset);
   const x=channel(-10)+offset*(.94+.14*Math.max(0,t))+side;
   if(t<0)return [x,GROUND_Y+height,lip+11*t];
   return [x,GROUND_Y+height-(height+.22)*t*t,lip+(2.38+step)*t];
  }
  const z=-4+offset+side,lip=lipX(z);
  const start=lip-.98,high=setGroundAt(start,z).height+.105;
  if(t<0){
   const x=start+t*16,u=z+.72*Math.sin(t*7);
   return [x,GROUND_Y+setGroundAt(x,u).height+.105,u];
  }
  return [start+(4.6+step)*t,GROUND_Y+high-(high+8.73)*t*t,z+t*.52];
 }
 land.add(neighbours);
 const spray=new THREE.BufferGeometry(),drops=new Float32Array(dropOrigins.length);
 spray.setAttribute('position',new THREE.BufferAttribute(drops,3));
 const cascade=new THREE.Points(spray,new THREE.PointsMaterial({size:.037,color:'#efffff',transparent:true,opacity:.64,depthWrite:false}));
 cascade.frustumCulled=false;land.add(cascade);
 // Sample the same bed used by the terrain. Two sweeps find distance to
 // dry ground, then finite differences give the bank normal for each wave.
 function buildWater(pl,clear){
  const N=compact?148:212,L=N+1,size=L*L,level=pl.cliffFalls?-8.7:-.06;
  const axis=Array.from({length:L},(_,i)=>{
   const a=i*2/N-1;
   return a*(15+13*a*a+234*a**16);
  });
  const dist=new Float32Array(size),bed=new Float32Array(size),pos=[],colors=[],uv=[],idx=[];
  for(let j=0;j<L;j++)for(let i=0;i<L;i++){
   const x=axis[i],z=axis[j],k=j*L+i;
   const h=setGroundAt(x,z).height-level;
   bed[k]=h;dist[k]=h>=0?0:8;pos.push(x,0,z);
  }
  for(const dir of [1,-1])for(let row=1;row<L;row++)for(let col=1;col<N;col++){
   const j=dir===1?row:N-row,i=dir===1?col:N-col,k=j*L+i;
   if(!dist[k])continue;
   const up=k-L*dir,dx=Math.abs(axis[i]-axis[i-dir]),dz=Math.abs(axis[j]-axis[j-dir]);
   dist[k]=Math.min(dist[k],dist[k-dir]+dx,dist[up]+dz,dist[up-dir]+Math.hypot(dx,dz),dist[up+dir]+Math.hypot(dx,dz));
  }
  const falls=pl.falls||pl.cliffFalls;
  const splash=falls?waterfallEdge(!!pl.cliffFalls,0,1,0,.21):null;
  const rand=seeded('strand '+storyKey),pebbles=[],stems=[];
  for(let j=0;j<L;j++)for(let i=0;i<L;i++){
   const k=j*L+i,x=axis[i],z=axis[j];
   const a=i&&i<N?(dist[k+1]-dist[k-1])/(axis[i+1]-axis[i-1]):0;
   const b=j&&j<N?(dist[k+L]-dist[k-L])/(axis[j+1]-axis[j-1]):0;
   const len=Math.max(.001,Math.hypot(a,b));
   const dx=a/len,dz=b/len;
   const impact=splash?Math.exp(-((x-splash[0])**2/(pl.falls?4:1.65)+(z-splash[2])**2/(pl.falls?1.65:4))):0;
   uv.push(dx,dz);
   colors.push(Math.max(0,dist[k]-.076),impact,(1-ss(Math.hypot(x,z),34,81))*(pl.sea?1:pl.acid?.28:pl.stream?.58:.41));
   if(i<N&&j<N)idx.push(k,k+L,k+1,k+1,k+L,k+L+1);
   if(!dist[k]||dist[k]>.27||Math.hypot(x,z)>22||!clear(x,z)||bed[k]<-.55)continue;
   const patch=fbm(.83*x,1.08*z,3);
   if(rand()>.12+.67*patch)continue;
   const count=2+Math.round(rand()*6);
   for(let n=0;n<count;n++){
    const t=rand()*.62-.17,px=x-t*dx+(rand()-.5)*.42,pz=z-t*dz+(rand()-.5)*.42;
    const y=setGroundAt(px,pz).height;
    if(Math.abs(y-level)>.32||!clear(px,pz))continue;
    const r=.025+.24*rand()**3*(.51+patch);
    if(!pl.acid&&!pl.sea&&!pl.cliffFalls&&patch>.51&&rand()<.41&&y>level-.13){
     for(let h=0;h<5;h++){
      const H=.18+rand()*.44;
      stems.push([px+rand()*.08,y+H*.42,pz+rand()*.08,.01,H,.014,.84+rand()*.44,rand()-.5,rand()*6]);
     }
    }else if(y-level>-.94*r)pebbles.push([px,y-.12*r,pz,r*(1+rand()),r*.73,r,.55+rand()*.82,rand()*.6,rand()*6]);
   }
  }
  const geo=new THREE.BufferGeometry();
  for(const [name,arr,w] of [['position',pos,3],['color',colors,3],['uv',uv,2]])geo.setAttribute(name,new THREE.Float32BufferAttribute(arr,w));
  geo.setIndex(idx);water.geometry.dispose();water.geometry=geo;
  water.name='Bank currents';
  const scatter=(rows,g,color,name)=>{
   if(!rows.length){g.dispose();return;}
   const material=new THREE.MeshStandardMaterial({color,roughness:.68});
   material.userData.mineral=rows===pebbles;
   const mesh=new THREE.InstancedMesh(g,material,rows.length),dummy=new THREE.Object3D();
   rows.forEach(([x,y,z,w,h,d,v,rz,ry],i)=>{
    dummy.position.set(x,GROUND_Y+y,z);dummy.rotation.set(rz*.7,ry,rz);dummy.scale.set(w,h,d);dummy.updateMatrix();
    mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,new THREE.Color().setScalar(v));
   });
   mesh.name=name;mesh.receiveShadow=mesh.castShadow=true;neighbours.add(mesh);
  };
  scatter(pebbles,nature.rock(2,3),pl.sea?'#b09775':pl.acid?'#575343':'#797568','Waterline shingle');
  scatter(stems,new THREE.ConeGeometry(1,1,5),'#819049','Bank sedges');
 }
 function populate(pl,season,snowy,clear){
  for(const s of screens)clearFade(s.g);
  screens.length=0;
  const resources=new Set();
  neighbours.traverse(o=>{
   if(o.isInstancedMesh)o.dispose();
   if(o.geometry)resources.add(o.geometry);
   if(o.material)resources.add(o.material);
  });
  for(const r of resources)r.dispose();
  neighbours.clear();cascade.visible=!env.frozen&&!!(pl.falls||pl.cliffFalls);
  if(pl.isle||pl.sea||pl.stream||pl.cliffFalls||pl.water)buildWater(pl,clear);
  if(!env.rolling||pl.barren)return;
  const rand=seeded(storyKey+' stands '+env.place),shade=new THREE.Color();
  const guard=(g,x,z,w,h,y)=>{neighbours.add(g);screens.push({g,x,z,w,h,y});};
  const block=(x,z,w,h,d,y)=>{
   const geo=nature.rock(rand()*53,compact?6:10);
   const mat=hazed(new THREE.MeshStandardMaterial({roughness:.95,color:shade.set(pl.rock||'#77756a').multiplyScalar(.84+.43*rand()).lerp(new THREE.Color('#dae1e4'),snowy*.34)}));
   mat.userData.mineral=true;
   const o=new THREE.Mesh(geo,mat);
   o.position.set(x,GROUND_Y+y,z);o.rotation.y=rand()*.6;o.scale.set(w,h,d);
   o.castShadow=o.receiveShadow=true;guard(o,x,z,Math.max(w,d),h*2,y-h);
  };
  if(pl.precipice)for(let j=-12;j<=12;j++){
   const z=j*1.7,x=(1.94-.52*z+.54*Math.sin(z*.82)+.3*Math.sin(z*1.55))/.87;
   const top=setGroundAt(x-1.5,z).height;
   block(x,z,1.2+rand(),5.5,1.72,top-5.6+rand()*.57);
   block(x+1,z,1.6,3.2,1.75,top-6.3+rand());
  }
  if(pl.wind)for(const sign of [-1,1])for(let j=0;j<6;j++){
   const x=sign*(1.72+rand()*3),z=-.7-rand()*2.5;
   block(x,z,.66+rand(),.8+rand()*1.56,.95,setGroundAt(x,z).height);
  }
  if(pl.falls||pl.cliffFalls){
   const cliff=!!pl.cliffFalls,x=cliff?lipX(-4):channel(-10);
   if(!cliff)for(const sign of [-1,1]){
    // Offset bedding planes and scattered talus, with an open plunge pool.
    for(let j=0;j<4;j++){
     let u=1.7+rand()*.58;
     while(u<17){
      const w=.81+rand()*1.98,d=.88+rand()*.97;
      block(x+sign*(u+w*.82),-9.31-j*.69+rand()*1.15,w,1.03+rand()*.92,d,.66+1.63*j+rand()*.64);
      u+=w*1.52;
     }
    }
    for(let i=0;i<9;i++){
     const s=.23+rand()*.67;
     block(x+sign*(1.66+rand()*3.4),-9.4+rand()*2.65,s,s*(.53+rand()*.48),s*1.23,.02);
    }
   }
   // Curved ribbons follow the lip out over the plunge pool. Falling
   // droplets travel on ballistic arcs and spread into foam at the foot.
   const points=[],colors=[],uvs=[];
   if(cliff)for(let i=0;i<dropOrigins.length;i+=3)dropOrigins.set(waterfallEdge(true,1.91*Math.sin(i*13.25),0,0,0),i);
   // Runnels contract as they accelerate over the rim. Split two
   // channels on the rock teeth and fan out below the ledge.
   const velocity=u=>.17+.32*Math.sin(3*u)+.15*Math.cos(8*u)+.04*Math.sin(16*u);
   if(!cliff){
    for(const u of [-1.89,-.83,1.16,1.94]){
     block(x+u,-11.54,.31+rand()*.26,.31+rand()*.23,.66,6.91);
    }
    for(const side of [-1,1])for(let i=0;i<8;i++){
     const t=rand(),w=.37+rand()*.56;
     block(x+side*(1.74+rand()*.57),-10.92+1.95*t,w,.39+rand()*.52,w,6.38-6.4*t);
    }
   }
   for(let j=0;j<125;j++){
    const strand=j>=72,width=strand?.011+rand()*.052:3.85/72;
    const offset=strand?3.71*(rand()-.5):j*width-1.925,step=velocity(offset);
    const speed=strand?.09+.77*rand():0;
    const edge=(t,side)=>{
     const fall=Math.max(0,t);
     const taper=strand?.69+.29*Math.sin(fall*18+offset*17):1;
     const u=offset+width*(.5+(side-.5)*taper);
     const gap=.12*Math.sin(u*4.2)+.24*fall*Math.sin(u*7.1)+(strand?.29*Math.sin(offset*16):0);
     return waterfallEdge(cliff,u,t,gap*fall,velocity(u)+speed);
    };
    const lipBreak=strand?Math.floor(rand()*16):0;
    for(let k=strand?lipBreak:cliff?-42:-25;k<32;k++){
     const a=k/(k<0?42:32),b=(k+1)/(k<0?42:32);
     points.push(...edge(a,0),...edge(b,0),...edge(a,1),...edge(b,0),...edge(b,1),...edge(a,1));
     uvs.push(offset,a,offset,b,offset+width,a,offset,b,offset+width,b,offset+width,a);
     for(let l=0;l<6;l++)colors.push(...(strand?[.33,.56,.64]:[.043+step*.09,.19+step*.16,.24+step*.16]));
    }
   }
   const g=new THREE.BufferGeometry();
   g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();
   const veil=new THREE.Mesh(g,cascadeMaterial(nature,rushTime));
   const impact=[];
   for(let j=0;j<(compact?280:680);j++){
    const point=waterfallEdge(cliff,4.3*(rand()-.5),1,.35*(rand()-.5),1.44*rand()-.4);
    point[1]=GROUND_Y-(cliff?8.68:.04);
    impact.push(point);
   }
   const mist=nature.plume('falls',impact,rushTime);mist.name='Waterfall spray and mist';mist.renderOrder=2;
   if(env.frozen){
    mist.visible=false;
    veil.material.dispose();
    veil.material=new THREE.MeshStandardMaterial({color:'#bdd9e9',side:THREE.DoubleSide,roughness:.42});
    veil.castShadow=veil.receiveShadow=true;
   }
   neighbours.add(mist);
   guard(veil,x,cliff?-4:-11,2.4,cliff?14:8,cliff?-12:0);
  }
  const density=pl.trees||.31,forest=env.place==='forest';
  // A Poisson disk exclusion grid keeps trunks apart across stand boundaries.
  const occupied=new Map(),spacing=forest?1.88:2.56;
  function accept(x,z){
   const a=Math.floor(x/spacing),b=Math.floor(z/spacing);
   for(let u=a-1;u<=a+1;u++)for(let v=b-1;v<=b+1;v++)
    for(const p of occupied.get(u+':'+v)||[])if(Math.hypot(x-p.x,z-p.z)<spacing)return false;
   const key=a+':'+b;
   if(!occupied.has(key))occupied.set(key,[]);
   occupied.get(key).push({x,z});return true;
  }
  // Reuse the same branch networks across the grove. Cull/fade in small
  // groups so a single foreground tree never takes out the whole horizon.
  const templates=new Map(),transform=new THREE.Object3D();
  let foliage;
  for(let i=0;i<Math.round((compact?41:67)*density);i++){
   const near=i<(forest?8:4),a=near?i*2.4-.94:rand()*6.28,r=near?7+rand()*6:14+rand()*28;
   const x=Math.sin(a)*r,z=-Math.cos(a)*r;
   if(pl.stream&&Math.abs(x-channel(z))<bank(z)+2||pl.precipice&&cliffRim(x,z)>-1||pl.wind&&r<14)continue;
   const batches=new Map(),base=setGroundAt(x,z).height;
   let tallest=0;
   for(let j=0;j<(near?3:9);j++){
    const X=x+(rand()-.5)*5,Z=z+(rand()-.5)*5,surface=setGroundAt(X,Z);
    if(!surface.land||!clear(X,Z)||Math.hypot(X,Z)<6||pl.stream&&Math.abs(X-channel(Z))<bank(Z)+1)continue;
    if(!accept(X,Z))continue;
    const pine=pl.pines||pl.far==='peaks'||rand()<(forest?.35:.2);
    const y=GROUND_Y+surface.height-.16,H=(forest?5:3)+rand()*(forest?7:4),w=H*(pine?.32:.43);
    tallest=Math.max(tallest,H+surface.height-base);
    shade.set(pine?'#345548':season==='autumn'?rand()<.5?'#a66227':'#b48a35':season==='spring'?'#7d9546':'#4b713b');
    shade.lerp(new THREE.Color('#ccd7de'),snowy*.56).multiplyScalar(.7+rand()*.54);
    const kind=pine?'pine':'tree';
    if(!batches.has(kind))batches.set(kind,[]);
    batches.get(kind).push({X,y,Z,w,H,tint:shade.clone().multiplyScalar(1.54),spin:rand()*6.28});
   }
   for(const [kind,rows] of batches){
    const key=kind+near+(i%4);
    if(!templates.has(key))templates.set(key,nature.plant(kind,i%4,!near,season==='winter'&&kind!=='pine'));
    const trees=new THREE.InstancedMesh(templates.get(key),foliage??=hazed(nature.leaves()),rows.length);
    rows.forEach(({X,y,Z,w,H,tint,spin},k)=>{
     transform.position.set(X,y,Z);transform.rotation.y=spin;transform.scale.set(w,H,w);transform.updateMatrix();
     trees.setMatrixAt(k,transform.matrix);trees.setColorAt(k,tint);
    });
    trees.castShadow=trees.receiveShadow=true;
    guard(trees,x,z,2.6+tallest*.37,tallest,base);
   }
  }
 }
 function plantGroundDetails(){
  if(!understory||!env.groundDetails)return;
  understory.build({...env.groundDetails,quality,rootRadius:env.rootRadius,rootAspect:env.rootAspect}).catch(e=>console.warn('Ground detail unavailable',e));
 }
 function updateSurroundings(p,dt,time,walking=false){
  const distance=Math.max(.01,Math.hypot(p.x,p.z));
  if(!walking)for(const s of screens){
   const along=(s.x*p.x+s.z*p.z)/distance,side=Math.abs(s.x*p.z-s.z*p.x)/distance;
   const y=1.2+(p.y-1.2)*along/distance-GROUND_Y-land.position.y;
   fadeObstruction(s.g,along>0&&along<distance+s.w*.45&&side<s.w+.68&&s.y+s.h>y-.8,dt);
  }
  if(!cascade.visible)return;
  rushTime.value=time;
  const x=channel(-10);
  for(let i=0;i<drops.length;i+=3){
   const t=(i*.61803+time*.83)%1,q=Math.sin(i*7.79);
   const foam=i%2;
   if(env.pl.cliffFalls){
    const u=foam?1:t,foot=GROUND_Y-8.68;
    drops[i]=dropOrigins[i]+(4.85+.21*q)*u+(foam?t:0);
    drops[i+1]=foam?foot+2*t*(1-t):dropOrigins[i+1]*(1-u*u)+foot*u*u;
    drops[i+2]=dropOrigins[i+2]+u*.52;
    continue;
   }
   const u=1.93*Math.sin(i*13.25),fall=foam?1:t;
   drops[i]=x+u*(.94+.14*fall)+q*t*.16;
   drops[i+1]=GROUND_Y+(foam?(.3+.25*q)*4*t*(1-t):7.06*(1-t*t));
   drops[i+2]=-11.35+.16*Math.sin(3*u)+(2.8+.55*q)*fall+(foam?t*(1.3+q):0);
  }
  spray.attributes.position.needsUpdate=true;
 }
 const contacts=createMovingBodies(()=>GROUND_Y+land.position.y);
 const landmarks=createLandmarks(THREE,land,GROUND_Y,fadeObstruction,clearFade);
 const habitat=createHabitats(THREE,land,{contacts,seeded:key=>seeded(key),fadeObstruction,clearFade,compact,nature});
 habitat.root.position.y=GROUND_Y;
 const wildlife=createWildlife(THREE,land,key=>seeded(key),compact,GROUND_Y,wake.splash,contacts);
 const understory=graphics?.createUnderstory(THREE,land,nature,GROUND_Y,key=>seeded(key),dressSurfaces);
 // Stable identity: story images and the central idea survive rebuilding with new block IDs.
 let storyKey='';
 const identityOf=d=>[d.title,d.analysis?.centralIdea,d.music?.composition?.identity,d.tree].join('|');
 let env={key:'',place:'meadow',season:'summer',sky:'clear',lawn:1,sc:SKY.clear,flash:0,nextFlash:6};
 function siteFor(s){
  const pl={...(PLACE[s.place]||M.PLACES[s.place]?.land||PLACE.meadow)};
  if(s.variant==='pines')Object.assign(pl,{pines:true,trees:1.13,ground:'#516a48'});
  if(s.variant==='cascade')pl.cliffFalls=true;
  if(s.variant==='flood')Object.assign(pl,{water:true,basin:1});
  if(s.variant==='jungle')Object.assign(pl,{barren:false,grass:1,trees:.93,ground:'#456347'});
  if(s.variant==='desert')Object.assign(pl,{ground:'#cbaa76',dry:true,far:'dunes',farCol:'#bd9366'});
  if(s.variant==='backrooms'||s.variant==='tomb')return {ground:s.variant==='tomb'?'#59534b':'#a99a60',grass:0,cave:true,interior:true,barren:true};
  if(s.place==='liminal'&&s.variant==='suburbs')pl.grass=0;
  if(s.variant==='ice')pl.ground='#95baef';
  return pl;
 }
 function climateFor(s){
  const weather=s.weather||s.sky,at=s.time;
  const sky=weather==='sandstorm'?{...SKY.mist,fall:'sand',top:'#a47652',horizon:'#c69564',cloud:1,cloudCol:'#ad754e',haze:.09,light:'#ffc589',amb:'#ebbc89',sunI:.77,dim:.74}:SKY[weather]||SKY.clear;
  if(!at||at==='day')return sky;
  const light=at==='dawn'?{...SKY.golden,top:'#969cc9',horizon:'#ffcbc5',dir:[.83,.16,-.45],cloudCol:'#edc0c8',light:'#ffc8ac',sunI:2.25}:SKY[at];
  if(weather==='clear')return light;
  // Retain precipitation, cloud cover and visibility under the new light.
  const dark=at==='night',mix=(a,b,f)=>'#'+new THREE.Color(a).lerp(new THREE.Color(b),f).getHexString();
  return {...sky,dir:light.dir,light:light.light,sun:light.sun,disc:light.disc,
   top:mix(sky.top,light.top,dark?.98:.54),horizon:mix(sky.horizon,light.horizon,dark?.94:.62),
   cloudCol:mix(sky.cloudCol,light.cloudCol,dark?.97:.41),stars:dark?.08:0,
   sunI:sky.sunI*(dark?1.52:1),dim:sky.dim*light.dim,hemi:sky.hemi*(dark?.81:1),amb:light.amb,exp:light.exp};
 }
 const sceneKey=s=>JSON.stringify([s.place,s.variant,s.season,s.sky,s.time,s.weather,s.style,s.architecture,s.painted,s.set,s.picture]);
 // Layer weather on the existing animated and instanced materials without
 // replacing their wind, fog, vertex colours or per-building shaders.
 const dressed=new WeakSet(),moss={value:0};
 function dressSurfaces(group,local=null){
  group.traverse(o=>{
   if(!o.isMesh)return;
   for(const m of Array.isArray(o.material)?o.material:[o.material]){
    if(m.userData.skipFinish||!(m.isMeshStandardMaterial||m.isMeshLambertMaterial)||dressed.has(m)||m.userData.dressed||m.userData.wildlife||m.transparent&&!m.alphaTest)continue;
    // Marked on the material too: a copy (a fading wall) keeps the dressed shader and must not be dressed twice.
    dressed.add(m);m.userData.dressed=true;
    const prior=m.onBeforeCompile,key=m.customProgramCacheKey();
    // Fade clones inherit the original program and compilation hook, but
    // have a new material identity. Never patch the inherited hook twice.
    if(key.includes('-surface-'))continue;
    const gem=!!m.userData.gem,rock=!!m.userData.mineral,box=o.geometry.type==='BoxGeometry';
    const plant=!!m.userData.foliage,leafy=m===canopyMat||plant||m.userData.herb;
    const finish=m.userData.finish;
    const kind=finish||(m.userData.street?'street':m.userData.paving?'paving':gem?'gem':rock?'stone':box?'edge':plant?'plant':leafy?'crown':'other');
    m.customProgramCacheKey=()=>key+'-surface-'+kind;
    m.onBeforeCompile=function(shader,renderer){
     prior.call(this,shader,renderer);
     if(shader.uniforms.uFrost)return;
     Object.assign(shader.uniforms,{uRunoffTime:U.uTime,uGroundLevel:local?.ground||post.u.uBase,uFrost:local?.frost||frost,uMoss:local?.moss||moss,uGrains:{value:patina}});
     // Keep grain attached to the rest pose when a prop moves or rotates.
     shader.vertexShader='varying vec3 vGrainPoint,vGrainNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 source=vec4(position,1.);
      vGrainNormal=normal;
      #ifdef USE_INSTANCING
       source.xyz=source.xyz*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz))+instanceMatrix[3].xyz;
      #endif
      vGrainPoint=source.xyz*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));`);
     shader.fragmentShader='varying vec3 vGrainPoint,vGrainNormal;\n'+shader.fragmentShader;
     if(plant){
      // Keep the bark colour independent of each instance's seasonal leaf tint.
      shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
       if(distance(uv,vec2(.5))<.001)vColor.rgb=color.rgb;`);
     }
     if(box){
      shader.vertexShader='varying vec2 vPanel;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvPanel=uv;');
      shader.fragmentShader='varying vec2 vPanel;\n'+shader.fragmentShader;
     }
     shader.fragmentShader='uniform float uGroundLevel,uFrost,uMoss,uRunoffTime;uniform sampler2D uGrains;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {
       vec3 wn=inverseTransformDirection(normal,viewMatrix);
       vec3 worldPoint=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
       vec3 wp=${m.userData.paving?'worldPoint':'vGrainPoint'};
       vec2 rockUV=wp.xz+wp.y*vec2(.48,.84);
       float up=wn.y;
       ${finish==='effluent'?`
       vec3 stream=texture2D(uGrains,wp.xz*3.+vec2(.41,.66)*(wp.y+uRunoffTime*2.2)).rgb;
       diffuseColor.rgb*=.64+stream.g*.81;
       normal=normalize(normal+mat3(viewMatrix)*(stream-.5)*.49);
       `:finish?`
       vec2 cyl=vec2(wp.x+.72*wp.z,wp.y);
       vec3 stain=texture2D(uGrains,cyl*vec2(2.1,.43)).rgb;
       vec3 fiber=texture2D(uGrains,cyl*vec2(8.3,.77)+stain.gb*.047).rgb;
       diffuseColor.rgb*=.49+.51*stain.r+.43*fiber.b;
       ${finish==='oxide'?`
       float rust=smoothstep(.52,.78,stain.g+.29*(fiber.r-.5)+.26*exp(-abs(worldPoint.y-uGroundLevel)));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.055,.022)*(.58+fiber.b),rust*.82);
       normal=normalize(normal+mat3(viewMatrix)*(fiber-.5)*.28);
       `:`
       diffuseColor.rgb*=mix(vec3(.42,.47,.25),vec3(1.08,1.02,.96),smoothstep(.0,.78,worldPoint.y-uGroundLevel));
       diffuseColor.rgb+=vec3(.032,.029,.011)*smoothstep(.58,.77,fiber.r);
       `}`:''}
       ${plant?`
       vec3 vein=texture2D(uGrains,wp.xz*1.7+wp.y*.43).rgb;
       diffuseColor.rgb*=.61+.48*vein.g+.34*vein.b;
       normal=normalize(normal+mat3(viewMatrix)*(vein-.5)*.18);
       `:''}
       ${rock||gem?`
       // Blend the three local projections by slope so the fracture
       // size stays constant across stretched cliffs, stacks and boulders.
       vec3 weights=pow(abs(vGrainNormal),vec3(4.));weights/=max(dot(weights,vec3(1.)),.001);
       vec3 layer=texture2D(uGrains,wp.zy*.24).rgb*weights.x+
        texture2D(uGrains,wp.xz*.24).rgb*weights.y+texture2D(uGrains,wp.xy*.24).rgb*weights.z;
       vec3 q=wp*1.35+.31*layer;
       vec3 grain2=texture2D(uGrains,q.zy).rgb*weights.x+
        texture2D(uGrains,q.xz).rgb*weights.y+texture2D(uGrains,q.xy).rgb*weights.z;
       float seam=1.-smoothstep(.01,.095,abs(fract(wp.y*1.57+layer.r*3.+grain2.b*.23)-.5));
       diffuseColor.rgb*=(.38+.78*layer.r+.43*grain2.g)*(1.-.27*seam);
       normal=normalize(normal+mat3(viewMatrix)*((grain2-.5)*.32+(layer-.5)*.13));
       ${gem?`diffuseColor.rgb+=vec3(.23,.42,.52)*(seam*.6+pow(1.-abs(dot(normal,normalize(vViewPosition))),3.));`:`
       float cover=smoothstep(.48,.78,layer.g+.21*up+.28*(grain2.b-.5));
       diffuseColor.rgb=mix(diffuseColor.rgb+vec3(.055,.046,.035)*seam,vec3(.07,.137,.036)*(.42+grain2.r),uMoss*cover);
       `}`:''}

       ${m.userData.paving?`
       vec2 slab=wp.xz/.85,delta=abs(fract(slab+.5)-.5);
       vec2 span=max(fwidth(slab),vec2(.002));
       vec2 seams=(1.-smoothstep(vec2(0.),span+.008,delta))*min(vec2(1.),.022/span);
       float tone=fract(sin(dot(floor(slab),vec2(12.99,58.2)))*763.23);
       diffuseColor.rgb*=1.+up*(.09*(tone-.5)-.36*max(seams.x,seams.y));`:''}
       ${box?`vec2 edge=min(vPanel,1.-vPanel);
       float chip=texture2D(uGrains,rockUV*2.4).b;
       float wear=(1.-smoothstep(.0,.049*chip+.006,min(edge.x,edge.y)))*smoothstep(.36,.69,chip);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.51,.435,.34),.62*wear);`:''}
       if(uFrost>0.){
        vec3 powder=texture2D(uGrains,rockUV*.87).rgb;
        float facing=${leafy?'abs(up)':'up'};
        float coat=smoothstep(.23,.63,facing+.69*(powder.g-.5)+.24*(powder.b-.5)-.25*(1.-uFrost))*uFrost;
        ${m.userData.street?`coat*=.054+.13*powder.r+${m.map?'.68*smoothstep(.32,.49,abs(vPanel.y-.5)+.06*(powder.g-.5))':'0.'};`:''}
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.805,.892,.985)*(.93+.14*powder.b),coat);
       }
      }`);
    };
    m.needsUpdate=true;
   }
  });
 }
 const frost={value:0},bounce=new THREE.PointLight('#84d7e0',0,17);
 land.add(bounce);
 function setScene(s){wake.clear();tidal=app.state().design.tree==='mangrove'&&s.place==='lake';const painted=s.painted||'',pl0=siteFor(s),pl=painted?{ground:pl0.ground,grass:0,dry:pl0.dry,painted:true}:pl0,weatherSky=climateFor(s),sc=pl.biome==='reef'?{...weatherSky,top:'#1e7488',horizon:'#174865',light:'#ace7ef',dir:[.38,.91,-.17],cloud:0,hemi:s.time==='night'?.55:.94,stars:0,fall:null}:
   pl.biome==='moon'?{...weatherSky,top:'#040616',horizon:'#181b30',cloud:0,stars:1.3,fall:null}:pl.cave?{...weatherSky,top:'#363346',horizon:'#5c586a',cloud:0,light:'#d0edff',sunI:2.3,hemi:.94,amb:'#b0aed0',dir:[.03,1,.08],dim:.54,fall:null,fire:false,hard:false,stars:0}:
   pl.cosmic?{...weatherSky,top:'#190f3d',horizon:weatherSky.stars?'#906384':'#ffbb9c',cloud:.12,stars:1.45,light:'#ffe1c3',dir:[.67,.43,.58],sunI:3.45,hemi:1.67}:s.style==='anime'&&s.time==='night'?{...weatherSky}:weatherSky,season=s.season,snowy=sc.fall==='snow'?1:pl.polar?.66:0,sea=!!pl.sea,isle=pl.isle||0;env={...env,key:sceneKey(s),variant:s.variant,set:s.set||[],painted,place:s.place,architecture:s.architecture||(/europe|paris|london|berlin|prague|vienna|amsterdam|rome|欧洲|巴黎|伦敦|柏林|布拉格|维也纳/i.test(s.picture||'')?'european':'contemporary'),picture:s.picture||'',season,sky:s.sky,sc,pl,snowy,flash:0};
  // Damp materials darken in rain. High thin cloud drifts independently of the
  // baked sky. Keep the sun aligned with its panorama and the water reflection.
  if(pl.cave){
   if(s.time==='night'){sc.sunI*=.36;sc.hemi*=.66;sc.light='#91b6fc';}
   if(s.time==='golden'||s.time==='dawn')sc.light=s.time==='dawn'?'#ffccc1':'#ffb876';
   if(pl.interior){sc.sunI*=.5;sc.amb=s.variant==='tomb'?'#ce9975':'#fff1b8';}
   if(s.variant==='backrooms')Object.assign(sc,{hemi:1.86,dim:.93,light:'#fff6d2',horizon:'#b59f56',top:'#ac9857'});
  }
  if(s.style==='anime'&&s.time==='night'){
   sc.hemi=Math.max(1.15,sc.hemi);
   sc.haze=Math.max(.41,sc.haze);
  }
  const climate=seeded(storyKey+'-weather');
  surfaceShift.value.set(climate(),climate());if(!snowy||calm||snowy<1)frost.value=snowy;
  else if(frost.value<.65)frost.value=.65;
  moss.value=pl.id==='volcano'||pl.dry||pl.cosmic||pl.polar||pl.interior||pl.biome==='moon'?0:pl.stream||pl.trees?.87:.35;wetSurface.value=sc.fall==='rain'?1:s.weather==='mist'?.37:0;
  K.uDrift.value.copy(surfaceShift.value);
  // Sky and light.
  K.uTop.value.set(sc.top);horizon.set(sc.horizon);scene.fog.color.copy(horizon);K.uSun.value.set(sc.sun);sunDir.set(...sc.dir).normalize();K.uCloud.value=sc.cloud;K.uCloudCol.value.set(sc.cloudCol);K.uStars.value=sc.stars||0;K.uDisc.value=sc.disc?1:.55;
  rim.intensity=sc.stars?1.25:0;sun.color.set(sc.light);sun.intensity=sc.sunI;hemi.intensity=sc.hemi;hemi.color.set(sc.stars?'#8fa3d6':sc.amb||'#f8f5ec');hemi.groundColor.set(sc.stars?'#5a6688':'#8a977a');for(const m of [ground.material,islet.material])m.normalScale.setScalar(sc.stars?.35:1);renderer.toneMappingExposure=sc.exp;env.haze=sc.haze;
  // Ground, grass and rocks.
  const groundCol=new THREE.Color(pl.ground),open=new THREE.Color(PLACE.meadow.ground);for(const c of pl.built||pl.urban?[open]:[groundCol])if(!pl.dry&&!pl.cave&&!pl.barren){if(season==='spring')c.lerp(new THREE.Color('#8fa56f'),.6);if(season==='autumn')c.lerp(new THREE.Color('#a39a6a'),.6);}if(snowy)for(const c of [groundCol,open])c.lerp(new THREE.Color('#eef1f1'),snowy===1?.94:snowy);
  ground.visible=!isle&&!pl.roof&&!pl.urban;ground.position.z=sea?72:0;env.ground=snowy===1?'snow':pl.built||pl.urban||pl.id==='greenhouse'?'paving':pl.dry||pl.biome==='sand'||['atoll','salt','zen'].includes(pl.id)?'sand':s.place==='mountain'||pl.cave||pl.cosmic||['stone','moon'].includes(pl.biome)?'rock':'earth';{const bright=groundCol.clone().multiplyScalar(sc.stars?.5:sc.dim<.8?.95:1.18);ground.material.color.copy(bright);}inset.material.color.set(snowy===1?'#eef1f1':C.inset);
  env.frozen=!pl.acid&&(season==='winter'||sc.fall==='snow')&&!!(isle||sea||pl.stream||pl.water||pl.cliffFalls);
  W.uIce.value=+env.frozen;
  env.pl=pl;env.rolling=!!(pl.far&&!isle&&!pl.built&&!pl.urban&&!painted&&(!pl.dry||pl.sea));
  // Establish the current road plan before testing the space for props.
  const districtKey=pl.urban?pl.urban+':'+env.architecture+':'+env.variant:'';if(districtKey!==settlementKey){if(settlement){land.remove(settlement.g);settlement.dispose();settlement=null;}settlementKey=districtKey;if(districtKey){settlement=buildSettlement(pl.urban,env.architecture,{hazed,seeded,glowTex,groundTextures:GT,compact,variant:env.variant});settlement.g.position.y=GROUND_Y;land.add(settlement.g);}}
  env.mapRadius=80;env.nearHeight=env.outerHeight=null;
  if(!painted&&pl.far)horizonLine(pl.far,pl.farCol,sc,season,sea,!!isle,groundCol);else terrainHeight=()=>0;env.originalHeight=terrainHeight;env.terrainColor=groundCol.clone().multiplyScalar(1.12);placeSet();const clear=(x,z)=>{
   if(s.variant==='mine'&&nature.mineReserve(x,z,.54))return false;
   if(s.place==='waste'&&Math.abs(z)<1.6&&x< -2&&x> -9||
    s.place==='volcano'&&Math.abs(z-6.45)<1.6&&Math.abs(x-nature.vent.path(6.45))<3.7)return false;
   if(s.place==='liminal'&&s.variant==='highway'&&Math.abs(x+6)<3.28)return false;
   if(pl.cliffFalls&&x<lipX(z)&&x>-14&&Math.abs(z+4)<2.5)return false;
   return !landmarks.covers(x,z)&&(!stageSet||!stageSet.covers(x,z));
  };
  // The islet, and the ground's texture.
  islet.visible=!!isle||env.rolling;
  if(islet.visible){islet.geometry.dispose();islet.geometry=new THREE.BufferGeometry();}
  if(isle)buildIsle(isle,groundCol.clone().multiplyScalar(1.18),snowy);
  if(env.rolling){ground.visible=false;buildTerrain(env.terrainColor,pl);}
  landmarks.build(s,setGroundAt,seeded('landmarks:'+s.place+':'+s.variant));
  const onLand0=isle?(x,z)=>Math.hypot(x,z)<isleR(Math.atan2(z,x),isle)*SHORE-.3:sea?(x,z)=>setGroundAt(x,z).height>0:()=>true,onLand=(x,z)=>onLand0(x,z)&&(!env.rolling||setGroundAt(x,z).land)&&inlet(Math.hypot(x,z),z)>-.04&&clear(x,z),tones=pl.cosmic?['#59b7ab','#85dcdf','#ab7bdf']:pl.cave?['#476150','#668572']:snowy===1?TURF.winter:pl.dry?TURF.dry:TURF[season]||TURF.summer;env.lawn=pl.urban?0:painted?.2:snowy===1?.3:pl.dry?.25:pl.built?.55:1;
  env.sow=[painted||pl.urban?0:pl.dry?Math.max(pl.grass,.1):pl.grass*(tidal?.37:snowy===1?.2:season==='autumn'?.85:1),tones,onLand,isle?isle*.8:pl.built?5.6:painted?6.5:env.rolling?23:12.5,tidal||!!pl.dry||snowy===1||!!pl.built];env.groundCoverDirty=true;grassMat.color.set(sc.stars?'#c9d4f0':sc.dim<.6?'#b4c2ba':sc.dim<.8?'#cfd8d2':'#ffffff');canopyMat.color.set(sc.stars?'#ffffff':sc.dim<.6?'#d0d8d3':sc.dim<.8?'#e4e9e5':'#ffffff');env.tint=sc.dim<.8;
  {const rand=seeded('rocks:'+s.place+storyKey),tone=new THREE.Color(pl.rock||'#888');let k=0;for(let i=0;i<(pl.rocks||0);i++){const r=isle?isle*(SHORE-.12)+rand()*isle*.1:2.4+rand()**1.3*13,a=rand()*6.28,x=Math.cos(a)*r,z=Math.sin(a)*r,sz=(.12+rand()**2*.55)*(isle?.6:1);if(!onLand(x,z))continue;
    e.set(rand()*.5,rand()*6.28,rand()*.5);m4.compose(new THREE.Vector3(x,GROUND_Y+setGroundAt(x,z).height+sz*.12,z),q.setFromEuler(e),new THREE.Vector3(sz*(.8+rand()*.7),sz*(.5+rand()*.5),sz*(.8+rand()*.6)));rocks.setMatrixAt(k,m4);rocks.setColorAt(k,col.copy(tone).multiplyScalar(.8+rand()*.35).lerp(new THREE.Color('#f2f4f4'),snowy===1?.45:0));k++;}
   rocks.count=k;rocks.instanceMatrix.needsUpdate=true;if(rocks.instanceColor)rocks.instanceColor.needsUpdate=true;}
  dressGround();populate(pl,season,snowy,clear);
  contacts.clear();
  habitat.build(painted?'':s.place,storyKey,s.time==='night'||!!sc.stars,setGroundAt,clear,s);
  env.groundDetails={place:painted?'':s.place,season,variant:s.variant,soil:setGroundAt,clearance:clear,
   key:storyKey,snow:snowy};
  // Plant after rebuild measures the actual trunk and pot.
  // Water and the far ground.
  water.visible=!!(isle||sea||pl.stream||pl.cliffFalls||pl.water);W.uMirror.value=water.visible?(isle?1:sea?.5:pl.acid?.53:.86):0;W.uWave.value=sea?1.5:sc.hard?1.4:sc.fall==='rain'?1:.5;W.uDim.value=sc.dim;
  // Reflected skylight from the nearest bank, attenuated at night.
  W.uAcid.value=pl.acid?1:0;
  W.uFlow.value=env.frozen?0:pl.acid?.72:pl.stream||pl.cliffFalls?1:0;
  bounce.position.set(pl.stream?channel(0):isle?isle+1.2:sea?7:4.2,GROUND_Y+2.45,sea?-5.5:1.2);
  bounce.color.set(s.place==='waste'?'#aaff38':'#8ad4ed').lerp(horizon,.29);
  bounce.intensity=water.visible?sc.dim*sc.sunI*(env.frozen?1.4:2.3):0;
  W.uDeep.value.set(s.place==='waste'?'#719f2e':pl.id==='atoll'?'#26b8b9':sea?'#2f7f8c':'#3a5f6a');if(snowy===1&&isle)W.uDeep.value.set('#6f858c');W.uSky.value.set(sc.top).lerp(horizon,sea?.1:.25);W.uHorizon.value.copy(horizon);
  far.visible=!painted&&!!pl.far;
  backdrop.visible=false;floor.visible=!!painted;if(painted)ground.visible=false;
  fire.visible=!pl.stream&&!isle&&!!sc.fire&&!pl.id&&!pl.roof&&!pl.barren&&!pl.built&&!pl.urban&&!painted&&!env.set.length;yard.visible=!!pl.built;if(pl.built){yardKit||(yardKit=buildYard());yardKit.dress(sc,snowy,open.clone().multiplyScalar(sc.stars?.5:sc.dim<.8?.95:1.18));}if(settlement){settlement.g.visible=!painted;settlement.dress(sc,snowy);}scene.environmentIntensity=.3;
  // What comes down: rain or snow from the sky, else leaves in autumn and petals in spring (their colours are the tree's own, set when it is built).
  const fall=pl.cave||['moon','reef'].includes(pl.biome)?null:sc.fall||(season==='autumn'?'leaves':season==='spring'?'petals':null);env.fall=fall;falling.visible=!!fall&&!calm;
  if(fall==='rain'){Object.assign(env,{n:sc.hard?1700:1000});A.uKind.value=2;A.uFall.value=sc.hard?13:10;A.uSize.value=sc.hard?150:120;A.uOpacity.value=sc.hard?.5:.36;}
  else if(fall==='sand'){env.n=1660;A.uKind.value=1;A.uFall.value=1.55;A.uSize.value=46;A.uOpacity.value=.52;}
  else if(fall==='snow'){env.n=1200;A.uKind.value=1;A.uFall.value=.9;A.uSize.value=30;A.uOpacity.value=.9;}
  else if(fall){env.n=fall==='leaves'?70:110;A.uKind.value=0;A.uFall.value=fall==='leaves'?.6:.42;A.uSize.value=fall==='leaves'?64:40;A.uOpacity.value=1;}
  falling.geometry.instanceCount=fall?Math.min(env.n,compact?700:1700):0;
  scene.environment=null;K.uHasSky.value=0;hazeU.uHaze.value.copy(horizon);W.uSunCol.value.set(sc.light).multiplyScalar(sc.stars?.5:sc.sunI/2.6*(sc.cloud>=.9?.15:1));hazeU.uHazeFar.value=45+255*sc.haze;
  if(painted)backdropFor(painted,k=>{if(env.sc!==sc||env.painted!==painted)return;BD.tMap.value=k.tex;BD.uHorizon.value=k.horizonAt;backdrop.visible=true;horizon.copy(k.horizon);hazeU.uHaze.value.copy(k.horizon);scene.fog.color.copy(k.horizon);scene.environment=k.env;scene.environmentIntensity=sc.stars?1.2:.6;
   hemi.color.copy(k.top).lerp(new THREE.Color('#ffffff'),.45);hemi.groundColor.copy(k.ground);
   // At night the moon would light the tree from behind and leave it a shadow on a dark picture, so the tree is lit from the front, in the colour of the picture's own lights.
   if(sc.stars){sunDir.set(-.5,.5,.72).normalize();sun.color.copy(k.horizon).lerp(new THREE.Color('#ffe6c4'),.6);sun.intensity=3.6;hemi.intensity=2.6;hemi.color.lerp(new THREE.Color('#ffffff'),.5);}});
  else if(sc===SKY[s.sky]&&!pl.cave&&!pl.cosmic&&!['moon','reef'].includes(pl.biome))skyFor(s.sky,k=>{if(env.sc!==sc||env.sky!==s.sky||env.painted||env.pl.cave||env.pl.cosmic||['moon','reef'].includes(env.pl.biome))return;K.tSky.value=k.tex;K.uHasSky.value=1;K.uCloud.value=0;K.uStars.value=sc.stars?.6:0;horizon.copy(k.horizon);hazeU.uHaze.value.copy(k.horizon).lerp(k.low,.35);scene.fog.color.copy(hazeU.uHaze.value);W.uSky.value.copy(k.top).lerp(horizon,.25);W.uHorizon.value.copy(horizon);scene.environment=k.env;scene.environmentIntensity=sc.stars?1.6:.55;});
  wildlife.build(s,storyKey,setGroundAt,clear,()=>collectWalkShapes(THREE,land,22),env.frozen);
  S.uColor.value.set(sc.stars?'#8c9cc0':sc.dim<.8?'#c9d2d6':C.streak);}
 // Canopy: the living tree around the printed limbs. Boughs and twigs sprout from every limb and carry instanced leaves,
 // blossom and fruit, swaying in the same wind as the limbs. Each moment grows in its own way: sorrow weeps, failure is nearly
 // bare, conflict keeps a few rust leaves, hope is pale new growth. The canopy is not printed, so Build mode shows the bare limbs.
 const F={uCur:{value:1e9},uFoliage:{value:1},uPlay:{value:-1},uPulse:{value:0},uSunV:{value:new THREE.Vector3(0,1,0)},uThru:{value:0}};
 const SWAY=`attribute vec4 aLeaf;uniform float uCur,uFoliage,uPlay,uPulse;varying float vTip,vOn;
vec3 spin(vec3 p,vec3 k,float a){return mix(dot(k,p)*k,p,cos(a))+cross(k,p)*sin(a);}`;
 // aLeaf: x = time at which it unfolds as the tree grows, y = phase, z = the moment (depth) it belongs to, w = how much it flutters.
 function swaying(material){material.onBeforeCompile=shader=>{Object.assign(shader.uniforms,U,F);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+BEND_GLSL+'\n'+SWAY).replace('#include <begin_vertex>',`#include <begin_vertex>
float on=1.-step(.5,abs(aLeaf.z-uPlay)),amp=aLeaf.w*(.08+.5*uTurb+.3*on*uPulse);
transformed=spin(transformed,vec3(0.,1.,0.),sin(uTime*(3.4+aLeaf.y*.6)+aLeaf.y*6.28)*amp);
transformed=spin(transformed,vec3(1.,0.,0.),sin(uTime*2.6+aLeaf.y*4.)*amp*.5);
vTip=position.y;vOn=on*uPulse;
float unfurl=smoothstep(0.,.28,uCur-aLeaf.x);
transformed.x*=.16+.84*unfurl;
transformed*=unfurl*uFoliage;`).replace('#include <project_vertex>',`vec4 mvPosition=vec4(transformed,1.);
#ifdef USE_INSTANCING
mvPosition=instanceMatrix*mvPosition;mvPosition.xyz+=bendOffset(aS,instanceMatrix[3].xyz);
#endif
mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`);
  if(shader.fragmentShader.includes('#include <color_fragment>'))shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vTip,vOn;uniform vec3 uSunV;uniform float uThru;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(.72,1.12,clamp(vTip,-.4,1.));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.16+vec3(.1,.08,0.),vOn);\n#ifdef USE_MAP\n/* looking toward the sun, light comes through the leaves */diffuseColor.rgb+=diffuseColor.rgb*vec3(1.,.9,.3)*pow(max(dot(-normalize(vViewPosition),uSunV),0.),2.5)*uThru;\n#endif');
  // Diffuse skylight passes through the blade even in its own shadow.
  if(material.isMeshStandardMaterial)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`float through=pow(max(dot(-normalize(vViewPosition),uSunV),0.),3.)*(.32+.68*abs(dot(normal,uSunV)));
outgoingLight+=diffuseColor.rgb*((.075+.14*uThru)*(gl_FrontFacing?.82:1.)+vec3(1.,.86,.38)*through*.75*uThru);
#include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>'life-tree-sway-'+material.type;return material;}
 const merge=list=>{const parts=list.map(g=>g.index?g.toNonIndexed():g),g=new THREE.BufferGeometry();for(const name of ['position','normal','color']){if(!parts[0].attributes[name])continue;const size=parts[0].attributes[name].itemSize,all=new Float32Array(parts.reduce((s,q)=>s+q.attributes[name].array.length,0));let at=0;for(const q of parts){all.set(q.attributes[name].array,at);at+=q.attributes[name].array.length;}g.setAttribute(name,new THREE.BufferAttribute(all,size));}return g;};
 const paint=(g,r,gr,b)=>{const n=g.attributes.position.count,c=new Float32Array(n*3);for(let i=0;i<n;i++)c.set([r,gr,b],i*3);g.setAttribute('color',new THREE.BufferAttribute(c,3));return g;};
 // A blossom, 1 across, opening along +Y: five cupped petals and a pollen heart.
 const blossomGeo=blossomShape(THREE);
 // Fruit hangs below its stem (the origin). The body takes the fruit's own colour; a stalk, calyx or cap is painted darker.
 const white=g=>paint(g,1,1,1),FRUITS={
  round:merge([white(new THREE.SphereGeometry(1,14,10).scale(1,.92,1).translate(0,-1,0)),paint(new THREE.CylinderGeometry(.05,.05,.5,5).translate(0,-.05,0),.3,.22,.12)]),
  squat:merge([white(new THREE.SphereGeometry(1,14,10).scale(1.1,.8,1.1).translate(0,-.85,0)),...Array.from({length:4},(_,k)=>paint(new THREE.SphereGeometry(.5,6,4).scale(.9,.14,.5).translate(.42,-.1,0).rotateY(k*Math.PI/2),.3,.42,.2))]),
  cone:merge([white(new THREE.SphereGeometry(1,9,7).scale(.52,1.15,.52).translate(0,-1.2,0)),...Array.from({length:3},(_,k)=>paint(new THREE.TorusGeometry(.5-.1*k,.07,4,9).rotateX(Math.PI/2).translate(0,-.75-.42*k,0),.62,.5,.38))]),
  acorn:merge([white(new THREE.SphereGeometry(1,10,8).scale(.62,.95,.62).translate(0,-1.15,0)),paint(new THREE.SphereGeometry(.72,10,6,0,6.3,0,1.6).scale(1,.75,1).translate(0,-.6,0),.55,.42,.28)]),
  catkin:white(new THREE.CylinderGeometry(.17,.1,3.2,6).translate(0,-1.7,0)),
  pair:merge([white(new THREE.SphereGeometry(.8,12,9).translate(-.75,-3,0)),white(new THREE.SphereGeometry(.8,12,9).translate(.7,-3.4,0)),paint(new THREE.CylinderGeometry(.045,.045,2.4,4).translate(0,-1.2,0).rotateZ(-.3),.45,.5,.22),paint(new THREE.CylinderGeometry(.045,.045,2.8,4).translate(0,-1.4,0).rotateZ(.24),.45,.5,.22)])};
 const canopyMat=swaying(new THREE.MeshStandardMaterial({side:THREE.DoubleSide,vertexColors:true,roughness:.62,bumpScale:.012})),blossomMat=swaying(new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true})),appleMat=swaying(new THREE.MeshPhysicalMaterial({roughness:.36,clearcoat:.6,clearcoatRoughness:.3,vertexColors:true})),canopyDepth=swaying(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide}));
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
  juniper:{size:.86,tuft:5,tints:['#45705d','#59836f','#7c9e8a'],bark:'#745447',girth:1.15,reach:1.12,lift:.11,dens:1.33,crown:'pads',aim:'flat',tiers:3,blossom:['#eee1bf'],fruit:['#545678'],fruitSize:.5,fruiting:.17},
  sequoia:{size:1.15,tuft:5,tints:['#256047','#497454','#6c9058'],bark:'#924d36',barkMix:.94,girth:1.68,reach:1.05,lift:.19,dens:1.6,crown:'spire',tiers:5,blossom:['#dfbe72'],fruit:['#864d25'],fruitSize:1,fruiting:.14,fruitShape:'cone'},
  cypress:{size:.83,tuft:6,tints:['#234c38','#2e6146','#407a54'],bark:'#62493e',girth:.89,reach:.67,lift:.85,dens:1.66,crown:'column',aim:'up',tiers:5,blossom:['#ded689'],fruit:['#967b58'],fruitSize:.77,fruiting:.12},
  baobab:{size:1.45,tuft:2,tints:['#73983a','#839b37','#596c35'],bark:'#958270',barkTex:'band',girth:2.28,reach:1.06,lift:.54,dens:.64,crown:'parasol',aim:'up',blossom:['#fff3d6'],fruit:['#ad8942'],fruitSize:1.62,fruitShape:'catkin',fruiting:.27},
  banyan:{size:1.21,tuft:2,tints:['#316949','#73994e','#487732'],bark:'#826453',girth:1.48,reach:1.27,lift:.11,dens:1.35,crown:'broad',aim:'flat',aerial:true,blossom:['#e0dda0'],fruit:['#b13f39'],fruitSize:.55,fruiting:.15},
  palm:{size:2.14,tuft:1,tints:['#479550','#69a444','#337641'],bark:'#897052',barkTex:'band',girth:.85,reach:1,lift:-.32,dens:.9,crown:'palm',blossom:['#efdfa3'],fruit:['#8c6d3d'],fruitSize:2.26,fruiting:.26},
  olive:{size:.82,tuft:3,tints:['#72935e','#a4b397','#72866e'],bark:'#79644c',girth:1.37,reach:1.09,lift:.4,dens:.92,crown:'spreading',aim:'arch',blossom:['#fbf2de'],fruit:['#697231','#563952'],fruitSize:.68,fruiting:.36},
  magnolia:{size:1.45,tuft:2,tints:['#457154','#609061','#225d3e'],bark:'#7e685a',barkTex:'band',reach:1.08,lift:.43,dens:1,crown:'oval',blossom:['#fffdf2','#f8dbe6'],flowering:.7,bloomSize:2,cluster:3,fruit:['#c66341'],fruitShape:'cone',fruitSize:1.1},
  jacaranda:{size:.74,tuft:4,tints:['#548755','#72954f'],bark:'#645047',reach:1.05,lift:.22,dens:1.1,crown:'broad',aim:'arch',blossom:['#ae91f4','#8371d6','#cbafff'],flowering:.96,cluster:5,bloomSize:1.45,fruit:['#945a36'],fruitSize:.86},
  lemon:{size:1.01,tuft:2,tints:['#488c43','#367438','#789838'],bark:'#75563b',reach:1.03,lift:.12,dens:1.26,crown:'round',blossom:['#fff7ea'],flowering:.25,fruit:['#ffd83b','#f7ef46'],fruitSize:1.69,fruiting:.67},
  tideglass:{size:1.6,tuft:2,tints:['#54dcd4','#77dcbe','#459ca9','#4766a4'],bark:'#41626e',barkTex:'band',barkMix:.82,girth:.86,reach:1.19,lift:.46,dens:1.1,crown:'pads',tiers:5,blossom:['#ffafb6','#ef6c88'],flowering:.5,cluster:4,fruit:['#ddf7ed','#a5f9f4'],fruitSize:1.92,fruiting:.3,mood:.13},
  ember:{size:1.1,tuft:2,tints:['#c95325','#a12718','#f88a37','#783536'],bark:'#281f25',barkTex:'plate',barkMix:.99,girth:1.52,reach:1.03,lift:.1,dens:.83,crown:'broad',aim:'arch',blossom:['#ffb34a','#f9531c'],flowering:.34,cluster:3,fruit:['#ffab30','#f67224'],fruitShape:'cone',fruitSize:2.1,fruiting:.48,mood:.18},
  litmus:{size:1.72,tuft:2,tints:['#2fa181','#679727','#bad461','#18c8ac','#589737'],bark:'#30283e',barkTex:'plate',barkMix:.98,girth:1.24,reach:1.06,lift:.2,dens:1.08,crown:'pads',aim:'arch',tiers:4,pendent:true,blossom:['#ff695f','#f2988c'],flowering:.21,cluster:3,fruit:['#dbff8d','#bbff12'],fruitShape:'cone',fruitSize:2.66,fruiting:.43,mood:.23},
  alien:{size:1.38,tuft:3,tints:['#49dfd6','#64efff','#9067ee','#dca1ff'],bark:'#513069',barkMix:.96,barkTex:'band',reach:1.12,lift:.31,dens:1.12,crown:'helix',tiers:3,blossom:['#f6d8ff','#d9fffc'],flowering:.44,cluster:3,fruit:['#e0fa89','#fed3ff'],fruitShape:'cone',fruitSize:1.55,fruiting:.26,mood:.19},
  apple:{size:1.15,tuft:2,tints:['#5f9448','#76a857','#4f8540','#6b9d4f'],bark:'#6b5a4c',reach:1,lift:.05,dens:1.05,crown:'round',blossom:['#fbe6e8','#f6cdd3','#fff3f0','#f3b9c4'],flowering:.12,fruit:['#c8372d','#d6492f','#b52b2b','#dd6a3a'],fruitSize:1.9,fruiting:.3},
  oak:{size:1.6,tuft:2,tints:['#3f6f38','#4b7a3f','#356232','#587f45'],bark:'#463c33',barkMix:.82,girth:1.3,reach:1,lift:.08,dens:1.2,crown:'broad',aim:'flat',blossom:['#dfe6a8','#cfd98f'],fruit:['#8a6a3c','#9a7a48','#7a5c34'],fruitSize:.55,fruiting:.14,fruitShape:'acorn',mood:.6},
  willow:{size:1.15,leaves:1.1,tints:['#a3bf62','#b4cc72','#93b257','#c2d684'],bark:'#6a6052',girth:1.1,reach:1,lift:-.5,dens:1.05,crown:'weeping',aim:'arch',weep:1,blossom:['#e6e9b0','#d7dea0'],fruit:['#b9c27a'],fruitSize:.5,mood:.55},
  cherry:{size:.8,leaves:.3,tints:['#b98a5a','#a9774e','#c79b68','#8fa35c'],bark:'#6b3a36',barkMix:.88,barkTex:'band',girth:.95,reach:1,lift:-.12,dens:1.15,crown:'spreading',aim:'arch',blossom:['#f9c9d6','#f4aec3','#fde3ea','#ee9bb5','#fff0f4'],flowering:.95,cluster:3,bloomSize:1.3,fruit:['#b3263a','#c4354a','#9c1f33'],fruitSize:.5,fruitShape:'pair',mood:.3},
  maple:{size:1.35,leaves:1.1,tints:['#c8402c','#dd6a2a','#e89a2e','#b3301f','#d4551f','#efb73a'],bark:'#5e5148',girth:1.05,reach:.95,lift:.12,dens:1.15,crown:'round',blossom:['#e9d27a'],fruit:['#b5653a'],fruitSize:.5,mood:.3},
  ginkgo:{size:1.1,leaves:1.15,tints:['#f0c93a','#e6bb2e','#f6d95a','#d9b83a','#e9d24a'],bark:'#8a8073',barkMix:.75,reach:1,lift:.3,dens:1.15,crown:'upright',aim:'up',blossom:['#f0e9a8'],fruit:['#e8c96a','#d4b455'],fruitSize:.45,fruiting:.05,mood:.3},
  persimmon:{size:1.1,leaves:.6,tints:['#c9612a','#b8472a','#d98a2e','#8f7a2e'],bark:'#30261d',barkMix:.9,girth:1.05,reach:.92,lift:.08,dens:1,crown:'round',blossom:['#f6ecc9','#efe2b0'],fruit:['#f08a24','#f59a2e','#e87a1c','#f6a53c'],fruitSize:2.1,fruiting:.1,fruitShape:'squat',mood:.4},
  pine:{size:1.05,tuft:4,tints:['#2f5d45','#3a6b4e','#27523f','#44755a'],bark:'#8a5a3e',barkMix:.82,barkTex:'plate',reach:1,lift:-.06,dens:1.5,crown:'conical',aim:'flat',crowd:1.8,blossom:['#d9c07a'],fruit:['#7a5636','#6a4a2e','#8a6644'],fruitSize:.8,fruiting:.22,fruitShape:'cone',mood:.45},
  spruce:{size:1.18,tuft:5,tints:['#244e42','#337065','#538365','#82a07a'],bark:'#514334',barkTex:'plate',reach:.91,lift:-.19,dens:1.45,crown:'spire',aim:'flat',crowd:2.1,tiers:5,blossom:['#b88957'],fruit:['#87502c'],fruitSize:1.35,fruitShape:'cone',fruiting:.25},
  cedar:{size:1.18,tuft:4,tints:['#375844','#3d6959','#719179'],bark:'#594439',girth:1.26,reach:1,lift:.05,dens:1.4,crown:'cedar',aim:'flat',tiers:4,blossom:['#bc996e'],fruit:['#86613d'],fruitSize:1.1,fruitShape:'cone',fruiting:.16},
  acacia:{size:.68,tuft:3,tints:['#7c903d','#a2ab4f','#566d35'],bark:'#554335',reach:1.05,lift:.07,dens:1.55,crown:'parasol',aim:'flat',crowd:1.4,blossom:['#f6c34d','#ffdd88'],flowering:.17,fruit:['#bb8550'],fruitSize:1,fruitShape:'catkin'},
  jungle:{size:1.55,tuft:2,tints:['#215838','#367646','#6f9c41','#98b149'],bark:'#504535',girth:1.32,reach:1,lift:.14,dens:1.3,crown:'emergent',aim:'arch',vines:true,blossom:['#f78146','#ffce79'],flowering:.12,fruit:['#c57e24'],fruitSize:1.34,fruiting:.09},
  mangrove:{size:1.02,tuft:2,tints:['#417431','#789741','#528432'],bark:'#654c39',girth:.99,reach:1.21,lift:.08,dens:1.18,crown:'spreading',aim:'flat',blossom:['#fff3c8'],fruit:['#90a153'],fruitShape:'catkin',fruitSize:1.4,fruiting:.22},
  birch:{size:.7,leaves:.85,tints:['#a9cf5e','#bcd96a','#98c254','#dcd75a','#e9e06a'],bark:'#f3f0e8',barkMix:.95,barkTex:'band',girth:.72,reach:1,lift:.3,dens:1,crown:'oval',aim:'up',pendent:.75,blossom:['#dcd88f'],fruit:['#c9c06a','#b8a85a'],fruitSize:.5,fruiting:.2,fruitShape:'catkin',mood:.6}}).map(([k,v])=>[k,{...KIND,...v}]));
 // The seasons on the tree. Summer is each kind as it is known. In spring the leaves are new and pale and every kind that flowers is in blossom. In autumn each kind turns its own colour and thins;
 // in winter the boughs are bare but for a few brown leaves (a persimmon keeps some fruit), and a pine stays green under frost.
 const AUTUMN={apple:['#d9a33a','#c9772e','#b9a04a','#a85a2a'],oak:['#9a5a2c','#b0703a','#7d4a26','#c08a3e'],willow:['#d9c24a','#c9b040','#e2cf62','#b9a53a'],cherry:['#d2452c','#e0702e','#b8321f','#e8a03a'],maple:['#c8402c','#b3301f','#dd6a2a','#9c2a1c','#e89a2e'],ginkgo:['#f0c93a','#e6bb2e','#f6d95a','#d9b83a'],persimmon:['#c9612a','#b8472a','#d98a2e'],birch:['#e9c93a','#f0d655','#d9b030','#e2b83a']},shade=(list,to,k)=>list.map(c=>'#'+mix(c,to,k).getHexString());
 function seasonal(sp,kind,season){
  if(kind==='tideglass'||kind==='ember')return sp;
  const ever=['juniper','sequoia','cypress','palm','banyan','olive','lemon','litmus','alien','pine','spruce','cedar','jungle','mangrove'].includes(kind);
  if(season==='spring')return {...sp,tints:ever?sp.tints:shade(sp.tints,'#bfe07c',.4),leaves:sp.leaves*(ever?1:.8),flowering:ever?0:Math.max(sp.flowering,.55),cluster:Math.max(sp.cluster,2),fruiting:0};
  if(season==='autumn')return ever?sp:{...sp,tints:AUTUMN[kind]||sp.tints,leaves:sp.leaves*(kind==='persimmon'?.5:kind==='ginkgo'?.85:.62),flowering:0,fruiting:Math.min(.6,sp.fruiting*1.4),mood:sp.mood*.6};
  if(season==='winter')return ever?{...sp,tints:shade(sp.tints,'#e4ecea',.24),fruiting:sp.fruiting*.6}:{...sp,tints:['#8a6a45','#7a5a3a','#9a7a52'],leaves:sp.leaves*.07,flowering:0,fruiting:kind==='persimmon'?.07:0,mood:.2};
  return sp;}
 // The outline of each crown: its radius, as a share of the crown's height, at each height from the foot (0) to the top (1). Boughs grow from the limbs out to this outline,
 // so the kind of tree is told by its silhouette: an oak's wide dome, a willow's hanging dome, a cherry's low spreading dome, a ginkgo's pyramid, a pine's cone, a birch's oval.
 const smooth=THREE.MathUtils.smoothstep,dome=(mid,half,r)=>t=>{const q=1-((t-mid)/half)**2;return q>0?r*Math.sqrt(q):0;},
  CROWN={pads:t=>.51*smooth(t,.09,.24)*(1-.68*smooth(t,.54,1))*(.6+.4*Math.cos(22*t)),column:dome(.52,.53,.21),palm:dome(.88,.2,.46),helix:t=>.54*smooth(t,.11,.34)*(1-smooth(t,.88,1.08))*(.74+.26*Math.sin(19*t)),spire:t=>t<.07?0:.32*Math.max(.025,1.01-t)**.76,cedar:t=>.49*smooth(t,.2,.38)*(1-.72*smooth(t,.53,1.01)),parasol:dome(.78,.24,.71),emergent:dome(.75,.34,.43),round:dome(.6,.44,.46),broad:dome(.6,.46,.62),weeping:dome(.66,.38,.54),spreading:dome(.66,.4,.58),upright:t=>.34*smooth(t,.1,.3)*(1-.72*smooth(t,.6,1.06)),conical:t=>t<.08?0:.4*Math.max(.03,1.04-t)**.85,oval:dome(.6,.43,.3)};
 // One folded blade per species, with a twisted tip, a curled margin and raised vein detail. Colour varies with height and sun exposure.
 // Vein patterns for the leaves (drawn by tools/blender-ground.py): feathered for most, fanned for maple and ginkgo, straight for willow and pine. One copy for each outline, set across the leaf's own width.
 const VEIN={star:'palmate',fan:'palmate',narrow:'parallel',needle:'parallel'},veinTex={},leafMaps=new Map();for(const k of ['pinnate','palmate','parallel'])texLoader.load(`vendor/ground/leaf-${k}.jpg`,x=>{x.colorSpace=THREE.SRGBColorSpace;veinTex[k]=x;built.layout=null;});
 const leafMap=name=>{const src=veinTex[VEIN[name]||'pinnate'];if(!src)return null;if(!leafMaps.has(name)){const half=Math.max(...(M.LEAVES[name]||M.LEAVES.oval).map(p=>Math.abs(p[0])))*1.04,x=src.clone();x.anisotropy=Math.min(8,maxAniso);x.repeat.set(.5/half,1);x.offset.set(.5,0);x.needsUpdate=true;leafMaps.set(name,x);}return leafMaps.get(name);};
 const leafGeos=new Map(),leafGeo=name=>{
  if(!leafGeos.has(name)){
   const g=leafBlade(THREE,name,M.LEAVES[name]||M.LEAVES.oval);
   shared.add(g);leafGeos.set(name,g);
  }
  return leafGeos.get(name);
 };
 // A printed spray as it will look on the tree: the same flat twigs, leaves, blossom and fruit that the kit exports, in one filament colour.
 const sprayGeos=new Map(),sprayGeo=kind=>{if(!sprayGeos.has(kind.name)){const S=M.spray(kind),parts=[],flat=g=>{g.deleteAttribute('uv');return g;},leaf=new THREE.Shape(M.LEAVES[S.leaf].map(([x,y])=>new THREE.Vector2(x,y)));
   for(const s of S.stems){const dx=s.b[0]-s.a[0],dy=s.b[1]-s.a[1],len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([s.a[0]+nx*s.r0,s.a[1]+ny*s.r0,0,s.a[0]-nx*s.r0,s.a[1]-ny*s.r0,0,s.b[0]+nx*s.r1,s.b[1]+ny*s.r1,0,s.a[0]-nx*s.r0,s.a[1]-ny*s.r0,0,s.b[0]-nx*s.r1,s.b[1]-ny*s.r1,0,s.b[0]+nx*s.r1,s.b[1]+ny*s.r1,0],3));g.computeVertexNormals();parts.push(g);}
   for(const f of S.leaves)parts.push(flat(new THREE.ShapeGeometry(leaf).scale(f.len,f.len,1).rotateZ(f.ang-Math.PI/2).translate(f.x,f.y,0)));
   for(const b of S.blooms){if(b.kind==='fruit')parts.push(flat(new THREE.CircleGeometry(b.r,20).translate(b.x,b.y,0)));else for(let k=0;k<5;k++)parts.push(flat(new THREE.CircleGeometry(b.r*.46,12).translate(b.x+Math.cos(k*1.2566)*b.r*.55,b.y+Math.sin(k*1.2566)*b.r*.55,0)));}
   parts.push(flat(new THREE.PlaneGeometry(S.shoulder.u1-S.shoulder.u0,S.shoulder.v1-S.shoulder.v0).translate((S.shoulder.u0+S.shoulder.u1)/2,(S.shoulder.v0+S.shoulder.v1)/2,0)));
   const g=merge(parts).scale(MM,MM,MM);for(const q of parts)q.dispose();shared.add(g);sprayGeos.set(kind.name,g);}return sprayGeos.get(kind.name);};
 const Zax=new THREE.Vector3(0,0,1),seeded=text=>{let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=Math.imul(h^h>>>15,2246822507);h=Math.imul(h^h>>>13,3266489909);return((h^=h>>>16)>>>0)/4294967296;};};
 const around=(d,angle,out)=>{const e1=new THREE.Vector3().crossVectors(d,Math.abs(d.z)<.9?Zax:UP).normalize(),e2=new THREE.Vector3().crossVectors(d,e1);return out.copy(e1).multiplyScalar(Math.cos(angle)).addScaledVector(e2,Math.sin(angle));};
 const branchBuffer=()=>({pos:[],nor:[],uv:[],s:[],idx:[]});
 function branchGeometry(buf){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(buf.pos,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(buf.nor,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(buf.uv,2));
  g.setAttribute('aS',new THREE.Float32BufferAttribute(buf.s,1));
  g.setIndex(buf.idx);
  return g;
 }
 // A bough or twig: a wandering, tapering limb written into one shared buffer per block. Returns its points, for twigs and leaves to sit on.
 function limb(buf,from,dir,len,r0,s0,segs,sides,lift,wander,rand,ceiling=Infinity){const pts=[],p=from.clone(),d=dir.clone().normalize(),e=new THREE.Vector3(),base=buf.pos.length/3,step=len/segs;
  // Transport the cross-section along the tangent to avoid twisting
  // the bark inside out when the twig bends past the reference axis.
  const across=around(d,0,new THREE.Vector3()),other=new THREE.Vector3();
  for(let i=0;i<=segs;i++){
   const k=i/segs,r=Math.max(.0022,r0*(1-k*.91)*(1+.39*(1-k)**8+.052*Math.sin(k*12+s0))),s=s0+len*k;
   pts.push({p:p.clone(),d:d.clone(),r,s});
   across.addScaledVector(d,-across.dot(d)).normalize();other.crossVectors(d,across);
   for(let j=0;j<=sides;j++){
    const a=j/sides*Math.PI*2;
    e.copy(across).multiplyScalar(Math.cos(a)).addScaledVector(other,Math.sin(a));
    buf.pos.push(p.x+e.x*r,p.y+e.y*r,p.z+e.z*r);
    buf.nor.push(e.x,e.y,e.z);buf.uv.push(s/.9,j/sides);buf.s.push(s);
   }
   if(i<segs){d.x+=(rand()-.5)*wander;d.y+=lift*step+(rand()-.5)*wander*.6;d.z+=(rand()-.5)*wander;
    // Near an umbrella's upper surface, growth goes sideways into light.
    // Limit the upward tangent progressively, before constructing the rings.
    if(Number.isFinite(ceiling)){
     const headroom=ceiling-p.y;
     d.y=Math.min(d.y,Math.max(-.12,headroom*.76)*Math.hypot(d.x,d.z));
    }
    d.normalize();p.addScaledVector(d,step);}}
  for(let i=0;i<segs;i++)for(let j=0;j<sides;j++){const a=base+i*(sides+1)+j,b=a+sides+1;buf.idx.push(a,a+1,b,a+1,b+1,b);}
  return pts;}
 // The tree: tapered bark limbs from the model's pipe-model girth, a clip ring in each event's colour at its joint,
 // and the same foliage, blossom, fruit, knots and scars as the plan view (app.look), moving with the wind.
 const tree=new THREE.Group();scene.add(tree);
 let ends=[],leaves=[],pickables=[],pickPoints=[],items=[],boughs=[],clipRings=[],built={layout:null,bore:0,wall:0,bare:false,kit:false,ids:new Set()},bounds=null,reveal=null;
 // Assembly guide (kit): every printed part is its own set of meshes, posed each frame from one number, the guide's position.
 let kitParts=new Map(),kitOff=new Map(),kitE=0,kitView='',frameBox=null,asm=0,capS=1;const GAP=.34,REACH=.9;
 const UP=new THREE.Vector3(0,1,0),gold=new THREE.Color('#e1b84a');
 function clean(points){const out=[];for(const p of points)if(!out.length||Math.hypot(p.x-out[out.length-1].x,p.y-out[out.length-1].y)>.1)out.push(p);return out;}
 function align(geo,at,dir){const q=new THREE.Quaternion().setFromUnitVectors(UP,dir.clone().normalize());return geo.applyMatrix4(new THREE.Matrix4().compose(at,q,new THREE.Vector3(1,1,1)));}
 function add(geo,material,id,depth){
  if(material.vertexColors&&!geo.attributes.color)paint(geo,1,1,1);
  const m=new THREE.Mesh(geo,material);m.castShadow=true;m.receiveShadow=true;m.customDepthMaterial=depth;m.userData.id=id;tree.add(m);pickables.push(m);return m;}
 // Tube of radius 1, then each ring scaled to the model's radius at that distance along the path.
 function taperTube(curve,segs,radial,radiusAt,len){const g=new THREE.TubeGeometry(curve,segs,1,radial,false),pos=g.attributes.position,uv=g.attributes.uv,c=new THREE.Vector3(),q=new THREE.Vector3();
  for(let i=0;i<=segs;i++){curve.getPointAt(i/segs,c);const r=radiusAt(i/segs);for(let j=0;j<=radial;j++){const k=i*(radial+1)+j;q.fromBufferAttribute(pos,k).sub(c).multiplyScalar(r).add(c);pos.setXYZ(k,q.x,q.y,q.z);uv.setXY(k,i/segs*len/90,j/radial*2);}}
  return g;}
 // The trunk flares into the base and five roots spread over it.
 function rebuildBase(rr,bare,form,floorY,planted,kind){roots.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(o.material!==rootMat)o.material.dispose();}});roots.clear();const top=BASE_Y+.05,R=rr*MM;
  baseDisc.scale.set(Math.max(1,rr*3.4/45),1,Math.max(1,rr*3.4/45));stem.scale.set(R,-top,R);stem.position.y=top/2;
  env.trunkRadius=Math.max(.32,Math.min(1.15,R*1.19+.24));
  stem.visible=bare;roots.visible=bare||planted;
  if(!bare){
   if(!planted)return;
   const rand=seeded(storyKey+' roots');
   const part=(g,mat=rootMat)=>{const m=new THREE.Mesh(g,mat);m.receiveShadow=m.castShadow=true;roots.add(m);return m;};
   if(form.bonsai){
    // A shallow, footed oval pot. Keep the rim and all exposed roots in
    // the same coordinates as the collar, even on a lifted patch of soil.
    const glaze=new THREE.MeshStandardMaterial({color:'#2f6761',roughness:.29,metalness:.12,side:THREE.DoubleSide});
    const pot=part(new THREE.LatheGeometry([[0,.01],[1.22,.01],[1.36,.1],[1.57,.45],[1.65,.48],[1.65,.57],[1.45,.57],[1.4,.45],[0,.45]].map(([r,t])=>new THREE.Vector2(r,floorY+t)),64),glaze);
    pot.scale.z=.72;
    const soil=part(new THREE.CylinderGeometry(1.46,1.43,.09,64),new THREE.MeshStandardMaterial({color:'#646139',roughness:1}));
    soil.position.y=floorY+.49;soil.scale.z=.72;
   }
   const wood=rootMat.clone();wood.vertexColors=true;
   const soilAt=(x,z)=>{
    if(form.bonsai)return floorY+.535;
    if(env.pl?.urban)return BASE_Y+.012;
    return floorY+setGroundAt(x,z).height;
   };
   part(rootWood(THREE,R,form,soilAt,rand,kind),wood);
   if(form.cliff&&!env.pl?.precipice){
    // A broken rock face behind the root, a lower ledge at its socket.
    for(let j=0;j<12;j++){
     const a=rand()*6.28,r=j<2?0:.68+rand()*.93,x=j===0?-.21:-.92+r*Math.cos(a),z=j<2?-.26:r*Math.sin(a);
     const ledge=env.place==='mountain'?Math.min(2.5,.62+rr*.055):1;
     const h=j===0?-floorY+.19:j===1?1.43*ledge:(.24+rand()*.91)*ledge;
     const g=new THREE.DodecahedronGeometry(1,0),v=g.attributes.position;
     for(let i=0;i<v.count;i++){const y=v.getY(i);v.setX(i,v.getX(i)-.26*y);v.setY(i,Math.sign(y)*Math.abs(y)**.53);}
     g.computeVertexNormals();
     const rock=part(g,new THREE.MeshStandardMaterial({color:(env.season==='winter'?['#949fa2','#748186','#c5ced0']:['#8c8877','#686b60','#a09b87'])[j%3],map:GT.rock?.map||null,roughness:1,flatShading:true}));
     rock.userData.walkRock=true;
     rock.position.set(j===1?-1.35:x,floorY+h*.34,z);rock.scale.set(j<2?1.11:.42+rand()*.46,h*.75,j<2?.83:.44+rand()*.4);rock.rotation.y=a*.18;
    }
   }
   return;
  }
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
  tree.traverse(o=>{if(o.isMesh||o.isSprite){if(!isShared(o.geometry))o.geometry?.dispose();for(const m of [o.material,o.customDepthMaterial])if(m&&!isShared(m))m.dispose();if(o.isInstancedMesh)o.dispose();}});tree.clear();if(!app.woods)labels.replaceChildren();ends=[];leaves=[];pickables=[];pickPoints=[];items=[];boughs=[];clipRings=[];kitParts=new Map();if(!st.guide){frameBox=null;kitView='';}
  const d=st.design,P=d.print;let span=3,reach=0,total=.1,top=.3;for(const it of st.layout.values()){for(const path of it.paths)for(const v of path){reach=Math.max(reach,Math.abs(v.x)*MM);top=Math.max(top,v.y*MM);}for(const o of it.outputs)total=Math.max(total,o.distance*MM);}
  const stage=M.growthStage(d),form=M.growthForm(d,env.place,top,stage),morph=M.morphology(d);
  const height=Math.max(.5,form.point(0,top)[1]),sockets=new Map();
  const v3=p=>{
   if(bare)return new THREE.Vector3(p.x*MM,p.y*MM,0);
   const v=new THREE.Vector3(...form.point(p.x*MM,p.y*MM)),f=v.y/height;
   // Branch tips turn towards the light at the edge of the crown.
   // Long voice pipes otherwise project far outside the canopy.
   const limit=.5+height*({parasol:.59,spire:.23,column:.17,conical:.3,broad:.52,spreading:.53}[sp.crown]||.42);
   const x=v.x;
   v.x=limit*Math.tanh(x/limit);
   v.z+=.21*v.x*Math.sin(f*5.3+v.x*.68);
   v.y+=Math.min(.48,Math.abs(x-v.x)*.22);
   const upright=THREE.MathUtils.smoothstep(v.y,0,Math.min(.69,height*.2));
   v.x*=upright;v.z*=upright;
   return v;
  };
  // The living trunk has tapered flutes. Fade them at joints to keep the
  // fitted sockets unchanged. Role and tension also shape the young shoots:
  // pressure bends them, a turning point opens out, a return reaches upward.
  // A real trunk is stout at the foot and fine at the tips, more so the taller the tree; the printed pipes are drawn with that taper.
  // Build shows what the printer makes: the pipes at their true thickness, with the printed leaf sprays instead of the living canopy.
  const bare=document.body.dataset.mode==='print',kit=bare&&!!st.guide,sp={...seasonal(SPECIES[d.tree]||SPECIES.apple,d.tree,env.season),barkTex:morph.bark},tree0=M.TREES[d.tree]||M.TREES[M.DEFAULT_TREE],skin=BARKS[sp.barkTex]||bark,barkOf=c=>sp.bark?mix(c,sp.bark,sp.barkMix):new THREE.Color(c);rootMat.color.copy(barkOf('#4b3c30'));if(rootMat.map!==skin){rootMat.map=skin;Object.assign(rootMat,relief(skin));rootMat.needsUpdate=true;}
  if(!bare){sp.dens*=morph.density;sp.reach*=1.15-.3*morph.leader;sp.size*=morph.leafWidth;}
  if(!bare&&stage==='sapling'){sp.girth*=.51;sp.dens*=.68;sp.reach*=.78;sp.fruiting=0;sp.tints=shade(sp.tints,'#c7db6a',.28);}
  if(!bare&&form.bonsai){
   sp.size*=.74;sp.girth*=.91;sp.reach*=1.18;sp.crown='pads';sp.tiers=3;sp.aim='flat';sp.lift=.09;
   sp.vines=sp.weep=sp.aerial=false;sp.dens*=1.18;
  }
  const needle=tree0.leaf==='needle',layered=needle&&sp.aim==='flat'&&sp.crown!=='column';
  if(layered){
   sp.tiers||=5;
   sp.fruiting*=.26;
   sp.flowering*=.22;
  }
  const lights=!bare&&({
   litmus:['#226334','#ef4927','#bdff2a','#adfd4c'],
   alien:['#103848','#865082','#266f66'],
   ember:['#591805','#ffa530','#fa4812','#ff7f24'],
   tideglass:['#064447','#c2595a','#87f9ea','#44ded8']
  })[d.tree];
  canopyMat.emissive.set(lights?.[0]||'#000000');
  blossomMat.emissive.set(lights?.[1]||'#000000');
  appleMat.emissive.set(lights?.[2]||'#000000');
  appleMat.emissiveIntensity=lights?.[3]?2.5:1;
  if(lights?.[3]){
   sp.fruiting=stage==='sapling'?.12:sp.fruiting;
   const glow=new THREE.PointLight(lights[3],2.4,6);
   glow.position.set(.36,Math.max(1.18,top*.34),.76);tree.add(glow);

  }
  if(!bare&&stage==='dying'){sp.leaves*=.18;sp.lift-=.44;sp.dens*=.8;sp.flowering=sp.fruiting=0;sp.tints=shade(sp.tints,'#936137',.71);}
  if(!bare){top=.3;reach=0;for(const it of st.layout.values())for(const path of it.paths)for(const v of path){const p=v3(v);top=Math.max(top,p.y);reach=Math.max(reach,Math.hypot(p.x,p.z));}}
  const sm=THREE.MathUtils.smoothstep,age=Math.min(1,Math.max(0,(total-.8)/3)),slim=.58+.42*Math.min(1,Math.max(0,(total-.5)/2.2)),fat=s=>{if(bare)return 1;const h=Math.min(1,s/total);return slim*sp.girth*(1+age*(.8*(1-Math.min(1,h/.5))**1.7-.3*sm(h,.55,1)));};
  // The crown is as tall as the tree and a little more; crownR(y) is how far it reaches from the stem at height y, by the outline of this kind of tree.
  const crownH=Math.max(1.3,top*1.1+.4),crownR=y=>CROWN[sp.crown](Math.min(1.06,Math.max(0,y/crownH)))*crownH*sp.reach,leafSize=Math.min(.23,Math.max(.13,.125+.016*total))*sp.size,dense=(compact?.6:1)*sp.dens*Math.min(1,Math.sqrt(22/Math.max(1,st.layout.size))),foliage=[],tipLeaves=[],naturalTips=[],blossom=[],apples=[],leafCol=new THREE.Color();
  // Reservoir sampling keeps the same instance budget on every rebuild
  // without storing hundreds of thousands of surplus needle transforms.
  const leafBudget=st.leafBudget||(compact?11000:26000),sampleLeaf=seeded(storyKey+' foliage');
  let seenLeaves=0;
  // Keep the printed plinth separate. Living trees, grass, and scattered
  // leaves all sit directly on the surface sampled by setGroundAt.
  const rootItem=[...st.layout.values()].find(it=>!it.node.parent);
  const rootSize=(rootItem?app.look(rootItem,false).gi.in:P.bore/2+P.wall)*fat(0);
  const k=Math.min(1,Math.max(.4,(reach*.55+.4)/1.5)),lift=form.bonsai&&!bare?0:(1-k)/.6*(env.pl?.urban?.35:.5);
  plinth.scale.set(k,1,k);inset.scale.set(k,1,k);
  plinth.visible=inset.visible=lawn.visible=bare;if(!st.guide)baseDisc.visible=bare;
  if(Math.abs((env.reach||0)-reach)>.25){
   env.reach=reach;
   if(env.set?.length){
    const cut=terrainHeight!==env.originalHeight;placeSet();
    if(env.rolling&&(cut||terrainHeight!==env.originalHeight)){
     islet.geometry.dispose();islet.geometry=new THREE.BufferGeometry();buildTerrain(env.terrainColor,env.pl);
    }
    env.groundCoverDirty=true;
   }
  }
  const radius=bare?1.62:form.bonsai?1.57:Math.max(.035,Math.round(rootSize*MM*40)/40);
  const aspect=!bare&&form.bonsai?.72:1;
  if(env.sow&&(env.groundCoverDirty||env.rootRadius!==radius||env.rootAspect!==aspect||built.bare!==bare)){
   env.rootRadius=radius;env.rootAspect=aspect;env.groundCoverDirty=false;
   sow(...env.sow);
   plantGroundDetails();
  }
  fire.position.set(-(1.5*k+.9),GROUND_Y,1.5*k+.35);
   if(fire.visible){
    const site=setGroundAt(fire.position.x,fire.position.z);
    fire.visible=site.land;
    fire.position.y+=site.height;
   }
   fire.scale.setScalar(1.7);ground.position.y=GROUND_Y+lift;grass.position.y=lawn.position.y=land.position.y=far.position.y=lift;water.position.y=GROUND_Y+lift-(env.pl.cliffFalls?8.7:.06);if(settlement)settlement.root(BASE_Y-GROUND_Y-lift+.012,k,!bare&&!form.bonsai);{const cut=lawnR.findIndex(r=>r<1.5*k+.14),all=cut<0?lawnR.length:cut;lawn.count=Math.round(all*env.lawn);}
  {const wide=env.fall==='sand'||env.fall==='rain'||env.fall==='snow',tones=env.fall==='leaves'?(AUTUMN[d.tree]||sp.tints):env.fall==='petals'?sp.blossom:precipitation[env.fall],reach=Math.max(1.6,...[.3,.5,.7,.9].map(f=>crownR(crownH*f)));A.uFloor.value=GROUND_Y+lift+(env.pl?.urban?.145:0);A.uTop.value=wide?Math.max(9,crownH+3.5):crownH*.96;A.uRad.value=reach*.9;
   // These translucent particles bypass the surface lighting pass.
   // Apply the same sun and sky tint, including night and overcast light.
   const light=hemi.color.clone().multiplyScalar(.25*hemi.intensity)
    .add(sun.color.clone().multiplyScalar(.136*sun.intensity));
   if(env.sc.stars)light.multiplyScalar(.43);
   // Rebuilds can happen without a weather change. Always start with
   // unlit colours so repeated edits cannot keep darkening the rain.
   if(tones?.length)[A.uA,A.uB,A.uC].forEach((u,i)=>{
    // The surface meshes receive lighting directly. Only tint the airborne sprites.
    floatTints[i].set(tones[i%tones.length]);
    u.value.copy(floatTints[i]).multiply(light);
   });
   // What has already fallen lies under the tree: leaves in autumn, petals in spring, a few brown leaves on the snow.
   const down=bare||d.tree==='pine'?null:env.season==='autumn'?[AUTUMN[d.tree]||sp.tints,compact?260:620,1]:env.season==='spring'?[sp.blossom,compact?140:320,.45]:env.season==='winter'?[['#8a6a45','#7a5a3a'],60,.9]:null,rand=seeded('litter:'+d.tree+env.key);let put=0;
   const normal=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),spin=new THREE.Quaternion();
   // Woods grows its trees before the shared terrain exists. Each habitat
   // scatters its own litter once the roads and banks have been placed.
   if(down&&env.groundDetails)for(let i=0;i<down[1];i++){
     const a=rand()*6.28,sz=leafSize*down[2]*(.7+.6*rand());
     const edge=radius/Math.hypot(Math.cos(a),Math.sin(a)/aspect);
     const r=edge+.04+Math.sqrt(rand())*(Math.max(1.65,reach*1.25)+.5*rand()),x=Math.cos(a)*r,z=Math.sin(a)*r;
     const soil=setGroundAt(x,z);if(!soil.land||inlet(r,z)<-.04||env.pl?.isle&&r>isleR(a,env.pl.isle)*SHORE-.2||env.pl?.sea&&z<-6.6)continue;
     // Set both ends of a fallen leaf against the measured surface. Skip
     // ledges and the lips of tree planters where a leaf would bridge air.
     const yaw=rand()*6.283,dx=-sz*Math.sin(yaw),dz=-sz*Math.cos(yaw);
     const tip=setGroundAt(x+dx,z+dz),dy=tip.height-soil.height;
     if(!tip.land||Math.abs(dy)>sz*.51||!env.groundDetails.clearance(x,z))continue;
     normal.set(-dx*dy,sz*sz,-dz*dy).normalize();
     q.setFromUnitVectors(up,normal).multiply(spin.setFromEuler(e.set(-Math.PI/2,yaw,0,'YXZ')));
     m4.compose(new THREE.Vector3(x,GROUND_Y+soil.height+.003,z),q,new THREE.Vector3(sz,Math.hypot(sz,dy),sz));
     litter.setMatrixAt(put,m4);litter.setColorAt(put,col.set(down[0][Math.floor(rand()*down[0].length)]).multiplyScalar(.8+.3*rand()));put++;}
   litter.count=put;litter.instanceMatrix.needsUpdate=true;if(litter.instanceColor)litter.instanceColor.needsUpdate=true;}
  const liftGround=lift;
  const box=new THREE.Box3(new THREE.Vector3(-1.5*k,GROUND_Y+lift,-1),new THREE.Vector3(1.5*k,2.4,1));// room for a young tree to grow into
  const ids=new Set(d.nodes.map(n=>n.id)),fresh=[...ids].filter(id=>startup?.open||!built.ids.has(id)),all=!built.ids.size||fresh.length===ids.size;
  rebuildBase(rootSize,bare,form,GROUND_Y+lift,!!rootItem,d.tree);
  const troubled=d.nodes.filter(n=>n.type==='conflict'||n.role==='pressure'&&n.tension>=.7).sort((a,b)=>(b.tension||0)-(a.tension||0))[0];
  const home=d.nodes.find(n=>n.type==='friendship'||n.role==='resolution'&&!['pause','leaf'].includes(n.type));
  const ornaments=new Set();let umbrella=false;
  // A woven nest rests on an arm. A hive hangs below the most troubled limb.
  // Attach both to an actual growing bough, so their anchors follow the wind.
  function ornament(rec,pt,hive){
   const group=new THREE.Group(),scale=Math.min(1.52,Math.max(.8,top/4.7));
   const put=(geo,color,x,y,z)=>{
    const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.86}));
    m.castShadow=m.receiveShadow=true;m.position.set(x,y,z);group.add(m);return m;
   };
   const bees=[];
   if(hive){
    group.name='Wild honeycomb';
    const profile=[];
    for(let j=0;j<=72;j++){
     const t=j/72,r=Math.sin(t*Math.PI)**.53*(.175+.034*t+.009*Math.sin(t*53));
     profile.push(new THREE.Vector2(r,.46*(t-1)));
    }
    const skin=new THREE.LatheGeometry(profile,44),p=skin.attributes.position,colors=[],wax=new THREE.Color();
    for(let i=0;i<p.count;i++){
     const u=i%73/72,a=Math.floor(i/73)*Math.PI/22,x=p.getX(i),z=p.getZ(i);
     const r=1+.041*Math.sin(4*a+u*4)+.026*Math.cos(7*a-u*3);
     p.setXYZ(i,x*r+.021*Math.sin(5*u),p.getY(i)+.013*Math.sin(3*a+4*u)*Math.sin(u*Math.PI),z*r);
     wax.set('#b36720').lerp(new THREE.Color('#f5bc57'),.42+.31*Math.sin(u*53)+.19*Math.cos(a*14+u*32));
     colors.push(wax.r,wax.g,wax.b);
    }
    skin.computeVertexNormals();skin.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const comb=put(skin,'#ffffff',0,0,0);comb.material.vertexColors=true;
    put(new THREE.TorusGeometry(.049,.011,9,25),'#94511b',.015,-.28,.188).scale.y=.78;
    put(new THREE.SphereGeometry(.048,22,12),'#37210b',.015,-.28,.196).scale.set(1,.76,.37);
    for(let k=0;k<4;k++){
     const bee=new THREE.Group();bees.push(bee);group.add(bee);
     const segment=(u,v,w,size,c,stretch)=>{
      const m=put(new THREE.SphereGeometry(size,10,7),c,u,v,w);
      bee.add(m);m.scale.set(...stretch);
     };
     segment(0,0,0,.016,'#f2ac2c',[1.7,1,1]);
     for(const s of [-1,1]){
      segment(.011*s,0,0,.015,'#2e241c',[.34,1.04,1.04]);
      segment(-.004,.014,s*.014,.013,'#cfdfe2',[1.32,.28,1]);
     }
     segment(.022,0,0,.011,'#372519',[1,1,1]);
    }
   }else{
    group.name='Woven nest';
    const random=seeded(rec.id+' weave');
    put(new THREE.SphereGeometry(.18,23,12),'#523928',0,.063,0).scale.set(1,.39,1);
    for(let j=0;j<23;j++){
     const points=[],start=random()*6.28,r=.098+Math.sqrt(j/23)*.117;
     for(let k=0;k<=12;k++){
      const a=start+k*.39,w=r+.011*Math.sin(7*a+j)+.008*random()+(k===12?.067:0);
      points.push(new THREE.Vector3(w*Math.cos(a),.025+.0055*j+.024*Math.sin(3*a+j),w*Math.sin(a)));
     }
     put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),28,.006+random()*.009,5),
      ['#624024','#815225','#bb9466','#a76d38'][j%4],0,0,0);
    }
    for(let j=-1;j<=1;j++){
     const egg=put(new THREE.SphereGeometry(.047,18,12),'#a9cfc6',j*.088,.156,j===0?.047:-.023);
     egg.scale.y=1.39;egg.rotation.z=-.35*j;
    }
   }
   tree.add(group);ornaments.add(rec.id);
   rec.ends.push({id:rec.id,mesh:group,bees,tip:pt.p.clone(),s:pt.s,phase:0,sv:new THREE.Vector3(scale,scale,scale),kind:'fruit'});
  }
  for(const item of st.layout.values()){const n=item.node,traits=M.crownTraits(n),meta=M.TYPES[n.type],L=app.look(item),first=tree.children.length,split=kit&&M.printPlan(n,L.gi)==='split',grow={value:1e9},s0=n.parent?st.layout.get(n.parent).outputs[n.port].distance:0,depth=bendable(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}),grow);
   const mat=bendable(new THREE.MeshStandardMaterial({color:barkOf(L.bark),vertexColors:!bare,map:skin,...relief(skin),roughness:sp.barkTex==='band'?.6:.9,side:THREE.DoubleSide}),grow),rec={id:n.id,parent:n.parent,rate:traits.rate,beat:n.beat,grow,mat,base:new THREE.Color(meta.color),glow:0,s0:s0*MM,s1:Math.max(...item.outputs.map(o=>o.distance))*MM,depth:st.score?.notes.get(n.id)?.depth??-2,ends:[]};if(!bare)weather(mat,'wood');items.push(rec);if(!app.woods){const tag=document.createElement('div'),path=clean(item.paths[0]),mid=path[Math.floor(path.length*.55)];tag.className='kind-tag';tag.appendChild(Object.assign(document.createElement('span'),{textContent:meta.label}));tag.style.setProperty('--block-color',meta.color);labels.appendChild(tag);Object.assign(rec,{tag,at:v3(mid),sAt:(s0+L.tb[0].L*.55)*MM,order:items.length});}
   const hash=(k,m=1)=>{let h=2166136261;for(const c of n.id+':'+k)h=Math.imul(h^c.charCodeAt(0),16777619);return ((h>>>0)%1000)/1000*m;};
   L.tb.forEach((t,k)=>{const path=item.paths[k],rawPath=clean(path),pts=bare?rawPath.map(v3):rawPath.flatMap((p,j)=>{
     if(!j)return [v3(p)];
     const a=rawPath[j-1],count=Math.max(1,Math.ceil(Math.hypot(p.x-a.x,p.y-a.y)/14));
     return Array.from({length:count},(_,i)=>v3({x:a.x+(p.x-a.x)*(i+1)/count,y:a.y+(p.y-a.y)*(i+1)/count}));
    }),s1=item.outputs[k].distance,len=Math.max(1,t.L),segs=Math.max(10,Math.round(len/(bare||compact?5:3))),radial=bare?(kit?24:22):compact?24:40,radiusAt=u=>t.radius(u*t.L)*MM*fat((s0+u*len)*MM);
    if(!bare){
     // Smooth the pipe bends, keeping both attachment points fixed.
     const chord=new THREE.Vector3(),dist=[0];
     for(let j=1;j<pts.length;j++)dist.push(dist[j-1]+pts[j].distanceTo(pts[j-1]));
     for(let j=1;j<pts.length-1;j++){
      const u=dist[j]/(dist.at(-1)||1);
      pts[j].lerp(chord.lerpVectors(pts[0],pts.at(-1),u),form.bonsai?.19:n.type==='conflict'?.56:.34);
      if(!n.parent){const s=THREE.MathUtils.smoothstep(u,0,.4);pts[j].x*=s;pts[j].z*=s;}
     }
    }
    const curve=new THREE.CatmullRomCurve3(pts,false,'centripetal'),g=taperTube(curve,segs,radial,radiusAt,len),aS=new Float32Array(g.attributes.position.count);
    if(!bare){
     // Older mangroves send secondary props straight from the lower trunk.
     if(form.stilt&&!n.parent&&!k&&stage!=='sapling'){
      const rand=seeded(storyKey+' props');
      for(let j=0;j<3;j++){
       const u=.23+.19*j,a=j*2.4+rand()*.52,base=curve.getPointAt(u),s=u*len*MM;
       const x=Math.cos(a)*(1.28+rand()*.65),z=Math.sin(a)*(1.2+rand()*.7);
       const low=GROUND_Y+lift+setGroundAt(x,z).height-.13;
       const prop=new THREE.CatmullRomCurve3([base,new THREE.Vector3(x*.47,base.y*.69,z*.55),
        new THREE.Vector3(x*.84,base.y*.29-.08,z*.83),new THREE.Vector3(x,low,z)]);
       const width=t=>(.035+radiusAt(u)*.23)*(1-.86*t**.74);
       const geo=taperTube(prop,26,16,width,prop.getLength()/MM);
       bole(THREE,geo,26,16,width,a,.77,false);
       add(withS(geo,s),mat,n.id,depth);
      }
     }
     const phase=seeded(storyKey+n.label+k)()*6.283;
     const rough=(sp.barkTex==='band'?.37:form.bonsai||d.tree==='olive'?1.3:1)*(stage==='sapling'?.55:1)*morph.relief;
     bole(THREE,g,segs,radial,radiusAt,phase,rough,!n.parent);
     const parent=sockets.get(n.parent)?.[n.port];
     if(parent)joinWood(THREE,parent,g,radial,segs,radiusAt(0),curve.getLength());
     if(!sockets.has(n.id))sockets.set(n.id,[]);
     sockets.get(n.id)[k]=g;
    }
    for(let v=0;v<aS.length;v++)aS[v]=(s0+Math.floor(v/(radial+1))/segs*len)*MM;g.setAttribute('aS',new THREE.BufferAttribute(aS,1));if(split)halves(g,mat,n.id,depth,grow,segs,radial,P.bore/2*MM,barkOf(L.bark));else add(g,mat,n.id,depth);
    curve.getSpacedPoints(segs).forEach((p,i)=>pickPoints.push({id:n.id,p,s:(s0+i/segs*len)*MM,r:radiusAt(i/segs)}));
    for(const p of pts)box.expandByPoint(p);span=Math.max(span,s1*MM);
    // Canopy on this limb.
    const hab=HABIT[n.type]||HABIT.growth;if(hab.dens&&!bare){const lift=Math.max(-1.4,Math.min(.9,hab.lift+sp.lift+traits.lift)),mood=MOOD[n.type],kindly=['growth','success','friendship','hope','branch'].includes(n.type),moodCol=mood&&new THREE.Color(mood[0]),strandCol=new THREE.Color(traits.tint);const rand=seeded([storyKey,n.note||n.label,n.type,rec.depth,n.strand,k].join('|')),buf=branchBuffer(),side=new THREE.Vector3(),basis=new THREE.Matrix4(),X=new THREE.Vector3(),Nn=new THREE.Vector3(),lush=(n.bloom==='leaves'?1.25:1)*(.8+.1*(n.intensity||2)),depthOf=rec.depth;
     const leafOn=(pt,angle,scale=1)=>{for(let t=0;t<sp.tuft;t++)leaf1(pt,angle+t*6.28/sp.tuft+(t?rand():0),scale);},leaf1=(pt,angle,scale,terminal=false)=>{
      if(rand()>hab.leaves*lush*sp.leaves)return;
      // Keep the optional tips out of the main canopy's reservoir.
      const slot=terminal?tipLeaves.length:seenLeaves<leafBudget?seenLeaves:Math.floor(sampleLeaf()*(seenLeaves+1));
      if(!terminal)seenLeaves++;
      const leanX=rand()-.5,leanZ=rand()-.5,variation=rand(),tint=rand(),light=rand(),phase=rand()*6.28;
      if(slot>=leafBudget)return;
      around(pt.d,angle,side);
      const dl=pt.d.clone().multiplyScalar(.45).addScaledVector(side,.8);
      dl.y+=(lift>0?.18:-.41)+.19*Math.sin(pt.s*8+angle)+.13*pt.d.y;
      dl.normalize();
      Nn.copy(UP).addScaledVector(dl,-dl.y).add(X.set(leanX,0,leanZ).multiplyScalar(.7));
      if(Nn.lengthSq()<.01)Nn.copy(Zax);
      Nn.normalize();X.crossVectors(dl,Nn).normalize();Nn.crossVectors(X,dl);
      const l=leafSize*scale*(.69+.61*variation)*(sp.weep?1.15:tree0.leaf==='needle'?1.24:1);
      const exposure=sm(Math.hypot(pt.p.x,pt.p.z)/Math.max(.4,crownR(pt.p.y)),.17,.97);
      const width=.77+.39*Math.sin(angle*4+variation)**2,fold=.62+.81*variation;
      const sun=Math.max(0,Nn.dot(sunDir)),tip=sm(pt.p.y,0,crownH);
      leafCol.set(sp.tints[Math.floor(tint*sp.tints.length)]);
      if(n.strand!=null&&env.season!=='winter')leafCol.lerp(strandCol,env.season==='autumn'?.06:.08);
      if(mood)leafCol.lerp(moodCol,mood[1]*sp.mood);
      leafCol.r*=.81+.28*exposure+.12*sun;leafCol.b*=1.14-.27*exposure;
      (terminal?tipLeaves:foliage)[slot]={
       m:basis.makeBasis(X,dl,Nn).scale(new THREE.Vector3(l*width,l,l*fold)).setPosition(pt.p).clone(),
       c:leafCol.multiplyScalar((.75+.36*light)*(.43+.32*tip+.42*exposure+.23*sun)).clone(),
       s:pt.s,id:n.id,depth:depthOf,phase,w:1
      };
      box.expandByPoint(pt.p);
     };
     const bloomAt=pt=>{for(let t=0;t<sp.cluster;t++)bloom1(pt,t);},bloom1=(pt,t)=>{const r=leafSize/sp.size*(.42+.2*rand())*sp.bloomSize;around(pt.d,rand()*6.28,side);X.copy(pt.d).addScaledVector(side,.5+t*.4).addScaledVector(UP,.5).normalize();blossom.push({m:new THREE.Matrix4().compose(pt.p.clone().addScaledVector(X,r*(.3+t*.55)),new THREE.Quaternion().setFromUnitVectors(UP,X),new THREE.Vector3(r,r,r)),c:leafCol.set(sp.blossom[Math.floor(rand()*sp.blossom.length)]).clone(),s:pt.s,id:n.id,depth:depthOf,phase:rand()*6.28,w:.35});};
     const own=kindly?1:.4,fruitAt=at=>{const r=leafSize/sp.size*sp.fruitSize*(.2+.09*rand());apples.push({m:new THREE.Matrix4().compose(at.p.clone().add(X.set(0,-at.r-.01,0)),new THREE.Quaternion().setFromAxisAngle(UP,rand()*6.28),new THREE.Vector3(r,r,r)),c:leafCol.set(sp.fruit[Math.floor(rand()*sp.fruit.length)]).clone(),s:at.s,id:n.id,depth:depthOf,phase:rand()*6.28,w:.16});};
     const dress=(path,from,tuft)=>{for(let q=from;q<path.length;q++){if(sp.flowering>.4&&rand()<sp.flowering*.55*own)bloomAt(path[q]);if(q>from&&rand()<sp.fruiting*.45*own)fruitAt(path[q]);leafOn(path[q],q*2.4+rand()*2);if(rand()<.85)leafOn(path[q],q*2.4+3.1+rand());if(rand()<.4)leafOn(path[q],q*2.4+1.6+rand());}const tip=path[path.length-1];for(let q=0;q<tuft;q++)leafOn(tip,q*2.1+rand()*2,1.1);
      if(stage!=='dying'&&n.bloom==='flowers'&&rand()<.62||rand()<sp.flowering*own)bloomAt(tip);
      if(stage==='adult'&&n.bloom==='fruit'&&rand()<.5||rand()<sp.fruiting*own)fruitAt(path[Math.max(1,path.length-2)]);};
     // How long a bough setting out from c along dir must be for its tip to reach the crown's outline.
     const toOutline=(c,dir)=>{const h=Math.hypot(dir.x,dir.z)||1e-3,rc=Math.hypot(c.x,c.z),out=rc>1e-3?(c.x*dir.x+c.z*dir.z)/(rc*h):1;let L=crownR(c.y)*.8;for(let pass=0;pass<2;pass++){const Rt=crownR(c.y+dir.y*L*.8),q=Rt*Rt-rc*rc*(1-out*out);L=q>0?Math.max(0,-rc*out+Math.sqrt(q))/Math.max(.3,h):0;}return L;};
     // A bough, its twigs and their twiglets. However long, it curves by about the same amount, and it is dressed in leaves along its length. On a willow each twig lets a strand fall toward the ground.
     const spray=(from,dir,L,r,s,level)=>{const segs=Math.max(5,Math.min(22,Math.round(L/.16))),bend=layered?(level?.17:sp.crown==='spire'?-.2:.02)/Math.max(1,L):(level?(sp.pendent?-sp.pendent:lift*.8):lift)/Math.max(1,L*.8),B=limb(buf,from,dir,L,r,s,segs,level?4:5,bend,(layered?.23:.5)*Math.sqrt(6/segs),rand,sp.crown==='parasol'?crownH*(.92+.05*Math.sin(from.x*2)):Infinity),tip=B[B.length-1];box.expandByPoint(tip.p);
      if(layered&&level<2&&L>.49){
       // The side shoots of an evergreen form alternating fans along a
       // scaffold, with progressively shorter shoots towards the tip.
       const twigs=Math.min(level?4:11,Math.ceil(L/.25)+1);
       const right=new THREE.Vector3();
       for(let j=0;j<twigs;j++){
        const u=.16+.73*(j+rand()*.45)/twigs,at=B[Math.round(u*segs)];
        right.crossVectors(UP,at.d).normalize();
        const v=at.d.clone().multiplyScalar(.69).addScaledVector(right,(j%2?1:-1)*(.66+rand()*.28));
        v.y=.05+.23*rand()+.38*at.d.y;
        spray(at.p,v.normalize(),L*(.48-.27*u)*(.82+.36*rand()),at.r*.51,at.s,level+1);
       }
      }else if(level<2&&L>.45){const twigs=Math.min(level?4:10,2+Math.floor(L/.32));for(let j=0;j<twigs;j++){const at=B[Math.min(B.length-2,1+Math.floor((.22+.72*(j+rand()*.7)/twigs)*(B.length-2)))];around(at.d,j*2.4+rand()*1.5,side);spray(at.p,at.d.clone().multiplyScalar(.6).addScaledVector(side,.85),L*(.3+.3*rand())*(1-.3*j/twigs),at.r*.62,at.s,level+1);}}
      dress(B,level?1:3,level?2:3);
      if(!M.habitatTree(env.place)&&!level&&L>.32&&from.y>.46&&dir.z>-.12&&!ornaments.has(n.id)&&(n===troubled||n===home))
       ornament(rec,B[Math.floor(segs*.66)],n===troubled);
      if(sp.aerial&&!level&&L>.55&&tip.p.y>1.18&&rand()<.56){
       const at=B[Math.floor(segs*.7)],ground=setGroundAt(at.p.x,at.p.z);
       if(ground.land){
        const drop=at.p.y-GROUND_Y-liftGround-ground.height+.08;
        if(drop>.45)limb(buf,at.p,new THREE.Vector3(0,-1,0),drop,.046,at.s,14,6,0,.008,rand);
       }
      }
      if(sp.vines&&level<=1&&tip.p.y>1.45&&L>.58&&rand()<(level?.14:.91)){
       const fall=Math.min(6.2,(tip.p.y-.42)*(.59+.39*rand()));
       const vine=limb(buf,tip.p,new THREE.Vector3(.16*Math.sign(tip.p.x),-1,.07),fall,.026,tip.s,Math.ceil(fall/.13)+3,4,-.75,.26,rand);
       for(let j=2;j<vine.length;j+=2)leafOn(vine[j],j*2.4,.55);
      }
      if(sp.weep&&level&&hab.lift>-.5){
       // Curtains hang from the outside of the dome. Shorter, inner
       // tendrils leave light between the trunk and the long weeping tips.
       const outer=sm(Math.hypot(tip.p.x,tip.p.z)/crownH,.15,.43)*(1-.55*sm(tip.p.z,.03,crownH*.38));
       const fall=Math.min(4.5,(tip.p.y-crownH*.09)*(.21+.79*outer)*(.56+.44*rand()));if(fall>.2){const S=limb(buf,tip.p,tip.d.clone().multiplyScalar(.3).addScaledVector(UP,-1),fall,tip.r*.9,tip.s,Math.max(4,Math.min(40,Math.round(fall/.08))),3,-1.6/Math.max(1,fall),.1,rand);dress(S,1,1);}}};
     // Thread directions recur in a spiral along the stem. A turn opens
     // a gap in that spiral. Keep a clear window into the lower trunk.
     const arm=curve.getLength(),phi=n.strand==null?rand()*6.28:traits.angle+.83*rec.depth+(n.role==='turn'?1.6:0)+rand()*.65,tg=new THREE.Vector3(),c=new THREE.Vector3(),dir=new THREE.Vector3();curve.getPointAt(.5,c);
     // Palm fronds radiate from the highest joint, with paired pinnae.
     if(sp.crown==='palm'&&pts.at(-1).y>=top-.12&&!umbrella){
      umbrella=true;
      for(let j=0;j<15;j++){
       const a=j*2.39996,from=pts.at(-1),L=Math.min(3,crownH*.45)*(.77+rand()*.23);
       const frond=limb(buf,from,new THREE.Vector3(Math.cos(a),.3+j*.09,Math.sin(a)),L,.034,(s0+len)*MM,19,5,-1.9/L,.02,rand);
       for(let q=3;q<frond.length;q++){
        const scale=.6+.64*Math.sin(q*.159);
        leaf1(frond[q],.08,scale);leaf1(frond[q],Math.PI-.08,scale);
       }
       for(const pt of frond)box.expandByPoint(pt.p);
       if(j%3===0)fruitAt(frond[2]);
      }
     }
     // A flat-topped acacia divides into a fan of scaffold limbs just
     // below the crown. Keep this fan even on a single-threaded story.
     if(sp.crown==='parasol'&&!umbrella&&k===0&&pts.at(-1).y>crownH*.48){
      umbrella=true;
      const u=THREE.MathUtils.clamp((crownH*.51-pts[0].y)/Math.max(.01,pts.at(-1).y-pts[0].y),.09,.93);
      const fork=curve.getPointAt(u),rootS=(s0+u*len)*MM;
      for(let j=0;j<6;j++){
       const a=j*1.0472+.19,along=new THREE.Vector3(Math.cos(a),0,Math.sin(a));
       const slope=.62+rand()*.15,l=crownH*(.47+rand()*.08);
       const arm=limb(buf,fork,along.clone().addScaledVector(UP,slope),l,
        Math.max(.025,radiusAt(u)*.51),rootS,12,7,-.55/l,.08,rand);
       for(let t=0;t<5;t++){
        const at=arm[7+t],v=along.clone().applyAxisAngle(UP,(t-2)*.69);
        v.y=.19+rand()*.17;
        spray(at.p,v,Math.min(1.65,crownH*.19)*(.84+.3*rand()),at.r*.75,at.s,1);
       }
      }
     }
     // Where the crown is wide the boughs are long, so there are fewer of them.
     const count=sp.crown==='palm'?0:sp.tiers?Math.max(1,Math.round(arm/.78))*sp.tiers:Math.max(1,Math.round(arm/(.24*Math.max(1,crownR(c.y)/1.1))*hab.dens*dense*sp.crowd*(n.role==="turn"?1.24:1)));
     for(let i=0;i<count;i++){const u=sp.tiers?Math.min(.97,(Math.floor(i/sp.tiers)+.41+rand()*.1)*sp.tiers/count):Math.min(.97,(i+.3+rand()*.55)/count);if(n.type==='leaf'&&u>.88)continue;const sAt=(s0+u*len)*MM,rl=radiusAt(u);
      curve.getPointAt(u,c);curve.getTangentAt(u,tg);around(tg,phi+(sp.tiers?i*6.283/sp.tiers+Math.floor(i/sp.tiers)*.71:i*2.39996)+rand()*.35,side);if(side.y<-.2&&!sp.weep)side.y*=-.4;
      // Boughs set out level (oak, pine), steeply rising (ginkgo, birch), up and over (willow, cherry), or simply outward.
      if(sp.aim==='flat'){dir.copy(side).addScaledVector(tg,.1);dir.y*=.35;}else if(sp.aim==='up')dir.copy(side).multiplyScalar(.62).addScaledVector(UP,.8);else if(sp.aim==='arch')dir.copy(side).multiplyScalar(.8).addScaledVector(UP,.62);else dir.copy(side).multiplyScalar(.9).addScaledVector(tg,.5).addScaledVector(UP,.18);dir.normalize();
      // Below the crown the stem is bare; a limb that has grown out past the outline still carries short leafy spurs.
      const inside=crownR(c.y)>0;if(!inside&&['parasol','emergent','cedar','spire'].includes(sp.crown))continue;
      if(sp.crown==='parasol'){dir.y*=.19;dir.normalize();}
      if(layered){
       const tier=sm(c.y/crownH,.12,.94);
       dir.y=sp.crown==='spire'?.27*tier-.13:sp.crown==='pads'?.03:.10*tier-.035;
       dir.normalize();
      }
      const L=Math.max(toOutline(c,dir)*(sp.aim==='flat'?.9+.14*rand():.8+.3*rand()),inside?.2+.16*rand():0)*(sp.aim==='flat'?Math.max(.85,hab.len):hab.len);if(L<.12)continue;
      // Sunlit outer branches carry the longest sprays. Foreshortened
      // branches grow in the spaces between them, leaving the trunk legible.
      const facing=sm(dir.z,.22,.96)*(1-sm(c.y/crownH,.42,.79));
      const length=Math.min(L,layered?Math.max(.25,crownR(c.y)*1.17):Infinity,crownH*(sp.crown==='parasol'?.4:.63))*traits.reach*(1-.61*facing);
      const base=c.clone().addScaledVector(side,rl*.45);
      const branch=(v,l)=>spray(base,v,l,Math.min(rl*.67,.012+l*.029),sAt,0);
      branch(dir.clone(),length);
      if(traits.paired)branch(dir.clone().applyAxisAngle(tg,.86),length*.81);
     }
     // A limb that ends in the open finishes in a spray of shoots, so its tip is leafy rather than a stump.
     if(sp.crown!=='palm'&&(k>=M.outputCount(n)||!M.occupied(d,n.id,k))){const u=n.type==='leaf'?.84:.96,sAt=(s0+u*len)*MM,rl=radiusAt(u);curve.getPointAt(u,c);curve.getTangentAt(u,tg);const L=sp.crown==='parasol'?Math.min(.45,crownH*.11):Math.max(.2,Math.min(1.1,crownR(c.y)*.45)*hab.len);
      if(n.type==='leaf'&&stage!=='dying'){
       for(let i=0;i<3;i++){
        around(tg,phi+i*2.4,side);
        const reach=Math.max(.32,Math.min(.95,crownH*.11))*(.73+.45*rand());
        spray(c,tg.clone().multiplyScalar(.6).addScaledVector(side,.78).addScaledVector(UP,.24).normalize(),reach,rl*.38,sAt,1);
       }
      }
      for(let i=0;i<(n.type==='leaf'?2:4);i++){around(tg,phi+i*1.7+rand(),side);const B=limb(buf,c.clone().addScaledVector(side,rl*.5),tg.clone().multiplyScalar(n.type==='leaf'?.5:.9).addScaledVector(side,.75),L*(.7+.6*rand()),Math.max(.01,rl*.3),sAt,5,4,lift*.6,.5,rand);dress(B,1,3);box.expandByPoint(B[B.length-1].p);}}
     if(buf.idx.length){
      for(const s of buf.s)rec.s1=Math.max(rec.s1,s);
      boughs.push(add(branchGeometry(buf),mat,n.id,depth));
     }
     if(n.type==='leaf'){
      // Continue the actual limb, with the same bark, growth clock and wind.
      // Build both endings once so toggling Labels never regenerates the tree.
      const twig=branchBuffer(),r=radiusAt(1),s=s1*MM;
      const axis=curve.getTangentAt(1),start=pts.at(-1).clone().addScaledVector(axis,-r*.28);
      const length=Math.max(r*3.2,.4*n.size*(.93+.26*rand()));
      const bend=sp.weep?-.95:layered?.16:lift*.62;
      const shoot=limb(twig,start,axis,length,r*.76,s,9,12,bend,.14,rand);
      const dressTip=path=>{
       for(let j=2;j<path.length;j++)leaf1(path[j],phi+2.4*j,.78,true);
      };
      dressTip(shoot);
      for(const j of [3,6]){
       const joint=shoot[j],out=around(joint.d,phi+2.4*j,new THREE.Vector3());
       const fork=joint.d.clone().addScaledVector(out,.94).normalize();
       dressTip(limb(twig,joint.p,fork,length*(j===3?.61:.36),joint.r*.51,joint.s,5,7,bend,.18,rand));
      }
      rec.s1=Math.max(rec.s1,shoot.at(-1).s);
      const tip=add(branchGeometry(twig),mat,n.id,depth);
      tip.name='Voice branch';naturalTips.push(tip);
      box.expandByPoint(shoot.at(-1).p);
     }
    }
    const end=pts[pts.length-1],dir=end.clone().sub(pts[pts.length-2]).normalize(),re=radiusAt(1),open=k<M.outputCount(n),cap=()=>add(withS(align(new THREE.SphereGeometry(re,22,8,0,Math.PI*2,0,Math.PI/2),end,dir),s1*MM),mat,n.id,depth);
    if(app.woods){if(!open||!M.occupied(d,n.id,k))cap();return;}
    if(n.type==='pause'){const cut=bendable(new THREE.MeshStandardMaterial({color:'#f1e4cc',map:cutTex,roughness:.85}),grow);add(withS(align(new THREE.CircleGeometry(re,32).rotateX(-Math.PI/2),end,dir),s1*MM),cut,n.id,depth);}
    else if(open&&!M.occupied(d,n.id,k)){cap();const bud=new THREE.Mesh(budGeo,budMat.clone()),tip=end.clone().addScaledVector(dir,re*.55),sc=Math.max(re*1.2,.1);bud.castShadow=true;tree.add(bud);pickPoints.push({id:n.id,port:k,p:tip.clone().addScaledVector(dir,re*1.2),s:s1*MM,r:re*1.6});
     rec.ends.push({id:n.id,port:k,mesh:bud,tip,s:s1*MM,base:new THREE.Quaternion().setFromUnitVectors(UP,dir),sv:new THREE.Vector3(sc,sc,sc),phase:hash('b'+k,6.28),kind:'bud'});}
    else if(!open)cap();
    if(n.type==='leaf'){const lm=new THREE.MeshPhysicalMaterial({color:C.leaf,roughness:.45,sheen:.5,sheenColor:new THREE.Color('#f4ffe6'),sheenRoughness:.5,clearcoat:.15,emissive:new THREE.Color(C.glow),emissiveIntensity:0,side:THREE.DoubleSide});
     const group=new THREE.Group(),blade=new THREE.Mesh(bladeGeo,lm),rib=new THREE.Mesh(ribGeo,ribMat),halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:C.glow,transparent:true,opacity:0,depthWrite:false}));
     blade.castShadow=rib.castShadow=true;blade.userData.id=n.id;group.add(blade,rib);const pivot=new THREE.Group(),paddle=new THREE.Mesh(flapGeo,flapMat),servo=new THREE.Mesh(servoGeo,servoMat);paddle.castShadow=servo.castShadow=true;pivot.position.set(-.15,.17,.045);pivot.add(paddle);servo.position.set(-.15,.17,.02);pivot.visible=servo.visible=false;group.add(pivot,servo);tree.add(group,halo);pickables.push(blade);halo.scale.setScalar(.85*n.size);halo.renderOrder=1;
     const V={id:n.id,mesh:group,halo,material:lm,tip:end,s:s1*MM,base:new THREE.Quaternion().setFromUnitVectors(UP,dir),dir,sv:new THREE.Vector3(n.size,n.size,n.size),size:n.size,phase:hash('v',6.28),level:0,kind:'voice',pivot,servo};leaves.push(V);rec.ends.push(V);
     box.expandByPoint(end.clone().addScaledVector(dir,.4*n.size));pickPoints.push({id:n.id,p:end.clone().addScaledVector(dir,.18*n.size),s:s1*MM,r:.12*n.size});}});
   if(app.woods)continue;
   // Adornments, placed where the plan view draws them and spread a little in depth around the limb.
   L.deco.forEach((a,i)=>{if(!bare&&stage!=='adult'&&(a.kind==='fruit'||stage==='dying'&&['leaf','flower'].includes(a.kind)))return;const t=L.tb[a.arm],w=t.radius(a.s)*MM*fat((s0+a.s)*MM),side=hash('z'+i)<.5?-1:1,at=v3({x:a.x,y:-a.y}).addScaledVector(Zax,side*w*(.25+hash('d'+i,.5))),s=(s0+a.s)*MM,E={id:n.id,tip:at,s,phase:hash('p'+i,6.28)};
    /* the plan view's leaves, flowers and fruit take the colours of this kind of tree; fruit of another shape (a cone, an acorn, a catkin) is left to the canopy */if(a.kind==='leaf'){const m=new THREE.Mesh(bare?foliageGeo:leafGeo(tree0.leaf),leafMat('#'+mix(a.fill,sp.tints[i%sp.tints.length],.8).getHexString()));m.castShadow=true;tree.add(m);rec.ends.push({...E,mesh:m,kind:'leaf',sv:new THREE.Vector3(a.size*.75,a.size*a.stretch,a.size*.75).multiplyScalar(MM),
      base:new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),-a.deg*Math.PI/180).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((hash('x'+i)-.5)*.9,side*(.3+hash('y'+i,1.1)),0,'YXZ')))});box.expandByPoint(at);}
    else if(a.kind==='flower'){const g=new THREE.Group(),r=a.r*MM;for(let k=0;k<5;k++){const p=new THREE.Mesh(petalGeo,petalMat(sp.blossom[i%sp.blossom.length]));p.position.set(Math.cos(k*1.2566),Math.sin(k*1.2566),0);p.castShadow=true;g.add(p);}const c=new THREE.Mesh(pollenGeo,pollenMat);c.position.z=.25;g.add(c);tree.add(g);
     rec.ends.push({...E,mesh:g,kind:'flower',sv:new THREE.Vector3(r,r,r),base:new THREE.Quaternion().setFromEuler(new THREE.Euler((hash('x'+i)-.5)*.7,side*(.2+hash('y'+i,.6)),hash('r'+i,6.28)))});}
    else if(a.kind==='fruit'){if(!['round','squat'].includes(sp.fruitShape))return;const g=new THREE.Group(),r=a.r*MM,stalk=new THREE.Mesh(stalkGeo,stalkMat),f=new THREE.Mesh(fruitGeo,fruitMat(sp.fruit[i%sp.fruit.length]));stalk.scale.set(r,r*1.1,r);f.scale.setScalar(r);f.position.y=-r*2;f.castShadow=true;g.add(stalk,f);tree.add(g);rec.ends.push({...E,mesh:g,kind:'fruit',sv:new THREE.Vector3(1,1,1),base:new THREE.Quaternion()});box.expandByPoint(at.clone().add(new THREE.Vector3(0,-r*3,0)));}
    else if(a.kind==='knot'){const g=knotGeo.clone().scale(a.r*MM,a.r*MM,a.r*MM).translate(at.x,at.y,at.z+side*w*.34);add(withS(g,s),bendable(knotMat.clone(),grow),n.id,depth);}
    else if(a.kind==='stub'){const dir=new THREE.Vector3(a.ux,a.uy,0),g=align(new THREE.CylinderGeometry(a.w*.35*MM,a.w*.9*MM,a.L*MM,10,1).translate(0,a.L*MM/2,0),v3({x:a.x,y:-a.y}),dir);add(withS(g,s),bendable(new THREE.MeshStandardMaterial({color:'#9a9387',map:bark,roughness:.95}),grow),n.id,depth);}});
   ends.push(...rec.ends);
   // The joint: a slight swelling in the bark, like a growth node. The clip ring in the event's colour shows while building or making.
   const p0=clean(item.paths[0]),start=v3(p0[0]),dir=v3(p0[1]).sub(start).normalize(),Rc=L.gi.in*MM*fat(s0*MM),h=.07;
   const lip=(r,hh)=>[[r*.9,-hh/2],[r,-hh/2+.012],[r,hh/2-.012],[r*.9,hh/2]].map(([x,y])=>new THREE.Vector2(x,y));
   if(bare)add(withS(align(new THREE.LatheGeometry(lip(Rc*1.045,h),40),start.clone().addScaledVector(dir,h*.3),dir),s0*MM),bendable(new THREE.MeshStandardMaterial({color:mix(barkOf(L.bark),'#20180f',.22),map:skin,...relief(skin),roughness:.92}),grow),n.id,depth);
   // In Build, the joint's two printed sprays stand in the slots of its leaf clip, a quarter turn round from the joint below.
   {const kind=bare&&d.print.foliage!==false?M.sprayKind(d,n):null;if(kind){const J=M.joints(n,P,L.gi).inlet.radius,turn=items.length*Math.PI/2,side=new THREE.Vector3(),green=bendable(new THREE.MeshLambertMaterial({color:mix(sp.tints[0],'#ffffff',.08),side:THREE.DoubleSide}),grow);
    for(const flank of [M.SPRAY.BOSS_ANGLE,-M.SPRAY.BOSS_ANGLE]){around(dir,turn+flank*Math.PI/180,side);const m4=new THREE.Matrix4().makeBasis(side,dir,new THREE.Vector3().crossVectors(side,dir)).setPosition(start.clone().addScaledVector(dir,M.SPRAY.CLIP_H/2*MM).addScaledVector(side,(J+3.9+M.SPRAY.SLOT_AT)*MM));
     const g=sprayGeo(kind).clone().applyMatrix4(m4);Object.assign(add(withS(g,s0*MM),green,n.id,depth).userData,{kit:'spray',side:side.clone()});g.computeBoundingBox();box.union(g.boundingBox);}}}
   clipRings.push(add(withS(align(new THREE.LatheGeometry(lip(Rc*1.1,.032),40),start.clone().addScaledVector(dir,h*.3),dir),s0*MM),bendable(new THREE.MeshStandardMaterial({color:meta.color,roughness:.55}),grow),n.id,depth));
   if(kit){clipRings[clipRings.length-1].userData.kit='clip';const part={id:n.id,parent:n.parent,dir,a:[],b:[],body:[],clip:[],spray:[],box:new THREE.Box3(),ex:null};
    for(const o of tree.children.slice(first))if(o.isMesh&&o.userData.id===n.id)part[o.userData.kit||'body'].push(o);
    for(const path of item.paths)for(const q of path)part.box.expandByPoint(v3(q));part.box.expandByScalar(Rc+.04);kitParts.set(n.id,part);}}
  // How far each part moves in the exploded view: one gap per joint, added up along the way from the root.
  {const far=q=>q.ex||(q.ex=kitParts.has(q.parent)?far(kitParts.get(q.parent)).clone().addScaledVector(q.dir,GAP):new THREE.Vector3());for(const q of kitParts.values())far(q);}
  U.uSpan.value=span;built={layout:st.layout,bore:P.bore,wall:P.wall,bare,kit,ids,naturalTips};
  const growing=app.woods||calm||bare||!fresh.length?null:new Set(all?ids:fresh);
  const list=items.filter(r=>growing?.has(r.id));
  const {finish,budTime}=scheduleGrowth(list,ends,[foliage,tipLeaves,blossom,apples]);
  reveal=list.length?{ids:growing,to:finish,t:0,dur:all?Math.min(6,2+list.length*.16):1.35}:null;
  const sprout=(geo,material,list)=>{if(!list.length)return;const g=geo.clone(),mesh=new THREE.InstancedMesh(g,material,list.length),aS=new Float32Array(list.length),aLeaf=new Float32Array(list.length*4);
   // Woods changes the instance count with viewing distance. Mix leaves
   // across branches first so distant crowns keep their whole silhouette.
   if(app.woods&&list.length>2200){
    const random=seeded(storyKey+' leaf order');
    for(let i=list.length-1;i>0;i--){
     const j=Math.floor(random()*(i+1));[list[i],list[j]]=[list[j],list[i]];
    }
   }
   list.forEach((q,i)=>{mesh.setMatrixAt(i,q.m);mesh.setColorAt(i,q.c);aS[i]=q.s;aLeaf.set([budTime(q),q.phase,q.depth,q.w],i*4);});
   g.setAttribute('aS',new THREE.InstancedBufferAttribute(aS,1));g.setAttribute('aLeaf',new THREE.InstancedBufferAttribute(aLeaf,4));mesh.castShadow=mesh.receiveShadow=true;mesh.customDepthMaterial=canopyDepth;mesh.frustumCulled=false;tree.add(mesh);return mesh;};
  const thin=(list,most)=>{if(list.length<=most)return list;const keep=most/list.length;let acc=0;return list.filter(()=>(acc+=keep)>=1&&(acc-=1,true));},most=leafBudget;
  {const veins=leafMap(tree0.leaf);if(canopyMat.map!==veins){canopyMat.map=veins;canopyMat.bumpMap=veins;canopyMat.color.setScalar(veins?1.12:1);canopyMat.needsUpdate=true;}}
  const drawnLeaves=thin(foliage,most),drawnFlowers=thin(blossom,most*.6);
  sprout(leafGeo(tree0.leaf),canopyMat,drawnLeaves);sprout(blossomGeo,blossomMat,drawnFlowers);sprout(FRUITS[sp.fruitShape]||FRUITS.round,appleMat,thin(apples,needle?Math.round(15+st.layout.size*1.9):sp.fruitSize>1.5?Math.round(24+st.layout.size*2.5):400));
  if(tipLeaves.length)naturalTips.push(sprout(leafGeo(tree0.leaf),canopyMat,tipLeaves));
  const donors=env.fall==='petals'?drawnFlowers:drawnLeaves;
  releaseBlade=null;
  if(!bare&&donors.length&&A.uKind.value===0&&!(env.fall==='leaves'&&needle)){
   const anchor=new THREE.Vector3(),bend=new THREE.Vector3();
   releaseBlade=()=>{
    for(let i=0;i<12;i++){
     const bud=donors[Math.floor(Math.random()*donors.length)];
     if(budTime(bud)+.28>F.uCur.value)continue;
     anchor.setFromMatrixPosition(bud.m);
     if(anchor.y>A.uFloor.value+.32)return anchor.add(bendOffset(bud.s,anchor,bend));
    }
    return null;
   };
  }
  if(app.woods){
   // Move the actual living model out of the work groups before the next
   // rebuild. Each tree keeps its own seasonal colours and vein textures.
   const model=new THREE.Group();
   model.add(...roots.children.slice(),...tree.children.slice());
   for(const m of model.children){
    if(m.material===rootMat)m.material=rootMat.clone();
    if(m.isInstancedMesh){
     m.material=swaying(m.material.clone());
     m.frustumCulled=true;
     m.customDepthMaterial=canopyDepth;
    }
   }
   return {model,base:GROUND_Y+lift,span,trunkRadius:env.trunkRadius};
  }
  const first=!bounds;bounds=box;fit(!first);
  const size=box.getSize(new THREE.Vector3()),c=box.getCenter(new THREE.Vector3()),r=env.rolling&&!built.bare?18:env.pl&&env.pl.built||env.set&&env.set.length&&!env.painted?15:Math.max(size.x,size.y)/2+2.5,back=r>14?34:20;
  treeLight={c,r,back};
  if(!walk.active)aimSun(c,shadowRadius(r),back);
 }
 const shadowRadius=automatic=>window.DodonaUI?.shadowDistance?.()||automatic;
 function aimSun(c,r,back){
  back=Math.max(back,r+12);
  // At sunrise a ridge can interrupt a ray from well outside the field
  // of view. Extend the depth towards the sun without widening the map.
  if(env.outerHeight&&!built.bare)back=Math.max(back,Math.min(110,26/Math.max(.2,sunDir.y)));
  sun.target.position.copy(c);sun.position.copy(c).addScaledVector(sunDir,back);
  const sc=sun.shadow.camera;
  if(sc.right===r&&sc.far===back+Math.max(25,r+4))return;
  Object.assign(sc,{left:-r,right:r,top:r,bottom:-r,near:1,far:back+Math.max(25,r+4)});
  sc.updateProjectionMatrix();
 }
 // Walk can go well beyond the tree's shadow map. Keep the light centred
 // locally, snapping in light space so stationary shadows don't crawl.
 let treeLight,walkerBody;
 const lightX=new THREE.Vector3(),lightY=new THREE.Vector3(),focus=new THREE.Vector3();
 function walkLight(){
  const r=shadowRadius(12),step=2*r/sun.shadow.mapSize.width;
  lightX.set(sunDir.z,0,-sunDir.x);
  if(lightX.lengthSq()<1e-10)lightX.set(1,0,0);
  lightX.normalize();lightY.crossVectors(sunDir,lightX);
  focus.copy(camera.position);
  for(const axis of [lightX,lightY,sunDir]){
   const n=focus.dot(axis);
   focus.addScaledVector(axis,Math.round(n/step)*step-n);
  }
  aimSun(focus,r,32);
 }

 // Camera framing keeps the current viewing direction and eases toward the new target.
 const goal={pos:null,target:null,t:1},defaultDir=new THREE.Vector3(.32,.1,1).normalize();
 // The view is offset so the tree sits in the part of the stage the floating panels leave free.
 // A wider lens keeps the orbit camera inside the atrium, between galleries.
 function confineAtrium(){
  const base=GROUND_Y+land.position.y;
  const limit=(p,r)=>p.set(THREE.MathUtils.clamp(p.x,-r,r),THREE.MathUtils.clamp(p.y,base+.46,base+7.82),THREE.MathUtils.clamp(p.z,-r,r));
  limit(controls.target,3.98);limit(camera.position,6.91);
  camera.lookAt(controls.target);
 }
 function fit(animate,toward,viewport){if(!bounds||walk.active)return;
  const inside=env.variant==='backrooms'&&!built.bare;
  camera.fov=inside?68:30;camera.updateProjectionMatrix();
  const B=frameBox||bounds,size=B.getSize(new THREE.Vector3()),c=B.getCenter(new THREE.Vector3()),I=viewport||app.insets();if(!I.w||!I.h)return;if(!frameBox&&stageSet&&stageSet.count&&!env.painted&&document.body.dataset.mode!=='print')size.x=Math.max(size.x,stageSet.extent*2);if(!frameBox&&(env.pl?.urban||env.pl?.roof||env.pl?.cosmic||env.pl?.polar||env.pl?.cave)&&document.body.dataset.mode!=='print'){size.x=Math.max(size.x,10.8);size.y=Math.max(size.y,4.8);}
  camera.setViewOffset(I.w,I.h,(I.r-I.l)/2,(I.b-I.t)/2,I.w,I.h);const fw=Math.max(.25,(I.w-I.l-I.r)/I.w),fh=Math.max(.35,(I.h-I.t-I.b)/I.h);
  const half=THREE.MathUtils.degToRad(camera.fov/2),dist=Math.max(size.y/2/(Math.tan(half)*fh),size.x/2/(Math.tan(half)*camera.aspect*fw))*1.1+1;
  controls.maxDistance=inside?7.12:Math.max(34,dist*1.2);const dir=toward?toward.clone():goal.pos?camera.position.clone().sub(controls.target).normalize():defaultDir.clone();if(dir.y<.08)dir.y=.08;dir.normalize();
  const pos=c.clone().addScaledVector(dir,dist);if(!animate){camera.position.copy(pos);controls.target.copy(c);goal.pos=pos;goal.target=c;goal.t=1;return;}
  goal.from={pos:camera.position.clone(),target:controls.target.clone()};goal.pos=pos;goal.target=c;goal.t=0;}
 const {post,setHand,blendHands,measureFixtures,renderLit,fixtures}=createPost();
 let userMoved=false;controls.addEventListener('start',()=>{goal.t=1;userMoved=true;});
 if(app.woods){
  // Woods owns one camera, shadow pass and animation loop. The editor
  // controls, weather, player and single-tree backdrop stay out of it.
  scene.clear();scene.environment=null;
  canvas.setAttribute('aria-label','All trees in this wood. Drag to orbit, scroll to zoom and select a tree to follow its story.');
  function growTree(design,leafBudget){
   const layout=M.layout(design),s=M.sceneOf(design);
   storyKey=identityOf(design);
   env.place=s.place;env.season=s.season;env.pl={};env.set=[];
   app.look=({node})=>{
    const gi=M.girth(design,node,design.print,layout);
    const bark=mix(node.parent?'#64503d':'#4b3c30',M.TYPES[node.type].bark,.22);
    return {gi,tb:M.tubes(node,design.print,gi),bark,deco:[]};
   };
   const tree=rebuild({design,layout,score:window.TreeMusic.score(design),leafBudget});
   return {...tree,site:siteFor(s),climate:climateFor(s),setting:s};
  }
  const liquid=water.material;
  liquid.defines.WOODS_WATER=1;liquid.side=THREE.DoubleSide;liquid.transparent=true;
  liquid.forceSinglePass=true;liquid.depthWrite=false;
  const reflectionTarget=new THREE.Vector3();
  function reflect(sheet,field,t,dt){
   W.uWakeOn.value=+wake.advance(dt,false);
   W.uDirW.value.set(.96,.28);W.uWind.value=.41;W.uGust.value=.52+.23*Math.sin(t);
   W.uDriftA.value.set(t*.027,t*.018);W.uDriftB.value.set(t*.018,t*.009);
   W.uRoll.value=t*1.65;W.uPhase.value=t*.63;
   W.uDim.value=Math.max(.38,Math.min(1,sun.intensity*.43));
   W.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity/2.6);
   W.uSky.value.copy(field.top);W.uHorizon.value.copy(field.mist);
   W.uHasSky.value=+!!field.panorama;W.tSky.value=field.panorama||null;
   W.uMirror.value=0;
   if(camera.position.y<.09||quality.mirror<=320||!field.waterVisible(camera))return;
   W.uMirror.value=.78;
   mirrorCam.fov=Math.min(110,camera.fov*2);mirrorCam.aspect=1;
   mirrorCam.near=.076;mirrorCam.far=camera.far;
   mirrorCam.position.copy(camera.position);mirrorCam.position.y*=-1;
   if(field.walking)camera.getWorldDirection(reflectionTarget).add(camera.position);
   else reflectionTarget.copy(controls.target);
   reflectionTarget.y*=-1;
   mirrorCam.lookAt(reflectionTarget);mirrorCam.updateProjectionMatrix();mirrorCam.updateMatrixWorld();
   W.uTex.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
   const old=renderer.getRenderTarget(),planes=renderer.clippingPlanes,shadows=renderer.shadowMap.autoUpdate;
   clip.constant=-.014;
   sheet.visible=false;renderer.clippingPlanes=[clip];renderer.shadowMap.autoUpdate=false;
   try{renderer.setRenderTarget(mirror);renderLit(mirrorCam);}
   finally{
    renderer.setRenderTarget(old);sheet.visible=true;
    renderer.clippingPlanes=planes;renderer.shadowMap.autoUpdate=shadows;
   }
  }
  function configure(preset){
   quality=preset;
   if(sun.shadow.mapSize.width!==quality.shadow){
    sun.shadow.map?.dispose();sun.shadow.map=null;
    sun.shadow.mapSize.set(quality.shadow,quality.shadow);
   }
   mirror.setSize(quality.mirror,quality.mirror);sizeSurface();
  }
  function draw({style,styles,rays,night,base,shaft,origin,dive,time,motion}){
   if(styles)blendHands(styles);
   else if(post.name!==style)setHand(style);
   post.u.uReef.value.set(dive,motion?time:-1,motion?dive:0);
   post.u.uShaftCenter.value.set(origin.x,origin.z);
   sunDir.subVectors(sun.position,sun.target.position).normalize();
   const shadow=sun.shadow,sc=shadow.camera,texel=(sc.right-sc.left)/shadow.mapSize.width;
   shadow.normalBias=Math.min(.02,.72*texel);
   shadow.bias=-Math.min(.018,.6*texel)/(sc.far-sc.near);
   W.uShadeBias.value=shadow.bias-shadow.normalBias*sunDir.y/(sc.far-sc.near);
   W.uSunShadow.value=Math.min(1,shadow.intensity/.75);
   drawWebGL(measureFixtures(),rays,base,night,shaft);
  }
  function breeze(t,span){
   U.uTime.value=t;U.uTurb.value=.19;U.uSpan.value=span;
   U.uBend.value.set(.088+.046*Math.sin(t*.93),0,.043*Math.cos(t*.45));
   F.uSunV.value.subVectors(sun.position,sun.target.position).normalize().transformDirection(camera.matrixWorldInverse);
   F.uThru.value=Math.min(.62,sun.intensity*.19);
  }
  return {scene,camera,renderer,controls,sun,canvas,growTree,breeze,seeded,glowTex,nature,GT,skyFor,
   draw,dressSurfaces,configure,get quality(){return quality;},resize:sizeSurface,buildSettlement,cascadeMaterial,patina,rim,
   liquid,reflect,waterShadow:water.onBeforeRender,wake,groundNoise:fbm,shared:o=>o===liquid||o===canopyDepth||isShared(o),loaded:()=>texturesIn};
 }
 const walk=app.walker=createWalker({
  camera,controls,host,ground:GROUND_Y,site:()=>env,
  splash:(...v)=>{if(!env.frozen)wake.splash(...v);},
  contact:contacts.resolve,
  colliders:range=>collectWalkShapes(THREE,scene,range),
  surface(x,z){
   const deck=habitat.crossingAt(x,z);
   if(deck!==null)return {height:deck+land.position.y,land:true,water:null};
   // The raised bed is solid all the way across. Small planters can
   // have coping thinner than the collision threshold for street trim.
   const pit=settlement?.pit;
   if(env.pl.urban&&pit?.visible&&Math.abs(x)<=2.47*pit.scale.x&&Math.abs(z)<=2.47*pit.scale.z)
    return {height:pit.scale.y+land.position.y,land:true,water:null};
   const soil=setGroundAt(x,z);
   // Planting clearances are not barriers. Use the visible footprint of
   // the floor here, leaving walls and curbs to the collision system.
   if(env.pl.roof)soil.land=Math.abs(x)<8.45&&Math.abs(z)<7.5;
   if(env.variant==='backrooms')soil.land=Math.abs(x)<18&&Math.abs(z)<18;
   if(env.pl.falls&&z<=-10&&z>=-13)soil.land=true;
   const swimmable=water.visible&&!env.pl.acid&&!env.pl.cliffFalls;
   return {height:soil.height+land.position.y,land:soil.land,water:swimmable?water.position.y-GROUND_Y:null};
  },
  blocked:(x,z)=>env.pl.precipice&&cliffRim(x,z)>-.32,
  activate(){
   scene.traverse(clearFade);goal.t=1;userMoved=true;camera.clearViewOffset();
   if(!walkerBody){walkerBody=createWalkBody(THREE);scene.add(walkerBody.root);}
  },
  pose:state=>walkerBody.pose(state),
  deactivate(){
   walkerBody.exit();
   if(treeLight)aimSun(treeLight.c,shadowRadius(treeLight.r),treeLight.back);
   alignCamera(false);
  }
 });
 app.refit=()=>{if(!walk?.active){userMoved=false;fit(true);}};

 // What kind each block is: a small tag beside it, kept clear of the others (the block that is playing or selected goes first, then story order).
 const labels=$('stageLabels'),taken=[];
 function placeTags(st,gd){if(!st.kinds||gd||built.bare){return;}const r=host.getBoundingClientRect();taken.length=0;
  labels.classList.toggle('near',!!hoverId);const first=x=>st.playing>=0&&x.depth===st.playing?0:x.id===hoverId?1:x.id===st.selected?1.5:2;for(const rec of [...items].sort((a,b)=>first(a)-first(b)||a.depth-b.depth||a.order-b.order)){const tag=rec.tag;if(!tag)continue;pv.copy(rec.at).add(bendOffset(rec.sAt,rec.at,pb));const hidden=reveal?.ids.has(rec.id)&&rec.grow.value<rec.sAt;pv.project(camera);
   const x=(pv.x+1)/2*r.width,y=(1-pv.y)/2*r.height,w=tag.offsetWidth||60,clash=taken.some(b=>x<b.x+b.w+4&&x+w+4>b.x&&Math.abs(y-b.y)<19),show=!hidden&&pv.z<1&&!clash&&x>0&&y>0&&x<r.width&&y<r.height;
   tag.style.opacity=show?1:0;if(!show)continue;taken.push({x,y,w});tag.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;tag.classList.toggle('on',first(rec)===0);tag.classList.toggle('hot',first(rec)>0&&first(rec)<2);}}
 // Picking and hover labels.
 // Picking projects points on each bent centreline to the screen, so it matches what the wind has moved.
 const tip=$('stageTip'),pv=new THREE.Vector3(),pb=new THREE.Vector3();let down=null,hover=null,hoverId=null;
 function pick(ev){if(app.viewer||built.kit)return null;const r=canvas.getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top,focal=r.height/2/Math.tan(THREE.MathUtils.degToRad(camera.fov/2));let best=null,bestD=Infinity;
  for(const c of pickPoints){pv.copy(c.p).add(bendOffset(c.s,c.p,pb));const dist=pv.distanceTo(camera.position);pv.project(camera);if(pv.z>1)continue;
   const d=Math.hypot((pv.x+1)/2*r.width-x,(1-pv.y)/2*r.height-y)-(c.r/dist*focal+5);if(d<bestD){bestD=d;best=c;}}
  return best&&bestD<=0?best:null;}
 host.addEventListener('pointerdown',ev=>{down={x:ev.clientX,y:ev.clientY};});
 host.addEventListener('pointerup',ev=>{if(down&&Math.hypot(ev.clientX-down.x,ev.clientY-down.y)<5){const hit=pick(ev);if(!app.viewer&&!built.kit)app.select(hit?.id??null,hit?.port);}down=null;});
 host.addEventListener('pointermove',ev=>{hover=ev;});
 host.addEventListener('pointerleave',()=>{hover=null;hoverId=null;tip.hidden=true;canvas.classList.remove('pointing');});
 function updateHover(st){if(!hover)return;const ev=hover;hover=null;const hit=down?null:pick(ev),item=hit&&st.layout.get(hit.id);canvas.classList.toggle('pointing',!!item);tip.hidden=!item;hoverId=item?hit.id:null;if(!item)return;
  const r=host.getBoundingClientRect(),n=item.node,pitch=n.type==='leaf'?' · '+M.note(M.resonance(item,st.design)).name:'';
  const type=M.TYPES[n.type].label,sub=[n.label!==type?type:'',pitch.slice(3),M.crownTraits(n).meaning].filter(Boolean).join(' · ');
  const lines=hit.port!==undefined?['Open bud','Click, then choose a block to grow here']:[n.label,sub];tip.replaceChildren(Object.assign(document.createElement('strong'),{textContent:lines[0]}),...(lines[1]?[Object.assign(document.createElement('span'),{textContent:lines[1]})]:[]));
  tip.style.left=Math.max(-8,Math.min(ev.clientX-r.left,r.width-tip.offsetWidth-20))+'px';tip.style.top=Math.max(ev.clientY-r.top,tip.offsetHeight+16)+'px';}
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

 function drawWebGL(lampCount,rays,base,night,shaft){
  if(post.on){
   post.u.uLampCount.value=lampCount;
   const fog=scene.fog;
   post.u.uInkFog.value.set(fog?.near??0,fog?.far??camera.far,fog?.density??0);
   post.u.uBase.value=base;
   post.u.uShaft.value=shaft;
   post.u.uNear.value=camera.near;post.u.uFar.value=camera.far;renderer.setRenderTarget(post.rt);renderLit(camera);
   post.u.uShadowDepth.value=sun.shadow.map?.texture||null;
   post.u.uRays.value=post.u.uShadowDepth.value?rays:0;
   post.u.uNight.value=night;
   if(post.u.uAO.value>0){
    post.u.uContactFine.value=quality.steps>=20;
    post.nearby.setSize(Math.ceil(post.rt.width/2),Math.ceil(post.rt.height/2));
    renderer.setRenderTarget(post.nearby);renderer.render(post.contacts,post.cam);
   }
   if(post.u.uBloom.value>.001)post.bloom();
   if(post.u.uRays.value>0){
    post.u.uLightWidth.value=sun.shadow.camera.right-sun.shadow.camera.left;
    post.u.uRaySteps.value=12+Math.round((quality.steps||16)*1.5);
    renderer.setRenderTarget(post.volume);renderer.render(post.scattering,post.cam);
   }
   if(post.u.uPaint.value>0){renderer.setRenderTarget(post.paint);renderer.render(post.easel,post.cam);}renderer.setRenderTarget(null);renderer.render(post.stage,post.cam);}else renderLit(camera);
 }
 function createPost(){
 // The post pass uses scene depth for contact shading, shafts of light and ink outlines.
 // Old tale runs a smoothing pass first, then maps the brushwork to mineral colours.
 const V3=(x,y,z)=>new THREE.Vector3(x,y,z),HANDS={photo:{ao:.56,grain:0,bloom:.115},
  real:{ao:.9,sharp:.24,sat:1.08,con:1.065,vig:.17,bloom:.33,grain:.075},
  qinglu:{paint:3.4,map:1,edge:1,gain:1.08,edgeCol:'#1b1e20',farEdge:'#a37a26',paper:.8,paperCol:'#e6cf9f',sat:1.05,con:1.02,vig:.15,grain:.3},
  russian:{sat:.48,con:.94,shadow:V3(1,.93,.83),light:V3(1.14,1,.8),vig:.52,grain:1.03},
  anime:{poster:6,edge:.57,edgeCol:'#192239',farEdge:'#4b6386',sat:1.21,con:.99,bloom:.13,
   grain:0,shadow:V3(.93,.99,1.18),light:V3(1.09,1.09,1.14),gain:1.22}};
 // Position, radiance, orientation and inner/outer penumbra of the
 // strongest nearby lights. Both renderers consume this same list.
 const fixtures=new Float32Array(8*12),lightPos=new THREE.Vector3(),lightDir=new THREE.Vector3();
 const candidates=[];
 const lightingDistance=()=>window.DodonaUI?.lightingDistance?.()||0;
 // Fade the source over the last fifth of the camera range. The fixture's
 // own falloff and physical reach stay the same.
 function measureFixtures(){
  const range=post.u.uLightingDistance.value=lightingDistance();
  candidates.length=0;
  scene.traverseVisible(l=>{
   if(!(l.isSpotLight||l.isPointLight)||l.intensity<.01)return;
   const d=l.getWorldPosition(lightPos).distanceToSquared(camera.position);
   const intensity=l.intensity;
   const power=range?intensity*(1-THREE.MathUtils.smoothstep(Math.sqrt(d),range*.8,range)):intensity;
   candidates.push({l,intensity,power,weight:power/(1+d)+(power&&l.userData.beacon?100:0)});
  });
  candidates.sort((a,b)=>b.weight-a.weight);
  let count=Math.min(8,candidates.length);
  while(count&&candidates[count-1].power===0)count--;
  for(let i=0;i<count;i++){
   const {l,power}=candidates[i],spot=l.isSpotLight;
   l.getWorldPosition(lightPos);
   if(spot)l.target.getWorldPosition(lightDir).sub(lightPos).normalize();
   else lightDir.set(0,0,0);
   const j=i*12;
   lightPos.toArray(fixtures,j);fixtures[j+3]=l.distance||24;
   fixtures[j+4]=l.color.r*power;fixtures[j+5]=l.color.g*power;fixtures[j+6]=l.color.b*power;
   fixtures[j+7]=spot?Math.cos(l.angle):0;
   lightDir.toArray(fixtures,j+8);fixtures[j+11]=spot?Math.cos(l.angle*(1-l.penumbra)):l===bounce?-1:0;
  }
  return count;
 }
 // Keep WebGL's light count stable and restore animation inputs.
 function renderLit(view){
  if(!lightingDistance())return renderer.render(scene,view);
  if(view===mirrorCam)measureFixtures();
  for(const {l,power} of candidates)l.intensity=power;
  try{renderer.render(scene,view);}
  finally{for(const {l,intensity} of candidates)l.intensity=intensity;}
 }
 const post=(()=>{const rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:compact?0:4,depthTexture:new THREE.DepthTexture(4,4)}),paint=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,depthBuffer:false}),
   volume=new THREE.WebGLRenderTarget(2,2,{type:THREE.HalfFloatType,format:THREE.RGFormat,depthBuffer:false}),
   nearby=new THREE.WebGLRenderTarget(2,2,{type:THREE.HalfFloatType,depthBuffer:false}),
   u={tContact:{value:nearby.texture},uContactFine:{value:false},tVolume:{value:volume.texture},tColor:{value:rt.texture},tPaint:{value:paint.texture},tDepth:{value:rt.depthTexture},uPx:{value:new THREE.Vector2(1,1)},uPxA:{value:new THREE.Vector2(1,1)},uTime:U.uTime,uNear:{value:.1},uFar:{value:300},
    uSunShadow:W.uSunShadow,uShadowDepth:{value:null},uSunSpace:{value:sun.shadow.matrix},uReef:{value:new THREE.Vector3()},uRays:{value:0},uRayTint:{value:sun.color},uRaySun:{value:sunDir},uLightingDistance:{value:0},uLightWidth:{value:36},uRaySteps:{value:32},
    uFixture:{value:fixtures},uLampCount:{value:0},uNight:{value:0},uAO:{value:0},uShaft:{value:0},uShaftCenter:{value:new THREE.Vector2()},uBase:{value:GROUND_Y},uEye:{value:camera.matrixWorld},uProjectionInv:{value:camera.projectionMatrixInverse},
    uPaint:{value:0},uPoster:{value:0},uEdge:{value:0},uPaper:{value:0},uSat:{value:1},uCon:{value:1},uVig:{value:0},uGrain:{value:0},uInkFog:{value:new THREE.Vector3()},uBloom:{value:0},uSharp:{value:0},uMap:{value:0},uGain:{value:1},uEdgeCol:{value:new THREE.Color()},uFarEdge:{value:new THREE.Color()},uPaperCol:{value:new THREE.Color('#ffffff')},uShadow:{value:V3(1,1,1)},uLight:{value:V3(1,1,1)}};
  const vertexShader='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',noise=`float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
`;
  // Project samples up the refracted sunlight direction onto the same
  // moving wave field for the overhead surface, rays and floor highlights.
  const seaLight=`
vec2 seaCoord(vec3 p){
 return p.xz+uRaySun.xz*((14.+uBase-p.y)/uRaySun.y);
}
float aperture(vec2 p){
 float t=max(0.,uReef.y);
 vec2 uv=p*.34;
 uv+=vec2(.24*sin(uv.y*2.+t*.34),.19*cos(uv.x*2.7-t*.29));
 float clouds=vn(uv+vec2(.075,-.041)*t);
 float folds=vn(uv*2.58+vec2(-.096,.037)*t);
 float lens=smoothstep(.43,.76,.72*clouds+.28*folds);
 return lens*lens*(.54+.46*folds);
}
float caustic(vec2 p){
 float t=max(0.,uReef.y);
 vec2 w=p*1.42+vec2(.16,-.1)*t;
 w+=.46*sin(w.yx*1.71+t*vec2(.37,.54));
 vec2 a=abs(vec2(vn(w),vn(w*1.65+.23*t))-.5);
 return exp(-22.*min(a.x,a.y))*(.32+.68*vn(w*.6));
}`;
  const brush=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader,fragmentShader:`uniform sampler2D tColor;uniform vec2 uPxA;uniform float uPaint;varying vec2 vUv;
${noise}vec3 tone(vec2 uv){vec3 c=texture2D(tColor,uv).rgb;return c/(1.+lum(c));}
// Centre every brush on the source pixel. A screen-space warp displaces
// the paint relative to the depth outlines whenever the camera moves.
void main(){float R=uPaint;vec2 uv=vUv;vec3 c0=tone(uv);vec4 acc=vec4(0.);
 for(int k=0;k<8;k++){vec3 m=c0,s=c0*c0;float w=1.;
  for(int r=1;r<=3;r++)for(int a=-1;a<=1;a++){float ang=(float(k)+float(a)*.34)*.7854,g=exp(-.16*float(r*r));vec3 c=tone(uv+vec2(cos(ang),sin(ang))*float(r)/3.*R*uPxA);m+=c*g;s+=c*c*g;w+=g;}
  m/=w;s=abs(s/w-m*m);float wt=pow(1.+(s.r+s.g+s.b)*2500.,-6.);acc+=vec4(m*wt,wt);}
 vec3 c=acc.rgb/max(acc.a,1e-20);gl_FragColor=vec4(c/(1.-min(lum(c),.97)),1.);}`}));brush.frustumCulled=false;
  // Half-resolution, depth-bounded single scattering. Integrate several
  // light-space samples per output pixel without a temporal history.
  const air=new THREE.Mesh(brush.geometry,new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader,fragmentShader:`
#include <packing>
uniform mat4 uEye,uProjectionInv,uSunSpace;
uniform sampler2D tDepth,uShadowDepth;
uniform vec3 uRaySun,uReef;
uniform float uSunShadow;
uniform float uBase,uLightWidth,uLightingDistance;
uniform int uRaySteps;
varying vec2 vUv;
${noise}
${seaLight}
void main(){
 vec4 view=uProjectionInv*vec4(vUv*2.-1.,texture2D(tDepth,vUv).r*2.-1.,1.);
 vec3 rel=mat3(uEye)*(view.xyz/view.w);
 float distanceToSurface=length(rel),d=min(uLightingDistance>0.?uLightingDistance:38.,distanceToSurface);
 vec3 dir=rel/max(.0001,distanceToSurface),eye=uEye[3].xyz;
 float dy=abs(dir.y)<.0001?.0001:dir.y;
 vec2 ends=(vec2(uReef.x>0.?-24.:-.4,14.)+uBase-eye.y)/dy;
 float begin=max(0.,min(ends.x,ends.y)),end=min(d,max(ends.x,ends.y));
 float stride=max(0.,end-begin)/float(uRaySteps);
 // Each 2x2 tile covers four different substeps. Scramble the tile
 // origin spatially so the low preset doesn't produce a regular grid.
 vec2 pixel=floor(gl_FragCoord.xy);
 vec2 tile=floor(pixel*.5);
 vec3 seed=fract(tile.xyx*vec3(.1031,.103,.0973));
 seed+=dot(seed,seed.yzx+33.33);
 float jitter=fract((seed.x+seed.y)*seed.z)+dot(pixel-2.*tile,vec2(.5,.25));
 vec3 origin=(uSunSpace*vec4(eye,1.)).xyz,delta=mat3(uSunSpace)*dir;
 float energy=0.;
 vec2 offset=vec2(.56,0.)/uLightWidth;
 for(int i=0;i<uRaySteps;i++){
  if(stride<=0.)break;
  float t=begin+(float(i)+fract(jitter+.618034*float(i)))*stride;
  vec3 q=origin+delta*t,ndc=q*2.-1.;
  float coverage=(1.-smoothstep(.71,.987,length(ndc.xy)))*(1.-smoothstep(.8,.987,abs(ndc.z)));
  offset=mat2(-.73737,.67549,-.67549,-.73737)*offset;
  if(uReef.x>0.){
   // Open water scatters light even outside the tree's shadow map.
   vec3 at=eye+dir*t;
   float vis=1.;
   if(coverage>0.)vis-=uSunShadow*coverage*step(unpackRGBAToDepth(textureLod(uShadowDepth,q.xy,0.)),q.z-.0003);
   float light=aperture(seaCoord(at));
   float transmission=exp(-.047*(14.+uBase-at.y)-.076*t);
   energy+=vis*(.006+.49*light)*transmission*smoothstep(.08,1.15,t);
   continue;
  }
  if(coverage<=0.)continue;
  float depth=q.z-.0003;
  if(unpackRGBAToDepth(textureLod(uShadowDepth,q.xy,0.))<depth)continue;
  // A bright opening beside a blocker creates a narrow shaft. A fully
  // exposed clearing only gets the weak, broad scattering component.
  float shade=1.-step(depth,unpackRGBAToDepth(textureLod(uShadowDepth,q.xy+offset,0.)));
  float y=eye.y+dir.y*t-uBase;
  float mist=(1.-smoothstep(4.,14.,y))*smoothstep(-.4,.6,y);
  energy+=coverage*mist*(.004+.091*shade)*smoothstep(.15,1.8,t)/(1.+.075*t);
 }
 float facing=max(0.,dot(dir,uRaySun));
 float phase=1.+.45*facing+1.4*pow(facing,8.);
 if(uReef.x>0.)phase*=.18+.68*smoothstep(-.2,.64,dir.y);
 gl_FragColor=vec4(.72*(1.-exp(-energy*stride*phase)),d,0.,1.);
}`}));
  air.frustumCulled=false;
  // HDR light pyramid shared by WebGL and the connected Woods stage.
  // Keep all targets linear until the main pass applies the selected look.
  u.tGlow={value:null};
  const glowScene=new THREE.Scene(),layers=[],camera2D=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const inputs={tSource:{value:null},tWide:{value:null},tDepth:u.tDepth,uProjectionInv:u.uProjectionInv,
   uLightingDistance:u.uLightingDistance,uOperation:{value:0}};
  const glowQuad=new THREE.Mesh(brush.geometry,new THREE.ShaderMaterial({uniforms:inputs,depthWrite:false,depthTest:false,vertexShader,fragmentShader:`
   varying vec2 vUv;
   uniform sampler2D tSource,tWide,tDepth;
   uniform mat4 uProjectionInv;
   uniform int uOperation;
   uniform float uLightingDistance;
   vec3 sourceAt(vec2 uv){
    vec3 color=max(vec3(0.),texture2D(tSource,uv).rgb);
    float peak=max(color.r,max(color.g,color.b)),soft=clamp(peak-.45,0.,.8);
    color*=min(6.,max(.625*soft*soft,peak-.85))/max(.001,peak);
    if(uLightingDistance>0.&&peak>.45){
     vec4 view=uProjectionInv*vec4(uv*2.-1.,texture2D(tDepth,uv).r*2.-1.,1.);
     color*=1.-smoothstep(.8*uLightingDistance,uLightingDistance,length(view.xyz/view.w));
    }
    return color;
   }
   void main(){
    vec2 uv=vUv;
    vec2 o=(uOperation==0?.51:1.)/vec2(textureSize(tSource,0));
    if(uOperation==2)o=.63/vec2(textureSize(tWide,0));
    vec2 j=vec2(o.x,-o.y);vec3 c;
    if(uOperation==0)c=.25*(sourceAt(uv+o)+sourceAt(uv-o)+sourceAt(uv+j)+sourceAt(uv-j));
    else{
     vec3 ring=texture2D(tWide,uv+o).rgb+texture2D(tWide,uv-o).rgb+texture2D(tWide,uv+j).rgb+texture2D(tWide,uv-j).rgb;
     c=mix(texture2D(tSource,uv).rgb,.25*ring,uOperation==2?.73:.5);
    }
    gl_FragColor=vec4(c,1.);
   }`}));
  glowQuad.frustumCulled=false;glowScene.add(glowQuad);
  function bloom(){
   const steps=quality.steps||12,levels=steps>=20?5:steps>=12?4:3;
   let k=0;
   function pass(op,source,wide,w,h){
    const dst=layers[k++]??=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,depthBuffer:false});
    dst.setSize(w,h);inputs.uOperation.value=op;inputs.tSource.value=source.texture;inputs.tWide.value=wide.texture;
    renderer.setRenderTarget(dst);renderer.render(glowScene,camera2D);
    return dst;
   }
   let light=rt;
   for(let i=0;i<levels;i++){
    light=pass(i?1:0,light,light,Math.ceil(light.width/2),Math.ceil(light.height/2));
    if(Math.min(light.width,light.height)<3)break;
   }
   for(let i=k-2;i>=0;i--){
    const src=layers[i];light=pass(2,src,light,src.width,src.height);
   }
   while(layers.length>k)layers.pop().dispose();
   u.tGlow.value=light.texture;
  }
  const depthView=`
float lin(vec2 uv){float z=textureLod(tDepth,uv,0.).x*2.-1.;return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear));}
vec3 viewAt(vec2 uv,float z){
 vec3 p=(uProjectionInv*vec4(uv*2.-1.,1.,1.)).xyz;
 return p*(z/max(.001,-p.z));
}`;
  // As in WebGPU contactLight, gather at half size, then reconstruct at
  // the receiving pixel's depth. No history buffer or per-frame noise.
  const contacts=new THREE.Scene();
  const gather=new THREE.Mesh(brush.geometry,new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader,fragmentShader:`
uniform sampler2D tColor,tDepth;
uniform mat4 uProjectionInv;
uniform vec2 uPx;
uniform float uNear,uFar;
uniform bool uContactFine;
varying vec2 vUv;
${depthView}
// Choose the neighbouring surface nearest to p on each axis. Derivatives
// across a foreground silhouette would incorrectly tilt the ground normal.
vec3 tangentAt(vec2 uv,vec3 p,vec2 stepUV){
 vec3 a=p-viewAt(uv-stepUV,lin(uv-stepUV));
 vec3 b=viewAt(uv+stepUV,lin(uv+stepUV))-p;
 return dot(a,a)<dot(b,b)?a:b;
}
void main(){
 vec2 uv=(floor(vUv/uPx)+.5)*uPx;
 vec3 p=viewAt(uv,lin(uv));float dist=length(p);
 if(dist>=62.){gl_FragColor=vec4(0.,0.,0.,min(dist,999.));return;}
 vec3 face=cross(tangentAt(uv,p,vec2(uPx.x,0.)),tangentAt(uv,p,vec2(0.,uPx.y)));
 vec3 n=face*inversesqrt(max(1e-18,dot(face,face)));
 float pixelSize=2.*dist*uPx.y*uProjectionInv[1][1];
 float radius=clamp(.65/max(.0001,pixelSize),5.,46.);
 float reach=clamp(2.*radius*pixelSize,.095,1.15);
 vec2 pixel=floor(gl_FragCoord.xy);
 float rotation=fract(52.982*fract(dot(pixel,vec2(.06711056,.00583715))));
 float phase=fract(dot(pixel,vec2(.75487767,.56984029)));
 float shade=0.;vec3 bleed=vec3(0.);
 int spokes=uContactFine?8:6,count=uContactFine?3:2;
 for(int i=0;i<spokes;i++){
  float a=(float(i)+rotation)*6.283185/float(spokes);
  vec2 dir=vec2(cos(a),sin(a))*uPx;
  float jitter=fract(phase+float(i)*.618034);
  float horizon=0.;vec2 hit=uv;
  for(int j=0;j<count;j++){
   float s=(float(j)+.1+.9*jitter)/float(count);
   vec2 at=(floor((uv+dir*(1.35+radius*s*s))/uPx)+.5)*uPx;
   if(any(lessThan(at,vec2(0.)))||any(greaterThan(at,vec2(1.))))continue;
   vec3 offset=viewAt(at,lin(at))-p;float len=max(.0001,length(offset));
   float falloff=(1.-smoothstep(.08,1.,len/reach))*(1.-.88*smoothstep(.08,1.,s*s));
   float h=max(0.,(dot(n,offset)-.0035)/len-.045)*falloff;
   if(h>horizon){horizon=h;hit=at;}
  }
  shade+=horizon;
  bleed+=min(textureLod(tColor,hit,0.).rgb,vec3(1.6))*horizon;
 }
 float darkness=min(.7,shade*1.85/float(spokes))*(1.-smoothstep(30.,62.,dist));
 gl_FragColor=vec4(darkness*(1.-min(vec3(.56),bleed*.15)),dist);
}`}));
  gather.frustumCulled=false;contacts.add(gather);
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader,fragmentShader:glsl(`uniform sampler2D tColor,tPaint,tDepth,tGlow;
#include <packing>
uniform mat4 uEye,uProjectionInv;
uniform sampler2D tVolume;
uniform vec3 uRayTint,uRaySun,uReef;
uniform float uSunShadow;
uniform mat4 uSunSpace;
uniform sampler2D uShadowDepth;
uniform float uRays;
uniform float uAO,uShaft,uBase,uNight,uLightingDistance;
uniform vec2 uShaftCenter;
uniform vec4 uFixture[24];
uniform int uLampCount;
uniform vec2 uPx;uniform float uTime,uNear,uFar,uPaint,uPoster,uEdge,uPaper,uSat,uCon,uVig,uGrain,uBloom,uSharp,uMap,uGain;uniform vec3 uInkFog,uEdgeCol,uFarEdge,uPaperCol,uShadow,uLight;varying vec2 vUv;
${noise}${seaLight}
uniform sampler2D tContact;
${depthView}
vec3 contact(vec2 uv,float d){
 ivec2 size=textureSize(tContact,0);
 vec2 st=uv*vec2(size)-.5;
 ivec2 origin=ivec2(floor(st+.5));
 float tolerance=.008+d*(.006+16.*uPx.y*uProjectionInv[1][1]);
 vec3 value=vec3(0.);float weights=.007;
 for(int i=0;i<9;i++){
  ivec2 at=origin+ivec2(i%3-1,i/3-1);
  vec4 tap=texelFetch(tContact,clamp(at,ivec2(0),size-1),0);
  vec2 delta=vec2(at)-st;
  float weight=exp2(-.95*dot(delta,delta))*(1.-smoothstep(.35,1.,abs(tap.w-d)/tolerance));
  value+=weight*tap.xyz;weights+=weight;
 }
 return value/weights;
}
// Upsample across equal depths only. A tiny foreground twig must not
// borrow bright air from the distant tree behind it.
float shaftLight(vec2 uv,float distanceToSurface){
 // Filter farther along a shaft than across it to preserve fine gaps.
 vec3 sun=transpose(mat3(uEye))*uRaySun;
 vec2 axis=sun.xy+sun.z*viewAt(uv,1.).xy;
 axis*=inversesqrt(max(.00001,dot(axis,axis)));
 vec2 size=vec2(textureSize(tVolume,0));
 vec2 along=1.75*axis/size,across=1.16*vec2(-axis.y,axis.x)/size;
 float d=min(distanceToSurface,uLightingDistance>0.?uLightingDistance:38.),sum=0.,weights=.001;
 for(int j=-1;j<=1;j++)for(int i=-2;i<=2;i++){
  vec2 a=texture2D(tVolume,uv+float(i)*along+float(j)*across).rg;
  float gap=(a.g-d)/(.13+.061*d);
  float w=(1.-.15*float(i*i))*(1.-.48*float(j*j))/(1.+gap*gap);
  sum+=a.r*w*min(1.,d/max(.001,a.g));weights+=w;
 }
 return sum/weights;
}
// Integrate a soft cone from the cave opening to the first visible surface.
vec3 skylight(vec2 uv,float depth){
 vec3 dir=(uProjectionInv*vec4(uv*2.-1.,1.,1.)).xyz;
 dir=mat3(uEye)*dir/max(.001,-dir.z);
 vec3 start=uEye[3].xyz-vec3(uShaftCenter.x,uBase,uShaftCenter.y);
 float distanceZ=min(depth,uLightingDistance>0.?uLightingDistance/length(dir):42.);
 float stride=distanceZ/22.;
 float energy=0.,jitter=h21(uv/uPx);
 for(int i=0;i<22;i++){
  vec3 p=start+dir*((float(i)+jitter)*stride);
  vec2 axis=p.xz+vec2(.08,.032)*(15.-p.y);
  float width=3.8-.14*p.y;
  float scatter=1.-smoothstep(.15*width,width,length(axis));
  float rays=.55+.45*vn(axis*2.7+uTime*.026);
  energy+=scatter*rays*smoothstep(-.25,2.,p.y)*(1.-smoothstep(13.,17.,p.y));
 }
 return vec3(.58,.84,1.)*energy*.056*stride;
}
// Evaluate the optical path through each lobe, clipped to the scene
// depth. For a swept beam the closest point is on the moving axis.
vec3 localScatter(vec3 ray,float d){
 vec3 sum=vec3(0.),eye=uEye[3].xyz;
 for(int i=0;i<8;i++){
  if(i>=uLampCount)break;
  vec4 source=uFixture[3*i],lamp=uFixture[3*i+1],axis=uFixture[3*i+2];
  if(axis.w<0.)continue;
  vec3 delta=source.xyz-eye;
  float along=dot(delta,ray);
  if(lamp.w<=0.){
   vec3 off=ray*clamp(along,0.,d)-delta;
   float r=length(off);
   if(r>2.6||along<0.)continue;
   float trans=smoothstep(-.3,.38,d-along)*(1.-smoothstep(.32,2.6,r));
   sum+=min(lamp.rgb,vec3(38.))*.00088*trans/(.25+r*r);
   continue;
  }
  float a=dot(ray,axis.xyz),b=dot(delta,axis.xyz);
  float at=clamp((along-a*b)/max(.001,1.-a*a),0.,d);
  float z=clamp(at*a-b,0.,source.w);
  at=clamp(along+z*a,0.,d);
  vec3 rel=ray*at-delta;
  z=dot(rel,axis.xyz);
  if(z<=0.||z>=source.w)continue;
  float width=.11+z*sqrt(max(.0001,1.-lamp.w*lamp.w))*.74;
  vec3 off=rel-z*axis.xyz;
  float q=dot(off,off)/(width*width);
  if(q>5.)continue;
  vec3 fogPoint=eye+ray*at;
  vec2 mist=fogPoint.xz+vec2(.38,.55)*fogPoint.y;
  float dust=.34+.67*vn(mist*.48+vec2(.091,.014)*uTime)+.28*vn(mist*1.75-vec2(.036,.14)*uTime);
  float column=exp(-1.86*q)*dust*smoothstep(.02,.72,z)*(1.-smoothstep(source.w*.56,source.w,z));
  sum+=min(lamp.rgb*.0037,vec3(.29))*column/(1.+.067*z)*smoothstep(-width,width,d-at);
 }
 return sum;
}
vec3 seen(vec2 uv){vec3 c=texture2D(tColor,uv).rgb;return uPaint>0.?mix(c,texture2D(tPaint,uv).rgb,uMap):c;}
vec3 hsv(vec3 c){vec4 K=vec4(0.,-1./3.,2./3.,-1.),p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g)),q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-10)),d/(q.x+1e-10),q.x);}
// Refract all scene samples together so silhouettes, hands, and depth
// cues stay registered. Screen controls and the camera pose stay still.
vec2 diveUV(vec2 uv){
 if(uReef.x<=0.||uReef.z<.5)return uv;
 vec2 st=(uv-.5)*vec2(uPx.y/uPx.x,1.);
 vec2 v=vec2(vn(st*6.+vec2(.33,.58)*uReef.y),vn(st*8.-vec2(.46,.32)*uReef.y))-.5;
 vec2 edge=smoothstep(vec2(0.),vec2(.04),min(uv,1.-uv));
 return uv+v*vec2(uPx.x/uPx.y,1.)*(.004+.006*smoothstep(.12,.65,length(st)))*edge.x*edge.y;
}
vec3 submerged(vec3 c,vec3 pos){
 float d=length(pos);
 vec3 dir=mat3(uEye)*normalize(pos),eye=uEye[3].xyz;
 vec3 p=eye+dir*d;
 float power=uReef.x;
 vec3 waterTone=mix(vec3(.008,.073,.143),vec3(.042,.33,.44),smoothstep(-.26,.88,dir.y))*power;
 // Distant terrain disappears into open water before the sky dome.
 float hazeMix=smoothstep(30.,66.,d);
 vec3 water=waterTone;
 if(hazeMix>0.&&dir.y>.08){
  float top=smoothstep(.08,.7,dir.y);
  vec2 waveUV=eye.xz+dir.xz*(max(.1,14.+uBase-eye.y)/max(.07,dir.y));
  float ripples=caustic(waveUV*vec2(.72,1.36));
  float sun=pow(max(0.,dot(uRaySun,dir)),26.);
  water+=vec3(.49,.93,1.)*power*top*(.065+.33*ripples+.27*aperture(waveUV)+.77*sun);
 }
 if(hazeMix<1.){
  vec3 q=(uSunSpace*vec4(p,1.)).xyz;
  float shade=1.;
  vec3 ndc=q*2.-1.;
  float coverage=(1.-smoothstep(.71,.987,length(ndc.xy)))*(1.-smoothstep(.8,.987,abs(ndc.z)));
  if(coverage>0.)shade-=.94*uSunShadow*coverage*step(unpackRGBAToDepth(texture2D(uShadowDepth,q.xy)),q.z-.001);
  vec2 waveUV=seaCoord(p);
  float lit=shade*power*(.3+.7*aperture(waveUV))*caustic(waveUV);
  c+=lit*(.07+c)*vec3(.41,.84,.91);
  // Less red reaches the trench. The deeper seabed receives less
  // scattered light than open water viewed at the same distance.
  float depthBelowShelf=max(0.,uBase-p.y);
  c*=exp(-depthBelowShelf*vec3(.16,.11,.087));
  vec3 haze=waterTone*(.32+.68*smoothstep(.0,.82,dir.y))*exp(-.094*depthBelowShelf);
  c=mix(haze,c,exp(-d*vec3(.047,.025,.017)));
 }
 return mix(c,water,hazeMix);
}
void main(){vec2 uv=diveUV(vUv),ex=vec2(uPx.x,0.),ey=vec2(0.,uPx.y);vec3 c=seen(uv);
 if(uSharp>0.){vec3 b=(texture2D(tColor,uv+ex).rgb+texture2D(tColor,uv-ex).rgb+texture2D(tColor,uv+ey).rgb+texture2D(tColor,uv-ey).rgb)*.25;c=max(c+(c-b)*uSharp,0.);}
 float d=lin(uv),sky=step(uFar*.55,d),e=0.,l0=lum(c);
 vec3 pos=viewAt(uv,d);
 if(uAO>0.&&length(pos)<62.){
  c*=1.-uAO*contact(uv,length(pos))*(1.-smoothstep(.45,1.,l0));
 }
 if(uBloom>.001)c+=texture2D(tGlow,uv).rgb*uBloom;
 if(uReef.x>0.)c=submerged(c,pos);
 if(uRays>0.)c+=shaftLight(uv,length(pos))*uRays*(uReef.x>0.?vec3(.42,.91,1.):uRayTint*vec3(1.,.97,.85));
 if(uShaft>0.)c+=skylight(uv,d)*uShaft;
 if(uLampCount>0)c+=localScatter(mat3(uEye)*normalize(pos),length(pos));
 // Taper the ink with distance and the same fog that hides the geometry.
 // Otherwise silhouettes behind the mist show up as lines across the sky.
 if(uEdge>0.){
  float wv=mix(mix(1.28,.83,smoothstep(3.,30.,d)),.79,uPoster/6.);
  vec2 ax=ex*wv*1.5,ay=ey*wv*1.5;
  float gx=lin(uv+ax)-lin(uv-ax),gy=lin(uv+ay)-lin(uv-ay);
  e=smoothstep(.02,.09,length(vec2(gx,gy))/d);
  float lx=lum(seen(uv+ax))-lum(seen(uv-ax)),ly=lum(seen(uv+ay))-lum(seen(uv-ay));
  e=max(e,smoothstep(.3,.7,length(vec2(lx,ly))/(l0+.12))*.4);
  float opticalDepth=d*uInkFog.z;
  e*=uInkFog.z>0.?exp(-opticalDepth*opticalDepth):1.-smoothstep(uInkFog.x,uInkFog.y,d);
 }
 float l=lum(c);c=mix(vec3(l),c,uSat);
 // A high-contrast filter can clip the shaded side of a trunk to black.
 // Ease in the contrast boost as we approach middle grey.
 float contrast=uCon>1.?mix(1.,uCon,smoothstep(.01,.18,l)):uCon;
 c=max((c-.18)*contrast+.18,0.);c*=mix(uShadow,uLight,smoothstep(0.,.55,l))*uGain;
 // Flat tones: the value is set in steps, the colour is kept.
 if(uPoster>0.){
  vec3 ungraded=c;
  c*=1.+1.45*uNight;
  float v=sqrt(clamp(lum(c),0.,4.)),b=v*6.;
  float q=(floor(b)+smoothstep(.46,.54,fract(b)))/6.;
  c*=mix(1.,(q*q+.014)/(v*v+.014),.84*(1.-sky));
  c+=vec3(.024,.035,.065)*(1.-smoothstep(.0,.32,v));
  if(sky>.5)c=mix(c,vec3(.11,.52,1.03)*(.66+v),.54*smoothstep(.25,.72,v)*(1.-smoothstep(.9,1.28,v)));
  c=mix(ungraded,c,uPoster/6.);
 }
 if(uMap>0.){vec3 ungraded=c;vec3 h=hsv(min(c,vec3(1.)));float v=sqrt(clamp(lum(c)*1.7,0.,1.)),b=v*4.,t=(floor(b)+smoothstep(.3,.7,fract(b)))/4.,hue=h.x*360.,wg=smoothstep(30.,52.,hue)*(1.-smoothstep(160.,190.,hue)),wb=smoothstep(160.,190.,hue)*(1.-smoothstep(265.,300.,hue)),ww=1.-wg-wb,sat=smoothstep(.07,.28,h.y);
  vec3 green=mix(vec3(.035,.13,.2),vec3(.17,.5,.36),t),blue=mix(vec3(.03,.075,.2),vec3(.13,.34,.6),t),warm=mix(vec3(.17,.1,.07),vec3(.74,.52,.3),t);
  warm=mix(warm,mix(vec3(.3,.06,.04),vec3(.72,.17,.1),t),smoothstep(.55,.85,h.y)*(1.-smoothstep(18.,42.,min(hue,360.-hue))));green=mix(green,vec3(.62,.6,.3),smoothstep(.8,1.,t)*.5);
  vec3 pal=mix(mix(vec3(.07,.08,.09),uPaperCol,t*t),green*wg+blue*wb+warm*ww,sat);c=mix(c,pal,.88);
  // Keep the warm wash aligned with the horizon as the camera turns.
  float up=(mat3(uEye)*normalize(pos)).y;
  vec3 silk=uPaperCol*mix(.88,.76,smoothstep(-.35,.85,up));
  c=mix(c,silk,sky*.95);c=mix(c,silk,(1.-sky)*smoothstep(40.,150.,d)*.6);c=mix(ungraded,c,uMap);}
 c=mix(c,mix(uEdgeCol,uFarEdge,smoothstep(18.,60.,d)),e*uEdge*(1.-sky)*(1.-.35*uNight));
 if(uPaper>0.)c=mix(c,c*uPaperCol*1.3,uPaper*.55);
 vec2 q=vUv-.5;c*=1.-uVig*dot(q,q)*1.5;
 if(uGrain>0.){
  // Fine film grain, refreshed per exposure. Attenuate it in dark areas
  // before display conversion so it cannot cover the shadows in speckles.
  vec3 p=fract(vec3(floor(gl_FragCoord.xy),floor(uTime*24.))*vec3(.1031,.103,.0973));
  p+=dot(p,p.yzx+33.33);
  float grain=fract((p.x+p.y)*p.z)-.5;
  c+=grain*uGrain*.035*sqrt(clamp(lum(c),0.,1.));
 }
 gl_FragColor=vec4(max(c,0.),1.);`)}));quad.frustumCulled=false;
  const stage=new THREE.Scene(),easel=new THREE.Scene();const scattering=new THREE.Scene();stage.add(quad);easel.add(brush);scattering.add(air);return {rt,paint,volume,nearby,contacts,u,stage,easel,scattering,bloom,cam:camera2D,name:'',on:false};})();
 function setHand(name){const h=HANDS[name]||null,u=post.u;post.name=name;post.on=!!h;if(!h)return;u.uAO.value=h.ao||0;u.uPaint.value=h.paint||0;u.uPoster.value=h.poster||0;u.uEdge.value=h.edge||0;u.uPaper.value=h.paper||0;u.uSat.value=h.sat??1;u.uCon.value=h.con??1;u.uVig.value=h.vig||0;u.uGrain.value=h.grain??.5;u.uBloom.value=h.bloom||0;u.uSharp.value=h.sharp||0;u.uMap.value=h.map||0;u.uGain.value=h.gain||1;
  u.uEdgeCol.value.set(h.edgeCol||'#000000');u.uFarEdge.value.set(h.farEdge||h.edgeCol||'#000000');u.uPaperCol.value.set(h.paperCol||'#ffffff');u.uShadow.value.copy(h.shadow||V3(1,1,1));u.uLight.value.copy(h.light||V3(1,1,1));}
 // Blend the same grading controls used by individual trees. Paint and
 // posterisation retain their stroke width and number of tonal bands.
 const looks=new Map();
 const fields=['AO','Paint','Poster','Edge','Paper','Sat','Con','Vig','Grain','Bloom','Sharp','Map','Gain','EdgeCol','FarEdge','PaperCol','Shadow','Light'].map(k=>'u'+k);
 function blendHands(weights){
  if(!looks.size)for(const name of Object.keys(HANDS)){
   setHand(name);
   looks.set(name,Object.fromEntries(fields.map(k=>{
    const v=post.u[k].value;return [k,typeof v==='number'?v:v.clone()];
   })));
  }
  post.on=true;post.name='woods';
  let sum=0;
  for(const [name,w] of Object.entries(weights)){
   if(w<=0)continue;
   const h=looks.get(name)||looks.get('real');
   sum+=w;
   for(const key of fields){
    const dst=post.u[key],v=h[key];
    if(typeof v==='number')dst.value+=(v-dst.value)*w/sum;
    else dst.value.lerp(v,w/sum);
   }
  }
  post.u.uPaint.value=post.u.uMap.value>.001?HANDS.qinglu.paint:0;
 }
 return {post,setHand,blendHands,measureFixtures,renderLit,fixtures};
 }
 // Frame loop: runs only while the stage is visible.
 const clock=new THREE.Clock(),tmp=new THREE.Vector3(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0);
 let speed=0;
 // Wait for a complete draw with all texture callbacks applied. A second frame
 // lets the browser present it, independent of the device's frame rate.
 let firstDraw=false;
 function presentStartup(){
  if(!startup?.open)return;
  if(!texturesIn||!fontsIn||understory?.pending||!built.layout){firstDraw=false;return;}
  openingStatus('Drawing scene…');
  if(firstDraw)startup.close();
  firstDraw=true;
 }
 const smoothedGrowth=x=>Math.min(1,Math.max(0,x/.18));
 function frame(){const elapsed=clock.getDelta(),dt=Math.min(elapsed,.05),now=performance.now()/1000,st=app.state(),motion=calm?.35:1;
  sun.shadow.intensity=window.DodonaUI?.shadowStrength?.()??.75;
  W.uSunShadow.value=Math.min(1,sun.shadow.intensity/.75);
  const identity=identityOf(st.design);
  if(identity!==storyKey){storyKey=identity;env.key='';}
  if(st.scene&&sceneKey(st.scene)!==env.key){setScene(st.scene);built.layout=null;}
  if(st.layout!==built.layout||st.design.print.bore!==built.bore||st.design.print.wall!==built.wall||(document.body.dataset.mode==='print')!==built.bare||(document.body.dataset.mode==='print'&&!!st.guide)!==built.kit){const was=built.kit;rebuild(st);if(built.bare)frost.value=0;dressSurfaces(scene);if(was&&!built.kit){leaveKit();stem.visible=built.bare;}}
  // While parts are being put together the air is still, so each one moves only as the guide moves it.
  const gd=built.kit?st.guide:null;asm+=((gd?1:0)-asm)*Math.min(1,dt*4);
  if(!built.bare&&frost.value<env.snowy)frost.value=calm?env.snowy:Math.min(env.snowy,frost.value+dt*.035);
  const w=app.wind(now);speed+=(w.speed-speed)*Math.min(1,dt*2.5);const n=Math.min(1,speed/14),c=Math.cos(w.angle),s=Math.sin(w.angle);
  U.uTime.value=now;const lean=n**1.3*.7*motion*(1-asm);U.uBend.value.set(lean*c,lean*s*.18,0);U.uTurb.value=Math.min(1,speed/10)*(.35+.65*w.gust)*motion*(1-asm);
  G.uLean.value=n**1.2*.9*c*motion;G.uTurb.value=Math.min(1,speed/9)*(.3+.7*w.gust)*motion;G.uPhase.value+=dt*(.25+speed*.3*c)*motion;
  S.uLen.value=.35+speed*.11;S.uOpacity.value=calm?0:Math.min(1,speed/5)*.42;
  streaks.visible=!built.bare&&env.pl.biome!=='reef'&&!post.u.uPaint.value&&!calm;
  // Widen subpixel strokes at distance and attenuate their opacity so
  // they don't break into flashing dots at lower rendering resolutions.
  S.uFootprint.value=2/Math.max(1,(canvas.height||1)*camera.projectionMatrix.elements[5]);
  const airX=c*speed*.56,airY=s*speed*.56;
  if(streaks.visible&&S.uOpacity.value>0)streaks.advance('streak',dt,now,airX,airY,-.7,7.9);
  falling.visible=!!env.fall&&!calm&&!built.bare&&(A.uKind.value!==0||!!releaseBlade);
  W.uRain.value=falling.visible&&!env.frozen&&env.fall==='rain'?(env.sc.hard?1.35:.84):0;
  const floating=water.visible&&!env.frozen&&!env.pl.acid&&!env.pl.cliffFalls&&!calm&&!built.bare;
  drift.advance(dt,now,water.position.y,env.key,!!env.pl.stream,airX,floating);
  if(falling.visible)falling.advance(env.fall,dt,now,airX,airY,A.uFloor.value,A.uTop.value,A.uFall.value,A.uRad.value,releaseBlade,floating?splashDown:null);
  F.uSunV.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);F.uThru.value=env.sc.stars?0:env.sc.cloud>=.9?.12:.5*env.sc.sunI/2.6;
  {const wv=Math.min(1,speed/12),dx=c,dz=.28,l=Math.hypot(dx,dz);W.uWind.value=wv;W.uGust.value=w.gust;W.uDirW.value.set(dx/l,dz/l);const run=dt*(.006+wv*.09)*motion;W.uDriftA.value.addScaledVector(W.uDirW.value,run);W.uDriftB.value.addScaledVector(W.uDirW.value,run*.55);W.uRoll.value+=dt*(.5+wv*2.6)*motion;}
  if(fire.visible){const fl=.8+.14*Math.sin(now*11.3)+.1*Math.sin(now*17.7+1.3)+.06*Math.sin(now*29.1);fireLight.intensity=calm?34:34*fl;flameU.uLean.value=c*Math.min(1,speed/9);}
  if(env.sc.hard&&!calm){env.nextFlash-=dt;if(env.nextFlash<0){env.flash=1;env.nextFlash=5+Math.random()*9;}}env.flash*=Math.exp(-dt*(env.flash>.6?22:5));if(env.flash>.55&&Math.random()<.3)env.flash=1;K.uFlash.value=env.flash;hemi.intensity=env.sc.hemi+env.flash*3.2;
  if(reveal){
   if(!startup?.open)reveal.t+=dt;
   const k=Math.min(1,reveal.t/reveal.dur),cur=reveal.to*(k+.13*Math.sin(Math.PI*k));
   for(const r of items)if(reveal.ids.has(r.id))r.grow.value=k<1?r.s0+(cur-r.begin)*r.rate:1e9;
   reveal.cur=cur;
   if(k>=1)reveal=null;
  }
  // Labels controls the living tree only. Keep the physical parts and
  // assembly cues intact in Build, independently of the stored preference.
  const natural=!built.bare&&!st.kinds;
  const playingDepth=natural?-1:st.playing;
  const editing=!!st.selected||!!st.attachment,want=built.bare?0:!natural&&editing?.62:1;
  F.uFoliage.value+=(want-F.uFoliage.value)*Math.min(1,dt*4);
  F.uCur.value=reveal?.cur??1e9;
  const loud=playingDepth>=0?.5+Math.min(.5,(window.TreePlayer?.level()||0)*5):0;
  F.uPlay.value=playingDepth;
  F.uPulse.value=natural?0:F.uPulse.value+(loud-F.uPulse.value)*Math.min(1,dt*6);
  for(const m of boughs)m.visible=F.uFoliage.value>.04;
  for(const m of clipRings)m.visible=built.bare||!natural&&editing;
  for(const m of built.naturalTips)m.visible=natural;
  if(gd)poseKit(gd,dt);
  for(const r of items){
   const playing=playingDepth>=0&&r.depth===playingDepth;
   const target=gd?(r.id===gd.focus?.3:0):playing?.38:r.id===st.selected?.3:0;
   r.glow=natural?0:r.glow+(target-r.glow)*Math.min(1,dt*9);
   r.mat.emissive.copy(playing?gold:r.base);r.mat.emissiveIntensity=r.glow;
  }
  for(const L of ends){const grown=reveal&&L.clock?smoothedGrowth(L.clock.grow.value-L.s):1,g=grown*grown*(3-2*grown);
   L.mesh.position.copy(L.tip).add(bendOffset(L.s,L.tip,tmp));L.mesh.visible=g>.001;L.mesh.scale.copy(L.sv).multiplyScalar(g);
   if(L.kind==='voice'){
    L.halo.visible=!natural;
    if(natural){L.mesh.visible=false;L.level=L.material.emissiveIntensity=L.halo.material.opacity=0;continue;}
   }
   if(natural&&L.kind==='bud'){L.mesh.visible=false;continue;}
   // In the guide a Voice leaf rides on its part, bud caps go on in the last step, and unprinted adornments are put away.
   if(gd){const o=kitOff.get(L.id);if(!o||L.kind!=='voice'&&L.kind!=='bud')L.mesh.visible=false;else if(L.kind==='voice'){L.mesh.position.add(o.body);L.mesh.visible=o.on;}
    else{L.mesh.position.add(o.base).addScaledVector(tmp.set(0,1,0).applyQuaternion(L.base),(1-capS)*.3+kitE*.14);L.mesh.visible=capS>0;}}
   if(L.bees?.length)for(const [k,bee] of L.bees.entries()){
    const a=now*motion*(2.41+k*.34)+k*3.47,r=.27+.103*(1+Math.sin(1.63*a+k));
    bee.position.set(Math.sin(a)*r,-.23+.16*Math.sin(a*1.38)+.043*Math.cos(a*5),r*Math.cos(a));
    bee.rotation.set(.09*Math.cos(a*9),a,.24*Math.sin(1.38*a));
   }
   if(L.kind==='fruit'){L.mesh.rotation.set(Math.sin(now*1.3+L.phase)*.1*U.uTurb.value*motion,0,(U.uBend.value.x*.9+Math.sin(now*1.7+L.phase)*(.04+.25*U.uTurb.value))*motion);continue;}
   const voice=L.kind==='voice',level=voice?(L.level+=((app.levels.get(L.id)||0)-L.level)*Math.min(1,dt*5)):0,amp=voice?.1+.45*level+.35*U.uTurb.value:L.kind==='leaf'?.12+.5*U.uTurb.value:.04+.14*U.uTurb.value;
   const flutter=Math.sin(now*(4.2+L.phase*.4)+L.phase*6)*amp*motion,tilt=Math.sin(now*3.1+L.phase*4)*(.04+.18*U.uTurb.value)*motion;
   L.mesh.quaternion.copy(L.base).multiply(q1.setFromAxisAngle(Y,flutter)).multiply(q2.setFromAxisAngle(X,tilt));
   if(L.kind==='bud'){const on=st.attachment?.node===L.id&&st.attachment.port===L.port;L.mesh.material.emissive.set(C.glow);L.mesh.material.emissiveIntensity=on?.35+.25*Math.sin(now*3):0;}
   if(voice){const fl=st.flaps,fi=gd?gd.steps.findIndex(s=>s.kind==='flap'&&s.at===L.id):-1;L.pivot.visible=L.servo.visible=!!fl&&!gd||fi>=0&&gd.pos>fi+.4;L.pivot.rotation.y=fl&&!gd?-(fl.get(L.id)||0)*1.35:0;L.material.emissiveIntensity=level*.55+(L.id===st.selected?.12:0);L.halo.position.copy(L.mesh.position).addScaledVector(L.dir,.2*L.size);L.halo.material.opacity=level*.55*g;}}
  if(natural){
   // A toggle in the middle of a note must also clear rings already in flight.
   app.pulses.length=0;
   for(const ring of rings)ring.mesh.visible=false;
  }
  while(app.pulses.length){const p=app.pulses.shift(),L=leaves.find(v=>v.id===p.id),ring=rings.find(r=>!r.mesh.visible)||rings[0];if(!L)continue;
   Object.assign(ring,{age:0,vel:p.vel});ring.mesh.visible=true;ring.mesh.position.copy(L.halo.position);}
  for(const r of rings){if(!r.mesh.visible)continue;r.age+=dt;const k=r.age/r.life;if(k>=1){r.mesh.visible=false;continue;}
   r.mesh.scale.setScalar(.1+(1-(1-k)**3)*.8);r.mesh.material.opacity=.36*r.vel*(1-k)**1.8;r.mesh.quaternion.copy(camera.quaternion);}
  if(!walk.active&&goal.t<1&&goal.from){goal.t=Math.min(1,goal.t+dt/.9);const e=1-(1-goal.t)**3;camera.position.lerpVectors(goal.from.pos,goal.pos,e);controls.target.lerpVectors(goal.from.target,goal.target,e);}
  wildlife.root.visible=!built.bare;
  const moving=walk.active&&walk.paused?0:dt;
  contacts.step(moving);
  wildlife.advance(moving,calm,contacts.changed());
  landmarks.tick(camera.position,dt,walk.active);
  habitat.tick(camera.position,dt,calm?0:now,walk.active);
  if(walk.active){
   walk.move(elapsed);
   if(contacts.changed()){
    wildlife.sync();
    if(env.pl.biome==='reef')habitat.tick(camera.position,0,calm?0:now,true);
   }
   walkerBody.show(window.DodonaUI?.walkBody?.()===true);
   walkLight();
  }else{
   controls.update();
   if(treeLight&&sun.shadow.camera.right!==shadowRadius(treeLight.r))aimSun(treeLight.c,shadowRadius(treeLight.r),treeLight.back);
   if(env.variant==='backrooms'&&!built.bare)confineAtrium();
  }

  W.uWakeOn.value=+wake.advance(Math.min(.12,elapsed),!!env.pl.stream);
  understory?.update(camera.position);

  updateSurroundings(camera.position,dt,calm?0:now,walk.active);
  sky.position.copy(camera.position);backdrop.position.copy(camera.position);if(backdrop.visible){camera.getWorldDirection(tmp);BD.uTilt.value=.62*Math.max(0,-tmp.y)/Math.max(.2,Math.hypot(tmp.x,tmp.z));floor.position.y=ground.position.y;}
  if(!walk.active){
   if(yard.visible&&yardKit)yardKit.open(camera.position,dt);
   if(settlement?.g.visible)settlement.open(camera.position,dt);
   if(stageSet?.count)stageSet.open(camera.position,dt);
  }
  if(stageSet?.count)stageSet.tick(calm?0:now);
  // Haze starts just in front of the tree at any zoom, so a distant camera (a tall phone screen) does not fog it out.
  const cd=camera.position.distanceTo(controls.target);/* mist is carried by the land's own haze; the tree and the grass keep their colour */{const hz=Math.max(env.fall==='sand'?.22:.6,env.haze);scene.fog.near=cd-2-4*(1-hz);scene.fog.far=cd+4+(env.pl.interior?27:env.pl.id==='reef'?45:77)*hz;}S.uFogNear.value=cd*.6;S.uFogFar.value=cd*1.8;updateHover(st);
  placeTags(st,gd);
  // The water's mirror: the scene seen from below the surface, looking up, drawn before the real view.
  if(water.visible&&mirror&&W.uMirror.value>0){const h=water.position.y;mirrorCam.fov=Math.min(110,camera.fov*2);mirrorCam.aspect=1;mirrorCam.near=.1;mirrorCam.far=300;mirrorCam.position.set(camera.position.x,2*h-camera.position.y,camera.position.z);tmp.copy(controls.target);tmp.y=2*h-tmp.y;mirrorCam.lookAt(tmp);mirrorCam.updateProjectionMatrix();mirrorCam.updateMatrixWorld();
   if(!renderer.draw){
   W.uTex.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);clip.constant=-h-.02;const hadParticles=falling.visible;water.visible=false;falling.visible=false;renderer.clippingPlanes=[clip];renderer.shadowMap.autoUpdate=false;
   renderer.setRenderTarget(mirror);renderLit(mirrorCam);renderer.setRenderTarget(null);renderer.clippingPlanes=[];renderer.shadowMap.autoUpdate=true;water.visible=true;falling.visible=hadParticles;}
  }
  // Build shows the printed thing plainly; everywhere else the scene is painted in its hand.
  {const hand=document.body.dataset.mode==='print'?'print':st.scene?.style||'photo';if(hand!==post.name)setHand(hand);}
  const wooded=env.place==='forest'||env.place==='bamboo'||env.place==='orchard'||env.pl.biome==='woods'||env.pl.biome==='farm'||env.variant==='jungle';
  // x is transmitted light, y the current clock, z first-person refraction.
  // Pass the same state to both renderers. A negative clock freezes the water.
  const reef=post.u.uReef.value;
  reef.set(!built.bare&&env.pl.biome==='reef'?(st.scene?.time==='night'?.25:env.sc.dim<.8?.73:1):0,
   calm?-1:now,walk.active&&!calm?1:0);
  const rays=built.bare||env.painted||env.pl.cave||env.pl.cosmic||env.pl.interior?0:
   reef.x>0?reef.x:env.sc.stars?(wooded?.28:.09):
   Math.min(1.38,sun.intensity*.65)*(wooded?1.3:env.pl.water||env.pl.stream||env.pl.falls?1.05:.89)*
   (1-.78*env.sc.cloud)*(st.scene?.weather==='mist'?2:1);
  // Keep the offset below one shadow texel, even as Walk recentres the
  // map, the sun drops or the user changes shadow resolution.
  const shadow=sun.shadow,sc=shadow.camera,texel=(sc.right-sc.left)/shadow.mapSize.width;
  shadow.normalBias=Math.min(.02,.72*texel);
  shadow.bias=-Math.min(.018,.6*texel)/(sc.far-sc.near);
  W.uShadeBias.value=shadow.bias-shadow.normalBias*sunDir.y/(sc.far-sc.near);
  const lampCount=measureFixtures();
  if(renderer.draw){
   try{
    renderer.draw({reef,fixtures,lampCount,lightingDistance:post.u.uLightingDistance.value,scene,camera,sun,hemi,sunDir,horizon,hazeU,env,G,U,F,A,K,W,BD,water,sky,backdrop,mirrorCam,
     patina,grassMat,flameMat,streaks,falling,ground,islet,style:post.name,snow:frost.value,moss:moss.value,wet:wetSurface.value,base:GROUND_Y+land.position.y,quality,walking:walk.active,rayStrength:rays});
   }catch(error){graphics.failed(error);return;}
  }else drawWebGL(lampCount,rays,GROUND_Y+land.position.y,env.sc.stars?1:0,
    env.place==='cave'&&!env.painted?(env.variant==='mine'?.21:st.scene?.time==='night'?.42:1):0);
  presentStartup();
 }

 function alignCamera(walking){
  const I=app.insets();
  if(I.w&&I.h)camera.setViewOffset(I.w,I.h,walking?0:(I.r-I.l)/2,walking?0:(I.b-I.t)/2,I.w,I.h);
 }
 function resize(){
  if(!sizeSurface())return;
  alignCamera(walk.active);
  if(bounds&&!userMoved)fit(false);
 }
 function sizeSurface(){
  const r=host.getBoundingClientRect();if(!renderer||!r.width||!r.height)return false;
  const ratio=Math.min(devicePixelRatio,quality.ratio,Math.sqrt(quality.pixels/(r.width*r.height)));
  renderer.setPixelRatio(ratio);
  renderer.setSize(r.width,r.height,false);{const k=renderer.getPixelRatio(),w=Math.round(r.width*k),h=Math.round(r.height*k);post.rt.setSize(w,h);post.volume.setSize(Math.ceil(w/2),Math.ceil(h/2));post.u.uPx.value.set(1/w,1/h);/* the brush works at the size of the page, not of the screen's pixels */{const pw=Math.round(r.width),ph=Math.round(r.height);post.paint.setSize(pw,ph);post.u.uPxA.value.set(1/pw,1/ph);}}
  return true;
 }
 // A still of the stage as it is now, and the canvas itself for recording.
 app.capture=()=>{if(host.hidden)return null;frame();return canvas;};
 // Draw the actual saved scene at the card aspect, with no sidebar offsets.
 // Read the canvas in the same task as the draw, before GPU presentation.
 app.thumbnail=()=>{
  if(!renderer||host.hidden||startup?.open||walk.active||document.body.dataset.mode==='print'||!bounds)return null;
  frame();
  if(!texturesIn||understory?.pending)return null;
  const saved={...goal},position=camera.position.clone(),target=controls.target.clone(),max=controls.maxDistance;
  const image=document.createElement('canvas'),ctx=image.getContext('2d');
  image.width=512;image.height=296;
  try{
   if(reveal)reveal.t=reveal.dur;
   fit(false,defaultDir,{w:image.width,h:image.height,l:0,r:0,t:0,b:0});
   frame();ctx.drawImage(canvas,0,0,image.width,image.height);
   return new Promise(resolve=>image.toBlob(resolve,'image/webp',.86));
  }finally{
   Object.assign(goal,saved);controls.maxDistance=max;controls.target.copy(target);
   camera.position.copy(position);camera.lookAt(target);alignCamera(false);
  }
 };
 new ResizeObserver(resize).observe(host);
 // Match Woods during first-person movement on High and Ultra. Capping
 // at 60 on a 144 Hz display can otherwise skip two out of three turns.
 // Keep the preset limits in orbit and on lower power settings.
 let lastDraw=0,busyUntil=0;const busy=()=>{busyUntil=performance.now()+1500;};
 for(const type of ['pointerdown','pointermove','wheel','keydown'])addEventListener(type,busy,{passive:true,capture:true});controls.addEventListener('change',busy);
 function lively(){const st=app.state();return walk?.active||performance.now()<busyUntil||st.playing>=0||!!reveal||goal.t<1||!!st.guide&&built.kit||!!startup?.open||rings.some(r=>r.mesh.visible);}
 function tick(){
  const t=performance.now(),busy=lively();
  const walking=walk?.active&&!walk.paused&&quality.fps>=60;
  if(!walking&&t-lastDraw<(busy?1000/quality.fps:1000/30)-2)return;
  lastDraw=t;frame();graphics?.sample(t,busy);
 }
 let running=false;
 function sync(){const on=!!renderer&&!host.hidden;if(on===running)return;running=on;if(on){app.pulses.length=0;resize();clock.getDelta();if(bounds)fit(false);renderer.setAnimationLoop(tick);}else renderer.setAnimationLoop(null);}
 graphics?.connect((next,old)=>{
  if(old!==next){
   old?.setAnimationLoop(null);canvas.remove();renderer=next;
   if(!next){running=false;walk.exit();$('walk').disabled=true;app.setView('plan');return;}
   $('walk').disabled=false;
   attach();
  }
  const lastDensity=quality.density;
  quality=graphics.info();
  if(sun.shadow.mapSize.width!==quality.shadow){
   sun.shadow.map?.dispose();sun.shadow.map=null;
   sun.shadow.mapSize.set(quality.shadow,quality.shadow);
  }
  mirror.setSize(quality.mirror,quality.mirror);
  if(!renderer.draw)renderer.toneMappingExposure=env.sc?.exp||1;
  // Keep the current camera, growth clock and all the living branches.
  if(lastDensity!==quality.density&&env.sow){
   sow(...env.sow);
   plantGroundDetails();
  }
  sizeSurface();
  if(running&&old!==next)renderer.setAnimationLoop(tick);
 });
 new MutationObserver(sync).observe(host,{attributes:true,attributeFilter:['hidden']});sync();
}

export function createWoodsStudio(preset){
 app.quality=preset;
 if(!app.woods)throw Error('The editor already owns this render surface.');
 return start();
}

if(await app.ready){
if(renderer){openingStatus(texturesIn?'Building scene…':'Loading textures…');start();}
else{const b=document.querySelector('[data-view="scene"]');if(b){b.disabled=true;b.title=app.sceneError;}app.setView('plan');startup?.close();}
}
