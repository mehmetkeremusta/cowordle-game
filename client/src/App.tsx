import { trackDisconnect, trackGameStart } from './services/analytics';
import React, { useEffect, useRef, useState } from 'react';
import { socket, measureLatency } from './services/socket';
import { Wifi, WifiOff, Zap } from 'lucide-react';
import { Lobby } from './components/Lobby';
import { RoomLobby } from './components/RoomLobby';
import { MultiplayerGame } from './components/MultiplayerGame';
import { toggleMute, getMuted } from './services/audio';
import { translations, Language } from './utils/translations';
import { SettingsModal } from './components/SettingsModal';
import { StatsModal } from './components/StatsModal';
import { TutorialModal } from './components/TutorialModal';
import { Settings, BarChart3, HelpCircle } from 'lucide-react';
import { Toaster } from 'react-hot-toast';
import { Player, Room } from './types';

const SinglePlayerGame = React.lazy(() => import('./components/SinglePlayerGame').then(module => ({
  default: module.SinglePlayerGame,
})));

type ViewMode = 'LOBBY' | 'ROOM_LOBBY' | 'GAME_SINGLE' | 'GAME_MULTI';
type Theme = 'dark' | 'light' | 'system';
interface JoinResponse { success: boolean; room: Room; player: Player; }

export const App: React.FC = () => {
  const [isConnected, setIsConnected] = useState<boolean>(socket.connected);
  const [latency, setLatency] = useState<number | null>(null);
  const [isMuted, setIsMuted] = useState(getMuted());

  const [viewMode, setViewMode] = useState<ViewMode>('LOBBY');
  const [currentRoom, setCurrentRoom] = useState<Room | null>(null);
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);
  const currentRoomRef = useRef<Room | null>(null);
  const currentPlayerRef = useRef<Player | null>(null);
  
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isStatsOpen, setIsStatsOpen] = useState(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [isColorblind, setIsColorblind] = useState<boolean>(() => localStorage.getItem('wordle_colorblind') === 'true');
  const [theme, setTheme] = useState<Theme>(() => {
    const storedTheme = localStorage.getItem('wordle_theme');
    return storedTheme === 'light' || storedTheme === 'system' || storedTheme === 'dark' ? storedTheme : 'dark';
  });

  useEffect(() => {
    localStorage.setItem('wordle_theme', theme);
    if (theme === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
    } else if (theme === 'dark') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
        document.documentElement.setAttribute('data-theme', 'light');
      } else {
        document.documentElement.removeAttribute('data-theme');
      }
    }
  }, [theme]);

  useEffect(() => {
    if (isColorblind) {
      document.body.classList.add('colorblind-mode');
    } else {
      document.body.classList.remove('colorblind-mode');
    }
    localStorage.setItem('wordle_colorblind', String(isColorblind));
  }, [isColorblind]);

  const [uiLanguage, setUiLanguage] = useState<Language>(() => {
    const storedLanguage = localStorage.getItem('wordle_language');
    if (storedLanguage === 'TR' || storedLanguage === 'EN') return storedLanguage;
    return navigator.language.toLocaleLowerCase().startsWith('tr') ? 'TR' : 'EN';
  });
  
  const handleSetUiLanguage = (lang: Language) => {
    setUiLanguage(lang);
    localStorage.setItem('wordle_language', lang);
  };

  useEffect(() => {
    document.documentElement.lang = uiLanguage.toLocaleLowerCase();
    localStorage.setItem('wordle_language', uiLanguage);
  }, [uiLanguage]);

  const t = translations[uiLanguage] || translations['TR'];

  useEffect(() => {
    const onConnect = () => {
      setIsConnected(true);
      const activeRoom = currentRoomRef.current;
      const activePlayer = currentPlayerRef.current;
      const sessionToken = activeRoom?.id
        ? localStorage.getItem(`cowordle_session_${activeRoom.id}`)
        : null;
      if (activeRoom?.id && activePlayer?.nickname && sessionToken) {
        socket.emit('join_room', {
          roomId: activeRoom.id,
          nickname: activePlayer.nickname,
          sessionToken,
        }, (response: JoinResponse) => {
          if (!response.success) return;
          currentRoomRef.current = response.room;
          currentPlayerRef.current = response.player;
          setCurrentRoom(response.room);
          setCurrentPlayer(response.player);
        });
      }
      handlePing();
    };

    const onDisconnect = () => {
      trackDisconnect();
      setIsConnected(false);
    };

    const onRoomUpdated = (updatedRoom: Room) => {
      if (currentRoomRef.current && updatedRoom.id !== currentRoomRef.current.id) return;
      currentRoomRef.current = updatedRoom;
      setCurrentRoom(updatedRoom);
      if (updatedRoom.status !== 'LOBBY') {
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

  const handleJoinRoom = (room: Room, player: Player) => {
    currentRoomRef.current = room;
    currentPlayerRef.current = player;
    setCurrentRoom(room);
    setCurrentPlayer(player);
    if (room.status !== 'LOBBY') {
      setViewMode('GAME_MULTI');
    } else {
      setViewMode('ROOM_LOBBY');
    }
  };

  const handleLeaveRoom = () => {
    if (currentRoomRef.current?.id) {
      localStorage.removeItem(`cowordle_session_${currentRoomRef.current.id}`);
    }
    currentRoomRef.current = null;
    currentPlayerRef.current = null;
    setCurrentRoom(null);
    setCurrentPlayer(null);
    setViewMode('LOBBY');
  };

  const handleGameStart = () => {
    if (currentRoom) trackGameStart(currentRoom.gameMode ?? 'CLASSIC', currentRoom.isPublic);
    setViewMode('GAME_MULTI');
  };

  const handleLogoClick = () => {
    if (currentRoom) socket.emit('leave_room', currentRoom.id);
    handleLeaveRoom();
  };

  return (
    <div className="app-container" style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', padding: '24px 16px' }}>
      <Toaster position="top-center" toastOptions={{ style: { background: 'var(--bg-card)', color: 'var(--text-primary)', border: '1px solid var(--border-card)' } }} />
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
        <div
          className="header-logo-group"
          role="button"
          tabIndex={0}
          aria-label={uiLanguage === 'TR' ? 'Ana lobiye dön' : 'Return to main lobby'}
          style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}
          onClick={handleLogoClick}
          onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              handleLogoClick();
            }
          }}
        >
            <div style={{
              width: '42px',
              height: '42px',
              borderRadius: '10px',
              background: 'var(--color-correct)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              fontWeight: '900',
              fontSize: '1.6rem',
              letterSpacing: '-1px'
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
          <button aria-label={t.howToPlay || 'Nasıl Oynanır'} onClick={() => setIsTutorialOpen(true)} className="btn btn-secondary" style={{ padding: '6px 10px', color: 'var(--text-primary)' }} title={t.howToPlay || 'Nasıl Oynanır'}>
            <HelpCircle size={18} />
          </button>
          <button aria-label={t.statistics || 'İstatistikler'} onClick={() => setIsStatsOpen(true)} className="btn btn-secondary" style={{ padding: '6px 10px', color: 'var(--text-primary)' }} title={t.statistics || 'İstatistikler'}>
            <BarChart3 size={18} />
          </button>
          <button aria-label={uiLanguage === 'TR' ? 'Ayarlar' : 'Settings'} title={uiLanguage === 'TR' ? 'Ayarlar' : 'Settings'} onClick={() => setIsSettingsOpen(true)} className="btn btn-secondary" style={{ padding: '6px 10px', color: 'var(--text-primary)' }}>
            <Settings size={18} />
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
          <Lobby 
            onJoinRoom={handleJoinRoom} 
            
            uiLanguage={uiLanguage}
          />
        )}

        {viewMode === 'ROOM_LOBBY' && currentRoom && currentPlayer && (
          <RoomLobby 
            room={currentRoom} 
            player={currentPlayer} 
            onLeaveRoom={handleLeaveRoom} 
            onGameStart={handleGameStart} 
          />
        )}

        {viewMode === 'GAME_SINGLE' && (
          <React.Suspense fallback={<div className="glass-card" style={{ margin: 'auto', padding: 32 }}>{uiLanguage === 'TR' ? 'Oyun yükleniyor…' : 'Loading game…'}</div>}>
            <SinglePlayerGame
              onBackToLobby={() => setViewMode('LOBBY')}
            />
          </React.Suspense>
        )}

        {viewMode === 'GAME_MULTI' && currentRoom && currentPlayer && (
          <MultiplayerGame
            room={currentRoom}
            player={currentPlayer}
            onLeaveRoom={handleLeaveRoom}
          />
        )}

        <SettingsModal 
          isOpen={isSettingsOpen} 
          onClose={() => setIsSettingsOpen(false)} 
          uiLanguage={uiLanguage}
          setUiLanguage={handleSetUiLanguage}
          isMuted={isMuted}
          toggleMute={handleMuteToggle}
          isColorblind={isColorblind}
          setIsColorblind={setIsColorblind}
          theme={theme}
          setTheme={setTheme}
        />

      <StatsModal
        isOpen={isStatsOpen}
        onClose={() => setIsStatsOpen(false)}
        uiLanguage={uiLanguage}
      />

      <TutorialModal
        isOpen={isTutorialOpen}
        onClose={() => setIsTutorialOpen(false)}
        uiLanguage={uiLanguage}
      />
      
      </main>

      <footer style={{ display: 'flex', justifyContent: 'center', gap: 18, padding: '20px 0 4px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
        <a href="/privacy.html" style={{ color: 'inherit' }}>Privacy</a>
        <a href="/terms.html" style={{ color: 'inherit' }}>Terms</a>
      </footer>

      {!isConnected && (
        <div style={{
          position: 'fixed', left: '50%', bottom: 16, transform: 'translateX(-50%)',
          backgroundColor: 'var(--bg-card)', border: '1px solid var(--color-absent)',
          display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', borderRadius: 999,
          zIndex: 1000, color: 'var(--text-primary)', boxShadow: 'var(--shadow-card)', whiteSpace: 'nowrap'
        }}>
          <WifiOff size={18} color="var(--color-absent)" />
          <span>{uiLanguage === 'TR' ? 'Bağlantı yeniden kuruluyor…' : 'Reconnecting…'}</span>
        </div>
      )}
    </div>
  );
};
