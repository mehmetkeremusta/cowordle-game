import { DictionaryEngine } from './DictionaryEngine';
import { ValidationResult, WordleValidator } from './WordleValidator';
import { GameMode, HardcoreCounts, Player, RelayTeamState, Room, TeamName, TileColor } from '../models/types';

export const GAME_MODES: GameMode[] = ['CLASSIC', 'WORD_RUSH', 'SURVIVAL', 'RELAY_RACE', 'SECRET_WORD', 'DUEL'];
export const TEAM_NAMES: TeamName[] = ['RED', 'BLUE', 'GREEN', 'YELLOW'];
export const UNLIMITED_DURATION = 86_400;
export const emptyBoard = (rows: number): TileColor[][] => Array.from({ length: rows }, () => Array<TileColor>(5).fill('empty'));
const countsOf = (colors: TileColor[]): HardcoreCounts => ({
  correct: colors.filter(color => color === 'correct').length,
  present: colors.filter(color => color === 'present').length,
  absent: colors.filter(color => color === 'absent').length,
});
type GuessHistory = { attemptsCount: number; guessedWords: string[]; matrix: TileColor[][] };
export type ModeGuessResult = { success: boolean; validation?: ValidationResult; error?: string };

// Rules operate only on the snapshot protected by RoomManager's storage lock.
// All deadlines are persisted timestamps, so restart/multiple instances cannot slow the clock.
export class ModeRules {
  private readonly dictionary = DictionaryEngine.getInstance();
  private readonly validator = new WordleValidator();

  start(room: Room, now: number): string | null {
    const newMatch = ['LOBBY', 'GAME_OVER', 'MATCH_END'].includes(room.status);
    const participants = [...room.players.values()].filter(p => !p.isDisconnected && (newMatch || !p.isSpectator));
    if (['SURVIVAL', 'SECRET_WORD', 'DUEL'].includes(room.gameMode) && participants.length < 2) {
      return 'Bu modu başlatmak için en az 2 bağlı oyuncu gerekir.';
    }
    if (room.gameMode === 'DUEL' && participants.length !== 2) return 'Düello tam 2 oyuncu ile oynanır.';
    if (!newMatch && room.currentRound >= (room.totalRounds ?? 5)) return 'Maç tamamlandı.';
    if (newMatch) {
      room.previousMatchScores = Object.fromEntries([...room.players.values()].map(p => [p.id, p.score]));
      room.currentRound = 0;
      room.targetWords = [];
      room.targetWord = '';
      room.duelState = undefined;
      room.teams = undefined;
      room.totalRounds = room.isDaily || ['WORD_RUSH', 'SURVIVAL'].includes(room.gameMode) ? 1 : 5;
      room.players.forEach(p => {
        p.score = 0;
        p.isSpectator = Boolean(p.isDisconnected);
        p.isReady = false;
        p.roundSummaries = [];
      });
    }
    room.nextRoundStartTime = null;
    if (room.gameMode === 'SECRET_WORD' && newMatch) {
      room.status = 'WORD_SELECTION';
      room.totalRounds = participants.length;
      room.phaseEndsAt = now + 30_000;
      room.timeRemaining = 30;
      room.roundSelectionOrder = [];
      room.roundOwners = {};
      room.roundWords = {};
      room.currentSelectorIndex = 0;
      room.players.forEach(p => { this.resetPlayer(p, room.maxGuesses); delete p.secretWord; delete p.selectedRound; });
    } else {
      this.beginRound(room, now);
    }
    room.lastActivity = now;
    return null;
  }

  private resetPlayer(p: Player, rows: number): void {
    p.roundScore = 0;
    p.attemptsCount = 0;
    p.hasSolved = false;
    p.finishTimestamp = null;
    p.matrix = emptyBoard(rows);
    p.guessedWords = [];
    p.hardcoreCounts = [];
    p.manualColors = emptyBoard(rows);
  }

  private beginRound(room: Room, now: number): void {
    room.currentRound += 1;
    room.status = 'PLAYING';
    delete room.phaseEndsAt;
    room.roundStartTime = now;
    room.timeRemaining = room.roundDuration;
    const endlessWords = room.gameMode === 'WORD_RUSH' || room.gameMode === 'SURVIVAL';
    if (endlessWords) room.targetWords = this.dictionary.getRandomTargetWords(room.language, 100);
    room.targetWord = room.isDaily ? this.dictionary.getDailyWord(room.language)
      : endlessWords ? room.targetWords![0]
      : room.gameMode === 'SECRET_WORD' ? (room.roundWords?.[room.currentRound] ?? this.dictionary.getRandomTargetWord(room.language))
      : this.dictionary.getRandomTargetWord(room.language);
    room.players.forEach(p => {
      this.resetPlayer(p, room.maxGuesses);
      if (room.gameMode === 'CLASSIC' && !p.isDisconnected) p.isSpectator = false;
      if (endlessWords) {
        p.currentWordIndex = 0;
        p.wordRushScore = 0;
        p.wordRushTotalGuesses = 0;
        p.lastWordRushSolveTime = 0;
        p.isEliminated = false;
        p.survivalExpiresAt = now + room.roundDuration * 1_000;
        p.survivalTimeRemaining = room.roundDuration;
        p.survivalTotalTime = 0;
      }
      if ((room.isTeamPlay || room.gameMode === 'RELAY_RACE') && !p.team) {
        const counts = TEAM_NAMES.map(team => [...room.players.values()].filter(player => player.team === team).length);
        p.team = TEAM_NAMES[counts.indexOf(Math.min(...counts))];
      }
    });
    if (room.isTeamPlay || room.gameMode === 'RELAY_RACE') {
      const previousTeams = room.teams;
      room.teams = Object.fromEntries(TEAM_NAMES.map((team): [TeamName, RelayTeamState] => {
        const players = [...room.players.values()].filter(p => p.team === team && !p.isSpectator).map(p => p.id);
        return [team, {
          players, board: emptyBoard(room.maxGuesses), guessedWords: [],
          currentTurnPlayerId: players[0] ?? null, turnExpiresAt: players.length ? now + 15_000 : null,
          hasSolved: false, score: previousTeams?.[team].score ?? 0, roundScore: 0, attemptsCount: 0,
          hardcoreCounts: [], manualColors: emptyBoard(room.maxGuesses),
        }];
      })) as Room['teams'];
    }
    if (room.gameMode === 'DUEL') {
      const ids = [...room.players.values()].filter(p => !p.isSpectator).map(p => p.id);
      const previous = room.duelState;
      const starter = ids.find(id => id !== previous?.roundStarterPlayerId) ?? ids[0];
      room.duelState = {
        board: emptyBoard(room.maxGuesses), guessedWords: [], currentTurnPlayerId: starter,
        roundStarterPlayerId: starter, turnExpiresAt: now + 20_000,
        duelScores: previous?.duelScores ?? Object.fromEntries(ids.map(id => [id, 0])),
        hardcoreCounts: [], manualColors: emptyBoard(room.maxGuesses),
      };
    }
  }

  submitSecret(room: Room, playerId: string, word: string, now: number): string | null {
    const player = room.players.get(playerId);
    if (room.status !== 'WORD_SELECTION' || !player || player.isSpectator || player.isDisconnected) return 'Kelime seçemezsiniz.';
    const normalized = this.dictionary.normalizeWord(word, room.language);
    if (normalized.length !== 5 || !this.dictionary.isValidWord(normalized, room.language)) return 'Kelime sözlükte bulunamadı.';
    player.secretWord = normalized;
    if ([...room.players.values()].filter(p => !p.isSpectator).every(p => p.secretWord)) this.beginSlotSelection(room, now);
    return null;
  }

  private beginSlotSelection(room: Room, now: number): void {
    const participants = [...room.players.values()].filter(p => !p.isSpectator);
    if (!participants.length) {
      room.status = 'GAME_OVER';
      room.nextRoundStartTime = null;
      delete room.phaseEndsAt;
      return;
    }
    // A departing setter's word remains private in roundWords once their slot is assigned.
    participants.forEach(p => { p.secretWord ??= this.dictionary.getRandomTargetWord(room.language); });
    participants.sort((a, b) => (room.previousMatchScores?.[b.id] ?? 0) - (room.previousMatchScores?.[a.id] ?? 0));
    room.roundSelectionOrder = participants.map(p => p.id);
    room.totalRounds = participants.length;
    room.currentSelectorIndex = 0;
    room.roundOwners = {};
    room.roundWords = {};
    room.status = 'ROUND_SELECTION';
    room.phaseEndsAt = now + 15_000;
    room.timeRemaining = 15;
    if (participants.length === 1) this.selectSlot(room, participants[0].id, 1, now);
  }

  selectSlot(room: Room, playerId: string, slot: number, now: number): string | null {
    const order = room.roundSelectionOrder ?? [];
    if (room.status !== 'ROUND_SELECTION' || order[room.currentSelectorIndex ?? 0] !== playerId) return 'Şu an sıra sizde değil.';
    if (!Number.isInteger(slot) || slot < 1 || slot > (room.totalRounds ?? 0) || room.roundOwners?.[slot]) return 'Geçersiz veya dolu tur.';
    const player = room.players.get(playerId);
    if (!player || player.isSpectator) return 'Oyuncu bulunamadı.';
    room.roundOwners ??= {};
    room.roundWords ??= {};
    room.roundOwners[slot] = playerId;
    room.roundWords[slot] = player.secretWord ?? this.dictionary.getRandomTargetWord(room.language);
    player.selectedRound = slot;
    room.currentSelectorIndex = (room.currentSelectorIndex ?? 0) + 1;
    const remainingIds = order.slice(room.currentSelectorIndex).filter(id => room.players.has(id));
    if (remainingIds.length <= 1) {
      if (remainingIds.length === 1) {
        const lastId = remainingIds[0];
        const last = room.players.get(lastId)!;
        const remainingSlot = this.firstFreeSlot(room);
        room.roundOwners[remainingSlot] = lastId;
        room.roundWords[remainingSlot] = last.secretWord ?? this.dictionary.getRandomTargetWord(room.language);
        last.selectedRound = remainingSlot;
      }
      room.currentSelectorIndex = order.length;
      this.beginRound(room, now);
    } else {
      room.phaseEndsAt = now + 15_000;
      room.timeRemaining = 15;
    }
    return null;
  }

  private firstFreeSlot(room: Room): number {
    return Array.from({ length: room.totalRounds ?? 0 }, (_, i) => i + 1).find(i => !room.roundOwners?.[i]) ?? 1;
  }

  removeSelector(room: Room, departed: Player, now: number): void {
    if (room.gameMode !== 'SECRET_WORD' || !['WORD_SELECTION', 'ROUND_SELECTION'].includes(room.status)) return;
    const remaining = [...room.players.values()].filter(p => !p.isSpectator);
    if (!remaining.length || room.status === 'WORD_SELECTION') {
      if (!remaining.length || remaining.every(p => p.secretWord)) this.beginSlotSelection(room, now);
      return;
    }
    const order = room.roundSelectionOrder ?? [];
    const index = order.indexOf(departed.id);
    if (index < 0) return;
    // Preserve every numbered slot, including a high-numbered slot already chosen.
    // An unchosen departing setter gets the first free slot; their word stays private.
    if (!Object.values(room.roundOwners ?? {}).includes(departed.id)) {
      const slot = this.firstFreeSlot(room);
      (room.roundOwners ??= {})[slot] = departed.id;
      (room.roundWords ??= {})[slot] = departed.secretWord ?? this.dictionary.getRandomTargetWord(room.language);
    }
    room.roundSelectionOrder = order.filter(id => id !== departed.id);
    if (index < (room.currentSelectorIndex ?? 0)) room.currentSelectorIndex = (room.currentSelectorIndex ?? 0) - 1;
    const pending = room.roundSelectionOrder.slice(room.currentSelectorIndex ?? 0);
    if (!pending.length) this.beginRound(room, now);
    else if (pending.length === 1) this.selectSlot(room, pending[0], this.firstFreeSlot(room), now);
    else if (index === (room.currentSelectorIndex ?? 0)) {
      room.phaseEndsAt = now + 15_000;
      room.timeRemaining = 15;
    }
  }

  passRelayTurn(room: Room, teamName: TeamName, now: number): void {
    const team = room.teams?.[teamName];
    if (!team || team.hasSolved || team.attemptsCount >= room.maxGuesses) return;
    const candidates = team.players.filter(id => {
      const p = room.players.get(id);
      return p && !p.isDisconnected && !p.isSpectator;
    });
    const previousIndex = candidates.indexOf(team.currentTurnPlayerId ?? '');
    team.currentTurnPlayerId = candidates[(previousIndex + 1) % candidates.length] ?? null;
    team.turnExpiresAt = candidates.length ? now + 15_000 : null;
  }

  tick(room: Room, now: number): { changed: boolean; end: boolean } {
    if (room.status === 'WORD_SELECTION' || room.status === 'ROUND_SELECTION') {
      room.timeRemaining = Math.max(0, Math.ceil(((room.phaseEndsAt ?? now) - now) / 1_000));
      if (!room.timeRemaining) {
        if (room.status === 'WORD_SELECTION') this.beginSlotSelection(room, now);
        else {
          const id = room.roundSelectionOrder?.[room.currentSelectorIndex ?? 0];
          if (id) this.selectSlot(room, id, this.firstFreeSlot(room), now);
        }
        return { changed: true, end: false };
      }
      return { changed: false, end: false };
    }
    if (room.status !== 'PLAYING' || room.isDaily) return { changed: false, end: false };
    if (room.gameMode === 'SURVIVAL') {
      const participants = [...room.players.values()].filter(p => !p.isSpectator);
      let eliminatedChanged = false;
      participants.forEach(p => {
        if (p.isEliminated) return;
        p.survivalExpiresAt ??= room.roundStartTime + (p.survivalTimeRemaining ?? room.roundDuration) * 1_000;
        p.survivalTimeRemaining = Math.max(0, Math.ceil((p.survivalExpiresAt - now) / 1_000));
        p.survivalTotalTime = Math.max(0, Math.floor((Math.min(now, p.survivalExpiresAt) - room.roundStartTime) / 1_000));
        if (p.survivalTimeRemaining === 0) {
          p.isEliminated = true;
          eliminatedChanged = true;
        }
      });
      return { changed: eliminatedChanged, end: participants.filter(p => !p.isEliminated).length <= 1 };
    }
    let changed = false;
    if (room.gameMode === 'RELAY_RACE' && room.teams) {
      TEAM_NAMES.forEach(name => {
        const team = room.teams![name];
        if (team.turnExpiresAt && team.turnExpiresAt <= now && !team.hasSolved && team.attemptsCount < room.maxGuesses) {
          this.passRelayTurn(room, name, now);
          changed = true;
        }
      });
    }
    if (room.gameMode === 'DUEL' && room.duelState?.turnExpiresAt && room.duelState.turnExpiresAt <= now) {
      const winner = [...room.players.values()].find(p => !p.isSpectator && p.id !== room.duelState!.currentTurnPlayerId);
      if (winner) {
        room.duelState.duelScores[winner.id] = (room.duelState.duelScores[winner.id] ?? 0) + 1;
        winner.roundScore = 1;
      }
      return { changed: true, end: true };
    }
    room.timeRemaining = room.roundDuration === UNLIMITED_DURATION ? UNLIMITED_DURATION
      : Math.max(0, room.roundDuration - Math.floor((now - room.roundStartTime) / 1_000));
    return { changed, end: room.timeRemaining <= 0 };
  }

  guess(room: Room, playerId: string, rawGuess: string, row: number, now: number): ModeGuessResult {
    const player = room.players.get(playerId);
    if (room.status !== 'PLAYING') return { success: false, error: 'Tur şu an aktif değil.' };
    if (!player) return { success: false, error: 'Oturum bağlantısı yenileniyor, lütfen tekrar deneyin.' };
    if (player.isSpectator) return { success: false, error: room.gameMode === 'CLASSIC'
      ? 'İzleyici modundasınız; sonraki turda katılacaksınız.'
      : 'İzleyici modundasınız; yeni maçta katılabilirsiniz.' };
    if (player.isEliminated) return { success: false, error: 'Bu turda elendiniz.' };
    if (room.gameMode === 'SECRET_WORD' && room.roundOwners?.[room.currentRound] === playerId) return { success: false, error: 'Kendi kelimenizi tahmin edemezsiniz.' };
    const relay = room.gameMode === 'RELAY_RACE' && player.team ? room.teams?.[player.team] : undefined;
    const duel = room.gameMode === 'DUEL' ? room.duelState : undefined;
    if (room.gameMode === 'RELAY_RACE' && !relay) return { success: false, error: 'Takım bulunamadı.' };
    const shared = relay ?? duel;
    if (shared && shared.currentTurnPlayerId !== playerId) return { success: false, error: 'Şu an sizin sıranız değil.' };
    const attempts = shared ? shared.guessedWords.length : player.attemptsCount;
    if (player.hasSolved || relay?.hasSolved || attempts >= room.maxGuesses) return { success: false, error: 'Tahmin hakkınız tamamlandı.' };
    if (!Number.isInteger(row) || row !== attempts || row < 0 || row >= room.maxGuesses) return { success: false, error: 'Geçersiz tahmin sırası.' };
    const guess = this.dictionary.normalizeWord(rawGuess, room.language);
    const words = shared?.guessedWords ?? player.guessedWords;
    const matrix = shared?.board ?? player.matrix;
    if (room.isHardMode) {
      const error = this.validateHard({ guessedWords: words, matrix, attemptsCount: attempts }, guess, room.language);
      if (error) return { success: false, error };
    }
    const stream = room.gameMode === 'WORD_RUSH' || room.gameMode === 'SURVIVAL';
    const wordIndex = player.currentWordIndex ?? 0;
    if (stream && !room.targetWords?.[wordIndex]) (room.targetWords ??= []).push(...this.dictionary.getRandomTargetWords(room.language, 100));
    const target = stream ? room.targetWords![wordIndex] : room.targetWord;
    const validation = this.validator.evaluateGuess(target, guess, room.language);
    if (!validation.isValidWord) return { success: false, error: validation.errorMessage };
    matrix[row] = validation.colors;
    words[row] = guess;
    const counts = countsOf(validation.colors);
    const countsOwner = shared ?? player;
    (countsOwner.hardcoreCounts ??= [])[row] = counts;
    if (relay) relay.attemptsCount = words.length;
    if (!shared) player.attemptsCount = words.length;
    if (stream) player.wordRushTotalGuesses = (player.wordRushTotalGuesses ?? 0) + 1;
    let bonusTime = 0;
    if (room.gameMode === 'SURVIVAL') {
      bonusTime = counts.correct * 3 + counts.present;
      player.survivalExpiresAt = (player.survivalExpiresAt ?? now) + bonusTime * 1_000;
    }
    const exhausted = words.length >= room.maxGuesses;
    if (validation.isSolved || exhausted) {
      if (stream) {
        if (validation.isSolved) {
          player.wordRushScore = (player.wordRushScore ?? 0) + 1;
          player.score = player.wordRushScore;
          player.lastWordRushSolveTime = now;
        } else {
          validation.failedWord = target;
          if (room.gameMode === 'SURVIVAL') {
            player.survivalExpiresAt = Math.max(now, (player.survivalExpiresAt ?? now) - 15_000);
            bonusTime -= 15;
          }
        }
        player.currentWordIndex = wordIndex + 1;
        this.resetPlayer(player, room.maxGuesses);
        validation.shouldResetBoard = true;
      } else if (relay) {
        relay.hasSolved = validation.isSolved;
        relay.finishTimestamp = now;
      } else {
        player.hasSolved = validation.isSolved;
        player.finishTimestamp = now;
        if (duel) {
          duel.turnExpiresAt = null;
          if (validation.isSolved) {
            duel.duelScores[playerId] = (duel.duelScores[playerId] ?? 0) + 1;
            player.roundScore = 1;
          }
        }
        if (room.isDaily && exhausted && !validation.isSolved) validation.failedWord = target;
      }
    } else if (duel) {
      duel.currentTurnPlayerId = [...room.players.values()].find(p => !p.isSpectator && p.id !== playerId)?.id ?? null;
      duel.turnExpiresAt = now + 20_000;
    }
    if (relay && player.team) this.passRelayTurn(room, player.team, now);
    if (room.gameMode === 'SURVIVAL') this.tick(room, now);
    room.lastActivity = now;
    return { success: true, validation: {
      ...validation, bonusTime,
      colors: room.difficulty === 'HARDCORE' ? Array<TileColor>(5).fill('empty') : validation.colors,
      hardcoreCounts: room.difficulty === 'HARDCORE' ? counts : undefined,
    } };
  }

  allFinished(room: Room): boolean {
    if (room.isDaily || room.gameMode === 'WORD_RUSH') return false;
    if (room.gameMode === 'SURVIVAL') return [...room.players.values()].filter(p => !p.isSpectator && !p.isEliminated).length <= 1;
    if (room.gameMode === 'RELAY_RACE') {
      const teams = Object.values(room.teams ?? {}).filter(t => t.players.length > 0);
      return teams.length > 0 && teams.every(t => t.hasSolved || t.attemptsCount >= room.maxGuesses);
    }
    if (room.gameMode === 'DUEL') return !room.duelState?.turnExpiresAt || (room.duelState?.guessedWords.length ?? 0) >= room.maxGuesses;
    // Everyone who was playing has left: end the round so waiting spectators are not stuck.
    if (room.gameMode === 'CLASSIC' && room.players.size > 0 && [...room.players.values()].every(p => p.isSpectator)) return true;
    const players = [...room.players.values()].filter(p => !p.isSpectator && !p.isDisconnected
      && !(room.gameMode === 'SECRET_WORD' && room.roundOwners?.[room.currentRound] === p.id));
    return players.length > 0 && players.every(p => p.hasSolved || p.attemptsCount >= room.maxGuesses);
  }

  private validateHard(history: GuessHistory, guess: string, language: 'TR' | 'EN'): string | null {
    const requiredMin = new Map<string, number>();
    const allowedMax = new Map<string, number>();
    const bannedYellowAt: Set<string>[] = Array.from({ length: 5 }, () => new Set<string>());
    const bannedAbsentAt: Set<string>[] = Array.from({ length: 5 }, () => new Set<string>());

    for (let row = 0; row < history.attemptsCount; row += 1) {
      const matchedCounts = new Map<string, number>();
      const absentLetters = new Set<string>();

      for (let column = 0; column < 5; column += 1) {
        const letter = history.guessedWords[row]?.[column];
        const color = history.matrix[row]?.[column];
        if (!letter || color === 'empty') continue;

        if (color === 'correct') {
          if (guess[column] !== letter) {
            return language === 'TR'
              ? `Zor mod: ${column + 1}. harf ${letter} olmalı.`
              : `Hard mode: letter ${column + 1} must be ${letter}.`;
          }
          matchedCounts.set(letter, (matchedCounts.get(letter) ?? 0) + 1);
        } else if (color === 'present') {
          bannedYellowAt[column].add(letter);
          matchedCounts.set(letter, (matchedCounts.get(letter) ?? 0) + 1);
        } else if (color === 'absent') {
          absentLetters.add(letter);
          bannedAbsentAt[column].add(letter);
        }
      }

      matchedCounts.forEach((count, letter) => {
        requiredMin.set(letter, Math.max(requiredMin.get(letter) ?? 0, count));
      });
      absentLetters.forEach(letter => {
        const exactCount = matchedCounts.get(letter) ?? 0;
        allowedMax.set(letter, Math.min(allowedMax.get(letter) ?? exactCount, exactCount));
      });
    }

    for (let column = 0; column < 5; column += 1) {
      const letter = guess[column];
      if (letter && bannedYellowAt[column].has(letter)) {
        return language === 'TR'
          ? `Zor mod: ${column + 1}. harf ${letter} olamaz (sarı harf aynı yerde kullanılamaz).`
          : `Hard mode: letter ${column + 1} cannot be ${letter} (yellow letter must move).`;
      }
    }

    const guessCounts = new Map<string, number>();
    for (const letter of guess) {
      guessCounts.set(letter, (guessCounts.get(letter) ?? 0) + 1);
    }

    for (const [letter, minCount] of requiredMin) {
      if ((guessCounts.get(letter) ?? 0) < minCount) {
        return language === 'TR'
          ? (minCount > 1
              ? `Zor mod: ${letter} harfini en az ${minCount} kez kullanmalısın.`
              : `Zor mod: ${letter} harfini kullanmalısın.`)
          : (minCount > 1
              ? `Hard mode: your guess must contain ${letter} at least ${minCount} times.`
              : `Hard mode: your guess must contain ${letter}.`);
      }
    }

    for (const [letter, maxCount] of allowedMax) {
      const used = guessCounts.get(letter) ?? 0;
      if (used > maxCount) {
        if (maxCount === 0) {
          return language === 'TR'
            ? `Zor mod: ${letter} harfi elendi, tekrar kullanılamaz.`
            : `Hard mode: eliminated letter ${letter} cannot be used.`;
        }
        return language === 'TR'
          ? `Zor mod: ${letter} harfi en fazla ${maxCount} kez kullanılabilir.`
          : `Hard mode: letter ${letter} can be used at most ${maxCount} time(s).`;
      }
    }

    for (let column = 0; column < 5; column += 1) {
      const letter = guess[column];
      if (letter && bannedAbsentAt[column].has(letter)) {
        return language === 'TR'
          ? `Zor mod: ${column + 1}. harf ${letter} olamaz.`
          : `Hard mode: letter ${column + 1} cannot be ${letter}.`;
      }
    }

    return null;
  }

  private performanceScore(room: Room, history: GuessHistory, solved: boolean, finish: number | null | undefined, now: number): number {
    if (solved) {
      const remaining = Math.max(0, Math.min(room.roundDuration, room.roundDuration - Math.floor(((finish ?? now) - room.roundStartTime) / 1_000)));
      const timeBonus = room.roundDuration === UNLIMITED_DURATION ? 0 : Math.round(remaining / room.roundDuration * 30);
      return 40 + Math.max(0, room.maxGuesses - history.attemptsCount + 1) * 5 + timeBonus;
    }
    const greens = new Set<number>();
    const yellows = new Set<string>();
    history.matrix.slice(0, history.attemptsCount).forEach((colors, row) => colors.forEach((color, column) => {
      if (color === 'correct') greens.add(column);
      if (color === 'present' && history.guessedWords[row]?.[column]) yellows.add(history.guessedWords[row][column]);
    }));
    return greens.size * 5 + yellows.size * 2;
  }

  finish(room: Room, now: number): void {
    const participants = [...room.players.values()].filter(p => !p.isSpectator);
    const ownerId = room.gameMode === 'SECRET_WORD' ? room.roundOwners?.[room.currentRound] : undefined;
    if (room.gameMode === 'RELAY_RACE' && room.teams) {
      Object.values(room.teams).forEach(team => {
        team.roundScore = team.players.length ? this.performanceScore(room, { ...team, matrix: team.board }, team.hasSolved, team.finishTimestamp, now) : 0;
        team.score += team.roundScore;
        team.players.forEach(id => { const p = room.players.get(id); if (p) { p.score = team.score; p.roundScore = team.roundScore; } });
      });
    } else {
      participants.forEach(p => {
        if (p.id === ownerId) return;
        if (room.isDaily) p.roundScore = 0;
        else if (room.gameMode === 'DUEL') p.score = room.duelState?.duelScores[p.id] ?? 0;
        else if (room.gameMode === 'WORD_RUSH' || room.gameMode === 'SURVIVAL') {
          p.score = p.wordRushScore ?? 0;
          p.roundScore = p.score;
        } else {
          p.roundScore = this.performanceScore(room, p, p.hasSolved, p.finishTimestamp, now);
          p.score += p.roundScore;
        }
      });
      const owner = ownerId ? room.players.get(ownerId) : undefined;
      if (owner) {
        const guessers = participants.filter(p => p.id !== ownerId);
        const finders = guessers.filter(p => p.hasSolved).length;
        owner.roundScore = finders === 0 ? -50 : guessers.length > 1 ? Math.round((guessers.length - finders) * 100 / (guessers.length - 1)) : 0;
        owner.score += owner.roundScore;
      }
      if (room.isTeamPlay && room.teams) Object.values(room.teams).forEach(team => {
        const members = participants.filter(p => team.players.includes(p.id));
        team.score = members.length ? Math.round(members.reduce((sum, p) => sum + p.score, 0) / members.length) : 0;
        team.roundScore = members.length ? Math.round(members.reduce((sum, p) => sum + p.roundScore, 0) / members.length) : 0;
      });
    }
    if (!['WORD_RUSH', 'SURVIVAL'].includes(room.gameMode)) (room.targetWords ??= []).push(room.targetWord);
    participants.forEach(p => {
      if (p.id === ownerId) return;
      const summaries = (p.roundSummaries ??= []);
      if (summaries.some(entry => entry.round === room.currentRound)) return;
      let board: TileColor[][] = p.matrix;
      let attempts = p.attemptsCount;
      let solved = p.hasSolved;
      if (room.gameMode === 'RELAY_RACE' && p.team && room.teams?.[p.team]) {
        const team = room.teams[p.team];
        board = team.board;
        attempts = team.attemptsCount;
        solved = team.hasSolved;
      } else if (room.gameMode === 'DUEL' && room.duelState) {
        board = room.duelState.board;
        attempts = room.duelState.guessedWords.length;
        solved = board.slice(0, attempts).some(row => row.every(cell => cell === 'correct'));
      }
      const rows = board.slice(0, Math.min(attempts, room.maxGuesses)).map(row => [...row]);
      summaries.push({
        round: room.currentRound,
        solved,
        attempts: rows.length,
        maxGuesses: room.maxGuesses,
        rows,
      });
    });
    let gameOver = room.currentRound >= (room.totalRounds ?? 5);
    if (room.gameMode === 'DUEL' && gameOver && participants.length === 2 && participants[0].score === participants[1].score) {
      room.totalRounds = room.currentRound + 1;
      gameOver = false;
    }
    room.timeRemaining = 0;
    room.status = gameOver ? 'GAME_OVER' : 'ROUND_END';
    room.nextRoundStartTime = gameOver ? null : now + 10_000;
    room.lastActivity = now;
  }
}
