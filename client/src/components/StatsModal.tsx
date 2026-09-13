import React from 'react';
import { X, BarChart3 } from 'lucide-react';
import { getDailyWordStats } from '../utils/stats';
import { Language } from '../utils/translations';

interface StatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  uiLanguage: Language;
}

export const StatsModal: React.FC<StatsModalProps> = ({ isOpen, onClose, uiLanguage }) => {
  if (!isOpen) return null;

  const stats = getDailyWordStats(uiLanguage);
  const winRate = stats.played > 0 ? Math.round((stats.wins / stats.played) * 100) : 0;
  const largestGuessCount = Math.max(...stats.guessDistribution, 1);
  const isTurkish = uiLanguage === 'TR';

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.72)',
      backdropFilter: 'blur(4px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '20px'
    }}>
      <div
        className="glass-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="daily-stats-title"
        style={{
          width: '100%',
          maxWidth: '460px',
          maxHeight: 'calc(100vh - 40px)',
          overflowY: 'auto',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
          animation: 'fade-in 0.2s ease-out'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <BarChart3 size={24} color="var(--color-primary)" aria-hidden="true" />
            <div>
              <h2 id="daily-stats-title" style={{ margin: 0, fontSize: '1.3rem', color: 'var(--text-primary)' }}>
                {isTurkish ? 'Günlük Kelime İstatistikleri' : 'Daily Word Statistics'}
              </h2>
              <div style={{ marginTop: '4px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {isTurkish ? 'Türkçe bulmaca' : 'English puzzle'}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label={isTurkish ? 'İstatistikleri kapat' : 'Close statistics'}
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
            onMouseEnter={(event) => event.currentTarget.style.backgroundColor = 'var(--bg-card-hover)'}
            onMouseLeave={(event) => event.currentTarget.style.backgroundColor = 'transparent'}
          >
            <X size={24} aria-hidden="true" />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
          {[
            { value: stats.played, label: isTurkish ? 'Oynanan Gün' : 'Days Played' },
            { value: `%${winRate}`, label: isTurkish ? 'Kazanma Oranı' : 'Win Rate' },
            { value: stats.currentStreak, label: isTurkish ? 'Güncel Seri' : 'Current Streak' },
            { value: stats.maxStreak, label: isTurkish ? 'En Uzun Seri' : 'Max Streak' },
          ].map((item) => (
            <div key={item.label} style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              backgroundColor: 'var(--bg-card-hover)',
              padding: '14px 8px',
              borderRadius: '8px'
            }}>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)' }}>{item.value}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center' }}>{item.label}</div>
            </div>
          ))}
        </div>

        <section aria-labelledby="guess-distribution-title">
          <h3 id="guess-distribution-title" style={{ margin: '0 0 12px', fontSize: '1rem', color: 'var(--text-primary)' }}>
            {isTurkish ? 'Tahmin Dağılımı' : 'Guess Distribution'}
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {stats.guessDistribution.map((count, index) => {
              const width = count > 0 ? Math.max((count / largestGuessCount) * 100, 12) : 0;
              return (
                <div key={index} style={{ display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr) 28px', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontWeight: 700, color: 'var(--text-secondary)', textAlign: 'center' }}>{index + 1}</span>
                  <div style={{ height: '26px', backgroundColor: 'var(--bg-card-hover)', borderRadius: '4px', overflow: 'hidden' }}>
                    {count > 0 && (
                      <div style={{
                        width: `${width}%`,
                        height: '100%',
                        minWidth: '32px',
                        backgroundColor: 'var(--color-primary)',
                        borderRadius: '4px',
                        transition: 'width 0.25s ease-out'
                      }} />
                    )}
                  </div>
                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-secondary)', textAlign: 'right' }}>{count}</span>
                </div>
              );
            })}
          </div>
        </section>

        <p style={{ fontSize: '0.8rem', lineHeight: 1.5, color: 'var(--text-muted)', textAlign: 'center', margin: 0 }}>
          {isTurkish
            ? 'Bu cihazdaki Türkçe Günlük Kelime sonuçları gösterilir. Her günlük bulmaca yalnızca bir kez sayılır.'
            : 'English Daily Word results on this device are shown. Each daily puzzle counts only once.'}
        </p>
      </div>
    </div>
  );
};
