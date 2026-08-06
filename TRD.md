# TRD.md — Teknik Gereksinimler Dokümanı (Technical Requirements)

> **Teknik Standart**: Bu belge; sistem mimarisini, WebSocket olay protokolünü, veri modellerini, anti-cheat doğrulama motorunu ve performans standartlarını tanımlayan teknik sözleşmedir.

---

## 1. Sistem Mimarisi ve Dizin Yapısı

### 1.1. Monorepo Mimarisi
```text
/pisa
├── server/                 # Node.js + Express + Socket.io Backend
│   ├── src/
│   │   ├── dictionaries/   # TR / EN 5 harfli kelime havuzları (JSON)
│   │   ├── engines/        # Wordle doğrulama ve puanlama motoru
│   │   ├── models/         # Room, Player ve GameState veri tipleri
│   │   ├── sockets/        # Socket.io event router & oda yöneticisi
│   │   └── server.ts       # Sunucu giriş noktası ve HTTP/WS sunucu
│   └── package.json
├── client/                 # React 18 + Vite + TypeScript Frontend
│   ├── src/
│   │   ├── components/     # Board, Tile, Keyboard, OpponentGrid, Header, Modal
│   │   ├── hooks/          # useSocket, useWordle, useKeyboard
│   │   ├── services/       # Socket API & LocalStorage servisi
│   │   ├── types/          # Paylaşılan oyun ve socket tipleri
│   │   ├── App.tsx
│   │   └── index.css       # Tasarım sistemi & mikro-animasyonlar
│   └── package.json
└── AGENTS.md, DESIGN.md, INTENT.md, MEMORY.md, TRD.md
```

---

## 2. WebSocket Olay Protokolü (Event-Driven Socket Contract)

### 2.1. İstemciden Sunucuya (Client → Server)
| Olay (Event) | Yük (Payload) | Açıklama |
| :--- | :--- | :--- |
| `create_room` | `{ nickname: string, isPublic: boolean, language: 'EN' \| 'TR' }` | Yeni oda oluşturur; oluşturanı Host yapar. |
| `join_room` | `{ roomId: string, nickname: string }` | Var olan odaya katılır (Maks. 8 kişi). |
| `get_public_rooms` | `void` | Aktif public lobi listesini talep eder. |
| `start_game` | `{ roomId: string }` | Yalnızca Host tarafından tetiklenir; 5 turluk maçı başlatır. |
| `submit_guess` | `{ roomId: string, guess: string }` | 5 harfli tahmini sunucuya gönderir. |
| `leave_room` | `{ roomId: string }` | Odadan ayrılma bildirimi. |

### 2.2. Sunucudan İstemciye (Server → Client)
| Olay (Event) | Yük (Payload) | Açıklama |
| :--- | :--- | :--- |
| `room_state` | `{ room: RoomData }` | Oda ve oyuncu listesinin anlık durumu. |
| `game_started` | `{ round: number, totalRounds: 5, duration: 90 }` | Turun başladığını bildirir; 90s sayaç tetiklenir. |
| `guess_result` | `{ row: number, result: TileColor[], isCorrect: boolean, remainingAttempts: number }` | Tahmini yapan oyuncuya kendi renk sonucunu döner. |
| `opponent_guess`| `{ playerId: string, row: number, result: TileColor[] }` | Rakiplere harf vermeden sadece renk matrisini iletir. |
| `round_ended` | `{ targetWord: string, roundScores: ScoreEntry[], isMatchOver: boolean }` | Tur bittiğinde kelimeyi ifşa eder ve puanları dağıtır. |
| `match_ended` | `{ finalLeaderboard: LeaderboardEntry[], winner: PlayerData }` | 5 turun sonunda nihai şampiyonu ilan eder. |
| `error_toast` | `{ message: string }` | "Kelime sözlükte yok", "Oda dolu" vb. kibar hata bildirimi. |

---

## 3. Anti-Cheat ve Doğrulama Motoru

### 3.1. Harf Renklendirme Algoritması (Duplicate-Safe Wordle Engine)
Sunucu tarafında hedef kelime $T$ ve tahmin $G$ için iki geçişli (Two-Pass) doğrulama:
1. **1. Geçiş (Yeşil / Exact Match):** $G[i] == T[i]$ ise `TileColor.CORRECT` (🟩) atanır ve $T$ içindeki harf sayacı düşürülür.
2. **2. Geçiş (Sarı / Present):** $G[i] \neq T[i]$ ve harf $T$ havuzunda mevcutsa `TileColor.PRESENT` (🟨) atanır; aksi halde `TileColor.ABSENT` (⬛).

> [!IMPORTANT]
> Hedef kelime istemciye (`client`) yalnızca `round_ended` olayında gönderilir. Tur devam ederken hiçbir istemci belleğinde hedef kelime bulunamaz.

### 3.2. Sözlük Doğrulama Veri Yapısı
* Türkçe ve İngilizce için 5 harfli kelimeler belleğe `Set<string>` olarak yüklenir ($O(1)$ anlık sorgulama süresi).
* Hedef kelimeler, güncel ve yaygın kullanılan kelimeler havuzundan rastgele seçilir.

---

## 4. Veri Modelleri (TypeScript Types)

```typescript
export type TileColor = 'correct' | 'present' | 'absent' | 'empty';

export interface Player {
  id: string;              // Socket ID
  sessionToken: string;    // Yeniden bağlanma anahtarı
  nickname: string;
  score: number;           // Toplam maç puanı
  roundScore: number;      // Mevcut turda kazanılan puan
  attemptsCount: number;   // Mevcut turdaki tahmin sayısı (1-6)
  hasSolved: boolean;      // Mevcut turu doğru bildi mi?
  finishTimestamp: number | null; // Doğru bilme milisaniye zaman damgası
  isHost: boolean;
  matrix: TileColor[][];   // 6x5 renk matrisi (rakiplere yayınlanan)
}

export interface Room {
  id: string;              // 6 haneli oda kodu (örn: "WDL-842")
  isPublic: boolean;
  language: 'EN' | 'TR';
  status: 'LOBBY' | 'PLAYING' | 'ROUND_END' | 'MATCH_END';
  currentRound: number;    // 1-5
  targetWord: string;      // Yalnızca sunucu belleğinde tutulur
  roundStartTime: number;
  timeRemaining: number;   // Saniye cinsinden (varsayılan 90)
  players: Map<string, Player>;
}
```

---

## 5. Puanlama & Sıralama Hiyerarşisi

Tur sona erdiğinde (veya herkes bildiğinde) sıralama şu kurala göre hesaplanır:
$$\text{Sıralama} = \min(\text{attemptsCount}) \longrightarrow \min(\text{finishTimestamp})$$

* **1. Sıra:** 100 Puan
* **2. Sıra:** 75 Puan
* **3. Sıra:** 50 Puan
* **4. ve sonrası:** 25 Puan
* **Bilemeyenler / Süresi Dolanlar:** 0 Puan

---

## 6. Güvenlik, Hata Toleransı & Performans (NFRs)

1. **Gecikme (Latency):** WebSocket broadcast süresi $\leq 50\text{ms}$.
2. **Hız Sınırlayıcı (Rate Limiting):** Oyuncu başına saniyede maksimum 3 tahmin denemesi (Brute-force ve flood engeli).
3. **Zombi Oda Temizliği:** 10 dakika boyunca aktif socket bağlantısı kalmayan veya hareketsiz olan odalar bellekten otomatik silinir (`GC Interval: 60s`).
4. **Bağlantı Yenileme (Auto-Reconnect):** Oyuncu bağlantısı anlık kopsa dahi `sessionToken` ile 30 saniye içinde aynı oda tahtasına kesintisiz dönebilir.
