import * as THREE from './three.module.js';
import {GLTFLoader} from './GLTFLoader.js';
import {clone as cloneSkeleton} from './SkeletonUtils.js';
const canvas=document.getElementById('hand3d');
const api={ready:false,error:null,pose:{},hands:[],update(state){this.pose=state;}};
window.__NN3D=api;
let renderer,scene,camera,hands=[],skinMapCache=null;
try{
 renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.05;
 scene=new THREE.Scene();
 camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,100);
 camera.position.set(0,0,10);camera.lookAt(0,0,0);
 scene.add(new THREE.HemisphereLight(0xffffff,0xd5b7ae,1.8));
 const key=new THREE.DirectionalLight(0xfff7f1,2.1);key.position.set(-3,5,7);scene.add(key);
 const fill=new THREE.DirectionalLight(0xffffff,.85);fill.position.set(5,1,6);scene.add(fill);
 const gltf=await new GLTFLoader().loadAsync('../../assets/3d/realhand-right.glb');
 for(let i=0;i<2;i++){
  const root=new THREE.Group(),obj=i===0?gltf.scene:cloneSkeleton(gltf.scene);
  root.add(obj);scene.add(root);
  const bones={};obj.traverse(o=>{if(o.isBone){bones[o.name]=o;bones[o.name.replace(':','')]=o;}if(o.isSkinnedMesh){o.frustumCulled=false;const mat=o.material.clone();if(o.name==='hand_skin'){mat.map=lightSkinMap(mat.map);mat.color.set(0xffffff);mat.roughness=.62;mat.normalScale.set(.48,.48);}else{mat.color.set(0xf3d4d7);mat.roughness=.25;mat.metalness=0;}o.material=mat;}});
  const neutral={};for(const [name,bone] of Object.entries(bones))neutral[name]=bone.quaternion.clone();
  hands.push({root,obj,bones,neutral,side:i===0?'left':'right'});
 }
 api.hands=hands;api.ready=true;
}catch(e){api.error=String(e);console.error('3D hands unavailable',e);}
const X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(0,0,1);
function lightSkinMap(source){
 if(!source||!source.image)return source;
 if(skinMapCache)return skinMapCache;
 const img=source.image,c=document.createElement('canvas');c.width=img.width;c.height=img.height;
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
 const data=ctx.getImageData(0,0,c.width,c.height),p=data.data;
 for(let i=0;i<p.length;i+=4){const shade=((p[i]*.3+p[i+1]*.59+p[i+2]*.11)-128)*.3;
  p[i]=Math.min(255,239+shade);p[i+1]=Math.min(255,213+shade);p[i+2]=Math.min(255,207+shade);}
 ctx.putImageData(data,0,0);
 skinMapCache=new THREE.CanvasTexture(c);skinMapCache.colorSpace=THREE.SRGBColorSpace;
 skinMapCache.flipY=source.flipY;skinMapCache.wrapS=source.wrapS;skinMapCache.wrapT=source.wrapT;
 return skinMapCache;
}
function rotateBone(hand,name,axis,angle){const b=hand.bones[name];if(!b)return;b.quaternion.copy(hand.neutral[name]).multiply(new THREE.Quaternion().setFromAxisAngle(axis,angle));}
function poseHand(hand,s){
 const info=hand.side==='left'?s.left:s.right,root=hand.root;
 if(!info){root.visible=false;return;}root.visible=!!s.visible;
 const p=THREE.MathUtils.clamp(Math.max(s.pulse||0,s.pressure||0,info.pinch||0),0,1),a=s.action||'pinch',t=s.time||0;
 const unit=s.R*.95;
 root.position.set((info.x-s.W/2)/unit+(hand.side==='left'?-1.12:1.12)+(hand.side==='left'?.16:-.16)*p,(s.H/2-info.y)/unit+.18-.06*p,.12);
 root.scale.setScalar(10.5);
 if(hand.side==='left')root.scale.x*=-1;
 root.rotation.set(0,0,0);
 hand.obj.rotation.set(.35,.45,1.04);
 const motion=a==='knead'?Math.sin(t*9):a==='rub'?Math.sin(t*15):0;
 root.position.x+=(hand.side==='left'?-1:1)*p*motion*(a==='rub'?.09:.025);
 root.position.y+=p*motion*(a==='knead'?.075:0);
 hand.obj.rotation.x+=p*motion*(a==='knead'?.065:.025);
 const curl=p*(a==='pull'?.28:1);
 const neutralCurl=.06;
 for(const [name,f] of [['Index',1],['Middle',.8],['Ring',.72],['Pinky',.65]]){
  const wiggle=p*motion*(a==='rub'?.1:a==='knead'?.13:0);
  rotateBone(hand,`mixamorigRightHand${name}1`,X,(neutralCurl+curl*.62)*f+wiggle);
  rotateBone(hand,`mixamorigRightHand${name}2`,X,(neutralCurl+curl*.83)*f+wiggle*.5);
  rotateBone(hand,`mixamorigRightHand${name}3`,X,(neutralCurl+curl*.36)*f);
 }
 const sign=-1;
 rotateBone(hand,'mixamorigRightHandThumb1',Z,sign*curl*.34);
 rotateBone(hand,'mixamorigRightHandThumb2',X,sign*curl*.48);
 rotateBone(hand,'mixamorigRightHandThumb3',X,sign*curl*.3);
}
function draw(){
 requestAnimationFrame(draw);if(!api.ready)return;
 const s=api.pose;if(!s||!s.W||!s.H)return;
 if(canvas.width!==Math.round(s.W*renderer.getPixelRatio())||canvas.height!==Math.round(s.H*renderer.getPixelRatio())){
  renderer.setSize(s.W,s.H,false);camera.left=-s.W/(s.R*.95)/2;camera.right=-camera.left;
  camera.top=s.H/(s.R*.95)/2;camera.bottom=-camera.top;camera.updateProjectionMatrix();
 }
 hands.forEach(h=>poseHand(h,s));renderer.render(scene,camera);
}
draw();
