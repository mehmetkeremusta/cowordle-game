export type TileColor = 'correct' | 'present' | 'absent' | 'empty';

export interface Player {
  id: string;              // Socket ID
  sessionToken?: string;   // LocalStorage'da saklanan token
  nickname: string;
  score: number;
  roundScore: number;
  attemptsCount: number;
  hasSolved: boolean;
  finishTimestamp: number | null;
  isHost: boolean;
  color: string;           // Neon Aura Rengi
  matrix: TileColor[][];   // 6x5 renk matrisi
  wordRushScore?: number;
  wordRushTotalGuesses?: number;
  lastWordRushSolveTime?: number;
  currentWordIndex?: number;
  isEliminated?: boolean;
  survivalTimeRemaining?: number;
  survivalTotalTime?: number;
  
  // Relay Race Mode
  team?: 'RED' | 'BLUE';
}

export interface RelayTeamState {
  board: TileColor[][];
  guessedWords: string[];
  currentTurnPlayerId: string | null;
  turnExpiresAt: number | null;
  hasSolved: boolean;
  score: number;
  attemptsCount: number;
}

export interface DuelState {
  board: TileColor[][];
  guessedWords: string[];
  currentTurnPlayerId: string | null;
  roundStarterPlayerId: string | null;
  turnExpiresAt: number | null;
  duelScores: { [playerId: string]: number };
}

export interface Room {
  id: string;              // 6 haneli oda kodu (Örn: WDL-842)
  isPublic: boolean;
  language: 'EN' | 'TR';
  isHardMode?: boolean;
  isTeamPlay?: boolean;
  gameMode?: 'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE' | 'DUEL';
  status: 'LOBBY' | 'PLAYING' | 'ROUND_END' | 'MATCH_END' | 'GAME_OVER';
  currentRound: number;    // 1-5
  targetWord?: string;      
  roundDuration?: number;  // 90, 120, 150 saniye
  roundStartTime?: number;
  timeRemaining: number;   
  players: Record<string, Player>;
  availableColors: string[]; // Boşta olan renkler havuzu
  
  // Relay Race
  teams?: {
    RED: RelayTeamState;
    BLUE: RelayTeamState;
  };
  
  // Duel Mode
  duelState?: DuelState;
}

export interface GameState {
  guesses: string[];
  currentGuess: string;
  isGameOver: boolean;
  isGameWon: boolean;
  solution: string;
}
