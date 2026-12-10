/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Module inserts on the router's inputs (the FILTERS and COMPRESSOR racks): the Ward-Beck module DSPs, Rust
 * compiled to WebAssembly (Ward-Beck-Plugin-Core web-dsp → public/wbs-web-dsp.wasm), the same code as the
 * VST3 / CLAP plugins and the Audio Tap's inserts.
 *
 * Each router input row (0 … 8) has its own chain; the chain of the input that is playing runs:
 *   - in the Web Audio graph (an AudioWorklet between the input trim and the HPF: heard, metered, on Cue)
 *   - over the blocks of an MXL feed (Network, MoIP, the TAP's own flows), which reach the meters without
 *     the graph: the same WebAssembly, on this thread.
 *
 * The racks place modules (`place`): a module on a row, switched in or out, with its settings. Chains are
 * built from the places in rack order (FILTERS before DYNAMICS) and kept in localStorage.
 */

export interface ModuleInfo { id: string; name: string; year: number; category: 'FILTERS' | 'DYNAMICS' | 'REVERB' }
export interface Place { row: number; on: boolean; settings: Record<string, number | boolean | string> }

const KEY = 'xtm.inserts';
const WASM_URL = './wbs-web-dsp.wasm';
const WORKLET_URL = './wbs-inserts-processor.js';

type Exports = {
  memory: WebAssembly.Memory;
  wbs_alloc(n: number): number;
  wbs_command(p: number, n: number): number;
  wbs_reply(): number;
  wbs_io(): number;
  wbs_process(slot: number, frames: number, rate: number): number;
};

/** A module's model from its rack id: a rack can hold several of one module (M466, M466.2 … M466.4). */
export const modelOf = (id: string): string => id.split('.')[0];
const copyOf = (id: string): number => +(id.split('.')[1] ?? 1);

export class Inserts {
  modules: ModuleInfo[] = [];
  /** module id → where it is */
  places: Record<string, Place> = {};
  /** the router row playing (-1: none) */
  row = -1;
  private mod: WebAssembly.Module | null = null;
  private x: Exports | null = null;
  private node: AudioWorkletNode | null = null;
  private graphMeters: Record<string, unknown[]> = {};
  private listeners = new Set<() => void>();
  private ready: Promise<boolean>;

  constructor() {
    // the racks' modules are MXL receivers run by the TAP now (racks.ts, user 2026-12-03: "the chain 1-9 replaced
    // with a receiver"): chains on the router's inputs saved by the old INPUT keys are dropped, so nothing plays unseen
    try { localStorage.removeItem(KEY); } catch { /* private window */ }
    this.ready = this.load();
  }

  private async load(): Promise<boolean> {
    try {
      const res = await fetch(WASM_URL);
      this.mod = await WebAssembly.compile(await res.arrayBuffer());
      this.x = (await WebAssembly.instantiate(this.mod, {})).exports as unknown as Exports;
      this.modules = ((this.local({ status: true }) as { modules: ModuleInfo[] }).modules) ?? [];
      // the saved places, dropping modules this build does not have
      for (const id of Object.keys(this.places)) if (!this.modules.some((m) => m.id === modelOf(id))) delete this.places[id];
      this.rebuild();
      this.emit();
      return true;
    } catch (err) {
      console.warn('[inserts] the module DSP did not load:', err);
      return false;
    }
  }

  whenReady(): Promise<boolean> { return this.ready; }

  onChange(cb: () => void): () => void { this.listeners.add(cb); return () => this.listeners.delete(cb); }
  private emit(): void { this.listeners.forEach((cb) => cb()); }

  /** One command to this thread's copy (its reply) and to the audio thread's. */
  private cmd(c: unknown): any {
    this.node?.port.postMessage({ cmd: JSON.stringify(c) });
    return this.local(c);
  }

  /** A question for this thread's copy only (status, meters, defaults). */
  private local(c: unknown): any {
    const text = JSON.stringify(c);
    if (!this.x) return null;
    const b = new TextEncoder().encode(text);
    const p = this.x.wbs_alloc(b.length);
    new Uint8Array(this.x.memory.buffer, p, b.length).set(b);
    const n = this.x.wbs_command(p, b.length);
    return JSON.parse(new TextDecoder().decode(new Uint8Array(this.x.memory.buffer, this.x.wbs_reply(), n)));
  }

  /** The modules on `row`, in rack order (FILTERS first, then DYNAMICS; within a rack, the rack's order). */
  chainOf(row: number): string[] {
    const order = this.modules.map((m) => m.id);
    return Object.keys(this.places).filter((id) => this.places[id].row === row)
      .sort((a, b) => order.indexOf(modelOf(a)) - order.indexOf(modelOf(b)) || copyOf(a) - copyOf(b));
  }

  /** Every chain from the places (a new chain starts its DSP afresh: only on a change of row). */
  private rebuild(): void {
    const chains: Record<string, unknown[]> = {};
    for (let r = 0; r < 9; r++) {
      const ids = this.chainOf(r);
      if (ids.length) chains[String(r)] = ids.map((id) => ({ module: modelOf(id), on: this.places[id].on, settings: this.places[id].settings }));
    }
    this.cmd({ load: chains });
    // what the DSP made of the saved settings (ranges checked there)
    const st = this.local({ status: true });
    for (const [slot, list] of Object.entries<any[]>(st?.slots ?? {})) {
      const ids = this.chainOf(+slot);
      list.forEach((ins, i) => { const id = ids[i]; if (id && modelOf(id) === ins.module) this.places[id].settings = ins.settings; });
    }
    this.save();
  }

  private save(): void {
    try { localStorage.setItem(KEY, JSON.stringify(this.places)); } catch { /* private window */ }
  }

  /** Puts module `id` on router row `row` (-1: out of every chain). */
  place(id: string, row: number): void {
    const p = this.places[id];
    if (row < 0) { if (p) { delete this.places[id]; this.rebuild(); this.emit(); } return; }
    this.places[id] = { row, on: p?.on ?? true, settings: p?.settings ?? { ...this.defaultsOf(id) } };
    this.rebuild();
    this.emit();
  }

  private defaultCache: Record<string, Place['settings']> = {};
  /** The panel's defaults of module `id` (what a fresh one is set to). */
  defaultsOf(id: string): Place['settings'] {
    // kept only once the DSP has answered (asked before it has loaded: none yet, asked again next time)
    const m = modelOf(id);
    const d = this.defaultCache[m] ?? this.local({ defaults: m });
    if (d) this.defaultCache[m] = d;
    return d ?? {};
  }

  private index(id: string): { slot: string; index: number } | null {
    const p = this.places[id];
    if (!p) return null;
    return { slot: String(p.row), index: this.chainOf(p.row).indexOf(id) };
  }

  /** Switch module `id` in or out. */
  setOn(id: string, on: boolean): void {
    const at = this.index(id);
    if (!at) return;
    this.places[id].on = on;
    this.cmd({ ...at, on });
    this.save();
    this.emit();
  }

  /** Change some of module `id`'s controls. Returns an error in words, or null. */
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

  /** A private copy of the module DSPs, never heard: the deep panel measures a module's curves on it. */
  private bench: Exports | null = null;
  private async benchX(): Promise<Exports | null> {
    if (this.bench) return this.bench;
    if (!(await this.ready) || !this.mod) return null;
    this.bench = (await WebAssembly.instantiate(this.mod, {})).exports as unknown as Exports;
    return this.bench;
  }
  private benchCmd(x: Exports, c: unknown): any {
    const b = new TextEncoder().encode(JSON.stringify(c));
    const p = x.wbs_alloc(b.length);
    new Uint8Array(x.memory.buffer, p, b.length).set(b);
    const n = x.wbs_command(p, b.length);
    return JSON.parse(new TextDecoder().decode(new Uint8Array(x.memory.buffer, x.wbs_reply(), n)));
  }
  /** `model` set to `settings`, fresh, on the bench; then `feed` gets each block's input to fill and its output. */
  private async run(model: string, settings: Place['settings'], blocks: number, feed: (io: Float32Array, block: number) => void): Promise<boolean> {
    const x = await this.benchX();
    if (!x) return false;
    // the KEY level is the rack's, not the module's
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

  /** Frequency response (dB) of `model` at `settings`, at each of `freqs` Hz: a small impulse through it. */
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

  /** In → out level (dBFS, a 1 kHz tone) of `model` at `settings`, at each of `levels` dBFS: each held until the
   *  slowest release has settled (0.4 s, plus three of the longest RLS), so the curve is the module's steady state. */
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

  /** Module `id`'s meters (M466 gain reduction, M467 gate), from whichever path is running it. */
  meters(id: string): Record<string, number | boolean> | null {
    const at = this.index(id);
    if (!at) return null;
    const src = this.node && this.graphLive() ? this.graphMeters : this.local({ meters: true });
    return (src?.[at.slot]?.[at.index] as Record<string, number | boolean>) ?? null;
  }

  private graphLive = () => true;

  /** The playing router row (the app follows the meters' INPUT). */
  setRow(row: number): void {
    if (row === this.row) return;
    this.row = row;
    this.node?.port.postMessage({ row });
    this.emit();
  }

  /**
   * Into the Web Audio graph: `from` → inserts → `to` instead of `from` → `to`. `mxlFeeding()` says when an
   * MXL feed owns the meters (the graph's input is silent then, and this thread processes the blocks).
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

  /** An MXL feed's block (L, R, any length), processed in place by the playing row's chain. */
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

/** The one set of inserts the console has. */
export const inserts = new Inserts();
