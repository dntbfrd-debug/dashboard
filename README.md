<p align="center">
  <a href="#ru"><img src="https://img.shields.io/badge/RU-000000?style=flat-square&labelColor=000000&color=fd79a8"/></a>
  <a href="#en"><img src="https://img.shields.io/badge/EN-000000?style=flat-square&labelColor=000000&color=fd79a8"/></a>
</p>

<details open id="ru">
<summary><b>🇷🇺 Русский</b></summary>

# SNBLD Dashboard

Система управления сотрудниками с Telegram-интеграцией, голосовым вводом и AI-разбором.

## Возможности

- **График** — недельное расписание с ролями, режимы Full/0.5/Выходной
- **Выручка** — ежедневный ввод, разбивка по продавцам, кросспостинг в VK
- **Закуп / Приход / Ревизия** — ежедневный учёт, голосовой ввод с AI-разбором
- **Погода** — текущая погода и почасовой прогноз
- **Управление** — аватар, смена пароля, ролевой доступ
- **Telegram-интеграция** — вебхук, клавиатурная навигация, управление графиком через бота

---

## Структура проекта

```
dashboard/
├── app.py                    # Flask entry point
├── config.py                 # Configuration
├── models.py                 # Database models
├── passenger_wsgi.py         # Passenger WSGI config
├── requirements.txt          # Python dependencies
├── dashboard.py              # Dashboard route handlers
├── dashboard.css             # Dashboard styles
├── dashboard.js              # Dashboard frontend logic
├── routes/
│   ├── admin.py              # Admin panel
│   ├── auth.py               # Authentication
│   ├── dashboard.py          # Dashboard core
│   ├── keys.py               # License keys management
│   ├── payment.py            # Payment processing
│   ├── static_routes.py      # Static pages
│   ├── telegram.py           # Bot webhook
│   └── webapp.py             # WebApp endpoint
├── stone/                    # Stone Island module
│   ├── models.py             # StoneProduct model
│   ├── middleware.py          # Auth middleware
│   ├── routes_modules/        # API routes (CRUD, stats, AI, media)
│   └── services/              # Telegram bot service
├── templates/
│   ├── dashboard.html         # Main dashboard template
│   ├── dashboard_v4.html      # V4 dashboard
│   ├── dashboard_login.html   # Login page
│   └── stone_catalog.html     # Stone Island catalog
└── utils.py                   # Helpers
```

---

## Технологии

- **Python 3.10** — **Flask** + SQLAlchemy + SQLite — **Vanilla JS** + Custom CSS
- **Telegram Bot API** — **DeepSeek API** — **Font Awesome 6** + Nunito

---

## Контакты

- **Telegram:** [@rtmnklvch](https://t.me/rtmnklvch)

</details>

<details id="en">
<summary><b>🇬🇧 English</b></summary>

# SNBLD Dashboard

Employee management system with Telegram integration, voice input, and AI parsing.

## Features

- **Schedule** — weekly schedule with roles, Full/0.5/Day Off modes
- **Revenue** — daily input, per-seller breakdown, VK cross-posting
- **Purchases / Arrivals / Revisions** — daily logging, voice input with AI parsing
- **Weather** — real-time weather and hourly forecast
- **Management** — avatar, password change, role-based access
- **Telegram Integration** — webhook, keyboard navigation, schedule control via bot

---

## Project Structure

```
dashboard/
├── app.py                    # Flask entry point
├── config.py                 # Configuration
├── models.py                 # Database models
├── passenger_wsgi.py         # Passenger WSGI config
├── requirements.txt          # Python dependencies
├── dashboard.py              # Dashboard route handlers
├── dashboard.css             # Dashboard styles
├── dashboard.js              # Dashboard frontend logic
├── routes/
│   ├── admin.py              # Admin panel
│   ├── auth.py               # Authentication
│   ├── dashboard.py          # Dashboard core
│   ├── keys.py               # License keys management
│   ├── payment.py            # Payment processing
│   ├── static_routes.py      # Static pages
│   ├── telegram.py           # Bot webhook
│   └── webapp.py             # WebApp endpoint
├── stone/                    # Stone Island module
│   ├── models.py             # StoneProduct model
│   ├── middleware.py          # Auth middleware
│   ├── routes_modules/        # API routes (CRUD, stats, AI, media)
│   └── services/              # Telegram bot service
├── templates/
│   ├── dashboard.html         # Main dashboard template
│   ├── dashboard_v4.html      # V4 dashboard
│   ├── dashboard_login.html   # Login page
│   └── stone_catalog.html     # Stone Island catalog
└── utils.py                   # Helpers
```

---

## Tech Stack

- **Python 3.10** — **Flask** + SQLAlchemy + SQLite — **Vanilla JS** + Custom CSS
- **Telegram Bot API** — **DeepSeek API** — **Font Awesome 6** + Nunito

---

## Contact

- **Telegram:** [@rtmnklvch](https://t.me/rtmnklvch)

</details>