import * as THREE from 'three';

function createFallbackRoughnessMat(color, roughness = 0.55, metalness = 0.25, extras = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extras,
  });
}

function createSubtleBumpTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 118 + Math.floor(rand() * 20);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

/**
 * Create the full shared PBR materials catalog used across all asset builders.
 * Attempts to hydrate PBR maps from ./textures/manifest.json asynchronously
 * with graceful fallback so rendering starts immediately with crisp colors.
 */
export function createMaterials(maxAnisotropy = 4, onStatus = null) {
  const microBump = createSubtleBumpTexture();

  const mats = {
    // Civil & site
    concrete: createFallbackRoughnessMat('#9aa3ad', 0.88, 0.04, { bumpMap: microBump, bumpScale: 0.03 }),
    concreteDark: createFallbackRoughnessMat('#5c6672', 0.9, 0.05, { bumpMap: microBump, bumpScale: 0.035 }),
    asphalt: createFallbackRoughnessMat('#2f353d', 0.92, 0.06, { bumpMap: microBump, bumpScale: 0.04 }),

    // Structural & painted industrial steel
    steel: createFallbackRoughnessMat('#8a96a3', 0.44, 0.72),
    steelDark: createFallbackRoughnessMat('#3b444f', 0.46, 0.72),
    steelGalv: createFallbackRoughnessMat('#b4bcc4', 0.38, 0.82),
    steelBlue: createFallbackRoughnessMat('#3b6d8c', 0.46, 0.48),
    steelTeal: createFallbackRoughnessMat('#2a7d7b', 0.46, 0.42),
    steelRed: createFallbackRoughnessMat('#8f332c', 0.5, 0.45),

    // Boilers & refractory
    boilerRefractory: createFallbackRoughnessMat('#8c4c36', 0.78, 0.16, { bumpMap: microBump, bumpScale: 0.05 }),
    boilerLagging: createFallbackRoughnessMat('#adb5bd', 0.42, 0.62),

    // Bare metals
    aluminum: createFallbackRoughnessMat('#cfd6dd', 0.28, 0.88),
    copper: createFallbackRoughnessMat('#b86f44', 0.3, 0.88),
    brass: createFallbackRoughnessMat('#b89742', 0.32, 0.86),

    // Safety & accent coatings
    safetyYellow: createFallbackRoughnessMat('#eab308', 0.42, 0.22),
    orange: createFallbackRoughnessMat('#d96b27', 0.44, 0.28),

    // Turbine & generator OEM paints
    turbineBlue: createFallbackRoughnessMat('#1e6b9e', 0.34, 0.55),
    turbineDark: createFallbackRoughnessMat('#24384a', 0.42, 0.65),
    generatorNavy: createFallbackRoughnessMat('#1e3a6e', 0.36, 0.58),

    // Color-coded industrial piping
    pipeSteam: createFallbackRoughnessMat('#c43c35', 0.38, 0.42),
    pipeFw: createFallbackRoughnessMat('#2b6cb0', 0.38, 0.42),
    pipeCw: createFallbackRoughnessMat('#198fb0', 0.4, 0.38),
    pipeGas: createFallbackRoughnessMat('#d4931d', 0.4, 0.36),
    pipeWh: createFallbackRoughnessMat('#1e8e68', 0.4, 0.38),
    pipeDark: createFallbackRoughnessMat('#343c47', 0.48, 0.68),

    // Architectural glass (reflective physical glass without costly transmission pass)
    glass: new THREE.MeshPhysicalMaterial({
      color: '#5b8fb2',
      roughness: 0.08,
      metalness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.52,
      reflectivity: 0.95,
      envMapIntensity: 1.5,
    }),
    glassGlow: createFallbackRoughnessMat('#38bdf8', 0.18, 0.2, {
      emissive: '#0c4a6e',
      emissiveIntensity: 0.85,
    }),

    // Electrical ceramics & hardware
    porcelain: createFallbackRoughnessMat('#e4e7ec', 0.18, 0.1),
    insulator: createFallbackRoughnessMat('#7b5245', 0.28, 0.12),
    hvConductor: createFallbackRoughnessMat('#495057', 0.35, 0.86),
    cableTray: createFallbackRoughnessMat('#7c858f', 0.46, 0.72),
    busbar: createFallbackRoughnessMat('#c27d38', 0.3, 0.85),

    // Biomass & FRP
    biomassGreen: createFallbackRoughnessMat('#2d6a4f', 0.62, 0.18, { bumpMap: microBump, bumpScale: 0.04 }),
    frpCyan: createFallbackRoughnessMat('#2a8ca0', 0.48, 0.14),

    // Data center & BESS
    rackDark: createFallbackRoughnessMat('#1b222c', 0.46, 0.52),
    ledTeal: createFallbackRoughnessMat('#2dd4bf', 0.25, 0.1, {
      emissive: '#14b8a6',
      emissiveIntensity: 1.4,
    }),
    ledBlue: createFallbackRoughnessMat('#60a5fa', 0.25, 0.1, {
      emissive: '#2563eb',
      emissiveIntensity: 1.4,
    }),
    warningRed: createFallbackRoughnessMat('#dc2626', 0.42, 0.2, {
      emissive: '#7f1d1d',
      emissiveIntensity: 0.4,
    }),
    bessOrange: createFallbackRoughnessMat('#c75b22', 0.46, 0.32),

    // Louvers & walkways
    louverDark: createFallbackRoughnessMat('#28303a', 0.58, 0.55, { side: THREE.DoubleSide }),
    grating: createFallbackRoughnessMat('#5a6470', 0.52, 0.72, { side: THREE.DoubleSide }),
  };

  // Load real ArtCraft PBR texture maps from ./textures/manifest.json (graceful fallback)
  const loader = new THREE.TextureLoader();

  const applyPbrSet = (targetMat, entry, opts = {}) => {
    if (!targetMat || !entry) return;
    const files = entry.files || entry;
    const repeatRaw = entry.repeat ?? opts.defaultRepeat ?? [2, 2];
    const rx = Array.isArray(repeatRaw) ? repeatRaw[0] : Number(repeatRaw) || 2;
    const ry = Array.isArray(repeatRaw) ? repeatRaw[1] : Number(repeatRaw) || rx;

    const loadTex = (filename, isColor = false, onLoad = null) => {
      if (!filename) return;
      const url = `./textures/${filename.replace(/^\.?\/*(textures\/)?/, '')}`;
      loader.load(
        url,
        (tex) => {
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(rx, ry);
          tex.anisotropy = maxAnisotropy;
          if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
          onLoad?.(tex);
          targetMat.needsUpdate = true;
        },
        undefined,
        () => {
          // Graceful fallback: keep base material properties intact
        }
      );
    };

    if (files.albedo && !opts.skipAlbedo) {
      loadTex(files.albedo, true, (tex) => {
        targetMat.map = tex;
        targetMat.bumpMap = null;
        if (opts.tint) targetMat.color.set(opts.tint);
      });
    }
    if (files.normal) {
      loadTex(files.normal, false, (tex) => {
        targetMat.normalMap = tex;
        targetMat.normalScale = new THREE.Vector2(opts.normalScale ?? 0.65, opts.normalScale ?? 0.65);
        targetMat.bumpMap = null;
      });
    }
    if (files.roughness) {
      loadTex(files.roughness, false, (tex) => {
        targetMat.roughnessMap = tex;
        targetMat.roughness = opts.roughnessScale ?? 1.0;
      });
    }
  };

  fetch('./textures/manifest.json')
    .then((res) => (res.ok ? res.json() : null))
    .then((manifest) => {
      const map = manifest?.materials || manifest;
      if (!map || typeof map !== 'object') {
        onStatus?.('Textures: using procedural PBR fallback (no manifest)');
        return;
      }

      const pick = (k) => map[k] || null;

      applyPbrSet(mats.concrete, pick('concrete'), { defaultRepeat: [4, 4], normalScale: 0.65, tint: '#cbd3dc' });
      applyPbrSet(mats.concreteDark, pick('concrete'), { defaultRepeat: [4, 4], normalScale: 0.7, tint: '#7b8591' });
      applyPbrSet(mats.asphalt, pick('asphalt'), { defaultRepeat: [8, 8], normalScale: 0.65, tint: '#707780' });
      applyPbrSet(mats.boilerLagging, pick('boiler_lagging'), { defaultRepeat: [3, 3], normalScale: 0.7, tint: '#d4dce4' });
      applyPbrSet(mats.steelGalv, pick('corrugated'), { defaultRepeat: [3, 2], normalScale: 0.8, tint: '#cfd6de', skipAlbedo: true });
      applyPbrSet(mats.steelBlue, pick('corrugated'), { defaultRepeat: [3, 2], normalScale: 0.75, skipAlbedo: true });
      applyPbrSet(mats.steelTeal, pick('corrugated'), { defaultRepeat: [3, 2], normalScale: 0.75, skipAlbedo: true });
      applyPbrSet(mats.steel, pick('brushed_metal'), { defaultRepeat: [2, 2], normalScale: 0.45, skipAlbedo: true });
      applyPbrSet(mats.aluminum, pick('brushed_metal'), { defaultRepeat: [2, 2], normalScale: 0.35, skipAlbedo: true });
      applyPbrSet(mats.louverDark, pick('louver'), { defaultRepeat: [2, 2], normalScale: 0.9, tint: '#8d96a2' });
      applyPbrSet(mats.grating, pick('grating'), { defaultRepeat: [4, 4], normalScale: 0.85, tint: '#9aa4b0' });

      onStatus?.(`Textures: hydrated ${Object.keys(map).length} PBR sets from manifest.json`);
    })
    .catch(() => {
      onStatus?.('Textures: manifest.json unavailable; using procedural PBR fallback');
    });

  return mats;
}

/**
 * Create a smooth procedural sky dome supporting daylight-overcast and dusk-industrial presets.
 */
export function createSkyDome() {
  const uniforms = {
    uZenith: { value: new THREE.Color('#4a7eb5') },
    uHorizon: { value: new THREE.Color('#dbe6f0') },
    uGround: { value: new THREE.Color('#b6c2cf') },
    uSunColor: { value: new THREE.Color('#fff5dc') },
    uSunDir: { value: new THREE.Vector3(140, 195, 130).normalize() },
    uSunGlow: { value: 0.35 },
  };

  const geo = new THREE.SphereGeometry(680, 32, 20);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uSunGlow;
      varying vec3 vWorldPos;
      void main() {
        vec3 d = normalize(vWorldPos);
        float h = d.y;
        vec3 col;
        if (h >= 0.0) {
          float t = pow(clamp(h, 0.0, 1.0), 0.55);
          col = mix(uHorizon, uZenith, t);
        } else {
          float t = pow(clamp(-h, 0.0, 1.0), 0.45);
          col = mix(uHorizon, uGround, t);
        }
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunAmt, 16.0) * uSunGlow;
        col += uSunColor * smoothstep(0.996, 0.9992, sunAmt) * (uSunGlow * 1.8);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'SkyDome';
  return { mesh, uniforms };
}
