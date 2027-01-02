import * as T from 'three';

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';

function seededRand(seed) {
  let s = seed | 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return (s >>> 0) / 4294967296;
  };
}

function makeStubTexture(isLinear = false) {
  const tex = new T.Texture();
  tex.colorSpace = isLinear ? T.NoColorSpace : T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}

/**
 * 3x3 Sobel height-to-normal tangent-space DataTexture generator.
 */
export function heightToNormalTexture(heights, size, strength = 2.0, repeat = 2) {
  const data = new Uint8Array(size * size * 4);
  const sample = (x, y) => heights[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round((dx * invLen * 0.5 + 0.5) * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round((dy * invLen * 0.5 + 0.5) * 255)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round((dz * invLen * 0.5 + 0.5) * 255)));
      data[idx + 3] = 255;
    }
  }
  const tex = new T.DataTexture(data, size, size, T.RGBAFormat);
  tex.colorSpace = T.NoColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates deterministic height + roughness buffers for cracked stone blocks,
 * brushed metal, or woven cloth.
 */
function buildHeightField(kind = 'stone', size = 128, seed = 912) {
  const heights = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);
  const rand = seededRand(seed);

  if (kind === 'stone') {
    const tiles = 4;
    const cell = size / tiles;
    const tileBase = new Float32Array(tiles * tiles);
    for (let i = 0; i < tileBase.length; i++) tileBase[i] = 0.55 + rand() * 0.35;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const tx = Math.floor(x / cell);
        const ty = Math.floor(y / cell);
        const lx = (x % cell) / cell;
        const ly = (y % cell) / cell;
        const edgeDist = Math.min(lx, 1 - lx, ly, 1 - ly);
        const grout = edgeDist < 0.06 ? edgeDist / 0.06 : 1.0;
        const micro = (rand() - 0.5) * 0.14;
        const h = tileBase[ty * tiles + tx] * grout + micro * grout;
        const idx = y * size + x;
        heights[idx] = Math.max(0, Math.min(1, h));
        // Grout stays matte (~0.95), worn stone center drops to ~0.68
        roughness[idx] = grout < 0.5 ? 0.96 : 0.68 + (1 - heights[idx]) * 0.24;
      }
    }
  } else if (kind === 'metal') {
    for (let y = 0; y < size; y++) {
      const streak = (rand() - 0.5) * 0.18;
      for (let x = 0; x < size; x++) {
        const idx = y * size + x;
        const wave = Math.sin((x / size) * Math.PI * 16 + y * 0.08) * 0.04;
        const h = 0.5 + streak + (rand() - 0.5) * 0.05 + wave;
        heights[idx] = Math.max(0, Math.min(1, h));
        roughness[idx] = 0.28 + Math.abs(streak) * 0.8 + rand() * 0.08;
      }
    }
  } else {
    // woven cloth / leather
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = y * size + x;
        const warp = Math.sin(x * 0.78) * 0.5 + 0.5;
        const weft = Math.sin(y * 0.78) * 0.5 + 0.5;
        const h = ((Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0 ? warp : weft) * 0.7 + rand() * 0.12;
        heights[idx] = h;
        roughness[idx] = 0.82 + (1 - h) * 0.16;
      }
    }
  }
  return { heights, roughness };
}

function buildRoughnessTexture(roughness, size, repeat = 2) {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(255, Math.round(roughness[i] * 255)));
    const idx = i * 4;
    data[idx] = v;
    data[idx + 1] = v;
    data[idx + 2] = v;
    data[idx + 3] = 255;
  }
  const tex = new T.DataTexture(data, size, size, T.RGBAFormat);
  tex.colorSpace = T.NoColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates frayed hanging-banner alpha cutout map for alphaTest rendering.
 */
export function createBannerAlphaMap(size = 128) {
  if (!HAS_DOM) return makeStubTexture(true);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  const rand = seededRand(404);
  // Tattered bottom edge cutout
  ctx.fillStyle = '#000000';
  for (let x = 0; x < size; x += 4) {
    const notch = (x > size * 0.25 && x < size * 0.75 ? 16 : 6) + rand() * 26;
    ctx.fillRect(x, size - notch, 4, notch);
  }
  // Subtle swallowtail slit at bottom center
  ctx.beginPath();
  ctx.moveTo(size * 0.36, size);
  ctx.lineTo(size * 0.5, size * 0.66);
  ctx.lineTo(size * 0.64, size);
  ctx.closePath();
  ctx.fill();

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates organic thorn/vine leaf cutout map for alphaTest rendering.
 */
export function createVineAlphaMap(size = 128) {
  if (!HAS_DOM) return makeStubTexture(true);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#ffffff';
  const rand = seededRand(818);
  for (let i = 0; i < 22; i++) {
    const cx = 18 + rand() * (size - 36);
    const cy = 18 + rand() * (size - 36);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rand() * Math.PI);
    ctx.beginPath();
    ctx.ellipse(0, 0, 6 + rand() * 10, 14 + rand() * 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const IBL_PALETTES = [
  { top: '#1c2329', mid: '#3b2e26', bot: '#1a120d', glow: '#ff9640' }, // 0: Ashen Cathedral
  { top: '#0e2833', mid: '#1c4047', bot: '#09191d', glow: '#38bdf8' }, // 1: Drowned Catacombs
  { top: '#1c2a18', mid: '#334224', bot: '#0f170d', glow: '#84cc16' }, // 2: Thornbound Ossuary
  { top: '#120829', mid: '#2f1666', bot: '#090414', glow: '#a855f7' }, // 3: The Void Citadel
  { top: '#3c2912', mid: '#6e491c', bot: '#211509', glow: '#fbbf24' }, // 4: Sunscorched Necropolis
  { top: '#1e3c59', mid: '#486c8c', bot: '#102130', glow: '#7dd3fc' }, // 5: Rimebound Belfry
  { top: '#2b130e', mid: '#592316', bot: '#140805', glow: '#f97316' }, // 6: Sanguine Foundry
  { top: '#1b1138', mid: '#422c7a', bot: '#0c071c', glow: '#fde047' }, // 7: The Shattered Crown
];

/**
 * Generates a lightweight cached per-biome PMREM environment map for IBL.
 */
export function createBiomeEnvMap(renderer, biomeIndex = 0) {
  if (!HAS_DOM || !renderer) return null;
  const pal = IBL_PALETTES[biomeIndex % IBL_PALETTES.length] || IBL_PALETTES[0];
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0.0, pal.top);
  grad.addColorStop(0.48, pal.mid);
  grad.addColorStop(0.54, pal.glow);
  grad.addColorStop(0.68, pal.mid);
  grad.addColorStop(1.0, pal.bot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 64);

  // Overhead cathedral skylight / lantern lobes for specular metal pops
  const lobes = [
    { x: 30, y: 16, r: 16, a: 0.45 },
    { x: 96, y: 20, r: 14, a: 0.38 },
    { x: 64, y: 40, r: 18, a: 0.30 },
  ];
  for (const l of lobes) {
    const rg = ctx.createRadialGradient(l.x, l.y, 1, l.x, l.y, l.r);
    rg.addColorStop(0, pal.glow);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = l.a;
    ctx.fillStyle = rg;
    ctx.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
  }
  ctx.globalAlpha = 1;

  const equi = new T.CanvasTexture(c);
  equi.mapping = T.EquirectangularReflectionMapping;
  equi.colorSpace = T.SRGBColorSpace;
  equi.needsUpdate = true;

  const pmrem = new T.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(equi);
  equi.dispose();
  pmrem.dispose();
  return rt;
}

export class PBRTextureBank {
  constructor() {
    this._normals = new Map();
    this._roughness = new Map();
    this._alphas = new Map();
    this._envTargets = new Map();
  }

  getSurface(kind = 'stone', repeat = 2) {
    const key = `${kind}:${repeat}`;
    if (!this._normals.has(key)) {
      const size = 128;
      const seed = kind === 'stone' ? 912 : kind === 'metal' ? 431 : 617;
      const strength = kind === 'stone' ? 2.4 : kind === 'metal' ? 1.4 : 1.1;
      const { heights, roughness } = buildHeightField(kind, size, seed);
      this._normals.set(key, heightToNormalTexture(heights, size, strength, repeat));
      this._roughness.set(key, buildRoughnessTexture(roughness, size, repeat));
    }
    return {
      normalMap: this._normals.get(key),
      roughnessMap: this._roughness.get(key),
    };
  }

  getAlpha(kind = 'banner') {
    if (!this._alphas.has(kind)) {
      this._alphas.set(kind, kind === 'vine' ? createVineAlphaMap(128) : createBannerAlphaMap(128));
    }
    return this._alphas.get(kind);
  }

  getEnvMap(renderer, biome = 0) {
    const idx = biome % IBL_PALETTES.length;
    if (!this._envTargets.has(idx)) {
      const rt = createBiomeEnvMap(renderer, idx);
      if (!rt) return null;
      this._envTargets.set(idx, rt);
    }
    return this._envTargets.get(idx).texture;
  }

  dispose() {
    for (const t of this._normals.values()) t.dispose();
    for (const t of this._roughness.values()) t.dispose();
    for (const t of this._alphas.values()) t.dispose();
    for (const rt of this._envTargets.values()) rt.dispose();
    this._normals.clear();
    this._roughness.clear();
    this._alphas.clear();
    this._envTargets.clear();
  }
}
