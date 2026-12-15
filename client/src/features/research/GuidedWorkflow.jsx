import { useId } from 'react';
import { formatMeasurementCell } from '../../utils/measurements.js';
import { useI18n } from '../../i18n/index.js';

const PHASE_META = [
  { id: 'explore', num: '01' },
  { id: 'hypothesize', num: '02' },
  { id: 'experiment', num: '03' },
  { id: 'observe', num: '04' },
  { id: 'analyze', num: '05' },
  { id: 'conclude', num: '06' },
];

export function GuidedWorkflow({
  experiment,
  research,
  measurementNotice = null,
  reportError = '',
  onPhaseChange,
  onSelectHypothesis,
  onRecordMeasurement,
  onAnalyzeWithMentor,
  onConclusionChange,
  onReviewConclusion,
  onGenerateReport,
  onResetResearch,
}) {
  const reasoningId = useId();
  const conclusionId = useId();
  const { locale, t } = useI18n();

  const phases = PHASE_META.map((p) => ({
    ...p,
    label: t(`guided.phases.${p.id}`),
  }));

  const currentIdx = Math.max(
    0,
    phases.findIndex((p) => p.id === research.phase)
  );
  const hasHypothesis = Boolean(research.hypothesisId && research.hypothesisReasoning.trim().length >= 8);
  const hasAtLeastOneMeasurement = research.measurements.length >= 1;
  const hasMeasurements = research.measurements.length >= 2;
  const hasConclusion = research.conclusion.trim().length >= 15;

  const canEnterPhase = (idx) => {
    if (idx <= 1) return true;
    if (idx === 2) return hasHypothesis;
    if (idx >= 3) return hasHypothesis && hasMeasurements;
    return true;
  };

  // Resolve hypothesis label dynamically in the active locale when available
  const localizedHypothesisLabel =
    experiment.guided.hypothesisOptions.find((opt) => opt.id === research.hypothesisId)?.label ||
    research.hypothesisLabel;

  // Compute comparison deltas between Run 1 and latest Run
  const firstRun = research.measurements[0] || null;
  const lastRun = research.measurements.length > 1 ? research.measurements[research.measurements.length - 1] : null;

  return (
    <section className="panel" aria-label={t('guided.sectionAria')}>
      <div className="panel__header">
        <div>
          <span className="eyebrow">{t('guided.eyebrow')}</span>
          <h2 className="panel__title">
            {t('guided.stageHeading', {
              num: phases[currentIdx].num,
              label: phases[currentIdx].label,
            })}
          </h2>
        </div>
        <button type="button" className="btn btn--sm" onClick={onResetResearch}>
          {t('guided.resetCycle')}
        </button>
      </div>

      <div style={{ padding: '0.75rem 1rem 0' }}>
        <div className="stepper" role="tablist" aria-label={t('guided.tabsAria')}>
          {phases.map((phase, idx) => {
            const isActive = phase.id === research.phase;
            const isDone = idx < currentIdx;
            const allowed = canEnterPhase(idx);
            return (
              <button
                key={phase.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                disabled={!allowed}
                className={`stepper__item ${isActive ? 'is-active' : isDone ? 'is-done' : ''}`}
                onClick={() => onPhaseChange(phase.id)}
              >
                <span className="stepper__num">{phase.num}</span>
                <span className="stepper__label">{phase.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="panel__body">
        {research.phase === 'explore' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <p style={{ fontSize: '0.93rem' }}>
              <strong>{t('guided.phenomenonLabel')}</strong> {experiment.guided.phenomenon}
            </p>
            <p style={{ fontSize: '0.93rem' }}>
              <strong>{t('guided.objectiveLabel')}</strong> {experiment.guided.objective}
            </p>
            <div className="alert alert--info">
              <strong>{t('guided.questionLabel')}</strong> {experiment.guided.researchQuestion}
            </div>
            <div>
              <button type="button" className="btn btn--primary" onClick={() => onPhaseChange('hypothesize')}>
                {t('guided.toHypothesis')}
              </button>
            </div>
          </div>
        ) : null}

        {research.phase === 'hypothesize' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <p style={{ fontWeight: 600 }}>{experiment.guided.researchQuestion}</p>
            <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <legend className="eyebrow" style={{ marginBottom: '0.3rem' }}>
                {t('guided.step1Choose')}
              </legend>
              {experiment.guided.hypothesisOptions.map((opt) => (
                <label
                  key={opt.id}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.55rem',
                    padding: '0.55rem 0.7rem',
                    border: '1px solid',
                    borderColor: research.hypothesisId === opt.id ? 'var(--accent-blue)' : 'var(--border-hairline)',
                    background: research.hypothesisId === opt.id ? 'var(--accent-blue-soft)' : 'var(--bg-paper)',
                    borderRadius: '2px',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="radio"
                    name={`hyp-${experiment.id}`}
                    checked={research.hypothesisId === opt.id}
                    onChange={() => onSelectHypothesis(opt.id, opt.label, undefined)}
                    style={{ marginTop: '0.2rem' }}
                  />
                  <span style={{ fontSize: '0.9rem' }}>{opt.label}</span>
                </label>
              ))}
            </fieldset>

            <div>
              <label htmlFor={reasoningId} style={{ display: 'block', fontWeight: 600, fontSize: '0.88rem', marginBottom: '0.3rem' }}>
                {t('guided.step2Why')}
              </label>
              <textarea
                id={reasoningId}
                rows={2}
                maxLength={1000}
                className="lab-textarea"
                placeholder={t('guided.reasoningPlaceholder')}
                value={research.hypothesisReasoning}
                onChange={(e) => onSelectHypothesis(undefined, undefined, e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <button type="button" className="btn" onClick={() => onPhaseChange('explore')}>
                {t('common.back')}
              </button>
              <button
                type="button"
                className="btn btn--primary"
                disabled={!hasHypothesis}
                onClick={() => onPhaseChange('experiment')}
              >
                {t('guided.toExperiment')}
              </button>
            </div>
          </div>
        ) : null}

        {research.phase === 'experiment' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            <div className="alert alert--info">
              {t('guided.experimentHintBefore')} <strong>{t('guided.experimentHintBtn')}</strong>{' '}
              {t('guided.experimentHintMid')}{' '}
              <span className="mono">{research.measurements.length}</span>
              {t('guided.experimentHintAfter')}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between' }}>
              <button type="button" className="btn btn--blue" onClick={onRecordMeasurement}>
                {t('guided.recordMeasurementBtn', { count: research.measurements.length })}
              </button>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" className="btn" onClick={() => onPhaseChange('hypothesize')}>
                  {t('guided.backToHypothesis')}
                </button>
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={!hasMeasurements}
                  onClick={() => onPhaseChange('observe')}
                >
                  {t('guided.toObserve')}
                </button>
              </div>
            </div>
            {measurementNotice ? (
              <div
                role="status"
                className={`alert ${measurementNotice.type === 'warning' ? 'alert--warning' : 'alert--info'}`}
              >
                {measurementNotice.text}
              </div>
            ) : null}
          </div>
        ) : null}

        {research.phase === 'observe' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {firstRun && lastRun ? (
              <div className="alert alert--info">
                <strong>{t('guided.compareHeading', { count: research.measurements.length })}</strong>
                <div style={{ marginTop: '0.45rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1rem' }}>
                  {experiment.measurementColumns.map((col) => {
                    const v1 = firstRun.results?.[col.key] ?? firstRun.parameters?.[col.key];
                    const v2 = lastRun.results?.[col.key] ?? lastRun.parameters?.[col.key];
                    const diff =
                      typeof v1 === 'number' && typeof v2 === 'number'
                        ? ` (${v2 - v1 >= 0 ? '+' : ''}${Math.round((v2 - v1) * 1000) / 1000})`
                        : '';
                    return (
                      <span key={col.key} className="mono" style={{ fontSize: '0.84rem' }}>
                        {col.label}: {formatMeasurementCell(col.key, v1, locale)} →{' '}
                        {formatMeasurementCell(col.key, v2, locale)}
                        {diff}
                      </span>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
              {t('guided.observeNote', { count: research.measurements.length })}
            </p>

            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <button type="button" className="btn" onClick={() => onPhaseChange('experiment')}>
                {t('guided.addMoreMeasurements')}
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  onPhaseChange('analyze');
                  onAnalyzeWithMentor();
                }}
              >
                {t('guided.toAnalyze')}
              </button>
            </div>
          </div>
        ) : null}

        {research.phase === 'analyze' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            <p style={{ fontSize: '0.92rem' }}>
              <strong>{t('guided.yourHypothesis')}</strong> {localizedHypothesisLabel}
            </p>
            <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
              <strong>{t('guided.analysisHint')}</strong> {experiment.guided.analysisPromptHint}
            </p>
            <p style={{ fontSize: '0.88rem' }}>{t('guided.analyzeInstruction')}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
              <button type="button" className="btn" onClick={onAnalyzeWithMentor}>
                {t('guided.requestAnalysis')}
              </button>
              <button type="button" className="btn btn--primary" onClick={() => onPhaseChange('conclude')}>
                {t('guided.toConclude')}
              </button>
            </div>
          </div>
        ) : null}

        {research.phase === 'conclude' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            <div>
              <label htmlFor={conclusionId} style={{ display: 'block', fontWeight: 600, fontSize: '0.9rem', marginBottom: '0.35rem' }}>
                {t('guided.conclusionPrompt')}
              </label>
              <textarea
                id={conclusionId}
                rows={3}
                maxLength={1200}
                className="lab-textarea"
                placeholder={t('guided.conclusionPlaceholder')}
                value={research.conclusion}
                onChange={(e) => onConclusionChange(e.target.value)}
              />
            </div>

            {!hasAtLeastOneMeasurement ? (
              <div role="alert" className="alert alert--warning" style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <div>
                  <strong>{t('guided.noMeasurementsTitle')}</strong> {t('guided.noMeasurementsBody')}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <button type="button" className="btn btn--blue btn--sm" onClick={onRecordMeasurement}>
                    {t('guided.recordCurrentBtn')}
                  </button>
                  <button type="button" className="btn btn--sm" onClick={() => onPhaseChange('experiment')}>
                    {t('guided.backToExperiment')}
                  </button>
                </div>
              </div>
            ) : null}

            {reportError ? (
              <div role="alert" className="alert alert--danger">
                {reportError}
              </div>
            ) : null}

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn"
                disabled={!hasConclusion}
                onClick={onReviewConclusion}
              >
                {t('guided.checkLogicBtn')}
              </button>
              <button
                type="button"
                className="btn btn--primary"
                disabled={!hasConclusion || !hasAtLeastOneMeasurement}
                onClick={onGenerateReport}
              >
                {t('guided.generateReportBtn')}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
