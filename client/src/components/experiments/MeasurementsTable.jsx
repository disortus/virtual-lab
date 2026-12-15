import { formatMeasurementCell } from '../../utils/measurements.js';
import { useI18n } from '../../i18n/index.js';

export function MeasurementsTable({ columns, measurements, onRemove, onClear }) {
  const { locale, t } = useI18n();

  if (!measurements || measurements.length === 0) {
    return (
      <div className="panel panel--muted">
        <div className="panel__body" style={{ fontSize: '0.875rem', color: 'var(--ink-secondary)' }}>
          {t('measurements.emptyBefore')} <strong>{t('measurements.emptyAction')}</strong>
          {t('measurements.emptyAfter')}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
        <span className="eyebrow">{t('measurements.recordedRuns', { count: measurements.length })}</span>
        {onClear ? (
          <button type="button" className="btn btn--sm" onClick={onClear}>
            {t('measurements.clearLog')}
          </button>
        ) : null}
      </div>
      <div className="table-scroll">
        <table className="data-table">
          <caption>{t('measurements.tableCaption')}</caption>
          <thead>
            <tr>
              <th scope="col">#</th>
              {columns.map((col) => (
                <th scope="col" key={col.key} className="num">
                  {col.label}
                </th>
              ))}
              {onRemove ? <th scope="col">{t('measurements.actionCol')}</th> : null}
            </tr>
          </thead>
          <tbody>
            {measurements.map((m, idx) => (
              <tr key={m.id || idx}>
                <td className="mono">{idx + 1}</td>
                {columns.map((col) => {
                  const val = m.values?.[col.key] ?? m.results?.[col.key] ?? m.parameters?.[col.key];
                  return (
                    <td key={col.key} className="num">
                      {formatMeasurementCell(col.key, val, locale)}
                    </td>
                  );
                })}
                {onRemove ? (
                  <td>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => onRemove(m.id)}
                      aria-label={t('measurements.removeAria', { index: idx + 1 })}
                    >
                      {t('measurements.removeBtn')}
                    </button>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
