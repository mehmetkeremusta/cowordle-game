import React, { useState, useEffect, useRef, useId, useMemo } from 'react';
import { socket } from '../services/socket';
import { Users, Plus, Globe, Lock, Timer, ArrowLeft, RefreshCw, ChevronRight, Filter, Zap, Flame, Ghost, Gauge, Shuffle, Sparkles, Swords, Gamepad2, AlertCircle, CheckCircle2, Copy } from 'lucide-react';
import Avatar from 'boring-avatars';
import toast from 'react-hot-toast';
import { translations, Language } from '../utils/translations';
import { RoomSettingsModal, RoomSettings } from './RoomSettingsModal';
import { NicknameModal } from './NicknameModal';
import { trackMatchFound } from '../services/analytics';
import { formatCountdownToNextUtcDay, formatDailyShareText, getUtcDateKey, loadDailyState } from '../utils/daily';
import { GameMode, Player, Room } from '../types';

import { GAME_MODES, MODE_LABELS } from '../utils/gameModes';

const PALETTE = ['#F43F5E', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#06B6D4', '#EC4899', '#EAB308'];
const ROOM_PREFIX = 'WDL-';

const formatJoinCode = (raw: string): string => {
  const upper = raw.toUpperCase().trim();
  const urlMatch = upper.match(/ROOM=(?:WDL-)?([A-Z0-9]{1,6})/);
  if (urlMatch) return `${ROOM_PREFIX}${urlMatch[1]}`;

  const doublePrefix = upper.match(/^WDL-?\s*WDL-([A-Z0-9]*)$/);
  if (doublePrefix) return `${ROOM_PREFIX}${doublePrefix[1].slice(0, 6)}`;

  if (upper.startsWith(ROOM_PREFIX)) {
    const suffix = upper.slice(ROOM_PREFIX.length).replace(/[^A-Z0-9]/g, '').slice(0, 6);
    return `${ROOM_PREFIX}${suffix}`;
  }

  if (upper === '' || upper === 'W' || upper === 'WD' || upper === 'WDL') {
    return ROOM_PREFIX;
  }

  const cleaned = upper.replace(/[^A-Z0-9]/g, '');
  const suffix = cleaned.startsWith('WDL') && cleaned.length > 3
    ? cleaned.slice(3, 9)
    : cleaned.slice(0, 6);
  return `${ROOM_PREFIX}${suffix}`;
};

interface LobbyProps {
  onJoinRoom: (room: Room, player: Player) => void;
  uiLanguage: Language;
}

interface PublicRoom {
  id: string;
  language: 'EN' | 'TR';
  status: Room['status'];
  playersCount: number;
  maxPlayers: number;
  roundDuration: number;
  maxGuesses: number;
  isHardMode: boolean;
  currentRound: number;
  totalRounds?: number;
  gameMode: GameMode;
  difficulty?: 'NORMAL' | 'HARDCORE';
}

type PartyMode = 'CLASSIC' | 'DUEL' | 'SECRET_WORD' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE';

type RoomResponse =
  | { success: true; room: Room; player: Player }
  | { success: false; error?: string };
type CheckRoomResponse =
  | { exists: true; language: 'EN' | 'TR'; isFull: boolean; status: Room['status']; isDaily?: boolean }
  | { exists: false };

export const Lobby: React.FC<LobbyProps> = ({ onJoinRoom, uiLanguage }) => {
  const t = translations[uiLanguage];

  const [viewMode, setViewMode] = useState<'MAIN' | 'PUBLIC_ROOMS' | 'MODES'>('MAIN');
  const [nickname, setNickname] = useState(() => localStorage.getItem('wordle_nickname') || '');
  const [isNickSet, setIsNickSet] = useState(() => !!localStorage.getItem('wordle_nickname'));
  const [publicRooms, setPublicRooms] = useState<PublicRoom[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [isQuickMatching, setIsQuickMatching] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [joinCode, setJoinCode] = useState(ROOM_PREFIX);
  const [error, setError] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joinErrorSeq, setJoinErrorSeq] = useState(0);
  const [isJoiningByCode, setIsJoiningByCode] = useState(false);
  const joinInputRef = useRef<HTMLInputElement>(null);
  const joinErrorRef = useRef<HTMLDivElement>(null);
  const joinErrorId = useId();
  const [initialMode, setInitialMode] = useState<GameMode>('CLASSIC');
  const [modeFilter, setModeFilter] = useState<GameMode | 'ALL'>('ALL');
  const [durationFilter, setDurationFilter] = useState('ALL');
  const [styleFilter, setStyleFilter] = useState('ALL');
  const [modalState, setModalState] = useState<{ isOpen: boolean; isPublic: boolean }>({ isOpen: false, isPublic: false });
  const [showNickModal, setShowNickModal] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const deepLinkHandled = useRef(false);
  const [dailyDateKey, setDailyDateKey] = useState(() => getUtcDateKey());
  const [dailySyncTick, setDailySyncTick] = useState(0);
  const [dailyCountdown, setDailyCountdown] = useState(() => formatCountdownToNextUtcDay(uiLanguage));
  const dailyState = useMemo(() => loadDailyState(uiLanguage), [uiLanguage, dailyDateKey, dailySyncTick]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key.startsWith('cowordle_daily_v1_')) {
        setDailySyncTick(tick => tick + 1);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    setDailyCountdown(formatCountdownToNextUtcDay(uiLanguage));
    if (!dailyState?.completed) return;
    const timer = setInterval(() => {
      const nextKey = getUtcDateKey();
      if (nextKey !== dailyDateKey) {
        setDailyDateKey(nextKey);
      }
      setDailyCountdown(formatCountdownToNextUtcDay(uiLanguage));
    }, 1000);
    return () => clearInterval(timer);
  }, [dailyState?.completed, dailyDateKey, uiLanguage]);

  const persistSession = (roomId: string, player: { sessionToken?: string }) => {
    if (player.sessionToken) localStorage.setItem(`cowordle_session_${roomId}`, player.sessionToken);
  };

  const [selectedLangFilter, setSelectedLangFilter] = useState<'ALL' | 'TR' | 'EN'>('ALL');

  const fetchPublicRooms = () => {
    setIsRefreshing(true);
    socket.timeout(8000).emit('get_public_rooms', (timeoutErr: Error | null, rooms?: PublicRoom[]) => {
      setIsRefreshing(false);
      if (timeoutErr) return;
      setPublicRooms(rooms || []);
    });
  };

  useEffect(() => {
    fetchPublicRooms();

    const onPublicRoomsUpdated = (rooms: PublicRoom[]) => {
      setPublicRooms(rooms || []);
    };

    socket.on('public_rooms_updated', onPublicRoomsUpdated);
    socket.on('connect', fetchPublicRooms);
    return () => {
      socket.off('public_rooms_updated', onPublicRoomsUpdated);
      socket.off('connect', fetchPublicRooms);
    };
  }, []);

  const requireNickname = (action: () => void) => {
    const currentNickname = localStorage.getItem('wordle_nickname') || nickname;
    if (isNickSet && currentNickname.trim()) {
      action();
    } else {
      setPendingAction(() => action);
      setShowNickModal(true);
    }
  };

  useEffect(() => {
    setError('');
    setJoinError('');
  }, [viewMode]);

  const handleOpenModal = (isPublic: boolean) => {
    setError('');
    setJoinError('');
    setInitialMode('CLASSIC');
    setModalState({ isOpen: true, isPublic });
  };

  const handleCreateRoom = (settings: RoomSettings) => {
    setError('');
    setIsCreating(true);
    const currentNickname = localStorage.getItem('wordle_nickname') || nickname;
    socket.timeout(8000).emit('create_room', { 
      nickname: currentNickname.trim(), 
      isPublic: settings.isPublic, 
      language: settings.language,
      roundDuration: settings.roundDuration,
      maxGuesses: settings.maxGuesses,
      isHardMode: settings.isHardMode,
      gameMode: settings.gameMode,
      difficulty: settings.difficulty,
      isTeamPlay: settings.isTeamPlay,
      chatEnabled: settings.chatEnabled,
    }, (timeoutErr: Error | null, response?: RoomResponse) => {
      setIsCreating(false);
      if (timeoutErr || !response) {
        setError(uiLanguage === 'TR' ? 'Sunucuya ulaşılamadı. Lütfen tekrar deneyin.' : 'Could not reach server. Please retry.');
        return;
      }
      if (response.success) {
        setModalState({ isOpen: false, isPublic: false });
        persistSession(response.room.id, response.player);
        onJoinRoom(response.room, response.player);
      } else {
        setError(response.error || t.errCreateFailed);
      }
    });
  };

  const handleCreateDailyRoom = () => {
    const existingDaily = loadDailyState(uiLanguage);
    if (existingDaily?.completed) {
      setDailyDateKey(getUtcDateKey());
      return;
    }
    setError('');
    setIsCreating(true);
    const currentNickname = localStorage.getItem('wordle_nickname') || nickname;
    socket.timeout(8000).emit('create_room', { 
      nickname: currentNickname.trim(), 
      isPublic: false, 
      language: uiLanguage, 
      isDaily: true,
      savedGuesses: existingDaily && existingDaily.guesses.length > 0 ? existingDaily.guesses : undefined,
    }, (timeoutErr: Error | null, response?: RoomResponse) => {
      setIsCreating(false);
      if (timeoutErr || !response) {
        setError(uiLanguage === 'TR' ? 'Sunucuya ulaşılamadı. Lütfen tekrar deneyin.' : 'Could not reach server. Please retry.');
        return;
      }
      if (response.success) {
        persistSession(response.room.id, response.player);
        onJoinRoom(response.room, response.player);
      } else {
        setError(response.error || t.errCreateFailed);
      }
    });
  };

  const keepCaretAfterPrefix = (el: HTMLInputElement) => {
    const start = el.selectionStart ?? ROOM_PREFIX.length;
    const end = el.selectionEnd ?? ROOM_PREFIX.length;
    if (start < ROOM_PREFIX.length) {
      el.setSelectionRange(ROOM_PREFIX.length, Math.max(ROOM_PREFIX.length, end));
    }
  };

  const handleJoinCodeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    const start = el.selectionStart ?? ROOM_PREFIX.length;
    const end = el.selectionEnd ?? ROOM_PREFIX.length;
    if (e.key === 'Home') {
      e.preventDefault();
      el.setSelectionRange(ROOM_PREFIX.length, e.shiftKey ? end : ROOM_PREFIX.length);
    } else if (e.key === 'ArrowLeft' && start <= ROOM_PREFIX.length && end <= ROOM_PREFIX.length) {
      e.preventDefault();
      el.setSelectionRange(ROOM_PREFIX.length, ROOM_PREFIX.length);
    } else if (e.key === 'Backspace' && start <= ROOM_PREFIX.length && end <= ROOM_PREFIX.length) {
      e.preventDefault();
    }
  };

  const handleJoinCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = formatJoinCode(e.target.value);
    setJoinCode(next);
    if (joinError) setJoinError('');
    if (next === ROOM_PREFIX) {
      requestAnimationFrame(() => {
        joinInputRef.current?.setSelectionRange(ROOM_PREFIX.length, ROOM_PREFIX.length);
      });
    }
  };

  const reportJoinCodeError = (msg: string) => {
    setJoinError(msg);
    setJoinErrorSeq(seq => seq + 1);
    requestAnimationFrame(() => {
      const input = joinInputRef.current;
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
      joinErrorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const handleJoinRoom = (roomId: string, source: 'code' | 'list' = 'code') => {
    const setTargetError = (msg: string) => {
      if (source === 'code') {
        reportJoinCodeError(msg);
      } else {
        setError(msg);
      }
    };

    const normalizedRoomId = roomId.trim().toUpperCase();
    if (!normalizedRoomId || normalizedRoomId === ROOM_PREFIX) {
      setTargetError(t.errInvalidCode);
      return;
    }
    setError('');
    setJoinError('');
    if (source === 'code') setIsJoiningByCode(true);

    // Check room first before joining
    socket.timeout(8000).emit('check_room', normalizedRoomId, (checkTimeoutErr: Error | null, checkRes?: CheckRoomResponse) => {
      if (checkTimeoutErr || !checkRes) {
        if (source === 'code') setIsJoiningByCode(false);
        setTargetError(uiLanguage === 'TR' ? 'Sunucuya ulaşılamadı. Lütfen tekrar deneyin.' : 'Could not reach server. Please retry.');
        return;
      }
      if (!checkRes.exists) {
        if (source === 'code') setIsJoiningByCode(false);
        setTargetError(t.errRoomNotFound);
        return;
      }
      if (checkRes.isDaily && loadDailyState(checkRes.language)?.completed) {
        if (source === 'code') setIsJoiningByCode(false);
        setTargetError(
          uiLanguage === 'TR'
            ? "Bugünün kelimesini zaten tamamladın. Yeni kelime UTC 00:00'da!"
            : "You already completed today's Daily Word. Next word at UTC 00:00!",
        );
        return;
      }
      if (checkRes.language && checkRes.language !== uiLanguage) {
        const warningMsg = t.langWarning.replace('{roomLang}', checkRes.language);
        if (!window.confirm(warningMsg)) {
          if (source === 'code') setIsJoiningByCode(false);
          return;
        }
      }

      const currentNickname = localStorage.getItem('wordle_nickname') || nickname;
      const sessionToken = localStorage.getItem(`cowordle_session_${normalizedRoomId}`) || undefined;
      socket.timeout(8000).emit('join_room', { roomId: normalizedRoomId, nickname: currentNickname.trim(), sessionToken }, (joinTimeoutErr: Error | null, response?: RoomResponse) => {
        if (source === 'code') setIsJoiningByCode(false);
        if (joinTimeoutErr || !response) {
          setTargetError(uiLanguage === 'TR' ? 'Sunucuya ulaşılamadı. Lütfen tekrar deneyin.' : 'Could not reach server. Please retry.');
          return;
        }
        if (response.success) {
          persistSession(response.room.id, response.player);
          const url = new URL(window.location.href);
          if (url.searchParams.get('room')?.toUpperCase() === normalizedRoomId) {
            url.searchParams.delete('room');
            window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
          }
          onJoinRoom(response.room, response.player);
        } else {
          setTargetError(response.error || t.errJoinFailed);
        }
      });
    });
  };

  const handleQuickMatch = () => {
    setError('');
    setIsQuickMatching(true);
    const currentNickname = localStorage.getItem('wordle_nickname') || nickname;
    socket.timeout(8000).emit('quick_match', { nickname: currentNickname.trim(), language: uiLanguage }, (timeoutErr: Error | null, response?: RoomResponse) => {
      setIsQuickMatching(false);
      if (timeoutErr || !response) {
        setError(uiLanguage === 'TR' ? 'Sunucuya ulaşılamadı. Lütfen tekrar deneyin.' : 'Could not reach server. Please retry.');
        return;
      }
      if (!response.success) {
        setError(response.error || (uiLanguage === 'TR' ? 'Eşleşme başlatılamadı.' : 'Could not start matchmaking.'));
        return;
      }
      persistSession(response.room.id, response.player);
      trackMatchFound(Object.keys(response.room.players ?? {}).length);
      onJoinRoom(response.room, response.player);
    });
  };

  const openPartyMode = (mode: Exclude<PartyMode, 'CLASSIC'>) => {
    requireNickname(() => {
      setInitialMode(mode);
      setModalState({ isOpen: true, isPublic: false });
    });
  };

  useEffect(() => {
    if (deepLinkHandled.current) return;
    const url = new URL(window.location.href);
    const roomCode = url.searchParams.get('room')?.trim().toUpperCase();
    if (!roomCode) return;
    deepLinkHandled.current = true;
    url.searchParams.delete('room');
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    setJoinCode(formatJoinCode(roomCode));
    requireNickname(() => handleJoinRoom(roomCode));
  }, []);

  if (modalState.isOpen) {
    return (
      <div className="glass-card lobby-container" style={{ width: '100%', maxWidth: '600px', margin: '0 auto', textAlign: 'center', position: 'relative' }}>
        {error && (
          <div style={{ backgroundColor: '#EF4444', color: '#fff', padding: '12px', borderRadius: '8px', marginBottom: '16px', fontWeight: 'bold' }}>
            {error}
          </div>
        )}
        <RoomSettingsModal
          isOpen={modalState.isOpen}
          initialMode={initialMode}
          isPublic={modalState.isPublic}
          isCreating={isCreating}
          uiLanguage={uiLanguage}
          onClose={() => {
            setError('');
            setModalState({ isOpen: false, isPublic: false });
          }}
          onCreate={handleCreateRoom}
        />
      </div>
    );
  }

  const filteredRooms = publicRooms.filter(room => (selectedLangFilter === 'ALL' || room.language === selectedLangFilter)
    && (modeFilter === 'ALL' || room.gameMode === modeFilter)
    && (durationFilter === 'ALL' || String(room.roundDuration) === durationFilter)
    && (styleFilter === 'ALL' || (styleFilter === 'HARDCORE' ? room.difficulty === 'HARDCORE' : styleFilter === 'HARD' ? room.isHardMode : !room.isHardMode && room.difficulty !== 'HARDCORE')));

  const modeCopy = uiLanguage === 'TR'
    ? {
        title: 'Oyun Modları',
        subtitle: 'Hızlı Klasik maçlardan arkadaş grubuna özel parti modlarına kadar oyun tarzını seç.',
        classic: ['Klasik Yarış', '5 tur boyunca aynı kelimeyi en az tahminle çöz.', 'Ana arenada ayarla'],
        duel: ['1v1 Düello', 'Sırayla tahmin yap; baskı altında rakibini alt et.', 'Ana arenada ayarla'],
        secret: ['Gizli Kelime', 'Kelimeyi sen seç, arkadaşların çözmeye çalışsın.', 'Ana arenada ayarla'],
        rush: ['Word Rush', 'Süre dolmadan mümkün olduğunca çok kelime çöz.', 'Ana arenada ayarla'],
        survival: ['Hayatta Kalma', 'Doğru harflerle süre kazan, oyunda kalan son kişi ol.', 'Ana arenada ayarla'],
        relay: ['Bayrak Yarışı', 'Takım arkadaşlarınla sırayla ortak tahtayı tamamla.', 'Ana arenada ayarla'],
        stable: 'ANA',
        beta: 'PARTİ',
        note: 'Tüm modlar bu sitede oynanır. Açık veya özel oda kurabilir; Hard, Hardcore ve takım ayarlarını seçebilirsin.',
      }
    : {
        title: 'Game Modes',
        subtitle: 'Choose anything from instant Classic matchmaking to party modes built for friend groups.',
        classic: ['Classic Race', 'Solve the same word in fewer guesses across five rounds.', 'Configure in the main arena'],
        duel: ['1v1 Duel', 'Take turns guessing and outplay your opponent under pressure.', 'Configure in the main arena'],
        secret: ['Secret Word', 'Pick the word and challenge your friends to solve it.', 'Configure in the main arena'],
        rush: ['Word Rush', 'Solve as many words as possible before time runs out.', 'Configure in the main arena'],
        survival: ['Survival', 'Earn time with good clues and be the last player standing.', 'Configure in the main arena'],
        relay: ['Relay Race', 'Take turns with teammates to complete a shared board.', 'Configure in the main arena'],
        stable: 'CORE',
        beta: 'PARTY',
        note: 'All modes run on this site, in public or private rooms, with Hard, Hardcore and team options.',
      };

  const modeCards = [
    { id: 'CLASSIC' as const, Icon: Gamepad2, accent: '#22C55E', copy: modeCopy.classic },
    { id: 'DUEL' as const, Icon: Swords, accent: '#F43F5E', copy: modeCopy.duel },
    { id: 'SECRET_WORD' as const, Icon: Ghost, accent: '#8B5CF6', copy: modeCopy.secret },
    { id: 'WORD_RUSH' as const, Icon: Gauge, accent: '#3B82F6', copy: modeCopy.rush },
    { id: 'SURVIVAL' as const, Icon: Flame, accent: '#F59E0B', copy: modeCopy.survival },
    { id: 'RELAY_RACE' as const, Icon: Shuffle, accent: '#06B6D4', copy: modeCopy.relay },
  ];

  if (viewMode === 'MODES') {
    return (
      <div className="glass-card lobby-container" style={{ width: '100%', maxWidth: '680px', margin: '0 auto', textAlign: 'center', position: 'relative' }}>
        <NicknameModal
          isOpen={showNickModal}
          uiLanguage={uiLanguage}
          initialNickname={nickname}
          onClose={() => { setShowNickModal(false); setPendingAction(null); }}
          onSave={(newNick) => {
            setNickname(newNick);
            setIsNickSet(true);
            localStorage.setItem('wordle_nickname', newNick);
            setShowNickModal(false);
            if (pendingAction) {
              pendingAction();
              setPendingAction(null);
            }
          }}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setViewMode('MAIN')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}
          >
            <ArrowLeft size={17} aria-hidden="true" /> {t.backToMainLobby}
          </button>
        </div>

        <Sparkles size={34} color="var(--color-present)" aria-hidden="true" />
        <h2 style={{ margin: '10px 0 7px', fontSize: '1.8rem' }}>{modeCopy.title}</h2>
        <p style={{ color: 'var(--text-secondary)', margin: '0 auto 24px', maxWidth: 560, lineHeight: 1.5 }}>{modeCopy.subtitle}</p>

        <div className="mode-center-grid">
          {modeCards.map(({ id, Icon, accent, copy }) => (
            <button
              key={id}
              type="button"
              className="mode-center-card"
              style={{ '--mode-accent': accent } as React.CSSProperties}
              onClick={() => id === 'CLASSIC'
                ? requireNickname(() => handleOpenModal(false))
                : openPartyMode(id)}
            >
              <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <Icon size={26} color={accent} aria-hidden="true" />
                <span className={`badge ${id === 'CLASSIC' ? 'badge-success' : 'badge-info'}`}>
                  {id === 'CLASSIC' ? modeCopy.stable : modeCopy.beta}
                </span>
              </div>
              <strong style={{ marginTop: 12, fontSize: '1.05rem' }}>{copy[0]}</strong>
              <p>{copy[1]}</p>
              <span className="mode-action">{copy[2]} →</span>
            </button>
          ))}
        </div>

        <p style={{ margin: '18px 0 0', padding: 13, border: '1px solid var(--border-card)', borderRadius: 10, color: 'var(--text-muted)', fontSize: '0.82rem', lineHeight: 1.45 }}>
          {modeCopy.note}
        </p>
      </div>
    );
  }

  // --- 🌐 AÇIK ODALAR SAYFASI (Dedicated Public Rooms View) ---
  if (viewMode === 'PUBLIC_ROOMS') {
    return (
      <div className="glass-card lobby-container" style={{ width: '100%', maxWidth: '600px', margin: '0 auto', textAlign: 'center', position: 'relative' }}>
        
        {/* Üst Bar: Geri Dön & Başlık & Yenile */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', marginBottom: '20px', gap: '10px' }}>
          <button 
            type="button"
            className="btn btn-secondary" 
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 12px', fontSize: '0.88rem' }} 
            onClick={() => setViewMode('MAIN')}
          >
            <ArrowLeft size={16} aria-hidden="true" /> {t.backToMainLobby}
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Users size={20} color="var(--color-accent)" aria-hidden="true" />
            <h2 style={{ fontSize: '1.35rem', margin: 0, fontWeight: 'bold' }}>{t.publicRoomsTitle}</h2>
            <span style={{ 
              backgroundColor: 'var(--bg-card)', 
              color: 'var(--color-accent)', 
              padding: '2px 8px', 
              borderRadius: '4px', 
              fontSize: '0.85rem', 
              fontWeight: 'bold' 
            }}>
              {publicRooms.length}
            </span>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={fetchPublicRooms}
            disabled={isRefreshing}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 12px', fontSize: '0.88rem' }}
            title={t.refreshRooms}
          >
            <RefreshCw size={15} className={isRefreshing ? 'spin-icon' : undefined} aria-hidden="true" />
            <span>{t.refreshRooms}</span>
          </button>
        </div>

        {error && (
          <div style={{ backgroundColor: 'var(--color-absent)', color: '#fff', padding: '12px', borderRadius: '4px', marginBottom: '20px' }}>
            {error}
          </div>
        )}

        {/* Sadece Nickname modalı açık odalarda da gerekecek, ViewMode içinde de state'i paylaşacağız */}
        <NicknameModal 
          isOpen={showNickModal}
          uiLanguage={uiLanguage}
          initialNickname={nickname}
          onClose={() => { setShowNickModal(false); setPendingAction(null); }}
          onSave={(newNick) => {
            setNickname(newNick);
            setIsNickSet(true);
            localStorage.setItem('wordle_nickname', newNick);
            setShowNickModal(false);
            if (pendingAction) {
              pendingAction();
              setPendingAction(null);
            }
          }}
        />

        {/* Classic odalar için yalnızca kelime dili filtresi gerekir. */}
        <div style={{
          marginBottom: '20px',
          padding: '16px',
          backgroundColor: 'var(--bg-tile-empty)',
          borderRadius: '4px',
          border: '1px solid var(--border-card)',
          boxShadow: 'none',
        }}>
          <div className="public-rooms-filter-col">
              <span style={{ 
                fontSize: '0.85rem', 
                color: 'var(--text-secondary)', 
                fontWeight: 'bold', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '6px' 
              }}>
                <Globe size={15} color="var(--color-accent)" />
                {t.language}
              </span>
              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: 'repeat(3, 1fr)', 
                gap: '4px', 
                width: '100%',
                backgroundColor: 'var(--bg-main)', 
                padding: '4px', 
                borderRadius: '4px', 
                border: '1px solid var(--border-card)' 
              }}>
                {(['ALL', 'TR', 'EN'] as const).map(lang => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setSelectedLangFilter(lang)}
                    style={{
                      padding: '8px 4px',
                      borderRadius: '4px',
                      fontSize: '0.85rem',
                      fontWeight: 'bold',
                      border: 'none',
                      cursor: 'pointer',
                      backgroundColor: selectedLangFilter === lang ? 'var(--color-primary)' : 'transparent',
                      color: selectedLangFilter === lang ? '#fff' : 'var(--text-muted)',
                      transition: 'all 0.15s ease',
                      textAlign: 'center'
                    }}
                  >
                    {lang === 'ALL' ? t.filterAll : lang}
                  </button>
                ))}
              </div>
          </div>
        </div>

        <div className="room-filters">
          <label>{t.gameMode}<select aria-label={uiLanguage === 'TR' ? 'Mod filtresi' : 'Mode filter'} value={modeFilter} onChange={e => setModeFilter(e.target.value as GameMode | 'ALL')}>
            <option value="ALL">{t.filterAll}</option>{GAME_MODES.map(mode => <option key={mode} value={mode}>{MODE_LABELS[uiLanguage][mode]}</option>)}
          </select></label>
          <label>{uiLanguage === 'TR' ? 'Süre' : 'Duration'}<select aria-label={uiLanguage === 'TR' ? 'Süre filtresi' : 'Duration filter'} value={durationFilter} onChange={e => setDurationFilter(e.target.value)}>
            <option value="ALL">{t.filterAll}</option>{[60,90,120,150,180,86400].map(time => <option key={time} value={time}>{time === 86400 ? '∞' : time + 's'}</option>)}
          </select></label>
          <label>{uiLanguage === 'TR' ? 'Zorluk' : 'Difficulty'}<select aria-label={uiLanguage === 'TR' ? 'Zorluk filtresi' : 'Difficulty filter'} value={styleFilter} onChange={e => setStyleFilter(e.target.value)}>
            <option value="ALL">{t.filterAll}</option><option value="NORMAL">Normal</option><option value="HARD">Hard</option><option value="HARDCORE">Hardcore</option>
          </select></label>
        </div>
        {/* Açık Odalar Listesi */}
        <div style={{ textAlign: 'left', marginBottom: '24px' }}>
          {publicRooms.length === 0 ? (
            <div style={{ 
              padding: '36px 20px', 
              backgroundColor: 'var(--bg-tile-empty)', 
              borderRadius: '4px', 
              textAlign: 'center', 
              color: 'var(--text-muted)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '16px',
              border: '1px dashed var(--border-card)'
            }}>
              <Globe size={40} color="var(--text-muted)" opacity={0.6} />
              <div>
                <p style={{ margin: '0 0 6px 0', fontSize: '1.05rem', color: 'var(--text-secondary)', fontWeight: 'bold' }}>
                  {t.noPublicRooms}
                </p>
                <p style={{ margin: 0, fontSize: '0.85rem' }}>
                  {t.noPublicRoomsSub}
                </p>
              </div>
              <button
                className="btn btn-primary"
                style={{ padding: '10px 20px', display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.95rem' }}
                onClick={() => requireNickname(() => handleOpenModal(true))}
                disabled={isCreating}
              >
                <Globe size={18} />
                <span>{t.publicRoom}</span>
              </button>
            </div>
          ) : filteredRooms.length === 0 ? (
            <div style={{ 
              padding: '32px 20px', 
              backgroundColor: 'var(--bg-tile-empty)', 
              borderRadius: '4px', 
              textAlign: 'center', 
              color: 'var(--text-muted)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px',
              border: '1px dashed var(--border-card)'
            }}>
              <Filter size={32} color="var(--text-muted)" opacity={0.6} />
              <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-secondary)' }}>
                {t.filterNoMatch}
              </p>
              <button
                className="btn btn-secondary"
                style={{ padding: '6px 14px', fontSize: '0.85rem' }}
                onClick={() => {
                  setSelectedLangFilter('ALL');
                  setModeFilter('ALL'); setDurationFilter('ALL'); setStyleFilter('ALL');
                }}
              >
                {t.clearFilters}
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '350px', overflowY: 'auto', paddingRight: '4px' }}>
              {filteredRooms.map(room => (
                <div 
                  key={room.id} 
                  style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '12px',
                    padding: '14px 16px', 
                    backgroundColor: 'var(--bg-tile-empty)', 
                    borderRadius: '4px',
                    border: '1px solid var(--border-card)',
                    transition: 'all 0.2s ease',
                    boxShadow: 'none',
                    minWidth: 0,
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: '1 1 200px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                      <strong style={{ fontSize: '1.1rem', color: 'var(--text-primary)', letterSpacing: '0.5px' }}>
                        {room.id}
                      </strong>
                      <span style={{ 
                        fontSize: '0.75rem', 
                        padding: '2px 8px', 
                        borderRadius: '4px', 
                        border: '1px solid var(--border-card)',
                        color: 'var(--text-secondary)',
                        fontWeight: 'bold' 
                      }}>
                        {room.language}
                      </span>
                      <span className="badge badge-info">{MODE_LABELS[uiLanguage][room.gameMode ?? 'CLASSIC']}</span>
                      {(room.status === 'PLAYING' || room.status === 'ROUND_END') && (
                        <span className="badge badge-success">
                          {room.gameMode === 'WORD_RUSH'
                            ? (uiLanguage === 'TR' ? 'Oyunda' : 'Live')
                            : (uiLanguage === 'TR'
                                ? `Oyunda • Tur ${room.currentRound}/${room.totalRounds ?? 5}`
                                : `Live • R${room.currentRound}/${room.totalRounds ?? 5}`)}
                        </span>
                      )}
                      {room.isHardMode && <span className="badge badge-warning">{uiLanguage === 'TR' ? 'Zor' : 'Hard'}</span>}
                      {room.difficulty === 'HARDCORE' && <span className="badge badge-danger">Hardcore</span>}
                    </div>
                    <div style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <span>👥 {room.playersCount}/{room.maxPlayers} {t.players}</span>
                      <span>•</span>
                      <span>⏱️ {room.roundDuration === 86400 ? '∞' : room.roundDuration + ' ' + t.seconds}</span>
                      <span>•</span>
                      <span>{room.maxGuesses} {uiLanguage === 'TR' ? 'hak' : 'guesses'}</span>
                    </div>
                  </div>
                  <button 
                    type="button"
                    className="btn btn-primary"
                    style={{ padding: '10px 18px', fontSize: '0.92rem', fontWeight: 'bold', flexShrink: 0 }}
                    onClick={() => requireNickname(() => handleJoinRoom(room.id, 'list'))}
                    disabled={room.playersCount >= room.maxPlayers}
                  >
                    {room.playersCount >= room.maxPlayers ? 'Dolu' : t.join}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Koda Göre Katıl (Hızlı Giriş) */}
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            requireNickname(() => handleJoinRoom(joinCode, 'code'));
          }}
          style={{ textAlign: 'left', marginTop: '24px', paddingTop: '20px', borderTop: '1px solid var(--border-card)' }}
        >
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', fontSize: '1rem', color: 'var(--text-secondary)' }}>
            <Plus size={18} aria-hidden="true" />
            <span>{t.joinByCode}</span>
          </h3>
          <div style={{ display: 'flex', gap: '10px', width: '100%', minWidth: 0 }}>
            <input 
              ref={joinInputRef}
              type="text" 
              value={joinCode}
              aria-label={t.joinByCode}
              aria-invalid={joinError ? 'true' : 'false'}
              aria-describedby={joinError ? joinErrorId : undefined}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              onFocus={(e) => keepCaretAfterPrefix(e.currentTarget)}
              onClick={(e) => keepCaretAfterPrefix(e.currentTarget)}
              onKeyDown={handleJoinCodeKeyDown}
              onChange={handleJoinCodeChange}
              placeholder={t.joinByCodePlaceholder}
              className={`custom-input${joinError ? ' custom-input-invalid' : ''}`}
              style={{
                flex: 1,
                minWidth: 0,
                width: '100%',
                boxSizing: 'border-box',
                padding: '12px 14px',
                borderRadius: 'var(--radius-md)',
                fontSize: '1.05rem',
                textTransform: 'uppercase',
                textAlign: 'center'
              }}
            />
            <button 
              type="submit"
              className="btn btn-primary"
              disabled={isJoiningByCode}
              style={{ padding: '12px 20px', fontSize: '1rem', flexShrink: 0 }}
            >
              {t.join}
            </button>
          </div>
          {joinError && (
            <div key={joinErrorSeq} ref={joinErrorRef} id={joinErrorId} className="join-code-error animate-shake">
              <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
              <span>{joinError}</span>
            </div>
          )}
        </form>

      </div>
    );
  }

  // --- 🏠 ANA LOBİ EKRANI (Main Lobby View) ---
  return (
    <div className="glass-card lobby-container" style={{ width: '100%', maxWidth: '600px', margin: '0 auto', textAlign: 'center', position: 'relative' }}>
      
      <NicknameModal 
        isOpen={showNickModal}
        uiLanguage={uiLanguage}
        initialNickname={nickname}
        onClose={() => { setShowNickModal(false); setPendingAction(null); }}
        onSave={(newNick) => {
          setNickname(newNick);
          setIsNickSet(true);
          localStorage.setItem('wordle_nickname', newNick);
          setShowNickModal(false);
          if (pendingAction) {
            pendingAction();
            setPendingAction(null);
          }
        }}
      />

      {/* Sağ Üst Kullanıcı Profili (Sadece Nickset ise Göster) */}
      {isNickSet && (
        <div className="lobby-nick-pill" style={{
          position: 'absolute',
          top: '20px',
          right: '20px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '6px 12px',
          backgroundColor: 'var(--bg-tile-empty)',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--border-card)',
          cursor: 'pointer',
          transition: 'all 0.2s ease'
        }}
        onClick={() => setShowNickModal(true)}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = 'var(--color-accent)';
          e.currentTarget.style.backgroundColor = 'var(--bg-secondary)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = 'var(--border-card)';
          e.currentTarget.style.backgroundColor = 'var(--bg-tile-empty)';
        }}
        title="Takma adı değiştir"
        >
          <Avatar size={24} name={nickname} variant="beam" colors={PALETTE} />
          <span style={{ fontSize: '0.9rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>{nickname}</span>
        </div>
      )}

      <h2 style={{ fontSize: '2rem', marginBottom: '8px', marginTop: '16px' }}>CoWordle</h2>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '32px', fontSize: '1.05rem' }}>
        {uiLanguage === 'TR' ? "Arkadaşlarınla oyna veya Günün Kelimesi'ni çöz." : "Play with friends or solve the Daily Word."}
      </p>

      {error && (
        <div style={{ backgroundColor: '#EF4444', color: '#fff', padding: '12px', borderRadius: '8px', marginBottom: '24px', fontWeight: 'bold' }}>
          {error}
        </div>
      )}

      <button
        type="button"
        className="btn btn-primary"
        style={{
          width: '100%',
          marginBottom: '16px',
          padding: '18px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '10px',
          fontSize: '1.15rem',
        }}
        onClick={() => requireNickname(handleQuickMatch)}
        disabled={isQuickMatching || isCreating}
      >
        <Zap size={24} aria-hidden="true" />
        {isQuickMatching
          ? (uiLanguage === 'TR' ? 'Eşleşme aranıyor…' : 'Finding a match…')
          : (uiLanguage === 'TR' ? 'Hızlı Eşleş' : 'Quick Match')}
      </button>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '-6px 0 24px' }}>
        {uiLanguage === 'TR' ? 'Uygun bir açık odaya katıl veya otomatik oda oluştur.' : 'Join an available public room or create one automatically.'}
      </p>

      <button
        type="button"
        className="btn room-create-btn"
        onClick={() => setViewMode('MODES')}
        style={{
          width: '100%',
          marginBottom: '18px',
          padding: '20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px',
          borderColor: 'var(--color-present)',
          background: 'color-mix(in srgb, var(--color-present) 10%, var(--bg-tile-empty))',
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left' }}>
          <Sparkles size={29} color="var(--color-present)" aria-hidden="true" />
          <span>
            <strong style={{ display: 'block', fontSize: '1.16rem' }}>
              {uiLanguage === 'TR' ? 'Tüm Oyun Modları' : 'Explore Game Modes'}
            </strong>
            <small style={{ display: 'block', marginTop: 4, color: 'var(--text-secondary)', fontSize: '0.82rem' }}>
              {uiLanguage === 'TR' ? 'Düello, Gizli Kelime, Word Rush, Survival ve Relay' : 'Duel, Secret Word, Word Rush, Survival and Relay'}
            </small>
          </span>
        </span>
        <ChevronRight size={22} aria-hidden="true" />
      </button>

      {/* Günün Kelimesi Kartı */}
      {dailyState?.completed ? (
        <div
          className="room-create-btn"
          style={{
            width: '100%',
            marginBottom: '24px',
            padding: '22px 20px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '10px',
            borderColor: dailyState.solved ? 'var(--color-correct)' : 'var(--border-card)',
            background: dailyState.solved
              ? 'color-mix(in srgb, var(--color-correct) 10%, var(--bg-tile-empty))'
              : 'var(--bg-tile-empty)',
            cursor: 'default',
            transform: 'none',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <CheckCircle2 size={28} color="var(--color-correct)" aria-hidden="true" />
            <span style={{ fontSize: '1.35rem', fontWeight: 'bold' }}>
              {uiLanguage === 'TR' ? 'Günün Kelimesi' : 'Daily Word'}
            </span>
            <span className={`badge ${dailyState.solved ? 'badge-success' : 'badge-info'}`}>
              {dailyState.solved
                ? (uiLanguage === 'TR'
                    ? `Çözüldü • ${dailyState.attempts}/${dailyState.maxGuesses}`
                    : `Solved • ${dailyState.attempts}/${dailyState.maxGuesses}`)
                : (uiLanguage === 'TR'
                    ? `Tamamlandı • X/${dailyState.maxGuesses}`
                    : `Completed • X/${dailyState.maxGuesses}`)}
            </span>
          </div>
          <span style={{ fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
            {uiLanguage === 'TR'
              ? `Bugünkü hakkını kullandın. Yeni kelime: ${dailyCountdown}`
              : `Completed for today. Next word in: ${dailyCountdown}`}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: '8px 16px', fontSize: '0.88rem', marginTop: '4px' }}
            onClick={() => {
              const text = formatDailyShareText(dailyState, uiLanguage);
              navigator.clipboard?.writeText(text)
                .then(() => toast.success(t.copiedToClipboard || (uiLanguage === 'TR' ? 'Panoya kopyalandı!' : 'Copied!')))
                .catch(() => toast.error(uiLanguage === 'TR' ? 'Kopyalama başarısız.' : 'Copy failed.'));
            }}
          >
            <Copy size={15} aria-hidden="true" />
            <span>{uiLanguage === 'TR' ? 'Sonucu Kopyala' : 'Copy Result'}</span>
          </button>
        </div>
      ) : (
        <button 
          type="button"
          className="btn room-create-btn"
          style={{ 
            width: '100%',
            marginBottom: '24px',
            padding: '24px 20px', 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            gap: '12px',
          }}
          onClick={() => requireNickname(() => handleCreateDailyRoom())}
          disabled={isCreating}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Timer size={32} aria-hidden="true" />
            <span style={{ fontSize: '1.4rem', fontWeight: 'bold' }}>
              {uiLanguage === 'TR' ? 'Günün Kelimesi' : 'Daily Word'}
            </span>
          </div>
          <span style={{ fontSize: '0.95rem', opacity: 0.8, fontWeight: 'normal' }}>
            {dailyState && dailyState.guesses.length > 0
              ? (uiLanguage === 'TR'
                  ? `Kaldığın yerden devam et (${dailyState.guesses.length}/${dailyState.maxGuesses} tahmin).`
                  : `Resume where you left off (${dailyState.guesses.length}/${dailyState.maxGuesses} guesses).`)
              : (uiLanguage === 'TR'
                  ? 'Bugünün özel kelimesini zaman baskısı olmadan çöz.'
                  : 'Solve today\'s special word at your own pace.')}
          </span>
        </button>
      )}

      {/* Oda Kurma Kartları */}
      <div className="room-create-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginBottom: '32px' }}>
        <button 
          className="btn room-create-btn"
          style={{ 
            padding: '32px 20px', 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            gap: '16px',
          }}
          onClick={() => requireNickname(() => handleOpenModal(false))}
          disabled={isCreating}
        >
          <Lock size={36} />
          <span style={{ fontSize: '1.3rem', fontWeight: 'bold' }}>{t.privateRoom}</span>
          <span style={{ fontSize: '0.9rem', opacity: 0.8, fontWeight: 'normal' }}>{t.privateRoomDesc}</span>
        </button>
        
        <button 
          className="btn room-create-btn"
          style={{ 
            padding: '32px 20px', 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            gap: '16px',
          }}
          onClick={() => requireNickname(() => handleOpenModal(true))}
          disabled={isCreating}
        >
          <Globe size={36} />
          <span style={{ fontSize: '1.3rem', fontWeight: 'bold' }}>{t.publicRoom}</span>
          <span style={{ fontSize: '0.9rem', opacity: 0.8, fontWeight: 'normal' }}>{t.publicRoomDesc}</span>
        </button>
      </div>

      {/* 🚀 Oda Kur Kartlarının Altında: Açık Odalar Sayfasına Geçiş Butonu */}
      <div style={{ marginBottom: '24px' }}>
        <button
          type="button"
          className="btn"
          onClick={() => setViewMode('PUBLIC_ROOMS')}
          style={{
            width: '100%',
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: 'var(--bg-tile-empty)',
            border: '1px solid var(--border-card)',
            borderRadius: '4px',
            color: 'var(--text-primary)',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            boxShadow: 'none',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'var(--text-primary)';
            e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'var(--border-card)';
            e.currentTarget.style.backgroundColor = 'var(--bg-tile-empty)';
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '4px',
              backgroundColor: 'var(--bg-card)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-accent)'
            }}>
              <Users size={22} />
            </div>
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontWeight: 'bold', fontSize: '1.05rem' }}>{t.viewPublicRooms}</div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                {publicRooms.length > 0
                  ? t.activeRoomsCount.replace('{count}', publicRooms.length.toString())
                  : t.noPublicRooms}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {publicRooms.length > 0 && (
              <span style={{
                backgroundColor: 'var(--color-correct)',
                color: '#fff',
                padding: '3px 10px',
                borderRadius: '4px',
                fontSize: '0.8rem',
                fontWeight: 'bold'
              }}>
                {publicRooms.length}
              </span>
            )}
            <ChevronRight size={20} color="var(--text-muted)" />
          </div>
        </button>
      </div>

      {/* Koda Göre Katıl */}
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          requireNickname(() => handleJoinRoom(joinCode, 'code'));
        }}
        style={{ textAlign: 'left', marginBottom: '32px' }}
      >
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
          <Plus size={20} aria-hidden="true" />
          <span>{t.joinByCode}</span>
        </h3>
        <div style={{ display: 'flex', gap: '10px', width: '100%', minWidth: 0 }}>
          <input 
            ref={joinInputRef}
            type="text" 
            value={joinCode}
            aria-label={t.joinByCode}
            aria-invalid={joinError ? 'true' : 'false'}
            aria-describedby={joinError ? joinErrorId : undefined}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            onFocus={(e) => keepCaretAfterPrefix(e.currentTarget)}
            onClick={(e) => keepCaretAfterPrefix(e.currentTarget)}
            onKeyDown={handleJoinCodeKeyDown}
            onChange={handleJoinCodeChange}
            placeholder={t.joinByCodePlaceholder}
            className={`custom-input${joinError ? ' custom-input-invalid' : ''}`}
            style={{
              flex: 1,
              minWidth: 0,
              width: '100%',
              boxSizing: 'border-box',
              padding: '12px 14px',
              borderRadius: 'var(--radius-md)',
              fontSize: '1.05rem',
              textTransform: 'uppercase',
              textAlign: 'center'
            }}
          />
          <button 
            type="submit"
            className="btn btn-primary"
            disabled={isJoiningByCode}
            style={{ padding: '12px 20px', fontSize: '1rem', flexShrink: 0 }}
          >
            {t.join}
          </button>
        </div>
        {joinError && (
          <div key={joinErrorSeq} ref={joinErrorRef} id={joinErrorId} className="join-code-error animate-shake">
            <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>{joinError}</span>
          </div>
        )}
      </form>
    </div>
  );
};
