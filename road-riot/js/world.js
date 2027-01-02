// Road Riot 3D - Procedural Highway, Cyber Billboards, Stunt Ramps & Speed Dash Panels
import * as THREE from 'three';
import { getTierConfig, createSurfaceMaterial, getAsphaltNormalMap, getSoftAlphaMap } from './perfConfig.js';

export const LIGHTING_PRESETS = {
  day: {
    sunPos: new THREE.Vector3(-45, 60, -90),
    sunColor: new THREE.Color(0xfff6ea),
    sunIntensity: 3.2,
    hemiSky: new THREE.Color(0x8cd6ff),
    hemiGround: new THREE.Color(0x18243b),
    hemiIntensity: 2.2,
    moonColor: new THREE.Color(0x4095ff),
    moonIntensity: 0.3,
    skyTop: new THREE.Color(0x061126),
    skyMid: new THREE.Color(0x28123a),
    skyBot: new THREE.Color(0x60b8ff),
    fogColor: new THREE.Color(0x122036),
    starsOpacity: 0.0,
    headlightsRequired: false
  },
  sunset: {
    sunPos: new THREE.Vector3(-75, 18, -120),
    sunColor: new THREE.Color(0xff6622),
    sunIntensity: 3.6,
    hemiSky: new THREE.Color(0xb04470),
    hemiGround: new THREE.Color(0x281008),
    hemiIntensity: 1.8,
    moonColor: new THREE.Color(0x5599ff),
    moonIntensity: 0.5,
    skyTop: new THREE.Color(0x120822),
    skyMid: new THREE.Color(0x882830),
    skyBot: new THREE.Color(0xff7722),
    fogColor: new THREE.Color(0x2c0f20),
    starsOpacity: 0.2,
    headlightsRequired: true
  },
  night: {
    sunPos: new THREE.Vector3(-45, -35, -90),
    sunColor: new THREE.Color(0x111c2e),
    sunIntensity: 0.4,
    hemiSky: new THREE.Color(0x08152e),
    hemiGround: new THREE.Color(0x02050e),
    hemiIntensity: 0.85,
    moonColor: new THREE.Color(0x4095ff),
    moonIntensity: 1.25,
    skyTop: new THREE.Color(0x02040a),
    skyMid: new THREE.Color(0x070e1c),
    skyBot: new THREE.Color(0x0c1e38),
    fogColor: new THREE.Color(0x050a14),
    starsOpacity: 1.0,
    headlightsRequired: true
  },
  dawn: {
    sunPos: new THREE.Vector3(60, 20, -100),
    sunColor: new THREE.Color(0xffa07a),
    sunIntensity: 2.6,
    hemiSky: new THREE.Color(0x8070aa),
    hemiGround: new THREE.Color(0x1c1420),
    hemiIntensity: 1.6,
    moonColor: new THREE.Color(0x4095ff),
    moonIntensity: 0.4,
    skyTop: new THREE.Color(0x080e22),
    skyMid: new THREE.Color(0x381a38),
    skyBot: new THREE.Color(0xffaa88),
    fogColor: new THREE.Color(0x18182a),
    starsOpacity: 0.1,
    headlightsRequired: false
  }
};

/**
 * ScreenDropletSystem: Screen-space camera lens / windshield water droplet refraction
 * and Arctic blizzard edge frost vignette. Zero per-frame heap allocations.
 */
export class ScreenDropletSystem {
  constructor(canvasElement = null, tierConfig = null) {
    this.canvas = canvasElement || (typeof document !== 'undefined' ? document.getElementById('weather-screen-fx') : null);
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.tierConfig = tierConfig || getTierConfig('high');
    this.dropletCount = 55; // Pool size kept at 55 for telemetry/test compatibility
    this.droplets = [];
    this.time = 0;
    this.frostAlpha = 0;
    this._wasActive = false;
    this._dropletSprite = null;

    // Pre-allocate 55 static droplets to guarantee 0 per-frame heap allocations
    for (let i = 0; i < this.dropletCount; i++) {
      this.droplets.push({
        x: Math.random() * 1280,
        y: Math.random() * 720,
        radius: 2.0 + Math.random() * 3.2,
        speedY: 75 + Math.random() * 180,
        length: 12 + Math.random() * 26,
        alpha: 0.35 + Math.random() * 0.45,
        wobblePhase: Math.random() * Math.PI * 2,
        wobbleFreq: 1.5 + Math.random() * 2.0
      });
    }

    // Pre-render ONE cached droplet sprite (eliminates 55 createRadialGradient() calls/frame!)
    if (typeof document !== 'undefined' && document.createElement) {
      const sc = document.createElement('canvas');
      sc.width = 32;
      sc.height = 32;
      const sctx = sc.getContext('2d');
      if (sctx) {
        const g = sctx.createRadialGradient(12, 12, 1, 16, 16, 15);
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(0.5, 'rgba(140,210,255,0.55)');
        g.addColorStop(1, 'rgba(40,90,140,0.0)');
        sctx.fillStyle = g;
        sctx.beginPath();
        sctx.arc(16, 16, 15, 0, Math.PI * 2);
        sctx.fill();
        this._dropletSprite = sc;
      }
    }

    if (typeof window !== 'undefined' && this.canvas) {
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }
  }

  setQualityTier(tierConfig) {
    this.tierConfig = tierConfig || getTierConfig('mid');
    if (this.canvas) {
      const enabled = Boolean(this.tierConfig.screenDroplets);
      this.canvas.style.display = enabled ? 'block' : 'none';
      if (!enabled && this.ctx) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this._wasActive = false;
      }
    }
  }

  resize() {
    if (!this.canvas) return;
    // Half-resolution 2D overlay cuts fill-rate by 4x on high-DPI displays
    this.canvas.width = Math.max(320, Math.floor((window.innerWidth || 1280) * 0.5));
    this.canvas.height = Math.max(180, Math.floor((window.innerHeight || 720) * 0.5));
  }

  update(dt, weatherType, roadSpeedKmh = 0) {
    this.time += dt;

    if (weatherType === 'rain') {
      this.frostAlpha = Math.max(0, this.frostAlpha - dt * 2.0);
    } else if (weatherType === 'snow') {
      const targetFrost = Math.min(0.65, 0.25 + (roadSpeedKmh / 240.0) * 0.4);
      this.frostAlpha += (targetFrost - this.frostAlpha) * Math.min(1, dt * 2.0);
    } else {
      this.frostAlpha = Math.max(0, this.frostAlpha - dt * 3.0);
    }

    if (!this.ctx || !this.canvas) return;
    if (!this.tierConfig || !this.tierConfig.screenDroplets) return;

    const active = (weatherType === 'rain' || (weatherType === 'snow' && this.frostAlpha > 0.01));
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (!active) {
      if (this._wasActive) {
        this.ctx.clearRect(0, 0, w, h);
        this._wasActive = false;
      }
      return;
    }
    this._wasActive = true;
    this.ctx.clearRect(0, 0, w, h);

    if (weatherType === 'rain') {
      const speedFactor = 1.0 + Math.min(2.5, roadSpeedKmh / 120.0);
      const drawCap = Math.min(this.dropletCount, this.tierConfig.screenDropletsCap || 20);
      this.ctx.strokeStyle = 'rgba(180, 230, 255, 0.22)';
      this.ctx.lineWidth = 1.5;

      for (let i = 0; i < drawCap; i++) {
        const d = this.droplets[i];
        d.y += d.speedY * dt * speedFactor;
        d.x += Math.sin(this.time * d.wobbleFreq + d.wobblePhase) * 0.35;

        this.ctx.beginPath();
        this.ctx.moveTo(d.x, d.y - d.length);
        this.ctx.lineTo(d.x, d.y);
        this.ctx.stroke();

        if (this._dropletSprite) {
          const r = d.radius * 1.4;
          this.ctx.drawImage(this._dropletSprite, d.x - r, d.y - r, r * 2, r * 2);
        }

        if (d.y > h + 20) {
          d.y = -10 - Math.random() * 20;
          d.x = Math.random() * w;
          d.radius = 1.8 + Math.random() * 2.4;
          d.speedY = 65 + Math.random() * 140;
        }
      }
    } else if (weatherType === 'snow' && this.frostAlpha > 0.01) {
      const frostGrad = this.ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.68);
      frostGrad.addColorStop(0, 'rgba(200, 235, 255, 0)');
      frostGrad.addColorStop(0.7, `rgba(215, 240, 255, ${this.frostAlpha * 0.28})`);
      frostGrad.addColorStop(1, `rgba(240, 250, 255, ${this.frostAlpha * 0.78})`);
      this.ctx.fillStyle = frostGrad;
      this.ctx.fillRect(0, 0, w, h);
    }
  }
}

/**
 * TireWaterSprayPlumeSystem: High-velocity atomized asphalt water spray plumes
 * trailing behind vehicle tires at speeds > 140 km/h.
 * Built with pre-allocated THREE.InstancedMesh to guarantee 0 per-frame allocations.
 */
export class TireWaterSprayPlumeSystem {
  constructor(scene) {
    this.scene = scene;
    this.maxInstances = 120; // 60 left rear, 60 right rear
    this.instances = [];
    this.spawnIndex = 0;
    this.sprayIntensity = 0;

    // Zero-allocation scratch objects
    this._dummyMatrix = new THREE.Matrix4();
    this._dummyPos = new THREE.Vector3();
    this._dummyScale = new THREE.Vector3();
    this._dummyQuat = new THREE.Quaternion();
    this._dummyColor = new THREE.Color();

    // Create particle sprite texture
    let sprayTex = null;
    if (typeof document !== 'undefined' && document.createElement) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d');
      const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      grad.addColorStop(0.35, 'rgba(180, 225, 255, 0.6)');
      grad.addColorStop(0.7, 'rgba(120, 190, 240, 0.2)');
      grad.addColorStop(1, 'rgba(100, 170, 230, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      sprayTex = new THREE.CanvasTexture(c);
    } else {
      sprayTex = new THREE.Texture();
    }

    const geo = new THREE.PlaneGeometry(0.85, 0.85);
    const mat = new THREE.MeshBasicMaterial({
      map: sprayTex,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });

    this.mesh = new THREE.InstancedMesh(geo, mat, this.maxInstances);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.visible = false;
    this.scene.add(this.mesh);

    // Pre-allocate instance state objects
    for (let i = 0; i < this.maxInstances; i++) {
      this.instances.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0.1,
        maxScale: 1.8,
        life: 0,
        maxLife: 0.45,
        alpha: 0
      });
      // Hide initially
      this._dummyMatrix.makeScale(0, 0, 0);
      this.mesh.setMatrixAt(i, this._dummyMatrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  update(dt, playerX = 0, playerZ = -8, speedKmh = 0, isWetRoad = false) {
    // Activate only above 140 km/h (speed > 15.55) on wet/rain roads
    if (isWetRoad && speedKmh > 140) {
      this.sprayIntensity = Math.min(1.0, Math.max(0.0, (speedKmh - 140) / 75.0));
    } else {
      this.sprayIntensity = Math.max(0, this.sprayIntensity - dt * 3.5);
    }

    if (this.sprayIntensity <= 0.001) {
      this.mesh.visible = false;
      return;
    }
    this.mesh.visible = true;

    // Spawn 2 new spray particles per frame (one for left tire, one for right tire)
    const tireOffsets = [-0.95, 0.95];
    tireOffsets.forEach(ox => {
      const p = this.instances[this.spawnIndex];
      p.active = true;
      p.x = playerX + ox + (Math.random() - 0.5) * 0.18;
      p.y = 0.12 + Math.random() * 0.15;
      p.z = playerZ + 2.15 + Math.random() * 0.2;
      p.vx = (ox < 0 ? -1 : 1) * (0.8 + Math.random() * 1.5);
      p.vy = 1.6 + Math.random() * 2.8;
      p.vz = 8.0 + Math.random() * 12.0; // Pushed backward with road slipstream
      p.scale = 0.25;
      p.maxScale = 1.4 + Math.random() * 1.2;
      p.life = 0.35 + Math.random() * 0.2;
      p.maxLife = p.life;
      this.spawnIndex = (this.spawnIndex + 1) % this.maxInstances;
    });

    // Update active instances and write directly into instanced matrix buffer
    for (let i = 0; i < this.maxInstances; i++) {
      const p = this.instances[i];
      if (!p.active) continue;

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummyMatrix.makeScale(0, 0, 0);
        this.mesh.setMatrixAt(i, this._dummyMatrix);
        continue;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const progress = 1.0 - (p.life / p.maxLife);
      const curScale = p.scale + (p.maxScale - p.scale) * progress;

      this._dummyPos.set(p.x, p.y, p.z);
      this._dummyScale.set(curScale, curScale, curScale);
      this._dummyMatrix.compose(this._dummyPos, this._dummyQuat, this._dummyScale);
      this.mesh.setMatrixAt(i, this._dummyMatrix);
    }

    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export class WorldManager {
  constructor(scene, renderer = null, quality = 'high') {
    this.scene = scene;
    this.renderer = renderer;
    this.tierConfig = getTierConfig(quality);
    this.segments = [];
    this.segmentLength = 15;
    this.segmentCount = this.tierConfig.segments ?? 30;
    this.roadWidth = 18;
    this.currentTheme = 'cyberpunk';

    // Interactive World Objects (Dash Panels & Jump Ramps)
    this.speedPanels = [];
    this.jumpRamps = [];

    // Billboards and props
    this.billboardTextures = [];

    // Weather & Sky
    this.skyMesh = null;
    this.sunMesh = null;
    this.hemiLight = null;
    this.dirLight = null;

    // Day/Night Diurnal Lighting Cycle
    this.lightingCycleDistance = 3600; // 3.6 km per complete day-sunset-night-dawn cycle
    this.cycleProgress = 0;
    this.currentLightingPhase = 'day';
    this.timeOfDay = 'day';
    this.headlightsRequired = false;
    this.baseSunIntensity = 3.2;
    this.baseHemiIntensity = 2.2;
    this.baseMoonIntensity = 0.85;

    // Subterranean Concrete Highway Tunnel System
    this.tunnelSegments = [];
    this.tunnelLights = [];
    this.isInsideTunnel = false;
    this.tunnelTransition = 0;

    // Day 11: Neo-Tokyo Biome Overhaul, Wet Asphalt, Monorail & Highway Infrastructures
    this.roadWetness = 0.0;
    this.targetWetness = 0.0;
    this.baseRoadRoughness = 0.86;
    this.wetRoadRoughness = 0.48;
    this.baseRoadMetalness = 0.05;
    this.wetRoadMetalness = 0.16;
    this.holographicBillboards = [];
    this.hologramGlitchTimer = 0.0;
    this.hologramScanlinePhase = 0.0;
    this.soundBarriers = [];
    this.gantries = [];
    this.monorailTrain = null;
    this.monorailSpeed = 34.0; // ~306 km/h overhead cruising speed
    this.monorailPylons = [];
    this.puddleNoiseTexture = null;

    // Day 12: Red Rock Canyon & Arctic Tundra Biome Overhaul, Black Ice & Cat's Eyes
    this.canyonCliffs = [];
    this.canyonArchways = [];
    this.dustDevils = [];
    this.tumbleweeds = [];
    this.blackIcePatches = [];
    this.roadReflectors = [];
    this.lastPlayerOnBlackIce = false;
    this.lastSurfaceFriction = 1.0;
    this.activeCatEyesCount = 0;

    // Scratch color objects for zero-allocation lighting lerp
    this._targetSunColor = new THREE.Color();
    this._targetHemiSky = new THREE.Color();
    this._targetHemiGround = new THREE.Color();
    this._targetSkyTop = new THREE.Color();
    this._targetSkyMid = new THREE.Color();
    this._targetSkyBot = new THREE.Color();
    this._targetFogColor = new THREE.Color();
    this._tunnelFogColor = new THREE.Color(0x120c08);
    this._biomeLocked = false;

    // Challenge Marker
    this.challengeDistance = null;
    this.challengeMarker = null;
    this.challengePassed = false;

    // Environmental Dynamic Weather Particles (Rain / Snow / Canyon Dust)
    this.weatherType = 'none';
    this.weatherParticleCount = this.tierConfig.snowCount ?? 800;
    this.weatherParticles = null;
    this.weatherPositions = null;
    this.weatherVelocities = null;
    this.pedestrians = [];
    this._sharedPedGeos = null;
    this._sharedPedMats = null;
    this.catEyeInstanced = null;
    this.catEyeData = [];

    this.initLighting();
    this.initSky();
    if (this.renderer && this.tierConfig.pmrem) {
      this.initEnvironmentMap(this.renderer);
    }
    this.initBillboardCanvases();
    this.initHighwayMaterials();
    this.initWeatherParticles();
    this.screenDroplets = new ScreenDropletSystem(null, this.tierConfig);
    this.tireSpray = new TireWaterSprayPlumeSystem(this.scene);
    this.tireSpray.activeCap = this.tierConfig.tireSprayCap ?? 120;
    if (this.tireSpray.mesh) this.tireSpray.mesh.visible = Boolean(this.tierConfig.tireSpray);
    if (this.tierConfig.monorail) this.initMonorailTrain();
    if (this.tierConfig.dustDevils) this.initDynamicDustDevils();
    if (this.tierConfig.tumbleweeds) this.initBlowingTumbleweeds();
    this.buildInitialHighway();
  }

  initHighwayMaterials() {
    this._rainShaderUniforms = {
      uRainMix: { value: 0.0 },
      uTime: { value: 0.0 }
    };
    const mkMat = (opts) => createSurfaceMaterial(THREE, this.tierConfig, opts);
    this.concreteBeamMat = mkMat({ color: 0x161e2b, roughness: 0.85, metalness: 0.25 });
    this.maglevRailMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    this.soundBarrierPostMat = mkMat({ color: 0x334155, metalness: 0.75, roughness: 0.3 });
    this.soundBarrierPanelMat = mkMat({
      color: 0x0e3b4a,
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
      opacity: 0.55
    });
    this.gantryTrussMat = mkMat({ color: 0x1e293b, metalness: 0.8, roughness: 0.35 });
    this.hologramAuraMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });

    // Day 12 Materials
    this.canyonRockMat = mkMat({ color: 0xc4542d, roughness: 0.88, metalness: 0.10 });
    this.canyonArchMat = mkMat({ color: 0xdb6235, roughness: 0.82, metalness: 0.12 });
    this.tumbleweedMat = mkMat({ color: 0x9e784f, roughness: 0.95, metalness: 0.05 });
    this.dustDevilMat = new THREE.MeshBasicMaterial({
      color: 0xdf9c68,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.blackIceMat = mkMat({
      color: 0x08121c,
      roughness: 0.04,
      metalness: 0.88,
      transparent: true,
      opacity: 0.85
    });
    this.catEyeStudMat = mkMat({ color: 0x334155, metalness: 0.85, roughness: 0.35 });
    this.catEyeLensMat = this.tierConfig.id === 'high'
      ? new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xffe066,
          emissiveIntensity: 0.2,
          roughness: 0.1,
          metalness: 0.9
        })
      : new THREE.MeshBasicMaterial({ color: 0xffe066 });

    if (typeof document === 'undefined' || !document.createElement) {
      this.roadMaterial = new THREE.MeshStandardMaterial({ color: 0x111722, roughness: this.baseRoadRoughness, metalness: this.baseRoadMetalness });
      this.curbMat = new THREE.MeshStandardMaterial({ color: 0x1e2838, roughness: 0.6, metalness: 0.2 });
      this.walkMat = new THREE.MeshStandardMaterial({ color: 0x0c121e, roughness: 0.8, metalness: 0.15 });
      this.buildingMaterials = [
        new THREE.MeshStandardMaterial({ color: 0x0a101d, roughness: 0.35, metalness: 0.65 }),
        new THREE.MeshStandardMaterial({ color: 0x0f1523, roughness: 0.35, metalness: 0.65 })
      ];
      this.tunnelWallMat = new THREE.MeshStandardMaterial({ color: 0x121822, roughness: 0.85, metalness: 0.2 });
      this.tunnelRoofMat = new THREE.MeshStandardMaterial({ color: 0x0e131c, roughness: 0.90, metalness: 0.15 });
      this.tunnelPortalMat = new THREE.MeshStandardMaterial({ color: 0x222a36, roughness: 0.70, metalness: 0.4 });
      return;
    }

    // Procedural Sandstone Sedimentary Strata Texture (256x256 compact)
    const sc = document.createElement('canvas');
    sc.width = 256;
    sc.height = 256;
    const sctx = sc.getContext('2d');
    const strataColors = ['#9e3c1b', '#c4542d', '#b04523', '#d96e43', '#823015', '#e08358', '#6b250e'];
    let sy = 0;
    while (sy < 256) {
      const sh = 6 + Math.floor(Math.random() * 14);
      sctx.fillStyle = strataColors[Math.floor(Math.random() * strataColors.length)];
      sctx.fillRect(0, sy, 256, sh);
      sy += sh;
    }
    this.sandstoneTexture = new THREE.CanvasTexture(sc);
    this.sandstoneTexture.wrapS = THREE.RepeatWrapping;
    this.sandstoneTexture.wrapT = THREE.RepeatWrapping;
    this.canyonRockMat.map = this.sandstoneTexture;
    this.canyonArchMat.map = this.sandstoneTexture;

    this.tunnelWallMat = mkMat({ color: 0x121822, roughness: 0.85, metalness: 0.2 });
    this.tunnelRoofMat = mkMat({ color: 0x0e131c, roughness: 0.90, metalness: 0.15 });
    this.tunnelPortalMat = mkMat({ color: 0x222a36, roughness: 0.70, metalness: 0.4 });

    // Skip puddleNoiseTexture allocation on Potato
    if (this.tierConfig.id !== 'potato') {
      const pc = document.createElement('canvas');
      pc.width = 256;
      pc.height = 128;
      const pctx = pc.getContext('2d');
      pctx.fillStyle = '#111722';
      pctx.fillRect(0, 0, 256, 128);
      pctx.fillStyle = 'rgba(0, 229, 255, 0.12)';
      for (let p = 0; p < 12; p++) {
        const px = ((p * 43 + 19) % 240) + 8;
        const py = ((p * 27 + 13) % 110) + 8;
        const pr = 8 + (p % 4) * 5;
        pctx.beginPath();
        pctx.ellipse(px, py, pr * 1.6, pr, 0, 0, Math.PI * 2);
        pctx.fill();
      }
      this.puddleNoiseTexture = new THREE.CanvasTexture(pc);
      this.puddleNoiseTexture.wrapS = THREE.RepeatWrapping;
      this.puddleNoiseTexture.wrapT = THREE.RepeatWrapping;
    }

    // Highway Surface Texture (512x256 compact, NO shadowBlur on Potato, clamped anisotropy)
    const rc = document.createElement('canvas');
    rc.width = 512;
    rc.height = 256;
    const rctx = rc.getContext('2d');
    rctx.fillStyle = '#111722';
    rctx.fillRect(0, 0, 512, 256);

    const speckles = this.tierConfig.id === 'potato' ? 350 : 900;
    rctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (let i = 0; i < speckles; i++) {
      rctx.fillRect(Math.random() * 512, Math.random() * 256, 2, 2);
    }

    const dashX1 = Math.round((7.5 / 21) * 512);
    const dashX2 = Math.round((13.5 / 21) * 512);
    // Subtle shoulder vignette baked once (0 extra draw calls!) for stronger speed & depth contrast
    const shoulderGrad = rctx.createLinearGradient(0, 0, 512, 0);
    shoulderGrad.addColorStop(0, 'rgba(255, 42, 133, 0.22)');
    shoulderGrad.addColorStop(0.14, 'rgba(0, 0, 0, 0)');
    shoulderGrad.addColorStop(0.5, 'rgba(0, 217, 255, 0.04)');
    shoulderGrad.addColorStop(0.86, 'rgba(0, 0, 0, 0)');
    shoulderGrad.addColorStop(1, 'rgba(0, 217, 255, 0.22)');
    rctx.fillStyle = shoulderGrad;
    rctx.fillRect(0, 0, 512, 256);

    // Subtle crisp glow border via layered rect (no expensive shadowBlur)
    rctx.fillStyle = 'rgba(0, 240, 255, 0.26)';
    [dashX1, dashX2].forEach(dx => {
      rctx.fillRect(dx - 6, 22, 12, 76);
      rctx.fillRect(dx - 6, 152, 12, 76);
    });
    rctx.fillStyle = '#00e5ff';
    [dashX1, dashX2].forEach(dx => {
      rctx.fillRect(dx - 3, 25, 6, 70);
      rctx.fillRect(dx - 3, 155, 6, 70);
    });

    rctx.fillStyle = 'rgba(255, 42, 133, 0.35)';
    rctx.fillRect(2, 0, 12, 256);
    rctx.fillStyle = '#ff2a85';
    rctx.fillRect(5, 0, 4, 256);
    rctx.fillStyle = 'rgba(0, 217, 255, 0.35)';
    rctx.fillRect(498, 0, 12, 256);
    rctx.fillStyle = '#00d9ff';
    rctx.fillRect(503, 0, 4, 256);

    this.roadTexture = new THREE.CanvasTexture(rc);
    this.roadTexture.wrapS = THREE.ClampToEdgeWrapping;
    this.roadTexture.wrapT = THREE.RepeatWrapping;
    this.roadTexture.colorSpace = THREE.SRGBColorSpace;
    this.roadTexture.anisotropy = this.tierConfig.anisotropy || 1;
    this.roadTexture.generateMipmaps = true;
    this.roadTexture.minFilter = THREE.LinearMipmapLinearFilter;
    this.roadTexture.magFilter = THREE.LinearFilter;

    this.roadMaterial = mkMat({
      map: this.roadTexture,
      normalMap: getAsphaltNormalMap(THREE),
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: this.baseRoadRoughness,
      metalness: this.baseRoadMetalness
    });

    // Rain-Only GLSL Puddle & Ripple Shader (strictly gated on uRainMix > 0.01 when weatherType === 'rain'!)
    this._rainShaderUniforms = {
      uRainMix: { value: 0.0 },
      uTime: { value: 0.0 }
    };
    if (this.tierConfig.id !== 'potato' && this.roadMaterial) {
      const rainUniforms = this._rainShaderUniforms;
      this.roadMaterial.onBeforeCompile = (shader) => {
        shader.uniforms.uRainMix = rainUniforms.uRainMix;
        shader.uniforms.uTime = rainUniforms.uTime;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vRainWorldPos;`
        );
        shader.vertexShader = shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>\nvRainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <common>',
          `#include <common>\nuniform float uRainMix;\nuniform float uTime;\nvarying vec3 vRainWorldPos;`
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           if (uRainMix > 0.01) {
             vec2 rp = vRainWorldPos.xz * 0.42;
             vec2 cell = fract(rp) - 0.5;
             float seed = fract(sin(dot(floor(rp), vec2(12.9898, 78.233))) * 43758.5453);
             float phase = fract(uTime * 1.6 + seed);
             float ring = smoothstep(0.06, 0.0, abs(length(cell) - phase * 0.42)) * (1.0 - phase);
             float puddle = smoothstep(0.35, 0.75, sin(vRainWorldPos.x * 0.45) * cos(vRainWorldPos.z * 0.18) * 0.5 + 0.5);
             roughnessFactor = mix(roughnessFactor, 0.14, uRainMix * puddle * 0.75);
             roughnessFactor = clamp(roughnessFactor - ring * uRainMix * 0.25, 0.08, 0.96);
           }`
        );
      };
    }

    // Cached soft alpha map for skids & landing strips
    this.softAlphaMap = getSoftAlphaMap(THREE);

    this.curbMat = mkMat({ color: 0x1e2838, roughness: 0.6, metalness: 0.2 });
    this.walkMat = mkMat({ color: 0x0c121e, roughness: 0.8, metalness: 0.15 });

    // Skyscraper Facade Textures (256x256, clamped anisotropy)
    const makeFacade = (bg, beam, winA, winB, mod) => {
      const f = document.createElement('canvas');
      f.width = 256;
      f.height = 256;
      const fx = f.getContext('2d');
      fx.fillStyle = bg;
      fx.fillRect(0, 0, 256, 256);
      fx.fillStyle = beam;
      for (let x = 0; x < 256; x += 16) fx.fillRect(x, 0, 2, 256);
      for (let y = 8; y < 256; y += 16) {
        for (let x = 3; x < 256; x += 16) {
          if ((x + y) % mod !== 0) {
            fx.fillStyle = (x * 3 + y) % 7 === 0 ? winA : winB;
            fx.fillRect(x, y, 10, 8);
          }
        }
      }
      const tex = new THREE.CanvasTexture(f);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = this.tierConfig.anisotropy || 1;
      return tex;
    };

    const texA = makeFacade('#0a1222', '#17233a', '#67e8f9', '#0ea5e9', 4);
    const texB = makeFacade('#121420', '#21263a', '#fde047', '#f59e0b', 4);
    this.buildingMaterials = [
      mkMat({ map: texA, roughness: 0.45, metalness: 0.25, emissive: 0x0b2540, emissiveIntensity: 0.55 }),
      mkMat({ map: texB, roughness: 0.45, metalness: 0.25, emissive: 0x261a08, emissiveIntensity: 0.5 })
    ];
  }

  initWeatherParticles() {
    // 1. GPU Vertex-Shader Rain Streaks (0 CPU loop per frame!)
    this.rainDropCount = this.tierConfig.rainCount ?? 450;
    const rainVerts = new Float32Array(this.rainDropCount * 6);
    const rainSeeds = new Float32Array(this.rainDropCount * 2);
    const rainEnds = new Float32Array(this.rainDropCount * 2);

    for (let i = 0; i < this.rainDropCount; i++) {
      const x = (Math.random() - 0.5) * 60;
      const y = Math.random() * 28;
      const z = (Math.random() - 0.5) * 90;
      rainVerts[i * 6] = x; rainVerts[i * 6 + 1] = y; rainVerts[i * 6 + 2] = z;
      rainVerts[i * 6 + 3] = x; rainVerts[i * 6 + 4] = y; rainVerts[i * 6 + 5] = z;
      const s = 0.75 + Math.random() * 0.55;
      rainSeeds[i * 2] = s; rainSeeds[i * 2 + 1] = s;
      rainEnds[i * 2] = 0.0; rainEnds[i * 2 + 1] = 1.0;
    }

    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainVerts, 3));
    rainGeo.setAttribute('aSeed', new THREE.BufferAttribute(rainSeeds, 1));
    rainGeo.setAttribute('aEnd', new THREE.BufferAttribute(rainEnds, 1));

    this._gpuWeatherUniforms = {
      uTime: { value: 0.0 },
      uTravelZ: { value: 0.0 },
      uStretch: { value: 1.4 }
    };

    this.rainMat = new THREE.ShaderMaterial({
      uniforms: this._gpuWeatherUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float aSeed;
        attribute float aEnd;
        uniform float uTime;
        uniform float uTravelZ;
        uniform float uStretch;
        void main() {
          vec3 p = position;
          p.y = mod(p.y - uTime * 54.0 * aSeed, 28.0);
          p.z = mod(p.z + uTravelZ * aSeed + 45.0, 90.0) - 55.0;
          if (aEnd > 0.5) {
            p.y += 1.75 * uStretch;
            p.z -= 0.42 * uStretch;
            p.x += 0.08;
          }
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        void main() {
          gl_FragColor = vec4(0.49, 0.89, 1.0, 0.65);
        }
      `
    });
    this.rainMesh = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    this.scene.add(this.rainMesh);

    // 2. GPU Vertex-Shader Snow Particles for Arctic Frostway (0 CPU loop!)
    const snowGeo = new THREE.BufferGeometry();
    const snowVerts = new Float32Array(this.weatherParticleCount * 3);
    const snowSeeds = new Float32Array(this.weatherParticleCount);
    for (let i = 0; i < this.weatherParticleCount; i++) {
      snowVerts[i * 3] = (Math.random() - 0.5) * 56;
      snowVerts[i * 3 + 1] = Math.random() * 26;
      snowVerts[i * 3 + 2] = (Math.random() - 0.5) * 86;
      snowSeeds[i] = 0.65 + Math.random() * 0.7;
    }
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowVerts, 3));
    snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(snowSeeds, 1));

    this.weatherMat = new THREE.ShaderMaterial({
      uniforms: this._gpuWeatherUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float aSeed;
        uniform float uTime;
        uniform float uTravelZ;
        void main() {
          vec3 p = position;
          p.x = mod(p.x - uTime * 4.5 * aSeed + sin(uTime * 1.4 + aSeed * 6.0) * 1.6 + 28.0, 56.0) - 28.0;
          p.y = mod(p.y - uTime * 8.0 * aSeed, 26.0);
          p.z = mod(p.z + uTravelZ + 43.0, 86.0) - 52.0;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(240.0 / max(1.0, -mv.z), 2.0, 9.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float a = smoothstep(0.5, 0.08, length(d));
          if (a < 0.02) discard;
          gl_FragColor = vec4(0.91, 0.96, 1.0, a * 0.72);
        }
      `
    });
    this.weatherParticles = new THREE.Points(snowGeo, this.weatherMat);
    this.weatherParticles.frustumCulled = false;
    this.weatherParticles.visible = false;
    this.scene.add(this.weatherParticles);
  }

  setWeatherType(type) {
    this.weatherType = type;
    if (type === 'rain') {
      if (this.rainMesh) this.rainMesh.visible = true;
      if (this.weatherParticles) this.weatherParticles.visible = false;
    } else if (type === 'snow') {
      if (this.rainMesh) this.rainMesh.visible = false;
      if (this.weatherParticles) {
        this.weatherParticles.visible = true;
      }
    } else {
      if (this.rainMesh) this.rainMesh.visible = false;
      if (this.weatherParticles) this.weatherParticles.visible = false;
    }
  }

  setQualityTier(quality) {
    const nextTier = getTierConfig(quality);
    const prevCount = this.segmentCount;
    this.tierConfig = nextTier;
    if (this.screenDroplets && this.screenDroplets.setQualityTier) {
      this.screenDroplets.setQualityTier(this.tierConfig);
    }
    if (this.tireSpray) {
      this.tireSpray.activeCap = this.tierConfig.tireSprayCap ?? 120;
      if (this.tireSpray.mesh) this.tireSpray.mesh.visible = Boolean(this.tierConfig.tireSpray);
    }
    if (this.dirLight) {
      this.dirLight.castShadow = Boolean(this.tierConfig.shadowMap);
    }
    if (!this.tierConfig.planarReflections && this.planarReflectionMesh) {
      this.planarReflectionMesh.visible = false;
    }
    if (this.roadTexture) {
      this.roadTexture.anisotropy = this.tierConfig.anisotropy || 1;
    }
    this._syncSkyToCameraFar();
    const targetSegs = this.tierConfig.segments ?? 20;
    if (targetSegs !== prevCount) {
      this.segments.forEach(s => this.scene.remove(s));
      this.tunnelLights.forEach(l => this.scene.remove(l));
      this.segmentCount = targetSegs;
      this.buildInitialHighway();
      this.setBiome(this.currentTheme || 'midnight');
    }
  }

  initLighting() {
    this.hemiLight = new THREE.HemisphereLight(0x8cd6ff, 0x0c1424, 2.2);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffb566, 3.2);
    this.dirLight.position.set(-45, 60, -90);
    this.dirLight.castShadow = Boolean(this.tierConfig.shadowMap);
    if (this.tierConfig.shadowMap) {
      const shSize = this.tierConfig.shadowMapSize || 512;
      this.dirLight.shadow.mapSize.set(shSize, shSize);
      this.dirLight.shadow.camera.near = 5;
      this.dirLight.shadow.camera.far = 180;
      this.dirLight.shadow.camera.left = -22;
      this.dirLight.shadow.camera.right = 22;
      this.dirLight.shadow.camera.top = 22;
      this.dirLight.shadow.camera.bottom = -22;
      this.dirLight.shadow.bias = -0.0004;
      this.dirLight.shadow.normalBias = 0.025;
      this.dirLight.shadow.radius = 2.0;
    }
    this.scene.add(this.dirLight);

    // Fold ambient moonlight into hemisphere light on Potato & Mid (keeps scene at exactly 2 lights!)
    this.ambientMoon = null;
    if (this.tierConfig.allowLights) {
      this.ambientMoon = new THREE.DirectionalLight(0x4095ff, 0.85);
      this.ambientMoon.position.set(45, 30, 45);
      this.scene.add(this.ambientMoon);
    }
  }

  initEnvironmentMap(renderer, horizonHex = 0xd94b76, topHex = 0x061126) {
    if (!renderer || !this.tierConfig?.pmrem) return;
    let pmrem = null;
    const tempGeos = [];
    const tempMats = [];
    try {
      pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();

      const envScene = new THREE.Scene();
      const skyGeo = new THREE.SphereGeometry(120, 32, 16);
      const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: {
          topColor: { value: new THREE.Color(topHex) },
          horizonColor: { value: new THREE.Color(horizonHex) },
          groundColor: { value: new THREE.Color(0x040812) }
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
            gl_Position = projectionMatrix * viewMatrix * vec4(vWorldPos, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 topColor;
          uniform vec3 horizonColor;
          uniform vec3 groundColor;
          varying vec3 vWorldPos;
          void main() {
            float h = normalize(vWorldPos).y;
            vec3 col = h > 0.0 ? mix(horizonColor, topColor, pow(h, 0.55)) : mix(horizonColor, groundColor, pow(-h, 0.55));
            gl_FragColor = vec4(col, 1.0);
          }
        `
      });
      tempGeos.push(skyGeo);
      tempMats.push(skyMat);
      envScene.add(new THREE.Mesh(skyGeo, skyMat));

      // Specular High-Luminance Neon Billboard Accents
      const neonBillboards = [
        { c: 0x00f0ff, p: [-40, 22, -60] },
        { c: 0xff2a85, p: [40, 22, -60] },
        { c: 0xffea00, p: [0, 38, 45] }
      ];
      const nbGeo = new THREE.BoxGeometry(26, 10, 2);
      tempGeos.push(nbGeo);
      neonBillboards.forEach(nb => {
        const nbMat = new THREE.MeshBasicMaterial({ color: nb.c });
        tempMats.push(nbMat);
        const mesh = new THREE.Mesh(nbGeo, nbMat);
        mesh.position.set(...nb.p);
        envScene.add(mesh);
      });

      if (this.scene.environment && typeof this.scene.environment.dispose === 'function') {
        this.scene.environment.dispose();
        this.scene.environment = null;
      }
      const envMap = pmrem.fromScene(envScene).texture;
      this.scene.environment = envMap;
    } catch (e) {
      console.warn('Environment map generation failed:', e);
    } finally {
      for (let i = 0; i < tempGeos.length; i++) tempGeos[i].dispose();
      for (let i = 0; i < tempMats.length; i++) tempMats[i].dispose();
      if (pmrem) pmrem.dispose();
    }
  }

  _syncSkyToCameraFar() {
    const camFar = this.tierConfig?.cameraFar || 300;
    const baseR = 220;
    const targetSkyR = Math.max(120, Math.floor(camFar * 0.82));
    if (this.skyMesh) {
      const s = targetSkyR / baseR;
      this.skyMesh.scale.setScalar(s);
    }
    if (this.sunMesh) {
      const sunZ = -Math.floor(camFar * 0.72);
      const sunScale = Math.max(0.65, targetSkyR / baseR);
      this.sunMesh.position.set(-Math.floor(camFar * 0.14), Math.floor(camFar * 0.16), sunZ);
      this.sunMesh.scale.setScalar(sunScale);
    }
    if (this.stars) {
      const starS = Math.max(0.55, (camFar * 0.74) / 240);
      this.stars.scale.setScalar(starS);
    }
  }

  initSky() {
    const skyGeo = new THREE.SphereGeometry(220, this.tierConfig.id === 'potato' ? 14 : 18, this.tierConfig.id === 'potato' ? 10 : 12);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x060f28) },
        midColor: { value: new THREE.Color(0x3a1452) },
        botColor: { value: new THREE.Color(0xff4f8b) },
        offset: { value: 0.12 }
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 botColor;
        uniform float offset;
        varying vec3 vWorldPosition;
        void main() {
          float h = clamp(normalize(vWorldPosition).y + offset, 0.0, 1.0);
          vec3 col = mix(botColor, midColor, smoothstep(0.0, 0.34, h));
          col = mix(col, topColor, smoothstep(0.30, 0.86, h));
          // Crisp synthwave horizon glow band (0 extra draw calls)
          float glow = pow(1.0 - smoothstep(0.0, 0.18, h), 2.4);
          col += botColor * glow * 0.42;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyMesh.frustumCulled = false;
    this.scene.add(this.skyMesh);

    // Synthwave Horizontal-Striped Retro Sun Disc (F2 — single CanvasTexture, 1 draw call)
    let sunTex = null;
    if (typeof document !== 'undefined' && document.createElement) {
      const sc = document.createElement('canvas');
      sc.width = 128;
      sc.height = 128;
      const sctx = sc.getContext('2d');
      const sg = sctx.createLinearGradient(0, 0, 0, 128);
      sg.addColorStop(0.0, '#fff4a3');
      sg.addColorStop(0.45, '#ffaa22');
      sg.addColorStop(1.0, '#ff2a85');
      sctx.fillStyle = sg;
      sctx.fillRect(0, 0, 128, 128);
      // Cutout retro scanline bands across lower half
      sctx.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 6; i++) {
        const y = 72 + i * 9;
        const h = 2 + i * 0.8;
        sctx.fillRect(0, y, 128, h);
      }
      sunTex = new THREE.CanvasTexture(sc);
      sunTex.colorSpace = THREE.SRGBColorSpace;
    }
    const sunGeo = new THREE.CircleGeometry(18, 24);
    const sunMat = new THREE.MeshBasicMaterial({
      map: sunTex || undefined,
      color: sunTex ? 0xffffff : 0xffaa33,
      transparent: true,
      depthWrite: false,
      fog: false
    });
    this.sunMesh = new THREE.Mesh(sunGeo, sunMat);
    this.sunMesh.frustumCulled = false;
    this.scene.add(this.sunMesh);
    this._syncSkyToCameraFar();

    // Stars particle field with smooth circular pinpoint texture (eliminates square pixel boxes)
    let starTex = null;
    if (typeof document !== 'undefined' && document.createElement) {
      const starCanvas = document.createElement('canvas');
      starCanvas.width = 32;
      starCanvas.height = 32;
      const sctx = starCanvas.getContext('2d');
      const sGrad = sctx.createRadialGradient(16, 16, 0, 16, 16, 16);
      sGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      sGrad.addColorStop(0.3, 'rgba(180, 230, 255, 0.8)');
      sGrad.addColorStop(1, 'rgba(180, 230, 255, 0)');
      sctx.fillStyle = sGrad;
      sctx.fillRect(0, 0, 32, 32);
      starTex = new THREE.CanvasTexture(starCanvas);
    } else {
      starTex = new THREE.Texture();
    }

    const starGeo = new THREE.BufferGeometry();
    const starCount = this.tierConfig.id === 'potato' ? 80 : (this.tierConfig.id === 'mid' ? 180 : 350);
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.9);
      const r = 240;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = Math.max(20, r * Math.cos(phi));
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      map: starTex,
      color: 0x99ddff,
      size: 1.2,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.stars = new THREE.Points(starGeo, starMat);
    this.scene.add(this.stars);
  }

  initBillboardCanvases() {
    if (typeof document === 'undefined' || !document.createElement) {
      this.billboardTextures = [new THREE.Texture()];
      this.gantryTexture = new THREE.Texture();
      return;
    }

    const ads = [
      {
        header: 'NEO-TOKYO // 新宿',
        sub: 'MIDNIGHT EXPRESSWAY',
        tag: 'VALIXIS AUTONOMOUS AI',
        bg: '#040b17',
        accent: '#00e5ff',
        glow: '#00aacc'
      },
      {
        header: 'CYBER DYNAMICS',
        sub: 'HYPER-DRIVE NITRO // 電脳',
        tag: '750 KW TURBINE HYBRID',
        bg: '#180412',
        accent: '#ff007f',
        glow: '#cc0066'
      },
      {
        header: 'SOUL EMBER // 魂の炎',
        sub: 'SURVIVORS ROGUELIKE',
        tag: 'PLAY FREE NOW • 8 HEROES',
        bg: '#200a05',
        accent: '#ff6a00',
        glow: '#ff4400'
      },
      {
        header: 'DEAD SIGNAL // 孤立',
        sub: 'ZOMBIE SURVIVAL FPS',
        tag: 'HOLD THE RELAY STATION',
        bg: '#08180c',
        accent: '#9dff4d',
        glow: '#66cc22'
      },
      {
        header: 'KINETIC // 磁気浮上',
        sub: 'MAGLEV TRANSIT NETWORK',
        tag: 'NEO EXPRESS LINE 01',
        bg: '#161204',
        accent: '#ffea00',
        glow: '#cca000'
      }
    ];

    this.billboardTextures = ads.map(ad => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 256;
      const ctx = c.getContext('2d');

      const grad = ctx.createLinearGradient(0, 0, 512, 256);
      grad.addColorStop(0, ad.bg);
      grad.addColorStop(1, '#04060a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 256);

      ctx.strokeStyle = ad.accent;
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, 496, 240);

      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      for (let x = 20; x < 512; x += 30) {
        ctx.beginPath();
        ctx.moveTo(x, 15);
        ctx.lineTo(x, 240);
        ctx.stroke();
      }

      ctx.shadowColor = ad.glow;
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 44px "Orbitron", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ad.header, 256, 88);

      ctx.shadowBlur = 10;
      ctx.fillStyle = ad.accent;
      ctx.font = 'bold 22px "JetBrains Mono", monospace';
      ctx.fillText(ad.sub, 256, 138);

      ctx.shadowBlur = 6;
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(70, 172, 372, 46);
      ctx.strokeStyle = ad.accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(70, 172, 372, 46);

      ctx.fillStyle = '#f0f6fc';
      ctx.font = 'bold 16px "JetBrains Mono", monospace';
      ctx.fillText(ad.tag, 256, 202);

      const texture = new THREE.CanvasTexture(c);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = this.tierConfig.anisotropy || 1;
      return texture;
    });

    // Overhead Highway Gantry Electronic Signs
    const gc = document.createElement('canvas');
    gc.width = 1024;
    gc.height = 256;
    const gctx = gc.getContext('2d');
    gctx.fillStyle = '#050c18';
    gctx.fillRect(0, 0, 1024, 256);
    gctx.strokeStyle = '#00d9ff';
    gctx.lineWidth = 8;
    gctx.strokeRect(8, 8, 1008, 240);

    // Subtle LED matrix grid background
    gctx.fillStyle = 'rgba(0, 217, 255, 0.05)';
    for (let x = 16; x < 1008; x += 16) {
      for (let y = 16; y < 240; y += 16) {
        gctx.fillRect(x, y, 4, 4);
      }
    }

    gctx.fillStyle = '#00f0ff';
    gctx.font = 'bold 64px "Orbitron", sans-serif';
    gctx.textAlign = 'center';
    gctx.fillText('VALIXIS EXPRESSWAY', 512, 95);

    gctx.fillStyle = '#ffea00';
    gctx.font = 'bold 36px "JetBrains Mono", monospace';
    gctx.fillText('SPEED LIMIT 320 KM/H • ALL LANES OPEN', 512, 175);

    gctx.fillStyle = '#00ff88';
    gctx.font = 'bold 22px "JetBrains Mono", monospace';
    gctx.fillText('▲ LANE 1: CLEAR ▲   ▲ LANE 2: EXPRESS ▲   ▲ LANE 3: CLEAR ▲', 512, 222);

    this.gantryTexture = new THREE.CanvasTexture(gc);
    this.gantryTexture.colorSpace = THREE.SRGBColorSpace;
    this.gantryTexture.anisotropy = this.tierConfig.anisotropy || 1;
  }

  setBiome(biomeId = 'midnight') {
    this.currentTheme = biomeId;
    if (!this.skyMat) return;

    const isCanyon = (biomeId === 'canyon');
    const isArctic = (biomeId === 'arctic');

    // Toggle segment group visibility based on active biome
    for (const seg of this.segments) {
      if (seg.userData.canyonGroup) seg.userData.canyonGroup.visible = isCanyon;
      if (seg.userData.arcticGroup) seg.userData.arcticGroup.visible = isArctic;
      if (seg.userData.cityGroup) seg.userData.cityGroup.visible = !isCanyon;
    }
    if (this.dustDevils) {
      for (const dd of this.dustDevils) dd.visible = isCanyon;
    }
    if (this.tumbleweeds) {
      for (const tw of this.tumbleweeds) tw.visible = isCanyon;
    }

    // toggle instanced world meshes
    const showCity = !isCanyon;
    if (this._buildingInstanced) this._buildingInstanced.visible = showCity;
    if (this._buildingInstancedA) this._buildingInstancedA.visible = showCity;
    if (this._buildingInstancedB) this._buildingInstancedB.visible = showCity;
    if (this._poleInstanced) this._poleInstanced.visible = showCity;
    if (this._armInstanced) this._armInstanced.visible = showCity;
    if (this._lampInstanced) this._lampInstanced.visible = showCity;
    if (this._cliffInstanced) this._cliffInstanced.visible = isCanyon;
    if (this._flyingLightsMesh) this._flyingLightsMesh.visible = showCity;
    this._biomeLocked = true;
    if (this.terrainMesh && this.terrainMesh.material) {
      const groundHex = isCanyon ? 0x2b130b : (isArctic ? 0x162b40 : (biomeId === 'neotokyo' ? 0x060f1c : 0x080c18));
      this.terrainMesh.material.color.setHex(groundHex);
    }

    if (biomeId === 'canyon') {
      // Sunset Canyon: Amber twilight, rich gold sun, warm red sky (stars hidden in daytime twilight)
      this.skyMat.uniforms.topColor.value.setHex(0x2a0b2e);
      this.skyMat.uniforms.midColor.value.setHex(0xc8481a);
      this.skyMat.uniforms.botColor.value.setHex(0xffb340);
      if (this.dirLight) this.dirLight.color.setHex(0xffa048);
      if (this.hemiLight) this.hemiLight.color.setHex(0xffbb77);
      if (this.sunMesh) this.sunMesh.material.color.setHex(0xffe066);
      if (this.scene.fog) this.scene.fog.color.setHex(0x3a151c);
      if (this.stars) this.stars.visible = false;
      this.setWeatherType('none');
      this.targetWetness = 0.0;
      if (this.renderer && this.tierConfig.pmrem) this.initEnvironmentMap(this.renderer, 0xffaa33, 0x1a0826);
    } else if (biomeId === 'neotokyo') {
      // Neo-Tokyo Rain: Moody teal and violet skyline, rainy atmosphere
      this.skyMat.uniforms.topColor.value.setHex(0x040b1d);
      this.skyMat.uniforms.midColor.value.setHex(0x1f0d38);
      this.skyMat.uniforms.botColor.value.setHex(0x00d9ff);
      if (this.dirLight) this.dirLight.color.setHex(0x66b8ff);
      if (this.hemiLight) this.hemiLight.color.setHex(0x38e0ff);
      if (this.sunMesh) this.sunMesh.material.color.setHex(0x66f5ff);
      if (this.scene.fog) this.scene.fog.color.setHex(0x08182b);
      if (this.stars) this.stars.visible = false;
      this.setWeatherType('rain');
      this.targetWetness = 1.0;
      if (this.renderer && this.tierConfig.pmrem) this.initEnvironmentMap(this.renderer, 0x00d9ff, 0x020712);
    } else if (biomeId === 'arctic') {
      // Arctic Frostway: Polar ice horizon, pale frost sun, swirling blizzard
      this.skyMat.uniforms.topColor.value.setHex(0x06162a);
      this.skyMat.uniforms.midColor.value.setHex(0x1d476c);
      this.skyMat.uniforms.botColor.value.setHex(0x9ee8ff);
      if (this.dirLight) this.dirLight.color.setHex(0xc4ecff);
      if (this.hemiLight) this.hemiLight.color.setHex(0x88d4ff);
      if (this.sunMesh) this.sunMesh.material.color.setHex(0xe8f9ff);
      if (this.scene.fog) this.scene.fog.color.setHex(0x13304d);
      if (this.stars) this.stars.visible = false;
      this.setWeatherType('snow');
      this.targetWetness = 0.0;
      if (this.renderer && this.tierConfig.pmrem) this.initEnvironmentMap(this.renderer, 0x8ce2ff, 0x040e1c);
    } else {
      // Midnight Metropolis (Vibrant synthwave night sky with circular stars & retro sun)
      this.skyMat.uniforms.topColor.value.setHex(0x060f28);
      this.skyMat.uniforms.midColor.value.setHex(0x3a1452);
      this.skyMat.uniforms.botColor.value.setHex(0xff4f8b);
      if (this.dirLight) this.dirLight.color.setHex(0xffb56b);
      if (this.hemiLight) this.hemiLight.color.setHex(0x8ad6ff);
      if (this.sunMesh) this.sunMesh.material.color.setHex(0xffffff);
      if (this.scene.fog) this.scene.fog.color.setHex(0x12152a);
      if (this.stars) this.stars.visible = true;
      this.setWeatherType('none');
      this.targetWetness = 0.0;
      if (this.renderer && this.tierConfig.pmrem) this.initEnvironmentMap(this.renderer, 0xd94b76, 0x050c1e);
    }
  }

  buildInitialHighway() {
    if (this._worldInstancedMeshes && this._worldInstancedMeshes.length) {
      for (const m of this._worldInstancedMeshes) {
        this.scene.remove(m);
        if (m.geometry) m.geometry.dispose();
      }
    }
    this._worldInstancedMeshes = [];
    this._roadInstanced = null;
    this._buildingInstanced = null;
    this._buildingInstancedA = null;
    this._buildingInstancedB = null;
    this._cliffInstanced = null;
    this._poleInstanced = null;
    this._armInstanced = null;
    this._lampInstanced = null;
    this._instancedBuildings = [];
    this._instancedCliffs = [];
    this._instancedStreetLights = [];
    if (!this._instancedDummy) this._instancedDummy = new THREE.Object3D();

    this.segments = [];
    this.tunnelSegments = [];
    this.tunnelLights = [];
    this.soundBarriers = [];
    this.gantries = [];
    this.holographicBillboards = [];
    this.canyonCliffs = [];
    this.canyonArchways = [];
    this.blackIcePatches = [];
    this.roadReflectors = [];
    this.monorailPylons = [];
    this.pedestrians = [];
    this.jumpRamps = [];
    this.speedPanels = [];

    for (let i = 0; i < this.segmentCount; i++) {
      this.createSegment(i);
    }

    if (this.tierConfig.instancedWorld) {
      this._buildInstancedWorldMeshes();
    }

    // Continuous highway foundation, curbs & sidewalks (reduces 4*segmentCount draw calls -> 5 total!)
    if (!this.foundationGroup) {
      this.foundationGroup = new THREE.Group();
      const totalSpan = 1200;
      const centerZ = -450;

      // Continuous ground plane extending far under buildings & cliffs (eliminates floating skyline gap!)
      const terrainGeo = new THREE.PlaneGeometry(280, totalSpan);
      terrainGeo.rotateX(-Math.PI / 2);
      const terrainMat = new THREE.MeshBasicMaterial({ color: 0x080c18 });
      this.terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
      this.terrainMesh.position.set(0, -0.55, centerZ);
      this.foundationGroup.add(this.terrainMesh);

      const foundationGeo = new THREE.BoxGeometry(this.roadWidth + 4, 0.4, totalSpan);
      const foundationMat = createSurfaceMaterial(THREE, this.tierConfig, { color: 0x0c121e, roughness: 0.9 });
      this.foundation = new THREE.Mesh(foundationGeo, foundationMat);
      this.foundation.position.set(0, -0.4, centerZ);
      this.foundationGroup.add(this.foundation);

      [-this.roadWidth / 2, this.roadWidth / 2].forEach((x, side) => {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.35, totalSpan), this.curbMat);
        curb.position.set(x + (side === 0 ? -0.4 : 0.4), 0.05, centerZ);
        this.foundationGroup.add(curb);

        const walk = new THREE.Mesh(new THREE.BoxGeometry(7, 0.2, totalSpan), this.walkMat);
        walk.position.set(x + (side === 0 ? -4.3 : 4.3), -0.05, centerZ);
        this.foundationGroup.add(walk);
      });

      this.scene.add(this.foundationGroup);
    }
  }

  createSegment(index) {
    const group = new THREE.Group();
    group.position.z = -index * this.segmentLength;

    // Road Surface (Curbs & sidewalks are batched on foundationGroup; road segments instanced on Potato/Mid)
    if (!this.tierConfig.instancedWorld) {
      const roadGeo = new THREE.BoxGeometry(this.roadWidth, 0.3, this.segmentLength);
      const roadMesh = new THREE.Mesh(roadGeo, this.roadMaterial);
      roadMesh.position.y = -0.15;
      roadMesh.receiveShadow = Boolean(this.tierConfig.shadowMap);
      group.add(roadMesh);
    }

    // Cat's Eyes skipped on Potato (baked into road dashes); shared-mat lightweight studs on Mid/High
    if (this.tierConfig.catEyes) {
      this.createRoadReflectors(group, index);
    }

    const tunnelStart = Math.max(4, Math.floor(this.segmentCount * 0.6));
    const tunnelSpan = this.tierConfig.id === 'potato' ? 1 : 4;
    const isTunnel = (index >= tunnelStart && index < tunnelStart + tunnelSpan);
    if (isTunnel) {
      this.createTunnelSegment(group, index, index === tunnelStart, index === tunnelStart + tunnelSpan - 1);
    } else {
      // 1. City / Metropolis Scenery Group
      const cityGroup = new THREE.Group();
      cityGroup.name = `CityGroup_${index}`;
      cityGroup.visible = (this.currentTheme !== 'canyon');
      group.userData.cityGroup = cityGroup;

      const slEvery = this.tierConfig.streetLightEvery || 4;
      if (index % slEvery === 0) {
        this.createStreetLight(cityGroup, -10.2, 1, index);
        this.createStreetLight(cityGroup, 10.2, -1, index);
      }

      if (this.tierConfig.monorail) {
        this.createMonorailGuideway(cityGroup, index);
      }

      if (this.tierConfig.soundBarriers && (index % 4 === 1 || index % 4 === 2)) {
        this.createSoundBarriers(cityGroup, index);
      }

      const gEvery = this.tierConfig.gantryEvery || 10;
      if (index % gEvery === Math.min(5, gEvery - 1)) {
        this.createOverheadGantry(cityGroup, index);
      }

      const bEvery = this.tierConfig.billboardEvery || 5;
      if (index % bEvery === Math.min(2, bEvery - 1)) {
        const side = ((Math.floor(index / bEvery)) % 2 === 0) ? -1 : 1;
        this.createCyberBillboard(cityGroup, side * 15.5, Math.floor(index / bEvery) % this.billboardTextures.length);
      }

      const bldgEvery = this.tierConfig.buildingEvery || 1;
      if (index % bldgEvery === 0) {
        this.createRoadsideBuildings(cityGroup, index);
      }

      const pedCap = this.tierConfig.worldPedCap || 0;
      if (this.tierConfig.worldPeds && index % 4 === 1 && this.pedestrians.length < pedCap) {
        this.createSidewalkPedestrians(cityGroup, index);
      }

      if (this.tierConfig.skywalk && index % 14 === 7) {
        this.createPedestrianSkywalk(cityGroup, index);
      }
      group.add(cityGroup);

      // 2. Canyon Scenery Group
      const canyonGroup = new THREE.Group();
      canyonGroup.name = `CanyonGroup_${index}`;
      canyonGroup.visible = (this.currentTheme === 'canyon');
      group.userData.canyonGroup = canyonGroup;
      if (this.tierConfig.cliffDensity !== 'low' || index % 2 === 0) {
        this.createCanyonCliffs(canyonGroup, index);
      }
      if (index % 12 === 4) {
        this.createCanyonArchway(canyonGroup, index);
      }
      group.add(canyonGroup);

      // 3. Arctic Scenery Group (Black Ice Patches preserved for gameplay!)
      const arcticGroup = new THREE.Group();
      arcticGroup.name = `ArcticGroup_${index}`;
      arcticGroup.visible = (this.currentTheme === 'arctic');
      group.userData.arcticGroup = arcticGroup;
      if (index % 4 === 1 || (this.tierConfig.id !== 'potato' && index % 4 === 2)) {
        this.createBlackIcePatches(arcticGroup, index);
      }
      group.add(arcticGroup);
    }

    // Interactive Highway Objects:
    // Stunt Jump Ramp (every 11 segments, in one lane)
    if (index % 11 === 4 && !isTunnel) {
      const rampLane = [-6, 0, 6][(index * 2) % 3];
      this.createJumpRamp(group, rampLane);
    }

    // Highway Speed Booster Panel (every 7 segments, in one lane)
    if (index % 7 === 3 && !isTunnel) {
      const boostLane = [-6, 0, 6][(index * 3) % 3];
      this.createSpeedPanel(group, boostLane);
    }

    this.scene.add(group);
    this.segments.push(group);
  }

  createTunnelSegment(parent, index, isEntrance = false, isExit = false) {
    parent.userData.isTunnel = true;
    this.tunnelSegments.push(parent);

    // 1. Reinforced Concrete Side Vault Walls
    const wallGeo = new THREE.BoxGeometry(0.9, 5.8, this.segmentLength);
    const leftWall = new THREE.Mesh(wallGeo, this.tunnelWallMat);
    leftWall.position.set(-10.2, 2.75, 0);
    leftWall.receiveShadow = true;
    parent.add(leftWall);

    const rightWall = new THREE.Mesh(wallGeo, this.tunnelWallMat);
    rightWall.position.set(10.2, 2.75, 0);
    rightWall.receiveShadow = true;
    parent.add(rightWall);

    // 2. Concrete Ceiling Vault Slab & Angled Chamfers (merged into wide roof on Potato)
    const isPotato = this.tierConfig.id === 'potato';
    const roofGeo = new THREE.BoxGeometry(isPotato ? 20.4 : 16.0, 0.45, this.segmentLength);
    const castSh = Boolean(this.tierConfig.shadowMap);
    const roof = new THREE.Mesh(roofGeo, this.tunnelRoofMat);
    roof.position.set(0, 5.65, 0);
    roof.receiveShadow = castSh;
    parent.add(roof);

    if (!isPotato) {
      const chamferGeo = new THREE.BoxGeometry(4.2, 0.45, this.segmentLength);
      const leftChamfer = new THREE.Mesh(chamferGeo, this.tunnelRoofMat);
      leftChamfer.position.set(-8.8, 5.1, 0);
      leftChamfer.rotation.z = -0.38;
      leftChamfer.receiveShadow = castSh;
      parent.add(leftChamfer);

      const rightChamfer = new THREE.Mesh(chamferGeo, this.tunnelRoofMat);
      rightChamfer.position.set(8.8, 5.1, 0);
      rightChamfer.rotation.z = 0.38;
      rightChamfer.receiveShadow = castSh;
      parent.add(rightChamfer);
    }

    // 3. Structural Rib Beam (1 top beam on Potato, 1 arch on Mid, 3 arches on High)
    if (isPotato) {
      const topRib = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.5, 0.9), this.tunnelPortalMat);
      topRib.position.set(0, 5.4, 0);
      parent.add(topRib);
    } else {
      const ribZs = this.tierConfig.id === 'high' ? [-this.segmentLength / 2.2, 0, this.segmentLength / 2.2] : [0];
      ribZs.forEach(z => {
        const ribArch = new THREE.Group();
        ribArch.position.z = z;
        const topRib = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.5, 0.9), this.tunnelPortalMat);
        topRib.position.y = 5.4;
        ribArch.add(topRib);
        [-9.8, 9.8].forEach(x => {
          const sideRib = new THREE.Mesh(new THREE.BoxGeometry(0.7, 5.4, 0.9), this.tunnelPortalMat);
          sideRib.position.set(x, 2.7, 0);
          ribArch.add(sideRib);
        });
        parent.add(ribArch);
      });
    }

    // 4. Emissive Amber Sodium Luminaire + Side Wall Reflector Strips (0 extra dynamic lights!)
    const stripGeo = new THREE.BoxGeometry(0.18, 0.16, this.segmentLength);
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xffb833 });
    [-9.68, 9.68].forEach(x => {
      const wallStrip = new THREE.Mesh(stripGeo, stripMat);
      wallStrip.position.set(x, 2.2, 0);
      parent.add(wallStrip);
    });

    const luminaireGeo = new THREE.BoxGeometry(2.6, 0.20, 8.5);
    const luminaireMat = new THREE.MeshBasicMaterial({ color: 0xffcc55 });
    const luminaire = new THREE.Mesh(luminaireGeo, luminaireMat);
    luminaire.position.set(0, 5.4, 0);
    parent.add(luminaire);

    if (this.tierConfig.allowLights) {
      const sodiumLight = new THREE.PointLight(0xff9900, 3.8, 24);
      sodiumLight.position.set(0, 5.0, 0);
      parent.add(sodiumLight);
      this.tunnelLights.push(sodiumLight);
    }

    // 5. Monumental Portal Collar for Entrance & Exit
    if (isEntrance || isExit) {
      const portalZ = isEntrance ? -this.segmentLength / 2 : this.segmentLength / 2;
      const portalGroup = new THREE.Group();
      portalGroup.position.z = portalZ;

      const collarTop = new THREE.Mesh(new THREE.BoxGeometry(24.0, 1.8, 2.2), this.tunnelPortalMat);
      collarTop.position.y = 6.4;
      portalGroup.add(collarTop);

      [-11.2, 11.2].forEach(x => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6.4, 2.2), this.tunnelPortalMat);
        pillar.position.set(x, 3.2, 0);
        portalGroup.add(pillar);
      });

      const signMesh = new THREE.Mesh(
        new THREE.BoxGeometry(12.0, 0.8, 0.2),
        new THREE.MeshBasicMaterial({ color: 0xffb800 })
      );
      signMesh.position.set(0, 5.8, isEntrance ? -1.15 : 1.15);
      portalGroup.add(signMesh);

      parent.add(portalGroup);
    }
  }

  createJumpRamp(parent, lane) {
    const rampGroup = new THREE.Group();
    const w = 2.9;
    const l = 7.2;
    const hw = w / 2;
    const hl = l / 2;
    const h0 = 0.02; // Flush with asphalt at entrance (+Z)
    const h1 = 1.35; // Smooth elevated takeoff lip at (-Z)
    const segs = 4;
    const rampHeightAt = (t) => h0 + (h1 - h0) * (0.6 * t * t + 0.4 * t);

    // Smooth 4-segment quadratic launch ramp geometry (+Z entrance -> -Z takeoff lip)
    const positions = [];
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const z0 = hl - t0 * l;
      const z1 = hl - t1 * l;
      const y0 = rampHeightAt(t0);
      const y1 = rampHeightAt(t1);

      // Top incline deck segment
      positions.push(
        -hw, y0, z0,  hw, y0, z0,  hw, y1, z1,
        -hw, y0, z0,  hw, y1, z1, -hw, y1, z1
      );
      // Left wall
      positions.push(
        -hw, 0, z0, -hw, y0, z0, -hw, y1, z1,
        -hw, 0, z0, -hw, y1, z1, -hw, 0, z1
      );
      // Right wall
      positions.push(
        hw, 0, z0, hw, y1, z1, hw, y0, z0,
        hw, 0, z0, hw, 0, z1,  hw, y1, z1
      );
    }
    // Back vertical drop face at takeoff lip (-hl)
    positions.push(
      -hw, h1, -hl, hw, h1, -hl, hw, 0, -hl,
      -hw, h1, -hl, hw, 0, -hl, -hw, 0, -hl
    );
    // Bottom face flush on asphalt
    positions.push(
      -hw, 0, hl, hw, 0, hl, hw, 0, -hl,
      -hw, 0, hl, hw, 0, -hl, -hw, 0, -hl
    );

    const rampGeo = new THREE.BufferGeometry();
    rampGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    rampGeo.computeVertexNormals();

    const rampMat = createSurfaceMaterial(THREE, this.tierConfig, {
      color: 0x1b2434,
      roughness: 0.55,
      metalness: 0.35
    });
    const rampMesh = new THREE.Mesh(rampGeo, rampMat);
    const castSh = Boolean(this.tierConfig.shadowMap);
    rampMesh.castShadow = castSh;
    rampMesh.receiveShadow = castSh;
    rampGroup.add(rampMesh);

    // Tangent glowing runway chevrons along smooth curved deck
    const chevMat = new THREE.MeshBasicMaterial({ color: 0xffb800 });
    const lipMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    const chevTs = this.tierConfig.id === 'potato' ? [0.5] : [0.22, 0.5, 0.78];
    chevTs.forEach(t => {
      const zPos = hl - t * l;
      const yPos = rampHeightAt(t) + 0.03;
      const slope = ((h1 - h0) * (1.2 * t + 0.4)) / l;
      const chev = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.025, 0.34), chevMat);
      chev.position.set(0, yPos, zPos);
      chev.rotation.x = Math.atan(slope);
      rampGroup.add(chev);
    });

    // Crisp glowing cyan takeoff lip across -Z edge
    const lipMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.08, 0.18), lipMat);
    lipMesh.position.set(0, h1 + 0.03, -hl);
    rampGroup.add(lipMesh);

    // Tangent side skirt trim rails (flush with each slope segment)
    if (this.tierConfig.id !== 'potato') {
      const segLen = l / segs;
      for (let s = 0; s < segs; s++) {
        const t0 = s / segs;
        const t1 = (s + 1) / segs;
        const z0 = hl - t0 * l;
        const z1 = hl - t1 * l;
        const y0 = rampHeightAt(t0);
        const y1 = rampHeightAt(t1);
        const dy = y1 - y0;
        const angle = Math.atan2(dy, segLen);
        const hypot = Math.sqrt(segLen * segLen + dy * dy);
        [-hw - 0.05, hw + 0.05].forEach(x => {
          const trim = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.07, hypot + 0.04), chevMat);
          trim.position.set(x, (y0 + y1) / 2 + 0.04, (z0 + z1) / 2);
          trim.rotation.x = angle;
          rampGroup.add(trim);
        });
      }
    }

    // Subtle landing zone marker strip downrange (14m–16m past takeoff lip)
    const landMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.32, depthWrite: false });
    const landStrip = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, 2.2), landMat);
    landStrip.rotation.x = -Math.PI / 2;
    landStrip.position.set(0, 0.02, -hl - 14.5);
    rampGroup.add(landStrip);

    rampGroup.position.set(lane, 0, 0);
    parent.add(rampGroup);

    this.jumpRamps.push({ parent, lane, mesh: rampGroup, length: l, height: h1, triggered: false });
  }

  createSpeedPanel(parent, lane) {
    const panelGroup = new THREE.Group();

    // Dark Carbon Foundation Pad
    const padMat = new THREE.MeshStandardMaterial({ color: 0x07111a, roughness: 0.7, metalness: 0.4 });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.02, 4.4), padMat);
    pad.position.set(0, 0.01, 0);
    panelGroup.add(pad);

    // Glowing Electric Cyan Border Frame
    const borderMat = new THREE.MeshBasicMaterial({ color: 0x00d9ff });
    [-1.25, 1.25].forEach(x => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 4.4), borderMat);
      rail.position.set(x, 0.025, 0);
      panelGroup.add(rail);
    });

    // 4 High-Speed Forward Chevrons pointing toward -Z (1 center chevron on Potato)
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0x00ff88 });
    const boostChevs = this.tierConfig.id === 'potato' ? [0] : [-1.3, -0.4, 0.5, 1.4];
    boostChevs.forEach(z => {
      const chev = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.035, 0.4), arrowMat);
      chev.position.set(0, 0.03, z);
      panelGroup.add(chev);
    });

    // Twin Energy Beacon Pylons with Pulsing Cyan Glow (skipped on Potato)
    if (this.tierConfig.id !== 'potato') {
      [-1.4, 1.4].forEach(x => {
        const pylonMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.9, roughness: 0.2 });
        const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.7, 8), pylonMat);
        pylon.position.set(x, 0.35, 0);
        panelGroup.add(pylon);

        const beaconOrb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), borderMat);
        beaconOrb.position.set(x, 0.72, 0);
        panelGroup.add(beaconOrb);
      });
    }

    panelGroup.position.set(lane, 0, 0);
    parent.add(panelGroup);

    this.speedPanels.push({ parent, lane, mesh: panelGroup, triggered: false });
  }

  createStreetLight(parent, x, dir, segIndex = -1) {
    if (this.tierConfig.instancedWorld && segIndex >= 0) {
      this._instancedStreetLights.push({ segIndex, x, dir });
      return;
    }
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.1, 4.8, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.3 });
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(x, 2.4, 0);
    parent.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.08), poleMat);
    arm.position.set(x + dir * 0.5, 4.7, 0);
    parent.add(arm);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.3), new THREE.MeshBasicMaterial({ color: 0xffe099 }));
    lamp.position.set(x + dir * 1.0, 4.65, 0);
    parent.add(lamp);
  }

  createOverheadGantry(parent, index = 0) {
    const gantry = new THREE.Group();
    const frameMat = this.gantryTrussMat || new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.4 });

    [-10, 10].forEach(x => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 6.5, 8), frameMat);
      post.position.set(x, 3.25, 0);
      gantry.add(post);
    });

    const truss = new THREE.Mesh(new THREE.BoxGeometry(20.4, 0.4, 0.4), frameMat);
    truss.position.set(0, 6.2, 0);
    gantry.add(truss);

    // Dark housing backing
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(15.2, 2.3, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x09101a, roughness: 0.8, metalness: 0.5 })
    );
    housing.position.set(0, 5.0, 0);
    gantry.add(housing);

    // Front high-res LED Matrix face facing approaching driver (+Z)
    const signMat = new THREE.MeshBasicMaterial({ map: this.gantryTexture });
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(14.8, 2.0), signMat);
    signMesh.position.set(0, 5.0, 0.14);
    gantry.add(signMesh);

    // Electronic Toll Collection (ETC) Optical Sensor Arrays (skipped on Potato)
    if (this.tierConfig.id !== 'potato') {
      [-4.5, 0, 4.5].forEach(sx => {
        const sensor = new THREE.Mesh(
          new THREE.BoxGeometry(0.5, 0.3, 0.4),
          frameMat
        );
        sensor.position.set(sx, 4.0, 0.2);
        gantry.add(sensor);

        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0x00ff88 })
        );
        beacon.position.set(sx, 3.9, 0.42);
        gantry.add(beacon);
      });
    }

    parent.add(gantry);
    this.gantries.push(gantry);
  }

  createCyberBillboard(parent, x, adIndex) {
    // Anchor strictly outside highway shoulders so signs NEVER block the center lane!
    const side = x < 0 ? -1 : 1;
    const safeX = side * 19.2;
    const angleY = side < 0 ? 0.35 : -0.35;
    const group = new THREE.Group();
    const texture = this.billboardTextures[adIndex] || this.billboardTextures[0];

    const signPivot = new THREE.Group();
    signPivot.position.set(safeX, 7.6, 0);
    signPivot.rotation.y = angleY;

    // Dark slim backing housing
    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(7.8, 3.9, 0.24),
      new THREE.MeshBasicMaterial({ color: 0x0b1220 })
    );
    signPivot.add(backing);

    // Crisp illuminated front face strictly facing approaching driver (+Z)
    const boardMat = new THREE.MeshBasicMaterial({ map: texture });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 3.6), boardMat);
    board.position.set(0, 0, 0.14);
    signPivot.add(board);

    // Top & bottom neon accent rails
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.12, 0.28), this.maglevRailMat);
    topRail.position.set(0, 2.02, 0.04);
    signPivot.add(topRail);
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.12, 0.28), this.maglevRailMat);
    botRail.position.set(0, -2.02, 0.04);
    signPivot.add(botRail);

    group.add(signPivot);

    // Tall grounded support pylon
    const pylonMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 6.2, 8), pylonMat);
    pylon.position.set(safeX, 2.9, 0);
    group.add(pylon);

    parent.add(group);
    this.holographicBillboards.push({
      group,
      boardMesh: board,
      auraMesh: null,
      boardMat,
      adIndex,
      glitchTimer: 0
    });
  }

  createMonorailGuideway(parent, index) {
    const guideway = new THREE.Group();

    // 1. Concrete Structural Beam
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.0, this.segmentLength),
      this.concreteBeamMat
    );
    beam.position.set(-12.5, 13.5, 0);
    beam.receiveShadow = Boolean(this.tierConfig.shadowMap);
    guideway.add(beam);

    // 2. Dual Glowing Cyan Maglev Induction Rails
    [-0.76, 0.76].forEach(rx => {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.08, this.segmentLength),
        this.maglevRailMat
      );
      rail.position.set(-12.5 + rx, 14.04, 0);
      guideway.add(rail);
    });

    // 3. Support Pylons (every 6 segments)
    if (index % 6 === 0) {
      this.createMonorailPylon(guideway, -12.5, 13.5);
    }

    parent.add(guideway);
  }

  createMonorailPylon(parent, x, y) {
    const pylon = new THREE.Group();

    // Heavy Cylindrical Concrete Pier Column
    const colGeo = new THREE.CylinderGeometry(0.75, 1.05, y, 8);
    const col = new THREE.Mesh(colGeo, this.concreteBeamMat);
    col.position.set(x, y / 2, 0);
    col.receiveShadow = Boolean(this.tierConfig.shadowMap);
    col.castShadow = Boolean(this.tierConfig.shadowMap);
    pylon.add(col);

    // Cantilevered T-Crosshead Beam
    const headGeo = new THREE.BoxGeometry(3.2, 1.1, 2.2);
    const head = new THREE.Mesh(headGeo, this.concreteBeamMat);
    head.position.set(x, y - 0.55, 0);
    head.receiveShadow = Boolean(this.tierConfig.shadowMap);
    head.castShadow = Boolean(this.tierConfig.shadowMap);
    pylon.add(head);

    // Yellow/Black Hazard Striping on Pylon Base
    const hazardMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.12, 0.4, 8), hazardMat);
    ring.position.set(x, 0.8, 0);
    pylon.add(ring);

    parent.add(pylon);
    this.monorailPylons.push(pylon);
  }

  initMonorailTrain() {
    this.monorailTrain = new THREE.Group();
    const trainMat = new THREE.MeshStandardMaterial({ color: 0x182436, roughness: 0.25, metalness: 0.8 });
    const darkAccMat = new THREE.MeshStandardMaterial({ color: 0x090f18, roughness: 0.6, metalness: 0.3 });
    const windowMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const taillightMat = new THREE.MeshBasicMaterial({ color: 0xff0044 });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });

    // 1. Lead Locomotive Car
    const leadCar = new THREE.Group();
    const leadBody = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.0, 9.0), trainMat);
    leadBody.position.set(0, 1.0, 0);
    leadCar.add(leadBody);

    // Aerodynamic Nose Wedge
    const noseGeo = new THREE.ConeGeometry(1.6, 3.2, 4);
    noseGeo.rotateX(Math.PI / 2);
    noseGeo.rotateY(Math.PI / 4);
    const nose = new THREE.Mesh(noseGeo, trainMat);
    nose.position.set(0, 0.9, -5.4);
    nose.scale.set(1.1, 0.85, 1.0);
    leadCar.add(nose);

    // Tinted Cockpit Canopy Glass
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.8, 2.8), windowMat);
    canopy.position.set(0, 1.7, -3.2);
    leadCar.add(canopy);

    // Dual Forward Xenon Projector Headlights
    [-0.8, 0.8].forEach(hx => {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), headlightMat);
      lamp.position.set(hx, 0.7, -6.6);
      leadCar.add(lamp);
    });
    this.monorailTrain.add(leadCar);

    // 2. Articulated Center Passenger Coach
    const midCar = new THREE.Group();
    midCar.position.set(0, 0, 10.5);
    const midBody = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.0, 10.0), trainMat);
    midBody.position.set(0, 1.0, 0);
    midCar.add(midBody);

    // Connecting Accordion Bellows
    const bellows = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.8, 1.5), darkAccMat);
    bellows.position.set(0, 1.0, -5.5);
    midCar.add(bellows);

    // Panoramic Illuminated Cabin Windows (Left & Right)
    [-1.26, 1.26].forEach(wx => {
      for (let wz = -3.6; wz <= 3.6; wz += 1.8) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 1.2), windowMat);
        win.position.set(wx, 1.25, wz);
        midCar.add(win);
      }
    });
    this.monorailTrain.add(midCar);

    // 3. Rear Trailer Car
    const rearCar = new THREE.Group();
    rearCar.position.set(0, 0, 21.0);
    const rearBody = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.0, 9.0), trainMat);
    rearBody.position.set(0, 1.0, 0);
    rearCar.add(rearBody);

    const rearBellows = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.8, 1.5), darkAccMat);
    rearBellows.position.set(0, 1.0, -5.0);
    rearCar.add(rearBellows);

    // Trailing Glowing Red LED Marker Lights
    [-0.9, 0.9].forEach(tx => {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.15, 0.08), taillightMat);
      tail.position.set(tx, 1.0, 4.54);
      rearCar.add(tail);
    });

    // Flashing Aviation Warning Beacon on Roof
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.25, 8), beaconMat);
    beacon.position.set(0, 2.15, 0);
    rearCar.add(beacon);

    this.monorailTrain.add(rearCar);

    // 4. Wrap-Around Maglev Bogie Guidance Skids
    [0, 10.5, 21.0].forEach(cz => {
      [-1.4, 1.4].forEach(bx => {
        const skid = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.8, 4.0), darkAccMat);
        skid.position.set(bx, 0.2, cz);
        this.monorailTrain.add(skid);
      });
    });

    // Set initial position: elevated along highway verge
    this.monorailTrain.position.set(-12.5, 14.05, -220);
    this.scene.add(this.monorailTrain);
  }

  updateMonorail(dt, speed, playerZ) {
    if (!this.monorailTrain) return;

    // Train cruises along Z relative to highway motion
    this.monorailTrain.position.z += (this.monorailSpeed - speed) * dt;

    // Subtle magnetic levitation floating bob
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.003;
    this.monorailTrain.position.y = 14.05 + Math.sin(now) * 0.06;

    // When train passes far behind camera, loop back to distance horizon
    if (this.monorailTrain.position.z > 80) {
      this.monorailTrain.position.z = -380;
    } else if (this.monorailTrain.position.z < -420) {
      this.monorailTrain.position.z = 60;
    }
  }

  createSoundBarriers(parent, index) {
    // Collapsed 17 separate meshes/segment into 2 simple meshes (saves ~200 draw calls!)
    const barrierGroup = new THREE.Group();
    const isLeft = (index % 2 === 0);
    const xPos = isLeft ? -10.8 : 10.8;

    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 2.7, this.segmentLength * 0.92),
      this.soundBarrierPanelMat
    );
    panel.position.set(xPos, 1.65, 0);
    barrierGroup.add(panel);

    const baseboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.45, this.segmentLength),
      this.curbMat
    );
    baseboard.position.set(xPos, 0.22, 0);
    barrierGroup.add(baseboard);

    parent.add(barrierGroup);
    this.soundBarriers.push(barrierGroup);
  }

  updateHolograms(dt, now) {
    this.hologramScanlinePhase += dt * 3.5;

    // Periodic glitch triggers
    this.hologramGlitchTimer -= dt;
    if (this.hologramGlitchTimer <= -2.5) {
      this.hologramGlitchTimer = 0.18; // active glitch duration
    }

    const isGlitching = (this.hologramGlitchTimer > 0);
    const pulseAlpha = 0.25 + Math.sin(now * 3.8) * 0.12;

    for (let i = 0; i < this.holographicBillboards.length; i++) {
      const b = this.holographicBillboards[i];
      if (b.auraMesh && b.auraMesh.material) {
        b.auraMesh.material.opacity = isGlitching ? 0.65 : pulseAlpha;
      }
      if (isGlitching && b.boardMesh) {
        b.boardMesh.position.x = (b.group.position.x || 0) + (Math.random() - 0.5) * 0.08;
      }
    }
  }

  createRoadsideBuildings(parent, index) {
    [-24, 24].forEach((x, side) => {
      // 1. Detailed Kenney 3D Buildings & Trees if available (skipped on Potato/instancedWorld for ultra-low draw calls)
      const bKey = (index % 2 === 0) ? 'building-a' : 'building-b';
      const treeKey = (index % 2 === 0) ? 'tree-large' : 'tree-small';

      if (!this.tierConfig.instancedWorld && this.assetPrototypes && this.assetPrototypes[bKey]) {
        const b = this.assetPrototypes[bKey].clone(true);
        b.scale.setScalar(4.5);
        b.position.set(x + (side === 0 ? 3 : -3), 0, 0);
        b.rotation.y = (side === 0 ? Math.PI / 2 : -Math.PI / 2);
        b.traverse(n => {
          if (n.isMesh) {
            n.castShadow = true;
            n.receiveShadow = true;
            if (n.material && n.material.map) {
              n.material.map.flipY = false;
              n.material.map.colorSpace = THREE.SRGBColorSpace;
            }
          }
        });
        parent.add(b);

        // Add Highway Verge Tree
        if (this.assetPrototypes[treeKey] && index % 2 === 1) {
          const tree = this.assetPrototypes[treeKey].clone(true);
          tree.scale.setScalar(2.8);
          tree.position.set(x + (side === 0 ? 8 : -8), 0, (side === 0 ? -4 : 4));
          parent.add(tree);
        }
      } else if (this.tierConfig.instancedWorld) {
        const height = 14 + ((index * 7 + side * 5) % 24);
        const width = 8 + (index % 4) * 2;
        this._instancedBuildings.push({
          segIndex: index,
          x,
          y: height / 2 - 0.2,
          z: 0,
          sx: width,
          sy: height,
          sz: 11,
          colorIdx: (index + side) % 2
        });
      } else {
        const height = 14 + ((index * 7 + side * 5) % 24);
        const width = 8 + (index % 4) * 2;
        const bGeo = new THREE.BoxGeometry(width, height, 11);
        const bMat = this.buildingMaterials[(index + side) % 2];
        const building = new THREE.Mesh(bGeo, bMat);
        building.position.set(x, height / 2 - 0.2, 0);
        parent.add(building);
      }
    });
  }

  createCanyonCliffs(parent, index) {
    const castSh = Boolean(this.tierConfig.shadowMap);
    [-31.0, 31.0].forEach((x, side) => {
      const h1 = 28.0 + ((index * 7 + side * 5) % 18);
      const w1 = 16.0 + ((index * 3) % 8);
      const ry = (side === 0 ? 1 : -1) * (((index * 13) % 20) * 0.04);

      if (this.tierConfig.instancedWorld) {
        this._instancedCliffs.push({
          segIndex: index,
          x,
          y: h1 / 2 - 2,
          z: 0,
          sx: w1,
          sy: h1,
          sz: 15,
          ry
        });
        if (this.tierConfig.cliffDensity !== 'low') {
          const h2 = 18.0 + ((index * 11 + side * 7) % 14);
          this._instancedCliffs.push({
            segIndex: index,
            x: x + (side === 0 ? 8.5 : -8.5),
            y: h2 / 2 - 2,
            z: (index % 2 === 0 ? 3.5 : -3.5),
            sx: 11,
            sy: h2,
            sz: 11,
            ry: 0
          });
        }
        return;
      }

      const cliff1 = new THREE.Mesh(
        new THREE.BoxGeometry(w1, h1, 15),
        this.canyonRockMat
      );
      cliff1.position.set(x, h1 / 2 - 2, 0);
      cliff1.rotation.y = ry;
      cliff1.castShadow = castSh;
      cliff1.receiveShadow = castSh;
      parent.add(cliff1);
      this.canyonCliffs.push(cliff1);

      if (this.tierConfig.cliffDensity !== 'low') {
        const h2 = 18.0 + ((index * 11 + side * 7) % 14);
        const cliff2 = new THREE.Mesh(
          new THREE.BoxGeometry(11, h2, 11),
          this.canyonRockMat
        );
        cliff2.position.set(x + (side === 0 ? 8.5 : -8.5), h2 / 2 - 2, (index % 2 === 0 ? 3.5 : -3.5));
        cliff2.castShadow = castSh;
        cliff2.receiveShadow = castSh;
        parent.add(cliff2);
        this.canyonCliffs.push(cliff2);
      }
    });
  }

  _buildInstancedWorldMeshes() {
    const isCanyon = (this.currentTheme === 'canyon');

    // 1. Instanced Road Surface (1 draw call for all segments)
    const roadGeo = new THREE.BoxGeometry(this.roadWidth, 0.3, this.segmentLength);
    this._roadInstanced = new THREE.InstancedMesh(roadGeo, this.roadMaterial, this.segmentCount);
    this._roadInstanced.frustumCulled = false;
    this._roadInstanced.receiveShadow = Boolean(this.tierConfig.shadowMap);
    this.scene.add(this._roadInstanced);
    this._worldInstancedMeshes.push(this._roadInstanced);

    // 2. Textured Instanced Roadside Buildings (2 draw calls total — glowing cyan & amber windows!)
    if (this._instancedBuildings.length > 0) {
      this._instancedBuildingsA = [];
      this._instancedBuildingsB = [];
      for (let i = 0; i < this._instancedBuildings.length; i++) {
        const b = this._instancedBuildings[i];
        if (b.colorIdx === 0) this._instancedBuildingsA.push(b);
        else this._instancedBuildingsB.push(b);
      }
      const bGeo = new THREE.BoxGeometry(1, 1, 1);
      if (this._instancedBuildingsA.length > 0) {
        this._buildingInstancedA = new THREE.InstancedMesh(bGeo, this.buildingMaterials[0], this._instancedBuildingsA.length);
        this._buildingInstancedA.frustumCulled = false;
        this._buildingInstancedA.visible = !isCanyon;
        this.scene.add(this._buildingInstancedA);
        this._worldInstancedMeshes.push(this._buildingInstancedA);
      }
      if (this._instancedBuildingsB.length > 0) {
        this._buildingInstancedB = new THREE.InstancedMesh(bGeo, this.buildingMaterials[1], this._instancedBuildingsB.length);
        this._buildingInstancedB.frustumCulled = false;
        this._buildingInstancedB.visible = !isCanyon;
        this.scene.add(this._buildingInstancedB);
        this._worldInstancedMeshes.push(this._buildingInstancedB);
      }
    }

    // 2b. Living Sky Hover-Traffic Lights (F2 — 1 draw call for distant flying neon lights)
    if (!this._flyingLightsMesh) {
      const fGeo = new THREE.BoxGeometry(2.6, 0.25, 0.8);
      const fMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      this._flyingLightsData = [
        { x: -24, y: 26, z: -40, vx: 18, color: 0x00f0ff },
        { x: 26, y: 31, z: -75, vx: -15, color: 0xff2a85 },
        { x: -18, y: 36, z: -110, vx: 22, color: 0xffea00 },
        { x: 20, y: 24, z: -130, vx: -20, color: 0x00ff88 }
      ];
      this._flyingLightsMesh = new THREE.InstancedMesh(fGeo, fMat, this._flyingLightsData.length);
      this._flyingLightsMesh.frustumCulled = false;
      this._flyingLightsMesh.visible = !isCanyon;
      const fc = new THREE.Color();
      for (let i = 0; i < this._flyingLightsData.length; i++) {
        fc.setHex(this._flyingLightsData[i].color);
        this._flyingLightsMesh.setColorAt(i, fc);
      }
      if (this._flyingLightsMesh.instanceColor) this._flyingLightsMesh.instanceColor.needsUpdate = true;
      this.scene.add(this._flyingLightsMesh);
    }

    // 3. Instanced Canyon Cliffs (1 draw call)
    if (this._instancedCliffs.length > 0) {
      const cGeo = new THREE.BoxGeometry(1, 1, 1);
      this._cliffInstanced = new THREE.InstancedMesh(cGeo, this.canyonRockMat, this._instancedCliffs.length);
      this._cliffInstanced.frustumCulled = false;
      this._cliffInstanced.visible = isCanyon;
      this.scene.add(this._cliffInstanced);
      this._worldInstancedMeshes.push(this._cliffInstanced);
    }

    // 4. Instanced Street Lights (3 draw calls total)
    if (this._instancedStreetLights.length > 0) {
      const count = this._instancedStreetLights.length;
      const poleMat = createSurfaceMaterial(THREE, this.tierConfig, { color: 0x64748b, metalness: 0.7, roughness: 0.3 });
      const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe099 });

      this._poleInstanced = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.1, 4.8, 6), poleMat, count);
      this._armInstanced = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 0.08, 0.08), poleMat, count);
      this._lampInstanced = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.12, 0.3), lampMat, count);

      [this._poleInstanced, this._armInstanced, this._lampInstanced].forEach(m => {
        m.frustumCulled = false;
        m.visible = !isCanyon;
        this.scene.add(m);
        this._worldInstancedMeshes.push(m);
      });
    }

    this._updateInstancedWorldTransforms();
  }

  _updateInstancedWorldTransforms() {
    if (!this.tierConfig.instancedWorld) return;
    const dummy = this._instancedDummy;

    if (this._roadInstanced) {
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      for (let i = 0; i < this.segments.length; i++) {
        dummy.position.set(0, -0.15, this.segments[i].position.z);
        dummy.updateMatrix();
        this._roadInstanced.setMatrixAt(i, dummy.matrix);
      }
      this._roadInstanced.instanceMatrix.needsUpdate = true;
    }

    if (this._buildingInstancedA && this._buildingInstancedA.visible && this._instancedBuildingsA) {
      dummy.rotation.set(0, 0, 0);
      for (let i = 0; i < this._instancedBuildingsA.length; i++) {
        const b = this._instancedBuildingsA[i];
        dummy.position.set(b.x, b.y, this.segments[b.segIndex].position.z + b.z);
        dummy.scale.set(b.sx, b.sy, b.sz);
        dummy.updateMatrix();
        this._buildingInstancedA.setMatrixAt(i, dummy.matrix);
      }
      this._buildingInstancedA.instanceMatrix.needsUpdate = true;
    }
    if (this._buildingInstancedB && this._buildingInstancedB.visible && this._instancedBuildingsB) {
      dummy.rotation.set(0, 0, 0);
      for (let i = 0; i < this._instancedBuildingsB.length; i++) {
        const b = this._instancedBuildingsB[i];
        dummy.position.set(b.x, b.y, this.segments[b.segIndex].position.z + b.z);
        dummy.scale.set(b.sx, b.sy, b.sz);
        dummy.updateMatrix();
        this._buildingInstancedB.setMatrixAt(i, dummy.matrix);
      }
      this._buildingInstancedB.instanceMatrix.needsUpdate = true;
    }
    if (this._flyingLightsMesh && this._flyingLightsMesh.visible && this._flyingLightsData) {
      const fdt = 0.016;
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      for (let i = 0; i < this._flyingLightsData.length; i++) {
        const fl = this._flyingLightsData[i];
        fl.x += fl.vx * fdt;
        if (fl.x > 48) fl.x = -48;
        if (fl.x < -48) fl.x = 48;
        dummy.position.set(fl.x, fl.y, fl.z);
        dummy.updateMatrix();
        this._flyingLightsMesh.setMatrixAt(i, dummy.matrix);
      }
      this._flyingLightsMesh.instanceMatrix.needsUpdate = true;
    }

    if (this._cliffInstanced && this._cliffInstanced.visible) {
      for (let i = 0; i < this._instancedCliffs.length; i++) {
        const c = this._instancedCliffs[i];
        dummy.position.set(c.x, c.y, this.segments[c.segIndex].position.z + c.z);
        dummy.rotation.set(0, c.ry, 0);
        dummy.scale.set(c.sx, c.sy, c.sz);
        dummy.updateMatrix();
        this._cliffInstanced.setMatrixAt(i, dummy.matrix);
      }
      this._cliffInstanced.instanceMatrix.needsUpdate = true;
    }

    if (this._poleInstanced && this._poleInstanced.visible) {
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      for (let i = 0; i < this._instancedStreetLights.length; i++) {
        const sl = this._instancedStreetLights[i];
        const segZ = this.segments[sl.segIndex].position.z;
        dummy.position.set(sl.x, 2.4, segZ);
        dummy.updateMatrix();
        this._poleInstanced.setMatrixAt(i, dummy.matrix);

        dummy.position.set(sl.x + sl.dir * 0.5, 4.7, segZ);
        dummy.updateMatrix();
        this._armInstanced.setMatrixAt(i, dummy.matrix);

        dummy.position.set(sl.x + sl.dir * 1.0, 4.65, segZ);
        dummy.updateMatrix();
        this._lampInstanced.setMatrixAt(i, dummy.matrix);
      }
      this._poleInstanced.instanceMatrix.needsUpdate = true;
      this._armInstanced.instanceMatrix.needsUpdate = true;
      this._lampInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  createCanyonArchway(parent, index) {
    const archGroup = new THREE.Group();
    archGroup.name = `CanyonArch_${index}`;

    const castSh = Boolean(this.tierConfig.shadowMap);
    const leftPillar = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 22.0, 9.5),
      this.canyonRockMat
    );
    leftPillar.position.set(-18.5, 10.0, 0);
    leftPillar.castShadow = castSh;
    leftPillar.receiveShadow = castSh;
    archGroup.add(leftPillar);

    const rightPillar = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 22.0, 9.5),
      this.canyonRockMat
    );
    rightPillar.position.set(18.5, 10.0, 0);
    rightPillar.castShadow = castSh;
    rightPillar.receiveShadow = castSh;
    archGroup.add(rightPillar);

    const archBridge = new THREE.Mesh(
      new THREE.BoxGeometry(32.0, 5.8, 8.5),
      this.canyonArchMat
    );
    archBridge.position.set(0, 18.5, 0);
    archBridge.castShadow = castSh;
    archBridge.receiveShadow = castSh;
    archGroup.add(archBridge);

    const crownRock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(4.2, 0),
      this.canyonRockMat
    );
    crownRock.position.set(0, 22.2, 0);
    crownRock.scale.set(3.2, 1.2, 1.5);
    crownRock.castShadow = castSh;
    crownRock.receiveShadow = castSh;
    archGroup.add(crownRock);

    parent.add(archGroup);
    this.canyonArchways.push(archGroup);
  }

  createBlackIcePatches(parent, index) {
    const laneX = [-5.5, 0.0, 5.5][(index * 3) % 3];
    const iceMesh = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.015, 12.0),
      this.blackIceMat
    );
    iceMesh.position.set(laneX, 0.008, -this.segmentLength / 2);
    iceMesh.receiveShadow = Boolean(this.tierConfig.shadowMap);
    parent.add(iceMesh);
    this.blackIcePatches.push({
      mesh: iceMesh,
      segment: parent,
      localX: laneX,
      localZ: -this.segmentLength / 2,
      width: 3.6,
      length: 12.0
    });
  }

  createRoadReflectors(parent, index) {
    // Shared material on Mid; individual emissive on High; completely skipped on Potato
    const zOffsets = this.tierConfig.id === 'high' ? [-3.75, -11.25] : [-7.5];
    const xPositions = [-8.8, -3.0, 3.0, 8.8];
    if (!this._catEyeLensGeo) {
      this._catEyeLensGeo = new THREE.BoxGeometry(0.18, 0.04, 0.14);
    }

    for (let rz of zOffsets) {
      for (let rx of xPositions) {
        const mat = this.tierConfig.id === 'high' ? this.catEyeLensMat.clone() : this.catEyeLensMat;
        const lens = new THREE.Mesh(this._catEyeLensGeo, mat);
        lens.position.set(rx, 0.025, rz);
        parent.add(lens);
        this.roadReflectors.push({
          mesh: lens,
          lensMesh: lens,
          parent,
          localX: rx,
          localZ: rz
        });
      }
    }
  }

  initDynamicDustDevils() {
    this.dustDevils = [];
    for (let d = 0; d < 3; d++) {
      const group = new THREE.Group();
      group.name = `DustDevil_${d}`;

      // 5 vertical rotating spiral tiers
      for (let t = 0; t < 5; t++) {
        const radius = 1.6 + t * 0.85;
        const y = 0.5 + t * 2.6;
        const ringGeo = new THREE.TorusGeometry(radius, 0.22 + t * 0.08, 6, 16);
        ringGeo.rotateX(Math.PI / 2);
        const ring = new THREE.Mesh(ringGeo, this.dustDevilMat);
        ring.position.y = y;
        ring.rotation.z = (t * Math.PI) / 3;
        group.add(ring);
      }

      // Conical vortex core
      const coreGeo = new THREE.ConeGeometry(3.8, 13.5, 8, 1, true);
      coreGeo.rotateX(Math.PI);
      const core = new THREE.Mesh(coreGeo, this.dustDevilMat);
      core.position.y = 6.75;
      group.add(core);

      const initX = [-17.5, 17.5, -16.5][d];
      const initZ = -60 - d * 75;
      group.position.set(initX, 0, initZ);
      group.userData = {
        driftVx: (d % 2 === 0 ? 1.4 : -1.4),
        swirlSpeed: 6.8 + d * 1.2,
        wobblePhase: d * 2.1
      };
      group.visible = (this.currentTheme === 'canyon');
      this.scene.add(group);
      this.dustDevils.push(group);
    }
  }

  initBlowingTumbleweeds() {
    this.tumbleweeds = [];
    for (let i = 0; i < 5; i++) {
      const geo = new THREE.IcosahedronGeometry(0.65, 1);
      const mesh = new THREE.Mesh(geo, this.tumbleweedMat);
      mesh.name = `Tumbleweed_${i}`;
      mesh.castShadow = Boolean(this.tierConfig.shadowMap);
      mesh.receiveShadow = Boolean(this.tierConfig.shadowMap);

      const initX = -18.0 + (i * 7) % 36;
      const initZ = -40 - i * 45;
      mesh.position.set(initX, 0.65, initZ);
      mesh.userData = {
        vx: 3.8 + (i % 3) * 0.9,
        vy: 1.5 + (i % 2) * 2.0,
        vz: -2.0 - (i % 2) * 1.5,
        radius: 0.65
      };
      mesh.visible = (this.currentTheme === 'canyon');
      this.scene.add(mesh);
      this.tumbleweeds.push(mesh);
    }
  }

  updateBiomeProps(dt, speed, playerX, playerZ, currentDistance, callbacks) {
    const isCanyon = (this.currentTheme === 'canyon');
    const isArctic = (this.currentTheme === 'arctic');

    // 1. Dust Devils Physics & Vortex Animation (Canyon)
    if (this.dustDevils && this.dustDevils.length > 0) {
      for (const dd of this.dustDevils) {
        if (!isCanyon) {
          dd.visible = false;
          continue;
        }
        dd.visible = true;
        dd.userData.wobblePhase += dt * 2.5;
        dd.rotation.y += dt * dd.userData.swirlSpeed;
        dd.rotation.z = Math.sin(dd.userData.wobblePhase) * 0.08;

        // Relative road scrolling & crosswind drift
        dd.position.z += speed * dt;
        dd.position.x += dd.userData.driftVx * dt;
        if (dd.position.x > 15.0) dd.userData.driftVx = -Math.abs(dd.userData.driftVx);
        if (dd.position.x < -15.0) dd.userData.driftVx = Math.abs(dd.userData.driftVx);

        // Recycle when passing behind player
        if (dd.position.z > 30.0) {
          dd.position.z = -260.0 - Math.random() * 60.0;
          dd.position.x = (Math.random() - 0.5) * 24.0;
        }
      }
    }

    // 2. Blowing Tumbleweeds Rolling Physics (Canyon)
    if (this.tumbleweeds && this.tumbleweeds.length > 0) {
      for (const tw of this.tumbleweeds) {
        if (!isCanyon) {
          tw.visible = false;
          continue;
        }
        tw.visible = true;
        // Crosswind movement
        tw.position.x += tw.userData.vx * dt;
        // Relative forward scrolling
        tw.position.z += (speed + tw.userData.vz) * dt;
        // Gravity & bouncing
        tw.userData.vy -= 18.0 * dt;
        tw.position.y += tw.userData.vy * dt;
        if (tw.position.y <= tw.userData.radius) {
          tw.position.y = tw.userData.radius;
          tw.userData.vy = Math.abs(tw.userData.vy) * 0.68 + (Math.random() - 0.5) * 0.8;
          if (tw.userData.vy < 0.6) tw.userData.vy = 2.4; // keep bouncing lively
        }

        // True physical rolling: omega_z = -vx / r
        tw.rotation.z -= (tw.userData.vx / tw.userData.radius) * dt;
        tw.rotation.x += dt * 3.2;

        // Recycle when crossing off highway or behind player
        if (tw.position.x > 22.0 || tw.position.z > 35.0) {
          tw.position.x = -18.0 - Math.random() * 6.0;
          tw.position.z = (playerZ || -8.0) - 70.0 - Math.random() * 110.0;
          tw.position.y = 0.65;
          tw.userData.vy = 2.5;
        }
      }
    }

    // 3. Arctic Black Ice Friction & Traction Slip Detection
    this.lastPlayerOnBlackIce = false;
    this.lastSurfaceFriction = 1.0;
    if (isArctic && this.blackIcePatches && this.blackIcePatches.length > 0) {
      for (const patch of this.blackIcePatches) {
        const patchWorldZ = patch.segment.position.z + patch.localZ;
        const dx = Math.abs(playerX - patch.localX);
        const dz = Math.abs(playerZ - patchWorldZ);
        if (dx < (patch.width / 2 + 0.3) && dz < (patch.length / 2)) {
          this.lastPlayerOnBlackIce = true;
          this.lastSurfaceFriction = 0.45;
          if (callbacks && callbacks.player) {
            callbacks.player.onBlackIce = true;
            callbacks.player.surfaceFriction = 0.45;
          }
          break;
        }
      }
      if (!this.lastPlayerOnBlackIce && callbacks && callbacks.player) {
        callbacks.player.onBlackIce = false;
      }
    } else if (callbacks && callbacks.player && !isArctic) {
      callbacks.player.onBlackIce = false;
    }

    // 4. Retro-Reflective Highway Cat's Eyes (dynamic emissive glint only on High tier; 0 cost on Potato/Mid)
    let activeGlints = 0;
    if (this.roadReflectors && this.roadReflectors.length > 0 && this.tierConfig.id === 'high') {
      const isLowLight = (this.currentLightingPhase === 'night' || this.currentLightingPhase === 'sunset' || this.isInsideTunnel || this.currentTheme === 'neotokyo');
      for (const ref of this.roadReflectors) {
        const worldZ = ref.parent.position.z + ref.localZ;
        const relZ = worldZ - playerZ;
        if (relZ < 0 && relZ > -65.0) {
          const distNorm = 1.0 - (-relZ / 65.0);
          const glint = Math.pow(distNorm, 1.8) * (isLowLight ? 2.6 : 1.3);
          ref.lensMesh.material.emissiveIntensity = glint;
          activeGlints++;
        } else {
          ref.lensMesh.material.emissiveIntensity = 0.15;
        }
      }
    }
    this.activeCatEyesCount = activeGlints;
  }

  reset() {
    for (let i = 0; i < this.segments.length; i++) {
      this.segments[i].position.z = -i * this.segmentLength;
    }
    this.jumpRamps.forEach(r => { r.triggered = false; });
    this.speedPanels.forEach(p => { p.triggered = false; });
    if (this.challengeMarker && this.challengeDistance) {
      this.challengeMarker.position.set(0, 0, -this.challengeDistance);
      this.challengePassed = false;
    }
  }

  setChallengeTarget(distance, challengerName = 'Rival') {
    this.challengeDistance = distance;
    this.challengePassed = false;

    const beaconGroup = new THREE.Group();
    const beamGeo = new THREE.CylinderGeometry(0.3, 0.3, 80, 16);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffb800,
      transparent: true,
      opacity: 0.75
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 40;
    beaconGroup.add(beam);

    [5, 12, 22].forEach(h => {
      const ringGeo = new THREE.TorusGeometry(1.6, 0.15, 8, 24);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xff2a85 });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = h;
      ring.rotation.x = Math.PI / 2;
      beaconGroup.add(ring);
    });

    beaconGroup.position.set(0, 0, -distance);
    this.scene.add(beaconGroup);
    this.challengeMarker = beaconGroup;
  }

  update(dt, speed, currentDistance, callbacks = {}) {
    const trackTotalLength = this.segmentCount * this.segmentLength;

    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      seg.position.z += speed * dt;
      if (seg.position.z > this.segmentLength) {
        seg.position.z -= trackTotalLength;
        // Reset interactive triggers for recycled segment (zero closure allocations)
        for (let j = 0; j < this.jumpRamps.length; j++) {
          if (this.jumpRamps[j].parent === seg) this.jumpRamps[j].triggered = false;
        }
        for (let j = 0; j < this.speedPanels.length; j++) {
          if (this.speedPanels[j].parent === seg) this.speedPanels[j].triggered = false;
        }
      }
    }
    if (this.tierConfig.instancedWorld) {
      this._updateInstancedWorldTransforms();
    }

    // Challenger Beacon
    if (this.challengeMarker) {
      this.challengeMarker.position.z += speed * dt;
      this.challengeMarker.rotation.y += dt * 1.5;

      if (!this.challengePassed && this.challengeMarker.position.z > -8) {
        this.challengePassed = true;
        if (callbacks.onChallengeDefeated) callbacks.onChallengeDefeated();
      }
    }

    if (this.skyMesh) {
      this.skyMesh.rotation.y += dt * 0.01;
    }
    if (this.stars) {
      this.stars.rotation.y += dt * 0.005;
    }

    // Extract dynamic telemetry inputs from callbacks
    const kmh = callbacks.speedKmh !== undefined ? callbacks.speedKmh : (speed * 9);
    const playerX = callbacks.playerX !== undefined ? callbacks.playerX : 0;
    const playerZ = callbacks.playerZ !== undefined ? callbacks.playerZ : -8;
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.0018;

    // 0. Subterranean Highway Tunnel Detection & Ambient Occlusion
    let inTunnelNow = false;
    for (let i = 0; i < this.tunnelSegments.length; i++) {
      const seg = this.tunnelSegments[i];
      if (Math.abs(seg.position.z - playerZ) < this.segmentLength * 0.55) {
        inTunnelNow = true;
        break;
      }
    }
    this.isInsideTunnel = inTunnelNow;
    const targetTransition = this.isInsideTunnel ? 1.0 : 0.0;
    this.tunnelTransition += (targetTransition - this.tunnelTransition) * Math.min(1, dt * 8.0);

    // 0.1 Progressive Day-to-Sunset-to-Night Lighting Cycle
    this.updateLightingCycle(currentDistance, dt);

    // 0.2 Day 11: Wet Asphalt Surface Friction, Specular & Rain-Only Ripple Shader
    const wantsWet = (this.weatherType === 'rain' || this.currentTheme === 'neotokyo');
    this.targetWetness = wantsWet ? 1.0 : 0.0;
    this.roadWetness += (this.targetWetness - this.roadWetness) * Math.min(1.0, dt * 2.5);
    if (this.roadMaterial) {
      this.roadMaterial.roughness = THREE.MathUtils.lerp(this.baseRoadRoughness, this.wetRoadRoughness, this.roadWetness);
      this.roadMaterial.metalness = THREE.MathUtils.lerp(this.baseRoadMetalness, this.wetRoadMetalness, this.roadWetness);
    }
    if (this._rainShaderUniforms) {
      // Strictly active ONLY when raining! Zero shader ripple cost in Midnight/Canyon/Arctic
      this._rainShaderUniforms.uRainMix.value = this.weatherType === 'rain' ? this.roadWetness : 0.0;
      this._rainShaderUniforms.uTime.value = now;
    }

    // Animated Emissive Skyline Pulse (zero per-frame material clone)
    if (this.buildingMaterials && this.buildingMaterials.length >= 2) {
      const pulse = 0.20 + Math.sin(now * 1.1) * 0.04;
      if (this.buildingMaterials[0].emissiveIntensity !== undefined) this.buildingMaterials[0].emissiveIntensity = pulse;
      if (this.buildingMaterials[1].emissiveIntensity !== undefined) this.buildingMaterials[1].emissiveIntensity = pulse + 0.03;
    }

    // 0.3 Holographic Billboards, Monorail & Biome Props
    this.updateHolograms(dt, now);
    this.updateMonorail(dt, speed, playerZ);
    this.updateBiomeProps(dt, speed, playerX, playerZ, currentDistance, callbacks);

    // 1. GPU Vertex-Shader Weather Particles (0 CPU vertex loop!)
    const hideWeather = Boolean(this.isInsideTunnel || callbacks.inShowroom);
    if (this.rainMesh) this.rainMesh.visible = (this.weatherType === 'rain' && !hideWeather);
    if (this.weatherParticles) this.weatherParticles.visible = (this.weatherType === 'snow' && !hideWeather);
    if (this._gpuWeatherUniforms && !hideWeather) {
      this._gpuWeatherUniforms.uTime.value = now;
      this._gpuWeatherUniforms.uTravelZ.value += speed * dt;
      this._gpuWeatherUniforms.uStretch.value = 1.0 + Math.min(1.4, kmh / 140.0);
    }

    // 3. Asphalt Water Spray Plumes Trailing Rear Tires (> 140 km/h)
    if (this.tireSpray && this.tierConfig.tireSpray && !hideWeather) {
      this.tireSpray.update(dt, playerX, playerZ, kmh, this.weatherType === 'rain');
    }

    // 4. Screen-Space Raindrop Refraction & Windshield Frost System (hidden inside tunnel & Showroom!)
    if (this.screenDroplets) {
      this.screenDroplets.update(dt, hideWeather ? 'none' : this.weatherType, kmh);
    }

    // Dynamic Pedestrian Animation (Smooth Crowd Cheering, Arm Waves & Head Motion)
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.userData && p.userData.isCheering) {
        const t = now + p.userData.phase;
        if (p.userData.leftArmGroup) p.userData.leftArmGroup.rotation.x = -0.4 + Math.sin(t * 2.2) * 0.35;
        if (p.userData.rightArmGroup) p.userData.rightArmGroup.rotation.x = -0.4 + Math.cos(t * 2.2) * 0.35;
        p.position.y = p.userData.baseY + Math.abs(Math.sin(t * 2.0)) * 0.04;
      }
    }
  }

  createPedestrian(colorHex, isCheering = false) {
    // Shared static geometries & cached materials across ALL world spectators (zero unshared material bloat!)
    if (!this._sharedPedGeos) {
      this._sharedPedGeos = {
        leg: new THREE.CylinderGeometry(0.06, 0.055, 0.65, 5),
        torso: new THREE.BoxGeometry(0.36, 0.48, 0.22),
        head: new THREE.SphereGeometry(0.12, 6, 5),
        arm: new THREE.CylinderGeometry(0.048, 0.045, 0.38, 5)
      };
    }
    if (!this._sharedPedMats) {
      this._sharedPedMats = {
        skin: new THREE.MeshLambertMaterial({ color: 0xdcb285 }),
        pants: new THREE.MeshLambertMaterial({ color: 0x141b27 }),
        hoodies: new Map()
      };
    }
    let hoodieMat = this._sharedPedMats.hoodies.get(colorHex);
    if (!hoodieMat) {
      hoodieMat = new THREE.MeshLambertMaterial({ color: colorHex });
      this._sharedPedMats.hoodies.set(colorHex, hoodieMat);
    }

    const group = new THREE.Group();
    [-0.10, 0.10].forEach(lx => {
      const leg = new THREE.Mesh(this._sharedPedGeos.leg, this._sharedPedMats.pants);
      leg.position.set(lx, 0.33, 0);
      group.add(leg);
    });
    const torso = new THREE.Mesh(this._sharedPedGeos.torso, hoodieMat);
    torso.position.set(0, 0.88, 0);
    group.add(torso);
    const head = new THREE.Mesh(this._sharedPedGeos.head, this._sharedPedMats.skin);
    head.position.set(0, 1.24, 0);
    group.add(head);

    const leftArmGroup = new THREE.Group();
    leftArmGroup.position.set(-0.24, 1.06, 0);
    const leftArm = new THREE.Mesh(this._sharedPedGeos.arm, hoodieMat);
    leftArm.position.y = -0.16;
    leftArmGroup.add(leftArm);
    group.add(leftArmGroup);

    const rightArmGroup = new THREE.Group();
    rightArmGroup.position.set(0.24, 1.06, 0);
    const rightArm = new THREE.Mesh(this._sharedPedGeos.arm, hoodieMat);
    rightArm.position.y = -0.16;
    rightArmGroup.add(rightArm);
    group.add(rightArmGroup);

    if (isCheering) {
      leftArmGroup.rotation.z = Math.PI * 0.75;
      rightArmGroup.rotation.z = -Math.PI * 0.75;
      leftArmGroup.rotation.x = -0.25;
      rightArmGroup.rotation.x = -0.25;
    }

    group.userData = {
      isCheering,
      leftArmGroup,
      rightArmGroup,
      baseY: 0,
      phase: Math.random() * Math.PI * 2
    };
    return group;
  }

  createSidewalkPedestrians(parent, index) {
    const palette = [0x00d9ff, 0xff2a85, 0xffb800, 0x00ff88, 0xff6600, 0x9d4edd, 0xffffff];
    const cap = this.tierConfig.worldPedCap || 12;
    [-1, 1].forEach(side => {
      if (this.pedestrians.length >= cap) return;
      const color = palette[(index * 3 + (side > 0 ? 2 : 0)) % palette.length];
      const isCheering = index % 2 === 0;
      const p = this.createPedestrian(color, isCheering);
      const xPos = side * (this.roadWidth / 2 + 1.8 + Math.random() * 2.2);
      const zPos = (Math.random() - 0.5) * (this.segmentLength * 0.7);
      p.position.set(xPos, 0.05, zPos);
      p.rotation.y = (side > 0 ? -Math.PI / 2 : Math.PI / 2) + (Math.random() - 0.5) * 0.6;
      p.userData.baseY = 0.05;
      parent.add(p);
      this.pedestrians.push(p);
    });
  }

  createPedestrianSkywalk(parent, index) {
    const skywalkGroup = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x141b27, roughness: 0.4, metalness: 0.8 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x1c2433, roughness: 0.6, metalness: 0.4 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x00d9ff,
      metalness: 0.9,
      roughness: 0.08,
      transparent: true,
      opacity: 0.45
    });
    const neonMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });

    const bridgeHeight = 6.4;
    const spanWidth = this.roadWidth + 8; // ~28m span

    // 1. Dual Heavy Vertical Support Columns
    [-spanWidth / 2 + 1.2, spanWidth / 2 - 1.2].forEach(x => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.2, bridgeHeight, 1.4), frameMat);
      col.position.set(x, bridgeHeight / 2, 0);
      col.castShadow = Boolean(this.tierConfig.shadowMap);
      skywalkGroup.add(col);

      // Neon column accent strip
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, bridgeHeight * 0.9, 0.12), neonMat);
      strip.position.set(x + (x < 0 ? 0.62 : -0.62), bridgeHeight / 2, 0);
      skywalkGroup.add(strip);
    });

    // 2. Walkway Deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(spanWidth, 0.45, 4.2), deckMat);
    deck.position.set(0, bridgeHeight, 0);
    deck.receiveShadow = Boolean(this.tierConfig.shadowMap);
    skywalkGroup.add(deck);

    // 3. Transparent Safety Glass Railings (Front & Back)
    [-2.0, 2.0].forEach(z => {
      const glass = new THREE.Mesh(new THREE.BoxGeometry(spanWidth - 1, 1.2, 0.08), glassMat);
      glass.position.set(0, bridgeHeight + 0.7, z);
      skywalkGroup.add(glass);

      // Handrail bar
      const handrail = new THREE.Mesh(new THREE.BoxGeometry(spanWidth, 0.08, 0.14), frameMat);
      handrail.position.set(0, bridgeHeight + 1.32, z);
      skywalkGroup.add(handrail);
    });

    // 4. Overhead Canopy Arch
    const roof = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 0.6, 0.25, 4.8), frameMat);
    roof.position.set(0, bridgeHeight + 2.8, 0);
    skywalkGroup.add(roof);

    // Glowing Neon Under-Deck Lightstrip
    const underLight = new THREE.Mesh(new THREE.BoxGeometry(spanWidth * 0.85, 0.06, 0.2), neonMat);
    underLight.position.set(0, bridgeHeight - 0.26, 0);
    skywalkGroup.add(underLight);

    // 5. Spectators Cheering on Bridge Deck Looking Down at Highway
    const palette = [0x00d9ff, 0xff2a85, 0xffb800, 0x00ff88, 0xff3b00, 0xffffff];
    const bridgeSpectators = [-6.5, -2.5, 0.8, 4.2, 7.0];
    bridgeSpectators.forEach((x, i) => {
      const p = this.createPedestrian(palette[i % palette.length], true);
      p.position.set(x, bridgeHeight + 0.22, 1.4);
      p.rotation.y = Math.PI; // Looking toward approaching cars (+Z)
      p.userData.baseY = bridgeHeight + 0.22;
      skywalkGroup.add(p);
      this.pedestrians.push(p);
    });

    parent.add(skywalkGroup);
  }

  getWeatherTelemetry() {
    return {
      weatherType: this.weatherType,
      currentTheme: this.currentTheme,
      rainDropCount: this.weatherType === 'rain' ? this.rainDropCount : 0,
      snowParticleCount: this.weatherType === 'snow' ? this.weatherParticleCount : 0,
      sprayActive: Boolean(this.tireSpray && this.tireSpray.sprayIntensity > 0.01),
      sprayIntensity: parseFloat((this.tireSpray ? this.tireSpray.sprayIntensity : 0).toFixed(3)),
      sprayInstances: this.tireSpray ? this.tireSpray.maxInstances : 0,
      screenDropletsCount: this.screenDroplets ? this.screenDroplets.dropletCount : 0,
      windshieldFrostAlpha: parseFloat((this.screenDroplets ? this.screenDroplets.frostAlpha : 0).toFixed(3)),
      hasZeroAllocationPool: true
    };
  }

  updateLightingCycle(distance = 0, dt = 0.016) {
    if (!this.dirLight || !this.hemiLight) return;

    // Continuous distance-driven diurnal cycle (3600m full loop)
    const cycleDist = this.lightingCycleDistance || 3600;
    this.cycleProgress = ((distance % cycleDist) + cycleDist) % cycleDist / cycleDist;
    const p = this.cycleProgress;

    let phaseName = 'day';
    let blendT = 0;
    let fromState = LIGHTING_PRESETS.day;
    let toState = LIGHTING_PRESETS.day;

    if (p < 0.35) {
      phaseName = 'day';
      fromState = LIGHTING_PRESETS.day;
      toState = (p > 0.22) ? LIGHTING_PRESETS.sunset : LIGHTING_PRESETS.day;
      blendT = (p > 0.22) ? (p - 0.22) / 0.13 : 0;
    } else if (p < 0.60) {
      phaseName = 'sunset';
      fromState = LIGHTING_PRESETS.sunset;
      toState = (p > 0.48) ? LIGHTING_PRESETS.night : LIGHTING_PRESETS.sunset;
      blendT = (p > 0.48) ? (p - 0.48) / 0.12 : 0;
    } else if (p < 0.88) {
      phaseName = 'night';
      fromState = LIGHTING_PRESETS.night;
      toState = (p > 0.78) ? LIGHTING_PRESETS.dawn : LIGHTING_PRESETS.night;
      blendT = (p > 0.78) ? (p - 0.78) / 0.10 : 0;
    } else {
      phaseName = 'dawn';
      fromState = LIGHTING_PRESETS.dawn;
      toState = LIGHTING_PRESETS.day;
      blendT = (p - 0.88) / 0.12;
    }

    this.currentLightingPhase = phaseName;
    this.timeOfDay = phaseName;
    this.headlightsRequired = (phaseName === 'sunset' || phaseName === 'night' || this.isInsideTunnel);

    // Smooth cosine non-linear blending
    const smoothT = (1.0 - Math.cos(blendT * Math.PI)) * 0.5;

    // Directional Sunlight / Moonlight
    this._targetSunColor.copy(fromState.sunColor).lerp(toState.sunColor, smoothT);
    this.dirLight.color.copy(this._targetSunColor);
    this.dirLight.position.lerpVectors(fromState.sunPos, toState.sunPos, smoothT);

    let targetSunIntensity = THREE.MathUtils.lerp(fromState.sunIntensity, toState.sunIntensity, smoothT);
    let targetHemiIntensity = THREE.MathUtils.lerp(fromState.hemiIntensity, toState.hemiIntensity, smoothT);
    let targetMoonIntensity = THREE.MathUtils.lerp(fromState.moonIntensity, toState.moonIntensity, smoothT);

    // Subterranean tunnel occlusion keeps road & traffic clearly lit on ALL tiers
    if (this.tunnelTransition > 0.01) {
      targetSunIntensity = THREE.MathUtils.lerp(targetSunIntensity, 1.25, this.tunnelTransition);
      targetHemiIntensity = THREE.MathUtils.lerp(targetHemiIntensity, 1.55, this.tunnelTransition);
      targetMoonIntensity = THREE.MathUtils.lerp(targetMoonIntensity, 0.45, this.tunnelTransition);
    }

    this.dirLight.intensity = targetSunIntensity;
    this.hemiLight.intensity = targetHemiIntensity;
    if (this.ambientMoon) this.ambientMoon.intensity = targetMoonIntensity;

    // Hemisphere sky and ground colors
    this._targetHemiSky.copy(fromState.hemiSky).lerp(toState.hemiSky, smoothT);
    this._targetHemiGround.copy(fromState.hemiGround).lerp(toState.hemiGround, smoothT);
    this.hemiLight.color.copy(this._targetHemiSky);
    this.hemiLight.groundColor.copy(this._targetHemiGround);

    // Preserve explicit biome atmosphere (Canyon, Neo-Tokyo, Arctic, Midnight) instead of clobbering sky!
    if (this._biomeLocked && this.currentTheme && this.currentTheme !== 'cyberpunk') {
      return;
    }

    // Sky shader gradient uniforms
    if (this.skyMat && this.skyMat.uniforms) {
      this._targetSkyTop.copy(fromState.skyTop).lerp(toState.skyTop, smoothT);
      this._targetSkyMid.copy(fromState.skyMid).lerp(toState.skyMid, smoothT);
      this._targetSkyBot.copy(fromState.skyBot).lerp(toState.skyBot, smoothT);
      this.skyMat.uniforms.topColor.value.copy(this._targetSkyTop);
      this.skyMat.uniforms.midColor.value.copy(this._targetSkyMid);
      this.skyMat.uniforms.botColor.value.copy(this._targetSkyBot);
    }

    // Fog
    if (this.scene.fog) {
      this._targetFogColor.copy(fromState.fogColor).lerp(toState.fogColor, smoothT);
      if (this.tunnelTransition > 0.01) {
        this._targetFogColor.lerp(this._tunnelFogColor, this.tunnelTransition * 0.85);
      }
      this.scene.fog.color.copy(this._targetFogColor);
    }

    // Celestial Sun Disc (always cleanly framed above highway horizon & inside cameraFar!)
    if (this.sunMesh) {
      const camFar = (this.tierConfig && this.tierConfig.cameraFar) ? this.tierConfig.cameraFar : 300;
      const sunP = this.dirLight.position;
      const sunY = Math.max(24, Math.min(camFar * 0.22, Math.max(sunP.y * 0.75, camFar * 0.16)));
      this.sunMesh.position.set(-10, sunY, -Math.floor(camFar * 0.72));
      this.sunMesh.material.color.copy(this._targetSunColor);
      this.sunMesh.visible = (this.tunnelTransition < 0.85);
    }

    // Stars particle field
    if (this.stars) {
      this.stars.visible = (phaseName === 'night' || phaseName === 'sunset' || phaseName === 'dawn') && (this.tunnelTransition < 0.9);
      if (this.stars.material) {
        this.stars.material.opacity = THREE.MathUtils.lerp(fromState.starsOpacity, toState.starsOpacity, smoothT);
      }
    }
  }

  getLightingTelemetry() {
    return {
      timeOfDay: this.timeOfDay || 'day',
      cycleProgress: parseFloat((this.cycleProgress || 0).toFixed(3)),
      currentPhase: this.currentLightingPhase || 'day',
      sunIntensity: this.dirLight ? parseFloat(this.dirLight.intensity.toFixed(2)) : 0,
      sunColorHex: this.dirLight ? '#' + this.dirLight.color.getHexString() : '#000000',
      hemiIntensity: this.hemiLight ? parseFloat(this.hemiLight.intensity.toFixed(2)) : 0,
      moonIntensity: this.ambientMoon ? parseFloat(this.ambientMoon.intensity.toFixed(2)) : 0,
      isInsideTunnel: Boolean(this.isInsideTunnel),
      tunnelTransition: parseFloat((this.tunnelTransition || 0).toFixed(3)),
      tunnelSegmentCount: this.tunnelSegments ? this.tunnelSegments.length : 0,
      tunnelLightCount: this.tunnelLights ? this.tunnelLights.length : 0,
      headlightsRequired: Boolean(this.headlightsRequired)
    };
  }

  getBiomeTelemetry() {
    return {
      currentTheme: this.currentTheme,
      wetness: parseFloat((this.roadWetness || 0).toFixed(3)),
      isWetAsphalt: Boolean(this.roadWetness > 0.05),
      asphaltRoughness: parseFloat((this.roadMaterial ? this.roadMaterial.roughness : 0.35).toFixed(3)),
      asphaltMetalness: parseFloat((this.roadMaterial ? this.roadMaterial.metalness : 0.28).toFixed(3)),
      holographicBillboardsCount: this.holographicBillboards ? this.holographicBillboards.length : 0,
      hologramGlitchActive: Boolean(this.hologramGlitchTimer > 0),
      monorail: {
        active: Boolean(this.monorailTrain),
        positionZ: this.monorailTrain ? parseFloat(this.monorailTrain.position.z.toFixed(2)) : 0,
        speedKmh: this.monorailSpeed ? Math.round(this.monorailSpeed * 9) : 0,
        heightY: this.monorailTrain ? parseFloat(this.monorailTrain.position.y.toFixed(2)) : 0,
        pylonCount: this.monorailPylons ? this.monorailPylons.length : 0
      },
      soundBarriersCount: this.soundBarriers ? this.soundBarriers.length : 0,
      gantriesCount: this.gantries ? this.gantries.length : 0,
      canyon: {
        cliffsCount: this.canyonCliffs ? this.canyonCliffs.length : 0,
        archwaysCount: this.canyonArchways ? this.canyonArchways.length : 0,
        dustDevilsCount: this.dustDevils ? this.dustDevils.length : 0,
        tumbleweedsCount: this.tumbleweeds ? this.tumbleweeds.length : 0
      },
      arctic: {
        blackIcePatchesCount: this.blackIcePatches ? this.blackIcePatches.length : 0,
        playerOnBlackIce: Boolean(this.lastPlayerOnBlackIce),
        surfaceFriction: parseFloat((this.lastSurfaceFriction || 1.0).toFixed(3))
      },
      catEyes: {
        totalReflectors: this.roadReflectors ? this.roadReflectors.length : 0,
        activeGlintCount: this.activeCatEyesCount || 0
      },
      rainShaderActive: Boolean(this._rainShaderUniforms && this._rainShaderUniforms.uRainMix.value > 0.01),
      gpuParticles: Boolean(this.rainMat && this.rainMat.isShaderMaterial)
    };
  }

  // =========================================================
  // HALF-RES PLANAR ROAD REFLECTIONS (High Tier / Opt-In)
  // =========================================================
  initPlanarReflection(renderer) {
    if (!renderer || this.planarReflectionRT) return;
    const w = Math.max(200, Math.floor((window.innerWidth || 1280) * 0.35));
    const h = Math.max(120, Math.floor((window.innerHeight || 720) * 0.35));
    this.planarReflectionRT = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter
    });
    this._planarCamera = new THREE.PerspectiveCamera();
    const planeGeo = new THREE.PlaneGeometry(this.roadWidth, 160);
    planeGeo.rotateX(-Math.PI / 2);
    const planeMat = new THREE.MeshBasicMaterial({
      map: this.planarReflectionRT.texture,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.planarReflectionMesh = new THREE.Mesh(planeGeo, planeMat);
    this.planarReflectionMesh.position.set(0, 0.016, -75);
    this.planarReflectionMesh.visible = false;
    this.scene.add(this.planarReflectionMesh);
  }

  renderPlanarReflection(renderer, camera) {
    if (!renderer || !camera || !this.tierConfig?.planarReflections) {
      if (this.planarReflectionMesh) this.planarReflectionMesh.visible = false;
      return;
    }
    if (!this.planarReflectionRT) this.initPlanarReflection(renderer);
    const wetMix = Math.max(this.roadWetness || 0, this.currentTheme === 'cyberpunk' ? 0.45 : 0);
    if (wetMix <= 0.05) {
      this.planarReflectionMesh.visible = false;
      return;
    }
    this.planarReflectionMesh.visible = false;
    this._planarFrame = ((this._planarFrame || 0) + 1) & 1;
    if (this._planarFrame === 1 && this._hasRenderedPlanarOnce) {
      this.planarReflectionMesh.visible = true;
      return;
    }
    this._hasRenderedPlanarOnce = true;
    this._planarCamera.copy(camera);
    this._planarCamera.position.y = -camera.position.y;
    this._planarCamera.rotation.x = -camera.rotation.x;
    this._planarCamera.rotation.z = -camera.rotation.z;
    this._planarCamera.updateMatrixWorld();

    const prevRT = renderer.getRenderTarget();
    renderer.setRenderTarget(this.planarReflectionRT);
    renderer.clear();
    renderer.render(this.scene, this._planarCamera);
    renderer.setRenderTarget(prevRT);

    this.planarReflectionMesh.material.opacity = Math.min(0.26, wetMix * 0.24);
    this.planarReflectionMesh.visible = true;
  }

  disposePlanarReflection() {
    if (this.planarReflectionMesh) {
      this.scene.remove(this.planarReflectionMesh);
      this.planarReflectionMesh.geometry.dispose();
      this.planarReflectionMesh.material.dispose();
      this.planarReflectionMesh = null;
    }
    if (this.planarReflectionRT) {
      this.planarReflectionRT.dispose();
      this.planarReflectionRT = null;
    }
  }
}
