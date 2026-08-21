import React, { useState, useEffect, useRef } from 'react';
import { socket } from '../services/socket';
import { Users, Plus, Globe, Lock, Timer, ArrowLeft, RefreshCw, ChevronRight, Filter, Zap } from 'lucide-react';
import Avatar from 'boring-avatars';
import { translations, Language } from '../utils/translations';
import { RoomSettingsModal } from './RoomSettingsModal';
import { NicknameModal } from './NicknameModal';
import { trackMatchFound } from '../services/analytics';
import { Player, Room } from '../types';

const PALETTE = ['#F43F5E', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#06B6D4', '#EC4899', '#EAB308'];

interface LobbyProps {
  onJoinRoom: (room: Room, player: Player) => void;
  uiLanguage: Language;
}

interface PublicRoom {
  id: string;
  language: 'EN' | 'TR';
  gameMode: NonNullable<Room['gameMode']>;
  status: Room['status'];
  playersCount: number;
  maxPlayers: number;
  roundDuration: number;
  currentRound: number;
  difficulty?: Room['difficulty'];
  isHardMode?: boolean;
}

type RoomResponse =
  | { success: true; room: Room; player: Player }
  | { success: false; error?: string };
type CheckRoomResponse =
  | { exists: true; language: 'EN' | 'TR'; isFull: boolean; status: Room['status'] }
  | { exists: false };

export const Lobby: React.FC<LobbyProps> = ({ onJoinRoom, uiLanguage }) => {
  const t = translations[uiLanguage];

  const [viewMode, setViewMode] = useState<'MAIN' | 'PUBLIC_ROOMS'>('MAIN');
  const [nickname, setNickname] = useState(() => localStorage.getItem('wordle_nickname') || '');
  const [isNickSet, setIsNickSet] = useState(() => !!localStorage.getItem('wordle_nickname'));
  const [publicRooms, setPublicRooms] = useState<PublicRoom[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [isQuickMatching, setIsQuickMatching] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [modalState, setModalState] = useState<{ isOpen: boolean; isPublic: boolean }>({ isOpen: false, isPublic: false });
  const [showNickModal, setShowNickModal] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const deepLinkHandled = useRef(false);

  const persistSession = (roomId: string, player: { sessionToken?: string }) => {
    if (player.sessionToken) localStorage.setItem(`cowordle_session_${roomId}`, player.sessionToken);
  };

  // Filtreleme State'leri
  const [selectedLangFilter, setSelectedLangFilter] = useState<'ALL' | 'TR' | 'EN'>('ALL');
  const [selectedDurationFilter, setSelectedDurationFilter] = useState<'ALL' | number>('ALL');
  const [selectedGameModeFilter, setSelectedGameModeFilter] = useState<'ALL' | 'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE' | 'SECRET_WORD' | 'DUEL'>('ALL');

  const fetchPublicRooms = () => {
    setIsRefreshing(true);
    socket.emit('get_public_rooms', (rooms: PublicRoom[]) => {
      setPublicRooms(rooms || []);
      setIsRefreshing(false);
    });
  };

  useEffect(() => {
    fetchPublicRooms();

    const onPublicRoomsUpdated = (rooms: PublicRoom[]) => {
      setPublicRooms(rooms || []);
    };

    socket.on('public_rooms_updated', onPublicRoomsUpdated);
    return () => {
      socket.off('public_rooms_updated', onPublicRoomsUpdated);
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

  const handleOpenModal = (isPublic: boolean) => {
    setError('');
    setModalState({ isOpen: true, isPublic });
  };

  const handleCreateRoom = (settings: { 
    isPublic: boolean; 
    language: 'EN' | 'TR'; 
    roundDuration: number; 
    maxGuesses: number; 
    isHardMode: boolean; 
    gameMode: 'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE' | 'SECRET_WORD' | 'DUEL'; 
    isTeamPlay: boolean; 
    difficulty: 'NORMAL' | 'HARDCORE'; 
    chatEnabled: boolean 
  }) => {
    setIsCreating(true);
    const currentNickname = localStorage.getItem('wordle_nickname') || nickname;
    socket.emit('create_room', { 
      nickname: currentNickname.trim(), 
      isPublic: settings.isPublic, 
      language: settings.language, 
      roundDuration: settings.roundDuration,
      maxGuesses: settings.maxGuesses,
      isHardMode: settings.isHardMode,
      gameMode: settings.gameMode,
      isTeamPlay: settings.isTeamPlay,
      difficulty: settings.difficulty,
      chatEnabled: settings.chatEnabled
    }, (response: RoomResponse) => {
      setIsCreating(false);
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
    setIsCreating(true);
    const currentNickname = localStorage.getItem('wordle_nickname') || nickname;
    socket.emit('create_room', { 
      nickname: currentNickname.trim(), 
      isPublic: false, 
      language: uiLanguage, 
      roundDuration: 86400, // Süresiz (24 saat)
      maxGuesses: 6,
      isHardMode: false,
      gameMode: 'CLASSIC',
      isTeamPlay: false,
      difficulty: 'NORMAL',
      chatEnabled: false,
      isDaily: true
    }, (response: RoomResponse) => {
      setIsCreating(false);
      if (response.success) {
        persistSession(response.room.id, response.player);
        onJoinRoom(response.room, response.player);
      } else {
        setError(response.error || t.errCreateFailed);
      }
    });
  };

  const handleJoinRoom = (roomId: string) => {
    const normalizedRoomId = roomId.trim().toUpperCase();
    if (!normalizedRoomId) {
      setError(t.errInvalidCode);
      return;
    }
    setError('');

    // Check room first before joining
    socket.emit('check_room', normalizedRoomId, (checkRes: CheckRoomResponse) => {
      if (!checkRes.exists) {
        setError(t.errJoinFailed);
        return;
      }
      if (checkRes.language && checkRes.language !== uiLanguage) {
        const warningMsg = t.langWarning.replace('{roomLang}', checkRes.language);
        if (!window.confirm(warningMsg)) {
          return;
        }
      }

      const currentNickname = localStorage.getItem('wordle_nickname') || nickname;
      const sessionToken = localStorage.getItem(`cowordle_session_${normalizedRoomId}`) || undefined;
      socket.emit('join_room', { roomId: normalizedRoomId, nickname: currentNickname.trim(), sessionToken }, (response: RoomResponse) => {
        if (response.success) {
          persistSession(response.room.id, response.player);
          const url = new URL(window.location.href);
          if (url.searchParams.get('room')?.toUpperCase() === normalizedRoomId) {
            url.searchParams.delete('room');
            window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
          }
          onJoinRoom(response.room, response.player);
        } else {
          setError(response.error || t.errJoinFailed);
        }
      });
    });
  };

  const handleQuickMatch = () => {
    setError('');
    setIsQuickMatching(true);
    const currentNickname = localStorage.getItem('wordle_nickname') || nickname;
    socket.emit('quick_match', { nickname: currentNickname.trim(), language: uiLanguage }, (response: RoomResponse) => {
      setIsQuickMatching(false);
      if (!response.success) {
        setError(response.error || (uiLanguage === 'TR' ? 'Eşleşme başlatılamadı.' : 'Could not start matchmaking.'));
        return;
      }
      persistSession(response.room.id, response.player);
      trackMatchFound(Object.keys(response.room.players ?? {}).length);
      onJoinRoom(response.room, response.player);
    });
  };

  useEffect(() => {
    if (deepLinkHandled.current) return;
    const roomCode = new URLSearchParams(window.location.search).get('room')?.trim().toUpperCase();
    if (!roomCode) return;
    deepLinkHandled.current = true;
    setJoinCode(roomCode);
    requireNickname(() => handleJoinRoom(roomCode));
  }, []);

  if (modalState.isOpen) {
    return (
      <div className="glass-card lobby-container" style={{ width: '100%', maxWidth: '600px', margin: '0 auto', textAlign: 'center', position: 'relative' }}>
        <RoomSettingsModal
          isOpen={modalState.isOpen}
          isPublic={modalState.isPublic}
          isCreating={isCreating}
          uiLanguage={uiLanguage}
          onClose={() => setModalState({ isOpen: false, isPublic: false })}
          onCreate={handleCreateRoom}
        />
      </div>
    );
  }

  // Filtrelenmiş Odalar
  const filteredRooms = publicRooms.filter(room => {
    if (selectedLangFilter !== 'ALL' && room.language !== selectedLangFilter) {
      return false;
    }
    if (selectedDurationFilter !== 'ALL' && (room.roundDuration || 90) !== selectedDurationFilter) {
      return false;
    }
    if (selectedGameModeFilter !== 'ALL' && (room.gameMode || 'CLASSIC') !== selectedGameModeFilter) {
      return false;
    }
    return true;
  });

  // --- 🌐 AÇIK ODALAR SAYFASI (Dedicated Public Rooms View) ---
  if (viewMode === 'PUBLIC_ROOMS') {
    return (
      <div className="glass-card lobby-container" style={{ width: '100%', maxWidth: '600px', margin: '0 auto', textAlign: 'center', position: 'relative' }}>
        
        {/* Üst Bar: Geri Dön & Başlık & Yenile */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', gap: '12px' }}>
          <button 
            className="btn btn-secondary" 
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', fontSize: '0.9rem' }} 
            onClick={() => setViewMode('MAIN')}
          >
            <ArrowLeft size={16} /> {t.backToMainLobby}
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Users size={20} color="var(--color-accent)" />
            <h2 style={{ fontSize: '1.4rem', margin: 0, fontWeight: 'bold' }}>{t.publicRoomsTitle}</h2>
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
            className="btn btn-secondary"
            onClick={fetchPublicRooms}
            disabled={isRefreshing}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', fontSize: '0.9rem' }}
            title={t.refreshRooms}
          >
            <RefreshCw size={15} style={{ animation: isRefreshing ? 'spin 1s linear infinite' : 'none' }} />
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
          onClose={() => setShowNickModal(false)}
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

        {/* 🔍 Filtreleme Kartı (Dil & Süre Üstte, Seçenekler Altta) */}
        <div style={{
          marginBottom: '20px',
          padding: '16px',
          backgroundColor: 'var(--bg-tile-empty)',
          borderRadius: '4px',
          border: '1px solid var(--border-card)',
          boxShadow: 'none',
        }}>
          <div className="public-rooms-filter-grid">
            {/* 1. Dil Filtresi Sütunu */}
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

            {/* Dikey Ayırıcı Çizgi */}
            <div 
              className="public-rooms-filter-divider" 
              style={{
                width: '1.5px',
                minWidth: '1.5px',
                backgroundColor: 'var(--bg-card)',
                borderRadius: '4px',
                alignSelf: 'stretch',
                margin: '2px 4px'
              }}
            />

            {/* 2. Süre Filtresi Sütunu */}
            <div className="public-rooms-filter-col">
              <span style={{ 
                fontSize: '0.85rem', 
                color: 'var(--text-secondary)', 
                fontWeight: 'bold', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '6px' 
              }}>
                <Timer size={15} color="var(--color-accent)" />
                {t.roundDuration}
              </span>
              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: 'repeat(4, 1fr)', 
                gap: '4px', 
                width: '100%',
                backgroundColor: 'var(--bg-main)', 
                padding: '4px', 
                borderRadius: '4px', 
                border: '1px solid var(--border-card)' 
              }}>
                {(['ALL', 90, 120, 150] as const).map(dur => (
                  <button
                    key={dur}
                    type="button"
                    onClick={() => setSelectedDurationFilter(dur)}
                    style={{
                      padding: '8px 2px',
                      borderRadius: '4px',
                      fontSize: '0.85rem',
                      fontWeight: 'bold',
                      border: 'none',
                      cursor: 'pointer',
                      backgroundColor: selectedDurationFilter === dur ? 'var(--color-primary)' : 'transparent',
                      color: selectedDurationFilter === dur ? '#fff' : 'var(--text-muted)',
                      transition: 'all 0.15s ease',
                      textAlign: 'center'
                    }}
                  >
                    {dur === 'ALL' ? t.filterAll : `${dur}s`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 3. Oyun Modu Filtresi (Yeni Satır) */}
          <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
            <span style={{ 
              fontSize: '0.85rem', 
              color: 'var(--text-secondary)', 
              fontWeight: 'bold', 
              display: 'flex', 
              alignItems: 'center', 
              gap: '6px' 
            }}>
              <Filter size={15} color="var(--color-accent)" />
              Oyun Modu
            </span>
            <div style={{ 
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: '6px', 
              width: '100%',
              backgroundColor: 'var(--bg-main)', 
              padding: '6px', 
              borderRadius: '4px', 
              border: '1px solid var(--border-card)' 
            }}>
              {(['ALL', 'CLASSIC'] as const).map(mode => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSelectedGameModeFilter(mode)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '4px',
                    fontSize: '0.85rem',
                    fontWeight: 'bold',
                    border: 'none',
                    cursor: 'pointer',
                    backgroundColor: selectedGameModeFilter === mode ? 'var(--color-primary)' : 'transparent',
                    color: selectedGameModeFilter === mode ? '#fff' : 'var(--text-muted)',
                    transition: 'all 0.15s ease',
                    textAlign: 'center',
                    flex: '1 1 auto',
                    minWidth: '70px'
                  }}
                >
                  {mode === 'ALL' ? t.filterAll : mode === 'CLASSIC' ? (t.classicMode || 'Klasik') : mode === 'WORD_RUSH' ? 'Word Rush' : mode === 'SURVIVAL' ? (t.survivalMode || 'Hayatta Kalma') : mode === 'RELAY_RACE' ? (t.relayRaceMode || 'Bayrak Yarışı') : mode === 'SECRET_WORD' ? (t.secretWordMode || 'Tuzak') : (t.duelMode || '1v1 Düello')}
                </button>
              ))}
            </div>
          </div>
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
                  setSelectedDurationFilter('ALL');
                  setSelectedGameModeFilter('ALL');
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
                    padding: '16px 20px', 
                    backgroundColor: 'var(--bg-tile-empty)', 
                    borderRadius: '4px',
                    border: '1px solid var(--border-card)',
                    transition: 'all 0.2s ease',
                    boxShadow: 'none',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <strong style={{ fontSize: '1.15rem', color: 'var(--text-primary)', letterSpacing: '0.5px' }}>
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
                      <span style={{ 
                        fontSize: '0.75rem', 
                        padding: '2px 8px', 
                        borderRadius: '4px', 
                        border: '1px solid var(--border-card)',
                        color: 'var(--text-secondary)',
                        fontWeight: 'bold',
                        marginLeft: '4px'
                      }}>
                        {(room.gameMode || 'CLASSIC') === 'CLASSIC' ? (t.classicMode || 'Klasik') : (room.gameMode === 'WORD_RUSH' ? 'Word Rush' : (room.gameMode === 'SURVIVAL' ? (t.survivalMode || 'Hayatta Kalma') : (room.gameMode === 'RELAY_RACE' ? (t.relayRaceMode || 'Bayrak Yarışı') : (room.gameMode === 'SECRET_WORD' ? (t.secretWordMode || 'Tuzak') : (t.duelMode || '1v1 Düello')))))}
                      </span>
                      {room.difficulty === 'HARDCORE' ? (
                        <span style={{ 
                          fontSize: '0.75rem', 
                          padding: '2px 8px', 
                          borderRadius: '4px', 
                          backgroundColor: 'var(--bg-card)',
                          color: 'var(--text-primary)',
                          fontWeight: 'bold',
                          marginLeft: '4px'
                        }}>
                          Hardcore
                        </span>
                      ) : room.isHardMode ? (
                        <span style={{ 
                          fontSize: '0.75rem', 
                          padding: '2px 8px', 
                          borderRadius: '4px', 
                          backgroundColor: 'var(--bg-card)',
                          color: 'var(--text-primary)',
                          fontWeight: 'bold',
                          marginLeft: '4px'
                        }}>
                          Katı
                        </span>
                      ) : null}
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span>👥 {room.playersCount}/{room.gameMode === 'DUEL' ? 2 : 8} {t.players}</span>
                      {room.gameMode !== 'DUEL' && <span>•</span>}
                      {room.gameMode !== 'DUEL' && <span>⏱️ {room.roundDuration || 90} {t.seconds}</span>}
                    </div>
                  </div>
                  <button 
                    className="btn btn-primary"
                    style={{ padding: '10px 20px', fontSize: '0.95rem', fontWeight: 'bold' }}
                    onClick={() => requireNickname(() => handleJoinRoom(room.id))}
                    disabled={room.playersCount >= (room.gameMode === 'DUEL' ? 2 : 8)}
                  >
                    {room.playersCount >= (room.gameMode === 'DUEL' ? 2 : 8) ? 'Dolu' : t.join}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Koda Göre Katıl (Hızlı Giriş) */}
        <div style={{ textAlign: 'left', marginTop: '24px', paddingTop: '20px', borderTop: '1px solid var(--border-card)' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', fontSize: '1rem', color: 'var(--text-secondary)' }}>
            <Plus size={18} />
            <span>{t.joinByCode}</span>
          </h3>
          <div style={{ display: 'flex', gap: '10px' }}>
            <input 
              type="text" 
              value={joinCode}
              onChange={(e) => {
                let val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                if (val.length > 3) {
                  val = val.slice(0, 3) + '-' + val.slice(3, 6);
                }
                setJoinCode(val);
              }}
              placeholder={t.joinByCodePlaceholder}
              maxLength={7}
              className="custom-input"
              style={{
                flex: 1,
                padding: '12px 16px',
                borderRadius: 'var(--radius-md)',
                fontSize: '1.1rem',
                textTransform: 'uppercase',
                textAlign: 'center'
              }}
            />
            <button 
              className="btn btn-primary"
              style={{ padding: '12px 24px', fontSize: '1rem' }}
              onClick={() => requireNickname(() => handleJoinRoom(joinCode))}
            >
              {t.join}
            </button>
          </div>
        </div>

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
        onClose={() => setShowNickModal(false)}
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
        <div style={{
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

      {/* Günün Kelimesi Kartı */}
      <button 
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
          <Timer size={32} />
          <span style={{ fontSize: '1.4rem', fontWeight: 'bold' }}>
            {uiLanguage === 'TR' ? 'Günün Kelimesi' : 'Daily Word'}
          </span>
        </div>
        <span style={{ fontSize: '0.95rem', opacity: 0.8, fontWeight: 'normal' }}>
          {uiLanguage === 'TR' 
            ? 'Bugünün özel kelimesini zaman baskısı olmadan çöz.'
            : 'Solve today\'s special word at your own pace.'}
        </span>
      </button>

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
      <div style={{ textAlign: 'left', marginBottom: '32px' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
          <Plus size={20} />
          <span>{t.joinByCode}</span>
        </h3>
        <div style={{ display: 'flex', gap: '12px' }}>
          <input 
            type="text" 
            value={joinCode}
            onChange={(e) => {
              let val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
              if (val.length > 3) {
                val = val.slice(0, 3) + '-' + val.slice(3, 9);
              }
              setJoinCode(val);
            }}
            placeholder={t.joinByCodePlaceholder}
            maxLength={10}
              className="custom-input"
              style={{
                flex: 1,
                padding: '12px 16px',
                borderRadius: 'var(--radius-md)',
                fontSize: '1.1rem',
                textTransform: 'uppercase',
                textAlign: 'center'
              }}
            />
            <button 
              className="btn btn-primary"
              style={{ padding: '12px 24px', fontSize: '1rem' }}
              onClick={() => requireNickname(() => handleJoinRoom(joinCode))}
          >
            {t.join}
          </button>
        </div>
      </div>
    </div>
  );
};
