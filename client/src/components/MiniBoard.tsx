import React from 'react';
import Avatar from 'boring-avatars';
import { getAvatarColors } from '../utils/colors';
import { TileColor, Player } from '../types';
import { Crown } from 'lucide-react';

interface MiniBoardProps {
  player: Player;
  isHost?: boolean;
  reaction?: { emoji: string; id: string };
  showScoreAnimation?: boolean;
  showLetters?: boolean;
  large?: boolean;
}

export const MiniBoard: React.FC<MiniBoardProps> = ({ player, isHost, reaction, showScoreAnimation, showLetters, large }) => {
  const wrapperWidth = large ? '160px' : '120px';
  const tileSize = large ? '24px' : '16px';
  const fontSize = large ? '14px' : '10px';
  const tileGap = large ? '6px' : '4px';

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '8px',
      padding: '12px',
      backgroundColor: player.team === 'RED' ? 'rgba(239, 68, 68, 0.05)' : player.team === 'BLUE' ? 'rgba(59, 130, 246, 0.05)' : 'var(--bg-tile-empty)',
      borderRadius: '4px',
      borderLeft: `4px solid ${player.team === 'RED' ? '#ef4444' : player.team === 'BLUE' ? '#3b82f6' : player.color}`,
      width: wrapperWidth,
      flexShrink: 0,
      position: 'relative',
      overflow: 'visible'
    }}>
      {/* Floating Reaction */}
      {reaction && (
        <div 
          key={reaction.id}
          className="reaction-float"
          style={{
            position: 'absolute',
            top: '-20px',
            right: '-10px',
            fontSize: '1.5rem',
            zIndex: 10,
            pointerEvents: 'none'
          }}
        >
          {reaction.emoji}
        </div>
      )}
      
      {showScoreAnimation && player.roundScore > 0 && (
        <div style={{
          position: 'absolute',
          top: '-30px',
          left: '50%',
          transform: 'translateX(-50%)',
          fontSize: '1.5rem',
          fontWeight: 'bold',
          color: 'var(--color-correct)',
          animation: 'floatUpAndFade 2.5s forwards',
          zIndex: 11,
          pointerEvents: 'none',
          textShadow: '0px 0px 10px rgba(34, 197, 94, 0.8)'
        }}>
          +{player.roundScore}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%', padding: '0 4px' }}>
        <Avatar size={24} name={player.nickname} variant="beam" colors={getAvatarColors(player.color)} />
        <span style={{ 
          fontSize: '0.9rem', 
          fontWeight: 'bold', 
          color: player.color,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          flex: 1
        }} title={player.nickname}>
          {player.nickname}
        </span>
        {isHost && (
          <span title="Host" style={{ display: 'inline-flex', alignItems: 'center' }}>
            <Crown size={14} color="var(--color-accent)" />
          </span>
        )}
      </div>
      
      <div style={{ display: 'flex', flexDirection: 'column', gap: tileGap }}>
        {player.matrix.map((row: TileColor[], i: number) => (
          <div key={i} style={{ display: 'flex', gap: tileGap }}>
            {row.map((color, j) => {
              let bgColor = 'var(--bg-primary)';
              let borderColor = 'var(--border-tile)';
              
              if (color === 'correct') { bgColor = 'var(--color-correct)'; borderColor = 'var(--color-correct)'; }
              else if (color === 'present') { bgColor = 'var(--color-present)'; borderColor = 'var(--color-present)'; }
              else if (color === 'absent') { bgColor = 'var(--color-absent)'; borderColor = 'var(--color-absent)'; }
              
              const letter = (showLetters && player.guessedWords && player.guessedWords[i]) ? player.guessedWords[i][j] : '';

              return (
                <div
                  key={j}
                  style={{
                    width: tileSize,
                    height: tileSize,
                    backgroundColor: bgColor,
                    border: `1px solid ${borderColor}`,
                    borderRadius: '4px',
                    transition: 'all 0.3s ease',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: color !== 'empty' ? '#ffffff' : 'var(--text-primary)',
                    fontSize: fontSize,
                    fontWeight: 'bold',
                    textTransform: 'uppercase'
                  }}
                >
                  {letter}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
