// A small botanical print of the actual plan. The root is at (0, 0).
window.DodonaArt = function drawTree(parent, design) {
 const draw=(tag,attrs,host=parent)=>{
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [name,value] of Object.entries(attrs))el.setAttribute(name,value);
  host.append(el);
  return el;
 };
 const items=[...TreeModel.layout(design).values()];
 const points=items.flatMap(item=>item.paths.flat());
 const scale=Math.min(139/Math.max(1,...points.map(p=>p.y)),91/Math.max(1,...points.map(p=>Math.abs(p.x))));
 const needles=/pine|spruce|cedar|fir|cypress/.test(design.tree);
 const colours=design.scene?.season==='autumn'?['#aa4832','#da8034','#edb458']:
   design.scene?.season==='winter'?['#346765','#74a1a0','#bad6cc']:
   /cherry|sakura/.test(design.tree)?['#a64e6c','#d78294','#f5c4bc']:['#1c614c','#4c9270','#88b76d'];
 draw('ellipse',{cx:0,cy:3,rx:71,ry:7,fill:colours[1],opacity:.24});
 const wood=draw('g',{fill:'none',stroke:'#8d6448','stroke-linecap':'round','stroke-linejoin':'round'});
 const leaves=draw('g',{});
 function spray(x,y,angle,amount){
  const group=draw('g',{transform:'translate('+x+' '+y+') rotate('+angle+')'},leaves);
  draw('path',{d:'M0 1Q-1 -12 1 -20',stroke:'#775743','stroke-width':1,fill:'none'},group);
  for(let i=0;i<amount;i++){
   const turn=i===amount-1?0:(i%2?1:-1)*(59-i*4);
   draw('path',{d:needles?'M0 0 Q-2 -6 0 -15 Q3 -5 0 0':'M0 0Q-8 -6 0 -14 Q8 -6 0 0',
    fill:colours[i%3],transform:'translate(0 '+(-i*2.5)+') rotate('+turn+')'},group);
  }
 }
 draw('path',{d:'M-22 2 Q-5 0 0 -8 Q4 0 22 2',fill:'#825138'},wood);
 for(const item of items){
  for(const path of item.paths){
   if(!path.length)continue;
   const XY=p=>[p.x*scale,-p.y*scale];
   const [x,y]=XY(path.at(-1));
   const [sx,sy]=XY(path[0]);
   const thick=Math.max(1.5,5.8-4*Math.min(1,-sy/135));
   draw('path',{d:'M'+path.map(XY).join('L'), 'stroke-width':thick},wood);
   if(item.node.type==='leaf'||!item.outputs.length){
    const angle=Math.atan2(x-sx,sy-y)*180/Math.PI;
    for(const offset of [-48,0,48])spray(x,y,angle+offset,7);
   }else if(y<-32){
    spray(x,y,x<0?-54:54,5);
   }
  }
 }
 if(!items.length)spray(0,0,0,7);
};
