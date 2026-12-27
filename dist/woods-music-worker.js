'use strict';
importScripts('music.js?v=104','narrative.js?v=104','model.js?v=104','woods.js?v=104','woods-music.js?v=104');
self.onmessage=({data})=>{
 try{
  const item=WoodsMusic.compose(data.woods,data.start);
  self.postMessage({item},[item.midi.buffer]);
 }catch(e){self.postMessage({error:e.message});}
};
