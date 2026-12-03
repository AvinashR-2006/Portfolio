// One persistent 3D stage. The model on screen follows the chapter being read.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';

const host = document.getElementById('stage');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lowEnd = (navigator.deviceMemory || 4) <= 2;

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (_) { return false; }
}
const canRun = !!host && webglOK() && !lowEnd;
if (!canRun) document.documentElement.classList.add('static');
else start();

function start() {

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
camera.position.set(0, 0.95, 6.2);
camera.lookAt(0, 0.7, 0);

scene.add(new THREE.HemisphereLight(0xeafff4, 0x16372e, 1.6));
const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(3, 4, 4); scene.add(key);
const rim = new THREE.DirectionalLight(0xff7a59, 3.4); rim.position.set(-4, 2.4, -3); scene.add(rim);
const fill = new THREE.DirectionalLight(0xcffff0, 0.45); fill.position.set(-3, 1, 4); scene.add(fill);

// Soft floor glow so models do not float in a void.
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(142,230,193,.30)'); gr.addColorStop(.5, 'rgba(142,230,193,.07)'); gr.addColorStop(1, 'rgba(142,230,193,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
})();
const floor = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false }));
floor.rotation.x = -Math.PI / 2; floor.position.y = 0.002; scene.add(floor);

const loaded = {};
function ready(k) { loaded[k] = true; groups[k].visible = true; }

const M = {
  ivory: new THREE.MeshStandardMaterial({ color: 0xe9efe6, roughness: 0.42, metalness: 0.02 }),
  graphite: new THREE.MeshStandardMaterial({ color: 0x3a4a45, roughness: 0.45, metalness: 0.35 }),
  tire: new THREE.MeshStandardMaterial({ color: 0x14201c, roughness: 0.8, metalness: 0.0 }),
  amber: new THREE.MeshStandardMaterial({ color: 0xff7a59, emissive: 0xff7a59, emissiveIntensity: 1.2, roughness: 0.3 }),
  coral: new THREE.MeshStandardMaterial({ color: 0xff7a59, roughness: 0.4, metalness: 0.2 }),
  mint: new THREE.MeshStandardMaterial({ color: 0x8ee6c1, roughness: 0.35, metalness: 0.3 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xa9b8b1, roughness: 0.4, metalness: 0.55 }),
};

// Each model sits in its own group, scaled to ~1.6 units tall and sat on y = 0.
const groups = { bunni: new THREE.Group(), hola: new THREE.Group(), drone: new THREE.Group() };
Object.values(groups).forEach(g => { g.scale.setScalar(0.001); g.visible = false; scene.add(g); });
const spinners = { props: [], wheels: [] };

function fit(group, height, byMax = false) {
  const keep = group.scale.x, kp = group.position.clone(), kr = group.rotation.clone();
  group.scale.setScalar(1); group.position.set(0, 0, 0); group.rotation.set(0, 0, 0); group.updateMatrixWorld(true);   // measure at true size, in place
  const box = new THREE.Box3().setFromObject(group); const size = box.getSize(new THREE.Vector3());
  const s = height / Math.max(byMax ? Math.max(size.x, size.y, size.z) : size.y, 1e-6); const inner = new THREE.Group();
  while (group.children.length) inner.add(group.children[0]);
  group.add(inner); inner.scale.setScalar(s); group.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(inner); const c = b2.getCenter(new THREE.Vector3());
  inner.position.set(-c.x, -b2.min.y, -c.z);
  group.userData.inner = inner; group.scale.setScalar(keep); group.position.copy(kp); group.rotation.copy(kr); group.updateMatrixWorld(true);
}

// ---------------- Bunni (my CAD, from the STEP file; Y-up metres) ----------------
new GLTFLoader().load('models/bunni.glb', gltf => {
  const g = groups.bunni; const root = gltf.scene;
  root.traverse(o => {
    if (!o.isMesh) return; const n = o.name.toLowerCase();
    if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
    if (n.startsWith('torso') || n.startsWith('head')) o.material = M.ivory;
    else if (n.startsWith('eyes')) o.material = M.amber;
    else if (n.startsWith('lens') || n.startsWith('wheel_hub')) o.material = M.steel;
    else if (n.startsWith('wheel_tire')) o.material = M.tire;
    else o.material = M.graphite;
  });
  g.add(root); fit(g, 1.5); ready('bunni');
}, undefined, () => {});

// ---------------- Hola bot (my CAD, exported as GLB; Z-up millimetres) ----------------
new GLTFLoader().load('models/hola_bot.glb', gltf => {
  const g = groups.hola; const root = gltf.scene; 
  root.traverse(o => {
    if (!o.isMesh) return; const n = o.name.toLowerCase();
    if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
    if (n.startsWith('body')) o.material = M.ivory;
    else if (n.startsWith('standoff') || n.startsWith('wheelhub') || n.startsWith('solenoidplunger')) o.material = M.steel;
    else if (n.startsWith('wheelouter')) o.material = M.tire;
    else if (n.startsWith('wheelinner')) o.material = M.graphite;
    else if (n.startsWith('roller') || n.startsWith('solenoidtip')) o.material = M.coral;
    else if (n.startsWith('solenoidcoil')) o.material = M.mint;
    else o.material = M.graphite;
  });
  g.add(root); fit(g, 1.75, true); ready('hola');
}, undefined, () => { /* model missing: page still works */ });

// ---------------- Drone (real STL if present, otherwise a quad frame) ----------------
function quadFrame() {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.5), M.graphite); g.add(plate);
  const chip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.2), M.ivory); chip.position.y = 0.045; g.add(chip);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.06), M.amber); led.position.set(0, 0.08, 0.16); g.add(led);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2; const arm = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.045, 0.07), M.graphite);
    arm.position.set(Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38); arm.rotation.y = -a; g.add(arm);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 20), M.steel); m.position.set(Math.cos(a) * 0.74, 0.04, Math.sin(a) * 0.74); g.add(m);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.004, 40), new THREE.MeshBasicMaterial({ color: 0xece4d6, transparent: true, opacity: 0.14, depthWrite: false }));
    p.position.set(m.position.x, 0.1, m.position.z); g.add(p);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.008, 0.045), M.ivory); blade.position.copy(p.position); g.add(blade); spinners.props.push(blade);
  }
  return g;
}
(function loadDrone() {
  const g = groups.drone;
  new STLLoader().load('models/drone.stl', geo => {
    geo.computeVertexNormals(); geo.center(); geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, M.ivory); g.add(mesh); fit(g, 1.55, true); ready('drone');
  }, undefined, () => { g.add(quadFrame()); fit(g, 1.55, true); ready('drone'); });
})();

// ---------------- chapter -> model ----------------
let active = 'none';
const weight = { bunni: 0, hola: 0, drone: 0 };

const secs = [...document.querySelectorAll('[data-model]')];
const labelEl = document.getElementById('stage-label');
function pick() {
  const mid = innerHeight * 0.5; let hit = null;
  for (const el of secs) { const r = el.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) { hit = el; break; } }
  if (!hit) return;
  active = hit.dataset.model;
  host.classList.toggle('nomodel', active === 'none');
  if (labelEl && hit.dataset.label) labelEl.textContent = hit.dataset.label;
}
addEventListener('scroll', pick, { passive: true }); addEventListener('resize', pick); pick();

// ---------------- layout ----------------
let narrow = false;
function resize() {
  const w = host.clientWidth, h = host.clientHeight; narrow = innerWidth <= 860;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.position.set(0, narrow ? 0.9 : 0.95, narrow ? 8.6 : 6.2);
  camera.updateProjectionMatrix(); camera.lookAt(0, narrow ? 0.85 : 0.7, 0);
}
addEventListener('resize', resize); resize();

let px = 0, py = 0;
addEventListener('pointermove', e => { px = (e.clientX / innerWidth - 0.5); py = (e.clientY / innerHeight - 0.5); }, { passive: true });
let scrollY = 0; addEventListener('scroll', () => { scrollY = window.scrollY; }, { passive: true });

const clock = new THREE.Clock(); let hopT = 0; 
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  const homeX = narrow ? 0 : 1.35;

  for (const k of Object.keys(groups)) {
    const target = (k === active && loaded[k]) ? 1 : 0;
    weight[k] += (target - weight[k]) * (reduce ? 1 : 1 - Math.pow(0.0008, dt));
    const g = groups[k]; const w = Math.max(weight[k], 0.0001);
    const s = 0.55 + 0.45 * w; g.scale.setScalar(Math.max(s * (w > 0.02 ? 1 : 0), 0.0001)); g.visible = w > 0.02 && loaded[k];
    g.position.set(homeX + (1 - w) * 0.8 - (k === 'hola' ? 0.15 : 0), -(1 - w) * 0.4 + (k === 'hola' ? 0.5 : 0), 0);
    g.rotation.y = (reduce ? 0.5 : scrollY * 0.0016 + t * 0.12 + px * 0.5) + 0.35 + (1 - w) * 1.2;
    g.rotation.x = (k === 'drone' ? 0.45 : 0.5) + (reduce ? 0 : py * 0.08);
  }
  floor.position.x = homeX; floor.material.opacity = Math.min(0.9, Math.max(...Object.values(weight)));

  if (!reduce) {
    const bi = groups.bunni.userData.inner;
    if (bi && weight.bunni > 0.3) {
      hopT += dt; const cyc = hopT % 4.2; let y = 0;
      if (cyc < 0.7) y = Math.sin(cyc / 0.7 * Math.PI) * 0.16;
      bi.position.y = (bi.userData.base ??= bi.position.y) + y; bi.rotation.z = Math.sin(t * 1.3) * 0.015;
    }
    spinners.props.forEach((p, i) => { p.rotation.y += dt * 38 * (i % 2 ? 1 : -1); });
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
}
