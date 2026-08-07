import React, { useEffect, useState, useCallback } from 'react';
import { socket } from '../services/socket';
import { Board } from './Board';
import { Keyboard } from './Keyboard';
import { MiniBoard } from './MiniBoard';
import Leaderboard from './Leaderboard';
import RoundResults from './RoundResults';
import { LogOut, Timer, Flame, Trophy, Play } from 'lucide-react';
import { playPopSound, playShakeSound, playWinSound, playFlipSound } from '../services/audio';
import { TileColor } from '../types';
import { translations, Language } from '../utils/translations';

interface MultiplayerGameProps {
  room: any;
  player: any;
  onLeaveRoom: () => void;
}

const MAX_GUESSES = 6;
const WORD_LENGTH = 5;

export const MultiplayerGame: React.FC<MultiplayerGameProps> = ({ room: initialRoom, player, onLeaveRoom }) => {
  const [room, setRoom] = useState(initialRoom);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [guessesColors, setGuessesColors] = useState<TileColor[][]>([]);
  const [currentGuess, setCurrentGuess] = useState('');
  const [invalidRow, setInvalidRow] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [revealedWord, setRevealedWord] = useState<string>('');
  const [awardedPlayers, setAwardedPlayers] = useState<Set<string>>(new Set());
  
  const t = translations[room.language as Language] || translations['TR'];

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
    const onRoomUpdated = (updatedRoom: any) => {
      setRoom(updatedRoom);
      if (updatedRoom.targetWord) {
        setRevealedWord(updatedRoom.targetWord);
      }
    };

    const onTimeTick = (data: { timeRemaining: number }) => {
      setRoom((prev: any) => ({ ...prev, timeRemaining: data.timeRemaining }));
    };

    const onRoundEnded = (data: { targetWord: string; room: any }) => {
      setRevealedWord(data.targetWord);
      setRoom(data.room);
    };

    const onGameStarted = () => {
      setGuesses([]);
      setGuessesColors([]);
      setCurrentGuess('');
      setInvalidRow(null);
      setErrorMessage(null);
      setRevealedWord('');
      setAwardedPlayers(new Set());
    };

    socket.on('room_updated', onRoomUpdated);
    socket.on('time_tick', onTimeTick);
    socket.on('round_ended', onRoundEnded);
    socket.on('game_started', onGameStarted);

    return () => {
      socket.off('room_updated', onRoomUpdated);
      socket.off('time_tick', onTimeTick);
      socket.off('round_ended', onRoundEnded);
      socket.off('game_started', onGameStarted);
    };
  }, []);

  const handleLeave = () => {
    socket.emit('leave_room', room.id);
    onLeaveRoom();
  };

  const handleStartGame = () => {
    socket.emit('start_game', room.id);
  };

  // Harf veya Tuş Girişi
  const handleKeyPress = useCallback((key: string) => {
    if (room.status !== 'PLAYING') return;

    const currentPl = room.players[player.id];
    if (currentPl?.hasSolved || currentPl?.attemptsCount >= MAX_GUESSES) {
      return;
    }

    if (key === 'Enter') {
      if (isSubmitting) return;

      if (currentGuess.length !== WORD_LENGTH) {
        playShakeSound();
        setInvalidRow(guesses.length);
        setErrorMessage('5 harfli bir kelime giriniz.');
        setTimeout(() => {
          setInvalidRow(null);
          setErrorMessage(null);
        }, 1000);
        return;
      }

      setIsSubmitting(true);

      // Anti-Cheat: Tahmini sunucuya gönder ve renklendirmeyi al
      socket.emit('submit_guess', {
        roomId: room.id,
        guessWord: currentGuess,
        rowIndex: guesses.length
      }, (res: { success: boolean; colors?: TileColor[]; isSolved?: boolean; error?: string }) => {
        setIsSubmitting(false);

        if (!res || !res.success) {
          playShakeSound();
          setInvalidRow(guesses.length);
          setErrorMessage(res?.error || 'Sözlükte bulunamadı.');
          setTimeout(() => {
            setInvalidRow(null);
            setErrorMessage(null);
          }, 1200);
          return;
        }

        // Sunucu onayladı: Renkleri uygula ve animasyonu oynat
        const returnedColors = res.colors || Array(5).fill('absent');
        for (let i = 0; i < WORD_LENGTH; i++) {
          setTimeout(playFlipSound, i * 100);
        }

        if (res.isSolved) {
          setTimeout(playWinSound, WORD_LENGTH * 100 + 100);
        }

        setGuesses(prev => [...prev, currentGuess]);
        setGuessesColors(prev => [...prev, returnedColors]);
        setCurrentGuess('');
      });

    } else if (key === 'Backspace') {
      setCurrentGuess(prev => prev.slice(0, -1));
    } else {
      const char = room.language === 'TR'
        ? key.toLocaleUpperCase('tr-TR')
        : key.toUpperCase();

      const regex = room.language === 'TR' ? /^[A-ZÇĞIİÖŞÜ]$/ : /^[A-Z]$/;

      if (regex.test(char)) {
        if (currentGuess.length < WORD_LENGTH) {
          playPopSound();
          setCurrentGuess(prev => prev + char);
        }
      }
    }
  }, [room, player.id, currentGuess, guesses.length, isSubmitting]);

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

  const opponents = Object.values(room.players || {}).filter((p: any) => p.id !== player.id);
  const currentPlayer = room.players ? room.players[player.id] : null;
  const timeRemaining = room.timeRemaining !== undefined ? room.timeRemaining : 90;
  const isTimeCritical = timeRemaining <= 15;

  return (
    <div style={{ display: 'flex', gap: '32px', width: '100%', maxWidth: '1200px', margin: '0 auto', flexWrap: 'wrap', justifyContent: 'center' }}>
      
      {/* Sol Panel: Liderlik Tablosu */}
      <div style={{ flex: '1', minWidth: '220px', maxWidth: '300px', display: 'flex', flexDirection: 'column', gap: '16px', order: window.innerWidth < 768 ? 3 : 1 }}>
        <Leaderboard 
          players={Object.values(room.players || {})} 
          roomStatus={room.status} 
          awardedPlayers={awardedPlayers}
          language={room.language}
        />
      </div>

      {/* Merkez Panel: Canlı Oyun Tahtası veya Tur Sonuçları */}
      <div style={{ flex: '1', minWidth: '320px', maxWidth: '520px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', order: window.innerWidth < 768 ? 1 : 2 }}>
        
        {/* Üst Bilgi Barı: Oyuncu, Tur & 90s Canlı Zamanlayıcı */}
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          width: '100%', 
          alignItems: 'center',
          backgroundColor: 'rgba(255, 255, 255, 0.04)',
          border: '1px solid var(--border-color)',
          borderRadius: '16px',
          padding: '12px 18px'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h2 style={{ fontSize: '1.25rem', color: currentPlayer?.color || 'var(--text-primary)', margin: 0, fontWeight: 700 }}>
                {currentPlayer?.nickname || player.nickname}
              </h2>
              {currentPlayer?.isHost && (
                <span style={{ fontSize: '0.7rem', backgroundColor: 'rgba(245, 158, 11, 0.2)', color: '#F59E0B', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
                  HOST
                </span>
              )}
            </div>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{t.roomPrefix} {room.id} ({room.language}) • Tur {room.currentRound}/5</span>
          </div>

          {/* 90s Canlı Zamanlayıcı */}
          {room.status === 'PLAYING' && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '20px',
              backgroundColor: isTimeCritical ? 'rgba(244, 63, 94, 0.15)' : 'rgba(16, 185, 129, 0.15)',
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
            backgroundColor: 'rgba(59, 130, 246, 0.1)',
            border: '1px solid rgba(59, 130, 246, 0.3)',
            borderRadius: '12px',
            padding: '16px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            alignItems: 'center'
          }}>
            <p style={{ margin: 0, color: 'var(--text-primary)', fontWeight: 600 }}>
              {currentPlayer?.isHost 
                ? 'Oyuncular hazır olduğunda 1. Turu başlatabilirsiniz.' 
                : 'Oda kurucusunun (Host) 1. Turu başlatması bekleniyor...'}
            </p>
            {currentPlayer?.isHost && (
              <button 
                className="btn btn-primary" 
                onClick={handleStartGame}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '12px 24px', fontSize: '1rem' }}
              >
                <Play size={18} /> Oyunu Başlat (1. Tur)
              </button>
            )}
          </div>
        )}

        {/* Hata Bildirimi Toast */}
        {errorMessage && (
          <div style={{
            backgroundColor: 'rgba(239, 68, 68, 0.9)',
            color: '#fff',
            padding: '8px 16px',
            borderRadius: '8px',
            fontSize: '0.9rem',
            fontWeight: 600,
            animation: 'fadeIn 0.2s ease-out'
          }}>
            {errorMessage}
          </div>
        )}

        {/* Oyun Sonu / Tur Sonu veya Aktif Tahta */}
        {room.status === 'ROUND_END' || room.status === 'GAME_OVER' ? (
          <div style={{ width: '100%' }}>
            {room.status === 'GAME_OVER' && (
              <div style={{
                textAlign: 'center',
                padding: '16px',
                marginBottom: '16px',
                borderRadius: '12px',
                backgroundColor: 'rgba(250, 204, 21, 0.1)',
                border: '1px solid rgba(250, 204, 21, 0.4)'
              }}>
                <Trophy size={36} color="#FACC15" style={{ margin: '0 auto 8px' }} />
                <h2 style={{ fontSize: '1.8rem', color: '#FACC15', margin: '0 0 4px 0' }}>🏆 Maç Tamamlandı!</h2>
                <p style={{ color: 'var(--text-muted)', margin: 0 }}>5 Tur boyunca en çok puanı toplayan şampiyon oldu!</p>
              </div>
            )}

            <RoundResults 
              players={Object.values(room.players || {})}
              isHost={currentPlayer?.isHost}
              onNextRound={() => socket.emit('start_game', room.id)}
              solution={revealedWord || room.targetWord || 'KALEM'}
              onPlayerAwarded={(playerId) => setAwardedPlayers(prev => new Set(prev).add(playerId))}
              language={room.language}
            />
          </div>
        ) : (
          <>
            <Board
              guesses={guesses}
              currentGuess={currentGuess}
              solution={revealedWord || ''}
              invalidRow={invalidRow}
              evaluateGuess={evaluateGuessForBoard}
              maxGuesses={MAX_GUESSES}
              wordLength={WORD_LENGTH}
            />

            <div style={{ marginTop: '12px', width: '100%' }}>
              <Keyboard
                onKeyPress={handleKeyPress}
                guesses={guesses}
                solution={revealedWord || ''}
                evaluateGuess={evaluateGuessForBoard}
                language={room.language || 'TR'}
              />
            </div>
          </>
        )}
      </div>
      
      {/* Sağ Panel: Rakiplerin Canlı 6x5 MiniBoard Matrisleri */}
      <div style={{ flex: '1', minWidth: '220px', maxWidth: window.innerWidth < 768 ? '100%' : '300px', display: 'flex', flexDirection: 'column', gap: '16px', order: window.innerWidth < 768 ? 2 : 3 }}>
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
        {opponents.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', padding: '16px', textAlign: 'center' }}>
            {t.waitingOpponent}
          </div>
        ) : (
          <div style={{ 
            display: 'flex', 
            flexWrap: window.innerWidth < 768 ? 'nowrap' : 'wrap', 
            gap: '16px', 
            justifyContent: window.innerWidth < 768 ? 'flex-start' : 'center',
            overflowX: window.innerWidth < 768 ? 'auto' : 'visible',
            paddingBottom: window.innerWidth < 768 ? '8px' : '0'
          }}>
            {opponents.map((opp: any) => (
              <MiniBoard key={opp.id} player={opp} />
            ))}
          </div>
        )}
      </div>

    </div>
  );
};
