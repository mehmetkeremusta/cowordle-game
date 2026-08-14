import React, { useState, useEffect } from 'react';
import { socket } from '../services/socket';
import { Users, Plus, Globe, Lock, Play, Edit2, Timer, ArrowLeft, RefreshCw, ChevronRight, Filter } from 'lucide-react';
import Avatar from 'boring-avatars';
import { translations, Language } from '../utils/translations';
import { RoomSettingsModal } from './RoomSettingsModal';

const PALETTE = ['#F43F5E', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#06B6D4', '#EC4899', '#EAB308'];

interface LobbyProps {
  onJoinRoom: (room: any, player: any) => void;
  onPlaySinglePlayer: () => void;
  uiLanguage: Language;
}

export const Lobby: React.FC<LobbyProps> = ({ onJoinRoom, onPlaySinglePlayer, uiLanguage }) => {
  const t = translations[uiLanguage];

  const [viewMode, setViewMode] = useState<'MAIN' | 'PUBLIC_ROOMS'>('MAIN');
  const [nickname, setNickname] = useState(() => localStorage.getItem('wordle_nickname') || '');
  const [isNickSet, setIsNickSet] = useState(() => !!localStorage.getItem('wordle_nickname'));
  const [publicRooms, setPublicRooms] = useState<any[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [modalState, setModalState] = useState<{ isOpen: boolean; isPublic: boolean }>({ isOpen: false, isPublic: false });

  // Filtreleme State'leri
  const [selectedLangFilter, setSelectedLangFilter] = useState<'ALL' | 'TR' | 'EN'>('ALL');
  const [selectedDurationFilter, setSelectedDurationFilter] = useState<'ALL' | number>('ALL');
  const [selectedGameModeFilter, setSelectedGameModeFilter] = useState<'ALL' | 'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE'>('ALL');

  const fetchPublicRooms = () => {
    setIsRefreshing(true);
    socket.emit('get_public_rooms', (rooms: any[]) => {
      setPublicRooms(rooms || []);
      setIsRefreshing(false);
    });
  };

  useEffect(() => {
    fetchPublicRooms();

    const onPublicRoomsUpdated = (rooms: any[]) => {
      setPublicRooms(rooms || []);
    };

    socket.on('public_rooms_updated', onPublicRoomsUpdated);
    return () => {
      socket.off('public_rooms_updated', onPublicRoomsUpdated);
    };
  }, []);

  const handleOpenModal = (isPublic: boolean) => {
    if (!nickname.trim()) {
      setError(t.errNoNick);
      return;
    }
    setError('');
    localStorage.setItem('wordle_nickname', nickname.trim());
    setIsNickSet(true);
    setModalState({ isOpen: true, isPublic });
  };

  const handleCreateRoom = (settings: { isPublic: boolean; language: 'EN'|'TR'; roundDuration: number; maxGuesses: number; isHardMode: boolean; gameMode: 'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE'; isTeamPlay: boolean; difficulty: 'NORMAL' | 'HARDCORE'; chatEnabled: boolean }) => {
    setIsCreating(true);
    socket.emit('create_room', { 
      nickname: nickname.trim(), 
      isPublic: settings.isPublic, 
      language: settings.language, 
      roundDuration: settings.roundDuration,
      maxGuesses: settings.maxGuesses,
      isHardMode: settings.isHardMode,
      gameMode: settings.gameMode,
      isTeamPlay: settings.isTeamPlay,
      difficulty: settings.difficulty,
      chatEnabled: settings.chatEnabled
    }, (response: any) => {
      setIsCreating(false);
      if (response.success) {
        setModalState({ isOpen: false, isPublic: false });
        onJoinRoom(response.room, response.player);
      } else {
        setError(response.error || t.errCreateFailed);
      }
    });
  };

  const handleJoinRoom = (roomId: string) => {
    if (!nickname.trim()) {
      setError(t.errNoNick);
      return;
    }
    if (!roomId.trim()) {
      setError(t.errInvalidCode);
      return;
    }
    setError('');

    // Check room first before joining
    socket.emit('check_room', roomId, (checkRes: any) => {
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

      localStorage.setItem('wordle_nickname', nickname.trim());
      setIsNickSet(true);
      socket.emit('join_room', { roomId, nickname: nickname.trim() }, (response: any) => {
        if (response.success) {
          onJoinRoom(response.room, response.player);
        } else {
          setError(response.error || t.errJoinFailed);
        }
      });
    });
  };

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
              backgroundColor: 'rgba(59, 130, 246, 0.2)', 
              color: 'var(--color-accent)', 
              padding: '2px 8px', 
              borderRadius: '12px', 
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
          <div style={{ backgroundColor: 'var(--color-absent)', color: '#fff', padding: '12px', borderRadius: '8px', marginBottom: '20px' }}>
            {error}
          </div>
        )}

        {/* Takma Ad Hatırlatıcı / Seçici */}
        <div style={{ marginBottom: '16px' }}>
          {isNickSet ? (
            <div className="nickname-display-box" style={{ 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '10px', 
              backgroundColor: 'var(--bg-tile-empty)', 
              padding: '8px 16px', 
              borderRadius: '10px',
              fontSize: '0.95rem'
            }}>
              <Avatar size={24} name={nickname || t.playerPrefix} variant="beam" colors={PALETTE} />
              <span className="nickname-text" style={{ fontWeight: 'bold' }}>{nickname}</span>
              <button 
                onClick={() => setIsNickSet(false)}
                title={t.change}
                style={{ background: 'none', border: 'none', color: 'var(--color-accent)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', fontWeight: 'bold', padding: '2px 4px' }}
              >
                <Edit2 size={13} />
                {t.change}
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', alignItems: 'center' }}>
              <input 
                type="text" 
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && nickname.trim()) {
                    localStorage.setItem('wordle_nickname', nickname.trim());
                    setIsNickSet(true);
                    setError('');
                  }
                }}
                placeholder={t.nicknamePlaceholder}
                maxLength={15}
                style={{
                  padding: '10px 14px',
                  borderRadius: '8px',
                  border: '2px solid var(--border-color)',
                  backgroundColor: 'var(--bg-primary)',
                  color: 'var(--text-primary)',
                  fontSize: '1rem',
                  outline: 'none',
                  textAlign: 'center',
                }}
              />
              <button 
                className="btn btn-primary"
                style={{ padding: '10px 16px', fontSize: '0.9rem' }}
                onClick={() => {
                  if (nickname.trim()) {
                    localStorage.setItem('wordle_nickname', nickname.trim());
                    setIsNickSet(true);
                    setError('');
                  } else {
                    setError(t.errNoNick);
                  }
                }}
              >
                Tamam
              </button>
            </div>
          )}
        </div>

        {/* 🔍 Filtreleme Kartı (Dil & Süre Üstte, Seçenekler Altta) */}
        <div style={{
          marginBottom: '20px',
          padding: '16px',
          backgroundColor: 'var(--bg-tile-empty)',
          borderRadius: '16px',
          border: '1px solid var(--border-color)',
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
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
                backgroundColor: 'var(--bg-primary)', 
                padding: '4px', 
                borderRadius: '10px', 
                border: '1px solid var(--border-color)' 
              }}>
                {(['ALL', 'TR', 'EN'] as const).map(lang => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setSelectedLangFilter(lang)}
                    style={{
                      padding: '8px 4px',
                      borderRadius: '7px',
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
                backgroundColor: 'rgba(255, 255, 255, 0.25)',
                borderRadius: '2px',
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
                backgroundColor: 'var(--bg-primary)', 
                padding: '4px', 
                borderRadius: '10px', 
                border: '1px solid var(--border-color)' 
              }}>
                {(['ALL', 90, 120, 150] as const).map(dur => (
                  <button
                    key={dur}
                    type="button"
                    onClick={() => setSelectedDurationFilter(dur)}
                    style={{
                      padding: '8px 2px',
                      borderRadius: '7px',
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
              backgroundColor: 'var(--bg-primary)', 
              padding: '6px', 
              borderRadius: '10px', 
              border: '1px solid var(--border-color)' 
            }}>
              {(['ALL', 'CLASSIC', 'WORD_RUSH', 'SURVIVAL', 'RELAY_RACE'] as const).map(mode => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSelectedGameModeFilter(mode)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '7px',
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
                  {mode === 'ALL' ? t.filterAll : mode === 'CLASSIC' ? 'Klasik' : mode === 'WORD_RUSH' ? 'Word Rush' : mode === 'SURVIVAL' ? 'Hayatta Kalma' : 'Bayrak Yarışı'}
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
              borderRadius: '16px', 
              textAlign: 'center', 
              color: 'var(--text-muted)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '16px',
              border: '1px dashed var(--border-color)'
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
                onClick={() => handleOpenModal(true)}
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
              borderRadius: '16px', 
              textAlign: 'center', 
              color: 'var(--text-muted)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px',
              border: '1px dashed var(--border-color)'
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
                    borderRadius: '14px',
                    border: '1px solid var(--border-color)',
                    transition: 'all 0.2s ease',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.1)'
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
                        borderRadius: '6px', 
                        backgroundColor: room.language === 'TR' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                        color: room.language === 'TR' ? '#f87171' : '#60a5fa',
                        fontWeight: 'bold' 
                      }}>
                        {room.language}
                      </span>
                      <span style={{ 
                        fontSize: '0.75rem', 
                        padding: '2px 8px', 
                        borderRadius: '6px', 
                        backgroundColor: 'rgba(16, 185, 129, 0.15)',
                        color: '#10b981',
                        fontWeight: 'bold',
                        marginLeft: '4px'
                      }}>
                        {(room.gameMode || 'CLASSIC') === 'CLASSIC' ? 'Klasik' : (room.gameMode === 'WORD_RUSH' ? 'Word Rush' : (room.gameMode === 'SURVIVAL' ? 'Hayatta Kalma' : 'Bayrak Yarışı'))}
                      </span>
                      {room.difficulty === 'HARDCORE' ? (
                        <span style={{ 
                          fontSize: '0.75rem', 
                          padding: '2px 8px', 
                          borderRadius: '6px', 
                          backgroundColor: 'rgba(139, 92, 246, 0.15)',
                          color: '#a78bfa',
                          fontWeight: 'bold',
                          marginLeft: '4px'
                        }}>
                          Hardcore
                        </span>
                      ) : room.isHardMode ? (
                        <span style={{ 
                          fontSize: '0.75rem', 
                          padding: '2px 8px', 
                          borderRadius: '6px', 
                          backgroundColor: 'rgba(245, 158, 11, 0.15)',
                          color: '#fbbf24',
                          fontWeight: 'bold',
                          marginLeft: '4px'
                        }}>
                          Katı
                        </span>
                      ) : null}
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span>👥 {room.playersCount}/8 {t.players}</span>
                      <span>•</span>
                      <span>⏱️ {room.roundDuration || 90} {t.seconds}</span>
                    </div>
                  </div>
                  <button 
                    className="btn btn-primary"
                    style={{ padding: '10px 20px', fontSize: '0.95rem', fontWeight: 'bold' }}
                    onClick={() => handleJoinRoom(room.id)}
                    disabled={room.playersCount >= 8}
                  >
                    {room.playersCount >= 8 ? 'Dolu' : t.join}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Koda Göre Katıl (Hızlı Giriş) */}
        <div style={{ textAlign: 'left', marginTop: '24px', paddingTop: '20px', borderTop: '1px solid var(--border-color)' }}>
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
              style={{
                flex: 1,
                padding: '10px 14px',
                borderRadius: '8px',
                border: '2px solid var(--border-color)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                fontSize: '1rem',
                outline: 'none',
                textTransform: 'uppercase'
              }}
            />
            <button 
              className="btn btn-primary"
              style={{ padding: '10px 20px' }}
              onClick={() => handleJoinRoom(joinCode)}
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
      <h2 style={{ fontSize: '2rem', marginBottom: '8px' }}>{t.lobbyTitle}</h2>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '32px' }}>
        {t.lobbySubtitle}
      </p>

      {error && (
        <div style={{ backgroundColor: 'var(--color-absent)', color: '#fff', padding: '12px', borderRadius: '8px', marginBottom: '24px' }}>
          {error}
        </div>
      )}

      <div style={{ marginBottom: '32px' }}>
        {isNickSet ? (
          <div className="nickname-display-box" style={{ 
            display: 'inline-flex', 
            alignItems: 'center', 
            gap: '12px', 
            backgroundColor: 'var(--bg-tile-empty)', 
            padding: '12px 24px', 
            borderRadius: '12px',
            margin: '0 auto',
            maxWidth: '100%'
          }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
              <Avatar size={32} name={nickname || t.playerPrefix} variant="beam" colors={PALETTE} />
            </div>
            <span className="nickname-text" style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{nickname}</span>
            <button 
              onClick={() => setIsNickSet(false)}
              title={t.change}
              style={{ 
                background: 'none', 
                border: 'none', 
                color: 'var(--color-accent)', 
                cursor: 'pointer', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '4px', 
                fontSize: '0.9rem', 
                fontWeight: 'bold', 
                padding: '4px 8px', 
                opacity: 0.8, 
                transition: 'opacity 0.2s', 
                flexShrink: 0 
              }}
              onMouseEnter={(e) => e.currentTarget.style.opacity = '1'}
              onMouseLeave={(e) => e.currentTarget.style.opacity = '0.8'}
            >
              <Edit2 size={16} />
              {t.change}
            </button>
          </div>
        ) : (
          <div style={{ textAlign: 'center', backgroundColor: 'var(--bg-secondary)', padding: '24px', borderRadius: '16px', border: '1px solid var(--border-color)', maxWidth: '400px', margin: '0 auto' }}>
            <h3 style={{ marginBottom: '16px', fontSize: '1.2rem', color: 'var(--text-primary)' }}>{t.enterNicknamePrompt}</h3>
            <div style={{ marginBottom: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
              <Avatar size={64} name={nickname || t.playerPrefix} variant="beam" colors={PALETTE} />
            </div>
            
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
              <input 
                type="text" 
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && nickname.trim()) {
                    localStorage.setItem('wordle_nickname', nickname.trim());
                    setIsNickSet(true);
                    setError('');
                  }
                }}
                placeholder={t.nicknamePlaceholder}
                maxLength={15}
                style={{
                  flex: 1,
                  padding: '12px 16px',
                  borderRadius: '12px',
                  border: '2px solid var(--border-color)',
                  backgroundColor: 'var(--bg-primary)',
                  color: 'var(--text-primary)',
                  fontSize: '1.1rem',
                  outline: 'none',
                  textAlign: 'center',
                  fontWeight: 'bold',
                  transition: 'border-color 0.2s'
                }}
                onFocus={(e) => e.currentTarget.style.borderColor = 'var(--color-accent)'}
                onBlur={(e) => e.currentTarget.style.borderColor = 'var(--border-color)'}
              />
              <button 
                onClick={() => {
                  if (nickname.trim()) {
                    localStorage.setItem('wordle_nickname', nickname.trim());
                    setIsNickSet(true);
                    setError('');
                  }
                }}
                style={{
                  padding: '12px 20px',
                  backgroundColor: 'var(--color-correct)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '12px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  fontSize: '1rem',
                  transition: 'opacity 0.2s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.opacity = '0.9'}
                onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
              >
                {t.save}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Oda Kurma Kartları */}
      <div className="room-create-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
        <button 
          className="btn room-create-btn"
          style={{ 
            padding: '24px 16px', 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            gap: '12px',
            background: 'var(--bg-secondary)',
            border: '2px solid var(--color-absent)',
            color: 'var(--text-primary)',
            borderRadius: '16px',
            boxShadow: '0 4px 14px rgba(0,0,0,0.1)',
            transition: 'all 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-4px)';
            e.currentTarget.style.background = 'var(--color-absent)';
            e.currentTarget.style.color = '#ffffff';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.background = 'var(--bg-secondary)';
            e.currentTarget.style.color = 'var(--text-primary)';
          }}
          onClick={() => handleOpenModal(false)}
          disabled={isCreating}
        >
          <Lock size={32} />
          <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{t.privateRoom}</span>
          <span style={{ fontSize: '0.85rem', opacity: 0.8, fontWeight: 'normal' }}>{t.privateRoomDesc}</span>
        </button>
        
        <button 
          className="btn room-create-btn"
          style={{ 
            padding: '24px 16px', 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            gap: '12px',
            background: 'var(--bg-secondary)',
            border: '2px solid var(--color-correct)',
            color: 'var(--text-primary)',
            borderRadius: '16px',
            boxShadow: '0 4px 14px rgba(0,0,0,0.1)',
            transition: 'all 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-4px)';
            e.currentTarget.style.background = 'var(--color-correct)';
            e.currentTarget.style.color = '#ffffff';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.background = 'var(--bg-secondary)';
            e.currentTarget.style.color = 'var(--text-primary)';
          }}
          onClick={() => handleOpenModal(true)}
          disabled={isCreating}
        >
          <Globe size={32} />
          <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{t.publicRoom}</span>
          <span style={{ fontSize: '0.85rem', opacity: 0.8, fontWeight: 'normal' }}>{t.publicRoomDesc}</span>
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
            border: '1px solid var(--border-color)',
            borderRadius: '14px',
            color: 'var(--text-primary)',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'var(--color-accent)';
            e.currentTarget.style.backgroundColor = 'rgba(59, 130, 246, 0.1)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'var(--border-color)';
            e.currentTarget.style.backgroundColor = 'var(--bg-tile-empty)';
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '10px',
              backgroundColor: 'rgba(59, 130, 246, 0.15)',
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
                borderRadius: '12px',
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
                val = val.slice(0, 3) + '-' + val.slice(3, 6);
              }
              setJoinCode(val);
            }}
            placeholder={t.joinByCodePlaceholder}
            maxLength={7}
            style={{
              flex: 1,
              padding: '12px 16px',
              borderRadius: '8px',
              border: '2px solid var(--border-color)',
              backgroundColor: 'var(--bg-primary)',
              color: 'var(--text-primary)',
              fontSize: '1.1rem',
              outline: 'none',
              textTransform: 'uppercase'
            }}
          />
          <button 
            className="btn btn-primary"
            onClick={() => handleJoinRoom(joinCode)}
          >
            {t.join}
          </button>
        </div>
      </div>

      <hr style={{ borderTop: '1px solid var(--border-color)', borderBottom: 'none', margin: '32px 0' }} />

      <button 
        className="btn btn-secondary"
        style={{ width: '100%', padding: '16px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }}
        onClick={onPlaySinglePlayer}
      >
        <Play size={20} />
        <span>{t.playSingle}</span>
      </button>
    </div>
  );
};
