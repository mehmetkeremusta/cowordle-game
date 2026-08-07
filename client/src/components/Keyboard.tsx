import React, { useEffect } from 'react';
import { TileColor } from '../types';

interface KeyboardProps {
  onKeyPress: (key: string) => void;
  guesses: string[];
  solution: string;
  evaluateGuess: (guess: string, solution: string) => TileColor[];
  language?: 'TR' | 'EN';
}

export const Keyboard: React.FC<KeyboardProps> = ({ onKeyPress, guesses, solution, evaluateGuess, language = 'TR' }) => {
  const getKeys = () => {
    if (language === 'EN') {
      return [
        ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
        ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
        ['Enter', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'Backspace'],
      ];
    }
    return [
      ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'Ğ', 'Ü'],
      ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ş', 'İ'],
      ['Enter', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'Ö', 'Ç', 'Backspace'],
    ];
  };

  const keys = getKeys();

  const keyColors: Record<string, TileColor> = {};

  // Calculate highest priority color for each guessed letter
  guesses.forEach((guess) => {
    const statuses = evaluateGuess(guess, solution);
    guess.split('').forEach((letter, i) => {
      const currentStatus = keyColors[letter];
      const newStatus = statuses[i];
      if (newStatus === 'correct') {
        keyColors[letter] = 'correct';
      } else if (newStatus === 'present' && currentStatus !== 'correct') {
        keyColors[letter] = 'present';
      } else if (newStatus === 'absent' && currentStatus !== 'correct' && currentStatus !== 'present') {
        keyColors[letter] = 'absent';
      }
    });
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      
      if (e.key === 'Enter') {
        onKeyPress('Enter');
      } else if (e.key === 'Backspace') {
        onKeyPress('Backspace');
      } else {
        const char = e.key.toLocaleUpperCase('tr-TR');
        if (/^[A-ZÇĞİÖŞÜ]$/.test(char)) {
          onKeyPress(char);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onKeyPress]);

  const getKeyStyle = (key: string) => {
    const color = keyColors[key];
    let bgColor = 'var(--bg-tile-empty)';
    
    if (color === 'correct') { bgColor = 'var(--color-correct)'; }
    if (color === 'present') { bgColor = 'var(--color-present)'; }
    if (color === 'absent') { bgColor = 'var(--color-absent)'; }
    
    return {
      backgroundColor: bgColor,
    };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center', marginTop: '32px' }}>
      {keys.map((row, i) => (
        <div key={i} style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
          {row.map((key) => {
            const isSpecial = key === 'Enter' || key === 'Backspace';
            return (
              <button
                key={key}
                onClick={() => onKeyPress(key)}
                style={{
                  ...getKeyStyle(key),
                  minWidth: isSpecial ? '65px' : '36px',
                  height: '58px',
                  padding: isSpecial ? '0 12px' : '0',
                  borderRadius: 'var(--radius-sm)',
                  borderWidth: '0',
                  fontWeight: 'bold',
                  fontSize: isSpecial ? '0.85rem' : '1.1rem',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'background-color 0.2s, transform 0.1s',
                  userSelect: 'none',
                  textTransform: isSpecial ? 'uppercase' : 'none'
                }}
                onPointerDown={(e) => (e.currentTarget.style.transform = 'scale(0.95)')}
                onPointerUp={(e) => (e.currentTarget.style.transform = 'scale(1)')}
                onPointerLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
              >
                {key === 'Backspace' ? '⌫' : key}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
};
