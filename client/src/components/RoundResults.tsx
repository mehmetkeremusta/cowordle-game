import React, { useEffect, useState } from 'react';
import Avatar from 'boring-avatars';
import { getAvatarColors } from '../utils/colors';
import { Play } from 'lucide-react';
import { translations, Language } from '../utils/translations';

interface RoundResultsProps {
  players: any[];
  isHost: boolean;
  onNextRound: () => void;
  solution: string;
  onPlayerAwarded: (playerId: string) => void;
  language?: string;
}

const playDing = () => {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    const audioCtx = new AudioContext();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); // A5
    oscillator.frequency.exponentialRampToValueAtTime(1760, audioCtx.currentTime + 0.1); // A6
    
    gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.3, audioCtx.currentTime + 0.05);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
    
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.3);
  } catch (e) {
    console.error('Audio play failed', e);
  }
};

const RoundResults: React.FC<RoundResultsProps> = ({ players, isHost, onNextRound, solution, onPlayerAwarded, language = 'TR' }) => {
  const t = translations[language as Language] || translations['TR'];
  const [awardedIndex, setAwardedIndex] = useState(-1);
  const [popIndex, setPopIndex] = useState(-1);

  // Kazananları (çözenleri) üste, sonra puana göre sırala
  const sortedPlayers = [...players].sort((a, b) => {
    if (a.hasSolved && !b.hasSolved) return -1;
    if (!a.hasSolved && b.hasSolved) return 1;
    return b.roundScore - a.roundScore;
  });

  useEffect(() => {
    let timeout: NodeJS.Timeout;
    const animateNext = (index: number) => {
      if (index >= sortedPlayers.length) return;
      
      const player = sortedPlayers[index];
      setAwardedIndex(index);
      setPopIndex(index);
      
      if (player.roundScore > 0) {
        playDing();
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '24px', width: '100%', animation: 'fadeIn 0.5s ease-out' }}>
      
      <div style={{ textAlign: 'center' }}>
        <h2 style={{ fontSize: '2rem', margin: '0 0 8px 0', color: 'var(--text-primary)' }}>{t.roundResults}</h2>
        <p style={{ fontSize: '1.25rem', margin: 0, color: 'var(--text-muted)' }}>
          {t.targetWord} <strong style={{ color: 'var(--color-correct)', letterSpacing: '2px' }}>{solution}</strong>
        </p>
      </div>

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
                padding: '16px',
                backgroundColor: player.hasSolved ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.05)',
                border: player.hasSolved ? '1px solid rgba(16, 185, 129, 0.2)' : '1px solid rgba(239, 68, 68, 0.1)',
                borderRadius: '12px',
                opacity: isAwarded ? 1 : 0,
                transform: isPopping ? 'scale(1.05)' : 'scale(1)',
                transition: 'opacity 0.3s ease, transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <Avatar size={40} name={player.nickname} variant="beam" colors={getAvatarColors(player.color)} />
                <div>
                  <div style={{ fontWeight: 'bold', fontSize: '1.1rem', color: player.color }}>{player.nickname}</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    {player.hasSolved ? `${player.attemptsCount} ${t.solvedIn}` : t.failed}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ 
                  fontSize: '1.2rem', 
                  fontWeight: 'bold', 
                  color: player.roundScore > 0 ? 'var(--color-correct)' : 'var(--text-muted)',
                  transform: isPopping && player.roundScore > 0 ? 'scale(1.3)' : 'scale(1)',
                  transition: 'transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
                }}>
                  +{player.roundScore}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {isHost ? (
        <button 
          className="btn btn-primary" 
          onClick={onNextRound}
          style={{ 
            padding: '16px 32px', 
            fontSize: '1.2rem', 
            display: 'flex', 
            alignItems: 'center', 
            gap: '8px',
            opacity: awardedIndex >= sortedPlayers.length - 1 ? 1 : 0.5,
            pointerEvents: awardedIndex >= sortedPlayers.length - 1 ? 'auto' : 'none',
            transition: 'opacity 0.3s ease'
          }}
        >
          <Play size={24} fill="currentColor" /> {t.nextRound}
        </button>
      ) : (
        <div style={{ color: 'var(--text-muted)', fontSize: '1.1rem', fontStyle: 'italic', padding: '16px' }}>
          {t.waitingHost}
        </div>
      )}

    </div>
  );
};

export default RoundResults;
