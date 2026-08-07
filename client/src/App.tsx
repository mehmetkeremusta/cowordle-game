import React, { useEffect, useState } from 'react';
import { socket, measureLatency } from './services/socket';
import { Wifi, WifiOff, Zap, Volume2, VolumeX, ArrowLeft } from 'lucide-react';
import { useWordle } from './hooks/useWordle';
import { Board } from './components/Board';
import { Keyboard } from './components/Keyboard';
import { Lobby } from './components/Lobby';
import { RoomLobby } from './components/RoomLobby';
import { MultiplayerGame } from './components/MultiplayerGame';
import { toggleMute, getMuted } from './services/audio';

type ViewMode = 'LOBBY' | 'ROOM_LOBBY' | 'GAME_SINGLE' | 'GAME_MULTI';

export const App: React.FC = () => {
  const [isConnected, setIsConnected] = useState<boolean>(socket.connected);
  const [latency, setLatency] = useState<number | null>(null);
  const [isMuted, setIsMuted] = useState(getMuted());

  const [viewMode, setViewMode] = useState<ViewMode>('LOBBY');
  const [currentRoom, setCurrentRoom] = useState<any>(null);
  const [currentPlayer, setCurrentPlayer] = useState<any>(null);

  const { gameState, invalidRow, evaluateGuess, onKeyPress, resetGame, MAX_GUESSES, WORD_LENGTH } = useWordle();

  useEffect(() => {
    const onConnect = () => {
      setIsConnected(true);
      handlePing();
    };

    const onDisconnect = () => {
      setIsConnected(false);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    if (socket.connected) {
      onConnect();
    }

    const interval = setInterval(() => {
      if (socket.connected) {
        handlePing();
      }
    }, 4000);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      clearInterval(interval);
    };
  }, []);

  const handlePing = async () => {
    const ms = await measureLatency();
    setLatency(ms);
  };

  const handleMuteToggle = () => {
    setIsMuted(toggleMute());
  };

  const handleJoinRoom = (room: any, player: any) => {
    setCurrentRoom(room);
    setCurrentPlayer(player);
    setViewMode('ROOM_LOBBY');
  };

  const handlePlaySinglePlayer = () => {
    setViewMode('GAME_SINGLE');
  };

  const handleLeaveRoom = () => {
    setCurrentRoom(null);
    setCurrentPlayer(null);
    setViewMode('LOBBY');
  };

  const handleGameStart = () => {
    setViewMode('GAME_MULTI');
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', padding: '24px 16px' }}>
      {/* Header */}
      <header style={{
        maxWidth: '1000px',
        width: '100%',
        margin: '0 auto 16px auto',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '10px',
            background: 'linear-gradient(135deg, #22C55E 0%, #16A34A 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.4rem',
            fontWeight: '900',
            color: '#FFFFFF',
            boxShadow: '0 4px 15px rgba(34, 197, 94, 0.4)'
          }}>
            W
          </div>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: '800', lineHeight: 1.2 }}>
              Co<span style={{ color: 'var(--color-accent)' }}>Wordle</span>
            </h1>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Faz 4: Lobi Motoru
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button onClick={handleMuteToggle} className="btn btn-secondary" style={{ padding: '6px 10px' }}>
            {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          {isConnected ? (
            <div className="badge badge-success animate-pulse-glow">
              <Wifi size={14} />
              <span>Bağlandı</span>
            </div>
          ) : (
            <div className="badge badge-danger">
              <WifiOff size={14} />
              <span>Bağlantı Kesildi</span>
            </div>
          )}

          {latency !== null && (
            <div className="badge badge-info font-mono">
              <Zap size={14} />
              <span>{latency} ms</span>
            </div>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '24px' }}>
        
        {viewMode === 'LOBBY' && (
          <Lobby onJoinRoom={handleJoinRoom} onPlaySinglePlayer={handlePlaySinglePlayer} />
        )}

        {viewMode === 'ROOM_LOBBY' && (
          <RoomLobby 
            room={currentRoom} 
            player={currentPlayer} 
            onLeaveRoom={handleLeaveRoom} 
            onGameStart={handleGameStart} 
          />
        )}

        {viewMode === 'GAME_SINGLE' && (
          <div style={{ maxWidth: '600px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div>
              <button className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 12px' }} onClick={() => setViewMode('LOBBY')}>
                <ArrowLeft size={16} /> Lobiye Dön
              </button>
            </div>
            
            <Board
              guesses={gameState.guesses}
              currentGuess={gameState.currentGuess}
              solution={gameState.solution}
              invalidRow={invalidRow}
              evaluateGuess={evaluateGuess}
              maxGuesses={MAX_GUESSES}
              wordLength={WORD_LENGTH}
            />

            <Keyboard
              onKeyPress={onKeyPress}
              guesses={gameState.guesses}
              solution={gameState.solution}
              evaluateGuess={evaluateGuess}
            />

            {gameState.isGameOver && (
              <div className="glass-card" style={{ padding: '24px', textAlign: 'center', marginTop: '16px' }}>
                <h2 style={{ fontSize: '1.5rem', marginBottom: '8px', color: gameState.isGameWon ? 'var(--color-correct)' : 'var(--color-present)' }}>
                  {gameState.isGameWon ? 'Tebrikler!' : 'Oyun Bitti!'}
                </h2>
                <p style={{ fontSize: '1.1rem' }}>
                  Günün kelimesi: <strong style={{ color: 'var(--text-primary)' }}>{gameState.solution}</strong>
                </p>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: '8px', marginBottom: '16px' }}>
                  (Not: Bu istatistik cihazınıza kaydedilmiştir)
                </p>
                <button className="btn btn-primary" onClick={resetGame}>
                  Yeniden Oyna (Test)
                </button>
              </div>
            )}
          </div>
        )}

        {viewMode === 'GAME_MULTI' && (
          <MultiplayerGame
            room={currentRoom}
            player={currentPlayer}
            onLeaveRoom={handleLeaveRoom}
          />
        )}

      </main>
    </div>
  );
};
