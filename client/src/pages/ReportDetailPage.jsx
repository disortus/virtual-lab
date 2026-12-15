import { useEffect, useId, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getReportById, updateReportConclusion } from '../services/reportStorage.js';
import { MeasurementsTable } from '../components/experiments/MeasurementsTable.jsx';
import { formatReportParameters } from '../utils/parameterFormatter.js';
import { getExperimentById } from '../simulations/index.js';
import { useI18n } from '../i18n/index.js';

export function ReportDetailPage() {
  const { reportId } = useParams();
  const [report, setReport] = useState(null);
  const [conclusionDraft, setConclusionDraft] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const conclusionInputId = useId();
  const { locale, intlLocale, t, getExperiment } = useI18n();

  useEffect(() => {
    const found = getReportById(reportId);
    setReport(found);
    setConclusionDraft(found?.conclusion || '');
  }, [reportId]);

  const localizedExp = report ? getExperiment(getExperimentById(report.experimentId)) : null;
  const displayTitle = localizedExp?.title || report?.experimentTitle || '';

  useEffect(() => {
    document.title = report
      ? t('meta.titles.reportDetail', { title: displayTitle })
      : t('meta.titles.reportNotFound');
  }, [report, displayTitle, t]);

  const handleSaveConclusion = () => {
    if (!report) return;
    const updated = updateReportConclusion(report.id, conclusionDraft.trim());
    if (updated) {
      setReport(updated);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    }
  };

  if (!report) {
    return (
      <div className="container" style={{ paddingBlock: '3rem' }}>
        <div className="panel">
          <div className="panel__body">
            <h1>{t('reportDetail.notFoundTitle')}</h1>
            <p style={{ marginBlock: '1rem', color: 'var(--ink-secondary)' }}>
              {t('reportDetail.notFoundDesc')}
            </p>
            <Link to="/reports" className="btn btn--primary">
              {t('reportDetail.backToArchive')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const displayObjective = localizedExp?.guided?.objective || report.objective;
  const displayQuestion = localizedExp?.guided?.researchQuestion || report.researchQuestion;
  const displayHypothesisChoice =
    (report.hypothesisId && localizedExp?.guided?.hypothesisOptions?.find((opt) => opt.id === report.hypothesisId)?.label) ||
    (report.hypothesisChoice === 'Не выбрана' ? t('common.notSelected') : report.hypothesisChoice);
  const displayReasoning =
    report.hypothesisReasoning === 'Не указано' ? t('common.notProvided') : report.hypothesisReasoning;
  const displayColumns = localizedExp?.measurementColumns || report.columns || [];

  return (
    <div className="container report-sheet" style={{ paddingBlock: '2rem 4rem', maxWidth: '940px' }}>
      <div
        className="no-print"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '1.25rem',
        }}
      >
        <Link to="/reports" className="btn btn--sm">
          {t('reportDetail.allReports')}
        </Link>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Link to={`/labs/physics/${report.experimentId}?mode=guided`} className="btn btn--sm">
            {t('reportDetail.openExperiment')}
          </Link>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => window.print()}>
            {t('reportDetail.printPdf')}
          </button>
        </div>
      </div>

      <article className="panel" style={{ padding: '1.75rem' }}>
        <header style={{ borderBottom: '2px solid var(--border-strong)', paddingBottom: '1rem', marginBottom: '1.25rem' }}>
          <div className="eyebrow">
            {t('reportDetail.sheetEyebrow', { code: report.experimentCode })}
          </div>
          <h1 style={{ fontSize: 'var(--text-2xl)', marginTop: '0.35rem' }}>{displayTitle}</h1>
          <div className="mono" style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: '0.45rem' }}>
            {t('reportDetail.createdAt', { date: new Date(report.createdAt).toLocaleString(intlLocale) })}
          </div>
        </header>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <section>
            <h2 className="eyebrow" style={{ marginBottom: '0.3rem' }}>
              {t('reportDetail.sec1')}
            </h2>
            <p>{displayObjective}</p>
            {displayQuestion ? (
              <p style={{ marginTop: '0.35rem', color: 'var(--ink-secondary)' }}>
                <strong>{t('reportDetail.researchQuestion')}</strong> {displayQuestion}
              </p>
            ) : null}
          </section>

          <section>
            <h2 className="eyebrow" style={{ marginBottom: '0.3rem' }}>
              {t('reportDetail.sec2')}
            </h2>
            <p>
              <strong>{t('reportDetail.chosenHypothesis')}</strong> {displayHypothesisChoice}
            </p>
            <p style={{ marginTop: '0.3rem', color: 'var(--ink-secondary)' }}>
              <strong>{t('reportDetail.studentReasoning')}</strong> {displayReasoning}
            </p>
          </section>

          <section>
            <h2 className="eyebrow" style={{ marginBottom: '0.45rem' }}>
              {t('reportDetail.sec3')}
            </h2>
            <dl className="param-dl">
              {formatReportParameters(report.parameters, locale).map((item) => (
                <div key={item.key} className="param-dl__item">
                  <dt className="param-dl__term">
                    {item.label}{' '}
                    <span className="mono" style={{ color: 'var(--ink-muted)' }}>
                      ({item.symbol})
                    </span>
                  </dt>
                  <dd className="param-dl__desc">{item.formattedValue}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section>
            <h2 className="eyebrow" style={{ marginBottom: '0.45rem' }}>
              {t('reportDetail.sec4')}
            </h2>
            <MeasurementsTable columns={displayColumns} measurements={report.measurements || []} />
          </section>

          <section>
            <h2 className="eyebrow" style={{ marginBottom: '0.3rem' }}>
              {t('reportDetail.sec5')}
            </h2>
            <p style={{ whiteSpace: 'pre-wrap' }}>{report.analysisNotes}</p>
          </section>

          <section>
            <h2 className="eyebrow" style={{ marginBottom: '0.35rem' }}>
              {t('reportDetail.sec6')}
            </h2>
            <p style={{ padding: '0.75rem', background: 'var(--bg-instrument)', borderLeft: '3px solid var(--accent-blue)' }}>
              {report.conclusion}
            </p>

            <div className="no-print" style={{ marginTop: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label htmlFor={conclusionInputId} style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                {t('reportDetail.editConclusion')}
              </label>
              <textarea
                id={conclusionInputId}
                rows={3}
                maxLength={1200}
                className="lab-textarea"
                value={conclusionDraft}
                onChange={(e) => setConclusionDraft(e.target.value)}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <button type="button" className="btn btn--blue btn--sm" onClick={handleSaveConclusion}>
                  {t('reportDetail.saveChanges')}
                </button>
                {savedNotice ? (
                  <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--accent-blue)' }} role="status">
                    {t('reportDetail.updatedNotice')}
                  </span>
                ) : null}
              </div>
            </div>
          </section>
        </div>
      </article>
    </div>
  );
}
