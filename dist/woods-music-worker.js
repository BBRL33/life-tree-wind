'use strict';
importScripts('music.js?v=110','narrative.js?v=110','model.js?v=110','woods.js?v=110','woods-music.js?v=110');
self.onmessage=({data})=>{
 try{
  const item=WoodsMusic.compose(data.woods,data.start);
  self.postMessage({item},[item.midi.buffer]);
 }catch(e){self.postMessage({error:e.message});}
};
