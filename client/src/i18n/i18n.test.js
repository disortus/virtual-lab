import test from 'node:test';
import assert from 'node:assert/strict';

import { ru } from './locales/ru.js';
import { en } from './locales/en.js';
import { kk } from './locales/kk.js';
import {
  DICTIONARIES,
  SUPPORTED_LOCALES,
  getLocalizedExperiment,
  normalizeLocale,
  translate,
} from './core.js';
import { EXPERIMENT_LIST, EXPERIMENTS } from '../simulations/index.js';

function collectLeafEntries(obj, prefix = '') {
  const entries = new Map();
  for (const [key, val] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (Array.isArray(val)) {
      val.forEach((item, idx) => {
        const itemPath = `${path}[${idx}]`;
        if (item !== null && typeof item === 'object') {
          for (const [subK, subV] of collectLeafEntries(item, itemPath)) {
            entries.set(subK, subV);
          }
        } else {
          entries.set(itemPath, item);
        }
      });
    } else if (val !== null && typeof val === 'object') {
      for (const [subK, subV] of collectLeafEntries(val, path)) {
        entries.set(subK, subV);
      }
    } else {
      entries.set(path, val);
    }
  }
  return entries;
}

function extractPlaceholders(str) {
  if (typeof str !== 'string') return [];
  const matches = [...str.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);
  return [...new Set(matches)].sort();
}

test('en.js and kk.js have 100% key, placeholder, and non-empty string parity with ru.js', () => {
  const ruEntries = collectLeafEntries(ru);

  for (const [locCode, dict] of [
    ['en', en],
    ['kk', kk],
  ]) {
    const targetEntries = collectLeafEntries(dict);

    const missingInTarget = [...ruEntries.keys()].filter((k) => !targetEntries.has(k));
    const extraInTarget = [...targetEntries.keys()].filter((k) => !ruEntries.has(k));

    assert.deepEqual(missingInTarget, [], `Missing keys in ${locCode}.js: ${missingInTarget.join(', ')}`);
    assert.deepEqual(extraInTarget, [], `Extra keys in ${locCode}.js: ${extraInTarget.join(', ')}`);

    for (const [path, ruVal] of ruEntries.entries()) {
      const targetVal = targetEntries.get(path);
      assert.equal(typeof targetVal, typeof ruVal, `Type mismatch at ${locCode}.${path}`);
      if (typeof ruVal === 'string') {
        if (ruVal.length > 0) {
          assert.ok(targetVal.trim().length > 0, `Empty translation string at ${locCode}.${path}`);
        }
        assert.deepEqual(
          extractPlaceholders(targetVal),
          extractPlaceholders(ruVal),
          `Placeholder mismatch at ${locCode}.${path}`
        );
      }
    }
  }
});

test('normalizeLocale and translate handle valid, regional, and unsupported locales with interpolation', () => {
  assert.equal(normalizeLocale('ru'), 'ru');
  assert.equal(normalizeLocale('en-US'), 'en');
  assert.equal(normalizeLocale('kk_KZ'), 'kk');
  assert.equal(normalizeLocale('fr-FR'), 'ru');
  assert.equal(normalizeLocale(null), 'ru');

  assert.equal(translate('en', 'workspace.recordBtn', { count: 3 }), 'Record measurement (3)');
  assert.equal(translate('kk', 'workspace.recordBtn', { count: 3 }), 'Өлшемді тіркеу (3)');
  assert.equal(translate('ru', 'workspace.recordBtn', { count: 3 }), 'Зафиксировать замер (3)');
  assert.equal(translate('fr', 'nav.home'), 'Главная');
});

test('getLocalizedExperiment translates all 8 experiments while preserving math models, presets params, and scientific case', () => {
  for (const locale of SUPPORTED_LOCALES) {
    assert.ok(DICTIONARIES[locale]);
    for (const rawExp of EXPERIMENT_LIST) {
      const locExp = getLocalizedExperiment(rawExp, locale);
      assert.equal(locExp.id, rawExp.id);
      assert.equal(locExp.calculate, rawExp.calculate);
      assert.deepEqual(locExp.defaultParams, rawExp.defaultParams);
      assert.equal(locExp.presets.length, rawExp.presets.length);
      locExp.presets.forEach((p, idx) => {
        assert.deepEqual(p.params, rawExp.presets[idx].params);
        assert.ok(p.label.length > 0);
      });
    }

    const gas = getLocalizedExperiment(EXPERIMENTS['ideal-gas'], locale);
    assert.equal(gas.formula, 'pV = nRT');
    assert.ok(gas.quantities.some((q) => q.startsWith('p (')));

    const ohms = getLocalizedExperiment(EXPERIMENTS['ohms-law'], locale);
    assert.equal(ohms.formula, 'I = U / R');
    assert.ok(ohms.quantities.some((q) => q.startsWith('P (')));

    const ff = getLocalizedExperiment(EXPERIMENTS['free-fall'], locale);
    assert.equal(ff.formula, 's = g·t² / 2');
    assert.ok(ff.quantities.some((q) => q.startsWith('g (')));
  }
});
