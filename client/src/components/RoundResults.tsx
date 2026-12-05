import React, { useEffect, useMemo, useState } from 'react';
import Avatar from 'boring-avatars';
import confetti from 'canvas-confetti';
import { Clock } from 'lucide-react';
import { GameMode, Player, Room } from '../types';
import { playDingSound } from '../services/audio';
import { getAvatarColors } from '../utils/colors';
import { Language, translations } from '../utils/translations';

import { scoreEntries } from '../utils/gameModes';

interface RoundResultsProps {
  players: Player[];
  solution: string;
  nextRoundTime?: number | null;
  currentPlayerId: string;
  gameMode?: GameMode;
  isTeamPlay?: boolean;
  teams?: Room['teams'];
  currentRoundOwnerId?: string;
}

const RoundResults: React.FC<RoundResultsProps> = ({
  players,
  solution,
  nextRoundTime,
  currentPlayerId,
  gameMode = 'CLASSIC', isTeamPlay = false, teams, currentRoundOwnerId,
}) => {
  const uiLanguage = (localStorage.getItem('wordle_language') as Language) || 'TR';
  const t = translations[uiLanguage] || translations.TR;
  const [poppingPlayerId, setPoppingPlayerId] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const sortedPlayers = useMemo(() => scoreEntries(players, gameMode, teams, isTeamPlay, uiLanguage).sort((a, b) => b.roundScore - a.roundScore), [players, gameMode, teams, isTeamPlay, uiLanguage]);
  const resultKey = sortedPlayers
    .map(resultPlayer => `${resultPlayer.id}:${resultPlayer.roundScore}:${resultPlayer.attemptsCount}:${resultPlayer.hasSolved}`)
    .join('|');

  useEffect(() => {
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    sortedPlayers.forEach((awardedPlayer, index) => {
      timers.push(setTimeout(() => {
        setPoppingPlayerId(awardedPlayer.id);
        if (awardedPlayer.roundScore > 0) {
          playDingSound();
          if (awardedPlayer.memberIds.includes(currentPlayerId)) {
            confetti({
              particleCount: 30,
              spread: 70,
              origin: { y: 0.7 },
              colors: [awardedPlayer.color || '#4ADE80', '#ffffff', '#FBBF24'],
            });
          }
        }
        timers.push(setTimeout(() => {
          setPoppingPlayerId(current => current === awardedPlayer.id ? null : current);
        }, 300));
      }, 150 + (index * 450)));
    });

    return () => timers.forEach(clearTimeout);
  }, [currentPlayerId, resultKey]);

  useEffect(() => {
    if (!nextRoundTime) return;
    const updateCountdown = () => {
      setTimeLeft(Math.max(0, Math.ceil((nextRoundTime - Date.now()) / 1000)));
    };
    updateCountdown();
    const interval = setInterval(updateCountdown, 250);
    return () => clearInterval(interval);
  }, [nextRoundTime]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '24px', width: '100%', animation: 'fadeIn 0.5s ease-out' }}>
      <div style={{ textAlign: 'center' }}>
        <h2 style={{ fontSize: '2rem', margin: '0 0 8px', color: 'var(--text-primary)' }}>{t.roundResults}</h2>
        <p style={{ fontSize: '1.25rem', margin: 0, color: 'var(--text-muted)' }}>
          {t.targetWord} <strong style={{ color: 'var(--color-correct)', letterSpacing: '2px' }}>{solution}</strong>
        </p>
      </div>

      <div className="glass-card" style={{ padding: '24px', width: '100%', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {sortedPlayers.map((roundPlayer) => {
          const isPopping = roundPlayer.id === poppingPlayerId;
          return (
            <div
              key={roundPlayer.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 20px',
                backgroundColor: roundPlayer.hasSolved ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.05)',
                border: `1px solid ${isPopping && roundPlayer.roundScore > 0 ? 'var(--color-correct)' : roundPlayer.hasSolved ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.1)'}`,
                boxShadow: isPopping && roundPlayer.roundScore > 0 ? '0 0 20px rgba(34, 197, 94, 0.4)' : 'none',
                borderRadius: '4px',
                opacity: 1,
                transform: isPopping ? 'scale(1.05)' : 'scale(1)',
                transition: 'all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <Avatar size={40} name={roundPlayer.nickname} variant="beam" colors={getAvatarColors(roundPlayer.color)} />
                <div>
                  <div style={{ fontWeight: 'bold', fontSize: '1.1rem', color: roundPlayer.color }}>{roundPlayer.nickname}</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    {roundPlayer.id === currentRoundOwnerId ? (uiLanguage === 'TR' ? 'Kelimeyi soran' : 'Word setter') : roundPlayer.hasSolved ? `${roundPlayer.attemptsCount} ${t.solvedIn}` : t.failed}
                  </div>
                </div>
              </div>
              <span className={isPopping && roundPlayer.roundScore > 0 ? 'score-animate' : ''} style={{ fontSize: '1.2rem', fontWeight: 'bold', color: roundPlayer.roundScore > 0 ? 'var(--color-correct)' : 'var(--text-muted)' }}>
                {roundPlayer.roundScore >= 0 ? '+' : ''}{roundPlayer.roundScore}
              </span>
            </div>
          );
        })}
      </div>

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
          <div style={{ color: 'var(--text-muted)', fontSize: '1.1rem', fontStyle: 'italic' }}>{t.waitingHost}</div>
        )}
      </div>
    </div>
  );
};

export default RoundResults;
