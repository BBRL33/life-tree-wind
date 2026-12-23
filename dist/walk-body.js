// First-person hiker. Rigid boots and limbs follow a joint hierarchy.
 // The flexible jacket is skinned once for both graphics backends.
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
 const bones=[],upper=.444,lower=.433;
 function bone(parent,name,x=0,y=0,z=0){
  const b=new T.Bone();b.name=name;b.position.set(x,y,z);
  parent.add(b);bones.push(b);return b;
 }
 const pelvis=bone(root,'Pelvis'),lumbar=bone(pelvis,'Lumbar',0,.075);
 const spine=bone(lumbar,'Spine',0,.16),chest=bone(spine,'Chest',0,.145);
 const neck=bone(chest,'Neck joint',0,.13),head=bone(neck,'Head joint',0,.153,-.03);
 part('Hips',pelvis,shell=>{
  shell(pants,[[-.093,.127,.076],[-.055,.164,.106,.012],[.005,.178,.123,.01],[.078,.166,.114],[.13,.146,.098]],28,.002);
 });
 const jacket=part('Field jacket',pelvis,(shell,oval,cord)=>{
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
 part('Neck',neck,shell=>shell(hem,[[-.046,.079,.077],[.06,.068,.065],[.122,.069,.065]]),true);
 part('Head',head,(shell,oval)=>{
  shell(hem,[[-.111,.038,.048,-.045],[-.097,.055,.072,-.031],[-.055,.072,.088,-.009],
   [-.009,.083,.103],[.043,.085,.104,.005],[.082,.079,.092,.009],[.113,.055,.071,.01],[.127,.018,.023,.01]]);
  oval(hem,0,-.014,-.102,.017,.027,.021,.42);
  oval(hem,0,.067,.017,.092,.076,.108);
  for(const side of [-1,1])oval(hem,side*.081,-.016,.009,.012,.031,.02);
 },true);
 const limbs=[-1,1].map(s=>{
  const name=s>0?'Right ':'Left ';
  const clavicle=bone(chest,name+'clavicle',s*.075,.04);
  const arm=bone(clavicle,name+'shoulder',s*.134),fore=bone(arm,name+'elbow',0,-.304);
  const hand=bone(fore,name+'wrist',0,-.267);
  const thigh=bone(pelvis,name+'hip',s*.096),shin=bone(thigh,name+'knee',0,-upper);
  const boot=bone(shin,name+'ankle',0,-lower);
  part(name+'sleeve',arm,(shell,oval)=>{
   shell(coat,[[-.326,.054,.055],[-.292,.063,.068],[-.267,.06,.061],[-.242,.07,.069],
    [-.19,.068,.071],[-.105,.079,.08],[-.043,.084,.088],[.007,.078,.082],[.046,.063,.07],[.073,.021,.03]],20,.0025);
   oval(hem,s*.071,-.14,.006,.009,.049,.045);
   oval(trim,s*.077,-.14,.006,.005,.041,.038);
  });
  part(name+'forearm',fore,shell=>{
   shell(coat,[[-.258,.049,.047],[-.221,.061,.057],[-.201,.055,.053],[-.184,.058,.06],
    [-.147,.056,.06],[-.076,.065,.069],[-.015,.064,.066],[.022,.058,.056],[.045,.032,.039]],20,.002);
   shell(hem,[[-.274,.047,.043],[-.264,.052,.046],[-.238,.052,.05]]);
   shell(trim,[[-.258,.053,.049],[-.252,.053,.049]]);
  });
  part(name+'glove',hand,(shell,oval,cord)=>{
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
  part(name+'thigh',thigh,(shell,oval,cord)=>{
   shell(pants,[[-.471,.057,.062],[-.438,.075,.077],[-.382,.078,.078],[-.353,.079,.087],
    [-.325,.077,.081],[-.26,.084,.095],[-.15,.091,.105],[-.053,.092,.112],[.045,.083,.089]],24,.002);
   oval(knees,s*.076,-.201,.005,.023,.09,.082);
   cord(hem,.003,[s*.087,-.166,-.064],[s*.101,-.171,0],[s*.088,-.166,.065]);
  });
  part(name+'shin',shin,(shell,oval)=>{
   shell(pants,[[-.409,.05,.06],[-.357,.062,.067],[-.342,.067,.07],[-.316,.062,.067],
    [-.274,.064,.069,.009],[-.165,.075,.085,.018],[-.09,.074,.078,.011],[-.049,.069,.07],
    [-.025,.076,.079],[.012,.074,.076],[.044,.061,.064]],22,.002);
   oval(knees,0,-.016,-.045,.07,.087,.04);
  });
  part(name+'walking boot',boot,(shell,oval,cord)=>{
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
  return {s,clavicle,arm,fore,hand,thigh,shin,boot,plant:V(),release:V()};
 });
 // Skin the continuous jacket, including its zipper, to the spine. The
 // custom WebGPU stage and Three's shadow pass read the same vertex data.
 root.updateMatrixWorld(true);
 const skeleton=new T.Skeleton(bones);
 const joints=[pelvis,lumbar,spine,chest];
 const jointsBind=joints.map(b=>skeleton.boneInverses[bones.indexOf(b)]);
 const palette=joints.map(()=>new T.Matrix4()),local=new T.Matrix4();
 const {position,normal}=jacket.geometry.attributes;
 const rest=position.array.slice(),normals=normal.array.slice();
 const weights=new Float32Array(position.count),jointIndex=new Uint8Array(position.count);
 for(let i=0;i<position.count;i++){
  const y=position.getY(i);
  const j=y<.145?0:y<.315?1:2;
  jointIndex[i]=j;
  weights[i]=smooth((y-[.03,.145,.315][j])/[.115,.17,.123][j]);
 }
 position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage);
 jacket.frustumCulled=false;
 const point=V(),alt=V(),norm=V();
 function dress(){
  chest.updateWorldMatrix(true,false);
  local.copy(pelvis.matrixWorld).invert();
  for(let i=0;i<joints.length;i++){
   palette[i].multiplyMatrices(local,joints[i].matrixWorld).multiply(jointsBind[i]);
  }
  for(let i=0,k=0;i<weights.length;i++,k+=3){
   const a=palette[jointIndex[i]],b=palette[jointIndex[i]+1],w=weights[i];
   point.fromArray(rest,k).applyMatrix4(a).lerp(alt.fromArray(rest,k).applyMatrix4(b),w);
   norm.fromArray(normals,k).transformDirection(a).lerp(alt.fromArray(normals,k).transformDirection(b),w).normalize();
   position.setXYZ(i,point.x,point.y,point.z);normal.setXYZ(i,norm.x,norm.y,norm.z);
  }
  position.needsUpdate=normal.needsUpdate=true;
 }
 const stroke=new T.Quaternion(),inverse=new T.Quaternion(),sweep=new T.Euler();
 const axis=V(),pole=V(),hip=V(),ankle=V(),knee=V();
 const upperQ=new T.Quaternion(),lowerQ=new T.Quaternion(),torsoQ=new T.Quaternion(),headQ=new T.Quaternion();
 const basis=new T.Matrix4(),right=V(),up=V(),backward=V();
 // Both leg bones bend in the plane through the hip, knee and ankle.
 // Convert the solved directions to joint-local rotations. Their lengths
 // stay constant through steps, jumps and knee compression.
 function orient(q,from,to){
  up.subVectors(from,to).normalize();
  backward.crossVectors(right,up).normalize();
  q.setFromRotationMatrix(basis.makeBasis(right,up,backward));
 }
 function solve(leg){
  axis.subVectors(ankle,hip);
  const dist=clamp(axis.length(),.16,upper+lower-.0005);
  axis.normalize();
  ankle.copy(hip).addScaledVector(axis,dist);
  pole.set(leg.s*.10,0,-1);
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  right.crossVectors(axis,pole).normalize();
  const along=(upper*upper-lower*lower+dist*dist)/(2*dist);
  knee.copy(hip).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)));
  orient(upperQ,hip,knee);orient(lowerQ,knee,ankle);
  leg.thigh.quaternion.copy(pelvis.quaternion).invert().multiply(upperQ);
  leg.shin.quaternion.copy(upperQ).invert().multiply(lowerQ);
  leg.boot.quaternion.premultiply(lowerQ.invert());
 }
 let lead,flight,airStride,impulse,drop,steer,turnLean,braking,turnFoot,turnTime,settle;
 let shown=false,hipYaw,torsoYaw,turning,backpedal,phase,pivotPhase,time,strokePhase,speed,travelX,travelZ,pivot,air,swim,catchTime,fall;
 function show(value){
  if(shown===value)return;
  shown=value;
  for(const mesh of parts)mesh.material=shown?cloth:shade;
 }
 function pose({dt,x,z,feet,eye,yaw,pitch,dx,dz,vy,grounded,depth,footing,travelPhase,
  pace,effort=0,ice=false,turnSpeed=0,
  clearance=Infinity,launched=vy>0,touchdown=0,jumpSpeed=6.4}){
  if(!dt){
   root.visible=true;hipYaw=torsoYaw=yaw;turning=backpedal=false;pivotPhase=0;
   time=phase=strokePhase=speed=travelX=pivot=air=fall=0;travelZ=-1;catchTime=1;
   lead=1;flight=airStride=impulse=drop=0;
   steer=turnLean=braking=turnTime=0;turnFoot=null;
   for(const l of limbs){
    l.locked=false;l.release.set(0,0,0);l.lastPhase=1;l.angle=0;
    l.floor=feet;l.grade=0;l.anchorYaw=l.restYaw=yaw;l.shuffle=0;
   }
   swim=smooth((depth-.65)/.36);
  }
  const damp=rate=>1-Math.exp(-dt*rate);
  time+=dt;
  // The neck turns freely until its limit, then the shoulders and hips
  // finish a short pivot. Hysteresis keeps the feet quiet during a glance.
  const before=hipYaw,look=wrap(yaw-torsoYaw),limit=1.15;
  const distance=Math.hypot(dx,dz),actual=distance/Math.max(.001,dt);
  speed=pace??speed+(actual-speed)*damp(17);
  // Lead with the hips along actual travel, including a slide around an
  // obstacle. Backpedal when the path is behind the eyes. A sidestep
  // turns the pelvis farther than the shoulders to spare the neck.
  let desiredHip;
  if(grounded&&actual>.18&&(!ice||speed>.2)){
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
  // Fast mouse turns can exceed what the neck and trunk can absorb in
  // one frame. The gaze stays immediate while the body catches up.
  const rate=actual>.18?8.4:5.1;
  const delta=clamp(wrap(hipYaw-before),-dt*rate,dt*rate),turn=Math.abs(delta);
  hipYaw=before+delta;
  torsoYaw=hipYaw+clamp(wrap(torsoYaw-hipYaw),-.76,.76);
  steer+=(clamp(turnSpeed*.095,-1,1)-steer)*damp(11);
  turnLean+=(clamp(delta/Math.max(.001,dt)*speed*.015,-.16,.16)-turnLean)*damp(9);
  braking+=(effort-braking)*damp(13);
  pivot+=(Math.min(1,turn/Math.max(.001,dt*2.2))-pivot)*damp(16);
  root.position.set(x,feet,z);root.rotation.y=hipYaw;
  const cs=Math.cos(hipYaw),sn=Math.sin(hipYaw);
  // One foot takes the weight while the other steps around to the new
  // heading. Keep the supporting boot's world orientation through the turn.
  if(speed>.19||!grounded||ice||depth>.45){
   turnFoot=null;
   for(const l of limbs){l.restYaw=hipYaw;l.shuffle=0;}
  }else{
   if(!turnFoot){
    const goal=turning?yaw-Math.sign(look)*.4:hipYaw;
    let best=.09;
    for(const l of limbs){
     const diff=wrap(goal-l.restYaw),ready=Math.abs(diff);
     const score=ready+(l.s*diff<0?.035:0);
     if(ready>.07&&score>best){turnFoot=l;best=score;}
    }
    if(turnFoot){
     turnTime=0;turnFoot.from=turnFoot.restYaw;
     turnFoot.by=clamp(wrap(goal-turnFoot.from),-1.13,1.13);
    }
   }
   if(turnFoot){
    turnTime=Math.min(1,turnTime+dt/.169);
    turnFoot.restYaw=turnFoot.from+smooth(turnTime)*turnFoot.by;
    turnFoot.shuffle=Math.sin(Math.PI*turnTime)*Math.min(1,Math.abs(turnFoot.by)*2);
    if(turnTime===1){turnFoot.shuffle=0;turnFoot=null;}
   }
  }

  if(distance>1e-6){
   const blend=damp(20);
   travelX+=((dx*cs-dz*sn)/distance-travelX)*blend;
   travelZ+=((dx*sn+dz*cs)/distance-travelZ)*blend;
  }
  const moving=smooth(speed/.83),run=smooth((speed-1.84)/1.44),sprint=smooth((speed-3.28)/2.56);
  const wet=smooth(depth/.56);
  strokePhase+=dt*(2.3+2*moving);
  swim+=(smooth((depth-.65)/.36)-swim)*damp(8);
  // Keep the leading leg from the last step for the whole jump. A fall
  // off a ledge has no push-off. Prepare the feet early over a high shelf.
  if(!grounded){
   if(!flight){
    lead=Math.cos(phase+.34*run)>=0?1:-1;
    airStride=moving;impulse=launched?1:0;drop=0;
   }
   flight+=dt;drop=Math.max(drop,-vy);
  }else{
   if(flight||touchdown){
    catchTime=0;fall=clamp(Math.max(drop,touchdown)/jumpSpeed,0,1.35)*(1-.67*swim);
   }
   flight=0;
  }
  air+=((grounded?0:1)-air)*damp(grounded?25:19);
  const rise=clamp(vy/jumpSpeed,0,1);
  const extension=grounded?1:Math.max(smooth(-vy/(jumpSpeed*.93)),vy<=0?1-smooth(clearance/.49):0);
  const tuck=air*impulse*(1-extension)*(.5+.5*smooth(flight/.19));
  const brace=air*(.7*extension+.3*(1-impulse));
  catchTime+=dt;
  const compress=fall*Math.sin(Math.min(Math.PI,catchTime*10.3))*Math.exp(-4.8*catchTime);
  // The controller advances half a cycle per measured step. Shorten
  // stance as the stride grows, leaving a flight interval when running.
  const stride=.395+.25*speed;
  phase=travelPhase??(phase+distance*Math.PI/stride*(1-air)*(1-swim))%TAU;
  pivotPhase=(pivotPhase+turn*2.82)%TAU;
  const swing=Math.cos(phase+.27*run),step=Math.sin(phase+.45*run);
  // Weight transfers between planted feet at a walk. In a run the
  // pelvis drops on loading and rises on push-off before the flight.
  const loading=Math.cos(2*phase-.46-1.14*run);
  const gait=moving*(1-air)*(1-swim),breathe=Math.sin(time*1.85);
  const downLook=smooth((-pitch-.42)/.92);
  const advancing=gait*Math.max(0,-travelZ)*smooth(speed/1.78);
  // Loading already flexes the knee. Don't count the same motion again
  // as a crouch when the eye dips with each footfall.
  const crouch=Math.max(.177*compress,clamp(1.62+feet-eye-.03*advancing,0,.115))+.027*Math.abs(braking);
  const idle=(1-moving)*(1-air)*(1-swim)*(1-pivot);
  const shift=idle*(.013*Math.sin(.97*time)+.004*Math.sin(1.63*time));
  // Settle the pelvis toward the lower ankle on a bank. This leaves
  // enough knee flexion to keep both soles flat while looking around.
  let low=feet;
  if(idle>.02)for(const {s} of limbs){
   const a=s*.106,b=.109+s*.021;
   low=Math.min(low,footing(x+a*cs+b*sn,z-a*sn+b*cs)??feet);
  }
  const sink=idle*clamp(feet-low-.006,0,.115);
  settle=dt?settle+(sink-settle)*damp(14):sink;
  const hipY=.948-crouch-settle-gait*(.064+.016*run+(.033+.022*run)*loading)-.142*swim+.003*breathe*idle;
  // The eyes lead the hips in forward travel. Keep the *whole* stride
  // under that moving pelvis, independent of where the player looks.
  // At rest leave room to look down past the front of the jacket.
  const stanceZ=.142+(.043+.08*run)*gait+(.074+.016*run+.025*sprint)*advancing+.18*swim+.04*tuck;
  const back=stanceZ+(.097-.079*advancing)*downLook;
  const sway=(.028-.012*run)*gait*step+.012*pivot*Math.sin(pivotPhase)+shift;
  const face=clamp(wrap(yaw-hipYaw),-1.63,1.63);
  pelvis.position.set(sway+.092*downLook*Math.sin(face),hipY,back);
  const drive=tuck*lead*(.24+.76*airStride);
  const hinge=(.105+.062*run+.033*sprint+(.064+.084*run)*downLook)*advancing;
  const lean=-.014*downLook-hinge+(.066+.087*run+.061*sprint)*travelZ*gait-.25*compress-.5*swim
   -(.12+.10*airStride)*tuck-.055*brace-.109*braking;
  pelvis.rotation.set(-.76*hinge-.062*compress-.044*tuck,-.088*gait*swing-.079*drive,-sway*.84+.27*turnLean,'YXZ');
  // Distribute the twist up the spine. The shoulders counter the pelvis
  // and the neck absorbs part of the remaining turn toward the camera.
  torsoQ.setFromEuler(sweep.set(lean+.009*idle*breathe,
   wrap(torsoYaw-hipYaw)-.113*swing*gait*travelZ+.016*idle*Math.sin(time*.81)+.17*drive+.042*steer,
   sway*.68+.046*drive+turnLean,'YXZ'));
  inverse.copy(pelvis.quaternion).invert().multiply(torsoQ);
  lumbar.quaternion.identity().slerp(inverse,.34+.16*advancing);
  spine.quaternion.identity().slerp(inverse,.38-.08*advancing);
  chest.quaternion.identity().slerp(inverse,.28-.08*advancing);
  chest.position.y=.145+.0035*breathe;
  headQ.setFromEuler(sweep.set(clamp(pitch,-1.16,1.06),
   wrap(torsoYaw-hipYaw)+clamp(wrap(yaw-torsoYaw),-limit,limit),0,'YXZ'));
  inverse.copy(torsoQ).invert().multiply(headQ);
  neck.quaternion.identity().slerp(inverse,.46);
  head.quaternion.identity().slerp(inverse,.54);
  if(swim>.001)inverse.copy(torsoQ).invert();
  const stance=Math.min(.594,(.45-(.021+.022*run)*advancing)/stride);
  const sweepLength=2*stance*stride;
  const swingRate=advancing*Math.min(1.15,(1-stance)/stance);
  // The opposite arm reaches forward with the rising knee, before
  // heel strike. Let the forearm follow the shoulder through the swing.
  const armPhase=phase-.12+.23*run+(.26+.49*run)*advancing;
  for(const l of limbs){
   const {s,arm,fore,hand,boot}=l;
   const t=(phase/TAU+(s<0?.5:0))%1;
   const u=clamp((t-stance)/(1-stance),0,1);
   const raised=Math.sin(Math.PI*u),load=clamp(t/stance,0,1);
   const shuffle=l.shuffle;
   // Land closer to the hips. A Hermite swing lets the boot start to
   // sweep back before contact, then it tracks the ground at full speed.
   const recovery=smooth(u)+swingRate*u*(1-u)*(2*u-1);
   const reach=(.425-.025*run*advancing-(t<stance?load:1-recovery))*sweepLength*gait;
   const front=s*lead;
   const spread=.106+(sway-shift)*s*.25+.023*air+.05*swim;
   const sideStep=s*Math.max(-.034,s*travelX*reach*.55);
   const kneeLift=tuck*(.254+.066*airStride+front*(.034+.063*rise))+.045*air*(1-extension);
   const kick=run*gait*raised*(1-u)*Math.max(0,-travelZ);
   const forward=reach*travelZ+(-.033+s*.021)*(1-advancing)+.19*kick
    +tuck*(.088-front*(.105+.156*airStride))-.081*front*brace;
   hip.copy(l.thigh.position).applyQuaternion(pelvis.quaternion).add(pelvis.position);
   ankle.set(s*spread+sideStep,0,stanceZ+forward+.4*swim);
   // Lock in world axes, relative to the moving root. Subtract only real
   // displacement, so a ride transports both boots with the platform.
   const stanceAngle=wrap(l.restYaw-hipYaw);
   const snFoot=Math.sin(l.restYaw),csFoot=Math.cos(l.restYaw);
   const ax=ankle.x*csFoot+ankle.z*snFoot,az=-ankle.x*snFoot+ankle.z*csFoot;
   const toeYaw=-s*.075-travelX*.17*gait+stanceAngle;
   const contact=t<stance&&grounded&&air<.24&&swim<.12&&!ice&&speed>.52;
   if(l.locked){
    l.plant.x-=dx;l.plant.z-=dz;
    l.release.set(l.plant.x-ax,0,l.plant.z-az);
    l.angle=wrap(l.anchorYaw-hipYaw-toeYaw);
   }
   if(!contact||t<l.lastPhase||l.release.lengthSq()>.045||Math.abs(l.angle)>.68){
    // Let a planted boot go on a sharp pivot or reversal. Keep the
    // residual offset for the first part of the swing to avoid popping.
    l.locked=false;
   }else if(!l.locked&&load<.45){
    l.plant.set(ax+l.release.x,0,az+l.release.z);
    l.anchorYaw=hipYaw+toeYaw+l.angle;
    l.locked=true;
   }
   l.lastPhase=t;
   if(!l.locked){
    const decay=Math.exp(-dt*(grounded?24:32));
    l.release.multiplyScalar(decay);l.angle*=decay;
   }
   let wx=ax+l.release.x,wz=az+l.release.z;
   // A sole spans the heel and ball of the foot. Slope samples use the
   // boot's direction, independent of the direction of the camera.
   const toe=toeYaw+l.angle,fx=-Math.sin(hipYaw+toe),fz=-Math.cos(hipYaw+toe);
   let frontY=footing(x+wx+.174*fx,z+wz+.174*fz);
   let rearY=footing(x+wx-.057*fx,z+wz-.057*fz);
   // Shorten a blocked step toward the centre of the clear capsule.
   // Keep the correction on the leg, never apply it to the camera.
   for(let i=0;i<5&&(frontY===null||rearY===null);i++){
    wx*=.69;wz*=.69;
    frontY=footing(x+wx+.174*fx,z+wz+.174*fz);
    rearY=footing(x+wx-.057*fx,z+wz-.057*fz);
   }
   frontY??=feet;rearY??=feet;
   ankle.x=wx*cs-wz*sn;ankle.z=wx*sn+wz*cs;
   // A high lip across the sole is a step. Support the boot on its top.
   const riser=Math.abs(frontY-rearY)>.105;
   const slope=riser?0:Math.atan2(frontY-rearY,.231);
   const surface=Math.max(rearY+.057*Math.tan(slope),frontY-.174*Math.tan(slope));
   if(!dt||!grounded||touchdown){l.floor=surface;l.grade=slope;}
   else{
    l.floor+=(surface-l.floor)*damp(surface>l.floor?42:23);
    l.grade+=(slope-l.grade)*damp(22);
   }
   const floor=clamp(Math.max(surface,l.floor)-feet,-.18,.29);
   // Rock forward from heel strike to toe-off. In swing, fold the
   // lower leg under the hip and bring the toes back up before contact.
   const heelStrike=.16-.095*run,toeOff=.49+.28*run;
   const rocker=t<stance?heelStrike*(1-smooth(load/.22))-toeOff*smooth((load-.66)/.34):
    -toeOff+(heelStrike+toeOff)*smooth((u-.19)/.69);
   const pitchFoot=rocker*gait*(-travelZ)-.44*kick;
   const pivotZ=pitchFoot>0?.057:-.174;
   const along=pivotZ*(1-Math.cos(pitchFoot))+.091*Math.sin(pitchFoot);
   ankle.z+=along*Math.cos(toe);ankle.x+=along*Math.sin(toe);
   const sole=.092*Math.cos(pitchFoot)+pivotZ*Math.sin(pitchFoot);
   const stepUp=raised*(.073+.065*run+.066*wet)*gait*(1-.58*run*advancing*u)+.076*shuffle+(.21+.12*sprint)*kick;
   ankle.y=sole+floor+stepUp+kneeLift+swim*(.26+.11*s*Math.sin(time*5.4));
   // Don't stretch a leg reaching down a bank. Roll onto the toe first.
   const span=Math.hypot(ankle.x-hip.x,ankle.z-hip.z);
   const heel=Math.max(0,hip.y-Math.sqrt(Math.max(.04,(upper+lower-.001)**2-span**2))-ankle.y);
   ankle.y+=heel;
   const roll=clamp(heel*4,0,.65);
   boot.rotation.set(l.grade+pitchFoot-roll
    -tuck*(.48-.33*front)-.12*brace-.67*swim,toe,0,'YXZ');
   solve(l);
   // Opposite arm and leg swing. Tuck elbows for running, brace on
   // impact and scull outward with both hands in deep water.
   const pump=s*Math.cos(armPhase)*gait*(.39+.24*run+.19*sprint)*(-travelZ+.34*travelX);
   const lift=tuck*(.63-.34*airStride-.67*front*airStride);
   const shoulder=-.058-pump-.36*run*gait+hinge+lift+.23*brace+.32*compress+idle*.025*Math.sin(time*1.25+s)
    -.13*braking+s*.09*steer;
   const outward=.103+.012*breathe+.045*gait+.32*tuck+.53*brace+.22*compress;
   l.clavicle.rotation.set(0,s*(.11*lift-.08*pump),s*(.19*tuck+.12*brace-.074*compress));
   arm.rotation.set(shoulder,-s*(.07+.2*swim),s*outward,'ZXY');
   const trailing=s*Math.cos(armPhase-.4);
   const curl=.105*run*advancing*(1-trailing);
   fore.rotation.set(.238+gait*(.29+.77*run+.12*sprint-.17*trailing)+curl+tuck*(.49+.22*rise-.21*front*airStride)
    +.18*brace+.33*swim,0,-s*.079);
   hand.rotation.set(.026+.107*trailing*gait-.21*swim-.19*brace+.091*tuck,s*(.12+.15*tuck),-s*.06);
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
  dress();
 }
 return {root,skeleton,show,pose,exit(){root.visible=false;}};
}
