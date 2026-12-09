import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, EyeOff, Gamepad2, Globe, Hash, HeartPulse, Lock, ShieldCheck, SlidersHorizontal, Swords, Timer, Users, X, Zap } from 'lucide-react';
import { Difficulty, GameMode } from '../types';
import { GAME_MODES, MODE_DESCRIPTIONS, MODE_HINTS, MODE_LABELS } from '../utils/gameModes';
import { Language, translations } from '../utils/translations';

export interface RoomSettings {
  isPublic: boolean;
  language: 'EN' | 'TR';
  roundDuration: 60 | 90 | 120 | 150 | 86400;
  maxGuesses: 4 | 5 | 6 | 7 | 8;
  isHardMode: boolean;
  gameMode: GameMode;
  difficulty: Difficulty;
  isTeamPlay: boolean;
  chatEnabled: boolean;
}

interface RoomSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isPublic: boolean;
  onCreate: (settings: RoomSettings) => void;
  isCreating: boolean;
  uiLanguage?: Language;
  initialMode?: GameMode;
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
  initialMode = 'CLASSIC',
}) => {
  const t = translations[uiLanguage];
  const [gameMode, setGameMode] = useState<GameMode>(initialMode);
  const [difficulty, setDifficulty] = useState<Difficulty>('NORMAL');
  const [isTeamPlay, setIsTeamPlay] = useState(false);
  const [chatEnabled, setChatEnabled] = useState(false);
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
    setGameMode(initialMode);
    setDifficulty('NORMAL');
    setIsTeamPlay(false);
    setChatEnabled(false);
    closeButtonRef.current?.focus();

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isOpen, isPublic, uiLanguage, initialMode]);

  if (!isOpen) return null;

  const copy = uiLanguage === 'TR'
    ? {
        mode: MODE_LABELS.TR[gameMode],
        subtitle: isPublic ? 'Herkese açık canlı oda' : 'Davet linkiyle özel oda',
        description: MODE_DESCRIPTIONS.TR[gameMode],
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
        hardModeDesc: 'Yeşil harfler yerinde kalır, sarı harfler aynı yere yazılamaz ve gri harfler yasaktır.',
        create: 'Odayı oluştur',
        creating: 'Oda oluşturuluyor…',
        close: 'Kapat',
      }
    : {
        mode: MODE_LABELS.EN[gameMode],
        subtitle: isPublic ? 'Open live multiplayer room' : 'Private invite-only room',
        description: MODE_DESCRIPTIONS.EN[gameMode],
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
        hardModeDesc: 'Keep green letters in place, move yellow letters to new spots, and avoid gray letters.',
        create: 'Create room',
        creating: 'Creating room…',
        close: 'Close',
      };

  const applyPreset = (preset: Preset) => {
    const settings = PRESETS[preset];
    setRoundDuration(settings.roundDuration);
    setMaxGuesses(settings.maxGuesses);
    setIsHardMode(settings.isHardMode);
    setDifficulty('NORMAL');
  };

  const selectedPreset = difficulty === 'HARDCORE' ? undefined : (Object.entries(PRESETS) as Array<[Preset, typeof PRESETS[Preset]]>)
    .find(([, preset]) => preset.roundDuration === roundDuration
      && preset.maxGuesses === maxGuesses
      && preset.isHardMode === isHardMode)?.[0];

  const createRoom = () => {
    onCreate({
      isPublic, language, gameMode, difficulty, chatEnabled,
      roundDuration, maxGuesses: gameMode === 'DUEL' ? 6 : maxGuesses,
      isHardMode, isTeamPlay: gameMode === 'CLASSIC' && isTeamPlay,
    });
  };

  const presetCards: Array<{ id: Preset; title: string; description: string }> = [
    { id: 'CLASSIC', title: copy.classic, description: copy.classicDesc },
    { id: 'CASUAL', title: copy.casual, description: copy.casualDesc },
    { id: 'COMPETITIVE', title: copy.competitive, description: copy.competitiveDesc },
  ];

  const modeIcons: Record<GameMode, React.ReactNode> = {
    CLASSIC: <Gamepad2 size={18} aria-hidden="true" />,
    WORD_RUSH: <Zap size={18} aria-hidden="true" />,
    SURVIVAL: <HeartPulse size={18} aria-hidden="true" />,
    RELAY_RACE: <Users size={18} aria-hidden="true" />,
    DUEL: <Swords size={18} aria-hidden="true" />,
    SECRET_WORD: <EyeOff size={18} aria-hidden="true" />,
  };

  const selectMode = (mode: GameMode) => {
    setGameMode(mode);
    if (mode === 'DUEL') setMaxGuesses(6);
    if (mode === 'SURVIVAL' && roundDuration === 86400) setRoundDuration(90);
  };

  return (
    <section role="dialog" aria-modal="true" aria-labelledby="room-settings-title" style={{ width: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left' }}>
          {isPublic ? <Globe size={26} aria-hidden="true" /> : <Lock size={26} aria-hidden="true" />}
          <div>
            <h2 id="room-settings-title" style={{ margin: 0, fontSize: '1.55rem' }}>
              {isPublic ? t.createPublicRoomTitle : t.createPrivateRoomTitle}
            </h2>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{copy.subtitle}</span>
          </div>
        </div>
        <button ref={closeButtonRef} type="button" className="btn btn-secondary" onClick={onClose} aria-label={copy.close}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <div style={{ padding: 16, border: '1px solid color-mix(in srgb, var(--color-correct) 35%, var(--border-card))', borderRadius: 12, background: 'color-mix(in srgb, var(--color-correct) 7%, var(--bg-card))', textAlign: 'left', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, color: 'var(--color-correct)' }}>
          {modeIcons[gameMode]}
          <strong style={{ fontSize: '1.05rem', color: 'var(--text-primary)' }}>{copy.mode}</strong>
        </div>
        <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.92rem', lineHeight: 1.5 }}>{copy.description}</p>
      </div>

      <fieldset style={{ border: 0, padding: 0, margin: '0 0 20px', textAlign: 'left' }}>
        <legend style={{ fontWeight: 700, marginBottom: 10 }}>{t.gameMode}</legend>
        <div className="room-mode-grid" role="group" aria-label={t.gameMode}>
          {GAME_MODES.map(mode => (
            <button
              key={mode}
              type="button"
              className={`room-mode-card ${gameMode === mode ? 'active' : ''}`}
              aria-pressed={gameMode === mode}
              onClick={() => selectMode(mode)}
            >
              <div className="room-mode-card-head">
                {modeIcons[mode]}
                <strong>{MODE_LABELS[uiLanguage][mode]}</strong>
              </div>
              <span>{MODE_HINTS[uiLanguage][mode]}</span>
            </button>
          ))}
        </div>
      </fieldset>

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

      {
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
              {(gameMode === 'WORD_RUSH' || gameMode === 'DUEL') && <p>{uiLanguage === 'TR'
                ? (gameMode === 'WORD_RUSH' ? 'Word Rush: tek tur, 180 saniye.' : 'Düello: ortak 6 tahmin, her hamle için 20 saniye.')
                : (gameMode === 'WORD_RUSH' ? 'Word Rush: one 180-second round.' : 'Duel: 6 shared guesses, 20 seconds per turn.')}</p>}
              <fieldset>
                <legend><Timer size={16} aria-hidden="true" /> {copy.duration}</legend>
                <div className="segmented-settings">
                  {([60, 90, 120, 150, 86400] as const).map(duration => (
                    <button key={duration} type="button" disabled={gameMode === 'WORD_RUSH' || (gameMode === 'SURVIVAL' && duration === 86400)} aria-pressed={gameMode !== 'WORD_RUSH' && roundDuration === duration} onClick={() => setRoundDuration(duration)}>
                      {duration === 86400 ? '∞' : duration + 's'}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend><Hash size={16} aria-hidden="true" /> {copy.guesses}</legend>
                <div className="segmented-settings five-options">
                  {([4, 5, 6, 7, 8] as const).map(guessCount => (
                    <button key={guessCount} type="button" disabled={gameMode === 'DUEL'} aria-pressed={(gameMode === 'DUEL' ? 6 : maxGuesses) === guessCount} onClick={() => setMaxGuesses(guessCount)}>
                      {guessCount}
                    </button>
                  ))}
                </div>
              </fieldset>

              <button
                type="button"
                className={`hard-mode-toggle ${isHardMode ? 'active' : ''}`}
                aria-pressed={isHardMode}
                onClick={() => { setIsHardMode(current => !current); setDifficulty('NORMAL'); }}
              >
                <ShieldCheck size={21} aria-hidden="true" />
                <span><strong>{copy.hardMode}</strong><small>{copy.hardModeDesc}</small></span>
              </button>
              <button type="button" className={`hard-mode-toggle ${difficulty === 'HARDCORE' ? 'active' : ''}`}
                aria-pressed={difficulty === 'HARDCORE'} onClick={() => { setDifficulty(value => value === 'HARDCORE' ? 'NORMAL' : 'HARDCORE'); setIsHardMode(false); }}>
                <ShieldCheck size={21} /><span><strong>Hardcore</strong><small>{uiLanguage === 'TR' ? 'Harflerin konumu gizli; yalnızca renk adetlerini görür, kutuları kendin işaretlersin.' : 'Only clue counts are shown. Mark the tiles yourself.'}</small></span>
              </button>
              {gameMode === 'CLASSIC' && <label className="hard-mode-toggle">
                <input type="checkbox" checked={isTeamPlay} onChange={e => setIsTeamPlay(e.target.checked)} />
                <span>{uiLanguage === 'TR' ? 'Takımlı oyun (4 takım)' : 'Team play (4 teams)'}</span>
              </label>}
              <label className="hard-mode-toggle">
                <input type="checkbox" checked={chatEnabled} onChange={e => setChatEnabled(e.target.checked)} />
                <span>{uiLanguage === 'TR' ? 'Oda sohbeti' : 'Room chat'}</span>
              </label>
            </div>
          )}
        </>
      }

      <button type="button" className="btn btn-primary" onClick={createRoom} disabled={isCreating} style={{ width: '100%', padding: 16, fontSize: '1.1rem' }}>
        {isCreating ? copy.creating : copy.create}
      </button>
    </section>
  );
};
