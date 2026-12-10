/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The FILTERS and COMPRESSOR racks' modules on the audio thread: the Ward-Beck module DSPs (Rust, the same
 * code as the VST3 / CLAP plugins and the Audio Tap's inserts: Ward-Beck-Plugin-Core web-dsp) as
 * WebAssembly, run over the router input that is playing (its row's chain). 5.1 in and out: the modules work on L / R, the
 * other channels (C LFE Ls Rs) pass through.
 *
 * Port in:  {wasm: WebAssembly.Module}  {cmd: "<json>"}  {row: n}  {bypass: bool}
 * Port out: {meters: {...}} about ten times a second while a chain runs
 */
// An AudioWorklet has no TextEncoder / TextDecoder: UTF-8 by hand (the commands and replies are short JSON)
const utf8 = (t) => { const s = unescape(encodeURIComponent(t)); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
const text = (b) => { let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); try { return decodeURIComponent(escape(s)); } catch (_) { return s; } };

const ZERO = new Float32Array(128);
const zero = (n) => (n <= 128 ? ZERO.subarray(0, n) : new Float32Array(n));

class WbsInserts extends AudioWorkletProcessor {
  constructor() {
    super();
    this.x = null; this.row = -1; this.bypass = false; this.queue = []; this.n = 0;
    this.port.onmessage = (e) => {
      const d = e.data || {};
      if (d.wasm) {
        try {
          this.x = new WebAssembly.Instance(d.wasm, {}).exports;
          this.queue.splice(0).forEach((c) => this.cmd(c));
        } catch (err) { this.port.postMessage({ error: String(err) }); }
      }
      if (typeof d.cmd === 'string') this.x ? this.cmd(d.cmd) : this.queue.push(d.cmd);
      if (typeof d.row === 'number') this.row = d.row;
      if (typeof d.bypass === 'boolean') this.bypass = d.bypass;
    };
  }
  cmd(json) {
    const b = utf8(json);
    const p = this.x.wbs_alloc(b.length);
    new Uint8Array(this.x.memory.buffer, p, b.length).set(b);
    const n = this.x.wbs_command(p, b.length);
    return text(new Uint8Array(this.x.memory.buffer, this.x.wbs_reply(), n));
  }
  process(inputs, outputs) {
    const i = inputs[0], o = outputs[0];
    if (!o || !o.length) return true;
    if (!i || !i.length) { o.forEach((c) => c.fill(0)); return true; }
    const l = i[0], r = i[1] || i[0];
    const frames = l.length;
    if (this.x && !this.bypass && this.row >= 0 && frames <= 128) {
      const io = new Float32Array(this.x.memory.buffer, this.x.wbs_io(), 256);
      io.set(l, 0); io.set(r, 128);
      if (this.x.wbs_process(this.row, frames, sampleRate)) {
        o[0].set(io.subarray(0, frames));
        if (o[1]) o[1].set(io.subarray(128, 128 + frames));
        for (let c = 2; c < o.length; c++) o[c].set(i[c] || zero(frames));
        if (++this.n % 37 === 0) this.port.postMessage({ meters: JSON.parse(this.cmd('{"meters":true}')) });
        return true;
      }
    }
    for (let c = 0; c < o.length; c++) o[c].set(i[c] || (c === 1 ? r : zero(frames)));
    return true;
  }
}
registerProcessor('wbs-inserts', WbsInserts);
