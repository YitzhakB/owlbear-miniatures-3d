import * as T from 'three';
export function makeWarrior(){
 const group=new T.Group();group.name='Guerrero de prueba';
 const materials={steel:new T.MeshStandardMaterial({color:0x95aebc,roughness:.42,metalness:.65,flatShading:true}),dark:new T.MeshStandardMaterial({color:0x243541,roughness:.7}),gold:new T.MeshStandardMaterial({color:0xdca655,roughness:.42,metalness:.6}),cloth:new T.MeshStandardMaterial({color:0xac363f,roughness:.9}),base:new T.MeshStandardMaterial({color:0x263037,roughness:.75})};
 function mesh(g,m,x,y,z,rz=0){const s=new T.Mesh(g,materials[m]);s.position.set(x,y,z);s.rotation.z=rz;group.add(s);return s}
 const box=(w,h,d,m,x,y,z,rz=0)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,rz);
 mesh(new T.CylinderGeometry(.5,.53,.10,32),'base',0,.05,0);
 mesh(new T.CylinderGeometry(.51,.51,.025,32),'gold',0,.11,0);
 for(const side of [-1,1]){box(.18,.36,.21,'dark',side*.16,.38,0);box(.23,.13,.33,'steel',side*.16,.18,.07);box(.21,.30,.25,'steel',side*.16,.66,0);}
 mesh(new T.CylinderGeometry(.26,.21,.46,8),'steel',0,1.01,0);
 box(.47,.09,.32,'gold',0,.81,0);
 mesh(new T.SphereGeometry(.215,12,8),'steel',0,1.48,0);
 box(.34,.065,.032,'dark',0,1.49,.195);
 box(.037,.26,.032,'gold',0,1.48,.215);
 mesh(new T.ConeGeometry(.10,.22,4),'gold',0,1.76,0);
 box(.46,.68,.045,'cloth',0,1.03,-.195);
 for(const side of [-1,1]){mesh(new T.SphereGeometry(.18,8,6),'steel',side*.33,1.16,0);box(.15,.40,.16,'dark',side*.38,.95,.01,side*.12);mesh(new T.SphereGeometry(.11,8,6),'gold',side*.40,.76,.035);}
 const shield=mesh(new T.CylinderGeometry(.29,.29,.065,6),'cloth',-.43,.94,.19);shield.rotation.x=Math.PI/2;
 const rim=mesh(new T.TorusGeometry(.27,.025,5,6),'gold',-.43,.94,.235);
 box(.055,.38,.04,'gold',-.43,.94,.25);box(.34,.055,.04,'gold',-.43,.96,.25);
 box(.045,.23,.045,'dark',.43,.81,.05);
 box(.29,.045,.065,'gold',.43,.94,.05);
 box(.105,.49,.035,'steel',.43,1.20,.05);
 mesh(new T.ConeGeometry(.075,.20,4),'steel',.43,1.54,.05);
 group.updateMatrixWorld(true);return group;
}
export function makeStage(canvas){
 let renderer;try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})}catch{return makeSoftwareStage(canvas)}renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;
 const scene=new T.Scene();scene.add(new T.HemisphereLight(0xcdeaff,0x554238,2.4));const light=new T.DirectionalLight(0xffedd2,3);light.position.set(-3,6,5);scene.add(light);const fill=new T.DirectionalLight(0x91c7ff,1);fill.position.set(3,2,-3);scene.add(fill);
 const camera=new T.OrthographicCamera(-1.5,1.5,1.5,-1.5,.1,50);camera.position.set(0,4.3,5.4);camera.lookAt(0,.78,0);
 const model=makeWarrior();scene.add(model);
 function size(w,h){renderer.setSize(w,h,false);const aspect=w/h;camera.left=-1.3*aspect;camera.right=1.3*aspect;camera.top=1.3;camera.bottom=-1.3;camera.updateProjectionMatrix();}
 function render(degrees){model.rotation.y=degrees*Math.PI/180;renderer.render(scene,camera)}
 return{renderer,scene,camera,model,size,render};
}

function makeSoftwareStage(canvas){
 const ctx=canvas.getContext('2d'),model=makeWarrior(),light=new T.Vector3(-3,6,5).normalize(),up=new T.Vector3(0,5.4,-3.52).normalize(),view=new T.Vector3(0,3.52,5.4).normalize();
 let width=260,height=260;
 const temp=new T.Vector3(),edge=new T.Vector3(),normal=new T.Vector3();
 function size(w,h){width=w;height=h;const ratio=Math.min(globalThis.devicePixelRatio||1,2);canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);ctx.setTransform(ratio,0,0,ratio,0,0)}
 function render(degrees){
  model.rotation.y=degrees*Math.PI/180;model.updateMatrixWorld(true);ctx.clearRect(0,0,width,height);const faces=[],scale=height/2.6;
  model.traverse(mesh=>{if(!mesh.isMesh)return;const g=mesh.geometry,attr=g.attributes.position,idx=g.index;const count=idx?idx.count:attr.count;
   for(let i=0;i<count;i+=3){const v=[];for(let k=0;k<3;k++){temp.fromBufferAttribute(attr,idx?idx.getX(i+k):i+k).applyMatrix4(mesh.matrixWorld);v.push(temp.clone())}edge.subVectors(v[1],v[0]);normal.subVectors(v[2],v[0]).crossVectors(edge,normal).normalize();if(normal.dot(view)<0)continue;const shade=.6+.45*Math.max(0,normal.dot(light));const color=mesh.material.color.clone().convertLinearToSRGB().multiplyScalar(shade);const css=`rgb(${Math.min(255,Math.round(color.r*255))},${Math.min(255,Math.round(color.g*255))},${Math.min(255,Math.round(color.b*255))})`;faces.push({depth:(v[0].dot(view)+v[1].dot(view)+v[2].dot(view))/3,color:css,points:v.map(p=>[width/2+p.x*scale,height/2-(p.clone().sub(new T.Vector3(0,.78,0))).dot(up)*scale])});}
  });
  faces.sort((a,b)=>a.depth-b.depth);for(const face of faces){ctx.fillStyle=face.color;ctx.beginPath();ctx.moveTo(...face.points[0]);ctx.lineTo(...face.points[1]);ctx.lineTo(...face.points[2]);ctx.closePath();ctx.fill()}
 }
 return{model,size,render,renderer:{domElement:canvas},software:true};
}
