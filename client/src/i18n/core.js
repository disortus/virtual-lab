import { ru } from './locales/ru.js';
import { en } from './locales/en.js';
import { kk } from './locales/kk.js';

export const SUPPORTED_LOCALES = ['ru', 'en', 'kk'];
export const DEFAULT_LOCALE = 'ru';
export const LOCALE_STORAGE_KEY = 'vsl_locale';
export const LOCALE_INTL_MAP = {
  ru: 'ru-RU',
  en: 'en-US',
  kk: 'kk-KZ',
};

export const DICTIONARIES = { ru, en, kk };

let memoryLocale = DEFAULT_LOCALE;

export function normalizeLocale(value) {
  if (typeof value !== 'string') return DEFAULT_LOCALE;
  const primary = value.trim().toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_LOCALES.includes(primary) ? primary : DEFAULT_LOCALE;
}

export function getCurrentLocale() {
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
      if (stored) {
        const normalized = normalizeLocale(stored);
        memoryLocale = normalized;
        return normalized;
      }
    }
  } catch {
    // Ignore storage access restrictions
  }
  return memoryLocale;
}

export function setCurrentLocale(locale) {
  const normalized = normalizeLocale(locale);
  memoryLocale = normalized;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LOCALE_STORAGE_KEY, normalized);
    }
  } catch {
    // Ignore storage write errors
  }
  return normalized;
}

export function getIntlLocale(locale = getCurrentLocale()) {
  return LOCALE_INTL_MAP[normalizeLocale(locale)] || LOCALE_INTL_MAP[DEFAULT_LOCALE];
}

function getDictValue(dict, key) {
  if (!dict || typeof key !== 'string') return undefined;
  const parts = key.split('.');
  let current = dict;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined;
    }
    current = current[part];
  }
  return current;
}

export function translate(locale, key, params = {}) {
  const norm = normalizeLocale(locale);
  let value = getDictValue(DICTIONARIES[norm], key);
  if (value === undefined && norm !== DEFAULT_LOCALE) {
    value = getDictValue(DICTIONARIES[DEFAULT_LOCALE], key);
  }
  if (value === undefined) return key;
  if (typeof value !== 'string') return value;

  return value.replace(/\{\{(\w+)\}\}/g, (_, token) =>
    params[token] !== undefined && params[token] !== null ? String(params[token]) : ''
  );
}

/**
 * Returns a shallow localized view of an experiment config without mutating default exports or math bounds.
 */
export function getLocalizedExperiment(experiment, locale = getCurrentLocale()) {
  if (!experiment) return null;
  const norm = normalizeLocale(locale);
  const locExp = DICTIONARIES[norm]?.experiments?.[experiment.id];
  if (!locExp) return experiment;

  return {
    ...experiment,
    branch: locExp.branch ?? experiment.branch,
    title: locExp.title ?? experiment.title,
    shortTitle: locExp.shortTitle ?? experiment.shortTitle,
    formula: locExp.formula ?? experiment.formula,
    description: locExp.description ?? experiment.description,
    quantities: locExp.quantities ?? experiment.quantities,
    units: locExp.units ? { ...experiment.units, ...locExp.units } : experiment.units,
    presets: Array.isArray(experiment.presets)
      ? experiment.presets.map((preset, idx) => ({
          ...preset,
          label: locExp.presets?.[idx] ?? preset.label,
        }))
      : experiment.presets,
    guided: experiment.guided
      ? {
          ...experiment.guided,
          phenomenon: locExp.guided?.phenomenon ?? experiment.guided.phenomenon,
          objective: locExp.guided?.objective ?? experiment.guided.objective,
          researchQuestion: locExp.guided?.researchQuestion ?? experiment.guided.researchQuestion,
          analysisPromptHint: locExp.guided?.analysisPromptHint ?? experiment.guided.analysisPromptHint,
          hypothesisOptions: Array.isArray(experiment.guided.hypothesisOptions)
            ? experiment.guided.hypothesisOptions.map((opt) => ({
                ...opt,
                label: locExp.guided?.hypothesisOptions?.[opt.id] ?? opt.label,
              }))
            : experiment.guided.hypothesisOptions,
        }
      : experiment.guided,
    measurementColumns: Array.isArray(experiment.measurementColumns)
      ? experiment.measurementColumns.map((col) => ({
          ...col,
          label: locExp.measurementColumns?.[col.key] ?? col.label,
        }))
      : experiment.measurementColumns,
  };
}

const MEDIA_KEYS = ['air', 'water', 'glass', 'diamond'];

export function getLocalizedMediaPresets(mediaPresets = [], locale = getCurrentLocale()) {
  return mediaPresets.map((preset, idx) => {
    const key = MEDIA_KEYS[idx];
    const name = key ? translate(locale, `stages.refraction.media.${key}`) : preset.name;
    return {
      ...preset,
      name,
    };
  });
}
