export type TileColor = 'correct' | 'present' | 'absent' | 'empty';

export interface Player {
  id: string;
  sessionToken: string;
  nickname: string;
  score: number;
  roundScore: number;
  attemptsCount: number;
  hasSolved: boolean;
  finishTimestamp: number | null;
  isHost: boolean;
  color: string;
  matrix: TileColor[][];
  guessedWords: string[];
  isSpectator?: boolean;
  isDisconnected?: boolean;
  disconnectedAt?: number;
  disconnectTimeout?: NodeJS.Timeout;
}

export interface Room {
  id: string;
  isPublic: boolean;
  language: 'EN' | 'TR';
  gameMode: 'CLASSIC';
  isHardMode?: boolean;
  isDaily?: boolean;
  status: 'LOBBY' | 'PLAYING' | 'ROUND_END' | 'MATCH_END' | 'GAME_OVER';
  currentRound: number;
  targetWord: string;
  targetWords?: string[];
  roundDuration: number;
  roundStartTime: number;
  timeRemaining: number;
  maxGuesses: number;
  totalRounds?: number;
  players: Map<string, Player>;
  availableColors: string[];
  lastActivity: number;
  previousMatchScores?: Record<string, number>;
}
