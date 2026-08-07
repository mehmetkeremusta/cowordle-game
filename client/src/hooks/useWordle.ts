import { useState, useEffect } from 'react';
import { GameState, TileColor } from '../types';
import { playPopSound, playShakeSound, playWinSound, playFlipSound } from '../services/audio';

// Geçici statik kelime havuzu
const VALID_WORDS = ['RADYO', 'SEHPA', 'KALEM', 'KİTAP', 'SİLGİ', 'DEFTER', 'BİLGİ', 'ZAMAN', 'YOLCU', 'HAYAT'];
// Normalize function for TR chars
const normalizeWord = (word: string) => word.toLocaleUpperCase('tr-TR');
const NORMALIZED_WORDS = VALID_WORDS.map(normalizeWord);

const DAILY_WORD = 'KALEM'; // Placeholder for the daily word

const MAX_GUESSES = 6;
const WORD_LENGTH = 5;

interface UseWordleConfig {
  storageKey?: string | null; // null means no persistence
  targetWord?: string;
}

export const useWordle = (config?: UseWordleConfig) => {
  const storageKey = config?.storageKey !== undefined ? config.storageKey : 'wordle_daily_state';
  const solutionWord = config?.targetWord || DAILY_WORD;

  const [gameState, setGameState] = useState<GameState>(() => {
    if (storageKey) {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          // ignore
        }
      }
    }
    return {
      guesses: [],
      currentGuess: '',
      isGameOver: false,
      isGameWon: false,
      solution: solutionWord,
    };
  });

  const [invalidRow, setInvalidRow] = useState<number | null>(null);

  useEffect(() => {
    if (storageKey) {
      localStorage.setItem(storageKey, JSON.stringify(gameState));
    }
  }, [gameState, storageKey]);

  const evaluateGuess = (guess: string, solution: string): TileColor[] => {
    const result: TileColor[] = Array(WORD_LENGTH).fill('absent');
    const solutionChars = solution.split('');
    const guessChars = guess.split('');

    // First pass: find correct letters
    guessChars.forEach((char, i) => {
      if (char === solutionChars[i]) {
        result[i] = 'correct';
        solutionChars[i] = null as any;
      }
    });

    // Second pass: find present letters
    guessChars.forEach((char, i) => {
      if (result[i] !== 'correct' && solutionChars.includes(char)) {
        result[i] = 'present';
        solutionChars[solutionChars.indexOf(char)] = null as any;
      }
    });

    return result;
  };

  const onKeyPress = (key: string) => {
    if (gameState.isGameOver) return;

    if (key === 'Enter') {
      if (gameState.currentGuess.length !== WORD_LENGTH) {
        // Not enough letters
        playShakeSound();
        setInvalidRow(gameState.guesses.length);
        setTimeout(() => setInvalidRow(null), 400);
        return;
      }

      if (!NORMALIZED_WORDS.includes(gameState.currentGuess)) {
        // Invalid word
        playShakeSound();
        setInvalidRow(gameState.guesses.length);
        setTimeout(() => setInvalidRow(null), 400);
        return;
      }

      const isWon = gameState.currentGuess === gameState.solution;
      const isLost = gameState.guesses.length + 1 === MAX_GUESSES && !isWon;

      // Play flip sound once per tile sequentially
      for (let i = 0; i < WORD_LENGTH; i++) {
        setTimeout(playFlipSound, i * 100);
      }

      if (isWon) {
        setTimeout(playWinSound, WORD_LENGTH * 100 + 100);
      }

      setGameState((prev) => ({
        ...prev,
        guesses: [...prev.guesses, prev.currentGuess],
        currentGuess: '',
        isGameOver: isWon || isLost,
        isGameWon: isWon,
      }));
    } else if (key === 'Backspace') {
      setGameState((prev) => ({
        ...prev,
        currentGuess: prev.currentGuess.slice(0, -1),
      }));
    } else {
      const char = key.toLocaleUpperCase('tr-TR');
      if (/^[A-ZÇĞIİÖŞÜ]$/.test(char)) {
        if (gameState.currentGuess.length < WORD_LENGTH) {
          playPopSound();
          setGameState((prev) => ({
            ...prev,
            currentGuess: prev.currentGuess + char,
          }));
        }
      }
    }
  };

  const resetGame = () => {
    // Test amaçlı rastgele yeni kelime seçip sıfırlıyoruz (Sadece tek oyunculu mod testleri için)
    const randomWord = NORMALIZED_WORDS[Math.floor(Math.random() * NORMALIZED_WORDS.length)];
    const newState = {
      guesses: [],
      currentGuess: '',
      isGameOver: false,
      isGameWon: false,
      solution: config?.targetWord || randomWord, // Use provided targetWord if exists
    };
    setGameState(newState);
    if (storageKey) {
      localStorage.removeItem(storageKey);
    }
  };

  return {
    gameState,
    invalidRow,
    evaluateGuess,
    onKeyPress,
    resetGame,
    MAX_GUESSES,
    WORD_LENGTH,
  };
};
