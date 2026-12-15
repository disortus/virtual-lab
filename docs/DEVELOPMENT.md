# Руководство по разработке и расширению

Обязательные инварианты, дизайн-токены и правила Git зафиксированы в [AGENTS.md](../AGENTS.md). Здесь — практический старт и шаблон добавления нового эксперимента.

---

## 1. Настройка локальной среды

**Требования:** Node.js `>= 20`, npm `>= 10`.

```bash
npm run install:all
npm run dev:server   # API на http://localhost:5000
npm run dev:client   # Vite на http://localhost:5173
```

**Полезные нюансы окружения:**
- **Открывайте в браузере именно `http://localhost:5173`**: по умолчанию CORS на сервере (`CLIENT_URL`) разрешает `localhost:5173`, а обращение через `http://127.0.0.1:5173` без добавления в `CLIENT_URL` будет отклонено сервером.
- **Переменные `server/.env` (или корневого `.env`):** `PORT` (`5000`), `CLIENT_URL` (`http://localhost:5173`), `OPENROUTER_API_KEY` (опционально — без ключей сразу работает Demo Mode), `OPENROUTER_MODEL` (`openrouter/free`), `OPENROUTER_TIMEOUT_MS` (`20000`), либо резервный `GEMINI_API_KEY`.
- **Скрипты проверки:** `npm run build` (сборка `client/dist/`) и `npm test` (`22` клиентских + `14` серверных тестов).

---

## 2. Пошаговое добавление нового эксперимента (`<id>`)

### Шаг 1. Клиентская модель, конфиг и стенд (`client/src/simulations/<id>/`)
1. `model.js` — экспортируйте `*_BOUNDS`, чистую функцию расчёта `calculate<Name>(params)` (через `sanitizeNumber` и `round`) и генератор серии точек для Chart.js. Проверьте, что `defaultParams` и все `presets` точно попадают в `min + k * step`.
2. `config.js` — опишите `id`, `code`, `branch`, `branchKey`, `formula` (в точном научном регистре!), `quantities`, `defaultParams`, `units`, `presets`, `guided` и `measurementColumns`. Добавьте переводы эксперимента, стенда и приборов во все 3 словаря `client/src/i18n/locales/{ru,en,kk}.js` (паритет проверяет `client/src/i18n/i18n.test.js`).
3. `Stage.jsx` — создайте интерактивный `<svg>` или `<canvas>` с `role="img"` и осмысленным `aria-label`.

### Шаг 2. Регистрация, метаданные и рабочее пространство
4. Подключите эксперимент в [client/src/simulations/index.js](../client/src/simulations/index.js).
5. Добавьте перечень физически значимых параметров в `SIGNIFICANT_PARAM_KEYS` ([client/src/utils/measurements.js](../client/src/utils/measurements.js)) и человекочитаемые подписи/единицы в `PARAMETER_META` ([client/src/utils/parameterFormatter.js](../client/src/utils/parameterFormatter.js)).
6. Подключите Stage, `MeterReadout`, `RangeSlider` и `ScientificChart` в [client/src/pages/ExperimentWorkspacePage.jsx](../client/src/pages/ExperimentWorkspacePage.jsx).

### Шаг 3. Серверная верификация и тесты
7. Добавьте идентичный расчёт и локализованные `title`/`objective`/`units` (`ru`/`en`/`kk`) в `EXPERIMENT_SPECS` / `LOCALIZED_META` ([server/src/services/physicsVerifier.js](../server/src/services/physicsVerifier.js)), а также сценарий + `buildWhatNextSuggestion` на трёх языках в [server/src/services/demoMentorService.js](../server/src/services/demoMentorService.js).
8. Добавьте тесты модели/границ/регистра в `client/src/simulations/simulations.test.js` и тест серверной верификации в `server/src/mentor.test.js`, затем прогоните `npm run build && npm test`.
