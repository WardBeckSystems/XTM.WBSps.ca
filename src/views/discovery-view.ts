/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
/**
 * Discovery tab: the TAP's flow discovery engine (GET / POST /api/discovery), in three columns.
 *
 *   In the wild  every stream and device heard: SAP, RAVENNA (SDP by RTSP), NMOS, Dante.
 *                → wraps a stream (re-announces it on the other side, like RAVENNA-2-SAP).
 *                W = waiting out the SAP time-out, A = announced by this TAP.
 *   Mine         this TAP's transmitters (native and ipMXL-67-30-gst): lit while sending.
 *   Wrapped      pseudo devices: SAP, RAV and NMOS keys glow while announced (NMOS: the TAP's
 *                read-only IS-04 node on :9012); a pasted SDP or an
 *                rtsp:// URL makes a new one. AUTO keys translate everything (RAV→SAP, SAP→RAV,
 *                new → both). Import / export .r2s lists.
 *
 * Clicking a row shows its SDP. Theme colours are the pipeline graph's --pg-* tokens.
 */

const DAEMON = 'http://localhost:8467';
const POLL_MS = 2000;
const TAP_DOWNLOAD = 'https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/releases/latest';

const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

const PILL: Record<string, string> = { sap: 'SAP', ravenna: 'RAV', nmos: 'NMOS', dante: 'DANTE' };

/** "8 ch 48k · 1 ms" from a row's facts (blank parts left out). */
const fmt = (r: any) => {
  const k = r.sample_rate ? `${+(r.sample_rate / 1000).toFixed(2)}k` : '';
  const ch = r.channels ? `${r.channels} ch` : '';
  const pt = r.ptime ? `${r.ptime} ms` : '';
  return [[ch, k].filter(Boolean).join(' '), pt].filter(Boolean).join(' · ');
};
const addr = (r: any) => (r.multicast_ip ? `${r.multicast_ip}${r.port ? `:${r.port}` : ''}` : '');

export class DiscoveryView {
  private timer: number | null = null;
  private d: any = null;
  private online: boolean | null = null;
  /** The row whose SDP is open ("wild|key", "mine|key", "wrapped|id"). */
  private open = '';
  private key = '';

  constructor(private el: HTMLElement) {}
  private fitModules: () => void = () => {};

  build(): this {
    this.el.innerHTML = `
      <div class="routing-console-rack"><div class="rc-pipeline-graph dv-discovery">
        <div class="dv-bar">
          <div class="pg-status" id="dvStatus"></div>
        </div>
        <!-- Three modules: WILD, MINE, WRAPPED (its AUTO switches on its face). Each fits the bay's
             height and grows sideways into more columns; the bay scrolls left-right. -->
        <div class="dv-cols">
          <section class="dv-col" aria-label="Sources in the wild"><div class="dv-head">Wild</div><div class="dv-list" id="dvWild"></div></section>
          <section class="dv-col" aria-label="This TAP's transmitters"><div class="dv-head">Mine</div><div class="dv-list" id="dvMine"></div></section>
          <section class="dv-col" aria-label="Wrapped pseudo devices"><div class="dv-head dv-head-auto">Wrapped
            <div class="dv-auto" role="group" aria-label="Automatic translation">
              <span class="dv-auto-tag">AUTO</span>
              <button type="button" class="dv-key" data-auto="sap" title="Every RAVENNA session also on SAP (after 35 s, never doubled)">RAV→SAP</button>
              <button type="button" class="dv-key" data-auto="ravenna" title="Every SAP session also on RAVENNA (never doubled)">SAP→RAV</button>
              <button type="button" class="dv-key" data-auto="local" title="A new wrapped stream goes on both">NEW→BOTH</button>
            </div></div>
            <div class="dv-list" id="dvWrapped"></div>
            <div class="dv-add">
              <textarea id="dvAddText" rows="3" spellcheck="false" placeholder="Paste an SDP, or rtsp://host:port/by-name/…" aria-label="SDP or RTSP URL to wrap"></textarea>
              <div class="dv-add-row">
                <button type="button" class="dv-btn" data-act="add">Wrap</button>
                <button type="button" class="dv-btn" data-act="import" title="Load an .r2s list (SDPs between ### ### ### lines)">Import</button>
                <button type="button" class="dv-btn" data-act="export" title="Save the wrapped SDPs as an .r2s list">Export</button>
                <input type="file" id="dvFile" accept=".r2s,.sdp,.txt" hidden>
              </div>
            </div>
          </section>
          <!-- the clicked flow's SDP: a fourth module beside the three -->
          <section class="dv-col dv-sdp-col" id="dvSdpCol" aria-label="The selected flow's SDP" hidden>
            <div class="dv-head" id="dvSdpHead">SDP</div>
            <pre class="dv-sdp" id="dvSdp"></pre>
          </section>
        </div>
        <div class="dv-events" id="dvEvents"></div>
      </div></div>`;
    this.el.addEventListener('click', (e) => this.click(e));
    // The modules take the bay's visible height (their tops and bottoms stay on screen)
    const cols = this.el.querySelector<HTMLElement>('.dv-cols')!;
    const fit = () => {
      if (!this.el.offsetParent) return;
      const room = this.el.clientHeight - (cols.getBoundingClientRect().top - this.el.getBoundingClientRect().top + this.el.scrollTop) - 14;
      cols.style.setProperty('--dv-h', `${Math.max(260, room)}px`);
      // as many buttons down each module as fit; the rest flow into its next column
      cols.querySelectorAll<HTMLElement>('.dv-list').forEach((list) => {
        const col = list.parentElement!;
        const cs = getComputedStyle(col);
        const others = [...col.children].filter((c) => c !== list).reduce((a, c) => a + (c as HTMLElement).offsetHeight, 0);
        const avail = col.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - others - 8;
        list.style.gridTemplateRows = `repeat(${Math.max(1, Math.floor(avail / 37))}, max-content)`;
      });
    };
    this.fitModules = fit;
    new ResizeObserver(fit).observe(this.el);
    window.addEventListener('resize', fit);
    new MutationObserver(fit).observe(this.el, { attributes: true, attributeFilter: ['style'] });
    this.el.querySelector<HTMLInputElement>('#dvFile')!.addEventListener('change', async (e) => {
      const f = (e.target as HTMLInputElement).files?.[0];
      if (f) this.post({ import: await f.text() });
      (e.target as HTMLInputElement).value = '';
    });
    this.poll();
    this.timer = window.setInterval(() => {
      if (this.el.offsetParent !== null) this.poll();
    }, POLL_MS);
    return this;
  }

  destroy(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  private poll(): void {
    fetch(`${DAEMON}/api/discovery`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => { this.online = true; this.d = d; this.render(); })
      .catch(() => { this.online = false; this.d = null; this.render(); });
  }

  private post(body: unknown): void {
    fetch(`${DAEMON}/api/discovery`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then((r) => r.json())
      .then((d) => {
        if (d?.error) { this.status(d.error, true); return; }
        this.d = d;
        this.key = '';
        this.render();
      })
      .catch((err) => this.status(String(err), true));
  }

  private status(msg: string, bad = false): void {
    const s = this.el.querySelector<HTMLElement>('#dvStatus');
    if (s) { s.textContent = msg; s.classList.toggle('dv-bad', bad); }
  }

  private click(e: Event): void {
    const t = e.target as HTMLElement;
    const auto = t.closest<HTMLElement>('[data-auto]');
    if (auto && this.d) { const k = auto.dataset.auto!; this.post({ auto: { [k]: !this.d.auto?.[k] } }); return; }
    const wrap = t.closest<HTMLElement>('[data-wrap]');
    if (wrap) { this.post({ wrap: { from: wrap.dataset.wrap } }); return; }
    const ann = t.closest<HTMLElement>('[data-ann]');
    if (ann) {
      const [id, side] = ann.dataset.ann!.split('|');
      const w = (this.d?.wrapped ?? []).find((x: any) => x.id === id);
      if (w) this.post({ id, [side]: !w[side] });
      return;
    }
    const rm = t.closest<HTMLElement>('[data-rm]');
    if (rm) { this.post({ id: rm.dataset.rm, remove: true }); return; }
    const act = t.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'add') {
      const box = this.el.querySelector<HTMLTextAreaElement>('#dvAddText')!;
      const v = box.value.trim();
      if (!v) return;
      this.post({ wrap: v.startsWith('rtsp://') ? { rtsp: v } : { sdp: v } });
      box.value = '';
      return;
    }
    if (act === 'import') { this.el.querySelector<HTMLInputElement>('#dvFile')!.click(); return; }
    if (act === 'export') {
      fetch(`${DAEMON}/api/discovery/export`).then((r) => r.json()).then((d) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([d.r2s ?? ''], { type: 'text/plain' }));
        a.download = 'wrapped.r2s';
        a.click();
        URL.revokeObjectURL(a.href);
      });
      return;
    }
    const row = t.closest<HTMLElement>('[data-row]');
    if (row) { this.open = this.open === row.dataset.row ? '' : row.dataset.row!; this.key = ''; this.render(); }
  }

  private render(): void {
    if (this.online === false) {
      this.status('');
      const s = this.el.querySelector<HTMLElement>('#dvStatus');
      if (s) s.innerHTML = `The TAP is not running on this machine. <a href="${TAP_DOWNLOAD}" target="_blank" rel="noopener">Get the Ward-Beck Audio Tap</a>`;
      for (const id of ['dvWild', 'dvMine', 'dvWrapped', 'dvEvents']) this.el.querySelector(`#${id}`)!.innerHTML = '';
      this.el.querySelector<HTMLElement>('#dvSdpCol')!.hidden = true;
      return;
    }
    const d = this.d;
    if (!d) return;
    const key = JSON.stringify([d.wild?.map((w: any) => [w.key, w.state, w.multicast_ip, w.channels, w.error]), d.mine?.map((m: any) => [m.key, m.running, m.name]),
      d.wrapped?.map((w: any) => [w.id, w.name, w.sap, w.ravenna, w.nmos, w.on_sap, w.on_ravenna, w.on_nmos, w.double, w.error]), d.auto, d.events?.length, this.open]);
    if (key === this.key) return;
    this.key = key;
    const wild: any[] = d.wild ?? [];
    const streams = wild.filter((w) => w.multicast_ip).length;
    this.status(d.listening === false ? 'SAP listener could not start (another program holds port 9875?)' :
      `${wild.length} heard (${streams} streams) · ${(d.mine ?? []).filter((m: any) => m.running).length} sending · ${(d.wrapped ?? []).length} wrapped${d.dry_run ? ' · dry run: nothing announced' : ''}`, d.listening === false);
    this.el.querySelectorAll<HTMLElement>('[data-auto]').forEach((b) => {
      const on = !!d.auto?.[b.dataset.auto!];
      b.classList.toggle('dv-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const sel = (r: string) => (this.open === r ? ' dv-open' : '');

    this.el.querySelector('#dvWild')!.innerHTML = wild.length ? wild.map((w) => {
      const r = `wild|${w.key}`;
      const st = w.state ? `<span class="dv-state dv-state-${w.state}" title="${w.state === 'W' ? 'Waiting out the SAP time-out' : 'Announced by this TAP'}">${w.state}</span>` : '';
      // → only for a stream the other side lacks (never a double)
      const go = w.translatable ? `<button type="button" class="dv-go" data-wrap="${esc(w.key)}" title="Wrap: announce it on ${w.protocol === 'sap' ? 'RAVENNA' : 'SAP'}">→</button>` : '';
      return `<div class="dv-row${sel(r)}" data-row="${esc(r)}">
        <span class="dv-pill dv-pill-${w.protocol}">${PILL[w.protocol] ?? w.protocol}</span>
        <span class="dv-name" title="${esc(w.name)}">${esc(w.name)}</span>${st}${go}
        <span class="dv-sub">${esc(addr(w) || w.origin_ip)}${fmt(w) ? ` · ${esc(fmt(w))}` : ''}${w.error ? ` · <b class="dv-err">${esc(w.error)}</b>` : ''}</span>
      </div>`;
    }).join('') : `<div class="dv-empty">${d.listening ? 'Listening…' : ''}</div>`;

    // Sending first (lit), then the rest in group order
    const mine: any[] = [...(d.mine ?? [])].sort((a: any, b: any) => Number(!!b.running) - Number(!!a.running));
    this.el.querySelector('#dvMine')!.innerHTML = mine.map((m) => {
      const r = `mine|${m.key}`;
      return `<div class="dv-row${sel(r)}${m.running ? ' dv-live' : ''}" data-row="${esc(r)}">
        <span class="dv-led" aria-label="${m.running ? 'sending' : 'off'}"></span>
        <span class="dv-name" title="${esc(m.name)}">${esc(m.name)}</span>${m.engine === 'gst' ? '<span class="dv-gst">gst</span>' : ''}
        <span class="dv-sub">${esc(addr(m))} · ${esc(fmt(m))}${m.error ? ` · <b class="dv-err">${esc(m.error)}</b>` : ''}</span>
      </div>`;
    }).join('');

    const wrapped: any[] = d.wrapped ?? [];
    this.el.querySelector('#dvWrapped')!.innerHTML = wrapped.map((w) => {
      const r = `wrapped|${w.id}`;
      // Lit = on the wire; dashed = wanted but held back (a double)
      const key = (side: string, label: string) => {
        const live = side === 'sap' ? w.on_sap : side === 'ravenna' ? w.on_ravenna : w.on_nmos;
        const held = w[side] && !live;
        return `<button type="button" class="dv-key${live ? ' dv-on' : ''}${held ? ' dv-held' : ''}" data-ann="${esc(w.id)}|${side}" aria-pressed="${w[side]}"${held && w.double ? ` title="${esc(w.double)}"` : ''}>${label}</button>`;
      };
      return `<div class="dv-row${sel(r)}${w.on_sap || w.on_ravenna || w.on_nmos ? ' dv-live' : ''}" data-row="${esc(r)}">
        <span class="dv-name" title="${esc(w.name)}">${esc(w.name)}</span>${w.auto ? '<span class="dv-gst">auto</span>' : ''}
        <span class="dv-keys">${key('sap', 'SAP')}${key('ravenna', 'RAV')}${key('nmos', 'NMOS')}<button type="button" class="dv-x" data-rm="${esc(w.id)}" aria-label="Remove ${esc(w.name)}">×</button></span>
        <span class="dv-sub">${esc(addr(w))} · ${esc(fmt(w))}${w.double ? ` · <b class="dv-dup">${esc(w.double)}</b>` : ''}${w.error ? ` · <b class="dv-err">${esc(w.error)}</b>` : ''}</span>
      </div>`;
    }).join('');

    // The open row's SDP
    const pre = this.el.querySelector<HTMLElement>('#dvSdp')!;
    const [col, id] = this.open.split(/\|(.*)/s);
    const row = col === 'wild' ? wild.find((w) => w.key === id) : col === 'wrapped' ? wrapped.find((w) => w.id === id) : null;
    const mineRow = col === 'mine' ? mine.find((m) => m.key === id) : null;
    const text = row?.sdp ?? (mineRow ? `${mineRow.name}: ${addr(mineRow)} · ${fmt(mineRow)} · ${mineRow.engine} · flow ${mineRow.source_flow}` : '');
    const sdpCol = this.el.querySelector<HTMLElement>('#dvSdpCol')!;
    sdpCol.hidden = !text;
    this.el.querySelector('#dvSdpHead')!.textContent = `SDP · ${row?.name ?? mineRow?.name ?? ''}`;
    pre.textContent = text ? String(text).replace(/\r/g, '') : '';

    this.fitModules();
    const ev: any[] = d.events ?? [];
    this.el.querySelector('#dvEvents')!.innerHTML = ev.slice(-30).reverse().map((e) =>
      `<div class="dv-ev"><span class="dv-ev-t">${new Date(e.t * 1000).toLocaleTimeString([], { hour12: false })}</span>${esc(e.msg)}</div>`).join('');
  }
}
