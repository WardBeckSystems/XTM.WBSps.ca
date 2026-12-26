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
export interface ModuleInformation { id: string; name: string; year: number; category: 'FILTERS' | 'DYNAMICS' | 'REVERB' }
/** Where a module is: its router row, in or out, and its settings. */
export interface Place { row: number; on: boolean; settings: Record<string, number | boolean | string> }

/** The old localStorage key of the places. The constructor removes it. */
const KEY = 'xtm.inserts';
/** The URL (Uniform Resource Locator) of the module DSPs' WASM: the build names it with its digest in index.html
 * (tools/web-dsp-plugin.mjs, XTM.WBSps.ca#309); a page with no such name (the Tap's, a development server) takes the plain one. */
const WASM_URL = (typeof document !== 'undefined' && document.querySelector<HTMLMetaElement>('meta[name="wbs-web-dsp"]')?.content) || './wbs-web-dsp.wasm';
/** The URL of the AudioWorklet that runs the chains on the audio thread. */
const WORKLET_URL = './wbs-inserts-processor.js';

/** The exports of the module DSPs' WASM: memory, a command channel (JSON (JavaScript Object Notation) in, JSON out), the I/O buffer and the block process. */
type Exports = {
  memory: WebAssembly.Memory;
  wbs_alloc(byteCount: number): number;
  wbs_command(pointer: number, byteCount: number): number;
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
  modules: ModuleInformation[] = [];
  /** Where each module is, by module id. */
  places: Record<string, Place> = {};
  /** The router row that plays (-1: none). */
  row = -1;
  private compiledModule: WebAssembly.Module | null = null;
  private moduleExports: Exports | null = null;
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
      const response = await fetch(WASM_URL);
      this.compiledModule = await WebAssembly.compile(await response.arrayBuffer());
      this.moduleExports = (await WebAssembly.instantiate(this.compiledModule, {})).exports as unknown as Exports;
      this.modules = ((this.local({ status: true }) as { modules: ModuleInformation[] }).modules) ?? [];
      // Keep the saved places, but remove the modules that this build does not have.
      for (const id of Object.keys(this.places)) if (!this.modules.some((moduleInformation) => moduleInformation.id === modelOf(id))) delete this.places[id];
      this.rebuild();
      this.emit();
      return true;
    } catch (loadError) {
      console.warn('[inserts] the module DSP did not load:', loadError);
      return false;
    }
  }

  /** Gives a promise of the load result. Why: callers wait for the DSP. */
  whenReady(): Promise<boolean> { return this.ready; }

  /** Calls `cb` after each change. Gives the function that stops the calls. Why: the faces draw again. */
  onChange(listener: () => void): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  /** Calls each listener. */
  private emit(): void { this.listeners.forEach((listener) => listener()); }

  /** Sends one command to the copy on this thread (gives its reply) and to the copy on the audio thread. Why: the two copies must agree. */
  private command(message: unknown): any {
    this.node?.port.postMessage({ cmd: JSON.stringify(message) });
    return this.local(message);
  }

  /** Asks the copy on this thread only (status, meters, defaults). Gives null before the WASM loads. */
  private local(message: unknown): any {
    const text = JSON.stringify(message);
    if (!this.moduleExports) return null;
    const bytes = new TextEncoder().encode(text);
    const pointer = this.moduleExports.wbs_alloc(bytes.length);
    new Uint8Array(this.moduleExports.memory.buffer, pointer, bytes.length).set(bytes);
    const replyLength = this.moduleExports.wbs_command(pointer, bytes.length);
    return JSON.parse(new TextDecoder().decode(new Uint8Array(this.moduleExports.memory.buffer, this.moduleExports.wbs_reply(), replyLength)));
  }

  /** Gives the modules on `row` in rack order (FILTERS first, then DYNAMICS; in a rack, the rack's order). Why: the chain runs in this order. */
  chainOf(row: number): string[] {
    const order = this.modules.map((moduleInformation) => moduleInformation.id);
    return Object.keys(this.places).filter((id) => this.places[id].row === row)
      .sort((firstId, secondId) => order.indexOf(modelOf(firstId)) - order.indexOf(modelOf(secondId)) || copyOf(firstId) - copyOf(secondId));
  }

  /** Makes each chain from the places, and keeps the settings that the DSP accepted. A new chain starts its DSP again, so call it only when a row changes. */
  private rebuild(): void {
    const chains: Record<string, unknown[]> = {};
    for (let row = 0; row < 9; row++) {
      const ids = this.chainOf(row);
      if (ids.length) chains[String(row)] = ids.map((id) => ({ module: modelOf(id), on: this.places[id].on, settings: this.places[id].settings }));
    }
    this.command({ load: chains });
    // Read what the DSP made of the saved settings (the DSP checks the ranges).
    const status = this.local({ status: true });
    for (const [slot, list] of Object.entries<any[]>(status?.slots ?? {})) {
      const ids = this.chainOf(+slot);
      list.forEach((insert, insertIndex) => { const id = ids[insertIndex]; if (id && modelOf(id) === insert.module) this.places[id].settings = insert.settings; });
    }
    this.save();
  }

  /** Saves the places in localStorage. */
  private save(): void {
    try { localStorage.setItem(KEY, JSON.stringify(this.places)); } catch { /* private window */ }
  }

  /** Puts module `id` on router row `row` (-1: out of each chain). Why: the rack's row keys. */
  place(id: string, row: number): void {
    const place = this.places[id];
    if (row < 0) { if (place) { delete this.places[id]; this.rebuild(); this.emit(); } return; }
    this.places[id] = { row, on: place?.on ?? true, settings: place?.settings ?? { ...this.defaultsOf(id) } };
    this.rebuild();
    this.emit();
  }

  /** The defaults of each model, after the DSP gave them. */
  private defaultCache: Record<string, Place['settings']> = {};
  /** Gives the panel's defaults of module `id` (the settings of a new module). Why: a face has values before the module plays. */
  defaultsOf(id: string): Place['settings'] {
    // Keep them only after the DSP answered. Before it loads, there are none, and the next call asks again.
    const model = modelOf(id);
    const defaults = this.defaultCache[model] ?? this.local({ defaults: model });
    if (defaults) this.defaultCache[model] = defaults;
    return defaults ?? {};
  }

  /** Gives the slot (row) and the index in the chain of module `id`, or null when it is not placed. */
  private index(id: string): { slot: string; index: number } | null {
    const place = this.places[id];
    if (!place) return null;
    return { slot: String(place.row), index: this.chainOf(place.row).indexOf(id) };
  }

  /** Switches module `id` in or out. Why: the IN key of a module. */
  setOn(id: string, on: boolean): void {
    const at = this.index(id);
    if (!at) return;
    this.places[id].on = on;
    this.command({ ...at, on });
    this.save();
    this.emit();
  }

  /** Changes some controls of module `id`. Gives an error in words, or null. Why: the module's knobs and keys. */
  set(id: string, changes: Place['settings']): string | null {
    const at = this.index(id);
    if (!at) return 'not in a chain';
    const reply = this.command({ ...at, settings: changes });
    if (reply?.error) return reply.error;
    Object.assign(this.places[id].settings, changes);
    this.save();
    this.emit();
    return null;
  }

  /** A private copy of the module DSPs that nobody hears. The deep panel measures a module's curves on it. */
  private bench: Exports | null = null;
  /** Gives the bench copy, and makes it the first time. Gives null when the WASM did not load. */
  private async benchExports(): Promise<Exports | null> {
    if (this.bench) return this.bench;
    if (!(await this.ready) || !this.compiledModule) return null;
    this.bench = (await WebAssembly.instantiate(this.compiledModule, {})).exports as unknown as Exports;
    return this.bench;
  }
  /** Sends one command to the bench copy and gives its reply. */
  private benchCommand(moduleExports: Exports, message: unknown): any {
    const bytes = new TextEncoder().encode(JSON.stringify(message));
    const pointer = moduleExports.wbs_alloc(bytes.length);
    new Uint8Array(moduleExports.memory.buffer, pointer, bytes.length).set(bytes);
    const replyLength = moduleExports.wbs_command(pointer, bytes.length);
    return JSON.parse(new TextDecoder().decode(new Uint8Array(moduleExports.memory.buffer, moduleExports.wbs_reply(), replyLength)));
  }
  /** Loads a new `model` with `settings` on the bench and runs `blocks` blocks. `feed` fills each block's input (k ≥ 0) and reads its output (k < 0). Gives false on an error. */
  private async run(model: string, settings: Place['settings'], blocks: number, feed: (io: Float32Array, block: number) => void): Promise<boolean> {
    const moduleExports = await this.benchExports();
    if (!moduleExports) return false;
    // The KEY level belongs to the rack, not to the module.
    const { key_db: _keyDecibels, ...own } = settings as Record<string, unknown>;
    const reply = this.benchCommand(moduleExports, { load: { 8: [{ module: model, on: true, settings: own }] } });
    if (reply?.error) return false;
    for (let blockIndex = 0; blockIndex < blocks; blockIndex++) {
      const io = new Float32Array(moduleExports.memory.buffer, moduleExports.wbs_io(), 256);
      feed(io, blockIndex);
      moduleExports.wbs_process(8, 128, 48000);
      feed(new Float32Array(moduleExports.memory.buffer, moduleExports.wbs_io(), 256), -1 - blockIndex);
    }
    return true;
  }

  /** Gives the frequency response (decibels) of `model` at `settings`, at each of `freqs` hertz, from a small impulse. Why: the deep panel draws the curve. */
  async response(model: string, settings: Place['settings'], frequencies: number[]): Promise<number[] | null> {
    const sampleCount = 64 * 128, impulseHeight = 1e-3, out = new Float32Array(sampleCount);
    const ok = await this.run(model, settings, sampleCount / 128, (io, blockIndex) => {
      if (blockIndex >= 0) { io.fill(0); if (blockIndex === 0) io[0] = impulseHeight; }
      else out.set(io.subarray(0, 128), (-1 - blockIndex) * 128);
    });
    if (!ok) return null;
    return frequencies.map((frequency) => {
      const angularStep = (2 * Math.PI * frequency) / 48000;
      let realPart = 0, imaginaryPart = 0;
      for (let sampleIndex = 0; sampleIndex < sampleCount; sampleIndex++) { realPart += out[sampleIndex]! * Math.cos(angularStep * sampleIndex); imaginaryPart -= out[sampleIndex]! * Math.sin(angularStep * sampleIndex); }
      return 20 * Math.log10(Math.max(1e-9, Math.hypot(realPart, imaginaryPart) / impulseHeight));
    });
  }

  /**
   * Gives the in → out level (dBFS, a 1 kHz tone) of `model` at `settings`, at each of `levels` dBFS.
   *
   * Why: the deep panel draws the transfer curve. Each level runs until the slowest release settles (0.4 s, plus
   * three times the longest release, the `RLS` knob), so that the curve is the module's steady state.
   */
  async transfer(model: string, settings: Place['settings'], levels: number[]): Promise<number[] | null> {
    const out: number[] = [];
    const releaseSeconds = Object.entries(settings).filter(([key, value]) => /rls_s$/.test(key) && typeof value === 'number').map(([, value]) => value as number);
    const blockCount = Math.ceil(((0.4 + 3 * Math.min(5, Math.max(0, ...releaseSeconds))) * 48000) / 128), tail = 24;
    for (const level of levels) {
      const amplitude = 10 ** (level / 20) * Math.SQRT2;
      let sumOfSquares = 0, squaredCount = 0, sampleTime = 0;
      const ok = await this.run(model, settings, blockCount, (io, blockIndex) => {
        if (blockIndex >= 0) { for (let sampleIndex = 0; sampleIndex < 128; sampleIndex++) { const sample = amplitude * Math.sin((2 * Math.PI * 1000 * (sampleTime + sampleIndex)) / 48000); io[sampleIndex] = sample; io[128 + sampleIndex] = sample; } sampleTime += 128; }
        else if (-1 - blockIndex >= blockCount - tail) { for (let sampleIndex = 0; sampleIndex < 128; sampleIndex++) { sumOfSquares += io[sampleIndex]! * io[sampleIndex]!; squaredCount++; } }
      });
      if (!ok) return null;
      out.push(10 * Math.log10(Math.max(1e-12, sumOfSquares / Math.max(1, squaredCount))));
    }
    return out;
  }

  /** Gives the meters of module `id` (M466 gain reduction, M467 gate), from the path that runs it. Why: the faces draw them. */
  meters(id: string): Record<string, number | boolean> | null {
    const at = this.index(id);
    if (!at) return null;
    const source = this.node && this.graphLive() ? this.graphMeters : this.local({ meters: true });
    return (source?.[at.slot]?.[at.index] as Record<string, number | boolean>) ?? null;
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
  async attach(audioContext: AudioContext, from: AudioNode, to: AudioNode, mxlFeeding: () => boolean): Promise<void> {
    if (!(await this.ready) || !this.compiledModule || this.node || !audioContext.audioWorklet) return;
    try {
      await audioContext.audioWorklet.addModule(WORKLET_URL);
      const node = new AudioWorkletNode(audioContext, 'wbs-inserts', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [6] });
      node.port.onmessage = (messageEvent) => { if (messageEvent.data?.meters) this.graphMeters = messageEvent.data.meters; };
      node.port.postMessage({ wasm: this.compiledModule });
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
    } catch (attachError) {
      console.warn('[inserts] no AudioWorklet for the module DSP:', attachError);
    }
  }

  /** Processes an MXL feed's block (L, R, any length) in place with the chain of the row that plays. Why: an MXL feed does not go through the graph. */
  processBlock(left: Float32Array, right: Float32Array, rate: number): void {
    const moduleExports = this.moduleExports;
    if (!moduleExports || this.row < 0) return;
    for (let offset = 0; offset < left.length; offset += 128) {
      const frameCount = Math.min(128, left.length - offset);
      const io = new Float32Array(moduleExports.memory.buffer, moduleExports.wbs_io(), 256);
      io.set(left.subarray(offset, offset + frameCount), 0);
      io.set(right.subarray(offset, offset + frameCount), 128);
      if (!moduleExports.wbs_process(this.row, frameCount, rate)) return;
      left.set(io.subarray(0, frameCount), offset);
      right.set(io.subarray(128, 128 + frameCount), offset);
    }
  }
}

/** The one set of inserts of the console. */
export const inserts = new Inserts();
