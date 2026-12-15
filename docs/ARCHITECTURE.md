# Сквозная архитектура Virtual Science Lab

За детальными файлами и контрактами обращайтесь к [client/README.md](../client/README.md) и [server/README.md](../server/README.md). Ниже — общая архитектура слоёв, потоков данных и хранения.

---

## 1. Разделение границ системы (4 слоя)

1. **Simulation Engine (Browser, детерминированный слой)**
   Вычисляет физические величины и кривые по точным формулам, контролирует границы параметров (`BOUNDS`) и управляет анимацией стендов. Не обращается к LLM и не зависит от сети.
2. **Research & Report Layer (Browser, `localStorage`)**
   Управляет 6 фазами Guided Research, отбирает уникальные замеры в журнал и валидирует/формирует научные отчёты.
3. **Verification & Security Gateway (Express Backend)**
   Отсекает попытки подмены системного промпта и prompt injection, ограничивает трафик и заново пересчитывает физику всех 8 установок для текущего состояния и замеров.
4. **AI Learning Engine (OpenRouter / Gemini + Demo Fallback)**
   Работает исключительно по проверенному серверному контексту, применяет метод Сократа и при любых сбоях внешнего API бесшовно переключается на локальный сценарный движок.

```text
[UI Controls] ──► [Simulation Engine] ──► [Stage / Meters / Chart / Journal]
                         │
                         │ (параметры + замеры + Accept-Language: ru/en/kk)
                         ▼
[Express Gateway: Locale -> CORS -> RateLimit -> Validator -> PhysicsVerifier]
                         │
            ┌────────────┴────────────┐
            ▼                         ▼
   [OpenRouter / Gemini]      [Demo Mentor Engine]
      (при ошибке/таймауте ──────► fallback)
```

---

## 2. Архитектура хранения данных: Beta → Target (Phase 3)

| Аспект | Текущая Beta (`localStorage`) | Целевая архитектура ([BACKLOG.md](BACKLOG.md)) |
| --- | --- | --- |
| Идентификация | Анонимная, без входа и паролей | **Опциональная** регистрация/вход по **JWT** (гостевой режим сохраняется) |
| Язык интерфейса (`ru`/`en`/`kk`) | Ключ `vsl_locale` в `localStorage` | Поле `locale` в профиле пользователя (`users`) + синхронизация с UI |
| Черновики опытов | Ключ `vsl_research_<experimentId>` | Коллекция `research_sessions` в **MongoDB** + миграция из `localStorage` |
| Научные отчёты | Ключ `vsl_reports_v1` (до 40 записей) | Коллекция `reports` в **MongoDB** с привязкой к пользователю |
| Прогресс и аналитика | В рамках одного эксперимента | Коллекция `learning_progress` (**Модуль 6: Learning Progress**) |
| Верификация моделей | 8 физических моделей в `physicsVerifier.js` | Единый реестр верификаторов Physics Lab + Chemistry Lab |
