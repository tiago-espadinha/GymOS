# Tests

Two layers: unit and integration tests next to the code they cover, and end-to-end tests here.

## Unit and integration (Vitest)

Colocated as `src/**/*.test.ts(x)`, plus `scripts/serviceWorker.test.ts`. They cover the domain rules, CSV parsing and import, storage, formatting and the service worker. Run with `npm test`.

## End-to-end (Playwright, `tests/e2e/`)

The specs drive the built app (served on port 4173; set `E2E_PORT` to change it). Run with `npm run test:e2e`. Install the browsers once with `npx playwright install chromium webkit`.

Projects, from `playwright.config.ts`:

- `mobile-chromium`: Pixel 7 profile, every spec.
- `wide-chromium`: the timer specs again at desktop width (1280 × 800), where the session splits around the timer.
- `mobile-webkit`: iPhone 13 profile, only the specs that depend on Safari behaviour (date picker, timer wave and settings, scrolling pickers, motion, live set time, edit session).

| Folder | Covers |
| --- | --- |
| `app/` | App shell, first-run smoke tests, localized smoke, offline reload, a refused save, the full session journey, and axe accessibility checks on tabs, sheets and the new-plan form |
| `log/` | Log home, history and filtering, the session list and exercise stack, finishing, editing and splitting sessions, live set time |
| `plans/` | Creating, viewing and editing plans, wide layout |
| `timers/` | Rest and hold timers, timed sets, cues, sounds, the timer wave, timer settings, cleanup |
| `settings/` | Units, language, CSV export and import, legacy data |
| `stats/` | The Stats chart, metrics, empty state, wide layout |
| `ui/` | Shared controls and motion: buttons, modal, date picker, pickers, sheets, tabs, graph, accent colours |
| `helpers/` | Shared setup used by the specs (fake audio, logging a set, starting a rest); not tests |

Other screens run axe inside their own specs. To run only the accessibility checks: `npx playwright test accessibility`.

## Not automated

- Behaviour on a real phone, in particular countdown legibility, vibration and sound on iOS Safari. These were checked by hand.
- Visual quality beyond the assertions above; screenshots are reviewed by eye.
- Real-browser storage limits. A refused write is simulated.
