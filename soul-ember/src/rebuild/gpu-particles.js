import * as T from 'three';

export const MAX_BURST_PARTICLES = 512;
export const WEATHER_GPU_COUNT = 220;
export const RAIN_STREAK_COUNT = 180;

/**
 * GPU-driven particle systems (single draw call per emitter, zero CPU matrix loops).
 * Supports:
 *  - Ambient biome weather (ash, spores, snow, void motes, rising embers)
 *  - One-shot combat spark/impact bursts via ring buffer (zero GC allocations)
 *  - Dedicated falling rain streak shader (STRICTLY visible only when hasRain === true)
 */
export class GPUParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.burstCursor = 0;
    this.lastBiome = -1;
    this._initBurstSystem();
    this._initWeatherSystem();
    this._initRainSystem();
  }

  _initBurstSystem() {
    const geo = new T.BufferGeometry();
    const pos = new Float32Array(MAX_BURST_PARTICLES * 3);
    const vel = new Float32Array(MAX_BURST_PARTICLES * 3);
    const col = new Float32Array(MAX_BURST_PARTICLES * 3);
    const timing = new Float32Array(MAX_BURST_PARTICLES * 2); // startTime, duration
    const sizes = new Float32Array(MAX_BURST_PARTICLES);

    // Park all particles inactive far in the past
    for (let i = 0; i < MAX_BURST_PARTICLES; i++) {
      timing[i * 2] = -999;
      timing[i * 2 + 1] = 0.01;
      sizes[i] = 1.0;
    }

    this._bPos = pos;
    this._bVel = vel;
    this._bCol = col;
    this._bTiming = timing;
    this._bSizes = sizes;

    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('aVelocity', new T.BufferAttribute(vel, 3));
    geo.setAttribute('aColor', new T.BufferAttribute(col, 3));
    geo.setAttribute('aTiming', new T.BufferAttribute(timing, 2));
    geo.setAttribute('aSize', new T.BufferAttribute(sizes, 1));

    this.burstMat = new T.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aVelocity;
        attribute vec3 aColor;
        attribute vec2 aTiming;
        attribute float aSize;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float age = uTime - aTiming.x;
          float dur = max(0.01, aTiming.y);
          float t = age / dur;
          if (age < 0.0 || t >= 1.0) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            gl_PointSize = 0.0;
            vAlpha = 0.0;
            vColor = vec3(0.0);
            return;
          }
          vec3 p = position + aVelocity * age + vec3(0.0, -4.8 * age * age, 0.0);
          p.y = max(0.04, p.y);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aSize * (1.0 - t * 0.55) * uPixelRatio * 9.0, 2.0, 26.0);
          vAlpha = smoothstep(1.0, 0.15, t);
          vColor = aColor * 1.45; // HDR boost for selective Bloom
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.001) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv) * 2.0;
          float core = smoothstep(1.0, 0.0, d);
          float glow = pow(core, 1.8);
          gl_FragColor = vec4(vColor * glow, vAlpha * core);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });

    this.burstPoints = new T.Points(geo, this.burstMat);
    this.burstPoints.frustumCulled = false;
    this.burstPoints.name = 'gpuBurstParticles';
    this.scene.add(this.burstPoints);
  }

  emitBurst(x, y, z, hexColor = 0xffaa44, count = 8, speed = 4.5, duration = 0.48, now = 0) {
    const r = ((hexColor >> 16) & 255) / 255;
    const g = ((hexColor >> 8) & 255) / 255;
    const b = (hexColor & 255) / 255;
    const safeCount = Math.min(count, MAX_BURST_PARTICLES);
    for (let i = 0; i < safeCount; i++) {
      const idx = this.burstCursor;
      this.burstCursor = (this.burstCursor + 1) % MAX_BURST_PARTICLES;

      const ang = (i * 2.39996 + idx * 0.13) % (Math.PI * 2);
      const spd = speed * (0.45 + ((idx * 37) % 100) / 110);
      const p3 = idx * 3;
      this._bPos[p3] = x;
      this._bPos[p3 + 1] = y;
      this._bPos[p3 + 2] = z;

      this._bVel[p3] = Math.cos(ang) * spd;
      this._bVel[p3 + 1] = 2.2 + ((idx * 53) % 100) / 38;
      this._bVel[p3 + 2] = Math.sin(ang) * spd;

      this._bCol[p3] = r;
      this._bCol[p3 + 1] = g;
      this._bCol[p3 + 2] = b;

      this._bTiming[idx * 2] = now;
      this._bTiming[idx * 2 + 1] = duration * (0.75 + ((idx * 17) % 50) / 100);
      this._bSizes[idx] = 0.85 + ((idx * 29) % 40) / 60;
    }

    const gObj = this.burstPoints.geometry;
    gObj.attributes.position.needsUpdate = true;
    gObj.attributes.aVelocity.needsUpdate = true;
    gObj.attributes.aColor.needsUpdate = true;
    gObj.attributes.aTiming.needsUpdate = true;
    gObj.attributes.aSize.needsUpdate = true;
  }

  _initWeatherSystem() {
    const geo = new T.BufferGeometry();
    const pos = new Float32Array(WEATHER_GPU_COUNT * 3);
    const seed = new Float32Array(WEATHER_GPU_COUNT * 3); // phase, speed, size
    const col = new Float32Array(WEATHER_GPU_COUNT * 3);
    for (let i = 0; i < WEATHER_GPU_COUNT; i++) {
      const i3 = i * 3;
      pos[i3] = ((i * 73) % 360) / 10 - 18;
      pos[i3 + 1] = ((i * 47) % 110) / 10;
      pos[i3 + 2] = ((i * 137) % 360) / 10 - 18;
      seed[i3] = i * 0.618;
      seed[i3 + 1] = 0.7 + ((i * 19) % 60) / 100;
      seed[i3 + 2] = 0.7 + ((i * 29) % 60) / 100;
      col[i3] = 1;
      col[i3 + 1] = 1;
      col[i3 + 2] = 1;
    }
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new T.BufferAttribute(seed, 3));
    geo.setAttribute('aColor', new T.BufferAttribute(col, 3));

    this.weatherMat = new T.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uFocus: { value: new T.Vector2(0, 0) },
        uFallSpeed: { value: -1.1 },
        uRiseFraction: { value: 0.38 },
        uSway: { value: 1.6 },
        uOpacity: { value: 0.72 },
        uPixelRatio: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aSeed;
        attribute vec3 aColor;
        uniform float uTime;
        uniform vec2 uFocus;
        uniform float uFallSpeed;
        uniform float uRiseFraction;
        uniform float uSway;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float idxNorm = fract(aSeed.x * 1.371);
          float dir = idxNorm < uRiseFraction ? 1.0 : -1.0;
          float vy = abs(uFallSpeed) * aSeed.y * dir;
          float hSpan = 11.0;
          float span = 34.0;
          float y = mod(mod(position.y + uTime * vy, hSpan) + hSpan, hSpan) + 0.25;
          float driftX = sin(uTime * 1.1 * aSeed.y + aSeed.x) * uSway;
          float driftZ = cos(uTime * 0.9 * aSeed.y + aSeed.x) * uSway;
          float wx = uFocus.x + mod(mod(position.x + driftX, span) + span, span) - span * 0.5;
          float wz = uFocus.y + mod(mod(position.z + driftZ, span) + span, span) - span * 0.5;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(wx, y, wz, 1.0);
          gl_PointSize = clamp(aSeed.z * uPixelRatio * 4.6, 2.0, 12.0);
          vColor = aColor * (dir > 0.0 ? 1.3 : 1.0);
          vAlpha = smoothstep(0.0, 1.2, y) * smoothstep(11.4, 9.2, y);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          float soft = pow(1.0 - d, 1.5);
          gl_FragColor = vec4(vColor, soft * vAlpha * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });

    this.weatherPoints = new T.Points(geo, this.weatherMat);
    this.weatherPoints.frustumCulled = false;
    this.weatherPoints.name = 'gpuWeatherParticles';
    this.scene.add(this.weatherPoints);
  }

  _initRainSystem() {
    // Dedicated slanted rain-streak shader (STRICTLY active only when hasRain === true)
    const baseQuad = new T.PlaneGeometry(0.045, 1.35);
    const geo = new T.InstancedBufferGeometry();
    geo.index = baseQuad.index;
    geo.attributes.position = baseQuad.attributes.position;
    geo.attributes.uv = baseQuad.attributes.uv;
    geo.instanceCount = RAIN_STREAK_COUNT;

    const offsets = new Float32Array(RAIN_STREAK_COUNT * 3);
    const speeds = new Float32Array(RAIN_STREAK_COUNT);
    for (let i = 0; i < RAIN_STREAK_COUNT; i++) {
      offsets[i * 3] = ((i * 73) % 320) / 10 - 16;
      offsets[i * 3 + 1] = ((i * 41) % 140) / 10;
      offsets[i * 3 + 2] = ((i * 131) % 320) / 10 - 16;
      speeds[i] = 11.5 + ((i * 23) % 60) / 10;
    }
    geo.setAttribute('aOffset', new T.InstancedBufferAttribute(offsets, 3));
    geo.setAttribute('aSpeed', new T.InstancedBufferAttribute(speeds, 1));
    baseQuad.dispose();

    this.rainMat = new T.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uFocus: { value: new T.Vector2(0, 0) },
        uOpacity: { value: 0.36 },
        uWind: { value: 0.14 },
        uColor: { value: new T.Color(0x9be2ff) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aOffset;
        attribute float aSpeed;
        uniform float uTime;
        uniform vec2 uFocus;
        uniform float uWind;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          float span = 32.0;
          float hSpan = 14.0;
          float yBase = mod(mod(aOffset.y - uTime * aSpeed, hSpan) + hSpan, hSpan);
          float xBase = uFocus.x + mod(mod(aOffset.x - uTime * aSpeed * uWind, span) + span, span) - span * 0.5;
          float zBase = uFocus.y + mod(mod(aOffset.z, span) + span, span) - span * 0.5;
          vec3 p = position;
          p.x += p.y * uWind; // slant streak along wind
          vec3 worldPos = vec3(xBase + p.x, yBase + p.y, zBase + p.z);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float fadeY = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
          float fadeX = smoothstep(0.0, 0.45, vUv.x) * smoothstep(1.0, 0.55, vUv.x);
          gl_FragColor = vec4(uColor, fadeY * fadeX * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    });

    this.rainMesh = new T.Mesh(geo, this.rainMat);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false; // strictly off unless prof.hasRain === true
    this.rainMesh.name = 'rainStreakShader';
    this.scene.add(this.rainMesh);
  }

  update(biome, profile, clock, focusX, focusZ, dpr = 1.0, reduced = false, qualityMode = 'auto') {
    const isRain = !!(profile && profile.hasRain);
    const activeDpr = Math.min(2.0, dpr || 1.0);

    // 1. Burst particles
    this.burstMat.uniforms.uTime.value = clock;
    this.burstMat.uniforms.uPixelRatio.value = activeDpr;

    // 2. Ambient weather GPU particles
    if (this.lastBiome !== biome && profile) {
      this.lastBiome = biome;
      const colAttr = this.weatherPoints.geometry.attributes.aColor;
      const arr = colAttr.array;
      const colors = profile.colors || [0xffffff];
      for (let i = 0; i < WEATHER_GPU_COUNT; i++) {
        const hex = colors[i % colors.length];
        arr[i * 3] = ((hex >> 16) & 255) / 255;
        arr[i * 3 + 1] = ((hex >> 8) & 255) / 255;
        arr[i * 3 + 2] = (hex & 255) / 255;
      }
      colAttr.needsUpdate = true;
      this.weatherMat.uniforms.uFallSpeed.value = profile.fallSpeed ?? -1.1;
      this.weatherMat.uniforms.uRiseFraction.value = profile.riseFraction ?? 0.35;
      this.weatherMat.uniforms.uSway.value = profile.sway ?? 1.5;
      this.weatherMat.uniforms.uOpacity.value = profile.opacity ?? 0.7;
    }
    this.weatherMat.uniforms.uTime.value = clock;
    this.weatherMat.uniforms.uFocus.value.set(focusX, focusZ);
    this.weatherMat.uniforms.uPixelRatio.value = activeDpr;
    const wCount = reduced || qualityMode === 'performance' ? 48 : qualityMode === 'high' ? WEATHER_GPU_COUNT : 110;
    this.weatherPoints.geometry.setDrawRange(0, wCount);

    // 3. Dedicated Rain Shader — STRICTLY active only if it rains
    this.rainMesh.visible = isRain && !reduced;
    if (this.rainMesh.visible) {
      this.rainMat.uniforms.uTime.value = clock;
      this.rainMat.uniforms.uFocus.value.set(focusX, focusZ);
      this.rainMat.uniforms.uOpacity.value = qualityMode === 'high' ? 0.42 : qualityMode === 'performance' ? 0.22 : 0.32;
      this.rainMesh.geometry.instanceCount = qualityMode === 'high' ? RAIN_STREAK_COUNT : qualityMode === 'performance' ? 60 : 120;
    }
  }

  dispose() {
    this.scene.remove(this.burstPoints, this.weatherPoints, this.rainMesh);
    this.burstPoints.geometry.dispose();
    this.burstMat.dispose();
    this.weatherPoints.geometry.dispose();
    this.weatherMat.dispose();
    this.rainMesh.geometry.dispose();
    this.rainMat.dispose();
  }
}
