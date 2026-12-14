# Tarteeb

A personal life-management app: tasks, to-dos, habits, study tracking, a combined "Today" view, and automatic detection of class announcements forwarded from Telegram.

**Live app:** https://tarteeb-tau.vercel.app/
**API:** https://tarteeb-ffh5.onrender.com

---

## Table of Contents

1. [Features](#features)
2. [Tech Stack](#tech-stack)
3. [Project Structure](#project-structure)
4. [Getting Started (Local)](#getting-started-local)
5. [Environment Variables](#environment-variables)
6. [Database Schema](#database-schema)
7. [API Reference](#api-reference)
8. [Telegram Bot](#telegram-bot)
9. [Deployment](#deployment)
10. [Design Notes](#design-notes)
11. [Known Limitations](#known-limitations)
12. [Roadmap](#roadmap)
13. [Author](#author)

---

## Features

| Area | What it does |
|---|---|
| **Auth** | Sign up / log in with email and password. Passwords hashed with bcrypt, sessions via JWT. |
| **Today** | One focus screen: tasks due today or overdue, pending to-dos, habits not yet checked in, live clock. |
| **Dashboard** | Counters and an overview of tasks, to-dos, habits and study time. |
| **Tasks** | Title, priority (high / medium / low), due date, status. |
| **To-dos** | Quick checklist items with complete and delete. |
| **Habits** | Daily check-in with streak tracking. |
| **Study** | Subjects and timed study sessions. |
| **Announcements** | Messages forwarded to the Telegram bot are scanned for keywords (exam, deadline, etc.) and saved here. |
| **Per-user data** | Every record belongs to a user; every query is scoped by `user_id`. |

---

## Tech Stack

- **Frontend:** React 19, Vite, plain CSS (Fraunces, Inter, JetBrains Mono)
- **Backend:** Node.js, Express, `pg`, `bcrypt`, `jsonwebtoken`, `cors`, `dotenv`
- **Database:** PostgreSQL (local, and Render-hosted in production)
- **Bot:** `node-telegram-bot-api` (v2), webhook mode through Express
- **Hosting:** Vercel (frontend), Render (backend, bot, database)

---

## Project Structure

```
Tarteeb/
├── src/                 # React frontend
│   ├── App.jsx          # All views, auth gate, API calls
│   └── App.css          # Design system and layout
├── backend/             # Express API
│   ├── index.js
│   ├── package.json
│   └── .env             # not committed
├── bot/                 # Telegram webhook service
│   ├── index.js
│   ├── package.json
│   └── .env             # not committed
├── .env                 # frontend env, not committed
├── .gitignore
└── README.md
```

---

## Getting Started (Local)

### Prerequisites

- Node.js 18+
- PostgreSQL (pgAdmin is handy for running SQL)
- Git

### 1. Clone

```bash
git clone https://github.com/Hikma1/Tarteeb.git
cd Tarteeb
```

### 2. Create the database

Create a database named `mern_practice`, then run the SQL in [Database Schema](#database-schema).

### 3. Backend

```bash
cd backend
npm install
```

Create `backend/.env` (see [Environment Variables](#environment-variables)), then:

```bash
node index.js
```

The API runs on `http://localhost:3000`.

### 4. Frontend

From the repo root:

```bash
npm install
```

Create `.env` in the root:

```
VITE_API_URL=http://localhost:3000
```

```bash
npm run dev
```

Open `http://localhost:5173`. Restart the dev server any time you change `.env`, because Vite reads it at start-up.

---

## Environment Variables

**Frontend (`.env` in repo root)**

| Variable | Example | Notes |
|---|---|---|
| `VITE_API_URL` | `http://localhost:3000` | Baked in at build time. On Vercel, set it and redeploy. |

**Backend (`backend/.env`)**

| Variable | Example | Notes |
|---|---|---|
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/mern_practice` | SSL is enabled automatically when the URL contains `render.com`. |
| `JWT_SECRET` | a long random string | Use a strong value in production. |
| `PORT` | `3000` | Optional. Render sets it for you. |

**Bot (`bot/.env`)**

| Variable | Notes |
|---|---|
| `TELEGRAM_BOT_TOKEN` | From @BotFather. |
| `DATABASE_URL` | Same database as the backend. |
| `PORT` | Optional. Render sets it. |

> Never commit `.env` files. Make sure `.gitignore` includes `.env`, `backend/.env`, `bot/.env`, `backend/node_modules` and `bot/node_modules`.

---

## Database Schema

```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL
);

CREATE TABLE tasks (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  priority TEXT DEFAULT 'medium',
  due_date DATE,
  completed BOOLEAN DEFAULT false,
  user_id INTEGER REFERENCES users(id)
);

CREATE TABLE todos (
  id SERIAL PRIMARY KEY,
  text TEXT NOT NULL,
  completed BOOLEAN DEFAULT false,
  user_id INTEGER REFERENCES users(id)
);

CREATE TABLE habits (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  streak INTEGER DEFAULT 0,
  last_completed_date DATE,
  user_id INTEGER REFERENCES users(id)
);

CREATE TABLE subjects (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  user_id INTEGER REFERENCES users(id)
);

CREATE TABLE study_sessions (
  id SERIAL PRIMARY KEY,
  subject_id INTEGER REFERENCES subjects(id),
  minutes INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  user_id INTEGER REFERENCES users(id)
);

CREATE TABLE announcements (
  id SERIAL PRIMARY KEY,
  text TEXT NOT NULL,
  detected_keyword TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  user_id INTEGER REFERENCES users(id)
);
```

> Column names above should match your own tables. If yours differ slightly (for example `done` instead of `completed`), keep what you have and adjust this section.

---

## API Reference

All routes except signup and login require the header `Authorization: Bearer <token>`.

### Auth

| Method | Route | Description |
|---|---|---|
| POST | `/signup` | Create an account. Body: `{ email, password }` |
| POST | `/login` | Returns `{ token }`. Body: `{ email, password }` |

### Resources

| Method | Route | Description |
|---|---|---|
| GET / POST | `/tasks` | List or create tasks |
| PUT / DELETE | `/tasks/:id` | Update or delete a task |
| GET / POST | `/todos` | List or create to-dos |
| PUT / DELETE | `/todos/:id` | Update or delete a to-do |
| GET / POST | `/habits` | List or create habits |
| POST | `/habits/:id/checkin` | Check in and update the streak |
| DELETE | `/habits/:id` | Delete a habit |
| GET / POST | `/subjects` | List or create subjects |
| GET / POST | `/sessions` | List or log study sessions |
| GET | `/dashboard` | Aggregated counters |
| GET | `/announcements` | Announcements detected by the bot |

Every query includes `AND user_id = $n`, so a user only ever sees their own rows.

---

## Telegram Bot

Because the bot cannot be added to the class group (admin rights needed), announcements are **forwarded to the bot manually**.

**Flow**

1. Forward an announcement message to the bot in Telegram.
2. Telegram sends it to the bot's `POST /webhook` endpoint.
3. The bot checks the text for keywords: `exam`, `assignment`, `deadline`, `quiz`, `submission`, `due`, `project`.
4. If one matches, the message is saved to `announcements` with `detected_keyword` and your `user_id`.
5. It appears in the **Announcements** tab.

### Run locally

```bash
cd bot
npm install
node index.js
```

Webhooks need a public URL, so for local tests use a tunnel (such as ngrok) or test against the deployed service.

### Register the webhook

After the bot is deployed, open this in a browser (replace the placeholders):

```
https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook?url=https://<your-bot-service>.onrender.com/webhook
```

You should see `"ok": true`.

### Set your user

The bot saves messages under `MY_USER_ID` (a constant in `bot/index.js`). It must equal your `id` in the **production** `users` table, which can differ from your local one:

```sql
SELECT id, email FROM users;
```

---

## Deployment

| Part | Platform | Settings |
|---|---|---|
| Database | Render PostgreSQL | Use the **internal** URL for Render services and the **external** URL for pgAdmin. |
| Backend | Render Web Service | Root directory `backend`, build `npm install`, start `node index.js`. Env: `DATABASE_URL`, `JWT_SECRET`. |
| Bot | Render Web Service | Root directory `bot`, build `npm install`, start `node index.js`. Env: `TELEGRAM_BOT_TOKEN`, `DATABASE_URL`. |
| Frontend | Vercel | Env: `VITE_API_URL=https://tarteeb-ffh5.onrender.com`, then **redeploy**. |

Notes:

- Render's free web services sleep after inactivity, so the first request can take around 30-60 seconds.
- Render Background Workers have no free tier, which is why the bot runs in webhook mode as a Web Service.
- Pushing to GitHub triggers automatic redeploys on both Render and Vercel.

---

## Design Notes

- **Typography:** Fraunces for headings, Inter for body text, JetBrains Mono for numbers.
- **Palette:** warm paper background `#F7F4EE`, ink `#17140F`, terracotta accent `#B9541D`.
- **Tone:** editorial and calm, with no emoji and no stock "AI app" look.
- **Details:** a books illustration on the login screen (the idea of *tarteeb* as ordering things), a live clock, and a sidebar with the user chip at the bottom.

---

## Known Limitations

- The bot uses a hard-coded `MY_USER_ID`, so it serves one user only.
- Announcements must be forwarded manually.
- Keyword matching is simple substring matching and can produce false positives.
- Announcements are read-only (no delete or edit yet).
- Habit dates use UTC, so check-ins near midnight can land on the wrong day in other time zones.
- CORS is open and the JWT is stored in `localStorage`.
- No automated tests.

---

## Roadmap

- [ ] Link Telegram users to accounts (replace `MY_USER_ID`)
- [ ] Add the bot to the class group once an admin allows it
- [ ] Delete and edit announcements; style the Announcements tab
- [ ] Search and filtering across tasks and to-dos
- [ ] Profile page
- [ ] Mobile layout polish
- [ ] Time-zone-aware habit streaks
- [ ] Tests for API routes
- [ ] Later: explore Web3 integrations

---

## Author

**Hikma** — Computer Science student at AAU, learning full-stack development by building Tarteeb.
GitHub: [@Hikma1](https://github.com/Hikma1)
