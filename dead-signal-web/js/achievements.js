// Pure Achievements / Medals catalogue and evaluator for Dead Signal (no DOM, no Three.js).

export const ACHIEVEMENTS = [
  { id: 'first_blood', name: 'FIRST BLOOD', desc: 'Eliminate your first infected.', cat: 'COMBAT', rewardCores: 1, check: (s) => s.kills >= 1 },
  { id: 'slayer_50', name: 'STREET SWEEPER', desc: 'Reach 50 total kills.', cat: 'COMBAT', rewardCores: 1, check: (s) => s.kills >= 50 },
  { id: 'slayer_250', name: 'QUARANTINE VETERAN', desc: 'Reach 250 total kills.', cat: 'COMBAT', rewardCores: 2, check: (s) => s.kills >= 250 },
  { id: 'slayer_1000', name: 'EXTERMINATOR', desc: 'Reach 1,000 total kills.', cat: 'COMBAT', rewardCores: 4, check: (s) => s.kills >= 1000 },
  { id: 'hs_10', name: 'STEADY AIM', desc: 'Land 10 career headshots.', cat: 'PRECISION', rewardCores: 1, check: (s) => s.headshots >= 10 },
  { id: 'hs_50', name: 'HEADHUNTER', desc: 'Land 50 career headshots.', cat: 'PRECISION', rewardCores: 2, check: (s) => s.headshots >= 50 },
  { id: 'hs_250', name: 'SURGEON', desc: 'Land 250 career headshots.', cat: 'PRECISION', rewardCores: 4, check: (s) => s.headshots >= 250 },
  { id: 'boss_1', name: 'APEX DOWN', desc: 'Defeat your first Boss.', cat: 'BOSSES', rewardCores: 2, check: (s) => s.bosses >= 1 },
  { id: 'boss_5', name: 'TROPHY HUNTER', desc: 'Defeat 5 Bosses.', cat: 'BOSSES', rewardCores: 3, check: (s) => s.bosses >= 5 },
  { id: 'boss_15', name: 'SIEGE BREAKER', desc: 'Defeat 15 Bosses.', cat: 'BOSSES', rewardCores: 5, check: (s) => s.bosses >= 15 },
  { id: 'act_1', name: 'BLACKOUT SURVIVOR', desc: 'Clear Act I (Wave 3).', cat: 'STORY', rewardCores: 2, check: (s) => s.clearedChapters.includes(1) },
  { id: 'act_2', name: 'STATIC SILENCED', desc: 'Clear Act II (Wave 6).', cat: 'STORY', rewardCores: 2, check: (s) => s.clearedChapters.includes(2) },
  { id: 'act_3', name: 'BREACH COMPLETE', desc: 'Clear Act III (Wave 9).', cat: 'STORY', rewardCores: 3, check: (s) => s.clearedChapters.includes(3) },
  { id: 'act_4', name: 'SIGNAL RESTORED', desc: 'Clear all 4 Campaign Acts.', cat: 'STORY', rewardCores: 5, check: (s) => s.clearedChapters.includes(4) },
  { id: 'endless_10', name: 'OVERTIME', desc: 'Reach Wave 10.', cat: 'SURVIVAL', rewardCores: 2, check: (s) => s.bestWave >= 10 },
  { id: 'endless_20', name: 'LONG NIGHT', desc: 'Reach Wave 20.', cat: 'SURVIVAL', rewardCores: 4, check: (s) => s.bestWave >= 20 },
  { id: 'endless_30', name: 'BLOOD MOON', desc: 'Reach Wave 30.', cat: 'SURVIVAL', rewardCores: 6, check: (s) => s.bestWave >= 30 },
  { id: 'runs_5', name: 'REPEAT DEPLOY', desc: 'Complete 5 deployments.', cat: 'SURVIVAL', rewardCores: 1, check: (s) => s.runs >= 5 },
  { id: 'streak_3', name: 'THREE-DAY WATCH', desc: 'Hit a 3-day survivor streak.', cat: 'DEDICATION', rewardCores: 2, check: (s) => s.streakBest >= 3 },
  { id: 'streak_7', name: 'IRON WATCH', desc: 'Hit a 7-day survivor streak.', cat: 'DEDICATION', rewardCores: 4, check: (s) => s.streakBest >= 7 },
  { id: 'lore_4', name: 'DECRYPTOR', desc: 'Recover 4 Blackbox logs.', cat: 'INTEL', rewardCores: 2, check: (s) => s.loreCount >= 4 },
  { id: 'lore_8', name: 'WHISTLEBLOWER', desc: 'Recover all 8 Blackbox logs.', cat: 'INTEL', rewardCores: 4, check: (s) => s.loreCount >= 8 },
  { id: 'tech_3', name: 'BUNKER ENGINEER', desc: 'Upgrade 3 Bunker Tech levels.', cat: 'ARSENAL', rewardCores: 2, check: (s) => s.techTotal >= 3 },
  { id: 'nightmare_win', name: 'NIGHTMARE PROTOCOL', desc: 'Clear a wave on Nightmare.', cat: 'COMBAT', rewardCores: 5, check: (s) => s.nightmareWave >= 1 },
];

export const ACHIEVEMENT_CATEGORIES = ['ALL', 'COMBAT', 'PRECISION', 'BOSSES', 'STORY', 'SURVIVAL', 'DEDICATION', 'INTEL', 'ARSENAL'];

export function buildAchievementStats({ career = {}, story = {}, loreCount = 0, nightmareWave = 0 } = {}) {
  const bw = career.bestWave || {};
  const techValues = Object.values(career.tech || {});
  const techTotal = techValues.reduce((sum, n) => sum + (Number(n) || 0), 0);
  return {
    kills: Number(career.kills) || 0,
    headshots: Number(career.headshots) || 0,
    bosses: Number(career.bosses) || 0,
    runs: Number(career.runs) || 0,
    bestWave: Math.max(Number(bw.survival) || 0, Number(bw.daily) || 0, Number(bw.weekly) || 0),
    streakBest: Number(career.streak?.best) || 0,
    clearedChapters: Array.isArray(story.clearedChapters) ? story.clearedChapters : [],
    loreCount: Number(loreCount) || 0,
    techTotal,
    nightmareWave: Number(nightmareWave) || 0,
  };
}

export function evaluateNewAchievements(alreadyUnlocked = [], stats = {}) {
  const owned = new Set(Array.isArray(alreadyUnlocked) ? alreadyUnlocked : []);
  const newlyUnlocked = [];
  for (const ach of ACHIEVEMENTS) {
    if (owned.has(ach.id)) continue;
    if (ach.check(stats)) newlyUnlocked.push(ach);
  }
  return newlyUnlocked;
}

export const BESTIARY_ENTRIES = [
  { id: 'walker', name: 'WALKER', threat: 'LOW', hp: 100, weakpoint: 'HEAD (2.5x)', note: 'Relentless street shambler. Drops cleanly to one head tap.' },
  { id: 'runner', name: 'RUNNER', threat: 'MED', hp: 80, weakpoint: 'HEAD / LEGS', note: 'High-speed flanker that weaves along avenue edges.' },
  { id: 'spitter', name: 'SPITTER', threat: 'HIGH', hp: 120, weakpoint: 'HEAD', note: 'Hangs back and lobs acid arcs that leave burning pools.' },
  { id: 'bloater', name: 'BLOATER', threat: 'HIGH', hp: 180, weakpoint: 'HEAD (FROM RANGE)', note: 'Bursting gas sac corrodes armor. Keep your distance.' },
  { id: 'lurker', name: 'LURKER', threat: 'EXTREME', hp: 110, weakpoint: 'MID-LEAP / FLASH', note: 'Ambushes from ledges. Flashlight beam stuns and exposes it.' },
  { id: 'gatekeeper', name: 'SUBJECT ZERO', threat: 'BOSS', hp: 2000, weakpoint: 'SPINE PUSTULE', note: 'Act I Gatekeeper. Shatter its spine weakpoint to rupture poise.' },
  { id: 'howler', name: 'THE HOWLER', threat: 'BOSS', hp: 2600, weakpoint: 'HEAD / CHARGE STUN', note: 'Act II Screamer. Bait its charge into barriers for a 3s stun.' },
  { id: 'butcher', name: 'THE BUTCHER', threat: 'BOSS', hp: 3200, weakpoint: 'REAR / HEAD', note: 'Act III Heavy Cleaver. Circle out of its 160-degree forward slash.' },
];

/**
 * Compute operator Career Rank title & tier from total kills & bosses.
 */
export function computeCareerRank(kills = 0, bosses = 0) {
  const score = Math.max(0, Number(kills) || 0) + Math.max(0, Number(bosses) || 0) * 50;
  if (score >= 2500) return { title: 'APEX SURVIVOR', tier: 5 };
  if (score >= 1000) return { title: 'NIGHT STALKER', tier: 4 };
  if (score >= 400) return { title: 'WARDEN', tier: 3 };
  if (score >= 100) return { title: 'SENTINEL', tier: 2 };
  return { title: 'ROOKIE', tier: 1 };
}

export function getBestiaryWeaknessTip(id) {
  const hit = BESTIARY_ENTRIES.find((e) => e.id === id);
  return hit ? `${hit.weakpoint} — ${hit.note}` : 'Aim for the head.';
}
