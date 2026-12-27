'use strict';
importScripts('music.js?v=105','narrative.js?v=105','model.js?v=105','woods.js?v=105','woods-music.js?v=105');
self.onmessage=({data})=>{
 try{
  const item=WoodsMusic.compose(data.woods,data.start);
  self.postMessage({item},[item.midi.buffer]);
 }catch(e){self.postMessage({error:e.message});}
};
