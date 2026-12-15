# Frontend (`client/`) — Virtual Science Lab

Клиентское SPA-приложение на **React 18 + React Router 6 + Chart.js 4 + Vite 5** (чистый JavaScript ESM, CSS на дизайн-токенах).

---

## 1. Маршруты (`src/App.jsx`)

| Маршрут | Страница | Роль |
| --- | --- | --- |
| `/` | `LandingPage.jsx` | Презентация продукта и обзор цикла исследования |
| `/labs` | `LaboratoriesPage.jsx` | Каталог лабораторий (`Physics Lab`, `Chemistry Lab` — *Coming Soon*) |
| `/labs/physics` | `PhysicsLabPage.jsx` | 8 физических экспериментов по 5 научным направлениям |
| `/labs/physics/:experimentId` | `ExperimentWorkspacePage.jsx` | Рабочее пространство эксперимента (Guided / Free) |
| `/reports` | `ReportsPage.jsx` | Архив научных отчётов |
| `/reports/:reportId` | `ReportDetailPage.jsx` | Детальный отчёт, правка вывода, печать/PDF (`print.css`) |

---

## 2. Структура `client/src/`

```text
client/src/
├── main.jsx & App.jsx                  # Инициализация и SPA-роутинг внутри LocaleProvider и AppLayout
├── i18n/
│   ├── core.js                         # Чистое JS-ядро: getCurrentLocale, translate, getLocalizedExperiment
│   ├── LocaleContext.jsx & index.js    # Провайдер локали (vsl_locale) и хук useI18n()
│   ├── locales/{ru,en,kk}.js           # Словари переводов интерфейса, стендов и всех 8 экспериментов
│   └── i18n.test.js                    # Проверка паритета ключей, плейсхолдеров и регистра формул
├── simulations/
│   ├── index.js                        # Реестр EXPERIMENTS и computeExperimentState()
│   ├── utils.js                        # clamp, round, sanitizeNumber, degToRad, radToDeg
│   ├── components/ & hooks/            # StageShell, SvgPrimitives, useChargeFlowPhase, useSimulationTimer
│   ├── simulations.test.js             # Unit-тесты физики, кратности BOUNDS и регистра формул
│   └── <id>/{model.js,config.js,Stage.jsx}  # 8 модулей экспериментов
├── features/research/GuidedWorkflow.jsx # UI 6 этапов научного исследования
├── hooks/useResearchState.js           # Состояние цикла + localStorage (vsl_research_<id>)
├── utils/
│   ├── measurements.js                 # SIGNIFICANT_PARAM_KEYS, дедупликация, formatMeasurementCell
│   ├── measurements.test.js            # Unit-тесты дедупликации, отчётов, ПВО и i18n-форматирования
│   └── parameterFormatter.js           # Локализованные названия, символы и единицы параметров
├── services/
│   ├── mentorApi.js                    # HTTP-клиент /api/health, /api/mentor/* и offline-demo (Accept-Language)
│   └── reportStorage.js                # Хранение отчётов (vsl_reports_v1) и validateReportInput
├── components/                         # Header (RU/EN/KK), RangeSlider, MeterReadout, ScientificChart, MeasurementsTable, MentorPanel
├── pages/                              # 6 страниц приложения
└── styles/                             # tokens.css, base.css, components.css, layout.css, print.css
```

---

## 3. Ключевая клиентская логика

### Поток данных на странице эксперимента (`ExperimentWorkspacePage.jsx`)
1. Состояние параметров `params` инициализируется из `experiment.defaultParams` и меняется через `RangeSlider.jsx` или пресеты.
2. `computed = experiment.calculate(params)` пересчитывается синхронно в `useMemo`.
3. Одно и то же вычисленное состояние `computed` питает SVG/Canvas-стенд (`Stage.jsx`), цифровые приборы (`MeterReadout.jsx`) и график (`ScientificChart.jsx` на базе Chart.js без анимации при перетаскивании).

### Синхронизация контролов (`RangeSlider.jsx`)
- Оба поля (`<input type="range">` и `<input type="number">`) привязаны к общему числовому `value`.
- При ручном вводе в `draft` подтверждение по `Enter`/`onBlur` (`commitDraft`) принимает точку и запятую, зажимает в `[min, max]` и округляет по сетке `min + Math.round((clamped - min) / step) * step` с точностью `getStepPrecision(step)`.
- В `onChange` слайдера результат также нормализуется до `precision`, чтобы исключить дрейф IEEE-754 (например, для шага `0.1` в `11.2` и `22.4`).

### Измерения и защита от дубликатов (`utils/measurements.js`, `useResearchState.js`)
- При нажатии **«Зафиксировать замер»** `useResearchState` сверяет текущую запись с уже сохранёнными синхронно через `researchRef` и внутри функционального апдейтера `setResearch`.
- `buildMeasurementSignature(experimentId, parameters)` отбирает только физически значимые ключи из `SIGNIFICANT_PARAM_KEYS` (игнорируя UI-флаги вроде `chartMode` в `ohms-law`) и нормализует числа до `6` знаков после запятой (`11.2` ≡ `"11.20"`, но `11.2 !== 11.3`).
- `formatMeasurementCell(columnKey, value, locale = 'ru')` отображает `null`/`undefined` как `'—'`, `isTotalInternalReflection` как `'Да'`/`'Нет'` (`Yes`/`No`, `Иә`/`Жоқ`), `circuitType` как `'Параллельная'`/`'Последовательная'` (`Parallel`/`Series`, `Параллель`/`Тізбектей`).

### Научные отчёты (`services/reportStorage.js`)
- `saveReport` вызывает `validateReportInput` и выбрасывает локализованную ошибку, если `measurements.length < 1`. На шаге `06 Вывод` (`GuidedWorkflow.jsx`) кнопка генерации отчёта также блокируется при пустом журнале.
- Сохраняется до `40` последних отчётов в `localStorage`; чтение старых корректных отчётов обратно совместимо, а известные поля известных экспериментов переводятся динамически при просмотре.

### Локализация (`i18n/`)
- Переключатель `RU / EN / KK` в `Header.jsx` сохраняет выбор в `localStorage` (`vsl_locale`), обновляет `document.documentElement.lang` и `document.title` без префиксов в URL.
- `core.js` отделён от JSX, чтобы `node --test` импортировал `translate`, `getLocalizedExperiment` и словари без трансформации React.
- Canvas-стенды (`IdealGasStage`, `WaveInterferenceStage`) читают подписи из `labelsRef`, поэтому смена языка обновляет холст мгновенно без сброса частиц или времени `simTime`.

### Связь с AI Lab Mentor (`services/mentorApi.js`, `MentorPanel.jsx`)
- `requestMentor` удаляет `results` перед отправкой и передаёт `'Accept-Language': locale` в `/api/health` и `/api/mentor/*`.
- Ошибки валидации и лимитов (`400`, `413`, `429`) распознаются по HTTP-статусу и `errorCode` без привязки к тексту; при сетевой недоступности сервера включается локализованный `offline-demo`.
- В раскрываемой панели **«Контекст»** отображаются метаданные последнего ответа (`requestId`, `provider`, `aiMode`, `model`, `fallbackReason`, `errorType`, `durationMs`).

### Стили и типографика (`styles/`)
- Токены палитры и адаптивной шкалы шрифтов (`tokens.css`), табличная вёрстка и медиа-правила (`layout.css`), общие элементы (`components.css`), печатная форма (`print.css`).
- У `.badge` и `.chart-caption` отключён `text-transform: uppercase`, чтобы не искажался физический регистр формул и единиц.

---

## 4. Локальные команды и деплой на Vercel

```bash
npm --prefix client run dev     # Vite dev-сервер (прокси /api -> http://localhost:5000)
npm --prefix client run build   # Сборка в client/dist
npm --prefix client test        # 22 unit-теста (node --test)
```

При деплое на **Vercel**: `Root Directory = client`, `Build Command = npm run build`, `Output Directory = dist`, `VITE_API_URL = https://<ваш-backend>`. Конфигурация SPA-роутинга описана в [vercel.json](vercel.json).
