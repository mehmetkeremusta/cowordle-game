import { useState, useEffect, useCallback } from 'react';
import { GameState, TileColor } from '../types';
import { playPopSound, playShakeSound, playWinSound, playFlipSound } from '../services/audio';
import { getDailyWord, getDailyDateKey, isValidWord, evaluateGuess, normalizeWord } from '../services/dictionary';

const MAX_GUESSES = 6;
const WORD_LENGTH = 5;

interface UseWordleConfig {
  storageKey?: string | null; // null means no persistence
  targetWord?: string;
  language?: 'EN' | 'TR';
}

export const useWordle = (config?: UseWordleConfig) => {
  const language = config?.language || 'TR';
  const todayKey = getDailyDateKey(language);
  const storageKey = config?.storageKey !== undefined ? config.storageKey : todayKey;
  const solutionWord = config?.targetWord || getDailyWord(language);

  const [gameState, setGameState] = useState<GameState>(() => {
    if (storageKey) {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed.solution === solutionWord) {
            return parsed;
          }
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
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (storageKey) {
      localStorage.setItem(storageKey, JSON.stringify(gameState));
    }
  }, [gameState, storageKey]);

  const evaluateGuessFn = useCallback((guess: string, solution: string): TileColor[] => {
    return evaluateGuess(guess, solution, language);
  }, [language]);

  const onKeyPress = useCallback((key: string) => {
    if (gameState.isGameOver) return;

    if (key === 'Enter') {
      if (gameState.currentGuess.length !== WORD_LENGTH) {
        // Not enough letters
        playShakeSound();
        setInvalidRow(gameState.guesses.length);
        setErrorMessage('5 harfli bir kelime giriniz.');
        setTimeout(() => {
          setInvalidRow(null);
          setErrorMessage(null);
        }, 800);
        return;
      }

      if (!isValidWord(gameState.currentGuess, language)) {
        // Invalid word
        playShakeSound();
        setInvalidRow(gameState.guesses.length);
        setErrorMessage('Kelime sözlükte bulunamadı.');
        setTimeout(() => {
          setInvalidRow(null);
          setErrorMessage(null);
        }, 1000);
        return;
      }

      const isWon = normalizeWord(gameState.currentGuess, language) === normalizeWord(gameState.solution, language);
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
      const char = language === 'TR'
        ? key.toLocaleUpperCase('tr-TR')
        : key.toUpperCase();

      const regex = language === 'TR' ? /^[A-ZÇĞIİÖŞÜ]$/ : /^[A-Z]$/;

      if (regex.test(char)) {
        if (gameState.currentGuess.length < WORD_LENGTH) {
          playPopSound();
          setGameState((prev) => ({
            ...prev,
            currentGuess: prev.currentGuess + char,
          }));
        }
      }
    }
  }, [gameState, language]);

  const resetGame = () => {
    const newState = {
      guesses: [],
      currentGuess: '',
      isGameOver: false,
      isGameWon: false,
      solution: solutionWord,
    };
    setGameState(newState);
    if (storageKey) {
      localStorage.removeItem(storageKey);
    }
  };

  return {
    gameState,
    invalidRow,
    errorMessage,
    evaluateGuess: evaluateGuessFn,
    onKeyPress,
    resetGame,
    MAX_GUESSES,
    WORD_LENGTH,
  };
};
