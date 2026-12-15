import { DEFAULT_LOCALE, translate } from '../i18n/core.js';

export const SIGNIFICANT_PARAM_KEYS = {
  'ohms-law': ['voltage', 'resistance', 'circuitClosed'],
  'free-fall': ['height', 'gravity'],
  'projectile-motion': ['velocity', 'angle', 'gravity'],
  refraction: ['incidentAngle', 'n1', 'n2'],
  'series-parallel': ['circuitType', 'voltage', 'r1', 'r2', 'circuitClosed'],
  'newtons-second-law': ['mass', 'appliedForce', 'frictionForce'],
  'ideal-gas': ['temperature', 'volume', 'moles'],
  'wave-interference': ['amplitude', 'frequency', 'wavelength', 'phaseShift'],
};

/**
 * Normalizes a parameter value for canonical duplicate comparison.
 * Preserves fractional precision up to 6 decimal places without integer rounding.
 */
export function normalizeParamValue(val) {
  if (typeof val === 'boolean') return val;

  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return null;
    const rounded = Number(val.toFixed(6));
    return Object.is(rounded, -0) ? 0 : rounded;
  }

  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return '';
    const numericCandidate = trimmed.replace(',', '.');
    if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(numericCandidate)) {
      const parsed = Number(numericCandidate);
      if (Number.isFinite(parsed)) {
        const rounded = Number(parsed.toFixed(6));
        return Object.is(rounded, -0) ? 0 : rounded;
      }
    }
    return trimmed;
  }

  return val ?? null;
}

/**
 * Builds a deterministic signature over the physically significant parameters of an experiment.
 */
export function buildMeasurementSignature(experimentId, parameters = {}) {
  const safeParams = parameters && typeof parameters === 'object' ? parameters : {};
  const configuredKeys = SIGNIFICANT_PARAM_KEYS[experimentId];
  const keys = configuredKeys
    ? [...configuredKeys].sort()
    : Object.keys(safeParams).sort();

  const normalized = {};
  for (const key of keys) {
    normalized[key] = normalizeParamValue(safeParams[key]);
  }

  return JSON.stringify({
    experimentId: experimentId || 'unknown',
    params: normalized,
  });
}

export function isDuplicateMeasurement(measurements = [], experimentId, parameters = {}) {
  if (!Array.isArray(measurements) || measurements.length === 0) return false;
  const targetSignature = buildMeasurementSignature(experimentId, parameters);
  return measurements.some(
    (entry) => buildMeasurementSignature(experimentId, entry?.parameters) === targetSignature
  );
}

/**
 * Attempts to append a new measurement if its significant parameters are not already recorded.
 */
export function tryAddMeasurement(measurements = [], experimentId, entry, { maxEntries = 12 } = {}) {
  const list = Array.isArray(measurements) ? measurements : [];
  const candidateParams = entry?.parameters || {};

  if (isDuplicateMeasurement(list, experimentId, candidateParams)) {
    return {
      added: false,
      duplicate: true,
      measurements: list,
    };
  }

  const nextEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };

  const keepPrevious = maxEntries > 1 ? list.slice(-(maxEntries - 1)) : [];
  return {
    added: true,
    duplicate: false,
    measurements: [...keepPrevious, nextEntry],
  };
}

/**
 * Formats a measurement value for tabular / summary display without leaking raw nulls.
 */
export function formatMeasurementCell(columnKey, value, locale = DEFAULT_LOCALE) {
  if (columnKey === 'isTotalInternalReflection') {
    if (value === null || value === undefined) return '—';
    return value ? translate(locale, 'measurements.boolYes') : translate(locale, 'measurements.boolNo');
  }
  if (columnKey === 'circuitType') {
    if (value === null || value === undefined || value === '') return '—';
    return value === 'parallel'
      ? translate(locale, 'measurements.circuitParallel')
      : translate(locale, 'measurements.circuitSeries');
  }
  if (value === null || value === undefined || value === '') {
    return '—';
  }
  return String(value);
}
