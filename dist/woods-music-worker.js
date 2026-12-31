'use strict';
importScripts('music.js?v=111','narrative.js?v=111','model.js?v=111','woods.js?v=111','woods-music.js?v=111');
self.onmessage=({data})=>{
 try{
  const item=WoodsMusic.compose(data.woods,data.start);
  self.postMessage({item},[item.midi.buffer]);
 }catch(e){self.postMessage({error:e.message});}
};
