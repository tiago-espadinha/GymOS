# GymOS

A phone-first gym tracker for logging a set and running a rest timer in a few taps, one-handed, between sets. No account, no server: your training data stays in the browser and moves in and out as CSV.

## Screenshots

On a phone:

| Plans | Log | Rest timer | Stats |
| --- | --- | --- | --- |
| ![Plans list with Push, Pull and Legs, each with a Start button](docs/images/plans.png) | ![Log home with the Push plan ready to start and recent sessions below](docs/images/log-home.png) | ![Rest timer counting down from one minute, with the next bench press set below](docs/images/rest.png) | ![Bench press progress chart with last and best figures, a dot per session and personal records ringed](docs/images/progress.png) |

On a desktop, the tabs move to a top bar and each screen splits into a list and a detail pane:

| Plans | Log |
| --- | --- |
| ![Desktop plans screen: the plan list on the left, the Push plan with Start and its three exercises on the right](docs/images/plans-desktop.png) | ![Desktop log home: the Push session card with Start on the left, recent sessions on the right](docs/images/log-home-desktop.png) |
| **Rest timer** | **Stats** |
| ![Desktop rest timer: the countdown fills the left half while the bench press weight and reps steppers sit on the right](docs/images/rest-desktop.png) | ![Desktop Stats: the exercise list on the left, the bench press chart with last and best figures on the right](docs/images/progress-desktop.png) |

## Features

- **Training plans**: create plans of strength, calisthenics and cardio exercises each with a muscle group and how it is tracked (reps, optional weight, time, optional distance); open a plan's overview to see its exercises in order; edit a plan, with renamed exercises renamed in its past sessions too; archive, restore and delete them.
- **Session logging**: start a plan, log weight and reps with large steppers, or time a hold or a cardio effort with optional distance. Edit or delete a logged set, back-date a session, and delete a saved one or correct it: its sets become typeable rows to change, add and remove, with no timers.
- **Rest and hold timers**: a rest starts when a set is logged and fills its timer block as it runs, its top edge a moving wave (flat with reduced motion). While a timer runs, steps that grow with its length or a typed time change its target, and End rest or Pause sits under it. Settings holds the default rest per exercise category, whether a rest follows a hold, and the sound and vibration cue given at the target (no vibration switch where the browser cannot vibrate). The sound is one of four synthesized in the browser and can repeat for up to 30 seconds until you tap. Timers survive switching exercises and reloading the page.
- **Finish screen**: totals for the session, notes, then save. A newly saved session is first in Recent on the Log home.
- **Session history**: Recent on the Log home shows the six newest sessions; Show more reaches older ones ten at a time, and a filter button picks one plan to narrow the list to, archived or deleted plans included.
- **Stats**: per-exercise chart of average, peak, total or estimated one-rep max (e1RM), over the last 5 or 10 sessions, 1 or 3 months, or all time, with last and best figures, a dot for every session and personal records ringed; an info button says what each metric measures.
- **CSV import and export**: export everything to one file, in the units you chose; import a file, review what was found, then add it to your data or replace your data. A file that can't be read changes nothing. Delete all data clears plans and sessions after a confirmation and keeps your preferences.
- **kg or lb, km or mi**: pick units in Settings and every screen, figure and export follows; the stored values are never rewritten by the choice.
- **English, Spanish or Portuguese**: Settings offers Device (the default), English, Español and Português (European). Text, dates and numbers change at once, Spanish and Portuguese show a decimal comma, and a number can be typed with a comma or a point. CSV files are the same in every language, and the names you type are never translated.
- **Accent colour**: amber by default, or choose lime, cyan, violet or red in Settings; rest, the main button and the active tab follow it, and every option keeps black text on it readable.
- **Motion**: a short, quiet set of movements: sheets slide up and down, the tab marker slides and the screen fades in on a tab change, selected segments slide, the Stats line draws in and morphs between metrics, a set's tick fills from the left, the toast rises and fades, and a removed row folds away. Reduced motion turns every one of them off.
- **Installable**: a web manifest lets the app be added to a home screen, and the two typefaces are bundled, so no request leaves the app's origin. A service worker caches the build, so after a first visit the app reloads with no network.

## Stack

React 19 and TypeScript, built with Vite. Recharts draws the Stats chart. Data lives in `localStorage`. Vitest covers the logic, and Playwright drives the built app in a mobile Chromium profile, with axe checking accessibility.

## Engineering highlights

- **Timers that survive reloads.** A running timer is stored as a start time and a target rather than a counter, so it shows the right time after a reload or a backgrounded tab (`src/shared/hooks/useTimer.ts`; reload tests in `tests/e2e/log/session-list.spec.ts` and `tests/e2e/timers/timed-set.spec.ts`).
- **Unfinished work never leaks.** An in-progress session is kept under its own storage key and only joins the saved sessions on Save, so Stats and the CSV export see finished sessions only (`src/domain/activeSession.ts`).
- **A refused save on Finish or New plan is not silent.** If the browser refuses the write, the screen stays open with a Not saved alert and Try again, and Finish offers the session as a CSV download (`tests/e2e/app/save-failed.spec.ts`).
- **Import is reviewed before it writes.** The file is parsed and summarised first; nothing is stored until the user picks Add to my data or Replace my data, and a bad file leaves the data untouched (`src/data/csv.ts`, `src/data/importData.ts`, `tests/e2e/settings/data.spec.ts`).
- **Accessibility is tested, not assumed.** axe (WCAG 2.1 A and AA) runs on each screen and its main states in the end-to-end suite, and the shared controls have a 44 px minimum hit area.

## Run it

Requires Node.js 22.13+ (22.x) or 24+, and npm.

```bash
npm ci
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run build` | Type-check and build static files into `dist/` |
| `npm run preview` | Serve the built app |
| `npm run lint` | oxlint |
| `npm run check` | oxlint plus the oxfmt format check, as the quality gate runs it |
| `npm run format` | Format the code with oxfmt (`npm run format:check` only checks) |
| `npx tsc -b` | Type-check only |
| `npm test` | Unit tests (Vitest) |
| `npx playwright install chromium webkit` | One-time browser install for the end-to-end tests (WebKit on Linux may also need `sudo npx playwright install-deps webkit`) |
| `npm run test:e2e` | End-to-end and accessibility tests against the built app on port 4173 (set `E2E_PORT` to change it) |

## Documentation

- [Architecture](docs/ARCHITECTURE.md): how the app is put together, where data lives, trust boundaries, failure behaviour and testing.
- [Tests](tests/README.md): what each test folder covers, how to run the suites, and what isn't automated.
- [Third-party notices](THIRD_PARTY_NOTICES.md): bundled fonts and their licences.

## Licence and credits

Released under the [MIT licence](LICENSE). The licence covers the code; the bundled fonts, Inter and Big Shoulders Display, are used under the SIL Open Font License 1.1 and keep their own terms, see the [notices](THIRD_PARTY_NOTICES.md).
