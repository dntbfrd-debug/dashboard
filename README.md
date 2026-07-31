<p align="center">
  <a href="#ru"><img src="https://img.shields.io/badge/RU-000000?style=flat-square&labelColor=000000&color=fd79a8"/></a>
  <a href="#en"><img src="https://img.shields.io/badge/EN-000000?style=flat-square&labelColor=000000&color=fd79a8"/></a>
</p>

<details open id="ru">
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

<details id="en">
<summary><b>🇬🇧 English</b></summary>

# SNBLD Dashboard

Employee management system with Telegram integration, voice input, and AI parsing.

## Features

- **Schedule** — weekly schedule with roles, Full/0.5/Day Off modes
- **Revenue** — daily input, per-seller breakdown, VK cross-posting, history
- **Purchases** — daily logging, voice input with AI parsing
- **Arrivals** — daily logging, photo attachment, voice input with AI parsing
- **Revisions** — daily inventory, voice input with AI structuring, printable reports
- **Weather** — real-time weather and hourly forecast
- **Management** — avatar, password change, role-based access
- **Telegram Integration** — webhook, keyboard navigation, schedule control via bot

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
