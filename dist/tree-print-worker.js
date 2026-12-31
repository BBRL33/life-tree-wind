'use strict';
importScripts('music.js?v=113','narrative.js?v=113','model.js?v=113','mesh.js?v=113','tree-print.js?v=113');
importScripts('fabrication.js?v=113','part-bank.js?v=113');
self.onmessage=async({data})=>{
 try{
  const bytes=await PartBank.exportKit(data.plates,data.format);
  self.postMessage({bytes},[bytes.buffer||bytes]);
 }catch(e){self.postMessage({error:e.message});}
};
