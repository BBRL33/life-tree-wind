'use strict';
importScripts('music.js?v=107','narrative.js?v=107','model.js?v=107','woods.js?v=107','woods-music.js?v=107');
self.onmessage=({data})=>{
 try{
  const item=WoodsMusic.compose(data.woods,data.start);
  self.postMessage({item},[item.midi.buffer]);
 }catch(e){self.postMessage({error:e.message});}
};
