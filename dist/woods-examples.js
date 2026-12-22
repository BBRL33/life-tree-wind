/* Ready-made woods, built from the example stories, so there is a grove to show before anyone has planted one. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./model.js'),require('./woods.js'),require('./examples.js'));
 else root.TreeWoodsExamples=factory(root.TreeModel,root.TreeWoods,()=>root.TreeExamples);
})(typeof self!=='undefined'?self:this,function(M,W,EXAMPLES){
'use strict';
// Each grove names its example stories in playing order, then what connects one to the next.
const GROVES=[
 {id:'shores',loop:'The rising tide',title:'Two sides of the water',about:'A climb from the coral shelf into the woods and up the mountain.',key:'D',tempo:86,
  trees:['canopy','field-reef','field-mountain'],links:['Trust in the quiet','The long way home']},
 {id:'heights',size:'expansive',shape:'arc',title:'From roofs to stars',about:'An elevator to a rooftop garden, a sky lift and two flights beyond Earth.',key:'A',tempo:94,
  trees:['skyline','ink','signal','gravity'],links:['A view above the street','Further than we thought','A familiar light']},
 {id:'depths',shape:'bend',title:'Below the streets',about:'Descend a crystal stair, open a door into the Backrooms and explore a buried tomb.',key:'F',tempo:80,
  trees:['echo','liminal-backrooms','ruins-tomb'],links:['The last light','Voices through stone']},
 {id:'table',size:'spacious',loop:'Pass it on',title:'Around one table',about:'Four stories about food and who it is made for.',key:'F',tempo:84,
  trees:['peel','kitchens','courtyard-detail','tea-detail'],links:['A recipe nobody wrote down','Cooking for someone at home','A place kept at the table']},
 {id:'generations',shape:'ridge',size:'spacious',title:'Grandparents and grandchildren',about:'Four families, and what one generation hands to the next.',key:'G',tempo:76,
  trees:['names','field-mountain','karst-detail','hoodoos-original'],links:['A grandparent’s memory','Words between generations','What a family keeps quiet']},
 {id:'players',size:'spacious',shape:'arc',title:'People who play together',about:'Four musicians who find their part beside someone else.',key:'D',tempo:96,
  trees:['lasttrain','falls','town-original','field-canyon'],links:['Hearing a familiar sound','A band nobody planned','A voice that joins in']},
 {id:'crossings',title:'The night service',about:'Trace a late train through a platform café, the roadside and a rooftop garden.',key:'G',tempo:96,
  trees:['field-town','city-roadside','rooftop-detail'],links:['Tickets for two','Above the station'],size:'spacious',loop:'Home before dawn'},
 {id:'redrock',title:'Where the trail bends',about:'A desert ride past a frontier town, wind-carved arches and the rim of a canyon.',key:'E',tempo:84,
  trees:['west-town','field-dunes','field-arch','canyon-original'],links:['Water for the horses','Wind across sandstone','The narrow ledge'],size:'expansive',shape:'ridge'},
 {id:'drift',title:'Icebound',about:'Follow the northern lights from a fjord across the ice to a hidden cavern.',key:'F',tempo:70,
  trees:['polar','fjord-original','tunnel','cave-ice'],links:['A long midnight','Across the blue','Still water'],shape:'arc'},
 {id:'caldera',title:'After the fire',about:'A mine, a volcanic crater and the last refinery on the edge of the waste.',key:'D',tempo:104,
  trees:['cave-mine','kiln','waste-refinery'],links:['Below the ash','The old pipeline'],shape:'bend',size:'expansive'},
 {id:'harvest',title:'A year of Sundays',about:'A winding path through the vineyard, rice terraces, tea fields and greenhouse.',key:'C',tempo:80,
  trees:['press','kites','cups','wire'],links:['Autumn hands','Making time','Under glass'],shape:'ridge'},
 {id:'coast',title:'Lights along the shore',about:'Find the lighthouse across the sea stacks, atoll and coral shelf.',key:'A',tempo:88,
  trees:['lighthouse','field-stacks','drift','reef-original'],links:['A light in fog','Safe anchorage','Below the waves'],loop:'The beacon',size:'expansive'},
 {id:'launch',title:'A second sky',about:'Walk from a lunar basin into a field of floating crystals under one sky.',key:'D',tempo:92,
  trees:['moon-detail','signal','orbit-detail'],links:['Across the basin','Unfamiliar constellations'],size:'spacious',shape:'bend'},
 {id:'skyline-path',title:'Above the avenue',about:'Cross a lit footbridge from a high garden to a rooftop table for one.',key:'F',tempo:88,
  trees:['skyline','rooftop-detail'],links:['An evening invitation'],shape:'pair'},
 {id:'cableway',title:'The last gondola',about:'Glide between two islands above the clouds. Press E or tap to take the wooden zipline handle.',key:'C',tempo:98,
  trees:['ink','skyland-detail'],links:['Room for one more'],size:'expansive',shape:'pair'},
 {id:'galleries',title:'Beyond the lanterns',about:'Follow the lamps through crystal, limestone and ice to an old mine.',key:'D',tempo:74,
  trees:['echo','cave-limestone','cave-ice','cave-mine'],links:['Resonance','Stillness','The last shift'],shape:'arc'},
 {id:'shoal',title:'Between the reefs',about:'Follow the fish across the seabed between two coral gardens.',key:'G',tempo:69,
  trees:['field-reef','reef-original'],links:['Two quiet voices'],size:'spacious',shape:'pair'}
];
const shapes={
 pair:[[-.61,0],[.61,0]],
 bend:[[-1.08,.55],[0,-.48],[1.18,.12]],
 arc:[[-1.65,.62],[-.62,-.47],[.62,-.55],[1.49,.48]],
 ridge:[[-1.65,-.65],[-.6,.26],[.57,-.48],[1.28,.67]]
};
function design(id){
 const ex=(typeof EXAMPLES==='function'?EXAMPLES():EXAMPLES).find(e=>e.id===id);if(!ex)throw Error('This example is unavailable.');
 const tree=M.plant(ex.plan);M.grow(tree,ex.entries,{node:null,port:0});
 if(!tree.title||tree.title==='My life tree')tree.title=ex.name;
 return M.validate(tree);
}
function build(id){
 const grove=GROVES.find(g=>g.id===id);if(!grove)throw Error('These example woods are unavailable.');
 let woods={...W.empty(),title:grove.title,key:grove.key,tempo:grove.tempo};
 for(const tree of grove.trees)woods=W.add(woods,design(tree));
 grove.links.forEach((meaning,i)=>{woods=W.connect(woods,woods.trees[i].id,woods.trees[i+1].id,meaning);});
 if(grove.loop)woods=W.connect(woods,woods.trees.at(-1).id,woods.trees[0].id,grove.loop);
 woods.size=grove.size||'standard';
 const shape=shapes[grove.shape];
 return shape?W.position(woods,shape.map(([x,y])=>({x,y}))):woods;
}
// Compare the full grove so even a saved example from a previous
// session is recognized, while edits under the same title stay protected.
function isExample(woods){
 const example=GROVES.find(g=>g.title===woods.title);
 return !!example&&JSON.stringify(woods)===JSON.stringify(build(example.id));
}
return {isExample,list:GROVES.map(({id,title,about,trees,size='standard'})=>({id,title,about,trees,size})),build};
});
