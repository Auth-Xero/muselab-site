# MuseLab website

The website of [MuseLab](https://muselab.app), the real-time collaboration plugin for
MuseScore: downloads, accounts, projects (members, permissions, versions) and the admin panel.

Next.js 16 (pages router), React 19, Tailwind CSS 4. Deployed by Vercel from `main`.

## Requirements

- Node.js 20.9 or newer (Next.js 16 needs it; `engines` in `package.json` says so for Vercel).
- npm. The repository has one lockfile, `package-lock.json`; Vercel picks the package manager
  from the lockfile, so please do not add a `yarn.lock` or `pnpm-lock.yaml` next to it
  (with two lockfiles the one Vercel uses drifts from the one you update).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Next.js dev server on http://localhost:3000 against the API in `NEXT_PUBLIC_API_BASE` (default in development: the mock API on http://localhost:4010/api, which has to be running) |
| `npm run dev:mock` | Starts the mock API **and** the dev server pointed at it. Use this for local work. |
| `npm run mock-api` | Only the mock API (http://localhost:4010/api) |
| `npm run lint` | ESLint (flat config in `eslint.config.mjs`, `eslint-config-next` incl. the React Compiler rules) |
| `npm run build` / `npm start` | Production build / serve it |

## Configuration

| Variable | Default | Used for |
|---|---|---|
| `NEXT_PUBLIC_API_BASE` | `https://api.muselab.app/api` for production builds (`next build`, i.e. every Vercel deployment); `http://localhost:4010/api` (the mock) for `next dev` | Base URL of the API (inlined at build time). Every request goes through `utils/api.js`. |
| `NEXT_PUBLIC_EMAILJS_SERVICE_ID`, `NEXT_PUBLIC_EMAILJS_TEMPLATE_ID`, `NEXT_PUBLIC_EMAILJS_PUBLIC_KEY` | none | The contact form (EmailJS). Without them the form says it is not set up. |

Put local values in `.env.local` (ignored by git). Never point local development at the
production API with real accounts; use the mock. A development build that is pointed at
production anyway warns about it in the browser console.

## Local development with the mock API

```bash
npm install
npm run dev:mock
```

Open http://localhost:3000. `scripts/mock-api.mjs` (plain Node, no dependencies) implements
every endpoint the site calls, including the admin/account contract (`docs/admin-api.md` in the
API repository), per-member project permissions and the project presence list
(`docs/project-permissions.md`), with the answers (status codes, error bodies, checks) of the
real API server. All data is made up and lives in memory: restarting resets it. The mock has no
live sessions: *Band Show* and *Jazz Combo* always show made-up users in "In the session now".

To try the site against the real API server instead, run the API's development server
(`scripts/dev-server.sh` in the API repository: http://127.0.0.1:8080, users `dev1`…`dev4`,
`devdel`, `devadmin`) and start the site with
`NEXT_PUBLIC_API_BASE=http://127.0.0.1:8080/api npm run dev`. Its verification and password
reset links are written to the API server's log.

Every mock account uses the password **`muselab-demo1`**:

| Account | Shows |
|---|---|
| `demo_admin` | Administrator: admin pages (stats, logs, release). Account deletion is refused because it is the only admin (`last_admin`). |
| `alice` | Owns *Band Show* (shared, so account deletion is blocked) and *Sketches* (solo, would be deleted with the account). Can manage members of *Band Show*. |
| `bob` | Editor in *Band Show*, owner of *String Quartet No. 1* (shared). |
| `carol` | Viewer (read only) in *Band Show*, owner of *Jazz Combo* (shared). |
| `dave` | Manager in *Band Show*; owns only a solo project, so his account can be deleted. |
| `erin` | Viewer in *String Quartet No. 1* and a custom member (view, chat, rename) in *Jazz Combo*; owns nothing. |
| `grace` | Collaborator in *Jazz Combo*. |
| `frank` | Not verified: login answers 403 and offers to resend the verification email. |

Sign-up, password reset and email verification links are printed to the mock's console instead
of being emailed. Environment variables of the mock: `MOCK_API_PORT` (4010),
`MOCK_LATENCY_MS` (120, to see loading states), `MOCK_TOKEN_TTL_SECONDS` (86400; set it low to
try session expiry), `MOCK_ACCOUNT_DELETION` (`404` or `401`: behave like an API server
without the account deletion endpoints, to see the account page before they are deployed),
`MOCK_PRESENCE` (`404` or `401`: the same for the project page's "In the session now" list, which
is then left out without logging anyone out),
`PORT` for the Next.js port in `dev:mock` (3000).

## How the code is organised

- `utils/api.js`: the only place that calls the API. One base URL, `Authorization` only when
  there is a token (never `Bearer null`), errors as `ApiError` with the server's text (handles
  `{message}`, `{error, message}`, `{error: "<code>"}` and plain-text bodies), and a refused
  token (401) logs out and opens the login page (`keepSessionOn401` turns that off for probes of
  endpoints older servers do not have, such as `GET /account/deletion`).
- `utils/session.js`: the logged-in user in `localStorage` (same keys as before, so existing
  logins survive) with a `useSession()` hook; `hooks/useRequireLogin.js` and
  `hooks/useAdminAuth.js` guard pages (the admin check asks the API for the roles).
- `hooks/useApi.js`: load-and-refresh for GET requests.
- `utils/permissions.js`: permission keys, presets (Viewer, Editor, Collaborator, Manager) and
  helpers; works with API servers that do not send permissions yet (owner = everything,
  other members = what they could do before).
- `components/`: layout, navigation, form fields, dialogs (native `<dialog>`), panels, and the
  pieces of the project page, account deletion, stats and the log viewer.

## Deploying

Vercel installs with npm (it finds `package-lock.json`) and runs `npm run build` for `main`. Set `NEXT_PUBLIC_API_BASE` in the
Vercel project only if the API is not at the default address. Linting is no longer part of
`next build` (Next.js 16 removed `next lint`); run `npm run lint` before pushing.

Note: `eslint-plugin-react`, `eslint-plugin-import` and `eslint-plugin-jsx-a11y` (pulled in by
`eslint-config-next`) still declare ESLint 9 as their peer, so npm prints "overriding peer
dependency" warnings with ESLint 10. They are harmless; `eslint-config-next` 16.4 supports
ESLint 10.
