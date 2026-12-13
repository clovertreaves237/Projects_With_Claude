// Publishes the latest local commit to GitHub, inside the ClovertDevRader/ folder of the repository
// (https://github.com/clovertreaves237/Projects_With_Claude). Everything else in that repository is kept.
//   git add -A && git commit -m "What changed"
//   npm run push
//
// How: this folder's own history stays local. Each push adds one commit on GitHub's main branch whose
// ClovertDevRader/ folder is exactly your latest local commit. Use this instead of a plain `git push`.
import { execFileSync } from 'node:child_process';

const REMOTE = 'origin';
const BRANCH = 'main';
const PREFIX = 'ClovertDevRader';
const git = (args, input) => execFileSync('git', args, { encoding: 'utf8', input, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'inherit'] }).trim();

if (git(['status', '--porcelain'])) {
  console.error('You have uncommitted changes. Commit them first:\n  git add -A && git commit -m "What changed"');
  process.exit(1);
}

console.log(`Fetching ${REMOTE}/${BRANCH}…`);
git(['fetch', '--quiet', REMOTE, BRANCH]);
const base = git(['rev-parse', `${REMOTE}/${BRANCH}`]);
const local = git(['rev-parse', 'HEAD^{tree}']);

// The remote's top level, with ClovertDevRader/ replaced by this project's latest commit.
const entries = git(['ls-tree', base]).split('\n').filter(Boolean).filter((l) => l.split('\t')[1] !== PREFIX);
entries.push(`040000 tree ${local}\t${PREFIX}`);
const tree = git(['mktree'], `${entries.join('\n')}\n`);
if (tree === git(['rev-parse', `${base}^{tree}`])) { console.log(`GitHub already has this version in ${PREFIX}/. Nothing to push.`); process.exit(0); }

const message = git(['log', '-1', '--format=%B', 'HEAD']);
const commit = git(['commit-tree', tree, '-p', base], message);
console.log(`Pushing to ${REMOTE}/${BRANCH} (${PREFIX}/)…`);
execFileSync('git', ['push', REMOTE, `${commit}:refs/heads/${BRANCH}`], { stdio: 'inherit' });
console.log(`Done: https://github.com/clovertreaves237/Projects_With_Claude/tree/${BRANCH}/${PREFIX}`);
