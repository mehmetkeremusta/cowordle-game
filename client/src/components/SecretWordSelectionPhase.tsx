import React, { useState } from 'react';
import { Socket } from 'socket.io-client';
import { Room, Player } from '../types';
import { Timer, Send } from 'lucide-react';
import { Language } from '../utils/translations';

interface SecretWordSelectionPhaseProps {
  socket: Socket;
  room: Room;
  player: Player;
  uiLanguage: Language;
}

export const SecretWordSelectionPhase: React.FC<SecretWordSelectionPhaseProps> = ({ socket, room, player, uiLanguage }) => {
  const [word, setWord] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (word.length !== 5) {
      setError(uiLanguage === 'TR' ? 'Kelime 5 harfli olmalıdır.' : 'Word must be 5 letters.');
      return;
    }
    setIsSubmitting(true);
    setError(null);

    socket.timeout(8000).emit('submit_secret_word', { roomId: room.id, word }, (timeoutErr: Error | null, response?: { success: boolean; error?: string }) => {
      setIsSubmitting(false);
      if (timeoutErr || !response) {
        setError(uiLanguage === 'TR' ? 'Bağlantı gecikti, tekrar deneyin.' : 'Connection timed out, please retry.');
        return;
      }
      if (!response.success) {
        setError(response.error || (uiLanguage === 'TR' ? 'Kelime gönderilemedi.' : 'Could not submit word.'));
      } else {
        sessionStorage.setItem(
          `cowordle_secret_${room.id}`,
          word.toLocaleUpperCase(room.language === 'TR' ? 'tr-TR' : 'en-US')
        );
        setWord('');
      }
    });
  };

  const hasSubmitted = Boolean(player.hasSubmittedSecretWord);

  return (
    <div className="game-container">
      <div style={{
        backgroundColor: 'var(--bg-card)',
        padding: '32px',
        borderRadius: '16px',
        boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
        maxWidth: '500px',
        width: '100%',
        margin: '0 auto',
        marginTop: '10vh',
        textAlign: 'center',
        border: '1px solid var(--border-color)',
        animation: 'slide-up 0.4s ease-out'
      }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            color: '#EF4444',
            padding: '8px 16px',
            borderRadius: '20px',
            fontWeight: 'bold'
          }}>
            <Timer size={20} />
            <span>{room.timeRemaining}s</span>
          </div>
        </div>

        <h2 style={{ fontSize: '1.8rem', marginBottom: '8px', color: 'var(--text-primary)' }}>
          {uiLanguage === 'TR' ? 'Tuzak Kelimeni Belirle!' : 'Set Your Trap Word!'}
        </h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '32px' }}>
          {player.isSpectator 
            ? (uiLanguage === 'TR' ? 'Mevcut maç bitene kadar diğer oyuncuları izliyorsunuz.' : 'You are spectating until the current match ends.') 
            : (uiLanguage === 'TR' ? 'Diğer oyuncuların bulmaya çalışacağı, sözlükte geçen geçerli bir 5 harfli kelime gir.' : 'Enter a valid 5-letter word for others to guess.')}
        </p>

        {player.isSpectator ? (
          <div style={{
            padding: '24px',
            backgroundColor: 'var(--bg-card)',
            borderRadius: '12px',
            border: '1px solid var(--border-color)'
          }}>
            <h3 style={{ color: 'var(--color-primary)', marginBottom: '8px' }}>İzleyici Modu</h3>
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>
              {uiLanguage === 'TR' ? 'Oyuncuların kelimelerini belirlemeleri bekleniyor...' : 'Waiting for players to set their words...'}
            </p>
          </div>
        ) : hasSubmitted ? (
          <div style={{
            padding: '24px',
            backgroundColor: 'var(--bg-card-hover)',
            borderRadius: '12px',
            border: '1px dashed var(--border-color)'
          }}>
            <h3 style={{ color: 'var(--color-primary)', marginBottom: '8px' }}>
              {uiLanguage === 'TR' ? 'Kelime Onaylandı!' : 'Word Confirmed!'}
            </h3>
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>
              {uiLanguage === 'TR' ? 'Diğer oyuncuların seçimi bekleniyor...' : 'Waiting for others...'}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <input
              type="text"
              maxLength={5}
              value={word}
              onChange={(e) => {
                const upper = e.target.value.toLocaleUpperCase(room.language === 'TR' ? 'tr-TR' : 'en-US');
                const cleaned = room.language === 'TR'
                  ? upper.replace(/[^A-ZÇĞİÖŞÜ]/g, '')
                  : upper.replace(/[^A-Z]/g, '');
                setWord(cleaned.slice(0, 5));
              }}
              placeholder={uiLanguage === 'TR' ? '5 harf...' : '5 letters...'}
              style={{
                width: '100%',
                padding: '20px',
                fontSize: '1.5rem',
                textAlign: 'center',
                letterSpacing: '8px',
                borderRadius: '8px',
                border: '2px solid var(--border-color)',
                backgroundColor: 'var(--bg-main)',
                color: 'var(--text-primary)',
                outline: 'none'
              }}
              autoFocus
            />
            {error && (
              <div style={{ color: '#EF4444', fontSize: '0.9rem', padding: '8px', backgroundColor: 'rgba(239, 68, 68, 0.1)', borderRadius: '4px' }}>
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={word.length !== 5 || isSubmitting}
              className="btn btn-primary"
              style={{ padding: '16px', fontSize: '1.1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
            >
              <Send size={20} /> {isSubmitting ? (uiLanguage === 'TR' ? 'Gönderiliyor...' : 'Submitting...') : (uiLanguage === 'TR' ? 'Onayla' : 'Confirm')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
