'use strict';
/* Sixty well-known short stories, each retold in a few sentences (tiny) and in a few hundred words (full), with the reading an AI reader
   gave of each (saved, so this test calls no service). Every one must grow a tree whose limbs keep clear of each other and fit a print bed,
   and music that follows the story in order with a handful of voices and few clashes. The offline reader is run live on the same texts.
   tools/story-lab.cjs makes the measurements (its usage is at the top of that file). */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const D=require('../dist/diary.js'),lab=require('../tools/story-lab.cjs');
const stories=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','story-corpus.json'),'utf8'));
assert(stories.length>=60,'the corpus holds sixty stories');
const worst={},note=(k,v,name)=>{if(!(k in worst)||v>worst[k].v)worst[k]={v,name};};let runs=0,touching=0,clash=0;
for(const story of stories)for(const variant of ['tiny','full'])for(const reader of ['offline','claude']){
 const name=`${story.id}.${variant}.${reader}`,text=story[variant],reading=reader==='offline'?{...D.story(text),model:'offline'}:story.readings[variant];
 assert(reading&&reading.entries.length,name+': a reading with moments');
 const run=lab.build(reading,name),tree=lab.treeFacts(reading,run,text),music=lab.musicFacts(run);runs++;touching+=tree.crossings;clash+=music.clash;
 // The tree.
 assert(!tree.cut&&tree.grew===tree.moments,name+': every moment grows');assert.equal(tree.lostInValidate,0,name);
 assert(tree.crossings<=3,`${name}: ${tree.crossings} pairs of limbs touching`);assert(tree.box.minY>-5,name+': nothing grows below the ground');
 assert(tree.heightMm<=2200,`${name}: ${Math.round(tree.heightMm/10)} cm tall`);assert(tree.widthMm<=tree.heightMm*1.6+150,`${name}: a tree, not a sprawl (${Math.round(tree.widthMm/10)} by ${Math.round(tree.heightMm/10)} cm)`);
 assert.equal(tree.bedMiss,0,name+': every part fits the print bed');if(reader==='offline')assert(tree.moments<=18,name+': a long text is gathered into moments');
 // The music.
 assert.equal(tree.outOfOrder,0,name+': moments are heard in story order');assert(tree.lastHeardLast,name+': the ending is heard last');
 assert.equal(music.hung,0,name);assert(music.voiceCount<=6&&music.soundingVoices<=4,`${name}: ${music.voiceCount} voices, ${music.soundingVoices} at once`);
 assert(music.clash<=.12,`${name}: ${(music.clash*100).toFixed(1)}% of the melody clashes`);assert(music.low>=28&&music.high<=100,`${name}: notes from ${music.low} to ${music.high}`);
 assert(music.seconds>=15&&music.seconds<=360,`${name}: ${music.seconds} s`);
 note('limbs touching',tree.crossings,name);note('clash %',+(music.clash*100).toFixed(1),name);note('voices',music.voiceCount,name);note('seconds',music.seconds,name);note('height cm',Math.round(tree.heightMm/10),name);
}
// The kind of tree shapes it: over a handful of stories, the same story stands narrower as a birch than as an oak, and each is arranged for its own limb angle.
{const M=require('../dist/model.js'),shape=(story,tree)=>{const reading={...story.readings.full,plan:{...story.readings.full.plan,tree}},run=lab.build(reading,'kinds'),t=lab.treeFacts(reading,run,story.full);assert.equal(run.design.tree,tree);assert(t.crossings<=3,`${story.id} as ${tree}: ${t.crossings} pairs of limbs touching`);return t.widthMm/t.heightMm;};
 const some=stories.filter((_,i)=>i%8===0),mean=tree=>some.reduce((t,s)=>t+shape(s,tree),0)/some.length,birch=mean('birch'),oak=mean('oak');assert(birch<oak*.9,`birch ${birch.toFixed(2)} is narrower than oak ${oak.toFixed(2)}`);
 assert(Object.values(M.TREES).every(t=>t.spread>.2&&t.spread<1.3&&t.trunk>=.3&&t.trunk<1),'every kind has a limb angle and a stem');}
// Across the whole set, touching limbs are rare and clashes are few.
assert(touching<=runs*.08,`${touching} touching pairs in ${runs} trees`);assert(clash/runs<=.05,`mean clash ${(100*clash/runs).toFixed(1)}%`);
console.log(`PASS story corpus: ${stories.length} stories, ${runs} trees and pieces; ${touching} touching pairs, mean clash ${(100*clash/runs).toFixed(1)}%; worst: ${Object.entries(worst).map(([k,w])=>`${k} ${w.v} (${w.name})`).join(', ')}`);
