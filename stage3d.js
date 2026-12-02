/* 脆皮捏捏 · 3D 展台
 *
 * 加载 Blender 导出的 egg_burst.glb（爆浆鹅蛋竖切片），提供真实 3D 交互：
 *   - 鼠标拖拽 / MoveNet 体感手势 都能"捏"蛋（顶点着色器实时压陷）
 *   - 捏到底自动破壳：单壳隐去，7 片壳外翻 + 奶油/蛋黄/拉丝/蛋液滩显形
 *   - 破壳后继续捏：蛋黄被压扁、拉丝抖动
 *
 * 手势数据复用 2D 游戏的共享接口 window.__NN3D.pose（由 index.html 每帧写入），
 * 所以体感只需要开一次摄像头，不需要再跑一套 MoveNet。
 */
import * as THREE from './vendor/three/three.module.js';
import { GLTFLoader } from './vendor/three/GLTFLoader.js';

const cv = document.getElementById('s3d');
const btnReset = document.getElementById('s3dReset');
const btnIntact = document.getElementById('s3dIntact');
const btnCrack = document.getElementById('s3dCrack');
const stateEl = document.getElementById('s3dState');

const EGG_C = new THREE.Vector3(0, 0.042, 0);   // 蛋心（GLB 坐标系，Y 轴向上）
const EGG_R = 0.056;

let renderer, scene, camera, ready = false, failed = null;
let parts = {};                                 // 名称 -> Object3D
let shellMesh = null;

const U = {
  uPress: { value: 0 },
  uPressPos: { value: new THREE.Vector3() },
  uTime: { value: 0 },
};

const S = {
  phase: 'intact',      // intact | cracked
  press: 0,             // 当前捏压力（平滑后）
  target: 0,            // 目标捏压力
  holdTime: 0,          // 维持高压的时长
  crackT: 0,            // 破壳动画进度 0..1
  pointerDown: false,
  pointer: new THREE.Vector2(),
  active: false,        // 页面是否可见
};

/* ---------------------------------------------------------- 场景 */
function initScene() {
  renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);

  camera = new THREE.PerspectiveCamera(24, 1, 0.01, 100);
  camera.position.set(0, 0.118, 0.36);
  camera.lookAt(0, 0.042, 0);

  // 灯位对齐 Blender studio_lights：左上主光 + 右补光 + 后上轮廓光 + 顶光
  const key = new THREE.DirectionalLight(0xfff4e8, 2.6); key.position.set(-0.28, 0.34, 0.26); scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.55); fill.position.set(0.34, 0.12, 0.22); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xfff0dd, 1.5); rim.position.set(0.06, 0.30, -0.30); scene.add(rim);
  const top = new THREE.DirectionalLight(0xffffff, 0.9); top.position.set(0, 0.52, 0.06); scene.add(top);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x1a1a1a, 0.18));

  // 黑色亮面台面
  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 4),
    new THREE.MeshStandardMaterial({ color: 0x030303, roughness: 0.40, metalness: 0.0 })
  );
  table.rotation.x = -Math.PI / 2;
  scene.add(table);

  resize();
  window.addEventListener('resize', resize);
}

/* 顶点着色器：按压点做高斯压陷 + 弹性抖动 */
function patchShell(mat) {
  if (!mat) return;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uPress = U.uPress;
    sh.uniforms.uPressPos = U.uPressPos;
    sh.uniforms.uTime = U.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uPress; uniform vec3 uPressPos; uniform float uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vec3 nrm = normalize(normal);
  float d = distance(transformed, uPressPos);
  float g = exp(-pow(d / 0.026, 2.0));
  float wob = sin(uTime * 13.0 + transformed.y * 26.0) * 0.0009 * uPress;
  transformed -= nrm * (uPress * 0.0145 * g);
  transformed += nrm * wob * g;
}`);
  };
  mat.customProgramCacheKey = () => 'eggpress';
}

function register(obj, prefix) {
  obj.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = false; o.receiveShadow = false;
    if (o.material && o.material.isMeshStandardMaterial) {
      o.material.envMapIntensity = 1.0;
    }
  });
  const key = obj.name.replace(/\.\d+$/, '');
  if (prefix) parts[prefix] = obj; else parts[key] = obj;
}

async function loadEgg() {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('./assets/3d/egg_burst.glb');
  const root = gltf.scene;
  root.traverse((o) => {
    if (!o.isMesh) return;
    const nm = o.name.replace(/\.\d+$/, '');
    if (nm === 'ShellWhole') {
      shellMesh = o;
      patchShell(o.material);
    } else if (nm.startsWith('Shell_')) {
      parts.shards.push(o);
    } else if (nm === 'Cream') parts.cream = o;
    else if (nm === 'Yolk') parts.yolk = o;
    else if (nm === 'Pool') parts.pool = o;
    else if (nm.startsWith('Strand')) parts.strands.push(o);
    else if (nm === 'Plate') parts.plate = o;
  });
  scene.add(root);
  parts.root = root;
  setPhase('intact', true);
  ready = true;
  if (stateEl) stateEl.textContent = '已加载 · 整蛋（拖拽或捏合可挤压）';
}

function setPhase(p, instant) {
  S.phase = p;
  const cracked = p === 'cracked';
  if (shellMesh) {
    shellMesh.visible = !cracked || S.crackT < 0.55;
    shellMesh.material.transparent = cracked;
    shellMesh.material.opacity = cracked ? Math.max(0, 1 - S.crackT / 0.55) : 1;
  }
  parts.shards.forEach((s) => { s.visible = cracked; });
  if (parts.cream) parts.cream.visible = cracked;
  if (parts.yolk) parts.yolk.visible = cracked;
  if (parts.pool) parts.pool.visible = cracked;
  parts.strands.forEach((s) => { s.visible = cracked; });
  if (instant) S.crackT = cracked ? 1 : 0;
  if (stateEl) {
    stateEl.textContent = cracked ? '已破壳 · 继续捏可压扁蛋黄' : '整蛋 · 拖拽或捏合可挤压';
  }
}

/* ---------------------------------------------------------- 输入 */
function pointerToWorld(nx, ny) {
  if (!camera) return null;
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(nx, ny), camera);
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hit = new THREE.Vector3();
  if (!ray.ray.intersectPlane(plane, hit)) return null;
  // 限制在蛋体范围内
  const v = hit.clone().sub(EGG_C);
  v.y *= 1.35;                        // 蛋是扁的，纵向范围收紧
  if (v.length() > EGG_R) v.setLength(EGG_R);
  return EGG_C.clone().add(v);
}

function readPose() {
  const api = window.__NN3D;
  if (!api || !api.pose || !api.pose.left && !api.pose.right) return null;
  const s = api.pose;
  const L = s.left, R = s.right;
  const hand = (L && L.pinch >= (R ? R.pinch : 0)) ? L : R;
  if (!hand) return null;
  const p = Math.max(hand.pinch || 0, hand.pulse || 0, s.pulse || 0, s.pressure || 0);
  return { nx: (hand.x - s.W / 2) / s.W, ny: -(hand.y - s.H / 2) / s.H, p: Math.min(1, p) };
}

function updateInput(dt) {
  // 鼠标优先；没有鼠标操作时回落到体感手势
  let nx = null, ny = null, target = 0;
  if (S.pointerDown || S.pointerInside) {
    nx = S.pointer.x; ny = S.pointer.y;
    target = S.pointerDown ? 1 : 0;
  } else {
    const pose = readPose();
    if (pose && pose.p > 0.02) {
      nx = pose.nx * 2 - 1;
      ny = pose.ny * 2 - 1;
      target = pose.p;
    }
  }
  if (nx === null) { S.target = 0; }
  else {
    S.target = target;
    const w = pointerToWorld(nx, ny);
    if (w && shellMesh) {
      const local = shellMesh.worldToLocal(w.clone());
      U.uPressPos.value.lerp(local, Math.min(1, dt * 14));
    }
  }
  S.press += (S.target - S.press) * Math.min(1, dt * 9);
  U.uPress.value = S.press;
  U.uTime.value += dt;
}

/* ---------------------------------------------------------- 状态机 */
function updateState(dt) {
  if (S.phase === 'intact') {
    if (S.press > 0.72) {
      S.holdTime += dt;
      if (S.holdTime > 0.30) {
        setPhase('cracked');
        S.crackT = 0;
        S.holdTime = 0;
      }
    } else S.holdTime = Math.max(0, S.holdTime - dt * 2);
  } else {
    // 破壳动画：壳片向外翻出
    if (S.crackT < 1) {
      S.crackT = Math.min(1, S.crackT + dt * 1.6);
      const k = S.crackT;
      parts.shards.forEach((s, i) => {
        const dir = new THREE.Vector3(Math.cos(i * 1.7), 0.25, Math.sin(i * 1.7)).normalize();
        s.position.copy(dir).multiplyScalar(0.012 * k * (0.7 + 0.5 * ((i * 3) % 4) / 3));
        s.rotation.x = 0.25 * k * ((i % 2) ? 1 : -1);
      });
    }
    // 继续捏：蛋黄被压扁 + 拉丝抖动
    const k = 1 - S.press * 0.30;
    if (parts.yolk) { parts.yolk.scale.set(1 + (1 - k) * 0.5, k, 1 + (1 - k) * 0.5); }
    if (parts.cream) parts.cream.scale.set(1 + (1 - k) * 0.4, k, 1 + (1 - k) * 0.4);
    parts.strands.forEach((s, i) => {
      s.rotation.y = Math.sin(U.uTime.value * 6 + i) * 0.12 * S.press;
    });
  }
}

/* ---------------------------------------------------------- 循环 */
let last = performance.now();
function loop() {
  requestAnimationFrame(loop);
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!renderer) return;
  if (S.active && ready) {
    updateInput(dt);
    updateState(dt);
  }
  renderer.render(scene, camera);
}

function resize() {
  if (!renderer || !cv) return;
  const w = cv.clientWidth || cv.parentElement.clientWidth || 800;
  const h = cv.clientHeight || cv.parentElement.clientHeight || 600;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

/* ---------------------------------------------------------- 对外接口 */
window.__NNSTAGE3D = {
  onPage(p) {
    S.active = (p === 'stage3d');
    if (!S.active) { S.target = 0; S.press = 0; U.uPress.value = 0; }
  },
};

function bindUI() {
  if (cv) {
    cv.addEventListener('pointerdown', (e) => {
      S.pointerDown = true; S.pointerInside = true;
      const r = cv.getBoundingClientRect();
      S.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', (e) => {
      const r = cv.getBoundingClientRect();
      S.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      S.pointerInside = true;
    });
    const up = () => { S.pointerDown = false; };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => { S.pointerInside = false; S.pointerDown = false; });
  }
  if (btnReset) btnReset.onclick = () => { setPhase('intact', true); S.press = 0; S.target = 0; S.holdTime = 0; };
  if (btnIntact) btnIntact.onclick = () => setPhase('intact', true);
  if (btnCrack) btnCrack.onclick = () => { setPhase('cracked'); S.crackT = 0; };
}

/* ---------------------------------------------------------- 启动 */
(async function boot() {
  parts.shards = []; parts.strands = [];
  try {
    initScene();
    bindUI();
    loop();
    await loadEgg();
  } catch (e) {
    failed = String(e);
    console.error('3D 展台加载失败', e);
    if (stateEl) stateEl.textContent = '3D 资源加载失败：' + failed;
  }
})();
