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

 // The tree: tapered bark limbs from the model's pipe-model girth, a clip ring in each event's colour at its joint,
 // and the same foliage, blossom, fruit, knots and scars as the plan view (app.look), moving with the wind.
 const tree=new THREE.Group();scene.add(tree);
 let ends=[],leaves=[],pickables=[],pickPoints=[],items=[],built={layout:null,bore:0,wall:0,ids:new Set()},bounds=null,reveal=null;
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
 function rebuild(st){
  tree.traverse(o=>{if(o.isMesh||o.isSprite){if(!isShared(o.geometry))o.geometry?.dispose();for(const m of [o.material,o.customDepthMaterial])if(m&&!isShared(m))m.dispose();}});tree.clear();ends=[];leaves=[];pickables=[];pickPoints=[];items=[];
  const d=st.design,P=d.print;let span=3,reach=0;for(const it of st.layout.values())for(const path of it.paths)for(const v of path)reach=Math.max(reach,Math.abs(v.x)*MM);
  // The stone base is as big as the tree needs. For a twig the lawn comes up around it, so the twig stands in the grass.
  const k=Math.min(1,Math.max(.4,(reach*.55+.4)/1.5)),lift=(1-k)/.6*.5;plinth.scale.set(k,1,k);inset.scale.set(k,1,k);ground.position.y=GROUND_Y+lift;grass.position.y=lawn.position.y=lift;{const cut=lawnR.findIndex(r=>r<1.5*k+.14);lawn.count=cut<0?lawnR.length:cut;}
  const box=new THREE.Box3(new THREE.Vector3(-1.5*k,GROUND_Y+lift,-1),new THREE.Vector3(1.5*k,2.4,1));// room for a young tree to grow into
  const ids=new Set(d.nodes.map(n=>n.id)),fresh=[...ids].filter(id=>!built.ids.has(id)),all=!built.ids.size||fresh.length===ids.size,rootItem=[...st.layout.values()].find(it=>!it.node.parent);
  rebuildBase(rootItem?app.look(rootItem,false).gi.in:P.bore/2+P.wall);
  for(const item of st.layout.values()){const n=item.node,meta=M.TYPES[n.type],L=app.look(item),grow={value:1e9},s0=n.parent?st.layout.get(n.parent).outputs[n.port].distance:0,depth=bendable(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}),grow);
   const mat=bendable(new THREE.MeshStandardMaterial({color:L.bark,map:bark,bumpMap:bark,bumpScale:1.5,roughness:.9,side:THREE.DoubleSide}),grow),rec={id:n.id,grow,mat,base:new THREE.Color(meta.color),glow:0,s0:s0*MM,s1:Math.max(...item.outputs.map(o=>o.distance))*MM,depth:st.score?.notes.get(n.id)?.depth??-2,ends:[]};items.push(rec);
   const hash=(k,m=1)=>{let h=2166136261;for(const c of n.id+':'+k)h=Math.imul(h^c.charCodeAt(0),16777619);return ((h>>>0)%1000)/1000*m;};
   L.tb.forEach((t,k)=>{const path=item.paths[k],pts=clean(path).map(p=>v3(p)),s1=item.outputs[k].distance,len=Math.max(1,t.L),segs=Math.max(10,Math.round(len/5)),radial=22,radiusAt=u=>t.radius(u*t.L)*MM;
    const curve=new THREE.CatmullRomCurve3(pts,false,'centripetal'),g=taperTube(curve,segs,radial,radiusAt,len),aS=new Float32Array(g.attributes.position.count);
    for(let v=0;v<aS.length;v++)aS[v]=(s0+Math.floor(v/(radial+1))/segs*len)*MM;g.setAttribute('aS',new THREE.BufferAttribute(aS,1));add(g,mat,n.id,depth);
    curve.getSpacedPoints(segs).forEach((p,i)=>pickPoints.push({id:n.id,p,s:(s0+i/segs*len)*MM,r:radiusAt(i/segs)}));
    for(const p of pts)box.expandByPoint(p);span=Math.max(span,s1*MM);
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
   L.deco.forEach((a,i)=>{const t=L.tb[a.arm],w=t.radius(a.s)*MM,side=hash('z'+i)<.5?-1:1,at=new THREE.Vector3(a.x*MM,-a.y*MM,side*w*(.25+hash('d'+i,.5))),s=(s0+a.s)*MM,E={id:n.id,tip:at,s,phase:hash('p'+i,6.28)};
    if(a.kind==='leaf'){const m=new THREE.Mesh(foliageGeo,leafMat(a.fill));m.castShadow=true;tree.add(m);rec.ends.push({...E,mesh:m,kind:'leaf',sv:new THREE.Vector3(a.size*.75,a.size*a.stretch,a.size*.75).multiplyScalar(MM),
      base:new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),-a.deg*Math.PI/180).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((hash('x'+i)-.5)*.9,side*(.3+hash('y'+i,1.1)),0,'YXZ')))});box.expandByPoint(at);}
    else if(a.kind==='flower'){const g=new THREE.Group(),r=a.r*MM;for(let k=0;k<5;k++){const p=new THREE.Mesh(petalGeo,petalMat(a.fill));p.position.set(Math.cos(k*1.2566),Math.sin(k*1.2566),0);p.castShadow=true;g.add(p);}const c=new THREE.Mesh(pollenGeo,pollenMat);c.position.z=.25;g.add(c);tree.add(g);
     rec.ends.push({...E,mesh:g,kind:'flower',sv:new THREE.Vector3(r,r,r),base:new THREE.Quaternion().setFromEuler(new THREE.Euler((hash('x'+i)-.5)*.7,side*(.2+hash('y'+i,.6)),hash('r'+i,6.28)))});}
    else if(a.kind==='fruit'){const g=new THREE.Group(),r=a.r*MM,stalk=new THREE.Mesh(stalkGeo,stalkMat),f=new THREE.Mesh(fruitGeo,fruitMat(a.fill));stalk.scale.set(r,r*1.1,r);f.scale.setScalar(r);f.position.y=-r*2;f.castShadow=true;g.add(stalk,f);tree.add(g);rec.ends.push({...E,mesh:g,kind:'fruit',sv:new THREE.Vector3(1,1,1),base:new THREE.Quaternion()});box.expandByPoint(at.clone().add(new THREE.Vector3(0,-r*3,0)));}
    else if(a.kind==='knot'){const g=knotGeo.clone().scale(a.r*MM,a.r*MM,a.r*MM).translate(a.x*MM,-a.y*MM,w*.82);add(withS(g,s),bendable(knotMat.clone(),grow),n.id,depth);}
    else if(a.kind==='stub'){const dir=new THREE.Vector3(a.ux,a.uy,0),g=align(new THREE.CylinderGeometry(a.w*.35*MM,a.w*.9*MM,a.L*MM,10,1).translate(0,a.L*MM/2,0),new THREE.Vector3(a.x*MM,-a.y*MM,0),dir);add(withS(g,s),bendable(new THREE.MeshStandardMaterial({color:'#9a9387',map:bark,roughness:.95}),grow),n.id,depth);}});
   ends.push(...rec.ends);
   // The joint: a darker band of bark with a clip ring in the event's colour.
   const p0=clean(item.paths[0]),start=v3(p0[0]),dir=v3(p0[1]).sub(start).normalize(),Rc=L.gi.in*1.1*MM,h=.1;
   const lip=(r,hh)=>[[r*.9,-hh/2],[r,-hh/2+.008],[r,hh/2-.008],[r*.9,hh/2]].map(([x,y])=>new THREE.Vector2(x,y));
   add(withS(align(new THREE.LatheGeometry(lip(Rc,h),40),start.clone().addScaledVector(dir,h*.3),dir),s0*MM),bendable(new THREE.MeshStandardMaterial({color:mix(L.bark,'#20180f',.3),map:bark,roughness:.9}),grow),n.id,depth);
   add(withS(align(new THREE.LatheGeometry(lip(Rc*1.03,.032),40),start.clone().addScaledVector(dir,h*.3),dir),s0*MM),bendable(new THREE.MeshStandardMaterial({color:meta.color,roughness:.55}),grow),n.id,depth);}
  U.uSpan.value=span;built={layout:st.layout,bore:P.bore,wall:P.wall,ids};
  // New blocks grow out of their parent; a new or reopened tree grows up from the ground.
  const growing=calm||!fresh.length?null:new Set(all?ids:fresh),list=items.filter(r=>growing?.has(r.id));
  reveal=list.length?{ids:growing,from:all?0:Math.min(...list.map(r=>r.s0)),to:Math.max(...list.map(r=>r.s1))+.3,t:0,dur:all?Math.min(4,1.6+list.length*.09):1}:null;
  if(reveal)for(const r of list)r.grow.value=reveal.from;
  const first=!bounds;bounds=box;fit(!first);
  const size=box.getSize(new THREE.Vector3()),c=box.getCenter(new THREE.Vector3()),r=Math.max(size.x,size.y)/2+2.5;
  sun.target.position.copy(c);sun.position.copy(c).addScaledVector(sunDir,20);Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:1,far:45});sun.shadow.camera.updateProjectionMatrix();}

 // Camera framing keeps the current viewing direction and eases toward the new target.
 const goal={pos:null,target:null,t:1},defaultDir=new THREE.Vector3(.32,.2,1).normalize();
 // The view is offset so the tree sits in the part of the stage the floating panels leave free.
 function fit(animate){if(!bounds)return;const size=bounds.getSize(new THREE.Vector3()),c=bounds.getCenter(new THREE.Vector3()),I=app.insets();if(!I.w||!I.h)return;
  camera.setViewOffset(I.w,I.h,(I.r-I.l)/2,(I.b-I.t)/2,I.w,I.h);const fw=Math.max(.25,(I.w-I.l-I.r)/I.w),fh=Math.max(.35,(I.h-I.t-I.b)/I.h);
  const half=THREE.MathUtils.degToRad(camera.fov/2),dist=Math.max(size.y/2/(Math.tan(half)*fh),size.x/2/(Math.tan(half)*camera.aspect*fw))*1.1+1;
  const dir=goal.pos?camera.position.clone().sub(controls.target).normalize():defaultDir.clone();if(dir.y<.08)dir.y=.08;dir.normalize();
  const pos=c.clone().addScaledVector(dir,dist);if(!animate){camera.position.copy(pos);controls.target.copy(c);goal.pos=pos;goal.target=c;goal.t=1;return;}
  goal.from={pos:camera.position.clone(),target:controls.target.clone()};goal.pos=pos;goal.target=c;goal.t=0;}
 let userMoved=false;controls.addEventListener('start',()=>{goal.t=1;userMoved=true;hideHint();});
 app.refit=()=>{userMoved=false;fit(true);};

 // Picking and hover labels.
 // Picking projects points on each bent centreline to the screen, so it matches what the wind has moved.
 const tip=$('stageTip'),pv=new THREE.Vector3(),pb=new THREE.Vector3();let down=null,hover=null;
 function pick(ev){const r=canvas.getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top,focal=r.height/2/Math.tan(THREE.MathUtils.degToRad(camera.fov/2));let best=null,bestD=Infinity;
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

 // Frame loop: runs only while the stage is visible.
 const clock=new THREE.Clock(),tmp=new THREE.Vector3(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0);
 let speed=0;
 function frame(){const dt=Math.min(clock.getDelta(),.05),now=performance.now()/1000,st=app.state(),motion=calm?.35:1;
  if(st.layout!==built.layout||st.design.print.bore!==built.bore||st.design.print.wall!==built.wall)rebuild(st);
  const w=app.wind(now);speed+=(w.speed-speed)*Math.min(1,dt*2.5);const n=Math.min(1,speed/14),c=Math.cos(w.angle),s=Math.sin(w.angle);
  U.uTime.value=now;const lean=n**1.3*.7*motion;U.uBend.value.set(lean*c,lean*s*.18,0);U.uTurb.value=Math.min(1,speed/10)*(.35+.65*w.gust)*motion;
  G.uLean.value=n**1.2*.9*c*motion;G.uTurb.value=Math.min(1,speed/9)*(.3+.7*w.gust)*motion;G.uPhase.value+=dt*(.25+speed*.3*c)*motion;
  S.uDir.value.set(c,s,0);S.uTravel.value+=dt*(.4+speed*.45)*motion;S.uLen.value=.35+speed*.11;S.uOpacity.value=calm?0:Math.min(1,speed/5)*.42;
  P.uTravel.value+=dt*(.25+speed*.3)*motion;P.uOpacity.value=calm?0:Math.min(1,Math.max(0,(speed-.6)/4))*.95;
  if(reveal){reveal.t+=dt;const k=Math.min(1,reveal.t/reveal.dur),cur=reveal.from+(reveal.to-reveal.from)*(1-(1-k)**2.2);for(const r of items)if(reveal.ids.has(r.id))r.grow.value=k<1?cur:1e9;reveal.cur=cur;if(k>=1)reveal=null;}
  // The block the music is playing glows gold; the selected block glows in its own colour.
  for(const r of items){const playing=st.playing>=0&&r.depth===st.playing,target=playing?.38:r.id===st.selected?.3:0;r.glow+=(target-r.glow)*Math.min(1,dt*9);r.mat.emissive.copy(playing?gold:r.base);r.mat.emissiveIntensity=r.glow;}
  for(const L of ends){const grown=reveal?.ids.has(L.id)?Math.min(1,Math.max(0,(reveal.cur-L.s)/.12)):1,g=grown*grown*(3-2*grown);
   L.mesh.position.copy(L.tip).add(bendOffset(L.s,L.tip,tmp));L.mesh.visible=g>.001;L.mesh.scale.copy(L.sv).multiplyScalar(g);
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
