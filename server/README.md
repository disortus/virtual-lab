# Backend (`server/`) — Virtual Science Lab

Express-сервер для AI Lab Mentor на **Node.js >= 20**: валидация входящих данных, независимый пересчёт физики, интеграция с **OpenRouter** (`OPENROUTER_API_KEY`) и резервной совместимостью с Google Gemini (`@google/genai`), а также встроенный Demo-движок.

---

## 1. Структура `server/src/`

```text
server/src/
├── index.js                         # createApp(), localeMiddleware, security headers, CORS, 32kb JSON limit, /api/health
├── mentor.test.js                   # 14 тестов API, локализации, валидации, физики, OpenRouter/Gemini диагностики и логов
├── middleware/
│   ├── locale.js                    # Разбор Accept-Language -> req.locale ('ru' | 'en' | 'kk') и Vary: Accept-Language
│   └── rateLimit.js                 # 35 запросов в минуту на /api/mentor/* (с учётом req.locale и errorCode)
├── routes/mentorRoutes.js           # POST /explain, /chat, /analyze
├── controllers/mentorController.js  # validateMentorPayload(..., req.locale) -> askMentor
├── validators/mentorValidator.js    # Валидация полей, лимиты, errorCode, запрет systemInstruction, anti-injection (ru/en/kk)
├── prompts/mentorSystemPrompt.js    # buildMentorSystemPrompt(locale) — серверный системный промпт метода Сократа
└── services/
    ├── physicsVerifier.js           # Пересчёт всех 8 экспериментов + локализованные title, objective и units
    ├── aiMentorService.js           # OpenRouter Chat Completions + legacy Gemini, AbortController, авто-повтор openrouter/free при 400/404 модели
    ├── geminiService.js             # Реэкспорт для обратной совместимости
    └── demoMentorService.js         # Сценарный Demo-движок (ru/en/kk, включая buildWhatNextSuggestion)
```

---

## 2. Конвейер обработки запроса

1. `localeMiddleware` читает `Accept-Language`, нормализует язык к `'ru' | 'en' | 'kk'` (фолбэк на `'ru'`), записывает `req.locale` и добавляет `Vary: Accept-Language`.
2. HTTP-заголовки безопасности (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`) и отключение `x-powered-by`.
3. Проверка CORS по `CLIENT_URL` (по умолчанию `http://localhost:5173`, можно перечислить несколько origin через запятую или `*`).
4. Ограничение размера JSON-тела (`32kb`) и `express-rate-limit` (`35 req / 60s` на `/api/mentor`).
5. `validateMentorPayload(body, endpointType, req.locale)`:
   - отклоняет (`400`, с машинным `errorCode` и локализованным `error`) любые попытки передать `systemInstruction` / `system_instruction` или неизвестный `experimentId`;
   - очищает и режет текст (`message` до 1000 символов, `hypothesisReasoning` до 1000, `conclusion` до 1200, `history` до 10 реплик, `recentActions` до 10 записей);
   - выставляет флаг `isInjectionAttempt` через `detectPromptInjection` (паттерны на `ru`, `en`, `kk`);
   - вызывает `verifySimulationContext` (пересчёт параметров и до `8` замеров с локализованными `title`, `objective` и `units`).
6. `askMentor(data)` выбирает ветку исполнения: локальный перехват инъекции (`live-guard`/`demo`), режим без ключа (`demo`), вызов OpenRouter / Gemini API (`live`) или аварийный переход (`demo-fallback`).

---

## 3. Спецификация REST API

### `GET /api/health`
Проверка состояния и доступности живой модели:
```json
{
  "status": "ok",
  "aiMode": "live | demo",
  "provider": "openrouter | gemini | demo",
  "model": "openrouter/free | gemini-3.8-flash | demo-scenario-engine",
  "locale": "ru | en | kk"
}
```

### `POST /api/mentor/explain` | `/chat` | `/analyze`
- `/explain` — быстрые действия со стенда: `action` ∈ `explain_current_state` | `what_next` | `explain_graph`.
- `/chat` — произвольный вопрос ученика (`message` обязателен).
- `/analyze` — разбор серии замеров (`analyze_experiment`) или проверка логичности заключения (`review_conclusion`).

**Пример тела запроса:**
```json
{
  "experimentId": "ideal-gas",
  "mode": "guided",
  "phase": "experiment",
  "action": "what_next",
  "parameters": { "temperature": 300, "volume": 11.2, "moles": 1 },
  "measurements": [{ "parameters": { "temperature": 300, "volume": 22.4, "moles": 1 } }],
  "history": []
}
```

**Пример ответа (`200 OK`):**
```json
{
  "reply": "Текст ответа наставника...",
  "aiMode": "live | demo | demo-fallback | live-guard",
  "provider": "openrouter | gemini | demo",
  "model": "openrouter/free | demo-scenario-engine",
  "locale": "ru | en | kk",
  "requestId": "6dcf2909",
  "durationMs": 412,
  "fallbackReason": "openrouter_timeout",
  "errorType": "timeout",
  "verifiedContext": {
    "experimentId": "ideal-gas",
    "title": "Уравнение состояния идеального газа",
    "objective": "...",
    "parameters": { "temperature": 300, "volume": 11.2, "moles": 1 },
    "results": { "pressureKpa": 222.7, "pressureAtm": 2.198 },
    "units": { "pressureKpa": "кПа", "pressureAtm": "атм" },
    "measurements": []
  }
}
```
*(Поля `durationMs`, `fallbackReason`, `errorType` добавляются при вызове/сбое внешнего API. Ответы ошибок `400` / `403` / `404` / `413` / `429` / `500` содержат `{ errorCode, error }` на языке `req.locale`.)*

---

## 4. Серверная физика и интеграция с OpenRouter / Gemini

- **Пересчёт физики (`physicsVerifier.js`):** содержит спецификации `EXPERIMENT_SPECS` для всех 8 экспериментов с идентичными клиенту формулами, границами и точностью округления.
- **Вызов OpenRouter / Gemini (`aiMentorService.js`):**
  - При наличии `OPENROUTER_API_KEY` запросы отправляются на OpenRouter (`https://openrouter.ai/api/v1/chat/completions`, по умолчанию модель `openrouter/free`). Если кастомная `OPENROUTER_MODEL` возвращает HTTP `400`/`404` (например, устаревшая preview-модель), сервер автоматически делает одну повторную попытку с `openrouter/free`.
  - Если `OPENROUTER_API_KEY` не задан, но задан `GEMINI_API_KEY`, используется резервный клиент `@google/genai` (`interactions.create`).
  - Контекст оборачивается в `<verified_simulation_data>`, `<recent_dialogue>`, `<untrusted_student_input>`, а `buildMentorSystemPrompt(locale)` требует отвечать строго на выбранном языке `req.locale`.
  - Передаётся `AbortController` (`controller.signal`), чтобы запрос гарантированно прерывался по таймауту. Таймер всегда очищается в `finally`.
- **Классификация сбоев (`classifyProviderError`) и логи:**
  - Выделяются категории: `timeout`, `insufficient_credits` (402), `quota_rate_limit` (429), `auth_error` (401/403), `invalid_request` (400/404), `empty_response`, `network_error`, `api_error` (5xx).
  - Логи пишутся в структурированном JSON (`event`, `requestId`, `provider`, `experimentId`, `action`, `model`, `durationMs`, `httpStatus`, `errorType`, `fallbackReason`, `contextChars`, `promptChars`, `historyCount`, `measurementsCount`).
  - `sanitizeErrorMessage` вырезает любые ключи (`sk-or-...`, `AIza...`, `?key=...`, `Bearer ...`) перед записью в лог.
- **Demo Engine (`demoMentorService.js`):** при отсутствии ключа или сбое формирует сократический ответ под конкретный эксперимент, включая `buildWhatNextSuggestion` для действия `what_next`.

---

## 5. Переменные окружения и команды

| Переменная | По умолчанию | Описание |
| --- | --- | --- |
| `PORT` | `5000` | Порт Express-сервера |
| `CLIENT_URL` | `http://localhost:5173` | Разрешённые origin для CORS (через запятую или `*`) |
| `OPENROUTER_API_KEY` | пусто | Основной ключ OpenRouter; если ключи не заданы — `DEMO MODE` |
| `OPENROUTER_MODEL` | `openrouter/free` | Модель OpenRouter (например `openrouter/free`, `google/gemini-2.5-flash`) |
| `OPENROUTER_TIMEOUT_MS` | `20000` | Таймаут обращения к внешнему AI API (мс) |
| `GEMINI_API_KEY` | пусто | Опциональный резервный ключ Gemini API |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Модель при использовании Gemini API |

```bash
npm --prefix server run dev     # Запуск с node --watch
npm --prefix server start       # Production-запуск
npm --prefix server test        # 14 тестов API, локализации, валидации, физики и диагностики
```

Конфигурация для Render описана в [../render.yaml](../render.yaml).
