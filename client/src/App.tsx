import React, { useEffect, useState, useRef } from 'react';
import { socket, measureLatency, wakeSocketServer } from './services/socket';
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
import toast, { Toaster } from 'react-hot-toast';

type ViewMode = 'LOBBY' | 'ROOM_LOBBY' | 'GAME_SINGLE' | 'GAME_MULTI';
const SinglePlayerGame = React.lazy(() => import('./components/SinglePlayerGame').then(module => ({ default: module.SinglePlayerGame })));
const ACTIVE_SESSION_KEY = 'cowordle_active_session';

export const App: React.FC = () => {
  const [isConnected, setIsConnected] = useState<boolean>(socket.connected);
  const [latency, setLatency] = useState<number | null>(null);
  const [isMuted, setIsMuted] = useState(getMuted());
  const [connectionWaitSeconds, setConnectionWaitSeconds] = useState(0);

  const [viewMode, setViewMode] = useState<ViewMode>('LOBBY');
  const [currentRoom, setCurrentRoom] = useState<any>(null);
  const [currentPlayer, setCurrentPlayer] = useState<any>(null);
  const activeRoomRef = useRef(false);
  const resumePendingRef = useRef(false);
  activeRoomRef.current = currentRoom !== null;
  
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isStatsOpen, setIsStatsOpen] = useState(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [isColorblind, setIsColorblind] = useState<boolean>(() => localStorage.getItem('wordle_colorblind') === 'true');
  const [theme, setTheme] = useState<'dark' | 'light' | 'system'>(() => (localStorage.getItem('wordle_theme') as any) || 'dark');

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

  const [uiLanguage, setUiLanguage] = useState<Language>(() => (localStorage.getItem('wordle_language') as Language) || 'TR');
  
  const handleSetUiLanguage = (lang: Language) => {
    setUiLanguage(lang);
    localStorage.setItem('wordle_language', lang);
  };

  const t = translations[uiLanguage] || translations['TR'];

  useEffect(() => {
    const onConnect = () => {
      setIsConnected(true);
      handlePing();
      const stored = localStorage.getItem(ACTIVE_SESSION_KEY);
      if (!stored || resumePendingRef.current) return;
      try {
        const { roomId, sessionToken } = JSON.parse(stored);
        if (typeof roomId !== 'string' || typeof sessionToken !== 'string') throw new Error('Invalid session');
        resumePendingRef.current = true;
        const requestedSocketId = socket.id;
        socket.timeout(10000).emit('resume_room', { roomId, sessionToken }, (error: Error | null, response: { success?: boolean; room?: unknown; player?: unknown }) => {
          if (socket.id !== requestedSocketId || localStorage.getItem(ACTIVE_SESSION_KEY) !== stored) return;
          resumePendingRef.current = false;
          if (error || !response?.success || !response.room || !response.player) {
            if (socket.connected) {
              localStorage.removeItem(ACTIVE_SESSION_KEY);
              if (activeRoomRef.current) {
                setCurrentRoom(null);
                setCurrentPlayer(null);
                setViewMode('LOBBY');
                toast.error('Oda oturumu sona erdi. Yeniden katılabilirsin.');
              }
            }
            return;
          }
          const room = response.room as { status: string };
          setCurrentRoom(room);
          setCurrentPlayer(response.player);
          setViewMode(room.status === 'LOBBY' ? 'ROOM_LOBBY' : 'GAME_MULTI');
        });
      } catch {
        localStorage.removeItem(ACTIVE_SESSION_KEY);
      }
    };

    const onDisconnect = () => {
      setIsConnected(false);
      setLatency(null);
      resumePendingRef.current = false;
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
      if (socket.connected && document.visibilityState === 'visible') {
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

  useEffect(() => {
    if (isConnected) {
      setConnectionWaitSeconds(0);
      return;
    }

    const timer = window.setInterval(() => {
      setConnectionWaitSeconds((seconds) => seconds + 1);
    }, 1000);

    // Waking the health endpoint makes cold starts explicit and gives the
    // Socket.IO reconnect loop a ready server to attach to afterwards.
    void wakeSocketServer().then((isHealthy) => {
      if (isHealthy && !socket.connected) {
        socket.connect();
      }
    });

    return () => window.clearInterval(timer);
  }, [isConnected]);

  const retryConnection = () => {
    setConnectionWaitSeconds(0);
    if (!socket.connected) {
      socket.connect();
    }
    void wakeSocketServer().then((isHealthy) => {
      if (isHealthy && !socket.connected) {
        socket.connect();
      }
    });
  };

  const handlePing = async () => {
    const ms = await measureLatency();
    setLatency(ms);
  };

  const handleMuteToggle = () => {
    setIsMuted(toggleMute());
  };

  const handleJoinRoom = (room: any, player: any) => {
    if (room?.id && player?.sessionToken) {
      localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify({ roomId: room.id, sessionToken: player.sessionToken }));
    }
    setCurrentRoom(room);
    setCurrentPlayer(player);
    if (room.status === 'PLAYING' || room.status === 'GAME_OVER') {
      setViewMode('GAME_MULTI');
    } else {
      setViewMode('ROOM_LOBBY');
    }
  };

  const handleLeaveRoom = () => {
    localStorage.removeItem(ACTIVE_SESSION_KEY);
    setCurrentRoom(null);
    setCurrentPlayer(null);
    setViewMode('LOBBY');
  };

  const handleGameStart = () => {
    setViewMode('GAME_MULTI');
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
        <div className="header-logo-group" style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }} onClick={() => setViewMode('LOBBY')}>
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
          <button onClick={() => setIsTutorialOpen(true)} className="btn btn-secondary" style={{ padding: '6px 10px', color: 'var(--text-primary)' }} title={t.howToPlay || 'Nasıl Oynanır'}>
            <HelpCircle size={18} />
          </button>
          <button onClick={() => setIsStatsOpen(true)} className="btn btn-secondary" style={{ padding: '6px 10px', color: 'var(--text-primary)' }} title={t.statistics || 'İstatistikler'}>
            <BarChart3 size={18} />
          </button>
          <button onClick={() => setIsSettingsOpen(true)} className="btn btn-secondary" style={{ padding: '6px 10px', color: 'var(--text-primary)' }}>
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

        {viewMode === 'ROOM_LOBBY' && (
          <RoomLobby 
            room={currentRoom} 
            player={currentPlayer} 
            onLeaveRoom={handleLeaveRoom} 
            onGameStart={handleGameStart} 
          />
        )}

        {viewMode === 'GAME_SINGLE' && (
          <React.Suspense fallback={<p role="status">{uiLanguage === 'TR' ? 'Oyun yükleniyor…' : 'Loading game…'}</p>}>
          <SinglePlayerGame 
            onBackToLobby={() => setViewMode('LOBBY')}
          />
          </React.Suspense>
        )}

        {viewMode === 'GAME_MULTI' && (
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

      {!isConnected && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed', left: '16px', right: '16px', bottom: '16px',
            maxWidth: '620px', margin: '0 auto', padding: '16px 18px',
            backgroundColor: 'rgba(24,24,27,0.96)',
            border: '1px solid var(--border-card)', borderRadius: '12px',
            boxShadow: '0 16px 48px rgba(0,0,0,0.45)',
            display: 'flex', alignItems: 'center', gap: '14px',
            zIndex: 9999, color: 'var(--text-primary)'
          }}
        >
          <WifiOff
            size={28}
            color="var(--color-accent)"
            style={{ flexShrink: 0, animation: 'pop 1s infinite alternate' }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <strong style={{ display: 'block', marginBottom: '4px' }}>
              {uiLanguage === 'TR'
                ? (connectionWaitSeconds < 8 ? 'Oyun sunucusuna bağlanılıyor…' : 'Ücretsiz oyun sunucusu uyandırılıyor…')
                : (connectionWaitSeconds < 8 ? 'Connecting to the game server…' : 'Waking the free game server…')}
            </strong>
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              {uiLanguage === 'TR'
                ? `İlk bağlantı 30–60 saniye sürebilir. Sayfayı kapatma. (${connectionWaitSeconds} sn)`
                : `The first connection can take 30–60 seconds. Keep this page open. (${connectionWaitSeconds}s)`}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={retryConnection}
            style={{ flexShrink: 0, padding: '8px 12px' }}
          >
            {uiLanguage === 'TR' ? 'Yeniden Dene' : 'Retry'}
          </button>
        </div>
      )}
    </div>
  );
};
