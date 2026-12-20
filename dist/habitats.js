// Local scenery shares the root's ground transform. Keep material and
// geometry ownership here so switching scenes also releases GPU resources.
export function createHabitats(T,land,{seeded,fadeObstruction,clearFade,compact,nature}){
 const root=new T.Group(),obstacles=[],animate=[];
 const eye=new T.Vector3(),ray=new T.Ray(),hit=new T.Vector3();
 const targets=[new T.Vector3(0,.4,0),new T.Vector3(0,6,0),new T.Vector3(2,3,1),new T.Vector3(-2,3,-1)];
 let hasWalls=false;
 land.add(root);
 const tau=2*Math.PI;
 function clear(){
  for(const g of obstacles)clearFade(g);
  obstacles.length=animate.length=0;
  const resources=new Set();
  root.traverse(o=>{
   if(o.isInstancedMesh)o.dispose();
   if(o.geometry)resources.add(o.geometry);
   if(o.material)resources.add(o.material);
  });
  for(const r of resources)r.dispose();
  root.clear();
 }
 function add(object,x=0,y=0,z=0,parent=root){
  object.position.set(x,y,z);parent.add(object);return object;
 }
 function group(x,z,width,height,wall=false){
  const g=add(new T.Group(),x,0,z);
  g.userData={width,height,wall};obstacles.push(g);return g;
 }
 function solid(color,extra={}){return new T.MeshStandardMaterial({color,roughness:.86,...extra});}
 // Batch the skyline, the lights in its windows, and fields of small crystals.
 function batch(geometry,material,rows,parent=root){
  const mesh=new T.InstancedMesh(geometry,material,rows.length),m=new T.Object3D();
  rows.forEach(([x,y,z,w,h,d,color,rz=0,ry=0,rx=0],i)=>{
   m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(rx,ry,rz);m.updateMatrix();
   mesh.setMatrixAt(i,m.matrix);mesh.setColorAt(i,new T.Color(color));
  });
  mesh.castShadow=!!material.isMeshStandardMaterial&&!material.transparent;mesh.receiveShadow=true;parent.add(mesh);return mesh;
 }
 function glasshouse(){
  // Give each wall and roof pitch its own sightline. Metal ribs and glass
  // on a given side leave the view together, with the far side still lit.
  const frame=solid('#ffffff',{metalness:.62,roughness:.37}),iron='#3d6762';
  const pane=new T.MeshPhysicalMaterial({color:'#abdcd5',transparent:true,opacity:.16,roughness:.19,side:T.DoubleSide,depthWrite:false});
  const box=new T.BoxGeometry();
  for(const sign of [-1,1]){
   const side=group(sign*8,0,1,8,true),end=group(0,sign*11,1,10,true);
   const pitch=group(sign*4,0,1,13,true),ribs=[],bars=[],rafters=[];
   const glass=(g,w,h,z,dy,roll=0)=>{
    const p=add(new T.Mesh(box,pane),0,dy,0,g);p.scale.set(w,h,z);p.rotation.z=roll;
   };
   glass(side,.04,8,22,4);glass(end,16,8,.04,4);
   glass(pitch,Math.sqrt(80),.04,22,10,-sign*Math.atan(.5));
   for(let i=-11;i<=11;i+=2){
    ribs.push([0,4,i,.12,8,.12,iron]);
    rafters.push([0,10,i,9,.13,.1,iron,-sign*Math.atan(.5)]);
   }
   for(let i=-8;i<=8;i+=2){
    const h=12-.5*Math.abs(i);
    bars.push([i,h/2,0,.12,h,.12,iron]);
   }
   for(const y of [.5,3.9,8]){
    ribs.push([0,y,0,.12,.13,22,iron]);bars.push([0,y,0,16,.13,.12,iron]);
   }
   for(const u of [-1,0,1])rafters.push([u*3.94,10-sign*u*1.97,0,.1,.1,22,iron]);
   batch(box,frame,ribs,side);batch(box,frame,bars,end);batch(box,frame,rafters,pitch);
  }
 }
 function landscape(id,rand,soil,clearance){
  // Store parts in batches, keeping tall clusters independent where a
  // camera may pass through a grove, arch or bank of planted shelves.
  const sets=new Map(),origin={x:0,z:0};
  let center=origin;
  const push=(key,x,y,z,w,h,d,c,rz=0,ry=0,rx=0)=>{
   if(!sets.has(center))sets.set(center,new Map());
   const parts=sets.get(center);if(!parts.has(key))parts.set(key,[]);
   parts.get(key).push([x-center.x,y,z-center.z,w,h,d,c,rz,ry,rx]);
  };
  const cluster=(x,z,w,h)=>{center={x,z,w,h};};
  const box=(...v)=>push('box',...v),blob=(...v)=>push('blob',...v),stem=(...v)=>push('pole',...v);
  const stone=['#80796e','#b09e85','#a38766','#aea999'],green=['#557740','#689048','#8c9c46','#476e39'];
  const foliage=['tree','shrub','leaf','grass','bamboo','flower'];
  const earth=(x,z,w,y)=>{
   const slopeX=(soil(x+w*.25,z).height-soil(x-w*.25,z).height)*2/w;
   const slopeZ=(soil(x,z+w*.25).height-soil(x,z-w*.25).height)*2/w;
   push('shade',x,y+.014,z,w,1,w,'#ffffff',Math.atan(slopeX),0,-Math.atan(slopeZ));
  };
  const tree=(x,y,z,w,h)=>{
   const tint=.8+.29*rand();
   push('tree',x,y-.05,z,w,h,w*(.8+.34*rand()),new T.Color(.28*tint,.53*tint,.18*tint),0,rand()*tau);
  };
  const pick=a=>a[Math.floor(rand()*a.length)];
  const ring=(r,i,n)=>[Math.sin(tau*i/n)*r,Math.cos(tau*i/n)*r];
  if(id==='greenhouse'){
   glasshouse();
   for(const side of [-1,1])for(let row=-1;row<=1;row++){
    const x=side*5.7,z=row*5.4;cluster(x,z,2.8,2.15);
    box(x,.91,z,2.35,.13,5,'#966840');
    for(const a of [-1,1])for(const b of [-1,1])box(x+a,.44,z+2.2*b,.13,.89,.13,'#415d4e');
    for(let i=-1;i<=1;i++)for(let j=-3;j<=3;j++){
     const u=x+.67*i,v=z+.67*j,h=.27+rand()*.57;
     push('pot',u,1.15,v,.24,.38,.24,'#ba6341');
     stem(u,1.3+h/2,v,.018,h,.018,'#598135');
     for(let k=0;k<5;k++){const a=k*2.4;
      push('leaf',u,1.29+h*(.3+k*.16),v,.2,.18,.33,pick(green),0,a);
     }
    }
   }
  }else if(id==='zen'){
   for(let i=0;i<24;i++){
    const r=2.3+i*.32;
    const m=add(new T.Mesh(new T.TorusGeometry(r,.032,5,90),solid('#a69d85')),0,.012,0);
    m.rotation.x=Math.PI/2;m.scale.x=1.31;
   }
   for(let i=-18;i<=18;i++)box(i*.64,1.05,-8,.59,2.12,.1,'#856444');
   for(let i=0;i<17;i++){
    const a=i*2.4,x=Math.sin(a)*6.3,z=Math.cos(a)*4.9;
    blob(x,.25,z,.93,.45+rand(),.7,pick(stone));blob(x,.21,z+.47,1.12,.29,.82,'#758344');
   }
  }else if(['orchard','bamboo','sunflowers'].includes(id)){
   const n=id==='bamboo'?56:id==='orchard'?36:24;
   for(let i=0;i<n;i++){
    const outer=id==='bamboo'&&i>=28;
    const [x,z]=outer?ring(16+rand()*7,i-28+rand()*.45,28):id==='orchard'?ring((i<12?7:i<24?12:17)+rand(),i%12+(i<12?0:.49),12):ring((i%2?12:7)+rand(),i,id==='bamboo'?28:n);
    if(!clearance(x,z))continue;
    if(outer)center=origin;
    else cluster(x,z,3,id==='bamboo'?10:4.6);
    if(id==='orchard'){
     const y=soil(x,z).height,w=1.65+rand()*.65,h=3.6+rand();
     tree(x,y,z,w,h);earth(x,z,w*1.75,y);
     if(rand()<.67)push('grass',x+.2,y-.026,z+.23,.57,.35,.65,pick(green));
    }else if(id==='bamboo'){
     for(let j=0;j<6;j++){
      const u=x+rand()*3-1.5,v=z+rand()*3-1.5,h=5+rand()*8;
      const bed=soil(u,v);if(!bed.land||!clearance(u,v))continue;
      const floor=bed.height;
      const thick=.067+.056*rand(),lean=.16*(rand()-.5),az=tau*rand(),pitch=.61+.43*rand();
      const dx=-Math.sin(lean)*Math.cos(az),dy=Math.cos(lean),dz=Math.sin(lean)*Math.sin(az);
      const cane=pick(['#68803c','#6c8a4d','#577048','#939549']);
      if(outer){
       stem(u+dx*h/2,floor+dy*h/2-.04,v+dz*h/2,thick,h+.11,thick,cane,lean,az);
       for(let k=1+rand()*2;k<h;k+=1.21)push('bamboo',u+dx*k,floor+dy*k,v+dz*k,1.3,.94,1.38,pick(green),0,k*2.4+j);
       continue;
      }
      earth(u,v,1.45,floor);
      if(rand()<.62)push('grass',u,floor-.04,v,.57,.46*rand()+.22,.58,pick(green),0,az);
      stem(u+dx*h/2,floor+dy*h/2-.04,v+dz*h/2,thick,h+.11,thick,cane,lean,az);
      for(let k=pitch*(.2+rand());k<h;k+=pitch){
       const bx=u+dx*k,by=floor+dy*k,bz=v+dz*k;
       stem(bx,by,bz,thick*1.09,.036,thick*1.09,'#969f5b',lean,az);
       stem(bx,by-.023,bz,thick*1.035,.014,thick*1.035,'#44532e',lean,az);
       if(k>1.8+rand()*2)push('bamboo',bx,by,bz,.9,.78,.92,pick(green),0,k*2.4+j);
      }
     }
    }else for(let j=0;j<32;j++){
     const u=x+rand()*4-2,v=z+rand()*4-2,h=.84+rand();
     const y=soil(u,v).height;
     stem(u,y+h/2,v,.021,h,.021,'#597f29');
     for(let k=0;k<3;k++)push('leaf',u,y+h*(.32+k*.16),v,.24,.23,.42,pick(green),0,k*2.4+i);
     const az=rand()*1.23-.6,nod=rand()*.69-.21,r=.176+rand()*.105;
     push('flower',u,y+h,v,r,r,r,pick(['#fba912','#f4c034','#ef9211']),0,az,nod);
     push('fruit',u+.03*Math.sin(az),y+h-.03*Math.sin(nod),v+.03*Math.cos(az),.46*r,.46*r,.21*r,'#613915',0,az,nod);
    }
   }
  }else if(id==='salt'){
   for(let a=-9;a<=9;a++)for(let b=-9;b<=9;b++){
    const x=a*1.73+(b%2)*.865,z=b*1.5;
    push('hex',x,.016,z,.987,.038,.987,pick(['#e5e0d7','#d5d9db','#efeee6']));
   }
  }else if(id==='ruins'||id==='aqueduct'||id==='arch'){
   const arch=id==='arch',ruins=id==='ruins',width=arch?5.1:2.34;
   const z=arch?-5.8:-8,span=arch?1:5;
   for(let j=-span;j<=span;j++){
    const x=(2*j+1)*width,base=soil(x,z).height,h=(arch?5:ruins?2.5+rand()*4:5.5);
    cluster(x,z,width,8);
    const low=Math.min(base,h-.4);
    if(arch)blob(x,(h+low)*.5,z,1.74,h-low,1.43,'#ad6244');
    else {
     push(ruins?'pole':'box',x,(h+low)*.5,z,.85,h-low,.88,pick(stone));
     box(x,h,z,1.36,.46,1.3,'#b6a58b');
    }
    if(j===span)break;
    if(ruins){blob(x+1,.25,z+.5,1.1,.64,.92,pick(stone));continue;}
    for(let k=0;k<=18;k++){
     const a=Math.PI*k/18;
     box(x+width+width*Math.cos(a),h+width*Math.sin(a),z,width*.26,width*.36,arch?2:1.23,arch?'#c37f50':pick(stone),a);
    }
    if(!arch)box(x+width,h+width+.37,z,width*2+.1,.68,1.33,'#91897d');
   }
  }else if(['paddies','vineyard','tea'].includes(id)){
   for(let j=-12;j<=12;j++)for(let i=-22;i<=22;i++){
    const x=i*.84,z=j*1.54+(id==='vineyard'?0:Math.sin(x*.3)+.02*x*x);
    const y=soil(x,z).height;
    if(Math.hypot(x,z)<3.2||!clearance(x,z))continue;
    if(id==='vineyard'){
     if(i%4===0)stem(x,y+.81,z,.064,1.86,.064,'#76553d');
     const right=soil(x+.42,z).height,left=soil(x-.42,z).height;
     box(x,(left+right)/2+1,z,Math.hypot(.87,right-left),.054,.068,'#634a3a',Math.atan2(right-left,.84));
     stem(x,y+.48,z,.032,1.16,.032,'#675137',.13);
     push('shrub',x,y+.57,z,.61,1.04,.43,pick(green),0,rand()*tau);
     const bunch=x+.41*(rand()-.5),drop=y+.94+rand()*.18,grape=pick(['#604767','#372b4c','#47324e']);
     for(let k=0;k<9;k++){
      const r=.088*(1-k/11);
      push('berry',bunch+r*Math.sin(k*2.4),drop-k*.029,z+.28+r*Math.cos(k*2.4),.053,.061,.053,grape);
     }
    }else if(id==='tea')push('shrub',x,y-.04,z,.67,.76+.23*rand(),.58,pick(green),0,rand()*tau);
    else push('grass',x,y-.035,z,.53,.46,.47,'#a2c44b',0,rand()*tau);
    earth(x,z,id==='paddies'?.7:1.58,y);
   }
  }else if(['skyland','moon'].includes(id)){
   if(id==='moon'){
    const globe=add(new T.Mesh(new T.SphereGeometry(9,48,24),solid('#3583b4',{emissive:'#194669',fog:false})),-49,7,-87);
    const clouds=[];
    for(let i=0;i<76;i++){
     const a=rand()*tau,b=(rand()-.5)*2.6;
     clouds.push([8.9*Math.cos(b)*Math.sin(a),8.9*Math.sin(b),8.9*Math.cos(b)*Math.cos(a),2,.61,.72,i%2?'#89ae80':'#dbedf5',.2,a,-b]);
    }
    batch(new T.IcosahedronGeometry(1),solid('#ffffff',{fog:false}),clouds,globe);
    animate.push(t=>globe.rotation.y=.031*t);
   }else for(let i=0;i<24;i++){
    const [x,z]=ring(14+rand()*30,i,24),r=1+rand()*4,h=-11+rand()*17;
    push('island',x,h-r,z,r,r*2,r,'#796553');
    blob(x,h,z,r*1.1,.57,r*1.1,'#82a558');
    tree(x,h+.34,z,1.1,2.98);
   }
  }else if(id==='reef'){
   for(let i=0;i<100;i++){
    const [x,z]=ring(3+rand()*14,i,100),y=soil(x,z).height,c=pick(['#f67977','#a65394','#ffaf50']);
    for(let k=-2;k<=2;k++)stem(x+k*.23,y+.55,z,.09,1.5+rand(),.094,c,-k*.29);
   }
   const bubbles=[];
   for(let i=0;i<160;i++)bubbles.push([rand()*26-13,rand()*15,rand()*26-13,.051,.051,.051,'#cefaff']);
   const foam=batch(new T.IcosahedronGeometry(),new T.MeshBasicMaterial({transparent:true,opacity:.6}),bubbles);
   animate.push(t=>foam.position.y=Math.sin(t*.51)*2);
  }else if(id==='volcano'){
   // Follow the same sinuous depression as the height field, sampling both
   // banks independently. The emissive core moves through a broken crust.
   const clock={value:0},p=[],uv=[],index=[],vents=[];
   const channel=z=>4-1.65*Math.sin(z*.24);
   const radius=z=>.64+.14*Math.sin(.82*z)+.085*Math.sin(z*2.4);
   for(let j=0;j<=300;j++){
    const z=j*.15-22.5,x=channel(z);
    for(let i=0;i<=8;i++){
     const side=i*.25-1,u=x+side*radius(z);
     p.push(u,soil(u,z).height+.115+.11*(1-side*side),z);uv.push(side,z);
     const k=j*9+i;
     if(i&&j)index.push(k-10,k-1,k,k-10,k,k-9);
    }
    const v=x+(rand()-.5)*radius(z);
    if(!compact||j%2===0)vents.push([v,soil(v,z).height+.21,z]);
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);
   const molten=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{clock,drift:{value:nature.flow}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:nature.advect+`
     uniform float clock;varying vec2 v;
     void main(){
      vec2 uv=v*vec2(.46,.32)-vec2(0.,clock*.14);
      vec4 hot=turbulence(uv,clock*.27,vec2(0.,.32));
      float crust=turbulence(uv*1.68+hot.rg*.14,clock*.19,vec2(0.,.19)).a;
      float heat=(1.-smoothstep(.38,1.18,abs(v.x)))*(.31+hot.b*.83);
      heat*=1.-.83*smoothstep(.49,.83,crust);
      vec3 c=mix(vec3(.046,.014,.009),vec3(2.5,.14,.003),smoothstep(.05,.57,heat));
      gl_FragColor=vec4(c+vec3(.56,1.2,.2)*smoothstep(.4,.98,heat),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
     }`});
   add(new T.Mesh(g,molten)).name='Lava channel';
   add(nature.plume('lava',vents,clock)).name='Rising embers';
   animate.push(t=>clock.value=t);
   add(new T.PointLight('#ff6826',29,11),3,.82,-1);
  }else if(['stacks','hoodoos','scree','quarry','crevasse','cornice','fjord','canyon','mesa','moon','crater'].includes(id)){
   const ice=['cornice','crevasse','fjord'].includes(id);
   for(let i=0;i<85;i++){
    const [x,z]=ring(4.6+rand()*20,i,85),y=soil(x,z).height;
    if(!clearance(x,z))continue;
    if(id==='hoodoos'||id==='stacks'){
     if(id==='stacks'&&(y>-.2||i%4!==0))continue;
     const h=2+rand()*5+Math.max(0,-y);
     cluster(x,z,1.5,h);
     push('stack',x,y+h*.43,z,.72,h,.72,id==='stacks'?'#616055':'#bf7f57');
     blob(x,y+h*.92,z,1.07,.52,1.2,id==='stacks'?'#919368':'#a0573b');
    }else {
     const r=.15+rand()**2*(ice?1.45:1.03);
     if(id==='quarry')box(x,y+.14,z,r*2,r*1.4,r,pick(stone));
     else blob(x,y,z,r,ice?2*r:r*.8,r,ice?'#bce0f3':pick(stone),rand(),i);
    }
   }
  }else if(['karst','valley','islands','atoll','gorge','badlands','dunes'].includes(id)){
   for(let i=0;i<110;i++){
    const [x,z]=ring(4+rand()*24,i,110),s=soil(x,z);if(!s.land||!clearance(x,z))continue;
    const dry=id==='badlands'||id==='dunes';
    const h=dry?rand()*.75:1+rand()*2;
    if(!dry)tree(x,s.height,z,.48+h*.24,h+.45);
    else push('shrub',x,s.height-.035,z,.72,h+.32,.7,'#b8975f',0,rand()*tau);
    earth(x,z,1.6,s.height);
   }
  }
  const geometries={box:()=>nature.masonry(),pole:()=>new T.CylinderGeometry(1,1,1,12),pot:()=>new T.CylinderGeometry(1,.68,1,8),
   berry:()=>new T.SphereGeometry(1,6,4),shade:()=>new T.PlaneGeometry().rotateX(-Math.PI/2),fruit:()=>new T.IcosahedronGeometry(1,1),
   hex:()=>new T.CylinderGeometry(1,1,1,6),
   stack:()=>nature.displace(new T.CylinderGeometry(.7,1.2,1,28,12),2),island:()=>nature.displace(new T.CylinderGeometry(1,.08,1,24,12),7)};
  const geos={},mats={};
  for(const [c,parts] of sets){
   const g=c===origin?root:group(c.x,c.z,c.w,c.h);
   for(const [key,rows] of parts){
    const plant=foliage.includes(key);
    const material=mats[key]??=(plant?nature.leaves():key==='shade'?nature.contact():solid('#ffffff'));
    if(key==='pole')material.userData.finish=id==='bamboo'?'cane':'timber';
    if(['stack','island','hex','blob'].includes(key))material.userData.mineral=true;
    const count=key==='blob'||key==='tree'||key==='shrub'?Math.min(4,rows.length):1;
    for(let j=0;j<count;j++){
     const v=count===1&&key==='tree'?Math.floor(rand()*4):j;
     const geometry=geos[key+v]??=(plant?nature.plant(key,v):key==='blob'?nature.rock(v):geometries[key]());
     const instances=count===1?rows:rows.filter((_,k)=>k%count===j);
     const mesh=batch(geometry,material,instances,g);
     if(id==='orchard'&&key==='tree'){
      // Anchor each stem and apple to a terminal branch after applying the
      // exact scale, position and rotation of the corresponding tree.
      const fruit=[],stems=[],transform=new T.Matrix4();
      instances.forEach((_,i)=>{
       mesh.getMatrixAt(i,transform);
       for(const tip of geometry.userData.buds){
        if(rand()<.46)continue;
        const {x,y,z}=tip.clone().applyMatrix4(transform),r=.065+.034*rand(),drop=.14+.22*rand();
        stems.push([x,y-drop*.5,z,.009,drop,.009,'#6d4c2f']);
        fruit.push([x,y-drop,z,r,r*1.07,r,pick(['#c04d31','#ce6e32','#a13820'])]);
       }
      });
      if(fruit.length){
       batch(geos.apples??=new T.SphereGeometry(1,10,7),mats.apples??=solid('#ffffff'),fruit,g);
       batch(geos.stems??=new T.CylinderGeometry(1,1,1,4),mats.apples,stems,g);
      }
     }
    }
   }
  }
 }
 // Reuse a batch per shape and sightline, so walls can fade independently.
 function district(place,variant,random,soil,night){
  const groups=new Map(),wood='#835539',stone='#938574',rust='#925337',iron='#465055';
  let parent=root;
  function section(x,z,w,h,wall=false){
   parent=group(x,z,w,h,wall);
  }
  function piece(type,x,y,z,w,h,d,c,rz=0,ry=0,rx=0){
   if(!groups.has(parent))groups.set(parent,new Map());
   const parts=groups.get(parent);
   if(!parts.has(type))parts.set(type,[]);
   parts.get(type).push([x-parent.position.x,y,z-parent.position.z,w,h,d,c,rz,ry,rx]);
  }
  const box=(...a)=>piece('box',...a),post=(...a)=>piece('post',...a),
   glow=(...a)=>piece('light',...a),rock=(...a)=>piece('rock',...a);
  function road(x,z,w,l){
   box(x,.026,z,w,.07,l,'#43484c');
   for(const s of [-1,1])box(x+s*(w/2-.26),.066,z,.095,.018,l,'#d6ccaa');
   for(let j=-l/2;j<l/2;j+=5)box(x,.07,z,.12,.02,2.5,'#eedba1');
  }
  function lamp(x,z){
   post(x,2.8,z,.065,5.6,.065,iron);
   box(x-.58,5.55,z,1.32,.095,.095,iron);
   glow(x-1.12,5.45,z,.65,.14,.3,night?'#ffd27b':'#ede3c8');
  }
  function hall(tomb){
   const wall=tomb?'#615546':'#cab77b',floor=tomb?'#534e49':'#a08c51',lamp=tomb?'#ff9a3b':'#fff6ce';
   parent=root;
   for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
    const x=i*3.2,z=j*3.2;
    if(i||j)box(x,.025,z,3.19,.05,3.19,floor);
    if(tomb&&Math.abs(i)<2&&Math.abs(j)<2)continue;
    glow(x,9.86,z,.36,.06,2.14,lamp);
   }
   for(let j=-3;j<=3;j++){
    section(0,j*6.4,22,10,true);
    box(0,10,j*6.4,42,.2,6.4,wall);
    for(let k=-16;k<=16;k+=3.2)box(k,9.84,j*6.4,.06,.15,6.4,floor);
   }
   for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
    const x=i*6.4,z=j*6.4,r=Math.hypot(x,z);
    if(r<7||r<16&&(tomb||random()<.46))continue;
    section(x,z,4,10,true);
    const side=Math.abs(i)===3||Math.abs(j)<3&&random()<.48;
    const w=side?.42:6.53,d=side?6.53:.42;
    box(x,5,z,w,10,d,wall);box(x,.15,z,w+.13,.3,d+.13,floor);
    if(!tomb)for(let k=-7;k<=7;k++)box(x+(side?0:k*.42),5,z+(side?k*.42:0),side?.44:.026,9.6,side?.026:.44,'#b4a066');
   }
   if(tomb){
    for(const s of [-1,1])for(let j=-2;j<=2;j++){
     const x=s*6.4,z=j*5.2;
     section(x,z,1.4,10,true);
     post(x,5,z,.53,10,.53,'#813d2b');
     for(const y of [.35,8.5,9.3])box(x,y,z,1.55,.55,1.55,stone);
     box(x,9.65,z,1.25,.65,5.25,wood);
     post(x-s,2,z,.21,4,.21,'#8a7341');
     glow(x-s,4,z,.48,.72,.48,lamp);
     // Stone guardians and bronze lamp stands line a sunken processional aisle.
     box(x-s*2,.35,z,1.3,.7,1.2,stone);
     post(x-s*2,1.5,z,.42,1.7,.42,'#756656');
     rock(x-s*2,2.68,z,.38,.5,.38,stone);
     box(x-s*2,3.1,z,.93,.22,.84,iron);
    }
    section(0,-11,4,6,true);
    for(let i=0;i<6;i++)box(0,.18*i,-9-i*.5,7-i*.35,.36,.64,stone);
    for(const [y,w,h] of [[1.3,4.9,.44],[2,4.5,1.2],[2.77,4.9,.33],[3.07,4.5,.35]])
     box(0,y,-12,w,h,2.25,'#66402d');
    for(const x of [-1.7,-.9,.9,1.7])box(x,2,-12,.13,1.58,2.31,'#b49353');
   }
   add(new T.PointLight(lamp,tomb?72:145,24),0,7,1);
  }
  function ruin(x,z,w,levels,angle,palette,vines){
   const cs=Math.cos(angle),sn=Math.sin(angle),base=soil(x,z).height;
   section(x,z,w*.68,levels*3.1,true);
   const brick=(u,y,v,width,height,depth,color,roll=0)=>box(x+u*cs+v*sn,y+base,z-u*sn+v*cs,width,height,depth,color,roll,angle);
   const n=Math.round(w/1.15);
   // Uneven courses, window voids, lintels, return walls and collapsed floors.
   for(let i=0;i<n;i++){
    const u=(i-n/2+.5)*1.15,rows=Math.floor((.38+.6*random())*levels*6);
    for(let k=0;k<rows;k++){
     if(i%3===1&&k%6>=1&&k%6<=4)continue;
     brick(u+.08*(k%2),.245+.5*k,0,1.135,.48,.82,palette[(k+i)%3]);
     if(i===0||i===n-1)for(let l=1;l<4&&k<rows-l;l++)brick(u,.25+.5*k,l,1.06,.475,.96,palette[k%3]);
    }
    if(i%3===0)brick(u,.5*rows,.12,1.38,.28,1.1,palette[1],.11*(random()-.5));
    if(vines)for(let j=0;j<5;j++)rock(x+u*cs+.65*sn,base+rows*.5-j*.5,z-u*sn+.65*cs,.46,.69,.24,j%2?'#476639':'#628246');
   }
   for(let j=0;j<12;j++)brick((random()-.5)*w,.15+random()*.32,random()*3.3,1.14,.45,.85,palette[j%3],random()*.7);
  }
  if(place==='ruins'){
   if(variant==='tomb')hall(true);
   else if(variant!=='pillars'){
    const wild=variant==='jungle',dry=variant==='desert';
    const stonework=dry?['#c4996b','#d2ae7a','#b9865b']:wild?['#555e48','#707d59','#938c69']:['#908377','#776d66','#a79f8d'];
    for(let j=0;j<11;j++){
     const a=j*2.4,r=j<4?10:17+j*.46;
     ruin(Math.sin(a)*r,-Math.cos(a)*r,7+random()*4,2+j%3,-a,stonework,wild);
    }
    if(dry||wild){
     section(-9,-19,9,10,true);
     for(let j=0;j<11;j++)box(-9,j*.73,-19,17-j,1,16-j,stonework[j%3]);
    }
   }
  }
  if(place==='city'&&variant!=='square'){
   const parking=variant==='parking';
   for(const sign of [-1,1]){
    section(4.14*sign,0,2.3,2);
    box(4.14*sign,.17,0,4.07,.055,10.5,'#505252');
    for(let j=-2;j<=2;j++){
     if(parking)box(4.15*sign,.211,j*2.4,4.07,.02,.082,'#ede8cc');
     else box(4.15*sign,.21,j*2.4,.09,.015,1.15,'#fbefcf');
    }
    for(const z of [-3.5,1.25]){
     const x=sign*4.2,a=parking?Math.PI/2:0,body=z<0?'#a64d39':'#3b657b';
     box(x,.72,z,1.64,.72,3.65,body,0,a);box(x,1.29,z,1.48,.55,2.13,'#293944',0,a);
     box(x,1.61,z,1.51,.1,2.16,body,0,a);
     for(const u of [-.8,.8])for(const v of [-1.17,1.17])post(x+(parking?v:u),.49,z+(parking?u:v),.33,.21,.33,'#232525',Math.PI/2,a);
    }
   }
  }
  if(place==='west'){
   for(let j=0;j<14;j++){
    const a=j*2.4,x=46*Math.sin(a),z=46*Math.cos(a),h=6+random()*13;
    for(let i=0;i<7;i++)piece('butte',x,h*i/7,z,9-i*.74,h/6,7-i*.56,i%3?'#ac694e':'#c17e57');
   }
   if(variant==='town')for(const s of [-1,1])for(let j=-3;j<=3;j++){
    const x=s*10,z=j*6.9,h=4+random()*2;
    section(x,z,4.3,h+1,true);
    const c=['#89462f','#be935d','#718082','#9c7d5f'][j+3&3];
    box(x,h/2,z,5.6,h,6.42,c);
    box(x-s*2.8,h*.57,z,.27,h*1.14,6.6,wood);
    box(x-s*3,h*.93,z,.22,.91,5.24,'#e4c792');
    box(x-s*3.8,2.91,z,2.47,.19,6.74,'#584739',0,s*.12);
    box(x-s*3.8,.2,z,2.44,.4,6.68,wood);
    for(const v of [-2.86,2.86])box(x-s*4.8,1.62,z+v,.16,2.65,.16,wood);
    for(const v of [-2,0,2]){
     box(x-s*2.98,1.51,z+v,.16,v?1.36:2.4,1.36,v?'#253034':'#392417');
     if(v)box(x-s*3.08,1.5,z+v,.1,.08,1.36,c);
    }
   }
   for(let j=0;j<42;j++){
    const a=j*2.4,r=4.6+random()*27,x=Math.sin(a)*r,z=Math.cos(a)*r;
    if(variant==='town'&&Math.abs(x)<14)continue;
    const h=1+random()*3;section(x,z,1.4,h);
    post(x,h/2,z,.21,h,.21,'#4f7953');
    for(const s of [-1,1]){
     post(x+s*.33,h*.48,z,.12,.7,.12,'#627847',Math.PI/2);
     post(x+s*.64,h*.61,z,.13,h*.32,.13,'#637950');
    }
   }
  }
  if(place==='waste'){
   for(let i=0;i<16;i++){
    const a=i*2.4,r=11+random()*13,x=Math.cos(a)*r,z=Math.sin(a)*r;
    section(x,z,2.8,13);
    const h=variant==='refinery'?6+random()*14:2+random()*3;
    post(x,h*.42,z,1.72,h,1.72,iron);
    for(let j=0;j<4;j++)post(x,h*(.2+j*.22),z,1.8,.22,1.8,rust);
    post(x*.79,h*.6,z*.79,.53,r*.47,.53,rust,Math.PI/2,-a);
    post(x*.58,h*.3,z*.58,.53,h*.6,.53,rust);
    if(variant==='refinery')for(let k=0;k<5;k++)post(x+1.3,h+1.6*k,z,.66,1.6,.66,k%2?rust:'#ddd2b2');
   }
   // Emit only above submerged ground, including the smaller tributaries.
   const vents=[],clock={value:0};
   for(let i=0;i<2500&&vents.length<(compact?220:480);i++){
    const x=random()*32-16,z=random()*32-16;
    if(soil(x,z).height<-.105)vents.push([x,-.048,z]);
   }
   if(vents.length){
    add(nature.plume('acid',vents,clock)).name='Acid bubbles and vapour';
    animate.push(t=>clock.value=t);
   }
   add(new T.PointLight('#b0ff32',45,16),3,.8,2);
  }
  if(place==='apocalypse'){
   for(let j=0;j<24;j++){
    const a=j*2.4,r=12+Math.floor(j/6)*12,x=Math.sin(a)*r,z=Math.cos(a)*r;
    ruin(x,z,9,3+j%4,-a,['#696661','#545655','#89817a'],j%2===0);
    if(j>5){
     const h=14+random()*30;
     for(let k=0;k<4;k++)box(x-3+k*2,h*.45,z,1.2,h,1.3,iron);
     for(let k=1;k<h/3;k++)box(x,3*k,z,9-random()*2,.36,7,'#858681',k>h/3-3?random()*.26:0);
    }
   }
  }
  if(place==='liminal'){
   if(variant==='backrooms')hall(false);
   else if(variant==='suburbs'){
    const ring=add(new T.Mesh(new T.RingGeometry(4,10,84).rotateX(-Math.PI/2),solid('#525458')),0,.09,0);
    ring.receiveShadow=true;
    for(let j=0;j<56;j++){
     const a=j*2.4,r=18+Math.floor(j/12)*12,x=r*Math.sin(a),z=r*Math.cos(a);
     section(x,z,5,6,true);
     box(x,1.8,z,7,3.6,6,'#c8bd9e',0,a);
     for(const s of [-1,1]){
      box(x+s*2*Math.cos(a),4.3,z-s*2*Math.sin(a),4.7,.33,7,'#5c5450',-s*.41,a);
      box(x+s*2*Math.cos(a)-3.05*Math.sin(a),2,z-s*2*Math.sin(a)-3.05*Math.cos(a),1.4,1.42,.18,night?'#ffcc76':'#455665',0,a);
     }
     if(j<12)lamp(10.6*Math.sin(a),10.6*Math.cos(a));
    }
   }else{
    road(-6,0,6.4,155);
    for(let j=-7;j<=7;j++){
     const z=j*10;section(5,z,2,7);lamp(-2.2,z);
     post(5,3.5,z,.12,7,.12,wood);
     box(5,6.6,z,2.8,.14,.16,wood);
     for(const x of [4,5,6])for(let k=0;k<8;k++){
      const t=(k+.5)/8;box(x,6.7-.8*Math.sin(t*Math.PI),z+t*10,.035,.035,1.3,iron,0,0,.25*Math.cos(t*Math.PI));
     }
    }
   }
  }
  if(place==='cave'&&variant==='mine'){
   for(let i=-4;i<=4;i++){
    const z=i*4;section(0,z,6,8,true);
    for(const side of [-1,1]){
     box(5*side,3.6,z,.44,7.3,.49,wood);
     box(4.3*side,6.45,z,.38,2.1,.4,wood,-side*.78);
    }
    box(0,7.4,z,11,.54,.52,wood);
    glow(-3,6.82,z,.47,.48,.48,'#ffe4ac');
   }
   parent=root;
   for(const x of [-3.6,-2.6])box(x,.15,0,.12,.22,35,iron);
   for(let j=-18;j<18;j++)box(-3.1,.07,j,1.94,.15,.23,wood);
  }
  const shapes={box:()=>nature.masonry(),post:()=>new T.CylinderGeometry(1,1,1,12),
   rock:()=>nature.rock(5),butte:()=>nature.displace(new T.CylinderGeometry(.94,1,1,28,12),8),light:()=>new T.BoxGeometry()};
  const geos={},mats={};
  for(const [g,sets] of groups)for(const [type,rows] of sets){
   const geometry=geos[type]??=shapes[type]();
   const material=mats[type]??=(type==='light'?new T.MeshBasicMaterial():solid('#ffffff'));
   if(type==='post'&&place==='waste')material.userData.finish='oxide';
   if(type==='rock'||type==='butte')material.userData.mineral=true;
   const mesh=batch(geometry,material,rows,g);
   mesh.castShadow=type!=='light'&&Math.hypot(g.position.x,g.position.z)<25;
  }
 }
 function roof(random,night,architecture){
  const boxes=[],lights=[],towers=[],lit=night?1:.28;
  const box=(...r)=>boxes.push(r);
  // The terrace ends at a parapet. The tower continues down to the
  // streets, with the neighbouring rooftops at different elevations.
  box(0,-46.22,0,18,92,16,'#304050');
  box(0,-.13,0,18.3,.24,16.3,'#969799');
  for(let i=-8;i<9;i++)for(let j=-7;j<8;j++)
   box(i,-.025,j,.987,.05,.987,(i+j)%2?'#adaeac':'#b6b6b2');
  for(const s of [-1,1]){
   box(0,.24,s*7.8,18,.5,.34,'#73828b');box(s*8.8,.24,0,.35,.5,16,'#73828b');
   for(const y of [.75,1.04]){
    box(0,y,s*7.8,17.7,.052,.052,'#283844');box(s*8.8,y,0,.052,.052,15.6,'#283844');
   }
   for(let i=-8;i<=8;i+=2){
    box(i,.75,s*7.8,.06,.64,.06,'#314553');box(s*8.8,.75,i,.06,.64,.06,'#314553');
    lights.push([i,.42,s*7.59,.52,.055,.06,'#ffcc79']);
   }
  }
  for(const [r,h,y,c] of [[1.78,.22,.1,'#616974'],[1.86,.09,.23,'#b0b6b5'],[1.64,.04,.29,'#504136']])
   add(new T.Mesh(new T.CylinderGeometry(r,r,h,48),solid(c)),0,y,0);
  for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
   if(!i&&!j)continue;
   const x=i*16+(random()-.5)*3,z=j*15+(random()-.5)*3,r=Math.hypot(x,z);
   const w=6+random()*5,d=6+random()*5,y=(r<26?-19:10)-random()*48;
   const historic=architecture==='european';
   const tint=historic?new T.Color('#96745e').lerp(new T.Color('#efd8ad'),random()):new T.Color('#1d3047').lerp(new T.Color('#728598'),random()*.7);
   towers.push([x,(y-92)/2,z,w,92+y,d,tint]);
   if(historic){
    towers.push([x,y,z,w+.36,.55,d+.4,'#d4c4a7'],[x-w*.31,y+2,z,.79,4,.78,'#814735']);
    for(const side of [-1,1])towers.push([x+side*w*.25,y+w*.118,z,w*.61,.45,d+.36,'#8a4534',-side*.45]);
   }else towers.push([x,y+.85,z,w*.56,1.7,d*.62,'#46586b']);
   if(!historic&&random()<.27){
    towers.push([x,y+3,z,.18,6,.18,'#647680']);
    lights.push([x,y+6,z,.32,.32,.32,'#ff5c59']);
   }
   for(let h=y-1.5;h>Math.max(-62,y-32);h+=compact?-4:-2.5){
    for(let k=-1;k<=1;k++){
     if(random()<.61)lights.push([x+k*w*.29,h,z-Math.sign(z)*d*.505,w*.2,1,.1,random()<.8?'#ffd695':'#acf1ff']);
     if(random()<.61)lights.push([x-Math.sign(x)*w*.505,h,z+k*d*.29,.1,1,d*.2,random()<.8?'#ffca86':'#c5ebff']);
    }
   }
  }
  batch(new T.BoxGeometry(),solid('#ffffff'),boxes);
  batch(new T.BoxGeometry(),solid('#ffffff',{fog:false}),towers);
  batch(new T.BoxGeometry(),new T.MeshBasicMaterial({color:new T.Color().setScalar(lit),fog:false}),lights);
  add(new T.Mesh(new T.CircleGeometry(204,48).rotateX(-Math.PI/2),solid('#1d2734',{fog:false})),0,-91,0);
 }
 function cavern(random,variant){
  const ice=variant==='ice',mine=variant==='mine',lime=variant==='limestone';
  const stone=solid('#ffffff',{side:T.DoubleSide});
  const walls=[0,1,2].map(i=>nature.rock(7+i,compact?5:8)),crystals=[];
  stone.userData.mineral=true;
  const palette=ice?['#648799','#accfdd','#649db4','#7ba7bc']:lime?['#bda885','#c9bfae','#a4886e','#978475']:mine?['#534a3e','#6e5c47','#443a32','#372e2a']:['#514e57','#4a4753','#615c64','#484958'];
  // The narrowing upper rings leave an opening directly over the crown.
  for(let i=0;i<18;i++){
   const a=i*tau/18,x=Math.sin(a),z=Math.cos(a);
   const g=group(12*x,12*z,3.8,18,true),rows=[];
   for(let j=0;j<6;j++){
    const inset=j<3?random():1+(j-3)*2.1;
    const size=3.2+random();
    rows.push([-inset*x,j*3.15,-inset*z,size,3.45,size,
     palette[(i+j)%4],.25*random(),a]);
   }
   batch(walls[i%3],stone,rows,g);
   // A box enclosing the whole vault also contains part of the empty room.
   g.userData.slices=rows.map(([u,y,v,w,h,d])=>new T.Box3().setFromCenterAndSize(
    new T.Vector3(g.position.x+u,y,g.position.z+v),new T.Vector3(2*w+.94,2*h+.9,2*d+.94)));
   const teeth=[];
   for(let n=0;n<5;n++){
    const t=a+(random()-.5)*.36,r=6.7+random()*2,H=1+random()*5;
    teeth.push([r*Math.sin(t)-12*x,15-H/2,r*Math.cos(t)-12*z,.26+random(),H,.57,palette[n%4],Math.PI]);
   }
   batch(nature.displace(new T.ConeGeometry(1,1,10,5),i),stone,teeth,g);
   if(lime||mine)continue;
   for(let k=0;k<9;k++){
    const r=4.6+random()*3.8,t=a+(random()-.5)*.19,h=.28+random()**2*1.8;
    crystals.push([r*Math.sin(t),h*.33,r*Math.cos(t),.1+h*.09,h,.16,ice?'#c3efff':k%3?'#63d2c4':'#b19ade',(random()-.5)*.96,t]);
   }
  }
  if(crystals.length){
   const gem=solid('#ffffff',{emissive:'#206b73',metalness:.24,roughness:.18,flatShading:true});
   gem.userData.gem=true;
   // Six-sided mineral growth with a slanted cap and hard facets.
   const facets=new T.CylinderGeometry(.81,1.,1.1,6,4).toNonIndexed();
   const verts=facets.attributes.position;
   for(let i=0;i<verts.count;i++){
    const x=verts.getX(i),y=verts.getY(i),z=verts.getZ(i);
    const scale=y>.5?.065:y>.2?.89:1;
    verts.setXYZ(i,scale*x+.12*y,y+(y>.5?.15:.0)+x*.075,scale*z);
   }
   facets.computeVertexNormals();
   batch(facets,gem,crystals);
  }
  add(new T.PointLight(mine||lime?'#ffb86b':'#72ebfd',28,12),-4,1,-3);
  add(new T.PointLight(mine||lime?'#ffdfa3':ice?'#65c8ff':'#ba99ff',18,10),4,1.2,2);
  const dust=new T.BufferGeometry(),xyz=[];
  for(let i=0;i<280;i++)xyz.push((random()-.5)*5,random()*13,(random()-.5)*5);
  dust.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  const motes=add(new T.Points(dust,new T.PointsMaterial({color:'#bff9ff',size:.031,transparent:true,opacity:.62,depthWrite:false})));
  animate.push(t=>{motes.rotation.y=t*.047;motes.position.y=Math.sin(t*.35)*.4;});
 }
 function orbit(random){
  const planet=add(new T.Group(),-42,7,-74);
  planet.rotation.z=.36;
  const sphere=new T.SphereGeometry(11,64,36),colors=[];
  const p=sphere.attributes.position;
  for(let j=0;j<p.count;j++){
   const lat=p.getY(j)+.32*Math.sin(p.getX(j)*.63);
   const c=new T.Color('#b97bba').lerp(new T.Color('#ffd9af'),.48+.27*Math.sin(lat*2)+.21*Math.cos(lat*5));
   colors.push(c.r,c.g,c.b);
  }
  sphere.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  add(new T.Mesh(sphere,solid('#ffffff',{vertexColors:true,emissive:'#542e55',fog:false})),0,0,0,planet);
  for(const [r,w,opacity] of [[13,2,.35],[15.4,4,.64],[20,.4,.69],[21,1,.27]]){
   const ring=new T.Mesh(new T.RingGeometry(r,r+w,128),new T.MeshBasicMaterial({color:'#ffe5c2',side:T.DoubleSide,fog:false,transparent:true,opacity,depthWrite:false}));
   ring.rotation.x=1.33;planet.add(ring);
  }
  add(new T.Mesh(new T.SphereGeometry(3.1,32,16),new T.MeshBasicMaterial({color:'#a6e1df',fog:false})),-1,8,-79);
  const skyrocks=[],shards=[];
  for(let i=0;i<78;i++){
   const a=random()*tau,r=12+random()*45,size=.24+random()**3*3;
   skyrocks.push([Math.sin(a)*r,3+random()*12,Math.cos(a)*r,size,1.65*size,size,'#745273',a,a*.5]);
  }
  const belt=batch(new T.OctahedronGeometry(),solid('#ffffff',{flatShading:true}),skyrocks);
  animate.push(t=>{belt.position.y=.52*Math.sin(t*.51);belt.rotation.y=t*.006;});
  for(let i=0;i<340;i++){
   const a=random()*tau,r=2.4+random()*24;
   shards.push([Math.cos(a)*r,0,Math.sin(a)*r,.13,.3+random()**3*2,.13,i%4?'#74ebdf':'#ed84d6',random()*.65,a]);
  }
  batch(new T.OctahedronGeometry(),solid('#ffffff',{emissive:'#165666'}),shards);
  add(new T.PointLight('#56e6d7',26,13),-2,1.3,3);
 }
 function aurora(random,sample){
  // Overlapping curtains modulate their vertical folds independently.
  for(let i=0;i<3;i++){
   const material=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time:{value:0},tint:{value:new T.Color(['#41edc3','#6dc6ff','#c27df0'][i])}},
    vertexShader:`varying vec2 v;uniform float time;
     void main(){v=uv;vec3 p=position;float a=uv.x*6.283185;
      p.y+=sin(a*3.+time)*3.+2.*sin(a*7.-time*.5);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 v;uniform vec3 tint;uniform float time;
     void main(){float a=v.x*6.283185;
      float ray=.53+.26*sin(90.*a+time)+.18*cos(a*57.-time);
      float edge=smoothstep(0.,.13,v.y)*(1.-smoothstep(.08,.94,v.y));
      gl_FragColor=vec4(tint,ray*edge*(.44+.2*sin(7.*a+time)));}`
   });
   add(new T.Mesh(new T.CylinderGeometry(73+i*6,68+i*6,22,160,1,true),material),0,12+i*2,0);
   animate.push(t=>material.uniforms.time.value=t*.17+2*i);
  }
  const ice=[];
  for(let i=0;i<104;i++){
   const a=random()*tau,r=10+random()*29,x=r*Math.cos(a),z=r*Math.sin(a);
   ice.push([x,sample(x,z).height-.5,z,.64+random(),1+random()*4,1.35,i%2?'#a4deef':'#72b7d8',(random()-.5)*.8,a]);
  }
  batch(new T.CylinderGeometry(.48,1,1,5),solid('#ffffff',{flatShading:true,roughness:.32}),ice);
 }
 function fireflies(random,soil){
  const xyz=[],time={value:0},geo=new T.BufferGeometry();
  for(let j=0;j<(compact?48:106);j++){
   const z=random()*24-12,x=random()*14-4;
   xyz.push(x,Math.max(0,soil(x,z).height)+.25+random()*1.95,z);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  const motes=add(new T.Points(geo,new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time},
   vertexShader:`uniform float time;varying float glow;
    void main(){
     float phase=position.x*8.+position.z*3.,t=time*.65+phase;
     vec3 p=position+vec3(.39*sin(t),.22*cos(1.4*t),.44*sin(.71*t));
     glow=pow(.5+.5*sin(t*2.+cos(phase)*time*.4),3.);
     vec4 v=modelViewMatrix*vec4(p,1.);
     gl_PointSize=clamp((72.+96.*glow)/max(.1,-v.z),3.,34.);
     gl_Position=projectionMatrix*v;
    }`,
   fragmentShader:`varying float glow;
    void main(){
     vec2 q=gl_PointCoord*2.-1.;
     float r=dot(q,q);
     gl_FragColor=vec4(1.,.94,.33,glow*(.48*exp(-4.*r)+exp(-46.*r)));
    }`
  })));
  motes.name='Bank fireflies';animate.push(t=>{time.value=t;});
 }
 return {
  build(place,key,night,sample=()=>({height:0,land:true}),clearance=()=>true,options={}){
   clear();const random=seeded(key+' '+place);
   const variant=options.variant||(place==='city'?'square':'');
   if(place==='rooftop')roof(random,night,options.architecture);
   if(place==='cave')cavern(random,variant);
   if(['city','west','waste','apocalypse','liminal','ruins','cave'].includes(place))district(place,variant,random,sample,night);
   if(night&&['river','lake','waterfall','marsh'].includes(place)&&!['rain','storm','snow'].includes(options.weather)&&options.season!=='winter')fireflies(random,sample);
   if(place==='orbit')orbit(random);
   if(place==='aurora')aurora(random,sample);
   else if(place!=='ruins'||variant==='pillars')landscape(place,random,sample,clearance);
   hasWalls=obstacles.some(g=>g.userData.wall);
   root.updateMatrixWorld(true);
   for(const g of obstacles)if(g.userData.wall){
    // Bounds in the room's coordinates, unaffected by the movable ground.
    g.userData.bounds=new T.Box3().setFromObject(g).translate(root.getWorldPosition(new T.Vector3()).negate()).expandByScalar(.52);
   }
  },
  tick(p,dt,t){
   for(const update of animate)update(t);
   if(hasWalls)root.worldToLocal(eye.copy(p));
   for(const g of obstacles){
    if(g.userData.wall){
     const {bounds}=g.userData;
     // Test a fan through the trunk and crown. Include eyes inside a wall,
     // where a ray's first intersection would otherwise be its far face.
     const blocked=(g.userData.slices||[bounds]).some(part=>{
      if(part.containsPoint(eye))return true;
      for(const target of targets){
       ray.origin.copy(eye);
       ray.direction.subVectors(target,eye).normalize();
       if(ray.intersectBox(part,hit)&&eye.distanceToSquared(hit)<eye.distanceToSquared(target))return true;
      }
      return false;
     });
     fadeObstruction(g,blocked,dt,0);continue;
    }
    const {x,z}=g.position,{width}=g.userData,d=Math.max(.01,Math.hypot(p.x,p.z));
    const along=(x*p.x+z*p.z)/d;
    fadeObstruction(g,along>0&&d>along-4.8&&Math.abs(x*p.z-z*p.x)/d<width+1.7,dt);
   }
  },
  root
 };
}
