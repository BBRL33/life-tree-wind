'use strict';
const assert=require('node:assert/strict'),M=require('../dist/model.js'),D=require('../dist/diary.js'),EX=require('../dist/examples.js');
const last=EX.find(e=>e.id==='lasttrain'),scene=M.sceneOf(M.plant(last.plan));
assert.equal(scene.place,'city','the subway story occupies a city neighbourhood');
assert(!scene.set.some(p=>['city','window','wall','doorway'].includes(p.part)),'buildings own their windows');
assert.equal(M.settlementOf('I came home to my city apartment by train.'),'city','city context takes precedence over a train');
assert.equal(M.settlementOf('Low houses in a railway town beside a station platform.'),'town');
assert.equal(M.settlementOf('We train for the race in a meadow.'),'','training is not a railway');
const old=M.plant({scene:{place:'meadow',set:[{part:'city',at:'far'},{part:'window',at:'left'},{part:'bench',at:'right'}]}});
assert.equal(M.sceneOf(old).place,'city','legacy skyline props migrate to a coherent district');
assert.deepEqual(M.sceneOf(old).set,[{part:'bench',at:'right'}]);
old.scene.picture='A railway town with low houses on either side of the tracks.';
assert.equal(M.sceneOf(old).place,'town','legacy railway settings stay low-rise');
old.scene.placeBy='you';
const saved=M.validate(old);
assert.equal(M.sceneOf(saved).place,'meadow','manual place selection survives saving');
assert(!M.sceneOf(saved).set.some(p=>p.part==='city'),'a manual meadow never sprouts a skyline');
assert.equal(M.sceneOf(M.plant({scene:{place:'lake',picture:'A quiet lakeshore in autumn.'}})).place,'lake');
assert.equal(M.sceneOf(M.plant({scene:{place:'city',picture:'An old neighbourhood in Prague.'}})).architecture,'european');
assert.equal(M.sceneOf(M.validate(M.plant({scene:{place:'city',architecture:'contemporary',picture:'An old neighbourhood in Prague.'}}))).architecture,'contemporary');
assert.equal(M.sceneOf(M.plant({scene:{place:'desert',style:'dali',set:[{part:'window',at:'left'}]}})).set.length,1,'intentional dream scenery remains possible');
assert.equal(D.chooseScene('My apartment building is in the city. I take the subway home.').place,'city','offline reader chooses a whole urban place');
assert.equal(D.chooseScene('The railway town grew along the tracks. Our house was beside the village station.').place,'town');
console.log('PASS scene setting: urban and railway context, legacy migration, manual choices, architecture and natural scenes');

for(const [id,place] of Object.entries({echo:'cave',signal:'orbit',skyline:'rooftop',polar:'aurora',frames:'hill',falls:'waterfall'})){
 const story=EX.find(x=>x.id===id);
 assert.equal(D.story(story.text).plan.scene.place,place);
 assert(!story.text.toLowerCase().includes(M.PLACES[place].name.toLowerCase()),'the story leaves the visual interpretation unstated');
 const d=M.plant(story.plan);M.grow(d,story.entries,{node:null,port:0});
 const restored=M.validate(JSON.parse(JSON.stringify(d)));
 assert.equal(M.sceneOf(restored).place,place);
 assert.equal(restored.tree,story.plan.tree);
}
assert.equal(D.chooseScene('I planted a tree on top of a skyscraper in the city.').place,'rooftop');
assert.equal(D.chooseTree('We escaped the acid lagoon.').tree,'litmus');
assert.equal(M.sceneOf(M.plant({tree:'litmus'})).place,'waste');
for(const [place,tree,text] of [['reef','tideglass','I watched pine needles drift underwater on the coral reef.'],['volcano','ember','I saw a pine tree beside the volcanic fissure.'],['moon','alien','We went to the lunar colony.']]){
 assert.equal(D.chooseTree(text).tree,tree);
 assert.equal(M.plant({scene:{place},tree:'pine'}).tree,tree);
 assert.equal(M.plant({scene:{place},tree:'pine',treeBy:'you'}).tree,'pine');
 for(const e of EX.filter(e=>e.plan.scene.place===place)){
  assert.equal(e.plan.tree,tree);
  assert.equal(D.story(e.text).plan.tree,tree);
 }
}
for(const id of ['field-waste','waste-refinery'])assert.equal(EX.find(e=>e.id===id).plan.tree,'litmus');
assert.equal(D.chooseTree('A luminous alien tree grew in a cave.').tree,'alien');
assert.equal(D.chooseScene('A luminous alien tree grew in a cave.').place,'cave');
assert.equal(D.chooseScene('在楼顶种下一棵树。').place,'rooftop');
const ice=M.plant({scene:{place:'aurora'}});assert.equal(M.sceneOf(ice).sky,'night');
ice.scene.sky='clear';assert.equal(M.sceneOf(ice).sky,'clear');
const signal=M.plant({tree:'alien'});assert.equal(M.sceneOf(signal).place,'orbit');
for(const spelling of ['bonsai','bonzai']){
 const story=D.story(`I trained an old juniper ${spelling} inside my greenhouse.`);
 const restored=M.validate(JSON.parse(JSON.stringify(M.plant(story.plan))));
 assert.equal(restored.form,'bonsai');
 assert.equal(restored.tree,'juniper');
 assert.equal(M.sceneOf(restored).place,'greenhouse');
}
assert.equal(M.sceneOf(M.plant({tree:'alien',scene:{place:'cave',placeBy:'you'}})).place,'cave');
console.log('PASS special settings, curated scenes, offline inference and independent tree selection');

assert.deepEqual(Object.values(M.STYLES).map(o=>o.name),['Photo','Old photo','Realistic','Old tale','Anime']);
assert.deepEqual(Object.values(M.STAGES),['Young','Mature','Elder']);
assert.equal(M.sceneOf(M.plant({scene:{style:'classical'}})).style,'russian');
assert.equal(M.sceneOf(M.plant({scene:{style:'dali'}})).style,'real');
assert.equal(Object.keys(M.PLACES).length,54);
assert.deepEqual(Object.keys(M.PLACES).sort(),Object.values(M.DISTRICTS).flat().sort());
for(const place in M.PLACES){
 assert(M.canPlace(place,'flag'));
 assert(Object.keys(M.VARIANTS[place]).length>1);
 for(const variant in M.VARIANTS[place]){
  for(const p of M.variationSet(place,variant))assert(M.canPlace(place,p.part,variant),place+' '+p.part);
  const design=M.plant({scene:{place,variant,time:'night',weather:'mist'}});
  const s=M.sceneOf(M.validate(JSON.parse(JSON.stringify(design))));
  assert.equal(s.place,place);assert.equal(s.variant,variant);assert.equal(s.time,'night');assert.equal(s.weather,'mist');
 }
}
for(const [story,place,variant] of [
 ['A lonely road through a flat plain','liminal','highway'],['A suburban roundabout','liminal','suburbs'],
 ['I planted a tree in the Backrooms','liminal','backrooms'],['Forest campsite','forest','camp'],
 ['The old Wild West town','west','town'],['A cowboy rode across the open range','west','wild'],
 ['The acid waste refinery','waste','refinery'],['A flooded apocalyptic city','apocalypse','flood'],
 ['Our mineshaft','cave','mine'],['Chinese underground tomb','ruins','tomb'],
 ['Jungle ruins','ruins','jungle'],['A parking lot','city','parking'],['Cliffside waterfall','cliff','cascade']
]){
 assert.equal(D.chooseScene(story).place,place,story);
 assert.equal(M.variationFor(place,story),variant,story);
 assert.equal(M.sceneOf(M.plant({scene:D.chooseScene(story)})).variant,variant,story);
}
assert(M.weatherFor('desert','winter').includes('sandstorm'));
assert(!M.weatherFor('desert','winter').includes('snow'));
assert(M.weatherFor('aurora','summer').includes('snow'));
assert(!M.weatherFor('liminal','winter','backrooms').includes('snow'));
assert(!M.weatherFor('ruins','summer','tomb').includes('rain'));
const flag={part:'flag',at:'left',tone:'yellow'};
const campsite=M.plant({scene:{place:'forest',variant:'camp',customSet:true,set:[flag],time:'night',weather:'snow'}});
assert.deepEqual(M.sceneOf(M.validate(campsite)).set,[flag]);
console.log('PASS grouped settings, weather, presets and saved scene migration');

const snowyNight=M.sceneOf(M.plant({scene:D.chooseScene('Snow fell at night on the mountain.')}));
assert.equal(snowyNight.time,'night');
assert.equal(snowyNight.weather,'snow');
