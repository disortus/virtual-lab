# Backend (`server/`) — Virtual Science Lab

Express-сервер для AI Lab Mentor на **Node.js >= 20**: валидация входящих данных, независимый пересчёт физики, интеграция с **OpenRouter** (`OPENROUTER_API_KEY`) и резервной совместимостью с Google Gemini (`@google/genai`), а также встроенный Demo-движок.

---

## 1. Структура `server/src/`

```text
server/src/
├── index.js                         # createApp(), security headers, CORS, 32kb JSON limit, /api/health
├── mentor.test.js                   # 10 тестов API, валидации, физики, OpenRouter/Gemini диагностики и логов
├── middleware/rateLimit.js          # 35 запросов в минуту на /api/mentor/*
├── routes/mentorRoutes.js           # POST /explain, /chat, /analyze
├── controllers/mentorController.js  # validateMentorPayload -> askMentor
├── validators/mentorValidator.js    # Валидация полей, лимиты, запрет systemInstruction, anti-injection
├── prompts/mentorSystemPrompt.js    # Серверный системный промпт метода Сократа
└── services/
    ├── physicsVerifier.js           # Пересчёт всех 8 экспериментов на бэкенде
    ├── aiMentorService.js           # OpenRouter Chat Completions + legacy Gemini, AbortController, диагностика
    ├── geminiService.js             # Реэкспорт для обратной совместимости
    └── demoMentorService.js         # Сценарный Demo-движок (включая buildWhatNextSuggestion)
```

---

## 2. Конвейер обработки запроса

1. HTTP-заголовки безопасности (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`) и отключение `x-powered-by`.
2. Проверка CORS по `CLIENT_URL` (по умолчанию `http://localhost:5173`, можно перечислить несколько origin через запятую или `*`).
3. Ограничение размера JSON-тела (`32kb`) и `express-rate-limit` (`35 req / 60s` на `/api/mentor`).
4. `validateMentorPayload(body, endpointType)`:
   - отклоняет (`400`) любые попытки передать `systemInstruction` / `system_instruction` или неизвестный `experimentId`;
   - очищает и режет текст (`message` до 1000 символов, `hypothesisReasoning` до 1000, `conclusion` до 1200, `history` до 10 реплик, `recentActions` до 10 записей);
   - выставляет флаг `isInjectionAttempt` через `detectPromptInjection`;
   - вызывает `verifySimulationContext` (пересчёт параметров и до `8` замеров).
5. `askMentor(data)` выбирает ветку исполнения: локальный перехват инъекции (`live-guard`/`demo`), режим без ключа (`demo`), вызов OpenRouter / Gemini API (`live`) или аварийный переход (`demo-fallback`).

---

## 3. Спецификация REST API

### `GET /api/health`
Проверка состояния и доступности живой модели:
```json
{
  "status": "ok",
  "aiMode": "live | demo",
  "provider": "openrouter | gemini | demo",
  "model": "openrouter/free | gemini-3.8-flash | demo-scenario-engine"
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
  "requestId": "6dcf2909",
  "durationMs": 412,
  "fallbackReason": "openrouter_timeout",
  "errorType": "timeout",
  "verifiedContext": {
    "experimentId": "ideal-gas",
    "title": "Уравнение состояния идеального газа",
    "parameters": { "temperature": 300, "volume": 11.2, "moles": 1 },
    "results": { "pressureKpa": 222.7, "pressureAtm": 2.198 },
    "units": { "pressureKpa": "кПа", "pressureAtm": "атм" },
    "measurements": []
  }
}
```
*(Поля `durationMs`, `fallbackReason`, `errorType` добавляются при вызове/сбое внешнего API.)*

---

## 4. Серверная физика и интеграция с OpenRouter / Gemini

- **Пересчёт физики (`physicsVerifier.js`):** содержит спецификации `EXPERIMENT_SPECS` для всех 8 экспериментов с идентичными клиенту формулами, границами и точностью округления.
- **Вызов OpenRouter / Gemini (`aiMentorService.js`):**
  - При наличии `OPENROUTER_API_KEY` запросы отправляются на OpenRouter (`https://openrouter.ai/api/v1/chat/completions`, по умолчанию модель `openrouter/free`).
  - Если `OPENROUTER_API_KEY` не задан, но задан `GEMINI_API_KEY`, используется резервный клиент `@google/genai` (`interactions.create`).
  - Контекст оборачивается в `<verified_simulation_data>`, `<recent_dialogue>`, `<untrusted_student_input>`.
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
npm --prefix server test        # 10 тестов API, валидации, физики и диагностики
```

Конфигурация для Render описана в [../render.yaml](../render.yaml).
