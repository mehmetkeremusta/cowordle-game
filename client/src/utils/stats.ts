export type DailyWordLanguage = 'TR' | 'EN';

export interface DailyWordStats {
  played: number;
  wins: number;
  currentStreak: number;
  maxStreak: number;
  guessDistribution: number[];
}

interface StoredDailyWordStats extends DailyWordStats {
  completedDates: string[];
  lastWinDate: string | null;
}

interface DailyWordStatsStore {
  version: 2;
  languages: Record<DailyWordLanguage, StoredDailyWordStats>;
}

interface DailyResult {
  language: DailyWordLanguage;
  puzzleKey: string;
  isWin: boolean;
  guesses: number;
}

const STATS_KEY = 'cowordle_daily_stats_v2';
const MAX_GUESSES = 6;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

const createEmptyLanguageStats = (): StoredDailyWordStats => ({
  played: 0,
  wins: 0,
  currentStreak: 0,
  maxStreak: 0,
  guessDistribution: Array<number>(MAX_GUESSES).fill(0),
  completedDates: [],
  lastWinDate: null,
});

const createEmptyStore = (): DailyWordStatsStore => ({
  version: 2,
  languages: {
    TR: createEmptyLanguageStats(),
    EN: createEmptyLanguageStats(),
  },
});

const isDateKey = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

const toNonNegativeInteger = (value: unknown): number => (
  typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : 0
);

const sanitizeLanguageStats = (value: unknown): StoredDailyWordStats => {
  if (!value || typeof value !== 'object') return createEmptyLanguageStats();

  const candidate = value as Partial<StoredDailyWordStats>;
  const guessDistribution = Array.isArray(candidate.guessDistribution)
    ? Array.from({ length: MAX_GUESSES }, (_, index) => toNonNegativeInteger(candidate.guessDistribution?.[index]))
    : Array<number>(MAX_GUESSES).fill(0);
  const completedDates = Array.isArray(candidate.completedDates)
    ? [...new Set(candidate.completedDates.filter(isDateKey))]
    : [];

  const played = toNonNegativeInteger(candidate.played);
  const wins = Math.min(toNonNegativeInteger(candidate.wins), played);
  const currentStreak = toNonNegativeInteger(candidate.currentStreak);

  return {
    played,
    wins,
    currentStreak,
    maxStreak: Math.max(toNonNegativeInteger(candidate.maxStreak), currentStreak),
    guessDistribution,
    completedDates,
    lastWinDate: isDateKey(candidate.lastWinDate) ? candidate.lastWinDate : null,
  };
};

const readStore = (): DailyWordStatsStore => {
  if (typeof localStorage === 'undefined') return createEmptyStore();

  try {
    const rawValue = localStorage.getItem(STATS_KEY);
    if (!rawValue) return createEmptyStore();

    const parsed = JSON.parse(rawValue) as Partial<DailyWordStatsStore>;
    if (parsed.version !== 2 || !parsed.languages) return createEmptyStore();

    return {
      version: 2,
      languages: {
        TR: sanitizeLanguageStats(parsed.languages.TR),
        EN: sanitizeLanguageStats(parsed.languages.EN),
      },
    };
  } catch {
    return createEmptyStore();
  }
};

const writeStore = (store: DailyWordStatsStore): void => {
  if (typeof localStorage === 'undefined') return;

  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(store));
  } catch {
    // Statistics are optional; a blocked or full localStorage must not break the game.
  }
};

const getPuzzleDate = (language: DailyWordLanguage, puzzleKey: string): string | null => {
  const prefix = `wordle_daily_${language}_`;
  if (!puzzleKey.startsWith(prefix)) return null;

  const dateKey = puzzleKey.slice(prefix.length);
  return isDateKey(dateKey) ? dateKey : null;
};

const getUtcDateKey = (date: Date): string => (
  `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
);

const getDayDifference = (laterDate: string, earlierDate: string): number => (
  (Date.parse(`${laterDate}T00:00:00Z`) - Date.parse(`${earlierDate}T00:00:00Z`)) / DAY_IN_MS
);

export const getDailyWordStats = (
  language: DailyWordLanguage,
  currentDate: Date = new Date(),
): DailyWordStats => {
  const stats = readStore().languages[language];
  const today = getUtcDateKey(currentDate);
  const daysSinceLastWin = stats.lastWinDate ? getDayDifference(today, stats.lastWinDate) : null;
  const currentStreak = daysSinceLastWin !== null && daysSinceLastWin >= 0 && daysSinceLastWin <= 1
    ? stats.currentStreak
    : 0;

  return {
    played: stats.played,
    wins: stats.wins,
    currentStreak,
    maxStreak: stats.maxStreak,
    guessDistribution: [...stats.guessDistribution],
  };
};

export const recordDailyWordResult = ({
  language,
  puzzleKey,
  isWin,
  guesses,
}: DailyResult): boolean => {
  const puzzleDate = getPuzzleDate(language, puzzleKey);
  if (!puzzleDate || !Number.isInteger(guesses) || guesses < 1 || guesses > MAX_GUESSES) return false;

  const store = readStore();
  const stats = store.languages[language];

  // A reset/reload can replay the board, but a daily puzzle must affect stats only once.
  if (stats.completedDates.includes(puzzleDate)) return false;

  stats.completedDates.push(puzzleDate);
  stats.played += 1;

  if (isWin) {
    const continuesStreak = stats.lastWinDate !== null
      && getDayDifference(puzzleDate, stats.lastWinDate) === 1
      && stats.currentStreak > 0;

    stats.wins += 1;
    stats.currentStreak = continuesStreak ? stats.currentStreak + 1 : 1;
    stats.maxStreak = Math.max(stats.maxStreak, stats.currentStreak);
    stats.guessDistribution[guesses - 1] += 1;
    stats.lastWinDate = puzzleDate;
  } else {
    stats.currentStreak = 0;
  }

  writeStore(store);
  return true;
};
