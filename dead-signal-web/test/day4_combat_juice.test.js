import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { computeDamageArcAngle, selectHitstopDuration, resolveHapticCue } from '../js/combat-feedback.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('Day 4 Seg 2: computeDamageArcAngle maps front, right, left, and rear attackers accurately', () => {
  const player = { x: 0, z: 0 };

  // Facing -Z (yaw = 0): attacker directly ahead at z = -10 -> 0 deg
  const front = computeDamageArcAngle({ x: 0, z: -10 }, player, 0);
  assert.ok(Math.abs(front.deg) < 0.1, `Expected ~0 deg ahead, got ${front.deg}`);

  // Attacker to the right (+X) -> +90 deg, positive stereo pan
  const right = computeDamageArcAngle({ x: 10, z: 0 }, player, 0);
  assert.ok(Math.abs(right.deg - 90) < 0.5, `Expected +90 deg right, got ${right.deg}`);
  assert.ok(right.pan > 0.9, `Expected positive right pan, got ${right.pan}`);

  // Attacker to the left (-X) -> -90 deg, negative stereo pan
  const left = computeDamageArcAngle({ x: -10, z: 0 }, player, 0);
  assert.ok(Math.abs(left.deg + 90) < 0.5, `Expected -90 deg left, got ${left.deg}`);
  assert.ok(left.pan < -0.9, `Expected negative left pan, got ${left.pan}`);

  // Attacker directly behind (+Z) -> +-180 deg
  const behind = computeDamageArcAngle({ x: 0, z: 10 }, player, 0);
  assert.ok(Math.abs(Math.abs(behind.deg) - 180) < 0.5, `Expected +-180 deg behind, got ${behind.deg}`);
});

test('Day 4 Seg 3: selectHitstopDuration calibrates sniper/shotgun headshots vs normal & boss kills', () => {
  assert.equal(selectHitstopDuration({ weaponId: 'rifle', head: true, killed: false }), 0);
  assert.equal(selectHitstopDuration({ weaponId: 'pistol', head: false, killed: true }), 0);
  assert.equal(selectHitstopDuration({ weaponId: 'smg', head: true, killed: true }), 0.018);
  assert.equal(selectHitstopDuration({ weaponId: 'rifle', head: true, killed: true }), 0.024);
  assert.equal(selectHitstopDuration({ weaponId: 'shotgun', head: true, killed: true }), 0.024);
  assert.equal(selectHitstopDuration({ weaponId: 'pistol', head: false, killed: true, isBoss: true }), 0.045);
});

test('Day 4 Seg 4: resolveHapticCue maps all 3 Capacitor haptic tiers cleanly', () => {
  assert.equal(resolveHapticCue('fire', { weaponId: 'smg' }).tier, 'light');
  assert.equal(resolveHapticCue('fire', { weaponId: 'shotgun' }).tier, 'medium');
  assert.equal(resolveHapticCue('fire', { weaponId: 'rifle' }).tier, 'medium');
  assert.equal(resolveHapticCue('fire', { weaponId: 'pistol', slug: true }).tier, 'medium');

  assert.equal(resolveHapticCue('hit', { head: false }).tier, 'light');
  assert.equal(resolveHapticCue('hit', { head: true }).tier, 'medium');
  assert.equal(resolveHapticCue('reload').tier, 'medium');
  assert.equal(resolveHapticCue('melee', { comboStep: 0 }).tier, 'medium');
  assert.equal(resolveHapticCue('melee', { comboStep: 2 }).tier, 'heavy');
  assert.equal(resolveHapticCue('damage').tier, 'heavy');
  assert.equal(resolveHapticCue('explosion', { blastRatio: 0.7 }).tier, 'heavy');
  assert.equal(resolveHapticCue('explosion', { blastRatio: 2.0 }).tier, 'medium');
});

test('Day 4 Seg 1 & 2: SVG kill skull & multi-arc damage indicators are wired in HTML & game.js', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const cssPath = path.join(ROOT, 'assets', 'web-game.css');
  const styles = html + (fs.existsSync(cssPath) ? '\n' + fs.readFileSync(cssPath, 'utf8') : '');
  const gameJs = fs.readFileSync(path.join(ROOT, 'js', 'game.js'), 'utf8');

  assert.match(html, /id="killSkull"/, 'Crosshair must contain SVG #killSkull');
  assert.match(styles, /#cross\.kill-confirm \.kill-skull/, 'CSS must style kill-confirm skull pop');
  assert.match(styles, /#cross\.headshot-kill \.kill-skull/, 'CSS must style headshot-kill skull pop');
  assert.match(styles, /\.dmg-arc\s*\{/, 'CSS must define .dmg-arc peripheral damage indicator');
  assert.match(gameJs, /from '\.\/combat-feedback\.js'/, 'game.js must import combat-feedback.js');
  assert.match(gameJs, /hud\.cross\.classList\.add\('kill-confirm'\)/, 'flashCrosshair must trigger kill-confirm');
});
