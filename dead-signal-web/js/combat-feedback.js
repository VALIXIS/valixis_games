// Pure Day 4 combat-feedback helpers: no DOM, no Three.js.
// Tested directly in Node (`test/day4_combat_juice.test.js`) and imported by `js/game.js`.

/**
 * Compute relative angle (radians & degrees) and stereo pan from attacker to player.
 * 0 deg = directly ahead, +90 deg = right, -90 deg = left, +-180 deg = directly behind.
 */
export function computeDamageArcAngle(attackerPos, playerPos, playerYaw) {
  if (!attackerPos || !playerPos) return { rad: 0, deg: 0, pan: 0 };
  const dx = attackerPos.x - playerPos.x;
  const dz = attackerPos.z - playerPos.z;
  const attacker = Math.atan2(dx, dz);
  const forward = Math.atan2(-Math.sin(playerYaw || 0), -Math.cos(playerYaw || 0));
  let rel = attacker - forward;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  return {
    rad: rel,
    deg: (-rel * 180) / Math.PI,
    pan: Math.sin(-rel),
  };
}

/**
 * Select calibrated micro-hitstop duration (seconds) so lethal sniper/shotgun
 * headshots and boss kills land with crisp tactile weight without frame stutter.
 */
export function selectHitstopDuration({ weaponId = '', head = false, killed = false, isBoss = false, meleeStep = -1 } = {}) {
  if (isBoss && killed) return 0.045;
  if (!killed) return 0;
  if (meleeStep === 2) return 0.022;
  if (head && (weaponId === 'rifle' || weaponId === 'shotgun')) return 0.024;
  if (head) return 0.018;
  return 0;
}

/**
 * Detect armor break transition (`prevArmor > 0 && nextArmor <= 0`) for audio/haptic alert.
 */
export function computeArmorBreakAlert(prevArmor = 0, nextArmor = 0) {
  return prevArmor > 0 && nextArmor <= 0;
}

/**
 * Resolve 3-tier Capacitor haptic cue `{ tier, minIntervalMs }` for combat events.
 */
export function resolveHapticCue(event, { weaponId = '', slug = false, head = false, comboStep = 0, blastRatio = 0 } = {}) {
  switch (event) {
    case 'fire':
      if (slug || weaponId === 'shotgun' || weaponId === 'rifle') {
        return { tier: 'medium', minIntervalMs: 45 };
      }
      return { tier: 'light', minIntervalMs: 32 };
    case 'hit':
      return head ? { tier: 'medium', minIntervalMs: 16 } : { tier: 'light', minIntervalMs: 36 };
    case 'reload':
      return { tier: 'medium', minIntervalMs: 60 };
    case 'melee':
      return comboStep === 2 ? { tier: 'heavy', minIntervalMs: 40 } : { tier: 'medium', minIntervalMs: 40 };
    case 'damage':
      return { tier: 'heavy', minIntervalMs: 80 };
    case 'explosion':
      return blastRatio <= 1.2 ? { tier: 'heavy', minIntervalMs: 80 } : { tier: 'medium', minIntervalMs: 60 };
    default:
      return { tier: 'light', minIntervalMs: 28 };
  }
}
