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
    const globe=add(new T.Mesh(new T.SphereGeometry(9,112,64),solid('#ffffff',{vertexColors:true,emissive:'#153552',fog:false})),-49,7,-87);
     const vertices=globe.geometry.attributes.position,colours=[];
     for(let j=0;j<vertices.count;j++){
      const x=vertices.getX(j),y=vertices.getY(j),z=vertices.getZ(j);
      const field=Math.sin(.61*x+.8*Math.sin(z))+Math.cos(.63*z+.43*y)+Math.cos(1.53*y+.89*x)+.38*Math.sin(3.2*x+2.9*z);
      const cloud=Math.max(0,Math.sin(1.6*y+Math.sin(x*.79)+z*.42)+Math.cos(.78*x+z)-.94);
      const c=new T.Color('#2b6d9c').lerp(new T.Color('#67988b'),T.MathUtils.smoothstep(field,.26,.71));
      c.lerp(new T.Color('#dbeef5'),Math.min(1,cloud+T.MathUtils.smoothstep(Math.abs(y),7,8.91)));
      colours.push(c.r,c.g,c.b);
     }
     globe.geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
    animate.push(t=>globe.rotation.y=.031*t);
   }else for(let i=0;i<24;i++){
    const [x,z]=ring(14+rand()*30,i,24),r=1+rand()*4,h=-11+rand()*17;
    push('island',x,h-r,z,r,r*2,r,'#796553');
    blob(x,h,z,r*1.1,.57,r*1.1,'#82a558');
    tree(x,h+.34,z,1.1,2.98);
   }
  }else if(id==='reef'){
   // Separate colonies share branching skeletons. Each growth habit gets
   // several silhouettes, with polyp tips and shaded, hollow interiors.
   const V=T.Vector3,colonies=compact?64:104;
   function coral(kind){
    const positions=[],colors=[],indices=[];
    function skin(rows,sides){
     let offset=positions.length/3;
     for(let i=0;i<rows.length;i++){
      for(let j=0;j<sides;j++){
       const [p,tint]=rows[i](tau*j/sides);
       positions.push(p.x,p.y,p.z);colors.push(tint,tint*(.88+i*.024),tint*(.84+i*.037));
       if(i===0)continue;
       const a=offset+j,b=offset+(j+1)%sides;
       indices.push(a-sides,b-sides,a,a,b-sides,b);
      }
      offset+=sides;
     }
    }
    function fork(start,dir,w,depth,fan){
     const len=(.24+.31*rand())*(1+.07*depth);
     const end=start.clone().addScaledVector(dir,len);
     const axis=new V().crossVectors(dir,new V(0,0,1)).normalize();
     const side=new V().crossVectors(axis,dir);
     const kink=(rand()-.5)*.17;
     const rings=depth?[[0,1.1,.58],[.33,.88,.82],[.77,.73,.89],[1,.66,.95],[1.035,.04,.89]]:
      [[0,1,.74],[.47,.95,.9],[.85,1,1.27],[1,.72,1.72],[1.045,.035,2.2]];
     skin(rings.map(([t,r,light])=>angle=>{
      const radius=w*r*(1+.12*Math.sin(angle*3+t*9));
      return [start.clone().lerp(end,t).addScaledVector(axis,radius*Math.sin(angle)+Math.sin(t*Math.PI)*kink)
       .addScaledVector(side,radius*Math.cos(angle)),light];
     }),compact?6:8);
     if(!depth)return;
     const angle=rand()*tau;
     for(const sign of [-1,1]){
      const d=dir.clone().multiplyScalar(.78);
      d.x+=sign*(fan?.44+rand()*.47:.84*Math.cos(angle));
      d.z+=sign*(fan?.12*rand():.84*Math.sin(angle));d.y+=.21;
      fork(end.clone().lerp(start,sign===1?.07:.24),d.normalize(),w*.72,depth-1,fan);
     }
    }
    if(kind<2){
     const fan=kind===1;
     for(let i=-1;i<=1;i++)fork(new V(0,-.13,0),new V(i*.73,1,fan?0:rand()-.5).normalize(),.112,compact?3:4,fan);
    }else{
     const plate=kind===2;
     const profile=plate?[[0,0,.33],[.12,.35,.59],[.22,.9,.92],[.28,1,1.7],[.32,.91,1.12],[.19,.34,.81],[.16,0,.65]]:
      [[0,.37,.45],[.24,.68,.67],[.7,.86,.95],[.95,1,1.12],[1,.94,1.63],[.94,.75,.74],[.62,.56,.27],[.45,0,.12]];
     for(let j=0;j<(plate?6:10);j++){
      const a=j*2.4,rad=plate?.55+rand()*.43:.094+rand()*.15,H=plate?1:.52+rand()*.99;
      const centre=new V(Math.sin(a),0,Math.cos(a)).multiplyScalar(plate?.38:.37*rand());
      skin(profile.map(([y,r,v])=>angle=>{
       const ripple=Math.sin(5*angle+a)+.52*Math.cos(9*angle);
       const radius=rad*r*(1+.07*ripple);
       const p=centre.clone().multiplyScalar(1+y*.76);
       p.x+=radius*Math.sin(angle);p.z+=radius*Math.cos(angle);
       p.y=y*H+(plate?.145*j:0)+.039*r*ripple-.094;
       return [p,v];
      }),plate?32:16);
     }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
    return g;
   }
   const skeleton=solid('#ffffff',{vertexColors:true,side:T.DoubleSide,roughness:.64});
   const names=['Staghorn','Sea fan','Plate coral','Tube sponge'];
   const spots=[];
   for(let i=0;i<colonies*4&&spots.length<colonies;i++){
    const a=rand()*tau,r=2.6+rand()**1.3*15,x=r*Math.sin(a),z=r*Math.cos(a);
    if(!clearance(x,z)||spots.some(p=>Math.hypot(p.x-x,p.z-z)<1.1))continue;
    const size=.42+rand()**1.35*1.27;
    const y=soil(x,z).height;
    spots.push({x,y,z,size});
   }
   for(let j=0;j<8;j++){
    const rows=[];
    for(let i=j;i<spots.length;i+=8){
     const {x,y,z,size}=spots[i];
     rows.push([x,y-.018,z,size,size*(.82+.53*rand()),size,pick(['#db604b','#cf6c89','#ffb644','#a76dbe','#ed9280','#53bcb5']),0,rand()*tau]);
     earth(x,z,size*1.6,y);
     blob(x,y-size*.16,z,.69*size,size*.46,.63*size,pick(['#4d7772','#7f755b','#715361']),0,rand()*tau);
    }
    if(rows.length)batch(coral(j%4),skeleton,rows).name=names[j%4];
   }
   const bubbles=[];
   for(let i=0;i<175;i++){
    const q=spots[i%spots.length];if(!q)break;
    const r=.012+rand()**3*.075;
    bubbles.push([q.x+rand()*.54,q.y+1+rand()*12,q.z+rand()*.57,r,r*1.08,r,'#bce9fe']);
   }
   const foam=batch(new T.SphereGeometry(1,10,7),solid('#ffffff',{transparent:true,opacity:.34,roughness:.08,metalness:.57,depthWrite:false}),bubbles);
   animate.push(t=>{foam.position.y=Math.sin(t*.35)*1.1;foam.position.x=.13*Math.sin(t*.72);});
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
  // Members are specified by their end points so braces, pipes and
  // crossarms still meet after rotating or scaling the parent assembly.
  const member=(a,b,r,colour,type='post')=>{
   const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],length=Math.hypot(dx,dy,dz);
   if(length<.00001)return;
   piece(type,a[0]+dx/2,a[1]+dy/2,a[2]+dz/2,r,length,r,colour,-Math.asin(dx/length),0,Math.atan2(dz,dy));
  };
  const steel='#46535a',alloy='#8d9c9b',brass='#a78245';
  function road(x,z,w,l){
   piece('tarmac',x,.031,z,w,.09,l,'#404449');
   for(const s of [-1,1]){
    box(x+s*(w/2-.26),.083,z,.095,.014,l,'#d6ccaa');
    piece('tarmac',x+s*(w/2+.19),.007,z,.38,.092,l,'#857565');
    for(let j=-68;j<=68;j+=8){
     const u=x+s*(w/2+.16);
     post(u,.39,j,.05,.78,.05,'#c3c6b6');
     piece('band',u,.68,j,.052,.12,.052,'#262e32');
     glow(u,.71,j,.089,.045,.11,s>0?'#ffe3a1':'#ff7d5d');
    }
   }
   for(let j=-l/2;j<l/2;j+=5)box(x,.084,z,.12,.016,2.5,'#eedba1');
  }
  function lamp(x,z,turn=0){
   const u=x-1.5*Math.cos(turn),v=z+1.5*Math.sin(turn);
   piece('taper',x,2.56,z,.107,5.12,.107,steel);
   for(const [y,r,h] of [[.081,.24,.16],[.39,.152,.52],[.67,.16,.072],[.74,.117,.052],[4.8,.091,.109],[5.09,.1,.1]])
    piece('band',x,y,z,r,h,r,y===.67?brass:steel);
   piece('arm',x,5.08,z,1,1,1,steel,0,turn);
   member([x,4.82,z],[x+(u-x)*.62,5.57,z+(v-z)*.62],.023,alloy);
   piece('dome',u,5.59,v,.485,.148,.236,steel,0,turn);
   piece('lens',u,5.479,v,.383,.077,.194,night?'#ffe2a4':'#c7d7ce',0,turn);
   if(night&&Math.abs(z)<15){
    const l=new T.SpotLight('#ffc27a',39,12,1.12,.39,2);
    add(l,u-x,5.36,v-z,parent);add(l.target,u-x,0,v-z,parent);
   }
  }
  function utility(x,z,j){
   const oak=j%3?'#614c3b':'#6d5542',ceramic='#aebdb2';
   piece('taper',x,3.51,z,.17,7.22,.17,oak);
   for(const y of [.29,4.14,5.22,6.41,6.64,7.08])piece('band',x,y,z,.177-.009*y,.092,.177-.009*y,steel);
   for(const s of [-1,1]){
    box(x,6.48,z+s*.145,2.95,.173,.115,oak);
    member([x,5.26,z+s*.12],[x+s*1.18,6.48,z+s*.12],.036,steel);
    box(x+s*.82,6.48,z,.07,.084,.47,alloy);
   }
   for(const offset of [-1.25,0,1.25]){
    const y=offset?6.52:7.11;
    post(x+offset,y+.185,z,.037,.37,.037,steel);
    for(let i=0;i<4;i++)piece('band',x+offset,y+.13+.067*i,z,.11-i*.011,.047,.11-i*.011,ceramic);
    if(j<7)piece('wire',x+offset,y+.37,z,1,1,1,'#252632');
   }
   if(j%3===0){
    const u=x+.33;
    post(u,4.55,z,.274,.85,.274,alloy);
    for(const y of [4.12,4.25,4.83,5])piece('band',u,y,z,.31,.044,.31,steel);
    for(const s of [-1,1]){
     post(u+s*.127,5.09,z,.052,.21,.052,ceramic);
     member([u+s*.127,5.19,z],[x+s*1.25,6.89,z],.018,steel);
    }
    box(x+.158,2.2,z,.24,.44,.38,alloy);
    member([x+.18,2.36,z],[x+.18,4.2,z],.029,steel);
   }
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
    // Only the vehicles can obstruct the camera. Keep the asphalt in place.
    parent=root;
    piece('tarmac',sign*4.59,.17,0,4.02,.055,10.4,'#45494a');
    for(let j=-2;j<=2;j++){
     if(parking)piece('panel',4.59*sign,.204,j*2.4,3.99,.012,.08,'#ede8cc');
     else piece('panel',4.59*sign,.204,j*2.4,.09,.012,1.15,'#fbefcf');
    }
    for(const z of parking?[-3.6,1.2]:[-2.65,2.5]){
     const x=sign*(parking?4.59:5.56),a=parking?sign*Math.PI/2:sign<0?Math.PI:0;
     const body=z<0?sign<0?'#954835':'#506875':sign<0?'#31515c':'#c3c3b8';
     const cs=Math.cos(a),sn=Math.sin(a);
     const at=(u,y,v)=>[x+u*cs+v*sn,y,z-u*sn+v*cs];
     const trim=(u,y,v,w,h,d,c,type='panel')=>piece(type,...at(u,y,v),w,h,d,c,0,a);
     section(x,z,1.94,1.72);parent.name='Parked car';
     trim(0,.81,0,1.68,.69,3.72,body,'coachwork');
     trim(0,1.348,-.09,1.51,.535,2.62,'#293b45','windscreen');
     trim(0,1.6,-.15,1.31,.107,1.67,body,'coachwork');
     trim(0,.79,1.857,.71,.2,.03,'#20292d');
     trim(0,.772,-1.858,.44,.132,.038,'#e1dfc8');
     for(const s of [-1,1]){
      trim(0,.575,s*1.818,1.457,.108,.101,steel);
      trim(s*.566,.881,1.845,.379,.118,.06,'#ffe9bf',night?'light':'panel');
      trim(s*.556,.884,-1.843,.42,.127,.062,'#b33826');
      trim(s*.705,1.34,-.24,.113,.48,.092,body);
      trim(s*.816,1.195,.714,.226,.101,.137,body,'coachwork');
      for(const axle of [-1.173,1.173]){
       trim(s*.838,.992,axle*.46-.26,.023,.036,.165,alloy);
       const wheel=(from,to,r,c)=>member(at(s*from,.516,axle),at(s*to,.516,axle),r,c);
       wheel(.675,.866,.318,'#1d2225');wheel(.861,.877,.208,alloy);wheel(.875,.884,.147,steel);wheel(.883,.899,.082,alloy);
      }
     }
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
   const large=variant==='refinery',paint='#bd8133',dark='#27383b',zinc='#a8aea2',concrete='#75776a';
   const panel=(...args)=>piece('panel',...args);
   const pipe=(x,y,z,r,h,c)=>piece('post',x,y,z,r,h,r,c);
   const ring=(x,y,z,r,h,c)=>piece('band',x,y,z,r,h,r,c);
   const stud=(x,y,z,r,h,c)=>piece('stud',x,y,z,r,h,r,c);
   function stack(x,z,h){
    section(x,z,1.72,h+2);parent.name='Flue stack';
    pipe(x,1.43,z,1.14,4.9,concrete);
    piece('taper',x,h*.5,z,.89,h,.89,'#865747');
    for(let i=0;i<5;i++)ring(x,h-i*.93-.48,z,.59+.024*i,.94,i%2?'#b18972':'#874030');
    ring(x,h+.072,z,.65,.16,steel);ring(x,h+.16,z,.49,.043,'#1e2120');
    for(const cy of [h-4.97,h-9.3]){
     ring(x,cy,z,1.07,.135,dark);
     piece('hoop',x,cy+.69,z,1,.92,1,paint);
     for(let k=0;k<8;k++)stud(x+Math.cos(k*tau/8),cy+.33,z+Math.sin(k*tau/8),.021,.7,paint);
    }
    glow(x+.55,h+.16,z,.12,.14,.12,'#ff4d29');
   }
   function mill(x,z,bays,h){
    const w=bays*2.36;
    section(x,z,w*.58,h+3,true);parent.name='Treatment hall';
    panel(x,.12,z,w+.72,2.25,6.62,concrete);
    panel(x,h*.5+.51,z,w,h-.7,6,'#755448');
    for(const side of [-1,1]){
     panel(x,h+.65,z+side*1.59,w+.73,.22,3.53,steel,0,0,side*.31);
     for(let i=0;i<=bays;i++){
      const u=x+i*2.36-w/2;
      panel(u,h*.5,z+side*3.08,.2,h+.25,.23,concrete);
      if(i===bays)continue;
      const cx=u+1.18,cz=z+side*3.055;
      if(i===1||i===bays-2){
       panel(cx,2.03,cz,2.09,3.59,.15,dark);
       for(let k=0;k<9;k++)panel(cx,.59+k*.35,cz+.104*side,2.03,.04,.063,iron);
       panel(cx,3.96,cz+.28*side,2.4,.116,.79,steel);
      }else for(let j=0;j<6;j++)panel(cx,1.59+.356*j,cz,1.96,.206,.19,steel,-.035);
      panel(cx,5.26,cz,2.1,1.84,.081,dark);
      for(let l=0;l<4;l++)for(let row=0;row<3;row++){
       if(random()<.19)continue;
       const lit=random()<(large?.05:.25);
       piece(lit?'light':'panel',cx-.75+l*.5,4.68+row*.57,cz+side*.051,.445,.5,.038,lit?'#e09e4a':random()<.34?'#a8ad87':'#53696a');
      }
      if(h>7.6)for(let k=0;k<7;k++)panel(cx-.92+k*.303,(h+6.4)*.5,cz,.055,h-6.4,.105,iron);
     }
     panel(x,4.15,z+side*3.42,w+.5,.128,.99,steel);
     for(const y of [4.65,5.13])panel(x,y,z+side*3.82,w+.4,.05,.05,paint);
     for(let i=0;i<=bays;i++)panel(x-w/2+2.36*i,4.68,z+side*3.82,.05,.96,.05,paint);
     for(let i=-2;i<=2;i++)member([x+i*2.25,3.52,z+side*3],[x+i*2.25,4.09,z+side*3.82],.055,dark,'stud');
     for(let j=0;j<3;j++)panel(x+side*w*.495,h+.25+j*.33,z,.18,.36,5-j*2,'#674b40');
    }
    for(let i=0;i<bays;i++){
     const u=x-w*.5+1.18+2.36*i;
     panel(u,h+1.28,z,1.68,.69,1.94,iron);
     for(let k=-2;k<=2;k++)panel(u,h+1.33,z+k*.344,1.77,.76,.06,alloy);
     if(i%2===1)pipe(u,h+2.35,z,.23,1.88,zinc);
    }
   }
   function vessel(x,z,r,h,shade){
    const deck=h+.33;
    section(x,z,r+.7,deck+1.4);parent.name='Storage tank';
    ring(x,-.13,z,r+.29,2.14,concrete);
    pipe(x,(deck+.84)*.5,z,r,deck-.84,shade);
    piece('dome',x,deck,z,r,.52,r,shade);
    for(let i=0;i<6;i++)ring(x,.92+(deck-.92)*i/5,z,r+.057,i%5?.085:.2,i%5?steel:rust);
    ring(x,deck+.57,z,.46,.19,steel);ring(x,deck+.72,z,.34,.18,paint);
    for(let k=0;k<12;k++)stud(x+.94*r*Math.cos(tau*k/12),deck+.42,z+.94*r*Math.sin(tau*k/12),.023,.93,paint);
    for(const y of [.49,.87])piece('hoop',x,deck+y,z,.94*r,1,.94*r,paint);
    const front=z+r+.19;
    for(const s of [-1,1])stud(x+s*.239,(deck+1)*.5,front,.033,deck+.91,steel);
    for(let i=0;i<deck+.55;i+=.31)member([x-.24,.42+i,front],[x+.24,.42+i,front],.022,zinc,'stud');
    for(let y=2;y<deck+.58;y+=.93)piece('hoop',x,y,front,.419,1,.394,iron);
    panel(x+r*.49,deck-.98,z+r*.898,.55,.7,.09,'#eab341',.785,-.51);
    panel(x+r*.51,deck-.98,z+r*.939,.238,.234,.089,dark,.785,-.51);
    pipe(x-r*.8,deck*.45,z+r*.72,.084,deck+.28,rust);
   }
   // Choose outfalls on submerged ground. The same elbow fits every
   // straight run and turns the flow down into the lagoon.
   function outlet(x,z,y,tx,tz,r){
    let target=null;
    for(let k=0;k<160;k++){
     const a=k*2.4,d=k*.029,u=tx+d*Math.sin(a),v=tz+d*Math.cos(a);
     if(soil(u,v).height<-.23){target=[u,v];break;}
    }
    if(!target)return;
    const [u,v]=target,L=Math.hypot(u-x,v-z),dx=(u-x)/L,dz=(v-z)/L,turn=Math.atan2(-dz,dx),bend=2.36*r;
    section((x+u)/2,(z+v)/2,L*.45,y+1);parent.name='Flanged outfall';
    const span=(a,b,w,c)=>member([x+dx*a,y,z+dz*a],[x+dx*b,y,z+dz*b],w,c);
    span(0,L-bend,r,rust);
    piece('elbow',u,y-bend,v,bend,bend,bend,rust,0,turn);
    const lip=.65;
    pipe(u,(lip+y-bend)*.5,v,r,y-bend-lip,rust);
    ring(u,lip,v,1.17*r,.092,steel);
    piece('drain',u,.264,v,r*.78,.81,r*.78,'#bded59');
    for(const f of [.44,.82]){
     const offset=(L-bend)*f;
     span(offset-.088,offset+.088,1.35*r,steel);
     span(offset-.018,offset+.018,1.37*r,paint);
     for(let i=0;i<8;i++){
      const off=1.188*r*Math.sin(tau*i/8),rise=1.188*r*Math.cos(tau*i/8);
      const pt=s=>[x+dx*s-dz*off,y+rise,z+dz*s+dx*off];
      member(pt(offset-.115),pt(offset+.115),.033,alloy,'stud');
     }
    }
    for(let i=2.5;i<L-bend-.2;i+=3.4){
     const px=x+dx*i,pz=z+dz*i,foot=soil(px,pz).height;
     panel(px,(y+foot-r)/2,pz,.18,y-foot-r,.31,steel,0,turn);
     panel(px,y-r,pz,.39,.15,.91,concrete,0,turn);
    }
    const valve=(L-bend)*.62,vx=x+dx*valve,vz=z+dz*valve;
    pipe(vx,y+.334,vz,.061,.65,steel);
    piece('hoop',vx,y+.655,vz,.39,1.8,.39,'#d34222');
    for(let j=0;j<3;j++)member([vx-.38*Math.sin(j),y+.65,vz-.38*Math.cos(j)],[vx+.38*Math.sin(j),y+.65,vz+.38*Math.cos(j)],.02,paint,'stud');
   }
   mill(-8,-13.7,6,large?10.4:7.1);
   mill(7.8,-14.8,5,large?9.3:7.3);
   stack(-12.5,-18,large?24:16);
   stack(-9.6,-18,large?19:13);
   stack(5.2,-19,large?23:16);
   for(const side of [-1,1]){
    vessel(side*10,-5.4,1.97,large?8.7:5.3,side===1?'#637676':'#ab8a5e');
    vessel(side*13.9,-3.2,1.6,large?6.1:4.3,'#994e34');
    vessel(side*12.1,5.9,2.26,large?7.8:3.68,'#75786e');
    outlet(side*10,-5.4,2.44,side*5.52,-2.42,.31);
    outlet(side*12.1,5.9,1.85,side*5.13,3.24,.23);
    section(side*12,0,1.5,4);
    for(const y of [1.42,1.93,2.55])member([side*10,y,-10.84],[side*10,y,-6.2],.15,rust);
    if(large){
     section(side*18.7,5.2,4.5,11);
     piece('cooler',side*18.7,-.37,5.2,4.27,11.4,4.27,'#927e6c');
     ring(side*18.7,11.03,5.2,2.92,.22,concrete);
    }
   }
   section(0,-11.1,3,6);
   for(let k=0;k<3;k++)member([-2,4.65+.39*k,-11.1],[4,4.65+.39*k,-11.1],.16,k===2?rust:zinc);
   for(let k=-1;k<=3;k++){
    panel(k,2.13,-11.1,.17,4.6,.26,iron);
    panel(k,4.39,-11.1,.55,.21,1.15,iron);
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
   add(new T.PointLight('#b0ff32',13,12),3,.8,2);
  }
  if(place==='apocalypse'){
   const rubble=['#696661','#545655','#89817a'];
   for(let j=0;j<24;j++){
    const a=j*2.4,r=12+Math.floor(j/6)*12,x=Math.sin(a)*r,z=Math.cos(a)*r;
    if(j<6){
     ruin(x,z,9,3+j%3,-a,rubble,j%2===0);
     continue;
    }
    // Each bay carries the storeys above it. A broken wing steps back to
    // an intact lift core, leaving exposed columns and ragged roof lines.
    const floors=5+Math.floor(random()*10),rise=2.98,base=soil(x,z).height;
    const angle=a+.29*(random()-.5),c=Math.cos(angle),s=Math.sin(angle);
    const at=(u,y,v)=>[x+u*c+v*s,base+y,z-u*s+v*c];
    const slab=(u,y,v,w,h,d,colour)=>piece('panel',...at(u,y,v),w,h,d,colour,0,angle);
    section(x,z,5.3,rise*floors+4,true);parent.name='Broken high-rise';
    const H=rise*floors,concrete=rubble[j%3],trim='#9a9687';
    slab(0,H*.5-.42,.75,2.33,H+3,3.3,'#4a5152');
    slab(0,H+1.12,.75,2.62,.22,3.59,trim);
    if(j%3===0){
     member(at(0,H+1,.7),at(0,H+5.7,.7),.068,iron,'stud');
     for(let k=0;k<4;k++)member(at(-1,H+4+k*.45,.7),at(1,H+4+k*.45,.7),.04,iron,'stud');
    }
    for(const wing of [-1,0,1]){
     const u=wing*2.98,count=wing?floors-1-Math.floor(random()*(floors*.42)):floors;
     for(let k=0;k<=count;k++){
      const y=rise*k,edge=k===count;
      slab(u,y,-.08,2.98,.24,6.24,concrete);
      if(edge){
       for(let i=0;i<5;i++){
        const t=u+i*.54-1.08,h=.24+random()*.79;
        slab(t,y+.1+h/2,-2.89,.53,h,.35,concrete);
        member(at(t,y+.14,-2.89),at(t+random()*.49,y+h+.49,-2.83),.032,rust,'stud');
       }
       break;
      }
      if(k%3===0)slab(u,y+1.42,2.77,2.94,2.84,.32,concrete);
      for(const dir of [-1,1]){
       const v=dir*2.82;
       slab(u-1.35,y+1.5,v,.28,3,.31,concrete);
       if(wing===1)slab(u+1.35,y+1.5,v,.28,3,.31,concrete);
      }
      if(random()<.74){
       slab(u,y+.47,-2.86,2.77,.74,.23,concrete);
       slab(u,y+.854,-2.86,2.85,.078,.32,trim);
       for(const side of [-1,1]){
        if(random()<.54)slab(u+side*.635,y+1.875,-2.83,1.215,1.947,.064,random()<.04?'#a68c65':'#26383e');
        slab(u+side*.626,y+1.875,-2.93,.053,2.02,.08,iron);
       }
      }
      if(wing&&random()<.52)slab(wing*4.27,y+1.49,0,.29,2.81,5.42,concrete);
     }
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
     if(j<12){section(10.6*Math.sin(a),10.6*Math.cos(a),1.6,6);lamp(parent.position.x,parent.position.z,a-Math.PI/2);}
    }
   }else{
    road(-6,0,6.4,155);
    for(let j=-7;j<=7;j++){
     const z=j*10;
     section(-2.12,z,1.5,6);parent.name='East verge lamps';lamp(-2.12,z);
     section(-10.48,z,1.7,8);parent.name='West verge power lines';utility(-10.48,z,j);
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
  const sweep=(path,r,sides=10)=>new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p))),24,r,sides,false);
  // Elliptical sections with broad, almost flat sides soften the sill, hood
  // and roof while the windscreen slopes back further towards the front.
  function bodywork(glass){
   const profile=glass?[[-.5,1,1,0],[.49,.84,.63,-.022]]:[
    [-.5,.91,.94,0],[-.35,.995,.99,0],[.18,1,1,0],[.38,.967,.965,0],[.5,.87,.88,0]];
   const vertices=[],indices=[],segments=32;
   const curve=t=>Math.sign(t)*Math.pow(Math.abs(t),.34);
   for(const [y,w,d,offset] of profile)for(let i=0;i<segments;i++){
    const a=i*Math.PI*2/segments;
    vertices.push(w*curve(Math.cos(a))*.5,y,d*curve(Math.sin(a))*.5+offset);
   }
   const top=segments*(profile.length-1);
   for(let i=0;i<segments;i++){
    const j=(i+1)%segments;
    for(let k=0;k<top;k+=segments)indices.push(i+k,i+k+segments,j+k,j+k,i+k+segments,j+k+segments);
    if(i&&j)indices.push(0,i,j,top,top+j,top+i);
   }
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();
   return geo;
  }
  const shapes={coachwork:()=>bodywork(false),windscreen:()=>bodywork(true),box:()=>nature.masonry(),post:()=>new T.CylinderGeometry(1,1,1,24),
   panel:()=>new T.BoxGeometry(),stud:()=>new T.CylinderGeometry(1,1,1,8),
   hoop:()=>new T.TorusGeometry(1,.024,7,32).rotateX(-Math.PI/2),
   elbow:()=>new T.TorusGeometry(1,1/2.36,20,24,Math.PI/2).translate(-1,0,0),
   drain:()=>new T.CylinderGeometry(1,.73,1,18,10),
   cooler:()=>new T.LatheGeometry(Array.from({length:25},(_,i)=>{
    const h=i/24;return new T.Vector2(.58+.42*(1-h)**3+.084*h**7,h);
   }),54),tarmac:()=>new T.BoxGeometry(),band:()=>new T.CylinderGeometry(1,1,1,24),taper:()=>new T.CylinderGeometry(.62,1,1,18),
   arm:()=>sweep([[0,0,0],[-.095,.26,0],[-.38,.456,0],[-.91,.516,0],[-1.51,.52,0]],.057),
   wire:()=>sweep([[0,0,0],[0,-.54,2.5],[0,-.73,5],[0,-.54,7.5],[0,0,10]],.017,6),
   lens:()=>new T.SphereGeometry(1,22,12),dome:()=>new T.SphereGeometry(1,24,12),
   rock:()=>nature.rock(5),butte:()=>nature.displace(new T.CylinderGeometry(.94,1,1,28,12),8),light:()=>new T.BoxGeometry()};
  const geos={},mats={};
  for(const [g,sets] of groups)for(const [type,rows] of sets){
   const geometry=geos[type]??=shapes[type]();
   const material=mats[type]??=(type==='light'?new T.MeshBasicMaterial():type==='lens'?solid('#ffffff',{emissive:'#ffc065',emissiveIntensity:night?2.3:.04}):solid('#ffffff'));
   if(['band','arm','wire','dome'].includes(type)){material.metalness=.54;material.roughness=.49;}
   if(place==='waste'){
    material.fog=false;
    if(['post','elbow','cooler'].includes(type))material.userData.finish='oxide';
    if(type==='cooler')material.side=T.DoubleSide;
    if(type==='drain'){material.userData.finish='effluent';material.emissive.set('#83d633');material.roughness=.17;}
   }
   if(type==='coachwork'||type==='windscreen'){material.metalness=.28;material.roughness=type==='windscreen'?.15:.36;}
   if(type==='rock'||type==='butte')material.userData.mineral=true;
   const mesh=batch(geometry,material,rows,g);mesh.name=type;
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
 function orbit(random,soil){
  const planet=add(new T.Group(),-58,15,-74);
  planet.rotation.z=.36;
  const sphere=new T.SphereGeometry(8.8,64,36),colors=[];
  const p=sphere.attributes.position;
  for(let j=0;j<p.count;j++){
   const lat=p.getY(j)+.32*Math.sin(p.getX(j)*.63);
   const c=new T.Color('#b97bba').lerp(new T.Color('#ffd9af'),.48+.27*Math.sin(lat*2)+.21*Math.cos(lat*5));
   colors.push(c.r,c.g,c.b);
  }
  sphere.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  add(new T.Mesh(sphere,solid('#ffffff',{vertexColors:true,emissive:'#542e55',fog:false})),0,0,0,planet);
  for(const [r,w,opacity] of [[10.5,1.3,.35],[12.4,3,.64],[16,.4,.69],[17,.82,.27]]){
   const ring=new T.Mesh(new T.RingGeometry(r,r+w,128),new T.MeshBasicMaterial({color:'#ffe5c2',side:T.DoubleSide,fog:false,transparent:true,opacity,depthWrite:false}));
   ring.rotation.x=1.33;planet.add(ring);
  }
  const moon=new T.SphereGeometry(4.3,48,32),craters=[],surface=moon.attributes.position;
  for(let i=0;i<surface.count;i++){
   const x=surface.getX(i),y=surface.getY(i),z=surface.getZ(i);
   const tide=Math.sin(x*3.8-y*1.6)+Math.cos(z*6+y*2.8)+Math.cos(z*2.7+x*1.4);
   const tone=new T.Color('#438795').lerp(new T.Color('#c5ece1'),.52+.14*tide);
   craters.push(tone.r,tone.g,tone.b);
  }
  moon.setAttribute('color',new T.Float32BufferAttribute(craters,3));
  add(new T.Mesh(moon,solid('#ffffff',{vertexColors:true,emissive:'#294452',fog:false})),2,14,-79);
  // Alternating crown and pavilion facets around two narrow girdles.
  // Per-facet colours travel with the stone through the orbit.
  const pos=[],tints=[],rings=[[-1.55,.016,0],[-.36,.78,.5],[-.095,1,0],[.005,1,0],[.46,.68,.5],[.79,.31,0],[1.07,.015,.5]];
  const gemPoint=(j,i)=>{
   const [y,w,off]=rings[j],a=(i+off)*tau/8;
   return [w*Math.cos(a),y,w*Math.sin(a)];
  };
  for(let j=1;j<rings.length;j++)for(let i=0;i<8;i++){
   const a=gemPoint(j-1,i),b=gemPoint(j-1,i+1),c=gemPoint(j,i),d=gemPoint(j,i+1);
   for(const tri of [[a,c,b],[b,c,d]]){
    const tone=new T.Color(j===3?'#f7fffb':j<3?'#7571c7':'#a6efff').multiplyScalar(.44+random()*1.17);
    for(const vertex of tri){pos.push(...vertex);tints.push(tone.r,tone.g,tone.b);}
   }
  }
  const jewel=new T.BufferGeometry();
  jewel.setAttribute('position',new T.Float32BufferAttribute(pos,3));jewel.setAttribute('color',new T.Float32BufferAttribute(tints,3));jewel.computeVertexNormals();
  const facets=solid('#ffffff',{roughness:.12,metalness:.35,vertexColors:true,emissive:'#301b4b',side:T.DoubleSide});
  facets.userData.gem=true;facets.fog=false;
  const colours=['#e99aff','#75effa','#b9b7ff','#fdc087'];
  for(let j=0;j<20;j++){
   const angle=j*tau/20,r=15+random()*20,base=3+random()*9;
   const size=.54+random()*1.47;
   const cluster=group(Math.cos(angle)*r,Math.sin(angle)*r,size*1.8,base+3);
   cluster.name='Floating prism';
   const rows=[[0,0,0,size*.64,size,size*.64,colours[j%4],random()*.48,angle]];
   for(let k=0;k<4;k++){
    const a=2.4*k,s=size*(.11+random()*.24);
    rows.push([Math.cos(a)*size*1.12,(random()-.5)*size*1.82,Math.sin(a)*size*1.12,s*.72,s,s*.72,colours[k],-.37,a]);
   }
   const gems=batch(jewel,facets,rows,cluster);
   animate.push(t=>{gems.position.y=base+.43*Math.sin(j+(.32+.011*j)*t);gems.rotation.y=angle+t*(j%2?.083:-.062);});
  }
  const shards=[];
  for(let i=0;i<84;i++){
   const a=random()*tau,r=2.8+random()*20,x=Math.cos(a)*r,z=Math.sin(a)*r;
   const y=soil(x,z).height;
   for(let k=0;k<5;k++){
    const b=k*2.4,h=.19+random()**2*1.6,w=.19*h;
    shards.push([x+w*Math.cos(b),y+.2*h,z+w*Math.sin(b),w,h,w,colours[i%4],k*.16,b]);
   }
  }
  batch(jewel,facets,shards).name='Prism beds';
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
   if(place==='orbit')orbit(random,sample);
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
