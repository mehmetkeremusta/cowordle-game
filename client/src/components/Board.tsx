import React from 'react';
import { Row } from './Row';
import { TileColor } from '../types';

interface BoardProps {
  guesses: string[];
  currentGuess: string | string[];
  solution: string;
  invalidRow: number | null;
  evaluateGuess: (guess: string, solution: string, rowIndex?: number) => TileColor[];
  maxGuesses: number;
  wordLength: number;
  activeTileIndex?: number;
  onTileClick?: (index: number) => void;
  isHardcore?: boolean;
  hardcoreCounts?: { correct: number, present: number, absent: number }[];
  onColorToggle?: (rowIndex: number, colIndex: number) => void;
}

export const Board: React.FC<BoardProps> = ({
  guesses,
  currentGuess,
  solution,
  invalidRow,
  evaluateGuess,
  maxGuesses,
  wordLength,
  activeTileIndex,
  onTileClick,
  isHardcore,
  hardcoreCounts,
  onColorToggle
}) => {
  const emptyRowsCount = Math.max(0, maxGuesses - 1 - guesses.length);
  const emptyRows = Array.from({ length: emptyRowsCount });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'center' }}>
      {guesses.map((guess, i) => (
        <Row
          key={i}
          rowIndex={i}
          guess={guess}
          solution={solution}
          isCompleted={true}
          evaluateGuess={evaluateGuess}
          wordLength={wordLength}
          isHardcore={isHardcore}
          hardcoreCount={hardcoreCounts?.[i]}
          onColorToggle={onColorToggle}
        />
      ))}
      
      {guesses.length < maxGuesses && (
        <Row
          guess={currentGuess}
          isInvalid={invalidRow === guesses.length}
          wordLength={wordLength}
          activeTileIndex={activeTileIndex}
          onTileClick={onTileClick}
        />
      )}

      
      {emptyRows.map((_, i) => (
        <Row key={`empty-row-${i}`} wordLength={wordLength} />
      ))}
    </div>
  );
};
