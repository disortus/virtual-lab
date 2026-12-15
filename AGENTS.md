# AGENTS.md — Инструкции и правила разработки Virtual Science Lab

Руководство для разработчиков и AI-агентов (Cursor, Antigravity, Codex, Claude Code и др.), которые развивают **Virtual Science Lab**. Здесь собраны архитектура всего проекта, технические инварианты и обязательный рабочий процесс.

---

## 1. Назначение проекта и базовый принцип

**Virtual Science Lab** — интерактивная исследовательская лаборатория (ITFest 2026, секция *Minds and Machines in Rethinking Learning*). Ученик работает с экспериментами в двух режимах: **Guided Research** (6 этапов: *Изучение → Гипотеза → Эксперимент → Наблюдение → Анализ → Вывод*) и **Free Exploration**.

**Главный архитектурный принцип:**
- **Simulation Engine полностью отделён от AI Learning Engine.**
- Вся физика вычисляется детерминированными формулами на клиенте (`client/src/simulations/*/model.js`) и независимо пересчитывается на сервере (`server/src/services/physicsVerifier.js`).
- **Запрещено** поручать LLM вычисление физических величин или доверять расчётам (`results`), присланным браузером.
- **Педагогика AI Lab Mentor:** метод Сократа (*«The AI should teach students HOW to think, not WHAT to think»*) — не более одного основного вопроса за ответ, без выдачи готового вывода за ученика.

---

## 2. Стек, хранение и границы изменений

| Слой | Стек |
| --- | --- |
| Frontend (`client/`) | React 18, React Router 6, Chart.js 4, Vite 5, JavaScript (ESM), CSS на токенах (`tokens.css`) |
| Backend (`server/`) | Node.js `>= 20`, Express 4, OpenRouter Chat Completions (`fetch`, резервная совместимость с `@google/genai`), `cors`, `dotenv`, `express-rate-limit` |
| Тестирование | Встроенный `node --test` (`22` клиентских + `14` серверных = `36` тестов) |
| Хранение (текущая Beta) | `localStorage` браузера (`vsl_locale`, `vsl_research_<experimentId>` и `vsl_reports_v1`) |
| Деплой | Frontend → Vercel (`client/vercel.json`), Backend → Render (`render.yaml`) |

**Не делать без отдельной задачи:**
- Не переводить проект на TypeScript и не добавлять UI-фреймворки (Tailwind, MUI и др.) или тяжёлые state-менеджеры.
- Не ломать модульную структуру симуляций (`simulations/<id>/`) и не переписывать рабочие подсистемы с нуля.
- Не добавлять заглушки вместо настоящих расчётных моделей в разделы *Coming Soon* (например, `Chemistry Lab`).

---

## 3. Устройство подсистем проекта

За детальными контрактами и списком файлов обращайтесь к [client/README.md](client/README.md), [server/README.md](server/README.md) и [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Общая картина проекта целиком:

1. **Simulation Engine (`client/src/simulations/`)** — 8 независимых физических модулей (`ohms-law`, `free-fall`, `projectile-motion`, `refraction`, `series-parallel`, `newtons-second-law`, `ideal-gas`, `wave-interference`), объединённых в `index.js`. Каждый модуль содержит чистую математику (`model.js`), описание и пресеты (`config.js`) и визуальный SVG/Canvas-стенд (`Stage.jsx`). Общие математические хелперы (`clamp`, `round`, `sanitizeNumber`, `degToRad`, `radToDeg`) лежат в `utils.js`.
2. **Рабочее пространство и UI-контролы (`client/src/pages/ExperimentWorkspacePage.jsx`, `client/src/components/`)** — связывает выбранный эксперимент с интерактивным стендом, цифровыми приборами (`MeterReadout.jsx`), графиками Chart.js (`ScientificChart.jsx`) и едиными контролами `RangeSlider.jsx` (синхронизированный `<input type="range">` + `<input type="number">`).
3. **Цикл исследования, измерения, отчёты и локализация (`client/src/features/research/`, `hooks/`, `services/`, `utils/`, `i18n/`)** — `useResearchState.js` и `GuidedWorkflow.jsx` управляют 6 фазами исследования; `measurements.js` отвечает за каноническую дедупликацию и форматирование ячеек таблиц; `reportStorage.js` и `parameterFormatter.js` сохраняют, валидируют и оформляют 6-раздельные отчёты (с поддержкой печати в PDF через `print.css`); `i18n/` обеспечивает мгновенное переключение `ru` / `en` / `kk` через `LocaleContext.jsx` и словари `locales/`.
4. **Backend API и AI Lab Mentor (`server/src/`)** — Express-конвейер: `localeMiddleware` (`Accept-Language` → `req.locale`, `Vary: Accept-Language`) → security headers → CORS (`CLIENT_URL`) → JSON limit (`32kb`) → rate limit (`35 req/min`) → `mentorValidator.js` → `physicsVerifier.js` → `aiMentorService.js` (OpenRouter / legacy Gemini) / `demoMentorService.js`. Системный промпт (`mentorSystemPrompt.js`) хранится только на сервере.
5. **Дизайн-система (`client/src/styles/`)** — стиль *Scientific Editorial / Blueprint*: фон `#F3F0E8`, бумага `#FFFFFF`, текст `#17212B`. Единый UI-акцент — `#315BE8` (кнопки, навигация, фокусы, контролы); `#EF8737` — только для физических явлений и предупреждений. Адаптивность проверяется на `1440×900` и `390×844` без горизонтального скролла (`scrollWidth <= innerWidth`).

---

## 4. Неприкосновенные правила (инварианты качества)

### 4.1 Физическая математика и точность ввода
- Все числовые входы в `model.js` пропускаются через `sanitizeNumber` и `round` — недопустимы `NaN`, `Infinity`, `-0` и деление на ноль.
- **Согласованность `BOUNDS`:** каждое значение в `defaultParams` и `presets[*].params` обязано попадать в `[min, max]` и быть кратным `min + k * step` из `*_BOUNDS`, чтобы ползунок `<input type="range">` и поле `<input type="number">` не расходились на дробных значениях (пример: шаг объёма в `ideal-gas` — `0.1`, чтобы сохранять `22.4` и `11.2`).
- `RangeSlider.jsx` работает от одного числового `value` и округляет ручной ввод относительно `min`. Дублировать физические расчёты в UI-компонентах запрещено.

### 4.2 Научная нотация и регистр символов
В физике регистр меняет смысл величин (`p` — давление, `P` — мощность; `g` — ускорение свободного падения, `G` — гравитационная постоянная; `v` — скорость, `V` — объём; `t` — время, `T` — температура/период; `m` — масса, `M` — молярная масса; `a` — ускорение, `A` — амплитуда; `м` — метр, `М` — мега).
- Запрещено применять `text-transform: uppercase` к формулам, величинам (`.badge`) и подписям графиков (`.chart-caption`, не `.eyebrow`).
- Для давления газа используется строчная `p` (`pV = nRT`, `p (кПа)`, `p (атм)`), для электрической мощности — прописная `P` (`P = U·I`, `P (Вт)`).

### 4.3 Данные измерений и отчётов
- Проверку дубликатов держите в логическом слое (`client/src/utils/measurements.js` + `useResearchState.js`), сравнивая `experimentId` и только значимые физические ключи (`SIGNIFICANT_PARAM_KEYS`), игнорируя UI-переключатели вроде `chartMode`. Числа нормализуются до 6 знаков после запятой без округления к целым.
- Физическое отсутствие величины (`null`/`undefined`, например `criticalAngle` при `n₁ ≤ n₂` или `refractedAngle` при ПВО) форматируется на уровне UI как `'—'`, а булевы флаги вроде `isTotalInternalReflection` — в отдельном столбце как `'Да'`/`'Нет'`.
- Нельзя допускать сохранение отчёта без измерений (`measurements.length < 1`) — проверка обязательна и в `reportStorage.js` (`validateReportInput`), и в `GuidedWorkflow.jsx`. Старые валидные отчёты в `localStorage` обязаны оставаться читаемыми.

### 4.4 Безопасность и надёжность AI Lab Mentor
- Системный промпт существует только на сервере; клиентские поля `systemInstruction` / `system_instruction` отклоняются с кодом `400`.
- Данные симуляции и ненадёжный ввод ученика разделяются XML-тегами (`<verified_simulation_data>`, `<recent_dialogue>`, `<untrusted_student_input>`), явные инъекции перехватывает `detectPromptInjection`.
- Вызовы внешней ИИ-модели (OpenRouter по умолчанию через `OPENROUTER_API_KEY` или Gemini при наличии `GEMINI_API_KEY`) используют явный таймаут (`AbortController` + `OPENROUTER_TIMEOUT_MS` / `GEMINI_TIMEOUT_MS`), классификатор ошибок (`classifyProviderError`), очистку секретов в логах (`sanitizeErrorMessage`) и автоматический переход на `demoMentorService.js` (включая сценарий `what_next`).

---

### 4.5 Локализация (`ru` / `en` / `kk`)
- Язык по умолчанию — `ru`; поддерживаемые коды `['ru', 'en', 'kk']` хранятся в `localStorage` (`vsl_locale`) без префиксов в URL и передаются на сервер в заголовке `Accept-Language`.
- Словари `client/src/i18n/locales/en.js` и `kk.js` обязаны иметь 100% паритет ключей, непустых строк и `{{плейсхолдеров}}` с `ru.js` (проверяется тестом `client/src/i18n/i18n.test.js`).
- `client/src/i18n/core.js` и словари обязаны оставаться чистым JS без импортов JSX/React, чтобы запускаться напрямую через `node --test`.
- Переключение языка на странице эксперимента не должно сбрасывать текущие `params`, замеры, историю чата или анимацию Canvas (`IdealGasStage`, `WaveInterferenceStage`).
- Инвариант научного регистра (`§4.2`) соблюдается во всех трёх языках.

---

## 5. Расширение проекта и дорожная карта

- **Добавление нового эксперимента (`<id>`):** пошаговый шаблон см. в [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). Краткий чек-лист 8 точек:
  1. `client/src/simulations/<id>/model.js`
  2. `client/src/simulations/<id>/config.js` + переводы в `client/src/i18n/locales/{ru,en,kk}.js`
  3. `client/src/simulations/<id>/Stage.jsx`
  4. `client/src/simulations/index.js`
  5. `client/src/utils/measurements.js` + `parameterFormatter.js`
  6. `client/src/pages/ExperimentWorkspacePage.jsx`
  7. `server/src/services/physicsVerifier.js` + `demoMentorService.js` (с поддержкой `ru`/`en`/`kk`)
  8. `client/src/simulations/simulations.test.js`, `client/src/i18n/i18n.test.js` и `server/src/mentor.test.js`
- **Развитие по бэклогу ([docs/BACKLOG.md](docs/BACKLOG.md)):**
  - Новые разделы (включая **Chemistry Lab**) строятся строго как детерминированные модели с серверной проверкой.
  - Появление **MongoDB + JWT** и **Модуля 6 (Learning Progress)** **обязано сохранять гостевой режим без обязательной регистрации** (`localStorage` как бесшовный вход в лабораторию).

---

## 6. Обязательный рабочий процесс, проверка и Git-дисциплина

### 6.1 Проверки перед завершением любой задачи
Обе команды должны завершаться с кодом `0`:
```bash
npm run build   # Production-сборка client/dist (Vite)
npm test        # 22 клиентских + 14 серверных тестов
```
При изменениях в UI дополнительно проверяйте приложение в живом браузере на Desktop (`1440×900`) и Mobile (`390×844`) — без ошибок в консоли и горизонтальной прокрутки.

### 6.2 Обязательный коммит и безопасность Git
1. **После успешного выполнения и проверки задачи разработчик или AI-агент обязан сам закоммитить свои изменения в Git** логичными атомарными коммитами (и выполнить `git push` в удалённую ветку, если проект синхронизируется с remote), не оставляя готовые правки «висеть» в working tree — за исключением случаев, когда пользователь явно попросил не коммитить.
2. **Правило секретов:** **никогда не индексируйте и не коммитьте** `.env`, `server/.env`, реальные ключи в `.env.example`, а также папку `.unity/`.
3. Всегда проверяйте `git status -s` перед коммитом и добавляйте файлы явными путями (`git add <file1> <file2> ...`), а не `git add .` или `git add -A`.
