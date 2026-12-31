'use strict';
importScripts('music.js?v=112','narrative.js?v=112','model.js?v=112','woods.js?v=112','woods-music.js?v=112');
self.onmessage=({data})=>{
 try{
  const item=WoodsMusic.compose(data.woods,data.start);
  self.postMessage({item},[item.midi.buffer]);
 }catch(e){self.postMessage({error:e.message});}
};
