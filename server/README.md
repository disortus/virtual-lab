# Backend (`server/`) — Virtual Science Lab

Express-сервер для AI Lab Mentor на **Node.js >= 20**: валидация входящих данных, независимый пересчёт физики, интеграция с Google Gemini (`@google/genai`) и резервный Demo-движок.

---

## 1. Структура `server/src/`

```text
server/src/
├── index.js                         # createApp(), security headers, CORS, 32kb JSON limit, /api/health
├── mentor.test.js                   # 9 тестов API, валидации, физики, классификации ошибок и логов
├── middleware/rateLimit.js          # 35 запросов в минуту на /api/mentor/*
├── routes/mentorRoutes.js           # POST /explain, /chat, /analyze
├── controllers/mentorController.js  # validateMentorPayload -> askMentor
├── validators/mentorValidator.js    # Валидация полей, лимиты, запрет systemInstruction, anti-injection
├── prompts/mentorSystemPrompt.js    # Серверный системный промпт метода Сократа
└── services/
    ├── physicsVerifier.js           # Пересчёт всех 8 экспериментов на бэкенде
    ├── geminiService.js             # Interactions API, AbortController, классификация ошибок и логи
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
5. `askMentor(data)` выбирает ветку исполнения: локальный перехват инъекции (`live-guard`/`demo`), режим без ключа (`demo`), вызов Gemini API (`live`) или аварийный переход (`demo-fallback`).

---

## 3. Спецификация REST API

### `GET /api/health`
Проверка состояния и доступности живой модели:
```json
{
  "status": "ok",
  "aiMode": "live | demo",
  "model": "gemini-3.8-flash | demo-scenario-engine"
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
  "model": "gemini-3.8-flash | demo-scenario-engine",
  "requestId": "6dcf2909",
  "durationMs": 412,
  "fallbackReason": "gemini_timeout",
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

## 4. Серверная физика и интеграция с Gemini

- **Пересчёт физики (`physicsVerifier.js`):** содержит спецификации `EXPERIMENT_SPECS` для всех 8 экспериментов с идентичными клиенту формулами, границами и точностью округления.
- **Вызов Gemini (`geminiService.js`):**
  - Используется `client.interactions.create` (`store: false`, `generation_config: { thinking_level: 'low' }`).
  - Контекст оборачивается в `<verified_simulation_data>`, `<recent_dialogue>`, `<untrusted_student_input>`.
  - Передаётся `AbortController` (`controller.signal` в `fetchOptions`) и явные `{ timeout: timeoutMs, maxRetries: 1 }`, чтобы SDK не зависал на скрытых 30-секундных ретраях. Таймер всегда очищается в `finally`.
- **Классификация сбоев (`classifyGeminiError`) и логи:**
  - Выделяются категории: `timeout` (`gemini_timeout`), `quota_rate_limit` (429 → `gemini_quota_or_rate_limit`), `auth_error` (401/403 → `gemini_auth_error`), `invalid_request` (400/404 → `gemini_invalid_request`), `empty_response`, `network_error`, `api_error` (5xx).
  - Логи пишутся в структурированном JSON (`event`, `requestId`, `experimentId`, `action`, `model`, `durationMs`, `httpStatus`, `errorType`, `fallbackReason`, `contextChars`, `promptChars`, `historyCount`, `measurementsCount`).
  - `sanitizeErrorMessage` вырезает любые ключи (`AIza...`, `?key=...`, `Bearer ...`) перед записью в лог.
- **Demo Engine (`demoMentorService.js`):** при отсутствии ключа или сбое формирует сократический ответ под конкретный эксперимент, включая `buildWhatNextSuggestion` для действия `what_next`.

---

## 5. Переменные окружения и команды

| Переменная | По умолчанию | Описание |
| --- | --- | --- |
| `PORT` | `5000` | Порт Express-сервера |
| `CLIENT_URL` | `http://localhost:5173` | Разрешённые origin для CORS (через запятую или `*`) |
| `GEMINI_API_KEY` | пусто | Ключ Gemini API; если не задан — `DEMO MODE` |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Модель Gemini Interactions API |
| `GEMINI_TIMEOUT_MS` | `20000` | Таймаут обращения к Gemini API (мс) |

```bash
npm --prefix server run dev     # Запуск с node --watch
npm --prefix server start       # Production-запуск
npm --prefix server test        # 9 тестов API, валидации, физики и диагностики
```

Конфигурация для Render описана в [../render.yaml](../render.yaml).
