import React from 'react';
import Avatar from 'boring-avatars';
import { getAvatarColors } from '../utils/colors';
import { translations, Language } from '../utils/translations';

interface LeaderboardProps {
  players: any[];
  roomStatus?: string;
  awardedPlayers?: Set<string>;
  language?: string;
  gameMode?: string;
  isTeamPlay?: boolean;
  teams?: any;
}

const Leaderboard: React.FC<LeaderboardProps> = ({ players, roomStatus, awardedPlayers = new Set(), language = 'TR', gameMode = 'CLASSIC', isTeamPlay = false, teams }) => {
  const t = translations[language as Language] || translations['TR'];
  
  if ((gameMode === 'RELAY_RACE' || isTeamPlay) && teams) {
    const sortedTeams = Object.entries(teams)
      .filter(([_, teamData]: [string, any]) => teamData.players && teamData.players.length > 0)
      .sort((a: any, b: any) => b[1].score - a[1].score);
      
    return (
      <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px', height: '100%', maxHeight: '600px', overflowY: 'auto' }}>
        <h3 style={{ margin: 0, textAlign: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
          Takım Skorları
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {sortedTeams.map(([teamName, teamData]: [string, any], index) => {
            let teamColor = '#ef4444';
            let teamBg = 'rgba(239, 68, 68, 0.1)';
            let teamBorder = 'rgba(239, 68, 68, 0.3)';
            let teamLabel = 'Takım';
            
            if (teamName === 'RED') { teamColor = '#ef4444'; teamBg = 'rgba(239, 68, 68, 0.1)'; teamBorder = 'rgba(239, 68, 68, 0.3)'; teamLabel = 'Kırmızı Takım'; }
            if (teamName === 'BLUE') { teamColor = '#3b82f6'; teamBg = 'rgba(59, 130, 246, 0.1)'; teamBorder = 'rgba(59, 130, 246, 0.3)'; teamLabel = 'Mavi Takım'; }
            if (teamName === 'GREEN') { teamColor = '#22c55e'; teamBg = 'rgba(34, 197, 94, 0.1)'; teamBorder = 'rgba(34, 197, 94, 0.3)'; teamLabel = 'Yeşil Takım'; }
            if (teamName === 'YELLOW') { teamColor = '#eab308'; teamBg = 'rgba(234, 179, 8, 0.1)'; teamBorder = 'rgba(234, 179, 8, 0.3)'; teamLabel = 'Sarı Takım'; }
            
            return (
              <div 
                key={teamName}
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '12px',
                  padding: '12px',
                  backgroundColor: teamBg,
                  border: `1px solid ${teamBorder}`,
                  borderRadius: '8px',
                  position: 'relative'
                }}
              >
                <div style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  backgroundColor: index === 0 ? '#FACC15' : 'var(--bg-secondary)',
                  color: index === 0 ? '#000' : 'var(--text-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.8rem',
                  fontWeight: 'bold',
                  flexShrink: 0
                }}>
                  {index + 1}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                  <span style={{ fontWeight: 'bold', color: teamColor, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {teamLabel}
                  </span>
                  <div style={{ display: 'flex', gap: '4px', marginTop: '4px', flexWrap: 'wrap' }}>
                    {players.filter(p => p.team === teamName).map(p => (
                      <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                        <Avatar size={16} name={p.nickname} variant="beam" colors={getAvatarColors(p.color)} />
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                  <span style={{ fontWeight: 'bold', fontSize: '1.2rem', color: teamColor }}>
                    {teamData.score || 0} {t.points}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const getDisplayScore = (p: any) => {
    if (roomStatus === 'ROUND_END' && !awardedPlayers.has(p.id)) {
      return p.score - (p.roundScore || 0);
    }
    if (gameMode === 'WORD_RUSH') return p.wordRushScore || 0;
    return p.score;
  };

  // Puanı en yüksek olana göre sırala, eğer Word Rush ise eşitlikte tahmin sayısına bak
  const sortedPlayers = [...players].sort((a, b) => {
    if (gameMode === 'SURVIVAL') {
      if (a.isEliminated !== b.isEliminated) {
        return a.isEliminated ? 1 : -1; // Hayatta olanlar üstte
      }
      
      const scoreDiff = getDisplayScore(b) - getDisplayScore(a);
      if (scoreDiff !== 0) return scoreDiff;

      if (!a.isEliminated) {
        return a.id.localeCompare(b.id);
      } else {
        return (b.survivalTotalTime || 0) - (a.survivalTotalTime || 0);
      }
    }

    const scoreDiff = getDisplayScore(b) - getDisplayScore(a);
    if (scoreDiff !== 0) return scoreDiff;
    if (gameMode === 'WORD_RUSH') {
      const guessDiff = (a.wordRushTotalGuesses || 0) - (b.wordRushTotalGuesses || 0); // Az tahmin yapan önde
      if (guessDiff !== 0) return guessDiff;
      
      // 3. Eşitlik bozucu: Son kelimesini ilk bulan kazanır (Zaman damgası küçük olan önde)
      return (a.lastWordRushSolveTime || 0) - (b.lastWordRushSolveTime || 0);
    }
    return 0;
  });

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
              {isTeamPlay && player.team && (
                <div style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: '4px',
                  backgroundColor: player.team === 'RED' ? '#EF4444' : '#3B82F6',
                  borderTopLeftRadius: '8px',
                  borderBottomLeftRadius: '8px'
                }} />
              )}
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
                  transition: 'color 0.3s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}>
                  {gameMode !== 'SURVIVAL' && <span>{displayScore} {t.points}</span>}
                  {gameMode === 'SURVIVAL' && (
                    <span style={{ color: player.isEliminated ? '#EF4444' : '#10B981' }}>
                      {player.isEliminated ? t.eliminated : t.alive}
                    </span>
                  )}
                  {(gameMode === 'WORD_RUSH' || gameMode === 'SURVIVAL') && (
                    <span style={{ backgroundColor: 'rgba(255,255,255,0.1)', padding: '2px 6px', borderRadius: '4px', fontSize: '0.7rem', color: '#cbd5e1' }}>
                      {(player.currentWordIndex || 0) + 1}. Kelime
                    </span>
                  )}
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
