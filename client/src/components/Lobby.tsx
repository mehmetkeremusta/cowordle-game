import React, { useState, useEffect } from 'react';
import { socket } from '../services/socket';
import { Users, Plus, Globe, Lock, Play, Edit2 } from 'lucide-react';
import Avatar from 'boring-avatars';

const PALETTE = ['#F43F5E', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#06B6D4', '#EC4899', '#EAB308'];

interface LobbyProps {
  onJoinRoom: (room: any, player: any) => void;
  onPlaySinglePlayer: () => void;
}

export const Lobby: React.FC<LobbyProps> = ({ onJoinRoom, onPlaySinglePlayer }) => {
  const [nickname, setNickname] = useState(() => localStorage.getItem('wordle_nickname') || '');
  const [isNickSet, setIsNickSet] = useState(() => !!localStorage.getItem('wordle_nickname'));
  const [publicRooms, setPublicRooms] = useState<any[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');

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
      setError('Lütfen bir takma ad girin.');
      return;
    }
    setError('');
    localStorage.setItem('wordle_nickname', nickname.trim());
    setIsNickSet(true);
    setIsCreating(true);
    socket.emit('create_room', { nickname: nickname.trim(), isPublic, language: 'TR' }, (response: any) => {
      setIsCreating(false);
      if (response.success) {
        onJoinRoom(response.room, response.player);
      } else {
        setError(response.error || 'Oda kurulamadı.');
      }
    });
  };

  const handleJoinRoom = (roomId: string) => {
    if (!nickname.trim()) {
      setError('Lütfen bir takma ad girin.');
      return;
    }
    if (!roomId.trim()) {
      setError('Geçerli bir oda kodu girin.');
      return;
    }
    setError('');
    localStorage.setItem('wordle_nickname', nickname.trim());
    setIsNickSet(true);
    socket.emit('join_room', { roomId, nickname: nickname.trim() }, (response: any) => {
      if (response.success) {
        onJoinRoom(response.room, response.player);
      } else {
        setError(response.error || 'Odaya katılınamadı.');
      }
    });
  };

  return (
    <div className="glass-card" style={{ padding: '32px', maxWidth: '600px', margin: '0 auto', textAlign: 'center' }}>
      <h2 style={{ fontSize: '2rem', marginBottom: '8px' }}>CoWordle Lobi</h2>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '32px' }}>
        Arkadaşlarınla oyna veya Günün Kelimesi'ni çöz.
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
              <Avatar size={32} name={nickname || 'Oyuncu'} variant="beam" colors={PALETTE} />
            </div>
            <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>{nickname}</span>
            <button 
              onClick={() => setIsNickSet(false)}
              title="Değiştir"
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
              DEĞİŞTİR
            </button>
          </div>
        ) : (
          <div style={{ textAlign: 'center' }}>
            <div style={{ marginBottom: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
              <Avatar size={64} name={nickname || 'Oyuncu'} variant="beam" colors={PALETTE} />
            </div>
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
              placeholder="Takma Adın (Nickname)"
              maxLength={15}
              style={{
                width: '100%',
                maxWidth: '300px',
                padding: '16px',
                borderRadius: '12px',
                border: '2px solid var(--border-color)',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                fontSize: '1.2rem',
                outline: 'none',
                textAlign: 'center',
                transition: 'border-color 0.2s',
              }}
              onFocus={(e) => e.target.style.borderColor = 'var(--color-accent)'}
              onBlur={(e) => e.target.style.borderColor = 'var(--border-color)'}
            />
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '8px' }}>
              Onaylamak için Enter'a bas
            </p>
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '32px' }}>
        <button 
          className="btn btn-primary"
          style={{ padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}
          onClick={() => handleCreateRoom(false)}
          disabled={isCreating}
        >
          <Lock size={24} />
          <span>Gizli Oda Kur</span>
        </button>
        <button 
          className="btn btn-secondary"
          style={{ padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}
          onClick={() => handleCreateRoom(true)}
          disabled={isCreating}
        >
          <Globe size={24} />
          <span>Herkese Açık Oda Kur</span>
        </button>
      </div>

      <div style={{ textAlign: 'left', marginBottom: '32px' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
          <Users size={20} />
          <span>Açık Odalar</span>
        </h3>
        {publicRooms.length === 0 ? (
          <div style={{ padding: '24px', backgroundColor: 'var(--bg-tile-empty)', borderRadius: '12px', textAlign: 'center', color: 'var(--text-muted)' }}>
            Şu an açık oda bulunmuyor. Sen kurabilirsin!
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {publicRooms.map(room => (
              <div key={room.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px', backgroundColor: 'var(--bg-tile-empty)', borderRadius: '12px' }}>
                <div>
                  <strong style={{ fontSize: '1.1rem' }}>Oda: {room.id}</strong>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    Oyuncu: {room.playersCount}/8 • Dil: {room.language}
                  </div>
                </div>
                <button 
                  className="btn btn-primary"
                  style={{ padding: '8px 16px', fontSize: '0.9rem' }}
                  onClick={() => handleJoinRoom(room.id)}
                >
                  Katıl
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ textAlign: 'left', marginBottom: '32px' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
          <Plus size={20} />
          <span>Koda Göre Katıl</span>
        </h3>
        <div style={{ display: 'flex', gap: '12px' }}>
          <input 
            type="text" 
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="WDL-XXX"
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
            Katıl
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
        <span>Tek Oyunculu "Günün Kelimesi" Oyna</span>
      </button>
    </div>
  );
};
