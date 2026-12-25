import * as THREE from 'three';

const SUPPORTED_TYPES = new Set([
  'gas_skid',
  'gt',
  'otsg',
  'silo',
  'dome',
  'cfb',
  'baghouse',
  'stack',
]);

const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);

/**
 * Place a diagonal/straight structural member between two site-coordinate points [x, y, z].
 */
function addMember(p, p1, p2, thickX, thickY, mat, toW, cast = true) {
  const v1 = toW(p1[0], p1[1], p1[2]);
  const v2 = toW(p2[0], p2[1], p2[2]);
  const diff = new THREE.Vector3().subVectors(v2, v1);
  const len = diff.length();
  if (len < 0.01) return null;
  const m = new THREE.Mesh(unitBoxGeo, mat);
  m.scale.set(thickX, thickY, len);
  m.position.addVectors(v1, v2).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), diff.normalize());
  m.castShadow = cast;
  m.receiveShadow = true;
  p.add(m);
  return m;
}

/**
 * Structural steel H-column rising vertically from z0 to z1.
 */
function addHColumn(p, lx, ly, z0, z1, size, mat, box, orientY = false) {
  const h = z1 - z0;
  if (h <= 0.05) return;
  const fThick = Math.max(0.06, size * 0.14);
  const wThick = Math.max(0.05, size * 0.11);
  const half = (size - fThick) * 0.5;
  if (!orientY) {
    box(p, size, fThick, h, lx, ly - half, z0, mat);
    box(p, size, fThick, h, lx, ly + half, z0, mat);
    box(p, wThick, size - fThick * 2, h, lx, ly, z0, mat);
  } else {
    box(p, fThick, size, h, lx - half, ly, z0, mat);
    box(p, fThick, size, h, lx + half, ly, z0, mat);
    box(p, size - fThick * 2, wThick, h, lx, ly, z0, mat);
  }
}

/**
 * Flanged bolted ring with circumferential bolt heads.
 */
function addBoltedFlange(p, r, t, lx, ly, lcZ, axis, matFlange, matBolt, flange, toW, boltCount = 10) {
  flange(p, r, t, lx, ly, lcZ, axis, matFlange);
  const ax = String(axis || 'z').toLowerCase();
  const br = r * 0.86;
  const boltGeo = new THREE.CylinderGeometry(Math.max(0.025, r * 0.045), Math.max(0.025, r * 0.045), t + 0.06, 6);
  for (let i = 0; i < boltCount; i++) {
    const ang = (i / boltCount) * Math.PI * 2;
    const bm = new THREE.Mesh(boltGeo, matBolt);
    const c = Math.cos(ang) * br;
    const s = Math.sin(ang) * br;
    if (ax === 'x') {
      bm.rotation.z = Math.PI / 2;
      bm.position.copy(toW(lx, ly + c, lcZ + s));
    } else if (ax === 'y') {
      bm.rotation.x = Math.PI / 2;
      bm.position.copy(toW(lx + c, ly, lcZ + s));
    } else {
      bm.position.copy(toW(lx + c, ly + s, lcZ));
    }
    p.add(bm);
  }
}

/**
 * Industrial gate/globe valve body with rising stem and torus handwheel.
 */
function addValveWheel(p, lx, ly, lcZ, pipeR, stemAxis, mats, toW, flange, cylV, wheelMat = null) {
  const wMat = wheelMat || mats.safetyYellow;
  flange(p, pipeR * 1.48, pipeR * 0.55, lx, ly, lcZ, stemAxis === 'z' ? 'x' : 'z', mats.steelDark);
  const stemLen = Math.max(0.35, pipeR * 2.1);
  if (stemAxis === 'z') {
    cylV(p, pipeR * 0.2, pipeR * 0.2, stemLen, lx, ly, lcZ, mats.steelGalv, 8);
    const wh = new THREE.Mesh(new THREE.TorusGeometry(Math.max(0.2, pipeR * 0.95), 0.035, 8, 16), wMat);
    wh.rotation.x = Math.PI / 2;
    wh.position.copy(toW(lx, ly, lcZ + stemLen));
    p.add(wh);
  } else {
    addMember(p, [lx, ly, lcZ], [lx, ly + stemLen, lcZ], 0.06, 0.06, mats.steelGalv, toW);
    const wh = new THREE.Mesh(new THREE.TorusGeometry(Math.max(0.2, pipeR * 0.95), 0.035, 8, 16), wMat);
    wh.position.copy(toW(lx, ly + stemLen, lcZ));
    p.add(wh);
  }
}

/**
 * Circular segmented railing polygon using helpers.railing.
 */
function addCircularRailing(p, cx, cy, r, zBase, h, segments, mat, railing) {
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    railing(
      p,
      cx + Math.cos(a0) * r,
      cy + Math.sin(a0) * r,
      cx + Math.cos(a1) * r,
      cy + Math.sin(a1) * r,
      zBase,
      h,
      mat
    );
  }
}

/**
 * Tapered rectangular-to-rectangular lofted duct between two site-coord X stations.
 */
function addTaperedDuctX(p, x0, x1, y0, y1, z0Bot, z0Top, z1Bot, z1Top, w0, w1, mat, cast = true) {
  const geo = new THREE.BufferGeometry();
  const hw0 = w0 * 0.5;
  const hw1 = w1 * 0.5;
  // Site (x, y, z) -> Three.js (x, z, -y)
  const v = [
    // station 0 (west): bl, br, tr, tl
    x0, z0Bot, -(y0 - hw0), // 0
    x0, z0Bot, -(y0 + hw0), // 1
    x0, z0Top, -(y0 + hw0), // 2
    x0, z0Top, -(y0 - hw0), // 3
    // station 1 (east): bl, br, tr, tl
    x1, z1Bot, -(y1 - hw1), // 4
    x1, z1Bot, -(y1 + hw1), // 5
    x1, z1Top, -(y1 + hw1), // 6
    x1, z1Top, -(y1 - hw1), // 7
  ];
  const idx = [
    // South (-y -> +Z)
    0, 4, 7, 0, 7, 3,
    // North (+y -> -Z)
    1, 2, 6, 1, 6, 5,
    // Top
    3, 7, 6, 3, 6, 2,
    // Bottom
    0, 1, 5, 0, 5, 4,
    // West end cap
    0, 3, 2, 0, 2, 1,
    // East end cap
    4, 5, 6, 4, 6, 7,
  ];
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = true;
  p.add(m);
  return m;
}

/**
 * Aviation obstruction beacon light fixture tagged userData.isBeacon = true.
 */
function addBeacon(p, lx, ly, lz, r, mats, toW, cylV) {
  cylV(p, 0.06, 0.08, 0.45, lx, ly, lz, mats.steelDark, 8);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mats.warningRed);
  bulb.position.copy(toW(lx, ly, lz + 0.55));
  bulb.userData.isBeacon = true;
  p.add(bulb);
  return bulb;
}

/**
 * Build a rotating industrial fan assembly centered at site coords (lx, ly, lcZ).
 */
function addSpinningFan(p, lx, ly, lcZ, r, bladeCount, mats, toW, registerFan, speed = 5.5) {
  const grp = new THREE.Group();
  grp.position.copy(toW(lx, ly, lcZ));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.25, 0.22, 12), mats.steelDark);
  grp.add(hub);
  for (let i = 0; i < bladeCount; i++) {
    const ang = (i / bladeCount) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.rotation.y = ang;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(r * 0.85, 0.06, r * 0.22), mats.steelDark);
    blade.position.set(r * 0.5, 0, 0);
    blade.rotation.x = 0.22;
    holder.add(blade);
    grp.add(holder);
  }
  p.add(grp);
  registerFan(grp, speed, 'y');
  return grp;
}

/**
 * 10EKG10/20: Natural Gas Metering, Filter & PRDS Skid
 */
function buildGasSkid(g, a, mats, h) {
  const { toW, box, cylV, cylHX, pipe, flange, dishedEnd } = h;
  const cx = a.x;
  const cy = a.y;

  // Grade apron & raised concrete curb pad
  box(g, 14.6, 10.6, 0.14, cx, cy, 0.0, mats.concreteDark, false);
  box(g, 14.0, 10.0, 0.45, cx, cy, 0.0, mats.concrete, true);
  // Perimeter containment curb
  box(g, 14.0, 0.34, 0.24, cx, cy - 4.83, 0.45, mats.concreteDark);
  box(g, 14.0, 0.34, 0.24, cx, cy + 4.83, 0.45, mats.concreteDark);
  box(g, 0.34, 9.32, 0.24, cx - 6.83, cy, 0.45, mats.concreteDark);
  box(g, 0.34, 9.32, 0.24, cx + 6.83, cy, 0.45, mats.concreteDark);

  // Twin horizontal filter-separators with dished ends & bolted quick-opening closures
  const trainOffsets = [-2.25, 2.25];
  for (const dy of trainOffsets) {
    const vy = cy + dy;
    const vx = cx - 0.85;
    const vz = 2.05;
    const vr = 0.92;
    const vLen = 7.4;

    // Concrete plinths & steel saddle cradles
    for (const sx of [-2.3, 2.1]) {
      box(g, 0.85, 1.9, 0.32, vx + sx, vy, 0.45, mats.concreteDark);
      box(g, 0.48, 1.65, 0.92, vx + sx, vy, 0.77, mats.steelDark);
      box(g, 0.62, 1.85, 0.1, vx + sx, vy, 0.77, mats.steel);
    }

    // Main horizontal drum
    cylHX(g, vr, vLen, vx, vy, vz, mats.orange, 28);
    // Dished ends
    dishedEnd(g, vr, 0.56, vx + vLen * 0.5, vy, vz, 'x', 1, mats.orange);
    dishedEnd(g, vr, 0.48, vx - vLen * 0.5 - 0.14, vy, vz, 'x', -1, mats.steelDark);
    // Bolted quick-opening closure flange (west)
    addBoltedFlange(g, vr + 0.14, 0.22, vx - vLen * 0.5 - 0.03, vy, vz, 'x', mats.steelDark, mats.steelGalv, flange, toW, 12);
    // Hinge davit arm on closure
    box(g, 0.16, 0.45, 0.85, vx - vLen * 0.5 - 0.25, vy - 0.88, vz - 0.2, mats.steelGalv);
    // Girth weld bands
    for (const gx of [-1.2, 1.4]) {
      flange(g, vr + 0.04, 0.09, vx + gx, vy, vz, 'x', mats.steelDark);
    }

    // Bottom condensate sump pot & drain line
    cylV(g, 0.36, 0.36, 0.85, vx + 2.4, vy, 0.7, mats.steelDark, 16);
    dishedEnd(g, 0.36, 0.18, vx + 2.4, vy, 0.7, 'z', -1, mats.steelDark);
    pipe(g, [[vx + 2.4, vy, 0.95], [vx + 2.4, vy + (dy > 0 ? 1.25 : -1.25), 0.75], [vx + 4.4, vy + (dy > 0 ? 1.25 : -1.25), 0.75]], 0.08, mats.pipeDark, 12, 8);

    // Vertical knock-out riser & relief stack
    cylV(g, 0.42, 0.42, 1.9, vx + 1.85, vy, vz + vr * 0.55, mats.pipeGas, 18);
    dishedEnd(g, 0.42, 0.24, vx + 1.85, vy, vz + vr * 0.55 + 1.9, 'z', 1, mats.pipeGas);
    addBoltedFlange(g, 0.52, 0.1, vx + 1.85, vy, vz + vr * 0.55 + 0.35, 'z', mats.steelDark, mats.steelGalv, flange, toW, 8);
    cylV(g, 0.08, 0.08, 1.05, vx + 1.85, vy, vz + vr * 0.55 + 2.08, mats.steelGalv, 10);

    // Inlet feed branch from West manifold into bottom-west elbow
    pipe(g, [[cx - 5.9, vy, 1.55], [cx - 4.7, vy, 1.55], [vx - 2.9, vy, 1.55]], 0.22, mats.pipeGas, 12, 10);
    flange(g, 0.34, 0.1, cx - 5.5, vy, 1.55, 'x', mats.steelDark);
    addValveWheel(g, cx - 5.05, vy, 1.55, 0.22, 'z', mats, toW, flange, cylV, mats.safetyYellow);

    // Outlet metering run from knock-out riser to East header (with PRDS actuator)
    pipe(g, [
      [vx + 1.85, vy, vz + vr * 0.55 + 1.35],
      [vx + 3.6, vy, vz + vr * 0.55 + 1.35],
      [vx + 3.6, vy, 1.95],
      [cx + 4.35, vy, 1.95],
    ], 0.21, mats.pipeGas, 16, 10);
    // PRDS pneumatic globe actuator dome
    cylV(g, 0.32, 0.32, 0.26, cx + 2.8, vy, 2.28, mats.steelRed, 14);
    cylV(g, 0.08, 0.08, 0.36, cx + 2.8, vy, 1.95, mats.steelGalv, 8);
    addValveWheel(g, cx + 3.65, vy, 1.95, 0.21, 'z', mats, toW, flange, cylV, mats.steelRed);
  }

  // West inlet header & supply stub
  pipe(g, [[cx - 5.9, cy - 3.6, 1.55], [cx - 5.9, cy + 3.6, 1.55]], 0.28, mats.pipeGas, 10, 12);
  pipe(g, [[cx - 7.3, cy, 1.55], [cx - 5.9, cy, 1.55]], 0.28, mats.pipeGas, 6, 12);
  addBoltedFlange(g, 0.42, 0.12, cx - 6.95, cy, 1.55, 'x', mats.steelDark, mats.steelGalv, flange, toW, 8);
  for (const sy of [-3.3, 0, 3.3]) {
    cylV(g, 0.09, 0.11, 1.05, cx - 5.9, cy + sy, 0.45, mats.steelDark, 8);
  }

  // East outlet header & GT supply stub
  pipe(g, [[cx + 4.35, cy - 3.0, 1.95], [cx + 4.35, cy + 3.0, 1.95]], 0.28, mats.pipeGas, 10, 12);
  pipe(g, [[cx + 4.35, cy, 1.95], [cx + 7.2, cy, 1.95]], 0.26, mats.pipeGas, 8, 12);
  addBoltedFlange(g, 0.4, 0.12, cx + 6.9, cy, 1.95, 'x', mats.steelDark, mats.steelGalv, flange, toW, 8);
  for (const sy of [-2.4, 2.4]) {
    cylV(g, 0.09, 0.11, 1.45, cx + 4.35, cy + sy, 0.45, mats.steelDark, 8);
  }
  // Cross-tie bypass line between trains
  pipe(g, [[cx - 5.9, cy, 1.55], [cx - 5.9, cy, 2.95], [cx + 4.35, cy, 2.95], [cx + 4.35, cy, 1.95]], 0.14, mats.pipeGas, 14, 8);
  addValveWheel(g, cx - 0.8, cy, 2.95, 0.16, 'z', mats, toW, flange, cylV, mats.safetyYellow);

  // Control & GC analyzer cabinet on concrete plinth
  box(g, 1.8, 1.15, 0.2, cx + 5.65, cy - 3.85, 0.45, mats.concreteDark);
  box(g, 1.55, 0.95, 2.05, cx + 5.65, cy - 3.85, 0.65, mats.steelGalv);
  box(g, 1.78, 1.2, 0.1, cx + 5.65, cy - 3.85, 2.7, mats.steelDark);
  box(g, 1.2, 0.08, 0.55, cx + 5.65, cy - 4.35, 1.85, mats.glassGlow, false);
  box(g, 0.12, 0.12, 0.16, cx + 6.1, cy - 4.1, 2.8, mats.ledTeal, false);
  cylV(g, 0.06, 0.06, 1.1, cx + 4.95, cy - 3.5, 0.65, mats.steelDark, 8);

  // Yellow perimeter safety bollards seated outside the concrete pad
  const bollardCoords = [
    [-7.15, -5.15], [-2.4, -5.15], [2.4, -5.15], [7.15, -5.15],
    [-7.15, 5.15], [-2.4, 5.15], [2.4, 5.15], [7.15, 5.15],
    [-7.15, -1.6], [-7.15, 1.6], [7.15, -1.6], [7.15, 1.6],
  ];
  for (const [bx, by] of bollardCoords) {
    cylV(g, 0.11, 0.11, 1.1, cx + bx, cy + by, 0.0, mats.safetyYellow, 10);
    cylV(g, 0.115, 0.115, 0.16, cx + bx, cy + by, 0.85, mats.steelDark, 10);
    dishedEnd(g, 0.11, 0.07, cx + bx, cy + by, 1.1, 'z', 1, mats.safetyYellow);
  }
}

/**
 * 10MBA10/20: Industrial Gas Turbine Generator (GT-1, GT-2)
 */
function buildGT(g, a, mats, h) {
  const { toW, box, cylV, cylHX, pipe, flange, dishedEnd, railing, ladder, registerFan } = h;
  const cx = a.x;
  const cy = a.y;
  const outerSign = cy < -42 ? -1 : 1;

  // Main concrete equipment foundation slab
  box(g, 18.8, 7.6, 0.55, cx + 0.1, cy, 0.0, mats.concrete);
  box(g, 19.2, 8.0, 0.15, cx + 0.1, cy, 0.0, mats.concreteDark, false);

  // Cold-end generator mounted below elevated intake filter house (West)
  box(g, 5.4, 3.8, 0.55, cx - 5.9, cy, 0.55, mats.concreteDark);
  cylHX(g, 1.62, 4.4, cx - 5.9, cy, 2.55, mats.generatorNavy, 28);
  dishedEnd(g, 1.62, 0.55, cx - 8.1, cy, 2.55, 'x', -1, mats.generatorNavy);
  dishedEnd(g, 1.62, 0.45, cx - 3.7, cy, 2.55, 'x', 1, mats.steelDark);
  // Generator side cooler fins & exciter end bell
  for (let i = 0; i < 6; i++) {
    box(g, 0.14, 3.55, 1.45, cx - 7.5 + i * 0.62, cy, 1.82, mats.steelDark);
  }
  cylHX(g, 0.85, 1.15, cx - 8.65, cy, 2.55, mats.steelBlue, 18);
  // Coupling guard between generator and GT enclosure
  cylHX(g, 0.72, 1.25, cx - 3.15, cy, 2.55, mats.safetyYellow, 18);

  // Elevated multi-stage air intake filter house on braced steel legs
  for (const lx of [-8.4, -3.7]) {
    for (const ly of [-2.85, 2.85]) {
      addHColumn(g, cx + lx, cy + ly, 0.55, 4.65, 0.34, mats.steelDark, box);
    }
  }
  // Portal tie beams under filter house
  box(g, 5.2, 0.28, 0.34, cx - 6.05, cy - 2.85, 4.35, mats.steelDark);
  box(g, 5.2, 0.28, 0.34, cx - 6.05, cy + 2.85, 4.35, mats.steelDark);
  box(g, 0.28, 6.0, 0.34, cx - 8.4, cy, 4.35, mats.steelDark);
  box(g, 0.28, 6.0, 0.34, cx - 3.7, cy, 4.35, mats.steelDark);

  // Filter house casing
  box(g, 5.4, 6.3, 3.85, cx - 6.05, cy, 4.65, mats.steelGalv);
  // Vertical seam stiffeners
  for (const rx of [-8.65, -7.0, -5.1, -3.45]) {
    box(g, 0.14, 6.42, 3.92, cx + rx, cy, 4.62, mats.steelDark);
  }
  // Roof parapet & access hatch
  box(g, 5.6, 6.5, 0.2, cx - 6.05, cy, 8.5, mats.steel);
  box(g, 1.2, 1.2, 0.22, cx - 6.0, cy + 1.2, 8.7, mats.steelDark);

  // West face multi-stage dark louver banks
  for (const row of [0, 1]) {
    for (const col of [-1.7, 0.0, 1.7]) {
      const lz = 5.15 + row * 1.6;
      box(g, 0.22, 1.48, 1.38, cx - 8.78, cy + col, lz, mats.steelDark);
      for (let s = 0; s < 5; s++) {
        const slat = new THREE.Mesh(unitBoxGeo, mats.louverDark);
        slat.scale.set(0.28, 0.05, 1.34);
        slat.rotation.z = 0.45;
        slat.position.copy(toW(cx - 8.85, cy + col, lz + 0.18 + s * 0.24));
        pSafeAdd(g, slat);
      }
    }
  }
  // Sloped weather hood overhanging West louvers
  addTaperedDuctX(g, cx - 10.1, cx - 8.72, cy, cy, 7.65, 7.82, 8.38, 8.58, 6.45, 6.45, mats.steel);
  // Side gusset cheek plates on weather hood
  for (const sy of [-3.12, 3.12]) {
    box(g, 1.2, 0.12, 1.1, cx - 9.35, cy + sy, 7.45, mats.steelDark);
  }

  // Filter-house roof safety railings & caged access ladder
  const rf = 8.7;
  railing(g, cx - 8.75, cy - 3.15, cx - 3.35, cy - 3.15, rf, 1.05, mats.safetyYellow);
  railing(g, cx - 8.75, cy + 3.15, cx - 3.35, cy + 3.15, rf, 1.05, mats.safetyYellow);
  railing(g, cx - 8.75, cy - 3.15, cx - 8.75, cy + 3.15, rf, 1.05, mats.safetyYellow);
  railing(g, cx - 3.35, cy - 3.15, cx - 3.35, cy + 3.15, rf, 1.05, mats.safetyYellow);
  ladder(g, cx - 5.2, cy + outerSign * 3.22, 0.55, 8.75, outerSign > 0 ? Math.PI : 0, mats.steelDark);

  // Intake silencer transition duct (dropping into turbine enclosure compressor)
  addTaperedDuctX(g, cx - 3.4, cx - 0.85, cy, cy, 4.9, 8.1, 4.45, 6.55, 4.2, 3.3, mats.steelGalv);
  flange(g, 0.18, 0.12, cx - 2.15, cy, 6.2, 'x', mats.steelDark);
  box(g, 0.18, 4.35, 3.35, cx - 3.25, cy, 4.82, mats.steelDark);
  box(g, 0.18, 3.65, 2.35, cx - 1.1, cy, 4.5, mats.steelDark);
  // Vertical intake drop plenum into top of turbine enclosure
  box(g, 2.4, 3.2, 1.4, cx - 0.8, cy, 4.25, mats.steelGalv);

  // Acoustic turbine enclosure (orange industrial OEM panels + dark steel structural ribs)
  box(g, 8.6, 5.2, 0.42, cx + 1.5, cy, 0.55, mats.steelDark);
  box(g, 8.5, 4.95, 4.15, cx + 1.5, cy, 0.97, mats.orange);
  // Vertical structural frame pilasters
  for (const px of [-2.65, -0.55, 1.55, 3.65, 5.68]) {
    box(g, 0.18, 5.12, 4.22, cx + px, cy, 0.95, mats.steelDark);
  }
  // Roof fascia trim
  box(g, 8.8, 5.3, 0.24, cx + 1.5, cy, 5.05, mats.steelDark);

  // Recessed acoustic service doors on both sides
  for (const sy of [-1, 1]) {
    const faceY = cy + sy * 2.51;
    for (const dx of [0.45, 4.62]) {
      box(g, 1.45, 0.1, 2.55, cx + dx, faceY, 1.05, mats.steelDark);
      box(g, 1.25, 0.08, 2.35, cx + dx, faceY + sy * 0.02, 1.12, mats.louverDark);
      // Small vision window & push bar
      box(g, 0.36, 0.08, 0.45, cx + dx, faceY + sy * 0.04, 2.45, mats.glassGlow, false);
      box(g, 0.82, 0.06, 0.07, cx + dx, faceY + sy * 0.07, 1.85, mats.safetyYellow);
    }
  }

  // Enclosure roof ventilation fans (spinning)
  for (const fx of [1.5, 4.05]) {
    cylV(g, 0.86, 0.95, 0.65, cx + fx, cy, 5.29, mats.steelDark, 20);
    cylV(g, 0.96, 0.96, 0.1, cx + fx, cy, 5.9, mats.steelGalv, 20);
    addSpinningFan(g, cx + fx, cy, 5.72, 0.78, 4, mats, toW, registerFan, 7.2);
  }

  // Exhaust diffuser cone & flanged expansion bellows mating with OTSG at x = cx + 9.2 (-92.8)
  addTaperedDuctX(g, cx + 5.72, cx + 9.2, cy, cy, 1.35, 4.45, 1.35, 4.95, 3.15, 3.7, mats.boilerLagging);
  // Circumferential stiffener & bellows flange frames
  for (const fx of [6.2, 7.6, 9.15]) {
    const hF = fx < 7 ? 3.45 : 3.88;
    const wF = fx < 7 ? 3.55 : 4.02;
    box(g, 0.18, wF, hF, cx + fx, cy, 1.22, mats.steelDark);
  }
  // Support saddle legs under diffuser cone
  for (const sx of [6.6, 8.4]) {
    for (const sy of [-1.2, 1.2]) {
      addHColumn(g, cx + sx, cy + sy, 0.55, 1.4, 0.24, mats.steelDark, box);
    }
  }

  // Side lube-oil fin-fan cooler skid on outer flank
  const ly = cy + outerSign * 4.55;
  const lx = cx + 1.65;
  box(g, 5.4, 2.75, 0.36, lx, ly, 0.0, mats.concrete);
  // Skid steel legs
  for (const dx of [-2.2, 2.2]) {
    for (const dy of [-1.05, 1.05]) {
      box(g, 0.18, 0.18, 1.85, lx + dx, ly + dy, 0.36, mats.steelDark);
    }
  }
  // Lube-oil reservoir tank below heat exchanger
  cylHX(g, 0.54, 3.6, lx - 0.2, ly, 1.05, mats.steelBlue, 18);
  dishedEnd(g, 0.54, 0.24, lx - 2.0, ly, 1.05, 'x', -1, mats.steelBlue);
  dishedEnd(g, 0.54, 0.24, lx + 1.6, ly, 1.05, 'x', 1, mats.steelBlue);
  // Fin-fan cooler core
  box(g, 4.9, 2.4, 0.65, lx, ly, 2.2, mats.louverDark);
  box(g, 5.05, 2.52, 0.12, lx, ly, 2.2, mats.steelDark);
  box(g, 5.05, 2.52, 0.12, lx, ly, 2.8, mats.steelGalv);
  // Twin top fan shrouds + spinning rotors
  for (const fx of [-1.25, 1.25]) {
    cylV(g, 0.92, 1.0, 0.52, lx + fx, ly, 2.92, mats.steelGalv, 20);
    addSpinningFan(g, lx + fx, ly, 3.3, 0.84, 5, mats, toW, registerFan, 5.2);
  }
  // Interconnecting lube-oil pipes to GT enclosure
  pipe(g, [[lx - 1.1, ly - outerSign * 1.1, 1.35], [lx - 1.1, cy + outerSign * 2.4, 1.35]], 0.12, mats.pipeDark, 8, 8);
  pipe(g, [[lx + 1.1, ly - outerSign * 1.1, 1.35], [lx + 1.1, cy + outerSign * 2.4, 1.35]], 0.12, mats.pipeDark, 8, 8);

  // Fuel-gas drop pipe from grade riser over enclosure flank down into GT fuel module
  const gy = cy - outerSign * 3.3;
  pipe(g, [
    [cx - 1.8, gy, 0.0],
    [cx - 1.8, gy, 5.55],
    [cx - 0.1, gy, 5.55],
    [cx - 0.1, cy - outerSign * 1.8, 5.55],
    [cx - 0.1, cy - outerSign * 1.8, 5.1],
  ], 0.18, mats.pipeGas, 18, 10);
  addBoltedFlange(g, 0.3, 0.1, cx - 1.8, gy, 0.85, 'z', mats.steelDark, mats.steelGalv, flange, toW, 8);
  addValveWheel(g, cx - 1.8, gy, 1.35, 0.18, 'y', mats, toW, flange, cylV, mats.safetyYellow);
}

function pSafeAdd(parent, mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

/**
 * 10HAA10/20: Drumless Once-Through Steam Generator (OTSG-1, OTSG-2)
 */
function buildOTSG(g, a, mats, h) {
  const { toW, box, cylV, cylHX, pipe, flange, dishedEnd, railing, ladder, addPlume } = h;
  const cx = a.x;
  const cy = a.y;
  const outerSign = cy < -42 ? -1 : 1;

  // Main concrete mat foundation
  box(g, 16.8, 10.6, 0.6, cx, cy, 0.0, mats.concrete);
  // Duct support piers extending west to mate cleanly with GT diffuser at cx - 17.8 (-92.8)
  box(g, 1.8, 4.4, 1.35, cx - 15.6, cy, 0.0, mats.concreteDark);
  box(g, 2.0, 5.4, 1.35, cx - 11.4, cy, 0.0, mats.concreteDark);

  // Exhaust transition duct from GT flange (cx - 17.8) into diverter damper box (cx - 12.8)
  addTaperedDuctX(g, cx - 17.8, cx - 14.8, cy, cy, 1.35, 4.95, 1.35, 5.85, 3.7, 4.6, mats.boilerLagging);
  box(g, 0.2, 4.02, 3.88, cx - 17.7, cy, 1.22, mats.steelDark);

  // Bypass diverter tee box (cx - 14.8 .. cx - 10.6)
  box(g, 4.2, 5.2, 5.45, cx - 12.7, cy, 1.35, mats.boilerLagging);
  // Flange stiffeners around diverter box
  for (const dx of [-14.7, -12.7, -10.7]) {
    box(g, 0.22, 5.48, 5.7, cx + dx, cy, 1.22, mats.steelDark);
  }

  // Guillotine bypass damper blade housing & actuator bonnet
  box(g, 0.85, 6.1, 6.15, cx - 10.65, cy, 1.35, mats.steelRed);
  box(g, 0.95, 6.25, 0.25, cx - 10.65, cy, 7.5, mats.steelDark);
  box(g, 1.25, 1.15, 0.95, cx - 10.65, cy + outerSign * 2.1, 7.75, mats.safetyYellow);
  // Actuator vertical jackscrew stem
  cylV(g, 0.09, 0.09, 2.2, cx - 10.65, cy + outerSign * 2.1, 8.7, mats.steelGalv, 8);

  // Angled exhaust transition duct expanding into coil casing west face (cx - 10.3 .. cx - 7.5)
  addTaperedDuctX(g, cx - 10.3, cx - 7.4, cy, cy, 1.35, 6.8, 1.55, 13.6, 5.2, 8.8, mats.boilerLagging);
  // Diagonal side stiffeners
  addMember(g, [cx - 10.1, cy - 2.68, 4.0], [cx - 7.5, cy - 4.45, 7.6], 0.16, 0.16, mats.steelDark, toW);
  addMember(g, [cx - 10.1, cy + 2.68, 4.0], [cx - 7.5, cy + 4.45, 7.6], 0.16, 0.16, mats.steelDark, toW);

  // Tall bypass stack rising off top of diverter box
  cylV(g, 1.02, 1.26, 15.2, cx - 12.7, cy, 6.8, mats.boilerLagging, 24);
  for (const sz of [7.0, 10.6, 14.2, 17.8, 21.6]) {
    flange(g, 1.32 - (sz - 6.8) * 0.015, 0.16, cx - 12.7, cy, sz, 'z', mats.steelDark);
  }
  // Bypass silencer collar near lower section + weather lip
  cylV(g, 1.42, 1.42, 3.2, cx - 12.7, cy, 8.0, mats.steel, 24);
  cylV(g, 1.12, 1.04, 0.45, cx - 12.7, cy, 21.95, mats.steelDark, 24);
  // Duct-burner gas manifold wrapping transition duct
  pipe(g, [
    [cx - 8.6, cy + outerSign * 4.8, 0.6],
    [cx - 8.6, cy + outerSign * 4.8, 3.6],
    [cx - 8.6, cy - outerSign * 4.2, 3.6],
  ], 0.14, mats.pipeGas, 14, 8);

  // Main coil casing support legs (z = 0.6 .. 1.65)
  for (const lx of [-6.8, -2.2, 2.2, 6.8]) {
    for (const ly of [-4.25, 4.25]) {
      addHColumn(g, cx + lx, cy + ly, 0.6, 1.65, 0.36, mats.steelDark, box);
    }
  }
  box(g, 15.2, 9.4, 0.35, cx, cy, 1.45, mats.steelDark);

  // Insulated rectangular coil casing
  box(g, 14.9, 9.0, 12.85, cx, cy, 1.8, mats.boilerLagging);
  // Accent fascia band matching KKS orange theme
  box(g, 15.05, 9.15, 1.15, cx, cy, 12.7, mats.orange);

  // Vertical steel buckstay ribs & horizontal tie-beams
  for (const bx of [-6.8, -4.1, -1.35, 1.35, 4.1, 6.8]) {
    box(g, 0.24, 9.46, 13.0, cx + bx, cy, 1.75, mats.steelDark);
  }
  for (const bz of [4.8, 8.6, 12.4, 14.55]) {
    box(g, 15.25, 9.52, 0.22, cx, cy, bz, mats.steelDark);
  }

  // Horizontal header stub manifolds & blowdown pipes on side
  const sideY = cy + outerSign * 4.85;
  // HP Superheater outlet header (z = 11.4)
  cylHX(g, 0.42, 6.2, cx + 1.8, sideY, 11.4, mats.pipeSteam, 16);
  dishedEnd(g, 0.42, 0.2, cx - 1.3, sideY, 11.4, 'x', -1, mats.pipeSteam);
  dishedEnd(g, 0.42, 0.2, cx + 4.9, sideY, 11.4, 'x', 1, mats.pipeSteam);
  // HP steam riser stub routing toward main pipe rack east
  pipe(g, [[cx + 4.5, sideY, 11.4], [cx + 8.2, sideY, 11.4], [cx + 8.2, cy, 10.6]], 0.34, mats.pipeSteam, 12, 10);
  // Economizer FW inlet header (z = 4.2) & intermediate evaporator header (z = 7.6)
  cylHX(g, 0.34, 5.8, cx + 2.2, sideY, 4.2, mats.pipeFw, 16);
  cylHX(g, 0.36, 5.8, cx - 1.6, sideY, 7.6, mats.pipeSteam, 16);
  for (const dx of [-3.2, -1.6, 0.0, 1.6, 3.2, 4.8]) {
    // Stub connector tubes entering coil casing
    pipe(g, [[cx + dx, cy + outerSign * 4.45, 7.6], [cx + dx, sideY, 7.6]], 0.11, mats.pipeSteam, 4, 8);
    pipe(g, [[cx + dx, cy + outerSign * 4.45, 4.2], [cx + dx, sideY, 4.2]], 0.11, mats.pipeFw, 4, 8);
  }
  // Blowdown flash tank mounted beside East end
  cylV(g, 0.56, 0.56, 2.5, cx + 6.4, sideY + outerSign * 0.45, 1.4, mats.steel, 18);
  dishedEnd(g, 0.56, 0.28, cx + 6.4, sideY + outerSign * 0.45, 3.9, 'z', 1, mats.steel);
  dishedEnd(g, 0.56, 0.28, cx + 6.4, sideY + outerSign * 0.45, 1.4, 'z', -1, mats.steel);
  for (const s of [-0.42, 0.42]) {
    cylV(g, 0.07, 0.07, 0.9, cx + 6.4 + s, sideY + outerSign * 0.45, 0.6, mats.steelDark, 8);
  }
  pipe(g, [[cx + 5.1, sideY, 4.2], [cx + 5.1, sideY + outerSign * 0.45, 3.2], [cx + 6.0, sideY + outerSign * 0.45, 3.2]], 0.1, mats.pipeDark, 10, 8);

  // Inspection manway doors on lower outer flank
  for (const dx of [-3.0, 3.0]) {
    box(g, 1.05, 0.14, 1.65, cx + dx, cy - outerSign * 4.55, 2.5, mats.steelDark);
    box(g, 0.85, 0.12, 1.45, cx + dx, cy - outerSign * 4.6, 2.6, mats.louverDark);
  }

  // Roof deck perimeter railings & access ladder
  const rf = 14.77;
  railing(g, cx - 7.45, cy - 4.5, cx + 7.45, cy - 4.5, rf, 1.1, mats.safetyYellow);
  railing(g, cx - 7.45, cy + 4.5, cx + 7.45, cy + 4.5, rf, 1.1, mats.safetyYellow);
  railing(g, cx - 7.45, cy - 4.5, cx - 7.45, cy + 4.5, rf, 1.1, mats.safetyYellow);
  railing(g, cx + 7.45, cy - 4.5, cx + 7.45, cy + 4.5, rf, 1.1, mats.safetyYellow);
  ladder(g, cx - 5.4, cy - outerSign * 4.75, 0.6, 14.85, outerSign > 0 ? 0 : Math.PI, mats.steelDark);

  // Main exhaust transition hood & stack
  addTaperedDuctX(g, cx + 1.0, cx + 7.2, cy, cy, 14.65, 16.5, 14.65, 16.5, 8.2, 5.2, mats.boilerLagging);
  cylV(g, 1.4, 1.72, 12.8, cx + 4.0, cy, 16.4, mats.boilerLagging, 28);
  for (const sz of [16.5, 19.8, 23.2, 26.6]) {
    const rF = 1.74 - (sz - 16.4) * 0.025;
    flange(g, rF + 0.08, 0.16, cx + 4.0, cy, sz, 'z', mats.steelDark);
  }
  // Warning red band near crown of main stack
  cylV(g, 1.44, 1.48, 1.75, cx + 4.0, cy, 26.8, mats.warningRed, 28);
  cylV(g, 1.48, 1.4, 0.45, cx + 4.0, cy, 28.9, mats.steelDark, 28);

  // CEMS monitoring platform on main stack with grating & yellow railing
  const pz = 22.8;
  const platGeo = new THREE.LatheGeometry([
    new THREE.Vector2(1.52, 0),
    new THREE.Vector2(2.68, 0),
    new THREE.Vector2(2.68, 0.16),
    new THREE.Vector2(1.52, 0.16),
  ], 16);
  const plat = new THREE.Mesh(platGeo, mats.grating);
  plat.position.copy(toW(cx + 4.0, cy, pz));
  pSafeAdd(g, plat);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    addMember(
      g,
      [cx + 4.0 + Math.cos(ang) * 1.56, cy + Math.sin(ang) * 1.56, pz - 1.15],
      [cx + 4.0 + Math.cos(ang) * 2.55, cy + Math.sin(ang) * 2.55, pz],
      0.1,
      0.1,
      mats.steelDark,
      toW
    );
  }
  addCircularRailing(g, cx + 4.0, cy, 2.6, pz + 0.16, 1.1, 12, mats.safetyYellow, railing);
  ladder(g, cx + 4.0 + 1.95, cy, 14.7, pz + 1.1, Math.PI / 2, mats.steelDark);

  // Subtle exhaust plume
  addPlume(cx + 4.0, cy, 29.6, 1.25, a.tag, 'otsg');
}

/**
 * 20HFA10/20: Slip-Formed Concrete Coal Silo & Inclined Truss Belt Conveyor to CFB
 */
function buildSilo(g, a, mats, h) {
  const { toW, box, cylV, dishedEnd, latheV, railing, ladder, truss } = h;
  const cx = a.x;
  const cy = a.y;
  const r = a.r || 6.2;

  // Heavy circular concrete raft foundation
  cylV(g, r + 0.3, r + 0.45, 0.55, cx, cy, 0.0, mats.concreteDark, 32);

  // Open lower column bay showing conical discharge hopper & crusher shadow
  const colR = r - 0.55;
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addHColumn(
      g,
      cx + Math.cos(ang) * colR,
      cy + Math.sin(ang) * colR,
      0.55,
      6.0,
      0.62,
      mats.concreteDark,
      box
    );
  }
  // Conical steel/concrete hopper skirt underneath
  latheV(
    g,
    [
      [1.05, 1.85],
      [1.2, 2.15],
      [5.45, 5.95],
      [5.45, 6.2],
    ],
    cx,
    cy,
    0.0,
    mats.steelDark,
    28
  );
  // Central dark crusher discharge gate house
  box(g, 3.0, 3.0, 1.85, cx, cy, 0.55, mats.steelDark);
  box(g, 2.4, 2.4, 0.55, cx, cy, 2.4, mats.steel);

  // Main slip-formed concrete cylinder (z = 5.9 .. 19.2)
  cylV(g, 5.75, 5.75, 13.3, cx, cy, 5.9, mats.concrete, 32);
  // Horizontal slip-form lift rings
  for (const rz of [6.0, 10.4, 14.8, 19.0]) {
    cylV(g, 5.88, 5.88, 0.28, cx, cy, rz, mats.concreteDark, 32);
  }
  // 12 vertical pilaster ribs rising full height from base raft
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const rib = new THREE.Mesh(unitBoxGeo, mats.concreteDark);
    rib.scale.set(0.42, 13.6, 0.45);
    rib.position.copy(toW(cx + Math.cos(ang) * 5.72, cy + Math.sin(ang) * 5.72, 12.6));
    rib.rotation.y = ang;
    pSafeAdd(g, rib);
  }

  // Overhanging cornice slab & perimeter safety railing
  cylV(g, 6.18, 5.95, 0.55, cx, cy, 19.2, mats.concreteDark, 32);
  addCircularRailing(g, cx, cy, 5.98, 19.75, 1.1, 16, mats.safetyYellow, railing);

  // Upper gallery penthouse headhouse
  box(g, 5.6, 4.4, 2.55, cx, cy, 19.75, mats.steelGalv);
  box(g, 5.9, 4.7, 0.22, cx, cy, 22.3, mats.steelDark);
  // Side dust collector canister & exhaust stub
  cylV(g, 0.65, 0.65, 2.2, cx - 1.8, cy + 2.95, 19.75, mats.steel, 16);
  dishedEnd(g, 0.65, 0.28, cx - 1.8, cy + 2.95, 21.95, 'z', 1, mats.steel);
  // Full-height vertical caged ladder on West face (clears cornice slab)
  ladder(g, cx - 6.32, cy, 0.55, 20.1, -Math.PI / 2, mats.steelDark);
  for (let lz = 6.5; lz <= 18.5; lz += 4.0) {
    box(g, 0.65, 0.14, 0.12, cx - 6.02, cy, lz, mats.steelDark);
  }

  // Inclined truss-framed enclosed belt conveyor spanning cleanly to target CFB west bunker
  const targetX = -98.5;
  const targetY = cy < 33 ? 24.0 : 54.0;
  const dx = targetX - cx;
  const dy = targetY - cy;
  const dist = Math.hypot(dx, dy);
  const ux = dx / dist;
  const uy = dy / dist;
  const nx = -uy;
  const ny = ux;

  const startDist = 5.55;
  const p1 = [cx + ux * startDist, cy + uy * startDist, 8.6];
  const p2 = [targetX, targetY, 17.8];

  // Transfer chute box leaving silo & braced support leg
  box(g, 2.4, 2.4, 2.8, p1[0], p1[1], p1[2] - 2.0, mats.steelDark);
  addHColumn(g, p1[0], p1[1], 0.0, p1[2] - 2.0, 0.36, mats.steelDark, box);

  // Open steel Warren truss conveyor bridge
  truss(g, p1, p2, 2.2, 2.35, mats.steelGalv);

  // Enclosed sheet-metal hood cladding along conveyor (slightly inset to show truss chords!)
  const midX = (p1[0] + p2[0]) * 0.5;
  const midY = (p1[1] + p2[1]) * 0.5;
  const midZ = (p1[2] + p2[2]) * 0.5;
  const spanLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]);
  const dirW = new THREE.Vector3().subVectors(toW(...p2), toW(...p1)).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dirW);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(spanLen, 1.35, 1.55), mats.steelBlue);
  hood.position.copy(toW(midX, midY, midZ + 0.12));
  hood.quaternion.copy(quat);
  pSafeAdd(g, hood);

  // Dark rubber conveyor belt floor strip underneath
  const beltFloor = new THREE.Mesh(new THREE.BoxGeometry(spanLen, 0.25, 2.3), mats.steelDark);
  beltFloor.position.copy(toW(midX, midY, midZ - 1.05));
  beltFloor.quaternion.copy(quat);
  pSafeAdd(g, beltFloor);

  // Intermediate steel A-frame trestle bent at mid-span seated solidly at z = 0
  const bx = midX;
  const by = midY;
  const topZ = midZ - 1.18;
  const topW = 1.15;
  const botW = 2.45;
  const alongSpread = 1.6;
  // Concrete pier pedestals at grade
  for (const sSide of [-1, 1]) {
    const px = bx + nx * sSide * botW;
    const py = by + ny * sSide * botW;
    box(g, 1.1, 1.1, 0.55, px, py, 0.0, mats.concreteDark);
    // Double A-frame battered legs sloping inward to bottom chord of truss
    addMember(g, [px - ux * alongSpread, py - uy * alongSpread, 0.55], [bx + nx * sSide * topW, by + ny * sSide * topW, topZ], 0.24, 0.24, mats.steelDark, toW);
    addMember(g, [px + ux * alongSpread, py + uy * alongSpread, 0.55], [bx + nx * sSide * topW, by + ny * sSide * topW, topZ], 0.24, 0.24, mats.steelDark, toW);
    // Extra concrete pad for longitudinal splay leg
    box(g, 0.9, 0.9, 0.55, px - ux * alongSpread, py - uy * alongSpread, 0.0, mats.concreteDark);
    box(g, 0.9, 0.9, 0.55, px + ux * alongSpread, py + uy * alongSpread, 0.0, mats.concreteDark);
  }
  // Horizontal transverse cap beam & mid-tier girt + X-bracing
  addMember(g, [bx - nx * topW * 1.15, by - ny * topW * 1.15, topZ], [bx + nx * topW * 1.15, by + ny * topW * 1.15, topZ], 0.28, 0.28, mats.steelDark, toW);
  const girtZ = topZ * 0.52;
  const girtW = botW + (topW - botW) * 0.52;
  addMember(g, [bx - nx * girtW, by - ny * girtW, girtZ], [bx + nx * girtW, by + ny * girtW, girtZ], 0.2, 0.2, mats.steelDark, toW);
  addMember(g, [bx - nx * botW, by - ny * botW, 0.8], [bx + nx * girtW, by + ny * girtW, girtZ], 0.14, 0.14, mats.steelDark, toW);
  addMember(g, [bx + nx * botW, by + ny * botW, 0.8], [bx - nx * girtW, by - ny * girtW, girtZ], 0.14, 0.14, mats.steelDark, toW);
  addMember(g, [bx - nx * girtW, by - ny * girtW, girtZ], [bx + nx * topW, by + ny * topW, topZ], 0.14, 0.14, mats.steelDark, toW);
  addMember(g, [bx + nx * girtW, by + ny * girtW, girtZ], [bx - nx * topW, by - ny * topW, topZ], 0.14, 0.14, mats.steelDark, toW);

  // Arrival head-box at CFB west bunker face
  box(g, 2.2, 2.8, 2.8, p2[0] + 0.6, p2[1], p2[2] - 1.6, mats.steelDark);
}

/**
 * 20HFB10: Biomass Pellet Storage Dome with Meridian Ribs & Reclaim Screw House
 */
function buildDome(g, a, mats, h) {
  const { toW, box, cylV, dishedEnd, latheV, railing, ladder, truss } = h;
  const cx = a.x;
  const cy = a.y;
  const r = a.r || 9.5;
  const ringH = 5.0;
  const domeR = r - 0.35; // 9.15

  // Concrete base apron & buttressed ring wall
  cylV(g, r + 0.45, r + 0.55, 0.45, cx, cy, 0.0, mats.concreteDark, 32);
  cylV(g, domeR, domeR, ringH - 0.45, cx, cy, 0.45, mats.concrete, 32);
  // Top tension ring beam
  cylV(g, domeR + 0.32, domeR + 0.32, 0.58, cx, cy, ringH - 0.25, mats.concreteDark, 32);

  // 16 sloped radial concrete buttresses around ring wall
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const buttress = new THREE.Mesh(unitBoxGeo, mats.concreteDark);
    buttress.scale.set(0.95, ringH - 0.2, 0.55);
    buttress.position.copy(toW(cx + Math.cos(ang) * (domeR + 0.25), cy + Math.sin(ang) * (domeR + 0.25), ringH * 0.5));
    buttress.rotation.y = ang;
    pSafeAdd(g, buttress);
  }

  // Truck delivery portal door on West-North flank
  const dAng = Math.PI * 0.85;
  const dxDoor = cx + Math.cos(dAng) * (domeR + 0.15);
  const dyDoor = cy + Math.sin(dAng) * (domeR + 0.15);
  const portal = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.6, 3.8), mats.steelDark);
  portal.position.copy(toW(dxDoor, dyDoor, 2.2));
  portal.rotation.y = dAng;
  pSafeAdd(g, portal);
  const shutter = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.0, 3.1), mats.louverDark);
  shutter.position.copy(toW(dxDoor + Math.cos(dAng) * 0.12, dyDoor + Math.sin(dAng) * 0.12, 2.0));
  shutter.rotation.y = dAng;
  pSafeAdd(g, shutter);

  // Perimeter inspection ring walkway & yellow railing at z = 5.15
  const walkGeo = new THREE.LatheGeometry([
    new THREE.Vector2(domeR + 0.05, 0),
    new THREE.Vector2(domeR + 1.05, 0),
    new THREE.Vector2(domeR + 1.05, 0.16),
    new THREE.Vector2(domeR + 0.05, 0.16),
  ], 24);
  const walk = new THREE.Mesh(walkGeo, mats.grating);
  walk.position.copy(toW(cx, cy, ringH + 0.1));
  pSafeAdd(g, walk);
  addCircularRailing(g, cx, cy, domeR + 0.98, ringH + 0.26, 1.08, 24, mats.safetyYellow, railing);
  ladder(g, cx, cy - (domeR + 1.15), 0.45, ringH + 1.2, 0, mats.steelDark);

  // Segmented geodesic green dome shell (16-sided faceted look via smooth clone? keep shared mat)
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(domeR, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    mats.biomassGreen
  );
  cap.position.copy(toW(cx, cy, ringH));
  pSafeAdd(g, cap);

  // 16 curved meridian ribs hugging the dome exterior
  const ribCount = 16;
  const latSteps = 8;
  for (let i = 0; i < ribCount; i++) {
    const phi = (i / ribCount) * Math.PI * 2;
    const pts = [];
    for (let s = 0; s <= latSteps; s++) {
      const theta = (s / latSteps) * (Math.PI * 0.44); // stop cleanly at cupola base
      const rr = (domeR + 0.09) * Math.cos(theta);
      const zz = ringH + (domeR + 0.09) * Math.sin(theta);
      pts.push([cx + Math.cos(phi) * rr, cy + Math.sin(phi) * rr, zz]);
    }
    const curve = new THREE.CatmullRomCurve3(pts.map((pt) => toW(...pt)));
    const ribMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.11, 6, false), mats.steelGalv);
    pSafeAdd(g, ribMesh);
  }

  // 3 horizontal latitude ring ribs
  for (const theta of [0.28, 0.62, 0.96]) {
    const rr = (domeR + 0.08) * Math.cos(theta);
    const zz = ringH + (domeR + 0.08) * Math.sin(theta);
    const torus = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.095, 6, 32), mats.steelDark);
    torus.rotation.x = Math.PI / 2;
    torus.position.copy(toW(cx, cy, zz));
    pSafeAdd(g, torus);
  }

  // Apex ventilation cupola
  const apexZ = ringH + domeR * Math.sin(Math.PI * 0.43);
  cylV(g, 2.25, 2.35, 1.3, cx, cy, apexZ - 0.1, mats.louverDark, 16);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const mullion = new THREE.Mesh(unitBoxGeo, mats.steelGalv);
    mullion.scale.set(0.14, 1.4, 0.14);
    mullion.position.copy(toW(cx + Math.cos(ang) * 2.3, cy + Math.sin(ang) * 2.3, apexZ + 0.55));
    pSafeAdd(g, mullion);
  }
  cylV(g, 0.15, 2.6, 1.0, cx, cy, apexZ + 1.2, mats.biomassGreen, 16);
  addCircularRailing(g, cx, cy, 2.38, apexZ - 0.05, 0.95, 12, mats.safetyYellow, railing);
  addBeacon(g, cx, cy, apexZ + 2.15, 0.16, mats, toW, cylV);

  // Reclaim screw discharge house connecting toward CFB-2 west bunker (-98.5, 58.6)
  const rhx = cx + 8.8;
  const rhy = cy - 1.9;
  box(g, 5.2, 4.4, 0.45, rhx, rhy, 0.0, mats.concreteDark);
  box(g, 4.8, 4.0, 3.6, rhx, rhy, 0.45, mats.steelGalv);
  box(g, 5.05, 4.25, 0.24, rhx, rhy, 4.05, mats.steelDark);
  box(g, 1.3, 0.12, 2.2, rhx, rhy - 2.04, 0.45, mats.louverDark);

  // Inclined enclosed screw/belt reclaim gallery spanning cleanly to CFB-2
  const p1 = [rhx + 2.2, rhy - 0.2, 3.2];
  const p2 = [-98.5, 58.6, 13.0];
  truss(g, p1, p2, 1.7, 1.8, mats.steelGalv);
  const midX = (p1[0] + p2[0]) * 0.5;
  const midY = (p1[1] + p2[1]) * 0.5;
  const midZ = (p1[2] + p2[2]) * 0.5;
  const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]);
  const dirW = new THREE.Vector3().subVectors(toW(...p2), toW(...p1)).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dirW);
  const enc = new THREE.Mesh(new THREE.BoxGeometry(len, 1.1, 1.25), mats.biomassGreen);
  enc.position.copy(toW(midX, midY, midZ + 0.05));
  enc.quaternion.copy(quat);
  pSafeAdd(g, enc);

  // Support A-frame trestle bent under reclaim gallery at mid-span
  for (const sSide of [-1, 1]) {
    box(g, 0.85, 0.85, 0.45, midX, midY + sSide * 1.55, 0.0, mats.concreteDark);
    addMember(g, [midX, midY + sSide * 1.55, 0.45], [midX, midY + sSide * 0.85, midZ - 0.85], 0.2, 0.2, mats.steelDark, toW);
  }
  addMember(g, [midX, midY - 0.9, midZ - 0.85], [midX, midY + 0.9, midZ - 0.85], 0.22, 0.22, mats.steelDark, toW);
  addMember(g, [midX, midY - 1.25, midZ * 0.45], [midX, midY + 1.25, midZ * 0.45], 0.16, 0.16, mats.steelDark, toW);
  // Arrival chute at CFB-2
  box(g, 1.9, 2.2, 2.4, p2[0] + 0.5, p2[1], p2[2] - 1.4, mats.steelDark);
}

/**
 * 20HAA10/20: Multifuel CFB Boiler with Open Steel Exo-Frame, Cyclone, Loop-Seal & Backpass
 */
function buildCFB(g, a, mats, h) {
  const { toW, box, cylV, cylHX, cylHY, pipe, flange, dishedEnd, latheV, railing, ladder } = h;
  const cx = a.x;
  const cy = a.y;
  const outerSign = cy < 39 ? -1 : 1; // CFB-1 south, CFB-2 north

  // Heavy concrete mat foundation
  box(g, 23.0, 16.6, 0.6, cx, cy, 0.0, mats.concreteDark, false);

  // Open steel exo-frame boiler tower (H-columns, girders, X-bracing, 4 grated platforms)
  const colXs = [-10.0, -3.2, 3.6, 10.2];
  const colYs = [-7.2, 7.2];
  const tiers = [7.5, 14.5, 21.5, 28.0];
  const topZ = 33.4;

  for (const dx of colXs) {
    for (const dy of colYs) {
      addHColumn(g, cx + dx, cy + dy, 0.6, topZ, 0.62, mats.steelDark, box);
    }
  }

  // Horizontal girders & 4 intermediate grated platforms with safety railings
  for (const tz of tiers) {
    // Perimeter beams
    for (const dy of colYs) {
      box(g, 20.6, 0.44, 0.48, cx + 0.1, cy + dy, tz - 0.48, mats.steelDark);
    }
    for (const dx of colXs) {
      box(g, 0.44, 14.8, 0.48, cx + dx, cy, tz - 0.48, mats.steelDark);
    }
    // Outer grated perimeter catwalk ring (leaves open view inside tower!)
    box(g, 21.2, 1.85, 0.14, cx + 0.1, cy - 6.75, tz, mats.grating);
    box(g, 21.2, 1.85, 0.14, cx + 0.1, cy + 6.75, tz, mats.grating);
    box(g, 1.85, 11.7, 0.14, cx - 9.55, cy, tz, mats.grating);
    box(g, 1.85, 11.7, 0.14, cx + 9.75, cy, tz, mats.grating);

    // Yellow safety railings on all 4 exterior sides
    const rz = tz + 0.14;
    railing(g, cx - 10.45, cy - 7.62, cx + 10.65, cy - 7.62, rz, 1.08, mats.safetyYellow);
    railing(g, cx - 10.45, cy + 7.62, cx + 10.65, cy + 7.62, rz, 1.08, mats.safetyYellow);
    railing(g, cx - 10.45, cy - 7.62, cx - 10.45, cy + 7.62, rz, 1.08, mats.safetyYellow);
    railing(g, cx + 10.65, cy - 7.62, cx + 10.65, cy + 7.62, rz, 1.08, mats.safetyYellow);
  }

  // Heavy top boiler-suspension box girders
  for (const dy of colYs) {
    box(g, 21.0, 0.72, 1.05, cx + 0.1, cy + dy, topZ - 0.3, mats.steelDark);
  }
  for (const dx of colXs) {
    box(g, 0.72, 15.2, 1.05, cx + dx, cy, topZ - 0.3, mats.steelDark);
  }
  // Roof grating & perimeter yellow safety railing
  box(g, 21.4, 2.1, 0.16, cx + 0.1, cy - 6.65, topZ + 0.75, mats.grating);
  box(g, 21.4, 2.1, 0.16, cx + 0.1, cy + 6.65, topZ + 0.75, mats.grating);
  railing(g, cx - 10.55, cy - 7.68, cx + 10.75, cy - 7.68, topZ + 0.91, 1.1, mats.safetyYellow);
  railing(g, cx - 10.55, cy + 7.68, cx + 10.75, cy + 7.68, topZ + 0.91, 1.1, mats.safetyYellow);
  railing(g, cx - 10.55, cy - 7.68, cx - 10.55, cy + 7.68, topZ + 0.91, 1.1, mats.safetyYellow);
  railing(g, cx + 10.75, cy - 7.68, cx + 10.75, cy + 7.68, topZ + 0.91, 1.1, mats.safetyYellow);

  // Diagonal X-bracing on outer bays (South & North planes + corner West/East frames)
  const braceZ = [0.6, ...tiers, topZ];
  for (let i = 0; i < braceZ.length - 1; i++) {
    const z0 = braceZ[i];
    const z1 = braceZ[i + 1];
    for (const dy of colYs) {
      for (const [xa, xb] of [[-10.0, -3.2], [3.6, 10.2]]) {
        addMember(g, [cx + xa, cy + dy, z0], [cx + xb, cy + dy, z1], 0.18, 0.18, mats.steel, toW);
        addMember(g, [cx + xb, cy + dy, z0], [cx + xa, cy + dy, z1], 0.18, 0.18, mats.steel, toW);
      }
    }
    // Partial side bracing on West/East end bays (leave duct centers unobstructed!)
    for (const dx of [-10.0, 10.2]) {
      addMember(g, [cx + dx, cy - 7.2, z0], [cx + dx, cy - 4.8, z1], 0.14, 0.14, mats.steel, toW);
      addMember(g, [cx + dx, cy + 7.2, z0], [cx + dx, cy + 4.8, z1], 0.14, 0.14, mats.steel, toW);
    }
  }

  // Full-height caged vertical access ladder
  ladder(g, cx - 9.8, cy + outerSign * 7.75, 0.6, topZ + 0.9, outerSign > 0 ? Math.PI : 0, mats.steelDark);

  // Corrugated refractory-lagged waterwall furnace (West-mid)
  const fcx = cx - 4.0;
  // Tapered bottom hopper & primary windbox plenum
  const hfGeo = new THREE.CylinderGeometry(6.2, 2.5, 3.1, 4);
  hfGeo.rotateY(Math.PI / 4);
  const hopperFurnace = new THREE.Mesh(hfGeo, mats.boilerRefractory);
  hopperFurnace.scale.set(1.02, 1.0, 1.06);
  hopperFurnace.position.copy(toW(fcx, cy, 4.05));
  pSafeAdd(g, hopperFurnace);
  box(g, 9.1, 9.6, 0.45, fcx, cy, 5.25, mats.steelDark);
  // Lower abrasion refractory zone (z = 5.5 .. 12.2)
  box(g, 8.9, 9.4, 6.7, fcx, cy, 5.5, mats.boilerRefractory);
  // Upper corrugated lagged waterwall casing (z = 12.2 .. 31.2)
  box(g, 8.9, 9.4, 19.0, fcx, cy, 12.2, mats.boilerLagging);
  // Red accent identification stripe bands
  box(g, 9.02, 9.52, 2.1, fcx, cy, 26.8, mats.steelRed);
  box(g, 9.02, 9.52, 1.35, fcx, cy, 13.8, mats.steelRed);
  // Horizontal steel buckstay rings wrapping furnace
  for (const bz of [8.2, 12.2, 16.0, 19.8, 23.6, 27.4, 30.8]) {
    box(g, 9.35, 9.88, 0.34, fcx, cy, bz, mats.steelDark);
  }
  // Vertical buckstay tie channels
  for (const vx of [-7.5, -5.2, -2.8, -0.5]) {
    box(g, 0.24, 9.75, 25.4, cx + vx, cy, 5.6, mats.steelDark);
  }

  // Fuel feed chutes into West furnace wall (receiving silo conveyor & biomass reclaim)
  box(g, 2.1, 2.8, 4.6, cx - 9.25, cy, 12.2, mats.steelDark);
  addMember(g, [cx - 9.25, cy, 14.5], [cx - 8.2, cy, 10.6], 1.15, 1.35, mats.steelDark, toW);

  // Cylindrical high-temp cyclone separator (between furnace & backpass)
  const cycX = cx + 3.45;
  const cycR = 2.65;
  // Inlet duct from upper furnace into tangential cyclone entry
  box(g, 3.2, 3.8, 4.8, cx + 1.85, cy, 24.4, mats.boilerRefractory);
  // Main refractory cyclone cylinder
  cylV(g, cycR, cycR, 13.6, cycX, cy, 15.8, mats.boilerRefractory, 28);
  for (const gz of [16.4, 19.8, 23.2, 26.6, 29.0]) {
    flange(g, cycR + 0.14, 0.22, cycX, cy, gz, 'z', mats.steelDark);
  }
  // Vortex finder clean-gas exit & crossover hood to top of backpass
  cylV(g, 1.62, 1.7, 2.8, cycX, cy, 29.4, mats.boilerLagging, 24);
  box(g, 5.6, 3.8, 3.0, cx + 5.9, cy, 29.0, mats.boilerLagging);
  box(g, 5.8, 4.05, 0.22, cx + 5.9, cy, 32.0, mats.steelDark);

  // Conical dipleg, standpipe & U-shaped loop-seal return leg into furnace
  latheV(
    g,
    [
      [0.82, 9.4],
      [0.95, 10.2],
      [cycR, 15.85],
    ],
    cycX,
    cy,
    0.0,
    mats.boilerRefractory,
    24
  );
  cylV(g, 0.82, 0.82, 3.6, cycX, cy, 5.8, mats.boilerRefractory, 20);
  // Fluidized loop-seal box seated on steel legs from concrete mat
  box(g, 3.4, 2.8, 2.85, cx + 2.4, cy, 4.2, mats.boilerRefractory);
  for (const sx of [1.1, 3.7]) {
    for (const sy of [-1.05, 1.05]) {
      addHColumn(g, cx + sx, cy + sy, 0.6, 4.2, 0.26, mats.steelDark, box);
    }
  }
  // Return leg pipe shooting back into lower furnace bed
  pipe(g, [[cx + 1.5, cy, 5.95], [cx + 0.3, cy, 6.45]], 0.72, mats.boilerRefractory, 10, 12);

  // Backpass economizer & tubular air preheater (East bay)
  const bpX = cx + 8.45;
  box(g, 4.2, 9.0, 16.6, bpX, cy, 12.6, mats.steelRed);
  // Buckstays on backpass
  for (const bz of [13.0, 16.8, 20.6, 24.4, 28.2]) {
    box(g, 4.45, 9.28, 0.24, bpX, cy, bz, mats.steelDark);
  }
  // Backpass tapered pyramidal hopper into tubular air preheater
  const bphGeo = new THREE.CylinderGeometry(4.4, 2.9, 3.0, 4);
  bphGeo.rotateY(Math.PI / 4);
  const bpHopper = new THREE.Mesh(bphGeo, mats.steelDark);
  bpHopper.scale.set(0.68, 1.0, 1.44);
  bpHopper.position.copy(toW(bpX, cy, 11.1));
  pSafeAdd(g, bpHopper);
  // Tubular air preheater box (z = 4.2 .. 9.6)
  box(g, 4.1, 7.8, 5.4, bpX, cy, 4.2, mats.boilerLagging);
  box(g, 4.3, 8.05, 2.6, bpX, cy, 5.4, mats.louverDark);
  for (const sx of [6.8, 10.0]) {
    for (const sy of [-3.4, 3.4]) {
      addHColumn(g, cx + sx, cy + sy, 0.6, 4.2, 0.32, mats.steelDark, box);
    }
  }
  // Secondary hot air duct sweeping under backpass back to furnace windbox
  pipe(g, [[bpX, cy, 4.4], [bpX, cy, 3.3], [fcx + 2.2, cy, 3.3]], 0.56, mats.boilerLagging, 14, 10);
  // Flue gas outlet duct stub heading East toward Baghouse
  box(g, 1.8, 2.8, 3.2, cx + 10.9, cy, 6.2, mats.boilerLagging);
  flange(g, 1.68, 0.16, cx + 11.75, cy, 7.8, 'x', mats.steelDark);

  // Limestone feed bin & pneumatic injection line (on outer flank clear of conveyors)
  const lsX = cx - 5.2;
  const lsY = cy + outerSign * 9.0;
  box(g, 3.4, 3.4, 0.45, lsX, lsY, 0.0, mats.concreteDark);
  for (const sx of [-1.1, 1.1]) {
    for (const sy of [-1.1, 1.1]) {
      addHColumn(g, lsX + sx, lsY + sy, 0.45, 5.6, 0.22, mats.steelDark, box);
    }
  }
  latheV(g, [[0.35, 3.6], [1.42, 5.6]], lsX, lsY, 0.0, mats.steelGalv, 20);
  cylV(g, 1.42, 1.42, 7.2, lsX, lsY, 5.6, mats.steelGalv, 20);
  cylV(g, 0.25, 1.5, 0.85, lsX, lsY, 12.8, mats.steel, 20);
  // Pneumatic stainless injection line into lower furnace bed
  pipe(g, [
    [lsX, lsY, 3.6],
    [lsX, lsY, 2.75],
    [lsX, cy + outerSign * 4.7, 2.75],
    [lsX, cy + outerSign * 4.6, 6.2],
  ], 0.15, mats.aluminum, 16, 10);

  // Rotary bed ash cooler drum seated under furnace bottom hopper
  cylHX(g, 0.96, 5.6, fcx, cy, 1.72, mats.steel, 20);
  dishedEnd(g, 0.96, 0.3, fcx - 2.8, cy, 1.72, 'x', -1, mats.steelDark);
  dishedEnd(g, 0.96, 0.3, fcx + 2.8, cy, 1.72, 'x', 1, mats.steelDark);
  for (const sx of [-1.8, 1.8]) {
    box(g, 0.42, 1.65, 0.72, fcx + sx, cy, 0.6, mats.steelDark);
  }

  // Roof HP steam drum, hangers & safety-valve vent pipes
  const drumZ = 32.8;
  cylHY(g, 1.06, 10.2, fcx, cy, drumZ, mats.pipeSteam, 24);
  dishedEnd(g, 1.06, 0.56, fcx, cy - 5.1, drumZ, 'y', -1, mats.pipeSteam);
  dishedEnd(g, 1.06, 0.56, fcx, cy + 5.1, drumZ, 'y', 1, mats.pipeSteam);
  for (const sy of [-3.1, 0.0, 3.1]) {
    flange(g, 1.14, 0.14, fcx, cy + sy, drumZ, 'y', mats.steelDark);
  }
  // U-sling hanger rods to top suspension girder
  for (const sy of [-3.6, 3.6]) {
    box(g, 2.6, 0.24, 0.42, fcx, cy + sy, drumZ + 0.95, mats.steelDark);
    cylV(g, 0.1, 0.1, 2.2, fcx - 1.1, cy + sy, drumZ - 0.1, mats.steelGalv, 8);
    cylV(g, 0.1, 0.1, 2.2, fcx + 1.1, cy + sy, drumZ - 0.1, mats.steelGalv, 8);
  }
  // Twin safety-valve vent silencer pipes rising off steam drum
  for (const sy of [-1.6, 1.6]) {
    cylV(g, 0.22, 0.22, 3.45, fcx, cy + sy, drumZ + 1.02, mats.aluminum, 12);
    flange(g, 0.34, 0.1, fcx, cy + sy, drumZ + 1.4, 'z', mats.steelDark);
    cylV(g, 0.32, 0.26, 0.55, fcx, cy + sy, drumZ + 4.35, mats.steelGalv, 12);
  }
  // HP steam outlet line exiting east-high matching flow line origin [-80, 24/54, 11.2]
  pipe(g, [[fcx + 4.2, cy, 31.2], [bpX - 0.8, cy, 31.2], [bpX - 0.8, cy, 11.2], [cx + 10.6, cy, 11.2]], 0.38, mats.pipeSteam, 18, 10);
}

/**
 * 20HLA10/20: Pulse-Jet Baghouse & Elevated Flanged Breeching Duct to Common Stack
 */
function buildBaghouse(g, a, mats, h) {
  const { toW, box, cylV, cylHX, cylHY, dishedEnd, railing, ladder } = h;
  const cx = a.x;
  const cy = a.y;
  const innerSign = cy < 39 ? 1 : -1; // toward stack at y = 39

  // Concrete pad foundation
  box(g, 11.6, 12.6, 0.45, cx, cy, 0.0, mats.concreteDark, false);

  // Braced steel support leg frame (z = 0.45 .. 5.6)
  const legXs = [-4.9, 0.0, 4.9];
  const legYs = [-5.4, -1.8, 1.8, 5.4];
  for (const lx of legXs) {
    for (const ly of legYs) {
      addHColumn(g, cx + lx, cy + ly, 0.45, 5.6, 0.32, mats.steelDark, box);
    }
  }
  // Horizontal perimeter beams under casing
  for (const ly of [-5.4, 5.4]) {
    box(g, 10.2, 0.34, 0.38, cx, cy + ly, 5.22, mats.steelDark);
    addMember(g, [cx - 4.9, cy + ly, 0.55], [cx, cy + ly, 5.22], 0.14, 0.14, mats.steel, toW);
    addMember(g, [cx + 4.9, cy + ly, 0.55], [cx, cy + ly, 5.22], 0.14, 0.14, mats.steel, toW);
  }
  for (const lx of [-4.9, 4.9]) {
    box(g, 0.34, 11.2, 0.38, cx + lx, cy, 5.22, mats.steelDark);
    addMember(g, [cx + lx, cy - 5.4, 0.55], [cx + lx, cy - 1.8, 5.22], 0.14, 0.14, mats.steel, toW);
    addMember(g, [cx + lx, cy + 5.4, 0.55], [cx + lx, cy + 1.8, 5.22], 0.14, 0.14, mats.steel, toW);
  }

  // 6 Pyramidal bottom ash hoppers (2 x 3 grid) + rotary airlocks & screw troughs
  for (const hx of [-2.45, 2.45]) {
    for (const hy of [-3.6, 0.0, 3.6]) {
      const hopper = new THREE.Mesh(new THREE.CylinderGeometry(2.42, 0.42, 3.9, 4), mats.steel);
      hopper.rotation.y = Math.PI / 4;
      hopper.position.copy(toW(cx + hx, cy + hy, 3.65));
      pSafeAdd(g, hopper);
      // Rotary airlock valve at bottom throat
      cylHX(g, 0.32, 0.72, cx + hx, cy + hy, 1.48, mats.steelDark, 12);
    }
    // Longitudinal ash screw conveyor trough
    box(g, 0.65, 10.6, 0.55, cx + hx, cy, 0.78, mats.steelDark);
    // Support posts under trough ends
    for (const ty of [-4.8, 4.8]) {
      cylV(g, 0.08, 0.08, 0.4, cx + hx, cy + ty, 0.45, mats.steelDark, 8);
    }
  }

  // Compartmentalized rectangular filter casing (z = 5.6 .. 15.2)
  box(g, 10.4, 11.2, 9.6, cx, cy, 5.6, mats.steel);
  // Dark seam divider strips between 3 compartments along Y
  for (const dy of [-1.85, 1.85]) {
    box(g, 10.56, 0.24, 9.68, cx, cy + dy, 5.56, mats.steelDark);
  }
  // Vertical exterior stiffener ribs around all 4 walls
  for (const rx of [-5.0, -3.3, -1.65, 0.0, 1.65, 3.3, 5.0]) {
    box(g, 0.16, 11.52, 9.65, cx + rx, cy, 5.58, mats.steelDark);
  }
  for (const ry of [-5.4, -3.6, -1.8, 0.0, 1.8, 3.6, 5.4]) {
    box(g, 10.72, 0.16, 9.65, cx, cy + ry, 5.58, mats.steelDark);
  }
  // Horizontal girth stiffeners
  for (const hz of [8.6, 11.8, 15.05]) {
    box(g, 10.78, 11.58, 0.24, cx, cy, hz, mats.steelDark);
  }

  // Roof clean-air plenum deck, pulse-jet header tanks, access hatches & railing
  const rf = 15.25;
  box(g, 10.8, 11.6, 0.28, cx, cy, rf - 0.12, mats.steelGalv);
  railing(g, cx - 5.32, cy - 5.72, cx + 5.32, cy - 5.72, rf + 0.16, 1.08, mats.safetyYellow);
  railing(g, cx - 5.32, cy + 5.72, cx + 5.32, cy + 5.72, rf + 0.16, 1.08, mats.safetyYellow);
  railing(g, cx - 5.32, cy - 5.72, cx - 5.32, cy + 5.72, rf + 0.16, 1.08, mats.safetyYellow);
  railing(g, cx + 5.32, cy - 5.72, cx + 5.32, cy + 5.72, rf + 0.16, 1.08, mats.safetyYellow);
  ladder(g, cx - 3.6, cy - innerSign * 5.88, 0.45, rf + 1.25, innerSign > 0 ? 0 : Math.PI, mats.steelDark);

  // 3 compressed-air pulse-jet header tanks & blow-pipe banks
  for (const hy of [-3.6, 0.0, 3.6]) {
    cylHX(g, 0.42, 8.6, cx - 0.4, cy + hy, rf + 0.95, mats.aluminum, 18);
    dishedEnd(g, 0.42, 0.22, cx - 4.7, cy + hy, rf + 0.95, 'x', -1, mats.aluminum);
    dishedEnd(g, 0.42, 0.22, cx + 3.9, cy + hy, rf + 0.95, 'x', 1, mats.aluminum);
    for (const sx of [-3.2, 0.0, 2.8]) {
      box(g, 0.18, 0.65, 0.48, cx + sx, cy + hy, rf + 0.16, mats.steelDark);
    }
    // 2 raised compartment access hatches beside each tank
    for (const hx of [-2.4, 2.2]) {
      box(g, 2.0, 1.25, 0.34, cx + hx, cy + hy + 1.2, rf + 0.16, mats.steelDark);
      box(g, 1.78, 1.02, 0.1, cx + hx, cy + hy + 1.2, rf + 0.5, mats.steel);
    }
  }

  // Inlet flanged flue duct bridging cleanly from CFB backpass exit stub (cx - 11.4 -> cx - 5.2)
  box(g, 6.4, 2.8, 3.2, cx - 8.3, cy, 6.2, mats.boilerLagging);
  for (const dx of [-11.3, -9.2, -7.1, -5.3]) {
    box(g, 0.18, 3.12, 3.52, cx + dx, cy, 6.04, mats.steelDark);
  }
  // Mid-span support pier under inlet duct
  addHColumn(g, cx - 8.3, cy - 1.1, 0.45, 6.2, 0.28, mats.steelDark, box);
  addHColumn(g, cx - 8.3, cy + 1.1, 0.45, 6.2, 0.28, mats.steelDark, box);

  // Induced-draft (ID) fan scroll casing & motor on ground plinth next to clean outlet
  const fanX = cx + 6.8;
  const fanY = cy;
  box(g, 4.0, 4.8, 0.75, fanX, fanY, 0.0, mats.concrete);
  cylHY(g, 1.65, 1.45, fanX, fanY, 2.55, mats.steelBlue, 22);
  box(g, 1.8, 1.6, 1.8, fanX + 0.55, fanY, 2.6, mats.steelBlue);
  cylHY(g, 0.68, 1.75, fanX, fanY - innerSign * 1.9, 2.25, mats.steelDark, 16);
  // Vertical outlet riser stub connecting ID fan up to elevated breeching duct
  box(g, 2.0, 2.1, 6.2, fanX, fanY, 4.2, mats.steel);

  // Elevated flanged breeching flue duct routing cleanly to common twin-flue stack (-56.5, 39.0)
  const pElbow = [cx + 6.8, cy + innerSign * 8.6, 10.6];
  const pStack = [-56.5, 39.0 - innerSign * 1.45, 10.6];

  // Segment 1: Baghouse clean-air outlet -> elbow above ID fan / pier
  const seg1Pts = [
    [cx + 4.9, cy, 10.6],
    [cx + 6.8, cy, 10.6],
    pElbow,
    pStack,
  ];
  for (let i = 0; i < seg1Pts.length - 1; i++) {
    const aPt = seg1Pts[i];
    const bPt = seg1Pts[i + 1];
    addMember(g, aPt, bPt, 2.15, 2.35, mats.steel, toW);
    // Perpendicular flange stiffener bands along each straight duct run
    const dx = bPt[0] - aPt[0];
    const dy = bPt[1] - aPt[1];
    const dz = bPt[2] - aPt[2];
    const len = Math.hypot(dx, dy, dz);
    const steps = Math.max(1, Math.floor(len / 2.6));
    const ux = dx / (len || 1);
    const uy = dy / (len || 1);
    const uz = dz / (len || 1);
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const sx = aPt[0] + dx * t;
      const sy = aPt[1] + dy * t;
      const sz = aPt[2] + dz * t;
      addMember(
        g,
        [sx - ux * 0.13, sy - uy * 0.13, sz - uz * 0.13],
        [sx + ux * 0.13, sy + uy * 0.13, sz + uz * 0.13],
        2.5,
        2.7,
        mats.steelDark,
        toW
      );
    }
  }
  // Support pier under breeching elbow grounded cleanly at z = 0
  box(g, 2.2, 2.2, 0.55, pElbow[0], pElbow[1], 0.0, mats.concreteDark);
  for (const ox of [-0.75, 0.75]) {
    addHColumn(g, pElbow[0] + ox, pElbow[1], 0.55, 9.45, 0.26, mats.steelDark, box);
  }
  box(g, 2.4, 2.4, 0.35, pElbow[0], pElbow[1], 9.3, mats.steelDark);
}

/**
 * 20HLE10: 56 m Tapered Concrete Windshield Stack w/ Twin Stainless Flue Liners & CEMS Platform
 */
function buildStack(g, a, mats, h) {
  const { toW, box, cylV, flange, latheV, railing, ladder, addPlume } = h;
  const cx = a.x;
  const cy = a.y;

  // Heavy octagonal reinforced concrete raft & base collar
  cylV(g, 4.15, 4.35, 0.9, cx, cy, 0.0, mats.concreteDark, 8);
  cylV(g, 3.68, 3.82, 0.65, cx, cy, 0.9, mats.concreteDark, 24);

  // Smooth tapered reinforced concrete windshield (56 m high with hollow cornice cap rim)
  const stackProfile = [
    [3.55, 0.0],
    [3.38, 6.0],
    [3.22, 12.0],
    [3.04, 20.0],
    [2.86, 28.0],
    [2.68, 36.0],
    [2.52, 44.0],
    [2.38, 52.0],
    [2.34, 54.6],
    [2.58, 54.9],
    [2.58, 56.0],
    [2.05, 56.0],
    [2.05, 54.4],
  ];
  latheV(g, stackProfile, cx, cy, 0.0, mats.concrete, 32);

  // Subtle concrete lift-form seam collars
  const rAt = (z) => 3.55 - (z / 54.6) * (3.55 - 2.34);
  for (const sz of [10.0, 20.0, 30.0, 40.0]) {
    const r = rAt(sz);
    cylV(g, r + 0.04, r + 0.04, 0.24, cx, cy, sz, mats.concreteDark, 32);
  }

  // 2 crisp aviation warning red bands matching tapered shaft radius
  cylV(g, rAt(48.6) + 0.045, rAt(45.0) + 0.045, 3.6, cx, cy, 45.0, mats.warningRed, 32);
  cylV(g, rAt(54.2) + 0.045, rAt(50.6) + 0.045, 3.6, cx, cy, 50.6, mats.warningRed, 32);

  // Ground-level service access door (East side clear of breeching ducts)
  box(g, 0.45, 1.35, 2.35, cx + 3.42, cy, 0.9, mats.steelDark);
  box(g, 0.48, 1.05, 2.05, cx + 3.48, cy, 0.95, mats.louverDark);

  // Twin protruding stainless steel flue liners rising from crown
  for (const sy of [-0.96, 0.96]) {
    cylV(g, 0.86, 0.88, 3.4, cx, cy + sy, 54.2, mats.aluminum, 24);
    flange(g, 0.98, 0.14, cx, cy + sy, 56.2, 'z', mats.steelDark);
    cylV(g, 0.92, 0.86, 0.26, cx, cy + sy, 57.5, mats.steelGalv, 24);
    // Dark recessed inner flue bore cap so liners look hollow
    cylV(g, 0.72, 0.72, 0.18, cx, cy + sy, 57.62, mats.steelDark, 20);
  }

  // Mid-height circumferential CEMS monitoring platform (z = 26.5) with grating & yellow railing
  const pz = 26.5;
  const prIn = rAt(pz) - 0.05;
  const prOut = prIn + 1.32;
  const cemsDeck = new THREE.LatheGeometry([
    new THREE.Vector2(prIn, 0),
    new THREE.Vector2(prOut, 0),
    new THREE.Vector2(prOut, 0.18),
    new THREE.Vector2(prIn, 0.18),
  ], 20);
  const cemsMesh = new THREE.Mesh(cemsDeck, mats.grating);
  cemsMesh.position.copy(toW(cx, cy, pz));
  pSafeAdd(g, cemsMesh);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    addMember(
      g,
      [cx + Math.cos(ang) * (rAt(pz - 1.5) - 0.05), cy + Math.sin(ang) * (rAt(pz - 1.5) - 0.05), pz - 1.5],
      [cx + Math.cos(ang) * (prOut - 0.08), cy + Math.sin(ang) * (prOut - 0.08), pz],
      0.12,
      0.12,
      mats.steelDark,
      toW
    );
  }
  addCircularRailing(g, cx, cy, prOut - 0.08, pz + 0.18, 1.12, 16, mats.safetyYellow, railing);
  // CEMS analyzer cabinet on East platform sector
  box(g, 0.75, 1.05, 1.45, cx + prIn + 0.65, cy, pz + 0.18, mats.steelGalv);

  // Upper beacon service platform ring near crown (z = 54.4)
  const uz = 54.35;
  const urIn = 2.32;
  const urOut = 3.22;
  const topDeck = new THREE.LatheGeometry([
    new THREE.Vector2(urIn, 0),
    new THREE.Vector2(urOut, 0),
    new THREE.Vector2(urOut, 0.16),
    new THREE.Vector2(urIn, 0.16),
  ], 16);
  const topMesh = new THREE.Mesh(topDeck, mats.grating);
  topMesh.position.copy(toW(cx, cy, uz));
  pSafeAdd(g, topMesh);
  addCircularRailing(g, cx, cy, urOut - 0.08, uz + 0.16, 1.05, 16, mats.safetyYellow, railing);

  // Vertical caged ladder running full height in two snug offset tiers (East face, clear of shaft)
  ladder(g, cx + 3.72, cy + 0.55, 0.9, 27.6, Math.PI / 2, mats.steelDark);
  ladder(g, cx + 3.16, cy - 0.55, 26.6, 55.4, Math.PI / 2, mats.steelDark);
  // Standoff tie brackets tying ladder snugly into tapered windshield
  for (let lz = 4.0; lz <= 26.0; lz += 4.5) {
    const rw = rAt(lz) - 0.08;
    const span = Math.max(0.18, 3.72 - rw);
    box(g, span, 0.14, 0.12, cx + rw + span * 0.5, cy + 0.55, lz, mats.steelDark);
  }
  for (let lz = 30.0; lz <= 53.0; lz += 4.5) {
    const rw = rAt(lz) - 0.08;
    const span = Math.max(0.18, 3.16 - rw);
    box(g, span, 0.14, 0.12, cx + rw + span * 0.5, cy - 0.55, lz, mats.steelDark);
  }

  // Blinking aviation obstruction beacons + lightning rod mast
  addBeacon(g, cx + 2.38, cy, 56.0, 0.24, mats, toW, cylV);
  addBeacon(g, cx - 2.38, cy, 56.0, 0.24, mats, toW, cylV);
  cylV(g, 0.03, 0.06, 2.4, cx, cy + 2.42, 56.0, mats.steelGalv, 8);

  // Common twin-flue plume
  addPlume(cx, cy, 56.8, 2.2, a.tag, 'cfb');
}

/**
 * Main exported builder for Gas, OTSG, Coal/Biomass, CFB Boiler, Baghouse, and Stack assets.
 */
export function buildBoilerGasAsset(asset, mats, helpers) {
  if (!asset || !SUPPORTED_TYPES.has(asset.type)) return null;
  const g = new THREE.Group();
  g.userData.tag = asset.tag;
  g.userData.asset = asset;

  switch (asset.type) {
    case 'gas_skid':
      buildGasSkid(g, asset, mats, helpers);
      break;
    case 'gt':
      buildGT(g, asset, mats, helpers);
      break;
    case 'otsg':
      buildOTSG(g, asset, mats, helpers);
      break;
    case 'silo':
      buildSilo(g, asset, mats, helpers);
      break;
    case 'dome':
      buildDome(g, asset, mats, helpers);
      break;
    case 'cfb':
      buildCFB(g, asset, mats, helpers);
      break;
    case 'baghouse':
      buildBaghouse(g, asset, mats, helpers);
      break;
    case 'stack':
      buildStack(g, asset, mats, helpers);
      break;
    default:
      return null;
  }

  return g;
}
