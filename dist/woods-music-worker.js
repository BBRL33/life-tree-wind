'use strict';
importScripts('music.js?v=109','narrative.js?v=109','model.js?v=109','woods.js?v=109','woods-music.js?v=109');
self.onmessage=({data})=>{
 try{
  const item=WoodsMusic.compose(data.woods,data.start);
  self.postMessage({item},[item.midi.buffer]);
 }catch(e){self.postMessage({error:e.message});}
};
