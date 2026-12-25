import * as THREE from 'three';

/**
 * Convert site coordinates (meters: X=East, Y=North, Z=Up)
 * to Three.js world coordinates (X=East, Y=Up, Z=South).
 */
export function toW(x, y, z = 0) {
  return new THREE.Vector3(x, z, -y);
}

function makePlumeTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, size * 0.06, cx, cx, size * 0.48);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.32, 'rgba(241, 245, 249, 0.62)');
  grad.addColorStop(0.68, 'rgba(226, 232, 240, 0.22)');
  grad.addColorStop(1.0, 'rgba(226, 232, 240, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Factory returning the shared builder helper contract bound to a Three.js scene.
 */
export function createHelpers(scene) {
  const fanRotors = [];
  const dcRoofs = [];
  const plumes = [];
  const plumeTex = makePlumeTexture();

  // Geometry cache to reduce redundant buffers when repeating bolts, rails, rungs, etc.
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);

  function box(p, sx, sy, sz, lx, ly, lz, mat, cast = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sz, sy), mat);
    m.position.set(lx, lz + sz / 2, -ly);
    m.castShadow = cast;
    m.receiveShadow = true;
    p.add(m);
    return m;
  }

  function cylV(p, rTop, rBot, h, lx, ly, lz, mat, seg = 24) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
    m.position.set(lx, lz + h / 2, -ly);
    m.castShadow = true;
    m.receiveShadow = true;
    p.add(m);
    return m;
  }

  function cylHX(p, r, len, lx, ly, lcZ, mat, seg = 24) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
    m.rotation.z = Math.PI / 2;
    m.position.set(lx, lcZ, -ly);
    m.castShadow = true;
    m.receiveShadow = true;
    p.add(m);
    return m;
  }

  function cylHY(p, r, len, lx, ly, lcZ, mat, seg = 24) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
    m.rotation.x = Math.PI / 2;
    m.position.set(lx, lcZ, -ly);
    m.castShadow = true;
    m.receiveShadow = true;
    p.add(m);
    return m;
  }

  function pipe(p, pts, r, mat, seg = 16, radialSeg = 10) {
    const vpts = pts.map((pt) => {
      if (Array.isArray(pt)) return toW(pt[0], pt[1], pt[2] ?? 0);
      if (pt instanceof THREE.Vector3) return pt.clone();
      return toW(pt.x, pt.y, pt.z ?? 0);
    });
    if (vpts.length < 2) return new THREE.Group();
    const curve = new THREE.CatmullRomCurve3(vpts, false, 'catmullrom', 0.18);
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, radialSeg, false), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    p.add(m);
    return m;
  }

  function flange(p, r, t, lx, ly, lcZ, axis = 'z', mat) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, t, 20), mat);
    const ax = String(axis || 'z').toLowerCase();
    if (ax === 'x') m.rotation.z = Math.PI / 2;
    else if (ax === 'y') m.rotation.x = Math.PI / 2;
    m.position.set(lx, lcZ, -ly);
    m.castShadow = true;
    m.receiveShadow = true;
    p.add(m);
    return m;
  }

  function dishedEnd(p, r, depth, lx, ly, lcZ, axis = 'x', sign = 1, mat) {
    const geo = new THREE.SphereGeometry(r, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    const m = new THREE.Mesh(geo, mat);
    const s = r > 1e-5 ? depth / r : 1;
    m.scale.set(1, s, 1);
    const ax = String(axis || 'x').toLowerCase();
    const sgn = sign >= 0 ? 1 : -1;
    if (ax === 'x') {
      m.rotation.z = sgn > 0 ? -Math.PI / 2 : Math.PI / 2;
    } else if (ax === 'y') {
      // Site +Y is Three.js -Z
      m.rotation.x = sgn > 0 ? -Math.PI / 2 : Math.PI / 2;
    } else {
      m.rotation.x = sgn > 0 ? 0 : Math.PI;
    }
    m.position.set(lx, lcZ, -ly);
    m.castShadow = true;
    m.receiveShadow = true;
    p.add(m);
    return m;
  }

  function latheV(p, profile, lx, ly, lz, mat, seg = 28) {
    const pts = profile.map(([r, h]) => new THREE.Vector2(Math.max(0.0, r), h));
    const geo = new THREE.LatheGeometry(pts, seg);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(lx, lz, -ly);
    m.castShadow = true;
    m.receiveShadow = true;
    p.add(m);
    return m;
  }

  function railing(p, x1, y1, x2, y2, zBase, h = 1.1, mat) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 0.05) return new THREE.Group();

    const grp = new THREE.Group();
    grp.position.set((x1 + x2) / 2, zBase, -((y1 + y2) / 2));
    grp.rotation.y = Math.atan2(dy, dx);

    const railT = 0.055;
    const top = new THREE.Mesh(unitBoxGeo, mat);
    top.scale.set(len, railT, railT);
    top.position.set(0, h, 0);
    grp.add(top);

    const mid = new THREE.Mesh(unitBoxGeo, mat);
    mid.scale.set(len, railT * 0.85, railT * 0.85);
    mid.position.set(0, h * 0.52, 0);
    grp.add(mid);

    const toe = new THREE.Mesh(unitBoxGeo, mat);
    toe.scale.set(len, 0.12, 0.03);
    toe.position.set(0, 0.06, 0);
    grp.add(toe);

    const spans = Math.max(1, Math.round(len / 2.0));
    for (let i = 0; i <= spans; i++) {
      const px = -len / 2 + (len * i) / spans;
      const post = new THREE.Mesh(unitBoxGeo, mat);
      post.scale.set(railT, h, railT);
      post.position.set(px, h / 2, 0);
      grp.add(post);
    }

    p.add(grp);
    return grp;
  }

  function ladder(p, lx, ly, z0, z1, rotY = 0, mat) {
    const h = z1 - z0;
    if (h <= 0.1) return new THREE.Group();

    const grp = new THREE.Group();
    grp.position.set(lx, z0, -ly);
    grp.rotation.y = rotY;

    const w = 0.48;
    for (const sx of [-w / 2, w / 2]) {
      const st = new THREE.Mesh(unitBoxGeo, mat);
      st.scale.set(0.05, h, 0.06);
      st.position.set(sx, h / 2, 0);
      st.castShadow = true;
      grp.add(st);
    }

    const rungCount = Math.max(2, Math.floor(h / 0.34));
    for (let i = 1; i <= rungCount; i++) {
      const ry = (h * i) / (rungCount + 1);
      const rg = new THREE.Mesh(unitBoxGeo, mat);
      rg.scale.set(w, 0.032, 0.032);
      rg.position.set(0, ry, 0);
      grp.add(rg);
    }

    // Safety cage for ladders taller than 3.2 m
    if (h > 3.2) {
      const cageR = 0.44;
      const cageZ = cageR - 0.06;
      const hoopGeo = new THREE.TorusGeometry(cageR, 0.025, 6, 16, Math.PI * 1.25);
      for (let cy = 2.2; cy <= h - 0.2; cy += 1.25) {
        const hoop = new THREE.Mesh(hoopGeo, mat);
        hoop.rotation.x = Math.PI / 2;
        hoop.rotation.z = -Math.PI * 0.125;
        hoop.position.set(0, cy, cageZ);
        grp.add(hoop);
      }
      const strapH = Math.max(0.2, h - 2.2);
      for (const ang of [-0.95, -0.35, 0.35, 0.95]) {
        const strap = new THREE.Mesh(unitBoxGeo, mat);
        strap.scale.set(0.03, strapH, 0.02);
        strap.position.set(Math.sin(ang) * cageR, 2.2 + strapH / 2, cageZ + Math.cos(ang) * cageR);
        grp.add(strap);
      }
    }

    p.add(grp);
    return grp;
  }

  function addMember(grp, a, b, thick, mat) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 0.01) return;
    const mesh = new THREE.Mesh(unitBoxGeo, mat);
    mesh.scale.set(thick, thick, len);
    mesh.position.addVectors(a, b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.normalize());
    mesh.castShadow = true;
    grp.add(mesh);
  }

  function truss(p, p1, p2, w = 1.6, h = 1.8, mat) {
    const v1 = Array.isArray(p1) ? toW(p1[0], p1[1], p1[2] ?? 0) : p1.clone();
    const v2 = Array.isArray(p2) ? toW(p2[0], p2[1], p2[2] ?? 0) : p2.clone();
    const diff = new THREE.Vector3().subVectors(v2, v1);
    const len = diff.length();
    if (len < 0.1) return new THREE.Group();

    const dir = diff.clone().normalize();
    const refUp = Math.abs(dir.y) > 0.95 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(dir, refUp).normalize();
    const up = new THREE.Vector3().crossVectors(right, dir).normalize();

    const grp = new THREE.Group();
    const hw = w / 2;
    const hh = h / 2;
    const tChord = Math.max(0.08, Math.min(0.22, Math.min(w, h) * 0.11));
    const tWeb = tChord * 0.65;

    const corners = [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ];
    const pt = (s, rx, uy) =>
      v1.clone()
        .addScaledVector(dir, s)
        .addScaledVector(right, rx)
        .addScaledVector(up, uy);

    // 4 main longitudinal chords
    for (const [rx, uy] of corners) {
      addMember(grp, pt(0, rx, uy), pt(len, rx, uy), tChord, mat);
    }

    // Bays with transverse bents and Warren/Pratt diagonals
    const bayLen = Math.max(1.2, Math.min(3.0, Math.max(w, h) * 1.45));
    const bays = Math.max(1, Math.round(len / bayLen));
    for (let i = 0; i <= bays; i++) {
      const s = (len * i) / bays;
      for (let c = 0; c < 4; c++) {
        const [r1, u1] = corners[c];
        const [r2, u2] = corners[(c + 1) % 4];
        addMember(grp, pt(s, r1, u1), pt(s, r2, u2), tWeb, mat);
      }
      if (i < bays) {
        const sNext = (len * (i + 1)) / bays;
        const flip = i % 2 === 0;
        // Side face diagonals
        if (flip) {
          addMember(grp, pt(s, -hw, -hh), pt(sNext, -hw, hh), tWeb, mat);
          addMember(grp, pt(s, hw, -hh), pt(sNext, hw, hh), tWeb, mat);
          addMember(grp, pt(s, -hw, hh), pt(sNext, hw, hh), tWeb * 0.85, mat);
        } else {
          addMember(grp, pt(s, -hw, hh), pt(sNext, -hw, -hh), tWeb, mat);
          addMember(grp, pt(s, hw, hh), pt(sNext, hw, -hh), tWeb, mat);
          addMember(grp, pt(s, hw, hh), pt(sNext, -hw, hh), tWeb * 0.85, mat);
        }
      }
    }

    p.add(grp);
    return grp;
  }

  function registerFan(grp, speed = 4.2, axis = 'y') {
    if (!grp) return;
    fanRotors.push({ grp, speed, axis: String(axis || 'y').toLowerCase() });
  }

  function registerRoof(grp) {
    if (!grp) return;
    dcRoofs.push(grp);
  }

  function addPlume(x, y, z0, r, tag, kind) {
    const puffs = [];
    const baseColor =
      kind === 'cfb' ? '#d4d8df' : kind === 'otsg' ? '#e8edf4' : '#f8fafc';
    const baseOpacity =
      kind === 'cfb' ? 0.34 : kind === 'otsg' ? 0.16 : 0.42;

    for (let i = 0; i < 10; i++) {
      const mat = new THREE.SpriteMaterial({
        map: plumeTex,
        color: baseColor,
        transparent: true,
        opacity: baseOpacity,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      const phase = i / 10;
      sp.position.set(x, z0 + phase * 18, -y);
      const s = r * 2.0 * (0.65 + phase * 1.6);
      sp.scale.set(s, s, 1);
      scene.add(sp);
      puffs.push({ mesh: sp, phase, x, y, z0, r, baseOpacity });
    }
    plumes.push({ tag, kind, puffs });
  }

  return {
    toW,
    box,
    cylV,
    cylHX,
    cylHY,
    pipe,
    flange,
    dishedEnd,
    latheV,
    railing,
    ladder,
    truss,
    registerFan,
    registerRoof,
    addPlume,
    fanRotors,
    dcRoofs,
    plumes,
  };
}
