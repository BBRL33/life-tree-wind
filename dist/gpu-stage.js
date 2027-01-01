import {scene,field,finish} from './gpu-shaders.js?v=113';

// A WebGPU backend for the existing Three scene graph. Keep the interleaved
// layout in sync with Input and ObjectInfo in gpu-shaders.js.
const STRIDE=40;
const vertexSlots=[
 {arrayStride:36,stepMode:'vertex',attributes:['float32x3','snorm16x4','float32x2','float16x4'].map((format,i)=>({format,shaderLocation:i,offset:[0,12,20,28][i]}))},
 {arrayStride:96,stepMode:'instance',attributes:Array.from({length:6},(_,i)=>({format:'float32x4',shaderLocation:i+4,offset:i*16}))}
];
export async function createStage(T,failed){
 const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
 if(!adapter)throw Error('No adapter');
 const d=await adapter.requestDevice();
 try{return await makeStage(T,d,failed);}catch(e){d.destroy();throw e;}
}
async function makeStage(T,d,failed){
 const canvas=document.createElement('canvas'),context=canvas.getContext('webgpu');
 const format=navigator.gpu.getPreferredCanvasFormat(),hdr='rgba16float',z='depth24plus';
 context.configure({device:d,format,alphaMode:'opaque'});
 const V=GPUShaderStage.VERTEX,F=GPUShaderStage.FRAGMENT,B=GPUBufferUsage,U=GPUTextureUsage;
 const group=(layout,resources)=>d.createBindGroup({layout,entries:resources.flatMap((resource,binding)=>resource?[{binding,resource}]:[])});
 const layout=entries=>d.createBindGroupLayout({entries:entries.map((item,binding)=>({binding,visibility:V|F,...item}))});
 const sampler=d.createSampler({minFilter:'linear',magFilter:'linear',mipmapFilter:'linear',maxAnisotropy:4,addressModeU:'repeat',addressModeV:'repeat'});
 const clamp=d.createSampler({minFilter:'linear',magFilter:'linear'});
 const comparison=d.createSampler({compare:'less-equal',minFilter:'linear',magFilter:'linear'});
 const global=layout([{buffer:{}},{buffer:{type:'read-only-storage'}},{sampler:{}},{texture:{}},{texture:{}},{texture:{}}]);
 const perDraw=layout([{texture:{}},{texture:{}},{buffer:{hasDynamicOffset:true,minBindingSize:4}}]);
 const light=layout([{texture:{sampleType:'depth'}},{sampler:{type:'comparison'}},{texture:{}},{texture:{sampleType:'depth'}}]);
 const pipelineLayout=d.createPipelineLayout({bindGroupLayouts:[global,perDraw,light]});
 const build=async(code,label)=>{
  const module=d.createShaderModule({code,label});
  const errors=(await module.getCompilationInfo()).messages.filter(m=>m.type==='error');
  if(errors.length)throw Error(label+': '+errors.map(m=>m.lineNum+' '+m.message).join(' '));
  return module;
 };
 const [module,flow,post]=await Promise.all([build(scene,'Grove'),build(field,'Wind and eddies'),build(finish,'Light')]);
 const blend={color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}};
 const pipes={};
 const make=(name,entryPoint,fragment,transparent=false,depthWrite=true,samples=1)=>{
  const depthOnly=name==='depth';
  return d.createRenderPipelineAsync({label:name,layout:pipelineLayout,
   vertex:{module,entryPoint,buffers:vertexSlots},
   fragment:{module,entryPoint:fragment,targets:depthOnly?[]:[{format:hdr,blend:transparent?blend:undefined}]},
   primitive:{topology:'triangle-list',cullMode:'none'},
   multisample:{count:samples},
   depthStencil:{format:z,depthWriteEnabled:depthWrite,depthCompare:'less-equal',depthBias:depthOnly?2:0,depthBiasSlopeScale:depthOnly?1.2:0}
  }).then(p=>pipes[name]=p);
 };
 const screenPass=(entryPoint,target=hdr)=>d.createRenderPipelineAsync({label:entryPoint,layout:'auto',
  vertex:{module:post,entryPoint:'quad'},fragment:{module:post,entryPoint,targets:[{format:target}]}});
 const [compute,final,scattering,contacts,extract,reduce,expand,resolveDepth]=await Promise.all([
  d.createComputePipelineAsync({layout:'auto',compute:{module:flow,entryPoint:'flow'}}),
  screenPass('composite',format),screenPass('scatterSun','rg16float'),screenPass('contactLight'),
  screenPass('extractGlow'),screenPass('reduceGlow'),screenPass('expandGlow'),
  d.createRenderPipelineAsync({label:'Resolve camera depth',layout:'auto',
   vertex:{module:post,entryPoint:'quad'},fragment:{module:post,entryPoint:'resolveDepth',targets:[]},
   depthStencil:{format:z,depthWriteEnabled:true,depthCompare:'always'}}),
  make('solid4','vertex','opaque',false,true,4),make('alpha4','vertex','paint',true,false,4),
  make('depth','shadowVertex','shadow'),make('mirror','reflectVertex','mirrorPaint'),
  make('mirrorAlpha','reflectVertex','mirrorPaint',true,false),make('solid','vertex','opaque'),make('alpha','vertex','paint',true,false)
 ]);
 function upload(data,usage){
  const buf=d.createBuffer({size:Math.max(4,Math.ceil(data.byteLength/4)*4),usage:usage|B.COPY_DST});
  if(data.length)d.queue.writeBuffer(buf,0,data);
  return buf;
 }
 const frame=new Float32Array(416),uniforms=upload(frame,B.UNIFORM);
 const spots=Array.from({length:8},()=>({camera:new T.PerspectiveCamera(),vp:new T.Matrix4(),
  frustum:new T.Frustum(),buffer:upload(frame,B.UNIFORM)}));
 // A blossom that spans one or two texels in a lamp's depth map can
 // contain hundreds of visible triangles. Use its fitted silhouette in
 // those tiles only, retaining every stem transform and wind phase.
 const lampShapes=new WeakMap();
 function flowerShadow(g){
  if(!lampShapes.has(g)){
   if(!g.boundingBox)g.computeBoundingBox();
   const size=g.boundingBox.getSize(new T.Vector3()),center=g.boundingBox.getCenter(new T.Vector3());
   const shape=new T.OctahedronGeometry(1,0);
   shape.scale(.56*size.x,.56*size.y,.56*size.z);
   shape.translate(center.x,center.y,center.z);
   lampShapes.set(g,shape);
  }
  return geometry(lampShapes.get(g));
 }
 const texture=(w,h,format,usage=U.TEXTURE_BINDING|U.RENDER_ATTACHMENT)=>d.createTexture({size:[w,h],format,usage});
 const wind=texture(256,256,'rgba8unorm',U.TEXTURE_BINDING|U.STORAGE_BINDING).createView();
 const windGroup=group(compute.getBindGroupLayout(0),[{buffer:uniforms},wind]);
 const white=texture(1,1,'rgba8unorm',U.TEXTURE_BINDING|U.COPY_DST);
 d.queue.writeTexture({texture:white},new Uint8Array([255,255,255,255]),{},[1,1]);
 const blank=white.createView();
 const textures=new Map(),vertices=new Map(),copies=new Map();
 const bindings=new Map(),frameGroups=new Map();
 let indexBuffer,modelBuffer,models=new Float32Array(0),sequence=0;
 // Keep the working set of a recent turn. Limit extra memory to offscreen
 // resources and retire the oldest first. Live draws are never evicted.
 function trimCache(){
  const stale=[],limit=32*1024*1024;
  let extra=0;
  function consider(item,key,map){
   if(item.at===sequence)return;
   const size=item.bytes??item.buf?.size??(item.v.size+(item.indices?.size||0));
   extra+=size;stale.push({map,key,item,size});
  }
  vertices.forEach((v,k)=>consider(v,k,vertices));
  copies.forEach((v,k)=>consider(v,k,copies));
  textures.forEach((v,k)=>consider(v,k,textures));
  if(extra>limit)stale.sort((a,b)=>a.item.at-b.item.at);
  for(const {map,key,item,size} of stale){
   if(sequence-item.at<150&&extra<=limit)continue;
   extra-=size;map.delete(key);
   if(item.img){item.img.destroy();bindings.clear();frameGroups.clear();}
   else if(item.buf)item.buf.destroy();
   else{item.v.destroy();item.indices?.destroy();}
  }
 }
 // Render successively smaller mip levels on the device. This preserves
 // the spaces in the leaf atlas and filters stone detail at the horizon.
 const mip=await build(`
 @group(0) @binding(0) var src:texture_2d<f32>;
 @group(0) @binding(1) var s:sampler;
 @vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
  return vec4f(f32((i<<1u)&2u)*2.-1.,f32(i&2u)*2.-1.,0.,1.);
 }
 @fragment fn fs(@builtin(position) p:vec4f)->@location(0) vec4f{
  let size=max(vec2u(1),textureDimensions(src)/2u);
  return textureSampleLevel(src,s,p.xy/vec2f(size),0.);
 }`,'Mipmaps');
 const mipPipelines=new Map();
 for(const fmt of ['rgba8unorm','rgba8unorm-srgb'])mipPipelines.set(fmt,await d.createRenderPipelineAsync({layout:'auto',vertex:{module:mip,entryPoint:'vs'},fragment:{module:mip,entryPoint:'fs',targets:[{format:fmt}]}}));
 function view(tex){
  const image=tex?.image;
  if(!image?.width||!image.height||tex.isRenderTargetTexture)return blank;
  const prev=textures.get(tex);
  if(prev?.version===tex.version){prev.at=sequence;return prev.view;}
  const w=image.width,h=image.height,fmt=tex.colorSpace===T.SRGBColorSpace?'rgba8unorm-srgb':'rgba8unorm';
  const count=1+Math.floor(Math.log2(Math.max(w,h)));
  const img=d.createTexture({size:[w,h],format:fmt,mipLevelCount:count,usage:U.COPY_DST|U.TEXTURE_BINDING|U.RENDER_ATTACHMENT});
  if(image.data)d.queue.writeTexture({texture:img},image.data,{bytesPerRow:w*4},[w,h]);
  else d.queue.copyExternalImageToTexture({source:image,flipY:tex.flipY},{texture:img},[w,h]);
  const encoder=d.createCommandEncoder(),pipe=mipPipelines.get(fmt);
  const level=i=>img.createView({baseMipLevel:i,mipLevelCount:1});
  for(let i=1;i<count;i++){
   const pass=encoder.beginRenderPass({colorAttachments:[{view:level(i),loadOp:'clear',storeOp:'store'}]});
   pass.setPipeline(pipe);pass.setBindGroup(0,group(pipe.getBindGroupLayout(0),[level(i-1),clamp]));pass.draw(3);pass.end();
  }
  d.queue.submit([encoder.finish()]);
  if(prev){prev.img.destroy();bindings.clear();frameGroups.clear();}
  const data={img,view:img.createView(),at:sequence,version:tex.version,bytes:Math.ceil(w*h*16/3)};
  textures.set(tex,data);return data.view;
 }
 function ensure(size){
  if(size*STRIDE<=models.length)return;
  const count=Math.max(256,size*2),offsets=new Uint32Array(count*64);
  for(let i=0;i<count;i++)offsets[i*64]=i;
  models=new Float32Array(count*STRIDE);
  indexBuffer?.destroy();modelBuffer?.destroy();
  indexBuffer=upload(offsets,B.UNIFORM);modelBuffer=upload(models,B.STORAGE);bindings.clear();frameGroups.clear();
 }
 function materialGroup(a,b){
  const va=view(a),vb=view(b);
  const key=(a?.id??-1)+':'+(b?.id??-1)+':'+(va===blank)+':'+(vb===blank);
  if(!bindings.has(key))bindings.set(key,group(perDraw,[va,vb,{buffer:indexBuffer,size:4}]));
  return bindings.get(key);
 }
 const quad=new T.PlaneGeometry(2,2),identity=new T.Matrix4().elements;
 function geometry(g){
  const {position:p,normal:n,uv,color:c,aS:s}=g.attributes;
  const cache=vertices.get(g);
  const rev=p.version+(n?.version||0)+(c?.version||0)+(s?.version||0)+(uv?.version||0);
  const reuse=cache?.count===p.count&&cache.index===g.index&&cache.indexVersion===g.index?.version;
  if(reuse&&cache.rev===rev&&cache.position===p&&cache.normal===n&&cache.color===c&&cache.uv===uv&&cache.path===s){
   cache.at=sequence;return cache;
  }
  // Keep positions and UVs exact at terrain seams. Signed unit normals
  // and HDR vertex tints are unpacked by the vertex fetch hardware.
  const data=reuse&&cache.data||new Float32Array(p.count*9);
  const packed=new Int16Array(data.buffer),half=T.DataUtils.toHalfFloat;
  const snorm=x=>Math.round(Math.min(1,Math.max(-1,x))*32767);
  for(let i=0,k=0;i<p.count;i++,k+=9){
   data[k]=p.getX(i);data[k+1]=p.getY(i);data[k+2]=p.getZ(i);
   packed[2*k+6]=snorm(n?.getX(i)||0);packed[2*k+7]=snorm(n?.getY(i)??1);packed[2*k+8]=snorm(n?.getZ(i)||0);
   data[k+5]=uv?.getX(i)||0;data[k+6]=uv?.getY(i)||0;
   packed[2*k+14]=half(c?.getX(i)??1);packed[2*k+15]=half(c?.getY(i)??1);packed[2*k+16]=half(c?.getZ(i)??1);
   packed[2*k+17]=s&&!s.isInstancedBufferAttribute?half(s.getX(i)):0;
  }
  // Some living surfaces have static topology but animated positions,
  // even when authored without a DynamicDrawUsage hint.
  const record=reuse?cache:{v:upload(data,B.VERTEX),indices:null,count:p.count,index:g.index,indexVersion:g.index?.version};
  Object.assign(record,{rev,at:sequence,position:p,normal:n,color:c,uv,path:s});
  if(reuse){
   d.queue.writeBuffer(cache.v,0,data);
   record.data=data;return record;
  }
  cache?.v.destroy();cache?.indices?.destroy();
  if(g.index){
   // Keep the source width on the GPU. writeBuffer requires a whole
   // number of four-byte words, even for an odd number of short indices.
   const a=g.index.array,short=a.BYTES_PER_ELEMENT<=2;
   let indices=a;
   if(short&&(!(a instanceof Uint16Array)||a.length%2)){
    indices=new Uint16Array(a.length+a.length%2);indices.set(a);
   }
   record.indexFormat=short?'uint16':'uint32';
   record.indices=upload(indices,B.INDEX);
  }
  if(p.usage===T.DynamicDrawUsage)record.data=data;
  vertices.set(g,record);return record;
 }
 const plain=upload(new Float32Array([...identity,1,1,1,0,0,0,0,0]),B.VERTEX);
 function instances(o,num){
  if(!o.isInstancedMesh&&!o.isPoints&&!o.geometry.isInstancedBufferGeometry)return plain;
  const {position:p,aS:s,aLeaf:leaf,aSeed,seed,aCenter,aMotion}=o.geometry.attributes,mat=o.instanceMatrix,col=o.instanceColor;
  const meta=leaf||aSeed||seed;
  const rev=(mat?.version||0)+(col?.version||0)+(o.isPoints?p.version:0)+(aCenter?.version||0)+
   (aMotion?.version||0)+(meta?.version||0)+(s?.isInstancedBufferAttribute?s.version:0);
  const old=copies.get(o);
  const point=o.isPoints?p:null,order=o.userData.patches?.order;
  const same=old?.num===num&&old.mat===mat&&old.col===col&&old.meta===meta&&old.center===aCenter&&
   old.motion===aMotion&&old.point===point&&old.s===s&&old.order===order;
  if(same&&old.rev===rev){old.at=sequence;return old.buf;}
  // Airborne particles update in place. Put the center in the matrix's
  // translation and use the colour slot for velocity and edge fade.
  const reuse=same&&old.data;
  const data=reuse||new Float32Array(num*24);
  for(let row=0,k=0;row<num;row++,k+=24){
   const i=order?order[row]:row;
   if(aCenter){
    if(!reuse)data.set(identity,k);
    if(!reuse||old.seedVersion!==aSeed.version)for(let j=0;j<4;j++)data[k+20+j]=aSeed.array[4*i+j];
    for(let j=0;j<3;j++)data[k+12+j]=aCenter.array[3*i+j];
    for(let j=0;j<4;j++)data[k+16+j]=aMotion.array[4*i+j];
    continue;
   }
   if(mat){for(let j=0;j<16;j++)data[k+j]=mat.array[i*16+j];}
   else{data.set(identity,k);if(o.isPoints){data[k+12]=p.getX(i);data[k+13]=p.getY(i);data[k+14]=p.getZ(i);}}
   data[k+16]=col?.getX(i)??1;data[k+17]=col?.getY(i)??1;data[k+18]=col?.getZ(i)??1;
   if(s?.isInstancedBufferAttribute)data[k+19]=s.getX(i);
   if(meta)for(let j=0;j<4;j++)data[k+20+j]=meta.array[i*4+j];
  }
  let buf=old?.buf;
  if(buf&&old.num===num)d.queue.writeBuffer(buf,0,data);
  else{buf?.destroy();buf=upload(data,B.VERTEX);}
  copies.set(o,{buf,num,rev,at:sequence,mat,col,meta,center:aCenter,motion:aMotion,point,s,order,seedVersion:aSeed?.version,data:aCenter||same?data:null});return buf;
 }
 let targets,ratio=1,running=false,raf=0,disposed=false,inFlight=0;
 function allocate(q,styleId){
  const w=canvas.width,h=canvas.height,s=q.shadow,r=q.mirror;
  const contact=styleId<2&&q.steps>=12;
  const levels=styleId>2||q.steps<12?0:q.steps>=20?5:4;
  // Cap additional multisample storage at about 100 MiB. Do not jitter
  // the camera, and leave the mirror and shadow map single-sampled.
  const msaa=q.steps>=20&&w*h<=2200000;
  const key=[w,h,s,r,contact,levels,msaa].join();
  if(targets?.key===key)return;
  if(targets)for(const t of targets.list)t.destroy();
  const list=[texture(w,h,hdr),texture(w,h,z),texture(s,s,z),texture(r,r,hdr),texture(r,r,z),
   texture(Math.ceil(w/2),Math.ceil(h/2),'rg16float')];
  const [image,depth,shadow,mirror,mirrorDepth,volume]=list.map(t=>t.createView());
  let multisample=null;
  if(msaa){
   const attachment=(format,usage)=>{
    const tex=d.createTexture({format,size:[w,h],sampleCount:4,usage});
    list.push(tex);return tex.createView();
   };
   const color=attachment(hdr,U.RENDER_ATTACHMENT);
   const samples=attachment(z,U.RENDER_ATTACHMENT|U.TEXTURE_BINDING);
   const inputs=d.createBindGroup({layout:resolveDepth.getBindGroupLayout(0),entries:[{binding:8,resource:samples}]});
   multisample={color,samples,inputs};
  }
  const passes=[];
  function screenTarget(width,height,pipeline,resources){
   const target=texture(width,height,hdr);list.push(target);
   const view=target.createView();
   passes.push({view,pipeline,inputs:group(pipeline.getBindGroupLayout(0),resources)});
   return view;
  }
  const frame={buffer:uniforms},halfW=Math.ceil(w/2),halfH=Math.ceil(h/2);
  const nearby=contact?screenTarget(halfW,halfH,contacts,[frame,image,depth,null,clamp]):blank;
  // Each target has a single writer. No pass reads its own attachment.
  // Odd dimensions keep the last row and column throughout the pyramid.
  let glow=blank;
  if(levels){
   const pyramid=[];
   for(let i=0;i<levels;i++){
    const width=Math.ceil(w/2**(i+1)),height=Math.ceil(h/2**(i+1));
    glow=screenTarget(width,height,i?reduce:extract,i?[null,glow,null,null,clamp]:[frame,image,depth,null,clamp]);
    pyramid.push({width,height,glow});
    if(Math.min(width,height)<3)break;
   }
   for(let i=pyramid.length-2;i>=0;i--){
    const layer=pyramid[i];
    glow=screenTarget(layer.width,layer.height,expand,[null,layer.glow,null,null,clamp,null,null,glow]);
   }
  }
  const tileSize=q.steps>=28?512:q.steps>=20?384:1;
  const atlas=texture(tileSize*3,tileSize*3,z);list.push(atlas);
  const lamps=atlas.createView();
  targets={key,list,image,depth,shadow,mirror,mirrorDepth,volume,passes,multisample,lamps,tileSize,
   direct:group(light,[shadow,comparison,mirror,lamps]),reflected:group(light,[shadow,comparison,blank,lamps]),
   // The shadow pass needs an independent placeholder to avoid a read/write conflict.
   shadowGroup:group(light,[depth,comparison,blank,depth]),
   scatter:group(scattering.getBindGroupLayout(0),[{buffer:uniforms},null,depth,shadow]),
   finish:group(final.getBindGroupLayout(0),[frame,image,depth,shadow,clamp,volume,nearby,glow])};
 }

 const vp=new T.Matrix4(),inv=new T.Matrix4(),lightVP=new T.Matrix4(),mirrorVP=new T.Matrix4();
 const tmp=new T.Vector3(),frustum=new T.Frustum(),mirrorFrustum=new T.Frustum(),lightFrustum=new T.Frustum();
 const blockBounds=new T.Box3();
 const xyz=(v,k=1)=>[v.r*k,v.g*k,v.b*k];
 function draw(stage){
  const {scene,camera,sun,hemi,sunDir,horizon,hazeU,env,G,U,F,A,K,W,BD,water,sky,backdrop,mirrorCam,
   patina,grassMat,flameMat,streaks,falling,ground,islet,style,snow,moss,wet,base,quality,rayStrength}=stage;
  const styleId=({photo:0,real:1,anime:2,russian:3,qinglu:4,print:5})[style]??0;
  allocate(quality,styleId);sequence++;
  scene.updateMatrixWorld(true);camera.updateMatrixWorld();
  sun.shadow.updateMatrices(sun);
  const sc=sun.shadow.camera;
  vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  lightVP.multiplyMatrices(sc.projectionMatrix,sc.matrixWorldInverse);
  frustum.setFromProjectionMatrix(vp);lightFrustum.setFromProjectionMatrix(lightVP);
  if(water.visible){
   mirrorVP.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
   mirrorFrustum.setFromProjectionMatrix(mirrorVP);
  }
  // Project exactly the camera used for picking and DOM labels on every
  // frame. Edge smoothing is spatial, even while the camera is at rest.
  frame.set([sc.right-sc.left,W.uWakeOn.value,env.sc.stars?1:0,stage.walking?1:0],192);
  frame.set(W.uWake.value,204);
  frame.set([W.uSunShadow.value,.90*sun.shadow.intensity**2,sun.shadow.bias,sun.shadow.normalBias],272);
  frame[276]=stage.lightingDistance||0;
  frame[277]=.5*canvas.height*camera.projectionMatrix.elements[5];
  frame[278]=+(styleId<2&&!env.painted&&!env.pl.cave&&!env.pl.cosmic&&!env.pl.interior&&!['moon','reef'].includes(env.pl.biome));
  frame.set([W.uRain.value,W.uIce.value,stage.reef.x,stage.reef.y],236);
  frame.set(vp.elements);frame.set(inv.copy(vp).invert().elements,16);
  frame.set(lightVP.elements,32);frame.set(mirrorVP.elements,48);
  // The strongest spotlights already have a stable place in this frame's
  // light list. Project their cones into separate tiles of one depth map.
  // Cull casters in light space, independently of the playable camera.
  const activeSpots=[];
  frame.fill(0,408);
  if(quality.steps>=20&&styleId<2&&sun.shadow.intensity>0){
   const data=stage.fixtures;
   for(let i=0;i<stage.lampCount;i++){
    const k=i*12,cut=data[k+7];
    if(cut<.18||data[k+3]<=1)continue;
    const spot=spots[i],cam=spot.camera;
    cam.position.fromArray(data,k);
    const weight=1-T.MathUtils.smoothstep(cam.position.distanceTo(camera.position),26,48);
    if(weight<=0)continue;
    cam.up.set(0,0,1);
    if(Math.abs(data[k+10])>.98)cam.up.set(0,1,0);
    cam.lookAt(tmp.fromArray(data,k+8).add(cam.position));
    cam.fov=2*Math.acos(cut)*180/Math.PI;cam.near=.49;cam.far=data[k+3];
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    spot.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    spot.frustum.setFromProjectionMatrix(spot.vp);
    frame.set(spot.vp.elements,280+i*16);frame[408+i]=weight;
    spot.index=i;activeSpots.push(spot);
   }
  }
  const lampMasks=new Map();
  const draws=[];
  function classify(o,m){
   if(o===sky)return 5;if(o===backdrop)return 6;if(o===water)return 8;
   if(m===grassMat)return 3;
   if(o===streaks)return 29;
   if(o===falling)return 25;
   if(o.isSprite)return 20;
   if(m.userData.plume==='ash')return 34;
   if(o.isPoints){
    if(m.uniforms?.smoke)return m.userData.plume==='falls'?22:m.userData.plume==='lava'?23:24;
    return m.uniforms?.time?21:27;
   }
   if(m===flameMat)return 13;
   if(m.userData.cascade)return 9;
   if(m.userData.fish)return 33;
   if(m.userData.wildlife)return 36;
   if(m.userData.bubble)return 35;
   if(m.isShaderMaterial)return m.uniforms?.drift?10:m.uniforms?.tint?12:7;
   if(m.isShadowMaterial)return 14;
   if(o.geometry.attributes.aLeaf)return 2;
   if(m.userData.foliage)return 4;
   if(m.userData.herb)return 28;
   if(m.userData.paving)return 30;
   if(m.userData.street)return m.map?38:37;
   if(m.userData.glazing)return 39;
   if(m.userData.lantern)return 40;
   if(m.userData.gem)return 17;
   if(m.userData.mineral)return 11;
   if(m.userData.finish==='oxide')return 31;
   if(m.userData.finish==='effluent')return 32;
   if(m.userData.finish)return 18;
   if(o.geometry.attributes.aS)return 1;
   if(o===ground||o===islet||o.name==='Outer terrain')return 19;
   if(m.isMeshBasicMaterial)return 15;
   if(o.geometry.type==='BoxGeometry')return 16;
   return 0;
  }
  scene.traverseVisible(o=>{
   if(!(o.isMesh||o.isSprite||o.isPoints)||o.count===0)return;
   const loose=!o.frustumCulled||o.isPoints||o.isSprite;
   // A row of facades has a very wide bounding sphere. Use the actual
   // baked block extents for each independent view and each streetlight.
   const block=o.isInstancedMesh&&o.boundingBox&&(o.userData.groundCell||o.parent?.userData.architecture);
   if(block)blockBounds.copy(o.boundingBox).applyMatrix4(o.matrixWorld);
   const visible=loose||(block?frustum.intersectsBox(blockBounds):frustum.intersectsObject(o));
   const cast=o.castShadow&&(loose||(block?lightFrustum.intersectsBox(blockBounds):lightFrustum.intersectsObject(o)));
   const refl=water.visible&&o!==water&&(loose||(block?mirrorFrustum.intersectsBox(blockBounds):mirrorFrustum.intersectsObject(o)));
   let mask=0;
   if(o.castShadow&&o.isMesh)for(const spot of activeSpots){
    if(loose||(block?spot.frustum.intersectsBox(blockBounds):spot.frustum.intersectsObject(o)))mask|=1<<spot.index;
   }
   if(mask)lampMasks.set(o,mask);
   if(!visible&&!cast&&!refl&&!mask)return;
   const g=o.isPoints||o.isSprite?quad:o.geometry;
   const num=g.isInstancedBufferGeometry?g.instanceCount:o.isPoints?Math.min(o.geometry.attributes.position.count,o.geometry.drawRange.count):o.count??1;
   if(!num||!g.attributes.position.count)return;
   const materials=Array.isArray(o.material);
   const slices=materials?g.groups:[null];
   for(const slice of slices){
    const m=materials?o.material[slice.materialIndex]:o.material;
    if(!m?.visible)continue;
    // A wall can be fully cut away for the viewer while still blocking sunlight.
    // First-person shadow casters, including the head, never write colour,
    // camera depth or reflection pixels. Keep their light-space depth.
    const shadowOnly=m.colorWrite===false&&m.depthWrite===false;
    const hidden=m.opacity<=0||shadowOnly;
    if(hidden&&!(cast&&(shadowOnly||m.userData.viewFade)))continue;
    const mode=classify(o,m),alpha=m.transparent||m.opacity<1&&!m.userData.wallCoverage||o.isSprite||o.isPoints;
    const count=g.index?.count??g.attributes.position.count;
    const start=Math.max(slice?.start??0,g.drawRange.start);
    const end=Math.min(count,g.drawRange.start+g.drawRange.count,slice?slice.start+slice.count:Infinity);
    if(end<=start)continue;
    const center=o.boundingSphere?.center||o.geometry.boundingSphere?.center;
    const dist=(center?tmp.copy(center).applyMatrix4(o.matrixWorld):tmp.setFromMatrixPosition(o.matrixWorld)).distanceToSquared(camera.position);
    draws.push({o,m,g,mode,num,start,count:end-start,alpha,visible:visible&&!hidden,cast,refl:refl&&!hidden&&(!alpha||mode===9||mode===10||mode===22),dist,order:mode===5?-4:mode===6?-3:o.renderOrder});
   }
  });
  draws.sort((a,b)=>a.alpha-b.alpha||a.order-b.order||(a.alpha?b.dist-a.dist:a.dist-b.dist));
  frame.set([
   ...camera.position.toArray(),U.uTime.value,...sunDir.toArray(),stage.lampCount,
   ...xyz(sun.color,sun.intensity),K.uFlash.value,...xyz(hemi.color,hemi.intensity*.32),wet,
   ...xyz(hemi.groundColor,hemi.intensity*.31),hazeU.uHazeFar.value,
   ...xyz(horizon),W.uDim.value,...xyz(K.uTop.value),K.uHasSky.value,
   ...U.uBend.value.toArray(),U.uTurb.value,
   F.uCur.value,F.uFoliage.value,F.uPlay.value,F.uPulse.value,
   G.uLean.value,G.uTurb.value,G.uPhase.value,U.uSpan.value,
   scene.fog.near,scene.fog.far,base,env.sc.cloud,...xyz(W.uDeep.value),water.position.y,
   A.uSize.value,streaks.material.uniforms.uLen.value,A.uKind.value,A.uFootprint.value,
   W.uFlow.value,W.uAcid.value,snow,moss,
   canvas.width,canvas.height,quality.shadow,quality.steps,
   styleId,rayStrength,
   style!=='print'&&env.place==='cave'&&!env.painted?(env.variant==='mine'?.21:.83):0,env.sc.exp||1
  ],64);
  for(let i=0;i<stage.lampCount;i++){
   const j=i*12;
   frame.set(stage.fixtures.subarray(j,j+8),128+i*8);
   frame.set(stage.fixtures.subarray(j+8,j+12),240+i*4);
  }
  frame.set([...xyz(A.uB.value),0,...xyz(A.uC.value),0],196);
  d.queue.writeBuffer(uniforms,0,frame);
  ensure(draws.length+1);
  for(const [i,rec] of draws.entries()){
   const {o,m,g,mode,num}=rec;
   const u=m.uniforms;
   // Static flow texture for frozen surfaces. The compute field evolves every frame.
   const map=mode===6?BD.tMap.value:mode===8?W.drift.value:mode===10?u.drift.value:m.map;
   const normal=mode===8?W.tRip.value:m.normalMap;
   rec.bind=materialGroup(map,normal);
   rec.mesh=geometry(g);rec.inst=instances(o,num);rec.offset=i*256;
   if(mode===2&&num>256&&rec.count>36&&lampMasks.has(o))rec.lampShape=flowerShadow(g);
   let color=m.color||u?.tint?.value||u?.spark?.value||u?.uColor?.value;
   if(mode===25)color=A.uA.value;
   const rgb=mode===13?[3.4,1.1,.13]:mode===21?[1,1,.37]:color?xyz(color):[1,1,1];
   const emissive=u?.smoke?.value?xyz(u.smoke.value):m.emissive?xyz(m.emissive,m.emissiveIntensity):[0,0,0];
   models.set(o.matrixWorld.elements,i*STRIDE);
   models.set([...rgb,u?.uOpacity?.value??m.opacity,...emissive,m.roughness??.89,
    mode,mode===4?.33:m.alphaTest||0,+!!m.userData.wallCoverage,+!!m.fog,m.metalness||0,m.userData.fibre??0,normal?(m.normalScale?.x??1):0,m.userData.grow?.value??1e9,
    map?.repeat.x??1,map?.repeat.y??1,map?.offset.x??0,map?.offset.y??0,
    (m.size??.061)*.5,0,0,0],i*STRIDE+16);
  }
  if(draws.length)d.queue.writeBuffer(modelBuffer,0,models,0,draws.length*STRIDE);
  const skyView=view(K.tSky.value),grainView=view(patina);
  function globalFor(buffer){
   const cached=frameGroups.get(buffer);
   if(cached?.skyView===skyView&&cached.grainView===grainView)return cached.inputs;
   const inputs=group(global,[{buffer},{buffer:modelBuffer},sampler,wind,skyView,grainView]);
   frameGroups.set(buffer,{skyView,grainView,inputs});return inputs;
  }
  const globals=globalFor(uniforms);
  const cmd=d.createCommandEncoder(),work=cmd.beginComputePass();
  work.setPipeline(compute);work.setBindGroup(0,windGroup);work.dispatchWorkgroups(32,32);work.end();
  function geometryDraw(pass,r,shape=null,view=null){
   pass.setBindGroup(1,r.bind,[r.offset]);pass.setVertexBuffer(0,shape?.v??r.mesh.v);pass.setVertexBuffer(1,r.inst);
   if(shape){pass.draw(24,r.num);return;}
   if(r.mesh.indices){
    pass.setIndexBuffer(r.mesh.indices,r.mesh.indexFormat);
    const patches=r.o.userData.patches;
    if(!patches||!view){pass.drawIndexed(r.count,r.num,r.start);return;}
    // Merge adjacent cells. Every pass uses its own camera, including
    // grass seen only through the water's reflection.
    let first=0,count=0;
    for(const cell of patches.cells){
     if(view.intersectsBox(blockBounds.copy(cell.bounds).applyMatrix4(r.o.matrixWorld))){
      if(!count)first=cell.first;
      count+=cell.count;
     }else if(count){
      pass.drawIndexed(r.count,count,r.start,0,first);count=0;
     }
    }
    if(count)pass.drawIndexed(r.count,count,r.start,0,first);
   }
   else pass.draw(r.count,r.num,r.start);
  }
  if(activeSpots.length){
   const pass=cmd.beginRenderPass({label:'Local shadow atlas',colorAttachments:[],
    depthStencilAttachment:{view:targets.lamps,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'store'}});
   const side=targets.tileSize;
   pass.setPipeline(pipes.depth);pass.setBindGroup(2,targets.shadowGroup);
   for(const spot of activeSpots){
    const i=spot.index;
    // Reuse the sun's vertex path, including wind, growth and cutouts.
    frame.set(spot.vp.elements,32);d.queue.writeBuffer(spot.buffer,0,frame);
    pass.setViewport(i%3*side,Math.floor(i/3)*side,side,side,0,1);
    pass.setBindGroup(0,globalFor(spot.buffer));
    for(const r of draws)if(lampMasks.get(r.o)&(1<<i))geometryDraw(pass,r,r.lampShape);
   }
   pass.end();
  }
  function render(mask,target,depth,passLight){
   const ms=mask==='visible'&&targets.multisample;
   const pass=cmd.beginRenderPass({label:mask,colorAttachments:target?[{view:ms?ms.color:target,resolveTarget:ms?target:undefined,
    loadOp:'clear',storeOp:ms?'discard':'store',clearValue:[...xyz(horizon),1]}]:[],
    depthStencilAttachment:{view:ms?ms.samples:depth,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'store'}});
   let last=null;
   for(const r of draws){
    if(!r[mask])continue;
    const pipe=mask==='cast'?pipes.depth:mask==='refl'?(r.alpha?pipes.mirrorAlpha:pipes.mirror):
     ms?(r.alpha?pipes.alpha4:pipes.solid4):r.alpha?pipes.alpha:pipes.solid;
    if(pipe!==last){pass.setPipeline(pipe);pass.setBindGroup(0,globals);pass.setBindGroup(2,passLight);last=pipe;}
    geometryDraw(pass,r,null,mask==='visible'?frustum:mask==='refl'?mirrorFrustum:lightFrustum);
   }
   pass.end();
   if(ms){
    const resolve=cmd.beginRenderPass({label:resolveDepth.label,colorAttachments:[],
     depthStencilAttachment:{view:depth,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'store'}});
    resolve.setPipeline(resolveDepth);resolve.setBindGroup(0,ms.inputs);resolve.draw(3);resolve.end();
   }
  }
  render('cast',null,targets.shadow,targets.shadowGroup);
  if(water.visible)render('refl',targets.mirror,targets.mirrorDepth,targets.reflected);
  render('visible',targets.image,targets.depth,targets.direct);
  for(const {view,pipeline,inputs} of targets.passes){
   const pass=cmd.beginRenderPass({label:pipeline.label,colorAttachments:[{view,loadOp:'clear',storeOp:'store'}]});
   pass.setPipeline(pipeline);pass.setBindGroup(0,inputs);pass.draw(3);pass.end();
  }
  if(rayStrength>0){
   const air=cmd.beginRenderPass({label:'Sunlight scattering',colorAttachments:[{view:targets.volume,loadOp:'clear',storeOp:'store'}]});
   air.setPipeline(scattering);air.setBindGroup(0,targets.scatter);air.draw(3);air.end();
  }
  const out=cmd.beginRenderPass({colorAttachments:[{view:context.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store'}]});
  out.setPipeline(final);out.setBindGroup(0,targets.finish);out.draw(3);out.end();
  d.queue.submit([cmd.finish()]);
  // Slow devices should spend their time on the current view, not a
  // backlog of camera positions. Explicit captures still draw immediately.
  inFlight++;
  d.queue.onSubmittedWorkDone().then(()=>inFlight--,error);
  if(sequence%12===0)trimCache();
 }
 const error=e=>{if(!disposed)failed(e);};
 d.addEventListener('uncapturederror',e=>error(e.error));
 d.lost.then(e=>error(e.message));
 return {draw,domElement:canvas,capabilities:{getMaxAnisotropy:()=>4},shadowMap:{},
  setPixelRatio(value){ratio=value;},getPixelRatio(){return ratio;},
  setSize(w,h){canvas.width=Math.max(1,Math.floor(w*ratio));canvas.height=Math.max(1,Math.floor(h*ratio));},
  setAnimationLoop(fn){
   cancelAnimationFrame(raf);running=!!fn;
   function tick(){if(!running)return;raf=requestAnimationFrame(tick);if(inFlight<2)fn();}
   if(running)raf=requestAnimationFrame(tick);
  },
  dispose(){disposed=true;this.setAnimationLoop(null);context.unconfigure();d.destroy();}
 };
}
