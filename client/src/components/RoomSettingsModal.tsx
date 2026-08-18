import React, { useState } from 'react';
import { X, Globe, Lock, Timer, Hash, Gamepad2, Zap, Shield, Flag, ChevronDown, Users, Ghost } from 'lucide-react';
import { translations, Language } from '../utils/translations';

interface RoomSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isPublic: boolean;
  onCreate: (settings: { isPublic: boolean; language: 'EN' | 'TR'; roundDuration: number; maxGuesses: number; isHardMode: boolean; gameMode: 'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE' | 'SECRET_WORD' | 'DUEL'; isTeamPlay: boolean; difficulty: 'NORMAL' | 'HARDCORE'; chatEnabled: boolean }) => void;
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
  const [roundDuration, setRoundDuration] = useState<number>(86400);
  const [maxGuesses, setMaxGuesses] = useState<number>(() => {
    const saved = localStorage.getItem('wordle_max_guesses');
    return saved ? parseInt(saved, 10) : 6;
  });
  const [isHardMode, setIsHardMode] = useState<boolean>(false);
  const [playStyle, setPlayStyle] = useState<'CLASSIC' | 'STRICT' | 'HARDCORE'>('CLASSIC');
  const [isTeamPlay, setIsTeamPlay] = useState<boolean>(false);
  const [gameMode, setGameMode] = useState<'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE' | 'SECRET_WORD' | 'DUEL'>('CLASSIC');
  const chatEnabled = false;
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = () => {
    localStorage.setItem('wordle_max_guesses', maxGuesses.toString());
    const finalIsHardMode = gameMode === 'CLASSIC' ? (playStyle === 'STRICT') : isHardMode;
    const difficulty = gameMode === 'CLASSIC' && playStyle === 'HARDCORE' ? 'HARDCORE' : 'NORMAL';
    onCreate({ isPublic, language, roundDuration, maxGuesses, isHardMode: finalIsHardMode, gameMode, isTeamPlay, difficulty, chatEnabled });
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
            borderRadius: '4px', 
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
            <Gamepad2 size={20} /> {t.gameMode}
          </label>
          {(() => {
            const gameModes: { id: 'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE' | 'DUEL' | 'SECRET_WORD', name: string, desc: string, icon: JSX.Element, color: string, gradient: string }[] = [
              { id: 'CLASSIC', name: t.classicMode, desc: t.classicModeDesc, icon: <Gamepad2 size={24} />, color: '#10B981', gradient: 'linear-gradient(135deg, rgba(16,185,129,0.2), rgba(16,185,129,0.05))' },
              { id: 'WORD_RUSH', name: t.wordRushMode, desc: t.wordRushModeDesc, icon: <Zap size={24} />, color: '#F59E0B', gradient: 'linear-gradient(135deg, rgba(245,158,11,0.2), rgba(245,158,11,0.05))' },
              { id: 'SURVIVAL', name: t.survivalMode, desc: t.survivalModeDesc, icon: <Shield size={24} />, color: '#EC4899', gradient: 'linear-gradient(135deg, rgba(236,72,153,0.2), rgba(236,72,153,0.05))' },
              { id: 'RELAY_RACE', name: t.relayRaceMode, desc: t.relayRaceModeDesc, icon: <Flag size={24} />, color: '#3B82F6', gradient: 'linear-gradient(135deg, rgba(59,130,246,0.2), rgba(59,130,246,0.05))' },
              { id: 'DUEL', name: t.duelMode || '1v1 Düello', desc: t.duelModeDesc || 'Ortak tahtada sırayla yarışın', icon: <Zap size={24} />, color: '#8B5CF6', gradient: 'linear-gradient(135deg, rgba(139,92,246,0.2), rgba(139,92,246,0.05))' },
              { id: 'SECRET_WORD', name: t.secretWordMode || 'Tuzak', desc: t.secretWordModeDesc || 'Kendi kelimeni sor, diğerleri bilsin', icon: <Ghost size={24} />, color: '#8B5CF6', gradient: 'linear-gradient(135deg, rgba(139,92,246,0.2), rgba(139,92,246,0.05))' }
            ];
            
            const selected = gameModes.find(m => m.id === gameMode) || gameModes[0];

            return (
              <div style={{ position: 'relative' }}>
                <button
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  style={{
                    width: '100%',
                    padding: '16px 20px',
                    borderRadius: '4px',
                    background: 'var(--bg-card)',
                    border: `1px solid ${selected.color}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    boxShadow: 'none',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <div style={{ 
                      color: selected.color
                    }}>
                      {selected.icon}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                      <span style={{ fontWeight: '800', fontSize: '1.2rem', color: 'var(--text-primary)', letterSpacing: '0.02em' }}>
                        {selected.name}
                      </span>
                      <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        {selected.desc}
                      </span>
                    </div>
                  </div>
                  <ChevronDown 
                    size={24} 
                    color="var(--text-secondary)" 
                    style={{ 
                      transform: isDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
                    }} 
                  />
                </button>

                {isDropdownOpen && (
                  <div style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    right: 0,
                    marginTop: '8px',
                    borderRadius: '4px',
                    background: 'var(--bg-card)', // or #121213 so it sits opaquely over other elements
                    border: '1px solid var(--border-card)',
                    boxShadow: 'none',
                    zIndex: 20,
                    overflow: 'hidden',
                    animation: 'fade-in-up 0.2s cubic-bezier(0.4, 0, 0.2, 1)'
                  }}>
                    {gameModes.map((mode, index) => (
                      <button
                        key={mode.id}
                        onClick={() => {
                          setGameMode(mode.id as any);
                          setIsDropdownOpen(false);
                        }}
                        style={{
                          width: '100%',
                          padding: '16px 20px',
                          background: gameMode === mode.id ? 'var(--bg-card-hover)' : 'transparent',
                          border: 'none',
                          borderBottom: index < gameModes.length - 1 ? '1px solid var(--border-card)' : 'none',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '16px',
                          cursor: 'pointer',
                          transition: 'background 0.2s',
                          textAlign: 'left'
                        }}
                        onMouseEnter={(e) => {
                          if (gameMode !== mode.id) e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                        }}
                        onMouseLeave={(e) => {
                          if (gameMode !== mode.id) e.currentTarget.style.background = 'transparent';
                        }}
                      >
                        <div style={{ color: mode.color, opacity: gameMode === mode.id ? 1 : 0.7 }}>
                          {mode.icon}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ 
                            fontWeight: 'bold', 
                            fontSize: '1.1rem', 
                            color: gameMode === mode.id ? 'var(--text-primary)' : 'var(--text-secondary)'
                          }}>
                            {mode.name}
                          </span>
                          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                            {mode.desc}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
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
        {gameMode !== 'DUEL' && (
          <div style={{ marginBottom: '32px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', marginBottom: '16px', fontWeight: 'bold', fontSize: '1.1rem' }}>
              <Timer size={20} /> {t.roundDurationTitle}
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px' }}>
              {[60, 90, 120, 150, 86400].map((dur) => (
                <button
                  key={dur}
                  className={`btn ${roundDuration === dur ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '12px 4px', fontSize: '1rem' }}
                  onClick={() => setRoundDuration(dur)}
                >
                  {dur === 86400 ? '∞' : `${dur} ${t.seconds}`}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Tahmin Hakkı */}
        {gameMode !== 'DUEL' && (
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
        )}

        {/* Zor Mod (Duel hariç) */}
        {gameMode !== 'DUEL' && gameMode !== 'CLASSIC' && (
          <div style={{ marginBottom: '40px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)', fontWeight: 'bold', fontSize: '1.1rem' }}>
                {t.hardMode}
              </label>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{t.hardModeDesc}</span>
            </div>
            <button 
              className={`btn ${isHardMode ? 'btn-danger' : 'btn-secondary'}`}
              onClick={() => setIsHardMode(!isHardMode)}
              style={{ width: '80px', transition: 'background-color 0.2s' }}
            >
              {isHardMode ? t.on : t.off}
            </button>
          </div>
        )}

        {/* Oyun Tarzı (Sadece Klasik Modda) */}
        {gameMode === 'CLASSIC' && (
          <div style={{ marginBottom: '40px', animation: 'fade-in 0.3s' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)', fontWeight: 'bold', fontSize: '1.1rem', marginBottom: '16px' }}>
              <Zap size={20} style={{ color: '#EF4444' }} /> {uiLanguage === 'TR' ? 'Oyun Tarzı' : 'Play Style'}
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
              <button 
                className={`btn ${playStyle === 'CLASSIC' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setPlayStyle('CLASSIC')}
                style={{ transition: 'background-color 0.2s', padding: '12px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}
              >
                <span style={{ fontWeight: 'bold' }}>{uiLanguage === 'TR' ? 'Klasik' : 'Classic'}</span>
                <span style={{ fontSize: '0.7rem', color: playStyle === 'CLASSIC' ? 'rgba(255,255,255,0.8)' : 'var(--text-muted)' }}>{uiLanguage === 'TR' ? 'Normal' : 'Normal'}</span>
              </button>
              <button 
                className={`btn ${playStyle === 'STRICT' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setPlayStyle('STRICT')}
                style={{ transition: 'background-color 0.2s', padding: '12px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', backgroundColor: playStyle === 'STRICT' ? '#F59E0B' : undefined }}
              >
                <span style={{ fontWeight: 'bold' }}>{uiLanguage === 'TR' ? 'Katı' : 'Strict'}</span>
                <span style={{ fontSize: '0.7rem', color: playStyle === 'STRICT' ? 'rgba(255,255,255,0.8)' : 'var(--text-muted)', textAlign: 'center' }}>
                  {uiLanguage === 'TR' ? 'İpuçları zorunlu' : 'Forced hints'}
                </span>
              </button>
              <button 
                className={`btn ${playStyle === 'HARDCORE' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setPlayStyle('HARDCORE')}
                style={{ transition: 'background-color 0.2s', padding: '12px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', backgroundColor: playStyle === 'HARDCORE' ? '#EF4444' : undefined }}
              >
                <span style={{ fontWeight: 'bold' }}>Hardcore</span>
                <span style={{ fontSize: '0.7rem', color: playStyle === 'HARDCORE' ? 'rgba(255,255,255,0.8)' : 'var(--text-muted)', textAlign: 'center' }}>
                  {uiLanguage === 'TR' ? 'Renkler gizli' : 'Hidden colors'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Takım Oyunu Toggle */}
        {gameMode === 'CLASSIC' && (
          <div style={{ marginBottom: '32px', animation: 'fade-in 0.3s' }}>
            <button
              className={`btn ${isTeamPlay ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setIsTeamPlay(!isTeamPlay)}
              style={{ width: '100%', padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', fontSize: '1.1rem' }}
            >
              <Users size={20} />
              {uiLanguage === 'TR' ? 'Takım Oyunu (Co-op)' : 'Team Play (Co-op)'}
              {isTeamPlay && <span style={{ fontSize: '0.8rem', backgroundColor: 'var(--bg-card)', padding: '2px 8px', borderRadius: '4px', }}>AÇIK</span>}
            </button>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '8px', textAlign: 'center' }}>
              {uiLanguage === 'TR' ? 'Arkadaşlarınla aynı kelimeyi tahmin et.' : 'Guess the same word with friends.'}
            </p>
          </div>
        )}




        <button 
          className="btn btn-primary" 
          style={{ width: '100%', padding: '20px', fontSize: '1.2rem', backgroundColor: 'var(--color-accent)', color: '#000', border: '1px solid var(--border-card)', borderRadius: '4px', }}
          onClick={handleSubmit}
          disabled={isCreating}
        >
          {isCreating ? t.creatingRoom : t.createAndStartRoom}
        </button>
      </div>
    </div>
  );
};
