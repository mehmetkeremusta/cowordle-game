import React, { useState, useEffect } from 'react';
import { useWordle } from '../hooks/useWordle';
import { Board } from './Board';
import { Keyboard } from './Keyboard';
import { ArrowLeft, Calendar, Sparkles, RotateCcw } from 'lucide-react';
import { translations, Language } from '../utils/translations';

interface SinglePlayerGameProps {
  onBackToLobby: () => void;
}

export const SinglePlayerGame: React.FC<SinglePlayerGameProps> = ({ onBackToLobby }) => {
  const [language, setLanguage] = useState<Language>(() => (localStorage.getItem('wordle_language') as Language) || 'TR');
  const { gameState, invalidRow, errorMessage, evaluateGuess, onKeyPress, resetGame, MAX_GUESSES, WORD_LENGTH } = useWordle({ language });
  const t = translations[language] || translations['TR'];

  const handleLanguageChange = (newLang: Language) => {
    setLanguage(newLang);
    localStorage.setItem('wordle_language', newLang);
  };

  // Global key listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      onKeyPress(e.key);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onKeyPress]);

  const today = new Date();
  const dateFormatted = today.toLocaleDateString(language === 'TR' ? 'tr-TR' : 'en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  return (
    <div style={{ maxWidth: '540px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      
      {/* Üst Bar: Geri Dönüş & Dil Seçici */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
        <button 
          className="btn btn-secondary" 
          style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', fontSize: '0.9rem' }} 
          onClick={onBackToLobby}
        >
          <ArrowLeft size={16} /> {t.backToLobby}
        </button>

        {/* Dil Değiştirici */}
        <div style={{ display: 'flex', gap: '4px', backgroundColor: 'var(--bg-card-hover)', padding: '4px', borderRadius: '8px', border: '1px solid var(--border-card)' }}>
          <button
            onClick={() => handleLanguageChange('TR')}
            style={{
              padding: '4px 10px',
              borderRadius: '6px',
              fontSize: '0.85rem',
              fontWeight: 'bold',
              border: 'none',
              cursor: 'pointer',
              backgroundColor: language === 'TR' ? 'var(--color-primary)' : 'transparent',
              color: language === 'TR' ? '#fff' : 'var(--text-muted)'
            }}
          >
            🇹🇷 TR
          </button>
          <button
            onClick={() => handleLanguageChange('EN')}
            style={{
              padding: '4px 10px',
              borderRadius: '6px',
              fontSize: '0.85rem',
              fontWeight: 'bold',
              border: 'none',
              cursor: 'pointer',
              backgroundColor: language === 'EN' ? 'var(--color-primary)' : 'transparent',
              color: language === 'EN' ? '#fff' : 'var(--text-muted)'
            }}
          >
            🇬🇧 EN
          </button>
        </div>
      </div>

      {/* Günün Kelimesi Başlık Rozeti */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        backgroundColor: 'rgba(34, 197, 94, 0.08)',
        border: '1px solid rgba(34, 197, 94, 0.25)',
        borderRadius: '12px',
        padding: '8px 16px',
        color: 'var(--color-correct)',
        fontWeight: 'bold',
        fontSize: '0.95rem'
      }}>
        <Calendar size={16} />
        <span>{t.dailyWord} • {dateFormatted}</span>
      </div>

      {/* Oyun Tahtası */}
      <div style={{ position: 'relative' }}>
        {errorMessage && (
          <div style={{
            position: 'absolute',
            top: '20px',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: 'var(--color-absent)',
            color: '#fff',
            padding: '12px 24px',
            borderRadius: '8px',
            fontWeight: 'bold',
            zIndex: 1000,
            boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
            animation: 'fadeIn 0.2s ease-out',
            pointerEvents: 'none'
          }}>
            {errorMessage}
          </div>
        )}
        <Board
        guesses={gameState.guesses}
        currentGuess={gameState.currentGuess}
        solution={gameState.solution}
        invalidRow={invalidRow}
        evaluateGuess={evaluateGuess}
        maxGuesses={MAX_GUESSES}
        wordLength={WORD_LENGTH}
      />
      </div>

      {/* Sanal Klavye */}
      <div style={{ marginTop: '8px' }}>
        <Keyboard
          onKeyPress={onKeyPress}
          guesses={gameState.guesses}
          solution={gameState.solution}
          evaluateGuess={evaluateGuess}
          language={language}
        />
      </div>

      {/* Oyun Bitiş / Tebrikler Kartı */}
      {gameState.isGameOver && (
        <div className="glass-card" style={{ padding: '24px', textAlign: 'center', marginTop: '12px', animation: 'fadeIn 0.4s ease-out' }}>
          {gameState.isGameWon ? (
            <div>
              <Sparkles size={32} color="#FACC15" style={{ margin: '0 auto 8px' }} />
              <h2 style={{ fontSize: '1.6rem', margin: '0 0 6px 0', color: 'var(--color-correct)' }}>
                {t.congrats}
              </h2>
              <p style={{ fontSize: '1rem', color: 'var(--text-secondary)', margin: '0 0 12px 0' }}>
                {t.congratsDesc.replace('{count}', gameState.guesses.length.toString())}
              </p>
            </div>
          ) : (
            <div>
              <h2 style={{ fontSize: '1.6rem', margin: '0 0 6px 0', color: 'var(--color-present)' }}>
                {t.tryTomorrow}
              </h2>
              <p style={{ fontSize: '1rem', color: 'var(--text-secondary)', margin: '0 0 12px 0' }}>
                {t.tryTomorrowDesc}
              </p>
            </div>
          )}

          <div style={{
            backgroundColor: 'var(--bg-card-hover)',
            border: '1px solid var(--border-color)',
            borderRadius: '10px',
            padding: '12px',
            margin: '12px 0',
            fontSize: '1.1rem'
          }}>
            {t.dailyWordReveal} <strong style={{ color: 'var(--color-correct)', letterSpacing: '2px' }}>{gameState.solution}</strong>
          </div>

          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
            {t.dailyWordInfo}
          </p>

          <button 
            className="btn btn-secondary" 
            onClick={resetGame}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 16px', fontSize: '0.9rem' }}
          >
            <RotateCcw size={15} /> {t.resetBoardPractice}
          </button>
        </div>
      )}

    </div>
  );
};

