/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Builds the example that each README shows.
 *
 *  - a crate that stands alone: `cargo run --example`, or its document tests, in place;
 *  - a crate of the Tap: its sources are copied into `modules/` of the Tap's checkout (--tap: one that you may write), and
 *    the example builds there;
 *  - docs/example.rs: a small crate in the temporary folder, with the line `// Cargo: …` of the example as its dependency;
 *  - docs/example.ts: `tsc --noEmit` with the settings of the XTM (Ward-Beck XTM console).
 *
 * Used by: ../module-readme.mjs (`--compile`).
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cargoLines, exampleOf } from './parts.mjs';
import { crates } from './source.mjs';

/** Gives the number of examples that do not build. */
export async function compile({ xtm, tap, picked }) {
  let bad = 0;
  const work = process.env.CARGO_TARGET_DIR ?? join(tmpdir(), 'module-readme-target');
  const run = (name, command, argumentList, options = {}) => {
    const result = spawnSync(command, argumentList, { encoding: 'utf8', env: { ...process.env, CARGO_TARGET_DIR: work }, ...options });
    if (result.status) { bad++; console.log(`${name}: the example does NOT build\n${`${result.stdout}${result.stderr}`.trim().split('\n').slice(-25).join('\n')}`); } else console.log(`${name}: the example builds${argumentList[0] === 'run' ? ` and says: ${result.stdout.trim().split('\n').pop().slice(0, 100)}` : ''}`);
  };
  for (const repository of picked) {
    const directory = join(xtm, repository.path), own = crates(directory), ex = exampleOf(directory, own);
    if (!ex) { console.log(`${repository.path}: no example`); continue; }
    const crate = own.find((candidate) => ex.file.startsWith(`${candidate.dir}/`));
    if (crate) {
      // a plugin with the feature vst: its DSP (Digital Signal Processing) alone. Why: the window of a plugin wants the X11 libraries for developers
      const how = [...(ex.name ? ['--example', ex.name] : ['--doc']), ...(/^default = \["vst"\]/m.test(readFileSync(join(directory, crate.dir, 'Cargo.toml'), 'utf8')) ? ['--no-default-features'] : [])];
      if (crate.standalone) run(repository.path, 'cargo', [ex.name ? 'run' : 'test', '-q', '--manifest-path', join(directory, crate.dir, 'Cargo.toml'), ...how]);
      else {
        const to = join(tap, 'modules', repository.path.split('/').pop(), crate.dir);
        if (!existsSync(to)) { bad++; console.log(`${repository.path}: not in ${tap}/modules`); continue; }
        cpSync(join(directory, crate.dir), to, { recursive: true });
        run(repository.path, 'cargo', [ex.name ? 'build' : 'test', '-q', '-p', crate.name, ...how], { cwd: tap, env: { ...process.env } });
      }
    } else if (ex.lang === 'rust') {
      const at = join(tmpdir(), `module-readme-example-${process.pid}`);
      mkdirSync(join(at, 'src'), { recursive: true });
      writeFileSync(join(at, 'Cargo.toml'), `[package]\nname = "use_it"\nversion = "0.0.0"\nedition = "2021"\n\n[workspace]\n\n[dependencies]\n${cargoLines(ex.text)}\n`);
      writeFileSync(join(at, 'src/main.rs'), readFileSync(join(directory, ex.file), 'utf8'));
      run(repository.path, 'cargo', ['run', '-q'], { cwd: at });
      rmSync(at, { recursive: true, force: true });
    } else {
      const configurationFile = join(xtm, `tsconfig.example-${process.pid}.json`);
      writeFileSync(configurationFile, JSON.stringify({ extends: './tsconfig.json', include: ['src/**/*.d.ts', `${repository.path}/${ex.file}`] }));
      run(repository.path, 'npx', ['tsc', '--noEmit', '-p', configurationFile], { cwd: xtm });
      rmSync(configurationFile);
    }
  }
  return bad;
}
