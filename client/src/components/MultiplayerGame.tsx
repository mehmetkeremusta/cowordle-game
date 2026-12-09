import React, { useEffect, useState, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { socket } from '../services/socket';
import { Board } from './Board';
import { Keyboard } from './Keyboard';
import { MiniBoard } from './MiniBoard';
import Leaderboard from './Leaderboard';
import RoundResults from './RoundResults';
import { FinalScoreboard } from './FinalScoreboard';
import { LogOut, Timer, Flame, Play, Users } from 'lucide-react';
import { playPopSound, playShakeSound, playWinSound, playFlipSound, playTickSound } from '../services/audio';
import { Player, Room, TileColor } from '../types';
import { translations, Language } from '../utils/translations';
import toast from 'react-hot-toast';
import { ChatBox } from './ChatBox';
import { SecretWordSelectionPhase } from './SecretWordSelectionPhase';
import { RoundSelectionPhase } from './RoundSelectionPhase';
import Avatar from 'boring-avatars';
import { getAvatarColors } from '../utils/colors';
import { formatCountdownToNextUtcDay, formatDailyShareText, getUtcDateKey, saveDailyState } from '../utils/daily';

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
  const [guessesCounts, setGuessesCounts] = useState<{correct: number, present: number, absent: number}[]>([]);
  const [currentGuess, setCurrentGuess] = useState<string[]>(Array(WORD_LENGTH).fill(''));
  const [activeTileIndex, setActiveTileIndex] = useState(0);
  const [invalidRow, setInvalidRow] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [revealedWord, setRevealedWord] = useState<string>('');
  const [nextRoundTime, setNextRoundTime] = useState<number | null>(null);
  const [reactions, setReactions] = useState<{ [playerId: string]: { emoji: string; id: string } }>({});
  const [showScores, setShowScores] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dailyCountdown, setDailyCountdown] = useState(() => formatCountdownToNextUtcDay((localStorage.getItem('wordle_language') as Language) || 'TR'));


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
      setRoom((prev: Room) => ({ ...prev, timeRemaining: data.timeRemaining }));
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
      setGuessesCounts([]);
      setCurrentGuess(Array(WORD_LENGTH).fill(''));
      setActiveTileIndex(0);
      setInvalidRow(null);
      setRevealedWord('');
      setNextRoundTime(null);
      setReactions({});
      setErrorMessage(null);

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

  const [duelTurnRemaining, setDuelTurnRemaining] = useState<number>(20);
  const [relayTurnRemaining, setRelayTurnRemaining] = useState<number>(15);
  const myPlayer = room?.players?.[player.id];
  const activeRelayTeam = room.gameMode === 'RELAY_RACE' && myPlayer?.team ? room.teams?.[myPlayer.team] : undefined;

  // Yerel zamanlayıcı (Ağ gecikmelerinde sayacın donmasını engeller)
  useEffect(() => {
    if (room?.status !== 'PLAYING') {
      return;
    }

    if (room.gameMode === 'DUEL' && room.duelState?.turnExpiresAt) {
      setDuelTurnRemaining(Math.max(0, Math.ceil((room.duelState.turnExpiresAt - Date.now()) / 1000)));
    }
    if (room.gameMode === 'RELAY_RACE' && activeRelayTeam?.turnExpiresAt) {
      setRelayTurnRemaining(Math.max(0, Math.ceil((activeRelayTeam.turnExpiresAt - Date.now()) / 1000)));
    }

    const interval = setInterval(() => {
      setRoom((prev: Room) => {
        if (!prev || prev.status !== 'PLAYING') return prev;

        const updatedRoom = { ...prev };

        if (updatedRoom.gameMode === 'SURVIVAL') {
           if (updatedRoom.players && updatedRoom.players[player.id]) {
               const p = { ...updatedRoom.players[player.id] };
               updatedRoom.players = { ...updatedRoom.players, [player.id]: p };
               if (!p.isEliminated && (p.survivalTimeRemaining ?? 0) > 0) {
                   p.survivalTimeRemaining = (p.survivalTimeRemaining ?? 0) - 1;
               }
           }
        } else {
           if (updatedRoom.timeRemaining > 0 && updatedRoom.roundDuration !== 86400 && !updatedRoom.isDaily) {
               updatedRoom.timeRemaining -= 1;
           }
        }

        return updatedRoom;
      });

      if (room.gameMode === 'DUEL' && room.duelState?.turnExpiresAt) {
        const remaining = Math.max(0, Math.ceil((room.duelState.turnExpiresAt - Date.now()) / 1000));
        setDuelTurnRemaining(remaining);
      }
      if (room.gameMode === 'RELAY_RACE' && activeRelayTeam?.turnExpiresAt) {
        const remaining = Math.max(0, Math.ceil((activeRelayTeam.turnExpiresAt - Date.now()) / 1000));
        setRelayTurnRemaining(remaining);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [room?.status, room?.gameMode, room?.duelState?.turnExpiresAt, activeRelayTeam?.turnExpiresAt, player.id]);

  const hasSolved = room.gameMode === 'RELAY_RACE' ? Boolean(activeRelayTeam?.hasSolved) : Boolean(myPlayer?.hasSolved);
  const isDailyFinished = Boolean(
    room.isDaily && (myPlayer?.hasSolved || (myPlayer?.attemptsCount ?? 0) >= (room.maxGuesses || 6))
  );

  // Persist Daily Word progress & completion so each UTC day can only be solved once.
  useEffect(() => {
    if (!room.isDaily || !myPlayer || guesses.length === 0 || guessesColors.length !== guesses.length) return;
    const maxGuesses = room.maxGuesses || 6;
    const completed = Boolean(myPlayer.hasSolved || guesses.length >= maxGuesses);
    const word = myPlayer.hasSolved ? guesses[guesses.length - 1] : (revealedWord || undefined);
    saveDailyState({
      dateKey: getUtcDateKey(),
      language: room.language,
      completed,
      solved: Boolean(myPlayer.hasSolved),
      attempts: guesses.length,
      maxGuesses,
      guesses: [...guesses],
      grid: guessesColors.map(row => [...row]),
      word,
      updatedAt: Date.now(),
    });
  }, [room.isDaily, room.language, room.maxGuesses, myPlayer?.hasSolved, guesses, guessesColors, revealedWord]);

  useEffect(() => {
    if (!isDailyFinished) return;
    setDailyCountdown(formatCountdownToNextUtcDay(uiLanguage));
    const timer = setInterval(() => {
      setDailyCountdown(formatCountdownToNextUtcDay(uiLanguage));
    }, 1000);
    return () => clearInterval(timer);
  }, [isDailyFinished, uiLanguage]);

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

  // Personalized server snapshots are authoritative, including shared boards and reconnects.
  useEffect(() => {
    if (!myPlayer) return;
    const shared = room.gameMode === 'DUEL' ? room.duelState
      : room.gameMode === 'RELAY_RACE' && myPlayer.team ? room.teams?.[myPlayer.team] : undefined;
    const words = shared?.guessedWords ?? myPlayer.guessedWords;
    if (!words) return;
    setGuesses(words);
    setGuessesColors((shared?.board ?? myPlayer.matrix).slice(0, words.length));
    setGuessesCounts(shared?.hardcoreCounts ?? myPlayer.hardcoreCounts ?? []);
  }, [room, myPlayer]);

  useEffect(() => {
    setCurrentGuess(Array(WORD_LENGTH).fill(''));
    setActiveTileIndex(0);
    setIsSubmitting(false);
  }, [room.currentRound, myPlayer?.currentWordIndex, room.duelState?.currentTurnPlayerId,
      myPlayer?.team && room.teams?.[myPlayer.team]?.currentTurnPlayerId]);

  const handleLeave = () => {
    socket.emit('leave_room', room.id);
    onLeaveRoom();
  };

  const handleStartGame = () => {
    if (room.gameMode === 'SURVIVAL' && Object.keys(room.players || {}).length < 2) {
      toast.error('Hayatta Kalma modunu başlatmak için en az 2 oyuncu olmalıdır.');
      return;
    }

    socket.emit('start_game', room.id, (res: { success: boolean; error?: string }) => {
      if (!res.success && res.error) {
        toast.error(res.error);
      }
    });
  };

  // Harf veya Tuş Girişi
  const handleKeyPress = useCallback((key: string) => {
    if (room.status !== 'PLAYING' || !socket.connected || isSubmitting) return;
    if (room.gameMode === 'SECRET_WORD' && room.roundOwners?.[room.currentRound] === player.id) return;

    const currentPl = room.players[player.id];
    const maxGuesses = room.maxGuesses || 6;

    if (room.gameMode === 'DUEL' && room.duelState) {
      if (room.duelState.currentTurnPlayerId !== player.id) return;
      if ((room.duelState.guessedWords?.length || 0) >= (room.maxGuesses || 6)) return;
    } else {
      if (currentPl?.isSpectator || currentPl?.hasSolved || currentPl?.attemptsCount >= maxGuesses || currentPl?.isEliminated) {
        return;
      }
    }

    if (room.gameMode === 'RELAY_RACE' && room.teams && currentPl?.team) {
      const teamState = room.teams[currentPl.team];
      if (teamState.hasSolved || teamState.attemptsCount >= maxGuesses) {
        return;
      }
      if (teamState.currentTurnPlayerId !== player.id) {
        return; // Sizin sıranız değil
      }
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
      socket.timeout(8000).emit('submit_guess', {
        roomId: room.id,
        playerId: player.id,
        guessWord: guessString,
        rowIndex: guesses.length
      }, (timeoutError: Error | null, res: { success: boolean; colors?: TileColor[]; isSolved?: boolean; error?: string; shouldResetBoard?: boolean; bonusTime?: number; failedWord?: string; hardcoreCounts?: {correct: number, present: number, absent: number}; room?: Room }) => {
        setIsSubmitting(false);
        if (timeoutError) {
          setErrorMessage(uiLanguage === 'TR' ? 'Bağlantı gecikti. Yeniden deneyebilirsin.' : 'Connection timed out. Please retry.');
          setTimeout(() => setErrorMessage(null), 2500);
          return;
        }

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

        setErrorMessage(null);
        // Sunucu onayladı: Renkleri uygula ve animasyonu oynat
        for (let i = 0; i < WORD_LENGTH; i++) {
          setTimeout(playFlipSound, i * 100);
        }

        if (res.isSolved) {
          playWinSound();
        } else if (res.failedWord) {
          if (room.isDaily) {
            setRevealedWord(res.failedWord);
          } else {
            setErrorMessage(`Kelime: ${res.failedWord}`);
            setTimeout(() => setErrorMessage(null), 2500);
          }
        }

        if (res.room) setRoom(res.room);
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
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const element = e.target as HTMLElement | null;
      if (element?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if ((e.key === 'Enter' || e.key === ' ') && element?.closest('button, a')) return;
      handleKeyPress(e.key);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyPress]);

  // Renk hesaplayıcı (Local Board / Keyboard için)
  const evaluateGuessForBoard = (guess: string, _solution: string, rowIndex?: number): TileColor[] => {
    const index = rowIndex ?? guesses.indexOf(guess);
    if (index !== -1 && guessesColors[index]) {
      return guessesColors[index];
    }
    return Array(WORD_LENGTH).fill('empty');
  };

  const handleColorToggle = (rowIndex: number, colIndex: number) => {
    if (room.status !== 'PLAYING') return;
    const cycle: TileColor[] = ['empty', 'absent', 'present', 'correct'];
    setGuessesColors(prev => {
      if (!prev[rowIndex]) return prev;
      const nextColors = [...prev[rowIndex]];
      nextColors[colIndex] = cycle[(cycle.indexOf(nextColors[colIndex]) + 1) % cycle.length];
      socket.emit('update_manual_colors', { roomId: room.id, rowIndex, colors: nextColors });
      return prev.map((row, idx) => (idx === rowIndex ? nextColors : row));
    });
  };

  const opponents = Object.values(room.players || {}).filter((p: Player) => p.id !== player.id && !(room.gameMode === 'SECRET_WORD' && room.roundOwners?.[room.currentRound] === p.id));
  const currentPlayer = room.players ? room.players[player.id] : null;
  const isWordSetter = room.gameMode === 'SECRET_WORD' && room.roundOwners?.[room.currentRound] === player.id;
  const roundDuration = room.roundDuration || 90;
  let timeRemaining = room.timeRemaining !== undefined ? room.timeRemaining : roundDuration;
  if (room.gameMode === 'SURVIVAL' && myPlayer?.survivalTimeRemaining !== undefined) {
    timeRemaining = myPlayer.survivalTimeRemaining;
  }
  const isTimeCritical = timeRemaining <= 15;

  return (
    <div className={`game-layout ${room.difficulty === 'HARDCORE' ? 'hardcore-mode' : ''}`} style={{ display: 'flex', gap: '32px', width: '100%', maxWidth: '1200px', margin: '0 auto', flexWrap: 'wrap', justifyContent: 'center' }}>

      {/* Sol Panel: Liderlik Tablosu */}
      {!room.isDaily && <div className="panel-left" style={{ flex: '1', minWidth: '220px', maxWidth: '300px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Leaderboard
          players={Object.values(room.players || {})}
          roomStatus={room.status}
          language={effectiveLang}
          gameMode={room.gameMode}
          isTeamPlay={room.isTeamPlay}
          teams={room.teams}
        />
      </div>}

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
              {room.gameMode === 'WORD_RUSH' && <span>{t.score || 'Skor'}: {currentPlayer?.wordRushScore || 0}</span>}
              {room.gameMode === 'SURVIVAL' && <span>{t.survivalMode || 'Hayatta Kalma'}</span>}
              {room.gameMode === 'RELAY_RACE' && <span>{t.relayRaceMode || 'Bayrak Yarışı'} ({t.round}: {room.currentRound}/5)</span>}
              {room.gameMode === 'DUEL' && <span>{t.duelMode || '1v1 Düello'} ({t.round}: {room.currentRound}/{room.totalRounds ?? 5})</span>}
              {room.gameMode === 'SECRET_WORD' && <span>{uiLanguage === 'TR' ? 'Gizli Kelime' : 'Secret Word'} ({t.round}: {room.currentRound}/{room.totalRounds || (room.players ? Object.keys(room.players).length : 5)})</span>}
              {(!room.gameMode || room.gameMode === 'CLASSIC') && !room.isDaily && <span>{t.round}: {room.currentRound}/5</span>}
              {room.isDaily && <span>{uiLanguage === 'TR' ? 'Günün Kelimesi' : 'Daily Word'}</span>}

              {room.difficulty === 'HARDCORE' && (
                <span className="badge badge-danger" style={{ fontSize: '0.75rem', padding: '2px 6px' }}>Hardcore</span>
              )}
              {room.difficulty !== 'HARDCORE' && room.isHardMode && (
                <span className="badge badge-warning" style={{ fontSize: '0.75rem', padding: '2px 6px' }}>{uiLanguage === 'TR' ? 'Zor Mod' : 'Hard Mode'}</span>
              )}

              {room.gameMode === 'RELAY_RACE' && room.teams && currentPlayer?.team && (() => {
                const teamState = room.teams[currentPlayer.team];
                const teamDone = teamState.hasSolved || teamState.attemptsCount >= (room.maxGuesses || 6);
                const myTurn = !teamDone && teamState.currentTurnPlayerId === player.id;
                return (
                  <span style={{
                    backgroundColor: teamState.hasSolved || myTurn ? 'rgba(34, 197, 94, 0.2)' : 'rgba(255, 255, 255, 0.1)',
                    color: teamState.hasSolved || myTurn ? 'var(--color-correct)' : 'var(--text-muted)',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    fontWeight: 'bold'
                  }}>
                    {teamState.hasSolved
                      ? (uiLanguage === 'TR' ? 'Takımınız Bildi!' : 'Team Solved!')
                      : teamDone
                        ? (uiLanguage === 'TR' ? 'Tahmin Hakkı Bitti' : 'Out of Guesses')
                        : myTurn
                          ? (uiLanguage === 'TR' ? `SIRA SİZDE! (${relayTurnRemaining}s)` : `YOUR TURN! (${relayTurnRemaining}s)`)
                          : (uiLanguage === 'TR' ? `Takım Arkadaşınızın Sırası (${relayTurnRemaining}s)` : `Teammate's Turn (${relayTurnRemaining}s)`)}
                  </span>
                );
              })()}

              {room.gameMode === 'DUEL' && room.duelState && (
                <span style={{
                  backgroundColor: room.duelState.currentTurnPlayerId === player.id ? 'rgba(34, 197, 94, 0.2)' : 'rgba(244, 63, 94, 0.2)',
                  color: room.duelState.currentTurnPlayerId === player.id ? 'var(--color-correct)' : '#F43F5E',
                  padding: '2px 8px',
                  borderRadius: '12px',
                  fontWeight: 'bold'
                }}>
                   {room.duelState.currentTurnPlayerId === player.id ? (t.turnYours || 'SIRA SİZDE!') : (t.turnOpponent || 'RAKİBİN SIRASI')}
                </span>
              )}
            </span>
          </div>

          {/* Canlı Zamanlayıcı (Duel için tur sayacı öncelikli) */}
          {room.status === 'PLAYING' && !room.isDaily && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '4px',
              backgroundColor: 'var(--bg-card)',
              border: (room.gameMode === 'DUEL' ? (duelTurnRemaining <= 5) : isTimeCritical) ? '1px solid #F43F5E' : '1px solid #10B981',
              color: (room.gameMode === 'DUEL' ? (duelTurnRemaining <= 5) : isTimeCritical) ? '#F43F5E' : '#10B981',
              fontWeight: 'bold',
              fontSize: '1.1rem',
              animation: (room.gameMode === 'DUEL' ? (duelTurnRemaining <= 5) : isTimeCritical) ? 'pulse 1s infinite' : 'none'
            }}>
              <Timer size={18} />
              <span>{room.gameMode === 'DUEL'
                ? `${duelTurnRemaining}s ${uiLanguage === 'TR' ? 'hamle' : 'turn'} · ${timeRemaining === 86400 ? '∞' : timeRemaining + 's'} ${uiLanguage === 'TR' ? 'tur' : 'round'}`
                : `${timeRemaining === 86400 ? '∞' : timeRemaining + 's'}`}</span>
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
            gameMode={room.gameMode}
            isTeamPlay={room.isTeamPlay}
            teams={room.teams}
            targetWords={room.targetWords}
            isDaily={room.isDaily}

          />
        ) : room.status === 'ROUND_END' ? (
          <div style={{ width: '100%' }}>
            <RoundResults
              players={Object.values(room.players)}
              solution={revealedWord || room.targetWord || ''}
              nextRoundTime={room.nextRoundStartTime ?? nextRoundTime}
              gameMode={room.gameMode}
              isTeamPlay={room.isTeamPlay}
              teams={room.teams}
              currentPlayerId={player.id}
              currentRoundOwnerId={room.roundOwners?.[room.currentRound]}
            />
          </div>
        ) : room.status === 'WORD_SELECTION' ? (
          <SecretWordSelectionPhase socket={socket} room={room} player={currentPlayer ?? player} uiLanguage={uiLanguage} />
        ) : room.status === 'ROUND_SELECTION' ? (
          <RoundSelectionPhase socket={socket} room={room} player={currentPlayer ?? player} uiLanguage={uiLanguage} />
        ) : (
          <>
            {errorMessage && (
              <div style={{
                position: 'fixed',
                top: '76px',
                left: '50%',
                transform: 'translateX(-50%)',
                backgroundColor: 'var(--color-absent)',
                color: '#fff',
                padding: '12px 20px',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                fontWeight: 'bold',
                zIndex: 1100,
                boxShadow: 'var(--shadow-card)',
                animation: 'fadeIn 0.2s ease-out',
                pointerEvents: 'none',
                maxWidth: 'calc(100vw - 24px)',
                textAlign: 'center',
              }}>
                {errorMessage}
              </div>
            )}

            {room.gameMode === 'SECRET_WORD' && room.roundOwners?.[room.currentRound] === player.id ? (
              <div style={{
                textAlign: 'center',
                padding: '20px',
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '24px'
              }}>
                <div>
                  <h2 style={{ color: 'var(--color-primary)', fontSize: '1.8rem', margin: '0 0 12px 0' }}>
                    {effectiveLang === 'TR' ? 'Senin Kelimen Oynanıyor!' : 'Your Word is Being Played!'}
                  </h2>
                  <div style={{
                    display: 'inline-block',
                    padding: '12px 24px',
                    backgroundColor: 'var(--bg-card)',
                    border: '2px solid var(--color-primary)',
                    boxShadow: '0 0 15px rgba(74, 222, 128, 0.15)',
                    borderRadius: '12px',
                    fontSize: '2rem',
                    letterSpacing: '8px',
                    fontWeight: 'bold',
                    color: 'var(--text-primary)'
                  }}>
                    {currentPlayer?.ownSecretWord || sessionStorage.getItem(`cowordle_secret_${room.id}`) || '?????'}
                  </div>
                </div>

                <div style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '24px',
                  justifyContent: 'center',
                  alignItems: 'center',
                  marginTop: '16px',
                  backgroundColor: 'var(--bg-card-hover)',
                  padding: '32px',
                  borderRadius: '16px',
                  width: '100%',
                  minHeight: '300px'
                }}>
                  {opponents.length === 0 ? (
                    <p style={{ color: 'var(--text-muted)' }}>{effectiveLang === 'TR' ? 'Bekleniyor...' : 'Waiting...'}</p>
                  ) : (
                    opponents.map((opp: Player) => (
                      <div key={opp.id}>
                        <MiniBoard
                          player={opp}
                          reaction={reactions[opp.id]}
                          isHost={opp.isHost}
                          showScoreAnimation={showScores}
                          showLetters={true}
                          large={true}
                        />
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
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
                  isHardcore={room.difficulty === 'HARDCORE'}
                  hardcoreCounts={guessesCounts}
                  onColorToggle={handleColorToggle}
                />
                {/* Floating Reaction for Current Player */}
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
            )}

            <div style={{ marginTop: '12px', width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              {/* Emoji Picker */}
              <div className="reaction-bar" style={{
                display: 'flex',
                gap: '8px',
                marginBottom: '8px',
                backgroundColor: 'var(--bg-card-hover)',
                padding: '6px 12px',
                borderRadius: '4px',
                flexWrap: 'wrap',
                justifyContent: 'center'
              }}>
                {['🤓', '😎', '😂', '😭', '🥳', '😲', '👏', '😡', '🔥', '😮', '💚', '🎉'].map(emoji => (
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
              ) : currentPlayer?.isEliminated ? (
                <div style={{ textAlign: 'center', padding: '24px', backgroundColor: 'var(--bg-card)', borderRadius: '4px', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                  <h3 style={{ margin: 0, color: '#ef4444' }}>{uiLanguage === 'TR' ? 'Elendiniz!' : 'Eliminated!'}</h3>
                  <p style={{ margin: '8px 0 0 0', color: 'var(--text-muted)' }}>{uiLanguage === 'TR' ? 'Diğer oyuncuları izliyorsunuz.' : 'Watching the remaining players.'}</p>
                </div>
              ) : room.isDaily && (currentPlayer?.hasSolved || (currentPlayer?.attemptsCount ?? 0) >= (room.maxGuesses || 6)) ? (
                <div className="glass-card" style={{ textAlign: 'center', padding: '20px', width: '100%', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <h3 style={{ margin: 0, color: currentPlayer?.hasSolved ? 'var(--color-correct)' : 'var(--text-primary)' }}>
                    {currentPlayer?.hasSolved
                      ? (uiLanguage === 'TR' ? `Tebrikler! ${currentPlayer.attemptsCount}/${room.maxGuesses || 6} tahminde bildin` : `Solved in ${currentPlayer.attemptsCount}/${room.maxGuesses || 6}!`)
                      : (uiLanguage === 'TR' ? 'Bugünkü kelimeyi bulamadın' : 'Better luck tomorrow')}
                  </h3>
                  {!currentPlayer?.hasSolved && revealedWord && (
                    <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                      {uiLanguage === 'TR' ? 'Günün Kelimesi: ' : 'Daily Word: '}
                      <strong style={{ color: 'var(--color-correct)', letterSpacing: '2px' }}>{revealedWord}</strong>
                    </p>
                  )}
                  <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                    {uiLanguage === 'TR' ? `Yeni günün kelimesi: ${dailyCountdown}` : `Next daily word in: ${dailyCountdown}`}
                  </p>
                  <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => {
                        const text = formatDailyShareText(
                          {
                            solved: Boolean(currentPlayer?.hasSolved),
                            attempts: currentPlayer?.attemptsCount ?? guesses.length,
                            maxGuesses: room.maxGuesses || 6,
                            grid: guessesColors,
                          },
                          uiLanguage,
                        );
                        navigator.clipboard?.writeText(text)
                          .then(() => toast.success(t.copiedToClipboard || (uiLanguage === 'TR' ? 'Panoya kopyalandı!' : 'Copied!')))
                          .catch(() => toast.error(uiLanguage === 'TR' ? 'Kopyalama başarısız.' : 'Copy failed.'));
                      }}
                    >
                      {uiLanguage === 'TR' ? 'Sonucu Kopyala' : 'Copy Result'}
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={handleLeave}>
                      {t.backToMainLobby}
                    </button>
                  </div>
                </div>
              ) : isWordSetter ? null : (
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

      {/* Sağ Panel: Rakiplerin Canlı 6x5 MiniBoard Matrisleri veya Takım Matrisleri */}
      {room.status !== 'GAME_OVER' && room.gameMode !== 'DUEL' && !isWordSetter && (
        <div
          className={`panel-right ${(room.gameMode !== 'RELAY_RACE' && opponents.length === 0) ? 'panel-empty' : ''}`}
          style={{
            flex: '1',
            minWidth: '220px',
            maxWidth: window.innerWidth < 768 ? '100%' : '300px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px'
          }}
        >
          {room.gameMode === 'RELAY_RACE' && room.teams ? (
          <>
            <h3 style={{
              borderBottom: '1px solid var(--border-color)',
              paddingBottom: '8px',
              margin: 0,
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <Users size={20} color="#F43F5E" /> Takımlar
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              {Object.keys(room.teams).filter(teamName => room.teams![teamName as keyof typeof room.teams].players && room.teams![teamName as keyof typeof room.teams].players.length > 0).map(teamName => {
                const teamState = room.teams![teamName as keyof typeof room.teams];
                const teamPlayers = Object.values(room.players).filter((p: Player) => p.team === teamName);

                let teamColor = '#ef4444';
                let teamBg = 'rgba(239, 68, 68, 0.1)';
                let teamLabel = 'Takım';

                if (teamName === 'RED') { teamColor = '#ef4444'; teamBg = 'rgba(239, 68, 68, 0.1)'; teamLabel = 'Kırmızı Takım'; }
                if (teamName === 'BLUE') { teamColor = '#3b82f6'; teamBg = 'rgba(59, 130, 246, 0.1)'; teamLabel = 'Mavi Takım'; }
                if (teamName === 'GREEN') { teamColor = '#22c55e'; teamBg = 'rgba(34, 197, 94, 0.1)'; teamLabel = 'Yeşil Takım'; }
                if (teamName === 'YELLOW') { teamColor = '#eab308'; teamBg = 'rgba(234, 179, 8, 0.1)'; teamLabel = 'Sarı Takım'; }

                return (
                  <div key={teamName} style={{
                    backgroundColor: teamBg,
                    border: `1px solid ${teamColor}40`,
                    borderRadius: '4px',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '12px'
                  }}>
                    <h4 style={{ color: teamColor, margin: 0 }}>{teamLabel}</h4>

                    {/* Ortak Tahta */}
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      backgroundColor: 'var(--bg-tile-empty)',
                      padding: '8px',
                      borderRadius: '4px',
                    }}>
                      {teamState.board.map((row: TileColor[], rIdx: number) => (
                        <div key={rIdx} style={{ display: 'flex', gap: '4px' }}>
                          {row.map((color: string, cIdx: number) => (
                            <div key={cIdx} style={{
                              width: '16px',
                              height: '16px',
                              backgroundColor: color === 'correct' ? 'var(--color-correct)' :
                                             color === 'present' ? 'var(--color-present)' :
                                             color === 'absent' ? 'var(--color-absent)' : 'var(--bg-primary)',
                              border: color === 'empty' ? '1px solid var(--border-color)' : 'none',
                              borderRadius: '4px',
                            }} />
                          ))}
                        </div>
                      ))}
                    </div>

                    {/* Takım Oyuncuları */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
                      {teamPlayers.map((p: Player) => {
                        const isCurrentTurn = teamState.currentTurnPlayerId === p.id;
                        return (
                          <div key={p.id} style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '4px',
                            opacity: isCurrentTurn ? 1 : 0.4,
                            transform: isCurrentTurn ? 'scale(1.15)' : 'scale(1)',
                            transition: 'all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
                            position: 'relative',
                            filter: isCurrentTurn ? `drop-shadow(0 0 8px ${teamColor}80)` : 'none'
                          }}>
                            <Avatar size={28} name={p.nickname} variant="beam" colors={getAvatarColors(p.color)} />
                            <span style={{ fontSize: '0.7rem', color: isCurrentTurn ? teamColor : 'var(--text-secondary)', fontWeight: isCurrentTurn ? 'bold' : 'normal', textAlign: 'center' }}>
                              {p.nickname.substring(0, 8)}
                              {isCurrentTurn && <div style={{ fontSize: '0.6rem', marginTop: '2px', opacity: 0.9 }}>Sıra Onda</div>}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : opponents.length > 0 && (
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
            <div className="opponents-scroll" style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '16px',
              justifyContent: 'center',
            }}>
              {opponents.map((opp: Player) => (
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

      {room.chatEnabled && <ChatBox key={room.id} roomId={room.id} players={room.players} uiLanguage={uiLanguage} />}
    </div>
  );
};
