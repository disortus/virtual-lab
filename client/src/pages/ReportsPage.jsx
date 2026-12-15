import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteReport, listReports } from '../services/reportStorage.js';
import { getExperimentById } from '../simulations/index.js';
import { useI18n } from '../i18n/index.js';

export function ReportsPage() {
  const [reports, setReports] = useState([]);
  const { t, intlLocale, getExperiment } = useI18n();

  useEffect(() => {
    setReports(listReports());
  }, []);

  useEffect(() => {
    document.title = t('meta.titles.reports');
  }, [t]);

  const handleDelete = (id) => {
    setReports(deleteReport(id));
  };

  return (
    <div className="container" style={{ paddingBlock: '2rem 4rem' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: '1rem',
          paddingBottom: '1rem',
          marginBottom: '1.5rem',
          borderBottom: '1px solid var(--border-strong)',
        }}
      >
        <div>
          <span className="eyebrow">{t('reports.eyebrow')}</span>
          <h1 style={{ fontSize: 'var(--text-2xl)', marginTop: '0.25rem' }}>{t('reports.title')}</h1>
        </div>
        <Link to="/labs/physics" className="btn btn--primary">
          {t('reports.newResearch')}
        </Link>
      </div>

      {reports.length === 0 ? (
        <div className="panel">
          <div className="panel__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', maxWidth: '620px' }}>
            <h2>{t('reports.emptyTitle')}</h2>
            <p style={{ color: 'var(--ink-secondary)' }}>
              {t('reports.emptyDescBefore')} <strong>{t('reports.emptyDescMode')}</strong>
              {t('reports.emptyDescAfter')}
            </p>
            <div>
              <Link to="/labs/physics/ohms-law?mode=guided" className="btn btn--blue">
                {t('reports.startOhms')}
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
          {reports.map((rep) => {
            const localizedExp = getExperiment(getExperimentById(rep.experimentId));
            const title = localizedExp?.title || rep.experimentTitle;
            return (
              <article key={rep.id} className="panel">
                <div className="panel__header">
                  <span className="badge badge--blue">{rep.experimentCode}</span>
                  <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                    {new Date(rep.createdAt).toLocaleDateString(intlLocale)}
                  </span>
                </div>
                <div className="panel__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <h2 style={{ fontSize: '1.1rem' }}>{title}</h2>
                  <p style={{ fontSize: '0.875rem', color: 'var(--ink-secondary)' }}>
                    <strong>{t('reports.conclusionLabel')}</strong> {rep.conclusion.slice(0, 140)}
                    {rep.conclusion.length > 140 ? '…' : ''}
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
                    <Link to={`/reports/${rep.id}`} className="btn btn--primary btn--sm">
                      {t('reports.openReport')}
                    </Link>
                    <button type="button" className="btn btn--sm" onClick={() => handleDelete(rep.id)}>
                      {t('reports.deleteBtn')}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
