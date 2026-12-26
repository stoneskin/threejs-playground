// Demo 01 — glass cup.
// The cup from the three.js vs Blender comparison video: Blender ray-traces
// it slowly, three.js performs it live at 60 fps. LatheGeometry spins the
// cup profile; MeshPhysicalMaterial transmission does the refraction.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { showVersionBadge } from './version';

showVersionBadge();

const app = document.getElementById('app')!;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x101418);
scene.environment = new THREE.PMREMGenerator(renderer)
  .fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 100);
camera.position.set(3.4, 2.3, 5.2);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.05, 0);
controls.enableDamping = true;
controls.minDistance = 2.6;
controls.maxDistance = 11;
controls.maxPolarAngle = Math.PI * 0.52;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.1;
// First touch stops the auto-rotate: hand feel wins.
renderer.domElement.addEventListener('pointerdown', () => setSpin(false), { once: true });

// One key light (angle adjustable) plus ambient fill.
const key = new THREE.DirectionalLight(0xffffff, 2.6);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.radius = 6;
scene.add(key);
scene.add(new THREE.AmbientLight(0x8899bb, 0.35));
function placeLight(deg: number): void {
  const a = THREE.MathUtils.degToRad(deg);
  key.position.set(Math.sin(a) * 6, 6.5, Math.cos(a) * 6);
}
placeLight(40);

// Table.
const table = new THREE.Mesh(
  new THREE.CylinderGeometry(4.6, 4.6, 0.18, 72),
  new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.32, metalness: 0.08 }),
);
table.position.y = -0.09;
table.receiveShadow = true;
scene.add(table);

// Glass cup: lathe profile goes up the outer wall, over the rim,
// down the inner wall, and closes at the base.
const profile: Array<[number, number]> = [
  [0.0, 0.02], [0.62, 0.02], [0.68, 0.10], [0.78, 1.55],
  [0.80, 1.95], // outer rim
  [0.74, 1.95], // inner rim
  [0.71, 1.50], [0.61, 0.22], [0.0, 0.16],
];
const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0xffffff, metalness: 0, roughness: 0.05,
  // thickness is the refraction volume depth, not the visual wall:
  // 0.35 exaggerated the offset and made the wall look thick.
  transmission: 1, thickness: 0.12, ior: 1.5,
  clearcoat: 0.6, clearcoatRoughness: 0.1,
  envMapIntensity: 1.4, specularIntensity: 1.1,
  // No depth write: the transparent liquid renders after the glass
  // (three.js order: opaque, transmissive, transparent) and must pass
  // the depth test against the cup wall to be visible from the side.
  depthWrite: false,
});
const cupGroup = new THREE.Group();
scene.add(cupGroup);
const cup = new THREE.Mesh(
  new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 96),
  glassMat,
);
cup.castShadow = true;
cupGroup.add(cup);

// Liquid: semi-transparent with a vertex-color gradient (darker at the
// bottom, like absorption through depth). Failure history on device:
// transmissive liquid is invisible behind the transmissive cup wall
// (transmissive objects do not enter each other's refraction buffer);
// transparent liquid lost the depth test against the glass from the
// side, showing only through the top opening; opaque liquid fixed
// visibility but looked solid. This version keeps transparency and
// removes the depth blocker instead: glass writes no depth, so the
// liquid blends over the refracted background from every angle.
const liquidMat = new THREE.MeshPhysicalMaterial({
  vertexColors: true, roughness: 0.12, clearcoat: 0.8,
  clearcoatRoughness: 0.15, envMapIntensity: 0.9,
  transparent: true, opacity: 0.78, depthWrite: false,
});
const DRINKS = {
  water: { top: 0x9fd4e8, bottom: 0x4d8fb5 },
  whisky: { top: 0xe09a3c, bottom: 0x8a4d12 },
  soda: { top: 0xa8e063, bottom: 0x4d8f2e },
} as const;
type Drink = keyof typeof DRINKS;
let drink: Drink = 'whisky';
let level = 0.62; // fraction of inner height
const liquid = new THREE.Mesh(new THREE.BufferGeometry(), liquidMat);
liquid.renderOrder = 2; // after ice, so submerged cubes get tinted
cupGroup.add(liquid);

// Inner wall radius from the cup profile, so the liquid hugs the glass
// instead of floating inside it with a visible gap ring.
function innerRadius(y: number): number {
  if (y <= 1.50) return 0.61 + (y - 0.22) * (0.10 / 1.28);
  return 0.71 + (y - 1.50) * (0.03 / 0.45);
}
function buildLiquid(): void {
  const topY = 0.22 + level * 1.45;
  const gap = 0.006;
  const pts: Array<[number, number]> = [
    [0.0, 0.20],
    [innerRadius(0.22) - gap, 0.20],
    [innerRadius(Math.min(topY, 1.50)) - gap, Math.min(topY, 1.50)],
  ];
  if (topY > 1.50) pts.push([innerRadius(topY) - gap, topY]);
  pts.push([0.0, topY]);
  const geo = new THREE.LatheGeometry(
    pts.map(([x, y]) => new THREE.Vector2(x, y)), 72,
  );
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const top = new THREE.Color(DRINKS[drink].top);
  const bottom = new THREE.Color(DRINKS[drink].bottom);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const t = THREE.MathUtils.clamp((pos.getY(i) - 0.2) / Math.max(topY - 0.2, 0.01), 0, 1);
    c.copy(bottom).lerp(top, t);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  liquid.geometry.dispose();
  liquid.geometry = geo;
}
buildLiquid();

// Ice cubes.
const iceGroup = new THREE.Group();
// Ice: plain transparent, not transmission — transmissive cubes vanish
// behind the transmissive cup wall at some angles (same refraction-
// buffer rule as the liquid). renderOrder 1 puts ice before the liquid
// (2) so submerged parts get tinted by the drink.
const iceMat = new THREE.MeshPhysicalMaterial({
  color: 0xdff2ff, roughness: 0.25, transparent: true, opacity: 0.55,
  depthWrite: false, envMapIntensity: 1.2, flatShading: true,
});
const icePoses: Array<[number, number, number, number]> = [
  [0.22, 1.18, 0.10, 0.4], [-0.26, 1.05, -0.14, 1.1],
  [0.02, 0.78, -0.30, 2.0], [-0.10, 1.32, 0.28, 0.8],
];
for (const [x, y, z, r] of icePoses) {
  const cube = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), iceMat);
  cube.position.set(x, y, z);
  cube.rotation.set(r, r * 1.7, r * 0.6);
  cube.renderOrder = 1;
  iceGroup.add(cube);
}
cupGroup.add(iceGroup);
let iceCount = 3;
function applyIce(): void {
  iceGroup.children.forEach((cube, i) => { cube.visible = i < iceCount; });
}
applyIce();

// Background balls: look through the glass to see refraction working.
const ballGroup = new THREE.Group();
const balls: Array<[number, number, number, number]> = [
  [0xd94f4f, -2.5, 0.55, -1.9], [0x4f8fd9, 2.6, 0.7, -2.1],
  [0x53b06a, 1.4, 0.42, -3.0], [0xe8b13c, -1.5, 0.4, -3.1],
  [0x9a6ad9, 0.1, 0.5, -3.6],
];
for (const [c, x, y, z] of balls) {
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(y, 48, 32),
    new THREE.MeshStandardMaterial({ color: c, roughness: 0.28, metalness: 0.05 }),
  );
  ball.position.set(x, y, z);
  ball.castShadow = true;
  ballGroup.add(ball);
}
scene.add(ballGroup);

// UI wiring.
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
$('rough').addEventListener('input', (e) => {
  const v = Number((e.target as HTMLInputElement).value);
  glassMat.roughness = v;
  $('roughV').textContent = v.toFixed(2);
});
$('level').addEventListener('input', (e) => {
  const v = Number((e.target as HTMLInputElement).value);
  level = v / 100;
  buildLiquid();
  $('levelV').textContent = `${v}%`;
});
$('opacity').addEventListener('input', (e) => {
  const v = Number((e.target as HTMLInputElement).value);
  liquidMat.opacity = v;
  $('opacityV').textContent = v.toFixed(2);
});
for (const name of Object.keys(DRINKS) as Drink[]) {
  $(`drink-${name}`).addEventListener('click', () => {
    drink = name;
    buildLiquid();
    for (const n of Object.keys(DRINKS)) {
      $(`drink-${n}`).classList.toggle('on', n === name);
    }
  });
}
$('light').addEventListener('input', (e) => {
  const v = Number((e.target as HTMLInputElement).value);
  placeLight(v);
  $('lightV').textContent = `${v}°`;
});
function setSpin(on: boolean): void {
  controls.autoRotate = on;
  $('spin').classList.toggle('on', on);
}
$('spin').addEventListener('click', () => setSpin(!controls.autoRotate));
$('ice').addEventListener('click', () => {
  iceCount = (iceCount + 1) % 5; // 0..4 cubes, then wraps
  applyIce();
  $('ice').textContent = iceCount === 0 ? '加冰' : `冰块 ×${iceCount}`;
  $('ice').classList.toggle('on', iceCount > 0);
});
$('balls').addEventListener('click', (e) => {
  ballGroup.visible = !ballGroup.visible;
  (e.currentTarget as HTMLElement).classList.toggle('on', ballGroup.visible);
});

// Tap the cup (or the button): clink + wobble. A tap is a pointerup
// close to its pointerdown, so dragging to rotate does not trigger it.
let wobble = 0;
let audio: AudioContext | undefined;
function tapCup(): void {
  wobble = 1;
  audio ??= new AudioContext();
  const t = audio.currentTime;
  for (const freq of [2093, 3136]) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.7);
  }
}
$('tap').addEventListener('click', tapCup);
let downAt: [number, number] | undefined;
renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downAt) return;
  const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
  downAt = undefined;
  if (moved > 6) return;
  const ray = new THREE.Raycaster();
  ray.setFromCamera(
    new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1),
    camera,
  );
  if (ray.intersectObject(cup).length > 0) tapCup();
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// FPS counter: proof of the live performance, 60 shows a second.
let frames = 0;
let last = performance.now();
renderer.setAnimationLoop(() => {
  if (wobble > 0.001) {
    const t = performance.now() / 1000;
    cupGroup.rotation.z = Math.sin(t * 22) * 0.035 * wobble;
    cupGroup.rotation.x = Math.cos(t * 19) * 0.02 * wobble;
    wobble *= 0.94;
  } else {
    cupGroup.rotation.set(0, 0, 0);
  }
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
