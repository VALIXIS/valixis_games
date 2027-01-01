// Interactive 3D Armory Weapon Turntable reusing buildGun() models from models.js.
import * as THREE from 'three';
import { buildGun } from './models.js';
import { WEAPONS } from './data.js';

export class ArmoryViewer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.pivot = null;
    this.currentModel = null;
    this.activeWeaponId = 'pistol';
    this.activeCamoHex = null;
    this.rotY = 0.65;
    this.rotX = 0.08;
    this.velY = 0;
    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.running = false;
    this.rafId = 0;
    this._lastTs = 0;
    this._boundFrame = this._frame.bind(this);
    this._init();
  }

  _init() {
    if (!this.canvas || typeof THREE.WebGLRenderer !== 'function') return;
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.45;
    } catch (err) {
      this.renderer = null;
      return;
    }

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.05, 10);
    this.camera.position.set(0, 0.08, 0.94);

    // Procedural softbox studio PMREM environment so brushed steel & brass guns gleam realistically
    try {
      if (typeof document !== 'undefined' && typeof THREE.PMREMGenerator === 'function') {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        const envCanvas = document.createElement('canvas');
        envCanvas.width = 128;
        envCanvas.height = 64;
        const ctx = envCanvas.getContext('2d');
        const bg = ctx.createLinearGradient(0, 0, 0, 64);
        bg.addColorStop(0.0, '#1e2c3a');
        bg.addColorStop(0.32, '#d8e8f4');
        bg.addColorStop(0.48, '#263236');
        bg.addColorStop(0.75, '#465448');
        bg.addColorStop(1.0, '#111618');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 128, 64);
        ctx.fillStyle = 'rgba(255,250,235,0.92)';
        ctx.fillRect(18, 6, 36, 12);
        ctx.fillStyle = 'rgba(190,232,255,0.85)';
        ctx.fillRect(78, 12, 34, 10);
        const envTex = new THREE.CanvasTexture(envCanvas);
        envTex.mapping = THREE.EquirectangularReflectionMapping;
        envTex.colorSpace = THREE.SRGBColorSpace;
        const envRT = pmrem.fromEquirectangular(envTex);
        this.scene.environment = envRT.texture;
        this.scene.environmentIntensity = 1.15;
        envTex.dispose();
        pmrem.dispose();
      }
    } catch (err) { /* ignore if PMREM unsupported */ }

    const hemi = new THREE.HemisphereLight(0xe4f1ff, 0x202a24, 1.75);
    const key = new THREE.DirectionalLight(0xfff6e8, 3.2);
    key.position.set(2.2, 2.8, 2.6);
    const fill = new THREE.DirectionalLight(0xb8d8ff, 1.85);
    fill.position.set(-2.4, 1.1, 1.6);
    const rim = new THREE.DirectionalLight(0xc8ff94, 1.6);
    rim.position.set(-1.6, 0.9, -2.0);
    this.scene.add(hemi, key, fill, rim);

    // Subtle studio turntable ring
    const ringGeo = new THREE.RingGeometry(0.32, 0.345, 48);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x9dff4d, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.18;
    this.scene.add(ring);

    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);

    this.setWeapon(this.activeWeaponId, this.activeCamoHex);
    this._bindDrag();
  }

  _bindDrag() {
    if (!this.canvas) return;
    const onDown = (x, y) => { this.dragging = true; this.lastX = x; this.lastY = y; this.velY = 0; };
    const onMove = (x, y) => {
      if (!this.dragging) return;
      const dx = x - this.lastX;
      const dy = y - this.lastY;
      this.lastX = x;
      this.lastY = y;
      this.rotY += dx * 0.012;
      this.rotX = Math.max(-0.45, Math.min(0.45, this.rotX + dy * 0.008));
      this.velY = dx * 0.06;
    };
    const onUp = () => { this.dragging = false; };

    this.canvas.addEventListener('mousedown', (e) => onDown(e.clientX, e.clientY));
    window.addEventListener('mousemove', (e) => onMove(e.clientX, e.clientY));
    window.addEventListener('mouseup', onUp);

    this.canvas.addEventListener('touchstart', (e) => {
      if (e.touches[0]) onDown(e.touches[0].clientX, e.touches[0].clientY);
      e.preventDefault();
    }, { passive: false });
    this.canvas.addEventListener('touchmove', (e) => {
      if (e.touches[0]) onMove(e.touches[0].clientX, e.touches[0].clientY);
      e.preventDefault();
    }, { passive: false });
    this.canvas.addEventListener('touchend', onUp);
  }

  setWeapon(weaponId, camoHex = null) {
    this.activeWeaponId = weaponId || 'pistol';
    this.activeCamoHex = camoHex;
    if (!this.pivot) return;
    if (this.currentModel) {
      this.pivot.remove(this.currentModel);
      this.currentModel = null;
    }
    const model = buildGun(this.activeWeaponId);
    // Strip first-person gloved hands & sleeve cuffs on the turntable display
    const toRemove = [];
    model.traverse((obj) => {
      if (obj.userData && (obj.userData.isHand || obj.userData.isHandPart)) toRemove.push(obj);
    });
    for (const h of toRemove) {
      if (h.parent) h.parent.remove(h);
    }
    // Center model cleanly on turntable
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.2);
    const fitScale = 0.62 / maxDim;
    model.position.sub(center);
    const holder = new THREE.Group();
    holder.scale.setScalar(fitScale);
    holder.add(model);
    this.currentModel = holder;
    this.pivot.add(holder);
    this.applyCamo(camoHex);
  }

  setAttachment(attId = null) {
    if (!this.currentModel) return;
    this.currentModel.traverse((obj) => {
      if (obj.userData && obj.userData.attachmentId) {
        obj.visible = obj.userData.attachmentId === attId;
      }
    });
  }

  applyCamo(camoHex) {
    this.activeCamoHex = camoHex;
    if (!this.currentModel) return;
    this.currentModel.traverse((obj) => {
      if (obj.userData && (obj.userData.isHeatPart || obj.userData.isHand || obj.userData.isHandPart)) return;
      if (obj.isMesh && obj.material && obj.material.color) {
        if (obj.material.userData && obj.material.userData.isNoCamo) return;
        if (obj.userData.armoryBaseHex === undefined) {
          obj.userData.armoryBaseHex = obj.material.color.getHex();
          obj.userData.armoryBaseMetal = obj.material.metalness ?? 0.4;
          obj.userData.armoryBaseRough = obj.material.roughness ?? 0.45;
          obj.material = obj.material.clone();
        }
        obj.material.color.setHex(camoHex !== null && camoHex !== undefined ? camoHex : obj.userData.armoryBaseHex);
        if (camoHex === 0xd4af37 || camoHex === 0xe8b923) {
          obj.material.metalness = 0.88;
          obj.material.roughness = 0.24;
        } else if (camoHex === null || camoHex === undefined) {
          obj.material.metalness = obj.userData.armoryBaseMetal;
          obj.material.roughness = obj.userData.armoryBaseRough;
        }
      }
    });
  }

  resize() {
    if (!this.renderer || !this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(200, Math.floor(rect.width));
    const h = Math.max(140, Math.floor(rect.height));
    this.renderer.setSize(w, h, false);
    if (this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
  }

  start() {
    if (!this.renderer || this.running) return;
    this.running = true;
    this.resize();
    this._lastTs = performance.now();
    this.rafId = requestAnimationFrame(this._boundFrame);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
  }

  _frame(now) {
    if (!this.running) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this._lastTs) / 1000));
    this._lastTs = now;
    if (!this.dragging) {
      if (Math.abs(this.velY) > 0.01) {
        this.rotY += this.velY * dt;
        this.velY *= Math.exp(-5 * dt);
      } else {
        this.rotY += dt * 0.42;
      }
    }
    if (this.pivot) {
      this.pivot.rotation.set(this.rotX, this.rotY, 0);
      this.pivot.position.y = Math.sin(now * 0.002) * 0.01;
    }
    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this._boundFrame);
  }
}

export function weaponDisplayStats(weaponId) {
  const def = WEAPONS.find((w) => w.id === weaponId) || WEAPONS[0];
  const dmgTotal = def.damage * (def.pellets || 1);
  return {
    def,
    bars: [
      ['DAMAGE', Math.min(100, Math.round((dmgTotal / 145) * 100)), def.pellets > 1 ? `${def.damage}x${def.pellets}` : String(def.damage)],
      ['FIRE RATE', Math.min(100, Math.round((def.rpm / 900) * 100)), `${def.rpm}`],
      ['MAGAZINE', Math.min(100, Math.round((def.magSize / 75) * 100)), `${def.magSize}`],
      ['RANGE', Math.min(100, Math.round((def.falloffEnd / 120) * 100)), `${def.falloffEnd}m`],
      ['CONTROL', Math.min(100, Math.round((1 - Math.min(1, def.recoil / 6)) * 100)), def.recoil <= 1.2 ? 'HIGH' : def.recoil <= 3.5 ? 'MED' : 'HEAVY'],
    ],
  };
}
