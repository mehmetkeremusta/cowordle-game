export type TileColor = 'correct' | 'present' | 'absent' | 'empty';
export type TeamName = 'RED' | 'BLUE' | 'GREEN' | 'YELLOW';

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
  
  // Word Rush Mode
  currentWordIndex?: number;
  wordRushScore?: number;
  wordRushTotalGuesses?: number;
  lastWordRushSolveTime?: number;
  
  // Survival Mode
  survivalTimeRemaining?: number; // Kalan hayatta kalma süresi (saniye)
  survivalTotalTime?: number;    // Oyuncunun hayatta kaldığı toplam süre (elendiğinde sabitlenir)
  isEliminated?: boolean;        // Survival modunda süresi bitip elendi mi?
  
  // Relay Race Mode
  team?: TeamName;               // Hangi takımda olduğu
}

export interface RelayTeamState {
  players: string[];             // Takımdaki oyuncuların id'leri
  board: TileColor[][];          // Takımın ortak tahtası
  guessedWords: string[];        // Takımın ortak tahminleri
  currentTurnPlayerId: string | null; // Şu an kimin sırası
  turnExpiresAt: number | null;  // Sıranın biteceği zaman (15 saniye)
  hasSolved: boolean;            // Bu turda kelimeyi buldular mı?
  finishTimestamp?: number;      // Ne zaman buldukları
  score: number;                 // Takımın tur kazanma puanı
  attemptsCount: number;         // Takımın toplam deneme sayısı
}

export interface DuelState {
  board: TileColor[][];          // Ortak tahta
  guessedWords: string[];        // Ortak tahminler
  currentTurnPlayerId: string | null; // Şu an kimin sırası
  roundStarterPlayerId: string | null; // Tura kim başladı (sıra değişimi için)
  turnExpiresAt: number | null;  // Sıranın bitiş zamanı (20 sn)
  duelScores: { [playerId: string]: number }; // Her oyuncunun kazandığı tur sayısı
}

export interface Room {
  id: string;              // 6 haneli oda kodu (örn: WDL-842)
  isPublic: boolean;
  language: 'EN' | 'TR';
  isHardMode?: boolean;
  isTeamPlay?: boolean;    // Klasik modda takımlı oyun seçeneği
  gameMode?: 'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE' | 'DUEL';
  status: 'LOBBY' | 'PLAYING' | 'ROUND_END' | 'MATCH_END' | 'GAME_OVER';
  currentRound: number;    // 1-5
  targetWord: string;      
  targetWords?: string[];  // Word Rush modundaki kelime listesi
  roundDuration: number;   // 90, 120 veya 150 saniye
  roundStartTime: number;
  timeRemaining: number;
  maxGuesses: number;      // Dinamik tahmin hakkı (örn: 4, 5, 6, 7, 8)
  totalRounds?: number;    // Modlara özel toplam tur (Word Rush: sınırsız ama süreli)
  players: Map<string, Player>;
  teams?: Record<TeamName, RelayTeamState>;
  duelState?: DuelState;     // Duel Mode State
  availableColors: string[]; // Boşta olan renkler havuzu
  lastActivity: number;    // Garbage Collection için son aktivite zamanı
}
