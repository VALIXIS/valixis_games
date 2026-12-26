import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildGun } from '../js/models.js';
import { ViewModel } from '../js/weapons.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('Day 3 Seg 1: buildGun("ripper") returns rotary LMG rig with barrelGroup & heatMat', () => {
  const ripper = buildGun('ripper');
  const lmg = buildGun('lmg');

  for (const gun of [ripper, lmg]) {
    assert.ok(gun.userData.barrelGroup, 'Ripper must expose userData.barrelGroup');
    assert.ok(gun.userData.heatMat, 'Ripper must expose userData.heatMat');
    assert.equal(gun.userData.heatMat.emissiveIntensity, 0);
    assert.ok(gun.userData.barrelGroup.children.length >= 9, 'Rotary barrel cluster should contain 6 barrels + collars/bore');
  }
});

test('Day 3 Seg 1: Ripper barrel spins up on fire, heats barrel glow, and coasts/cools down smoothly', () => {
  const vm = new ViewModel({ add() {} }, {});
  vm.select(4, true); // Ripper LMG
  const ripperModel = vm.models[4];
  const initialRot = ripperModel.userData.barrelGroup.rotation.z;

  // Sustained burst spins barrels and builds heat
  for (let i = 0; i < 6; i++) {
    vm.flash(1);
    vm.recoil(1);
    vm.update(0.032, { firing: true });
  }

  assert.ok(vm.barrelSpinVel > 12, `Expected barrel spin velocity > 12, got ${vm.barrelSpinVel}`);
  assert.ok(vm.barrelHeat > 0.3, `Expected barrel heat > 0.3, got ${vm.barrelHeat}`);
  assert.ok(ripperModel.userData.barrelGroup.rotation.z > initialRot, 'Barrel group should rotate on Z');
  assert.ok(ripperModel.userData.heatMat.emissiveIntensity > 0.2, 'Barrel heat material should glow');

  // Even after applyCamo, heatMat preserves heat reactivity
  vm.applyCamo(0xffd700);
  const rotAfterCamo = ripperModel.userData.barrelGroup.rotation.z;

  // Release trigger: coast down spin velocity & cool heat
  for (let i = 0; i < 80; i++) {
    vm.update(0.05, { firing: false });
  }

  assert.ok(ripperModel.userData.barrelGroup.rotation.z > rotAfterCamo, 'Barrels should coast briefly after trigger release');
  assert.equal(vm.barrelSpinVel, 0, 'Spin velocity should coast cleanly to zero');
  assert.ok(vm.barrelHeat < 0.05, `Barrel heat should cool down, got ${vm.barrelHeat}`);
  assert.ok(ripperModel.userData.heatMat.emissiveIntensity < 0.1, 'Emissive glow should cool back near zero');
});

test('Day 3 Seg 4: Pistol slide blowback & empty-mag slide-lock animate via active index', () => {
  const vm = new ViewModel({ add() {} }, {});
  vm.select(0, true); // M9 Sidearm
  const slideGroup = vm.models[0].userData.slideGroup;
  assert.ok(slideGroup, 'Pistol must have slideGroup');
  assert.equal(slideGroup.position.z, 0);

  // Recoil kicks slide back
  vm.recoil(3);
  vm.update(0.016, { magEmpty: false });
  assert.ok(slideGroup.position.z > 0.005, `Expected slide blowback on shot, got ${slideGroup.position.z}`);

  // Empty magazine locks slide back cleanly
  for (let i = 0; i < 20; i++) {
    vm.update(0.016, { magEmpty: true, reloading: false });
  }
  assert.ok(slideGroup.position.z > 0.025, `Expected slide locked back when empty, got ${slideGroup.position.z}`);

  // Reloading releases slide forward
  for (let i = 0; i < 25; i++) {
    vm.update(0.016, { magEmpty: true, reloading: true });
  }
  assert.ok(slideGroup.position.z < 0.005, `Expected slide released during reload, got ${slideGroup.position.z}`);
});

test('Day 3 Seg 3 & 4: Sprint-to-ADS rapidly snaps sprint cant down and interrupts inspect', () => {
  const vm = new ViewModel({ add() {} }, {});
  assert.equal(vm.triggerInspect({}), true);
  assert.equal(vm.isInspecting(), true);

  // Sprinting cancels inspect and builds sprintBlend
  for (let i = 0; i < 15; i++) {
    vm.update(0.032, { sprinting: true, moving: 1 });
  }
  assert.equal(vm.isInspecting(), false);
  const sprintAtPeak = vm.sprintBlend;
  assert.ok(sprintAtPeak > 0.75, `Expected sprintBlend > 0.75, got ${sprintAtPeak}`);

  // Snapping from sprint to ADS collapses sprintBlend cleanly
  for (let i = 0; i < 8; i++) {
    vm.update(0.016, { sprinting: true, ads: true, moving: 0.5 });
  }
  assert.ok(vm.adsBlend > 0.7, `Expected crisp ADS transition, got ${vm.adsBlend}`);
  assert.ok(vm.sprintBlend < 0.25, `Expected rapid sprint cancellation on ADS, got ${vm.sprintBlend}`);
});

test('Day 3 Seg 2 & 3: Sniper scope reticle SVG and touch #ammoPanel inspect markup exist', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const gameJs = fs.readFileSync(path.join(ROOT, 'js', 'game.js'), 'utf8');

  assert.match(html, /class="scope-svg"/, 'Scope overlay must include SVG vector reticle');
  assert.match(html, /viewBox="0 0 400 400"/, 'Scope SVG reticle needs crisp 400x400 viewBox');
  assert.match(html, /\.ammo\s*\{[^}]*pointer-events:\s*auto/, '#ammoPanel must accept touch taps');
  assert.match(gameJs, /hud\.ammoPanel\.addEventListener\('click'/, 'game.js must wire #ammoPanel tap inspect');
});
