// Diegetic ground telegraph system for boss signature moves and crowded barrel traps.
// Gives clear visual dodge cues (zero text walls) matched to exact boss.js hitboxes.
import * as THREE from 'three';
import { BUTCHER_CONFIG, HOWLER_CONFIG } from './boss.js';

/** Pure math description of a boss ability telegraph transform (Node-testable). */
export function computeTelegraphTransform(boss, kind) {
  if (!boss || !boss.group || !boss.group.position) return null;
  const x = boss.group.position.x || 0;
  const z = boss.group.position.z || 0;
  const windup = boss.abilityWindup || 0;

  if (kind === 'slam') {
    const progress = Math.max(0, Math.min(1, windup / 0.85));
    return { shape: 'ring', x, z, radius: 6.2, rotY: 0, progress, color: 0xff3b24 };
  }
  if (kind === 'charge') {
    const dx = boss.chargeDir ? boss.chargeDir.x : 0;
    const dz = boss.chargeDir ? boss.chargeDir.z : 1;
    const length = Math.min(18, Math.max(6, (boss.chargeSpeed || HOWLER_CONFIG.chargeSpeedMax * 0.65) * 0.95));
    const progress = Math.max(0, Math.min(1, windup / 0.7));
    return { shape: 'lane', x, z, length, width: (boss.radius || 1.1) * 2.2, rotY: Math.atan2(dx, dz), progress, color: 0xff8c24 };
  }
  if (kind === 'cleave') {
    const reach = ((boss.def && boss.def.reach) || 2.3) * 1.85;
    const progress = Math.max(0, Math.min(1, windup / 0.75));
    return {
      shape: 'arc',
      x,
      z,
      radius: reach,
      arcRad: (BUTCHER_CONFIG.bladeArcDeg * Math.PI) / 180,
      rotY: boss.group.rotation ? boss.group.rotation.y : 0,
      progress,
      color: 0xff1e38,
    };
  }
  if (kind === 'sonic_scream') {
    const progress = Math.max(0, Math.min(1, windup / 0.85));
    return { shape: 'ring', x, z, radius: 10.5, rotY: 0, progress, color: 0xff33aa };
  }
  return null;
}

export class BossTelegraphSystem {
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.ringOuter = null;
    this.ringFill = null;
    this.laneMesh = null;
    this.laneFill = null;
    this.arcMesh = null;
    this.barrelRings = [];
    if (scene && typeof THREE !== 'undefined') this._initMeshes();
  }

  _initMeshes() {
    // 1. Slam / Sonic Scream concentric ring + growing inner fill
    const rMat = new THREE.MeshBasicMaterial({
      color: 0xff3b24, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const fMat = new THREE.MeshBasicMaterial({
      color: 0xff3b24, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    this.ringOuter = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 40), rMat);
    this.ringOuter.rotation.x = -Math.PI / 2;
    this.ringOuter.position.y = 0.05;
    this.ringOuter.visible = false;

    this.ringFill = new THREE.Mesh(new THREE.CircleGeometry(1.0, 40), fMat);
    this.ringFill.rotation.x = -Math.PI / 2;
    this.ringFill.position.y = 0.04;
    this.ringFill.visible = false;

    // 2. Howler charge lane rectangle extending along +Z in local space
    const lGeo = new THREE.PlaneGeometry(1, 1);
    lGeo.translate(0, 0.5, 0);
    const lMat = new THREE.MeshBasicMaterial({
      color: 0xff8c24, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    this.laneMesh = new THREE.Mesh(lGeo, lMat);
    this.laneMesh.rotation.x = -Math.PI / 2;
    this.laneMesh.position.y = 0.045;
    this.laneMesh.visible = false;

    this.laneFill = new THREE.Mesh(lGeo, new THREE.MeshBasicMaterial({
      color: 0xffb84d, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.laneFill.rotation.x = -Math.PI / 2;
    this.laneFill.position.y = 0.05;
    this.laneFill.visible = false;

    // 3. Butcher 160-degree forward lethal blade arc wedge
    const arcRad = (BUTCHER_CONFIG.bladeArcDeg * Math.PI) / 180;
    const aGeo = new THREE.CircleGeometry(1, 24, (Math.PI - arcRad) / 2, arcRad);
    this.arcMesh = new THREE.Mesh(aGeo, new THREE.MeshBasicMaterial({
      color: 0xff1e38, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.arcMesh.rotation.x = -Math.PI / 2;
    this.arcMesh.position.y = 0.05;
    this.arcMesh.visible = false;

    this.scene.add(this.ringOuter, this.ringFill, this.laneMesh, this.laneFill, this.arcMesh);

    // 4. Pooled hazard proximity rings under barrels (up to 4 lit simultaneously)
    const bGeo = new THREE.RingGeometry(2.6, 2.85, 28);
    for (let i = 0; i < 4; i++) {
      const bm = new THREE.Mesh(bGeo, new THREE.MeshBasicMaterial({
        color: 0xff9d2e, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }));
      bm.rotation.x = -Math.PI / 2;
      bm.position.y = 0.035;
      bm.visible = false;
      this.scene.add(bm);
      this.barrelRings.push(bm);
    }
  }

  hideAll() {
    this.active = false;
    if (this.ringOuter) this.ringOuter.visible = false;
    if (this.ringFill) this.ringFill.visible = false;
    if (this.laneMesh) this.laneMesh.visible = false;
    if (this.laneFill) this.laneFill.visible = false;
    if (this.arcMesh) this.arcMesh.visible = false;
  }

  syncBoss(boss) {
    if (!boss || !boss.alive || boss.abilityState !== 'windup') {
      this.hideAll();
      return;
    }
    const kind = boss.currentAbility || boss.bossAbility;
    const spec = computeTelegraphTransform(boss, kind);
    if (!spec) {
      this.hideAll();
      return;
    }
    this.hideAll();
    this.active = true;
    const pulse = 0.65 + 0.35 * Math.sin(spec.progress * Math.PI * 6);

    if (spec.shape === 'ring' && this.ringOuter && this.ringFill) {
      this.ringOuter.visible = true;
      this.ringFill.visible = true;
      this.ringOuter.position.set(spec.x, 0.05, spec.z);
      this.ringOuter.scale.setScalar(spec.radius);
      this.ringOuter.material.color.setHex(spec.color);
      this.ringOuter.material.opacity = 0.45 + 0.45 * pulse;

      this.ringFill.position.set(spec.x, 0.04, spec.z);
      this.ringFill.scale.setScalar(Math.max(0.2, spec.radius * spec.progress));
      this.ringFill.material.color.setHex(spec.color);
      this.ringFill.material.opacity = 0.16 + spec.progress * 0.28;
    } else if (spec.shape === 'lane' && this.laneMesh && this.laneFill) {
      this.laneMesh.visible = true;
      this.laneFill.visible = true;
      this.laneMesh.position.set(spec.x, 0.045, spec.z);
      this.laneMesh.rotation.set(-Math.PI / 2, 0, -spec.rotY + Math.PI);
      this.laneMesh.scale.set(spec.width, spec.length, 1);

      this.laneFill.position.set(spec.x, 0.05, spec.z);
      this.laneFill.rotation.set(-Math.PI / 2, 0, -spec.rotY + Math.PI);
      this.laneFill.scale.set(spec.width * 0.85, Math.max(0.5, spec.length * spec.progress), 1);
    } else if (spec.shape === 'arc' && this.arcMesh) {
      this.arcMesh.visible = true;
      this.arcMesh.position.set(spec.x, 0.05, spec.z);
      this.arcMesh.rotation.set(-Math.PI / 2, 0, -spec.rotY + Math.PI);
      this.arcMesh.scale.setScalar(spec.radius);
      this.arcMesh.material.opacity = 0.18 + spec.progress * 0.42 * pulse;
    }
  }

  /** Highlight up to 4 explosive barrels when 2+ zombies crowd inside blast range. */
  syncBarrels(barrels, zombies, elapsed = 0) {
    if (!this.barrelRings.length) return;
    let slot = 0;
    if (barrels && zombies) {
      for (let i = 0; i < barrels.length && slot < this.barrelRings.length; i++) {
        const b = barrels[i];
        if (!b || !b.active || !b.mesh) continue;
        const bx = b.mesh.position.x;
        const bz = b.mesh.position.z;
        let near = 0;
        for (let j = 0; j < zombies.length; j++) {
          const z = zombies[j];
          if (!z || !z.alive || !z.group) continue;
          const dx = z.group.position.x - bx;
          const dz = z.group.position.z - bz;
          if (dx * dx + dz * dz < 22) {
            near++;
            if (near >= 2) break;
          }
        }
        if (near >= 2) {
          const ring = this.barrelRings[slot++];
          ring.visible = true;
          ring.position.set(bx, 0.04, bz);
          const p = 0.5 + 0.5 * Math.sin(elapsed * 8 + i);
          ring.scale.setScalar(0.92 + p * 0.18);
          ring.material.opacity = 0.18 + p * 0.28;
        }
      }
    }
    for (; slot < this.barrelRings.length; slot++) {
      this.barrelRings[slot].visible = false;
    }
  }
}
