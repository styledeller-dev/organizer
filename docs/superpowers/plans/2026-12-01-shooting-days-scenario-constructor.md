# Shooting days and scenario constructor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add per-client shooting-day planner and 3-mode scenario hub with 6-column constructor, `план`, `допы`, `норм/не норм`, `планировать/не планировать`, `добавить/не добавлять`, plus review fixes.

**Architecture:** Single `organizer.html`. `shootingDays[]` links existing `videoIds`, no rollik copying. Scenario has `scriptMode=photo|manual|constructor`, `scriptImage`, `constructorRows`, `notes`; `constructorRowsToScript` converts to normal `script`. Shared/imported state is normalized; shared links never overwrite recipient `producer-space-v1`.

**Tech Stack:** HTML/CSS/чистый JavaScript, localStorage, Node test runner, GitHub Pages.

**Spec:** User requirements in session; base spec `docs/superpowers/specs/2026-12-01-organizer-stripes-archive-sharing.md`; previous review findings.

## Global Constraints

- `Съёмочный день` button inside each client; separate screen; `+ день`; `дата`, `время`, `локация`.
- Day shows linked count, planned/done/not planned, `+ ролик`, `+ добавить`, add/remove from day; no rollik copy; existing rolliks from all client groups.
- `Сюжет`, `Референс`, `Раскадровка` retained.
- Scenario three equal options: `вставить фотку`, `писать вручную`, `конструктор сценария`.
- `фото сценария` separate from frame `img`.
- Constructor 10 rows, 6 columns: `номер`, `локация`, `план`, `что в кадре`, `звук`, `допы`; word wrap; `OK`; converts to normal `scard`.
- `план` retained; `допы` saved as `notes`, same `scard` style; location color preserved/changeable.
- `normalizeState` arrays; invalid shared/import no crash; `sanitizeColor`; `esc` attributes; no shared overwrite of `producer-space-v1`.
- `backGroup` returns `Ролики` when origin `viewMode=videos`.
- Polосочки not boxes; `.checks` no duplicate.
- `node --test tests/*.mjs`; `node --check`; `organizer.html` -> `index.html`.
- Nothing removed permanently; no secrets.

## Review Focus

- Shared recipient first edit does not overwrite own `producer-space-v1`.
- Invalid `#data=` / invalid JSON / malformed arrays no crash; error shown.
- Injection in ids/colors/images/data-* escaped/sanitized.
- Archived rolliks not in shooting-day candidates; no rollik deletion when removing from day.
- Constructor `план` + `допы`; empty rows filtered; 10+ rows no truncation.
- `Ролики` back returns `Ролики`; `Группы` back returns `Группы`.

---

### Task 1: Review hardening + striped UI

- [x] `normalizeState`, `sanitizeColor`, `esc`, `sharedActive`, `STORAGE_KEY.shared`, `importData normalize`, invalid `readSharedState`, `backGroup`, `selectMode`, `.ccard/.vcard/.checks`, `clipboard`.
- [x] Tests `normalizeState`, `shared link`, `attribute escaping`.

### Task 2: Shooting day planner

- [x] `shootingDays`, `findShootingDay`, `addShootingDay`, `addVideoToShootingDay`, `removeVideoFromShootingDay`, `activeShootingVideos`.
- [x] `openShootingDays`, `addShootingDay`, `openShootingDay`, `addShootingDayVideo`, `addShootingDayVideoPick`, `removeShootingDayVideo`, `toggleShootingPicker`, `data-bind=day`.
- [x] Tests `shooting day`.

### Task 3: Scenario constructor + `допы`

- [x] `scriptMode`, `scriptImage`, `addScriptPhoto`, `delScriptPhoto`, `constructorRows`, `constructorRow`, `ensureConstructorRows`, `constructorRowsToScript`, `applyConstructor`, `setScriptMode`.
- [x] `notes`; `план`; `data-bind=constructor`; `scard` `Допы / комментарии`.
- [x] Tests `scenario constructor`.

### Task 4: Build + verify

- [x] `node --test tests/*.mjs` 7/7; `node --check`; no console errors in browser.
- [ ] Sync `organizer.html` -> `index.html`; commit.
