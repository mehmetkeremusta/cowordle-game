import React, { useEffect, useState } from 'react';
import { socket, measureLatency } from './services/socket';
import { Wifi, WifiOff, Zap, Volume2, VolumeX } from 'lucide-react';
import { Lobby } from './components/Lobby';
import { RoomLobby } from './components/RoomLobby';
import { MultiplayerGame } from './components/MultiplayerGame';
import { SinglePlayerGame } from './components/SinglePlayerGame';
import { toggleMute, getMuted } from './services/audio';
import { translations, Language } from './utils/translations';

type ViewMode = 'LOBBY' | 'ROOM_LOBBY' | 'GAME_SINGLE' | 'GAME_MULTI';

export const App: React.FC = () => {
  const [isConnected, setIsConnected] = useState<boolean>(socket.connected);
  const [latency, setLatency] = useState<number | null>(null);
  const [isMuted, setIsMuted] = useState(getMuted());

  const [viewMode, setViewMode] = useState<ViewMode>('LOBBY');
  const [currentRoom, setCurrentRoom] = useState<any>(null);
  const [currentPlayer, setCurrentPlayer] = useState<any>(null);

  const uiLanguage = (localStorage.getItem('wordle_language') as Language) || 'TR';
  const effectiveLang = (currentRoom?.language || uiLanguage) as Language;
  const t = translations[effectiveLang] || translations['TR'];

  useEffect(() => {
    const onConnect = () => {
      setIsConnected(true);
      handlePing();
    };

    const onDisconnect = () => {
      setIsConnected(false);
    };

    const onRoomUpdated = (updatedRoom: any) => {
      setCurrentRoom(updatedRoom);
      if (updatedRoom.status === 'PLAYING') {
        setViewMode('GAME_MULTI');
      }
    };

    const onGameStarted = () => {
      setViewMode('GAME_MULTI');
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room_updated', onRoomUpdated);
    socket.on('game_started', onGameStarted);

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
      socket.off('room_updated', onRoomUpdated);
      socket.off('game_started', onGameStarted);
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
    <div className="app-container" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', padding: '24px 16px' }}>
      {/* Header Bar */}
      <header className="app-header" style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingBottom: '16px',
        borderBottom: '1px solid var(--border-color)',
        marginBottom: '8px',
        flexWrap: 'wrap',
        gap: '16px'
      }}>
        <div className="header-logo-group" style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }} onClick={() => setViewMode('LOBBY')}>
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
            boxShadow: '0 4px 15px rgba(34, 197, 94, 0.4)',
            flexShrink: 0
          }}>
            W
          </div>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: '800', lineHeight: 1.2 }}>
              Co<span style={{ color: 'var(--color-accent)' }}>Wordle</span>
            </h1>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              {t.headerSubtitle}
            </p>
          </div>
        </div>

        <div className="header-badges-group" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button onClick={handleMuteToggle} className="btn btn-secondary" style={{ padding: '6px 10px' }}>
            {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          {isConnected ? (
            <div className="badge badge-success animate-pulse-glow">
              <Wifi size={14} />
              <span>{t.connected}</span>
            </div>
          ) : (
            <div className="badge badge-danger">
              <WifiOff size={14} />
              <span>{t.disconnected}</span>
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
          <SinglePlayerGame onBackToLobby={() => setViewMode('LOBBY')} />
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
