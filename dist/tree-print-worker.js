'use strict';
importScripts('music.js?v=103','narrative.js?v=103','model.js?v=103','mesh.js?v=103','tree-print.js?v=103');
let model;
self.onmessage=async({data})=>{
 try{
  if(data.design){
   model=TreeSculpture.build(data.design);
   // Retain one copy for exports so the preview never has to send its
   // GPU buffers back or re-run procedural growth when a file is requested.
   self.postMessage({model});
  }else{
   const bytes=await TreeSculpture.exportFile(model,data,(i,total)=>self.postMessage({progress:[i,total]}));
   self.postMessage({bytes,format:data.format},[bytes.buffer||bytes]);
  }
 }catch(e){self.postMessage({error:e.message});}
};
