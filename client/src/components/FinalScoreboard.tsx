import React, { useEffect, useMemo, useRef, useState } from 'react';
import Avatar from 'boring-avatars';
import confetti from 'canvas-confetti';
import { Check, Copy, Crown, LogOut, Medal, Play, Share2, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { GameMode, Player, Room, TileColor } from '../types';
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

const colorToEmoji = (color: TileColor): string => {
  if (color === 'correct') return '🟩';
  if (color === 'present') return '🟨';
  return '⬛';
};

export const FinalScoreboard: React.FC<FinalScoreboardProps> = ({
  players,
  currentPlayerId,
  isHost,
  onPlayAgain,
  onLeaveRoom,
  language = 'TR',
  targetWords = [],
  gameMode = 'CLASSIC',
  isTeamPlay = false,
  teams,
  isDaily = false,
}) => {
  const t = translations[language] || translations.TR;
  const isTr = language === 'TR';
  const sortedPlayers = useMemo(() => scoreEntries(players, gameMode, teams, isTeamPlay, language), [players, gameMode, teams, isTeamPlay, language]);
  const [winner, second, third] = sortedPlayers;
  const hasCelebrated = useRef(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastStatusRef = useRef('');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [copyStatusMessage, setCopyStatusMessage] = useState('');

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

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

  const shareText = useMemo(() => {
    const currentPlayer = players.find(player => player.id === currentPlayerId);
    const rank = currentPlayer
      ? sortedPlayers.findIndex(entry => entry.memberIds.includes(currentPlayer.id)) + 1
      : 0;
    const scoreUnit = gameMode === 'WORD_RUSH' ? (isTr ? 'kelime' : 'words') : 'p';
    const modeLabel = MODE_LABELS[language][gameMode];
    const header = isDaily
      ? `CoWordle — ${isTr ? 'Günün Kelimesi' : 'Daily Word'}`
      : `CoWordle — ${modeLabel}`;

    const lines: string[] = [header];
    if (currentPlayer && !isDaily && rank > 0) {
      const rankEntry = sortedPlayers[rank - 1];
      const shownScore = rankEntry?.score ?? currentPlayer.score;
      const rankBadge = rank === 1 ? '🏆' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : '🎯';
      lines.push(
        isTr
          ? `${rankBadge} ${rank}. sıra · ${shownScore}${scoreUnit}`
          : `${rankBadge} Rank #${rank} · ${shownScore}${scoreUnit}`,
      );
    }

    if (sortedPlayers.length > 1 && !isDaily) {
      const medals = ['🥇', '🥈', '🥉'];
      const podiumLine = sortedPlayers
        .slice(0, 3)
        .map((entry, idx) => `${medals[idx]} ${entry.nickname} ${entry.score}${scoreUnit}`)
        .join(' · ');
      lines.push(podiumLine);
    }

    const summaries = currentPlayer?.roundSummaries?.filter(summary => summary.rows.length > 0) ?? [];
    if (summaries.length > 0) {
      const roundBlocks = summaries.map(summary => {
        const scoreStr = `${summary.solved ? summary.attempts : 'X'}/${summary.maxGuesses}`;
        const label = summaries.length === 1
          ? scoreStr
          : `${isTr ? 'Tur' : 'R'}${summary.round} (${scoreStr})`;
        const grid = summary.rows.map(row => row.map(colorToEmoji).join('')).join('\n');
        return `${label}\n${grid}`;
      });
      lines.push('', ...roundBlocks);
    } else if (currentPlayer?.matrix) {
      const playedRows = currentPlayer.matrix.filter(row => row.some(cell => cell !== 'empty'));
      if (playedRows.length > 0) {
        lines.push('', playedRows.map(row => row.map(colorToEmoji).join('')).join('\n'));
      }
    }

    lines.push('', window.location.origin);
    return lines.join('\n');
  }, [currentPlayerId, gameMode, isDaily, isTr, language, players, sortedPlayers]);

  const reportCopy = (ok: boolean) => {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    setCopyState(ok ? 'copied' : 'failed');
    let msg = ok
      ? (isTr ? 'Kopyalandı' : 'Copied')
      : (isTr ? 'Kopyalama başarısız' : 'Copy failed');
    if (msg === lastStatusRef.current) msg += '\u00A0';
    lastStatusRef.current = msg;
    setCopyStatusMessage(msg);
    if (ok) {
      toast.success(t.copiedToClipboard || (isTr ? 'Sonuç panoya kopyalandı!' : 'Result copied!'));
      trackShare('score');
    } else {
      toast.error(isTr ? 'Kopyalama başarısız oldu.' : 'Copy failed.');
    }
    copyTimerRef.current = setTimeout(() => {
      setCopyState('idle');
      setCopyStatusMessage('');
    }, 2000);
  };

  const copyShareText = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      reportCopy(true);
    } catch {
      reportCopy(false);
    }
  };

  const handleShare = () => {
    const siteUrl = window.location.origin;
    if (navigator.share) {
      void navigator.share({ title: 'CoWordle', text: shareText, url: siteUrl })
        .then(() => trackShare('score'))
        .catch(error => {
          if (error instanceof DOMException && error.name === 'AbortError') return;
          void copyShareText();
        });
      return;
    }
    void copyShareText();
  };

  const scoreUnit = gameMode === 'WORD_RUSH' ? (isTr ? ' kelime' : ' words') : 'p';

  const podiumPlayer = (podiumEntry: ScoreEntry, rank: 1 | 2 | 3) => {
    const isWinner = rank === 1;
    const height = rank === 1 ? 130 : rank === 2 ? 90 : 70;
    const medalColor = rank === 1 ? '#FACC15' : rank === 2 ? '#94A3B8' : '#B45309';
    return (
      <div style={{ flex: isWinner ? 1.2 : 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', zIndex: isWinner ? 2 : 1 }}>
        {isWinner && <Crown size={28} color="#FACC15" aria-hidden="true" style={{ filter: 'drop-shadow(0 0 8px rgba(250, 204, 21, 0.8))' }} />}
        <div style={{ position: 'relative' }}>
          <div style={isWinner ? { border: '3px solid #FACC15', borderRadius: '50%', padding: '2px' } : undefined}>
            <Avatar size={isWinner ? 54 : 44} name={podiumEntry.nickname} variant="beam" colors={getAvatarColors(podiumEntry.color)} />
          </div>
          <div style={{ position: 'absolute', bottom: -6, right: -6, backgroundColor: medalColor, borderRadius: '50%', width: isWinner ? 26 : 22, height: isWinner ? 26 : 22, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--bg-primary)' }}>
            {isWinner ? <Sparkles size={16} color="#000" aria-hidden="true" /> : <Medal size={14} color={rank === 2 ? '#000' : '#FFF'} aria-hidden="true" />}
          </div>
        </div>
        <span style={{ fontWeight: isWinner ? 800 : 700, fontSize: isWinner ? '1.05rem' : '0.9rem', color: podiumEntry.color, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {podiumEntry.nickname} {podiumEntry.memberIds.includes(currentPlayerId) && t.you}
        </span>
        <div style={{ width: '100%', height, backgroundColor: 'var(--bg-card)', border: `1px solid ${medalColor}`, borderBottom: 'none', borderRadius: '12px 12px 0 0', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '10px 4px', textAlign: 'center' }}>
          {isWinner && <div style={{ fontSize: '0.85rem', color: '#FACC15', fontWeight: 900 }}>👑 {t.champion}</div>}
          {!isWinner && <div style={{ fontSize: '0.9rem', color: medalColor, fontWeight: 'bold' }}>{rank}.</div>}
          <div style={{ fontSize: isWinner ? '1.35rem' : '1.1rem', fontWeight: 900, color: isWinner ? '#FACC15' : 'var(--text-primary)' }}>{podiumEntry.score}{scoreUnit}</div>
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
          <span>{index + 1}. {entry.nickname}{entry.detail && <small style={{ display: 'block' }}>{entry.detail}</small>}</span><strong>{entry.score} {gameMode === 'WORD_RUSH' ? (isTr ? 'kelime' : 'words') : t.points}</strong>
        </div>)}
      </div>

      {targetWords.length > 0 && (
        <div style={{ marginTop: '4px', width: '100%' }}>
          <h4 style={{ color: 'var(--text-muted)', margin: '0 0 12px', textAlign: 'center', fontSize: '0.95rem' }}>
            {isTr ? 'Oynanan Kelimeler' : 'Played Words'}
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

      <div className="glass-card" style={{ padding: '14px 16px', textAlign: 'left' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '10px' }}>
          <strong style={{ fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
            {isTr ? 'Paylaşım Özeti' : 'Share Summary'}
          </strong>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => { void copyShareText(); }}
              data-copied={copyState === 'copied' ? '' : undefined}
              data-failed={copyState === 'failed' ? '' : undefined}
              style={{ padding: '6px 12px', fontSize: '0.82rem', minBlockSize: '32px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              {copyState === 'copied' ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              <span>{copyState === 'copied' ? (isTr ? 'Kopyalandı' : 'Copied') : (isTr ? 'Kopyala' : 'Copy')}</span>
            </button>
            <span
              role="status"
              style={{
                fontSize: '0.78rem',
                color: copyState === 'failed' ? '#F87171' : 'var(--color-correct)',
                opacity: copyStatusMessage ? 1 : 0,
                transition: 'opacity 150ms ease',
              }}
            >
              {copyStatusMessage}
            </span>
          </div>
        </div>
        <pre
          id="match-share-preview"
          style={{
            margin: 0,
            padding: '10px 12px',
            borderRadius: '6px',
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            fontSize: '0.82rem',
            lineHeight: 1.45,
            whiteSpace: 'pre-wrap',
            fontFamily: "'JetBrains Mono', monospace",
            maxHeight: '190px',
            overflowY: 'auto',
          }}
        >
          {shareText}
        </pre>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%', marginTop: '4px' }}>
        {isHost && !isDaily ? (
          <button type="button" className="btn btn-primary" onClick={onPlayAgain} style={{ padding: '16px', fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
            <Play size={20} aria-hidden="true" /><span>{isTr ? 'Yeni Maç Başlat' : 'Play Again'}</span>
          </button>
        ) : !isDaily ? (
          <div style={{ padding: '14px', backgroundColor: 'var(--bg-tile-empty)', borderRadius: '4px', color: 'var(--text-muted)', textAlign: 'center' }}>{t.waitingHostNewMatch}</div>
        ) : null}
        <button type="button" className="btn btn-secondary" onClick={handleShare} style={{ padding: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
          <Share2 size={18} aria-hidden="true" /><span>{isTr ? 'Sonucu Paylaş' : 'Share Result'}</span>
        </button>
        <button type="button" className="btn btn-secondary" onClick={onLeaveRoom} style={{ padding: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
          <LogOut size={18} aria-hidden="true" /><span>{t.leaveMatch}</span>
        </button>
      </div>
    </div>
  );
};
