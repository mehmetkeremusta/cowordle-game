import React, { useState } from 'react';
import { X, Globe, Lock, Timer, Hash } from 'lucide-react';
import { translations, Language } from '../utils/translations';

interface RoomSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isPublic: boolean;
  onCreate: (settings: { isPublic: boolean; language: 'EN' | 'TR'; roundDuration: number; maxGuesses: number }) => void;
  isCreating: boolean;
  uiLanguage?: Language;
}

export const RoomSettingsModal: React.FC<RoomSettingsModalProps> = ({ 
  isOpen, 
  onClose, 
  isPublic, 
  onCreate, 
  isCreating,
  uiLanguage = 'TR'
}) => {
  const t = translations[uiLanguage];
  const [language, setLanguage] = useState<'TR' | 'EN'>(() => (localStorage.getItem('wordle_language') as 'TR'|'EN') || 'TR');
  const [roundDuration, setRoundDuration] = useState<number>(90);
  const [maxGuesses, setMaxGuesses] = useState<number>(() => parseInt(localStorage.getItem('wordle_maxGuesses') || '5'));

  if (!isOpen) return null;

  const handleSubmit = () => {
    onCreate({ isPublic, language, roundDuration, maxGuesses });
  };

  return (
    <div style={{
      width: '100%',
      display: 'flex',
      flexDirection: 'column',
      gap: '24px',
      animation: 'fade-in 0.3s ease-out'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
        <button 
          onClick={onClose}
          style={{
            background: 'none', border: 'none',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '1rem',
            fontWeight: 'bold',
            padding: '8px 0',
            transition: 'color 0.2s'
          }}
          onMouseEnter={(e) => e.currentTarget.style.color = 'var(--text-primary)'}
          onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-secondary)'}
        >
          <X size={20} />
          <span>{t.back}</span>
        </button>
      </div>

      <div style={{
        width: '100%'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '32px' }}>
          <div style={{ 
            width: '56px', height: '56px', 
            borderRadius: '16px', 
            background: 'rgba(99, 102, 241, 0.1)', 
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'var(--color-primary)'
          }}>
            {isPublic ? <Globe size={28} /> : <Lock size={28} />}
          </div>
          <h2 style={{ margin: 0, fontSize: '1.8rem', color: 'var(--text-primary)' }}>
            {isPublic ? t.createPublicRoomTitle : t.createPrivateRoomTitle}
          </h2>
        </div>

        {/* Oyun Dili */}
        <div style={{ marginBottom: '32px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', marginBottom: '16px', fontWeight: 'bold', fontSize: '1.1rem' }}>
            <Globe size={20} /> {t.targetWordLang}
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <button 
              className={`btn ${language === 'TR' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '16px' }}
              onClick={() => setLanguage('TR')}
            >
              {t.turkish}
            </button>
            <button 
              className={`btn ${language === 'EN' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '16px' }}
              onClick={() => setLanguage('EN')}
            >
              {t.english}
            </button>
          </div>
        </div>

        {/* Tur Süresi */}
        <div style={{ marginBottom: '32px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', marginBottom: '16px', fontWeight: 'bold', fontSize: '1.1rem' }}>
            <Timer size={20} /> {t.roundDuration}
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
            {[60, 90, 120, 150].map((dur) => (
              <button
                key={dur}
                className={`btn ${roundDuration === dur ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '12px 4px', fontSize: '1rem' }}
                onClick={() => setRoundDuration(dur)}
              >
                {dur} {t.seconds}
              </button>
            ))}
          </div>
        </div>

        {/* Tahmin Hakkı */}
        <div style={{ marginBottom: '40px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', marginBottom: '16px', fontWeight: 'bold', fontSize: '1.1rem' }}>
            <Hash size={20} /> {t.maxGuessesText}
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px' }}>
            {[4, 5, 6, 7, 8].map((g) => (
              <button
                key={g}
                className={`btn ${maxGuesses === g ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '12px 4px', fontSize: '1.1rem' }}
                onClick={() => {
                  setMaxGuesses(g);
                  localStorage.setItem('wordle_maxGuesses', g.toString());
                }}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <button 
          className="btn btn-primary" 
          style={{ width: '100%', padding: '20px', fontSize: '1.2rem', background: 'linear-gradient(135deg, var(--color-primary), #4F46E5)', boxShadow: '0 8px 24px rgba(99, 102, 241, 0.4)' }}
          onClick={handleSubmit}
          disabled={isCreating}
        >
          {isCreating ? t.creatingRoom : t.createAndStartRoom}
        </button>
      </div>
    </div>
  );
};
