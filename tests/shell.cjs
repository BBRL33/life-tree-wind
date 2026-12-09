'use strict';
// The page shell: every element the scripts look up exists, local files share one cache-busting version, and the examples are well formed.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'../dist',f),'utf8'),html=read('index.html'),app=read('app.js'),scene=read('scene3d.js'),worker=read('export-worker.js');
const ids=new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]));
for(const [file,src]of [['app.js',app],['scene3d.js',scene]])for(const m of src.matchAll(/\$\('([A-Za-z0-9]+)'/g))assert(ids.has(m[1])||/Panel$/.test(m[1])&&ids.has(m[1]),`${file} looks up #${m[1]}, which index.html does not have`);
for(const mode of ['story','build','listen','print'])assert(ids.has(mode+'Panel'),`missing panel for ${mode}`);
// A stale cached script mixed with new ones breaks start-up, so every local file is requested with the same ?v= and vendor files are left alone.
const local=[...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))(\?v=([^"]*))?"/g)].filter(m=>!m[1].startsWith('vendor/')),versions=new Set(local.map(m=>m[3]));
assert(local.length>=9,'expected the stylesheet and the app scripts');assert(!versions.has(undefined),'a local script or stylesheet has no ?v=: '+local.filter(m=>!m[3]).map(m=>m[1]));assert.equal(versions.size,1,'local files carry different versions: '+[...versions]);
const v=[...versions][0];assert(app.includes(`new Worker('export-worker.js?v=${v}')`),'the export worker is started without the shared version');
for(const m of worker.match(/importScripts\(([^)]*)\)/)[1].matchAll(/'([^']+)'/g))assert(m[1].endsWith('?v='+v),`worker imports ${m[1]} without the shared version`);
for(const m of local)assert(fs.existsSync(path.join(__dirname,'../dist',m[1])),`${m[1]} is referenced but missing`);
// The sampled ensemble: every vendored file the player loads is there.
for(const m of read('player.js').matchAll(/'(?:\.\/)?(vendor\/[^']+)'/g))assert(fs.existsSync(path.join(__dirname,'../dist',m[1])),`player.js loads ${m[1]}, which is missing`);
// Examples grow without an AI key: known block types, a valid theme and key, and few enough moments to fit a tree.
const M=require('../dist/model.js'),Mu=require('../dist/music.js'),EX=require('../dist/examples.js');
assert(EX.length>=3);for(const ex of EX){assert(ex.id&&ex.name&&ex.blurb&&ex.text.length>120,`${ex.id}: name, blurb and story`);assert(Mu.KEYS[ex.plan.music.key],`${ex.id}: key`);assert(M.TREES[ex.plan.tree]&&ex.plan.treeReason,`${ex.id}: kind of tree and why`);assert(Mu.validTheme(ex.plan.music.theme),`${ex.id}: theme`);assert(Mu.ENSEMBLES[ex.plan.music.ensemble],`${ex.id}: ensemble`);assert(ex.plan.music.tempo>=50&&ex.plan.music.tempo<=140);
 assert(ex.entries.length>=6&&ex.entries.length<=16);const threads=new Set();let blocks=0;
 for(const e of ex.entries){assert(M.TYPES[e.type]&&e.type!=='branch',`${ex.id}: type ${e.type}`);assert([1,2,3].includes(e.intensity));assert(M.BLOOMS.includes(e.bloom));assert(e.label&&e.label.length<=28&&e.text&&ex.text.includes(e.text),`${ex.id}: "${e.label}" must quote the story`);if(e.type==='friendship')assert(e.friend,`${ex.id}: friendship names a friend`);
  blocks+=1+(threads.has(e.thread)?0:threads.size?1:0)+(e.type==='pause'||e.type==='leaf'||e.type==='friendship'?1:0);threads.add(e.thread);}
 assert(blocks<=45,`${ex.id}: ${blocks} blocks is too many`);assert.equal(ex.entries[ex.entries.length-1].type,'leaf',`${ex.id}: ends on the present voice`);}
console.log(`PASS shell: ${ids.size} ids, version ${v}, ${EX.length} examples`);
