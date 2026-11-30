import React from 'react';
import { Tile } from './Tile';
import { TileColor } from '../types';

interface RowProps {
  guess?: string | string[];
  solution?: string;
  isInvalid?: boolean;
  isCompleted?: boolean;
  evaluateGuess?: (guess: string, solution: string, rowIndex?: number) => TileColor[];
  wordLength: number;
  activeTileIndex?: number;
  onTileClick?: (index: number) => void;
  isHardcore?: boolean;
  hardcoreCount?: { correct: number, present: number, absent: number };
  onColorToggle?: (rowIndex: number, colIndex: number) => void;
  rowIndex?: number;
}

export const Row: React.FC<RowProps> = ({
  guess = '',
  solution = '',
  isInvalid = false,
  isCompleted = false,
  evaluateGuess,
  wordLength,
  activeTileIndex = -1,
  onTileClick,
  isHardcore = false,
  hardcoreCount,
  onColorToggle,
  rowIndex = 0
}) => {
  const letters = Array.isArray(guess) ? guess : guess.split('');
  const emptyCount = Math.max(0, wordLength - letters.length);
  const emptyTiles = Array.from({ length: emptyCount });

  let statuses: TileColor[] = Array(wordLength).fill('empty');
  if (isCompleted && evaluateGuess && typeof guess === 'string') {
    statuses = evaluateGuess(guess, solution, rowIndex);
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
          delay={isHardcore ? 0 : i * 200}
          isActive={i === activeTileIndex}
          instant={isHardcore}
          onClick={() => {
            if (isCompleted && isHardcore && onColorToggle) {
              onColorToggle(rowIndex, i);
            } else if (onTileClick && !isCompleted) {
              onTileClick(i);
            }
          }}
          isClickable={(isCompleted && isHardcore) || (!isCompleted && !!onTileClick)}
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
      
      {/* Hardcore Counts */}
      {isHardcore && isCompleted && hardcoreCount && (
        <div data-testid="hardcore-counts" aria-label={`Green: ${hardcoreCount.correct}, Yellow: ${hardcoreCount.present}, Gray: ${hardcoreCount.absent}`} style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: '4px',
          marginLeft: '8px',
          padding: '4px 6px',
          backgroundColor: 'var(--bg-card)',
          borderRadius: '4px',
          border: '1px solid var(--border-tile)',
          height: '52px', // Match tile height
          boxSizing: 'border-box'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', fontWeight: 'bold', lineHeight: 1 }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--color-correct)', boxShadow: 'none', }} />
            <span style={{ color: 'var(--text-primary)', width: '10px', textAlign: 'center' }}>{hardcoreCount.correct}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', fontWeight: 'bold', lineHeight: 1 }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--color-present)', boxShadow: 'none', }} />
            <span style={{ color: 'var(--text-primary)', width: '10px', textAlign: 'center' }}>{hardcoreCount.present}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', fontWeight: 'bold', lineHeight: 1 }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--color-absent)', boxShadow: 'none', }} />
            <span style={{ color: 'var(--text-primary)', width: '10px', textAlign: 'center' }}>{hardcoreCount.absent}</span>
          </div>
        </div>
      )}
    </div>
  );
};
