// Local +Z is the nose. The wheel centres and the road surface are the
// same for both body styles. Each finish is one indexed mesh per car.
export function motorPool(T,night){
 const models=new Map();
 const finish=(roughness,metalness)=>new T.MeshStandardMaterial({
  vertexColors:true,side:T.DoubleSide,roughness,metalness
 });
 const trim=finish(.73,.06),metal=finish(.31,.56),glass=finish(.14,.29);
 const lenses=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
 return function park(group,turn,colour,wagon){
  if(!models.has(wagon))models.set(wagon,coachwork(T,wagon,night));
  const paint=finish(.27,.36);paint.color.set(colour);
  const materials={paint,trim,metal,glass,lenses};
  group.rotation.y=turn;
  for(const [part,geometry] of models.get(wagon)){
   const mesh=new T.Mesh(geometry,materials[part]);
   mesh.name=part;mesh.castShadow=part!=='lenses';mesh.receiveShadow=true;
   group.add(mesh);
  }
  // Ignore mirrors and handles in the broad phase. The bonnet, cabin
  // and rear deck have different heights when the player jumps on them.
  group.userData.walkPart='Parked car';
  group.userData.walkVolumes=[
   [0,.205,0,1.69,.82,3.69,'box'],
   [0,1.025,wagon?-.42:-.29,1.42,wagon?.597:.507,wagon?1.99:1.57,'box'],
   [0,1.025,.64,1.39,.235,.43,'box'],
   [0,1.025,-1.27,1.38,wagon?.52:.22,.43,'box']
  ];
 };
}

function coachwork(T,wagon,night){
 const sets=new Map(),white=0xffffff,black=0x161a1d,rubber=0x24262a,alloy=0xb3bcc0;
 const mix=(x,y,t)=>x+(y-x)*t,steps=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i));
 // Each patch is smooth within a panel. At a gasket, crease or rolled
 // lip start a new patch so specular highlights break along the seam.
 const tint=new T.Color();
 function patch(part,rows,colour=white){
  if(!sets.has(part))sets.set(part,{pos:[],rgb:[],index:[]});
  const {pos,rgb,index}=sets.get(part),stride=rows[0].length;
  for(let j=0;j<rows.length;j++)for(let i=0;i<stride;i++){
   const [x,y,z,c=colour]=rows[j][i],k=pos.length/3;
   pos.push(x,y,z);tint.set(c);rgb.push(tint.r,tint.g,tint.b);
   if(i&&j)index.push(k-stride-1,k-stride,k,k,k-1,k-stride-1);
  }
 }
 const wheels=[-1.166,1.166],axle=.518,arch=.365;
 const rear=wagon?-1.61:-1.41,back=wagon?-1.355:-.798,front=.945,peak=.283;
 const height=wagon?1.604:1.513;
 const belt=z=>1.073-.023*z-.149*Math.max(0,z-front)**2-.066*Math.max(0,rear-z);
 const width=z=>.842-.115*Math.max(0,Math.abs(z)-1.45)**2/.16;
 const stations=[[-1.855,.453],[-1.787,.431],[-1.685,.409]];
 for(const z of wheels){
  stations.push([z-arch-.012,.406],...steps(14,t=>[z-arch*Math.cos(t*Math.PI),axle+arch*Math.sin(t*Math.PI),true]),[z+arch+.012,.406]);
 }
 stations.push([1.676,.409],[1.787,.426],[1.855,.453]);
 // Longitudinal sections wrap around four open wheel wells and blend
 // into the shoulder, the hood and the luggage compartment.
 function section(s,[z,y,lip]){
  const w=width(z),h=belt(z),p=(x,k)=>[s*x,k,z];
  return [p(w+(lip?.019:-.044),y),p(w+(lip?.012:-.007),mix(y,h,.18)),
   p(w,mix(y,h,.65)),p(w+.009,h-.052),p(w-.002,h-.025),p(w-.076,h),p(0,h+.012)];
 }
 for(const s of [-1,1]){
  patch('paint',stations.map(station=>section(s,station)));
  patch('trim',stations.map(station=>{
   const [z,y]=station;return [section(s,station)[0],[s*.578,y,z],[s*.573,.386,z],[0,.379,z]];
  }),black);
  for(const z of wheels){
   patch('trim',steps(18,t=>{
    const u=-Math.cos(Math.PI*t),v=Math.sin(Math.PI*t);
    return [arch-.006,arch+.018].map(r=>[s*(width(z+r*u)+.021),axle+r*v,z+r*u]);
   }),rubber);
   // Rolled tyre shoulders, recessed barrel, a bright cut rim and
   // swept spokes. Keep the tread and the alloy on separate normals.
   const point=(x,r,a)=>[s*x,axle+Math.cos(a)*r,z+Math.sin(a)*r];
   function lathe(part,profile,c){
    patch(part,steps(24,t=>profile.map(([x,r])=>point(x,r,2*Math.PI*t))),c);
   }
   lathe('trim',[[.625,.009],[.625,.268],[.645,.307],[.677,.318],[.795,.318],[.831,.309],[.85,.282],[.857,.241],[.846,.204],[.78,.198]],rubber);
   lathe('trim',[[.812,.203],[.81,.021]],black);
   lathe('metal',[[.816,.211],[.856,.215],[.859,.198],[.833,.19]],alloy);
   lathe('metal',[[.823,.061],[.86,.059],[.869,.046],[.87,.001]],0x7c898f);
   for(let j=0;j<(wagon?7:5);j++){
    const a=j*2*Math.PI/(wagon?7:5);
    patch('metal',[[.048,.015,.39],[.127,.12,.17],[.204,.21,.095]].map(([r,tw,w])=>
     [-1,0,1].map(k=>point(k?.837:.859,r,a+tw+w*k))),alloy);
   }
  }
  patch('trim',[[.394,.765],[.41,.803],[.465,.82]].map(([y,x])=>[-.809,.809].map(z=>[s*x,y,z])),black);
  patch('metal',[.467,.48].map(y=>[-.793,.793].map(z=>[s*.83,y,z])),0x879295);
 }

 // Taper the glass in two directions. A common parameterization keeps
 // the pillars, quarter lights, trim and panes flush on either roofline.
 const depth=(t,h)=>mix(mix(rear,back,h),mix(front,peak,h),t);
 const cap=(u,t,h)=>{
  const z=depth(t,h),w=mix(.757,.609,h)+.033*Math.sin(h*Math.PI);
  return [u*w,mix(belt(z),height+.032*Math.sin(Math.PI*t),h)+(.012+.047*h)*(1-u*u),
   z+.054*(2*t-1)*(1-u*u)*Math.sin(Math.PI*h)];
 };
 const strip=(part,point,a,b,c,n=8)=>patch(part,steps(n,u=>[point(u,a),point(u,b)]),c);
 for(const s of [-1,1]){
  const side=(t,h)=>cap(s,t,h),end=(t,h)=>cap(t*2-1,s<0?0:1,h);
  for(const fn of [side,end]){
   strip('paint',fn,-.025,.068,white);
   strip('metal',fn,.068,.098,alloy);
   strip('trim',fn,.098,.134,black);
   strip('trim',fn,.91,.957,black);
   strip('paint',fn,.957,1,white);
  }
  const panes=(fn,breaks)=>{
   for(let j=1;j<breaks.length;j++){
    const isGlass=j%2===0,edge=j===1||j===breaks.length-1;
    patch(isGlass?'glass':edge?'paint':'trim',steps(5,h=>steps(isGlass?6:2,u=>{
     const p=fn(mix(breaks[j-1],breaks[j],u),mix(.134,.91,h));
     if(isGlass)p.push([0x364953,0x30434e,0x26363f,0x2a3c48,0x374c57,0x1a242c][Math.round(h*5)]);
     return p;
    })),edge?white:black);
   }
  };
  panes(side,wagon?[0,.071,.214,.237,.561,.604,.948,1]:[0,.14,.499,.545,.938,1]);
  panes(end,[0,.039,.961,1]);
  // Terminate the door seams at the sill and the rear arch.
  for(const z of [-.918,-.151,.769]){
   const bottom=z<-.8?.794:.47;
   patch('trim',steps(6,t=>{
    const u=z-(1-t)*.05,y=mix(bottom,belt(z)-.038,t);
    return [[s*(.848+.005*t),y,u],[s*(.848+.005*t),y,u+.009]];
   }),0x30343a);
  }
  for(const z of [-.78,-.035]){
   patch('metal',[[.91,.845],[.918,.873],[.941,.87],[.947,.846]].map(([y,w])=>[0,.144].map(d=>[s*w,y,z+d])),alloy);
  }
  if(wagon){
   // An extruded roof rail with feet that follow the crown of the roof.
   const rail=(t,rise)=>{
    const [x,y,z]=cap(.835*s,t,1);
    return [[-.021,0],[-.018,.027],[.018,.027],[.021,0],[-.021,0]].map(([u,h])=>[x+u,y+rise+h,z]);
   };
   patch('metal',[rail(.034,-.017),rail(.086,.041),rail(.5,.042),rail(.91,.041),rail(.96,-.017)],alloy);
  }
  for(const part of ['trim','paint','glass']){
   const loop=part==='trim'?[[.708,1.108,.05,.026],[.85,1.16,.063,.033]]:
    part==='paint'?[[.801,1.168,.032,.034],[.839,1.18,.064,.091],[.956,1.19,.058,.075],[.993,1.19,.01,.014]]:
    [[.832,1.18,.045,.094],[.946,1.19,.04,.092]];
   if(part==='glass')patch(part,loop.map(([x,y,r,d])=>[-1,1].map(k=>[s*x,y+k*r,.53-d])),0x6c8891);
   else patch(part,loop.map(([x,y,r,d])=>steps(10,t=>[s*x,y+r*Math.sin(t*6.283185),.53+d*Math.cos(t*6.283185)])),part==='paint'?white:black);
  }
 }
 patch('paint',steps(10,t=>steps(12,u=>cap(2*u-1,t,1))));
 // Bumper panels, grilles and light lenses turn with the end of the
 // body. Mount the lights against the skin instead of floating boxes.
 for(const s of [-1,1]){
  const st=stations[s>0?stations.length-1:0];
  const profile=section(1,st),face=(u,y,lift=0)=>[u,y,s*(1.855+.055*(1-(u/.756)**2)+lift)];
  patch('paint',profile.slice(0,-1).map(([w,y])=>steps(14,t=>{
   const u=2*t-1;return [w*u,y,s*(1.855+.055*(1-u*u))];
  })));
  patch('paint',steps(14,t=>{
   const u=2*t-1,[w,y]=profile[5];
   return [[u*w,y+.012*(1-Math.abs(u)),st[0]],[u*w,y,s*(1.855+.055*(1-u*u))]];
  }));
  const band=(part,x0,x1,y,h,col,d=.011,rise=0)=>patch(part,steps(10,t=>{
   const x=mix(x0,x1,t),k=y+t*rise;
   return [face(x,k,d),face(x,k+h,d)];
  }),col);
  band('trim',-.676,.676,.476,.086,black,.026);
  band('metal',-.657,.657,.555,.021,alloy,.028);
  if(s>0){
   band('trim',-.427,.427,.623,.215,black);
   for(let i=0;i<4;i++)band('metal',-.396,.396,.653+.05*i,.011,0x61676b,.015);
  }
  band('trim',-.245,.245,.648,.156,black,.021);
  band('metal',-.233,.233,.66,.132,0xe5e1cb,.024);
  for(const side of [-1,1]){
   const inner=side*(s>0?.349:.278),outer=side*.708;
   const lamp=(part,y,h,c,d)=>band(part,inner,outer,y,h,c,d,.03);
   lamp('trim',.753,.138,black,.009);
   lamp('lenses',.776,.081,s>0?(night?0xffedcb:0x879ca6):0x982322,.016);
   lamp('lenses',.851,.018,s>0?0xf9f6df:0xea503b,.017);
   // The side marker returns over the front fender. Cap the other end
   // of the lamp at the gasket so no light floats in front of the panel.
   for(const u of [inner,outer]){
    const y=u===inner?.753:.783;
    patch('trim',[[face(u,y,-.021),face(u,y,.018)],[face(u,y+.138,-.021),face(u,y+.138,.018)]],black);
   }
   patch('trim',[[face(outer,.783,.018),face(outer,.921,.018)],
    [[side*.741,.808,s*1.855],[side*.741,.907,s*1.855]],
    [[side*.792,.83,s*1.746],[side*.792,.891,s*1.746]]],black);
   patch('lenses',[[[side*.743,.823,s*1.856],[side*.743,.896,s*1.856]],
    [[side*.795,.848,s*1.747],[side*.795,.884,s*1.747]]],s>0?0xe49234:0xb23926);
  }
 }
 const geometry=new Map();
 for(const [part,{pos,rgb,index}] of sets){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(index);g.computeVertexNormals();geometry.set(part,g);
 }
 return geometry;
}
