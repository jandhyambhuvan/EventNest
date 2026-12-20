import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useI18n } from '../context/I18nContext';

export default function Register() {
  const { t } = useI18n();
  return (
    <div className="simple-auth">
      <div className="auth-form" style={{ maxWidth: 460, textAlign: 'center' }}>
        <div className="mobile-brand">Event <span>Nest</span></div>
        <div style={{ display: 'inline-flex', padding: 12, borderRadius: 999, background: 'rgba(100,134,56,0.12)', marginBottom: 12 }}>
          <ShieldAlert size={28} />
        </div>
        <h2>Account Creation Restricted</h2>
        <p className="muted" style={{ marginBottom: 20 }}>
          {t('adminIssuedNotice')}
        </p>
        <Link to="/login" className="primary-btn full" style={{ justifyContent: 'center' }}>
          <ArrowLeft size={15} /> {t('backToLogin')}
        </Link>
      </div>
    </div>
  );
}
