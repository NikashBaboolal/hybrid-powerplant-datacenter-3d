import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './style.css';

const toW = (x, y, z = 0) => new THREE.Vector3(x, z, -y);

const CAMERA_PRESETS = [
  { name: 'Campus', pos: [185, 128, 178], target: [4, 6, 0] },
  { name: 'Gas / OTSG', pos: [-96, 36, 108], target: [-86, 8, 42] },
  { name: 'CFB Boilers', pos: [-112, 54, 6], target: [-88, 16, -38] },
  { name: 'Turbine & FW', pos: [-18, 38, 66], target: [-20, 9, 0] },
  { name: 'Switchyard', pos: [72, 34, 112], target: [40, 5, 52] },
  { name: 'Data Center', pos: [132, 38, -72], target: [94, 5, -12] },
];

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('scene'), antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0c1424');
scene.fog = new THREE.Fog('#0c1424', 260, 620);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 1200);
camera.position.set(...CAMERA_PRESETS[0].pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(...CAMERA_PRESETS[0].target);
controls.maxPolarAngle = Math.PI * 0.485;
controls.minDistance = 18;
controls.maxDistance = 420;

// Lighting
scene.add(new THREE.HemisphereLight('#b6d4fe', '#283244', 0.85));
const sun = new THREE.DirectionalLight('#fff6e5', 1.65);
sun.position.set(140, 195, 130);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -180;
sun.shadow.camera.right = 180;
sun.shadow.camera.top = 150;
sun.shadow.camera.bottom = -150;
sun.shadow.camera.near = 20;
sun.shadow.camera.far = 520;
sun.shadow.bias = -0.0005;
scene.add(sun);

const rim = new THREE.DirectionalLight('#60a5fa', 0.45);
rim.position.set(-160, 80, -140);
scene.add(rim);

// Ground apron & campus slab
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(1400, 1400),
  new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.96, metalness: 0.05 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -3.1;
ground.receiveShadow = true;
scene.add(ground);

const slab = new THREE.Mesh(
  new THREE.BoxGeometry(292, 3, 192),
  new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.88, metalness: 0.08 })
);
slab.position.set(0, -1.5, 0);
slab.receiveShadow = true;
scene.add(slab);

const grid = new THREE.GridHelper(320, 32, '#475569', '#1e293b');
grid.position.y = 0.04;
scene.add(grid);

// State containers
let report = null;
let activeMode = null;
let itOverride = 60;
let bioOverride = 40;
let selectedTag = null;
const assetGroups = new Map();
const maintHalos = new Map();
const bboxHelpers = [];
const dcRoofs = [];
const flowSystems = [];
const fanRotors = [];
const plumes = [];
const zoneSignMeshes = [];
const debugLogs = [];
let targetCam = null;
let simSpeed = 1.0;
let forceMaintSelected = false;
let fpsSmoothed = 60;
let lastHudTick = 0;

const worldAxes = new THREE.AxesHelper(60);
worldAxes.position.y = 0.2;
worldAxes.visible = false;
scene.add(worldAxes);

function logDbg(msg, isError = false) {
  const ts = new Date().toISOString().slice(11, 19);
  debugLogs.unshift({ ts, msg, isError });
  if (debugLogs.length > 80) debugLogs.pop();
  const pane = document.getElementById('dbg-log');
  if (pane) {
    pane.innerHTML = debugLogs
      .map((l) => `<div class="dbg-log-line ${l.isError ? 'dbg-log-err' : ''}">[${l.ts}] ${l.msg}</div>`)
      .join('');
  }
}

window.addEventListener('error', (ev) => logDbg(`ERROR: ${ev.message}`, true));
window.addEventListener('unhandledrejection', (ev) => logDbg(`REJECT: ${ev.reason}`, true));

function stdMat(color, roughness = 0.55, metalness = 0.35, extras = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extras });
}

function addBox(parent, sx, sy, sz, lx, ly, lz, mat, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sz, sy), mat);
  m.position.set(lx, lz + sz / 2, -ly);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addCylV(parent, r, h, lx, ly, lz, mat, seg = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  m.position.set(lx, lz + h / 2, -ly);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addCylHX(parent, r, len, lx, ly, lcZ, mat, seg = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.rotation.z = Math.PI / 2;
  m.position.set(lx, lcZ, -ly);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function makeLabelSprite(text, color = '#e2e8f0') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 4;
  ctx.fillRect(6, 10, 500, 76);
  ctx.strokeRect(6, 10, 500, 76);
  ctx.fillStyle = color;
  ctx.font = 'bold 34px Inter, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 48);
  const tex = new THREE.CanvasTexture(canvas);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sp.scale.set(28, 5.2, 1);
  return sp;
}

function buildCampusFromReport() {
  // Zone outlines and optional signposts
  Object.values(report.layout.zones).forEach((z) => {
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(z.w, z.d),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1 })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(z.x, 0.06, -z.y);
    pad.receiveShadow = true;
    scene.add(pad);

    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(z.w, z.d)),
      new THREE.LineBasicMaterial({ color: '#475569' })
    );
    edges.rotation.x = -Math.PI / 2;
    edges.position.set(z.x, 0.09, -z.y);
    scene.add(edges);

    const sp = makeLabelSprite(z.label);
    sp.position.set(z.x, 22, -z.y);
    sp.visible = false;
    scene.add(sp);
    zoneSignMeshes.push(sp);
  });

  // Perimeter campus road markings
  const roadMat = stdMat('#1f2937', 0.9, 0.05);
  addBox(scene, 286, 6, 0.12, 0, -90, 0.01, roadMat, false);
  addBox(scene, 286, 6, 0.12, 0, 90, 0.01, roadMat, false);
  addBox(scene, 6, 180, 0.12, 42, 0, 0.01, roadMat, false);

  // Build every asset with authentic silhouette
  report.layout.assets.forEach((a) => {
    const g = new THREE.Group();
    g.userData.tag = a.tag;
    g.userData.asset = a;
    const baseCol = new THREE.Color(a.color);
    const steel = stdMat('#64748b', 0.45, 0.65);
    const concrete = stdMat('#475569', 0.85, 0.1);

    if (a.type === 'gas_skid') {
      addBox(g, 14, 10, 0.8, a.x, a.y, 0, concrete);
      addCylHX(g, 1.0, 10, a.x, a.y - 2.5, 1.8, stdMat('#d97706', 0.4, 0.5));
      addCylHX(g, 1.0, 10, a.x, a.y + 2.5, 1.8, stdMat('#d97706', 0.4, 0.5));
    } else if (a.type === 'gt') {
      addBox(g, 5.5, 6.8, 7.2, a.x - 6, a.y, 0, stdMat('#94a3b8', 0.5, 0.4));
      addBox(g, 10.8, 4.8, 0.6, a.x + 2.5, a.y, 0, concrete);
      addCylHX(g, 2.4, 11.2, a.x + 2.5, a.y, 3.0, stdMat(baseCol, 0.38, 0.55));
    } else if (a.type === 'otsg') {
      addBox(g, 15, 9.2, 14.5, a.x, a.y, 0, stdMat(baseCol, 0.48, 0.42));
      addBox(g, 11, 5.0, 5.0, a.x - 13, a.y, 1.2, stdMat('#b45309', 0.55, 0.45));
      addBox(g, 1.6, 3.6, 1.2, a.x - 13, a.y, 0, concrete);
      addCylV(g, 1.45, 14, a.x + 4, a.y, 14.5, steel);
      addCylV(g, 0.9, 13, a.x - 10, a.y, 6.2, steel);
      addPlume(a.x + 4, a.y, 29.0, 1.2, a.tag, 'otsg');
    } else if (a.type === 'silo') {
      addCylV(g, 5.8, 19, a.x, a.y, 0, stdMat('#475569', 0.8, 0.15));
      addCylV(g, 6.1, 1.4, a.x, a.y, 19, steel);
      addBox(g, 24.4, 2.0, 1.8, a.x + 18, a.y, 11, steel);
      addBox(g, 1.0, 1.8, 11, a.x + 18, a.y, 0, concrete);
    } else if (a.type === 'dome') {
      addCylV(g, 9.2, 5.0, a.x, a.y, 0, concrete, 32);
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(9.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        stdMat('#15803d', 0.55, 0.25)
      );
      cap.position.set(a.x, 5.0, -a.y);
      cap.castShadow = true;
      g.add(cap);
    } else if (a.type === 'cfb') {
      addBox(g, 13, 11, 32, a.x - 3, a.y, 0, stdMat(baseCol, 0.5, 0.45));
      addCylV(g, 3.0, 15, a.x + 6.8, a.y, 9, stdMat('#b91c1c', 0.42, 0.5));
      addBox(g, 6.2, 6.2, 9, a.x + 6.8, a.y, 0, concrete);
      addBox(g, 5.4, 9, 22, a.x + 12.8, a.y, 0, stdMat('#7f1d1d', 0.55, 0.4));
    } else if (a.type === 'baghouse') {
      addBox(g, 10.5, 11, 15.5, a.x, a.y, 0, stdMat('#64748b', 0.58, 0.4));
      const fy = a.y < 39 ? 32.8 : 45.2;
      addBox(g, 2.4, 6.6, 2.6, a.x + 1.5, fy, 11, steel);
      addBox(g, 1.0, 1.0, 11, a.x + 1.5, fy, 0, concrete);
    } else if (a.type === 'stack') {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 3.3, 56, 28), stdMat('#94a3b8', 0.65, 0.25));
      m.position.set(a.x, 28, -a.y);
      m.castShadow = true;
      g.add(m);
      // Warning aviation stripes
      addCylV(g, 2.52, 3.2, a.x, a.y, 48, stdMat('#ef4444', 0.5, 0.1), 28);
      addCylV(g, 2.42, 3.2, a.x, a.y, 52.8, stdMat('#ef4444', 0.5, 0.1), 28);
      addPlume(a.x, a.y, 56.5, 2.2, a.tag, 'cfb');
    } else if (a.type === 'pipe_rack') {
      for (let ry = -45; ry <= 45; ry += 15) {
        addBox(g, 6.8, 1.0, 9.0, a.x, ry, 0, concrete);
      }
      addBox(g, 6.8, 100, 0.6, a.x, 0, 9.0, steel);
      const mkHdr = (ox, r, col) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 100, 16), stdMat(col, 0.35, 0.55));
        m.rotation.x = Math.PI / 2;
        m.position.set(a.x + ox, 9.6 + r, 0);
        g.add(m);
      };
      mkHdr(-2.0, 0.65, '#ef4444');
      mkHdr(-0.4, 0.65, '#ef4444');
      mkHdr(1.4, 0.55, '#3b82f6');
      mkHdr(2.9, 0.45, '#f59e0b');
    } else if (a.type === 'stg') {
      addBox(g, 3.6, 8.6, 6.5, a.x - 9.8, a.y, 0, concrete);
      addBox(g, 3.6, 8.6, 6.5, a.x + 9.8, a.y, 0, concrete);
      addBox(g, 25, 9.0, 0.8, a.x, a.y, 6.5, steel);
      addCylHX(g, 1.5, 4.4, a.x - 8.5, a.y, 8.8, stdMat('#0369a1', 0.32, 0.65));
      addCylHX(g, 1.9, 5.2, a.x - 3.2, a.y, 9.2, stdMat('#0284c7', 0.32, 0.65));
      addBox(g, 6.8, 6.2, 5.4, a.x + 3.0, a.y, 7.3, stdMat('#0ea5e9', 0.35, 0.6));
      addCylHX(g, 2.1, 5.6, a.x + 9.5, a.y, 9.4, stdMat('#1e3a8a', 0.35, 0.65));
    } else if (a.type === 'condenser') {
      addBox(g, 13.5, 8.2, 6.0, a.x, a.y, 0, stdMat('#0284c7', 0.42, 0.5));
    } else if (a.type === 'deaerator') {
      addBox(g, 1.6, 3.2, 11.7, a.x - 3.7, a.y, 0, concrete);
      addBox(g, 1.6, 3.2, 11.7, a.x + 3.7, a.y, 0, concrete);
      addCylHX(g, 2.3, 11.5, a.x, a.y, 14.0, stdMat('#38bdf8', 0.32, 0.55));
      addCylV(g, 1.15, 2.6, a.x, a.y, 16.3, stdMat('#7dd3fc', 0.35, 0.55));
    } else if (a.type === 'pump_bank') {
      addBox(g, a.sx, a.sy, 0.65, a.x, a.y, 0, concrete);
      const isBfp = a.tag.startsWith('40LAC');
      for (let i = -1; i <= 1; i++) {
        const py = a.y + i * 3.1;
        if (isBfp) {
          addCylHX(g, 0.85, 3.6, a.x - 1.6, py, 1.5, stdMat('#1d4ed8', 0.35, 0.65));
          addCylHX(g, 0.85, 3.2, a.x + 2.4, py, 1.5, stdMat('#1e293b', 0.4, 0.6));
        } else {
          addCylV(g, 0.65, 2.6, a.x - 1.6, py, 0.65, stdMat('#0369a1', 0.35, 0.65));
          addCylHX(g, 0.55, 2.4, a.x + 1.2, py, 1.2, stdMat('#1e293b', 0.4, 0.6));
        }
      }
    } else if (a.type === 'fwh_bank') {
      addBox(g, 7.6, 9.0, 6.0, a.x, a.y, 0, concrete);
      addCylHX(g, 1.25, 7.4, a.x, a.y - 2.2, 7.25, stdMat(baseCol, 0.38, 0.58));
      addCylHX(g, 1.25, 7.4, a.x, a.y + 2.2, 7.25, stdMat(baseCol, 0.38, 0.58));
    } else if (a.type === 'control_room') {
      addBox(g, a.sx, a.sy, a.sz, a.x, a.y, 0, stdMat(baseCol, 0.45, 0.3));
      // Glowing glass band
      addBox(g, a.sx + 0.2, a.sy + 0.2, 1.6, a.x, a.y, 5.2, stdMat('#38bdf8', 0.15, 0.2, { emissive: '#0284c7', emissiveIntensity: 0.45 }));
    } else if (a.type === 'cooling_tower') {
      addBox(g, 44, 17.6, 2.0, a.x, a.y, 0, concrete);
      addBox(g, 42.6, 16.2, 8.0, a.x, a.y, 2.0, stdMat('#0891b2', 0.55, 0.25));
      for (let i = 0; i < 6; i++) {
        const cx = a.x - 17.5 + i * 7.0;
        addCylV(g, 2.7, 3.0, cx, a.y, 10.0, stdMat('#cbd5e1', 0.45, 0.35));
        const bladeGrp = new THREE.Group();
        bladeGrp.position.set(cx, 12.6, -a.y);
        for (let b = 0; b < 4; b++) {
          const bl = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.18, 0.55), stdMat('#1e293b', 0.4, 0.7));
          bl.rotation.y = (b * Math.PI) / 4;
          bladeGrp.add(bl);
        }
        g.add(bladeGrp);
        fanRotors.push(bladeGrp);
        addPlume(cx, a.y, 13.4, 1.8, a.tag, 'ct');
      }
    } else if (a.type === 'wtp') {
      addBox(g, 11.5, 9.5, 6.2, a.x, a.y - 2.5, 0, stdMat('#0d9488', 0.5, 0.3));
      addCylV(g, 2.9, 6.8, a.x, a.y + 5.5, 0, stdMat('#5eead4', 0.35, 0.4));
    } else if (a.type === 'genset_bank') {
      addBox(g, 42, 13.6, 0.5, a.x, a.y, 0, concrete);
      for (let i = 0; i < 6; i++) {
        addBox(g, 5.2, 10, 4.6, a.x - 17.5 + i * 7.0, a.y, 0.5, stdMat('#eab308', 0.48, 0.35));
      }
    } else if (a.type === 'switchyard') {
      addBox(g, 41, 33, 0.6, a.x, a.y, 0, concrete);
      addBox(g, 32, 12, 7.6, a.x, a.y - 6, 0.6, stdMat('#6d28d9', 0.48, 0.38));
      addBox(g, 1.2, 1.2, 10.5, a.x - 14, a.y + 10, 0.6, steel);
      addBox(g, 1.2, 1.2, 10.5, a.x + 14, a.y + 10, 0.6, steel);
      addBox(g, 29.2, 1.2, 1.1, a.x, a.y + 10, 11.1, steel);
      // Off-site 132 kV transmission tower exiting east
      addBox(g, 1.6, 1.6, 18, a.x + 28, a.y - 10, 0, steel);
      addBox(g, 10, 1.0, 0.9, a.x + 28, a.y - 10, 15, steel);
    } else if (a.type === 'transformer') {
      addBox(g, 7.8, 6.4, 5.6, a.x, a.y, 0, stdMat('#5b21b6', 0.42, 0.55));
      for (const bx of [-2, 0, 2]) {
        addCylV(g, 0.35, 2.4, a.x + bx, a.y, 5.6, stdMat('#e2e8f0', 0.25, 0.2), 12);
      }
    } else if (a.type === 'dc_hall' || a.type === 'dc_hall_dlc') {
      const isDlc = a.type === 'dc_hall_dlc';
      // Floor & perimeter walls
      addBox(g, 34, 24, 0.8, a.x, a.y, 0, concrete);
      const wallMat = stdMat(baseCol, 0.46, 0.32, { transparent: true, opacity: 0.94 });
      addBox(g, 34, 0.9, 9.2, a.x, a.y - 11.55, 0.8, wallMat);
      addBox(g, 34, 0.9, 9.2, a.x, a.y + 11.55, 0.8, wallMat);
      addBox(g, 0.9, 22.2, 9.2, a.x + 16.55, a.y, 0.8, wallMat);
      addBox(g, 0.9, 22.2, 9.2, a.x - 16.55, a.y, 0.8, stdMat(baseCol, 0.46, 0.32, { transparent: true, opacity: 0.35 }));
      // Interior server rack rows + glowing LED strips + overhead A/B busways
      for (let ri = 0; ri < 5; ri++) {
        const ry = a.y - 8.0 + ri * 4.0;
        addBox(g, 25, 1.8, 4.6, a.x - 1, ry, 0.8, stdMat('#111827', 0.4, 0.6));
        addBox(g, 25, 0.5, 0.55, a.x - 1, ry, 5.4, stdMat(isDlc ? '#14b8a6' : '#f97316', 0.3, 0.4, {
          emissive: isDlc ? '#0d9488' : '#ea580c', emissiveIntensity: 0.45,
        }));
        addBox(g, 24.4, 1.9, 0.25, a.x - 1, ry, 3.6, stdMat(isDlc ? '#2dd4bf' : '#60a5fa', 0.2, 0.1, {
          emissive: isDlc ? '#0d9488' : '#2563eb', emissiveIntensity: 0.9,
        }));
      }
      // Removable roof for Cutaway toggle
      const roofGrp = new THREE.Group();
      addBox(roofGrp, 34, 24, 0.9, a.x, a.y, 10.0, stdMat(baseCol, 0.5, 0.32));
      for (let ci = 0; ci < 4; ci++) {
        addBox(roofGrp, 4.4, 15, 1.6, a.x - 10.5 + ci * 7, a.y, 10.9, stdMat('#94a3b8', 0.45, 0.38));
      }
      g.add(roofGrp);
      dcRoofs.push(roofGrp);
    } else if (a.type === 'ups_vault') {
      addBox(g, a.sx, a.sy, a.sz, a.x, a.y, 0, stdMat('#ea580c', 0.45, 0.42));
      addBox(g, a.sx + 0.2, 4.0, 1.4, a.x, a.y, 5.2, stdMat('#facc15', 0.35, 0.2));
    } else if (a.type === 'chiller_yard') {
      addBox(g, 64, 17.6, 0.6, a.x, a.y, 0, concrete);
      for (let i = 0; i < 6; i++) {
        addBox(g, 8.2, 13.5, 5.8, a.x - 26.5 + i * 10.6, a.y, 0.6, stdMat('#0891b2', 0.42, 0.45));
      }
    }

    // Amber wireframe maintenance halo (hidden unless MAINTENANCE)
    const bbox = new THREE.Box3().setFromObject(g);
    const sz = bbox.getSize(new THREE.Vector3());
    const ctr = bbox.getCenter(new THREE.Vector3());
    const halo = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(sz.x + 1.8, sz.y + 1.8, sz.z + 1.8)),
      new THREE.LineBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0.95 })
    );
    halo.position.copy(ctr);
    halo.visible = false;
    scene.add(halo);
    maintHalos.set(a.tag, halo);

    const bbh = new THREE.BoxHelper(g, '#fde047');
    bbh.visible = false;
    scene.add(bbh);
    bboxHelpers.push(bbh);

    scene.add(g);
    assetGroups.set(a.tag, g);
  });

  buildFlowPipes();
}

function addPlume(x, y, z0, radius, tag, kind) {
  const puffs = [];
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(radius * (0.7 + i * 0.16), 12, 10),
      new THREE.MeshBasicMaterial({ color: '#e2e8f0', transparent: true, opacity: 0.22 - i * 0.02, depthWrite: false })
    );
    m.position.set(x, z0 + i * 2.2, -y);
    scene.add(m);
    puffs.push({ mesh: m, phase: i / 8, x, z0, y });
  }
  plumes.push({ tag, kind, puffs });
}

function addFlowLine(pts, color, kind, speed = 0.22, count = 14) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => toW(x, y, z)));
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 48, 0.34, 8, false),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45 })
  );
  scene.add(tube);

  const particles = [];
  const geo = new THREE.SphereGeometry(0.68, 10, 8);
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    scene.add(m);
    particles.push({ mesh: m, t: i / count });
  }
  flowSystems.push({ curve, tube, particles, kind, speed, dir: 1, active: true });
}

function buildFlowPipes() {
  // Natural gas import -> GT-1 & GT-2
  addFlowLine([[-144, -58, 2.2], [-125, -58, 2.2], [-112, -54, 2.4], [-102, -54, 2.4]], '#f59e0b', 'gt1_gas', 0.25, 8);
  addFlowLine([[-125, -58, 2.2], [-115, -40, 2.4], [-102, -30, 2.4]], '#f59e0b', 'gt2_gas', 0.25, 8);
  // HP Steam (OTSG + CFB -> Ring Header -> STG-1 & STG-2)
  addFlowLine([[-75, -54, 10.6], [-49, -54, 10.6], [-49, -16, 10.6], [-28, -16, 10.6]], '#ef4444', 'otsg1_stm', 0.32, 12);
  addFlowLine([[-75, -30, 10.6], [-49, -30, 10.6], [-49, 14, 10.6], [-28, 14, 10.6]], '#ef4444', 'otsg2_stm', 0.32, 12);
  addFlowLine([[-80, 24, 11.2], [-49, 24, 10.6], [-49, -16, 10.6]], '#ef4444', 'cfb1_stm', 0.28, 11);
  addFlowLine([[-80, 54, 11.2], [-49, 54, 10.6], [-49, 14, 10.6]], '#ef4444', 'cfb2_stm', 0.28, 11);
  // HP Feedwater (BFP -> HP-FWH -> Rack -> Boilers/OTSGs)
  addFlowLine([[-34, -28, 3.0], [-22, 28, 7.2], [-46.6, 28, 10.4], [-46.6, -48, 10.4], [-75, -52, 9.0]], '#3b82f6', 'fw', 0.20, 16);
  // Cooling water (Condensers <-> Cooling tower)
  addFlowLine([[-18, -16, 2.5], [-20, -45, 2.5], [-22, -60, 2.5]], '#22d3ee', 'cw', 0.22, 10);
  addFlowLine([[-18, 14, 2.5], [-8, -28, 2.5], [-10, -60, 2.5]], '#22d3ee', 'cw', 0.22, 10);
  // DC Waste heat recovery -> WTP preheat
  addFlowLine([[96, 45, 2.2], [68, 40, 2.2], [35, -35, 2.2], [10, -58, 2.2]], '#10b981', 'whr', 0.14, 12);
  // Electrical: STG -> Transformers -> Switchyard -> 2N UPS -> Data Center Halls
  addFlowLine([[-8, -16, 9.5], [14, -22, 7.5], [28, -32, 7.0], [42, -52, 8.0]], '#a855f7', 'elec_gen', 0.35, 10);
  addFlowLine([[-8, 14, 9.5], [24, -10, 7.5], [48, -32, 7.0], [42, -52, 8.0]], '#a855f7', 'elec_gen', 0.35, 10);
  // Bidirectional Utility Grid Tie (reverses direction in Import mode!)
  addFlowLine([[42, -62, 11.5], [70, -66, 15.0], [115, -66, 15.0], [145, -66, 15.0]], '#a855f7', 'grid', 0.36, 12);
  // 2N Power feeds to Data Center halls
  addFlowLine([[48, -32, 6.0], [50, -6, 6.0], [76, -6, 6.0], [116, -6, 6.0]], '#38bdf8', 'dc_bus', 0.3, 12);
  addFlowLine([[28, -32, 6.0], [50, 24, 6.0], [76, 24, 6.0], [116, 24, 6.0]], '#38bdf8', 'dc_bus', 0.3, 12);
}

function getScaledMetrics() {
  const m = activeMode;
  const itRatio = itOverride / m.dc_it_mw;
  const dcIt = itOverride;
  const dcCool = m.dc_cooling_mw * itRatio;
  const dcUps = m.dc_ups_pdu_loss_mw * itRatio;
  const dcTotal = dcIt + dcCool + dcUps + m.dc_misc_mw;
  const pue = dcTotal / dcIt;

  // Biomass co-fire surrogate scaling against verified CFB heat output
  const cfbTotalMwth = m.cfb_coal_mwth + m.cfb_biomass_mwth;
  const bioFrac = cfbTotalMwth > 0 ? bioOverride / 100 : 0;
  const coalT = ((cfbTotalMwth * (1 - bioFrac)) * 3.6) / 26.5;
  const bioT = ((cfbTotalMwth * bioFrac) * 3.6) / 17.5;
  const gasCo2 = m.gas_t_h * 0.748 * (44.01 / 12.011);
  const coalCo2 = coalT * 0.665 * (44.01 / 12.011);
  const fossilCo2 = gasCo2 + coalCo2;

  const gridNet = m.mode_id === 'islanded_offgrid' ? 0 : m.net_gen_mw - dcTotal;
  return {
    dcIt, dcTotal, pue, coalT, bioT, fossilCo2, gridNet,
    gridImport: Math.max(0, -gridNet),
    gridExport: Math.max(0, gridNet),
  };
}

function applyModeVisuals() {
  const m = activeMode;
  const iso = new Set(m.isolated_tags);
  assetGroups.forEach((grp, tag) => {
    const status = m.equipment_status[tag] || 'RUNNING';
    const isMaint = iso.has(tag) || status === 'MAINTENANCE' || (forceMaintSelected && tag === selectedTag);
    const halo = maintHalos.get(tag);
    if (halo) halo.visible = isMaint;
    grp.traverse((obj) => {
      if (obj.isMesh && obj.material && obj.material.color) {
        if (isMaint) {
          obj.material.emissive = new THREE.Color('#7c2d12');
          obj.material.emissiveIntensity = 0.55;
        } else {
          if (obj.userData.origEmissive === undefined) {
            obj.userData.origEmissive = obj.material.emissive ? obj.material.emissive.getHex() : 0;
            obj.userData.origEmissiveInt = obj.material.emissiveIntensity || 0;
          }
          obj.material.emissive = new THREE.Color(obj.userData.origEmissive);
          obj.material.emissiveIntensity = obj.userData.origEmissiveInt;
        }
      }
    });
  });

  // Update flow particle states and directions
  const s = getScaledMetrics();
  flowSystems.forEach((fs) => {
    if (fs.kind === 'gt1_gas' || fs.kind === 'otsg1_stm') fs.active = !iso.has('10MBA10') && !iso.has('10HAA10');
    else if (fs.kind === 'gt2_gas' || fs.kind === 'otsg2_stm') fs.active = !iso.has('10MBA20') && !iso.has('10HAA20');
    else if (fs.kind === 'cfb1_stm') fs.active = !iso.has('20HAA10');
    else if (fs.kind === 'cfb2_stm') fs.active = !iso.has('20HAA20');
    else if (fs.kind === 'grid') {
      fs.active = m.mode_id !== 'islanded_offgrid' && Math.abs(s.gridNet) > 0.2;
      fs.dir = s.gridNet >= 0 ? 1 : -1;
    } else {
      fs.active = true;
    }
    fs.tube.material.opacity = fs.active ? 0.45 : 0.08;
    fs.particles.forEach((p) => { p.mesh.visible = fs.active && document.getElementById('toggle-flows').checked; });
  });

  updateHUD();
  renderDebugTables();
  if (selectedTag) renderInspector(selectedTag);
}

function renderDebugTables() {
  if (!activeMode) return;
  const chkPane = document.getElementById('dbg-checks');
  if (chkPane) {
    const rows = activeMode.checks.map((c) => {
      const cls = c.passed ? 'chk-pass' : 'chk-fail';
      const val = Number.isFinite(c.actual) ? (Math.abs(c.actual) < 1e-3 && c.actual !== 0 ? c.actual.toExponential(2) : c.actual.toFixed(4).replace(/\.?0+$/, '')) : String(c.actual);
      return `<tr><td>${c.name}</td><td>${val}</td><td>${c.limit} ${c.unit}</td><td class="${cls}">${c.passed ? 'PASS' : 'FAIL'}</td></tr>`;
    }).join('');
    chkPane.innerHTML = `<table class="dbg-table"><thead><tr><th>Check (${activeMode.mode_id})</th><th>Actual</th><th>Limit</th><th>State</th></tr></thead><tbody>${rows}</tbody></table>`;
  }
  const stPane = document.getElementById('dbg-streams');
  if (stPane) {
    const rows = Object.values(activeMode.streams).map((st) => {
      const q = st.quality === null || st.quality === undefined ? '-' : st.quality.toFixed(3);
      return `<tr><td>${st.tag}</td><td>${st.description}</td><td>${st.p_bar.toFixed(2)}</td><td>${st.t_c.toFixed(1)}</td><td>${st.h_kj_kg.toFixed(1)}</td><td>${st.s_kj_kgk.toFixed(4)}</td><td>${st.mass_flow_kg_s.toFixed(2)}</td><td>${q}</td></tr>`;
    }).join('');
    stPane.innerHTML = `<table class="dbg-table"><thead><tr><th>ID</th><th>Stream</th><th>P (bar)</th><th>T (C)</th><th>h (kJ/kg)</th><th>s (kJ/kgK)</th><th>Flow (kg/s)</th><th>x</th></tr></thead><tbody>${rows}</tbody></table>`;
  }
}

function updateDebugStats(now) {
  if (now - lastHudTick < 250) return;
  lastHudTick = now;
  const drawer = document.getElementById('debug-drawer');
  const mDiv = document.getElementById('dbg-metrics');
  if (!drawer || drawer.classList.contains('hidden') || !mDiv) return;
  const info = renderer.info;
  const p = camera.position;
  const t = controls.target;
  const items = [
    ['FPS', `${fpsSmoothed.toFixed(0)} fps`],
    ['Draw Calls', info.render.calls],
    ['Triangles', info.render.triangles.toLocaleString()],
    ['Geoms / Tex', `${info.memory.geometries} / ${info.memory.textures}`],
    ['Camera Pos', `${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`],
    ['Cam Target', `${t.x.toFixed(1)}, ${t.y.toFixed(1)}, ${t.z.toFixed(1)}`],
    ['Assets / Flows', `${assetGroups.size} / ${flowSystems.length}`],
    ['Selected Tag', selectedTag || 'None'],
  ];
  mDiv.innerHTML = items.map(([k, v]) => `<div class="dbg-metric"><span>${k}</span><strong>${v}</strong></div>`).join('');
}

function updateHUD() {
  const m = activeMode;
  const s = getScaledMetrics();
  const kpis = [
    ['Gross Gen', `${m.gross_gen_mw.toFixed(1)} MW`],
    ['DC IT / Total', `${s.dcIt.toFixed(0)} / ${s.dcTotal.toFixed(1)} MW`],
    ['DC PUE', s.pue.toFixed(3)],
    ['Grid Net', `${s.gridNet >= 0 ? '+' : ''}${s.gridNet.toFixed(1)} MW`],
    ['Net Eff.', `${m.plant_net_lhv_eff_pct.toFixed(1)}%`],
    ['Fossil CO2', `${s.fossilCo2.toFixed(1)} t/h`],
  ];
  document.getElementById('kpi-strip').innerHTML = kpis
    .map(([l, v]) => `<div class="kpi"><span class="k-label">${l}</span><span class="k-val">${v}</span></div>`)
    .join('');

  document.getElementById('mode-desc').innerHTML =
    `<strong>${m.label}</strong><br>${m.description}` +
    (m.maintenance_task ? `<br><span style="color:#fb923c">Maint: ${m.maintenance_task}</span>` : '');

  const gridText =
    m.mode_id === 'islanded_offgrid'
      ? '<strong style="color:#fb923c">ISLANDED (0.0 MW)</strong>'
      : s.gridNet >= 0
      ? `<strong style="color:#22d3ee">EXPORT +${s.gridExport.toFixed(1)} MW</strong>`
      : `<strong style="color:#c084fc">IMPORT ${s.gridImport.toFixed(1)} MW</strong>`;

  document.getElementById('energy-bar').innerHTML = `
    <div class="flow-seg">Fuel: <strong>${m.total_fuel_lhv_mwth.toFixed(0)} MWth</strong> (Coal ${s.coalT.toFixed(1)} t/h, Bio ${s.bioT.toFixed(1)} t/h, Gas ${m.gas_t_h.toFixed(1)} t/h)</div>
    <span class="flow-arrow">&rarr;</span>
    <div class="flow-seg">GT ${m.gt_gen_mw.toFixed(1)} + STG ${m.stg_gen_mw.toFixed(1)} = <strong>${m.gross_gen_mw.toFixed(1)} MW</strong></div>
    <span class="flow-arrow">&rarr;</span>
    <div class="flow-seg">Aux ${m.plant_aux_mw.toFixed(1)} MW &bull; DC ${s.dcTotal.toFixed(1)} MW (PUE ${s.pue.toFixed(3)}) &bull; ${gridText}</div>
    <span class="flow-arrow">&bull;</span>
    <div class="flow-seg">HP Steam ${m.total_hp_steam_kg_s.toFixed(1)} kg/s &bull; OTSG Pinch ${m.otsg_steam_kg_s > 0 ? m.otsg_min_pinch_c.toFixed(1) + ' C' : 'N/A'}</div>
  `;
}

function renderInspector(tag) {
  selectedTag = tag;
  const asset = report.layout.assets.find((a) => a.tag === tag);
  const eq = report.equipment.find((e) => e.tag === tag || tag.startsWith(e.tag.split('/')[0].slice(0, 5)));
  const status = activeMode.equipment_status[tag] || 'RUNNING';
  document.getElementById('inspector-empty').classList.add('hidden');
  const body = document.getElementById('inspector-body');
  body.classList.remove('hidden');
  body.innerHTML = `
    <div class="inspect-card">
      <div class="inspect-tag">${tag}</div>
      <h3>${asset ? asset.label : tag}</h3>
      <span class="status-pill st-${status}">${status}</span>
      <table class="kv-table">
        <tr><td>Name</td><td>${eq ? eq.name : asset.type}</td></tr>
        <tr><td>Redundancy</td><td>${eq ? eq.redundancy : 'N+1'}</td></tr>
        <tr><td>Qty Inst/Req</td><td>${eq ? `${eq.quantity_installed} / ${eq.quantity_required}` : '-'}</td></tr>
        <tr><td>Rating</td><td>${eq ? eq.rated_capacity : '-'}</td></tr>
        <tr><td>Design P/T</td><td>${eq ? eq.design_p_t : '-'}</td></tr>
        <tr><td>Isolation</td><td>${eq ? eq.isolation_valves : '-'}</td></tr>
        <tr><td>Online Maint</td><td>${eq ? (eq.online_maintainable ? 'Yes' : 'No') : 'Yes'}</td></tr>
        <tr><td>Notes</td><td>${eq ? eq.notes : '-'}</td></tr>
      </table>
    </div>
  `;
}

function setupUI() {
  const modeList = document.getElementById('mode-list');
  report.modes.forEach((m, idx) => {
    const btn = document.createElement('button');
    btn.className = 'mode-btn' + (idx === 0 ? ' active' : '');
    const badgeCls = m.mode_id === 'islanded_offgrid' ? 'badge-isl' : m.grid_import_mw > 0.1 ? 'badge-imp' : 'badge-exp';
    const badgeTxt = m.mode_id === 'islanded_offgrid' ? 'ISLAND' : m.grid_import_mw > 0.1 ? 'IMPORT' : 'EXPORT';
    btn.innerHTML = `<span>${m.label}</span><span class="badge ${badgeCls}">${badgeTxt}</span>`;
    btn.onclick = () => {
      document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeMode = m;
      const bioPct = m.cfb_coal_mwth + m.cfb_biomass_mwth > 0
        ? Math.round((m.cfb_biomass_mwth / (m.cfb_coal_mwth + m.cfb_biomass_mwth)) * 100)
        : 0;
      bioOverride = bioPct;
      document.getElementById('bio-slider').value = bioPct;
      document.getElementById('bio-val').textContent = `${bioPct}%`;
      logDbg(`Mode switched -> ${m.mode_id}`);
      applyModeVisuals();
    };
    modeList.appendChild(btn);
  });

  const camGrid = document.getElementById('cam-presets');
  CAMERA_PRESETS.forEach((p) => {
    const btn = document.createElement('button');
    btn.className = 'cam-btn';
    btn.textContent = p.name;
    btn.onclick = () => {
      targetCam = { pos: new THREE.Vector3(...p.pos), target: new THREE.Vector3(...p.target) };
    };
    camGrid.appendChild(btn);
  });

  document.getElementById('it-slider').oninput = (e) => {
    itOverride = Number(e.target.value);
    document.getElementById('it-val').textContent = `${itOverride} MW`;
    applyModeVisuals();
  };
  document.getElementById('bio-slider').oninput = (e) => {
    bioOverride = Number(e.target.value);
    document.getElementById('bio-val').textContent = `${bioOverride}%`;
    updateHUD();
  };

  document.getElementById('toggle-cutaway').onchange = (e) => {
    dcRoofs.forEach((r) => { r.visible = !e.target.checked; });
  };
  document.getElementById('toggle-flows').onchange = (e) => {
    flowSystems.forEach((fs) => {
      fs.tube.visible = e.target.checked;
      fs.particles.forEach((p) => { p.mesh.visible = e.target.checked && fs.active; });
    });
  };
  document.getElementById('toggle-plumes').onchange = (e) => {
    plumes.forEach((pl) => pl.puffs.forEach((pf) => { pf.mesh.visible = e.target.checked; }));
  };
  document.getElementById('toggle-labels').onchange = (e) => {
    zoneSignMeshes.forEach((sp) => { sp.visible = e.target.checked; });
  };

  // Initial cutaway state matches checkbox checked=true
  dcRoofs.forEach((r) => { r.visible = false; });

  // Raycast click to inspect
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  renderer.domElement.addEventListener('pointerdown', (ev) => {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(Array.from(assetGroups.values()), true);
    if (hits.length > 0) {
      let node = hits[0].object;
      while (node && !node.userData.tag) node = node.parent;
      if (node && node.userData.tag) {
        logDbg(`Selected asset -> ${node.userData.tag}`);
        renderInspector(node.userData.tag);
        if (forceMaintSelected) applyModeVisuals();
      }
    }
  });

  // Debug menu wiring
  const dbgDrawer = document.getElementById('debug-drawer');
  const dbgToggle = document.getElementById('debug-toggle');
  const setDebugOpen = (open) => {
    dbgDrawer.classList.toggle('hidden', !open);
    dbgToggle.classList.toggle('active', open);
    if (open) renderDebugTables();
  };
  dbgToggle.onclick = () => setDebugOpen(dbgDrawer.classList.contains('hidden'));
  document.getElementById('dbg-close').onclick = () => setDebugOpen(false);
  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'F9' || ev.key === '`') {
      ev.preventDefault();
      setDebugOpen(dbgDrawer.classList.contains('hidden'));
    }
  });

  document.querySelectorAll('.dbg-tab').forEach((tab) => {
    tab.onclick = () => {
      document.querySelectorAll('.dbg-tab').forEach((t) => t.classList.remove('active'));
      document.querySelectorAll('.dbg-pane').forEach((p) => p.classList.add('hidden'));
      tab.classList.add('active');
      document.getElementById(tab.dataset.tab).classList.remove('hidden');
      renderDebugTables();
    };
  });

  document.getElementById('dbg-wireframe').onchange = (e) => {
    assetGroups.forEach((grp) => grp.traverse((obj) => {
      if (obj.isMesh && obj.material) obj.material.wireframe = e.target.checked;
    }));
    logDbg(`Wireframe -> ${e.target.checked}`);
  };
  document.getElementById('dbg-bboxes').onchange = (e) => {
    bboxHelpers.forEach((h) => { h.visible = e.target.checked; });
    logDbg(`Asset BBoxes -> ${e.target.checked}`);
  };
  document.getElementById('dbg-axes').onchange = (e) => {
    worldAxes.visible = e.target.checked;
  };
  document.getElementById('dbg-grid').onchange = (e) => {
    grid.visible = e.target.checked;
  };
  document.getElementById('dbg-shadows').onchange = (e) => {
    renderer.shadowMap.enabled = e.target.checked;
    sun.castShadow = e.target.checked;
  };
  document.getElementById('dbg-force-maint').onchange = (e) => {
    forceMaintSelected = e.target.checked;
    applyModeVisuals();
  };
  document.getElementById('dbg-speed').oninput = (e) => {
    simSpeed = Number(e.target.value);
    document.getElementById('dbg-speed-val').textContent = `${simSpeed.toFixed(2)}x`;
  };
  document.getElementById('dbg-reset-sliders').onclick = () => {
    itOverride = 60;
    const bioPct = activeMode.cfb_coal_mwth + activeMode.cfb_biomass_mwth > 0
      ? Math.round((activeMode.cfb_biomass_mwth / (activeMode.cfb_coal_mwth + activeMode.cfb_biomass_mwth)) * 100)
      : 0;
    bioOverride = bioPct;
    document.getElementById('it-slider').value = 60;
    document.getElementById('it-val').textContent = '60 MW';
    document.getElementById('bio-slider').value = bioPct;
    document.getElementById('bio-val').textContent = `${bioPct}%`;
    simSpeed = 1.0;
    document.getElementById('dbg-speed').value = 1;
    document.getElementById('dbg-speed-val').textContent = '1.00x';
    logDbg('Reset sliders and speed to baseline');
    applyModeVisuals();
  };
  document.getElementById('dbg-reload-json').onclick = async () => {
    const res = await fetch(`./data/design_report.json?t=${Date.now()}`);
    report = await res.json();
    activeMode = report.modes.find((m) => m.mode_id === activeMode.mode_id) || report.modes[0];
    logDbg('Reloaded design_report.json from disk');
    applyModeVisuals();
  };
  document.getElementById('dbg-copy-cam').onclick = () => {
    const payload = {
      pos: camera.position.toArray().map((n) => Number(n.toFixed(2))),
      target: controls.target.toArray().map((n) => Number(n.toFixed(2))),
    };
    navigator.clipboard?.writeText(JSON.stringify(payload));
    logDbg(`Copied camera JSON: ${JSON.stringify(payload)}`);
  };
  document.getElementById('dbg-export').onclick = () => {
    const snap = {
      mode_id: activeMode.mode_id,
      itOverride,
      bioOverride,
      selectedTag,
      camera: { pos: camera.position.toArray(), target: controls.target.toArray() },
      scaled: getScaledMetrics(),
      checks: activeMode.checks,
      logs: debugLogs.slice(0, 30),
    };
    const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `debug_snapshot_${activeMode.mode_id}.json`;
    a.click();
    logDbg(`Exported ${a.download}`);
  };
  logDbg('Debug menu initialized (toggle with Debug button, F9, or backtick)');
}

const clock = new THREE.Clock();
function animate(now = 0) {
  requestAnimationFrame(animate);
  const rawDt = Math.min(clock.getDelta(), 0.05);
  if (rawDt > 0.0005) fpsSmoothed = fpsSmoothed * 0.9 + (1 / rawDt) * 0.1;
  const dt = rawDt * simSpeed;
  const t = clock.elapsedTime;

  if (targetCam) {
    camera.position.lerp(targetCam.pos, 0.08);
    controls.target.lerp(targetCam.target, 0.08);
    if (camera.position.distanceTo(targetCam.pos) < 0.8) targetCam = null;
  }

  controls.update();

  // Spin cooling tower fans
  fanRotors.forEach((r, idx) => { r.rotation.y += dt * (4.0 + (idx % 2) * 0.6); });

  // Pulse maintenance wireframes
  maintHalos.forEach((h) => {
    if (h.visible) h.material.opacity = 0.55 + 0.45 * Math.sin(t * 5.0);
  });

  // Flow particles
  flowSystems.forEach((fs) => {
    if (!fs.active) return;
    fs.particles.forEach((p) => {
      p.t = (p.t + fs.speed * fs.dir * dt + 1.0) % 1.0;
      fs.curve.getPointAt(p.t, p.mesh.position);
    });
  });

  // Vapor & flue plumes
  const plumesOn = document.getElementById('toggle-plumes').checked;
  if (plumesOn && activeMode) {
    plumes.forEach((pl) => {
      let active = true;
      if (pl.kind === 'cfb') active = activeMode.cfb_steam_kg_s > 0.1;
      if (pl.kind === 'otsg') active = activeMode.equipment_status[pl.tag] === 'RUNNING';
      pl.puffs.forEach((pf) => {
        pf.mesh.visible = active;
        if (!active) return;
        pf.phase = (pf.phase + dt * 0.18) % 1.0;
        pf.mesh.position.set(
          pf.x + pf.phase * 12.0,
          pf.z0 + pf.phase * 22.0,
          -pf.y + Math.sin(t + pf.phase * 6) * 0.8
        );
        const s = 0.65 + pf.phase * 1.9;
        pf.mesh.scale.setScalar(s);
        pf.mesh.material.opacity = (1.0 - pf.phase) * 0.22;
      });
    });
  }

  renderer.render(scene, camera);
  updateDebugStats(now);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

async function init() {
  const res = await fetch('./data/design_report.json');
  report = await res.json();
  activeMode = report.modes[0];
  buildCampusFromReport();
  setupUI();
  applyModeVisuals();
  animate();
}

init();
