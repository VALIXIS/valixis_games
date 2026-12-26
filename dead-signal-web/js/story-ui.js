// Story Comms & Blackbox Lore Codex UI for Dead Signal Mobile
import { RADIO_CAST, STORY_ACTS, LORE_ENTRIES } from './missions.js';
import { readPersistent, writePersistent, loadStoryProgress } from './storage.js';

export const LORE_STORAGE_KEY = 'deadSignalLore';

export function loadCollectedLore() {
  try {
    const raw = readPersistent(LORE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch (err) {
    return [];
  }
}

export function collectLoreEntry(id) {
  const current = loadCollectedLore();
  if (current.includes(id)) return { collected: current, newlyUnlocked: false, entry: null };
  const entry = LORE_ENTRIES.find((e) => e.id === id) || null;
  if (!entry) return { collected: current, newlyUnlocked: false, entry: null };
  const updated = [...current, id];
  writePersistent(LORE_STORAGE_KEY, JSON.stringify(updated));
  return { collected: updated, newlyUnlocked: true, entry };
}

export function getNextUncollectedLoreForWave(wave) {
  const collected = loadCollectedLore();
  const act = wave <= 3 ? 1 : wave <= 6 ? 2 : wave <= 9 ? 3 : 4;
  return LORE_ENTRIES.find((e) => e.act <= act && !collected.includes(e.id)) || null;
}

export const DAILY_STREAK_KEY = 'deadSignalDailyReward';
export const DAILY_REWARDS = [25, 40, 60, 80, 100, 130, 200];

export function claimDailySurvivorReward(todayStr = new Date().toISOString().slice(0, 10)) {
  let state = { lastClaimDay: '', streak: 0 };
  try {
    const raw = readPersistent(DAILY_STREAK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        state.lastClaimDay = String(parsed.lastClaimDay || '');
        state.streak = Math.max(0, Math.min(7, Number(parsed.streak) || 0));
      }
    }
  } catch (err) { /* fallback */ }

  if (state.lastClaimDay === todayStr) {
    return { claimed: false, streak: state.streak, rewardScrap: 0 };
  }
  const nextStreak = (state.streak % 7) + 1;
  const rewardScrap = DAILY_REWARDS[nextStreak - 1] || 25;
  writePersistent(DAILY_STREAK_KEY, JSON.stringify({ lastClaimDay: todayStr, streak: nextStreak }));
  return { claimed: true, streak: nextStreak, rewardScrap };
}

export function renderCodexHtml() {
  const story = loadStoryProgress();
  const collected = loadCollectedLore();

  const actsHtml = STORY_ACTS.map((act) => {
    const unlocked = act.act <= story.unlockedChapter;
    const cleared = story.clearedChapters.includes(act.act);
    const badge = cleared ? 'CLEARED' : unlocked ? 'ACTIVE' : 'LOCKED';
    const badgeColor = cleared ? '#9dff4d' : unlocked ? '#ffb347' : '#64748b';
    return `
      <div style="border:1px solid rgba(255,255,255,0.12);border-left:3px solid ${act.accent};background:rgba(10,14,18,0.86);padding:10px 12px;border-radius:8px;margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong style="color:${act.accent};font-size:13px;letter-spacing:0.6px;">${act.title}</strong>
          <span style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;border:1px solid ${badgeColor};color:${badgeColor};">${badge}</span>
        </div>
        <div style="color:#d6e0e6;font-size:12px;margin-top:4px;">${unlocked ? act.summary : 'Complete previous chapter to decrypt intel.'}</div>
        <div style="color:#8b9aa3;font-size:11px;margin-top:4px;">Waves ${act.waves[0]}–${act.waves[1]} · Target: <span style="color:#fff;">${unlocked ? act.bossName : 'REDACTED'}</span></div>
      </div>
    `;
  }).join('');

  const loreHtml = LORE_ENTRIES.map((entry) => {
    const found = collected.includes(entry.id);
    const cast = RADIO_CAST[entry.speaker] || RADIO_CAST.vera;
    return `
      <div style="border:1px solid rgba(255,255,255,0.1);background:rgba(14,19,24,0.82);padding:10px 12px;border-radius:8px;margin-bottom:8px;opacity:${found ? 1 : 0.55};">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;">
          <span style="color:${cast.color};font-weight:700;">[${entry.code}] ${found ? entry.title : 'ENCRYPTED BLACKBOX'}</span>
          <span style="color:#7d8c96;">${entry.district}</span>
        </div>
        <p style="color:#c7d3da;font-size:12px;line-height:1.45;margin:6px 0 0;">
          ${found ? `"${entry.transcript}" — <em style="color:${cast.color};">${cast.name}</em>` : 'Clear waves & search city districts to recover this blackbox recording.'}
        </p>
      </div>
    `;
  }).join('');

  return `
    <div style="display:grid;gap:14px;">
      <div>
        <div style="font-size:11px;letter-spacing:1.6px;color:#9dff4d;font-weight:700;margin-bottom:8px;">CAMPAIGN CHAPTERS</div>
        ${actsHtml}
      </div>
      <div>
        <div style="font-size:11px;letter-spacing:1.6px;color:#3dff9a;font-weight:700;margin-bottom:8px;">BLACKBOX LORE (${collected.length}/${LORE_ENTRIES.length})</div>
        ${loreHtml}
      </div>
    </div>
  `;
}
