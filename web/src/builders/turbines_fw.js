import * as THREE from 'three';

const SUPPORTED_TYPES = new Set([
  'stg',
  'condenser',
  'deaerator',
  'pump_bank',
  'fwh_bank',
  'control_room',
]);

const _unitBox = new THREE.BoxGeometry(1, 1, 1);

/**
 * Oriented rectangular steel member connecting two 3D site-coord points [x, y, z].
 */
function addStrut(p, p1, p2, w, d, mat, toW, cast = true) {
  const a = toW(p1[0], p1[1], p1[2]);
  const b = toW(p2[0], p2[1], p2[2]);
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 0.01) return null;
  const m = new THREE.Mesh(_unitBox, mat);
  m.scale.set(w, d, len);
  m.position.addVectors(a, b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.normalize());
  m.castShadow = cast;
  m.receiveShadow = true;
  p.add(m);
  return m;
}

/**
 * Chamfered concrete column shaft extruded vertically from z0 to z1.
 */
function addChamferedCol(p, sx, sy, chamfer, lx, ly, z0, z1, mat) {
  const hx = sx / 2;
  const hy = sy / 2;
  const c = Math.min(chamfer, hx * 0.45, hy * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hx + c, -hy);
  shape.lineTo(hx - c, -hy);
  shape.lineTo(hx, -hy + c);
  shape.lineTo(hx, hy - c);
  shape.lineTo(hx - c, hy);
  shape.lineTo(-hx + c, hy);
  shape.lineTo(-hx, hy - c);
  shape.lineTo(-hx, -hy + c);
  shape.closePath();

  const h = z1 - z0;
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2); // local +Z extrude becomes Three.js +Y (site +Z)
  const m = new THREE.Mesh(geo, mat);
  m.position.set(lx, z0, -ly);
  m.castShadow = true;
  m.receiveShadow = true;
  p.add(m);
  return m;
}

/**
 * Ring of hex bolt heads around a flange circumference.
 */
function addBoltRing(p, pitchR, boltR, boltLen, count, lx, ly, lcZ, axis, mat) {
  const ax = String(axis || 'x').toLowerCase();
  const geo = new THREE.CylinderGeometry(boltR, boltR, boltLen, 6);
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const m = new THREE.Mesh(geo, mat);
    if (ax === 'x') {
      m.rotation.z = Math.PI / 2;
      m.position.set(lx, lcZ + Math.sin(ang) * pitchR, -(ly + Math.cos(ang) * pitchR));
    } else if (ax === 'y') {
      m.rotation.x = Math.PI / 2;
      m.position.set(lx + Math.cos(ang) * pitchR, lcZ + Math.sin(ang) * pitchR, -ly);
    } else {
      m.position.set(lx + Math.cos(ang) * pitchR, lcZ, -(ly + Math.sin(ang) * pitchR));
    }
    p.add(m);
  }
}

/**
 * Corrugated stainless steel expansion bellows joint between bolted flanges.
 */
function addBellows(p, r, len, ribs, lx, ly, lcZ, axis, mats, helpers) {
  const ax = String(axis || 'x').toLowerCase();
  const step = len / (ribs + 1);
  for (let i = 0; i <= 1; i++) {
    const off = i === 0 ? -len / 2 : len / 2;
    const fx = ax === 'x' ? lx + off : lx;
    const fy = ax === 'y' ? ly + off : ly;
    const fz = ax === 'z' ? lcZ + off : lcZ;
    helpers.flange(p, r * 1.24, 0.08, fx, fy, fz, ax, mats.steelGalv);
  }
  for (let i = 1; i <= ribs; i++) {
    const off = -len / 2 + i * step;
    const fx = ax === 'x' ? lx + off : lx;
    const fy = ax === 'y' ? ly + off : ly;
    const fz = ax === 'z' ? lcZ + off : lcZ;
    helpers.flange(p, r * 1.12, step * 0.56, fx, fy, fz, ax, mats.aluminum);
  }
}

/**
 * Flanged industrial MOV/gate valve body with yoke bonnet, actuator/handwheel.
 */
function addValveUnit(p, lx, ly, lcZ, axis, rPipe, bodyMat, wheelMat, helpers, mats, stemDir = 'z', motorized = true) {
  const ax = String(axis || 'x').toLowerCase();
  const flR = rPipe * 1.38;
  const bodyL = rPipe * 2.1;

  if (ax === 'x') {
    helpers.flange(p, flR, 0.09, lx - bodyL / 2, ly, lcZ, 'x', mats.steelGalv);
    helpers.flange(p, flR, 0.09, lx + bodyL / 2, ly, lcZ, 'x', mats.steelGalv);
    helpers.cylHX(p, rPipe * 1.18, bodyL * 0.72, lx, ly, lcZ, bodyMat, 14);
  } else if (ax === 'y') {
    helpers.flange(p, flR, 0.09, lx, ly - bodyL / 2, lcZ, 'y', mats.steelGalv);
    helpers.flange(p, flR, 0.09, lx, ly + bodyL / 2, lcZ, 'y', mats.steelGalv);
    helpers.cylHY(p, rPipe * 1.18, bodyL * 0.72, lx, ly, lcZ, bodyMat, 14);
  } else {
    helpers.flange(p, flR, 0.09, lx, ly, lcZ - bodyL / 2, 'z', mats.steelGalv);
    helpers.flange(p, flR, 0.09, lx, ly, lcZ + bodyL / 2, 'z', mats.steelGalv);
    helpers.cylV(p, rPipe * 1.18, rPipe * 1.18, bodyL * 0.72, lx, ly, lcZ - bodyL * 0.36, bodyMat, 14);
  }

  // Rising bonnet yoke & actuator/handwheel
  if (stemDir === 'z') {
    helpers.cylV(p, rPipe * 0.58, rPipe * 0.76, rPipe * 1.15, lx, ly, lcZ + rPipe * 0.55, bodyMat, 12);
    helpers.cylV(p, rPipe * 0.14, rPipe * 0.14, rPipe * 1.05, lx, ly, lcZ + rPipe * 1.65, mats.aluminum, 10);
    if (motorized) {
      helpers.box(p, rPipe * 1.25, rPipe * 0.9, rPipe * 0.95, lx, ly, lcZ + rPipe * 2.2, wheelMat);
      helpers.cylHY(p, rPipe * 0.32, rPipe * 0.7, lx, ly + rPipe * 0.65, lcZ + rPipe * 2.68, mats.steelDark, 12);
    } else {
      const wheel = new THREE.Mesh(
        new THREE.TorusGeometry(rPipe * 0.95, Math.max(0.032, rPipe * 0.13), 8, 18),
        wheelMat
      );
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(lx, lcZ + rPipe * 2.62, -ly);
      p.add(wheel);
      helpers.box(p, rPipe * 1.85, 0.05, 0.05, lx, ly, lcZ + rPipe * 2.6, wheelMat, false);
      helpers.box(p, 0.05, rPipe * 1.85, 0.05, lx, ly, lcZ + rPipe * 2.6, wheelMat, false);
    }
  } else {
    const sy = stemDir === 'y+' ? 1 : -1;
    helpers.cylHY(p, rPipe * 0.55, rPipe * 1.1, lx, ly + sy * rPipe * 1.1, lcZ, bodyMat, 12);
    const wheel = new THREE.Mesh(
      new THREE.TorusGeometry(rPipe * 0.92, Math.max(0.032, rPipe * 0.13), 8, 18),
      wheelMat
    );
    wheel.position.set(lx, lcZ, -(ly + sy * rPipe * 1.9));
    p.add(wheel);
  }
}

/**
 * Curved-profile stepped steel saddle support cradling a horizontal cylinder along X.
 */
function addSaddleSupportX(p, r, lx, ly, zBase, zCenter, thickX, mat, baseMat) {
  const zTankBot = zCenter - r;
  const cradleTop = zCenter - r * 0.62;
  const webH = zTankBot - zBase;
  if (webH > 0.05) {
    // Baseplate anchor
    const plate = new THREE.Mesh(_unitBox, baseMat);
    plate.scale.set(thickX + 0.36, 0.14, r * 1.56);
    plate.position.set(lx, zBase + 0.07, -ly);
    plate.receiveShadow = true;
    p.add(plate);
    // Main web wall
    const web = new THREE.Mesh(_unitBox, mat);
    web.scale.set(thickX, webH, r * 1.24);
    web.position.set(lx, zBase + webH / 2, -ly);
    web.castShadow = true;
    web.receiveShadow = true;
    p.add(web);
    // Stiffener ribs front/back
    for (const dx of [-thickX * 0.38, thickX * 0.38]) {
      for (const dy of [-r * 0.52, r * 0.52]) {
        const rib = new THREE.Mesh(_unitBox, mat);
        rib.scale.set(0.08, webH, 0.24);
        rib.position.set(lx + dx, zBase + webH / 2, -(ly + dy));
        p.add(rib);
      }
    }
  }
  // Curved cradle cheeks hugging vessel underside
  for (const sgn of [-1, 1]) {
    const chH = cradleTop - zTankBot + 0.25;
    const cheek = new THREE.Mesh(_unitBox, mat);
    cheek.scale.set(thickX + 0.08, Math.max(0.28, chH), r * 0.36);
    cheek.position.set(lx, zTankBot + Math.max(0.28, chH) * 0.45, -(ly + sgn * r * 0.66));
    cheek.rotation.x = sgn * 0.38;
    cheek.castShadow = true;
    p.add(cheek);
  }
}

/**
 * Inclined industrial steel stair flight with grated treads, stringers, and handrails.
 */
function addStairFlight(p, x1, y1, z1, x2, y2, z2, width, mats, toW) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const horiz = Math.hypot(dx, dy);
  const steps = Math.max(4, Math.round(Math.abs(z2 - z1) / 0.26));
  const nx = horiz > 1e-4 ? -dy / horiz : 0;
  const ny = horiz > 1e-4 ? dx / horiz : 1;

  for (const sgn of [-1, 1]) {
    const ox = nx * sgn * (width / 2);
    const oy = ny * sgn * (width / 2);
    // Steel stringer beam
    addStrut(p, [x1 + ox, y1 + oy, z1], [x2 + ox, y2 + oy, z2], 0.09, 0.24, mats.steelDark, toW);
    // Sloped top handrail & midrail
    addStrut(p, [x1 + ox, y1 + oy, z1 + 1.05], [x2 + ox, y2 + oy, z2 + 1.05], 0.055, 0.055, mats.safetyYellow, toW, false);
    addStrut(p, [x1 + ox, y1 + oy, z1 + 0.55], [x2 + ox, y2 + oy, z2 + 0.55], 0.045, 0.045, mats.safetyYellow, toW, false);
    // Vertical handrail posts
    const postCount = 5;
    for (let i = 0; i <= postCount; i++) {
      const t = i / postCount;
      const px = x1 + dx * t + ox;
      const py = y1 + dy * t + oy;
      const pz = z1 + (z2 - z1) * t;
      addStrut(p, [px, py, pz], [px, py, pz + 1.05], 0.05, 0.05, mats.safetyYellow, toW, false);
    }
  }

  // Horizontal grated stair treads
  const yaw = Math.atan2(dy, dx);
  const treadDepth = Math.max(0.24, (horiz / steps) * 1.08);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const tx = x1 + dx * t;
    const ty = y1 + dy * t;
    const tz = z1 + (z2 - z1) * t;
    const tread = new THREE.Mesh(_unitBox, mats.grating);
    tread.scale.set(treadDepth, 0.05, width - 0.08);
    tread.position.set(tx, tz, -ty);
    tread.rotation.y = yaw;
    tread.castShadow = true;
    tread.receiveShadow = true;
    p.add(tread);
  }
}

/**
 * Radial cooling fin array around a horizontal X-axis motor barrel.
 */
function addMotorFinsX(p, r, len, count, lx, ly, lcZ, mat) {
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const fin = new THREE.Mesh(_unitBox, mat);
    fin.scale.set(len, 0.045, r * 0.22);
    fin.position.set(lx, lcZ + Math.sin(ang) * (r * 1.02), -(ly + Math.cos(ang) * (r * 1.02)));
    fin.rotation.x = ang;
    p.add(fin);
  }
}

/**
 * Vertical radial cooling fins around a vertical Z-axis motor barrel.
 */
function addMotorFinsV(p, r, h, count, lx, ly, lz, mat) {
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const fin = new THREE.Mesh(_unitBox, mat);
    fin.scale.set(r * 0.22, h, 0.04);
    fin.position.set(lx + Math.cos(ang) * (r * 1.02), lz + h / 2, -(ly + Math.sin(ang) * (r * 1.02)));
    fin.rotation.y = ang;
    p.add(fin);
  }
}

// ---------------------------------------------------------------------------
// 1. STEAM TURBINE GENERATOR (30MAA10 / 30MAA20)
// ---------------------------------------------------------------------------
function buildSTG(g, a, mats, h) {
  const { box, cylV, cylHX, cylHY, pipe, flange, dishedEnd, railing, toW } = h;
  const cx = a.x;
  const cy = a.y;
  const deckZ = a.z; // 6.5 m
  // Side facing the wide center turbine-hall aisle between STG-1 (y=-16) and STG-2 (y=14)
  const aisleDir = cy < 0 ? 1 : -1;

  // --- Chamfered seismic concrete table-top frame (6 columns, OPEN center over condenser!) ---
  const colXs = [-11.2, -0.4, 11.0];
  const colYs = [-4.15, 4.15];

  for (const dx of colXs) {
    for (const dy of colYs) {
      const px = cx + dx;
      const py = cy + dy;
      // Stepped foundation plinth seated cleanly at z = 0
      addChamferedCol(g, 1.95, 1.38, 0.22, px, py, 0.0, 0.55, mats.concreteDark);
      addChamferedCol(g, 1.66, 1.12, 0.16, px, py, 0.55, 0.78, mats.concrete);
      // Seismic octagonal/chamfered concrete column shaft
      addChamferedCol(g, 1.44, 0.96, 0.22, px, py, 0.78, 5.15, mats.concrete);
      // Flared capital seat under main girder
      addChamferedCol(g, 1.88, 1.16, 0.18, px, py, 5.15, 5.45, mats.concrete);
      // Subtle steel seismic anchor plates on plinth
      box(g, 0.22, 0.22, 0.08, px - 0.72, py - 0.45, 0.55, mats.steelDark, false);
      box(g, 0.22, 0.22, 0.08, px + 0.72, py + 0.45, 0.55, mats.steelDark, false);
    }
  }

  // Chamfered concrete seismic knee haunches along longitudinal girders
  for (const dy of colYs) {
    const py = cy + dy;
    addStrut(g, [cx - 10.6, py, 4.35], [cx - 9.4, py, 5.55], 0.55, 0.72, mats.concrete, toW);
    addStrut(g, [cx - 1.0, py, 4.35], [cx - 2.2, py, 5.55], 0.55, 0.72, mats.concrete, toW);
    addStrut(g, [cx + 0.2, py, 4.35], [cx + 1.4, py, 5.55], 0.55, 0.72, mats.concrete, toW);
    addStrut(g, [cx + 10.4, py, 4.35], [cx + 9.2, py, 5.55], 0.55, 0.72, mats.concrete, toW);
  }

  // Continuous longitudinal table girders (straddling condenser pit cleanly at dy = ±4.15)
  for (const dy of colYs) {
    box(g, 25.4, 1.16, 1.05, cx, cy + dy, 5.45, mats.concrete);
    // Crisp dark architectural fascia reveal strip
    box(g, 25.5, 0.08, 0.22, cx, cy + dy + (dy > 0 ? 0.58 : -0.58), 6.26, mats.concreteDark, false);
  }

  // Transverse cross-beams placed CLEAR of condenser waterbox domes (dx ∈ [-6.15, +6.15])
  for (const bx of [-11.2, -7.6, 7.5, 11.0]) {
    box(g, 1.52, 7.34, 1.05, cx + bx, cy, 5.45, mats.concrete);
  }
  // West & East cantilevered concrete edge fascia trim
  box(g, 0.85, 9.5, 0.55, cx - 12.28, cy, 5.95, mats.concrete);
  box(g, 0.85, 9.5, 0.55, cx + 12.28, cy, 5.95, mats.concrete);

  // --- Grated Deck (OPEN CENTER over condenser pit!) ---
  // West HP/IP deck apron
  box(g, 5.9, 9.5, 0.16, cx - 9.75, cy, deckZ, mats.grating);
  // East Generator deck apron
  box(g, 6.0, 9.5, 0.16, cx + 9.7, cy, deckZ, mats.grating);
  // Narrow longitudinal grated side walkways leaving central pit [dy: -3.45..+3.45, dx: -6.8..+6.7] OPEN
  box(g, 13.5, 1.3, 0.16, cx - 0.05, cy - 4.1, deckZ, mats.grating);
  box(g, 13.5, 1.3, 0.16, cx - 0.05, cy + 4.1, deckZ, mats.grating);

  // Yellow curb trim bands around deck outer perimeter
  for (const dy of [-4.72, 4.72]) {
    box(g, 25.4, 0.1, 0.18, cx, cy + dy, deckZ + 0.06, mats.safetyYellow, false);
  }

  // --- Safety Handrails (outer perimeter + inner condenser pit drop-edge) ---
  const rZ = deckZ + 0.16;
  const xMin = cx - 12.65;
  const xMax = cx + 12.65;
  const yS = cy - 4.68;
  const yN = cy + 4.68;
  const yFar = aisleDir > 0 ? yS : yN;
  const yAisle = aisleDir > 0 ? yN : yS;

  railing(g, xMin, yS, xMin, yN, rZ, 1.12, mats.safetyYellow);
  railing(g, xMax, yS, xMax, yN, rZ, 1.12, mats.safetyYellow);
  railing(g, xMin, yFar, xMax, yFar, rZ, 1.12, mats.safetyYellow);
  // Leave a 1.3m gate opening on the aisle edge at dx = +7.8 for the access stair landing
  railing(g, xMin, yAisle, cx + 7.15, yAisle, rZ, 1.12, mats.safetyYellow);
  railing(g, cx + 8.45, yAisle, xMax, yAisle, rZ, 1.12, mats.safetyYellow);
  // Inner safety rails along the open condenser pit
  for (const sgn of [-1, 1]) {
    const py = cy + sgn * 3.48;
    railing(g, cx - 6.75, py, cx - 2.35, py, rZ, 1.02, mats.safetyYellow);
    railing(g, cx + 3.9, py, cx + 6.6, py, rZ, 1.02, mats.safetyYellow);
  }

  // --- Access Stair & Cantilevered Steel Landing (facing wide center aisle, clear of CW risers) ---
  const landY = cy + aisleDir * 5.3;
  box(g, 1.5, 1.12, 0.16, cx + 7.8, landY, deckZ, mats.grating);
  box(g, 1.5, 0.18, 0.34, cx + 7.8, landY + aisleDir * 0.48, deckZ - 0.18, mats.steelDark);
  // Vertical stair landing support columns down to grade z = 0
  box(g, 0.18, 0.18, deckZ, cx + 7.15, landY + aisleDir * 0.45, 0, mats.steelDark);
  box(g, 0.18, 0.18, deckZ, cx + 8.45, landY + aisleDir * 0.45, 0, mats.steelDark);
  railing(g, cx + 8.5, landY - aisleDir * 0.52, cx + 8.5, landY + aisleDir * 0.52, rZ, 1.12, mats.safetyYellow);
  railing(g, cx + 7.1, landY + aisleDir * 0.52, cx + 8.5, landY + aisleDir * 0.52, rZ, 1.12, mats.safetyYellow);
  // Ground anchor concrete pad at stair foot
  box(g, 1.4, 1.4, 0.18, cx - 0.35, landY, 0, mats.concrete);
  addStairFlight(g, cx - 0.2, landY, 0.16, cx + 7.05, landY, deckZ + 0.08, 1.02, mats, toW);

  // --- Machinery Train Soleplates & Bearing Pedestals (shaft axis z = 9.05) ---
  const shaftZ = 9.05;
  // Steel longitudinal baseplate rails flanking turbine centerline
  box(g, 7.6, 3.6, 0.45, cx - 7.8, cy, deckZ + 0.16, mats.steelDark);
  box(g, 6.2, 4.4, 0.55, cx + 9.2, cy, deckZ + 0.16, mats.steelDark);
  // Bearing pedestals between stages
  for (const [pdx, pw, pr] of [
    [-10.85, 0.95, 0.72],
    [-6.55, 0.85, 0.82],
    [-2.45, 0.92, 0.95],
    [4.2, 0.96, 1.02],
  ]) {
    box(g, pw, 2.0, shaftZ - deckZ - 0.15, cx + pdx, cy, deckZ + 0.15, mats.turbineDark);
    cylHX(g, pr, pw * 0.88, cx + pdx, cy, shaftZ, mats.turbineDark, 16);
    // Oil sight-glass & instrumentation cap
    cylV(g, 0.12, 0.12, 0.36, cx + pdx, cy + aisleDir * 0.5, shaftZ + pr * 0.82, mats.brass, 10);
  }
  // Exposed shaft spans inside bearings
  cylHX(g, 0.36, 22.8, cx + 0.2, cy, shaftZ, mats.aluminum, 16);

  // --- HP Split Casing (dx = -8.65, len = 3.5) ---
  const hpX = cx - 8.65;
  cylHX(g, 1.24, 3.5, hpX, cy, shaftZ, mats.turbineBlue, 24);
  flange(g, 1.38, 0.18, hpX - 1.75, cy, shaftZ, 'x', mats.turbineDark);
  flange(g, 1.38, 0.18, hpX + 1.75, cy, shaftZ, 'x', mats.turbineDark);
  // Vertical stiffener ribs
  for (const rx of [-1.25, -0.62, 0.0, 0.62, 1.25]) {
    flange(g, 1.34, 0.12, hpX + rx, cy, shaftZ, 'x', mats.turbineDark);
  }
  // Horizontal bolted split flange + hex bolt rows
  box(g, 3.68, 3.16, 0.24, hpX, cy, shaftZ - 0.12, mats.turbineDark);
  for (let i = -3; i <= 3; i++) {
    const bx = hpX + i * 0.48;
    for (const sy of [-1.38, 1.38]) {
      cylV(g, 0.055, 0.055, 0.34, bx, cy + sy, shaftZ - 0.17, mats.steelGalv, 6);
    }
  }
  // Front/back casing support paws seated on soleplate
  for (const sy of [-1.25, 1.25]) {
    box(g, 2.8, 0.52, shaftZ - deckZ - 0.55, hpX, cy + sy, deckZ + 0.55, mats.turbineDark);
  }

  // --- IP Split Casing (dx = -4.55, len = 3.55) ---
  const ipX = cx - 4.55;
  cylHX(g, 1.48, 3.55, ipX, cy, shaftZ, mats.turbineBlue, 24);
  flange(g, 1.62, 0.18, ipX - 1.78, cy, shaftZ, 'x', mats.turbineDark);
  flange(g, 1.62, 0.18, ipX + 1.78, cy, shaftZ, 'x', mats.turbineDark);
  for (const rx of [-1.25, -0.62, 0.0, 0.62, 1.25]) {
    flange(g, 1.58, 0.13, ipX + rx, cy, shaftZ, 'x', mats.turbineDark);
  }
  // Bolted horizontal split flange + hex bolts
  box(g, 3.74, 3.68, 0.26, ipX, cy, shaftZ - 0.13, mats.turbineDark);
  for (let i = -3; i <= 3; i++) {
    const bx = ipX + i * 0.5;
    for (const sy of [-1.64, 1.64]) {
      cylV(g, 0.06, 0.06, 0.38, bx, cy + sy, shaftZ - 0.19, mats.steelGalv, 6);
    }
  }
  // Side extraction bleed stub dropping from IP casing toward FWH
  pipe(g, [[ipX + 0.4, cy + 1.3, shaftZ - 0.5], [ipX + 0.4, cy + 2.5, shaftZ - 0.5], [ipX + 0.4, cy + 2.5, deckZ + 0.1]], 0.22, mats.pipeSteam, 12, 10);
  flange(g, 0.32, 0.1, ipX + 0.4, cy + 2.5, shaftZ - 0.5, 'y', mats.steelGalv);

  // Coupling guard HP-IP
  cylHX(g, 0.58, 0.68, cx - 6.55, cy, shaftZ, mats.safetyYellow, 16);

  // --- Double-Flow LP Exhaust Hood (dx = +0.8, len = 6.0, open directly above condenser!) ---
  const lpX = cx + 0.8;
  // Lower rectangular exhaust hood skirt bridging condenser neck to shaft line
  box(g, 5.95, 5.65, 2.38, lpX, cy, 6.52, mats.turbineBlue);
  // Heavy longitudinal side mounting girders bearing solidly onto deck concrete girders
  for (const sgn of [-1, 1]) {
    box(g, 5.8, 1.38, 0.5, lpX, cy + sgn * 3.35, 6.5, mats.turbineDark);
    // Vertical external stiffening ribs along LP lower walls
    for (let i = -3; i <= 3; i++) {
      box(g, 0.14, 0.28, 2.28, lpX + i * 0.82, cy + sgn * 2.86, 6.55, mats.turbineDark);
    }
    // Horizontal stiffener waist band
    box(g, 6.05, 0.2, 0.16, lpX, cy + sgn * 2.88, 7.65, mats.turbineDark);
  }
  // Wide bolted horizontal split flange skirt at mid-plane
  box(g, 6.2, 6.05, 0.24, lpX, cy, shaftZ - 0.15, mats.turbineDark);
  for (let i = -5; i <= 5; i++) {
    for (const sgn of [-1, 1]) {
      cylV(g, 0.055, 0.055, 0.34, lpX + i * 0.55, cy + sgn * 2.9, shaftZ - 0.2, mats.steelGalv, 6);
    }
  }
  // Upper double-flow arch hood barrel
  cylHX(g, 2.52, 5.7, lpX, cy, shaftZ + 0.05, mats.turbineBlue, 28);
  // Ribbed flange bands on upper LP hood
  for (const rx of [-2.85, -1.9, -0.95, 0.0, 0.95, 1.9, 2.85]) {
    flange(g, 2.62, 0.14, lpX + rx, cy, shaftZ + 0.05, 'x', mats.turbineDark);
  }
  // Twin top explosion relief diaphragm collars
  for (const sgn of [-1, 1]) {
    cylV(g, 0.42, 0.46, 0.38, lpX + sgn * 1.45, cy, shaftZ + 2.42, mats.steelGalv, 14);
    flange(g, 0.5, 0.07, lpX + sgn * 1.45, cy, shaftZ + 2.78, 'z', mats.brass);
  }

  // Coupling guard IP-LP
  cylHX(g, 0.68, 0.72, cx - 2.45, cy, shaftZ, mats.safetyYellow, 16);

  // --- Overhead Twin Curved Steam Crossover Pipes (IP -> Double-Flow LP) ---
  for (const sgn of [-1, 1]) {
    const py = cy + sgn * 0.92;
    const pts = [
      [ipX + 0.25, cy + sgn * 0.66, shaftZ + 1.15],
      [ipX + 0.25, py, shaftZ + 2.55],
      [ipX + 1.35, py, shaftZ + 3.45],
      [lpX - 1.15, py, shaftZ + 3.45],
      [lpX - 0.15, py, shaftZ + 2.95],
      [lpX - 0.15, cy + sgn * 0.85, shaftZ + 2.25],
    ];
    pipe(g, pts, 0.42, mats.pipeSteam, 22, 14);
    // Takeoff & landing bolted flanges + bolt rings
    flange(g, 0.56, 0.14, ipX + 0.25, cy + sgn * 0.66, shaftZ + 1.42, 'z', mats.steelGalv);
    addBoltRing(g, 0.49, 0.035, 0.18, 10, ipX + 0.25, cy + sgn * 0.66, shaftZ + 1.42, 'z', mats.aluminum);
    flange(g, 0.56, 0.14, lpX - 0.15, cy + sgn * 0.85, shaftZ + 2.4, 'z', mats.steelGalv);
    addBoltRing(g, 0.49, 0.035, 0.18, 10, lpX - 0.15, cy + sgn * 0.85, shaftZ + 2.4, 'z', mats.aluminum);
    // Mid-span expansion bellows + guide clamp saddle
    addBellows(g, 0.44, 0.72, 4, cx - 1.8, py, shaftZ + 3.45, 'x', mats, h);
    box(g, 0.35, 0.18, 1.1, cx - 0.55, py, shaftZ + 2.4, mats.steelDark);
  }
  // Cross-tie spacer bar between twin crossover pipes
  box(g, 0.24, 2.05, 0.18, cx - 1.8, cy, shaftZ + 3.36, mats.steelDark);

  // --- Front Governor Stop-Valve Steam Chest Manifold ---
  const scY = cy + aisleDir * 2.55;
  // Support frame from deck to steam chest
  box(g, 2.9, 0.9, 1.4, hpX - 0.1, scY, deckZ + 0.16, mats.steelDark);
  // Forged horizontal steam chest barrel
  cylHX(g, 0.52, 3.1, hpX - 0.1, scY, deckZ + 1.95, mats.turbineDark, 20);
  flange(g, 0.64, 0.14, hpX - 1.65, scY, deckZ + 1.95, 'x', mats.steelGalv);
  flange(g, 0.64, 0.14, hpX + 1.45, scY, deckZ + 1.95, 'x', mats.steelGalv);
  // Twin vertical MSV / Governor Control Valve towers + hydraulic servo cylinders
  for (const dx of [-0.95, 0.65]) {
    cylV(g, 0.36, 0.44, 1.25, hpX + dx, scY, deckZ + 2.35, mats.steelDark, 16);
    flange(g, 0.48, 0.12, hpX + dx, scY, deckZ + 3.15, 'z', mats.steelGalv);
    cylV(g, 0.22, 0.24, 0.72, hpX + dx, scY, deckZ + 3.6, mats.orange, 14);
    cylV(g, 0.08, 0.08, 0.42, hpX + dx, scY, deckZ + 4.32, mats.brass, 10);
  }
  // Curved HP inlet crossover loop pipes from steam chest to HP turbine casing
  for (const dx of [-0.95, 0.55]) {
    pipe(g, [
      [hpX + dx, scY, deckZ + 2.3],
      [hpX + dx, scY - aisleDir * 0.55, deckZ + 3.65],
      [hpX + dx, cy + aisleDir * 0.85, shaftZ + 1.1],
      [hpX + dx, cy + aisleDir * 0.45, shaftZ + 0.6],
    ], 0.21, mats.pipeSteam, 14, 10);
  }
  // Main HP steam inlet header riser reaching West edge (aligns with site flow [-28, a.y, 10.6])
  pipe(g, [
    [cx - 12.6, cy, 10.6],
    [cx - 11.4, cy + aisleDir * 1.4, 10.6],
    [hpX - 1.65, scY, deckZ + 1.95],
  ], 0.34, mats.pipeSteam, 14, 12);
  flange(g, 0.46, 0.14, cx - 12.5, cy, 10.6, 'x', mats.steelGalv);

  // --- LP-to-Generator Coupling Guard ---
  cylHX(g, 0.82, 1.38, cx + 4.9, cy, shaftZ, mats.safetyYellow, 18);
  flange(g, 0.92, 0.12, cx + 4.28, cy, shaftZ, 'x', mats.steelDark);
  flange(g, 0.92, 0.12, cx + 5.52, cy, shaftZ, 'x', mats.steelDark);

  // --- Cylindrical Generator with Ribbed Side Cooler Boxes, Exciter & Bus-Duct Boots ---
  const genX = cx + 8.2;
  cylHX(g, 1.92, 5.2, genX, cy, shaftZ, mats.generatorNavy, 28);
  // Stator stiffening ribs & bolted end-shields
  for (const rx of [-2.6, -1.3, 0.0, 1.3, 2.6]) {
    flange(g, 2.02, 0.14, genX + rx, cy, shaftZ, 'x', mats.turbineDark);
  }
  dishedEnd(g, 1.92, 0.55, genX - 2.6, cy, shaftZ, 'x', -1, mats.turbineDark);
  dishedEnd(g, 1.92, 0.55, genX + 2.6, cy, shaftZ, 'x', 1, mats.turbineDark);
  // Side mounting feet bolted onto East deck soleplate
  for (const sgn of [-1, 1]) {
    box(g, 4.6, 0.58, shaftZ - deckZ - 0.65, genX, cy + sgn * 1.55, deckZ + 0.65, mats.turbineDark);
  }

  // Ribbed H2/Water Side Cooler Boxes (both North and South flanks)
  for (const sgn of [-1, 1]) {
    const cbY = cy + sgn * 2.08;
    box(g, 4.05, 0.72, 2.38, genX, cbY, shaftZ - 1.15, mats.steelDark);
    for (let i = -4; i <= 4; i++) {
      box(g, 0.1, 0.09, 2.1, genX + i * 0.44, cbY + sgn * 0.37, shaftZ - 1.0, mats.aluminum, false);
    }
    // Cooling water inlet/outlet stub pipes beneath cooler box
    for (const dx of [-1.25, 1.25]) {
      pipe(g, [[genX + dx, cbY, shaftZ - 1.15], [genX + dx, cbY, deckZ + 0.12]], 0.11, mats.pipeCw, 8, 8);
    }
  }

  // Brushless Exciter (East end)
  const exX = genX + 3.55;
  cylHX(g, 0.96, 1.55, exX, cy, shaftZ, mats.generatorNavy, 20);
  flange(g, 1.06, 0.12, exX - 0.76, cy, shaftZ, 'x', mats.turbineDark);
  flange(g, 1.06, 0.12, exX + 0.76, cy, shaftZ, 'x', mats.steelDark);
  box(g, 0.2, 1.25, 1.25, exX + 0.82, cy, shaftZ - 0.62, mats.louverDark);
  box(g, 1.2, 1.35, shaftZ - deckZ - 0.7, exX, cy, deckZ + 0.7, mats.turbineDark);
  // Subtle roof warning beacon on generator oil vapor vent? Keep clean: small breather vent pipe
  cylV(g, 0.1, 0.1, 0.95, genX + 2.1, cy + aisleDir * 0.8, shaftZ + 1.82, mats.aluminum, 10);

  // 3-Phase Isolated-Phase Bus-Duct Boots exiting generator
  for (let pIdx = -1; pIdx <= 1; pIdx++) {
    const bx = genX + pIdx * 1.15;
    const by = cy - aisleDir * 1.9;
    // Porcelain-gland boot housing seated solidly on East deck slab
    box(g, 0.56, 0.68, 1.31, bx, by, deckZ + 0.16, mats.steelGalv);
    cylV(g, 0.28, 0.28, 1.05, bx, by, deckZ + 1.4, mats.aluminum, 14);
    flange(g, 0.34, 0.08, bx, by, deckZ + 1.68, 'z', mats.copper);
    // Bus-duct horizontal transition header heading east toward TX-1/TX-2
    pipe(g, [[bx, by, deckZ + 0.95], [bx, by - aisleDir * 1.1, deckZ + 0.95], [cx + 10.6, by - aisleDir * 1.1, deckZ + 0.95]], 0.16, mats.aluminum, 10, 10);
  }
}

// ---------------------------------------------------------------------------
// 2. DIVIDED-WATERBOX SURFACE CONDENSER (40MAG10 / 40MAG20)
// ---------------------------------------------------------------------------
function buildCondenser(g, a, mats, h) {
  const { box, cylV, cylHX, pipe, flange, dishedEnd } = h;
  const cx = a.x;
  const cy = a.y;

  // --- Structural support feet seated cleanly at z = 0 ---
  for (const dx of [-3.6, 0.0, 3.6]) {
    box(g, 0.95, 5.9, 0.42, cx + dx, cy, 0.0, mats.concreteDark);
    for (const sgn of [-1, 1]) {
      const py = cy + sgn * 2.35;
      // Spring-isolator welded steel support foot
      box(g, 0.72, 0.78, 0.88, cx + dx, py, 0.42, mats.steelDark);
      box(g, 0.86, 0.92, 0.12, cx + dx, py, 0.42, mats.safetyYellow, false);
      // Coil spring pack accents
      for (const sx of [-0.22, 0.22]) {
        cylV(g, 0.1, 0.1, 0.48, cx + dx + sx, py + sgn * 0.22, 0.54, mats.steelGalv, 8);
      }
    }
  }

  // --- Main Vacuum Shell Body (dx ∈ [-4.5, +4.5], dy ∈ [-2.8, +2.8], z = 1.25..4.65) ---
  box(g, 9.0, 5.6, 3.38, cx, cy, 1.26, mats.steelBlue);
  // External shell stiffening ribs against vacuum load
  for (let i = -4; i <= 4; i++) {
    const rx = cx + i * 1.02;
    for (const sgn of [-1, 1]) {
      box(g, 0.12, 0.22, 3.34, rx, cy + sgn * 2.84, 1.28, mats.steelDark);
    }
  }
  for (const rz of [1.95, 2.95, 3.95]) {
    for (const sgn of [-1, 1]) {
      box(g, 9.05, 0.2, 0.14, cx, cy + sgn * 2.84, rz, mats.steelDark);
    }
  }

  // Bottom Hotwell trough & condensate extraction nozzle
  box(g, 6.2, 2.8, 0.86, cx, cy, 0.4, mats.turbineDark);
  cylV(g, 0.14, 0.14, 0.72, cx + 2.4, cy + 1.55, 0.55, mats.glassGlow, 10); // hotwell level sight glass
  pipe(g, [[cx + 3.1, cy, 0.78], [cx + 4.9, cy, 0.78]], 0.24, mats.pipeCw, 10, 10);
  flange(g, 0.34, 0.1, cx + 4.9, cy, 0.78, 'x', mats.steelGalv);

  // --- Rectangular Transition Neck (aligned under LP exhaust hood at dx = +0.8!) ---
  const neckX = cx + 0.8;
  box(g, 5.72, 4.58, 2.08, neckX, cy, 4.58, mats.steelBlue);
  // Flared bottom neck collar & top bolted mating flange into LP hood bottom (z = 6.52)
  box(g, 6.08, 4.92, 0.24, neckX, cy, 4.52, mats.steelDark);
  box(g, 6.02, 5.2, 0.22, neckX, cy, 6.38, mats.steelDark);
  // Vertical & horizontal neck stiffening ribs
  for (let i = -3; i <= 3; i++) {
    for (const sgn of [-1, 1]) {
      box(g, 0.12, 0.2, 1.98, neckX + i * 0.84, cy + sgn * 2.34, 4.62, mats.steelDark);
    }
  }
  box(g, 5.88, 4.78, 0.14, neckX, cy, 5.45, mats.steelDark);

  // HP-LP turbine bypass dump sparger header penetrating West side of neck
  pipe(g, [[neckX - 3.65, cy - 1.2, 5.2], [neckX - 2.75, cy - 1.2, 5.2]], 0.24, mats.pipeSteam, 10, 10);
  flange(g, 0.35, 0.1, neckX - 3.62, cy - 1.2, 5.2, 'x', mats.steelGalv);

  // --- Domed Bolted Divided Waterboxes on BOTH Ends (West & East) ---
  for (const xSgn of [-1, 1]) {
    const faceX = cx + xSgn * 4.5;
    // Heavy tubesheet mating flange collar + vertical center divider rib (2 halves)
    box(g, 0.22, 5.88, 3.62, faceX + xSgn * 0.11, cy, 1.15, mats.steelDark);
    // Bolted divider seam down centerline
    box(g, 1.15, 0.18, 3.52, faceX + xSgn * 0.56, cy, 1.2, mats.steelDark);

    // Two side-by-side divided waterbox chambers per end
    for (const ySgn of [-1, 1]) {
      const wy = cy + ySgn * 1.38;
      // Box flange shell
      box(g, 0.92, 2.52, 3.22, faceX + xSgn * 0.56, wy, 1.34, mats.turbineBlue);
      // Horizontal bolted flange collar around dome rim
      flange(g, 1.3, 0.14, faceX + xSgn * 1.02, wy, 2.94, 'x', mats.steelGalv);
      addBoltRing(g, 1.18, 0.042, 0.2, 12, faceX + xSgn * 1.02, wy, 2.94, 'x', mats.aluminum);
      // Domed torispherical end cap (total reach ±6.22 m, well clear of STG beams at -7.6 & +7.5!)
      dishedEnd(g, 1.22, 0.68, faceX + xSgn * 1.02, wy, 2.94, 'x', xSgn, mats.turbineBlue);
      // Maintenance manway hatch bolted on each waterbox dome
      cylHX(g, 0.34, 0.22, faceX + xSgn * 1.62, wy, 2.94, mats.steelGalv, 14);
      addBoltRing(g, 0.28, 0.025, 0.1, 8, faceX + xSgn * 1.72, wy, 2.94, 'x', mats.steelDark);

      // Large-bore flanged CW Inlet (low) & Outlet (high) pipes exiting side of each waterbox
      const pipeX = faceX + xSgn * 0.58;
      const outSign = ySgn;
      const zIn = 2.02;
      const zOut = 3.72;
      const yTip = cy + outSign * 4.02; // Strictly clear of STG aisle stair (inner edge dy=±4.79)

      for (const [pz, isOut] of [[zIn, false], [zOut, true]]) {
        // Horizontal nozzle pipe exiting North/South side of waterbox
        pipe(g, [
          [pipeX, wy + outSign * 1.22, pz],
          [pipeX, yTip - outSign * 0.28, pz],
          [pipeX, yTip, pz - 0.3],
          [pipeX, yTip, 0.2],
        ], 0.32, isOut ? mats.pipeCw : mats.steelTeal, 16, 12);
        // Nozzle weld flange
        flange(g, 0.44, 0.1, pipeX, wy + outSign * 1.3, pz, 'y', mats.steelGalv);
        // Stainless corrugated expansion bellows
        addBellows(g, 0.34, 0.38, 3, pipeX, wy + outSign * 1.62, pz, 'y', mats, h);
        // Flanged motorized CW isolation butterfly valve (4 valves per divided end!)
        addValveUnit(
          g,
          pipeX,
          wy + outSign * 2.1,
          pz,
          'y',
          0.27,
          mats.steelDark,
          mats.orange,
          h,
          mats,
          'z',
          true
        );
        // Floor trench concrete collar at z = 0
        box(g, 0.88, 0.88, 0.24, pipeX, yTip, 0.0, mats.concreteDark);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 3. SPRAY-TRAY DEAERATOR & STORAGE TANK (40LAA10 / 40LAA20)
// ---------------------------------------------------------------------------
function buildDeaerator(g, a, mats, h) {
  const { box, cylV, cylHX, pipe, flange, dishedEnd, railing, ladder, toW } = h;
  const cx = a.x;
  const cy = a.y;
  const r = a.r || 2.3; // 2.3 m
  const drumLen = 9.3; // + 2 * 1.1 dished ends = 11.5 m exact match!
  const lcZ = a.z; // 14.0 m
  const tankBot = lcZ - r; // 11.7 m
  const outerDir = cy < 0 ? -1 : 1; // DA-1 faces South (-1), DA-2 faces North (+1)

  // --- Braced Steel Saddle Frame rising from z = 0 to tank bottom (z = 11.7) ---
  const legXs = [-3.1, 3.1];
  const legYs = [-1.72, 1.72];

  // Concrete anchor plinths + H-columns
  for (const dx of legXs) {
    for (const dy of legYs) {
      box(g, 1.12, 1.12, 0.85, cx + dx, cy + dy, 0.0, mats.concreteDark);
      box(g, 0.62, 0.62, 0.14, cx + dx, cy + dy, 0.85, mats.steelGalv);
      box(g, 0.38, 0.38, 10.45, cx + dx, cy + dy, 0.95, mats.steelDark);
    }
  }

  // Horizontal girders & diagonal X-bracing across 3 structural tiers
  const tiers = [0.95, 4.35, 7.85, 11.25];
  for (let t = 1; t < tiers.length; t++) {
    const zTop = tiers[t];
    const zBot = tiers[t - 1];
    // Longitudinal girders along X
    for (const dy of legYs) {
      addStrut(g, [cx - 3.1, cy + dy, zTop], [cx + 3.1, cy + dy, zTop], 0.28, 0.32, mats.steelDark, toW);
      // X-bracing on North & South faces
      addStrut(g, [cx - 3.1, cy + dy, zBot], [cx + 3.1, cy + dy, zTop], 0.16, 0.16, mats.steel, toW);
      addStrut(g, [cx - 3.1, cy + dy, zTop], [cx + 3.1, cy + dy, zBot], 0.16, 0.16, mats.steel, toW);
    }
    // Transverse girders along Y
    for (const dx of legXs) {
      addStrut(g, [cx + dx, cy - 1.72, zTop], [cx + dx, cy + 1.72, zTop], 0.28, 0.32, mats.steelDark, toW);
      // X-bracing on West & East faces
      addStrut(g, [cx + dx, cy - 1.72, zBot], [cx + dx, cy + 1.72, zTop], 0.16, 0.16, mats.steel, toW);
      addStrut(g, [cx + dx, cy - 1.72, zTop], [cx + dx, cy + 1.72, zBot], 0.16, 0.16, mats.steel, toW);
    }
  }

  // Curved steel saddle cradles clasping storage drum underside
  for (const dx of legXs) {
    box(g, 0.65, 4.15, 0.42, cx + dx, cy, 11.28, mats.steelDark);
    addSaddleSupportX(g, r, cx + dx, cy, 11.55, lcZ, 0.56, mats.steelDark, mats.steelGalv);
  }

  // --- Horizontal Storage Drum with Torispherical Dished Ends ---
  cylHX(g, r, drumLen, cx, cy, lcZ, mats.steelBlue, 32);
  dishedEnd(g, r, 1.1, cx - drumLen / 2, cy, lcZ, 'x', -1, mats.steelBlue);
  dishedEnd(g, r, 1.1, cx + drumLen / 2, cy, lcZ, 'x', 1, mats.steelBlue);

  // Circumferential weld flange bands
  for (const dx of [-4.65, -2.35, 0.0, 2.35, 4.65]) {
    flange(g, r + 0.07, 0.14, cx + dx, cy, lcZ, 'x', mats.steelGalv);
  }
  // End manway hatch on East dished head
  cylHX(g, 0.46, 0.24, cx + drumLen / 2 + 1.05, cy, lcZ, mats.steelGalv, 16);
  addBoltRing(g, 0.39, 0.032, 0.12, 10, cx + drumLen / 2 + 1.15, cy, lcZ, 'x', mats.steelDark);

  // --- Vertical Spray-Tray Dome Column with Top Vent & Relief Valve Stack ---
  const domeX = cx - 0.15;
  cylV(g, 1.38, 1.56, 0.72, domeX, cy, lcZ + r - 0.52, mats.steelGalv, 24);
  cylV(g, 1.18, 1.18, 2.85, domeX, cy, lcZ + r + 0.1, mats.pipeCw, 26);
  flange(g, 1.3, 0.14, domeX, cy, lcZ + r + 1.48, 'z', mats.steelGalv);
  flange(g, 1.3, 0.14, domeX, cy, lcZ + r + 2.95, 'z', mats.steelGalv);
  dishedEnd(g, 1.18, 0.58, domeX, cy, lcZ + r + 2.95, 'z', 1, mats.pipeCw);

  // Top atmospheric vent stack + twin spring safety relief valve (PSV) stacks
  const domeTop = lcZ + r + 3.53;
  cylV(g, 0.13, 0.13, 1.65, domeX, cy, domeTop - 0.05, mats.aluminum, 12);
  cylV(g, 0.24, 0.24, 0.08, domeX, cy, domeTop + 1.62, mats.steelGalv, 12); // rain cap
  for (const dx of [-0.56, 0.56]) {
    cylV(g, 0.14, 0.16, 0.52, domeX + dx, cy, domeTop - 0.12, mats.brass, 10);
    pipe(g, [
      [domeX + dx, cy, domeTop + 0.35],
      [domeX + dx, cy, domeTop + 1.25],
      [domeX + dx * 1.42, cy, domeTop + 1.55],
    ], 0.09, mats.steelRed, 10, 8);
  }
  // Condensate & steam extraction nozzles into dome column (seated solidly into barrel)
  pipe(g, [[domeX - 1.1, cy, lcZ + r + 2.1], [domeX - 2.3, cy, lcZ + r + 2.1], [domeX - 2.3, cy, lcZ + r - 0.18]], 0.2, mats.pipeFw, 12, 10);
  pipe(g, [[domeX + 1.1, cy, lcZ + r + 1.0], [domeX + 2.4, cy, lcZ + r + 1.0], [domeX + 2.4, cy, lcZ + r - 0.18]], 0.24, mats.pipeSteam, 12, 10);

  // --- Upper Grated Catwalk with Yellow Handrails ---
  const cwY = cy + outerDir * 2.95;
  const cwZ = lcZ + 0.72; // EL 14.72 m
  box(g, 9.6, 1.18, 0.12, cx, cwY, cwZ, mats.grating);
  // Cantilever support brackets tying catwalk back to tank saddle girders
  for (const bx of [-3.1, 0.0, 3.1]) {
    addStrut(g, [cx + bx, cy + outerDir * 1.72, 11.25], [cx + bx, cwY + outerDir * 0.45, cwZ], 0.14, 0.14, mats.steelDark, toW);
    addStrut(g, [cx + bx, cy + outerDir * 1.9, cwZ], [cx + bx, cwY + outerDir * 0.52, cwZ], 0.12, 0.14, mats.steelDark, toW);
  }
  // Yellow safety handrails on catwalk (leave ladder gate at cx - 3.85)
  const cwOutY = cwY + outerDir * 0.55;
  railing(g, cx - 4.76, cwY - outerDir * 0.55, cx - 4.76, cwOutY, cwZ + 0.12, 1.1, mats.safetyYellow);
  railing(g, cx + 4.76, cwY - outerDir * 0.55, cx + 4.76, cwOutY, cwZ + 0.12, 1.1, mats.safetyYellow);
  railing(g, cx - 3.25, cwOutY, cx + 4.76, cwOutY, cwZ + 0.12, 1.1, mats.safetyYellow);
  railing(g, cx - 4.76, cwOutY, cx - 4.35, cwOutY, cwZ + 0.12, 1.1, mats.safetyYellow);

  // Upper dome service platform & ladder up from main catwalk
  const dpZ = lcZ + r + 1.48;
  const dpY = cy + outerDir * 1.72;
  box(g, 2.55, 1.15, 0.11, domeX, dpY, dpZ, mats.grating);
  railing(g, domeX - 1.24, dpY + outerDir * 0.52, domeX + 1.24, dpY + outerDir * 0.52, dpZ + 0.11, 1.05, mats.safetyYellow);
  railing(g, domeX - 1.24, dpY - outerDir * 0.5, domeX - 1.24, dpY + outerDir * 0.52, dpZ + 0.11, 1.05, mats.safetyYellow);
  railing(g, domeX + 1.24, dpY - outerDir * 0.5, domeX + 1.24, dpY + outerDir * 0.52, dpZ + 0.11, 1.05, mats.safetyYellow);

  // Full-height caged access ladder on outer clear side
  const ladRot = outerDir < 0 ? 0 : Math.PI;
  ladder(g, cx - 3.8, cwOutY + outerDir * 0.08, 0.0, cwZ + 0.12, ladRot, mats.safetyYellow);
  // Short ladder from main catwalk up to dome platform
  ladder(g, domeX + 1.02, dpY + outerDir * 0.58, cwZ + 0.12, dpZ + 0.11, ladRot, mats.safetyYellow);

  // --- Level-Gauge Standpipe (external magnetic sight-glass bridle) ---
  const lgX = cx + 2.75;
  const lgY = cy + outerDir * 2.58;
  cylV(g, 0.09, 0.09, 3.65, lgX, lgY, lcZ - 1.82, mats.aluminum, 12);
  // Red visual level flag sleeve
  cylV(g, 0.12, 0.12, 0.55, lgX, lgY, lcZ - 0.15, mats.warningRed, 12);
  for (const dz of [-1.55, 1.55]) {
    pipe(g, [[lgX, cy + outerDir * 1.95, lcZ + dz], [lgX, lgY, lcZ + dz]], 0.08, mats.steelGalv, 8, 8);
    flange(g, 0.15, 0.06, lgX, lgY - outerDir * 0.2, lcZ + dz, 'y', mats.steelGalv);
  }

  // Feedwater downcomer standpipe dropping cleanly inside saddle bay to anchor block
  box(g, 1.05, 1.05, 0.45, cx + 1.15, cy, 0.0, mats.concreteDark);
  pipe(g, [[cx + 1.15, cy, tankBot + 0.15], [cx + 1.15, cy, 0.4]], 0.28, mats.pipeFw, 12, 12);
  flange(g, 0.38, 0.12, cx + 1.15, cy, tankBot - 0.25, 'z', mats.steelGalv);
  flange(g, 0.38, 0.12, cx + 1.15, cy, 4.35, 'z', mats.steelGalv);
}

// ---------------------------------------------------------------------------
// 4. PUMP BANKS (40LCB CEPs & 40LAC BFPs)
// ---------------------------------------------------------------------------
function buildPumpBank(g, a, mats, h) {
  const { box, cylV, cylHX, pipe, flange } = h;
  const cx = a.x;
  const cy = a.y;
  const isBfp = a.tag.startsWith('40LAC');

  if (!isBfp) {
    // === 40LCB10/20/30: 3x50% Vertical Can Condensate Extraction Pumps (CEPs) ===
    const padH = 0.56;
    box(g, a.sx, a.sy, padH, cx, cy, 0.0, mats.concrete);
    box(g, a.sx + 0.12, a.sy + 0.12, 0.1, cx, cy, 0.0, mats.concreteDark, false);
    // Corner safety bollards
    for (const sx of [-a.sx / 2 + 0.32, a.sx / 2 - 0.32]) {
      for (const sy of [-a.sy / 2 + 0.32, a.sy / 2 - 0.32]) {
        cylV(g, 0.1, 0.1, 0.92, cx + sx, cy + sy, padH, mats.safetyYellow, 10);
      }
    }

    // Common suction manifold header (West) & common discharge header (East)
    const sucX = cx - 2.55;
    const disX = cx + 2.25;
    pipe(g, [[sucX, cy - 4.35, 1.18], [sucX, cy + 4.35, 1.18]], 0.28, mats.pipeCw, 12, 12);
    flange(g, 0.38, 0.1, sucX, cy - 4.32, 1.18, 'y', mats.steelGalv);
    flange(g, 0.38, 0.1, sucX, cy + 4.32, 1.18, 'y', mats.steelGalv);
    pipe(g, [[disX, cy - 4.35, 1.65], [disX, cy + 4.35, 1.65]], 0.26, mats.pipeFw, 12, 12);
    flange(g, 0.36, 0.1, disX, cy - 4.32, 1.65, 'y', mats.steelGalv);
    flange(g, 0.36, 0.1, disX, cy + 4.32, 1.65, 'y', mats.steelGalv);
    // Header saddle supports seated on pad
    for (const hy of [-3.9, 3.9]) {
      box(g, 0.35, 0.28, 0.62, sucX, cy + hy, padH, mats.steelDark);
      box(g, 0.35, 0.28, 1.09, disX, cy + hy, padH, mats.steelDark);
    }

    // 3 distinct vertical can pumps
    for (let i = -1; i <= 1; i++) {
      const px = cx - 0.55;
      const py = cy + i * 3.0;
      // Bolted recessed can mounting flange
      flange(g, 0.86, 0.14, px, py, padH + 0.07, 'z', mats.steelGalv);
      addBoltRing(g, 0.74, 0.032, 0.18, 10, px, py, padH + 0.07, 'z', mats.steelDark);
      // Vertical can barrel & discharge head casting
      cylV(g, 0.56, 0.56, 1.28, px, py, padH + 0.14, mats.turbineBlue, 20);
      flange(g, 0.66, 0.12, px, py, padH + 1.4, 'z', mats.steelGalv);

      // Suction spool from West header with isolation valve
      pipe(g, [[sucX, py, 1.18], [px - 0.52, py, 1.18]], 0.2, mats.pipeCw, 8, 10);
      addValveUnit(g, sucX + 0.78, py, 1.18, 'x', 0.18, mats.steelDark, mats.safetyYellow, h, mats, 'z', false);

      // Discharge elbow flange curving East to common header with check & MOV valve
      pipe(g, [
        [px + 0.45, py, 1.65],
        [disX, py, 1.65],
      ], 0.19, mats.pipeFw, 10, 10);
      flange(g, 0.29, 0.08, px + 0.58, py, 1.65, 'x', mats.steelGalv);
      addValveUnit(g, px + 1.65, py, 1.65, 'x', 0.17, mats.steelDark, mats.orange, h, mats, 'z', true);

      // Open lantern motor stool exposing stainless shaft & coupling
      for (let k = 0; k < 4; k++) {
        const ang = (k * Math.PI) / 2 + Math.PI / 4;
        box(g, 0.09, 0.09, 0.56, px + Math.cos(ang) * 0.36, py + Math.sin(ang) * 0.36, padH + 1.46, mats.turbineDark);
      }
      cylV(g, 0.12, 0.12, 0.56, px, py, padH + 1.46, mats.aluminum, 12);
      flange(g, 0.2, 0.08, px, py, padH + 1.72, 'z', mats.safetyYellow);
      flange(g, 0.52, 0.1, px, py, padH + 2.02, 'z', mats.steelDark);

      // Vertical finned drive motor
      const motZ = padH + 2.08;
      cylV(g, 0.46, 0.46, 1.18, px, py, motZ, mats.generatorNavy, 20);
      addMotorFinsV(g, 0.46, 1.02, 12, px, py, motZ + 0.08, mats.steelDark);
      // Fan cowl dome & lift eye
      cylV(g, 0.38, 0.46, 0.24, px, py, motZ + 1.18, mats.turbineDark, 18);
      // Terminal junction box
      box(g, 0.3, 0.34, 0.36, px + 0.48, py, motZ + 0.45, mats.steelDark);
    }

    // Small local pressure-gauge stand
    cylV(g, 0.05, 0.05, 1.45, cx + 1.15, cy - 4.35, padH, mats.aluminum, 8);
    cylHX(g, 0.14, 0.08, cx + 1.15, cy - 4.35, padH + 1.5, mats.brass, 12);
  } else {
    // === 40LAC10/20/30: 3x50% Horizontal Multistage Barrel Boiler Feed Pumps (BFPs) ===
    const padH = 0.65;
    box(g, a.sx, a.sy, padH, cx, cy, 0.0, mats.concrete);
    box(g, a.sx + 0.16, a.sy + 0.16, 0.14, cx, cy, 0.0, mats.concreteDark, false);
    for (const sx of [-a.sx / 2 + 0.35, a.sx / 2 - 0.35]) {
      for (const sy of [-a.sy / 2 + 0.35, a.sy / 2 - 0.35]) {
        cylV(g, 0.11, 0.11, 0.96, cx + sx, cy + sy, padH, mats.safetyYellow, 10);
      }
    }

    // Common suction header (West overhead) & HP discharge header (Mid overhead)
    const sucX = cx - 3.65;
    const disX = cx - 0.55;
    pipe(g, [[sucX, cy - 4.85, 2.95], [sucX, cy + 4.85, 2.95]], 0.27, mats.pipeFw, 12, 12);
    flange(g, 0.37, 0.12, sucX, cy - 4.8, 2.95, 'y', mats.steelGalv);
    flange(g, 0.37, 0.12, sucX, cy + 4.8, 2.95, 'y', mats.steelGalv);

    pipe(g, [[disX, cy - 4.85, 3.65], [disX, cy + 4.85, 3.65]], 0.25, mats.pipeFw, 12, 12);
    flange(g, 0.35, 0.12, disX, cy - 4.8, 3.65, 'y', mats.steelGalv);
    flange(g, 0.35, 0.12, disX, cy + 4.8, 3.65, 'y', mats.steelGalv);

    // Header stanchion support frames at ends
    for (const hy of [-4.75, 4.75]) {
      box(g, 0.26, 0.26, 2.3, sucX, cy + hy, padH, mats.steelDark);
      box(g, 0.26, 0.26, 3.0, disX, cy + hy, padH, mats.steelDark);
    }

    // 3 distinct horizontal multistage BFP skids
    for (let i = -1; i <= 1; i++) {
      const py = cy + i * 3.35;
      // Grouted plinth + heavy steel baseplate skid
      box(g, 7.65, 2.08, 0.22, cx + 0.1, py, padH, mats.concreteDark);
      box(g, 7.25, 1.88, 0.18, cx + 0.1, py, padH + 0.22, mats.steelDark);
      const axisZ = padH + 1.18; // 1.83 m centerline

      // Multistage barrel casing (dx = -1.75)
      const pX = cx - 1.75;
      cylHX(g, 0.64, 2.52, pX, py, axisZ, mats.turbineBlue, 22);
      // Heavy bolted tie-bolt clamping rings
      for (const rx of [-1.2, -0.4, 0.4, 1.2]) {
        flange(g, 0.78, 0.13, pX + rx, py, axisZ, 'x', mats.steelGalv);
      }
      // 8 circumferential full-length steel tie-bolts spanning barrel
      for (let b = 0; b < 8; b++) {
        const ang = (b / 8) * Math.PI * 2 + Math.PI / 8;
        cylHX(g, 0.042, 2.74, pX, py + Math.cos(ang) * 0.7, axisZ + Math.sin(ang) * 0.7, mats.aluminum, 6);
      }
      // Inboard & outboard bearing pedestals
      for (const bx of [-1.52, 1.48]) {
        box(g, 0.46, 0.72, 0.96, pX + bx, py, padH + 0.4, mats.turbineDark);
        cylHX(g, 0.26, 0.42, pX + bx, py, axisZ, mats.steelDark, 12);
      }
      // Pump mounting feet
      box(g, 2.2, 1.42, 0.45, pX, py, padH + 0.4, mats.turbineDark);

      // Suction flanged elbow up to common suction header
      pipe(g, [
        [pX - 0.85, py, axisZ + 0.5],
        [pX - 0.85, py, 2.95],
        [sucX, py, 2.95],
      ], 0.2, mats.pipeFw, 12, 10);
      flange(g, 0.3, 0.09, pX - 0.85, py, axisZ + 0.62, 'z', mats.steelGalv);
      addValveUnit(g, sucX + 0.52, py, 2.95, 'x', 0.16, mats.steelDark, mats.safetyYellow, h, mats, 'z', false);

      // Discharge flanged elbow up through check/ARC valve body into HP header
      pipe(g, [
        [pX + 0.85, py, axisZ + 0.5],
        [pX + 0.85, py, 3.65],
        [disX, py, 3.65],
      ], 0.19, mats.pipeFw, 12, 10);
      flange(g, 0.29, 0.09, pX + 0.85, py, axisZ + 0.62, 'z', mats.steelGalv);
      // Heavy inline check valve + minimum-flow ARC valve body centered on vertical riser
      addValveUnit(g, pX + 0.85, py, 2.92, 'z', 0.18, mats.steelGalv, mats.brass, h, mats, 'y-', false);

      // Flexible coupling guard between BFP and VFD motor
      cylHX(g, 0.36, 0.72, cx + 0.15, py, axisZ, mats.safetyYellow, 16);

      // Finned VFD Drive Motor (dx = +1.95)
      const mX = cx + 1.95;
      cylHX(g, 0.68, 2.48, mX, py, axisZ, mats.generatorNavy, 22);
      addMotorFinsX(g, 0.68, 2.1, 14, mX, py, axisZ, mats.steelDark);
      flange(g, 0.72, 0.12, mX - 1.24, py, axisZ, 'x', mats.turbineDark);
      flange(g, 0.72, 0.12, mX + 1.24, py, axisZ, 'x', mats.turbineDark);
      // Top air-heat-exchanger hood & side HV terminal box
      box(g, 1.75, 1.05, 0.48, mX, py, axisZ + 0.64, mats.turbineDark);
      box(g, 0.65, 0.46, 0.62, mX - 0.45, py - 0.82, axisZ - 0.25, mats.steelDark);
      // Orange VFD service band
      flange(g, 0.7, 0.16, mX + 0.65, py, axisZ, 'x', mats.orange);
      // Motor mounting feet
      box(g, 2.1, 1.48, 0.45, mX, py, padH + 0.4, mats.turbineDark);
    }
  }
}

// ---------------------------------------------------------------------------
// 5. FEEDWATER HEATER BANKS (40LCD LP-FWH & 40LAD HP-FWH)
// ---------------------------------------------------------------------------
function buildFWHBank(g, a, mats, h) {
  const { box, cylV, cylHX, pipe, flange, dishedEnd, railing, ladder, toW } = h;
  const cx = a.x;
  const cy = a.y;
  const deckZ = a.z; // 6.0 m
  const isHp = a.tag.startsWith('40LAD');
  const shellR = isHp ? 1.2 : 1.08;
  const shellMat = isHp ? mats.turbineBlue : mats.steelTeal;
  const hw = a.sx / 2 - 0.55; // 3.7 m column X offset
  const hd = a.sy / 2 - 0.55; // 4.45 m column Y offset

  // --- X-Braced Steel Deck Frame rising from z = 0 to deckZ (6.0 m) ---
  const colXs = [-hw, hw];
  const colYs = [-hd, 0.0, hd];

  for (const dx of colXs) {
    for (const dy of colYs) {
      box(g, 0.92, 0.92, 0.68, cx + dx, cy + dy, 0.0, mats.concreteDark);
      box(g, 0.56, 0.56, 0.1, cx + dx, cy + dy, 0.68, mats.steelGalv);
      box(g, 0.34, 0.34, deckZ - 0.78, cx + dx, cy + dy, 0.78, mats.steelDark);
    }
  }

  // Horizontal tie beams & diagonal X-bracing on two vertical tiers
  const zTiers = [0.85, 3.3, deckZ - 0.15];
  for (let t = 1; t < zTiers.length; t++) {
    const zB = zTiers[t - 1];
    const zT = zTiers[t];
    // Longitudinal girders & X-braces along Y
    for (const dx of colXs) {
      for (let yi = 0; yi < colYs.length - 1; yi++) {
        const y1 = cy + colYs[yi];
        const y2 = cy + colYs[yi + 1];
        addStrut(g, [cx + dx, y1, zT], [cx + dx, y2, zT], 0.24, 0.28, mats.steelDark, toW);
        addStrut(g, [cx + dx, y1, zB], [cx + dx, y2, zT], 0.14, 0.14, mats.steel, toW);
        addStrut(g, [cx + dx, y1, zT], [cx + dx, y2, zB], 0.14, 0.14, mats.steel, toW);
      }
    }
    // Transverse girders & X-braces along X (North & South end frames)
    for (const dy of [-hd, hd]) {
      addStrut(g, [cx - hw, cy + dy, zT], [cx + hw, cy + dy, zT], 0.24, 0.28, mats.steelDark, toW);
      addStrut(g, [cx - hw, cy + dy, zB], [cx + hw, cy + dy, zT], 0.14, 0.14, mats.steel, toW);
      addStrut(g, [cx - hw, cy + dy, zT], [cx + hw, cy + dy, zB], 0.14, 0.14, mats.steel, toW);
    }
    // Mid-bay transverse beam
    addStrut(g, [cx - hw, cy, zT], [cx + hw, cy, zT], 0.22, 0.26, mats.steelDark, toW);
  }

  // Grated deck plate + perimeter yellow safety railings (ladder gap on South-West)
  box(g, a.sx, a.sy, 0.16, cx, cy, deckZ - 0.08, mats.grating);
  const rZ = deckZ + 0.08;
  const rx1 = cx - a.sx / 2 + 0.08;
  const rx2 = cx + a.sx / 2 - 0.08;
  const ry1 = cy - a.sy / 2 + 0.08;
  const ry2 = cy + a.sy / 2 - 0.08;
  railing(g, rx1, ry2, rx2, ry2, rZ, 1.1, mats.safetyYellow);
  railing(g, rx1, ry1, rx1, ry2, rZ, 1.1, mats.safetyYellow);
  railing(g, rx2, ry1, rx2, ry2, rZ, 1.1, mats.safetyYellow);
  railing(g, rx1, ry1, cx - 3.35, ry1, rZ, 1.1, mats.safetyYellow);
  railing(g, cx - 2.35, ry1, rx2, ry1, rZ, 1.1, mats.safetyYellow);
  // Caged vertical access ladder mounted on South edge (rotY = 0)
  ladder(g, cx - 2.85, ry1 - 0.08, 0.0, rZ, 0, mats.safetyYellow);

  // --- Two Horizontal Shell-and-Tube Heat Exchangers ---
  const axisZ = rZ + shellR + 0.56;
  const heaterYs = [cy - 2.15, cy + 2.15];
  const drainHdrZ = rZ + 0.42;

  // Common drain header running beneath exchangers
  pipe(g, [[cx + 1.2, cy - 3.3, drainHdrZ], [cx + 1.2, cy + 3.3, drainHdrZ]], 0.14, mats.pipeFw, 10, 8);

  for (const hy of heaterYs) {
    // Twin steel saddle cradles seated on deck
    addSaddleSupportX(g, shellR, cx - 1.35, hy, rZ, axisZ, 0.34, mats.steelDark, mats.steelGalv);
    addSaddleSupportX(g, shellR, cx + 1.65, hy, rZ, axisZ, 0.34, mats.steelDark, mats.steelGalv);

    // Main cylindrical tube-shell barrel (dx = +0.35, len = 4.9)
    cylHX(g, shellR, 4.9, cx + 0.35, hy, axisZ, shellMat, 26);
    for (const gx of [-1.25, 0.35, 1.95]) {
      flange(g, shellR + 0.06, 0.12, cx + gx, hy, axisZ, 'x', mats.steelGalv);
    }

    // West heavy bolted channel bonnet & tubesheet girth flange
    const flX = cx - 2.12;
    flange(g, shellR + (isHp ? 0.2 : 0.14), isHp ? 0.26 : 0.16, flX, hy, axisZ, 'x', mats.steelGalv);
    addBoltRing(g, shellR + (isHp ? 0.12 : 0.08), 0.036, isHp ? 0.34 : 0.22, 16, flX, hy, axisZ, 'x', mats.steelDark);
    cylHX(g, shellR * 0.98, 1.0, flX - 0.54, hy, axisZ, mats.turbineDark, 24);
    if (isHp) {
      // Heavy HP flat bolted end cover
      flange(g, shellR + 0.16, 0.24, flX - 1.08, hy, axisZ, 'x', mats.steelGalv);
      addBoltRing(g, shellR + 0.08, 0.038, 0.3, 14, flX - 1.12, hy, axisZ, 'x', mats.aluminum);
    } else {
      // Bolted LP dished bonnet cover
      dishedEnd(g, shellR * 0.98, 0.55, flX - 1.04, hy, axisZ, 'x', -1, mats.turbineDark);
    }

    // East rear torispherical dished end
    flange(g, shellR + 0.08, 0.12, cx + 2.8, hy, axisZ, 'x', mats.steelGalv);
    dishedEnd(g, shellR, 0.68, cx + 2.8, hy, axisZ, 'x', 1, shellMat);

    // Extraction steam top nozzle + NRV isolation valve (HP gets taller desuperheat shroud!)
    const extH = isHp ? 1.15 : 0.78;
    cylV(g, 0.32, 0.38, extH, cx + 0.95, hy, axisZ + shellR - 0.22, mats.pipeSteam, 14);
    flange(g, 0.42, 0.1, cx + 0.95, hy, axisZ + shellR + extH - 0.22, 'z', mats.steelGalv);
    if (isHp) {
      cylV(g, 0.42, 0.42, 0.48, cx + 0.95, hy, axisZ + shellR + 0.12, mats.steelGalv, 16);
    }

    // Drain cooler stub exiting bottom into common drain manifold
    pipe(g, [
      [cx + 1.2, hy, axisZ - shellR + 0.1],
      [cx + 1.2, hy, drainHdrZ],
    ], 0.13, mats.pipeFw, 8, 8);
    flange(g, 0.2, 0.07, cx + 1.2, hy, axisZ - shellR - 0.12, 'z', mats.steelGalv);

    // Vertical feedwater inlet/outlet nozzle risers from channel bonnet up to bypass manifold
    const manZ = axisZ + shellR + 0.62;
    pipe(g, [
      [flX - 0.54, hy, axisZ + shellR * 0.72],
      [flX - 0.54, hy, manZ],
    ], 0.2, mats.pipeFw, 8, 10);
    flange(g, 0.29, 0.09, flX - 0.54, hy, axisZ + shellR * 0.95, 'z', mats.steelGalv);
  }

  // --- 3-Valve Maintenance Bypass Manifold Piping (elevated across West channel bonnets) ---
  const mX = cx - 2.66;
  const manZ = axisZ + shellR + 0.62;
  pipe(g, [[mX, cy - 3.35, manZ], [mX, cy + 3.35, manZ]], 0.22, mats.pipeFw, 12, 12);
  // Central bypass cross-tie upper U-loop
  pipe(g, [
    [mX, cy - 0.75, manZ],
    [mX, cy - 0.75, manZ + 0.72],
    [mX, cy + 0.75, manZ + 0.72],
    [mX, cy + 0.75, manZ],
  ], 0.18, mats.pipeFw, 12, 10);
  // 3 explicit maintenance bypass valves (Inlet ISO, Outlet ISO, Central Bypass!)
  addValveUnit(g, mX, cy - 1.55, manZ, 'y', 0.18, mats.steelDark, mats.safetyYellow, h, mats, 'z', false);
  addValveUnit(g, mX, cy + 1.55, manZ, 'y', 0.18, mats.steelDark, mats.safetyYellow, h, mats, 'z', false);
  addValveUnit(g, mX, cy, manZ + 0.72, 'y', 0.16, mats.steelRed, mats.orange, h, mats, 'z', false);
}

// ---------------------------------------------------------------------------
// 6. INTEGRATED DCS / EPMS / DCIM CONTROL ROOM (80DCS10/20)
// ---------------------------------------------------------------------------
function buildControlRoom(g, a, mats, h) {
  const { box, cylV, railing, registerFan, toW } = h;
  const cx = a.x;
  const cy = a.y;
  const w = a.sx; // 14 m
  const d = a.sy; // 16 m
  const plH = 0.72;

  // --- Concrete Plinth seated at z = 0 ---
  box(g, w + 0.6, d + 0.6, plH, cx, cy, 0.0, mats.concrete);
  box(g, w + 0.72, d + 0.72, 0.16, cx, cy, 0.0, mats.concreteDark, false);

  // --- Ground Floor Architectural Corrugated Cladding (EL 0.72..4.48) ---
  const gfH = 3.76;
  box(g, w - 0.16, d - 0.16, gfH, cx, cy, plH, mats.steelDark);
  // Vertical corrugated architectural ribs & structural corner pilasters
  for (let rx = -w / 2 + 0.45; rx <= w / 2 - 0.45; rx += 1.45) {
    for (const sgn of [-1, 1]) {
      box(g, 0.16, 0.1, gfH - 0.15, cx + rx, cy + sgn * (d / 2 - 0.04), plH + 0.08, mats.steel, false);
    }
  }
  for (let ry = -d / 2 + 0.55; ry <= d / 2 - 0.55; ry += 1.5) {
    for (const sgn of [-1, 1]) {
      box(g, 0.1, 0.16, gfH - 0.15, cx + sgn * (w / 2 - 0.04), cy + ry, plH + 0.08, mats.steel, false);
    }
  }
  // Structural corner piers (full height)
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      box(g, 1.35, 1.35, 7.65, cx + sx * (w / 2 - 0.68), cy + sy * (d / 2 - 0.68), plH, mats.steelDark);
      box(g, 1.42, 0.14, 7.65, cx + sx * (w / 2 - 0.68), cy + sy * (d / 2 + 0.01), plH, mats.aluminum, false);
    }
  }
  // Louvered cable/equipment room ventilation banks (North & East walls)
  box(g, 4.4, 0.16, 1.65, cx + 1.5, cy + d / 2 - 0.02, plH + 1.15, mats.louverDark);
  box(g, 0.16, 4.8, 1.65, cx + w / 2 - 0.02, cy + 1.2, plH + 1.15, mats.louverDark);
  // Overhead galvanized cable-tray riser stubs entering West wall (toward STG/FWH)
  for (const dy of [-2.4, 2.4]) {
    box(g, 1.35, 0.72, 0.18, cx - w / 2 - 0.62, cy + dy, plH + 2.85, mats.cableTray);
  }

  // Mid architectural spandrel fascia band separating floors
  box(g, w + 0.28, d + 0.28, 0.44, cx, cy, plH + gfH, mats.concrete);

  // --- Second Floor: Recessed Curtain-Wall Window Band & Glowing Control-Screen Interior ---
  const fl2Z = plH + gfH + 0.44; // 4.92 m
  const fl2H = 2.86; // up to 7.78 m

  // Interior floor & ceiling slabs
  box(g, w - 1.2, d - 1.2, 0.18, cx, cy, fl2Z, mats.rackDark, false);
  box(g, w - 1.2, d - 1.2, 0.18, cx, cy, fl2Z + fl2H - 0.18, mats.steelDark, false);
  // Interior ceiling linear lights
  for (const ly of [-3.4, 0.0, 3.4]) {
    box(g, w - 3.6, 0.34, 0.06, cx, cy + ly, fl2Z + fl2H - 0.22, mats.glassGlow, false);
  }

  // Interior SCADA / DCS curved video wall (visible through glass from every side!)
  box(g, 0.42, 7.6, 1.95, cx - 2.2, cy + 0.2, fl2Z + 0.72, mats.rackDark, false);
  // Multi-panel glowing control monitors on both sides of video wall
  for (let i = -2; i <= 2; i++) {
    const pMat = i % 2 === 0 ? mats.ledTeal : mats.ledBlue;
    box(g, 0.06, 1.28, 0.85, cx - 1.96, cy + 0.2 + i * 1.44, fl2Z + 1.15, pMat, false);
    box(g, 0.06, 1.28, 0.85, cx - 2.44, cy + 0.2 + i * 1.44, fl2Z + 1.15, mats.glassGlow, false);
  }
  // Dual operator console desk rows with glowing monitor strips
  for (const dx of [0.8, 3.2]) {
    box(g, 0.95, 6.8, 0.78, cx + dx, cy + 0.2, fl2Z + 0.18, mats.rackDark, false);
    for (let i = -2; i <= 2; i++) {
      box(g, 0.12, 0.82, 0.38, cx + dx - 0.28, cy + 0.2 + i * 1.32, fl2Z + 1.0, i % 2 === 0 ? mats.ledBlue : mats.ledTeal, false);
    }
  }

  // Recessed tinted curtain-wall glazing around all 4 sides
  box(g, w - 0.62, d - 0.62, fl2H, cx, cy, fl2Z, mats.glass, false);

  // Crisp vertical aluminum mullions & horizontal transom bars outside the recessed glass
  const transomZ = fl2Z + 1.55;
  for (const sgn of [-1, 1]) {
    const my = cy + sgn * (d / 2 - 0.22);
    box(g, w - 2.6, 0.12, 0.1, cx, my, transomZ, mats.aluminum, false);
    for (let mx = -w / 2 + 1.7; mx <= w / 2 - 1.7; mx += 1.75) {
      box(g, 0.1, 0.16, fl2H, cx + mx, my, fl2Z, mats.aluminum, false);
    }
    const mxWall = cx + sgn * (w / 2 - 0.22);
    box(g, 0.12, d - 2.6, 0.1, mxWall, cy, transomZ, mats.aluminum, false);
    for (let myOff = -d / 2 + 1.7; myOff <= d / 2 - 1.7; myOff += 1.8) {
      box(g, 0.16, 0.1, fl2H, mxWall, cy + myOff, fl2Z, mats.aluminum, false);
    }
  }

  // --- Roof Membrane, Parapet Walls & Flashing Cap ---
  const roofZ = fl2Z + fl2H; // 7.78 m
  box(g, w, d, 0.34, cx, cy, roofZ, mats.concreteDark);
  const parZ = roofZ + 0.34; // 8.12 m
  const parH = 0.62;
  const parT = 0.38;
  // 4 perimeter parapet walls
  box(g, w + 0.12, parT, parH, cx, cy - d / 2 + parT / 2 - 0.04, parZ, mats.steelDark);
  box(g, w + 0.12, parT, parH, cx, cy + d / 2 - parT / 2 + 0.04, parZ, mats.steelDark);
  box(g, parT, d + 0.12, parH, cx - w / 2 + parT / 2 - 0.04, cy, parZ, mats.steelDark);
  box(g, parT, d + 0.12, parH, cx + w / 2 - parT / 2 + 0.04, cy, parZ, mats.steelDark);
  // Crisp bright metallic parapet coping flashing cap
  const flCapZ = parZ + parH;
  box(g, w + 0.28, parT + 0.16, 0.09, cx, cy - d / 2 + parT / 2 - 0.04, flCapZ, mats.aluminum, false);
  box(g, w + 0.28, parT + 0.16, 0.09, cx, cy + d / 2 - parT / 2 + 0.04, flCapZ, mats.aluminum, false);
  box(g, parT + 0.16, d + 0.28, 0.09, cx - w / 2 + parT / 2 - 0.04, cy, flCapZ, mats.aluminum, false);
  box(g, parT + 0.16, d + 0.28, 0.09, cx + w / 2 - parT / 2 + 0.04, cy, flCapZ, mats.aluminum, false);

  // --- Rooftop HVAC Package Units (RTUs) with Spinning Condenser Fans ---
  for (const rtuY of [-3.35, 3.15]) {
    const ry = cy + rtuY;
    const rx = cx + 0.45;
    // Steel roof curb frame
    box(g, 5.15, 2.75, 0.28, rx, ry, parZ, mats.steelDark);
    // Insulated RTU air-handler cabinet
    box(g, 4.95, 2.55, 1.48, rx, ry, parZ + 0.28, mats.boilerLagging);
    // Louvered intake ends
    box(g, 0.12, 1.9, 1.05, rx - 2.48, ry, parZ + 0.5, mats.louverDark);
    box(g, 0.12, 1.9, 1.05, rx + 2.48, ry, parZ + 0.5, mats.louverDark);
    // Service access panel doors
    box(g, 1.25, 0.08, 1.08, rx - 0.75, ry - 1.28, parZ + 0.46, mats.steel, false);
    box(g, 1.25, 0.08, 1.08, rx + 0.95, ry - 1.28, parZ + 0.46, mats.steel, false);
    // Supply/return gooseneck duct drops
    box(g, 0.95, 0.85, 0.72, rx - 2.95, ry, parZ + 0.75, mats.aluminum);
    box(g, 0.95, 0.85, 0.78, rx - 2.95, ry, parZ, mats.aluminum);
    // Twin circular top condenser fan shrouds + spinning rotors
    for (const fx of [-1.15, 1.15]) {
      const fz = parZ + 1.76;
      cylV(g, 0.64, 0.68, 0.24, rx + fx, ry, fz, mats.steelDark, 18);
      const rotor = new THREE.Group();
      rotor.position.set(rx + fx, fz + 0.18, -ry);
      for (let b = 0; b < 4; b++) {
        const bl = new THREE.Mesh(_unitBox, mats.aluminum);
        bl.scale.set(1.06, 0.035, 0.16);
        bl.rotation.y = (b * Math.PI) / 4;
        rotor.add(bl);
      }
      g.add(rotor);
      registerFan(rotor, 4.4, 'y');
    }
  }

  // Roof access hatch & SCADA telemetry mast w/ blinking beacon
  box(g, 1.6, 1.6, 0.52, cx - 4.4, cy + 5.2, parZ, mats.steelDark);
  railing(g, cx - 5.3, cy + 4.3, cx - 3.5, cy + 4.3, parZ, 0.95, mats.safetyYellow);
  cylV(g, 0.09, 0.14, 3.8, cx - 4.8, cy - 5.2, parZ, mats.steelGalv, 10);
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 10),
    mats.warningRed
  );
  beacon.position.set(cx - 4.8, parZ + 3.92, -(cy - 5.2));
  beacon.userData.isBeacon = true;
  g.add(beacon);

  // --- Exterior Steel Entry Canopy, Steps & Double Personnel Door (South Face) ---
  const entY = cy - d / 2;
  // Concrete landing porch & 3 stepped treads descending to grade z = 0
  box(g, 4.6, 2.1, plH, cx, entY - 1.15, 0.0, mats.concrete);
  box(g, 4.2, 0.45, plH * 0.66, cx, entY - 2.38, 0.0, mats.concrete);
  box(g, 4.2, 0.45, plH * 0.33, cx, entY - 2.82, 0.0, mats.concrete);
  // Porch handrails
  railing(g, cx - 2.22, entY - 0.2, cx - 2.22, entY - 2.1, plH, 1.0, mats.safetyYellow);
  railing(g, cx + 2.22, entY - 0.2, cx + 2.22, entY - 2.1, plH, 1.0, mats.safetyYellow);

  // Double personnel door with vision glass & aluminum frame
  box(g, 2.48, 0.24, 2.55, cx, entY - 0.02, plH, mats.steelDark);
  box(g, 1.06, 0.08, 2.32, cx - 0.56, entY - 0.12, plH + 0.04, mats.steel, false);
  box(g, 1.06, 0.08, 2.32, cx + 0.56, entY - 0.12, plH + 0.04, mats.steel, false);
  box(g, 0.62, 0.06, 1.12, cx - 0.56, entY - 0.15, plH + 1.08, mats.glass, false);
  box(g, 0.62, 0.06, 1.12, cx + 0.56, entY - 0.15, plH + 1.08, mats.glass, false);
  // Aluminum push bars
  box(g, 0.72, 0.08, 0.06, cx - 0.56, entY - 0.2, plH + 0.98, mats.aluminum, false);
  box(g, 0.72, 0.08, 0.06, cx + 0.56, entY - 0.2, plH + 0.98, mats.aluminum, false);

  // Cantilevered steel entry canopy with tension tie-rods & soffit light
  const canY = entY - 1.48;
  const canZ = plH + 2.86;
  box(g, 5.2, 2.75, 0.2, cx, canY, canZ, mats.steelDark);
  box(g, 5.32, 2.87, 0.07, cx, canY, canZ + 0.2, mats.aluminum, false);
  box(g, 3.8, 0.35, 0.05, cx, canY + 0.2, canZ - 0.03, mats.glassGlow, false);
  // Diagonal tension tie-rods back up to spandrel fascia
  for (const sx of [-2.25, 2.25]) {
    addStrut(g, [cx + sx, entY - 0.1, canZ + 1.05], [cx + sx, entY - 2.55, canZ + 0.16], 0.06, 0.06, mats.steelGalv, toW);
  }
  // Yellow safety bollards flanking the entry steps
  for (const bx of [-2.35, 2.35]) {
    cylV(g, 0.1, 0.1, 0.95, cx + bx, entY - 2.65, 0.0, mats.safetyYellow, 10);
  }

  // Secondary West-side emergency exit door + mini rain hood + concrete landing pad
  box(g, 1.35, 1.9, plH, cx - w / 2 - 0.68, cy - 3.8, 0.0, mats.concrete);
  box(g, 0.2, 1.38, 2.35, cx - w / 2 - 0.02, cy - 3.8, plH, mats.steelDark);
  box(g, 0.08, 1.12, 2.2, cx - w / 2 - 0.1, cy - 3.8, plH + 0.04, mats.steel, false);
  box(g, 1.25, 1.85, 0.14, cx - w / 2 - 0.62, cy - 3.8, plH + 2.48, mats.steelDark);
}

/**
 * Shared builder entrypoint for Turbine & Feedwater Hall assets.
 * Returns a THREE.Group positioned at world origin (0,0,0) with parts placed in site coordinates,
 * or null if asset.type is not handled by this builder.
 */
export function buildTurbineFWAsset(asset, mats, helpers) {
  if (!asset || !SUPPORTED_TYPES.has(asset.type)) return null;
  const g = new THREE.Group();
  g.name = `asset_${asset.tag}`;

  switch (asset.type) {
    case 'stg':
      buildSTG(g, asset, mats, helpers);
      break;
    case 'condenser':
      buildCondenser(g, asset, mats, helpers);
      break;
    case 'deaerator':
      buildDeaerator(g, asset, mats, helpers);
      break;
    case 'pump_bank':
      buildPumpBank(g, asset, mats, helpers);
      break;
    case 'fwh_bank':
      buildFWHBank(g, asset, mats, helpers);
      break;
    case 'control_room':
      buildControlRoom(g, asset, mats, helpers);
      break;
    default:
      return null;
  }

  return g;
}
