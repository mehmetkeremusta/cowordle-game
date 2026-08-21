import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { translations, Language } from '../utils/translations';

interface NicknameModalProps {
  isOpen: boolean;
  uiLanguage: Language;
  onSave: (nickname: string) => void;
  onClose: () => void;
  initialNickname?: string;
}

export const NicknameModal: React.FC<NicknameModalProps> = ({ isOpen, uiLanguage, onSave, onClose, initialNickname = '' }) => {
  const t = translations[uiLanguage];
  const [nickname, setNickname] = useState(initialNickname);
  const [error, setError] = useState('');
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setNickname(initialNickname);
      setError('');
      setIsClosing(false);
    }
  }, [isOpen, initialNickname]);

  if (!isOpen && !isClosing) return null;

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      onClose();
      setIsClosing(false);
    }, 200); // Matches animation duration
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    
    const trimmed = nickname.trim();
    if (!trimmed) {
      setError(uiLanguage === 'TR' ? 'Bir takma ad girmelisin.' : 'You must enter a nickname.');
      return;
    }
    if (trimmed.length < 2) {
      setError(uiLanguage === 'TR' ? 'Takma ad en az 2 karakter olmalı.' : 'Nickname must be at least 2 characters.');
      return;
    }
    if (trimmed.length > 15) {
      setError(uiLanguage === 'TR' ? 'Takma ad en fazla 15 karakter olabilir.' : 'Nickname can be at most 15 characters.');
      return;
    }

    onSave(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      handleClose();
    }
  };

  return (
    <div 
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nickname-modal-title"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.4)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 9999,
        padding: '20px',
        opacity: isClosing ? 0 : 1,
        transition: 'opacity 0.2s ease',
      }}
      onClick={handleClose}
    >
      <div 
        style={{
          width: '100%',
          maxWidth: '420px',
          backgroundColor: 'var(--bg-card)',
          borderRadius: '16px',
          border: '1px solid var(--border-card)',
          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
          padding: '24px',
          position: 'relative',
          transform: isClosing ? 'scale(0.95)' : 'scale(1)',
          opacity: isClosing ? 0 : 1,
          transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={handleClose}
          type="button"
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            background: 'none',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '4px',
            borderRadius: '50%',
            transition: 'all 0.2s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)';
            e.currentTarget.style.color = 'var(--text-primary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'transparent';
            e.currentTarget.style.color = 'var(--text-muted)';
          }}
        >
          <X size={20} />
        </button>

        <h3 id="nickname-modal-title" style={{ margin: '0 0 8px 0', fontSize: '1.4rem', color: 'var(--text-primary)' }}>
          {uiLanguage === 'TR' ? 'Oyuna hazırsın!' : 'Ready to play!'}
        </h3>
        <p style={{ margin: '0 0 24px 0', color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
          {uiLanguage === 'TR' ? 'Önce seni nasıl çağıracağımızı seç.' : 'First, choose what we should call you.'}
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label htmlFor="nickname-input" style={{ display: 'none' }}>Nickname</label>
            <input
              id="nickname-input"
              type="text"
              autoFocus
              className="custom-input"
              value={nickname}
              onChange={(e) => {
                setNickname(e.target.value);
                if (error) setError(''); // Clear error on typing
              }}
              onKeyDown={handleKeyDown}
              placeholder={t.nicknamePlaceholder}
              maxLength={15}
              style={{
                width: '100%',
                padding: '14px 16px',
                borderRadius: '12px',
                fontSize: '1.1rem',
                textAlign: 'left',
                fontWeight: '600',
              }}
            />
            {error && (
              <div style={{ color: '#EF4444', fontSize: '0.85rem', marginTop: '8px', fontWeight: 'bold' }}>
                {error}
              </div>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ 
              width: '100%', 
              padding: '14px', 
              fontSize: '1.05rem', 
              borderRadius: '12px',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#fff', opacity: 0.8, display: 'inline-block' }}></span>
            {uiLanguage === 'TR' ? 'Devam Et' : 'Continue'}
          </button>
        </form>

        <p style={{ margin: '16px 0 0 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
          {uiLanguage === 'TR' ? 'Takma adını daha sonra değiştirebilirsin.' : 'You can change your nickname later.'}
        </p>
      </div>
    </div>
  );
};
