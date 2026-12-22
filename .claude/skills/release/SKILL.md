---
name: release
description: Publish a new version of Herotactics on GitHub Pages – version, changelog, tag, deploy, check of the live site. Use when the user says "Release", "veröffentlichen", "Version taggen", "live stellen".
---

# Release

Argument: `major | minor | patch` (default: `minor` if there is a `feat` since the last tag, otherwise `patch`).
Starting this skill is the consent to commit, tag and push **this one release**.

**Stop and ask if:** the workflow `.github/workflows/pages.yml` doesn't exist yet (Phase 1), Pages is not switched on, the branch isn't
`main`, there are uncommitted changes, or `npm run check` fails.

1. `git pull --ff-only`, `npm run check`.
2. Saves: can the new version load one from the last release (migration test green)? If not, no release.
3. `npm version <kind> --no-git-tag-version`. `CHANGELOG.md`: new section, written for players, not from commit messages.
4. `git commit -m "chore(release): vX.Y.Z"`, `git tag vX.Y.Z`.
5. `node scripts/agent/release-push.mjs`: pushes `main`, then the tag (only the tag deploys), waits for the workflow and for the new
   version on the live site. Error = not released: fix the cause, run again.
6. Skill `session-end`. Report: address, version, what to try out. Existing players see the update on the title screen.

**Taking it back:** never move or delete a published tag. Revert the change and release a patch version.
