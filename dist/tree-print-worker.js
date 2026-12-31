'use strict';
importScripts('music.js?v=111','narrative.js?v=111','model.js?v=111','mesh.js?v=111','tree-print.js?v=111');
importScripts('fabrication.js?v=111','part-bank.js?v=111');
self.onmessage=async({data})=>{
 try{
  const bytes=await PartBank.exportKit(data.plates,data.format);
  self.postMessage({bytes},[bytes.buffer||bytes]);
 }catch(e){self.postMessage({error:e.message});}
};
