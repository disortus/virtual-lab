import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildMeasurementSignature,
  formatMeasurementCell,
  isDuplicateMeasurement,
  normalizeParamValue,
  tryAddMeasurement,
} from './measurements.js';
import { getReportById, listReports, saveReport, validateReportInput } from '../services/reportStorage.js';
import { formatReportParameters } from './parameterFormatter.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
  };
}

test('normalizeParamValue preserves fractional precision and equates precision-equivalent inputs', () => {
  assert.equal(normalizeParamValue(11.2), 11.2);
  assert.equal(normalizeParamValue(Number('11.20')), 11.2);
  assert.equal(normalizeParamValue('11.20'), 11.2);
  assert.equal(normalizeParamValue(' 11,200 '), 11.2);
  assert.equal(normalizeParamValue(11.20000001), 11.2);
  assert.notEqual(normalizeParamValue(11.2), normalizeParamValue(11.3));
  assert.notEqual(normalizeParamValue(11.2), 11);
});

test('tryAddMeasurement rejects identical and precision-equivalent parameters, allows distinct ones', () => {
  let list = [];

  const first = tryAddMeasurement(list, 'ideal-gas', {
    parameters: { temperature: 300, volume: 11.2, moles: 1 },
    results: { pressureKpa: 222.7 },
  });
  assert.equal(first.added, true);
  assert.equal(first.duplicate, false);
  list = first.measurements;
  assert.equal(list.length, 1);

  // Exact identical retry
  const exactDup = tryAddMeasurement(list, 'ideal-gas', {
    parameters: { temperature: 300, volume: 11.2, moles: 1 },
    results: { pressureKpa: 222.7 },
  });
  assert.equal(exactDup.added, false);
  assert.equal(exactDup.duplicate, true);
  assert.equal(exactDup.measurements.length, 1);

  // Precision-equivalent retry (11.200 as string / float representation)
  const precisionDup = tryAddMeasurement(list, 'ideal-gas', {
    parameters: { temperature: '300.0', volume: '11.20', moles: 1.0 },
    results: { pressureKpa: 222.7 },
  });
  assert.equal(precisionDup.added, false);
  assert.equal(precisionDup.duplicate, true);
  assert.equal(precisionDup.measurements.length, 1);

  // Fractional difference (11.3 vs 11.2) is NOT rounded away and MUST be added
  const fractionalDiff = tryAddMeasurement(list, 'ideal-gas', {
    parameters: { temperature: 300, volume: 11.3, moles: 1 },
    results: { pressureKpa: 220.73 },
  });
  assert.equal(fractionalDiff.added, true);
  assert.equal(fractionalDiff.duplicate, false);
  assert.equal(fractionalDiff.measurements.length, 2);
});

test('Duplicate check ignores UI-only fields like chartMode in ohms-law', () => {
  const existing = [
    {
      id: 'm-1',
      parameters: { voltage: 12, resistance: 20, circuitClosed: true, chartMode: 'I_vs_U' },
    },
  ];
  assert.equal(
    buildMeasurementSignature('ohms-law', { voltage: 12, resistance: 20, circuitClosed: true, chartMode: 'I_vs_U' }),
    buildMeasurementSignature('ohms-law', { voltage: 12, resistance: 20, circuitClosed: true, chartMode: 'I_vs_R' })
  );
  assert.equal(
    isDuplicateMeasurement(existing, 'ohms-law', {
      voltage: 12,
      resistance: 20,
      circuitClosed: true,
      chartMode: 'I_vs_R',
    }),
    true
  );
  assert.equal(
    isDuplicateMeasurement(existing, 'ohms-law', {
      voltage: 12,
      resistance: 20,
      circuitClosed: false,
      chartMode: 'I_vs_U',
    }),
    false
  );
});

test('validateReportInput and saveReport block reports without measurements while keeping old reports readable', () => {
  const prevStorage = globalThis.localStorage;
  const legacyReport = {
    id: 'rep-legacy-1',
    experimentId: 'ohms-law',
    experimentTitle: 'Закон Ома для участка цепи',
    measurements: [{ id: 'm1', parameters: { voltage: 12, resistance: 20 }, results: { current: 0.6 } }],
    conclusion: 'Ток прямо пропорционален напряжению.',
    createdAt: '2026-01-01T00:00:00.000Z',
  };
  globalThis.localStorage = createMemoryStorage({
    vsl_reports_v1: JSON.stringify([legacyReport]),
  });

  try {
    assert.throws(() => validateReportInput({ measurements: [] }), /Нельзя сохранить отчёт без измерений/);
    assert.throws(() => validateReportInput({ conclusion: 'Текст' }), /Нельзя сохранить отчёт без измерений/);
    assert.throws(
      () =>
        saveReport({
          experimentId: 'ohms-law',
          measurements: [],
          conclusion: 'Вывод без замеров',
        }),
      /Нельзя сохранить отчёт без измерений/
    );

    const saved = saveReport({
      experimentId: 'ohms-law',
      experimentTitle: 'Закон Ома',
      measurements: [{ id: 'm2', parameters: { voltage: 12, resistance: 10 }, results: { current: 1.2 } }],
      conclusion: 'При уменьшении сопротивления вдвое ток вырос вдвое.',
    });
    assert.ok(saved.id);
    assert.equal(listReports().length, 2);
    assert.equal(getReportById('rep-legacy-1')?.id, 'rep-legacy-1');
  } finally {
    if (prevStorage === undefined) {
      delete globalThis.localStorage;
    } else {
      globalThis.localStorage = prevStorage;
    }
  }
});

test('formatMeasurementCell separates undefined critical angle and TIR status cleanly', () => {
  // Air -> Glass: criticalAngle is null (not TIR)
  assert.equal(formatMeasurementCell('criticalAngle', null), '—');
  assert.equal(formatMeasurementCell('isTotalInternalReflection', false), 'Нет');
  assert.equal(formatMeasurementCell('refractedAngle', 19.47), '19.47');

  // Glass -> Air TIR: criticalAngle defined, refractedAngle null
  assert.equal(formatMeasurementCell('criticalAngle', 41.81), '41.81');
  assert.equal(formatMeasurementCell('isTotalInternalReflection', true), 'Да');
  assert.equal(formatMeasurementCell('refractedAngle', null), '—');
});

test('formatMeasurementCell translates boolean, topology, and preserves em-dash across ru, en, kk', () => {
  assert.equal(formatMeasurementCell('isTotalInternalReflection', true, 'en'), 'Yes');
  assert.equal(formatMeasurementCell('isTotalInternalReflection', false, 'en'), 'No');
  assert.equal(formatMeasurementCell('criticalAngle', null, 'en'), '—');
  assert.equal(formatMeasurementCell('circuitType', 'parallel', 'en'), 'Parallel');
  assert.equal(formatMeasurementCell('circuitType', 'series', 'en'), 'Series');

  assert.equal(formatMeasurementCell('isTotalInternalReflection', true, 'kk'), 'Иә');
  assert.equal(formatMeasurementCell('isTotalInternalReflection', false, 'kk'), 'Жоқ');
  assert.equal(formatMeasurementCell('criticalAngle', null, 'kk'), '—');
  assert.equal(formatMeasurementCell('circuitType', 'parallel', 'kk'), 'Параллель');
  assert.equal(formatMeasurementCell('circuitType', 'series', 'kk'), 'Тізбектей');
});

test('formatReportParameters and validateReportInput localize labels, units, and errors across ru, en, kk', () => {
  const enFormatted = formatReportParameters(
    { voltage: 12, resistance: 20, circuitClosed: true, circuitType: 'parallel' },
    'en'
  );
  assert.equal(enFormatted.find((p) => p.key === 'voltage')?.formattedValue, '12 V');
  assert.equal(enFormatted.find((p) => p.key === 'resistance')?.formattedValue, '20 Ω');
  assert.equal(enFormatted.find((p) => p.key === 'circuitClosed')?.formattedValue, 'Closed');
  assert.equal(enFormatted.find((p) => p.key === 'circuitType')?.formattedValue, 'Parallel');

  const kkFormatted = formatReportParameters(
    { voltage: 12, resistance: 20, circuitClosed: false, circuitType: 'series' },
    'kk'
  );
  assert.equal(kkFormatted.find((p) => p.key === 'voltage')?.formattedValue, '12 В');
  assert.equal(kkFormatted.find((p) => p.key === 'circuitClosed')?.formattedValue, 'Ажыратылған');
  assert.equal(kkFormatted.find((p) => p.key === 'circuitType')?.formattedValue, 'Тізбектей');

  assert.throws(() => validateReportInput({ measurements: [] }, 'en'), /Cannot save a report without measurements/);
  assert.throws(() => validateReportInput({ measurements: [] }, 'kk'), /Өлшемдерсіз есепті сақтауға болмайды/);
});
