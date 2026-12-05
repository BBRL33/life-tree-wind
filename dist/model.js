/* Shared geometry for the editor, sound estimates, and component export. Units: mm. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./music.js'):root.TreeMusic);if(typeof module==='object'&&module.exports)module.exports=api;else root.TreeModel=api;})(typeof self!=='undefined'?self:this,function(Music){
'use strict';
const TYPES={
 growth:{bark:'#6e5a43',label:'Growth',icon:'↑',color:'#557862',description:'A steady stretch. Choose where it leads.'},
 success:{bark:'#5e4b33',label:'Success',icon:'↗',color:'#a17c36',description:'A step forward, on your own terms.'},
 failure:{bark:'#7d746a',label:'Failure',icon:'↶',color:'#a36550',description:'A reversal can become the start of another route.'},
 conflict:{bark:'#584239',label:'Conflict',icon:'ϟ',color:'#8a6882',description:'Different directions pulling on the same path.'},
 sadness:{bark:'#857a6c',label:'Sadness',icon:'⌁',color:'#627f95',description:'A path that bends downward still belongs to the tree.'},
 friendship:{bark:'#66523b',label:'Friendship',icon:'⑂',color:'#5e8f83',description:'One shared path makes room for two.'},
 branch:{bark:'#5f4c37',label:'Turning point',icon:'⑃',color:'#8a7440',description:'A path divides: a new part of your life begins.'},
 hope:{bark:'#6f6a45',label:'Hope',icon:'⤴',color:'#819556',description:'A return toward an opening.'},
 pause:{bark:'#7a6a55',label:'Pause / block',icon:'⊣',color:'#8b8073',description:'A closed end. You can replace it when you are ready.'},
 leaf:{bark:'#5f6a3f',label:'Voice leaf',icon:'♧',color:'#527c64',description:'An experimental wind window at the end of a path.'}
};
const BLOOMS=['none','leaves','flowers','fruit'];
// ---- The kind of tree a life grows as ----
// leaf names a leaf outline below; the 3D stage, the previews and the printed sprays all draw that same outline.
const TREES={
 apple:{name:'Apple',leaf:'oval',meaning:'Learning and care: everyday effort that slowly bears fruit.'},
 oak:{name:'Oak',leaf:'lobed',meaning:'Endurance and deep roots: a long, steady life that others lean on.'},
 willow:{name:'Willow',leaf:'narrow',meaning:'Grief carried with grace: bending without breaking, close to water.'},
 cherry:{name:'Cherry',leaf:'oval',meaning:'Youth, love and moments that pass quickly: a life told in its blossoming.'},
 maple:{name:'Maple',leaf:'star',meaning:'Change: moving between places, seasons and selves.'},
 ginkgo:{name:'Ginkgo',leaf:'fan',meaning:'Memory and survival: elders, and what lasts across generations.'},
 persimmon:{name:'Persimmon',leaf:'broad',meaning:'Home and family tables: a sweet harvest after patience.'},
 pine:{name:'Pine',leaf:'needle',meaning:'Perseverance: staying green through hard seasons, often alone.'},
 birch:{name:'Birch',leaf:'ovate',meaning:'Fresh starts: light, quick growth on cleared ground.'}
},DEFAULT_TREE='apple';
// Leaf outlines as closed polygons: the stem is at the origin and the tip at (0, 1). LEAF_MM is the printed length of one leaf.
const LEAVES=(()=>{const RAD=Math.PI/180,blade=(w,f)=>{const side=[];for(let i=1;i<12;i++){const k=i/12;side.push([w*f(k),k]);}return [[0,0],...side,[0,1],...side.reverse().map(([x,y])=>[-x,y])];},polar=(cy,list)=>list.map(([a,r])=>[r*Math.sin(a*RAD),cy+r*Math.cos(a*RAD)]);
 const fan=[[.03,0],[.03,.26]];for(let a=56;a>=-56;a-=8)fan.push([Math.sin(a*RAD)*(Math.abs(a)<4?.74:.95+.05*Math.cos(a*RAD*9)),Math.cos(a*RAD)*(Math.abs(a)<4?.74:.95+.05*Math.cos(a*RAD*9))]);fan.push([-.03,.26],[-.03,0]);
 const needle=[[.035,0]];for(const a of [40,20,0,-20,-40]){const c=Math.cos(a*RAD),s=Math.sin(a*RAD),L=a?.92:1,at=(x,y)=>[x*c+y*s,-x*s+y*c];needle.push(at(.05,.32),at(.032,L),at(-.032,L),at(-.05,.32));}needle.push([-.035,0]);
 return {oval:blade(.27,k=>Math.sin(Math.PI*k**.85)),broad:blade(.36,k=>Math.sin(Math.PI*k**.8)),narrow:blade(.105,k=>Math.sin(Math.PI*k**.8)),ovate:blade(.34,k=>Math.sin(Math.PI*k**.62)),
  lobed:blade(.3,k=>Math.sin(Math.PI*k)**.55*(.7+.3*Math.cos(Math.PI*2*4*k+Math.PI))),
  star:[[.03,0],[.03,.25],...polar(.42,[[150,.19],[110,.4],[82,.2],[55,.53],[27,.22],[0,.58],[-27,.22],[-55,.53],[-82,.2],[-110,.4],[-150,.19]]),[-.03,.25],[-.03,0]],fan,needle};})();
const LEAF_MM={oval:15,broad:18,narrow:23,ovate:12,lobed:18,star:19,fan:16,needle:17};
// ---- Clip-on leaf sprays (printed foliage) ----
// A spray is a flat branch of twigs and leaves, printed lying down. Its tab pushes into a slot of a leaf clip, so the spray stands in a
// plane that holds the limb: u runs outward from the limb, v up along it.
const SPRAY={T:1.6,TAB_W:5,TAB_L:7.4,SLOT_AT:1.2,CLIP_H:7.6,BOSS_ANGLE:105};
// Which spray a block's joint carries: sorrow (and every willow) weeps, failure and conflict are sparse, hope is young growth.
function sprayKind(design,n){if(!n||!n.parent||n.type==='pause')return null;const tree=TREES[design.tree]||TREES[DEFAULT_TREE],habit=n.type==='leaf'||n.type==='hope'?'young':n.type==='failure'||n.type==='conflict'?'sparse':n.type==='sadness'||design.tree==='willow'?'weeping':'lush',bloom=habit==='sparse'?'none':n.bloom==='flowers'||n.bloom==='fruit'?n.bloom:'none';return {leaf:tree.leaf,habit,bloom,name:`spray-${tree.leaf}-${habit}${bloom==='none'?'':'-'+bloom}`};}
function spray({leaf,habit,bloom}){let h=2166136261;for(const c of leaf+habit+bloom)h=Math.imul(h^c.charCodeAt(0),16777619);const rand=()=>{h=Math.imul(h^h>>>15,2246822507);h=Math.imul(h^h>>>13,3266489909);return((h^=h>>>16)>>>0)/4294967296;},RAD=Math.PI/180;
 const cfg={lush:{len:100,a0:54,bend:-20,fill:1,N:10},sparse:{len:80,a0:50,bend:-10,fill:.34,N:8},young:{len:58,a0:62,bend:-8,fill:.85,N:7},weeping:{len:116,a0:42,bend:-128,fill:.92,N:10}}[habit],L=LEAF_MM[leaf],stems=[],leaves=[],blooms=[],N=cfg.N,step=cfg.len/N;
 // Nothing may reach back into the limb, or down into the clip the spray stands on.
 const clear=(cx,cy,r)=>cx-r>-4&&(cy-r>3||cx-r>9),leafAt=(x,y,ang,scale=1)=>{const len=L*scale*(.85+.3*rand());if(rand()<=cfg.fill&&clear(x+Math.cos(ang)*len*.5,y+Math.sin(ang)*len*.5,len*.5))leaves.push({x,y,ang,len});};
 let x=SPRAY.TAB_W/2,y=1,a=cfg.a0*RAD;stems.push({a:[x,0],b:[x,y],r0:1.9,r1:1.9});
 for(let i=0;i<N;i++){const k=i/N,nx=x+Math.cos(a)*step,ny=y+Math.sin(a)*step;stems.push({a:[x,y],b:[nx,ny],r0:1.9-.9*k,r1:1.9-.9*(k+1/N)});x=nx;y=ny;a+=cfg.bend*RAD/N*(habit==='weeping'?.4+1.2*k:1);
  // A twig at every joint of the stem, alternating sides; the lowest ones point away from the limb.
  const side=i<2?-1:i%2?1:-1,ta=habit==='weeping'?-90*RAD+side*(14+12*rand())*RAD:a+side*(46+16*rand())*RAD,tl=(13+10*rand())*(1-.3*k),mx=x+Math.cos(ta)*tl*.5,my=y+Math.sin(ta)*tl*.5,tb=ta+side*-.25,tx=mx+Math.cos(tb)*tl*.5,ty=my+Math.sin(tb)*tl*.5;
  if(i===N-1)break;if(habit==='weeping'&&i<2||!clear(tx,ty,1))continue;stems.push({a:[x,y],b:[mx,my],r0:.95,r1:.85},{a:[mx,my],b:[tx,ty],r0:.85,r1:.75});
  leafAt(mx,my,ta+side*.9);leafAt(mx,my,ta-side*.8,.9);
  if(bloom==='flowers'&&rand()<.6&&clear(tx,ty,5))blooms.push({kind:'flower',x:tx+Math.cos(tb)*3,y:ty+Math.sin(tb)*3,r:4.4});else leafAt(tx,ty,tb);
  if(bloom==='fruit'&&rand()<.55&&clear(mx,my-10,6)){const r=leaf==='broad'?6.2:leaf==='needle'?4:4.8;stems.push({a:[mx,my],b:[mx,my-5],r0:.75,r1:.75});blooms.push({kind:'fruit',x:mx,y:my-5-r+.6,r});}}
 leafAt(x,y,a);leafAt(x,y,a+.85,.9);leafAt(x,y,a-.85,.9);if(!leaves.length)leaves.push({x,y,ang:a,len:L});
 // Bounds from every primitive, with the tab.
 let minX=-1.8,maxX=SPRAY.TAB_W+1.8,minY=-SPRAY.TAB_L,maxY=2.4;const grow=(px,py,r)=>{minX=Math.min(minX,px-r);maxX=Math.max(maxX,px+r);minY=Math.min(minY,py-r);maxY=Math.max(maxY,py+r);};
 for(const s of stems){grow(s.a[0],s.a[1],s.r0);grow(s.b[0],s.b[1],s.r1);}for(const f of leaves)grow(f.x+Math.cos(f.ang)*f.len*.5,f.y+Math.sin(f.ang)*f.len*.5,f.len*.8);for(const b of blooms)grow(b.x,b.y,b.r+.6);
 return {leaf,habit,bloom,stems,leaves,blooms,tab:{u0:0,u1:SPRAY.TAB_W,v0:-SPRAY.TAB_L,v1:.4},shoulder:{u0:-1.8,u1:SPRAY.TAB_W+1.8,v0:0,v1:2.4},bounds:{minX,maxX,minY,maxY,width:maxX-minX,depth:maxY-minY,height:SPRAY.T}};}
// What foliage a kit holds: leaf clips by joint size and sprays by kind (two per clip).
function foliagePlan(design,lay=layout(design)){const clips=new Map(),sprays=new Map();if(design.print.foliage===false)return {clips,sprays};for(const n of design.nodes){const kind=sprayKind(design,n);if(!kind)continue;const j=joints(n,design.print,girth(design,n,design.print,lay)).inlet;clips.set(j.name,{J:j.radius,qty:(clips.get(j.name)?.qty||0)+1});sprays.set(kind.name,{kind,qty:(sprays.get(kind.name)?.qty||0)+2});}return {clips,sprays};}
// Print size. The whole kit can be exported smaller: every part keeps its shape and its place in the assembly, and the gap in each
// socket and leaf slot is widened before scaling so the printed gap is still the clearance setting. Below full size the pipes are too
// narrow to be expected to sound, so a smaller tree is a display model. 40% is the floor: walls stay about 1 mm, clip lips 0.6 mm.
const SCALES=[{k:1,name:'Full size',hint:'The size the sound is worked out for.'},{k:.5,name:'Half size',hint:'A display model: about an eighth of the plastic.'},{k:.4,name:'Miniature',hint:'A desk model: the smallest size the clips and walls allow.'}];
const scaleOf=design=>SCALES.some(s=>s.k===design.print?.scale)?design.print.scale:1;
// How tall the assembled tree stands and roughly how much filament the limbs, base and leaves take (PLA, three walls, 15% infill).
// The weight is an estimate from the limbs' length and girth, good to about a fifth; a slicer gives the real figure.
function printSize(design,lay=layout(design)){const P=design.print,k=scaleOf(design),b=P.bore/2,shell=1.25,fill=.15;let top=0,vol=0,area=0,leaf=0;
 for(const n of design.nodes){const g=girth(design,n,P,lay),split=printPlan(n,g)==='split',J=joints(n,P,g).inlet.radius;for(const p of lay.get(n.id).paths)for(const q of p)top=Math.max(top,q.y);
  for(const t of tubes(n,P,g)){const N=24;for(let i=0;i<N;i++){const r=Math.max(b+P.wall,t.radius((i+.5)/N*t.L)),ds=t.L/N;vol+=Math.PI*(r*r-b*b)*ds;area+=(2*Math.PI*(r+b)+(split?4*(r-b):0))*ds;}}
  vol+=Math.PI*(J*J-b*b)*SPIGOT*.6;area+=2*Math.PI*J*SPIGOT*2;if(n.parent){vol+=2500;area+=2000;}if(sprayKind(design,n)&&P.foliage!==false)leaf+=2*2300;}
 vol+=55000;area+=16000;const weigh=(v,a)=>{const V=v*k**3,S=Math.min(V,a*k*k*shell);return (S+(V-S)*fill)*1.24/1000;};
 return {scale:k,height:(top+22)*k,grams:weigh(vol,area),leafGrams:leaf*k**3*1.24/1000};}
// The order of assembly, one step per part, from the base up. Each step names the files of the kit it uses, what to do (lines),
// and how to undo it when the tree is taken apart (undo). The 3D guide and the kit's printed notes both read this.
function assembly(design,lay=layout(design)){const P=design.print,num=n=>String(design.nodes.indexOf(n)+1).padStart(2,'0'),steps=[{kind:'base',title:'Root base',files:['root-base'],lines:['Stand root-base on a flat board or table, peg up. Fix it down if the tree will be tall.'],undo:['Lift the base away.']}];
 // Parents go on before their children, whatever order the blocks were made in.
 const done=new Set(),order=[];for(let pass=0;pass<design.nodes.length&&order.length<design.nodes.length;pass++)for(const n of design.nodes)if(!done.has(n.id)&&(!n.parent||done.has(n.parent))){done.add(n.id);order.push(n);}
 for(const n of order){const g=girth(design,n,P,lay),split=printPlan(n,g)==='split',part=num(n)+'-'+n.type,parent=design.nodes.find(p=>p.id===n.parent),kind=P.foliage!==false?sprayKind(design,n):null,size=joints(n,P,g).inlet.name,clip=parent?(kind?'leaf-clip-':'clip-')+size:null,where=parent?(outputCount(parent)>1?'outlet '+(n.port+1):'the outlet')+' of part '+num(parent):'',lines=[],undo=[];
  if(split)lines.push(`Glue ${part}-a and ${part}-b into one airtight tube and let the glue set.`);
  lines.push(parent?`Push ${split?'its':part+'’s'} socket over ${where} until the two flanges meet.`:`Stand ${split?'it':part} on the peg of the base, socket down.`);
  if(clip)lines.push(`Snap ${clip} over both flanges${kind?', a quarter turn round from the clip below':''}.`);
  if(kind)lines.push(`Push the tab of a ${kind.name} down into each of the clip’s two slots${n.type==='leaf'?', clear of the leaf’s window':''}.`);
  if(kind)undo.push('Pull the two sprays up out of the clip.');if(clip)undo.push(`Unsnap ${clip} from the joint.`);undo.push(parent?`Pull part ${num(n)} off ${where}.`:`Lift part ${num(n)} off the peg.`);
  steps.push({kind:'block',id:n.id,number:num(n),title:num(n)+' · '+n.label,files:[...(split?[part+'-a',part+'-b']:[part]),...(clip?[clip]:[]),...(kind?[kind.name]:[])],split,clip,spray:kind?.name||null,lines,undo});}
 const caps=new Map();for(const v of freePorts(design)){const n=design.nodes.find(x=>x.id===v.node),size=joints(n,P,girth(design,n,P,lay)).outlets[v.port].name;caps.set(size,(caps.get(size)||0)+1);}
 if(caps.size){const list=[...caps].map(([size,q])=>`${q} × bud-cap-${size} with clip-${size}`).join(', ');steps.push({kind:'caps',title:'Bud caps',files:[...caps.keys()].flatMap(size=>['bud-cap-'+size,'clip-'+size]),lines:[`Push a bud cap onto every open outlet and snap a plain clip over each: ${list}.`,'A capped outlet stays airtight. Unclip the cap later to grow a new branch there.'],undo:['Unsnap the clips on the bud caps and pull the caps off.']});}
 return steps;}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const point=(x,y)=>({x,y});
function bez(a,b,c,d,n=18){const p=[];for(let i=0;i<=n;i++){const t=i/n,s=1-t;p.push(point(s*s*s*a[0]+3*s*s*t*b[0]+3*s*t*t*c[0]+t*t*t*d[0],s*s*s*a[1]+3*s*s*t*b[1]+3*s*t*t*c[1]+t*t*t*d[1]));}return p;}
// Each block has three shapes (variant 0-2) so a tree of many similar moments still grows varied.
function rawPaths(type,ext=0,variant=0){switch(type+variant){
// Shapes follow tree habit: a straight leader, a vigorous upward limb, regrowth below a broken limb, a gnarled twist, a weeping droop, a diverging fork, a shoot turning back toward light, a pruned stub, a leafy twig.
case 'growth0':return [[point(0,0),point(0,100)]];
case 'growth1':return [bez([0,0],[0,35],[12,65],[10,100])];
case 'growth2':return [bez([0,0],[0,45],[-10,70],[-8,112])];
case 'success0':return [bez([0,0],[0,40],[22,62],[30,110])];
case 'success1':return [bez([0,0],[0,30],[30,50],[34,118])];
case 'success2':return [[...bez([0,0],[0,30],[18,40],[20,60],12),...bez([20,60],[22,80],[26,95],[26,122],12).slice(1)]];
case 'failure0':return [[...bez([0,0],[0,22],[22,38],[42,56],12),...bez([42,56],[52,65],[56,80],[56,100],12).slice(1)]];
case 'failure1':return [[...bez([0,0],[0,30],[40,25],[45,60],12),...bez([45,60],[48,85],[40,95],[40,112],12).slice(1)]];
case 'failure2':return [[...bez([0,0],[0,40],[0,45],[20,60],12),...bez([20,60],[30,68],[30,85],[28,106],12).slice(1)]];
case 'conflict0':return [[...bez([0,0],[0,25],[-28,28],[-28,45],10),...bez([-28,45],[-28,62],[28,61],[28,78],12).slice(1),...bez([28,78],[28,94],[0,94],[0,115],10).slice(1)]];
case 'conflict1':return [[...bez([0,0],[0,20],[-18,22],[-18,36],10),...bez([-18,36],[-18,50],[18,48],[18,62],10).slice(1),...bez([18,62],[18,76],[-18,74],[-18,88],10).slice(1),...bez([-18,88],[-18,100],[0,100],[0,112],10).slice(1)]];
case 'conflict2':return [[...bez([0,0],[0,25],[-35,35],[-25,60],12),...bez([-25,60],[-15,85],[25,80],[20,110],12).slice(1)]];
case 'sadness0':return [bez([0,0],[0,45],[40,78],[78,58],22)];
case 'sadness1':return [bez([0,0],[0,40],[55,70],[85,30],22)];
case 'sadness2':return [bez([0,0],[0,50],[30,80],[70,72],20)];
case 'friendship0':return [bez([0,0],[0,40],[-18,58],[-34,95]),bez([0,0],[0,40],[18,58],[34,95])];
case 'friendship1':return [bez([0,0],[0,40],[-15,60],[-28,105]),bez([0,0],[0,35],[22,45],[42,80])];
case 'friendship2':return [bez([0,0],[0,30],[-40,40],[-40,90]),bez([0,0],[0,30],[40,40],[40,90])];
// A turning point grows like a real lateral branch: the stem carries on, a side branch leaves at an angle.
case 'branch0':return [bez([0,0],[0,40],[4,70],[4,100]),bez([0,0],[0,30],[25,45],[50,80])];
case 'branch1':return [bez([0,0],[0,40],[-4,70],[-6,105]),bez([0,0],[0,25],[30,35],[60,60],16)];
case 'branch2':return [bez([0,0],[0,45],[6,75],[6,110]),bez([0,0],[0,40],[18,60],[38,100])];
case 'hope0':return [bez([0,0],[0,40],[-15,75],[-50,95],20)];
case 'hope1':return [[...bez([0,0],[0,30],[-40,50],[-20,95],16),...bez([-20,95],[-10,105],[-10,115],[-10,125],8).slice(1)]];
case 'hope2':return [bez([0,0],[0,50],[-30,90],[-30,125],20)];
case 'pause0':return [[point(0,0),point(0,40)]];
case 'pause1':return [[point(0,0),point(0,30)]];
case 'pause2':return [bez([0,0],[0,20],[8,30],[10,45],10)];
case 'leaf0':case 'leaf1':case 'leaf2':{const side=[18,0,-18][variant],twig=side?bez([0,ext],[0,ext+25],[side,ext+25],[side,ext+55],14):[point(0,ext),point(0,ext+55)];return [ext>.01?[point(0,0),...twig]:twig];}
default:throw Error('Unknown block type');}}
// Gravitropism: given the inlet's world heading (0 = up), a limb turns back toward vertical as it grows. Sadness weeps and Pause is cut, so they don't.
function paths(node,heading=0,ext=0){const base=node.type==='sadness'||node.type==='pause'?0:.55;return rawPaths(node.type,ext,node.variant||0).map((raw,arm)=>{const lift=arm&&node.type==='branch'?.15:base;/* a side branch keeps its angle; only leaders turn upward */const p=raw.map(v=>point(v.x*node.size*(node.mirror?-1:1),v.y*node.size));if(!lift)return p;const L=length(p),out=[p[0]];let s=0;for(let i=1;i<p.length;i++){const dx=p[i].x-p[i-1].x,dy=p[i].y-p[i-1].y,l=Math.hypot(dx,dy);s+=l;const c=Math.cos(heading),sn=Math.sin(heading),a=Math.atan2(-(c*dx-sn*dy),sn*dx+c*dy)*(1-lift*(s-l/2)/L)-heading,q=out[i-1];out.push(point(q.x-Math.sin(a)*l,q.y+Math.cos(a)*l));}return out;});}
function length(path){let l=0;for(let i=1;i<path.length;i++)l+=Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y);return l;}
function direction(p){const a=p[p.length-2],b=p[p.length-1],l=Math.hypot(b.x-a.x,b.y-a.y);return point((b.x-a.x)/l,(b.y-a.y)/l);}
function outputCount(node){return node.type==='leaf'||node.type==='pause'?0:node.type==='friendship'||node.type==='branch'?2:1;}
function descendants(design,id){const ids=new Set([id]);let change=true;while(change){change=false;for(const n of design.nodes)if(ids.has(n.parent)&&!ids.has(n.id)){ids.add(n.id);change=true;}}return ids;}
function occupied(design,id,port){return design.nodes.some(n=>n.parent===id&&n.port===port);}
function freePorts(design){return design.nodes.flatMap(n=>Array.from({length:outputCount(n)},(_,port)=>({node:n.id,port}))).filter(v=>!occupied(design,v.node,v.port));}
function transform(p,origin,angle){const c=Math.cos(angle),s=Math.sin(angle);return point(origin.x+c*p.x-s*p.y,origin.y+s*p.x+c*p.y);}
// Each Voice leaf's straight twig (ext) is lengthened so the whole root-to-leaf pipe resonates at the leaf's final note, an octave or more lower when the path is already longer than that note's pipe.
// The twig stays printable (EXT_MAX), so when no octave of the wanted note fits, the leaf takes the nearest home-chord tone (C E G A in C) that does; the score shows that tuned note.
const EXT_MAX=160;
function soundSpeed(design){return (331.3+.606*(design.temp??20))*1000;}
function tune(n,heading,distance,want,bore,c=343000,used=new Set()){const base=length(paths(n,heading,0)[0]),extFor=f=>c/(4*f)+10-.6*bore/2-distance-base,pc=x=>Music.midi(x.p,x.acc,want.key)%12,ok=c=>{const e=extFor(Music.hz(c.p,c.acc,want.key));return e>=0&&e<=EXT_MAX;},same=Array.from({length:6},(_,k)=>({p:want.p-7*k,acc:want.acc})),tones=[];if(!want.edited)for(let p=-35;p<=14;p++)if([0,2,4,5].includes((p%7+7)%7))tones.push({p,acc:0});const far=c=>{const d=Math.log2(Music.hz(c.p,c.acc,want.key)/want.hz);return Math.abs(d-Math.round(d));};
 const fresh=x=>!used.has(pc(x)),reach=tones.filter(ok).sort((a,b)=>far(a)-far(b)),pick=want.edited?same.find(ok):same.find(x=>ok(x)&&fresh(x))||reach.find(fresh)||same.find(ok)||reach[0];if(pick)used.add(pc(pick));if(!pick){const e=extFor(Music.hz(same[same.length-1].p,want.acc,want.key));return {ext:clamp(e,0,EXT_MAX),hz:null,exact:false};}const f=Music.hz(pick.p,pick.acc,want.key);return {ext:extFor(f),hz:f,exact:true,retuned:pick.acc!==want.acc||((pick.p-want.p)%7+7)%7!==0,scoreP:pick.p+7*Math.round((want.p-pick.p)/7)};}
function layout(design){const used=new Set(),result=new Map(),notes=design.nodes.some(n=>n.type==='leaf')?Music.leafNotes(design):new Map();function visit(n){if(result.has(n.id))return result.get(n.id);const parent=n.parent?visit(design.nodes.find(v=>v.id===n.parent)):null;const port=parent?parent.outputs[n.port]:{point:point(0,0),angle:0,distance:0};if(!port)throw Error('Invalid connection');const tuned=n.type==='leaf'&&notes.has(n.id)?tune(n,port.angle,port.distance,notes.get(n.id),design.print.bore,soundSpeed(design),used):null,ps=paths(n,port.angle,tuned?.ext||0),world=ps.map(p=>p.map(v=>transform(v,port.point,port.angle)));const outputs=ps.map((p,i)=>{const d=direction(p),wd=transform(d,point(0,0),port.angle);return {point:world[i][world[i].length-1],angle:Math.atan2(-wd.x,wd.y),distance:port.distance+length(p)};});const item={node:n,tuned,ext:tuned?.ext||0,paths:world,localPaths:ps,origin:port.point,angle:port.angle,outputs,distance:port.distance+length(ps[0])};result.set(n.id,item);return item;}for(const n of design.nodes)visit(n);return result;}
function newNode(type,parent=null,port=0,id){return {id:id||'n'+Math.random().toString(36).slice(2,10),type,parent,port,size:1,mirror:false,label:TYPES[type].label,note:'',seed:0,notes:null,variant:0,intensity:2,bloom:'none'};}
function empty(){return {version:2,title:'My life tree',nodes:[],wind:{speed:5,gust:45,direction:0},print:{bore:14,wall:2.4,clearance:.3,bedX:220,bedY:220,bedZ:250,foliage:true,scale:1},tree:DEFAULT_TREE,temp:20,octave:0,valve:'cascade',music:{key:'C',tempo:84,program:-1}};}
function sample(){const d=empty();d.title='A life, still unfolding';const add=(type,parent,port=0,mirror=false)=>{const n=newNode(type,parent,port,'n'+(d.nodes.length+1));n.mirror=mirror;d.nodes.push(n);return n.id;};const a=add('growth',null),b=add('friendship',a),c=add('conflict',b,0),e=add('success',b,1),f=add('leaf',c),g=add('friendship',e),h=add('sadness',g,0,true),i=add('failure',g,1),j=add('hope',h,0,true),k=add('leaf',j),l=add('friendship',i),m=add('pause',l,0);return d;}
function validate(value){if(!value||value.version!==2||!Array.isArray(value.nodes)||value.nodes.length>48)throw Error('Choose a Life Tree v2 JSON file with at most 48 blocks.');const d=empty();d.title=typeof value.title==='string'?value.title.slice(0,90):d.title;const ids=new Set();d.nodes=value.nodes.map(n=>{if(!n||typeof n.id!=='string'||!(/^[A-Za-z0-9_-]{1,60}$/).test(n.id)||ids.has(n.id)||!TYPES[n.type])throw Error('Invalid or duplicate block.');ids.add(n.id);return {id:n.id,type:n.type,parent:typeof n.parent==='string'?n.parent:null,port:Number.isInteger(n.port)?n.port:0,size:clamp(Number(n.size)||1,.65,1.5),mirror:!!n.mirror,label:typeof n.label==='string'?n.label.slice(0,60):TYPES[n.type].label,note:typeof n.note==='string'?n.note.slice(0,600):'',seed:Number.isInteger(n.seed)&&n.seed>=0&&n.seed<1e6?n.seed:0,variant:[0,1,2].includes(n.variant)?n.variant:0,intensity:[1,2,3].includes(n.intensity)?n.intensity:2,bloom:BLOOMS.includes(n.bloom)?n.bloom:'none',notes:Music.validNotes(n.notes)?n.notes.map(x=>({p:x.p,acc:x.acc,len:x.len})):null};});if(d.nodes.length&&d.nodes.filter(n=>n.parent===null).length!==1)throw Error('A tree needs exactly one root.');const used=new Set();for(const n of d.nodes){if(n.parent){const p=d.nodes.find(v=>v.id===n.parent);if(!p||n.port<0||n.port>=outputCount(p))throw Error('A block is attached to a missing or closed port.');const key=n.parent+':'+n.port;if(used.has(key))throw Error('Two blocks occupy one port.');used.add(key);}const seen=new Set([n.id]);let p=n;while(p.parent){if(seen.has(p.parent))throw Error('The tree contains a connection cycle.');seen.add(p.parent);p=d.nodes.find(v=>v.id===p.parent);if(!p)break;}}
for(const [k,min,max] of [['speed',0,14],['gust',0,100],['direction',0,359]])d.wind[k]=clamp(Number(value.wind?.[k])||0,min,max);
for(const [k,min,max] of [['bore',10,24],['wall',2,4],['clearance',.15,.6],['bedX',100,500],['bedY',100,500],['bedZ',100,600]])if(Number.isFinite(value.print?.[k]))d.print[k]=clamp(value.print[k],min,max);d.print.foliage=value.print?.foliage!==false;d.print.scale=SCALES.some(s=>s.k===Number(value.print?.scale))?Number(value.print.scale):1;if(TREES[value.tree])d.tree=value.tree;d.octave=clamp(Math.round(Number(value.octave)||0),-2,0);if(VALVES.includes(value.valve))d.valve=value.valve;{const m=Music.settings(value);d.music={key:m.key,tempo:m.tempo,program:m.program,...(Music.validTheme(value.music?.theme)?{theme:m.theme}:{})};}if(Number.isFinite(value.temp))d.temp=clamp(value.temp,-10,45);return d;}
function note(f){const m=69+12*Math.log2(f/440),n=Math.round(m),names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];return {name:names[(n%12+12)%12]+(Math.floor(n/12)-1),cents:Math.round((m-n)*100)};}
// Score steps for tuned leaves, so the sheet shows exactly what each printed pipe plays.
function leafSteps(lay){return new Map([...lay.values()].filter(i=>i.tuned?.exact&&i.tuned.scoreP!==undefined).map(i=>[i.node.id,i.tuned.scoreP]));}
function resonance(item,design){const r=design.print.bore/2;return soundSpeed(design)/(4*(Math.max(20,item.distance-10)+.6*r));}
// Joints come in standard sizes (S..3XL, outer collar radius in mm) so clips are interchangeable like LEGO parts.
const JOINTS=[12.5,16,20,24,28,32],JOINT_NAMES=['S','M','L','XL','2XL','3XL'];
function joint(r){const i=JOINTS.findIndex(j=>j>=r-1e-9);const k=i<0?JOINTS.length-1:i;return {radius:JOINTS[k],name:JOINT_NAMES[k]};}
function joints(node,settings,g){const min=settings.bore/2+settings.wall*2+settings.clearance,R=settings.bore/2+settings.wall;return {inlet:joint(Math.max(min,g?.in||0)),outlets:Array.from({length:outputCount(node)},(_,i)=>joint(Math.max(min,g?.out?.[i]||R)))};}
// Pipe-model taper: a limb is as thick as the tips it carries. Only the outer wall grows; bore and connector stay standard.
const SPIGOT=12;
function tips(design,id,port){const child=design.nodes.find(n=>n.parent===id&&n.port===port);if(!child)return 1;let t=0;for(let i=0;i<outputCount(child);i++)t+=tips(design,child.id,i);return t||1;}
function remaining(design,node,lay){const item=lay.get(node.id);if(!item)return 0;return Math.max(...item.localPaths.map((p,i)=>{const child=i<outputCount(node)?design.nodes.find(n=>n.parent===node.id&&n.port===i):null;return length(p)+(child?remaining(design,child,lay):0);}));}
function girth(design,node,settings=design.print,lay=layout(design)){const R=settings.bore/2+settings.wall,item=lay.get(node.id),rad=(t,rem)=>R*Math.min(3.2,Math.sqrt(t)*(1+.6*rem/(rem+200))),open=outputCount(node),arms=(item?.localPaths||paths(node)).map((p,i)=>{const child=i<open?design.nodes.find(n=>n.parent===node.id&&n.port===i):null;return {tips:i<open?tips(design,node.id,i):1,after:child?remaining(design,child,lay):0,L:length(p)};}),total=open?arms.reduce((a,b)=>a+b.tips,0):1,inR=rad(total,remaining(design,node,lay));return {R,in:inR,out:open?arms.map(a=>rad(a.tips,a.after)):[],arms,rad,heading:item?.angle||0,ext:item?.ext||0};}
function tubes(node,settings,g){const R=settings.bore/2+settings.wall,rIn=g?.in||R,open=outputCount(node)>0;return paths(node,g?.heading,g?.ext).map((points,i)=>{const s=[0];for(let j=1;j<points.length;j++)s.push(s[j-1]+Math.hypot(points[j].x-points[j-1].x,points[j].y-points[j-1].y));const L=s[s.length-1],rOut=open?g?.out?.[i]||R:R,arm=g?.arms?.[i],own=arm?at=>g.rad(arm.tips,arm.after+L-at):()=>R,B=outputCount(node)>1?.25*L:0;return {points,s,L,open,rOut,radius:arm?at=>at<B?rIn+(own(B)-rIn)*at/B:own(at):()=>R};});}
function componentBounds(node,settings,g){const ps=paths(node,g?.heading,g?.ext),j=joints(node,settings,g),flange=Math.max(j.inlet.radius,...j.outlets.map(o=>o.radius))+2,R=Math.max(settings.bore/2+settings.wall,g?.in||0,...(g?.out||[]),flange),outer=flange;let minX=-outer,maxX=outer,minY=-12,maxY=0;for(const p of ps)for(const v of p){minX=Math.min(minX,v.x-R);maxX=Math.max(maxX,v.x+R);minY=Math.min(minY,v.y-R);maxY=Math.max(maxY,v.y+R);}return {minX,maxX,minY,maxY,width:maxX-minX,depth:maxY-minY,height:outer*2};}
// Note valve: the wind is cut on and off so each voice speaks as a note (fast onset, short decay, rest) instead of a drone.
const VALVES=['off','pulse','cascade'],VALVE={attack:.06,hold:.7,release:.25,rest:.5},VALVE_PERIOD=VALVE.attack+VALVE.hold+VALVE.release+VALVE.rest;
function valveGate(t){const {attack,hold,release}=VALVE,u=(t%VALVE_PERIOD+VALVE_PERIOD)%VALVE_PERIOD,s=x=>x*x*(3-2*x),onset=u<attack+.1;if(u<attack)return {gate:s(u/attack),onset};if(u<attack+hold)return {gate:1,onset};if(u<attack+hold+release)return {gate:s(1-(u-attack-hold)/release),onset};return {gate:0,onset};}
// Straight parts print standing on their socket; every bent tube is split at the bore centre plane so no support ever forms inside the air channel.
function printPlan(node,g){return node.type==='pause'||node.type==='growth'&&Math.abs(g?.heading||0)<1e-6?'upright':'split';}
function printBounds(node,settings,g){const b=componentBounds(node,settings,g);return printPlan(node,g)==='upright'?{...b,depth:b.height,height:b.depth}:{...b,height:b.height/2};}
function bedFit(bounds,p){return (bounds.width<=p.bedX&&bounds.depth<=p.bedY||bounds.width<=p.bedY&&bounds.depth<=p.bedX)&&bounds.height<=p.bedZ;}
return {TREES,DEFAULT_TREE,LEAVES,LEAF_MM,SPRAY,sprayKind,spray,foliagePlan,assembly,SCALES,scaleOf,printSize,TYPES,clamp,paths,length,direction,outputCount,descendants,occupied,freePorts,transform,newNode,empty,sample,validate,layout,note,resonance,componentBounds,bedFit,BLOOMS,JOINTS,JOINT_NAMES,joint,joints,VALVES,VALVE_PERIOD,valveGate,printPlan,printBounds,SPIGOT,girth,tubes,leafSteps,EXT_MAX};
});
