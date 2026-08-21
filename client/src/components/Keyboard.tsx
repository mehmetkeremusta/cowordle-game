import React from 'react';
import { TileColor } from '../types';

interface KeyboardProps {
  onKeyPress: (key: string) => void;
  guesses: string[];
  solution: string;
  evaluateGuess: (guess: string, solution: string) => TileColor[];
  language?: 'EN' | 'TR';
}

export const Keyboard: React.FC<KeyboardProps> = ({
  onKeyPress,
  guesses,
  solution,
  evaluateGuess,
  language = 'TR',
}) => {
  const getKeys = () => {
    const rowsEN = [
      ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
      ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Backspace'],
      ['Z', 'X', 'C', 'V', 'B', 'N', 'M', 'Enter'],
    ];
    const rowsTR = [
      ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'Ğ', 'Ü'],
      ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ş', 'İ', 'Backspace'],
      ['Z', 'X', 'C', 'V', 'B', 'N', 'M', 'Ö', 'Ç', 'Enter'],
    ];

    return language === 'EN' ? rowsEN : rowsTR;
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

  const getKeyStyle = (key: string) => {
    const color = keyColors[key];
    // Unused keys
    let bgColor = '#818384'; 
    let textColor = '#F8FAFC';

    if (color === 'correct') {
      bgColor = 'var(--color-correct)';
    } else if (color === 'present') {
      bgColor = 'var(--color-present)';
      textColor = '#000000'; // Dark text for better contrast on yellow
    } else if (color === 'absent') {
      bgColor = 'var(--color-absent)';
    }

    return {
      backgroundColor: bgColor,
      color: textColor,
    };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center', marginTop: '16px', width: '100%' }}>
      {keys.map((row, i) => (
        <div key={i} className="keyboard-row" style={{ display: 'flex', gap: '5px', justifyContent: 'center', width: '100%' }}>
          {row.map((key) => {
            const isSpecial = key === 'Enter' || key === 'Backspace';
            return (
              <button
                key={key}
                type="button"
                className={`keyboard-key ${isSpecial ? 'special' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  onKeyPress(key);
                }}
                style={{
                  ...getKeyStyle(key),
                  minWidth: isSpecial ? '60px' : '34px',
                  height: '52px',
                  padding: isSpecial ? '0 10px' : '0 4px',
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  fontWeight: 'bold',
                  fontSize: isSpecial ? '0.8rem' : '1.05rem',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'background-color 0.2s, transform 0.1s, filter 0.1s',
                  userSelect: 'none',
                  textTransform: isSpecial ? 'uppercase' : 'none',
                  flex: isSpecial ? '1.5' : '1',
                  maxWidth: isSpecial ? '75px' : '44px',
                }}
                onPointerDown={(e) => {
                  e.currentTarget.style.transform = 'scale(0.92)';
                  e.currentTarget.style.filter = 'brightness(1.3)';
                }}
                onPointerUp={(e) => {
                  e.currentTarget.style.transform = 'scale(1)';
                  e.currentTarget.style.filter = 'brightness(1)';
                }}
                onPointerLeave={(e) => {
                  e.currentTarget.style.transform = 'scale(1)';
                  e.currentTarget.style.filter = 'brightness(1)';
                }}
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
