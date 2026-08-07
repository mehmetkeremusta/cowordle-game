import React from 'react';
import Avatar from 'boring-avatars';
import { getAvatarColors } from '../utils/colors';
import { translations, Language } from '../utils/translations';

interface LeaderboardProps {
  players: any[];
  roomStatus?: string;
  awardedPlayers?: Set<string>;
  language?: string;
}

const Leaderboard: React.FC<LeaderboardProps> = ({ players, roomStatus, awardedPlayers = new Set(), language = 'TR' }) => {
  const t = translations[language as Language] || translations['TR'];
  const getDisplayScore = (p: any) => {
    if (roomStatus === 'ROUND_END' && !awardedPlayers.has(p.id)) {
      return p.score - (p.roundScore || 0);
    }
    return p.score;
  };

  // Puanı en yüksek olana göre sırala
  const sortedPlayers = [...players].sort((a, b) => getDisplayScore(b) - getDisplayScore(a));

  return (
    <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px', height: '100%', maxHeight: '600px', overflowY: 'auto' }}>
      <h3 style={{ margin: 0, textAlign: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
        {t.leaderboardTitle}
      </h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {sortedPlayers.map((player, index) => {
          const displayScore = getDisplayScore(player);
          const isJustAwarded = roomStatus === 'ROUND_END' && awardedPlayers.has(player.id);
          
          return (
            <div 
              key={player.id}
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '12px',
                padding: '12px',
                backgroundColor: index === 0 ? 'rgba(250, 204, 21, 0.1)' : 'rgba(255, 255, 255, 0.03)',
                border: index === 0 ? '1px solid rgba(250, 204, 21, 0.3)' : '1px solid transparent',
                borderRadius: '8px',
                position: 'relative',
                transition: 'all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
              }}
            >
              <div style={{
                width: '24px',
                height: '24px',
                borderRadius: '50%',
                backgroundColor: index === 0 ? '#FACC15' : index === 1 ? '#94A3B8' : index === 2 ? '#B45309' : 'var(--bg-secondary)',
                color: index <= 2 ? '#000' : 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.8rem',
                fontWeight: 'bold',
                flexShrink: 0
              }}>
                {index + 1}
              </div>

              <Avatar 
                size={36} 
                name={player.nickname} 
                variant="beam" 
                colors={getAvatarColors(player.color)} 
              />
              
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                <span style={{ fontWeight: 'bold', fontSize: '1rem', color: player.color, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {player.nickname}
                </span>
                <span style={{ 
                  fontSize: '0.85rem', 
                  color: isJustAwarded ? 'var(--color-correct)' : 'var(--text-muted)',
                  fontWeight: isJustAwarded ? 'bold' : 'normal',
                  transition: 'color 0.3s ease'
                }}>
                  {displayScore} {t.points}
                </span>
              </div>
              
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Leaderboard;
