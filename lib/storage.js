const STORAGE_KEY = 'metoduko_save_v1';
const LEGACY_STORAGE_KEY = 'moodoku_save_v1';

export function getLocalDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysBetween(dateStrA, dateStrB) {
  if (!dateStrA || !dateStrB) return Infinity;
  const a = new Date(`${dateStrA}T12:00:00Z`).getTime();
  const b = new Date(`${dateStrB}T12:00:00Z`).getTime();
  return Math.round((b - a) / 86400000);
}

export function createDefaultSave() {
  return {
    currentLevel: 1,
    maxUnlockedLevel: 1,
    completedLevels: {},
    dailyCompleted: {},
    streak: {
      count: 0,
      lastCompletedDate: null,
    },
    inventory: {
      catScan: 3,
      pawSwipe: 3,
      nineLives: 3,
      autoCross: 3,
    },
    settings: {
      sound: true,
      showTimer: true,
      autoCrossOnPlace: false,
      colorblindPatterns: false,
    },
    activeSession: null,
  };
}

export function loadSave() {
  const defaults = createDefaultSave();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const mergedSettings = { ...defaults.settings, ...(parsed.settings || {}) };
    delete mergedSettings.inputStyle;
    delete mergedSettings.settingsVersion;
    delete mergedSettings.showAdjacencyHalo;
    return {
      ...defaults,
      ...parsed,
      streak: { ...defaults.streak, ...(parsed.streak || {}) },
      inventory: { ...defaults.inventory, ...(parsed.inventory || {}) },
      settings: mergedSettings,
      completedLevels: parsed.completedLevels || {},
      dailyCompleted: parsed.dailyCompleted || {},
    };
  } catch {
    return defaults;
  }
}

export function saveState(state) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

export function getEffectiveStreak(save, todayStr = getLocalDateStr()) {
  const { count, lastCompletedDate } = save.streak || { count: 0, lastCompletedDate: null };
  if (!lastCompletedDate || count <= 0) {
    return { count: 0, completedToday: false, activeSlot: 1 };
  }
  const diff = daysBetween(lastCompletedDate, todayStr);
  if (diff === 0) {
    const cycleDay = ((count - 1) % 7) + 1;
    return { count, completedToday: true, activeSlot: cycleDay };
  }
  if (diff === 1) {
    const nextDay = (count % 7) + 1;
    return { count, completedToday: false, activeSlot: nextDay };
  }
  return { count: 0, completedToday: false, activeSlot: 1 };
}

export function recordPuzzleWin(save, info, todayStr = getLocalDateStr()) {
  const effective = getEffectiveStreak(save, todayStr);
  if (!effective.completedToday) {
    save.streak = {
      count: effective.count + 1,
      lastCompletedDate: todayStr,
    };
  }

  const stars = info.mistakes === 0 ? 3 : info.mistakes === 1 ? 2 : 1;

  if (info.mode === 'campaign' && info.levelNum) {
    const key = String(info.levelNum);
    const prev = save.completedLevels[key];
    save.completedLevels[key] = {
      stars: prev ? Math.max(prev.stars, stars) : stars,
      bestTime: prev ? Math.min(prev.bestTime, info.elapsedSeconds) : info.elapsedSeconds,
    };
    if (info.levelNum >= save.maxUnlockedLevel) {
      save.maxUnlockedLevel = info.levelNum + 1;
    }
    save.currentLevel = info.levelNum + 1;
  } else if (info.mode === 'daily' && info.dateStr) {
    save.dailyCompleted[info.dateStr] = {
      stars,
      time: info.elapsedSeconds,
      mistakes: info.mistakes,
    };
  }

  const keys = ['catScan', 'pawSwipe', 'nineLives', 'autoCross'];
  const rewardKey = keys[(info.levelNum || effective.count || 0) % keys.length];
  save.inventory[rewardKey] = Math.min(9, (save.inventory[rewardKey] || 0) + 1);

  save.activeSession = null;
  saveState(save);
  return { stars, rewardKey };
}
