# Virtual Science Lab

> **Don't just learn science. Discover it.**

**Virtual Science Lab** — интерактивная исследовательская платформа по естественным наукам для секции *Minds and Machines in Rethinking Learning* (**ITFest 2026**). Ученик выдвигает гипотезу, ставит опыты на детерминированных симуляциях (8 экспериментов по 5 разделам физики), собирает замеры, строит графики и обсуждает закономерности с **AI Lab Mentor** по методу Сократа. Интерфейс, графики, отчёты и ответы наставника поддерживают **три языка (`RU / EN / KK`)**.

---

## Быстрый старт

Требования: **Node.js >= 20**, **npm >= 10**.

```bash
npm run install:all
npm run dev:server   # Backend API на http://localhost:5000 (без OPENROUTER_API_KEY / GEMINI_API_KEY работает в Demo Mode)
npm run dev:client   # Frontend SPA на http://localhost:5173
```

Сборка и тесты:
```bash
npm run build        # Production-сборка client/dist
npm test             # 22 unit-теста клиента + 14 тестов API/безопасности сервера
```

---

## Деплой

- **Backend (Render):** конфигурация в [render.yaml](render.yaml) (`Root Directory = server`, `Health = /api/health`). Переменные: `OPENROUTER_API_KEY` (опционально), `OPENROUTER_MODEL=openrouter/free`, `OPENROUTER_TIMEOUT_MS=20000`, `CLIENT_URL`.
- **Frontend (Vercel):** `Root Directory = client` (SPA fallback в [client/vercel.json](client/vercel.json)), переменная `VITE_API_URL`.

---

## Навигация по документации (у каждого файла своя роль)

| Документ | Для кого и зачем |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Правила разработки, инварианты качества и Git-дисциплина для тимейтов и AI-агентов |
| [client/README.md](client/README.md) | Внутреннее устройство Frontend: маршруты SPA, симуляции, цикл исследования, отчёты |
| [server/README.md](server/README.md) | Логика Backend, контракты REST API, серверный пересчёт физики, диагностика OpenRouter / Gemini |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Сквозная архитектура данных и границы подсистем |
| [docs/AI_BEHAVIOR.md](docs/AI_BEHAVIOR.md) | Педагогика метода Сократа, модель угроз и защита от prompt injection |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Онбординг разработчика, настройка окружения и гайд добавления эксперимента |
| [docs/BACKLOG.md](docs/BACKLOG.md) | Реализованные модули (Аналитика и Отчёты) и дорожная карта (Chemistry Lab, MongoDB/JWT, Learning Progress) |
| [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) | Поминутный сценарий живой демонстрации на жюри |
| [docs/team/README.md](docs/team/README.md) | Пакет документации для нетехнических участников команды и подготовки к защите |
