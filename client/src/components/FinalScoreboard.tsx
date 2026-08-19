import React, { useEffect } from 'react';
import Avatar from 'boring-avatars';
import { getAvatarColors } from '../utils/colors';
import { Trophy, Crown, Medal, Play, LogOut, Sparkles, Share2 } from 'lucide-react';
import { Player } from '../types';
import { translations, Language } from '../utils/translations';
import { playWinSound } from '../services/audio';
import confetti from 'canvas-confetti';
import toast from 'react-hot-toast';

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
  targetWords?: string[];
  isDaily?: boolean;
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
  teams,
  targetWords,
  isDaily = false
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
      // Eşitlik bozucu: Son kelimesini ilk bulan kazanır
      const timeDiff = (a.lastWordRushSolveTime || 0) - (b.lastWordRushSolveTime || 0);
      if (timeDiff !== 0) return timeDiff;
      
      const guessDiff = (a.wordRushTotalGuesses || 0) - (b.wordRushTotalGuesses || 0);
      return guessDiff;
    }
    return 0;
  });

  let sortedTeams: [string, any][] = [];
  if ((gameMode === 'RELAY_RACE' || isTeamPlay) && teams) {
    sortedTeams = Object.entries(teams)
      .filter(([_, teamData]: [string, any]) => teamData.players && teamData.players.length > 0)
      .sort((a: any, b: any) => b[1].score - a[1].score);
  }

  const getTeamName = (id: string) => {
    if (id === 'RED') return 'KIRMIZI TAKIM';
    if (id === 'BLUE') return 'MAVİ TAKIM';
    if (id === 'GREEN') return 'YEŞİL TAKIM';
    if (id === 'YELLOW') return 'SARI TAKIM';
    return 'TAKIM';
  };
  
  const getTeamColor = (id: string) => {
    if (id === 'RED') return '#EF4444';
    if (id === 'BLUE') return '#3B82F6';
    if (id === 'GREEN') return '#22C55E';
    if (id === 'YELLOW') return '#EAB308';
    return '#FFF';
  };

  const winnerTeam = sortedTeams[0];
  const secondTeam = sortedTeams[1];
  const isDraw = winnerTeam && secondTeam && winnerTeam[1].score === secondTeam[1].score;

  let maxWordsSeen = 0;
  if (gameMode === 'WORD_RUSH' || gameMode === 'SURVIVAL') {
    players.forEach(p => {
      if (p.currentWordIndex !== undefined && p.currentWordIndex + 1 > maxWordsSeen) {
        maxWordsSeen = p.currentWordIndex + 1;
      } else if (p.currentWordIndex === undefined && maxWordsSeen === 0) {
        maxWordsSeen = 1;
      }
    });
  } else {
    maxWordsSeen = targetWords?.length || 0;
  }
  const wordsToDisplay = targetWords ? targetWords.slice(0, maxWordsSeen) : [];

  const winner = sortedPlayers[0];
  const second = sortedPlayers[1];
  const third = sortedPlayers[2];

  const hasPlayedRef = React.useRef(false);

  useEffect(() => {
    if (hasPlayedRef.current) return;
    hasPlayedRef.current = true;

    let isWinner = false;
    
    if (isTeamPlay && teams) {
      const winningTeamId = sortedTeams[0]?.[0];
      if (winningTeamId && teams[winningTeamId]?.players.includes(currentPlayerId)) {
        isWinner = true;
      }
    } else {
      if (sortedPlayers[0]?.id === currentPlayerId) {
        isWinner = true;
      }
    }

    if (isWinner) {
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
    }
  }, [currentPlayerId, isTeamPlay, sortedPlayers, sortedTeams, teams]);

  const handleShare = () => {
    const me = players.find(p => p.id === currentPlayerId);
    if (!me) return;
    
    let rank = 1;
    if (isTeamPlay && teams) {
      const myTeam = Object.entries(teams).find(([_, data]: any) => data.players.includes(me.id));
      if (myTeam) {
        rank = sortedTeams.findIndex(([id]) => id === myTeam[0]) + 1;
      }
    } else {
      rank = sortedPlayers.findIndex(p => p.id === me.id) + 1;
    }

    const title = `Cowordle (${t[gameMode as keyof typeof t] || gameMode})\n`;
    const scoreStr = gameMode === 'SURVIVAL' 
      ? (!me.isEliminated ? '🏆 Hayatta Kaldım!' : `💀 Elendim.`)
      : `🏆 ${rank}. oldum! Puan: ${me.score || 0}`;

    const textToShare = title + scoreStr;

    if (navigator.share) {
      navigator.share({ title: 'Cowordle', text: textToShare }).catch(() => copyToClipboard(textToShare));
    } else {
      copyToClipboard(textToShare);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      toast.success(t.copiedToClipboard || 'Sonuç panoya kopyalandı!');
    }).catch(() => {
      toast.error('Kopyalama başarısız oldu.');
    });
  };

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
          borderRadius: '4px',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '64px', height: '64px', borderRadius: '50%', backgroundColor: 'var(--bg-card)', border: '2px solid #FACC15', marginBottom: '12px' }}>
          <Trophy size={36} color="#FACC15" />
        </div>
        
        {sortedTeams.length > 0 ? (
          <>
            <h2 style={{ fontSize: '1.8rem', color: '#FACC15', margin: '0 0 6px 0', fontWeight: 800 }}>
              {isDraw ? 'BERABERLİK!' : `${getTeamName(winnerTeam[0])} KAZANDI!`}
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', margin: '0 0 12px 0', display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
              {sortedTeams.map(([teamId, data]) => (
                <span key={teamId} style={{ color: getTeamColor(teamId), fontWeight: 'bold' }}>
                  {getTeamName(teamId).split(' ')[0]}: {data.score}
                </span>
              ))}
            </p>
          </>
        ) : (
          <>
            <h2 style={{ fontSize: '1.8rem', color: '#FACC15', margin: '0 0 6px 0', fontWeight: 800 }}>
              {isDaily ? (language === 'TR' ? 'Günün Kelimesi Sonuçları' : 'Daily Word Results') : gameMode === 'SURVIVAL' ? t.survivalScoreboardTitle : t.finalScoreboardTitle}
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', margin: '0 0 12px 0' }}>
              {isDaily ? (language === 'TR' ? 'Günün kelimesini kimler bulabildi?' : 'Who solved today\'s word?') : gameMode === 'SURVIVAL' ? t.survivalChampionDesc : t.championDesc}
            </p>
          </>
        )}

        {/* 5. Tur Hedef Kelime Gösterimi */}
        {solution && gameMode === 'CLASSIC' && (
          <div style={{ display: 'inline-block', backgroundColor: 'var(--bg-card)', padding: '6px 16px', borderRadius: '4px', border: '1px solid rgba(255, 255, 255, 0.1)', fontSize: '0.9rem' }}>
            <span style={{ color: 'var(--text-muted)' }}>{t.finalRoundSolution} </span>
            <strong style={{ color: 'var(--color-correct)', letterSpacing: '2px', fontSize: '1.05rem' }}>{solution}</strong>
          </div>
        )}
      </div>

      {/* Şampiyonluk Podyumu (Top 3) */}
      {sortedTeams.length > 0 ? (
        <div 
          className="glass-card" 
          style={{ 
            padding: '24px 16px 20px 16px', 
            borderRadius: '4px',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'flex-end',
            gap: '12px',
            minHeight: '210px'
          }}
        >
          {/* 2. Sıra (Gümüş) */}
          {sortedTeams[1] && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
              <div style={{ position: 'relative' }}>
                <div style={{ width: '44px', height: '44px', borderRadius: '50%', backgroundColor: getTeamColor(sortedTeams[1][0]), display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 'bold' }}>2.</div>
                <div style={{ position: 'absolute', bottom: -6, right: -6, backgroundColor: '#94A3B8', borderRadius: '50%', width: '22px', height: '22px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--bg-primary)' }}>
                  <Medal size={14} color="#000" />
                </div>
              </div>
              <span style={{ fontWeight: 700, fontSize: '0.95rem', color: getTeamColor(sortedTeams[1][0]), maxWidth: '90px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {getTeamName(sortedTeams[1][0])}
              </span>
              <div style={{ width: '100%', backgroundColor: 'var(--bg-card)', border: '1px solid rgba(148, 163, 184, 0.3)', borderRadius: '12px 12px 6px 6px', padding: '12px 4px', textAlign: 'center' }}>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>{sortedTeams[1][1].score || 0}p</div>
              </div>
            </div>
          )}

          {/* 1. Sıra (Şampiyon - Altın) */}
          {sortedTeams[0] && (
            <div style={{ flex: 1.2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', zIndex: 2 }}>
              <Crown size={28} color="#FACC15" style={{ filter: 'drop-shadow(0 0 8px rgba(250, 204, 21, 0.8))' }} />
              <div style={{ position: 'relative' }}>
                <div style={{ border: '3px solid #FACC15', borderRadius: '50%', padding: '2px', boxShadow: 'none', }}>
                  <div style={{ width: '54px', height: '54px', borderRadius: '50%', backgroundColor: getTeamColor(sortedTeams[0][0]), display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 'bold', fontSize: '1.2rem' }}>1.</div>
                </div>
                <div style={{ position: 'absolute', bottom: -6, right: -6, backgroundColor: '#FACC15', borderRadius: '50%', width: '26px', height: '26px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--bg-primary)' }}>
                  <Sparkles size={16} color="#000" />
                </div>
              </div>
              <span style={{ fontWeight: 800, fontSize: '1.1rem', color: getTeamColor(sortedTeams[0][0]), maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {getTeamName(sortedTeams[0][0])}
              </span>
              <div style={{ width: '100%', backgroundColor: 'var(--bg-card)', border: '1px solid #FACC15', borderRadius: '14px 14px 8px 8px', padding: '16px 6px', textAlign: 'center', boxShadow: 'none', }}>
                <div style={{ fontSize: '0.85rem', color: '#FACC15', fontWeight: 900, letterSpacing: '1px' }}>👑 {t.champion}</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#FACC15' }}>{sortedTeams[0][1].score || 0}p</div>
              </div>
            </div>
          )}

          {/* 3. Sıra (Bronz) */}
          {sortedTeams[2] && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
              <div style={{ position: 'relative' }}>
                <div style={{ width: '44px', height: '44px', borderRadius: '50%', backgroundColor: getTeamColor(sortedTeams[2][0]), display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 'bold' }}>3.</div>
                <div style={{ position: 'absolute', bottom: -6, right: -6, backgroundColor: '#B45309', borderRadius: '50%', width: '22px', height: '22px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--bg-primary)' }}>
                  <Medal size={14} color="#FFF" />
                </div>
              </div>
              <span style={{ fontWeight: 700, fontSize: '0.95rem', color: getTeamColor(sortedTeams[2][0]), maxWidth: '90px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {getTeamName(sortedTeams[2][0])}
              </span>
              <div style={{ width: '100%', backgroundColor: 'var(--bg-card)', border: '1px solid rgba(180, 83, 9, 0.3)', borderRadius: '12px 12px 6px 6px', padding: '10px 4px', textAlign: 'center' }}>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>{sortedTeams[2][1].score || 0}p</div>
              </div>
            </div>
          )}
        </div>
      ) : sortedPlayers.length > 0 && (
        <div 
          className="glass-card" 
          style={{ 
            padding: '24px 16px 20px 16px', 
            borderRadius: '4px',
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
              <div style={{ width: '100%', backgroundColor: 'var(--bg-card)', border: '1px solid rgba(148, 163, 184, 0.3)', borderRadius: '12px 12px 6px 6px', padding: '12px 4px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.9rem', color: '#94A3B8', fontWeight: 'bold' }}>2.</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  {isDaily ? (second.hasSolved ? '✓' : '✗') : gameMode === 'SURVIVAL' ? (second.survivalTotalTime ? `${second.survivalTotalTime} sn` : t.eliminated) : `${second.score || 0}p`}
                </div>
              </div>
            </div>
          )}

          {/* 1. Sıra (Şampiyon - Altın) */}
          {winner && (
            <div style={{ flex: 1.2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', zIndex: 2 }}>
              <Crown size={28} color="#FACC15" style={{ filter: 'drop-shadow(0 0 8px rgba(250, 204, 21, 0.8))' }} />
              <div style={{ position: 'relative' }}>
                <div style={{ border: '3px solid #FACC15', borderRadius: '50%', padding: '2px', boxShadow: 'none', }}>
                  <Avatar size={54} name={winner.nickname} variant="beam" colors={getAvatarColors(winner.color)} />
                </div>
                <div style={{ position: 'absolute', bottom: -6, right: -6, backgroundColor: '#FACC15', borderRadius: '50%', width: '26px', height: '26px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--bg-primary)' }}>
                  <Sparkles size={16} color="#000" />
                </div>
              </div>
              <span style={{ fontWeight: 800, fontSize: '1.1rem', color: winner.color, maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {winner.nickname} {winner.id === currentPlayerId && t.you}
              </span>
              <div style={{ width: '100%', backgroundColor: 'var(--bg-card)', border: '1px solid #FACC15', borderRadius: '14px 14px 8px 8px', padding: '16px 6px', textAlign: 'center', boxShadow: 'none', }}>
                <div style={{ fontSize: '0.85rem', color: '#FACC15', fontWeight: 900, letterSpacing: '1px' }}>👑 {t.champion}</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#FACC15' }}>
                  {isDaily ? (winner.hasSolved ? '✓' : '✗') : gameMode === 'SURVIVAL' ? (!winner.isEliminated ? t.alive : `${winner.survivalTotalTime || 0} sn`) : `${winner.score || 0}p`}
                </div>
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
              <div style={{ width: '100%', backgroundColor: 'var(--bg-card)', border: '1px solid rgba(180, 83, 9, 0.3)', borderRadius: '12px 12px 6px 6px', padding: '10px 4px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.9rem', color: '#D97706', fontWeight: 'bold' }}>3.</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  {isDaily ? (third.hasSolved ? '✓' : '✗') : gameMode === 'SURVIVAL' ? (third.survivalTotalTime ? `${third.survivalTotalTime} sn` : t.eliminated) : `${third.score || 0}p`}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {wordsToDisplay.length > 0 && (
        <div style={{ marginTop: '16px', width: '100%', marginBottom: '8px' }}>
          <h4 style={{ color: 'var(--text-muted)', margin: '0 0 12px 0', textAlign: 'center', fontSize: '0.95rem' }}>Oynanan Kelimeler</h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
            {wordsToDisplay.map((word, idx) => (
              <span key={idx} style={{ padding: '6px 12px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                <span style={{ color: 'var(--text-muted)', marginRight: '6px', fontSize: '0.8rem' }}>{idx + 1}.</span>
                {word}
              </span>
            ))}
          </div>
        </div>
      )}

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
              borderRadius: '4px',
              boxShadow: 'none',
            }}
          >
            <Play size={20} />
            <span>{t.playAgain}</span>
          </button>
        ) : (
          <div style={{ padding: '14px', backgroundColor: 'var(--bg-tile-empty)', borderRadius: '4px', color: 'var(--text-muted)', textAlign: 'center', fontSize: '0.95rem' }}>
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
            borderRadius: '4px',
          }}
        >
          <LogOut size={18} />
          <span>{t.leaveMatch}</span>
        </button>

        <button
          className="btn btn-secondary"
          onClick={handleShare}
          style={{
            padding: '14px',
            fontSize: '1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            borderRadius: '4px',
          }}
        >
          <Share2 size={18} />
          <span>Paylaş</span>
        </button>
      </div>

    </div>
  );
};
