/* The set: the things a story names, built in 3D and stood around the tree (scene.set, chosen by the story's reader from TreeModel.PARTS).
   Every part is real geometry in the same world as the tree: the same sun lights it, it casts and takes the same shadows, the same haze and the same
   painting hand fall on it. Units are the stage's: 1 is about a metre beside the tree. A part is built facing +z with its feet on y = 0. */
import * as THREE from 'three';
import {createArchitecture} from './architecture.js?v=102';

const TONES={wood:'#8a6a48',white:'#e8e2d4',red:'#a5382c',blue:'#3f6c92',green:'#4f7b5c',yellow:'#d0a640',grey:'#8c8e8b',black:'#2e2d2c'};
// Where a part may stand, seen from the front of the stage: x to the right, z toward the viewer.
const SPOTS={left:[-5.2,.6],right:[5.2,.6],back:[0,-6.6],'back-left':[-4.9,-4.6],'back-right':[4.9,-4.6],'front-left':[-4.4,3.5],'front-right':[5.1,2.6],far:[-2,-27],'far-left':[-15,-22],'far-right':[11,-24]};
const NEAR={far:'back','far-left':'back-left','far-right':'back-right'},FAR={left:'far-left','back-left':'far-left','front-left':'far-left',right:'far-right','back-right':'far-right','front-right':'far-right',back:'far'};

export function makeSet({hazed,glowTex,seeded}){
 const root=new THREE.Group(),mats=new Map(),architecture=createArchitecture({hazed,seeded}),managed=new WeakMap();let lit=[],anim=[],slots=[],omitted=[],lamps=0,key='';
 const mat=(color,rough=.85,extra)=>{const k=color+rough+(extra?JSON.stringify(Object.fromEntries(Object.entries(extra).map(([k,v])=>[k,v?.isTexture?v.uuid:v]))):'');if(!mats.has(k))mats.set(k,hazed(new THREE.MeshStandardMaterial({color,roughness:rough,...extra})));return mats.get(k);};
 const G=()=>new THREE.Group(),sh=m=>{m.castShadow=m.receiveShadow=true;return m;},add=(g,m,x=0,y=0,z=0)=>{m.position.set(x,y,z);g.add(m);return m;};
 // Keep measured bounds while rounding the edges that catch the light.
 // Face interiors use a single quad. Only the bevels need subdivision.
 function easedBox(w,h,d){
  const half=[w/2,h/2,d/2],radius=Math.min(.035,.29*Math.min(...half));
  const geo=new THREE.BoxGeometry(w,h,d,3,3,3);
  const {position:p,normal:n,uv}=geo.attributes,delta=new THREE.Vector3();
  for(let i=0;i<p.count;i++){
   const s=[p.getX(i),p.getY(i),p.getZ(i)],face=[n.getX(i),n.getY(i),n.getZ(i)];
   const inner=half.map((a,k)=>Math.sign(s[k])*(a-radius));
   delta.set(...s.map((v,k)=>Math.abs(v)>half[k]*.8?Math.sign(v):0)).normalize();
   n.setXYZ(i,delta.x,delta.y,delta.z);
   delta.multiplyScalar(radius);
   p.setXYZ(i,inner[0]+delta.x,inner[1]+delta.y,inner[2]+delta.z);
   // Preserve the grain scale over the large central face.
   const u=face[0]?2:0,v=face[1]?2:1;
   const coord=(x,k)=>x<.01?0:x>.99?1:x<.5?radius/(half[k]*2):1-radius/(half[k]*2);
   uv.setXY(i,coord(uv.getX(i),u),coord(uv.getY(i),v));
  }
  return geo;
 }
 const box=(g,w,h,d,m,x=0,y=0,z=0)=>add(g,sh(new THREE.Mesh(easedBox(w,h,d),m)),x,y,z);
 const cyl=(g,r1,r2,h,m,x=0,y=0,z=0,seg=18)=>add(g,sh(new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,Math.max(seg,r1+r2>.19?32:12)),m)),x,y,z);
 const ball=(g,r,m,x=0,y=0,z=0)=>add(g,sh(new THREE.Mesh(new THREE.SphereGeometry(r,20,14),m)),x,y,z);
 const lathe=(g,pts,m,x=0,y=0,z=0,seg=28)=>add(g,sh(new THREE.Mesh(new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(...p)),seg),m)),x,y,z);
 const up=new THREE.Vector3(0,1,0),va=new THREE.Vector3(),vb=new THREE.Vector3();
 // A round bar from one point to another.
 const rod=(g,a,b,r,m)=>{va.set(...a);vb.set(...b);const d=vb.clone().sub(va),bar=sh(new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),r>.043?20:12),m));bar.position.copy(va).addScaledVector(d,.5);bar.quaternion.setFromUnitVectors(up,d.normalize());g.add(bar);return bar;};
 const canvas=(w,h,draw,srgb=true)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;};
 // Warm fixtures light their surroundings at dusk. The beam pass uses
 // the same light transforms and intensities as the surface shader.
 const glowing=(color,glow='#ffbf73',base=.08,full=1.7)=>{const m=hazed(new THREE.MeshStandardMaterial({color,roughness:.5,emissive:glow,emissiveIntensity:base}));lit.push(k=>{m.emissiveIntensity=base+full*k;});return m;};
 const lamp=(g,color,x,y,z,power=12,angle=0,range=8,base=0)=>{
  if(lamps>=8)return;lamps++;
  const l=angle?new THREE.SpotLight(color,0,range,angle,.64,2):new THREE.PointLight(color,0,range,2);
  add(g,l,x,y,z);if(angle)add(g,l.target,x,y-2,z);
  lit.push(k=>{l.intensity=base+power*k;l.visible=l.intensity>.001;});
  return l;
 };
 // A stack of irregular strata gives foundations and cairns a solid
 // footprint, chipped rims and grain, without a spherical silhouette.
 function ledge(g,rng,x,z,y,w,d,h,color){
  const geo=new THREE.CylinderGeometry(.78,1,1,32,8),p=geo.attributes.position;
  const a=rng()*6.28,b=rng()*6.28;
  for(let i=0;i<p.count;i++){
   const u=p.getX(i),v=p.getZ(i),t=p.getY(i),k=Math.atan2(v,u),r=Math.hypot(u,v);
   const cut=1+.108*Math.sin(3*k+a)+.078*Math.cos(5*k+b)+.043*Math.sin(9*k+3*t)+.022*Math.cos(17*k+t*7)-.23*Math.pow(Math.abs(t)*2,6);
   const dx=u*cut,dz=v*cut;
   p.setXYZ(i,w*(dx+.08*t),h*(.5+t+.075*r*Math.sin(4*k+b+3*t)+.06*dx),d*dz);
  }
  geo.computeVertexNormals();geo.userData.walkRock=true;
  const m=mat(color,.98);m.userData.mineral=true;
  const rock=add(g,sh(new THREE.Mesh(geo,m)),x,y,z);rock.rotation.y=a;
  return rock;
 }
 const steam=(g,x,y,z,n=3)=>{for(let i=0;i<n;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:'#ffffff',transparent:true,opacity:0,depthWrite:false,fog:false}));add(g,s,x,y,z);anim.push(t=>{const u=(t*.22+i/n)%1;s.position.set(x+Math.sin(t*.9+i*2.1)*.05*u,y+u*.75,z);s.scale.setScalar(.16+u*.5);s.material.opacity=.3*Math.sin(u*Math.PI);});}};
 const tone=(t,fallback)=>TONES[t]||TONES[fallback]||fallback;
 const dark=c=>'#'+new THREE.Color(c).multiplyScalar(.62).getHexString(),pale=c=>'#'+new THREE.Color(c).lerp(new THREE.Color('#ffffff'),.45).getHexString();
 const steel=()=>mat('#6f7478',.4,{metalness:.7}),iron=()=>mat('#33363a',.6,{metalness:.4}),stone=()=>mat('#aaa79c',.95),brass=()=>mat('#b8923f',.4,{metalness:.5});
 const legs=(g,w,d,h,r,m)=>{for(const sx of [-1,1])for(const sz of [-1,1])box(g,r,h,r,m,sx*(w/2-r),h/2,sz*(d/2-r));};
 const tex={
  planks:()=>tex._p||(tex._p=(()=>{const t=canvas(256,256,(x,w,h)=>{for(let i=0;i<8;i++){const v=150+Math.round(Math.sin(i*5.3)*14);x.fillStyle=`rgb(${v+18},${v-18},${v-60})`;x.fillRect(0,i*32,w,32);x.fillStyle='rgba(40,25,10,.5)';x.fillRect(0,i*32,w,2);x.fillRect((i*83)%w,i*32,2,32);}});t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;})()),
  tiles:()=>tex._t||(tex._t=(()=>{const t=canvas(128,128,(x)=>{x.fillStyle='#e6e0d0';x.fillRect(0,0,128,128);x.fillStyle='#b9c2bd';x.fillRect(0,0,64,64);x.fillRect(64,64,64,64);x.strokeStyle='rgba(60,60,55,.45)';x.lineWidth=2;x.strokeRect(0,0,64,64);x.strokeRect(64,64,64,64);x.strokeRect(0,64,64,64);x.strokeRect(64,0,64,64);});t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;})()),
  face:soft=>canvas(256,256,(x)=>{x.fillStyle='#b8923f';x.beginPath();x.arc(128,128,127,0,7);x.fill();x.fillStyle='#f1e9d2';x.beginPath();x.arc(128,128,112,0,7);x.fill();x.fillStyle='#2b2620';for(let i=0;i<12;i++){const a=i*Math.PI/6;x.save();x.translate(128+Math.sin(a)*92,128-Math.cos(a)*92);x.rotate(a);x.fillRect(-4,-12,8,i%3?14:24);x.restore();}
   x.lineCap='round';x.strokeStyle='#2b2620';x.lineWidth=9;x.beginPath();x.moveTo(128,128);x.lineTo(128+(soft?46:38),128-(soft?40:44));x.stroke();x.lineWidth=6;x.beginPath();x.moveTo(128,128);x.lineTo(128-58,128-52);x.stroke();x.beginPath();x.arc(128,128,8,0,7);x.fill();}),
  keys:()=>canvas(512,32,(x)=>{x.fillStyle='#f4f1e8';x.fillRect(0,0,512,32);x.fillStyle='#222';for(let i=0;i<36;i++){x.fillRect(i*14.2,0,1.2,32);if(![2,6].includes(i%7))x.fillRect(i*14.2+9.5,0,8,20);}}),
  chalk:()=>canvas(256,160,(x)=>{x.fillStyle='#2f4a3c';x.fillRect(0,0,256,160);x.strokeStyle='rgba(240,240,230,.75)';x.lineWidth=2.5;x.lineCap='round';for(let j=0;j<4;j++){x.beginPath();for(let i=0;i<9;i++){const px=24+i*24+Math.sin(i*7+j)*5,py=34+j*30+Math.sin(i*2.3+j*4)*7;i?x.lineTo(px,py):x.moveTo(px,py);}x.stroke();}})};
 // A pane of glass in a frame that is lit from inside at dusk.
 const pane=(g,w,h,x,y,z,frame,bars=2)=>{const glass=glowing('#9fb4bd','#ffc477',.05,1.9);add(g,new THREE.Mesh(new THREE.BoxGeometry(w,h,.03),glass),x,y,z);for(const s of [-1,1]){box(g,.07,h+.07,.09,frame,x+s*w/2,y,z);box(g,w+.07,.07,.09,frame,x,y+s*h/2,z);}for(let i=1;i<bars;i++){box(g,.04,h,.06,frame,x-w/2+i*w/bars,y,z);}box(g,w,.04,.06,frame,x,y,z);};
 const books=(g,x,y,z,n,rnd,w=.24)=>{const cols=['#8c3b2f','#355c7d','#c9a24a','#4f7b5c','#6c5b7b','#d8cfb8'];let h=y;for(let i=0;i<n;i++){const t=.035+rnd()*.03,b=box(g,w*(.8+rnd()*.3),t,.17,mat(cols[Math.floor(rnd()*cols.length)],.8),x,h+t/2,z);b.rotation.y=(rnd()-.5)*.5;h+=t;}return h;};
 const dish=(g,x,y,z,r,m)=>lathe(g,[[0,0],[r*.5,0],[r,.035],[r*.96,.045],[r*.45,.015],[0,.015]],m,x,y,z,20);
 const bowl=(g,x,y,z,r,m)=>lathe(g,[[0,0],[r*.45,0],[r*.9,r*.55],[r,r*.8],[r*.93,r*.8],[r*.4,.03],[0,.03]],m,x,y,z,20);
 const table=(g,w,d,h,m)=>{box(g,w,.05,d,m,0,h-.025,0);box(g,w-.12,.08,d-.12,m,0,h-.09,0);legs(g,w-.08,d-.08,h-.05,.07,m);};

 // ---- The parts. Each returns {g, w, d} and says how it stands: back (against the back of its group), indoor (gets a floor), far, water. ----
 const P={
  wall(t){const g=G(),m=mat(tone(t,'white'),.95);box(g,3.2,2.6,.16,m,0,1.3,0);box(g,3.24,.14,.2,mat(dark(tone(t,'white')),.8),0,.07,0);return{g,w:3.2,d:.2,back:1,indoor:1};},
  doorway(t){const g=G(),f=mat('#ddd6c4',.8),m=mat(tone(t,'wood'),.6);for(const s of [-1,1])box(g,.12,2.25,.16,f,s*.56,1.125,0);box(g,1.24,.12,.16,f,0,2.25,0);box(g,1.12,.05,.3,stone(),0,.025,0);
   const leaf=G();box(leaf,1,2.12,.06,m,.5,1.06,0);for(const y of [.55,1.5])box(leaf,.72,.62,.02,mat(dark(tone(t,'wood')),.6),.5,y,.035);ball(leaf,.04,brass(),.9,1.05,.07);leaf.rotation.y=1.2;add(g,leaf,-.5,.05,0);
   add(g,new THREE.Mesh(new THREE.PlaneGeometry(1,2.12),glowing('#57432c','#ffd08a',.55,1.4)),0,1.11,-.06);lamp(g,'#ffc27a',0,1.3,.45,5,0,5,.6);return{g,w:1.5,d:1,back:1};},
  window(t){const g=G(),m=mat(tone(t,'white'),.95),f=mat('#f1ece0',.7);box(g,2,.95,.16,m,0,.475,0);box(g,2,.5,.16,m,0,2.35,0);for(const s of [-1,1])box(g,.45,1.15,.16,m,s*.775,1.525,0);pane(g,1.1,1.15,0,1.525,0,f);box(g,1.3,.05,.28,f,0,.96,.06);
   for(const s of [-1,1]){const c=box(g,.3,1.25,.03,mat(tone(t==='white'?'red':t,'yellow'),.95),s*.5,1.55,.1);c.scale.x=.8;}lamp(g,'#ffc27a',0,1.5,.48,4,0,5);return{g,w:2,d:.3,back:1,indoor:1};},
  table(t){const g=G();table(g,1.4,.8,.76,mat(tone(t,'wood'),.7));return{g,w:1.4,d:.8,indoor:1};},
  meal(t){const g=G(),m=mat(tone(t,'wood'),.7),china=mat('#f2efe6',.3),rnd=seeded('meal'+t);table(g,1.5,.9,.76,m);const pot=lathe(g,[[0,0],[.17,0],[.19,.03],[.19,.16],[.2,.17],[0,.17]],mat('#c9b79a',.7),0,.76,0);pot.scale.setScalar(1.1);steam(g,0,.98,0);
   for(let i=0;i<4;i++){const a=i*1.571+.4,x=Math.cos(a)*.52,z=Math.sin(a)*.28;i%2?bowl(g,x,.76,z,.085,china):dish(g,x,.76,z,.13,china);if(!(i%2))for(let k=0;k<5;k++)ball(g,.028,mat('#efe3c4',.8),x+(rnd()-.5)*.14,.8,z+(rnd()-.5)*.14).scale.y=.7;}
   for(const s of [-1,1]){const st=G();box(st,.34,.04,.34,m,0,.45,0);legs(st,.3,.3,.43,.04,m);add(g,st,s*.55,0,.75);}return{g,w:1.6,d:1.8,indoor:1,kitchen:1};},
  chair(t){
   const g=G(),m=mat(tone(t,'wood'),.7),pins=brass();
   for(let i=0;i<5;i++)box(g,.44,.034,.082,m,0,.456,.088*(i-2));
   for(const s of [-1,1]){
    for(const a of [-1,1])rod(g,[s*.194,.016,a*.19],[s*.171,.44,a*.17],.021,m);
    rod(g,[s*.17,.4,-.17],[s*.193,.94,-.227],.021,m);
    box(g,.034,.048,.382,m,s*.172,.415,0);rod(g,[s*.184,.19,-.18],[s*.184,.19,.18],.013,m);
    box(g,.38,.048,.029,m,0,.415,.175*s);
    ball(g,.011,pins,.182*s,.879,-.194);
   }
   for(const y of [.68,.879])box(g,.421,y>.8?.136:.069,.035,m,0,y,-.167-(y-.4)*.096).rotation.x=-.096;
   return {g,w:.5,d:.5,indoor:1};
  },
  stool(t){const g=G(),m=mat(tone(t,'wood'),.7);cyl(g,.17,.17,.04,m,0,.44,0);for(let i=0;i<3;i++)rod(g,[Math.cos(i*2.094)*.1,.43,Math.sin(i*2.094)*.1],[Math.cos(i*2.094)*.17,0,Math.sin(i*2.094)*.17],.018,m);return{g,w:.4,d:.4,indoor:1};},
  stove(t){const g=G(),m=mat(tone(t,'white'),.45),k=iron();box(g,.76,.88,.64,m,0,.44,0);box(g,.78,.03,.66,k,0,.895,0);box(g,.76,.5,.04,m,0,1.16,-.3);box(g,.6,.42,.02,mat('#1f2224',.3),0,.42,.325);rod(g,[-.26,.72,.35],[.26,.72,.35],.012,steel());
   for(const [x,z] of [[-.19,.14],[.19,.14],[-.19,-.14],[.19,-.14]])cyl(g,.1,.1,.02,k,x,.915,z);lamp(g,'#75a7eb',-.19,1.02,.14,.32,0,1.6,.09);const blue=glowing('#3b5fa8','#5f8fff',.5,1.2);cyl(g,.085,.085,.012,blue,-.19,.93,.14);
   lathe(g,[[0,0],[.15,0],[.16,.02],[.16,.2],[.17,.21],[0,.21]],mat('#8d9499',.35,{metalness:.6}),-.19,.94,.14);rod(g,[-.4,1.1,.14],[-.35,1.1,.14],.012,k);steam(g,-.19,1.18,.14);
   lathe(g,[[0,0],[.1,0],[.12,.05],[.1,.14],[.03,.17],[0,.17]],mat('#3c5a66',.4),.19,.925,-.14);return{g,w:.8,d:.7,back:1,indoor:1,kitchen:1};},
  counter(t){const g=G(),m=mat(tone(t,'white'),.6),top=mat('#cfc8b8',.4),w=2.2;box(g,w,2.3,.08,mat(pale(tone(t,'white')),.95),0,1.15,-.3);box(g,w,.86,.58,m,0,.43,0);box(g,w+.04,.04,.62,top,0,.88,0);box(g,w,.6,.32,m,0,1.9,-.12);
   for(let i=0;i<4;i++){const x=-w/2+w/8+i*w/4;box(g,w/4-.05,.7,.015,mat(dark(tone(t,'white')),.6),x,.45,.295).material;ball(g,.022,steel(),x+.18,.68,.31);box(g,w/4-.05,.52,.015,mat(dark(tone(t,'white')),.6),x,1.9,.045);}
   box(g,.5,.02,.36,steel(),.55,.905,0);rod(g,[.55,.9,-.2],[.55,1.14,-.2],.014,steel());rod(g,[.55,1.14,-.2],[.55,1.12,-.05],.014,steel());
   const rnd=seeded('counter');for(let i=0;i<3;i++)lathe(g,[[0,0],[.05,0],[.06,.1],[.04,.15],[.045,.17],[0,.17]],mat(['#b5533c','#d8cfb8','#6b8f71'][i],.5),-.85+i*.18,.9,-.12+rnd()*.06);bowl(g,-.2,.9,.05,.12,mat('#f2efe6',.3));return{g,w:2.2,d:.7,back:1,indoor:1,kitchen:1};},
  shelf(t){const g=G(),m=mat(tone(t,'wood'),.7),rnd=seeded('shelf');for(const s of [-1,1])box(g,.04,1.9,.3,m,s*.5,.95,0);box(g,1,1.9,.02,m,0,.95,-.14);for(let i=0;i<5;i++){const y=.04+i*.46;box(g,1,.04,.3,m,0,y,0);if(i<4){let x=-.44;while(x<.4){const bw=.035+rnd()*.035,bh=.26+rnd()*.12;if(rnd()<.85)box(g,bw,bh,.2,mat(['#8c3b2f','#355c7d','#c9a24a','#4f7b5c','#6c5b7b','#d8cfb8','#3a3a3a'][Math.floor(rnd()*7)],.8),x+bw/2,y+.02+bh/2,0);x+=bw+.006;}}}return{g,w:1.1,d:.35,back:1,indoor:1};},
  bed(t){const g=G(),m=mat('#7a5c40',.7);box(g,1.05,.26,2.05,m,0,.25,0);box(g,1.1,.95,.07,m,0,.5,-1.02);box(g,1.1,.5,.06,m,0,.27,1.02);box(g,.98,.16,1.96,mat('#eee9dc',.95),0,.46,0);box(g,1.02,.07,1.3,mat(tone(t,'blue'),.95),0,.56,.32);const p=box(g,.62,.12,.36,mat('#f6f3ea',.95),0,.6,-.72);p.rotation.x=-.12;return{g,w:1.2,d:2.1,indoor:1};},
  desk(t){const g=G(),m=mat(tone(t,'wood'),.65),rnd=seeded('desk');box(g,1.3,.04,.65,m,0,.75,0);box(g,.4,.7,.6,m,.43,.36,0);for(const s of [-1,1])box(g,.05,.73,.05,m,-.6,.365,s*.28);for(let i=0;i<3;i++)ball(g,.02,brass(),.43,.16+i*.22,.31);
   books(g,-.3,.77,-.12,4,rnd);const paper=box(g,.22,.004,.3,mat('#f4f0e2',.9),.05,.774,.08);paper.rotation.y=.2;cyl(g,.07,.09,.02,iron(),.42,.78,-.18);rod(g,[.42,.78,-.18],[.42,1.12,-.18],.012,iron());const shade=lathe(g,[[.06,0],[.15,-.13]],glowing('#d8c79a','#ffcf8a',.15,2),.42,1.2,-.18);shade.material.side=THREE.DoubleSide;lamp(g,'#ffcf8a',.42,1.065,-.155,1.35,.92,3,.16);return{g,w:1.4,d:.7,indoor:1};},
  lamp(t){const g=G(),k=brass();cyl(g,.16,.18,.03,k,0,.015,0);rod(g,[0,0,0],[0,1.5,0],.016,k);const s=lathe(g,[[.12,.3],[.24,0]],glowing(pale(tone(t,'yellow')),'#ffcf8a',.25,2.2),0,1.42,0);s.material.side=THREE.DoubleSide;lamp(g,'#ffc27a',0,1.4,0,5,1.24,5,.24);return{g,w:.5,d:.5,indoor:1};},
  clock(t){const g=G(),m=mat(tone(t,'wood'),.55);box(g,.5,.3,.3,m,0,.15,0);box(g,.4,1.15,.26,m,0,.875,0);box(g,.54,.56,.32,m,0,1.73,0);box(g,.6,.06,.36,m,0,2.04,0);add(g,new THREE.Mesh(new THREE.CircleGeometry(.2,32),mat('#ffffff',.6,{map:tex.face(false)})),0,1.74,.165);
   add(g,new THREE.Mesh(new THREE.PlaneGeometry(.24,.9),mat('#1d1a17',.3)),0,.9,.135);const pend=G();rod(pend,[0,0,0],[0,-.62,0],.008,brass());cyl(pend,.07,.07,.015,brass(),0,-.65,0).rotation.x=Math.PI/2;add(g,pend,0,1.36,.15);anim.push(tm=>{pend.rotation.z=Math.sin(tm*3.1)*.16;});return{g,w:.6,d:.4,back:1,indoor:1};},
  // A clock gone soft, draped over the edge of a block as in a dream.
  softclock(t){const g=G(),m=mat('#ffffff',.5,{map:tex.face(true),side:THREE.DoubleSide});box(g,.9,.8,.6,mat(tone(t,'wood'),.8),0,.4,0);
   const soft=(r,edge,drop)=>{const geo=new THREE.RingGeometry(.001,r,56,14).rotateX(-Math.PI/2),p=geo.attributes.position,R=.06;for(let i=0;i<p.count;i++){let x=p.getX(i),z=p.getZ(i),y=0;const s=x-edge;if(s>0){const a=Math.min(s/R,Math.PI/2);x=edge+R*Math.sin(a);y=-R*(1-Math.cos(a));if(s>R*Math.PI/2){const f=s-R*Math.PI/2;y-=f*drop;x+=Math.sin(f*7)*.02;z*=1-.35*Math.min(1,f/.3);y-=.06*Math.cos(z*9)*Math.min(1,f/.2);}}else y=.012*Math.sin(x*9)*Math.cos(z*7);p.setXYZ(i,x,y,z);}geo.computeVertexNormals();return sh(new THREE.Mesh(geo,m));};
   add(g,soft(.4,.2,1.5),.25,.812,.02);const b=soft(.3,.5,1);b.rotation.set(0,2.4,0);b.scale.set(1,1,1.25);add(g,b,-.75,.02,.5);return{g,w:1.7,d:1.2};},
  piano(t){const g=G(),m=mat(tone(t,'black'),.25);box(g,1.5,1.2,.36,m,0,.6,-.14);box(g,1.5,.1,.62,m,0,.68,.02);box(g,1.52,.04,.42,m,0,1.22,-.14);for(const s of [-1,1])box(g,.07,.64,.07,m,s*.7,.32,.27);add(g,new THREE.Mesh(new THREE.PlaneGeometry(1.36,.15),mat('#ffffff',.4,{map:tex.keys()})),0,.735,.2).rotation.x=-Math.PI/2;
   box(g,.5,.3,.02,mat('#f4f0e2',.9),0,1.0,.05).rotation.x=-.2;const st=G();box(st,.5,.06,.32,mat('#3a2a22',.7),0,.48,0);legs(st,.46,.28,.46,.04,m);add(g,st,0,0,.8);return{g,w:1.6,d:1.4,back:1,indoor:1};},
  books(t){const g=G(),rnd=seeded('books');books(g,0,0,0,7,rnd,.3);books(g,.36,0,.1,4,rnd,.28);const open=box(g,.4,.02,.28,mat('#f4f0e2',.9),-.3,.01,.34);open.rotation.y=.4;return{g,w:1,d:.8,indoor:1};},
  suitcase(t){const g=G(),m=mat(tone(t,'wood'),.7),k=mat('#3a2a22',.7);box(g,.7,.46,.22,m,0,.23,0);for(const s of [-1,1])box(g,.05,.47,.23,k,s*.2,.23,0);rod(g,[-.1,.46,0],[-.1,.52,0],.012,k);rod(g,[.1,.46,0],[.1,.52,0],.012,k);rod(g,[-.1,.52,0],[.1,.52,0],.012,k);
   const b=box(g,.46,.2,.34,mat(dark(tone(t,'wood')),.7),.5,.1,.26);b.rotation.y=.5;return{g,w:1.1,d:.6};},
  stairs(t){const g=G(),m=mat(tone(t,'white'),.9);for(let i=0;i<7;i++)box(g,1.2,.2*(i+1),.28,m,0,.1*(i+1),-i*.28+.84);for(const s of [-1,1]){rod(g,[s*.56,.2,.84],[s*.56,1,.84],.02,iron());rod(g,[s*.56,1.4,-.84],[s*.56,2.2,-.84],.02,iron());rod(g,[s*.56,1,.84],[s*.56,2.2,-.84],.02,iron());}return{g,w:1.3,d:2,back:1};},
  streetlamp(t){
   const g=G(),k=mat(tone(t,'black'),.45,{metalness:.49});
   lathe(g,[[.19,0],[.19,.08],[.15,.105],[.124,.2],[.105,.5],[.11,.54],[.064,.57],[.041,3.24],[.067,3.26],[.066,3.34],[0,3.34]],k);
   for(const y of [.13,.55,2.88,3.28])cyl(g,y<1?.139:.074,y<1?.14:.077,.042,brass(),0,y,0);
   const arc=new THREE.CatmullRomCurve3([[0,3.22,0],[.18,3.49,0],[.51,3.51,0],[.67,3.34,0]].map(p=>new THREE.Vector3(...p)));
   add(g,sh(new THREE.Mesh(new THREE.TubeGeometry(arc,24,.035,12,false),k)));
   rod(g,[0,2.88,0],[.32,3.51,0],.018,k);
   lathe(g,[[0,.13],[.064,.13],[.141,.068],[.237,.036],[.24,0],[0,0]],k,.67,3.24,0);
   cyl(g,.166,.125,.255,glowing('#f4deb1','#ffd18e',.08,1.63),.67,3.096,0,24);
   for(let i=0;i<6;i++){
    const u=Math.sin(i*Math.PI/3),v=Math.cos(i*Math.PI/3);
    rod(g,[.67+u*.129,2.96,v*.129],[.67+u*.17,3.24,v*.17],.011,k);
   }
   cyl(g,.157,.067,.073,k,.67,2.938,0);
   lamp(g,'#ffcb87',.67,2.88,0,31,1.12,10);return {g,w:1.1,d:.54};
  },
  bench(t){
   const g=G(),m=mat(tone(t,'wood'),.7),k=iron(),pins=steel();
   for(let i=0;i<4;i++)box(g,1.5,.036,.092,m,0,.45,-.15+i*.1);
   for(let i=0;i<3;i++){
    const y=.62+i*.12,z=-.22-i*.025;
    box(g,1.5,.096,.032,m,0,y,z).rotation.x=-.2;
    for(const s of [-1,1])ball(g,.012,pins,s*.65,y,z+.014);
   }
   for(const s of [-1,1]){
    const x=s*.65;
    rod(g,[x,.022,.167],[x,.424,.112],.029,k);
    rod(g,[x,.022,-.16],[x,.915,-.313],.027,k);
    for(const z of [-.16,.167])box(g,.102,.024,.116,k,x,.012,z);
    box(g,.057,.047,.471,k,x,.412,-.031);
    rod(g,[x,.34,.113],[x,.21,-.195],.018,k);
    for(const z of [-.15,.15])cyl(g,.011,.011,.004,pins,x,.469,z);
   }
   rod(g,[-.65,.21,-.195],[.65,.21,-.195],.021,k);
   return {g,w:1.6,d:.55};
  },
  fence(t,ctx){
   if(ctx?.industrial){
    const group=G(),frame=mat('#686e69',.56,{metalness:.51}),wire=mat('#62685f',.54);
    for(const x of [-1.84,0,1.84]){
     cyl(group,.047,.064,1.92,frame,x,.96,0);
     cyl(group,.11,.135,.2,stone(),x,.1,0);
     ball(group,.058,frame,x,1.92,0);rod(group,[x,1.89,0],[x,2.17,-.21],.023,frame);
    }
    for(const [y,z] of [[.14,0],[1.8,0],[2.05,-.12],[2.17,-.21]])rod(group,[-1.84,y,z],[1.84,y,z],y<2?.032:.01,frame);
    // Clip both diagonal families to the rectangular gate span.
    const bars=[];
    for(const sign of [-1,1])for(let j=-3.4;j<1.84;j+=.205){
     const x=Math.max(-1.84,j),end=Math.min(1.84,j+1.66);
     if(end-x>.026)bars.push([sign*x,.14+x-j,0,sign*end,.14+end-j,0]);
    }
    const grid=sh(new THREE.InstancedMesh(new THREE.CylinderGeometry(.008,.008,1,6),wire,bars.length)),tmp=new THREE.Object3D();
    bars.forEach(([a,b,c,d,e,f],i)=>{
     const dir=new THREE.Vector3(d-a,e-b,f-c);
     tmp.position.set((a+d)/2,(b+e)/2,0);tmp.scale.y=dir.length();tmp.quaternion.setFromUnitVectors(up,dir.normalize());
     tmp.updateMatrix();grid.setMatrixAt(i,tmp.matrix);
    });
    grid.name='Chain link';group.add(grid);
    box(group,.69,.46,.037,mat('#dca231'),-.72,1.29,.058);
    for(let i=-1;i<2;i++)box(group,.088,.32,.023,iron(),-.72+i*.17,1.29,.092).rotation.z=-.43;
    return {g:group,w:3.86,d:.38};
   }const g=G(),m=mat(tone(t,'white'),.85);for(let i=0;i<19;i++){const p=box(g,.09,.95,.025,m,-1.8+i*.2,.5,0);const tip=add(g,sh(new THREE.Mesh(new THREE.ConeGeometry(.064,.1,4),m)),-1.8+i*.2,1.02,0);tip.rotation.y=Math.PI/4;tip.scale.z=.3;}for(const y of [.3,.75])box(g,3.8,.07,.03,m,0,y,-.025);for(const x of [-1.9,0,1.9])box(g,.1,1.05,.1,m,x,.525,-.07);return{g,w:3.9,d:.2,back:1};},
  well(t){const g=G(),s=stone(),m=mat(tone(t,'wood'),.8);lathe(g,[[.5,0],[.62,0],[.62,.7],[.5,.7]],s,0,0,0,24);add(g,new THREE.Mesh(new THREE.CircleGeometry(.5,24).rotateX(-Math.PI/2),mat('#1f2c30',.1,{metalness:.3})),0,.4,0);for(const sx of [-1,1])box(g,.09,1.5,.09,m,sx*.56,1.4,0);
   const roof=add(g,sh(new THREE.Mesh(new THREE.CylinderGeometry(.02,.85,.4,4),mat('#6b4a3a',.9))),0,2.3,0);roof.rotation.y=Math.PI/4;const ax=cyl(g,.05,.05,1.1,m,0,1.75,0);ax.rotation.z=Math.PI/2;rod(g,[.1,1.75,0],[.1,.95,0],.008,mat('#c8b890',.9));lathe(g,[[0,0],[.1,0],[.12,.2],[.11,.2],[.09,.02],[0,.02]],m,.1,.76,0,14);return{g,w:1.4,d:1.4};},
  signpost(t,ctx){
   if(ctx?.industrial){
    const g=G(),pole=steel();
    for(const s of [-1,1]){
     cyl(g,.043,.048,1.93,pole,s*.48,.97,0);
     cyl(g,.105,.123,.21,stone(),s*.48,.105,0);
    }
    box(g,1.23,.77,.086,iron(),0,1.54,.02);
    box(g,1.16,.7,.045,mat('#dbaa3e'),0,1.54,.078);
    for(const sign of [-1,1])for(const s of [-1,1])ball(g,.026,pole,.497*sign,1.54+s*.277,.107);
    for(const s of [-1,1])box(g,.43,.07,.023,iron(),.14*s,1.54,.115).rotation.z=-s*.88;
    box(g,.58,.07,.02,iron(),0,1.369,.113);
    return {g,w:1.24,d:.26};
   }const g=G(),m=mat('#7a5c40',.8),b=mat(tone(t,'white'),.8);rod(g,[0,0,0],[0,2.3,0],.05,m);for(const [y,a,s] of [[2.05,.25,1],[1.72,-.5,-1],[1.4,1.3,1]]){const arm=G(),shp=new THREE.Shape();shp.moveTo(0,-.11);shp.lineTo(.7,-.11);shp.lineTo(.85,0);shp.lineTo(.7,.11);shp.lineTo(0,.11);shp.closePath();const e=sh(new THREE.Mesh(new THREE.ExtrudeGeometry(shp,{depth:.03,bevelEnabled:false}),b));e.scale.x=s;arm.add(e);arm.rotation.y=a;add(g,arm,0,y,0);}return{g,w:1.2,d:1.2};},
  swing(t){const g=G(),m=mat(tone(t,'wood'),.8),rope=mat('#c8b890',.9);for(const s of [-1,1]){rod(g,[s*1,0,.7],[s*.9,2.3,0],.045,m);rod(g,[s*1,0,-.7],[s*.9,2.3,0],.045,m);}rod(g,[-1,2.3,0],[1,2.3,0],.045,m);const seat=G();for(const s of [-1,1])rod(seat,[s*.25,0,0],[s*.25,-1.75,0],.01,rope);box(seat,.6,.03,.2,mat(tone(t==='wood'?'red':t,'red'),.7),0,-1.76,0);add(g,seat,0,2.28,0);anim.push(tm=>{seat.rotation.x=Math.sin(tm*1.6)*.28;});return{g,w:2.2,d:1.6};},
  stone(t){const g=G(),s=new THREE.Shape();s.moveTo(-.32,0);s.lineTo(-.32,.75);s.absarc(0,.75,.32,Math.PI,0,true);s.lineTo(.32,0);s.closePath();const geo=new THREE.ExtrudeGeometry(s,{depth:.14,bevelEnabled:true,bevelSize:.015,bevelThickness:.015,bevelSegments:2});geo.translate(0,0,-.07);const m=sh(new THREE.Mesh(geo,stone()));m.rotation.z=.03;g.add(m);box(g,.9,.1,.4,stone(),0,.05,0);
   const rnd=seeded('stone');for(let i=0;i<5;i++){const x=-.2+rnd()*.4,z=.22+rnd()*.12;rod(g,[x,.1,z],[x+.03,.3,z],.006,mat('#4f7b5c',.9));ball(g,.035,mat(i%2?'#f1ece0':'#e7c35a',.8),x+.03,.31,z);}return{g,w:1,d:.7};},
  lantern(t){
   const g=G(),m=mat('#5a4636',.8),rim=brass(),string=mat('#48382a'),paper=glowing(tone(t,'red'),'#ff652e',.14,2.05);
   paper.userData.lantern=true;
   const before=paper.onBeforeCompile,key=paper.customProgramCacheKey();
   paper.customProgramCacheKey=()=>key+'-paper-shade';
   paper.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.vertexShader='varying float vFold;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFold=uv.y;');
    shader.fragmentShader='varying float vFold;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     float glow=pow(max(0.,dot(normalize(vViewPosition),normal)),1.8);
     float rib=1.-.39*pow(.5+.5*cos(vFold*125.664),3.)*(1.-smoothstep(.012,.043,fwidth(vFold)));
     outgoingLight=.2*reflectedLight.directDiffuse+reflectedLight.indirectDiffuse+
       totalEmissiveRadiance*rib*(.14+1.28*glow)*mix(vec3(.9,.46,.32),vec3(1.,1.66,1.48),glow);
     #include <opaque_fragment>`);
   };
   rod(g,[0,0,0],[0,2.6,0],.04,m);rod(g,[-.6,2.5,0],[.6,2.5,0],.03,m);
   lathe(g,[[.112,0],[.087,.126],[.048,.16],[.046,.36]],rim);
   for(const s of [-1,1]){
    rod(g,[0,2.21,0],[s*.31,2.5,0],.017,m);
    const l=G(),ribs=[];
    for(let i=0;i<=40;i++){
     const y=(i-20)*.0085;
     ribs.push([.202*Math.sqrt(1-(y/.188)**2)-(i%2?.005:0),y]);
    }
    lathe(l,ribs,paper);
    for(const y of [-.17,.17])cyl(l,.096,.096,.034,rim,0,y,0,24);
    rod(l,[0,.17,0],[0,.39,0],.006,string);ball(l,.031,rim,0,-.207,0);
    cyl(l,.012,.028,.176,mat(tone(t,'red'),.75),0,-.314,0,14);
    add(g,l,s*.52,2.1,0);
    lamp(l,'#ff9a5a',0,-.14,0,3.35,0,5);
    anim.push(tm=>{l.rotation.z=Math.sin(tm*1.3+s)*.07;l.position.x=s*.52+Math.sin(l.rotation.z)*.39;});
   }
   return {g,w:1.4,d:.5};
  },
  tent(t){const g=G(),s=new THREE.Shape();s.moveTo(-1.1,0);s.lineTo(0,1.35);s.lineTo(1.1,0);s.closePath();const geo=new THREE.ExtrudeGeometry(s,{depth:2.1,bevelEnabled:false});geo.translate(0,0,-1.05);g.add(sh(new THREE.Mesh(geo,mat(tone(t,'yellow'),.9))));const door=new THREE.Shape();door.moveTo(-.38,0);door.lineTo(0,.95);door.lineTo(.38,0);door.closePath();add(g,new THREE.Mesh(new THREE.ShapeGeometry(door),glowing('#2a2622','#ffb060',0,.9)),0,0,1.06);
   lamp(g,'#ffac59',0,.43,1.19,1.45,0,3.3);
   for(const s of [-1,1]){
    rod(g,[s*1.08,.012,1.05],[0,1.35,1.05],.018,iron());
    rod(g,[s*.4,0,1.08],[0,.983,1.08],.014,mat('#49352c'));
    for(let i=-2;i<3;i++)rod(g,[0,1.36,i*.45],[s*1.1,.016,i*.45],.009,mat('#966f46'));
   }
   for(const sx of [-1,1])for(const sz of [-1,1])rod(g,[sx*.55,.68,sz*1.05],[sx*1.5,0,sz*1.45],.006,mat('#c8b890',.9));return{g,w:2.6,d:2.6};},
  bridge(t,ctx){const span=ctx?.span||3.4,g=G(),m=mat(tone(t,'red'),.7),N=Math.ceil(span*3.5/2)*2,L=span,rise=.55,y=u=>rise*Math.sin(u*Math.PI);
   g.userData.walkPart='bridge';
   g.userData.walkVolumes=[[0,-.05,0,L,.18,1.09,'bridge'],...[-1,1].map(s=>[0,0,s*.53,L,1.32,.055,'box'])];
   for(const end of [-1,1])for(const side of [-1,1])
    rod(g,[end*(L/2-.18),span>3.4?-.86:0,side*.42],[end*(L/2-.18),.16,side*.42],.081,m);
   for(let i=0;i<N;i++){const u=(i+.5)/N,p=box(g,L/N+.02,.06,1.1,mat('#8a6a48',.8),-L/2+u*L,y(u)+.1,0);p.rotation.z=Math.atan2(rise*Math.PI*Math.cos(u*Math.PI),L);}
   for(const s of [-1,1])for(let i=0;i<=N;i+=2){const u=i/N,x=-L/2+u*L;rod(g,[x,y(u)+.1,s*.52],[x,y(u)+.75,s*.52],.03,m);if(i<N){const u2=(i+2)/N;rod(g,[x,y(u)+.72,s*.52],[-L/2+u2*L,y(u2)+.72,s*.52],.025,m);}}g.rotation.y=Math.PI/2;const o=G();o.add(g);return{g:o,w:1.8,d:L+.2};},
  boat(t){
   const g=G(),hull=G(),wood=mat('#945831',.68),brim=mat('#503222',.63);
   const paint=tone(t,'white'),V=THREE.Vector3,n=52,oars=[];
   // The keel is submerged. A continuous inner sole above the waterline
   // meets both sides and closes the hull even at maximum roll.
   const width=u=>.604*Math.pow(Math.max(0,1-Math.abs(u)**2.36),.8);
   const section=(u,w,y)=>new V(u*1.67,y+(.158+.041*u)*u*u,width(u)*w);
   function boards(name,profile,color){
    const points=[],idx=[],uv=[];
    for(let i=0;i<=n;i++){
     const u=i*2/n-1;
     for(let j=0;j<profile.length;j++){
      const [w,h]=profile[j],p=section(u,w,h);
      points.push(p.x,p.y,p.z);uv.push(i/n,j/(profile.length-1));
      if(j&&i){const a=points.length/3-1,b=a-profile.length;idx.push(b-1,b,a,a,a-1,b-1);}
     }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(idx);geo.computeVertexNormals();
    const item=add(hull,sh(new THREE.Mesh(geo,mat(color,.64,{side:THREE.DoubleSide}))));
    item.name=name;
   }
   const side=[[0,-.43],[.18,-.42],[.33,-.396],[.48,-.363],[.6,-.316],[.74,-.254],[.84,-.184],[.92,-.102],[.968,-.036],[1,.04]];
   boards('Painted hull',[...side.slice(1).reverse().map(([w,h])=>[-w,h]),...side],paint);
   boards('Dry sole',[[-.76,-.17],[.76,-.17]],'#603c25');
   function rail(points,r,m){
    return add(hull,sh(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),36,r,8,false),m)));
   }
   for(const sign of [-1,1]){
    boards('Inner planks',[[.76,-.17],[.86,-.085],[.94,.04],[1,.04]].map(([w,h])=>[w*sign,h]),'#b87e49');
    boards('Sheer stripe',[[.976*sign,-.029],[.999*sign,.015]],t==='blue'?'#f4d477':'#18566a');
    const path=(w,h)=>Array.from({length:27},(_,i)=>section(i/13-1,sign*w,h));
    rail(path(.986,.045),.032,brim);
    rail(path(.862,-.166),.009,wood);
    for(let j=-4;j<=4;j++){
     const u=j/5;
     rod(hull,section(u,sign*.735,-.159).toArray(),section(u,sign*.93,.034).toArray(),.016,wood);
    }
    const pin=cyl(hull,.027,.033,.116,brass(),.14,.074,sign*.58);
    pin.name='Oarlock';
    // Rig each oar about its own oarlock. Its blade stays on the water
    // while its handle rises and falls with the boat's roll.
    const oar=G(),reach=1.78;
    oar.name=sign<0?'Port oar':'Starboard oar';
    rod(oar,[-.55,0,0],[reach-.14,0,0],.025,wood);
    rod(oar,[-.6,0,0],[-.39,0,0],.033,brim);
    rod(oar,[-.07,0,0],[.07,0,0],.031,brim);
    const paddle=ball(oar,1,wood,reach,0,0);
    paddle.name='Oar blade';paddle.scale.set(.32,.029,.093);
    oars.push({oar,pin,sign,reach});g.add(oar);
   }
   for(let j=0;j<3;j++){
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.12+j*.016,.009,7,32),mat('#c99d67'));
    ring.rotation.x=Math.PI/2;add(hull,ring,-.43,-.11+j*.009,0);
   }
   for(let i=-3;i<=3;i++)box(hull,2.16-.085*i*i,.018,.105,mat(i%2?'#b27e4c':'#97633b'),0,-.153,i*.11);
   for(const x of [-.81,-.04,.75]){
    // The hull tapers sharply at the forward and aft thwarts. Trim both
    // ends at each cross section and support them just inside the planks.
    const span=(dx,y=-.013)=>{
     const u=(x+dx)/1.67,h=y-(.158+.041*u)*u*u;
     return width(u)*(h<-.085?.86+(h+.085)*(.1/.085):.86+(h+.085)*(.08/.125));
    };
    const w=span(0)*2,seat=new THREE.BoxGeometry(.235,.047,2,8,1,1);
    const p=seat.attributes.position;
    for(let i=0;i<p.count;i++)p.setZ(i,p.getZ(i)*span(p.getX(i),p.getY(i)-.013));
    seat.computeVertexNormals();
    add(hull,sh(new THREE.Mesh(seat,wood)),x,-.013,0);
    for(const s of [-1,1])box(hull,.15,.049,.06,brim,x,-.058,s*(Math.min(span(-.075,-.0825),span(.075,-.0825))-.031));
    for(const s of [-1,1])cyl(hull,.014,.014,.008,brass(),x,.012,s*(w*.5-.064),12);
   }
   hull.position.y=.43;hull.name='Rowboat';hull.userData.walkShape='boat';g.add(hull);
   function rig(time,afloat){
    hull.updateMatrix();
    for(const {oar,pin,sign,reach} of oars){
     oar.position.copy(pin.position).applyMatrix4(hull.matrix);
     const yaw=sign*(-2.31+.024*Math.sin(time*.74+sign));
     const pitch=afloat?Math.asin(-oar.position.y/reach):-.1;
     oar.rotation.set(0,yaw,pitch,'YXZ');
    }
   }
   rig(0,false);
   return {g,w:3.42,d:4.4,water:1,hull,rig};
  },
  pier(t){const g=G(),m=mat(tone(t,'wood'),.85);g.userData.walkShape='pier';for(let i=0;i<22;i++)box(g,1.3,.05,.2,m,0,.42,-i*.22+.4);for(let i=0;i<4;i++)for(const s of [-1,1])cyl(g,.07,.07,1.6,mat('#5a4636',.9),s*.58,-.2,-i*1.4+.3,10);for(const s of [-1,1])box(g,.07,.07,4.8,m,s*.6,.36,-1.9);return{g,w:1.4,d:4.8,water:2};},
  rails(t){const g=G(),k=steel(),w=mat('#5a4636',.9);box(g,10,.1,2,mat('#8b867c',1),0,.05,0);for(let i=0;i<20;i++)box(g,.2,.08,1.7,w,-4.75+i*.5,.13,0);for(const s of [-1,1]){box(g,10,.1,.06,k,0,.22,s*.55);}
   const post=mat('#e8e2d4',.7);rod(g,[3.6,.1,-.95],[3.6,2.6,-.95],.045,post);box(g,.24,.6,.12,iron(),3.6,2.4,-.95);ball(g,.07,glowing('#7a1d16','#ff3a22',.6,2.2),3.6,2.55,-.88);ball(g,.07,mat('#1f3a26',.5),3.6,2.3,-.88);lamp(g,'#ff4a2a',3.6,2.55,-.76,.92,0,2.5,.12);return{g,w:10,d:2.2,back:1,wide:1};},
  platform(t){const g=G(),s=mat('#b9b5aa',.95),k=mat(tone(t,'green'),.6,{metalness:.2});box(g,5.4,.5,1.9,s,0,.25,0);box(g,5.4,.012,.12,mat('#e8d27a',.8),0,.507,.78);for(const x of [-1.9,1.9])rod(g,[x,.5,-.6],[x,3,-.6],.055,k);const roof=box(g,5,.07,1.7,mat('#4a4f52',.7),0,3.05,-.25);roof.rotation.x=.08;
   box(g,1.5,.4,.05,mat(tone(t==='green'?'blue':t,'blue'),.6),0,2.45,-.6);box(g,1.3,.05,.02,mat('#f1ece0',.6),0,2.45,-.57);const b=P.bench('wood');add(g,b.g,-1.1,.5,-.4);const l=cyl(g,.12,.08,.16,glowing('#e9dcb8','#ffd08a',.2,2.4),1.2,2.9,-.2,12);lamp(g,'#ffcb85',1.2,2.78,-.2,29,1.18,9);return{g,w:5.4,d:2,back:1,wide:1};},
  lighthouse(t){
   const g=G(),w=mat('#e9e1ca',.91),r=mat(tone(t,'red'),.77),k=iron(),rng=seeded('breakwater');
   const tau=2*Math.PI,radius=y=>1.18-.067*(y-.75);
   const foot=lathe(g,[[1.71,0],[1.65,.24],[1.5,.6],[1.54,.65],[1.54,.77],[1.2,.79]],stone(),0,0,0,56);
   foot.name='Mortared lighthouse foundation';
   for(let i=0;i<26;i++){
    const a=i*2.39996,q=1.25+rng()*1.31;
    if(Math.cos(a)>.92)continue;
    ledge(g,rng,q*Math.sin(a),q*Math.cos(a),0,.53+rng()*.63,.42+rng()*.4,
     .38+Math.max(0,2.6-q)*.41,['#626668','#747367','#494f54','#787969'][i%4]);
   }
   for(let i=0;i<5;i++)box(g,1.16,.157*(i+1),.33,stone(),0,.0785*(i+1),2.83-i*.32);
   for(let j=0;j<5;j++){
    const y=.75+j*1.37;
    cyl(g,radius(y+1.37),radius(y),1.37,j%2?r:w,0,y+.685,0,52);
    cyl(g,radius(y)+.034,radius(y)+.037,.048,w,0,y,0,52);
   }
   for(let j=0;j<8;j++){
    const y=1.87+j*.706,side=G(),d=radius(y);
    side.rotation.y=j*1.571;g.add(side);
    const entry=!j;
    box(side,entry?.75:.395,entry?2.09:.68,.14,w,0,y,d);
    box(side,entry?.62:.28,entry?1.92:.55,.09,k,0,y,d+.056);
    if(entry){
     for(let i=-2;i<3;i++)box(side,.109,1.84,.055,mat('#684630'),i*.116,y,d+.119);
     ball(side,.043,brass(),.225,y-.08,d+.148);
    }else{
     box(side,.194,.45,.023,glowing('#617283','#ffb761',.04,1.32),0,y,d+.1);
     box(side,.47,.082,.235,w,0,y-.32,d);
     box(side,.23,.025,.035,k,0,y,d+.119);
    }
   }
   lathe(g,[[.71,7.39],[.83,7.5],[1.08,7.62],[1.12,7.69],[1.12,7.76],[.58,7.76]],k,0,0,0,56);
   const ring=(R,y,tube,m)=>add(g,sh(new THREE.Mesh(new THREE.TorusGeometry(R,tube,8,56),m)),0,y,0).rotation.x=Math.PI/2;
   for(const y of [7.94,8.17])ring(1.05,y,.017,k);
   for(let i=0;i<16;i++){
    const a=tau*i/16,x=Math.sin(a),z=Math.cos(a);
    cyl(g,.014,.02,.43,k,x*1.05,7.96,z*1.05);
    if(i%2===0)cyl(g,.026,.027,.93,k,x*.544,8.19,z*.544);
   }
   const lens=glowing('#efdfbc','#fff0bd',.14,3.5);
   for(let i=0;i<10;i++)cyl(g,.455,.493,.068,lens,0,7.87+i*.071,0,40);
   ring(.548,7.8,.048,k);ring(.553,8.59,.048,k);
   lathe(g,[[.64,8.57],[.66,8.67],[.55,8.75],[.34,8.94],[.12,9.01],[.05,9.1]],r,0,0,0,48);
   cyl(g,.016,.045,.53,brass(),0,9.21,0);ball(g,.087,k,0,9.11,0);
   const turn=G();add(g,turn,0,8.21,0);
   for(const s of [-1,1]){
    const beacon=new THREE.SpotLight('#ffedc4',0,72,.086,.76,2);
    beacon.name='Rotating Fresnel optic';beacon.userData.beacon=true;
    add(turn,beacon,.54*s,0,0);add(turn,beacon.target,42*s,-3.95,0);
    lit.push(k=>{beacon.intensity=920*k;beacon.visible=k>0;});
   }
   anim.push(tm=>{turn.rotation.y=tm*.44;});
   return {g,w:7,d:7,far:1};
  },
  blackboard(t){const g=G(),m=mat('#7a5c40',.8);for(const s of [-1,1]){rod(g,[s*.7,0,.3],[s*.62,1.9,0],.03,m);rod(g,[s*.7,0,-.4],[s*.62,1.9,0],.03,m);}box(g,1.6,1.05,.04,m,0,1.25,.05);add(g,new THREE.Mesh(new THREE.PlaneGeometry(1.48,.93),mat('#ffffff',.9,{map:tex.chalk()})),0,1.25,.075);box(g,1.5,.03,.1,m,0,.72,.1);box(g,.12,.03,.05,mat('#f4f0e2',.9),-.3,.75,.1);return{g,w:1.7,d:.9,back:1,indoor:1};},
  cairn(t){
   const g=G(),rnd=seeded('cairn');let y=0;
   for(let i=0;i<7;i++){
    const s=.39-i*.043;
    ledge(g,rnd,(rnd()-.5)*.056,(rnd()-.5)*.056,y,s*1.13,s*.81,s*.76,['#82786a','#636769','#958e7b'][i%3]);
    y+=s*.69;
   }
   for(let i=0;i<6;i++)ledge(g,rnd,.49*Math.cos(i*1.2),.49*Math.sin(i*1.2),0,.155,.123,.105,'#787368');
   return {g,w:1.2,d:1.2};
  },
  flag(t){const g=G();rod(g,[0,0,0],[0,3.2,0],.03,mat('#d8d2c2',.5));ball(g,.05,brass(),0,3.22,0);const geo=new THREE.PlaneGeometry(1.25,.75,14,6).translate(.63,0,0),cloth=add(g,sh(new THREE.Mesh(geo,mat(tone(t,'red'),.9,{side:THREE.DoubleSide}))),.03,2.78,0),p=geo.attributes.position,x0=Float32Array.from(p.array);
   anim.push(tm=>{for(let i=0;i<p.count;i++){const x=x0[i*3];p.setZ(i,Math.sin(x*4.5-tm*4)*.1*x);p.setY(i,x0[i*3+1]-.1*x*x+Math.sin(x*3-tm*3)*.03*x);}p.needsUpdate=true;geo.computeVertexNormals();});return{g,w:1.4,d:.5};},
  bicycle(t){
   const g=G(),m=mat(tone(t,'blue'),.4,{metalness:.4}),tyre=mat('#262626',.9),k=steel(),rubber=mat('#493931',.88);
   const wheel=(x,y,z,r,b,finish)=>add(g,sh(new THREE.Mesh(new THREE.TorusGeometry(r,b,10,52),finish)),x,y,z);
   for(const x of [-.52,.52]){
    wheel(x,.35,0,.329,.022,tyre);wheel(x,.35,0,.303,.009,k);
    rod(g,[x,.35,-.057],[x,.35,.057],.027,k);
    for(let i=0;i<24;i++){
     const a=i*Math.PI/12,side=i%2?1:-1;
     rod(g,[x+.017*Math.cos(a+side),.35+.017*Math.sin(a+side),side*.021],
      [x+Math.cos(a)*.303,.35+Math.sin(a)*.303,0],.0021,k);
    }
    rod(g,[x,.047,0],[x,.078,0],.004,tyre);
   }
   const C=[-.1,.33,0],S=[-.22,.86,0],H=[.36,.9,0];
   rod(g,C,S,.018,m);rod(g,C,H,.02,m);rod(g,S,H,.018,m);
   rod(g,H,[.34,1.04,0],.014,k);rod(g,[.34,1.04,-.24],[.34,1.04,.24],.013,k);
   ball(g,1,rubber,-.264,.927,0).scale.set(.104,.028,.075);
   ball(g,1,rubber,-.183,.927,0).scale.set(.08,.023,.034);
   rod(g,S,[-.25,.92,0],.014,k);
   wheel(-.1,.33,.065,.087,.008,k);wheel(-.52,.35,.065,.044,.008,k);
   rod(g,[-.1,.33,-.074],[-.1,.33,.074],.021,k);
   for(const s of [-1,1]){
    const A=[-.52,.35,.044*s],B=[.52,.35,.044*s];
    rod(g,A,C,.012,m);rod(g,A,S,.011,m);rod(g,H,B,.014,m);
    rod(g,[.34,1.04,.156*s],[.34,1.04,.25*s],.022,rubber);
    rod(g,[.33,1.04,.14*s],[.37,1,.216*s],.007,k);
    rod(g,[-.52,.35+s*.044,.065],[-.1,.33+s*.087,.065],.006,tyre);
    rod(g,[-.1,.33,.075*s],[-.1+.049*s,.33+.129*s,.075*s],.013,k);
    box(g,.077,.018,.096,tyre,-.1+.049*s,.33+.129*s,.108*s);
   }
   // Lean about the axle line with both tyres on the ground.
   const o=G();g.rotation.set(.115,.5,0,'YXZ');o.add(g);
   rod(g,[-.12,.33,.04],[-.27,-.038,.312],.011,k);
   return {g:o,w:1.8,d:.8};
  },
  house(t,ctx){return architecture.house(t,ctx);},
  city(t,ctx){return architecture.city(t,ctx);}};

 const kinds=Object.keys(P);
 // Local contact volumes are specified before group layout and grading.
 // Keep the open space between individual chairs, underneath a swing
 // frame, and through a doorway. Decorative handles never enlarge a box.
 function contacts(g,id,bb){
  g.userData.walkPart=id;
  const box=(w,h,d,x=0,y=0,z=0,kind='box',angle=0)=>[x,y,z,w,h,d,kind,angle];
  const post=(r,h,x=0,z=0,y=0)=>box(2*r,h,2*r,x,y,z,'post');
  const both=f=>[-1,1].map(f);
  const measured=()=>{const c=bb.getCenter(new THREE.Vector3()),s=bb.getSize(new THREE.Vector3());
   return box(s.x,s.y,s.z,c.x,bb.min.y,c.z);};
  let rows;
  switch(id){
   case 'table':case 'meal':case 'desk':rows=[box(id==='meal'?1.5:id==='desk'?1.3:1.4,.77,id==='meal'?.9:id==='desk'?.65:.8)];break;
   case 'chair':rows=[box(.46,.48,.46),box(.45,.52,.06,0,.45,-.19)];break;
   case 'stool':rows=[post(.18,.46)];break;
   case 'bench':rows=[box(1.5,.48,.43),box(1.5,.49,.09,0,.46,-.23)];break;
   case 'lamp':rows=[post(.17,.07),post(.046,1.48),post(.22,.31,0,0,1.41)];break;
   case 'signpost':
    if(bb.max.y<2)rows=[...both(s=>post(.065,1.94,s*.48)),box(1.23,.77,.13,0,1.155,.02)];
    else rows=[post(.05,2.3),...[ [1.72,-.5,-1],[1.4,1.3,1] ].map(([y,a,s])=>
     box(.85,.22,.04,s*.425*Math.cos(a),y-.11,-s*.425*Math.sin(a),'box',a))];
    break;
   case 'flag':case 'lantern':case 'streetlamp':
    rows=[post(id==='streetlamp'?.12:.045,bb.max.y)];break;
   case 'bicycle':g.children[0].userData.walkVolumes=[box(1.77,1.02,.16),box(.18,.16,.5,.34,.9)];return;
   case 'swing':rows=[...both(s=>box(.12,2.28,1.44,s*.96)),box(.61,.61,1.17)];break;
   case 'well':rows=[post(.61,.77),...both(s=>post(.055,2,s*.54))];break;
   case 'cairn':rows=[post(.325,bb.max.y)];break;
   case 'stone':rows=[box(.68,1.1,.18),box(.9,.1,.4)];break;
   case 'blackboard':rows=[box(1.6,1.8,.18),...both(s=>box(.08,1.1,.68,s*.67))];break;
   case 'rails':rows=[box(10,.17,1.98,0,0,0,'tread'),post(.07,2.64,3.6,-.95)];break;
   case 'platform':rows=[box(5.4,.5,1.9,0,0,0,'platform'),...both(s=>post(.055,2.5,s*1.9,-.6,.5)),
    box(1.5,.49,.43,-1.1,.5,-.4),box(1.5,.52,.1,-1.1,.93,-.63)];break;
   case 'stairs':rows=[...Array.from({length:7},(_,i)=>box(1.12,.2*(i+1),.28,0,0,.84-i*.28,'tread')),
    ...both(s=>box(.046,2.21,1.72,s*.56))];break;
   case 'books':case 'clock':case 'softclock':case 'shelf':case 'suitcase':case 'fence':
   case 'tent':case 'bed':case 'stove':case 'piano':case 'window':case 'wall':
    rows=[measured()];break;
   default:return; // Walls, open doors and buildings use individual panels.
  }
  g.userData.walkVolumes=rows;
 }
 // Bounds come from the visible solid geometry, not the nominal width in the
 // catalogue. Open doors, chairs, oars and handles all need real elbow room.
 function bounds(g){g.updateMatrixWorld(true);const b=new THREE.Box3(),q=new THREE.Box3();g.traverse(o=>{if(!o.isMesh||o.material?.transparent&&!o.castShadow)return;if(o.isInstancedMesh){o.computeBoundingBox();q.copy(o.boundingBox);}else{o.geometry.computeBoundingBox();q.copy(o.geometry.boundingBox);}q.applyMatrix4(o.matrixWorld);b.union(q);});return b;}
 // Architectural batches own their instance buffers, materials and textures.
 // Stop at that group so shared primitives are disposed once by their owner.
 function disposeObject(g){const release=managed.get(g);if(release){release();return;}if(g.isInstancedMesh)g.dispose();if(g.geometry)g.geometry.dispose();for(const child of g.children)disposeObject(child);}
 function build(p,ctx){const b={...P[p.part](p.tone,ctx),part:p.part};if(b.dispose)managed.set(b.g,b.dispose);if(b.dress)lit.push(k=>b.dress(k));const bb=bounds(b.g),c=bb.getCenter(new THREE.Vector3());contacts(b.g,p.part,bb);b.g.position.set(-c.x,-bb.min.y,-c.z);const wrap=G();wrap.add(b.g);b.g=wrap;b.w=bb.max.x-bb.min.x;b.d=bb.max.z-bb.min.z;b.h=bb.max.y-bb.min.y;return b;}
 // Furniture belongs to a small usable space: seating faces the table, books
 // rest on it, and the back row has an aisle rather than intersecting it.
 function group(list,ctx){const here=G(),built=list.map(p=>build(p,ctx)),placed=new Set(),table=built.find(b=>['table','meal','desk'].includes(b.part));
  if(table){add(here,table.g);placed.add(table);const seats=built.filter(b=>['chair','stool'].includes(b.part));seats.forEach((b,i)=>{const side=i%2?-1:1;b.g.rotation.y=side>0?Math.PI:0;add(here,b.g,(i>1?.6:0),0,side*(table.d/2+b.d/2+.16));placed.add(b);});const book=built.find(b=>b.part==='books');if(book){book.g.scale.setScalar(.65);add(here,book.g,-table.w*.2,.76,-table.d*.13);placed.add(book);}}
  const back=built.filter(b=>!placed.has(b)&&b.back),front=built.filter(b=>!placed.has(b)&&!b.back),row=(items,z,gap)=>{const w=items.reduce((a,b)=>a+b.w,0)+gap*Math.max(0,items.length-1);let x=-w/2;for(const b of items){add(here,b.g,x+b.w/2,0,z);x+=b.w+gap;}};
  const fd=Math.max(0,...front.map(b=>b.d),table?table.d:0),bd=Math.max(0,...back.map(b=>b.d));
  row(back,fd?-(fd/2+bd/2+.65):0,.28);row(front,table?table.d/2+Math.max(...front.map(b=>b.d),0)/2+.4:0,.38);
  let bb=bounds(here),center=bb.getCenter(new THREE.Vector3());for(const b of built)b.g.position.sub(new THREE.Vector3(center.x,0,center.z));bb=bounds(here);
  // A floor is a room's construction, not a pedestal for every pair of props.
  // Single outdoor objects sit directly on the soil. Feet sit ON a room floor.
  const room=!ctx.built&&built.filter(b=>b.indoor).length>=2&&built.every(b=>b.indoor)&&!built.some(b=>b.wide);
  if(room){const kitchen=built.some(b=>b.kitchen),W=bb.max.x-bb.min.x+.32,D=bb.max.z-bb.min.z+.32,t=(kitchen?tex.tiles():tex.planks()).clone();t.needsUpdate=true;t.repeat.set(W/(kitchen?.8:1.6),D/(kitchen?.8:1.6));for(const b of built)b.g.position.y+=.035;const f=box(here,W,.035,D,hazed(new THREE.MeshStandardMaterial({map:t,roughness:.85})),0,.0175,0);f.castShadow=false;f.userData.roomFloor=true;bb=bounds(here);}
  return {g:here,W:bb.max.x-bb.min.x,D:bb.max.z-bb.min.z,H:bb.max.y,built,room};}

 return {group:root,kinds,
  // Terrain samples use height relative to the ground plane and land=true only
  // where a prop can stand. The same sampler is used to build the visible land.
  set(list,ctx={}){const k=JSON.stringify([list,ctx.frozen,ctx.isle,ctx.sea,ctx.built,ctx.industrial,ctx.terrainKey,ctx.architecture,ctx.architectureSeed,ctx.settlement,Math.round((ctx.reach||2.5)*2)]);if(k===key)return;key=k;for(const s of slots)clearFade(s.g);for(const c of [...root.children]){root.remove(c);disposeObject(c);}lit=[];anim=[];slots=[];omitted=[];lamps=0;
   const by={};for(const p of list){if(!P[p.part])continue;const probe=p.part==='lighthouse'||p.part==='city'?1:p.part==='house'?2:0,water=p.part==='boat'||p.part==='pier';let at=SPOTS[p.at]?p.at:'left';if(probe===1&&FAR[at])at=FAR[at];if((!probe||ctx.enclosed||ctx.terrainKey==='rooftop'||ctx.terrainKey==='cave')&&NEAR[at])at=NEAR[at];const id=p.part==='bridge'&&ctx.channel?'_'+at:water&&(ctx.isle||ctx.sea||ctx.channel||ctx.openWater)?'~'+at+p.part:probe===2&&SPOTS[at][1]>-20?'^'+at:at;(by[id]||(by[id]={at,items:[],crossing:id[0]==='_',water:id[0]==='~',mid:id[0]==='^'})).items.push(p);}
   const spread=Math.max(1,(Number(ctx.reach||2.5)+2)/5.2),ground=ctx.groundAt||(()=>({height:0,land:true}));
   for(const s of Object.values(by)){let [x,z]=SPOTS[s.at];const far=z<-20,a=Math.atan2(x,z);
    if(s.crossing){
     z=z<0?-4.7:2.5;x=ctx.channel(z);
     const span=ctx.bank(z)*2+1.68,ry=Math.PI/2;
     const b=P.bridge(s.items[0].tone,{span}),y=Math.max(ground(x-span/2,z).height,ground(x+span/2,z).height);
     b.g.rotation.y=ry;add(root,b.g,x,y,z);
     slots.push({g:b.g,x,z,y,ry,r:Math.hypot(x,z),W:b.w,D:b.d,H:1.5,parts:['bridge']});continue;
    }
    if(s.water){const part=s.items[0].part,b=P[part](s.items[0].tone),p=waterPlacement(part,s.at,ctx,list);b.g.rotation.y=p.ry;
     if(b.hull){
      const float=t=>{
       b.hull.position.y=.266+Math.sin(t*1.1)*.021;
       b.hull.rotation.x=Math.sin(t*.8)*.023;b.hull.rotation.z=.008*Math.sin(t*.69);
       b.rig(t,true);
      };
      float(0);if(!ctx.frozen)anim.push(float);
     }
     add(root,b.g,p.x,p.y,p.z);slots.push({g:b.g,...p,r:0,parts:s.items.map(p=>p.part),water:true});continue;}
    const before={lit:lit.length,anim:anim.length,lamps},grp=group(s.items,ctx);let chosen;
    if(far||s.mid){if(s.items.some(p=>p.part==='city')){x*=1.9;z*=1.9;}else if(s.mid){x*=2.1*spread;z=z*2.1*spread-3;}
     // A distant building belongs on the far bank, never suspended over a lake.
     if(ctx.isle&&!ground(x,z).land){const r=Math.hypot(x,z)||1;x*=64/r;z*=64/r;}else if(ctx.sea&&!ground(x,z).land&&s.items.every(p=>p.part!=='lighthouse')){x=Math.sign(x||1)*48;z=24;}
     const surface=ground(x,z);
     let y=surface.height||0;
     if((ctx.sea||ctx.openWater||ctx.isle||ctx.channel)&&y<-.12&&s.items.some(p=>p.part==='lighthouse')){
      // Extend a breakwater to the seabed. Leave just the bottom course
      // underwater so the steps and the doorway stay above high tide.
      const foot=grp.g.getObjectByName('Mortared lighthouse foundation'),h=-y+.33;
      const base=cyl(foot,1.81,2.36,h,stone(),0,.092-h/2,0,52);
      base.material.userData.mineral=true;y=-.12;
     }
     chosen={x,z,y,ry:Math.atan2(-x,8-z)};
    }else{const plan=placeGroup({W:grp.W,D:grp.D,x:x*spread,z:z*spread},slots,{...ctx,groundAt:ground});if(!plan){omitted.push(...s.items.map(p=>p.part));lit.length=before.lit;anim.length=before.anim;lamps=before.lamps;disposeObject(grp.g);continue;}chosen=plan;}
    Object.assign(grp,chosen);grp.g.rotation.y=chosen.ry;add(root,grp.g,chosen.x,chosen.y,chosen.z);
    // A boat ashore keeps its hull's lowest point on land; it is never hovered
    // above a fictitious plinth or tilted through the ground.
    const slot={...chosen,g:grp.g,r:far||s.mid?0:Math.hypot(chosen.x,chosen.z),W:grp.W,D:grp.D,H:grp.H,room:grp.room,parts:s.items.map(p=>p.part)};slots.push(slot);}
   root.updateMatrixWorld(true);},
  get count(){return slots.length;},
  get placement(){return slots.map(({g,...s})=>({...s}));},
  get omitted(){return [...omitted];},
  get extent(){let e=0;for(const s of slots)if(s.r)e=Math.max(e,...footprint(s).map(p=>Math.abs(p[0])));return e;},
  covers(x,z){return slots.some(s=>s.W&&insideFootprint(x,z,s,.12));},
  // Glows come up as the light goes; snow and night are the stage's own doing.
  dress(sc){const k=sc.stars?1:sc.dim<.6?.6:sc.dim<.8?.25:0;for(const f of lit)f(k);},
  // A group standing between the eye and the tree fades until the sightline clears.
  open(p,dt){for(const s of slots){
    const wall=s.parts.some(id=>['house','wall','window','doorway'].includes(id));
    fadeObstruction(s.g,blocksTree(s,p)||wall&&insideFootprint(p.x,p.z,s,.4),dt,wall?0:.05);
   }},
  tick(t){for(const f of anim)f(t);}};
}
// Geometry-only placement helpers are also exercised in the scene regression tests.
// Check the draft at the bow, keel and both sides along a curved bank.
function afloat(x,z,yaw,ground){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 for(const u of [-1.39,-.83,0,.83,1.39])for(const v of [-.35,0,.35]){
  const depth=.272-.074*u*u-.32*Math.abs(v);
  if(ground(x+c*u+s*v,z-s*u+c*v).height>-depth)return false;
 }
 // Leave room for both blades to sweep across the surface as the hull rolls.
 for(const side of [-1,1])for(const offset of [-.23,.23]){
  const u=-1.02-offset*.67,v=side*(1.87+offset*.74);
  if(ground(x+c*u+s*v,z-s*u+c*v).height>-.1)return false;
 }
 return true;
}
export function waterPlacement(part,at,ctx={},list=[]){const [sx,sz]=SPOTS[at]||SPOTS.left,a=Math.atan2(sx,sz),paired=part==='boat'&&list.some(p=>p.part==='pier'&&p.at===at);let x,z,ry;
 if(ctx.openWater){
  // Trace out from the tree to the first shoreline in the chosen direction.
  for(let j=0;j<20;j++){
   const heading=a+(j%2?1:-1)*Math.ceil(j/2)*.305;
   const dx=Math.sin(heading),dz=Math.cos(heading);
   for(let r=2;r<19;r+=.25){
    if(ctx.groundAt(dx*r,dz*r).height>-.06)continue;
    const k=part==='boat'?r+(paired?4:2):r-.52;
    if(part==='boat'){
     if(!afloat(dx*k,dz*k,heading,ctx.groundAt))continue;
     return {x:k*dx,z:k*dz,y:-.06,ry:heading};
    }
    return {x:k*dx,z:k*dz,y:part==='boat'?-.06:0,ry:part==='boat'?heading+Math.PI/2:heading+Math.PI};
   }
  }
 }
 if(ctx.channel){
  z=paired?-6:sz<0?-3:1;const center=ctx.channel(z);
  x=part==='boat'?center:center-ctx.bank(z)-.45;
  ry=part==='boat'?Math.PI/2+Math.atan(ctx.channel(z+.5)-ctx.channel(z-.5)):-Math.PI/2;
  if(part==='boat'&&ctx.groundAt){
   for(let step=0;step<32;step++){
    const u=z+(step%2?-1:1)*Math.ceil(step/2)*.65,centre=ctx.channel(u);
    const turn=Math.PI/2+Math.atan(ctx.channel(u+.5)-ctx.channel(u-.5));
    if(afloat(centre,u,turn,ctx.groundAt))return {x:centre,z:u,y:-.06,ry:turn};
   }
  }
 }
 else if(ctx.isle){const r=part==='boat'?ctx.isle+2.2:ctx.isle-.7;x=Math.sin(a)*r;z=Math.cos(a)*r;ry=part==='boat'?a+Math.PI/2:a+Math.PI;if(paired){x+=Math.cos(a)*3.1;z-=Math.sin(a)*3.1;}}
 else{x=Math.sign(sx||1)*5.5;z=part==='boat'?-9.2:-6.4;ry=part==='boat'?Math.PI/2:0;if(paired)x+=Math.sign(sx||1)*3.1;}
 if(part==='boat'&&ctx.groundAt&&(ctx.isle||ctx.sea)){
  const outward=ctx.isle?a:Math.PI;
  for(let i=0;i<14;i++){
   const px=x+.35*i*Math.sin(outward),pz=z+.35*i*Math.cos(outward);
   if(afloat(px,pz,ry,ctx.groundAt))return {x:px,z:pz,y:-.06,ry};
  }
 }
 return {x,z,y:part==='boat'?-.06:0,ry};}
export function footprint(s,pad=0){const c=Math.cos(s.ry||0),n=Math.sin(s.ry||0),out=[];for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const x=sx*(s.W/2+pad),z=sz*(s.D/2+pad);out.push([s.x+x*c+z*n,s.z-x*n+z*c]);}return out;}
export function insideFootprint(x,z,s,pad=0){const dx=x-s.x,dz=z-s.z,c=Math.cos(s.ry||0),n=Math.sin(s.ry||0);return Math.abs(dx*c-dz*n)<=s.W/2+pad&&Math.abs(dx*n+dz*c)<=s.D/2+pad;}
export function overlaps(a,b,gap=.25){const A=footprint(a,gap/2),B=footprint(b,gap/2);for(const poly of [A,B])for(let i=0;i<2;i++){const v=poly[(i+1)%4],u=poly[i],axis=[u[1]-v[1],v[0]-u[0]],project=p=>p[0]*axis[0]+p[1]*axis[1],pa=A.map(project),pb=B.map(project);if(Math.max(...pa)<=Math.min(...pb)||Math.max(...pb)<=Math.min(...pa))return false;}return true;}
export function placeGroup(group,placed,ctx={}){const ground=ctx.groundAt||(()=>({height:0,land:true})),a=Math.atan2(group.x,group.z),start=Math.hypot(group.x,group.z),candidates=[],clear=Math.max(1.8,Math.min(3.1,(ctx.reach||2.5)*.5+.9));
 for(const distance of ctx.isle?[start,3.4,3,4,2.7]:[start,start+1.25,start+2.5,start+4])for(const da of [0,-.18,.18,-.36,.36,-.65,.65,-1,1,-1.35,1.35])candidates.push({x:Math.sin(a+da)*distance,z:Math.cos(a+da)*distance});
 let grade,score=Infinity;
 if(ctx.canGrade)for(const distance of [4.25,3.45,2.85,5.6])
  for(const da of [0,-.38,.38,-.8,.8,-1.45,1.45,2.16,-2.16,Math.PI])
   candidates.push({x:Math.sin(a+da)*distance,z:Math.cos(a+da)*distance});
 for(const p of candidates){const s={...group,...p,ry:Math.atan2(-p.x,7.5-p.z)},corners=footprint(s,.1),samples=[...corners,[s.x,s.z],...corners.map((v,i)=>[(v[0]+corners[(i+1)%4][0])/2,(v[1]+corners[(i+1)%4][1])/2])];
  // The nearest point of the rectangle, not its centre, must clear the trunk.
  const c=Math.cos(s.ry),n=Math.sin(s.ry),lx=-s.x*c+s.z*n,lz=-s.x*n-s.z*c,dx=Math.max(0,Math.abs(lx)-s.W/2),dz=Math.max(0,Math.abs(lz)-s.D/2);if(Math.hypot(dx,dz)<clear)continue;
  if(placed.some(v=>v.W&&overlaps(s,v,.35)))continue;const surfaces=samples.map(([x,z])=>ground(x,z));if(surfaces.some(v=>!v.land||!Number.isFinite(v.height)))continue;const hi=Math.max(...surfaces.map(v=>v.height)),lo=Math.min(...surfaces.map(v=>v.height));if(hi-lo>.09){
   if(ctx.canGrade&&hi-lo<2.5){
    // Prefer natural level ground, then a small cut into the gentlest slope.
    const cost=hi-lo+.14*Math.hypot(p.x-group.x,p.z-group.z);
    if(cost<score){score=cost;grade={...s,y:surfaces[4].height+.002,grade:true};}
   }
   continue;
  }
  return {...s,y:hi+.002};}return grade||null;}
// Materials can be shared between buildings. Only a group crossing the
// sightline gets translucent copies. Release them once the view clears.
const fades=new WeakMap();
export function clearFade(group){
 const f=fades.get(group);if(!f)return;
 for(const [o,m] of f.objects)o.material=m;
 for(const m of f.copies.values())m.dispose();
 fades.delete(group);
}
export function fadeObstruction(group,blocked,dt=1/60,minimum=.05,instant=false){
 let f=fades.get(group);if(!blocked&&!f)return;
 if(!f){
  f={alpha:1,copies:new Map(),objects:[]};fades.set(group,f);
  const copy=m=>{
   if(!f.copies.has(m)){
     const c=m.clone();
     c.userData.viewFade=true;
     c.onBeforeCompile=m.onBeforeCompile;c.customProgramCacheKey=m.customProgramCacheKey;
     // Instanced panels cannot be depth-sorted individually. Cover the
     // same pixels on every layer, keeping the nearest surface visible.
     if(minimum===0&&m.depthWrite&&!m.transparent&&m.opacity===1&&
        (m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshBasicMaterial||m.isMeshPhongMaterial)){
      const key=m.customProgramCacheKey();
      c.userData.wallCoverage=true;
      c.customProgramCacheKey=()=>key+'-wall-coverage';
      c.onBeforeCompile=function(shader,renderer){
       m.onBeforeCompile.call(this,shader,renderer);
       shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        float coverageRank=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
        if(coverageRank>=opacity)discard;`);
      };
     }else{
      c.transparent=true;c.depthWrite=false;
      if(m.userData.foliage){
       // A dense canopy can have many layers per pixel. Spread the fade
       // across them after the alpha test, without stippling the view.
       c.forceSinglePass=true;
       const key=m.customProgramCacheKey();
       c.customProgramCacheKey=()=>key+'-canopy-fade';
       c.onBeforeCompile=function(shader,renderer){
        m.onBeforeCompile.call(this,shader,renderer);
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
         float leafCoverage=mix(.09,1.,smoothstep(.15,1.,opacity));
         diffuseColor.a*=leafCoverage;
         #include <opaque_fragment>`);
       };
      }
     }
     // Three copies alphaTest into the light's depth material. Keep the
     // cutout fixed and apply camera opacity after testing the texture.
     if(m.alphaTest>0){
      const compile=c.onBeforeCompile,key=c.customProgramCacheKey();
      c.customProgramCacheKey=()=>key+'-view-cutout';
      c.onBeforeCompile=function(shader,renderer){
       compile.call(this,shader,renderer);
       shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
        diffuseColor.a/=max(opacity,.00001);
        #include <alphatest_fragment>
        diffuseColor.a*=opacity;`);
      };
     }
     f.copies.set(m,c);
   }
   return f.copies.get(m);
  };
  group.traverse(o=>{
   if(!o.material)return;
   // Only the camera's material changes. The sun still sees this geometry.
   f.objects.push([o,o.material]);
   o.material=Array.isArray(o.material)?o.material.map(copy):copy(o.material);
  });
 }
 const goal=blocked?minimum:1;
 f.alpha=instant?goal:f.alpha+(goal-f.alpha)*(1-Math.exp(-Math.min(dt,.08)*(blocked?12:9)));
 if(Math.abs(f.alpha-goal)<.002)f.alpha=goal;
 if(f.alpha===1){clearFade(group);return;}
 for(const [m,c] of f.copies){c.opacity=m.opacity*f.alpha;if(c.uniforms?.opacity)c.uniforms.opacity.value=c.opacity;c.color?.copy(m.color);c.emissiveIntensity=m.emissiveIntensity;}
}
export function blocksTree(s,p){if(!s.r||!s.W)return false;const distance=Math.hypot(p.x,p.z);if(distance<.1)return false;const along=(s.x*p.x+s.z*p.z)/distance;if(along<=0||along>=distance)return false;const lateral=Math.abs(s.x*p.z-s.z*p.x)/distance,radius=Math.hypot(s.W,s.D)/2;if(lateral>radius+.25)return false;const sightY=1.3+(p.y-1.3)*along/distance;return (s.y||0)+(s.H||0)>sightY&&insideFootprint(p.x*along/distance,p.z*along/distance,s,.2);}
export {TONES,SPOTS};
