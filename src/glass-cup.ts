// Demo 01 — glass cup.
// The cup from the three.js vs Blender comparison video: Blender ray-traces
// it slowly, three.js performs it live at 60 fps. LatheGeometry spins the
// cup profile; MeshPhysicalMaterial transmission does the refraction.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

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
  transmission: 1, thickness: 0.35, ior: 1.5,
  clearcoat: 0.6, clearcoatRoughness: 0.1,
  envMapIntensity: 1.4, specularIntensity: 1.1,
});
const cup = new THREE.Mesh(
  new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 96),
  glassMat,
);
cup.castShadow = true;
scene.add(cup);

// Liquid. Deliberately NOT a transmission material: transmissive objects
// do not enter each other's refraction buffer in three.js, so a
// transmissive liquid behind the transmissive cup wall is invisible
// except for its top surface. A plain transparent material with real
// color renders through the glass correctly.
const liquidMat = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color().setHSL(32 / 360, 0.85, 0.42),
  roughness: 0.08, transparent: true, opacity: 0.82,
  ior: 1.33, envMapIntensity: 0.9, depthWrite: false,
});
const liquidProfile: Array<[number, number]> = [
  [0.0, 0.20], [0.58, 0.20], [0.66, 1.28], [0.0, 1.28],
];
scene.add(new THREE.Mesh(
  new THREE.LatheGeometry(liquidProfile.map(([x, y]) => new THREE.Vector2(x, y)), 72),
  liquidMat,
));

// Ice cubes.
const iceGroup = new THREE.Group();
const iceMat = new THREE.MeshPhysicalMaterial({
  color: 0xdff2ff, roughness: 0.22, transmission: 0.85,
  thickness: 0.5, ior: 1.31, envMapIntensity: 1.2,
});
const icePoses: Array<[number, number, number, number]> = [
  [0.22, 1.18, 0.10, 0.4], [-0.26, 1.05, -0.14, 1.1],
  [0.02, 0.78, -0.30, 2.0], [-0.10, 1.32, 0.28, 0.8],
];
for (const [x, y, z, r] of icePoses) {
  const cube = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), iceMat);
  cube.position.set(x, y, z);
  cube.rotation.set(r, r * 1.7, r * 0.6);
  iceGroup.add(cube);
}
scene.add(iceGroup);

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
$('hue').addEventListener('input', (e) => {
  const v = Number((e.target as HTMLInputElement).value);
  liquidMat.color.setHSL(v / 360, 0.85, 0.42);
  $('hueV').textContent = `${v}°`;
});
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
$('ice').addEventListener('click', (e) => {
  iceGroup.visible = !iceGroup.visible;
  (e.currentTarget as HTMLElement).classList.toggle('on', iceGroup.visible);
});
$('balls').addEventListener('click', (e) => {
  ballGroup.visible = !ballGroup.visible;
  (e.currentTarget as HTMLElement).classList.toggle('on', ballGroup.visible);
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
