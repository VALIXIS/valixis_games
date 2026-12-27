// Environmental horror atmosphere for Dead Signal Web:
// police lightbar strobes, flickering emergency signs, ground mist sheets, and
// Relay 09 opening beacon. Pure math helpers run cleanly in Node unit tests.
import * as THREE from 'three';
import { radialTexture } from './models.js';

/** Alternating red/blue police cruiser strobe curve (0..1 per channel). */
export function policeStrobeIntensities(t = 0) {
  const cyc = ((t % 1.15) + 1.15) % 1.15;
  const redDouble = (cyc < 0.09 || (cyc > 0.14 && cyc < 0.23)) ? 1 : 0;
  const blueDouble = ((cyc > 0.56 && cyc < 0.65) || (cyc > 0.7 && cyc < 0.79)) ? 1 : 0;
  const red = redDouble ? 1 : Math.max(0, 0.14 - Math.abs(cyc - 0.16) * 0.4);
  const blue = blueDouble ? 1 : Math.max(0, 0.14 - Math.abs(cyc - 0.68) * 0.4);
  return {
    red: Math.max(0, Math.min(1, red)),
    blue: Math.max(0, Math.min(1, blue)),
  };
}

/** Deterministic faulty fluorescent / neon sign flicker multiplier (0.12..1.0). */
export function flickerFactor(t = 0, seed = 1) {
  const s = Math.sin(t * 7.3 + seed * 3.1) * 0.5 + 0.5;
  const buzz = Math.sin(t * 38.7 + seed * 11.4) * 0.5 + 0.5;
  if (s > 0.88 && buzz < 0.35) return 0.16;
  if (s > 0.72 && buzz < 0.12) return 0.38;
  return 0.78 + 0.22 * (Math.sin(t * 1.9 + seed) * 0.5 + 0.5);
}

/** Subtle drifting mist motion offset (bounded, zero drift blow-up). */
export function mistDriftOffset(t = 0, phase = 0, radius = 1.6) {
  return {
    x: Math.sin(t * 0.21 + phase) * radius,
    z: Math.cos(t * 0.17 + phase * 1.3) * radius * 0.85,
    alpha: 0.14 + 0.06 * (Math.sin(t * 0.42 + phase * 0.7) * 0.5 + 0.5),
  };
}

export class AtmosphereDirector {
  constructor(scene) {
    this.scene = scene;
    this.elapsed = 0;
    this.fxScale = 1;
    this.strobeGroup = null;
    this.redLight = null;
    this.blueLight = null;
    this.redLens = null;
    this.blueLens = null;
    this.beaconLight = null;
    this.beaconCore = null;
    this.mistSheets = [];
    if (scene && typeof THREE !== 'undefined') {
      this._buildStrobeCruiserAccent();
      this._buildRelayBeacon();
      this._buildGroundMist();
    }
  }

  _buildStrobeCruiserAccent() {
    // Framed left of the opening Frame-1 sightline (spawn at 0,0,20 facing +Z!)
    const grp = new THREE.Group();
    grp.position.set(-5.6, 0, 27.5);
    grp.rotation.y = 0.36;

    const barMat = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.6, metalness: 0.55 });
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 1.32), barMat);
    housing.position.set(0, 1.64, 0);
    grp.add(housing);

    const redMat = new THREE.MeshBasicMaterial({ color: 0xff2238 });
    const blueMat = new THREE.MeshBasicMaterial({ color: 0x1f7eff });
    this.redLens = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.42), redMat);
    this.redLens.position.set(0, 1.65, -0.38);
    this.blueLens = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.42), blueMat);
    this.blueLens.position.set(0, 1.65, 0.38);
    grp.add(this.redLens, this.blueLens);

    // Subtle police lightbar point lights (shadow-free, short range for wet reflections)
    this.redLight = new THREE.PointLight(0xff2840, 12, 18, 1.6);
    this.redLight.position.set(-0.3, 1.85, -0.4);
    this.blueLight = new THREE.PointLight(0x2884ff, 12, 18, 1.6);
    this.blueLight.position.set(0.3, 1.85, 0.4);
    grp.add(this.redLight, this.blueLight);

    // Ground reflection glow decals so strobes still pop on Low/Potato FX
    const glowGeo = new THREE.CircleGeometry(3.4, 16);
    const redGlowMat = new THREE.MeshBasicMaterial({
      color: 0xff1e33, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const blueGlowMat = new THREE.MeshBasicMaterial({
      color: 0x1c78ff, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.redFloor = new THREE.Mesh(glowGeo, redGlowMat);
    this.redFloor.rotation.x = -Math.PI / 2;
    this.redFloor.position.set(1.2, 0.03, -1.2);
    this.blueFloor = new THREE.Mesh(glowGeo, blueGlowMat);
    this.blueFloor.rotation.x = -Math.PI / 2;
    this.blueFloor.position.set(1.8, 0.03, 1.2);
    grp.add(this.redFloor, this.blueFloor);

    this.scene.add(grp);
    this.strobeGroup = grp;
  }

  _buildRelayBeacon() {
    // Distant Relay 09 pulsing green landmark beacon dead-center down the +Z spawn avenue.
    const mast = new THREE.Group();
    mast.position.set(0, 0, 44);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.14, 7.6, 6),
      new THREE.MeshStandardMaterial({ color: 0x2a3136, roughness: 0.72, metalness: 0.55 })
    );
    pole.position.y = 3.8;
    mast.add(pole);

    const coreMat = new THREE.MeshBasicMaterial({ color: 0x8eff4d });
    this.beaconCore = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), coreMat);
    this.beaconCore.position.y = 7.7;
    mast.add(this.beaconCore);

    this.beaconLight = new THREE.PointLight(0x88ff4d, 9, 24, 1.5);
    this.beaconLight.position.set(0, 7.6, 0);
    mast.add(this.beaconLight);

    this.scene.add(mast);
  }

  _buildGroundMist() {
    const tex = radialTexture('rgba(155,185,205,0.45)', 'rgba(155,185,205,0)');
    const spots = [
      [0, 26], [-5, 32], [6, 30], [-8, 38], [7, 38], [0, 40],
      [-10, 16], [10, 14], [-4, 10], [5, 10], [0, 20], [-10, 24],
    ];
    const geo = new THREE.PlaneGeometry(11, 11);
    for (let i = 0; i < spots.length; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        color: 0x98b6cc,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      });
      const sheet = new THREE.Mesh(geo, mat);
      sheet.rotation.x = -Math.PI / 2;
      sheet.position.set(spots[i][0], 0.18 + (i % 3) * 0.14, spots[i][1]);
      this.scene.add(sheet);
      this.mistSheets.push({ mesh: sheet, baseX: spots[i][0], baseZ: spots[i][1], phase: i * 1.13 });
    }
  }

  setQuality(fxScale = 1) {
    this.fxScale = fxScale;
    const showMist = fxScale > 0;
    for (let i = 0; i < this.mistSheets.length; i++) {
      this.mistSheets[i].mesh.visible = showMist && (fxScale >= 0.8 || i % 2 === 0);
    }
    if (this.redLight) this.redLight.visible = fxScale > 0;
    if (this.blueLight) this.blueLight.visible = fxScale > 0;
  }

  update(dt, blackout = false) {
    this.elapsed += dt;
    const t = this.elapsed;

    const s = policeStrobeIntensities(t);
    const boost = blackout ? 1.45 : 1.0;
    if (this.redLight) this.redLight.intensity = s.red * 16 * boost;
    if (this.blueLight) this.blueLight.intensity = s.blue * 16 * boost;
    if (this.redLens) this.redLens.material.color.setRGB(0.2 + s.red * 0.8, 0.04, 0.08);
    if (this.blueLens) this.blueLens.material.color.setRGB(0.05, 0.16 + s.blue * 0.35, 0.25 + s.blue * 0.75);
    if (this.redFloor) this.redFloor.material.opacity = s.red * (blackout ? 0.26 : 0.16);
    if (this.blueFloor) this.blueFloor.material.opacity = s.blue * (blackout ? 0.26 : 0.16);

    if (this.beaconCore && this.beaconLight) {
      const f = flickerFactor(t, 4.2) * (0.6 + 0.4 * Math.sin(t * 2.4));
      this.beaconLight.intensity = (blackout ? 16 : 9) * f;
      const sc = 0.8 + f * 0.45;
      this.beaconCore.scale.setScalar(sc);
    }

    if (this.fxScale > 0) {
      for (let i = 0; i < this.mistSheets.length; i++) {
        const m = this.mistSheets[i];
        if (!m.mesh.visible) continue;
        const d = mistDriftOffset(t, m.phase, 1.4);
        m.mesh.position.x = m.baseX + d.x;
        m.mesh.position.z = m.baseZ + d.z;
        m.mesh.material.opacity = d.alpha * (blackout ? 1.35 : 0.9);
      }
    }
  }
}
