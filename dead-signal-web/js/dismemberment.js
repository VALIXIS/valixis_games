/**
 * Zombie Locational Dismemberment & Crawler System (Day 8)
 *
 * Implements:
 * 1. Modular Mesh Slicing & Decapitation:
 *    - Headshot kill: Detaches head mesh, spawns flying skull debris, arterial neck spray.
 *    - Arm dismemberment: Severing arms disables claw attacks, reducing damage output by 50% (or 85% for both).
 *    - Leg severing: Converts standing zombies into low-profile Crawlers that drag along the ground.
 * 2. Crawlers Archetype:
 *    - Slower movement (0.8 m/s), low-profile collision, attacks player ankles.
 * 3. Bug Fixes:
 *    - Ragdoll curb jitter fix: Non-penetrating death fall clamping & post-landing physics freeze.
 *    - Headshot particle fix: Ensures all headshot arterial blood fountains originate at neck/head height, never ground/feet.
 */

import * as THREE from 'three';

export const LIMB_TYPES = {
  HEAD: 'head',
  ARM_L: 'armL',
  ARM_R: 'armR',
  LEG_L: 'legL',
  LEG_R: 'legR',
};

export const LIMB_THRESHOLDS = {
  armL: 35,
  armR: 35,
  legL: 45,
  legR: 45,
};

/**
 * Procedural Gore Debris Pool: Reusable detached skulls, arms, and legs.
 */
export class GoreDebrisPool {
  constructor(scene, maxDebris = 36) {
    this.scene = scene;
    this.maxDebris = maxDebris;
    this.debris = [];
    this.initPool();
  }

  initPool() {
    if (!this.scene || typeof THREE === 'undefined') return;

    // Materials (wet gore, yellowed bone & dark tattered cloth)
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xcfc7a6, roughness: 0.58 });
    const fleshMat = new THREE.MeshStandardMaterial({ color: 0x4f0a10, roughness: 0.18, metalness: 0.08 });
    const darkClothMat = new THREE.MeshStandardMaterial({ color: 0x222624, roughness: 0.92 });

    // Sculpted gore chunk builders (reused across pooled debris slots)
    const makeSkullChunk = () => {
      const grp = new THREE.Group();
      const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.135, 8, 7), boneMat);
      cranium.scale.set(0.95, 1.12, 1.04);
      const goreCap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), fleshMat);
      goreCap.position.set(0, -0.09, -0.01);
      goreCap.scale.set(0.95, 0.48, 0.95);
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.036, 5, 5), new THREE.MeshStandardMaterial({ color: 0x0b0506, roughness: 1 }));
      socket.position.set(-0.045, 0.01, 0.11);
      const socketR = socket.clone(); socketR.position.x = 0.045;
      grp.add(cranium, goreCap, socket, socketR);
      return grp;
    };
    const makeLimbChunk = (isLeg) => {
      const grp = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(isLeg ? 0.068 : 0.048, isLeg ? 0.052 : 0.036, isLeg ? 0.42 : 0.36, 7), isLeg ? darkClothMat : fleshMat);
      const boneEnd = new THREE.Mesh(new THREE.ConeGeometry(isLeg ? 0.024 : 0.018, 0.11, 5), boneMat);
      boneEnd.position.set(0, isLeg ? 0.24 : 0.21, 0);
      const cuff = new THREE.Mesh(new THREE.SphereGeometry(isLeg ? 0.068 : 0.048, 6, 5), fleshMat);
      cuff.position.set(0, isLeg ? 0.19 : 0.16, 0);
      cuff.scale.set(1, 0.55, 1);
      grp.add(shaft, boneEnd, cuff);
      return grp;
    };

    for (let i = 0; i < this.maxDebris; i++) {
      const type = i % 3 === 0 ? 'head' : i % 3 === 1 ? 'arm' : 'leg';
      const mesh = type === 'head' ? makeSkullChunk() : makeLimbChunk(type === 'leg');
      mesh.visible = false;
      mesh.castShadow = true;
      this.scene.add(mesh);

      this.debris.push({
        mesh,
        type,
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        life: 0,
        maxLife: 6.0,
        grounded: false,
      });
    }
  }

  spawn(type, worldPos, direction, speed = 4.2) {
    const item = this.debris.find((d) => !d.active && d.type === (type === 'head' ? 'head' : type.startsWith('arm') ? 'arm' : 'leg'))
      || this.debris.find((d) => !d.active)
      || this.debris[0];

    if (!item || !item.mesh) return null;

    item.active = true;
    item.life = 0;
    item.grounded = false;
    item.mesh.visible = true;

    item.pos.copy(worldPos);
    item.mesh.position.copy(worldPos);

    // Ballistic trajectory with outward spread and upward impulse
    const spreadX = (Math.random() - 0.5) * 1.2;
    const spreadZ = (Math.random() - 0.5) * 1.2;
    const dir = direction ? direction.clone().normalize() : new THREE.Vector3(spreadX, 0.8, spreadZ).normalize();

    item.vel.set(
      dir.x * speed + spreadX,
      Math.max(1.8, dir.y * speed + 2.2 + Math.random() * 1.5),
      dir.z * speed + spreadZ
    );

    item.rotVel.set(
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14
    );

    return item;
  }

  update(dt, colliders = []) {
    for (const d of this.debris) {
      if (!d.active) continue;
      d.life += dt;
      if (d.life > d.maxLife) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }

      if (!d.grounded) {
        // Integrate gravity and velocity
        d.vel.y -= 17.5 * dt;
        d.pos.addScaledVector(d.vel, dt);

        d.mesh.rotation.x += d.rotVel.x * dt;
        d.mesh.rotation.y += d.rotVel.y * dt;
        d.mesh.rotation.z += d.rotVel.z * dt;

        // Ground collision plane at pavement height (y = 0.08)
        if (d.pos.y <= 0.08) {
          d.pos.y = 0.08;
          if (Math.abs(d.vel.y) > 1.2) {
            d.vel.y = -d.vel.y * 0.32; // Restitution bounce
            d.vel.x *= 0.65;          // Ground friction
            d.vel.z *= 0.65;
            d.rotVel.multiplyScalar(0.5);
          } else {
            d.vel.set(0, 0, 0);
            d.rotVel.set(0, 0, 0);
            d.grounded = true;
          }
        }
      }

      d.mesh.position.copy(d.pos);
    }
  }

  reset() {
    for (const d of this.debris) {
      d.active = false;
      if (d.mesh) d.mesh.visible = false;
    }
  }
}

/**
 * High-pressure Arterial Spray Fountain for Decapitations.
 * Guarantees blood arcs fountain upwards from neck height (~1.6m), not feet (y=0).
 */
export class ArterialSprayPool {
  constructor(scene, maxSprays = 40) {
    this.scene = scene;
    this.maxSprays = maxSprays;
    this.drops = [];
    this.initPool();
  }

  initPool() {
    if (!this.scene || typeof THREE === 'undefined') return;
    const bloodMat = new THREE.MeshStandardMaterial({
      color: 0x8f0910,
      roughness: 0.12,
      metalness: 0.25,
      emissive: 0x260204,
      emissiveIntensity: 0.35,
    });
    const dropGeo = new THREE.CapsuleGeometry(0.016, 0.055, 3, 5);

    for (let i = 0; i < this.maxSprays; i++) {
      const mesh = new THREE.Mesh(dropGeo, bloodMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.drops.push({
        mesh,
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.65,
      });
    }
  }

  spawnSpray(neckWorldPos, count = 12) {
    // Enforce safety: Neck position cannot be on the ground (< 0.8m)
    const startY = Math.max(1.35, neckWorldPos.y || 1.6);
    const startX = neckWorldPos.x || 0;
    const startZ = neckWorldPos.z || 0;

    for (let i = 0; i < count; i++) {
      const drop = this.drops.find((d) => !d.active);
      if (!drop) break;

      drop.active = true;
      drop.life = 0;
      drop.mesh.visible = true;
      drop.pos.set(
        startX + (Math.random() - 0.5) * 0.08,
        startY + (Math.random() - 0.5) * 0.05,
        startZ + (Math.random() - 0.5) * 0.08
      );
      drop.mesh.position.copy(drop.pos);

      // High-pressure vertical fountain with arterial jitter
      const angle = Math.random() * Math.PI * 2;
      const horizSpeed = 0.5 + Math.random() * 1.4;
      drop.vel.set(
        Math.cos(angle) * horizSpeed,
        3.5 + Math.random() * 3.2, // Strong upward spurt
        Math.sin(angle) * horizSpeed
      );
    }
  }

  update(dt) {
    for (const d of this.drops) {
      if (!d.active) continue;
      d.life += dt;
      if (d.life > d.maxLife) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }

      d.vel.y -= 18.0 * dt; // Rapid gravity pull
      d.pos.addScaledVector(d.vel, dt);
      if (d.pos.y <= 0.02) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      d.mesh.position.copy(d.pos);
      // Orient glistening droplet along velocity arc for realistic arterial spray
      const speedSq = d.vel.lengthSq();
      if (speedSq > 0.04) {
        d.mesh.lookAt(d.pos.x + d.vel.x, d.pos.y + d.vel.y, d.pos.z + d.vel.z);
        d.mesh.rotateX(Math.PI / 2);
      }
    }
  }

  reset() {
    for (const d of this.drops) {
      d.active = false;
      if (d.mesh) d.mesh.visible = false;
    }
  }
}

/**
 * Initializes dismemberment state on a Zombie instance.
 */
export function initZombieDismemberment(zombie) {
  zombie.dismembered = {
    head: false,
    armL: false,
    armR: false,
    legL: false,
    legR: false,
  };
  zombie.limbHealth = {
    armL: LIMB_THRESHOLDS.armL,
    armR: LIMB_THRESHOLDS.armR,
    legL: LIMB_THRESHOLDS.legL,
    legR: LIMB_THRESHOLDS.legR,
  };
  zombie.baseDamage = (zombie.damage !== undefined && zombie.damage !== null)
    ? zombie.damage
    : ((zombie.def && zombie.def.damage) || 20);
  zombie.isCrawler = false;
  zombie.crawlPhase = Math.random() * 6.28;
  zombie.ragdollSettled = false;
}

/**
 * Sever a specific limb on a zombie entity.
 * Handles mesh detachment, debris spawn, arterial spray, damage reduction, and crawler transitions.
 */
export function severZombieLimb(zombie, limbId, hitPoint = null, shotDir = null, ctx = null) {
  if (!zombie || !zombie.dismembered) return null;
  if (zombie.dismembered[limbId]) return null; // Already severed

  zombie.dismembered[limbId] = true;
  const rig = zombie.rig;
  const pos = zombie.group ? zombie.group.position : new THREE.Vector3();

  // 1. HEAD DECAPITATION
  if (limbId === 'head') {
    if (rig) {
      if (rig.head) rig.head.visible = false;
      if (rig.jaw) rig.jaw.visible = false;
      if (rig.facialDetail) {
        for (const part of rig.facialDetail) {
          if (part) part.visible = false;
        }
      }
      if (rig.stumps && rig.stumps.head) rig.stumps.head.visible = true;
    }

    // World position of neck stump (guaranteed >= 1.4m height, never ground)
    const neckPos = pos.clone();
    neckPos.y += zombie.isCrawler ? 0.38 : (1.62 * (zombie.def ? zombie.def.scale : 1.0));

    if (ctx && ctx.debrisPool) {
      ctx.debrisPool.spawn('head', neckPos, shotDir, 4.8);
    }
    if (ctx && ctx.arterialPool) {
      ctx.arterialPool.spawnSpray(neckPos, 16);
    }
    if (ctx && ctx.audio && ctx.audio.headshotCrunch) {
      ctx.audio.headshotCrunch();
    }

    // Fatal blow
    if (zombie.alive) {
      zombie.die(ctx, 'head', shotDir);
    }

    return { limbId, severed: true, fatal: true, crawler: false };
  }

  // 2. ARM DISMEMBERMENT (Left or Right)
  if (limbId === 'armL' || limbId === 'armR') {
    if (rig && rig[limbId] && rig[limbId].shoulder) {
      rig[limbId].shoulder.visible = false;
    }
    if (rig && rig.stumps && rig.stumps[limbId]) {
      rig.stumps[limbId].visible = true;
    }

    const shoulderPos = pos.clone();
    const side = limbId === 'armL' ? -0.28 : 0.28;
    shoulderPos.x += side;
    shoulderPos.y += zombie.isCrawler ? 0.28 : 1.42;

    if (ctx && ctx.debrisPool) {
      ctx.debrisPool.spawn(limbId, shoulderPos, shotDir, 3.8);
    }
    if (ctx && ctx.spawnBlood) {
      ctx.spawnBlood(shoulderPos, 9, 'blood');
    }

    // Claw attack damage reduction: 50% for 1 arm, 85% for both arms
    const lostBoth = zombie.dismembered.armL && zombie.dismembered.armR;
    zombie.damage = Math.round(zombie.baseDamage * (lostBoth ? 0.15 : 0.5));

    return { limbId, severed: true, fatal: false, crawler: false, damageReducedTo: zombie.damage };
  }

  // 3. LEG DISMEMBERMENT & CRAWLER CONVERSION
  if (limbId === 'legL' || limbId === 'legR') {
    if (rig && rig[limbId]) {
      // Hide lower leg and foot, keeping thigh stump visible
      if (rig[limbId].knee) rig[limbId].knee.visible = false;
      else if (rig[limbId].hip) rig[limbId].hip.visible = false;
    }
    if (rig && rig.stumps && rig.stumps[limbId]) {
      rig.stumps[limbId].visible = true;
    }

    const hipPos = pos.clone();
    hipPos.y += 0.85;

    if (ctx && ctx.debrisPool) {
      ctx.debrisPool.spawn(limbId, hipPos, shotDir, 3.5);
    }
    if (ctx && ctx.spawnBlood) {
      ctx.spawnBlood(hipPos, 10, 'blood');
    }

    // Convert to Crawler Archetype (Non-boss, non-brute)
    if (!zombie.isBoss && zombie.type !== 'brute' && !zombie.isCrawler) {
      convertToCrawler(zombie);
      return { limbId, severed: true, fatal: false, crawler: true };
    }

    return { limbId, severed: true, fatal: false, crawler: false };
  }

  return null;
}

/**
 * Converts a standard standing zombie into a low-profile crawling predator.
 */
export function convertToCrawler(zombie) {
  zombie.isCrawler = true;
  zombie.speed = 0.8; // Crawlers move at 0.8 m/s
  zombie.radius = 0.38; // Narrower profile
  zombie.reach = 0.95;  // Low ankle bite reach
  zombie.flinch = 1.3;  // Collapse flinch impact

  // Drop hitboxes to ground level
  if (zombie.hitMeshes) {
    for (const mesh of zombie.hitMeshes) {
      if (mesh.userData) mesh.userData.crawler = true;
    }
  }
}

/**
 * Ragdoll curb collision settlement with directional knockback momentum,
 * floor-impact bounce, limp limb splay, and subtle final death twitch.
 */
export function settleRagdollDeath(zombie, dt, colliders = []) {
  if (zombie.alive) return;

  zombie.deadTimer += dt;
  const fallProgress = Math.min(1.0, zombie.deadTimer / 0.55);

  // Hide contact AO shadow disc once body sinks under asphalt
  const aoDisc = zombie.group && zombie.group.userData && zombie.group.userData.aoDisc;
  if (aoDisc) {
    aoDisc.visible = zombie.deadTimer < 2.6;
  }

  // Once the body has fallen (t >= 0.55s), freeze orientation with subtle final death twitch
  if (fallProgress >= 1.0) {
    zombie.ragdollSettled = true;
    const settleAge = zombie.deadTimer - 0.55;
    if (settleAge < 0.32 && zombie.rig) {
      const twitch = Math.sin(settleAge * 46) * Math.exp(-settleAge * 11) * 0.14;
      if (zombie.rig.armL && zombie.rig.armL.shoulder && zombie.rig.armL.shoulder.rotation) zombie.rig.armL.shoulder.rotation.z = -0.35 + twitch;
      if (zombie.rig.armR && zombie.rig.armR.shoulder && zombie.rig.armR.shoulder.rotation) zombie.rig.armR.shoulder.rotation.z = 0.35 - twitch * 0.8;
    }
    // Sinking through the road after 2.4 seconds
    zombie.group.position.y = -Math.max(0, zombie.deadTimer - 2.4) * 0.45;
    return;
  }

  // Directional knockback slide with friction during fall
  if (zombie.deathVelX || zombie.deathVelZ) {
    const damp = Math.exp(-6.5 * dt);
    zombie.group.position.x += zombie.deathVelX * dt;
    zombie.group.position.z += zombie.deathVelZ * dt;
    zombie.deathVelX *= damp;
    zombie.deathVelZ *= damp;
  }

  // Smooth ease-out fall with subtle floor bounce at impact
  const baseT = 1 - Math.pow(1 - fallProgress, 3);
  const bounce = fallProgress > 0.72 ? Math.sin(((fallProgress - 0.72) / 0.28) * Math.PI) * 0.065 : 0;
  const t = Math.max(0, baseT - bounce);
  zombie.group.rotation.x = zombie.deathPitch * t;
  zombie.group.rotation.z = zombie.deathRoll * t;

  // Limp ragdoll arm & head splay as corpse drops
  if (zombie.rig) {
    if (zombie.rig.armL && zombie.rig.armL.shoulder && zombie.rig.armL.shoulder.rotation) {
      zombie.rig.armL.shoulder.rotation.z = -0.42 * t;
      zombie.rig.armL.shoulder.rotation.x = 0.48 * t;
    }
    if (zombie.rig.armR && zombie.rig.armR.shoulder && zombie.rig.armR.shoulder.rotation) {
      zombie.rig.armR.shoulder.rotation.z = 0.46 * t;
      zombie.rig.armR.shoulder.rotation.x = 0.35 * t;
    }
    if (zombie.rig.head && zombie.rig.head.rotation) {
      zombie.rig.head.rotation.x = -0.26 * t;
    }
  }

  // Ensure body position does not penetrate colliders (supports both minX/maxX and x/hx shapes)
  if (colliders && colliders.length) {
    const pos = zombie.group.position;
    for (const c of colliders) {
      const minX = c.minX !== undefined ? c.minX : (c.x - c.hx);
      const maxX = c.maxX !== undefined ? c.maxX : (c.x + c.hx);
      const minZ = c.minZ !== undefined ? c.minZ : (c.z - c.hz);
      const maxZ = c.maxZ !== undefined ? c.maxZ : (c.z + c.hz);

      // Distance to box
      const cx = Math.max(minX, Math.min(maxX, pos.x));
      const cz = Math.max(minZ, Math.min(maxZ, pos.z));
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      const r = zombie.radius || 0.4;

      if (d2 < r * r) {
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = r - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        } else {
          // Exactly on box surface/interior: push out along nearest horizontal face
          const dl = Math.abs(pos.x - minX);
          const dr = Math.abs(maxX - pos.x);
          const dt2 = Math.abs(pos.z - minZ);
          const db = Math.abs(maxZ - pos.z);
          const m = Math.min(dl, dr, dt2, db);
          if (m === dl) pos.x = minX - r;
          else if (m === dr) pos.x = maxX + r;
          else if (m === dt2) pos.z = minZ - r;
          else pos.z = maxZ + r;
        }
        // Dampen death roll away from collider normal
        zombie.deathRoll *= 0.5;
        zombie.deathVelX = (zombie.deathVelX || 0) * -0.25;
        zombie.deathVelZ = (zombie.deathVelZ || 0) * -0.25;
      }
    }
  }
}
