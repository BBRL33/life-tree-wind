'use strict';
importScripts('music.js?v=90','narrative.js?v=90','model.js?v=90','mesh.js?v=90','print-kit.js?v=90');
self.onmessage=({data})=>{
 try{
  const parts=PrintKit.parts(data);
  for(const [i,part] of parts.entries()){
   const mesh=PrintKit.sample(part);
   self.postMessage({...mesh,index:i+1,total:parts.length},[mesh.points.buffer,mesh.indices.buffer]);
  }
 }catch(error){self.postMessage({error:error.message});}
};
