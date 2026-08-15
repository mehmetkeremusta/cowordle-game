import React from 'react';
import { X, HelpCircle, Gamepad2 } from 'lucide-react';
import { Language } from '../utils/translations';

interface TutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
  uiLanguage: Language;
}

export const TutorialModal: React.FC<TutorialModalProps> = ({ isOpen, onClose, uiLanguage }) => {
  if (!isOpen) return null;
  const isTr = uiLanguage === 'TR';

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
        maxWidth: '500px',
        maxHeight: '90dvh',
        overflowY: 'auto',
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        animation: 'fade-in 0.2s ease-out'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <HelpCircle size={24} color="var(--color-primary)" />
            <h2 style={{ margin: 0, fontSize: '1.5rem', color: 'var(--text-primary)' }}>
              {isTr ? 'Nasıl Oynanır?' : 'How to Play'}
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

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: '1.5' }}>
          
          <p style={{ margin: 0 }}>
            {isTr 
              ? 'Kelimeyi 6 denemede bulmaya çalışın. Her tahmin 5 harfli geçerli bir kelime olmalıdır.' 
              : 'Guess the word in 6 tries. Each guess must be a valid 5-letter word.'}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ width: 40, height: 40, backgroundColor: 'var(--color-correct)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 'bold', borderRadius: '4px' }}>A</div>
              <span>{isTr ? 'Harf kelimede var ve DOĞRU yerde.' : 'Letter is in the word and in the CORRECT spot.'}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ width: 40, height: 40, backgroundColor: 'var(--color-present)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 'bold', borderRadius: '4px' }}>E</div>
              <span>{isTr ? 'Harf kelimede var ama YANLIŞ yerde.' : 'Letter is in the word but in the WRONG spot.'}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ width: 40, height: 40, backgroundColor: 'var(--color-absent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 'bold', borderRadius: '4px' }}>K</div>
              <span>{isTr ? 'Harf kelimede YOK.' : 'Letter is NOT in the word.'}</span>
            </div>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-card)', margin: '8px 0' }} />

          <h3 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Gamepad2 size={20} color="var(--color-primary)" /> {isTr ? 'Çok Oyunculu (Multiplayer)' : 'Multiplayer'}
          </h3>

          <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <li>
              <strong>{isTr ? 'Hız Önemlidir:' : 'Speed Matters:'}</strong> {isTr ? 'Aynı deneme sayısında kelimeyi bulan oyunculardan, İLK bulan (timestamp) daha yüksek puan alır.' : 'If multiple players solve in the same number of guesses, the FIRST one to solve gets a higher score.'}
            </li>
            <li>
              <strong>{isTr ? 'Puanlama:' : 'Scoring:'}</strong> {isTr ? 'Kelimeyi bulduğunuz deneme sayısına ve rakiplerinize göre sıralanır, tur bazlı puan kazanırsınız. 5 tur sonunda en çok puana sahip olan maçı kazanır!' : 'You earn points based on your guess count and speed. The player with the most points after 5 rounds wins!'}
            </li>
          </ul>

        </div>

        <button 
          className="btn btn-primary"
          onClick={onClose}
          style={{ padding: '12px', fontSize: '1rem', fontWeight: 'bold', marginTop: '8px' }}
        >
          {isTr ? 'Anladım, Oynamaya Başla!' : 'Got it, Let\'s Play!'}
        </button>

      </div>
    </div>
  );
};
