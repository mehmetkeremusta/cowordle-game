import React, { useEffect, useMemo, useRef } from 'react';
import Avatar from 'boring-avatars';
import confetti from 'canvas-confetti';
import { Crown, LogOut, Medal, Play, Share2, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { GameMode, Player, Room } from '../types';
import { playWinSound } from '../services/audio';
import { trackShare } from '../services/analytics';
import { getAvatarColors } from '../utils/colors';
import { Language, translations } from '../utils/translations';

import { ScoreEntry, scoreEntries, MODE_LABELS } from '../utils/gameModes';

interface FinalScoreboardProps {
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onPlayAgain: () => void;
  onLeaveRoom: () => void;
  language?: Language;
  targetWords?: string[];
  gameMode?: GameMode;
  isTeamPlay?: boolean;
  teams?: Room['teams'];
  isDaily?: boolean;
}

export const FinalScoreboard: React.FC<FinalScoreboardProps> = ({
  players,
  currentPlayerId,
  isHost,
  onPlayAgain,
  onLeaveRoom,
  language = 'TR',
  targetWords = [],
  gameMode = 'CLASSIC', isTeamPlay = false, teams, isDaily = false,
}) => {
  const t = translations[language] || translations.TR;
  const sortedPlayers = useMemo(() => scoreEntries(players, gameMode, teams, isTeamPlay, language), [players, gameMode, teams, isTeamPlay, language]);
  const [winner, second, third] = sortedPlayers;
  const hasCelebrated = useRef(false);

  useEffect(() => {
    if (hasCelebrated.current || !winner?.memberIds.includes(currentPlayerId)) return;
    hasCelebrated.current = true;
    playWinSound();
    const end = Date.now() + 2500;
    const colors = ['#FACC15', '#60A5FA', '#34D399', '#F43F5E', '#A78BFA'];
    const frame = () => {
      confetti({ particleCount: 4, angle: 60, spread: 55, origin: { x: 0 }, colors });
      confetti({ particleCount: 4, angle: 120, spread: 55, origin: { x: 1 }, colors });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  }, [currentPlayerId, winner?.id]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      toast.success(t.copiedToClipboard || 'Sonuç panoya kopyalandı!');
      trackShare('score');
    }).catch(() => toast.error(language === 'TR' ? 'Kopyalama başarısız oldu.' : 'Copy failed.'));
  };

  const handleShare = () => {
    const currentPlayer = players.find(player => player.id === currentPlayerId);
    if (!currentPlayer) return;
    const rank = sortedPlayers.findIndex(player => player.memberIds.includes(currentPlayer.id)) + 1;
    const siteUrl = window.location.origin;
    const text = language === 'TR'
      ? `COWORDLE ${MODE_LABELS[language][gameMode]}\nSıralamam: ${rank}.\nSkor: ${currentPlayer.score}p\n${siteUrl}`
      : `COWORDLE ${MODE_LABELS[language][gameMode]}\nMy rank: ${rank}.\nScore: ${currentPlayer.score}p\n${siteUrl}`;

    if (navigator.share) {
      void navigator.share({ title: 'CoWordle', text, url: siteUrl })
        .then(() => trackShare('score'))
        .catch(error => {
          if (error instanceof DOMException && error.name === 'AbortError') return;
          copyToClipboard(text);
        });
      return;
    }
    copyToClipboard(text);
  };

  const podiumPlayer = (podiumEntry: ScoreEntry, rank: 1 | 2 | 3) => {
    const isWinner = rank === 1;
    const height = rank === 1 ? 130 : rank === 2 ? 90 : 70;
    const medalColor = rank === 1 ? '#FACC15' : rank === 2 ? '#94A3B8' : '#B45309';
    return (
      <div style={{ flex: isWinner ? 1.2 : 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', zIndex: isWinner ? 2 : 1 }}>
        {isWinner && <Crown size={28} color="#FACC15" style={{ filter: 'drop-shadow(0 0 8px rgba(250, 204, 21, 0.8))' }} />}
        <div style={{ position: 'relative' }}>
          <div style={isWinner ? { border: '3px solid #FACC15', borderRadius: '50%', padding: '2px' } : undefined}>
            <Avatar size={isWinner ? 54 : 44} name={podiumEntry.nickname} variant="beam" colors={getAvatarColors(podiumEntry.color)} />
          </div>
          <div style={{ position: 'absolute', bottom: -6, right: -6, backgroundColor: medalColor, borderRadius: '50%', width: isWinner ? 26 : 22, height: isWinner ? 26 : 22, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--bg-primary)' }}>
            {isWinner ? <Sparkles size={16} color="#000" /> : <Medal size={14} color={rank === 2 ? '#000' : '#FFF'} />}
          </div>
        </div>
        <span style={{ fontWeight: isWinner ? 800 : 700, fontSize: isWinner ? '1.1rem' : '0.95rem', color: podiumEntry.color, maxWidth: isWinner ? 120 : 90, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {podiumEntry.nickname} {podiumEntry.memberIds.includes(currentPlayerId) && t.you}
        </span>
        <div style={{ width: '100%', height, backgroundColor: 'var(--bg-card)', border: `1px solid ${medalColor}`, borderBottom: 'none', borderRadius: '12px 12px 0 0', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '10px 4px', textAlign: 'center' }}>
          {isWinner && <div style={{ fontSize: '0.85rem', color: '#FACC15', fontWeight: 900 }}>👑 {t.champion}</div>}
          {!isWinner && <div style={{ fontSize: '0.9rem', color: medalColor, fontWeight: 'bold' }}>{rank}.</div>}
          <div style={{ fontSize: isWinner ? '1.4rem' : '1.15rem', fontWeight: 900, color: isWinner ? '#FACC15' : 'var(--text-primary)' }}>{podiumEntry.score}p</div>
        </div>
      </div>
    );
  };

  return (
    <div className="final-scoreboard-container" style={{ width: '100%', maxWidth: '620px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px', animation: 'fadeIn 0.5s ease-out' }}>
      {winner && (
        <div className="glass-card" style={{ padding: '24px 16px 0', borderRadius: '4px', display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: '2px', minHeight: '260px' }}>
          {second && podiumPlayer(second, 2)}
          {podiumPlayer(winner, 1)}
          {third && podiumPlayer(third, 3)}
        </div>
      )}

      <div className="glass-card" style={{ padding: 16 }}>
        {sortedPlayers.map((entry, index) => <div key={entry.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: 10 }}>
          <span>{index + 1}. {entry.nickname}{entry.detail && <small style={{ display: 'block' }}>{entry.detail}</small>}</span><strong>{entry.score} {gameMode === 'WORD_RUSH' ? (language === 'TR' ? 'kelime' : 'words') : t.points}</strong>
        </div>)}
      </div>
      {targetWords.length > 0 && (
        <div style={{ marginTop: '16px', width: '100%', marginBottom: '8px' }}>
          <h4 style={{ color: 'var(--text-muted)', margin: '0 0 12px', textAlign: 'center', fontSize: '0.95rem' }}>
            {language === 'TR' ? 'Oynanan Kelimeler' : 'Played Words'}
          </h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
            {targetWords.map((word, index) => (
              <span key={`${word}-${index}`} style={{ padding: '6px 12px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.9rem', fontWeight: 600 }}>
                <span style={{ color: 'var(--text-muted)', marginRight: '6px', fontSize: '0.8rem' }}>{index + 1}.</span>{word}
              </span>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%', marginTop: '4px' }}>
        {isHost && !isDaily ? (
          <button className="btn btn-primary" onClick={onPlayAgain} style={{ padding: '16px', fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
            <Play size={20} /><span>{t.playAgain}</span>
          </button>
        ) : (
          <div style={{ padding: '14px', backgroundColor: 'var(--bg-tile-empty)', borderRadius: '4px', color: 'var(--text-muted)', textAlign: 'center' }}>{t.waitingHostNewMatch}</div>
        )}
        <button className="btn btn-secondary" onClick={onLeaveRoom} style={{ padding: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
          <LogOut size={18} /><span>{t.leaveMatch}</span>
        </button>
        <button className="btn btn-secondary" onClick={handleShare} style={{ padding: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
          <Share2 size={18} /><span>{language === 'TR' ? 'Paylaş' : 'Share'}</span>
        </button>
      </div>
    </div>
  );
};
