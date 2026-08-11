import React, { useState } from 'react';
import { X, Globe, Lock, Timer, Hash, Gamepad2, Zap, Shield, Flag } from 'lucide-react';
import { translations, Language } from '../utils/translations';

interface RoomSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isPublic: boolean;
  onCreate: (settings: { isPublic: boolean; language: 'EN' | 'TR'; roundDuration: number; maxGuesses: number; isHardMode: boolean; gameMode: 'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE' }) => void;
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
  const [maxGuesses, setMaxGuesses] = useState<number>(() => parseInt(localStorage.getItem('wordle_max_guesses') || '6', 10));
  const [isHardMode, setIsHardMode] = useState<boolean>(false);
  const [gameMode, setGameMode] = useState<'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE'>('CLASSIC');

  if (!isOpen) return null;

  const handleSubmit = () => {
    localStorage.setItem('wordle_max_guesses', maxGuesses.toString());
    onCreate({ isPublic, language, roundDuration, maxGuesses, isHardMode, gameMode });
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
            background: 'var(--bg-card-hover)', 
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'var(--color-primary)'
          }}>
            {isPublic ? <Globe size={28} /> : <Lock size={28} />}
          </div>
          <h2 style={{ margin: 0, fontSize: '1.8rem', color: 'var(--text-primary)' }}>
            {isPublic ? t.createPublicRoomTitle : t.createPrivateRoomTitle}
          </h2>
        </div>

        {/* Oyun Modu */}
        <div style={{ marginBottom: '32px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', marginBottom: '16px', fontWeight: 'bold', fontSize: '1.1rem' }}>
            <Gamepad2 size={20} /> Oyun Modu
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            {[
              { id: 'CLASSIC', name: 'Klasik Mod', desc: 'Normal tur sistemi', icon: <Gamepad2 size={28} />, color: '#10B981', gradient: 'linear-gradient(135deg, rgba(16,185,129,0.2), rgba(16,185,129,0.05))' },
              { id: 'WORD_RUSH', name: 'Kelime Yağmuru', desc: 'Sürekli yeni kelime', icon: <Zap size={28} />, color: '#F59E0B', gradient: 'linear-gradient(135deg, rgba(245,158,11,0.2), rgba(245,158,11,0.05))' },
              { id: 'SURVIVAL', name: 'Hayatta Kalma', desc: 'Süreyi bitirmeden dayan', icon: <Shield size={28} />, color: '#EC4899', gradient: 'linear-gradient(135deg, rgba(236,72,153,0.2), rgba(236,72,153,0.05))' },
              { id: 'RELAY_RACE', name: 'Bayrak Yarışı', desc: 'Kırmızı vs Mavi Takım', icon: <Flag size={28} />, color: '#3B82F6', gradient: 'linear-gradient(135deg, rgba(59,130,246,0.2), rgba(59,130,246,0.05))' }
            ].map(mode => {
              const isSelected = gameMode === mode.id;
              return (
                <button
                  key={mode.id}
                  onClick={() => setGameMode(mode.id as any)}
                  style={{
                    position: 'relative',
                    padding: '20px 16px',
                    borderRadius: '16px',
                    background: isSelected ? mode.gradient : 'var(--bg-secondary)',
                    border: `2px solid ${isSelected ? mode.color : 'transparent'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '12px',
                    cursor: 'pointer',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    transform: isSelected ? 'translateY(-4px)' : 'translateY(0)',
                    boxShadow: isSelected ? `0 12px 24px rgba(0,0,0,0.15), 0 0 0 1px rgba(255,255,255,0.05) inset` : '0 4px 12px rgba(0,0,0,0.05)',
                    overflow: 'hidden'
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = '0 8px 16px rgba(0,0,0,0.1)';
                      e.currentTarget.style.background = 'var(--bg-card-hover)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.05)';
                      e.currentTarget.style.background = 'var(--bg-secondary)';
                    }
                  }}
                >
                  <div style={{ 
                    color: isSelected ? mode.color : 'var(--text-muted)',
                    transition: 'color 0.3s',
                    filter: isSelected ? `drop-shadow(0 0 8px ${mode.color})` : 'none'
                  }}>
                    {mode.icon}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ 
                      fontWeight: '800', 
                      fontSize: '1.15rem', 
                      color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                      letterSpacing: '0.02em'
                    }}>
                      {mode.name}
                    </span>
                    <span style={{ 
                      fontSize: '0.85rem', 
                      color: isSelected ? 'var(--text-secondary)' : 'var(--text-muted)',
                      fontWeight: isSelected ? '500' : 'normal'
                    }}>
                      {mode.desc}
                    </span>
                  </div>
                  
                  {isSelected && (
                    <div style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      height: '4px',
                      background: mode.color,
                      boxShadow: `0 0 12px ${mode.color}`
                    }} />
                  )}
                </button>
              );
            })}
          </div>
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
        <div style={{ marginBottom: '32px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', marginBottom: '16px', fontWeight: 'bold', fontSize: '1.1rem' }}>
            <Hash size={20} /> {t.maxGuessesText}
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px' }}>
            {[4, 5, 6, 7, 8].map((g) => (
              <button
                key={g}
                className={`btn ${maxGuesses === g ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '12px 4px', fontSize: '1.1rem' }}
                onClick={() => setMaxGuesses(g)}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {/* Zor Mod */}
        <div style={{ marginBottom: '40px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)', fontWeight: 'bold', fontSize: '1.1rem' }}>
              Zor Mod
            </label>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Açığa çıkan ipuçları sonraki tahminlerde kullanılmalıdır.</span>
          </div>
          <button 
            className={`btn ${isHardMode ? 'btn-danger' : 'btn-secondary'}`}
            onClick={() => setIsHardMode(!isHardMode)}
            style={{ width: '80px', transition: 'background-color 0.2s' }}
          >
            {isHardMode ? (uiLanguage === 'TR' ? 'Açık' : 'On') : (uiLanguage === 'TR' ? 'Kapalı' : 'Off')}
          </button>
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
