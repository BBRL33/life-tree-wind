'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const M=require('../dist/model'),K=require('../dist/print-kit'),G=require('../dist/mesh');
const read=file=>fs.readFileSync(path.join(__dirname,'../dist',file),'utf8');
const html=read('index.html'),app=read('app.js'),version=html.match(/print-view\.js\?v=(\d+)/)[1];
assert(html.includes('data-view="print"'));
assert(html.includes('id="windPanel"')&&html.includes('id="printStage"'));
assert(!html.slice(html.indexOf('<div class="glass transport"'),html.indexOf('id="windTransport"')).includes('hudSpeed'));
assert(!html.includes('id="wind"'));
assert(app.includes('if(wasPrint&&!printing){setListening(false)'));
assert(read('print-view.js').includes('print-worker.js?v='+version));
const d=M.sample(),lay=M.layout(d),leaves=[...lay.values()].filter(i=>i.node.type==='leaf');
const head=leaves[0],flow={speed:6,gust:0,angle:head.outputs[0].angle};
const sample=(t,overrides={},i=0,flaps)=>K.response(d,head,t,{...flow,...overrides},i,2,flaps);
d.valve='cascade';
assert(sample(.25).level>0&&sample(.25,{},1).level===0,'second valve waits');
assert(sample(1.1).level===0&&sample(1.1,{},1).level>0,'second valve gets its own note');
d.valve='pulse';
assert.equal(sample(.25).level,sample(.25,{},1).level);
assert.equal(sample(1.2).status,'Valve closed');
d.valve='off';
assert(sample(1.2).level>0);
assert.equal(sample(.25,{speed:0}).status,'Still air');
assert.equal(sample(.25,{angle:flow.angle+Math.PI}).level,0);
assert.equal(sample(.25,{},0,new Map([[head.node.id,0]])).level,0);
assert.equal(sample(.25).hz,M.resonance(head,d));
// The side panel and audio loop must report the same valve state even
// before the user enables sound, and stop updating outside the print.
{
 const controls={},make=()=>({style:{setProperty(){}},append(){},replaceChildren(){},setAttribute(){},classList:{toggle(){}}});
 const $=key=>controls[key]??=make(),budRows=new Map(),budStates=new Map();
 const scope={M,PrintKit:K,design:d,layout:lay,lastFrame:0,stageView:'print',document:{createElement:make},
  svg:make,$,requestAnimationFrame(){},windAt:()=>flow,selected:head.node.id,sim:null,
  budRows,budStates,leafLevel:new Map(),voiceAudio:new Map(),listening:false,setListening(){}};
 vm.runInNewContext(app.slice(app.indexOf('function updateBudRows()'),app.indexOf('\n}',app.indexOf('function frame(now)'))+2),scope);
 d.valve='cascade';scope.updateBudRows();scope.frame(250);
 assert.equal(budStates.get(head.node.id).level,sample(.25).level);
 assert.match(budRows.get(head.node.id).state.textContent,/Sounding/);
 assert.equal($('valveKey').hidden,false);
 d.valve='off';scope.frame(500);
 assert.equal($('valveKey').hidden,true);
 scope.stageView='plan';scope.windAt=()=>{throw Error('wind meter still running in Plan');};scope.frame(750);
}
d.print.scale=.5;
assert.equal(sample(.25).level,0);
d.print.scale=1;
assert.deepEqual(K.parts(M.empty()),[]);
const parts=K.parts(d,lay);
const count=kind=>parts.filter(p=>p.kind===kind).reduce((n,p)=>n+p.poses.length,0);
assert.equal(count('base'),1);
assert.equal(count('pipe')+count('voice'),d.nodes.length);
assert.equal(count('cap'),M.freePorts(d).length);
assert.equal(count('clip'),d.nodes.length-1+count('cap'));
assert.equal(count('spray'),[...M.foliagePlan(d,lay).sprays.values()].reduce((n,s)=>n+s.qty,0));
assert(!K.parts({...d,print:{...d.print,foliage:false}},lay).some(p=>p.kind==='spray'));
for(const part of parts)for(const pose of part.poses){
 for(const v of [pose.x,pose.y,pose.z])assert(Math.abs(Math.hypot(...v)-1)<1e-6);
 if(part.kind==='voice'||part.kind==='pipe'){
  const item=lay.get(pose.id);
  assert.deepEqual(pose.at.slice(0,2),[item.origin.x,item.origin.y]);
  assert.equal(pose.at[2],-part.field.bounds.height/2);
 }
}
for(const item of leaves){
 const p=K.windowPoint(item,d),q=item.outputs[0].point;
 assert(Math.abs(Math.hypot(p[0]-q.x,p[1]-q.y)-10)<1e-6);
 const part=parts.find(x=>x.kind==='voice'&&x.poses[0].id===item.node.id);
 const {at,x,y,z}=part.poses[0];
 const local=v=>v.reduce((n,a,i)=>n+a*(p[i]-at[i]),0);
 assert(part.field.sdf(local(x),local(y),local(z)-1)>0,'pin sits over the actual window cutout');
}
const base=parts.find(p=>p.kind==='base');
const bed=G.mesh(base.field,base.step),placed=G.mesh(base.field,base.step,true);
assert.deepEqual(bed.bounds,placed.bounds);
assert(bed.vertices.every(v=>v[0]>=0)&&placed.vertices.some(v=>v[0]<0));
// Run the exact worker script, including its browser imports, on the default
// design. Check every streamed part against the current app's layout.
const ex=require('../dist/examples').find(e=>e.id==='lasttrain'),tree=M.plant(ex.plan);
M.grow(tree,ex.entries,{node:null,port:0});
const plan=K.parts(tree),messages=[];
const ctx=vm.createContext({structuredClone,console,Math,importScripts(...files){
 for(const f of files){
  assert(f.endsWith('?v='+version));
  vm.runInContext(read(f.split('?')[0]),ctx);
 }
},postMessage(m){
 assert(!m.error,m.error);
 assert.equal(m.index,messages.length+1);
 assert.equal(m.total,plan.length);
 assert(m.points.length&&m.indices.length&&m.points.every(Number.isFinite));
 assert(m.indices.every(i=>i<m.points.length/3));
 assert.equal(JSON.stringify(m.poses),JSON.stringify(plan[m.index-1].poses));
 messages.push(m);
}});
ctx.self=ctx;
vm.runInContext(read('print-worker.js'),ctx);
ctx.onmessage({data:tree});
assert.equal(messages.length,plan.length);
console.log('PASS print worker, assembled joints, sprays, caps, window placement, valve timing, scale and wind response');

// Exercise the renderer with the actual worker messages and the shipped
// Three.js scene graph. Only the browser, GPU and pointer controls are stubbed.
(async()=>{
 const T=await import('data:text/javascript;base64,'+Buffer.from(read('vendor/three/three.module.min.js')).toString('base64'));
 const nodes={},context=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})});
 const element=()=>({style:{},children:[],classList:{toggle(){}},setAttribute(){},append(...els){this.children.push(...els);},
  replaceChildren(){this.children=[];},prepend(){},getContext(){return context;}});
 const document={getElementById:id=>nodes[id]??=element(),createElement:element};
 const host=document.getElementById('printStage');
 Object.assign(host,{clientWidth:1350,clientHeight:860,hidden:false});
 const layout=M.layout(tree),voice=[...layout.values()].find(it=>it.node.type==='leaf').node.id;
 const state={design:tree,layout,selected:voice};
 const api={state:()=>state,budStates:new Map([[voice,{level:.8}]]),wind:()=>flow,
  insets:()=>({l:230,r:348,t:74,b:90}),select:id=>state.selected=id};
 let tick,draws=0,change;
 class Renderer{
  domElement=element();
  setSize(){} setPixelRatio(){} getPixelRatio(){return 1;} clear(){}
  render(scene,camera){scene.updateMatrixWorld();camera.updateMatrixWorld();draws++;}
 }
 class OrbitControls{
  target=new T.Vector3();
  constructor(camera){this.camera=camera;}
  addEventListener(_,listener){change=listener;}
  update(){this.camera.lookAt(this.target);change();}
 }
 class Worker{
  postMessage(){for(const data of messages)this.onmessage({data});}
  terminate(){}
 }
 class Observer{observe(){}}
 const source=read('print-view.js').replace(/^import .*$/gm,'');
 vm.runInNewContext(source,{document,window:{TreeModel:M,LifeTree:api,PrintKit:K},
  T:{...T,WebGLRenderer:Renderer},OrbitControls,Worker,matchMedia:()=>({matches:false}),
  devicePixelRatio:1,ResizeObserver:Observer,MutationObserver:Observer,
  requestAnimationFrame:fn=>{tick=fn;return 1;},cancelAnimationFrame(){}});
 tick(100);
 assert(draws>0,'rendered assembly');
 const marker=nodes.printLabels.children[0];
 assert(marker&&!marker.hidden&&Number.isFinite(parseFloat(marker.style.left)));
 assert.match(nodes.printCaption.textContent,/mm tall/);
 api.focusBud(voice);tick(200);
 assert(!marker.hidden,'focus keeps the window visible');
 api.fitPrint();tick(300);
 console.log('PASS Three.js assembly framing, branch trace, live bud projection and refit');
})().catch(e=>{console.error(e.message,e.stack?.slice(0,380));process.exitCode=1;});
