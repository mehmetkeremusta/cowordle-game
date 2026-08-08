import React from 'react';
import { Tile } from './Tile';
import { TileColor } from '../types';

interface RowProps {
  guess?: string;
  solution?: string;
  isInvalid?: boolean;
  isCompleted?: boolean;
  evaluateGuess?: (guess: string, solution: string) => TileColor[];
  wordLength: number;
}

export const Row: React.FC<RowProps> = ({
  guess = '',
  solution = '',
  isInvalid = false,
  isCompleted = false,
  evaluateGuess,
  wordLength
}) => {
  const letters = guess.split('');
  const emptyCount = wordLength - letters.length;
  const emptyTiles = Array.from({ length: emptyCount });

  let statuses: TileColor[] = Array(wordLength).fill('empty');
  if (isCompleted && evaluateGuess) {
    statuses = evaluateGuess(guess, solution);
  }

  return (
    <div
      className={`board-row ${isInvalid ? 'animate-shake' : ''}`}
      style={{
        display: 'flex',
        gap: '6px',
        justifyContent: 'center',
      }}
    >
      {letters.map((letter, i) => (
        <Tile key={i} letter={letter} status={statuses[i]} delay={i * 200} />
      ))}
      {emptyTiles.map((_, i) => (
        <Tile key={`empty-${i}`} />
      ))}
    </div>
  );
};
