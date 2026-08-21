export type TileColor = 'correct' | 'present' | 'absent' | 'empty';
export type TeamName = 'RED' | 'BLUE' | 'GREEN' | 'YELLOW';

export interface ChatMessage {
  id: string;
  playerId: string;
  message: string;
  timestamp: number;
}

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
  guessedWords?: string[]; // Oyuncunun yaptığı tahminler (sunucudan geliyorsa)
  wordRushScore?: number;
  wordRushTotalGuesses?: number;
  lastWordRushSolveTime?: number;
  currentWordIndex?: number;
  isEliminated?: boolean;
  isSpectator?: boolean;
  isDisconnected?: boolean;
  survivalTimeRemaining?: number;
  survivalTotalTime?: number;
  
  // Relay Race Mode
  team?: 'RED' | 'BLUE';
  
  // Hardcore Mode
  hardcoreCounts?: { correct: number, present: number, absent: number }[];
  
  // Secret Word Mode
  secretWord?: string;
  selectedRound?: number;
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
  difficulty?: 'NORMAL' | 'HARDCORE';
  isTeamPlay?: boolean;
  gameMode?: 'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE' | 'SECRET_WORD' | 'DUEL';
  isDaily?: boolean;
  chatEnabled?: boolean;
  status: 'LOBBY' | 'PLAYING' | 'ROUND_END' | 'MATCH_END' | 'GAME_OVER' | 'WORD_SELECTION' | 'ROUND_SELECTION';
  currentRound: number;    // 1-5
  targetWord?: string;      
  roundDuration?: number;  // 90, 120, 150 saniye
  targetWords?: string[];
  totalRounds?: number;
  roundSelectionOrder?: string[];
  currentSelectorIndex?: number;
  roundOwners?: Record<number, string>;
  roundStartTime?: number;
  timeRemaining: number;   
  maxGuesses: number;
  players: Record<string, Player>;
  teams?: Record<TeamName, RelayTeamState>;
  availableColors: string[];
  lastActivity: number;
  previousMatchScores?: Record<string, number>;
  
  // Secret Word Mode States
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
