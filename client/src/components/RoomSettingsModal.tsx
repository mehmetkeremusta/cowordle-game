import React, { useState } from 'react';
import { X, Globe, Lock, Timer, Hash } from 'lucide-react';
interface RoomSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isPublic: boolean;
  onCreate: (settings: { isPublic: boolean; language: 'EN' | 'TR'; roundDuration: number; maxGuesses: number }) => void;
  isCreating: boolean;
}

export const RoomSettingsModal: React.FC<RoomSettingsModalProps> = ({ isOpen, onClose, isPublic, onCreate, isCreating }) => {
  const [language, setLanguage] = useState<'TR' | 'EN'>(() => (localStorage.getItem('wordle_language') as 'TR'|'EN') || 'TR');
  const [roundDuration, setRoundDuration] = useState<number>(90);
  const [maxGuesses, setMaxGuesses] = useState<number>(8);

  if (!isOpen) return null;

  const handleSubmit = () => {
    onCreate({ isPublic, language, roundDuration, maxGuesses });
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.7)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '20px'
    }}>
      <div className="glass-card" style={{
        width: '100%',
        maxWidth: '480px',
        position: 'relative',
        animation: 'pop 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
      }}>
        <button 
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '20px', right: '20px',
            background: 'none', border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            padding: '4px',
          }}
        >
          <X size={24} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
          <div style={{ 
            width: '48px', height: '48px', 
            borderRadius: '12px', 
            background: 'rgba(99, 102, 241, 0.1)', 
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'var(--color-primary)'
          }}>
            {isPublic ? <Globe size={24} /> : <Lock size={24} />}
          </div>
          <h2 style={{ margin: 0, fontSize: '1.5rem', color: 'var(--text-main)' }}>
            {isPublic ? 'Açık Oda Kur' : 'Gizli Oda Kur'}
          </h2>
        </div>

        {/* Oyun Dili */}
        <div style={{ marginBottom: '24px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', marginBottom: '12px', fontWeight: '500' }}>
            <Globe size={18} /> Hedef Kelime Dili
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <button 
              className={`btn ${language === 'TR' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setLanguage('TR')}
            >
              Türkçe
            </button>
            <button 
              className={`btn ${language === 'EN' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setLanguage('EN')}
            >
              English
            </button>
          </div>
        </div>

        {/* Tur Süresi */}
        <div style={{ marginBottom: '24px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', marginBottom: '12px', fontWeight: '500' }}>
            <Timer size={18} /> Tur Süresi
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
            {[60, 90, 120, 150].map((dur) => (
              <button
                key={dur}
                className={`btn ${roundDuration === dur ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '10px 4px', fontSize: '0.9rem' }}
                onClick={() => setRoundDuration(dur)}
              >
                {dur} sn
              </button>
            ))}
          </div>
        </div>

        {/* Tahmin Hakkı */}
        <div style={{ marginBottom: '32px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', marginBottom: '12px', fontWeight: '500' }}>
            <Hash size={18} /> Tahmin Hakkı
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px' }}>
            {[4, 5, 6, 7, 8].map((g) => (
              <button
                key={g}
                className={`btn ${maxGuesses === g ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '10px 4px', fontSize: '1rem' }}
                onClick={() => setMaxGuesses(g)}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <button 
          className="btn btn-primary" 
          style={{ width: '100%', padding: '16px', fontSize: '1.1rem', background: 'linear-gradient(135deg, var(--color-primary), #4F46E5)' }}
          onClick={handleSubmit}
          disabled={isCreating}
        >
          {isCreating ? 'Oda Kuruluyor...' : 'Odayı Başlat'}
        </button>
      </div>
    </div>
  );
};
