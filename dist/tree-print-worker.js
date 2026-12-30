'use strict';
importScripts('music.js?v=110','narrative.js?v=110','model.js?v=110','mesh.js?v=110','tree-print.js?v=110');
importScripts('fabrication.js?v=110','part-bank.js?v=110');
self.onmessage=async({data})=>{
 try{
  const bytes=await PartBank.exportKit(data.plates,data.format);
  self.postMessage({bytes},[bytes.buffer||bytes]);
 }catch(e){self.postMessage({error:e.message});}
};
