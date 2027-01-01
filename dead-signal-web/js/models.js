// Sculpted procedural models for Dead Signal.
//
// No model files ship with the game, so every shape here is built from
// capsules, lathes and jittered shells with canvas-painted skin and cloth.
// Geometry and materials are cached per type: forty zombies share the same
// buffers, which is what keeps the horde cheap to draw.
import * as THREE from 'three';

// ---------------------------------------------------------------- textures

function canvasTexture(size, paint, opts = {}) {
  if (typeof document === 'undefined') {
    return new THREE.Texture();
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  paint(canvas.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

const texCache = new Map();
function cached(key, make) {
  if (!texCache.has(key)) texCache.set(key, make());
  return texCache.get(key);
}

// Deterministic PRNG so procedural PBR maps & anatomy sculpting never flicker or drift.
function seededRng(seed = 1) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth cheap value-noise for organic vertex displacement (zero external deps).
function hash3(ix, iy, iz, seed) {
  let n = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(iz, 2147483647) ^ Math.imul(seed, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// Necrotic skin albedo: cadaveric pallor, lividity bruising, capillary veins, peeling rot & wet gashes.
export function skinTexture(hex) {
  return cached(`skin_v2_${hex}`, () => canvasTexture(256, (ctx, s) => {
    const rng = seededRng(typeof hex === 'number' ? hex : 0x6b7c68);
    const c = new THREE.Color(hex);
    ctx.fillStyle = `rgb(${(c.r * 255) | 0},${(c.g * 255) | 0},${(c.b * 255) | 0})`;
    ctx.fillRect(0, 0, s, s);

    // Subdermal lividity pooling & jaundice/cyan rot patches
    for (let i = 0; i < 820; i++) {
      const a = 0.04 + rng() * 0.16;
      const roll = rng();
      ctx.fillStyle = roll > 0.72
        ? `rgba(48,14,34,${a})`          // deep plum post-mortem lividity
        : roll > 0.46
          ? `rgba(24,28,22,${a})`        // necrotic olive-black decay
          : roll > 0.24
            ? `rgba(116,108,74,${a * 0.65})` // waxy jaundice
            : `rgba(182,192,188,${a * 0.55})`; // cyan cadaveric pallor
      const w = 3 + rng() * 14;
      ctx.beginPath();
      ctx.ellipse(rng() * s, rng() * s, w, w * (0.4 + rng() * 0.9), rng() * 3.14, 0, 6.29);
      ctx.fill();
    }
    // Fine skin pores & mottled necrosis grain
    for (let i = 0; i < 1100; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(18,10,12,0.12)' : 'rgba(210,214,200,0.06)';
      ctx.fillRect(rng() * s, rng() * s, 1 + rng() * 2, 1 + rng() * 2);
    }
    // Branching dark capillary veins
    for (let v = 0; v < 46; v++) {
      ctx.strokeStyle = `rgba(34,8,28,${0.28 + rng() * 0.34})`;
      ctx.lineWidth = 0.65 + rng() * 1.15;
      let x = rng() * s;
      let y = rng() * s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (rng() - 0.5) * 32;
        y += (rng() - 0.5) * 32;
        ctx.lineTo(x, y);
        if (k === 2 && rng() > 0.45) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + (rng() - 0.5) * 18, y + (rng() - 0.5) * 18);
          ctx.moveTo(x, y);
        }
      }
      ctx.stroke();
    }
    // Deep lacerations with pale peeled epidermis rims & dark arterial blood streaks
    for (let w = 0; w < 12; w++) {
      const wx = rng() * s;
      const wy = rng() * s;
      const rx = 4 + rng() * 11;
      const ry = 1.8 + rng() * 4.2;
      const ang = rng() * 3.14;
      ctx.fillStyle = 'rgba(155,148,132,0.34)';
      ctx.beginPath();
      ctx.ellipse(wx, wy, rx + 2.2, ry + 1.8, ang, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = `rgba(74,7,11,${0.72 + rng() * 0.25})`;
      ctx.beginPath();
      ctx.ellipse(wx, wy, rx, ry, ang, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = 'rgba(30,2,4,0.82)';
      ctx.beginPath();
      ctx.ellipse(wx, wy, rx * 0.62, ry * 0.45, ang, 0, 6.29);
      ctx.fill();
      // Coagulated drip trail
      if (rng() > 0.35) {
        ctx.fillStyle = 'rgba(66,6,10,0.46)';
        ctx.fillRect(wx - 1.5, wy, 2 + rng() * 2.5, 10 + rng() * 26);
      }
    }
  }));
}

// Paired linear roughness map: matte chalky dead skin (0.86-0.96) vs slick glistening wounds (0.14-0.28).
export function skinRoughnessTexture(hex) {
  return cached(`skin_r_${hex}`, () => canvasTexture(256, (ctx, s) => {
    const rng = seededRng((typeof hex === 'number' ? hex : 0x6b7c68) + 911);
    ctx.fillStyle = 'rgb(228,228,228)'; // ~0.89 matte dead epidermis
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 420; i++) {
      const v = 195 + Math.floor(rng() * 52);
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      const w = 4 + rng() * 14;
      ctx.beginPath();
      ctx.ellipse(rng() * s, rng() * s, w, w * 0.65, rng() * 3.14, 0, 6.29);
      ctx.fill();
    }
    // Glossy damp veins & sweat/rot sheen
    for (let v = 0; v < 46; v++) {
      ctx.strokeStyle = 'rgba(95,95,95,0.42)';
      ctx.lineWidth = 1.2 + rng() * 1.4;
      let x = rng() * s; let y = rng() * s;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (rng() - 0.5) * 32; y += (rng() - 0.5) * 32; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    // Fresh wet laceration gloss (dark = smooth reflective blood!)
    const rngW = seededRng(typeof hex === 'number' ? hex : 0x6b7c68);
    for (let i = 0; i < 820; i++) { rngW(); rngW(); rngW(); rngW(); rngW(); rngW(); }
    for (let w = 0; w < 12; w++) {
      ctx.fillStyle = 'rgba(34,34,34,0.92)';
      const wx = rng() * s; const wy = rng() * s;
      ctx.beginPath();
      ctx.ellipse(wx, wy, 5 + rng() * 11, 2.5 + rng() * 4.5, rng() * 3.14, 0, 6.29);
      ctx.fill();
    }
  }, { linear: true }));
}

// Paired linear bump map: sunken pores, vein ridges, and recessed open wound grooves.
export function skinBumpTexture(hex) {
  return cached(`skin_b_${hex}`, () => canvasTexture(256, (ctx, s) => {
    const rng = seededRng((typeof hex === 'number' ? hex : 0x6b7c68) + 1777);
    ctx.fillStyle = 'rgb(132,132,132)';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1600; i++) {
      const v = rng() > 0.5 ? 168 : 94;
      ctx.fillStyle = `rgba(${v},${v},${v},0.3)`;
      ctx.fillRect(rng() * s, rng() * s, 2 + rng() * 3, 2 + rng() * 3);
    }
    for (let v = 0; v < 46; v++) {
      ctx.strokeStyle = 'rgba(215,215,215,0.45)';
      ctx.lineWidth = 1.2 + rng();
      let x = rng() * s; let y = rng() * s;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (rng() - 0.5) * 32; y += (rng() - 0.5) * 32; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    for (let w = 0; w < 12; w++) {
      const wx = rng() * s; const wy = rng() * s;
      const rx = 5 + rng() * 11; const ry = 2.2 + rng() * 4.2; const ang = rng() * 3.14;
      ctx.fillStyle = 'rgba(210,210,210,0.65)';
      ctx.beginPath(); ctx.ellipse(wx, wy, rx + 2, ry + 1.8, ang, 0, 6.29); ctx.fill();
      ctx.fillStyle = 'rgba(32,32,32,0.88)';
      ctx.beginPath(); ctx.ellipse(wx, wy, rx, ry, ang, 0, 6.29); ctx.fill();
    }
  }, { linear: true }));
}

// Torn fabric: gritty organic weave, soft dirt gradient, seam folds & dried gore (zero plaid stripes!).
export function clothTexture(hex) {
  return cached(`cloth_v3_${hex}`, () => canvasTexture(256, (ctx, s) => {
    const rng = seededRng((typeof hex === 'number' ? hex : 0x3b4238) + 33);
    const c = new THREE.Color(hex);
    ctx.fillStyle = `rgb(${(c.r * 255) | 0},${(c.g * 255) | 0},${(c.b * 255) | 0})`;
    ctx.fillRect(0, 0, s, s);
    // Very subtle tonal weave (no harsh grid/corduroy lines!)
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.048)';
      const w = rng() > 0.5 ? 2 : 1;
      const h = rng() > 0.5 ? 1 : 2;
      ctx.fillRect(rng() * s, rng() * s, w, h);
    }
    // Organic fabric wear & mottled grime patches
    for (let i = 0; i < 95; i++) {
      const a = 0.05 + rng() * 0.14;
      ctx.fillStyle = rng() > 0.45 ? `rgba(18,15,12,${a})` : `rgba(210,206,195,${a * 0.35})`;
      const rx = 8 + rng() * 28;
      ctx.beginPath();
      ctx.ellipse(rng() * s, rng() * s, rx, rx * (0.4 + rng() * 0.8), rng() * 3.14, 0, 6.29);
      ctx.fill();
    }
    // Lower edge mud grime soaking upward
    if (ctx.createLinearGradient) {
      const grad = ctx.createLinearGradient(0, s * 0.48, 0, s);
      if (grad && grad.addColorStop) {
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(18,10,8,0.52)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, s * 0.48, s, s * 0.52);
      }
    }
    // Dried coagulated rust-brown blood streaks & small splatter
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = `rgba(${72 + Math.floor(rng() * 28)},${8 + Math.floor(rng() * 8)},${10 + Math.floor(rng() * 6)},${0.28 + rng() * 0.34})`;
      ctx.beginPath();
      ctx.ellipse(rng() * s, rng() * s, 5 + rng() * 18, 4 + rng() * 14, rng() * 3.14, 0, 6.29);
      ctx.fill();
    }
    for (let d = 0; d < 45; d++) {
      ctx.fillStyle = `rgba(68,8,10,${0.32 + rng() * 0.34})`;
      ctx.beginPath();
      ctx.arc(rng() * s, rng() * s, 0.8 + rng() * 2.1, 0, 6.29);
      ctx.fill();
    }
  }));
}

function clothBumpTexture() {
  return cached('cloth_bump_v3', () => canvasTexture(128, (ctx, s) => {
    const rng = seededRng(808);
    ctx.fillStyle = 'rgb(128,128,128)';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 2200; i++) {
      const v = rng() > 0.5 ? 142 : 114;
      ctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
      ctx.fillRect(rng() * s, rng() * s, 2, 2);
    }
  }, { linear: true }));
}

function clothRoughnessTexture() {
  return cached('cloth_rough_v3', () => canvasTexture(128, (ctx, s) => {
    const rng = seededRng(505);
    ctx.fillStyle = 'rgb(244,244,244)'; // firmly matte worn cloth ~0.96
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = 'rgba(155,155,155,0.45)'; // subtle damp blood only
      ctx.beginPath();
      ctx.ellipse(rng() * s, rng() * s, 6 + rng() * 12, 5 + rng() * 10, rng() * 3.14, 0, 6.29);
      ctx.fill();
    }
  }, { linear: true }));
}

// Milky cataract corpse eyeball texture with burst blood capillaries.
function cataractEyeTex(irisHex = 0xa89d76) {
  return cached(`eye_cat_${irisHex}`, () => canvasTexture(128, (ctx, s) => {
    const rng = seededRng(irisHex + 77);
    ctx.fillStyle = '#c8bfb0'; // sickly yellowed sclera
    ctx.fillRect(0, 0, s, s);
    // Burst scleral red capillaries radiating outward
    for (let i = 0; i < 26; i++) {
      const a = rng() * Math.PI * 2;
      ctx.strokeStyle = `rgba(128,16,20,${0.32 + rng() * 0.42})`;
      ctx.lineWidth = 1 + rng() * 1.4;
      ctx.beginPath();
      ctx.moveTo(s / 2 + Math.cos(a) * 18, s / 2 + Math.sin(a) * 18);
      ctx.lineTo(s / 2 + Math.cos(a + (rng() - 0.5) * 0.35) * 60, s / 2 + Math.sin(a + (rng() - 0.5) * 0.35) * 60);
      ctx.stroke();
    }
    const ic = new THREE.Color(irisHex);
    ctx.fillStyle = `rgb(${(ic.r * 255) | 0},${(ic.g * 255) | 0},${(ic.b * 255) | 0})`;
    ctx.beginPath(); ctx.arc(s / 2, s / 2, 24, 0, 6.29); ctx.fill();
    // Cloudy milky cataract veil over iris
    ctx.fillStyle = 'rgba(220,224,212,0.52)';
    ctx.beginPath(); ctx.arc(s / 2, s / 2, 19, 0, 6.29); ctx.fill();
    // Tiny dilated dead pupil
    ctx.fillStyle = '#090909';
    ctx.beginPath(); ctx.arc(s / 2, s / 2, 7.5, 0, 6.29); ctx.fill();
  }));
}

// Wet striated torn gore stump texture for severed necks/shoulders/thighs.
function goreStumpTex() {
  return cached('gore_stump_v1', () => canvasTexture(128, (ctx, s) => {
    const rng = seededRng(666);
    ctx.fillStyle = '#4a090d';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = rng() > 0.3 ? `rgba(110,14,18,${0.4 + rng() * 0.45})` : `rgba(182,160,142,${0.32 + rng() * 0.3})`;
      ctx.beginPath();
      ctx.ellipse(rng() * s, rng() * s, 3 + rng() * 12, 2 + rng() * 6, rng() * 3.14, 0, 6.29);
      ctx.fill();
    }
  }));
}

function goreRoughnessTex() {
  return cached('gore_rough_v1', () => canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = 'rgb(38,38,38)'; // wet glistening meat (~0.15)
    ctx.fillRect(0, 0, s, s);
  }, { linear: true }));
}

function corrodedMetalTex(baseHex = 0x3b4046) {
  return cached(`cmetal_${baseHex}`, () => canvasTexture(128, (ctx, s) => {
    const rng = seededRng(baseHex + 19);
    const c = new THREE.Color(baseHex);
    ctx.fillStyle = `rgb(${(c.r * 255) | 0},${(c.g * 255) | 0},${(c.b * 255) | 0})`;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = rng() > 0.4 ? `rgba(92,42,18,${0.25 + rng() * 0.35})` : `rgba(74,9,11,${0.28 + rng() * 0.3})`;
      ctx.beginPath();
      ctx.ellipse(rng() * s, rng() * s, 3 + rng() * 12, 2 + rng() * 7, rng() * 3.14, 0, 6.29);
      ctx.fill();
    }
    for (let k = 0; k < 32; k++) {
      ctx.strokeStyle = 'rgba(220,228,236,0.24)';
      ctx.lineWidth = 0.8;
      const x = rng() * s; const y = rng() * s;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rng() - 0.5) * 28, y + (rng() - 0.5) * 8); ctx.stroke();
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

function jitterHem(geometry, amount, seed = 41) {
  const rng = seededRng(seed);
  const pos = geometry.attributes.position;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y <= minY + 0.04) {
      const tear = (rng() - 0.35) * amount;
      pos.setY(i, y + tear);
      pos.setX(i, x * (1.0 + (rng() - 0.45) * 0.14));
      pos.setZ(i, z * (1.0 + (rng() - 0.45) * 0.14));
    } else if (y < maxY - 0.05) {
      // Subtle cloth folds/wrinkles so shirts never look like stiff tubes
      const fold = Math.sin(Math.atan2(z, x) * 6 + y * 9) * 0.009;
      pos.setX(i, x + (x === 0 ? 0 : Math.sign(x) * fold * 0.4));
      pos.setZ(i, z + (z === 0 ? 0 : Math.sign(z) * fold * 0.4));
    }
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

// Sculpted gaunt skull-like corpse head: sunken orbital sockets, sharp brow ridge,
// flared zygomatic cheekbones, hollowed cheeks, pinched nasal bridge (zero cone/sphere toy look).
function sculptSkullHead(scaleX = 1, scaleY = 1.15, scaleZ = 1.03, seed = 101) {
  const geo = new THREE.SphereGeometry(0.146, 18, 14);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * scaleX;
    let y = pos.getY(i) * scaleY;
    let z = pos.getZ(i) * scaleZ;
    const ax = Math.abs(x);

    // Smooth rounded cranium proportions with gaunt human corpse contours (avoid snout look)
    if (z < -0.02 && y > -0.02) z -= 0.016;
    if (y > 0.09) {
      x *= 0.96;
      z *= 0.96;
    }
    if (ax > 0.095 && y > 0.01 && y < 0.085) x *= 0.91;

    if (z > 0.03) {
      // Subtle supraorbital brow shelf
      if (y > 0.04 && y < 0.086 && ax < 0.105) {
        const browT = 1 - Math.abs(y - 0.062) / 0.024;
        z += 0.014 * Math.max(0, browT);
      }
      // Deep sunken orbital sockets
      const eyeDist = Math.hypot((ax - 0.054) / 0.036, (y - 0.022) / 0.03);
      if (eyeDist < 1.0 && z > 0.055) {
        z -= 0.036 * (1 - eyeDist * eyeDist);
      }
      // Cheekbone ridges
      const cheekBone = Math.hypot((ax - 0.08) / 0.04, (y + 0.012) / 0.026);
      if (cheekBone < 1.0) {
        z += 0.016 * (1 - cheekBone * cheekBone);
        x += Math.sign(x) * 0.01 * (1 - cheekBone * cheekBone);
      }
      // Sunken hollow cheeks
      const hollow = Math.hypot((ax - 0.068) / 0.042, (y + 0.058) / 0.038);
      if (hollow < 1.0) {
        x -= Math.sign(x) * 0.016 * (1 - hollow * hollow);
        z -= 0.014 * (1 - hollow * hollow);
      }
      // Realistic narrow nasal bridge (no bear snout protrusion)
      if (ax < 0.022 && y > -0.032 && y < 0.04 && z > 0.078) {
        const bridge = 1 - ax / 0.022;
        const slope = y > -0.01 ? 1 - Math.abs(y - 0.012) / 0.03 : 0;
        z += 0.018 * bridge * Math.max(0, slope);
        if (y <= -0.008 && y > -0.032 && ax < 0.015) z -= 0.014 * bridge;
      }
    }
    if (y < -0.05) {
      x *= 0.8 + 0.14 * Math.max(0, (y + 0.15) / 0.1);
    }
    // Subtle asymmetric cadaver irregularity
    const n = (hash3(i, seed, 7, seed) - 0.5) * 0.008;
    pos.setXYZ(i, x + n, y + n * 0.6, z + n);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Sculpted angular U-shaped mandible hanging slack from jaw joint.
function sculptJaw(width = 1.0, seed = 202) {
  const geo = new THREE.CapsuleGeometry(0.058, 0.072, 4, 10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * 1.18 * width;
    let y = pos.getY(i) * 0.85;
    let z = pos.getZ(i) * 1.24;
    // Curve into angular chin at front (+Z) and flatten top mouth opening
    if (z > 0.015) x *= 0.78;
    if (y > 0.025) { y *= 0.55; if (z > 0.01) z *= 0.9; }
    if (y < -0.04 && z > 0.03) { z += 0.018; y -= 0.008; } // bony protruding chin
    const asym = (hash3(i, seed, 3, seed) - 0.5) * 0.006;
    pos.setXYZ(i, x + asym, y, z + asym);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Organic torso shell: broad hunched shoulders, tapered ribcage or saggy bloated gut.
function sculptTorso(radius, len, opts = {}) {
  const geo = new THREE.CapsuleGeometry(radius, len, 6, 14);
  const pos = geo.attributes.position;
  const bloated = !!opts.bloated;
  const gaunt = !!opts.gaunt;
  const seed = opts.seed || 303;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const yn = y / Math.max(0.1, len * 0.5 + radius); // -1..+1
    if (bloated) {
      // Grotesque asymmetric distended gas belly hanging forward & left
      const belly = Math.exp(-Math.pow((yn + 0.18) / 0.55, 2));
      if (z > -0.04) z += belly * 0.115 * (1 + (x > 0 ? 0.15 : 0));
      x *= 1 + belly * 0.24;
      if (y > 0.05) z -= 0.02;
    } else if (gaunt) {
      // Starved concave waist, flaring bony ribs & protruding kyphotic upper back
      const rib = Math.sin(yn * 18) * 0.008;
      x *= yn > 0.1 ? 1.08 : 0.84;
      z *= yn > 0.1 ? 0.94 + rib : 0.82;
      if (z < -0.03 && yn > 0.12) z -= 0.038 * yn; // hunched spine ridge
    } else {
      // Natural anatomical taper: wider upper shoulders/pectorals, narrower waist
      x *= 0.88 + 0.22 * Math.max(0, yn);
      z *= 0.84 + 0.12 * Math.max(0, yn);
      if (z < -0.04 && yn > 0.15) z -= 0.024 * yn;
    }
    const n = (hash3(i, seed, 11, seed) - 0.5) * 0.007;
    pos.setXYZ(i, x + n, y, z + n);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Organic tapered limb: swollen/muscular upper tapering to bony joint, never a straight tube.
function sculptLimb(rBase, len, seed = 404, taper = 0.72) {
  const geo = new THREE.CapsuleGeometry(rBase, len, 4, 10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, (len * 0.5 - y) / Math.max(0.05, len))); // 0 top .. 1 bottom
    const scale = 1.08 * (1 - t) + taper * t;
    x *= scale;
    z *= scale * (1 + Math.sin(t * Math.PI) * 0.12);
    const bump = (hash3(i, seed, 5, seed) - 0.5) * rBase * 0.14;
    pos.setXYZ(i, x + bump, y, z + bump);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Jagged curved bone shard / rib geometry
function sculptClawFinger(r = 0.007, len = 0.036) {
  const geo = new THREE.CapsuleGeometry(r, len, 3, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    if (y < 0) {
      const curl = -y / (len * 0.8);
      x *= Math.max(0.32, 1 - curl * 0.55);
      z += curl * 0.016;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function sharedBody(typeKey, def) {
  if (bodyCache.has(typeKey)) return bodyCache.get(typeKey);
  const thin = typeKey === 'runner' || typeKey === 'stalker' || typeKey === 'screamer';
  const heavy = typeKey === 'brute' || typeKey === 'bloater' || typeKey === 'juggernaut';
  const bloater = typeKey === 'bloater';
  const seedBase = typeKey.split('').reduce((s, c) => s + c.charCodeAt(0), 17);

  const geo = {
    head: sculptSkullHead(heavy ? 1.08 : thin ? 0.94 : 1.0, thin ? 1.2 : 1.15, heavy ? 1.06 : 1.02, seedBase),
    jaw: sculptJaw(heavy ? 1.18 : typeKey === 'screamer' ? 0.94 : 0.98, seedBase + 13),
    mouthCavity: new THREE.SphereGeometry(0.056, 8, 6).scale(1.15, 0.85, 0.72),
    socket: new THREE.SphereGeometry(0.044, 8, 6).scale(1.06, 0.84, 0.75),
    eye: new THREE.SphereGeometry(0.022, 10, 8),
    neck: sculptLimb(thin ? 0.046 : heavy ? 0.068 : 0.054, thin ? 0.11 : 0.075, seedBase + 29, 1.12),
    tendon: new THREE.CapsuleGeometry(0.0085, 0.12, 3, 5),
    chest: sculptTorso(thin ? 0.148 : heavy ? 0.24 : 0.18, 0.2, { gaunt: thin, bloated: bloater, seed: seedBase + 41 }),
    belly: sculptTorso(thin ? 0.12 : heavy ? 0.225 : 0.152, 0.17, { gaunt: thin, bloated: bloater, seed: seedBase + 53 }),
    shoulder: sculptLimb(thin ? 0.072 : heavy ? 0.122 : 0.088, 0.04, seedBase + 61, 0.92),
    joint: new THREE.SphereGeometry(thin ? 0.044 : heavy ? 0.076 : 0.055, 8, 6),
    kneeJoint: new THREE.SphereGeometry(thin ? 0.052 : heavy ? 0.094 : 0.066, 8, 6),
    upperArm: sculptLimb(thin ? 0.046 : heavy ? 0.082 : 0.059, thin ? 0.30 : 0.27, seedBase + 71, 0.76),
    foreArm: sculptLimb(thin ? 0.039 : heavy ? 0.07 : 0.05, thin ? 0.30 : 0.27, seedBase + 83, 0.66),
    hand: new THREE.CapsuleGeometry(thin ? 0.038 : 0.044, 0.062, 3, 7).scale(1.18, 1, 0.74),
    thigh: sculptLimb(thin ? 0.062 : heavy ? 0.106 : 0.078, thin ? 0.32 : 0.30, seedBase + 97, 0.78),
    shin: sculptLimb(thin ? 0.049 : heavy ? 0.088 : 0.062, thin ? 0.31 : 0.30, seedBase + 109, 0.72),
    foot: new THREE.BoxGeometry(0.115, 0.078, 0.255).translate(0, 0, 0.055),
    shirt: jitterHem(new THREE.CylinderGeometry(
      thin ? 0.165 : heavy ? 0.268 : 0.198,
      thin ? 0.195 : heavy ? 0.31 : 0.228,
      heavy ? 0.52 : 0.46, 14, 4, true), heavy ? 0.17 : 0.13, seedBase + 127),
    hip: sculptTorso(thin ? 0.118 : heavy ? 0.2 : 0.148, 0.09, { seed: seedBase + 131 }),
    plate: new THREE.BoxGeometry(0.46, 0.34, 0.1),
    rib: new THREE.TorusGeometry(0.082, 0.011, 5, 10, Math.PI * 0.92),
    finger: sculptClawFinger(0.0072, thin ? 0.042 : 0.03),
    hair: jitterHem(new THREE.SphereGeometry(0.151, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), 0.035, seedBase + 157),
    tongue: new THREE.CapsuleGeometry(0.014, 0.044, 3, 6),
    strip: new THREE.BoxGeometry(0.044, 0.125, 0.01),
    bandage: new THREE.BoxGeometry(0.21, 0.052, 0.022),
    stain: new THREE.SphereGeometry(0.072, 8, 6),
    tooth: new THREE.ConeGeometry(0.009, 0.022, 4),
    sac: new THREE.SphereGeometry(0.145, 14, 12),
    stumpCap: new THREE.SphereGeometry(0.065, 8, 6).scale(1, 0.45, 1),
    boneShard: new THREE.ConeGeometry(0.016, 0.11, 5),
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

// Civilian outfit & cadaveric skin variants (shared cached materials -> zero draw-call explosion!).
const WALKER_OUTFITS = [
  { skin: 0x8ea08c, shirt: 0x454d58, pants: 0x2c3238, tie: 0x6b181d }, // torn charcoal suit & bloodied tie
  { skin: 0x9c9a82, shirt: 0x668d8c, pants: 0x476466, tie: null },     // soaked hospital scrubs
  { skin: 0x869888, shirt: 0x6c383d, pants: 0x393d42, tie: null },     // grime-soaked burgundy hoodie
  { skin: 0x9aa080, shirt: 0x9e8c3c, pants: 0x383d44, tie: null },     // filthy hi-vis worker vest
];
const RUNNER_OUTFITS = [
  { skin: 0xaa9684, shirt: 0x693438, pants: 0x363030 },
  { skin: 0x9a9088, shirt: 0x52575e, pants: 0x2c3035 },
];

const plateMat = new THREE.MeshStandardMaterial({
  color: 0xffffff, map: corrodedMetalTex(0x4a5054), roughness: 0.72, metalness: 0.42,
});

function buildWoundStump(g, boneMat, goreMat, radiusScale = 1, rotX = 0, rotZ = 0) {
  const stump = new THREE.Group();
  stump.visible = false;
  const cap = new THREE.Mesh(g.stumpCap, goreMat);
  cap.scale.setScalar(radiusScale);
  stump.add(cap);
  const shardA = new THREE.Mesh(g.boneShard, boneMat);
  shardA.position.set(0.014 * radiusScale, 0.045 * radiusScale, 0.008 * radiusScale);
  shardA.rotation.set(0.18, 0.4, -0.22);
  shardA.scale.setScalar(radiusScale);
  const shardB = new THREE.Mesh(g.boneShard, boneMat);
  shardB.position.set(-0.016 * radiusScale, 0.032 * radiusScale, -0.01 * radiusScale);
  shardB.rotation.set(-0.22, -0.3, 0.28);
  shardB.scale.setScalar(radiusScale * 0.72);
  stump.add(shardA, shardB);
  stump.rotation.set(rotX, 0, rotZ);
  return stump;
}

const matCache = new Map();
function matsFor(typeKey, def, variantIdx = 0) {
  const cacheKey = `${typeKey}_v${variantIdx}`;
  if (matCache.has(cacheKey)) return matCache.get(cacheKey);
  const wVar = typeKey === 'walker' ? WALKER_OUTFITS[variantIdx % WALKER_OUTFITS.length] : null;
  const rVar = typeKey === 'runner' ? RUNNER_OUTFITS[variantIdx % RUNNER_OUTFITS.length] : null;
  const skinHex = wVar ? wVar.skin : rVar ? rVar.skin : def.skin;
  const shirtHex = wVar ? wVar.shirt : rVar ? rVar.shirt : def.shirt;
  const pantsHex = wVar ? wVar.pants : rVar ? rVar.pants : def.pants;
  const mutantGlow = typeKey === 'screamer' || typeKey === 'spitter' || typeKey === 'bloater';
  const irisHex = typeKey === 'stalker' ? 0x52dce6 : typeKey === 'screamer' ? 0xd94c9a : typeKey === 'spitter' || typeKey === 'bloater' ? 0x9bd644 : typeKey === 'brute' ? 0xc2483b : 0xb5aa82;

  const set = {
    skin: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: skinTexture(skinHex),
      roughnessMap: skinRoughnessTexture(skinHex),
      bumpMap: skinBumpTexture(skinHex),
      bumpScale: 0.011,
      roughness: 1.0,
      metalness: 0.02,
    }),
    cloth: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: clothTexture(shirtHex),
      bumpMap: clothBumpTexture(),
      bumpScale: 0.004,
      roughnessMap: clothRoughnessTexture(),
      roughness: 1.0,
      side: THREE.DoubleSide,
    }),
    pants: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: clothTexture(pantsHex),
      bumpMap: clothBumpTexture(),
      bumpScale: 0.004,
      roughnessMap: clothRoughnessTexture(),
      roughness: 1.0,
    }),
    boot: new THREE.MeshStandardMaterial({ color: 0x201d1c, roughness: 0.86, metalness: 0.08 }),
    // Realistic milky cataract dead eyes (subtle ambient glint only — NO cartoon neon 4.2 bulbs!)
    eye: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cataractEyeTex(irisHex),
      emissive: def.eye,
      emissiveIntensity: mutantGlow ? 0.55 : 0.16,
      roughness: 0.08,
      metalness: 0.1,
    }),
    bone: new THREE.MeshStandardMaterial({ color: 0xcfc7a6, roughness: 0.62 }),
    gore: new THREE.MeshStandardMaterial({
      color: 0xffffff, map: goreStumpTex(), roughnessMap: goreRoughnessTex(), roughness: 1.0, metalness: 0.08,
    }),
    cavity: new THREE.MeshStandardMaterial({ color: 0x0b0304, roughness: 0.92 }),
    socket: new THREE.MeshStandardMaterial({ color: 0x0e0708, roughness: 0.95 }),
    hair: new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.98, side: THREE.DoubleSide }),
    bandage: new THREE.MeshStandardMaterial({
      color: 0xffffff, map: clothTexture(0x8e836f), roughnessMap: clothRoughnessTexture(), roughness: 1.0, side: THREE.DoubleSide,
    }),
    blood: new THREE.MeshStandardMaterial({ color: 0x450508, roughness: 0.18, metalness: 0.06 }),
    tongue: new THREE.MeshStandardMaterial({ color: 0x621c22, roughness: 0.22 }),
    acid: new THREE.MeshStandardMaterial({
      color: 0x7b9e32, emissive: 0x4e7a14, emissiveIntensity: 0.65,
      roughness: 0.22, transparent: true, opacity: 0.9,
    }),
    tieColor: wVar ? wVar.tie : null,
  };
  matCache.set(cacheKey, set);
  return set;
}

export function buildZombieModel(typeKey, def, variantIdx = 0) {
  if (typeKey === 'lurker') return buildLurkerModel(def);
  const g = sharedBody(typeKey, def);
  const heavy = typeKey === 'brute';
  const thin = typeKey === 'runner';
  const spitter = typeKey === 'spitter';
  const bloater = typeKey === 'bloater';
  const bulky = heavy || bloater;
  const M = matsFor(typeKey, def, variantIdx);
  const skinMat = M.skin;
  const clothMat = M.cloth;
  const pantsMat = M.pants;
  const eyeMat = M.eye;
  const boneMat = M.bone;

  const group = new THREE.Group();
  // Subtle non-uniform human-corpse variety while preserving hit-zone alignment
  const hJitter = 1 + ((variantIdx % 3) - 1) * (typeKey === 'walker' ? 0.035 : 0.015);
  const wJitter = 1 + (((variantIdx + 1) % 3) - 1) * (typeKey === 'walker' ? 0.03 : 0.01);
  group.scale.set(def.scale * wJitter, def.scale * hJitter, def.scale * wJitter);
  group.userData.variantScale = { x: def.scale * wJitter, y: def.scale * hJitter, z: def.scale * wJitter };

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

  const belly = part(g.belly, clothMat, 0, 0.24, 0.005, { castShadow: true });
  hips.add(belly);
  const chest = part(g.chest, clothMat, 0, 0.47, 0.01, { castShadow: true });
  chest.rotation.x = 0.12;
  hips.add(chest);

  const shirt = part(g.shirt, clothMat, 0, 0.34, 0);
  hips.add(shirt);

  if (heavy) {
    // Cracked layered riot armor rig + corroded steel pauldrons + warning stripe.
    const plate = part(g.plate, plateMat, 0, 0.50, 0.15);
    plate.rotation.x = 0.1;
    hips.add(plate);
    const gorget = part(propGeo('bruteGorget', () => new THREE.BoxGeometry(0.36, 0.08, 0.18)), plateMat, 0, 0.65, 0.05);
    hips.add(gorget);
    const hazardBar = part(propGeo('bruteHazard', () => new THREE.BoxGeometry(0.38, 0.05, 0.025)),
      propMat('hazardYellow', () => new THREE.MeshStandardMaterial({ color: 0xe6a825, emissive: 0x5c3600, emissiveIntensity: 0.25, roughness: 0.52 })),
      0, 0.38, 0.21);
    hips.add(hazardBar);
    const strap = part(g.bandage, M.bandage, 0, 0.51, 0.215);
    strap.rotation.z = 0.48;
    hips.add(strap);
    const pauldronG = propGeo('brutePauldron', () => new THREE.SphereGeometry(0.145, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.58));
    for (const sx of [-1, 1]) {
      const pdr = part(pauldronG, plateMat, sx * 0.295, 0.58, 0);
      pdr.rotation.z = sx * -0.58;
      pdr.scale.set(1, 0.9, 1.3);
      hips.add(pdr);
    }
  } else if (typeKey === 'juggernaut') {
    const riotMat = propMat('juggArmor', () => new THREE.MeshStandardMaterial({
      color: 0xffffff, map: corrodedMetalTex(0x283038), roughness: 0.42, metalness: 0.78,
    }));
    const vest = part(propGeo('juggVest', () => new THREE.BoxGeometry(0.47, 0.42, 0.32)), riotMat, 0, 0.44, 0.04);
    hips.add(vest);
    const chestSlab = part(propGeo('juggSlab', () => new THREE.BoxGeometry(0.38, 0.26, 0.06)), riotMat, 0, 0.48, 0.21);
    chestSlab.rotation.x = 0.08;
    hips.add(chestSlab);
    const collarGuard = part(propGeo('juggCollar', () => new THREE.CylinderGeometry(0.18, 0.23, 0.12, 10, 1, true)), riotMat, 0, 0.65, -0.01);
    hips.add(collarGuard);
    const pauldronG = propGeo('juggPauldron', () => new THREE.SphereGeometry(0.16, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62));
    for (const sx of [-1, 1]) {
      const pdr = part(pauldronG, riotMat, sx * 0.31, 0.58, 0);
      pdr.rotation.z = sx * -0.55;
      pdr.scale.set(1, 0.85, 1.3);
      hips.add(pdr);
    }
    // Protruding bent riot rebar stuck across back shoulder
    const rebar = part(propGeo('juggRebar', () => new THREE.CylinderGeometry(0.016, 0.018, 0.56, 6)), plateMat, 0.16, 0.68, -0.14, { rotate: [0.3, 0.15, -0.42] });
    hips.add(rebar);
  } else if (typeKey === 'walker') {
    const collar = part(propGeo('walkerCollar', () => new THREE.CylinderGeometry(0.11, 0.165, 0.085, 10)), clothMat, 0, 0.62, 0.01);
    hips.add(collar);
    if (M.tieColor) {
      const tieMat = propMat(`walkerTie_${M.tieColor}`, () => new THREE.MeshStandardMaterial({ color: M.tieColor, roughness: 0.78 }));
      const tie = part(propGeo('walkerTieG', () => new THREE.BoxGeometry(0.052, 0.29, 0.02)), tieMat, 0, 0.42, 0.185);
      tie.rotation.x = 0.08;
      tie.rotation.z = 0.06;
      hips.add(tie);
    } else if (variantIdx % 4 === 3) {
      // Reflective soiled safety stripes on construction worker vest
      const stripeMat = propMat('vestStripe', () => new THREE.MeshStandardMaterial({ color: 0xadb8a4, roughness: 0.42, metalness: 0.35 }));
      hips.add(part(propGeo('vestBand', () => new THREE.BoxGeometry(0.36, 0.032, 0.29)), stripeMat, 0, 0.34, 0.01));
    }
  } else if (typeKey === 'runner') {
    // Jagged protruding dorsal vertebrae spikes along starved hunched spine
    const spineG = propGeo('runnerSpine', () => new THREE.ConeGeometry(0.024, 0.095, 5));
    for (let i = 0; i < 5; i++) {
      const stud = part(spineG, boneMat, 0, 0.22 + i * 0.085, -0.148);
      stud.rotation.x = -0.95;
      hips.add(stud);
    }
  } else if (typeKey === 'screamer') {
    const gownCollar = part(propGeo('scrCollar', () => new THREE.CylinderGeometry(0.105, 0.18, 0.09, 10)), clothMat, 0, 0.62, 0.01);
    hips.add(gownCollar);
    // Recessed bruised crimson-plum vocal resonance sac (no bubblegum pink clown ball!)
    const throatSac = part(propGeo('scrSac', () => new THREE.SphereGeometry(0.082, 12, 10)),
      propMat('scrGlow', () => new THREE.MeshStandardMaterial({ color: 0x68142e, emissive: 0x590d28, emissiveIntensity: 0.52, roughness: 0.22 })),
      0, 0.59, 0.085);
    throatSac.scale.set(1.12, 0.86, 0.68);
    hips.add(throatSac);
  } else if (typeKey === 'stalker') {
    const cowlMat = propMat('stalkerCowl', () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: clothTexture(0x1b222e), roughness: 0.94, side: THREE.DoubleSide }));
    const cowl = part(propGeo('stalkerCowlG', () => new THREE.CylinderGeometry(0.16, 0.23, 0.25, 10, 1, true)), cowlMat, 0, 0.64, -0.02);
    cowl.rotation.x = 0.24;
    hips.add(cowl);
  }

  // ---- close-up detail (registered in `detail[]` for LOD culling) ----
  const detail = [];
  const extraHits = [];

  // Ripped multi-layer cloth strips around hem
  const hemR = bulky ? 0.295 : thin ? 0.195 : 0.225;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.15;
    const len = 0.65 + ((i * 37) % 11) / 14;
    const strip = part(g.strip, clothMat, Math.cos(a) * hemR, 0.12 - len * 0.055, Math.sin(a) * hemR);
    strip.rotation.set(Math.sin(a) * 0.34, a, Math.cos(a) * 0.36);
    strip.scale.y = len;
    hips.add(strip);
    detail.push(strip);
  }

  // Curved exposed ivory ribcage arcs protruding through torn side flesh
  const ribX = heavy ? 0.185 : bloater ? 0.23 : 0.125;
  for (let i = 0; i < 4; i++) {
    const rib = part(g.rib, boneMat, ribX, 0.33 + i * 0.052, 0.055);
    rib.rotation.set(Math.PI * 0.45, 0.48, -0.2);
    rib.scale.setScalar(1 - i * 0.08);
    hips.add(rib);
    detail.push(rib);
  }

  // Dirty bandage wrap across flank (no floating red jellybean sphere!)
  const wrap = part(g.bandage, M.bandage, -0.01, 0.5, 0.135);
  wrap.rotation.z = 0.55;
  hips.add(wrap);
  detail.push(wrap);

  // Neck + sculpted gaunt tendons + sculpted skull head
  const neck = new THREE.Group();
  neck.position.set(0, 0.63, 0);
  hips.add(neck);
  const neckMesh = part(g.neck, skinMat, 0, 0.04, 0);
  neck.add(neckMesh);
  for (const sx of [-1, 1]) {
    const tendon = part(g.tendon, skinMat, sx * 0.042, 0.055, 0.032, { rotate: [0.18, 0, sx * -0.22] });
    neck.add(tendon);
    detail.push(tendon);
  }

  const head = part(g.head, skinMat, 0, 0.185, 0.01, { castShadow: true });
  neck.add(head);

  // Track every head-mounted mesh in `headAttachments` so decapitation hides 100% of them!
  const headAttachments = [];
  const eyeGlints = [];
  const socketL = part(g.socket, M.socket, -0.054, 0.206, 0.098);
  const socketR = socketL.clone();
  socketR.position.x = 0.054;
  neck.add(socketL, socketR);
  headAttachments.push(socketL, socketR);
  if (typeKey === 'juggernaut') {
    const helmMat = propMat('juggArmor', () => new THREE.MeshStandardMaterial({
      color: 0xffffff, map: corrodedMetalTex(0x3a434c), roughness: 0.6, metalness: 0.58,
    }));
    const helm = part(propGeo('juggHelm', () => new THREE.SphereGeometry(0.176, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)), helmMat, 0, 0.21, 0.004);
    neck.add(helm);
    const brim = part(propGeo('juggBrim', () => new THREE.BoxGeometry(0.32, 0.042, 0.14)), helmMat, 0, 0.23, 0.115);
    neck.add(brim);
    const visor = part(propGeo('juggVisor', () => new THREE.BoxGeometry(0.23, 0.048, 0.025)),
      propMat('juggVisorMat', () => new THREE.MeshStandardMaterial({ color: 0xffaa22, emissive: 0xd97a00, emissiveIntensity: 0.85, roughness: 0.18, toneMapped: false })),
      0, 0.198, 0.162);
    neck.add(visor);
    headAttachments.push(helm, brim, visor);
  } else {
    const eyeL = part(g.eye, eyeMat, -0.054, 0.206, 0.112);
    const eyeR = part(g.eye, eyeMat, 0.054, 0.206, 0.112);
    neck.add(eyeL, eyeR);
    headAttachments.push(eyeL, eyeR);
    const glintColor = typeKey === 'stalker' ? 0x62f2ff : typeKey === 'screamer' ? 0xff78be : typeKey === 'spitter' || typeKey === 'bloater' ? 0xaad855 : 0xffe4b8;
    const gL = glowSprite(glintColor, 0.048, 0.2);
    gL.position.set(-0.054, 0.206, 0.138);
    const gR = glowSprite(glintColor, 0.048, 0.2);
    gR.position.set(0.054, 0.206, 0.138);
    gL.userData.baseSize = 0.048;
    gR.userData.baseSize = 0.048;
    neck.add(gL, gR);
    eyeGlints.push(gL, gR);
    headAttachments.push(gL, gR);
  }
  if (typeKey === 'stalker') {
    const hoodMat = propMat('stalkerCowl', () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: clothTexture(0x232c3b), roughness: 0.96, side: THREE.DoubleSide }));
    const hood = part(propGeo('stalkerHood', () => new THREE.SphereGeometry(0.188, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.58)), hoodMat, 0, 0.225, -0.02);
    hood.rotation.x = -0.34;
    neck.add(hood);
    headAttachments.push(hood);
  }

  // Deep pitch-dark oral cavity behind gaping jaw
  const cavity = part(g.mouthCavity, M.cavity, 0, 0.095, 0.088);
  neck.add(cavity);
  const jaw = part(g.jaw, skinMat, 0, 0.068, 0.048);
  jaw.rotation.x = typeKey === 'screamer' ? 0.52 : 0.22;
  neck.add(jaw);
  headAttachments.push(cavity, jaw);
  // Subtle irregular upper/lower teeth tucked neatly inside dark maw (zero protruding shark spikes)
  for (let i = -3; i <= 3; i++) {
    if (i === 1 && (variantIdx % 2 === 0)) continue;
    const tooth = part(g.tooth, boneMat, i * 0.019, 0.104, 0.112 + (1 - Math.abs(i) / 4) * 0.01);
    tooth.rotation.set(Math.PI, 0, i * 0.1);
    tooth.scale.set(0.8, 0.72 + ((i + 4) % 2) * 0.2, 0.75);
    neck.add(tooth);
    headAttachments.push(tooth);
    const lower = part(g.tooth, boneMat, i * 0.017, 0.072, 0.104);
    lower.rotation.set(0, 0, i * -0.1);
    lower.scale.set(0.7, 0.65, 0.68);
    jaw.add(lower);
    headAttachments.push(lower);
    detail.push(tooth, lower);
  }
  const tongue = part(g.tongue, M.tongue, 0.006, 0.076, 0.086);
  tongue.rotation.set(1.22, 0.12, 0.1);
  jaw.add(tongue);
  headAttachments.push(tongue);
  detail.push(tongue);

  // Receding matted hair cap hugging upper-back cranium (zero black forehead triangles!)
  if (typeKey !== 'juggernaut' && typeKey !== 'stalker') {
    const hairCap = part(g.hair, M.hair, 0, 0.205, -0.012);
    hairCap.rotation.x = -0.34;
    hairCap.scale.set(0.98, 1.12, 1.02);
    neck.add(hairCap);
    headAttachments.push(hairCap);
    detail.push(hairCap);
  }

  if (spitter || bloater) {
    const sac = part(g.sac, M.acid, 0, 0.34, -0.14);
    sac.scale.set(bloater ? 1.55 : 0.96, bloater ? 1.38 : 0.88, bloater ? 1.18 : 0.78);
    hips.add(sac);
    sac.userData.part = 'lowerTorso';
    extraHits.push(sac);
    const sacGlow = glowSprite(0x98b842, bloater ? 0.95 : 0.52, bloater ? 0.28 : 0.22);
    sacGlow.position.set(0, 0.36, -0.2);
    hips.add(sacGlow);
    if (spitter) {
      const throatAcid = part(g.sac, M.acid, 0, 0.56, 0.145);
      throatAcid.scale.set(0.68, 0.58, 0.62);
      throatAcid.userData.part = 'upperTorso';
      hips.add(throatAcid);
      extraHits.push(throatAcid);
    }
    if (bloater) {
      // Front abdomen blister cluster + asymmetric flank pustule blisters tucked into torso
      const frontBlister = part(g.sac, M.acid, 0.04, 0.24, 0.22);
      frontBlister.scale.set(0.95, 0.85, 0.72);
      frontBlister.userData.part = 'lowerTorso';
      hips.add(frontBlister);
      extraHits.push(frontBlister);
      const sideL = part(g.sac, M.acid, -0.19, 0.24, 0.04);
      sideL.scale.set(0.72, 0.95, 0.72);
      sideL.userData.part = 'lowerTorso';
      const sideR = part(g.sac, M.acid, 0.2, 0.15, -0.03);
      sideR.scale.set(0.62, 0.82, 0.65);
      sideR.userData.part = 'lowerTorso';
      hips.add(sideL, sideR);
      extraHits.push(sideL, sideR);
      const hazStrap = part(propGeo('bloatStrap', () => new THREE.BoxGeometry(0.54, 0.056, 0.44)),
        propMat('hazardYellow', () => new THREE.MeshStandardMaterial({ color: 0xc89a2c, roughness: 0.68 })),
        0, 0.46, 0.02);
      hips.add(hazStrap);
    }
    const drool = part(g.tongue, M.acid, 0, 0.032, 0.118);
    drool.scale.set(0.58, 1.35, 0.58);
    jaw.add(drool);
    headAttachments.push(drool);
    detail.push(drool);
  }

  // Wound stumps (hidden until dismemberment severs that limb!)
  const neckStump = buildWoundStump(g, boneMat, M.gore, 1.08);
  neckStump.position.set(0, 0.08, 0);
  neck.add(neckStump);

  // Arms: shoulder -> upperArm -> elbow joint -> foreArm -> clawed hand
  const shoulderX = thin ? 0.205 : heavy ? 0.30 : 0.238;
  const arm = (side) => {
    const stump = buildWoundStump(g, boneMat, M.gore, heavy ? 1.25 : 0.95, 0, side * -Math.PI / 2);
    stump.position.set(side * shoulderX, 0.54, 0);
    hips.add(stump);

    const shoulder = new THREE.Group();
    shoulder.position.set(side * shoulderX, 0.54, 0);
    hips.add(shoulder);
    shoulder.add(part(g.shoulder, clothMat, 0, 0, 0));
    const upper = part(g.upperArm, skinMat, 0, -0.17, 0, { castShadow: true });
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.35, 0);
    shoulder.add(elbow);
    elbow.add(part(g.joint, skinMat, 0, 0, 0));
    const fore = part(g.foreArm, skinMat, 0, -0.16, 0);
    elbow.add(fore);
    const hand = part(g.hand, skinMat, 0, -0.34, 0.015);
    elbow.add(hand);
    for (let f = 0; f < 4; f++) {
      const finger = part(g.finger, skinMat, -0.022 + f * 0.0145, -0.052, 0.016);
      finger.rotation.x = 0.52;
      hand.add(finger);
      detail.push(finger);
    }
    const thumb = part(g.finger, skinMat, 0.03, -0.014, 0.006);
    thumb.rotation.z = -0.9;
    hand.add(thumb);
    detail.push(thumb);
    if (typeKey === 'stalker') {
      // Forearm bone-spur slasher blades on Stalker
      const spur = part(propGeo('stalkerSpur', () => new THREE.ConeGeometry(0.018, 0.28, 5)), boneMat, side * 0.038, -0.26, 0.055, { rotate: [0.35, 0, side * -0.18] });
      elbow.add(spur);
    }
    return { shoulder, elbow, hand, upper, fore, stump };
  };
  const armL = arm(-1);
  const armR = arm(1);

  // Legs: hip -> thigh -> knee joint -> shin -> foot (+ hidden thigh stump!)
  const hipX = thin ? 0.11 : heavy ? 0.17 : 0.13;
  const leg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * hipX, 0.02, 0);
    hips.add(hip);
    const thigh = part(g.thigh, pantsMat, 0, -0.21, 0, { castShadow: true });
    hip.add(thigh);
    const stump = buildWoundStump(g, boneMat, M.gore, heavy ? 1.3 : 1.0, Math.PI, 0);
    stump.position.set(0, -0.40, 0);
    hip.add(stump);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);
    knee.add(part(g.kneeJoint, pantsMat, 0, 0, 0));
    const shin = part(g.shin, pantsMat, 0, -0.21, 0);
    knee.add(shin);
    const foot = part(g.foot, M.boot, 0, -0.42, 0);
    knee.add(foot);
    return { hip, knee, foot, thigh, shin, stump };
  };
  const legL = leg(-1);
  const legR = leg(1);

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

  return {
    group,
    rig: {
      hips,
      torso: belly,
      neck,
      neckMesh,
      head,
      jaw,
      eyeGlints,
      stumps: { head: neckStump, armL: armL.stump, armR: armR.stump, legL: legL.stump, legR: legR.stump },
      armL: { shoulder: armL.shoulder, elbow: armL.elbow, hand: armL.hand, upper: armL.upper, fore: armL.fore },
      armR: { shoulder: armR.shoulder, elbow: armR.elbow, hand: armR.hand, upper: armR.upper, fore: armR.fore },
      legL: { hip: legL.hip, knee: legL.knee, foot: legL.foot, thigh: legL.thigh, shin: legL.shin },
      legR: { hip: legR.hip, knee: legR.knee, foot: legR.foot, thigh: legR.thigh, shin: legR.shin },
      facialDetail: headAttachments,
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
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 8, s);
      ctx.stroke();
    }
  }, { linear: true }));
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
  }, { linear: true }));
}

const gunMats = {
  steel: new THREE.MeshStandardMaterial({ color: 0xffffff, map: brushedMetalTex('#9aa8b6'), bumpMap: metalBumpTex(), bumpScale: 0.009, roughness: 0.24, metalness: 0.86, envMapIntensity: 1.5 }),
  dark: new THREE.MeshStandardMaterial({ color: 0xffffff, map: brushedMetalTex('#4d5662'), bumpMap: metalBumpTex(), bumpScale: 0.007, roughness: 0.36, metalness: 0.68, envMapIntensity: 1.25 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xd8e2ec, roughness: 0.14, metalness: 0.94, envMapIntensity: 1.75 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xdfb152, roughness: 0.22, metalness: 0.9, envMapIntensity: 1.65 }),
  polymer: new THREE.MeshStandardMaterial({ color: 0xffffff, map: knurledPolymerTex('#323b38'), bumpMap: polymerBumpTex(), bumpScale: 0.016, roughness: 0.72, metalness: 0.12, envMapIntensity: 0.85 }),
  glove: new THREE.MeshStandardMaterial({ color: 0xffffff, map: knurledPolymerTex('#3c3e36'), bumpMap: polymerBumpTex(), bumpScale: 0.012, roughness: 0.88, metalness: 0.05 }),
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

// Sleek tactical matte-black fingerless glove + dark olive-charcoal BDU sleeve & watchstrap.
function glovedHand(g, gripY, gripZ, side = 1, tilt = 0) {
  const M = gunMats;
  const gloveDark = propMat('tacGloveDark', () => new THREE.MeshStandardMaterial({
    color: 0x181b1e, map: knurledPolymerTex('#1c1f22'), roughness: 0.78, metalness: 0.14,
  }));
  const sleeveMat = propMat('tacSleeveDark', () => new THREE.MeshStandardMaterial({
    color: 0x262b26, map: clothTexture(0x282d27), roughness: 0.94, metalness: 0.02,
  }));
  const strapMat = propMat('tacWatchStrap', () => new THREE.MeshStandardMaterial({
    color: 0x3b4248, roughness: 0.42, metalness: 0.65,
  }));

  const hand = new THREE.Group();
  hand.userData.isHand = true;
  hand.userData.isHandPart = true;
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.064, 0.044), gloveDark);
  palm.position.set(side * 0.024, gripY + 0.008, gripZ + 0.008);
  palm.rotation.set(0.14 + tilt, 0, side * 0.12);
  hand.add(palm);

  for (let f = 0; f < 4; f++) {
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, 0.022, 3, 7), gloveDark);
    finger.position.set(side * 0.017, gripY + 0.022 - f * 0.019, gripZ - 0.022);
    finger.rotation.set(0.38, 0, side * 0.48);
    hand.add(finger);
    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.014), M.dark);
    knuckle.position.set(side * 0.007, gripY + 0.021 - f * 0.019, gripZ - 0.032);
    knuckle.rotation.set(0.45, 0, side * 1.1);
    hand.add(knuckle);
  }

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0082, 0.042, 3, 7), gloveDark);
  thumb.position.set(side * 0.026, gripY + 0.045, gripZ - 0.008);
  thumb.rotation.set(-0.5, 0, side * 0.34);
  hand.add(thumb);

  // Subtle wrist watchband & tapered dark BDU jacket sleeve cuff
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.032, 0.022, 10), strapMat);
  band.position.set(side * 0.04, gripY - 0.022, gripZ + 0.046);
  band.rotation.set(0.55, 0, side * 0.22);
  hand.add(band);

  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.14, 10), sleeveMat);
  cuff.position.set(side * 0.056, gripY - 0.068, gripZ + 0.088);
  cuff.rotation.set(0.55, 0, side * 0.22);
  hand.add(cuff);
  g.add(hand);
}

function buildPistol() {
  const M = gunMats;
  const g = new THREE.Group();

  // Reciprocating slide group (blows back on fire, locks back on empty mag).
  const slideGroup = new THREE.Group();
  slideGroup.add(bx(0.034, 0.038, 0.198, M.steel, 0, 0.012, -0.07));
  slideGroup.add(bx(0.026, 0.012, 0.196, M.dark, 0, 0.033, -0.07));
  slideGroup.add(bx(0.03, 0.014, 0.05, M.steel, 0, 0.03, -0.155));

  // Cocking serrations.
  for (let i = 0; i < 6; i++) {
    slideGroup.add(bx(0.0355, 0.022, 0.003, M.dark, 0, 0.012, 0.004 - i * 0.008));
  }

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
  support.userData.isHand = true;
  support.userData.isHandPart = true;
  support.position.set(-0.03, -0.055, -0.34);
  support.rotation.set(0.35, 0, -0.5);
  g.add(support);

  g.userData.muzzle = new THREE.Vector3(0, 0.012, -0.755);
  return g;
}

// Complete Lurker rebuild: fixes the cyclops eye and orphan hips/neck rig bug so
// hips, neck, head, jaw, spine fins, dual sunken amber eyes & elongated claws ALL animate cleanly!
function buildLurkerModel(def) {
  const g = sharedBody('lurker', def);
  const M = matsFor('lurker', def, 0);
  const shroudMat = propMat('lurkerShroud', () => new THREE.MeshStandardMaterial({
    color: 0xffffff, map: clothTexture(0x211e1d), bumpMap: clothBumpTexture(), bumpScale: 0.015, roughness: 0.96, side: THREE.DoubleSide,
  }));
  const scale = def.scale || 0.86;
  const group = new THREE.Group();
  group.scale.setScalar(scale);
  group.userData.variantScale = { x: scale, y: scale, z: scale };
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
  group.add(aoDisc);
  group.userData.aoDisc = aoDisc;

  const hips = new THREE.Group();
  hips.position.y = 0.38;
  group.add(hips);

  const torso = part(g.chest, M.skin, 0, 0.24, 0, { castShadow: true });
  torso.scale.set(0.95, 1.05, 0.92);
  torso.userData.part = 'upperTorso';
  hips.add(torso);

  // Torn burial shroud draped strictly over back shoulders (leaves pale chest & ribs visible!)
  const cloak = part(propGeo('lurkerShroudG', () => jitterHem(new THREE.CylinderGeometry(0.15, 0.25, 0.42, 10, 3, true, Math.PI * 0.55, Math.PI * 0.9), 0.14, 709)), shroudMat, 0, 0.26, -0.02);
  cloak.rotation.x = 0.28;
  hips.add(cloak);

  // Jagged dorsal predator spine fins (never hidden by LOD so silhouette stays unmistakable)
  const finG = propGeo('lurkerFin', () => new THREE.ConeGeometry(0.028, 0.14, 4));
  for (let i = 0; i < 4; i++) {
    const fin = part(finG, M.bone, 0, 0.18 + i * 0.095, -0.155, { rotate: [-0.92, 0, 0] });
    hips.add(fin);
  }

  const neck = new THREE.Group();
  neck.position.set(0, 0.48, 0.05);
  hips.add(neck);
  const neckMesh = part(g.neck, M.skin, 0, 0.04, 0);
  neckMesh.userData.part = 'upperTorso';
  neck.add(neckMesh);

  const head = part(g.head, M.skin, 0, 0.16, 0.02, { castShadow: true });
  head.scale.set(0.95, 0.88, 1.06);
  head.userData.part = 'head';
  head.userData.limbId = 'head';
  neck.add(head);

  // Dual sunken dark orbital sockets + dual eerie amber predator eyes (NO cyclops!)
  const socketL = part(g.socket, M.socket, -0.052, 0.178, 0.102);
  const socketR = socketL.clone(); socketR.position.x = 0.052;
  const eyeL = part(g.eye, M.eye, -0.052, 0.178, 0.118);
  const eyeR = part(g.eye, M.eye, 0.052, 0.178, 0.118);
  const glintL = glowSprite(0xffb84d, 0.078, 0.38);
  glintL.position.set(-0.052, 0.178, 0.142);
  glintL.userData.baseSize = 0.078;
  const glintR = glowSprite(0xffb84d, 0.078, 0.38);
  glintR.position.set(0.052, 0.178, 0.142);
  glintR.userData.baseSize = 0.078;
  neck.add(socketL, socketR, eyeL, eyeR, glintL, glintR);

  const cavity = part(g.mouthCavity, M.cavity, 0, 0.095, 0.09);
  const jaw = part(g.jaw, M.skin, 0, 0.058, 0.058);
  jaw.rotation.x = 0.38;
  neck.add(cavity, jaw);

  const detail = [];
  const headAttachments = [socketL, socketR, eyeL, eyeR, glintL, glintR, cavity, jaw];
  for (let i = -2; i <= 2; i++) {
    const fang = part(g.tooth, M.bone, i * 0.021, 0.104, 0.114);
    fang.rotation.set(Math.PI, 0, i * 0.12);
    fang.scale.set(0.8, i === -2 || i === 2 ? 1.2 : 0.82, 0.78);
    neck.add(fang);
    headAttachments.push(fang);
    detail.push(fang);
  }

  const neckStump = buildWoundStump(g, M.bone, M.gore, 0.95);
  neckStump.position.set(0, 0.08, 0);
  neck.add(neckStump);

  // Elongated bony scuttling arms with wicked long claws
  const buildArm = (side) => {
    const stump = buildWoundStump(g, M.bone, M.gore, 0.85, 0, side * -Math.PI / 2);
    stump.position.set(side * 0.18, 0.42, 0.02);
    hips.add(stump);
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.18, 0.42, 0.02);
    hips.add(shoulder);
    const upper = part(g.upperArm, M.skin, 0, -0.15, 0);
    upper.userData.part = 'limb'; upper.userData.limbId = side < 0 ? 'armL' : 'armR';
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.32, 0);
    shoulder.add(elbow);
    const fore = part(g.foreArm, M.skin, 0, -0.16, 0);
    fore.scale.set(0.88, 1.16, 0.88);
    fore.userData.part = 'limb'; fore.userData.limbId = side < 0 ? 'armL' : 'armR';
    elbow.add(fore);
    const hand = part(g.hand, M.skin, 0, -0.35, 0.02);
    elbow.add(hand);
    for (let f = 0; f < 4; f++) {
      const claw = part(g.finger, M.bone, -0.024 + f * 0.016, -0.058, 0.018);
      claw.scale.set(1.1, 1.55, 1.1);
      claw.rotation.x = 0.58;
      hand.add(claw);
      detail.push(claw);
    }
    return { shoulder, elbow, hand, upper, fore, stump };
  };
  const armL = buildArm(-1);
  const armR = buildArm(1);

  const buildLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.13, 0.02, 0);
    hips.add(hip);
    const thigh = part(g.thigh, M.pants, 0, -0.14, 0);
    thigh.scale.set(0.88, 0.72, 0.88);
    thigh.userData.part = 'limb'; thigh.userData.limbId = side < 0 ? 'legL' : 'legR';
    hip.add(thigh);
    const stump = buildWoundStump(g, M.bone, M.gore, 0.88, Math.PI, 0);
    stump.position.set(0, -0.26, 0);
    hip.add(stump);
    const knee = new THREE.Group();
    knee.position.set(0, -0.28, 0);
    hip.add(knee);
    const shin = part(g.shin, M.skin, 0, -0.14, 0);
    shin.scale.set(0.82, 0.72, 0.82);
    shin.userData.part = 'limb'; shin.userData.limbId = side < 0 ? 'legL' : 'legR';
    knee.add(shin);
    const foot = part(g.foot, M.skin, 0, -0.28, 0);
    foot.scale.set(0.75, 0.75, 0.82);
    knee.add(foot);
    return { hip, knee, foot, thigh, shin, stump };
  };
  const legL = buildLeg(-1);
  const legR = buildLeg(1);

  const hitMeshes = [
    head, neckMesh, torso,
    armL.upper, armL.fore, armR.upper, armR.fore,
    legL.thigh, legL.shin, legR.thigh, legR.shin,
  ];
  return {
    group,
    rig: {
      hips,
      torso,
      neck,
      neckMesh,
      head,
      jaw,
      eyeGlints: [glintL, glintR],
      stumps: { head: neckStump, armL: armL.stump, armR: armR.stump, legL: legL.stump, legR: legR.stump },
      armL: { shoulder: armL.shoulder, elbow: armL.elbow, hand: armL.hand, upper: armL.upper, fore: armL.fore },
      armR: { shoulder: armR.shoulder, elbow: armR.elbow, hand: armR.hand, upper: armR.upper, fore: armR.fore },
      legL: { hip: legL.hip, knee: legL.knee, foot: legL.foot, thigh: legL.thigh, shin: legL.shin },
      legR: { hip: legR.hip, knee: legR.knee, foot: legR.foot, thigh: legR.thigh, shin: legR.shin },
      facialDetail: headAttachments,
    },
    hitMeshes,
    detail,
  };
}

function buildLmg() {
  const M = gunMats;
  const g = new THREE.Group();

  // Boxy receiver, Picatinny rail notches, exposed brass belt links & top cover carry handle.
  g.add(bx(0.075, 0.095, 0.34, M.dark, 0, 0.005, -0.06));
  g.add(bx(0.06, 0.03, 0.3, M.steel, 0, 0.068, -0.06));
  for (let i = 0; i < 6; i++) {
    g.add(bx(0.056, 0.007, 0.008, M.chrome, 0, 0.085, -0.18 + i * 0.032));
  }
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
