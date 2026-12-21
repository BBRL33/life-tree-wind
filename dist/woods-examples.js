/* Ready-made woods, built from the example stories, so there is a grove to show before anyone has planted one. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./model.js'),require('./woods.js'),require('./examples.js'));
 else root.TreeWoodsExamples=factory(root.TreeModel,root.TreeWoods,root.TreeExamples);
})(typeof self!=='undefined'?self:this,function(M,W,EXAMPLES){
'use strict';
// Each grove names its example stories in playing order, then what connects one to the next.
const GROVES=[
 {id:'shores',title:'Two sides of the water',about:'A climb from the coral shelf into the woods and up the mountain.',key:'D',tempo:86,
  trees:['canopy','field-reef','field-mountain'],links:['Trust in the quiet','The long way home']},
 {id:'heights',title:'From roofs to stars',about:'An elevator to a rooftop garden, a sky lift and two flights beyond Earth.',key:'A',tempo:94,
  trees:['skyline','ink','signal','gravity'],links:['A view above the street','Further than we thought','A familiar light']},
 {id:'depths',title:'Below the streets',about:'Three passages into hidden places.',key:'F',tempo:80,
  trees:['echo','liminal-backrooms','ruins-tomb'],links:['The last light','Voices through stone']},
 {id:'table',title:'Around one table',about:'Four stories about food and who it is made for.',key:'F',tempo:84,
  trees:['peel','kitchens','courtyard-detail','tea-detail'],links:['A recipe nobody wrote down','Cooking for someone at home','A place kept at the table']},
 {id:'generations',title:'Grandparents and grandchildren',about:'Four families, and what one generation hands to the next.',key:'G',tempo:76,
  trees:['names','field-mountain','karst-detail','hoodoos-original'],links:['A grandparent’s memory','Words between generations','What a family keeps quiet']},
 {id:'players',title:'People who play together',about:'Four musicians who find their part beside someone else.',key:'D',tempo:96,
  trees:['lasttrain','falls','town-original','field-canyon'],links:['Hearing a familiar sound','A band nobody planned','A voice that joins in']}
];
function design(id){
 const ex=EXAMPLES.find(e=>e.id===id);if(!ex)throw Error('This example is unavailable.');
 const tree=M.plant(ex.plan);M.grow(tree,ex.entries,{node:null,port:0});
 if(!tree.title||tree.title==='My life tree')tree.title=ex.name;
 return M.validate(tree);
}
function build(id){
 const grove=GROVES.find(g=>g.id===id);if(!grove)throw Error('These example woods are unavailable.');
 let woods={...W.empty(),title:grove.title,key:grove.key,tempo:grove.tempo};
 for(const tree of grove.trees)woods=W.add(woods,design(tree));
 grove.links.forEach((meaning,i)=>{woods=W.connect(woods,woods.trees[i].id,woods.trees[i+1].id,meaning);});
 return woods;
}
return {list:GROVES.map(({id,title,about})=>({id,title,about})),build};
});
