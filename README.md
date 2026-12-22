# Study Hub

A focused web app built for college students to keep subjects, notes, flashcards, quiz accuracy, and study progress in one place — with an AI assistant that answers **only** from your own notes.

## The Problem This App Solves

During a busy semester, study tools are scattered: lecture notes sit in one app, flashcards in another, assignments in a list, and progress nowhere at all. Students waste time switching tabs and struggle to answer two simple questions:

1. **What should I study next?**
2. **Which topics am I actually weak in?**

Study Hub brings coursework under **Subjects**, uses **spaced repetition** for flashcards, ranks **weak topics** with a transparent scoring rule, and lets you **Ask Your Notes** with citations and review-before-saving AI generators.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, `proxy.ts`, Cache Components) + React 19 + TypeScript
- **Styling & UI:** Tailwind CSS v4, shadcn/ui, `lucide-react`, Dark Mode
- **Database, Auth & Vector Search:** Supabase (`@supabase/ssr`, Postgres, Row Level Security, `pgvector`)
- **AI (server-only):** Gemini API (`gemini-embedding-001` at 768 dims + `gemini-3.8-flash`)
- **Charts & Animation:** Recharts v3, Motion (`motion/react` with `reducedMotion="user"`)
- **ML Learning Script:** Python (`pandas`, `numpy`, `scikit-learn`)
- **Hosting:** Vercel

---

## Features Built So Far

- [x] **Authentication & Route Protection** — Email/password Sign Up, Log In, Log Out, email confirmation handler (`/auth/confirm`), Next.js 16 `proxy.ts` redirects, and `getClaims()` verification on protected pages.
- [x] **Subjects** — Full create, view, edit, delete (`/subjects`) plus a Subject Detail page (`/subjects/[id]`) summarizing linked notes, tasks, and focus minutes.
- [x] **Flashcards (Spaced Repetition)** — Full CRUD (`/flashcards`), subject filtering, and a flip-and-rate study screen (`/flashcards/review`) using a simple SM-2 schedule (`Again` / `Hard` / `Good` / `Easy`).
- [x] **Ask My Notes (RAG)** — Splits notes into overlapping chunks, stores 768-dim embeddings in `pgvector`, answers **only** from matched chunks with source citations, enforces a hardcoded **20/day per-user limit**, and generates editable flashcard & quiz drafts to review before saving (`/ask`).
- [x] **Analytics Dashboard** — Weekly study hours & per-subject quiz accuracy (Recharts), weak-topic ranking with a clear 0–100 scoring rule, and animated progress rings (`/dashboard`).
- [x] **Motion & Dark Mode** — Subtle `200–300 ms` page transitions, card hover, list add/remove, progress rings, streak celebration, reduced-motion support, and persistent light/dark toggle.
- [x] **Python Weak-Topic Model (Sample Data)** — Standalone `scikit-learn` script comparing a majority-class baseline, Logistic Regression, and Random Forest on clearly labelled synthetic data (`ml/`).

### Planned Next
- [ ] Full Notes editor (`/notes`) & Tasks list (`/tasks`)
- [ ] Pomodoro Timer (`/timer`) saving to `study_sessions`
- [ ] Quizzes player (saving scores to `quiz_attempts`)
- [ ] PDF uploads to private Supabase Storage
- [ ] Calendar for deadlines

---

## Screenshots

> Add screenshots to `docs/screenshots/` using these filenames to render them automatically on GitHub.
> *(Tip: Chrome DevTools → `Ctrl+Shift+P` → **Capture screenshot** for crisp PNGs, including mobile at `375px` width.)*

| Dashboard (Light) | Dashboard (Dark) |
| :---: | :---: |
| ![Dashboard light mode](docs/screenshots/dashboard-light.png) | ![Dashboard dark mode](docs/screenshots/dashboard-dark.png) |

| Subjects & Flashcards | Ask My Notes (RAG) |
| :---: | :---: |
| ![Flashcards review](docs/screenshots/flashcards-review.png) | ![Ask My Notes](docs/screenshots/ask-notes.png) |

| Mobile View (~375px) |
| :---: |
| ![Mobile dashboard](docs/screenshots/mobile-view.png) |

---

## Local Setup

### 1. Prerequisites
- **Node.js 20.9+** and `npm`
- A free [Supabase](https://supabase.com) project
- A [Gemini API key](https://aistudio.google.com/apikey) *(only needed for `/ask`)*

### 2. Install dependencies
```bash
git clone https://github.com/<your-username>/study-hub.git
cd study-hub
npm install
```

### 3. Configure environment variables
Create `.env.local` in the project root (already ignored by `.gitignore`):

```env
NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
GEMINI_API_KEY=your-gemini-api-key
# Optional: override the default Gemini chat model (gemini-3.8-flash)
# GEMINI_MODEL=gemini-3.8-flash
```

> **Security:** Never add `NEXT_PUBLIC_` to `GEMINI_API_KEY` or put a Supabase `service_role` / `sb_secret_` key in frontend code.

### 4. Set up the Supabase database
Open **Supabase Dashboard → SQL Editor → New Query** and run these files **in order**:

1. `supabase/schema.sql` — `profiles`, `subjects`, `notes`, `tasks`, `study_sessions`, triggers, and RLS
2. `supabase/flashcards.sql` — `flashcards` with spaced repetition fields and RLS
3. `supabase/ask_notes.sql` — `pgvector`, `note_chunks`, `match_note_chunks` (`SECURITY INVOKER`), `ai_usage` + `consume_ai_quota()` (20/day), and `quiz_questions`
4. `supabase/quiz_attempts.sql` — `quiz_attempts` table and RLS

In **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**, add:
- `http://localhost:3000/**`
- `https://<your-vercel-domain>/**` (after deploying)

### 5. Run the app
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### 6. Optional: Run the Python weak-topic model
Uses **clearly labelled synthetic sample data** (`ml/sample_topic_metrics.csv`):

```powershell
cd ml
python -m venv .venv
.venv\Scripts\Activate.ps1    # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python predict_weak_topics.py
```

---

## Deploying to Vercel
1. Import the GitHub repository in [vercel.com/new](https://vercel.com/new).
2. Add the same environment variables from `.env.local` in **Project Settings → Environment Variables**.
3. Deploy — every push to `main` redeploys automatically.

---

## Security Highlights

- **Row Level Security (RLS)** enabled on every user table using `(select auth.uid()) = user_id`.
- **Cross-user FK checks** in `with check` policies prevent linking notes, tasks, flashcards, or quiz records to another student's subject or note.
- **`SECURITY INVOKER`** on `match_note_chunks` ensures vector search always respects RLS.
- **Atomic daily AI quota** in `consume_ai_quota()` with a hardcoded limit of `20/day` and no direct client writes to `ai_usage`.
- **Server-only AI calls** — `GEMINI_API_KEY` stays strictly inside Server Actions.

---

## Testing Checklist

See [docs/testing-checklist.md](docs/testing-checklist.md) for the manual QA checklist covering login, RLS security, forms, mobile layout, slow internet, and AI limits.
