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
    this.camera.position.set(0, 0.06, 0.96);

    const hemi = new THREE.HemisphereLight(0xd8f0ff, 0x162218, 1.4);
    const key = new THREE.DirectionalLight(0xf6fff0, 2.6);
    key.position.set(2, 2.5, 2.5);
    const rim = new THREE.DirectionalLight(0x9dff4d, 1.35);
    rim.position.set(-2.2, 0.8, -1.6);
    this.scene.add(hemi, key, rim);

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
      if (obj.userData && obj.userData.isHand) toRemove.push(obj);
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

  applyCamo(camoHex) {
    this.activeCamoHex = camoHex;
    if (!this.currentModel) return;
    this.currentModel.traverse((obj) => {
      if (obj.userData && obj.userData.isHeatPart) return;
      if (obj.isMesh && obj.material && obj.material.color) {
        if (obj.userData.armoryBaseHex === undefined) {
          obj.userData.armoryBaseHex = obj.material.color.getHex();
          obj.material = obj.material.clone();
        }
        obj.material.color.setHex(camoHex !== null && camoHex !== undefined ? camoHex : obj.userData.armoryBaseHex);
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
