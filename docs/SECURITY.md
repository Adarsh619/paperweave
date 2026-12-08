# Authentication & security

Reviewed 7 Dec 2026. Item-by-item status is tracked in the owner's Notion databases "Security Checklist" and "AI Legal Checklist".

## Authentication

**PaperWeave has no user accounts or sign-in, by the owner's decision (Dec 2026).** Reasons: friction for visitors, a user database to secure, and overlap with the owner's Groundwork project. Revisit only if visitors ask for history across devices.

Consequences:
- No passwords, sessions, email confirmation or captchas to manage.
- Recent questions are stored only in the visitor's browser (`lib/recent.ts`, localStorage) with a Clear button. They never reach the server.
- Follow-ups send the last 3 turns from the browser; the server keeps no sessions.
- Abuse is limited by the per-visitor rate limit instead of logins.

If accounts are ever added: email confirmation, leaked-password checks, a minimum length, captcha on sign-up, session expiry, and an OAuth consent screen for Google sign-in.

## Application security

| Control | How |
|---|---|
| Rate limit | 15 new questions/hour per visitor (`ratelimit.py`), keyed by Cloudflare's `CF-Connecting-IP`, else the last `X-Forwarded-For` entry (the first is spoofable). Cached answers are free. IPs are kept in memory only and forgotten after the hour |
| Input limits | question 3–500 chars, history <= 3 turns, answers <= 6,000 chars; arXiv IDs must match `^\d{4}\.\d{4,5}$` |
| CORS | only origins in `CORS_ORIGINS` (the Vercel site); GET and POST only |
| Read-only data access | every Neo4j query runs in a READ transaction with a 10 s timeout; LLM-written Cypher must pass `cypher_guard` (one read query, no writes/procedures, LIMIT enforced); the app never writes to Qdrant |
| Prompt injection | the LLM only fills a JSON plan; code picks the tools; no tool has side effects; citations are checked against the evidence |
| Security headers | `frontend/next.config.ts`: `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`; HTTPS + HSTS from Vercel |
| Redirects | only internal paths; no redirect target is read from the URL |
| Uploads | none |

## Secrets

| Key | Lives in |
|---|---|
| `GROQ_API_KEY`, `GOOGLE_API_KEY` | Render env vars (`paperweave-api`) and the git-ignored `.env.production` |
| `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD` | same |
| `QDRANT_URL`, `QDRANT_API_KEY` | same |
| `BACKEND_URL` (not secret) | GitHub repository variable |
| `NEXT_PUBLIC_API_URL` (not secret) | Vercel |

Rules: never print or commit secrets; never prefix one with `NEXT_PUBLIC_`; `.env`, `.env.*` and `backend/.cache/` are git-ignored. GitHub secret scanning and push protection are on. The Gemini key can't be restricted (it's hidden in AI Studio's default project); risk is low because it's server-only and the project has no billing. If a key leaks: create a new one, update Render and `.env.production`, stop using the old one.

## Repository and supply chain

- `main` is protected by the `protect-main` ruleset (no force push, no deletion).
- Dependabot alerts and security updates are on; fix new alerts promptly (`npm audit fix` with npm 10 for the frontend).
- Workflows run with `permissions: contents: read`.

## Accounts

2FA is on for Google, GitHub, Vercel, Qdrant Cloud and UptimeRobot; Render, Groq and Neo4j Aura sign in with Google. No billing is linked anywhere, so a leaked key or traffic spike can't cost money. Keep Google projects without billing so Gemini stays on the free tier.

## Privacy and AI disclosure

- `/privacy` (privacy notice + terms) lists what is sent where, retention, no advice, and 18+.
- The ask box, every answer and the footer say answers are AI-generated (EU AI Act Article 50 transparency).
- Questions go to Groq and, as a backup, Gemini's free tier, where Google may use prompts to improve its products. This is disclosed.
- Answers are cached 7 days without visitor data. Error logs record the error, never the question text.
- **Ask the owner before changing any legal or privacy wording.**

## Data breach procedure

Use this for any suspected incident: a leaked key, a compromised account, unexpected usage, or data showing up where it shouldn't. Work through the steps in order and write down times as you go.

**What could be exposed.** PaperWeave stores very little: no accounts or passwords; visitor IPs in memory for one hour; cached answers (7 days, no visitor data); questions sent to Groq and Google. The realistic incidents are a leaked API or database key, or a compromised service account.

### 1. Contain (first hour)

| If this happened | Do this |
|---|---|
| A key leaked (GitHub alert, pasted somewhere, seen in logs) | Create a new key at the provider, put it in Render (`paperweave-api` -> Environment) and `.env.production`, then delete or revoke the old key. For Groq: console.groq.com -> API Keys. For Gemini: the current key isn't listed anywhere, so it can't be deleted on its own; create a new project and a new restricted key in Cloud console, switch Render to it, then shut down "Default Gemini Project" (IAM & Admin -> Settings -> Shut down), which disables the old key. For AuraDB/Qdrant: rotate the password/API key in their consoles |
| An account was taken over | Reset the password, check 2FA is still on, sign out all sessions, remove unknown devices, API keys, deploy hooks, collaborators or SSH keys. Then rotate every key that account could see |
| Unexpected usage or cost alerts | Rotate the affected key; check the provider's usage page for when it started |
| The repo was changed by someone else | Check commits and the `protect-main` ruleset; revert bad commits; rotate any key the attacker could have read |
| The live site serves something it shouldn't | Redeploy the last good commit on Vercel/Render, or suspend the Render service while investigating |

### 2. Assess (same day)

- What was accessed, from when to when? Check Render logs and events, GitHub audit log and security alerts, and provider usage pages.
- **Was personal data involved?** Only IP addresses (in memory, gone after an hour or a restart) and question text (sent to Groq/Google, not stored by PaperWeave) could be. A leaked API key alone exposes quota, not visitors' data.
- Was the database content changed? The app is read-only; if needed, rebuild from `data/` with `pipeline/rebuild.py --fresh`.

### 3. Notify (only if needed)

- If personal data was exposed and it is likely to put people at risk, GDPR asks the controller to notify the relevant data protection authority **within 72 hours** of becoming aware, and to tell affected people if the risk is high. India's DPDP Act has its own breach-reporting rules. Get legal advice before notifying.
- Tell the affected provider if their service was misused (e.g. Groq or Google support).
- With no accounts or emails, affected visitors can only be told through a notice on the site; ask the owner before posting one.

### 4. Fix and verify

- Close the cause (e.g. remove a secret from a file, tighten a setting, update a dependency).
- Check `/health`, a test question and CI after any redeploy.

### 5. Record

Write a short note in the Notion progress page: what happened, when it was found, what was exposed, what was done, whether anyone was notified, and what changes to stop it happening again. Keep it even if nothing was exposed.
