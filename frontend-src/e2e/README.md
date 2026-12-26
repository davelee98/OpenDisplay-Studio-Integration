# Editor end-to-end tests

The Playwright suite exercises the ODL-native designer with deterministic Home
Assistant WebSocket responses. It uses real mouse pointer sequences to verify
dashboard loading, catalog-to-canvas drops across the panel shadow boundary,
selection, movement, resizing, visibility, locking, layer reordering and its
insertion marker, Undo/Redo, confirmed deletion, canvas stability, pan/zoom,
collapsible and resizable panels, generated ODL, and timing diagnostics.

`elements.spec.ts` has one group per custom element (`ods-app`, `ods-header`,
`ods-library`, `ods-structure`, `ods-inspector`, `ods-property-field`,
`ods-zoom-bar`, `ods-canvas`, `ods-gallery` with `ods-context-menu`,
`ods-new-dashboard-dialog`, `ods-code-view`); pure logic is covered by Vitest.

```shell
npm run test:e2e
```

Playwright builds `index.html` into `dist-e2e/` before each run, then starts and
stops Vite preview on `127.0.0.1:4173`. A failed build or a busy port stops the run.
Playwright waits for its own server to print the local URL.
Four workers share that server. Tests within a file still run in order.

YAML copies use the browser clipboard. Each worker runs a separate headless
Chromium process with its own clipboard. Element copy and paste use the
editor's own clipboard in an isolated browser context. Downloads stay in the
context's temporary files.
With `--headed`, workers may share the desktop clipboard. Use `--workers=1` to avoid conflicts.

The build includes JavaScript source maps. For live updates and Lit development
warnings, run `npm run dev:e2e` by hand. Stop it before starting Playwright.
