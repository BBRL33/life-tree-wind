import * as T from 'three';
import {builder} from './woods-routes.js?v=102';

const {abs,max,min,hypot,PI,sin}=Math;

// An inward-facing rock skin backs the loose boulders, including the
// sector around the passage. The opening overlaps both the stair throat
// and the level gallery used by an all-cave wood.
export function cavernShell(studio,layer,seat){
 const variant=seat.setting.variant;
 const tint=({ice:'#809eb6',crystal:'#685e75',mine:'#74604e',limestone:'#998e7a'})[variant]||'#73685c';
 const pos=[],uv=[],index=[],cols=[],color=new T.Color(tint);
 const colsAround=112,doorCols=8,rows=40,lintel=10;
 const half=.226,noise=studio.groundNoise;
 for(let i=0;i<=rows;i++){
  const tilt=max(0,i-lintel)/(rows-lintel)*PI/2;
  const y=i<=lintel?-.23+2.85*i/lintel:2.62+7.91*sin(tilt);
  const radius=i===rows?0:4.69*Math.cos(tilt)**.78;
  for(let j=0;j<=colsAround;j++){
   const angle=j<=doorCols?half*(2*j/doorCols-1):
    half+(2*PI-2*half)*(j-doorCols)/(colsAround-doorCols);
   const x=sin(angle),z=Math.cos(angle);
   const stratum=noise(2.3*x+y*.21,2.8*z+y*.89,4);
   const relief=noise(11*x+y,11*z-y*.61,3);
   const edge=T.MathUtils.smoothstep(Math.max(abs(x),1-z,(y-2.62)*.3),.245,.72);
   const r=radius*(1+edge*((stratum-.48)*.18+(relief-.5)*.056));
   const shade=.52+.46*stratum+.23*relief;
   pos.push(x*r,y,z*r);
   uv.push(angle*2.8,y*.57);
   cols.push(color.r*shade,color.g*shade,color.b*shade);
   if(!i||!j||i<=lintel&&j<=doorCols)continue;
   // The ore siding continues into its own lined adit on the west wall.
   if(variant==='mine'&&x<-.9&&abs(z)<.245&&y<2.36)continue;
   const n=i*(colsAround+1)+j;
   index.push(n-colsAround-2,n-1,n,n-colsAround-2,n,n-colsAround-1);
  }
 }
 const geo=new T.BufferGeometry();
 for(const [name,values,size] of [['position',pos,3],['uv',uv,2],['color',cols,3]])
  geo.setAttribute(name,new T.Float32BufferAttribute(values,size));
 geo.setIndex(index);geo.computeVertexNormals();
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:variant==='ice'?.43:.94});
 if(studio.GT.rock){mat.map=studio.GT.rock.map;mat.normalMap=studio.GT.rock.nor;}
 mat.userData.mineral=true;
 const shell=new T.Mesh(geo,mat);
 shell.name='Cavern lining';shell.position.set(seat.x,seat.floor,seat.z);
 shell.receiveShadow=true;shell.userData.walkVolumes=[];layer.add(shell);
}

// Close the space between the rectangular frame and the curved bore.
// Extend the reveal through the portal plane so oblique views cannot
// catch the exposed ends of the ceiling, stair treads or side courses.
function arch(studio,parent,y,z,tint){
 const rim=new T.Shape();
 rim.moveTo(-1.44,-.12);rim.lineTo(-1.44,2.86);rim.lineTo(1.44,2.86);
 rim.lineTo(1.44,-.12);rim.lineTo(.97,-.12);
 rim.lineTo(.97,1.52);
 rim.bezierCurveTo(.97,1.98,.52,2.29,0,2.29);
 rim.bezierCurveTo(-.52,2.29,-.97,1.98,-.97,1.52);
 rim.lineTo(-.97,-.12);rim.closePath();
 const geo=new T.ExtrudeGeometry(rim,{depth:.21,bevelThickness:.021,bevelSize:.019,bevelSegments:3,curveSegments:18});
 const mat=new T.MeshStandardMaterial({color:tint,roughness:.91});
 if(studio.GT.rock){mat.map=studio.GT.rock.map;mat.normalMap=studio.GT.rock.nor;}
 mat.userData.mineral=true;
 const surround=new T.Mesh(geo,mat);surround.name='Tunnel arch';
 surround.position.set(0,y,z);surround.receiveShadow=surround.castShadow=true;
 surround.userData.walkVolumes=[];parent.add(surround);
}

// Continuous hewn bore, with longitudinal seams rather than repeated
// panels. The end ring sits flush against the outside rock face.
function rockBore(studio,group,s,rand,ice,mine,b){
 const geo=new T.BufferGeometry(),pos=[],uv=[],cols=[],index=[];
 const width=44,rows=172,angle=Math.atan2(s.low-s.high,s.length);
 const noise=studio.groundNoise;
 const crystal=s.seat.setting.variant==='crystal',c=new T.Color();
 const stone=ice?'#8aafcb':mine?'#806951':crystal?'#635774':'#988776';
 for(let i=0;i<=rows;i++){
  const z=i*s.length/rows,base=z*Math.tan(angle);
  for(let j=0;j<=width;j++){
   const a=j*PI/width,x=Math.cos(a),rise=Math.sin(a);
   const long=noise(z*.43,j*.12,4),short=noise(z*3,j*.24,3);
   const seam=abs(sin(z*2.21+3.74*a+long*3.2));
   const d=.148*long+.075*short-.087*(1-seam)**3;
   // Turn the lower part of the arch into nearly vertical side walls.
   const r=Math.sign(x)*(1-(1-abs(x))**2.6);
   pos.push(r*(.984+d),base-.23+rise*(2.58+d),z);
   uv.push(a*1.3,z*.62);
   c.set(stone).multiplyScalar(.38+.73*long+.41*short+.23*seam);
   if(seam<.18)c.lerp(new T.Color(ice?'#d1e7ee':'#c7935f'),.26);
   cols.push(c.r,c.g,c.b);
   const n=i*(width+1)+j;
   if(i&&j)index.push(n-width-2,n-1,n,n-width-2,n,n-width-1);
  }
 }
 for(const [name,values,stride] of [['position',pos,3],['uv',uv,2],['color',cols,3]])
  geo.setAttribute(name,new T.Float32BufferAttribute(values,stride));
 geo.setIndex(index);geo.computeVertexNormals();
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:ice?.38:.96,side:T.DoubleSide,
  emissive:ice?'#184866':crystal?'#30253f':'#3d3021'});
 if(studio.GT.rock){mat.map=studio.GT.rock.map;mat.normalMap=studio.GT.rock.nor;mat.normalScale.setScalar(.85);}
 mat.userData.mineral=true;
 const lining=new T.Mesh(geo,mat);lining.name='Stratified tunnel';lining.receiveShadow=true;
 group.add(lining);
 for(let i=0;i<186;i++){
  const z=rand()*s.length,y=z*Math.tan(angle),sign=rand()<.5?1:-1;
  const w=.019+rand()**2*.147;
  b('pod',i%3?stone:'#686060',sign*(.835+.22*rand()),y+.022,z,w,.67*w,w*1.36,rand()*PI);
  if((crystal||ice)&&i%8===0)for(let j=0;j<4;j++){
   const h=.096+rand()*.42;
   b('quartz',ice?'#81cee4':j%2?'#7acac3':'#b18dd9',sign*(.997-.056*j),y+h*.31,z,h*.254,h,h*.21,rand(),sign*rand()*.84);
  }
  if(i%3===0&&!mine){
   const t=(rand()-.5)*1.21;
   b('quartz',stone,t,y+2.421-.2*abs(t),z,.1,.13+rand()*.36,.113,0,PI);
  }
 }
 if(mine){
  // Suspend each span from the actual bent, including both terminals.
  // End the run in metal junction boxes rather than at the portal plane.
  const points=[],x=.49;
  for(let i=0;i<9;i++){
   const z=(i*8+.5)*s.length/72,y=z*Math.tan(angle)+2.045;
   b('box','#493930',x,y+.21,z,.066,.47,.077);
   b('box','#947353',x,y+.33,z,.155,.094,.148);
   b('round','#584538',x,y,z,.105,.103,.114);
   if(!i||i===8){
    b('box','#474345',x,y,z,.24,.235,.238);
    b('box','#997456',x-.125,y,z,.025,.173,.18);
   }
   for(let k=0;k<(i===8?1:10);k++){
    const t=k/10,v=z+t*s.length/9;
    points.push(new T.Vector3(x,2.045+v*Math.tan(angle)-.36*t*(1-t),v));
   }
  }
  const curve=new T.CatmullRomCurve3(points);
  const conduit=new T.Mesh(new T.TubeGeometry(curve,160,.022,10,false),new T.MeshStandardMaterial({color:'#2b2523'}));
  conduit.name='Suspended mine cable';group.add(conduit);
 }
}

function adornEntrance(studio,group,s,b){
 const type=s.seat.setting.variant,ruin=type==='tomb',mine=type==='mine',cold=type==='ice';
 const rand=studio.seeded('mouth '+s.seat.id);
 const metal='#5b4939',gold='#b9904a',brick='#5b4541',red='#883e31';
 if(s.kind==='door'){
  for(const sign of [-1,1]){
   for(const y of [.23,1.37,2.45])b('round',metal,sign*1.109,y,3.57,.063,.18,.063);
   for(let i=-3;i<=3;i++)b('box',i%2?'#e4bd59':'#483824',sign*1.191,.181+i*.036,3.529,.134,.022,.028,0,.22);
  }
  b('box','#1e453c',0,3.113,3.28,.859,.279,.171);
  for(const t of [-1,1])b('box','#bff7c9',.181,3.119+.044*t,3.375,.15,.029,.027,0,t*-.648,true);
  b('box','#bff7c9',.071,3.119,3.375,.331,.024,.027,0,0,true);
  for(let k=-3;k<=3;k++)b('box',metal,k*.28,.028,3.335,.178,.013,.062);
  return;
 }
 const stone=new T.MeshStandardMaterial({color:cold?'#a4cada':ruin?'#a2937c':'#8a8071',roughness:.94});
 if(studio.GT.rock){stone.map=studio.GT.rock.map;stone.normalMap=studio.GT.rock.nor;}
 stone.userData.mineral=true;
 if(!ruin)arch(studio,group,0,s.z-s.seat.z-.052,stone.color);
 const variants=[0,1,2].map(j=>studio.nature.rock(j+7,4));
 const lumps=new Map(variants.map(g=>[g,[]])),m=new T.Object3D();
 for(let i=0;i<108;i++){
  const side=i%2?1:-1,edge=i<74,top=i>=74&&i<94;
  const x=edge?side*(1.99+rand()*1.86):top?(rand()-.5)*4.61:side*(1.1+rand()*.96);
  const z=edge?-.49+rand()*4.15:top?1.96+rand()*.83:3.82+.67*rand();
  const r=edge?.146+rand()**1.75*.97:top?.252+rand()*.47:.021+rand()*.142;
  const y=top?3.52+rand()*.34:edge?rand()*(.46+max(0,3.21-abs(x))):.025;
  m.position.set(x,y,z);m.rotation.set(rand(),rand()*PI,rand()*.46);
  m.scale.set(r,r*(.61+rand()*.53),r*(.76+rand()*.25));m.updateMatrix();
  lumps.get(variants[i%3]).push(m.matrix.clone());
  if(!cold&&edge&&r>.27)for(let n=0;n<3;n++){
   b('pod',n%2?'#657243':'#71794a',x+.134*n,y+r*.6,z,.79*r,.257*r,.73*r);
  }
 }
 for(const [geo,pieces] of lumps){
  const out=new T.InstancedMesh(geo,stone,pieces.length);
  pieces.forEach((t,i)=>out.setMatrixAt(i,t));out.castShadow=out.receiveShadow=true;group.add(out);
 }
 if(ruin){
  // A stepped lintel with a bronze key pattern, a central jade seal,
  // and two receding carved posts mark the processional stair.
  for(let j=0;j<4;j++)b('box',j%2?brick:metal,0,3.104+j*.128,3.058,3.98+j*.263,.14,.924+j*.096);
  b('box',red,0,2.924,3.399,3.551,.428,.211);
  for(let j=-6;j<=6;j++){
   const x=j*.255;
   for(let k=0;k<3;k++){
    b('box',gold,x-.082+k*.072,2.915,3.526,.027,.217-k*.052,.038);
    b('box',gold,x-.033+k*.049,2.822+k*.069,3.521,.129,.025,.033);
   }
  }
  b('box',gold,0,2.962,3.584,.398,.398,.088,0,PI/4);
  b('box','#3a7b67',0,2.962,3.639,.281,.281,.061,0,PI/4);
 }
 for(const side of [-1,1]){
  if(ruin||mine){
   b('box',ruin?red:'#69452d',side*1.352,1.406,3.353,.317,2.809,.334);
   for(const y of [.194,.374,2.298,2.528,2.707]){
    b('box',ruin?gold:metal,side*1.352,y,3.353,.41,.093,.391);
    b('pod',metal,side*1.352,y,3.571,.061,.061,.038);
   }
   if(mine){
    if(side===1)b('box','#68412b',0,2.768,3.302,3.54,.262,.412);
    b('box','#855835',side*1.041,2.484,3.375,.134,1.041,.193,0,side*.81);
   }
  }else{
   for(let k=0;k<16;k++){
    const x=side*(1.59+rand()*.65),z=3.13+rand()*.44;
    const h=.164+rand()*.671;
    b('quartz',cold?'#afd7ec':type==='crystal'?'#78aea9':'#847064',x,.31*h,z,h*.283,h,h*.298,rand(),side*rand()*.67);
   }
   for(let k=0;k<29;k++){
    const x=side*rand()*2.12,z=3.04+rand()*.22,h=.127+rand()**2*(abs(x)<1.08?.48:1.24);
    b('quartz',cold?'#94dcee':'#857564',x,3.376-h*.5,z,.114,h,.116,0,PI);
   }
  }
  for(const h of [1.261,1.377,1.651])b('box',metal,side*1.47,h,3.596,.256,.051,.247);
  b('round','#ffce73',side*1.47,1.513,3.617,.141,.301,.141,0,0,true);
 }
}

function stair(studio,s){
 const {seat,gate,length,high,low}=s;
 const group=new T.Group(),build=builder(group),b=build.piece;
 const tomb=seat.setting.variant==='tomb',mine=seat.setting.variant==='mine',ice=seat.setting.variant==='ice';
 const stone=tomb?'#69564a':ice?'#7497a8':'#584f48',wood=mine?'#7a5036':tomb?'#873d2a':stone;
 const light=ice?'#9cecff':'#ffb257',rand=studio.seeded(seat.id+' passage');
 group.position.set(seat.x,high,seat.z+gate);
 group.name='Descending passage';group.userData.walkVolumes=[];
 seat.room.add(group);
 // Keep the walking surface continuous half a riser below the nosing.
 if(!tomb){
  rockBore(studio,group,s,rand,ice,mine,b);
  arch(studio,group,low-high,length-.19,stone);
  arch(studio,group,0,-.16,stone);
 }
 const count=72,rise=(low-high)/count,run=length/count;
 for(let i=0;i<count;i++){
  const h=rise*i,z=run*(i+.5);
  b('box',i%2?stone:ice?'#83a8b6':'#71685d',0,h-rise*.36,z,2.51,rise*1.72,run+.004);
  b('box',tomb?'#bb995d':'#b1a595',0,h+rise*.49,z+.101,2.28,.013,.039);
  b('box',stone,0,h+2.94,z,2.83,.36,run+.01);
  if(!tomb&&i%2===0)for(const sign of [-1,1]){
   const c=ice?'#98eeff':mine?'#d6a966':'#8fb9c6';
   b('box',c,sign*.738,h+rise*.54,z+.083,.263,.016,.044,0,0,true);
  }
  if(tomb){
   for(const sign of [-1,1]){
    b('box','#b9985c',sign*.861,h+rise*.49,z,.044,.013,.218);
    b('box','#523f32',sign*.967,h+.128,z,.18,.309,.251);
    if(i%4===0){
     b('box','#b99e68',sign*.97,h+.328,z,.14,.16,.147);
     b('pod','#708575',sign*.97,h+.459,z,.155,.175,.155);
    }
   }
  }
  for(const side of [-1,1]){
   b('box',stone,side*1.31,h+1.32,z,.24,3.32,run+.023);
   if(i%4===0){
    for(let j=0;j<6;j++){
     const c=rand()<.45?stone:ice?'#92abc1':tomb?'#857460':'#6a6259';
     b('box',c,side*1.246,h+.49*j,z+.37,.215+.046*rand(),.478,.992);
    }
   }
   if(i%8===0){
    if(!mine&&!tomb){
     b('box','#4e4231',side*.91,h+1.39,z,.241,.082,.21);
     b('quartz',light,side*.88,h+1.573,z,.135,.292,.124,0,side*.21,true);
     continue;
    }
    // Keep the posts and lamps on the inside of the irregular bore.
    const post=mine?.891:1.09;
    b('box',wood,side*post,h+1.14,z,.189,2.98,.17);
    b('box','#433f35',side*(post-.1),h+1.79,z,.288,.14,.32);
    b('round',light,side*(post-.095),h+2,z,.134,.32,.134,0,0,true);
    b('box',wood,side*(post-.22),h+2.32,z,.61,.12,.18,0,-side*.67);
    if(tomb)for(let j=0;j<3;j++)b('box','#d1a959',side*1.09,h+.49+j*.57,z,.22,.064,.19);
   }
  }
  if((mine||tomb)&&i%8===0)b('box',wood,0,h+(mine?2.41:2.57),z,2.48,.182,.21);
 }
 for(const side of [-1,1]){
  b('box',stone,side*1.21,1.34,-1.19,.25,3.02,2.45);
  if(!tomb)b('box',stone,side*2.17,1.55,-1.28,1.81,3.22,.31);
 }
 b('box',stone,0,-.077,-1.21,2.46,.15,2.46);
 b('box',stone,0,2.77,-1.21,2.52,.18,2.46);
 build.finish();
 const lamp=new T.PointLight(light,tomb?5.7:11.4,7.1);
 group.add(lamp);
 return camera=>{
  const t=T.MathUtils.clamp((camera.position.z-s.center-gate)/length,0,1);
  lamp.position.set(.38,(low-high)*t+1.2,t*length-1.05);
  lamp.intensity=(tomb?5.7:mine?5.4:9.2)*T.MathUtils.smoothstep(camera.position.z-s.center,2.9,7);
 };
}

function panels(s){
 const leaves=[];
 for(const side of [-1,1]){
  const g=new T.Group(),m=builder(g),b=m.piece;
  b('box','#c2a14d',side*.555,1.34,0,1.11,2.68,.074);
  for(const y of [.58,1.734]){
   b('box','#957039',side*.555,y,.049,.91,y<1?.86:1.29,.021);
   b('box','#cdb062',side*.555,y,.067,.824,y<1?.78:1.21,.021);
  }
  b('box','#543a26',side*.143,1.07,.105,.105,.284,.045);
  b('round','#d4bb77',side*.245,1.08,.154,.064,.269,.064,0,PI/2);
  for(const z of [-1,1]){
   b('box','#524329',side*.555,1.814,z*.081,.401,.618,.054);
   b('box','#bcba99',side*.555,1.814,z*.114,.324,.526,.027);
   for(let i=-3;i<=3;i++)b('box','#968b6b',side*.555,1.812+i*.073,z*.131,.332,.016,.016);
   b('box','#9e8046',side*.565,.179,z*.079,1.01,.273,.029);
  }
  m.finish();g.userData.walkVolumes=[];leaves.push([g,side]);
 }
 return leaves;
}

// Project the view on the other side into the open frame. Only one nearby
// opening needs a second pass. Clip at the door so terrain, other rooms
// and the back of the door cannot appear in the view through it.
export function doorViews(studio,world,field,ticks){
 const {portals}=field.transport;
 if(!portals.length)return;
 const {renderer,camera,scene}=studio,margin=.001;
 const view=new T.PerspectiveCamera(),projection=new T.Matrix4();
 const target=new T.WebGLRenderTarget(512,384,{depthBuffer:true,type:T.HalfFloatType});
 const plane=new T.Plane(),clip=new T.Vector4(),corner=new T.Vector4();
 const size=new T.Vector2(),direction=new T.Vector3();
 (field.cleanup??=[]).push(()=>target.dispose());
 for(const s of portals){
  const {seat}=s;
  const dress=new T.Group(),kit=builder(dress);
  dress.position.set(s.x,s.low,seat.z);dress.userData.walkVolumes=[];
  adornEntrance(studio,dress,s,kit.piece);kit.finish();world.add(dress);
  // The eye can lie exactly in the doorway for a frame. Offset each
  // view a millimetre into its destination so it still has a projection.
  const width=s.kind==='door'?2.23:2.41;
  const face=new T.Mesh(new T.PlaneGeometry(width,2.68),new T.ShaderMaterial({
   uniforms:{preview:{value:null},lit:{value:0}},toneMapped:false,
   // With a tilted camera some corners lie behind the eye. Clamping
   // their depth before interpolation clips even the visible half of
   // the door against the far plane. Keep XY/W and restore depth per pixel.
   vertexShader:`varying vec4 here;void main(){
    here=projectionMatrix*modelViewMatrix*vec4(position,1.);
    gl_Position=vec4(here.xy,0.,here.w);}`,
   fragmentShader:`varying vec4 here;uniform sampler2D preview;uniform float lit;
    void main(){vec2 q=here.xy/here.w*.5+.5;
    gl_FragDepth=clamp(here.z/here.w*.5+.5,0.,1.);
    gl_FragColor=vec4(mix(vec3(.01,.009,.007),texture2D(preview,q).rgb,lit),1.);}`
  }));
  face.position.set(s.x,s.low+1.337,s.z-margin);face.name='Open threshold';face.userData.skipFinish=true;
  world.add(face);s.face=face;
  const inner=face.clone();inner.rotation.y=PI;
  inner.position.z=s.z+margin-seat.room.position.z;seat.room.add(inner);s.inner=inner;
  if(s.length){
   const lamp=stair(studio,s);
   ticks.push(()=>lamp(camera));
  }else{
   s.panels=panels(s);
   for(const [g] of s.panels)world.add(g);
   ticks.push(t=>{s.lamp.intensity=5.6+.43*Math.sin(5*t)-3.6*Math.pow(Math.max(0,Math.cos(t*3.8)),62);});
  }
 }
 // Touch each destination's buffers and light configuration in a small
 // offscreen pass during loading. A shader compile alone skips uploads.
 field.prepareDoors=()=>{
  const previous=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate;
  const shown=portals.map(s=>s.seat.room.visible),outside=world.visible;
  const {sun}=studio,light=sun?.position.clone(),focus=sun?.target.position.clone();
  const shadow=sun?.shadow.camera,original=shadow?.clone();
  target.setSize(16,16);
  try{
   // Include the depth variants used on the first step inside.
   renderer.shadowMap.autoUpdate=true;world.visible=false;
   if(shadow){
    Object.assign(shadow,{left:-18,right:18,top:18,bottom:-18,near:.4,far:100});
    shadow.updateProjectionMatrix();
   }
   for(const s of portals)s.seat.room.visible=false;
   view.fov=105;view.aspect=1.6;view.near=.04;view.far=180;view.updateProjectionMatrix();
   renderer.setRenderTarget(target);
   for(const s of portals){
    const room=s.seat.room;
    room.visible=true;
    if(sun){
     // Shadow culling uses the light's frustum, not the eye camera.
     // Aim at the tree in the destination, including offset chambers.
     sun.target.position.set(s.x,s.high+1.9,s.center);
     sun.position.copy(sun.target.position).add(new T.Vector3(14,36,19));
    }
    view.position.set(s.x,s.low+1.62,s.z-.08);
    view.lookAt(s.x,s.low+1.62-(s.length?.68:0),s.z-1);
    renderer.render(scene,view);
    room.visible=false;
   }
  }finally{
   renderer.setRenderTarget(previous);renderer.shadowMap.autoUpdate=auto;
   if(sun){sun.position.copy(light);sun.target.position.copy(focus);shadow.copy(original);}
   world.visible=outside;
   portals.forEach((s,i)=>{s.seat.room.visible=shown[i];});
  }
 };
 const point=new T.Vector4(),bounds=new T.Vector4(),windowRect=new T.Vector4();
 // Project the actual doorway, including the camera's vertical aim.
 // A portal behind the walker needs no second scene pass. Off-axis
 // openings need only the pixels that can be seen through the frame.
 function aperture(s,z){
  const w=s.kind==='door'?1.115:1.205;
  let left=1,bottom=1,right=-1,top=-1,front=0;
  for(const sign of [-1,1])for(const y of [0,2.68]){
   point.set(s.x+sign*w,s.low+y,z,1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
   if(point.w<=0)continue;
   front++;
   const x=point.x/point.w,v=point.y/point.w;
   left=min(left,x);right=max(right,x);bottom=min(bottom,v);top=max(top,v);
  }
  if(!front)return false;
  if(front<4)bounds.set(0,0,1,1);
  else{
   if(right<=left||top<=bottom)return false;
   bounds.set((left+1)/2,(bottom+1)/2,(right-left)/2,(top-bottom)/2);
  }
  return true;
 }
 field.preview=()=>{
  let selected=null,best=Infinity;
  const inside=field.below?.stop,sign=inside?1:-1;
  camera.getWorldDirection(direction);
  for(const s of portals){
   const dx=s.x-camera.position.x,dz=s.z-camera.position.z,d=hypot(dx,dz);
   s.face.material.uniforms.lit.value=0;
   s.face.material.uniforms.preview.value=null;
   if(s.panels){
    const open=field.walking?1-T.MathUtils.smoothstep(d,1.89,4.38):0;
    for(const [g,side] of s.panels){
     const a=side*open*1.53;
     g.rotation.y=a;
     g.position.set(s.x+side*1.11*(1-Math.cos(a)),s.low,s.z+.056+side*1.11*Math.sin(a));
     // Door panels move after the shared frame transform pass.
     g.updateMatrixWorld();
    }
    if(!open&&!inside)continue;
   }
   if(inside&&s!==inside||!inside&&dz>.075)continue;
   if(d>1.61&&dx*direction.x+dz*direction.z<-.15*d)continue;
   if(d<best&&d<(inside?36:field.walking?15:11)&&aperture(s,s.z+sign*margin)){selected=s;best=d;windowRect.copy(bounds);}
  }
  if(!selected)return;
  const s=selected,room=s.seat.room;
  const previous=renderer.getRenderTarget(),update=renderer.shadowMap.autoUpdate;
  renderer.getDrawingBufferSize(size);
  const scale=min(1,960/max(size.x,size.y));
  target.setSize(max(1,Math.round(size.x*scale)),max(1,Math.round(size.y*scale)));
  const x=max(0,Math.floor(windowRect.x*target.width)-2),y=max(0,Math.floor(windowRect.y*target.height)-2);
  target.scissor.set(x,y,min(target.width-x,Math.ceil(windowRect.z*target.width)+5),
   min(target.height-y,Math.ceil(windowRect.w*target.height)+5));
  target.scissorTest=true;
  view.copy(camera,false);view.updateMatrixWorld();
  // Replace the near plane with the threshold in eye space.
  plane.normal.set(0,0,sign);plane.constant=-sign*s.z-margin;
  plane.applyMatrix4(view.matrixWorldInverse);
  clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
  projection.copy(view.projectionMatrix);
  corner.set(Math.sign(clip.x)||1,Math.sign(clip.y)||1,1,1).applyMatrix4(view.projectionMatrixInverse);
  if(clip.dot(corner)<.001)return;
  clip.multiplyScalar(2/clip.dot(corner));
  const e=projection.elements;
  e[2]=clip.x-e[3];e[6]=clip.y-e[7];e[10]=clip.z-e[11];e[14]=clip.w-e[15];
  view.projectionMatrix.copy(projection);view.projectionMatrixInverse.copy(projection).invert();
  try{
   renderer.shadowMap.autoUpdate=false;
   s.face.visible=s.inner.visible=false;
   world.visible=!!inside;room.visible=!inside;
   renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,view);
  }finally{
   renderer.setRenderTarget(previous);renderer.shadowMap.autoUpdate=update;
   s.face.visible=s.inner.visible=true;
   room.visible=!!inside;world.visible=!inside;
  }
  const uniforms=s.face.material.uniforms;
  uniforms.preview.value=target.texture;
  uniforms.lit.value=inside?1:1-T.MathUtils.smoothstep(best,6,field.walking?15:11);
 };
}
