import { TileColor } from '../types';

export interface DailyState {
  dateKey: string;
  language: 'TR' | 'EN';
  completed: boolean;
  solved: boolean;
  attempts: number;
  maxGuesses: number;
  guesses: string[];
  grid: TileColor[][];
  word?: string;
  updatedAt: number;
}

const DAILY_STORAGE_PREFIX = 'cowordle_daily_v1_';

export const getUtcDateKey = (date: Date = new Date()): string => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getDailyStorageKey = (language: 'TR' | 'EN', dateKey: string): string =>
  `${DAILY_STORAGE_PREFIX}${language}_${dateKey}`;

export const loadDailyState = (language: 'TR' | 'EN', date: Date = new Date()): DailyState | null => {
  const dateKey = getUtcDateKey(date);
  try {
    const raw = localStorage.getItem(getDailyStorageKey(language, dateKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DailyState>;
    if (
      parsed.dateKey !== dateKey
      || parsed.language !== language
      || typeof parsed.completed !== 'boolean'
      || typeof parsed.solved !== 'boolean'
      || typeof parsed.attempts !== 'number'
      || typeof parsed.maxGuesses !== 'number'
      || !Array.isArray(parsed.guesses)
      || !Array.isArray(parsed.grid)
    ) {
      return null;
    }
    return {
      dateKey,
      language,
      completed: parsed.completed,
      solved: parsed.solved,
      attempts: parsed.attempts,
      maxGuesses: parsed.maxGuesses,
      guesses: parsed.guesses.filter((g): g is string => typeof g === 'string'),
      grid: parsed.grid,
      word: typeof parsed.word === 'string' ? parsed.word : undefined,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
};

export const saveDailyState = (state: DailyState): void => {
  try {
    const targetKey = getDailyStorageKey(state.language, state.dateKey);
    localStorage.setItem(targetKey, JSON.stringify(state));

    // Prune stale daily records from previous days for this language.
    const langPrefix = `${DAILY_STORAGE_PREFIX}${state.language}_`;
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(langPrefix) && key !== targetKey) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    // Ignore storage quota or private-mode errors.
  }
};

export const formatDailyShareText = (
  state: Pick<DailyState, 'solved' | 'attempts' | 'maxGuesses' | 'grid'>,
  uiLanguage: 'TR' | 'EN',
): string => {
  const rows = state.grid
    .filter(row => row.some(c => c !== 'empty'))
    .map(row => row.map(c => (c === 'correct' ? '🟩' : c === 'present' ? '🟨' : '⬛')).join(''))
    .join('\n');
  const score = `${state.solved ? state.attempts : 'X'}/${state.maxGuesses}`;
  const label = uiLanguage === 'TR' ? 'Günün Kelimesi' : 'Daily Word';
  return `CoWordle — ${label} (${score})\n\n${rows}\n\n${window.location.origin}`;
};

type DurationFormatCtor = new (
  locale: string,
  options: { style: 'digital'; hoursDisplay?: 'always' | 'auto' },
) => { format: (duration: { hours: number; minutes: number; seconds: number }) => string };

export const formatCountdownToNextUtcDay = (uiLanguage: 'TR' | 'EN', now: Date = new Date()): string => {
  const nextUtcMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  const diffSec = Math.max(0, Math.floor((nextUtcMidnight - now.getTime()) / 1000));
  const hours = Math.floor(diffSec / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;

  const DurationFormat = (Intl as unknown as { DurationFormat?: DurationFormatCtor }).DurationFormat;
  if (typeof DurationFormat === 'function') {
    try {
      const locale = uiLanguage === 'TR' ? 'tr-TR' : 'en-US';
      return new DurationFormat(locale, { style: 'digital', hoursDisplay: 'always' }).format({
        hours,
        minutes,
        seconds,
      });
    } catch {
      // Fall through to manual formatting.
    }
  }

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};
