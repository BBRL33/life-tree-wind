// Shared procedural surfaces and reusable plant templates for the scenery.
export function createNature(T,compact){
 // A single atlas for all growth habits. Draw leaves in local coordinates so
 // the same cutouts (including the spaces between leaves) reach the depth pass.
 const size=512,tile=size/2,data=new Uint8Array(size*size*4);
 const clamp=x=>Math.min(1,Math.max(0,x));
 function random(seed){
  let a=seed|0;
  return ()=>((a=Math.imul(a,1664525)+1013904223|0)>>>0)/4294967296;
 }
 const noise=random(407);
 // Pad transparent pixels with green so mip interpolation never gives a
 // distant spray a black outline.
 for(let i=0;i<data.length;i+=4){data[i]=188;data[i+1]=188;data[i+2]=149;}
 function blade(cell,x,y,angle,length,width,shade,stem=false){
  const s=Math.sin(angle),c=Math.cos(angle),left=cell%2*tile,top=(cell>>1)*tile;
  const u=x*tile,v=y*tile,l=length*tile,r=width*tile;
  for(let j=Math.max(1,Math.floor(Math.min(v,v+c*l)-r));j<Math.min(tile-1,Math.max(v,v+c*l)+r);j++)
   for(let i=Math.max(1,Math.floor(Math.min(u,u+s*l)-r));i<Math.min(tile-1,Math.max(u,u+s*l)+r);i++){
    const t=((i-u)*s+(j-v)*c)/l,b=((i-u)*c-(j-v)*s)/r;
    if(t<0||t>1||Math.abs(b)>(stem?1:Math.sin(Math.PI*t)**.72*(.96+.04*Math.cos(t*55))))continue;
    const veins=Math.abs(b)<.037||Math.cos(46*t-5*Math.abs(b))>.95;
    const f=clamp(shade*(.76+.16*t+.09*noise()+(veins?.19:0)-.08*b));
    const p=((j+top)*size+left+i)*4;
    data.set([f*255,f*251+4,f*221,255],p);
   }
 }
 for(let cell=0;cell<2;cell++){
  const needle=cell===1,n=needle?13:5;
  blade(cell,.5,.02,0,.84,.009,.74,true);
  for(let i=0;i<n;i++)for(const side of [-1,1]){
   const t=i/n;
   blade(cell,.5,.05+.68*t+.09*noise(),side*(1.08-.46*t+.48*noise()),(.44-.18*t)*(.72+.32*noise()),needle?.023:.083-.018*t,.77+.38*noise());
  }
  blade(cell,.5,.72,.03,.265,needle?.027:.076,1.1);
 }
 blade(2,.5,.018,0,.955,.455,1.08);
 for(let i=0;i<19;i++)blade(3,.5,.5,i*6.283/19,.43+.056*noise(),.062,.91+.17*noise());
 // Reserve a solid white swatch for the woody skeleton.
 for(let i=253;i<259;i++)for(let j=253;j<259;j++)data.fill(255,(i*size+j)*4,(i*size+j+1)*4);
 const atlas=new T.DataTexture(data,size,size);
 atlas.generateMipmaps=true;atlas.minFilter=T.LinearMipmapLinearFilter;
 atlas.magFilter=T.LinearFilter;atlas.needsUpdate=true;
 function leaves(){
  const m=new T.MeshStandardMaterial({map:atlas,alphaTest:.33,vertexColors:true,side:T.DoubleSide,roughness:.86});
  m.userData.foliage=true;return m;
 }
 // Normalized trees have a one-unit height and crown radius. Each fork ends
 // in several folded sprays facing different directions, never camera-facing.
 function plant(kind,variant=0,far=false,bare=false){
  const rand=random(153+variant*727+kind.length*123);
  const p=[],uv=[],col=[],index=[],V=T.Vector3,up=new V(0,1,0),tau=2*Math.PI;
  const point=(v,c,u=.5,t=.5)=>{p.push(v.x,v.y,v.z);col.push(c.r,c.g,c.b);uv.push(u,t);};
  const radial=(a,r,y)=>new V(Math.sin(a)*r,y,Math.cos(a)*r);
  const tint=(hex,k)=>new T.Color(hex).multiplyScalar(k);
  const bark=tint('#825437',1),sprig=tint('#657336',1);
  function branch(a,b,r,s,c=bark){
   const n=r>.042?7:4,dir=b.clone().sub(a).normalize();
   const x=new V().crossVectors(dir,Math.abs(dir.y)<.96?up:new V(1,0,0)).normalize(),z=new V().crossVectors(dir,x);
   const start=p.length/3;
   for(let i=0;i<n;i++){
    const v=x.clone().multiplyScalar(Math.cos(tau*i/n)).addScaledVector(z,Math.sin(tau*i/n));
    const k=start+2*i,j=start+2*((i+1)%n),tone=c.clone().multiplyScalar(.69+rand()*.38);
    point(a.clone().addScaledVector(v,r),tone);point(b.clone().addScaledVector(v,s),tone);
    index.push(k,j,k+1,k+1,j,j+1);
   }
  }
  function spray(base,a,w,l,rise,cell,light){
   const k=p.length/3,u=cell%2*.5,v=(cell>>1)*.5;
   const flat=cell===3,tilt=flat?0:(rand()-.5)*.96;
   const side=radial(a+Math.PI/2,w*.5,tilt*w);
   const c=tint('#ffffff',light),dark=c.clone().multiplyScalar(.61);
   const arc=flat||far?0:w*(.14+.13*rand()),twist=arc*(rand()-.5);
   const rows=arc?2:1;
   for(let j=0;j<=rows;j++){
    const t=j/rows,mid=base.clone().add(radial(a,l*t,t*rise+arc*4*t*(1-t)));
    for(const i of [-1,0,1]){
     const crease=i===0||flat?0:-.093*w;
     const offset=side.clone().multiplyScalar(i);offset.y+=crease+i*t*twist;
     const tone=dark.clone().lerp(c,t).multiplyScalar(i===0?1:.9+.1*i*tilt);
     point(mid.clone().add(offset),tone,u+.25+i*.239,v+.005+.49*t);
     if(i===1||j===rows)continue;
     const n=k+j*3+i+1;
     index.push(n,n+3,n+1,n+1,n+3,n+4);
    }
   }
  }
  const root=new V(),buds=[];
  if(kind==='tree'){
   const fork=(base,a,rise,reach,r,depth)=>{
    const tip=base.clone().add(radial(a,reach,rise));
    branch(base,tip,r,r*.57);
    if(depth>0){
     const count=depth===2?3:2;
     for(let j=0;j<count;j++)fork(tip,a+(j-(count-1)*.5)*1.49+rand()*.61-.3,
      rise*(.45+rand()*.37),reach*.67,r*.55,depth-1);
    }
    if(depth===0)buds.push(tip.clone());
    if(bare||depth>1)return;
    // Near trees have secondary shoots with leaves splayed on either
    // side of the stem. Distant trees share broader, simpler sprays.
    for(let j=0;j<(far?3:compact?3:4);j++){
     const angle=a+j*2.4+rand()*.46;
     if(far){
      spray(tip,angle,.58+rand()*.17,.24+rand()*.19,rand()*.19-.063,0,.67+tip.y*.36+rand()*.29);
      continue;
     }
     const shoot=tip.clone().add(radial(angle,.12+rand()*.14,rand()*.165-.052));
     branch(tip,shoot,.006,.002,sprig);
     const strength=.51+tip.y*.43+rand()*.22;
     for(let b=0;b<3;b++){
      const start=b===2?shoot:tip.clone().lerp(shoot,.32+b*.31);
      const bearing=angle+(1-b*.12)*[1.18,-1.18,0][b];
      spray(start,bearing,.17+rand()*.104,.116+rand()*.112,rand()*.116-.062,0,strength+.08*b);
     }
    }
   };
   for(let i=0;i<5;i++){
    const a=i*1.257+rand()*.47;
    branch(radial(a,.17+rand()*.19,-.014),radial(a,.077,.043),.008,.046);
    branch(radial(a,.077,.043),new V(0,.096+rand()*.056,0),.046,.032);
   }
   let base=root;
   for(let i=0;i<6;i++){
    const node=base.clone().add(radial(i*2.4,rand()*.07,i===0?.26:.102));
    branch(base,node,.093-i*.013,.081-i*.013);base=node;
    const a=i*2.4+rand()*.6;
    fork(node,a,.14+rand()*.065,.34-i*.039,.042-i*.004,far?1:i<4?2:1);
    if(i<4)fork(node,a+3,.12+rand()*.08,.28-i*.028,.035,1);
   }
  }else if(kind==='pine'){
   branch(root,up,.082,.009);
   for(let j=0;j<(far?7:11);j++){
    const t=j/(far?7:11);
    for(let i=0;i<6;i++){
     const a=2.4*j+i*1.047,w=(1-t)*.86+.14;
     const base=new V(0,.19+t*.78+rand()*.044,0);
     const end=base.clone().add(radial(a,w*.61,-.09*w));
     branch(base,end,.019*w,.003);
     for(let k=0;k<(far?2:7);k++)spray(base.clone().lerp(end,k*(far?.43:.15)),a+(k%2?.62:-.59),(far?.74:.38)*w,(far?.64:.46)*w,(rand()-.48)*.21*w,1,.8+t*.36+rand()*.27);
    }
   }
  }else if(kind==='flower'){
   spray(new V(0,-1,0),0,2,0,2,3,1.2);
  }else if(kind==='bamboo'){
   const tip=new V(0,.57,.76);branch(root,tip,.018,.009,sprig);
   for(let j=0;j<6;j++)spray(tip.clone().multiplyScalar(.18+j*.15),(j%2?1:-1)*(.3+rand()*.83),.6,.68,rand()*.7-.51,1,.91+rand()*.48);
  }else if(kind==='leaf'||kind==='grass'){
   for(let i=0;i<(kind==='grass'?14:1);i++)spray(root,2.4*i,kind==='grass'?.12:1,.38+.61*rand(),.48+.52*rand(),2,.82+rand()*.4);
  }else{
   for(let i=0;i<6;i++){
    const a=i*2.4,tip=radial(a,.31+rand()*.22,.29+rand()*.32);
    branch(root,tip,.034,.012,sprig);
    for(let j=0;j<4;j++){
     const angle=a+(j-1.5)*1.28;
     spray(tip,angle,.57+rand()*.28,.38+rand()*.27,.14+rand()*.39,0,.68+rand()*.53);
     spray(tip.clone().multiplyScalar(.57),angle,.22,.31,.05+rand()*.25,2,.56+rand()*.31);
    }
   }
  }
  const g=new T.BufferGeometry();
  for(const [name,array,n] of [['position',p,3],['uv',uv,2],['color',col,3]])g.setAttribute(name,new T.Float32BufferAttribute(array,n));
  if(kind==='tree'||kind==='pine')g.userData.walkTree=true;
  if(buds.length)g.userData.buds=buds;
  g.setIndex(index);g.computeVertexNormals();return g;
 }
 // Sample displacement in object space before expansion into instances.
 // Shared positions get identical offsets, including at UV seams.
 function displace(g,seed,box=false){
  const p=g.attributes.position,phase=1.7+seed*5.33;
  const field=(x,y,z)=>Math.sin(x*3.47+z*2.4+phase)*Math.cos(y*4.3-x*1.7+phase)+.54*Math.sin(y*7.3+z*3.6);
  for(let i=0;i<p.count;i++){
   let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   const fine=field(5*x,6*y,5*z),broad=field(x,y,z);
   if(box){
    const v=new T.Vector3(x,y,z),core=v.clone().clampScalar(-.463,.463);
    const edge=v.sub(core);
    if(edge.length()>.038)edge.setLength(.032-.014*clamp(.35+fine*.5));
    p.setXYZ(i,...core.add(edge).toArray());
   }else{
    const terrace=y+.046*broad;
    const scale=.992+.125*broad+.057*field(2*x,3*y,2*z)+.033*fine-.063*Math.exp(-8*Math.abs(fine));
    p.setXYZ(i,x*scale-.095*y,Math.min(.9,Math.max(-.86,y*scale+.041*Math.sin(terrace*19))),z*scale);
   }
  }
  g.computeVertexNormals();return g;
 }
 function rock(seed=0,detail=compact?4:7){
  const g=displace(new T.IcosahedronGeometry(1,detail),seed);
  g.userData.walkRock=true;
  // Average normals across adjacent faces, retaining the creases where
  // bedding planes have fractured. The original polyhedron is unindexed.
  const {position:p,normal:n,uv}=g.attributes,groups=new Map(),keys=[];
  for(let i=0;i<p.count;i++){
   const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*10000)).join(',');
   let corner=groups.get(key);
   if(!corner)groups.set(key,corner={normal:new T.Vector3(),id:-1});
   const v=corner.normal;v.x+=n.getX(i);v.y+=n.getY(i);v.z+=n.getZ(i);keys.push(corner);
  }
  for(const corner of groups.values())corner.normal.normalize();
  const face=new T.Vector3(),pos=[],normals=[],tex=[],index=[];
  for(let i=0;i<p.count;i++){
   const corner=keys[i],u=uv.getX(i),v=uv.getY(i);
   face.fromBufferAttribute(n,i);
   const dot=face.dot(corner.normal);
   // Share smooth corners only. Preserve the longitude seam and the
   // separate normals on the two sides of a fracture.
   if(dot>.90){
    const j=corner.id;
    if(j>=0&&Math.abs(tex[j*2]-u)<1e-5&&Math.abs(tex[j*2+1]-v)<1e-5){
     index.push(j);continue;
    }
    if(j<0)corner.id=pos.length/3;
    face.copy(corner.normal);
   }else if(dot>.62)face.lerp(corner.normal,.78).normalize();
   index.push(pos.length/3);pos.push(p.getX(i),p.getY(i),p.getZ(i));
   normals.push(face.x,face.y,face.z);tex.push(u,v);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));g.setIndex(index);
  return g;
 }
 const masonry=()=>displace(new T.BoxGeometry(1,1,1,4,4,4),1,true);
 // Small, slope-aligned ambient contact patches remain under the stems in
 // indirect light, even beyond the directional light's shadow frustum.
 // A soft contact patch only belongs on a continuous surface. Check
 // its visible area in world space, including rotated logs and stones.
 function fitsContact(soil,matrix){
  const m=matrix.elements;
  for(let i=0;i<8;i++){
   const u=.36*Math.cos(i*Math.PI/4),v=.36*Math.sin(i*Math.PI/4);
   const ground=soil(m[12]+m[0]*u+m[8]*v,m[14]+m[2]*u+m[10]*v);
   if(!ground.land||Math.abs(m[13]+m[1]*u+m[9]*v-ground.height)>.028)return false;
  }
  return true;
 }
 function contact(){
  return new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
   uniforms:{opacity:{value:1}},side:T.DoubleSide,
   vertexShader:`varying vec2 offset;
    void main(){offset=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 offset;uniform float opacity;
    void main(){float r=dot(offset,offset);gl_FragColor=vec4(.013,.021,.008,.48*exp(-4.5*r)*opacity);}`});
 }
 // Tileable vector field in RG. The other channels store independent foam
 // and fracture patterns. Blend two advected samples to avoid a reset seam.
 const n=256,field=new Uint8Array(n*n*4);
 const noiseAt=(x,y)=>Math.sin(x+1.6*Math.sin(y*2))+Math.cos(2*y+.7*Math.sin(x*3))+.6*Math.sin(x*4-y*3);
 for(let i=0;i<n*n;i++){
  const x=i%n*6.2831853/n,y=Math.floor(i/n)*6.2831853/n;
  const f=noiseAt(x,y),g=noiseAt(y+4,x+2);
  const h=noiseAt(3*x+.4*g,3*y+.5*f)+.55*noiseAt(7*x,7*y)+.23*noiseAt(15*x,15*y);
  field.set([128+47*f,128+47*g,255*clamp(.5+.18*h),255*clamp(Math.abs(h+.5*g))],4*i);
 }
 const flow=new T.DataTexture(field,n,n);
 flow.wrapS=flow.wrapT=T.RepeatWrapping;flow.generateMipmaps=true;
 flow.magFilter=T.LinearFilter;flow.minFilter=T.LinearMipmapLinearFilter;flow.needsUpdate=true;
 const advect=`
  uniform sampler2D drift;
  vec4 turbulence(vec2 uv,float clock,vec2 current){
   vec2 velocity=(texture2D(drift,uv*.61).rg-.5)*.56+current;
   vec2 phase=fract(vec2(clock,clock+.5));
   vec4 a=texture2D(drift,uv-phase.x*velocity);
   vec4 b=texture2D(drift,uv-phase.y*velocity+vec2(.41,.27));
   return mix(a,b,abs(phase.x*2.-1.));
  }`;
 // Noise in adjacent z slices shares a texel (RG). Hardware filtering
 // handles x and y, so one texture read interpolates a volume sample.
 function eruption(clock){
  const randomByte=random(7823),bytes=new Uint8Array(256*256*4);
  for(let i=0;i<bytes.length;i+=4){bytes[i]=Math.floor(256*randomByte());bytes[i+3]=255;}
  for(let y=0;y<256;y++)for(let x=0;x<256;x++)
   bytes[(y*256+x)*4+1]=bytes[(((y+17)&255)*256+((x+37)&255))*4];
  const atlas=new T.DataTexture(bytes,256,256);
  atlas.wrapS=atlas.wrapT=T.RepeatWrapping;atlas.minFilter=atlas.magFilter=T.LinearFilter;
  atlas.userData.habitat=true;atlas.needsUpdate=true;
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
   uniforms:{clock,volumeNoise:{value:atlas}},
   vertexShader:`varying vec3 origin,wall;
    void main(){
     origin=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
     wall=position;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`varying vec3 origin,wall;
    uniform sampler2D volumeNoise;
    uniform float clock;
    float n3(vec3 p){
     vec3 cell=floor(p),u=smoothstep(vec3(0.),vec3(1.),fract(p));
     vec2 v=texture2D(volumeNoise,(cell.xy+vec2(37.,17.)*cell.z+u.xy+.5)/256.).rg;
     return mix(v.r,v.g,u.z);
    }
    // Move the turbulent field upward through a widening, wind-bent core.
    float density(vec3 p){
     float h=p.y/22.;
     vec2 axis=vec2(7.6*h*h,.69*sin(h*8.-clock*.48)*h);
     vec2 radial=p.xz-axis;
     float r=length(radial)/(1.82+4.74*h);
     if(r>1.46)return 0.;
     vec3 q=vec3(radial.x,p.y-clock*1.92,radial.y)*.356;
     float curl=n3(q*.57+vec3(clock*.12,0.,7.));
     q+=1.57*(curl-.5);
     float billow=.58*n3(q)+.28*n3(q.yzx*2.16+clock*.13)+.14*n3(q.zxy*4.79);
     return smoothstep(.1,.71,billow+.34-.64*r-.13*h)*(1.-smoothstep(.62,1.,h));
    }
    void main(){
     vec3 lo=vec3(-7.,0.,-8.),hi=vec3(16.,22.,8.);
     bool within=all(greaterThanEqual(origin,lo))&&all(lessThanEqual(origin,hi));
     if(within==gl_FrontFacing)discard;
     vec3 ray=normalize(wall-origin),start=within?origin:wall;
     vec3 stop=max((hi-start)/ray,(lo-start)/ray);
     float stride=min(stop.x,min(stop.y,stop.z))/${compact?'22.':'32.'};
     float jitter=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
     vec3 p=start+ray*(stride*jitter),col=vec3(0.);
     float trans=1.;
     for(int i=0;i<${compact?22:32};i++){
      float ash=density(p);
      if(ash>.004){
       float extinction=1.-exp(-ash*stride*.87);
       float edge=clamp(.48+1.5*(ash-density(p+vec3(-.86,1.21,.48))),0.,1.);
       vec3 lit=mix(vec3(.028,.025,.033),vec3(.31,.29,.285),edge*edge);
       lit+=vec3(1.64,.21,.022)*exp(-p.y*.61)*(1.1-.64*ash);
       col+=trans*extinction*lit;
       trans*=1.-extinction;
       if(trans<.017)break;
      }
      p+=stride*ray;
     }
     if(trans>.998)discard;
     gl_FragColor=vec4(col/(1.-trans),1.-trans);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`});
  material.map=atlas;material.userData.plume='ash';material.forceSinglePass=true;
  const volume=new T.Mesh(new T.BoxGeometry(23,22,16).translate(4.5,11,0),material);
  volume.userData.walkVolumes=[];volume.userData.skipFinish=true;
  return volume;
 }
 function plume(type,origins,time){
  const p=[],a=[],rand=random(1717);
  for(const [x,y,z] of origins){
   p.push(x,y,z);a.push(rand(),rand(),rand(),rand());
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('seed',new T.Float32BufferAttribute(a,4));
  const wet=type==='falls',hot=type==='lava';
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:hot?T.AdditiveBlending:T.NormalBlending,
   uniforms:{clock:time,smoke:{value:new T.Color(wet?'#e2f8ff':hot?'#ac5336':'#c0de98')},spark:{value:new T.Color(wet?'#ffffff':hot?'#ff973a':'#e0ff67')}},
   vertexShader:`attribute vec4 seed;uniform float clock;varying float fade,haze;
    void main(){
     haze=step(.57,seed.x);
     float t=fract(seed.y+clock*(.6+seed.w)*mix(${wet?'1.56':hot?'.81':'1.25'},.31,haze));
     vec3 p=position;
     float a=seed.z*6.283;
     p.xz+=vec2(sin(a),cos(a))*t*(${wet?'1.85':'.51'}+seed.w);
     p.x+=haze*t*t*(.5+sin(clock+seed.y*13.));
     p.y+=mix(${wet?'4.9*t*(1.-t)':hot?'t*2.9':'1.5*t*(1.-t)'},t*2.45,haze)*(.35+seed.w);
     vec4 view=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*view;
     fade=sin(t*3.14159)*mix(.91,${wet?'.09':hot?'.14':'.22'},haze);
     gl_PointSize=clamp(mix(${wet?'39.':hot?'67.':'52.'},590.+850.*t,haze)*(.5+seed.z)/max(.2,-view.z),1.,180.);
    }`,
   fragmentShader:`uniform vec3 spark,smoke;varying float fade,haze;
    void main(){float d=length(gl_PointCoord*2.-1.);
     float a=mix(${!hot&&!wet?'1.-smoothstep(.07,.34,abs(d-.62))':'1.-smoothstep(.25,1.,d)'},pow(max(0.,1.-d*d),3.),haze);
     gl_FragColor=vec4(mix(spark,smoke,haze),fade*a);}`});
  m.userData.plume=type;
  const obj=new T.Points(g,m);obj.frustumCulled=false;return obj;
 }
 // A monotone flow profile shared by the ground, molten surface and
 // rock placement. The rim is breached on the downhill side of the vent.
 const ease=(x,a,b)=>{const k=Math.min(1,Math.max(0,(x-a)/(b-a)));return k*k*(3-2*k);};
 const vent={
  summit:{x:1,z:-26,y:7.96,r:3.47},basin:{x:5,z:19,y:-2.28,r:4.53},
  path(z){
   const x=4.19-1.17*Math.sin(z*.32)+.62*Math.sin(.7*z);
   return 1+(x-1)*ease(z,-25,-12)+(5-x)*ease(z,11,19);
  },
  width:z=>1.04+.13*Math.sin(.82*z)+.08*Math.sin(z*2.4)+.45*ease(-z,9,20)+.77*ease(z,11,19),
  level:z=>7.96-8.12*ease(z,-23,-1)-2.12*ease(z,-1,17),
  shore(a){return 1+.082*Math.sin(a*5)+.054*Math.cos(a*9)+.028*Math.sin(a*15);},
  surface(x,z,m){
   const {summit:v,basin:b}=this;
   const a=Math.atan2(z-v.z,x-v.x),d=Math.hypot(x-v.x,z-v.z),t=d/this.shore(a);
   const ravine=.39*Math.sin(12*a+d*.3)+.22*Math.sin(28*a-d*.4)+.16*Math.sin(42*a);
   const slope=(1-ease(d,2,25))**1.43;
   const bed=(m-.5)*2.8+.52*Math.cos(x*.62+z*.4)+.24*Math.sin(x*1.6-z*.76);
   let h=bed*ease(Math.hypot(x,z),1.68,6.8)+slope*(9.55+ravine*1.58+3.33*(m-.44));
   h+=1.46*Math.exp(-(((t-4.35)/1.21)**2));
   h+=(v.y-.98-h)*(1-ease(t,2.81,4.39));
   const pool=Math.hypot(x-b.x,z-b.z)/this.shore(Math.atan2(z-b.z,x-b.x));
   h+=(b.y-.74-h)*(1-ease(pool,3.8,6.01));
   const w=this.width(z),u=Math.abs(x-this.path(z))/w,reach=ease(z,-26,-23)*(1-ease(z,16,20));
   const bank=this.level(z)-.41+(.82+.44*m)*ease(u,.43,1.28);
   return h+(bank-h)*reach*(1-ease(u,1.16,2.1));
  }
 };
 // Swept footprint of the mine siding and its timber bents in cave units.
 function mineReserve(x,z,pad=0){
  const distance=x< -6.8?Math.abs(z):z>3.3?Math.abs(x+3.48):
   Math.abs(Math.hypot(x+6.8,z-3.3)-3.32);
  return (z<=6.14+pad&&distance<1.13+pad)||
   Math.abs(Math.abs(x)-5.34)<.39+pad&&(Math.abs(Math.abs(z)-4.65)<.39+pad||x>0&&Math.abs(z)<.39+pad);
 }
 return {mineReserve,plant,leaves,rock,masonry,contact,fitsContact,flow,advect,plume,eruption,displace,vent};
}
