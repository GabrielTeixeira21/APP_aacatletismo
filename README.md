# 🏃 AAC Athletics: Club Management Platform

Web app for the athletics section of **Associação Académica de Coimbra (AAC)**. It brings athletes, coaches and the club's board together in one place: training plans, competition calendar and entries, personal bests, and a community feed.

> **Status:** early prototype, built as a personal project. It is not in production use by the club.

## ✨ Features

| Area | What it does |
|---|---|
| **Accounts & roles** | Sign up and log in with a username. Four roles: Athlete, Coach, President and Admin, each with different permissions in the app. |
| **Training** | Coaches publish training plans per event group (sprints/hurdles, middle/long distance, jumps, throws) with warm-up, main set, cool-down and an optional attached file. Athletes filter by their group. |
| **Competitions** | Calendar of upcoming meets with date, time, venue, category and a link to the Portuguese Athletics Federation (FPA) page. |
| **Entries** | Athletes request to enter a competition and choose their events. Coaches accept, reject or edit each request, or add an athlete directly. |
| **Profile** | Photo, bio, event specialty, training group and a list of personal bests. Users can also change their password. |
| **Community** | Club feed with text, photo and video posts, plus a searchable list of every member's profile. |

## 🛠️ Tech Stack

- **Frontend:** React 19, TypeScript, Vite
- **Styling:** Tailwind CSS, lucide-react icons
- **Backend as a service:** Supabase (PostgreSQL database, authentication and file storage)

## 🗄️ Data Model (Supabase)

| Table | Contents |
|---|---|
| `profiles` | Name, username, role, specialty, training group, avatar, bio |
| `personal_bests` | Event and result for each athlete |
| `competitions` | Meets in the club calendar |
| `event_registrations` | Entry requests and their status (`PENDENTE`, `ACEITE`, `RECUSADO`) |
| `training_plans` | Training sessions per group |
| `community_posts` | Feed posts with optional media |

Uploaded files are stored in Supabase Storage buckets.

## 🚀 Getting Started

### Prerequisites
- Node.js 20+
- A Supabase project with the tables above

### Setup

```bash
git clone https://github.com/GabrielTeixeira21/APP_aacatletismo.git
cd APP_aacatletismo
npm install
```

Create a `.env` file in the project root:

```
VITE_SUPABASE_URL=your-project-url
VITE_SUPABASE_ANON_KEY=your-anon-key
```

Start the development server:

```bash
npm run dev
```

## 🔭 Roadmap
- Friend requests and following between members
- Comments and likes on posts
- Notifications when an entry is accepted or a new training plan is published
- Assign roles on the server (Supabase RLS policies) instead of at sign-up
- Split `App.tsx` into separate components and pages
