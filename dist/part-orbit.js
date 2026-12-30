import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
let renderer,object,controls,camera,scene,observer;
function stop(){
 observer?.disconnect();controls?.dispose();
 if(object){scene.remove(object);object.geometry.dispose();object.material.dispose();object=null;}
}
function show(host,mesh,channel){
 stop();
 renderer??=new T.WebGLRenderer({alpha:true,antialias:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 scene=new T.Scene();camera=new T.PerspectiveCamera(31,1,.1,2000);
 host.replaceChildren(renderer.domElement);
 renderer.domElement.setAttribute('aria-label','3D preview, drag to rotate');
 scene.add(new T.HemisphereLight(0xfff9ed,0xc4d4db,1.68));
 for(const [x,y,z,intensity] of [[-3,7,4,2],[4,2,-1,1.4]]){
  const sun=new T.DirectionalLight(0xfff8eb,intensity);
  sun.position.set(x,y,z);scene.add(sun);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(mesh.points.slice(),3));
 geo.setIndex(new T.BufferAttribute(mesh.indices,1));
 geo.rotateX(-Math.PI/2).center();geo.computeBoundingSphere();geo.computeVertexNormals();
 object=new T.Mesh(geo,new T.MeshStandardMaterial({color:TreeSculpture.palette[channel],roughness:.75}));
 scene.add(object);
 const radius=geo.boundingSphere.radius;
 camera.position.set(.32,channel===1?1.6:.7,1).setLength(radius*4.5);
 controls=new OrbitControls(camera,renderer.domElement);
 controls.enablePan=false;controls.minDistance=radius*1.8;controls.maxDistance=radius*9;
 const draw=()=>renderer.render(scene,camera);
 controls.addEventListener('change',draw);
 observer=new ResizeObserver(()=>{
  if(!host.clientWidth||!object)return;
  camera.aspect=host.clientWidth/host.clientHeight;
  camera.updateProjectionMatrix();renderer.setSize(host.clientWidth,host.clientHeight);draw();
 });
 observer.observe(host);
}
window.stockOrbit={show,stop};
