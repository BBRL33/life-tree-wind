(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const say=text=>{$('status').textContent=text;};
 const id=new URLSearchParams(location.search).get('tree');
 async function prepare(){
  if(!id){
   $('help').hidden=false;
   say('To make a card, open Residents’ trees from the studio menu and choose a saved tree.');
   return;
  }
  const path='/api/trees/'+encodeURIComponent(id);
  try{
   const response=await fetch(path);
   if(!response.ok)throw Error();
   const tree=await response.json();
   const href=tree.link||location.origin+'/?tree='+encodeURIComponent(id);
   $('link').textContent=$('link').href=$('openTree').href=href;
   $('title').textContent=tree.design.title||'Your tree';
   document.querySelector('.keepsake').classList.toggle('long-copy',$('title').textContent.length>38||(tree.name||'').length>34);
   if(tree.name){
    $('nameOption').hidden=$('dedication').hidden=false;
    $('dedication').textContent='For '+tree.name;
    $('showName').onchange=e=>{$('dedication').hidden=!e.target.checked;};
   }
   window.DodonaArt($('illustration'),tree.design);
   $('copyLink').onclick=async()=>{
    try{await navigator.clipboard.writeText(href);say('Tree link copied.');}
    catch{
     const range=document.createRange();range.selectNodeContents($('link'));
     const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
     say('The link is selected. Use Copy to save it.');
    }
   };
   $('printCard').onclick=()=>window.print();
   $('qr').onload=()=>{$('printCard').disabled=false;say('Your card is ready.');};
   $('qr').onerror=()=>say('The QR code couldn’t load. You can still copy the tree link or reload to try again.');
   $('qr').src=path+'/qr.svg';
   $('preview').hidden=false;
  }catch{
   say('This tree couldn’t be opened. Check the link or ask for a new card.');
   $('help').hidden=false;
  }
 }
 prepare();
})();
