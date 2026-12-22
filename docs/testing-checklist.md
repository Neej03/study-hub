# Study Hub — Manual QA Testing Checklist

Use this checklist before pushing major changes or deploying to Vercel. Check off each item (`[x]`) as you test it.

---

## 1. Login & Authentication
- [ ] **Protected routes redirect when logged out:** Open `/dashboard`, `/subjects`, `/flashcards`, `/flashcards/review`, and `/ask` in an incognito window — every route redirects to `/login`.
- [ ] **Sign up validation:** Submitting empty email/password or a password under 6 characters shows a clear inline error.
- [ ] **Sign up succeeds:** Create a new account.
  - If email confirmation is **OFF**: lands directly on `/dashboard`.
  - If email confirmation is **ON**: shows “Check your email inbox”, and clicking the link goes through `/auth/confirm` to `/dashboard`.
- [ ] **Profile auto-created:** Check Supabase **Table Editor → `profiles`** — a row matching the new user exists with their `full_name`.
- [ ] **Wrong password:** Logging in with the wrong password shows a clear error (does not crash or expose stack traces).
- [ ] **Logged-in redirect:** While signed in, visiting `/` or `/login` redirects straight to `/dashboard`.
- [ ] **Log out:** Clicking **Log Out** (desktop sidebar & mobile menu) returns to `/`, and pressing the browser **Back** button or visiting `/dashboard` redirects to `/login`.
- [ ] **Session persists on refresh:** Reload `/dashboard` and `/subjects` — you stay logged in.

## 2. Security Rules (RLS & Secrets)
- [ ] **No secrets in Git:** Run `git status` and check `.env.local` is **not** staged or tracked.
- [ ] **No secrets in frontend bundle:** Open Chrome DevTools → **Sources / Search (`Ctrl+Shift+F`)** and search for `GEMINI_API_KEY` and `sb_secret` — zero matches.
- [ ] **Two-account isolation (User A vs User B):**
  - Create a subject, note, and flashcard as **User A**.
  - Log in as **User B** (incognito window). Confirm `/subjects`, `/flashcards`, `/dashboard`, and `/ask` show **none** of User A’s data.
  - Paste User A’s `/subjects/<id>` URL while logged in as User B — must show **Subject not found**.
- [ ] **Cross-user foreign key blocked:** Confirm RLS policies in `supabase/*.sql` check that `subject_id` and `note_id` belong to `(select auth.uid())`.
- [ ] **Vector search respects RLS:** Confirm `public.match_note_chunks` is defined with `SECURITY INVOKER` (never `SECURITY DEFINER`), and User B asking the exact question from User A’s note gets “couldn’t find anything relevant”.
- [ ] **Daily quota cannot be reset from browser:** In Supabase, confirm `public.ai_usage` has **only** a `SELECT` policy for `authenticated` (no `INSERT`, `UPDATE`, or `DELETE` policies).
- [ ] **Open redirect check:** Confirm `/auth/confirm?next=https://evil.com` ignores external URLs and falls back to `/dashboard`.

## 3. Forms & Validation
- [ ] **Subjects Create / Edit / Delete:**
  - Empty name is rejected; name > 60 chars is capped.
  - Editing name or color updates both `/subjects` and `/subjects/[id]`.
  - Deleting from `/subjects/[id]` redirects cleanly back to `/subjects` without flashing an error.
  - Invalid URL `/subjects/not-a-uuid` shows the friendly **Subject not found** page.
- [ ] **Flashcards Create / Edit / Delete:**
  - Empty front or back is rejected.
  - Creating with **No subject** or a specific subject works; filtering reflects changes immediately.
  - Delete confirmation modal cancels safely on **Cancel**, backdrop click, or `Escape`.
- [ ] **Review mode:** Clicking **Again** schedules `10m`; **Hard** / **Good** / **Easy** advance the card and persist the updated `next_review_at` after a page reload.
- [ ] **Quick add note (`/ask`):** Saves to `public.notes`, clears the form on success, and updates the indexed count.
- [ ] **No double-submit duplicates:** Rapidly double-clicking Submit on Subject, Flashcard, or Note forms keeps the button disabled while pending.

## 4. Mobile Layout (~375px width)
*(Chrome DevTools → Toggle Device Toolbar → iPhone SE / 375×667)*
- [ ] **No horizontal scrolling** on `/`, `/login`, `/dashboard`, `/subjects`, `/subjects/[id]`, `/flashcards`, `/flashcards/review`, and `/ask`.
- [ ] **Navigation:** Sidebar collapses into a sticky top bar with the hamburger menu button and compact dark-mode toggle. Menu closes after clicking a link.
- [ ] **Modals:** Subject & Flashcard dialogs sit cleanly at the bottom of the screen, scroll if tall, and stack **Cancel** / **Save** buttons full-width.
- [ ] **Charts:** Recharts bar charts on `/dashboard` resize neatly inside 375px with readable axis labels and tooltips.
- [ ] **Flashcard reviewer:** Flip card and 2×2 rating button grid (`Again` / `Hard` / `Good` / `Easy`) are easy to tap with a thumb.
- [ ] **Dark mode:** Toggle dark mode and inspect every screen — borders, muted text, badges, Recharts tooltips, and modals remain high-contrast and readable.

## 5. Slow Internet & Offline Resilience
*(Chrome DevTools → Network tab → Throttling: **Slow 3G**)*
- [ ] **Loading skeletons appear:** Navigating to `/dashboard`, `/subjects`, `/flashcards`, and `/ask` immediately shows pulse skeletons instead of a blank screen.
- [ ] **Pending states stay clear:** Buttons change label (`Creating...`, `Saving...`, `Deleting...`, `Thinking...`) and stay disabled until the server responds.
- [ ] **Error recovery:** Switch throttling to **Offline**, try creating a subject or asking a question — a clear inline error banner appears (no silent failure or white screen).
- [ ] **Reduced motion:** Enable **Emulate CSS prefers-reduced-motion: reduce** in DevTools → Rendering — page transitions, hover lifts, and confetti dots stop physical movement while staying usable.

## 6. AI Limits & Grounding (`/ask`)
- [ ] **Missing key warning:** If `GEMINI_API_KEY` is removed from `.env.local`, `/ask` displays the amber setup banner instead of crashing.
- [ ] **Grounded answer with citations:** Ask a question whose answer is inside a synced note — response cites `[Source 1]`, and the **Sources used** card shows the note title, `% match`, and snippet.
- [ ] **Refuses to hallucinate:** Ask a question completely unrelated to your notes (e.g. “What is the weather on Saturn?”) — replies that it could not find it in your notes.
- [ ] **Subject filter works:** Asking while filtered to Subject A does not pull chunks from Subject B.
- [ ] **Review before saving:** Generating flashcard or quiz drafts does **not** save anything until you click **Save selected**. Unchecking a draft or editing its text saves only your edited selection.
- [ ] **Per-user daily limit (`20/day`):**
  - Each **Ask**, **Generate Flashcards**, or **Generate Quiz** call increments **AI today: X/20** by 1.
  - At `20/20`, the next request returns a friendly “Daily AI limit reached (20/20)” error **without** calling Gemini.
  - Rapid double-clicking does not push usage past `20`.
