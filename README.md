# SNBLD Dashboard

<p align="center">
  <a href="https://snbld.ru/dashboard"><img src="https://img.shields.io/badge/Website-000000?style=for-the-badge&logo=firefox&logoColor=fd79a8&labelColor=000000"/></a>
</p>

Система управления сотрудниками с Telegram-интеграцией, голосовым вводом и AI-разбором.

<details open>
<summary><b>🇷🇺 Русский</b></summary>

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
├── requirements.txt          # Python зависимости
├── dashboard.py              # Роуты дашборда (API + страницы)
├── dashboard.css             # Стили дашборда
├── dashboard.js              # Фронтенд-логика дашборда
├── utils.py                  # Утилиты
├── routes/
│   ├── admin.py              # Админ-панель
│   ├── auth.py               # Аутентификация
│   ├── dashboard.py          # Ядро дашборда
│   ├── keys.py               # Лицензионные ключи
│   ├── payment.py            # Платёжка
│   ├── static_routes.py      # Статические страницы
│   ├── telegram.py           # Вебхук Telegram-бота
│   └── webapp.py             # WebApp эндпоинт
├── templates/
│   ├── dashboard.html         # Основной шаблон
│   ├── dashboard_v4.html      # Версия 4
│   ├── dashboard_login.html   # Страница входа
│   └── admin.html             # Админ-панель
├── static/
│   ├── dashboard.css
│   └── dashboard.js
├── downloads/                  # Файлы для скачивания
└── logs/                       # Логи
```

---

## Технологии

- **Python 3.10** — **Flask** + SQLAlchemy + SQLite
- **Vanilla JS** + Custom CSS
- **Telegram Bot API**
- **DeepSeek API** (голосовой разбор)
- **Font Awesome 6** + Nunito

---

## Контакты

- **Telegram:** [@rtmnklvch](https://t.me/rtmnklvch)

</details>

<details>
<summary><b>🇬🇧 English</b></summary>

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

## Tech Stack

- **Python 3.10** — **Flask** + SQLAlchemy + SQLite
- **Vanilla JS** + Custom CSS
- **Telegram Bot API**
- **DeepSeek API** (voice parsing)
- **Font Awesome 6** + Nunito

---

## Contact

- **Telegram:** [@rtmnklvch](https://t.me/rtmnklvch)

</details>