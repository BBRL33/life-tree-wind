'use strict';
importScripts('music.js?v=96','narrative.js?v=96','model.js?v=96','mesh.js?v=96','print-kit.js?v=96');
self.onmessage=({data})=>{
 try{
  const parts=PrintKit.parts(data);
  for(const [i,part] of parts.entries()){
   const mesh=PrintKit.sample(part);
   self.postMessage({...mesh,index:i+1,total:parts.length},[mesh.points.buffer,mesh.indices.buffer]);
  }
 }catch(error){self.postMessage({error:error.message});}
};
