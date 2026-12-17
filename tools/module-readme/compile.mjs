/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Builds the example that each README shows.
 *
 *  - a crate that stands alone: `cargo run --example`, or its doc tests, in place;
 *  - a crate of the Tap: its sources are copied into `modules/` of the Tap's checkout (--tap: one that you may write), and
 *    the example builds there;
 *  - docs/example.rs: a small crate in the temporary folder, with the line `// Cargo: …` of the example as its dependency;
 *  - docs/example.ts: `tsc --noEmit` with the settings of the XTM.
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
  const run = (name, cmd, args, opts = {}) => {
    const r = spawnSync(cmd, args, { encoding: 'utf8', env: { ...process.env, CARGO_TARGET_DIR: work }, ...opts });
    if (r.status) { bad++; console.log(`${name}: the example does NOT build\n${`${r.stdout}${r.stderr}`.trim().split('\n').slice(-25).join('\n')}`); } else console.log(`${name}: the example builds${args[0] === 'run' ? ` and says: ${r.stdout.trim().split('\n').pop().slice(0, 100)}` : ''}`);
  };
  for (const r of picked) {
    const dir = join(xtm, r.path), own = crates(dir), ex = exampleOf(dir, own);
    if (!ex) { console.log(`${r.path}: no example`); continue; }
    const c = own.find((x) => ex.file.startsWith(`${x.dir}/`));
    if (c) {
      // a plugin with the feature vst: its DSP alone. Why: the window of a plugin wants the X11 libraries for developers
      const how = [...(ex.name ? ['--example', ex.name] : ['--doc']), ...(/^default = \["vst"\]/m.test(readFileSync(join(dir, c.dir, 'Cargo.toml'), 'utf8')) ? ['--no-default-features'] : [])];
      if (c.standalone) run(r.path, 'cargo', [ex.name ? 'run' : 'test', '-q', '--manifest-path', join(dir, c.dir, 'Cargo.toml'), ...how]);
      else {
        const to = join(tap, 'modules', r.path.split('/').pop(), c.dir);
        if (!existsSync(to)) { bad++; console.log(`${r.path}: not in ${tap}/modules`); continue; }
        cpSync(join(dir, c.dir), to, { recursive: true });
        run(r.path, 'cargo', [ex.name ? 'build' : 'test', '-q', '-p', c.name, ...how], { cwd: tap, env: { ...process.env } });
      }
    } else if (ex.lang === 'rust') {
      const at = join(tmpdir(), `module-readme-example-${process.pid}`);
      mkdirSync(join(at, 'src'), { recursive: true });
      writeFileSync(join(at, 'Cargo.toml'), `[package]\nname = "use_it"\nversion = "0.0.0"\nedition = "2021"\n\n[workspace]\n\n[dependencies]\n${cargoLines(ex.text)}\n`);
      writeFileSync(join(at, 'src/main.rs'), readFileSync(join(dir, ex.file), 'utf8'));
      run(r.path, 'cargo', ['run', '-q'], { cwd: at });
      rmSync(at, { recursive: true, force: true });
    } else {
      const conf = join(xtm, `tsconfig.example-${process.pid}.json`);
      writeFileSync(conf, JSON.stringify({ extends: './tsconfig.json', include: ['src/**/*.d.ts', `${r.path}/${ex.file}`] }));
      run(r.path, 'npx', ['tsc', '--noEmit', '-p', conf], { cwd: xtm });
      rmSync(conf);
    }
  }
  return bad;
}
