import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import mentorRoutes from './routes/mentorRoutes.js';
import { localeMiddleware, normalizeLocale } from './middleware/locale.js';
import { getAiHealthInfo } from './services/aiMentorService.js';

const SERVER_ERROR_MESSAGES = {
  ROUTE_NOT_FOUND: {
    ru: 'Маршрут не найден.',
    en: 'Route not found.',
    kk: 'Бағыт табылмады.',
  },
  PAYLOAD_TOO_LARGE: {
    ru: 'Превышен допустимый размер запроса.',
    en: 'Request payload exceeds the allowed size limit.',
    kk: 'Сұраныс көлемі рұқсат етілген шектен асып кетті.',
  },
  CORS_FORBIDDEN: {
    ru: 'Доступ с данного домена запрещён CORS.',
    en: 'Access from this origin is blocked by CORS.',
    kk: 'Бұл доменнен кіруге CORS тыйым салған.',
  },
  INTERNAL_SERVER_ERROR: {
    ru: 'Внутренняя ошибка сервера.',
    en: 'Internal server error.',
    kk: 'Сервердің ішкі қатесі.',
  },
};

function getServerErrorPayload(errorCode, locale) {
  const safeLocale = normalizeLocale(locale);
  return {
    errorCode,
    error: SERVER_ERROR_MESSAGES[errorCode]?.[safeLocale] || SERVER_ERROR_MESSAGES[errorCode].ru,
  };
}

export function createApp() {
  const app = express();

  const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    next();
  });

  app.use(localeMiddleware);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
    })
  );

  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (req, res) => {
    res.json({
      ...getAiHealthInfo(),
      locale: req.locale,
    });
  });

  app.use('/api/mentor', mentorRoutes);

  app.use((req, res) => {
    res.status(404).json(getServerErrorPayload('ROUTE_NOT_FOUND', req.locale));
  });

  app.use((err, req, res, _next) => {
    console.error('[server error]', err.message);
    if (err.type === 'entity.too.large') {
      return res.status(413).json(getServerErrorPayload('PAYLOAD_TOO_LARGE', req.locale));
    }
    if (err.message && err.message.includes('CORS')) {
      return res.status(403).json(getServerErrorPayload('CORS_FORBIDDEN', req.locale));
    }
    return res.status(500).json(getServerErrorPayload('INTERNAL_SERVER_ERROR', req.locale));
  });

  return app;
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
  const port = Number(process.env.PORT) || 5000;
  const app = createApp();
  app.listen(port, () => {
    const health = getAiHealthInfo();
    console.log(
      `Virtual Science Lab server listening on http://localhost:${port} (AI mode: ${health.aiMode.toUpperCase()}, provider: ${health.provider}, model: ${health.model})`
    );
  });
}
