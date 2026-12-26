# CLAUDE.md — OpenDisplay Studio

Rules for AI coding agents. This file says **how** we build. Read it and the three documents
below before changing code.

`AGENTS.md` is a link to this file. For coordinated work, use the roles and checks in
[`docs/agent-workflow.md`](docs/agent-workflow.md). Task briefs and local handoffs are working
records; durable decisions belong in the tracked project documents.

**Priority of documents.** When they disagree, the higher one wins:

1. [`VISION.md`](VISION.md): **why** we build, and the principles and hard limits.
2. [`FEATURES.md`](FEATURES.md): **what** each feature does and should do.
3. [`ROADMAP.md`](ROADMAP.md): the **steps**, their order, and how each feature must behave.

Tell the user about a disagreement and update the lower document in the same change. Any other doc
that disagrees with these or with this file is wrong; update it too. Only a roadmap step is
permission to build.

## Lean Taffy across repositories

Keep coordination documents in Studio. Read [LAYOUT.md](LAYOUT.md#repository-ownership)
and [milestone 0](ROADMAP.md#milestone-0--lean-taffy) before changing the integration.
Use `studio_v2` for this work in each checkout. Check the remote and branch before edits.

| Checkout | Branch tracks | Owns |
|---|---|---|
| Studio | `davelee98/OpenDisplay-Studio-Integration:studio_v2` | Dashboard model, editor, SDK and delivery |
| `../odl-layout` | `OpenDisplay/odl-layout:studio_v2` | Reusable layout API, measurement and geometry |
| `../odl-taffy` | `OpenDisplay/odl-taffy:studio_v2` | Taffy binding and native wheels |
| `../odl-renderer` | `OpenDisplay/odl-renderer:studio_v2` | Font metrics, drawing and ODL primitives |

Change reusable layout rules and their fixtures in `odl-layout`. Its `LAYOUT.md` defines
the engine. Studio consumes the public Python API and keeps its own YAML validation and
TypeScript types aligned. Verify text metrics against actual renderer output. Test the
matching library revisions together in Studio against the approved L0.2a pixel baseline.
The native engine moves to `odl-taffy` under L0.2c. Raise Studio's pin only after wheel coverage
passes L0.2c and L6.1. Record revisions and integration results here in the Studio repository.
Each repository releases independently. Check installed versions and Studio's manifest
before relying on a library change. The branch name alone does not select a dependency.

## Always

- **Standing approval for work branches.** Commit and push authorized changes to the assigned
  work branch without asking again. Verify the remote and destination branch before pushing.
  Never push to `main` or force-push. Update `studio_v2` through reviewed pull requests only.
- **Ask before** bumping versions, tagging or releasing.
- **Easy for a beginner comes first** (V2). The Advanced editor follows the reference LVGL designer
  in `docs/design/`. Where the roadmap is silent, do the same as it does. If ODL makes that
  impossible, or it would be hard for a beginner, ask the user and record the answer under
  "Deviations from LVGL" in the roadmap.
- **One change = one roadmap step.** Follow the order of the open phases in the roadmap, start a
  phase only when the phases it depends on are done, and tick the step in the same change.
- **Test first.** No feature or fix without a test that fails before and passes after.
- **No Liquid, TRMNL, HTML or browser rendering.** Everything on a display is ODL drawn by
  `odl-renderer` in the backend.
- **Say `dashboard`** for what the user designs, in UI text, code, file names, tests and docs.
- **Port ideas, not files.** This repo is MIT. If code is ever copied, add its license under
  `licenses/` in the same change.

## Code style

The Home Assistant team reviews all of it, so write it for people to read.

- Formatters decide the format: Prettier and `ruff format`. This includes generated code. Lines are
  at most 100 columns.
- One statement per line. No nested ternaries. Braces around a multi-line `if` / `else`.
- Names say what a thing does, without abbreviations. Functions are short and do one thing.
  Comments explain *why*.
- **No duplication.** Search before writing. Logic used twice becomes a helper, a UI pattern used
  twice becomes an element. Unify similar versions into one.
- **One source of truth.** Primitive definitions, palettes, display profiles, shortcuts, menu
  actions and UI strings each live in one place.

## Architecture

```
dashboard ─▶ validate ─▶ expressions ─▶ widget data ─▶ absolute ODL ─▶ odl-renderer ─▶ PNG
```

- **The backend PNG is the truth.** The browser never draws ODL. It draws only the overlay
  (selection, handles, guides), from the `itemBounds` the backend returns.
- **Preview and Media Source share one code path** and give the same pixels at every rotation
  except for clearly marked example data (16.6). Only the editor preview may substitute examples
  for source prompts. The editor's picture has a margin to show what hangs out. It is cut off
  for a display.
- **Rendering is bounded** by the semaphore in `rendering.py`. Never add a second render path,
  process or browser.
- **Stored state (HA `Store`) is only** the dashboards with their earlier versions, and for each
  display the schedule, its place in a list of dashboards, the rules that run now, until when the
  triggers of its rules were checked, the settings, a pause and its end, the time of the last
  update, the last sends and since when its updates fail. Later also the user's own looks (19.9) and
  the group templates the user saved (9.13g). `localStorage` is only for conveniences such as panel
  widths, in a try/catch.
- **The Code view is clean, flat ODL**: valid fields and absolute coordinates, no editor metadata.
- `custom_components/opendisplay_studio/frontend/` is build output. Never edit it by hand.

## Document model

- TypeScript types and Python validation change together.
- `schemaVersion` stays 1, without migrations, until the first public release of the dashboard
  model. After that, every change needs a migration in `dashboards.py` and a test with a stored
  fixture of the old version.
- A stored dashboard that stops validating is never dropped or overwritten. It is kept and shown as
  broken until it validates again, or the user deletes it or saves a valid edit.
- A dashboard is `advanced` (the default) or `basic`, for good. A basic one is a grid of regions
  with one widget in each, and the backend sets the frames. It may be copied as an advanced one
  (ROADMAP 12.7), never the other way.
- `items` is a tree of `primitive`, `widget` and `container`. The last sibling is drawn on top. A
  group is a container with `grouped: true` and no background.
- Children store coordinates relative to their container; the compiler makes them absolute.
  Container geometry is never an expression. A container directly on the display can have
  `fillsWidth` and `fillsHeight`; the backend then sets that side to the working area.
- **Items may hang out of the display.** Positions go from one display length before it to one
  length after it, sizes up to twice the display (`validation.py`). The renderer must never fail
  because of that, and the editor never moves items back by itself.

## Primitives and expressions

- `primitives/<type>.yml` defines each type once. Validation, defaults and inspector controls all
  come from it. No branches per type in the inspector or the validator.
- The pinned `odl-renderer` decides what a field means. Record differences from the ODL page in
  `docs/odl-coverage.md`.
- A template lives in the item's `expressions` map, beside the literal, and is stored and exported
  verbatim. Only the backend evaluates it.
- If a template fails, skip the element and return the warning `<name>.<field>: <message>`. Never
  invent a value.
- In a container, a coordinate or `visible` template must be a single `{{ … }}` expression.
- An expression locks dragging or resizing only for the fields it drives (`locks.ts`).

## Widgets

Full contract: [`docs/inklet-spec.md`](docs/inklet-spec.md). How to write one:
[`docs/widget-sdk.md`](docs/widget-sdk.md).

- Built-in packages, those of the user and those of other integrations use the same format and
  loader. The core never treats a widget id specially.
- **Providers fetch, renderers draw.** A renderer is a pure function: no HA, I/O or network. It
  stays inside `ctx.box`, adapts to its size, and draws a message when a source is missing.
- Describe the layout and let `sdk.compose` place it. Use the `sdk` helpers, and `sdk.Look` for the
  shared `appearance` options.
- A broken package is reported and skipped. A missing one keeps its item and draws a placeholder.
- An uploaded package is read as data only. Nothing of it runs or is written to the disk before an
  administrator has confirmed exactly that file.
- Rename, remove or limit an option or source of a released widget only with a new version and a
  migration in `migrations.py`. Never reuse an old key for another meaning.
- Every built-in has `states.yml` (with a `missing-sources` state), `preview.yml` and English
  and German translations. Existing Polish translations stay, but new texts do not need one. After
  changing one, run `python -m scripts.widget_docs`.

## Editor

- Colors come only from HA theme variables, except swatches of display colors. Palettes live only
  in `palettes.json`.
- **One look for every element.** Primitives, widgets and containers use the same compact field
  elements, with `Layout` first. Use `ha-form` only for HA's own pickers and nested plot settings.
- Every action is one entry in the command registry (`commands.ts`). Menus, shortcuts and toolbars
  read it.
- Every document change is one undo step.
- Selecting, editing or opening a menu never moves the canvas. No horizontal page scroll. Floating
  UI stays on screen.
- Icon-only controls have an `aria-label` and a tooltip. Focus stays visible. The tree uses
  `role="tree"` / `treeitem`.
- Shortcuts are ignored while typing in a field and while a picker, menu or dialog is open, except
  Escape.

## TypeScript and Lit

- One element per file, `ods-<name>.ts`. `ods-app` owns the dashboard, selection, clipboard and
  history. Children get properties, send typed events (`bubbles`, `composed`) and never change the
  dashboard.
- Pure logic lives in modules without a framework, with Vitest tests next to them.
- Handlers are named private methods. Split a long `render()` into `render<Part>()` methods.
- No `any`, `@ts-ignore`, `@ts-expect-error` or IIFEs. `as` only at a real boundary (WebSocket
  result, DOM query).
- `@property({ attribute: false })` for objects, `@state()` for internal state, and immutable
  updates.
- Styles belong to an element or the shared style module, never the document. Remove `window` and
  `document` listeners on disconnect or at the end of a gesture.
- UI text lives in `strings.ts`. `tsconfig.json` `include` is an allow-list: add new files.

## Python

- Python 3.14, `ruff` with all rules, `mypy` strict. No blanket ignores for new files.
- Async everywhere, no blocking I/O in the event loop. Absolute imports.
- WebSocket commands have a voluptuous schema, `@require_admin` and stable error codes. Validation
  errors raise `DashboardValidationError` and name the item and field.
- The minimum HA version is in `hacs.json`. Check HA internals against it.

## Tests and commands

Test what the user or the Media Source sees: a pixel, `itemBounds`, a rendered state, the result of
a shortcut. Do not test that a function was called. Check claims about `odl-renderer` against its
source or a real render. Snapshots exist for linux and win32; update both on purpose and say so.

Minimize test runs. Locally, run only the backend and browser tests that the change affects. GitHub
runs the full suites on the pull request. Do not repeat what already passed on the same code. No
deliberate load tests: never slow the machine down on purpose or repeat runs to provoke rare
failures.

`studio_v2` needs the development libraries: replace the `pip` line below with
`python -m scripts.dev_environment` and use its Python (see the README).

```bash
# backend (repo root)
python -m pip install -r requirements_test.txt
python -m ruff check . && python -m ruff format --check .
python -m mypy custom_components/opendisplay_studio scripts
python -m pytest

# frontend (frontend-src/)
npm ci
npm run lint          # ESLint, Prettier --check, tsc
npm run format        # fix formatting
npm test              # Vitest
npm run build         # writes the committed bundle; commit it with its source
npm run test:e2e      # Playwright
```

Linters, type checks, `npm test`, the build and the affected tests pass before a pull request is
opened. All of them pass on GitHub before it is merged.

## Release

`manifest.json` holds the version; `frontend-src/package.json` must match, so bump both. Commit
titles become the release notes: imperative, and meaningful to users.
