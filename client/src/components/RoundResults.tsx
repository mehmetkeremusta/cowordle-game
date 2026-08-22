import React, { useEffect, useState } from 'react';
import Avatar from 'boring-avatars';
import { getAvatarColors } from '../utils/colors';
import { Clock } from 'lucide-react';
import { translations, Language } from '../utils/translations';
import confetti from 'canvas-confetti';

interface RoundResultsProps {
  players: any[];
  solution: string;
  onPlayerAwarded: (playerId: string) => void;
  nextRoundTime?: number | null;
  gameMode?: 'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE' | 'DUEL' | 'SECRET_WORD';
  teams?: any;
  currentPlayerId?: string;
  currentRoundOwnerId?: string;
}

import { playDingSound } from '../services/audio';
const RoundResults: React.FC<RoundResultsProps> = ({ players, solution, onPlayerAwarded, nextRoundTime, gameMode, teams, currentPlayerId, currentRoundOwnerId }) => {
  const uiLanguage = (localStorage.getItem('wordle_language') as Language) || 'TR';
  const t = translations[uiLanguage] || translations['TR'];
  const [awardedIndex, setAwardedIndex] = useState(-1);
  const [popIndex, setPopIndex] = useState(-1);
  const [timeLeft, setTimeLeft] = useState<number>(0);

  // Kazananları (çözenleri) üste, sonra puana göre sırala
  const sortedPlayers = [...players].sort((a, b) => {
    if (a.hasSolved && !b.hasSolved) return -1;
    if (!a.hasSolved && b.hasSolved) return 1;
    return b.roundScore - a.roundScore;
  });

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    const animateNext = (index: number) => {
      if (index >= sortedPlayers.length) return;
      
      const player = sortedPlayers[index];
      setAwardedIndex(index);
      setPopIndex(index);
      
      if (player.roundScore > 0) {
        playDingSound();
        if (!currentPlayerId || player.id === currentPlayerId) {
          confetti({
            particleCount: 30,
            spread: 70,
            origin: { y: 0.7 },
            colors: [player.color || '#4ADE80', '#ffffff', '#FBBF24']
          });
        }
      }
      
      onPlayerAwarded(player.id);

      setTimeout(() => {
        setPopIndex(-1);
      }, 300); // 300ms pop animasyonu

      timeout = setTimeout(() => {
        animateNext(index + 1);
      }, 1000); // 1 saniye arayla
    };
    
    timeout = setTimeout(() => animateNext(0), 1000); // İlk baştaki bekleme
    return () => clearTimeout(timeout);
  }, []); // Sadece bir kere çalışır

  useEffect(() => {
    if (!nextRoundTime) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((nextRoundTime - Date.now()) / 1000));
      setTimeLeft(remaining);
    }, 250);
    return () => clearInterval(interval);
  }, [nextRoundTime]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '24px', width: '100%', animation: 'fadeIn 0.5s ease-out' }}>
      
      <div style={{ textAlign: 'center' }}>
        <h2 style={{ fontSize: '2rem', margin: '0 0 8px 0', color: 'var(--text-primary)' }}>{t.roundResults}</h2>
        <p style={{ fontSize: '1.25rem', margin: 0, color: 'var(--text-muted)' }}>
          {t.targetWord} <strong style={{ color: 'var(--color-correct)', letterSpacing: '2px' }}>{solution}</strong>
        </p>
      </div>

      {gameMode === 'RELAY_RACE' && teams ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', width: '100%' }}>
          {(['RED', 'BLUE'] as const).map(teamName => {
            const teamState = teams[teamName];
            const teamPlayers = players.filter(p => p.team === teamName);
            const isRed = teamName === 'RED';
            const teamColor = isRed ? '#ef4444' : '#3b82f6';
            const teamBg = isRed ? 'rgba(239, 68, 68, 0.1)' : 'rgba(59, 130, 246, 0.1)';
            const borderCol = teamState.hasSolved ? (isRed ? 'rgba(239, 68, 68, 0.5)' : 'rgba(59, 130, 246, 0.5)') : 'rgba(255, 255, 255, 0.05)';
            
            // Highlight team if they solved it (or we can animate it)
            return (
              <div key={teamName} className="glass-card" style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                padding: '20px',
                backgroundColor: teamBg,
                border: `1px solid ${borderCol}`,
                borderRadius: '4px',
                width: '100%'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ margin: 0, color: teamColor }}>{isRed ? 'Kırmızı Takım' : 'Mavi Takım'}</h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                      {teamState.hasSolved ? 'Kelimeyi Buldu' : 'Bulamadı'}
                    </span>
                    <span style={{ 
                      fontSize: '1.4rem', 
                      fontWeight: 'bold', 
                      color: teamState.hasSolved ? 'var(--color-correct)' : 'var(--text-muted)' 
                    }}>
                      +{teamState.score} {t.points || 'Puan'}
                    </span>
                  </div>
                </div>
                
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  {teamPlayers.map(p => (
                    <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--bg-primary)', padding: '4px 8px', borderRadius: '4px', }}>
                      <Avatar size={20} name={p.nickname} variant="beam" colors={getAvatarColors(p.color)} />
                      <span style={{ fontSize: '0.8rem', color: p.color }}>{p.nickname}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-card" style={{ padding: '24px', width: '100%', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {sortedPlayers.map((player, index) => {
            const isAwarded = index <= awardedIndex;
            const isPopping = index === popIndex;
            
            return (
              <div 
                key={player.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 20px',
                  backgroundColor: player.hasSolved ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.05)',
                  border: player.hasSolved ? '1px solid rgba(16, 185, 129, 0.2)' : '1px solid rgba(239, 68, 68, 0.1)',
                  borderColor: isPopping && player.roundScore > 0 ? 'var(--color-correct)' : (player.hasSolved ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.1)'),
                  boxShadow: isPopping && player.roundScore > 0 ? '0 0 20px rgba(34, 197, 94, 0.4)' : 'none',
                  borderRadius: '4px',
                  opacity: isAwarded ? 1 : 0,
                  transform: isPopping ? 'scale(1.05)' : 'scale(1)',
                  transition: 'all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <Avatar size={40} name={player.nickname} variant="beam" colors={getAvatarColors(player.color)} />
                  <div>
                    <div style={{ fontWeight: 'bold', fontSize: '1.1rem', color: player.color }}>{player.nickname}</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      {gameMode === 'SECRET_WORD' && player.id === currentRoundOwnerId ? (
                        uiLanguage === 'TR' ? 'Tuzakçı (Kelime Sahibi)' : 'Word Setter'
                      ) : (
                        player.hasSolved ? (gameMode === 'DUEL' ? (t.solvedDuel || 'Bildi') : `${player.attemptsCount} ${t.solvedIn}`) : t.failed
                      )}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span 
                    className={isPopping && player.roundScore > 0 ? 'score-animate' : ''}
                    style={{ 
                      fontSize: '1.2rem', 
                      fontWeight: 'bold', 
                      color: player.roundScore > 0 ? 'var(--color-correct)' : 'var(--text-muted)',
                      display: 'inline-block'
                    }}>
                    +{player.roundScore}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
        {nextRoundTime ? (
          <div style={{ color: 'var(--text-secondary)', fontSize: '1.2rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Clock size={20} color="var(--color-accent)" />
            <span>
              {t.nextRoundCountdown?.split('{time}')[0]}
              <span style={{ color: 'var(--color-accent)' }}>{timeLeft}</span>
              {t.nextRoundCountdown?.split('{time}')[1]}
            </span>
          </div>
        ) : (
          <div style={{ color: 'var(--text-muted)', fontSize: '1.1rem', fontStyle: 'italic' }}>
            {t.waitingHost}
          </div>
        )}
      </div>

    </div>
  );
};

export default RoundResults;
