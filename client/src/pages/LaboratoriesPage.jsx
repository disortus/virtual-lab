import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightIcon } from '../components/ui/Icons.jsx';
import { useI18n } from '../i18n/index.js';

export function LaboratoriesPage() {
  const { t } = useI18n();

  useEffect(() => {
    document.title = t('meta.titles.labs');
  }, [t]);

  const physicsBranches = t('labs.physicsBranches');
  const chemistryItems = t('labs.chemistryItems');

  return (
    <div className="container" style={{ paddingBlock: '2rem 4rem' }}>
      <div style={{ borderBottom: '1px solid var(--border-strong)', paddingBottom: '1rem', marginBottom: '1.5rem' }}>
        <span className="eyebrow">{t('labs.eyebrow')}</span>
        <h1 style={{ fontSize: 'var(--text-2xl)', marginTop: '0.25rem' }}>{t('labs.title')}</h1>
        <p style={{ color: 'var(--ink-secondary)', maxWidth: '62ch', marginTop: '0.4rem' }}>{t('labs.lead')}</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '1.25rem' }}>
        <article className="panel" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div className="panel__header">
              <span className="eyebrow">{t('labs.physicsHeader')}</span>
              <span className="badge badge--live">{t('labs.physicsBadge')}</span>
            </div>
            <div className="panel__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <h2 style={{ fontSize: '1.45rem' }}>{t('labs.physicsTitle')}</h2>
              <p style={{ color: 'var(--ink-secondary)' }}>{t('labs.physicsDesc')}</p>
              <ul style={{ margin: 0, paddingLeft: '1.15rem', fontSize: '0.9rem' }}>
                {(Array.isArray(physicsBranches) ? physicsBranches : []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
          <div style={{ padding: '1rem', borderTop: '1px solid var(--border-hairline)' }}>
            <Link to="/labs/physics" className="btn btn--primary">
              {t('labs.openPhysics')}
              <ArrowRightIcon />
            </Link>
          </div>
        </article>

        <article
          className="panel panel--muted"
          aria-label={t('labs.chemistryAria')}
          style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
        >
          <div>
            <div className="panel__header">
              <span className="eyebrow">{t('labs.chemistryHeader')}</span>
              <span className="badge badge--muted">{t('labs.chemistryBadge')}</span>
            </div>
            <div className="panel__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <h2 style={{ fontSize: '1.45rem', color: 'var(--ink-secondary)' }}>{t('labs.chemistryTitle')}</h2>
              <p style={{ color: 'var(--ink-secondary)' }}>{t('labs.chemistryDesc')}</p>
              <ul style={{ margin: 0, paddingLeft: '1.15rem', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
                {(Array.isArray(chemistryItems) ? chemistryItems : []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
          <div style={{ padding: '1rem', borderTop: '1px solid var(--border-hairline)' }}>
            <button type="button" className="btn" disabled>
              {t('labs.inDevelopment')}
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}
