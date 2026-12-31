// Pen plates for the two empty collections. Draw once per palette change.
// Coordinates follow a 640 x 500 sheet, independent of the page scale.
(() => {
 'use strict';
 function draw(canvas) {
  const c=canvas.getContext('2d');
  if(!c)return;
  const theme=getComputedStyle(document.documentElement);
  const tone=name=>theme.getPropertyValue('--'+name).trim();
  const ink=tone('ink'),green=tone('brand'),paper=tone('paper');
  let seed=713;
  const roll=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const {sin,cos,PI}=Math;
  const woods=canvas.dataset.plate==='woods';
  c.setTransform(2,0,0,2,0,0);
  c.clearRect(0,0,640,500);
  c.lineCap=c.lineJoin='round';
  function stroke(width,color=ink,alpha=1){
   c.lineWidth=width;c.strokeStyle=color;c.globalAlpha=alpha;c.stroke();
  }
  function fill(color,alpha){
   c.fillStyle=color;c.globalAlpha=alpha;c.fill();
  }
  // Five lines turn into the ground under the roots.
  for(let i=-2;i<=2;i++){
   const y=429+i*9;
   c.beginPath();c.moveTo(11+roll()*36,y-7);
   c.bezierCurveTo(240,y-12,205,430+i*1.5,318,430+i*2);
   c.bezierCurveTo(418,431+i*2,453,y+3,622-roll()*38,y+1);
   stroke(.85,ink,.54);
  }
  function leaf(x,y,angle,length,width,solid){
   c.save();c.translate(x,y);c.rotate(angle);
   c.beginPath();c.moveTo(0,0);
   c.bezierCurveTo(length*.33,-width,length*.76,-width*.6,length,0);
   c.bezierCurveTo(length*.61,width*.23,length*.32,width,0,0);
   fill(solid?green:paper,solid?.44+roll()*.56:.8);
   stroke(.65,green,.94);
   c.beginPath();c.moveTo(0,0);c.lineTo(length*.74,-width*.07);
   stroke(.48,solid?paper:green,.77);
   c.restore();
  }
  if(!woods){
   // Leaf-shaped noteheads, scattered like fallen leaves.
   for(const [x,y,h] of [[72,432,35],[142,415,31],[187,424,42],[483,437,38],[525,428,33],[581,411,43]]){
    c.beginPath();c.moveTo(x,y);c.lineTo(x,y-h);stroke(1,green,.95);
    leaf(x,y,2.58,20,8,true);
   }
  }
  function tree(x,y,k,tilt){
   c.save();c.translate(x,y);c.scale(k,k);c.rotate(tilt);
   function bough(x,y,a,len,w,depth) {
    const end=a+(roll()-.5)*.52;
    const X=x+len*cos(end),Y=y+len*sin(end);
    const cx=x+cos(a)*len*.55,cy=y+sin(a)*len*.55;
    const r=w*(.48+roll()*.25);
    // A tapered, inked limb with loose contour lines down the bark.
    function line(d,reverse){
     const sx=x-sin(a)*w*d,sy=y+cos(a)*w*d;
     const ex=X-sin(end)*r*d,ey=Y+cos(end)*r*d;
     if(!reverse)c.moveTo(sx,sy);else c.lineTo(ex,ey);
     c.quadraticCurveTo(cx-sin(a)*w*d*.8,cy+cos(a)*w*d*.8,reverse?sx:ex,reverse?sy:ey);
    }
    c.beginPath();line(-1);line(1,true);fill(ink,w>3?.83:.95);
    for(let i=0;i<w*.73;i++){
     c.beginPath();line(roll()*1.9-.95);
     stroke(.3+roll()*.65,paper,roll()*.8);
    }
    if(depth>0){
     const fork=.36+roll()*.45, side=roll()<.5?1:-1;
     // The tips rise back towards the light.
     const next=(end+PI/2)*.88-PI/2;
     bough(X,Y,next+side*fork,len*(.63+.24*roll()),r*.86,depth-1);
     bough(X,Y,next-side*(.14+roll()*.42),len*(.71+.19*roll()),r,depth-1);
     if(depth>1&&roll()<.42)bough(cx,cy,next-side*.87,len*.63,r*.6,depth-2);
    }else{
     for(let j=0;j<6;j++){
      const t=.12+.16*j;
      leaf(x+(X-x)*t,y+(Y-y)*t,end+(j%2?1:-1)*(.4+roll()*.91),
       7+roll()*11,3+roll()*3,roll()>.26);
     }
     leaf(X,Y,end,14,4,true);
    }
   }
   for(let i=0;i<95;i++){
    const tx=(roll()-.5)*255,ty=roll()*17-6;
    c.beginPath();c.moveTo(tx,ty);
    c.quadraticCurveTo(tx+roll()*20,ty-2,tx+roll()*46,ty);
    stroke(.33+roll()*.88,ink,.2+roll()*.43);
   }
   // Sweep the roots into the trunk and follow its twist with the pen.
   for(let i=0;i<81;i++){
    const t=i/40-1;
    c.beginPath();c.moveTo(t*(43+roll()*64),roll()*12-3);
    c.bezierCurveTo(t*10,-4,t*21,-26,6+t*17,-65);
    c.bezierCurveTo(20+t*16,-112,-9+t*15,-116,-4+t*12,-162);
    stroke(.3+roll()*1.5,ink,.42+roll()*.5);
   }
   const limbs=[
    [-4,-151,-1.69,79,12,5],[3,-146,-1.07,72,9,5],
    [-1,-126,-2.37,82,10,5],[6,-102,-.74,95,8,5],
    [11,-83,-2.82,82,7,5],[8,-77,-.29,72,6,5],
    [0,-130,-1.91,56,6,4],[2,-115,-1.32,52,4,4]
   ];
   for(const args of limbs)bough(...args);
   for(let i=0;i<37;i++){
    const tx=(roll()-.5)*205;
    leaf(tx,roll()*6-4,-PI*.18-roll()*PI*.68,3+roll()*15,2+roll()*2,roll()>.4);
   }
   c.restore();
  }
  if(woods){
   tree(152,425,.41,-.06);tree(475,425,.43,.03);tree(318,434,.74,-.04);
  }else tree(304,428,.85,.035);
 }
 const plates=document.querySelectorAll('[data-plate]');
 const palettes=new WeakMap();
 function refresh(canvas){
  if(!canvas.getClientRects().length)return;
  const {theme,accent}=document.documentElement.dataset;
  const key=theme+'-'+accent;
  if(palettes.get(canvas)===key)return;
  draw(canvas);
  palettes.set(canvas,key);
 }
 function paint(){for(const canvas of plates)refresh(canvas);}
 new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-accent']});
 for(const canvas of plates)new ResizeObserver(()=>{refresh(canvas);}).observe(canvas);
})();
