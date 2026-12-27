import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldTriggerLensBlood, CombatFxSystem } from '../js/fx-combat.js';

test('shouldTriggerLensBlood honors goreLevel=off and melee/close-range thresholds', () => {
  assert.equal(shouldTriggerLensBlood({ dist: 1.0, isMelee: true, goreLevel: 'off' }), false);
  assert.equal(shouldTriggerLensBlood({ dist: 1.2, isMelee: false, goreLevel: 'full' }), true);
  assert.equal(shouldTriggerLensBlood({ dist: 12.0, isMelee: true, goreLevel: 'reduced' }), true);
  assert.equal(shouldTriggerLensBlood({ dist: 12.0, isMelee: false, goreLevel: 'full' }), false);
});

test('CombatFxSystem is safe with null scene in headless Node', () => {
  const fx = new CombatFxSystem(null);
  assert.doesNotThrow(() => fx.spawnTracer({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -10 }));
  assert.doesNotThrow(() => fx.spawnSmoke({ x: 0, y: 0, z: 0 }));
  assert.doesNotThrow(() => fx.update(0.016));
  assert.doesNotThrow(() => fx.reset());
});
