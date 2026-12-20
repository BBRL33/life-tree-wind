// Articulated first-person hiker. One indexed, vertex-coloured mesh per
// moving part keeps the silhouette identical in both shadow renderers.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const TAU=Math.PI*2;
export function createWalkBody(T){
 const root=new T.Group();
 root.name='Walker';root.visible=false;
 // A small, seamlessly repeating twill texture in garment space. The
 // mip chain softens individual threads as the legs recede from the eye.
 const fabric=new Uint8Array(128*128*4);
 let seed=19;
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const thread=((x+y*3)&7)<4?17:-23;
  const value=197+thread+((seed>>>26)-31)*.93+6*Math.sin(y*Math.PI*.25);
  const k=(y*128+x)*4;
  fabric[k]=fabric[k+1]=fabric[k+2]=value;fabric[k+3]=255;
 }
 const weave=new T.DataTexture(fabric,128,128);
 weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.generateMipmaps=true;
 weave.magFilter=T.LinearFilter;weave.minFilter=T.LinearMipmapLinearFilter;weave.needsUpdate=true;
 const cloth=new T.MeshStandardMaterial({map:weave,vertexColors:true,roughness:.83,shadowSide:T.FrontSide});
 cloth.color.setScalar(1.34);
 // Leave castShadow on. A camera-invisible surface must not occlude the
 // near plane or appear in the depth used by the atmospheric passes.
 const shade=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,shadowSide:T.FrontSide});
 const parts=[];
 const coat='#41635f',hem='#263f40',trim='#718781',pants='#35404c',knees='#414e5b';
 const welt='#866140',leather='#684532',rubber='#27282a',brass='#d3a565',glove='#563e32';
 const V=(...args)=>new T.Vector3(...args);
 function part(name,parent,model,head=false){
  const pos=[],indices=[],colors=[],uv=[];
  function vertex(x,y,z,color,light=1){
   uv.push((x+.62*z)*7,(y+.23*z)*7);
   pos.push(x,y,z);colors.push(color.r*light,color.g*light,color.b*light);
  }
  // Cross sections are ordered bottom to top, in metres. The small
  // variations in width and centre give the cloth its folds and taper.
  function shell(tint,rings,n=20,wrinkle=0){
   const color=new T.Color(tint),start=pos.length/3;
   for(let j=0;j<rings.length;j++){
    const [y,w,d,z=0,x=0,shade=1]=rings[j];
    for(let i=0;i<n;i++){
     const a=i*TAU/n,fold=wrinkle*(Math.sin(a*6+j*.74)+.45*Math.sin(a*9-j));
     vertex(x+Math.sin(a)*(w+fold),y,z+Math.cos(a)*(d+fold),color,shade*(1+fold*15));
     if(!j)continue;
     const lo=start+(j-1)*n,k=lo+i,l=lo+(i+1)%n;
     indices.push(k,l,k+n,l,l+n,k+n);
    }
   }
   const end=start+(rings.length-1)*n;
   for(let i=1;i<n-1;i++)indices.push(start,start+i+1,start+i,end,end+i,end+i+1);
  }
  function detail(g,tint){
   const color=new T.Color(tint),start=pos.length/3,p=g.attributes.position;
   for(let i=0;i<p.count;i++)vertex(p.getX(i),p.getY(i),p.getZ(i),color);
   for(const i of g.index.array)indices.push(start+i);
   g.dispose();
  }
  function oval(tint,x,y,z,w,h,d,tilt=0){
   const small=w<.01&&h<.01;
   detail(new T.SphereGeometry(1,small?6:14,small?4:10).scale(w,h,d).rotateX(tilt).translate(x,y,z),tint);
  }
  function cord(tint,r,...points){
   detail(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),points.length*3,r,6,false),tint);
  }
  model(shell,oval,cord);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();
  const mesh=new T.Mesh(g,shade);mesh.name=name;
  mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
  if(!head)parts.push(mesh);
  return mesh;
 }
 const pelvis=part('Hips',root,shell=>{
  shell(pants,[[-.093,.127,.076],[-.055,.164,.106,.012],[.005,.178,.123,.01],[.078,.166,.114],[.13,.146,.098]],28,.002);
 });
 const chest=part('Field jacket',pelvis,(shell,oval,cord)=>{
  shell(coat,[[.016,.169,.124,0,0,.7],[.047,.184,.135],[.087,.177,.126],
   [.116,.172,.125,0,0,.82],[.127,.177,.132],[.169,.171,.119],[.238,.18,.123],
   [.314,.197,.134,-.006],[.384,.21,.14,-.003],[.435,.222,.127,.006],[.47,.211,.117,.012],
   [.503,.157,.095,.012],[.522,.096,.082,.009]],48,.004);
  shell(hem,[[.01,.168,.124],[.018,.176,.13],[.04,.181,.131]],32);
  shell(hem,[[.486,.127,.104,.014],[.534,.111,.094,.012],[.554,.105,.09,.016]]);
  const zip=[[0,.015,-.132],[0,.05,-.141],[0,.105,-.13],[0,.13,-.139],[0,.18,-.126],
   [0,.26,-.133],[0,.34,-.151],[0,.39,-.148],[0,.45,-.12],[0,.50,-.094]];
  cord(hem,.008,...zip);cord(brass,.002,...zip.map(([x,y,z])=>[x,y,z-.007]));
  // Piping, stitched zipper tape and a small leather pull.
  for(const s of [-1,1]){
   cord('#334d4b',.004,...zip.map(([,y,z])=>[s*.011,y,z]));
   cord(trim,.00095,...zip.map(([,y,z])=>[s*.013,y,z-.003]));
  }
  for(let j=1;j<zip.length;j++){
   const [,y,z]=zip[j-1],[,endY,endZ]=zip[j];
   for(let k=y;k<endY;k+=.006){
    const depth=z+(endZ-z)*(k-y)/(endY-y);
    oval('#aa9167',0,k,depth-.008,.004,.0018,.0015);
   }
  }
  oval(brass,0,.395,-.159,.008,.012,.005,.28);
  cord(leather,.004,[0,.395,-.163],[.003,.367,-.166],[.009,.349,-.165]);
  for(const s of [-1,1]){
   cord(hem,.008,[s*.085,.085,-.12],[s*.112,.15,-.1],[s*.138,.222,-.081]);
   cord(trim,.002,[s*.082,.085,-.125],[s*.109,.15,-.106],[s*.135,.222,-.087]);
   cord(trim,.002,[s*.014,.337,-.149],[s*.108,.34,-.125],[s*.18,.349,-.07]);
   oval(brass,s*.087,.09,-.124,.005,.013,.005);
  }
 });
 // The neck and the entire head are shadow-only even with the jacket on.
 part('Neck',chest,shell=>shell(hem,[[.465,.079,.077],[.57,.068,.065],[.63,.069,.065]]),true);
 const head=part('Head',root,(shell,oval)=>{
  shell(hem,[[-.111,.038,.048,-.045],[-.097,.055,.072,-.031],[-.055,.072,.088,-.009],
   [-.009,.083,.103],[.043,.085,.104,.005],[.082,.079,.092,.009],[.113,.055,.071,.01],[.127,.018,.023,.01]]);
  oval(hem,0,-.014,-.102,.017,.027,.021,.42);
  oval(hem,0,.067,.017,.092,.076,.108);
  for(const side of [-1,1])oval(hem,side*.081,-.016,.009,.012,.031,.02);
 },true);
 const limbs=[-1,1].map(s=>{
  const name=s>0?'Right ':'Left ';
  const arm=part(name+'sleeve',chest,(shell,oval)=>{
   shell(coat,[[-.326,.054,.055],[-.292,.063,.068],[-.267,.06,.061],[-.242,.07,.069],
    [-.19,.068,.071],[-.105,.079,.08],[-.043,.084,.088],[.007,.078,.082],[.046,.063,.07],[.073,.021,.03]],20,.0025);
   oval(hem,s*.071,-.14,.006,.009,.049,.045);
   oval(trim,s*.077,-.14,.006,.005,.041,.038);
  });
  const fore=part(name+'forearm',arm,shell=>{
   shell(coat,[[-.258,.049,.047],[-.221,.061,.057],[-.201,.055,.053],[-.184,.058,.06],
    [-.147,.056,.06],[-.076,.065,.069],[-.015,.064,.066],[.022,.058,.056],[.045,.032,.039]],20,.002);
   shell(hem,[[-.274,.047,.043],[-.264,.052,.046],[-.238,.052,.05]]);
   shell(trim,[[-.258,.053,.049],[-.252,.053,.049]]);
  });
  const hand=part(name+'glove',fore,(shell,oval,cord)=>{
   shell(glove,[[-.087,.022,.039,0,0,.75],[-.062,.027,.045],[-.029,.027,.042],[.008,.026,.032],[.024,.023,.026]]);
   oval(welt,s*.021,-.049,0,.009,.038,.038);
   for(let i=0;i<4;i++){
    const z=-.032+i*.021,y=-.124+[0,-.007,.001,.014][i];
    cord(glove,.011,[.004*s,-.072,z],[-.002*s,y+.014,z],[-.023*s,y,z],[-.037*s,y+.014,z]);
    oval(glove,-.037*s,y+.014,z,.011,.011,.011);
   }
   oval(glove,-s*.021,-.049,-.036,.019,.045,.019,.32);
   oval(glove,-s*.033,-.073,-.046,.014,.026,.014,-.25);
  });
  const thigh=part(name+'thigh',root,(shell,oval,cord)=>{
   shell(pants,[[-.471,.057,.062],[-.438,.075,.077],[-.382,.078,.078],[-.353,.079,.087],
    [-.325,.077,.081],[-.26,.084,.095],[-.15,.091,.105],[-.053,.092,.112],[.045,.083,.089]],24,.002);
   oval(knees,s*.076,-.201,.005,.023,.09,.082);
   cord(hem,.003,[s*.087,-.166,-.064],[s*.101,-.171,0],[s*.088,-.166,.065]);
  });
  const shin=part(name+'shin',root,(shell,oval)=>{
   shell(pants,[[-.409,.05,.06],[-.357,.062,.067],[-.342,.067,.07],[-.316,.062,.067],
    [-.274,.064,.069,.009],[-.165,.075,.085,.018],[-.09,.074,.078,.011],[-.049,.069,.07],
    [-.025,.076,.079],[.012,.074,.076],[.044,.061,.064]],22,.002);
   oval(knees,0,-.016,-.045,.07,.087,.04);
  });
  const boot=part(name+'walking boot',root,(shell,oval,cord)=>{
   shell(rubber,[[-.091,.061,.126,-.062],[-.083,.067,.137,-.062],[-.065,.069,.142,-.063],[-.059,.067,.14,-.063]],26);
   shell(welt,[[-.063,.069,.142,-.063],[-.052,.068,.14,-.062]],26);
   shell(leather,[[-.054,.067,.139,-.062],[-.032,.066,.136,-.060],[-.01,.062,.116,-.047],
    [.013,.057,.093,-.024],[.039,.056,.071,-.005],[.075,.058,.064],[.105,.056,.061]],26);
   shell(rubber,[[.083,.059,.066],[.099,.061,.068],[.113,.059,.065]],22);
   oval('#503b30',0,-.035,-.148,.054,.026,.05);
   for(let i=0;i<4;i++){
    const z=-.143+i*.019,y=-.006+i*.014;
    for(const a of [-1,1])cord('#c7aa7a',.0027,[a*.032,y,z],[0,y+.012,z+.002],[-a*.032,y+.01,z+.018]);
   }
  });
  arm.position.set(s*.209,.42,0);fore.position.y=-.304;hand.position.y=-.267;
  return {s,arm,fore,hand,thigh,shin,boot};
 });
 const stroke=new T.Quaternion(),inverse=new T.Quaternion(),sweep=new T.Euler();
 const down=V(0,-1,0),axis=V(),pole=V(),hip=V(),ankle=V(),knee=V();
 // Two-bone solve with an outward knee pole. Keep the ankle planted
 // through compression, including the crouch after a landing.
 function segment(mesh,a,b,len){
  mesh.position.copy(a);
  axis.subVectors(b,a);
  mesh.scale.y=axis.length()/len;
  mesh.quaternion.setFromUnitVectors(down,axis.normalize());
 }
 function solve(leg){
  const upper=.444,lower=.433;
  axis.subVectors(ankle,hip);
  const dist=Math.max(.01,axis.length());axis.divideScalar(dist);
  pole.set(leg.s*.12,0,-1);
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const along=(upper*upper-lower*lower+dist*dist)/(2*dist);
  knee.copy(hip).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)));
  segment(leg.thigh,hip,knee,upper);
  segment(leg.shin,knee,ankle,lower);
  leg.boot.position.copy(ankle);
 }
 let shown=false,hipYaw,torsoYaw,turning,backpedal,phase,pivotPhase,time,strokePhase,speed,travelX,travelZ,pivot,air,swim,catchTime,fall;
 function show(value){
  if(shown===value)return;
  shown=value;
  for(const mesh of parts)mesh.material=shown?cloth:shade;
 }
 function pose({dt,x,z,feet,eye,yaw,pitch,dx,dz,vy,grounded,depth,footing,travelPhase}){
  if(!dt){
   root.visible=true;hipYaw=torsoYaw=yaw;turning=backpedal=false;pivotPhase=0;
   time=phase=strokePhase=speed=travelX=pivot=air=fall=0;travelZ=-1;catchTime=1;
   swim=smooth((depth-.65)/.36);
  }
  const damp=rate=>1-Math.exp(-dt*rate);
  time+=dt;
  // The neck turns freely until its limit, then the shoulders and hips
  // finish a short pivot. Hysteresis keeps the feet quiet during a glance.
  const before=hipYaw,look=wrap(yaw-torsoYaw),limit=1.15;
  const distance=Math.hypot(dx,dz),pace=distance/Math.max(.001,dt);
  speed+=(pace-speed)*damp(12);
  // Lead with the hips along actual travel, including a slide around an
  // obstacle. Backpedal when the path is behind the eyes. A sidestep
  // turns the pelvis farther than the shoulders to spare the neck.
  let desiredHip;
  if(grounded&&pace>.18){
   turning=false;
   let heading=wrap(Math.atan2(-dx,-dz)-yaw);
   // Hold the current gait near the lateral/backward boundary. This
   // prevents the legs flipping when a wall deflects a diagonal step.
   backpedal=Math.abs(heading)>(backpedal?1.84:2.02);
   if(backpedal)heading=wrap(heading+Math.PI);
   desiredHip=yaw+heading;
   const shoulders=yaw+clamp(heading,-1.02,1.02);
   torsoYaw+=wrap(shoulders-torsoYaw)*damp(10);
   const offset=wrap(yaw-torsoYaw);
   torsoYaw+=offset-clamp(offset,-limit,limit);
  }else if(Math.abs(look)>limit)turning=true;
  if(turning){
   const rest=Math.sign(look)*.40;
   torsoYaw+=look-clamp(look,-limit,limit);
   const gap=wrap(yaw-torsoYaw);
   if(Math.abs(gap)<=.43)turning=false;
   else torsoYaw+=(gap-rest)*damp(10);
  }
  hipYaw+=wrap((desiredHip??torsoYaw)-hipYaw)*damp(11);
  const twist=wrap(torsoYaw-hipYaw);
  hipYaw+=twist-clamp(twist,-.62,.62);
  const turn=Math.abs(hipYaw-before);
  pivot+=(Math.min(1,turn/Math.max(.001,dt*2.2))-pivot)*damp(16);
  root.position.set(x,feet,z);root.rotation.y=hipYaw;
  const cs=Math.cos(hipYaw),sn=Math.sin(hipYaw);

  if(distance>1e-6){
   const blend=damp(20);
   travelX+=((dx*cs-dz*sn)/distance-travelX)*blend;
   travelZ+=((dx*sn+dz*cs)/distance-travelZ)*blend;
  }
  const moving=smooth(speed/1.2),run=smooth((speed-3.28)/2.56);
  const wet=smooth(depth/.56);
  strokePhase+=dt*(2.3+2*moving);
  swim+=(smooth((depth-.65)/.36)-swim)*damp(8);
  air+=((grounded?0:1)-air)*damp(21);
  if(!grounded)fall=Math.max(fall,-vy);
  else if(fall>0){catchTime=0;fall=-Math.min(1.4,fall/4.35);}
  catchTime+=dt;
  const compress=Math.max(0,-fall)*Math.sin(Math.min(Math.PI,catchTime*13))*Math.exp(-5*catchTime);
  // At full speed, 1.8 walking steps/s or 2.77 running steps/s.
  const stride=1.82+.29*clamp((speed-3.28)/2.56,0,1);
  phase=travelPhase??(phase+distance*Math.PI/stride*(1-air)*(1-swim))%TAU;
  pivotPhase=(pivotPhase+turn*2.82)%TAU;
  const swing=Math.cos(phase+.34*run),step=Math.sin(phase+.45*run);
  // Weight transfers between planted feet at a walk. In a run the
  // pelvis drops on loading and rises on push-off before the flight.
  const loading=Math.cos(2*phase-.32-1.4*run);
  const gait=moving*(1-air)*(1-swim),breathe=Math.sin(time*1.85);
  const downLook=smooth((-pitch-.42)/.92);
  const crouch=Math.max(.11*compress,clamp(1.62+feet-eye,0,.115));
  const idle=(1-moving)*(1-air)*(1-swim)*(1-pivot);
  const shift=idle*(.013*Math.sin(.97*time)+.004*Math.sin(1.63*time));
  const hipY=.948-crouch-gait*(.049+.019*run+(.022+.021*run)*loading)-.142*swim+.003*breathe*idle;
  // Allow room for the chin when looking down. The eyes lead the
  // shoulders by a little more as the spine leans into a run.
  const stanceZ=.142+(.043+.08*run)*gait+.18*swim;
  const back=stanceZ+.097*downLook;
  const sway=(.028-.012*run)*gait*step+.012*pivot*Math.sin(pivotPhase)+shift;
  pelvis.position.set(sway,hipY,back);
  const lean=-.014*downLook+(.074+.14*run)*travelZ*gait-.09*compress-.5*swim;
  chest.rotation.set(lean+.009*idle*breathe,wrap(torsoYaw-hipYaw)-.109*swing*gait*travelZ+.016*idle*Math.sin(time*.81),-sway*.91,'YXZ');
  chest.scale.set(1+.005*breathe,1+.004*breathe,1+.012*breathe);
  const face=wrap(yaw-hipYaw);
  head.rotation.set(clamp(pitch,-1.16,1.06),face,0,'YXZ');
  // Keep the skull above the moving neckline, independently of the lens.
  const nod=Math.sin(head.rotation.x)*.065;
  head.position.set(sway+Math.sin(face)*nod,hipY+.666+.006*breathe-.055*swim-.028*downLook,
   back+Math.sin(lean)*.56-.034+Math.cos(face)*nod);
  if(swim>.001)inverse.copy(chest.quaternion).invert();
  for(const l of limbs){
   const {s,arm,fore,hand,boot}=l;
   const t=(phase/TAU+(s<0?.5:0))%1;
   const stance=.535-.235*run;
   const u=clamp((t-stance)/(1-stance),0,1);
   const raised=Math.sin(Math.PI*u);
   const shuffle=Math.max(0,s*Math.sin(pivotPhase))*pivot*(1-moving);
   const reach=(t<stance?1-2*t/stance:2*smooth(u)-1)*(.37+.085*run)*gait;
   const beat=s*swing;
   const jumping=clamp(vy/4.35,-1,1);
   const spread=.106+(sway-shift)*s*.25+.023*air+.05*swim;
   const sideStep=s*Math.max(-.034,s*travelX*reach*.55);
   const kneeLift=air*(.14+.055*s*jumping);
   const kick=run*gait*raised*(1-u)*Math.max(0,-travelZ);
   const forward=reach*travelZ+air*(s*.12+.033)-.033+s*.021+.16*kick;
   hip.set(s*.096+sway,hipY,back);
   ankle.set(s*spread+sideStep,0,stanceZ+forward+.4*swim);
   const floor=footing(x+ankle.x*cs+ankle.z*sn,z-ankle.x*sn+ankle.z*cs)-feet;
   const stepUp=raised*(.106+.106*run+.086*wet)*gait+.056*shuffle+.22*kick;
   ankle.y=.092+floor+stepUp+kneeLift+swim*(.26+.11*s*Math.sin(time*5.4));
   // Don't stretch a leg reaching down a bank. Roll onto the toe first.
   const span=Math.hypot(ankle.x-hip.x,ankle.z-hip.z);
   const heel=Math.max(0,hipY-Math.sqrt(Math.max(.04,.884**2-span**2))-ankle.y);
   ankle.y+=heel;
   solve(l);
   const roll=clamp(heel*4,0,.65);
   boot.rotation.set(-roll-.74*kick-.32*raised*gait*Math.cos(u*Math.PI)-.34*air-.67*swim,
    -s*.096-travelX*.2*gait,0,'YXZ');
   // Opposite arm and leg swing. Tuck elbows for running, brace on
   // impact and scull outward with both hands in deep water.
   const pump=beat*gait*(.53+.34*run)*(-travelZ+.34*travelX);
   const shoulder=-.058-pump-.36*run*gait+.18*air+.16*compress+idle*.025*Math.sin(time*1.25+s);
   const outward=.103+.012*breathe+.045*gait+.37*air+.18*compress;
   arm.rotation.set(shoulder,-s*(.07+.2*swim),s*outward,'ZXY');
   fore.rotation.set(.238+gait*(.42+.64*run-.17*beat)+air*(.36+.16*jumping)+.33*swim,0,-s*.079);
   hand.rotation.set(.026+.09*pump-.21*swim,s*.12,-s*.06);
   if(swim>.001){
    // Tread in place, then reach forward, sweep out and pull the
    // hands back underneath the water. Keep shoulders below the lens.
    const extension=.5+.5*Math.sin(strokePhase),pull=Math.cos(strokePhase);
    const sweepAngle=.95-.8*extension+.23*pull+.28*(1-moving);
    sweep.set(1.19+.12*pull,-s*sweepAngle,0,'YXZ');
    stroke.setFromEuler(sweep).premultiply(inverse);
    arm.quaternion.slerp(stroke,swim);
    stroke.setFromEuler(sweep.set(.29+.14*pull,0,-s*(.35+(1-extension)*1.19),'XYZ'));
    fore.quaternion.slerp(stroke,swim);
    stroke.setFromEuler(sweep.set(-.13-.24*pull,-s*.94,-s*.09));
    hand.quaternion.slerp(stroke,swim);
   }
  }
 }
 return {root,show,pose,exit(){root.visible=false;}};
}
