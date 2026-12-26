# Testing OpenDisplay Studio

Read this before writing, changing, running or reviewing tests. Start with one question:
**What could go wrong for the user, and which test would catch it?**

## What to test

- **Test first.** Every feature or fix needs a test that fails before the change, for the
  expected reason, and passes afterwards. Extending an existing test counts.
- Check what the user or Media Source sees: a pixel, `itemBounds`, a rendered state, a saved
  dashboard, the result of a shortcut. Do not check that a function was called.
- Use an independent expected result. If both sides use the same calculation, the test can
  pass while the calculation is wrong.
- Check claims about `odl-renderer` against its source or a real render, and text metrics
  against a real render. Test matching revisions of the libraries together in Studio against
  the approved L0.2a pixel baseline.
- Golden pictures of displays in `tests/` change only on purpose. Look at each new one and
  say so in the pull request. The panel has no screenshot tests; check a size, a position
  or a text directly.
- After the first public release of the dashboard model, test every schema change with a
  stored fixture of the old version and check the dashboard after migration.

## Use the cheapest level that can catch the defect

Stop at the first level that can show the failure. Move up for a different risk.

1. **Pure function.** pytest in `tests/`, or Vitest beside the framework-free module in
   `frontend-src/src/`. Try other inputs here.
2. **Backend.** pytest, with a real render when the answer depends on pixels. Add Home
   Assistant (HA) setup only when needed, for example to check what a service delivers.
3. **Browser.** Playwright in `frontend-src/e2e/`, only when the failure needs the page.
   Leave the calculations in Vitest.

## Keep growth small

Before adding a test, search all three suites for the action and the result, and read the
assertions. If a test already reaches the right state, extend it. Share repeated setup in a
helper or fixture. Keep unrelated actions independent.

- Keep one browser test for each new UI action or behaviour, and one regression case for each
  real browser defect (one test can be both). Keep other regressions at the cheapest level
  that reproduces them.
- Use a loop, `it.each` or `parametrize` only when each case can reveal a different failure,
  and say why they differ. For a range keep the smallest, the largest and every value that
  found a defect. For distinct rules keep one example per rule.
- Vary one thing at a time unless the interaction is the risk. Do not multiply sizes, zoom
  levels, languages and options; one test with many cases still costs the work.
  `tests/widgets/test_section_title.py` shows how 400 cases come from four axes.
- Check what shared data generates. In `tests/widgets/test_catalog.py` one more widget state
  adds three sizes to the golden-picture and six-colour tests.
- Use a random story only when the order of actions matters and a short example misses the
  risk. Fix the seed, report a failing seed, check a result after the actions, and extend an
  existing story before adding seeds or steps. Reduce a failure to a short regression case.

### What a step may replace

Within the behaviour a step touches, a stronger test may replace a weaker one: a duplicate,
an intermediate value with no distinct risk, or an existence check when another test uses
that control and checks the result. A calculation may move down a level if the browser still
proves the action works. Name the surviving test in the pull request.

Read the original fix before thinning a loop. Never remove a case that caught a real defect,
the last check of an action, or a required roadmap case. Always keep browser coverage of:

- real pointer drags and cancellations, touch, focus and keyboard;
- pixel measurements of the page, floating controls and HA pickers;
- saving, lost or late replies, and undo;
- layout of each page in German only (longest texts) at one phone width, 360 px, plus named
  regressions such as the German selection bar at 740 px landscape.

## Pull requests and reviews

State additions and removals per suite, with zeroes, counting generated cases and changes
from shared data: `pytest +2 −1, Vitest +0 −0, Playwright +1 −3`. Explain clear growth by
naming the failures the extra cases catch. There is no quota or automatic limit.

Reviewers report unnecessary tests, duplicates and tests that cannot fail as findings. Name
the test and what covers it or why it stays green (a menu opened in the middle cannot prove
it fits at the edge). Ask for a new test only if you can describe a defect that would pass
the existing ones.

## Keep tests reliable

- Wait for an event or an observable result: an awaited signal or a retrying Playwright
  assertion. Never sleep for milliseconds or assume a machine meets a short deadline.
- Prefer a fake clock (`page.clock`). To test a timeout, wait until the operation has
  started, then advance time.
- Give each test fresh state and its own browser context. Restore clocks, patches and
  settings, and finish or cancel background work. No test may need another.
- Use `tmp_path` or the browser's temporary files; avoid filenames shared across workers.
  Close files and images promptly and do not keep finished pictures in memory across cases.

## Running tests

Use one HA version: the newest supported by `pytest-homeassistant-custom-component`.
Set up the environment as in [CLAUDE.md](CLAUDE.md#commands) and the
[README](README.md#working-on-the-layout-and-renderer-libraries).

Run as few tests as possible. Locally run only the affected backend and browser tests,
narrowed by file or `-k`, and never repeat a pass on unchanged code. No deliberate load
tests: never slow the machine down or repeat runs to provoke a rare failure.

```bash
python -m pytest tests/test_rotation.py -k media_picture          # repository root
npm test -- src/align-selection.test.ts                           # frontend-src/
npm run test:e2e -- e2e/arrange.spec.ts                           # frontend-src/
```

Before a pull request, pass lint, type checks, the build, all of Vitest and the affected
pytest and Playwright tests. GitHub runs the full suites (`python -m pytest`, `npm test`,
`npm run test:e2e`); all must pass there before merge.
