/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * SIGNAL MAP (MOIP → SIGNAL MAP): every flow of the Tap and what feeds it, from the origins on the left to the
 * outputs on the right, from GET /api/graph (Ward-Beck-Audio-Tap apps/mxl/src/graph.rs).
 *
 * Why: XTM #25 / #107: the user must see where each signal comes from, and a fault upstream must show one time, at
 * its root, not on each flow below it. The Tap folds the faults (faults.rs); this view only draws them.
 *
 * Why a separate file: the map has its own poll, its own layout and its own canvas. app.ts builds it on its first
 * show (mountLazy).
 *
 * - A node is a lamp and a name. Green: the flow has level. Unlit: silent, or idle (`idle`: it carries nothing by
 *   design, also `idle_by: "inputs"`): idle is never a fault. Yellow: the root of a fault. A node that folds into a
 *   root (`folded_into`) is dim.
 * - An edge is lit (the flow colour) when the flow that feeds it has level, else unlit.
 * - A root fault is a yellow dot alarm over the map (`faults[0]`, and the count when there are more).
 * - Columns: the origins first (left), each flow one column right of its deepest input, the outputs (no flow after
 *   them) in the last column (right). A column taller than the view goes on in the next column: the map fits the
 *   height and grows sideways (the bay scrolls left-right).
 * - The poll runs only while the view shows (shownEvery), one request at a time.
 * - The colours are the theme's pipeline tokens (--pg-*), read at each draw.
 * - graph-layout.ts gives the columns and the alarm text (no DOM: tools/check-graph-layout.mjs tests it).
 */
import { tapBase } from '../core/tap-base';
import { shownEvery, putText, drawWhenShown } from '../modules/visible-loop';
import { setDotAlarm, clearDotAlarm } from './xtm/lib/dot-name';
import { SILENT_DB, place, alarmText, type MapNode, type MapReply, type Placed } from './graph-layout';

/** The poll interval of the map, in ms. Why: a map of some hundred flows costs the Tap one read of all rings. */
const POLL_MS = 3000;
/** The height of one row (a node), in CSS px. Why: the names must stay readable; a column wraps instead. */
const ROW_H = 14;
/** The width of one column, in CSS px: the lamp, the name and the gap to the next column. */
const COL_W = 190;
/** Characters of a node's name. Why: the name fits its column. */
const NAME_CHARS = 24;
/** Characters of the alarm. Why: two lines of big yellow letters fit over the map. */
const ALARM_COLS = 18;
/** True when the node has level. Why: its lamp and the edges out of it are lit. */
const live = (n: MapNode): boolean => !n.idle && n.kind !== 'origin' && (n.peak_db ?? -120) > SILENT_DB;

/**
 * The view of SIGNAL MAP: it polls the map while it shows and draws it on one canvas.
 *
 * Why: the XTM shows this view under MOIP → SIGNAL MAP.
 */
export class GraphView {
  private map: MapReply | null = null;
  private placed: Placed[] = [];
  private busy = false;
  private canvas!: HTMLCanvasElement;
  private wrap!: HTMLElement;
  private redraw: () => void = () => {};

  constructor(private el: HTMLElement) {}

  /** Draws the frame, starts the poll while the view shows and draws again on a resize. Why: app.ts calls it once. */
  build(): this {
    this.el.innerHTML = `<div class="routing-console-rack"><div class="rc-pipeline-graph sm-map">
      <div class="sm-bar"><div class="sm-alarm" data-sm-alarm></div><div class="pg-status" data-sm-status></div></div>
      <div class="sm-wrap" data-sm-wrap><canvas class="sm-canvas" data-sm-canvas aria-label="Signal map"></canvas></div>
    </div></div>`;
    this.canvas = this.el.querySelector('[data-sm-canvas]')!;
    this.wrap = this.el.querySelector('[data-sm-wrap]')!;
    this.redraw = drawWhenShown(this.wrap, () => this.draw());
    shownEvery(this.wrap, POLL_MS, () => void this.poll());
    new ResizeObserver(() => this.redraw()).observe(this.wrap);
    this.canvas.addEventListener('mousemove', (e) => this.hover(e));
    return this;
  }

  /** Reads /api/graph (one request at a time) and draws it. Why: the map changes as flows start and stop. */
  private async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const alarm = this.el.querySelector('[data-sm-alarm]');
    try {
      const r = await fetch(`${tapBase()}/api/graph`, { cache: 'no-store' });
      if (r.status === 404) { setDotAlarm(alarm, 'NO MAP: the Tap has no /api/graph; restart the Tap with this build', ALARM_COLS); return; }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      this.map = await r.json() as MapReply;
      this.redraw();
    } catch {
      setDotAlarm(alarm, 'NO TAP: the Ward-Beck Audio Tap does not answer', ALARM_COLS);
    } finally {
      this.busy = false;
    }
  }

  /** Reads a theme token of the map. Why: the map follows the theme (no colour in the code but the fall-back). */
  private token(css: CSSStyleDeclaration, name: string, fallback: string): string {
    return css.getPropertyValue(name).trim() || fallback;
  }

  /** Draws the map: the alarm, the counts, the edges, then the nodes. Why: after each poll and each resize. */
  private draw(): void {
    const m = this.map;
    if (!m) return;
    const alarm = this.el.querySelector('[data-sm-alarm]');
    const faults = m.faults ?? [];
    if (faults.length) setDotAlarm(alarm, alarmText(faults, m.nodes), ALARM_COLS); else clearDotAlarm(alarm);
    putText(this.el.querySelector('[data-sm-status]')!, `${m.flows ?? m.nodes.length} FLOWS · ${m.origins ?? 0} ORIGINS · ${faults.length} FAULT${faults.length === 1 ? '' : 'S'}`);
    const h = Math.max(ROW_H * 4, this.wrap.clientHeight - 4);
    const rows = Math.floor((h - ROW_H) / ROW_H);
    this.placed = place(m.nodes, m.edges, rows);
    const cols = Math.max(1, ...this.placed.map((p) => p.col + 1));
    const w = cols * COL_W;
    const dpr = window.devicePixelRatio || 1;
    const c = this.canvas;
    c.style.width = `${w}px`;
    c.style.height = `${h}px`;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    const g = c.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(this.wrap);
    const ink = this.token(css, '--pg-text', '#ece6d4');
    const sub = this.token(css, '--pg-sub', '#8d9188');
    const edge = this.token(css, '--pg-edge', '#3a463e');
    const flow = this.token(css, '--pg-flow', '#3ecf5c');
    const fault = this.token(css, '--pg-clock', '#f5ad2b');
    const at = new Map(this.placed.map((p) => [p.node.id, p]));
    const xy = (p: Placed): [number, number] => [p.col * COL_W + 8, p.row * ROW_H + ROW_H];
    g.clearRect(0, 0, w, h);
    g.lineWidth = 1;
    // the unlit edges first, the lit edges over them
    for (const lit of [false, true]) {
      g.strokeStyle = lit ? flow : edge;
      g.globalAlpha = lit ? 0.9 : 0.5;
      g.beginPath();
      for (const e of m.edges) {
        const a = at.get(e.from), b = at.get(e.to);
        if (!a || !b || live(a.node) !== lit) continue;
        const [x1, y1] = xy(a), [x2, y2] = xy(b);
        const sx = x1 + COL_W - 30, mx = (sx + x2) / 2;
        g.moveTo(sx, y1);
        g.bezierCurveTo(mx, y1, mx, y2, x2 - 5, y2);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
    g.font = `600 ${ROW_H - 4}px ui-monospace, monospace`;
    g.textBaseline = 'middle';
    for (const p of this.placed) {
      const n = p.node, [x, y] = xy(p);
      const root = !!n.fault && !n.folded_into;
      g.globalAlpha = n.folded_into ? 0.45 : 1;
      g.fillStyle = root ? fault : live(n) ? flow : edge;
      g.beginPath();
      g.arc(x, y, 3.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = root ? fault : n.kind === 'origin' || live(n) ? ink : sub;
      const name = (n.label || n.id).toUpperCase();
      g.fillText(name.length > NAME_CHARS ? `${name.slice(0, NAME_CHARS - 1)}…` : name, x + 8, y);
    }
    g.globalAlpha = 1;
  }

  /** Tells, in the canvas's title, what the node under the pointer is. Why: a name in a column is cut; the hover gives it whole. */
  private hover(e: MouseEvent): void {
    const r = this.canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const p = this.placed.find((q) => x >= q.col * COL_W && x < (q.col + 1) * COL_W - 20 && Math.abs(y - (q.row * ROW_H + ROW_H)) < ROW_H / 2);
    if (!p) { this.canvas.removeAttribute('title'); return; }
    const n = p.node;
    const level = n.kind === 'origin' ? 'origin' : n.idle ? `idle${n.idle_by ? ` (by its ${n.idle_by})` : ''}` : `${(n.peak_db ?? -120).toFixed(1)} dBFS`;
    const lines = [n.label && n.label !== n.id ? `${n.label} (${n.id})` : n.id, level];
    if (n.fault) lines.push(`fault: ${n.fault}`);
    if (n.folded_into) lines.push(`folded into ${n.folded_into}`);
    for (const s of n.steps ?? []) lines.push(`· ${s.what}`);
    this.canvas.title = lines.join('\n');
  }
}
