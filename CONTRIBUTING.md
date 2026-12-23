# Contributing to @zaytra/ga

Use Node.js 24 and npm for development. The published package supports Node.js 18
and later. Run `npm ci` with the committed `package-lock.json`, then `npm run check`.
This checks language, pending release notes, lint, formatting, types, unit tests
and both entry points in a freshly packed archive. Use `npm run test:coverage`
for coverage.

## Language

Write code, documentation, tests, commits and pull requests in English.
`npm run lint:language` checks tracked and new non-ignored files for non-Latin letters,
including Unicode escapes. It cannot distinguish languages that use the Latin
alphabet. For genuine Unicode test data, document a narrow exception in
`.language-allowlist` with the path and a regular expression matching only the
relevant lines. The PR language workflow checks commit messages, the title and
the description, including edits.

## Changesets

Run `npm run changeset` for changes to published source, build configuration,
package metadata, README or license. Choose a patch, minor or major bump for
`@zaytra/ga`. Describe the effect on users in at least 20 characters and include
migration instructions for breaking changes. Commit the new `.changeset/*.md`
with the change. Test-only and workflow-only changes need no note.

After staging new files, run `npm run changeset:check -- --base origin/main`
against an up-to-date base. Leave version numbers and the changelog to the
version PR.

## Release setup

- Allow GitHub Actions to create pull requests. If the version PR requires
  checks triggered by a separate identity, configure the optional
  `CHANGESETS_TOKEN` with contents and pull request write access.
- Before merging the first version PR, ensure the npm organization controls
  `@zaytra/ga`. If the package has no settings page yet, a maintainer must
  bootstrap the name with a distinct prerelease under a non-default tag.
  Configure [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/)
  for GitHub Actions, owner `zaytra-labs`, repository `ga`, workflow
  `release.yml`, with permission to publish. The workflow uses OIDC without
  an npm token. Plan the first release within npm's validation window.

On `main`, the Release workflow opens or updates the **Version packages** PR.
Review its version, lockfile and changelog. Merging it runs the package checks
and publishes the new version to npm, pushes the version tag and creates a
GitHub release. Manual dispatch on `main` retries the same workflow and can
publish an unpublished version. Use `npm run test:package` for local verification.
