/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The MIDI layer (user, 2026-12-06: "a midi layer in the settings that maps the midi input to all the controllers and
 * then generates an equivalent channel and value output accordingly"; "the console to be mapped to HUI ... so it
 * generates and creates hui ... mackie hui").
 *
 * A card in SETTINGS: a MIDI input, a MIDI output (Web MIDI: any port the computer has, a hardware surface, a DAW's
 * virtual port, IAC / ALSA through / loopMIDI) and a map. MIDI in moves the console's controls (the FADERS rack,
 * ten M470F channels, mixed by the TAP: /api/faders); every control the console moves — by hand, by the TAP, by
 * another browser — goes out as the same channel and value. Nothing is echoed back to where it came from.
 *
 *   WBS CC     MIDI channel n = console channel n (1-10)
 *              CC 7 FADER · CC 10 PAN · CC 12 SENS · CC 16-19 AUX 1-4 (0-127 across each control's range)
 *              CC 20 CH ON · CC 21 SOLO · CC 22 FLT · CC 23 COMP (≥ 64 = in)
 *   HUI        the console is a Mackie HUI on MIDI channel 1: strips 1-8 = console channels BANK…BANK+7
 *              faders 14-bit (B0 0z / 2z) with touch, V-pots = PAN (B0 4z deltas out, rings B0 1z in),
 *              MUTE (= not CH ON) and SOLO switches (B0 0F zone / 2F port), ping answered (90 00 7F)
 */

import { faderPos, faderDb, SENS_MIN, SENS_MAX, AUX_OFF, AUX_MAX, CHANNELS, faders, type FaderCh } from '../../Faders.WBSps.ca/web/faders';

const DAEMON = 'http://localhost:8467';
const KEY = 'xtm.midi';

type MapName = 'cc' | 'hui';
interface Conf { on: boolean; inId: string; outId: string; map: MapName; bank: number }
const conf: Conf = { on: false, inId: '*', outId: '', map: 'cc', bank: 1, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
const save = () => localStorage.setItem(KEY, JSON.stringify(conf));

/** a console control: its key, its range, how it is set */
type Ctl = 'lvl' | 'pan' | 'sens' | 'aux1' | 'aux2' | 'aux3' | 'aux4' | 'on' | 'solo' | 'filt' | 'comp';
const CC: Record<Ctl, number> = { lvl: 7, pan: 10, sens: 12, aux1: 16, aux2: 17, aux3: 18, aux4: 19, on: 20, solo: 21, filt: 22, comp: 23 };
const RANGE: Partial<Record<Ctl, [number, number]>> = {
  pan: [-1, 1], sens: [SENS_MIN, SENS_MAX],
  aux1: [AUX_OFF, AUX_MAX], aux2: [AUX_OFF, AUX_MAX], aux3: [AUX_OFF, AUX_MAX], aux4: [AUX_OFF, AUX_MAX],
};
const SWITCH: Ctl[] = ['on', 'solo', 'filt', 'comp'];
const CTLS = Object.keys(CC) as Ctl[];
const NAME: Record<Ctl, string> = { lvl: 'FADER', pan: 'PAN', sens: 'SENS', aux1: 'AUX 1', aux2: 'AUX 2', aux3: 'AUX 3', aux4: 'AUX 4', on: 'CH ON', solo: 'SOLO', filt: 'FLT', comp: 'COMP' };

function read(c: FaderCh, k: Ctl): number {
  switch (k) {
    case 'lvl': return c.level_db;
    case 'pan': return c.pan;
    case 'sens': return c.sens_db ?? 0;
    case 'on': return c.on ? 1 : 0;
    case 'solo': return c.solo ? 1 : 0;
    case 'filt': return c.filt ? 1 : 0;
    case 'comp': return c.comp ? 1 : 0;
    default: return c.aux[+k[3] - 1]?.level_db ?? AUX_OFF;
  }
}
function body(ch: number, k: Ctl, v: number): Record<string, unknown> {
  if (k.startsWith('aux')) return { ch, aux: +k[3], level_db: v };
  if (SWITCH.includes(k)) return { ch, [k]: v >= 0.5 };
  return { ch, [{ lvl: 'level_db', pan: 'pan', sens: 'sens_db' }[k as 'lvl' | 'pan' | 'sens']]: v };
}
// the fader moves along the P&G taper (a motor fader's travel is the cap's): its unit is where the cap sits
const toUnit = (k: Ctl, v: number) => { if (k === 'lvl') return faderPos(v); const r = RANGE[k]; return r ? (Math.min(r[1], Math.max(r[0], v)) - r[0]) / (r[1] - r[0]) : v; };
const fromUnit = (k: Ctl, u: number) => { if (k === 'lvl') return faderDb(u); const r = RANGE[k]; return r ? r[0] + Math.min(1, Math.max(0, u)) * (r[1] - r[0]) : (u >= 0.5 ? 1 : 0); };

// ── the ports ─────────────────────────────────────────────────────────────────────────────────────────────────────
let access: MIDIAccess | null = null;
let card: HTMLElement | null = null;
const out = () => (conf.on && conf.outId ? access?.outputs.get(conf.outId) ?? null : null);
const send = (bytes: number[]) => { try { out()?.send(bytes); } catch { /* port gone */ } };

/** what the console holds, as last sent or heard, per "ch:key" (so a value never goes back where it came from) */
const known = new Map<string, number>();

function apply(ch: number, k: Ctl, v: number, why: string): void {
  if (ch < 1 || ch > CHANNELS) return;
  known.set(`${ch}:${k}`, v);
  const b = body(ch, k, v);
  quiet = true;
  if (faders.online) faders.set(b);
  else void fetch(`${DAEMON}/api/faders`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).catch(() => {});
  quiet = false;
  log(`IN  ${why} → CH ${ch} ${NAME[k]} ${fmt(k, v)}`);
}
const fmt = (k: Ctl, v: number) => SWITCH.includes(k) ? (v >= 0.5 ? 'IN' : 'OUT') : k === 'pan' ? v.toFixed(2) : `${v.toFixed(1)} dB`;
const hex = (d: ArrayLike<number>) => Array.from(d, (b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');

// ── MIDI in ───────────────────────────────────────────────────────────────────────────────────────────────────────
const hui = { zone: -1, fader: new Map<number, number>() };
function onMidi(e: MIDIMessageEvent): void {
  const d = e.data;
  if (!conf.on || !d || d.length < 2) return;
  const st = d[0] & 0xf0, chan = (d[0] & 0x0f) + 1, a = d[1], b = d[2] ?? 0;
  if (conf.map === 'cc') {
    if (st !== 0xb0) return;
    const k = CTLS.find((x) => CC[x] === a);
    if (k) apply(chan, k, fromUnit(k, b / 127), hex(d));
    return;
  }
  // HUI (channel 1)
  if (st === 0x90 && a === 0 && b === 0) { send([0x90, 0x00, 0x7f]); return; }        // ping → I am here
  if (st !== 0xb0 || chan !== 1) return;
  if (a <= 0x07) { hui.fader.set(a, b); return; }                                       // fader MSB
  if (a >= 0x20 && a <= 0x27) {                                                         // fader LSB: the move
    const z = a - 0x20, v14 = ((hui.fader.get(z) ?? 0) << 7) | b;
    apply(conf.bank + z, 'lvl', fromUnit('lvl', v14 / 16383), hex(d));
    return;
  }
  if (a >= 0x10 && a <= 0x17) {                                                         // V-pot ring: the pan
    const pos = b & 0x0f;
    if (pos >= 1 && pos <= 11) apply(conf.bank + a - 0x10, 'pan', (pos - 6) / 5, hex(d));
    return;
  }
  if (a === 0x0c) { hui.zone = b; return; }                                             // LED zone
  if (a === 0x2c && hui.zone >= 0 && hui.zone <= 7) {                                   // LED port: mute / solo
    const port = b & 0x0f, lit = (b & 0x40) !== 0, ch = conf.bank + hui.zone;
    if (port === 2) apply(ch, 'on', lit ? 0 : 1, hex(d));
    if (port === 3) apply(ch, 'solo', lit ? 1 : 0, hex(d));
  }
}

// ── MIDI out ──────────────────────────────────────────────────────────────────────────────────────────────────────
let quiet = false;
const touched = new Map<number, number>();
function emit(ch: number, k: Ctl, v: number, prev: number | undefined): void {
  if (conf.map === 'cc') {
    const val = Math.round(toUnit(k, v) * 127);
    send([0xb0 | (ch - 1), CC[k], val]);
    log(`OUT CH ${ch} ${NAME[k]} ${fmt(k, v)} → ${hex([0xb0 | (ch - 1), CC[k], val])}`);
    return;
  }
  const z = ch - conf.bank;
  if (z < 0 || z > 7) return;
  const press = (port: number) => send([0xb0, 0x0f, z, 0xb0, 0x2f, 0x40 | port, 0xb0, 0x0f, z, 0xb0, 0x2f, port]);
  if (k === 'lvl') {
    if (!touched.has(z)) send([0xb0, 0x0f, z, 0xb0, 0x2f, 0x40]);                     // touch the fader
    clearTimeout(touched.get(z));
    touched.set(z, window.setTimeout(() => { send([0xb0, 0x0f, z, 0xb0, 0x2f, 0x00]); touched.delete(z); }, 400));
    const v14 = Math.round(toUnit(k, v) * 16383);
    send([0xb0, z, v14 >> 7, 0xb0, 0x20 + z, v14 & 0x7f]);
  } else if (k === 'pan' && prev !== undefined) {
    const steps = Math.max(-63, Math.min(63, Math.round((v - prev) * 32)));
    if (steps) send([0xb0, 0x40 + z, steps > 0 ? 0x40 | steps : -steps]);
  } else if (k === 'on') press(2);
  else if (k === 'solo') press(3);
  else return;
  log(`OUT CH ${ch} ${NAME[k]} ${fmt(k, v)} → HUI strip ${z + 1}`);
}

/** every change the console makes, against what is known: the ones MIDI did not say go out */
function diff(chs: FaderCh[]): void {
  for (const c of chs) for (const k of CTLS) {
    const id = `${c.ch}:${k}`, v = read(c, k), was = known.get(id);
    if (was !== undefined && Math.abs(was - v) < 1e-3) continue;
    known.set(id, v);
    if (was !== undefined) emit(c.ch, k, v, was);
  }
}

// the hand on the rack: out at once (wrapping the client's set)
const set0 = faders.set.bind(faders);
faders.set = (b: Record<string, unknown>) => {
  set0(b);
  if (quiet || !out() || typeof b.ch !== 'number') return;
  const c = faders.ch(b.ch);
  diff([c]);
};

// anything else (the TAP, another browser): read the console while an output is chosen, ten times a second
let polling = 0;
function poll(): void {
  clearInterval(polling);
  if (!out()) return;
  polling = window.setInterval(async () => {
    try {
      const d = await (await fetch(`${DAEMON}/api/faders`, { cache: 'no-store' })).json();
      diff(d.channels ?? []);
    } catch { /* TAP away */ }
  }, 100);
}

// ── the card in SETTINGS ──────────────────────────────────────────────────────────────────────────────────────────
const lines: string[] = [];
function log(s: string): void {
  lines.unshift(s);
  lines.length = Math.min(lines.length, 6);
  const m = card?.querySelector('.midi-log');
  if (m) m.textContent = lines.join('\n');
}

function ports(sel: HTMLSelectElement, list: Iterable<MIDIInput | MIDIOutput> | undefined, first: [string, string], now: string): void {
  sel.innerHTML = [first, ...Array.from(list ?? [], (p) => [p.id, p.name ?? p.id] as [string, string])]
    .map(([v, l]) => `<option value="${v}"${v === now ? ' selected' : ''}>${l.replace(/</g, '&lt;')}</option>`).join('');
}

function wire(): void {
  if (!access) return;
  access.inputs.forEach((p) => { p.onmidimessage = conf.on && (conf.inId === '*' || conf.inId === p.id) ? onMidi : null; });
  if (card) {
    ports(card.querySelector('#midiIn')!, access.inputs.values(), ['*', 'All inputs'], conf.inId);
    ports(card.querySelector('#midiOut')!, access.outputs.values(), ['', '- none -'], conf.outId);
  }
  known.clear();
  poll();
}

async function enable(): Promise<void> {
  if (!access) {
    if (!navigator.requestMIDIAccess) { log('This browser has no Web MIDI (use Chrome or Edge).'); return; }
    try { access = await navigator.requestMIDIAccess({ sysex: false }); }
    catch { log('MIDI was not allowed by the browser.'); return; }
    access.onstatechange = () => wire();
  }
  wire();
}

function mapTable(): string {
  return conf.map === 'cc'
    ? `MIDI ch n = console CH n (1-${CHANNELS})\n` + CTLS.map((k) => `CC ${String(CC[k]).padStart(2)}  ${NAME[k]}`).join('\n')
    : `HUI on MIDI ch 1, strips 1-8 = CH ${conf.bank}-${conf.bank + 7}\nFADER 14-bit + touch · V-POT = PAN\nMUTE = CH ON off · SOLO · ping answered`;
}

/** the layer at launch: on as it was left (its controls are the MIDI module, in CONTROL) */
export function initMidiLayer(): void {
  if (conf.on) void enable();
}

/**
 * The MIDI module, a tab of CONTROL beside EMBER+, SNMP and ST 2138 (user, 2026-12-12: "this midi stuff now moves to
 * the control modules"; it was a card in SETTINGS): on, input, output, map, HUI bank, the map and what came in.
 */
export function midiModule(host: HTMLElement): void {
  if (document.getElementById('midiCard')) return;
  host.innerHTML = `<section class="dv-m498 midi-mod" data-rack-break="page" data-rack-group="MIDI" data-rack-units="4" style="--rack-units:4" aria-label="MIDI">
      <div class="dv-m498-top"><span>WBS</span><i class="dv-screw"></i><span>MIDI</span></div><div class="wbs-mod-does">MIDI</div>
      <div class="midi-card" id="midiCard"></div>
      <i class="dv-screw dv-screw-bottom"></i>
    </section>`;
  card = host.querySelector<HTMLElement>('#midiCard')!;
  card.innerHTML = `
    <div class="drawer-section-sub">MIDI IN → CONSOLE → MIDI OUT</div>
    <label class="drawer-row"><input type="checkbox" id="midiOn"${conf.on ? ' checked' : ''}><span>MIDI layer on</span></label>
    <div class="drawer-row"><label for="midiIn">Input</label><select id="midiIn" class="ctrl-select"></select></div>
    <div class="drawer-row"><label for="midiOut">Output</label><select id="midiOut" class="ctrl-select"></select></div>
    <div class="drawer-row"><label for="midiMap">Map</label><select id="midiMap" class="ctrl-select">
      <option value="cc"${conf.map === 'cc' ? ' selected' : ''}>WBS CC (channel = channel)</option>
      <option value="hui"${conf.map === 'hui' ? ' selected' : ''}>Mackie HUI</option></select></div>
    <div class="drawer-row midi-bank"${conf.map === 'hui' ? '' : ' hidden'}><label for="midiBank">HUI strips 1-8</label>
      <select id="midiBank" class="ctrl-select">${[1, 2, 3].map((b) => `<option value="${b}"${b === conf.bank ? ' selected' : ''}>CH ${b}-${b + 7}</option>`).join('')}</select></div>
    <pre class="midi-map">${mapTable()}</pre>
    <pre class="midi-log" aria-live="polite"></pre>`;
  const q = <T extends HTMLElement>(s: string) => card!.querySelector<T>(s)!;
  q<HTMLInputElement>('#midiOn').addEventListener('change', (e) => { conf.on = (e.target as HTMLInputElement).checked; save(); void enable(); });
  q<HTMLSelectElement>('#midiIn').addEventListener('change', (e) => { conf.inId = (e.target as HTMLSelectElement).value; save(); wire(); });
  q<HTMLSelectElement>('#midiOut').addEventListener('change', (e) => { conf.outId = (e.target as HTMLSelectElement).value; save(); wire(); });
  q<HTMLSelectElement>('#midiMap').addEventListener('change', (e) => {
    conf.map = (e.target as HTMLSelectElement).value as MapName; save();
    q('.midi-bank').hidden = conf.map !== 'hui'; q('.midi-map').textContent = mapTable(); wire();
  });
  q<HTMLSelectElement>('#midiBank').addEventListener('change', (e) => { conf.bank = +(e.target as HTMLSelectElement).value; save(); q('.midi-map').textContent = mapTable(); wire(); });
  wire();
}
