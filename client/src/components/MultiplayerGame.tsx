import React, { useEffect, useState } from 'react';
import { socket } from '../services/socket';
import { useWordle } from '../hooks/useWordle';
import { Board } from './Board';
import { Keyboard } from './Keyboard';
import { MiniBoard } from './MiniBoard';
import Leaderboard from './Leaderboard';
import RoundResults from './RoundResults';
import { LogOut } from 'lucide-react';

interface MultiplayerGameProps {
  room: any;
  player: any;
  onLeaveRoom: () => void;
}

export const MultiplayerGame: React.FC<MultiplayerGameProps> = ({ room: initialRoom, player, onLeaveRoom }) => {
  const [room, setRoom] = useState(initialRoom);

  // Odanın güncellemelerini dinle (diğer oyuncuların matriks değişiklikleri)
  useEffect(() => {
    const onRoomUpdated = (updatedRoom: any) => {
      setRoom(updatedRoom);
    };
    
    socket.on('room_updated', onRoomUpdated);
    
    return () => {
      socket.off('room_updated', onRoomUpdated);
    };
  }, []);

  // Faz 2 (Validation Engine) gelene kadar hedef kelimeyi geçici olarak "KALEM" kabul ediyoruz
  const { gameState, invalidRow, evaluateGuess, onKeyPress, resetGame, MAX_GUESSES, WORD_LENGTH } = useWordle({
    storageKey: null, // Multiplayer modda yerel kaydetme kullanmıyoruz
    targetWord: room.targetWord || 'KALEM'
  });

  useEffect(() => {
    const onGameStarted = () => {
      resetGame();
    };
    socket.on('game_started', onGameStarted);
    return () => {
      socket.off('game_started', onGameStarted);
    };
  }, [resetGame]);

  const handleLeave = () => {
    socket.emit('leave_room', room.id);
    onLeaveRoom();
  };

  // Yeni kelime girildiğinde server'a bildir
  useEffect(() => {
    const guessCount = gameState.guesses.length;
    if (guessCount > 0) {
      const lastGuess = gameState.guesses[guessCount - 1];
      const colors = evaluateGuess(lastGuess, gameState.solution);
      socket.emit('submit_guess', {
        roomId: room.id,
        rowIndex: guessCount - 1,
        colors
      });
    }
  }, [gameState.guesses]); // guesses array değiştiğinde tetiklenir

  // Listen to keypresses globally in multiplayer game
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      onKeyPress(e.key);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onKeyPress]);

  const opponents = Object.values(room.players).filter((p: any) => p.id !== player.id);
  const currentPlayer = room.players[player.id];

  const [awardedPlayers, setAwardedPlayers] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (room.status === 'PLAYING') {
      setAwardedPlayers(new Set());
    }
  }, [room.status]);

  return (
    <div style={{ display: 'flex', gap: '32px', width: '100%', maxWidth: '1200px', margin: '0 auto', flexWrap: 'wrap', justifyContent: 'center' }}>
      
      {/* Sol Panel: Liderlik Tablosu */}
      <div style={{ flex: '1', minWidth: '200px', maxWidth: '300px', display: 'flex', flexDirection: 'column', gap: '16px', order: window.innerWidth < 768 ? 3 : 1 }}>
        <Leaderboard 
          players={Object.values(room.players)} 
          roomStatus={room.status} 
          awardedPlayers={awardedPlayers} 
        />
      </div>

      {/* Merkez: Oyun Tahtası veya Tur Sonuçları */}
      <div style={{ flex: '1', minWidth: '320px', maxWidth: '500px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', order: window.innerWidth < 768 ? 1 : 2 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', color: currentPlayer?.color, margin: 0 }}>{currentPlayer?.nickname}</h2>
            <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Oda: {room.id}</span>
          </div>
          <button className="btn btn-secondary" onClick={handleLeave} style={{ padding: '8px 12px' }}>
            <LogOut size={16} /> Ayrıl
          </button>
        </div>

        {room.status === 'ROUND_END' ? (
          <RoundResults 
            players={Object.values(room.players)}
            isHost={currentPlayer?.isHost}
            onNextRound={() => socket.emit('start_game', room.id)}
            solution={gameState.solution}
            onPlayerAwarded={(playerId) => setAwardedPlayers(prev => new Set(prev).add(playerId))}
          />
        ) : (
          <>
            <Board
              guesses={gameState.guesses}
              currentGuess={gameState.currentGuess}
              solution={gameState.solution}
              invalidRow={invalidRow}
              evaluateGuess={evaluateGuess}
              maxGuesses={MAX_GUESSES}
              wordLength={WORD_LENGTH}
            />

            <div style={{ marginTop: '16px', width: '100%' }}>
              <Keyboard
                onKeyPress={onKeyPress}
                guesses={gameState.guesses}
                solution={gameState.solution}
                evaluateGuess={evaluateGuess}
                language={room.language}
              />
            </div>
          </>
        )}
      </div>
      
      {/* Sağ Panel: Odanın Rakipleri */}
      <div style={{ flex: '1', minWidth: '200px', maxWidth: window.innerWidth < 768 ? '100%' : '300px', display: 'flex', flexDirection: 'column', gap: '16px', order: window.innerWidth < 768 ? 2 : 3 }}>
        <h3 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>Oyuncular ({opponents.length})</h3>
        {opponents.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Rakip bekleniyor...</div>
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
