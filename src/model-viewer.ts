// Demo 02 — model viewer.
// Drag in a GLB/GLTF/OBJ/STL model (e.g. from an image-to-3D generator
// like Tripo) and orbit it; drag in an image and it becomes a relief
// plane displaced by luminance — pseudo-3D, not real modeling, and the
// page says so. Everything runs locally; files never leave the browser.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { showVersionBadge } from './version';

showVersionBadge();

const app = document.getElementById('app')!;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x101418);
scene.environment = new THREE.PMREMGenerator(renderer)
  .fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.01, 500);
camera.position.set(3.2, 2.0, 4.6);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.1;
renderer.domElement.addEventListener('pointerdown', () => setSpin(false), { once: true });

const key = new THREE.DirectionalLight(0xffffff, 2.2);
key.position.set(4, 6, 3);
scene.add(key);
scene.add(new THREE.AmbientLight(0x8899bb, 0.35));

// Ground grid for scale reference.
const grid = new THREE.GridHelper(10, 20, 0x3a4654, 0x232b34);
grid.position.y = -1.25;
scene.add(grid);

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
// --- i18n (zh/en toggle, ?lang=en, remembered) ---
type Lang = 'zh' | 'en';
let lang: Lang = (new URLSearchParams(location.search).get('lang')
  ?? localStorage.getItem('viewer-lang') ?? 'zh') === 'en' ? 'en' : 'zh';
const STR = {
  zh: {
    title: '3D 查看器', ways: '三种打开方式：拖入文件 · 上传 · 粘贴链接',
    formats: '支持 GLB / GLTF / OBJ / STL 模型和图片（图片变浮雕面）',
    depth: '浮雕深度', loadUrl: '加载链接', upload: '上传文件', spin: '自动旋转',
    wire: '线框', bgLight: '浅色背景', bgDark: '深色背景', drop: '松手加载',
    urlPh: '粘贴模型或图片链接 https://…',
    tris: (n: string) => `${n} 三角面 · 拖动旋转，滚轮/双指缩放`,
    rocket: '示例：代码搭的小火箭，拖入你的模型或图片试试',
    relief: '图片浮雕（亮度起伏，伪 3D）',
    loading: (n: string) => `加载 ${n} …`,
    badImage: '图片读不出来',
    unsupported: (n: string) => `不支持这个格式：${n}（要 GLB/GLTF/OBJ/STL 或图片）`,
    loadFail: (n: string, e: string) => `加载失败：${n}（${e}）`,
    urlFail: (e: string) => `链接加载失败（${e}）。常见原因：对方网站不允许跨站读取（CORS），把文件下载后用「上传文件」打开。`,
    unknown: '未知错误',
    samples: '示例…', log: '日志',
  },
  en: {
    title: '3D Viewer', ways: 'Three ways in: drag & drop · upload · paste a link',
    formats: 'GLB / GLTF / OBJ / STL models and images (images become relief planes)',
    depth: 'Relief depth', loadUrl: 'Load link', upload: 'Upload file', spin: 'Auto-rotate',
    wire: 'Wireframe', bgLight: 'Light background', bgDark: 'Dark background', drop: 'Drop to load',
    urlPh: 'Paste a model or image link https://…',
    tris: (n: string) => `${n} triangles · drag to orbit, scroll/pinch to zoom`,
    rocket: 'Sample: a rocket built from code — drop in your own model or image',
    relief: 'Image relief (luminance displacement, pseudo-3D)',
    loading: (n: string) => `Loading ${n} …`,
    badImage: 'Could not read the image',
    unsupported: (n: string) => `Unsupported format: ${n} (need GLB/GLTF/OBJ/STL or an image)`,
    loadFail: (n: string, e: string) => `Load failed: ${n} (${e})`,
    urlFail: (e: string) => `Link failed (${e}). Usually the site blocks cross-origin reads (CORS) — download the file and use Upload instead.`,
    unknown: 'unknown error',
    samples: 'Samples…', log: 'Log',
  },
} as const;
const t = () => STR[lang];

// Status toast for progress/success; errors get their own bar that no
// later status can overwrite — it stays until tapped away. Every event
// also lands in the log panel (日志 button), timestamped.
const toast = $('toast');
const errbar = $('errbar');
const logEl = $('log');
let toastTimer = 0;
function logEvent(msg: string): void {
  const line = `[${new Date().toLocaleTimeString()}] ${msg}`;
  logEl.textContent = logEl.textContent ? `${logEl.textContent}\n${line}` : line;
  logEl.scrollTop = logEl.scrollHeight;
}
function showStatus(msg: string, isError = false): void {
  logEvent(isError ? `ERROR ${msg}` : msg);
  if (isError) {
    errbar.textContent = `⚠ ${msg}（点此关闭 / tap to dismiss）`;
    errbar.className = 'show';
    return;
  }
  toast.textContent = msg;
  toast.className = 'show';
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toast.className = ''; }, 4000);
}
errbar.addEventListener('click', () => { errbar.className = ''; });
let lastStatus = '';

let current: THREE.Object3D | undefined;
let wireframe = false;

function frameObject(obj: THREE.Object3D): void {
  // Idempotent: measure from identity transform, or a second call would
  // rescale an already-scaled object and shrink it (wireframe toggle bug).
  obj.scale.setScalar(1);
  obj.position.set(0, 0, 0);
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scale = 2.4 / maxDim;
  obj.scale.setScalar(scale);
  obj.position.copy(center.multiplyScalar(-scale));
  controls.target.set(0, 0, 0);
  camera.position.set(3.2, 2.0, 4.6);
  controls.update();
  let tris = 0;
  obj.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.isMesh) {
      const geo = mesh.geometry as THREE.BufferGeometry;
      tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if ('wireframe' in m) (m as THREE.MeshStandardMaterial).wireframe = wireframe;
      }
    }
  });
  lastStatus = t().tris(Math.round(tris).toLocaleString());
}

function setCurrent(obj: THREE.Object3D, label: string): void {
  if (current) scene.remove(current);
  current = obj;
  scene.add(obj);
  frameObject(obj);
  showStatus(`${label} · ${lastStatus}`);
}

// Built-in sample so the page is never empty: a procedural low-poly
// rocket from primitives (no external asset to go stale).
function sampleRocket(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe8eef4, roughness: 0.35, metalness: 0.15 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd94f4f, roughness: 0.4 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.5, metalness: 0.4 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 1.7, 40), bodyMat);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.85, 40), redMat);
  nose.position.y = 1.27;
  const window_ = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 32, 24),
    new THREE.MeshPhysicalMaterial({ color: 0x5db9e8, roughness: 0.05, metalness: 0.1, clearcoat: 1 }),
  );
  window_.position.set(0, 0.45, 0.40);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.34, 0.35, 32), darkMat);
  nozzle.position.y = -1.02;
  g.add(body, nose, window_, nozzle);
  for (let i = 0; i < 3; i += 1) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.75, 0.5), redMat);
    const a = (i / 3) * Math.PI * 2;
    fin.position.set(Math.sin(a) * 0.55, -0.72, Math.cos(a) * 0.55);
    fin.rotation.y = a;
    fin.rotation.x = Math.cos(a) * 0.18;
    fin.rotation.z = -Math.sin(a) * 0.18;
    g.add(fin);
  }
  return g;
}
setCurrent(sampleRocket(), t().rocket);

// Image -> relief plane: luminance displaces vertices. Honest pseudo-3D.
let reliefDepth = 0.35;
let reliefImage: HTMLImageElement | undefined;
function buildRelief(): void {
  if (!reliefImage) return;
  const img = reliefImage;
  const aspect = img.naturalWidth / img.naturalHeight;
  const w = aspect >= 1 ? 2.6 : 2.6 * aspect;
  const h = aspect >= 1 ? 2.6 / aspect : 2.6;
  const seg = 180;
  const geo = new THREE.PlaneGeometry(w, h, seg, Math.round(seg / aspect) || seg);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = Math.max(1, Math.round(256 / aspect));
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const u = (pos.getX(i) / w) + 0.5;
    const v = 0.5 - (pos.getY(i) / h);
    // Clamp both ends: float32 vertex coords make v a hair negative on
    // the top row, py=-1 read undefined -> NaN row -> NaN bounding box
    // -> whole plane at NaN position, invisible (2026-12-27).
    const px = Math.max(0, Math.min(canvas.width - 1, Math.floor(u * canvas.width)));
    const py = Math.max(0, Math.min(canvas.height - 1, Math.floor(v * canvas.height)));
    const idx = (py * canvas.width + px) * 4;
    const lum = (pixels[idx] * 0.299 + pixels[idx + 1] * 0.587 + pixels[idx + 2] * 0.114) / 255;
    pos.setZ(i, (lum - 0.5) * reliefDepth);
  }
  geo.computeVertexNormals();
  // Texture from a canvas, not the <img>: on Android Chrome an img-element
  // texture can upload black before decode finishes, and a black plane on
  // a dark background reads as "image did not load" (Stone, 2026-12-27).
  const texCanvas = document.createElement('canvas');
  const texScale = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
  texCanvas.width = Math.max(1, Math.round(img.naturalWidth * texScale));
  texCanvas.height = Math.max(1, Math.round(img.naturalHeight * texScale));
  texCanvas.getContext('2d')!.drawImage(img, 0, 0, texCanvas.width, texCanvas.height);
  const texture = new THREE.CanvasTexture(texCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    map: texture, roughness: 0.85, side: THREE.DoubleSide,
    // Emissive floor so the image is visible even if lighting is dim.
    emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.45,
  }));
  mesh.frustumCulled = false;
  setCurrent(mesh, t().relief);
}

async function loadFile(file: File): Promise<void> {
  const name = file.name.toLowerCase();
  showStatus(t().loading(file.name));
  try {
    // Some sources (Android file managers, some CDNs) hand over an empty
    // or generic MIME type; fall back to the extension.
    const isImage = file.type.startsWith('image/')
      || /\.(jpe?g|png|webp|gif|bmp|avif)$/.test(name);
    if (isImage) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error(t().badImage));
        img.src = url;
      });
      await img.decode().catch(() => undefined);
      reliefImage = img;
      buildRelief();
      return;
    }
    const buffer = await file.arrayBuffer();
    if (name.endsWith('.glb') || name.endsWith('.gltf')) {
      const gltf = await new GLTFLoader().parseAsync(buffer, '');
      setCurrent(gltf.scene, file.name);
    } else if (name.endsWith('.obj')) {
      const obj = new OBJLoader().parse(new TextDecoder().decode(buffer));
      obj.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (mesh.isMesh && !(mesh.material as THREE.Material)?.type?.includes('Standard')) {
          mesh.material = new THREE.MeshStandardMaterial({ color: 0xb8c4d0, roughness: 0.45, metalness: 0.1 });
        }
      });
      setCurrent(obj, file.name);
    } else if (name.endsWith('.stl')) {
      const geo = new STLLoader().parse(buffer);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        color: 0xb8c4d0, roughness: 0.45, metalness: 0.1,
      }));
      setCurrent(mesh, file.name);
    } else {
      showStatus(t().unsupported(file.name), true);
    }
  } catch (err) {
    showStatus(t().loadFail(file.name, err instanceof Error ? err.message : t().unknown), true);
  }
}

// Drag & drop + file picker.
const drop = $('drop');
addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
addEventListener('dragleave', () => drop.classList.remove('over'));
addEventListener('drop', (e) => {
  e.preventDefault();
  drop.classList.remove('over');
  const file = e.dataTransfer?.files?.[0];
  if (file) void loadFile(file);
});
$('open').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (file) void loadFile(file);
});

// Paste-a-link loading. The remote server must allow CORS (GitHub raw,
// most CDNs and model hosts do; random hotlink-protected sites do not).
async function loadFromUrl(raw: string): Promise<void> {
  const url = raw.trim();
  if (!url) return;
  history.replaceState(null, '', `${location.pathname}?src=${encodeURIComponent(url)}`);
  showStatus(t().loading(url));
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const path = new URL(url).pathname;
    const name = decodeURIComponent(path.split('/').pop() || 'model.glb');
    await loadFile(new File([blob], name, { type: blob.type }));
  } catch (err) {
    showStatus(t().urlFail(err instanceof Error ? err.message : t().unknown), true);
  }
}
$('loadUrl').addEventListener('click', () => {
  void loadFromUrl(($('url') as HTMLInputElement).value);
});
$('url').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') void loadFromUrl(($('url') as HTMLInputElement).value);
});
// Sample dropdown: Khronos GLB models + two of Annabelle's renders as
// relief images (Weebly serves them with CORS *).
const KH = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0';
const ANN = 'https://sunflower111portfolio.weebly.com/uploads/7/9/9/0/79909554';
const SAMPLES: { zh: string; en: string; url?: string }[] = [
  { zh: '示例：代码小火箭', en: 'Sample: code rocket' },
  { zh: '模型：破损头盔 DamagedHelmet', en: 'Model: DamagedHelmet', url: `${KH}/DamagedHelmet/glTF-Binary/DamagedHelmet.glb` },
  { zh: '模型：鸭子 Duck', en: 'Model: Duck', url: `${KH}/Duck/glTF-Binary/Duck.glb` },
  { zh: '模型：牛油果 Avocado', en: 'Model: Avocado', url: `${KH}/Avocado/glTF-Binary/Avocado.glb` },
  { zh: '模型：灯笼 Lantern', en: 'Model: Lantern', url: `${KH}/Lantern/glTF-Binary/Lantern.glb` },
  { zh: '图片浮雕：Annabelle 的 King', en: "Relief image: Annabelle's King", url: `${ANN}/king-render2_3.png` },
  { zh: '图片浮雕：Annabelle 的番茄', en: "Relief image: Annabelle's Tomato", url: `${ANN}/tomato-render2_3.jpg` },
];
function fillSamples(): void {
  const sel = $('samples') as HTMLSelectElement;
  sel.innerHTML = '';
  SAMPLES.forEach((sample, i) => {
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = sample[lang];
    sel.appendChild(opt);
  });
}
$('samples').addEventListener('change', (e) => {
  const sample = SAMPLES[Number((e.target as HTMLSelectElement).value)];
  if (!sample) return;
  if (sample.url) {
    ($('url') as HTMLInputElement).value = sample.url;
    void loadFromUrl(sample.url);
  } else {
    history.replaceState(null, '', location.pathname);
    setCurrent(sampleRocket(), t().rocket);
  }
});

// Language toggle.
function applyLang(): void {
  document.documentElement.lang = lang === 'zh' ? 'zh' : 'en';
  $('tTitle').textContent = t().title;
  $('tWays').textContent = t().ways;
  $('tFormats').textContent = t().formats;
  $('tDepth').textContent = t().depth;
  $('loadUrl').textContent = t().loadUrl;
  $('open').textContent = t().upload;
  $('spin').textContent = t().spin;
  $('wire').textContent = t().wire;
  $('bg').textContent = bgIsLight ? t().bgDark : t().bgLight;
  $('drop').textContent = t().drop;
  ($('url') as HTMLInputElement).placeholder = t().urlPh;
  $('lang').textContent = lang === 'zh' ? 'EN' : '中文';
  $('logBtn').textContent = t().log;
  fillSamples();
}
$('lang').addEventListener('click', () => {
  lang = lang === 'zh' ? 'en' : 'zh';
  localStorage.setItem('viewer-lang', lang);
  applyLang();
});

// Shareable links: ?src=<url> (aliases ?img= ?model=) auto-loads on open.
// Loading from the link box rewrites the address bar to the same form, so
// copying the URL shares exactly what is on screen.
const params = new URLSearchParams(location.search);
const srcParam = params.get('src') ?? params.get('img') ?? params.get('model');
if (srcParam) {
  ($('url') as HTMLInputElement).value = srcParam;
  void loadFromUrl(srcParam);
}

// Controls.
function setSpin(on: boolean): void {
  controls.autoRotate = on;
  $('spin').classList.toggle('on', on);
}
$('spin').addEventListener('click', () => setSpin(!controls.autoRotate));
$('wire').addEventListener('click', (e) => {
  wireframe = !wireframe;
  (e.currentTarget as HTMLElement).classList.toggle('on', wireframe);
  // Flip the material flag only — never reframe: size and camera stay put.
  current?.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.isMesh) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if ('wireframe' in m) (m as THREE.MeshStandardMaterial).wireframe = wireframe;
      }
    }
  });
});
let bgIsLight = false;
$('bg').addEventListener('click', (e) => {
  bgIsLight = !bgIsLight;
  scene.background = new THREE.Color(bgIsLight ? 0xe8eef4 : 0x101418);
  (e.currentTarget as HTMLElement).classList.toggle('on', bgIsLight);
  (e.currentTarget as HTMLElement).textContent = bgIsLight ? t().bgDark : t().bgLight;
});
$('depth').addEventListener('input', (e) => {
  reliefDepth = Number((e.target as HTMLInputElement).value);
  $('depthV').textContent = reliefDepth.toFixed(2);
  if (reliefImage) buildRelief();
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

$('logBtn').addEventListener('click', (e) => {
  logEl.classList.toggle('show');
  (e.currentTarget as HTMLElement).classList.toggle('on', logEl.classList.contains('show'));
});
applyLang();

let frames = 0;
let last = performance.now();
renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
  frames += 1;
  const now = performance.now();
  if (now - last >= 500) {
    $('fps').textContent = `${Math.round((frames * 1000) / (now - last))} fps`;
    frames = 0;
    last = now;
  }
});
