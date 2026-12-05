/* 3D stage: the printed tree on a stone plinth in a meadow, moving in the app's wind.
   Reads state through window.LifeTree (app.js). Scene units: 1 = 100 mm; geometry is baked in world space. */
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const app=window.LifeTree,M=window.TreeModel,host=document.getElementById('stage3d'),$=id=>document.getElementById(id);
const MM=.01,BASE_Y=-.22,GROUND_Y=-.8,LEAF=1.5;
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches,compact=matchMedia('(max-width: 820px)').matches;
const C={sky:'#d9e2dc',horizon:'#ebe7da',sun:'#fbf0da',ground:'#8a9872',stone:'#e4dfd2',inset:'#d6d0c0',cream:'#ede7d7',ink:'#284c42',glow:'#f2c27a',leaf:'#7fa665',rib:'#3f6a45',streak:'#6f8a78',seed:'#e2d3ad',bark:'#6f5a48',root:'#665241',petal:'#eaa3ad',fruit:'#c4553a',bud:'#9cc47c'};

let renderer=null;
try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}
catch{app.sceneError='The 3D view needs WebGL, which is turned off or unavailable in this browser.';}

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
function barkTexture(){const w=256,h=128,c=Object.assign(document.createElement('canvas'),{width:w,height:h}),x=c.getContext('2d');x.fillStyle='#e2dbd0';x.fillRect(0,0,w,h);
 for(let i=0;i<260;i++){const y=Math.random()*h,len=24+Math.random()*110,x0=Math.random()*w,l=90+Math.random()*90,a=.18+Math.random()*.5;x.strokeStyle=`rgba(${l*.75|0},${l*.62|0},${l*.5|0},${a})`;x.lineWidth=.6+Math.random()*2.4;
  for(const [ox,oy]of [[0,0],[-w,0],[w,0],[0,-h],[0,h]]){x.beginPath();x.moveTo(x0+ox,y+oy);x.bezierCurveTo(x0+ox+len*.3,y+oy+(Math.random()-.5)*5,x0+ox+len*.7,y+oy+(Math.random()-.5)*5,x0+ox+len,y+oy+(Math.random()-.5)*4);x.stroke();}}
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;return t;}
function ringTexture(){const c=Object.assign(document.createElement('canvas'),{width:128,height:128}),x=c.getContext('2d');x.fillStyle='#e6d2ad';x.fillRect(0,0,128,128);
 for(let r=6;r<64;r+=4+Math.random()*4){x.strokeStyle=`rgba(150,112,72,${.35+Math.random()*.3})`;x.lineWidth=1+Math.random();x.beginPath();x.arc(64+Math.random()*2,64+Math.random()*2,r,0,Math.PI*2);x.stroke();}
 x.strokeStyle='#7a5c40';x.lineWidth=5;x.beginPath();x.arc(64,64,61,0,Math.PI*2);x.stroke();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
const withS=(g,s)=>{g.setAttribute('aS',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(s),1));return g;};
const glsl=(body)=>body+'\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

function start(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,compact?1.5:2));
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NeutralToneMapping;renderer.toneMappingExposure=1.04;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 const canvas=renderer.domElement;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','3D view of your tree moving in the wind');host.prepend(canvas);

 const scene=new THREE.Scene(),horizon=new THREE.Color(C.horizon);scene.fog=new THREE.Fog(horizon,15,44);
 const camera=new THREE.PerspectiveCamera(30,1,.1,300);camera.position.set(4,4,17);
 const controls=new OrbitControls(camera,canvas);
 Object.assign(controls,{enableDamping:true,dampingFactor:.07,minDistance:2.5,maxDistance:34,minPolarAngle:.15,maxPolarAngle:Math.PI*.485,screenSpacePanning:true,rotateSpeed:.55,zoomSpeed:.8});
 const pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.3;pmrem.dispose();

 // Light: soft sky fill and a low warm sun with soft shadows.
 scene.add(new THREE.HemisphereLight('#f8f5ec','#8a977a',1.15));
 const sun=new THREE.DirectionalLight('#fff0d8',2.6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;scene.add(sun,sun.target);
 const sunDir=new THREE.Vector3(-.5,.62,.6).normalize();

 // Sky: a gradient dome that meets the fog colour at the horizon, with a faint sun glow.
 const sky=new THREE.Mesh(new THREE.SphereGeometry(150,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthTest:false,depthWrite:false,
  uniforms:{uTop:{value:new THREE.Color(C.sky)},uHorizon:{value:horizon},uSun:{value:new THREE.Color(C.sun)},uSunDir:{value:sunDir}},
  vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:glsl('uniform vec3 uTop,uHorizon,uSun,uSunDir;varying vec3 vDir;void main(){vec3 d=normalize(vDir);vec3 c=mix(uHorizon,uTop,pow(smoothstep(-.02,.75,d.y),.85));c=mix(c,uSun,pow(max(dot(d,uSunDir),0.),6.)*.45);gl_FragColor=vec4(c,1.);')}));
 sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky);

 // Ground, plinth and the printed root base.
 const ground=new THREE.Mesh(new THREE.CircleGeometry(80,96).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({color:C.ground}));ground.position.y=GROUND_Y;ground.receiveShadow=true;
 const top=BASE_Y,bottom=GROUND_Y-.02,profile=[[0,bottom],[1.52,bottom],[1.5,bottom+.03],[1.46,top-.05],[1.44,top-.015],[1.4,top],[0,top]].map(([x,y])=>new THREE.Vector2(x,y));
 const stone=new THREE.MeshStandardMaterial({color:C.stone,roughness:.9}),plinth=new THREE.Mesh(new THREE.LatheGeometry(profile,120),stone);
 const inset=new THREE.Mesh(new THREE.CylinderGeometry(1.28,1.28,.006,96),new THREE.MeshStandardMaterial({color:C.inset,roughness:.95}));inset.position.y=top+.003;
 const cream=new THREE.MeshPhysicalMaterial({color:C.cream,roughness:.55,clearcoat:.2,clearcoatRoughness:.5});
 const baseDisc=new THREE.Mesh(new THREE.CylinderGeometry(.43,.45,.05,64),cream);baseDisc.position.y=top+.025;
 for(const m of [plinth,inset,baseDisc]){m.castShadow=true;m.receiveShadow=true;}
 scene.add(ground,plinth,inset,baseDisc);
 const bark=barkTexture(),cutTex=ringTexture();bark.anisotropy=renderer.capabilities.getMaxAnisotropy();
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
 const shared=new Set([bladeGeo,ribGeo,foliageGeo,petalGeo,pollenGeo,fruitGeo,stalkGeo,knotGeo,budGeo,ribMat,pollenMat,stalkMat,knotMat,budMat]),isShared=x=>shared.has(x)||[...tinted.values()].includes(x);

 // Canopy: the living tree around the printed limbs. Boughs and twigs sprout from every limb and carry instanced leaves,
 // blossom and fruit, swaying in the same wind as the limbs. Each moment grows in its own way: sorrow weeps, failure is nearly
 // bare, conflict keeps a few rust leaves, hope is pale new growth. The canopy is not printed, so Make mode shows the bare limbs.
 const F={uCur:{value:1e9},uFoliage:{value:1},uPlay:{value:-1},uPulse:{value:0}};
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
  if(shader.fragmentShader.includes('#include <color_fragment>'))shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vTip,vOn;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(.72,1.12,clamp(vTip,-.4,1.));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.16+vec3(.1,.08,0.),vOn);');};
  material.customProgramCacheKey=()=>'life-tree-sway-'+material.type;return material;}
 const merge=list=>{const parts=list.map(g=>g.index?g.toNonIndexed():g),g=new THREE.BufferGeometry();for(const name of ['position','normal','color']){if(!parts[0].attributes[name])continue;const size=parts[0].attributes[name].itemSize,all=new Float32Array(parts.reduce((s,q)=>s+q.attributes[name].array.length,0));let at=0;for(const q of parts){all.set(q.attributes[name].array,at);at+=q.attributes[name].array.length;}g.setAttribute(name,new THREE.BufferAttribute(all,size));}return g;};
 const paint=(g,r,gr,b)=>{const n=g.attributes.position.count,c=new Float32Array(n*3);for(let i=0;i<n;i++)c.set([r,gr,b],i*3);g.setAttribute('color',new THREE.BufferAttribute(c,3));return g;};
 // A blossom, 1 across, opening along +Y: five cupped petals and a pollen heart.
 const blossomGeo=merge([...Array.from({length:5},(_,k)=>paint(new THREE.SphereGeometry(.5,8,5).scale(.52,.1,1).translate(0,0,.62).rotateX(-.5).rotateY(k*Math.PI*.4),1,1,1)),paint(new THREE.SphereGeometry(.2,8,6).translate(0,.1,0),1,.74,.22)]);
 const appleGeo=new THREE.SphereGeometry(1,14,10).scale(1,.92,1).translate(0,-1,0);
 const canopyMat=swaying(new THREE.MeshLambertMaterial({side:THREE.DoubleSide})),blossomMat=swaying(new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true})),appleMat=swaying(new THREE.MeshPhysicalMaterial({roughness:.36,clearcoat:.6,clearcoatRoughness:.3})),canopyDepth=swaying(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide}));
 for(const x of [canopyMat,blossomMat,appleMat,canopyDepth])shared.add(x);
 // How each moment grows (how many boughs, how long, lifting or drooping, how leafy), whatever the kind of tree.
 const HABIT={growth:{dens:1,len:1,lift:.3,leaves:1},success:{dens:1.15,len:1.1,lift:.26,leaves:1.15},hope:{dens:1,len:.95,lift:.6,leaves:.9},friendship:{dens:1.1,len:1,lift:.3,leaves:1.1},branch:{dens:.9,len:1,lift:.34,leaves:1},
  failure:{dens:.55,len:.7,lift:.12,leaves:.28},conflict:{dens:.7,len:.8,lift:.3,leaves:.42},sadness:{dens:.9,len:1.15,lift:-1,leaves:.8},leaf:{dens:.5,len:.6,lift:.5,leaves:.8},pause:{dens:0}};
 // ...and the colour its leaves turn: dry for failure, rust for conflict, greyed for sorrow, pale new growth for hope.
 const MOOD={failure:['#a8843f',.72],conflict:['#9c5a38',.6],sadness:['#7e958a',.42],hope:['#d2e391',.32]};
 // The kind of tree (design.tree): leaf size and colours, bark, the shape of the crown, how far and which way its boughs reach,
 // its blossom and fruit, and how freely it flowers on its own. The leaf outline itself comes from the model (M.LEAVES).
 const SPECIES={
  apple:{size:1,tints:['#6f9a52','#86ad62','#5d8a49','#7ba55a'],reach:1,lift:0,dens:1,crown:'round',blossom:['#fbe6e8','#f6cdd3','#fff3f0','#f3b9c4'],fruit:['#c4553a','#b9442f','#d0703a'],fruitSize:1,flowering:.1},
  oak:{size:1.12,tints:['#5f8744','#6f9650','#4e7a3e','#7b9d57'],bark:'#5c5146',reach:1.3,lift:-.12,dens:1.1,crown:'broad',blossom:['#dfe6a8','#cfd98f'],fruit:['#8a6a3c','#9a7a48','#7a5c34'],fruitSize:.62,flowering:0},
  willow:{size:1.2,tints:['#8fae6a','#9dba76','#7fa05e','#a8c384'],bark:'#6a6052',reach:1.25,lift:-1.05,dens:1.25,crown:'weeping',blossom:['#e6e9b0','#d7dea0'],fruit:['#b9c27a'],fruitSize:.5,flowering:0},
  cherry:{size:.92,tints:['#7fa862','#8fb46e','#6f9a58','#9dbb78'],bark:'#6e463c',reach:1.15,lift:.1,dens:1,crown:'round',blossom:['#f9c9d6','#f4aec3','#fde3ea','#ee9bb5'],fruit:['#b3263a','#c4354a','#9c1f33'],fruitSize:.58,flowering:.55},
  maple:{size:1.18,tints:['#c8553a','#d9793a','#e0a13c','#b8432f','#cf6a2e'],bark:'#6a5b4e',reach:1.1,lift:.12,dens:1,crown:'round',blossom:['#e9d27a'],fruit:['#b5653a'],fruitSize:.5,flowering:0},
  ginkgo:{size:.98,tints:['#d9c24a','#c9cc55','#e3cf5c','#b7c95a'],bark:'#7b7267',reach:.85,lift:.45,dens:1,crown:'upright',blossom:['#f0e9a8'],fruit:['#e2c66a','#d4b455'],fruitSize:.6,flowering:0},
  persimmon:{size:1.15,tints:['#5c8a45','#6c9850','#4f7d40','#86a455'],bark:'#4d4239',reach:1.1,lift:.1,dens:.95,crown:'round',blossom:['#f6ecc9','#efe2b0'],fruit:['#e8862e','#f09a3a','#de7426'],fruitSize:1.4,flowering:0},
  pine:{size:1.25,tints:['#3f6b4a','#4a7754','#35604a','#557f58'],bark:'#7d5644',reach:1,lift:-.15,dens:1.25,crown:'conical',blossom:['#d9c07a'],fruit:['#7a5a3c','#6a4c32'],fruitSize:.8,flowering:0},
  birch:{size:.78,tints:['#9cc06a','#aacb76','#8cb45e','#c3cf66'],bark:'#e3ded2',reach:.82,lift:.4,dens:.9,crown:'upright',blossom:['#dcd88f'],fruit:['#b8b070'],fruitSize:.45,flowering:0}};
 const smooth=THREE.MathUtils.smoothstep,CROWN={round:h=>smooth(h,.07,.34)*(1-.42*smooth(h,.6,1)),broad:h=>smooth(h,.1,.3)*(1-.22*smooth(h,.72,1)),weeping:h=>smooth(h,.2,.42)*(1-.2*smooth(h,.8,1)),upright:h=>smooth(h,.12,.4)*(1-.55*smooth(h,.5,1))*.95,conical:h=>smooth(h,.04,.12)*Math.max(.12,1.12-.98*h)};
 // One leaf of each outline, 1 long from its stem and slightly cupped so it catches light from any side.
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
  tree.traverse(o=>{if(o.isMesh||o.isSprite){if(!isShared(o.geometry))o.geometry?.dispose();for(const m of [o.material,o.customDepthMaterial])if(m&&!isShared(m))m.dispose();if(o.isInstancedMesh)o.dispose();}});tree.clear();ends=[];leaves=[];pickables=[];pickPoints=[];items=[];boughs=[];clipRings=[];kitParts=new Map();if(!st.guide){frameBox=null;kitView='';}
  const d=st.design,P=d.print;let span=3,reach=0,total=.1;for(const it of st.layout.values()){for(const path of it.paths)for(const v of path)reach=Math.max(reach,Math.abs(v.x)*MM);for(const o of it.outputs)total=Math.max(total,o.distance*MM);}
  // A real trunk is stout at the foot and fine at the tips, more so the taller the tree; the printed pipes are drawn with that taper.
  // Make shows what the printer makes: the pipes at their true thickness, with the printed leaf sprays instead of the living canopy.
  const bare=document.body.dataset.mode==='print',kit=bare&&!!st.guide,sp=SPECIES[d.tree]||SPECIES.apple,tree0=M.TREES[d.tree]||M.TREES[M.DEFAULT_TREE],barkOf=c=>sp.bark?mix(c,sp.bark,.7):new THREE.Color(c);rootMat.color.copy(barkOf('#4b3c30'));
  const sm=THREE.MathUtils.smoothstep,age=Math.min(1,Math.max(0,(total-.8)/3)),slim=.58+.42*Math.min(1,Math.max(0,(total-.5)/2.2)),fat=s=>{if(bare)return 1;const h=Math.min(1,s/total);return slim*(1+age*(.8*(1-Math.min(1,h/.5))**1.7-.3*sm(h,.55,1)));};
  // The crown: no boughs on the lowest trunk, the longest ones in the middle, shorter toward the top. A sapling only has a few shoots.
  const crown=h=>total<2.2?.55+.45*h:CROWN[sp.crown](h),reachMax=Math.min(2.2,Math.max(.16,.3*total))*sp.reach,leafSize=Math.min(.23,Math.max(.13,.125+.016*total))*sp.size,dense=(compact?.6:1)*sp.dens*Math.min(1,Math.sqrt(22/Math.max(1,st.layout.size))),foliage=[],blossom=[],apples=[],leafCol=new THREE.Color();
  // The stone base is as big as the tree needs. For a twig the lawn comes up around it, so the twig stands in the grass.
  const k=Math.min(1,Math.max(.4,(reach*.55+.4)/1.5)),lift=(1-k)/.6*.5;plinth.scale.set(k,1,k);inset.scale.set(k,1,k);ground.position.y=GROUND_Y+lift;grass.position.y=lawn.position.y=lift;{const cut=lawnR.findIndex(r=>r<1.5*k+.14);lawn.count=cut<0?lawnR.length:cut;}
  const box=new THREE.Box3(new THREE.Vector3(-1.5*k,GROUND_Y+lift,-1),new THREE.Vector3(1.5*k,2.4,1));// room for a young tree to grow into
  const ids=new Set(d.nodes.map(n=>n.id)),fresh=[...ids].filter(id=>!built.ids.has(id)),all=!built.ids.size||fresh.length===ids.size,rootItem=[...st.layout.values()].find(it=>!it.node.parent);
  rebuildBase((rootItem?app.look(rootItem,false).gi.in:P.bore/2+P.wall)*fat(0));
  for(const item of st.layout.values()){const n=item.node,meta=M.TYPES[n.type],L=app.look(item),first=tree.children.length,split=kit&&M.printPlan(n,L.gi)==='split',grow={value:1e9},s0=n.parent?st.layout.get(n.parent).outputs[n.port].distance:0,depth=bendable(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}),grow);
   const mat=bendable(new THREE.MeshStandardMaterial({color:barkOf(L.bark),map:bark,bumpMap:bark,bumpScale:1.5,roughness:.9,side:THREE.DoubleSide}),grow),rec={id:n.id,grow,mat,base:new THREE.Color(meta.color),glow:0,s0:s0*MM,s1:Math.max(...item.outputs.map(o=>o.distance))*MM,depth:st.score?.notes.get(n.id)?.depth??-2,ends:[]};items.push(rec);
   const hash=(k,m=1)=>{let h=2166136261;for(const c of n.id+':'+k)h=Math.imul(h^c.charCodeAt(0),16777619);return ((h>>>0)%1000)/1000*m;};
   L.tb.forEach((t,k)=>{const path=item.paths[k],pts=clean(path).map(p=>v3(p)),s1=item.outputs[k].distance,len=Math.max(1,t.L),segs=Math.max(10,Math.round(len/5)),radial=kit?24:22,radiusAt=u=>t.radius(u*t.L)*MM*fat((s0+u*len)*MM);
    const curve=new THREE.CatmullRomCurve3(pts,false,'centripetal'),g=taperTube(curve,segs,radial,radiusAt,len),aS=new Float32Array(g.attributes.position.count);
    for(let v=0;v<aS.length;v++)aS[v]=(s0+Math.floor(v/(radial+1))/segs*len)*MM;g.setAttribute('aS',new THREE.BufferAttribute(aS,1));if(split)halves(g,mat,n.id,depth,grow,segs,radial,P.bore/2*MM,barkOf(L.bark));else add(g,mat,n.id,depth);
    curve.getSpacedPoints(segs).forEach((p,i)=>pickPoints.push({id:n.id,p,s:(s0+i/segs*len)*MM,r:radiusAt(i/segs)}));
    for(const p of pts)box.expandByPoint(p);span=Math.max(span,s1*MM);
    // Canopy on this limb.
    const hab=HABIT[n.type]||HABIT.growth;if(hab.dens&&!bare){const lift=Math.max(-1.4,Math.min(.9,hab.lift+sp.lift)),mood=MOOD[n.type],kindly=['growth','success','friendship','hope','branch'].includes(n.type),moodCol=mood&&new THREE.Color(mood[0]);const rand=seeded(n.id+':canopy:'+k),buf={pos:[],nor:[],uv:[],s:[],idx:[]},side=new THREE.Vector3(),basis=new THREE.Matrix4(),X=new THREE.Vector3(),Nn=new THREE.Vector3(),lush=(n.bloom==='leaves'?1.25:1)*(.8+.1*(n.intensity||2)),depthOf=rec.depth;
     const leafOn=(pt,angle,scale=1)=>{if(rand()>hab.leaves*lush)return;around(pt.d,angle,side);const dl=pt.d.clone().multiplyScalar(.45).addScaledVector(side,.8);dl.y+=lift>0?.28:-.55;dl.normalize();
      Nn.copy(UP).addScaledVector(dl,-dl.y).add(X.set(rand()-.5,0,rand()-.5).multiplyScalar(.7));if(Nn.lengthSq()<.01)Nn.copy(Zax);Nn.normalize();X.crossVectors(dl,Nn).normalize();Nn.crossVectors(X,dl);
      const l=leafSize*scale*(.7+.6*rand());leafCol.set(sp.tints[Math.floor(rand()*sp.tints.length)]);if(mood)leafCol.lerp(moodCol,mood[1]);foliage.push({m:basis.makeBasis(X,dl,Nn).scale(new THREE.Vector3(l,l,l)).setPosition(pt.p).clone(),c:leafCol.multiplyScalar(.98+.3*rand()).clone(),s:pt.s,id:n.id,depth:depthOf,phase:rand()*6.28,w:1});box.expandByPoint(pt.p);};
     const bloomAt=pt=>{const r=leafSize/sp.size*(.42+.2*rand())*(sp.flowering>.4?1.35:1);around(pt.d,rand()*6.28,side);X.copy(pt.d).addScaledVector(side,.5).addScaledVector(UP,.5).normalize();blossom.push({m:new THREE.Matrix4().compose(pt.p.clone().addScaledVector(X,r*.3),new THREE.Quaternion().setFromUnitVectors(UP,X),new THREE.Vector3(r,r,r)),c:leafCol.set(sp.blossom[Math.floor(rand()*sp.blossom.length)]).clone(),s:pt.s,id:n.id,depth:depthOf,phase:rand()*6.28,w:.35});};
     const dress=(path,from,tuft)=>{for(let q=from;q<path.length;q++){if(kindly&&sp.flowering>.4&&rand()<sp.flowering*.55)bloomAt(path[q]);leafOn(path[q],q*2.4+rand()*2);if(rand()<.85)leafOn(path[q],q*2.4+3.1+rand());if(rand()<.4)leafOn(path[q],q*2.4+1.6+rand());}const tip=path[path.length-1];for(let q=0;q<tuft;q++)leafOn(tip,q*2.1+rand()*2,1.1);
      if(n.bloom==='flowers'&&rand()<.62||kindly&&rand()<sp.flowering)bloomAt(tip);
      if(n.bloom==='fruit'&&rand()<.5){const at=path[Math.max(1,path.length-2)],r=leafSize/sp.size*sp.fruitSize*(.2+.09*rand());apples.push({m:new THREE.Matrix4().compose(at.p.clone().add(X.set(0,-at.r-.01,0)),new THREE.Quaternion(),new THREE.Vector3(r,r,r)),c:leafCol.set(sp.fruit[Math.floor(rand()*sp.fruit.length)]).clone(),s:at.s,id:n.id,depth:depthOf,phase:rand()*6.28,w:.16});}};
     const arm=len*MM,count=Math.max(1,Math.round(arm/.24*hab.dens*dense)),phi=rand()*6.28,tg=new THREE.Vector3(),c=new THREE.Vector3();
     for(let i=0;i<count;i++){const u=Math.min(.97,(i+.3+rand()*.55)/count);if(n.type==='leaf'&&u>.55)continue;const sAt=(s0+u*len)*MM,cr=crown(sAt/total);if(cr<.06)continue;
      curve.getPointAt(u,c);curve.getTangentAt(u,tg);around(tg,phi+i*2.39996+rand()*.5,side);const L=reachMax*cr*hab.len*(.6+.75*rand()),rl=radiusAt(u);
      const B=limb(buf,c.clone().addScaledVector(side,rl*.45),side.clone().multiplyScalar(.9).addScaledVector(tg,.5).addScaledVector(UP,.18),L,Math.min(.05,Math.max(.011,rl*.32)),sAt,7,5,lift,.5,rand);box.expandByPoint(B[B.length-1].p);
      const twigs=Math.min(6,2+Math.floor(L/.2));for(let j=0;j<twigs;j++){const at=B[Math.min(B.length-2,1+Math.floor((.25+.7*(j+rand()*.7)/twigs)*(B.length-2)))];around(at.d,j*2.4+rand()*1.5,side);
       const W=limb(buf,at.p,at.d.clone().multiplyScalar(.6).addScaledVector(side,.85),L*(.3+.32*rand())*(1-.3*j/twigs),at.r*.62,at.s,4,4,lift*.8,.6,rand);dress(W,1,2);box.expandByPoint(W[W.length-1].p);}
      dress(B,3,3);}
     // A limb that ends in the open finishes in a spray of shoots, so its tip is leafy rather than a stump.
     if(k>=M.outputCount(n)||!M.occupied(d,n.id,k)){const u=n.type==='leaf'?.5:.96,sAt=(s0+u*len)*MM,L=Math.max(.2,reachMax*.42*hab.len),rl=radiusAt(u);curve.getPointAt(u,c);curve.getTangentAt(u,tg);
      for(let i=0;i<(n.type==='leaf'?2:4);i++){around(tg,phi+i*1.7+rand(),side);const B=limb(buf,c.clone().addScaledVector(side,rl*.5),tg.clone().multiplyScalar(n.type==='leaf'?.5:.9).addScaledVector(side,.75),L*(.7+.6*rand()),Math.max(.01,rl*.3),sAt,5,4,lift*.6,.5,rand);dress(B,1,3);box.expandByPoint(B[B.length-1].p);}}
     if(buf.idx.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(buf.pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(buf.nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(buf.uv,2));g.setAttribute('aS',new THREE.Float32BufferAttribute(buf.s,1));g.setIndex(buf.idx);boughs.push(add(g,mat,n.id,depth));}}
    const end=pts[pts.length-1],dir=end.clone().sub(pts[pts.length-2]).normalize(),re=radiusAt(1),open=k<M.outputCount(n),cap=()=>add(withS(align(new THREE.SphereGeometry(re,22,8,0,Math.PI*2,0,Math.PI/2),end,dir),s1*MM),mat,n.id,depth);
    if(n.type==='pause'){const cut=bendable(new THREE.MeshStandardMaterial({color:'#f1e4cc',map:cutTex,roughness:.85}),grow);add(withS(align(new THREE.CircleGeometry(re,32).rotateX(-Math.PI/2),end,dir),s1*MM),cut,n.id,depth);}
    else if(open&&!M.occupied(d,n.id,k)){cap();const bud=new THREE.Mesh(budGeo,budMat.clone()),tip=end.clone().addScaledVector(dir,re*.55),sc=Math.max(re*1.2,.1);bud.castShadow=true;tree.add(bud);pickPoints.push({id:n.id,port:k,p:tip.clone().addScaledVector(dir,re*1.2),s:s1*MM,r:re*1.6});
     rec.ends.push({id:n.id,port:k,mesh:bud,tip,s:s1*MM,base:new THREE.Quaternion().setFromUnitVectors(UP,dir),sv:new THREE.Vector3(sc,sc,sc),phase:hash('b'+k,6.28),kind:'bud'});}
    else if(!open)cap();
    if(n.type==='leaf'){const lm=new THREE.MeshPhysicalMaterial({color:C.leaf,roughness:.45,sheen:.5,sheenColor:new THREE.Color('#f4ffe6'),sheenRoughness:.5,clearcoat:.15,emissive:new THREE.Color(C.glow),emissiveIntensity:0,side:THREE.DoubleSide});
     const group=new THREE.Group(),blade=new THREE.Mesh(bladeGeo,lm),rib=new THREE.Mesh(ribGeo,ribMat),halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:C.glow,transparent:true,opacity:0,depthWrite:false}));
     blade.castShadow=rib.castShadow=true;blade.userData.id=n.id;group.add(blade,rib);tree.add(group,halo);pickables.push(blade);halo.scale.setScalar(.85*n.size);halo.renderOrder=1;
     const V={id:n.id,mesh:group,halo,material:lm,tip:end,s:s1*MM,base:new THREE.Quaternion().setFromUnitVectors(UP,dir),dir,sv:new THREE.Vector3(n.size,n.size,n.size),size:n.size,phase:hash('v',6.28),level:0,kind:'voice'};leaves.push(V);rec.ends.push(V);
     box.expandByPoint(end.clone().addScaledVector(dir,.4*n.size));pickPoints.push({id:n.id,p:end.clone().addScaledVector(dir,.18*n.size),s:s1*MM,r:.12*n.size});}});
   // Adornments, placed where the plan view draws them and spread a little in depth around the limb.
   L.deco.forEach((a,i)=>{const t=L.tb[a.arm],w=t.radius(a.s)*MM*fat((s0+a.s)*MM),side=hash('z'+i)<.5?-1:1,at=new THREE.Vector3(a.x*MM,-a.y*MM,side*w*(.25+hash('d'+i,.5))),s=(s0+a.s)*MM,E={id:n.id,tip:at,s,phase:hash('p'+i,6.28)};
    if(a.kind==='leaf'){const m=new THREE.Mesh(foliageGeo,leafMat(a.fill));m.castShadow=true;tree.add(m);rec.ends.push({...E,mesh:m,kind:'leaf',sv:new THREE.Vector3(a.size*.75,a.size*a.stretch,a.size*.75).multiplyScalar(MM),
      base:new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),-a.deg*Math.PI/180).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((hash('x'+i)-.5)*.9,side*(.3+hash('y'+i,1.1)),0,'YXZ')))});box.expandByPoint(at);}
    else if(a.kind==='flower'){const g=new THREE.Group(),r=a.r*MM;for(let k=0;k<5;k++){const p=new THREE.Mesh(petalGeo,petalMat(a.fill));p.position.set(Math.cos(k*1.2566),Math.sin(k*1.2566),0);p.castShadow=true;g.add(p);}const c=new THREE.Mesh(pollenGeo,pollenMat);c.position.z=.25;g.add(c);tree.add(g);
     rec.ends.push({...E,mesh:g,kind:'flower',sv:new THREE.Vector3(r,r,r),base:new THREE.Quaternion().setFromEuler(new THREE.Euler((hash('x'+i)-.5)*.7,side*(.2+hash('y'+i,.6)),hash('r'+i,6.28)))});}
    else if(a.kind==='fruit'){const g=new THREE.Group(),r=a.r*MM,stalk=new THREE.Mesh(stalkGeo,stalkMat),f=new THREE.Mesh(fruitGeo,fruitMat(a.fill));stalk.scale.set(r,r*1.1,r);f.scale.setScalar(r);f.position.y=-r*2;f.castShadow=true;g.add(stalk,f);tree.add(g);rec.ends.push({...E,mesh:g,kind:'fruit',sv:new THREE.Vector3(1,1,1),base:new THREE.Quaternion()});box.expandByPoint(at.clone().add(new THREE.Vector3(0,-r*3,0)));}
    else if(a.kind==='knot'){const g=knotGeo.clone().scale(a.r*MM,a.r*MM,a.r*MM).translate(a.x*MM,-a.y*MM,w*.82);add(withS(g,s),bendable(knotMat.clone(),grow),n.id,depth);}
    else if(a.kind==='stub'){const dir=new THREE.Vector3(a.ux,a.uy,0),g=align(new THREE.CylinderGeometry(a.w*.35*MM,a.w*.9*MM,a.L*MM,10,1).translate(0,a.L*MM/2,0),new THREE.Vector3(a.x*MM,-a.y*MM,0),dir);add(withS(g,s),bendable(new THREE.MeshStandardMaterial({color:'#9a9387',map:bark,roughness:.95}),grow),n.id,depth);}});
   ends.push(...rec.ends);
   // The joint: a slight swelling in the bark, like a growth node. The clip ring in the event's colour shows while building or making.
   const p0=clean(item.paths[0]),start=v3(p0[0]),dir=v3(p0[1]).sub(start).normalize(),Rc=L.gi.in*MM*fat(s0*MM),h=.07;
   const lip=(r,hh)=>[[r*.9,-hh/2],[r,-hh/2+.012],[r,hh/2-.012],[r*.9,hh/2]].map(([x,y])=>new THREE.Vector2(x,y));
   add(withS(align(new THREE.LatheGeometry(lip(Rc*1.045,h),40),start.clone().addScaledVector(dir,h*.3),dir),s0*MM),bendable(new THREE.MeshStandardMaterial({color:mix(barkOf(L.bark),'#20180f',.22),map:bark,bumpMap:bark,bumpScale:1.5,roughness:.92}),grow),n.id,depth);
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
  sprout(leafGeo(tree0.leaf),canopyMat,foliage);sprout(blossomGeo,blossomMat,blossom);sprout(appleGeo,appleMat,apples);
  const first=!bounds;bounds=box;fit(!first);
  const size=box.getSize(new THREE.Vector3()),c=box.getCenter(new THREE.Vector3()),r=Math.max(size.x,size.y)/2+2.5;
  sun.target.position.copy(c);sun.position.copy(c).addScaledVector(sunDir,20);Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:1,far:45});sun.shadow.camera.updateProjectionMatrix();}

 // Camera framing keeps the current viewing direction and eases toward the new target.
 const goal={pos:null,target:null,t:1},defaultDir=new THREE.Vector3(.32,.2,1).normalize();
 // The view is offset so the tree sits in the part of the stage the floating panels leave free.
 function fit(animate,toward){if(!bounds)return;const B=frameBox||bounds,size=B.getSize(new THREE.Vector3()),c=B.getCenter(new THREE.Vector3()),I=app.insets();if(!I.w||!I.h)return;
  camera.setViewOffset(I.w,I.h,(I.r-I.l)/2,(I.b-I.t)/2,I.w,I.h);const fw=Math.max(.25,(I.w-I.l-I.r)/I.w),fh=Math.max(.35,(I.h-I.t-I.b)/I.h);
  const half=THREE.MathUtils.degToRad(camera.fov/2),dist=Math.max(size.y/2/(Math.tan(half)*fh),size.x/2/(Math.tan(half)*camera.aspect*fw))*1.1+1;
  controls.maxDistance=Math.max(34,dist*1.2);const dir=toward?toward.clone():goal.pos?camera.position.clone().sub(controls.target).normalize():defaultDir.clone();if(dir.y<.08)dir.y=.08;dir.normalize();
  const pos=c.clone().addScaledVector(dir,dist);if(!animate){camera.position.copy(pos);controls.target.copy(c);goal.pos=pos;goal.target=c;goal.t=1;return;}
  goal.from={pos:camera.position.clone(),target:controls.target.clone()};goal.pos=pos;goal.target=c;goal.t=0;}
 let userMoved=false;controls.addEventListener('start',()=>{goal.t=1;userMoved=true;hideHint();});
 app.refit=()=>{userMoved=false;fit(true);};

 // Picking and hover labels.
 // Picking projects points on each bent centreline to the screen, so it matches what the wind has moved.
 const tip=$('stageTip'),pv=new THREE.Vector3(),pb=new THREE.Vector3();let down=null,hover=null;
 function pick(ev){if(built.kit)return null;const r=canvas.getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top,focal=r.height/2/Math.tan(THREE.MathUtils.degToRad(camera.fov/2));let best=null,bestD=Infinity;
  for(const c of pickPoints){pv.copy(c.p).add(bendOffset(c.s,c.p,pb));const dist=pv.distanceTo(camera.position);pv.project(camera);if(pv.z>1)continue;
   const d=Math.hypot((pv.x+1)/2*r.width-x,(1-pv.y)/2*r.height-y)-(c.r/dist*focal+5);if(d<bestD){bestD=d;best=c;}}
  return best&&bestD<=0?best:null;}
 canvas.addEventListener('pointerdown',ev=>{down={x:ev.clientX,y:ev.clientY};});
 canvas.addEventListener('pointerup',ev=>{if(down&&Math.hypot(ev.clientX-down.x,ev.clientY-down.y)<5){const hit=pick(ev);if(hit)app.select(hit.id,hit.port);}down=null;});
 canvas.addEventListener('pointermove',ev=>{hover=ev;});
 canvas.addEventListener('pointerleave',()=>{hover=null;tip.hidden=true;canvas.classList.remove('pointing');});
 function updateHover(st){if(!hover)return;const ev=hover;hover=null;const hit=down?null:pick(ev),item=hit&&st.layout.get(hit.id);canvas.classList.toggle('pointing',!!item);tip.hidden=!item;if(!item)return;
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
 function leaveKit(){kitE=0;kitOff=new Map();capS=1;baseDisc.position.y=BASE_Y+.025;stem.position.y=(BASE_Y+.05)/2;baseDisc.visible=stem.visible=roots.visible=true;}

 // Frame loop: runs only while the stage is visible.
 const clock=new THREE.Clock(),tmp=new THREE.Vector3(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0);
 let speed=0;
 function frame(){const dt=Math.min(clock.getDelta(),.05),now=performance.now()/1000,st=app.state(),motion=calm?.35:1;
  if(st.layout!==built.layout||st.design.print.bore!==built.bore||st.design.print.wall!==built.wall||(document.body.dataset.mode==='print')!==built.bare||(document.body.dataset.mode==='print'&&!!st.guide)!==built.kit){const was=built.kit;rebuild(st);if(was&&!built.kit)leaveKit();}
  // While parts are being put together the air is still, so each one moves only as the guide moves it.
  const gd=built.kit?st.guide:null;asm+=((gd?1:0)-asm)*Math.min(1,dt*4);
  const w=app.wind(now);speed+=(w.speed-speed)*Math.min(1,dt*2.5);const n=Math.min(1,speed/14),c=Math.cos(w.angle),s=Math.sin(w.angle);
  U.uTime.value=now;const lean=n**1.3*.7*motion*(1-asm);U.uBend.value.set(lean*c,lean*s*.18,0);U.uTurb.value=Math.min(1,speed/10)*(.35+.65*w.gust)*motion*(1-asm);
  G.uLean.value=n**1.2*.9*c*motion;G.uTurb.value=Math.min(1,speed/9)*(.3+.7*w.gust)*motion;G.uPhase.value+=dt*(.25+speed*.3*c)*motion;
  S.uDir.value.set(c,s,0);S.uTravel.value+=dt*(.4+speed*.45)*motion;S.uLen.value=.35+speed*.11;S.uOpacity.value=calm?0:Math.min(1,speed/5)*.42;
  P.uTravel.value+=dt*(.25+speed*.3)*motion;P.uOpacity.value=calm?0:Math.min(1,Math.max(0,(speed-.6)/4))*.95;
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
   if(voice){L.material.emissiveIntensity=level*.55+(L.id===st.selected?.12:0);L.halo.position.copy(L.mesh.position).addScaledVector(L.dir,.2*L.size);L.halo.material.opacity=level*.55*g;}}
  while(app.pulses.length){const p=app.pulses.shift(),L=leaves.find(v=>v.id===p.id),ring=rings.find(r=>!r.mesh.visible)||rings[0];if(!L)continue;
   Object.assign(ring,{age:0,vel:p.vel});ring.mesh.visible=true;ring.mesh.position.copy(L.halo.position);}
  for(const r of rings){if(!r.mesh.visible)continue;r.age+=dt;const k=r.age/r.life;if(k>=1){r.mesh.visible=false;continue;}
   r.mesh.scale.setScalar(.1+(1-(1-k)**3)*.8);r.mesh.material.opacity=.36*r.vel*(1-k)**1.8;r.mesh.quaternion.copy(camera.quaternion);}
  if(goal.t<1&&goal.from){goal.t=Math.min(1,goal.t+dt/.9);const e=1-(1-goal.t)**3;camera.position.lerpVectors(goal.from.pos,goal.pos,e);controls.target.lerpVectors(goal.from.target,goal.target,e);}
  controls.update();sky.position.copy(camera.position);
  // Haze starts just in front of the tree at any zoom, so a distant camera (a tall phone screen) does not fog it out.
  const cd=camera.position.distanceTo(controls.target);scene.fog.near=cd-2;scene.fog.far=cd+27;S.uFogNear.value=cd*.6;S.uFogFar.value=cd*1.8;updateHover(st);
  renderer.render(scene,camera);}

 function resize(){const r=host.getBoundingClientRect();if(!r.width||!r.height)return;renderer.setSize(r.width,r.height,false);const I=app.insets();camera.setViewOffset(I.w,I.h,(I.r-I.l)/2,(I.b-I.t)/2,I.w,I.h);if(bounds&&!userMoved)fit(false);}
 new ResizeObserver(resize).observe(host);
 let running=false;
 function sync(){const on=!host.hidden;if(on===running)return;running=on;if(on){app.pulses.length=0;resize();clock.getDelta();if(bounds)fit(false);renderer.setAnimationLoop(frame);}else renderer.setAnimationLoop(null);}
 new MutationObserver(sync).observe(host,{attributes:true,attributeFilter:['hidden']});sync();
}

if(renderer)start();
else{const b=document.querySelector('[data-view="scene"]');if(b){b.disabled=true;b.title=app.sceneError;}app.setView('plan');}
