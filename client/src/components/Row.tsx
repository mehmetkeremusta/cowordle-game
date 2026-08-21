import React from 'react';
import { Tile } from './Tile';
import { TileColor } from '../types';

interface RowProps {
  guess?: string | string[];
  solution?: string;
  isInvalid?: boolean;
  isCompleted?: boolean;
  evaluateGuess?: (guess: string, solution: string) => TileColor[];
  wordLength: number;
  activeTileIndex?: number;
  onTileClick?: (index: number) => void;
}

export const Row: React.FC<RowProps> = ({
  guess = '',
  solution = '',
  isInvalid = false,
  isCompleted = false,
  evaluateGuess,
  wordLength,
  activeTileIndex = -1,
  onTileClick
}) => {
  const letters = Array.isArray(guess) ? guess : guess.split('');
  const emptyCount = Math.max(0, wordLength - letters.length);
  const emptyTiles = Array.from({ length: emptyCount });

  let statuses: TileColor[] = Array(wordLength).fill('empty');
  if (isCompleted && evaluateGuess && typeof guess === 'string') {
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
        <Tile 
          key={i} 
          letter={letter} 
          status={statuses[i]} 
          delay={i * 200}
          isActive={i === activeTileIndex}
          onClick={() => {
            if (onTileClick && !isCompleted) {
              onTileClick(i);
            }
          }}
          isClickable={!isCompleted && !!onTileClick}
        />
      ))}
      {emptyTiles.map((_, i) => {
        const index = letters.length + i;
        return (
          <Tile 
            key={`empty-${i}`}
            isActive={index === activeTileIndex}
            onClick={onTileClick && !isCompleted ? () => onTileClick(index) : undefined}
            isClickable={!isCompleted && !!onTileClick}
          />
        );
      })}
      
    </div>
  );
};
