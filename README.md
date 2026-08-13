# FA — Faro / One Ring portfolio dashboard

Live status dashboard for the One Ring portfolio, built as a real standalone
site (Vite + React frontend, Vercel serverless functions for backend). Ported
from an internal Claude Artifact (`FA.jsx`) whose live-refresh and timer-sync
features depended on the Claude Artifact runtime (`window.storage`, an
unauthenticated `fetch` to `api.anthropic.com`) and could not run outside it.

## What changed from the original Artifact

- **Timer cache**: `window.storage` → real `localStorage`.
- **Drive status refresh** and **timer-sync-to-Log**: the old Anthropic-API
  call (which needed no key only because the Artifact runtime intercepted
  it) is replaced by two Vercel functions (`/api/refresh-status`,
  `/api/log-time`) that talk to Google Drive **directly**, via a Google
  service account. No LLM in this path, no Anthropic billing — this was a
  hard constraint (no credit card, ever, for this project).
- One real scope change: the old refresh used AI to re-classify each
  project's status/verdict from its Log folder. The new `/api/refresh-status`
  is pure file I/O — it fetches the *raw* most-recent Log entry per project
  (title, date, a short text snippet) and shows it in the info panel, but
  does not auto-set status/verdict. Those stay founder/Faro-maintained in
  `src/projects.js`. Flagging this since it's a real behavior change, not
  just a technical swap.

## One-time setup (founder — needs your Google account, I can't do this part)

**1. Create a Google Cloud service account** (no billing/card required for
this — Drive API is free within normal usage):
- Go to console.cloud.google.com → create a new project (or use an existing
  one) → **IAM & Admin → Service Accounts → Create Service Account**.
- Name it something like `fa-drive-reader`.
- No project-level roles needed (permissions come from sharing the Drive
  folder directly, next step).
- Open the new service account → **Keys → Add Key → Create new key → JSON**.
  This downloads a `.json` file — treat it like a password, don't commit it
  anywhere.
- Enable the **Google Drive API** for the project: APIs & Services →
  Library → search "Google Drive API" → Enable.

**2. Share the Drive folder with the service account**
- Open the downloaded JSON key, find `"client_email"` — looks like
  `fa-drive-reader@your-project.iam.gserviceaccount.com`.
- In Google Drive, right-click **03_Projects** (the folder FA reads
  project Log folders from) → Share → paste that email → give it **Editor**
  access. Sharing this one parent folder covers everything under it (all
  project Log subfolders), since nothing needs to be shared individually.

**3. Add the key to Vercel as an environment variable**
- In the Vercel project settings → Environment Variables, add
  `GOOGLE_SERVICE_ACCOUNT_JSON` = the **entire contents** of the downloaded
  JSON file, pasted as one value (Vercel accepts multi-line values fine).
- Do this for Production (and Preview, if you want branch deploys to work
  too).

**4. Deploy**
- Push this repo to GitHub (already done — private repo).
- In Vercel: **Add New Project → Import** the GitHub repo. Vercel
  auto-detects Vite for the frontend and the `/api` folder as serverless
  functions — no extra config needed.
- After the env var is set and the first deploy finishes, open the live URL
  and test: click "Pull latest Log entries" (should show real data, not an
  error), and start/pause a project's timer (should show "reported to
  project's Log" — verify the file actually landed in that project's Log
  folder in Drive).

## Local development

```
npm install
npm run dev
```

`/api/*` functions won't run under plain `vite dev` — use `vercel dev`
(after `npm i -g vercel` and `vercel login`) to test them locally, or just
test against the deployed Vercel preview.

## Known gap carried over from the original design

Per Faro's Direct Instructions (Aug 12–13, 2026), a parallel visual track
(Studio Ghibli lighthouse exterior scene) is being rebuilt separately and is
not yet merged with this dashboard. Whether they combine into one app later
is still an open decision.
