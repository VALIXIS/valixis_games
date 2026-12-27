import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTelegraphTransform } from '../js/boss-telegraphs.js';
import { BUTCHER_CONFIG } from '../js/boss.js';

test('computeTelegraphTransform computes Gatekeeper slam ring progress and radius', () => {
  const boss = { group: { position: { x: 4, z: -6 }, rotation: { y: 0 } }, abilityWindup: 0.425 };
  const t = computeTelegraphTransform(boss, 'slam');
  assert.equal(t.shape, 'ring');
  assert.equal(t.x, 4);
  assert.equal(t.z, -6);
  assert.ok(Math.abs(t.progress - 0.5) < 0.01);
  assert.ok(t.radius > 5);
});

test('computeTelegraphTransform aligns Howler charge lane with chargeDir', () => {
  const boss = {
    group: { position: { x: 0, z: 0 }, rotation: { y: 0 } },
    chargeDir: { x: 1, z: 0 },
    chargeSpeed: 12,
    radius: 1.0,
    abilityWindup: 0.7,
  };
  const t = computeTelegraphTransform(boss, 'charge');
  assert.equal(t.shape, 'lane');
  assert.ok(Math.abs(t.rotY - Math.PI / 2) < 0.01);
  assert.equal(t.progress, 1);
  assert.ok(t.length >= 6 && t.length <= 18);
});

test('computeTelegraphTransform matches Butcher bladeArcDeg and reach', () => {
  const boss = {
    group: { position: { x: -2, z: 3 }, rotation: { y: 0.5 } },
    def: { reach: 2.3 },
    abilityWindup: 0.375,
  };
  const t = computeTelegraphTransform(boss, 'cleave');
  assert.equal(t.shape, 'arc');
  assert.ok(Math.abs(t.arcRad - (BUTCHER_CONFIG.bladeArcDeg * Math.PI) / 180) < 0.001);
  assert.ok(Math.abs(t.radius - 2.3 * 1.85) < 0.01);
  assert.ok(Math.abs(t.progress - 0.5) < 0.01);
});

test('computeTelegraphTransform returns null safely for invalid boss or unknown kind', () => {
  assert.equal(computeTelegraphTransform(null, 'slam'), null);
  assert.equal(computeTelegraphTransform({ group: { position: { x: 0, z: 0 } } }, 'unknown'), null);
});
