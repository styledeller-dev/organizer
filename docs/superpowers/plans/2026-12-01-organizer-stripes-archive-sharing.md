# Продюсерский органайзер: полосочки, архив, сортировка, доступ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Сделать список групп/роликов полосочками, добавить переключатель `Группы / Ролики`, архив групп, MRU-сортировку без сброса и бесплатный доступ другому человеку.

**Architecture:** Оставить один `organizer.html`, не вводить бэкенд. Архив — поле `archived` у группы. Сортировка — массив `sortKeys`, последнее нажатие вставляется в начало. Доступ — файл `organizer.html` + JSON; ссылка с данными через `location.hash`, размещение файла на бесплатном GitHub Pages.

**Tech Stack:** HTML/CSS/чистый JavaScript, `localStorage`, GitHub Pages, Node.js `node --check`, браузерная проверка.

**Spec:** `docs/superpowers/specs/2026-12-01-organizer-stripes-archive-sharing.md`

## Global Constraints

- Один HTML-файл, чистый JS, без зависимостей.
- Клиенты, группы, ролики — полосочки/строки, не боксы.
- Переключалка `Группы / Ролики` под `+ группа`, маленькая, того же размера.
- Режим `Ролики`: все ролики клиента одним списком без групп; имя группы в строке.
- `Архив` первой строкой той же формы, что и группа.
- Перетаскивание группы на `Архив` архивирует группу со всеми роликами.
- В архиве правый клик -> `Удалить из архива`, группа возвращается в обычный список.
- Количество групп не ограничено 10; цветов остаётся 4.
- Сортировка MRU: последнее нажатие первое, предыдущие за ним обратным порядком, остальные после в текущем порядке.
- Никакой `sortReset`, никакого закрепления порядка.
- Без оплаты, аккаунта, общего логина, обязательного бэкенда.
- Ссылка с данными работает при бесплатном хостинге HTML; без хостинга работает пересылка `organizer.html` + JSON.
- `localStorage`, ключ `producer-space-v1`.
- Правки `organizer.html`, затем копировать в `index.html`.
- Не удалять файлы.

## Review Focus

- 10+ групп, не только 4 цвета: сортировка не обрезает список; невыбранные остаются после выбранных.
- Повторное нажатие уже выбранного цвета поднимает его наверх, не выключает его.
- Архивные группы не попадают в обычный список и в режим `Ролики`, но остаются в архиве со своими роликами.
- Перетаскивание на `Архив` не теряет ролики и не переставляет группу как обычный drop-order.
- `Удалить из архива` не удаляет группу/ролики, только снимает `archived`.
- Ссылка с данными не требует аккаунта/бэкенда; открывший видит те же данные; правки не синхронизируются обратно.
- Кнопка `Поделиться ссылкой` не перезаписывает данные отправителя; данные открывшего не должны тихо уничтожаться без предупреждения.
- Ручной drag-and-drop порядок групп/роликов сохраняется, когда сортировка не активна.

---

### Task 1: Полосочки вместо боксов

**Files:**
- Modify: `organizer.html`
- Modify: `index.html`

**Interfaces:**
- Consumes: текущие классы `.ccard`, `.vcard`, `.groupcard`, `.checks`, `.gstats`.
- Produces: CSS-полосочки для клиентов, групп, роликов; `min-height` не делает боксы; `.vcard` строка; `.checks` не ломает выравнивание.

- [ ] **Step 1: Verify current layout classes**

Run: `grep -n "ccard\\|vcard\\|groupcard\\|checks" organizer.html`
Expected: see `.ccard`, `.vcard`, `.groupcard`, `.checks`.

- [ ] **Step 2: Change CSS to striped rows**

Modify `.ccard`, `.vcard`, `.vgrid`, `.checks`, `.grow` minimally. Keep current metrics and buttons. No visual test yet.

- [ ] **Step 3: Verify syntax**

Run: `node --check <script extracted from organizer.html>` or browser console has no syntax error.
Expected: no syntax error.

### Task 2: Переключалка Группы / Ролики

**Files:**
- Modify: `organizer.html`
- Modify: `index.html`

**Interfaces:**
- Consumes: `renderClient`, `sortedGroups`, `sortedVideos`, `matchQ`, `ctypeOf`, `currentOrientation` behavior for rolliks (не фильтровать по orientation в клиентском режиме без запроса).
- Produces: `viewMode` (`'groups'` | `'videos'`); `setViewMode` action; helper `renderVideoRow(v, opts)`; `renderClient` uses `viewMode`.

- [ ] **Step 1: Add `viewMode`**

Initialize `var viewMode = 'groups';`. `setViewMode` sets `viewMode`, renders. Do not persist unless needed.

- [ ] **Step 2: Add toggle under + группа**

Button `data-action="setViewMode" data-view="groups"` label `Группы`; button `data-action="setViewMode" data-view="videos"` label `Ролики`. Same small size; active class `on`. Only on client screen, under `+ группа`. User says «такой же размера»; reuse `.toggle` compact `.view-toggle`.

- [ ] **Step 3: Implement videos mode**

On `renderClient`, when `viewMode==='videos'`, show all videos where `v.clientId===c.id`, not archived groups, not limited by group, not limited by 10; keep current sort; show group name `findGroup(v.groupId).name`. Clicking rollik opens `openVideo`; `backClient` returns. Do not show archive-only groups.

- [ ] **Step 4: Preserve groups mode**

Current groups rendering remains. Archive first row added separately in Task 3.

### Task 3: Архив групп

**Files:**
- Modify: `organizer.html`
- Modify: `index.html`

**Interfaces:**
- Consumes: `reorderGroups`, `applyReorder`, `showCtxMenu`, `moveToClient`, `findGroup`.
- Produces: `group.archived` boolean; `route.screen==='archive'`; `__archive__` drop target; `archiveGroup(id)`; `unarchiveGroup(id)`; `renderArchive()`.

- [ ] **Step 1: Schema**

Groups may have `archived`. Active = `!g.archived`. Old groups without `archived` active. No migration needed.

- [ ] **Step 2: Archive first row**

In groups mode on client screen, first row `data-action="openArchive"`, `data-drag="archive"`, `data-id="__archive__"`, same `.vcard.groupcard` form, label `Архив`, count archived groups. Active groups render after. `+ группа` remains. `Архив` itself cannot be dragged.

- [ ] **Step 3: Filter active groups**

Active lists use `!g.archived`. Archived list uses `g.archived`. Rolliks in active groups show; rolliks in archived groups hidden from client `Ролики` mode. Rolliks not deleted.

- [ ] **Step 4: Drag to archive**

On `dragover`, allow `card.dataset.drag==='archive'` if `dragInfo.type==='group'`. On `drop`, if `card.dataset.id==='__archive__'`, set `g.archived=true`, save/render, don't call `applyReorder`. No reorder pinning.

- [ ] **Step 5: Open archive**

`route={screen:'archive',clientId}`; render archived groups same row style; opening group uses normal `openGroup`; back returns client. `backClient` from group opened in archive currently returns `screen:'client'`; acceptable, not required to return archive.

- [ ] **Step 6: Right-click unarchive**

`showCtxMenu` for archived group shows `Удалить из архива` `data-action="unarchiveGroup"` `data-id`. `unarchiveGroup` sets `archived=false`, save/render. Keep `Переместить к клиенту` if desired. No permanent deletion from archive via this action.

### Task 4: Сортировка без закрепления (MRU)

**Files:**
- Modify: `organizer.html`
- Modify: `index.html`

**Interfaces:**
- Consumes: `sortKeys`, `cmpMatch`, `sortedGroups`, `sortedVideos`.
- Produces: `sortKeys` latest-first array; no `sortReset`; `pressSort(k)`.

- [ ] **Step 1: Replace accumulation**

Current `if idx===-1 push else splice` toggling is replaced by `if idx!==-1 splice(idx,1); sortKeys.unshift(k);`. Repeated press moves key to front. No `sortReset`.

- [ ] **Step 2: Remove reset UI**

Remove `сброс сортировки`, `сброс`, `sortReset` buttons and handler. Keep `sortKeys=[]` initial.

- [ ] **Step 3: Verify 10+ groups / 4 colors**

Example with 10+ groups and 4 `ctype` colors: press color A then B then C then A; order A,C,B,...; unselected after selected; list not truncated. No pinned order. Applies `ctype:*`, `idea`, `planned`, `done`, `published` consistently.

- [ ] **Step 4: Preserve manual order**

When `sortKeys.length===0`, `sortedGroups` returns list unchanged. `reorderGroups` reorders only active non-archived list. `drag` order not blocked.

### Task 5: Бесплатный доступ Эдику

**Files:**
- Modify: `organizer.html`
- Modify: `index.html`
- No backend.

**Interfaces:**
- Consumes: `state`, `exportData`, `importData`, `load`, `save`, `location`.
- Produces: `Поделиться ссылкой`; `shareUrl()`; `readSharedState()`; `base64UrlEncode`, `base64UrlDecode`; `#data=` hash; `organizer.html` single file + `producer-space.json` instructions.

- [ ] **Step 1: Simplest no-link test**

Document/support sending `organizer.html` alone; no account, no hosting, no payment. Data separate: export JSON -> recipient `Загрузить из файла`. Recipient edits own copy only.

- [ ] **Step 2: GitHub Pages**

Copy `organizer.html` to `index.html`. Publish repo `styledeller-dev/organizer`. Site `https://styledeller-dev.github.io/organizer/`. No payment. No shared account. Requires HTTP(S) hosting for link; without hosting only file transfer.

- [ ] **Step 3: Share link with data**

Add `Поделиться ссылкой` on home. Build `base` + `#data=` + base64url(JSON.stringify(state)). Show in modal; try `navigator.clipboard`. On load, read `location.hash`, `#data=`, parse, normalize state, set `state`, don't require account/backend. If invalid, ignore and show error; don't crash. Do not automatically overwrite recipient `localStorage` without clear safe behavior; simplest: shared state in memory; recipient can `Сохранить в файл`. Hmm, current app saves on changes. Decide: on shared link, `state=shared`; don't `save()` immediately. If recipient makes change, `save()` will write localStorage in recipient browser only; doesn't sync back. 

- [ ] **Step 4: Limits**

No backend; no live sync; no return edits; large base64 images can make URL huge; `localStorage` ~5MB. Sending file + JSON remains simplest for large data.

### Task 6: Собрать и опубликовать

**Files:**
- Modify: `organizer.html`
- Modify: `index.html`
- Create: generated share JSON only if needed.

- [ ] **Step 1: Sync copy**

Copy `organizer.html` -> `index.html`. Verify `cmp organizer.html index.html`.
- [ ] **Step 2: Verify JS syntax**

Run Node `node --check` on extracted inline script. No package install.
- [ ] **Step 3: Browser smoke**

Open local `organizer.html`; check no console error; toggle `Группы / Ролики`; archive drag + right-click unarchive; 10+ groups sorting; share link opens same data. Use existing browser tooling; no Playwright install.
- [ ] **Step 4: Commit and push**

`git add organizer.html index.html docs...`; commit; push using `gh auth token` inline if needed; don't write token. GitHub Pages rebuild ~1 min.
