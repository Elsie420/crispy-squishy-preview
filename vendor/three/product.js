import * as THREE from './three.module.js';
import { GLTFLoader } from './GLTFLoader.js';
const canvas=document.getElementById('product3d');
const api={ready:false,eggReady:false,error:null,pose:{},update(s){this.pose=s;}};
window.__NNPRODUCT3D=api;
let renderer,scene,camera,egg,eggPuddle,eggFlow,eggPuddleShadow,pistachio,pistachioPieces=[],pistachioCore,pistachioShell;
let asset=null,eggWhole=null,eggBody=null,eggCore=null,eggStages=[],flaps=[],mounds=[],ropes=[],creams=[],tearRim=null,pool=null,eggReady=false;
let eggSpill=0,eggPressure=0,eggLastPeel=0,eggLastTime=0;
const shellPress={value:0};
const gelTouch={value:new THREE.Vector2(0,.092)};
const gelUniforms={
 uPressure:{value:0},uMotion:{value:0},uPull:{value:0},
 uAction:{value:0},uTime:{value:0},uTouch:gelTouch
};
try{
 renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
 scene=new THREE.Scene();camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,100);camera.position.set(0,0,8);camera.lookAt(0,0,0);
 scene.add(new THREE.HemisphereLight(0xfffcf7,0x957d6e,1.35));
 const key=new THREE.DirectionalLight(0xfff4e5,1.7);key.position.set(-3,5,6);scene.add(key);
 const fill=new THREE.DirectionalLight(0xe9edff,.5);fill.position.set(4,1,3);scene.add(fill);
 const rimLight=new THREE.DirectionalLight(0xfff8f0,.6);rimLight.position.set(0,-4,2);scene.add(rimLight);
 egg=new THREE.Group();scene.add(egg);
 const puddleGeometry=new THREE.BufferGeometry(),puddleRings=9,puddleSides=64;
 puddleGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(3*puddleRings*puddleSides),3));
 puddleGeometry.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(2*puddleRings*puddleSides),2));
 const puddleIndices=[];
 for(let i=0;i<puddleRings-1;i++)for(let j=0;j<puddleSides;j++){
  const a=i*puddleSides+j,b=i*puddleSides+(j+1)%puddleSides,c=(i+1)*puddleSides+j,d=(i+1)*puddleSides+(j+1)%puddleSides;
  puddleIndices.push(a,c,b,b,c,d);
 }
 puddleGeometry.setIndex(puddleIndices);
 eggPuddle=new THREE.Mesh(puddleGeometry,new THREE.MeshPhysicalMaterial({color:0xf5a526,roughness:.33,metalness:0,clearcoat:.42,clearcoatRoughness:.22,side:THREE.DoubleSide}));
 eggPuddle.visible=false;scene.add(eggPuddle);
 eggPuddleShadow=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:makeSoftShadow(),transparent:true,opacity:.35,depthWrite:false,side:THREE.DoubleSide}));
 eggPuddleShadow.visible=false;scene.add(eggPuddleShadow);
 const flowGeometry=new THREE.BufferGeometry();
 const flowRows=24,flowSides=12;
 flowGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(3*flowRows*flowSides),3));
 const flowIndices=[];
 for(let i=0;i<flowRows-1;i++)for(let j=0;j<flowSides;j++){
  const a=i*flowSides+j,b=i*flowSides+(j+1)%flowSides,c=(i+1)*flowSides+j,d=(i+1)*flowSides+(j+1)%flowSides;
  flowIndices.push(a,b,c,b,d,c);
 }
 flowGeometry.setIndex(flowIndices);
 eggFlow=new THREE.Mesh(flowGeometry,new THREE.MeshPhysicalMaterial({color:0xf5aa2e,roughness:.27,metalness:0,clearcoat:.48,clearcoatRoughness:.18,side:THREE.DoubleSide}));
 eggFlow.visible=false;scene.add(eggFlow);
 const contact=new THREE.Mesh(new THREE.SphereGeometry(1,40,12),new THREE.MeshBasicMaterial({color:0x43372c,transparent:true,opacity:.16,depthWrite:false}));
 contact.name='EggContact';contact.scale.set(1.32,.035,.15);scene.add(contact);
 // A distinct chocolate slab: bevelled outer shell, pistachio crumb layer, and two-tone filling.
 pistachio=new THREE.Group();scene.add(pistachio);
 const greenTex=makeFoodTexture('#aab97b','#677e49','#e8e7ba',1200);
 const chocolateTex=makeFoodTexture('#4b261b','#28140e','#805039',1600);
 const greenMat=new THREE.MeshPhysicalMaterial({map:greenTex,roughness:.34,metalness:0,clearcoat:.48,clearcoatRoughness:.24});
 const chocMat=new THREE.MeshPhysicalMaterial({map:chocolateTex,bumpMap:chocolateTex,bumpScale:.013,roughness:.48,metalness:0,clearcoat:.28,side:THREE.DoubleSide});
 const nutMat=new THREE.MeshStandardMaterial({color:0x9da76b,roughness:.92});
 pistachioCore=new THREE.Mesh(roundedSlab(2.46,1.52,.39,.19),greenMat);
 pistachioCore.position.z=-.08;pistachio.add(pistachioCore);
 const cream=new THREE.Mesh(roundedSlab(1.54,.46,.09,.16),new THREE.MeshPhysicalMaterial({color:0xe8e0ad,roughness:.39,clearcoat:.48}));
 cream.position.set(0,-.21,.31);pistachio.add(cream);
 for(let i=0;i<85;i++){const n=new THREE.Mesh(new THREE.IcosahedronGeometry(.025+rand(i,23)*.022,0),nutMat);
  n.position.set((rand(i,41)-.5)*2.23,(rand(i,43)-.5)*1.27,.3+rand(i,47)*.045);n.rotation.set(rand(i,2)*3,rand(i,3)*3,rand(i,4)*3);pistachio.add(n);}
 // One intact chocolate face, then seven jagged, thick pieces on successive presses.
 const edgeMat=new THREE.MeshStandardMaterial({color:0x76503a,roughness:.83});
 pistachioShell=new THREE.Mesh(roundedSlab(2.52,1.58,.12,.19),chocMat);
 pistachioShell.position.z=.43;pistachio.add(pistachioShell);
 const sitesChocolate=[[-.91,.38],[-.15,.46],[.72,.43],[-.82,-.39],[.03,-.40],[.82,-.36],[.11,.04]];
 sitesChocolate.forEach((s,i)=>{
  let poly=[[-1.25,-.77],[1.25,-.77],[1.25,.77],[-1.25,.77]];
  for(let j=0;j<sitesChocolate.length;j++)if(i!==j){let o=sitesChocolate[j],A=o[0]-s[0],B=o[1]-s[1],C=(o[0]*o[0]+o[1]*o[1]-s[0]*s[0]-s[1]*s[1])/2;poly=clip(poly,A,B,C);}
  const holder=new THREE.Group(),mesh=new THREE.Mesh(chocolatePlateGeo(poly,i),[chocMat,edgeMat]);
  holder.position.z=.48;holder.add(mesh);pistachio.add(holder);pistachioPieces.push(holder);
 });
 const rim=new THREE.Mesh(roundedSlab(2.52,1.58,.31,.19),edgeMat);rim.position.z=-.31;pistachio.add(rim);
 api.ready=true;
 // 爆浆鹅蛋：Blender 导出的 GLB，异步加载；失败就自动回退 2D 绘制
 loadEggAsset();
}catch(e){api.error=String(e);console.error('3D product unavailable',e);}

/* ------------------------------------------------------------------ 爆浆鹅蛋
   换算常量与 Blender 侧 egg_lib.py 共用一份（改的时候两边要一起改）：
     模型网格（Blender）  宽 0.112 / 高 0.1468 / 深 0.090
     游戏里 egg.scale = (1.38, .72, 1)（宽 / 高 / 深）
     目标屏幕占位      宽 1.87 世界单位，高 2.45（= 原 2D 蛋的 1.92R × 2.52R）
   glTF 是 Y-up：X 宽、Y 高、Z 深；Blender 是 Z-up：X 宽、Y 深、Z 高。 */
const EGG_W=1.87;
const EGG_KX=EGG_W/0.112/0.76;          // 完整鹅蛋在屏幕中的宽度
const EGG_KY=EGG_W*1.05/0.1468/0.98;   // 适合盘面和顶部操作栏的可见高度
const EGG_KZ=EGG_W/0.112;                // 深
const EGG_LIFT=0.318;                    // 2D 蛋的形心比几何中心高 0.33R

function loadEggAsset(){
 const loader=new GLTFLoader();
 loader.load('assets/3d/egg_burst.glb',(gltf)=>{
  const root=gltf.scene;
  asset=new THREE.Group();asset.add(root);egg.add(asset);
  const list=[];
  root.traverse(o=>{if(o.isMesh)list.push(o);});
  list.forEach(o=>{
   const n=o.name;
   if(n==='ShellWhole')eggWhole=o;
   else if(n==='Core')eggCore=o;
   else if(n.indexOf('ShellStage_')===0)eggStages.push(o);
   else if(n==='ShellBody')eggBody=o;
   else if(n.indexOf('Flap_')===0)flaps.push(o);
   else if(n.indexOf('Mound_')===0)mounds.push(o);
   else if(n.indexOf('Rope_')===0)ropes.push(o);
   else if(n.indexOf('Cream_')===0)creams.push(o);
   else if(n==='TearRim')tearRim=o;
   else if(n==='Pool')pool=o;
  });
  const num=n=>parseInt(n.split('_')[1],10)||0;
  // The intact shell dents at the actual contact point before the first crack.
  if(eggWhole){
   eggWhole.material=eggWhole.material.clone();
   eggWhole.material.onBeforeCompile=shader=>{
    shader.uniforms.uShellPress=shellPress;shader.uniforms.uShellTouch=gelTouch;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nuniform float uShellPress; uniform vec2 uShellTouch;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
       float dent=exp(-pow(distance(position.xy,uShellTouch)/0.020,2.0));
       transformed.z-=dent*uShellPress*0.007;`);
   };
   eggWhole.material.customProgramCacheKey=()=> 'local-shell-dent-v1';
  }
  if(eggCore){
   const gel=eggCore.material.clone();
   gel.transparent=false;gel.opacity=1;gel.roughness=.22;
   gel.metalness=0;gel.side=THREE.FrontSide;
   gel.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,gelUniforms);
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
       uniform float uPressure;
       uniform float uMotion;
       uniform float uPull;
       uniform float uAction;
       uniform float uTime;
       uniform vec2 uTouch;
       varying vec3 vGelLocal;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
       vGelLocal=position;
       float side=position.x/0.047;
       float vertical=(position.y-0.092)/0.048;
       float aperture=1.0-smoothstep(0.55,1.08,length(vec2(side,vertical)));
       float front=smoothstep(0.012,0.030,position.z);
       float exposed=aperture*front;
       float touch=exp(-pow(distance(position.xy,uTouch)/0.030,2.0));
       // Preserve the shell boundary. Only gel near the fingertip moves.
       float stroke=sin(uTime*11.0+side*3.4)*uMotion;
       if(uAction>1.5 && uAction<2.5){
         transformed.x+=stroke*0.0035*exposed*touch;
         transformed.y+=cos(uTime*11.0+vertical*3.0)*uMotion*0.0020*exposed*touch;
       }else if(uAction>.5 && uAction<1.5){
         transformed.x+=stroke*0.0025*exposed*touch;
         transformed.y+=sin(uTime*8.0+vertical*4.0)*uMotion*0.0020*exposed*touch;
       }else if(uAction>2.5){
         transformed.x+=side*uPull*0.0030*exposed;
       }
       // The pressed area swells sideways and towards the viewer.
       transformed.x+=sign(position.x-uTouch.x)*uPressure*0.0020*exposed*touch;
       float ripple=sin(uTime*14.0+side*7.0+vertical*3.0)*uMotion*0.0007;
       transformed.z+=exposed*(uPressure*0.012*touch+uPull*0.002+ripple);`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
       uniform float uTime;
       uniform float uMotion;
       varying vec3 vGelLocal;`)
      .replace('#include <color_fragment>',`#include <color_fragment>
       // Subtle translucent pockets and thick swirls in the single-colour filling.
       vec2 gelUV=vGelLocal.xy*110.0;
       float swirl=sin(gelUV.x*1.7+sin(gelUV.y*1.3+uTime*uMotion*1.7));
       float grain=sin(gelUV.x*8.2)*sin(gelUV.y*7.6);
       diffuseColor.rgb*=1.0+0.055*swirl+0.018*grain;
       vec2 cell=fract(gelUV*2.1)-0.5;
       vec2 id=floor(gelUV*2.1);
       float seed=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453);
       float bubble=(1.0-smoothstep(0.13,0.20,length(cell)))*step(0.975,seed);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.0,0.86,0.57),bubble*0.18);`);
   };
   gel.customProgramCacheKey=()=> 'egg-gel-deform-v2';
   eggCore.material=gel;
  }
  flaps.sort((a,b)=>num(a.name)-num(b.name));
  eggStages.sort((a,b)=>num(a.name)-num(b.name));
  mounds.sort((a,b)=>num(a.name)-num(b.name));
  ropes.sort((a,b)=>num(a.name)-num(b.name));
  creams.sort((a,b)=>num(a.name)-num(b.name));

  // 只按白壳算包围盒，浆和影子不参与居中
  const box=new THREE.Box3();
  [eggWhole,eggBody].concat(eggStages,flaps).forEach(o=>{if(o)box.expandByObject(o);});
  const c=box.getCenter(new THREE.Vector3());
  asset.scale.set(EGG_KX,EGG_KY,EGG_KZ);
  // glTF 已是 Y-up：X 为左右、Y 为蛋的竖轴。旧的 90° 旋转
  // 把完整蛋和各破壳阶段一起横放，蛋液看起来像贴在白色圆盘上。
  asset.position.set(-c.x*EGG_KX,-c.y*EGG_KY,-c.z*EGG_KZ);

  // 皮瓣的铰链：GLB extras 里存的是 glTF 坐标
  flaps.forEach(f=>{
   const p=f.userData.gpivot,a=f.userData.gaxis;
   if(!p||!a)return;
   f.userData.pivotV=new THREE.Vector3(p[0],p[1],p[2]);
   f.userData.axisV=new THREE.Vector3(a[0],a[1],a[2]);
   f.matrixAutoUpdate=false;
  });
  eggReady=true;
  api.eggReady=true;
  console.log('[product3d] 爆浆鹅蛋 GLB 就绪');
 },undefined,(err)=>{
  console.warn('[product3d] 爆浆鹅蛋 GLB 加载失败，回退 2D：',err);
 });
}

function flapAngle(peel,i){
 if(i<peel)return 0;
 const near=(i===peel-1||i===peel)?1:0;
 // 角度要小：皮瓣只是从口沿微微翻起，翻太大会离开自己覆盖的区域，撕口会提前全开
 return Math.min(0.50,0.085*peel+0.22*near);
}

function rand(x,y){let n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n);}
function roundedSlab(w,h,depth,r){
 const sh=new THREE.Shape();const x=-w/2,y=-h/2;
 sh.moveTo(x+r,y);sh.lineTo(x+w-r,y);sh.quadraticCurveTo(x+w,y,x+w,y+r);
 sh.lineTo(x+w,y+h-r);sh.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
 sh.lineTo(x+r,y+h);sh.quadraticCurveTo(x,y+h,x,y+h-r);sh.lineTo(x,y+r);sh.quadraticCurveTo(x,y,x+r,y);
 const g=new THREE.ExtrudeGeometry(sh,{depth:depth,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:Math.min(.045,r*.3),bevelThickness:.035,curveSegments:10});g.center();g.computeVertexNormals();return g;
}
function chocolatePlateGeo(poly,index){
 const sh=new THREE.Shape();let first=true;
 poly.forEach((p,i)=>{const q=poly[(i+1)%poly.length];for(let k=0;k<4;k++){
  const t=k/4,x=p[0]*(1-t)+q[0]*t,y=p[1]*(1-t)+q[1]*t;
  // Small chipped edges break the perfect grid silhouette without hiding the filling.
  const n=k===0?0:(rand(index*97+i*13+k,71)-.5)*.028;
  const xx=x+n*(q[1]-p[1]),yy=y-n*(q[0]-p[1]);
  if(first){sh.moveTo(xx,yy);first=false;}else sh.lineTo(xx,yy);
 }});sh.closePath();
 const g=new THREE.ExtrudeGeometry(sh,{depth:.105,bevelEnabled:false,steps:1,curveSegments:2});
 g.computeVertexNormals();return g;
}
function makeFoodTexture(base,dark,light,count){
 const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');
 x.fillStyle=base;x.fillRect(0,0,512,512);
 for(let i=0;i<count;i++){let px=rand(i,37)*512,py=rand(i,39)*512,sz=.4+rand(i,49)*3;
  x.fillStyle=i%5===0?light:dark;x.globalAlpha=.08+rand(i,51)*.18;x.beginPath();x.ellipse(px,py,sz,sz*(.5+rand(i,53)),rand(i,55)*6.28,0,6.28);x.fill();}
 x.globalAlpha=1;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;
}
function makeSoftShadow(){
 const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
 const g=x.createRadialGradient(64,64,2,64,64,63);g.addColorStop(0,'rgba(108,62,24,.60)');g.addColorStop(.5,'rgba(108,62,24,.29)');g.addColorStop(1,'rgba(108,62,24,0)');
 x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);
}
function clip(poly,A,B,C){let out=[];for(let i=0;i<poly.length;i++){
 const p=poly[i],q=poly[(i+1)%poly.length],dp=A*p[0]+B*p[1]-C,dq=A*q[0]+B*q[1]-C;
 if(dp<=0)out.push(p);if((dp<0&&dq>0)||(dp>0&&dq<0)){let t=dp/(dp-dq);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}
 }return out;}
function updateEggFlow(s,eggX,puddleY,peel){
 const pressure=Math.max(0,Math.min(1,s.pressure||0));
 const motion=Math.max(0,Math.min(1,s.knead||0));
 const activity=Math.max(pressure,Math.min(1,(s.knead||0)*1.4));
 const dt=Math.max(0,Math.min(.06,(s.time||0)-eggLastTime));eggLastTime=s.time||0;
 eggPressure+=(activity-eggPressure)*.16;
 if(peel>eggLastPeel&&peel>=5)eggSpill=Math.min(1,eggSpill+.075*(peel-Math.max(4,eggLastPeel)));
 eggLastPeel=peel;
 if(peel>=5)eggSpill=Math.min(1,eggSpill+Math.max(0,eggPressure-.18)*dt*.55);
 else eggSpill=0;
 const amount=Math.max(0,Math.min(1,(peel-4)/3))*Math.min(1,eggSpill*2.6);
 eggFlow.visible=peel>=5&&amount>.06;
 if(!eggFlow.visible)return;
 const attr=eggFlow.geometry.attributes.position;
 const startY=puddleY+.49;
 const endY=puddleY+.02;
 const time=s.time||0;
 for(let i=0;i<24;i++){
  const t=i/23;
  const neck=(t-.48)/.24;
  const width=(.14+.055*t)*Math.max(.48,amount)*(.83+.17*Math.sin(Math.PI*t))*(1-.38*Math.exp(-neck*neck));
  const wave=Math.sin(time*5.5+t*7.2)*motion*.019*t;
  const x=eggX+wave+.028*Math.sin(t*3.2)+.035*Math.sin(t*7.0+1.2);
  const y=startY+(endY-startY)*t;
  const z=.72-.30*t+.035*Math.sin(Math.PI*t);
  for(let j=0;j<12;j++){
   const a=Math.PI*2*j/12;
   const wrinkle=1+.09*Math.sin(t*17+a*3+time*motion*4);
   attr.setXYZ(i*12+j,x+Math.cos(a)*width*wrinkle,y,z+Math.sin(a)*width*.8);
  }
 }
 attr.needsUpdate=true;
 eggFlow.geometry.computeVertexNormals();
}
function updateEggPuddle(s,eggX,puddleY,spill){
 const attr=eggPuddle.geometry.attributes.position,uv=eggPuddle.geometry.attributes.uv;
 const motion=Math.max(0,Math.min(1,s.knead||0));
 const reach=(.45+spill*.43)*Math.min(1,eggSpill*3.2);
 const depth=(.10+spill*.095)*Math.min(1,eggSpill*3.2);
 const time=s.time||0;
 for(let i=0;i<9;i++){
  const r=Math.max(.025,i/8);
  for(let j=0;j<64;j++){
   const a=j*Math.PI*2/64;
   const edge=1+.065*Math.sin(a*3+.45)+.038*Math.sin(a*7-1.3)+.025*Math.cos(a*11+.8);
   const sway=motion*.018*Math.sin(a*2+time*6)*r;
   const x=eggX+Math.cos(a)*reach*r*edge+sway;
   const y=puddleY+Math.sin(a)*depth*r*edge;
   const z=.43+.105*(1-r*r)+.008*Math.sin(a*5+time*motion*4)*(1-r);
   const k=i*64+j;attr.setXYZ(k,x,y,z);uv.setXY(k,.5+Math.cos(a)*r*.5,.5+Math.sin(a)*r*.5);
  }
 }
 attr.needsUpdate=true;uv.needsUpdate=true;eggPuddle.geometry.computeVertexNormals();
}
function draw(){requestAnimationFrame(draw);
if(!api.ready)return;const s=api.pose;if(!s||!s.W||!s.H)return;
 const active=s.visible&&(s.styleId==='egg'||s.styleId==='pistachio');canvas.style.display=active?'block':'none';if(!active)return;
 egg.visible=s.styleId==='egg';pistachio.visible=s.styleId==='pistachio';
 if(canvas.width!==Math.round(s.W*renderer.getPixelRatio())||canvas.height!==Math.round(s.H*renderer.getPixelRatio())){
  renderer.setSize(s.W,s.H,false);camera.left=-s.W/(s.R*1.03)/2;camera.right=-camera.left;
  camera.top=s.H/(s.R*1.03)/2;camera.bottom=-camera.top;camera.updateProjectionMatrix();}
 const eggX=(s.CX-s.W/2)/(s.R*1.03);
 const eggY=(s.H/2-s.CY)/(s.R*1.03)-.04;
 egg.position.set(eggX,eggY+.27,0);
 egg.rotation.z=s.phase==='intact'?0:Math.sin(s.time*1.9)*.025;
 egg.scale.set(.76+s.flat*.10+(s.slimePull||0)*.13,.98-s.flat*.11-(s.pressure||0)*(s.phase==='intact'?0:.05),1);
 if(eggReady){
  const peel=(s.peelCount|0);
  if(peel===0){eggSpill=0;eggPressure=0;eggLastPeel=0;eggLastTime=s.time||0;}
  const wet=peel>0?1:0;
  gelUniforms.uPressure.value=wet*Math.max(0,Math.min(1,s.pressure||0));
  gelUniforms.uMotion.value=wet*Math.max(0,Math.min(1,s.knead||0));
  gelUniforms.uPull.value=wet*Math.max(0,Math.min(1,s.slimePull||0))*(s.action==='pull'?1:.24);
  gelUniforms.uAction.value=s.action==='knead'?1:s.action==='rub'?2:s.action==='pull'?3:0;
  gelUniforms.uTime.value=s.time||0;
  if(s.touch){
   gelTouch.value.set(Math.max(-.045,Math.min(.045,(s.touch.x-s.CX)/(s.R*1.03)/EGG_KX/(egg.scale.x||1))),
     Math.max(.02,Math.min(.14,(eggY+.27-(s.H/2-s.touch.y)/(s.R*1.03))/(EGG_KY*(egg.scale.y||1))+.071)));
  }
  shellPress.value=peel===0?Math.max(0,Math.min(1,s.pressure||0)):0;
  const intact=(s.phase==='intact');
  // 爆浆进度：剥壳越多，浆越多；壳全掉后直接爆满
  const bp=intact?Math.min(1,peel/7):1;
  if(tearRim)tearRim.visible=peel>0;
  creams.forEach((cream,i)=>{cream.visible=bp>.10+i*.095;});
  if(eggWhole)eggWhole.visible=(peel===0);
  if(eggCore)eggCore.visible=peel>0;
  if(eggBody)eggBody.visible=peel>0&&!eggStages.length;
  eggStages.forEach((stage,i)=>{stage.visible=peel===i+1;});
  flaps.forEach((f,i)=>{
   f.visible=intact&&peel>0&&i>=peel&&!eggStages.length;
   if(!f.visible)return;
   const ang=flapAngle(peel,i);
   const p=f.userData.pivotV,ax=f.userData.axisV;
   if(!p||!ax||!ang)return;
   f.matrix.makeTranslation(p.x,p.y,p.z)
     .multiply(new THREE.Matrix4().makeRotationAxis(ax,ang))
     .multiply(new THREE.Matrix4().makeTranslation(-p.x,-p.y,-p.z));
  });
  mounds.forEach((m,i)=>{
   const k=Math.max(0,Math.min(1,(peel-1.2-i*1.35)/4.2));
   m.visible=k>0.001;
   m.scale.set(1,k,1);
  });
  ropes.forEach((r,i)=>{
   const k=Math.max(0,Math.min(1,(peel-2.2-i*1.10)/4.5));
   r.visible=k>0.001;
   r.scale.set(1,k,1);
  });
  if(pool){
   // The exported puddle follows the rotating egg; a separate plate mesh
   // below provides an anchored, slowly spreading spill instead.
   pool.visible=false;
  }
  const spill=Math.max(0,Math.min(1,(peel-4.3)/2.7));
  const puddleY=(s.H/2-(s.CY+s.R*.88))/(s.R*1.03)+.015;
  updateEggFlow(s,eggX,puddleY,peel);
  eggPuddle.visible=spill>0.01&&eggSpill>.005;
  eggPuddleShadow.visible=eggPuddle.visible;
  if(eggPuddle.visible){
   updateEggPuddle(s,eggX,puddleY,spill);
   const spread=(.45+spill*.43)*Math.min(1,eggSpill*3.2);
   eggPuddleShadow.position.set(eggX,puddleY-.018,.30);
   eggPuddleShadow.scale.set(spread*2.2,.29,1);
  }
 }
 const contact=scene.getObjectByName('EggContact');
 if(contact){contact.visible=egg.visible;contact.position.set(eggX,(s.H/2-(s.CY+s.R*.91))/(s.R*1.03)+.025,.12);}
 if(pistachio.visible){
  pistachio.position.copy(egg.position);pistachio.position.y-=EGG_LIFT;
  pistachio.rotation.z=Math.sin(s.time*1.5)*(s.phase==='intact'?.006:.03);
  pistachio.scale.set(1+(s.slimePull||0)*.17,1-(s.pressure||0)*(s.phase==='intact'?.015:.08),1);
  pistachioCore.scale.set(1+(s.slimePull||0)*.14,1-(s.pressure||0)*(s.phase==='intact'?.05:0),1);
  pistachioShell.visible=s.phase==='intact'&&s.peelCount===0;
  pistachioPieces.forEach((tile,i)=>{tile.visible=s.phase==='intact'&&s.peelCount>0&&i>=s.peelCount;
   tile.rotation.y=(s.pressure||0)*.025*(i%2?1:-1);});
 }
 renderer.render(scene,camera);
}draw();
