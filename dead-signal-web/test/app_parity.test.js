import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { computeCareerRank, getBestiaryWeaknessTip } from '../js/achievements.js';
import { computeAudioMixProfile } from '../js/audio-dsp.js';
import { computeWeaponKickProfile } from '../js/combat-feedback.js';
import { TYPES, SURVIVOR_CLASSES } from '../js/data.js';
import { computeEvacWavePlan, ACT_V_EVAC_WAVES } from '../js/endless.js';
import { resolveTargetFrameCap } from '../js/graphics.js';
import { computeHazardDangerLevel } from '../js/hazards.js';
import { recommendDepotItem } from '../js/shop.js';
import { computeTrapPlacementPreview } from '../js/traps.js';
import { buildGun, buildZombieModel } from '../js/models.js';
import { settleRagdollDeath } from '../js/dismemberment.js';
import { Zombie } from '../js/zombie.js';

test('pure parity helpers compute expected ranks, audio mix, kick, evac, depot, hazard & trap preview', () => {
  assert.equal(computeCareerRank(0, 0).title, 'ROOKIE');
  assert.equal(computeCareerRank(2600, 0).title, 'APEX SURVIVOR');
  assert.match(getBestiaryWeaknessTip('gatekeeper'), /SPINE PUSTULE/i);

  const spk = computeAudioMixProfile('speakers', 0.8);
  const hp = computeAudioMixProfile('headphones', 0.8);
  assert.ok(hp.stereoWidth > spk.stereoWidth);
  assert.ok(spk.ambienceDuck < 1);

  const shotHip = computeWeaponKickProfile('shotgun', false);
  const shotAds = computeWeaponKickProfile('shotgun', true);
  assert.ok(shotAds.pitchKick < shotHip.pitchKick);
  assert.ok(shotAds.fovDip > shotHip.fovDip);

  assert.deepEqual(ACT_V_EVAC_WAVES, [13, 14, 15]);
  assert.equal(computeEvacWavePlan(15).chopperBeaconActive, true);
  assert.equal(computeEvacWavePlan(13).phaseName, 'SIGNAL OVERLOAD');

  assert.equal(resolveTargetFrameCap(120, true, true), 60);
  assert.equal(resolveTargetFrameCap(120, false, true), 120);

  assert.equal(recommendDepotItem({ credits: 100, health: 30, maxHealth: 100, armor: 50, lowAmmo: false }), 'medkit');
  assert.equal(recommendDepotItem({ credits: 100, health: 90, maxHealth: 100, armor: 50, lowAmmo: true }), 'ammo');
  assert.equal(recommendDepotItem({ credits: 100, health: 90, maxHealth: 100, armor: 10, lowAmmo: false }), 'armor');
  assert.equal(recommendDepotItem({ credits: 250, health: 90, maxHealth: 100, armor: 80, lowAmmo: false }), 'sentry');

  const hz = computeHazardDangerLevel({
    acidPuddles: [{ active: true, pos: { x: 1, z: 0 }, radius: 2 }],
    gasClouds: [],
    electrifiedPuddles: [],
  }, { x: 0, z: 0 });
  assert.equal(hz.kind, 'acid');
  assert.ok(hz.level > 0.5);

  const trap = computeTrapPlacementPreview({ x: 0, y: 0, z: 0 }, 0, 'claymore');
  assert.equal(trap.trapType, 'claymore');
  assert.ok(trap.z < -1.0);

  assert.ok(SURVIVOR_CLASSES.enforcer.sidearmHex);
  assert.ok(SURVIVOR_CLASSES.recon.sidearmHex);
  assert.ok(SURVIVOR_CLASSES.medic.sidearmHex);
});

test('3D weapon models carry attachment meshes, hand flags, and isNoCamo material guards', () => {
  const checks = [
    ['pistol', 'reddot'],
    ['smg', 'exttube'],
    ['shotgun', 'choke'],
    ['rifle', 'compensator'],
  ];
  for (const [id, attId] of checks) {
    const gun = buildGun(id);
    let foundAtt = false;
    let foundHand = false;
    let foundNoCamo = false;
    gun.traverse((obj) => {
      if (obj.userData && obj.userData.attachmentId === attId) foundAtt = true;
      if (obj.userData && (obj.userData.isHand || obj.userData.isHandPart)) foundHand = true;
      if (obj.isMesh && obj.material && obj.material.userData && obj.material.userData.isNoCamo) foundNoCamo = true;
    });
    assert.equal(foundAtt, true, `${id} missing attachment ${attId}`);
    assert.equal(foundHand, true, `${id} missing hand flag`);
    assert.equal(foundNoCamo, true, `${id} missing isNoCamo guard`);
  }
});

test('zombies have contact AO discs, outward arm Z polarity, proximity frenzy, and ragdoll minX/maxX push-out', () => {
  const m = buildZombieModel('walker', TYPES.walker, { variantIdx: 0 });
  assert.ok(m.group.userData.aoDisc, 'walker missing aoDisc');
  assert.ok(m.group.userData.variantScale, 'walker missing variantScale');

  const l = buildZombieModel('lurker', TYPES.lurker, { variantIdx: 0 });
  assert.ok(l.group.userData.aoDisc, 'lurker missing aoDisc');

  const z = new Zombie('walker', new THREE.Vector3(0, 0, 0), () => 0.4);
  z.group.position.set(0, 0, 0);
  z.state = 'chase';
  z.animate(0.1, 2.5, 4.0);
  assert.ok(z.frenzyBlend > 0, 'frenzyBlend should ramp inside 8.5m');
  assert.ok(z.rig.armL.shoulder.rotation.z < 0, 'left arm must splay outward (-Z)');
  assert.ok(z.rig.armR.shoulder.rotation.z > 0, 'right arm must splay outward (+Z)');

  // Ragdoll respects minX/maxX collider format used by world.js
  z.alive = false;
  z.deadTimer = 0.1;
  z.deathPitch = -Math.PI / 2;
  z.deathRoll = 0.2;
  z.deathVelX = 3.0;
  z.deathVelZ = 0;
  z.group.position.set(0.85, 0, 0);
  settleRagdollDeath(z, 0.05, [{ minX: 1.0, maxX: 2.0, minZ: -2.0, maxZ: 2.0 }]);
  assert.ok(z.group.position.x <= 1.0 - z.radius + 0.02, `expected push-out from minX wall, got ${z.group.position.x}`);
});
