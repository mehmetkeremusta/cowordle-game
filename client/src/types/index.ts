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
}

export interface Room {
  id: string;              // 6 haneli oda kodu (örn: WDL-842)
  isPublic: boolean;
  language: 'EN' | 'TR';
  status: 'LOBBY' | 'PLAYING' | 'ROUND_END' | 'MATCH_END' | 'GAME_OVER';
  currentRound: number;    // 1-5
  targetWord?: string;      
  roundDuration?: number;  // 90, 120, 150 saniye
  roundStartTime?: number;
  timeRemaining: number;   
  players: Record<string, Player>;
  availableColors: string[]; // Boşta olan renkler havuzu
}

export interface GameState {
  guesses: string[];
  currentGuess: string;
  isGameOver: boolean;
  isGameWon: boolean;
  solution: string;
}
