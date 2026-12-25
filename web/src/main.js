import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import './style.css';
import { createHelpers } from './helpers.js';
import { createMaterials, createSkyDome } from './materials.js';
import { buildTurbineFWAsset } from './builders/turbines_fw.js';
import { buildBoilerGasAsset } from './builders/boilers_gas.js';
import { buildYardDCAsset } from './builders/yard_dc.js';

const CAMERA_PRESETS = [
  { name: 'Campus', pos: [178, 114, 174], target: [-4, 8, -2] },
  { name: 'Gas / OTSG', pos: [-102, 42, 134], target: [-98, 9, 44] },
  { name: 'CFB Boilers', pos: [-108, 62, 34], target: [-90, 22, -40] },
  { name: 'Turbine & FW', pos: [-10, 32, 56], target: [-22, 9, -4] },
  { name: 'Switchyard', pos: [48, 48, 152], target: [26, 7, 56] },
  { name: 'Data Center', pos: [148, 38, -68], target: [90, 5, -12] },
];

const LIGHTING_PRESETS = {
  daylight: {
    label: 'Daylight',
    bg: '#b9cce0',
    fogColor: '#c8d6e4',
    fogNear: 280,
    fogFar: 690,
    exposure: 0.98,
    envIntensity: 0.88,
    skyZenith: '#4b7eb4',
    skyHorizon: '#dce6f0',
    skyGround: '#a8b4be',
    sunColor: '#fff5df',
    sunDir: [145, 195, 130],
    sunIntensity: 2.35,
    sunGlow: 0.32,
    hemiSky: '#dfeeff',
    hemiGround: '#6c7278',
    hemiIntensity: 0.95,
    fillColor: '#98c1e8',
    fillIntensity: 0.62,
    bounceColor: '#ffd9ad',
    bounceIntensity: 0.28,
    apronColor: '#8d959c',
    padColor: '#76808a',
    zoneEdgeColor: '#4b5563',
    glassGlowEmissive: 0.6,
    ledEmissive: 1.05,
    gridOpacity: 0.16,
  },
  dusk: {
    label: 'Dusk',
    bg: '#101b2f',
    fogColor: '#1a2842',
    fogNear: 240,
    fogFar: 600,
    exposure: 1.06,
    envIntensity: 0.42,
    skyZenith: '#0c162c',
    skyHorizon: '#e08b55',
    skyGround: '#1b2434',
    sunColor: '#ffaa64',
    sunDir: [-165, 58, -110],
    sunIntensity: 1.45,
    sunGlow: 0.68,
    hemiSky: '#587db5',
    hemiGround: '#242933',
    hemiIntensity: 0.58,
    fillColor: '#6ea8f0',
    fillIntensity: 0.72,
    bounceColor: '#f59e0b',
    bounceIntensity: 0.22,
    apronColor: '#182233',
    padColor: '#2d3748',
    zoneEdgeColor: '#475569',
    glassGlowEmissive: 1.75,
    ledEmissive: 2.1,
    gridOpacity: 0.26,
  },
};

const renderer = new THREE.WebGLRenderer({
  canvas: document.getElementById('scene'),
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = LIGHTING_PRESETS.daylight.exposure;

const scene = new THREE.Scene();
scene.background = new THREE.Color(LIGHTING_PRESETS.daylight.bg);
scene.fog = new THREE.Fog(
  LIGHTING_PRESETS.daylight.fogColor,
  LIGHTING_PRESETS.daylight.fogNear,
  LIGHTING_PRESETS.daylight.fogFar
);

// Image-based reflections via RoomEnvironment for realistic metals & glass
const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = LIGHTING_PRESETS.daylight.envIntensity;
pmrem.dispose();

// Procedural sky dome
const sky = createSkyDome();
scene.add(sky.mesh);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 1400);
camera.position.set(...CAMERA_PRESETS[0].pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(...CAMERA_PRESETS[0].target);
controls.maxPolarAngle = Math.PI * 0.488;
controls.minDistance = 16;
controls.maxDistance = 440;

// Lighting rig
const hemi = new THREE.HemisphereLight('#dfeeff', '#6c7278', 0.95);
scene.add(hemi);

const sun = new THREE.DirectionalLight('#fff5df', 2.35);
sun.position.set(145, 195, 130);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.camera.left = -175;
sun.shadow.camera.right = 175;
sun.shadow.camera.top = 135;
sun.shadow.camera.bottom = -135;
sun.shadow.camera.near = 30;
sun.shadow.camera.far = 540;
sun.shadow.bias = -0.00025;
sun.shadow.normalBias = 0.04;
scene.add(sun);

const fill = new THREE.DirectionalLight('#98c1e8', 0.62);
fill.position.set(-160, 85, -140);
scene.add(fill);

const warmBounce = new THREE.DirectionalLight('#ffd9ad', 0.28);
warmBounce.position.set(-110, 40, 140);
scene.add(warmBounce);

// Shared helpers & materials
const debugLogs = [];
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

const helpers = createHelpers(scene);
const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const mats = createMaterials(maxAniso, (msg) => logDbg(msg));
const { toW, fanRotors, dcRoofs, plumes } = helpers;

// Industrial ground apron, campus concrete slab & grid
const apronMat = new THREE.MeshStandardMaterial({ color: LIGHTING_PRESETS.daylight.apronColor, roughness: 0.96, metalness: 0.02 });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), apronMat);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.35;
ground.receiveShadow = true;
scene.add(ground);

const slab = new THREE.Mesh(new THREE.BoxGeometry(298, 0.4, 198), mats.concrete);
slab.position.set(0, -0.2, 0);
slab.receiveShadow = true;
scene.add(slab);

// Subtle chamfered concrete apron curb around campus slab
const curbMat = mats.concreteDark;
const curbH = 0.25;
const mkCurb = (sx, sz, px, pz) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, curbH, sz), curbMat);
  m.position.set(px, curbH / 2 - 0.1, pz);
  m.receiveShadow = true;
  m.castShadow = true;
  scene.add(m);
};
mkCurb(300, 0.9, 0, -99);
mkCurb(300, 0.9, 0, 99);
mkCurb(0.9, 198, -149.5, 0);
mkCurb(0.9, 198, 149.5, 0);

// Rectangular floor grid clipped cleanly inside the 298x198 concrete slab
const gridPts = [];
const gridXHalf = 148;
const gridZHalf = 98;
const gridStep = 10;
for (let x = -140; x <= 140; x += gridStep) {
  gridPts.push(x, 0, -gridZHalf, x, 0, gridZHalf);
}
for (let z = -90; z <= 90; z += gridStep) {
  gridPts.push(-gridXHalf, 0, z, gridXHalf, 0, z);
}
const gridGeo = new THREE.BufferGeometry();
gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPts, 3));
const gridMat = new THREE.LineBasicMaterial({
  color: '#64748b',
  transparent: true,
  opacity: LIGHTING_PRESETS.daylight.gridOpacity,
  depthWrite: false,
});
const grid = new THREE.LineSegments(gridGeo, gridMat);
grid.position.y = 0.03;
const gridMats = [gridMat];
scene.add(grid);

// State containers
let report = null;
let activeMode = null;
let lightingMode = 'daylight';
let itOverride = 60;
let bioOverride = 40;
let selectedTag = null;
const assetGroups = new Map();
const maintHalos = new Map();
const bboxHelpers = [];
const flowSystems = [];
const zoneSignMeshes = [];
const zonePadMats = [];
const zoneEdgeMats = [];
const beacons = [];
let targetCam = null;
let simSpeed = 1.0;
let forceMaintSelected = false;
let wireframeOn = false;
let fpsSmoothed = 60;
let lastHudTick = 0;

const worldAxes = new THREE.AxesHelper(60);
worldAxes.position.y = 0.25;
worldAxes.visible = false;
scene.add(worldAxes);

function setLightingMode(mode) {
  const p = LIGHTING_PRESETS[mode] || LIGHTING_PRESETS.daylight;
  lightingMode = mode in LIGHTING_PRESETS ? mode : 'daylight';

  scene.background.set(p.bg);
  scene.fog.color.set(p.fogColor);
  scene.fog.near = p.fogNear;
  scene.fog.far = p.fogFar;
  renderer.toneMappingExposure = p.exposure;
  scene.environmentIntensity = p.envIntensity;

  sky.uniforms.uZenith.value.set(p.skyZenith);
  sky.uniforms.uHorizon.value.set(p.skyHorizon);
  sky.uniforms.uGround.value.set(p.skyGround);
  sky.uniforms.uSunColor.value.set(p.sunColor);
  sky.uniforms.uSunDir.value.set(...p.sunDir).normalize();
  sky.uniforms.uSunGlow.value = p.sunGlow;

  sun.color.set(p.sunColor);
  sun.position.set(...p.sunDir);
  sun.intensity = p.sunIntensity;

  hemi.color.set(p.hemiSky);
  hemi.groundColor.set(p.hemiGround);
  hemi.intensity = p.hemiIntensity;

  fill.color.set(p.fillColor);
  fill.intensity = p.fillIntensity;

  warmBounce.color.set(p.bounceColor);
  warmBounce.intensity = p.bounceIntensity;

  apronMat.color.set(p.apronColor);
  zonePadMats.forEach((zm) => zm.color.set(p.padColor));
  zoneEdgeMats.forEach((em) => em.color.set(p.zoneEdgeColor));
  gridMats.forEach((gm) => { gm.opacity = p.gridOpacity; });

  mats.glassGlow.emissiveIntensity = p.glassGlowEmissive;
  mats.ledTeal.emissiveIntensity = p.ledEmissive;
  mats.ledBlue.emissiveIntensity = p.ledEmissive;

  // Sync UI buttons & debug checkbox
  const dayBtn = document.getElementById('light-day');
  const duskBtn = document.getElementById('light-dusk');
  const dbgDusk = document.getElementById('dbg-dusk');
  if (dayBtn) dayBtn.classList.toggle('active', lightingMode === 'daylight');
  if (duskBtn) duskBtn.classList.toggle('active', lightingMode === 'dusk');
  if (dbgDusk) dbgDusk.checked = lightingMode === 'dusk';

  logDbg(`Lighting -> ${p.label}`);
}

function makeLabelSprite(text, color = '#f1f5f9') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
  ctx.lineWidth = 4;
  ctx.fillRect(6, 10, 500, 76);
  ctx.strokeRect(6, 10, 500, 76);
  ctx.fillStyle = color;
  ctx.font = 'bold 34px Inter, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 48);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sp.scale.set(28, 5.2, 1);
  return sp;
}

function buildCampusRoadsAndFence() {
  // Asphalt perimeter loop & central service avenue (x=38, clear of 60BAT/70UPS/80DCS & terminating at GIS switchyard)
  const addRoad = (sx, sy, lx, ly) => helpers.box(scene, sx, sy, 0.08, lx, ly, 0.0, mats.asphalt, false);
  addRoad(286, 6.2, 0, -90);
  addRoad(286, 6.2, 0, 90);
  addRoad(6.0, 125.9, 38.0, 23.95);  // y=-39..86.9 north of 60ABA10/20 switchyard (flush to N road)
  addRoad(6.0, 13.9, 38.0, -79.95);  // y=-86.9..-73 south gate stub (flush between S road & switchyard)
  addRoad(6.0, 173.8, -142, 0);      // y=-86.9..86.9 flush between N & S roads

  // Painted yellow road center dashes & edge lines
  const dashMat = new THREE.MeshBasicMaterial({ color: '#eab308' });
  const addDashLineX = (x0, x1, y, step = 8.0) => {
    for (let x = x0; x <= x1; x += step) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.03, 0.22), dashMat);
      m.position.set(x, 0.09, -y);
      scene.add(m);
    }
  };
  const addDashLineY = (y0, y1, x, step = 8.0) => {
    for (let y = y0; y <= y1; y += step) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 3.4), dashMat);
      m.position.set(x, 0.09, -y);
      scene.add(m);
    }
  };
  addDashLineX(-138, 138, -90);
  addDashLineX(-138, 138, 90);
  addDashLineY(-35, 84, 38.0);
  addDashLineY(-85, -77, 38.0);
  addDashLineY(-84, 84, -142);

  // Crisp edge striping along north/south perimeter roads
  const stripeMat = new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.72 });
  for (const y of [-92.6, -87.4, 87.4, 92.6]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(284, 0.025, 0.14), stripeMat);
    m.position.set(0, 0.088, -y);
    scene.add(m);
  }

  // Pedestrian crosswalk stripes near DCS Control Room & Data Center avenue
  for (let i = -2; i <= 2; i++) {
    const cw = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.028, 3.2), stripeMat);
    cw.position.set(38.0 + i * 0.9, 0.09, -24);
    scene.add(cw);
  }

  // Perimeter security fence posts & dual rails (with openings at West gas, East grid, South gate)
  const postGeo = new THREE.CylinderGeometry(0.08, 0.09, 2.6, 6);
  const fenceGroup = new THREE.Group();
  fenceGroup.name = 'PerimeterFence';
  const addFenceSeg = (x1, y1, x2, y2) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const nPosts = Math.max(2, Math.floor(len / 12) + 1);
    for (let i = 0; i < nPosts; i++) {
      const t = i / (nPosts - 1);
      const px = x1 + dx * t;
      const py = y1 + dy * t;
      const post = new THREE.Mesh(postGeo, mats.steelGalv);
      post.position.set(px, 1.3, -py);
      post.castShadow = true;
      fenceGroup.add(post);
    }
    const ang = Math.atan2(dy, dx);
    for (const rz of [0.95, 2.25]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.08), mats.steelGalv);
      rail.position.set((x1 + x2) / 2, rz, -((y1 + y2) / 2));
      rail.rotation.y = ang;
      fenceGroup.add(rail);
    }
  };
  // North boundary
  addFenceSeg(-148, 96, 148, 96);
  // South boundary with main gate gap near x=32..44 aligned to x=38 avenue
  addFenceSeg(-148, -96, 32, -96);
  addFenceSeg(44, -96, 148, -96);
  // West boundary with gas-import pipe opening near y=-64..-52
  addFenceSeg(-148, -96, -148, -66);
  addFenceSeg(-148, -50, -148, 96);
  // East boundary with 132 kV transmission corridor opening near y=-74..-56
  addFenceSeg(148, -96, 148, -76);
  addFenceSeg(148, -54, 148, 96);
  scene.add(fenceGroup);

  // Subtle street/yard light poles along main avenue west curb (clear of switchyard, transformers & UPS)
  const poleMat = mats.steelDark;
  const lampMat = mats.glassGlow;
  const addYardLight = (lx, ly) => {
    helpers.cylV(scene, 0.09, 0.14, 9.0, lx, ly, 0, poleMat, 8);
    helpers.box(scene, 1.6, 0.25, 0.16, lx + 0.7, ly, 8.9, poleMat, false);
    const bulb = helpers.box(scene, 0.75, 0.35, 0.14, lx + 1.15, ly, 8.76, lampMat, false);
    bulb.castShadow = false;
  };
  for (const ly of [-32, 8, 48, 82]) {
    addYardLight(34.5, ly);
  }
}

function buildCampusFromReport() {
  // Zone concrete pads & subtle perimeter lines
  Object.values(report.layout.zones).forEach((z) => {
    const padMat = new THREE.MeshStandardMaterial({
      color: LIGHTING_PRESETS.daylight.padColor,
      roughness: 0.9,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    zonePadMats.push(padMat);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(z.w, z.d), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(z.x, 0.04, -z.y);
    pad.receiveShadow = true;
    scene.add(pad);

    const edgeMat = new THREE.LineBasicMaterial({ color: LIGHTING_PRESETS.daylight.zoneEdgeColor });
    zoneEdgeMats.push(edgeMat);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(z.w, z.d)), edgeMat);
    edges.rotation.x = -Math.PI / 2;
    edges.position.set(z.x, 0.07, -z.y);
    scene.add(edges);

    const sp = makeLabelSprite(z.label);
    sp.position.set(z.x, 23, -z.y);
    sp.visible = false;
    scene.add(sp);
    zoneSignMeshes.push(sp);
  });

  buildCampusRoadsAndFence();

  // Build every asset using the modular engineering builders
  report.layout.assets.forEach((a) => {
    let g =
      buildTurbineFWAsset(a, mats, helpers) ||
      buildBoilerGasAsset(a, mats, helpers) ||
      buildYardDCAsset(a, mats, helpers);

    if (!g) {
      logDbg(`No builder matched asset ${a.tag} (${a.type}); using placeholder`, true);
      g = new THREE.Group();
      helpers.box(g, a.sx || 6, a.sy || 6, a.sz || 6, a.x, a.y, a.z || 0, mats.orange);
    }

    g.userData.tag = a.tag;
    g.userData.asset = a;

    // Clone material on blinking beacons so shared mats.warningRed stays static elsewhere
    g.traverse((obj) => {
      if (obj.isMesh && obj.userData.isBeacon && obj.material) {
        const bMat = obj.material.clone();
        bMat.emissive = new THREE.Color('#ff2222');
        bMat.emissiveIntensity = 1.6;
        obj.material = bMat;
        beacons.push({ mesh: obj, phase: beacons.length * 1.1 });
      }
    });

    // Amber wireframe maintenance halo (hidden unless MAINTENANCE)
    const bbox = new THREE.Box3().setFromObject(g);
    const sz = bbox.getSize(new THREE.Vector3());
    const ctr = bbox.getCenter(new THREE.Vector3());
    const halo = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(sz.x + 1.6, sz.y + 1.6, sz.z + 1.6)),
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

// Sleek industrial flow pipes + elongated glowing pulse capsules (no bulky candy spheres!)
const pulseGeo = new THREE.CapsuleGeometry(0.24, 0.85, 4, 8);
pulseGeo.rotateX(Math.PI / 2); // Align capsule length with local +Z for lookAt tangent alignment
const _tmpTangent = new THREE.Vector3();
const _tmpLook = new THREE.Vector3();

function addFlowLine(pts, color, kind, speed = 0.22, count = 10) {
  const curve = new THREE.CatmullRomCurve3(
    pts.map(([x, y, z]) => toW(x, y, z)),
    false,
    'catmullrom',
    0.18
  );
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 52, 0.22, 8, false),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.34, depthWrite: false })
  );
  scene.add(tube);

  const pulseMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
  const particles = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(pulseGeo, pulseMat);
    scene.add(m);
    particles.push({ mesh: m, t: i / count });
  }
  flowSystems.push({ curve, tube, particles, kind, speed, dir: 1, active: true });
}

function buildFlowPipes() {
  // Natural gas import -> GT-1 & GT-2
  addFlowLine([[-144, -58, 2.2], [-125, -58, 2.2], [-112, -54, 2.4], [-102, -54, 2.4]], '#f59e0b', 'gt1_gas', 0.25, 6);
  addFlowLine([[-125, -58, 2.2], [-116, -30, 2.4], [-102, -30, 2.4]], '#f59e0b', 'gt2_gas', 0.25, 6);
  // HP Steam (OTSG + CFB -> Ring Header -> STG-1 & STG-2)
  addFlowLine([[-75, -54, 10.6], [-49, -54, 10.6], [-49, -16, 10.6], [-28, -16, 10.6]], '#ef4444', 'otsg1_stm', 0.3, 9);
  addFlowLine([[-75, -30, 10.6], [-49, -30, 10.6], [-49, 14, 10.6], [-28, 14, 10.6]], '#ef4444', 'otsg2_stm', 0.3, 9);
  addFlowLine([[-80, 24, 11.2], [-49, 24, 10.6], [-49, -16, 10.6]], '#ef4444', 'cfb1_stm', 0.26, 8);
  addFlowLine([[-80, 54, 11.2], [-49, 54, 10.6], [-49, 14, 10.6]], '#ef4444', 'cfb2_stm', 0.26, 8);
  // HP Feedwater (BFP -> HP-FWH -> Rack -> Boilers/OTSGs)
  addFlowLine([[-34, -28, 3.0], [-22, 28, 7.2], [-46.6, 28, 10.4], [-46.6, -48, 10.4], [-75, -52, 9.0]], '#3b82f6', 'fw', 0.2, 12);
  // Cooling water (Condensers <-> Cooling tower)
  addFlowLine([[-18, -16, 2.5], [-20, -45, 2.5], [-22, -60, 2.5]], '#22d3ee', 'cw', 0.22, 7);
  addFlowLine([[-18, 14, 2.5], [-8, -28, 2.5], [-10, -60, 2.5]], '#22d3ee', 'cw', 0.22, 7);
  // DC Waste heat recovery -> WTP preheat
  addFlowLine([[96, 45, 2.2], [68, 40, 2.2], [35, -35, 2.2], [10, -58, 2.2]], '#10b981', 'whr', 0.14, 9);
  // Electrical: STG -> Transformers -> Switchyard
  addFlowLine([[-8, -16, 9.5], [14, -22, 7.5], [28, -32, 7.0], [42, -52, 8.0]], '#a855f7', 'elec_gen', 0.34, 8);
  addFlowLine([[-8, 14, 9.5], [24, -10, 7.5], [48, -32, 7.0], [42, -52, 8.0]], '#a855f7', 'elec_gen', 0.34, 8);
  // Bidirectional Utility Grid Tie (reverses direction in Import mode!)
  addFlowLine([[42, -62, 11.5], [70, -66, 15.0], [115, -66, 15.0], [145, -66, 15.0]], '#a855f7', 'grid', 0.36, 9);
  // 2N Power feeds to Data Center halls
  addFlowLine([[48, -32, 6.0], [50, -6, 6.0], [76, -6, 6.0], [116, -6, 6.0]], '#38bdf8', 'dc_bus', 0.3, 9);
  addFlowLine([[28, -32, 6.0], [50, 24, 6.0], [76, 24, 6.0], [116, 24, 6.0]], '#38bdf8', 'dc_bus', 0.3, 9);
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

function syncWireframe(enabled) {
  wireframeOn = enabled;
  assetGroups.forEach((grp) => grp.traverse((obj) => {
    if (!obj.isMesh) return;
    if (obj.material && 'wireframe' in obj.material) obj.material.wireframe = enabled;
    if (obj.userData._baseMat && 'wireframe' in obj.userData._baseMat) obj.userData._baseMat.wireframe = enabled;
    if (obj.userData._maintMat && 'wireframe' in obj.userData._maintMat) obj.userData._maintMat.wireframe = enabled;
  }));
}

function applyModeVisuals() {
  const m = activeMode;
  const iso = new Set(m.isolated_tags);
  assetGroups.forEach((grp, tag) => {
    const status = m.equipment_status[tag] || 'RUNNING';
    const isMaint = iso.has(tag) || status === 'MAINTENANCE' || (forceMaintSelected && tag === selectedTag);
    const halo = maintHalos.get(tag);
    if (halo) halo.visible = isMaint;

    // Clone material ONLY on isolated/maintenance meshes so shared mats are NEVER mutated!
    grp.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      if (obj.userData.isBeacon) return;
      if (!obj.userData._baseMat) obj.userData._baseMat = obj.material;

      if (isMaint) {
        if (!obj.userData._maintMat) {
          const cloned = obj.userData._baseMat.clone();
          if ('emissive' in cloned) {
            cloned.emissive = new THREE.Color('#9a3412');
            cloned.emissiveIntensity = 0.45;
          }
          cloned.wireframe = wireframeOn;
          obj.userData._maintMat = cloned;
        }
        obj.userData._maintMat.wireframe = wireframeOn;
        obj.material = obj.userData._maintMat;
      } else {
        obj.userData._baseMat.wireframe = wireframeOn;
        obj.material = obj.userData._baseMat;
      }
    });
  });

  // Update flow particle states and directions
  const s = getScaledMetrics();
  const flowsChecked = document.getElementById('toggle-flows')?.checked ?? true;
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
    fs.tube.visible = flowsChecked;
    fs.tube.material.opacity = fs.active ? 0.34 : 0.06;
    fs.particles.forEach((p) => { p.mesh.visible = fs.active && flowsChecked; });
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

  document.getElementById('light-day').onclick = () => setLightingMode('daylight');
  document.getElementById('light-dusk').onclick = () => setLightingMode('dusk');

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
    syncWireframe(e.target.checked);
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
  document.getElementById('dbg-dusk').onchange = (e) => {
    setLightingMode(e.target.checked ? 'dusk' : 'daylight');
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
      lightingMode,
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

  // Spin cooling tower, dry-cooler, and exhaust fans
  fanRotors.forEach((r, idx) => {
    if (r && r.grp) {
      r.grp.rotation[r.axis || 'y'] += dt * (r.speed ?? 4.2);
    } else if (r && r.rotation) {
      r.rotation.y += dt * (4.0 + (idx % 2) * 0.6);
    }
  });

  // Blink aviation & warning beacons smoothly
  beacons.forEach((b) => {
    const pulse = Math.max(0, Math.sin(t * 3.8 + b.phase));
    b.mesh.material.emissiveIntensity = pulse > 0.55 ? 2.8 : 0.25;
  });

  // Pulse maintenance wireframes
  maintHalos.forEach((h) => {
    if (h.visible) h.material.opacity = 0.55 + 0.45 * Math.sin(t * 5.0);
  });

  // Sleek flow pulse capsules aligned with curve tangent
  flowSystems.forEach((fs) => {
    if (!fs.active) return;
    fs.particles.forEach((p) => {
      p.t = (p.t + fs.speed * fs.dir * dt + 1.0) % 1.0;
      fs.curve.getPointAt(p.t, p.mesh.position);
      fs.curve.getTangentAt(p.t, _tmpTangent);
      _tmpLook.copy(p.mesh.position).addScaledVector(_tmpTangent, fs.dir);
      p.mesh.lookAt(_tmpLook);
    });
  });

  // Soft vapor & flue plumes
  const plumesOn = document.getElementById('toggle-plumes')?.checked ?? true;
  if (activeMode) {
    plumes.forEach((pl) => {
      let active = plumesOn;
      if (plumesOn && pl.kind === 'cfb') active = activeMode.cfb_steam_kg_s > 0.1;
      if (plumesOn && pl.kind === 'otsg') active = activeMode.equipment_status[pl.tag] === 'RUNNING';
      pl.puffs.forEach((pf) => {
        pf.mesh.visible = active;
        if (!active) return;
        pf.phase = (pf.phase + dt * 0.16) % 1.0;
        pf.mesh.position.set(
          pf.x + pf.phase * 14.0,
          pf.z0 + pf.phase * 22.0,
          -pf.y + Math.sin(t * 0.9 + pf.phase * 6.0) * 1.1
        );
        const s = (pf.r || 1.6) * 2.0 * (0.65 + pf.phase * 2.1);
        pf.mesh.scale.set(s, s, 1);
        const env = Math.sin(pf.phase * Math.PI);
        pf.mesh.material.opacity = env * (pf.baseOpacity ?? 0.34);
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
  setLightingMode('daylight');
  applyModeVisuals();
  animate();
}

init();
