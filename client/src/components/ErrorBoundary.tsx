import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCcw } from 'lucide-react';
import { trackError } from '../services/analytics';
interface Props { children?: ReactNode; }
interface State { hasError: boolean; error?: Error; }
export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false };
  public static getDerivedStateFromError(error: Error): State { return { hasError: true, error }; }
  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    trackError(error.name);
    console.error('Uncaught error:', error, errorInfo);
  }
  public render() {
    if (this.state.hasError) {
      return (
        <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '20px', textAlign: 'center' }}>
          <AlertTriangle size={64} color="#EF4444" style={{ marginBottom: '24px' }} />
          <h1 style={{ marginBottom: '16px', fontSize: '1.8rem' }}>Bir şeyler ters gitti</h1>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '32px', maxWidth: '400px' }}>Uygulamada beklenmeyen bir hata oluştu.</p>
          <button className="btn btn-primary" onClick={() => window.location.reload()} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 24px' }}><RefreshCcw size={20} /> Sayfayı Yenile</button>
        </div>
      );
    }
    return this.props.children;
  }
}
