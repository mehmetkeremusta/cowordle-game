



import enTargets from '../dictionaries/target_words_en.json';
import enValid from '../dictionaries/valid_words_en.json';
import trTargets from '../dictionaries/target_words_tr.json';
import trValid from '../dictionaries/valid_words_tr.json';

import { TileColor } from '../types';

const enValidSet = new Set(enValid);
const trValidSet = new Set(trValid);

export const normalizeWord = (word: string, language: 'EN' | 'TR' = 'TR'): string => {
  if (!word) return '';
  const trimmed = word.trim();
  if (language === 'TR') {
    return trimmed
      .replace(/i/g, 'İ')
      .replace(/ı/g, 'I')
      .replace(/ğ/g, 'Ğ')
      .replace(/ü/g, 'Ü')
      .replace(/ş/g, 'Ş')
      .replace(/ö/g, 'Ö')
      .replace(/ç/g, 'Ç')
      .toLocaleUpperCase('tr-TR');
  }
  return trimmed.toUpperCase();
};

export const isValidWord = (word: string, language: 'EN' | 'TR' = 'TR'): boolean => {
  const normalized = normalizeWord(word, language);
  if (normalized.length !== 5) return false;
  if (language === 'TR') {
    return trValidSet.has(normalized);
  }
  return enValidSet.has(normalized);
};

export const getDailyWord = (language: 'EN' | 'TR' = 'TR', date: Date = new Date()): string => {
  const pool = language === 'TR' ? trTargets : enTargets;
  const dateKey = `${date.getUTCFullYear()}-${date.getUTCMonth() + 1}-${date.getUTCDate()}`;

  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash << 5) - hash + dateKey.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % pool.length;
  return pool[index];
};

export const getDailyDateKey = (language: 'EN' | 'TR' = 'TR', date: Date = new Date()): string => {
  const dateKey = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
  return `wordle_daily_${language}_${dateKey}`;
};

/**
 * Two-pass Wordle değerlendirme fonksiyonu
 */
export const evaluateGuess = (guess: string, solution: string, language: 'EN' | 'TR' = 'TR'): TileColor[] => {
  const normalizedGuess = normalizeWord(guess, language);
  const normalizedSolution = normalizeWord(solution, language);

  const colors: TileColor[] = Array(5).fill('absent');
  const solutionCharCounts: Record<string, number> = {};

  for (const char of normalizedSolution) {
    solutionCharCounts[char] = (solutionCharCounts[char] || 0) + 1;
  }

  // 1. Geçiş: Tam eşleşenler (Yeşil)
  for (let i = 0; i < 5; i++) {
    if (normalizedGuess[i] === normalizedSolution[i]) {
      colors[i] = 'correct';
      solutionCharCounts[normalizedGuess[i]]--;
    }
  }

  // 2. Geçiş: Kalan harfler (Sarı veya Gri)
  for (let i = 0; i < 5; i++) {
    if (colors[i] !== 'correct') {
      const char = normalizedGuess[i];
      if (solutionCharCounts[char] && solutionCharCounts[char] > 0) {
        colors[i] = 'present';
        solutionCharCounts[char]--;
      } else {
        colors[i] = 'absent';
      }
    }
  }

  return colors;
};
