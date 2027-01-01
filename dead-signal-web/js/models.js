// Sculpted procedural models for Dead Signal.
//
// No model files ship with the game, so every shape here is built from
// capsules, lathes and jittered shells with canvas-painted skin and cloth.
// Geometry and materials are cached per type: forty zombies share the same
// buffers, which is what keeps the horde cheap to draw.
import * as THREE from 'three';

// ---------------------------------------------------------------- textures

function canvasTexture(size, paint, srgb = true) {
  if (typeof document === 'undefined') {
    return new THREE.Texture();
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  paint(canvas.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

const texCache = new Map();
function cached(key, make) {
  if (!texCache.has(key)) texCache.set(key, make());
  return texCache.get(key);
}

function modelRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 4 distinct cached corpse & outfit variants per type so hordes never look like clone armies.
const CORPSE_VARIANTS = [
  { outfit: 'commuter', tint: 0xffffff, bruise: '#3a2234', shirtHex: 0x688296, pantsHex: 0x363c46, shirtMul: 1.05, pantsMul: 1.0, hair: 0x1c1714, bloodAmt: 0.9, scalpOpen: false, shinBone: true, hScale: 1.03, wScale: 0.98 },
  { outfit: 'hospital', tint: 0xf4e8de, bruise: '#521b22', shirtHex: 0xc2cbc0, pantsHex: 0x9aa49a, shirtMul: 1.15, pantsMul: 1.05, hair: 0x2a1d17, bloodAmt: 1.45, scalpOpen: true, shinBone: false, hScale: 0.95, wScale: 0.94 },
  { outfit: 'worker', tint: 0xd9e0de, bruise: '#241c30', shirtHex: 0xd4a226, pantsHex: 0x383e48, shirtMul: 1.0, pantsMul: 0.96, hair: 0x141518, bloodAmt: 0.85, scalpOpen: false, shinBone: true, hScale: 1.07, wScale: 1.06 },
  { outfit: 'hoodie', tint: 0xe6e2cc, bruise: '#382a18', shirtHex: 0x7e858c, pantsHex: 0x34383e, shirtMul: 1.0, pantsMul: 0.95, hair: 0x221d16, bloodAmt: 1.12, scalpOpen: true, shinBone: false, hScale: 0.93, wScale: 1.02 },
];

export function skinPbrMaps(hex, variantIdx = 0, bruiseHex = '#341822', bloodAmt = 1.0) {
  return cached(`skinpbr_${hex}_${variantIdx}_${bloodAmt}`, () => {
    if (typeof document === 'undefined') {
      const dummy = new THREE.Texture();
      return { map: dummy, bumpMap: dummy, roughnessMap: dummy };
    }
    const r = modelRng(7103 + variantIdx * 997 + (hex & 0xffffff));
    const wounds = [];
    for (let i = 0; i < 14; i++) {
      wounds.push({
        x: r() * 256,
        y: r() * 256,
        rx: 4 + r() * 13,
        ry: 2 + r() * 6.5,
        rot: r() * Math.PI,
        drip: r() > 0.32 ? 18 + r() * 54 : 0,
      });
    }
    const c = new THREE.Color(hex);
    const map = canvasTexture(256, (ctx, s) => {
      ctx.fillStyle = `rgb(${(c.r * 255) | 0},${(c.g * 255) | 0},${(c.b * 255) | 0})`;
      ctx.fillRect(0, 0, s, s);
      // Livor mortis bruising & cadaver pallor mottling
      for (let i = 0; i < 720; i++) {
        const roll = r();
        const a = 0.05 + r() * 0.16;
        ctx.fillStyle = roll > 0.68
          ? `rgba(182,180,164,${a * 0.45})`
          : roll > 0.34
            ? `rgba(34,20,28,${a})`
            : bruiseHex + Math.floor(a * 255).toString(16).padStart(2, '0');
        const w = 3 + r() * 13;
        ctx.beginPath();
        ctx.ellipse(r() * s, r() * s, w, w * (0.42 + r() * 0.9), r() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      // Necrotic spiderweb veins
      for (let v = 0; v < 46; v++) {
        ctx.strokeStyle = `rgba(36,12,30,${0.24 + r() * 0.34})`;
        ctx.lineWidth = 0.6 + r() * 1.3;
        ctx.beginPath();
        let x = r() * s;
        let y = r() * s;
        ctx.moveTo(x, y);
        for (let k = 0; k < 6; k++) {
          x += (r() - 0.5) * 32;
          y += (r() - 0.5) * 32;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // Wet arterial tears & coagulated blood drips
      for (const w of wounds) {
        ctx.fillStyle = `rgba(52,5,8,${Math.min(0.95, (0.66 + r() * 0.28) * bloodAmt)})`;
        ctx.beginPath();
        ctx.ellipse(w.x, w.y, w.rx, w.ry, w.rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(112,10,12,${Math.min(0.9, 0.56 * bloodAmt)})`;
        ctx.beginPath();
        ctx.ellipse(w.x, w.y, w.rx * 0.58, w.ry * 0.54, w.rot, 0, Math.PI * 2);
        ctx.fill();
        if (w.drip > 0 && ctx.createLinearGradient) {
          const g = ctx.createLinearGradient(w.x, w.y, w.x, w.y + w.drip);
          if (g && g.addColorStop) {
            g.addColorStop(0, 'rgba(92,8,10,0.88)');
            g.addColorStop(1, 'rgba(36,4,6,0)');
            ctx.fillStyle = g;
            ctx.fillRect(w.x - 1.5, w.y, 3 + r() * 2.5, w.drip);
          }
        }
      }
    }, true);

    const bumpMap = canvasTexture(256, (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 520; i++) {
        const g = Math.floor(104 + r() * 54);
        ctx.fillStyle = `rgb(${g},${g},${g})`;
        ctx.fillRect(r() * s, r() * s, 2 + r() * 5, 2 + r() * 5);
      }
      for (let i = 0; i < 36; i++) {
        ctx.strokeStyle = 'rgba(216,216,216,0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        let x = r() * s;
        let y = r() * s;
        ctx.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 30; y += (r() - 0.5) * 30; ctx.lineTo(x, y); }
        ctx.stroke();
      }
      for (const w of wounds) {
        ctx.fillStyle = 'rgb(28,28,28)';
        ctx.beginPath();
        ctx.ellipse(w.x, w.y, w.rx, w.ry, w.rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgb(220,220,220)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }, false);

    // Dry papery skin (bright ~0.94) vs wet glistening arterial blood/gore (dark ~0.12)
    const roughnessMap = canvasTexture(256, (ctx, s) => {
      ctx.fillStyle = '#efefef';
      ctx.fillRect(0, 0, s, s);
      for (const w of wounds) {
        ctx.fillStyle = '#1d1d1d';
        ctx.beginPath();
        ctx.ellipse(w.x, w.y, w.rx * 1.18, w.ry * 1.18, w.rot, 0, Math.PI * 2);
        ctx.fill();
        if (w.drip > 0) {
          ctx.fillStyle = '#242424';
          ctx.fillRect(w.x - 2, w.y, 4.5, w.drip * 0.92);
        }
      }
    }, false);

    return { map, bumpMap, roughnessMap };
  });
}

// Preserved export for any external caller
export function skinTexture(hex) {
  return skinPbrMaps(hex, 0).map;
}

// Torn fabric: gritty woven threads, seam lines, grime gradient, and heavy blood splatter.
export function clothTexture(hex) {
  return cached(`cloth${hex}`, () => canvasTexture(128, (ctx, s) => {
    const c = new THREE.Color(hex);
    ctx.fillStyle = `rgb(${(c.r * 255) | 0},${(c.g * 255) | 0},${(c.b * 255) | 0})`;
    ctx.fillRect(0, 0, s, s);
    ctx.globalAlpha = 0.2;
    for (let y = 0; y < s; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? '#000' : '#fff';
      ctx.fillRect(0, y, s, 1);
    }
    for (let x = 0; x < s; x += 4) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(x, 0, 1, s);
    }
    ctx.globalAlpha = 1;
    if (ctx.createLinearGradient) {
      const grad = ctx.createLinearGradient(0, s * 0.35, 0, s);
      if (grad && grad.addColorStop) {
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(20,6,6,0.72)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, s * 0.35, s, s * 0.65);
      }
    }
    const r = modelRng(4409 + (hex & 0xffffff));
    for (let i = 0; i < 28; i++) {
      ctx.fillStyle = r() > 0.36 ? `rgba(74,8,10,${0.32 + r() * 0.42})` : `rgba(22,16,12,${0.3 + r() * 0.34})`;
      ctx.beginPath();
      ctx.ellipse(r() * s, r() * s, 3 + r() * 13, 2 + r() * 9, r() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }));
}

// Soft radial falloff, used for every additive glow in the game.
export function radialTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  return cached(`radial${inner}${outer}`, () => canvasTexture(128, (ctx, s) => {
    if (ctx.createRadialGradient) {
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      if (g && g.addColorStop) {
        g.addColorStop(0, inner);
        g.addColorStop(0.45, inner.replace(/[\d.]+\)$/, '0.35)'));
        g.addColorStop(1, outer);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, s);
      }
    }
  }));
}

// ---------------------------------------------------------------- effects

const glowMats = new Map();
/** Additive camera-facing halo: the cheap stand-in for a bloom pass. */
export function glowSprite(color, size, opacity = 0.85) {
  const key = `${color}|${opacity}`;
  if (!glowMats.has(key)) {
    glowMats.set(key, new THREE.SpriteMaterial({
      map: radialTexture(),
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }));
  }
  const sprite = new THREE.Sprite(glowMats.get(key));
  sprite.scale.setScalar(size);
  return sprite;
}

const coneMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  uniforms: {
    uColor: { value: new THREE.Color(0xffb066) },
    uIntensity: { value: 0.16 },
  },
  vertexShader: /* glsl */`
    varying float vH;
    varying vec3 vNormalW;
    varying vec3 vViewW;
    void main() {
      vH = clamp(position.y / 6.4 + 0.5, 0.0, 1.0);
      vec4 world = modelMatrix * vec4(position, 1.0);
      vNormalW = normalize(mat3(modelMatrix) * normal);
      vViewW = normalize(cameraPosition - world.xyz);
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: /* glsl */`
    uniform vec3 uColor;
    uniform float uIntensity;
    varying float vH;
    varying vec3 vNormalW;
    varying vec3 vViewW;
    void main() {
      // Edge-on faces are dimmest, which reads as light scattering in dust.
      float facing = pow(abs(dot(normalize(vNormalW), vViewW)), 1.6);
      float fall = pow(vH, 1.5) * 0.85 + 0.15;
      gl_FragColor = vec4(uColor, uIntensity * facing * fall);
    }
  `,
});

/** Faked volumetric shaft under a street lamp. */
const coneGeoCache = new Map();
function coneGeometry(radius, height) {
  const key = `${radius}|${height}`;
  if (!coneGeoCache.has(key)) {
    const geo = new THREE.ConeGeometry(radius, height, 18, 1, true);
    geo.translate(0, -height / 2, 0);
    coneGeoCache.set(key, geo);
  }
  return coneGeoCache.get(key);
}

export function lightCone(color = 0xffb066, radius = 3.2, height = 6.4, intensity = 0.16) {
  const geo = coneGeometry(radius, height);
  const mat = coneMat.clone();
  mat.uniforms = { uColor: { value: new THREE.Color(color) }, uIntensity: { value: intensity } };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 4;
  return mesh;
}

// ---------------------------------------------------------------- zombies

const bodyCache = new Map();

function jitterHem(geometry, amount) {
  const pos = geometry.attributes.position;
  let minY = Infinity;
  for (let i = 0; i < pos.count; i++) minY = Math.min(minY, pos.getY(i));
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) <= minY + 0.02) {
      pos.setY(i, minY + (Math.random() - 0.35) * amount);
    }
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function makeSculptedHeadGeo(seed, leanRatio = 1) {
  const geo = new THREE.SphereGeometry(0.148, 20, 16);
  const pos = geo.attributes.position;
  const r = modelRng(seed);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    y *= 1.2;
    x *= 0.91 * leanRatio;
    x += (y > 0.02 ? 0.008 : -0.006);
    // Deep cavernous eye orbits
    if (z > 0.055 && y > -0.02 && y < 0.075 && Math.abs(x) > 0.024 && Math.abs(x) < 0.095) {
      const dx = (Math.abs(x) - 0.056) / 0.036;
      const dy = (y - 0.026) / 0.042;
      const d = Math.max(0, 1 - dx * dx - dy * dy);
      z -= d * 0.054;
    }
    // Hollow starved cheeks
    if (z > 0.015 && y > -0.115 && y < -0.02 && Math.abs(x) > 0.055) {
      x *= 0.84;
      z -= 0.018;
    }
    // Sunken temples
    if (y > 0.045 && y < 0.13 && Math.abs(x) > 0.095 && z > -0.02 && z < 0.09) {
      x *= 0.9;
    }
    // Heavy fierce overhanging brow ridge
    if (z > 0.07 && y >= 0.058 && y <= 0.095 && Math.abs(x) < 0.095) {
      z += 0.025 * Math.cos((x / 0.095) * Math.PI * 0.5);
    }
    // Sharp protruding cheekbones
    if (z > 0.045 && y > -0.042 && y < 0.004 && Math.abs(x) > 0.052 && Math.abs(x) < 0.11) {
      z += 0.018;
      x += Math.sign(x) * 0.014;
    }
    // Narrow lower face so unhinged jaw hangs terrifyingly underneath
    if (y < -0.05) {
      const t = Math.min(1, (-0.05 - y) / 0.12);
      x *= 1 - t * 0.3;
      if (z > 0) z *= 1 - t * 0.32;
    }
    const n = (r() - 0.5) * 0.0045;
    pos.setXYZ(i, x + n, y + n, z + n);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function sharedBody(typeKey, def) {
  if (bodyCache.has(typeKey)) return bodyCache.get(typeKey);
  const thin = typeKey === 'runner' || typeKey === 'stalker';
  const heavy = typeKey === 'brute' || typeKey === 'bloater' || typeKey === 'juggernaut';

  const geo = {
    head: makeSculptedHeadGeo(400 + typeKey.charCodeAt(0) * 19, thin ? 0.9 : 1.0),
    skullCap: new THREE.SphereGeometry(0.115, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42),
    scalpRim: new THREE.TorusGeometry(0.095, 0.015, 6, 12),
    brow: new THREE.BoxGeometry(0.018, 0.042, 0.018),
    nose: new THREE.ConeGeometry(0.022, 0.036, 4).rotateX(Math.PI),
    jawBase: new THREE.CapsuleGeometry(0.056, 0.054, 4, 10),
    gumArch: new THREE.TorusGeometry(0.05, 0.013, 6, 12, Math.PI),
    throat: new THREE.SphereGeometry(0.052, 10, 8),
    socket: new THREE.SphereGeometry(0.042, 10, 8),
    eye: new THREE.SphereGeometry(0.02, 10, 8),
    pupil: new THREE.SphereGeometry(0.0075, 8, 6),
    eyelid: new THREE.SphereGeometry(0.025, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52),
    tear: new THREE.BoxGeometry(0.011, 0.068, 0.007),
    neck: new THREE.CapsuleGeometry(thin ? 0.044 : 0.055, 0.075, 3, 8),
    neckTendon: new THREE.CylinderGeometry(0.009, 0.012, 0.11, 5),
    chest: new THREE.CapsuleGeometry(thin ? 0.135 : heavy ? 0.228 : 0.165, 0.17, 5, 14).scale(1.06, 1.0, 0.88),
    belly: new THREE.CapsuleGeometry(thin ? 0.118 : heavy ? 0.225 : 0.145, 0.16, 5, 14),
    cavity: new THREE.CapsuleGeometry(thin ? 0.068 : heavy ? 0.11 : 0.082, 0.18, 5, 10),
    fleshEdge: new THREE.CapsuleGeometry(0.021, 0.21, 4, 6),
    shoulder: new THREE.SphereGeometry(thin ? 0.064 : heavy ? 0.108 : 0.078, 10, 8),
    joint: new THREE.SphereGeometry(thin ? 0.044 : heavy ? 0.074 : 0.052, 8, 6),
    kneeJoint: new THREE.SphereGeometry(thin ? 0.052 : heavy ? 0.09 : 0.062, 8, 6),
    upperArm: new THREE.CapsuleGeometry(thin ? 0.044 : heavy ? 0.08 : 0.054, thin ? 0.29 : 0.27, 4, 9),
    foreArm: new THREE.CapsuleGeometry(thin ? 0.038 : heavy ? 0.068 : 0.046, thin ? 0.28 : 0.26, 4, 9),
    hand: new THREE.BoxGeometry(0.068, 0.088, 0.038),
    thigh: new THREE.CapsuleGeometry(thin ? 0.058 : heavy ? 0.102 : 0.072, thin ? 0.32 : 0.30, 4, 9),
    shin: new THREE.CapsuleGeometry(thin ? 0.048 : heavy ? 0.086 : 0.058, thin ? 0.31 : 0.30, 4, 9),
    shinBone: new THREE.CylinderGeometry(0.021, 0.017, 0.32, 7),
    shinMeat: new THREE.CapsuleGeometry(0.042, 0.18, 3, 7),
    foot: new THREE.BoxGeometry(0.112, 0.075, 0.25).translate(0, 0, 0.055),
    // Ragged torn-open shirt shell exposing gaping chest cavity & ribs
    shirt: jitterHem(new THREE.CylinderGeometry(
      thin ? 0.158 : heavy ? 0.258 : 0.192,
      thin ? 0.185 : heavy ? 0.296 : 0.215,
      heavy ? 0.50 : 0.48, 16, 4, true, 0.72, Math.PI * 1.54), heavy ? 0.16 : 0.14),
    hip: new THREE.CapsuleGeometry(thin ? 0.115 : heavy ? 0.2 : 0.145, 0.08, 3, 10),
    plate: new THREE.BoxGeometry(0.46, 0.34, 0.1),
    rib: new THREE.TorusGeometry(thin ? 0.092 : heavy ? 0.148 : 0.11, 0.0145, 6, 12, Math.PI * 0.92),
    spineSpike: new THREE.ConeGeometry(0.023, 0.075, 5),
    finger: new THREE.CapsuleGeometry(0.008, 0.056, 3, 6),
    claw: new THREE.ConeGeometry(0.0075, 0.024, 4),
    hair: new THREE.ConeGeometry(0.022, 0.22, 4),
    tongue: new THREE.CapsuleGeometry(0.015, 0.068, 4, 8),
    cheekTendon: new THREE.CylinderGeometry(0.0055, 0.0105, 0.092, 5),
    strip: new THREE.BoxGeometry(0.042, 0.15, 0.01),
    bandage: new THREE.BoxGeometry(0.2, 0.05, 0.024),
    stain: new THREE.SphereGeometry(0.07, 8, 6),
    tooth: new THREE.ConeGeometry(0.0095, 0.034, 4),
    sac: new THREE.SphereGeometry(0.145, 14, 10),
  };
  bodyCache.set(typeKey, geo);
  return geo;
}

function part(geo, material, x, y, z, opts = {}) {
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  if (opts.castShadow) mesh.castShadow = true;
  if (opts.rotate) mesh.rotation.set(opts.rotate[0], opts.rotate[1], opts.rotate[2]);
  return mesh;
}

/**
 * Builds a zombie. The skeleton joint layout is fixed (hips / neck / shoulders /
 * elbows / hips / knees at the same offsets as the original rig) so the
 * animation and hit-detection code keeps working unchanged.
 */
const plateMat = new THREE.MeshStandardMaterial({ color: 0x3a3d38, roughness: 0.7, metalness: 0.35 });

const matCache = new Map();
function matsFor(typeKey, def, variantIdx = 0) {
  const key = `${typeKey}_${variantIdx}`;
  if (matCache.has(key)) return matCache.get(key);
  const v = CORPSE_VARIANTS[variantIdx % CORPSE_VARIANTS.length];
  const skinColor = new THREE.Color(def.skin).multiply(new THREE.Color(v.tint)).getHex();
  const skinMaps = skinPbrMaps(skinColor, variantIdx, v.bruise, v.bloodAmt);
  const baseShirt = typeKey === 'walker' ? v.shirtHex : def.shirt;
  const basePants = typeKey === 'walker' ? v.pantsHex : def.pants;
  const shirtHex = new THREE.Color(baseShirt).multiplyScalar(typeKey === 'walker' ? 1.0 : v.shirtMul).getHex();
  const pantsHex = new THREE.Color(basePants).multiplyScalar(typeKey === 'walker' ? 1.0 : v.pantsMul).getHex();
  const isSpecialGlow = typeKey === 'spitter' || typeKey === 'bloater' || typeKey === 'screamer' || typeKey === 'stalker' || typeKey === 'juggernaut';
  const set = {
    skin: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: skinMaps.map,
      bumpMap: skinMaps.bumpMap,
      bumpScale: 0.034,
      roughnessMap: skinMaps.roughnessMap,
      roughness: 1.0,
      metalness: 0.04,
    }),
    cloth: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: clothTexture(shirtHex),
      roughness: 0.9,
      side: THREE.DoubleSide,
    }),
    pants: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: clothTexture(pantsHex),
      roughness: 0.93,
    }),
    eye: new THREE.MeshStandardMaterial({
      color: isSpecialGlow ? def.eye : 0xd6d2bc,
      emissive: isSpecialGlow ? def.eye : 0x5c5b46,
      emissiveIntensity: isSpecialGlow ? 1.95 : 0.48,
      roughness: 0.14,
      metalness: 0.08,
    }),
    pupil: new THREE.MeshStandardMaterial({
      color: 0x050202,
      emissive: isSpecialGlow ? def.eye : 0x8f201c,
      emissiveIntensity: isSpecialGlow ? 2.8 : 0.85,
      roughness: 0.08,
    }),
    bone: new THREE.MeshStandardMaterial({ color: 0xcabfa0, roughness: 0.62 }),
    tooth: new THREE.MeshStandardMaterial({ color: 0xb9aa79, roughness: 0.42 }),
    socket: new THREE.MeshStandardMaterial({ color: 0x060203, roughness: 1.0 }),
    hair: new THREE.MeshStandardMaterial({ color: v.hair, roughness: 0.94, side: THREE.DoubleSide }),
    nail: new THREE.MeshStandardMaterial({ color: 0x160f0c, roughness: 0.35 }),
    bandage: new THREE.MeshStandardMaterial({
      color: 0xa8a08a, map: clothTexture(0xa8a08a), roughness: 1, side: THREE.DoubleSide,
    }),
    blood: new THREE.MeshStandardMaterial({ color: 0x3b0508, roughness: 0.15, metalness: 0.12 }),
    tongue: new THREE.MeshStandardMaterial({ color: 0x621316, roughness: 0.24, metalness: 0.08 }),
    acid: new THREE.MeshStandardMaterial({
      color: 0xa6ff48, emissive: 0x63e814, emissiveIntensity: 1.85,
      roughness: 0.22, transparent: true, opacity: 0.92, toneMapped: false,
    }),
    variant: v,
  };
  matCache.set(key, set);
  return set;
}

export function buildZombieModel(typeKey, def, opts = {}) {
  if (typeKey === 'lurker') return buildLurkerModel(def);
  const variantIdx = Number.isFinite(opts.variantIdx) ? (opts.variantIdx % CORPSE_VARIANTS.length) : Math.floor(Math.random() * CORPSE_VARIANTS.length);
  const g = sharedBody(typeKey, def);
  const heavy = typeKey === 'brute';
  const thin = typeKey === 'runner' || typeKey === 'stalker';
  const spitter = typeKey === 'spitter';
  const bloater = typeKey === 'bloater';
  const bulky = heavy || bloater || typeKey === 'juggernaut';
  const M = matsFor(typeKey, def, variantIdx);
  const v = M.variant;
  const skinMat = M.skin;
  const clothMat = M.cloth;
  const pantsMat = M.pants;
  const eyeMat = M.eye;
  const boneMat = M.bone;
  const torsoW = thin ? 0.14 : bulky ? 0.235 : 0.17;

  const group = new THREE.Group();
  const baseScale = def.scale || 1;
  const hScale = typeKey === 'walker' ? v.hScale : 1;
  const wScale = typeKey === 'walker' ? v.wScale : 1;
  group.scale.set(baseScale * wScale, baseScale * hScale, baseScale * wScale);
  group.userData.variantScale = { x: baseScale * wScale, y: baseScale * hScale, z: baseScale * wScale };
  group.userData.outfit = typeKey === 'walker' ? v.outfit : typeKey;

  // Grounded contact ambient occlusion blob under every zombie so they feel planted on wet asphalt
  const aoGeo = propGeo('zombieAoDisc', () => new THREE.PlaneGeometry(1.15, 1.15));
  const aoMat = propMat('zombieAoMat', () => new THREE.MeshBasicMaterial({
    map: radialTexture('rgba(0,0,0,0.62)', 'rgba(0,0,0,0)'),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  }));
  const aoDisc = new THREE.Mesh(aoGeo, aoMat);
  aoDisc.rotation.x = -Math.PI / 2;
  aoDisc.position.y = 0.025;
  aoDisc.scale.setScalar(bulky ? 1.28 : 0.96);
  group.add(aoDisc);
  group.userData.aoDisc = aoDisc;

  const hips = new THREE.Group();
  hips.position.y = 0.9;
  group.add(hips);

  const pelvis = part(g.hip, pantsMat, 0, 0.02, 0);
  hips.add(pelvis);

  // Belly + chest: sculpted necrotic torso beneath torn open jacket/shirt
  const belly = part(g.belly, bloater ? skinMat : clothMat, 0, 0.23, bloater ? 0.05 : 0.005, { castShadow: true });
  if (bloater) belly.scale.set(1.22, 1.08, 1.38);
  hips.add(belly);
  const chest = part(g.chest, skinMat, 0, 0.45, 0.008, { castShadow: true });
  chest.rotation.x = 0.14;
  hips.add(chest);

  const shirt = part(g.shirt, clothMat, 0, 0.35, -0.005);
  shirt.rotation.set(0.06, 0.05, 0);
  hips.add(shirt);

  // Gaping crimson sternum cavity + 4 prominent exposed bone ribs (reads terrifyingly even at mid range!)
  const cavity = part(g.cavity, M.blood, 0.01, 0.42, torsoW * 0.62, { rotate: [0.12, 0, 0.04] });
  hips.add(cavity);
  for (let i = 0; i < 4; i++) {
    const rib = part(g.rib, boneMat, 0.01, 0.35 + i * 0.052, torsoW * 0.56, { rotate: [Math.PI / 2 + 0.08, 0, -Math.PI * 0.46] });
    rib.scale.setScalar(1.02 - i * 0.05);
    hips.add(rib);
  }
  for (const sx of [-1, 1]) {
    hips.add(part(g.fleshEdge, M.tongue, sx * torsoW * 0.54, 0.43, torsoW * 0.66, { rotate: [0.12, 0, sx * 0.18] }));
  }

  // Protruding dorsal vertebrae spikes along hunched spine
  for (let i = 0; i < 6; i++) {
    hips.add(part(g.spineSpike, boneMat, (i % 2 - 0.5) * 0.012, 0.24 + i * 0.072, -torsoW * 0.9, { rotate: [-1.15, 0, 0] }));
  }

  if (heavy) {
    // Heavy cracked riot armor pauldrons, armored chest rig, warning stripe & steel bracers.
    const plate = part(g.plate, plateMat, 0, 0.50, 0.145);
    plate.rotation.x = 0.08;
    hips.add(plate);
    const hazardBar = part(propGeo('bruteHazard', () => new THREE.BoxGeometry(0.38, 0.055, 0.025)),
      propMat('hazardYellow', () => new THREE.MeshStandardMaterial({ color: 0xffc233, emissive: 0x9a6400, emissiveIntensity: 0.45, roughness: 0.45 })),
      0, 0.38, 0.205);
    hips.add(hazardBar);
    const strap = part(g.bandage, M.bandage, 0, 0.51, 0.21);
    strap.rotation.z = 0.48;
    hips.add(strap);
    const pauldronG = propGeo('brutePauldron', () => new THREE.BoxGeometry(0.16, 0.13, 0.22));
    for (const sx of [-1, 1]) {
      const pdr = part(pauldronG, plateMat, sx * 0.275, 0.56, 0);
      pdr.rotation.z = sx * -0.42;
      hips.add(pdr);
    }
    // Embedded rusted rebar spike jutting menacingly from right shoulder
    hips.add(part(propGeo('bruteRebar', () => new THREE.CylinderGeometry(0.014, 0.014, 0.36, 6)), plateMat, 0.24, 0.68, -0.05, { rotate: [0.55, 0.2, -0.6] }));
  } else if (typeKey === 'juggernaut') {
    // Full ballistic riot vest, shoulder armor plates & steel collar guard.
    const riotMat = propMat('juggArmor', () => new THREE.MeshStandardMaterial({ color: 0x2c343e, roughness: 0.48, metalness: 0.72 }));
    const vest = part(propGeo('juggVest', () => new THREE.BoxGeometry(0.46, 0.42, 0.32)), riotMat, 0, 0.44, 0.04);
    hips.add(vest);
    const collarGuard = part(propGeo('juggCollar', () => new THREE.BoxGeometry(0.34, 0.11, 0.24)), riotMat, 0, 0.65, -0.02);
    hips.add(collarGuard);
    const pauldronG = propGeo('juggPauldron', () => new THREE.BoxGeometry(0.18, 0.16, 0.24));
    for (const sx of [-1, 1]) {
      const pdr = part(pauldronG, riotMat, sx * 0.29, 0.56, 0);
      pdr.rotation.z = sx * -0.38;
      hips.add(pdr);
    }
  } else if (typeKey === 'walker') {
    // 4 distinct night-readable civilian silhouettes matching CORPSE_VARIANTS outfit.
    if (v.outfit === 'commuter') {
      const tieMat = propMat('walkerTie', () => new THREE.MeshStandardMaterial({ color: 0x8f2226, roughness: 0.85 }));
      const collar = part(propGeo('walkerCollar', () => new THREE.CylinderGeometry(0.125, 0.178, 0.09, 10)), clothMat, 0, 0.62, 0.01);
      hips.add(collar);
      const tie = part(propGeo('walkerTieG', () => new THREE.BoxGeometry(0.056, 0.29, 0.024)), tieMat, 0, 0.42, 0.188);
      tie.rotation.x = 0.06;
      hips.add(tie);
    } else if (v.outfit === 'hospital') {
      // Torn pale clinical gown skirt + crimson soaked chest dressing.
      const gownMat = propMat('hospGown', () => new THREE.MeshStandardMaterial({ color: 0xc8d2c6, map: clothTexture(0xc8d2c6), roughness: 0.9, side: THREE.DoubleSide }));
      const gownSkirt = part(propGeo('hospSkirt', () => new THREE.CylinderGeometry(0.195, 0.265, 0.34, 12, 1, true)), gownMat, 0, 0.06, 0);
      hips.add(gownSkirt);
      const bloodChest = part(propGeo('hospStain', () => new THREE.BoxGeometry(0.24, 0.24, 0.03)), M.blood, 0, 0.44, 0.175);
      bloodChest.rotation.z = -0.18;
      hips.add(bloodChest);
    } else if (v.outfit === 'worker') {
      // High-visibility road/relay vest with pale reflective stripes that pop in the flashlight beam.
      const reflMat = propMat('workerReflect', () => new THREE.MeshStandardMaterial({ color: 0xeaf6ff, emissive: 0x627c8c, emissiveIntensity: 0.42, roughness: 0.28, metalness: 0.35 }));
      const vestBand1 = part(propGeo('workerBand', () => new THREE.BoxGeometry(0.41, 0.045, 0.32)), reflMat, 0, 0.36, 0.01);
      const vestBand2 = part(propGeo('workerBand', () => new THREE.BoxGeometry(0.41, 0.045, 0.32)), reflMat, 0, 0.25, 0.01);
      hips.add(vestBand1, vestBand2);
      const belt = part(propGeo('workerBelt', () => new THREE.BoxGeometry(0.42, 0.06, 0.33)), propMat('workerBeltM', () => new THREE.MeshStandardMaterial({ color: 0x2a2218, roughness: 0.85 })), 0, 0.12, 0.01);
      hips.add(belt);
    } else {
      // Alley hoodie collar framing the hunched shoulders & back.
      const hoodCollar = part(propGeo('hoodieCollar', () => new THREE.TorusGeometry(0.145, 0.055, 6, 12)), clothMat, 0, 0.62, -0.02, { rotate: [Math.PI / 2 - 0.25, 0, 0] });
      hips.add(hoodCollar);
    }
  } else if (typeKey === 'runner') {
    // Gaunt exposed dorsal spine ridge studs along hunched back.
    const spineG = propGeo('runnerSpine', () => new THREE.BoxGeometry(0.045, 0.06, 0.07));
    for (let i = 0; i < 4; i++) {
      const stud = part(spineG, boneMat, 0, 0.24 + i * 0.1, -0.155);
      stud.rotation.x = -0.35;
      hips.add(stud);
    }
  } else if (typeKey === 'screamer') {
    // Torn clinical gown collar + pulsing magenta vocal throat resonance sac.
    const gownCollar = part(propGeo('scrCollar', () => new THREE.CylinderGeometry(0.11, 0.18, 0.09, 10)), clothMat, 0, 0.62, 0.01);
    hips.add(gownCollar);
    const throatSac = part(propGeo('scrSac', () => new THREE.SphereGeometry(0.095, 10, 8)),
      propMat('scrGlow', () => new THREE.MeshStandardMaterial({ color: 0xff44bb, emissive: 0xd81b8e, emissiveIntensity: 2.2, roughness: 0.35, toneMapped: false })),
      0, 0.60, 0.125);
    throatSac.scale.set(1.25, 0.9, 0.85);
    hips.add(throatSac);
  } else if (typeKey === 'stalker') {
    // Raised dark tactical cowl framing silhouette.
    const cowlMat = propMat('stalkerCowl', () => new THREE.MeshStandardMaterial({ color: 0x1e2636, roughness: 0.92, side: THREE.DoubleSide }));
    const cowl = part(propGeo('stalkerCowlG', () => new THREE.CylinderGeometry(0.16, 0.22, 0.24, 10, 1, true)), cowlMat, 0, 0.64, -0.02);
    cowl.rotation.x = 0.22;
    hips.add(cowl);
  }

  // ---- close-up detail ------------------------------------------------
  // Everything built below is registered in `detail`, so it is dropped past
  // 40 m and a forty-body wave stays cheap to draw.
  const detail = [];
  const extraHits = [];

  // Torn hem: ring of ragged cloth & wet meat strips catching light as the body shambles.
  const hemR = bulky ? 0.28 : thin ? 0.18 : 0.21;
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + 0.15;
    const len = 0.65 + ((i * 37) % 11) / 14;
    const strip = part(g.strip, i % 4 === 0 ? M.tongue : clothMat, Math.cos(a) * hemR, 0.12 - len * 0.055, Math.sin(a) * hemR);
    strip.rotation.set(Math.sin(a) * 0.38, a, Math.cos(a) * 0.42);
    strip.scale.y = len;
    hips.add(strip);
    detail.push(strip);
  }

  // Bloodied field dressing & dark soak on alternate variants
  const wrap = part(g.bandage, M.bandage, -0.01, 0.5, 0.15);
  wrap.rotation.z = 0.55;
  hips.add(wrap);
  const stain = part(g.stain, M.blood, -0.025, 0.52, 0.155);
  stain.scale.set(1.5, 0.72, 0.32);
  hips.add(stain);
  detail.push(wrap, stain);

  // Neck + sculpted horror head.
  const neck = new THREE.Group();
  neck.position.set(0, 0.63, 0.025);
  hips.add(neck);
  const neckMesh = part(g.neck, skinMat, 0, 0.035, 0, { rotate: [0.15, 0, 0] });
  neck.add(neckMesh);
  for (const sx of [-1, 1]) {
    const tendon = part(g.neckTendon, M.tongue, sx * 0.034, 0.04, 0.042, { rotate: [0.2, 0, sx * -0.18] });
    neck.add(tendon);
    detail.push(tendon);
  }

  const head = part(g.head, skinMat, 0, 0.195, 0.01, { castShadow: true });
  neck.add(head);

  // Torn open cranial scalp exposing wet skull bone on alternate variants & runners
  let scalp = null;
  if (v.scalpOpen || typeKey === 'runner') {
    scalp = part(g.skullCap, boneMat, 0.022, 0.26, 0.015, { rotate: [-0.2, 0.2, -0.26] });
    const rim = part(g.scalpRim, M.blood, 0.022, 0.255, 0.015, { rotate: [Math.PI / 2 - 0.2, 0.26, 0] });
    neck.add(scalp, rim);
    detail.push(rim);
  }

  // Gaunt sunken skeletal nasal cavity (dark shadow, zero protruding clown dot!)
  const nose = part(g.nose, M.socket, 0, 0.172, 0.126);
  const brow = part(g.brow, skinMat, 0, 0.194, 0.124, { rotate: [0.3, 0, 0.1] });
  neck.add(nose, brow);

  // Sunken cavernous orbits + hooded dead eyelids + milky cataract sclera / menacing glint + blood tears
  const socketL = part(g.socket, M.socket, -0.054, 0.214, 0.092);
  const socketR = socketL.clone();
  socketR.position.x = 0.054;
  neck.add(socketL, socketR);
  const lids = [];
  const eyeGlints = [];
  if (typeKey === 'juggernaut') {
    const helmMat = propMat('juggArmor', () => new THREE.MeshStandardMaterial({ color: 0x424d5c, roughness: 0.44, metalness: 0.72 }));
    const helm = part(propGeo('juggHelm', () => new THREE.SphereGeometry(0.175, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)), helmMat, 0, 0.215, 0.005);
    neck.add(helm);
    const brim = part(propGeo('juggBrim', () => new THREE.BoxGeometry(0.32, 0.045, 0.14)), helmMat, 0, 0.23, 0.115);
    neck.add(brim);
    const visor = part(propGeo('juggVisor', () => new THREE.BoxGeometry(0.24, 0.055, 0.03)), eyeMat, 0, 0.2, 0.165);
    neck.add(visor);
  } else {
    for (const sx of [-1, 1]) {
      neck.add(part(g.eye, eyeMat, sx * 0.054, 0.212, 0.106));
      neck.add(part(g.pupil, M.pupil, sx * 0.054 + (sx === -1 ? 0.002 : -0.002), 0.21, 0.123));
      const lid = part(g.eyelid, skinMat, sx * 0.054, 0.219, 0.107, { rotate: [0.28, 0, sx * -0.18] });
      neck.add(lid);
      lids.push(lid);
      const tear = part(g.tear, M.blood, sx * 0.054, 0.165, 0.118, { rotate: [-0.22, 0, sx * 0.06] });
      neck.add(tear);
      detail.push(tear);
      const glint = glowSprite(typeKey === 'walker' ? 0xffe4a8 : def.eye, 0.001, typeKey === 'walker' ? 0.58 : 0.45);
      glint.position.set(sx * 0.054, 0.212, 0.132);
      glint.userData.isEyeGlint = true;
      glint.scale.setScalar((typeKey === 'stalker' || typeKey === 'screamer' || typeKey === 'brute') ? (heavy ? 0.16 : 0.11) : 0.001);
      neck.add(glint);
      eyeGlints.push(glint);
    }
  }
  if (typeKey === 'walker' && v.outfit === 'worker') {
    const hatMat = propMat('workerHardhat', () => new THREE.MeshStandardMaterial({ color: 0xe2b62a, roughness: 0.42, metalness: 0.12 }));
    const hat = part(propGeo('workerHatG', () => new THREE.SphereGeometry(0.162, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54)), hatMat, 0, 0.23, 0, { rotate: [-0.08, 0, 0.14] });
    neck.add(hat);
    const hatBrim = part(propGeo('workerHatBrim', () => new THREE.CylinderGeometry(0.195, 0.205, 0.022, 12)), hatMat, 0, 0.23, 0.015, { rotate: [-0.08, 0, 0.14] });
    neck.add(hatBrim);
  }
  if (typeKey === 'walker' && v.outfit === 'hoodie') {
    const hood = part(propGeo('walkerHoodG', () => new THREE.SphereGeometry(0.184, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)), clothMat, 0, 0.215, -0.022, { rotate: [-0.28, 0, 0] });
    neck.add(hood);
  }
  if (heavy) {
    const helmMat = propMat('bruteHelm', () => new THREE.MeshStandardMaterial({ color: 0x20252a, roughness: 0.45, metalness: 0.7 }));
    neck.add(part(propGeo('bruteCrackedHelm', () => new THREE.SphereGeometry(0.168, 12, 10, 0, Math.PI * 1.45, 0, Math.PI * 0.56)), helmMat, -0.01, 0.22, -0.01, { rotate: [-0.1, -0.5, 0.12] }));
  }
  if (typeKey === 'stalker') {
    const hoodMat = propMat('stalkerCowl', () => new THREE.MeshStandardMaterial({ color: 0x1e2636, roughness: 0.92, side: THREE.DoubleSide }));
    const hood = part(propGeo('stalkerHood', () => new THREE.SphereGeometry(0.185, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)), hoodMat, 0, 0.22, -0.02);
    hood.rotation.x = -0.3;
    neck.add(hood);
  }

  // Deep rounded bloody throat behind teeth + uneven yellow-stained rotting upper fangs
  const throat = part(g.throat, M.socket, 0, 0.118, 0.068);
  throat.scale.set(1.05, 1.15, 0.8);
  neck.add(throat);
  neck.add(part(g.gumArch, M.tongue, 0, 0.132, 0.098, { rotate: [Math.PI / 2, 0, 0] }));
  const rFace = modelRng(2203 + variantIdx * 71 + typeKey.charCodeAt(0));
  for (let i = -3; i <= 3; i++) {
    if (i === 1 && variantIdx % 2 === 0) continue; // Missing broken tooth gap
    const ang = (i / 3.4) * 1.05;
    const tooth = part(g.tooth, M.tooth, Math.sin(ang) * 0.052, 0.118, 0.098 + Math.cos(ang) * 0.034, { rotate: [Math.PI, 0, (rFace() - 0.5) * 0.25] });
    tooth.scale.y = 0.72 + rFace() * 0.55;
    neck.add(tooth);
    detail.push(tooth);
  }

  // Unhinged asymmetrical torn lower jaw (THREE.Group pivot!) + crimson cheek tendons + lolling wet tongue
  const jaw = new THREE.Group();
  jaw.position.set(0.006, 0.096, 0.052);
  jaw.rotation.set(0.46, 0, 0.12);
  neck.add(jaw);
  jaw.add(part(g.jawBase, skinMat, 0, -0.028, 0.034, { rotate: [0.22, 0, Math.PI / 2] }));
  jaw.add(part(g.gumArch, M.tongue, 0, -0.004, 0.036, { rotate: [Math.PI / 2, 0, 0] }));
  for (const sx of [-1, 1]) {
    const ct = part(g.cheekTendon, M.tongue, sx * 0.056, 0.03, 0.022, { rotate: [-0.28, 0, sx * -0.22] });
    jaw.add(ct);
    detail.push(ct);
  }
  for (let i = -3; i <= 3; i++) {
    if (i === -2 && variantIdx % 2 === 1) continue;
    const ang = (i / 3.4) * 1.02;
    const lt = part(g.tooth, M.tooth, Math.sin(ang) * 0.048, 0.012, 0.036 + Math.cos(ang) * 0.042, { rotate: [0.12, 0, (rFace() - 0.5) * 0.28] });
    jaw.add(lt);
    detail.push(lt);
  }
  const tongue = part(g.tongue, M.tongue, 0.012, -0.014, 0.076, { rotate: [1.38, 0.18, -0.22] });
  jaw.add(tongue);
  const chinDrip = part(g.tear, M.blood, 0.004, -0.052, 0.088, { rotate: [0.35, 0, 0.1] });
  chinDrip.scale.set(1.8, 0.9, 1);
  jaw.add(chinDrip);
  detail.push(tongue, chinDrip);

  // Sleek tapered stringy matted hair locks draping over skull & temples (NO sphere dots!)
  for (let i = 0; i < 14; i++) {
    const a = Math.PI * 0.18 + (i / 13) * Math.PI * 1.62;
    const hLen = 0.65 + rFace() * 0.85;
    const px = Math.cos(a) * 0.118;
    const pz = Math.sin(a) * 0.115 - 0.02;
    const tuft = part(g.hair, M.hair, px, 0.235 - hLen * 0.03, pz, { rotate: [Math.PI + (pz < 0 ? -0.18 : 0.12), a, Math.cos(a) * 0.24] });
    tuft.scale.set(1.1, hLen, 0.45);
    neck.add(tuft);
    detail.push(tuft);
  }

  if (spitter || bloater) {
    // Swollen acid sac: readable from across the street from both back and front!
    const sac = part(g.sac, M.acid, 0, 0.34, -0.15);
    sac.scale.set(bloater ? 1.85 : 1.05, bloater ? 1.6 : 0.92, bloater ? 1.3 : 0.8);
    hips.add(sac);
    sac.userData.part = 'lowerTorso';
    extraHits.push(sac);
    if (spitter) {
      const throatAcid = part(g.sac, M.acid, 0, 0.56, 0.145);
      throatAcid.scale.set(0.68, 0.58, 0.62);
      throatAcid.userData.part = 'upperTorso';
      hips.add(throatAcid);
      extraHits.push(throatAcid);
    }
    const sacGlow = glowSprite(0x9dff3d, bloater ? 1.7 : 0.85, bloater ? 0.62 : 0.5);
    sacGlow.position.set(0, 0.36, -0.22);
    hips.add(sacGlow);
    if (bloater) {
      // Front abdomen blister cluster + flank sacs + ruptured hazmat harness straps.
      const frontBlister = part(g.sac, M.acid, 0.04, 0.24, 0.22);
      frontBlister.scale.set(0.95, 0.85, 0.72);
      frontBlister.userData.part = 'lowerTorso';
      hips.add(frontBlister);
      extraHits.push(frontBlister);
      for (const s of [-1, 1]) {
        const side = part(g.sac, M.acid, s * 0.21, 0.18, -0.01);
        side.scale.set(0.85, 1.25, 0.85);
        side.userData.part = 'lowerTorso';
        hips.add(side);
        extraHits.push(side);
      }
      const hazStrap = part(propGeo('bloatStrap', () => new THREE.BoxGeometry(0.56, 0.06, 0.44)),
        propMat('hazardYellow', () => new THREE.MeshStandardMaterial({ color: 0xffc233, emissive: 0x9a6400, emissiveIntensity: 0.45, roughness: 0.45 })),
        0, 0.46, 0.02);
      hips.add(hazStrap);
    }
    const drool = part(g.tongue, M.acid, 0, 0.045, 0.125);
    drool.scale.set(0.8, 1.5, 0.8);
    jaw.add(drool);
    detail.push(drool);
  }

  // Arms: asymmetrical sleeves (ripped off to raw meat on alternate variants) + elongated curved claws!
  const shoulderX = thin ? 0.19 : bulky ? 0.295 : 0.228;
  const arm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * shoulderX, 0.54, 0.015);
    hips.add(shoulder);
    const bare = side === 1 && variantIdx % 2 === 0;
    shoulder.add(part(g.shoulder, bare ? M.tongue : clothMat, 0, 0, 0));
    const upper = part(g.upperArm, bare ? skinMat : (side === -1 ? clothMat : skinMat), 0, -0.17, 0, { castShadow: true });
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.35, 0);
    shoulder.add(elbow);
    elbow.add(part(g.joint, skinMat, 0, 0, 0));
    const fore = part(g.foreArm, skinMat, 0, -0.16, 0);
    elbow.add(fore);
    const hand = part(g.hand, skinMat, 0, -0.33, 0.015);
    elbow.add(hand);
    // Elongated crooked claw fingers & crusted dark nails (close-up LOD detail)
    for (let f = 0; f < 4; f++) {
      const fx = -0.024 + f * 0.016;
      const finger = part(g.finger, skinMat, fx, -0.068, 0.012, { rotate: [0.4 + (f % 2) * 0.22, 0, (f - 1.5) * 0.14] });
      hand.add(finger);
      const claw = part(g.claw, M.nail, fx, -0.098, 0.032, { rotate: [0.95, 0, (f - 1.5) * 0.14] });
      hand.add(claw);
      detail.push(finger, claw);
    }
    const thumb = part(g.finger, skinMat, side * -0.036, -0.022, 0.014, { rotate: [0.3, 0, side * 0.85] });
    hand.add(thumb);
    detail.push(thumb);
    return { shoulder, elbow, hand, upper, fore };
  };
  const armL = arm(-1);
  const armR = arm(1);

  // Legs: hip -> thigh -> knee joint -> shredded calf (exposed tibia bone on alternate variants!) -> foot.
  const hipX = thin ? 0.105 : bulky ? 0.17 : 0.125;
  const leg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * hipX, 0.02, 0);
    hips.add(hip);
    const thigh = part(g.thigh, pantsMat, 0, -0.21, 0, { castShadow: true });
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);
    const exposedShin = side === 1 && v.shinBone && !bulky;
    knee.add(part(g.kneeJoint, exposedShin ? M.tongue : pantsMat, 0, 0, 0));
    const shin = part(exposedShin ? g.shinMeat : g.shin, exposedShin ? M.tongue : pantsMat, 0, -0.21, exposedShin ? -0.02 : 0);
    knee.add(shin);
    if (exposedShin) {
      const tibia = part(g.shinBone, boneMat, 0, -0.21, 0.018);
      knee.add(tibia);
      detail.push(tibia);
    }
    const foot = part(g.foot, pantsMat, 0, -0.42, 0, { rotate: [0, side === 1 ? -0.16 : 0.08, 0] });
    knee.add(foot);
    return { hip, knee, foot, thigh, shin };
  };
  const legL = leg(-1);
  const legR = leg(1);

  // Locational anatomical hitboxes: loose outer `shirt` is kept cosmetic so
  // overlapping jacket/torso geometry never produces phantom duplicate hits.
  if (typeKey !== 'lurker') {
    head.userData.part = 'head';
    head.userData.limbId = 'head';
    neckMesh.userData.part = 'upperTorso';
    chest.userData.part = 'upperTorso';
    belly.userData.part = 'lowerTorso';
    pelvis.userData.part = 'lowerTorso';
  }
  armL.upper.userData.limbId = 'armL';
  armL.fore.userData.limbId = 'armL';
  armR.upper.userData.limbId = 'armR';
  armR.fore.userData.limbId = 'armR';
  legL.thigh.userData.limbId = 'legL';
  legL.shin.userData.limbId = 'legL';
  legR.thigh.userData.limbId = 'legR';
  legR.shin.userData.limbId = 'legR';

  const limbHits = [
    armL.upper, armL.fore, armR.upper, armR.fore,
    legL.thigh, legL.shin, legR.thigh, legR.shin,
  ];
  for (const limb of limbHits) limb.userData.part = 'limb';

  // Small facial and hand detail is skipped with distance: at forty bodies it
  // is the difference between a few hundred draw calls and a thousand.
  return {
    group,
    rig: {
      hips,
      torso: belly,
      neck,
      neckMesh,
      head,
      jaw,
      armL: { shoulder: armL.shoulder, elbow: armL.elbow, hand: armL.hand, upper: armL.upper, fore: armL.fore },
      armR: { shoulder: armR.shoulder, elbow: armR.elbow, hand: armR.hand, upper: armR.upper, fore: armR.fore },
      legL: { hip: legL.hip, knee: legL.knee, foot: legL.foot, thigh: legL.thigh, shin: legL.shin },
      legR: { hip: legR.hip, knee: legR.knee, foot: legR.foot, thigh: legR.thigh, shin: legR.shin },
      facialDetail: [brow, nose, jaw, socketL, socketR, tongue, ...lids, ...(scalp ? [scalp] : [])],
      eyeGlints,
    },
    hitMeshes: [head, neckMesh, chest, belly, pelvis, ...limbHits, ...extraHits],
    detail,
  };
}

// ---------------------------------------------------------------- props

const propCache = new Map();

function propMat(key, make) {
  if (!propCache.has(key)) propCache.set(key, make());
  return propCache.get(key);
}

/** Shared cached procedural PBR-style textures for crisp vehicles, props, and weapons. */
function brushedMetalTex(baseHex = '#6c757e') {
  return cached(`bmetal_${baseHex}`, () => canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) {
      const a = 0.04 + Math.random() * 0.08;
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.1})`;
      ctx.fillRect(0, y, s, 1);
    }
    for (let i = 0; i < 45; i++) {
      ctx.strokeStyle = `rgba(220,230,240,${0.05 + Math.random() * 0.08})`;
      ctx.lineWidth = 0.8;
      const x = Math.random() * s;
      const y = Math.random() * s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 32, y + (Math.random() - 0.5) * 6);
      ctx.stroke();
    }
  }));
}

function knurledPolymerTex(baseHex = '#2a302e') {
  return cached(`kpoly_${baseHex}`, () => canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 6) {
      for (let x = 0; x < s; x += 6) {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(x, y, 3, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x + 3, y + 3, 2, 2);
      }
    }
  }));
}

function weatheredPaintTex(hex) {
  return cached(`wpaint_${hex}`, () => canvasTexture(128, (ctx, s) => {
    const c = new THREE.Color(hex);
    const r = (c.r * 255) | 0;
    const g = (c.g * 255) | 0;
    const b = (c.b * 255) | 0;
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, 0, s, s);
    // Subtle satin automotive clearcoat gradient + light road dust near bottom
    if (ctx.createLinearGradient) {
      const grad = ctx.createLinearGradient(0, 0, 0, s);
      if (grad && grad.addColorStop) {
        grad.addColorStop(0, 'rgba(255,255,255,0.08)');
        grad.addColorStop(0.55, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(22,20,18,0.28)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, s, s);
      }
    }
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = Math.random() > 0.5
        ? 'rgba(255,255,255,0.04)'
        : 'rgba(18,16,14,0.06)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 2 + Math.random() * 4, 1 + Math.random() * 2);
    }
  }));
}

const propGeoCache = new Map();
function propGeo(key, make) {
  if (!propGeoCache.has(key)) propGeoCache.set(key, make());
  return propGeoCache.get(key);
}

/**
 * Street wreck: sedan, van or pickup, long axis on X.
 * Uses cached textured materials & shared wheel/trim geometries for potato-PC performance
 * with realistic multi-part proportions (sloped windshields, A/B/C pillars, bumpers, grilles).
 */
export function buildCar(rng, colors = [0x6e3a38, 0x3b5060, 0x525244, 0x584458, 0x6c543c, 0x3c524c]) {
  const color = colors[Math.floor(rng() * colors.length)];
  const g = new THREE.Group();
  const paint = propMat(`carPaint_${color}`, () => new THREE.MeshStandardMaterial({
    color: 0xffffff, map: weatheredPaintTex(color), roughness: 0.56, metalness: 0.38,
  }));
  const paintDark = propMat(`carDark_${color}`, () => new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).multiplyScalar(0.55), roughness: 0.82, metalness: 0.25,
  }));
  const glass = propMat('carGlass', () => new THREE.MeshStandardMaterial({
    color: 0x1a2a38, roughness: 0.14, metalness: 0.78,
  }));
  const rubber = propMat('carRubber', () => new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.94 }));
  const chrome = propMat('carChrome', () => new THREE.MeshStandardMaterial({ color: 0xb2bec6, roughness: 0.3, metalness: 0.86 }));
  const bumperMat = propMat('carBumper', () => new THREE.MeshStandardMaterial({ color: 0x262a2e, roughness: 0.72, metalness: 0.4 }));
  const grilleMat = propMat('carGrille', () => new THREE.MeshStandardMaterial({ color: 0x121518, roughness: 0.85, metalness: 0.35 }));
  const headlightMat = propMat('headlight', () => new THREE.MeshStandardMaterial({
    color: 0xfff3d0, emissive: 0xffd9a0, emissiveIntensity: 0.75, roughness: 0.25,
  }));
  const taillightMat = propMat('taillight', () => new THREE.MeshStandardMaterial({
    color: 0x7c1414, emissive: 0xc21e1e, emissiveIntensity: 0.65, roughness: 0.35,
  }));

  const wheelGeo = propGeo('carWheel', () => new THREE.CylinderGeometry(0.41, 0.41, 0.26, 12));
  const hubGeo = propGeo('carHub', () => new THREE.CylinderGeometry(0.2, 0.2, 0.28, 8));
  const wheelArchGeo = propGeo('carArch', () => new THREE.BoxGeometry(0.96, 0.16, 0.12));
  const unitBox = propGeo('unitBox', () => new THREE.BoxGeometry(1, 1, 1));
  const boxM = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = false) => {
    const m = new THREE.Mesh(unitBox, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    if (cast) m.castShadow = true;
    return m;
  };

  const wheel = (wx, wz) => {
    const tyre = new THREE.Mesh(wheelGeo, rubber);
    tyre.rotation.x = Math.PI / 2;
    tyre.position.set(wx, 0.41, wz);
    tyre.castShadow = true;
    g.add(tyre);
    const hub = new THREE.Mesh(hubGeo, chrome);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(wx, 0.41, wz);
    g.add(hub);
    const arch = new THREE.Mesh(wheelArchGeo, bumperMat);
    arch.position.set(wx, 0.85, wz > 0 ? wz + 0.04 : wz - 0.04);
    g.add(arch);
  };

  const lightsAndBumpers = (frontX, backX, y, width = 1.88, spread = 0.64) => {
    g.add(boxM(0.18, 0.22, width + 0.06, bumperMat, frontX + 0.04, 0.48, 0));
    g.add(boxM(0.18, 0.22, width + 0.06, bumperMat, backX - 0.04, 0.5, 0));
    g.add(boxM(0.06, 0.26, 0.86, grilleMat, frontX + 0.02, y - 0.04, 0));
    for (const wz of [-spread, spread]) {
      g.add(boxM(0.08, 0.16, 0.34, headlightMat, frontX + 0.02, y, wz));
      g.add(boxM(0.08, 0.14, 0.32, taillightMat, backX - 0.02, y + 0.04, wz));
    }
    g.add(boxM(0.03, 0.13, 0.34, chrome, frontX + 0.13, 0.48, 0));
    g.add(boxM(0.03, 0.13, 0.34, chrome, backX - 0.13, 0.5, 0));
  };

  const roll = rng();
  const van = roll > 0.74;
  const pickup = roll > 0.5 && roll <= 0.74;

  if (van) {
    // Cargo van: tall body, sloped front cab hood, framed windshield, roof rack
    g.add(boxM(4.5, 1.48, 1.98, paint, -0.05, 1.18, 0, 0, 0, 0, true));
    g.add(boxM(0.9, 0.68, 1.94, paint, 2.05, 0.82, 0, 0, 0, 0, true));
    g.add(boxM(0.1, 0.68, 1.76, glass, 2.15, 1.54, 0, 0, 0, -0.34));
    g.add(boxM(3.0, 0.08, 0.08, paintDark, -0.5, 1.98, 0.82));
    g.add(boxM(3.0, 0.08, 0.08, paintDark, -0.5, 1.98, -0.82));
    for (const wz of [-1.0, 1.0]) {
      g.add(boxM(1.3, 0.52, 0.03, glass, 1.25, 1.52, wz));
      g.add(boxM(0.08, 1.38, 0.03, paintDark, 0.52, 1.18, wz));
      g.add(boxM(0.14, 0.12, 0.22, bumperMat, 1.85, 1.22, wz * 1.08));
    }
    g.add(boxM(0.04, 1.36, 1.84, paintDark, -2.31, 1.18, 0));
    wheel(1.52, 0.94); wheel(-1.48, 0.94); wheel(1.52, -0.94); wheel(-1.48, -0.94);
    lightsAndBumpers(2.48, -2.32, 0.86, 1.98, 0.68);
  } else if (pickup) {
    // Pickup: grounded chassis, cab with A/B pillars, flat roof, open cargo bed
    g.add(boxM(4.6, 0.34, 1.92, bumperMat, -0.05, 0.58, 0, 0, 0, 0, true));
    g.add(boxM(1.9, 0.54, 1.88, paint, 1.3, 0.88, 0, 0, 0, 0, true));
    g.add(boxM(1.52, 0.56, 1.72, glass, 0.45, 1.4, 0));
    g.add(boxM(1.32, 0.1, 1.78, paint, 0.38, 1.72, 0, 0, 0, 0, true));
    // A/B pillars framing cab windows
    for (const wz of [-0.84, 0.84]) {
      g.add(boxM(0.1, 0.62, 0.08, paintDark, 1.14, 1.4, wz, 0, 0, 0.36));
      g.add(boxM(0.1, 0.62, 0.08, paintDark, -0.26, 1.4, wz));
      g.add(boxM(0.14, 0.1, 0.2, bumperMat, 0.98, 1.18, wz * 1.18));
      g.add(boxM(2.15, 0.46, 0.1, paint, -1.28, 0.98, wz));
    }
    g.add(boxM(2.1, 0.12, 1.78, paintDark, -1.28, 0.78, 0));
    g.add(boxM(0.1, 0.46, 1.82, paint, -2.32, 0.98, 0));
    wheel(1.52, 0.93); wheel(-1.42, 0.93); wheel(1.52, -0.93); wheel(-1.42, -0.93);
    lightsAndBumpers(2.24, -2.36, 0.88, 1.9, 0.66);
  } else {
    // Realistic multi-part sedan: sloped hood & windshield, flat roof, A/B/C pillars, rear glass
    g.add(boxM(4.36, 0.56, 1.86, paint, 0, 0.68, 0, 0, 0, 0, true));
    g.add(boxM(1.36, 0.14, 1.78, paint, 1.42, 0.99, 0, 0, 0, -0.08)); // sloped hood
    g.add(boxM(1.06, 0.12, 1.76, paint, -1.6, 0.98, 0, 0, 0, 0.05));  // trunk deck
    // Glass greenhouse core
    g.add(boxM(1.88, 0.48, 1.56, glass, -0.14, 1.24, 0));
    // Solid flat roof cap
    g.add(boxM(1.48, 0.1, 1.62, paint, -0.18, 1.52, 0, 0, 0, 0, true));
    // Sloped front windshield & rear glass panes
    g.add(boxM(0.08, 0.62, 1.58, glass, 0.8, 1.24, 0, 0, 0, 0.66));
    g.add(boxM(0.08, 0.58, 1.56, glass, -1.1, 1.24, 0, 0, 0, -0.72));
    // A / B / C pillars + door seams + side mirrors
    for (const wz of [-0.82, 0.82]) {
      g.add(boxM(0.09, 0.64, 0.09, paintDark, 0.78, 1.24, wz, 0, 0, 0.66));
      g.add(boxM(0.09, 0.52, 0.08, paintDark, -0.14, 1.26, wz));
      g.add(boxM(0.11, 0.62, 0.09, paintDark, -1.06, 1.24, wz, 0, 0, -0.72));
      g.add(boxM(0.16, 0.1, 0.22, bumperMat, 0.76, 1.06, wz * 1.22));
      g.add(boxM(2.6, 0.07, 0.06, bumperMat, -0.1, 0.4, wz > 0 ? 0.94 : -0.94));
    }
    wheel(1.42, 0.92); wheel(-1.42, 0.92); wheel(1.42, -0.92); wheel(-1.42, -0.92);
    lightsAndBumpers(2.16, -2.16, 0.82, 1.86, 0.64);
  }

  return g;
}

/** Heavy military APC / troop transport wreck (shared cached materials). */
export function buildApc(rng) {
  const g = new THREE.Group();
  const armor = propMat('apcArmor', () => new THREE.MeshStandardMaterial({
    color: 0xffffff, map: weatheredPaintTex(0x3f4e3c), roughness: 0.78, metalness: 0.35,
  }));
  const darkArmor = propMat('apcDark', () => new THREE.MeshStandardMaterial({ color: 0x262e24, roughness: 0.88, metalness: 0.3 }));
  const wheelMat = propMat('carRubber', () => new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.94 }));
  const rimMat = propMat('apcRim', () => new THREE.MeshStandardMaterial({ color: 0x3b443c, roughness: 0.6, metalness: 0.5 }));
  const glass = propMat('carGlass', () => new THREE.MeshStandardMaterial({ color: 0x1a2a38, roughness: 0.14, metalness: 0.78 }));
  const hazard = propMat('apcHazard', () => new THREE.MeshStandardMaterial({
    color: 0xff9d2e, emissive: 0xcc5800, emissiveIntensity: 1.2, roughness: 0.35, toneMapped: false,
  }));
  const headMat = propMat('headlight', () => new THREE.MeshStandardMaterial({
    color: 0xfff3d0, emissive: 0xffd9a0, emissiveIntensity: 0.75, roughness: 0.25,
  }));

  const hull = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.38, 2.6), armor);
  hull.position.y = 1.28;
  hull.castShadow = true;
  hull.receiveShadow = true;
  g.add(hull);

  // Side armor skirts
  for (const s of [-1.34, 1.34]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.48, 0.14), darkArmor);
    skirt.position.set(0, 1.05, s);
    g.add(skirt);
  }

  // Sloped front glacis plate & headlights
  const glacis = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.15, 2.58), armor);
  glacis.position.set(2.65, 1.46, 0);
  glacis.rotation.z = -0.52;
  glacis.castShadow = true;
  g.add(glacis);
  for (const hz of [-0.88, 0.88]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.3), headMat);
    h.position.set(3.26, 1.22, hz);
    g.add(h);
  }

  // Armored viewport slits
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 1.05), glass);
  slit.position.set(2.44, 1.72, 0);
  g.add(slit);

  // Commander's turret, hatch & autocannon barrel
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.98, 0.62, 10), armor);
  turret.position.set(-0.2, 2.28, 0);
  turret.castShadow = true;
  g.add(turret);
  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 2.4, 8), darkArmor);
  gun.rotation.z = Math.PI / 2;
  gun.position.set(1.5, 2.35, 0);
  gun.castShadow = true;
  g.add(gun);
  const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 2.0, 5), darkArmor);
  whip.position.set(-1.6, 2.9, -0.7);
  g.add(whip);

  // 8 grounded combat wheels (exact contact at y = 0)
  const wheelGeo = propGeo('apcWheel', () => new THREE.CylinderGeometry(0.55, 0.55, 0.38, 12));
  const hubGeo = propGeo('apcHub', () => new THREE.CylinderGeometry(0.24, 0.24, 0.4, 8));
  for (const side of [-1.42, 1.42]) {
    for (let i = 0; i < 4; i++) {
      const wx = -2.1 + i * 1.4;
      const tyre = new THREE.Mesh(wheelGeo, wheelMat);
      tyre.rotation.x = Math.PI / 2;
      tyre.position.set(wx, 0.55, side);
      tyre.castShadow = true;
      g.add(tyre);
      const hub = new THREE.Mesh(hubGeo, rimMat);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(wx, 0.55, side);
      g.add(hub);
    }
  }

  // Emergency roof strobe
  const strobelight = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.26, 8), hazard);
  strobelight.position.set(-1.4, 2.1, 0.7);
  g.add(strobelight);

  return g;
}

/** Street lamp: grounded steel flange, tapered pole, cobrahead arm, hooded fixture & light cone. */
export function buildLamp(sideSign = 1) {
  const g = new THREE.Group();
  const metal = propMat('lampMetal', () => new THREE.MeshStandardMaterial({
    color: 0x354048, roughness: 0.65, metalness: 0.6,
  }));
  const baseGeo = propGeo('lampBase', () => new THREE.CylinderGeometry(0.22, 0.28, 0.38, 8));
  const poleGeo = propGeo('lampPole', () => new THREE.CylinderGeometry(0.085, 0.125, 6.2, 8));
  const armGeo = propGeo('lampArm', () => new THREE.BoxGeometry(1.5, 0.11, 0.11));
  const hoodGeo = propGeo('lampHood', () => new THREE.BoxGeometry(0.56, 0.16, 0.34));
  const bulbGeo = propGeo('lampBulb', () => new THREE.BoxGeometry(0.42, 0.06, 0.22));

  const base = new THREE.Mesh(baseGeo, metal);
  base.position.y = 0.19;
  g.add(base);

  const pole = new THREE.Mesh(poleGeo, metal);
  pole.position.y = 3.2;
  pole.castShadow = true;
  g.add(pole);

  const arm = new THREE.Mesh(armGeo, metal);
  arm.position.set(sideSign * 0.68, 6.26, 0);
  g.add(arm);

  const hood = new THREE.Mesh(hoodGeo, metal);
  hood.position.set(sideSign * 1.32, 6.2, 0);
  g.add(hood);

  const headMat = propMat('lampHead', () => new THREE.MeshStandardMaterial({
    color: 0xfff4d6, emissive: 0xffd092, emissiveIntensity: 3.4, roughness: 0.35, toneMapped: false,
  }));
  const bulb = new THREE.Mesh(bulbGeo, headMat);
  bulb.position.set(sideSign * 1.32, 6.1, 0);
  g.add(bulb);

  const halo = glowSprite(0xffcb88, 2.8, 0.72);
  halo.position.copy(bulb.position);
  g.add(halo);

  const shaft = lightCone(0xffbe76, 3.3, 6.1, 0.16);
  shaft.position.copy(bulb.position);
  g.add(shaft);

  g.userData.bulb = bulb.position.clone();
  return g;
}

/** Day 16: Shootable transformer box mounted on utility pole with power conduit & insulator horns. */
export function buildTransformerBox() {
  const g = new THREE.Group();
  const boxMat = propMat('transformerBody', () => new THREE.MeshStandardMaterial({
    color: 0x4a555e, roughness: 0.65, metalness: 0.7,
  }));
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.45), boxMat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // High-voltage warning emblem
  const warnMat = propMat('hazardYellow', () => new THREE.MeshStandardMaterial({
    color: 0xffcc00, emissive: 0xffaa00, emissiveIntensity: 0.4, roughness: 0.5,
  }));
  const emblem = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.25), warnMat);
  emblem.position.set(0, 0, 0.23);
  g.add(emblem);

  // Ceramic insulators on top
  const ceramicMat = propMat('insulatorCeramic', () => new THREE.MeshStandardMaterial({
    color: 0x8d5c41, roughness: 0.4,
  }));
  for (const ox of [-0.15, 0.15]) {
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.22, 8), ceramicMat);
    ins.position.set(ox, 0.45, 0);
    g.add(ins);
  }
  return g;
}

/** Day 16: Physics-enabled throwable propane tank cylinder with brass valve and collar. */
export function buildPropaneTank() {
  const g = new THREE.Group();
  const tankMat = propMat('propaneTankMat', () => new THREE.MeshStandardMaterial({
    color: 0xd9dedf, roughness: 0.45, metalness: 0.65,
  }));
  // Main pressurized cylinder
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.55, 14), tankMat);
  cyl.position.y = 0.28;
  cyl.castShadow = true;
  cyl.receiveShadow = true;
  g.add(cyl);

  // Rounded top cap
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), tankMat);
  cap.position.y = 0.55;
  g.add(cap);

  // Brass valve & collar handle
  const brassMat = propMat('propaneBrass', () => new THREE.MeshStandardMaterial({
    color: 0xbfa15f, roughness: 0.35, metalness: 0.85,
  }));
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 8), brassMat);
  valve.position.y = 0.66;
  g.add(valve);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 6, 12), tankMat);
  collar.position.y = 0.64;
  collar.rotation.x = Math.PI / 2;
  g.add(collar);

  return g;
}

/** Day 17: Directional Claymore mine with scissor legs and red laser sensor. */
export function buildClaymore() {
  const g = new THREE.Group();
  const mineMat = propMat('claymoreBody', () => new THREE.MeshStandardMaterial({
    color: 0x3d443a, roughness: 0.75, metalness: 0.45,
  }));
  // Curved rectangular body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.1), mineMat);
  body.position.y = 0.22;
  body.castShadow = true;
  g.add(body);

  // Scissor legs
  const legMat = propMat('claymoreLegs', () => new THREE.MeshStandardMaterial({
    color: 0x222622, roughness: 0.5, metalness: 0.8,
  }));
  for (const lx of [-0.14, 0.14]) {
    const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 6), legMat);
    leg1.position.set(lx, 0.12, 0.06);
    leg1.rotation.x = 0.35;
    g.add(leg1);

    const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 6), legMat);
    leg2.position.set(lx, 0.12, -0.06);
    leg2.rotation.x = -0.35;
    g.add(leg2);
  }

  // Front yellow embossed warning label
  const labelMat = propMat('claymoreLabel', () => new THREE.MeshStandardMaterial({
    color: 0xc8a832, roughness: 0.6,
  }));
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.08), labelMat);
  label.position.set(0, 0.22, -0.052);
  label.rotation.y = Math.PI;
  g.add(label);

  // Red optical laser sensor lens & tripwire beam
  const laserLensMat = propMat('laserLens', () => new THREE.MeshBasicMaterial({ color: 0xff1010 }));
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), laserLensMat);
  lens.position.set(0, 0.28, -0.05);
  g.add(lens);

  // Laser guide beam extending forward 3.5m
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xff0022, transparent: true, opacity: 0.65 });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.018, 3.5, 6), beamMat);
  beam.rotation.x = Math.PI / 2;
  beam.position.set(0, 0.28, -1.75);
  g.add(beam);
  g.userData.laser = beam;

  return g;
}

/** Day 17: Deployable automated sentry turret with tripod, swivel receiver, and 9mm barrels. */
export function buildSentryTurret() {
  const g = new THREE.Group();
  const metalMat = propMat('sentryMetal', () => new THREE.MeshStandardMaterial({
    color: 0x2e353b, roughness: 0.55, metalness: 0.75,
  }));
  const darkMat = propMat('sentryDark', () => new THREE.MeshStandardMaterial({
    color: 0x181c1f, roughness: 0.7, metalness: 0.6,
  }));

  // Tripod base legs
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.52, 8), metalMat);
    leg.position.set(Math.sin(angle) * 0.24, 0.24, Math.cos(angle) * 0.24);
    leg.rotation.x = Math.cos(angle) * 0.5;
    leg.rotation.z = -Math.sin(angle) * 0.5;
    leg.castShadow = true;
    g.add(leg);
  }

  // Central column pedestal
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.38, 10), darkMat);
  col.position.y = 0.38;
  g.add(col);

  // Swivel head (rotates with currentYaw)
  const head = new THREE.Group();
  head.position.y = 0.56;

  // Receiver housing
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.44), metalMat);
  receiver.castShadow = true;
  head.add(receiver);

  // Dual 9mm barrels extending forward (-Z)
  for (const bx of [-0.06, 0.06]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.38, 8), darkMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(bx, 0.02, -0.32);
    head.add(barrel);
  }

  // Side cylindrical ammo drum
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 12), darkMat);
  drum.rotation.z = Math.PI / 2;
  drum.position.set(0.18, -0.02, 0.05);
  head.add(drum);

  // Sensor optic lens (Green active, Red tracking)
  const opticMat = new THREE.MeshBasicMaterial({ color: 0x00ff88 });
  const optic = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), opticMat);
  optic.position.set(0, 0.12, -0.2);
  head.add(optic);
  head.userData.optic = optic;

  g.add(head);
  g.userData.head = head;
  g.userData.muzzleOffset = new THREE.Vector3(0, 0.58, -0.5);

  return g;
}

/** Day 17: Deployable concertina razor barbed wire coil obstacle. */
export function buildBarbedWire() {
  const g = new THREE.Group();
  const wireMat = propMat('barbedWireMat', () => new THREE.MeshStandardMaterial({
    color: 0x6e767c, roughness: 0.6, metalness: 0.85,
  }));
  const stakeMat = propMat('wireStakeMat', () => new THREE.MeshStandardMaterial({
    color: 0x2a3138, roughness: 0.7, metalness: 0.65,
  }));

  // Support ground stakes
  for (const sx of [-0.95, 0.95]) {
    const stake = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.05), stakeMat);
    stake.position.set(sx, 0.26, 0);
    stake.castShadow = true;
    g.add(stake);
  }

  // Concertina coiled wire loops (7 overlapping spiral rings across width)
  for (let i = 0; i < 7; i++) {
    const cx = -0.8 + i * 0.26;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.016, 6, 14), wireMat);
    ring.position.set(cx, 0.24, (i % 2 === 0 ? 0.05 : -0.05));
    ring.rotation.y = Math.PI / 2 + (i % 2 === 0 ? 0.2 : -0.2);
    ring.castShadow = true;
    g.add(ring);
  }

  // Cross razor strands
  for (const sy of [0.14, 0.26, 0.38]) {
    const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 2.1, 6), wireMat);
    strand.rotation.z = Math.PI / 2;
    strand.position.set(0, sy, 0);
    g.add(strand);
  }

  return g;
}

/** Day 18: Tactical emergency road flare with burning magnesium head. */
export function buildRoadFlare() {
  const g = new THREE.Group();
  const tubeMat = propMat('flareTube', () => new THREE.MeshStandardMaterial({
    color: 0xcc2626, roughness: 0.75, metalness: 0.1,
  }));
  const capMat = propMat('flareCap', () => new THREE.MeshStandardMaterial({
    color: 0x1a1a1a, roughness: 0.6, metalness: 0.3,
  }));
  const burningMat = new THREE.MeshBasicMaterial({ color: 0xffeedd });

  // Flare cylinder casing (length 0.32m, radius 0.024m)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 10), tubeMat);
  body.rotation.z = Math.PI / 2;
  g.add(body);

  // Black bottom cap
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 10), capMat);
  cap.rotation.z = Math.PI / 2;
  cap.position.x = -0.15;
  g.add(cap);

  // Incandescent burning magnesium head
  const burningTip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), burningMat);
  burningTip.position.x = 0.15;
  g.add(burningTip);
  g.userData.tip = burningTip;

  return g;
}

/** Day 19: Locked military supply locker with hinged swinging door. */
export function buildMilitaryLocker() {
  const g = new THREE.Group();
  const metalMat = propMat('milLockerMetal', () => new THREE.MeshStandardMaterial({
    color: 0x2b382e, roughness: 0.55, metalness: 0.65,
  }));
  const darkMetal = propMat('milLockerTrim', () => new THREE.MeshStandardMaterial({
    color: 0x161c18, roughness: 0.7, metalness: 0.8,
  }));
  const lootMat = propMat('milLockerLoot', () => new THREE.MeshStandardMaterial({
    color: 0x3d4d38, roughness: 0.5, metalness: 0.4,
  }));

  // Outer cabinet shell (width 0.75m, height 1.75m, depth 0.55m)
  const shell = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.75, 0.55), metalMat);
  shell.position.y = 0.875;
  shell.castShadow = true;
  shell.receiveShadow = true;
  g.add(shell);

  // Metal reinforcement rims
  const topRim = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.06, 0.59), darkMetal);
  topRim.position.y = 1.75;
  g.add(topRim);
  const baseRim = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.08, 0.59), darkMetal);
  baseRim.position.y = 0.04;
  g.add(baseRim);

  // Interior ammo canister and salvage box visible upon opening
  const ammoCan = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.38), lootMat);
  ammoCan.position.set(0.1, 0.6, 0.02);
  g.add(ammoCan);

  // Hinged door group (hinge located at x = -0.375)
  const doorGroup = new THREE.Group();
  doorGroup.position.set(-0.375, 0.875, 0.28);

  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.73, 1.68, 0.04), metalMat);
  doorPanel.position.set(0.365, 0, 0);
  doorPanel.castShadow = true;
  doorGroup.add(doorPanel);

  // Handle / digital lock housing
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.05), darkMetal);
  lock.position.set(0.64, 0, 0.03);
  doorGroup.add(lock);

  // Red/green lock LED indicator
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  led.position.set(0.64, 0.05, 0.06);
  doorGroup.add(led);

  g.add(doorGroup);
  g.userData.door = doorGroup;
  g.userData.led = led;

  return g;
}

/** Day 19: Abandoned vehicle trunk compartment with opening trunk lid. */
export function buildCarTrunk() {
  const g = new THREE.Group();
  const chassisMat = propMat('carTrunkBody', () => new THREE.MeshStandardMaterial({
    color: 0x2e353b, roughness: 0.6, metalness: 0.5,
  }));
  const bumperMat = propMat('carTrunkBumper', () => new THREE.MeshStandardMaterial({
    color: 0x141618, roughness: 0.85, metalness: 0.2,
  }));
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xb31a1a });

  // Rear vehicle chassis (width 1.35m, height 0.68m, depth 0.95m)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.68, 0.95), chassisMat);
  chassis.position.y = 0.34;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  g.add(chassis);

  // Rear bumper
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 0.2), bumperMat);
  bumper.position.set(0, 0.18, 0.52);
  g.add(bumper);

  // Red taillight lenses
  for (const sx of [-0.55, 0.55]) {
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.04), lightMat);
    light.position.set(sx, 0.44, 0.49);
    g.add(light);
  }

  // Trunk lid with top-front hinge (hinge at z = -0.42, y = 0.68)
  const lidGroup = new THREE.Group();
  lidGroup.position.set(0, 0.68, -0.42);

  const lidPanel = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.05, 0.86), chassisMat);
  lidPanel.position.set(0, 0, 0.43);
  lidPanel.castShadow = true;
  lidGroup.add(lidPanel);

  g.add(lidGroup);
  g.userData.lid = lidGroup;

  return g;
}

/** Day 19: High-value airdrop supply crate with parachute canopy and smoke beacon. */
export function buildAirdropCrate() {
  const g = new THREE.Group();
  const crateMat = propMat('airdropCrateMat', () => new THREE.MeshStandardMaterial({
    color: 0x3f4e3c, roughness: 0.5, metalness: 0.55,
  }));
  const trimMat = propMat('airdropTrimMat', () => new THREE.MeshStandardMaterial({
    color: 0x1a2118, roughness: 0.6, metalness: 0.7,
  }));
  const hazardMat = propMat('airdropHazardMat', () => new THREE.MeshStandardMaterial({
    color: 0xdeb830, roughness: 0.45, metalness: 0.2,
  }));
  const chuteMat = propMat('airdropChuteMat', () => new THREE.MeshStandardMaterial({
    color: 0xf55a2a, roughness: 0.75, metalness: 0.05, side: THREE.DoubleSide,
  }));
  const cordMat = propMat('airdropCordMat', () => new THREE.MeshBasicMaterial({ color: 0xdddddd }));

  // Main reinforced crate body (width 1.2m, height 0.95m, depth 1.2m)
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.95, 1.2), crateMat);
  body.position.y = 0.475;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Corner protective bumpers
  for (const cx of [-0.6, 0.6]) {
    for (const cz of [-0.6, 0.6]) {
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.98, 0.12), trimMat);
      bumper.position.set(cx, 0.475, cz);
      g.add(bumper);
    }
  }

  // Yellow hazard diagonal trim bands
  const band1 = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 0.08), hazardMat);
  band1.position.set(0, 0.55, 0.61);
  g.add(band1);
  const band2 = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 0.08), hazardMat);
  band2.position.set(0, 0.55, -0.61);
  g.add(band2);

  // Top lid assembly
  const lidGroup = new THREE.Group();
  lidGroup.position.set(0, 0.95, 0);

  const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 1.24), trimMat);
  lidMesh.castShadow = true;
  lidGroup.add(lidMesh);

  // Smoke flare canister mounted on lid
  const flareCan = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 10), new THREE.MeshStandardMaterial({
    color: 0xcc2222, roughness: 0.5, metalness: 0.4,
  }));
  flareCan.position.set(0.35, 0.14, 0.35);
  lidGroup.add(flareCan);

  // Glowing beacon tip and point light
  const beaconTip = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  beaconTip.position.set(0.35, 0.28, 0.35);
  lidGroup.add(beaconTip);

  const beaconLight = new THREE.PointLight(0xff3b30, 0.8, 14);
  beaconLight.position.set(0.35, 0.4, 0.35);
  lidGroup.add(beaconLight);

  g.add(lidGroup);

  // Parachute assembly (canopy dome + suspension lines)
  const chuteGroup = new THREE.Group();
  chuteGroup.position.set(0, 3.8, 0);

  // Hemispherical canopy dome
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.7, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), chuteMat);
  canopy.position.y = 0;
  chuteGroup.add(canopy);

  // 6 suspension lines connecting canopy hem to crate lid corners
  const attachPoints = [
    [-0.55, 0.95, -0.55],
    [0.55, 0.95, -0.55],
    [-0.55, 0.95, 0.55],
    [0.55, 0.95, 0.55],
    [0, 0.95, -0.58],
    [0, 0.95, 0.58],
  ];

  for (let i = 0; i < attachPoints.length; i++) {
    const pt = attachPoints[i];
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(pt[0], pt[1] - 3.8, pt[2]),
      new THREE.Vector3(Math.cos((i / 6) * Math.PI * 2) * 1.65, 0, Math.sin((i / 6) * Math.PI * 2) * 1.65),
    ]);
    const line = new THREE.Line(lineGeo, cordMat);
    chuteGroup.add(line);
  }

  g.add(chuteGroup);

  g.userData.lid = lidGroup;
  g.userData.chute = chuteGroup;
  g.userData.beaconLight = beaconLight;

  return g;
}


/** Skip / dumpster with a lid that is always half open (shared cached materials). */
export function buildDumpster(rng) {
  const g = new THREE.Group();
  const body = propMat('dumpBody', () => new THREE.MeshStandardMaterial({ color: 0x3b4e44, roughness: 0.82, metalness: 0.35 }));
  const wheelMat = propMat('carRubber', () => new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.94 }));
  const box = new THREE.Mesh(propGeo('dumpBox', () => new THREE.BoxGeometry(2.3, 1.35, 1.35)), body);
  box.position.y = 0.74;
  box.castShadow = true;
  box.receiveShadow = true;
  g.add(box);

  const lid = new THREE.Mesh(propGeo('dumpLid', () => new THREE.BoxGeometry(2.34, 0.08, 1.4)), body);
  lid.position.set(0, 1.44, -0.2);
  lid.rotation.x = -0.45 - rng() * 0.3;
  g.add(lid);

  const wGeo = propGeo('dumpWheel', () => new THREE.CylinderGeometry(0.14, 0.14, 0.1, 8));
  for (const wz of [-0.55, 0.55]) {
    const wheel = new THREE.Mesh(wGeo, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0.9, 0.14, wz);
    g.add(wheel);
  }
  return g;
}

/** Police barricade (shared cached materials). */
export function buildBarrier(rng) {
  const g = new THREE.Group();
  const wood = propMat('barrierWood', () => new THREE.MeshStandardMaterial({ color: 0x9c8252, roughness: 0.92 }));
  const stripe = propMat('barrierStripe', () => new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.88 }));

  const plank = new THREE.Mesh(propGeo('barPlank', () => new THREE.BoxGeometry(2.4, 0.34, 0.07)), wood);
  plank.position.y = 0.95;
  plank.castShadow = true;
  g.add(plank);

  const markGeo = propGeo('barMark', () => new THREE.BoxGeometry(0.34, 0.34, 0.08));
  for (const sx of [-0.7, 0.7]) {
    const mark = new THREE.Mesh(markGeo, stripe);
    mark.position.set(sx, 0.95, 0.01);
    mark.rotation.z = 0.6;
    g.add(mark);
  }

  const legGeo = propGeo('barLeg', () => new THREE.BoxGeometry(0.08, 1.2, 0.07));
  for (const sx of [-1, 1]) {
    const legA = new THREE.Mesh(legGeo, wood);
    legA.position.set(sx, 0.6, 0.24);
    legA.rotation.x = 0.28;
    g.add(legA);
    const legB = new THREE.Mesh(legGeo, wood);
    legB.position.set(sx, 0.6, -0.24);
    legB.rotation.x = -0.28;
    g.add(legB);
  }
  g.rotation.y = (rng() - 0.5) * 0.6;
  return g;
}

/** Dead tree with a couple of bare forks. */
export function buildTree(rng) {
  const g = new THREE.Group();
  const bark = propMat('bark', () => new THREE.MeshStandardMaterial({ color: 0x2b221a, roughness: 1 }));
  const h = 4.2 + rng() * 3.4;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.3, h, 7), bark);
  trunk.position.y = h / 2;
  trunk.castShadow = true;
  g.add(trunk);

  const branches = 2 + Math.floor(rng() * 3);
  for (let b = 0; b < branches; b++) {
    const bl = 1.4 + rng() * 1.8;
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.1, bl, 5), bark);
    branch.position.set(0, h * (0.55 + rng() * 0.4), 0);
    branch.rotation.z = (rng() - 0.5) * 1.5;
    branch.rotation.x = (rng() - 0.5) * 1.5;
    branch.translateY(bl / 2);
    g.add(branch);
  }
  g.rotation.y = rng() * Math.PI;
  return g;
}

// ---------------------------------------------------------------- weapons

function metalBumpTex() {
  return cached('bmetal_bump', () => canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) {
      const v = 110 + ((y * 17) % 36);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, s, 1);
    }
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(220,220,220,0.28)' : 'rgba(40,40,40,0.28)';
      ctx.lineWidth = 1;
      const x = (i * 29) % s;
      const y = (i * 47) % s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 22, y + 2);
      ctx.stroke();
    }
  }, false));
}

function polymerBumpTex() {
  return cached('kpoly_bump', () => canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#686868';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 6) {
      for (let x = 0; x < s; x += 6) {
        ctx.fillStyle = '#d8d8d8';
        ctx.fillRect(x, y, 3, 3);
        ctx.fillStyle = '#242424';
        ctx.fillRect(x + 3, y + 3, 2, 2);
      }
    }
  }, false));
}

const gunMats = {
  steel: new THREE.MeshStandardMaterial({ color: 0xffffff, map: brushedMetalTex('#a3b1be'), bumpMap: metalBumpTex(), bumpScale: 0.009, roughness: 0.24, metalness: 0.86, envMapIntensity: 1.5 }),
  dark: new THREE.MeshStandardMaterial({ color: 0xffffff, map: brushedMetalTex('#4d5662'), bumpMap: metalBumpTex(), bumpScale: 0.007, roughness: 0.36, metalness: 0.68, envMapIntensity: 1.25 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xd8e2ec, roughness: 0.14, metalness: 0.94, envMapIntensity: 1.75 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xdfb152, roughness: 0.22, metalness: 0.9, envMapIntensity: 1.65 }),
  polymer: new THREE.MeshStandardMaterial({ color: 0xffffff, map: knurledPolymerTex('#323b38'), bumpMap: polymerBumpTex(), bumpScale: 0.016, roughness: 0.72, metalness: 0.12, envMapIntensity: 0.85 }),
  glove: new THREE.MeshStandardMaterial({ color: 0xffffff, map: knurledPolymerTex('#44473e'), bumpMap: polymerBumpTex(), bumpScale: 0.012, roughness: 0.88, metalness: 0.05 }),
  bore: new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 1 }),
  reticle: new THREE.MeshStandardMaterial({ color: 0xff5533, emissive: 0xff2a12, emissiveIntensity: 2.6, toneMapped: false }),
  scopeLens: new THREE.MeshStandardMaterial({ color: 0x1e5c78, emissive: 0x4fc0ea, emissiveIntensity: 1.2, roughness: 0.05, metalness: 0.72, envMapIntensity: 2.0 }),
  glow: new THREE.MeshStandardMaterial({ color: 0xb6ff74, emissive: 0x86f02a, emissiveIntensity: 1.65, roughness: 0.3, toneMapped: false }),
};
for (const k of ['glove', 'bore', 'reticle', 'scopeLens', 'glow', 'brass']) {
  gunMats[k].userData = { isNoCamo: true };
}

function bx(w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}

function cyl(r1, r2, h, mat, x, y, z, rx = 0, ry = 0, rz = 0, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}

// A gloved hand: palm mass, four wrapped fingers and a thumb. It is the single
// biggest thing that sells a first-person weapon.
function glovedHand(g, gripY, gripZ, side = 1, tilt = 0) {
  const M = gunMats;
  const handGroup = new THREE.Group();
  handGroup.userData.isHandPart = true;
  const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.052, 4, 10), M.glove);
  palm.position.set(side * 0.028, gripY + 0.008, gripZ + 0.006);
  palm.rotation.set(0.12 + tilt, 0, side * 0.14);
  handGroup.add(palm);

  for (let f = 0; f < 4; f++) {
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.026, 3, 7), M.glove);
    finger.position.set(side * 0.02, gripY + 0.026 - f * 0.022, gripZ - 0.026);
    finger.rotation.set(0.35, 0, side * 0.5);
    handGroup.add(finger);
    const knuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.022, 3, 7), M.glove);
    knuckle.position.set(side * 0.006, gripY + 0.024 - f * 0.022, gripZ - 0.036);
    knuckle.rotation.set(0.5, 0, side * 1.15);
    handGroup.add(knuckle);
  }

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.05, 3, 8), M.glove);
  thumb.position.set(side * 0.03, gripY + 0.05, gripZ - 0.008);
  thumb.rotation.set(-0.5, 0, side * 0.35);
  handGroup.add(thumb);

  // Sleeve cuff, so the arm does not end in mid air.
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.12, 10), M.polymer);
  cuff.position.set(side * 0.055, gripY - 0.055, gripZ + 0.075);
  cuff.rotation.set(0.5, 0, side * 0.22);
  handGroup.add(cuff);
  g.add(handGroup);
}

function buildPistol() {
  const M = gunMats;
  const g = new THREE.Group();

  // Reciprocating slide group (blows back on fire, locks back on empty mag).
  const slideGroup = new THREE.Group();
  slideGroup.add(bx(0.034, 0.038, 0.198, M.steel, 0, 0.012, -0.07));
  slideGroup.add(bx(0.026, 0.012, 0.196, M.dark, 0, 0.033, -0.07));
  slideGroup.add(bx(0.03, 0.014, 0.05, M.steel, 0, 0.03, -0.155));

  // Cocking serrations, ejection port & chrome slide guide rails.
  for (let i = 0; i < 6; i++) {
    slideGroup.add(bx(0.0355, 0.022, 0.003, M.dark, 0, 0.012, 0.004 - i * 0.008));
  }
  slideGroup.add(bx(0.012, 0.014, 0.042, M.chrome, 0.013, 0.022, -0.056));
  slideGroup.add(bx(0.009, 0.009, 0.026, M.brass, 0.0155, 0.02, -0.056));
  slideGroup.add(bx(0.036, 0.004, 0.15, M.chrome, 0, -0.004, -0.068));

  // Front sight with glowing tritium dot.
  slideGroup.add(bx(0.007, 0.011, 0.007, M.dark, 0, 0.043, -0.155));
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 8, 6), M.glow);
  dot.position.set(0, 0.048, -0.155);
  slideGroup.add(dot);

  // Rear sight notch with dual tritium dots.
  slideGroup.add(bx(0.008, 0.01, 0.008, M.dark, -0.011, 0.043, 0.012));
  slideGroup.add(bx(0.008, 0.01, 0.008, M.dark, 0.011, 0.043, 0.012));
  const rearL = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 6, 5), M.glow);
  rearL.position.set(-0.011, 0.046, 0.0165);
  slideGroup.add(rearL);
  const rearR = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 6, 5), M.glow);
  rearR.position.set(0.011, 0.046, 0.0165);
  slideGroup.add(rearR);

  g.add(slideGroup);
  g.userData.slideGroup = slideGroup;

  // Toggleable Red Dot micro-reflex attachment ('reddot')
  const reddotGrp = new THREE.Group();
  reddotGrp.userData.attachmentId = 'reddot';
  reddotGrp.visible = false;
  reddotGrp.add(bx(0.028, 0.018, 0.042, M.dark, 0, 0.048, -0.02));
  reddotGrp.add(bx(0.024, 0.016, 0.004, M.chrome, 0, 0.062, -0.036));
  const reddotDot = new THREE.Mesh(new THREE.SphereGeometry(0.003, 6, 5), M.reticle);
  reddotDot.position.set(0, 0.062, -0.032);
  reddotGrp.add(reddotDot);
  slideGroup.add(reddotGrp);

  // Fixed barrel muzzle & bore (revealed when slide locks back).
  g.add(cyl(0.0105, 0.0105, 0.014, M.dark, 0, 0.012, -0.174, Math.PI / 2));
  g.add(cyl(0.0075, 0.0075, 0.006, M.bore, 0, 0.012, -0.178, Math.PI / 2));

  // Frame, beavertail, trigger guard, trigger, hammer (sealed seamlessly to grip).
  g.add(bx(0.031, 0.028, 0.155, M.dark, 0, -0.014, -0.012));
  g.add(bx(0.03, 0.02, 0.036, M.dark, 0, -0.004, 0.048, -0.22));
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0045, 6, 14, Math.PI * 1.25), M.dark);
  guard.position.set(0, -0.04, -0.03);
  guard.rotation.set(Math.PI / 2, 0, Math.PI * 0.9);
  g.add(guard);
  g.add(bx(0.007, 0.022, 0.006, M.steel, 0, -0.04, -0.028, 0.18));
  g.add(bx(0.011, 0.018, 0.014, M.chrome, 0, 0.018, 0.036, -0.35));

  // Grip: raked back, with side panels, solid upper tang, and chrome magwell base.
  g.add(bx(0.031, 0.118, 0.044, M.polymer, 0, -0.068, 0.032, -0.17));
  g.add(bx(0.033, 0.096, 0.03, M.polymer, 0, -0.072, 0.03, -0.17));
  g.add(bx(0.036, 0.012, 0.05, M.chrome, 0, -0.126, 0.042, -0.17));

  glovedHand(g, -0.08, 0.03, 1, 0);

  g.userData.muzzle = new THREE.Vector3(0, 0.012, -0.2);
  return g;
}

function buildSmg() {
  const M = gunMats;
  const g = new THREE.Group();

  // Receiver with a tapered top cover, Picatinny rail notches & ejection port.
  g.add(bx(0.052, 0.075, 0.3, M.steel, 0, 0.005, -0.08));
  g.add(bx(0.044, 0.026, 0.3, M.dark, 0, 0.05, -0.08));
  for (let i = 0; i < 8; i++) {
    g.add(bx(0.046, 0.006, 0.008, M.chrome, 0, 0.065, -0.19 + i * 0.028));
  }
  g.add(bx(0.008, 0.018, 0.052, M.chrome, 0.025, 0.016, -0.085));
  g.add(bx(0.006, 0.011, 0.03, M.brass, 0.027, 0.016, -0.085));
  g.add(bx(0.05, 0.03, 0.1, M.polymer, 0, -0.03, 0.04));

  // Barrel shroud with vent slots.
  g.add(cyl(0.019, 0.019, 0.16, M.steel, 0, 0.012, -0.28, Math.PI / 2, 0, 0, 14));
  for (let i = 0; i < 5; i++) {
    g.add(bx(0.042, 0.008, 0.016, M.dark, 0, 0.012, -0.24 - i * 0.026));
  }
  g.add(cyl(0.008, 0.008, 0.02, M.bore, 0, 0.012, -0.36, Math.PI / 2));

  // Red-dot optic.
  g.add(bx(0.03, 0.03, 0.07, M.dark, 0, 0.078, -0.1));
  g.add(bx(0.026, 0.026, 0.006, M.steel, 0, 0.08, -0.135));
  const reticle = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), M.reticle);
  reticle.position.set(0, 0.08, -0.128);
  g.add(reticle);

  // Magazine, forward grip, stock.
  g.add(bx(0.036, 0.16, 0.054, M.polymer, 0, -0.11, -0.06));
  const extMag = bx(0.038, 0.095, 0.056, M.chrome, 0, -0.22, -0.06);
  extMag.userData.attachmentId = 'exttube';
  extMag.visible = false;
  g.add(extMag);
  g.add(bx(0.026, 0.1, 0.03, M.polymer, 0, -0.07, -0.22, 0.25));
  g.add(bx(0.03, 0.05, 0.14, M.polymer, 0, 0.0, 0.16));
  g.add(bx(0.036, 0.062, 0.05, M.polymer, 0, -0.028, 0.06, -0.15));

  glovedHand(g, -0.03, 0.055, 1, 0);

  // Reciprocating side charging handle
  const boltHandle = new THREE.Group();
  boltHandle.add(bx(0.018, 0.01, 0.022, M.steel, 0.032, 0.034, -0.14));
  g.add(boltHandle);
  g.userData.slideGroup = boltHandle;

  g.userData.muzzle = new THREE.Vector3(0, 0.012, -0.37);
  return g;
}

function buildShotgun() {
  const M = gunMats;
  const g = new THREE.Group();

  // Receiver, chrome ejection port + brass shell peek, and long barrel.
  g.add(bx(0.06, 0.085, 0.26, M.dark, 0, 0.005, -0.06));
  g.add(bx(0.008, 0.02, 0.064, M.chrome, 0.029, 0.018, -0.06));
  g.add(bx(0.006, 0.013, 0.044, M.brass, 0.031, 0.018, -0.06));
  for (let i = 0; i < 4; i++) {
    g.add(cyl(0.008, 0.008, 0.042, M.brass, -0.034, 0.006, -0.02 - i * 0.024, 0, 0, 0, 8));
  }
  g.add(cyl(0.017, 0.017, 0.5, M.steel, 0, 0.026, -0.42, Math.PI / 2, 0, 0, 14));
  g.add(cyl(0.022, 0.022, 0.3, M.dark, 0, -0.006, -0.32, Math.PI / 2, 0, 0, 12));

  // Reciprocating pump with grooves.
  const pumpGroup = new THREE.Group();
  pumpGroup.add(bx(0.062, 0.06, 0.14, M.polymer, 0, -0.01, -0.28));
  for (let i = 0; i < 4; i++) {
    pumpGroup.add(bx(0.064, 0.05, 0.006, M.dark, 0, -0.01, -0.235 - i * 0.022));
  }
  g.add(pumpGroup);
  g.userData.slideGroup = pumpGroup;

  // Bead sight and shell tube cap.
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 6), M.glow);
  bead.position.set(0, 0.045, -0.62);
  g.add(bead);
  g.add(cyl(0.02, 0.02, 0.02, M.steel, 0, 0.026, -0.665, Math.PI / 2));
  const chokeTube = cyl(0.022, 0.022, 0.065, M.chrome, 0, 0.026, -0.695, Math.PI / 2, 0, 0, 12);
  chokeTube.userData.attachmentId = 'choke';
  chokeTube.visible = false;
  g.add(chokeTube);

  // Stock and grip.
  g.add(bx(0.048, 0.09, 0.2, M.polymer, 0, -0.005, 0.16, 0.06));
  g.add(bx(0.05, 0.12, 0.03, M.polymer, 0, -0.02, 0.26, 0.06));
  g.add(bx(0.038, 0.07, 0.05, M.polymer, 0, -0.05, 0.03, -0.2));
  g.add(bx(0.05, 0.05, 0.12, M.dark, 0, -0.05, -0.14));

  glovedHand(g, -0.05, 0.04, 1, 0);

  g.userData.muzzle = new THREE.Vector3(0, 0.026, -0.68);
  return g;
}

function buildRifle() {
  const M = gunMats;
  const g = new THREE.Group();

  // Receiver with a flat top rail, chrome ejection port & reciprocating bolt.
  g.add(bx(0.05, 0.072, 0.36, M.steel, 0, 0.006, -0.1));
  g.add(bx(0.008, 0.018, 0.062, M.chrome, 0.024, 0.018, -0.08));
  g.add(bx(0.006, 0.011, 0.038, M.brass, 0.026, 0.018, -0.08));
  const rifleBolt = new THREE.Group();
  rifleBolt.add(bx(0.016, 0.016, 0.065, M.chrome, 0.026, 0.018, -0.08));
  g.add(rifleBolt);
  g.userData.slideGroup = rifleBolt;
  g.add(bx(0.044, 0.016, 0.36, M.dark, 0, 0.049, -0.1));
  for (let i = 0; i < 7; i++) {
    g.add(bx(0.046, 0.008, 0.004, M.steel, 0, 0.057, -0.24 + i * 0.026));
  }

  // Barrel, muzzle brake and handguard venting.
  g.add(cyl(0.0125, 0.0125, 0.42, M.steel, 0, 0.012, -0.48, Math.PI / 2, 0, 0, 14));
  g.add(cyl(0.026, 0.024, 0.2, M.polymer, 0, 0.012, -0.36, Math.PI / 2, 0, 0, 12));
  for (let i = 0; i < 5; i++) {
    g.add(cyl(0.0275, 0.0275, 0.008, M.dark, 0, 0.012, -0.29 - i * 0.036, Math.PI / 2, 0, 0, 12));
  }
  g.add(cyl(0.021, 0.019, 0.07, M.dark, 0, 0.012, -0.71, Math.PI / 2, 0, 0, 12));
  const compBrake = bx(0.034, 0.032, 0.065, M.chrome, 0, 0.012, -0.725);
  compBrake.userData.attachmentId = 'compensator';
  compBrake.visible = false;
  g.add(compBrake);
  g.add(cyl(0.008, 0.008, 0.012, M.bore, 0, 0.012, -0.748, Math.PI / 2));

  // Scope: tube, both bells, mounts, glowing glass.
  g.add(bx(0.022, 0.026, 0.05, M.dark, 0, 0.082, -0.16));
  g.add(bx(0.022, 0.026, 0.05, M.dark, 0, 0.082, -0.05));
  g.add(cyl(0.021, 0.021, 0.19, M.dark, 0, 0.104, -0.105, Math.PI / 2, 0, 0, 14));
  g.add(cyl(0.029, 0.023, 0.05, M.steel, 0, 0.104, -0.215, Math.PI / 2, 0, 0, 14));
  g.add(cyl(0.026, 0.023, 0.04, M.steel, 0, 0.104, 0.005, Math.PI / 2, 0, 0, 14));
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16), M.scopeLens);
  lens.position.set(0, 0.104, -0.241);
  lens.rotation.y = Math.PI;
  g.add(lens);
  g.add(cyl(0.011, 0.011, 0.022, M.steel, 0, 0.128, -0.1));

  // Magazine, pistol grip, trigger, stock and cheek riser.
  g.add(bx(0.036, 0.15, 0.06, M.polymer, 0, -0.11, -0.06, 0.1));
  g.add(bx(0.034, 0.1, 0.048, M.polymer, 0, -0.08, 0.055, -0.22));
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.004, 6, 14, Math.PI * 1.3), M.dark);
  guard.position.set(0, -0.045, 0.008);
  guard.rotation.set(Math.PI / 2, 0, Math.PI * 0.92);
  g.add(guard);
  g.add(bx(0.007, 0.02, 0.006, M.steel, 0, -0.045, 0.005, 0.2));
  g.add(bx(0.036, 0.062, 0.2, M.polymer, 0, 0.0, 0.2, 0.04));
  g.add(bx(0.03, 0.03, 0.16, M.polymer, 0, 0.038, 0.2));
  g.add(bx(0.044, 0.1, 0.026, M.dark, 0, -0.01, 0.3));

  // Folded bipod under the handguard.
  for (const s of [-1, 1]) {
    g.add(bx(0.008, 0.008, 0.14, M.steel, s * 0.018, -0.026, -0.34, 0.3, s * 0.12));
  }

  glovedHand(g, -0.075, 0.075, 1, 0);
  const support = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.16, 4, 10), M.glove);
  support.userData.isHandPart = true;
  support.position.set(-0.03, -0.055, -0.34);
  support.rotation.set(0.35, 0, -0.5);
  g.add(support);

  g.userData.muzzle = new THREE.Vector3(0, 0.012, -0.755);
  return g;
}

function buildLurker() {
  const g = new THREE.Group();
  const lSkinMaps = skinPbrMaps(0x7c7672, 2, '#24182a', 1.25);
  const torsoMat = propMat('lurkerTorso', () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: lSkinMaps.map, bumpMap: lSkinMaps.bumpMap, bumpScale: 0.03, roughnessMap: lSkinMaps.roughnessMap, roughness: 1.0 }));
  const headMat = torsoMat;
  const socketMat = propMat('lurkerSocket', () => new THREE.MeshStandardMaterial({ color: 0x050203, roughness: 1.0 }));
  const eyeMat = propMat('lurkerEye', () => new THREE.MeshStandardMaterial({ color: 0xffa63a, emissive: 0xff6e1a, emissiveIntensity: 3.1, toneMapped: false }));
  const armMat = torsoMat;
  const legMat = propMat('lurkerLeg', () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: clothTexture(0x232022), roughness: 0.96 }));
  const cloakMat = propMat('lurkerCloak', () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: clothTexture(0x1b1819), roughness: 0.98, side: THREE.DoubleSide }));
  const jawMat = propMat('lurkerJaw', () => new THREE.MeshStandardMaterial({ color: 0x561014, roughness: 0.25 }));
  const clawMat = propMat('lurkerClaw', () => new THREE.MeshStandardMaterial({ color: 0x160f0c, roughness: 0.3 }));
  const toothMat = propMat('lurkerTooth', () => new THREE.MeshStandardMaterial({ color: 0xc2b386, roughness: 0.45 }));

  const torso = new THREE.Mesh(propGeo('lurkerTorsoG', () => new THREE.CapsuleGeometry(0.13, 0.42, 5, 10)), torsoMat);
  torso.position.y = 0.5;
  torso.rotation.x = 0.26;
  g.add(torso);

  const spineBoneMat = propMat('lurkerSpineM', () => new THREE.MeshStandardMaterial({ color: 0xcabfa0, roughness: 0.55 }));
  const spineGeo = propGeo('lurkerSpineG', () => new THREE.ConeGeometry(0.024, 0.085, 5));
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Mesh(spineGeo, spineBoneMat);
    sp.position.set(0, 0.32 + i * 0.075, -0.145 + i * 0.015);
    sp.rotation.x = -1.15;
    g.add(sp);
  }

  const head = new THREE.Mesh(propGeo('lurkerHeadG', () => makeSculptedHeadGeo(913, 0.88)), headMat);
  head.position.set(0, 0.74, -0.02);
  head.scale.set(0.84, 0.78, 0.88);
  g.add(head);

  // Twin deep sunken predator sockets & fierce ember eyes (replaces old single cyclops sphere!)
  for (const sx of [-1, 1]) {
    const sock = new THREE.Mesh(propGeo('lurkerSockG', () => new THREE.SphereGeometry(0.032, 8, 6)), socketMat);
    sock.position.set(sx * 0.044, 0.745, 0.07);
    g.add(sock);
    const eye = new THREE.Mesh(propGeo('lurkerEyeG', () => new THREE.SphereGeometry(0.014, 7, 5)), eyeMat);
    eye.position.set(sx * 0.044, 0.745, 0.09);
    g.add(eye);
  }
  const toothG = propGeo('lurkerToothG', () => new THREE.ConeGeometry(0.008, 0.028, 4));
  const clawG = propGeo('lurkerClawG', () => new THREE.ConeGeometry(0.008, 0.055, 4));

  const upperArmG = propGeo('lurkerUAG', () => new THREE.CapsuleGeometry(0.038, 0.28, 3, 7));
  const foreArmG = propGeo('lurkerFAG', () => new THREE.CapsuleGeometry(0.03, 0.28, 3, 7));
  const handG = propGeo('lurkerHandG', () => new THREE.CapsuleGeometry(0.026, 0.055, 3, 5));
  const arm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.16, 0.56, 0);
    g.add(shoulder);
    const upper = new THREE.Mesh(upperArmG, armMat);
    upper.position.set(0, -0.16, 0);
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.34, 0);
    shoulder.userData.elbow = elbow;
    shoulder.add(elbow);
    const fore = new THREE.Mesh(foreArmG, armMat);
    fore.position.set(0, -0.13, 0);
    elbow.add(fore);
    const hand = new THREE.Mesh(handG, armMat);
    hand.position.set(0, -0.3, 0.04);
    for (let f = -1; f <= 1; f++) {
      const cl = new THREE.Mesh(clawG, clawMat);
      cl.position.set(f * 0.016, -0.05, 0.02);
      cl.rotation.x = 0.85;
      hand.add(cl);
    }
    elbow.add(hand);
    shoulder.userData.elbow = elbow;
    shoulder.userData.hand = hand;
    return shoulder;
  };
  const armL = arm(-1);
  const armR = arm(1);
  g.add(armL, armR);

  const thighG = propGeo('lurkerThG', () => new THREE.CapsuleGeometry(0.05, 0.18, 3, 7));
  const shinG = propGeo('lurkerShG', () => new THREE.CapsuleGeometry(0.04, 0.18, 3, 7));
  const footG = propGeo('lurkerFtG', () => new THREE.BoxGeometry(0.08, 0.05, 0.16));
  const leg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.11, 0.18, 0);
    g.add(hip);
    const thigh = new THREE.Mesh(thighG, legMat);
    thigh.position.set(0, -0.1, 0);
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.set(0, -0.26, 0);
    hip.userData.knee = knee;
    hip.add(knee);
    const shin = new THREE.Mesh(shinG, legMat);
    shin.position.set(0, -0.1, 0);
    knee.add(shin);
    const foot = new THREE.Mesh(footG, legMat);
    foot.position.set(0, -0.26, 0.03);
    knee.add(foot);
    hip.userData.foot = foot;
    return hip;
  };
  const legL = leg(-1);
  const legR = leg(1);
  g.add(legL, legR);

  const cloak = new THREE.Mesh(propGeo('lurkerCloakG', () => new THREE.CylinderGeometry(0.18, 0.32, 0.5, 10, 1, true)), cloakMat);
  cloak.position.y = 0.4;
  cloak.rotation.x = 0.35;
  g.add(cloak);

  const jaw = new THREE.Group();
  jaw.position.set(0, 0.66, 0.048);
  jaw.rotation.x = 0.36;
  const jawBar = new THREE.Mesh(propGeo('lurkerJawG', () => new THREE.BoxGeometry(0.075, 0.028, 0.082)), jawMat);
  jaw.add(jawBar);
  for (let i = -2; i <= 2; i++) {
    const tt = new THREE.Mesh(toothG, toothMat);
    tt.position.set(i * 0.014, 0.018, 0.032);
    jaw.add(tt);
  }
  g.add(jaw);

  g.userData.rig = {
    armL: { shoulder: armL, elbow: armL.userData.elbow, hand: armL.userData.hand },
    armR: { shoulder: armR, elbow: armR.userData.elbow, hand: armR.userData.hand },
    legL: { hip: legL, knee: legL.userData.knee, foot: legL.userData.foot },
    legR: { hip: legR, knee: legR.userData.knee, foot: legR.userData.foot },
  };
  g.userData.jaw = jaw;
  g.userData.muzzle = new THREE.Vector3(0, 0.7, -0.18);
  return g;
}

function buildLurkerModel(def) {
  const g = buildLurker();
  const scale = def.scale || 0.86;
  g.scale.setScalar(scale);
  g.userData.variantScale = { x: scale, y: scale, z: scale };
  const aoGeo = propGeo('zombieAoDisc', () => new THREE.PlaneGeometry(1.15, 1.15));
  const aoMat = propMat('zombieAoMat', () => new THREE.MeshBasicMaterial({
    map: radialTexture('rgba(0,0,0,0.62)', 'rgba(0,0,0,0)'),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  }));
  const aoDisc = new THREE.Mesh(aoGeo, aoMat);
  aoDisc.rotation.x = -Math.PI / 2;
  aoDisc.position.y = 0.025;
  aoDisc.scale.setScalar(0.92);
  g.add(aoDisc);
  g.userData.aoDisc = aoDisc;

  // Lurkers keep head, torso, and limb hit volumes cleanly separated.
  const head = g.children.find((c) => c.position.y > 0.7 && c.geometry && c.geometry.type === 'SphereGeometry');
  const body = g.children.find((c) => c.geometry && c.geometry.type === 'CapsuleGeometry' && c.position.y < 0.6);
  const hitMeshes = [];
  if (head) {
    head.userData.part = 'head';
    hitMeshes.push(head);
  }
  if (body) {
    body.userData.part = 'upperTorso';
    hitMeshes.push(body);
  }
  const rig = g.userData.rig || {};
  for (const limbRoot of [rig.armL?.shoulder, rig.armR?.shoulder, rig.legL?.hip, rig.legR?.hip]) {
    if (!limbRoot) continue;
    limbRoot.traverse((child) => {
      if (child.isMesh) {
        child.userData.part = 'limb';
        hitMeshes.push(child);
      }
    });
  }

  // Minimal rig so the animator can still read a neck and hips from the lurker.
  const hips = new THREE.Group();
  hips.position.y = 0.18;
  g.add(hips);
  const neck = new THREE.Group();
  neck.position.set(0, 0.56, 0);
  hips.add(neck);

  const limbs = g.userData.rig || {};
  return {
    group: g,
    rig: {
      hips,
      torso: body || g,
      neck,
      head: head || g,
      jaw: g.userData.jaw || null,
      armL: limbs.armL || { shoulder: new THREE.Group(), elbow: new THREE.Group(), hand: new THREE.Group() },
      armR: limbs.armR || { shoulder: new THREE.Group(), elbow: new THREE.Group(), hand: new THREE.Group() },
      legL: limbs.legL || { hip: new THREE.Group(), knee: new THREE.Group(), foot: new THREE.Group() },
      legR: limbs.legR || { hip: new THREE.Group(), knee: new THREE.Group(), foot: new THREE.Group() },
    },
    hitMeshes,
    detail: [],
  };
}

function buildLmg() {
  const M = gunMats;
  const g = new THREE.Group();

  // Boxy receiver, Picatinny rail notches, and top cover with carry handle.
  g.add(bx(0.075, 0.095, 0.34, M.dark, 0, 0.005, -0.06));
  g.add(bx(0.06, 0.03, 0.3, M.steel, 0, 0.068, -0.06));
  for (let i = 0; i < 6; i++) {
    g.add(bx(0.056, 0.007, 0.008, M.chrome, 0, 0.085, -0.18 + i * 0.032));
  }
  // Exposed brass belt-feed links entering side receiver
  for (let i = 0; i < 4; i++) {
    g.add(cyl(0.0055, 0.0055, 0.032, M.brass, 0.044, -0.028 - i * 0.015, -0.05, Math.PI / 2, 0, 0, 7));
  }
  for (const s of [-1, 1]) {
    g.add(bx(0.01, 0.03, 0.02, M.steel, s * 0.03, 0.092, -0.1));
  }
  g.add(bx(0.05, 0.012, 0.02, M.steel, 0, 0.108, -0.1));

  // Barrel shroud + rotary 6-barrel cluster with dynamic heat glow
  g.add(cyl(0.032, 0.032, 0.24, M.polymer, 0, 0.02, -0.29, Math.PI / 2, 0, 0, 14));
  for (let i = 0; i < 4; i++) {
    g.add(bx(0.062, 0.013, 0.02, M.dark, 0, 0.02, -0.22 - i * 0.048));
  }
  const heatMat = new THREE.MeshStandardMaterial({
    color: 0x3b4248,
    metalness: 0.88,
    roughness: 0.28,
    emissive: new THREE.Color(0xff4210),
    emissiveIntensity: 0,
  });
  const barrelGroup = new THREE.Group();
  barrelGroup.position.set(0, 0.02, -0.46);
  const barrelCount = 6;
  const ringRadius = 0.0165;
  for (let i = 0; i < barrelCount; i++) {
    const a = (i / barrelCount) * Math.PI * 2;
    const rx = Math.cos(a) * ringRadius;
    const ry = Math.sin(a) * ringRadius;
    const tube = cyl(0.0055, 0.0055, 0.34, heatMat, rx, ry, -0.01, Math.PI / 2, 0, 0, 8);
    tube.userData.isHeatPart = true;
    barrelGroup.add(tube);
  }
  const collarRear = cyl(0.026, 0.026, 0.024, M.steel, 0, 0, 0.05, Math.PI / 2, 0, 0, 14);
  const collarFront = cyl(0.027, 0.025, 0.03, heatMat, 0, 0, -0.145, Math.PI / 2, 0, 0, 14);
  collarFront.userData.isHeatPart = true;
  const centerRod = cyl(0.007, 0.007, 0.35, M.dark, 0, 0, -0.015, Math.PI / 2, 0, 0, 10);
  const muzzleClamp = cyl(0.024, 0.021, 0.032, M.dark, 0, 0, -0.175, Math.PI / 2, 0, 0, 12);
  const bore = cyl(0.009, 0.009, 0.012, M.bore, 0, 0, -0.19, Math.PI / 2);
  barrelGroup.add(collarRear, collarFront, centerRod, muzzleClamp, bore);
  g.add(barrelGroup);
  g.userData.barrelGroup = barrelGroup;
  g.userData.heatMat = heatMat;

  // Ammo drum: a cylinder lying across the receiver.
  g.add(cyl(0.105, 0.105, 0.075, M.polymer, 0, -0.1, -0.05, 0, 0, Math.PI / 2, 18));
  g.add(cyl(0.108, 0.108, 0.012, M.steel, 0.04, -0.1, -0.05, 0, 0, Math.PI / 2, 18));

  // Bipod, angled out and planted, plus the sling loops.
  for (const s of [-1, 1]) {
    g.add(bx(0.008, 0.1, 0.008, M.steel, s * 0.05, -0.075, -0.4, 0, 0, s * 0.45));
  }
  g.add(bx(0.012, 0.012, 0.03, M.dark, -0.075, 0.0, -0.02));

  // Grip, trigger, stock.
  g.add(bx(0.036, 0.11, 0.052, M.polymer, 0, -0.085, 0.075, -0.2));
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0045, 6, 14, Math.PI * 1.3), M.dark);
  guard.position.set(0, -0.045, 0.03);
  guard.rotation.set(Math.PI / 2, 0, Math.PI * 0.92);
  g.add(guard);
  g.add(bx(0.04, 0.07, 0.2, M.polymer, 0, -0.005, 0.24, 0.05));
  g.add(bx(0.05, 0.11, 0.028, M.dark, 0, -0.02, 0.34, 0.05));

  glovedHand(g, -0.08, 0.09, 1, 0);

  g.userData.muzzle = new THREE.Vector3(0, 0.02, -0.655);
  return g;
}

/**
 * Left hand melee weapon. Built around the wrist origin, blade forward on -Z,
 * so the viewmodel can bob it with the same root transform as the firearm.
 */
export function buildMelee(kind = 'machete') {
  const M = gunMats;
  const g = new THREE.Group();

  // Forearm + sleeve, entering from the lower left of frame.
  const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.22, 4, 10), M.glove);
  forearm.position.set(0.02, -0.05, 0.17);
  forearm.rotation.x = 0.5;
  g.add(forearm);

  // Glove: palm, wrapped fingers, thumb.
  const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.06, 4, 10), M.glove);
  palm.position.set(0, 0, 0.02);
  palm.rotation.set(0.1, 0, 0.2);
  g.add(palm);
  for (let f = 0; f < 4; f++) {
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, 0.03, 3, 7), M.glove);
    finger.position.set(-0.012, 0.026 - f * 0.019, -0.012);
    finger.rotation.set(1.35, 0, 0.1);
    g.add(finger);
  }

  // Handle with grip rings, guard and pommel.
  const handleMat = kind === 'bat' ? M.steel : M.polymer;
  g.add(cyl(0.017, 0.017, 0.14, handleMat, 0, 0, 0.03, Math.PI / 2, 0, 0, 10));
  for (let i = 0; i < 5; i++) {
    g.add(cyl(0.019, 0.019, 0.006, M.dark, 0, 0, -0.02 + i * 0.024, Math.PI / 2, 0, 0, 10));
  }
  const wearMeshes = [];
  const bloodEdgeMat = new THREE.MeshStandardMaterial({ color: 0x6e0b10, roughness: 0.35, transparent: true, opacity: 0.0 });
  const scuffMat = new THREE.MeshStandardMaterial({ color: 0x202428, roughness: 0.9, transparent: true, opacity: 0.0 });

  if (kind === 'knife') {
    // Short, thin, taped: visibly a worse tool than the machete.
    g.add(bx(0.05, 0.014, 0.012, M.dark, 0, 0, -0.04));
    g.add(bx(0.009, 0.036, 0.24, M.steel, 0, -0.003, -0.16));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.07, 4), M.steel);
    tip.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
    tip.position.set(0, -0.003, -0.315);
    tip.scale.set(0.4, 1, 1);
    g.add(tip);
    g.add(bx(0.015, 0.015, 0.06, M.polymer, 0, 0.018, -0.07));
    const blood = bx(0.011, 0.02, 0.22, bloodEdgeMat, 0, -0.01, -0.17);
    const scuff = bx(0.012, 0.008, 0.14, scuffMat, 0, 0.006, -0.18);
    g.add(blood, scuff);
    wearMeshes.push(blood, scuff);
  } else if (kind === 'bat') {
    // Aluminium bat: thick barrel, taped grip, dented end cap.
    g.add(cyl(0.026, 0.038, 0.52, M.steel, 0, 0, -0.29, Math.PI / 2, 0, 0, 14));
    g.add(cyl(0.04, 0.04, 0.03, M.dark, 0, 0, -0.55, Math.PI / 2, 0, 0, 14));
    for (let i = 0; i < 3; i++) {
      g.add(cyl(0.03, 0.03, 0.018, M.polymer, 0, 0, -0.09 - i * 0.03, Math.PI / 2, 0, 0, 12));
    }
    const blood = cyl(0.039, 0.039, 0.18, bloodEdgeMat, 0, 0, -0.44, Math.PI / 2, 0, 0, 12);
    const scuff = cyl(0.0395, 0.0395, 0.06, scuffMat, 0, 0, -0.38, Math.PI / 2, 0, 0, 10);
    g.add(blood, scuff);
    wearMeshes.push(blood, scuff);
  } else {
    // Machete: guard, wide spine, tapered point.
    g.add(bx(0.075, 0.016, 0.014, M.steel, 0, 0, -0.045));
    const blade = bx(0.012, 0.062, 0.4, M.steel, 0, -0.004, -0.25);
    g.add(blade);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.031, 0.12, 4), M.steel);
    tip.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
    tip.position.set(0, -0.004, -0.51);
    tip.scale.set(0.4, 1, 1);
    g.add(tip);
    // Blood build-up and blunt wear scratches reflect blade durability.
    const blood = bx(0.014, 0.026, 0.34, bloodEdgeMat, 0, -0.018, -0.24);
    const scuff = bx(0.015, 0.01, 0.2, scuffMat, 0, 0.01, -0.26);
    g.add(blood, scuff);
    wearMeshes.push(blood, scuff);
    g.add(bx(0.016, 0.016, 0.1, M.polymer, 0, 0.026, -0.11));
  }
  g.userData.updateWear = (ratio = 0) => {
    const r = Math.max(0, Math.min(1, ratio));
    bloodEdgeMat.opacity = r * 0.92;
    scuffMat.opacity = r > 0.25 ? ((r - 0.25) / 0.75) * 0.85 : 0;
  };

  return g;
}

/** First-person weapon, pointing down -Z. */
export function buildGun(kind) {
  if (kind === 'smg') return buildSmg();
  if (kind === 'shotgun') return buildShotgun();
  if (kind === 'rifle') return buildRifle();
  if (kind === 'lmg' || kind === 'ripper') return buildLmg();
  return buildPistol();
}

/** Shared instance geometry for the many small props. */
export const PROP_GEO = {
  crate: new THREE.BoxGeometry(1, 1, 1),
  barrel: new THREE.CylinderGeometry(0.4, 0.4, 1.1, 12),
  sandbag: new THREE.BoxGeometry(0.8, 0.32, 0.45),
  barrier: new THREE.BoxGeometry(2.4, 0.95, 0.4),
  milCrate: new THREE.BoxGeometry(1.3, 0.65, 0.85),
  biohazardBarrel: new THREE.CylinderGeometry(0.42, 0.42, 1.15, 12),
  puddle: new THREE.CircleGeometry(1.4, 16),
  manhole: new THREE.CylinderGeometry(0.52, 0.52, 0.04, 16),
  debris: new THREE.DodecahedronGeometry(0.42, 0),
};

// Textured procedural prop materials (zero extra draw calls!)
function woodCrateTex() {
  return cached('propWoodCrate', () => canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#755636';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 22) {
      ctx.fillStyle = y % 44 === 0 ? 'rgba(0,0,0,0.14)' : 'rgba(255,220,170,0.08)';
      ctx.fillRect(0, y, s, 20);
      ctx.fillStyle = '#2d1e10';
      ctx.fillRect(0, y + 20, s, 2);
    }
    ctx.strokeStyle = '#3d2a16';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, s - 10, s - 10);
    ctx.beginPath();
    ctx.moveTo(8, 8); ctx.lineTo(s - 8, s - 8);
    ctx.moveTo(s - 8, 8); ctx.lineTo(8, s - 8);
    ctx.stroke();
    ctx.fillStyle = '#d8d2bc';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SUPPLY', s / 2, s / 2 + 5);
  }));
}

function barrelTex(baseHex, stripeHex, label) {
  return cached(`propBarrel_${baseHex}_${label}`, () => canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    // Horizontal steel drum ribs
    for (const y of [22, 64, 106]) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(0, y - 3, s, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(0, y, s, 4);
    }
    ctx.fillStyle = stripeHex;
    ctx.fillRect(0, 42, s, 20);
    ctx.fillStyle = '#111416';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, s / 2, 56);
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = 'rgba(30,18,12,0.16)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 4 + Math.random() * 8, 2 + Math.random() * 5);
    }
  }));
}

function barrierTex() {
  return cached('propBarrier', () => canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#8b908e';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 240; i++) {
      const v = 100 + Math.random() * 60;
      ctx.fillStyle = `rgba(${v},${v},${v},0.18)`;
      ctx.fillRect(Math.random() * s, Math.random() * s, 3, 3);
    }
    // Bold yellow/black diagonal hazard chevron band along top edge
    ctx.fillStyle = '#f2b824';
    ctx.fillRect(0, 8, s, 24);
    ctx.fillStyle = '#1a1c1e';
    for (let x = -24; x < s + 24; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 8); ctx.lineTo(x + 12, 8); ctx.lineTo(x, 32); ctx.lineTo(x - 12, 32);
      ctx.closePath(); ctx.fill();
    }
  }));
}

function sandbagTex() {
  return cached('propSandbag', () => canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#a89670';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(55,44,26,0.28)';
    ctx.lineWidth = 1;
    for (let i = 0; i < s; i += 6) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(s, i); ctx.stroke();
    }
    ctx.strokeStyle = '#5a4a30';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, s - 8, s - 8);
  }));
}

function milCrateTex() {
  return cached('propMilCrate', () => canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#475c40';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#253122';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, s - 8, s - 8);
    ctx.fillStyle = '#1e261c';
    ctx.fillRect(28, 16, 12, 20);
    ctx.fillRect(s - 40, 16, 12, 20);
    ctx.fillStyle = '#e6ebd4';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('AMMO', s / 2, s / 2 + 12);
  }));
}

function manholeTex() {
  return cached('propManhole', () => canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#33383c';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#181b1e';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(s / 2, s / 2, 56, 0, 6.3); ctx.stroke();
    ctx.beginPath(); ctx.arc(s / 2, s / 2, 36, 0, 6.3); ctx.stroke();
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(s / 2, s / 2);
      ctx.lineTo(s / 2 + Math.cos(ang) * 56, s / 2 + Math.sin(ang) * 56);
      ctx.stroke();
    }
  }));
}

export const PROP_MAT = {
  crate: new THREE.MeshStandardMaterial({ color: 0xffffff, map: woodCrateTex(), roughness: 0.88 }),
  barrel: new THREE.MeshStandardMaterial({ color: 0xffffff, map: barrelTex('#3c5e48', '#d94c2e', 'FUEL'), roughness: 0.58, metalness: 0.45 }),
  sandbag: new THREE.MeshStandardMaterial({ color: 0xffffff, map: sandbagTex(), roughness: 0.96 }),
  barrier: new THREE.MeshStandardMaterial({ color: 0xffffff, map: barrierTex(), roughness: 0.88 }),
  milCrate: new THREE.MeshStandardMaterial({ color: 0xffffff, map: milCrateTex(), roughness: 0.72, metalness: 0.35 }),
  biohazardBarrel: new THREE.MeshStandardMaterial({ color: 0xffffff, map: barrelTex('#d9a42a', '#24241e', 'BIO'), roughness: 0.55, metalness: 0.35 }),
  puddle: new THREE.MeshStandardMaterial({ color: 0x203242, roughness: 0.08, metalness: 0.9, envMapIntensity: 1.55, depthWrite: false }),
  manhole: new THREE.MeshStandardMaterial({ color: 0xffffff, map: manholeTex(), roughness: 0.74, metalness: 0.65 }),
  debris: new THREE.MeshStandardMaterial({ color: 0x5c6266, roughness: 0.95 }),
};
