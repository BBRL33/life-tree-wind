// Shared by the light, reflection, camera and compositing passes.
// Three supplies OpenGL clip coordinates. Convert z once in each vertex pass.
const globals=`
struct Frame {
 vp:mat4x4f, inverseVP:mat4x4f, lightVP:mat4x4f, reflection:mat4x4f,
 eye:vec4f, sun:vec4f, sunshine:vec4f, ambient:vec4f, bounce:vec4f,
 horizon:vec4f, zenith:vec4f, wind:vec4f, growth:vec4f, grass:vec4f,
 fog:vec4f, water:vec4f, weather:vec4f, system:vec4f, size:vec4f, effects:vec4f,
 lights:array<vec4f,16>, atmosphere:vec4f,
 petalB:vec4f, petalC:vec4f, wake:array<vec4f,8>,
 waterState:vec4f, cones:array<vec4f,8>,
 shading:vec4f, // direct strength, sky reduction, depth bias, normal bias
 lightingDistance:f32, // 0 preserves the automatic scatter and bloom ranges
 focalPixels:f32, outdoor:f32,
 lampVP:array<mat4x4f,8>,lampWeight:array<vec4f,2>,
}
@group(0) @binding(0) var<uniform> f:Frame;
fn project(p:vec4f)->vec4f{return vec4f(p.xy,(p.z+p.w)*.5,p.w);}
fn screen(p:vec4f)->vec2f{return p.xy/p.w*vec2f(.5,-.5)+.5;}
fn sat(x:f32)->f32{return clamp(x,0.,1.);}
// Light-space z is still in [-1,1] here. A comparison past the far
// plane would fail even against clear depth and paint a solid rectangle.
fn shadowCoverage(q:vec4f)->f32{
 let p=q.xyz/q.w;
 return (1.-smoothstep(.71,.987,length(p.xy)))*(1.-smoothstep(.8,.987,abs(p.z)));
}
fn hash(p:vec2f)->f32{
 var v=fract(p.xyx*vec3f(.1031,.103,.0973));v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
}
fn noise(p:vec2f)->f32{
 let b=floor(p);let a=smoothstep(vec2f(0),vec2f(1),fract(p));
 return mix(mix(hash(b),hash(b+vec2f(1,0)),a.x),mix(hash(b+vec2f(0,1)),hash(b+1.),a.x),a.y);
}
`;

// Evolve the same gust field used by blades, branch tips and liquid eddies.
// Components xy are velocity, z is moisture turbulence, w is fine foam.
export const field=globals+`
@group(0) @binding(1) var outputField:texture_storage_2d<rgba8unorm,write>;
@compute @workgroup_size(8,8)
fn flow(@builtin(global_invocation_id) id:vec3u){
 let t=f.eye.w;
 let a=vec2f(id.xy)*.02454369;
 let v=vec2f(cos(a.y*2.+sin(a.x+t*.31)),sin(a.x*2.+cos(a.y-t*.38)));
 let p=a+v*.48;
 let h=sin(p.x*4.+p.y*3.-t*.72)+cos(p.y*6.-p.x*3.+t*.52)+.52*sin(p.x*11.+p.y*7.-t);
 textureStore(outputField,id.xy,vec4f(.5+v*.48,.5+h*.19,abs(sin(h*2.+p.y*3.))));
}`;

export const scene=globals+`
struct ObjectInfo {
 world:mat4x4f,
 tint:vec4f, emit:vec4f, flags:vec4f, params:vec4f, st:vec4f, extra:vec4f,
}
@group(0) @binding(1) var<storage,read> objects:array<ObjectInfo>;
@group(0) @binding(2) var repeatSampler:sampler;
@group(0) @binding(3) var field:texture_2d<f32>;
@group(0) @binding(4) var skyTex:texture_2d<f32>;
@group(0) @binding(5) var grain:texture_2d<f32>;
@group(1) @binding(0) var baseTex:texture_2d<f32>;
@group(1) @binding(2) var<uniform> drawIndex:u32;
@group(1) @binding(1) var bumpTex:texture_2d<f32>;
@group(2) @binding(0) var depthMap:texture_depth_2d;
@group(2) @binding(1) var depthSampler:sampler_comparison;
@group(2) @binding(2) var reflectionTex:texture_2d<f32>;
@group(2) @binding(3) var lampAtlas:texture_depth_2d;
struct Input {
 @location(0) p:vec3f,@location(1) n:vec4f,@location(2) uv:vec2f,@location(3) rgbS:vec4f,
 @location(4) col0:vec4f,@location(5) col1:vec4f,@location(6) col2:vec4f,@location(7) col3:vec4f,
 @location(8) colorS:vec4f,@location(9) data:vec4f,
}
struct Fragment {
 @builtin(position) pos:vec4f,@location(0) world:vec3f,@location(1) normal:vec3f,
 @location(2) uv:vec2f,@location(3) color:vec4f,@location(4) path:f32,
 @location(5) @interpolate(flat) id:u32,
 @location(6) rest:vec3f,@location(7) restNormal:vec3f,
}
fn bend(path:f32,p:vec3f)->vec3f{
 let t=f.eye.w;let k=clamp(path/f.grass.w,0.,1.6);
 let waves=sin(vec3f(t*1.7+p.x*.9+p.y*.35,t*2.9+p.y*1.1-p.x*.4,t*1.1+p.x*.5+p.y*.8));
 return k*k*(f.wind.xyz*(.8+.2*waves.z)+f.wind.w*vec3f(dot(waves.xy,vec2f(.1,.05)),.025*waves.y,.11*waves.z));
}
fn gust(uv:vec2f)->vec4f{return textureSampleLevel(field,repeatSampler,uv,0.);}
fn normalTransform(m:mat4x4f,n:vec3f)->vec3f{
 let s=max(vec3f(.00000001),vec3f(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz)));
 return normalize((m*vec4f(n/s,0.)).xyz+vec3f(.0000001));
}
fn transform(v:Input,id:u32,vp:mat4x4f)->Fragment{
 let obj=objects[id];let mode=i32(obj.flags.x);
 let inst=mat4x4f(v.col0,v.col1,v.col2,v.col3);
 let m=obj.world*inst;let t=f.eye.w;
 var p=v.p;var localNormal=v.n.xyz;var color=v.rgbS.rgb*v.colorS.rgb*obj.tint.rgb;var opacity=obj.tint.a;
 let h=v.uv.y;let seed=v.data;
 var s=v.rgbS.w;
 if(mode==1){ p+=bend(s,p); }
 if(mode==33){
  let individual=length(v.col0.xyz)*51.;
  // Match the tail wave and its spatial derivative in habitats.js.
  let time=max(0.,f.waterState.w);
  let phase=time*(6.8+.93*sin(individual))+individual+.55*sin(1.7*time+individual)+p.x*4.7;
  let u=max(0.,.23-p.x);
  let gain=.135+.029*sin(1.7*time+individual);
  let sweep=gain*u*u*sin(phase);
  localNormal.x-=localNormal.z*gain*u*(4.7*u*cos(phase)-2.*sin(phase));
  p.z+=sweep;
 }
 if(mode==2){
  let song=(1.-step(.5,abs(seed.z-f.growth.z)))*f.growth.w;
  let size=smoothstep(0.,.28,f.growth.x-seed.x);
  let a=sin(t*(3.4+seed.y*.6)+seed.y*6.28)*seed.w*(.08+.5*f.wind.w+.3*song);
  p=vec3f(p.x*cos(a)+p.z*sin(a),p.y,p.z*cos(a)-p.x*sin(a));
  p.x*=.16+.84*size;p*=size*f.growth.y;
  color=color*(.77+.46*sat(v.p.y)) + song*vec3f(.41,.19,.017);
 }
 var wp=(m*vec4f(p,1.)).xyz;
 var n=normalTransform(m,localNormal);
 if(mode==2){wp+=bend(v.colorS.w,v.col3.xyz);}
 if(mode==3||mode==4){
  let breeze=gust(wp.xz*.046-vec2f(f.grass.z*.052,0.));
  if(mode==3){
   let tip=h*h*length(v.col1.xyz);
   let lean=f.grass.x*(.32+.94*breeze.x)*tip;
   wp+=vec3f(lean,-abs(lean)*.41,(breeze.y-.5)*tip*f.grass.y*.31);
   color*=.38+.82*h;
   n=normalize(n+vec3f(0.,.75,0.));
  }else if(distance(v.uv,vec2f(.5))<.001){
   color=v.rgbS.rgb;
  }else{
   wp+=vec3f(breeze.x-.5,0.,breeze.y-.5)*f.wind.w*.083;
  }
 }
 if(mode==28){
  let flow=gust(wp.xz*.12-vec2f(f.grass.z*.06,0.));
  wp+=vec3f(flow.x-.35,0.,flow.y-.5)*p.y*f.grass.y*.16;
 }
 if(mode==9){let d=gust(vec2f(v.uv.x*.6,h-t*.56));wp+=vec3f(d.x-.5,0.,d.y-.5)*(.024+.21*sat(h));}
 if(mode==12){wp.y+=sin(v.uv.x*18.85+t)*3.+2.*sin(v.uv.x*44.-.5*t);}
 if(mode==13){wp.x+=sin(t*7.+h*5.)*.085*h*h;}
 if(mode==29||mode==25){
  color=obj.tint.rgb;
  opacity*=v.colorS.w;
 }
 if(mode==29){
  let dir=v.colorS.xyz/max(.001,length(v.colorS.xyz));
  let x=v.p.x*f.weather.y*(.6+.8*seed.w);
  let wave=sin(x*2.3+seed.y*12.+t*1.1)*.047;
  wp=v.col3.xyz+dir*x+vec3f(-dir.y,dir.x,0.)*wave;
  let width=cross(dir,f.eye.xyz-wp);
  let thin=.009*(.6+.8*seed.z);
  let span=max(thin,1.25*f.weather.w*distance(v.col3.xyz,f.eye.xyz));
  wp+=width/max(.001,length(width))*v.p.y*span;
  opacity*=(.3+.7*seed.w)*sqrt(thin/span);
 }
 if(mode>=20&&mode<=27){
  wp=m[3].xyz;
  var radius=obj.extra.x;
  if(mode==20){radius=length(obj.world[0].xyz)*.5;}
  if(mode==21){
   let phase=wp.x*8.+wp.z*3.;let a=t*.65+phase;
   wp+=vec3f(.39*sin(a),.22*cos(1.4*a),.44*sin(.71*a));
   let pulse=pow(.5+.5*sin(a*2.+cos(phase)*t*.4),3.);
   radius=.034+.064*pulse;color=vec3f(1.2,1.,.26)*pulse*3.;
  }
  if(mode==22||mode==23||mode==24){
   let mist=seed.x>.57;let a=seed.z*6.28;
   let speed=select(select(1.37,.83,mode==23),.31,mist);
   let life=fract(seed.y+t*speed*(.6+seed.w));
   wp+=vec3f(sin(a),0.,cos(a))*life*(select(.51,1.85,mode==22)+seed.w);
   wp.y+=select(select(select(1.5,4.9,mode==22)*life*(1.-life),life*2.9,mode==23),life*2.45,mist)*(.35+seed.w);
   radius=select(select(.028,.017,mode==22),.34+.44*life,mist)*(.5+seed.z);
   opacity*=sin(life*3.14159)*select(.94,select(.17,.085,mode==22),mist);
   color=select(obj.tint.rgb,obj.emit.rgb,mist);
   if(mode==22){color*=f.horizon.w;}
  }
  if(mode==25){
   color=select(select(f.petalC.rgb,f.petalB.rgb,seed.x<.67),color,seed.x<.34);
   radius=f.weather.x*(.6+.8*seed.w)*.00085;
   opacity*=smoothstep(.45,2.4,distance(wp,f.eye.xyz));
  }
  let right=normalize(vec3f(vp[0].x,vp[1].x,vp[2].x));let up=normalize(vec3f(vp[0].y,vp[1].y,vp[2].y));
  var corner=v.p.xy;
  if(mode==25&&f.weather.z==2.){
   // Use the same world-space velocity that advanced the center. The
   // camera determines only the stroke width, never the direction of fall.
   let across=cross(v.colorS.xyz,f.eye.xyz-wp);
   let thin=f.weather.x*(.6+.8*seed.w)*.000079;
   let span=max(thin,.95*f.weather.w*distance(wp,f.eye.xyz));
   opacity*=sqrt(thin/span);
   wp+=v.colorS.xyz*(corner.y*.012)+across/max(.001,length(across))*corner.x*span;
   corner=vec2f(0.);
  }
  if(mode==25&&f.weather.z==0.){
   let phase=seed.x*6.28+t*(1.5+2.*seed.z);
   corner.y*=.28+.5*abs(sin(phase*.7));
   corner=mat2x2f(cos(phase),sin(phase),-sin(phase),cos(phase))*corner;
  }
  wp+=(right*corner.x+up*corner.y)*radius;
 }
 var out:Fragment;
 out.pos=project(vp*vec4f(wp,1.));out.world=wp;out.normal=n;out.uv=v.uv*obj.st.xy+obj.st.zw;
 // Material coordinates precede the model transform, wind and sway.
 out.restNormal=v.n.xyz;
 out.rest=v.p*vec3f(length(m[0].xyz),length(m[1].xyz),length(m[2].xyz))+v.col3.xyz;
 if(mode==39){out.rest=v.col3.xyz;}
 out.color=vec4f(color,opacity);out.path=s;out.id=id;return out;
}
@vertex fn vertex(v:Input,@builtin(instance_index) id:u32)->Fragment{return transform(v,drawIndex,f.vp);}
@vertex fn reflectVertex(v:Input,@builtin(instance_index) id:u32)->Fragment{return transform(v,drawIndex,f.reflection);}
@vertex fn shadowVertex(v:Input,@builtin(instance_index) id:u32)->Fragment{return transform(v,drawIndex,f.lightVP);}
@fragment fn shadow(v:Fragment){
 let o=objects[v.id];
 if(v.path>o.params.w||textureSampleLevel(baseTex,repeatSampler,v.uv,0.).a<o.flags.y){discard;}
}
fn occlusion(p:vec3f,n:vec3f)->f32{
 let q=f.lightVP*vec4f(p+n*f.shading.w,1.);
 let coverage=shadowCoverage(q);
 if(coverage<=0.){return 0.;}
 let uv=screen(q);
 let pix=1./f.size.z;let depth=q.z/q.w*.5+.5+f.shading.z;
 var total=0.;
 for(var i=0;i<4;i++){
  let off=vec2f(f32(i%2)-.5,f32(i/2)-.5)*pix*1.48;
  total+=textureSampleCompareLevel(depthMap,depthSampler,uv+off,depth);
 }
 return (1.-total*.25)*coverage;
}
fn lighting(p:vec3f,n:vec3f)->f32{
 return 1.-f.shading.x*occlusion(p,n);
}
fn lampVisibility(i:u32,p:vec3f,n:vec3f)->f32{
 let weight=f.lampWeight[i/4u][i%4u];
 if(weight<=0.){return 1.;}
 let q=f.lampVP[i]*vec4f(p+n*.019,1.);
 if(q.w<=0.){return 1.;}
 let st=screen(q);let z=q.z/q.w*.5+.5;
 let edge=min(st,1.-st);
 if(z<=0.||z>=1.||any(edge<vec2f(.012))){return 1.;}
 let center=(vec2f(f32(i%3u),f32(i/3u))+st)/3.;
 let px=1./f32(textureDimensions(lampAtlas).x);
 var visibility=0.;
 for(var k=0;k<4;k++){
  let offset=(vec2f(f32(k%2),f32(k/2))-.5)*px*1.72;
  visibility+=textureSampleCompareLevel(lampAtlas,depthSampler,center+offset,z-.0013);
 }
 return 1.-weight*f.shading.x*.93*(1.-.25*visibility)*smoothstep(.012,.06,min(edge.x,edge.y));
}
fn depthClouds(d:vec3f)->f32{
 let st=d.xz/max(.12,d.y+.13)+vec2f(.006*f.eye.w,.0008*f.eye.w);
 return smoothstep(.37,.81,.65*noise(st*1.3)+.35*noise(st*4.))*smoothstep(.01,.23,d.y);
}
fn sky(d:vec3f)->vec3f{
 let coord=vec2f(atan2(d.z,d.x)*.159155+.5,.5+asin(clamp(d.y,-1.,1.))*.31831);
 let source=textureSampleLevel(skyTex,repeatSampler,coord,0.).rgb;
 var c=mix(f.horizon.rgb,f.zenith.rgb,smoothstep(0.,.56,d.y));
 if(f.zenith.w>.5){c=source;}
 let sun=max(dot(d,f.sun.xyz),0.);
 if(f.zenith.w<.5&&f.waterState.z<=0.){
  let clouds=depthClouds(d);c=mix(c,f.horizon.rgb,clouds*f.fog.w*.46);
  if(f.horizon.w<.64){c+=vec3f(.56,.67,.83)*smoothstep(.996,1.,hash(floor(coord*810.)))*smoothstep(.04,.47,d.y);}
 }
 c+=f.sunshine.rgb*(.13*pow(sun,26.)+1.9*pow(sun,600.));
 return c;
}
fn current(p:vec2f)->vec4f{
 let a=gust(p);return gust(p*1.93+a.xy*.25)*.39+a*.61;
}
fn impactRing(p:vec2f,t:f32)->vec3f{
 let cell=floor(p);let h=hash(cell);
 let diff=fract(p)-.5+.36*(vec2f(h,hash(cell+41.))-.5);
 let age=fract(t*(.82+.42*h)+hash(cell+19.));
 let r=length(diff);let d=r-age*(.28+.15*h);
 let life=(1.-smoothstep(.36,.96,age))*(1.-smoothstep(.235,.318,r));
 let crest=life*(.56+.44*h)*exp(-126.*d*d);
 return vec3f(diff/max(r,.024)*sin(63.*d)*crest,crest*max(0.,cos(63.*d)));
}
fn iceSeam(st:vec2f)->f32{
 let p=floor(st);let v=fract(st);var a=9.;var b=9.;
 for(var j=-1;j<=1;j++){for(var i=-1;i<=1;i++){
  let q=vec2f(f32(i),f32(j));let k=q+p;
  let off=q+.12+.76*vec2f(hash(k),hash(k+12.))-v;
  let ds=dot(off,off);b=min(b,max(a,ds));a=min(a,ds);
 }}
 return 1.-smoothstep(.001,.014,b-a);
}
// Match the local noise atlas, volume bounds and advection in nature.js.
fn ashNoise(p:vec3f)->f32{
 let cell=floor(p);let u=smoothstep(vec3f(0.),vec3f(1.),fract(p));
 let v=textureSampleLevel(baseTex,repeatSampler,(cell.xy+vec2f(37.,17.)*cell.z+u.xy+.5)/256.,0.).rg;
 return mix(v.r,v.g,u.z);
}
fn ashDensity(p:vec3f,t:f32)->f32{
 let h=p.y/22.;
 let axis=vec2f(7.6*h*h,.69*sin(h*8.-t*.48)*h);
 let radial=p.xz-axis;
 let r=length(radial)/(1.82+4.74*h);
 if(r>1.46){return 0.;}
 var q=vec3f(radial.x,p.y-t*1.92,radial.y)*.356;
 q+=vec3f(1.57*(ashNoise(q*.57+vec3f(t*.12,0.,7.))-.5));
 let billow=.58*ashNoise(q)+.28*ashNoise(q.yzx*2.16+t*.13)+.14*ashNoise(q.zxy*4.79);
 return smoothstep(.1,.71,billow+.34-.64*r-.13*h)*(1.-smoothstep(.62,1.,h));
}
fn eruption(v:Fragment,front:bool)->vec4f{
 let world=objects[v.id].world;
 let off=f.eye.xyz-world[3].xyz;
 let origin=vec3f(dot(world[0].xyz,off),dot(world[1].xyz,off),dot(world[2].xyz,off))/
  vec3f(dot(world[0].xyz,world[0].xyz),dot(world[1].xyz,world[1].xyz),dot(world[2].xyz,world[2].xyz));
 let lo=vec3f(-7.,0.,-8.);let hi=vec3f(16.,22.,8.);
 let within=all(origin>=lo)&&all(origin<=hi);
 if(within==front){discard;}
 let ray=normalize(v.rest-origin);let start=select(v.rest,origin,within);
 let stop=max((hi-start)/ray,(lo-start)/ray);
 let stepSize=min(stop.x,min(stop.y,stop.z))/32.;
 let jitter=fract(52.9829189*fract(dot(floor(v.pos.xy),vec2f(.06711056,.00583715))));
 var p=start+ray*(stepSize*jitter);
 var col=vec3f(0.);var trans=1.;
 for(var i=0;i<32;i++){
  let ash=ashDensity(p,f.eye.w);
  if(ash>.004){
   let extinction=1.-exp(-ash*stepSize*.87);
   let edge=sat(.48+1.5*(ash-ashDensity(p+vec3f(-.86,1.21,.48),f.eye.w)));
   var lit=mix(vec3f(.028,.025,.033),vec3f(.31,.29,.285),edge*edge);
   lit+=vec3f(1.64,.21,.022)*exp(-p.y*.61)*(1.1-.64*ash);
   col+=trans*extinction*lit;
   trans*=1.-extinction;
   if(trans<.017){break;}
  }
  p+=stepSize*ray;
 }
 if(trans>.998){discard;}
 return vec4f(col/(1.-trans),1.-trans);
}
// Smith masking with a GGX distribution. Include the angular size of
// the source so tiny wet facets have a finite highlight at grazing angles.
fn directBRDF(n:vec3f,v:vec3f,l:vec3f,base:vec3f,f0:vec3f,rough:f32,width:f32)->vec3f{
 let nl=sat(dot(n,l));let nv=max(.035,dot(n,v));
 if(nl<=0.){return vec3f(0.);}
 let h=normalize(l+v+vec3f(1e-7));let nh=sat(dot(n,h));
 let fresnel=f0+(1.-f0)*pow(1.-sat(dot(h,v)),5.);
 let a=min(1.,rough*rough+width);
 let a2=a*a;let denom=1.-nh*nh*(1.-a2);
 let ggx=a2/max(1e-6,3.141593*denom*denom);
 let k=.125*(rough+1.)*(rough+1.);
 let smith=.25/(mix(nl,1.,k)*mix(nv,1.,k));
 return ((1.-fresnel)*base*.31831+min(vec3f(2.8),fresnel*ggx*smith))*nl;
}
fn roomLight(at:vec3f,uv:vec2f)->vec3f{
 let room=fract(dot(at,vec3f(.7823,.3367,.5111)));let heat=fract(room*17.3);
 let hem=.57+.56*fract(room*5.67);
 let shade=1.-.74*smoothstep(hem-.012,hem+.012,uv.y);
 let folds=mix(1.,.69+.17*cos(uv.x*35.+room*20.),smoothstep(.16,.45,abs(uv.x-.5)));
 let lamp=1.-smoothstep(.06,.72,length(uv-vec2f(.2+.6*heat,.57)));
 return mix(vec3f(1.,.71,.46),vec3f(.76,1.01,1.48),heat*heat)*shade*folds*(.52+room*.8)*(.43+1.28*lamp);
}
fn reflectedLight(ray:vec3f,rough:f32)->vec3f{
 let skyColor=mix(f.horizon.rgb,f.zenith.rgb,sat(ray.y));
 var environment=skyColor;
 if(f.zenith.w>.5){
  let uv=vec2f(atan2(ray.z,ray.x)*.159155+.5,.5+asin(clamp(ray.y,-1.,1.))*.31831);
  environment=textureSampleLevel(skyTex,repeatSampler,uv,1.+rough*7.).rgb;
 }
 return mix(.32*f.bounce.rgb,environment,smoothstep(-.26,.24,ray.y));
}
fn surface(v:Fragment,mirror:bool,front:bool)->vec4f{
 let o=objects[v.id];let mode=i32(o.flags.x);
 let p=v.world;let t=f.eye.w;
 let uv=v.uv;
 let tex=textureSample(baseTex,repeatSampler,uv);
 let normalTex=textureSample(bumpTex,repeatSampler,uv).xyz*2.-1.;
 let dx=dpdx(p);let dy=dpdy(p);let du=dpdx(uv);let dv=dpdy(uv);
 let view=normalize(f.eye.xyz-p);let dist=length(f.eye.xyz-p);
 let surfaceNormal=normalize(v.normal)*select(-1.,1.,front);
 var n=surfaceNormal;
 if(mode==5||mode==6){
  if(mode==6){
   let d=normalize(p-o.world[3].xyz);
   return vec4f(textureSampleLevel(baseTex,repeatSampler,vec2f(.5+atan2(d.z,d.x)*.159155,.5+asin(d.y)*.31831),0.).rgb,1.);
  }
  return vec4f(sky(normalize(p-o.world[3].xyz)),1.);
 }
 if(mirror&&p.y<f.water.w-.02){discard;}
 if(v.path>o.params.w||tex.a<o.flags.y){discard;}
 if(o.flags.z>.5){
  let rank=fract(52.9829189*fract(dot(floor(v.pos.xy),vec2f(.06711056,.00583715))));
  if(rank>=o.tint.a){discard;}
 }
 var c=tex.rgb*v.color.rgb;var alpha=tex.a*v.color.a;
 if(mode==34){return eruption(v,front);}
 if(mode==29){return vec4f(c,alpha*pow(sat(sin(3.14159*uv.x)),1.6)*(1.-smoothstep(10.,30.,dist)));}
 if(mode>=20&&mode<=27){
  if(mode!=20){
   let r=length(uv*2.-1.);
   if(mode==25&&f.weather.z==0.){
    let q=uv*2.-1.;
    alpha*=1.-smoothstep(.81,1.02,abs(q.y+.12*(1.-q.x*q.x))+.92*pow(abs(q.x),1.53));
    c*=.82+.18*q.y;
   }
   else{alpha*=select(pow(sat(1.-r*r),2.),1.-smoothstep(.03,.31,abs(r-.62)),mode==24&&v.color.a>.22);}
  }
  return vec4f(c,alpha);
 }
 if(mode==7){return vec4f(vec3f(.012,.016,.006),alpha*.55*exp(-4.2*dot(uv*2.-1.,uv*2.-1.)));}
 if(mode==8){
  if(f.waterState.y>.5){
   let st=p.xz;
   let coarse=textureSampleLevel(baseTex,repeatSampler,st*.051,0.).rgb;
   let chip=textureSampleLevel(baseTex,repeatSampler,mat2x2f(.8,.6,-.6,.8)*st*.39+coarse.gb*.16,0.).rgb;
   let bend=(coarse.rg-.5)*.16+(chip.rg-.5)*.039;
   let fleck=textureSampleLevel(baseTex,repeatSampler,st*1.41+chip.rg*.12,0.).rgb;
   var crack=iceSeam(st*.32+bend*.43+(chip.bg-.5)*.018+(fleck.br-.5)*.007);
   crack*=smoothstep(.22,.71,coarse.b*.6+chip.b*.31+fleck.g*.22)*(1.-smoothstep(5.,16.,dist));
   let snow=sat((1.-smoothstep(.04,1.26,v.color.r))*.68+coarse.b*.29+coarse.r*.16+chip.b*.12-.085);
   let glaze=pow(1.-sat(view.y),3.);
   let base=mix(vec3f(.125,.285,.39),vec3f(.84,.93,.97),snow)+vec3f(.39,.44,.49)*crack+.062*(chip.g-.5)+.047*(fleck.b-.5);
   let reflected=textureSampleLevel(reflectionTex,repeatSampler,clamp(screen(f.reflection*vec4f(p,1.))+bend*.21,vec2f(.002),vec2f(.998)),0.).rgb;
   let color=mix(base*f.horizon.w,reflected,(.13+.5*glaze)*(1.-snow*.72))*(.57+.43*lighting(p,vec3f(0.,1.,0.)));
   return vec4f(mix(color,f.horizon.rgb,smoothstep(38.,186.,dist)),1.);
  }
  let flow=current(p.xz*.12-vec2f(.019,f.system.x*.16)*t);
  let ripple=textureSampleLevel(bumpTex,repeatSampler,p.xz*.12+flow.xy*.17-vec2f(t*.017,0.),clamp(log2(max(1.,dist*.18)),0.,5.)).xy-.5;
  let bank=v.color.rgb;
  let nearBank=1.-smoothstep(0.,1.65,bank.r);
  let crest=.5+.5*sin(bank.r*10.+t*2.15+flow.z*2.6);
  var w=(flow.xy-.5)*.129+ripple*(.14+f.wind.w*.24);
  w-=uv*dot(w,uv)*nearBank;
  w*=(.21+.79*smoothstep(.04,1.45,bank.r))*(1.-.75*smoothstep(9.,47.,dist));
  w+=uv*(crest-.5)*nearBank*.087+(flow.xy-.5)*bank.g*.23;
  var spray=0.;var wakeShade=0.;
  if(f.waterState.x>0.){
   let strength=f.waterState.x*(1.-smoothstep(8.,34.,dist));
   let rainAt=p.xz+.033*(flow.xy-.5);
   let drops=impactRing(rainAt*1.47,t*1.24)+impactRing(mat2x2f(.8,.6,-.6,.8)*rainAt*2.18+6.2,t*1.56);
   w+=drops.xy*.105*strength;spray+=drops.z*.06*strength;
  }
  if(f.atmosphere.y>.5){
   let chop=sin(p.x*8.7+p.z*4.3+t*2.)+.63*sin(p.z*13.-p.x*5.5-t);
   for(var i=0;i<8;i++){
    let pulse=f.wake[i];
    if(pulse.w<=0.){continue;}
    let radial=p.xz-pulse.xy;
    let r=length(radial);let age=pulse.z;
    let offset=r-(.15+age*1.64);
    if(abs(offset)>.72){continue;}
    let strength=pulse.w*(1.-smoothstep(.14,2.25,age))*exp(-11.*offset*offset);
    let curve=offset*28.+age*3.+chop*(.45+.24*age);
    w+=radial/max(.06,r)*sin(curve)*strength*.2;
    let crestLight=max(0.,cos(curve));
    spray+=crestLight*crestLight*crestLight*strength*.055*(1.+chop*.45);
    wakeShade+=strength*sin(curve)*.27;
   }
  }
  let norm=normalize(vec3f(w.x,1.,w.y));let r=reflect(-view,norm);
  let coord=clamp(screen(f.reflection*vec4f(p,1.))+w*.082,vec2f(.002),vec2f(.998));
  let refl=mix(sky(r),textureSampleLevel(reflectionTex,repeatSampler,coord,0.).rgb,.89);
  let fresnel=.21+.78*pow(1.-sat(dot(norm,view)),4.);
  c=mix(f.water.rgb*f.horizon.w,refl,fresnel);
  let sunlit=lighting(p,vec3f(0.,1.,0.));
  c+=sunlit*f.sunshine.rgb*pow(sat(dot(r,f.sun.xyz)),175.);
  if(f.system.y>.5){
   let film=textureSampleLevel(grain,repeatSampler,p.xz*.53+flow.xy*.24+vec2f(.0,t*.042),0.).rgb;
   let scum=smoothstep(.48,.81,.47*flow.z+.53*film.g);
   c=mix(c*.77,vec3f(.47,.89,.05),scum*.72)+vec3f(.05,.134,.006)*flow.w*film.r;
  }
  let shoal=(1.-smoothstep(.04,1.36,bank.r))*(.38+.55*flow.z);
  c=mix(c,mix(vec3f(.24,.36,.27),vec3f(.4,.51,.08),f.system.y)*f.horizon.w,shoal*.48);
  c*=1.+wakeShade;
  let foam=bank.b*(1.-smoothstep(.015,.16+.48*crest,bank.r))*(.31+.69*smoothstep(.29,.7,flow.z));
  c=mix(c,vec3f(.94,.97,.91)*f.horizon.w,sat(foam+spray+bank.g*(.34+1.13*flow.z)));
  c*=1.-.37*(1.-sunlit)*(1.-fresnel);
  return vec4f(mix(c,f.horizon.rgb,smoothstep(38.,186.,dist)),1.);
 }
 if(mode==9){
  let plunge=smoothstep(.02,.27,uv.y);
  // Compress the travel-time coordinate as the sheet accelerates away
  // from the lip. Thin entrained foam stretches along that same curve.
  let elapsed=select(uv.y*1.7,1.31*(sqrt(max(uv.y,0.)+.081)-.2846),uv.y>0.);
  let st=vec2f(uv.x*.43,elapsed*.78-t*.63);
  let flow=current(st);let fine=current(st*vec2f(1.72,1.15)+flow.xy*.23);
  let foamUV=vec2f(uv.x*.44,elapsed*.22-t*.18)+.018*fine.xy;
  let spray=textureSampleLevel(grain,repeatSampler,foamUV,1.4);
  let streak=textureSampleLevel(grain,repeatSampler,foamUV*vec2f(2.74,1.41)+.053*spray.gb,1.45);
  let filament=smoothstep(.32,.68,streak.b*.7+spray.g*.3);
  let split=smoothstep(.025,.24,abs(uv.x+.78)+.083*fine.z)*smoothstep(.03,.29,abs(uv.x-1.11)+.11*flow.y);
  let sheet=.26*fine.z+.35*spray.g+.39*filament;
  let stream=smoothstep(.27,.69,fine.r*.41+flow.b*.59);
  let froth=.53*smoothstep(.48,1.,uv.y)+mix(.15,.9,plunge)*smoothstep(.28,.8,sheet)+.08*flow.w;
  let thin=smoothstep(.22,.31,c.r);
  c=mix(mix(c,f.water.rgb,.34),vec3f(.88,.96,1.),sat(froth))*f.horizon.w;
  c*=(.76+.22*spray.b+.12*flow.y)*mix(vec3f(.72),vec3f(1.),lighting(p,vec3f(0.,1.,0.)));
  alpha*=mix(1.,split*smoothstep(.16,.71,sheet+.11+froth*.24)*(.39+.61*stream),plunge)*
   (1.-smoothstep(1.39,1.96,abs(uv.x)+.44*(fine.z-.5)))*mix(1.,.21+.64*filament,thin);
  return vec4f(c,alpha);
 }
 if(mode==10){
  let st=uv*vec2f(.45,.29)-vec2f(0.,t*.16);
  let flow=current(st);let crust=current(st*1.63+flow.xy*.29).w;
  let side=abs(uv.x);
  let shell=smoothstep(.44,.63,.71*crust+.29*flow.y+.145*side);
  let heat=(1.-smoothstep(.54,1.08,side))*(.41+flow.z*.78)*(1.-.98*shell);
  c=mix(vec3f(.038,.014,.012),vec3f(2.63,.15,.004),smoothstep(.03,.58,heat));
  c+=vec3f(.66,1.1,.14)*smoothstep(.44,.89,heat);
  let bed=v.rest.xz;
  let rock=textureSampleLevel(baseTex,repeatSampler,bed*.132,0.);
  let chill=smoothstep(12.,21.7,bed.y+1.24*abs(bed.x-5.)+2.5*(rock.b-.5));
  let fault=abs(rock.r+.34*textureSampleLevel(baseTex,repeatSampler,bed*.41,0.).g-.66);
  let seam=(1.-smoothstep(.004,.047,fault))*(1.-chill);
  let cooled=vec3f(.032,.028,.033)*(.48+.87*rock.a)+vec3f(2.3,.28,.022)*seam;
  return vec4f(mix(c,cooled,smoothstep(.08,.78,chill)),1.);
 }
 if(mode==12||mode==13){
  let ray=current(vec2f(uv.x*12.,uv.y-t*.24));
  return vec4f(c*(.82+ray.y),alpha*ray.z*sin(sat(uv.y)*3.14159));
 }
 if(mode==14){return vec4f(vec3f(0.),(1.-lighting(p,n))*alpha);}
 if(mode==15){return vec4f(c,alpha);}
 if(mode==11&&f.effects.z>0.){c*=.61;}
 if(o.params.z>0.){
  let T=dy*du.y-dx*dv.y;let B=dx*dv.x-dy*du.x;
  let scale=inverseSqrt(max(1e-12,max(dot(T,T),dot(B,B))));
  n=normalize(n+scale*(T*normalTex.x+B*normalTex.y)*o.params.z);
 }
 let rock=mode==11||mode==17;
 let woody=mode==4&&distance(uv,vec2f(.5))<.0001;
 let leaf=mode==2||(mode==4&&!woody)||mode==3||mode==28;
 let level=clamp(log2(max(.5,dist*.17)),0.,6.);
 var grainPoint=select(v.rest,p,mode==19||mode==30);
 // Rain moisture follows the painted skin through its changing pose.
 if(mode==36||mode==33){grainPoint=vec3f(uv.x,0.,uv.y);}
 let detail=textureSampleLevel(grain,repeatSampler,grainPoint.xz*.46+vec2f(.36,.84)*grainPoint.y,level).rgb;
 if(rock){
  let weight=pow(abs(v.restNormal),vec3f(4.));let norm=weight/max(.001,dot(weight,vec3f(1.)));
  let a=textureSampleLevel(grain,repeatSampler,grainPoint.zy*.24,level).rgb*norm.x+
        textureSampleLevel(grain,repeatSampler,grainPoint.xz*.24,level).rgb*norm.y+
        textureSampleLevel(grain,repeatSampler,grainPoint.xy*.24,level).rgb*norm.z;
  let seam=1.-smoothstep(.01,.09,abs(fract(1.61*grainPoint.y+3.*a.x+detail.z*.34)-.5));
  c*=(.39+.82*a.x+.43*detail.y)*(1.-.28*seam);
  n=normalize(n+(detail-.5)*.41);
  if(mode==17){c+=vec3f(.19,.48,.58)*(seam*.5+pow(1.-sat(abs(dot(n,view))),3.));}
  else{c=mix(c,vec3f(.073,.141,.043)*(.51+detail.r),f.system.w*smoothstep(.5,.82,a.y+.28*n.y+.19*(detail.b-.5)));}
 }else if(mode==30){
  let slab=p.xz/.85;
  let span=max((abs(dx.xz)+abs(dy.xz))/.85,vec2f(.002));
  let delta=abs(fract(slab+.5)-.5);
  let joints=(1.-smoothstep(vec2f(0.),span+.008,delta))*min(vec2f(1.),.022/span);
  let tone=hash(floor(slab));
  c*=1.+sat(n.y)*(.09*(tone-.5)-.36*max(joints.x,joints.y)+.24*(detail.b-.5));
 }else if(mode==16){
  let edge=min(uv,1.-uv);let worn=(1.-smoothstep(.003,.055*detail.b,min(edge.x,edge.y)))*smoothstep(.33,.76,detail.z);
  c=mix(c*(.76+.49*detail.r),vec3f(.53,.42,.32),.53*worn);
 }else if(woody){
  // Trunks share the leaf atlas' white swatch. Sample the bark in
  // local space so that the furrows follow the upright grain.
  let strip=vec2f((grainPoint.x+grainPoint.z*.71)*2.1,grainPoint.y*.17)+.033*detail.xy;
  let bark=textureSampleLevel(grain,repeatSampler,strip,level).xyz;
  c*=(.39+.68*bark.x+.38*detail.y)*mix(.49,1.,smoothstep(.0,1.1,p.y-f.fog.z));
  c=mix(c,vec3f(.055,.09,.028),f.system.w*(1.-smoothstep(.13,.85,p.y-f.fog.z))*bark.y);
  n=normalize(n+.43*vec3f(bark.x-.5,.13*(detail.g-.5),bark.z-.5));
 }else if(mode==31){
  let cyl=vec2f(grainPoint.x+.72*grainPoint.z,grainPoint.y);
  let stain=textureSampleLevel(grain,repeatSampler,cyl*vec2f(2.1,.43),level).rgb;
  let pits=textureSampleLevel(grain,repeatSampler,cyl*vec2f(8.3,.77)+stain.gb*.047,level).rgb;
  let rust=smoothstep(.52,.78,stain.g+.29*(pits.r-.5)+.26*exp(-abs(p.y-f.fog.z)));
  c=mix(c*(.49+.51*stain.r+.43*pits.b),vec3f(.16,.055,.022)*(.58+pits.b),rust*.82);
  n=normalize(n+(pits-.5)*.28);
 }else if(mode==32){
  let stream=textureSampleLevel(grain,repeatSampler,grainPoint.xz*3.+vec2f(.41,.66)*(grainPoint.y+t*2.2),level).rgb;
  c*=.64+stream.g*.81;
  n=normalize(n+(stream-.5)*.49);
 }else if(mode==18){
  let fiber=textureSampleLevel(grain,repeatSampler,vec2f((grainPoint.x+grainPoint.z*.71)*6.5,grainPoint.y*.65),level).rgb;
  c*=(.38+.54*fiber.r+.66*detail.g)*mix(.49,1.,smoothstep(.0,1.1,p.y-f.fog.z));
 }else if(mode==19){
  c*=.53+.87*detail.g+.14*detail.r;
  c=mix(c,c*vec3f(.61,.68,.49),smoothstep(.54,.8,detail.x+detail.b*.24));
 }else{c*=.79+.44*detail.g;}
 if(mode==4&&o.tint.a<1.){alpha*=mix(.09,1.,smoothstep(.15,1.,o.tint.a));}
 // Snow settles on stationary scenery, not on a moving wing or tyre.
 var coat=select(smoothstep(.22,.66,select(n.y,abs(n.y),leaf)+.66*(detail.g-.5))*f.system.z,0.,mode==36||mode==33);
 if(mode==37||mode==38){
  coat*=.054+.13*detail.r;
  if(mode==38){coat+=.68*f.system.z*smoothstep(.32,.49,abs(uv.y-.5)+.06*(detail.g-.5));}
 }
 c=mix(c,vec3f(.81,.89,.96)*(.94+.14*detail.b),coat);
 let l=f.sun.xyz;
 let pavement=mode==30||mode==37||mode==38;
 let glass=mode==39;
 let soaked=f.ambient.w*(1.-coat)*sat(.32+.64*abs(n.y)+.87*(detail.x-.5));
 let grainScale=select(.17,.34,rock||pavement||mode==19);
 let textureWeight=select(grainScale,0.,glass||leaf||mode==36||mode==33);
 // Surface grain remains fixed to the asset. Rough and sloping faces
 // break up the rain film, while flat stone holds larger glossy patches.
 let film=soaked*select(.61,1.,pavement);
 let puddle=film*smoothstep(.24,.64,detail.g+.19*detail.x);
 let slope=detail*2.-1.;
 n=normalize(n+textureWeight*.29*(slope-dot(slope,n)*n)*(1.-.67*puddle));
 c*=1.-.32*soaked;
 let dry=mix(o.emit.w,.85,coat)+textureWeight*(detail.b-.53);
 let rough=clamp(dry*(1.-.57*film-.25*puddle)+.052*smoothstep(8.,42.,dist),.19,1.);
 let metal=o.params.x*(1.-coat);
 let blocked=occlusion(p,surfaceNormal);
 let visibility=1.-f.shading.x*blocked;
 let f0=mix(vec3f(.036),c,metal);
 let diffuse=c*(1.-metal);
 let incident=mix(f.bounce.rgb,f.ambient.rgb,sat(.53+.47*n.y));
 let indirect=incident*(1.-f.shading.y*blocked);
 let contact=mix(.78,1.,smoothstep(.0,.55,p.y-f.fog.z));
 var lit=diffuse*indirect*select(1.,contact,leaf||woody||mode==1);
 lit+=directBRDF(n,view,l,diffuse,f0,rough,.023+.064*f.fog.w)*f.sunshine.rgb*visibility;
 if(leaf){
  // Only the backlit portion transmits. Use the actual illuminant so
  // overcast, moonlight, the sun and nearby lanterns stay distinct.
  let back=sat(.24-.76*dot(n,l));let forward=pow(sat(dot(-view,l)),4.);
  let thickness=mix(.51,1.,smoothstep(.09,.84,tex.g*.61+detail.g*.39));
  let scatter=(.16+.38*forward)*back*visibility*thickness;
  lit+=c*vec3f(1.09,1.,.72)*f.sunshine.rgb*scatter;
  lit+=c*f.ambient.rgb*(.19+.31*sat(-n.y))*(1.-.74*blocked);
 }
 for(var i=0u;i<u32(f.sun.w);i++){
  let delta=f.lights[i*2].xyz-p;
  let len=max(.001,length(delta));let direction=delta/len;
  let lamp=f.lights[i*2+1];
  // Use the fixture's world-space axis, including rotating beacons.
  var cone=1.;
  if(lamp.w>0.){
   let axis=f.cones[i];
   cone=smoothstep(lamp.w,max(lamp.w+.0001,axis.w),dot(-direction,axis.xyz));
  }
  if(cone<=0.||len>=f.lights[i*2].w){continue;}
  let energy=lamp.rgb*lampVisibility(i,p,surfaceNormal)*cone*(1.-smoothstep(.15,1.,len/f.lights[i*2].w))/max(select(.18,1.,lamp.w>0.),len*len);
  let brdf=directBRDF(n,view,direction,diffuse,f0,rough,.036+.14/max(.5,len));
  let scatter=select(.072,.13+.19*sat(dot(-n,direction)),leaf);
  lit+=energy*(diffuse*scatter+brdf);
 }
 if(mode==36&&o.params.y>0.){
  let grazing=1.-sat(dot(n,view));
  lit*=1.+o.params.y*grazing*grazing;
 }
 // The night sky catches leaf edges and the backs of dark branches.
 if(f.atmosphere.z>.5){
  let moon=vec3f(.37139,.74278,-.55709);
  let edge=pow(1.-sat(dot(n,view)),2.);
  lit+=c*vec3f(.23,.31,.46)*sat(dot(moon,n))*(.55+edge);
 }
 if(rough<.7||metal>.15){
  let ray=reflect(-view,n);
  let fresnel=f0+(max(vec3f(1.-rough),f0)-f0)*pow(1.-sat(dot(n,view)),5.);
  let strength=(1.-smoothstep(.38,.79,rough))*(1.-.68*blocked)*(.4+.6*f.outdoor);
  lit+=reflectedLight(ray,rough)*strength*fresnel;
 }
 if(mode==35){
  let rim=1.-abs(dot(n,view));
  alpha*=.14+.86*rim;
  lit+=vec3f(.38,.74,.9)*rim;
 }
 var emission=o.emit.rgb;
 if(glass){emission*=roomLight(v.rest,uv);}
 if(mode==40){
  let center=pow(sat(dot(view,surfaceNormal)),1.8);
  let rib=1.-.39*pow(.5+.5*cos(uv.y*125.664),3.)*(1.-smoothstep(.012,.043,abs(du.y)+abs(dv.y)));
  lit*=.21;
  emission*=rib*(.14+1.28*center)*mix(vec3f(.9,.46,.32),vec3f(1.,1.66,1.48),center);
 }
 lit+=emission;
 var haze=smoothstep(f.fog.x,f.fog.y,dist);
 if(mode==3||mode==28||mode==19||mode==7){haze=.24*smoothstep(14.,49.,dist);}
 else if(f.effects.y>0.){haze*=.55;}
 if(o.flags.w<.5){haze=.2*smoothstep(16.,68.,dist)+.61*smoothstep(35.,f.bounce.w,dist);}
 if(f.outdoor>.5){
  // Height-weighted extinction, with extra forward scattering looking
  // toward the sun. The focus distance keeps the hero readable in orbit.
  let range=max(.0,dist-max(0.,f.fog.x+2.));
  let low=exp(-.062*max(0.,.5*(p.y+f.eye.y)-f.fog.z));
  let optical=range*(.005+.008*f.fog.w)*(.37+.63*low);
  let sunward=pow(sat(dot(-view,l)),8.)*(1.-.83*f.fog.w);
  let air=mix(f.horizon.rgb,f.zenith.rgb,.34+.28*sat(-view.y))+
    .061*f.sunshine.rgb*sunward;
  let amount=1.-(1.-haze)*exp(-optical);
  return vec4f(mix(lit,mix(air,f.horizon.rgb,haze),amount),alpha);
 }
 return vec4f(mix(lit,f.horizon.rgb,haze),alpha);
}
// Only opaque, level paving may tag the HDR alpha channel. Blending a
// transparent foreground layer then attenuates the tag by its coverage.
@fragment fn opaque(v:Fragment,@builtin(front_facing) front:bool)->@location(0) vec4f{
 let c=surface(v,false,front);
 let mode=i32(objects[v.id].flags.x);
 var mask=0.;
 if((mode==30||mode==37||mode==38)&&f.ambient.w>.5&&f.outdoor>.5&&v.normal.y>.97){
  let p=v.world.xz;
  let pools=textureSampleLevel(grain,repeatSampler,p*.37,1.).rgb;
  let grit=textureSampleLevel(grain,repeatSampler,p*2.19,1.).rgb;
  let cover=smoothstep(.29,.72,.52*pools.g+.28*pools.b+.2*grit.x);
  mask=(.25+.75*cover)*f.ambient.w*(1.-f.system.z)*select(1.,.64,mode==30);
 }
 return vec4f(c.rgb,1.-mask);
}
@fragment fn paint(v:Fragment,@builtin(front_facing) front:bool)->@location(0) vec4f{return surface(v,false,front);}
@fragment fn mirrorPaint(v:Fragment,@builtin(front_facing) front:bool)->@location(0) vec4f{return surface(v,true,front);}
`;
export const finish=globals+`
@group(0) @binding(1) var image:texture_2d<f32>;
@group(0) @binding(2) var depth:texture_depth_2d;
@group(0) @binding(3) var shadow:texture_depth_2d;
@group(0) @binding(4) var linear:sampler;
@group(0) @binding(5) var volume:texture_2d<f32>;
@group(0) @binding(6) var nearby:texture_2d<f32>;
@group(0) @binding(7) var glow:texture_2d<f32>;
@group(0) @binding(8) var multiDepth:texture_depth_multisampled_2d;
@fragment fn resolveDepth(@builtin(position) coord:vec4f)->@builtin(frag_depth) f32{
 let xy=vec2i(coord.xy);
 // Select a real surface. Averaging sky and leaf depth would invent
 // geometry and cast a dark fringe across fine branches.
 let a=textureLoad(multiDepth,xy,0);let b=textureLoad(multiDepth,xy,1);
 let c=textureLoad(multiDepth,xy,2);let d=textureLoad(multiDepth,xy,3);
 return min(min(max(a,b),max(c,d)),max(min(a,b),min(c,d)));
}

@vertex fn quad(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
 return vec4f(f32((i<<1u)&2u)*2.-1.,f32(i&2u)*2.-1.,0.,1.);
}
fn sampleColor(uv:vec2f)->vec3f{return textureSampleLevel(image,linear,uv,0.).rgb;}
fn positionAt(uv:vec2f)->vec3f{
 let d=textureLoad(depth,vec2i(clamp(uv*f.size.xy,vec2f(0.),f.size.xy-1.)),0);
 let p=f.inverseVP*vec4f(uv*vec2f(2.,-2.)+vec2f(-1.,1.),d*2.-1.,1.);
 return p.xyz/p.w;
}
// All three effects share one world-space water surface and clock.
fn seaCoord(p:vec3f)->vec2f{
 return p.xz+f.sun.xz*((14.+f.fog.z-p.y)/f.sun.y);
}
fn aperture(p:vec2f)->f32{
 let t=max(0.,f.waterState.w);
 var uv=p*.34;
 uv+=vec2f(.24*sin(uv.y*2.+t*.34),.19*cos(uv.x*2.7-t*.29));
 let clouds=noise(uv+vec2f(.075,-.041)*t);
 let folds=noise(uv*2.58+vec2f(-.096,.037)*t);
 let lens=smoothstep(.43,.76,.72*clouds+.28*folds);
 return lens*lens*(.54+.46*folds);
}
fn caustic(p:vec2f)->f32{
 let t=max(0.,f.waterState.w);
 var w=p*1.42+vec2f(.16,-.1)*t;
 w+=.46*sin(w.yx*1.71+t*vec2f(.37,.54));
 let a=abs(vec2f(noise(w),noise(w*1.65+.23*t))-.5);
 return exp(-22.*min(a.x,a.y))*(.32+.68*noise(w*.6));
}
fn rayRange()->f32{return select(38.,f.lightingDistance,f.lightingDistance>0.);}
// Work in scene-linear radiance. A smooth knee on the brightest channel
// preserves the hue of a warm lamp. Range belongs to the emitter.
fn bloomAt(uv:vec2f)->vec3f{
 let rgb=max(vec3f(0.),sampleColor(uv));
 let peak=max(max(rgb.r,rgb.g),rgb.b);
 let soft=clamp(peak-.45,0.,.8);
 var light=rgb*(min(6.,max(soft*soft*.625,peak-.85))/max(.001,peak));
 if(f.lightingDistance>0.&&any(light>vec3f(0.))){
  let d=length(positionAt(uv)-f.eye.xyz);
  light*=1.-smoothstep(.8*f.lightingDistance,f.lightingDistance,d);
 }
 return light;
}
@fragment fn extractGlow(@builtin(position) coord:vec4f)->@location(0) vec4f{
 let uv=coord.xy/ceil(f.size.xy*.5);
 let o=.51/f.size.xy;let j=vec2f(o.x,-o.y);
 return vec4f(.25*(bloomAt(uv-o)+bloomAt(uv+o)+bloomAt(uv-j)+bloomAt(uv+j)),1.);
}
@fragment fn reduceGlow(@builtin(position) coord:vec4f)->@location(0) vec4f{
 let size=vec2f(textureDimensions(image));let uv=coord.xy/ceil(size*.5);
 let o=1./size;let j=vec2f(o.x,-o.y);
 let ring=sampleColor(uv+o)+sampleColor(uv-o)+sampleColor(uv+j)+sampleColor(uv-j);
 return vec4f(sampleColor(uv)*.5+ring*.125,1.);
}
@fragment fn expandGlow(@builtin(position) coord:vec4f)->@location(0) vec4f{
 let uv=coord.xy/vec2f(textureDimensions(image));
 let o=.63/vec2f(textureDimensions(glow));let j=vec2f(o.x,-o.y);
 let wide=textureSampleLevel(glow,linear,uv+o,0.).rgb+textureSampleLevel(glow,linear,uv-o,0.).rgb+
          textureSampleLevel(glow,linear,uv+j,0.).rgb+textureSampleLevel(glow,linear,uv-j,0.).rgb;
 return vec4f(mix(sampleColor(uv),wide*.25,.73),1.);
}
fn pixelAt(uv:vec2f)->vec3f{
 return positionAt((clamp(floor(uv*f.size.xy),vec2f(0.),f.size.xy-1.)+.5)/f.size.xy);
}
// Reconstruct each tangent from the side closest to the receiver.
// A depth break at the edge of a roof must not tilt the street normal.
fn tangentAt(uv:vec2f,p:vec3f,offset:vec2f)->vec3f{
 let a=p-pixelAt(uv-offset);let b=pixelAt(uv+offset)-p;
 return select(a,b,dot(b,b)<dot(a,a));
}
// Trace just the first part of the ray to a nearby fixture. Thin depth
// slabs and a viewport fade keep off-screen objects from casting walls.
fn lampContact(p:vec3f,n:vec3f,dist:f32)->f32{
 if(f.sun.w<.5||dist>35.||f.size.w<20.){return 0.;}
 var strongest=0.;var total=0.;var ray=vec3f(0.);
 for(var i=0u;i<u32(f.sun.w);i++){
  let source=f.lights[2*i];let lamp=f.lights[2*i+1];
  if(f.cones[i].w<0.||f.lampWeight[i/4u][i%4u]>.5){continue;}
  let delta=source.xyz-p;
  let span=max(.01,length(delta));
  let cone=f.cones[i];
  let pattern=select(1.,smoothstep(lamp.w,max(lamp.w+.0001,cone.w),dot(-delta/span,cone.xyz)),lamp.w>0.);
  let power=dot(lamp.rgb,vec3f(.3,.6,.1))*sat(dot(n,delta)/span)*
    pattern*(1.-smoothstep(.18,1.,span/source.w))/max(.2,span*span);
  total+=power;
  if(power>strongest){strongest=power;ray=delta*(min(1.6,span*.87)/span);}
 }
 if(strongest<.042){return 0.;}
 var amount=0.;
 for(var i=1;i<=9;i++){
  let t=f32(i)/9.;
  let at=p+n*(.012+.0009*dist)+ray*(.37*t+.63*t*t);
  let clip=f.vp*vec4f(at,1.);let uv=screen(clip);
  let border=min(uv,1.-uv);
  if(clip.w<=0.||any(border<=vec2f(0.))){break;}
  let hit=pixelAt(uv);
  let gap=length(at-f.eye.xyz)-length(hit-f.eye.xyz);
  let bias=.009+dist*.0012;
  let occluder=smoothstep(bias,2.*bias,gap)*(1.-smoothstep(.29,.64,gap));
  amount=max(amount,occluder*(1.-.72*t)*smoothstep(0.,.025,min(border.x,border.y)));
 }
 return amount*strongest/(.19+total)*(1.-smoothstep(22.,35.,dist));
}
// Half-resolution, world-radius horizon search. Keep the highest blocker
// per direction and use its colour as a bounded diffuse return. No
// frame-dependent rotation or history buffers when the camera moves.
@fragment fn contactLight(@builtin(position) coord:vec4f)->@location(0) vec4f{
 let uv=(floor(coord.xy*f.size.xy/ceil(f.size.xy*.5))+.5)/f.size.xy;
 let p=positionAt(uv);let dist=length(p-f.eye.xyz);
 if(dist>67.){return vec4f(1.,1.,1.,min(dist,999.));}
 let dx=tangentAt(uv,p,vec2f(1.,0.)/f.size.xy);
 let dy=tangentAt(uv,p,vec2f(0.,1.)/f.size.xy);
 let face=cross(dy,dx);
 let n=face*inverseSqrt(max(1e-18,dot(face,face)))*select(-1.,1.,dot(face,f.eye.xyz-p)>0.);
 // Keep rotations stable over time, but interleave them across adjacent
 // pixels. Shared tap locations would stamp an offset copy of every leg.
 let pixelSize=dist/f.focalPixels;
 let radius=clamp(.65/max(.0001,pixelSize),5.,46.);
 let reach=clamp(2.*radius*pixelSize,.095,1.15);
 let pixel=floor(coord.xy);
 let rotation=fract(52.982*fract(dot(pixel,vec2f(.06711056,.00583715))));
 let phase=fract(dot(pixel,vec2f(.75487767,.56984029)));
 var shade=0.;var bleed=vec3f(0.);
 let spokes=select(6,8,f.size.w>=20.);let count=select(2,3,f.size.w>=20.);
 for(var i=0;i<spokes;i++){
  let a=(f32(i)+rotation)*6.283185/f32(spokes);
  let dir=vec2f(cos(a),sin(a))/f.size.xy;
  let jitter=fract(phase+f32(i)*.618034);
  var horizon=0.;var at=uv;
  for(var j=0;j<count;j++){
   let s=(f32(j)+.1+.9*jitter)/f32(count);
   let sampleUV=uv+dir*(1.35+radius*s*s);
   if(any(sampleUV<=vec2f(0.))||any(sampleUV>=vec2f(1.))){continue;}
   let offset=pixelAt(sampleUV)-p;let len=max(.0001,length(offset));
   let falloff=(1.-smoothstep(.08,1.,len/reach))*(1.-.88*smoothstep(.08,1.,s*s));
   let h=sat((dot(n,offset)-.0035)/len-.045)*falloff;
   if(h>horizon){horizon=h;at=sampleUV;}
  }
  shade+=horizon;
  bleed+=horizon*min(vec3f(1.6),sampleColor(at));
 }
 let amount=1./f32(spokes);
 let occ=min(.66,shade*amount*1.85);
 let strength=select(.76,1.,f.effects.x==1.)*(1.-smoothstep(32.,67.,dist));
 let direct=.63*f.shading.x*lampContact(p,n,dist);
 let ao=mix(vec3f(1.),vec3f(1.-occ)+bleed*(amount*.58),strength);
 return vec4f(ao*(1.-direct),dist);
}
fn ambientAt(uv:vec2f,d:f32)->vec3f{
 if(d>=67.||f.size.w<12.){return vec3f(1.);}
 // Joint bilateral reconstruction. Use the full-resolution receiver's
 // depth, so a paw and the pavement behind it never share a dark fringe.
 let size=vec2f(textureDimensions(nearby));let st=uv*size-.5;
 let origin=vec2i(floor(st+.5));
 let tolerance=.008+d*(.006+8./f.focalPixels);
 var value=vec3f(.007);var weights=.007;
 for(var i=0;i<9;i++){
  let at=origin+vec2i(i%3-1,i/3-1);
  let tap=textureLoad(nearby,clamp(at,vec2i(0),vec2i(size)-1),0);
  let delta=vec2f(at)-st;
  let weight=exp2(-.95*dot(delta,delta))*(1.-smoothstep(.35,1.,abs(tap.w-d)/tolerance));
  value+=weight*tap.xyz;weights+=weight;
 }
 return value/weights;
}
// Trace the wet film against opaque camera depth, then refine the first
// crossing. Misses retain the analytic sky lobe from the material pass.
fn wetStreet(c:vec3f,uv:vec2f,p:vec3f,d:f32)->vec3f{
 let wet=1.-textureSampleLevel(image,linear,uv,0.).a;
 if(wet<.04||d>46.){return c;}
 let view=(p-f.eye.xyz)/max(.001,d);
 let slope=vec2f(noise(p.xz*13.),noise(p.zx*7.3))-.5;
 let n=normalize(vec3f(slope.x*.029,1.,slope.y*.032));
 let ray=reflect(view,n);
 if(ray.y<=.01){return c;}
 let start=p+vec3f(0.,.037,0.);
 var previous=0.;var gap=-.05;
 for(var j=1;j<=24;j++){
  let t=f32(j);let travel=.087*t+.037*t*t;
  let pos=start+ray*travel;let clip=f.vp*vec4f(pos,1.);let pixel=screen(clip);
  if(clip.w<=0.||any(pixel<=vec2f(0.))||any(pixel>=vec2f(1.))){break;}
  let next=length(pos-f.eye.xyz)-length(positionAt(pixel)-f.eye.xyz);
  if(next>0.&&gap<=0.&&next<travel-previous+.65){
   var lo=previous;var hi=travel;
   for(var k=0;k<4;k++){
    let mid=(lo+hi)*.5;let pt=start+ray*mid;
    let visible=positionAt(screen(f.vp*vec4f(pt,1.)));
    if(distance(visible,f.eye.xyz)<distance(pt,f.eye.xyz)){hi=mid;}else{lo=mid;}
   }
   let at=start+ray*hi;let hit=screen(f.vp*vec4f(at,1.));
   let error=distance(positionAt(hit),at);
   let border=min(hit,1.-hit);
   let confidence=(1.-smoothstep(.15,.55,error))*smoothstep(.0,.057,min(border.x,border.y))*
     (1.-smoothstep(13.,24.,hi))*(1.-smoothstep(28.,46.,d));
   let blur=(.83+.22*hi)*(1.36-.73*wet)/f.size.xy;
   let b=vec2f(blur.x,-blur.y);
   let reflection=.36*sampleColor(hit)+.16*(sampleColor(hit-blur)+sampleColor(hit+blur)+sampleColor(hit-b)+sampleColor(hit+b));
   let fresnel=.19+.61*pow(1.-sat(-view.y),4.);
   return mix(c,min(reflection,vec3f(3.)),confidence*wet*fresnel);
  }
  previous=travel;gap=next;
 }
 return c;
}
// Match the WebGL light-space march. R stores scattered light, G stores
// the distance the ray travelled before hitting the visible surface.
@fragment fn scatterSun(@builtin(position) coord:vec4f)->@location(0) vec2f{
 let uv=coord.xy/ceil(f.size.xy*.5);
 let eye=f.eye.xyz;
 let rel=positionAt(uv)-eye;
 let dir=normalize(rel);
 let d=min(rayRange(),length(rel));
 let dy=select(dir.y,.0001,abs(dir.y)<.0001);
 let ends=(vec2f(select(-.4,-24.,f.waterState.z>0.),14.)+f.fog.z-eye.y)/dy;
 let begin=max(0.,min(ends.x,ends.y));
 let end=min(d,max(ends.x,ends.y));
 let steps=12.+round(f.size.w*1.5);
 let stride=max(0.,end-begin)/steps;
 let pixel=floor(coord.xy);
 let tile=floor(pixel*.5);
 let jitter=hash(tile)+dot(pixel-2.*tile,vec2f(.5,.25));
 let origin=f.lightVP*vec4f(eye,1.);
 let delta=f.lightVP*vec4f(dir,0.);
 var energy=0.;
 var offset=vec2f(.56,0.)/f.atmosphere.x;
 for(var i=0.;i<steps;i+=1.){
  if(stride<=0.){break;}
  let t=begin+(i+fract(jitter+.618034*i))*stride;
  let q=origin+delta*t;
  let coverage=shadowCoverage(q);
  offset=mat2x2f(-.73737,-.67549,.67549,-.73737)*offset;
  if(f.waterState.z>0.){
   let at=eye+dir*t;
   var vis=1.;
   if(coverage>0.){
    let z=textureLoad(shadow,vec2i(screen(q)*f.size.z),0);
    vis-=f.shading.x*coverage*step(z,q.z*.5+.4997);
   }
   let light=aperture(seaCoord(at));
   let transmission=exp(-.047*(14.+f.fog.z-at.y)-.076*t);
   energy+=vis*(.006+.49*light)*transmission*smoothstep(.08,1.15,t);
   continue;
  }
  if(coverage<=0.){continue;}
  let l=screen(q);
  let z=q.z*.5+.4997;
  if(textureLoad(shadow,vec2i(l*f.size.z),0)<z){continue;}
  let side=clamp((l+offset)*f.size.z,vec2f(0.),vec2f(f.size.z-1.));
  let shade=1.-step(z,textureLoad(shadow,vec2i(side),0));
  let y=eye.y+dir.y*t-f.fog.z;
  let mist=(1.-smoothstep(4.,14.,y))*smoothstep(-.4,.6,y);
  energy+=coverage*mist*(.004+.091*shade)*smoothstep(.15,1.8,t)/(1.+.075*t);
 }
 let facing=max(0.,dot(dir,f.sun.xyz));
 var phase=1.+.45*facing+1.4*pow(facing,8.);
 if(f.waterState.z>0.){phase*=.18+.68*smoothstep(-.2,.64,dir.y);}
 return vec2f(.72*(1.-exp(-energy*stride*phase)),d);
}
fn shaftLight(uv:vec2f,distanceToSurface:f32)->f32{
 // Project the sun as a direction. This also works with the sun behind
 // the eye and with the editor's asymmetric projection.
 let size=vec2f(textureDimensions(volume));
 let sun=f.vp*vec4f(f.sun.xyz,0.);
 let projected=(sun.xy*vec2f(.5,-.5)+(.5-uv)*sun.w)*size;
 let axis=projected*inverseSqrt(max(.00001,dot(projected,projected)));
 let along=1.75*axis/size;
 let across=1.16*vec2f(-axis.y,axis.x)/size;
 let d=min(rayRange(),distanceToSurface);
 var sum=0.;var weights=.001;
 for(var j=-1;j<=1;j++){for(var i=-2;i<=2;i++){
  let a=textureSampleLevel(volume,linear,uv+f32(i)*along+f32(j)*across,0.).rg;
  let gap=(a.g-d)/(.13+.061*d);
  let w=(1.-.15*f32(i*i))*(1.-.48*f32(j*j))/(1.+gap*gap);
  sum+=a.r*w*min(1.,d/max(.001,a.g));weights+=w;
 }}
 return sum/weights;
}
fn luminance(c:vec3f)->f32{return dot(c,vec3f(.2126,.7152,.0722));}
fn diveUV(uv:vec2f)->vec2f{
 if(f.waterState.z<=0.||f.atmosphere.w<.5||f.waterState.w<0.){return uv;}
 let st=(uv-.5)*vec2f(f.size.x/f.size.y,1.);
 let v=vec2f(noise(st*6.+vec2f(.33,.58)*f.waterState.w),noise(st*8.-vec2f(.46,.32)*f.waterState.w))-.5;
 let border=smoothstep(vec2f(0.),vec2f(.04),min(uv,1.-uv));
 return uv+v*vec2f(f.size.y/f.size.x,1.)*(.004+.006*smoothstep(.12,.65,length(st)))*border.x*border.y;
}
fn submerged(color:vec3f,p:vec3f,d:f32)->vec3f{
 let eye=f.eye.xyz;
 let dir=normalize(p-eye);
 let power=f.waterState.z;
 let waterTone=mix(vec3f(.008,.073,.143),vec3f(.042,.33,.44),smoothstep(-.26,.88,dir.y))*power;
 // Fade to open water before the sky dome, which writes depth at 150.
 let hazeMix=smoothstep(30.,66.,d);
 var water=waterTone;
 if(hazeMix>0.&&dir.y>.08){
  let top=smoothstep(.08,.7,dir.y);
  let waveUV=eye.xz+dir.xz*(max(.1,14.+f.fog.z-eye.y)/max(.07,dir.y));
  let ripples=caustic(waveUV*vec2f(.72,1.36));
  let sun=pow(max(0.,dot(f.sun.xyz,dir)),26.);
  water+=vec3f(.49,.93,1.)*power*top*(.065+.33*ripples+.27*aperture(waveUV)+.77*sun);
 }
 if(hazeMix>=1.){return water;}
 let q=f.lightVP*vec4f(p,1.);
 var shade=1.;
 let coverage=shadowCoverage(q);
 if(coverage>0.){
  shade-=.94*f.shading.x*coverage*step(textureLoad(shadow,vec2i(screen(q)*f.size.z),0),q.z*.5+.499);
 }
 let waveUV=seaCoord(p);
 let lit=shade*power*(.3+.7*aperture(waveUV))*caustic(waveUV);
 let c=color+lit*(.07+color)*vec3f(.41,.84,.91);
 let depthBelowShelf=max(0.,f.fog.z-p.y);
 let transmission=exp(-depthBelowShelf*vec3f(.16,.11,.087));
 let haze=waterTone*(.32+.68*smoothstep(.0,.82,dir.y))*exp(-.094*depthBelowShelf);
 return mix(mix(haze,c*transmission,exp(-d*vec3f(.047,.025,.017))),water,hazeMix);
}
@fragment fn composite(@builtin(position) coord:vec4f)->@location(0) vec4f{
 let px=1./f.size.xy;let uv=diveUV(coord.xy*px);
 let original=sampleColor(uv);var c=original;
 let p=positionAt(uv);let eye=f.eye.xyz;let d=length(p-eye);
 let styleId=i32(f.effects.x);
 let seed=hash(floor(coord.xy));
 let centreDepth=d;
 var contour=0.;var gradient=vec2f(0.);
 var edge=0.;var sum=vec3f(0.);
 for(var i=0;i<8;i++){
  let a=f32(i)*2.4;let delta=vec2f(cos(a),sin(a))*px;
  let tap=sampleColor(uv+delta*1.14);
  sum+=tap;
  gradient+=vec2f(cos(a),sin(a))*(luminance(tap)-luminance(original));
  edge=max(edge,abs(luminance(original)-luminance(tap)));
  if(styleId==2&&i%2==0){
   let adjacent=length(positionAt(uv+delta*1.1)-eye);
   contour=max(contour,abs(adjacent-centreDepth)/max(.5,centreDepth));
  }
 }
 sum*=.125;
 if(styleId<2){
  // Sample along the local edge rather than moving all geometry between
  // frames. Retain isolated thin highlights with a low blend weight.
  let axis=vec2f(-gradient.y,gradient.x)/max(.0001,length(gradient));
  let across=px*axis*.81;
  let filtered=.5*(sampleColor(uv+across)+sampleColor(uv-across));
  c+=((filtered-original)*.36+(sum-original)*.14)*smoothstep(.028,.24,edge);
  c=max(c,vec3f(0.))*mix(ambientAt(uv,d),vec3f(1.),smoothstep(.45,1.,luminance(original)));
  if(f.ambient.w>.5&&f.outdoor>.5&&f.size.w>=20.){c=wetStreet(c,uv,p,d);}
 }
 if(styleId<=2&&f.size.w>=12.){
  c+=textureSampleLevel(glow,linear,uv,0.).rgb*select(.115,.33,styleId==1);
 }
 if(f.waterState.z>0.){
  c=submerged(c,p,d)+shaftLight(uv,d)*f.effects.y*vec3f(.42,.91,1.);
 }else if(f.effects.y>0.){
  let rgb=f.sunshine.rgb;
  let tint=rgb/max(.001,max(rgb.x,max(rgb.y,rgb.z)));
  c+=shaftLight(uv,d)*f.effects.y*tint*vec3f(1.,.97,.85);
 }
 if(f.effects.z>0.){
  var light=0.;let steps=f.size.w;let stride=min(rayRange(),d)/steps;
  for(var i=0.;i<steps;i+=1.){
   let at=eye+normalize(p-eye)*((i+(.5+(seed-.5)*.31))*stride);
   let y=at.y-f.fog.z;
   if(y<-.35||y>15.){continue;}
   let offset=at.xz+vec2f(.08,.032)*(15.-y);
   light+=(1.-smoothstep(.35,3.8-.14*y,length(offset)))*(.38+.62*noise(offset*2.7+f.eye.w*.026));
  }
  c+=(1.-exp(-light*stride*.075))*vec3f(.62,.84,1.)*.69*f.effects.z;
 }
 // Integrate haze around local lamps, terminating at the visible surface.
 if(f.sun.w>0.){
  let ray=normalize(p-eye);
  for(var i=0u;i<u32(f.sun.w);i++){
   let source=f.lights[2*i];let lamp=f.lights[2*i+1];let axis=f.cones[i];
   if(axis.w<0.){continue;}
   let delta=source.xyz-eye;
   let along=dot(delta,ray);
   if(lamp.w<=0.){
    let off=ray*clamp(along,0.,d)-delta;
    let r=length(off);
    if(r>2.6||along<0.){continue;}
    let trans=smoothstep(-.3,.38,d-along)*(1.-smoothstep(.32,2.6,r));
    c+=min(lamp.rgb,vec3f(38.))*.00088*trans/(.25+r*r);
    continue;
   }
   let a=dot(ray,axis.xyz);let b=dot(delta,axis.xyz);
   var at=clamp((along-a*b)/max(.001,1.-a*a),0.,d);
   var height=clamp(at*a-b,0.,source.w);
   at=clamp(along+height*a,0.,d);
   let rel=ray*at-delta;
   height=dot(rel,axis.xyz);
   if(height<=0.||height>=source.w){continue;}
   let width=.11+height*sqrt(max(.0001,1.-lamp.w*lamp.w))*.74;
   let off=rel-height*axis.xyz;
   let q=dot(off,off)/(width*width);
   if(q>5.){continue;}
   let fogPoint=eye+ray*at;
   let mist=fogPoint.xz+vec2f(.38,.55)*fogPoint.y;
   let dust=.34+.67*noise(mist*.48+vec2f(.091,.014)*f.eye.w)+.28*noise(mist*1.75-vec2f(.036,.14)*f.eye.w);
   let column=exp(-1.86*q)*dust*smoothstep(.02,.72,height)*(1.-smoothstep(source.w*.56,source.w,height));
   c+=min(lamp.rgb*.0037,vec3f(.29))*column/(1.+.067*height)*smoothstep(-width,width,d-at);
  }
 }
 if(styleId==2){
  // Quantize perceived brightness. Keep differences inside the darkest
  // band and limit ink on small details such as rain and distant twigs.
  let night=f.atmosphere.z;
  let sceneColor=max(c,vec3f(0.))*(1.+1.33*night);
  let lum=max(.0001,luminance(sceneColor));
  let v=sqrt(lum)*7.;
  let band=(floor(v)+smoothstep(.39,.61,fract(v)))/7.;
  c=sceneColor*mix(1.,(band*band+.008)/(lum+.008),.66);
  c=mix(vec3f(luminance(c)),c,1.16);
  c+=vec3f(.011,.019,.043)*(1.-smoothstep(.02,.32,lum));
  let line=max(.43*smoothstep(.16,.65,edge),smoothstep(.028,.14,contour));
  c=mix(c,vec3f(.009,.018,.044),line*mix(.61,.37,night)*(1.-smoothstep(24.,95.,d)));
 }else if(styleId==3){
  let lum=luminance(c);c=mix(c,vec3f(lum)*vec3f(1.16,1.,.77),.63);
 }else if(styleId==4){
  let ink=luminance(sum);
  c=mix(vec3f(.02,.088,.092),vec3f(.27,.56,.44),smoothstep(.02,.38,ink));
  c=mix(c,vec3f(.96,.87,.64),smoothstep(.36,.83,ink))*(1.-.48*smoothstep(.075,.22,edge));
 }
 if(styleId==1){
  let y=max(luminance(c),0.);
  // Work on luminance to avoid clipping individual colours. Gentle
  // contrast in the middle, with a floor for moonlit bark.
  c=mix(vec3f(y),c,1.055)*mix(.86,1.17,smoothstep(.018,.36,y));
  c*=1.-.31*dot(uv-.5,uv-.5);
 }
 c=max(c*f.effects.w,vec3f(0.));
 let peak=max(c.x,max(c.y,c.z));let mapped=select(peak,1.-.0576/max(.24,peak-.52),peak>.76);
 c*=mapped/max(.0001,peak);
 if(styleId<2){
  // Hot filaments approach white gradually, keeping coloured glass
  // and paper distinct from the source behind them.
  c=mix(c,vec3f(mapped),.6*(1.-exp(-.29*(peak-mapped))));
 }
 var shown=pow(c,vec3f(.454545));
 if(styleId==3||styleId==4){
  // Grain belongs to the exposure. Adding fixed noise to linear black
  // made it brighter than the subject after display conversion.
  let level=sat(luminance(shown));
  let frame=floor(f.eye.w*24.);
  let grain=hash(floor(coord.xy)+vec2f(73.,137.)*frame)-.5;
  let strength=select(.011,.026,styleId==3);
  shown+=vec3f(grain*strength*smoothstep(.025,.36,level)*(1.-smoothstep(.8,1.,level)));
 }
 return vec4f(shown,1.);
}`;
