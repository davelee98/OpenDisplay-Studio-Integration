# Agent workflow

This guide describes coordinated work across Studio and its layout libraries. The root
[agent instructions](../AGENTS.md) take precedence. The roadmap sets the approved steps and their
dependencies. Use this workflow when the task calls for coordination; a small, independent task
does not require a crew.

## Plan and assign

- Check the branch, remote, working tree and relevant repository instructions before editing. Keep
  each active step in its own worktree, and preserve unrelated work. Use the repository ownership
  and integration rules in the root guide.
- Give each step a brief with its scope, dependencies, worktrees and base revisions, affected files,
  checks and open questions. For timing or stored state, have someone other than the author check
  the brief before implementation. Consider restarts, slow or failed uploads, pauses, sleeping or
  returning displays, simultaneous events and edits or deletions where relevant.
- Split a step before starting if it contains multiple hard problems or is too large to review
  comfortably. Each part should be useful or harmless on its own. Follow the roadmap and resolve
  design questions with the maintainer where the root guide requires it.
- Independent steps may run in parallel when their dependencies and changed files allow it. Agree
  on shared interfaces first; merge a consumer after its dependency and test them together.

## Roles and review

When work is delegated, the coordinator assigns the brief, worktree and checks. The implementer
writes the change and tests, records results and commits only the intended files. An independent
reviewer checks the change against the brief and contracts, reports actionable findings with file
locations, and does not review their own implementation. The implementer resolves findings and the
coordinator verifies the result. For documentation-only changes, the coordinator may review them.

Keep local boards, handoffs, step files, scratch prompts and logs under `review/` or `build/`.
They are working records, not a source of project policy. Put decisions, integration revisions and
results needed by future contributors in the appropriate tracked Studio documents. Do not include
private details in commits, pull requests or shared records.

## Verify and deliver

- Follow the test-first and local verification rules in the root guide. Run affected backend and
  browser tests locally; run linters, type checks, Vitest and the build as required there before a
  pull request. Run heavy local jobs one at a time. Do not run deliberate load tests or repeat
  passing checks on the same code without a reason.
- For cross-repository changes, test the matching library revisions in Studio, check installed
  versions and the manifest, and record the integration results. Merge dependencies before their
  consumers. Rebuild the Studio frontend bundle from merged source rather than merging it by hand.
- Check the current CI workflows and all required jobs for the actual head and base. A skipped,
  cancelled or unexplained failing check is not a pass. Investigate failures before rerunning; if
  only a failed job needs rerunning, record the cause. Limit concurrent CI and local work to what
  the shared resources can support.
- Verify the remote and destination before pushing. Authorized changes may be committed and pushed
  to assigned work branches; never force-push or push to `main`. Update `studio_v2` through reviewed
  pull requests. Merge only with the maintainer's authorization after review, CI and integration
  checks pass for the change being merged. Verify the resulting commit and tree.
- Ask before version bumps, dependency pin changes, tags or releases. Follow any more specific
  authorization or restrictions for the task and the target repository.

Stop only processes started for the task. Before removing worktrees or scratch files, check for
uncommitted or untracked work and unpushed commits; leave unexpected material in place and report it.
