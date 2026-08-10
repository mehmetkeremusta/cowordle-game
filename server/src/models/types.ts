export type TileColor = 'correct' | 'present' | 'absent' | 'empty';

export interface Player {
  id: string;              // Socket ID
  sessionToken: string;    // Yeniden bağlanma anahtarı (client-side'da localStorage'da saklanır)
  nickname: string;
  score: number;
  roundScore: number;
  attemptsCount: number;
  hasSolved: boolean;
  finishTimestamp: number | null;
  isHost: boolean;
  color: string;           // Neon Aura Rengi
  matrix: TileColor[][];   // 6x5 renk matrisi
  guessedWords: string[];  // Tahmin edilen kelimeler
}

export interface Room {
  id: string;              // 6 haneli oda kodu (örn: WDL-842)
  isPublic: boolean;
  language: 'EN' | 'TR';
  isHardMode?: boolean;
  status: 'LOBBY' | 'PLAYING' | 'ROUND_END' | 'MATCH_END' | 'GAME_OVER';
  currentRound: number;    // 1-5
  targetWord: string;      
  roundDuration: number;   // 90, 120 veya 150 saniye
  roundStartTime: number;
  timeRemaining: number;
  maxGuesses: number;      // Dinamik tahmin hakkı (örn: 4, 5, 6, 7, 8)
  players: Map<string, Player>;
  availableColors: string[]; // Boşta olan renkler havuzu
  lastActivity: number;    // Garbage Collection için son aktivite zamanı
}
