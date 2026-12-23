// The Blender bake stores positions in 1/10000 of a scene unit,
// signed normals, sRGB vertex colours and a triangle index.
export function decodePatch(T,[rows,index]){
 const n=rows.length/9,position=new Float32Array(n*3),normal=new Float32Array(n*3);
 const color=new Float32Array(n*3),uv=new Float32Array(n*2);
 const tone=new T.Color();
 for(let i=0,j=0;i<n;i++,j+=9){
  for(let k=0;k<3;k++){
   position[i*3+k]=rows[j+k]/10000;
   normal[i*3+k]=rows[j+k+3]/127;
  }
  tone.setRGB(rows[j+6]/255,rows[j+7]/255,rows[j+8]/255,T.SRGBColorSpace).toArray(color,i*3);
  uv[i*2]=rows[j]/10000;uv[i*2+1]=rows[j+2]/10000;
 }
 const g=new T.BufferGeometry();
 for(const [key,array] of Object.entries({position,normal,color,uv}))g.setAttribute(key,new T.BufferAttribute(array,key==='uv'?2:3));
 g.setIndex(index);g.computeBoundingSphere();return g;
}

export function layers(place,season,variant){
 const mix={};
 const autumn=season==='autumn',winter=season==='winter';
 const include=(key,density)=>{mix[key]=density;};
 if(['forest','bamboo','orchard','karst','valley','waterfall','river','lake','gorge','meadow','hill','mountain','cliff','skyland','islands','atoll'].includes(place)||variant==='jungle'){
  const grove=['forest','bamboo'].includes(place)||variant==='jungle';
  include('litter',grove?195:autumn?92:36);
  include('fern',grove?88:38);
  include('log',grove?10:3);
  if(!winter)include('bloom',grove?39:73);
 }
 if(['lake','river','waterfall','gorge','paddies','atoll','islands','shore','fjord'].includes(place))include('reeds',137);
 if(['tea','paddies','vineyard','sunflowers','orchard'].includes(place)){
  include('litter',62);
  if(!winter)include('bloom',42);
 }
 if(place==='bamboo'){include('shoot',67);include('cane',20);delete mix.log;}
 if(['waterfall','cliff','scree','quarry','mountain','canyon','desert','fjord','stacks','volcano','waste','cave','ruins','aqueduct','hoodoos','moon','crater','badlands','gorge','mesa','crevasse','cornice','arch','west','orbit','apocalypse'].includes(place)){
  include('granite',84);include('slate',83);
 }else if(Object.keys(mix).length)include('granite',26);
 return mix;
}

// A few small things live at the edges of larger ones. Make a single
// shared shape per family. Placement and size vary independently of wind.
function groundShape(T,kind){
 const pos=[],rgb=[],index=[],tint=new T.Color(),tau=2*Math.PI;
 function ring(rows,sides,point){
  for(let j=0;j<rows;j++){
   const base=pos.length/3;
   for(let i=0;i<sides;i++){
    const [x,y,z,color,shade]=point(j,tau*i/sides,i);
    pos.push(x,y,z);tint.set(color).multiplyScalar(shade).toArray(rgb,rgb.length);
    if(j){
     const k=base+i,l=base+(i+1)%sides;
     index.push(k-sides,l-sides,k,k,l-sides,l);
    }
   }
  }
 }
 if(kind==='Fungi'){
  const stem=[[-.018,.019],[.04,.012],[.085,.009],[.112,.014]];
  ring(stem.length,7,(j,a)=>{
   const [h,r]=stem[j];
   return [Math.sin(a)*r+.002*j*j,h,Math.cos(a)*r,0xf4d9ad,.42+.13*j];
  });
  // The pale fluted underside meets the rolled edge of the cap.
  const cap=[[.008,.107,0xb78051],[.047,.093,0xffdda3],[.052,.098,0xce7135],
   [.044,.12,0xb24f21],[.024,.137,0xc4652a],[.0001,.141,0xe68842]];
  ring(cap.length,14,(j,a,i)=>{
   const [r,h,c]=cap[j],w=r*(1+.065*Math.sin(5*a));
   return [.015+w*Math.sin(a),h+w*(.14*Math.cos(a)+.053*Math.sin(3*a)),w*Math.cos(a),c,j<2?.42+.32*(i%2):.93+.09*Math.cos(a)];
  });
 }else if(kind==='Rosettes'){
  for(let i=0;i<17;i++){
   const a=i*2.4,s=Math.sin(a),c=Math.cos(a),h=i/16,r=.206-.16*h;
   const k=pos.length/3;
   for(const [d,w,v,color] of [[0,.005,-.014,0x51482d],[.41,.038,.013,0x516c49],
    [.79,.03,.034,0x91a769],[1,.001,.096,0xc2794c]]){
    for(const j of [-1,0,1]){
     pos.push(r*d*s+c*w*j,v+d*h*.16+Math.abs(j)*w*.42,r*d*c-s*w*j);
     tint.set(color).multiplyScalar(j?1:.76).toArray(rgb,rgb.length);
    }
   }
   for(let j=k;j<k+9;j+=3)index.push(j,j+3,j+1,j+3,j+4,j+1,j+1,j+4,j+2,j+4,j+5,j+2);
  }
 }else{
  const profile=[[-.52,.74],[-.1,1],[.21,.81],[.34,.43]];
  ring(profile.length,7,(j,a,i)=>{
   const [h,r]=profile[j],w=r*(1+.23*Math.sin(a*3+1));
   return [w*Math.sin(a),h+.073*Math.sin(a*2),.66*w*Math.cos(a),0xffffff,.46+j*.16+.063*(i%3)];
  });
  for(let j=1;j<6;j++)index.push(21,21+j,22+j);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 g.setIndex(index);g.computeVertexNormals();return g;
}

// Pack by spatial cell as well as species so orbiting can cull whole
// patches. Each cell uses hysteresis to avoid toggling detail at the cutoff.
export function createUnderstory(T,land,nature,floor,seeded,dress,library=new Map()){
 const group=new T.Group(),batches=[],details=new Map();
 const groundNormal=new T.Vector3(),up=new T.Vector3(0,1,0);
 group.name='Woodland floor';group.position.y=floor;land.add(group);
 const shadeGeometry=new T.PlaneGeometry().rotateX(-Math.PI/2),shadeMat=nature.contact();
 const orient=new T.Quaternion(),spin=new T.Quaternion(),matrix=new T.Matrix4();
 const center=new T.Vector3(),scale=new T.Vector3();
 let generation=0,pending=false;
 function load(key){
  if(!library.has(key)){
   const request=fetch(new URL('./vendor/habitat/'+key+'.json?v=101',import.meta.url))
    .then(response=>{if(!response.ok)throw Error(response.statusText);return response.json();})
    .then(data=>data.map(pair=>decodePatch(T,pair)))
    .catch(e=>{library.delete(key);console.warn('Could not load '+key,e);return null;});
   library.set(key,request);
  }
  return library.get(key);
 }
 function clear(){
  for(const mesh of group.children){mesh.dispose();if(mesh.material!==shadeMat)mesh.material.dispose();}
  group.clear();batches.length=0;
 }
 async function build({place,season,variant,soil,clearance,key,quality,snow,rootRadius=.15,rootAspect=1}){
  const ticket=++generation;
  clear();
  const mix=layers(place,season,variant);
  // Establish cover first. Independent random streams keep one species'
  // rejection rate from changing the rest of the landscape.
  const rank={log:0,cane:0,granite:1,slate:1,fern:2,shoot:2,reeds:2,bloom:3,litter:4};
  const kinds=Object.keys(mix).sort((a,b)=>rank[a]-rank[b]);
  pending=kinds.length>0;
  const assets=await Promise.all(kinds.map(load));
  if(ticket!==generation)return;
  const shadows=[],cover=[],pockets=[];
  const dry=['west','desert','mesa','badlands','canyon','hoodoos'].includes(place);
  const woodland=['forest','bamboo','orchard','valley','river','waterfall','karst'].includes(place)||variant==='jungle';
  const banks=['shore','river','waterfall','lake','islands','gorge','fjord','atoll'].includes(place);
  const busy=(x,z,margin)=>cover.some(p=>{
   const dx=x-p.x,dz=z-p.z;
   if(Math.abs(dx)>p.size+margin||Math.abs(dz)>p.size+margin)return false;
   if(!p.log)return dx*dx+dz*dz<(p.radius+margin)**2;
   const t=Math.max(-p.size,Math.min(p.size,dx*p.c-dz*p.s));
   return (dx-p.c*t)**2+(dz+p.s*t)**2<(p.radius+margin)**2;
  });
  try{
   for(let i=0;i<kinds.length;i++){
    const kind=kinds[i],levels=assets[i];
    if(!levels)continue;
    const rng=seeded(key+' '+place+' '+kind),tiles=new Map();
    const stone=kind==='granite'||kind==='slate',log=kind==='cane'||kind==='log',debris=kind==='litter';
    const grass=!stone&&!log&&!debris;
    const limit=Math.round(mix[kind]*quality.density*(grass?1-.69*snow:1));
    const min=log?1.45:stone?.47:debris?.16:.31;
    const used=new Map();
    function spaced(x,z){
     const a=Math.floor(x/min),b=Math.floor(z/min);
     for(let u=a-1;u<=a+1;u++)for(let v=b-1;v<=b+1;v++){
      for(const [px,pz] of used.get(u*1000+v)||[])if((x-px)**2+(z-pz)**2<min*min)return false;
     }
     const id=a*1000+b;
     if(!used.has(id))used.set(id,[]);
     used.get(id).push([x,z]);return true;
    }
    let count=0,patch=null;
    for(let j=0;j<limit*14&&count<limit;j++){
     // Small plants and litter can fill the gaps between roots. Leave room
     // for the actual trunk or pot and keep logs off the walking approach.
     const angle=rng()*6.283,r=(log?3:stone?2.05:0)+rng()**.84*(place==='cave'?6:16);
     let x=r*Math.sin(angle),z=r*Math.cos(angle);
     if(kind==='fern'&&cover.length&&rng()<.56){
      const p=cover[Math.floor(rng()*cover.length)],d=p.radius+.26+rng()*.55;
      x=p.x+d*Math.sin(angle);z=p.z+d*Math.cos(angle);
     }else if(patch&&(grass||debris)&&rng()<.63){
      // Grow smaller families around a successful site, leaving gaps
      // between clearings. Every member must still fit its own terrain.
      const d=min*(1+.96*rng());
      x=patch.x+d*Math.sin(angle);z=patch.z+d*Math.cos(angle);
     }
     if(Math.hypot(x,z/rootAspect)<rootRadius+(debris?.06:grass?.24:.4)||!clearance(x,z))continue;
     const ground=soil(x,z),y=ground.height;
     if(!ground.land||y< -3.5||place==='volcano'&&Math.abs(x-4+1.65*Math.sin(z*.24))<1.15)continue;
     if(kind==='reeds'&&place!=='paddies'){
      // Lake interiors are nearly as low as the bank. Look for actual
      // water nearby so tall stems follow the shoreline and tidal inlets.
      if(y>.36)continue;
      const reach=.48+.85*rng();
      if(Math.min(soil(x+reach,z).height,soil(x-reach,z).height,
        soil(x,z+reach).height,soil(x,z-reach).height)>-.055)continue;
     }
     const zone=Math.sin(.81*x+.4*z)+Math.sin(1.34*z-x*.51);
     if(grass&&kind!=='reeds'&&zone<-.26&&rng()<.86)continue;
     const slopeX=(soil(x+.17,z).height-soil(x-.17,z).height)/.34;
     const slopeZ=(soil(x,z+.17).height-soil(x,z-.17).height)/.34;
     if(Math.hypot(slopeX,slopeZ)>(stone?2.15:log?.39:debris?.51:1.15))continue;
     groundNormal.set(-slopeX,1,-slopeZ).normalize();
     const scaleNear=grass?Math.min(1,.46+.31*Math.max(0,Math.hypot(x,z)-rootRadius)):1;
     const size=stone?.08+rng()**2*(place==='scree'?.84:.56):(.57+rng()*.79)*scaleNear;
     const yaw=rng()*6.283;
     if(busy(x,z,stone?size*.42:debris?.02:.09))continue;
     if(log){
      const ends=[-1,1].map(dir=>[x+dir*size*Math.cos(yaw),z-dir*size*Math.sin(yaw)]);
      if(ends.some(([u,v])=>!clearance(u,v)||!soil(u,v).land||
       Math.abs(soil(u,v).height-(y+slopeX*(u-x)+slopeZ*(v-z)))>.13))continue;
     }
     if(!spaced(x,z))continue;
     if(log||stone)cover.push({x,z,size,log,c:Math.cos(yaw),s:Math.sin(yaw),radius:size*(log?.15:.93)});
     if(!patch||rng()<.31)patch={x,z};
     if(kind==='reeds'||kind==='fern')pockets.push({x,z,radius:.22});
     const tile=Math.floor(x/9)*100+Math.floor(z/9);
     if(!tiles.has(tile))tiles.set(tile,[]);
     const rows=tiles.get(tile);
     center.set(x,y+(stone?-.12*size:debris?.011:-.021),z);
     orient.setFromUnitVectors(up,groundNormal).multiply(spin.setFromAxisAngle(up,yaw));
     scale.set(size*(stone?.74+rng()*.64:1),size*(stone?.61+rng()*.77:.8+rng()*.4),size);
     matrix.compose(center,orient,scale);
     const tint=new T.Color().setScalar(.68+rng()*.52);
     if(season==='autumn'&&grass)tint.multiply(new T.Color('#fcd391'));
     if(stone&&['moon','waste','volcano','orbit','cave'].includes(place))tint.multiply(new T.Color('#898c94'));
     if(stone&&dry)tint.multiply(new T.Color(kind==='slate'?'#e5b181':'#ffd298'));
     rows.push([matrix.clone(),tint]);count++;
     if(!debris){
      center.y=y+.003;
      scale.set(size*(log?2.61:stone?2.8:.85),1,size*(stone?2.42:.72));
      matrix.compose(center,orient,scale);
      if(nature.fitsContact(soil,matrix))shadows.push(matrix.clone());
     }
    }
    for(const rows of tiles.values()){
     const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:stone?.92:.79});
     if(stone)mat.userData.mineral=true;
     else if(grass)mat.userData.herb=true;
     else mat.userData.finish='timber';
     const mesh=new T.InstancedMesh(levels[0],mat,rows.length);
     rows.forEach(([m,c],idx)=>{mesh.setMatrixAt(idx,m);mesh.setColorAt(idx,c);});
     mesh.name=kind;mesh.receiveShadow=true;mesh.castShadow=!debris;
     // A cell can be broad and almost flat. Include both quality levels
     // in one fixed envelope so switching models never cuts a frond off.
     mesh.computeBoundingBox();
     const bounds=mesh.boundingBox.clone();
     mesh.geometry=levels[1];mesh.computeBoundingBox();mesh.geometry=levels[0];
     mesh.boundingBox.union(bounds).expandByScalar(grass?.17:.01);
     mesh.boundingSphere=mesh.boundingBox.getBoundingSphere(new T.Sphere());
     mesh.userData.groundCell=true;
     group.add(mesh);batches.push({mesh,levels,near:false,range:quality.density*11+2});
    }
   }
   function family(kind,anchors,limit){
    if(!anchors.length)return;
    const rand=seeded(key+' '+place+' '+kind),rows=[],chips=kind==='Stone chips';
    const budget=Math.round(limit*quality.density);
    // Keep a share of sites at walking distance from the roots. Bias a
    // subset of the samples, so the same plants still recur in the distance.
    const sites=anchors.slice().sort((a,b)=>a.x*a.x+a.z*a.z-b.x*b.x-b.z*b.z);
    const nearby=Math.max(1,Math.ceil(.14*sites.length));
    for(let i=0;i<budget*2&&rows.length<budget;i++){
     const p=sites[Math.floor(rand()*(i%2?sites.length:nearby))],a=rand()*6.283;
     const d=p.radius+.1+.43*rand(),dx=p.x+d*Math.sin(a),dz=p.z+d*Math.cos(a);
     const tint=new T.Color(chips?dry?0xc28960:banks?0x928777:0x85786c:0xffffff);
     if(kind==='Fungi'&&rand()<.42)tint.setRGB(.81,.98,1.23);
     const members=chips?5+Math.floor(7*rand()):2+Math.floor(4*rand());
     for(let j=0;j<members&&rows.length<budget;j++){
      const b=a+2.4*j,r=(chips?.14:dry?.26:.115)*Math.sqrt(j)*(.72+rand());
      const x=dx+r*Math.sin(b),z=dz+r*Math.cos(b);
      if(Math.hypot(x,z/rootAspect)<rootRadius+.23||!clearance(x,z)||busy(x,z,.025))continue;
      const ground=soil(x,z),y=ground.height;
      if(!ground.land||y< -3.5)continue;
      const sx=(soil(x+.08,z).height-soil(x-.08,z).height)/.16;
      const sz=(soil(x,z+.08).height-soil(x,z-.08).height)/.16;
      if(Math.hypot(sx,sz)>(chips?1.4:.58))continue;
      const size=(.66+.75*rand())/(1+j*.18);
      const w=size*(chips?.094:dry?1.26:1.38);
      if(rows.some(item=>(item.x-x)**2+(item.z-z)**2<(.72*(item.w+w)*(chips?1:dry?.19:.055))**2))continue;
      groundNormal.set(-sx,1,-sz).normalize();
      orient.setFromUnitVectors(up,groundNormal).multiply(spin.setFromAxisAngle(up,rand()*6.283));
      center.set(x,y,z);scale.set(w,w*(.75+.49*rand()),w);
      matrix.compose(center,orient,scale);
      rows.push({x,z,w,m:matrix.clone(),color:tint.clone().multiplyScalar(.64+.51*rand())});
      if(!chips){
       center.y+=.004;scale.set(w*(dry?.52:.23),1,w*(dry?.44:.18));matrix.compose(center,orient,scale);
       if(nature.fitsContact(soil,matrix))shadows.push(matrix.clone());
      }
     }
    }
    if(!rows.length)return;
    if(!details.has(kind))details.set(kind,groundShape(T,kind));
    const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.83,vertexColors:true});
    if(chips)mat.userData.mineral=true;
    const mesh=new T.InstancedMesh(details.get(kind),mat,rows.length);
    rows.forEach(({m,color},i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,color);});
    mesh.name=kind;mesh.receiveShadow=true;mesh.castShadow=!chips;group.add(mesh);
   }
   if(woodland&&season!=='winter'&&snow<.6)family('Fungi',[...cover.filter(p=>p.log),...pockets],season==='autumn'?76:47);
   if(dry&&snow<.6)family('Rosettes',cover,80);
   if(dry||banks||['scree','cliff','mountain','quarry','ruins','cave'].includes(place))
    family('Stone chips',[...cover,...pockets],240);
   if(shadows.length){
    const mesh=new T.InstancedMesh(shadeGeometry,shadeMat,shadows.length);
    shadows.forEach((m,i)=>mesh.setMatrixAt(i,m));group.add(mesh);
   }
   dress(group);
  }finally{pending=false;}
 }
 function update(eye){
  if(!batches.length)return;
  group.worldToLocal(center.copy(eye));
  for(const b of batches){
   const sphere=b.mesh.boundingSphere;
   const d=center.distanceTo(sphere.center);
   const near=d-sphere.radius*.47<b.range+(b.near?1.25:0);
   if(near!==b.near){b.mesh.geometry=b.levels[+near];b.near=near;}
  }
 }
 return {build,update,group,cancel(){generation++;pending=false;},get pending(){return pending;}};
}
