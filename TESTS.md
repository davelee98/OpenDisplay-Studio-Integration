# Testing OpenDisplay Studio

Read this before writing, changing, running or reviewing tests. Start with one question.
**What could go wrong for the user, and which test would catch it?**

## What to test

- **Test first.** Every feature or fix needs a test that fails before the change for the
  expected reason and passes afterwards. Extending an existing test counts.
- Check what the user or Media Source sees. Check a pixel, `itemBounds`, a rendered state,
  a saved dashboard or the result of a shortcut. Do not check that a function was called.
- Use an independent expected result. A test that uses the same calculation on both sides
  can pass even when the calculation is wrong.
- Check claims about `odl-renderer` against its source or a real render. Verify text metrics
  against actual renderer output. Test matching layout, binding and renderer revisions
  together in Studio against the approved L0.2a pixel baseline.
- The golden pictures of displays in `tests/` change only on purpose. Look at each new one and
  say so in the pull request. The panel has no screenshot tests. Check what matters there
  directly, such as a size, a position or a text.
- After the first public release of the dashboard model, test every schema change with a
  stored fixture of the old version. Check the dashboard after migration.

## Choose the cheapest level that can catch the defect

Stop at the first level that can show the failure. Move up for a different risk.

1. **Pure function.** Use pytest in `tests/` for Python. Put Vitest tests beside the
   framework-free module in `frontend-src/src/`. For example, `align-selection.test.ts`
   checks how three items get equal gaps. Try other coordinates here.
2. **Backend.** Use pytest with a real render when the answer depends on pixels. In
   `tests/test_rotation.py` the editor picture shows items outside the display and the
   Media Source picture has no margin. Add Home Assistant (HA) setup only when needed,
   for example to check what a service delivers.
3. **Browser.** Use Playwright in `frontend-src/e2e/` when the failure needs the page.
   In `arrange.spec.ts`, select items, press the spacing button and check the result.
   Vitest cannot tell whether the button works. Leave the other gap calculations in Vitest.

## Keep growth small

Search all three suites for the action and the result before adding a test. Read the
assertions. If a test already reaches the right state, extend it. Share repeated setup
with a helper or fixture. Keep unrelated actions independent.

- Keep one browser test for each new UI action or behaviour and one regression case for
  each real browser defect. An existing test can cover both. For other defects, keep the
  regression at the cheapest level that reproduces it.
- Use a loop, `it.each` or `parametrize` only when each case can reveal a different failure.
  Say why the cases differ. For a range keep the smallest, the largest and every value
  that found a defect. For distinct rules keep one example per rule.
- Vary one thing at a time unless the interaction is the risk. Avoid multiplying sizes,
  zoom levels, languages and options. Moving cases inside one test still costs the work.
  In `tests/widgets/test_section_title.py`, crossing width, height, frame and text gives
  400 cases for one tiny-frame test.
- Check what shared data generates. In `tests/widgets/test_catalog.py` one more widget
  state adds three sizes to both the golden picture and six-colour tests.
- Use a random story only when the order of actions matters and a short example misses
  the risk. Use fixed seeds, report the failing seed and check a result after the actions.
  Extend an existing story, such as the one in `tests/test_running_rules.py`, before
  adding seeds or steps. Reduce a failure to a short, repeatable regression case.

### What a step may replace

Within the behaviour the step touches, replace a weaker test with a stronger one. Drop
a duplicate, an intermediate value with no distinct risk or an existence check if another
test uses that very control and checks the result. Move a calculation down a level when
the browser still proves the action works. Name the surviving test in the pull request.

Read the original fix before thinning a loop. Never remove coverage of a real defect,
the last check of an action or a required roadmap case. Keep the following browser coverage.

- Real pointer drags and cancellations, touch, focus and keyboard behaviour.
- Pixel measurements of the page, floating controls and HA pickers.
- Saving, lost or late replies and undo.
- Layout on every page in German only, because its texts are longest. Use one phone
  width, 360 px. Keep specific regressions such as the German selection bar at 740 px
  in landscape. Do not repeat every page at that width.

## Pull requests and reviews

Give additions and removals separately for each suite, including zeroes. For example,
`pytest +2 −1, Vitest +0 −0, Playwright +1 −3`. Count generated cases, including changes
from shared data. Explain clear growth by naming the failures the extra cases catch.
There is no quota or automatic limit.

Reviewers, report unnecessary tests, duplicates and tests that cannot fail as findings.
Name the tests and explain what covers them or why they would stay green. For example,
a menu opened in the middle cannot prove it fits at the edge. Ask for a new test only
if you can describe a defect that would pass the existing tests.

## Keep tests reliable

- Wait for an event or an observable result. Use an awaited signal or a Playwright
  assertion that retries. Never sleep for a number of milliseconds or assume a machine
  can finish work within a short deadline.
- Use an artificial clock where possible, such as `page.clock` in Playwright. To test a
  timeout, wait until the operation has started, then advance time. On GitHub a half-second
  limit expired before the hanging package was even read.
- Give each test fresh mutable state and its own browser context. Restore clocks, patches
  and settings. Finish or cancel background work. No test may need a previous test.
- Use `tmp_path` or the browser's temporary files. Avoid shared filenames across workers.
  Close files and images promptly. Check one picture or result at a time and release it.
  Never keep finished pictures or results in memory across cases or loop iterations.

## Run only affected tests locally

Use one HA version for all tests, the newest supported by
`pytest-homeassistant-custom-component`. Minimize runs. Run only affected backend and
browser tests locally and never repeat a pass on unchanged code. No deliberate load tests.
Never slow the machine down on purpose or repeat runs to provoke a rare failure.

From the repository root, use `python -m pip install -r requirements_test.txt` for a
regular setup. On `studio_v2` use `python -m scripts.dev_environment` instead and use
[its Python](README.md#working-on-the-layout-and-renderer-libraries). Install frontend
dependencies with `npm ci` in `frontend-src/` when needed.

Choose the affected files or narrow further by test name. These are examples.

```bash
# Repository root, with the environment active
python -m pytest tests/test_rotation.py -k media_picture

# From frontend-src/
npm test -- src/align-selection.test.ts
npm run test:e2e -- e2e/arrange.spec.ts
```

Before opening a pull request, pass lint, type checks, the build, all of Vitest (`npm test`)
and the affected pytest and Playwright tests. See [build commands](CLAUDE.md#commands).
GitHub runs the full suites on the pull request. The full commands are `python -m pytest`,
`npm test` and `npm run test:e2e`. All checks must pass on GitHub before merge.
