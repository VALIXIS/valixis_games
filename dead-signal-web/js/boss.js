// Multi-phase boss architecture, Gatekeeper encounter mechanics,
// ballistic concrete chunk throw, and weak point spine pustule targeting.
// Designed to run in both Node.js (unit tests) and browser (runtime WebGL).

export const GATEKEEPER_PHASES = {
  PHASE_1: 1, // 100% - 60% HP: Armored Titan, Heavy Club Swings, Ground Slam
  PHASE_2: 2, // 60% - 25% HP: Enraged Berserker, Armor Shatter, +35% Speed, Concrete Rock Throw
  PHASE_3: 3, // < 25% HP: Relentless Frenzy, Runner Swarm Escort, Fast Relentless Charges
};

export const GATEKEEPER_THRESHOLDS = {
  PHASE_2: 0.60,
  PHASE_3: 0.25,
};

/**
 * Pure ballistic trajectory calculation for thrown concrete chunks.
 * Solves for initial velocity vector (vx, vy, vz) given start point,
 * target point, horizontal speed, and gravity.
 */
export function calculateRockTrajectory({
  from,
  target,
  speed = 22.0,
  gravity = 14.0,
}) {
  const dx = target.x - from.x;
  const dy = (target.y !== undefined ? target.y : 0) - (from.y !== undefined ? from.y : 1.8);
  const dz = target.z - from.z;
  const distXZ = Math.hypot(dx, dz);

  // Time of flight clamped between 0.35s and 1.35s
  const flightTime = Math.min(1.35, Math.max(0.35, distXZ / Math.max(1, speed)));

  const vx = dx / flightTime;
  const vz = dz / flightTime;
  // dy = vy * t - 0.5 * g * t^2  =>  vy = (dy + 0.5 * g * t^2) / t
  const vy = (dy + 0.5 * gravity * flightTime * flightTime) / flightTime;

  return {
    vel: { x: vx, y: vy, z: vz },
    flightTime,
    distXZ,
    gravity,
  };
}

/**
 * Sample discrete points along the rock arc for trajectory visualization or ray collision.
 */
export function sampleRockTrajectoryPoints({
  from,
  vel,
  gravity = 14.0,
  flightTime,
  steps = 10,
}) {
  const points = [];
  const dt = flightTime / steps;
  for (let i = 0; i <= steps; i++) {
    const t = i * dt;
    points.push({
      x: from.x + vel.x * t,
      y: from.y + vel.y * t - 0.5 * gravity * t * t,
      z: from.z + vel.z * t,
      t,
    });
  }
  return points;
}

/**
 * Factory for a live rock projectile.
 */
export function createRockProjectile({
  id = Math.random().toString(36).slice(2),
  from,
  target,
  damage = 48,
  aoeRadius = 3.2,
  speed = 22.0,
  gravity = 14.0,
  mesh = null,
}) {
  const traj = calculateRockTrajectory({ from, target, speed, gravity });
  const pos = {
    x: from.x,
    y: from.y !== undefined ? from.y : 1.8,
    z: from.z,
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; },
  };
  return {
    id,
    pos,
    vel: { ...traj.vel },
    gravity,
    flightTime: traj.flightTime,
    timeAlive: 0,
    radius: 0.42,
    damage,
    aoeRadius,
    active: true,
    mesh,
  };
}

/**
 * Step rock physics, ground impact, and AoE player damage.
 */
export function stepRockProjectile(rock, dt, ctx = {}) {
  if (!rock.active) return { active: false };

  rock.timeAlive += dt;
  rock.vel.y -= rock.gravity * dt;
  rock.pos.x += rock.vel.x * dt;
  rock.pos.y += rock.vel.y * dt;
  rock.pos.z += rock.vel.z * dt;

  if (rock.mesh) {
    rock.mesh.position.set(rock.pos.x, rock.pos.y, rock.pos.z);
    rock.mesh.rotation.x += dt * 4.5;
    rock.mesh.rotation.y += dt * 3.2;
  }

  const playerPos = ctx.playerPos || { x: 0, y: 0, z: 0 };
  const distToPlayer = Math.hypot(
    rock.pos.x - playerPos.x,
    (rock.pos.y || 0) - (playerPos.y || 0),
    rock.pos.z - playerPos.z
  );

  let impact = false;
  let impactReason = null;

  // Direct hit on player body
  if (distToPlayer <= rock.radius + 0.55) {
    impact = true;
    impactReason = 'player_direct';
  } else if (rock.pos.y <= 0.22) {
    // Ground impact
    impact = true;
    impactReason = 'ground';
    rock.pos.y = 0.22;
  } else if (ctx.colliders && Array.isArray(ctx.colliders)) {
    // Building / obstacle collider check
    for (const c of ctx.colliders) {
      if (
        rock.pos.x >= c.minX && rock.pos.x <= c.maxX &&
        rock.pos.z >= c.minZ && rock.pos.z <= c.maxZ &&
        rock.pos.y < (c.height || 4)
      ) {
        impact = true;
        impactReason = 'obstacle';
        break;
      }
    }
  }

  if (impact) {
    rock.active = false;
    let playerDamageDealt = 0;

    // AoE damage check
    const aoeDist = Math.hypot(rock.pos.x - playerPos.x, rock.pos.z - playerPos.z);
    if (aoeDist <= rock.aoeRadius) {
      const falloff = 1 - Math.max(0, aoeDist / rock.aoeRadius);
      playerDamageDealt = Math.round(rock.damage * (0.45 + falloff * 0.55));
      if (ctx.damagePlayer && typeof ctx.damagePlayer === 'function') {
        ctx.damagePlayer(playerDamageDealt, { type: 'rock_throw', boss: true });
      }
      if (ctx.screenShake && typeof ctx.screenShake === 'function') {
        ctx.screenShake(0.65 * falloff);
      }
    }

    if (ctx.onImpact && typeof ctx.onImpact === 'function') {
      ctx.onImpact(rock, impactReason, playerDamageDealt);
    }

    return {
      active: false,
      impact: true,
      reason: impactReason,
      impactPos: { ...rock.pos },
      playerDamageDealt,
    };
  }

  return { active: true, pos: { ...rock.pos } };
}

/**
 * Initialize Gatekeeper multi-phase attributes and weakpoint hit volume.
 */
export function initGatekeeperBoss(boss, THREE = null) {
  boss.isGatekeeper = true;
  boss.phase = GATEKEEPER_PHASES.PHASE_1;
  boss.baseSpeed = boss.speed || 1.4;
  boss.armorPlatesBroken = false;
  boss.runnerEscortSummoned = false;
  boss.canThrowRock = false;
  boss.abilityCooldownScale = 1.0;
  boss.poiseActive = true; // High poise during abilities

  // Setup sculpted dorsal spine weakpoint fissure & layered riveted riot armor
  if (THREE && boss.rig && boss.rig.hips) {
    // Dark bruised spinal tumor fissure with protruding ivory ribs (not a smooth apricot egg!)
    const pustuleMat = new THREE.MeshStandardMaterial({
      color: 0xcc4412,
      emissive: 0xd93000,
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.06,
    });
    const fissureBoneMat = new THREE.MeshStandardMaterial({ color: 0xc8bfa0, roughness: 0.6 });
    const pustuleGeo = new THREE.SphereGeometry(0.165, 12, 10);
    pustuleGeo.scale(1.08, 1.38, 0.86);
    const pustule = new THREE.Mesh(pustuleGeo, pustuleMat);
    pustule.position.set(0, 0.48, -0.175);
    pustule.rotation.x = -0.12;
    pustule.userData.part = 'weakpoint';
    pustule.userData.isWeakpoint = true;
    pustule.userData.zombie = boss;

    // External curved ribs gripping outside the glowing core (negative z = further behind back!)
    const ribGeo = new THREE.TorusGeometry(0.16, 0.02, 5, 12, Math.PI * 1.1);
    for (const ry of [-0.14, 0.02, 0.15]) {
      const rib = new THREE.Mesh(ribGeo, fissureBoneMat);
      rib.position.set(0, ry, -0.02);
      rib.rotation.set(Math.PI * 0.46, 0, Math.PI * -0.05);
      pustule.add(rib);
    }
    const subGeo = new THREE.SphereGeometry(0.088, 8, 8);
    for (const [ox, oy, oz] of [[-0.12, 0.09, -0.05], [0.12, -0.05, -0.04]]) {
      const sub = new THREE.Mesh(subGeo, pustuleMat);
      sub.position.set(ox, oy, oz);
      pustule.add(sub);
    }
    boss.rig.hips.add(pustule);

    boss.spinePustule = pustule;
    if (boss.hitMeshes && !boss.hitMeshes.includes(pustule)) {
      boss.hitMeshes.push(pustule);
    }

    // Tightly fitted layered cracked riot armor, gorget & impaled bent rebar
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0x424a50,
      metalness: 0.56,
      roughness: 0.58,
    });
    const rustMat = new THREE.MeshStandardMaterial({ color: 0x623828, metalness: 0.48, roughness: 0.72 });
    const hazardMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.65 });
    const chestPlate = new THREE.Group();
    chestPlate.position.set(0, 0.47, 0.215);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.34, 0.085), plateMat);
    chestPlate.add(slab);
    const gorget = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.11), plateMat);
    gorget.position.set(0, 0.19, -0.015);
    gorget.rotation.x = 0.28;
    chestPlate.add(gorget);
    const hazardStrip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.052, 0.025), hazardMat);
    hazardStrip.position.set(0, -0.08, 0.049);
    chestPlate.add(hazardStrip);
    const rivetGeo = new THREE.SphereGeometry(0.019, 6, 5);
    for (const [rx, ry] of [[-0.2, 0.12], [0.2, 0.12], [-0.2, -0.12], [0.2, -0.12]]) {
      const rv = new THREE.Mesh(rivetGeo, rustMat);
      rv.position.set(rx, ry, 0.046);
      chestPlate.add(rv);
    }
    const rebar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.68, 6), rustMat);
    rebar.position.set(0.24, 0.26, -0.08);
    rebar.rotation.set(0.28, 0.18, -0.44);
    chestPlate.add(rebar);

    const shoulderPlate = new THREE.Mesh(new THREE.SphereGeometry(0.165, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), plateMat);
    shoulderPlate.position.set(-0.3, 0.56, 0.01);
    shoulderPlate.rotation.z = 0.58;
    shoulderPlate.scale.set(1.0, 0.85, 1.25);

    boss.rig.hips.add(chestPlate, shoulderPlate);
    boss.armorPlates = [chestPlate, shoulderPlate];
  }

  return boss;
}

/**
 * State machine: evaluate phase transitions based on current HP ratio.
 */
export function evaluateGatekeeperPhase(boss, prevHp, curHp, ctx = {}) {
  if (!boss || !boss.isBoss) return null;
  const maxHp = boss.maxHp || 1000;
  const ratio = Math.max(0, curHp / maxHp);

  // Phase 1 -> Phase 2 Transition (HP <= 60%)
  if (boss.phase === GATEKEEPER_PHASES.PHASE_1 && ratio <= GATEKEEPER_THRESHOLDS.PHASE_2) {
    boss.phase = GATEKEEPER_PHASES.PHASE_2;
    boss.armorPlatesBroken = true;

    // Break armor plates: hide meshes and trigger debris
    if (boss.armorPlates && Array.isArray(boss.armorPlates)) {
      for (const plate of boss.armorPlates) {
        plate.visible = false;
      }
    }

    // 35% movement speed enrage boost
    if (!boss.phase2SpeedApplied) {
      boss.speed = (boss.baseSpeed || boss.speed) * 1.35;
      boss.phase2SpeedApplied = true;
    }

    // Unlock concrete chunk throw at range
    boss.canThrowRock = true;

    // Trigger visual and audio cues
    if (ctx.onPhaseTransition && typeof ctx.onPhaseTransition === 'function') {
      ctx.onPhaseTransition(boss, GATEKEEPER_PHASES.PHASE_2, {
        name: 'ENRAGED_BERSERKER',
        speedIncrease: 0.35,
      });
    }

    return {
      transition: true,
      fromPhase: GATEKEEPER_PHASES.PHASE_1,
      toPhase: GATEKEEPER_PHASES.PHASE_2,
      name: 'ENRAGED_BERSERKER',
    };
  }

  // Phase 2 -> Phase 3 Transition (HP <= 25%)
  if (boss.phase === GATEKEEPER_PHASES.PHASE_2 && ratio <= GATEKEEPER_THRESHOLDS.PHASE_3) {
    boss.phase = GATEKEEPER_PHASES.PHASE_3;
    boss.abilityCooldownScale = 0.55; // 45% faster ability cycles

    // Blazing crimson eye glow in Phase 3
    if (boss.spinePustule && boss.spinePustule.material) {
      boss.spinePustule.material.emissive.setHex(0xff0022);
      boss.spinePustule.material.emissiveIntensity = 2.4;
    }

    // Spawn runner swarm escort (3 fast runner zombies)
    let summonedCount = 0;
    if (!boss.runnerEscortSummoned) {
      boss.runnerEscortSummoned = true;
      summonedCount = 3;
      if (ctx.spawnRunnerEscort && typeof ctx.spawnRunnerEscort === 'function') {
        ctx.spawnRunnerEscort(boss, 3);
      }
    }

    if (ctx.onPhaseTransition && typeof ctx.onPhaseTransition === 'function') {
      ctx.onPhaseTransition(boss, GATEKEEPER_PHASES.PHASE_3, {
        name: 'RELENTLESS_FRENZY',
        summonedCount,
      });
    }

    return {
      transition: true,
      fromPhase: GATEKEEPER_PHASES.PHASE_2,
      toPhase: GATEKEEPER_PHASES.PHASE_3,
      name: 'RELENTLESS_FRENZY',
      summonedCount,
    };
  }

  return null;
}

/**
 * Handle weak point spine pustule rupture:
 * - Deals 2.5x critical damage
 * - Ruptures poise and inflicts 2.0s vulnerable stun
 * - Cleanly terminates any active windup (preventing animation lock)
 */
export function ruptureGatekeeperWeakpoint(boss, ctx = {}) {
  boss.staggerTimer = 2.0;
  boss.flinch = 2.0;

  // Cleanly reset any ability windup or active state
  if (typeof boss.finishAbility === 'function') {
    boss.finishAbility();
  } else {
    boss.abilityState = 'idle';
    boss.abilityWindup = 0;
    boss.abilityHits = false;
  }

  if (ctx.onWeakpointRuptured && typeof ctx.onWeakpointRuptured === 'function') {
    ctx.onWeakpointRuptured(boss);
  }

  return {
    ruptured: true,
    damageMultiplier: 2.5,
    stunDuration: 2.0,
  };
}

// ============================================================================
// DAY 13: BOSS OVERHAUL II — THE HOWLER & THE BUTCHER REWORK
// ============================================================================

export const HOWLER_CONFIG = {
  screamRadius: 22.0,       // 22m sonic pulse radius
  disorientDuration: 2.8,   // 2.8s player disorientation distortion
  frenzyDuration: 8.0,      // 8.0s horde rally frenzy sprint
  frenzySpeedMul: 1.60,     // +60% movement speed for rallied walkers
  screamCooldown: 8.5,      // 8.5s cooldown between sonic screams
  chargeSpeedMax: 18.0,     // Clamped maximum charge speed (prevents infinite speed bug)
};

export const BUTCHER_CONFIG = {
  bladeArcDeg: 160,         // 160-degree forward lethal blade arc (+/- 80 degrees)
  bladeArcHalfAngleRad: (160 * Math.PI) / 360, // ~1.396 rad (cos ≈ 0.1736)
  hookRange: 18.0,          // 18m meat hook cast distance
  hookSpeed: 28.0,          // 28 m/s chain projectile flight speed
  hookPullSpeed: 22.0,      // 22 m/s player yank speed
  hookRadius: 0.65,         // 0.65m hook grab radius
  hookDamage: 35,           // 35 damage on hook snag
  hookCooldown: 7.5,        // 7.5s meat hook cooldown
};

export const ENVIRONMENTAL_STUN = {
  duration: 3.0,            // 3.0s stun when boss charges into barricade or car wreck
};

/**
 * Check whether a target position lies inside The Butcher's lethal 160-degree blade arc.
 * Prevents The Butcher cleave from hitting players standing behind or flanking outside the arc.
 */
export function checkCleaveBladeArcHit(boss, targetPos, reachMul = 1.85, maxAngleDeg = 160) {
  if (!boss || !boss.group || !boss.group.position) {
    return { hit: false, reason: 'invalid_boss' };
  }
  const bPos = boss.group.position;
  const dx = targetPos.x - bPos.x;
  const dz = targetPos.z - bPos.z;
  const dist = Math.hypot(dx, dz);
  const maxReach = (boss.def && boss.def.reach ? boss.def.reach : 2.3) * reachMul;

  if (dist > maxReach) {
    return { hit: false, reason: 'out_of_reach', dist, maxReach };
  }

  // Forward facing vector from boss rotation
  const rotY = boss.group.rotation ? boss.group.rotation.y : 0;
  const fx = Math.sin(rotY);
  const fz = Math.cos(rotY);

  // Direction vector towards target
  const dirX = dx / Math.max(1e-4, dist);
  const dirZ = dz / Math.max(1e-4, dist);

  // Dot product between facing and to-target vector
  const dot = fx * dirX + fz * dirZ;
  const halfAngleRad = (maxAngleDeg * Math.PI) / 360;
  const threshold = Math.cos(halfAngleRad);

  if (dot < threshold) {
    const angleDeg = Math.acos(Math.max(-1, Math.min(1, dot))) * (180 / Math.PI);
    return { hit: false, reason: 'outside_blade_arc', dist, dot, angleDeg, threshold };
  }

  return { hit: true, dist, dot, threshold };
}

/**
 * Evaluates whether a charging boss has impacted a solid environmental obstacle
 * (concrete barrier, vehicle wreck, or building wall).
 * Stuns the boss for 3.0s and terminates the charge immediately.
 */
export function evaluateBossChargeObstacleImpact(boss, colliders = [], dt = 0.016, ctx = {}) {
  if (!boss || boss.abilityState !== 'active') return null;
  const pos = boss.group.position;
  const radius = boss.radius || 1.1;

  for (const c of colliders) {
    if (c.height !== undefined && c.height < 0.4) continue;
    // Check if boss bounding circle overlaps collider AABB
    const nearestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
    const nearestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
    const dx = pos.x - nearestX;
    const dz = pos.z - nearestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      // Impact detected! Terminate charge and apply 3.0s environmental crash stun
      if (typeof boss.finishAbility === 'function') {
        boss.finishAbility();
      } else {
        boss.abilityState = 'idle';
        boss.abilityWindup = 0;
        boss.abilityHits = false;
      }
      boss.staggerTimer = ENVIRONMENTAL_STUN.duration;
      boss.flinch = ENVIRONMENTAL_STUN.duration;
      boss.stunTimer = ENVIRONMENTAL_STUN.duration;
      boss.chargeSpeed = 0;

      // Nudge boss slightly out of obstacle so they don't remain clipped
      const dist = Math.sqrt(distSq);
      if (dist > 1e-4) {
        const overlap = radius - dist;
        pos.x += (dx / dist) * overlap;
        pos.z += (dz / dist) * overlap;
      }

      if (ctx.audio && typeof ctx.audio.bossCrashStun === 'function') {
        ctx.audio.bossCrashStun();
      } else if (ctx.audio && typeof ctx.audio.bossSlam === 'function') {
        ctx.audio.bossSlam();
      }

      if (ctx.onEnvironmentalStun && typeof ctx.onEnvironmentalStun === 'function') {
        ctx.onEnvironmentalStun(boss, c, ENVIRONMENTAL_STUN.duration);
      }

      return {
        impacted: true,
        stunDuration: ENVIRONMENTAL_STUN.duration,
        collider: c,
      };
    }
  }

  return null;
}

/**
 * Triggers The Howler's sonic scream:
 * - Emits a 22m shockwave pulse
 * - Disorients player with screen distortion / camera wobble
 * - Rallies all living walkers into frenzy sprint mode (+60% speed for 8.0s)
 */
export function triggerHowlerSonicScream(boss, ctx = {}) {
  if (!boss) return { screamed: false };
  const bossPos = boss.group.position;
  let disorientedPlayer = false;

  // 1. Check player proximity for disorientation
  const playerPos = ctx.playerPos || (ctx.player ? ctx.player.pos : null);
  if (playerPos) {
    const pDist = Math.hypot(playerPos.x - bossPos.x, playerPos.z - bossPos.z);
    if (pDist <= HOWLER_CONFIG.screamRadius) {
      disorientedPlayer = true;
      if (ctx.disorientPlayer && typeof ctx.disorientPlayer === 'function') {
        ctx.disorientPlayer(HOWLER_CONFIG.disorientDuration, 2.4);
      } else if (ctx.player) {
        ctx.player.distort = Math.max(ctx.player.distort || 0, 2.4);
        ctx.player.shake = Math.min(1.8, (ctx.player.shake || 0) + 1.2);
        ctx.player.disorientTimer = HOWLER_CONFIG.disorientDuration;
      }
    }
  }

  // 2. Rally all living walkers in the wave into frenzy sprint mode
  let ralliedCount = 0;
  const zombies = ctx.zombies || (ctx.game ? ctx.game.zombies : []);
  if (Array.isArray(zombies)) {
    for (const z of zombies) {
      if (z.alive && (z.type === 'walker' || (!z.isBoss && z !== boss))) {
        z.frenzyTimer = HOWLER_CONFIG.frenzyDuration;
        z.isFrenzy = true;
        ralliedCount++;
      }
    }
  }

  // 3. Audio & visual effects
  if (ctx.audio && typeof ctx.audio.bossSonicScream === 'function') {
    ctx.audio.bossSonicScream();
  }

  if (ctx.onSonicScream && typeof ctx.onSonicScream === 'function') {
    ctx.onSonicScream(boss, { disorientedPlayer, ralliedCount });
  }

  return {
    screamed: true,
    disorientedPlayer,
    ralliedCount,
    screamRadius: HOWLER_CONFIG.screamRadius,
    frenzyDuration: HOWLER_CONFIG.frenzyDuration,
  };
}

/**
 * Factory for The Butcher's meat hook chain projectile.
 */
export function createHookProjectile({
  id = Math.random().toString(36).slice(2),
  from,
  target,
  damage = BUTCHER_CONFIG.hookDamage,
  speed = BUTCHER_CONFIG.hookSpeed,
  maxRange = BUTCHER_CONFIG.hookRange,
  radius = BUTCHER_CONFIG.hookRadius,
  boss = null,
  mesh = null,
}) {
  const dx = target.x - from.x;
  const dy = (target.y !== undefined ? target.y : 1.0) - (from.y !== undefined ? from.y : 1.4);
  const dz = target.z - from.z;
  const distXZ = Math.hypot(dx, dz);
  const totalDist = Math.hypot(distXZ, dy) || 1;

  const vel = {
    x: (dx / totalDist) * speed,
    y: (dy / totalDist) * speed,
    z: (dz / totalDist) * speed,
  };

  const pos = {
    x: from.x,
    y: from.y !== undefined ? from.y : 1.4,
    z: from.z,
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; },
  };

  return {
    id,
    pos,
    startPos: { x: from.x, y: from.y !== undefined ? from.y : 1.4, z: from.z },
    vel,
    speed,
    maxRange,
    radius,
    damage,
    traveled: 0,
    state: 'flying', // 'flying' | 'hooked' | 'retracting' | 'done'
    active: true,
    boss,
    mesh,
  };
}

/**
 * Step The Butcher meat hook projectile physics, player collision, and pull.
 */
export function stepHookProjectile(hook, dt, ctx = {}) {
  if (!hook.active || hook.state === 'done') return { active: false, state: 'done' };

  const playerPos = ctx.playerPos || (ctx.player ? ctx.player.pos : { x: 0, y: 0, z: 0 });
  const bossPos = hook.boss && hook.boss.group ? hook.boss.group.position : hook.startPos;

  if (hook.state === 'flying') {
    const stepDist = hook.speed * dt;
    hook.pos.x += hook.vel.x * dt;
    hook.pos.y += hook.vel.y * dt;
    hook.pos.z += hook.vel.z * dt;
    hook.traveled += stepDist;

    if (hook.mesh) {
      hook.mesh.position.set(hook.pos.x, hook.pos.y, hook.pos.z);
    }

    // Check collision with player
    const distToPlayer = Math.hypot(
      hook.pos.x - playerPos.x,
      (hook.pos.y || 1) - (playerPos.y || 1),
      hook.pos.z - playerPos.z
    );

    if (distToPlayer <= hook.radius + 0.5) {
      // Connect! Hook latches on
      hook.state = 'hooked';
      if (ctx.damagePlayer && typeof ctx.damagePlayer === 'function') {
        ctx.damagePlayer(hook.damage, { type: 'meat_hook', boss: true });
      }
      if (ctx.onHookConnected && typeof ctx.onHookConnected === 'function') {
        ctx.onHookConnected(hook);
      }
      return { active: true, state: 'hooked', hitPlayer: true };
    }

    // Check collision with world obstacles
    if (ctx.colliders && Array.isArray(ctx.colliders)) {
      for (const c of ctx.colliders) {
        if (
          hook.pos.x >= c.minX && hook.pos.x <= c.maxX &&
          hook.pos.z >= c.minZ && hook.pos.z <= c.maxZ &&
          hook.pos.y < (c.height || 4)
        ) {
          hook.state = 'retracting';
          return { active: true, state: 'retracting', hitObstacle: true };
        }
      }
    }

    // Max range reached without contact -> retract
    if (hook.traveled >= hook.maxRange) {
      hook.state = 'retracting';
    }

    return { active: true, state: 'flying', pos: { ...hook.pos } };
  }

  if (hook.state === 'hooked') {
    // Pull player rapidly toward The Butcher
    const pullSpeed = BUTCHER_CONFIG.hookPullSpeed;
    const toBossX = bossPos.x - playerPos.x;
    const toBossZ = bossPos.z - playerPos.z;
    const distToBoss = Math.hypot(toBossX, toBossZ);

    if (distToBoss > 1.8) {
      const step = Math.min(distToBoss - 1.8, pullSpeed * dt);
      const dirX = toBossX / distToBoss;
      const dirZ = toBossZ / distToBoss;

      if (ctx.pullPlayer && typeof ctx.pullPlayer === 'function') {
        ctx.pullPlayer(dirX * step, dirZ * step);
      } else if (ctx.player && ctx.player.pos) {
        ctx.player.pos.x += dirX * step;
        ctx.player.pos.z += dirZ * step;
      }
      hook.pos.x = playerPos.x;
      hook.pos.z = playerPos.z;
      if (hook.mesh) {
        hook.mesh.position.set(hook.pos.x, hook.pos.y, hook.pos.z);
      }
      return { active: true, state: 'hooked', pulling: true, distToBoss };
    } else {
      // Arrived within melee reach of The Butcher!
      hook.state = 'done';
      hook.active = false;
      return { active: false, state: 'done', completed: true };
    }
  }

  if (hook.state === 'retracting') {
    // Retract hook back to boss
    const toBossX = bossPos.x - hook.pos.x;
    const toBossZ = bossPos.z - hook.pos.z;
    const distToBoss = Math.hypot(toBossX, toBossZ);

    if (distToBoss > 1.5) {
      const step = Math.min(distToBoss, hook.speed * 1.35 * dt);
      hook.pos.x += (toBossX / distToBoss) * step;
      hook.pos.z += (toBossZ / distToBoss) * step;
      if (hook.mesh) {
        hook.mesh.position.set(hook.pos.x, hook.pos.y, hook.pos.z);
      }
      return { active: true, state: 'retracting', distToBoss };
    } else {
      hook.state = 'done';
      hook.active = false;
      return { active: false, state: 'done' };
    }
  }

  return { active: false, state: 'done' };
}

/**
 * Initialize The Howler boss archetype with sonic scream capabilities and tell animations.
 */
export function initHowlerBoss(boss, THREE = null) {
  boss.isHowler = true;
  boss.canSonicScream = true;
  boss.screamCd = 2.0; // Ready soon after encounter start
  boss.screamRadius = HOWLER_CONFIG.screamRadius;
  boss.baseSpeed = boss.speed || 3.2;

  // Sculpted multi-ridge acoustic rib-fin crest & ruptured vocal collar (no single cone!)
  if (THREE && boss.rig && boss.rig.neck) {
    const crest = new THREE.Group();
    const finBoneMat = new THREE.MeshStandardMaterial({ color: 0xc8bfa0, roughness: 0.62 });
    const membraneMat = new THREE.MeshStandardMaterial({
      color: 0x7c1f1a,
      emissive: 0x4f0e08,
      emissiveIntensity: 0.85,
      roughness: 0.22,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 5; i++) {
      const h = 0.24 + (4 - Math.abs(i - 2) * 0.9) * 0.08;
      const spine = new THREE.Mesh(new THREE.ConeGeometry(0.022, h, 5), finBoneMat);
      const t = i - 2;
      spine.position.set(t * 0.032, 0.29 + (i === 2 ? 0.04 : 0), -0.09 - Math.abs(t) * 0.02);
      spine.rotation.set(-0.95 - i * 0.06, 0, t * -0.22);
      crest.add(spine);
    }
    const finWeb = new THREE.Mesh(new THREE.CircleGeometry(0.18, 9, 0, Math.PI), new THREE.MeshStandardMaterial({
      color: 0x451212,
      emissive: 0x2b0706,
      emissiveIntensity: 0.45,
      roughness: 0.28,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }));
    finWeb.position.set(0, 0.22, -0.14);
    finWeb.rotation.x = -0.58;
    crest.add(finWeb);
    // Darker recessed bruised larynx ring
    const larynx = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), membraneMat);
    larynx.position.set(0, 0.01, 0.072);
    larynx.scale.set(1.15, 0.72, 0.78);
    crest.add(larynx);

    boss.rig.neck.add(crest);
    boss.howlerCrest = crest;
  }

  return boss;
}

/**
 * Initialize The Butcher boss archetype with cleave blade arc and meat hook chain.
 */
export function initButcherBoss(boss, THREE = null) {
  boss.isButcher = true;
  boss.canMeatHook = true;
  boss.hookCd = 3.2;
  boss.hookRange = BUTCHER_CONFIG.hookRange;
  boss.baseSpeed = boss.speed || 1.8;

  // Sculpted heavy beveled cleaver, multi-link chained barbed meat hook & blood-caked apron
  if (THREE && boss.rig) {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x62686e, metalness: 0.82, roughness: 0.3 });
    const bloodEdgeMat = new THREE.MeshStandardMaterial({ color: 0x5c080c, metalness: 0.16, roughness: 0.16 });
    const ironRustMat = new THREE.MeshStandardMaterial({ color: 0x5c3628, metalness: 0.64, roughness: 0.56 });
    const boneGripMat = new THREE.MeshStandardMaterial({ color: 0xc2b698, roughness: 0.72 });

    // Heavy Butcher Cleaver on right arm
    const armR = boss.rig.armR;
    const parentR = armR ? (armR.elbow || armR.lower || armR.shoulder) : null;
    if (parentR) {
      const cleaver = new THREE.Group();
      cleaver.position.set(0.02, -0.34, 0.08);
      cleaver.rotation.x = 0.25;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.24, 8), boneGripMat);
      grip.position.set(0, 0.02, -0.02);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.12), ironRustMat);
      guard.position.set(0, -0.09, 0.02);
      const bladeBody = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.66, 0.23), steelMat);
      bladeBody.position.set(0, -0.42, 0.06);
      const bloodEdge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.65, 0.065), bloodEdgeMat);
      bloodEdge.position.set(0, -0.42, 0.16);
      const tipBevel = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.16, 4), bloodEdgeMat);
      tipBevel.rotation.set(Math.PI, Math.PI / 4, 0);
      tipBevel.scale.set(0.26, 1, 1.1);
      tipBevel.position.set(0, -0.80, 0.08);
      cleaver.rotation.set(0.2, 0.45, -0.18);
      cleaver.add(grip, guard, bladeBody, bloodEdge, tipBevel);
      parentR.add(cleaver);
      boss.cleaverBlade = cleaver;
    }

    // Multi-link rusty iron chain wrapped down left arm ending in sharp barbed curved meat hook
    const armL = boss.rig.armL;
    const parentL = armL ? (armL.elbow || armL.lower || armL.shoulder) : null;
    if (parentL) {
      const hookRig = new THREE.Group();
      hookRig.position.set(0, -0.26, 0.05);
      const linkGeo = new THREE.TorusGeometry(0.058, 0.014, 5, 10);
      for (let i = 0; i < 4; i++) {
        const lk = new THREE.Mesh(linkGeo, ironRustMat);
        lk.position.set(0, -i * 0.068, i * 0.025);
        lk.rotation.y = i % 2 === 0 ? 0 : Math.PI / 2;
        hookRig.add(lk);
      }
      const curve = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.024, 6, 14, Math.PI * 1.32), bloodEdgeMat);
      curve.position.set(0, -0.34, 0.11);
      curve.rotation.set(Math.PI / 2, 0.25, -0.4);
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.16, 5), steelMat);
      point.position.set(0.125, -0.39, 0.18);
      point.rotation.set(0.4, 0.2, -2.35);
      hookRig.add(curve, point);
      parentL.add(hookRig);
      boss.meatHookMesh = hookRig;
    }

    // Blood-caked leather butcher apron hanging over torso (tracked in armorPlates so reset removes it)
    if (boss.rig.hips) {
      const apronMat = new THREE.MeshStandardMaterial({ color: 0x3b1814, roughness: 0.48, side: THREE.DoubleSide });
      const apron = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 0.03), apronMat);
      apron.position.set(0, 0.16, 0.22);
      apron.rotation.x = 0.06;
      const wetPatch = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.44), bloodEdgeMat);
      wetPatch.position.set(0, -0.06, 0.018);
      apron.add(wetPatch);
      boss.rig.hips.add(apron);
      boss.armorPlates = boss.armorPlates || [];
      boss.armorPlates.push(apron);
    }
  }

  return boss;
}

