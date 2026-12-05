import React, { useEffect } from 'react';
import { X, Volume2, VolumeX, Globe, Sun, Moon, Monitor } from 'lucide-react';
import { translations, Language } from '../utils/translations';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  uiLanguage: Language;
  setUiLanguage: (lang: Language) => void;
  isMuted: boolean;
  toggleMute: () => void;
  isColorblind: boolean;
  setIsColorblind: (val: boolean) => void;
  theme: 'dark' | 'light' | 'system';
  setTheme: (theme: 'dark' | 'light' | 'system') => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  uiLanguage,
  setUiLanguage,
  isMuted,
  toggleMute,
  isColorblind,
  setIsColorblind,
  theme,
  setTheme
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  const t = translations[uiLanguage];

  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: 'fixed',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '20px'
      }}
    >
      <div className="glass-card" role="dialog" aria-modal="true" aria-labelledby="settings-title" style={{
        width: '100%',
        maxWidth: '400px',
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        animation: 'fade-in 0.2s ease-out'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 id="settings-title" style={{ margin: 0, fontSize: '1.5rem', color: 'var(--text-primary)' }}>{t.settingsTitle || 'Settings'}</h2>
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

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Theme Toggle */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: 'var(--text-primary)', fontWeight: 'bold' }}>
              <Sun size={20} />
              {uiLanguage === 'TR' ? 'Tema' : 'Theme'}
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button 
                className={`btn ${theme === 'light' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setTheme('light')}
                style={{ padding: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                title={uiLanguage === 'TR' ? 'Açık' : 'Light'}
              >
                <Sun size={18} />
              </button>
              <button 
                className={`btn ${theme === 'dark' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setTheme('dark')}
                style={{ padding: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                title={uiLanguage === 'TR' ? 'Koyu' : 'Dark'}
              >
                <Moon size={18} />
              </button>
              <button 
                className={`btn ${theme === 'system' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setTheme('system')}
                style={{ padding: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                title={uiLanguage === 'TR' ? 'Sistem' : 'System'}
              >
                <Monitor size={18} />
              </button>
            </div>
          </div>

          {/* Sound Toggle */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: 'var(--text-primary)', fontWeight: 'bold' }}>
              {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
              {t.soundEffects || 'Sound Effects'}
            </div>
            <button 
              className={`btn ${!isMuted ? 'btn-primary' : 'btn-secondary'}`}
              onClick={toggleMute}
              style={{ width: '80px' }}
            >
              {!isMuted ? t.on : t.off}
            </button>
          </div>

          {/* Colorblind Toggle */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: 'var(--text-primary)', fontWeight: 'bold' }}>
              <div style={{ display: 'flex', gap: '4px' }}>
                <span style={{ width: 14, height: 14, backgroundColor: 'var(--color-correct)', borderRadius: 2 }} />
                <span style={{ width: 14, height: 14, backgroundColor: 'var(--color-present)', borderRadius: 2 }} />
              </div>
              {uiLanguage === 'TR' ? 'Renk Körü Modu' : 'Colorblind Mode'}
            </div>
            <button 
              className={`btn ${isColorblind ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setIsColorblind(!isColorblind)}
              style={{ width: '80px' }}
            >
              {isColorblind ? (uiLanguage === 'TR' ? 'Açık' : 'On') : (uiLanguage === 'TR' ? 'Kapalı' : 'Off')}
            </button>
          </div>

          {/* Language Selection */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: 'var(--text-primary)', fontWeight: 'bold' }}>
              <Globe size={20} />
              {t.uiLanguage || 'UI Language'}
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button 
                className={`btn ${uiLanguage === 'TR' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setUiLanguage('TR')}
                style={{ padding: '8px 16px' }}
              >
                TR
              </button>
              <button 
                className={`btn ${uiLanguage === 'EN' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setUiLanguage('EN')}
                style={{ padding: '8px 16px' }}
              >
                EN
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
