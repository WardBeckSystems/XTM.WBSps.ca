#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * publish-results.mjs: after a deploy's checks, stores the new or changed results in each module repository.
 *
 * For each repository with a new or changed result of today's files (tools/proofs.mjs store): one commit that holds only
 * test/results/, made on the tip of the repository's default branch without touching its working tree, and pushed (never
 * forced). The XTM (Ward-Beck XTM console) pointer moves only when the repository was at that tip. Places come before
 * the Placements repository, which records their pointers. A refusal or a fault of one repository is printed and the
 * others go on: the exit status is 0, so that a deploy never fails for this. One git command runs at a time.
 *
 * Usage: node tools/publish-results.mjs [--dry-run] [--root <XTM folder>]
 *     --dry-run   say what would be written; no commit, no push
 * Reads:   the store (XTM_PROOFS_DIR), each repository's committed test/results/proof.json
 * Writes:  commits in the module repositories and in the XTM, and pushes them
 * Related: tools/proofs.mjs, tools/deploy-xtm.sh, tools/check-publish-results.mjs
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { ROOT, createProofs, mergedProof } from './proofs.mjs';

const RESULTS = 'test/results';
const MESSAGE = 'Test results: stored by a deploy\'s checks';

/** One git command: { ok, out, error }. It never asks for a password: a refusal is an answer. */
function git(directory, argumentList, { input, environment } = {}) {
  const run = spawnSync('git', ['-C', directory, '-c', 'submodule.recurse=false', ...argumentList],
    { encoding: 'utf8', input, maxBuffer: 1 << 26, timeout: 120_000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', ...environment } });
  return { ok: run.status === 0, out: (run.stdout ?? '').trim(), error: (run.stderr ?? '').trim().split('\n').filter(Boolean).slice(-2).join(' | ') };
}

const submodulePaths = (directory) => (existsSync(join(directory, '.gitmodules'))
  ? [...readFileSync(join(directory, '.gitmodules'), 'utf8').matchAll(/^\s*path\s*=\s*"?(.+?)"?\s*$/gm)].map((match) => match[1]) : []);

const show = (directory, commit, path) => { const found = git(directory, ['show', `${commit}:${path}`]); return found.ok ? found.out : null; };

/** A commit on `parent` that changes these files and pointers only, or null when the tree would be the same. */
function commitOn(directory, parent, files, pointers) {
  const scratch = mkdtempSync(join(tmpdir(), 'xtm-results-'));
  const environment = { GIT_INDEX_FILE: join(scratch, 'index') };
  const must = (argumentList, options = {}) => {
    const run = git(directory, argumentList, { environment, ...options });
    if (!run.ok) throw new Error(`git ${argumentList[0]}: ${run.error}`);
    return run.out;
  };
  try {
    must(['read-tree', parent]);
    for (const [path, content] of files) must(['update-index', '--add', '--cacheinfo', `100644,${must(['hash-object', '-w', '--stdin'], { input: content })},${path}`]);
    for (const [path, commit] of pointers) must(['update-index', '--add', '--cacheinfo', `160000,${commit},${path}`]);
    const tree = must(['write-tree']);
    if (tree === must(['rev-parse', `${parent}^{tree}`])) return null;
    return must(['commit-tree', tree, '-p', parent, '-m', `${MESSAGE} [skip ci]`]);
  } finally { rmSync(scratch, { recursive: true, force: true }); }
}

/**
 * One module repository. pointers: the places that moved inside it. Returns { moved: the new commit for the parent's
 * pointer or null, state: 'unchanged' | 'stored' | 'left' | 'refused', why }.
 */
function publishRepository(directory, recorded, owner, records, pointers, dryRun) {
  const head = git(directory, ['rev-parse', 'HEAD']).out;
  // nothing new against the checkout: no network, nothing rewritten
  if (!mergedProof(owner, show(directory, head, `${RESULTS}/proof.json`), records) && !pointers.length) return { moved: null, state: 'unchanged' };
  // (the command's answer is trimmed, so the path is what follows the status letters, not a fixed column)
  const dirty = git(directory, ['status', '--porcelain', '--untracked-files=all', '--ignore-submodules=all']).out.split('\n')
    .filter((line) => line && !line.trim().replace(/^\S+\s+/, '').startsWith(`${RESULTS}/`));
  if (dirty.length) return { moved: null, state: 'left', why: `uncommitted changes (${dirty[0].trim()}): the results are of files that are not committed` };
  const fetched = git(directory, ['fetch', '-q', '--no-recurse-submodules', 'origin']);
  if (!fetched.ok) return { moved: null, state: 'refused', why: `fetch: ${fetched.error}` };
  const named = git(directory, ['rev-parse', '--abbrev-ref', 'origin/HEAD']);
  const branch = named.ok ? named.out.replace(/^origin\//, '') : 'main';
  const tip = git(directory, ['rev-parse', `origin/${branch}`]).out;
  // commits of the checkout that are not on the branch: source work is not pushed for them; results alone (an earlier
  // publish that met newer results on the branch) are passed by: the store holds them
  if (!git(directory, ['merge-base', '--is-ancestor', head, tip]).ok) {
    const own = git(directory, ['log', '--format=', '--name-only', `${tip}..${head}`]).out.split('\n').filter(Boolean);
    if (own.some((path) => !path.startsWith(`${RESULTS}/`))) return { moved: null, state: 'left', why: `commits that are not on origin/${branch}` };
  }
  let commit, atTip, files, onto = tip;
  for (let attempt = 0; ; attempt++) {
    // made on the branch's own tip, from its own proof: newer results there stay, and nothing has to be merged by git
    atTip = head === onto && head === recorded;
    const merged = mergedProof(owner, show(directory, onto, `${RESULTS}/proof.json`), records);
    files = merged ? [[`${RESULTS}/proof.json`, merged.json], [`${RESULTS}/RESULTS.md`, merged.markdown]] : [];
    if (dryRun) return { moved: null, state: files.length ? 'stored' : 'unchanged', why: `dry run${atTip ? ', the pointer would move' : ''}` };
    commit = commitOn(directory, onto, files, atTip ? pointers : []);
    if (!commit) return { moved: null, state: 'unchanged' };
    const pushed = git(directory, ['push', '-q', 'origin', `${commit}:refs/heads/${branch}`]);
    if (pushed.ok) break;
    // the branch moved between the fetch and the push: once more on the new tip
    const again = attempt === 0 && git(directory, ['fetch', '-q', '--no-recurse-submodules', 'origin']).ok ? git(directory, ['rev-parse', `origin/${branch}`]).out : onto;
    if (again === onto) return { moved: null, state: 'refused', why: `push: ${pushed.error}` };
    onto = again;
  }
  if (!atTip) return { moved: null, state: 'stored', why: `pointer left: the checkout was not at origin/${branch}` };
  // the checkout follows only forward, and only then does the pointer move
  // (a run by hand may have left these two generated files: the store holds their results, so they give way)
  for (const [path] of files) { rmSync(join(directory, path), { force: true }); git(directory, ['checkout', '-q', 'HEAD', '--', path]); }
  const followed = git(directory, ['merge', '-q', '--ff-only', commit]);
  return followed.ok ? { moved: commit, state: 'stored' } : { moved: null, state: 'stored', why: `pointer left: ${followed.error}` };
}

export function publish({ root = ROOT, dryRun = false, say = console.log, records } = {}) {
  const proofs = createProofs({ root });
  const recordsOf = records ?? ((owner) => proofs.storedRecords(owner));
  const counts = { stored: 0, unchanged: 0, left: 0, refused: 0 };
  const attempt = (owner, directory, parent, child, pointers) => {
    let result;
    try {
      const recorded = git(parent, ['rev-parse', `HEAD:${child}`]).out;
      result = publishRepository(directory, recorded, owner, recordsOf(owner), pointers, dryRun);
    } catch (failure) { result = { moved: null, state: 'refused', why: failure.message }; }
    counts[result.state]++;
    if (result.state !== 'unchanged') say(`  ${result.state.padEnd(7)} ${owner}${result.why ? `  ${result.why}` : ''}`);
    return result.moved;
  };
  const moved = [];
  for (const path of submodulePaths(root)) {
    const directory = join(root, path);
    if (!existsSync(join(directory, '.git'))) continue;
    // the places first: their pointers belong to the repository that holds them
    const places = submodulePaths(directory).filter((child) => existsSync(join(directory, child, '.git')))
      .map((child) => [child, attempt(`${path}/${child}`, join(directory, child), directory, child, [])]).filter(([, commit]) => commit);
    if (attempt(path, directory, root, path, places)) moved.push(path);
  }
  // the views that no module owns keep their results in the XTM itself
  const shell = mergedProof('', existsSync(join(root, RESULTS, 'proof.json')) ? readFileSync(join(root, RESULTS, 'proof.json'), 'utf8') : null, recordsOf(''));
  const paths = [...moved];
  if (shell && !dryRun) {
    proofs.commitRecords('', recordsOf(''));
    paths.push(`${RESULTS}/proof.json`, `${RESULTS}/RESULTS.md`);
  }
  if (paths.length) {
    const added = git(root, ['add', '--', ...paths]);
    const committed = added.ok && git(root, ['commit', '-q', '-m', MESSAGE, '--', ...paths]);
    if (!committed?.ok) say(`  XTM commit failed: ${committed?.error ?? added.error}`);
    else {
      let pushed = git(root, ['push', '-q', 'origin', 'HEAD']);
      if (!pushed.ok) {
        // someone pushed meanwhile: once more on top of theirs, never forced
        if (git(root, ['pull', '-q', '--rebase', '--autostash', '--no-recurse-submodules']).ok) pushed = git(root, ['push', '-q', 'origin', 'HEAD']);
        else {
          // the same pointer or result changed on both sides: theirs stands. The rebase is undone and this commit taken
          // back, so that the next deploy's pull is clean; the module repositories hold the results already
          git(root, ['rebase', '--abort']);
          git(root, ['reset', '-q', '--keep', 'HEAD~1']);
          say('  XTM pointers not moved: origin changed the same ones; the results are in the module repositories');
          moved.length = 0;
          pushed = { ok: true };
        }
      }
      if (!pushed.ok) say(`  XTM push refused (the commit stays here for the next push): ${pushed.error}`);
    }
  }
  say(`Test results: stored in ${counts.stored}, unchanged ${counts.unchanged}, left ${counts.left}, refused ${counts.refused}; XTM pointers moved ${moved.length}`);
  return { ...counts, moved };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values: options } = parseArgs({ options: { 'dry-run': { type: 'boolean' }, root: { type: 'string' } } });
  try { publish({ root: options.root ? resolve(options.root) : ROOT, dryRun: !!options['dry-run'] }); } catch (failure) { console.log(`Test results not stored: ${failure.message}`); }
}
