import { Header } from './Header.jsx';
import { Footer } from './Footer.jsx';
import { useI18n } from '../../i18n/index.js';

export function AppLayout({ children }) {
  const { t } = useI18n();

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link visually-hidden">
        {t('common.skipToContent')}
      </a>
      <Header />
      <main id="main-content" tabIndex={-1} className="app-main">
        {children}
      </main>
      <Footer />
    </div>
  );
}
