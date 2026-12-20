/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The module inserts on the router's inputs (the FILTERS and COMPRESSOR racks), and a bench that measures a module.
 *
 * Why: the Ward-Beck module DSPs run in the browser as Rust compiled to WebAssembly (Ward-Beck-Plugin-Core web-dsp
 * → public/wbs-web-dsp.wasm). It is the same code as the VST3 / CLAP (CLever Audio Plug-in) plugins and the Audio Tap's inserts. A separate
 * file, because it is the only file that talks to that WASM. The bench is here too, because it uses the same WASM
 * module and its command format.
 *
 * Each router input row (0 … 8) has its own chain. The chain of the input that plays runs:
 * - in the Web Audio graph (an AudioWorklet between the input trim and the HPF (High-Pass Filter): heard, metered, on Cue);
 * - on the blocks of an MXL (Media eXchange Layer) feed (Network, MoIP, the TAP's own flows). These reach the meters without the graph,
 *   so the same WebAssembly runs on this thread.
 *
 * The racks place modules (`place`): a module on a row, in or out, with its settings. The chains are made from the
 * places in rack order (FILTERS before DYNAMICS). The bench (response, transfer) measures a module's curves for the
 * deep panel on a private copy that nobody hears.
 *
 * Used by: src/app.ts, src/modules/insert-rack.ts, src/modules/deep-panel.ts, racks.ts, graph.ts, sources/mxl-flow.ts.
 */

/** One module that the WASM (WebAssembly) has: id, name, year and rack category. */
export interface ModuleInfo { id: string; name: string; year: number; category: 'FILTERS' | 'DYNAMICS' | 'REVERB' }
/** Where a module is: its router row, in or out, and its settings. */
export interface Place { row: number; on: boolean; settings: Record<string, number | boolean | string> }

/** The old localStorage key of the places. The constructor removes it. */
const KEY = 'xtm.inserts';
/** The URL (Uniform Resource Locator) of the module DSPs' WASM. */
const WASM_URL = './wbs-web-dsp.wasm';
/** The URL of the AudioWorklet that runs the chains on the audio thread. */
const WORKLET_URL = './wbs-inserts-processor.js';

/** The exports of the module DSPs' WASM: memory, a command channel (JSON (JavaScript Object Notation) in, JSON out), the I/O buffer and the block process. */
type Exports = {
  memory: WebAssembly.Memory;
  wbs_alloc(n: number): number;
  wbs_command(p: number, n: number): number;
  wbs_reply(): number;
  wbs_io(): number;
  wbs_process(slot: number, frames: number, rate: number): number;
};

/** Gives a module's model from its rack id. Why: a rack can hold several of one module (M466, M466.2 … M466.4). */
export const modelOf = (id: string): string => id.split('.')[0];
/** Gives the copy number of a rack id (M466 = 1, M466.2 = 2). Why: copies of one model sort in order. */
const copyOf = (id: string): number => +(id.split('.')[1] ?? 1);

/** The inserts: the module list, the places, and the chains on this thread and on the audio thread. */
export class Inserts {
  modules: ModuleInfo[] = [];
  /** Where each module is, by module id. */
  places: Record<string, Place> = {};
  /** The router row that plays (-1: none). */
  row = -1;
  private mod: WebAssembly.Module | null = null;
  private x: Exports | null = null;
  private node: AudioWorkletNode | null = null;
  private graphMeters: Record<string, unknown[]> = {};
  private listeners = new Set<() => void>();
  private ready: Promise<boolean>;

  /** Removes the old saved chains and starts to load the WASM. */
  constructor() {
    // The racks' modules are now MXL receivers that the TAP runs (racks.ts; user, 2026-12-03: "the chain 1-9 replaced
    // with a receiver"). Remove the chains that the old INPUT keys saved, so that nothing plays that the user cannot see.
    try { localStorage.removeItem(KEY); } catch { /* private window */ }
    this.ready = this.load();
  }

  /** Loads the WASM, reads its module list and makes the chains. Gives false when it fails. Why: the inserts need the DSP (Digital Signal Processing). */
  private async load(): Promise<boolean> {
    try {
      const res = await fetch(WASM_URL);
      this.mod = await WebAssembly.compile(await res.arrayBuffer());
      this.x = (await WebAssembly.instantiate(this.mod, {})).exports as unknown as Exports;
      this.modules = ((this.local({ status: true }) as { modules: ModuleInfo[] }).modules) ?? [];
      // Keep the saved places, but remove the modules that this build does not have.
      for (const id of Object.keys(this.places)) if (!this.modules.some((m) => m.id === modelOf(id))) delete this.places[id];
      this.rebuild();
      this.emit();
      return true;
    } catch (err) {
      console.warn('[inserts] the module DSP did not load:', err);
      return false;
    }
  }

  /** Gives a promise of the load result. Why: callers wait for the DSP. */
  whenReady(): Promise<boolean> { return this.ready; }

  /** Calls `cb` after each change. Gives the function that stops the calls. Why: the faces draw again. */
  onChange(cb: () => void): () => void { this.listeners.add(cb); return () => this.listeners.delete(cb); }
  /** Calls each listener. */
  private emit(): void { this.listeners.forEach((cb) => cb()); }

  /** Sends one command to the copy on this thread (gives its reply) and to the copy on the audio thread. Why: the two copies must agree. */
  private cmd(c: unknown): any {
    this.node?.port.postMessage({ cmd: JSON.stringify(c) });
    return this.local(c);
  }

  /** Asks the copy on this thread only (status, meters, defaults). Gives null before the WASM loads. */
  private local(c: unknown): any {
    const text = JSON.stringify(c);
    if (!this.x) return null;
    const b = new TextEncoder().encode(text);
    const p = this.x.wbs_alloc(b.length);
    new Uint8Array(this.x.memory.buffer, p, b.length).set(b);
    const n = this.x.wbs_command(p, b.length);
    return JSON.parse(new TextDecoder().decode(new Uint8Array(this.x.memory.buffer, this.x.wbs_reply(), n)));
  }

  /** Gives the modules on `row` in rack order (FILTERS first, then DYNAMICS; in a rack, the rack's order). Why: the chain runs in this order. */
  chainOf(row: number): string[] {
    const order = this.modules.map((m) => m.id);
    return Object.keys(this.places).filter((id) => this.places[id].row === row)
      .sort((a, b) => order.indexOf(modelOf(a)) - order.indexOf(modelOf(b)) || copyOf(a) - copyOf(b));
  }

  /** Makes each chain from the places, and keeps the settings that the DSP accepted. A new chain starts its DSP again, so call it only when a row changes. */
  private rebuild(): void {
    const chains: Record<string, unknown[]> = {};
    for (let r = 0; r < 9; r++) {
      const ids = this.chainOf(r);
      if (ids.length) chains[String(r)] = ids.map((id) => ({ module: modelOf(id), on: this.places[id].on, settings: this.places[id].settings }));
    }
    this.cmd({ load: chains });
    // Read what the DSP made of the saved settings (the DSP checks the ranges).
    const st = this.local({ status: true });
    for (const [slot, list] of Object.entries<any[]>(st?.slots ?? {})) {
      const ids = this.chainOf(+slot);
      list.forEach((ins, i) => { const id = ids[i]; if (id && modelOf(id) === ins.module) this.places[id].settings = ins.settings; });
    }
    this.save();
  }

  /** Saves the places in localStorage. */
  private save(): void {
    try { localStorage.setItem(KEY, JSON.stringify(this.places)); } catch { /* private window */ }
  }

  /** Puts module `id` on router row `row` (-1: out of each chain). Why: the rack's row keys. */
  place(id: string, row: number): void {
    const p = this.places[id];
    if (row < 0) { if (p) { delete this.places[id]; this.rebuild(); this.emit(); } return; }
    this.places[id] = { row, on: p?.on ?? true, settings: p?.settings ?? { ...this.defaultsOf(id) } };
    this.rebuild();
    this.emit();
  }

  /** The defaults of each model, after the DSP gave them. */
  private defaultCache: Record<string, Place['settings']> = {};
  /** Gives the panel's defaults of module `id` (the settings of a new module). Why: a face has values before the module plays. */
  defaultsOf(id: string): Place['settings'] {
    // Keep them only after the DSP answered. Before it loads, there are none, and the next call asks again.
    const m = modelOf(id);
    const d = this.defaultCache[m] ?? this.local({ defaults: m });
    if (d) this.defaultCache[m] = d;
    return d ?? {};
  }

  /** Gives the slot (row) and the index in the chain of module `id`, or null when it is not placed. */
  private index(id: string): { slot: string; index: number } | null {
    const p = this.places[id];
    if (!p) return null;
    return { slot: String(p.row), index: this.chainOf(p.row).indexOf(id) };
  }

  /** Switches module `id` in or out. Why: the IN key of a module. */
  setOn(id: string, on: boolean): void {
    const at = this.index(id);
    if (!at) return;
    this.places[id].on = on;
    this.cmd({ ...at, on });
    this.save();
    this.emit();
  }

  /** Changes some controls of module `id`. Gives an error in words, or null. Why: the module's knobs and keys. */
  set(id: string, changes: Place['settings']): string | null {
    const at = this.index(id);
    if (!at) return 'not in a chain';
    const r = this.cmd({ ...at, settings: changes });
    if (r?.error) return r.error;
    Object.assign(this.places[id].settings, changes);
    this.save();
    this.emit();
    return null;
  }

  /** A private copy of the module DSPs that nobody hears. The deep panel measures a module's curves on it. */
  private bench: Exports | null = null;
  /** Gives the bench copy, and makes it the first time. Gives null when the WASM did not load. */
  private async benchX(): Promise<Exports | null> {
    if (this.bench) return this.bench;
    if (!(await this.ready) || !this.mod) return null;
    this.bench = (await WebAssembly.instantiate(this.mod, {})).exports as unknown as Exports;
    return this.bench;
  }
  /** Sends one command to the bench copy and gives its reply. */
  private benchCmd(x: Exports, c: unknown): any {
    const b = new TextEncoder().encode(JSON.stringify(c));
    const p = x.wbs_alloc(b.length);
    new Uint8Array(x.memory.buffer, p, b.length).set(b);
    const n = x.wbs_command(p, b.length);
    return JSON.parse(new TextDecoder().decode(new Uint8Array(x.memory.buffer, x.wbs_reply(), n)));
  }
  /** Loads a new `model` with `settings` on the bench and runs `blocks` blocks. `feed` fills each block's input (k ≥ 0) and reads its output (k < 0). Gives false on an error. */
  private async run(model: string, settings: Place['settings'], blocks: number, feed: (io: Float32Array, block: number) => void): Promise<boolean> {
    const x = await this.benchX();
    if (!x) return false;
    // The KEY level belongs to the rack, not to the module.
    const { key_db: _k, ...own } = settings as Record<string, unknown>;
    const r = this.benchCmd(x, { load: { 8: [{ module: model, on: true, settings: own }] } });
    if (r?.error) return false;
    for (let k = 0; k < blocks; k++) {
      const io = new Float32Array(x.memory.buffer, x.wbs_io(), 256);
      feed(io, k);
      x.wbs_process(8, 128, 48000);
      feed(new Float32Array(x.memory.buffer, x.wbs_io(), 256), -1 - k);
    }
    return true;
  }

  /** Gives the frequency response (decibels) of `model` at `settings`, at each of `freqs` hertz, from a small impulse. Why: the deep panel draws the curve. */
  async response(model: string, settings: Place['settings'], freqs: number[]): Promise<number[] | null> {
    const N = 64 * 128, A = 1e-3, out = new Float32Array(N);
    const ok = await this.run(model, settings, N / 128, (io, k) => {
      if (k >= 0) { io.fill(0); if (k === 0) io[0] = A; }
      else out.set(io.subarray(0, 128), (-1 - k) * 128);
    });
    if (!ok) return null;
    return freqs.map((f) => {
      const w = (2 * Math.PI * f) / 48000;
      let re = 0, im = 0;
      for (let n = 0; n < N; n++) { re += out[n]! * Math.cos(w * n); im -= out[n]! * Math.sin(w * n); }
      return 20 * Math.log10(Math.max(1e-9, Math.hypot(re, im) / A));
    });
  }

  /**
   * Gives the in → out level (dBFS, a 1 kHz tone) of `model` at `settings`, at each of `levels` dBFS.
   *
   * Why: the deep panel draws the transfer curve. Each level runs until the slowest release settles (0.4 s, plus
   * three times the longest RLS), so that the curve is the module's steady state.
   */
  async transfer(model: string, settings: Place['settings'], levels: number[]): Promise<number[] | null> {
    const out: number[] = [];
    const rls = Object.entries(settings).filter(([k, v]) => /rls_s$/.test(k) && typeof v === 'number').map(([, v]) => v as number);
    const B = Math.ceil(((0.4 + 3 * Math.min(5, Math.max(0, ...rls))) * 48000) / 128), tail = 24;
    for (const lv of levels) {
      const a = 10 ** (lv / 20) * Math.SQRT2;
      let sq = 0, n = 0, t = 0;
      const ok = await this.run(model, settings, B, (io, k) => {
        if (k >= 0) { for (let i = 0; i < 128; i++) { const v = a * Math.sin((2 * Math.PI * 1000 * (t + i)) / 48000); io[i] = v; io[128 + i] = v; } t += 128; }
        else if (-1 - k >= B - tail) { for (let i = 0; i < 128; i++) { sq += io[i]! * io[i]!; n++; } }
      });
      if (!ok) return null;
      out.push(10 * Math.log10(Math.max(1e-12, sq / Math.max(1, n))));
    }
    return out;
  }

  /** Gives the meters of module `id` (M466 gain reduction, M467 gate), from the path that runs it. Why: the faces draw them. */
  meters(id: string): Record<string, number | boolean> | null {
    const at = this.index(id);
    if (!at) return null;
    const src = this.node && this.graphLive() ? this.graphMeters : this.local({ meters: true });
    return (src?.[at.slot]?.[at.index] as Record<string, number | boolean>) ?? null;
  }

  /** True when the graph's chain is the one that plays (no MXL feed). attach() sets it. */
  private graphLive = () => true;

  /** Sets the router row that plays. Why: the app follows the meters' INPUT. */
  setRow(row: number): void {
    if (row === this.row) return;
    this.row = row;
    this.node?.port.postMessage({ row });
    this.emit();
  }

  /**
   * Puts the inserts into the Web Audio graph: `from` → inserts → `to`, in place of `from` → `to`.
   *
   * Why: the chain is heard, metered and on Cue. `mxlFeeding()` is true when an MXL feed has the meters. The graph's
   * input is then silent, and this thread processes the blocks.
   */
  async attach(ctx: AudioContext, from: AudioNode, to: AudioNode, mxlFeeding: () => boolean): Promise<void> {
    if (!(await this.ready) || !this.mod || this.node || !ctx.audioWorklet) return;
    try {
      await ctx.audioWorklet.addModule(WORKLET_URL);
      const node = new AudioWorkletNode(ctx, 'wbs-inserts', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [6] });
      node.port.onmessage = (e) => { if (e.data?.meters) this.graphMeters = e.data.meters; };
      node.port.postMessage({ wasm: this.mod });
      this.node = node;
      this.graphLive = () => !mxlFeeding();
      this.rebuild(); // the same chains on the audio thread
      node.port.postMessage({ row: this.row });
      node.channelCountMode = 'explicit';
      node.channelCount = 6;
      node.channelInterpretation = 'speakers';
      from.disconnect(to);
      from.connect(node);
      node.connect(to);
    } catch (err) {
      console.warn('[inserts] no AudioWorklet for the module DSP:', err);
    }
  }

  /** Processes an MXL feed's block (L, R, any length) in place with the chain of the row that plays. Why: an MXL feed does not go through the graph. */
  processBlock(l: Float32Array, r: Float32Array, rate: number): void {
    const x = this.x;
    if (!x || this.row < 0) return;
    for (let o = 0; o < l.length; o += 128) {
      const n = Math.min(128, l.length - o);
      const io = new Float32Array(x.memory.buffer, x.wbs_io(), 256);
      io.set(l.subarray(o, o + n), 0);
      io.set(r.subarray(o, o + n), 128);
      if (!x.wbs_process(this.row, n, rate)) return;
      l.set(io.subarray(0, n), o);
      r.set(io.subarray(128, 128 + n), o);
    }
  }
}

/** The one set of inserts of the console. */
export const inserts = new Inserts();
