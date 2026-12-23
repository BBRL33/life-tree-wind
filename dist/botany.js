// Living surfaces only. The fabrication meshes keep their measured dimensions.
const tau=2*Math.PI;

// Flowers are seen from both sides. Build a folded lamina for each petal
// and share vertices along its central vein. The shader lights both faces.
export function blossomShape(T){
 const pos=[],color=[],index=[];
 function vertex(x,y,z,r,g,b){
  color.push(r,g,b);pos.push(x,y,z);return pos.length/3-1;
 }
 for(let i=0;i<5;i++){
  const angle=tau*i/5+.045*Math.sin(17*i),s=Math.sin(angle),c=Math.cos(angle);
  const lift=.52+.127*Math.sin(4*i),reach=.984+.065*Math.cos(11*i);
  let prior;
  // A narrow, warm throat, flared rim and a shallow notch at the tip.
  for(const [v,width,ridge,tone] of [[.055,.049,0,.62],[.35,.169,.056,.87],[.69,.272,.096,1],[.91,.214,.051,1.14],[1,.079,.041,1.06]]){
   const row=[-1,0,1].map(side=>{
    const x=side*width+.037*v*v,d=reach*v-(side?0:ridge);
    const y=.07+lift*v*v+.25*x*Math.sin(7*i)+Math.abs(side)*width*.32;
    const t=tone*(side?1:.88);
    return vertex(x*c+d*s,y,d*c-x*s,t*1.06,t*(.64+.39*v),t*(.73+.34*v));
   });
   if(prior)for(let k=0;k<2;k++)index.push(prior[k],row[k],prior[k+1],prior[k+1],row[k],row[k+1]);
   prior=row;
  }
 }
 // A raised pollen cushion and a shaded underside close the centre.
 const top=vertex(0,.27,0,1.46,1.16,.41),bottom=vertex(0,-.049,0,.47,.29,.072);
 for(let i=0;i<10;i++){
  const a=tau*i/10;
  vertex(.2*Math.sin(a),.12+.028*(i%2),.2*Math.cos(a),1.14,.57,.113);
  const j=bottom+1+i,k=bottom+1+(i+1)%10;
  index.push(top,j,k,bottom,k,j);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(color,3));
 g.setIndex(index);g.computeVertexNormals();return g;
}

// A small indexed mesh shared by every leaf of a species. The center vein
// and the two margins follow different curves, even when seen edge-on.
export function blade(T,name,outline){
 const pos=[],uv=[],color=[],index=[];
 function point(x,y,z,v){
  pos.push(x,y,z);uv.push(x,y);color.push(v*(.93+.13*y),v,v*(1.04-.15*y));
  return pos.length/3-1;
 }
 if(name==='needle'){
  // Individual needles fan out in depth from the same short shoot.
  for(let j=-2;j<=2;j++){
   const a=.36*j,l=1-.041*Math.abs(j),s=Math.sin(a),c=Math.cos(a);
   const tip=.19*Math.sin(4*j+.45),base=point(0,0,0,.57);
   const edge=k=>point(.35*l*s+k*.033*c,.35*l*c-k*.033*s,tip*.19+(k?0:.025),k?.86:1.16);
   const r=edge(1),mid=edge(0),left=edge(-1),end=point(l*s,l*c,tip,1.23);
   index.push(base,r,mid,mid,r,end,base,mid,left,left,mid,end);
  }
 }else if(name==='star'||name==='fan'){
  // Accentuate the five ribs of a maple. Each lobe has two small
  // secondary teeth along each margin. Ginkgo blades instead pleat
  // from the petiole towards the edge of the fan.
  const maple=name==='star',cy=maple?.42:.26;
  const center=point(0,cy,.083,1.28),edge=[];
  for(let i=0;i<outline.length;i++){
   const [x,y]=outline[i],tip=maple&&i>=3&&i<=11&&i%2===1;
   const fold=maple?(tip?1:-.6):Math.cos(Math.atan2(x,y)*22.5);
   const z=.23*y*(1-y)-.13*y**4+x*.12+.105*fold*Math.hypot(x,y-cy);
   edge.push(point(x,y,z,.78+.21*y+.13*fold));
   if(!maple||i<2||i>11)continue;
   const [tx,ty]=outline[tip?i:i+1],[bx,by]=outline[tip?i+1:i];
   for(const t of (tip?[.7,.52,.39,.22]:[.22,.39,.52,.7])){
    const tooth=t===.7||t===.39;
    const offset=(tip?-1:1)*(tooth?.128:-.018);
    const px=bx+t*(tx-bx)+offset*(ty-by),py=by+t*(ty-by)-offset*(tx-bx);
    const bend=.2*py*(1-py)-.13*py**4+px*.12+.058*t-(tooth?.037:0);
    edge.push(point(px,py,bend,.82+.2*t+(tooth?.09:0)));
   }
  }
  for(let i=0;i<edge.length;i++)index.push(center,edge[i],edge[(i+1)%edge.length]);
 }else{
  const base=point(0,0,0,.65),end=point(.024,1,-.12,1.15);
  let prev;
  for(let j=1;j<outline.length/2;j++){
   const [w,y]=outline[j],bow=.48*y*(1-y)-.12*y**3,curve=.024*y*y;
   const row=[-1,0,1].map(side=>{
    const x=side*w*(1+.05*Math.sin(j*2+side));
    const fold=Math.abs(x)*(.31+.06*Math.sin(2*j+side))+x*(.57*y-.19);
    return point(x+curve,y,bow+fold,side?.83+.13*y+.07*Math.sin(2*j+side):1.19);
   });
   const [a,b,c]=row;
   if(prev){
    const [l,m,r]=prev;
    index.push(l,m,a,a,m,b,m,r,b,b,r,c);
   }else index.push(base,b,a,base,c,b);
   prev=row;
  }
  index.push(prev[0],prev[1],end,prev[1],prev[2],end);
 }
 const g=new T.BufferGeometry();
 for(const [key,data,n] of [['position',pos,3],['uv',uv,2],['color',color,3]])g.setAttribute(key,new T.Float32BufferAttribute(data,n));
 g.setIndex(index);g.computeVertexNormals();return g;
}

// Tubes duplicate their first column for texture wrapping. Share the
// lighting normal across that seam after displacing the bark.
function finish(g,sides){
 g.computeVertexNormals();
 const n=g.attributes.normal;
 for(let a=0;a<n.count;a+=sides+1){
  const b=a+sides,x=n.getX(a)+n.getX(b),y=n.getY(a)+n.getY(b),z=n.getZ(a)+n.getZ(b);
  const len=Math.hypot(x,y,z)||1;
  for(const k of [a,b])n.setXYZ(k,x/len,y/len,z/len);
 }
 return g;
}

export function bole(T,g,segs,sides,radius,phase,rough,basal){
 const {position:p,normal:n,uv}=g.attributes,colors=new T.BufferAttribute(new Float32Array(p.count*3),3);
 const scar=.33+.32*Math.sin(phase)**2;
 for(let i=0;i<=segs;i++){
  const t=i/segs,r=radius(t),envelope=Math.sin(Math.PI*t)**.65;
  const swell=basal?.09*(1-t)**4:0;
  for(let j=0;j<=sides;j++){
   const k=i*(sides+1)+j,a=tau*j/sides,grain=a+.075*Math.sin(t*5+phase)+.026*Math.sin(13*t+2*a);
   const d=Math.hypot(2*Math.sin((a-phase)*.5),4*(t-scar));
   const knot=Math.exp(-((d-.37)**2)/.012)-.87*Math.exp(-d*d/.042);
   const valley=(.5+.5*Math.cos(11*grain+phase+1.1*Math.sin(3*a)))**4;
   const ribs=.086*Math.sin(3*grain+phase)+.068*Math.cos(5*grain-1.3*t)-.085*valley;
   const dr=r*(swell*(1+.42*Math.cos(5*grain))+
    envelope*(rough*(ribs+.105*knot)+.065*Math.sin(a*2+phase+3*t)+.034*Math.sin(8*t+phase)));
   p.setXYZ(k,p.getX(k)+dr*n.getX(k),p.getY(k)+dr*n.getY(k),p.getZ(k)+dr*n.getZ(k));
   const tint=1+rough*envelope*(.11*knot-.33*valley+.065*Math.cos(4*grain));
   colors.setXYZ(k,tint,tint,tint*.98);
   uv.setXY(k,uv.getX(k)+.033*Math.sin(a*3+phase),2*j/sides+(grain-a)*.35);
  }
 }
 g.setAttribute('color',colors);return finish(g,sides);
}

// Carry the previous limb's last ring into the new limb. Find the
// nearest angular correspondence, then ease out of that cross-section
// over the distance of a branch collar. Different spline frames no
// longer leave wedges of daylight between consecutive sections.
export function joinWood(T,parent,child,sides,segs,radius,length){
 const a=parent.attributes.position,b=child.attributes.position;
 const base=a.count-sides-1;
 const first=new T.Vector3().fromBufferAttribute(b,0),q=new T.Vector3(),delta=new T.Vector3();
 let offset=0,best=Infinity;
 for(let j=0;j<sides;j++){
  const d=q.fromBufferAttribute(a,base+j).distanceToSquared(first);
  if(d<best){best=d;offset=j;}
 }
 const rings=Math.min(Math.ceil(segs*.46),Math.max(2,Math.ceil(segs*radius*1.7/length)));
 for(let j=0;j<=sides;j++){
  const start=base+(offset+j)%sides;
  delta.fromBufferAttribute(a,start).sub(q.fromBufferAttribute(b,j));
  for(let i=0;i<rings;i++){
   const v=i*(sides+1)+j,t=i/rings;
   q.fromBufferAttribute(b,v).addScaledVector(delta,(1-t)**2*(1+2*t));
   b.setXYZ(v,q.x,q.y,q.z);
  }
 }
 finish(child,sides);
 const na=parent.attributes.normal,nb=child.attributes.normal;
 for(let j=0;j<=sides;j++){
  q.fromBufferAttribute(na,base+(offset+j)%sides);
  nb.setXYZ(j,q.x,q.y,q.z);
 }
}

// A lobed root collar and its branching buttresses are one draw call.
// The surface callback includes local soil, ledges, pots and urban pits.
export function rootWood(T,R,form,ground,random,kind){
 const pos=[],uv=[],color=[],index=[],sides=16,stilt=form.stilt;
 const buttress=['banyan','jungle','sequoia','baobab'].includes(kind);
 const count=(stilt?4:buttress?6:4)+Math.floor(random()*3);
 const phase=random()*tau,soil=ground(0,0),offset=form.cliff?-.24:0;
 const axes=Array.from({length:count},(_,i)=>({
  a:phase+tau*(i+.5*(random()-.5))/count,power:.63+.56*random(),bend:(random()-.5)*1.03
 }));
 function vertex(x,y,z,u,v,light){
  pos.push(x,y,z);uv.push(u,v);color.push(light,light,light*.96);
 }
 function join(a){
  for(let j=0;j<sides;j++){
   const k=a+j,l=k+sides+1;index.push(k,k+1,l,k+1,l+1,l);
  }
 }
 // Subdivide the collar more finely than the individual roots.
 const high=.075,low=stilt?-.19:Math.min(-.035,soil-.09);
 for(let i=0;i<=16;i++){
  const t=i/16,y=high+(low-high)*t;
  for(let j=0;j<=sides;j++){
   const a=tau*j/sides;
   let ridge=0;
   for(const axis of axes)ridge+=axis.power*Math.exp((Math.cos(a-axis.a-.1*t)-1)*12);
   const radius=1.08-.31*Math.max(0,y/high)**2+(.14+ridge*(stilt?.22:buttress?1.22:.89))*t**1.65;
   const r=R*radius*(stilt?Math.sqrt(1-.998*t**4):1);
   vertex(r*Math.cos(a)+offset*t*t,y,r*Math.sin(a),y/.9,2*j/sides,.95-.31*t+.19*ridge*t);
  }
  if(i<16)join(i*(sides+1));
 }
 function root(points,width,fork=false){
  const curve=new T.CatmullRomCurve3(points),steps=fork?10:24,length=curve.getLength();
  const side=new T.Vector3(),up=new T.Vector3(),origin=pos.length/3;
  for(let i=0;i<=steps;i++){
   const t=i/steps,p=curve.getPointAt(t),d=curve.getTangentAt(t);
   side.set(d.z,0,-d.x).normalize();up.crossVectors(d,side).normalize();
   const r=width*(.035+.965*(1-t)**(stilt?.7:1.19))*(1+.09*Math.sin(14*t));
   for(let j=0;j<=sides;j++){
    const a=tau*j/sides,s=Math.sin(a),q=r*(1+.11*Math.cos(3*a+2*t)+.05*Math.sin(7*a-4*t));
    const w=q*Math.cos(a)*(1-.28*s);
    const h=q*s*(stilt||fork?1:s>0?.86+(buttress?1.6:.74)*(1-t):.63);
    vertex(p.x+side.x*w+up.x*h,p.y+up.y*h,p.z+side.z*w+up.z*h,length*t/.9,j/sides,.68+.28*s+.09*Math.sin(5*a+t));
   }
   if(i<steps)join(origin+i*(sides+1));
  }
  return curve;
 }
 for(const {a,power,bend} of axes){
  const reach=(stilt?1.9:1.35)*(.4+Math.min(.94,R*3.1))*power;
  const length=form.bonsai?Math.min(1.18-R*.27,reach):reach;
  const width=Math.min(R*(stilt?.44:.74)*power,length*.21),path=[];
  for(let i=0;i<=8;i++){
   const t=i/8,angle=a+bend*t+.065*Math.sin(t*8+phase),r=R*.27+length*t;
   const x=r*Math.cos(angle)+offset*t,z=r*Math.sin(angle)*(form.bonsai?.67:1);
   const bed=ground(x,z),start=stilt?-.08:Math.max(soil*.29,-.22);
   const y=stilt?start+(bed-start-.12)*t*t:
    bed+(start-bed)*(1-t)**5+width*(.2+.12*Math.sin(t*10+a))*(1-t)-.085*t**3;
   path.push(new T.Vector3(x,y,z));
  }
  const axis=root(path,width);
  for(let k=0;k<(stilt?1:2);k++){
   const t=stilt?.61:.27+k*.22+random()*.08,start=axis.getPointAt(t);
   const dir=a+(k?1:-1)*(.38+random()*.65),l=length*(.29+.27*random());
   const fork=[start];
   for(let i=1;i<=4;i++){
    const f=i/4,x=start.x+Math.cos(dir+.18*f)*l*f,z=start.z+Math.sin(dir+.18*f)*l*f*(form.bonsai?.64:1);
    const y=start.y+(ground(x,z)-start.y-.055*f)*f;
    fork.push(new T.Vector3(x,y,z));
   }
   root(fork,width*(1-t)*.54,true);
  }
 }
 const g=new T.BufferGeometry();
 for(const [key,data,n] of [['position',pos,3],['uv',uv,2],['color',color,3]])g.setAttribute(key,new T.Float32BufferAttribute(data,n));
 g.setIndex(index);return finish(g,sides);
}
