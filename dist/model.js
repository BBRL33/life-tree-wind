/* Shared geometry for the editor, sound estimates, and component export. Units: mm. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TreeModel=api;})(typeof self!=='undefined'?self:this,function(){
'use strict';
const TYPES={
 growth:{label:'Growth',icon:'↑',color:'#557862',description:'A steady stretch. Choose where it leads.'},
 success:{label:'Success',icon:'↗',color:'#a17c36',description:'A step forward, on your own terms.'},
 failure:{label:'Failure',icon:'↶',color:'#a36550',description:'A reversal that turns back toward the light.'},
 conflict:{label:'Conflict',icon:'ϟ',color:'#8a6882',description:'Different directions pulling on the same path.'},
 sadness:{label:'Sadness',icon:'⌁',color:'#627f95',description:'A path that bends downward still belongs to the tree.'},
 friendship:{label:'Friendship',icon:'⑂',color:'#5e8f83',description:'One shared path makes room for two.'},
 hope:{label:'Hope',icon:'⤴',color:'#819556',description:'A return toward an opening.'},
 leaf:{label:'Voice leaf',icon:'♧',color:'#527c64',description:'An experimental wind window at the end of a path.'},
 flower:{label:'Flower',icon:'✿',color:'#b46a7a',description:'Something that opened up. It ends a path in bloom.'},
 fruit:{label:'Fruit',icon:'◉',color:'#b4553b',description:'Something a path gave back. It hangs from the end.'},
 pause:{label:'Pause',icon:'⊣',color:'#8b8073',description:'A pruned end. You can replace it when you are ready.'}
};
// Ends close a path. Flower and fruit close their air channel after `pipe` mm and continue as a thin solid stalk.
const ENDS={leaf:{},pause:{},flower:{pipe:20,stalk:.36},fruit:{pipe:18,stalk:.3}};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const point=(x,y)=>({x,y});
function bez(a,b,c,d,n=18){const p=[];for(let i=0;i<=n;i++){const t=i/n,s=1-t;p.push(point(s*s*s*a[0]+3*s*s*t*b[0]+3*s*t*t*c[0]+t*t*t*d[0],s*s*s*a[1]+3*s*s*t*b[1]+3*s*t*t*c[1]+t*t*t*d[1]));}return p;}
function rawPaths(type){switch(type){
case 'growth':return [[point(0,0),point(0,100)]];
case 'success':return [bez([0,0],[0,45],[40,50],[52,105])];
case 'failure':return [bez([0,0],[0,92],[48,104],[52,52],22).concat(bez([52,52],[55,12],[92,12],[92,62],18).slice(1))];
case 'conflict':return [[...bez([0,0],[0,25],[-28,28],[-28,45],10),...bez([-28,45],[-28,62],[28,61],[28,78],12).slice(1),...bez([28,78],[28,94],[0,94],[0,115],10).slice(1)]];
case 'sadness':return [bez([0,0],[0,70],[-28,98],[-58,78],20).concat(bez([-58,78],[-84,60],[-98,22],[-96,60],18).slice(1))];
case 'friendship':return [bez([0,0],[0,42],[-26,50],[-46,94]),bez([0,0],[0,42],[26,50],[46,94])];
case 'hope':return [bez([0,0],[0,45],[-45,30],[-45,70],16).concat(bez([-45,70],[-45,105],[15,100],[15,130],18).slice(1))];
case 'pause':return [[point(0,0),point(0,42)]];
case 'leaf':return [bez([0,0],[0,25],[18,25],[18,55],14)];
case 'flower':return [bez([0,0],[0,20],[-8,32],[-8,56],14)];
case 'fruit':return [bez([0,0],[0,22],[22,42],[30,16],16)];
default:throw Error('Unknown block type');}}
// Even 4 mm spacing, so the growth bend below stays smooth and a straight block can bend too.
function resample(p,step=4){const out=[p[0]];let carry=0;for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],l=Math.hypot(b.x-a.x,b.y-a.y);let at=step-carry;while(at<l-1e-9){out.push(point(a.x+(b.x-a.x)*at/l,a.y+(b.y-a.y)*at/l));at+=step;}carry=l-(at-step);}const last=p[p.length-1],e=out[out.length-1];if(Math.hypot(last.x-e.x,last.y-e.y)>1e-6)out.push(last);return out;}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),LEAN=.72,TIP_LEAN=.95,PULL=.18;
/* Growth toward the light. heading is the world angle at the inlet (0 = up, positive = leaning left).
   Branch ends lean at most LEAN from vertical and fruit hangs straight down. The correction grows toward
   the tip and keeps every segment's length, so path length and estimated pitch do not change. */
function orient(p,heading,type){const seg=[];let total=0;for(let i=1;i<p.length;i++){const dx=p[i].x-p[i-1].x,dy=p[i].y-p[i-1].y,l=Math.hypot(dx,dy);seg.push({a:Math.atan2(-dx,dy),l});total+=l;}
 const end=wrap(heading+seg[seg.length-1].a),limit=ENDS[type]?TIP_LEAN:LEAN,goal=type==='fruit'?Math.PI:clamp(end*(1-PULL),-limit,limit),delta=wrap(goal-end);if(Math.abs(delta)<1e-6)return p;
 const out=[point(0,0)];let s=0;for(const g of seg){const a=g.a+delta*Math.pow((s+g.l/2)/total,1.5),e=out[out.length-1];s+=g.l;out.push(point(e.x-Math.sin(a)*g.l,e.y+Math.cos(a)*g.l));}return out;}
function paths(node,heading=0){return rawPaths(node.type).map(p=>orient(resample(p.map(v=>point(v.x*node.size*(node.mirror?-1:1),v.y*node.size))),heading,node.type));}
function length(path){let l=0;for(let i=1;i<path.length;i++)l+=Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y);return l;}
function direction(p){const a=p[p.length-2],b=p[p.length-1],l=Math.hypot(b.x-a.x,b.y-a.y);return point((b.x-a.x)/l,(b.y-a.y)/l);}
function outputCount(node){return ENDS[node.type]?0:node.type==='friendship'?2:1;}
function descendants(design,id){const ids=new Set([id]);let change=true;while(change){change=false;for(const n of design.nodes)if(ids.has(n.parent)&&!ids.has(n.id)){ids.add(n.id);change=true;}}return ids;}
function occupied(design,id,port){return design.nodes.some(n=>n.parent===id&&n.port===port);}
function freePorts(design){return design.nodes.flatMap(n=>Array.from({length:outputCount(n)},(_,port)=>({node:n.id,port}))).filter(v=>!occupied(design,v.node,v.port));}
function transform(p,origin,angle){const c=Math.cos(angle),s=Math.sin(angle);return point(origin.x+c*p.x-s*p.y,origin.y+s*p.x+c*p.y);}
/* Wood thickness follows the load a point carries: the centreline length beyond it, as in Leonardo's
   rule that a tree's cross-section is shared out among its branches. The trunk is thickest, twigs are
   the bare pipe, and the radius is continuous across every joint. The air bore never changes. */
const BUD=30,LOAD0=150,TAPER=.38,THICK=2.4;
function outer(load,print){return (print.bore/2+print.wall)*clamp(Math.pow(Math.max(load,1)/LOAD0,TAPER),1,THICK);}
function arcs(p){const s=[0];for(let i=1;i<p.length;i++)s.push(s[i-1]+Math.hypot(p[i].x-p[i-1].x,p[i].y-p[i-1].y));return s;}
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function layout(design){const result=new Map();function visit(n){if(result.has(n.id))return result.get(n.id);const parent=n.parent?visit(design.nodes.find(v=>v.id===n.parent)):null;const port=parent?parent.outputs[n.port]:{point:point(0,0),angle:0,distance:0};if(!port)throw Error('Invalid connection');const ps=paths(n,port.angle),world=ps.map(p=>p.map(v=>transform(v,port.point,port.angle)));const outputs=ps.map((p,i)=>{const d=direction(p),wd=transform(d,point(0,0),port.angle);return {point:world[i][world[i].length-1],angle:Math.atan2(-wd.x,wd.y),distance:port.distance+length(p)};});const item={node:n,paths:world,localPaths:ps,origin:port.point,angle:port.angle,outputs,distance:port.distance+length(ps[0])};result.set(n.id,item);return item;}for(const n of design.nodes)visit(n);
 const load=item=>{if(item.load)return item.load.in;const out=item.localPaths.map((_,k)=>{const c=design.nodes.find(v=>v.parent===item.node.id&&v.port===k);return c?load(result.get(c.id)):ENDS[item.node.type]?0:BUD;}),lens=item.localPaths.map(length);item.load={out,lens,in:lens.reduce((a,b)=>a+b,0)+out.reduce((a,b)=>a+b,0)};return item.load.in;};
 for(const item of result.values()){load(item);const {out,lens}=item.load,end=ENDS[item.node.type],r0=design.print.bore/2+design.print.wall;
  item.radii=item.localPaths.map((p,k)=>arcs(p).map(s=>{let l=out[k]+lens[k]-s;if(lens.length>1)l+=(1-smooth(0,lens[k]*.45,s))*(out[1-k]+lens[1-k]);const r=outer(l,design.print);return end?.stalk?r+(r0*end.stalk-r)*smooth(end.pipe*item.node.size,(end.pipe+10)*item.node.size,s):r;}));
  item.inlet=item.radii[0][0];item.pipe=end?.pipe?end.pipe*item.node.size:Infinity;}
 return result;}
/* Root base, sized to the root part's inlet radius: a disc, a peg for the root socket, a skirt that flares
   around that socket like a trunk meeting the ground, and five surface roots (arcs from angle a to b). */
function base(print,inlet=print.bore/2+print.wall){const socket=inlet+print.clearance+print.wall,ring=socket+print.clearance,disc=Math.max(45,socket*2.8);
 return {inlet,socket,ring,disc,flare:Math.min(10,inlet*.45),spread:inlet*.45,root:[inlet*.4,2],roots:Array.from({length:5},(_,i)=>{const a=i*2*Math.PI/5+.3;return {a,b:a+(i%2?.3:-.3),r0:ring+inlet*.4+.5,r1:disc*.92};})};}
// A block on its own, rooted and upright: for single-part export and dimensions.
function part(node,print){return layout({print,nodes:[{...node,parent:null,port:0}]}).get(node.id);}
// Flower: a tulip cup opening along the end. Fruit: a sphere hanging below the stalk. Local part frame, or world.
function ornament(item,world=false){const n=item.node,p=(world?item.paths:item.localPaths)[0],e=p[p.length-1],v=direction(p),s=n.size;
 if(n.type==='flower')return {type:'flower',at:e,dir:v,rim:18*s,depth:24*s,base:item.radii[0][p.length-1]};
 if(n.type==='fruit')return {type:'fruit',at:point(e.x+v.x*12*s,e.y+v.y*12*s),dir:v,radius:13*s};
 return null;}
function newNode(type,parent=null,port=0,id){return {id:id||'n'+Math.random().toString(36).slice(2,10),type,parent,port,size:1,mirror:false,label:TYPES[type].label,note:''};}
function empty(){return {version:2,title:'My life tree',nodes:[],wind:{speed:5,gust:45,direction:0},print:{bore:14,wall:2.4,clearance:.3,bedX:220,bedY:220,bedZ:250},octave:0,music:{scale:'pentatonic'}};}
function sample(){const d=empty();d.title='A life, still unfolding';const add=(type,parent,port=0,mirror=false,size=1)=>{const n=newNode(type,parent,port,'n'+(d.nodes.length+1));n.mirror=mirror;n.size=size;d.nodes.push(n);return n.id;};
 const a=add('growth',null,0,false,1.3),b=add('friendship',a),c=add('success',b,0,true),e=add('friendship',c),f=add('conflict',e,0);add('leaf',f);const x=add('friendship',e,1,false,.8);add('fruit',x,0,true);add('leaf',x,1);
 const h=add('success',b,1),i=add('friendship',h),j=add('sadness',i,0),k=add('hope',j),l=add('friendship',k);add('leaf',l,0);
 const n=add('failure',i,1,true),o=add('friendship',n);add('flower',o,0);add('pause',o,1);return d;}
function validate(value){if(!value||value.version!==2||!Array.isArray(value.nodes)||value.nodes.length>48)throw Error('Choose a Life Tree v2 JSON file with at most 48 blocks.');const d=empty();d.title=typeof value.title==='string'?value.title.slice(0,90):d.title;const ids=new Set();d.nodes=value.nodes.map(n=>{if(!n||typeof n.id!=='string'||!(/^[A-Za-z0-9_-]{1,60}$/).test(n.id)||ids.has(n.id)||!TYPES[n.type])throw Error('Invalid or duplicate block.');ids.add(n.id);return {id:n.id,type:n.type,parent:typeof n.parent==='string'?n.parent:null,port:Number.isInteger(n.port)?n.port:0,size:clamp(Number(n.size)||1,.65,1.5),mirror:!!n.mirror,label:typeof n.label==='string'?n.label.slice(0,60):TYPES[n.type].label,note:typeof n.note==='string'?n.note.slice(0,600):''};});if(d.nodes.length&&d.nodes.filter(n=>n.parent===null).length!==1)throw Error('A tree needs exactly one root.');const used=new Set();for(const n of d.nodes){if(n.parent){const p=d.nodes.find(v=>v.id===n.parent);if(!p||n.port<0||n.port>=outputCount(p))throw Error('A block is attached to a missing or closed port.');const key=n.parent+':'+n.port;if(used.has(key))throw Error('Two blocks occupy one port.');used.add(key);}const seen=new Set([n.id]);let p=n;while(p.parent){if(seen.has(p.parent))throw Error('The tree contains a connection cycle.');seen.add(p.parent);p=d.nodes.find(v=>v.id===p.parent);if(!p)break;}}
for(const [k,min,max] of [['speed',0,14],['gust',0,100],['direction',0,359]])d.wind[k]=clamp(Number(value.wind?.[k])||0,min,max);
for(const [k,min,max] of [['bore',10,24],['wall',2,4],['clearance',.15,.6],['bedX',100,500],['bedY',100,500],['bedZ',100,600]])if(Number.isFinite(value.print?.[k]))d.print[k]=clamp(value.print[k],min,max);d.octave=clamp(Math.round(Number(value.octave)||0),-2,0);if(['pentatonic','major','minor','dorian','whole'].includes(value.music?.scale))d.music.scale=value.music.scale;return d;}
function note(f){const m=69+12*Math.log2(f/440),n=Math.round(m),names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];return {name:names[(n%12+12)%12]+(Math.floor(n/12)-1),cents:Math.round((m-n)*100)};}
function resonance(item,design){const r=design.print.bore/2;return 343000/(4*(Math.max(20,item.distance-10)+.6*r));}
// Accepts a layout item (as placed in the tree) or a bare node (printed upright on its own).
function componentBounds(x,settings){const it=x.localPaths?x:part(x,settings),socket=it.inlet+settings.clearance+settings.wall,o=ornament(it);let minX=-socket,maxX=socket,minY=-12,maxY=0,z=socket;
 it.localPaths.forEach((p,k)=>p.forEach((v,i)=>{const r=it.radii[k][i];minX=Math.min(minX,v.x-r);maxX=Math.max(maxX,v.x+r);minY=Math.min(minY,v.y-r);maxY=Math.max(maxY,v.y+r);}));
 if(o){const r=o.type==='fruit'?o.radius:o.rim+2,c=o.type==='fruit'?o.at:point(o.at.x+o.dir.x*o.depth/2,o.at.y+o.dir.y*o.depth/2),reach=o.type==='fruit'?r:Math.hypot(o.depth/2,r);minX=Math.min(minX,c.x-reach);maxX=Math.max(maxX,c.x+reach);minY=Math.min(minY,c.y-reach);maxY=Math.max(maxY,c.y+reach);z=Math.max(z,r);}
 return {minX,maxX,minY,maxY,width:maxX-minX,depth:maxY-minY,height:z*2,center:z};}
function bedFit(bounds,p){return (bounds.width<=p.bedX&&bounds.depth<=p.bedY||bounds.width<=p.bedY&&bounds.depth<=p.bedX)&&bounds.height<=p.bedZ;}
return {TYPES,ENDS,clamp,paths,outer,part,ornament,base,length,direction,outputCount,descendants,occupied,freePorts,transform,newNode,empty,sample,validate,layout,note,resonance,componentBounds,bedFit};
});
