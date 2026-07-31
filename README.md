# SNBLD Dashboard

Employee management system with Telegram integration, voice input, and AI assistance.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Python 3.10, Flask, SQLAlchemy, SQLite |
| Frontend | Vanilla JS, Custom CSS |
| Hosting | Shared hosting, Passenger WSGI |
| Bot | Telegram Bot API |
| AI | DeepSeek API (voice parsing, text analysis) |
| Fonts | Nunito, Font Awesome |

## Features

### Schedule & Planning
- Weekly schedule with roles (cashier, purchase, arrival, revision)
- Full / 0.5 / Day Off modes
- Custom schedule builder via Telegram bot

### Revenue Tracking
- Daily revenue input with text and voice
- Per-seller breakdown
- VK group cross-posting
- Historical revenue statistics

### Purchases
- Daily purchase logging
- Voice input and AI parsing
- VK cross-posting

### Arrivals
- Daily arrival logging
- Photo attachment support
- Voice input and AI parsing

### Revisions
- Daily inventory revision
- Voice input with AI structuring
- Printable report generation
- Product table with quantity/weight

### Weather Widget
- Real-time weather display
- Hourly forecast for the day

### User Management
- Self-avatar upload
- Password management
- Role-based access
- Multiple sellers support

### Telegram Integration
- Webhook-based interaction
- Keyboard-driven navigation
- Schedule management through bot

## Project Structure

```
myapp/
├── app.py                 # Flask entry point
├── config.py              # Configuration
├── models.py              # Database models
├── passenger_wsgi.py      # Passenger WSGI config
├── requirements.txt       # Python dependencies
├── dashboard.py           # Dashboard route handlers
├── dashboard.css          # Dashboard styles
├── dashboard.js           # Dashboard frontend logic
├── routes/
│   ├── admin.py           # Admin panel
│   ├── auth.py            # Authentication
│   ├── dashboard.py       # Dashboard core
│   ├── keys.py            # License keys management
│   ├── payment.py         # Payment processing
│   ├── static_routes.py   # Static pages
│   ├── telegram.py        # Bot webhook
│   └── webapp.py          # WebApp endpoint
├── stone/                 # Stone Island module
│   ├── models.py          # StoneProduct model
│   ├── middleware.py       # Auth middleware
│   ├── routes_modules/     # API routes
│   └── services/           # Telegram bot
└── templates/
    ├── dashboard.html       # Main dashboard template
    ├── dashboard_v4.html    # V4 dashboard
    ├── dashboard_login.html # Login page
    └── ...
