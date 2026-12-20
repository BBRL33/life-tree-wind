/* Assembled coordinates in millimetres. Use the exporter's solids before
   the split, bed rotation and translation into positive slicer coordinates. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./model'),require('./mesh'));
 else root.PrintKit=factory(root.TreeModel,root.TreeMesh);
})(typeof self!=='undefined'?self:this,function(M,G){
'use strict';
const plus=(p,v,k)=>p.map((x,i)=>x+v[i]*k);
const cross=(a,b)=>a.map((_,i)=>a[(i+1)%3]*b[(i+2)%3]-a[(i+2)%3]*b[(i+1)%3]);
function basis(origin,angle){
 const c=Math.cos(angle),s=Math.sin(angle);
 return {at:[origin.x,origin.y,0],x:[c,s,0],y:[-s,c,0],z:[0,0,1]};
}
function windowPoint(item,d){
 const {point,angle}=item.outputs[0],frame=basis(point,angle);
 return plus(plus(frame.at,frame.y,-10),frame.z,d.print.bore/2+d.print.wall);
}
function gateAt(mode,t,index,count){
 if(mode==='off')return {gate:1,onset:false};
 return M.valveGate(t-(mode==='cascade'?index*M.VALVE_PERIOD/count:0));
}
// One calculation for the on-screen markers, the status list and Web Audio.
// The direction is in the front elevation of the print, independent of camera.
function response(d,item,t,wind,index,count,flaps){
 const valve=gateAt(flaps?'off':d.valve,t,index,count);
 const gate=flaps?flaps.get(item.node.id)??1:valve.gate;
 const angle=item.outputs[0].angle+wind.gust*.25*Math.sin(t*.4);
 const capture=.15+.85*Math.max(0,Math.cos(wind.angle-angle))**1.7;
 const incoming=wind.speed*capture*(.9+.1*Math.sin(t*1.6+item.distance));
 const miniature=M.scaleOf(d)<1,local=miniature?0:incoming*gate;
 const level=M.clamp((local-1.5)/4,0,1);
 const status=miniature?'Display scale':wind.speed<.1?'Still air':incoming<=1.5?'Weak airflow':
  gate<.02?'Valve closed':level>0?'Sounding':'Valve restricted';
 return {status,level,local,gate,incoming,onset:valve.onset,hz:M.resonance(item,d)};
}
function parts(d,layout=M.layout(d)){
 const p={...d.print,gap:d.print.clearance/M.scaleOf(d)},batch=new Map(),depth=new Map();
 const forward=[0,0,1],up=[0,1,0],left=[-1,0,0];
 // Group identical components, especially the two sprays per leaf clip.
 function add(name,kind,field,step,id,at,x,y){
  if(!batch.has(name))batch.set(name,{name,kind,field,step,poses:[]});
  batch.get(name).poses.push({id,at,x,y,z:cross(x,y)});
 }
 if(!layout.size)return [];
 add('base','base',G.baseField(p),1.8,null,[0,-20,0],left,forward);
 function pipe(frame,id,kind,field,key){
  const {at,x,y,z}=frame;
  add(key,kind,field,Math.min(1.65,p.wall*.82),id,plus(at,z,-field.bounds.height/2),x,y);
 }
 function clampAt(frame,id,joint,spray,turn){
  const {at,x,y,z}=frame,J=joint.radius,S=M.SPRAY;
  const ring=spray?G.leafClipField(J,p.gap):G.clipField(J);
  const radial=a=>x.map((v,i)=>v*Math.cos(a)-z[i]*Math.sin(a));
  const centre=plus(at,y,-M.SPIGOT+.4);
  add((spray?'leaf-clip-':'clip-')+joint.name,'clip',ring,.88,id,
   plus(centre,y,-S.CLIP_H/2),radial(turn),radial(turn+Math.PI/2));
  if(!spray)return;
  for(const sign of [-1,1]){
   const axis=radial(turn+sign*S.BOSS_ANGLE*Math.PI/180);
   const shoulder=plus(plus(centre,y,S.CLIP_H/2),axis,ring.slot.r0+p.gap/2);
   const field=batch.get(spray.name)?.field||G.sprayField(M.spray(spray));
   add(spray.name,'spray',field,.95,id,plus(shoulder,cross(axis,y),-S.T/2),axis,y);
  }
 }
 for(const item of layout.values()){
  const n=item.node,g=M.girth(d,n,p,layout),frame=basis(item.origin,item.angle);
  const order=(depth.get(n.parent)??-1)+1;
  depth.set(n.id,order);
  pipe(frame,n.id,n.type==='leaf'?'voice':'pipe',G.field(n,p,g),'block-'+n.id);
  if(n.parent)clampAt(frame,n.id,M.joints(n,p,g).inlet,p.foliage!==false&&M.sprayKind(d,n),order*Math.PI/2);
 }
 for(const {node,port} of M.freePorts(d)){
  const item=layout.get(node),out=item.outputs[port],frame=basis(out.point,out.angle);
  const joint=M.joints(item.node,p,M.girth(d,item.node,p,layout)).outlets[port];
  pipe(frame,node,'cap',G.capField(joint.radius,p),'cap-'+joint.name);
  clampAt(frame,node,joint,null,0);
 }
 return [...batch.values()];
}
function sample({kind,field,step,poses}){
 const m=G.mesh(field,step,true);
 const points=new Float32Array(m.vertices.length*3),indices=new Uint32Array(m.triangles.length*3);
 m.vertices.forEach((v,i)=>points.set(v,3*i));
 m.triangles.forEach((v,i)=>indices.set(v,3*i));
 return {kind,points,indices,poses};
}
return {parts,sample,response,windowPoint,gateAt};
});
