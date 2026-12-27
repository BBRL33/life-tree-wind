'use strict';
importScripts('music.js?v=106','narrative.js?v=106','model.js?v=106','woods.js?v=106','woods-music.js?v=106');
self.onmessage=({data})=>{
 try{
  const item=WoodsMusic.compose(data.woods,data.start);
  self.postMessage({item},[item.midi.buffer]);
 }catch(e){self.postMessage({error:e.message});}
};
