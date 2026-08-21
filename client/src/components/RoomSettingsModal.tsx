import React, { useEffect, useRef, useState } from 'react';
import { Gamepad2, Globe, Hash, Lock, Timer, X } from 'lucide-react';
import { Language, translations } from '../utils/translations';

interface RoomSettings {
  isPublic: boolean;
  language: 'EN' | 'TR';
  roundDuration: 90;
  maxGuesses: 6;
  isHardMode: false;
  gameMode: 'CLASSIC';
  isTeamPlay: false;
  difficulty: 'NORMAL';
  chatEnabled: false;
}

interface RoomSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isPublic: boolean;
  onCreate: (settings: RoomSettings) => void;
  isCreating: boolean;
  uiLanguage?: Language;
}

export const RoomSettingsModal: React.FC<RoomSettingsModalProps> = ({
  isOpen,
  onClose,
  isPublic,
  onCreate,
  isCreating,
  uiLanguage = 'TR',
}) => {
  const t = translations[uiLanguage];
  const [language, setLanguage] = useState<'TR' | 'EN'>(uiLanguage);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    closeButtonRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const copy = uiLanguage === 'TR'
    ? {
        mode: 'Klasik maç',
        description: '5 tur, tur başına 90 saniye ve 6 tahmin hakkı.',
        language: 'Kelime dili',
        create: 'Odayı oluştur',
        creating: 'Oda oluşturuluyor…',
        close: 'Kapat',
      }
    : {
        mode: 'Classic match',
        description: '5 rounds, 90 seconds per round and 6 guesses.',
        language: 'Word language',
        create: 'Create room',
        creating: 'Creating room…',
        close: 'Close',
      };

  const createRoom = () => {
    onCreate({
      isPublic,
      language,
      roundDuration: 90,
      maxGuesses: 6,
      isHardMode: false,
      gameMode: 'CLASSIC',
      isTeamPlay: false,
      difficulty: 'NORMAL',
      chatEnabled: false,
    });
  };

  return (
    <section role="dialog" aria-modal="true" aria-labelledby="room-settings-title" style={{ width: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {isPublic ? <Globe size={26} aria-hidden="true" /> : <Lock size={26} aria-hidden="true" />}
          <h2 id="room-settings-title" style={{ margin: 0, fontSize: '1.6rem' }}>
            {isPublic ? t.createPublicRoomTitle : t.createPrivateRoomTitle}
          </h2>
        </div>
        <button ref={closeButtonRef} type="button" className="btn btn-secondary" onClick={onClose} aria-label={copy.close}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <div style={{ padding: 20, border: '1px solid var(--border-card)', borderRadius: 12, background: 'var(--bg-card)', textAlign: 'left', marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
          <Gamepad2 size={24} color="var(--color-correct)" aria-hidden="true" />
          <strong style={{ fontSize: '1.15rem' }}>{copy.mode}</strong>
        </div>
        <p style={{ color: 'var(--text-secondary)', margin: '0 0 16px' }}>{copy.description}</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <span className="badge badge-info"><Timer size={14} aria-hidden="true" />90s</span>
          <span className="badge badge-info"><Hash size={14} aria-hidden="true" />6</span>
          <span className="badge badge-success">5 {uiLanguage === 'TR' ? 'tur' : 'rounds'}</span>
        </div>
      </div>

      <fieldset style={{ border: 0, padding: 0, margin: '0 0 28px', textAlign: 'left' }}>
        <legend style={{ fontWeight: 700, marginBottom: 12 }}>{copy.language}</legend>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {(['TR', 'EN'] as const).map(option => (
            <button
              key={option}
              type="button"
              className={`btn ${language === option ? 'btn-primary' : 'btn-secondary'}`}
              aria-pressed={language === option}
              onClick={() => setLanguage(option)}
              style={{ padding: 14 }}
            >
              {option === 'TR' ? '🇹🇷 Türkçe' : '🇬🇧 English'}
            </button>
          ))}
        </div>
      </fieldset>

      <button type="button" className="btn btn-primary" onClick={createRoom} disabled={isCreating} style={{ width: '100%', padding: 16, fontSize: '1.1rem' }}>
        {isCreating ? copy.creating : copy.create}
      </button>
    </section>
  );
};
