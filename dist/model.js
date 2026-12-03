/* Shared geometry for the editor, sound estimates, and component export. Units: mm. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TreeModel=api;})(typeof self!=='undefined'?self:this,function(){
'use strict';
const TYPES={
 growth:{label:'Growth',icon:'↑',color:'#557862',description:'A steady stretch. Choose where it leads.'},
 success:{label:'Success',icon:'↗',color:'#a17c36',description:'A step forward, on your own terms.'},
 failure:{label:'Failure',icon:'↶',color:'#a36550',description:'A reversal can become the start of another route.'},
 conflict:{label:'Conflict',icon:'ϟ',color:'#8a6882',description:'Different directions pulling on the same path.'},
 sadness:{label:'Sadness',icon:'⌁',color:'#627f95',description:'A path that bends downward still belongs to the tree.'},
 friendship:{label:'Friendship',icon:'⑂',color:'#5e8f83',description:'One shared path makes room for two.'},
 hope:{label:'Hope',icon:'⤴',color:'#819556',description:'A return toward an opening.'},
 pause:{label:'Pause / block',icon:'⊣',color:'#8b8073',description:'A closed end. You can replace it when you are ready.'},
 leaf:{label:'Voice leaf',icon:'♧',color:'#527c64',description:'An experimental wind window at the end of a path.'}
};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const point=(x,y)=>({x,y});
function bez(a,b,c,d,n=18){const p=[];for(let i=0;i<=n;i++){const t=i/n,s=1-t;p.push(point(s*s*s*a[0]+3*s*s*t*b[0]+3*s*t*t*c[0]+t*t*t*d[0],s*s*s*a[1]+3*s*s*t*b[1]+3*s*t*t*c[1]+t*t*t*d[1]));}return p;}
function rawPaths(type){switch(type){
case 'growth':return [[point(0,0),point(0,100)]];
case 'success':return [bez([0,0],[0,45],[50,50],[50,105])];
case 'failure':return [bez([0,0],[0,110],[75,110],[75,35],28)];
case 'conflict':return [[...bez([0,0],[0,25],[-28,28],[-28,45],10),...bez([-28,45],[-28,62],[28,61],[28,78],12).slice(1),...bez([28,78],[28,94],[0,94],[0,115],10).slice(1)]];
case 'sadness':return [bez([0,0],[0,100],[-65,100],[-65,35],26)];
case 'friendship':return [bez([0,0],[0,55],[-40,45],[-45,95]),bez([0,0],[0,55],[40,45],[45,95])];
case 'hope':return [bez([0,0],[0,45],[-45,30],[-45,70],16).concat(bez([-45,70],[-45,105],[15,100],[15,130],18).slice(1))];
case 'pause':return [[point(0,0),point(0,55)]];
case 'leaf':return [bez([0,0],[0,25],[18,25],[18,55],14)];
default:throw Error('Unknown block type');}}
function paths(node){return rawPaths(node.type).map(p=>p.map(v=>point(v.x*node.size*(node.mirror?-1:1),v.y*node.size)));}
function length(path){let l=0;for(let i=1;i<path.length;i++)l+=Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y);return l;}
function direction(p){const a=p[p.length-2],b=p[p.length-1],l=Math.hypot(b.x-a.x,b.y-a.y);return point((b.x-a.x)/l,(b.y-a.y)/l);}
function outputCount(node){return node.type==='leaf'||node.type==='pause'?0:node.type==='friendship'?2:1;}
function descendants(design,id){const ids=new Set([id]);let change=true;while(change){change=false;for(const n of design.nodes)if(ids.has(n.parent)&&!ids.has(n.id)){ids.add(n.id);change=true;}}return ids;}
function occupied(design,id,port){return design.nodes.some(n=>n.parent===id&&n.port===port);}
function freePorts(design){return design.nodes.flatMap(n=>Array.from({length:outputCount(n)},(_,port)=>({node:n.id,port}))).filter(v=>!occupied(design,v.node,v.port));}
function transform(p,origin,angle){const c=Math.cos(angle),s=Math.sin(angle);return point(origin.x+c*p.x-s*p.y,origin.y+s*p.x+c*p.y);}
function layout(design){const result=new Map();function visit(n){if(result.has(n.id))return result.get(n.id);const parent=n.parent?visit(design.nodes.find(v=>v.id===n.parent)):null;const port=parent?parent.outputs[n.port]:{point:point(0,0),angle:0,distance:0};if(!port)throw Error('Invalid connection');const ps=paths(n),world=ps.map(p=>p.map(v=>transform(v,port.point,port.angle)));const outputs=ps.map((p,i)=>{const d=direction(p),wd=transform(d,point(0,0),port.angle);return {point:world[i][world[i].length-1],angle:Math.atan2(-wd.x,wd.y),distance:port.distance+length(p)};});const item={node:n,paths:world,localPaths:ps,origin:port.point,angle:port.angle,outputs,distance:port.distance+length(ps[0])};result.set(n.id,item);return item;}for(const n of design.nodes)visit(n);return result;}
function newNode(type,parent=null,port=0,id){return {id:id||'n'+Math.random().toString(36).slice(2,10),type,parent,port,size:1,mirror:false,label:TYPES[type].label,note:''};}
function empty(){return {version:2,title:'My life tree',nodes:[],wind:{speed:5,gust:45,direction:0},print:{bore:14,wall:2.4,clearance:.3,bedX:220,bedY:220,bedZ:250},octave:0,music:{scale:'pentatonic'}};}
function sample(){const d=empty();d.title='A life, still unfolding';const add=(type,parent,port=0,mirror=false)=>{const n=newNode(type,parent,port,'n'+(d.nodes.length+1));n.mirror=mirror;d.nodes.push(n);return n.id;};const a=add('growth',null),b=add('friendship',a),c=add('conflict',b,0),e=add('success',b,1),f=add('leaf',c),g=add('friendship',e),h=add('sadness',g,0),i=add('failure',g,1),j=add('hope',h),k=add('leaf',j),l=add('friendship',i),m=add('pause',l,0);return d;}
function validate(value){if(!value||value.version!==2||!Array.isArray(value.nodes)||value.nodes.length>48)throw Error('Choose a Life Tree v2 JSON file with at most 48 blocks.');const d=empty();d.title=typeof value.title==='string'?value.title.slice(0,90):d.title;const ids=new Set();d.nodes=value.nodes.map(n=>{if(!n||typeof n.id!=='string'||!(/^[A-Za-z0-9_-]{1,60}$/).test(n.id)||ids.has(n.id)||!TYPES[n.type])throw Error('Invalid or duplicate block.');ids.add(n.id);return {id:n.id,type:n.type,parent:typeof n.parent==='string'?n.parent:null,port:Number.isInteger(n.port)?n.port:0,size:clamp(Number(n.size)||1,.65,1.5),mirror:!!n.mirror,label:typeof n.label==='string'?n.label.slice(0,60):TYPES[n.type].label,note:typeof n.note==='string'?n.note.slice(0,600):''};});if(d.nodes.length&&d.nodes.filter(n=>n.parent===null).length!==1)throw Error('A tree needs exactly one root.');const used=new Set();for(const n of d.nodes){if(n.parent){const p=d.nodes.find(v=>v.id===n.parent);if(!p||n.port<0||n.port>=outputCount(p))throw Error('A block is attached to a missing or closed port.');const key=n.parent+':'+n.port;if(used.has(key))throw Error('Two blocks occupy one port.');used.add(key);}const seen=new Set([n.id]);let p=n;while(p.parent){if(seen.has(p.parent))throw Error('The tree contains a connection cycle.');seen.add(p.parent);p=d.nodes.find(v=>v.id===p.parent);if(!p)break;}}
for(const [k,min,max] of [['speed',0,14],['gust',0,100],['direction',0,359]])d.wind[k]=clamp(Number(value.wind?.[k])||0,min,max);
for(const [k,min,max] of [['bore',10,24],['wall',2,4],['clearance',.15,.6],['bedX',100,500],['bedY',100,500],['bedZ',100,600]])if(Number.isFinite(value.print?.[k]))d.print[k]=clamp(value.print[k],min,max);d.octave=clamp(Math.round(Number(value.octave)||0),-2,0);if(['pentatonic','major','minor','dorian','whole'].includes(value.music?.scale))d.music.scale=value.music.scale;return d;}
function note(f){const m=69+12*Math.log2(f/440),n=Math.round(m),names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];return {name:names[(n%12+12)%12]+(Math.floor(n/12)-1),cents:Math.round((m-n)*100)};}
function resonance(item,design){const r=design.print.bore/2;return 343000/(4*(Math.max(20,item.distance-10)+.6*r));}
function componentBounds(node,settings){const ps=paths(node),R=settings.bore/2+settings.wall,outer=R+settings.clearance+settings.wall;let minX=-outer,maxX=outer,minY=-12,maxY=0;for(const p of ps)for(const v of p){minX=Math.min(minX,v.x-R);maxX=Math.max(maxX,v.x+R);minY=Math.min(minY,v.y-R);maxY=Math.max(maxY,v.y+R);}return {minX,maxX,minY,maxY,width:maxX-minX,depth:maxY-minY,height:outer*2};}
function bedFit(bounds,p){return (bounds.width<=p.bedX&&bounds.depth<=p.bedY||bounds.width<=p.bedY&&bounds.depth<=p.bedX)&&bounds.height<=p.bedZ;}
return {TYPES,clamp,paths,length,direction,outputCount,descendants,occupied,freePorts,transform,newNode,empty,sample,validate,layout,note,resonance,componentBounds,bedFit};
});
