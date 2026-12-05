import React, { useEffect } from 'react';
import { X, HelpCircle, Gamepad2 } from 'lucide-react';
import { Language } from '../utils/translations';

interface TutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
  uiLanguage: Language;
}

export const TutorialModal: React.FC<TutorialModalProps> = ({ isOpen, onClose, uiLanguage }) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  const isTr = uiLanguage === 'TR';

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
      <div className="glass-card" role="dialog" aria-modal="true" aria-labelledby="tutorial-title" style={{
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
            <h2 id="tutorial-title" style={{ margin: 0, fontSize: '1.5rem', color: 'var(--text-primary)' }}>
              {isTr ? 'Nasıl Oynanır?' : 'How to Play'}
            </h2>
          </div>
          <button 
            onClick={onClose}
            aria-label={isTr ? 'Kapat' : 'Close'}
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
              ? 'Her tahmin 5 harfli geçerli bir kelime olmalıdır. Günün Kelimesi ve standart Klasik 6 hak verir; oda kurarken 4–8 hak ve süre seçebilirsiniz.'
              : 'Each guess must be a valid 5-letter word. Daily Word and standard Classic offer 6 tries; custom rooms offer 4–8 tries and a choice of time limit.'}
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
              <strong>{isTr ? 'Klasik puanı:' : 'Classic scoring:'}</strong> {isTr ? '40 temel puan + az tahmin bonusu + en fazla 30 süre bonusu. Süresiz odalarda süre bonusu yoktur. Çözemeyenler de benzersiz yeşil konum ve sarı harflerinden puan alır.' : '40 base points + a bonus for fewer guesses + up to 30 time points. Unlimited rooms have no time bonus. Unsolved boards earn partial points for unique green positions and yellow letters.'}
            </li>
            <li>
              <strong>Hard:</strong> {isTr ? 'Önceki yeşillerin yerini koruyun ve bulduğunuz sarı/yeşil harfleri gerekli sayıda kullanın.' : 'Keep green letters in place and reuse revealed yellow/green letters, including repeated letters.'}
            </li>
            <li><strong>Hardcore:</strong> {isTr ? 'Harflerin doğru yerleri yerine yalnızca renk sayıları gösterilir. Tamamlanan kutulara dokunarak kendi renk notlarınızı alın; notlar puanı etkilemez.' : 'Only color counts are revealed, not their positions. Tap completed tiles to keep your own color notes; notes never affect scoring.'}</li>
            <li><strong>Word Rush:</strong> {isTr ? '3 dakikada en çok kelimeyi bulun. Her kelimeden sonra tahta yenilenir.' : 'Solve as many words as possible in 3 minutes. Each word starts a new board.'}</li>
            <li><strong>{isTr ? 'Hayatta Kalma:' : 'Survival:'}</strong> {isTr ? 'Yeşil +3 sn, sarı +1 sn; bitirilemeyen kelime -15 sn. Son hayatta kalan kazanır.' : 'Green +3 seconds, yellow +1 second; an unsolved word costs 15 seconds. The last survivor wins.'}</li>
            <li><strong>{isTr ? 'Bayrak Yarışı:' : 'Relay Race:'}</strong> {isTr ? 'Dört takım, ortak takım tahtaları ve 15 saniyelik sıralı hamleler. Klasik takım oyununda ise herkes kendi tahtasında oynar ve takım ortalaması yarışır.' : 'Four teams share team boards and take 15-second turns. In Classic team play, players use individual boards and compete by team-average score.'}</li>
            <li><strong>{isTr ? 'Düello:' : 'Duel:'}</strong> {isTr ? 'İki oyuncu ortak tahtada 20 saniyelik sırayla oynar. Bilen veya rakibi süreyi kaçıran 1 puan alır. 5 tur eşitse uzatma oynanır.' : 'Two players share a board with 20-second turns. A solve or opponent timeout earns 1 point. A tie after 5 rounds goes to overtime.'}</li>
            <li><strong>{isTr ? 'Tuzak:' : 'Secret Word:'}</strong> {isTr ? 'Kendi kelimenizi ve tur sıranızı seçin; kendi turunuzda diğerlerini izleyin. Hiç kimse bilemezse -50; bilen varsa bilemeyenlerin oranına göre 0–100 puan alırsınız.' : 'Choose a secret word and round slot, then watch others play your word. No solvers means -50 points; otherwise earn 0–100 based on how many players fail.'}</li>
            <li><strong>{isTr ? 'Günlük ortak oda:' : 'Daily co-op:'}</strong> {isTr ? 'Süresiz ve puansızdır. Siz bitirdikten sonra da arkadaşlarınız aynı odaya katılıp oynayabilir.' : 'No timer or points. Friends can still join and play after you finish.'}</li>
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
