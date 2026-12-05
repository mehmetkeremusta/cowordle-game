import React, { useState } from 'react';
import { Socket } from 'socket.io-client';
import { Room, Player } from '../types';
import { Timer, User } from 'lucide-react';
import { Language } from '../utils/translations';
import toast from 'react-hot-toast';

interface RoundSelectionPhaseProps {
  socket: Socket;
  room: Room;
  player: Player;
  uiLanguage: Language;
}

export const RoundSelectionPhase: React.FC<RoundSelectionPhaseProps> = ({ socket, room, player, uiLanguage }) => {
  const [isSelecting, setIsSelecting] = useState(false);
  const activePlayerId = room.roundSelectionOrder?.[room.currentSelectorIndex || 0];
  const isActivePlayer = activePlayerId === player.id;
  const activePlayerName = room.players[activePlayerId || '']?.nickname || '...';
  const totalRounds = room.totalRounds || Object.keys(room.players).length;

  const handleSelectSlot = (slotIndex: number) => {
    if (!isActivePlayer || isSelecting) return;
    setIsSelecting(true);
    socket.timeout(8000).emit('select_round_slot', { roomId: room.id, slotIndex }, (timeoutErr: Error | null, res?: { success: boolean; error?: string }) => {
      setIsSelecting(false);
      if (timeoutErr) {
        toast.error(uiLanguage === 'TR' ? 'Bağlantı gecikti, tekrar deneyin.' : 'Connection timed out, retry.');
      } else if (res && !res.success && res.error) {
        toast.error(res.error);
      }
    });
  };

  return (
    <div className="game-container">
      <div style={{
        backgroundColor: 'var(--bg-card)',
        padding: '32px',
        borderRadius: '16px',
        boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
        maxWidth: '600px',
        width: '100%',
        margin: '0 auto',
        marginTop: '5vh',
        textAlign: 'center',
        border: '1px solid var(--border-color)',
        animation: 'slide-up 0.4s ease-out'
      }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: isActivePlayer ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
            color: isActivePlayer ? '#10B981' : '#EF4444',
            padding: '8px 16px',
            borderRadius: '20px',
            fontWeight: 'bold'
          }}>
            <Timer size={20} />
            <span>{room.timeRemaining}s</span>
          </div>
        </div>

        <h2 style={{ fontSize: '1.8rem', marginBottom: '8px', color: 'var(--text-primary)' }}>
          {player.isSpectator 
            ? (uiLanguage === 'TR' ? 'İzleyici Modu' : 'Spectator Mode')
            : (uiLanguage === 'TR' ? 'Tur Sıranı Seç!' : 'Choose Your Round!')}
        </h2>
        
        <p style={{ color: isActivePlayer ? '#10B981' : 'var(--text-secondary)', fontSize: '1.2rem', fontWeight: isActivePlayer ? 'bold' : 'normal', marginBottom: '32px' }}>
          {player.isSpectator
            ? (uiLanguage === 'TR' ? `Mevcut maç bitene kadar izliyorsunuz. Sıra ${activePlayerName} adlı oyuncuda...` : `Spectating until match ends. Waiting for ${activePlayerName}...`)
            : isActivePlayer 
              ? (uiLanguage === 'TR' ? 'Sıra sende! Hangi turda kelimen oynansın?' : 'Your turn! Pick your round.')
              : (uiLanguage === 'TR' ? `Sıra ${activePlayerName} adlı oyuncuda...` : `Waiting for ${activePlayerName}...`)
          }
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '16px' }}>
          {Array.from({ length: totalRounds }).map((_, idx) => {
            const slotIndex = idx + 1;
            const ownerId = room.roundOwners?.[slotIndex];
            const owner = ownerId ? room.players[ownerId] : null;
            const isAvailable = !ownerId;

            return (
              <button
                key={slotIndex}
                disabled={!isAvailable || !isActivePlayer}
                onClick={() => handleSelectSlot(slotIndex)}
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  backgroundColor: ownerId ? 'var(--bg-card-hover)' : 'var(--bg-main)',
                  border: `2px solid ${ownerId ? (owner?.color || 'var(--border-color)') : 'var(--border-color)'}`,
                  color: ownerId ? 'var(--text-primary)' : 'var(--text-secondary)',
                  cursor: (isAvailable && isActivePlayer) ? 'pointer' : 'default',
                  opacity: (!isAvailable && !ownerId) ? 0.5 : 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '8px',
                  transition: 'all 0.2s'
                }}
                className={(isAvailable && isActivePlayer) ? 'slot-button-active' : ''}
              >
                <div style={{ fontWeight: 'bold', fontSize: '1.2rem' }}>{slotIndex}. Tur</div>
                {ownerId ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.9rem', color: owner?.color || 'var(--text-primary)' }}>
                    <User size={14} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '80px' }}>
                      {owner?.nickname}
                    </span>
                  </div>
                ) : (
                  <div style={{ fontSize: '0.9rem', opacity: 0.7 }}>
                    {uiLanguage === 'TR' ? 'BOŞ' : 'EMPTY'}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <style>{`
        .slot-button-active:hover {
          border-color: var(--color-primary) !important;
          background-color: var(--bg-card-hover) !important;
          transform: translateY(-2px);
        }
      `}</style>
    </div>
  );
};
