'use strict';
const assert=require('node:assert/strict');
const {inflateRawSync}=require('node:zlib');
// Audit the triangle soup independently of the implicit surface builder.
function audit({points,indices}){
 const edges=new Map(),count=points.length/3,parents=new Int32Array(count).fill(-1);
 function find(i){while(parents[i]!=i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
 let volume=0,bad=0,flat=0;
 for(let i=0;i<indices.length;i+=3){
  for(let k=0;k<3;k++){
   const a=indices[i+k],b=indices[i+((k+1)%3)],id=Math.min(a,b)*count+Math.max(a,b);
   if(parents[a]<0)parents[a]=a;if(parents[b]<0)parents[b]=b;
   parents[find(a)]=find(b);
   if(edges.has(id)){if(edges.get(id)!==b)bad++;edges.delete(id)}else edges.set(id,a);
  }
  const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3,x=points[a],y=points[a+1],z=points[a+2],u=points[b]-x,v=points[b+1]-y,w=points[b+2]-z,l=points[c]-x,j=points[c+1]-y,h=points[c+2]-z;
  const dx=v*h-w*j,dy=w*l-u*h,dz=u*j-v*l;
  if(Math.max(z,z+w,z+h)<.0001)flat+=Math.abs(dz)*.5;
  volume+=(x*dx+y*dy+z*dz)/6;
  if(!(dx*dx+dy*dy+dz*dz>0))bad++;
 }
 let components=0;for(let i=0;i<count;i++)if(parents[i]===i)components++;
 assert.equal(bad,0,'triangle degeneracy or inconsistent winding');
 assert.equal(edges.size,0,'open edges');
 assert(volume>0,'volume must be positive');
 return {components,volume,flat};
}
function unzip(bytes){
 const data=Buffer.from(bytes),entries=new Map();
 for(let at=0;data.readUInt32LE(at)===0x04034b50;){
  const name=data.toString('utf8',at+30,at+30+data.readUInt16LE(at+26));
  const start=at+30+data.readUInt16LE(at+26)+data.readUInt16LE(at+28);
  const end=start+data.readUInt32LE(at+18),chunk=data.subarray(start,end);
  const raw=data.readUInt16LE(at+8)===8?inflateRawSync(chunk):chunk;
  assert.equal(raw.length,data.readUInt32LE(at+22));
  entries.set(name,raw);at=end;
 }
 return entries;
}
// Cast a horizontal ray through the actual triangles of a key or socket.
function rayX({points:p,indices:g},[x,y],z){
 let distance=Infinity;
 for(let i=0;i<g.length;i+=3){
  const a=g[i]*3,b=g[i+1]*3,c=g[i+2]*3;
  const u=p[b+1]-p[a+1],v=p[b+2]-p[a+2],s=p[c+1]-p[a+1],t=p[c+2]-p[a+2];
  const det=u*t-v*s;
  if(!det)continue;
  const f=((y-p[a+1])*t-(z-p[a+2])*s)/det,h=((z-p[a+2])*u-(y-p[a+1])*v)/det;
  if(f<0||h<0||f+h>1)continue;
  const dx=p[a]+f*(p[b]-p[a])+h*(p[c]-p[a])-x;
  if(dx>0)distance=Math.min(distance,dx);
 }
 return distance;
}
module.exports={audit,unzip,rayX};
