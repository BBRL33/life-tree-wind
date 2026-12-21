// Built landmarks belong to a place, independent of the editable prop list.
// Lay out whole sites before sowing, so paths interrupt the crops, trees
// grow around cabins and a wharf can reach the bank without hitting rocks.
const tau=Math.PI*2,cos=Math.cos,sin=Math.sin;
const wood='#905832',oak='#ba8151',dark='#503529',iron='#393c40',slate='#465365',
 ivory='#ebdfc4',rust='#9b4632',sea='#386976',stone='#93877b',red='#b1422d',
 brass='#d59337',ink='#262e39',rope='#ceb184',snow='#e0e6e3',both=[-1,1];
export function createLandmarks(T,land,base,fade,restore){
 const root=new T.Group(),sites=[],mat=new T.Matrix4(),rot=new T.Quaternion(),scale=new T.Vector3();
 root.name='Location landmarks';land.add(root);root.position.y=base;
 const p=new T.Vector3(),up=new T.Vector3(0,1,0),dir=new T.Vector3(),angle=new T.Euler(),tone=new T.Color();
 let soil,night,random,site;
 const materials=new Map(),geometry=new Map();
 function clear(){
  for(const g of sites)restore(g);
  root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
  for(const r of [...geometry.values(),...materials.values()])r.dispose();
  materials.clear();geometry.clear();sites.length=0;root.clear();
 }
 function covers(x,z){
  for(const {position:q,userData:u} of sites){
   const dx=x-q.x,dz=z-q.z;
   if(Math.abs(dx*u.cs-dz*u.sn)<u.w+.28&&Math.abs(dx*u.sn+dz*u.cs)<u.d+.28)return true;
  }
  return false;
 }
 const yAt=(x,z)=>soil(x,z).height;
 // Group each structure independently, so only the building in front of
 // the camera fades. The deck and walls retain their Walk footprints.
 function lot(name,x,z,w,d,y=yAt(x,z),yaw=0){
  site=new T.Group();site.name=name;site.position.set(x,y,z);site.rotation.y=yaw;
  site.userData={w:w/2,d:d/2,cs:cos(yaw),sn:sin(yaw),walkPart:name,walkVolumes:[],rows:new Map()};
  sites.push(site);root.add(site);return site;
 }
 function level(x,z){
  const {position:q,userData:{cs,sn}}=site;
  return yAt(q.x+cs*x+sn*z,q.z-sn*x+cs*z)-q.y;
 }
 function hit(x,y,z,w,h,d,kind='box',yaw=0){
  if(h>0)site.userData.walkVolumes.push([x,y,z,w,h,d,kind,yaw]);
 }
 function draw(shape,finish,color,x,y,z,w,h,d,rz=0,ry=0,rx=0,axis=null){
  const store=site.userData.rows,key=shape+' '+finish;
  if(!store.has(key))store.set(key,[]);
  if(axis)rot.setFromUnitVectors(up,axis);else rot.setFromEuler(angle.set(rx,ry,rz,'YXZ'));
  mat.compose(p.set(x,y,z),rot,scale.set(w,h,d));
  store.get(key).push([mat.clone(),color]);
 }
 const board=(x,y,z,w,h,d,c=wood,rz=0,yaw=0,rx=0)=>draw('box','timber',c,x,y,z,w,h,d,rz,yaw,rx);
 const box=(x,y,z,w,h,d,c=iron,rz=0,yaw=0,rx=0)=>draw('box','paint',c,x,y,z,w,h,d,rz,yaw,rx);
 const post=(x,y,z,r,h,c=wood)=>draw('tube','paint',c,x,y+h/2,z,r,h,r);
 const ball=(x,y,z,w,h,d,c,glow=false)=>draw('round',glow?'lamp':'paint',c,x,y,z,w,h,d);
 function bar(x,y,z,u,v,b,r,c=iron){
  dir.set(u-x,v-y,b-z);const length=dir.length();if(!length)return;
  draw('tube','paint',c,(x+u)/2,(y+v)/2,(z+b)/2,r,length,r,0,0,0,dir.normalize());
 }
 function wire(a,b,sag,r,c,lights=0){
  let last=a;
  for(let j=1;j<=16;j++){
   const t=j/16,q=a.map((x,k)=>x+(b[k]-x)*t-(k===1?4*sag*t*(1-t):0));
   bar(...last,...q,r,c);last=q;
   if(lights&&j%lights===0&&j<16){
    post(q[0],q[1]-.18,q[2],.014,.18,ink);
    ball(q[0],q[1]-.202,q[2],.069,.096,.069,'#ffbd62',true);
   }
  }
 }
 // A short bevel takes a highlight at grazing angles, including on
 // the sawn ends of boards. Keep the existing UVs for paint wear.
 function milled(){
  const g=new T.BoxGeometry(1,1,1,3,3,3),a=g.attributes.position,n=g.attributes.normal;
  const inner=new T.Vector3(),v=new T.Vector3(),normal=new T.Vector3();
  for(let i=0;i<a.count;i++){
   v.fromBufferAttribute(a,i);
   for(const k of ['x','y','z'])if(Math.abs(v[k])<.49)v[k]=Math.sign(v[k])*.471;
   inner.copy(v).clampScalar(-.471,.471);
   normal.subVectors(v,inner).normalize();v.copy(inner).addScaledVector(normal,.029);
   a.setXYZ(i,v.x,v.y,v.z);n.setXYZ(i,normal.x,normal.y,normal.z);
  }
  return g;
 }
 function tube(){
  return new T.LatheGeometry([[0,-.5],[.929,-.5],[1,-.482],[1,.482],[.929,.5],[0,.5]]
   .map(([r,y])=>new T.Vector2(r,y)),16);
 }
 function cloth(){
  const g=new T.BoxGeometry(1,1,1,12,1,6),a=g.attributes.position;
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),z=a.getZ(i);
   a.setY(i,a.getY(i)-(1-4*x*x)*(3.51+.52*cos(tau*z)));
  }
  g.computeVertexNormals();return g;
 }
 function finish(){
  for(const g of sites){
   for(const [key,rows] of g.userData.rows){
    const [shape,kind]=key.split(' ');
    if(!geometry.has(shape)){
     geometry.set(shape,shape==='box'?milled():shape==='cloth'?cloth():shape==='tube'?tube():
      shape==='ring'?new T.TorusGeometry(1,.052,7,32):shape==='dome'?new T.SphereGeometry(1,32,16,0,tau,0,Math.PI/2):new T.SphereGeometry(1,16,10));
    }
    if(!materials.has(kind)){
     const m=new T.MeshStandardMaterial({roughness:kind==='paint'?.66:.86,metalness:kind==='paint'?.08:0});
     if(kind==='timber')m.userData.finish='timber';
     if(kind==='lamp'){m.emissive.set('#ffad49');m.emissiveIntensity=night?1.42:.26;}
     materials.set(kind,m);
    }
    const o=new T.InstancedMesh(geometry.get(shape),materials.get(kind),rows.length);
    rows.forEach(([matrix,color],i)=>{o.setMatrixAt(i,matrix);o.setColorAt(i,tone.set(color));});
    o.castShadow=kind!=='lamp';o.receiveShadow=true;g.add(o);
   }
   delete g.userData.rows;
  }
 }
 function piling(x,z,top,r=.098,c=dark){
  const y=Math.min(top-.12,level(x,z)-.27);
  post(x,y,z,r,top-y,c);hit(x,y,z,2*r,top-y,2*r,'post');
 }
 function deck(w,d,rail=false){
  const n=Math.ceil(d/.215);
  for(let i=0;i<n;i++)board(0,-.071,(i+.5)*d/n-d/2,w,.138,d/n-.007,i%5?oak:'#ae744a');
  hit(0,-.18,0,w,.18,d,'platform');
  for(const s of both){
   const x=s*(w*.5-.135);
   board(x,-.22,0,.18,.21,d,dark);
   const N=Math.ceil(d/2.1);
   for(let j=0;j<=N;j++){
    const z=(d-.25)*(j/N-.5);
    piling(x,z,rail?.93:.063);
    if(rail)post(x,.84,z,.107,.066,brass);
   }
   if(rail){
    board(x,.945,0,.113,.095,d);hit(x,0,0,.13,.98,d);
    board(x,.45,0,.074,.082,d);
   }
  }
 }
 function roof(w,d,eave,rise,c){
  const run=w*.5+.29,slope=Math.atan2(rise,run),len=Math.hypot(rise,run);
  for(const s of both){
   const x=s*run/2,y=eave+rise/2;
   box(x,y,0,len,.12,d+.54,c,-s*slope);
   for(let i=0;i<=12;i++){
    const z=(d+.5)*(i/12-.5);
    box(x,y+.081,z,len,.033,.044,c,-s*slope);
    for(const v of [.21,.92])ball(s*run*v,eave+rise*(1-v)+.114,z,.032,.024,.032,alloy);
   }
   for(let i=1;i<6;i++){
    const t=i/6;
    box(s*run*t,eave+rise*(1-t)+.069,0,.032,.022,d+.49,dark,-s*slope);
   }
   for(const v of both)board(x,y,v*(d/2+.29),len+.03,.168,.076,ivory,-s*slope);
  }
  bar(0,eave+rise+.045,-d/2-.31,0,eave+rise+.045,d/2+.31,.105,c);
 }
 function cabin(w,d,h,color,cap=slate,open=false){
  deck(w+.53,d+.97);
  const e=h+.09,z=.5*d;
  roof(w,d,e,1.18,cap);
  const pane=(x,y,v,width,height)=>{
   box(x,y,v,width+.14,height+.14,.069,ivory);
   draw('box',night?'lamp':'paint',night?'#e69e51':'#53727d',x,y,v+.043,width,height,.038);
   box(x,y,v+.077,.048,height,.04,ivory);box(x,y,v+.077,width,.042,.04,ivory);
   board(x,y-height*.5-.074,v+.081,width+.29,.08,.18,ivory);
  };
  for(const s of both){
   for(const v of both){
    const x=(w*.5-.071)*s;
    board(x,h*.5,v*z,.164,h+.21,.17,open?red:ivory);
    hit(x,0,v*z,.16,h,.16);
    bar(x,h-.6,v*z,x-.52*s,h+.028,v*z,.065,open?red:wood);
   }
   board(s*w/2,h,0,.18,.2,d+.4,dark);
   if(!open){
    board(s*w/2,h/2,0,.133,h,d,color);
    for(let j=1;j<17;j++)board(s*(w/2+.075),h/2,d*(j/17-.5),.044,h,.029,color);
    for(let j=0;j<9;j++){
     const width=w*(1-(j+.5)/9);
     board(0,h+.069+j*.127,s*z,width,.136,.135,color);
    }
    board(0,h/2,s*z,w,h,.1,color);
    for(let j=1;j<19;j++)board(w*(j/19-.5),h/2,s*(z+.062),.043,h,.046,color);
    pane(s*w*.312,h*.58,z+.087,.71,.91);
   }else{
    board(0,h,s*z,w+.47,.18,.165,red);
    ball((w*.5-.29)*s,h-.37,z+.12,.166,.265,.166,red,true);
   }
  }
  if(!open){
   hit(0,0,0,w+.14,h,d+.12);
   hit(0,0,z+.14,.95,2.05,.22);
   board(0,1.01,z+.106,.93,2.05,.118,dark);
   for(let j=-2;j<=2;j++)board(j*.153,.985,z+.18,.145,1.968,.06,wood);
   pane(0,1.47,z+.2,.44,.44);ball(.277,.894,z+.225,.049,.049,.049,brass);
   box(-w*.31,h+.77,-d*.21,.46,1.71,.43,stone);
   box(-w*.31,h+1.65,-d*.21,.56,.165,.55,ink);
  }
 }
 function crate(x,y,z,w=.72){
  board(x,y+w*.43,z,w,w*.86,w,oak);hit(x,y,z,w,w*.86,w);
  for(const s of both){
   board(x,y+w*.43,z+s*w*.51,w*1.21,.066,.042,wood,.655*s);
   for(const v of both)board(x+v*w*.44,y+w*.43,z+s*w*.51,.079,w*.86,.057,dark);
  }
 }
 function pierGear(x,z){
  for(const s of both){
   post(x+s*1.23,0,z,.076,2.06,dark);hit(x+s*1.23,0,z,.15,2.06,.15);
  }
  hit(x,.24,z+.17,2.46,1.44,.31);
  wire([x-1.23,1.89,z],[x+1.23,1.89,z],.41,.019,rope);
  for(let j=0;j<=14;j++){
   const u=x-1.19+j*.17,top=1.48+.28*(x-u)**2;
   bar(u,top,z,u,.25,z+.33,.009,rope);
   if(j%2===0)ball(u,top,z,.072,.073,.076,j%4?red:ivory);
  }
  for(let j=0;j<6;j++)wire([x-1.22,1.63-j*.212,z+.051*j],[x+1.22,1.63-j*.212,z+.051*j],.38,.009,rope);
  crate(x-.86,0,z+.63);crate(x+.38,0,z+.69,.54);
  for(let j=0;j<4;j++)draw('ring','paint',rope,x+.38,.5+j*.039,z+.69,.29,.29,.29,0,0,1.571);
 }

 // Follow the sampled grade with short spans. Paths use a shallow deck
 // volume so steep steps and the tops of footbridges work in Walk.
 function trail(name,points,w,c=oak,rails=false){
  for(let j=1;j<points.length;j++){
   const [ax,az,A=yAt(ax,az)+.065]=points[j-1],[bx,bz,B=yAt(bx,bz)+.065]=points[j];
   const length=Math.hypot(bx-ax,bz-az),n=Math.ceil(Math.max(length/.43,Math.abs(B-A)/.17));
   const start=lot(name,(ax+bx)/2,(az+bz)/2,w,length,0,Math.atan2(bx-ax,bz-az));
   for(let i=0;i<n;i++){
    const k=(i+.5)/n,z=(k-.5)*length,y=A+(B-A)*k;
    const stonePath=c===stone;
    draw('box',stonePath?'paint':'timber',i%5?c:stonePath?'#a19484':wood,0,y-.087,z,w,.174,length/n-.009);
    hit(0,y-.177,z,w,.177,length/n+.01,'tread');
    if(i%3===0)for(const s of both){
     const x=s*(w*.5-.09);
     if(y-level(x,z)>.12||rails)piling(x,z,y+(rails?.94:-.034),.069);
    }
   }
   if(rails)for(const s of both){
    const x=s*(w/2-.09);
    for(const v of [.52,.95])bar(x,A+v,-length/2,x,B+v,length/2,.04,dark);
    hit(x,Math.min(A,B),0,.082,Math.abs(A-B)+1,length);
   }
   start.userData.path=true;
  }
 }
 function gate(w,h,c=red){
  for(const s of both){
   post(w*.5*s,0,0,.134,h,c);post(w*.5*s,0,0,.181,.415,iron);
   hit(w*.5*s,0,0,.28,h,.28,'post');
   for(let j=0;j<4;j++)board(s*(w*.55+.32+.153*j),h+.027*j*j,0,.188,.141,.33,ink,.16*s*j);
  }
  board(0,h-.061,0,w+1.13,.276,.32,c);
  board(0,h-.65,0,w+.64,.138,.156,c);
  board(0,h+.098,0,w+1.21,.103,.41,ink);
  board(0,h-.37,0,.29,.51,.16,brass);
  wire([-w/2,h-.72,0],[w/2,h-.72,0],.38,.03,rope);
 }
 function lantern(x,z,h=1.91){
  const y=level(x,z);
  post(x,y,z,.079,h,wood);hit(x,y,z,.16,h,.16,'post');
  hit(x,y,z,.43,.37,.43,'post');hit(x,y+h,z,.46,.63,.46);
  post(x,y,z,.215,.37,stone);
  box(x,y+h+.185,z,.344,.379,.344,'#ffe295');
  draw('box','lamp','#ffc777',x,y+h+.185,z,.358,.393,.358);
  for(const a of both)for(const b of both)board(x+a*.18,y+h+.19,z+b*.18,.042,.43,.042,dark);
  for(let j=0;j<5;j++)box(x,y+h+.42+j*.052,z,.64-j*.114,.068,.64-j*.114,slate);
  ball(x,y+h+.702,z,.065,.065,.065,brass);
 }
 function tables(n,books=false){
  for(let i=0;i<n;i++){
   const x=(i-(n-1)*.5)*2.76;
   for(const z of [-.893,0,.893]){
    const h=z?.482:.819,width=z?.35:1.085;
    board(x,h,z,2.61,.085,width,oak);hit(x,0,z,2.61,h+.0425,width);
    for(const s of both)board(x+s*.958,h*.5,z,.103,h,width*.76,wood);
   }
   for(let j=0;j<4;j++)for(const s of both){
    const u=x-.88+j*.59;
    if(books){
     for(let a=0;a<4;a++)box(u,.89+.061*a,.224*s,.39,.056,.252,[red,sea,wood,slate][a],0,a*.33);
    }else{
     post(u,.865,.33*s,.166,.024,ivory);
     for(let k=0;k<3;k++)ball(u+.067*(k-1),.913,.31*s,.045,.043,.048,k?red:brass);
     post(u-.184,.86,.17*s,.044,.137,sea);
    }
   }
   post(x+.09,.858,0,.045,.235,ivory);
   ball(x+.09,1.14,0,.027,.079,.027,'#ffb45b',true);
  }
 }
 function awning(w,d,c){
  const rise=.83,y=2.41;
  for(const s of both){
   for(const v of both){
    const x=s*w*.48,z=v*d*.48;
    piling(x,z,y+.22,.069);bar(x,y,z,x*1.46,level(x*1.46,z),z,.014,rope);
   }
   const len=Math.hypot(w/2,rise),slope=Math.atan2(rise,w/2);
   for(let i=0;i<15;i++){
    const shade=i%3===0?ivory:c;
    draw('cloth','paint',shade,w*.25*s,y+.414,d*((i+.5)/15-.5),len,.05,d/15+.002,-s*slope);
    box(w*.5*s,y-.101,d*((i+.5)/15-.5),.048,.222,d/15,shade);
    ball(w*.5*s,y-.209,d*((i+.5)/15-.5),.025,.083,d/30,shade);
   }
  }
  wire([-w*.48,y,d*.48],[w*.48,y,d*.48],.365,.013,ink,2);
 }
 function camp(x,z,tint,ice=false){
  const y=level(x,z);
  const r=ice?1.586:1.34;
  draw('dome','paint',tint,x,y-.085,z,r,1.44,1.12);
  hit(x,y-.17,z,2*r,1.57,2.14);
  for(let j=0;j<4;j++){
   const a=j*Math.PI/4;
   for(let i=0;i<10;i++){
    const v=i*Math.PI/10,b=v+.315;
    bar(x+cos(v)*cos(a)*r,y+sin(v)*1.44-.065,z+cos(v)*sin(a)*1.12,
     x+cos(b)*cos(a)*r,y+sin(b)*1.44-.065,z+cos(b)*sin(a)*1.12,.022,ivory);
   }
  }
  ball(x,y+.382,z+.953,.593,.706,.189,ink);
  bar(x,y+1,z+1.15,x,y,z+1.81,.018,rope);
  for(const s of both)bar(x+s*r*.71,y+.88,z,x+s*r*1.32,level(x+s*r*1.32,z),z,.016,rope);
 }
 function station(x,z,h,lab=false){
  lot(lab?'Field laboratory':'Radio relay',x,z,4.94,3.55,h);
  deck(4.86,3.48);
  if(lab){
   box(0,1.17,0,4.33,2.334,2.87,snow);
   hit(0,0,0,4.33,2.36,2.87);
   for(let j=-3;j<=3;j++){
    const u=j*.62;
    box(u,1.46,1.447,.573,.68,.063,slate);
    draw('box',night?'lamp':'paint',sea,u,1.467,1.489,.455,.537,.051);
    box(u,2.392,0,.535,.072,2.8,ink);
    for(let k=-2;k<=2;k++)box(u,2.442,k*.537,.491,.044,.476,'#264976');
   }
   for(const s of both)box(s*2.11,1.16,0,.167,2.37,3.01,brass);
   box(0,.43,1.476,4.15,.22,.045,brass);
  }else{
   post(0,0,0,.177,2.295,alloy);hit(0,0,0,.364,2.36,.364);
   // A tracking dish with an actual radial bowl, feed and mesh of ribs.
   // Horizontal bands follow the inclined rim of the dish.
   for(let j=-4;j<=4;j++){
    const a=j/4.5;
    hit(0,2.61+1.15*a,.51-1.25*a,3.43*Math.sqrt(1-a*a),.42+.38*Math.max(0,a),.31);
   }
   for(let i=0;i<24;i++){
    const a=i*tau/24,b=(i+1)*tau/24;
    const rim=t=>[1.71*cos(t),2.8+1.15*sin(t),.51-1.25*sin(t)];
    bar(0,2.17,0,...rim(a),.041,alloy);
    bar(...rim(a),...rim(b),.055,ivory);
    for(let j=1;j<=5;j++){
     const point=t=>rim(t).map((v,k)=>(k===1?2.17:0)*(1-j/6)+v*j/6);
     bar(...point(a),...point(b),.026,alloy);
    }
    if(i%8===0)bar(...rim(a),0,3.87,1.66,.022,iron);
   }
   ball(0,3.87,1.66,.146,.15,.16,brass);
   crate(-1.73,0,.93);
  }
  const top=lab?4.37:5.19;
  post(-2.21,0,-1.22,.063,top,alloy);hit(-2.21,0,-1.22,.126,top,.126,'post');
  for(let i=0;i<5;i++)box(-2.21,top-.254-i*.27,-1.22,.69+i*.23,.028,.059,ivory);
  ball(-2.21,top,-1.22,.083,.083,.083,red,true);
 }
 const alloy='#949a9d';
 function windmill(x,z,rotor=true){
  lot(rotor?'Wind pump':'Fire lookout',x,z,3.41,3.41);
  for(const s of both)for(const v of both){
   const a=s*1.21,b=v*1.21;
   bar(a,level(a,b)-.36,b,a*.51,5,b*.51,.087,wood);
   hit(a*.8,level(a,b)-.36,b*.8,.43,5.55,.43);
   for(let i=0;i<3;i++){
    const t=1-i*.157,u=t-.157;
    bar(a*t,.314+1.52*i,b*t,-a*u,1.834+1.52*i,b*u,.05,wood);
    bar(a*t,.314+1.52*i,b*t,a*u,1.834+1.52*i,-b*u,.05,wood);
   }
  }
  for(const s of both){
   hit(0,.31,s*1.12,2.3,2.2,.24);
   hit(s*1.12,.31,0,.24,2.2,2.3);
  }
  hit(0,4.89,0,2.65,.22,2.65);
  board(0,5,0,2.65,.219,2.65,dark);
  if(rotor){
   post(0,5,0,.095,2.49,iron);
   for(let i=0;i<18;i++){
    const a=i*tau/18;
    bar(0,7.4,.32,1.921*cos(a),7.4+1.921*sin(a),.32,.028,alloy);
    box(1.35*cos(a),7.4+1.35*sin(a),.35,1.21,.261,.065,ivory,a+.078);
   }
   ball(0,7.4,.36,.224,.224,.225,red);
  }else{
   hit(0,0,1.36,.78,5,.14);
   hit(0,5,0,2.16,1.85,2.16);
   box(0,5.94,0,2.16,1.78,2.16,red);
   box(0,6.32,0,2.22,.78,2.22,sea);
   roof(2.4,2.4,6.91,.87,slate);
   for(let i=0;i<15;i++)board(0,.33*i,1.36,.78,.078,.107);
   for(const s of both)board(.34*s,2.5,1.36,.09,5,.12);
  }
 }

 function wharf(place){
  const fjord=place==='fjord',lake=place==='lake';
  const depth=fjord?17:lake?9:11,width=fjord?2.32:2.07;
  const x=fjord?5.06:lake?-2.6:2.98,z=fjord?-10:-7.6,h=.395;
  const pontoons=fjord?[10.4,5.88,1.32]:[5.81,1.24];
  // A long boardwalk with branches out to the boathouses. Pilings go
  // to the sampled bed, including below the surface of winter ice.
  lot('Wharf promenade',x,z,width,depth,h);deck(width,depth);
  const edge=z+depth/2;
  trail('Shore gangway',[[x,edge,h],[x*.48,edge+1.85]],1.45,oak);
  for(const [index,offset] of pontoons.entries()){
   const v=edge-offset;
   if(index===0||!lake&&index===2){
    const u=x+(fjord?2.9:lake?-2.92:2.87);
    lot(lake?'Boat shed':'Net sheds',u,v,3.95,4.41,h);
    cabin(3.42,3.37,2.39,index===0?red:sea,slate,lake);
    if(lake) pierGear(0,.57);
   }else{
    const u=x+(lake?-2.94:2.96);
    lot('Net drying stage',u,v-.511,4.04,2.98,h);
    deck(4.04,2.98);pierGear(0,-.235);
   }
   for(const s of both){
    lot('Mooring bollard',x+s*.925,v,.3,.3,h);
    post(0,0,0,.097,.51,iron);post(0,.421,0,.136,.102,alloy);hit(0,0,0,.24,.55,.24);
    draw('ring','paint',rubber,s*.25,-.227,0,.245,.245,.245,0,1.57);
   }
  }
  if(fjord){
   for(let i=0;i<4;i++){
    const u=2+sin(i*1.26)*.81,v=-4.9-4.73*i;
    lot('Harbour cottages',u,v,3.97,4.43,Math.max(h,yAt(u,v)+.07));
    cabin(3.39,3.48,2.31+i%2*.59,[rust,sea,brass,red][i]);
   }
   lot('Harbour light',x,z-depth/2,.8,.8,h);
   post(0,0,0,.244,3.12,red);post(0,1.1,0,.247,.776,ivory);
   ball(0,3.23,0,.262,.39,.262,'#ffe7ae',true);hit(0,0,0,.53,3.54,.53);
  }
 }
 const rubber='#2a292a';
 function crossing(place){
  const gorge=place==='gorge',ice=place==='crevasse';
  const z=ice?-2.1:gorge?-4.95:-6.75;
  const x=gorge?7.41:ice?5.6:3.52,w=gorge?10.4:ice?6:7.25;
  const a=x-w/2,b=x+w/2,y=Math.max(.41,yAt(a,z)+.21,yAt(b,z)+.21);
  const pts=[];
  for(let j=0;j<=6;j++)pts.push([a+w*j/6,z,y+.325*sin(j*Math.PI/6)]);
  trail(ice?'Ice traverse':'Timber crossing',pts,ice?.94:1.81,ice?alloy:oak,true);
  lot('Suspension cables',x,z,w,2.54,y);
  for(const side of both){
   const v=side*(ice?.49:.9),H=ice?1.73:3.76;
   for(const s of both){
    const u=s*w*.5;
    piling(u,v,H+.12,.115,ice?iron:dark);
    bar(u,H,v,u+s*1.94,level(u+s*1.94,v),v,.035,iron);
    if(s>0)box(side*w/2,H-.14,0,.234,.263,2*Math.abs(v)+.61,ice?red:wood);
   }
   const sag=H*.47;
   wire([-w/2,H,v],[w/2,H,v],sag,.038,iron);
   for(let i=1;i<16;i++){
    const k=i/16,u=w*(k-.5);
    bar(u,H-4*k*(1-k)*sag,v,u,.32*sin(k*Math.PI),v,.018,iron);
   }
  }
  if(!ice){
   lot('Crossing keeper',b+2.45,z-1.95,3.83,3.85,yAt(b+2.45,z-1.95)+.25);
   cabin(3.31,2.84,2.12,sea);
  }
 }
 function feast(place){
  const tea=place==='tea',read=place==='greenhouse',yard=place==='courtyard',picnic=place==='meadow';
  const x=read?-.59:yard?.18:tea?-.61:-1.23,z=read?-5.3:yard?-4.35:tea?-5.74:-6.82;
  const n=read||tea?1:yard?2:3,w=2.83*n+.62;
  lot(read?'Garden library':tea?'Tea pavilion':'Festival tables',x,z,w+1,4.31,yAt(x,z)+.202);
  deck(w,4.2);tables(n,read);
  if(tea)cabinRoof();
  else if(!yard)awning(w+.23,3.97,picnic?red:read?sea:rust);
  function cabinRoof(){
   roof(w+.6,4,2.63,.78,slate);
   for(const s of both)for(const v of both)board(s*w*.45,1.33,v*1.84,.175,2.68,.175,red);
  }
  if(read){
   board(0,1.05,-1.61,w,2.14,.263,dark);hit(0,0,-1.6,w,2.16,.41);
   for(let j=0;j<5;j++){
    board(0,.09+j*.385,-1.51,w,.054,.36,oak);
    for(let i=0;i<33;i++){
     const h=.17+random()*.18;
     box((i-16)*.094,.13+j*.385+h/2,-1.366,.082,h,.19,[sea,brass,red,ivory,wood][Math.floor(random()*5)]);
    }
   }
  }
  for(const s of both)for(const v of both){
   const u=s*w*.45,b=v*1.82;
   post(u,0,b,.056,3.1,dark);hit(u,0,b,tea?.18:.112,3.1,tea?.18:.112);
   if(v===1&&s===1)wire([u,3.04,b],[-u,3.04,b],.4,.014,ink,2);
   if(v===-1)wire([u,3.04,b],[u,3.04,-b],.31,.019,ink,2);
  }
  if(picnic||place==='vineyard'){
   for(const s of both){
    lot('Market stall',s*6.4,-3.02,3.91,2.72,yAt(s*6.4,-3.02)+.18,-s*.64);
    deck(3.9,2.63);awning(3.8,2.57,s<0?sea:brass);
    for(let i=-1;i<=1;i++)crate(i,0,0);
   }
  }
 }
 function garden(place){
  const shrine=place==='karst',w=shrine?4.61:3.29;
  const points=[];
  for(let i=0;i<8;i++){
   const x=(shrine?-1.4:.48)+sin(i*.79)*.53,z=-1.92-i*(shrine?1.396:.84);
   points.push([x,z]);
   if(i>0)for(const s of both){
    const u=x+s*1.296;
    lot('Procession lantern',u,z,.495,.46);
    lantern(0,0,shrine?1.06:place==='zen'?.635:1.84);
   }
  }
  trail('Pilgrim path',points,1.81,place==='bamboo'?oak:stone);
  for(const index of (shrine?[2,4]:[4])){
   const [x,z]=points[index];
   lot('Ceremonial gate',x,z,w+.36,1.6,yAt(x,z)+.087);gate(w,shrine?4.31:3.58,place==='bamboo'?dark:red);
  }
  if(shrine){
   const [x,z]=points.at(-1);
   lot('Mountain sanctuary',x,z-2.24,6.09,5.01,yAt(x,z)+.41);
   cabin(5.56,4.02,3.56,red,slate,true);
   board(0,.84,0,3,1.68,.67,red);hit(0,0,0,3,1.68,.67);
   for(let i=-2;i<=2;i++)ball(i*.53,2.26,0,.18,.61,.18,brass);
  }
 }
 function launch(place){
  const moon=place==='moon',x=moon?-7:-5.8,z=moon?-11:-9.8,y=yAt(x,z)+.375;
  lot('Landing capsule',x,z,6.91,6.91,y);
  post(0,.94,0,1.89,2.64,snow);post(0,1.31,0,1.934,.61,brass);
  draw('dome','paint',ivory,0,3.58,0,1.9,1.545,1.9);
  hit(0,.8,0,3.86,4.31,3.86,'post');
  for(let j=0;j<8;j++){
   const a=j*tau/8,u=sin(a),v=cos(a);
   draw('ring','paint',ink,1.862*u,2.776,1.862*v,.365,.365,.365,0,a);
   ball(1.837*u,2.776,1.837*v,.32,.31,.32,sea,true);
   if(j%2){
    const h=level(u*3.2,v*3.2);
    bar(u*1.88,1.86,v*1.88,u*3.2,h,v*3.2,.13,alloy);
    post(u*3.2,h-.07,v*3.2,.41,.172,brass);
    hit(u*3.2,h-.07,v*3.2,.82,.172,.82,'post');
    for(let k=0;k<5;k++){
     const r=3.2-(k+.5)*1.32/5,y=h+(1.86-h)*k/5;
     hit(u*r,y-.08,v*r,.41,Math.max(.26,(1.86-h)/5+.16),.41,'post');
    }
   }
  }
  for(const s of both){
   hit(3.66*s,1.91,0,2.94,.24,2.76);
   bar(1.67*s,2,0,4.33*s,2,0,.087,alloy);
   for(let j=0;j<5;j++)for(let k=-2;k<=2;k++)box((2.48+j*.59)*s,2.03,k*.553,.56,.071,.52,'#2a497a',0,0,.31);
  }
  station(5.35,-7.5,yAt(5.35,-7.5)+.225,false);
  if(moon)station(-1.12,-13.862,yAt(-1.12,-13.862)+.22,true);
 }

 function build(s,sample,rand){
  clear();if(s.painted)return;
  const id=s.place,v=s.variant;
  night=s.time==='night';soil=sample;random=rand;
  if(id==='forest'&&v==='camp'){
   lot('Ranger camp',-1.3,-7.9,11,5);
   for(const x of [-3.64,3.68])camp(x,0,x<0?rust:brass);
   awning(3.54,2.684,sea);
   lot('Camp kitchen',-1.3,-7.9,3.36,2.94,yAt(-1.3,-7.9)+.16);
   deck(3.37,2.9);tables(1);
   trail('Camp path',[[1,-2],[.61,-4.5],[-1.3,-6.47]],1.16);
  }else if(id==='forest'&&v==='pines'){
   trail('Forester track',[[-2,-1],[-3.6,-5.83],[-6,-9.11],[-7,-14.16]],1.37);
   windmill(-5.51,-8.22,false);
  }else if(id==='city'&&v==='roadside'){
   lot('Streetcar shelter',-3.43,-1.42,6.36,2.41,.214,1.57);
   for(const side of both){
    post(2.58*side,0,0,.081,3,iron);
    hit(2.58*side,0,0,.188,3,.188);
    hit(2.58*side,.768,0,.073,1.877,1.706);
    box(2.58*side,1.707,0,.073,1.877,1.706,sea);
   }
   hit(0,2.90,0,6,.30,2.38);
   box(0,3,0,5.96,.198,2.312,sea);box(0,3.136,0,6,.119,2.38,ivory);
   box(0,.512,0,4.6,.115,.45,wood);hit(0,0,0,4.6,.54,.45);
   for(const x of [-1.8,-.6,.6,1.8])box(x,.27,0,.16,.54,.381);
   for(let j=-2;j<=2;j++){
    box(j*1.04,1.79,.76,.059,2.47,.056,ivory);hit(j*1.04,.555,.76,.059,2.47,.056);
    if(j<2)box(j*1.04+.52,2.53,.764,.972,.267,.065,ink);
   }
   for(const s of both){
    box(s*2.459,1.636,0,.046,.936,.678,ivory);
    for(let j=-4;j<=4;j++)box(s*2.432,1.65+j*.087,0,.026,.031,j%2?.493:.323,j%2?red:sea);
   }
  }else if(v!=='detail')return;
  else if(['fjord','lake','islands'].includes(id))wharf(id);
  else if(['gorge','river','crevasse'].includes(id))crossing(id);
  else if(['meadow','courtyard','tea','vineyard','greenhouse'].includes(id))feast(id);
  else if(['zen','bamboo','karst'].includes(id))garden(id);
  else if(id==='moon'||id==='orbit')launch(id);
  else if(['aurora','crater','salt','volcano'].includes(id)){
   const x=id==='volcano'?7.4:id==='crater'?-6:-5.61;
   station(x,-8.68,yAt(x,-8.68)+.375,id!=='volcano'&&id!=='salt');
   station(x*1.38,-14.28,yAt(x*1.38,-14.28)+.26,id==='salt'||id==='volcano');
   const u=id==='volcano'?x+6:-x;
   lot('Instrument field',u,-5.76,4.8,3.1);
   for(const v of [-1.48,0,1.48]){
    const h=level(v,0);
    for(const side of both)post(v+side*.39,h-.33,0,.055,1.61,iron);
    hit(v,h,0,1.25,1.74,1.86);
    for(let j=-2;j<=2;j++)box(v,1.15+h-.22*j,.352*j,1.291,.071,.402,'#1e425e',0,0,.557);
   }
  }else if(['desert','dunes','mesa','waterfall','atoll','cornice'].includes(id)){
   const beach=id==='atoll',ice=id==='cornice',sand=id==='desert'||id==='dunes',falls=id==='waterfall';
   const x=beach?2.8:ice?-4.6:falls?-3.6:0,z=beach?-6.45:falls?-5.56:-7.15;
   lot('Sheltered pitch',x,z,5.92,4.08,yAt(x,z)+.22);
   deck(5.72,3.98,falls||ice);
   awning(5.33,3.37,sand?rust:ice?brass:sea);tables(1);
   for(const side of both){
    const u=x+(ice?-3.5:falls?-2.1:beach?4:side*4.62),b=z+(ice||falls?side*3.52:beach?side*1.76:1.1);
    lot('Bivouac',u,b,3.68,2.87);
    camp(0,0,ice?brass:sand?ivory:side>0?red:sea,ice);
   }
   if(sand){
    lot('Caravan stores',x+1.3,z-4.56,8,3.12,yAt(x+1.3,z-4.56)+.24);
    deck(7.82,3.06);awning(7.44,2.86,brass);
    for(let j=-3;j<4;j++)crate(j,0,.18,.53+.18*random());
   }
  }else if(['sunflowers','badlands','valley','paddies','orchard'].includes(id)){
   const x=id==='valley'?-3.12:id==='badlands'?4.85:-6.26,z=-9.76;
   lot('Farm buildings',x,z,5.8,5.18,yAt(x,z)+.253);
   cabin(5.2,4.16,3.26,id==='badlands'?oak:rust,id==='paddies'?iron:slate);
   if(id==='sunflowers'||id==='badlands'||id==='valley')windmill(id==='badlands'?-6.45:5.11,-7.52);
   if(id==='orchard'){
    lot('Treehouse',4.27,-4.51,4.98,4.86,yAt(4.27,-4.51)+2.15);
    cabin(3.53,2.93,1.86,oak,sea,true);
    hit(-1.26,-2.4,2,.82,2.54,.13);
    for(let j=0;j<10;j++)board(-1.26,-.22*j,2,.72,.064,.116);
    for(const s of both)board(-1.26+.36*s,-1.13,2,.097,2.53,.12);
   }
   const points=[];
   for(let i=0;i<9;i++)points.push([x*(.26+.078*i)+.32*sin(i),-1.87-.77*i]);
   trail('Farm lane',points,1.86,id==='paddies'?oak:stone);
   lot('Farm gate',points[3][0],points[3][1],5,1.2);
   for(const s of both){
    piling(s*1.29,.2,1.74,.118);piling(s*3,0,1.4,.098);
    hit(s*2.16,.294,.079,1.79,1.07,.081);
    for(const y of [.36,.88,1.298])board(s*2.16,y,.079,1.79,.125,.081,ivory);
   }
  }else if(id==='skyland'){
   lot('Airship quay',-.84,-6.16,3.45,6.91,.37);deck(3.45,6.91,true);
   for(let i=-1;i<=1;i++)crate(i,.01,-1.85);
   lot('Moored airship',3.61,-9.77,6,3.2,3.55);
   ball(0,2.62,0,5.15,1.93,1.94,'#c88746');
   for(let i=-3;i<=3;i++){
    const r=1.951*Math.sqrt(1-(i*1.2/5.15)**2);
    draw('ring','paint',ivory,i*1.2,2.62,0,r,r,r,0,1.571);
   }
   for(const side of both){
    box(-4.35,2.66,side*.99,1.51,.113,2.54,rust,0,0,side*.54);
    for(const u of both)bar(u*1.5,0,side*.59,u*2.4,1.28,side*.83,.036,rope);
   }
   hit(0,-.61,0,3.157,.84,1.368);
   hit(0,.69,0,10.3,3.86,3.88,'rock');
   board(0,-.19,0,3.157,.84,1.368,dark);
   for(let j=-2;j<=2;j++)box(j*.57,-.116,.69,.354,.37,.04,sea);
   wire([-1.24,-.3,.51],[-4.4,-2.23,1.04],.62,.028,rope);
  }else if(id==='reef'){
   for(let i=0;i<8;i++){
    const a=(i-3.5)*.33,x=sin(a)*9.42,z=-cos(a)*9.42;
    lot('Drowned arcade',x,z,3,3,yAt(x,z),-a);
    const h=4.7+random()*2.68;
    for(let j=0;j<8;j++)post(0,j*h/8,0,.49+random()*.07,h/8-.015,'#687e72');
    hit(0,0,0,1.08,h,1.08,'post');
    box(0,h,0,1.53,.41,1.43,stone);
    if(i%3)box(0,h+.45,0,3.42,.46,1.38,'#537261',.085*i-.21);
    for(let k=0;k<26;k++){
     const u=k*2.4;
     ball(cos(u)*.53,random()*h,sin(u)*.53,.157,.18,.239,k%2?'#d68767':'#478f85');
    }
   }
  }else if(id==='quarry'){
   lot('Derrick and hoist',-5.8,-5.6,4.8,4.4,yAt(-5.8,-5.6)+.39);
   deck(4.8,4.4);
   for(const s of both){
    for(const v of both)post(.68*s,0,.68*v,.084,7.9,brass);
    for(let j=0;j<6;j++)bar(s*(j%2?-.68:.68),1.28*j,s*.68,s*(j%2?.68:-.68),1.28*(j+1),s*.68,.052,brass);
   }
   hit(0,0,0,1.5,8,1.5);
   for(const h of [7.9,8.72])box(3.2,h,0,13.412,.17,.52,brass);
   for(let i=-3;i<10;i++)bar(i,7.9,0,i+.94,8.72,0,.069,brass);
   box(-2.65,7.24,0,1.46,1.25,1.27,slate);
   bar(7,8,0,7,2.5,0,.037,iron);
   box(7,2.31,0,1.22,.79,1.43,stone);hit(7,1.915,0,1.22,.79,1.43);
   for(let j=0;j<3;j++){
    lot('Stone yard',3+j*1.88,-6,1.65,3.46);
    for(let k=0;k<4;k++)box(0,.17+k*.27,0,1.55,.257,3.23,stone);
    hit(0,0,0,1.55,1.145,3.23);
   }
  }else if(['shore','stacks','hill','mountain','canyon','scree','hoodoos','arch','aqueduct'].includes(id)){
   const coast=id==='shore'||id==='stacks',memorial=id==='arch',road=id==='aqueduct';
   const x=road?0:coast?-4.7:id==='canyon'?-1.76:memorial?-.61:-3.86,z=coast?-4.7:memorial?-6.64:-9.86;
   const path=[];
   for(let i=0;i<=9;i++){
    const k=i/9,u=x*(.44+.56*k)+.653*sin(k*6.28),v=-1.997+(z+3.88)*k;
    path.push([u,v]);
    if(i%2===0)for(const s of both){
     const px=u+s*1.55;
     lot('Route marker',px,v,.719,.719);
     if(road||coast)lantern(0,0,1.68);
     else{
      for(let j=0;j<6;j++)ball(.048*sin(j),.104+j*.165,0,.422-.05*j,.136,.362-.042*j,j%2?stone:slate);
      hit(0,0,0,.55,1.1,.55,'post');
     }
    }
   }
   trail('Processional way',path,road?2.65:1.93,memorial||road?stone:oak);
   if(memorial||road){
    lot('Stone portal',x,z,4.95,2.5);
    for(const s of both){
     for(let j=0;j<9;j++)box(s*1.693,.226+.457*j,0,1.12,.451,1.21,j%3?stone:ivory);
     hit(s*1.693,0,0,1.12,4.12,1.21);
    }
    for(let i=0;i<15;i++){
     const a=(i+.5)*Math.PI/15;
     box(cos(a)*1.7,4.125+sin(a)*1.7,0,.93,.355,1.226,i===7?ivory:stone,a);
    }
   }else{
    lot('Keepers lodge',x,z,4.34,3.97,yAt(x,z)+.27);
    cabin(3.77,2.93,coast?2.82:2.36,coast?ivory:wood,coast?red:slate,id==='hoodoos'||id==='scree');
    if(coast||id==='hill')windmill(x-4,z-3,false);
   }
  }else if(id==='town'||id==='rooftop'){
   const roof=id==='rooftop',x=roof?0:6.53,z=roof?-6.18:-1.22;
   lot(roof?'Skyline pergola':'Café veranda',x,z,7,2.31,roof?.14:.162);
   for(let i=-3;i<=3;i++)board(i,3.36,0,.16,.194,2.474,wood);
   for(const s of both){
    for(const v of both){piling(s*3.36,v*.937,3.31,.073); }
    board(0,3.22,s*.937,7.1,.18,.174,dark);
    wire([-3.36,3.09,s*.937],[3.36,3.09,s*.937],.56,.021,iron,2);
   }
  }
  finish();
  // One warm source serves a whole cluster of lanterns or windows.
  if(night&&sites.length){
   const g=sites.find(s=>s.children.some(o=>o.material===materials.get('lamp')));
   if(g){
    const light=new T.PointLight('#ffba72',3.45,6.2);
    light.position.set(0,2.36,Math.min(g.userData.d+.48,2.5));g.add(light);
   }
  }
 }
 function tick(eye,dt,walking){
  if(walking)return;
  const d=Math.hypot(eye.x,eye.z)||1;
  for(const g of sites){
   if(g.userData.path)continue;
   const {x,z}=g.position,along=(x*eye.x+z*eye.z)/d;
   const w=Math.hypot(g.userData.w,g.userData.d);
   fade(g,along>0&&along<d+w&&Math.abs(x*eye.z-z*eye.x)/d<w+.89,dt);
  }
 }
 return {build,covers,root,tick};
}
