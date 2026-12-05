export type TileColor = 'correct' | 'present' | 'absent' | 'empty';
export type TeamName = 'RED' | 'BLUE' | 'GREEN' | 'YELLOW';
export type GameMode = 'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE' | 'SECRET_WORD' | 'DUEL';
export type Difficulty = 'NORMAL' | 'HARDCORE';
export interface HardcoreCounts { correct: number; present: number; absent: number; }
export interface RoundSummary {
  round: number;
  solved: boolean;
  attempts: number;
  maxGuesses: number;
  rows: TileColor[][];
}

export interface Player {
  id: string;
  sessionToken?: string;
  nickname: string;
  score: number;
  roundScore: number;
  attemptsCount: number;
  hasSolved: boolean;
  finishTimestamp: number | null;
  isHost: boolean;
  isReady?: boolean;
  color: string;
  matrix: TileColor[][];
  guessedWords?: string[];
  roundSummaries?: RoundSummary[];
  isSpectator?: boolean;
  isDisconnected?: boolean;
  disconnectedAt?: number;
  team?: TeamName;
  currentWordIndex?: number;
  wordRushScore?: number;
  wordRushTotalGuesses?: number;
  lastWordRushSolveTime?: number;
  survivalTimeRemaining?: number;
  survivalTotalTime?: number;
  survivalExpiresAt?: number;
  isEliminated?: boolean;
  hardcoreCounts?: HardcoreCounts[];
  manualColors?: TileColor[][];
  hasSubmittedSecretWord?: boolean;
  ownSecretWord?: string;
  selectedRound?: number;
}

export interface RelayTeamState {
  players: string[];
  board: TileColor[][];
  guessedWords: string[];
  currentTurnPlayerId: string | null;
  turnExpiresAt: number | null;
  hasSolved: boolean;
  finishTimestamp?: number;
  score: number;
  roundScore: number;
  attemptsCount: number;
  hardcoreCounts?: HardcoreCounts[];
  manualColors?: TileColor[][];
}

export interface DuelState {
  board: TileColor[][];
  guessedWords: string[];
  currentTurnPlayerId: string | null;
  roundStarterPlayerId: string | null;
  turnExpiresAt: number | null;
  duelScores: Record<string, number>;
  hardcoreCounts?: HardcoreCounts[];
  manualColors?: TileColor[][];
}

export interface Room {
  id: string;
  isPublic: boolean;
  language: 'EN' | 'TR';
  gameMode: GameMode;
  isHardMode?: boolean;
  difficulty?: Difficulty;
  isTeamPlay?: boolean;
  chatEnabled?: boolean;
  isDaily?: boolean;
  status: 'LOBBY' | 'PLAYING' | 'ROUND_END' | 'MATCH_END' | 'GAME_OVER' | 'WORD_SELECTION' | 'ROUND_SELECTION';
  currentRound: number;
  targetWord?: string;
  targetWords?: string[];
  roundDuration: number;
  roundStartTime?: number;
  timeRemaining: number;
  maxGuesses: number;
  totalRounds?: number;
  players: Record<string, Player>;
  availableColors: string[];
  lastActivity: number;
  previousMatchScores?: Record<string, number>;
  teams?: Record<TeamName, RelayTeamState>;
  duelState?: DuelState;
  roundSelectionOrder?: string[];
  currentSelectorIndex?: number;
  roundOwners?: Record<number, string>;
  phaseEndsAt?: number;
  nextRoundStartTime?: number | null;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  nickname?: string;
  message: string;
  timestamp: number;
}
export interface GameState {
  guesses: string[];
  currentGuess: string;
  isGameOver: boolean;
  isGameWon: boolean;
  solution: string;
}
