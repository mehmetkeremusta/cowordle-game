import { HardcoreCounts, TileColor } from '../models/types';
import { DictionaryEngine } from './DictionaryEngine';

export interface ValidationResult {
  isValidWord: boolean;
  colors: TileColor[];
  isSolved: boolean;
  errorMessage?: string;
  shouldResetBoard?: boolean;
  bonusTime?: number;
  failedWord?: string;
  hardcoreCounts?: HardcoreCounts;
}

export class WordleValidator {
  private dictionaryEngine: DictionaryEngine;

  constructor() {
    this.dictionaryEngine = DictionaryEngine.getInstance();
  }

  /**
   * İki geçişli (Two-pass) duplicate-safe renk doğrulama algoritması
   */
  public evaluateGuess(targetWord: string, rawGuess: string, language: 'EN' | 'TR'): ValidationResult {
    const guess = this.dictionaryEngine.normalizeWord(rawGuess, language);
    const target = this.dictionaryEngine.normalizeWord(targetWord, language);

    // 1. Uzunluk kontrolü
    if (guess.length !== 5) {
      return {
        isValidWord: false,
        colors: Array(5).fill('empty'),
        isSolved: false,
        errorMessage: 'Kelime 5 harfli olmalıdır.'
      };
    }

    // 2. Sözlük geçerlilik kontrolü
    if (!this.dictionaryEngine.isValidWord(guess, language)) {
      return {
        isValidWord: false,
        colors: Array(5).fill('empty'),
        isSolved: false,
        errorMessage: language === 'TR' ? 'Sözlükte bulunamadı.' : 'Not in word list.'
      };
    }

    const result: TileColor[] = Array(5).fill('absent');
    const targetCharCounts: Record<string, number> = {};

    // 1. GEÇİŞ: Tam eşleşen harfleri bul (Correct / 🟩)
    for (let i = 0; i < 5; i++) {
      const gChar = guess[i];
      const tChar = target[i];

      if (gChar === tChar) {
        result[i] = 'correct';
      } else {
        targetCharCounts[tChar] = (targetCharCounts[tChar] || 0) + 1;
      }
    }

    // 2. GEÇİŞ: Kalan harfleri kontrol et (Present / 🟨 veya Absent / ⬛)
    for (let i = 0; i < 5; i++) {
      if (result[i] === 'correct') continue;

      const gChar = guess[i];
      if (targetCharCounts[gChar] && targetCharCounts[gChar] > 0) {
        result[i] = 'present';
        targetCharCounts[gChar]--;
      } else {
        result[i] = 'absent';
      }
    }

    const isSolved = result.every(c => c === 'correct');

    return {
      isValidWord: true,
      colors: result,
      isSolved
    };
  }
}
