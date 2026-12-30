'use strict';
importScripts('music.js?v=109','narrative.js?v=109','model.js?v=109','mesh.js?v=109','tree-print.js?v=109');
let model;
self.onmessage=async({data})=>{
 try{
  if(data.design){
   model=TreeSculpture.build(data.design);
   // Retain one copy for exports so the preview never has to send its
   // GPU buffers back or re-run procedural growth when a file is requested.
   self.postMessage({model});
  }else{
   if(data.plates)importScripts('fabrication.js?v=109','part-bank.js?v=109');
   const bytes=data.plates?await PartBank.exportKit(data.plates,data.format):await TreeSculpture.exportFile(model,data,(i,total)=>self.postMessage({progress:[i,total]}));
   self.postMessage({bytes,format:data.format},[bytes.buffer||bytes]);
  }
 }catch(e){self.postMessage({error:e.message});}
};
