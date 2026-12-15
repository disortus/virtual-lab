import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/index.js';

export function Footer() {
  const { t } = useI18n();

  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div>
          <strong className="mono">VIRTUAL SCIENCE LAB</strong> — {t('meta.tagline')} · ITFest 2026 Beta
        </div>
        <div className="site-footer__links">
          <Link to="/labs">{t('footer.labsCatalog')}</Link>
          <Link to="/labs/physics">{t('footer.physicsExperiments')}</Link>
          <Link to="/reports">{t('footer.reports')}</Link>
        </div>
      </div>
    </footer>
  );
}
