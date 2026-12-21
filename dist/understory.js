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

// Pack by spatial cell as well as species so orbiting can cull whole
// patches. Each cell uses hysteresis to avoid toggling detail at the cutoff.
export function createUnderstory(T,land,nature,floor,seeded,dress,library=new Map()){
 const group=new T.Group(),batches=[];
 const groundNormal=new T.Vector3(),up=new T.Vector3(0,1,0);
 group.name='Woodland floor';group.position.y=floor;land.add(group);
 const shadeGeometry=new T.PlaneGeometry().rotateX(-Math.PI/2),shadeMat=nature.contact();
 const orient=new T.Quaternion(),spin=new T.Quaternion(),matrix=new T.Matrix4();
 const center=new T.Vector3(),scale=new T.Vector3();
 let generation=0,pending=false;
 function load(key){
  if(!library.has(key)){
   const request=fetch(new URL('./vendor/habitat/'+key+'.json?v=93',import.meta.url))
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
  const kinds=Object.keys(mix);
  pending=kinds.length>0;
  const assets=await Promise.all(kinds.map(load));
  if(ticket!==generation)return;
  const shadows=[];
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
    let count=0;
    for(let j=0;j<limit*14&&count<limit;j++){
     // Small plants and litter can fill the gaps between roots. Leave room
     // for the actual trunk or pot and keep logs off the walking approach.
     const angle=rng()*6.283,r=(log?3:stone?2.05:0)+rng()**.84*(place==='cave'?6:16);
     const x=r*Math.sin(angle),z=r*Math.cos(angle);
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
     if(grass&&zone<-.26&&rng()<.86)continue;
     const slopeX=(soil(x+.17,z).height-soil(x-.17,z).height)/.34;
     const slopeZ=(soil(x,z+.17).height-soil(x,z-.17).height)/.34;
     if(Math.hypot(slopeX,slopeZ)>(stone?2.15:log?.39:debris?.51:1.15)||!spaced(x,z))continue;
     groundNormal.set(-slopeX,1,-slopeZ).normalize();
     const scaleNear=grass?Math.min(1,.46+.31*Math.max(0,r-rootRadius)):1;
     const size=stone?.08+rng()**2*(place==='scree'?.84:.56):(.57+rng()*.79)*scaleNear;
     const yaw=rng()*6.283;
     if(log){
      const ends=[-1,1].map(dir=>[x+dir*size*Math.cos(yaw),z-dir*size*Math.sin(yaw)]);
      if(ends.some(([u,v])=>!clearance(u,v)||!soil(u,v).land||
       Math.abs(soil(u,v).height-(y+slopeX*(u-x)+slopeZ*(v-z)))>.13))continue;
     }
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
     if(stone&&['west','desert','mesa','badlands','canyon'].includes(place))tint.multiply(new T.Color('#ffa361'));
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
     mesh.computeBoundingSphere();
     group.add(mesh);batches.push({mesh,levels,near:false,range:quality.density*11+2});
    }
   }
   if(shadows.length){
    const mesh=new T.InstancedMesh(shadeGeometry,shadeMat,shadows.length);
    shadows.forEach((m,i)=>mesh.setMatrixAt(i,m));group.add(mesh);
   }
   dress(group);
  }finally{pending=false;}
 }
 function update(eye){
  for(const b of batches){
   const sphere=b.mesh.boundingSphere;
   const d=center.copy(sphere.center).add(group.position).add(land.position).distanceTo(eye);
   const near=d-sphere.radius*.47<b.range+(b.near?1.25:0);
   if(near!==b.near){b.mesh.geometry=b.levels[+near];b.near=near;}
  }
 }
 return {build,update,group,cancel(){generation++;pending=false;},get pending(){return pending;}};
}
