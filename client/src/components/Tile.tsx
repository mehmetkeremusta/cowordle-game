import React, { useEffect, useState } from 'react';
import { TileColor } from '../types';

interface TileProps {
  letter?: string;
  status?: TileColor;
  delay?: number;
  isActive?: boolean;
  onClick?: () => void;
  isClickable?: boolean;
  instant?: boolean;
}

export const Tile: React.FC<TileProps> = ({ letter, status = 'empty', delay = 0, isActive = false, onClick, isClickable = false, instant = false }) => {
  const [isFlipping, setIsFlipping] = useState(false);
  const [currentStatus, setCurrentStatus] = useState<TileColor>('empty');

  useEffect(() => {
    if (status !== 'empty' && status !== currentStatus) {
      if (instant) {
        setCurrentStatus(status);
      } else {
        const timeout1 = setTimeout(() => {
          setIsFlipping(true);
          setTimeout(() => {
            setCurrentStatus(status);
          }, 150); // Swap color halfway through the flip
          
          setTimeout(() => {
            setIsFlipping(false);
          }, 300); // Complete flip animation
        }, delay);
        return () => clearTimeout(timeout1);
      }
    } else if (status === 'empty') {
      setCurrentStatus('empty');
    }
  }, [status, delay, currentStatus, instant]);

  const hasLetter = !!letter;
  const isFilled = currentStatus !== 'empty';

  let bgColor = 'transparent';
  let borderColor = 'var(--border-tile)';

  if (isFilled) {
    if (currentStatus === 'correct') { bgColor = 'var(--color-correct)'; borderColor = 'var(--color-correct)'; }
    if (currentStatus === 'present') { bgColor = 'var(--color-present)'; borderColor = 'var(--color-present)'; }
    if (currentStatus === 'absent') { bgColor = 'var(--color-absent)'; borderColor = 'var(--color-absent)'; }
  } else if (hasLetter) {
    borderColor = '#565758'; // Slightly brighter border when filled
  }

  return (
    <div
      className={`
        tile
        ${hasLetter && !isFilled ? 'animate-pop' : ''}
        ${isFlipping ? 'animate-flipIn' : ''}
        ${isActive ? 'active-tile' : ''}
      `}
      onClick={onClick}
      style={{
        width: '52px',
        height: '52px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '1.75rem',
        fontWeight: 'bold',
        textTransform: 'uppercase',
        border: `2px solid ${isActive ? 'var(--text-primary)' : borderColor}`,
        backgroundColor: bgColor,
        borderRadius: 'var(--radius-sm)',
        color: currentStatus === 'present' ? '#000000' : (isFilled ? '#FFFFFF' : 'var(--text-primary)'),
        userSelect: 'none',
        cursor: isClickable || onClick ? 'pointer' : 'default',
        transition: 'background-color 0.1s, border-color 0.1s, color 0.1s',
        position: 'relative'
      }}
    >
      {letter}
    </div>
  );
};
