import { GameMode, Player, RelayTeamState, TeamName } from '../types';
import { Language } from './translations';

export const GAME_MODES: GameMode[] = ['CLASSIC', 'WORD_RUSH', 'SURVIVAL', 'RELAY_RACE', 'DUEL', 'SECRET_WORD'];
export const MODE_LABELS: Record<Language, Record<GameMode, string>> = {
  TR: { CLASSIC: 'Klasik', WORD_RUSH: 'Word Rush', SURVIVAL: 'Hayatta Kalma', RELAY_RACE: 'Bayrak Yarışı', DUEL: '1v1 Düello', SECRET_WORD: 'Tuzak (Gizli Kelime)' },
  EN: { CLASSIC: 'Classic', WORD_RUSH: 'Word Rush', SURVIVAL: 'Survival', RELAY_RACE: 'Relay Race', DUEL: '1v1 Duel', SECRET_WORD: 'Secret Word' },
};
export const MODE_HINTS: Record<Language, Record<GameMode, string>> = {
  TR: {
    CLASSIC: '5 tur · Klasik yarış',
    WORD_RUSH: '180 sn · Seri kelime',
    SURVIVAL: 'Süre kazan · Eleme',
    RELAY_RACE: '4 takım · 15 sn hamle',
    DUEL: '1v1 · Ortak tahta',
    SECRET_WORD: 'Kelimeyi rakip seçer',
  },
  EN: {
    CLASSIC: '5 rounds · Classic race',
    WORD_RUSH: '180s · Speed streak',
    SURVIVAL: 'Time bonus · Elimination',
    RELAY_RACE: '4 teams · 15s turns',
    DUEL: '1v1 · Shared board',
    SECRET_WORD: 'Players set the word',
  },
};
export const MODE_DESCRIPTIONS: Record<Language, Record<GameMode, string>> = {
  TR: {
    CLASSIC: 'Her turda aynı 5 harfli kelimeyi rakiplerinden önce ve en az tahminde bul.',
    WORD_RUSH: '180 saniye boyunca art arda en fazla kelimeyi çöz; hız kesmeden puan topla.',
    SURVIVAL: 'Yeşil harfler +3 sn, sarılar +1 sn kazandırır; çözülemeyen kelime -15 sn düşer. Son kalan kazanır.',
    RELAY_RACE: '4 takım ortak tahtada sırayla 15 saniyelik hamleler yapar; takım puanları turlar boyunca birikir.',
    DUEL: '2 oyuncu ortak 6 tahminde sırayla hamle yapar; her hamle için 20 saniye süren vardır.',
    SECRET_WORD: 'Oyuncular sırayla gizli 5 harfli kelime belirler; rakipler kelimeyi bulmaya çalışır.',
  },
  EN: {
    CLASSIC: 'Solve the same 5-letter word faster and in fewer guesses than your rivals.',
    WORD_RUSH: 'Solve as many consecutive 5-letter words as you can in 180 seconds.',
    SURVIVAL: 'Greens add +3s and yellows +1s; a missed word costs -15s. Last player standing wins.',
    RELAY_RACE: '4 teams take 15-second turns on a shared board; team scores accumulate across rounds.',
    DUEL: '2 players alternate on 6 shared guesses with 20 seconds per turn.',
    SECRET_WORD: 'Players take turns setting a secret 5-letter word for opponents to solve.',
  },
};
export const TEAM_NAMES: TeamName[] = ['RED', 'BLUE', 'GREEN', 'YELLOW'];
export const TEAM_COLORS: Record<TeamName, string> = { RED: '#ef4444', BLUE: '#3b82f6', GREEN: '#22c55e', YELLOW: '#eab308' };
export const teamLabel = (team: TeamName, language: Language): string =>
  language === 'TR' ? ({ RED: 'Kırmızı Takım', BLUE: 'Mavi Takım', GREEN: 'Yeşil Takım', YELLOW: 'Sarı Takım' })[team] : team + ' TEAM';

export interface ScoreEntry extends Pick<Player, 'id' | 'nickname' | 'score' | 'roundScore' | 'color' | 'hasSolved' | 'attemptsCount'> {
  memberIds: string[];
  detail?: string;
}
export function scoreEntries(players: Player[], mode: GameMode, teams: Record<TeamName, RelayTeamState> | undefined, teamPlay: boolean, language: Language): ScoreEntry[] {
  if ((mode === 'RELAY_RACE' || teamPlay) && teams) {
    return TEAM_NAMES.filter(name => teams[name].players.length > 0).map(name => ({
      id: name, nickname: teamLabel(name, language), color: TEAM_COLORS[name],
      score: teams[name].score, roundScore: teams[name].roundScore,
      attemptsCount: teams[name].attemptsCount, hasSolved: teams[name].hasSolved,
      memberIds: teams[name].players,
    })).sort((a, b) => b.score - a.score);
  }
  const sorted = players.filter(p => !p.isSpectator).slice().sort((a, b) => {
    if (mode === 'SURVIVAL') {
      if (Boolean(a.isEliminated) !== Boolean(b.isEliminated)) return a.isEliminated ? 1 : -1;
      return (b.survivalTotalTime ?? 0) - (a.survivalTotalTime ?? 0) || (b.survivalTimeRemaining ?? 0) - (a.survivalTimeRemaining ?? 0);
    }
    return b.score - a.score || (mode === 'WORD_RUSH'
      ? (a.lastWordRushSolveTime ?? 0) - (b.lastWordRushSolveTime ?? 0) || (a.wordRushTotalGuesses ?? 0) - (b.wordRushTotalGuesses ?? 0)
      : 0);
  });
  return sorted.map(p => ({ ...p, memberIds: [p.id],
    detail: mode === 'SURVIVAL' ? (p.isEliminated ? (language === 'TR' ? 'Elendi' : 'Eliminated') : (language === 'TR' ? 'Hayatta' : 'Alive')) + ' · ' + (p.survivalTotalTime ?? 0) + 's' : undefined,
  }));
}
