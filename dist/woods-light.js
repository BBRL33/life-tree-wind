import * as T from 'three';
import {presets} from './graphics.js?v=101';

const {lerp,smoothstep}=T.MathUtils;
const C=T.Color,V=T.Vector3;
const prefKey='life-tree.graphics.1';
export function woodsQuality(){
 let name;
 try{name=JSON.parse(localStorage.getItem(prefKey))?.quality;}catch{}
 return presets[name]||presets[matchMedia('(max-width: 820px)').matches?'medium':'high'];
}
export function qualityControl(settings,studio,change){
 if(!settings)return;
 const label=document.createElement('label'),select=document.createElement('select');
 label.className='look-setting woods-quality';
 label.append('Render quality',select);
 for(const key of ['auto',...Object.keys(presets)])select.add(new Option(key[0].toUpperCase()+key.slice(1),key));
 let prefs={};
 try{prefs=JSON.parse(localStorage.getItem(prefKey))||{};}catch{}
 select.value=Object.hasOwn(presets,prefs.quality)?prefs.quality:'auto';
 settings.querySelector('.look-setting')?.before(label);
 select.onchange=()=>{
  prefs.quality=select.value;
  try{localStorage.setItem(prefKey,JSON.stringify(prefs));}catch{}
  studio.configure(presets[prefs.quality]||woodsQuality());change();
 };
}

// Mix light in linear colour space. A distant view has one sun across
// the whole landscape. Walk and close orbit pick up local weather.
export function atmosphere(studio,field,seats,hemi){
 const {scene,camera,controls,sun,rim}=studio;
 const air=new C(),sky=new C(),light=new C(),fill=new C(),dir=new V(),eye=new V();
 const blue=new C('#12667a'),spaceTint=new C('#2c2959'),snow=new C('#d2e9ff');
 const target=new V(),focus=new V(),right=new V(),up=new V(),axis=new V(0,1,0);
 const shadow=sun.shadow,sc=shadow.camera;
 const local=seats.map(s=>{
  const c=s.climate,p=s.palette;
  return {seat:s,light:new C(c.light),fill:new C(p.night?'#a2b1da':c.amb||'#fff9ef'),
   air:new C(c.horizon),sky:new C(c.top),dir:new V(...c.dir).normalize(),
   night:+p.night,dim:c.dim,cloud:c.cloud,hemi:c.hemi,sun:c.sunI,
   damp:c.fall==='rain'?1:s.setting.weather==='mist'?.4:0};
 });
 const terrestrial=seats.some(s=>s.stop?.kind!=='ship'&&!s.room);
 const uniformStyle=seats.every(t=>t.setting.style===seats[0].setting.style);
 const styles={real:1};
 let first=true,night=0,cloud=0;
 function update({walking,dt,motion,time,dive,space,area,range,focused}){
  const dist=walking?0:camera.position.distanceTo(controls.target);
  const near=walking||focused?1:1-smoothstep(dist,9,Math.min(36,Math.max(19,range*.86)));
  const mix=first||!motion?1:1-Math.exp(-dt*3.4);
  eye.copy(walking?camera.position:controls.target);
  air.setScalar(0);light.setScalar(0);sky.setScalar(0);fill.setScalar(0);dir.setScalar(0);
  let total=0,weight=0,key=0,bounce=0,shade=0,dark=0,haze=0;
  const wanted=Object.create(null);
  // The camera passes the doorway continuously. Sample the same mix of
  // exterior and interior on both sides of the portal plane, even on
  // reduced motion or after a slow frame.
  const portal=walking&&area?.stop?.below?area.stop:null;
  const threshold=portal&&Math.abs(eye.x-portal.x)<1.55&&Math.abs(eye.z-portal.z)<1.8;
  const room=threshold?portal.seat:field.below;
  const depth=threshold?smoothstep(portal.z-eye.z,-1.8,1.8):+!!field.below;
  let subject=seats[0],wooded=0,frost=0;
  for(const c of local){
   const s=c.seat,d2=(eye.x-s.x)**2+(eye.z-s.z)**2;
   const remote=s.stop?.kind==='ship'?space:s.room?0:1;
   const share=terrestrial?remote:1;
   const surface=share*lerp(1/seats.length,1/(1+d2/(52*(field.scale||1)**2))**2,near);
   const w=lerp(surface,+(s===room),depth);
   const name=s.setting.style||'real';
   wanted[name]=(wanted[name]||0)+w;
   if(s.palette.trees)wooded+=w;
   if(s.palette.ice)frost+=w;
   if(w>weight){weight=w;subject=s;}
   total+=w;dir.addScaledVector(c.dir,w);
   for(const [out,col] of [[air,c.air],[light,c.light],[sky,c.sky],[fill,c.fill]]){out.r+=col.r*w;out.g+=col.g*w;out.b+=col.b*w;}
   shade+=w*c.cloud;dark+=w*c.night;key+=w*c.sun;bounce+=w*c.hemi;haze+=w*c.damp;
  }
  const selected=area||focused;
  if(selected&&(!terrestrial||selected.stop?.kind!=='ship'&& !selected.room||space>.5||field.below))subject=selected;
  const amount=uniformStyle?1:smoothstep(near,.15,.97);
  wanted.real??=0;
  for(const [k,w] of Object.entries(wanted)){
   const value=w/total*amount+(k==='real'?1-amount:0);
   styles[k]=lerp(styles[k]||0,value,mix);
  }
  for(const c of [air,light,sky,fill])c.multiplyScalar(1/total);
  dir.y=Math.max(.52*total,dir.y);dir.normalize();
  const indoor=field.indoor?1:depth*near;
  night=lerp(night,Math.max(dark/total,space),mix);
  cloud=lerp(cloud,shade/total,mix);
  const chamber=(field.indoor||!!room)&&subject.setting.variant==='backrooms';
  if(indoor){
   air.lerp(new C(chamber?'#c4ac68':'#575771'),indoor);
   fill.lerp(new C(chamber?'#fff4cc':'#b7b9ed'),indoor);
  }
  sky.lerp(spaceTint,space);air.lerp(blue,dive).lerp(spaceTint,space);
  field.mist.lerp(air,mix);field.top.lerp(sky,mix);field.skyAt(near>.48?subject:null,mix);
  scene.fog.color.copy(field.mist);
  const fog=lerp(.55/(range+16),.019+.026*haze/total,near);
  scene.fog.density=lerp(fog,field.realm==='reef'?lerp(.43/(range+16),.081,near):.128,dive)+space*(field.realm==='space'?lerp(.001,.014,near):.054);
  scene.environmentIntensity=lerp(.32,.11,night);
  hemi.color.lerp(fill.lerp(blue,dive*.51).lerp(spaceTint,space*.61),mix);
  hemi.groundColor.set('#859075').lerp(snow,frost/total*near*.69).lerp(spaceTint,night*.78);
  hemi.intensity=lerp(hemi.intensity,lerp(Math.max(.86,bounce/total),chamber?1.9:.93,indoor),mix);
  rim.intensity=night*1.13+dive*.41;
  sun.color.lerp(light.lerp(snow,dive*.8),mix);
  sun.intensity=lerp(sun.intensity,lerp(lerp(Math.max(.69,key/total),2.3,dive),chamber?.74:1.86,indoor),mix);
  shadow.intensity=window.DodonaUI.shadowStrength();
  // Snap the shadow projection in light space so walking doesn't make
  // details crawl across rocks or leaf edges.
  const radius=window.DodonaUI.shadowDistance()||lerp(field.reach,walking?14:17,near);
  const texel=2*radius/shadow.mapSize.width;
  focus.copy(field.center).lerp(eye,near);
  right.crossVectors(axis,dir).normalize();up.crossVectors(dir,right);
  target.copy(focus);
  for(const v of [right,up]){
   const s=focus.dot(v);target.addScaledVector(v,Math.round(s/texel)*texel-s);
  }
  sun.target.position.copy(target);sun.position.copy(target).addScaledVector(dir,2*radius+29);
  Object.assign(sc,{left:-radius,right:radius,top:radius,bottom:-radius,near:.4,far:4*radius+62});
  sc.updateProjectionMatrix();
  first=false;
  const style=uniformStyle||near>.76?subject.setting.style:'real';
  const strength=(1.02+.35*wooded/total)*(1-.74*cloud)*(1-.88*night)*(1-indoor);
  return {style:style||'real',styles,rays:lerp(strength,dive>0?1.05:0,Math.max(dive,space)),night,shaft:chamber?0:indoor*(subject.setting.variant==='mine'?.21:.92),
   base:dive>0?-14:subject.floor,origin:subject,dive,time,motion};
 }
 return update;
}
