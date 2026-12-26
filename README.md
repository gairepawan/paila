<p align="center">
  <img src="./public/paila-icon.svg" alt="Paila logo" width="84" />
</p>

<h1 align="center">Paila</h1>

<p align="center">
  <strong>पाइला</strong><br />
  <sub>YOUR PERSONAL LIFE COMPANION</sub>
</p>

<h3 align="center">Small steps. A meaningful life.</h3>
<p align="center">One life. One journey. One step at a time.</p>

<p align="center">
  <em>हरेक पाइला, नयाँ सम्भावना।</em><br />
  <em>Every step, a new possibility.</em>
</p>

---

## Live App

**[gairepawan.github.io/paila](https://gairepawan.github.io/paila/)**

Works on desktop and mobile, and can be installed directly to your **iPhone Home Screen** via Safari (**Share → Add to Home Screen**).

## About

**Paila** is a calm, personal life companion built to bring your daily steps, long-term goals, and reflections into one quiet, focused workspace. Try it right away in preview mode, or sign up with your own email and password for a completely blank, private workspace synced to the cloud—plus full JSON export/import backup anytime.

## Features & Modules

- **Today (Overview):** Daily command center with progress rings, quick water/workout/reflection actions, daily steps, active reminders, a 7-day momentum chart, and a collapsible **60-Second Daily Check-In**.
- **Personal Goals:** Track goals across Career, Health, Music, Learning, Finance, and Personal with inline milestones, auto-calculated progress, priorities, target dates, and one-tap linked reminders.
- **Daily Habits & Streaks:** Interactive 7-day habit grid with live current and best streak tracking.
- **Gym Tracker:** Log and edit workouts, splits, exercises, sets/reps/weight, personal records (PRs), and view weekly frequency charts.
- **Job Applications & Networking CRM:** Manage your application pipeline (Kanban board & table view) alongside networking contacts and one-tap follow-up reminders.
- **Music Lessons:** Track repertoire pieces, target BPM, lesson notes, practice sessions, and a built-in live **Practice Timer** that logs sessions directly.
- **Learning & Certifications:** Organize study tracks, syllabus checklists, exam target dates, and quick `+30m`/`+1h` study hours logging.
- **Health, Sleep & Hydration:** Daily check-in for water intake, sleep hours & quality, energy, mood, and steps with 7-day trend charts.
- **Personal Finance & Savings:** Track savings goals with quick deposits and a simple monthly income/expense ledger with category breakdown.
- **Reading & Books:** Manage Reading, Want to Read, and Finished shelves with page bumpers, ratings, notes, and takeaways.
- **Journal & Weekly Reflection:** Daily entries (gratitude, wins, tomorrow's one small step), structured weekly reviews, search/tags, and a live **Weekly Life Summary** recap card with copy and save actions.
- **Reminders:** Unified reminders with priority, auto-rolling recurrence, snooze (`+1 day`), Overdue/Today/Upcoming/Completed filters, per-reminder **SMS ON/OFF** toggles, and free push alerts via **ntfy.sh**.
- **Settings, Backup & Polish:** Light/Dark theme toggle, English/Nepali (`en`/`ne`) language toggle, Command Palette (`⌘K` / `Ctrl+K`), personal targets, mobile phone number setup, JSON export/import backup, and an iPhone Home Screen install guide.
- **Owner-Only Admin Portal:** Hidden workspace overview, usage chart, searchable accounts table, and dismissible announcement banner gated to the verified repository owner.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite 6** + **vite-plugin-pwa** (offline precaching & standalone mobile app)
- **Tailwind CSS v4**
- **Recharts** for progress & trend charts
- **Lucide Icons**
- **Firebase Auth** (Email & Password) + **Cloud Firestore** (isolated per-user cloud sync)
- **GitHub Pages** via GitHub Actions (`.github/workflows/deploy.yml`)

## Brand Identity

Reference card: [`docs/paila-brand-card.jpg`](./docs/paila-brand-card.jpg)

| Token | Color | Usage |
| --- | --- | --- |
| Deep Forest | `#2F5541` | Primary brand, icon mark, CTAs |
| Forest Charcoal | `#1E352B` | Headings & primary copy |
| Soft Sage | `#C5D99F` / `#DCE6C1` | Leaf accents, progress highlights |
| Muted Sage | `#5A7263` | Secondary labels & overlines |
| Warm Cream | `#F8F7F2` | Light canvas background |

## Getting Started

```bash
npm install
npm run dev
```

To build for production:

```bash
npm run build
npm run preview
```

Optional scheduled reminder notifier template (for Twilio SMS or ntfy cron delivery): [`scripts/reminder-notifier/README.md`](./scripts/reminder-notifier/README.md).

## License

Personal project.
