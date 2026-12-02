# Fork Actions

- `fork-pr-checks.yml`: on pull requests to `staging` or `release`, check the merge candidate with ESLint and unit tests, and fail on an explicit merge-blocking label. Read-only; no App, package-publish credentials, or secret-bearing PR checkout. GitHub itself reports code conflicts; the fork does not need a bot to add a conflict label.
- `sync-upstream-staging.yml`: keep the existing staging sync and its manual trigger. A Git conflict still needs a normal sync PR; do not discard fork commits to resolve it.
- `repository-bundle.yml`: keep manual and owner-requested snapshot artifacts.
- Upstream issue and PR administration (including stale closing, automatic comments, project synchronization, and conflict labels) and upstream npm publishing do not run on this fork. Upstream Docker publishing already excludes forks. No new publishing destination is configured.

Apply the same workflow-only changes to both `staging` and the default branch `release`: scheduled and issue events use the default branch, while PR-target events use the PR base. Keep the small fork guards when syncing upstream workflow files. Verify the new PR runs and old jobs are skipped; historical failures remain on previous runs.
