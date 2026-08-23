import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Gamepad2, Globe, Hash, Lock, ShieldCheck, SlidersHorizontal, Timer, X } from 'lucide-react';
import { Language, translations } from '../utils/translations';

export interface RoomSettings {
  isPublic: boolean;
  language: 'EN' | 'TR';
  roundDuration: 60 | 90 | 120 | 150;
  maxGuesses: 4 | 5 | 6 | 7 | 8;
  isHardMode: boolean;
}

interface RoomSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isPublic: boolean;
  onCreate: (settings: RoomSettings) => void;
  isCreating: boolean;
  uiLanguage?: Language;
}

type Preset = 'CLASSIC' | 'CASUAL' | 'COMPETITIVE';

const PRESETS: Record<Preset, Pick<RoomSettings, 'roundDuration' | 'maxGuesses' | 'isHardMode'>> = {
  CLASSIC: { roundDuration: 90, maxGuesses: 6, isHardMode: false },
  CASUAL: { roundDuration: 120, maxGuesses: 8, isHardMode: false },
  COMPETITIVE: { roundDuration: 60, maxGuesses: 6, isHardMode: true },
};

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
  const [roundDuration, setRoundDuration] = useState<RoomSettings['roundDuration']>(90);
  const [maxGuesses, setMaxGuesses] = useState<RoomSettings['maxGuesses']>(6);
  const [isHardMode, setIsHardMode] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLanguage(uiLanguage);
    setRoundDuration(90);
    setMaxGuesses(6);
    setIsHardMode(false);
    setShowAdvanced(false);
    closeButtonRef.current?.focus();

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isOpen, isPublic, onClose, uiLanguage]);

  if (!isOpen) return null;

  const copy = uiLanguage === 'TR'
    ? {
        mode: 'Klasik maç',
        description: isPublic
          ? 'Herkese açık havuz dengeli kalsın diye standart kurallarla oynanır.'
          : 'Arkadaş odanı hazır paketle kur veya gelişmiş ayarları kendin belirle.',
        language: 'Kelime dili',
        presets: 'Hazır oyun tarzı',
        classic: 'Klasik',
        classicDesc: 'Dengeli ve tanıdık',
        casual: 'Rahat',
        casualDesc: 'Daha uzun süre ve hak',
        competitive: 'Rekabetçi',
        competitiveDesc: 'Hızlı ve zor mod',
        advanced: 'Gelişmiş ayarlar',
        duration: 'Tur süresi',
        guesses: 'Tahmin hakkı',
        hardMode: 'Zor mod',
        hardModeDesc: 'Bulduğun yeşil ve sarı ipuçlarını sonraki tahminlerde kullanmalısın.',
        publicNotice: 'Public odalar: 5 tur · 90 saniye · 6 tahmin',
        create: 'Odayı oluştur',
        creating: 'Oda oluşturuluyor…',
        close: 'Kapat',
      }
    : {
        mode: 'Classic match',
        description: isPublic
          ? 'Public matchmaking uses standard rules to keep the player pool healthy.'
          : 'Choose a preset for your friend room or tune the advanced settings.',
        language: 'Word language',
        presets: 'Game preset',
        classic: 'Classic',
        classicDesc: 'Balanced and familiar',
        casual: 'Casual',
        casualDesc: 'More time and guesses',
        competitive: 'Competitive',
        competitiveDesc: 'Fast with hard mode',
        advanced: 'Advanced settings',
        duration: 'Round duration',
        guesses: 'Guess limit',
        hardMode: 'Hard mode',
        hardModeDesc: 'Revealed green and yellow hints must be used in later guesses.',
        publicNotice: 'Public rooms: 5 rounds · 90 seconds · 6 guesses',
        create: 'Create room',
        creating: 'Creating room…',
        close: 'Close',
      };

  const applyPreset = (preset: Preset) => {
    const settings = PRESETS[preset];
    setRoundDuration(settings.roundDuration);
    setMaxGuesses(settings.maxGuesses);
    setIsHardMode(settings.isHardMode);
  };

  const selectedPreset = (Object.entries(PRESETS) as Array<[Preset, typeof PRESETS[Preset]]>)
    .find(([, preset]) => preset.roundDuration === roundDuration
      && preset.maxGuesses === maxGuesses
      && preset.isHardMode === isHardMode)?.[0];

  const createRoom = () => {
    const fixedPublicSettings = PRESETS.CLASSIC;
    onCreate({
      isPublic,
      language,
      ...(isPublic ? fixedPublicSettings : { roundDuration, maxGuesses, isHardMode }),
    });
  };

  const presetCards: Array<{ id: Preset; title: string; description: string }> = [
    { id: 'CLASSIC', title: copy.classic, description: copy.classicDesc },
    { id: 'CASUAL', title: copy.casual, description: copy.casualDesc },
    { id: 'COMPETITIVE', title: copy.competitive, description: copy.competitiveDesc },
  ];

  return (
    <section role="dialog" aria-modal="true" aria-labelledby="room-settings-title" style={{ width: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left' }}>
          {isPublic ? <Globe size={26} aria-hidden="true" /> : <Lock size={26} aria-hidden="true" />}
          <div>
            <h2 id="room-settings-title" style={{ margin: 0, fontSize: '1.6rem' }}>
              {isPublic ? t.createPublicRoomTitle : t.createPrivateRoomTitle}
            </h2>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{copy.mode}</span>
          </div>
        </div>
        <button ref={closeButtonRef} type="button" className="btn btn-secondary" onClick={onClose} aria-label={copy.close}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <div style={{ padding: 18, border: '1px solid var(--border-card)', borderRadius: 12, background: 'var(--bg-card)', textAlign: 'left', marginBottom: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
          <Gamepad2 size={23} color="var(--color-correct)" aria-hidden="true" />
          <strong style={{ fontSize: '1.1rem' }}>{copy.mode}</strong>
        </div>
        <p style={{ color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>{copy.description}</p>
      </div>

      <fieldset style={{ border: 0, padding: 0, margin: '0 0 22px', textAlign: 'left' }}>
        <legend style={{ fontWeight: 700, marginBottom: 10 }}>{copy.language}</legend>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {(['TR', 'EN'] as const).map(option => (
            <button
              key={option}
              type="button"
              className={`btn ${language === option ? 'btn-primary' : 'btn-secondary'}`}
              aria-pressed={language === option}
              onClick={() => setLanguage(option)}
              style={{ padding: 13 }}
            >
              {option === 'TR' ? 'Türkçe' : 'English'}
            </button>
          ))}
        </div>
      </fieldset>

      {isPublic ? (
        <div className="badge badge-info" style={{ width: '100%', justifyContent: 'center', padding: 12, marginBottom: 22 }}>
          <ShieldCheck size={17} aria-hidden="true" /> {copy.publicNotice}
        </div>
      ) : (
        <>
          <fieldset style={{ border: 0, padding: 0, margin: '0 0 18px', textAlign: 'left' }}>
            <legend style={{ fontWeight: 700, marginBottom: 10 }}>{copy.presets}</legend>
            <div className="room-preset-grid">
              {presetCards.map(preset => (
                <button
                  key={preset.id}
                  type="button"
                  className={`room-preset-card ${selectedPreset === preset.id ? 'active' : ''}`}
                  aria-pressed={selectedPreset === preset.id}
                  onClick={() => applyPreset(preset.id)}
                >
                  <strong>{preset.title}</strong>
                  <span>{preset.description}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowAdvanced(current => !current)}
            aria-expanded={showAdvanced}
            aria-controls="advanced-room-settings"
            style={{ width: '100%', display: 'flex', justifyContent: 'space-between', marginBottom: showAdvanced ? 14 : 22 }}
          >
            <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <SlidersHorizontal size={18} aria-hidden="true" /> {copy.advanced}
            </span>
            <ChevronDown size={18} aria-hidden="true" style={{ transform: showAdvanced ? 'rotate(180deg)' : 'none', transition: 'transform 160ms ease' }} />
          </button>

          {showAdvanced && (
            <div id="advanced-room-settings" className="advanced-room-settings">
              <fieldset>
                <legend><Timer size={16} aria-hidden="true" /> {copy.duration}</legend>
                <div className="segmented-settings">
                  {([60, 90, 120, 150] as const).map(duration => (
                    <button key={duration} type="button" aria-pressed={roundDuration === duration} onClick={() => setRoundDuration(duration)}>
                      {duration}s
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend><Hash size={16} aria-hidden="true" /> {copy.guesses}</legend>
                <div className="segmented-settings five-options">
                  {([4, 5, 6, 7, 8] as const).map(guessCount => (
                    <button key={guessCount} type="button" aria-pressed={maxGuesses === guessCount} onClick={() => setMaxGuesses(guessCount)}>
                      {guessCount}
                    </button>
                  ))}
                </div>
              </fieldset>

              <button
                type="button"
                className={`hard-mode-toggle ${isHardMode ? 'active' : ''}`}
                aria-pressed={isHardMode}
                onClick={() => setIsHardMode(current => !current)}
              >
                <ShieldCheck size={21} aria-hidden="true" />
                <span><strong>{copy.hardMode}</strong><small>{copy.hardModeDesc}</small></span>
              </button>
            </div>
          )}
        </>
      )}

      <button type="button" className="btn btn-primary" onClick={createRoom} disabled={isCreating} style={{ width: '100%', padding: 16, fontSize: '1.1rem' }}>
        {isCreating ? copy.creating : copy.create}
      </button>
    </section>
  );
};
