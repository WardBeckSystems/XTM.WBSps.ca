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
import { crates, dataHooks, files, firstSentence, rustItems, rustLatency, tsExports, usedBy } from './source.mjs';

const GH = 'https://github.com/';
const LIVE = 'https://xtm.wbsps.ca/';
const TAP_REPO = 'WardBeckSystems/Ward-Beck-Audio-Tap';
const CORE_REPO = 'WardBeckSystems/Ward-Beck-Plugin-Core';
const list = (a, word = 'and') => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${word} ${a.at(-1)}`);
const uniq = (a, by = (x) => x) => [...new Map(a.map((x) => [by(x), x])).values()];

/** The name of a card for a reader: "M425 Trim Module". */
export const cardName = (c) => (c.model ? `${c.model} ${c.name}` : c.name);
/** The file name of the picture of card `i`: the first is front.png, the others have the model in their name. */
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const frontFile = (cards, i) => {
  const c = cards[i];
  if (i === 0) return 'front.png';
  const twice = c.model && (c.foot || cards.filter((x) => x.model === c.model).length > 1);
  return `front-${slug(c.model ?? c.name)}${twice ? `-${slug([c.foot].flat()[0] ?? c.name)}` : ''}.png`;
};
/** The key of a face in facts.json. Why not the repo: a repo can get a new name. */
export const faceKey = (c) => [c.view, c.model ?? '', c.name].join('|');
export const coreKey = (core) => `${core.repo}/${core.path}`;
/** The insert id of a card (a module of /api/racks), or null. */
const insertOf = (c, facts) => { const id = c.engine?.plugin === 'racks' ? String(c.engine.device ?? '').replace(/\.?\*$/, '') : null; return id && facts.inserts[id] ? id : null; };
/** The names of the Tap plugins that the crates of this repo are. */
function ownPlugins(dir) {
  return crates(dir).flatMap((c) => files(join(dir, c.dir, 'src'), '.rs')).flatMap((f) => [...readFileSync(f, 'utf8').split(/#\[cfg\(test\)\]/)[0].matchAll(/impl (?:wbs_plugin::)?Plugin for [\s\S]*?fn name\(&self\)[^{]*\{\s*"([\w-]+)"/g)].map((m) => m[1]));
}
/** "wbs-cld-15" → "wbs-cld-<n>": one line for flows that differ in a number only. */
const flowNames = (a) => uniq(a.map((f) => f.replace(/-\d+(?=-|$)/g, '-<n>')));

/** Where a console meter is held: it has no number plate (src/modules/meter-spots.ts). */
const HOLD = { M405: 'Hold the case under the needle', M433: 'Hold the case under the needle', 'POD-22': 'Hold the end of the scale, at PK,' };
/** All parts of the README of one repo. */
export function made({ xtm, dir, path, repo, card, facts, lineage }) {
  const cards = card.modules;
  const own = crates(dir);
  const plugins = uniq([...ownPlugins(dir), ...cards.map((c) => c.engine?.plugin)].filter((p) => p && p !== 'racks' && facts.plugins[p]));
  const mine = new Set(ownPlugins(dir));
  const inserts = uniq(cards.map((c) => insertOf(c, facts)).filter(Boolean));
  const faces = cards.map((c) => facts.faces?.[faceKey(c)]).filter(Boolean);
  const faceOf = (c) => faces.find((f) => f.model === c.model && f.name === c.name) ?? null;
  const viewOf = (c) => `${c.view}${faceOf(c)?.tab > 1 ? `-${faceOf(c).tab}` : ''}`;
  const pic = (n) => existsSync(join(dir, 'docs', n));
  const git = `${GH}${repo}`;
  const several = cards.length > 1;
  const m = {};

  // what it is
  const arch = (c) => {
    const at = (k) => (k.repo ? `[${k.path.split('/').pop()}](${GH}${k.repo}/tree/main/${k.path})` : k.page ? `[${k.page.split('/').filter(Boolean).pop()}](https://wbsps.ca/${k.page.replace(/^\//, '')})` : lineage[k]?.github ? `[${k}](${lineage[k].github})` : k === 'unpublished' ? 'no public document' : k);
    return c.archive ? at(c.archive) : c.from ? `new; from ${at(c.from)}` : 'new module';
  };
  const coreLink = (c) => (c.core ? `[${c.core.crate ?? c.core.path}](${GH}${c.core.repo}/${/\.\w+$/.test(c.core.path) ? 'blob' : 'tree'}/main/${c.core.path})` : '–');
  m.top = cards.length
    ? table(['Module', 'What it does', 'Live module', 'Archive document', 'Core code'], cards.map((c) => [`**${cardName(c)}**`, c.does, c.view ? `[#${viewOf(c)}](${LIVE}#${viewOf(c)})` : '–', arch(c), coreLink(c)]))
    : `No module of its own: ${String(card.why ?? '').replace(/\.?$/, '.')}`;

  // the pictures
  const fronts = cards.map((c, i) => [c, frontFile(cards, i)]).filter(([, f]) => pic(f));
  const img = (f, alt, size) => `<img src="docs/${f}" alt="${alt.replace(/"/g, '&quot;')}" ${size}>`;
  // a meter is wider than high: the size of a PNG is at byte 16 of the file
  const wide = (f) => { const b = readFileSync(join(dir, 'docs', f)); return b.readUInt32BE(16) > b.readUInt32BE(20) * 1.3; };
  m.front = fronts.map(([c, f]) => img(f, `The front of the ${cardName(c)}`, wide(f) ? 'width="560"' : `height="${several ? 420 : 560}"`)).join('\n');
  m.bucket = pic('bucket.png') ? img('bucket.png', ['M405', 'M433', 'POD-22'].includes(cards[0]?.model) ? 'The meters of the XTM, above its buckets' : `The whole bucket: ${cards[0] ? `${cards[0].view.toUpperCase()} in the XTM` : `${path.split('.')[0]} in the XTM`}`, 'width="100%"') : '';
  const held = cards.find((c) => facts.faces?.[faceKey(c)]?.board) ?? cards[0];
  m.board = pic('pcb.png') ? `${held?.model ? HOLD[held.model] ?? `Hold the model number ${held.model}` : 'Hold the name at the foot'} for 0.6 s: the board opens.\n\n${img('pcb.png', 'The board: IN, GUIDE, CIRCUIT, SETTINGS, OUT', 'width="100%"')}` : '';

  // how to use
  const steps = (c) => c.guide.map((s, i) => `${i + 1}. ${s}`).join('\n');
  const guided = cards.filter((c) => c.guide?.length);
  if (guided.length) {
    const tap = guided.some((c) => c.engine) ? ` The [Ward-Beck Audio Tap](${GH}${TAP_REPO}) must run on the same computer.` : '';
    m.use = `Open the XTM at ${list(uniq(guided.map((c) => `[#${viewOf(c)}](${LIVE}#${viewOf(c)})`)))}.${tap}\n\n${uniq(guided.map(steps)).map((t) => (several ? `**${list(guided.filter((c) => steps(c) === t).map(cardName))}**\n\n${t}` : t)).join('\n\n')}`;
  }
  // the controls, only while no person wrote them: the names that the face gives them
  const named = cards.map((c) => [c, (faceOf(c)?.controls ?? []).filter((k) => k.label)]).filter(([, k]) => k.length);
  if (named.length) m.controls = named.map(([c, k]) => `${several ? `**${cardName(c)}**\n\n` : ''}${k.some(rangeOf) ? table(['Control', 'Kind', 'Range'], uniq(k, (x) => x.label).map((x) => [x.label, x.kind, rangeOf(x)])) : table(['Control', 'Kind'], uniq(k, (x) => x.label).map((x) => [x.label, x.kind]))}`).join('\n\n');

  m.io = ioPart(cards, facts, plugins, inserts);
  m.api = apiPart({ facts, plugins, inserts, mine, dir, own });
  m.params = paramPart({ facts, plugins, inserts, faces, cards });
  m.hooks = hookPart({ dir, own, cards, facts, inserts, faces, git });
  m.build = buildPart({ dir, path, repo, own });
  m.reuse = reusePart({ xtm, dir, path, repo, own, cards, facts, inserts, plugins, mine });
  m.test = existsSync(join(dir, 'TEST.md'))
    ? `The tests and the procedure by hand: [TEST.md](TEST.md).${existsSync(join(dir, 'test/module-test.json')) ? ` From the XTM's folder:\n\n\`\`\`sh\nnode tools/module-test.mjs ${path.split('/').pop()}\n\`\`\`` : ''}` : '';
  return m;
}

const num = (v) => String(v).replace(/^-/, '−');
/** The range of a parameter or a control, in words. The registry gives ±10⁹ for "not stated". */
function rangeOf(p) {
  if (p.kind === 'bool') return 'true, false';
  if (p.options?.length) return p.options.length > 10 ? `${p.options.slice(0, 8).join(', ')} … (${p.options.length})` : p.options.join(', ');
  if (p.min === undefined || p.min === null || Math.abs(p.min) >= 1e9 || Number.isNaN(+p.min)) return '';
  return `${num(p.min)} … ${num(p.max)}`;
}

/** Ins and outs: the flows, their channels and rate, and the control protocols. */
function ioPart(cards, facts, plugins, inserts) {
  const out = [], rows = [];
  for (const id of inserts) {
    const f = facts.inserts[id];
    const tail = f.out?.label?.split(').')[1] ?? '';
    rows.push([id, 'in', 'any MXL flow (RECEIVER)', `1 … ${f.max}`, 'the rate of the flow']);
    if (f.keyed) rows.push([id, 'key', 'any MXL flow (KEY); none: its own input', `1 … ${f.max}`, 'the rate of the flow']);
    rows.push([id, 'out', `\`${f.out?.flow ?? ''}\`${tail ? `, named \`<source>.${tail}\`` : ''}`, 'as the input', 'as the input']);
  }
  for (const c of cards.filter((x) => x.engine && x.engine.plugin !== 'racks')) {
    const from = rows.length;
    const devs = (facts.plugins[c.engine.plugin]?.devices ?? []).filter((d) => c.engine.device && isDevice(c.engine.device, d.id));
    for (const [side, key] of [['in', 'reads'], ['out', 'writes']]) {
      const flows = flowNames(devs.flatMap((d) => d[key] ?? []).filter((f) => !/^wbs-flow-ref-tone$/.test(f)));
      const picks = devs.some((d) => (d[key] ?? []).includes('wbs-flow-ref-tone'));
      if (!flows.length && !picks) continue;
      const ch = uniq(devs.map((d) => d.channels).filter(Boolean)), rate = uniq(devs.map((d) => d.rate).filter(Boolean));
      const names = [...(picks && side === 'in' ? ['the MXL flow that you pick'] : []), ...flows.slice(0, 8).map((f) => `\`${f}\``), ...(flows.length > 8 ? [`… ${flows.length - 8} more`] : [])];
      rows.push([c.model ?? c.name, side, names.join(', '), ch.sort((a, b) => a - b).join(', '), rate.length ? `${rate.join(', ')} Hz` : '']);
    }
    // the card says audio goes in, and the engine names no flow while nothing is picked
    if (c.io?.in === 'audio' && rows.length > from && !rows.slice(from).some((r) => r[1] === 'in')) rows.splice(from, 0, [c.model ?? c.name, 'in', 'the audio that you pick on the face', '', '']);
  }
  if (rows.length) out.push(table(['Module', '', 'Flow', 'Channels', 'Rate'], uniq(rows, (r) => r.join('|'))));
  else if (cards.length) {
    const kinds = { audio: 'audio', data: 'data only, no audio', none: 'nothing' };
    const says = cards.map((c) => [c.model ?? c.name, `in: ${kinds[c.io?.in] ?? '–'}; out: ${kinds[c.io?.out] ?? '–'}.`]);
    out.push(uniq(says.map((x) => x[1])).map((t, _, all) => (all.length > 1 ? `${list(uniq(says.filter((x) => x[1] === t).map((x) => x[0])))}: ${t}` : t[0].toUpperCase() + t.slice(1))).join('\n\n'));
    if (cards.every((c) => !c.engine)) out.push('It runs in the page of the XTM: no engine in the Audio Tap, so no MXL flow of its own.');
  }
  // the protocols: one parameter as the example
  const rpc = [...inserts.flatMap((id) => facts.inserts[id].params), ...plugins.flatMap((p) => facts.plugins[p].params)].find((p) => p.rpc?.length && p.set && p.kind === 'number' && !p.path.endsWith('/sel'))
    ?? [...inserts.flatMap((id) => facts.inserts[id].params), ...plugins.flatMap((p) => facts.plugins[p].params)].find((p) => p.rpc?.length);
  if (rpc) out.push(`Control by a protocol: each line of [Parameters](#parameters) has the same path in NMOS IS-12, NMOS IS-07 (a tally), Ember+ and SMPTE ST 2138. By RPC, \`${rpc.first ?? rpc.path}\` is ${list(rpc.rpc.map((n) => `\`${n}\``))}; by OSC, the address \`/${rpc.first ?? rpc.path}\`.`);
  return out.join('\n\n');
}
const several = (c) => c.length > 1;

/** API: each route with a short body and answer, from the test Tap. */
function apiPart({ facts, plugins, inserts, mine, dir, own }) {
  const out = [];
  const code = (s, lang = 'json') => `\`\`\`${lang}\n${s}\n\`\`\``;
  const said = routeDocs(dir, own);
  for (const id of inserts.slice(0, 1)) {
    const f = facts.inserts[id];
    out.push(`The Tap answers on \`http://localhost:8467\`. ${inserts.length > 1 ? `The inserts of this repo (${list(inserts.map((i) => `\`${i}\``))}) share one route; the example is the ${id}.` : `A second copy has the id \`${id}.2\`, and so on.`}`);
    out.push('**`GET /api/racks`** gives each insert that runs: `{ "modules": […], "racks": { "<id>": { … } }, "max_channels": 64 }`. One entry of `racks`:', code(json(f.state)));
    out.push('**`POST /api/racks`** changes one module. The answer is its entry of `racks`.', code([`curl -s localhost:8467/api/racks -d '${JSON.stringify(f.body)}'   # the source`, ...(f.set ? [`curl -s localhost:8467/api/racks -d '${JSON.stringify(f.set)}'`] : []), `curl -s localhost:8467/api/racks -d '${JSON.stringify({ id, on: false })}'   # out: straight through`].join('\n'), 'sh'));
  }
  for (const p of plugins) {
    const routes = facts.plugins[p].routes;
    if (!routes.length) continue;
    const parts = [];
    for (const r of routes) {
      const bare = r.path.split('?')[0];
      if (r.get) {
        const body = r.answer === undefined ? (r.type ? `The answer is ${r.type.split(';')[0]}.` : '') : code(json(r.answer));
        if (r.status === 200 && body) parts.push([`**\`GET ${r.path}\`**${said.GET[bare] ? `: ${said.GET[bare]}` : ''}`, body].join('\n\n'));
        else parts.push(`**\`GET ${bare}\`**${said.GET[bare] ? `: ${said.GET[bare]}` : ''}`);
      }
      if (r.post) {
        const ok = (r.examples ?? []).filter((e) => e.status >= 200 && e.status < 500 && !(e.status === 400));
        const lines = uniq(ok, (e) => JSON.stringify(e.body)).map((e) => `${JSON.stringify(e.body)}${e.same ? '' : e.answer === undefined ? `   → ${e.status}` : `\n   → ${e.status >= 300 ? `${e.status} ` : ''}${json(e.answer, 96, '   ')}`}`);
        const same = ok.length && ok.some((e) => e.same);
        parts.push([`**\`POST ${bare}\`**${!ok.length && said.POST[bare] ? `: ${said.POST[bare]}` : ok.length ? `${same ? '. The answer is the new state, as `GET` gives it.' : ''}` : ''}`, ...(lines.length ? [code(lines.join('\n'), 'jsonc')] : [])].join('\n\n'));
      }
    }
    const where = mine.has(p) ? '' : ` The plugin \`${p}\` of the Tap answers here; its code is not in this repo.`;
    if (!out.length) out.push(`The Tap answers on \`http://localhost:8467\`. The answers below are from a Tap with no settings, cut where "…" stands. Send a body with \`curl -s localhost:8467/<route> -d '<body>'\`.${where}`); else if (where) out.push(where.trim());
    const text = parts.join('\n\n');
    out.push(fold(text, `The routes of <code>${p}</code> (${routes.length})`, text.split('\n').length > 160));
  }
  return out.join('\n\n');
}
/** What the head of a crate says of a route: { GET: { path: text }, POST: … }. Why: a route with no example still has its words. */
function routeDocs(dir, own) {
  const out = { GET: {}, POST: {} };
  for (const c of own) for (const f of files(join(dir, c.dir, 'src'), '.rs')) {
    for (const m of readFileSync(f, 'utf8').matchAll(/^\/\/! ?[-*]? ?`?(GET|POST)\s+(\/api\/[\w/.-]*\w)(?:`?:? +|`: )([^\n]+)/gm)) {
      const t = m[3].trim().replace(/^[:\s]+/, '');
      if (!/[{|}]/.test(t)) out[m[1]][m[2]] ??= firstSentence(t); // a list of keys is in the answer below it
    }
  }
  return out;
}

/** Parameters: path, label, kind, range, unit, step. */
function paramPart({ facts, plugins, inserts, faces, cards }) {
  const out = [];
  const row = (p) => [`\`${p.path}\`${p.at ? `, ${p.at.map((s, i) => `${'nmk'[i] ?? 'x'} = ${s}`).join('; ')}` : ''}`, p.label, p.kind, rangeOf(p), p.unit, p.step || '', p.get && p.set ? 'get, set' : p.set ? (p.kind === 'action' ? 'fire' : 'set') : 'get'];
  const heads = ['Path', 'Label', 'Kind', 'Range', 'Unit', 'Step', ''];
  for (const id of inserts) {
    const c = cards.find((x) => insertOf(x, facts) === id);
    const knobs = new Map((faces.find((f) => f.model === c.model && f.name === c.name)?.controls ?? []).filter((k) => k.key).map((k) => [k.key, k]));
    const rows = facts.inserts[id].params.map((p) => {
      const k = knobs.get(p.path.split('/').pop());
      return row(Math.abs(p.min ?? 0) >= 1e9 && k?.min !== undefined ? { ...p, min: k.min, max: k.max, step: k.step, unit: p.unit || k.unit } : p);
    });
    out.push(fold(table(heads, rows), `${id}: ${rows.length} parameters`, inserts.length > 1));
  }
  if (inserts.length) out.push(`The same names, without \`racks/<id>/\`, are the keys of \`settings\` in \`POST /api/racks\` (\`on\` is beside them). A range that is not here is not stated by the registry; the DSP refuses a value that is out of its range and says why.`);
  for (const p of plugins) {
    const all = facts.plugins[p].params;
    if (!all.length) continue;
    out.push(fold(table(heads, all.map(row)), `<code>${p}</code>: ${all.length} kinds of parameter`, all.length > 30));
  }
  return out.length ? `${out.join('\n\n')}\n\nAll of them, with their values now: \`GET /api/params\`.` : '';
}

/** Hooks and handles: what a program can call or take hold of. */
function hookPart({ dir, own, cards, facts, inserts, faces, git }) {
  const out = [];
  const cores = [
    ...own.map((c) => ({ title: c.name, link: `${git}/tree/main/${c.dir}/src`, items: rustItems(join(dir, c.dir, 'src')), latency: rustLatency(join(dir, c.dir, 'src')) })),
    ...uniq(cards.filter((c) => c.core && facts.cores?.[coreKey(c.core)]).map((c) => c.core), coreKey).map((c) => ({ title: c.crate ?? c.path, link: `${GH}${c.repo}/${/\.\w+$/.test(c.path) ? 'blob' : 'tree'}/main/${c.path}`, ...facts.cores[coreKey(c)] })),
  ].filter((c) => c.items?.length);
  if (cores.length) out.push('### DSP and engine');
  for (const c of cores) {
    const t = table(['Public item', 'What it does'], c.items.map((i) => [`\`${i.sig}\`${i.mod || i.name.includes('::') ? ` (${[i.mod, i.name.includes('::') ? i.name.split('::')[0] : ''].filter(Boolean).map((x) => `\`${x}\``).join(', ')})` : ''}`, i.doc]));
    const lat = c.items.find((i) => /(^|::)latency\w*$/.test(i.name));
    const says = [...(lat ? [`\`${lat.name}\` gives the latency.`] : []), ...(c.latency ?? [])];
    out.push(`Crate [\`${c.title}\`](${c.link})${says.length ? `. ${says.join(' ')}` : inserts.length ? '. The code states no latency.' : ''}`, fold(t, `${c.items.length} public items`, c.items.length > 24));
  }
  if (inserts.length) out.push(`Insert id: ${list(inserts.map((i) => `\`${i}\``))}, in the list \`MODULES\` of [\`wbs-inserts\`](${GH}${CORE_REPO}/tree/main/inserts). Each one has the same hooks there (\`Dsp\`): \`process\`, \`settings\`, \`set\`, \`meters\`. ${inserts.length === 1 && facts.inserts[inserts[0]].meters?.length ? `Its meters: ${facts.inserts[inserts[0]].meters.map((k) => `\`${k}\``).join(', ')}.` : ''}`.trim());
  const ex = tsExports(dir), data = dataHooks(dir);
  const keys = uniq(faces.flatMap((f) => f.controls ?? []).filter((k) => k.key).map((k) => k.key));
  if (ex.length || data.length) out.push('### Face');
  if (ex.length) out.push(fold(table(['Export', 'File', 'What it is'], ex.map((e) => [`\`${e.kind === 'function' ? '' : `${e.kind} `}${e.name}\``, `[${e.file}](${e.file})`, e.doc])), `${ex.length} exports`, ex.length > 24));
  if (keys.length && inserts.length) out.push(`The bucket shell of the XTM (\`src/modules/insert-rack.ts\`) draws the panel and puts \`data-ir-mod="<id>"\` and \`data-ir-key="<setting>"\` on each control. The settings on this face: ${keys.map((k) => `\`${k}\``).join(', ')}.`);
  const handles = data.filter((d) => d.read), marks = data.filter((d) => !d.read);
  if (handles.length) out.push(`\`data-*\` handles (the code looks for them): ${handles.map((d) => `\`${d.name}\``).join(', ')}.`);
  if (marks.length) out.push(`\`data-*\` marks (the face writes them; the XTM's shell or CSS reads them): ${marks.map((d) => `\`${d.name}\``).join(', ')}.`);
  return out.join('\n\n');
}

/**
 * The example of a repo: { file, name, text, lang }, or null. A person writes it; the tool shows it.
 *
 * In this order: rust/examples/use_it.rs, the shortest other example of the crate, the first doc test in the head of its
 * lib.rs, docs/example.rs, docs/example.ts.
 */
export function exampleOf(dir, own) {
  const strip = (t) => t.replace(/^(?:\/\/ Copyright[^\n]*\n|\/\*! Copyright[^\n]*\n)/, '').trim();
  for (const c of own) {
    const all = files(join(dir, c.dir, 'examples'), '.rs').map((f) => ({ name: f.split('/').pop().slice(0, -3), text: strip(readFileSync(f, 'utf8')) })).sort((a, b) => (b.name === 'use_it') - (a.name === 'use_it') || a.text.length - b.text.length);
    if (all[0] && (all[0].name === 'use_it' || all[0].text.split('\n').length <= 30)) return { file: `${c.dir}/examples/${all[0].name}.rs`, lang: 'rust', ...all[0] };
    const head = readFileSync(join(dir, c.dir, 'src/lib.rs'), 'utf8').split('\n').filter((l) => l.startsWith('//!')).map((l) => l.replace(/^\/\/! ?/, '')).join('\n');
    const doc = /```(?:rust|no_run|rust,no_run)?\n([\s\S]*?)```/.exec(head)?.[1];
    if (doc && /::/.test(doc)) return { file: `${c.dir}/src/lib.rs`, lang: 'rust', name: null, text: doc.split('\n').map((l) => l.replace(/^# ?(?!\[)/, '')).join('\n').trim() };
  }
  for (const file of ['docs/example.rs', 'docs/example.ts']) if (existsSync(join(dir, file))) return { file, name: null, lang: file.endsWith('.ts') ? 'ts' : 'rust', text: strip(readFileSync(join(dir, file), 'utf8')) };
  return null;
}
/** The dependencies that an example names in its `// Cargo:` lines, one on a line. */
export const cargoLines = (text) => [...text.matchAll(/^\/\/ Cargo: (.*)$/gm)].flatMap((m) => m[1].split(/, (?=[\w-]+ = )(?![^{]*\})/)).join('\n');
/** Build with it: the Cargo line, the example, the commands. */
function buildPart({ dir, path, repo, own }) {
  const out = [];
  const ex = exampleOf(dir, own);
  const lib = own.find((c) => ex?.file.startsWith(`${c.dir}/`)) ?? own[0];
  const code = (s, lang) => `\`\`\`${lang}\n${s}\n\`\`\``;
  if (lib?.standalone) out.push('In `Cargo.toml`:', code(`[dependencies]\n${lib.name} = { git = "${GH}${repo}" }`, 'toml'));
  else if (lib) out.push(`The crate \`${lib.name}\` is a member of the workspace of the [Ward-Beck Audio Tap](${GH}${TAP_REPO}), where this repo is \`modules/${path.split('/').pop()}\`. It builds there, not alone. Another crate of the workspace uses it with:`, code(`[dependencies]\n${lib.name} = { path = "../../${path.split('/').pop()}/${lib.dir}" }`, 'toml'));
  else if (ex?.lang === 'rust') { const dep = cargoLines(ex.text); if (dep) out.push('In `Cargo.toml`:', code(`[dependencies]\n${dep}`, 'toml')); }
  if (ex) out.push(`The example [${ex.file}](${ex.file}):`, code(ex.text.replace(/^\/\/ Cargo: .*\n/gm, ''), ex.lang));
  const cmds = [];
  const inTap = own.filter((c) => !c.standalone), alone = own.filter((c) => c.standalone);
  for (const c of alone) cmds.push(`cargo test --manifest-path ${c.dir}/Cargo.toml${ex?.name && ex.file.startsWith(`${c.dir}/`) ? `\ncargo run --manifest-path ${c.dir}/Cargo.toml --example ${ex.name}` : ''}`);
  if (inTap.length) cmds.push(`git clone --recurse-submodules ${GH}${TAP_REPO} && cd Ward-Beck-Audio-Tap\ncargo test ${inTap.map((c) => `-p ${c.name}`).join(' ')}${ex?.name && inTap.includes(lib) ? `\ncargo run -p ${lib.name} --example ${ex.name}` : ''}`);
  if (existsSync(join(dir, 'web')) || /\.ts$/.test(ex?.file ?? '')) cmds.push(`# the face, in the XTM\ngit clone --recurse-submodules ${GH}WardBeckSystems/XTM.WBSps.ca && cd XTM.WBSps.ca\nnpm install && npx vite`);
  if (cmds.length) out.push('Build and test:', code(cmds.join('\n\n'), 'sh'));
  return out.join('\n\n');
}

/** Reuse it: only the ways that exist for this module, and the licence. */
function reusePart({ xtm, dir, path, repo, own, cards, facts, inserts, plugins, mine }) {
  const out = [];
  const name = path.split('/').pop();
  for (const c of own) {
    if (c.dir.startsWith('plugin')) continue;
    out.push(c.standalone ? `**As a crate**: \`${c.name}\` depends on no host. Add the Cargo line above to any Rust program.` : `**As a Tap plugin**: \`${c.name}\` plugs into the Audio Tap. Put it in the dependencies of \`host/\`; the host finds its \`plug()\`. Leave it out, and the Tap runs without it.`);
  }
const away = uniq(cards.filter((x) => x.core?.crate && x.core.repo !== repo).map((x) => x.core), (x) => x.crate);
  if (away.length) out.push(`**As a crate**: the DSP is ${list(away.map((c) => `[\`${c.crate}\`](${GH}${c.repo}/${/\.\w+$/.test(c.path) ? 'blob' : 'tree'}/main/${c.path})`))}, in ${away.length > 1 ? 'repos of their own' : 'its own repo'}.`);
  if (inserts.length) out.push(`**As an insert**: ${list(inserts.map((i) => `\`${i}\``))} ${inserts.length > 1 ? 'are ids' : 'is an id'} of [\`wbs-inserts\`](${GH}${CORE_REPO}/tree/main/inserts). The Audio Tap runs it on any flow (\`/api/racks\`), and the same DSP runs in a browser as WebAssembly ([\`web-dsp\`](${GH}${CORE_REPO}/tree/main/web-dsp)).`);
  const bundle = facts.plugin?.core?.bundle ?? [];
  const vst = inserts.filter((i) => bundle.includes(i));
  if (vst.length) out.push(`**As a plugin**: ${list(vst.map((i) => `\`${i}\``))} ${vst.length > 1 ? 'are' : 'is'} in the bundle \`wbs-modules\` (VST3, CLAP): \`cargo xtask bundle wbs-modules --release\` in [Ward-Beck-Plugin-Core](${GH}${CORE_REPO}).`);
  const rel = uniq(cards.filter((c) => c.core?.path?.startsWith('SOFTWARE/plugin')).map((c) => c.core.repo));
  if (rel.length) out.push(`**As a plugin** (VST3, CLAP, standalone): ${rel.map((r) => `[${r.split('/')[1]}](${GH}${r}/releases/latest)`).join(', ')}.`);
  const plug = own.find((c) => c.dir.startsWith('plugin'));
  if (plug) out.push(`**As a plugin** (VST3, CLAP): the crate \`${plug.name}\` in [${plug.dir}/](${plug.dir}/Cargo.toml).`);
  if (/wbs-ltc$/.test(own[0]?.name ?? '') && facts.plugin?.core?.ltc) out.push(`**As a plugin**: the bundle \`wbs-ltc-gen\` (VST3, CLAP) of [Ward-Beck-Plugin-Core](${GH}${CORE_REPO}/tree/main/ltc).`);
  for (const p of plugins.filter((x) => !mine.has(x))) out.push(`**Its engine** is the plugin \`${p}\` of the [Ward-Beck Audio Tap](${GH}${TAP_REPO}): use it through the routes above.`);
  const uses = usedBy(xtm, path);
  if (existsSync(join(dir, 'web')) || uses.length) {
    const mount = uses.find((u) => /=> new /.test(u.line)) ?? uses.find((u) => /\/web'/.test(u.line)) ?? uses[0];
    out.push(`**As a face**: the XTM mounts this repo as \`${path}/\`. The face imports the parts that it shares (the module shell, the dot screens) from the \`src/\` of the XTM, so it runs inside the XTM or a page with that folder.${mount ? ` The XTM uses it so (\`${mount.file}\`):\n\n  \`\`\`ts\n  ${mount.line}\n  \`\`\`` : ''}`);
  }
  const lic = existsSync(join(dir, 'LICENSE')) ? readFileSync(join(dir, 'LICENSE'), 'utf8') : '';
  out.push(/Apache License/.test(lic) ? '**Licence**: Apache 2.0 ([LICENSE](LICENSE), [NOTICE](NOTICE)). Keep the notices. Ward-Beck Systems is a trademark; the licence does not cover the name.' : '');
  const lines = out.filter(Boolean);
  return lines.length ? lines.map((l) => `- ${l}`).join('\n') : '';
}

/** The public items of the cores that are in no module repo: { "owner/repo/path": { items, latency } }. From local clones. */
export function snapshot(cards, repos, tap, mine) {
  const out = {}, lost = new Set();
  for (const c of cards) {
    if (!c.core || c.core.repo === c.home || out[coreKey(c.core)]) continue;
    const name = c.core.repo.split('/')[1];
    const root = c.core.repo === TAP_REPO ? tap : mine[c.core.repo] ?? (existsSync(join(tap, 'modules', name, c.core.path)) ? join(tap, 'modules', name) : null) ?? clone(repos, c.core.repo.split('/')[1]);
    const at = root && join(root, c.core.path);
    if (!at || !existsSync(at)) { if (!lost.has(coreKey(c.core))) console.log(`core not found: ${coreKey(c.core)} (${c.model ?? c.name})`); lost.add(coreKey(c.core)); continue; }
    out[coreKey(c.core)] = { items: rustItems(at), latency: rustLatency(at) };
  }
  return out;
}
/** The plugin bundles of Plugin-Core. */
snapshot.core = (repos) => {
  const root = clone(repos, 'Ward-Beck-Plugin-Core');
  const faces = root && join(root, 'modules/faces');
  return { bundle: faces && existsSync(faces) ? readdirSync(faces).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort() : [], ltc: !!root && existsSync(join(root, 'ltc/Cargo.toml')) };
};
/** Finds the clone of a repo by its name under `root`, at most five folders down. */
const found = new Map();
export function clone(root, name) {
  if (found.has(name)) return found.get(name);
  let hit = null;
  const walk = (d, depth) => {
    if (hit || depth > 5) return;
    let names = [];
    try { names = readdirSync(d); } catch { return; }
    if (names.includes(name) && statSync(join(d, name)).isDirectory()) { hit = join(d, name); return; }
    for (const n of names) if (!['node_modules', 'target', '.git', 'dist'].includes(n) && !n.startsWith('.')) { let s; try { s = statSync(join(d, n)); } catch { continue; } if (s.isDirectory() && /^(WBSps|Github|MODULES|[A-Z]+$|Ward)/.test(n)) walk(join(d, n), depth + 1); }
  };
  walk(root, 0);
  found.set(name, hit);
  return hit;
}
