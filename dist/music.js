/* Tree-to-music composer and Arduino serial protocol. Pure functions: no audio, no DOM. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TreeMusic=api;})(typeof self!=='undefined'?self:this,function(){
'use strict';
const SCALES={
 pentatonic:{label:'Pentatonic',steps:[0,2,4,7,9]},
 major:{label:'Major',steps:[0,2,4,5,7,9,11]},
 minor:{label:'Natural minor',steps:[0,2,3,5,7,8,10]},
 dorian:{label:'Dorian',steps:[0,2,3,5,7,9,10]},
 whole:{label:'Whole tone',steps:[0,2,4,6,8,10]}
};
const LOW=48,HIGH=84,EIGHTH_MM=55,HOLD=4;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const midiOf=f=>69+12*Math.log2(f/440),freqOf=m=>440*2**((m-69)/12);
const names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
function noteName(m){return names[(m%12+12)%12]+(Math.floor(m/12)-1);}
// Total absolute bending along a centerline, in degrees: how much a block winds, whatever its net direction.
function winding(p){let abs=0;for(let i=2;i<p.length;i++){const a=Math.atan2(p[i-1].y-p[i-2].y,p[i-1].x-p[i-2].x),b=Math.atan2(p[i].y-p[i-1].y,p[i].x-p[i-1].x),d=b-a;abs+=Math.abs(Math.atan2(Math.sin(d),Math.cos(d)));}return abs*180/Math.PI;}
// A scale degree is an integer index into an infinite scale anchored on the root pitch class.
function scaleTools(name,rootPc){const steps=(SCALES[name]||SCALES.pentatonic).steps,n=steps.length;
 const toMidi=d=>{const o=Math.floor(d/n);return rootPc+12*o+steps[d-o*n];};
 const nearest=m=>{let best=0,bestDist=Infinity;const base=Math.floor((Math.round(m)-rootPc)/12)*n;for(let d=base-n;d<=base+2*n;d++){const dist=Math.abs(toMidi(d)-m);if(dist<bestDist-1e-9){best=d;bestDist=dist;}}return best;};
 return {size:n,toMidi,nearest};}
// Path from the root block to a leaf. Each block contributes its own centerline (the branch actually
// taken at a Friendship), measured in the block's local frame so mirroring and size count but the
// branch's position in the drawing does not.
function leafPath(lay,leafId){const chain=[];let item=lay.get(leafId);while(item){chain.unshift(item);item=item.node.parent?lay.get(item.node.parent):null;}
 return chain.map((it,i)=>{const next=chain[i+1],p=it.localPaths[next?next.node.port:0],end=p[p.length-1],start=it.node.parent?lay.get(it.node.parent).outputs[it.node.port].distance:0;
  return {item:it,shift:end.x,winding:winding(p),length:(next?it.outputs[next.node.port].distance:it.distance)-start};});}
/* Each Voice leaf becomes a looping phrase that walks its root-to-leaf path. A block's sideways shift
   sets the interval to the next note (mirroring flips it), its centerline length sets the note length,
   a strongly winding block adds a neighbour-note ornament, and the phrase always lands on the leaf's
   estimated pipe pitch. Block names are not read: the music follows geometry, as the sound sketch does. */
function compose(design,lay,resonance,scaleName){const leaves=[...lay.values()].filter(it=>it.node.type==='leaf');
 const targets=leaves.map(it=>midiOf(resonance(it,design)));
 const rootPc=targets.length?((Math.round(Math.min(...targets))%12)+12)%12:0,S=scaleTools(scaleName,rootPc);
 const voices=leaves.map((leaf,v)=>{const path=leafPath(lay,leaf.node.id),deg=new Array(path.length);deg[path.length-1]=S.nearest(targets[v]);
  for(let k=path.length-2;k>=0;k--)deg[k]=deg[k+1]-clamp(Math.round(path[k].shift/25),-4,4);
  const lo=()=>Math.min(...deg.map(S.toMidi)),hi=()=>Math.max(...deg.map(S.toMidi)),shift=o=>deg.forEach((d,i)=>deg[i]=d+o*S.size);
  while(lo()<LOW)shift(1);while(hi()>HIGH&&lo()-12>=LOW)shift(-1);
  let t=0;const notes=[];
  path.forEach((p,i)=>{const last=i===path.length-1,dur=last?HOLD:clamp(Math.round(p.length/EIGHTH_MM),1,3),vel=clamp(.45+.4*(p.item.node.size-.65)/.85,.3,.9),node=p.item.node.id;
   const add=(start,len,d,v)=>{const midi=S.toMidi(d);notes.push({start,dur:len,midi,freq:freqOf(midi),vel:v,node});};
   if(!last&&dur>=2&&p.winding>180){add(t,dur-1,deg[i],vel);add(t+dur-1,1,deg[i]+1,vel*.7);}else add(t,dur,deg[i],vel);
   t+=dur;});
  return {id:leaf.node.id,label:leaf.node.label,notes,length:t,cycle:t+2+v%3};});
 return {root:names[rootPc],scale:(SCALES[scaleName]?scaleName:'pentatonic'),voices};}
// Notes sounding at an eighth-note step; phrases of different cycle lengths drift apart like chimes.
function notesAt(piece,step){const out=[];for(const v of piece.voices){const pos=step%v.cycle;for(const n of v.notes)if(n.start===pos)out.push({voice:v.id,...n});}return out;}
function tempo(speed){return Math.round(clamp(56+speed*6,56,140));}
/* Serial protocol, newline-terminated ASCII at 115200 baud.
   Arduino → app:  W,<speed m/s>,<direction degrees or -1>   I,<free text>
   App → Arduino:  N,<frequency Hz>,<milliseconds>             L,<Hz>,<Hz>,… (up to 8 pitches for standalone chimes) */
function parseLine(line){const parts=String(line).trim().split(',');
 if(parts[0]==='W'&&parts.length>=2){const num=v=>v===undefined||v.trim()===''?NaN:Number(v),speed=num(parts[1]),dir=num(parts[2]);if(!Number.isFinite(speed))return null;
  return {type:'wind',speed:clamp(speed,0,40),direction:Number.isFinite(dir)&&dir>=0?Math.round(dir)%360:null};}
 if(parts[0]==='I')return {type:'info',text:parts.slice(1).join(',').slice(0,120)};
 return null;}
// Distinct pitches of the piece, leaf landing notes first, for the Arduino's standalone chimes.
function noteSet(piece){const midi=[...new Set([...piece.voices.map(v=>v.notes[v.notes.length-1].midi),...piece.voices.flatMap(v=>v.notes.map(n=>n.midi))])].slice(0,8);return midi.sort((a,b)=>a-b).map(freqOf);}
function noteCommand(freq,ms){return `N,${Math.round(clamp(freq,31,8000))},${Math.round(clamp(ms,10,4000))}\n`;}
function leafCommand(freqs){return 'L'+freqs.slice(0,8).map(f=>','+Math.round(clamp(f,31,8000))).join('')+'\n';}
// Gust variation from recent readings: coefficient of variation mapped onto the app's 0–100% slider.
function gustiness(speeds){if(speeds.length<3)return 0;const mean=speeds.reduce((a,b)=>a+b,0)/speeds.length;if(mean<.2)return 0;
 const sd=Math.sqrt(speeds.reduce((a,b)=>a+(b-mean)**2,0)/speeds.length);return Math.round(clamp(sd/mean*200,0,100));}
return {SCALES,midiOf,freqOf,noteName,scaleTools,leafPath,compose,notesAt,tempo,parseLine,noteSet,noteCommand,leafCommand,gustiness};
});
