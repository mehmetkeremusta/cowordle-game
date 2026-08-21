import { trackShare } from '../services/analytics';
import React, { useEffect, useState } from 'react';
import { socket } from '../services/socket';
import { Users, Play, LogOut, Crown, Palette } from 'lucide-react';
import Avatar from 'boring-avatars';
import { getAvatarColors } from '../utils/colors';
import { Room, Player } from '../types';
import { translations, Language } from '../utils/translations';
import toast from 'react-hot-toast';

interface RoomLobbyProps {
  room: Room;
  player: Player;
  onLeaveRoom: () => void;
  onGameStart: () => void;
}

export const RoomLobby: React.FC<RoomLobbyProps> = ({ room: initialRoom, player, onLeaveRoom, onGameStart }) => {
  const [room, setRoom] = useState<Room>(initialRoom);
  const uiLanguage = (localStorage.getItem('wordle_language') as Language) || 'TR';
  const t = translations[uiLanguage] || translations['TR'];

  useEffect(() => {
    const onRoomUpdated = (updatedRoom: Room) => {
      setRoom(updatedRoom);
    };

    const onGameStarted = () => {
      onGameStart();
    };

    socket.on('room_updated', onRoomUpdated);
    socket.on('game_started', onGameStarted);

    return () => {
      socket.off('room_updated', onRoomUpdated);
      socket.off('game_started', onGameStarted);
    };
  }, [onGameStart]);

  const handleStartGame = () => {
    socket.emit('start_game', room.id);
  };

  const handleLeave = () => {
    socket.emit('leave_room', room.id);
    onLeaveRoom();
  };

  const players: Player[] = Object.values(room.players || {});
  const currentPlayer = players.find((p: Player) => p.id === player.id);
  const isHost = currentPlayer?.isHost;

  return (
    <div className="glass-card room-lobby-container" style={{ padding: '32px', maxWidth: '600px', margin: '0 auto', textAlign: 'center' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <div>
          <h2 style={{ fontSize: '1.8rem', margin: 0 }}>{t.roomPrefix} {room.id}</h2>
          <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
            <span className="badge badge-info">{room.isPublic ? t.publicBadge : t.privateBadge}</span>
            {room.gameMode !== 'DUEL' && <span className="badge" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>⏱️ {room.roundDuration || 90} {t.seconds}</span>}
          </div>
        </div>
        <button className="btn btn-secondary" onClick={handleLeave} style={{ padding: '8px 12px' }}>
          <LogOut size={18} />
          <span>{t.leave}</span>
        </button>
      </div>

      <div style={{ marginBottom: '24px', padding: '12px', backgroundColor: 'var(--bg-secondary)', borderRadius: '8px', border: '1px dashed var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {window.location.origin}/?room={room.id}
        </span>
        <button className="btn" style={{ padding: '6px 12px', fontSize: '0.85rem' }} onClick={() => {
          navigator.clipboard.writeText(`${window.location.origin}/?room=${room.id}`);
          toast.success(uiLanguage === 'TR' ? 'Davet linki kopyalandı!' : 'Invite link copied!');
          trackShare('invite_link');
        }}>Kopyala</button>
      </div>

      {currentPlayer && (
        <div style={{ marginBottom: '24px', backgroundColor: 'var(--bg-tile-empty)', borderRadius: '4px', padding: '16px' }}>
          <h4 style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '12px', fontSize: '1rem' }}>
            <Palette size={18} /> {t.yourColor}
          </h4>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' }}>
            <div 
              style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: currentPlayer.color, border: '4px solid white', boxShadow: 'none', }}
              title={t.currentColorTitle}
            />
            <div style={{ width: '2px', height: '30px', backgroundColor: 'var(--border-color)', margin: '0 8px' }} />
            {room.availableColors && room.availableColors.map((c: string) => (
              <button
                key={c}
                onClick={() => socket.emit('change_color', { roomId: room.id, color: c })}
                style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: c, border: 'none', cursor: 'pointer', opacity: 0.6, transition: 'all 0.2s' }}
                onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.transform = 'scale(1.1)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.opacity = '0.6'; e.currentTarget.style.transform = 'scale(1)'; }}
                title={t.pickColorTitle}
              />
            ))}
          </div>
        </div>
      )}

      <div style={{ backgroundColor: 'var(--bg-tile-empty)', borderRadius: '4px', padding: '16px', marginBottom: '24px' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', justifyContent: 'center' }}>
          <Users size={20} />
          <span>{t.opponents} ({players.length}/{room.gameMode === 'DUEL' ? 2 : 8})</span>
        </h3>
        
        {(room.gameMode === 'RELAY_RACE' || room.isTeamPlay) ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            {[
              { id: 'RED', label: 'Kırmızı Takım', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.1)', border: 'rgba(239, 68, 68, 0.3)' },
              { id: 'BLUE', label: 'Mavi Takım', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.1)', border: 'rgba(59, 130, 246, 0.3)' },
              { id: 'GREEN', label: 'Yeşil Takım', color: '#22c55e', bg: 'rgba(34, 197, 94, 0.1)', border: 'rgba(34, 197, 94, 0.3)' },
              { id: 'YELLOW', label: 'Sarı Takım', color: '#eab308', bg: 'rgba(234, 179, 8, 0.1)', border: 'rgba(234, 179, 8, 0.3)' }
            ].map(team => (
              <div key={team.id} style={{ backgroundColor: team.bg, padding: '12px', borderRadius: '4px', border: `1px solid ${team.border}` }}>
                <h4 style={{ color: team.color, marginBottom: '12px' }}>{team.label}</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {players.filter(p => p.team === team.id).map(p => (
                    <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px', backgroundColor: 'var(--bg-primary)', borderRadius: '4px', }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Avatar size={24} name={p.nickname} variant="beam" colors={getAvatarColors(p.color)} />
                        <span style={{ fontSize: '0.9rem', color: p.color }}>{p.nickname}</span>
                      </div>
                      {isHost && p.id !== player.id && (
                        <select 
                          style={{ padding: '2px 4px', fontSize: '0.7rem', backgroundColor: 'var(--bg-secondary)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px', }}
                          onChange={(e) => socket.emit('change_team', { roomId: room.id, playerId: p.id, team: e.target.value })}
                          value={team.id}
                        >
                          <option value="RED">Kırmızı</option>
                          <option value="BLUE">Mavi</option>
                          <option value="GREEN">Yeşil</option>
                          <option value="YELLOW">Sarı</option>
                        </select>
                      )}
                    </div>
                  ))}
                </div>
                {currentPlayer?.team !== team.id && (
                  <button className="btn btn-secondary" style={{ marginTop: '12px', width: '100%', fontSize: '0.8rem' }} onClick={() => socket.emit('change_team', { roomId: room.id, playerId: player.id, team: team.id })}>
                    Katıl
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', textAlign: 'left' }}>
            {players.map((p: Player) => {
              return (
                <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', backgroundColor: 'var(--bg-primary)', borderRadius: '4px', borderLeft: `4px solid ${p.color}` }}>
                  <Avatar size={36} name={p.nickname} variant="beam" colors={getAvatarColors(p.color)} />
                  {p.isHost && (
                    <span title={t.hostBadge} style={{ display: 'inline-flex', alignItems: 'center' }}>
                      <Crown size={18} color="var(--color-accent)" />
                    </span>
                  )}
                  <span style={{ fontWeight: p.id === player.id ? 'bold' : 'normal', color: p.color, fontSize: '1.1rem' }}>
                    {p.nickname} {p.id === player.id && ` ${t.you}`}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {isHost ? (
        <button 
          className="btn btn-primary" 
          style={{ width: '100%', padding: '16px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }}
          onClick={handleStartGame}
        >
          <Play size={20} />
          <span>{t.startGame}</span>
        </button>
      ) : (
        <div style={{ padding: '16px', backgroundColor: 'var(--bg-tile-empty)', borderRadius: '4px', color: 'var(--text-muted)' }}>
          {t.waitingHostToStart}
        </div>
      )}
    </div>
  );
};

