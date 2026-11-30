import { GameMode, Player, RelayTeamState, TeamName } from '../types';
import { Language } from './translations';

export const GAME_MODES: GameMode[] = ['CLASSIC', 'WORD_RUSH', 'SURVIVAL', 'RELAY_RACE', 'DUEL', 'SECRET_WORD'];
export const MODE_LABELS: Record<Language, Record<GameMode, string>> = {
  TR: { CLASSIC: 'Klasik', WORD_RUSH: 'Word Rush', SURVIVAL: 'Hayatta Kalma', RELAY_RACE: 'Bayrak Yarışı', DUEL: '1v1 Düello', SECRET_WORD: 'Tuzak (Gizli Kelime)' },
  EN: { CLASSIC: 'Classic', WORD_RUSH: 'Word Rush', SURVIVAL: 'Survival', RELAY_RACE: 'Relay Race', DUEL: '1v1 Duel', SECRET_WORD: 'Secret Word' },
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
