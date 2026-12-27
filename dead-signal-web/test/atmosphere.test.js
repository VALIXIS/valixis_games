import test from 'node:test';
import assert from 'node:assert/strict';
import { policeStrobeIntensities, flickerFactor, mistDriftOffset } from '../js/atmosphere.js';

test('policeStrobeIntensities alternates red and blue cleanly within [0, 1]', () => {
  const peakRed = policeStrobeIntensities(0.03);
  const peakBlue = policeStrobeIntensities(0.6);
  assert.ok(peakRed.red > 0.8 && peakRed.blue < 0.2, `Expected red peak, got ${JSON.stringify(peakRed)}`);
  assert.ok(peakBlue.blue > 0.8 && peakBlue.red < 0.2, `Expected blue peak, got ${JSON.stringify(peakBlue)}`);
  for (let t = 0; t < 5; t += 0.13) {
    const s = policeStrobeIntensities(t);
    assert.ok(Number.isFinite(s.red) && s.red >= 0 && s.red <= 1);
    assert.ok(Number.isFinite(s.blue) && s.blue >= 0 && s.blue <= 1);
  }
});

test('flickerFactor stays bounded and finite across seeds and negative timestamps', () => {
  for (const seed of [1, 4.2, 19]) {
    for (let t = -2; t < 20; t += 0.37) {
      const f = flickerFactor(t, seed);
      assert.ok(Number.isFinite(f) && f >= 0.12 && f <= 1.01, `Out of range flicker: ${f}`);
    }
  }
});

test('mistDriftOffset returns bounded coordinates and low subtle opacity', () => {
  for (let t = 0; t < 40; t += 1.7) {
    const d = mistDriftOffset(t, 1.13, 1.4);
    assert.ok(Math.abs(d.x) <= 1.41);
    assert.ok(Math.abs(d.z) <= 1.41 * 0.86);
    assert.ok(d.alpha >= 0.12 && d.alpha <= 0.22);
  }
});
