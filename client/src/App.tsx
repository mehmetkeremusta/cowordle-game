import React, { useEffect, useState } from 'react';
import { socket, measureLatency } from './services/socket';
import { Wifi, WifiOff, Zap, CheckCircle2, Activity, Layers, Play, Sparkles } from 'lucide-react';

export const App: React.FC = () => {
  const [isConnected, setIsConnected] = useState<boolean>(socket.connected);
  const [socketId, setSocketId] = useState<string | undefined>(socket.id);
  const [latency, setLatency] = useState<number | null>(null);
  const [isPinging, setIsPinging] = useState<boolean>(false);
  const [pingHistory, setPingHistory] = useState<number[]>([]);

  useEffect(() => {
    const onConnect = () => {
      setIsConnected(true);
      setSocketId(socket.id);
      handlePing();
    };

    const onDisconnect = () => {
      setIsConnected(false);
      setSocketId(undefined);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    if (socket.connected) {
      onConnect();
    }

    const interval = setInterval(() => {
      if (socket.connected) {
        handlePing();
      }
    }, 4000);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      clearInterval(interval);
    };
  }, []);

  const handlePing = async () => {
    setIsPinging(true);
    const ms = await measureLatency();
    setLatency(ms);
    setPingHistory((prev) => [ms, ...prev].slice(0, 5));
    setIsPinging(false);
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', padding: '24px 16px' }}>
      {/* Header */}
      <header style={{
        maxWidth: '1000px',
        width: '100%',
        margin: '0 auto 32px auto',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '10px',
            background: 'linear-gradient(135deg, #22C55E 0%, #16A34A 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.4rem',
            fontWeight: '900',
            color: '#FFFFFF',
            boxShadow: '0 4px 15px rgba(34, 197, 94, 0.4)'
          }}>
            W
          </div>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: '800', lineHeight: 1.2 }}>
              Wordle <span style={{ color: 'var(--color-accent)' }}>Live</span>
            </h1>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Canlı Çok Oyunculu Wordle Platformu
            </p>
          </div>
        </div>

        {/* Connection Status Badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {isConnected ? (
            <div className="badge badge-success animate-pulse-glow">
              <Wifi size={14} />
              <span>Bağlandı</span>
            </div>
          ) : (
            <div className="badge badge-danger">
              <WifiOff size={14} />
              <span>Bağlantı Kesildi</span>
            </div>
          )}

          {latency !== null && (
            <div className="badge badge-info font-mono">
              <Activity size={14} />
              <span>{latency} ms</span>
            </div>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main style={{ maxWidth: '1000px', width: '100%', margin: '0 auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '24px' }}>
        
        {/* Phase 1 Status Banner */}
        <div className="glass-card" style={{ padding: '28px', borderLeft: '4px solid var(--color-accent)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <Sparkles size={22} color="var(--color-accent)" />
            <h2 style={{ fontSize: '1.25rem', fontWeight: '700' }}>
              Faz 1: Monorepo & Canlı WebSocket Altyapısı Aktif
            </h2>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', maxWidth: '750px', marginBottom: '20px' }}>
            Node.js (Express + Socket.io) sunucusu ile React 18 (Vite + TypeScript) istemcisi arasında iki yönlü, ultra düşük gecikmeli WebSocket iletişimi başarıyla sağlandı.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
            <div style={{ background: 'var(--bg-main)', padding: '16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-card)' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Backend Servisi
              </div>
              <div style={{ fontSize: '1rem', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircle2 size={16} color="var(--color-correct)" />
                <span>localhost:3001</span>
              </div>
            </div>

            <div style={{ background: 'var(--bg-main)', padding: '16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-card)' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Frontend İstemcisi
              </div>
              <div style={{ fontSize: '1rem', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircle2 size={16} color="var(--color-correct)" />
                <span>localhost:5173</span>
              </div>
            </div>

            <div style={{ background: 'var(--bg-main)', padding: '16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-card)' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Socket ID
              </div>
              <div className="font-mono" style={{ fontSize: '0.9rem', color: '#93C5FD', wordBreak: 'break-all' }}>
                {socketId || 'Bağlanıyor...'}
              </div>
            </div>
          </div>
        </div>

        {/* Real-Time WebSocket Latency Testing Card */}
        <div className="glass-card" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Zap size={18} color="var(--color-present)" />
                <span>Gerçek Zamanlı Gecikme Ölçümü (Ping / Pong)</span>
              </h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Anti-cheat renk matrislerinin iletimi için &lt;100ms hedefi kontrol ediliyor.
              </p>
            </div>

            <button
              className="btn btn-primary"
              onClick={handlePing}
              disabled={isPinging || !isConnected}
              style={{ opacity: isPinging ? 0.7 : 1 }}
            >
              <Play size={16} />
              <span>{isPinging ? 'Ölçülüyor...' : 'Şimdi Test Et'}</span>
            </button>
          </div>

          {/* Latency Display */}
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', margin: '16px 0' }}>
            <span className="font-mono" style={{ fontSize: '3rem', fontWeight: '800', color: (latency ?? 0) < 50 ? 'var(--color-correct)' : 'var(--color-present)' }}>
              {latency !== null ? latency : '--'}
            </span>
            <span style={{ fontSize: '1.2rem', color: 'var(--text-secondary)', fontWeight: '600' }}>milisaniye (ms)</span>
            <span className="badge badge-success" style={{ marginLeft: 'auto' }}>
              &lt; 50ms Ultra Hızlı
            </span>
          </div>

          {/* Recent Ping History */}
          <div style={{ marginTop: '16px', borderTop: '1px solid var(--border-card)', paddingTop: '16px' }}>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
              Son 5 Ölçüm Geçmişi:
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {pingHistory.map((p, idx) => (
                <div key={idx} className="font-mono" style={{
                  padding: '6px 12px',
                  background: 'var(--bg-main)',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.85rem',
                  border: '1px solid var(--border-card)',
                  color: p < 50 ? '#4ADE80' : '#FDE047'
                }}>
                  #{idx + 1}: {p}ms
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Milestone Steps Overview */}
        <div className="glass-card" style={{ padding: '24px' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: '700', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Layers size={18} color="#A78BFA" />
            <span>Sıradaki Kilometre Taşları</span>
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', background: 'rgba(34, 197, 94, 0.1)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(34, 197, 94, 0.3)' }}>
              <CheckCircle2 size={18} color="var(--color-correct)" />
              <span style={{ fontSize: '0.95rem', fontWeight: '600', color: '#4ADE80' }}>Faz 1: Monorepo & WebSocket Altyapısı</span>
              <span className="badge badge-success" style={{ marginLeft: 'auto' }}>Tamamlandı</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', background: 'var(--bg-main)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-card)' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--color-accent)' }} />
              <span style={{ fontSize: '0.95rem', color: 'var(--text-primary)' }}>Faz 2: Anti-Cheat Sözlük & Kelime Doğrulama Motoru (TR/EN)</span>
              <span className="badge badge-info" style={{ marginLeft: 'auto' }}>Sırada</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', background: 'var(--bg-main)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-card)' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--text-muted)' }} />
              <span style={{ fontSize: '0.95rem', color: 'var(--text-muted)' }}>Faz 3: Tek Oyunculu "Günün Kelimesi" & 6x5 Tahta Arayüzü</span>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer style={{ maxWidth: '1000px', width: '100%', margin: '32px auto 0 auto', textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
        Canlı Çok Oyunculu Wordle &bull; Karpathy Felsefesi ile Geliştirilmektedir &bull; {new Date().getFullYear()}
      </footer>
    </div>
  );
};
