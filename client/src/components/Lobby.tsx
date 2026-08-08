import React, { useState, useEffect } from 'react';
import { socket } from '../services/socket';
import { Users, Plus, Globe, Lock, Play, Edit2, Timer } from 'lucide-react';
import Avatar from 'boring-avatars';
import { translations, Language } from '../utils/translations';

const PALETTE = ['#F43F5E', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#06B6D4', '#EC4899', '#EAB308'];

interface LobbyProps {
  onJoinRoom: (room: any, player: any) => void;
  onPlaySinglePlayer: () => void;
}

export const Lobby: React.FC<LobbyProps> = ({ onJoinRoom, onPlaySinglePlayer }) => {
  const [language, setLanguage] = useState<Language>(() => (localStorage.getItem('wordle_language') as Language) || 'TR');
  const t = translations[language];

  const [nickname, setNickname] = useState(() => localStorage.getItem('wordle_nickname') || '');
  const [isNickSet, setIsNickSet] = useState(() => !!localStorage.getItem('wordle_nickname'));
  const [publicRooms, setPublicRooms] = useState<any[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [roundDuration, setRoundDuration] = useState<number>(90);
  const [error, setError] = useState('');
  const [roomLanguage, setRoomLanguage] = useState<Language>(() => (localStorage.getItem('wordle_language') as Language) || 'TR');

  const toggleLanguage = () => {
    const newLang = language === 'TR' ? 'EN' : 'TR';
    setLanguage(newLang);
    localStorage.setItem('wordle_language', newLang);
  };

  useEffect(() => {
    socket.emit('get_public_rooms', (rooms: any[]) => {
      setPublicRooms(rooms);
    });

    const onPublicRoomsUpdated = (rooms: any[]) => {
      setPublicRooms(rooms);
    };

    socket.on('public_rooms_updated', onPublicRoomsUpdated);
    return () => {
      socket.off('public_rooms_updated', onPublicRoomsUpdated);
    };
  }, []);

  const handleCreateRoom = (isPublic: boolean) => {
    if (!nickname.trim()) {
      setError(t.errNoNick);
      return;
    }
    setError('');
    localStorage.setItem('wordle_nickname', nickname.trim());
    setIsNickSet(true);
    setIsCreating(true);
    socket.emit('create_room', { nickname: nickname.trim(), isPublic, language: roomLanguage, roundDuration }, (response: any) => {
      setIsCreating(false);
      if (response.success) {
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
      if (checkRes.language && checkRes.language !== language) {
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

  return (
    <div className="glass-card lobby-container" style={{ maxWidth: '600px', margin: '0 auto', textAlign: 'center', position: 'relative' }}>
      <button
        className="lang-toggle"
        onClick={toggleLanguage}
        style={{
          position: 'absolute',
          top: '24px',
          right: '24px',
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-color)',
          color: 'var(--text-primary)',
          borderRadius: '20px',
          padding: '8px 16px',
          cursor: 'pointer',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          transition: 'all 0.2s',
          fontSize: '0.9rem'
        }}
        onMouseEnter={(e) => e.currentTarget.style.borderColor = 'var(--color-accent)'}
        onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--border-color)'}
      >
        <Globe size={18} />
        {language === 'TR' ? 'Türkçe (TR)' : 'English (EN)'}
      </button>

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
          <div style={{ 
            display: 'inline-flex', 
            alignItems: 'center', 
            gap: '12px', 
            backgroundColor: 'var(--bg-tile-empty)', 
            padding: '12px 24px', 
            borderRadius: '12px',
            margin: '0 auto'
          }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
              <Avatar size={32} name={nickname || t.playerPrefix} variant="beam" colors={PALETTE} />
            </div>
            <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{nickname}</span>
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
                transition: 'opacity 0.2s'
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
            <h3 style={{ marginBottom: '16px', fontSize: '1.2rem', color: 'var(--text-primary)' }}>Oyuna Başlamak İçin Takma Adını Gir 👇</h3>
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
                Kaydet
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Dil Seçici */}
      <div style={{ marginBottom: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
        <p style={{ margin: 0, fontWeight: 'bold', color: 'var(--text-secondary)' }}>{t.gameLanguageText}</p>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={() => setRoomLanguage('TR')}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: '2px solid',
              borderColor: roomLanguage === 'TR' ? 'var(--color-accent)' : 'var(--border-color)',
              backgroundColor: roomLanguage === 'TR' ? 'rgba(99, 102, 241, 0.2)' : 'transparent',
              color: 'var(--text-primary)',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            Türkçe
          </button>
          <button
            onClick={() => setRoomLanguage('EN')}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: '2px solid',
              borderColor: roomLanguage === 'EN' ? 'var(--color-accent)' : 'var(--border-color)',
              backgroundColor: roomLanguage === 'EN' ? 'rgba(99, 102, 241, 0.2)' : 'transparent',
              color: 'var(--text-primary)',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            English
          </button>
        </div>
      </div>

      {/* Tur Süresi Seçici (90s / 120s / 150s) */}
      <div style={{ 
        marginBottom: '24px', 
        padding: '16px', 
        backgroundColor: 'var(--bg-tile-empty)', 
        borderRadius: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '0.95rem', color: 'var(--text-secondary)', fontWeight: 'bold' }}>
          <Timer size={18} color="var(--color-accent)" />
          <span>{t.roundDuration}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
          {[90, 120, 150].map((dur) => {
            const isSelected = roundDuration === dur;
            return (
              <button
                key={dur}
                type="button"
                onClick={() => setRoundDuration(dur)}
                style={{
                  padding: '12px 8px',
                  borderRadius: '10px',
                  border: isSelected ? '2px solid var(--color-accent)' : '1px solid var(--border-color)',
                  backgroundColor: isSelected ? 'rgba(59, 130, 246, 0.15)' : 'var(--bg-primary)',
                  color: isSelected ? 'var(--color-accent)' : 'var(--text-primary)',
                  fontWeight: isSelected ? 'bold' : 'normal',
                  cursor: 'pointer',
                  fontSize: '1rem',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  transition: 'all 0.2s ease'
                }}
              >
                <span>{dur} {t.seconds}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '32px' }}>
        <button 
          className="btn"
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
          onClick={() => handleCreateRoom(false)}
          disabled={isCreating}
        >
          <Lock size={32} />
          <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{t.privateRoom}</span>
          <span style={{ fontSize: '0.85rem', opacity: 0.8, fontWeight: 'normal' }}>{t.privateRoomDesc}</span>
        </button>
        
        <button 
          className="btn"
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
          onClick={() => handleCreateRoom(true)}
          disabled={isCreating}
        >
          <Globe size={32} />
          <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{t.publicRoom}</span>
          <span style={{ fontSize: '0.85rem', opacity: 0.8, fontWeight: 'normal' }}>{t.publicRoomDesc}</span>
        </button>
      </div>

      <div style={{ textAlign: 'left', marginBottom: '32px' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
          <Users size={20} />
          <span>{t.publicRoomsTitle}</span>
        </h3>
        {publicRooms.length === 0 ? (
          <div style={{ padding: '24px', backgroundColor: 'var(--bg-tile-empty)', borderRadius: '12px', textAlign: 'center', color: 'var(--text-muted)' }}>
            {t.noPublicRooms}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {publicRooms.map(room => (
              <div key={room.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px', backgroundColor: 'var(--bg-tile-empty)', borderRadius: '12px' }}>
                <div>
                  <strong style={{ fontSize: '1.1rem' }}>{t.roomPrefix} {room.id}</strong>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {t.players}: {room.playersCount}/8 • {t.language}: {room.language} • {room.roundDuration || 90} {t.seconds}
                  </div>
                </div>
                <button 
                  className="btn btn-primary"
                  style={{ padding: '8px 16px', fontSize: '0.9rem' }}
                  onClick={() => handleJoinRoom(room.id)}
                >
                  {t.join}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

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
