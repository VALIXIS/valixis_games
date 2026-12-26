// Pure Difficulty tier definitions and multipliers for Dead Signal (no DOM, no Three.js).

export const DIFFICULTIES = [
  {
    id: 'recruit',
    name: 'RECRUIT',
    shortDesc: 'For story & warm-up runs.',
    enemyDamageMul: 0.7,
    enemySpeedMul: 0.9,
    enemyHpMul: 0.85,
    ammoDropMul: 1.25,
    scoreMul: 0.8,
    coreMul: 0.8,
    accent: '#54c4ff',
    unlockChapter: 1,
  },
  {
    id: 'standard',
    name: 'STANDARD',
    shortDesc: 'Balanced tactical survival.',
    enemyDamageMul: 1.0,
    enemySpeedMul: 1.0,
    enemyHpMul: 1.0,
    ammoDropMul: 1.0,
    scoreMul: 1.0,
    coreMul: 1.0,
    accent: '#9dff4d',
    unlockChapter: 1,
  },
  {
    id: 'veteran',
    name: 'VETERAN',
    shortDesc: 'Harder hits, faster packs.',
    enemyDamageMul: 1.35,
    enemySpeedMul: 1.12,
    enemyHpMul: 1.1,
    ammoDropMul: 0.9,
    scoreMul: 1.3,
    coreMul: 1.3,
    accent: '#ffb347',
    unlockChapter: 1,
  },
  {
    id: 'nightmare',
    name: 'NIGHTMARE',
    shortDesc: 'Relentless siege. Act I unlock.',
    enemyDamageMul: 1.75,
    enemySpeedMul: 1.22,
    enemyHpMul: 1.2,
    ammoDropMul: 0.8,
    scoreMul: 1.75,
    coreMul: 1.75,
    accent: '#ff4d5e',
    unlockChapter: 2,
  },
];

export function difficultyById(id) {
  return DIFFICULTIES.find((d) => d.id === id) || DIFFICULTIES[1];
}

export function isDifficultyUnlocked(id, storyProgress = { unlockedChapter: 1, clearedChapters: [] }) {
  const def = difficultyById(id);
  const unlockedChapter = Math.max(1, Number(storyProgress?.unlockedChapter) || 1);
  return unlockedChapter >= def.unlockChapter;
}

export function resolveDifficultyModifiers(id, storyProgress) {
  const safeId = isDifficultyUnlocked(id, storyProgress) ? id : 'standard';
  return difficultyById(safeId);
}
