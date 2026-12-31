'use strict';
importScripts('music.js?v=113','narrative.js?v=113','model.js?v=113','woods.js?v=113','woods-music.js?v=113');
self.onmessage=({data})=>{
 try{
  const item=WoodsMusic.compose(data.woods,data.start);
  self.postMessage({item},[item.midi.buffer]);
 }catch(e){self.postMessage({error:e.message});}
};
