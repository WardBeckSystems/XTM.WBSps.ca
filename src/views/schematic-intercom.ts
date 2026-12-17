/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The INTERCOM sheets of the SCHEMATIC: the crosspoint matrix, and the stations, IFBs and talkback keys.
 *
 * Why a separate file: the intercom is a matrix, not a console, so it has its own drawing. schematic-sheet-list.ts
 * uses it through schematic-sheets.ts.
 */

import { esc, cut, T, L, dot, db, type J } from './schematic-ink';
import { mixer, vu, apiBus, type Strip, type Drawn } from './schematic-mixer';
import { pot, sw, sel, val } from './schematic-racks';

// ───────────────────────── The intercom ─────────────────────────

/**
 * Draws the crosspoint matrix of the intercom: the sources in rows, the destinations in columns, a switch at each
 * crosspoint, and the far end of each destination.
 *
 * Why: the user asked for an intercom page (user, 2026-12-08: "the intercome needs a page as well").
 */
export function intercom(d: J, W = 2560): Drawn {
  const src: string[] = d.sources ?? [], dst: string[] = d.dests ?? [];
  const xp: J = d.xp ?? {};
  // Each panel has its own row and column (user, 2026-12-09: "the intercom matrix should be much larger"): 32 × 41.
  // The sheet is as wide as the columns need, so that their names are legible (min. 52). The notes are to their right.
  const apiY = 110, x0 = 360, y0 = 300, rh = 30;
  const cw = Math.max(52, Math.min(74, Math.floor((1860 - x0) / Math.max(1, dst.length))));
  W = Math.max(W, x0 + dst.length * cw + 700);
  const rxOf = (s: string): string => {
    const k = s.toLowerCase();
    if (d.rx?.[k]) return d.rx[k].flow || 'NO SOURCE';
    if (s === 'TALK') return 'OPERATOR MIC (hw)';
    if (/^MXL67/.test(s)) return d.router?.[s] ?? '';
    return d.rx?.[k === 'program' ? 'program' : k]?.flow ?? '';
  };
  let s = apiBus(x0 - 200, W - 70, apiY, '/api/coms', 'POST /api/coms {xp: {src, dst, on?, db?}} · {stn: {n, …}} · {ifb: {n, …}} · {rx: {slot: flow}}');
  s += T(90, 74, 'INTERCOM · COMS · THE CROSSPOINT MATRIX', 'sc-head');
  // The network rail that the receivers come from.
  s += L(70, y0 - 40, 70, y0 + src.length * rh + 10, 'sc-ink sc-railline') + T(76, y0 - 48, 'AoIP NETWORK · MXL', 'sc-sub');
  const xr = x0 + dst.length * cw;
  src.forEach((name, i) => {
    const y = y0 + i * rh;
    s += dot(70, y, 3) + L(70, y, x0 - 110, y, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    s += T(x0 - 104, y + 4, esc(name.replace(/^MXL67/, 'X67')), 'sc-pin sc-bold') /* the key stays MXL67-n */ + T(76, y - 4, esc(cut(rxOf(name), 30)), 'sc-tiny sc-mono');
    // The first row of each kind of panel shows its module.
    const kind = /^(LINE|PNL|STN)1$/.exec(name)?.[1];
    if (kind) s += T(x0 - 104, y - 14, { LINE: 'M7887 LINES', PNL: 'M7880 PANELS', STN: 'M7886 TURRETS (MIC GATED)' }[kind]!, 'sc-micro sc-bold');
    s += L(x0 - 40, y, xr, y, 'sc-ink sc-busline');
    const lvl = d.src_dbfs?.[name];
    if (typeof lvl === 'number' && lvl > -100) s += T(x0 - 44, y - 4, `${lvl.toFixed(0)}`, 'sc-tiny', 'end');
  });
  dst.forEach((name, j) => {
    const x = x0 + j * cw + cw / 2, yb = y0 + src.length * rh;
    s += L(x, y0 - 30, x, yb + 10, 'sc-ink sc-busline') + T(x, y0 - 36, esc(name), 'sc-pin sc-bold', 'middle');
    // The dotted control down each destination column.
    s += dot(x + 10, apiY + 6, 2) + L(x + 10, apiY + 6, x + 10, yb - 8, 'sc-api sc-faint');
    src.forEach((sn, i) => {
      const y = y0 + i * rh, c = xp[`${sn}>${name}`];
      if (!c) return;
      // The crosspoint: a switch from the row down onto the column.
      s += `<circle cx="${x}" cy="${y + 8}" r="2" class="sc-contact${c.on ? ' sc-on' : ''}"/>` + dot(x - 8, y, 1.6);
      s += c.on ? L(x - 8, y, x - 1, y + 7, 'sc-ink sc-wiper') + T(x + 4, y + 16, esc(db(c.db)), 'sc-tiny') : L(x - 8, y, x + 2, y + 1, 'sc-ink sc-faint');
      if (c.on) s += L(x + 10, y + 3, x - 3, y + 3, 'sc-api');
    });
    // Out to its flow, with its meter.
    s += vu(x, yb + 10, d.dst_dbfs?.[name]);
    s += L(x, yb + 52, x, yb + 80, 'sc-ink', ' marker-end="url(#sc-arrow)"');
    s += `<text class="sc-t sc-tiny sc-mono" transform="translate(${x + 4} ${yb + 90}) rotate(90)">${esc(d.flows?.[name] ?? '')}</text>`;
    // What is at the far end (user, 2026-12-08: "each announcer turret and each module in the rack and each turret should
    // be on this"). Each panel has its own column (2026-12-09): LINE n its M494, PNL n its M7880, STN n its M7886
    // announcer turret. A talk bus and PARTY belong to the M451.
    const pk = /^(LINE|PNL|STN)(\d)$/.exec(name);
    const ifb = /^IFB(\d)$/.exec(name)?.[1], aux = /^AUX(\d)$/.exec(name)?.[1];
    const far = pk ? [`${{ LINE: 'M7887', PNL: 'M7880', STN: 'M7886' }[pk[1]!]} ${pk[2]}`] : /^TB\d|PARTY/.test(name) ? ['M451'] : ifb ? [`M7889 ${ifb}`] : aux ? [`M479 ${aux}`] : [];
    far.forEach((f, k) => {
      const by = yb + 250 + k * 34;
      s += L(x, yb + 236 + k * 34, x, by - 2, 'sc-ink', ' marker-end="url(#sc-arrow)"') + `<rect x="${x - (cw - 8) / 2}" y="${by}" width="${cw - 8}" height="22" class="sc-box"/>` + T(x, by + 15, f, 'sc-micro sc-bold', 'middle');
    });
  });
  // The modules of the rack around the matrix: the M494 of a line, the M451 of the talk buses, the M712M MATRIX itself (dashed).
  {
    const yb = y0 + src.length * rh;
    s += `<rect x="${x0 - 50}" y="${y0 - 64}" width="${xr - x0 + 60}" height="${yb - y0 + 84}" class="sc-box sc-anc"/>` + T(x0 - 44, y0 - 70, 'M712M MATRIX', 'sc-tiny sc-bold');
    // The destination groups above the columns.
    let j0 = 0;
    for (const [g, re] of [['TALK BUSES', /^TB/], ['LINES · M7887', /^LINE/], ['PANELS · M7880', /^PNL/], ['TURRETS · M7886', /^STN/], ['PARTY', /^PARTY/], ['IFB · M7889', /^IFB/], ['AUX', /^AUX/]] as [string, RegExp][]) {
      const k = dst.filter((n) => re.test(n)).length;
      if (!k) continue;
      const xa = x0 + j0 * cw + 4, xb = x0 + (j0 + k) * cw - 4;
      s += L(xa, y0 - 56, xb, y0 - 56, 'sc-ink') + T((xa + xb) / 2, y0 - 60, g, 'sc-micro sc-bold', 'middle');
      j0 += k;
    }
    s += T(x0 - 104, y0 - 14, 'M451 OPERATOR', 'sc-micro');
    s += T(x0 + 2, yb + 252, 'AT THE FAR END', 'sc-tiny sc-bold', 'end');
  }
  return { W, H: Math.max(y0 + src.length * rh + 420, 1400), body: s, notes: [
    'ROWS = SOURCES (THE RECEIVERS), COLUMNS = DESTINATIONS. A CLOSED CROSSPOINT ROUTES THE ROW TO THE COLUMN AT ITS LEVEL.',
    'EVERY CROSSPOINT IS AN EXTERNAL CONTROL: POST /api/coms {xp: {src, dst, on, db}} (DOTTED).',
    'X67-1 … 6 ARE THE ROUTER\'S FLOWS INTO THE MATRIX; TB 1-4, LINE 1-8, PNL 1-8, PARTY AND AUX 1-4 GO OUT AS AES67.',
    'EVERY PANEL IS ITS OWN ENDPOINT: LINE n = M7887, PNL n = M7880, STN n = M7886 TURRET (3 CH: SPEAKER, HEADSET L, R); TB 1-4 AND PARTY ARE THE M451\'S BUSES.',
    'A TURRET\'S ROW IS ITS MIC, OPEN WHILE MIC ON OR TALKBACK; EVERY LINE, PANEL AND TURRET ON PARTY HEARS IT LESS ITS OWN VOICE.',
    'IFB n TALKS STRAIGHT INTO THAT IFB (ITS PROGRAM DUCKS); AUX n SUMS INTO THE FADERS\' AUX n BEFORE ITS M479.',
    'THE STATIONS, IFBs AND TALKBACK KEYS ARE ON THE NEXT SHEET.',
  ] };
}

/** The name given to turret n on the INTERCOM (xtm.coms.names STN<n>, e.g. TERRY), or ''. Why: the bunch carries it. */
function turretName(n: number): string {
  try { return String(JSON.parse(localStorage.getItem('xtm.coms.names') ?? '{}')?.[`STN${n}`] ?? '').trim(); } catch { return ''; }
}

/**
 * Draws the stations and IFBs of the intercom and the keys of the M451, as strips from the same URL bus.
 *
 * Why: they have a sheet of their own (user, 2026-12-09: "this is crammed up … add to a new page").
 */
export function intercomStations(d: J, W = 2560): Drawn {
  const strips: Strip[] = [
    // Each turret is one bunch (user, 2026-12-13: "the turret signal path to appear on the screen as one group"): its
    // strip carries its whole rack row in order: M7886 keys, M755 TALLY, the M467 GATE, M462B EQ and M466 COMP inserts
    // (chain, chain_live), the M466M METER, then its speaker and headset levels; a dashed box around it.
    ...(d.stn ?? []).map((t: J) => ({ title: `M7886 ${t.n}`, label: turretName(t.n) || `TURRET · STN ${t.n}`, tape: !!turretName(t.n), flow: t.rx ?? '', body: `{stn: {n: ${t.n}}}`, out: t.flow, dbfs: t.dbfs,
      group: `TURRET ${t.n}${turretName(t.n) ? ` · ${turretName(t.n)}` : ''}`,
      ctls: [sw('mic', t.mic), sw('talkback', t.talkback), sel('M755', t.mic ? 'RED' : t.talkback ? 'YELLOW' : 'GREEN'),
        ...((t.chain ?? []) as string[]).map((mod) => sw(`${/^M467/.test(mod) ? 'gate' : /^M462/.test(mod) ? 'eq' : 'comp'} ${mod}`, t.chain_live)),
        { kind: 'meter' as const, key: 'M466M', value: 'M466M' },
        pot('spk_db', t.spk_db), pot('hs_l_db', t.hs_l_db), pot('hs_r_db', t.hs_r_db)] })),
    ...(d.ifb ?? []).map((f: J) => ({ title: `M7889 ${f.n}`, label: `ON ${f.bus}`, body: `{ifb: {n: ${f.n}}}`, out: f.flow, dbfs: f.dbfs, ret: f.ret || `TALENT ${f.n} TALKBACK`,
      ctls: [sel('order', (f.order ?? []).filter(Boolean)[0] ?? '—'), pot('depth_db', f.depth_db, -40, 0), val('live', String(f.live ?? '—')), sw('keyed', f.keyed)] })),
    { title: 'M451', label: 'TALKBACK KEYS', body: '{op_talk…}', ctls: [sw('op_talk', d.op_talk), sw('prod_talk', d.prod_talk), sw('slate', d.slate), pot('threshold_db', d.threshold_db, -40, 0), pot('level_db', d.level_db, -20, 10), val('gr', db(d.gr_db))] },
  ];
  const m = mixer({ api: '/api/coms', head: 'INTERCOM · STATIONS · IFB · TALKBACK KEYS', strips, buses: [] }, W);
  return { ...m, notes: [
    'EACH DASHED BOX IS ONE TURRET: M7886 KEYS · M755 TALLY (GREEN OFF, RED MIC, YELLOW TALKBACK) · M467 GATE · M462B EQ · M466 COMP · M466M METER.',
    'M7886 n IS ANNOUNCER TURRET STN n, ITS OWN ROW AND COLUMN ON THE MATRIX: MIC ON / TALKBACK OPEN ITS MIC (ALSO OUT ALONE ON wbs-coms-mic n); SPEAKER AND HEADSET SIDES OF ITS OWN MIX AT THEIR LEVELS.',
    'EACH IFB: THE FIRST OPEN INPUT OF ITS ORDER IS HEARD OVER THE PROGRAM, WHICH DROPS BY depth_db WHILE IT TALKS.',
    'EACH IFB HAS A RETURN: THE TALENT\'S TALKBACK, BACK UP BESIDE ITS OUTPUT (RECEIVER RET 1 … 8).',
    'EVERY CONTROL IS EXTERNAL: POST /api/coms {stn: {n, …}} · {ifb: {n, …}} · {op_talk, prod_talk, slate, …} (DOTTED).',
  ] };
}
