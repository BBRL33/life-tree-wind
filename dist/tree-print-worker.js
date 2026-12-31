'use strict';
importScripts('music.js?v=112','narrative.js?v=112','model.js?v=112','mesh.js?v=112','tree-print.js?v=112');
importScripts('fabrication.js?v=112','part-bank.js?v=112');
self.onmessage=async({data})=>{
 try{
  const bytes=await PartBank.exportKit(data.plates,data.format);
  self.postMessage({bytes},[bytes.buffer||bytes]);
 }catch(e){self.postMessage({error:e.message});}
};
