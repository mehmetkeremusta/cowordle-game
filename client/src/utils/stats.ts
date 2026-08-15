export interface GameStats {
  played: number;
  wins: number;
  currentStreak: number;
  maxStreak: number;
}

const STATS_KEY = 'wordle_stats';

export const getStats = (): GameStats => {
  const defaultStats: GameStats = { played: 0, wins: 0, currentStreak: 0, maxStreak: 0 };
  try {
    const data = localStorage.getItem(STATS_KEY);
    return data ? JSON.parse(data) : defaultStats;
  } catch (e) {
    return defaultStats;
  }
};

export const saveStats = (stats: GameStats) => {
  localStorage.setItem(STATS_KEY, JSON.stringify(stats));
};

export const updateStatsOnGameEnd = (isWin: boolean) => {
  const stats = getStats();
  stats.played += 1;
  
  if (isWin) {
    stats.wins += 1;
    stats.currentStreak += 1;
    if (stats.currentStreak > stats.maxStreak) {
      stats.maxStreak = stats.currentStreak;
    }
  } else {
    stats.currentStreak = 0;
  }
  
  saveStats(stats);
};
