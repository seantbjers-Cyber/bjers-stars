# Treehouse Stars (prototype)

A chores, routines and stars app for the family. It was called Bjers Stars until December 10, 2026; the repository, the web address, the `bs_` tables and the browser storage keys keep the old name so every paired device stays paired. This first version deliberately imitates
TaskMate's layout so we can see how a standard app in this space looks and behaves before
designing our own. See NOTICES.md.

## Screens
- Kitchen screen (`#wall`): TaskMate's wall-tablet kiosk. Who's there picker, optional PIN,
  big Done buttons, today ring, idle switch countdown, routine mode, rewards.
- Kids' tablets (`#kids-<childId>`): a Home Assistant style dashboard with a tab per child.
- Parents (`#parents`): parent dashboard, approvals, penalties, chore board, activity.
- Admin panel (`#panel-...`): TaskMate's sidebar panel for children, chores, rewards,
  family goal, bonuses, penalties, activity and setup.

## Data
- `src/data/store.jsx` holds all state and actions. It talks to an adapter:
  `adapters/supa.js` (the family web app), `adapters/db.js` (the Claude artifact's shared
  database) or `adapters/local.js` (this browser only, used for tests).
- Collections: `family` (settings, goal), `children`, `chores`, `rewards`, `penalties`, `log`.
- `log/<childId>.<YYYY-MM-DD>` holds one child's day as a map of entries. Entries are never
  deleted; status changes record approvals, rejections, withdrawals and undos, and balances
  are computed from them.
- Chores pay on approval (TaskMate's behavior). Reward requests set stars aside at once.

## Family web app
`npm run build:web` builds the version the tablets and phones use. It reads `.env.web`, which
holds public values only, and keeps everything in the Supabase project the household recipes
app already uses, in four tables named `bs_families`, `bs_devices`, `bs_docs` and
`bs_pairing`. The browser cannot read or write those tables. Row level security is on with
no policies and the table grants are revoked, so the only way in is a set of `bs_` database
functions, each of which checks a device key.

Each device pairs once with an eight character setup code and gets its own random key; the
database stores only a hash of it. The device then picks a role: the kitchen screen, one
child's tablet, or a grown-up device. Kitchen and child devices stay on their screen. The
grown-up screens on them open with the parent PIN set in Setup and lock again after three
minutes. Setup on a grown-up device lists every paired device, removes one, and makes new
setup codes.

Each device asks for changes every three seconds while its screen is on and every thirty
seconds while hidden. A change shows on screen at once and is sent in the background. There
is no offline queue yet: a change made without a connection is undone, and a banner says the
connection is down.

Vercel builds the `main` branch with `npm run build:web` (see `vercel.json`) and publishes
`dist/`.

## Inside the Treehouse command center
The Treehouse command center (https://bjers-treehouse.vercel.app, in the bjers-home repository) has a Stars tab that shows this app's parents' side in a frame, at `/?embed=treehouse`. There the app keeps no pairing of its own: it asks the command center for a key with a `stars:ready` message, accepts a `stars:key` message only from the command center's address (`VITE_TREEHOUSE_ORIGIN`, https://bjers-treehouse.vercel.app by default), keeps the key in memory, and offers only the Parents and Admin panel screens. The command center gets that key from `bh_stars_key`, which works it out from its own grown-up key and makes one Stars device per Treehouse grown-up device, so a grown-up paired with Treehouse needs no second pairing. Setup lists those devices as coming through Treehouse and does not remove them; removing the device in Treehouse's Setup closes Stars too. If the key stops working, the frame tells the command center with `stars:revoked`. `tests/embed.py` checks all of this, including that another site cannot hand the frame a key.

## Playground
`npm run build:sandbox` builds a practice copy whose data stays in the browser, for trying ideas without touching the family's data. Each copy can act as a device from its address: `?as=child&child=jordan`, `?as=kitchen`, or `?as=parent` (add `&start=panel` to open on the admin panel). Copies open side by side in one browser share their data and update each other. It starts from `src/data/sandbox-seed.local.json` when that file exists (a copy of the family's chores and rewards, kept out of git) and from the sample family in `scripts/seed.json` otherwise. The published playground page is `playground/index.html`, which puts five of these copies in device frames. To rebuild it, run `npm run build:sandbox`, copy `dist/index.html` to `playground/app.html`, and publish the two files together.

## Repository and deploys
This repository should be private. On Vercel's free plan, a push to a private repository only deploys when GitHub ties the commit to the account that owns the Vercel project, seantbjers-Cyber. Commits made here use that account's GitHub no-reply address, 231504461+seantbjers-Cyber@users.noreply.github.com, so they deploy whether the repository is public or private.

## Build and test
    npm install
    npx vite build                         # Claude artifact version
    npm run build:web                      # family web app
    node scripts/seed.mjs 2026-12-02 5     # sample family -> scripts/seed.json
    python3 tests/flows.py                 # artifact version, end to end, against dist/
    python3 tests/web.py                   # web app against a stand-in for the bs_ functions
    VITE_TREEHOUSE_ORIGIN=http://127.0.0.1:5181 npm run build:web && python3 tests/embed.py   # inside Treehouse
