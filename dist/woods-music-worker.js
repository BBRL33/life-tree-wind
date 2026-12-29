'use strict';
importScripts('music.js?v=108','narrative.js?v=108','model.js?v=108','woods.js?v=108','woods-music.js?v=108');
self.onmessage=({data})=>{
 try{
  const item=WoodsMusic.compose(data.woods,data.start);
  self.postMessage({item},[item.midi.buffer]);
 }catch(e){self.postMessage({error:e.message});}
};
