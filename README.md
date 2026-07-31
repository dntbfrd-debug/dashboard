<p align="center">
  <a href="#ru"><img src="https://img.shields.io/badge/RU-000000?style=flat-square&labelColor=000000&color=fd79a8"/></a>
  <a href="#en"><img src="https://img.shields.io/badge/EN-000000?style=flat-square&labelColor=000000&color=fd79a8"/></a>
</p>

<details open name="lang" id="ru">
<summary><b>🇷🇺 Русский</b></summary>

# SNBLD Dashboard

Система управления сотрудниками с Telegram-интеграцией, голосовым вводом и AI-разбором.

## Возможности

- **График** — недельное расписание с ролями (касса, закуп, приход, ревизия), режимы Full/0.5/Выходной
- **Выручка** — ежедневный ввод, разбивка по продавцам, кросспостинг в VK, история
- **Закуп** — ежедневный учёт, голосовой ввод с AI-разбором
- **Приход** — ежедневный учёт, фото, голосовой ввод с AI-разбором
- **Ревизия** — ежедневная инвентаризация, голосовой ввод с AI-структурированием, печатные отчёты
- **Погода** — текущая погода и почасовой прогноз на день
- **Управление** — аватар, смена пароля, ролевой доступ
- **Telegram-интеграция** — вебхук, клавиатурная навигация, управление графиком через бота

---

## Быстрый старт

```bash
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
flask run --port 5000
```

---

## Структура проекта

```
dashboard/
├── app.py                    # Flask entry point
├── config.py                 # Конфигурация (токены, ключи)
├── models.py                 # Модели БД (User, Schedule, Revenue, Purchase, Arrival, Revision)
├── passenger_wsgi.py         # Passenger WSGI конфиг
├── passenger_stone.py        # Passenger (Stone) конфиг
├── requirements.txt          # Python зависимости
├── dashboard.py              # Роуты дашборда (API + страницы)
├── dashboard.css             # Стили дашборда
├── dashboard.js              # Фронтенд-логика дашборда
├── dashboard.js.new          # Тестовые скрипты
├── utils.py                  # Утилиты (форматирование, помощники)
├── routes/
│   ├── __init__.py
│   ├── admin.py              # Админ-панель
│   ├── auth.py               # Аутентификация (сессии)
│   ├── dashboard.py          # Ядро дашборда (график, формы)
│   ├── keys.py               # Лицензионные ключи
│   ├── payment.py            # Платёжка (Platega)
│   ├── static_routes.py      # Статические страницы (лэндинг, privacy)
│   ├── telegram.py           # Вебхук Telegram-бота
│   └── webapp.py             # WebApp эндпоинт
├── templates/
│   ├── dashboard.html         # Основной шаблон дашборда
│   ├── dashboard_v4.html      # Версия 4 дашборда
│   ├── dashboard_login.html   # Страница входа
│   └── admin.html             # Админ-панель
├── static/
│   ├── dashboard.css          # Статические стили
│   └── dashboard.js           # Статические скрипты
├── downloads/                  # Файлы для скачивания (EXE, обновления)
└── logs/                       # Логи (snbld_logs_*.zip)
```

---

## Технологии

- **Python 3.10**
- **Flask** + SQLAlchemy + SQLite
- **Vanilla JS** + Custom CSS
- **Telegram Bot API**
- **DeepSeek API** (голосовой разбор)
- **Font Awesome 6** + Nunito

---

## Контакты

- **Telegram:** [@rtmnklvch](https://t.me/rtmnklvch)

</details>

<details name="lang" id="en">
<summary><b>🇬🇧 English</b></summary>

# SNBLD Dashboard

Employee management system with Telegram integration, voice input, and AI parsing.

## Features

- **Schedule** — weekly schedule with roles, Full/0.5/Day Off modes
- **Revenue** — daily input, per-seller breakdown, VK cross-posting, history
- **Purchases** — daily logging, voice input with AI parsing
- **Arrivals** — daily logging, photos, voice input with AI parsing
- **Revisions** — daily inventory, voice input with AI structuring, printable reports
- **Weather** — real-time weather and hourly forecast
- **Management** — avatar, password change, role-based access
- **Telegram Integration** — webhook, keyboard navigation, schedule control via bot

---

## Quick Start

```bash
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
flask run --port 5000
```

---

## Project Structure

```
dashboard/
├── app.py                    # Flask entry point
├── config.py                 # Configuration (tokens, keys)
├── models.py                 # DB models (User, Schedule, Revenue, Purchase, Arrival, Revision)
├── passenger_wsgi.py         # Passenger WSGI config
├── passenger_stone.py        # Passenger (Stone) config
├── requirements.txt          # Python dependencies
├── dashboard.py              # Dashboard routes (API + pages)
├── dashboard.css             # Dashboard styles
├── dashboard.js              # Dashboard frontend logic
├── utils.py                  # Utilities (formatting, helpers)
├── routes/
│   ├── __init__.py
│   ├── admin.py              # Admin panel
│   ├── auth.py               # Authentication (sessions)
│   ├── dashboard.py          # Dashboard core (schedule, forms)
│   ├── keys.py               # License keys
│   ├── payment.py            # Payment (Platega)
│   ├── static_routes.py      # Static pages (landing, privacy)
│   ├── telegram.py           # Telegram bot webhook
│   └── webapp.py             # WebApp endpoint
├── templates/
│   ├── dashboard.html         # Main dashboard template
│   ├── dashboard_v4.html      # Dashboard V4
│   ├── dashboard_login.html   # Login page
│   └── admin.html             # Admin panel
├── static/
│   ├── dashboard.css          # Static styles
│   └── dashboard.js           # Static scripts
├── downloads/                  # Downloadable files (EXE, updates)
└── logs/                       # Logs (snbld_logs_*.zip)
```

---

## Tech Stack

- **Python 3.10**
- **Flask** + SQLAlchemy + SQLite
- **Vanilla JS** + Custom CSS
- **Telegram Bot API**
- **DeepSeek API** (voice parsing)
- **Font Awesome 6** + Nunito

---

## Contact

- **Telegram:** [@rtmnklvch](https://t.me/rtmnklvch)

</details>