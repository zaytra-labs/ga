import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import readChangesets from '@changesets/read';

const manifest = JSON.parse(readFileSync('package.json', 'utf8'));
const notes = await readChangesets(process.cwd());
for (const { id, releases, summary } of notes) {
  if (
    releases.length !== 1 ||
    releases[0].name !== manifest.name ||
    !['patch', 'minor', 'major'].includes(releases[0].type) ||
    summary.trim().length < 20 ||
    /\b(todo|tbd|wip|placeholder)\b/i.test(summary)
  ) {
    throw new Error(
      `.changeset/${id}.md needs a patch, minor or major bump for ${manifest.name} and a user-facing summary of at least 20 characters.`
    );
  }
}

const [flag, base] = process.argv.slice(2);
if (flag) {
  if (flag !== '--base' || !base || base.startsWith('-')) {
    throw new Error('Usage: npm run changeset:check -- --base <git ref>');
  }
  checkDiff(base);
}
console.log(`Validated ${notes.length} pending changeset(s).`);

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' });
}

function checkDiff(ref) {
  const diff = (filter) =>
    git(
      'diff',
      '--name-only',
      '--no-renames',
      '-z',
      '--diff-filter=' + filter,
      ref,
      '--'
    )
      .split('\0')
      .filter(Boolean);
  const untracked = git('ls-files', '--others', '--exclude-standard', '-z')
    .split('\0')
    .filter(Boolean);
  const files = [...diff('ACDMRTUXB'), ...untracked];
  const added = new Set([...diff('A'), ...untracked]);
  const deleted = diff('D').filter((file) =>
    /^\.changeset\/[^/]+\.md$/.test(file)
  );
  const previous = JSON.parse(git('show', `${ref}:package.json`));

  // Check the generated diff itself. A branch name alone cannot exempt a PR.
  if (previous.version !== manifest.version || deleted.length) {
    const allowed = new Set([
      'package.json',
      'package-lock.json',
      'CHANGELOG.md',
      ...deleted,
    ]);
    const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
    if (
      !deleted.length ||
      notes.length ||
      previous.version === manifest.version ||
      !isDeepStrictEqual(
        { ...previous, version: manifest.version },
        manifest
      ) ||
      !files.every((file) => allowed.has(file)) ||
      !files.includes('CHANGELOG.md') ||
      !readFileSync('CHANGELOG.md', 'utf8')
        .split('\n')
        .includes(`## ${manifest.version}`) ||
      lock.version !== manifest.version ||
      lock.packages[''].version !== manifest.version
    ) {
      throw new Error(
        'Only the generated version PR may bump the version and consume changesets.'
      );
    }
    return;
  }

  const packaged = files.some(
    (file) =>
      /^(README\.md|LICENSE|package\.json|tsconfig\.json|vite\.config\.mjs|\.npmignore)$/.test(
        file
      ) ||
      (file.startsWith('src/') && !/\.(test|spec)\.tsx?$/.test(file))
  );
  const hasNewNote = notes.some(({ id }) => added.has(`.changeset/${id}.md`));
  if (packaged && !hasNewNote) {
    throw new Error(
      'Include a new changeset for the package change. Run npm run changeset.'
    );
  }
  if (!packaged && hasNewNote) {
    throw new Error(
      'Include the package change in the same PR as its changeset.'
    );
  }
}
