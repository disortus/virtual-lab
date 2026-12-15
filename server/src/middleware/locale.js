export const SUPPORTED_LOCALES = ['ru', 'en', 'kk'];
export const DEFAULT_LOCALE = 'ru';

export function normalizeLocale(rawLocale) {
  const primary = String(rawLocale || '')
    .trim()
    .toLowerCase()
    .split(/[-_]/)[0];
  return SUPPORTED_LOCALES.includes(primary) ? primary : DEFAULT_LOCALE;
}

export function parseAcceptLanguage(headerValue) {
  if (!headerValue || typeof headerValue !== 'string') {
    return DEFAULT_LOCALE;
  }

  const candidates = headerValue
    .split(',')
    .map((part, index) => {
      const [rawTag, ...params] = part.trim().split(';');
      const primary = rawTag
        .trim()
        .toLowerCase()
        .split(/[-_]/)[0];

      let q = 1;
      for (const param of params) {
        const [k, v] = param.trim().split('=');
        if (k && k.toLowerCase() === 'q') {
          const parsedQ = Number(v);
          if (Number.isFinite(parsedQ)) {
            q = Math.max(0, Math.min(1, parsedQ));
          }
        }
      }

      return { primary, q, index };
    })
    .filter((item) => item.primary && item.q > 0)
    .sort((a, b) => (b.q !== a.q ? b.q - a.q : a.index - b.index));

  for (const item of candidates) {
    if (SUPPORTED_LOCALES.includes(item.primary)) {
      return item.primary;
    }
  }

  return DEFAULT_LOCALE;
}

export function localeMiddleware(req, res, next) {
  req.locale = parseAcceptLanguage(req.headers['accept-language']);
  res.vary('Accept-Language');
  next();
}
