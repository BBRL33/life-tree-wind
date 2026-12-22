'use strict';
const assert=require('node:assert/strict'),N=require('../dist/narrative.js'),D=require('../dist/diary.js'),M=require('../dist/model.js'),Mu=require('../dist/music.js'),W=require('../dist/woods.js');
const text='I wanted to win a place on the team. But I failed the trial and feared losing my friends. I decided to teach the younger rowers instead. Now I see that we belong because we help each other.';
const reading=D.story(text),a=reading.plan.analysis;
assert.equal(a.method,'offline');assert(a.desire.includes('wanted'));assert(a.obstacle.includes('failed'));assert(a.turningPoint.includes('decided'));assert(a.evidence.every(e=>text.includes(e.quote)));assert(reading.entries.some(e=>e.role==='turn'));assert(reading.entries.every(e=>e.tension>=0&&e.tension<=1));
assert.equal(N.normalize({evidence:[{field:'desire',quote:'a'.repeat(500)+'invented'}]},'a'.repeat(500)).evidence.length,0);
assert.equal(N.normalize({centralIdea:'x',evidence:[{field:'desire',quote:'invented'}]},text).evidence.length,0);
assert.equal(N.normalize({motifs:[null],arc:[null],evidence:[null]}).arc[0].role,'consequence');assert.equal(N.event({tension:Infinity}).tension,undefined);
for(const t of ['I no longer wanted to win. I went home.','I had no wish to win. I went home.','我不再希望回去。我回家了。','我没有任何梦想。我回家了。','She asked whether I wanted to win. I went home.','I played bass. The drummer wanted to tour. I went home.'])assert.equal(D.story(t).plan.analysis.desire,'',t);
assert.equal(D.story('I did not succeed. Nothing was resolved.').plan.music.composition.ending,'open');assert.equal(D.story('I walked outside. Finally the rain stopped. I went home.').plan.analysis.turningPoint,'');
const short=D.story('I walked to the station. The sky was grey.');assert(short.plan.analysis.questions.length>=2,'missing motives stay open instead of being invented');
const design=M.plant(reading.plan);let seed=7;M.grow(design,reading.entries,{node:null,port:0},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));const saved=M.validate(JSON.parse(JSON.stringify(design)));
assert.deepEqual(saved.analysis,design.analysis);assert.deepEqual(saved.music.composition,design.music.composition);assert(saved.nodes.some(n=>n.role==='turn'));assert.equal(saved.nodes.find(n=>n.role==='turn').tension,.95);assert(Mu.score(saved).dramaturgy.active);
const legacy=M.validate(M.sample());assert.equal(legacy.analysis,undefined);assert(Mu.score(legacy).bars>0);
let w=W.add(W.add(W.add(W.empty(),saved),M.sample()),legacy);const [one,two,three]=w.trees.map(t=>t.id);w=W.connect(w,one,two,'We learned to help');assert.deepEqual(W.order(w,one),[one,two]);assert.deepEqual(W.order(w,three),[three]);assert.throws(()=>W.connect(w,two,one,'duplicate'),/already/);assert.throws(()=>W.connect(w,one,one,''),/different/);assert.throws(()=>W.connect(w,one,'missing',''),/different/);
const before=JSON.stringify(w),queue=W.conversation({...w,key:'G',tempo:96},one);assert.equal(JSON.stringify(w),before,'playing never retunes or mutates original trees');assert.equal(queue.length,2);assert.equal(queue[1].score.ensemble,Mu.settings(w.trees[1].design).ensemble);assert.equal(W.validate({...w,key:'toString'}).key,'C');assert.throws(()=>M.validate({...M.sample(),nodes:[{id:'x',type:'__proto__',parent:null}]}),/Invalid/);assert(queue.every(x=>x.score.key==='G'&&x.score.tempo===96&&x.seconds>0&&x.midi.length>100));
w=W.connect(w,two,three,'Family');w=W.connect(w,three,one,'Home');assert.equal(W.order(w,one).length,3,'cycles are visited only once');assert.equal(W.remove(w,two).links.length,1);assert.deepEqual(W.validate(JSON.parse(JSON.stringify(w))),w);
const replanted=W.add(W.remove(w,two),M.sample());
assert.equal(new Set(replanted.trees.map(t=>t.x+','+t.y)).size,replanted.trees.length,'a new tree fills the vacant slot');
assert.throws(()=>W.validate({...w,trees:[w.trees[0],w.trees[0]]}),/unique/);assert.throws(()=>W.validate({...w,trees:Array(13).fill(w.trees[0])}),/12 trees/);
const p={...design.print,bedZ:100},node={...M.newNode('growth'),size:1.5};assert.equal(M.printPlan(node,null,p),'split','a tall upright part can become accessible halves');
// Example woods: every grove builds from the example stories, stays portable and plays each tree once.
{const X=require('../dist/woods-examples.js'),fs=require('node:fs'),path=require('node:path');
 assert(X.list.length>=17);
 const pairs={'skyline-path':'rooftop',cableway:'skyland',shoal:'reef'};
 for(const [id,realm] of Object.entries(pairs)){
  const pair=X.build(id);assert.equal(pair.trees.length,2);assert.equal(W.setting(pair).realm,realm);
 }
 assert.equal(W.setting(X.build('galleries')).realm,'cave');
 for(const g of X.list){
  const grove=X.build(g.id),turns=W.conversation(grove);
  assert.deepEqual(W.validate(JSON.parse(JSON.stringify(grove))),grove);
  assert.equal(grove.title,g.title);
  assert(grove.trees.length>=(pairs[g.id]?2:3)&&W.order(grove).length===grove.trees.length);
  assert.equal(turns.length,grove.trees.length,g.title+' plays every tree');
  assert.equal(new Set(grove.trees.map(t=>t.design.title)).size,grove.trees.length);
  for(const {score,midi,seconds,title} of turns){
   assert.equal(score.key,grove.key);
   assert.equal(score.tempo,grove.tempo);
   assert(Number.isFinite(seconds)&&seconds>0,title+' has a valid clock');
   assert.deepEqual(midi,Mu.midiFile(score),title+' plays the generated arrangement');
   for(const p of score.hands||score.parts)for(const bar of p.bars){
    assert(Math.abs(bar.reduce((n,e)=>n+e.len,0)-8)<1e-6,title+' has complete measures');
   }
  }
 }
 for(const g of X.list){
  const saved=W.validate(JSON.parse(JSON.stringify(X.build(g.id))));
  assert(X.isExample(saved),g.title+' can be replaced without prompting after reload');
  assert(!X.isExample({...saved,tempo:saved.tempo+1}));
  saved.trees[0].design.title+=' edited';
  assert(!X.isExample(saved),'matching the title alone cannot discard a changed tree');
 }
 assert(!X.isExample(W.empty()));
 assert.throws(()=>X.build('nowhere'),/unavailable/);
 const page=fs.readFileSync(path.join(__dirname,'../dist/woods.html'),'utf8'),app=fs.readFileSync(path.join(__dirname,'../dist/woods-app.js'),'utf8');
 assert(page.includes('id="exampleGroves"')&&page.includes('id="exampleWoods"'));
 const ui=fs.readFileSync(path.join(__dirname,'../dist/woods-layout.js'),'utf8');
 assert(page.includes('woods-layout.js')&&ui.includes('TreeWoodsExamples.list.map')&&app.includes('setupWoodsLayout'));
 for(const g of X.list)for(const id of g.trees)assert(fs.existsSync(path.join(__dirname,'../dist/previews',id+'.webp')));
 assert.equal(new Set(X.list.map(g=>g.size)).size,3);
 const triangle=w.trees.map(W.point);
 const sides=triangle.map((p,i)=>Math.hypot(p.x-triangle[(i+1)%3].x,p.y-triangle[(i+1)%3].y));
 assert(Math.min(...sides)>=1&&Math.max(...sides)-Math.min(...sides)<1e-6);
 assert.throws(()=>W.position(w,[triangle[0],triangle[0],triangle[2]]),/neighbours/);
 const placed=W.position(w,[{x:-2,y:0},{x:0,y:-1},{x:2,y:1}]);
 assert.deepEqual(W.validate(JSON.parse(JSON.stringify(placed))),placed);
 assert.equal(W.validate({...w,size:-2,theme:'constructor'}).size,'standard');
 assert.equal(W.background(X.build('redrock')),'dunes');
 assert.equal(W.background({...w,theme:'city'}),'city');
 assert.deepEqual(Object.values(W.themes).flatMap(t=>t[1].split(' ')).sort(),Object.keys(M.PLACES).sort());
 let dense=W.empty();
 for(let i=0;i<12;i++){
  dense=W.add(dense,M.sample());
  if(i)dense=W.connect(dense,dense.trees[0].id,dense.trees[i].id,'branch');
  const p=dense.trees.map(W.point);
  assert(p.every((q,i)=>W.fits(p,q,i)));
 }
}
console.log('PASS narrative evidence, uncertainty, persistence, story-driven composition, woods connections, portability and non-mutating conversation');
