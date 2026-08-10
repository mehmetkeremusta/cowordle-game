import React, { useState } from 'react';
import { X, Globe, Lock, Timer, Hash, Gamepad2, Zap, Flame, Users, Info } from 'lucide-react';
import { translations, Language } from '../utils/translations';

interface RoomSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isPublic: boolean;
  onCreate: (settings: { isPublic: boolean; language: 'EN' | 'TR'; roundDuration: number; maxGuesses: number; isHardMode: boolean; gameMode: 'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE'; isTeamPlay: boolean }) => void;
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
  const [maxGuesses, setMaxGuesses] = useState<number>(() => {
    const saved = localStorage.getItem('wordle_max_guesses');
    return saved ? parseInt(saved, 10) : 6;
  });
  const [isHardMode, setIsHardMode] = useState<boolean>(false);
  const [isTeamPlay, setIsTeamPlay] = useState<boolean>(false);
  const [gameMode, setGameMode] = useState<'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE'>('CLASSIC');

  if (!isOpen) return null;

  const modeDetails = {
    CLASSIC: {
      icon: <Gamepad2 size={24} style={{ color: 'var(--color-primary)' }} />,
      title: uiLanguage === 'TR' ? 'Klasik Mod' : 'Classic Mode',
      desc: uiLanguage === 'TR' ? 'Her oyuncu kendi kelimesini bulmaya çalışır. Standart kurallar geçerlidir.' : 'Every player tries to find their own word. Standard rules apply.',
      rules: uiLanguage === 'TR' ? ['Tur Süresi ve Tahmin Hakkı geçerlidir', 'Bilen oyuncu zaman ve deneme bonusu alır', 'Bilemeyenler sarı/yeşil harflerden teselli puanı alır'] : ['Round Duration and Max Guesses apply', 'Solving players receive time and attempt bonuses', 'Partial points for yellow/green letters'],
      color: 'rgba(99, 102, 241, 0.15)',
      borderColor: 'rgba(99, 102, 241, 0.4)'
    },
    WORD_RUSH: {
      icon: <Zap size={24} style={{ color: '#F59E0B' }} />,
      title: uiLanguage === 'TR' ? 'Kelime Yağmuru' : 'Word Rush',
      desc: uiLanguage === 'TR' ? 'Zamana karşı yarış! Doğru bildikçe yeni kelimeler gelmeye devam eder.' : 'Race against time! Correct guesses bring new words constantly.',
      rules: uiLanguage === 'TR' ? ['Tur süresi dolana kadar devam eder', 'Her bilinen kelime 10 puan kazandırır', 'Hızlı düşünen ve daha çok kelime bulan kazanır!'] : ['Continues until round time is up', 'Each solved word grants 10 points', 'Fastest thinker wins!'],
      color: 'rgba(245, 158, 11, 0.15)',
      borderColor: 'rgba(245, 158, 11, 0.4)'
    },
    SURVIVAL: {
      icon: <Flame size={24} style={{ color: '#EF4444' }} />,
      title: uiLanguage === 'TR' ? 'Hayatta Kalma' : 'Survival',
      desc: uiLanguage === 'TR' ? 'Her saniye eriyor! Doğru tahminler yaparak süreni uzat ve sona kalan ol.' : 'Time is ticking! Make correct guesses to extend your time and be the last one standing.',
      rules: uiLanguage === 'TR' ? ['Oyuncular kısıtlı süreyle başlar', 'Kelime bildikçe süre kazanılır', 'Süresi biten elenir, en sona kalan kazanır!'] : ['Players start with limited time', 'Solving words grants extra time', 'Players whose time runs out are eliminated!'],
      color: 'rgba(239, 68, 68, 0.15)',
      borderColor: 'rgba(239, 68, 68, 0.4)'
    },
    RELAY_RACE: {
      icon: <Users size={24} style={{ color: '#8B5CF6' }} />,
      title: uiLanguage === 'TR' ? 'Bayrak Yarışı' : 'Relay Race',
      desc: uiLanguage === 'TR' ? 'Takım çalışması başrolde! Kırmızı ve Mavi takım karşı karşıya.' : 'Teamwork is key! Red Team vs Blue Team.',
      rules: uiLanguage === 'TR' ? ['Aynı tahta üzerinde sırayla hamle yapılır', 'Her oyuncunun hamle için 15 saniyesi vardır', 'Kelimeyi ilk bulan veya daha çok harf bilen takım puanı kapar!'] : ['Turns are taken sequentially on a shared board', 'Each player has 15 seconds to make a move', 'The team that solves it first wins points!'],
      color: 'rgba(139, 92, 246, 0.15)',
      borderColor: 'rgba(139, 92, 246, 0.4)'
    }
  };

  const selectedModeData = modeDetails[gameMode];

  const handleSubmit = () => {
    localStorage.setItem('wordle_max_guesses', maxGuesses.toString());
    onCreate({ isPublic, language, roundDuration, maxGuesses, isHardMode, gameMode, isTeamPlay });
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
            <Globe size={20} /> Oyun Modu
          </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <button 
                className={`btn ${gameMode === 'CLASSIC' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}
                onClick={() => setGameMode('CLASSIC')}
              >
                <span style={{ fontWeight: 'bold' }}>Klasik Mod</span>
                <span style={{ fontSize: '0.8rem', opacity: 0.8, fontWeight: 'normal' }}>Normal tur sistemi</span>
              </button>
              <button 
                className={`btn ${gameMode === 'WORD_RUSH' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}
                onClick={() => setGameMode('WORD_RUSH')}
              >
                <span style={{ fontWeight: 'bold' }}>Kelime Yağmuru</span>
                <span style={{ fontSize: '0.8rem', opacity: 0.8, fontWeight: 'normal' }}>Sürekli yeni kelime gelir</span>
              </button>
              <button 
                className={`btn ${gameMode === 'SURVIVAL' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}
                onClick={() => setGameMode('SURVIVAL')}
              >
                <span style={{ fontWeight: 'bold' }}>Hayatta Kalma</span>
                <span style={{ fontSize: '0.8rem', opacity: 0.8, fontWeight: 'normal' }}>Süreyi bitirmeden dayan</span>
              </button>
              <button 
                className={`btn ${gameMode === 'RELAY_RACE' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}
                onClick={() => setGameMode('RELAY_RACE')}
              >
                <span style={{ fontWeight: 'bold' }}>Bayrak Yarışı</span>
                <span style={{ fontSize: '0.8rem', opacity: 0.8, fontWeight: 'normal' }}>Kırmızı vs Mavi Takım</span>
              </button>
            </div>

            {/* Dinamik Bilgi Kartı */}
            <div style={{
              marginTop: '16px',
              padding: '16px',
              borderRadius: '12px',
              backgroundColor: selectedModeData.color,
              border: `1px solid ${selectedModeData.borderColor}`,
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              animation: 'fade-in 0.3s ease-out'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ 
                  padding: '10px', 
                  borderRadius: '10px', 
                  backgroundColor: 'rgba(0,0,0,0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  {selectedModeData.icon}
                </div>
                <div>
                  <h4 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text-primary)' }}>{selectedModeData.title}</h4>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '4px', lineHeight: 1.4 }}>
                    {selectedModeData.desc}
                  </p>
                </div>
              </div>
              
              <div style={{ marginTop: '4px', paddingLeft: '8px', borderLeft: `2px solid ${selectedModeData.borderColor}` }}>
                {selectedModeData.rules.map((rule, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginBottom: '6px' }}>
                    <Info size={14} style={{ color: selectedModeData.borderColor, flexShrink: 0, marginTop: '2px' }} />
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{rule}</span>
                  </div>
                ))}
              </div>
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

        {/* Takımlı Oyun Modu (Sadece Klasik Modda Gösterilir) */}
        {gameMode === 'CLASSIC' && (
          <div style={{ marginBottom: '40px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', animation: 'fade-in 0.3s' }}>
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)', fontWeight: 'bold', fontSize: '1.1rem' }}>
                <Users size={20} style={{ color: '#8B5CF6' }} /> Takımlı Oyun
              </label>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Oyuncular Kırmızı ve Mavi olarak ayrılır. Ortak tahta olmaz ama takım puanı toplanır.</span>
            </div>
            <button 
              className={`btn ${isTeamPlay ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setIsTeamPlay(!isTeamPlay)}
              style={{ width: '80px', transition: 'background-color 0.2s', backgroundColor: isTeamPlay ? '#8B5CF6' : undefined }}
            >
              {isTeamPlay ? (uiLanguage === 'TR' ? 'Açık' : 'On') : (uiLanguage === 'TR' ? 'Kapalı' : 'Off')}
            </button>
          </div>
        )}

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
