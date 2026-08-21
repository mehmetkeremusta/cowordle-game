import React, { useEffect, useState, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { socket } from '../services/socket';
import { Board } from './Board';
import { Keyboard } from './Keyboard';
import { MiniBoard } from './MiniBoard';
import Leaderboard from './Leaderboard';
import RoundResults from './RoundResults';
import { FinalScoreboard } from './FinalScoreboard';
import { LogOut, Timer, Flame, Play } from 'lucide-react';
import { playPopSound, playShakeSound, playWinSound, playFlipSound, playTickSound } from '../services/audio';
import { Player, Room, TileColor } from '../types';
import { translations, Language } from '../utils/translations';
import toast from 'react-hot-toast';

interface MultiplayerGameProps {
  room: Room;
  player: Player;
  onLeaveRoom: () => void;
}


const WORD_LENGTH = 5;

export const MultiplayerGame: React.FC<MultiplayerGameProps> = ({ room: initialRoom, player, onLeaveRoom }) => {
  const [room, setRoom] = useState(initialRoom);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [guessesColors, setGuessesColors] = useState<TileColor[][]>([]);
  const [currentGuess, setCurrentGuess] = useState<string[]>(Array(WORD_LENGTH).fill(''));
  const [activeTileIndex, setActiveTileIndex] = useState(0);
  const [invalidRow, setInvalidRow] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [revealedWord, setRevealedWord] = useState<string>('');
  const [awardedPlayers, setAwardedPlayers] = useState<Set<string>>(new Set());
  const [nextRoundTime, setNextRoundTime] = useState<number | null>(null);
  const [reactions, setReactions] = useState<{ [playerId: string]: { emoji: string; id: string } }>({});
  const [showScores, setShowScores] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  

  const uiLanguage = (localStorage.getItem('wordle_language') as Language) || 'TR';
  const effectiveLang = room.language || uiLanguage;
  const t = translations[uiLanguage] || translations['TR'];

  // Prop güncellenirse state'e yansıt
  useEffect(() => {
    if (initialRoom) {
      setRoom(initialRoom);
      if (initialRoom.targetWord) {
        setRevealedWord(initialRoom.targetWord);
      }
    }
  }, [initialRoom]);

  // Socket event dinleyicileri
  useEffect(() => {
    const onRoomUpdated = (updatedRoom: Room) => {
      setRoom(updatedRoom);
      if (updatedRoom.targetWord) {
        setRevealedWord(updatedRoom.targetWord);
      }
    };

    const onTimeTick = (data: { timeRemaining: number }) => {
      setRoom(prev => ({ ...prev, timeRemaining: data.timeRemaining }));
      if (data.timeRemaining <= 15 && data.timeRemaining > 0) {
        playTickSound();
      }
    };

    const onRoundEnded = (data: { targetWord: string; room: Room; nextRoundStartTime?: number }) => {
      setRevealedWord(data.targetWord);
      setRoom(data.room);
      if (data.nextRoundStartTime) {
        setNextRoundTime(data.nextRoundStartTime);
      }
      setShowScores(true);
      setTimeout(() => {
        setShowScores(false);
      }, 4000);
    };

    const onGameStarted = () => {
      setGuesses([]);
      setGuessesColors([]);
      setCurrentGuess(Array(WORD_LENGTH).fill(''));
      setActiveTileIndex(0);
      setInvalidRow(null);
      setRevealedWord('');
      setAwardedPlayers(new Set());
      setNextRoundTime(null);
      setReactions({});

    };

    const onRoomReaction = (data: { playerId: string; emoji: string }) => {
      const reactionId = Math.random().toString(36).substring(7);
      setReactions(prev => ({ ...prev, [data.playerId]: { emoji: data.emoji, id: reactionId } }));
      setTimeout(() => {
        setReactions(prev => {
          if (prev[data.playerId]?.id === reactionId) {
            const newReactions = { ...prev };
            delete newReactions[data.playerId];
            return newReactions;
          }
          return prev;
        });
      }, 2000);
    };

    socket.on('room_updated', onRoomUpdated);
    socket.on('time_tick', onTimeTick);
    socket.on('round_ended', onRoundEnded);
    socket.on('game_started', onGameStarted);
    socket.on('room_reaction', onRoomReaction);

    return () => {
      socket.off('room_updated', onRoomUpdated);
      socket.off('time_tick', onTimeTick);
      socket.off('round_ended', onRoundEnded);
      socket.off('game_started', onGameStarted);
      socket.off('room_reaction', onRoomReaction);
    };
  }, []);

  // Yerel zamanlayıcı (Ağ gecikmelerinde sayacın donmasını engeller)
  useEffect(() => {
    if (room?.status !== 'PLAYING') {
      return;
    }

    const interval = setInterval(() => {
      setRoom(prev => {
        if (!prev || prev.status !== 'PLAYING') return prev;
        return prev.timeRemaining > 0 ? { ...prev, timeRemaining: prev.timeRemaining - 1 } : prev;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [room?.status]);

  const myPlayer = room?.players?.[player.id];
  const hasSolved = myPlayer?.hasSolved;

  useEffect(() => {
    if (hasSolved) {
      confetti({
        particleCount: 75,
        spread: 80,
        origin: { y: 0.6 },
        colors: [myPlayer?.color || '#22C55E', '#FFFFFF', '#F59E0B']
      });
    }
  }, [hasSolved, myPlayer?.color]);

  // Yeniden bağlanma sonrasında sunucudaki doğrulanmış tahminleri yerel tahtaya yansıt.
  useEffect(() => {
    if (room?.status !== 'PLAYING' || !myPlayer) return;
    if (myPlayer.guessedWords) {
      const serverGuesses = myPlayer.guessedWords.filter(Boolean);
      if (JSON.stringify(serverGuesses) !== JSON.stringify(guesses)) {
        setGuesses(serverGuesses);
        const serverColors = myPlayer.matrix.slice(0, serverGuesses.length);
        setGuessesColors(serverColors);
      }
    }
  }, [room, myPlayer, guesses.length]);

  const handleLeave = () => {
    socket.emit('leave_room', room.id);
    onLeaveRoom();
  };

  const handleStartGame = () => {
    socket.emit('start_game', room.id, (res: { success: boolean; error?: string }) => {
      if (!res.success && res.error) {
        toast.error(res.error);
      }
    });
  };

  // Harf veya Tuş Girişi
  const handleKeyPress = useCallback((key: string) => {
    if (room.status !== 'PLAYING') return;

    const currentPl = room.players[player.id];
    const maxGuesses = room.maxGuesses || 6;
    if (currentPl?.isSpectator || currentPl?.hasSolved || currentPl?.attemptsCount >= maxGuesses) {
      return;
    }

    if (key === 'Enter') {
      if (isSubmitting) return;

      if (currentGuess.some(char => char === '')) {
        playShakeSound();
        setInvalidRow(guesses.length);
        setTimeout(() => {
          setInvalidRow(null);
        }, 1000);
        return;
      }

      const guessString = currentGuess.join('');
      setIsSubmitting(true);

      // Anti-Cheat: Tahmini sunucuya gönder ve renklendirmeyi al
      socket.emit('submit_guess', {
        roomId: room.id,
        playerId: player.id,
        guessWord: guessString,
        rowIndex: guesses.length
      }, (res: { success: boolean; colors?: TileColor[]; isSolved?: boolean; error?: string }) => {
        setIsSubmitting(false);

        if (!res || !res.success) {
          playShakeSound();
          setInvalidRow(guesses.length);
          if (res?.error) {
            setErrorMessage(res.error);
          }
          setTimeout(() => {
            setInvalidRow(null);
            setErrorMessage(null);
          }, 2000);
          return;
        }

        // Sunucu onayladı: Renkleri uygula ve animasyonu oynat
        const returnedColors = res.colors || Array(5).fill('absent');
        for (let i = 0; i < WORD_LENGTH; i++) {
          setTimeout(playFlipSound, i * 100);
        }

        if (res.isSolved) {
          playWinSound();
        }

        setGuesses(prev => [...prev, guessString]);
        setGuessesColors(prev => [...prev, returnedColors]);
        setCurrentGuess(Array(WORD_LENGTH).fill(''));
        setActiveTileIndex(0);
      });

    } else if (key === 'ArrowLeft') {
      setActiveTileIndex(prev => Math.max(0, prev - 1));
    } else if (key === 'ArrowRight') {
      setActiveTileIndex(prev => Math.min(WORD_LENGTH - 1, prev + 1));
    } else if (key === 'Backspace') {
      setCurrentGuess(prev => {
        const newGuess = [...prev];
        if (newGuess[activeTileIndex] !== '') {
          newGuess[activeTileIndex] = '';
          return newGuess;
        } else if (activeTileIndex > 0) {
          newGuess[activeTileIndex - 1] = '';
          setActiveTileIndex(activeTileIndex - 1);
          return newGuess;
        }
        return newGuess;
      });
    } else {
      const char = room.language === 'TR'
        ? key.toLocaleUpperCase('tr-TR')
        : key.toUpperCase();

      const regex = room.language === 'TR' ? /^[A-ZÇĞIİÖŞÜ]$/ : /^[A-Z]$/;

      if (regex.test(char)) {
        setCurrentGuess(prev => {
          const newGuess = [...prev];
          newGuess[activeTileIndex] = char;
          
          let nextIndex = activeTileIndex;
          for (let i = 1; i < WORD_LENGTH; i++) {
            const checkIndex = (activeTileIndex + i) % WORD_LENGTH;
            if (newGuess[checkIndex] === '') {
              nextIndex = checkIndex;
              break;
            }
          }
          if (nextIndex !== activeTileIndex || newGuess.includes('')) {
             setActiveTileIndex(nextIndex);
          } else {
             setActiveTileIndex(Math.min(WORD_LENGTH - 1, activeTileIndex + 1));
          }

          return newGuess;
        });
        playPopSound();
      }
    }
  }, [room, player.id, currentGuess, guesses.length, isSubmitting, activeTileIndex]);

  // Global fiziksel klavye dinleyicisi
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      handleKeyPress(e.key);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyPress]);

  // Renk hesaplayıcı (Local Board / Keyboard için)
  const evaluateGuessForBoard = (guess: string, _solution: string): TileColor[] => {
    const index = guesses.indexOf(guess);
    if (index !== -1 && guessesColors[index]) {
      return guessesColors[index];
    }
    return Array(WORD_LENGTH).fill('empty');
  };

  const opponents = Object.values(room.players || {}).filter(opponent => opponent.id !== player.id);
  const currentPlayer = room.players ? room.players[player.id] : null;
  const roundDuration = room.roundDuration || 90;
  const timeRemaining = room.timeRemaining !== undefined ? room.timeRemaining : roundDuration;
  const isTimeCritical = timeRemaining <= 15;

  return (
    <div className="game-layout" style={{ display: 'flex', gap: '32px', width: '100%', maxWidth: '1200px', margin: '0 auto', flexWrap: 'wrap', justifyContent: 'center' }}>
      
      {/* Sol Panel: Liderlik Tablosu */}
      <div className="panel-left" style={{ flex: '1', minWidth: '220px', maxWidth: '300px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Leaderboard 
          players={Object.values(room.players || {})} 
          roomStatus={room.status} 
          awardedPlayers={awardedPlayers}
          language={effectiveLang}
        />
      </div>

      {/* Merkez Panel: Canlı Oyun Tahtası veya Tur Sonuçları */}
      <div className="panel-center" style={{ flex: '1', minWidth: '320px', maxWidth: '520px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' }}>
        
        {/* Üst Bilgi Barı: Oyuncu, Tur & 90s Canlı Zamanlayıcı */}
        <div className="game-header" style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          width: '100%', 
          alignItems: 'center',
          backgroundColor: 'var(--bg-card-hover)',
          border: '1px solid var(--border-color)',
          borderRadius: '4px',
          padding: '12px 18px'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h2 style={{ fontSize: '1.25rem', color: currentPlayer?.color || 'var(--text-primary)', margin: 0, fontWeight: 700 }}>
                {currentPlayer?.nickname || player.nickname}
              </h2>
              {currentPlayer?.isHost && (
                <span style={{ fontSize: '0.7rem', backgroundColor: 'var(--bg-card)', color: 'var(--color-present)', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold', border: '1px solid var(--border-card)' }}>
                  HOST
                </span>
              )}
            </div>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
              <span>{t.roomPrefix} {room.id} ({effectiveLang})</span>
              <span>•</span>
              {!room.isDaily && <span>{t.round}: {room.currentRound}/5</span>}
              {room.isDaily && <span>{uiLanguage === 'TR' ? 'Günün Kelimesi' : 'Daily Word'}</span>}
            </span>
          </div>

          {/* Sunucu zamanıyla senkron canlı sayaç. */}
          {room.status === 'PLAYING' && !room.isDaily && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '4px',
              backgroundColor: 'var(--bg-card)',
              border: isTimeCritical ? '1px solid #F43F5E' : '1px solid #10B981',
              color: isTimeCritical ? '#F43F5E' : '#10B981',
              fontWeight: 'bold',
              fontSize: '1.1rem',
              animation: isTimeCritical ? 'pulse 1s infinite' : 'none'
            }}>
              <Timer size={18} />
              <span>{timeRemaining}s</span>
            </div>
          )}

          <button className="btn btn-secondary" onClick={handleLeave} style={{ padding: '8px 12px', fontSize: '0.9rem' }}>
            <LogOut size={16} /> {t.leave}
          </button>
        </div>

        {/* Eğer Oyun Lobi durumundaysa Başlat Butonu veya Bekleme Mesajı */}
        {room.status === 'LOBBY' && (
          <div style={{
            width: '100%',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid rgba(59, 130, 246, 0.3)',
            borderRadius: '4px',
            padding: '16px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            alignItems: 'center'
          }}>
            <p style={{ margin: 0, color: 'var(--text-primary)', fontWeight: 600 }}>
              {currentPlayer?.isHost 
                ? t.hostReadyPrompt 
                : t.guestWaitingPrompt}
            </p>
            {currentPlayer?.isHost && (
              <button 
                className="btn btn-primary" 
                onClick={handleStartGame}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '12px 24px', fontSize: '1rem' }}
              >
                <Play size={18} /> {t.startGameRound1}
              </button>
            )}
          </div>
        )}

        {/* Oyun Sonu (5 Tur Tamamlandı: GAME_OVER) -> FinalScoreboard / Ara Tur Sonu -> RoundResults */}
        {room.status === 'GAME_OVER' ? (
          <FinalScoreboard
            players={Object.values(room.players || {})}
            currentPlayerId={player.id}
            isHost={!!currentPlayer?.isHost}
            onPlayAgain={handleStartGame}
            onLeaveRoom={handleLeave}
            language={effectiveLang}
            targetWords={room.targetWords}
          />
        ) : room.status === 'ROUND_END' ? (
          <div style={{ width: '100%' }}>
            <RoundResults 
              players={Object.values(room.players)}
              solution={revealedWord || room.targetWord || 'KALEM'}
              onPlayerAwarded={(playerId) => setAwardedPlayers(prev => new Set(prev).add(playerId))}
              nextRoundTime={nextRoundTime}
              currentPlayerId={player.id}
            />
          </div>
        ) : (
          <>
            {errorMessage && (
              <div style={{
                position: 'absolute',
                top: '80px',
                left: '50%',
                transform: 'translateX(-50%)',
                backgroundColor: 'var(--color-absent)',
                color: '#fff',
                padding: '12px 24px',
                borderRadius: '4px',
                fontWeight: 'bold',
                zIndex: 1000,
                boxShadow: 'none',
                animation: 'fadeIn 0.2s ease-out',
                pointerEvents: 'none'
              }}>
                {errorMessage}
              </div>
            )}
            
            <div style={{ position: 'relative' }}>
              <Board
                guesses={guesses}
                currentGuess={currentGuess}
                solution={revealedWord || ''}
                invalidRow={invalidRow}
                evaluateGuess={evaluateGuessForBoard}
                maxGuesses={room.maxGuesses || 6}
                wordLength={WORD_LENGTH}
                activeTileIndex={activeTileIndex}
                onTileClick={setActiveTileIndex}
              />
              {reactions[player.id] && (
                <div key={reactions[player.id].id} style={{
                  position: 'absolute',
                  top: '20px',
                  right: '-30px',
                  fontSize: '3rem',
                  animation: 'floatUpAndFade 2s forwards',
                  zIndex: 20,
                  pointerEvents: 'none'
                }}>
                  {reactions[player.id].emoji}
                </div>
              )}
            </div>

            <div style={{ marginTop: '12px', width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              {/* Emoji Picker */}
              <div style={{ 
                display: 'flex', 
                gap: '8px', 
                marginBottom: '12px',
                backgroundColor: 'var(--bg-card-hover)',
                padding: '6px 12px',
                borderRadius: '4px',
                flexWrap: 'wrap',
                justifyContent: 'center'
              }}>
                {['👏', '🔥', '😮', '😂', '💚', '🎉'].map(emoji => (
                  <button
                    key={emoji}
                    onClick={() => socket.emit('send_reaction', { roomId: room.id, emoji })}
                    style={{
                      background: 'none',
                      border: 'none',
                      fontSize: '1.4rem',
                      cursor: 'pointer',
                      transition: 'transform 0.1s',
                      padding: '4px'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.2)'}
                    onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                  >
                    {emoji}
                  </button>
                ))}
              </div>

              {currentPlayer?.isSpectator ? (
                <div style={{ textAlign: 'center', padding: '24px', backgroundColor: 'var(--bg-card)', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
                  <h3 style={{ margin: 0, color: 'var(--color-primary)' }}>İzleyici Modu</h3>
                  <p style={{ margin: '8px 0 0 0', color: 'var(--text-muted)' }}>Mevcut maç bitene kadar diğer oyuncuları izliyorsunuz. Yeni maç başladığında oyuna katılacaksınız.</p>
                </div>
              ) : (
                <Keyboard
                  onKeyPress={handleKeyPress}
                  guesses={guesses}
                  solution={revealedWord || ''}
                  evaluateGuess={evaluateGuessForBoard}
                  language={effectiveLang}
                />
              )}
            </div>
          </>
        )}
      </div>
      
      {/* Sağ Panel: rakiplerin harfleri gizlenmiş canlı matrisleri. */}
      {room.status !== 'GAME_OVER' && (
        <div 
          className={`panel-right ${opponents.length === 0 ? 'panel-empty' : ''}`}
          style={{ 
            flex: '1', 
            minWidth: '220px', 
            maxWidth: window.innerWidth < 768 ? '100%' : '300px', 
            display: 'flex', 
            flexDirection: 'column', 
            gap: '16px' 
          }}
        >
          {opponents.length > 0 && (
          <>
            <h3 style={{ 
              borderBottom: '1px solid var(--border-color)', 
              paddingBottom: '8px', 
              margin: 0,
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <Flame size={20} color="#F43F5E" /> {t.opponents} ({opponents.length})
            </h3>
            <div style={{ 
              display: 'flex', 
              flexWrap: window.innerWidth < 768 ? 'nowrap' : 'wrap', 
              gap: '16px', 
              justifyContent: window.innerWidth < 768 ? 'flex-start' : 'center',
              overflowX: window.innerWidth < 768 ? 'auto' : 'visible',
              paddingBottom: window.innerWidth < 768 ? '8px' : '0'
            }}>
              {opponents.map(opp => (
                <MiniBoard 
                  key={opp.id} 
                  player={opp} 
                  reaction={reactions[opp.id]}
                  isHost={opp.isHost}
                  showScoreAnimation={showScores}
                />
              ))}
            </div>
          </>
          )}
        </div>
      )}
      
    </div>
  );
};
