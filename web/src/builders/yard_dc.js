import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const UP_THREE = new THREE.Vector3(0, 1, 0);
const Z_AXIS_THREE = new THREE.Vector3(0, 0, 1);

const SUPPORTED_TYPES = new Set([
  'pipe_rack',
  'cooling_tower',
  'wtp',
  'genset_bank',
  'switchyard',
  'transformer',
  'dc_hall',
  'dc_hall_dlc',
  'ups_vault',
  'chiller_yard',
]);

function makeGeoCache() {
  return {
    unitBox: new THREE.BoxGeometry(1, 1, 1),
    unitCyl: new THREE.CylinderGeometry(1, 1, 1, 12),
    torusCache: new Map(),
    getTorus(r, tube, rSeg = 8, tSeg = 20) {
      const key = `${r.toFixed(3)}_${tube.toFixed(3)}_${rSeg}_${tSeg}`;
      if (!this.torusCache.has(key)) {
        this.torusCache.set(key, new THREE.TorusGeometry(r, tube, rSeg, tSeg));
      }
      return this.torusCache.get(key);
    },
  };
}

function addBoxMesh(p, cache, sx, sy, sz, lx, ly, lzCenter, mat, cast = true) {
  const m = new THREE.Mesh(cache.unitBox, mat);
  m.scale.set(sx, sz, sy);
  m.position.set(lx, lzCenter, -ly);
  m.castShadow = cast;
  m.receiveShadow = true;
  p.add(m);
  return m;
}

function addBeamBetween(p, cache, toW, p1, p2, w, h, mat, cast = true) {
  const v1 = toW(p1[0], p1[1], p1[2]);
  const v2 = toW(p2[0], p2[1], p2[2]);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const len = dir.length();
  if (len < 0.01) return null;
  const m = new THREE.Mesh(cache.unitBox, mat);
  m.scale.set(w, h, len);
  m.position.addVectors(v1, v2).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(Z_AXIS_THREE, dir.normalize());
  m.castShadow = cast;
  m.receiveShadow = true;
  p.add(m);
  return m;
}

function addCylBetween(p, cache, toW, p1, p2, r, mat, cast = true) {
  const v1 = toW(p1[0], p1[1], p1[2]);
  const v2 = toW(p2[0], p2[1], p2[2]);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const len = dir.length();
  if (len < 0.01) return null;
  const m = new THREE.Mesh(cache.unitCyl, mat);
  m.scale.set(r, len, r);
  m.position.addVectors(v1, v2).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP_THREE, dir.normalize());
  m.castShadow = cast;
  m.receiveShadow = true;
  p.add(m);
  return m;
}

function addOrientBox(p, cache, sx, sy, sz, lx, ly, lzCenter, rx, ry, rz, mat, cast = true) {
  const m = new THREE.Mesh(cache.unitBox, mat);
  m.scale.set(sx, sz, sy);
  m.position.set(lx, lzCenter, -ly);
  m.rotation.set(rx, ry, rz);
  m.castShadow = cast;
  m.receiveShadow = true;
  p.add(m);
  return m;
}

function addHColumn(p, cache, lx, ly, z0, z1, size, mat, axis = 'y') {
  const h = z1 - z0;
  const zc = (z0 + z1) / 2;
  const flangeT = size * 0.14;
  const webT = size * 0.12;
  const off = (size - flangeT) / 2;
  if (axis === 'y') {
    // Flanges face North/South (strong axis East/West)
    addBoxMesh(p, cache, size, flangeT, h, lx, ly - off, zc, mat);
    addBoxMesh(p, cache, size, flangeT, h, lx, ly + off, zc, mat);
    addBoxMesh(p, cache, webT, size - flangeT * 2, h, lx, ly, zc, mat);
  } else {
    addBoxMesh(p, cache, flangeT, size, h, lx - off, ly, zc, mat);
    addBoxMesh(p, cache, flangeT, size, h, lx + off, ly, zc, mat);
    addBoxMesh(p, cache, size - flangeT * 2, webT, h, lx, ly, zc, mat);
  }
}

function addValveWheel(p, cache, h, lx, ly, lcZ, axis, r, matBody, matWheel) {
  // Flanged valve body + actuator bonnet + circular handwheel
  h.flange(p, r * 0.92, r * 0.24, lx, ly, lcZ, axis, matBody);
  const offset = r * 0.55;
  if (axis === 'y') {
    h.flange(p, r * 0.92, r * 0.24, lx, ly - offset, lcZ, 'y', matBody);
    h.flange(p, r * 0.92, r * 0.24, lx, ly + offset, lcZ, 'y', matBody);
    h.cylHY(p, r * 0.62, offset * 2.0, lx, ly, lcZ, matBody, 12);
  } else if (axis === 'x') {
    h.flange(p, r * 0.92, r * 0.24, lx - offset, ly, lcZ, 'x', matBody);
    h.flange(p, r * 0.92, r * 0.24, lx + offset, ly, lcZ, 'x', matBody);
    h.cylHX(p, r * 0.62, offset * 2.0, lx, ly, lcZ, matBody, 12);
  } else {
    h.cylV(p, r * 0.62, r * 0.62, offset * 1.6, lx, ly, lcZ - offset * 0.8, matBody, 12);
  }

  // Stem & handwheel pointing up (or sideways if vertical pipe)
  if (axis === 'z') {
    h.cylHX(p, r * 0.12, r * 1.1, lx + r * 0.65, ly, lcZ, matBody, 8);
    const wheel = new THREE.Mesh(cache.getTorus(r * 0.58, r * 0.08, 6, 16), matWheel);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(lx + r * 1.2, lcZ, -ly);
    p.add(wheel);
  } else {
    h.cylV(p, r * 0.12, r * 0.12, r * 1.15, lx, ly, lcZ + r * 0.45, matBody, 8);
    const wheel = new THREE.Mesh(cache.getTorus(r * 0.58, r * 0.08, 6, 16), matWheel);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(lx, lcZ + r * 1.6, -ly);
    p.add(wheel);
  }
}

function addInsulatorString(p, cache, toW, p1, p2, rCore, rShed, shedCount, matCore, matShed, matCap) {
  const v1 = toW(p1[0], p1[1], p1[2]);
  const v2 = toW(p2[0], p2[1], p2[2]);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const len = dir.length();
  if (len < 0.05) return;

  const grp = new THREE.Group();
  grp.position.addVectors(v1, v2).multiplyScalar(0.5);
  grp.quaternion.setFromUnitVectors(UP_THREE, dir.normalize());

  const core = new THREE.Mesh(cache.unitCyl, matCore);
  core.scale.set(rCore, len, rCore);
  core.castShadow = true;
  grp.add(core);

  const shedT = Math.min(0.09, (len * 0.55) / Math.max(1, shedCount));
  for (let i = 0; i < shedCount; i++) {
    const t = (i + 0.5) / shedCount;
    const py = -len * 0.42 + t * len * 0.84;
    const shed = new THREE.Mesh(cache.unitCyl, matShed);
    const taper = 1 - Math.abs(t - 0.5) * 0.12;
    shed.scale.set(rShed * taper, shedT, rShed * taper);
    shed.position.y = py;
    shed.castShadow = true;
    grp.add(shed);
  }

  for (const end of [-1, 1]) {
    const cap = new THREE.Mesh(cache.unitCyl, matCap);
    cap.scale.set(rCore * 1.45, Math.min(0.18, len * 0.1), rCore * 1.45);
    cap.position.y = end * (len * 0.48);
    grp.add(cap);
  }
  p.add(grp);
}

function addCatenary(p, h, p1, p2, sag, r, mat, steps = 14) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = p1[0] + (p2[0] - p1[0]) * t;
    const y = p1[1] + (p2[1] - p1[1]) * t;
    const zLin = p1[2] + (p2[2] - p1[2]) * t;
    const z = zLin - sag * 4 * t * (1 - t);
    pts.push([x, y, z]);
  }
  return h.pipe(p, pts, r, mat, steps * 2, 6);
}

function buildFanRotor(p, cache, toW, h, cx, cy, cz, radius, bladeCount, speed, matHub, matBlade, matRing = null) {
  const rotor = new THREE.Group();
  rotor.position.copy(toW(cx, cy, cz));

  const hubR = radius * 0.2;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(hubR, hubR * 1.06, radius * 0.16, 16), matHub);
  hub.castShadow = true;
  rotor.add(hub);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(hubR * 0.45, hubR * 0.72, radius * 0.08, 12), matHub);
  cap.position.y = radius * 0.1;
  rotor.add(cap);

  const bladeLen = radius - hubR * 0.75;
  const bladeChord = Math.max(0.2, radius * 0.17);
  const bladeGeo = new THREE.BoxGeometry(bladeLen, 0.055, bladeChord);
  for (let b = 0; b < bladeCount; b++) {
    const holder = new THREE.Group();
    holder.rotation.y = (b * Math.PI * 2) / bladeCount;
    const blade = new THREE.Mesh(bladeGeo, matBlade);
    blade.position.x = hubR * 0.7 + bladeLen / 2;
    blade.rotation.x = 0.28; // realistic airfoil pitch
    blade.castShadow = true;
    holder.add(blade);
    rotor.add(holder);
  }

  p.add(rotor);
  h.registerFan(rotor, speed, 'y');

  if (matRing) {
    const ring = new THREE.Mesh(cache.getTorus(radius * 1.02, 0.045, 6, 24), matRing);
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(toW(cx, cy, cz + 0.35));
    p.add(ring);
    for (let s = 0; s < 4; s++) {
      const ang = (s * Math.PI) / 4;
      const bar = new THREE.Mesh(cache.unitBox, matRing);
      bar.scale.set(radius * 2.04, 0.035, 0.045);
      bar.position.copy(toW(cx, cy, cz + 0.35));
      bar.rotation.y = ang;
      p.add(bar);
    }
  }
  return rotor;
}

// ---------------------------------------------------------------------------
// 1. PIPE RACK (30LBA10/20)
// ---------------------------------------------------------------------------
function buildPipeRack(g, a, mats, h, cache) {
  const halfLen = (a.sy || 100) / 2;
  const halfW = 3.0; // columns at ±3.0 m inside sx=7
  const tierLow = 6.0;
  const tierUp = 8.9;
  const colTop = 9.45;

  // Portal bents every 15 m (-45..+45) plus end frames at ±50 m
  const bentYs = [-halfLen, -45, -30, -15, 0, 15, 30, 45, halfLen];
  for (const ry of bentYs) {
    const isEnd = Math.abs(ry) >= halfLen - 0.1;
    const colSz = isEnd ? 0.42 : 0.5;
    for (const sx of [-halfW, halfW]) {
      // Concrete pedestal + steel baseplate
      h.box(g, colSz + 0.46, colSz + 0.5, 0.72, a.x + sx, ry, 0, mats.concrete);
      h.box(g, colSz + 0.24, colSz + 0.24, 0.1, a.x + sx, ry, 0.72, mats.steelDark);
      // Wide-flange H-column
      addHColumn(g, cache, a.x + sx, ry, 0.82, colTop, colSz, mats.steel, 'y');
      // Knee braces to upper & lower cross-beams
      const dirIn = sx < 0 ? 1 : -1;
      addBeamBetween(g, cache, h.toW, [a.x + sx, ry, tierUp - 1.55], [a.x + sx + dirIn * 1.45, ry, tierUp], 0.18, 0.18, mats.steelDark);
      addBeamBetween(g, cache, h.toW, [a.x + sx, ry, tierLow - 1.25], [a.x + sx + dirIn * 1.15, ry, tierLow], 0.15, 0.15, mats.steelDark);
    }
    // Lower & upper cross-beams
    addBoxMesh(g, cache, halfW * 2 + 0.55, 0.36, 0.38, a.x, ry, tierLow + 0.08, mats.steel);
    addBoxMesh(g, cache, halfW * 2 + 0.75, 0.46, 0.52, a.x, ry, tierUp + 0.24, mats.steel);
    // West-side catwalk cantilever bracket at upper tier
    addBoxMesh(g, cache, 0.95, 0.2, 0.16, a.x - halfW - 0.52, ry, tierUp + 0.02, mats.steelDark);
    addBeamBetween(g, cache, h.toW, [a.x - halfW - 0.2, ry, tierUp - 0.72], [a.x - halfW - 0.92, ry, tierUp - 0.02], 0.12, 0.12, mats.steelDark);
  }

  // Longitudinal stringers & diagonal vertical bracing in alternate bays
  for (const sx of [-halfW, halfW]) {
    addBoxMesh(g, cache, 0.28, halfLen * 2, 0.32, a.x + sx, a.y, tierUp + 0.28, mats.steelDark);
    addBoxMesh(g, cache, 0.22, halfLen * 2, 0.24, a.x + sx, a.y, tierLow + 0.12, mats.steelDark);
  }
  for (const by of [-37.5, -7.5, 22.5]) {
    for (const sx of [-halfW, halfW]) {
      addBeamBetween(g, cache, h.toW, [a.x + sx, by - 7.5, 1.0], [a.x + sx, by + 7.5, tierLow], 0.14, 0.14, mats.steelDark);
      addBeamBetween(g, cache, h.toW, [a.x + sx, by + 7.5, 1.0], [a.x + sx, by - 7.5, tierLow], 0.14, 0.14, mats.steelDark);
    }
  }

  // Lower tier: dual galvanized ladder cable trays + dark cable bundles
  for (const tx of [-1.6, 1.3]) {
    addBoxMesh(g, cache, 0.1, halfLen * 2, 0.22, a.x + tx - 0.95, a.y, tierLow + 0.4, mats.cableTray);
    addBoxMesh(g, cache, 0.1, halfLen * 2, 0.22, a.x + tx + 0.95, a.y, tierLow + 0.4, mats.cableTray);
    for (let ry = -halfLen + 2; ry <= halfLen - 2; ry += 3.0) {
      addBoxMesh(g, cache, 1.9, 0.1, 0.06, a.x + tx, ry, tierLow + 0.33, mats.cableTray, false);
    }
    // Cable bundles
    h.cylHY(g, 0.14, halfLen * 2 - 0.4, a.x + tx - 0.45, a.y, tierLow + 0.48, mats.pipeDark, 8);
    h.cylHY(g, 0.11, halfLen * 2 - 0.4, a.x + tx + 0.15, a.y, tierLow + 0.45, mats.hvConductor, 8);
    h.cylHY(g, 0.09, halfLen * 2 - 0.4, a.x + tx + 0.58, a.y, tierLow + 0.43, mats.bessOrange, 8);
  }

  // Upper pipe tier headers (matching main.js flow line X offsets!)
  const headers = [
    { ox: -2.0, r: 0.65, mat: mats.pipeSteam, z: 10.55, uLoops: [-37.0, -5.0, 35.0], movYs: [-44, -14, 16, 44], wheelMat: mats.safetyYellow },
    { ox: -0.4, r: 0.65, mat: mats.pipeSteam, z: 10.55, uLoops: [-37.0, -5.0, 35.0], movYs: [-44, -14, 16, 44], wheelMat: mats.safetyYellow },
    { ox: 1.4, r: 0.55, mat: mats.pipeFw, z: 10.45, uLoops: [10.0], movYs: [-30, 0, 30], wheelMat: mats.orange },
    { ox: 2.9, r: 0.45, mat: mats.pipeGas, z: 10.35, uLoops: [], movYs: [-28, 18], wheelMat: mats.safetyYellow },
  ];

  for (const hdr of headers) {
    const px = a.x + hdr.ox;
    h.cylHY(g, hdr.r, halfLen * 2, px, a.y, hdr.z, hdr.mat, 18);
    // End blind flanges
    h.flange(g, hdr.r * 1.24, 0.22, px, -halfLen, hdr.z, 'y', mats.steelDark);
    h.flange(g, hdr.r * 1.24, 0.22, px, halfLen, hdr.z, 'y', mats.steelDark);
    // Pipe shoes resting solidly on upper cross-beam (top 9.45)
    for (const ry of bentYs) {
      const pipeBot = hdr.z - hdr.r;
      const shoeH = Math.max(0.15, pipeBot - 9.45);
      h.box(g, hdr.r * 1.15, 0.55, shoeH, px, ry, 9.45, mats.steelDark, false);
    }
    // Weld/bolt flange rings along run
    for (let fy = -halfLen + 12; fy < halfLen - 4; fy += 14) {
      h.flange(g, hdr.r * 1.18, 0.16, px, fy, hdr.z, 'y', mats.steelGalv);
    }
    // Flanged isolation MOV valves with handwheels
    for (const my of hdr.movYs) {
      addValveWheel(g, cache, h, px, my, hdr.z, 'y', hdr.r * 1.08, mats.steelDark, hdr.wheelMat);
    }
    // Vertical expansion U-loops rising cleanly above header
    for (const uy of hdr.uLoops) {
      const topZ = hdr.z + (hdr.ox < 0 ? 4.1 : 2.9);
      h.pipe(
        g,
        [
          [px, uy - 2.9, hdr.z],
          [px, uy - 2.25, hdr.z + 1.0],
          [px, uy - 1.9, topZ],
          [px, uy + 1.9, topZ],
          [px, uy + 2.25, hdr.z + 1.0],
          [px, uy + 2.9, hdr.z],
        ],
        hdr.r * 0.78,
        hdr.mat,
        24,
        12
      );
      h.flange(g, hdr.r * 1.0, 0.16, px, uy - 2.9, hdr.z, 'y', mats.steelGalv);
      h.flange(g, hdr.r * 1.0, 0.16, px, uy + 2.9, hdr.z, 'y', mats.steelGalv);
    }
  }

  // Side guide steel arches over steam expansion loops
  for (const uy of [-37.0, -5.0, 35.0]) {
    for (const dy of [-1.9, 1.9]) {
      addCylBetween(g, cache, h.toW, [a.x - 2.85, uy + dy, 9.45], [a.x - 2.85, uy + dy, 15.1], 0.08, mats.steelDark);
      addCylBetween(g, cache, h.toW, [a.x + 0.45, uy + dy, 9.45], [a.x + 0.45, uy + dy, 15.1], 0.08, mats.steelDark);
      addBeamBetween(g, cache, h.toW, [a.x - 2.85, uy + dy, 15.1], [a.x + 0.45, uy + dy, 15.1], 0.14, 0.14, mats.steelDark);
    }
  }

  // West-side grated catwalk (clear of twin-flue stack at x=-56.5, r=3.2 -> -53.3)
  const cwX = a.x - halfW - 0.68; // -51.68, west edge -52.105 (1.2 m clear of stack!)
  h.box(g, 0.85, halfLen * 2, 0.12, cwX, a.y, tierUp + 0.1, mats.grating, false);
  h.railing(g, cwX - 0.4, -halfLen, cwX - 0.4, halfLen, tierUp + 0.22, 1.08, mats.safetyYellow);
  h.railing(g, cwX - 0.4, halfLen, cwX + 0.35, halfLen, tierUp + 0.22, 1.08, mats.safetyYellow);
  // Access ladder on south end facing south (rotY=0)
  h.ladder(g, cwX, -halfLen - 0.12, 0, tierUp + 0.22, 0, mats.safetyYellow);
}

// ---------------------------------------------------------------------------
// 2. COOLING TOWER (50PAC10..60)
// ---------------------------------------------------------------------------
function buildCoolingTower(g, a, mats, h, cache) {
  const w = a.sx || 44.0;
  const d = a.sy || 18.0;
  const cells = 6;
  const cellW = w / cells;

  // Concrete cold-water basin & raised splash walls
  h.box(g, w, d, 2.0, a.x, a.y, 0, mats.concrete);
  // Basin perimeter splash curb
  h.box(g, w + 0.3, 0.55, 0.65, a.x, a.y - d / 2 + 0.27, 2.0, mats.concreteDark);
  h.box(g, w + 0.3, 0.55, 0.65, a.x, a.y + d / 2 - 0.27, 2.0, mats.concreteDark);
  h.box(g, 0.55, d, 0.65, a.x - w / 2 + 0.27, a.y, 2.0, mats.concreteDark);
  h.box(g, 0.55, d, 0.65, a.x + w / 2 - 0.27, a.y, 2.0, mats.concreteDark);
  // Dark water sheen inside basin
  h.box(g, w - 1.2, d - 1.2, 0.08, a.x, a.y, 2.02, mats.pipeCw, false);

  // Louver plenum core (recessed behind angled louver slats)
  h.box(g, w - 1.8, d - 2.6, 3.0, a.x, a.y, 2.1, mats.louverDark);

  // Upper FRP fill casing walls (z = 5.1 .. 9.9)
  h.box(g, w - 1.0, d - 1.4, 4.8, a.x, a.y, 5.1, mats.frpCyan);

  // End solid shear walls + FRP pilasters separating 6 cells
  for (let i = 0; i <= cells; i++) {
    const px = a.x - w / 2 + i * cellW;
    const isEnd = i === 0 || i === cells;
    // South & North pilasters rising from basin to fan deck
    for (const sgn of [-1, 1]) {
      h.box(g, isEnd ? 0.65 : 0.45, 0.72, 7.9, px, a.y + sgn * (d / 2 - 0.52), 2.0, isEnd ? mats.steelGalv : mats.steelDark);
    }
    if (!isEnd) {
      // Divider rib on top deck
      h.box(g, 0.2, d - 1.4, 0.14, px, a.y, 9.9, mats.steelDark, false);
    }
  }

  // Dark angled intake louvers along BOTH south and north walls of every cell
  for (let i = 0; i < cells; i++) {
    const cx = a.x - w / 2 + (i + 0.5) * cellW;
    for (const sgn of [-1, 1]) {
      const ly = a.y + sgn * (d / 2 - 0.85);
      for (let row = 0; row < 5; row++) {
        const lz = 2.65 + row * 0.52;
        addOrientBox(g, cache, cellW - 0.8, 0.62, 0.08, cx, ly, lz, -sgn * 0.52, 0, 0, mats.louverDark, false);
      }
      // Corner FRP trim band above louvers
      h.box(g, cellW - 0.5, 0.35, 0.35, cx, a.y + sgn * (d / 2 - 0.68), 5.05, mats.steelGalv);
      // Ribbed cell exterior battens
      for (const ox of [-2.2, 0, 2.2]) {
        h.box(g, 0.18, 0.28, 4.5, cx + ox, a.y + sgn * (d / 2 - 0.56), 5.3, mats.steelTeal, false);
      }
    }
  }

  // Upper fan deck slab + perimeter safety yellow handrails
  h.box(g, w + 0.2, d + 0.2, 0.35, a.x, a.y, 9.9, mats.concrete);
  h.railing(g, a.x - w / 2, a.y - d / 2, a.x + w / 2, a.y - d / 2, 10.25, 1.12, mats.safetyYellow);
  h.railing(g, a.x - w / 2, a.y + d / 2, a.x + w / 2, a.y + d / 2, 10.25, 1.12, mats.safetyYellow);
  h.railing(g, a.x + w / 2, a.y - d / 2, a.x + w / 2, a.y + d / 2, 10.25, 1.12, mats.safetyYellow);
  // Leave a gate opening along west end for access stair
  h.railing(g, a.x - w / 2, a.y - d / 2, a.x - w / 2, a.y + 1.4, 10.25, 1.12, mats.safetyYellow);
  h.railing(g, a.x - w / 2, a.y + 3.8, a.x - w / 2, a.y + d / 2, 10.25, 1.12, mats.safetyYellow);

  // Double-walled hyperbolic velocity-recovery fan shroud profile (closed inner wall!)
  const shroudProfile = [
    [3.12, 0.0],
    [2.95, 0.42],
    [2.62, 1.05],
    [2.46, 1.65],
    [2.52, 2.28],
    [2.72, 2.95],
    [2.96, 3.45],
    [2.82, 3.45],
    [2.60, 2.92],
    [2.38, 2.25],
    [2.32, 1.65],
    [2.48, 1.02],
    [2.78, 0.38],
    [2.95, 0.0],
  ];

  // CW distribution header manifold along North wall (aligns with main.js cw flow!)
  const hdrY = a.y + d / 2 + 0.38;
  h.cylHX(g, 0.46, w - 4.5, a.x, hdrY, 3.1, mats.pipeCw, 14);
  h.cylHX(g, 0.42, w - 4.5, a.x, hdrY, 4.4, mats.steelTeal, 14);
  for (let i = 0; i < cells; i++) {
    const cx = a.x - w / 2 + (i + 0.5) * cellW;
    // Vertical cell riser with flanged isolation valve
    h.cylV(g, 0.24, 0.24, 4.8, cx, hdrY + 0.12, 2.9, mats.pipeCw, 12);
    h.pipe(g, [[cx, hdrY + 0.12, 7.6], [cx, a.y + d / 2 - 0.7, 7.6]], 0.22, mats.pipeCw, 8, 8);
    addValveWheel(g, cache, h, cx, hdrY + 0.12, 5.5, 'z', 0.32, mats.steelDark, mats.safetyYellow);
    h.box(g, 0.24, 0.9, 0.22, cx, a.y + d / 2 + 0.05, 2.65, mats.steelDark, false);

    // Hyperbolic fan shroud
    h.latheV(g, shroudProfile, cx, a.y, 10.25, mats.steelGalv, 28);
    // Shroud top stiffening lip & base flange ring
    const lip = new THREE.Mesh(cache.getTorus(2.94, 0.09, 6, 28), mats.steelDark);
    lip.rotation.x = Math.PI / 2;
    lip.position.copy(h.toW(cx, a.y, 13.7));
    g.add(lip);
    // Dark throat floor beneath fan so you never see through
    h.cylV(g, 2.92, 2.92, 0.14, cx, a.y, 10.25, mats.louverDark, 22);
    // Gearbox pedestal + cross support beam
    h.box(g, 5.2, 0.32, 0.3, cx, a.y, 10.9, mats.steelDark);
    h.cylV(g, 0.42, 0.48, 0.95, cx, a.y, 11.0, mats.steelDark, 14);
    // Spinning 6-blade airfoil fan + protective ring frame
    buildFanRotor(g, cache, h.toW, h, cx, a.y, 12.15, 2.26, 6, 4.4 + (i % 3) * 0.35, mats.steelDark, mats.aluminum, mats.safetyYellow);
    // Plume source at shroud exit
    h.addPlume(cx, a.y, 13.8, 1.8, a.tag, 'ct');
  }

  // West-end steel access stair (compact, within cooling_wtp zone)
  const stX1 = a.x - w / 2 - 0.85;
  const stX2 = a.x - w / 2 - 2.35;
  // Support posts to ground
  for (const sy of [-5.2, 1.4, 3.8]) {
    h.box(g, 0.22, 0.22, sy < 0 ? 5.1 : 10.25, stX2, a.y + sy, 0, mats.steelDark);
  }
  h.box(g, 0.22, 0.22, 5.1, stX1, a.y - 5.2, 0, mats.steelDark);
  // Mid-landing at z = 5.1
  h.box(g, 2.1, 2.6, 0.16, stX2 + 0.65, a.y - 4.4, 5.05, mats.grating, false);
  h.railing(g, stX2 - 0.4, a.y - 5.7, stX2 + 1.65, a.y - 5.7, 5.2, 1.05, mats.safetyYellow);
  h.railing(g, stX2 - 0.4, a.y - 5.7, stX2 - 0.4, a.y - 3.1, 5.2, 1.05, mats.safetyYellow);
  // Top landing at z = 10.25
  h.box(g, 2.1, 2.4, 0.18, stX2 + 0.65, a.y + 2.6, 10.1, mats.grating, false);
  h.railing(g, stX2 - 0.4, a.y + 1.4, stX2 - 0.4, a.y + 3.8, 10.25, 1.05, mats.safetyYellow);
  h.railing(g, stX2 - 0.4, a.y + 3.8, a.x - w / 2, a.y + 3.8, 10.25, 1.05, mats.safetyYellow);
  // Flight 1 (ground to mid-landing) & Flight 2 (mid-landing to top)
  const addStairFlight = (fx, yStart, zStart, yEnd, zEnd) => {
    addBeamBetween(g, cache, h.toW, [fx - 0.55, yStart, zStart], [fx - 0.55, yEnd, zEnd], 0.1, 0.24, mats.steelDark);
    addBeamBetween(g, cache, h.toW, [fx + 0.55, yStart, zStart], [fx + 0.55, yEnd, zEnd], 0.1, 0.24, mats.steelDark);
    addBeamBetween(g, cache, h.toW, [fx - 0.55, yStart, zStart + 1.05], [fx - 0.55, yEnd, zEnd + 1.05], 0.06, 0.06, mats.safetyYellow);
    addBeamBetween(g, cache, h.toW, [fx + 0.55, yStart, zStart + 1.05], [fx + 0.55, yEnd, zEnd + 1.05], 0.06, 0.06, mats.safetyYellow);
    const steps = 12;
    for (let s = 1; s <= steps; s++) {
      const t = s / (steps + 1);
      h.box(g, 1.06, 0.3, 0.06, fx, yStart + (yEnd - yStart) * t, zStart + (zEnd - zStart) * t, mats.grating, false);
    }
  };
  addStairFlight(stX1, a.y - 0.2, 0.1, a.y - 3.6, 5.1);
  addStairFlight(stX2 + 0.2, a.y - 3.1, 5.1, a.y + 1.4, 10.2);
}

// ---------------------------------------------------------------------------
// 3. WATER TREATMENT PLANT (40GCA10/20)
// ---------------------------------------------------------------------------
function buildWTP(g, a, mats, h, cache) {
  // Foundation pad
  h.box(g, a.sx || 12, a.sy || 16, 0.4, a.x, a.y, 0, mats.concrete);

  // Corrugated-clad RO/EDI building on south half
  const bY = a.y - 2.6;
  const bW = 11.0;
  const bD = 9.2;
  const bH = 5.9;
  h.box(g, bW, bD, 0.5, a.x, bY, 0.4, mats.concreteDark);
  h.box(g, bW, bD, bH - 0.5, a.x, bY, 0.9, mats.steelTeal);
  // Roof parapet & flashing
  h.box(g, bW + 0.3, bD + 0.3, 0.45, a.x, bY, bH + 0.4, mats.steelGalv);
  h.box(g, bW - 0.4, bD - 0.4, 0.18, a.x, bY, bH + 0.85, mats.concreteDark);
  // Structural pilasters along walls
  for (const ox of [-5.2, -1.7, 1.7, 5.2]) {
    h.box(g, 0.32, bD + 0.18, bH, a.x + ox, bY, 0.4, mats.steelGalv);
  }
  // Roll-up service bay door on south wall
  h.box(g, 4.2, 0.22, 3.8, a.x - 1.6, bY - bD / 2 - 0.04, 0.4, mats.steelDark);
  for (let sl = 0; sl < 9; sl++) {
    h.box(g, 3.8, 0.16, 0.28, a.x - 1.6, bY - bD / 2 - 0.1, 0.55 + sl * 0.39, mats.aluminum, false);
  }
  // Personnel door + canopy + clerestory window band
  h.box(g, 1.15, 0.18, 2.25, a.x + 3.2, bY - bD / 2 - 0.04, 0.4, mats.steelDark);
  h.box(g, 2.0, 0.95, 0.12, a.x + 3.2, bY - bD / 2 - 0.48, 2.8, mats.steelGalv);
  h.box(g, 10.2, 0.18, 0.85, a.x, bY - bD / 2 - 0.04, 4.7, mats.glass);
  h.box(g, 0.18, 7.6, 0.85, a.x + bW / 2 + 0.04, bY, 4.7, mats.glass);

  // Rooftop exhaust vents & HVAC package unit
  h.box(g, 2.6, 1.9, 1.1, a.x + 2.5, bY + 1.2, bH + 0.85, mats.steelGalv);
  h.box(g, 2.68, 0.22, 0.72, a.x + 2.5, bY + 0.28, bH + 1.0, mats.louverDark);
  for (const vx of [-3.2, -1.0]) {
    h.cylV(g, 0.42, 0.48, 0.65, a.x + vx, bY - 1.0, bH + 0.85, mats.steelDark, 14);
    h.cylV(g, 0.18, 0.72, 0.38, a.x + vx, bY - 1.0, bH + 1.48, mats.aluminum, 16);
  }

  // Pipe rack entry stubs exiting west toward CT/rack
  const stubs = [
    { dy: -2.0, z: 2.2, mat: mats.pipeCw, r: 0.26 },
    { dy: -0.6, z: 2.8, mat: mats.pipeFw, r: 0.24 },
    { dy: 0.8, z: 2.2, mat: mats.pipeDark, r: 0.22 },
  ];
  for (const s of stubs) {
    h.cylHX(g, s.r, 1.9, a.x - bW / 2 - 0.85, bY + s.dy, s.z, s.mat, 12);
    h.flange(g, s.r * 1.32, 0.14, a.x - bW / 2 - 1.78, bY + s.dy, s.z, 'x', mats.steelGalv);
    addValveWheel(g, cache, h, a.x - bW / 2 - 0.9, bY + s.dy, s.z, 'x', s.r * 1.15, mats.steelDark, mats.safetyYellow);
  }

  // Bolted vertical steel demin storage tank on north half
  const tY = a.y + 5.1;
  const tR = 2.85;
  const tH = 6.9;
  h.cylV(g, tR + 0.28, tR + 0.35, 0.45, a.x, tY, 0.4, mats.concreteDark, 28);
  h.cylV(g, tR, tR, tH, a.x, tY, 0.85, mats.steelGalv, 28);
  // Horizontal bolted weld rings
  for (let rz = 1.9; rz <= 7.2; rz += 1.35) {
    h.flange(g, tR + 0.09, 0.12, a.x, tY, rz, 'z', mats.steelDark);
  }
  // Conical roof + apex vent nozzle
  h.cylV(g, 0.18, tR + 0.18, 1.55, a.x, tY, 0.85 + tH, mats.steelGalv, 28);
  h.cylV(g, 0.22, 0.22, 0.55, a.x, tY, 0.85 + tH + 1.52, mats.aluminum, 12);
  // Manway hatch & level sight glass & outlet pipe to building
  h.cylHY(g, 0.42, 0.5, a.x - 0.8, tY + tR + 0.05, 1.65, mats.steelDark, 14);
  h.flange(g, 0.5, 0.1, a.x - 0.8, tY + tR + 0.3, 1.65, 'y', mats.steelGalv);
  h.cylV(g, 0.08, 0.08, tH - 0.8, a.x + tR + 0.18, tY, 1.2, mats.frpCyan, 8);
  // Interconnecting supply pipe from tank to RO building
  h.pipe(
    g,
    [
      [a.x + 1.4, tY - tR, 1.6],
      [a.x + 1.4, bY + bD / 2, 1.6],
    ],
    0.22,
    mats.pipeFw,
    8,
    10
  );
  // Top perimeter yellow safety handrail around conical roof edge
  const railSegs = 10;
  for (let i = 0; i < railSegs; i++) {
    const a1 = (i / railSegs) * Math.PI * 2;
    const a2 = ((i + 1) / railSegs) * Math.PI * 2;
    h.railing(
      g,
      a.x + Math.cos(a1) * (tR - 0.05),
      tY + Math.sin(a1) * (tR - 0.05),
      a.x + Math.cos(a2) * (tR - 0.05),
      tY + Math.sin(a2) * (tR - 0.05),
      0.85 + tH,
      1.05,
      mats.safetyYellow
    );
  }
  // External vertical caged ladder on east face of tank (rotY = PI/2 faces East)
  h.ladder(g, a.x + tR + 0.25, tY, 0.4, 0.85 + tH + 0.2, Math.PI / 2, mats.safetyYellow);
}

// ---------------------------------------------------------------------------
// 4. BLACK-START GENSET BANK (60BKA10..60)
// ---------------------------------------------------------------------------
function buildGensetBank(g, a, mats, h, cache) {
  const w = a.sx || 42.0;
  const d = a.sy || 14.0;
  // Concrete equipment pad + perimeter curb
  h.box(g, w, d, 0.55, a.x, a.y, 0, mats.concrete);
  h.box(g, w + 0.3, 0.35, 0.2, a.x, a.y - d / 2, 0.55, mats.concreteDark);
  h.box(g, w + 0.3, 0.35, 0.2, a.x, a.y + d / 2, 0.55, mats.concreteDark);

  const count = 6;
  const spacing = 7.0;
  for (let i = 0; i < count; i++) {
    const gx = a.x - 17.5 + i * spacing;
    const gw = 4.6;
    const gl = 9.8;

    // Belly fuel tank sub-base skid with containment lip
    h.box(g, gw + 0.25, gl + 0.25, 0.72, gx, a.y, 0.55, mats.steelDark);
    // Fuel fill port stub on south end
    h.cylV(g, 0.14, 0.14, 0.3, gx - 1.5, a.y - gl / 2 - 0.15, 0.8, mats.orange, 10);

    // Acoustic yellow containerized enclosure
    h.box(g, gw, gl, 3.65, gx, a.y, 1.27, mats.safetyYellow);
    // Dark structural corner posts & ISO top/bottom rails
    for (const cx of [-gw / 2, gw / 2]) {
      for (const cy of [-gl / 2, gl / 2]) {
        h.box(g, 0.26, 0.26, 3.72, gx + cx, a.y + cy, 1.25, mats.steelDark);
      }
      h.box(g, 0.16, gl, 0.22, gx + cx, a.y, 4.78, mats.steelDark);
      h.box(g, 0.16, gl, 0.22, gx + cx, a.y, 1.27, mats.steelDark);
      // Recessed side service doors (2 per flank)
      for (const dy of [-1.6, 1.6]) {
        h.box(g, 0.12, 1.3, 2.25, gx + cx + (cx > 0 ? 0.03 : -0.03), a.y + dy, 1.55, mats.steelDark, false);
        h.box(g, 0.14, 1.16, 2.1, gx + cx + (cx > 0 ? 0.05 : -0.05), a.y + dy, 1.62, mats.orange, false);
      }
    }

    // North-end intake & radiator louver bank (tilted down toward North)
    h.box(g, gw - 0.6, 0.2, 2.95, gx, a.y + gl / 2 + 0.04, 1.62, mats.louverDark);
    for (let lv = 0; lv < 6; lv++) {
      addOrientBox(g, cache, gw - 0.72, 0.24, 0.08, gx, a.y + gl / 2 + 0.1, 1.9 + lv * 0.43, -0.42, 0, 0, mats.steelDark, false);
    }

    // South-end LV/11 kV breaker cubicle cabinet
    h.box(g, gw - 1.2, 0.85, 2.55, gx, a.y - gl / 2 - 0.35, 1.27, mats.steelGalv);
    h.box(g, gw - 1.6, 0.12, 0.55, gx, a.y - gl / 2 - 0.79, 2.85, mats.louverDark);
    h.box(g, gw - 1.6, 0.12, 0.18, gx, a.y - gl / 2 - 0.79, 3.55, mats.warningRed);
    // Underground cable duct boot
    h.box(g, 0.75, 0.45, 0.72, gx + 0.8, a.y - gl / 2 - 0.35, 0.55, mats.pipeDark);

    // Roof-mounted cylindrical exhaust mufflers on saddle brackets
    for (const mx of [-0.95, 0.95]) {
      h.box(g, 0.7, 0.22, 0.45, gx + mx, a.y - 1.4, 4.92, mats.steelDark);
      h.box(g, 0.7, 0.22, 0.45, gx + mx, a.y + 1.4, 4.92, mats.steelDark);
      h.cylHY(g, 0.42, 3.8, gx + mx, a.y, 5.65, mats.aluminum, 16);
      h.dishedEnd(g, 0.42, 0.28, gx + mx, a.y - 1.9, 5.65, 'y', -1, mats.aluminum);
      h.dishedEnd(g, 0.42, 0.28, gx + mx, a.y + 1.9, 5.65, 'y', 1, mats.aluminum);
      // Vertical rain-capped exhaust stack
      h.cylV(g, 0.18, 0.18, 1.95, gx + mx, a.y + 1.3, 5.95, mats.steelGalv, 12);
      // Hinged rain flapper cap tilted slightly open
      addOrientBox(g, cache, 0.44, 0.44, 0.04, gx + mx, a.y + 1.3, 7.98, 0.32, 0, 0, mats.steelDark, false);
    }

    // Yellow safety bollards flanking south and north ends
    for (const bx of [-gw / 2 - 0.35, gw / 2 + 0.35]) {
      for (const sgn of [-1, 1]) {
        const by = a.y + sgn * (gl / 2 + 1.15);
        h.cylV(g, 0.11, 0.11, 1.05, gx + bx, by, 0.55, mats.safetyYellow, 10);
        h.cylV(g, 0.115, 0.115, 0.14, gx + bx, by, 1.52, mats.steelDark, 10);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 5. 132 kV GIS SWITCHYARD + TRANSMISSION TOWERS (60ABA10/20)
// ---------------------------------------------------------------------------
function buildLatticeTower(g, cache, h, tx, ty, baseZ, height, matSteel, matConc, matIns, matCap) {
  const bW = 2.9; // half-width at base
  const tW = 0.85; // half-width at waist/top
  const waistZ = baseZ + height * 0.62;
  const levels = [
    { z: baseZ + 0.6, hw: bW },
    { z: baseZ + 4.4, hw: bW * 0.78 },
    { z: baseZ + 8.6, hw: bW * 0.56 },
    { z: waistZ, hw: tW * 1.18 },
    { z: baseZ + height * 0.8, hw: tW },
    { z: baseZ + height * 0.91, hw: tW * 0.72 },
  ];

  // Concrete pier footings
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      h.box(g, 1.15, 1.15, 0.65, tx + sx * bW, ty + sy * bW, baseZ, matConc);
    }
  }

  // Tapered 4-corner legs + horizontal rings + X-bracing per tier
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < levels.length - 1; i++) {
    const l0 = levels[i];
    const l1 = levels[i + 1];
    for (let c = 0; c < 4; c++) {
      const [sx, sy] = corners[c];
      const [nx, ny] = corners[(c + 1) % 4];
      const p0 = [tx + sx * l0.hw, ty + sy * l0.hw, l0.z];
      const p1 = [tx + sx * l1.hw, ty + sy * l1.hw, l1.z];
      const q0 = [tx + nx * l0.hw, ty + ny * l0.hw, l0.z];
      const q1 = [tx + nx * l1.hw, ty + ny * l1.hw, l1.z];
      // Main leg angle
      addBeamBetween(g, cache, h.toW, p0, p1, 0.22, 0.22, matSteel);
      // Horizontal tie
      addBeamBetween(g, cache, h.toW, p1, q1, 0.12, 0.12, matSteel);
      // X-bracing on all 4 faces
      addBeamBetween(g, cache, h.toW, p0, q1, 0.09, 0.09, matSteel);
      addBeamBetween(g, cache, h.toW, q0, p1, 0.09, 0.09, matSteel);
    }
  }

  // Peak OPGW earth-wire mast
  const peakTop = [tx, ty, baseZ + height];
  const topL = levels[levels.length - 1];
  for (const [sx, sy] of corners) {
    addBeamBetween(g, cache, h.toW, [tx + sx * topL.hw, ty + sy * topL.hw, topL.z], peakTop, 0.13, 0.13, matSteel);
  }

  // Double-circuit cross-arms (extending North/South perpendicular to East line)
  const armTips = [];
  for (const arm of [
    { z: baseZ + 14.5, span: 5.6 },
    { z: baseZ + 18.1, span: 4.6 },
  ]) {
    const hwAtZ = tW * 1.1;
    for (const sgn of [-1, 1]) {
      const tipY = ty + sgn * arm.span;
      // Top & bottom chords of triangular truss cross-arm
      addBeamBetween(g, cache, h.toW, [tx - hwAtZ, ty + sgn * hwAtZ, arm.z + 0.85], [tx, tipY, arm.z], 0.14, 0.14, matSteel);
      addBeamBetween(g, cache, h.toW, [tx + hwAtZ, ty + sgn * hwAtZ, arm.z + 0.85], [tx, tipY, arm.z], 0.14, 0.14, matSteel);
      addBeamBetween(g, cache, h.toW, [tx - hwAtZ, ty + sgn * hwAtZ, arm.z - 0.15], [tx, tipY, arm.z], 0.16, 0.16, matSteel);
      addBeamBetween(g, cache, h.toW, [tx + hwAtZ, ty + sgn * hwAtZ, arm.z - 0.15], [tx, tipY, arm.z], 0.16, 0.16, matSteel);
      // Suspension ribbed porcelain insulator string hanging straight down
      addInsulatorString(g, cache, h.toW, [tx, tipY, arm.z], [tx, tipY, arm.z - 1.55], 0.08, 0.2, 6, matIns, matIns, matCap);
      armTips.push([tx, tipY, arm.z - 1.55]);
    }
  }
  return { peak: peakTop, tips: armTips };
}

function buildSwitchyard(g, a, mats, h, cache) {
  const w = a.sx || 42.0;
  const d = a.sy || 34.0;
  // Crushed gravel/concrete pad + perimeter safety curb
  h.box(g, w, d, 0.42, a.x, a.y, 0, mats.concreteDark, false);
  h.box(g, w - 0.8, d - 0.8, 0.08, a.x, a.y, 0.42, mats.asphalt, false);
  h.box(g, w + 0.2, 0.48, 0.35, a.x, a.y - d / 2, 0.42, mats.concrete);
  h.box(g, w + 0.2, 0.48, 0.35, a.x, a.y + d / 2, 0.42, mats.concrete);
  h.box(g, 0.48, d, 0.35, a.x - w / 2, a.y, 0.42, mats.concrete);
  h.box(g, 0.48, d, 0.35, a.x + w / 2, a.y, 0.42, mats.concrete);

  // 4 corner floodlight poles
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const px = a.x + sx * (w / 2 - 1.4);
      const py = a.y + sy * (d / 2 - 1.4);
      h.cylV(g, 0.14, 0.24, 11.2, px, py, 0.42, mats.steelGalv, 10);
      h.box(g, 1.4, 0.45, 0.25, px - sx * 0.4, py - sy * 0.3, 11.5, mats.steelDark);
      h.box(g, 1.1, 0.25, 0.22, px - sx * 0.45, py - sy * 0.35, 11.35, mats.glassGlow, false);
    }
  }

  // Indoor 132 kV GIS Hall (south half of yard: x=42, y=-62)
  const gisX = a.x;
  const gisY = a.y - 6.0;
  const gisW = 32.0;
  const gisD = 12.0;
  const gisH = 7.8;
  h.box(g, gisW, gisD, 0.55, gisX, gisY, 0.42, mats.concrete);
  h.box(g, gisW, gisD, gisH - 0.55, gisX, gisY, 0.97, mats.steelBlue);
  // Vertical corrugated pilasters
  for (let ox = -15; ox <= 15; ox += 5) {
    h.box(g, 0.35, gisD + 0.2, gisH, gisX + ox, gisY, 0.42, mats.steelGalv);
  }
  // Roof parapet & HVAC vents
  h.box(g, gisW + 0.4, gisD + 0.4, 0.48, gisX, gisY, gisH + 0.42, mats.steelGalv);
  h.box(g, gisW - 0.6, gisD - 0.6, 0.2, gisX, gisY, gisH + 0.9, mats.concreteDark);
  for (const vx of [-9, 0, 9]) {
    h.box(g, 3.2, 2.2, 1.2, gisX + vx, gisY - 1.2, gisH + 0.9, mats.steelGalv);
    h.box(g, 3.3, 0.2, 0.7, gisX + vx, gisY - 2.3, gisH + 1.1, mats.louverDark);
  }
  // Roll-up bay door on west end + clerestory windows on south wall
  h.box(g, 0.25, 4.4, 4.4, gisX - gisW / 2 - 0.05, gisY, 0.97, mats.steelDark);
  h.box(g, 28, 0.16, 0.9, gisX, gisY - gisD / 2 - 0.05, 6.2, mats.glass);

  // SF6 Gas-insulated bus-duct exits (North toward TX bays & East toward takeoff gantry)
  const northBays = [gisX - 10.5, gisX - 8.5, gisX - 6.5, gisX + 4.5, gisX + 6.5, gisX + 8.5];
  for (const bx of northBays) {
    // Horizontal aluminum SF6 bus duct from GIS hall wall to outdoor termination
    h.cylHY(g, 0.3, 4.8, bx, gisY + gisD / 2 + 2.4, 4.4, mats.aluminum, 14);
    h.flange(g, 0.42, 0.16, bx, gisY + gisD / 2 + 0.25, 4.4, 'y', mats.steelDark);
    h.flange(g, 0.42, 0.16, bx, gisY + gisD / 2 + 2.8, 4.4, 'y', mats.steelDark);
    // Support steel pedestal + ribbed porcelain SF6-to-air bushing rising vertically
    h.box(g, 0.32, 0.32, 3.9, bx, gisY + gisD / 2 + 4.5, 0.42, mats.steelGalv);
    addInsulatorString(g, cache, h.toW, [bx, gisY + gisD / 2 + 4.5, 4.5], [bx, gisY + gisD / 2 + 4.5, 7.6], 0.14, 0.34, 8, mats.porcelain, mats.porcelain, mats.steelDark);
    // Outdoor live-tank breaker / CT column further north
    h.box(g, 0.28, 0.28, 3.2, bx, a.y + 4.0, 0.42, mats.steelGalv);
    addInsulatorString(g, cache, h.toW, [bx, a.y + 4.0, 3.62], [bx, a.y + 4.0, 6.4], 0.13, 0.28, 6, mats.porcelain, mats.porcelain, mats.steelDark);
  }

  // North lattice steel A-frame HV gantry spanning x = 28..56 at y = a.y + 10 = -46
  const gyN = a.y + 10.0;
  for (const gx of [a.x - 14, a.x, a.x + 14]) {
    h.box(g, 1.3, 1.3, 0.65, gx, gyN - 2.4, 0.42, mats.concrete);
    h.box(g, 1.3, 1.3, 0.65, gx, gyN + 2.4, 0.42, mats.concrete);
    h.truss(g, [gx, gyN - 2.4, 0.9], [gx, gyN, 12.6], 0.72, 0.72, mats.steelGalv);
    h.truss(g, [gx, gyN + 2.4, 0.9], [gx, gyN, 12.6], 0.72, 0.72, mats.steelGalv);
  }
  h.truss(g, [a.x - 14.8, gyN, 11.8], [a.x + 14.8, gyN, 11.8], 1.15, 1.25, mats.steelGalv);
  // Hanging suspension insulator strings + catenary overhead conductors across north bay
  for (const bx of northBays) {
    addInsulatorString(g, cache, h.toW, [bx, gyN, 11.2], [bx, gyN, 9.3], 0.08, 0.22, 6, mats.porcelain, mats.porcelain, mats.steelDark);
    addCatenary(g, h, [bx, gisY + gisD / 2 + 4.5, 7.6], [bx, a.y + 4.0, 6.4], 0.35, 0.06, mats.hvConductor, 8);
    addCatenary(g, h, [bx, a.y + 4.0, 6.4], [bx, gyN, 9.3], 0.45, 0.06, mats.hvConductor, 10);
  }

  // East takeoff A-frame gantry at x = 60.5, y = -66 (aligned with flow line exiting east!)
  const lineY = a.y - 10.0; // -66.0
  const gxE = a.x + 18.5; // 60.5
  for (const sy of [-5.2, 5.2]) {
    h.box(g, 1.2, 1.2, 0.65, gxE - 2.0, lineY + sy, 0.42, mats.concrete);
    h.box(g, 1.2, 1.2, 0.65, gxE + 2.0, lineY + sy, 0.42, mats.concrete);
    h.truss(g, [gxE - 2.0, lineY + sy, 0.9], [gxE, lineY + sy, 13.8], 0.68, 0.68, mats.steelGalv);
    h.truss(g, [gxE + 2.0, lineY + sy, 0.9], [gxE, lineY + sy, 13.8], 0.68, 0.68, mats.steelGalv);
  }
  h.truss(g, [gxE, lineY - 5.6, 13.2], [gxE, lineY + 5.6, 13.2], 1.1, 1.15, mats.steelGalv);

  // SF6 ducts exiting east wall of GIS hall -> porcelain riser bushings
  const eastPhaseYs = [lineY - 3.6, lineY, lineY + 3.6];
  const eastSrcPts = [];
  for (const py of eastPhaseYs) {
    h.cylHX(g, 0.28, 2.2, gisX + gisW / 2 + 1.1, py, 4.6, mats.aluminum, 12);
    h.flange(g, 0.4, 0.14, gisX + gisW / 2 + 0.15, py, 4.6, 'x', mats.steelDark);
    h.box(g, 0.26, 0.26, 4.1, gisX + gisW / 2 + 2.1, py, 0.42, mats.steelGalv);
    addInsulatorString(g, cache, h.toW, [gisX + gisW / 2 + 2.1, py, 4.65], [gisX + gisW / 2 + 2.1, py, 7.6], 0.12, 0.3, 7, mats.porcelain, mats.porcelain, mats.steelDark);
    // Horizontal strain insulator string on east gantry
    addInsulatorString(g, cache, h.toW, [gxE, py, 12.6], [gxE + 1.55, py, 12.6], 0.08, 0.22, 6, mats.porcelain, mats.porcelain, mats.steelDark);
    // Jumper up from GIS bushing to gantry
    addCatenary(g, h, [gisX + gisW / 2 + 2.1, py, 7.6], [gxE, py, 12.6], 0.55, 0.06, mats.hvConductor, 10);
    eastSrcPts.push([gxE + 1.55, py, 12.6]);
  }

  // Lattice 132 kV Transmission Tower 1 (exiting east) + Tower 2 (2nd span toward campus edge)
  const t1 = buildLatticeTower(g, cache, h, 75.0, lineY, 0.0, 22.8, mats.steelGalv, mats.concrete, mats.porcelain, mats.steelDark);
  const t2 = buildLatticeTower(g, cache, h, 115.0, lineY, 0.0, 22.8, mats.steelGalv, mats.concrete, mats.porcelain, mats.steelDark);

  // Dead-end H-frame anchor near campus edge (x = 142.5)
  const edgeX = 142.5;
  for (const sy of [-4.8, 4.8]) {
    h.box(g, 1.3, 1.3, 0.65, edgeX, lineY + sy, 0, mats.concrete);
    h.truss(g, [edgeX, lineY + sy, 0.6], [edgeX, lineY + sy, 16.5], 0.72, 0.72, mats.steelGalv);
  }
  h.truss(g, [edgeX, lineY - 5.2, 13.8], [edgeX, lineY + 5.2, 13.8], 0.9, 1.0, mats.steelGalv);
  h.truss(g, [edgeX, lineY - 4.4, 16.3], [edgeX, lineY + 4.4, 16.3], 0.65, 0.65, mats.steelGalv);

  // Overhead sagging catenary conductors: Gantry -> Tower 1 -> Tower 2 -> Campus Edge
  const mapGantryToT1 = [
    [eastSrcPts[0], t1.tips[0]], // lower south
    [eastSrcPts[1], t1.tips[1]], // lower north
    [eastSrcPts[2], t1.tips[3]], // upper north
  ];
  for (const [p1, p2] of mapGantryToT1) {
    addCatenary(g, h, p1, p2, 0.85, 0.075, mats.hvConductor, 14);
  }
  // Also connect upper south phase jumper on Tower 1
  addCatenary(g, h, eastSrcPts[0], t1.tips[2], 0.95, 0.065, mats.hvConductor, 14);

  // Span 2: Tower 1 -> Tower 2 (all 4 arm tips + peak OPGW shield wire!)
  for (let i = 0; i < 4; i++) {
    addCatenary(g, h, t1.tips[i], t2.tips[i], 2.35, 0.075, mats.hvConductor, 18);
  }
  addCatenary(g, h, t1.peak, t2.peak, 1.4, 0.045, mats.steelGalv, 14);

  // Span 3: Tower 2 -> campus edge dead-end portal
  const edgePts = [
    [edgeX - 1.2, lineY - 4.6, 13.3],
    [edgeX - 1.2, lineY + 4.6, 13.3],
    [edgeX - 1.2, lineY - 3.6, 15.8],
    [edgeX - 1.2, lineY + 3.6, 15.8],
  ];
  for (let i = 0; i < 4; i++) {
    addInsulatorString(g, cache, h.toW, [edgeX, edgePts[i][1], edgePts[i][2]], edgePts[i], 0.07, 0.2, 5, mats.porcelain, mats.porcelain, mats.steelDark);
    addCatenary(g, h, t2.tips[i], edgePts[i], 1.75, 0.075, mats.hvConductor, 16);
  }
  addCatenary(g, h, t2.peak, [edgeX, lineY, 16.6], 1.05, 0.045, mats.steelGalv, 12);
}

// ---------------------------------------------------------------------------
// 6. GRID INTERTIE TRANSFORMERS (60BAT10 / 60BAT20)
// ---------------------------------------------------------------------------
function buildTransformer(g, a, mats, h, cache) {
  const bundW = a.sx || 8.0;
  const bundD = a.sy || 7.0;
  const wallT = 0.34;
  const wallH = 0.95;

  // Oil-containment concrete bund floor & raised curb walls + gravel bed
  h.box(g, bundW, bundD, 0.28, a.x, a.y, 0, mats.concrete);
  h.box(g, bundW - wallT * 2, bundD - wallT * 2, 0.14, a.x, a.y, 0.28, mats.asphalt, false);
  h.box(g, bundW, wallT, wallH, a.x, a.y - bundD / 2 + wallT / 2, 0, mats.concreteDark);
  h.box(g, bundW, wallT, wallH, a.x, a.y + bundD / 2 - wallT / 2, 0, mats.concreteDark);
  h.box(g, wallT, bundD - wallT * 2, wallH, a.x - bundW / 2 + wallT / 2, a.y, 0, mats.concreteDark);
  h.box(g, wallT, bundD - wallT * 2, wallH, a.x + bundW / 2 - wallT / 2, a.y, 0, mats.concreteDark);

  // Tank concrete plinth + welded skid base + main tank
  const tankW = 4.6;
  const tankD = 3.2;
  const tankH = 4.15;
  h.box(g, tankW + 0.5, tankD + 0.5, 0.55, a.x, a.y, 0.28, mats.concrete);
  h.box(g, tankW, tankD, 0.22, a.x, a.y, 0.83, mats.steelDark);
  h.box(g, tankW, tankD, tankH, a.x, a.y, 1.05, mats.generatorNavy);
  // Top cover flange overhang
  h.box(g, tankW + 0.24, tankD + 0.24, 0.2, a.x, a.y, 1.05 + tankH, mats.steelDark);
  // Vertical stiffener ribs around main tank
  for (const rx of [-1.8, -0.6, 0.6, 1.8]) {
    h.box(g, 0.16, tankD + 0.22, tankH - 0.1, a.x + rx, a.y, 1.1, mats.steelDark);
  }

  // Banks of vertical pressed-steel cooling radiator fins on East & West flanks
  for (const sgn of [-1, 1]) {
    const bankX = a.x + sgn * (tankW / 2 + 0.68);
    for (const dy of [-0.88, 0.88]) {
      const bankY = a.y + dy;
      // Top & bottom manifold stub pipes connecting to tank
      h.cylHX(g, 0.14, 0.62, a.x + sgn * (tankW / 2 + 0.25), bankY, 4.45, mats.steelDark, 10);
      h.cylHX(g, 0.14, 0.62, a.x + sgn * (tankW / 2 + 0.25), bankY, 1.65, mats.steelDark, 10);
      // 7 pressed-steel vertical radiator fin plates per bank
      for (let f = -3; f <= 3; f++) {
        h.box(g, 1.05, 0.055, 3.05, bankX, bankY + f * 0.2, 1.5, mats.steel, true);
      }
      // Top & bottom collector headers across fins
      h.box(g, 1.08, 1.38, 0.16, bankX, bankY, 4.45, mats.steelDark);
      h.box(g, 1.08, 1.38, 0.16, bankX, bankY, 1.5, mats.steelDark);
      // Radiator cooling fan beneath bank (subtle horizontal underside detail)
      h.cylV(g, 0.42, 0.42, 0.18, bankX, bankY, 1.25, mats.steelDark, 12);
    }
  }

  // Elevated cylindrical oil conservator tank mounted high along West flank (clear of HV/MV bushings!)
  const cX = a.x - 2.68;
  const cY = a.y + 0.1;
  const cZ = 6.35;
  h.cylHY(g, 0.64, 2.7, cX, cY, cZ, mats.steelGalv, 20);
  h.dishedEnd(g, 0.64, 0.3, cX, cY - 1.35, cZ, 'y', -1, mats.steelGalv);
  h.dishedEnd(g, 0.64, 0.3, cX, cY + 1.35, cZ, 'y', 1, mats.steelGalv);
  h.flange(g, 0.7, 0.1, cX, cY - 0.45, cZ, 'y', mats.steelDark);
  // Angled steel brackets down to tank side/top
  for (const by of [-0.85, 0.85]) {
    addBeamBetween(g, cache, h.toW, [a.x - tankW / 2 + 0.1, cY + by, 5.2], [cX - 0.15, cY + by, cZ - 0.55], 0.13, 0.13, mats.steelDark);
    addBeamBetween(g, cache, h.toW, [a.x - tankW / 2 + 0.1, cY + by, 4.45], [cX + 0.15, cY + by, cZ - 0.55], 0.13, 0.13, mats.steelDark);
  }
  // Curved Buchholz relay oil feed pipe + desiccant breather pipe (clear of radiator fins)
  h.pipe(g, [[cX + 0.48, cY, cZ - 0.4], [a.x - 1.95, cY, 5.75], [a.x - 1.75, cY, 5.38]], 0.1, mats.aluminum, 10, 8);
  h.pipe(g, [[cX, cY + 1.6, cZ], [cX - 0.35, cY + 1.92, cZ - 0.25], [cX - 0.35, cY + 1.92, 2.5]], 0.06, mats.aluminum, 8, 6);
  h.cylV(g, 0.14, 0.14, 0.38, cX - 0.35, cY + 1.92, 2.15, mats.frpCyan, 10);

  // 3 angled ribbed porcelain HV bushings (132 kV) on south side (toward switchyard)
  for (const bx of [-1.45, 0.0, 1.45]) {
    // Turret base
    h.cylV(g, 0.28, 0.32, 0.55, a.x + bx, a.y - 0.95, 5.38, mats.steelDark, 12);
    // Angled HV porcelain bushing + top terminal palm
    const pStart = [a.x + bx, a.y - 0.95, 5.85];
    const pEnd = [a.x + bx, a.y - 1.58, 8.25];
    addInsulatorString(g, cache, h.toW, pStart, pEnd, 0.13, 0.32, 9, mats.porcelain, mats.porcelain, mats.aluminum);
    h.cylV(g, 0.08, 0.08, 0.25, pEnd[0], pEnd[1], pEnd[2], mats.copper, 8);
    // Surge arrester beside each HV bushing
    h.box(g, 0.16, 0.16, 2.1, a.x + bx + 0.36, a.y - 2.35, 0.28, mats.steelGalv);
    addInsulatorString(g, cache, h.toW, [a.x + bx + 0.36, a.y - 2.35, 2.38], [a.x + bx + 0.36, a.y - 2.35, 4.35], 0.08, 0.18, 6, mats.insulator, mats.insulator, mats.steelDark);
  }

  // 3 shorter MV bushings (33 kV) on north side (toward UPS / DC)
  for (const bx of [-1.25, 0.0, 1.25]) {
    h.cylV(g, 0.2, 0.22, 0.35, a.x + bx, a.y + 0.95, 5.38, mats.steelDark, 10);
    addInsulatorString(g, cache, h.toW, [a.x + bx, a.y + 0.95, 5.7], [a.x + bx, a.y + 1.15, 6.95], 0.1, 0.22, 5, mats.porcelain, mats.porcelain, mats.copper);
  }

  // Explosion vent / pressure relief duct with curved gooseneck cap
  h.pipe(
    g,
    [
      [a.x + 1.55, a.y + 0.2, 5.38],
      [a.x + 1.65, a.y + 0.2, 6.6],
      [a.x + 2.15, a.y + 0.2, 7.05],
      [a.x + 2.55, a.y + 0.2, 6.7],
    ],
    0.16,
    mats.steelDark,
    12,
    10
  );

  // Local marshalling kiosk cabinet on SE corner inside bund
  h.box(g, 0.95, 0.52, 1.55, a.x + 1.55, a.y + tankD / 2 + 0.45, 0.85, mats.steelGalv);
  h.box(g, 0.32, 0.06, 0.22, a.x + 1.55, a.y + tankD / 2 + 0.72, 1.9, mats.ledTeal, false);
}

// ---------------------------------------------------------------------------
// 7. DATA CENTER HALLS (70HDA10..40 — air & DLC liquid-cooled)
// ---------------------------------------------------------------------------
function buildDCHall(g, a, mats, h, cache) {
  const isDlc = a.type === 'dc_hall_dlc';
  const w = a.sx || 34.0;
  const d = a.sy || 24.0;
  const wallMat = isDlc ? mats.steelTeal : mats.steelBlue;
  const accentMat = isDlc ? mats.ledTeal : mats.ledBlue;
  const busAMat = mats.bessOrange;
  const busBMat = mats.frpCyan;
  const floorZ = 0.85;
  const wallTopZ = 10.0;
  const wallH = wallTopZ - floorZ;

  // Raised concrete foundation + interior dark raised-floor deck
  h.box(g, w, d, 0.7, a.x, a.y, 0, mats.concrete);
  h.box(g, w - 0.8, d - 0.8, 0.15, a.x, a.y, 0.7, mats.concreteDark, false);

  // Architectural ribbed perimeter walls (keep West wall glazed for clear cutaway & side view!)
  const wallT = 0.72;
  // South & North walls
  h.box(g, w, wallT, wallH, a.x, a.y - d / 2 + wallT / 2, floorZ, wallMat);
  h.box(g, w, wallT, wallH, a.x, a.y + d / 2 - wallT / 2, floorZ, wallMat);
  // East wall
  h.box(g, wallT, d - wallT * 2, wallH, a.x + w / 2 - wallT / 2, a.y, floorZ, wallMat);
  // West wall curtain-wall glazing framed by structural mullions
  h.box(g, 0.28, d - wallT * 2, wallH - 0.8, a.x - w / 2 + 0.36, a.y, floorZ + 0.8, mats.glass, false);
  h.box(g, 0.72, d - wallT * 2, 0.8, a.x - w / 2 + 0.36, a.y, floorZ, mats.concreteDark);

  // Structural architectural pilasters along all exterior faces
  for (let ox = -16.5; ox <= 16.5; ox += 5.5) {
    h.box(g, 0.55, 0.92, wallH + 0.1, a.x + ox, a.y - d / 2 + 0.25, floorZ, mats.steelGalv);
    h.box(g, 0.55, 0.92, wallH + 0.1, a.x + ox, a.y + d / 2 - 0.25, floorZ, mats.steelGalv);
  }
  for (let oy = -11.5; oy <= 11.5; oy += 5.75) {
    h.box(g, 0.92, 0.55, wallH + 0.1, a.x + w / 2 - 0.25, a.y + oy, floorZ, mats.steelGalv);
    h.box(g, 0.72, 0.45, wallH + 0.1, a.x - w / 2 + 0.36, a.y + oy, floorZ, mats.steelDark);
  }
  // Architectural horizontal accent band near roofline
  h.box(g, w + 0.18, 0.18, 0.36, a.x, a.y - d / 2 - 0.04, wallTopZ - 0.9, accentMat, false);
  h.box(g, w + 0.18, 0.18, 0.36, a.x, a.y + d / 2 + 0.04, wallTopZ - 0.9, accentMat, false);

  // Dark glass entry vestibule facing the central DC courtyard (y = +9)
  const vSgn = a.y < 9 ? 1 : -1;
  const vY = a.y + vSgn * (d / 2 + 0.55);
  const vX = a.x - 10.5;
  h.box(g, 6.2, 1.35, 0.35, vX, vY, 0, mats.concrete);
  h.box(g, 5.8, 1.15, 3.8, vX, vY, 0.35, mats.glass, false);
  h.box(g, 6.5, 1.65, 0.28, vX, vY, 4.15, mats.steelDark);
  for (const mx of [-2.85, -0.95, 0.95, 2.85]) {
    h.box(g, 0.14, 1.2, 3.8, vX + mx, vY, 0.35, mats.steelDark);
  }
  h.box(g, 3.6, 0.12, 0.18, vX, vY + vSgn * 0.65, 3.9, mats.glassGlow, false);

  // INTERIOR: 5 server rack rows with dark cabinets, perforated doors, LEDs, glass containment, A/B busways
  const rowLen = isDlc ? 21.4 : 25.0;
  const rowCx = isDlc ? a.x + 2.6 : a.x + 0.8;
  const baysPerRow = 8;
  const bayW = rowLen / baysPerRow - 0.14;
  const cabGeo = new THREE.BoxGeometry(bayW, 4.35, 1.72);
  const doorGeo = new THREE.BoxGeometry(bayW - 0.24, 3.85, 0.06);
  const ledGeo = new THREE.BoxGeometry(0.1, 3.4, 0.08);
  const tapGeo = new THREE.BoxGeometry(0.55, 0.45, 0.42);

  for (let ri = 0; ri < 5; ri++) {
    const ry = a.y - 8.0 + ri * 4.0;
    // Subtle raised-floor perforated cooling grille strip in front of each rack row
    h.box(g, rowLen + 0.6, 1.15, 0.04, rowCx, ry - 1.45, floorZ + 0.01, mats.grating, false);

    // Dual A/B overhead color-coded busways above rack row
    h.box(g, rowLen + 0.8, 0.24, 0.26, rowCx, ry - 0.48, 6.05, busAMat);
    h.box(g, rowLen + 0.8, 0.24, 0.26, rowCx, ry + 0.48, 6.05, busBMat);

    // Hanger rods supporting overhead busways
    for (let hx = -rowLen / 2 + 1.5; hx <= rowLen / 2 - 1.0; hx += 6.5) {
      h.cylV(g, 0.03, 0.03, 3.7, rowCx + hx, ry - 0.48, 6.3, mats.steelGalv, 6);
      h.cylV(g, 0.03, 0.03, 3.7, rowCx + hx, ry + 0.48, 6.3, mats.steelGalv, 6);
    }

    // Distinct server rack bay cabinets
    for (let bi = 0; bi < baysPerRow; bi++) {
      const bx = rowCx - rowLen / 2 + (bi + 0.5) * (rowLen / baysPerRow);
      const cab = new THREE.Mesh(cabGeo, mats.rackDark);
      cab.position.set(bx, floorZ + 2.175, -ry);
      cab.castShadow = true;
      cab.receiveShadow = true;
      g.add(cab);

      // Perforated front & back doors + subtle vertical LED strips
      const doorF = new THREE.Mesh(doorGeo, mats.louverDark);
      doorF.position.set(bx, floorZ + 2.18, -(ry - 0.89));
      g.add(doorF);
      const doorB = new THREE.Mesh(doorGeo, mats.louverDark);
      doorB.position.set(bx, floorZ + 2.18, -(ry + 0.89));
      g.add(doorB);
      const ledMat = (bi + ri) % 4 === 0 ? (isDlc ? mats.ledBlue : mats.ledTeal) : accentMat;
      const ledL = new THREE.Mesh(ledGeo, ledMat);
      ledL.position.set(bx - bayW * 0.36, floorZ + 2.2, -(ry - 0.92));
      g.add(ledL);
      const ledR = new THREE.Mesh(ledGeo, accentMat);
      ledR.position.set(bx + bayW * 0.36, floorZ + 2.2, -(ry - 0.92));
      g.add(ledR);
      const ledBN = new THREE.Mesh(ledGeo, ledMat);
      ledBN.position.set(bx + bayW * 0.36, floorZ + 2.2, -(ry + 0.92));
      g.add(ledBN);

      // Busway tap-off boxes every other cabinet
      if (bi % 2 === 0) {
        const tapA = new THREE.Mesh(tapGeo, mats.steelDark);
        tapA.position.set(bx, 5.75, -(ry - 0.48));
        g.add(tapA);
        const tapB = new THREE.Mesh(tapGeo, mats.steelDark);
        tapB.position.set(bx, 5.75, -(ry + 0.48));
        g.add(tapB);
        // Short power drop whip to rack top
        h.cylV(g, 0.04, 0.04, 0.55, bx, ry - 0.48, floorZ + 4.35, busAMat, 6);
        h.cylV(g, 0.04, 0.04, 0.55, bx, ry + 0.48, floorZ + 4.35, busBMat, 6);
      }
    }

    // Hot/cold aisle containment glass end-doors + skylight roof panels
    if (ri < 4) {
      const aisleY = ry + 2.0;
      for (const endX of [rowCx - rowLen / 2 - 0.06, rowCx + rowLen / 2 + 0.06]) {
        h.box(g, 0.1, 2.28, 4.35, endX, aisleY, floorZ, mats.glass, false);
        h.box(g, 0.16, 0.14, 4.45, endX, aisleY - 1.12, floorZ, mats.steelDark);
        h.box(g, 0.16, 0.14, 4.45, endX, aisleY + 1.12, floorZ, mats.steelDark);
        h.box(g, 0.18, 2.4, 0.2, endX, aisleY, floorZ + 4.35, mats.steelDark);
      }
      // Alternating cold-aisle translucent containment roof cap
      if (ri % 2 === 0) {
        h.box(g, rowLen, 2.28, 0.08, rowCx, aisleY, floorZ + 4.38, mats.glass, false);
      }
    }
  }

  // Perpendicular overhead cable ladder trays at east & west ends
  for (const tx of [rowCx - rowLen / 2 - 1.2, rowCx + rowLen / 2 + 1.2]) {
    h.box(g, 1.0, 19.5, 0.16, tx, a.y, 7.2, mats.cableTray, false);
  }

  // West wall gallery: CDUs + stainless supply/return manifolds (DLC H3/H4) OR CRAH units (Air H1/H2)
  if (isDlc) {
    const cduX = a.x - 14.0;
    const hdrX = a.x - 11.4;
    // Full-length stainless steel supply (CW blue) & return (warm orange) manifold headers
    h.cylHY(g, 0.26, 18.8, hdrX - 0.36, a.y, 5.55, mats.aluminum, 14);
    h.cylHY(g, 0.26, 18.8, hdrX + 0.36, a.y, 6.25, mats.aluminum, 14);
    // Color-coded thermal insulation bands along headers
    for (let by = -8; by <= 8; by += 4) {
      h.flange(g, 0.31, 0.42, hdrX - 0.36, a.y + by, 5.55, 'y', mats.pipeCw);
      h.flange(g, 0.31, 0.42, hdrX + 0.36, a.y + by, 6.25, 'y', mats.orange);
    }
    for (let ri = 0; ri < 5; ri++) {
      const ry = a.y - 8.0 + ri * 4.0;
      // Realistic CDU cabinet
      h.box(g, 2.6, 2.35, 3.8, cduX, ry, floorZ, mats.steelGalv);
      h.box(g, 0.12, 1.5, 2.1, cduX + 1.32, ry, floorZ + 1.1, mats.rackDark, false);
      h.box(g, 0.08, 0.72, 0.46, cduX + 1.36, ry, floorZ + 2.45, mats.ledTeal, false);
      h.box(g, 2.68, 2.42, 0.18, cduX, ry, floorZ + 3.8, mats.steelTeal);
      // Stainless supply & return risers from CDU up to manifold headers + valve wheels
      h.pipe(g, [[cduX + 0.6, ry - 0.45, floorZ + 3.95], [cduX + 0.6, ry - 0.45, 5.55], [hdrX - 0.36, ry - 0.45, 5.55]], 0.15, mats.pipeCw, 10, 8);
      h.pipe(g, [[cduX + 0.6, ry + 0.45, floorZ + 3.95], [cduX + 0.6, ry + 0.45, 6.25], [hdrX + 0.36, ry + 0.45, 6.25]], 0.15, mats.orange, 10, 8);
      addValveWheel(g, cache, h, hdrX - 0.36, ry - 0.45, 5.55, 'y', 0.28, mats.steelDark, mats.pipeCw);
      addValveWheel(g, cache, h, hdrX + 0.36, ry + 0.45, 6.25, 'y', 0.28, mats.steelDark, mats.orange);
      // Overhead branch supply/return stubs feeding rack row manifold
      h.cylHX(g, 0.13, 3.2, hdrX + 1.8, ry - 0.32, 5.55, mats.pipeCw, 10);
      h.cylHX(g, 0.13, 3.2, hdrX + 1.8, ry + 0.32, 6.25, mats.orange, 10);
    }
  } else {
    // Air-cooled halls (H1/H2): 5 perimeter CRAH fan-wall units along west gallery
    const crahX = a.x - 14.3;
    for (let ri = 0; ri < 5; ri++) {
      const ry = a.y - 8.0 + ri * 4.0;
      h.box(g, 2.2, 2.9, 4.2, crahX, ry, floorZ, mats.steelGalv);
      h.box(g, 0.14, 2.4, 2.2, crahX + 1.12, ry, floorZ + 1.6, mats.louverDark, false);
      h.box(g, 2.28, 2.98, 0.22, crahX, ry, floorZ + 4.2, mats.steelBlue);
    }
  }

  // Removable cutaway roof registered via helpers.registerRoof!
  const roofGrp = new THREE.Group();
  h.box(roofGrp, w + 0.2, d + 0.2, 0.55, a.x, a.y, wallTopZ, mats.concrete);
  // Raised architectural parapet walls + coping cap
  h.box(roofGrp, w + 0.35, 0.52, 0.72, a.x, a.y - d / 2 + 0.16, wallTopZ + 0.55, wallMat);
  h.box(roofGrp, w + 0.35, 0.52, 0.72, a.x, a.y + d / 2 - 0.16, wallTopZ + 0.55, wallMat);
  h.box(roofGrp, 0.52, d, 0.72, a.x - w / 2 + 0.16, a.y, wallTopZ + 0.55, wallMat);
  h.box(roofGrp, 0.52, d, 0.72, a.x + w / 2 - 0.16, a.y, wallTopZ + 0.55, wallMat);
  h.box(roofGrp, w + 0.5, 0.68, 0.14, a.x, a.y - d / 2 + 0.16, wallTopZ + 1.27, mats.steelGalv);
  h.box(roofGrp, w + 0.5, 0.68, 0.14, a.x, a.y + d / 2 - 0.16, wallTopZ + 1.27, mats.steelGalv);
  h.box(roofGrp, 0.68, d + 0.1, 0.14, a.x - w / 2 + 0.16, a.y, wallTopZ + 1.27, mats.steelGalv);
  h.box(roofGrp, 0.68, d + 0.1, 0.14, a.x + w / 2 - 0.16, a.y, wallTopZ + 1.27, mats.steelGalv);

  // 4 detailed rooftop mechanical penthouses / dry-cooler fan banks (with spinning fans!)
  for (let ci = 0; ci < 4; ci++) {
    const px = a.x - 10.5 + ci * 7.0;
    const pz = wallTopZ + 0.55;
    h.box(roofGrp, 4.8, 15.6, 1.95, px, a.y, pz, mats.steelGalv);
    h.box(roofGrp, 4.94, 14.8, 1.25, px, a.y, pz + 0.35, mats.louverDark);
    h.box(roofGrp, 5.05, 15.8, 0.25, px, a.y, pz + 1.95, isDlc ? mats.steelTeal : mats.steelBlue);
    // 3 spinning axial fans per rooftop dry-cooler bank
    for (let fi = -1; fi <= 1; fi++) {
      const fy = a.y + fi * 4.6;
      h.cylV(roofGrp, 1.65, 1.72, 0.58, px, fy, pz + 2.2, mats.steelDark, 18);
      h.cylV(roofGrp, 1.52, 1.52, 0.08, px, fy, pz + 2.2, mats.louverDark, 16);
      buildFanRotor(roofGrp, cache, h.toW, h, px, fy, pz + 2.55, 1.44, 5, 5.6 + ((ci + fi + 2) % 3) * 0.45, mats.steelDark, mats.aluminum, mats.steelGalv);
    }
  }

  g.add(roofGrp);
  h.registerRoof(roofGrp);
}

// ---------------------------------------------------------------------------
// 8. 2N UPS & Li-ion BESS VAULTS (70UPS10/20)
// ---------------------------------------------------------------------------
function buildUpsVault(g, a, mats, h, cache) {
  const w = a.sx || 12.0;
  const d = a.sy || 22.0;

  // Concrete equipment pad + raised safety curb
  h.box(g, w, d, 0.55, a.x, a.y, 0, mats.concrete);
  h.box(g, w + 0.2, d + 0.2, 0.14, a.x, a.y, 0.55, mats.concreteDark);

  // 2 stacked tiers x 3 modular containerized BESS / static UPS enclosures
  const bays = 3;
  const modD = (d - 2.4) / bays;
  const modW = w - 1.4;
  const tiers = [
    { z: 0.69, h: 3.45 },
    { z: 4.34, h: 3.45 },
  ];

  // Structural corner steel racks separating tiers
  for (const ty of [-d / 2 + 0.8, d / 2 - 0.8]) {
    for (const tx of [-modW / 2 - 0.1, modW / 2 + 0.1]) {
      h.box(g, 0.26, 0.26, 7.3, a.x + tx, a.y + ty, 0.69, mats.steelDark);
    }
  }

  for (const tier of tiers) {
    // Inter-tier steel deck frame
    h.box(g, modW + 0.4, d - 1.2, 0.2, a.x, a.y, tier.z - 0.2, mats.steelDark);
    for (let bi = 0; bi < bays; bi++) {
      const by = a.y - (d - 2.4) / 2 + (bi + 0.5) * modD;
      const mD = modD - 0.42;
      h.box(g, modW, mD, tier.h, a.x, by, tier.z, mats.bessOrange);
      // Dark steel container frame edges
      h.box(g, modW + 0.12, mD + 0.12, 0.18, a.x, by, tier.z + tier.h - 0.18, mats.steelDark);
      h.box(g, modW + 0.12, mD + 0.12, 0.18, a.x, by, tier.z, mats.steelDark);
      // HV safety striping band
      h.box(g, modW + 0.18, mD + 0.14, 0.32, a.x, by, tier.z + tier.h - 0.65, mats.safetyYellow, false);
      // Warning beacon red accent strip
      h.box(g, modW + 0.2, 1.4, 0.16, a.x, by, tier.z + tier.h - 0.32, mats.warningRed, false);
      // West-side HVAC louver pack + service door panels
      h.box(g, 0.18, mD * 0.48, tier.h - 1.15, a.x - modW / 2 - 0.06, by - mD * 0.2, tier.z + 0.45, mats.louverDark);
      h.box(g, 0.16, 1.35, tier.h - 1.15, a.x - modW / 2 - 0.05, by + mD * 0.28, tier.z + 0.45, mats.steelDark, false);
      // East-side HVAC louver pack
      h.box(g, 0.18, mD * 0.52, tier.h - 1.15, a.x + modW / 2 + 0.06, by, tier.z + 0.45, mats.louverDark);
    }
  }

  // Roof exhaust dampers, deflagration vent panels & beacon strobes
  for (let bi = 0; bi < bays; bi++) {
    const by = a.y - (d - 2.4) / 2 + (bi + 0.5) * modD;
    h.box(g, 3.6, 2.2, 0.42, a.x - 1.8, by, 7.82, mats.steelGalv);
    h.box(g, 3.2, 1.8, 0.14, a.x - 1.8, by, 8.24, mats.louverDark, false);
    h.box(g, 2.2, 2.8, 0.35, a.x + 2.4, by, 7.82, mats.steelGalv);
    const beacon = h.cylV(g, 0.16, 0.18, 0.34, a.x - 4.6, by, 7.82, mats.warningRed, 10);
    beacon.userData.isBeacon = true;
  }

  // East-side cable-bridge riser stubs connecting toward DC halls (staying inside alley!)
  for (const ry of [a.y - 6.0, a.y + 6.0]) {
    h.box(g, 0.55, 1.35, 6.2, a.x + modW / 2 + 0.32, ry, 0.55, mats.cableTray);
    h.box(g, 1.1, 1.35, 0.38, a.x + modW / 2 + 0.65, ry, 6.0, mats.cableTray);
    h.box(g, 0.18, 1.15, 0.16, a.x + modW / 2 + 1.15, ry, 6.1, mats.busbar, false);
  }
}

// ---------------------------------------------------------------------------
// 9. CHILLER & ADIABATIC DRY-COOLER YARD (70KCH10..60)
// ---------------------------------------------------------------------------
function buildChillerYard(g, a, mats, h, cache) {
  const w = a.sx || 64.0;
  const d = a.sy || 18.0;

  // Concrete equipment pad + curb
  h.box(g, w, d, 0.6, a.x, a.y, 0, mats.concrete);
  h.box(g, w + 0.2, 0.35, 0.18, a.x, a.y - d / 2, 0.6, mats.concreteDark);
  h.box(g, w + 0.2, 0.35, 0.18, a.x, a.y + d / 2, 0.6, mats.concreteDark);

  // Common insulated chilled-water supply & return headers along south face
  const hdrY = a.y - d / 2 + 1.35;
  h.cylHX(g, 0.34, w - 3.6, a.x, hdrY, 1.85, mats.pipeCw, 14);
  h.cylHX(g, 0.34, w - 3.6, a.x, hdrY, 2.78, mats.steelTeal, 14);
  for (let hx = a.x - w / 2 + 3.0; hx <= a.x + w / 2 - 3.0; hx += 10.6) {
    h.box(g, 0.28, 0.65, 1.25, hx, hdrY, 0.6, mats.steelDark);
  }

  const count = 6;
  const spacing = 10.6;
  for (let i = 0; i < count; i++) {
    const cx = a.x - 26.5 + i * spacing;
    const sw = 7.8;
    const sl = 11.8;
    const cy = a.y + 0.85;

    // Steel structural skid frame
    h.box(g, sw, sl, 0.48, cx, cy, 0.6, mats.steelDark);
    for (const fx of [-sw / 2 + 0.25, sw / 2 - 0.25]) {
      for (const fy of [-sl / 2 + 0.25, sl / 2 - 0.25]) {
        h.box(g, 0.3, 0.3, 4.95, cx + fx, cy + fy, 1.08, mats.steelGalv);
      }
    }

    // Twin horizontal compressor / evaporator drums underneath V-bank coils
    for (const dx of [-1.65, 1.65]) {
      h.cylHY(g, 0.78, 8.6, cx + dx, cy, 2.05, mats.steelBlue, 18);
      h.dishedEnd(g, 0.78, 0.4, cx + dx, cy - 4.3, 2.05, 'y', -1, mats.steelBlue);
      h.dishedEnd(g, 0.78, 0.4, cx + dx, cy + 4.3, 2.05, 'y', 1, mats.steelBlue);
      h.flange(g, 0.85, 0.14, cx + dx, cy - 3.85, 2.05, 'y', mats.steelDark);
    }

    // V-bank angled louver condenser coils along East & West flanks (tilted inward!)
    for (const sgn of [-1, 1]) {
      addOrientBox(g, cache, 0.22, sl - 0.9, 3.15, cx + sgn * 2.55, cy, 4.45, 0, 0, -sgn * 0.36, mats.louverDark, true);
      // Coil frame end-caps & aluminum tube sheets
      addOrientBox(g, cache, 0.26, 0.32, 3.2, cx + sgn * 2.55, cy - sl / 2 + 0.42, 4.45, 0, 0, -sgn * 0.36, mats.aluminum, false);
      addOrientBox(g, cache, 0.26, 0.32, 3.2, cx + sgn * 2.55, cy + sl / 2 - 0.42, 4.45, 0, 0, -sgn * 0.36, mats.aluminum, false);
    }
    // Adiabatic wet-pad mist header frame across bottom of V-banks
    h.box(g, sw - 0.3, sl - 0.5, 0.22, cx, cy, 5.95, mats.steelGalv);
    h.box(g, sw - 0.2, sl - 0.4, 0.2, cx, cy, 2.95, mats.steelDark);

    // Triple spinning top condenser fans per skid (18 spinning fans total!)
    for (const fyOff of [-3.6, 0.0, 3.6]) {
      h.cylV(g, 1.56, 1.65, 0.72, cx, cy + fyOff, 6.17, mats.steelTeal, 18);
      h.cylV(g, 1.44, 1.44, 0.08, cx, cy + fyOff, 6.17, mats.louverDark, 14);
      buildFanRotor(g, cache, h.toW, h, cx, cy + fyOff, 6.62, 1.38, 6, 5.2 + ((i + Math.abs(fyOff)) % 3) * 0.4, mats.steelDark, mats.aluminum, mats.steelGalv);
    }

    // Flanged tee branches from chilled-water headers into each chiller skid + isolation valves
    h.pipe(g, [[cx - 1.65, hdrY, 1.85], [cx - 1.65, cy - 4.5, 1.85]], 0.22, mats.pipeCw, 8, 8);
    h.pipe(g, [[cx + 1.65, hdrY, 2.78], [cx + 1.65, cy - 4.5, 2.78], [cx + 1.65, cy - 4.5, 2.1]], 0.22, mats.steelTeal, 10, 8);
    addValveWheel(g, cache, h, cx - 1.65, hdrY + 1.05, 1.85, 'y', 0.28, mats.steelDark, mats.pipeCw);
    addValveWheel(g, cache, h, cx + 1.65, hdrY + 1.05, 2.78, 'y', 0.28, mats.steelDark, mats.safetyYellow);

    // Local stainless control panel on south corner
    h.box(g, 1.05, 0.55, 1.65, cx + 2.85, cy - sl / 2 - 0.1, 1.08, mats.steelGalv);
    h.box(g, 0.42, 0.06, 0.3, cx + 2.85, cy - sl / 2 - 0.38, 2.18, mats.ledTeal, false);
    h.box(g, 0.14, 0.08, 0.14, cx + 3.12, cy - sl / 2 - 0.39, 1.75, mats.safetyYellow, false);
  }
}

function mergeStaticByMaterial(rootGrp, skipGroups = new Set()) {
  rootGrp.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(rootGrp.matrixWorld).invert();
  const buckets = new Map();
  const toRemove = [];

  const isInsideSkip = (obj) => {
    let cur = obj;
    while (cur && cur !== rootGrp) {
      if (skipGroups.has(cur)) return true;
      cur = cur.parent;
    }
    return false;
  };

  rootGrp.traverse((obj) => {
    if (!obj.isMesh || !obj.material || Array.isArray(obj.material) || !obj.geometry) return;
    if (obj.userData?.isBeacon || isInsideSkip(obj)) return;
    const key = `${obj.material.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
    if (!buckets.has(key)) {
      buckets.set(key, { mat: obj.material, cast: obj.castShadow, recv: obj.receiveShadow, meshes: [] });
    }
    buckets.get(key).meshes.push(obj);
  });

  const relMat = new THREE.Matrix4();
  for (const b of buckets.values()) {
    if (b.meshes.length < 2) continue;
    const geos = [];
    let valid = true;
    for (const m of b.meshes) {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      if (!g.attributes.position) { valid = false; g.dispose(); break; }
      if (!g.attributes.normal) g.computeVertexNormals();
      // Keep only standard position/normal/uv so mergeGeometries always succeeds
      for (const attrName of Object.keys(g.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
          g.deleteAttribute(attrName);
        }
      }
      if (!g.attributes.uv) {
        const count = g.attributes.position.count;
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      }
      relMat.multiplyMatrices(invRoot, m.matrixWorld);
      g.applyMatrix4(relMat);
      geos.push(g);
    }
    if (!valid || geos.length < 2) {
      geos.forEach((g) => g.dispose());
      continue;
    }
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.recv;
    rootGrp.add(mesh);
    for (const m of b.meshes) toRemove.push(m);
  }

  for (const m of toRemove) {
    m.parent?.remove(m);
  }
}

export function buildYardDCAsset(asset, mats, helpers) {
  if (!asset || !SUPPORTED_TYPES.has(asset.type)) return null;

  const g = new THREE.Group();
  g.name = `asset_${asset.tag}`;
  const cache = makeGeoCache();

  // Track fans & roofs created for this asset so static meshes merge safely around them
  const localFans = new Set();
  const localRoofs = new Set();
  const wrappedHelpers = {
    ...helpers,
    registerFan(grp, speed, axis) {
      if (grp) localFans.add(grp);
      return helpers.registerFan(grp, speed, axis);
    },
    registerRoof(grp) {
      if (grp) localRoofs.add(grp);
      return helpers.registerRoof(grp);
    },
  };

  switch (asset.type) {
    case 'pipe_rack':
      buildPipeRack(g, asset, mats, wrappedHelpers, cache);
      break;
    case 'cooling_tower':
      buildCoolingTower(g, asset, mats, wrappedHelpers, cache);
      break;
    case 'wtp':
      buildWTP(g, asset, mats, wrappedHelpers, cache);
      break;
    case 'genset_bank':
      buildGensetBank(g, asset, mats, wrappedHelpers, cache);
      break;
    case 'switchyard':
      buildSwitchyard(g, asset, mats, wrappedHelpers, cache);
      break;
    case 'transformer':
      buildTransformer(g, asset, mats, wrappedHelpers, cache);
      break;
    case 'dc_hall':
    case 'dc_hall_dlc':
      buildDCHall(g, asset, mats, wrappedHelpers, cache);
      break;
    case 'ups_vault':
      buildUpsVault(g, asset, mats, wrappedHelpers, cache);
      break;
    case 'chiller_yard':
      buildChillerYard(g, asset, mats, wrappedHelpers, cache);
      break;
    default:
      return null;
  }

  const skip = new Set([...localFans, ...localRoofs]);
  mergeStaticByMaterial(g, skip);
  for (const r of localRoofs) {
    mergeStaticByMaterial(r, localFans);
  }

  return g;
}
