// Pooled tactile combat VFX for Dead Signal Web:
// volumetric bullet tracer streaks, rising muzzle smoke wisps, and close-kill lens gore gating.
import * as THREE from 'three';
import { radialTexture } from './models.js';

/** Pure gating helper for close-kill crimson lens droplets (Node-testable). */
export function shouldTriggerLensBlood({ dist = 99, isMelee = false, goreLevel = 'full' } = {}) {
  if (goreLevel === 'off') return false;
  return !!isMelee || dist <= 3.4;
}

const _fxMid = new THREE.Vector3();
const _fxDir = new THREE.Vector3();
const _fxUp = new THREE.Vector3(0, 1, 0);

export class CombatFxSystem {
  constructor(scene, maxTracers = 16, maxSmoke = 22) {
    this.scene = scene;
    this.maxTracers = maxTracers;
    this.maxSmoke = maxSmoke;
    this.tracers = [];
    this.smoke = [];
    this.tracerCursor = 0;
    this.smokeCursor = 0;
    this.fxScale = 1;
    if (scene && typeof THREE !== 'undefined') this._initPools();
  }

  _initPools() {
    // Volumetric tapered glowing streaks (visible on HiDPI & ANGLE unlike 1px WebGL lines!)
    const streakGeo = new THREE.CylinderGeometry(0.011, 0.004, 1, 5);
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0xffdf9e, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    for (let i = 0; i < this.maxTracers; i++) {
      const m = new THREE.Mesh(streakGeo, streakMat.clone());
      m.visible = false;
      m.frustumCulled = false;
      this.scene.add(m);
      this.tracers.push({ mesh: m, life: 0, maxLife: 0.085 });
    }

    const smokeTex = radialTexture('rgba(210,214,208,0.42)', 'rgba(210,214,208,0)');
    for (let i = 0; i < this.maxSmoke; i++) {
      const mat = new THREE.SpriteMaterial({
        map: smokeTex, transparent: true, opacity: 0, depthWrite: false, color: 0xbec5be,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      this.scene.add(sp);
      this.smoke.push({ sprite: sp, vel: new THREE.Vector3(), life: 0, maxLife: 0.55, baseScale: 0.22 });
    }
  }

  spawnTracer(from, to) {
    if (!this.tracers.length) return;
    const t = this.tracers[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % this.tracers.length;
    _fxDir.subVectors(to, from);
    const dist = _fxDir.length();
    if (dist < 0.25) return;
    const streakLen = Math.min(dist, Math.max(1.8, Math.min(8.5, dist * 0.48)));
    _fxDir.normalize();
    _fxMid.copy(to).addScaledVector(_fxDir, -streakLen * 0.5);

    t.mesh.position.copy(_fxMid);
    t.mesh.quaternion.setFromUnitVectors(_fxUp, _fxDir);
    t.mesh.scale.set(1, streakLen, 1);
    t.mesh.material.opacity = 0.92;
    t.mesh.visible = true;
    t.life = t.maxLife;
  }

  spawnSmoke(origin, aimDir = null, scale = 1) {
    if (!this.smoke.length || this.fxScale <= 0) return;
    const s = this.smoke[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % this.smoke.length;
    s.sprite.position.copy(origin);
    s.baseScale = (0.16 + Math.random() * 0.14) * scale;
    s.sprite.scale.setScalar(s.baseScale);
    s.sprite.material.opacity = 0.42;
    s.sprite.visible = true;
    s.vel.set(
      (aimDir ? aimDir.x * 1.15 : 0) + (Math.random() - 0.5) * 0.45,
      0.7 + Math.random() * 0.65,
      (aimDir ? aimDir.z * 1.15 : 0) + (Math.random() - 0.5) * 0.45,
    );
    s.maxLife = 0.42 + Math.random() * 0.28;
    s.life = s.maxLife;
  }

  update(dt) {
    for (let i = 0; i < this.tracers.length; i++) {
      const t = this.tracers[i];
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.mesh.visible = false;
      } else {
        t.mesh.material.opacity = (t.life / t.maxLife) * 0.92;
      }
    }
    for (let i = 0; i < this.smoke.length; i++) {
      const s = this.smoke[i];
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.sprite.visible = false;
      } else {
        const k = 1 - s.life / s.maxLife;
        s.sprite.position.addScaledVector(s.vel, dt);
        s.vel.multiplyScalar(Math.max(0, 1 - dt * 2.2));
        s.sprite.scale.setScalar(s.baseScale * (1 + k * 2.4));
        s.sprite.material.opacity = (1 - k) * 0.34;
      }
    }
  }

  reset() {
    for (const t of this.tracers) { t.life = 0; t.mesh.visible = false; }
    for (const s of this.smoke) { s.life = 0; s.sprite.visible = false; }
  }
}
