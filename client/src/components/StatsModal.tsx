import React from 'react';
import { X, BarChart3 } from 'lucide-react';
import { getStats } from '../utils/stats';
import { Language } from '../utils/translations';

interface StatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  uiLanguage: Language;
}

export const StatsModal: React.FC<StatsModalProps> = ({ isOpen, onClose, uiLanguage }) => {
  if (!isOpen) return null;

  const stats = getStats();
  const winRate = stats.played > 0 ? Math.round((stats.wins / stats.played) * 100) : 0;

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'var(--bg-card)',
      backdropFilter: 'blur(4px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '20px'
    }}>
      <div className="glass-card" style={{
        width: '100%',
        maxWidth: '400px',
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        animation: 'fade-in 0.2s ease-out'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <BarChart3 size={24} color="var(--color-primary)" />
            <h2 style={{ margin: 0, fontSize: '1.5rem', color: 'var(--text-primary)' }}>
              {uiLanguage === 'TR' ? 'İstatistikler' : 'Statistics'}
            </h2>
          </div>
          <button 
            onClick={onClose}
            style={{
              background: 'none', border: 'none',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              padding: '8px',
              borderRadius: '50%',
              transition: 'background-color 0.2s'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
          >
            <X size={24} />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
          
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', backgroundColor: 'var(--bg-card-hover)', padding: '16px', borderRadius: '8px' }}>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)' }}>{stats.played}</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center' }}>
              {uiLanguage === 'TR' ? 'Oynanan Oyun' : 'Played'}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', backgroundColor: 'var(--bg-card-hover)', padding: '16px', borderRadius: '8px' }}>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)' }}>%{winRate}</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center' }}>
              {uiLanguage === 'TR' ? 'Kazanma Oranı' : 'Win %'}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', backgroundColor: 'var(--bg-card-hover)', padding: '16px', borderRadius: '8px' }}>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)' }}>{stats.currentStreak}</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center' }}>
              {uiLanguage === 'TR' ? 'Mevcut Seri' : 'Current Streak'}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', backgroundColor: 'var(--bg-card-hover)', padding: '16px', borderRadius: '8px' }}>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)' }}>{stats.maxStreak}</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center' }}>
              {uiLanguage === 'TR' ? 'Maks. Seri' : 'Max Streak'}
            </div>
          </div>

        </div>
        
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center', margin: 0 }}>
          {uiLanguage === 'TR' ? 'İstatistikler cihazınıza özel tutulur ve sadece tek oyunculu modu yansıtır.' : 'Stats are stored locally and reflect single player mode.'}
        </p>

      </div>
    </div>
  );
};
