/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The made parts of a module README, from the cards, the facts and the source. A part with nothing to say is ''.
 *
 * Why apart from render.mjs: that file knows the order and the markers, this one knows what each part says.
 *
 * Used by: ../module-readme.mjs.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { isDevice } from '../build-module-cards.mjs';
import { fold, json, table } from './render.mjs';
import { manualEntries, manualText, STEPS_IN_MANUAL } from './manual.mjs';
import { shortName } from '../module-name.mjs';
import { crates, dataHooks, files, firstSentence, rustItems, rustLatency, typescriptExports, usedBy } from './source.mjs';

const GITHUB = 'https://github.com/';
const LIVE = 'https://xtm.wbsps.ca/';
const TAP_REPOSITORY = 'WardBeckSystems/Ward-Beck-Audio-Tap';
const CORE_REPOSITORY = 'WardBeckSystems/Ward-Beck-Plugin-Core';
const list = (items, word = 'and') => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${word} ${items.at(-1)}`);
const unique = (items, by = (item) => item) => [...new Map(items.map((item) => [by(item), item])).values()];

/** The name of a card for a reader: "M425 Trim Module". */
export const cardName = (card) => (card.model ? `${card.model} ${card.name}` : card.name);
/** The file name of the picture of card `i`: the first is front.png, the others have the model in their name. */
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const frontFile = (cards, index) => {
  const card = cards[index];
  if (index === 0) return 'front.png';
  const twice = card.model && (card.foot || cards.filter((item) => item.model === card.model).length > 1);
  return `front-${slug(card.model ?? card.name)}${twice ? `-${slug([card.foot].flat()[0] ?? card.name)}` : ''}.png`;
};
/** The key of a face in facts.json. Why not the repository: a repository can get a new name. */
export const faceKey = (card) => [card.view, card.model ?? '', card.name].join('|');
export const coreKey = (core) => `${core.repo}/${core.path}`;
/** The insert id of a card (a module of /api/racks), or null. */
const insertOf = (card, facts) => { const id = card.engine?.plugin === 'racks' ? String(card.engine.device ?? '').replace(/\.?\*$/, '') : null; return id && facts.inserts[id] ? id : null; };
/** The names of the Tap plugins that the crates of this repository are. */
function ownPlugins(directory) {
  return crates(directory).flatMap((card) => files(join(directory, card.dir, 'src'), '.rs')).flatMap((file) => [...readFileSync(file, 'utf8').split(/#\[cfg\(test\)\]/)[0].matchAll(/impl (?:wbs_plugin::)?Plugin for [\s\S]*?fn name\(&self\)[^{]*\{\s*"([\w-]+)"/g)].map((match) => match[1]));
}
/** "wbs-cld-15" → "wbs-cld-<n>": one line for flows that differ in a number only. */
const flowNames = (items) => unique(items.map((file) => file.replace(/-\d+(?=-|$)/g, '-<n>')));

/** Where a console meter is held: it has no number plate (src/modules/meter-spots.ts). */
const HOLD = { M405: 'Hold the case under the needle', M433: 'Hold the case under the needle', 'POD-22': 'Hold the end of the scale, at PK,' };
/** All parts of the README of one repository. */
export function made({ xtm, dir: directory, path, repo: repository, card, facts, lineage }) {
  const cards = card.modules;
  const own = crates(directory);
  const plugins = unique([...ownPlugins(directory), ...cards.map((card) => card.engine?.plugin)].filter((plugin) => plugin && plugin !== 'racks' && facts.plugins[plugin]));
  const mine = new Set(ownPlugins(directory));
  const inserts = unique(cards.map((card) => insertOf(card, facts)).filter(Boolean));
  const faces = cards.map((card) => facts.faces?.[faceKey(card)]).filter(Boolean);
  const faceOf = (card) => faces.find((file) => file.model === card.model && file.name === card.name) ?? null;
  const viewOf = (card) => `${card.view}${faceOf(card)?.tab > 1 ? `-${faceOf(card).tab}` : ''}`;
  const picture = (name) => existsSync(join(directory, 'docs', name));
  const git = `${GITHUB}${repository}`;
  const several = cards.length > 1;
  const byModel = {};

  // what it is
  const arch = (card) => {
    const at = (key) => (key.repo ? (key.path ? `[${key.path.split('/').pop()}](${GITHUB}${key.repo}/tree/main/${key.path})` : `[${key.repo.split('/').pop().split('.')[0]}](${GITHUB}${key.repo})`) : key.page ? `[${key.page.split('/').filter(Boolean).pop()}](https://wbsps.ca/${key.page.replace(/^\//, '')})` : lineage[key]?.github ? `[${key}](${lineage[key].github})` : key === 'unpublished' ? 'no public document' : key);
    return card.archive ? at(card.archive) : card.from ? `new; from ${at(card.from)}` : 'new module';
  };
  const coreLink = (card) => (card.core ? `[${card.core.crate ?? card.core.path}](${GITHUB}${card.core.repo}/${/\.\w+$/.test(card.core.path) ? 'blob' : 'tree'}/main/${card.core.path})` : '–');
  byModel.top = cards.length
    ? table(['Module', 'What it does', 'Live module', 'Archive document', 'Core code'], cards.map((card) => [`**${cardName(card)}**`, card.does, card.view ? `[#${viewOf(card)}](${LIVE}#${viewOf(card)})` : '–', arch(card), coreLink(card)]))
    : `No module of its own: ${String(card.why ?? '').replace(/\.?$/, '.')}`;

  // the manual, the same words as the help in the console
  byModel.manual = manualText(manualEntries(directory));

  // the pictures
  const fronts = cards.map((card, index) => [card, frontFile(cards, index)]).filter(([, file]) => picture(file));
  const image = (file, alternativeText, size) => `<img src="docs/${file}" alt="${alternativeText.replace(/"/g, '&quot;')}" ${size}>`;
  // a meter is wider than high: the size of a PNG (Portable Network Graphics) is at byte 16 of the file
  const wide = (file) => { const bytes = readFileSync(join(directory, 'docs', file)); return bytes.readUInt32BE(16) > bytes.readUInt32BE(20) * 1.3; };
  byModel.front = fronts.map(([card, file]) => image(file, `The front of the ${cardName(card)}`, wide(file) ? 'width="560"' : `height="${several ? 420 : 560}"`)).join('\n');
  byModel.bucket = picture('bucket.png') ? image('bucket.png', ['M405', 'M433', 'POD-22'].includes(cards[0]?.model) ? 'The meters of the XTM, above its buckets' : `The whole bucket: ${cards[0] ? `${cards[0].view.toUpperCase()} in the XTM` : `${path.split('.')[0]} in the XTM`}`, 'width="100%"') : '';
  const held = cards.find((card) => facts.faces?.[faceKey(card)]?.board) ?? cards[0];
  byModel.board = picture('pcb.png') ? `${held?.model ? HOLD[held.model] ?? `Hold the model number ${held.model}` : 'Hold the name at the foot'} for 0.6 s: the board opens.\n\n${image('pcb.png', 'The board: IN, GUIDE, CIRCUIT, SETTINGS, OUT', 'width="100%"')}` : '';

  // how to use
  const guided = cards.filter((card) => card.guide?.length);
  if (guided.length) {
    const tap = guided.some((card) => card.engine) ? ` The [Ward-Beck Audio Tap](${GITHUB}${TAP_REPOSITORY}) must run on the same computer.` : '';
    byModel.use = `Open the XTM at ${list(unique(guided.map((card) => `[#${viewOf(card)}](${LIVE}#${viewOf(card)})`)))}.${tap}\n\n${STEPS_IN_MANUAL}`;
  }
  // the controls, only while no person wrote them: the names that the face gives them
  const named = cards.map((card) => [card, (faceOf(card)?.controls ?? []).filter((key) => key.label)]).filter(([, key]) => key.length);
  if (named.length) byModel.controls = named.map(([card, key]) => `${several ? `**${cardName(card)}**\n\n` : ''}${key.some(rangeOf) ? table(['Control', 'Kind', 'Range'], unique(key, (item) => item.label).map((item) => [item.label, item.kind, rangeOf(item)])) : table(['Control', 'Kind'], unique(key, (item) => item.label).map((item) => [item.label, item.kind]))}`).join('\n\n');

  byModel.io = ioPart(cards, facts, plugins, inserts);
  byModel.api = apiPart({ facts, plugins, inserts, mine, dir: directory, own });
  byModel.params = parameterPart({ facts, plugins, inserts, faces, cards });
  byModel.hooks = hookPart({ dir: directory, own, cards, facts, inserts, faces, git });
  byModel.build = buildPart({ dir: directory, path, repo: repository, own });
  byModel.reuse = reusePart({ xtm, dir: directory, path, repo: repository, own, cards, facts, inserts, plugins, mine });
  byModel.test = existsSync(join(directory, 'TEST.md'))
    ? `The tests and the procedure by hand: [TEST.md](TEST.md).${existsSync(join(directory, 'test/module-test.json')) ? ` From the XTM's folder:\n\n\`\`\`sh\nnode tools/module-test.mjs ${shortName(path)}\n\`\`\`` : ''}` : '';
  return byModel;
}

const minusSigned = (value) => String(value).replace(/^-/, '−');
/** The range of a parameter or a control, in words. The registry gives ±10⁹ for "not stated". */
function rangeOf(parameter) {
  if (parameter.kind === 'bool') return 'true, false';
  if (parameter.options?.length) return parameter.options.length > 10 ? `${parameter.options.slice(0, 8).join(', ')} … (${parameter.options.length})` : parameter.options.join(', ');
  if (parameter.min === undefined || parameter.min === null || Math.abs(parameter.min) >= 1e9 || Number.isNaN(+parameter.min)) return '';
  return `${minusSigned(parameter.min)} … ${minusSigned(parameter.max)}`;
}

/** Inputs and outputs: the flows, their channels and rate, and the control protocols. */
function ioPart(cards, facts, plugins, inserts) {
  const out = [], rows = [];
  for (const id of inserts) {
    const file = facts.inserts[id];
    const tail = file.out?.label?.split(').')[1] ?? '';
    rows.push([id, 'in', 'any MXL flow (RECEIVER)', `1 … ${file.max}`, 'the rate of the flow']);
    if (file.keyed) rows.push([id, 'key', 'any MXL flow (KEY); none: its own input', `1 … ${file.max}`, 'the rate of the flow']);
    rows.push([id, 'out', `\`${file.out?.flow ?? ''}\`${tail ? `, named \`<source>.${tail}\`` : ''}`, 'as the input', 'as the input']);
  }
  for (const card of cards.filter((item) => item.engine && item.engine.plugin !== 'racks')) {
    const from = rows.length;
    const devices = (facts.plugins[card.engine.plugin]?.devices ?? []).filter((device) => card.engine.device && isDevice(card.engine.device, device.id));
    for (const [side, key] of [['in', 'reads'], ['out', 'writes']]) {
      const flows = flowNames(devices.flatMap((device) => device[key] ?? []).filter((file) => !/^wbs-flow-ref-tone$/.test(file)));
      const picks = devices.some((device) => (device[key] ?? []).includes('wbs-flow-ref-tone'));
      if (!flows.length && !picks) continue;
      const channels = unique(devices.map((device) => device.channels).filter(Boolean)), rate = unique(devices.map((device) => device.rate).filter(Boolean));
      const names = [...(picks && side === 'in' ? ['the MXL flow that you pick'] : []), ...flows.slice(0, 8).map((file) => `\`${file}\``), ...(flows.length > 8 ? [`… ${flows.length - 8} more`] : [])];
      rows.push([card.model ?? card.name, side, names.join(', '), channels.sort((items, bytes) => items - bytes).join(', '), rate.length ? `${rate.join(', ')} Hz` : '']);
    }
    // the card says audio goes in, and the engine names no flow while nothing is picked
    if (card.io?.in === 'audio' && rows.length > from && !rows.slice(from).some((row) => row[1] === 'in')) rows.splice(from, 0, [card.model ?? card.name, 'in', 'the audio that you pick on the face', '', '']);
  }
  if (rows.length) out.push(table(['Module', '', 'Flow', 'Channels', 'Rate'], unique(rows, (row) => row.join('|'))));
  else if (cards.length) {
    const kinds = { audio: 'audio', data: 'data only, no audio', none: 'nothing' };
    const says = cards.map((card) => [card.model ?? card.name, `in: ${kinds[card.io?.in] ?? '–'}; out: ${kinds[card.io?.out] ?? '–'}.`]);
    out.push(unique(says.map((item) => item[1])).map((name, _, all) => (all.length > 1 ? `${list(unique(says.filter((item) => item[1] === name).map((item) => item[0])))}: ${name}` : name[0].toUpperCase() + name.slice(1))).join('\n\n'));
    if (cards.every((card) => !card.engine)) out.push('It runs in the page of the XTM: no engine in the Audio Tap, so no MXL flow of its own.');
  }
  // the protocols: one parameter as the example
  const rpc = [...inserts.flatMap((id) => facts.inserts[id].params), ...plugins.flatMap((plugin) => facts.plugins[plugin].params)].find((plugin) => plugin.rpc?.length && plugin.set && plugin.kind === 'number' && !plugin.path.endsWith('/sel'))
    ?? [...inserts.flatMap((id) => facts.inserts[id].params), ...plugins.flatMap((plugin) => facts.plugins[plugin].params)].find((plugin) => plugin.rpc?.length);
  if (rpc) out.push(`Control by a protocol: each line of [Parameters](#parameters) has the same path in NMOS IS-12, NMOS IS-07 (a tally), Ember+ and SMPTE ST 2138. By RPC, \`${rpc.first ?? rpc.path}\` is ${list(rpc.rpc.map((name) => `\`${name}\``))}; by OSC, the address \`/${rpc.first ?? rpc.path}\`.`);
  return out.join('\n\n');
}
const several = (card) => card.length > 1;

/** API (Application Programming Interface): each route with a short body and answer, from the test Tap. */
function apiPart({ facts, plugins, inserts, mine, dir: directory, own }) {
  const out = [];
  const code = (source, lang = 'json') => `\`\`\`${lang}\n${source}\n\`\`\``;
  const said = routeDocuments(directory, own);
  for (const id of inserts.slice(0, 1)) {
    const file = facts.inserts[id];
    out.push(`The Tap answers on \`http://localhost:8467\`. ${inserts.length > 1 ? `The inserts of this repo (${list(inserts.map((insert) => `\`${insert}\``))}) share one route; the example is the ${id}.` : `A second copy has the id \`${id}.2\`, and so on.`}`);
    out.push('**`GET /api/racks`** gives each insert that runs: `{ "modules": […], "racks": { "<id>": { … } }, "max_channels": 64 }`. One entry of `racks`:', code(json(file.state)));
    out.push('**`POST /api/racks`** changes one module. The answer is its entry of `racks`.', code([`curl -s localhost:8467/api/racks -d '${JSON.stringify(file.body)}'   # the source`, ...(file.set ? [`curl -s localhost:8467/api/racks -d '${JSON.stringify(file.set)}'`] : []), `curl -s localhost:8467/api/racks -d '${JSON.stringify({ id, on: false })}'   # out: straight through`].join('\n'), 'sh'));
  }
  for (const plugin of plugins) {
    const routes = facts.plugins[plugin].routes;
    if (!routes.length) continue;
    const parts = [];
    for (const route of routes) {
      const bare = route.path.split('?')[0];
      if (route.get) {
        const body = route.answer === undefined ? (route.type ? `The answer is ${route.type.split(';')[0]}.` : '') : code(json(route.answer));
        if (route.status === 200 && body) parts.push([`**\`GET ${route.path}\`**${said.GET[bare] ? `: ${said.GET[bare]}` : ''}`, body].join('\n\n'));
        else parts.push(`**\`GET ${bare}\`**${said.GET[bare] ? `: ${said.GET[bare]}` : ''}`);
      }
      if (route.post) {
        const ok = (route.examples ?? []).filter((answer) => answer.status >= 200 && answer.status < 500 && !(answer.status === 400));
        const lines = unique(ok, (answer) => JSON.stringify(answer.body)).map((answer) => `${JSON.stringify(answer.body)}${answer.same ? '' : answer.answer === undefined ? `   → ${answer.status}` : `\n   → ${answer.status >= 300 ? `${answer.status} ` : ''}${json(answer.answer, 96, '   ')}`}`);
        const same = ok.length && ok.some((answer) => answer.same);
        parts.push([`**\`POST ${bare}\`**${!ok.length && said.POST[bare] ? `: ${said.POST[bare]}` : ok.length ? `${same ? '. The answer is the new state, as `GET` gives it.' : ''}` : ''}`, ...(lines.length ? [code(lines.join('\n'), 'jsonc')] : [])].join('\n\n'));
      }
    }
    const where = mine.has(plugin) ? '' : ` The plugin \`${plugin}\` of the Tap answers here; its code is not in this repo.`;
    if (!out.length) out.push(`The Tap answers on \`http://localhost:8467\`. The answers below are from a Tap with no settings, cut where "…" stands. Send a body with \`curl -s localhost:8467/<route> -d '<body>'\`.${where}`); else if (where) out.push(where.trim());
    const text = parts.join('\n\n');
    out.push(fold(text, `The routes of <code>${plugin}</code> (${routes.length})`, text.split('\n').length > 160));
  }
  return out.join('\n\n');
}
/** What the head of a crate says of a route: { GET: { path: text }, POST: … }. Why: a route with no example still has its words. */
function routeDocuments(directory, own) {
  const out = { GET: {}, POST: {} };
  for (const card of own) for (const file of files(join(directory, card.dir, 'src'), '.rs')) {
    for (const match of readFileSync(file, 'utf8').matchAll(/^\/\/! ?[-*]? ?`?(GET|POST)\s+(\/api\/[\w/.-]*\w)(?:`?:? +|`: )([^\n]+)/gm)) {
      const description = match[3].trim().replace(/^[:\s]+/, '');
      if (!/[{|}]/.test(description)) out[match[1]][match[2]] ??= firstSentence(description); // a list of keys is in the answer below it
    }
  }
  return out;
}

/** Parameters: path, label, kind, range, unit, step. */
function parameterPart({ facts, plugins, inserts, faces, cards }) {
  const out = [];
  const row = (parameter) => [`\`${parameter.path}\`${parameter.at ? `, ${parameter.at.map((value, index) => `${'nmk'[index] ?? 'x'} = ${value}`).join('; ')}` : ''}`, parameter.label, parameter.kind, rangeOf(parameter), parameter.unit, parameter.step || '', parameter.get && parameter.set ? 'get, set' : parameter.set ? (parameter.kind === 'action' ? 'fire' : 'set') : 'get'];
  const heads = ['Path', 'Label', 'Kind', 'Range', 'Unit', 'Step', ''];
  for (const id of inserts) {
    const card = cards.find((item) => insertOf(item, facts) === id);
    const knobs = new Map((faces.find((file) => file.model === card.model && file.name === card.name)?.controls ?? []).filter((key) => key.key).map((key) => [key.key, key]));
    const rows = facts.inserts[id].params.map((plugin) => {
      const key = knobs.get(plugin.path.split('/').pop());
      return row(Math.abs(plugin.min ?? 0) >= 1e9 && key?.min !== undefined ? { ...plugin, min: key.min, max: key.max, step: key.step, unit: plugin.unit || key.unit } : plugin);
    });
    out.push(fold(table(heads, rows), `${id}: ${rows.length} parameters`, inserts.length > 1));
  }
  if (inserts.length) out.push(`The same names, without \`racks/<id>/\`, are the keys of \`settings\` in \`POST /api/racks\` (\`on\` is beside them). A range that is not here is not stated by the registry; the DSP refuses a value that is out of its range and says why.`);
  for (const plugin of plugins) {
    const all = facts.plugins[plugin].params;
    if (!all.length) continue;
    out.push(fold(table(heads, all.map(row)), `<code>${plugin}</code>: ${all.length} kinds of parameter`, all.length > 30));
  }
  return out.length ? `${out.join('\n\n')}\n\nAll of them, with their values now: \`GET /api/params\`.` : '';
}

/** Hooks and handles: what a program can call or take hold of. */
function hookPart({ dir: directory, own, cards, facts, inserts, faces, git }) {
  const out = [];
  const cores = [
    ...own.map((card) => ({ title: card.name, link: `${git}/tree/main/${card.dir}/src`, items: rustItems(join(directory, card.dir, 'src')), latency: rustLatency(join(directory, card.dir, 'src')) })),
    ...unique(cards.filter((card) => card.core && facts.cores?.[coreKey(card.core)]).map((card) => card.core), coreKey).map((card) => ({ title: card.crate ?? card.path, link: `${GITHUB}${card.repo}/${/\.\w+$/.test(card.path) ? 'blob' : 'tree'}/main/${card.path}`, ...facts.cores[coreKey(card)] })),
  ].filter((card) => card.items?.length);
  if (cores.length) out.push('### DSP and engine');
  for (const card of cores) {
    const text = table(['Public item', 'What it does'], card.items.map((index) => [`\`${index.sig}\`${index.mod || index.name.includes('::') ? ` (${[index.mod, index.name.includes('::') ? index.name.split('::')[0] : ''].filter(Boolean).map((item) => `\`${item}\``).join(', ')})` : ''}`, index.doc]));
    const lat = card.items.find((index) => /(^|::)latency\w*$/.test(index.name));
    const says = [...(lat ? [`\`${lat.name}\` gives the latency.`] : []), ...(card.latency ?? [])];
    out.push(`Crate [\`${card.title}\`](${card.link})${says.length ? `. ${says.join(' ')}` : inserts.length ? '. The code states no latency.' : ''}`, fold(text, `${card.items.length} public items`, card.items.length > 24));
  }
  if (inserts.length) out.push(`Insert id: ${list(inserts.map((index) => `\`${index}\``))}, in the list \`MODULES\` of [\`wbs-inserts\`](${GITHUB}${CORE_REPOSITORY}/tree/main/inserts). Each one has the same hooks there (\`Dsp\`): \`process\`, \`settings\`, \`set\`, \`meters\`. ${inserts.length === 1 && facts.inserts[inserts[0]].meters?.length ? `Its meters: ${facts.inserts[inserts[0]].meters.map((key) => `\`${key}\``).join(', ')}.` : ''}`.trim());
  const ex = typescriptExports(directory), data = dataHooks(directory);
  const keys = unique(faces.flatMap((file) => file.controls ?? []).filter((key) => key.key).map((key) => key.key));
  if (ex.length || data.length) out.push('### Face');
  if (ex.length) out.push(fold(table(['Export', 'File', 'What it is'], ex.map((entry) => [`\`${entry.kind === 'function' ? '' : `${entry.kind} `}${entry.name}\``, `[${entry.file}](${entry.file})`, entry.doc])), `${ex.length} exports`, ex.length > 24));
  if (keys.length && inserts.length) out.push(`The bucket shell of the XTM (\`src/modules/insert-rack.ts\`) draws the panel and puts \`data-ir-mod="<id>"\` and \`data-ir-key="<setting>"\` on each control. The settings on this face: ${keys.map((key) => `\`${key}\``).join(', ')}.`);
  const handles = data.filter((device) => device.read), marks = data.filter((device) => !device.read);
  if (handles.length) out.push(`\`data-*\` handles (the code looks for them): ${handles.map((device) => `\`${device.name}\``).join(', ')}.`);
  if (marks.length) out.push(`\`data-*\` marks (the face writes them; the XTM's shell or CSS reads them): ${marks.map((device) => `\`${device.name}\``).join(', ')}.`);
  return out.join('\n\n');
}

/**
 * The example of a repository: { file, name, text, lang }, or null. A person writes it; the tool shows it.
 *
 * In this order: rust/examples/use_it.rs, the shortest other example of the crate, the first document test in the head of its
 * lib.rs, docs/example.rs, docs/example.ts.
 */
export function exampleOf(directory, own) {
  const strip = (text) => text.replace(/^(?:\/\/ Copyright[^\n]*\n|\/\*! Copyright[^\n]*\n)/, '').trim();
  for (const card of own) {
    const all = files(join(directory, card.dir, 'examples'), '.rs').map((file) => ({ name: file.split('/').pop().slice(0, -3), text: strip(readFileSync(file, 'utf8')) })).sort((items, second) => (second.name === 'use_it') - (items.name === 'use_it') || items.text.length - second.text.length);
    if (all[0] && (all[0].name === 'use_it' || all[0].text.split('\n').length <= 30)) return { file: `${card.dir}/examples/${all[0].name}.rs`, lang: 'rust', ...all[0] };
    const head = readFileSync(join(directory, card.dir, 'src/lib.rs'), 'utf8').split('\n').filter((line) => line.startsWith('//!')).map((line) => line.replace(/^\/\/! ?/, '')).join('\n');
    const documentation = /```(?:rust|no_run|rust,no_run)?\n([\s\S]*?)```/.exec(head)?.[1];
    if (documentation && /::/.test(documentation)) return { file: `${card.dir}/src/lib.rs`, lang: 'rust', name: null, text: documentation.split('\n').map((line) => line.replace(/^# ?(?!\[)/, '')).join('\n').trim() };
  }
  for (const file of ['docs/example.rs', 'docs/example.ts']) if (existsSync(join(directory, file))) return { file, name: null, lang: file.endsWith('.ts') ? 'ts' : 'rust', text: strip(readFileSync(join(directory, file), 'utf8')) };
  return null;
}
/** The dependencies that an example names in its `// Cargo:` lines, one on a line. */
export const cargoLines = (text) => [...text.matchAll(/^\/\/ Cargo: (.*)$/gm)].flatMap((match) => match[1].split(/, (?=[\w-]+ = )(?![^{]*\})/)).join('\n');
/** Build with it: the Cargo line, the example, the commands. */
function buildPart({ dir: directory, path, repo: repository, own }) {
  const out = [];
  const ex = exampleOf(directory, own);
  const library = own.find((card) => ex?.file.startsWith(`${card.dir}/`)) ?? own[0];
  const code = (source, lang) => `\`\`\`${lang}\n${source}\n\`\`\``;
  if (library?.standalone && !library.plugin) out.push('In `Cargo.toml`:', code(`[dependencies]\n${library.name} = { git = "${GITHUB}${repository}" }`, 'toml'));
  else if (library) out.push(`The crate \`${library.name}\` is a member of the workspace of the [Ward-Beck Audio Tap](${GITHUB}${TAP_REPOSITORY}), where this repo is \`modules/${path.split('/').pop()}\`. It builds there, ${library.standalone ? 'and alone in a clone of this repository' : 'not alone'}. Another crate of the workspace uses it with:`, code(`[dependencies]\n${library.name} = { path = "../../${path.split('/').pop()}/${library.dir}" }`, 'toml'));
  else if (ex?.lang === 'rust') { const dependencies = cargoLines(ex.text); if (dependencies) out.push('In `Cargo.toml`:', code(`[dependencies]\n${dependencies}`, 'toml')); }
  if (ex) out.push(`The example [${ex.file}](${ex.file}):`, code(ex.text.replace(/^\/\/ Cargo: .*\n/gm, ''), ex.lang));
  const commands = [];
  const inTap = own.filter((card) => card.plugin || !card.standalone), alone = own.filter((card) => card.standalone);
  for (const card of alone) commands.push(`cargo test --manifest-path ${card.dir}/Cargo.toml${ex?.name && ex.file.startsWith(`${card.dir}/`) ? `\ncargo run --manifest-path ${card.dir}/Cargo.toml --example ${ex.name}` : ''}`);
  if (inTap.length) commands.push(`git clone --recurse-submodules ${GITHUB}${TAP_REPOSITORY} && cd Ward-Beck-Audio-Tap\ncargo test ${inTap.map((card) => `-p ${card.name}`).join(' ')}${ex?.name && inTap.includes(library) ? `\ncargo run -p ${library.name} --example ${ex.name}` : ''}`);
  if (existsSync(join(directory, 'web')) || /\.ts$/.test(ex?.file ?? '')) commands.push(`# the face, in the XTM\ngit clone --recurse-submodules ${GITHUB}WardBeckSystems/XTM.WBSps.ca && cd XTM.WBSps.ca\nnpm install && npx vite`);
  if (commands.length) out.push('Build and test:', code(commands.join('\n\n'), 'sh'));
  return out.join('\n\n');
}

/** Reuse it: only the ways that exist for this module, and the licence. */
function reusePart({ xtm, dir: directory, path, repo: repository, own, cards, facts, inserts, plugins, mine }) {
  const out = [];
  const name = path.split('/').pop();
  for (const card of own) {
    if (card.dir.startsWith('plugin')) continue;
    out.push(card.standalone && !card.plugin ? `**As a crate**: \`${card.name}\` depends on no host. Add the Cargo line above to any Rust program.` : `**As a Tap plugin**: \`${card.name}\` plugs into the Audio Tap. Put it in the dependencies of \`host/\`; the host finds its \`plug()\`. Leave it out, and the Tap runs without it.`);
  }
const away = unique(cards.filter((item) => item.core?.crate && item.core.repo !== repository).map((item) => item.core), (item) => item.crate);
  if (away.length) out.push(`**As a crate**: the DSP is ${list(away.map((card) => `[\`${card.crate}\`](${GITHUB}${card.repo}/${/\.\w+$/.test(card.path) ? 'blob' : 'tree'}/main/${card.path})`))}, in ${away.length > 1 ? 'repos of their own' : 'its own repo'}.`);
  if (inserts.length) out.push(`**As an insert**: ${list(inserts.map((index) => `\`${index}\``))} ${inserts.length > 1 ? 'are ids' : 'is an id'} of [\`wbs-inserts\`](${GITHUB}${CORE_REPOSITORY}/tree/main/inserts). The Audio Tap runs it on any flow (\`/api/racks\`), and the same DSP runs in a browser as WebAssembly ([\`web-dsp\`](${GITHUB}${CORE_REPOSITORY}/tree/main/web-dsp)).`);
  const bundle = facts.plugin?.core?.bundle ?? [];
  const vst = inserts.filter((index) => bundle.includes(index));
  if (vst.length) out.push(`**As a plugin**: ${list(vst.map((index) => `\`${index}\``))} ${vst.length > 1 ? 'are' : 'is'} in the bundle \`wbs-modules\` (VST3, CLAP): \`cargo xtask bundle wbs-modules --release\` in [Ward-Beck-Plugin-Core](${GITHUB}${CORE_REPOSITORY}).`);
  const related = unique(cards.filter((card) => card.core?.path?.startsWith('SOFTWARE/plugin')).map((card) => card.core.repo));
  if (related.length) out.push(`**As a plugin** (VST3, CLAP, standalone): ${related.map((related) => `[${related.split('/')[1]}](${GITHUB}${related}/releases/latest)`).join(', ')}.`);
  const plug = own.find((card) => card.dir.startsWith('plugin'));
  if (plug) out.push(`**As a plugin** (VST3, CLAP): the crate \`${plug.name}\` in [${plug.dir}/](${plug.dir}/Cargo.toml).`);
  if (/wbs-ltc$/.test(own[0]?.name ?? '') && facts.plugin?.core?.ltc) out.push(`**As a plugin**: the bundle \`wbs-ltc-gen\` (VST3, CLAP) of [Ward-Beck-Plugin-Core](${GITHUB}${CORE_REPOSITORY}/tree/main/ltc).`);
  for (const plugin of plugins.filter((item) => !mine.has(item))) out.push(`**Its engine** is the plugin \`${plugin}\` of the [Ward-Beck Audio Tap](${GITHUB}${TAP_REPOSITORY}): use it through the routes above.`);
  const uses = usedBy(xtm, path);
  if (existsSync(join(directory, 'web')) || uses.length) {
    const mount = uses.find((use) => /=> new /.test(use.line)) ?? uses.find((use) => /\/web'/.test(use.line)) ?? uses[0];
    out.push(`**As a face**: the XTM mounts this repo as \`${path}/\`. The face imports the parts that it shares (the module shell, the dot screens) from the \`src/\` of the XTM, so it runs inside the XTM or a page with that folder.${mount ? ` The XTM uses it so (\`${mount.file}\`):\n\n  \`\`\`ts\n  ${mount.line}\n  \`\`\`` : ''}`);
  }
  const license = existsSync(join(directory, 'LICENSE')) ? readFileSync(join(directory, 'LICENSE'), 'utf8') : '';
  out.push(/Apache License/.test(license) ? '**Licence**: Apache 2.0 ([LICENSE](LICENSE), [NOTICE](NOTICE)). Keep the notices. Ward-Beck Systems is a trademark; the licence does not cover the name.' : '');
  const lines = out.filter(Boolean);
  return lines.length ? lines.map((line) => `- ${line}`).join('\n') : '';
}

/** The public items of the cores that are in no module repository: { "owner/repo/path": { items, latency } }. From local clones. */
export function snapshot(cards, repositories, tap, mine) {
  const out = {}, lost = new Set();
  for (const card of cards) {
    if (!card.core || card.core.repo === card.home || out[coreKey(card.core)]) continue;
    const name = card.core.repo.split('/')[1];
    const root = card.core.repo === TAP_REPOSITORY ? tap : mine[card.core.repo] ?? [name, `SUB MODULE - ${name}`].map((folder) => join(tap, 'modules', folder)).find((folder) => existsSync(join(folder, card.core.path))) ?? clone(repositories, card.core.repo.split('/')[1]);
    const at = root && join(root, card.core.path);
    if (!at || !existsSync(at)) { if (!lost.has(coreKey(card.core))) console.log(`core not found: ${coreKey(card.core)} (${card.model ?? card.name})`); lost.add(coreKey(card.core)); continue; }
    // (a core that is one file of a face, web/obs-bridge.ts, has no Rust items: the face's own exports say it)
    if (statSync(at).isFile() && !at.endsWith('.rs')) continue;
    out[coreKey(card.core)] = { items: rustItems(at), latency: rustLatency(at) };
  }
  return out;
}
/** The plugin bundles of Plugin-Core. */
snapshot.core = (repositories) => {
  const root = clone(repositories, 'Ward-Beck-Plugin-Core');
  const faces = root && join(root, 'modules/faces');
  return { bundle: faces && existsSync(faces) ? readdirSync(faces).filter((file) => file.endsWith('.json')).map((file) => file.slice(0, -5)).sort() : [], ltc: !!root && existsSync(join(root, 'ltc/Cargo.toml')) };
};
/** Finds the clone of a repository by its name under `root`, at most five folders down. */
const found = new Map();
export function clone(root, name) {
  if (found.has(name)) return found.get(name);
  let hit = null;
  const walk = (device, depth) => {
    if (hit || depth > 5) return;
    let names = [];
    try { names = readdirSync(device); } catch { return; }
    // (in the workspace the folder of a clone has a prefix: "SUB MODULE - " or "SUB MODULE - ONLINE - ")
    const folder = names.find((candidate) => (candidate === name || (candidate.startsWith('SUB MODULE - ') && candidate.endsWith(` - ${name}`))) && statSync(join(device, candidate)).isDirectory());
    if (folder) { hit = join(device, folder); return; }
    for (const name of names) if (!['node_modules', 'target', '.git', 'dist'].includes(name) && !name.startsWith('.')) { let step; try { step = statSync(join(device, name)); } catch { continue; } if (step.isDirectory() && /^(WBSps|Github|MODULES|[A-Z]+$|Ward)/.test(name)) walk(join(device, name), depth + 1); }
  };
  walk(root, 0);
  found.set(name, hit);
  return hit;
}
