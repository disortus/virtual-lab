import rateLimit from 'express-rate-limit';
import { normalizeLocale } from './locale.js';

const RATE_LIMIT_MESSAGES = {
  ru: 'Слишком много запросов к AI Lab Mentor. Подождите немного и попробуйте снова.',
  en: 'Too many requests to AI Lab Mentor. Please wait a moment and try again.',
  kk: 'AI Lab Mentor қызметіне сұраныстар тым көп. Біраз күтіп, қайта көріңіз.',
};

export const mentorRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 35,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: (req) => {
    const locale = normalizeLocale(req?.locale);
    return {
      errorCode: 'RATE_LIMIT_EXCEEDED',
      error: RATE_LIMIT_MESSAGES[locale] || RATE_LIMIT_MESSAGES.ru,
    };
  },
});
