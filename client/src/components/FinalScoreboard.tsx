import React, { useEffect } from 'react';
import Avatar from 'boring-avatars';
import { getAvatarColors } from '../utils/colors';
import { Trophy, Crown, Medal, Play, LogOut, Sparkles } from 'lucide-react';
import { Player } from '../types';
import { translations, Language } from '../utils/translations';
import { playWinSound } from '../services/audio';
import confetti from 'canvas-confetti';

interface FinalScoreboardProps {
  players: Player[];
  currentPlayerId: string;
  solution: string;
  isHost: boolean;
  onPlayAgain: () => void;
  onLeaveRoom: () => void;
  language?: Language;
  gameMode?: string;
  isTeamPlay?: boolean;
  teams?: any;
}

export const FinalScoreboard: React.FC<FinalScoreboardProps> = ({
  players,
  currentPlayerId,
  solution,
  isHost,
  onPlayAgain,
  onLeaveRoom,
  language = 'TR',
  gameMode = 'CLASSIC',
  isTeamPlay = false,
  teams
}) => {
  const t = translations[language] || translations['TR'];

  // Puanı en yüksek olana göre sırala, Word Rush için eşitlikte tahmine bak
  const sortedPlayers = [...players].sort((a, b) => {
    if (gameMode === 'SURVIVAL') {
      if (a.isEliminated !== b.isEliminated) {
        return a.isEliminated ? 1 : -1;
      }
      if (!a.isEliminated) {
        return (b.survivalTimeRemaining || 0) - (a.survivalTimeRemaining || 0);
      } else {
        return (b.survivalTotalTime || 0) - (a.survivalTotalTime || 0);
      }
    }

    const scoreDiff = (b.score || 0) - (a.score || 0);
    if (scoreDiff !== 0) return scoreDiff;
    if (gameMode === 'WORD_RUSH') {
      const guessDiff = (a.wordRushTotalGuesses || 0) - (b.wordRushTotalGuesses || 0);
      if (guessDiff !== 0) return guessDiff;
      
      // 3. Eşitlik bozucu: Son kelimesini ilk bulan kazanır
      return (a.lastWordRushSolveTime || 0) - (b.lastWordRushSolveTime || 0);
    }
    return 0;
  });
  const winner = sortedPlayers[0];
  const second = sortedPlayers[1];
  const third = sortedPlayers[2];

  useEffect(() => {
    // Şampiyonluk konfeti patlaması ve zafer sesi
    playWinSound();

    const end = Date.now() + 2.5 * 1000;
    const colors = ['#FACC15', '#60A5FA', '#34D399', '#F43F5E', '#A78BFA'];

    const frame = () => {
      confetti({
        particleCount: 4,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors
      });
      confetti({
        particleCount: 4,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    };
    frame();
  }, []);

  return (
    <div className="final-scoreboard-container" style={{ width: '100%', maxWidth: '620px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px', animation: 'fadeIn 0.5s ease-out' }}>
      
      {/* Şampiyon Başlık & Kupa Kartı */}
      <div 
        className="glass-card" 
        style={{ 
          textAlign: 'center', 
          padding: '24px 20px',
          background: 'linear-gradient(135deg, rgba(250, 204, 21, 0.15) 0%, rgba(30, 41, 59, 0.7) 100%)',
          border: '1px solid rgba(250, 204, 21, 0.4)',
          borderRadius: '16px',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '64px', height: '64px', borderRadius: '50%', backgroundColor: 'rgba(250, 204, 21, 0.2)', border: '2px solid #FACC15', marginBottom: '12px' }}>
          <Trophy size={36} color="#FACC15" />
        </div>
        
        {((gameMode === 'RELAY_RACE' || isTeamPlay) && teams) ? (
          <>
            <h2 style={{ fontSize: '1.8rem', color: '#FACC15', margin: '0 0 6px 0', fontWeight: 800 }}>
              {teams.RED.score > teams.BLUE.score ? 'KIRMIZI TAKIM KAZANDI!' : teams.BLUE.score > teams.RED.score ? 'MAVİ TAKIM KAZANDI!' : 'BERABERLİK!'}
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', margin: '0 0 12px 0' }}>
              <span style={{ color: '#EF4444', fontWeight: 'bold' }}>Kırmızı: {teams.RED.score}</span> - <span style={{ color: '#3B82F6', fontWeight: 'bold' }}>Mavi: {teams.BLUE.score}</span>
            </p>
          </>
        ) : (
          <>
            <h2 style={{ fontSize: '1.8rem', color: '#FACC15', margin: '0 0 6px 0', fontWeight: 800 }}>
              {t.finalScoreboardTitle}
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', margin: '0 0 12px 0' }}>
              {t.championDesc}
            </p>
          </>
        )}

        {/* 5. Tur Hedef Kelime Gösterimi */}
        {solution && (
          <div style={{ display: 'inline-block', backgroundColor: 'rgba(0, 0, 0, 0.3)', padding: '6px 16px', borderRadius: '20px', border: '1px solid rgba(255, 255, 255, 0.1)', fontSize: '0.9rem' }}>
            <span style={{ color: 'var(--text-muted)' }}>{t.finalRoundSolution} </span>
            <strong style={{ color: 'var(--color-correct)', letterSpacing: '2px', fontSize: '1.05rem' }}>{solution}</strong>
          </div>
        )}
      </div>

      {/* Şampiyonluk Podyumu (Top 3) */}
      {sortedPlayers.length > 0 && (
        <div 
          className="glass-card" 
          style={{ 
            padding: '24px 16px 20px 16px', 
            borderRadius: '16px',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'flex-end',
            gap: '12px',
            minHeight: '210px'
          }}
        >
          {/* 2. Sıra (Gümüş) */}
          {second && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
              <div style={{ position: 'relative' }}>
                <Avatar size={44} name={second.nickname} variant="beam" colors={getAvatarColors(second.color)} />
                <div style={{ position: 'absolute', bottom: -6, right: -6, backgroundColor: '#94A3B8', borderRadius: '50%', width: '22px', height: '22px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--bg-primary)' }}>
                  <Medal size={14} color="#000" />
                </div>
              </div>
              <span style={{ fontWeight: 700, fontSize: '0.95rem', color: second.color, maxWidth: '90px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {second.nickname} {second.id === currentPlayerId && t.you}
              </span>
              <div style={{ width: '100%', backgroundColor: 'rgba(148, 163, 184, 0.15)', border: '1px solid rgba(148, 163, 184, 0.3)', borderRadius: '12px 12px 6px 6px', padding: '12px 4px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.75rem', color: '#94A3B8', fontWeight: 'bold' }}>2. {t.secondPlace}</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>{second.score || 0}p</div>
              </div>
            </div>
          )}

          {/* 1. Sıra (Şampiyon - Altın) */}
          {winner && (
            <div style={{ flex: 1.2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', zIndex: 2 }}>
              <Crown size={28} color="#FACC15" style={{ filter: 'drop-shadow(0 0 8px rgba(250, 204, 21, 0.8))' }} />
              <div style={{ position: 'relative' }}>
                <div style={{ border: '3px solid #FACC15', borderRadius: '50%', padding: '2px', boxShadow: '0 0 18px rgba(250, 204, 21, 0.5)' }}>
                  <Avatar size={54} name={winner.nickname} variant="beam" colors={getAvatarColors(winner.color)} />
                </div>
                <div style={{ position: 'absolute', bottom: -6, right: -6, backgroundColor: '#FACC15', borderRadius: '50%', width: '26px', height: '26px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--bg-primary)' }}>
                  <Sparkles size={16} color="#000" />
                </div>
              </div>
              <span style={{ fontWeight: 800, fontSize: '1.1rem', color: winner.color, maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {winner.nickname} {winner.id === currentPlayerId && t.you}
              </span>
              <div style={{ width: '100%', backgroundColor: 'rgba(250, 204, 21, 0.2)', border: '1px solid #FACC15', borderRadius: '14px 14px 8px 8px', padding: '16px 6px', textAlign: 'center', boxShadow: '0 4px 20px rgba(250, 204, 21, 0.2)' }}>
                <div style={{ fontSize: '0.85rem', color: '#FACC15', fontWeight: 900, letterSpacing: '1px' }}>👑 {t.champion}</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#FACC15' }}>{winner.score || 0}p</div>
              </div>
            </div>
          )}

          {/* 3. Sıra (Bronz) */}
          {third && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
              <div style={{ position: 'relative' }}>
                <Avatar size={44} name={third.nickname} variant="beam" colors={getAvatarColors(third.color)} />
                <div style={{ position: 'absolute', bottom: -6, right: -6, backgroundColor: '#B45309', borderRadius: '50%', width: '22px', height: '22px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--bg-primary)' }}>
                  <Medal size={14} color="#FFF" />
                </div>
              </div>
              <span style={{ fontWeight: 700, fontSize: '0.95rem', color: third.color, maxWidth: '90px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {third.nickname} {third.id === currentPlayerId && t.you}
              </span>
              <div style={{ width: '100%', backgroundColor: 'rgba(180, 83, 9, 0.15)', border: '1px solid rgba(180, 83, 9, 0.3)', borderRadius: '12px 12px 6px 6px', padding: '10px 4px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.75rem', color: '#D97706', fontWeight: 'bold' }}>3. {t.thirdPlace}</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>{third.score || 0}p</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tüm Oyuncuların Sıralama Listesi */}
      <div className="glass-card" style={{ padding: '20px', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <h4 style={{ margin: '0 0 8px 0', fontSize: '1rem', color: 'var(--text-muted)', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Trophy size={16} /> {t.finalStandings} ({sortedPlayers.length} {t.players})
        </h4>

        {sortedPlayers.map((p, idx) => {
          const isCurrentUser = p.id === currentPlayerId;
          const isRank1 = idx === 0;
          const isRank2 = idx === 1;
          const isRank3 = idx === 2;

          return (
            <div
              key={p.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 16px',
                backgroundColor: isRank1 
                  ? 'rgba(250, 204, 21, 0.1)' 
                  : isCurrentUser 
                  ? 'rgba(99, 102, 241, 0.1)' 
                  : 'rgba(255, 255, 255, 0.03)',
                border: isRank1 
                  ? '1px solid rgba(250, 204, 21, 0.4)' 
                  : isCurrentUser 
                  ? '1px solid rgba(99, 102, 241, 0.4)' 
                  : '1px solid rgba(255, 255, 255, 0.05)',
                borderRadius: '12px',
                transition: 'transform 0.2s ease'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '50%',
                    backgroundColor: isRank1 ? '#FACC15' : isRank2 ? '#94A3B8' : isRank3 ? '#B45309' : 'var(--bg-secondary)',
                    color: isRank1 || isRank2 ? '#000' : '#FFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.85rem',
                    fontWeight: 800,
                    flexShrink: 0
                  }}
                >
                  {idx + 1}
                </div>

                <Avatar size={38} name={p.nickname} variant="beam" colors={getAvatarColors(p.color)} />

                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontWeight: 700, fontSize: '1.05rem', color: p.color }}>
                      {p.nickname}
                    </span>
                    {isCurrentUser && (
                      <span style={{ fontSize: '0.75rem', backgroundColor: 'rgba(99, 102, 241, 0.25)', color: '#818CF8', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
                        {t.you}
                      </span>
                    )}
                    {p.isHost && (
                      <span style={{ fontSize: '0.7rem', backgroundColor: 'rgba(245, 158, 11, 0.2)', color: '#F59E0B', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
                        HOST
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '1.25rem', fontWeight: 900, color: isRank1 ? '#FACC15' : 'var(--color-correct)' }}>
                  {p.score || 0}
                </span>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginLeft: '4px' }}>
                  {t.points}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Aksiyon Butonları */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%', marginTop: '4px' }}>
        {isHost ? (
          <button
            className="btn btn-primary"
            onClick={onPlayAgain}
            style={{
              padding: '16px',
              fontSize: '1.1rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              borderRadius: '12px',
              boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)'
            }}
          >
            <Play size={20} />
            <span>{t.playAgain}</span>
          </button>
        ) : (
          <div style={{ padding: '14px', backgroundColor: 'var(--bg-tile-empty)', borderRadius: '12px', color: 'var(--text-muted)', textAlign: 'center', fontSize: '0.95rem' }}>
            {t.waitingHostNewMatch}
          </div>
        )}

        <button
          className="btn btn-secondary"
          onClick={onLeaveRoom}
          style={{
            padding: '14px',
            fontSize: '1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            borderRadius: '12px'
          }}
        >
          <LogOut size={18} />
          <span>{t.leaveMatch}</span>
        </button>
      </div>

    </div>
  );
};
