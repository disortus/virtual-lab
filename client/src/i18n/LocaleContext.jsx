import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_LOCALE,
  getCurrentLocale,
  getIntlLocale,
  getLocalizedExperiment,
  setCurrentLocale,
  translate,
} from './core.js';

const LocaleContext = createContext({
  locale: DEFAULT_LOCALE,
  intlLocale: 'ru-RU',
  setLocale: () => {},
  t: (key, params) => translate(DEFAULT_LOCALE, key, params),
  getExperiment: (exp) => exp,
});

export function LocaleProvider({ children }) {
  const [locale, setLocaleState] = useState(() => getCurrentLocale());

  const setLocale = useCallback((nextLocale) => {
    const normalized = setCurrentLocale(nextLocale);
    setLocaleState(normalized);
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const t = useCallback((key, params) => translate(locale, key, params), [locale]);
  const getExperiment = useCallback((exp) => getLocalizedExperiment(exp, locale), [locale]);
  const intlLocale = useMemo(() => getIntlLocale(locale), [locale]);

  const value = useMemo(
    () => ({
      locale,
      intlLocale,
      setLocale,
      t,
      getExperiment,
    }),
    [locale, intlLocale, setLocale, t, getExperiment]
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useI18n() {
  return useContext(LocaleContext);
}
