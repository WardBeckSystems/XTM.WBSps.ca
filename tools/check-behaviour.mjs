/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
// The behaviour register of the modules (docs/MASTER-GUIDE.md). It reads the source of each folder with a module.json and
// counts what the module has (lists, lists of lists, rings, name keyboards) and what it still owes to the guide (debts).
//   node tools/check-behaviour.mjs           fails when a debt of a module is larger than in docs/module-behaviour.json
//   node tools/check-behaviour.mjs --update  writes docs/module-behaviour.json
// A missing source (XTM (Ward-Beck XTM console) issue 444): `flowPickers` names the pickers of a module that follow the
// one rule (the fixed names in its calls of flowOptions, heldPick, heldOption, heldIn and heldOptionIn, src/modules/flow-options.ts).
// The debt `ownFlowPicks` counts the places where a module searches a list of flows by id with its own code. The entry
// CONSOLE covers `src`, which has no module.json.
// Why a count that may only go down: the modules change to the guide one at a time; no module may go the other way.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const registerFile = join(root, 'docs/module-behaviour.json');
const SKIPPED = new Set(['node_modules', 'dist', 'target', 'test', 'vendor', 'public', 'member-builds']);
/** The two blink times of the guide, in seconds: act now, hard fault. A slower change is a smooth pulse, not a blink. */
const BLINK_SECONDS = [0.5, 0.25];

/** Gives the source files below `folder`, not below a folder that is a module itself. */
function sources(folder, top = true) {
  if (!top && existsSync(join(folder, 'module.json'))) return [];
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return SKIPPED.has(entry.name) || entry.name.startsWith('.') ? [] : sources(path, false);
    return /\.(ts|js|css|html)$/.test(entry.name) && !/\.(d\.ts|min\.js)$/.test(entry.name) ? [path] : [];
  });
}

/** Gives the folders that hold a module.json, two levels deep. */
function moduleFolders(folder = root, depth = 0) {
  return readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isDirectory() && !SKIPPED.has(entry.name) && !entry.name.startsWith('.')).flatMap((entry) => {
    const path = join(folder, entry.name);
    return [...(existsSync(join(path, 'module.json')) ? [path] : []), ...(depth < 1 ? moduleFolders(path, depth + 1) : [])];
  });
}

const count = (text, pattern) => (text.match(pattern) ?? []).length;
/** A search of a list of flows by id that is a module's own code: `flows.some((flow) => flow.id === …)`, `.find(…)`. */
const OWN_FLOW_PICK = /\bflows(?:\(\))?\.(?:some|find)\(\s*\(?\w+\)?\s*=>\s*\w+\.(?:id|flow_id)\s*===/g;

/** Gives what one module has and what it owes. */
function measure(folder) {
  const files = sources(folder).map((path) => ({ path, text: readFileSync(path, 'utf8') }));
  const code = files.filter((file) => !file.path.endsWith('.css')).map((file) => file.text).join('\n');
  const styles = files.filter((file) => file.path.endsWith('.css'));
  const blinks = styles.flatMap((file) => [...file.text.matchAll(/animation\s*:\s*([^;}]+)/g)].map((match) => match[1]).filter((value) => /steps?[(-]/.test(value) && /infinite/.test(value)).map((value) => ({ value, file })));
  return {
    has: {
      lists: count(code, /<select\b|openDotMenu\(/g),
      listsOfLists: count(code, /<optgroup\b|flattenChoices\(/g),
      rings: count(code, /\bstepHtml\(/g),
      nameKeyboards: count(code, /\bopenDotKeyboard\(/g),
      contract: /module-behaviour/.test(code),
      flowPickers: [...new Set([...code.matchAll(/\b(?:flowOptions|heldPick|heldOption|heldIn|heldOptionIn)\(\s*'([^']+)'/g)].map((match) => match[1]))].sort(),
    },
    debts: {
      browserPrompts: count(code, /(?<![\w.])prompt\(|window\.prompt\(/g),
      nativeTextFields: count(code, /<textarea\b|<input\b(?![^>]*type=["'](?:hidden|file|range|checkbox|radio|color)["'])/g),
      otherBlinkTimes: blinks.filter(({ value }) => { const seconds = /(?<![\w-])(\d*\.?\d+)s\b/.exec(value); return !!seconds && !BLINK_SECONDS.includes(Number(seconds[1])); }).length,
      blinkFilesWithNoReducedMotion: new Set(blinks.filter(({ file }) => !file.text.includes('prefers-reduced-motion')).map(({ file }) => file.path)).size,
      // a health colour that the module paints itself: colour says the function now (XTM (Ward-Beck XTM console) #428), so this may only fall
      ownStateColours: count(files.map((file) => file.text).join('\n'), /var\(--health-(?:dead|degraded|caution|nominal)\b|\bLAMP_HUE\b|\bDOT_INK\b/g),
      ownFlowPicks: count(code, OWN_FLOW_PICK),
    },
  };
}

const found = Object.fromEntries([...moduleFolders().map((folder) => [folder.slice(root.length + 1), measure(folder)]), ['CONSOLE', measure(join(root, 'src'))]].sort(([left], [right]) => left.localeCompare(right)));
const total = (register, name) => Object.values(register).reduce((sum, module) => sum + module.debts[name], 0);
const debtNames = ['browserPrompts', 'nativeTextFields', 'otherBlinkTimes', 'blinkFilesWithNoReducedMotion', 'ownStateColours', 'ownFlowPicks'];

if (process.argv.includes('--update')) {
  writeFileSync(registerFile, `${JSON.stringify(found, null, 1)}\n`);
  console.log(`check-behaviour: ${Object.keys(found).length} modules written; ${debtNames.map((name) => `${name} ${total(found, name)}`).join(', ')}`);
} else {
  const register = JSON.parse(readFileSync(registerFile, 'utf8'));
  const worse = Object.entries(found).flatMap(([module, measured]) => debtNames.filter((name) => measured.debts[name] > (register[module]?.debts[name] ?? 0)).map((name) => `  ${module}: ${name} ${register[module]?.debts[name] ?? 0} -> ${measured.debts[name]}`));
  if (worse.length) {
    console.error(`check-behaviour: ${worse.length} module debt(s) grew (docs/MASTER-GUIDE.md):\n${worse.join('\n')}`);
    process.exit(1);
  }
  console.log(`check-behaviour: ${Object.keys(found).length} modules, no debt grew`);
}
